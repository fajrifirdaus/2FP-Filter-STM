# Riset Referensi: Angklung Virtual dan Pelacakan Tangan

Dokumen ini mencatat bahan yang dikumpulkan pada minggu pertama sampai kedua
pengerjaan, sebelum ada kode yang ditulis. Tujuannya supaya keputusan desain
punya jejak asalnya, bukan muncul tiba-tiba.

## 1. Mencari contoh angklung virtual yang sudah ada

Kami mencari contoh yang sudah ada lebih dulu, supaya tidak mengulang kesalahan
yang sudah dibuat orang lain.

| Sumber | Isinya | Yang kami ambil |
|---|---|---|
| `Koomet/angklung` | Angklung virtual berbasis web. Menyediakan delapan berkas nada angklung dalam format WAV, lengkap dengan keterangan lisensi. | Berkas nadanya, dan cara menata tabung sesuai nada |
| `rhizu05/Angklung-3D-opengl` | Angklung tiga dimensi dengan C++ dan OpenGL. Modelnya dibentuk langsung di dalam kode, bukan berkas model. | Gambaran bentuk tabung, rangka, dan tiang penyangga |
| Proyek angklung berbasis web lain | Angklung tiga dimensi dengan JavaScript dan pustaka Three.js. Geometri tabung dibentuk dari kode, tanpa berkas model. | Gambaran bahwa tabung bisa dibentuk dari silinder sederhana |

## 2. Pelacakan tangan

Pilihan untuk membaca posisi tangan ada beberapa, dan masing-masing punya
konsekuensi.

| Cara | Cara kerja | Pertimbangan kami |
|---|---|---|
| MediaPipe HandLandmarker | Model siap pakai dari Google, menghasilkan 21 titik tangan, bisa berjalan di browser | Berkasnya bisa disimpan sendiri sehingga tidak butuh internet. Lisensinya Apache 2.0, jelas |
| Membaca sarung tangan berwarna | Warna khusus di ujung jari dilacak dengan pengolahan warna | Perlu alat tambahan, dan tidak semua orang punya sarung tangannya |
| Pustaka pelacakan lain | Beragam, sebagian butuh server | Bergantung internet, tidak cocok untuk demo di kelas |

Kami memilih MediaPipe karena tiga alasan: berjalan di perangkat sendiri,
berkasnya bisa disimpan lokal, dan lisensinya jelas.

## 3. Keputusan yang diambil pada tahap ini

| Keputusan | Alasan |
|---|---|
| Semua pengolahan dilakukan di browser | Tidak ada gambar yang dikirim ke server, jadi tidak ada masalah privasi dan tidak butuh internet |
| Berkas model disimpan sendiri, bukan diambil dari internet | Demo di kelas tidak boleh gagal karena jaringan |
| Tanpa langkah build, memakai JavaScript biasa | Bisa dijalankan lewat server statis sederhana, dan mudah dijelaskan |
| Angklung digambar di kanvas dua dimensi | Lebih ringan daripada tiga dimensi, dan masih bisa dibentuk menyerupai tabung bambu |

## 4. Yang belum diputuskan pada tahap ini

| Hal | Keadaan |
|---|---|
| Sumber bunyi angklung | Belum final. Dua kandidat dibandingkan di `riset-audio.md` |
| Tangga nada | Belum final, menunggu hasil pengukuran berkas audio |
| Bentuk tampilan angklung | Belum final, dibahas di `riset-desain.md` |
