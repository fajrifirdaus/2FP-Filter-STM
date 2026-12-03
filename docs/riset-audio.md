# Riset Audio: Mencari Bunyi Angklung yang Layak Dipakai

Bagian ini mencatat bagaimana kami memilih sumber bunyi. Bunyi adalah bagian
paling menentukan pada proyek ini, karena kalau bunyinya salah, seluruh
aplikasinya terasa salah.

## 1. Syarat yang kami tetapkan lebih dulu

Sebelum mencari, kami menetapkan syarat bunyi yang dipakai:

| Syarat | Alasan |
|---|---|
| Ada delapan nada, dari Do sampai Do' | Pemetaan jari membutuhkan delapan nada berbeda |
| Bunyi asli angklung, bukan alat musik lain | Tugasnya tentang angklung, bukan tentang alat musik tiup atau petik |
| Lisensi jelas dan boleh dipakai | Proyek akan diunggah ke repo publik |
| Berkasnya bisa disimpan lokal | Demo tidak boleh bergantung internet |

## 2. Kandidat yang dibandingkan

| Sumber | Jumlah berkas | Lisensi | Catatan |
|---|---|---|---|
| Pixabay, kumpulan efek suara angklung | 14 berkas MP3 | Lisensi konten Pixabay: gratis, boleh diubah, tidak wajib mencantumkan nama | Lisensinya melarang penyebaran berkas apa adanya secara terpisah, jadi berkas mentahnya berisiko kalau ikut repo publik |
| `Koomet/angklung` di GitHub | 8 berkas WAV, dari c4 sampai c5 | CC BY 3.0, wajib mencantumkan nama pencipta | Nadanya sudah lengkap satu oktaf, dan lisensinya jelas |
| Rekaman sendiri | Tidak ada | Milik sendiri | Tidak terlaksana, tidak ada alat angklung yang bisa direkam |

## 3. Yang kami temukan saat memeriksa kandidat

Ini bagian yang membuat kami tidak bisa memilih berdasarkan nama berkas saja.

**Nama berkas menyesatkan.** Pada kumpulan dari Pixabay, nama berkas seperti
`c-5-87` tidak berarti nadanya C. Setelah diukur, berkas itu justru berbunyi
di sekitar 352 Hz, yang bukan C. Kalau dipercaya begitu saja, tangga nadanya
akan sumbang.

**Satu berkas berisi beberapa pukulan.** Berkas dari Pixabay tidak berisi satu
pukulan, melainkan dua sampai tujuh pukulan berurutan. Kalau diputar apa adanya
untuk satu ketukan, yang terdengar jadi banyak pukulan sekaligus.

**Nada dasar angklung bambu lemah.** Pada tabung bambu, nada dasar justru bukan
yang paling kuat. Yang paling kuat sering gelombang kedua atau ketiga. Ini
sempat membuat pengukuran kami salah membaca nada, dan cara memperbaikinya
dibahas di `riset-nada.md`.

## 4. Keputusan

Kami memilih **`Koomet/angklung`** dengan alasan berikut:

| Alasan | Keterangan |
|---|---|
| Bunyinya benar-benar angklung | Bukan alat musik lain yang nadanya kebetulan mirip |
| Delapan nada lengkap | Tidak perlu mencari tambahan |
| Lisensi jelas | CC BY 3.0, dan kewajibannya hanya mencantumkan nama pencipta |
| Berkasnya kecil dan bisa disimpan lokal | Total di bawah satu megabyte |
| Setiap berkas berisi satu pukulan | Tidak perlu memotong-motong |

Konsekuensi yang kami terima: karena lisensinya CC BY 3.0, nama pencipta
**wajib** dicantumkan. Kami menaruhnya di tiga tempat: keterangan di halaman
aplikasi, berkas `ATRIBUSI-AUDIO.md`, dan berkas lisensi aslinya.

## 5. Catatan kejujuran

Bunyi yang dipakai **bukan rekaman tim sendiri**. Bunyi itu karya orang lain
yang lisensinya mengizinkan pemakaian dengan syarat mencantumkan nama. Karena
itu di dokumen mana pun, bunyi ini tidak boleh disebut sebagai "rekaman sendiri"
atau "angklung milik tim".
