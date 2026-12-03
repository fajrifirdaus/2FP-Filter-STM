# Arsitektur: Pembagian Modul dan Alasannya

Dokumen ini menjelaskan mengapa kode dipecah menjadi beberapa berkas seperti
sekarang, dan bagaimana bagian-bagian itu saling menyambung.

## 1. Gambaran besar

Aplikasi berjalan dalam satu putaran berulang. Setiap putaran mengambil gambar
dari kamera, mencari tangan, menentukan nada, membunyikan suara kalau perlu,
menggambar hasilnya, lalu mengulang.

```
Kamera  ->  Pelacakan tangan  ->  Gestur  ->  Nada  ->  Suara
                                                |
                                                v
                              Gambar di kanvas  ->  Rekaman
```

## 2. Pembagian berkas

| Berkas | Tugas | Alasan dipisah |
|---|---|---|
| `config.js` | Semua angka setelan di satu tempat | Kalau angka disebar, menyetel ulang jadi sulit dan mudah lupa |
| `camera.js` | Meminta izin dan mengambil gambar dari kamera serta suara dari mikrofon | Urusan izin browser rumit, lebih baik berdiri sendiri |
| `landmark.js` | Membungkus model pelacakan tangan | Bagian ini yang paling berat, jadi dipisah supaya mudah diganti |
| `gesture.js` | Menghitung jari dan mendeteksi goyangan | Isinya logika murni, bisa diuji tanpa kamera |
| `audio_fx.js` | Memuat berkas nada dan membunyikannya | Urusan suara rumit sendiri, dan bisa diuji terpisah |
| `video_fx.js` | Menggambar semua lapisan | Semua urusan tampilan di satu tempat |
| `recorder.js` | Merekam kanvas dan suara jadi satu berkas | Urusan format berkas berdiri sendiri |
| `hud.js` | Menampilkan angka FPS dan keterangan | Kecil, tapi dipisah supaya `app.js` tidak menumpuk |
| `profiler.js` | Mengukur waktu tiap tahap | Alat bantu pengembangan, bawaannya mati |
| `app.js` | Menyambung semuanya | Hanya berisi perekat, bukan logika |

Alasan umum pemisahan ini: setiap berkas bisa diuji sendiri. Bagian logika
seperti `gesture.js` bisa diuji tanpa kamera sama sekali, dan bagian suara bisa
diuji tanpa gambar.

## 3. Aliran data satu putaran

| Urutan | Masuk | Keluar |
|---|---|---|
| 1 | Gambar kamera | Gambar siap diolah |
| 2 | Gambar | 21 titik tangan untuk tiap tangan |
| 3 | 21 titik | Jumlah jari, dan ada goyangan atau tidak |
| 4 | Jumlah jari | Nama nada, misalnya Re |
| 5 | Nama nada dan ada goyangan | Bunyi, dan partikel not balok |
| 6 | Semua di atas | Gambar di kanvas |
| 7 | Gambar di kanvas dan suara | Berkas rekaman, kalau tombol rekam ditekan |

## 4. Keputusan teknis penting

| Keputusan | Alasan |
|---|---|
| Tanpa langkah build | Bisa dijalankan lewat server statis sederhana, tidak perlu memasang alat tambahan |
| Modul JavaScript asli, bukan satu berkas besar | Bisa dibaca dan diuji per bagian |
| Semua setelan angka di `config.js` | Menyetel ulang tidak perlu mencari ke seluruh kode |
| Pelacakan tangan dibatasi, tidak setiap frame | Hasil pengukuran: satu kali pelacakan memakan 50 sampai 70 milidetik. Kalau dijalankan setiap frame, seluruh aplikasi terkunci pada kecepatan itu |
| Hasil pelacakan terakhir dipakai ulang | Posisi tangan tidak berubah dalam selang 83 milidetik, jadi memakai hasil terakhir lebih tepat daripada mengosongkannya |
| Gambar disiapkan saat dibutuhkan, bukan disimpan sebagai berkas gambar | Hasil ukur: menempel gambar jadi lebih mahal daripada menggambar bentuk langsung |

## 5. Bagaimana kebenaran diperiksa

Karena banyak bagian tidak bisa diperiksa dengan mata, disiapkan halaman uji
yang bisa dijalankan ulang:

| Yang diuji | Berkas |
|---|---|
| Fungsi logika tanpa browser | `scripts/selftest.mjs` |
| Delapan nada benar-benar berbunyi di frekuensi yang benar | `test/browsertest.html` |
| Gestur menghasilkan nada dan ketukan yang benar | `test/gesturetest.html` |
| Rekaman berisi gambar dan suara | `test/recordtest.html` |

Cara memeriksa semuanya dijelaskan di `PIPELINE.md` bagian 17.
