"""Synthesize Motion Kit's own sound-effect pack (no samples, no licences): whooshes, pop, tick, hit, riser, sparkle, chime.
Usage: python -I make_sfx.py <out_dir>"""
import os
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
rng = np.random.default_rng(7)


def t_axis(sec):
    return np.arange(int(SR * sec)) / SR


def svf_bandpass(x, fc, q=0.7):
    """Band-pass with a centre frequency that can change every sample (state-variable filter)."""
    fc = np.broadcast_to(fc, x.shape)
    low = band = 0.0
    out = np.empty_like(x)
    damp = 1.0 / q
    for i in range(len(x)):
        f = 2 * np.sin(np.pi * min(fc[i], SR * 0.22) / SR)
        high = x[i] - low - damp * band
        band += f * high
        low += f * band
        out[i] = band
    return out


def room(x, sec=0.35, mix=0.12):
    """Short, soft synthetic room so the sounds feel polished, not dry."""
    t = t_axis(sec)
    ir = rng.standard_normal(len(t)) * np.exp(-t * 14)
    ir = sosfilt(butter(2, 5000, "low", fs=SR, output="sos"), ir)
    wet = fftconvolve(x, ir)
    wet = np.concatenate([wet, np.zeros(len(x) + len(ir) - len(wet))])[: len(x) + len(ir)]
    dry = np.concatenate([x, np.zeros(len(ir))])
    wet = wet / (np.abs(wet).max() + 1e-9) * np.abs(x).max()
    return dry * (1 - mix) + wet * mix


def fade(x, a=0.002, b=0.02):
    n1, n2 = int(SR * a), int(SR * b)
    x = x.copy()
    x[:n1] *= np.linspace(0, 1, n1)
    x[-n2:] *= np.linspace(1, 0, n2)
    return x


def finish(x, peak_db=-3.0):
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    x[: int(SR * 0.002)] *= np.linspace(0, 1, int(SR * 0.002))[:, None]
    x[-int(SR * 0.03):] *= np.linspace(1, 0, int(SR * 0.03))[:, None]
    x = x / (np.abs(x).max() + 1e-9) * 10 ** (peak_db / 20)
    return (x * 32767).astype(np.int16)


def pan(x, p):
    """p: -1 (left) … 1 (right), per sample or constant; equal-power."""
    p = np.broadcast_to(p, x.shape)
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1)


def whoosh(sec, peak_at, f0, f1, f2, q=0.9):
    """Air whoosh: filtered noise whose pitch sweeps f0→f1 up to the peak, then f1→f2."""
    t = t_axis(sec)
    k = int(SR * peak_at)
    fc = np.concatenate([np.geomspace(f0, f1, k), np.geomspace(f1, f2, len(t) - k)])
    env = np.concatenate([(np.linspace(0, 1, k)) ** 2.2, np.exp(-np.linspace(0, 1, len(t) - k) * 5.5)])
    n = rng.standard_normal(len(t))
    body = svf_bandpass(n, fc, q) * env
    air = sosfilt(butter(2, 6000, "high", fs=SR, output="sos"), n) * env * 0.18
    return body + air


def write(out, name, x, peak_db=-3.0):
    wavfile.write(os.path.join(out, name + ".wav"), SR, finish(x, peak_db))


def main(out):
    os.makedirs(out, exist_ok=True)
    # line arriving: the peak lands ~70 ms in, so cue it 2 frames before the move starts
    w = whoosh(0.34, 0.07, 500, 3200, 900)
    t = t_axis(0.34)
    write(out, "whoosh-left", pan_room(w, -1 + np.minimum(t * 7, 1.0)))
    write(out, "whoosh-right", pan_room(w, 1 - np.minimum(t * 7, 1.0)))
    write(out, "whoosh-up", pan_room(whoosh(0.34, 0.07, 400, 3800, 1400), 0.0))
    write(out, "whoosh-down", pan_room(whoosh(0.34, 0.07, 2600, 900, 400), 0.0))
    # block leaving: builds up and peaks at the end of the 7-frame exit
    write(out, "whoosh-out", pan_room(whoosh(0.42, 0.24, 700, 2600, 300, 0.8), 0.0), -4)
    # pop: a little pitch-drop blip, for the first word and the dot
    t = t_axis(0.16)
    f = 1500 * np.exp(-t * 32) + 220
    pop = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 26)
    pop += rng.standard_normal(len(t)) * np.exp(-t * 400) * 0.25
    write(out, "pop", room(fade(pop), mix=0.08), -4)
    # tick: tiny click for small lines and word swaps
    t = t_axis(0.07)
    tick = svf_bandpass(rng.standard_normal(len(t)), 3800, 2.5) * np.exp(-t * 90)
    tick += np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 120) * 0.4
    write(out, "tick", room(fade(tick, b=0.01), 0.2, 0.1), -8)
    # hit: deep punchy thump for the ring opening, the burst and the CTA
    t = t_axis(0.7)
    f = 130 * np.exp(-t * 18) + 46
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.5)
    click = sosfilt(butter(2, 2500, "low", fs=SR, output="sos"), rng.standard_normal(len(t))) * np.exp(-t * 70) * 0.6
    hit = np.tanh((body + click) * 1.8)
    write(out, "hit", room(fade(hit), 0.5, 0.1), -2)
    # riser: swelling air for the colour flood (11 frames ≈ 0.37 s), ends where the hit starts
    t = t_axis(0.42)
    env = (t / t[-1]) ** 2.5
    riser = svf_bandpass(rng.standard_normal(len(t)), np.geomspace(300, 5000, len(t)), 0.8) * env
    write(out, "riser", pan_room(riser, 0.0), -6)
    # sparkle: glittery pings for the burst sparks
    t = t_axis(0.8)
    sp = np.zeros(len(t))
    for i in range(14):
        at = int(SR * (0.01 + 0.035 * i + rng.uniform(0, 0.02)))
        fr = rng.uniform(2600, 7000)
        tt = t[: len(t) - at]
        sp[at:] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 28) * (0.85 ** i)
    write(out, "sparkle", pan_room(sp, np.sin(t * 14) * 0.6), -9)
    # chime: soft bell for the logo shine and the closing card
    t = t_axis(1.6)
    chime = sum(a * np.sin(2 * np.pi * fr * t) * np.exp(-t * d) for fr, a, d in [(1046.5, 1, 2.6), (1568, 0.55, 3.4), (2093, 0.35, 4.5), (3136, 0.18, 6)])
    chime *= (1 - np.exp(-t * 400)) * np.minimum(1, (t[-1] - t) / 0.4)
    write(out, "chime", pan_room(chime, 0.0, 0.6, 0.25), -10)
    print("ok", sorted(os.listdir(out)))


def pan_room(x, p, sec=0.35, mix=0.12):
    st = pan(x, p)
    return np.stack([room(st[:, 0], sec, mix), room(st[:, 1], sec, mix)], axis=1)


if __name__ == "__main__":
    main(sys.argv[1])
