/**
 * app.js — perekat antarmuka, kamera, pelacakan tangan, audio, rekaman,
 * sidebar drawer, panduan lagu, dan pengaturan cepat.
 *
 * Urutan pemrosesan tiap frame:
 *
 *   kamera ──> ambil frame ──> HandLandmarker (tiap 83 ms) ──> gesture.js
 *                                                              ├─ jumlah jari -> nada
 *                                                              └─ kecepatan   -> ketukan
 *        ├─ ketukan ──> audio_fx.playNote() + SongGuide ──────┐
 *        ├─ ketukan ──> video_fx.spawnParticle()              │
 *        ├─ mikrofon ─> analyser (spektrum, RMS) ─────────────┤
 *        └───────────────────────────────────────────────────> video_fx.drawScene()
 *                                                              └─> canvas ──> recorder / foto
 */

import { CONFIG, NOTE_FREQ, NOTE_NAMES } from './config.js';
import { startCamera, stopStream, layoutCanvas } from './camera.js';
import { ensureLandmarker, detectHands, closeLandmarker } from './landmark.js';
import { GestureEngine } from './gesture.js';
import { AudioFx } from './audio_fx.js';
import { drawScene, spawnParticle, clearParticles } from './video_fx.js';
import { Recorder, pickMimeType, formatDidukung } from './recorder.js';
import { Hud } from './hud.js';
import { Profiler } from './profiler.js';
import { SONGS, SongGuide, fingerHint } from './songs.js';

const els = {
  video: document.getElementById('video'),
  canvas: document.getElementById('stage'),
  stageWrap: document.getElementById('stageWrap'),
  stageIntro: document.getElementById('stageIntro'),
  btnStart: document.getElementById('btnStart'),
  btnStartHero: document.getElementById('btnStartHero'),
  btnIntroSongs: document.getElementById('btnIntroSongs'),
  btnStop: document.getElementById('btnStop'),
  btnRec: document.getElementById('btnRec'),
  btnSnap: document.getElementById('btnSnap'),
  btnFullscreen: document.getElementById('btnFullscreen'),
  btnOpenSongs: document.getElementById('btnOpenSongs'),
  btnOpenSettings: document.getElementById('btnOpenSettings'),
  btnOpenGuide: document.getElementById('btnOpenGuide'),
  btnCloseDrawer: document.getElementById('btnCloseDrawer'),
  btnToggleMic: document.getElementById('btnToggleMic'),
  btnToggleLandmarks: document.getElementById('btnToggleLandmarks'),
  btnToggleMirror: document.getElementById('btnToggleMirror'),
  drawer: document.getElementById('drawer'),
  drawerBackdrop: document.getElementById('drawerBackdrop'),
  drawerTabs: Array.from(document.querySelectorAll('.drawer-tabs .tab-btn')),
  tabPanels: {
    guide: document.getElementById('tab-guide'),
    songs: document.getElementById('tab-songs'),
    settings: document.getElementById('tab-settings'),
  },
  setup: document.getElementById('setupNote'),
  recNote: document.getElementById('recFormatNote'),
  recFormatGroup: document.getElementById('recFormatGroup'),
  recFormats: Array.from(document.querySelectorAll('input[name="recFormat"]')),
  dockFormatSwitch: document.getElementById('dockFormatSwitch'),
  dockFormatBtns: Array.from(document.querySelectorAll('#dockFormatSwitch .fmt-pill')),
  scaleKeys: Array.from(document.querySelectorAll('.scale-key')),
  // Pengaturan
  themeBtns: Array.from(document.querySelectorAll('[data-theme-opt]')),
  optLandmarks: document.getElementById('optLandmarks'),
  optMirror: document.getElementById('optMirror'),
  optParticles: document.getElementById('optParticles'),
  optMicEnabled: document.getElementById('optMicEnabled'),
  optSensitivity: document.getElementById('optSensitivity'),
  valSensitivity: document.getElementById('valSensitivity'),
  // Panduan lagu
  songBadge: document.getElementById('songBadge'),
  songBar: document.getElementById('songBar'),
  songTitle: document.getElementById('songTitle'),
  songProgress: document.getElementById('songProgress'),
  songHint: document.getElementById('songHint'),
  songSteps: document.getElementById('songSteps'),
  songList: document.getElementById('songList'),
  btnSongPreview: document.getElementById('btnSongPreview'),
  btnSongRestart: document.getElementById('btnSongRestart'),
  btnSongClose: document.getElementById('btnSongClose'),
};

const stageCtx = els.canvas.getContext('2d');
const engine = new GestureEngine();
const audio = new AudioFx();
const hud = new Hud();
const profiler = new Profiler(CONFIG.debug.profile);
const songGuide = new SongGuide();
const recorder = new Recorder(els.canvas, {
  fps: CONFIG.video.recordFps,
  audioCtx: audio.ctx,
});

let stream = null;
let running = false;
let rafId = 0;
let lastTs = 0;
let lastVideoTime = -1;
let busy = false;
let gl = null;
let lastHands = [];
let lastDetectAt = 0;
let formatRekaman = 'mp4';
let previewTimer = 0;
let previewingSongId = null;

const CATATAN_FORMAT = {
  mp4: 'H.264 + AAC, bisa diputar di HP dan WhatsApp.',
  webm: 'VP9 + Opus, berkas lebih kecil, cocok untuk web.',
};

/* ---------- Status & Pemberitahuan ---------- */
function setStatus(text, state = null) {
  hud.setStatus(text, state);
}

if (location.protocol === 'file:' && els.setup) {
  els.setup.hidden = false;
  setStatus('Buka lewat http://localhost (jalankan jalankan-lokal.bat)', 'warn');
}

/* ---------- Sidebar Drawer (Slide-Over) ---------- */
function setDrawerTab(tabName) {
  for (const btn of els.drawerTabs) {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  for (const [key, panel] of Object.entries(els.tabPanels)) {
    if (!panel) continue;
    const active = key === tabName;
    panel.hidden = !active;
    panel.classList.toggle('active', active);
  }
}

function openDrawer(tabName = 'guide') {
  setDrawerTab(tabName);
  if (els.drawerBackdrop) els.drawerBackdrop.hidden = false;
  if (els.drawer) {
    els.drawer.classList.add('open');
    els.drawer.setAttribute('aria-hidden', 'false');
  }
}

function closeDrawer() {
  if (els.drawer) {
    els.drawer.classList.remove('open');
    els.drawer.setAttribute('aria-hidden', 'true');
  }
  if (els.drawerBackdrop) els.drawerBackdrop.hidden = true;
}

function toggleDrawer(tabName = 'guide') {
  const isOpen = els.drawer?.classList.contains('open');
  if (isOpen) closeDrawer();
  else openDrawer(tabName);
}

els.btnOpenGuide?.addEventListener('click', () => openDrawer('guide'));
els.btnOpenSongs?.addEventListener('click', () => openDrawer('songs'));
els.btnIntroSongs?.addEventListener('click', () => openDrawer('songs'));
els.btnOpenSettings?.addEventListener('click', () => openDrawer('settings'));
els.btnCloseDrawer?.addEventListener('click', closeDrawer);
els.drawerBackdrop?.addEventListener('click', closeDrawer);
for (const btn of els.drawerTabs) {
  btn.addEventListener('click', () => setDrawerTab(btn.dataset.tab));
}

/* ---------- Format Rekaman (Sinkron Dock + Sidebar) ---------- */
function terapkanFormat(val, notify = false) {
  formatRekaman = val;
  for (const input of els.recFormats) {
    input.checked = input.value === val;
  }
  for (const btn of els.dockFormatBtns) {
    btn.classList.toggle('active', btn.dataset.fmt === val);
  }
  if (els.recNote) els.recNote.textContent = CATATAN_FORMAT[val] || '';
  if (notify && running && !recorder.isRecording) {
    const mime = pickMimeType(formatRekaman);
    setStatus(`Format rekaman: ${mime || 'tidak didukung'}`, 'live');
  }
}

function kunciPilihanFormat(kunci) {
  for (const input of els.recFormats) {
    const didukung = formatDidukung(input.value);
    input.disabled = kunci || !didukung;
  }
  for (const btn of els.dockFormatBtns) {
    const didukung = formatDidukung(btn.dataset.fmt);
    btn.disabled = kunci || !didukung;
  }
  els.recFormatGroup?.classList.toggle('locked', kunci);
  els.dockFormatSwitch?.classList.toggle('locked', kunci);
}

function siapkanPilihanFormat() {
  for (const input of els.recFormats) {
    const didukung = formatDidukung(input.value);
    input.disabled = !didukung;
    if (!didukung && input.checked) {
      const lain = els.recFormats.find((x) => formatDidukung(x.value));
      if (lain) lain.checked = true;
    }
    input.addEventListener('change', () => {
      if (input.checked) terapkanFormat(input.value, true);
    });
  }
  for (const btn of els.dockFormatBtns) {
    const fmt = btn.dataset.fmt;
    btn.disabled = !formatDidukung(fmt);
    btn.addEventListener('click', () => {
      if (btn.disabled || recorder.isRecording) return;
      terapkanFormat(fmt, true);
    });
  }

  const terpilih = els.recFormats.find((x) => x.checked);
  if (terpilih) terapkanFormat(terpilih.value, false);

  if (!els.recFormats.some((x) => !x.disabled)) {
    for (const input of els.recFormats) input.disabled = true;
    for (const btn of els.dockFormatBtns) btn.disabled = true;
    if (els.recNote) els.recNote.textContent = 'Browser ini tidak mendukung perekaman video.';
  }
}

siapkanPilihanFormat();

/* ---------- Pengaturan Visual, Tema, Mikrofon & Sensitivitas ---------- */
function applyTheme(themeName) {
  CONFIG.video.theme = themeName;
  document.documentElement.dataset.theme = themeName;
  for (const btn of els.themeBtns) {
    btn.classList.toggle('active', btn.dataset.themeOpt === themeName);
  }
}

for (const btn of els.themeBtns) {
  btn.addEventListener('click', () => {
    applyTheme(btn.dataset.themeOpt);
    hud.toast(`Tema: ${btn.textContent.trim()}`);
  });
}

function setMicEnabled(on, showToast = false) {
  const next = audio.setMicEnabled(on);
  if (els.optMicEnabled) els.optMicEnabled.checked = next;
  if (els.btnToggleMic) {
    els.btnToggleMic.textContent = next ? 'Mic: Hidup' : 'Mic: Mati';
    els.btnToggleMic.classList.toggle('on', next);
    els.btnToggleMic.classList.toggle('muted', !next);
    els.btnToggleMic.setAttribute('aria-pressed', String(next));
  }
  if (showToast) {
    if (running && next && !audio.hasMic) {
      hud.toast('Mikrofon tidak tersedia di perangkat ini');
    } else {
      hud.toast(next ? 'Mikrofon dihidupkan' : 'Mikrofon dimatikan');
    }
  }
}

els.btnToggleMic?.addEventListener('click', () => setMicEnabled(!audio.micEnabled, true));
els.optMicEnabled?.addEventListener('change', () => setMicEnabled(els.optMicEnabled.checked, true));

function setLandmarks(on, showToast = false) {
  CONFIG.video.showLandmarks = Boolean(on);
  if (els.optLandmarks) els.optLandmarks.checked = CONFIG.video.showLandmarks;
  if (els.btnToggleLandmarks) {
    els.btnToggleLandmarks.classList.toggle('on', CONFIG.video.showLandmarks);
    els.btnToggleLandmarks.setAttribute('aria-pressed', String(CONFIG.video.showLandmarks));
  }
  if (showToast) {
    hud.toast(CONFIG.video.showLandmarks ? 'Kerangka tangan aktif' : 'Mode panggung bersih');
  }
}

function setMirror(on) {
  CONFIG.video.mirror = Boolean(on);
  if (els.optMirror) els.optMirror.checked = CONFIG.video.mirror;
  if (els.btnToggleMirror) {
    els.btnToggleMirror.classList.toggle('on', CONFIG.video.mirror);
    els.btnToggleMirror.setAttribute('aria-pressed', String(CONFIG.video.mirror));
  }
}

els.btnToggleLandmarks?.addEventListener('click', () => setLandmarks(!CONFIG.video.showLandmarks, true));
els.optLandmarks?.addEventListener('change', () => setLandmarks(els.optLandmarks.checked, false));

els.btnToggleMirror?.addEventListener('click', () => setMirror(!CONFIG.video.mirror));
els.optMirror?.addEventListener('change', () => setMirror(els.optMirror.checked));

els.optParticles?.addEventListener('change', () => {
  CONFIG.video.showParticles = els.optParticles.checked;
  if (!CONFIG.video.showParticles) clearParticles();
});

els.optSensitivity?.addEventListener('input', () => {
  const v = Number(els.optSensitivity.value) / 100;
  CONFIG.shake.minPeakToPeak = v;
  const label = v <= 0.09 ? 'Sensitif' : v >= 0.17 ? 'Mantap' : 'Normal';
  if (els.valSensitivity) els.valSensitivity.textContent = `${label} (${v.toFixed(2)})`;
});

/* ---------- Audio Preview (Tes 8 Nada & Dengar Melodi) ---------- */
async function ensureAudioReady() {
  if (!audio.ctx) await audio.init();
  await audio.resume();
}

async function playPreviewNote(noteIndex) {
  await ensureAudioReady();
  const idx = Math.max(0, Math.min(7, noteIndex | 0));
  audio.playNote(idx, 1, NOTE_FREQ[idx]);
  hud.flashNote(idx);
  if (running) {
    const x = ((idx + 0.5) / 8) * els.canvas.width;
    spawnParticle(x, els.canvas.height * 0.72, idx, 0.9);
  }
  handleSongProgress(idx, performance.now());
}

for (const btn of els.scaleKeys) {
  btn.addEventListener('click', () => {
    playPreviewNote(Number(btn.dataset.note));
  });
}

/* ---------- Panduan Lagu (Play-Along) ---------- */
function stopSongPreview() {
  clearTimeout(previewTimer);
  previewTimer = 0;
  previewingSongId = null;
  if (els.btnSongPreview) els.btnSongPreview.textContent = '▶ Dengar';
  renderSongList();
}

async function toggleSongPreview(song) {
  if (!song) return;
  if (previewingSongId === song.id) {
    stopSongPreview();
    return;
  }
  stopSongPreview();
  await ensureAudioReady();
  previewingSongId = song.id;
  if (els.btnSongPreview && songGuide.song?.id === song.id) {
    els.btnSongPreview.textContent = '■ Stop';
  }
  renderSongList();

  let i = 0;
  const playNext = () => {
    if (previewingSongId !== song.id) return;
    if (i >= song.steps.length) {
      stopSongPreview();
      return;
    }
    const step = song.steps[i];
    audio.playNote(step.n, 0.96, NOTE_FREQ[step.n]);
    hud.flashNote(step.n);
    i += 1;
    previewTimer = setTimeout(playNext, step.ms || song.tempoMs || 400);
  };
  playNext();
}

function renderSongBar() {
  const song = songGuide.song;
  if (!song) {
    if (els.songBar) els.songBar.hidden = true;
    if (els.songBadge) els.songBadge.hidden = true;
    hud.setTargetNote(-1);
    return;
  }

  if (els.songBar) els.songBar.hidden = false;
  if (els.songBadge) els.songBadge.hidden = false;
  if (els.songTitle) els.songTitle.textContent = song.title;
  if (els.songProgress) {
    els.songProgress.textContent = `${Math.min(songGuide.step, song.steps.length)}/${song.steps.length}`;
  }
  if (els.btnSongPreview) {
    els.btnSongPreview.textContent = previewingSongId === song.id ? '■ Stop' : '▶ Dengar';
  }

  if (songGuide.completed) {
    if (els.songHint) els.songHint.textContent = 'Selesai! Tekan ↺ untuk mengulang';
    hud.setTargetNote(-1);
  } else {
    const cur = song.steps[songGuide.step];
    const h = fingerHint(cur.n);
    if (els.songHint) {
      els.songHint.textContent = `${h.side} ${h.fingers} jari → ${h.name}`;
    }
    hud.setTargetNote(cur.n);
  }

  if (!els.songSteps) return;
  const start = Math.max(0, songGuide.step - 1);
  const end = Math.min(song.steps.length, start + 7);
  const frag = document.createDocumentFragment();
  for (let i = start; i < end; i += 1) {
    const s = song.steps[i];
    const h = fingerHint(s.n);
    const chip = document.createElement('div');
    chip.className = 'step-chip';
    if (i < songGuide.step) chip.classList.add('done');
    else if (i === songGuide.step && !songGuide.completed) chip.classList.add('current');

    const noteEl = document.createElement('span');
    noteEl.className = 'st-note';
    noteEl.textContent = h.name;
    const subEl = document.createElement('span');
    subEl.className = 'st-sub';
    subEl.textContent = i === songGuide.step && !songGuide.completed
      ? `${h.short} · ${s.l || ''}`.trim()
      : s.l || h.short;
    chip.append(noteEl, subEl);
    frag.appendChild(chip);
  }
  els.songSteps.replaceChildren(frag);
}

function handleSongProgress(noteIndex, nowMs) {
  if (!songGuide.active) return;
  const res = songGuide.onNoteHit(noteIndex, nowMs);
  if (!res.matched) return;
  renderSongBar();
  if (res.finished) {
    hud.toast(`Selesai memainkan ${songGuide.song.title}!`, 3000);
  }
}

function selectSong(songId) {
  stopSongPreview();
  songGuide.select(songId);
  renderSongBar();
  renderSongList();
  if (songGuide.song) {
    closeDrawer();
    hud.toast(`Panduan lagu: ${songGuide.song.title}`);
  }
}

function renderSongList() {
  if (!els.songList) return;
  const frag = document.createDocumentFragment();
  for (const song of SONGS) {
    const isActive = songGuide.song?.id === song.id;
    const isPrev = previewingSongId === song.id;

    const card = document.createElement('div');
    card.className = `song-card${isActive ? ' active' : ''}`;

    const top = document.createElement('div');
    top.className = 'song-card-top';
    const info = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'song-card-title';
    title.textContent = song.title;
    const sub = document.createElement('div');
    sub.className = 'song-card-sub';
    sub.textContent = `${song.origin} · ${song.level} · ${song.steps.length} not`;
    info.append(title, sub);

    const tag = document.createElement('span');
    tag.className = 'song-tag';
    tag.textContent = song.category;
    top.append(info, tag);

    const actions = document.createElement('div');
    actions.className = 'song-card-actions';

    const btnPlay = document.createElement('button');
    btnPlay.type = 'button';
    btnPlay.className = isActive ? '' : 'primary';
    btnPlay.textContent = isActive ? 'Sedang Dipakai' : 'Mainkan';
    btnPlay.addEventListener('click', () => selectSong(song.id));

    const btnDemo = document.createElement('button');
    btnDemo.type = 'button';
    btnDemo.textContent = isPrev ? '■ Stop' : '▶ Dengar';
    btnDemo.addEventListener('click', () => toggleSongPreview(song));

    actions.append(btnPlay, btnDemo);
    card.append(top, actions);
    frag.appendChild(card);
  }
  els.songList.replaceChildren(frag);
}

renderSongList();

els.btnSongPreview?.addEventListener('click', () => toggleSongPreview(songGuide.song));
els.btnSongRestart?.addEventListener('click', () => {
  songGuide.restart();
  renderSongBar();
  hud.toast('Panduan diulang dari awal');
});
els.btnSongClose?.addEventListener('click', () => {
  stopSongPreview();
  songGuide.select(null);
  renderSongBar();
  renderSongList();
});

/* ---------- Kamera, Audio & Loop Utama ---------- */
async function startAll() {
  if (running) return { ok: false, reason: 'sudah berjalan' };
  stopSongPreview();
  els.btnStart.disabled = true;
  if (els.btnStartHero) els.btnStartHero.disabled = true;
  setStatus('Meminta izin kamera & mikrofon…', 'warn');

  try {
    stream = await startCamera();
  } catch (err) {
    els.btnStart.disabled = false;
    if (els.btnStartHero) els.btnStartHero.disabled = false;
    const msg =
      err?.name === 'NotAllowedError'
        ? 'Izin kamera/mikrofon ditolak. Klik ikon kamera di bilah alamat lalu pilih Allow.'
        : err?.name === 'NotFoundError'
          ? 'Kamera atau mikrofon tidak ditemukan pada perangkat ini.'
          : `Gagal membuka kamera: ${err?.message || err}`;
    setStatus(msg, 'warn');
    if (els.setup) els.setup.hidden = false;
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
  recorder.audioCtx = audio.ctx;

  await ensureLandmarker((msg) => setStatus(msg, 'warn'));

  running = true;
  lastTs = 0;
  lastVideoTime = -1;
  els.btnStart.disabled = true;
  if (els.btnStartHero) els.btnStartHero.disabled = true;
  els.btnStop.disabled = false;
  els.btnRec.disabled = false;
  if (els.btnSnap) els.btnSnap.disabled = false;
  if (els.setup) els.setup.hidden = true;
  if (els.stageIntro) els.stageIntro.hidden = true;
  els.stageWrap?.classList.remove('has-intro');

  const audioInfo =
    audio.mode === 'sample'
      ? `rekaman angklung (${audio.samples.size} nada)`
      : 'sintesis cadangan';
  const ctxNote =
    audio.ctx.state === 'running'
      ? ''
      : ' · klik layar untuk aktifkan audio';
  setStatus(`Aktif — ${audioInfo} · ${pickMimeType(formatRekaman) || 'tanpa rekam'}${ctxNote}`, 'live');

  rafId = requestAnimationFrame(loop);
  return { ok: true };
}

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
  lastHands = [];
  lastDetectAt = 0;
  lastVideoTime = -1;
  els.btnStart.disabled = false;
  if (els.btnStartHero) els.btnStartHero.disabled = false;
  els.btnStop.disabled = true;
  els.btnRec.disabled = true;
  if (els.btnSnap) els.btnSnap.disabled = true;
  aturTombolRekam(false);
  kunciPilihanFormat(false);
  els.canvas.classList.remove('live');
  if (els.stageIntro) els.stageIntro.hidden = false;
  els.stageWrap?.classList.add('has-intro');
  hud.setNotes(engine.sides);
  setStatus('Berhenti', 'idle');
}

async function loop() {
  if (!running) return;
  const now = performance.now();
  const dt = lastTs ? Math.min(0.1, (now - lastTs) / 1000) : 1 / 30;
  lastTs = now;

  profiler.frameMulai_(now);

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
    const scale = Math.min(1.5, Math.max(0.75, states[ev.side].size * 9.2));
    spawnParticle(
      ev.x * els.canvas.width,
      ev.y * els.canvas.height - 38 * scale,
      ev.note.index,
      ev.strength,
    );
    hud.addHit();
    hud.flashNote(ev.note.index);
    handleSongProgress(ev.note.index, now);
  }
  profiler.selesai('3. bunyi + partikel');

  profiler.mulai('4. baca spektrum');
  const spectrum = audio.spectrum();
  const level = audio.micLevel();
  profiler.selesai('4. baca spektrum');

  profiler.mulai('5. gambar');
  drawScene(
    stageCtx,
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

/* ---------- Rekaman & Foto Snapshot ---------- */
function aturTombolRekam(sedangMerekam) {
  if (sedangMerekam) {
    els.btnRec.textContent = 'Simpan';
    els.btnRec.classList.add('recording');
    els.btnRec.title = 'Hentikan rekaman lalu simpan berkasnya (R)';
  } else {
    els.btnRec.textContent = 'Rekam';
    els.btnRec.classList.remove('recording');
    els.btnRec.title = 'Mulai merekam kanvas dan suara (R)';
  }
}

async function toggleRecord() {
  if (!running) return;
  if (!recorder.isRecording) {
    await audio.resume();
    const res = recorder.start(audio.recordStream, formatRekaman);
    if (!res.ok) {
      setStatus(`Rekam gagal: ${res.reason}`, 'warn');
      return;
    }
    hud.setRecording(true);
    aturTombolRekam(true);
    kunciPilihanFormat(true);
    setStatus(`Merekam (${res.mime}) — tekan Simpan jika selesai`, 'rec');
    return;
  }
  hud.setRecording(false);
  aturTombolRekam(false);
  kunciPilihanFormat(false);
  setStatus('Menyimpan berkas rekaman…', 'live');
  try {
    const out = await recorder.stop();
    const mb = (out.size / 1_048_576).toFixed(1);
    const audioNote = out.hasAudio ? 'bersuara' : `TANPA SUARA (${out.reason})`;
    setStatus(`Rekaman terunduh: ${out.filename} (${mb} MB, ${out.seconds.toFixed(1)} s, ${audioNote})`, 'live');
    hud.toast(`Tersimpan: ${out.filename}`);
  } catch (err) {
    setStatus(`Rekam gagal: ${err.message}`, 'warn');
  }
}

function takeSnapshot() {
  if (!running) return;
  els.canvas.toBlob((blob) => {
    if (!blob) {
      hud.toast('Gagal mengambil foto');
      return;
    }
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const slug = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    const filename = `angklung-gesture-foto-${slug}.png`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    hud.toast('Foto panggung tersimpan');
  }, 'image/png');
}

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (_) {
    hud.toast('Mode layar penuh tidak tersedia');
  }
}

els.btnStart?.addEventListener('click', startAll);
els.btnStartHero?.addEventListener('click', startAll);
els.btnStop?.addEventListener('click', stopAll);
els.btnRec?.addEventListener('click', toggleRecord);
els.btnSnap?.addEventListener('click', takeSnapshot);
els.btnFullscreen?.addEventListener('click', toggleFullscreen);

/* ---------- Pintasan Keyboard & Wake Audio ---------- */
const wakeAudio = () => {
  if (audio.ctx) audio.resume();
};
document.addEventListener('pointerdown', wakeAudio, { passive: true });
document.addEventListener('keydown', (e) => {
  wakeAudio();
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === 'Escape') {
    closeDrawer();
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'f') {
    e.preventDefault();
    toggleFullscreen();
  } else if (k === 'r' && running) {
    e.preventDefault();
    toggleRecord();
  } else if (k === 'p' && running) {
    e.preventDefault();
    takeSnapshot();
  } else if (k === 'm') {
    e.preventDefault();
    setMicEnabled(!audio.micEnabled, true);
  } else if (k === 'l') {
    e.preventDefault();
    setLandmarks(!CONFIG.video.showLandmarks, true);
  } else if (k === 'h') {
    e.preventDefault();
    toggleDrawer('guide');
  } else if (k >= '1' && k <= '8') {
    playPreviewNote(Number(k) - 1);
  }
});

window.addEventListener('beforeunload', () => {
  running = false;
  stopSongPreview();
  stopStream(stream);
  closeLandmarker();
});

/**
 * Mengisi penanda versi di kaki halaman.
 *
 * Isinya tiga hal, untuk memastikan halaman yang terbuka memang versi terbaru
 * dan bukan sisa server atau cache lama:
 *
 *   versi  : dari CONFIG.versi, satu sumber saja
 *   dimuat : jam browser saat halaman dibuka. Kalau tidak berubah setelah
 *            refresh, berarti halaman diambil dari cache
 *   port   : alamat server yang menjawab, berguna saat ada beberapa server
 *            hidup bersamaan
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

// Kait pengujian: dipertahankan kompatibel penuh untuk verifikasi.
window.__dbg = {
  start: startAll,
  stop: stopAll,
  record: toggleRecord,
  snapshot: takeSnapshot,
  selectSong,
  applyTheme,
  setMicEnabled,
  engine,
  audio,
  hud,
  recorder,
  profiler,
  songGuide,
  get running() {
    return running;
  },
  states: () => engine.sides,
  config: CONFIG,
  gl: () => gl,
};
