/**
 * video_fx.js — semua gambar yang dilihat pengguna.
 *
 * Tiga efek:
 *  1. Angklung bambu virtual: tabung-tabung menempel di atas pergelangan tangan
 *     dan ikut bergoyang. Jumlah tabung yang menyala mengikuti nada aktif.
 *  2. Partikel not balok: muncul dari ujung tabung saat angklung dibunyikan.
 *  3. Visualizer bambu: batang-batang di bagian bawah layar bergerak mengikuti
 *     spektrum dan kekerasan suara mikrofon.
 *
 * Modul ini tidak membaca kamera dan tidak mengolah suara; semua data masuk
 * lewat argumen.
 */

import { CONFIG, NOTE_NAMES, SIDE } from './config.js';

const BAMBOO_LIGHT = '#e8c37a';
const BAMBOO_MID = '#c99a4e';
const BAMBOO_DARK = '#8a6531';
const GLOW = 'rgba(255, 214, 128, 0.85)';

/** Warna titik landmark: pergelangan, jempol, dan jari lain dibedakan. */
const LM_COLORS = {
  wrist: '#7fd18a',
  thumb: '#ff9f6b',
  finger: '#8ecbff',
  joint: 'rgba(255, 255, 255, 0.75)',
};

/**
 * Sambungan tulang tangan menurut urutan indeks MediaPipe.
 *
 * 0 pergelangan; 1-4 jempol; 5-8 telunjuk; 9-12 tengah; 13-16 manis;
 * 17-20 kelingking. Setiap rantai dimulai dari pergelangan atau dari sendi
 * pangkal jari, sesuai anatomi, supaya gambarnya terbaca sebagai tangan.
 */
const HAND_BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],                 // jempol
  [0, 5], [5, 6], [6, 7], [7, 8],                 // telunjuk
  [9, 10], [10, 11], [11, 12],                    // tengah
  [13, 14], [14, 15], [15, 16],                   // manis
  [0, 17], [17, 18], [18, 19], [19, 20],          // kelingking
  [5, 9], [9, 13], [13, 17],                      // tulang telapak
];

/** Partikel not balok yang sedang terbang. */
const particles = [];

/**
 * Menggambar kerangka tangan 21 titik.
 *
 * Ditampilkan supaya pengguna bisa melihat apakah tangannya benar-benar
 * terbaca kamera, dan titik mana yang dipakai untuk mengukur posisi dan
 * jumlah jari. Garisnya dibuat tipis dan semi transparan agar tidak menutupi
 * gambar kamera.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<{x:number,y:number}>} lm 21 landmark ternormalisasi 0..1.
 * @param {number} w Lebar kanvas (piksel).
 * @param {number} h Tinggi kanvas (piksel).
 * @param {boolean} mirrored Apakah koordinat x perlu dicerminkan.
 * @param {number} scale Faktor ukuran titik mengikuti ukuran tangan di layar.
 */
function drawHandSkeleton(ctx, lm, w, h, mirrored, scale) {
  if (!lm || lm.length < 21) return;
  const px = (i) => (mirrored ? 1 - lm[i].x : lm[i].x) * w;
  const py = (i) => lm[i].y * h;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Garis tulang.
  for (const [a, b] of HAND_BONES) {
    const isThumb = a <= 4 && b <= 4;
    ctx.strokeStyle = isThumb ? 'rgba(255, 159, 107, 0.85)' : 'rgba(142, 203, 255, 0.85)';
    ctx.lineWidth = Math.max(2, 2.6 * scale);
    ctx.beginPath();
    ctx.moveTo(px(a), py(a));
    ctx.lineTo(px(b), py(b));
    ctx.stroke();
  }

  // Titik sendi.
  for (let i = 0; i < 21; i += 1) {
    const isWrist = i === 0;
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
    const r = (isWrist ? 4.2 : isTip ? 3.8 : 2.6) * scale;
    ctx.beginPath();
    ctx.arc(px(i), py(i), r, 0, Math.PI * 2);
    ctx.fillStyle = isWrist ? LM_COLORS.wrist : i <= 4 ? LM_COLORS.thumb : LM_COLORS.finger;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(6, 12, 9, 0.8)';
    ctx.stroke();
  }

  // Label kecil di pergelangan: indeks 0, titik acuan posisi dan goyangan.
  ctx.font = `${Math.round(10 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(127, 209, 138, 0.95)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('0', px(0) + 7 * scale, py(0));

  ctx.restore();
}

/**
 * Menggambar satu angklung di sekitar titik pergelangan.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx Pusat horizontal (piksel).
 * @param {number} cy Pusat vertikal (piksel).
 * @param {number} scale Ukuran angklung relatif terhadap lebar layar.
 * @param {{index:number, name:string, muted:boolean}} note
 * @param {number} tilt Kemiringan (radian) dari goyangan.
 * @param {number} glow 0..1 kekuatan cahaya saat dibunyikan.
 */
function drawAngklung(ctx, cx, cy, scale, note, tilt, glow) {
  const tubes = CONFIG.video.tubes;
  const tubeW = 12 * scale;
  const gap = 5 * scale;
  const depth = 5 * scale;
  const totalW = tubes * (tubeW + depth) + (tubes - 1) * gap;
  const aktif = note.muted ? 0 : Math.max(1, (note.index % 4) + 1);
  const topY = -34 * scale;
  const botY = 34 * scale;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Rangka atas dan bawah tempat tabung diikat.
  ctx.strokeStyle = BAMBOO_DARK;
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.moveTo(-totalW / 2 - 2 * scale, topY);
  ctx.lineTo(totalW / 2 + 2 * scale, topY);
  ctx.moveTo(-totalW / 2 - 2 * scale, botY);
  ctx.lineTo(totalW / 2 + 2 * scale, botY);
  ctx.stroke();

  /*
   * Tabung digambar dengan GRADASI melintang plus ujung berongga.
   *
   * Versi ini gabungan dua pendekatan, dipilih setelah diukur
   * (test/banding_versi.html, 500 frame, kanvas 720x405, dua angklung):
   *   pita warna saja (versi lama) : 1,10 ms
   *   gradasi V2 saja (A)          : 1,90 ms
   *   gabungan ini (B)             : 1,57 ms
   *
   * Jadi gabungan ini lebih ringan daripada V2 apa adanya, sekaligus tetap
   * punya kilau gradasi dan bayangan keemasan saat dibunyikan.
   *
   * Kenapa ujung tabung dibuat elips berongga: tanpa itu tabung terbaca
   * sebagai balok berkilau, bukan bambu. Elips terang sebagai bibir, lalu
   * elips gelap di tengahnya sebagai rongga.
   */
  for (let i = 0; i < tubes; i += 1) {
    const x = -totalW / 2 + i * (tubeW + gap);
    const w = tubeW + depth;
    const h = (44 + (i % 3) * 9) * scale;
    const y = -h / 2;
    const nyala = i < aktif;

    // Gradasi melintang: gelap di tepi, terang di tengah, seperti silinder.
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, BAMBOO_DARK);
    grad.addColorStop(0.3, nyala ? '#f0d49a' : BAMBOO_MID);
    grad.addColorStop(0.55, nyala ? BAMBOO_LIGHT : BAMBOO_MID);
    grad.addColorStop(1, BAMBOO_DARK);

    // Cahaya keemasan saat tabung ini dibunyikan.
    if (nyala && glow > 0.02) {
      ctx.shadowColor = GLOW;
      ctx.shadowBlur = 18 * scale * glow;
    } else {
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect
      ? ctx.roundRect(x, y, w, h, 4 * scale)
      : ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Ruas bambu: melengkung mengikuti bentuk tabung.
    ctx.strokeStyle = 'rgba(74, 50, 17, 0.45)';
    ctx.lineWidth = Math.max(1, 1.1 * scale);
    for (let k = 1; k < 4; k += 1) {
      const yy = y + (h / 4) * k;
      ctx.beginPath();
      ctx.ellipse(x + w / 2, yy, w / 2 - 0.5, 2 * scale, 0, 0, Math.PI);
      ctx.stroke();
    }

    // Bibir tabung: elips terang, lalu rongga gelap di tengahnya.
    ctx.fillStyle = nyala ? '#fff3d0' : '#e2c896';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y, w / 2, 2.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(46, 30, 10, 0.82)';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y, w / 2 - 1.8 * scale, 1.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ikatan rotan di rangka.
  ctx.strokeStyle = 'rgba(245, 228, 185, 0.42)';
  ctx.lineWidth = 2 * scale;
  for (const yy of [topY + 4 * scale, botY - 4 * scale]) {
    ctx.beginPath();
    ctx.moveTo(-totalW / 2, yy);
    ctx.lineTo(totalW / 2, yy);
    ctx.stroke();
  }
  ctx.restore();

  // Label nada di bawah angklung.
  ctx.save();
  ctx.font = `${Math.round(15 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = note.muted ? 'rgba(255,255,255,0.35)' : '#ffe9b0';
  ctx.fillText(note.muted ? '-' : note.name, cx, cy + 46 * scale);
  ctx.restore();
}

/** Menambahkan partikel not balok pada posisi tertentu. */
export function spawnParticle(x, y, noteIndex, strength) {
  const n = 5 + Math.round(strength * 8);
  for (let i = 0; i < n; i += 1) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const spd = 90 + Math.random() * 260 * strength;
    particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 1,
      decay: 0.9 + Math.random() * 1.1,
      size: 11 + Math.random() * 11,
      note: NOTE_NAMES[Math.max(0, noteIndex)] || '♪',
      hue: 40 + Math.random() * 22,
    });
  }
  // Batasi jumlah agar tidak menumpuk saat tangan digoyang cepat.
  if (particles.length > 420) particles.splice(0, particles.length - 420);
}

/**
 * Menggambar seluruh lapisan efek di atas gambar kamera.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w Lebar kanvas.
 * @param {number} h Tinggi kanvas.
 * @param {HTMLVideoElement} video
 * @param {object} states Data per tangan dari GestureEngine.
 * @param {Uint8Array|null} spectrum Data spektrum 0..255.
 * @param {number} micLevel 0..1.
 * @param {number} dt Detik sejak frame sebelumnya (untuk animasi partikel).
 * @param {number} tMs Waktu saat ini (ms).
 */
export function drawScene(ctx, w, h, video, states, spectrum, micLevel, dt, tMs) {
  ctx.save();
  if (CONFIG.video.mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  if (video && video.readyState >= 2) {
    ctx.drawImage(video, 0, 0, w, h);
  } else {
    ctx.fillStyle = '#10151a';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // Lapisan gelap tipis di bawah supaya batang visualizer terbaca.
  const vg = ctx.createLinearGradient(0, h * 0.72, 0, h);
  vg.addColorStop(0, 'rgba(8, 12, 14, 0)');
  vg.addColorStop(1, 'rgba(8, 12, 14, 0.72)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Visualizer bambu.
  const bars = CONFIG.video.bars;
  const barW = w / bars;
  const baseY = h - 6;
  // Satu gradasi dipakai ulang untuk semua batang pada frame ini. Membuatnya di
  // luar perulangan menghemat 47 pembuatan gradasi per frame.
  const barGrad = ctx.createLinearGradient(0, baseY - h * 0.22, 0, baseY);
  barGrad.addColorStop(0, 'rgba(255, 226, 150, 0.95)');
  barGrad.addColorStop(1, 'rgba(120, 168, 92, 0.9)');
  ctx.fillStyle = barGrad;
  for (let i = 0; i < bars; i += 1) {
    let v;
    if (spectrum && spectrum.length) {
      // Ambil pita frekuensi rendah sampai tengah, tempat vokal manusia.
      const bin = Math.floor((i / bars) * (spectrum.length * 0.5));
      v = spectrum[bin] / 255;
      // Naikkan rentang rendah supaya vokal biasa tetap terlihat.
      v = Math.pow(v, 0.75) * 0.85;
    } else {
      v = 0;
    }
    v = Math.max(v, micLevel * 0.55);
    const bh = Math.max(3, v * h * 0.22);
    const x = i * barW + barW * 0.18;
    const bw = barW * 0.64;
    ctx.fillRect(x, baseY - bh, bw, bh);
  }

  // Angklung per tangan.
  const glowPulse = 0.55 + 0.45 * Math.sin(tMs / 120);
  for (const side of [SIDE.LEFT, SIDE.RIGHT]) {
    const st = states?.[side];
    if (!st || !st.present) continue;
    const scale = Math.min(1.5, Math.max(0.7, st.size * 9));

    // Kerangka tangan digambar lebih dulu supaya angklung menutupi pergelangan,
    // bukan sebaliknya, sehingga titik sendi tetap terbaca.
    if (CONFIG.video.showLandmarks && st.lm) {
      drawHandSkeleton(ctx, st.lm, w, h, CONFIG.video.mirror, scale);
    }

    // Kemiringan mengikuti kecepatan goyangan, dibatasi agar tidak jungkir.
    const tilt = Math.max(-0.5, Math.min(0.5, st.velocitySign * 0.32));
    const glow = st.lastHitStrength > 0 ? glowPulse * Math.min(1, st.lastHitStrength) : 0;
    drawAngklung(ctx, st.x * w, st.y * h, scale, st.note, tilt, glow);
  }

  // Partikel not balok.
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 120 * dt;       // melayang naik sedikit
    p.vx *= 1 - 1.4 * dt;
    p.life -= p.decay * dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.font = `600 ${p.size}px "Segoe UI Symbol", "Noto Music", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = `hsla(${p.hue}, 100%, 68%, 0.95)`;
    ctx.shadowBlur = 14;
    ctx.fillStyle = `hsl(${p.hue}, 100%, ${72 * p.life + 18}%)`;
    ctx.fillText(p.note, p.x, p.y);
    ctx.restore();
  }
}

/** Menghapus partikel yang tersisa (mis. saat berhenti). */
export function clearParticles() {
  particles.length = 0;
}
