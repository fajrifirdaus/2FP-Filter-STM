"""Menyusun 8 nada angklung (Do..Do') dari rekaman Pixabay.

Masalah yang diselesaikan:
 1. Berkas Pixabay berisi BEBERAPA pukulan berurutan, bukan satu pukulan.
    Skrip ini mengambil satu pukulan utuh berikut peluruhannya.
 2. Nama berkas Pixabay tidak bisa dipercaya ("c-5" ternyata C6). Nada setiap
    berkas diukur dulu, lalu dipetakan ke nada target berdasarkan HASIL UKUR.
 3. Tujuh dari delapan nada sudah tersedia pada pitch aslinya, jadi hampir tidak
    ada pergeseran pitch. Hanya Si (C#6) yang digeser naik dari sampel C6,
    yaitu sekitar 0,8 semiton, jauh di bawah batas 2 semiton.

Keluaran: assets/audio/angklung_do.wav .. angklung_do2.wav, mono 44,1 kHz 16-bit.

Jalankan: py -3 test/susun_8_nada.py
"""
import json
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ukur_nada2 import AUDIO_DIR, best_f0, decode, nearest

OUT_DIR = AUDIO_DIR

# Nada target dalam temperamen sama (A4 = 440 Hz): tangga nada D mayor.
TARGETS = [
    ('do', 'D5', 587.330),
    ('re', 'E5', 659.255),
    ('mi', 'F#5', 739.989),
    ('fa', 'G5', 783.991),
    ('sol', 'A5', 880.000),
    ('la', 'B5', 987.767),
    ('si', 'C#6', 1108.731),
    ('do2', 'D6', 1174.659),
]

# Berkas sumber per nada, dipilih berdasarkan hasil ukur nada (bukan namanya).
SOURCES = {
    'do': '47790002-angklung-d-4-95-279384.mp3',
    're': '47790002-angklung-e-4-135-279386.mp3',
    'mi': '47790002-angklung-f-4-97-279388.mp3',
    'fa': '47790002-angklung-g-3-104-279389.mp3',
    'sol': '47790002-angklung-a-3-85-279377.mp3',
    'la': '47790002-angklung-b-4-97-279381.mp3',
    'si': '47790002-angklung-c-5-97-279383.mp3',
    'do2': '47790002-angklung-d-5-113-279385.mp3',
}

PEAK_TARGET = 0.85    # puncak setelah normalisasi
FADE_MS = 140         # pelunakan akhir supaya tidak berhenti mendadak
MIN_LEN = 0.45        # detik minimum satu pukulan
MAX_LEN = 1.20        # detik maksimum


def find_onsets(data, rate, rel=0.30, min_gap_ms=120):
    hop = int(rate * 0.010)
    n = len(data) // hop
    env = np.array([np.sqrt(np.mean(data[i * hop:(i + 1) * hop] ** 2)) for i in range(n)])
    if len(env) < 5 or env.max() <= 1e-7:
        return [], env, hop
    e = env / env.max()
    gap = max(1, int(min_gap_ms / 10))
    found = []
    for i in range(1, len(e) - 1):
        if e[i] < rel:
            continue
        if e[i] >= e[i - 1] and e[i] > e[i + 1]:
            if found and (i - found[-1]) < gap:
                if e[i] > e[found[-1]]:
                    found[-1] = i
                continue
            found.append(i)
    return [f * hop for f in found], env, hop


def extract_one_hit(data, rate):
    """Mengambil satu pukulan yang punya ruang peluruhan paling lega."""
    onsets, env, hop = find_onsets(data, rate)
    if not onsets:
        onsets = [0]
    best = None
    for idx, start in enumerate(onsets):
        nxt = onsets[idx + 1] if idx + 1 < len(onsets) else len(data)
        room = (nxt - start) / rate
        if room < MIN_LEN:
            continue
        length = int(min(room, MAX_LEN) * rate)
        seg = data[start:start + length].copy()
        # Puncak lokal pada segmen ini, untuk menilai kualitas pukulan.
        pk = float(np.abs(seg).max())
        if best is None or pk > best[0]:
            best = (pk, seg, idx, room)
    if best is None:
        # Tidak ada pukulan dengan ruang cukup; ambil dari awal.
        seg = data[:int(min(MAX_LEN, len(data) / rate) * rate)].copy()
        return seg, float(np.abs(seg).max()), 0, len(seg) / rate
    return best[1], best[0], best[2], best[3]


def best_f0_voiced(seg, rate, fmin=200.0, fmax=1400.0):
    """Mengukur nada pada bagian yang benar-benar berbunyi.

    Pukulan angklung diawali desis singkat. Kalau jendela pengukuran ikut
    memuat desis itu, atau kalau diambil dari bagian yang sudah hampir senyap,
    hasilnya bisa salah oktaf. Di sini jendela diambil dari bagian berenergi
    tertinggi, dan rentang pencarian dibatasi ke register yang masuk akal
    supaya tidak mengunci ke 2x nada.
    """
    env = np.abs(seg)
    if env.max() <= 1e-7 or len(seg) < 2048:
        return 0.0
    # Cari awal bunyi, lalu ambil 100 ms sesudahnya.
    idx = int(np.argmax(env > 0.35 * env.max()))
    start = max(0, idx - int(0.005 * rate))
    win = min(len(seg) - start, int(0.10 * rate))
    if win < 1024:
        return 0.0
    chunk = seg[start:start + win]
    f, _ = best_f0(chunk, rate)
    if f <= 0:
        return 0.0
    # Bila hasil di luar rentang wajar, coba bagi dua atau dua kali.
    for mult in (1.0, 0.5, 2.0, 0.25):
        cand = f * mult
        if fmin <= cand <= fmax:
            f = cand
            break
    return f


def resolve_octave(f_measured, target, span=(0.25, 4.0)):
    """Memilih kelipatan 2 dari nada terukur yang paling dekat ke target.

    Pengukuran nada otomatis tidak bisa membedakan D5 dan D6 hanya dari
    gelombang; keduanya periodik dengan kelipatan dua. Karena setiap berkas
    sudah dipilih untuk satu nada tertentu, oktafnya diselesaikan dengan
    membandingkan jarak logaritmik ke target, lalu hasilnya dilaporkan apa
    adanya supaya bisa diperiksa manusia.

    @returns {{freq:number, ratio:number, octave_steps:number}}
    """
    best = None
    for k in (-2, -1, 0, 1, 2):
        cand = f_measured * (2 ** k)
        ratio = target / cand
        if not (span[0] <= ratio <= span[1]):
            continue
        cost = abs(np.log2(ratio))
        if best is None or cost < best[0]:
            best = (cost, cand, ratio, k)
    if best is None:
        return {'freq': f_measured, 'ratio': target / f_measured, 'octave_steps': 0}
    return {'freq': best[1], 'ratio': best[2], 'octave_steps': best[3]}


def write_wav(path, samples, rate):
    """Menulis WAV PCM 16-bit mono dengan amplop akhir yang mulus."""
    x = samples.astype(np.float32)
    x = x - x.mean()
    peak = float(np.abs(x).max())
    if peak > 1e-7:
        x = x * (PEAK_TARGET / peak)
    fade = int(rate * FADE_MS / 1000)
    if 0 < fade < len(x):
        x[-fade:] *= np.linspace(1.0, 0.0, fade) ** 1.5
    ints = np.clip(x * 32767.0, -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(ints.tobytes())
    return len(ints) / rate, float(np.abs(ints).max()) / 32768.0


def pitch_shift(src_wav, dst_wav, ratio):
    """Menggeser pitch gaya tape: ubah laju baca lalu kembalikan laju berkas.

    Cara ini mengubah durasi sedikit (lebih pendek bila naik), tetapi tidak
    menimbulkan artefak fase seperti time-stretch, dan untuk selisih di bawah
    satu semiton perubahannya tidak terdengar.
    """
    if abs(ratio - 1.0) < 1e-4:
        os.replace(src_wav, dst_wav) if src_wav != dst_wav else None
        return
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-i', src_wav,
         '-af', f'asetrate=44100*{ratio:.9f},aresample=44100',
         '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', dst_wav],
        check=True,
    )


def main():
    rows = []
    tmpdir = tempfile.mkdtemp(prefix='angklung_build_')
    print(f'{"nada":<5} {"target":>7} {"sumber":>7} {"ambil":>6} {"geser":>7} {"hasil":>7} {"sen":>5} {"detik":>5} {"KB":>5}')
    print('-' * 74)

    for key, note_name, target in TARGETS:
        src = os.path.join(AUDIO_DIR, SOURCES[key])
        if not os.path.exists(src):
            print(f'{key:<5} BERKAS SUMBER HILANG: {SOURCES[key]}')
            return 1
        data, rate = decode(src)
        seg, pk, onset_idx, room = extract_one_hit(data, rate)

        # Ukur nada pukulan yang diambil, bukan nada seluruh berkas.
        f_raw = best_f0_voiced(seg, rate)
        if f_raw <= 0:
            print(f'{key:<5} gagal mengukur nada sumber')
            return 1
        fixed = resolve_octave(f_raw, target)
        f_src = fixed['freq']
        ratio = fixed['ratio']
        semitones = 12 * np.log2(ratio)
        if abs(semitones) > 1.0:
            print(f'{key:<5} PERINGATAN: geser {semitones:+.2f} semiton '
                  f'(terukur {f_raw:.1f} Hz, dipakai {f_src:.1f} Hz, target {note_name})')

        raw = os.path.join(tmpdir, f'{key}_raw.wav')
        dur, peak = write_wav(raw, seg, rate)
        out = os.path.join(OUT_DIR, f'angklung_{key}.wav')
        pitch_shift(raw, out, ratio)

        # Verifikasi hasil akhir: ukur ulang dari berkas yang benar-benar ditulis.
        # Pengukuran nada tidak bisa membedakan satu oktaf, jadi selisih dilaporkan
        # dalam dua bentuk: apa adanya, dan setelah dilipat ke oktaf terdekat.
        chk, chk_rate = decode(out)
        f_out, _ = best_f0(chk, chk_rate)
        cents_raw = 1200 * np.log2(f_out / target) if f_out > 0 else 999
        # Lipat ke oktaf terdekat: cari k sehingga target*2^k paling dekat f_out.
        k = round(np.log2(f_out / target)) if f_out > 0 else 0
        cents_folded = 1200 * np.log2(f_out / (target * (2 ** k))) if f_out > 0 else 999
        fold_note = '' if k == 0 else f' (terukur {2**k:.0f}x oktaf)'
        size_kb = os.path.getsize(out) / 1024
        rows.append({
            'key': key, 'note': note_name, 'target_hz': target,
            'source': SOURCES[key], 'source_hz': round(f_src, 1),
            'shift_semitones': round(float(semitones), 3),
            'out_hz': round(f_out, 1), 'cents_raw': round(float(cents_raw), 1),
            'cents_folded': round(float(cents_folded), 1), 'octave_fold': int(k),
            'duration': round(len(chk) / chk_rate, 3), 'kb': round(size_kb, 1),
            'peak': round(peak, 3),
        })
        print(f'{key:<5} {target:7.1f} {f_src:7.1f} {dur:6.2f} {semitones:+7.2f} '
              f'{f_out:7.1f} {cents_folded:+5.0f} {len(chk)/chk_rate:5.2f} {size_kb:5.1f}{fold_note}')

    out_json = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'susun_8_nada.json')
    with open(out_json, 'w', encoding='utf-8') as fh:
        json.dump(rows, fh, indent=2, ensure_ascii=False)

    worst = max(abs(r['cents_folded']) for r in rows)
    total_kb = sum(r['kb'] for r in rows)
    shift_max = max(abs(r['shift_semitones']) for r in rows)
    print(f'\nselisih nada terburuk (setelah lipat oktaf): {worst:.1f} sen')
    print(f'pergeseran pitch terbesar: {shift_max:.2f} semiton')
    print(f'total ukuran 8 berkas: {total_kb:.1f} KB')
    print(f'rinci: {out_json}')
    return 0 if worst < 50 else 2


if __name__ == '__main__':
    sys.exit(main())
