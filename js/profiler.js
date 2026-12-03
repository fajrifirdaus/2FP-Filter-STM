/**
 * profiler.js — mengukur waktu tiap tahap pemrosesan, untuk mencari tahu bagian
 * mana yang sebenarnya memakan waktu.
 *
 * Kenapa perlu: setelah pengukuran, ternyata MENGGAMBAR hanya memakai 2,9% dari
 * anggaran satu frame. Artinya 97% sisanya ada di tempat lain, dan menebak
 * tempatnya berisiko. Modul ini mengukur satu per satu supaya keputusan
 * optimasi berikutnya berbasis angka.
 *
 * Cara pakai:
 *   profiler.mulai('deteksi');  ...kerjaan...  profiler.selesai('deteksi');
 *   profiler.ringkas();   // tabel persentase
 *
 * Biaya pengukurannya sendiri kecil (beberapa panggilan performance.now()),
 * tetapi tetap bisa dimatikan lewat CONFIG.debug.profile supaya tidak ada
 * tambahan beban sama sekali saat dipakai untuk demo.
 */

/** Batas jumlah sampel yang disimpan per tahap, supaya memori tidak membengkak. */
const MAKS_SAMPEL = 2000;

export class Profiler {
  /** @param {boolean} [aktif] */
  constructor(aktif = true) {
    this.aktif = aktif;
    /** @type {Map<string, number[]>} */
    this.sampel = new Map();
    /** @type {Map<string, number>} */
    this.buka = new Map();
    /** @type {number[]} */
    this.frame = [];
    this.frameMulai = 0;
    this.jumlahFrame = 0;
  }

  /** Mulai mengukur satu tahap. */
  mulai(nama) {
    if (!this.aktif) return;
    this.buka.set(nama, performance.now());
  }

  /** Selesai mengukur satu tahap, simpan lama waktunya. */
  selesai(nama) {
    if (!this.aktif) return;
    const t0 = this.buka.get(nama);
    if (t0 === undefined) return;
    const lama = performance.now() - t0;
    let arr = this.sampel.get(nama);
    if (!arr) {
      arr = [];
      this.sampel.set(nama, arr);
    }
    if (arr.length < MAKS_SAMPEL) arr.push(lama);
  }

  /**
   * Mengukur satu fungsi secara sinkron.
   * @param {string} nama
   * @param {() => any} fn
   * @returns {any} hasil fn
   */
  ukur(nama, fn) {
    if (!this.aktif) return fn();
    const t0 = performance.now();
    const hasil = fn();
    this.selesaiDengan(nama, performance.now() - t0);
    return hasil;
  }

  /** Menyimpan lama waktu yang sudah dihitung sendiri. */
  selesaiDengan(nama, lama) {
    if (!this.aktif) return;
    let arr = this.sampel.get(nama);
    if (!arr) {
      arr = [];
      this.sampel.set(nama, arr);
    }
    if (arr.length < MAKS_SAMPEL) arr.push(lama);
  }

  /** Menandai awal satu frame, untuk mengukur panjang frame sebenarnya. */
  frameMulai_(t) {
    if (!this.aktif) return;
    this.frameMulai = t;
    this.jumlahFrame += 1;
  }

  /** Menandai akhir satu frame. */
  frameSelesai(t) {
    if (!this.aktif) return;
    if (this.frameMulai > 0) {
      if (this.frame.length < MAKS_SAMPEL) this.frame.push(t - this.frameMulai);
    }
  }

  /** Menghapus semua sampel. */
  reset() {
    this.sampel.clear();
    this.buka.clear();
    this.frame.length = 0;
    this.jumlahFrame = 0;
  }

  /**
   * Ringkasan statistik per tahap.
   * @returns {{tahap: Array<{nama:string, n:number, rata:number, tengah:number,
   *            p95:number, maks:number, total:number}>, frame: object|null}}
   */
  ringkas() {
    const stat = (arr) => {
      if (!arr || !arr.length) return null;
      const s = arr.slice().sort((a, b) => a - b);
      const total = s.reduce((x, y) => x + y, 0);
      return {
        n: s.length,
        rata: total / s.length,
        tengah: s[Math.floor(s.length / 2)],
        p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))],
        maks: s[s.length - 1],
        total,
      };
    };

    const tahap = [];
    for (const [nama, arr] of this.sampel) {
      const st = stat(arr);
      if (st) tahap.push({ nama, ...st });
    }
    // Urutkan dari yang paling memakan waktu total.
    tahap.sort((a, b) => b.total - a.total);

    return { tahap, frame: stat(this.frame) };
  }

  /**
   * Ringkasan dalam bentuk tabel teks, siap ditempel ke laporan.
   * @returns {string}
   */
  laporan() {
    const r = this.ringkas();
    if (!r.tahap.length) return 'belum ada sampel';
    const totalSemua = r.tahap.reduce((s, t) => s + t.total, 0);
    const baris = [];
    baris.push('tahap                  n      rata    tengah      p95      maks   porsi');
    baris.push('-'.repeat(76));
    for (const t of r.tahap) {
      const porsi = totalSemua > 0 ? (t.total / totalSemua) * 100 : 0;
      baris.push(
        `${t.nama.padEnd(20)} ${String(t.n).padStart(5)} ` +
        `${t.rata.toFixed(2).padStart(8)} ${t.tengah.toFixed(2).padStart(8)} ` +
        `${t.p95.toFixed(2).padStart(8)} ${t.maks.toFixed(2).padStart(8)} ` +
        `${porsi.toFixed(1).padStart(7)}%`,
      );
    }
    baris.push('-'.repeat(76));
    baris.push(`total terukur: ${totalSemua.toFixed(1)} ms dari ${r.tahap[0].n} sampel`);
    if (r.frame) {
      const fps = r.frame.rata > 0 ? 1000 / r.frame.rata : 0;
      baris.push(
        `panjang frame: rata ${r.frame.rata.toFixed(1)} ms ` +
        `(setara ${fps.toFixed(1)} FPS), p95 ${r.frame.p95.toFixed(1)} ms`,
      );
    }
    baris.push('(semua angka dalam milidetik)');
    return baris.join('\n');
  }
}
