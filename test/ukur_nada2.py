"""Pengukur nada yang tahan salah oktaf (octave error).

Masalah: autokorelasi sering mengunci pada 1/2, 1/3, atau 1/4 dari nada
sebenarnya, terutama pada bunyi bilah bambu yang punya parsial kuat. Contoh
nyata di folder ini: satu berkas terukur 352,9 Hz padahal 352,9 x 3 = 1058 Hz,
yaitu nada C6 yang sama dengan berkas lain.

Cara yang dipakai di sini: kandidat nada diambil dari autokorelasi, lalu setiap
kandidat dinilai dengan jumlah magnitudo spektrum pada kelipatan nada itu
(harmonic product). Kandidat dengan skor harmonik tertinggi menang, sehingga
subharmonik kalah.

Jalankan: py -3 test/ukur_nada2.py
"""
import glob
import json
import os
import subprocess
import sys

import numpy as np

AUDIO_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'audio'
)
NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def decode(path, rate=44100):
    """Dekode berkas apa pun ke numpy float32 mono."""
    tmp = os.path.join(os.environ.get('TEMP', '.'), 'ukur_audio_tmp.wav')
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-i', path, '-ac', '1', '-ar', str(rate),
         '-c:a', 'pcm_s16le', tmp],
        check=True,
    )
    import wave
    with wave.open(tmp, 'rb') as w:
        n = w.getnframes()
        raw = w.readframes(n)
    os.unlink(tmp)
    return np.frombuffer(raw, dtype='<i2').astype(np.float32) / 32768.0, rate


def autocorr_f0(seg, rate, fmin=60.0, fmax=2000.0):
    x = seg - seg.mean()
    if len(x) < 1024 or np.abs(x).max() <= 1e-7:
        return 0.0
    x = x * np.hanning(len(x))
    n = len(x)
    spec = np.fft.rfft(x, 2 * n)
    ac = np.fft.irfft(spec * np.conj(spec))[:n]
    ac = ac / (ac[0] + 1e-12)
    lo, hi = int(rate / fmax), min(n - 1, int(rate / fmin))
    if hi <= lo + 2:
        return 0.0
    lag = lo + int(np.argmax(ac[lo:hi]))
    if 0 < lag < n - 1:
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        d = a - 2 * b + c
        if abs(d) > 1e-12:
            lag = lag + 0.5 * (a - c) / d
    return rate / lag if lag > 0 else 0.0


def harmonic_score(seg, rate, f0, n_harm=8):
    """Total magnitudo spektrum pada kelipatan f0, dinormalkan.

    Nada yang benar punya energi pada f0, 2f0, 3f0, ... Nada subharmonik
    (f0/2, f0/3) hanya mengenai sebagian kelipatan itu, jadi skornya lebih kecil.
    """
    if f0 <= 0:
        return 0.0
    n = 1 << 15
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    freqs = np.fft.rfftfreq(n, 1.0 / rate)
    total = 0.0
    for k in range(1, n_harm + 1):
        fk = f0 * k
        if fk > rate / 2 - 1:
            break
        # Ambil puncak terdekat dalam jendela +-1,5% frekuensi.
        w = max(1, int(fk * 0.015 / (freqs[1] - freqs[0])))
        i = int(round(fk / (freqs[1] - freqs[0])))
        lo, hi = max(0, i - w), min(len(spec), i + w + 1)
        if hi > lo:
            total += float(spec[lo:hi].max()) / k  # parsial atas diredam
    return total / (np.abs(spec).max() + 1e-12)


def best_f0(seg, rate):
    """Menggabungkan autokorelasi dengan uji harmonik untuk membuang salah oktaf."""
    cand = []
    base = autocorr_f0(seg, rate)
    if base > 0:
        for div in (1, 2, 3, 4):
            cand.append(base / div)
            if div > 1:
                cand.append(base * div)
    # Tambahan kandidat dari puncak spektrum, untuk kasus autokorelasi gagal.
    n = 1 << 15
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    freqs = np.fft.rfftfreq(n, 1.0 / rate)
    band = (freqs > 60) & (freqs < 2000)
    if band.any():
        idx = np.argsort(spec[band])[-6:]
        cand.extend(freqs[band][idx].tolist())

    cand = [c for c in cand if 60 <= c <= 2000]
    if not cand:
        return 0.0, 0.0
    scored = [(harmonic_score(seg, rate, c), c) for c in cand]
    scored.sort(reverse=True)
    return scored[0][1], scored[0][0]


def nearest(freq):
    midi = 69 + 12 * np.log2(freq / 440.0)
    n = int(round(midi))
    return f'{NOTE_NAMES[n % 12]}{n // 12 - 1}', 100 * (midi - n)


def analyse(path):
    data, rate = decode(path)
    total = len(data) / rate
    # Ukur di potongan yang masih berenergi, bukan ekor peluruhan.
    env = np.abs(data)
    peak = env.max()
    if peak <= 1e-6:
        return None
    on = np.where(env > 0.2 * peak)[0]
    start = max(0, on[0] - int(0.01 * rate))
    end = min(len(data), on[0] + int(0.35 * rate))
    seg = data[start:end]

    f0, score = best_f0(seg, rate)
    if f0 <= 0:
        return None
    note, cents = nearest(f0)
    # Kestabilan: ukur di tiga jendela berbeda.
    votes = []
    win = int(0.12 * rate)
    for off in (0.0, 0.10, 0.20, 0.30):
        s = int((start + off * rate))
        if s + win < len(data):
            f, _ = best_f0(data[s:s + win], rate)
            if f > 0:
                votes.append(nearest(f)[0])
    stable = len(set(votes)) == 1 and len(votes) >= 2
    return {
        'file': os.path.basename(path),
        'duration': round(total, 2),
        'freq': round(f0, 1),
        'note': note,
        'cents': round(float(cents)),
        'hs': round(float(score), 3),
        'stable': stable,
        'votes': votes,
    }


def main():
    rows = []
    print(f'{"berkas":<42} {"detik":>5} {"Hz":>8} {"nada":>5} {"sen":>5} {"hs":>6} stabil')
    print('-' * 88)
    for path in sorted(glob.glob(os.path.join(AUDIO_DIR, '*.mp3'))):
        r = analyse(path)
        if not r:
            print(f'{os.path.basename(path):<42} GAGAL')
            continue
        rows.append(r)
        print(f'{r["file"]:<42} {r["duration"]:5.2f} {r["freq"]:8.1f} {r["note"]:>5} '
              f'{r["cents"]:+5.0f} {r["hs"]:6.3f} {"ya" if r["stable"] else "TIDAK"}')

    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ukur_nada2.json')
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(rows, fh, indent=2, ensure_ascii=False)
    print('\nrinci:', out)
    return 0


if __name__ == '__main__':
    sys.exit(main())
