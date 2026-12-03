/**
 * app.js — perekat. Di sini TIDAK ada matematika sinyal dan tidak ada gambar.
 *
 * Urutan pemrosesan tiap frame (ini yang ditanyakan saat showcase):
 *
 *   kamera ──> ambil frame ──> HandLandmarker ──> gesture.js
 *                                                  ├─ jumlah jari  -> nada
 *                                                  └─ kecepatan    -> ketukan
 *        ├─ ketukan ──> audio_fx.playNote() ─────────┐
 *        ├─ ketukan ──> video_fx.spawnParticle()     │
 *        ├─ mikrofon ─> analyser (spektrum, RMS) ────┤
 *        └──────────────────────────────────────────> video_fx.drawScene()
 *                                                     └─> canvas ──> recorder
 */

import { CONFIG } from './config.js';
import { startCamera, stopStream, layoutCanvas } from './camera.js';
import { ensureLandmarker, detectHands, closeLandmarker } from './landmark.js';
import { GestureEngine } from './gesture.js';
import { AudioFx } from './audio_fx.js';
import { drawScene, spawnParticle, clearParticles } from './video_fx.js';
import { Recorder, pickMimeType, formatDidukung } from './recorder.js';
import { Hud } from './hud.js';
import { Profiler } from './profiler.js';

const els = {
  video: document.getElementById('video'),
  canvas: document.getElementById('stage'),
  btnStart: document.getElementById('btnStart'),
  btnStop: document.getElementById('btnStop'),
  btnRec: document.getElementById('btnRec'),
  status: document.getElementById('statusLine'),
  setup: document.getElementById('setupNote'),
  recNote: document.getElementById('recFormatNote'),
  recFormats: Array.from(document.querySelectorAll('input[name="recFormat"]')),
};

const engine = new GestureEngine();
const audio = new AudioFx();
const hud = new Hud();
const profiler = new Profiler(CONFIG.debug.profile);
const recorder = new Recorder(els.canvas, {
  fps: CONFIG.video.recordFps,
  // Diteruskan supaya Recorder bisa memeriksa status AudioContext sebelum
  // memutuskan apakah jalur audio layak dipakai.
  audioCtx: audio.ctx,
});

let stream = null;
let running = false;
let rafId = 0;
let lastTs = 0;
let lastVideoTime = -1;
let busy = false;
let gl = null;
/** Hasil deteksi terakhir, dipakai ulang di antara dua deteksi. */
let lastHands = [];
/** Kapan deteksi terakhir selesai dijalankan (ms). */
let lastDetectAt = 0;

/** Format rekaman yang sedang dipilih pengguna. */
let formatRekaman = 'mp4';

/** Keterangan singkat tiap format, ditampilkan di bawah pilihan. */
const CATATAN_FORMAT = {
  mp4: 'H.264 + AAC, bisa diputar di HP dan WhatsApp.',
  webm: 'VP9 + Opus, berkas lebih kecil, cocok untuk web.',
};

/**
 * Mengunci atau membuka pilihan format.
 *
 * Pilihan harus dikunci selama merekam, karena format sudah ditetapkan saat
 * rekaman dimulai. Kalau pengguna masih bisa mengubahnya di tengah rekaman,
 * layar akan menampilkan pilihan yang tidak sesuai dengan isi berkasnya, dan
 * itu menipu.
 *
 * @param {boolean} kunci true untuk mengunci.
 */
function kunciPilihanFormat(kunci) {
  for (const input of els.recFormats) {
    // Yang memang tidak didukung browser tetap nonaktif, jangan dibuka.
    const didukung = formatDidukung(input.value);
    input.disabled = kunci || !didukung;
  }
  const grup = document.getElementById('recFormatGroup');
  if (grup) grup.classList.toggle('locked', kunci);
}

/**
 * Menyiapkan pilihan format rekaman: menonaktifkan yang tidak didukung browser
 * dan menampilkan keterangan sesuai pilihan.
 */
function siapkanPilihanFormat() {
  for (const input of els.recFormats) {
    const didukung = formatDidukung(input.value);
    input.disabled = !didukung;
    if (!didukung && input.checked) {
      // Kalau yang terpilih ternyata tidak didukung, pindahkan ke yang didukung.
      const lain = els.recFormats.find((x) => formatDidukung(x.value));
      if (lain) lain.checked = true;
    }
    input.addEventListener('change', () => {
      if (!input.checked) return;
      formatRekaman = input.value;
      if (els.recNote) els.recNote.textContent = CATATAN_FORMAT[input.value] || '';
      // Kalau kamera sudah menyala, status di layar harus ikut menyebut format
      // yang baru dipilih. Tanpa ini status masih menyebut format lama.
      if (running && !recorder.isRecording) {
        const mime = pickMimeType(formatRekaman);
        setStatus(`format rekaman: ${mime || 'tidak didukung'}`);
      }
    });
  }

  const terpilih = els.recFormats.find((x) => x.checked);
  if (terpilih) {
    formatRekaman = terpilih.value;
    if (els.recNote) els.recNote.textContent = CATATAN_FORMAT[formatRekaman] || '';
  }

  // Kalau tidak ada satu pun yang didukung, katakan terus terang.
  if (!els.recFormats.some((x) => !x.disabled)) {
    for (const input of els.recFormats) input.disabled = true;
    if (els.recNote) els.recNote.textContent = 'Browser ini tidak mendukung perekaman video.';
  }
}

siapkanPilihanFormat();

function setStatus(text) {
  hud.setStatus(text);
}

/** Menyalakan kamera, mikrofon, model, lalu memulai loop. */
async function startAll() {
  if (running) return { ok: false, reason: 'sudah berjalan' };
  els.btnStart.disabled = true;
  setStatus('meminta izin kamera & mikrofon');

  try {
    stream = await startCamera();
  } catch (err) {
    els.btnStart.disabled = false;
    const msg =
      err?.name === 'NotAllowedError'
        ? 'Izin kamera/mikrofon ditolak. Klik ikon kamera di bilah alamat lalu pilih Allow.'
        : err?.name === 'NotFoundError'
          ? 'Kamera atau mikrofon tidak ditemukan pada perangkat ini.'
          : `Gagal membuka kamera: ${err?.message || err}`;
    setStatus(msg);
    els.setup.hidden = false;
    return { ok: false, reason: msg };
  }

  els.video.srcObject = stream;
  await els.video.play().catch(() => {});
  await new Promise((resolve) => {
    if (els.video.videoWidth) return resolve();
    els.video.onloadedmetadata = () => resolve();
  });

  layoutCanvas(els.video, els.canvas, CONFIG.video.width);
  els.canvas.classList.add('live');

  await audio.init();
  audio.attachMic(stream);
  await audio.resume();
  // Recorder dibuat sebelum AudioContext ada, jadi status context diteruskan
  // di sini. Tanpa ini pemeriksaan jalur audio selalu melihat null.
  recorder.audioCtx = audio.ctx;

  await ensureLandmarker(setStatus);

  running = true;
  lastTs = 0;
  lastVideoTime = -1;
  els.btnStart.disabled = true;
  els.btnStop.disabled = false;
  els.btnRec.disabled = false;
  els.setup.hidden = true;

  const audioInfo =
    audio.mode === 'sample'
      ? `rekaman angklung (${audio.samples.size} berkas, tanpa pitch shift)`
      : 'sintesis cadangan (sampel tidak ditemukan)';
  const ctxNote =
    audio.ctx.state === 'running'
      ? ''
      : ' · AUDIO BELUM AKTIF, klik sekali lagi di halaman';
  setStatus(`siap — suara: ${audioInfo} · rekam: ${pickMimeType(formatRekaman) || 'tidak didukung'}${ctxNote}`);

  rafId = requestAnimationFrame(loop);
  return { ok: true };
}

/** Menghentikan kamera, audio, dan loop. */
async function stopAll() {
  running = false;
  cancelAnimationFrame(rafId);
  if (recorder.isRecording) {
    try {
      await recorder.stop();
    } catch (_) {
      /* diabaikan */
    }
  }
  hud.setRecording(false);
  stopStream(stream);
  stream = null;
  els.video.srcObject = null;
  audio.detachMic();
  engine.reset();
  clearParticles();
  // Hasil deteksi terakhir harus dibuang, kalau tidak tangan lama masih dipakai
  // saat kamera dinyalakan ulang.
  lastHands = [];
  lastDetectAt = 0;
  lastVideoTime = -1;
  els.btnStart.disabled = false;
  els.btnStop.disabled = true;
  els.btnRec.disabled = true;
  // Tombol harus kembali berbunyi "Rekam", kalau tidak akan tertinggal tulisan
  // "Simpan" dari rekaman sebelumnya.
  aturTombolRekam(false);
  els.canvas.classList.remove('live');
  setStatus('berhenti');
}

/**
 * Satu langkah pemrosesan.
 *
 * Deteksi tangan TIDAK dijalankan setiap frame. Alasannya hasil ukur: satu kali
 * deteksi butuh 64 sampai 82 ms di kartu grafis terpadu, jadi kalau dijalankan
 * setiap frame seluruh aplikasi terkunci pada kecepatan itu.
 *
 * Antara dua deteksi, hasil deteksi terakhir DIPAKAI ULANG. Kalau dikosongkan,
 * tangan akan dianggap hilang setiap frame yang dilewati, dan angklung berkedip.
 * Posisi tangan memang tidak bergerak selama itu, jadi memakai hasil terakhir
 * adalah pilihan yang benar, bukan sekadar jalan pintas.
 */
async function loop() {
  if (!running) return;
  const now = performance.now();
  const dt = lastTs ? Math.min(0.1, (now - lastTs) / 1000) : 1 / 30;
  lastTs = now;

  profiler.frameMulai_(now);

  // Deteksi hanya dijalankan kalau: tidak sedang sibuk, ada frame kamera baru,
  // DAN sudah lewat interval minimum sejak deteksi terakhir.
  const adaFrameBaru = els.video.currentTime !== lastVideoTime;
  const sudahCukupLama = now - lastDetectAt >= CONFIG.detect.intervalMs;
  let hands = lastHands;

  if (!busy && adaFrameBaru && sudahCukupLama) {
    lastVideoTime = els.video.currentTime;
    busy = true;
    profiler.mulai('1. deteksi tangan');
    try {
      hands = await detectHands(els.video, Math.round(now));
      lastHands = hands;
      lastDetectAt = performance.now();
    } finally {
      profiler.selesai('1. deteksi tangan');
      busy = false;
    }
  }

  const t0 = performance.now();
  profiler.mulai('2. logika gestur');
  const { events, states } = engine.update(hands, now);
  profiler.selesai('2. logika gestur');

  profiler.mulai('3. bunyi + partikel');
  for (const ev of events) {
    audio.playNote(ev.note.index, ev.strength, ev.note.freq);
    const scale = Math.min(1.5, Math.max(0.7, states[ev.side].size * 9));
    spawnParticle(ev.x * els.canvas.width, ev.y * els.canvas.height - 40 * scale, ev.note.index, ev.strength);
    hud.addHit();
  }
  profiler.selesai('3. bunyi + partikel');

  profiler.mulai('4. baca spektrum');
  const spectrum = audio.spectrum();
  const level = audio.micLevel();
  profiler.selesai('4. baca spektrum');

  profiler.mulai('5. gambar');
  drawScene(
    els.canvas.getContext('2d'),
    els.canvas.width,
    els.canvas.height,
    els.video,
    states,
    spectrum,
    level,
    dt,
    now,
  );
  profiler.selesai('5. gambar');

  profiler.mulai('6. HUD');
  hud.setNotes(states);
  hud.tick(now, performance.now() - t0);
  profiler.selesai('6. HUD');

  profiler.frameSelesai(performance.now());
  rafId = requestAnimationFrame(loop);
}

/**
 * Mengubah tulisan dan gaya tombol rekam.
 *
 * Saat belum merekam, tombolnya berbunyi "Rekam". Saat sedang merekam, tombol
 * yang sama berubah menjadi "Simpan", karena klik berikutnya memang menyimpan
 * berkas, bukan memulai rekaman baru. Kalau tulisannya tetap "Rekam", pengguna
 * bisa mengira sedang memulai rekaman kedua.
 *
 * @param {boolean} sedangMerekam
 */
function aturTombolRekam(sedangMerekam) {
  if (sedangMerekam) {
    els.btnRec.textContent = 'Simpan';
    els.btnRec.classList.add('recording');
    els.btnRec.title = 'Hentikan rekaman lalu simpan berkasnya';
  } else {
    els.btnRec.textContent = 'Rekam';
    els.btnRec.classList.remove('recording');
    els.btnRec.title = 'Mulai merekam kanvas dan suara';
  }
}

/** Tombol rekam: mulai atau berhenti lalu unduh. */
async function toggleRecord() {
  if (!running) return;
  if (!recorder.isRecording) {
    // Coba bangunkan AudioContext sekali lagi tepat sebelum merekam. Kalau
    // ternyata masih ditahan browser, Recorder yang menangani sendiri.
    await audio.resume();
    const res = recorder.start(audio.recordStream, formatRekaman);
    if (!res.ok) {
      setStatus(`rekam gagal: ${res.reason}`);
      return;
    }
    hud.setRecording(true);
    aturTombolRekam(true);
    // Format sudah ditetapkan sekarang. Kunci pilihannya supaya layar tidak
    // menampilkan pilihan yang berbeda dari isi berkas.
    kunciPilihanFormat(true);
    setStatus(`merekam (${res.mime}) — tekan Simpan kalau sudah selesai`);
    return;
  }
  hud.setRecording(false);
  aturTombolRekam(false);
  kunciPilihanFormat(false);
  setStatus('menutup berkas rekaman');
  try {
    const out = await recorder.stop();
    const mb = (out.size / 1_048_576).toFixed(1);
    const audioNote = out.hasAudio
      ? 'bersuara'
      : `TANPA SUARA (${out.reason})`;
    setStatus(`rekaman terunduh: ${out.filename} (${mb} MB, ${out.seconds.toFixed(1)} s, ${audioNote})`);
  } catch (err) {
    setStatus(`rekam gagal: ${err.message}`);
  }
}

els.btnStart.addEventListener('click', startAll);
els.btnStop.addEventListener('click', stopAll);
els.btnRec.addEventListener('click', toggleRecord);

// Klik pertama di mana saja membangunkan AudioContext. Ini penting karena
// sebagian browser menahan AudioContext sampai ada gestur pengguna yang
// dianggap sah, dan tanpa ini rekaman bisa keluar tanpa suara.
const wakeAudio = () => {
  if (audio.ctx) audio.resume();
};
document.addEventListener('pointerdown', wakeAudio, { passive: true });
document.addEventListener('keydown', wakeAudio);

window.addEventListener('beforeunload', () => {
  running = false;
  stopStream(stream);
  closeLandmarker();
});

/**
 * Mengisi penanda versi di kaki halaman.
 *
 * Isinya tiga hal, semuanya untuk memastikan halaman yang terbuka memang versi
 * terbaru dan bukan sisa server atau cache lama:
 *
 *   versi  : diambil dari CONFIG.versi, satu sumber saja
 *   dimuat : jam browser saat halaman dibuka. Kalau tidak berubah setelah
 *            refresh, berarti halaman diambil dari cache
 *   port   : port server yang sedang dipakai, berguna saat ada beberapa server
 *            hidup bersamaan dan kita perlu tahu yang mana yang menjawab
 */
function isiPenandaVersi() {
  const versi = document.getElementById('versiApp');
  if (versi) versi.textContent = CONFIG.versi || '?';

  const waktu = document.getElementById('versiWaktu');
  if (waktu) {
    waktu.textContent = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  const port = document.getElementById('versiPort');
  if (port) {
    const p = location.port || (location.protocol === 'https:' ? '443' : '80');
    port.textContent = `${location.hostname}:${p}`;
  }
}

isiPenandaVersi();

// Kait pengujian: dipakai untuk menyuntik kamera palsu saat verifikasi.
window.__dbg = {
  start: startAll,
  stop: stopAll,
  record: toggleRecord,
  engine,
  audio,
  hud,
  recorder,
  profiler,
  get running() {
    return running;
  },
  states: () => engine.sides,
  config: CONFIG,
  gl: () => gl,
};
