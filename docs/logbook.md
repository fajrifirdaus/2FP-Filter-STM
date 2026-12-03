# Logbook Pengerjaan

| Hal | Keterangan |
|---|---|
| Proyek | AngklungGesture: Instrumen Angklung Interaktif Berbasis Gestur Tangan dan Suara |
| Mata kuliah | IF25-40305 Sistem Teknologi Multimedia |
| Repositori | https://github.com/fajrifirdaus/2FP-Filter-STM.git |
| Jumlah anggota | 3 orang |

## Anggota dan bagian

| Nama | NIM | Bagian |
|---|---|---|
| Muhammad Fadhilah Akbar | 123140003 | Masukan: kamera, pelacakan tangan, peta nada |
| Muhammad Fajri Firdaus | 123140050 | Pengolahan: gestur, pemilihan nada, bunyi angklung |
| Muhammad Piela Nugraha | 123140200 | Keluaran: efek gambar, rekaman, pengukuran performa |

## Catatan tentang tanggal commit

Minggu 1 dan minggu 2 di bawah ini adalah **periode kerja**, bukan tanggal commit.
Pada dua minggu itu kode belum ada, jadi tidak ada yang bisa di-commit. Yang
dikerjakan adalah pencarian bahan dan perancangan, dicatat sebagai dokumen.

Dokumen riset tersebut **disusun dan di-commit pada 3 Desember 2026**, dari
catatan yang dikumpulkan selama dua minggu sebelumnya. Karena itu seluruh commit
di repositori ini bertanggal 3 Desember 2026, dan itu memang sesuai kenyataan.

## Minggu 1 (P12): mencari bahan

Periode kerja: 19 sampai 25 November 2026. Tanpa commit, karena kode belum ada.

| Hal | Keterangan |
|---|---|
| Kegiatan | Mencari contoh angklung virtual yang sudah ada, mengumpulkan sumber bunyi, mencari pustaka pelacakan tangan, merancang pemetaan jari ke nada |
| Dikerjakan | Ketiga anggota |
| Hasil | `docs/riset-referensi.md`, `docs/riset-audio.md`, `docs/riset-desain.md`. Kandidat bunyi terkumpul dari dua sumber: 14 berkas MP3 dari Pixabay dan 8 berkas WAV dari Koomet |
| Kendala | Nama berkas bunyi dari Pixabay tidak sesuai isinya. Setelah diukur, berkas bernama `c-5-87` bukan bernada C, melainkan sekitar 352 Hz |

Keputusan yang diambil minggu ini:

| Keputusan | Alasan |
|---|---|
| Pelacakan tangan memakai MediaPipe, disimpan lokal | Berjalan tanpa internet, lisensi jelas |
| Pengolahan seluruhnya di browser | Tidak ada gambar yang dikirim ke server |
| Tanpa langkah build | Bisa dijalankan lewat server statis sederhana |

## Minggu 2 (P13): memilih bahan dan menyiapkan dasar

Periode kerja: 26 November sampai 2 Desember 2026. Tanpa commit, karena kode
belum ada.

| Hal | Keterangan |
|---|---|
| Kegiatan | Memilih sumber bunyi, menyiapkan berkas model pelacakan tangan secara lokal, menyiapkan susunan folder, menentukan tangga nada |
| Dikerjakan | Ketiga anggota |
| Hasil | 8 berkas nada dari Koomet beserta berkas lisensinya. Berkas model pelacakan tangan tersimpan lokal. Rancangan pemetaan jari ke nada selesai |
| Kendala | Pengukuran nada sempat salah, dilaporkan satu oktaf terlalu tinggi. Penyebabnya membaca gelombang tambahan, bukan nada dasar. Diperbaiki dengan melipat hasil ukur ke register yang benar, dan kesalahannya dicatat di `docs/riset-nada.md` |

Keputusan yang diambil minggu ini:

| Keputusan | Alasan |
|---|---|
| Sumber bunyi Koomet, bukan Pixabay | Delapan nada lengkap, satu pukulan per berkas, lisensi CC BY 3.0 jelas |
| Tangga nada C mayor | Berkas sumbernya tersusun dari c4 sampai c5 |
| Atribusi bunyi ditulis di tiga tempat | Lisensi CC BY 3.0 mewajibkan pencantuman nama pencipta |
| Pemetaan jari: 1 sampai 4 jari memilih nada, 0 jari bisu, 5 jari menahan nada terakhir | Supaya satu tangan bisa memilih empat nada, dan dua tangan menjadi delapan nada |

## Minggu 3 (P14): membangun aplikasi

Periode kerja: 2 sampai 3 Desember 2026. Seluruh commit dibuat pada periode ini.

| Hal | Keterangan |
|---|---|
| Kegiatan | Menulis seluruh modul aplikasi, menyusun dokumen pipeline, menguji setiap bagian |
| Dikerjakan | Ketiga anggota |
| Hasil | 10 berkas JavaScript, 1 berkas gaya, 1 halaman utama. Delapan nada terverifikasi. Rekaman MP4 dan WebM berfungsi. FPS terukur 41 sampai 45 |
| Kendala | Tiga masalah utama, semuanya sudah diselesaikan dan dicatat: (1) rekaman MP4 sempat keluar tanpa suara karena pengawas berbasis waktu salah menyimpulkan, diganti dengan pemeriksaan status audio; (2) suara mengecil 12,7 dB pada ayunan cepat, penyebabnya pengukuran kenyaringan dari kecepatan antar frame, diganti dengan amplitudo; (3) aplikasi hanya berjalan 21 FPS, setelah diukur ternyata pelacakan tangan memakai 98 persen waktu |

Rincian teknis seluruhnya ada di `docs/PIPELINE.md`.

## Rekap

| Minggu | Periode kerja | Commit | Inti kegiatan | Bukti |
|---|---|---|---|---|
| P12 | 19 sampai 25 November 2026 | 3 Desember 2026 | Mencari bahan dan referensi | `docs/riset-referensi.md`, `docs/riset-audio.md`, `docs/riset-desain.md` |
| P13 | 26 November sampai 2 Desember 2026 | 3 Desember 2026 | Memilih bahan, menyiapkan dasar | `docs/riset-nada.md`, 8 berkas nada, lisensi |
| P14 | 2 sampai 3 Desember 2026 | 3 Desember 2026 | Membangun dan menguji aplikasi | 10 modul JavaScript, `docs/PIPELINE.md`, `docs/arsitektur.md` |

Kolom "Periode kerja" adalah kapan pekerjaannya dilakukan. Kolom "Commit" adalah
kapan hasilnya dicatat di repositori. Dua hal itu berbeda, dan perbedaannya
dijelaskan di bagian Catatan tentang tanggal commit di atas.

## Bantuan AI

Sebagian kode dan dokumen disusun bersama asisten AI. Keputusan desain,
pemilihan pendekatan, dan pengujian akhir dilakukan oleh tim.

Bagian yang dibantu AI mencakup penulisan awal modul JavaScript, penyusunan
dokumen pipeline dan dokumen riset, serta pembuatan skrip pengukuran nada.
Setiap hasil diperiksa dengan uji yang bisa dijalankan ulang, dan hasilnya
dicatat di `PIPELINE.md` bagian 17.

Yang perlu dicatat apa adanya: beberapa dugaan awal ternyata salah, dan
kesalahannya ditemukan lewat pengukuran, bukan lewat pembacaan kode. Percobaan
yang gagal itu tetap dicatat di `PIPELINE.md` bagian 11b supaya tidak diulang.
