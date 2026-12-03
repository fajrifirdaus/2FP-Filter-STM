/**
 * selftest.mjs — uji fungsi murni tanpa browser.
 *
 * Jalankan: node scripts/selftest.mjs
 *
 * Yang diuji:
 *  1. countFingers pada tangan buatan (lima jari terentang vs telapak menggenggam).
 *  2. pickNote: peta kiri/kanan dan aturan bisu.
 *  3. ShakeDetector: goyangan cukup lebar menghasilkan ketukan, gerak halus tidak.
 *  4. Jumlah ketukan satu ayunan bolak-balik (harus 2, seperti angklung asli).
 */

import { countFingers, pickNote, ShakeDetector, CONFIG, NOTE_NAMES } from '../js/config.js';

let pass = 0;
let fail = 0;

function check(name, cond, detail = '') {
  if (cond) {
    pass += 1;
    console.log(`  OK   ${name}`);
  } else {
    fail += 1;
    console.log(`  GAGAL ${name} ${detail}`);
  }
}

/**
 * Membuat 21 landmark tiruan sesuai urutan MediaPipe.
 *
 * Urutan indeks: 0 pergelangan; 1..4 jempol; 5..8 telunjuk; 9..12 tengah;
 * 13..16 manis; 17..20 kelingking. Tiap jari terdiri dari MCP, PIP, DIP, TIP.
 *
 * Tangan dirakit dengan penelusuran segmen: mulai dari sendi pangkal, tiap
 * segmen jari ditambahkan sepanjang arah jari. Saat menggenggam, arah itu
 * dibelokkan bertahap sehingga ujung jari menekuk balik mendekati pergelangan,
 * seperti tangan sungguhan.
 *
 * CATATAN PENTING: ini hanya menguji KONSISTENSI fungsi pada geometri buatan.
 * Akurasi pada tangan manusia sungguhan harus diuji dengan kamera, bukan
 * dengan fungsi ini.
 *
 * @param {number} extend 1 = jari terentang lurus, 0 = menggenggam.
 */
function makeHand(extend) {
  const wrist = { x: 0.5, y: 0.8 };
  const knuckles = [
    { x: 0.42, y: 0.62 }, // jempol
    { x: 0.46, y: 0.585 }, // telunjuk
    { x: 0.5, y: 0.575 }, // tengah
    { x: 0.54, y: 0.585 }, // manis
    { x: 0.58, y: 0.62 }, // kelingking
  ];
  const seg = [0.105, 0.075, 0.045];
  const thumbSeg = [0.075, 0.05, 0.04];
  const lm = [wrist];
  const folding = extend <= 0.5;

  for (let f = 0; f < 5; f += 1) {
    const b = knuckles[f];
    lm.push({ x: b.x, y: b.y }); // MCP
    const ux = b.x - wrist.x;
    const uy = b.y - wrist.y;
    const len = Math.hypot(ux, uy) || 1;
    let dx = ux / len;
    let dy = uy / len;
    const s = f === 0 ? thumbSeg : seg;
    const turn = f === 0 ? 0.55 : 1.15;
    let px = b.x;
    let py = b.y;
    for (let k = 0; k < 3; k += 1) {
      if (folding) {
        const a = (turn * (k + 1)) / 3;
        const c = Math.cos(a);
        const si = Math.sin(a);
        const nx = dx * c - dy * si;
        const ny = dx * si + dy * c;
        dx = nx;
        dy = ny;
      }
      px += dx * s[k];
      py += dy * s[k];
      lm.push({ x: px, y: py });
    }
  }
  return lm;
}

console.log('\n[1] countFingers');
{
  const open = makeHand(1.0);
  const closed = makeHand(0.0);
  const nOpen = countFingers(open);
  const nClosed = countFingers(closed);
  check('telapak terbuka terdeteksi >= 4 jari', nOpen >= 4, `(dapat ${nOpen})`);
  check('telapak menggenggam terdeteksi 0 jari', nClosed === 0, `(dapat ${nClosed})`);
}

console.log('\n[2] pickNote');
{
  const left = [0, 1, 2, 3, 4, 5].map((f) => pickNote('Left', f));
  const right = [0, 1, 2, 3, 4, 5].map((f) => pickNote('Right', f));
  const expected = [null, 'Do', 'Re', 'Mi', 'Fa', null];
  const expectedR = [null, 'Sol', 'La', 'Si', "Do'", null];

  let okL = true;
  let okR = true;
  for (let f = 1; f <= 4; f += 1) {
    if (left[f].name !== expected[f]) okL = false;
    if (right[f].name !== expectedR[f]) okR = false;
  }
  check('tangan kiri 1..4 jari = Do Re Mi Fa', okL, JSON.stringify(left.map((n) => n.name)));
  check("tangan kanan 1..4 jari = Sol La Si Do'", okR, JSON.stringify(right.map((n) => n.name)));
  check('0 jari = bisu', left[0].muted === true && right[0].muted === true);
  check('5 jari = pertahankan nada terakhir', left[5].repeatLast === true && right[5].repeatLast === true);
  const all = [...left.slice(1, 5), ...right.slice(1, 5)].map((n) => n.index);
  check('delapan nada terpakai tepat sekali', new Set(all).size === 8, JSON.stringify(all));
  check('urutan NOTE_NAMES 8 nada', NOTE_NAMES.length === 8);
}

console.log('\n[3] ShakeDetector — gerak halus tidak boleh berbunyi');
{
  const det = new ShakeDetector(CONFIG.shake);
  let hits = 0;
  // Gerak pelan 0,01 satuan, jauh di bawah ambang 0,05.
  for (let i = 0; i < 120; i += 1) {
    const t = i * 33;
    const x = 0.5 + 0.005 * Math.sin((2 * Math.PI * 1.5 * t) / 1000);
    if (det.update(x, t).hit) hits += 1;
  }
  check('gerak halus menghasilkan 0 ketukan', hits === 0, `(dapat ${hits})`);
}

console.log('\n[4] ShakeDetector — goyangan lebar menghasilkan ketukan');
{
  const det = new ShakeDetector(CONFIG.shake);
  let hits = 0;
  const f = 3; // 3 Hz, kira-kira kecepatan orang menggoyang angklung
  const dur = 2000;
  for (let t = 0; t <= dur; t += 33) {
    const x = 0.5 + 0.16 * Math.sin((2 * Math.PI * f * t) / 1000);
    if (det.update(x, t).hit) hits += 1;
  }
  // 3 Hz selama 2 detik = 6 ayunan penuh = 12 titik balik arah, jadi 12 ketukan.
  check('goyangan 3 Hz menghasilkan ketukan', hits >= 10, `(dapat ${hits})`);
  check('jumlah ketukan tidak melebihi dua kali jumlah ayunan', hits <= 14, `(dapat ${hits})`);
}

console.log('\n[5] ShakeDetector — reset mengosongkan riwayat');
{
  const det = new ShakeDetector(CONFIG.shake);
  for (let t = 0; t <= 600; t += 33) det.update(0.5 + 0.16 * Math.sin(t / 60), t);
  det.reset();
  check('setelah reset, riwayat kosong', det.buf.length === 0);
}

console.log(`\nHasil: ${pass} lulus, ${fail} gagal\n`);
process.exit(fail === 0 ? 0 : 1);
