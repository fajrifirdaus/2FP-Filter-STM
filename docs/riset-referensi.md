# Riset Referensi: Angklung Virtual dan Hand Tracking

Dokumen ini berisi hasil riset yang dilakukan pada minggu pertama hingga minggu kedua pengerjaan proyek, sebelum proses coding dimulai.

Riset ini bertujuan untuk mencari referensi dari proyek yang sudah ada, memahami teknologi yang bisa digunakan, dan menentukan pendekatan yang paling sesuai untuk membangun filter Angklung Virtual.

## 1. Mencari Referensi Angklung Virtual

Sebelum mulai membuat filter, kami mencari beberapa proyek Angklung Virtual yang sudah pernah dikembangkan. Tujuannya adalah mempelajari cara kerja, bentuk visual, dan teknologi yang digunakan agar kami memiliki gambaran saat mengembangkan filter sendiri.

| Sumber | Isinya | Yang kami ambil |
|---|---|---|
| `Koomet/angklung` | Angklung virtual berbasis web. Menyediakan delapan berkas nada angklung dalam format WAV, lengkap dengan keterangan lisensi. | Berkas nadanya, dan cara menata tabung sesuai nada |
| `rhizu05/Angklung-3D-opengl` | Angklung tiga dimensi dengan C++ dan OpenGL. Modelnya dibentuk langsung di dalam kode, bukan berkas model. | Gambaran bentuk tabung, rangka, dan tiang penyangga |
| Proyek angklung berbasis web lain | Angklung tiga dimensi dengan JavaScript dan pustaka Three.js. Geometri tabung dibentuk dari kode, tanpa berkas model. | Gambaran bahwa tabung bisa dibentuk dari silinder sederhana |

## 2. Menentukan Teknologi Hand Tracking

Selain membuat tampilan angklung, filter ini membutuhkan teknologi untuk mendeteksi gerakan tangan pengguna melalui kamera. Teknologi ini disebut Hand Tracking.

Kami mempertimbangkan beberapa cara untuk mendeteksi gerakan tangan, yaitu:

| Teknologi | Cara Kerja | Pertimbangan |
|---|---|---|
| MediaPipe HandLandmarker | Menggunakan model dari Google untuk mendeteksi tangan dan menghasilkan 21 titik koordinat pada tangan. Dapat dijalankan langsung melalui browser. | File model bisa disimpan secara lokal sehingga tidak membutuhkan koneksi internet saat digunakan. Memiliki lisensi Apache 2.0. |
| Color Tracking (Sarung Tangan Berwarna) | Mendeteksi warna tertentu pada ujung jari menggunakan teknik pengolahan citra. | Membutuhkan sarung tangan dengan warna khusus sebagai alat tambahan. |
| Library Hand Tracking Lainnya | Menggunakan library lain untuk mendeteksi posisi dan gerakan tangan. | Beberapa pilihan membutuhkan koneksi internet atau server tambahan. |

Berdasarkan perbandingan tersebut, kami memilih MediaPipe HandLandmarker karena memiliki beberapa kelebihan:

1. Dapat berjalan langsung di perangkat pengguna melalui browser.
2. File model dapat disimpan secara lokal sehingga tidak selalu membutuhkan internet.
3. Dapat mendeteksi 21 titik pada tangan, sehingga posisi dan gerakan jari dapat diketahui.
4. Memiliki lisensi Apache 2.0 yang memungkinkan penggunaannya dengan ketentuan lisensi tersebut.

Dengan teknologi ini, pengguna nantinya dapat memainkan angklung virtual menggunakan gerakan tangan di depan kamera tanpa harus menggunakan alat tambahan.

## 3. Keputusan Teknologi dan Desain

Setelah melakukan riset terhadap beberapa referensi, kami menentukan beberapa keputusan awal untuk pengembangan filter.

| Keputusan | Alasan |
|---|---|
| Menggunakan browser sebagai tempat menjalankan filter | Seluruh proses pengolahan dilakukan langsung di perangkat pengguna. Gambar dari kamera tidak perlu dikirim ke server. |
| Menyimpan file model secara lokal | Filter tetap dapat menggunakan model Hand Tracking tanpa harus mengunduhnya dari internet setiap kali dijalankan. Hal ini juga membantu kelancaran demo di kelas. |
| Menggunakan JavaScript biasa tanpa Build Tools | Filter dapat dijalankan melalui server lokal sederhana tanpa proses build yang rumit. Kode juga lebih mudah dipahami dan dikembangkan. |
| Menggunakan Canvas 2D untuk menggambar angklung | Lebih ringan dibandingkan menggunakan teknologi 3D dan tetap memungkinkan kami membuat bentuk tabung bambu yang menyerupai angklung asli. |

Keputusan tersebut diambil agar filter lebih sederhana, ringan, mudah dijalankan, dan tidak terlalu bergantung pada koneksi internet.

## 4. Yang belum diputuskan pada tahap ini

| Hal yang Belum Diputuskan | Keterangan |
|---|---|
| Sumber Audio Angklung | Belum ditentukan secara final. Masih ada dua pilihan sumber audio yang akan dibandingkan dalam dokumen `riset-audio.md`. |
| Tangga Nada | Belum ditentukan karena perlu dilakukan pengukuran dan pemeriksaan terhadap file audio yang akan digunakan. |
| Desain Tampilan Angklung | Belum ditentukan secara final. Pembahasan mengenai bentuk dan tampilan angklung akan dijelaskan dalam dokumen `riset-desain.md`. |

Ketiga hal tersebut akan ditentukan setelah proses riset dan pengujian selesai dilakukan agar hasil akhirnya sesuai dengan kebutuhan filter.

## Kesimpulan

Dari hasil riset minggu pertama hingga minggu kedua, kami memutuskan untuk mengembangkan filter Angklung Virtual berbasis web menggunakan JavaScript, Canvas 2D, dan MediaPipe HandLandmarker.

Pendekatan ini dipilih karena lebih sederhana, ringan, dapat berjalan melalui browser, dan tidak membutuhkan perangkat tambahan seperti sarung tangan khusus.