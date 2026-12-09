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

## Link Filter
Link : https://fajrifirdaus.github.io/2FP-Filter-STM/ 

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

### Kalau halaman terlihat masih versi lama

Peluncur `jalankan-lokal.bat` sekarang mencari port yang benar-benar bebas,
mulai dari 8000 sampai 8010. Tujuannya menghindari satu masalah yang pernah
terjadi: kalau server lama masih hidup di port 8000, server baru gagal
mengambil port itu, lalu browser menampilkan aplikasi LAMA tanpa pesan error.

Kalau masih ragu, lihat **penanda versi di kaki halaman**. Isinya nomor versi,
jam halaman dimuat, dan alamat server yang menjawab, misalnya:

```
Versi 2.2 · dimuat 13.50.03 · 127.0.0.1:8041
```

| Yang terlihat | Artinya |
|---|---|
| Jam tidak berubah setelah refresh | halaman diambil dari cache, tekan Ctrl+Shift+R |
| Nomor versi lebih kecil dari yang dijanjikan | server lama masih hidup, tutup jendela "AngklungGesture server" lalu jalankan ulang |
| Alamat menunjuk port lain dari yang diharapkan | ada lebih dari satu server hidup, tutup yang tidak dipakai |

## Cara bermain

| Efek | Pemicu |
|---|---|
| Angklung bambu menempel di pergelangan tangan | Posisi tangan dibaca 21 titik. Tangan kiri 1 sampai 4 jari memilih Do, Re, Mi, Fa. Tangan kanan 1 sampai 4 jari memilih Sol, La, Si, Do' |
| Bunyi angklung dan partikel not balok | Goyangkan tangan mendatar. Setiap kali arah goyangan berbalik, satu ketukan dibunyikan |
| Gema panggung dan visualizer bambu | Suara ke mikrofon. Batang visualizer bergerak mengikuti spektrum dan kekerasan suara |

Aturan jari: 0 jari berarti tangan itu tidak membunyikan apa pun. 5 jari berarti
nada terakhir di tangan itu dipertahankan.

## Panduan lagu

Panel samping punya tab **Lagu** berisi tiga lagu panduan satu oktaf (Do sampai
Do'): Ibu Kita Kartini, Gundul-Gundul Pacul, dan Tes Tangga Nada. Pilih satu lagu
lalu tekan Mainkan. Panduan akan menampilkan nada berikutnya beserta petunjuk
tangan dan jumlah jari, dan maju sendiri saat nada yang kamu mainkan cocok.

Tombol **Dengar** memutar lagu tanpa perlu kamera, berguna untuk tahu melodinya
sebelum mencoba.

## Tampilan dan pengaturan

| Tombol | Gunanya |
|---|---|
| Panduan | Cara main dan peta jari ke nada |
| Lagu | Daftar lagu panduan |
| Pengaturan | Format rekaman dan pilihan tema |
| Mic: Hidup / Mati | Mematikan mikrofon tanpa mematikan bunyi angklung |
| Kerangka | Menampilkan atau menyembunyikan kerangka 21 titik tangan |
| Cermin | Membalik gambar seperti cermin |
| Foto | Menyimpan tangkapan layar panggung |
| Layar penuh | Memperbesar panggung |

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
