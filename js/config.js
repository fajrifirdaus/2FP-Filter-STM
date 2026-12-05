/**
 * config.js — satu tempat untuk semua angka yang boleh diubah.
 *
 * Berkas ini sengaja tidak menyentuh DOM, kamera, atau Web Audio. Isinya hanya
 * data dan fungsi murni, sehingga bisa diuji tanpa membuka browser
 * (lihat scripts/selftest.mjs).
 *
 * Peta nada (hasil keputusan bersama):
 *   tangan kiri  : 1..4 jari -> Do  Re  Mi  Fa
 *   tangan kanan : 1..4 jari -> Sol La  Si  Do'
 *   0 jari       : tangan itu bisu (tidak membunyikan apa pun)
 * Jadi dua tangan bisa memainkan dua angklung sekaligus, masing-masing
 * memakai nada berbeda.
 *
 * Bunyi berasal dari rekaman angklung Bandung, lisensi CC BY 3.0. Atribusi
 * lengkap ada di assets/audio/LICENSE-ANGKLUNG-CC-BY-3.0.txt dan README.
 */

/** Nama nada yang tampil di layar, urut Do sampai Do'. */
export const NOTE_NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', "Do'"];

/**
 * Frekuensi nada (Hz) dari Do sampai Do', tangga nada C mayor.
 *
 * Sumber bunyi: delapan rekaman angklung Bandung dari repositori
 * Koomet/angklung (sampel oleh "Parking Sun" di Freesound, lisensi CC BY 3.0).
 * Berkas sumbernya bernama c4 sampai c5, jadi tangga nadanya mengikuti C mayor
 * dan aplikasi memutar setiap berkas pada laju aslinya.
 *
 * Angka-angka ini juga DIPAKAI SEBAGAI ACUAN VERIFIKASI: test/siapkan_nada_koomet.py
 * mengukur ulang setiap berkas dan menolak hasil yang menyimpang lebih dari 50 sen.
 */
export const NOTE_FREQ = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];

/** Nama berkas untuk setiap nada, urut sama dengan NOTE_NAMES. */
export const NOTE_FILES = [
  'assets/audio/angklung_do.wav',
  'assets/audio/angklung_re.wav',
  'assets/audio/angklung_mi.wav',
  'assets/audio/angklung_fa.wav',
  'assets/audio/angklung_sol.wav',
  'assets/audio/angklung_la.wav',
  'assets/audio/angklung_si.wav',
  'assets/audio/angklung_do2.wav',
];

/** Sisi tangan seperti yang dilaporkan MediaPipe. */
export const SIDE = { LEFT: 'Left', RIGHT: 'Right' };

export const CONFIG = {
  /** Deteksi goyangan tangan. */
  shake: {
    /**
     * Rentang amplitudo minimum dalam jendela di bawah, dinyatakan sebagai
     * pecahan lebar tangan (bukan pecahan layar). 0,12 berarti ayunan harus
     * selebar 12% jarak pergelangan ke pangkal jari tengah. Nilai ini dipilih
     * supaya tangan yang hanya bergeser pelan tidak ikut berbunyi.
     */
    minPeakToPeak: 0.12,
    /** Panjang jendela riwayat posisi pergelangan (ms). */
    windowMs: 420,
    /** Jarak minimum antar ketukan supaya tidak jadi desis (ms). */
    cooldownMs: 95,

    /**
     * Batas kenyaringan ketukan.
     *
     * Kenyaringan TIDAK dihitung dari kecepatan antar dua frame, karena angka
     * itu bergantung pada FPS: pada 30 FPS pernah terukur 7 dari 11 ketukan
     * jatuh ke pengali minimum, sehingga bunyi tiba-tiba jauh lebih pelan
     * (selisih 12,7 dB) tanpa pengguna mengubah tenaga goyangan.
     *
     * Kenyaringan sekarang dihitung dari AMPLITUDO ayunan dalam jendela 420 ms,
     * yang tidak bergantung FPS. Angka di bawah berasal dari pengukuran, bukan
     * perkiraan: amplitudo dalam satuan "pergeseran dibagi lebar tangan"
     * terukur 0,17 untuk ayunan kecil sampai 3,0 untuk ayunan sangat lebar
     * (lihat test/amptest.html). Karena itu titik jenuh diletakkan di 1,2,
     * bukan 0,12, supaya variasi masih terasa sebelum jenuh.
     *
     * Rentang 0,9 sampai 1,15 dipilih sengaja sempit: pengguna tetap merasakan
     * beda tenaga goyangan, tetapi tidak ada ketukan yang mendadak jauh lebih
     * pelan. Selisih terburuk hanya 2,2 dB, masih terasa rata di telinga.
     */
    gainFloor: 0.9,
    gainCeil: 1.15,
    /** Amplitudo yang dianggap ayunan paling kuat (satuan relatif lebar tangan). */
    ampFull: 1.2,
  },

  /** Olah suara. */
  audio: {
    masterGain: 0.85,
    /** Amplitude tiap ketukan angklung. */
    hitGain: 0.5,
    /** Porsi sinyal yang masuk reverb (0..1). */
    reverbMix: 0.32,
    /** Panjang ekor reverb (detik). */
    reverbSec: 1.8,
    /**
     * Dengar suara sendiri. Bawaannya MATI karena mikrofon yang dikirim ke
     * speaker menimbulkan lengkingan (feedback). Nyalakan hanya dengan headphone.
     */
    monitorMic: false,
    /** Mikrofon aktif untuk menangkap vokal (gema + visualizer). */
    micEnabled: true,
    /** Penguatan mikrofon sebelum analyser dan rekaman. */
    micGain: 1.0,
  },

  /** Gambar. */
  video: {
    /** Cermin horizontal supaya terasa seperti bercermin. */
    mirror: true,
    /**
     * Lebar kerja canvas efek (piksel). Tinggi mengikuti rasio kamera.
     *
     * 720 dipilih setelah benchmark: turun dari 960 memangkas 44% jumlah piksel
     * yang harus digambar dan dikodekan, tanpa membuat efek terlihat kabur.
     * Beban ini menyentuh dua tahap sekaligus (menggambar dan mengompres),
     * jadi paling menguntungkan saat CPU juga dipakai MediaPipe.
     */
    width: 720,
    /** Jumlah tabung bambu per angklung. */
    tubes: 5,
    /** Jumlah batang visualizer di bagian bawah. */
    bars: 48,
    /**
     * Tampilkan kerangka 21 titik tangan. Dinyalakan secara bawaan supaya
     * pengguna bisa melihat sendiri apakah tangannya terbaca kamera dan titik
     * mana yang dipakai sebagai acuan posisi serta goyangan.
     */
    showLandmarks: true,
    /** Tampilkan partikel not balok saat ketukan. */
    showParticles: true,
    /** Tema warna panggung: 'saung' | 'senja' | 'malam'. */
    theme: 'saung',
    /**
     * Batas laju rekam (frame per detik pada berkas hasil).
     *
     * 20 dipilih setelah benchmark: efek berjalan sekitar 15-22 FPS saat
     * MediaPipe aktif, jadi memaksa 30 hanya menduplikasi frame yang sama
     * sekaligus menambah beban encoder. Angka ini hanya memengaruhi berkas
     * rekaman, bukan kelancaran tampilan di layar.
     */
    recordFps: 20,
  },

  /** Ambang FPS yang dipakai untuk mewarnai HUD (target tugas >= 15). */
  fpsTarget: 15,

  /**
   * Nomor versi aplikasi.
   *
   * Naikkan setiap kali ada perubahan yang terlihat pengguna. Gunanya untuk
   * memastikan halaman yang dibuka memang versi terbaru, bukan sisa server atau
   * cache lama. Tidak memakai hash commit, karena hash berubah saat riwayat
   * dibangun ulang sehingga penandanya bisa salah.
   */
  versi: '2.2',

  /** Pengaturan deteksi tangan. */
  detect: {
    /**
     * Jarak minimum antar deteksi, dalam milidetik.
     *
     * Kenapa dibatasi: hasil ukur (test/bench_deteksi3.html) menunjukkan satu
     * kali deteksi memakan 64 sampai 82 ms di kartu grafis terpadu Intel Iris Xe.
     * Kalau deteksi dijalankan pada setiap frame, seluruh aplikasi terkunci pada
     * kecepatan itu, sehingga FPS mentok di 12 sampai 15.
     *
     * Dengan dibatasi 83 ms (sekitar 12 kali per detik), frame di antara dua
     * deteksi hanya perlu menggambar, yaitu sekitar 0,5 ms. Jadi tampilan bisa
     * jauh lebih halus tanpa mengubah model.
     *
     * Konsekuensinya: posisi tangan diperbarui 12 kali per detik, bukan 20-30.
     * Saat tangan bergerak sangat cepat, angklung bisa terasa sedikit tertinggal.
     * Kalau terasa mengganggu, angka ini bisa diturunkan ke 66 (15 kali/detik).
     */
    intervalMs: 83,
  },

  /** Alat bantu pengembangan. Dimatikan saat demo supaya tidak ada beban tambahan. */
  debug: {
    /**
     * Ukur waktu tiap tahap pemrosesan (deteksi, gestur, audio, gambar).
     * Hasilnya bisa dibaca lewat `window.__dbg.profiler.laporan()`.
     *
     * Bawaannya MATI. Nyalakan hanya saat mencari penyebab FPS rendah, karena
     * pengukuran ini sendiri memakai sedikit waktu.
     */
    profile: false,
  },
};

/** Pasangan indeks [ujung, sendi kedua] dari jempol sampai kelingking. */
const FINGER_PAIRS = [
  [4, 3],
  [8, 6],
  [12, 10],
  [16, 14],
  [20, 18],
];

/**
 * Mengembalikan status terentang/tertekuk untuk kelima jari (jempol..kelingking).
 * Memakai rumus yang sama persis dengan countFingers sehingga visual kerangka
 * jari yang menyala selalu konsisten dengan perhitungan nada.
 *
 * @param {Array<{x:number,y:number,z?:number}>} lm 21 landmark MediaPipe.
 * @returns {[boolean, boolean, boolean, boolean, boolean]}
 */
export function fingerStates(lm) {
  if (!lm || lm.length < 21) return [false, false, false, false, false];
  const wrist = lm[0];
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  return /** @type {[boolean, boolean, boolean, boolean, boolean]} */ (
    FINGER_PAIRS.map(([tip, pip]) => d(lm[tip], wrist) > d(lm[pip], wrist) * 1.12)
  );
}

/**
 * Menghitung jumlah jari yang terentang dari 21 landmark tangan.
 *
 * Caranya membandingkan jarak ujung jari ke pergelangan dengan jarak sendi
 * kedua ke pergelangan. Cara ini dipilih karena tidak bergantung pada posisi
 * tegak atau miringnya tangan di depan kamera, berbeda dengan membandingkan
 * koordinat y saja.
 *
 * @param {Array<{x:number,y:number,z?:number}>} lm 21 landmark MediaPipe.
 * @returns {number} 0..5
 */
export function countFingers(lm) {
  const st = fingerStates(lm);
  let n = 0;
  for (let i = 0; i < st.length; i += 1) {
    if (st[i]) n += 1;
  }
  return n;
}

/**
 * Memetakan sisi tangan dan jumlah jari ke satu nada.
 *
 * Aturan yang disepakati:
 *   0 jari  -> tangan itu bisu (tidak membunyikan apa pun)
 *   1..4    -> memilih nada
 *   5 jari  -> mengulang nada terakhir yang dipilih tangan itu
 * Lima jari biasanya muncul saat telapak terbuka lebar di antara dua ayunan,
 * jadi lebih aman mempertahankan nada terakhir daripada membungkam angklung.
 *
 * @param {'Left'|'Right'} side Sisi tangan menurut MediaPipe.
 * @param {number} fingers 0..5
 * @returns {{index:number, name:string, freq:number, muted:boolean, repeatLast:boolean}}
 */
export function pickNote(side, fingers) {
  const f = Math.max(0, Math.min(5, fingers | 0));
  if (f === 0) {
    return { index: -1, name: '-', freq: 0, muted: true, repeatLast: false };
  }
  if (f === 5) {
    return { index: -1, name: '-', freq: 0, muted: true, repeatLast: true };
  }
  const base = side === SIDE.RIGHT ? 4 : 0;
  const index = Math.min(7, base + f - 1);
  return {
    index,
    name: NOTE_NAMES[index],
    freq: NOTE_FREQ[index],
    muted: false,
    repeatLast: false,
  };
}

/**
 * Detektor goyangan tangan.
 *
 * Prinsipnya: ambil posisi horizontal pergelangan tiap frame, hitung
 * kecepatannya, lalu hitung satu ketukan setiap kali arah gerak berbalik
 * (tanda kecepatan berganti) asalkan ayunannya cukup lebar. Satu ayunan
 * bolak-balik menghasilkan dua ketukan, persis seperti angklung yang
 * berbunyi saat tabungnya menghantam dan memantul.
 */
export class ShakeDetector {
  /** @param {{minPeakToPeak:number, windowMs:number, cooldownMs:number}} opts */
  constructor(opts) {
    this.opt = opts;
    this.reset();
  }

  reset() {
    /** @type {Array<{x:number,t:number}>} */
    this.buf = [];
    this.prevSign = 0;
    this.lastHitAt = -Infinity;
    this.velocity = 0;
  }

  /**
   * @param {number} x Posisi horizontal ternormalisasi 0..1.
   * @param {number} t Waktu (ms, naik monoton).
   * @returns {{hit:boolean, velocity:number, amplitude:number}}
   */
  update(x, t) {
    const { minPeakToPeak, windowMs, cooldownMs } = this.opt;
    this.buf.push({ x, t });
    while (this.buf.length > 2 && t - this.buf[0].t > windowMs) this.buf.shift();
    if (this.buf.length < 2) return { hit: false, velocity: 0, amplitude: 0 };

    const a = this.buf[this.buf.length - 2];
    const b = this.buf[this.buf.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) return { hit: false, velocity: this.velocity, amplitude: 0 };

    this.velocity = (b.x - a.x) / dt;
    const sign = Math.sign(this.velocity);
    let xs = this.buf.map((p) => p.x);
    const amplitude = Math.max(...xs) - Math.min(...xs);

    let hit = false;
    if (sign !== 0 && this.prevSign !== 0 && sign !== this.prevSign) {
      if (amplitude >= minPeakToPeak && t - this.lastHitAt >= cooldownMs) {
        hit = true;
        this.lastHitAt = t;
      }
    }
    if (sign !== 0) this.prevSign = sign;
    return { hit, velocity: this.velocity, amplitude };
  }
}
