"""Synthesises the spin-wheel sounds (same recipes as the website's Web Audio engine). Run: python3 scripts/make-sounds.py"""
import math, random, struct, wave
from pathlib import Path

RATE = 22050
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'sounds'
random.seed(7)


def buf(seconds): return [0.0] * int(RATE * seconds)
def midi(n): return 440 * 2 ** ((n - 69) / 12)


def tone(b, freq, at, dur, peak, kind='triangle', glide=None):
    phase = 0.0
    for i in range(int(dur * RATE)):
        j = int(at * RATE) + i
        if j >= len(b): break
        x = i / (dur * RATE)
        f = freq * (glide / freq) ** x if glide else freq
        phase = (phase + f / RATE) % 1
        if kind == 'sine': v = math.sin(2 * math.pi * phase)
        elif kind == 'square': v = 1.0 if phase < 0.5 else -1.0
        elif kind == 'saw': v = 2 * phase - 1
        else: v = 4 * abs(phase - 0.5) - 1
        env = min(1.0, i / (0.012 * RATE)) * (1 - x) ** 2
        b[j] += v * peak * env


def noise(b, at, dur, peak, start, end):
    """Noise through a one-pole band that sweeps from `start` to `end` Hz."""
    low = slow = 0.0
    for i in range(int(dur * RATE)):
        j = int(at * RATE) + i
        if j >= len(b): break
        x = i / (dur * RATE)
        cut = start * (end / start) ** x
        a = 1 - math.exp(-2 * math.pi * cut / RATE)
        n = random.uniform(-1, 1)
        low += a * (n - low); slow += a * 0.25 * (low - slow)
        env = min(1.0, i / (max(0.01, dur / 6) * RATE)) * (1 - x) ** 1.5
        b[j] += (low - slow) * peak * env * 2


def save(name, b):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / (name + '.wav')), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v)) * 32000)) for v in b))


b = buf(0.06); tone(b, 1400, 0, 0.035, 0.3, 'square', 760); noise(b, 0, 0.02, 0.2, 3000, 1500); save('tick', b)
b = buf(0.08); tone(b, 520, 0, 0.06, 0.4, 'triangle', 780); save('click', b)
b = buf(1.0); noise(b, 0, 0.9, 0.55, 250, 2400); tone(b, 110, 0, 0.5, 0.18, 'saw', 330); save('whoosh', b)

def fanfare(notes, total, coins=False):
    b = buf(total)
    for i, n in enumerate(notes):
        tone(b, midi(n), i * 0.085, 0.3, 0.3); tone(b, midi(n + 12), i * 0.085, 0.2, 0.08, 'sine')
    end = len(notes) * 0.085
    for i, d in enumerate((0, 0.07, 0.14)): tone(b, midi(96 + i * 2), end + d, 0.5, 0.14, 'sine')
    noise(b, end, 0.5, 0.12, 5000, 9000)
    if coins:
        for i in range(9): tone(b, 2000 + random.random() * 1800, end + 0.1 + i * 0.07, 0.12, 0.12, 'sine', 3200)
    return b

save('win', fanfare([72, 76, 79, 84], 1.1))
save('bigwin', fanfare([72, 76, 79, 84, 88, 91, 96], 1.6, coins=True))
b = buf(1.4)
for f, d in ((311, 0), (293, 0.26), (277, 0.52)): tone(b, f, d, 0.3, 0.2, 'saw', f * 0.97)
tone(b, 196, 0.78, 0.55, 0.2, 'saw', 160); save('lose', b)
b = buf(0.8)
for i, n in enumerate((76, 79, 83, 88, 91)): tone(b, midi(n), i * 0.06, 0.35, 0.2, 'sine')
save('chime', b)
