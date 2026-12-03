# Riset Desain: Bentuk Tampilan dan Cara Menggambar Angklung

Bagian ini mencatat pertimbangan tampilan. Awalnya kami mengira bagian tampilan
adalah bagian yang paling ringan, ternyata tidak, dan itu dibahas di sini.

## 1. Pilihan bentuk tampilan

| Cara | Untung | Rugi | Keputusan |
|---|---|---|---|
| Tiga dimensi sungguhan dengan pustaka Three.js | Bisa diputar, terlihat paling hidup | Pustaka tambahan sekitar 600 KB, dan beban gambar bertambah di perangkat yang sudah berat menjalankan pelacakan tangan | Tidak dipakai |
| Angklung tiga dimensi dari repositori lain | Bentuknya sudah jadi | Repositori yang kami temukan memakai C++ dan OpenGL, bahasanya berbeda, dan tidak ada berkas model yang bisa diambil | Tidak dipakai |
| **Angklung dua dimensi di kanvas, dibentuk menyerupai tabung** | Tanpa pustaka tambahan, ringan, bisa dijalankan di mana saja | Tidak bisa diputar, hanya dilihat dari satu sudut | **Dipakai** |

Alasan utama tidak memakai tiga dimensi: perangkat yang kami pakai untuk
menguji sudah bekerja keras hanya untuk pelacakan tangan. Menambah beban
tampilan berisiko menurunkan kelancaran, padahal kelancaran itu salah satu
syarat tugas.

## 2. Bagaimana tabung dibuat terlihat seperti bambu

Ini bukan hal sepele. Tabung bambu yang digambar sebagai kotak biasa terlihat
seperti balok, bukan seperti bambu. Kami mencoba beberapa cara.

| Ciri yang ditambahkan | Kenapa perlu |
|---|---|
| Warna bergradasi dari gelap ke terang ke gelap | Membuat permukaan terlihat melengkung, bukan datar |
| Ujung berbentuk elips | Menunjukkan tabung dilihat dari samping, bukan dari depan |
| Lubang gelap di tengah elips | Menunjukkan tabung berongga, seperti bambu asli |
| Ruas melengkung di badan tabung | Menunjukkan buku-buku bambu |
| Ikatan rotan di rangka | Menunjukkan cara tabung diikat pada rangka |
| Cahaya keemasan saat berbunyi | Memberi tanda bahwa nada itu sedang aktif |

Ciri yang benar-benar menentukan kesan "bambu" adalah **ujung berongga** dan
**ruas melengkung**. Gradasi hanya menambah halus, dan pada tabung selebar
belasan piksel bedanya hampir tidak terlihat.

## 3. Susunan lapisan gambar

Urutan menggambar tidak boleh ditukar, karena lapisan yang digambar belakangan
menutupi yang lebih dulu.

| Urutan | Lapisan |
|---|---|
| 1 | Gambar kamera |
| 2 | Lapisan gelap supaya tulisan mudah dibaca |
| 3 | Kerangka tangan, 21 titik per tangan |
| 4 | Angklung yang menempel di pergelangan |
| 5 | Partikel not balok yang naik |
| 6 | Visualizer bambu di bagian bawah |
| 7 | Tulisan keterangan |

## 4. Pertimbangan yang muncul kemudian

Ketika pengukuran dilakukan, ternyata dugaan kami soal beban gambar **meleset**.
Semula kami mengira gradasi adalah operasi termahal, jadi kami menggantinya
dengan tiga pita warna. Setelah diukur, menggambar sama sekali bukan bagian
yang berat: bagian yang berat adalah pelacakan tangan.

Percobaan dan angka lengkapnya dicatat di `PIPELINE.md` bagian 11b, termasuk
percobaan yang gagal. Yang penting untuk dokumen ini: keputusan bentuk akhirnya
diambil berdasarkan **tampilan**, bukan berdasarkan beban, karena beban gambar
ternyata hanya sekitar sepersepuluh dari total.

## 5. Keputusan akhir bentuk

| Hal | Keputusan |
|---|---|
| Tabung | Gradasi melintang, ujung elips berongga, ruas melengkung |
| Jumlah tabung | Lima per tangan |
| Rangka | Dua palang dengan ikatan rotan |
| Penanda nada | Label nama nada di bawah angklung |
| Tanda nada aktif | Tabung menyala keemasan, tabung lain redup |
