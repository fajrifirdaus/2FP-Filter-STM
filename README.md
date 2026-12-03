# AngklungGesture

Instrumen angklung interaktif berbasis gestur tangan dan suara. Kamera membaca
posisi tangan, jumlah jari memilih nada, goyangan tangan membunyikan angklung,
dan mikrofon menggerakkan visualizer.

Mata kuliah IF25-40305 Sistem Teknologi Multimedia. Tugas Besar.

## Anggota

| Nama | NIM |
|---|---|
| Muhammad Fadhilah Akbar | 123140003 |
| Muhammad Fajri Firdaus | 123140050 |
| Muhammad Piela Nugraha | 123140200 |

## Cara menjalankan

Aplikasi ini butuh kamera dan mikrofon, jadi harus dibuka lewat alamat
`http://localhost` atau `https://`, bukan dengan mengklik berkas HTML langsung.
Kalau dibuka lewat `file://`, browser akan menolak memberi akses kamera.

Di Windows, jalankan berkas berikut dengan klik dua kali:

```
jalankan-lokal.bat
```

Kalau memakai cara lain, jalankan server statis sederhana dari folder ini:

```
python -m http.server 8017
```

Lalu buka `http://127.0.0.1:8017` di browser. Chrome atau Edge dianjurkan.

## Cara bermain

| Efek | Pemicu |
|---|---|
| Angklung bambu menempel di pergelangan tangan | Posisi tangan dibaca 21 titik. Tangan kiri 1 sampai 4 jari memilih Do, Re, Mi, Fa. Tangan kanan 1 sampai 4 jari memilih Sol, La, Si, Do' |
| Bunyi angklung dan partikel not balok | Goyangkan tangan mendatar. Setiap kali arah goyangan berbalik, satu ketukan dibunyikan |
| Gema panggung dan visualizer bambu | Suara ke mikrofon. Batang visualizer bergerak mengikuti spektrum dan kekerasan suara |

Aturan jari: 0 jari berarti tangan itu tidak membunyikan apa pun. 5 jari berarti
nada terakhir di tangan itu dipertahankan.

## Merekam

Sebelum merekam, pilih format: MP4 atau WebM. Tombol Rekam berubah menjadi
Simpan saat sedang merekam, dan pilihan format dikunci selama itu.

| Format | Isi |
|---|---|
| MP4 | H.264 untuk gambar, AAC untuk suara. Bisa diputar di HP, WhatsApp, dan editor video |
| WebM | VP9 untuk gambar, Opus untuk suara. Berkas lebih kecil |

Kalau browser yang dipakai belum bisa merekam MP4, pilihan MP4 otomatis
nonaktif dan aplikasi memakai WebM.

## Dokumen

| Berkas | Isi |
|---|---|
| `docs/PIPELINE.md` | Cara kerja aplikasi dari awal sampai akhir, beserta angka dan alasannya |
| `docs/arsitektur.md` | Pembagian modul dan alasan pemisahannya |
| `docs/logbook.md` | Catatan pengerjaan per minggu |
| `docs/riset-referensi.md` | Bahan referensi yang dikumpulkan |
| `docs/riset-audio.md` | Perbandingan sumber bunyi dan alasan pemilihan |
| `docs/riset-desain.md` | Pertimbangan bentuk tampilan |
| `docs/riset-nada.md` | Cara menentukan nada, termasuk kesalahan yang terjadi |
| `assets/audio/ATRIBUSI-AUDIO.md` | Atribusi bunyi, wajib karena lisensi CC BY 3.0 |

## Cara memeriksa bahwa semuanya benar

```
node scripts/selftest.mjs
```

Lalu buka halaman uji berikut lewat server lokal:

| Halaman | Yang diperiksa |
|---|---|
| `test/browsertest.html` | Delapan nada benar-benar berbunyi di frekuensi yang benar |
| `test/gesturetest.html` | Gestur menghasilkan nada dan ketukan yang benar |
| `test/recordtest.html` | Rekaman berisi gambar dan suara |

## Atribusi

| Bahan | Sumber | Lisensi |
|---|---|---|
| Bunyi angklung | "Bandung angklung vib" karya Parking Sun di Freesound, melalui repositori Koomet/angklung | CC BY 3.0 |
| Pelacakan tangan | MediaPipe HandLandmarker, Google | Apache 2.0 |

Bunyi angklung **bukan rekaman tim sendiri**. Berkasnya diganti nama,
disesuaikan nadanya ke C mayor, dan diseragamkan kenyaringannya sesuai izin
lisensi CC BY 3.0.

## Bantuan AI

Sebagian kode dan dokumen disusun bersama asisten AI, lalu diperiksa, diuji, dan
disesuaikan oleh anggota. Rinciannya ada di `docs/logbook.md` bagian Bantuan AI.
