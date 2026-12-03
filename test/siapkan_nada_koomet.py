"""Menyiapkan delapan berkas nada dari angklung Koomet/angklung untuk aplikasi.

Sumber: https://github.com/Koomet/angklung (soundbank/c4.wav sampai c5.wav)
Pencipta sampel: "Parking Sun" di Freesound, lisensi CC BY 3.0.

Kenapa perlu diproses, padahal berkasnya sudah bernada benar:

1. Nada dasar pada angklung bambu LEMAH. Yang paling kuat justru parsial kedua
   (dan pada c4.wav parsial keempat). Kalau pengukuran nada langsung mengambil
   puncak terkuat, hasilnya akan meleset satu atau dua oktaf. Karena itu
   pengukuran di sini melipat puncak terkuat ke register labelnya dulu.

2. Beberapa berkas tidak persis di nadanya. Setelah diukur, la.wav menyimpang
   sekitar 93 sen (hampir satu semiton) dari A4, si.wav sekitar 35 sen dari B4.
   Kalau dibiarkan, tangga nada terdengar sumbang. Karena itu tiap berkas
   digeser ke nada targetnya. Pergeseran terbesar di bawah satu semiton, jadi
   warna bambunya tidak berubah.

3. Aplikasi memakai penamaan solfegio (do, re, mi, ...), sedangkan sumbernya
   memakai penamaan not (c4, d4, e4, ...). Pemetaan dilakukan di sini.

Keluaran: assets/audio/angklung_do.wav .. angklung_do2.wav
Berkas mentah disimpan di assets/audio/_mentah/ supaya bisa diproses ulang.

Jalankan: py -3 test/siapkan_nada_koomet.py
"""
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ukur_nada2 import decode

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO = os.path.join(BASE, 'assets', 'audio')
MENTAH = os.path.join(AUDIO, '_mentah')

# Nama berkas sumber, nada target, dan register labelnya.
# Register label dipakai untuk melipat parsial yang lebih kuat ke nada dasarnya.
PEKERJAAN = [
    ('do.wav',      'angklung_do.wav',  'C4', 261.63, 262),
    ('re.wav',      'angklung_re.wav',  'D4', 293.66, 294),
    ('mi.wav',      'angklung_mi.wav',  'E4', 329.63, 330),
    ('fa.wav',      'angklung_fa.wav',  'F4', 349.23, 349),
    ('sol.wav',     'angklung_sol.wav', 'G4', 392.00, 392),
    ('la.wav',      'angklung_la.wav',  'A4', 440.00, 440),
    ('si.wav',      'angklung_si.wav',  'B4', 493.88, 494),
    ('do_high.wav', 'angklung_do2.wav', 'C5', 523.25, 523),
]

PEAK_TARGET = 0.85


def puncak_spektrum(seg, rate, lo=150.0, hi=3000.0, jumlah=10):
    """Frekuensi puncak spektrum lokal, diurutkan dari yang terkuat."""
    n = 1 << 16
    spek = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    frek = np.fft.rfftfreq(n, 1.0 / rate)
    dalam = (frek > lo) & (frek < hi)
    f = frek[dalam]
    s = spek[dalam]
    idx = [
        k for k in range(1, len(s) - 1)
        if s[k] > s[k - 1] and s[k] >= s[k + 1] and s[k] > 0.10 * s.max()
    ]
    idx.sort(key=lambda k: -s[k])
    return [float(f[k]) for k in idx[:jumlah]]


def nada_dasar(seg, rate, register):
    """Mencari nada dasar dengan melipat puncak terkuat ke register label.

    @param register Perkiraan nada dasar menurut nama berkas (Hz).
    @return (frekuensi_dasar, puncak_terkuat, pembagi)
    """
    pk = puncak_spektrum(seg, rate)
    if not pk:
        return 0.0, 0.0, 1
    terkuat = pk[0]
    # Cari pembagi 1..8 yang menaruh hasilnya paling dekat ke register label,
    # lalu periksa apakah puncak lain juga berada di kelipatannya.
    terbaik = None
    for k in range(1, 9):
        kandidat = terkuat / k
        if not (0.5 * register <= kandidat <= 2.0 * register):
            continue
        galat = abs(math.log2(kandidat / register))
        cocok = 0
        for p in pk:
            m = round(p / kandidat)
            if m >= 1 and abs(p - m * kandidat) / kandidat < 0.03:
                cocok += 1
        skor = galat - 0.05 * cocok
        if terbaik is None or skor < terbaik[0]:
            terbaik = (skor, kandidat, k, cocok)
    if terbaik is None:
        return terkuat, terkuat, 1
    return terbaik[1], terkuat, terbaik[2]


def tulis_wav(path, data, rate):
    """Menulis WAV PCM 16 bit mono dengan puncak dinormalkan."""
    x = data.astype(np.float32) - float(data.mean())
    puncak = float(np.abs(x).max())
    if puncak > 1e-7:
        x = x * (PEAK_TARGET / puncak)
    ints = np.clip(x * 32767.0, -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(ints.tobytes())
    return len(ints) / rate


def geser_nada(sumber, tujuan, rasio):
    """Menggeser nada gaya tape: ubah laju baca, lalu kembalikan laju berkas."""
    if abs(rasio - 1.0) < 1e-5:
        shutil.copyfile(sumber, tujuan)
        return
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-i', sumber,
         '-af', f'asetrate=44100*{rasio:.9f},aresample=44100',
         '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', tujuan],
        check=True,
    )


def main():
    if not os.path.isdir(MENTAH):
        os.makedirs(MENTAH, exist_ok=True)

    # Sumber mentah: pakai yang sudah ada di _mentah, kalau belum ada ambil dari
    # berkas hasil salinan.
    tmp = tempfile.mkdtemp(prefix='nada_koomet_')
    baris = []
    print(f'{"berkas":<18} {"nada":>4} {"dasar ukur":>11} {"puncak":>9} {"bagi":>5} '
          f'{"target":>7} {"geser":>8} {"detik":>6}')
    print('-' * 82)

    for src_name, out_name, label, target, register in PEKERJAAN:
        mentah = os.path.join(MENTAH, src_name)
        if not os.path.exists(mentah):
            kandidat = os.path.join(AUDIO, out_name)
            if not os.path.exists(kandidat):
                print(f'{src_name}: sumber tidak ditemukan')
                return 1
            shutil.copyfile(kandidat, mentah)

        data, rate = decode(mentah)
        # Ukur pada bagian paling keras, tempat nada paling jelas.
        env = np.abs(data)
        awal = int((env > 0.35 * env.max()).argmax())
        seg = data[awal:awal + int(0.30 * rate)]
        if len(seg) < 4096:
            print(f'{src_name}: terlalu pendek untuk diukur')
            return 1

        f0, puncak, bagi = nada_dasar(seg, rate, register)
        if f0 <= 0:
            print(f'{src_name}: nada tidak terukur')
            return 1

        rasio = target / f0
        semiton = 12 * math.log2(rasio)
        sementara = os.path.join(tmp, out_name)
        durasi = tulis_wav(os.path.join(tmp, 'raw_' + out_name), data, rate)
        geser_nada(os.path.join(tmp, 'raw_' + out_name), sementara, rasio)

        tujuan = os.path.join(AUDIO, out_name)
        shutil.copyfile(sementara, tujuan)

        # Verifikasi dari berkas yang benar-benar ditulis.
        cek, cek_rate = decode(tujuan)
        env2 = np.abs(cek)
        awal2 = int((env2 > 0.35 * env2.max()).argmax())
        f0_akhir, _, _ = nada_dasar(cek[awal2:awal2 + int(0.30 * cek_rate)], cek_rate, register)
        sen = 1200 * math.log2(f0_akhir / target) if f0_akhir > 0 else 999

        baris.append({
            'sumber': src_name, 'berkas': out_name, 'nada': label,
            'target_hz': target, 'dasar_ukur_hz': round(f0, 1),
            'puncak_terkuat_hz': round(puncak, 1), 'pembagi': bagi,
            'geser_semiton': round(semiton, 3),
            'akhir_hz': round(f0_akhir, 1), 'selisih_sen': round(float(sen), 1),
            'durasi': round(len(cek) / cek_rate, 3),
        })
        print(f'{out_name:<18} {label:>4} {f0:9.1f}Hz {puncak:7.1f}Hz {bagi:5d} '
              f'{target:6.1f} {semiton:+7.2f} {len(cek)/cek_rate:6.2f}')

    out_json = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'siapkan_nada_koomet.json')
    with open(out_json, 'w', encoding='utf-8') as fh:
        json.dump(baris, fh, indent=2, ensure_ascii=False)

    terburuk = max(abs(r['selisih_sen']) for r in baris)
    geser_maks = max(abs(r['geser_semiton']) for r in baris)
    print(f'\nselisih akhir terburuk: {terburuk:.1f} sen')
    print(f'pergeseran nada terbesar: {geser_maks:.2f} semiton')
    print(f'rinci: {out_json}')
    shutil.rmtree(tmp, ignore_errors=True)
    return 0 if terburuk < 50 else 2


if __name__ == '__main__':
    sys.exit(main())
