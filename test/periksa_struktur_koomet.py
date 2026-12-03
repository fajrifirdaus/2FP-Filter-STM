"""Memeriksa struktur waktu berkas angklung Koomet: satu pukulan atau banyak.

Deteksi onset berbasis puncak amplop bisa salah pada angklung, karena angklung
punya denyut khas (tremolo alami) yang membuat amplop naik-turun berkali-kali
dalam satu pukulan. Skrip ini mencetak amplop per 20 ms supaya bentuknya bisa
dilihat langsung, bukan disimpulkan dari hitungan puncak.

Jalankan: py -3 test/periksa_struktur_koomet.py NAMA_BERKAS [...]
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ukur_nada2 import decode


def main(argv):
    folder = argv[1]
    names = argv[2:]
    for name in names:
        path = os.path.join(folder, name)
        if not os.path.exists(path):
            print(f'{name}: tidak ada')
            continue
        data, rate = decode(path)
        dur = len(data) / rate
        hop = int(rate * 0.020)
        n = len(data) // hop
        env = np.array([
            float(np.sqrt(np.mean(data[i * hop:(i + 1) * hop] ** 2)))
            for i in range(n)
        ])
        mx = env.max() if len(env) else 0
        print(f'\n=== {name}  ({dur:.2f} detik) ===')
        print('amplop per 20 ms, dinormalkan (0-9, titik = kosong):')
        # Cetak sebagai grafik batang sederhana supaya bentuknya terlihat.
        for start in range(0, len(env), 25):
            chunk = env[start:start + 25]
            t0 = start * 0.020
            bar = ''.join(
                '.' if v < 0.02 else str(min(9, int(9 * v / mx)))
                for v in chunk
            )
            print(f'  {t0:5.2f}s |{bar}|')
        # Berapa kali amplop turun di bawah 25% lalu naik lagi di atas 50%.
        state = 'high' if env[0] > 0.5 * mx else 'low' if env[0] > 0.25 * mx else 'low'
        hits = 0
        for v in env:
            if state != 'high' and v > 0.5 * mx:
                hits += 1
                state = 'high'
            elif state == 'high' and v < 0.25 * mx:
                state = 'low'
        print(f'  puncak besar (naik ke atas 50% dari keadaan rendah): {hits}')


if __name__ == '__main__':
    sys.exit(main(sys.argv))
