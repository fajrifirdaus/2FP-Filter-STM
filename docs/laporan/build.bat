@echo off
rem Kompilasi main.tex lalu timpa ..\report.pdf dengan hasilnya.
cd /d "%~dp0"
latexmk -pdf -interaction=nonstopmode main.tex
if errorlevel 1 (
  echo.
  echo GAGAL kompilasi, report.pdf tidak diubah. Lihat main.log.
  exit /b 1
)
copy /Y main.pdf "..\report.pdf" >nul
latexmk -c >nul
del /q main.pdf main.bbl main.run.xml 2>nul
echo.
echo Selesai: docs\report.pdf sudah diperbarui.
