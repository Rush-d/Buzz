"""Makes every file in assets/sounds: music and effects are synthesised, the audience is recorded.

    pip install numpy && python3 tools/sounds/build.py [name ...]      needs ffmpeg

The recordings are CC0 (public domain) clips from Freesound, downloaded from the FSD50K dataset:
applause 381358 by FunWithSound, laugh 262979 by Alcappuccino, chuckle 242240 by ehohnke,
gasp 324895 by Adam_N, splat 360942 by gprosser.
"""
import subprocess
import sys
import urllib.request
from pathlib import Path

import numpy as np

R = 44100
OUT = Path(__file__).resolve().parents[2] / 'assets/sounds'
CACHE = Path(__file__).resolve().parent / '.cache'
rng = np.random.default_rng(7)
NOTES = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def hz(note):
    """'F#4' to Hz."""
    return 440 * 2 ** ((NOTES[note[0]] + ('#' in note) + 12 * (int(note[-1]) - 4) - 9) / 12)


def t(sec):
    return np.arange(int(sec * R)) / R


def lowpass(x, cut):
    f = np.fft.rfft(x, len(x) * 2)
    w = np.fft.rfftfreq(len(x) * 2, 1 / R)
    return np.fft.irfft(f / np.sqrt(1 + (w / cut) ** 6))[: len(x)]


def highpass(x, cut):
    return x - lowpass(x, cut)


class Track:
    def __init__(self, sec):
        self.a = np.zeros(int(sec * R))

    def add(self, at, x, vol=1.0):
        i = int(at * R)
        x = x[: len(self.a) - i]
        self.a[i : i + len(x)] += x * vol
        return self

    def room(self, wet=0.2, size=0.9):
        """A small, warm studio."""
        ir = rng.standard_normal(int(size * R)) * np.exp(-t(size) * 6.5 / size)
        ir = highpass(lowpass(ir, 4200), 180)
        ir /= np.sqrt((ir**2).sum())
        n = len(self.a) + len(ir)
        y = np.fft.irfft(np.fft.rfft(self.a, n) * np.fft.rfft(ir, n), n)[: len(self.a)]
        self.a = self.a + wet * y
        return self


# Instruments
def mallet(note, sec=1.4):
    """Soft vibraphone: the show's melody."""
    f, x = hz(note), t(sec)
    y = np.sin(2 * np.pi * f * x) * np.exp(-3.2 * x)
    y += 0.28 * np.sin(2 * np.pi * 4 * f * x) * np.exp(-9 * x)
    y += 0.07 * np.sin(2 * np.pi * 10 * f * x) * np.exp(-28 * x)
    return y * np.minimum(1, x / 0.003)


def pad(notes, sec, attack=0.25, release=0.9, bright=1500):
    """Warm strings: three slightly detuned saws per note."""
    x, y = t(sec), 0
    for n in notes:
        for cents in (-6, 1, 7):
            f = hz(n) * 2 ** (cents / 1200)
            y = y + 2 * ((f * x + rng.random()) % 1) - 1
    env = np.minimum(1, x / attack) * np.minimum(1, (sec - x) / release)
    return lowpass(y / len(notes) / 3, bright) * env


def brass(notes, sec, bright=1900):
    """Rounded brass stab that opens and closes."""
    x = t(sec)
    y = sum(2 * ((hz(n) * 2 ** (c / 1200) * x + rng.random()) % 1) - 1 for n in notes for c in (-4, 4)) / len(notes) / 2
    w = np.exp(-((x - 0.07) ** 2) / 0.02)
    y = lowpass(y, bright * 0.45) * (1 - 0.5 * w) + lowpass(y, bright) * 0.5 * w
    return y * np.minimum(1, x / 0.018) * np.exp(-1.6 * x) * np.minimum(1, (sec - x) / 0.2)


def bass(note, sec=0.5):
    f, x = hz(note), t(sec)
    y = np.sin(2 * np.pi * f * x) + 0.35 * np.sin(4 * np.pi * f * x) + 0.12 * np.sin(6 * np.pi * f * x)
    return y * np.minimum(1, x / 0.006) * np.exp(-3.5 * x) * np.minimum(1, (sec - x) / 0.05)


def thud(f=62, sec=0.35):
    x = t(sec)
    return np.sin(2 * np.pi * (f * x + f * 0.05 * (1 - np.exp(-28 * x)))) * np.exp(-13 * x) * np.minimum(1, x / 0.002)


def brush(sec=0.09):
    return highpass(rng.standard_normal(int(sec * R)), 5500) * np.exp(-t(sec) * 45)


def cymbal(sec=2.2):
    return highpass(rng.standard_normal(int(sec * R)), 4200) * np.exp(-t(sec) * 2.6) * np.minimum(1, t(sec) / 0.004)


def swell(sec=0.9):
    x = t(sec)
    return highpass(rng.standard_normal(len(x)), 3500) * (x / sec) ** 3 * np.minimum(1, (sec - x) / 0.02)


def wood(f=900):
    x = t(0.12)
    return (np.sin(2 * np.pi * f * x) + 0.5 * np.sin(2 * np.pi * f * 2.71 * x)) * np.exp(-60 * x)


# Music. Every sting ends on the same four rising notes, A D E F#, so the show has one tune.
BEAT = 60 / 126


def tune(tr, at, step, vol=0.5, last=1.8):
    for i, n in enumerate(('A4', 'D5', 'E5', 'F#5')):
        tr.add(at + i * step, mallet(n, last if i == 3 else 0.9), vol * (1.15 if i == 3 else 0.9))
    return tr


def opening():
    b, tr = BEAT, Track(5.2)
    tr.add(0, swell(b), 0.05)
    for i, (root, chord) in enumerate((('G2', ['G3', 'B3', 'D4', 'A4']), ('A2', ['A3', 'C#4', 'E4', 'G4']))):
        at = b + i * 2 * b
        tr.add(at, pad(chord, 2 * b + 0.35, 0.05, 0.4), 0.42).add(at, brass(chord, 0.7), 0.3)
        for k in (0, 0.75, 1.5):
            tr.add(at + k * b, bass(root), 0.42)
        for k in range(4):
            tr.add(at + k * b / 2, brush(), 0.07 if k % 2 else 0.04)
        tr.add(at, thud(), 0.5)
    for k, n in enumerate(('D5', 'B4', 'A4', 'B4', 'E5', 'C#5')):
        tr.add(b + k * b / 2, mallet(n, 0.8), 0.3)
    tune(tr, 4 * b, b / 4, 0.42)
    end = 5 * b - b / 4
    tr.add(end, brass(['D4', 'F#4', 'A4', 'D5'], 1.4), 0.42).add(end, pad(['D3', 'A3', 'E4', 'F#4'], 2.3, 0.04, 1.9), 0.5)
    tr.add(end, bass('D2', 1.6), 0.6).add(end, thud(), 0.7).add(end, cymbal(), 0.05)
    return tr.room(0.28, 1.2).a


def round_sting():
    tr = Track(2.6)
    tune(tr, 0, 0.11, 0.5, 2)
    tr.add(0.33, pad(['D3', 'A3', 'E4', 'F#4'], 2.2, 0.03, 1.8), 0.42).add(0.33, bass('D2', 1.4), 0.5)
    tr.add(0.33, thud(), 0.5).add(0.33, cymbal(1.6), 0.03)
    return tr.room(0.28, 1.1).a


def win():
    b, tr = BEAT, Track(6.6)
    steps = (('G2', ['G3', 'B3', 'D4', 'F#4']), ('A2', ['A3', 'C#4', 'E4', 'A4']), ('B2', ['B3', 'D4', 'F#4', 'A4']), ('A2', ['A3', 'E4', 'G4', 'C#5']))
    for i, (root, chord) in enumerate(steps):
        at = i * b
        tr.add(at, brass(chord, 0.75, 2300), 0.42).add(at, pad(chord, b + 0.3, 0.03, 0.3), 0.35).add(at, bass(root), 0.5)
        tr.add(at, thud(), 0.55).add(at + b / 2, brush(), 0.08)
    for k, n in enumerate(('B4', 'D5', 'C#5', 'E5', 'D5', 'F#5', 'E5', 'C#5')):
        tr.add(k * b / 2, mallet(n, 0.9), 0.32)
    tune(tr, 4 * b, b / 4, 0.45)
    end = 5 * b - b / 4
    tr.add(4 * b, swell(b * 0.75), 0.05)
    tr.add(end, brass(['D4', 'F#4', 'A4', 'D5'], 1.8, 2300), 0.5).add(end, pad(['D3', 'A3', 'D4', 'F#4', 'A4'], 3.6, 0.04, 3), 0.6)
    tr.add(end, bass('D2', 2), 0.7).add(end, thud(), 0.8).add(end, cymbal(3), 0.06)
    return tr.room(0.3, 1.4).a


# Effects
def buzz():
    """Studio contestant buzzer: short two-note reed with a button click."""
    x = t(0.5)
    y = sum(np.sign(np.sin(2 * np.pi * f * x)) * v for f, v in ((233.1, 0.5), (349.2, 0.35), (234.6, 0.3)))
    y = lowpass(y, 1700) * np.minimum(1, x / 0.004) * np.where(x < 0.3, 1, np.exp(-(x - 0.3) * 28))
    return Track(0.75).add(0, wood(1500), 0.3).add(0.008, y, 0.6).add(0, thud(90, 0.15), 0.4).room(0.18, 0.5).a


def lock():
    return Track(0.5).add(0, wood(620), 0.5).add(0, thud(110, 0.15), 0.5).add(0.03, mallet('A5', 0.45), 0.35).room(0.12, 0.4).a


def correct():
    tr = Track(1.5).add(0, mallet('A5'), 0.4).add(0.1, mallet('D6'), 0.5).add(0.1, mallet('F#5'), 0.3)
    return tr.add(0.1, pad(['D4', 'A4'], 0.9, 0.03, 0.8), 0.18).room(0.25, 0.8).a


def wrong():
    tr = Track(1.1)
    for at, chord, sec in ((0, ['D3', 'G#3'], 0.3), (0.22, ['C#3', 'G3'], 0.75)):
        tr.add(at, brass(chord, sec, 900), 0.7).add(at, thud(70, 0.25), 0.4)
    return tr.room(0.2, 0.7).a


def tick():
    return Track(0.16).add(0, wood(980), 0.5).a


def hurry():
    """Last seconds: the same tick over a heartbeat."""
    return Track(0.5).add(0, wood(1180), 0.5).add(0, thud(58, 0.3), 0.8).add(0.16, thud(52, 0.3), 0.45).a


def boom():
    x = t(1.9)
    y = lowpass(rng.standard_normal(len(x)), 900) * np.exp(-3.4 * x) * np.minimum(1, x / 0.004)
    y = y + 0.5 * lowpass(rng.standard_normal(len(x)), 5000) * np.exp(-22 * x)
    low = np.sin(2 * np.pi * (34 * x + 3.2 * (1 - np.exp(-9 * x)))) * np.exp(-2.8 * x)
    return np.tanh(Track(2).add(0, y, 1.1).add(0, low, 1.1).room(0.3, 1.3).a)


def clip(num, folder, start, sec, fade_in=0.01, fade_out=0.4):
    CACHE.mkdir(exist_ok=True)
    wav = CACHE / f'{num}.wav'
    if not wav.exists():
        urllib.request.urlretrieve(f'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{folder}/{num}.wav', wav)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(sec), '-i', wav, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).astype(float)
    x = np.arange(len(a)) / R
    return highpass(a, 70) * np.minimum(1, x / fade_in) * np.minimum(1, (x[-1] - x) / fade_out)


# name: (samples, loudness of the loudest 0.3 s in dB, kbit/s). The presenter speaks at about -15 on this scale.
SOUNDS = {
    'opening': (opening, -18, 64),
    'round': (round_sting, -19, 64),
    'win': (win, -18, 64),
    'buzz': (buzz, -16, 64),
    'lock': (lock, -22, 64),
    'correct': (correct, -19, 64),
    'wrong': (wrong, -18, 64),
    'tick': (tick, -30, 64),
    'hurry': (hurry, -23, 64),
    'boom': (boom, -13, 64),
    'applause': (lambda: clip(381358, 'dev', 0, 9.9, 0.05, 1.2), -21, 56),
    'laugh': (lambda: clip(262979, 'dev', 0, 3.5, 0.03, 0.8), -21, 48),
    'chuckle': (lambda: clip(242240, 'dev', 0.1, 1.6), -23, 48),
    'gasp': (lambda: clip(324895, 'dev', 0.78, 1.2, 0.02, 0.3), -22, 48),
    'splat': (lambda: clip(360942, 'dev', 0, 0.5, 0.001, 0.2), -17, 64),
}


def loudest(a):
    n = int(0.3 * R)
    e = np.convolve(np.pad(a, (0, max(0, n - len(a)))) ** 2, np.ones(n) / n, 'valid') if len(a) < 5 * n else np.array([(a[i : i + n] ** 2).mean() for i in range(0, len(a) - n, n // 4)])
    return 10 * np.log10(e.max())


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or SOUNDS:
        make, level, rate = SOUNDS[name]
        rng = np.random.default_rng(7)
        a = make()
        a = a * 10 ** ((level - loudest(a)) / 20)
        a[-400:] *= np.linspace(1, 0, 400)
        over = np.abs(a).max()
        if over > 0.7:  # round off peaks instead of clipping
            a = np.where(np.abs(a) > 0.7, np.sign(a) * (0.7 + 0.25 * np.tanh((np.abs(a) - 0.7) / 0.25)), a)
        f = OUT / f'{name}.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-write_xing', '1', '-b:a', f'{rate}k', f], input=a.astype(np.float32).tobytes(), check=True)
        print(f'{name:9} {len(a) / R:4.1f} s  peak {over:.2f}  {f.stat().st_size / 1000:.0f} KB')
