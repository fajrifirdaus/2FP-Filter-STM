/**
 * video_fx.js — seluruh lapisan visual interaktif di atas kanvas 2D.
 *
 * Dirancang agar tampil menarik, autentik seperti angklung bambu Sunda, dan
 * tetap sangat ringan (< 1,5 ms per frame) tanpa pustaka eksternal:
 *  1. Kerangka tangan tematik: tulang digabung (batching 2 stroke) dan jari
 *     yang terdeteksi terangkat menyala emas bambu.
 *  2. Angklung bambu Sunda: bingkai penuh, tabung dasar horizontal, tabung
 *     berjenjang dengan potongan serong khas angklung, ikatan rotan silang,
 *     interpolasi 60 FPS di antara deteksi 83 ms, serta getaran mikro (tremolo)
 *     dan peluruhan cahaya yang benar-benar padam saat tangan diam.
 *  3. Partikel not balok (♪ ♫ ♬) + riak ketukan emas + lengkungan arah goyangan
 *     TANPA ctx.shadowBlur di dalam loop agar FPS tidak turun saat goyang cepat.
 *  4. Visualizer bambu simetris dengan peak-hold emas dan cache gradasi.
 */

import { CONFIG, NOTE_NAMES, SIDE, fingerStates } from './config.js';

/** Palet warna panggung yang bisa diganti instan tanpa biaya FPS. */
export const THEMES = {
  saung: {
    bambooLight: '#f3d48c',
    bambooBright: '#fff0c4',
    bambooMid: '#c99749',
    bambooDark: '#734f21',
    bambooCut: 'rgba(54, 34, 11, 0.56)',
    frameStroke: '#6b491f',
    rattan: 'rgba(250, 232, 185, 0.62)',
    auraRgb: '255, 214, 120',
    accentRgb: '127, 209, 138',
    boneIdle: 'rgba(130, 208, 152, 0.36)',
    boneActive: 'rgba(246, 208, 122, 0.88)',
    tipActive: '#ffe8a8',
    tipIdle: 'rgba(148, 214, 166, 0.65)',
    wristColor: '#7fd18a',
    barTop: 'rgba(255, 226, 148, 0.96)',
    barMid: 'rgba(196, 184, 96, 0.9)',
    barBot: 'rgba(98, 162, 92, 0.88)',
    peakColor: 'rgba(255, 236, 174, 0.92)',
    hueBase: 39,
    hueSpan: 18,
  },
  senja: {
    bambooLight: '#f6bc78',
    bambooBright: '#ffe6bf',
    bambooMid: '#cc7b3b',
    bambooDark: '#6e3616',
    bambooCut: 'rgba(56, 22, 8, 0.58)',
    frameStroke: '#663216',
    rattan: 'rgba(255, 222, 178, 0.64)',
    auraRgb: '255, 164, 92',
    accentRgb: '255, 182, 116',
    boneIdle: 'rgba(235, 165, 125, 0.35)',
    boneActive: 'rgba(255, 204, 128, 0.9)',
    tipActive: '#ffe5ba',
    tipIdle: 'rgba(235, 165, 125, 0.65)',
    wristColor: '#ffaa70',
    barTop: 'rgba(255, 214, 138, 0.96)',
    barMid: 'rgba(232, 138, 76, 0.9)',
    barBot: 'rgba(158, 76, 52, 0.88)',
    peakColor: 'rgba(255, 228, 170, 0.92)',
    hueBase: 20,
    hueSpan: 24,
  },
  malam: {
    bambooLight: '#d8f0a4',
    bambooBright: '#f4ffd6',
    bambooMid: '#7cb874',
    bambooDark: '#2c5938',
    bambooCut: 'rgba(16, 40, 24, 0.6)',
    frameStroke: '#284f33',
    rattan: 'rgba(225, 248, 195, 0.58)',
    auraRgb: '124, 244, 168',
    accentRgb: '110, 238, 166',
    boneIdle: 'rgba(110, 205, 170, 0.34)',
    boneActive: 'rgba(196, 250, 146, 0.9)',
    tipActive: '#e8ffc6',
    tipIdle: 'rgba(120, 210, 175, 0.62)',
    wristColor: '#6eeea6',
    barTop: 'rgba(224, 252, 162, 0.96)',
    barMid: 'rgba(116, 218, 148, 0.9)',
    barBot: 'rgba(42, 128, 96, 0.88)',
    peakColor: 'rgba(238, 255, 196, 0.92)',
    hueBase: 86,
    hueSpan: 48,
  },
};

/** Sambungan tulang telapak (selalu masuk kelompok latar). */
const PALM_BONES = [
  [0, 1], [0, 5], [0, 17],
  [5, 9], [9, 13], [13, 17],
];

/** Sambungan tulang per jari (jempol..kelingking) untuk highlight jari aktif. */
const FINGER_BONES = [
  [[1, 2], [2, 3], [3, 4]],         // jempol (0)
  [[5, 6], [6, 7], [7, 8]],         // telunjuk (1)
  [[9, 10], [10, 11], [11, 12]],    // tengah (2)
  [[13, 14], [14, 15], [15, 16]],   // manis (3)
  [[17, 18], [18, 19], [19, 20]],   // kelingking (4)
];

const FINGER_TIPS = [4, 8, 12, 16, 20];
const NOTE_GLYPHS = ['♪', '♫', '♬'];
const FONT_SIZES = [13, 17, 21];

/** Partikel not balok & cincin riak aktif. */
const particles = [];
const ripples = [];

/** Status visual halus per tangan (interpolasi 60 FPS + peluruhan glow). */
const renderHands = {
  [SIDE.LEFT]: freshRenderHand(),
  [SIDE.RIGHT]: freshRenderHand(),
};

/** Status visualizer (smoothing & peak-hold) + cache gradasi. */
let barLevels = new Float32Array(0);
let barPeaks = new Float32Array(0);
let cacheKey = '';
let cachedVg = null;
let cachedBarGrad = null;

function freshRenderHand() {
  return {
    init: false,
    x: 0.5,
    y: 0.5,
    scale: 1,
    tilt: 0,
    lastHits: 0,
    hitEnergy: 0,
    arcLife: 0,
    arcDir: 1,
  };
}

function getTheme() {
  return THEMES[CONFIG.video.theme] || THEMES.saung;
}

function ensureGradients(ctx, w, h, themeKey, theme) {
  const key = `${w}x${h}:${themeKey}`;
  if (key === cacheKey && cachedVg && cachedBarGrad) return;
  cacheKey = key;

  const vg = ctx.createLinearGradient(0, h * 0.72, 0, h);
  vg.addColorStop(0, 'rgba(6, 10, 8, 0)');
  vg.addColorStop(0.55, 'rgba(6, 10, 8, 0.34)');
  vg.addColorStop(1, 'rgba(6, 10, 8, 0.78)');
  cachedVg = vg;

  const baseY = h - 8;
  const maxH = h * 0.21;
  const bg = ctx.createLinearGradient(0, baseY - maxH, 0, baseY);
  bg.addColorStop(0, theme.barTop);
  bg.addColorStop(0.52, theme.barMid);
  bg.addColorStop(1, theme.barBot);
  cachedBarGrad = bg;
}

/**
 * Menggambar kerangka tangan 21 titik dengan gaya tematik bambu.
 * Jari yang dihitung terangkat menyala emas, sehingga pengguna langsung tahu
 * jari mana yang sedang dibaca untuk memilih nada.
 */
function drawHandSkeleton(ctx, lm, w, h, mirrored, scale, theme) {
  if (!lm || lm.length < 21) return;
  const px = (i) => (mirrored ? 1 - lm[i].x : lm[i].x) * w;
  const py = (i) => lm[i].y * h;
  const up = fingerStates(lm);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1) Semua tulang telapak + jari tertekuk dalam SATU stroke.
  ctx.strokeStyle = theme.boneIdle;
  ctx.lineWidth = Math.max(1.5, 2.0 * scale);
  ctx.beginPath();
  for (const [a, b] of PALM_BONES) {
    ctx.moveTo(px(a), py(a));
    ctx.lineTo(px(b), py(b));
  }
  for (let f = 0; f < 5; f += 1) {
    if (up[f]) continue;
    for (const [a, b] of FINGER_BONES[f]) {
      ctx.moveTo(px(a), py(a));
      ctx.lineTo(px(b), py(b));
    }
  }
  ctx.stroke();

  // 2) Semua tulang jari yang terangkat dalam SATU stroke emas menyala.
  ctx.strokeStyle = theme.boneActive;
  ctx.lineWidth = Math.max(2.1, 2.8 * scale);
  ctx.beginPath();
  for (let f = 0; f < 5; f += 1) {
    if (!up[f]) continue;
    for (const [a, b] of FINGER_BONES[f]) {
      ctx.moveTo(px(a), py(a));
      ctx.lineTo(px(b), py(b));
    }
  }
  ctx.stroke();

  // 3) Titik ujung jari (aktif menyala, tertekuk redup) + cincin pergelangan.
  for (let f = 0; f < 5; f += 1) {
    const tip = FINGER_TIPS[f];
    const tx = px(tip);
    const ty = py(tip);
    if (up[f]) {
      ctx.fillStyle = `rgba(${theme.auraRgb}, 0.28)`;
      ctx.beginPath();
      ctx.arc(tx, ty, 6.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = up[f] ? theme.tipActive : theme.tipIdle;
    ctx.beginPath();
    ctx.arc(tx, ty, (up[f] ? 3.5 : 2.2) * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Titik acuan pergelangan (indeks 0).
  const wx = px(0);
  const wy = py(0);
  ctx.strokeStyle = theme.wristColor;
  ctx.lineWidth = Math.max(1.5, 1.8 * scale);
  ctx.beginPath();
  ctx.arc(wx, wy, 4.8 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(10, 15, 12, 0.85)';
  ctx.fill();

  ctx.restore();
}

/**
 * Menggambar satu angklung bambu Sunda di sekitar pergelangan tangan.
 * Memakai bentuk siluet khas: bingkai U, tabung dasar resonansi, tabung
 * bambu berjenjang dengan coakan/potongan serong, dan ikatan rotan silang.
 */
function drawAngklung(ctx, cx, cy, scale, note, tilt, hitEnergy, arcLife, arcDir, side, tMs, theme) {
  const tubes = CONFIG.video.tubes;
  const tubeW = 10.5 * scale;
  const gap = 4.2 * scale;
  const innerW = tubes * tubeW + (tubes - 1) * gap;
  const framePad = 8 * scale;
  const halfFrame = innerW / 2 + framePad;
  const aktif = note.muted ? 0 : Math.max(1, (note.index % 4) + 1);

  const botY = 30 * scale;
  const midY = 6 * scale;
  const topBarY = -28 * scale;
  const baseTubeH = 9.5 * scale;

  // Getaran mikro tabung saat ketukan (tremolo visual).
  const vibAmp = hitEnergy * 2.2 * scale;
  const vibX = vibAmp > 0.05 ? Math.sin(tMs * 0.068) * vibAmp : 0;
  const vibTilt = hitEnergy * Math.sin(tMs * 0.058) * 0.11;

  ctx.save();
  ctx.translate(cx, cy - 8 * scale);
  ctx.rotate(tilt + vibTilt);

  // 1) Aura radial halus di belakang angklung saat berbunyi (ringan, tanpa shadowBlur).
  if (hitEnergy > 0.02 && !note.muted) {
    const auraR = (halfFrame + 24 * scale) * (0.95 + hitEnergy * 0.22);
    const auraGrad = ctx.createRadialGradient(0, -4 * scale, 4 * scale, 0, -4 * scale, auraR);
    auraGrad.addColorStop(0, `rgba(${theme.auraRgb}, ${(0.34 * hitEnergy).toFixed(3)})`);
    auraGrad.addColorStop(0.55, `rgba(${theme.auraRgb}, ${(0.14 * hitEnergy).toFixed(3)})`);
    auraGrad.addColorStop(1, `rgba(${theme.auraRgb}, 0)`);
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, -4 * scale, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2) Lengkungan arah goyangan (motion arc) singkat saat ketukan.
  if (arcLife > 0.02) {
    const dir = arcDir >= 0 ? 1 : -1;
    ctx.strokeStyle = `rgba(${theme.auraRgb}, ${(arcLife * 0.75).toFixed(3)})`;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    const r1 = halfFrame + 9 * scale;
    const r2 = halfFrame + 16 * scale;
    const aStart = dir > 0 ? -0.58 : Math.PI - 0.58;
    const aEnd = dir > 0 ? 0.58 : Math.PI + 0.58;
    ctx.beginPath();
    ctx.arc(0, -2 * scale, r1, aStart, aEnd);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.strokeStyle = `rgba(${theme.auraRgb}, ${(arcLife * 0.42).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, -2 * scale, r2, aStart + 0.12, aEnd - 0.12);
    ctx.stroke();
  }

  // 3) Bingkai bambu belakang: tiang kiri, tiang kanan, palang atas & tengah.
  ctx.strokeStyle = theme.frameStroke;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2.5, 4.2 * scale);
  ctx.beginPath();
  // Tiang samping kiri & kanan.
  ctx.moveTo(-halfFrame, topBarY - 6 * scale);
  ctx.lineTo(-halfFrame, botY + 2 * scale);
  ctx.moveTo(halfFrame, topBarY - 6 * scale);
  ctx.lineTo(halfFrame, botY + 2 * scale);
  // Palang atas & palang penahan tengah.
  ctx.moveTo(-halfFrame - 4 * scale, topBarY);
  ctx.lineTo(halfFrame + 4 * scale, topBarY);
  ctx.moveTo(-halfFrame - 2 * scale, midY);
  ctx.lineTo(halfFrame + 2 * scale, midY);
  ctx.stroke();

  // Sorotan tipis pada rangka supaya terlihat bulat.
  ctx.strokeStyle = 'rgba(255, 234, 185, 0.28)';
  ctx.lineWidth = Math.max(1, 1.3 * scale);
  ctx.beginPath();
  ctx.moveTo(-halfFrame - 2 * scale, topBarY - 1 * scale);
  ctx.lineTo(halfFrame + 2 * scale, topBarY - 1 * scale);
  ctx.moveTo(-halfFrame, midY - 1 * scale);
  ctx.lineTo(halfFrame, midY - 1 * scale);
  ctx.stroke();

  // 4) Tabung bambu berjenjang (tinggi naik teratur + coakan serong khas angklung).
  const isLeft = side === SIDE.LEFT;
  for (let i = 0; i < tubes; i += 1) {
    // Susun tinggi melandai menghadap ke tengah panggung agar simetris untuk dua tangan.
    const stepIdx = isLeft ? i : tubes - 1 - i;
    const h = (38 + stepIdx * 7.5) * scale;
    const nyala = i < aktif;
    const xBase = -innerW / 2 + i * (tubeW + gap);
    // Tabung yang menyala ikut bergetar halus saat dipukul.
    const x = xBase + (nyala ? vibX * (i % 2 === 0 ? 1 : -0.7) : 0);
    const yBottom = botY - 2 * scale;
    const yTop = yBottom - h;

    // Gradasi silinder melintang (gelap -> terang -> gelap).
    const grad = ctx.createLinearGradient(x, 0, x + tubeW, 0);
    grad.addColorStop(0, theme.bambooDark);
    grad.addColorStop(0.32, nyala ? (hitEnergy > 0.15 ? theme.bambooBright : theme.bambooLight) : theme.bambooMid);
    grad.addColorStop(0.62, nyala ? theme.bambooLight : theme.bambooMid);
    grad.addColorStop(1, theme.bambooDark);

    ctx.fillStyle = grad;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, yTop, tubeW, h, [3 * scale, 3 * scale, 2 * scale, 2 * scale]);
    } else {
      ctx.rect(x, yTop, tubeW, h);
    }
    ctx.fill();

    // Potongan serong / coakan lidah khas tabung angklung pada 35% bagian atas.
    const cutH = h * 0.36;
    ctx.fillStyle = theme.bambooCut;
    ctx.beginPath();
    ctx.moveTo(x + tubeW * 0.18, yTop + 2 * scale);
    ctx.lineTo(x + tubeW * 0.84, yTop + 2 * scale);
    ctx.lineTo(x + tubeW * 0.84, yTop + cutH);
    ctx.quadraticCurveTo(x + tubeW * 0.5, yTop + cutH + 3.5 * scale, x + tubeW * 0.18, yTop + cutH * 0.72);
    ctx.closePath();
    ctx.fill();

    // Kilau tepi saat tabung aktif berbunyi.
    if (nyala && hitEnergy > 0.05) {
      ctx.strokeStyle = `rgba(${theme.auraRgb}, ${(0.75 * hitEnergy).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, yTop, tubeW, h, 3 * scale);
      } else {
        ctx.rect(x, yTop, tubeW, h);
      }
      ctx.stroke();
    }

    // Ruas bambu (buku melengkung di separuh bawah tabung).
    ctx.strokeStyle = 'rgba(62, 38, 12, 0.48)';
    ctx.lineWidth = Math.max(1, 1.1 * scale);
    const node1 = yBottom - h * 0.28;
    const node2 = yBottom - h * 0.55;
    for (const ny of [node1, node2]) {
      ctx.beginPath();
      ctx.ellipse(x + tubeW / 2, ny, tubeW / 2 - 0.4, 1.8 * scale, 0, 0, Math.PI);
      ctx.stroke();
    }

    // Bibir tabung atas (elips terang + lubang gelap berongga).
    ctx.fillStyle = nyala ? theme.bambooBright : theme.bambooLight;
    ctx.beginPath();
    ctx.ellipse(x + tubeW / 2, yTop + 0.5 * scale, tubeW / 2, 2.1 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(38, 22, 8, 0.86)';
    ctx.beginPath();
    ctx.ellipse(x + tubeW / 2, yTop + 0.5 * scale, Math.max(1, tubeW / 2 - 1.5 * scale), 1.15 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5) Tabung dasar resonansi horizontal (ciri ikonik angklung Sunda).
  const baseGrad = ctx.createLinearGradient(0, botY - baseTubeH / 2, 0, botY + baseTubeH / 2);
  baseGrad.addColorStop(0, theme.bambooLight);
  baseGrad.addColorStop(0.45, theme.bambooMid);
  baseGrad.addColorStop(1, theme.bambooDark);
  ctx.fillStyle = baseGrad;
  const baseW = (halfFrame + 6 * scale) * 2;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(-baseW / 2, botY - baseTubeH / 2, baseW, baseTubeH, 4.5 * scale);
  } else {
    ctx.rect(-baseW / 2, botY - baseTubeH / 2, baseW, baseTubeH);
  }
  ctx.fill();

  // Lubang gelap kecil di kedua ujung tabung dasar.
  ctx.fillStyle = 'rgba(32, 19, 7, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-baseW / 2 + 2 * scale, botY, 1.8 * scale, baseTubeH * 0.34, 0, 0, Math.PI * 2);
  ctx.ellipse(baseW / 2 - 2 * scale, botY, 1.8 * scale, baseTubeH * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6) Ikatan rotan menyilang (×) di 4 sudut rangka.
  ctx.strokeStyle = theme.rattan;
  ctx.lineWidth = Math.max(1.1, 1.5 * scale);
  const crossR = 3.2 * scale;
  const knots = [
    [-halfFrame, topBarY],
    [halfFrame, topBarY],
    [-halfFrame, midY],
    [halfFrame, midY],
  ];
  ctx.beginPath();
  for (const [kx, ky] of knots) {
    ctx.moveTo(kx - crossR, ky - crossR);
    ctx.lineTo(kx + crossR, ky + crossR);
    ctx.moveTo(kx + crossR, ky - crossR);
    ctx.lineTo(kx - crossR, ky + crossR);
  }
  ctx.stroke();

  ctx.restore();

  // 7) Lencana (pill) nada aktif di bawah tabung dasar, selalu jelas di segala cahaya.
  const labelText = note.muted ? '–' : note.name;
  const pillY = cy + 36 * scale;
  const fontSize = Math.round(13 * scale);
  ctx.save();
  ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  const tw = ctx.measureText(labelText).width;
  const pw = Math.max(30 * scale, tw + 18 * scale);
  const ph = 20 * scale;
  const px = cx - pw / 2;
  const py = pillY - ph / 2;

  ctx.fillStyle = note.muted
    ? 'rgba(10, 14, 12, 0.62)'
    : hitEnergy > 0.1
      ? `rgba(${theme.auraRgb}, ${(0.22 + 0.16 * hitEnergy).toFixed(3)})`
      : 'rgba(10, 15, 12, 0.84)';
  ctx.strokeStyle = note.muted
    ? 'rgba(255, 255, 255, 0.16)'
    : `rgba(${theme.auraRgb}, ${(0.55 + 0.45 * hitEnergy).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, 1.3 * scale);
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(px, py, pw, ph, ph / 2);
  } else {
    ctx.rect(px, py, pw, ph);
  }
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = note.muted ? 'rgba(255, 255, 255, 0.42)' : theme.bambooBright;
  ctx.fillText(labelText, cx, pillY + 0.5);
  ctx.restore();
}

/** Menambahkan partikel not balok (♪ ♫ ♬) + riak emas pada titik ketukan. */
export function spawnParticle(x, y, noteIndex, strength) {
  const theme = getTheme();

  // Cincin riak ketukan (tetap muncul meski partikel dimatikan? Ikuti showParticles).
  if (!CONFIG.video.showParticles) return;

  ripples.push({
    x,
    y: y + 26,
    r: 14,
    maxR: 62 + strength * 36,
    life: 1,
    decay: 2.3,
  });
  if (ripples.length > 16) ripples.shift();

  const count = 4 + Math.round(strength * 5);
  const noteName = NOTE_NAMES[Math.max(0, noteIndex)] || '♪';
  for (let i = 0; i < count; i += 1) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const spd = 75 + Math.random() * 185 * strength;
    const isLabel = i === 0;
    const size = isLabel ? 13 : FONT_SIZES[(Math.random() * FONT_SIZES.length) | 0];
    particles.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      sway: (Math.random() - 0.5) * 32,
      phase: Math.random() * Math.PI * 2,
      life: 1,
      decay: 0.95 + Math.random() * 0.85,
      size,
      glyph: isLabel ? noteName : NOTE_GLYPHS[(Math.random() * NOTE_GLYPHS.length) | 0],
      hue: theme.hueBase + Math.random() * theme.hueSpan,
      isLabel,
    });
  }
  // Batasi jumlah partikel agar tetap super ringan walau digoyang secepat mungkin.
  if (particles.length > 110) particles.splice(0, particles.length - 110);
}

/** Menggambar visualizer bambu simetris dari tengah dengan peak-hold emas. */
function drawVisualizer(ctx, w, h, spectrum, micLevel, dt, theme) {
  const bars = CONFIG.video.bars;
  if (barLevels.length !== bars) {
    barLevels = new Float32Array(bars);
    barPeaks = new Float32Array(bars);
  }

  // Lapisan vignette gelap bawah (di-cache per ukuran & tema).
  ctx.fillStyle = cachedVg;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Garis denyut vokal tipis di dasar layar.
  const baseY = h - 7;
  if (micLevel > 0.02) {
    ctx.fillStyle = `rgba(${theme.auraRgb}, ${(Math.min(0.45, micLevel * 0.55)).toFixed(3)})`;
    ctx.fillRect(w * 0.08, baseY + 1, w * 0.84, 2.2);
  }

  const padX = w * 0.03;
  const usableW = w - padX * 2;
  const barW = usableW / bars;
  const half = bars / 2;
  const maxH = h * 0.205;
  const smoothRise = 1 - Math.exp(-26 * dt);
  const smoothFall = 1 - Math.exp(-10 * dt);
  const peakFall = dt * 0.42;

  ctx.fillStyle = cachedBarGrad;
  for (let i = 0; i < bars; i += 1) {
    // Petakan simetris: nada vokal utama di tengah, merambat ke sisi kiri & kanan.
    const distFromCenter = Math.abs(i + 0.5 - half) / half;
    let target = 0;
    if (spectrum && spectrum.length) {
      const bin = Math.min(
        spectrum.length - 1,
        Math.floor(Math.pow(distFromCenter, 1.25) * (spectrum.length * 0.42)),
      );
      target = Math.pow(spectrum[bin] / 255, 0.72) * 0.88;
    }
    // Sedikit denyut dasar dari volume RMS agar responsif terhadap senandung lembut.
    const floorPulse = micLevel * (0.58 - distFromCenter * 0.28);
    target = Math.max(target, floorPulse);

    const prev = barLevels[i];
    const next = prev + (target - prev) * (target > prev ? smoothRise : smoothFall);
    barLevels[i] = next;

    if (next > barPeaks[i]) {
      barPeaks[i] = next;
    } else {
      barPeaks[i] = Math.max(next, barPeaks[i] - peakFall);
    }

    const bh = Math.max(3, next * maxH);
    const x = padX + i * barW + barW * 0.18;
    const bw = Math.max(2, barW * 0.64);
    const y = baseY - bh;

    // Batang bambu berujung bulat di atas.
    const r = Math.min(bw / 2, 3.2);
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, bw, bh, [r, r, 1, 1]);
    } else {
      ctx.rect(x, y, bw, bh);
    }
    ctx.fill();
  }

  // Ruas bambu horizontal halus pada batang yang cukup tinggi (1 batch warna).
  ctx.fillStyle = 'rgba(10, 16, 12, 0.32)';
  for (let i = 0; i < bars; i += 1) {
    const bh = barLevels[i] * maxH;
    if (bh < 22) continue;
    const x = padX + i * barW + barW * 0.18;
    const bw = Math.max(2, barW * 0.64);
    ctx.fillRect(x, baseY - bh * 0.48, bw, 1.3);
  }

  // Titik puncak (peak-hold) emas mengambang pelan.
  ctx.fillStyle = theme.peakColor;
  for (let i = 0; i < bars; i += 1) {
    const p = barPeaks[i];
    if (p < 0.04) continue;
    const x = padX + i * barW + barW * 0.18;
    const bw = Math.max(2, barW * 0.64);
    const py = baseY - Math.max(4, p * maxH) - 3;
    ctx.fillRect(x, py, bw, 2.2);
  }
}

/**
 * Menggambar seluruh lapisan efek di atas gambar kamera.
 */
export function drawScene(ctx, w, h, video, states, spectrum, micLevel, dt, tMs) {
  const themeKey = CONFIG.video.theme || 'saung';
  const theme = getTheme();
  ensureGradients(ctx, w, h, themeKey, theme);

  // 1) Gambar kamera (dicerminkan bila mirror aktif).
  ctx.save();
  if (CONFIG.video.mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  if (video && video.readyState >= 2) {
    ctx.drawImage(video, 0, 0, w, h);
  } else {
    ctx.fillStyle = '#0d120f';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 2) Visualizer bambu + vignette lembut di bagian bawah.
  drawVisualizer(ctx, w, h, spectrum, micLevel, dt, theme);

  // 3) Cincin riak ketukan di belakang angklung.
  if (ripples.length > 0) {
    ctx.save();
    ctx.lineWidth = 2;
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const rp = ripples[i];
      rp.life -= rp.decay * dt;
      if (rp.life <= 0) {
        ripples.splice(i, 1);
        continue;
      }
      const prog = 1 - rp.life;
      const rad = rp.r + (rp.maxR - rp.r) * (1 - Math.pow(1 - prog, 2));
      ctx.strokeStyle = `rgba(${theme.auraRgb}, ${(rp.life * 0.62).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rad, rad * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4) Kerangka tangan + angklung per tangan (dengan interpolasi 60 FPS).
  const posAlpha = 1 - Math.exp(-18 * dt);
  const tiltAlpha = 1 - Math.exp(-14 * dt);

  for (const side of [SIDE.LEFT, SIDE.RIGHT]) {
    const st = states?.[side];
    const rs = renderHands[side];
    if (!st || !st.present) {
      rs.init = false;
      rs.hitEnergy = 0;
      rs.arcLife = 0;
      rs.lastHits = 0;
      continue;
    }

    const targetScale = Math.min(1.5, Math.max(0.75, st.size * 9.2));
    const targetTilt = Math.max(-0.42, Math.min(0.42, st.velocitySign * 0.28));

    if (!rs.init) {
      rs.x = st.x;
      rs.y = st.y;
      rs.scale = targetScale;
      rs.tilt = targetTilt;
      rs.lastHits = st.hits;
      rs.init = true;
    } else {
      rs.x += (st.x - rs.x) * posAlpha;
      rs.y += (st.y - rs.y) * posAlpha;
      rs.scale += (targetScale - rs.scale) * posAlpha;
      rs.tilt += (targetTilt - rs.tilt) * tiltAlpha;
    }

    // Deteksi ketukan baru -> picu kilau + getaran tremolo + motion arc, lalu luruh alami.
    if (st.hits > rs.lastHits) {
      rs.lastHits = st.hits;
      rs.hitEnergy = Math.min(1, 0.72 + st.lastHitStrength * 0.28);
      rs.arcLife = 1;
      rs.arcDir = st.velocitySign || 1;
    } else {
      rs.hitEnergy = Math.max(0, rs.hitEnergy - dt * 2.6);
      rs.arcLife = Math.max(0, rs.arcLife - dt * 5.2);
    }

    if (CONFIG.video.showLandmarks && st.lm) {
      drawHandSkeleton(ctx, st.lm, w, h, CONFIG.video.mirror, rs.scale, theme);
    }

    drawAngklung(
      ctx,
      rs.x * w,
      rs.y * h,
      rs.scale,
      st.note,
      rs.tilt,
      rs.hitEnergy,
      rs.arcLife,
      rs.arcDir,
      side,
      tMs,
      theme,
    );
  }

  // 5) Partikel not balok ringan (tanpa shadowBlur & tanpa save/restore di loop).
  if (particles.length > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let lastFont = '';

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += (p.vx + Math.sin(tMs * 0.008 + p.phase) * p.sway) * dt;
      p.y += p.vy * dt;
      p.vy -= 110 * dt;
      p.vx *= Math.max(0, 1 - 1.5 * dt);
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      const alpha = Math.max(0, Math.min(1, p.life));

      // Halo hangat ringan pengganti shadowBlur.
      ctx.globalAlpha = alpha * 0.24;
      ctx.fillStyle = `hsl(${p.hue}, 96%, 72%)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // Simbol not balok / label nada tajam.
      ctx.globalAlpha = alpha;
      const font = p.isLabel
        ? `700 ${p.size}px "Segoe UI", system-ui, sans-serif`
        : `600 ${p.size}px "Segoe UI Symbol", "Segoe UI", serif`;
      if (font !== lastFont) {
        ctx.font = font;
        lastFont = font;
      }
      ctx.fillStyle = `hsl(${p.hue}, 100%, ${Math.round(64 + alpha * 24)}%)`;
      ctx.fillText(p.glyph, p.x, p.y);
    }

    ctx.restore();
  }
}

/** Menghapus partikel, riak, dan status render halus (mis. saat berhenti). */
export function clearParticles() {
  particles.length = 0;
  ripples.length = 0;
  renderHands[SIDE.LEFT] = freshRenderHand();
  renderHands[SIDE.RIGHT] = freshRenderHand();
  barLevels.fill(0);
  barPeaks.fill(0);
}
