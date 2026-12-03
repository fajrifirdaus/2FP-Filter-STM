"""Mengukur nada (pitch) setiap berkas angklung dengan autokorelasi.

Kenapa autokorelasi, bukan FFT: bunyi angklung bilah bambu punya parsial yang
kuat dan tidak selalu harmonis, sehingga puncak FFT sering bukan nada dasarnya.
Autokorelasi ternormalisasi mencari periode pengulangan gelombang, jadi lebih
tahan terhadap timbre yang kaya parsial.

Jalankan: py -3 test/ukur_nada.py
Hasil: tabel nama berkas, durasi, frekuensi dasar, nama nada terdekat, selisih sen.
"""
import glob
import json
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

AUDIO_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'audio'
)

# Nama nada dan frekuensi pada beberapa oktaf (A4 = 440 Hz, temperamen sama).
NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def decode_to_mono(path, target_rate=44100):
    """Mendekode berkas apa pun menjadi numpy float32 mono lewat ffmpeg."""
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
        tmp_path = tmp.name
    try:
        subprocess.run(
            [
                'ffmpeg', '-v', 'error', '-y', '-i', path,
                '-ac', '1', '-ar', str(target_rate), '-c:a', 'pcm_s16le',
                tmp_path,
            ],
            check=True,
        )
        with wave.open(tmp_path, 'rb') as w:
            rate = w.getframerate()
            frames = w.getnframes()
            raw = w.readframes(frames)
        data = np.frombuffer(raw, dtype='<i2').astype(np.float32) / 32768.0
        return data, rate, frames / rate
    finally:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)


def pitch_autocorr(x, rate, fmin=60.0, fmax=1600.0):
    """Mencari frekuensi dasar dengan autokorelasi ternormalisasi.

    Mengembalikan (freq, clarity). clarity mendekati 1 berarti periodik jelas.
    """
    x = x - x.mean()
    # Ambil jendela yang masih berenergi tinggi, bukan ekor peluruhan.
    env = np.abs(x)
    peak = env.max()
    if peak <= 1e-6:
        return 0.0, 0.0
    idx = np.where(env > 0.25 * peak)[0]
    if len(idx) < 2048:
        start, end = 0, min(len(x), 4096)
    else:
        start = max(0, idx[0] - 256)
        end = min(len(x), idx[0] + 16384)
    seg = x[start:end]
    if len(seg) < 1024:
        return 0.0, 0.0

    seg = seg * np.hanning(len(seg))
    n = len(seg)
    # Autokorelasi lewat FFT supaya cepat.
    spec = np.fft.rfft(seg, 2 * n)
    ac = np.fft.irfft(spec * np.conj(spec))[:n]
    ac = ac / (ac[0] + 1e-12)

    lag_min = int(rate / fmax)
    lag_max = min(n - 1, int(rate / fmin))
    if lag_max <= lag_min + 2:
        return 0.0, 0.0
    window = ac[lag_min:lag_max]
    lag = lag_min + int(np.argmax(window))
    clarity = float(ac[lag])

    # Interpolasi parabola untuk ketelitian di bawah satu sampel.
    if 0 < lag < n - 1:
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        denom = a - 2 * b + c
        if abs(denom) > 1e-12:
            lag = lag + 0.5 * (a - c) / denom
    if lag <= 0:
        return 0.0, clarity
    return rate / lag, clarity


def nearest_note(freq):
    """Nama nada dan selisih sen terhadap nada terdekat."""
    midi = 69 + 12 * np.log2(freq / 440.0)
    nearest = int(round(midi))
    cents = 100 * (midi - nearest)
    name = NOTE_NAMES[nearest % 12]
    octave = nearest // 12 - 1
    return f'{name}{octave}', cents


def main():
    files = sorted(glob.glob(os.path.join(AUDIO_DIR, '*')))
    if not files:
        print('tidak ada berkas di', AUDIO_DIR)
        return 1

    rows = []
    print(f'{"berkas":<44} {"detik":>6} {"Hz":>8} {"nada":>5} {"sen":>6} {"clarity":>7}')
    print('-' * 82)
    for path in files:
        name = os.path.basename(path)
        try:
            data, rate, dur = decode_to_mono(path)
        except subprocess.CalledProcessError as e:
            print(f'{name:<44} GAGAL dekode: {e}')
            continue
        # Ukur pada beberapa posisi, ambil yang paling jelas, karena serangan
        # angklung kadang berisi desis pukulan.
        best = (0.0, 0.0)
        for offset in (0.0, 0.05, 0.1, 0.15, 0.2, 0.3):
            start = int(offset * rate)
            if start >= len(data) - 4096:
                continue
            f, c = pitch_autocorr(data[start:], rate)
            if c > best[1]:
                best = (f, c)
        freq, clarity = best
        if freq <= 0:
            print(f'{name:<44} {dur:6.2f} {"-":>8} {"-":>5} {"-":>6} {clarity:7.3f}')
            continue
        note, cents = nearest_note(freq)
        print(f'{name:<44} {dur:6.2f} {freq:8.1f} {note:>5} {cents:+6.0f} {clarity:7.3f}')
        rows.append({
            'file': name, 'duration': round(dur, 3), 'freq': round(freq, 1),
            'note': note, 'cents': round(float(cents), 1), 'clarity': round(clarity, 3),
        })

    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ukur_nada.json')
    with open(out, 'w', encoding='utf-8') as fh:
        json.dump(rows, fh, indent=2, ensure_ascii=False)
    print('\nhasil rinci:', out)
    return 0


if __name__ == '__main__':
    sys.exit(main())
