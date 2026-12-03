@echo off
REM jalankan-lokal.bat -- server lokal untuk AngklungGesture.
REM
REM Wajib dijalankan lewat server, bukan dengan mengklik index.html langsung,
REM karena browser hanya mengizinkan kamera dan mikrofon pada https:// atau
REM http://localhost, tidak pada file://.
REM
REM Berkas ini harus berakhiran CRLF agar cmd.exe membacanya dengan benar.
REM
REM Kenapa port dicari dulu, bukan langsung 8000:
REM Kalau server versi lama masih hidup di port 8000, server baru gagal
REM mengambil port itu, lalu browser menampilkan aplikasi LAMA dari server lama
REM tanpa pesan error apa pun. Itu pernah terjadi dan membingungkan.
REM Sekarang port dicek dulu, dan kalau sedang dipakai, port berikutnya dipilih.

setlocal enabledelayedexpansion
cd /d "%~dp0"

set PORT=8000
set MAXPORT=8010

:cariport
set "DIPAKAI="
for /f "tokens=*" %%L in ('netstat -ano ^| findstr /R /C:":%PORT% .*LISTENING"') do set "DIPAKAI=1"
if defined DIPAKAI (
  echo Port %PORT% sedang dipakai, mencoba port berikutnya...
  set /a PORT+=1
  if !PORT! GTR %MAXPORT% (
    echo.
    echo Semua port sampai %MAXPORT% sedang dipakai.
    echo Tutup dulu jendela "AngklungGesture server" yang lama, lalu ulang.
    pause
    exit /b 1
  )
  goto :cariport
)

set URL=http://localhost:%PORT%/?v=%RANDOM%

echo ================================================
echo  AngklungGesture - server lokal
echo  Port  : %PORT%
echo  Alamat: %URL%
echo ================================================
echo.

REM Pilih alat yang tersedia, sekaligus perintah lengkapnya.
set PERINTAH=
where py >nul 2>nul && set PERINTAH=py -3 -m http.server %PORT%
if not defined PERINTAH (
  where python >nul 2>nul && set PERINTAH=python -m http.server %PORT%
)
if not defined PERINTAH (
  where node >nul 2>nul && set PERINTAH=npx --yes http-server -p %PORT% -c-1
)

if not defined PERINTAH (
  echo Python dan Node tidak ditemukan.
  echo Pasang Python dari https://www.python.org/downloads/ lalu jalankan ulang.
  pause
  exit /b 1
)

echo Menjalankan: %PERINTAH%
start "AngklungGesture server" cmd /k "%PERINTAH%"

REM Tunggu sampai server benar-benar MENYALA di port itu. Tanpa ini, browser
REM bisa dibuka sebelum server siap dan yang muncul halaman error.
REM
REM Sengaja memakai netstat, bukan curl: curl yang terpasang bersama Git for
REM Windows adalah versi MSYS, dan menulis ke "nul" milik Windows bisa gagal
REM (exit 23), sehingga server yang sudah siap pun dianggap belum siap.
echo Menunggu server siap...
set SIAP=
for /l %%i in (1,1,20) do (
  if not defined SIAP (
    for /f "tokens=*" %%L in ('netstat -ano ^| findstr /R /C:":%PORT% .*LISTENING"') do set SIAP=1
    if not defined SIAP timeout /t 1 /nobreak >nul
  )
)

if defined SIAP (
  echo Server siap. Membuka browser...
) else (
  echo Server belum menjawab dalam 20 detik.
  echo Periksa jendela "AngklungGesture server" untuk melihat pesannya.
)
start "" "%URL%"

echo.
echo Server berjalan di jendela terpisah.
echo Untuk menghentikan: tutup jendela "AngklungGesture server".
echo Jendela ini boleh ditutup.
pause
