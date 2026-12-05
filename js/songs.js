/**
 * songs.js — daftar 3 lagu panduan (play-along) 1 oktaf C mayor (Do sampai Do').
 *
 * Seluruh lagu di sini disusun agar setiap nadanya berada tepat pada rentang
 * indeks 0..7 (Do, Re, Mi, Fa, Sol, La, Si, Do') tanpa nada sisipan, sehingga
 * langsung bisa dimainkan dengan peta 1–4 jari tangan kiri dan kanan.
 */

import { NOTE_NAMES } from './config.js';

/**
 * Mengembalikan petunjuk tangan & jumlah jari untuk indeks nada 0..7.
 * @param {number} noteIndex
 * @returns {{side:'Kiri'|'Kanan', fingers:number, name:string, short:string}}
 */
export function fingerHint(noteIndex) {
  const idx = Math.max(0, Math.min(7, noteIndex | 0));
  const isRight = idx >= 4;
  const fingers = isRight ? idx - 3 : idx + 1;
  const side = isRight ? 'Kanan' : 'Kiri';
  return {
    side,
    fingers,
    name: NOTE_NAMES[idx],
    short: `${side} ${fingers}`,
  };
}

/**
 * Tiga lagu pilihan: Ibu Kita Kartini, Gundul-Gundul Pacul, dan Tes Tangga Nada.
 * Format tiap langkah: { n: indeks 0..7, l?: suku kata/lirik singkat, ms?: tempo preview }
 */
export const SONGS = [
  {
    id: 'kartini',
    title: 'Ibu Kita Kartini',
    category: 'Lagu Nasional',
    origin: 'W.R. Supratman',
    level: 'Mudah',
    tempoMs: 430,
    steps: [
      { n: 0, l: 'I-' }, { n: 1, l: 'bu' }, { n: 2, l: 'ki-' }, { n: 3, l: 'ta' },
      { n: 4, l: 'Kar-' }, { n: 2, l: 'ti-' }, { n: 0, l: 'ni', ms: 720 },
      { n: 5, l: 'Pu-' }, { n: 7, l: 'tri' }, { n: 6, l: 'se-' }, { n: 5, l: 'ja-' }, { n: 4, l: 'ti', ms: 720 },
      { n: 3, l: 'Pu-' }, { n: 5, l: 'tri' }, { n: 4, l: 'In-' }, { n: 3, l: 'do-' }, { n: 2, l: 'ne-' }, { n: 0, l: 'sia', ms: 720 },
      { n: 1, l: 'Ha-' }, { n: 3, l: 'rum' }, { n: 2, l: 'na-' }, { n: 1, l: 'ma-' }, { n: 0, l: 'nya', ms: 780 },
    ],
  },
  {
    id: 'gundul',
    title: 'Gundul-Gundul Pacul',
    category: 'Lagu Daerah',
    origin: 'Jawa Tengah',
    level: 'Mudah',
    tempoMs: 360,
    steps: [
      { n: 0, l: 'Gun-' }, { n: 2, l: 'dul' }, { n: 0, l: 'gun-' }, { n: 2, l: 'dul' },
      { n: 3, l: 'pa-' }, { n: 4, l: 'cul' }, { n: 4, l: 'cul', ms: 580 },
      { n: 6, l: 'gem-' }, { n: 7, l: 'be-' }, { n: 6, l: 'leng-' }, { n: 7, l: 'eng-' },
      { n: 6, l: 'an' }, { n: 4, l: '—', ms: 600 },
      { n: 0, l: 'Wa-' }, { n: 2, l: 'kul' }, { n: 4, l: 'nglim-' }, { n: 3, l: 'pang', ms: 540 },
      { n: 3, l: 'se-' }, { n: 4, l: 'ga-' }, { n: 3, l: 'ne' }, { n: 2, l: 'da-' }, { n: 0, l: 'di' },
      { n: 3, l: 'sa-' }, { n: 2, l: 'la-' }, { n: 0, l: 'tar', ms: 720 },
    ],
  },
  {
    id: 'tangga-nada',
    title: 'Tes Do–Re–Mi–Fa–Sol–La–Si–Do\'',
    category: 'Latihan',
    origin: 'Tes 8 Tangga Nada',
    level: 'Pemula',
    tempoMs: 420,
    steps: [
      { n: 0, l: 'Do' }, { n: 1, l: 'Re' }, { n: 2, l: 'Mi' }, { n: 3, l: 'Fa' },
      { n: 4, l: 'Sol' }, { n: 5, l: 'La' }, { n: 6, l: 'Si' }, { n: 7, l: "Do'", ms: 620 },
      { n: 7, l: "Do'" }, { n: 6, l: 'Si' }, { n: 5, l: 'La' }, { n: 4, l: 'Sol' },
      { n: 3, l: 'Fa' }, { n: 2, l: 'Mi' }, { n: 1, l: 'Re' }, { n: 0, l: 'Do', ms: 720 },
    ],
  },
];

/**
 * Pengelola status panduan lagu (play-along).
 *
 * Menggunakan jeda anti-lompat (minAdvanceMs) agar satu goyangan cepat tidak
 * sekaligus melompati dua not yang sama secara tidak sengaja.
 */
export class SongGuide {
  constructor() {
    this.song = null;
    this.step = 0;
    this.completed = false;
    this.lastAdvanceAt = 0;
    this.minAdvanceMs = 260;
  }

  get active() {
    return !!this.song;
  }

  /** Nada target saat ini (0..7) atau -1 jika tidak aktif / selesai. */
  get targetNote() {
    if (!this.song || this.completed) return -1;
    return this.song.steps[this.step]?.n ?? -1;
  }

  select(songId) {
    if (!songId) {
      this.song = null;
      this.step = 0;
      this.completed = false;
      return null;
    }
    const found = SONGS.find((s) => s.id === songId) || null;
    this.song = found;
    this.step = 0;
    this.completed = false;
    this.lastAdvanceAt = 0;
    return found;
  }

  restart() {
    if (!this.song) return;
    this.step = 0;
    this.completed = false;
    this.lastAdvanceAt = 0;
  }

  /**
   * Dipanggil saat pengguna membunyikan suatu nada.
   * @param {number} noteIndex 0..7
   * @param {number} nowMs
   * @returns {{matched:boolean, finished:boolean}}
   */
  onNoteHit(noteIndex, nowMs) {
    if (!this.song || this.completed) return { matched: false, finished: false };
    if (nowMs - this.lastAdvanceAt < this.minAdvanceMs) {
      return { matched: false, finished: false };
    }
    const cur = this.song.steps[this.step];
    if (!cur || cur.n !== noteIndex) return { matched: false, finished: false };

    this.lastAdvanceAt = nowMs;
    this.step += 1;
    if (this.step >= this.song.steps.length) {
      this.completed = true;
      return { matched: true, finished: true };
    }
    return { matched: true, finished: false };
  }
}
