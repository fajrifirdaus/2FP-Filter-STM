"""Memeriksa nada berkas Koomet dengan puncak spektrum, sebagai pembanding.

Autokorelasi pada angklung mudah terkunci ke kelipatan nada dasar, karena tabung
bambu punya gelombang tambahan yang kuat. Skrip ini mencetak puncak spektrum
terkuat beserta seluruh kelipatannya, supaya bisa dilihat apakah nada dasarnya
benar-benar ada dan seberapa kuat dibanding gelombang di atasnya.

Jalankan: py -3 test/cek_spektrum_koomet.py FOLDER
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ukur_nada2 import decode, nearest

EXPECTED = {
    'do.wav': ('C4', 261.63),
    're.wav': ('D4', 293.66),
    'mi.wav': ('E4', 329.63),
    'fa.wav': ('F4', 349.23),
    'sol.wav': ('G4', 392.00),
    'la.wav': ('A4', 440.00),
    'si.wav': ('B4', 493.88),
    'do_high.wav': ('C5', 523.25),
}


def peaks(data, rate, count=6):
    """Puncak spektrum lokal di atas 100 Hz, diurutkan dari yang terkuat."""
    n = 1 << 16
    spec = np.abs(np.fft.rfft(data * np.hanning(len(data)), n))
    freqs = np.fft.rfftfreq(n, 1.0 / rate)
    band = freqs > 100
    f = freqs[band]
    s = spec[band]
    idx = []
    for k in range(1, len(s) - 1):
        if s[k] > s[k - 1] and s[k] >= s[k + 1] and s[k] > 0.05 * s.max():
            idx.append(k)
    idx.sort(key=lambda k: -s[k])
    out = []
    for k in idx[:count]:
        a, b, c = np.log(s[k - 1] + 1e-12), np.log(s[k] + 1e-12), np.log(s[k + 1] + 1e-12)
        d = a - 2 * b + c
        delta = 0.5 * (a - c) / d if abs(d) > 1e-12 else 0.0
        out.append((float(f[k] + delta * (f[1] - f[0])), float(s[k] / s.max())))
    return out


def main(argv):
    folder = argv[1]
    print(f'{"berkas":<13} {"puncak utama":>14} {"nada":>5} {"kekuatan":>9}   puncak lain (Hz/kekuatan)')
    print('-' * 96)
    for name, (want, hz) in EXPECTED.items():
        path = os.path.join(folder, name)
        if not os.path.exists(path):
            print(f'{name}: tidak ada')
            continue
        data, rate = decode(path)
        env = np.abs(data)
        on = int((env > 0.35 * env.max()).argmax())
        seg = data[on:on + int(0.30 * rate)]
        if len(seg) < 4096:
            print(f'{name}: terlalu pendek')
            continue
        pk = peaks(seg, rate)
        if not pk:
            print(f'{name}: tidak ada puncak')
            continue
        top_f, top_l = pk[0]
        note, cents = nearest(top_f)
        others = ', '.join(f'{fq:.0f}/{lv:.2f}' for fq, lv in pk[1:5])
        flag = '' if note.startswith(want[0]) else f'  <-- diharapkan {want} {hz:.0f} Hz'
        print(f'{name:<13} {top_f:10.1f} Hz {note:>5} {top_l:9.2f}   {others}{flag}')
        # Apakah nada yang diharapkan muncul sebagai puncak?
        near = [fq for fq, lv in pk if abs(1200 * np.log2(fq / hz)) < 60]
        print(f'{"":13} nada {want} ({hz:.0f} Hz) sebagai puncak: {"ADA" if near else "tidak ada"}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
