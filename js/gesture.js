/**
 * gesture.js — menerjemahkan landmark tangan menjadi nada dan ketukan.
 *
 * Isi berkas ini murni logika: tidak menggambar, tidak membunyikan apa pun.
 * Keluarannya berupa daftar kejadian (events) yang dipakai app.js.
 *
 * Dua hal yang dijaga di sini:
 *  1. Nada tidak boleh berkedip saat jari sedang menekuk. Jumlah jari harus
 *     bertahan stabil selama STABLE_MS sebelum nada berganti.
 *  2. Ketukan memakai ShakeDetector per tangan, jadi dua tangan bisa
 *     berbunyi sendiri-sendiri tanpa saling memicu.
 *  3. Kenyaringan ketukan dihitung dari AMPLITUDO ayunan, bukan dari kecepatan
 *     antar dua frame. Kecepatan antar frame bergantung FPS: pada 30 FPS pernah
 *     terukur 7 dari 11 ketukan jatuh ke pengali minimum sehingga bunyi tiba-
 *     tiba 12,7 dB lebih pelan tanpa pengguna mengubah tenaga goyangan.
 */

import { CONFIG, SIDE, ShakeDetector, countFingers, pickNote } from './config.js';

/** Lama jumlah jari harus stabil sebelum nada dianggap berganti (ms). */
const STABLE_MS = 180;

export class GestureEngine {
  constructor() {
    this.sides = {
      [SIDE.LEFT]: this._freshState(),
      [SIDE.RIGHT]: this._freshState(),
    };
  }

  _freshState() {
    return {
      present: false,
      fingers: 0,
      candidateFingers: -1,
      candidateSince: 0,
      note: { index: -1, name: '-', freq: 0, muted: true },
      x: 0.5,
      y: 0.5,
      shake: new ShakeDetector(CONFIG.shake),
      hits: 0,
      lastHitAt: -Infinity,
      lastHitStrength: 0,
      velocitySign: 0,
      size: 0,
      /** @type {Array<{x:number,y:number}>|null} landmark mentah untuk digambar. */
      lm: null,
    };
  }

  /**
   * Mengolah satu frame deteksi.
   *
   * @param {Array<{side:string, lm:Array, score:number}>} hands
   * @param {number} tMs Waktu frame (ms).
   * @returns {{events:Array<{side:string, note:object, strength:number, x:number, y:number}>,
   *            states:object}}
   */
  update(hands, tMs) {
    const seen = new Set();
    const events = [];

    for (const hand of hands) {
      const side = hand.side === SIDE.RIGHT ? SIDE.RIGHT : SIDE.LEFT;
      seen.add(side);
      const st = this.sides[side];
      const lm = hand.lm;
      st.present = true;
      st.y = lm[0].y;
      // Cermin: kamera bercermin di layar, jadi x dibalik agar sesuai yang dilihat pengguna.
      st.x = CONFIG.video.mirror ? 1 - lm[0].x : lm[0].x;

      // Lebar tangan dipakai sebagai ukuran tubuh di layar, supaya ambang
      // goyangan tidak bergantung pada jarak orang ke kamera.
      const span = Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y);
      st.size = Math.max(0.05, span);
      // Landmark mentah disimpan supaya lapisan gambar bisa menggambar
      // kerangka tangan tanpa perlu menjalankan ulang deteksi.
      st.lm = lm;

      const f = countFingers(lm);
      if (f !== st.candidateFingers) {
        st.candidateFingers = f;
        st.candidateSince = tMs;
      } else if (tMs - st.candidateSince >= STABLE_MS && f !== st.fingers) {
        st.fingers = f;
        const next = pickNote(side, f);
        if (next.repeatLast) {
          // 5 jari: pertahankan nada terakhir, jangan matikan angklung.
          st.note = { ...st.note, muted: st.note.index < 0 };
        } else {
          st.note = next;
        }
      }

      // Goyangan diukur relatif terhadap lebar tangan.
      const relX = st.x / st.size;
      const det = st.shake.update(relX, tMs);
      st.velocitySign = Math.sign(det.velocity);
      if (det.hit && !st.note.muted) {
        // Kenyaringan dari amplitudo ayunan, bukan dari kecepatan antar frame.
        // Kecepatan antar frame bergantung FPS dan pernah membuat bunyi
        // tiba-tiba jauh lebih pelan saat FPS berubah.
        //
        // Amplitudo kecil (tepat di atas ambang) menghasilkan pengali paling
        // kecil, ayunan lebar menghasilkan pengali paling besar. Karena
        // rentangnya sempit (0,9 sampai 1,15), variasi tetap halus dan tidak
        // ada ketukan yang mendadak jauh lebih pelan.
        const spread = Math.max(0, det.amplitude - CONFIG.shake.minPeakToPeak);
        const norm = Math.min(1, spread / CONFIG.shake.ampFull);
        const strength =
          CONFIG.shake.gainFloor + norm * (CONFIG.shake.gainCeil - CONFIG.shake.gainFloor);
        st.hits += 1;
        st.lastHitAt = tMs;
        st.lastHitStrength = strength;
        events.push({ side, note: st.note, strength, x: st.x, y: st.y });
      }
    }

    // Tangan yang hilang dari frame: bersihkan agar tidak ada nada nyangkut.
    for (const side of [SIDE.LEFT, SIDE.RIGHT]) {
      if (!seen.has(side)) {
        const st = this.sides[side];
        st.present = false;
        st.fingers = 0;
        st.candidateFingers = -1;
        st.note = { index: -1, name: '-', freq: 0, muted: true };
        st.shake.reset();
        st.lastHitAt = -Infinity;
        st.lastHitStrength = 0;
        st.lm = null;
      }
    }

    return { events, states: this.sides };
  }

  reset() {
    this.sides[SIDE.LEFT] = this._freshState();
    this.sides[SIDE.RIGHT] = this._freshState();
  }
}
