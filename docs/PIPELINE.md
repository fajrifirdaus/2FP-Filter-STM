# Pipeline AngklungGesture: Cara Kerja Aplikasi dari Awal sampai Akhir

Dokumen ini menjelaskan bagaimana aplikasi bekerja, langkah demi langkah. Ditulis supaya bisa dibaca oleh anggota kelompok yang belum pernah menyentuh kode, dan tetap berguna saat ditanya dosen waktu showcase.

Prinsip penulisannya satu: kalau ada istilah teknis, langsung dijelaskan artinya di tempat itu juga. Jadi tidak perlu menghafal kamus dulu.

Semua angka di sini diambil dari kode yang benar-benar dipakai, bukan perkiraan. Kalau nanti kode diubah, angka di dokumen ini juga harus diubah. Cara memeriksanya ada di bagian terakhir.

---

## 1. Bayangkan dulu angklung sungguhan

Supaya mudah membayangkan, mulai dari alat aslinya.

Angklung bambu dimainkan dengan cara digoyang. Tabungnya menghantam rangka, dan setiap hantaman menghasilkan satu bunyi. Mau nada apa, kita pegang angklung yang berbeda. Kalau berhenti menggoyang, bunyi berhenti.

Aplikasi ini meniru tiga hal itu:

| Di angklung asli | Di aplikasi |
|---|---|
| Memilih angklung mana yang dipegang | Jumlah jari yang diangkat menentukan nada |
| Menggoyang supaya berbunyi | Gerakan tangan ke kiri-kanan dideteksi sebagai ketukan |
| Berhenti menggoyang, bunyi berhenti | Tangan menggenggam berarti tidak ada bunyi |

Bedanya, di aplikasi tidak ada bambu. Yang ada kamera yang mengawasi tangan, lalu komputer yang memutuskan kapan harus berbunyi.

Ditambah dua hal yang tidak ada di angklung asli: suara penyanyi diberi gema, dan gambar diberi efek supaya terlihat seperti alat musik bambu yang menempel di tangan.

---

## 2. Kamus istilah singkat

Bagian ini boleh dilewati dulu, dan dibuka lagi kalau nanti ada kata yang terasa asing.

| Istilah | Artinya dalam bahasa sehari-hari |
|---|---|
| **frame** | Satu gambar diam. Video itu kumpulan frame yang diputar cepat, seperti buku gambar yang dibalik |
| **FPS** (frame per second) | Berapa gambar baru dibuat dalam satu detik. Makin besar, makin halus gerakannya |
| **landmark** | Titik patokan. Di sini: 21 titik di tangan, misalnya ujung jari atau pergelangan |
| **kanvas** | Papan gambar digital tempat semua efek dilukis sebelum ditampilkan |
| **buffer** | Wadah sementara. Data ditampung dulu di sini sebelum diolah |
| **amplop** (envelope) | Bentuk naik-turunnya suara. Bayangkan volume sebagai gunung: naik cepat, lalu menurun pelan |
| **parsial** | Gelombang tambahan di atas nada dasar. Inilah yang membuat bambu terdengar seperti bambu, bukan seperti bunyi bip komputer |
| **spektrum** | Daftar isi sebuah bunyi: nada rendah sampai tinggi beserta kekuatannya |
| **frekuensi** | Tinggi rendahnya bunyi. Angka lebih besar berarti bunyi lebih melengking |
| **Hz** (hertz) | Satuan frekuensi. 440 Hz berarti 440 getaran per detik |
| **semiton** | Jarak satu tuts piano. Dari Do ke Re itu dua semiton |
| **sen** (cent) | Seperatus semiton. Dipakai untuk mengukur kemelencengan nada. Selisih 10 sen biasanya belum terdengar |
| **pitch** | Nada, dalam arti tinggi rendahnya bunyi |
| **onset** | Titik mulai sebuah pukulan. Momen ketika suara tiba-tiba keras |
| **RMS** | Cara mengukur seberapa keras bunyi secara rata-rata, bukan cuma puncaknya |
| **gema** (reverb) | Suara yang memantul di ruangan, jadi terdengar seperti di aula |
| **tremolo** | Getaran cepat pada volume, membuat bunyi berdenyut seperti angklung digoyang |
| **limiter** | Pembatas puncak. Mencegah bunyi pecah saat terlalu banyak suara menumpuk |
| **latensi** | Jeda. Dari gerakan tangan sampai efek muncul di layar |
| **timestamp** | Cap waktu, penanda kapan sesuatu terjadi |
| **GPU** | Kartu grafis. Prosesor khusus untuk gambar, lebih cepat dari prosesor utama untuk urusan ini |

---

## 3. Gambaran besar

Alurnya seperti ini, dibaca dari kiri ke kanan:

```
  KAMERA            MEDIAPIPE           GESTUR            KEPUTUSAN
  1280x720          21 titik             jumlah jari        nada apa
  30 kali/detik     per tangan           + goyangan         + kapan bunyi
     |                  |                    |                  |
     v                  v                    v                  v
  gambar  ------->  titik tangan  ----->  angka  ----->  perintah
                                                          |
                        +---------------------------------+
                        |                 |               |
                        v                 v               v
                    SUARA             GAMBAR           ANGKA DI LAYAR
                    angklung          kanvas 720p      FPS, nada, ketukan
                    gema              titik tangan
                    pembatas          not balok
                        |                 |
                        v                 v
                    SPEAKER            LAYAR
                                          |
                                          v
                                     REKAMAN MP4
                                     video + suara
```

Mikrofon masuk dari samping, bukan dari depan. Fungsinya dua: memberi gema pada suara penyanyi, dan menggerakkan batang-batang visualizer di bawah layar. Mikrofon **tidak** dikirim ke speaker, dan alasannya dijelaskan di bagian 8.

Semua proses ini terjadi di laptop pengguna. Tidak ada gambar atau suara yang dikirim ke server mana pun.

---

## 4. Satu putaran kerja (satu frame)

Aplikasi bekerja dalam putaran yang berulang terus. Satu putaran disebut satu frame. Urutannya tidak boleh ditukar, karena setiap langkah memakai hasil langkah sebelumnya.

Kecepatan putarannya tidak tetap. Sebelum deteksi dibatasi, aplikasi berjalan sekitar 21 kali per detik. Sesudah deteksi dibatasi, naik menjadi sekitar 40 sampai 45 kali per detik. Alasannya dijelaskan di bagian 4b.

| Langkah | Yang dikerjakan | Berkas |
|---|---|---|
| 1 | Hitung sudah berapa lama sejak putaran sebelumnya | `app.js` |
| 2 | Periksa tiga syarat: ada gambar baru, tidak sedang sibuk, dan sudah lewat 83 milidetik sejak deteksi terakhir | `app.js` |
| 3 | Kalau ketiga syarat terpenuhi, jalankan MediaPipe untuk mencari tangan | `landmark.js` |
| 4 | Hitung jumlah jari, lalu tentukan nada | `config.js`, `gesture.js` |
| 5 | Periksa gerakan tangan, tentukan ada ketukan atau tidak | `config.js` |
| 6 | Kalau ada ketukan: bunyikan nada, munculkan not balok | `audio_fx.js`, `video_fx.js` |
| 7 | Ukur suara mikrofon | `audio_fx.js` |
| 8 | Gambar semua lapisan ke kanvas | `video_fx.js` |
| 9 | Perbarui angka FPS, jeda, dan label nada | `hud.js` |
| 10 | Minta putaran berikutnya | `app.js` |

### Kenapa langkah 2 penting

MediaPipe itu pekerjaan berat. Kalau dipanggil terus setiap putaran padahal gambar kamera belum berganti, tenaga komputer terbuang tanpa hasil baru.

Jadi aplikasi memeriksa dulu. Ada tiga syarat yang harus terpenuhi bersamaan:

1. Gambar kamera sudah berganti.
2. Deteksi sebelumnya sudah selesai (tidak sedang sibuk).
3. Sudah lewat 83 milidetik sejak deteksi terakhir selesai.

Kalau salah satu belum, langkah 3 dilewati dan hasil deteksi terakhir **dipakai ulang**.

### 4a. Kenapa hasil deteksi dipakai ulang, bukan dikosongkan

Ini keputusan yang kalau salah membuat aplikasi rusak.

Kalau setiap frame yang dilewati mengosongkan daftar tangan, maka tangan dianggap hilang 30 kali per detik padahal sebenarnya masih di depan kamera. Akibatnya angklung berkedip dan nadanya putus-putus.

Yang benar: posisi tangan memang tidak berubah dalam 83 milidetik itu, jadi memakai hasil terakhir adalah pilihan yang tepat, bukan sekadar jalan pintas.

### 4b. Kenapa deteksi dibatasi 83 milidetik

Ini perubahan yang paling besar pengaruhnya terhadap kelancaran, dan asalnya dari pengukuran, bukan dugaan.

Awalnya deteksi dijalankan pada setiap frame kamera baru, jadi sekitar 21 kali per detik. Hasil pengukuran waktu per tahap menunjukkan satu kali deteksi memakan **46 sampai 70 milidetik** di kartu grafis terpadu. Artinya seluruh aplikasi terkunci pada kecepatan itu.

Setelah dibatasi 83 milidetik (sekitar 12 kali per detik), frame di antara dua deteksi hanya perlu menggambar, yaitu sekitar 1 milidetik. Hasilnya:

| | Deteksi tiap frame | Deteksi dibatasi 83 ms |
|---|---|---|
| FPS layar | 21,1 | **41,6** |
| Panjang frame rata-rata | 47,5 ms | **12,3 ms** |
| Deteksi per detik | 21 | 12 |

Konsekuensinya harus disebut apa adanya: posisi tangan diperbarui 12 kali per detik, bukan 21. Saat tangan bergerak sangat cepat, angklung bisa terasa sedikit tertinggal. Kalau terasa mengganggu, angkanya bisa diturunkan menjadi 66 milidetik (15 kali per detik).

### 4c. Bagian mana yang sebenarnya berat

Ini hasil pengukuran waktu tiap tahap, 453 frame, sesudah deteksi dibatasi:

| Tahap | Rata-rata | p95 | Porsi |
|---|---|---|---|
| Deteksi tangan | 54 sampai 70 ms | 79 sampai 100 ms | sekitar 85% |
| Menggambar | 1,1 sampai 1,5 ms | 2,6 sampai 3,6 ms | sekitar 11% |
| Baca spektrum | 0,23 ms | 0,5 ms | 2,4% |
| HUD | 0,09 ms | 0,2 ms | 0,9% |
| Logika gestur | 0,03 ms | 0,1 ms | 0,3% |
| Bunyi dan partikel | 0,00 ms | 0,0 ms | 0,0% |

Kesimpulan yang perlu diingat: **deteksi tangan memakan hampir seluruh waktu**. Menggambar, visualizer, partikel, dan HUD kalau dipangkas sampai nol pun hanya menghemat sekitar 11%.

Alat pengukurnya ada di `js/profiler.js`, dan bisa dinyalakan lewat `CONFIG.debug.profile`. Bawaannya mati supaya tidak ada beban tambahan saat demo. Hasilnya bisa dibaca dengan `window.__dbg.profiler.laporan()`.

---

## 5. Tahap 1: Mengambil gambar dari kamera dan suara dari mikrofon

Berkas: `js/camera.js`

### Yang diminta ke browser

| Permintaan | Nilai | Kenapa begitu |
|---|---|---|
| Lebar gambar | 1280 piksel | cukup jelas untuk mengenali jari, tidak terlalu berat |
| Tinggi gambar | 720 piksel | mengikuti bentuk layar lebar |
| Kamera mana | kamera depan | karena pengguna menghadap layar |
| Kecepatan | 30 gambar per detik | kamera biasa memang segitu, aplikasi tidak menuntut lebih |
| Peredam gema | **dimatikan** | kalau hidup, suara nyanyi dipotong-potong |
| Peredam derau | **dimatikan** | kalau hidup, senandung bernada tinggi ikut hilang |
| Penguat otomatis | **dimatikan** | kalau hidup, kerasnya suara berubah sendiri, visualizer jadi bohong |

Tiga setelan terakhir sengaja dimatikan, dan ini sering ditanyakan. Penjelasannya begini: browser punya fitur pembersih suara yang dirancang untuk panggilan video. Fitur itu membuang apa pun yang dianggap gangguan, termasuk nada panjang dan suara tipis. Untuk aplikasi ini, justru nada panjang itulah bahannya. Jadi pembersihnya dimatikan.

### Kalau mikrofon tidak ada

Kalau perangkat tidak punya mikrofon, aplikasi mencoba lagi dengan kamera saja. Aplikasi tetap jalan, hanya tanpa fitur gema dan visualizer.

### Ukuran papan gambar

Kanvas tidak memakai ukuran kamera mentah. Ukurannya dibatasi:

```
lebar kanvas = yang lebih kecil antara 720 dan lebar kamera
tinggi kanvas = lebar kanvas x (tinggi kamera / lebar kamera)
```

Contohnya kamera 1280x720 menghasilkan kanvas 720x405. Kamera 640x480 tetap 640x480 karena sudah lebih kecil.

Kenapa dibatasi? Karena 720 lebih ringan 44% dibanding 960 dalam jumlah piksel yang harus dilukis dan dikemas jadi video, sementara mata hampir tidak bisa membedakan hasilnya di layar.

---

## 6. Tahap 2: Mencari titik-titik tangan

Berkas: `js/landmark.js`

Di sini MediaPipe bekerja. MediaPipe adalah pustaka buatan Google yang sudah dilatih untuk mengenali bentuk tangan, jadi kita tidak perlu melatih model sendiri.

### Setelan model

| Setelan | Nilai | Artinya |
|---|---|---|
| Berkas model | `hand_landmarker.task` | disimpan di folder `assets/`, tidak diunduh dari internet saat dipakai |
| Mode | VIDEO | mode untuk gambar bergerak, bukan foto tunggal |
| Jumlah tangan | 2 | paling banyak dua, kiri dan kanan |
| Pemroses | GPU | memakai kartu grafis kalau ada, lebih cepat |
| Ambang deteksi | 0,5 | harus seyakin 50% sebelum dianggap ada tangan |
| Ambang keberadaan | 0,5 | harus seyakin 50% tangan masih di frame |
| Ambang pelacakan | 0,5 | harus seyakin 50% titik yang dilacak masih benar |

Angka 0,5 itu pilihan tengah. Kalau dinaikkan, aplikasi jadi pelit dan sering kehilangan tangan. Kalau diturunkan, aplikasi jadi mudah percaya dan sering mengarang tangan yang tidak ada.

### Hasilnya apa

Untuk tiap tangan, keluar **21 titik**. Tiap titik punya dua angka: posisi mendatar dan posisi tegak, masing-masing bernilai 0 sampai 1. Angka 0,5 berarti di tengah layar. Cara penulisan seperti ini disebut koordinat ternormalisasi, gunanya supaya tidak bergantung pada besar kecilnya gambar.

Nomor titik yang dipakai aplikasi:

| Nomor | Bagian tangan | Dipakai untuk |
|---|---|---|
| 0 | pergelangan | menempelkan angklung, mengukur goyangan, mengukur besar tangan |
| 4, 8, 12, 16, 20 | ujung jempol sampai kelingking | menghitung jumlah jari |
| 3, 6, 10, 14, 18 | sendi kedua tiap jari | pembanding saat menghitung jari |
| 9 | pangkal jari tengah | mengukur lebar tangan |

### Dua jebakan yang sudah ditangani

Ini bagian yang kalau salah, aplikasi rusak dan bingung mencari sebabnya. Jadi sudah dibereskan dari awal.

**Jebakan pertama: cap waktu harus selalu naik.** Mode VIDEO menolak cap waktu yang mundur atau sama dengan sebelumnya. Satu pelanggaran saja membuat mesin di dalam MediaPipe error, dan tidak bisa pulih sendiri. Karena itu cap waktunya dipaksa selalu naik: dipakai nilai terbesar antara waktu sekarang dan waktu terakhir ditambah satu.

**Jebakan kedua: alamat berkas harus lengkap.** MediaPipe mengambil model dan mesinnya dengan cara menyisipkan berkas tambahan ke halaman. Kalau alamatnya relatif, aplikasi rusak begitu dipasang di dalam subfolder, misalnya saat diunggah ke GitHub Pages. Karena itu semua alamat dibentuk dari alamat halaman itu sendiri.

---

## 7. Tahap 3: Dari titik tangan jadi nada

Berkas: `js/config.js` (fungsi `countFingers` dan `pickNote`) serta `js/gesture.js`

### 7a. Menghitung jumlah jari

Caranya membandingkan dua jarak ke pergelangan:

```
jari dianggap terentang  kalau  jarak(ujung jari, pergelangan)
                          lebih besar dari  1,12 x jarak(sendi kedua, pergelangan)
```

Analoginya begini. Kalau jari diluruskan, ujungnya menjauh dari pergelangan. Kalau ditekuk, ujungnya justru mendekat. Jadi cukup dibandingkan: ujungnya lebih jauh atau lebih dekat daripada sendi tengahnya.

Kenapa tidak membandingkan posisi atas-bawah saja? Karena cara itu gagal begitu tangan dimiringkan. Orang yang memegang tangan miring akan kehilangan hitungan. Perbandingan jarak tetap bekerja untuk tangan tegak, miring, atau menghadap ke samping.

Angka 1,12 itu sedikit kelonggaran. Tanpa kelonggaran, jari yang hampir lurus bisa dihitung dua kali karena titiknya bergeser sedikit saja.

### 7b. Penstabil 180 milidetik

Jumlah jari yang terdeteksi **tidak langsung dipakai**. Nilai baru harus bertahan 180 milidetik dulu sebelum nada benar-benar berganti.

Kenapa perlu? Karena saat jari sedang menekuk, hitungan bisa berkedip: 2, lalu 1, lalu 2 lagi, hanya dalam beberapa frame. Kalau langsung dipakai, nada akan bergetar kacau padahal pengguna tidak berniat ganti nada.

Dengan penstabil, hanya perubahan yang bertahan yang dianggap sungguhan. 180 milidetik itu kira-kira sepersepuluh kedipan mata, cukup cepat untuk terasa responsif, cukup lambat untuk menyaring kedipan.

### 7c. Peta jari ke nada

| Tangan kiri | Nada | Tangan kanan | Nada |
|---|---|---|---|
| 1 jari | Do | 1 jari | Sol |
| 2 jari | Re | 2 jari | La |
| 3 jari | Mi | 3 jari | Si |
| 4 jari | Fa | 4 jari | Do' |
| 0 jari | tidak berbunyi | 0 jari | tidak berbunyi |
| 5 jari | tahan nada terakhir | 5 jari | tahan nada terakhir |

Dua aturan yang perlu dijelaskan karena sering ditanya:

**Kenapa 0 jari berarti diam?** Tangan menggenggam adalah isyarat alami untuk berhenti. Kalau digenggam tapi tetap berbunyi, terasa aneh.

**Kenapa 5 jari bukan diam, tapi tahan nada terakhir?** Karena lima jari paling sering muncul saat telapak terbuka lebar di antara dua ayunan. Itu bukan niat berhenti, itu cuma posisi tangan saat berbalik arah. Kalau dianggap diam, angklung akan mati di tengah permainan tanpa pengguna menghendakinya.

### 7d. Nada yang tersedia

Nada mengikuti rekaman angklung yang kita punya:

| Sebutan | Nada asli | Frekuensi |
|---|---|---|
| Do | C4 | 261,63 Hz |
| Re | D4 | 293,66 Hz |
| Mi | E4 | 329,63 Hz |
| Fa | F4 | 349,23 Hz |
| Sol | G4 | 392,00 Hz |
| La | A4 | 440,00 Hz |
| Si | B4 | 493,88 Hz |
| Do' | C5 | 523,25 Hz |

Ini tangga nada C mayor. Bukan pilihan selera, tapi mengikuti nada rekaman angklung yang kita punya: berkas sumbernya bernama c4 sampai c5.

Kalau dipaksa jadi tangga nada lain, semua berkas harus digeser jauh, dan suara bambunya berubah seperti karet. Dengan C mayor, pergeseran yang perlu dilakukan paling besar hanya 0,93 semiton, yaitu pada satu nada.

---

## 8. Tahap 4: Dari goyangan jadi ketukan

Berkas: `js/config.js`, kelas `ShakeDetector`

### Ide dasarnya

Angklung berbunyi saat tabungnya menghantam rangka. Menghantam artinya gerakan **berbalik arah**. Jadi yang dihitung bukan seberapa cepat tangan bergerak, melainkan berapa kali arahnya berubah.

Akibatnya satu ayunan bolak-balik menghasilkan **dua ketukan**. Ini justru sesuai angklung asli: tabung menghantam satu sisi, memantul, menghantam sisi lain.

### Langkahnya per frame

1. Catat posisi mendatar pergelangan.
2. Buang catatan yang lebih tua dari 420 milidetik, supaya yang dihitung hanya gerakan terkini.
3. Hitung kecepatan: selisih posisi dibagi selisih waktu.
4. Hitung besar ayunan: posisi terjauh dikurangi posisi terdekat, dalam jendela waktu itu.
5. Kalau arah gerak berbalik, **dan** ayunannya minimal 0,12 kali lebar tangan, **dan** sudah lewat 95 milidetik sejak ketukan terakhir, maka keluarkan satu ketukan.

Batas 95 milidetik itu gunanya mencegah satu gerakan kecil dihitung berkali-kali, yang kalau dibiarkan akan terdengar seperti desis, bukan seperti tabung dipukul.

### Kenapa ayunan diukur relatif terhadap lebar tangan

Lebar tangan dipakai sebagai patokan jarak orang ke kamera:

```
lebar tangan    = jarak titik pergelangan ke pangkal jari tengah
posisi relatif  = posisi tangan dibagi lebar tangan
```

Dengan pembagian ini, orang yang berdiri jauh dan orang yang berdiri dekat menghasilkan angka yang sebanding. Tanpa ini, orang yang mundur sedikit saja akan kehilangan semua ketukannya, dan itu membingungkan.

### Kenapa bunyi bisa tiba-tiba kecil

Ini kejadian nyata yang sudah diperbaiki, dan ceritanya perlu dicatat karena menjelaskan cara berpikirnya.

Setiap ketukan membawa nilai kekuatan antara 0,9 sampai 1,15 yang mengalikan volume. Versi pertama menghitung nilai itu dari **kecepatan antar frame**.

Masalahnya, kecepatan antar frame bergantung pada FPS. Pada 16 FPS, jarak antar frame lebar, jadi kecepatannya terlihat besar. Pada 30 FPS, jarak antar frame rapat, jadi kecepatannya terlihat kecil padahal tangannya bergerak sama cepat.

Hasil pengukuran: pada 30 FPS, 7 dari 11 ketukan jatuh ke batas bawah, sehingga bunyinya **12,7 dB lebih pelan**. Bagi telinga, itu perbedaan antara suara penuh dan suara kejauhan. Pengguna merasa menggoyang dengan tenaga sama, tapi bunyinya tiba-tiba mengecil.

Perbaikannya: nilai kekuatan sekarang dihitung dari **besar ayunan**, bukan kecepatan antar frame. Besar ayunan tidak peduli berapa FPS, karena ia mengukur jarak, bukan kecepatan.

Rumus yang dipakai sekarang:

```
kelebihan = besar ayunan dikurangi 0,12
skala     = kelebihan dibagi 1,2, dibatasi maksimal 1
kekuatan  = 0,9 ditambah (skala x 0,25)
```

Angka 1,2 itu bukan tebakan. Dari pengukuran, ayunan kecil menghasilkan sekitar 0,17 dan ayunan sangat lebar sekitar 3,0. Jadi 1,2 adalah titik di mana ayunan sudah dianggap kuat.

| Besar ayunan | Kekuatan | Volume dibanding normal |
|---|---|---|
| 0,17 (kecil) | 0,91 | 91% |
| 0,60 (sedang) | 1,00 | 100% |
| 1,32 ke atas (lebar) | 1,15 | 115% |

Rentang 91% sampai 115% itu sengaja sempit. Tujuannya bukan menghilangkan rasa, tapi mencegah satu ketukan tiba-tiba jauh lebih pelan dari yang lain.

---

## 9. Tahap 5: Membunyikan angklung

Berkas: `js/audio_fx.js`

### Bunyinya dari mana

Dari delapan rekaman angklung sungguhan, satu berkas untuk satu nada. Karena sudah satu berkas per nada, setiap berkas diputar pada kecepatan asli. Tidak ada pengubahan nada sama sekali.

Ini penting. Kalau satu berkas dipakai untuk banyak nada, berkasnya harus dipercepat atau diperlambat, dan suara bambu akan berubah seperti suara tupai. Dengan delapan berkas terpisah, masalah itu tidak ada.

| Nada | Berkas | Nama asli | Panjang |
|---|---|---|---|
| Do | `angklung_do.wav` | `c4.wav` | 0,70 detik |
| Re | `angklung_re.wav` | `d4.wav` | 1,28 detik |
| Mi | `angklung_mi.wav` | `e4.wav` | 0,89 detik |
| Fa | `angklung_fa.wav` | `f4.wav` | 1,00 detik |
| Sol | `angklung_sol.wav` | `g4.wav` | 0,72 detik |
| La | `angklung_la.wav` | `a4.wav` | 0,96 detik |
| Si | `angklung_si.wav` | `b4.wav` | 1,26 detik |
| Do' | `angklung_do2.wav` | `c5.wav` | 1,25 detik |

Total semuanya sekitar 700 KB, kecil untuk ukuran berkas suara.

Sumbernya rekaman angklung Bandung dari repositori Koomet/angklung, karya "Parking Sun" di Freesound, lisensi CC BY 3.0. Lisensi ini mewajibkan pencantuman nama pencipta, jadi atribusinya ditampilkan di footer aplikasi dan ada di berkas `assets/audio/ATRIBUSI-AUDIO.md`.

### Jalur suaranya

```
  ketukan --> berkas angklung --> atur naik-turun volume --> campur --> pembatas --> speaker
                                        |                                |
                                        +--> gema -----------------------+
                                                                         |
                                                                         +--> rekaman

  mikrofon --> atur volume --> ukur kekuatan (untuk visualizer)
                           --> gema (supaya terdengar seperti di aula)
                           --> rekaman (suara penyanyi asli)
                           --> TIDAK ke speaker

  (kata "gema" di sini maksudnya reverb, suara yang memantul seperti di ruangan besar)
```

Perhatikan mikrofon tidak punya panah ke speaker. Itu disengaja, dan alasannya ada di bawah.

### Setelan dan alasannya

| Setelan | Nilai | Kenapa |
|---|---|---|
| Volume keseluruhan | 0,85 | disisakan ruang supaya tidak pecah |
| Volume satu ketukan | 0,5 | dasar, nanti dikali nilai kekuatan |
| Porsi gema | 0,32 | 32% suara dikirim ke gema, 68% tetap kering |
| Panjang gema | 1,8 detik | terasa seperti ruang kelas, bukan seperti gua |
| Dengar suara sendiri | **mati** | kalau hidup, mikrofon menangkap suara speaker lalu diperkuat lagi, hasilnya lengkingan menyakitkan telinga |
| Volume mikrofon | 1,0 | dipakai apa adanya |

Setelan "dengar suara sendiri" dibuat mati secara bawaan. Kalau pengguna ingin mendengar suaranya sendiri, harus memakai headphone dan menyalakannya sendiri. Ini pilihan yang aman, bukan kelalaian.

### Bentuk suara tiap ketukan

Setiap ketukan diberi bentuk naik-turun seperti ini:

| Waktu | Yang terjadi pada volume |
|---|---|
| 0 milidetik | mulai dari senyap |
| 8 milidetik | naik cepat ke puncak |
| 20 milidetik | turun perlahan ke 80% |
| sampai 2,4 detik | terus menurun mengikuti isi rekaman |

Naik cepat lalu turun pelan itu penting. Itulah yang membuat bunyi terasa seperti "puk", bukan seperti suara yang muncul mendadak lalu hilang mendadak.

Ditambah **tremolo 9 Hz selama 0,45 detik** dengan kedalaman 18%. Tremolo artinya volume dibuat bergetar cepat, 9 kali per detik. Ini yang memberi kesan tabung bambu bergetar, bukan rekaman yang cuma diputar.

### Pembatas puncak

Ada limiter dengan ambang −8 dB dan rasio 12:1. Artinya kalau volume melewati batas itu, kelebihannya ditekan 12 kali lebih kuat. Gunanya mencegah suara pecah saat ketukan beruntun menumpuk.

Catatan jujur: limiter ini pernah saya uji dengan cara membandingkan rekaman bersuara dan tanpa limiter. Hasilnya limiter hanya menambah sekitar 3,3 dB, dan **bukan** penyebab bunyi mengecil yang dibahas di bagian 8. Yang menyebabkan itu nilai kekuatan, dan sudah diperbaiki.

---

## 10. Tahap 6: Menggambar efek

Berkas: `js/video_fx.js`

### Urutan lapisan

Kanvas dilukis berlapis, seperti menumpuk kertas transparan. Yang dilukis terakhir ada di paling atas.

| Lapisan | Isinya |
|---|---|
| 1 (paling bawah) | gambar kamera, dibalik kiri-kanan seperti bercermin |
| 2 | gradasi gelap di bagian bawah layar, supaya batang visualizer terbaca |
| 3 | 48 batang visualizer bambu |
| 4 | kerangka tangan, 21 titik per tangan |
| 5 | angklung bambu, per tangan |
| 6 | partikel not balok yang beterbangan |
| 7 (paling atas) | label nada di bawah angklung |

Kerangka tangan sengaja dilukis **sebelum** angklung. Kalau dibalik, angklung akan menutupi seluruh tangan dan titik sendinya tidak kelihatan lagi.

### 10a. Kerangka tangan

21 titik disambung jadi kerangka yang mirip tangan sungguhan:

| Bagian | Sambungan titik | Warna |
|---|---|---|
| Jempol | 0 ke 1, 1 ke 2, 2 ke 3, 3 ke 4 | oranye |
| Telunjuk | 0 ke 5, 5 ke 6, 6 ke 7, 7 ke 8 | biru |
| Jari tengah | 9 ke 10, 10 ke 11, 11 ke 12 | biru |
| Jari manis | 13 ke 14, 14 ke 15, 15 ke 16 | biru |
| Kelingking | 0 ke 17, 17 ke 18, 18 ke 19, 19 ke 20 | biru |
| Tulang telapak | 5 ke 9, 9 ke 13, 13 ke 17 | biru |

Titik pergelangan diberi warna hijau dan label angka 0, karena itu titik acuan untuk posisi dan goyangan. Ujung jari digambar lebih besar daripada sendi tengah, supaya tangan terlihat punya arah.

Fitur ini bisa dimatikan kalau nanti terasa terlalu ramai waktu rekaman. Caranya mengubah satu baris di `js/config.js`.

### 10b. Angklung bambu

Menempel di pergelangan. Besarnya mengikuti besar tangan di layar:

```
ukuran = besar tangan dikali 9, dibatasi antara 0,7 sampai 1,5
```

Jadi kalau tangan mendekat ke kamera, angklung ikut membesar. Kalau menjauh, ikut mengecil. Ini membuat efeknya terasa menempel, bukan tempelan.

Lima tabung per angklung. Jumlah tabung yang menyala menunjukkan nada aktif:

```
tabung menyala = (nomor nada dibagi 4, ambil sisanya) ditambah 1
```

Hasilnya: Do menyalakan 1 tabung, Re 2, Mi 3, Fa 4, lalu Sol kembali menyalakan 1, dan seterusnya. Jadi dua tangan bisa menampilkan pola yang berbeda.

Kemiringan angklung mengikuti arah goyangan, dibatasi sekitar 18 derajat supaya tidak jungkir. Saat dibunyikan, tabung yang menyala diberi cahaya yang berdenyut.

### 10c. Partikel not balok

Muncul dari ujung tabung setiap ada ketukan:

```
jumlah partikel = 5 ditambah (kekuatan dikali 8)
```

Jadi ketukan pelan memunculkan sekitar 5 not, ketukan kuat sekitar 14 not. Kecepatannya 90 sampai 260 piksel per detik, menyebar ke atas, melayang naik sedikit, lalu melambat karena gesekan udara.

Ada batas 420 partikel di memori. Kalau lewat, yang paling tua dibuang. Tanpa batas ini, menggoyang cepat selama satu menit akan menghabiskan memori dan aplikasi tersendat.

### 10d. Visualizer bambu

48 batang di bawah layar. Tingginya mengikuti spektrum mikrofon, yaitu daftar isi bunyi dari nada rendah ke tinggi:

```
nomor isi  = (nomor batang dibagi 48) dikali (setengah jumlah isi)
tinggi     = (nilai isi dibagi 255) dipangkatkan 0,75, lalu dikali 0,85
tinggi minimum = kekerasan suara dikali 0,55
tinggi akhir   = yang lebih besar antara keduanya
```

Tiga hal yang perlu dijelaskan:

**Kenapa hanya setengah isi spektrum?** Karena suara manusia ada di bagian rendah sampai tengah. Setengah sisanya hanya derau tinggi yang tidak menarik dilihat.

**Kenapa dipangkatkan 0,75?** Supaya suara pelan tetap kelihatan. Tanpa itu, orang yang bicara biasa akan menghasilkan batang yang hampir tidak bergerak.

**Kenapa ada tinggi minimum?** Supaya batangnya tetap bergerak sedikit walau suaranya sangat pelan, jadi tidak terlihat seperti aplikasi yang mati.

### 10e. Tema dan gradasi yang disimpan

Pada versi tampilan baru, warna panggung bisa diganti lewat tab Pengaturan. Ada
dua tema, `saung` dan `malam`.

Gradasi yang dipakai berulang tidak dibuat ulang setiap frame, melainkan disimpan
dan dipakai ulang lewat `ensureGradients()`. Kuncinya adalah nama tema ditambah
ukuran kanvas, jadi kalau ukuran berubah, gradasi dibuat ulang.

Perlu dicatat terus terang: ini **bukan** untuk mengejar FPS. Hasil ukur di
bagian 11b menunjukkan menggambar hanya sekitar 11% dari beban, dan yang
terberat tetap pelacakan tangan. Penyimpanan gradasi berguna supaya kode lebih
rapi dan warnanya konsisten, bukan sebagai optimasi besar.

### 10f. Panduan lagu

Berkas: `js/songs.js`

Panduan lagu menampilkan nada berikutnya yang harus dimainkan, beserta petunjuk
tangan dan jumlah jari. Panduan maju sendiri saat nada yang dimainkan cocok.

| Hal | Nilai |
|---|---|
| Jumlah lagu | 3 |
| Ibu Kita Kartini | 23 not, lagu nasional |
| Gundul-Gundul Pacul | 25 not, lagu daerah |
| Tes Tangga Nada | 16 not, latihan |
| Rentang nada | indeks 0 sampai 7, yaitu Do sampai Do' |

Semua lagu disusun supaya setiap nadanya berada tepat pada rentang 0 sampai 7,
tanpa nada sisipan. Dengan begitu lagu bisa dimainkan dengan peta 1 sampai 4
jari yang sama seperti mode bebas, tanpa aturan tambahan.

---

## 11. Tahap 7: Mengukur performa

Berkas: `js/hud.js`

### Angka FPS

FPS dihitung dari **satu detik terakhir**, bukan rata-rata sejak aplikasi dinyalakan:

```
FPS = (jumlah frame dikurangi 1) dibagi (waktu frame terakhir dikurangi waktu frame pertama)
```

Kenapa begitu? Supaya penurunan performa langsung kelihatan. Kalau dirata-ratakan dari awal, aplikasi yang tadinya lancar lalu melambat akan tetap terlihat "normal" karena rata-ratanya masih bagus.

Angka di layar diperbarui setiap 250 milidetik, bukan setiap frame, supaya tulisannya tidak berkedip dan tidak membuat mata lelah.

Ambang peringatan 15 FPS. Kalau di bawah itu, angkanya berubah warna sebagai isyarat.

### Soal jeda

Yang ditampilkan aplikasi adalah **jeda pemrosesan**, yaitu waktu dari frame masuk sampai gambar selesai dilukis. Nilainya sekitar 1 milidetik.

Ini **bukan** jeda dari gerakan tangan sampai mata melihat efeknya. Jeda itu tidak bisa diukur dari dalam halaman, karena browser tidak memberi tahu kapan kamera sebenarnya menangkap gambar.

Perbedaan ini perlu disebut waktu showcase. Kalau tidak disebut, angka 1 milidetik bisa disalahartikan sebagai "gerakan sampai efek cuma 1 milidetik", padahal itu tidak mungkin.

### Angka lain di layar

| Angka | Artinya |
|---|---|
| Ketukan | berapa ketukan sejak kamera dinyalakan |
| Nada kiri | jumlah jari dan nada tangan kiri, atau tulisan "bisu" / "tahan" |

---

## 11b. Eksperimen yang menentukan kecepatan

Bagian ini mencatat percobaan yang benar-benar dilakukan, termasuk yang gagal. Tujuannya supaya kalau ada yang bertanya "kenapa begitu, bukan begini", jawabannya sudah ada beserta angkanya.

### 11b-1. Apakah ukuran gambar untuk deteksi berpengaruh?

Dugaan pertama: kalau gambar yang dikirim ke MediaPipe diperkecil, deteksinya akan jauh lebih cepat, karena biaya model biasanya tumbuh mengikuti jumlah piksel.

Diuji delapan ukuran, dari 1280x720 sampai 320x180.

| Ukuran | Piksel | Porsi piksel | Waktu deteksi | Tangan terdeteksi |
|---|---|---|---|---|
| 1280x720 | 921.600 | 1,00 | 82,1 ms | 1,00 |
| 640x360 | 230.400 | 0,25 | 63,8 ms | 2,00 |
| 320x180 | 57.600 | 0,06 | 66,1 ms | 2,00 |

Dari 1280x720 ke 320x180, piksel berkurang **94%**, tetapi waktu hanya turun dari 82,1 ke 66,1 milidetik, yaitu **20%**. Kesimpulannya: sekitar 80% biaya deteksi adalah **biaya tetap**, tidak bergantung besar gambar. Itu ongkos menjalankan modelnya sendiri.

Dengan begitu, memperkecil gambar **bukan** jalan untuk menaikkan FPS secara besar. Dugaan pertama salah.

**Temuan sampingan yang lebih penting:** pada gambar uji yang sama, ukuran 1280x720 hanya menemukan **1 tangan**, sedangkan 640x360 dan 320x180 menemukan **2 tangan**. Jadi mengecilkan gambar justru tidak merugikan ketepatan pada kasus ini. Penyebab pastinya belum diperiksa, jadi jangan diklaim sebagai aturan umum.

### 11b-2. Dua kesalahan pengukuran yang ditemukan dan diperbaiki

Angka di atas bukan hasil percobaan pertama. Percobaan pertama memberi hasil yang tidak masuk akal, dan penyebabnya bukan modelnya, tapi cara mengukurnya.

**Kesalahan pertama.** Waktu deteksi terukur naik-turun tidak beraturan. Ukuran 320x180 kadang lebih lambat dari 512x288, dan selisih antara dua putaran mencapai 21 milidetik. Penyebabnya: MediaPipe bekerja di kartu grafis, dan perintah grafis itu masuk antrean dulu, baru dikerjakan belakangan. `performance.now()` mencatat waktu **memasukkan perintah ke antrean**, bukan waktu mengerjakannya.

**Perbaikannya.** Ukur dengan menunggu dua frame layar sebelum mencatat waktu, supaya antrean sempat selesai. Sesudah itu angkanya masuk akal dan "sisa waktu tunggu grafis" konsisten di sekitar 10 milidetik untuk semua ukuran.

**Kesalahan kedua.** Urutan pengujian mempengaruhi hasil, karena kartu grafis memanas lalu menurunkan kecepatan. **Perbaikannya:** urutan diacak dan setiap ukuran diukur dua kali.

Pelajaran yang bisa dipakai di laporan: mengukur pekerjaan kartu grafis dengan jam biasa bisa menipu. Harus ada jeda supaya antreannya selesai.

### 11b-3. Tiga cara menggambar tabung angklung, dan mana yang dipilih

Bagian gambar juga diuji, karena awalnya dikira penyebab lambat. Ternyata bukan, tapi perbandingannya tetap berguna.

| Cara | Waktu | Ciri |
|---|---|---|
| Tiga pita warna | 1,10 ms | paling ringan, tapi terlihat agak datar |
| Gradasi halus saja | 1,90 ms | berkilau, tapi ujung tabung kotak |
| **Gabungan (dipakai)** | **1,57 ms** | gradasi berkilau, ditambah ujung berongga dan ruas melengkung |

Cara gabungan dipilih karena **lebih ringan** daripada gradasi saja, sekaligus punya kilau yang diinginkan dan bentuk tabung yang terbaca sebagai bambu.

Satu hal yang perlu dicatat: gradasi membuat tabung terlihat halus, tetapi pada tabung selebar 17 piksel bedanya dengan tiga pita warna hampir tidak terlihat. Yang benar-benar membuat tabung terbaca sebagai bambu adalah **ujung elips berongga** dan **ruas melengkung**, bukan gradasinya.

### 11b-4. Percobaan yang gagal: menyiapkan gambar sekali lalu menempel

Ada dugaan bahwa membuat gradasi baru setiap frame itu mahal, jadi sebaiknya gambar angklung disiapkan sekali lalu hanya ditempel.

Hasilnya **kebalikannya**: menempel gambar jadi **17 kali lebih lambat** (35,29 ms dibanding 2,09 ms).

Setelah dibongkar satu per satu, penyebabnya jelas:

| Percobaan | Tambahan waktu |
|---|---|
| Bersihkan kanvas saja | 0,13 ms (dasar) |
| Tempel gambar 120x150 | +3,08 ms |
| Tempel gambar diperbesar | +3,36 ms |
| Tempel dua potong | +3,94 ms |
| **Sepuluh gradasi langsung** | **+0,19 ms** |

Jadi menempel gambar itu sendiri sudah jauh lebih mahal daripada menggambar sepuluh bentuk bergradasi. Pelajaran: pada kanvas 2D, menggambar bentuk sederhana lebih murah daripada `drawImage`, apalagi kalau gambarnya diperbesar.

Percobaan ini dibuang, tapi dicatat di sini supaya tidak ada yang mengulanginya.

## 12. Tahap 8: Merekam hasil

Berkas: `js/recorder.js`

### Yang direkam

Yang masuk ke berkas rekaman **bukan** gambar kamera mentah. Yang direkam adalah kanvas yang sudah berisi semua efek.

Caranya memakai `captureStream`, yaitu fitur browser untuk mengambil isi kanvas sebagai aliran video. Jadi kalau di layar angklungnya berwarna keemasan, di rekaman juga keemasan.

Ke aliran gambar itu ditempel aliran suara hasil campuran, isinya bunyi angklung ditambah gema. Kalau mikrofon menyala, suara penyanyi juga ikut.

Hasilnya satu berkas berisi gambar dan suara yang sinkron, karena keduanya diambil dari sumber waktu yang sama.

### Pengguna memilih format sendiri

Sebelum menekan Rekam, ada pilihan di atas tombol:

```
Format rekaman:  ( ) MP4   ( ) WebM     H.264 + AAC, bisa diputar di HP dan WhatsApp.
```

| Pilihan | Isi berkas | Kapan dipakai |
|---|---|---|
| MP4 | H.264 untuk gambar, AAC untuk suara | pilihan bawaan, paling mudah diputar di HP, WhatsApp, dan editor video |
| WebM | VP9 untuk gambar, Opus untuk suara | berkas lebih kecil, cocok untuk web |

Hal-hal yang perlu dijelaskan soal pilihan ini:

1. **Keterangan berubah mengikuti pilihan.** Kalau MP4 dipilih, keterangannya menyebut H.264 + AAC. Kalau WebM, keterangannya menyebut VP9 + Opus dan "berkas lebih kecil".
2. **Pilihan yang tidak didukung browser otomatis nonaktif.** Jadi pengguna tidak bisa memilih format yang nanti gagal.
3. **Pilihan dikunci selama merekam.** Alasannya: format sudah ditetapkan saat rekaman dimulai. Kalau pilihan masih bisa diubah di tengah rekaman, layar akan menampilkan format yang berbeda dari isi berkas sebenarnya, dan itu menipu. Selama terkunci, tampilannya dipudarkan, bergaris putus-putus, dan ada tulisan "terkunci selama merekam".
4. **Kalau di Firefox, pilihan MP4 otomatis nonaktif**, karena Firefox belum bisa merekam MP4. Aplikasi tetap jalan dengan WebM.

### Tombol Rekam berubah menjadi Simpan

Tombol yang sama dipakai untuk dua hal berbeda, jadi tulisannya ikut berubah:

| Keadaan | Tulisan | Warna |
|---|---|---|
| Belum merekam | Rekam | biasa |
| Sedang merekam | **Simpan** | merah |
| Setelah disimpan | Rekam | biasa |

Alasannya sederhana: klik kedua itu memang **menyimpan** berkas, bukan memulai rekaman baru. Kalau tulisannya tetap "Rekam", pengguna bisa mengira sedang merekam dua kali, atau bingung bagaimana cara menyimpan hasilnya.

### Urutan format yang dicoba

Sesudah pengguna memilih MP4 atau WebM, aplikasi masih mencoba beberapa kandidat di dalam kelompok itu, karena tidak semua browser mendukung semuanya.

| Kelompok | Urutan percobaan |
|---|---|
| MP4 | H.264 + AAC (profil ketat), H.264 + AAC (longgar), MP4 biasa |
| WebM | VP9 + Opus, VP8 + Opus, WebM biasa |

Kalau kelompok yang dipilih sama sekali tidak didukung, aplikasi memakai kelompok lain supaya pengguna tetap mendapat rekaman, bukan kegagalan.

Satu catatan yang perlu diingat: "MP4 biasa" tanpa daftar kodek ditaruh paling akhir dalam kelompoknya. Alasannya, kalau diminta begitu, Chrome akan mengisinya dengan Opus, bukan AAC. Berkasnya bernama `.mp4` tapi isinya tidak sesuai, dan sebagian pemutar menolaknya.

Ekstensi berkas mengikuti format yang **benar-benar** dipakai, bukan format yang diminta. Jadi tidak akan pernah ada berkas bernama `.mp4` yang isinya sebenarnya WebM.

### Kenapa 20 gambar per detik, bukan 30

Karena efeknya sendiri berjalan sekitar 15 sampai 22 FPS. Memaksa rekaman 30 hanya akan menduplikasi gambar yang sama, sambil menambah beban kerja mengemas video.

Angka ini hanya memengaruhi berkas rekaman. Kelancaran tampilan di layar tidak terpengaruh.

### Pemeriksaan jalur suara

Ada satu kondisi yang bisa membuat rekaman rusak total: ketika mesin audio browser berstatus "ditahan" atau suspended.

Saat itu terjadi, aliran suara tidak pernah mengirim data. Yang lebih merepotkan, perekam ikut berhenti mengirim data gambar. Hasilnya berkas kosong 0 byte, dan pengguna tidak tahu kenapa.

Percobaan pertama memakai cara menunggu beberapa detik lalu memeriksa. Cara ini gagal, karena hasil pengukuran menunjukkan:

| Kondisi | Data pertama tiba setelah |
|---|---|
| MP4 tanpa MediaPipe | 1.250 milidetik |
| MP4 dengan MediaPipe berjalan | 4.704 milidetik |
| WebM tanpa MediaPipe | 256 milidetik |

Lihat bedanya: hampir 5 detik untuk MP4 saat MediaPipe ikut bekerja. Tidak ada angka tunggu yang aman. Kalau terlalu pendek, jalur suara yang sehat ikut dibuang. Kalau terlalu panjang, rekaman pendek kehilangan suara.

Cara yang sekarang dipakai lebih langsung: **periksa status mesin audionya**. Kalau memang sedang ditahan, jalur suara dilepas dan rekaman tetap jalan tanpa suara, lalu aplikasi memberi tahu alasannya. Kalau mesin audio sehat, jalur suara dipertahankan walau datanya datang agak lambat.

---

## 13. Proses membuat delapan berkas nada

Bagian ini menjelaskan pekerjaan yang sudah selesai di awal. Prosesnya **tidak** berjalan saat aplikasi dipakai, jadi tidak memengaruhi performa.

### 13a. Masalah yang muncul

Sumber bunyi yang dipakai sekarang adalah rekaman angklung Bandung dari repositori Koomet/angklung, satu berkas untuk satu nada (c4 sampai c5). Sebelumnya sempat dipakai rekaman dari Pixabay, tapi diganti karena dua alasan: sumber baru ini benar-benar angklung, dan lisensinya jelas.

Meski begitu, tetap ada tiga hal yang harus diperiksa, dan tidak satu pun terlihat dari nama berkasnya.

**Hal pertama: nada dasarnya justru yang paling lemah.** Ini yang paling menjebak. Pada angklung bambu, gelombang tambahan di atas nada dasar (parsial) bisa jauh lebih kuat daripada nada dasarnya. Contohnya berkas c4.wav: puncak terkuatnya ada di 1.046 Hz, yaitu empat kali nada dasarnya yang hanya 262 Hz. Kalau pengukuran langsung mengambil puncak terkuat, hasilnya meleset dua oktaf.

Saya sendiri sempat terjebak di sini. Pengukuran pertama saya menyimpulkan berkas do.wav bernada C6, karena saya membaca parsialnya, bukan nada dasarnya. Setelah diperiksa dengan cara yang melipat puncak ke register labelnya, barulah cocok: do.wav memang C4.

**Hal kedua: beberapa berkas tidak persis di nadanya.** Setelah diukur, a4.wav menyimpang sekitar 93 sen dari A4, hampir satu semiton penuh. d4.wav sekitar 22 sen, g4.wav sekitar 18 sen. Kalau dibiarkan, tangga nada akan terdengar sumbang saat dimainkan berurutan.

**Hal ketiga: nama berkas memakai penamaan not, bukan solfegio.** Sumbernya bernama c4, d4, e4, sedangkan aplikasi memakai do, re, mi. Pemetaannya harus dilakukan dengan hati-hati supaya tidak tertukar.

### 13b. Langkah pengolahannya

| Langkah | Berkas skrip | Yang dikerjakan |
|---|---|---|
| 1 | `ffmpeg` | ubah semua mp3 jadi satu format seragam: mono, 44,1 kHz, 16 bit |
| 2 | `ukur_angklung_koomet.py` | ukur tinggi nada tiap berkas |
| 3 | `cek_spektrum_koomet.py` | periksa dengan cara kedua, puncak spektrum, sebagai pembanding |
| 4 | `periksa_struktur_koomet.py` | lihat bentuk amplop, pastikan satu pukulan atau banyak |
| 5 | `siapkan_nada_koomet.py` | ukur nada dasar, sesuaikan dengan nada target, normalkan kenyaringan |
| 6 | `cek_spektrum.py` | periksa ulang dengan cara berbeda sebagai pembanding |
| 7 | `test/browsertest.html` | uji di browser: putar tiap nada, bandingkan dengan acuan |

### 13c. Cara mengukur tinggi nada

Metodenya bernama autokorelasi. Maksudnya sederhana: mencari pola pengulangan pada gelombang bunyi.

Analogi: kalau kita melihat pola pagar yang berulang, kita bisa menebak jarak antar tiang. Bunyi juga begitu, ada pola yang berulang. Jarak pengulangan itulah yang menentukan tinggi nada.

Kenapa tidak memakai cara yang lebih sederhana, yaitu mencari puncak spektrum? Karena pada bambu, puncak terkuat sering bukan nada dasarnya, melainkan gelombang tambahan di atasnya. Kalau langsung percaya puncak terkuat, nada yang terukur bisa dua kali lebih tinggi dari seharusnya.

Autokorelasi juga tidak sendiri. Ia punya kelemahan: bisa terkunci pada nilai sepertiga atau setengah dari nada yang benar. Contoh nyata, satu berkas terukur 352,9 Hz padahal 352,9 dikali 3 sekitar 1.058 Hz, yaitu C6, nada yang sama dengan berkas lain.

Perbaikannya dengan cara kedua sebagai pembanding. Setiap tebakan nada diperiksa: apakah gelombang pada 1 kali, 2 kali, 3 kali nada itu benar-benar ada? Nada yang benar akan punya energi di semua kelipatan. Nada yang salah hanya kena sebagian. Yang skornya paling tinggi menang.

### 13d. Soal oktaf

Pengukuran nada **tidak bisa** membedakan D5 dan D6. Keduanya berulang dengan pola yang sama, hanya kerapatannya berbeda, dan pola itu bisa tertukar.

Karena itu, setiap berkas sudah ditugaskan satu posisi nada, lalu oktafnya dipilih yang paling dekat dengan target. Keputusan ini dilaporkan terbuka di berkas `test/siapkan_nada_koomet.json` pada kolom `pembagi`, jadi siapa pun bisa memeriksa dan menyanggahnya. Kolom itu menunjukkan puncak terkuat dibagi berapa untuk mendapatkan nada dasar.

### 13e. Apakah berkasnya satu pukulan atau banyak

Berkas Koomet ternyata sudah satu pukulan per berkas, panjang 0,70 sampai 1,28 detik. Tidak perlu dipotong.

Tapi ini tidak langsung terlihat, karena deteksi pukulan otomatis sempat melaporkan 3 sampai 8 pukulan per berkas. Setelah diperiksa bentuk amplopnya, ternyata itu **denyut alami angklung**, bukan pukulan berulang. Angklung bambu memang bergetar naik-turun setelah dipukul, dan getaran itu membuat tingkat kekerasan naik-turun berkali-kali dalam satu pukulan.

Pelajaran dari sini: hitungan otomatis jangan dipercaya sebelum bentuk aslinya dilihat. Karena itu ada skrip `periksa_struktur_koomet.py` yang mencetak bentuk amplop sebagai grafik sederhana, supaya bisa dilihat langsung dengan mata.

### 13f. Cara menggeser nada

Kalau nada rekaman tidak persis sama dengan target, nadanya digeser sedikit. Caranya memakai teknik yang mirip memutar pita kaset lebih cepat: laju bacanya diubah, lalu laju berkasnya dikembalikan.

```
ffmpeg -af asetrate=44100 x rasio, aresample=44100
```

Kelebihannya sederhana dan tidak menimbulkan suara aneh. Kekurangannya, panjang berkas ikut berubah sedikit. Untuk pergeseran di bawah satu semiton, perubahannya tidak terdengar.

Pergeseran terbesar yang dipakai cuma 0,85 semiton, yaitu pada nada Si. Semua nada lain digeser kurang dari 0,25 semiton.

### 13g. Hasil akhirnya

| Nada | Nama asli | Dasar terukur | Puncak terkuat | Target | Geser nada |
|---|---|---|---|---|---|
| Do | C4 | 261,6 Hz | 1.046,4 Hz (4x) | 261,63 Hz | 0,00 semiton |
| Re | D4 | 297,4 Hz | 594,9 Hz (2x) | 293,66 Hz | −0,22 semiton |
| Mi | E4 | 329,7 Hz | 1.318,9 Hz (4x) | 329,63 Hz | −0,01 semiton |
| Fa | F4 | 349,6 Hz | 1.398,3 Hz (4x) | 349,23 Hz | −0,02 semiton |
| Sol | G4 | 396,0 Hz | 792,0 Hz (2x) | 392,00 Hz | −0,18 semiton |
| La | A4 | 464,3 Hz | 928,6 Hz (2x) | 440,00 Hz | −0,93 semiton |
| Si | B4 | 498,0 Hz | 995,9 Hz (2x) | 493,88 Hz | −0,14 semiton |
| Do' | C5 | 524,5 Hz | 1.049,1 Hz (2x) | 523,25 Hz | −0,04 semiton |

Kolom "puncak terkuat" itu penting untuk dipahami. Perhatikan bahwa untuk Do, puncak terkuat ada di empat kali nada dasarnya. Itu bukan kesalahan, itu memang sifat bunyi bambu. Yang menyelamatkan pengukuran adalah baris terakhir: nada dasarnya dipilih dengan cara melipat puncak ke register labelnya, bukan dengan mengambil yang paling keras.

Setelah disesuaikan, selisih akhir semua nada **paling besar 1,0 sen**. Itu jauh di bawah batas yang bisa didengar. Pergeseran nada terbesar 0,93 semiton pada nada La, semuanya di bawah satu semiton sehingga warna bambunya tidak berubah.

---

## 14. Semua setelan dalam satu tempat

Bagian ini untuk yang ingin mengubah sesuatu tanpa membaca seluruh dokumen.

### Kamera dan suara masuk

| Setelan | Nilai |
|---|---|
| Lebar gambar kamera | 1280 piksel |
| Tinggi gambar kamera | 720 piksel |
| Kecepatan kamera | 30 gambar per detik |
| Peredam gema | mati |
| Peredam derau | mati |
| Penguat otomatis | mati |

### Pengenalan tangan

| Setelan | Nilai |
|---|---|
| Berkas model | `hand_landmarker.task`, disimpan lokal |
| Mode | VIDEO |
| Jumlah tangan | 2 |
| Pemroses | GPU |
| Semua ambang keyakinan | 0,5 |

### Gestur

| Setelan | Nilai |
|---|---|
| Lama jumlah jari harus stabil | 180 milidetik |
| Ambang jari dianggap terentang | 1,12 kali jarak sendi kedua |
| Jendela riwayat goyangan | 420 milidetik |
| Ayunan minimum | 0,12 kali lebar tangan |
| Jarak antar ketukan | 95 milidetik |
| Rentang kekuatan ketukan | 0,9 sampai 1,15 |
| Ayunan dianggap kuat | 1,2 kali lebar tangan |

### Gambar

| Setelan | Nilai |
|---|---|
| Lebar kanvas | 720 piksel |
| Tabung per angklung | 5 |
| Batang visualizer | 48 |
| Tampilkan kerangka tangan | ya |
| Gambar dicerminkan | ya |
| Batas jumlah partikel | 420 |
| Getaran cahaya | 9 kali per detik |

### Suara

| Setelan | Nilai |
|---|---|
| Volume keseluruhan | 0,85 |
| Volume satu ketukan | 0,5 |
| Porsi gema | 0,32 |
| Panjang gema | 1,8 detik |
| Dengar suara sendiri | mati |
| Volume mikrofon | 1,0 |
| Ambang pembatas puncak | −8 dB |
| Rasio pembatas puncak | 12:1 |
| Ukuran analisis suara | 2048 sampel |
| Kehalusan analisis suara | 0,75 |

### Rekaman

| Setelan | Nilai |
|---|---|
| Pilihan format | MP4 (bawaan) atau WebM, dipilih pengguna |
| Format MP4 | H.264 untuk gambar, AAC untuk suara |
| Format WebM | VP9 untuk gambar, Opus untuk suara |
| Gambar per detik | 20 |
| Bitrate | 4 Mbps |

### Deteksi tangan

| Setelan | Nilai |
|---|---|
| Jarak minimum antar deteksi | 83 milidetik (sekitar 12 kali per detik) |
| Hasil saat deteksi dilewati | dipakai ulang yang terakhir |
| Pengukur waktu per tahap | mati secara bawaan (`CONFIG.debug.profile`) |

---

## 15. Hal-hal yang perlu disebut waktu showcase

Bagian ini ditulis supaya penjelasan kita tidak melebih-lebihkan. Kalau dosen bertanya soal kelemahan, jawabannya sudah ada di sini.

1. **Bunyinya rekaman orang lain, bukan rekaman sendiri.** Delapan berkas angklung Bandung karya "Parking Sun" dari repositori Koomet/angklung, lisensi CC BY 3.0. Lisensi ini mewajibkan pencantuman nama pencipta, jadi atribusinya ada di footer aplikasi dan di `assets/audio/ATRIBUSI-AUDIO.md`.
2. **Nada dasar angklung lemah, parsialnya kuat.** Pengukuran nada bisa meleset dua oktaf kalau langsung mengambil puncak terkuat. Aplikasi mengatasinya dengan melipat puncak ke register label, tapi ini tetap perlu disebut karena pernah membuat pengukuran pertama saya salah baca.
3. **Tiga berkas harus digeser nadanya.** a4.wav menyimpang 93 sen dari A4, d4.wav 22 sen, g4.wav 18 sen. Pergeseran terbesar 0,93 semiton, jadi warna bambunya masih terjaga.
4. **Masih ada selisih nada**, tapi kecil: paling besar 1,0 sen setelah penyesuaian. Ini sudah di bawah ambang yang bisa didengar.
5. **Tangga nada terbatas pada C mayor.** Untuk tangga nada lain, berkasnya harus digeser jauh dan suara bambunya akan rusak.
6. **Hanya dua tangan, tanpa wajah dan pose.** MediaPipe HandLandmarker hanya menyediakan tangan, tidak menyediakan keduanya.
7. **Jeda yang ditampilkan hanya jeda pemrosesan**, bukan jeda dari gerakan sampai mata melihat.
8. **Mikrofon tidak dikirim ke speaker.** Pengguna tidak mendengar suaranya sendiri kecuali memakai headphone. Ini disengaja supaya tidak lengkingan.
8b. **Posisi tangan diperbarui 12 kali per detik, bukan 21.** Itu akibat langsung dari pembatasan deteksi yang menaikkan FPS dari 21 ke 41. Saat tangan bergerak sangat cepat, angklung bisa terasa sedikit tertinggal. Ini kompromi yang dipilih sadar, bukan kelalaian.
8c. **Memperkecil gambar untuk deteksi tidak banyak menolong.** Diukur: piksel berkurang 94% tetapi waktu deteksi hanya turun 20%, karena 80% biayanya tetap. Jadi jangan menjanjikan FPS tinggi hanya dengan menurunkan resolusi.
8d. **FPS 41 sampai 45 hanya terukur di laptop uji** dengan kartu grafis terpadu Intel Iris Xe. Laptop lain bisa lebih cepat atau lebih lambat. Angka di laporan harus hasil ukur di perangkat yang dipakai demo.
8e. **Format MP4 tidak tersedia di Firefox.** Pilihannya otomatis nonaktif, dan aplikasi memakai WebM.
9. **Angka FPS di laporan harus dari laptop asli**, bukan dari lingkungan uji tanpa kamera.
10. **Lisensi CC BY 3.0 mewajibkan atribusi.** Nama pencipta, judul sampel, dan alamat sumber wajib dicantumkan. Berkas asli yang belum diubah disimpan di `assets/audio/_mentah/` untuk bisa diproses ulang, dan statusnya tetap milik penciptanya.

---

## 16. Versi satu menit, siap diucapkan

> Kamera menangkap tangan tiga puluh kali per detik. MediaPipe menemukan dua puluh satu titik di tiap tangan, maksimal dua tangan. Jumlah jari menentukan nada: tangan kiri mengatur Do sampai Fa, tangan kanan mengatur Sol sampai Do'. Ada penstabil seratus delapan puluh milidetik supaya nada tidak berkedip saat jari sedang menekuk.
>
> Goyangan tangan dideteksi dari pembalikan arah gerak dalam jendela empat ratus dua puluh milidetik, dengan ayunan minimum nol koma dua belas kali lebar tangan. Satu ayunan bolak-balik menghasilkan dua ketukan, sama seperti angklung asli yang tabungnya menghantam dua sisi. Kerasnya ketukan dihitung dari besar ayunan, bukan dari kecepatan antar frame, karena kecepatan antar frame berubah kalau FPS berubah.
>
> Bunyinya memakai delapan rekaman angklung Bandung berlisensi CC BY 3.0, satu berkas untuk satu nada, dalam tangga nada C mayor. Ada gema panggung sebesar tiga puluh dua persen dan pembatas puncak supaya tidak pecah.
>
> Gambarnya terdiri dari tujuh lapisan: kamera, gradasi gelap, batang visualizer, kerangka tangan, angklung bambu, not balok yang beterbangan, dan label nada. Mikrofon menggerakkan visualizer dan memberi gema, tapi tidak dikirim ke speaker supaya tidak terjadi lengkingan.
>
> Deteksi tangan dijalankan dua belas kali per detik, bukan setiap frame, karena satu kali deteksi memakan lima puluh sampai tujuh puluh milidetik. Frame di antaranya hanya menggambar, sehingga tampilan berjalan sekitar empat puluh kali per detik. Ini hasil pengukuran, sebelum dibatasi hanya dua puluh satu.
>
> Jeda pemrosesan sekitar satu milidetik. Sebelum merekam, pengguna memilih format MP4 atau WebM. Tombol Rekam berubah menjadi Simpan saat sedang merekam, dan pilihan format dikunci selama itu supaya tidak ada tampilan yang menipu. Rekaman diambil dari kanvas yang sudah berisi semua efek pada dua puluh gambar per detik, jadi hasilnya persis seperti yang terlihat di layar.

---

## 17. Cara memeriksa sendiri bahwa semua ini benar

Kalau ada angka di dokumen ini yang terasa meragukan, jangan percaya begitu saja. Semuanya bisa diuji ulang.

| Uji | Cara menjalankan | Yang dibuktikan |
|---|---|---|
| Fungsi dasar | `node scripts/selftest.mjs` | hitung jari, peta nada, deteksi goyangan |
| Delapan nada | `test/browsertest.html` | semua berkas termuat, nadanya sesuai acuan |
| Jalur gestur | `test/gesturetest.html` | jari jadi nada, goyangan jadi ketukan |
| Rekaman | `test/recordtest.html` | kanvas dan suara jadi satu berkas |
| Kerasnya bunyi | `test/strengthtest.html` | kekuatan tidak berubah karena FPS |
| Besar ayunan | `test/amptest.html` | angka ayunan nyata dalam satuan kode |
| Keterlambatan data | `test/chunkdelay.html` | kapan data pertama tiba, MP4 dibanding WebM |
| Panjang rekaman | `test/durationtest.html` | panjang rekaman sama dengan waktu sebenarnya |
| Ukuran deteksi | `test/bench_deteksi3.html` | waktu deteksi per ukuran gambar, diukur dengan jeda grafis |
| Beban per tahap | `js/profiler.js` lewat `window.__dbg.profiler.laporan()` | porsi waktu tiap tahap |
| Cara gambar tabung | `test/banding_versi.html` | tiga versi gambar angklung, waktu dan jumlah warna |
| Beban tiap operasi kanvas | `test/diagnosa_berat.html` | mana operasi gambar yang sebenarnya mahal |
| Ukur nada sumber | `py -3 test/ukur_angklung_koomet.py "folder"` | tinggi nada tiap berkas asli |
| Bentuk amplop | `py -3 test/periksa_struktur_koomet.py "folder" do.wav` | satu pukulan atau banyak |
| Siapkan 8 nada | `py -3 test/siapkan_nada_koomet.py` | menyusun dan menyesuaikan dari berkas sumber |
| Puncak spektrum | `py -3 test/cek_spektrum_koomet.py "folder"` | nada dasar dibanding puncak terkuat |

Beberapa halaman uji butuh server lokal dan satu skrip tambahan:

```
jalankan-lokal.bat                  untuk menyalakan server
py -3 test/ingest_server.py 8018    penerima berkas untuk diperiksa ffprobe
```

Hasil pemeriksaan masuk ke folder `test/out/`.
