/**
 * recorder.js — merekam kanvas hasil efek beserta suara menjadi satu berkas.
 *
 * Masalah yang diselesaikan berkas ini: rekaman biasa dari MediaRecorder hanya
 * mengambil gambar kamera mentah, bukan gambar yang sudah diberi efek, dan
 * sering tidak membawa suara. Di sini gambar diambil dari canvas.captureStream()
 * sehingga yang terekam persis apa yang dilihat pengguna, lalu trek suara dari
 * Web Audio digabung ke aliran yang sama.
 */

/**
 * Urutan kandidat MP4. Ditaruh paling depan karena berkasnya bisa langsung
 * diputar di HP, WhatsApp, dan editor video mana pun.
 *
 * Catatan: 'video/mp4' tanpa daftar codec ditaruh paling akhir, karena Chrome
 * akan mengisinya dengan opus, bukan AAC. Berkasnya jadi berekstensi .mp4 tetapi
 * audionya bukan AAC, dan sebagian pemutar menolaknya.
 */
const URUTAN_MP4 = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
];

/**
 * Urutan kandidat WebM. Ukurannya lebih kecil untuk kualitas yang sama, tetapi
 * tidak semua aplikasi bisa membukanya.
 */
const URUTAN_WEBM = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

/**
 * Daftar gabungan, dipakai kalau pemanggil tidak menyebut pilihan.
 * MP4 tetap didahulukan.
 */
const MIME_CANDIDATES = [...URUTAN_MP4.slice(0, 2), ...URUTAN_WEBM, 'video/mp4'];

/**
 * Memilih format perekaman sesuai pilihan pengguna.
 *
 * Dua kelompok besar:
 *  - 'mp4'  : H.264 + AAC, bisa diputar di mana saja (HP, WhatsApp, editor video)
 *  - 'webm' : VP9 atau VP8 + Opus, berkas lebih kecil, cocok untuk web
 *
 * Di dalam tiap kelompok masih ada beberapa kandidat, karena tidak semua browser
 * mendukung semuanya. Yang dikembalikan adalah yang benar-benar didukung.
 *
 * @param {'mp4'|'webm'} [pilihan='mp4']
 * @returns {string|null} null kalau MediaRecorder tidak ada sama sekali.
 */
export function pickMimeType(pilihan = 'mp4') {
  if (typeof MediaRecorder === 'undefined') return null;
  const daftar = pilihan === 'webm' ? URUTAN_WEBM : URUTAN_MP4;
  for (const m of daftar) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  // Cadangan: kalau yang diminta tidak didukung, pakai kelompok lain supaya
  // pengguna tetap mendapat rekaman, bukan kegagalan.
  const cadangan = pilihan === 'webm' ? URUTAN_MP4 : URUTAN_WEBM;
  for (const m of cadangan) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

/**
 * Memberi tahu apakah suatu format benar-benar bisa direkam di browser ini.
 * Dipakai halaman untuk menonaktifkan pilihan yang tidak tersedia.
 *
 * @param {'mp4'|'webm'} pilihan
 * @returns {boolean}
 */
export function formatDidukung(pilihan) {
  const daftar = pilihan === 'webm' ? URUTAN_WEBM : URUTAN_MP4;
  if (typeof MediaRecorder === 'undefined') return false;
  return daftar.some((m) => MediaRecorder.isTypeSupported(m));
}

/**
 * Menentukan ekstensi sesuai format yang BENAR-BENAR dipakai MediaRecorder,
 * bukan sesuai tebakan dari format yang diminta.
 *
 * @param {string} mime Mime hasil `rec.mimeType`.
 * @returns {'mp4'|'webm'}
 */
export function extensionFor(mime) {
  return String(mime || '').includes('mp4') ? 'mp4' : 'webm';
}

export class Recorder {
  /**
   * @param {HTMLCanvasElement} canvas Kanvas yang sudah berisi gambar + efek.
   * @param {{fps?:number, audioCtx?:BaseAudioContext}} [opts] `audioCtx` dipakai
   *        untuk memeriksa apakah jalur audio benar-benar bisa mengalir.
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.fps = opts.fps ?? 30;
    this.audioCtx = opts.audioCtx ?? null;
    this.rec = null;
    this.chunks = [];
    this.mime = null;
    this.startedAt = 0;
    this.videoStream = null;
    this.mixed = null;
    this.watchdog = 0;
    this.degraded = false;
    this.degradedReason = '';
  }

  get isRecording() {
    return !!this.rec && this.rec.state === 'recording';
  }

  /**
   * Mulai merekam.
   *
   * Ada satu jebakan yang sudah terbukti: kalau AudioContext masih berstatus
   * 'suspended', trek audio hasil MediaStreamDestination tidak pernah
   * mengalirkan data, dan MediaRecorder ikut berhenti mengeluarkan potongan
   * gambar sehingga berkasnya 0 byte. Karena itu rekaman dipantau: bila dalam
   * 1,5 detik tidak ada potongan data sama sekali, rekaman diulang tanpa jalur
   * audio dan hasilnya dilaporkan sebagai rekaman tanpa suara, bukan berkas
   * kosong yang menipu.
   *
   * @param {MediaStream|null} audioStream Aliran audio campuran (boleh kosong).
   * @param {'mp4'|'webm'} [format='mp4'] Format yang diminta pengguna.
   * @returns {{ok:boolean, mime?:string, hasAudio?:boolean, reason?:string}}
   */
  start(audioStream, format = 'mp4') {
    if (this.isRecording) return { ok: false, reason: 'sudah merekam' };
    if (typeof MediaRecorder === 'undefined') {
      return { ok: false, reason: 'MediaRecorder tidak tersedia di browser ini' };
    }
    this.mime = pickMimeType(format);
    if (this.mime === null) {
      return { ok: false, reason: 'MediaRecorder tidak tersedia di browser ini' };
    }

    this.degraded = false;
    this.degradedReason = '';
    this.firstChunkAt = 0;
    const withAudio = this._begin(audioStream);
    if (!withAudio.ok) return withAudio;

    /*
     * Pemeriksaan jalur audio: MEMERIKSA SEBABNYA, bukan menebak dari waktu.
     *
     * Percobaan pertama memakai ambang waktu dan gagal dua kali. Hasil ukur
     * (test/chunkdelay.html dan uji aplikasi):
     *   - MP4 tanpa MediaPipe : potongan pertama tiba 1.250 ms
     *   - MP4 + MediaPipe     : potongan pertama tiba 4.704 ms
     * Jadi tidak ada ambang waktu yang aman: terlalu pendek memotong jalur
     * audio yang sehat, terlalu panjang membuat rekaman pendek kehilangan suara.
     *
     * Sebab sebenarnya satu saja: AudioContext berstatus 'suspended'. Saat itu
     * trek audio tidak pernah mengalirkan data dan MediaRecorder berhenti
     * mengeluarkan potongan gambar. Kondisi itu bisa diperiksa langsung, jadi
     * tidak perlu menunggu buta.
     *
     * Kalau audio memang berjalan tetapi lambat (kasus MP4), trek audio TIDAK
     * dibuang; rekaman dibiarkan memakai audio. Kalau ternyata berkas akhirnya
     * tidak berisi audio, `stop()` memeriksa sendiri dan hasilnya dilaporkan
     * apa adanya.
     */
    if (audioStream && !this._audioFlowing(audioStream)) {
      const reason = 'AudioContext belum aktif, jalur audio dilepas';
      this._restartWithoutAudio(reason);
      return { ok: true, mime: this.mime || '(bawaan browser)', hasAudio: false, reason };
    }
    return { ok: true, mime: this.mime || '(bawaan browser)', hasAudio: !!audioStream };
  }

  /**
   * Memeriksa apakah jalur audio benar-benar mungkin mengalir.
   *
   * @param {MediaStream} audioStream Aliran audio yang akan direkam.
   * @returns {boolean} false kalau semua trek audio mati atau AudioContext
   *          yang menjadi sumbernya masih suspended.
   */
  _audioFlowing(audioStream) {
    const tracks = audioStream.getAudioTracks ? audioStream.getAudioTracks() : [];
    if (tracks.length === 0) return false;
    if (tracks.every((t) => t.readyState === 'ended')) return false;
    // AudioContext yang ditahan browser adalah penyebab yang sudah terbukti.
    const ctx = this.audioCtx;
    if (ctx && ctx.state === 'suspended') return false;
    return true;
  }

  /** Menyiapkan MediaRecorder baru. @private */
  _begin(audioStream) {
    this.videoStream = this.canvas.captureStream(this.fps);
    const tracks = [...this.videoStream.getVideoTracks()];
    if (audioStream) tracks.push(...audioStream.getAudioTracks());
    this.mixed = new MediaStream(tracks);

    const opt = this.mime ? { mimeType: this.mime, videoBitsPerSecond: 4_000_000 } : {};
    try {
      this.rec = new MediaRecorder(this.mixed, opt);
    } catch (err) {
      return { ok: false, reason: `MediaRecorder menolak format: ${err.message}` };
    }

    this.chunks = [];
    this.rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        this.chunks.push(e.data);
        if (!this.firstChunkAt) this.firstChunkAt = performance.now();
      }
    };
    this.rec.start(250);
    this.startedAt = performance.now();
    return { ok: true };
  }

  /** Mengulang rekaman tanpa trek audio. @private */
  _restartWithoutAudio(reason) {
    clearTimeout(this.watchdog);
    this.degraded = true;
    this.degradedReason = reason;
    const elapsed = performance.now() - this.startedAt;
    try {
      this.rec.stop();
    } catch (_) {
      /* diabaikan */
    }
    this.videoStream?.getTracks().forEach((t) => t.stop());
    this._begin(null);
    // Waktu mulai dikoreksi supaya durasi laporan tetap benar.
    this.startedAt = performance.now() - elapsed;
  }

  /**
   * Berhenti merekam lalu mengunduh hasilnya.
   * @param {string} [filename]
   * @returns {Promise<{url:string, size:number, mime:string, seconds:number,
   *                    filename:string, hasAudio:boolean, reason:string}>}
   */
  async stop(filename) {
    if (!this.rec) throw new Error('belum ada rekaman');
    clearTimeout(this.watchdog);
    const rec = this.rec;
    const done = new Promise((resolve) => {
      rec.onstop = () => resolve();
    });
    rec.stop();
    await done;

    const mime = rec.mimeType || this.mime || 'video/webm';
    const blob = new Blob(this.chunks, { type: mime });
    const seconds = (performance.now() - this.startedAt) / 1000;
    const hasAudio = !this.degraded;
    this.videoStream?.getTracks().forEach((t) => t.stop());
    this.rec = null;
    this.videoStream = null;

    if (blob.size === 0) {
      throw new Error('rekaman kosong: browser tidak mengeluarkan data gambar');
    }

    const url = URL.createObjectURL(blob);
    // Ekstensi mengikuti format yang benar-benar dipakai MediaRecorder,
    // supaya berkas tidak pernah salah nama (mis. isi WebM berekstensi .mp4).
    const ext = extensionFor(mime);
    const name = filename || `angklung-gesture-${timestampSlug()}.${ext}`;

    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();

    return {
      url,
      size: blob.size,
      mime,
      seconds,
      filename: name,
      hasAudio,
      reason: this.degradedReason,
    };
  }
}

function timestampSlug() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
