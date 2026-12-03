# Atribusi Bunyi Angklung

Lisensi ini **wajib** dicantumkan karena bunyi angklung yang dipakai berlisensi
CC BY 3.0, yang mengharuskan pencantuman nama pencipta.

## Ringkasan

| Hal | Keterangan |
|---|---|
| Judul sampel | Bandung angklung vib |
| Pencipta | Parking Sun |
| Sumber asal | Freesound, https://freesound.org/people/Parking%20Sun/packs/4799/ |
| Perantara | Repositori Koomet/angklung, https://github.com/Koomet/angklung |
| Lisensi | Creative Commons Attribution 3.0 Unported (CC BY 3.0) |
| Teks lisensi | https://creativecommons.org/licenses/by/3.0/ |

## Berkas yang dipakai

Nama berkas di aplikasi ini berbeda dari nama aslinya, karena disesuaikan
dengan urutan nada yang dipakai aplikasi (Do sampai Do').

| Berkas aplikasi | Nama asli | Nada | Panjang | Ukuran |
|---|---|---|---|---|
| `angklung_do.wav` | `c4.wav` | C4 | 0,70 detik | 61.516 byte |
| `angklung_re.wav` | `d4.wav` | D4 | 1,28 detik | 111.850 byte |
| `angklung_mi.wav` | `e4.wav` | E4 | 0,89 detik | 78.516 byte |
| `angklung_fa.wav` | `f4.wav` | F4 | 1,00 detik | 88.320 byte |
| `angklung_sol.wav` | `g4.wav` | G4 | 0,72 detik | 62.828 byte |
| `angklung_la.wav` | `a4.wav` | A4 | 0,96 detik | 79.924 byte |
| `angklung_si.wav` | `b4.wav` | B4 | 1,26 detik | 109.890 byte |
| `angklung_do2.wav` | `c5.wav` | C5 | 1,25 detik | 109.840 byte |

Semua berkas: mono, 44,1 kHz, 16 bit.

## Perubahan yang dilakukan

Sesuai lisensi CC BY 3.0, perubahan berikut dicatat terbuka:

1. **Ganti nama berkas.** Dari penamaan not (c4, d4, e4) menjadi penamaan
   solfegio urut aplikasi (do, re, mi, fa, sol, la, si, do2). Isi berkas asli
   disimpan tanpa diubah di `_mentah/`.
2. **Penyesuaian nada.** Beberapa berkas tidak persis di nadanya menurut
   pengukuran. Berkas `a4.wav` menyimpang sekitar 93 sen dari A4, dan
   `d4.wav` sekitar 22 sen dari D4. Semua berkas digeser ke nada targetnya
   dengan pergeseran terbesar 0,93 semiton. Tujuannya supaya tangga nada tidak
   sumbang saat dimainkan berurutan.
3. **Normalisasi kenyaringan.** Puncak tiap berkas disamakan pada 0,85 supaya
   tidak ada nada yang menonjol terlalu keras.
4. **Penyesuaian format.** Semua berkas diseragamkan menjadi mono 44,1 kHz
   16 bit.

Perubahan nomor 2, 3, dan 4 bisa dibuat ulang kapan saja dengan menjalankan:

```
py -3 test/siapkan_nada_koomet.py
```

## Cara mencantumkan di README dan laporan

Kalimat yang bisa dipakai langsung:

> Sampel bunyi angklung berjudul "Bandung angklung vib" karya Parking Sun,
> diambil dari Freesound melalui repositori Koomet/angklung, berlisensi
> Creative Commons Attribution 3.0 (CC BY 3.0). Berkas diganti nama ke
> penamaan solfegio, disesuaikan nadanya ke tangga nada C mayor, dan
> diseragamkan kenyaringannya. Lisensi penuh: https://creativecommons.org/licenses/by/3.0/

Atribusi ini juga ditampilkan di footer aplikasi, bukan hanya di berkas ini,
supaya pengguna yang membuka aplikasi langsung bisa melihatnya.

## Catatan tentang model MediaPipe

Model `hand_landmarker.task` berasal dari Google MediaPipe dan berlisensi
Apache-2.0, bukan CC BY. Lisensi Apache-2.0 tidak mewajibkan atribusi di
tampilan aplikasi, tetapi tetap dicatat di README untuk kelengkapan.
