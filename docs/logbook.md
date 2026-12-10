# Logbook Pengerjaan

## Informasi Proyek

- **Nama Proyek:** AngklungGesture — Instrumen Angklung Interaktif Berbasis Gestur Tangan dan Suara
- **Mata Kuliah:** IF25-40305 Sistem Teknologi Multimedia
- **Repository:** https://github.com/fajrifirdaus/2FP-Filter-STM.git

### Anggota Kelompok

| Nama | NIM | Tanggung Jawab |
|---|---|---|
| Muhammad Fadhilah Akbar | 123140003 | Input: kamera, Hand Tracking, dan pemetaan nada |
| Muhammad Fajri Firdaus | 123140050 | Processing: pengolahan gestur, pemilihan nada, dan suara angklung |
| Muhammad Piela Nugraha | 123140200 | Output: efek visual, recording, dan pengukuran performa |

---

## Minggu 1 (P12)

**Periode:** 19–25 November 2026  
**Fokus:** Riset awal dan penentuan teknologi.

### Aktivitas
1. Mencari referensi proyek angklung virtual yang sudah pernah dibuat.
2. Membandingkan sumber audio angklung yang dapat digunakan.
3. Mempelajari beberapa pilihan library Hand Tracking.
4. Menentukan konsep pemetaan jari tangan ke nada angklung.
5. Menentukan teknologi yang sesuai untuk pengembangan filter.

### Hasil Pengerjaan
1. Membuat tiga dokumen riset, yaitu:
   - `docs/riset-referensi.md`
   - `docs/riset-audio.md`
   - `docs/riset-desain.md`
2. Mengumpulkan dua kandidat sumber audio, yaitu 14 file MP3 dari Pixabay dan 8 file WAV dari Koomet.
3. Memilih MediaPipe sebagai library Hand Tracking karena dapat berjalan di browser dan menyediakan 21 titik landmark tangan.
4. Menentukan bahwa seluruh proses dilakukan langsung di browser tanpa mengirim gambar kamera ke server.
5. Memutuskan menggunakan JavaScript biasa tanpa Build Tools.

### Kendala
Terdapat ketidaksesuaian antara nama file audio Pixabay dan nada sebenarnya. Salah satu file bernama `c-5-87` ternyata bukan nada C dan memiliki frekuensi sekitar 352 Hz.

### Keputusan
Menggunakan MediaPipe dengan model yang disimpan secara lokal. Proses kamera dan Hand Tracking dilakukan di browser.

---

## Minggu 2 (P13)

**Periode:** 26 November–2 Desember 2026  
**Fokus:** Pemilihan audio dan persiapan struktur proyek.

### Aktivitas
1. Memilih sumber audio angklung yang akan digunakan.
2. Mengunduh dan menyimpan model MediaPipe secara lokal.
3. Menyusun struktur folder proyek.
4. Mengukur frekuensi setiap file audio untuk memastikan kesesuaian nada.
5. Menentukan pemetaan jari tangan terhadap nada angklung.

### Hasil Pengerjaan
1. Memilih 8 file audio dari Koomet beserta lisensinya.
2. Menyimpan model Hand Tracking secara lokal agar filter tidak bergantung pada pengunduhan model saat dijalankan.
3. Menentukan tangga nada C Mayor dengan rentang C4 sampai C5.
4. Membuat dokumentasi pengukuran nada pada `docs/riset-nada.md`.
5. Menentukan aturan pemetaan gestur:
   - 0 jari: suara mute.
   - 1–4 jari: memilih nada sesuai jumlah jari.
   - 5 jari: mempertahankan nada terakhir.
   - Satu tangan: mengontrol 4 nada.
   - Dua tangan: mengontrol 8 nada.

### Kendala
Hasil pengukuran frekuensi awal menunjukkan nada satu oktaf lebih tinggi dari seharusnya. Hal ini terjadi karena proses pengukuran membaca harmonik tambahan, bukan frekuensi fundamental.

### Solusi
Memperbaiki proses pengukuran dengan menyesuaikan hasil ke register nada yang benar. Hasil pengukuran kemudian dicatat dalam `docs/riset-nada.md`.

### Keputusan
Menggunakan audio Koomet karena menyediakan delapan nada dengan satu suara pukulan pada setiap file dan lisensi CC BY 3.0. Atribusi sumber audio juga dicantumkan pada dokumentasi proyek.

---

## Minggu 3 (P14)

**Periode:** 2–3 Desember 2026  
**Fokus:** Implementasi fitur utama dan pengujian awal.

### Aktivitas
1. Membuat modul JavaScript sesuai pembagian fungsi.
2. Menghubungkan kamera dengan MediaPipe Hand Tracking.
3. Membuat proses pemetaan gestur tangan ke nada angklung.
4. Menghubungkan file audio dengan hasil pemilihan nada.
5. Menambahkan fitur recording.
6. Menguji performa filter dan mencatat hasilnya dalam dokumentasi pipeline.

### Hasil Pengerjaan
1. Membuat 10 file JavaScript, 1 file CSS, dan 1 halaman utama.
2. Memastikan delapan nada angklung dapat dimainkan.
3. Memastikan fitur recording dapat menghasilkan file MP4 dan WebM.
4. Mendapatkan performa sekitar 41–45 FPS.
5. Mendokumentasikan alur kerja sistem pada `docs/PIPELINE.md`.

### Kendala dan Solusi
1. **Recording MP4 tidak memiliki suara.**  
   Penyebabnya adalah pemeriksaan audio yang menggunakan perkiraan berdasarkan waktu. Solusinya, pemeriksaan diganti dengan pengecekan kondisi audio secara langsung.

2. **Volume suara turun saat tangan bergerak cepat.**  
   Penurunan suara mencapai sekitar 12,7 dB. Penyebabnya adalah pengukuran volume yang bergantung pada kecepatan gerakan antar-frame. Solusinya, pengukuran diganti menggunakan amplitudo suara.

3. **Performa filter hanya sekitar 21 FPS.**  
   Proses Hand Tracking menggunakan hampir 98% waktu pemrosesan. Hal ini menjadi bahan evaluasi untuk meningkatkan performa sistem.

### Keputusan
Memisahkan fungsi sistem ke dalam beberapa modul JavaScript agar pengembangan dan perbaikan lebih mudah dilakukan. Dokumentasi teknis dan hasil pengujian dicatat dalam `docs/PIPELINE.md`.

---

## Minggu 4 (P15)

**Periode:** 4–6 Desember 2026  
**Fokus:** Pengembangan tampilan dan penambahan fitur pendukung.

### Aktivitas
1. Mendesain ulang tampilan filter agar lebih mudah digunakan.
2. Menambahkan panduan lagu angklung.
3. Membuat panel samping dengan beberapa tab.
4. Menambahkan pengaturan microphone dan tema tampilan.
5. Menambahkan petunjuk nada pada HUD.
6. Menambahkan fitur screenshot.
7. Memperbaiki file launcher untuk menjalankan filter secara lokal.

### Hasil Pengerjaan
1. Menambahkan intro card sebagai tampilan awal.
2. Membuat panel samping dengan tiga tab:
   - Panduan
   - Lagu
   - Pengaturan
3. Menambahkan panduan untuk tiga lagu.
4. Menambahkan fitur pengaturan microphone.
5. Menambahkan pilihan tema dan efek visual.
6. Menambahkan petunjuk nada pada HUD.
7. Menambahkan animasi ketika angklung dimainkan.
8. Menambahkan tombol screenshot untuk menyimpan tampilan filter.
9. Menambahkan penanda versi 2.2 pada bagian footer.

### Kendala dan Solusi
File `jalankan-lokal.bat` yang digunakan sebelumnya belum memiliki perbaikan untuk pencarian port. Akibatnya, filter terkadang menampilkan halaman versi lama.

Solusinya adalah mengembalikan perbaikan pencarian port agar filter dapat dijalankan dengan lebih konsisten.

### Pengujian
1. Menguji seluruh delapan nada angklung.
2. Memastikan seluruh file audio dapat dimuat.
3. Mengukur kesesuaian nada dengan hasil penyimpangan maksimal 16 cents dari nada referensi.
4. Memastikan penyimpangan nada masih berada di bawah batas 50 cents.

---

## Ringkasan Pengerjaan

| Minggu | Periode | Fokus Pengerjaan | Hasil Utama |
|---|---|---|---|
| P12 | 19–25 November 2026 | Riset awal | Riset referensi, audio, desain, dan pemilihan teknologi |
| P13 | 26 November–2 Desember 2026 | Persiapan proyek | Pemilihan audio, model lokal, dan pemetaan nada |
| P14 | 2–3 Desember 2026 | Implementasi utama | Modul JavaScript, pemrosesan gestur, audio, dan recording |
| P15 | 4–6 Desember 2026 | Pengembangan tampilan | Redesign UI, panduan lagu, pengaturan, dan screenshot |

---

## Penggunaan AI dalam Pengerjaan

AI digunakan sebagai alat bantu dalam beberapa bagian pengerjaan, seperti:
1. Membantu membuat struktur awal modul JavaScript.
2. Membantu menyusun dokumentasi riset dan pipeline.
3. Membantu membuat script pengukuran frekuensi audio.

Namun, pemilihan teknologi, penentuan konsep, pengambilan keputusan, perbaikan kode, dan pengujian akhir tetap dilakukan oleh anggota kelompok.

Setiap hasil yang dibantu AI diperiksa kembali melalui pengujian agar sesuai dengan kebutuhan proyek. Hasil pengujian dan perbaikan juga dicatat dalam `docs/PIPELINE.md`, khususnya bagian 11b dan 17.