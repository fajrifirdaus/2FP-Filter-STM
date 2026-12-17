/**
 * audio_fx.js — seluruh olah suara: bunyi angklung, gema panggung, mikrofon.
 *
 * Sumber bunyi: delapan berkas rekaman angklung sungguhan dari Pixabay
 * (assets/audio/angklung_do.wav sampai angklung_do2.wav), satu berkas untuk
 * satu nada. Karena satu berkas per nada, aplikasi memutar setiap berkas pada
 * laju aslinya: TIDAK ada pergeseran pitch sama sekali. Ini menghapus risiko
 * "suara chipmunk" yang muncul kalau satu sampel dipakai untuk banyak nada.
 *
 * Kalau berkas tidak ditemukan, modul ini jatuh ke sintesis cadangan supaya
 * aplikasi tetap berbunyi saat demo, dan melaporkan mode yang dipakai.
 *
 * Grafik audio:
 *
 *   ketukan angklung -> voice -> +--> master ----> limiter -+-> speaker
 *                                \--> convolver -/          +-> perekam
 *                                                           \-> analyser (spektrum)
 *
 *   mikrofon -> micGain -+------------------------------> micBus -+-> perekam
 *                        |                                         \-> analyser (spektrum)
 *                        +-> micReverbSend -> micConvolver -> micWet -/
 *                        \-> micAnalyser (hanya RMS mikrofon)
 *
 * Mikrofon, termasuk gemanya, SAMA SEKALI TIDAK menuju speaker: gema mikrofon
 * memakai convolver sendiri (micConvolver) yang tidak tersambung ke limiter
 * angklung. Menyambungkannya ke speaker berisiko lengkingan (feedback) kalau
 * memakai speaker laptop.
 */

import { CONFIG, NOTE_FILES } from './config.js';

export class AudioFx {
  /**
   * @param {{base?:string}} [opts] `base` hanya dipakai halaman uji yang
   *        berada di subfolder (mis. /test/). Produksi memakai document.baseURI
   *        sehingga berkas aset selalu dicari dari folder aplikasi.
   */
  constructor(opts = {}) {
    this.base = opts.base || document.baseURI;
    this.ctx = null;
    this.master = null;
    this.limiter = null;
    this.convolver = null;
    this.wetGain = null;
    this.dryGain = null;
    this.recordDest = null;
    /** Analyser spektrum: campuran angklung + mikrofon (beserta gemanya). */
    this.analyser = null;
    /** Analyser khusus mikrofon, hanya untuk tingkat RMS vokal. */
    this.micAnalyser = null;
    this.spectrumData = new Uint8Array(1024);
    this.timeData = new Float32Array(2048);
    /** @type {Map<number, AudioBuffer>} indeks nada 0..7 -> buffer. */
    this.samples = new Map();
    this.micSource = null;
    this.micTrack = null;
    this.micGain = null;
    this.micReverbSend = null;
    this.micConvolver = null;
    this.micWet = null;
    this.micBus = null;
    this.micEnabled = CONFIG.audio.micEnabled !== false;
    this.mode = 'synth';
    this.lastNoteAt = 0;
    this.lastNoteIndex = -1;
    this.loadReport = [];
  }

  /**
   * Menyiapkan AudioContext. Wajib dipanggil dari dalam penanganan klik,
   * karena browser memblokir audio sebelum ada interaksi pengguna.
   *
   * @param {BaseAudioContext|null} [ctxOverride] Dipakai oleh halaman uji:
   *        memberi OfflineAudioContext supaya bunyi bisa dirender tanpa speaker.
   */
  async init(ctxOverride = null) {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = ctxOverride || new Ctx({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = CONFIG.audio.masterGain;

    // Limiter ringan supaya ketukan beruntun tidak pecah (clipping).
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -8;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.14;

    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this._impulse(CONFIG.audio.reverbSec);
    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = CONFIG.audio.reverbMix;
    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 1;

    this.recordDest = typeof ctx.createMediaStreamDestination === 'function'
      ? ctx.createMediaStreamDestination()
      : null;

    this.master.connect(this.dryGain).connect(this.limiter);
    this.convolver.connect(this.wetGain).connect(this.limiter);
    // OfflineAudioContext tidak punya tujuan keluaran nyata; sambungan ke
    // destination dan ke perekam hanya dibuat kalau objeknya ada.
    if (ctx.destination) this.limiter.connect(ctx.destination);
    if (this.recordDest) this.limiter.connect(this.recordDest);

    // Analyser spektrum dibuat sekali di sini supaya batang visualizer ikut
    // bergerak oleh nada angklung, bahkan tanpa mikrofon. Mikrofon menyusul
    // masuk ke analyser yang sama lewat attachMic().
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.75;
    this.spectrumData = new Uint8Array(this.analyser.frequencyBinCount);
    this.limiter.connect(this.analyser);

    await this.loadSamples();
    return ctx;
  }

  /** Membuat respons impuls reverb dari derau yang meluruh (gema panggung). */
  _impulse(seconds) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i += 1) {
        const t = i / len;
        // Peluruhan eksponensial ditambah jeda awal kecil agar terasa seperti ruang.
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * 0.9;
      }
    }
    return buf;
  }

  /**
   * Memuat delapan berkas nada. Satu berkas gagal tidak menghentikan aplikasi:
   * nada itu jatuh ke sintesis cadangan dan dicatat di laporan muat.
   */
  async loadSamples() {
    const loaded = new Map();
    this.loadReport = [];
    for (let i = 0; i < NOTE_FILES.length; i += 1) {
      const rel = NOTE_FILES[i];
      try {
        const url = new URL(rel, this.base).href;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const arr = await res.arrayBuffer();
        const buf = await this.ctx.decodeAudioData(arr);
        loaded.set(i, buf);
        this.loadReport.push({ index: i, file: rel, ok: true, sec: +buf.duration.toFixed(2) });
      } catch (err) {
        console.warn('berkas nada gagal dimuat:', rel, err);
        this.loadReport.push({ index: i, file: rel, ok: false, error: String(err.message || err) });
      }
    }
    this.samples = loaded;
    this.mode = loaded.size >= 6 ? 'sample' : 'synth';
    if (this.mode === 'synth') {
      console.info(`Hanya ${loaded.size}/8 berkas nada termuat, memakai sintesis cadangan.`);
    }
    return { mode: this.mode, count: loaded.size };
  }

  /**
   * Menyambungkan suara mikrofon (asli + gema) ke analyser spektrum dan jalur
   * rekaman. Tidak ada satu pun cabang mikrofon yang menuju speaker.
   * @param {MediaStream} stream Aliran yang sudah berisi audio.
   */
  attachMic(stream) {
    if (!this.ctx || !stream) return;
    const track = stream.getAudioTracks()[0];
    if (!track) return;
    this.detachMic();
    this.micTrack = track;
    this.micTrack.enabled = this.micEnabled;
    this.micSource = this.ctx.createMediaStreamSource(stream);
    this.micGain = this.ctx.createGain();
    this.micGain.gain.value = this.micEnabled ? CONFIG.audio.micGain : 0;

    this.micAnalyser = this.ctx.createAnalyser();
    this.micAnalyser.fftSize = 2048;
    this.timeData = new Float32Array(this.micAnalyser.fftSize);

    // Bus mikrofon = suara asli + gema. Bus ini hanya menuju perekam dan
    // analyser spektrum, TIDAK ke limiter/speaker.
    this.micBus = this.ctx.createGain();
    this.micBus.gain.value = 1;

    // Gema mikrofon memakai convolver sendiri. Convolver angklung tersambung
    // ke speaker, jadi kalau dipakai bersama, gema vokal ikut keluar speaker.
    this.micReverbSend = this.ctx.createGain();
    this.micReverbSend.gain.value = CONFIG.audio.reverbMix * 0.8;
    this.micConvolver = this.ctx.createConvolver();
    this.micConvolver.buffer = this.convolver.buffer;
    this.micWet = this.ctx.createGain();
    this.micWet.gain.value = CONFIG.audio.reverbMix;

    this.micSource.connect(this.micGain);
    this.micGain.connect(this.micAnalyser);   // RMS vokal untuk aura visualizer
    this.micGain.connect(this.micBus);        // suara asli
    this.micGain.connect(this.micReverbSend)
      .connect(this.micConvolver)
      .connect(this.micWet)
      .connect(this.micBus);                  // gema
    if (this.recordDest) this.micBus.connect(this.recordDest);
    if (this.analyser) this.micBus.connect(this.analyser);
  }

  detachMic() {
    try {
      this.micSource?.disconnect();
      this.micGain?.disconnect();
      this.micReverbSend?.disconnect();
      this.micConvolver?.disconnect();
      this.micWet?.disconnect();
      this.micBus?.disconnect();
    } catch (_) {
      /* pembersihan saja */
    }
    this.micSource = null;
    this.micTrack = null;
    this.micGain = null;
    this.micReverbSend = null;
    this.micConvolver = null;
    this.micWet = null;
    this.micBus = null;
    this.micAnalyser = null;
  }

  /**
   * Menghidupkan atau mematikan input mikrofon secara langsung.
   * Mematikan trek audio sekaligus mengenolkan gain agar vokal tidak masuk
   * ke visualizer, gema, maupun rekaman.
   *
   * @param {boolean} on
   * @returns {boolean} status mikrofon terbaru.
   */
  setMicEnabled(on) {
    const next = Boolean(on);
    this.micEnabled = next;
    CONFIG.audio.micEnabled = next;
    if (this.micTrack) {
      this.micTrack.enabled = next;
    }
    if (this.micGain && this.ctx) {
      const target = next ? CONFIG.audio.micGain : 0;
      this.micGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }
    return this.micEnabled;
  }

  /** Apakah trek mikrofon tersedia saat kamera sedang berjalan. */
  get hasMic() {
    return Boolean(this.micTrack && this.micTrack.readyState !== 'ended');
  }

  /** Tingkat kekerasan suara mikrofon 0..1 (RMS), untuk menggerakkan visualizer. */
  micLevel() {
    if (!this.micAnalyser || !this.micEnabled) return 0;
    this.micAnalyser.getFloatTimeDomainData(this.timeData);
    let sum = 0;
    for (let i = 0; i < this.timeData.length; i += 1) sum += this.timeData[i] * this.timeData[i];
    const rms = Math.sqrt(sum / this.timeData.length);
    return Math.min(1, rms * 3.2);
  }

  /**
   * Data spektrum 0..255 per bin frekuensi (untuk batang visualizer).
   * Berisi campuran angklung + mikrofon, jadi tetap bergerak walau mikrofon
   * dimatikan (saat itu gain mikrofon sudah nol, tinggal angklung).
   */
  spectrum() {
    if (!this.analyser) return null;
    this.analyser.getByteFrequencyData(this.spectrumData);
    return this.spectrumData;
  }

  /**
   * Membunyikan satu nada angklung.
   *
   * @param {number} noteIndex Indeks nada 0..7.
   * @param {number} [strength=1] Kekuatan ketukan 0..1 dari kecepatan goyangan.
   * @param {number} [freq] Frekuensi nada; hanya dipakai mode sintesis.
   * @param {number} [at] Waktu mulai pada garis waktu AudioContext. Kalau
   *        kosong, dipakai waktu sekarang. Parameter ini dipakai halaman uji
   *        untuk menjadwalkan ketukan berurutan secara pasti.
   * @returns {number} Indeks nada yang benar-benar dibunyikan.
   */
  playNote(noteIndex, strength = 1, freq = 0, at = null) {
    if (!this.ctx) return -1;
    const idx = Math.max(0, Math.min(7, noteIndex | 0));
    const now = at === null ? this.ctx.currentTime : at;
    const gain = CONFIG.audio.hitGain * Math.max(0.85, Math.min(1.15, strength));
    this.lastNoteAt = now;
    this.lastNoteIndex = idx;
    const buf = this.samples.get(idx);
    if (this.mode === 'sample' && buf) {
      this._playSample(buf, now, gain);
    } else {
      this._playSynth(freq || 587.33, now, gain);
    }
    return idx;
  }

  /**
   * Memutar satu berkas angklung apa adanya, tanpa pergeseran pitch.
   *
   * Getaran khas angklung ditambahkan sebagai modulasi amplitudo cepat
   * (tremolo) selama 0,35 detik, supaya bunyi bilah terasa bergetar seperti
   * angklung yang digoyang, bukan sekadar sampel statis.
   */
  _playSample(buf, when, gain) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(gain, when + 0.008);
    env.gain.setTargetAtTime(gain * 0.8, when + 0.02, 0.14);

    const trem = this.ctx.createOscillator();
    const tremDepth = this.ctx.createGain();
    trem.frequency.value = 9;
    tremDepth.gain.value = gain * 0.18;
    trem.connect(tremDepth).connect(env.gain);
    trem.start(when);
    trem.stop(when + 0.45);

    src.connect(env);
    env.connect(this.master);
    env.connect(this.convolver);

    src.start(when);
    src.stop(when + Math.min(buf.duration, 2.4));
  }

  /**
   * Sintesis cadangan: beberapa parsial tak harmonis supaya terdengar seperti
   * bilah bambu, bukan sinus murni. Hanya dipakai kalau berkas nada hilang.
   */
  _playSynth(freq, when, gain) {
    const partials = [
      { mul: 1.0, amp: 1.0, decay: 0.85 },
      { mul: 2.02, amp: 0.42, decay: 0.5 },
      { mul: 3.41, amp: 0.2, decay: 0.3 },
      { mul: 5.13, amp: 0.1, decay: 0.18 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq * p.mul;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(gain * p.amp * 0.55, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, when + p.decay);
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.convolver);
      osc.start(when);
      osc.stop(when + p.decay + 0.05);
    }
    // Desis pendek meniru bunyi tabung menghantam rangka.
    const n = this.ctx.createBufferSource();
    const len = Math.floor(this.ctx.sampleRate * 0.06);
    const nb = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < len; i += 1) nd[i] = (Math.random() * 2 - 1) * (1 - i / len);
    n.buffer = nb;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 1.1;
    const ng = this.ctx.createGain();
    ng.gain.value = gain * 0.35;
    n.connect(bp).connect(ng);
    ng.connect(this.master);
    n.start(when);
  }

  /** Aliran audio hasil campuran untuk MediaRecorder. */
  get recordStream() {
    return this.recordDest ? this.recordDest.stream : null;
  }

  async resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      // Jangan ditunggu tanpa batas: kalau browser menahan AudioContext
      // (kebijakan autoplay), promise resume() bisa menggantung lama dan
      // seluruh alur mulai ikut macet. Cukup dicoba, hasilnya tidak menentukan.
      await Promise.race([
        this.ctx.resume().catch(() => {}),
        new Promise((r) => setTimeout(r, 800)),
      ]);
    }
  }
}
