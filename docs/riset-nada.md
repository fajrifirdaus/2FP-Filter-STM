# Riset Nada: Menyusun Tangga Nada Berdasarkan Hasil Pengukuran

Catatan ini mendokumentasikan proses penetapan delapan nada dalam proyek ini. Dibanding bagian lain, catatan ini paling banyak merekam kekeliruan yang kami buat selama pengujian. Semuanya ditulis secara terbuka, sebab langkah-langkah penyelesaiannya justru menjadi pelajaran paling berharga.

## 1. Kendala pertama: nama berkas tidak mencerminkan nada asli

Sampel audio yang diambil dari koleksi efek suara Pixabay memiliki nama seperti `c-5-87`, `a-3-85`, dan `d-4-95`. Awalnya, kami berasumsi label tersebut menunjukkan nada dari masing-masing suara.

Tetapi, hasil pengukuran membuktikan sebaliknya. Berkas `c-5-87` ternyata memiliki frekuensi di kisaran 352 Hz, yang jelas bukan nada C. Jika kami tetap berpatokan pada nama berkas, susunan tangga nada yang dihasilkan akan terdengar fals.

**Kesimpulan:** penetapan nada wajib mengacu pada data pengukuran, bukan nama berkas.

## 2. Kendala kedua: salah membaca nada dasar

Pengujian awal memunculkan angka yang janggal. Sampel yang mestinya bernada Do justru terbaca melompat satu hingga dua oktaf lebih tinggi.

Kesalahan ini bukan berasal dari alat ukur yang rusak, melainkan karena sistem kami mendeteksi **gelombang tambahan**, bukan nada dasarnya.

Pada tabung bambu, nada dasar memang cenderung lemah, sementara gelombang kedua, ketiga, atau keempat justru sering muncul lebih dominan. Contohnya pada sampel Do: frekuensi dasarnya berada di 262 Hz, tetapi puncak terkuatnya muncul di 1.046 Hz—empat kali lipat dari nada dasar. Karena alat ukur otomatis mengambil puncak tertinggi, angka 1.046 Hz itulah yang tercatat, bukan 262 Hz.

**Solusi:** angka hasil ukur tidak langsung digunakan mentah-mentah. Nilainya diturunkan terlebih dahulu dengan dibagi bilangan bulat 2, 3, atau 4, lalu dipilih hasil yang paling mendekati frekuensi target. Pendekatan ini mencegah gelombang tambahan terbaca sebagai nada dasar.

## 3. Kendala ketiga: terdapat banyak pukulan dalam satu berkas

Rekaman dari Pixabay ternyata tidak hanya memuat satu kali ketukan, melainkan dua sampai tujuh pukulan yang beruntun. Apabila diputar secara utuh untuk mewakili satu ketukan, suara yang terdengar justru bertumpuk menjadi beberapa pukulan sekaligus.

**Solusi:** tiap berkas diperiksa untuk menandai titik pukulan pertama, lalu dipotong agar hanya mengambil bagian pukulan tersebut beserta sisa peluruhan bunyinya.

## 4. Kendala keempat: menggeser nada mengubah kualitas bunyi

Sejumlah berkas memiliki frekuensi yang melenceng. Menyesuaikannya dengan mengubah kecepatan putar justru merusak karakter suara hingga terdengar seperti pita kaset yang dipercepat. Sebaliknya, jika dibiarkan tanpa penyesuaian, tangga nadanya menjadi sumbang.

**Keputusan:** meminimalkan pergeseran nada dan mencari sumber bunyi yang frekuensinya sejak awal sudah hampir tepat. Karena itu, kami beralih menggunakan sampel dari Koomet yang sudah menyediakan satu oktaf penuh secara rapi.

## 5. Hasil akhir delapan nada

Delapan berkas audio akhirnya disiapkan dari sumber Koomet. Setelah penyesuaian, selisih paling jauh yang tersisa hanya 1 sen. Sebagai gambaran, 1 sen bernilai seperseratus nada, sedangkan telinga manusia umumnya baru bisa membedakan selisih di atas 10 sen.

| Nada | Frekuensi acuan (Hz) |
|---|---|
| Do | 261,63 |
| Re | 293,66 |
| Mi | 329,63 |
| Fa | 349,23 |
| Sol | 392,00 |
| La | 440,00 |
| Si | 493,88 |
| Do' | 523,25 |

Karena sumber bunyinya tersusun dalam rentang c4 hingga c5, tangga nada yang digunakan adalah **C mayor**.

## 6. Catatan transparansi

Pengukuran nada pada tahap awal sempat menghasilkan kesimpulan yang keliru dan terlanjur dilaporkan. Kesalahan tersebut baru terungkap setelah kami melakukan pengujian ulang menggunakan metode berbeda, yaitu memeriksa puncak spektrum lalu membandingkannya dengan hasil autokorelasi.

Sebagai tindak lanjut, kini setiap nada diverifikasi kembali lewat halaman uji khusus yang memutar berkas audionya sekaligus mencocokkan puncak spektrum terhadap frekuensi acuan. Dokumentasi pengujiannya tercatat pada `PIPELINE.md` bagian 13.