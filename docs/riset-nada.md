# Riset Nada: Menentukan Tangga Nada dari Hasil Ukur

Dokumen ini mencatat bagaimana delapan nada ditentukan. Bagian ini paling banyak
memuat kesalahan kami sendiri, dan itu dicatat apa adanya karena cara
memperbaikinya justru yang paling berguna.

## 1. Masalah pertama: nama berkas tidak bisa dipercaya

Berkas dari kumpulan efek suara Pixabay punya nama seperti `c-5-87`, `a-3-85`,
`d-4-95`. Kami semula mengira nama itu menyebut nadanya.

Setelah diukur, ternyata tidak. Berkas `c-5-87` terukur sekitar 352 Hz, yang
bukan nada C. Kalau nama berkas dipercaya, tangga nadanya sumbang.

**Pelajaran:** nada harus ditentukan dari hasil ukur, bukan dari nama berkas.

## 2. Masalah kedua: membaca nada yang salah

Pengukuran pertama kami memberi hasil yang aneh. Berkas yang seharusnya Do
terukur satu oktaf lebih tinggi, bahkan dua oktaf.

Penyebabnya bukan alat ukurnya rusak, tapi kami membaca **gelombang tambahan**,
bukan nada dasarnya.

Pada tabung bambu, nada dasar justru lemah. Yang paling kuat sering gelombang
kedua, ketiga, atau keempat. Contohnya berkas Do: nada dasarnya 262 Hz, tetapi
puncak terkuatnya ada di 1.046 Hz, yaitu empat kali nada dasarnya. Alat ukur
kami melaporkan puncak terkuat, jadi yang dilaporkan 1.046 Hz, bukan 262 Hz.

**Cara memperbaikinya:** hasil ukur tidak langsung dipakai. Hasil ukur dilipat
ke bawah dengan membaginya dengan bilangan bulat 2, 3, atau 4, lalu dipilih
yang paling dekat dengan nada yang dituju. Dengan begitu, gelombang tambahan
tidak lagi disalahartikan sebagai nada dasar.

## 3. Masalah ketiga: satu berkas berisi banyak pukulan

Berkas Pixabay ternyata berisi dua sampai tujuh pukulan berurutan, bukan satu
pukulan. Kalau diputar utuh untuk satu ketukan, yang terdengar jadi banyak
pukulan sekaligus.

**Cara memperbaikinya:** setiap berkas diperiksa untuk menemukan titik pukulan
pertama, lalu hanya bagian itu yang diambil beserta ekor peluruhannya.

## 4. Masalah keempat: menggeser nada merusak bunyi

Beberapa berkas nadanya tidak tepat. Kalau digeser dengan mengubah kecepatan
putar, bunyinya berubah seperti pita kaset yang dipercepat. Kalau dibiarkan,
tangga nadanya sumbang.

**Keputusan:** pergeseran dibatasi sekecil mungkin, dan dipilih sumber bunyi
yang nadanya sudah hampir tepat. Karena itu kami beralih ke Koomet, yang
nadanya sudah tersusun satu oktaf penuh.

## 5. Hasil akhir untuk delapan nada

Delapan berkas disiapkan dari sumber Koomet. Selisih terburuk setelah
penyesuaian adalah 1 sen. Sebagai gambaran, 1 sen itu seperseratus nada, dan
telinga manusia umumnya baru mendengar selisih di atas 10 sen.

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

Tangga nada yang dipakai adalah **C mayor**, karena sumber bunyinya tersusun
dari c4 sampai c5.

## 6. Catatan kejujuran

Pengukuran nada ini sempat memberi kesimpulan yang salah, dan kesalahan itu
sempat dilaporkan. Yang membuatnya ketahuan adalah pengujian ulang dengan cara
berbeda: memeriksa puncak spektrum, lalu membandingkannya dengan hasil
autokorelasi.

Karena itu setiap nada sekarang diuji ulang lewat halaman uji yang memutar
berkasnya dan membandingkan puncak spektrum dengan frekuensi acuan. Hasilnya
dicatat di `PIPELINE.md` bagian 13.
