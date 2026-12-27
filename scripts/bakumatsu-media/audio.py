#!/usr/bin/env python3
"""幕末風雲記の効果音と曲。録音素材は一切使わず、すべて数式の合成で作る（出自がこのファイルだけで完結する）。
使い方:  python3 scripts/bakumatsu-media/audio.py <作業フォルダ> sfx|theme|map|battle   （4つは同時に走らせてよい）
         python3 scripts/bakumatsu-media/audio.py <作業フォルダ> pack                  （m4a にして assets/bakumatsu/audio/ へ）
曲は [末尾0.1秒][本体][頭0.3秒] で書き出す。本体は余韻を頭へ回して作るので、つなぎ目が無い。"""
import json, os, subprocess, sys, zlib
import numpy as np
from scipy import signal
from scipy.io import wavfile
SR = 44100
TAU = 2 * np.pi
WORK, WHAT = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '../../assets/bakumatsu/audio')
rng = np.random.default_rng(zlib.crc32(WHAT.encode()))
def T(d): return np.arange(int(d * SR)) / SR
def ns(d): return rng.standard_normal(int(d * SR))
def flt(x, f, kind, o=2): return signal.sosfilt(signal.butter(o, f, kind, fs=SR, output='sos'), x)
def lp(x, a, o=2): return flt(x, a, 'low', o)
def hp(x, a, o=2): return flt(x, a, 'high', o)
def bp(x, a, b, o=2): return flt(x, [a, b], 'band', o)
def one(x): return x / (np.abs(x).max() + 1e-9)
def st(x, p=0.): return np.stack([x * np.sqrt((1 - p) / 2) * 1.41, x * np.sqrt((1 + p) / 2) * 1.41], 1) if x.ndim == 1 else x
def mix(d, parts):
    o = np.zeros((int(d * SR), 2))
    for t, x, g, p in parts:
        i = int(t * SR); x = st(x, p); n = min(len(x), len(o) - i)
        if n > 0: o[i:i + n] += x[:n] * g
    return o
def ir(d, bright, pre=0.):
    t = T(d * 1.3); h = np.stack([lp(rng.standard_normal(len(t)), bright) * np.exp(-6.9 * t / d) for _ in 'LR'], 1)
    h = np.concatenate([np.zeros((int(pre * SR), 2)), h]); return h / np.sqrt((h ** 2).sum(0))
def rev(x, d=1.2, w=.25, bright=4500):
    h = ir(d, bright, .012); y = np.stack([signal.fftconvolve(x[:, c], h[:, c]) for c in (0, 1)], 1)
    return np.pad(x, ((0, len(y) - len(x)), (0, 0))) + y * w
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------------------------------------------------------- 効果音
def thud(f=70, d=.4, dr=20, n=.3):
    t = T(d); return one(np.sin(TAU * np.cumsum(f * (1 + 1.6 * np.exp(-t * 30))) / SR) * np.exp(-t * dr) + lp(ns(d), 900) * np.exp(-t * 45) * n)
def metal(f0, d, n=16, br=.93):
    t = T(d); o = np.zeros(len(t))
    for i in range(n):
        f = f0 * (1 + i * rng.uniform(.53, .71)) * rng.uniform(.99, 1.01)
        if f < 16000: o += np.sin(TAU * f * t + rng.uniform(0, 6.3)) * np.exp(-t * (5 + i * 1.7 * rng.uniform(.7, 1.3)) / d * 1.1) * br ** i / (1 + i * .12)
    return one(o)
def blade(f0=1450, d=.7, heavy=.5):
    t = T(.06); s = T(.16); return mix(d + .05, [(0, one(hp(ns(.06), 2500) * np.exp(-t * 90)), .9, 0), (0, metal(f0, d), .55, -.15), (.004, metal(f0 * 1.31, d * .8, 12), .35, .2), (.01, one(bp(ns(.16), 3500, 9500) * np.exp(-s * 18)), .28, 0), (0, thud(60, .18, 22), heavy, 0)])
def whoosh(d=.35, a=400, b=3800):
    n = ns(d); t = T(d); o = np.zeros(len(t))
    for i in range(16):
        c = a * (b / a) ** (i / 15); o += bp(n, c * .8, min(c * 1.25, 20000), 1) * np.exp(-((t / d - .55 - .25 * (i / 15 - .5)) / .16) ** 2) * (1 - i / 32)
    return one(o)
def rumble(d, lo=90): return one(lp(ns(d), lo, 3))
def hoofs(d, n=7, v0=.6, v1=1.):
    P = []
    for _ in range(n):
        p = rng.uniform(-.8, .8); t = rng.uniform(0, .15); r = 5.2 * rng.uniform(.93, 1.07); k = 0
        while t < d - .12:
            P.append((t, thud(rng.uniform(75, 120), .14, 34, .8), (v0 + (v1 - v0) * t / d) * rng.uniform(.6, 1) * (1 if k % 3 < 2 else 1.25) * .42, p)); t += (1 / r) * (.26 if k % 3 < 2 else .48); k += 1
    return mix(d, P + [(0, lp(ns(d), 180), .9, 0)])
VOW = [(730, 1150, 2600), (600, 980, 2500), (450, 880, 2450)]
def voice(d, f0, v0, v1, rise, bend):
    t = T(d); f = f0 * (1 + (bend - 1) * np.sin(np.pi * np.clip(t / d, 0, 1) ** .6)) * (1 + .012 * np.sin(TAU * rng.uniform(4, 7) * t + rng.uniform(0, 6))); ph = np.cumsum(f) / SR
    src = 2 * (ph % 1) - 1 + .35 * rng.standard_normal(len(t)) * (.5 + .5 * ((ph % 1) < .4)); o = 0; w = t / d
    for j in range(3):
        for F, e in ((v0[j] * rng.uniform(.93, 1.07), 1 - w), (v1[j] * rng.uniform(.93, 1.07), w)):
            b, a = signal.iirpeak(F, F / (90 + j * 55), fs=SR); o = o + signal.lfilter(b, a, src) * e * [1, .75, .38][j]
    return np.tanh(o * np.minimum(1, t / rise) * np.minimum(1, (d - t) / (d * .35)) * 3) * .5
def crowd(d, n, v=(0, 1)):
    return mix(d + .12, [(rng.uniform(0, .1), voice(d * rng.uniform(.8, 1), rng.uniform(105, 205), VOW[v[0]], VOW[v[1]], rng.uniform(.04, .14), rng.uniform(1.1, 1.4)), rng.uniform(.4, 1) / np.sqrt(n) * 1.6, rng.uniform(-.9, .9)) for _ in range(n)])
def shot(crack=1., body=1., f=95, tail=.5, sharp=5200, dec=26, d=.9):
    """火薬の音。crack=破裂の鋭さ body=低い押し f=低音の高さ tail=野に響く尾"""
    t = T(d); c = one(hp(ns(d), 1200) * np.exp(-t * 210)) * .9 + one(bp(ns(d), 700, sharp) * np.exp(-t * 60)) * .8
    b = np.sin(TAU * np.cumsum(f * (1 + 2.4 * np.exp(-t * 42))) / SR) * np.exp(-t * dec); w = one(lp(ns(d), 1500) * np.exp(-t * 17)) * .5
    x = np.tanh((c * crack + (b + w) * body) * 1.7); y = mix(d + 1.3, [(0, x, 1, 0)] + [(dt, lp(x, fc), g * tail, p) for dt, fc, g, p in ((.13, 1900, .34, -.6), (.27, 1200, .25, .6), (.46, 800, .17, -.3), (.71, 520, .11, .4))])
    return rev(y, 1.5, .16 * tail, 2600)
def gunboom(f=46, dec=5.2, crack=.5, d=1.7, tail=1.):
    t = T(d); b = np.sin(TAU * np.cumsum(f * (1 + 2.6 * np.exp(-t * 26))) / SR) * np.exp(-t * dec); c = one(bp(ns(d), 300, 3600) * np.exp(-t * 34)); r = rumble(d, 210) * np.exp(-t * 3.4)
    x = np.tanh((b * 1.2 + c * crack + r * .75) * 1.8); return rev(mix(d + 1.4, [(0, x, 1, 0), (.21, lp(x, 700), .3 * tail, -.6), (.44, lp(x, 480), .22 * tail, .6), (.8, lp(x, 330), .15 * tail, 0)]), 2.2, .2, 1900)
def brass(m, d, bright=2600, att=.05):
    t = T(d); f = hz(m) * (1 - .02 * np.exp(-t * 40)) * (1 + .003 * np.sin(TAU * 5.2 * t) * np.clip(t * 3 - .6, 0, 1)); ph = np.cumsum(f) / SR; e = np.minimum(1, t / att) * np.minimum(1, (d - t) / .06)
    o = sum(np.sin(TAU * k * ph) * np.exp(-k * hz(m) / (bright * (.35 + .65 * e))) / k ** .35 for k in range(1, 22) if k * hz(m) < 15000); return one(o) * e
def shell_horn(m, d):  # 法螺貝
    t = T(d); f = hz(m) * (1 - .12 * np.exp(-t * 6)) * (1 + .006 * np.sin(TAU * 4.6 * t)); ph = np.cumsum(f) / SR; e = np.minimum(1, t / .16) * np.minimum(1, (d - t) / .3)
    return one(sum(np.sin(TAU * k * ph + .3 * k) * [1, .8, .55, .4, .22, .14, .08][k - 1] for k in range(1, 8)) + bp(ns(d), 300, 1700) * .12) * e
def ks(m, d, damp=.996, bright=5200, pick=.25):
    """弦をはじく音（遅れの輪）"""
    n0 = SR / hz(m); N = int(n0); ex = np.zeros(int(d * SR * 1.02)); k = N; e = lp(rng.uniform(-1, 1, k), bright, 1); p = max(1, int(k * pick)); ex[:k] = e - np.roll(e, p) * .9; a = np.zeros(N + 2); a[0] = 1; a[N] = -damp * .5; a[N + 1] = -damp * .5
    y = signal.lfilter([1.], a, ex); r = (N + .5) / n0; return one(np.interp(np.arange(int(d * SR)) * r, np.arange(len(y)), y)) * np.minimum(1, (d - T(d)) / .06)
def taiko(f=58, d=1.6, hard=.5):
    t = T(d); o = 0
    for k, g, dc in ((1, 1, 4.2), (1.59, .5, 7), (2.14, .32, 9), (2.65, .2, 12), (3.2, .12, 15)): o = o + np.sin(TAU * np.cumsum(f * k * (1 + .35 * np.exp(-t * 28))) / SR) * np.exp(-t * dc) * g
    return one(o + one(lp(ns(d), 1700) * np.exp(-t * 70)) * hard + one(bp(ns(d), 1800, 5200) * np.exp(-t * 160)) * hard * .35)
def shime(f=310, d=.22): t = T(d); return one(sum(np.sin(TAU * f * k * (1 + .2 * np.exp(-t * 60)) * t) * np.exp(-t * (20 + 8 * k)) / k for k in (1, 1.6, 2.3)) + bp(ns(d), 1500, 7000) * np.exp(-t * 60) * .5)
def rim(d=.12): t = T(d); return one(bp(ns(d), 900, 4200) * np.exp(-t * 70) + np.sin(TAU * 1150 * t) * np.exp(-t * 60) * .7)

def sfx():
    X = {}; t8 = T(.8); click = lambda f=2400, d=.05: one(metal(f, d, 8) * np.exp(-T(d) * 60) + hp(ns(d), 3000) * np.exp(-T(d) * 160) * .6)
    X['matchlock'] = np.concatenate([mix(.13, [(0, one(hp(ns(.13), 3500) * np.linspace(.2, 1, int(.13 * SR))), .1, .1)]), shot(.6, 1.15, 78, .75, 3200, 17)])
    X['musket'] = shot(.85, 1., 98, .65, 4300, 23); X['rifle'] = shot(1.15, .8, 118, .8, 7000, 30)
    X['breech'] = mix(2.7, [(0, shot(1.2, .72, 126, .7, 7600, 34), 1, 0), (.42, click(1900, .06), .22, .15), (.52, click(2600, .05), .2, .2)])
    X['repeat'] = mix(3.1, [(k * .27, shot(1.05, .66, 132, .5, 7200, 38, .6), .85, -.1 + k * .1) for k in range(4)] + [(k * .27 + .13, click(2200, .05), .2, .2) for k in range(3)])
    X['cannon'] = gunboom(); X['howitzer'] = mix(3.6, [(0, gunboom(38, 4.2, .3), 1, 0), (.25, one(np.sin(TAU * np.cumsum(np.linspace(520, 300, len(t8))) / SR) * np.sin(np.pi * t8 / .8) + bp(ns(.8), 300, 900) * np.sin(np.pi * t8 / .8) * .5), .07, .3)])
    X['armstrong'] = mix(3.4, [(0, gunboom(58, 6.4, 1.1, 1.5), 1, 0), (.05, whoosh(.75, 900, 6500)[::-1].copy(), .26, .35)])
    X['gatling'] = mix(2.9, [(k * .093 + rng.uniform(0, .006), shot(1., .6, 128, .3, 6500, 42, .4), .62, rng.uniform(-.15, .15)) for k in range(13)] + [(k * .093 + .05, click(1500, .04), .16, 0) for k in range(13)])
    X['broadside'] = mix(4.4, [(k * .11 + rng.uniform(0, .05), gunboom(rng.uniform(42, 54), 5, .6, 1.4), .6, -.8 + k * .32) for k in range(6)])
    G4 = 67; X['bugle'] = rev(mix(1.9, [(a, brass(m, d, 3800, .02), .5, -.1) for a, m, d in ((0, G4, .16), (.18, G4, .16), (.36, 72, .16), (.54, 76, .34), (.92, 72, .16), (1.1, 76, .7))]), 1.2, .2)
    X['horagai'] = rev(mix(2.9, [(0, shell_horn(55, .8), .5, -.15), (.75, shell_horn(62, 1.9), .7, .1), (.77, shell_horn(61.8, 1.9), .4, -.3)]), 2.2, .4)
    X['hoof'] = rev(hoofs(1.3, 5), .8, .1); w = T(.9); X['splash'] = rev(mix(1.1, [(0, one(bp(ns(.9), 500, 6500) * np.exp(-w * 5) * np.minimum(1, w / .04)), .8, 0), (0, thud(90, .3, 14, .9), .7, 0), (.2, one(hp(ns(.7), 2600) * np.exp(-T(.7) * 6)), .3, .3)]), .9, .18)
    X['march'] = rev(mix(1.5, [(k * .36 + rng.uniform(0, .05), thud(rng.uniform(80, 140), .16, 30, 1.3), rng.uniform(.12, .3), rng.uniform(-.8, .8)) for k in range(4) for _ in range(9)] + [(k * .36 + .1, metal(rng.uniform(2600, 4200), .1, 6), .04, rng.uniform(-.6, .6)) for k in range(4) for _ in range(3)] + [(0, shime(240), .3, .2), (.72, shime(240), .3, .2)]), .8, .12)
    X['charge_yell'] = rev(mix(2., [(0, crowd(1.5, 26, (1, 0)), 1, 0), (0, taiko(60, 1.2), .5, 0)]), 1.3, .22)
    X['sword_draw'] = rev(mix(.9, [(0, one(bp(ns(.34), 3200, 11000) * np.linspace(.1, 1, int(.34 * SR)) ** 2), .5, -.2), (.3, metal(2900, .55, 12, .9), .5, .1)]), .9, .2)
    X['clash'] = rev(mix(1.5, [(0, blade(1380, .7, .7), 1, 0), (.23, blade(1720, .5, .4), .7, .3), (.5, blade(1130, .7, .9), .85, -.3), (.1, crowd(.8, 9, (0, 2)), .3, 0)]), 1., .18)
    X['wallhit'] = rev(mix(1.3, [(0, thud(56, .7, 8, .8), 1, 0), (.01, one(bp(ns(.3), 250, 2100) * np.exp(-T(.3) * 20)), .5, .1)] + [(rng.uniform(.08, .6), thud(rng.uniform(170, 420), .09, 50, 1.6), rng.uniform(.08, .25), rng.uniform(-.7, .7)) for _ in range(14)]), 1.1, .2)
    q = T(1.8); X['explode'] = rev(mix(2.1, [(0, thud(44, 1.2, 5, .9), 1, 0), (0, one(bp(ns(.5), 400, 5200) * np.exp(-T(.5) * 13)), .6, 0), (0, rumble(1.8, 260) * np.exp(-q * 3), .9, 0)] + [(rng.uniform(.2, 1.), thud(rng.uniform(200, 500), .08, 55, 1.6), rng.uniform(.05, .16), rng.uniform(-.8, .8)) for _ in range(16)]), 1.6, .22)
    X['collapse'] = rev(mix(3., [(0, thud(42, 1, 5, .8), 1, 0), (0, rumble(2.8, 170) * np.exp(-T(2.8) * 1.2), 1, 0), (.02, one(bp(ns(1.8), 400, 2600) * np.exp(-T(1.8) * 2.2)), .3, 0)] + [(abs(rng.normal(.1, .6)), thud(rng.uniform(70, 220), .25, 22, 1.5), rng.uniform(.15, .6), rng.uniform(-.8, .8)) for _ in range(34)]), 1.4, .2)
    X['rout'] = rev(mix(2., [(0, crowd(1.2, 14, (0, 2)), .6, 0), (.2, hoofs(1.5, 4, .8, .2), .5, 0), (0, metal(210, 1.7, 14, .95), .4, 0)]), 1.3, .22)
    X['drum_rally'] = rev(mix(2.3, [(a, taiko(f, 1.3, .6), g, p) for a, f, g, p in ((0, 56, 1, 0), (.36, 66, .6, .3), (.54, 66, .6, -.3), (.72, 56, .9, 0), (1.08, 56, 1, 0))]), 1.5, .22)
    X['win'] = rev(mix(3.6, [(a, brass(m, d, 3000, .04), g, p) for a, m, d, g, p in ((0, 62, .3, .4, -.2), (.3, 67, .3, .4, -.2), (.6, 69, .3, .4, -.2), (.9, 74, 1.7, .5, -.1), (.9, 69, 1.7, .35, .2), (.9, 62, 1.7, .35, 0), (.9, 50, 1.7, .4, .1))] + [(a, taiko(56, 1.4), .8, 0) for a in (0, .6, .9)] + [(1.3, crowd(1.3, 24, (1, 0)), .55, 0), (.9, metal(420, 2., 18, .96), .12, 0)]), 2., .3)
    X['lose'] = rev(mix(4., [(0, taiko(46, 2.2, .3), 1, 0), (1.3, taiko(44, 2.2, .2), .7, 0), (0, metal(150, 3.4, 16, .95), .35, .1)] + [(a, shell_horn(m, d), .4, p) for a, m, d, p in ((.2, 57, 1.1, -.2), (1.25, 53, 1.1, .2), (2.2, 50, 1.6, 0))]), 2.4, .35)
    def loop(x, f=1.2): n = int(f * SR); r = np.linspace(0, 1, n)[:, None]; y = x[n:].copy(); y[-n:] = y[-n:] * np.sqrt(1 - r) + x[:n] * np.sqrt(r); return y  # つなぎ目の無い環境音
    D = 6.2; X['rain'] = loop(mix(D, [(0, one(bp(ns(D), 900, 9000)), .5, -.6), (0, one(bp(ns(D), 900, 9000)), .5, .6), (0, rumble(D, 300), .25, 0)] + [(rng.uniform(0, D - .1), one(np.sin(TAU * rng.uniform(1800, 5200) * T(.03)) * np.exp(-T(.03) * 160)), rng.uniform(.02, .12), rng.uniform(-.9, .9)) for _ in range(420)]))
    s = T(D); X['wind'] = loop(mix(D, [(0, one(bp(ns(D), 160 + 140 * k, 420 + 260 * k, 1) * (1.1 + np.sin(TAU * (.16 + .07 * k) * s + k * 2))), .6 - .15 * k, [-.5, .5, 0][k]) for k in range(3)]))
    X['crickets'] = loop(mix(D, [(rng.uniform(0, .5) + k * per, one(np.sin(TAU * f * T(.42)) * (np.sin(TAU * 31 * T(.42)) > 0) * np.sin(np.pi * T(.42) / .42)), g, p) for f, per, g, p in ((4300, .86, .3, -.7), (4720, 1.07, .22, .7), (3650, 1.31, .2, .1)) for k in range(int(D / per))]))
    X['ui_click'] = mix(.14, [(0, rim(.12), .6, 0)]); X['ui_ok'] = rev(mix(.9, [(0, ks(74, .8), .4, -.1), (.07, ks(81, .8), .4, .1)]), .9, .2); X['ui_open'] = rev(mix(1.2, [(j * .045, ks(m, .9), .3, -.4 + j * .2) for j, m in enumerate((62, 67, 69, 74, 79))]), 1.1, .25)
    LV = dict(ui_click=.3, ui_ok=.4, ui_open=.4, hoof=.6, march=.6, splash=.7, sword_draw=.6, bugle=.6, horagai=.75, rain=.35, wind=.35, crickets=.2, matchlock=.9, breech=.95)
    head = np.zeros((int(.25 * SR), 2)); head[int(.1 * SR):int(.1 * SR) + 40] = .95; parts = [head]; pos = .25; tab = {}
    for k, x in X.items():
        a = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(2205) / 2205, 'same'))
        if k not in ('rain', 'wind', 'crickets'): e = a > a.max() * .006; n = len(e) - np.argmax(e[::-1]); x = x[:n].copy(); fd = min(int(.12 * SR), n // 3); x[-fd:] *= np.linspace(1, 0, fd)[:, None]
        g = .26 * LV.get(k, 1) / np.sqrt(np.convolve((x ** 2).mean(1), np.ones(4410) / 4410, 'same').max()); x = np.tanh(x * g / .9) * .9
        assert np.isfinite(x).all() and np.abs(x).max() > .03, k
        tab[k] = [round(pos, 3), round(len(x) / SR, 3)]; gap = np.zeros((int(.12 * SR), 2)); parts += [x, gap]; pos += (len(x) + len(gap)) / SR
    json.dump(tab, open(f'{WORK}/sfx.json', 'w')); return np.concatenate(parts)

# ---------------------------------------------------------------- 曲
def shaku(m, d, breath=.3):  # 尺八。しゃくり上げて入り、後ろで揺れる
    t = T(d); vib = np.clip((t - .35) / .5, 0, 1) * .011 * np.sin(TAU * 5. * t); f = hz(m) * (1 - .055 * np.exp(-t * 14)) * (1 + vib); ph = np.cumsum(f) / SR; e = np.minimum(1, t / .07) * np.minimum(1, (d - t) / .16) * (.8 + .2 * np.sin(np.pi * t / d))
    return (np.sin(TAU * ph) + .34 * np.sin(TAU * 2 * ph + .4) + .2 * np.sin(TAU * 3 * ph) + .06 * np.sin(TAU * 4 * ph) + bp(ns(d), max(200, hz(m) * .8), min(9000, hz(m) * 3.4), 1) * breath * (1 + 2.5 * np.exp(-t * 16))) * e * .5
def strings(m, d, bright=1900, att=.35, rel=.5, n=6):
    t = T(d + rel); o = np.zeros((len(t), 2))
    for i in range(n):
        f = hz(m) * (1 + rng.uniform(-.0045, .0045)) * (1 + .0035 * np.sin(TAU * rng.uniform(4.6, 5.8) * t + rng.uniform(0, 6))); ph = np.cumsum(f) / SR + rng.uniform(0, 1); s = 2 * (ph % 1) - 1; o += st(s, rng.uniform(-.75, .75))
    e = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, (d + rel - t) / rel)); o = np.stack([lp(o[:, c], bright) for c in (0, 1)], 1) / n; return o * e[:, None]
def loopmix(L, parts):
    """余韻が末尾を越えたら頭へ回す。だから何度回してもつながる"""
    n = int(L * SR); o = np.zeros((n, 2))
    for t, x, g, p in parts:
        x = st(x, p) * g; i = int(t * SR) % n
        while len(x): k = min(len(x), n - i); o[i:i + k] += x[:k]; x = x[k:]; i = 0
    return o
def wetloop(x, d, w, bright): h = ir(d, bright, .02); n = len(x); F = np.fft.rfft(x, axis=0); hh = np.zeros((n, 2)); hh[:min(n, len(h))] = h[:n]; return x + np.fft.irfft(F * np.fft.rfft(hh, axis=0), n, axis=0) * w
def finish(x, rms):
    x = x - x.mean(0); x = np.tanh(x * rms / np.sqrt((x ** 2).mean()) / .95) * .95; a, c = int(.1 * SR), int(.3 * SR); return np.concatenate([x[-a:], x, x[:c]])
# 譜は (拍, 音, 長さ)。音は MIDI 番号。都節（二・変ホ・ト・イ・変ロ）を軸に、旋律はこの曲のための書き下ろし
def theme():
    b = 60 / 63; L = 48 * b; P = []; at = lambda x: x * b
    CH = [(38, 50, 57, 62), (43, 50, 55, 62), (46, 53, 58, 62), (45, 52, 57, 61), (38, 53, 57, 62), (43, 55, 58, 62), (39, 51, 55, 58), (45, 52, 57, 64), (46, 53, 58, 65), (41, 53, 57, 60), (43, 50, 58, 62), (45, 57, 61, 64)]
    for i, c in enumerate(CH):
        big = i >= 8
        for j, m in enumerate(c): P.append((at(i * 4), strings(m, 4 * b, 2600 if big else 1500 + 60 * i, .7), .5 if j else .62, 0))
        for k in range(8): P.append((at(i * 4 + k * .5), ks((c[1] + 12, c[2] + 12, c[3] + 12, c[2] + 12)[k % 4] + (12 if k == 5 else 0), 2.2, .9965, 3600), .17 + .05 * (k == 0), -.35 + .1 * k))
        P.append((at(i * 4), taiko(50, 2.2, .3), .55 if big or i % 2 == 0 else .3, 0))
        if big: P += [(at(i * 4 + x), taiko(62, 1.4, .5), g, p) for x, g, p in ((2, .35, .3), (3, .3, -.3), (3.5, .38, .2))]
    mel = [(4, 74, 2), (6, 75, .5), (6.5, 74, 1), (7.5, 70, .5), (8, 69, 3), (12, 67, 1), (13, 69, 1), (14, 70, 1), (15, 69, .5), (15.5, 64, .5), (16, 65, 1.5), (17.5, 69, .5), (18, 74, 2), (20, 77, 1.5), (21.5, 75, .5), (22, 74, 2), (24, 70, 1), (25, 69, .5), (25.5, 67, .5), (26, 63, 2), (28, 64, 1), (29, 69, 3)]
    P += [(at(t), shaku(m, d * b + .12), .5, -.12) for t, m, d in mel]
    big = [(32, 74, 1.5), (33.5, 75, .5), (34, 77, 2), (36, 81, 1.5), (37.5, 79, .5), (38, 77, 2), (40, 79, 1), (41, 77, .5), (41.5, 75, .5), (42, 74, 2), (44, 73, 1), (45, 76, 1), (46, 69, 2)]
    P += [(at(t), strings(m, d * b, 3600, .12, .35, 8), .72, 0) for t, m, d in big] + [(at(t), brass(m - 12, d * b, 1700, .09), .24, .25) for t, m, d in big]
    return finish(wetloop(loopmix(L, P), 2.6, .32, 3200), .105)
def map_():
    b = 60 / 76; L = 64 * b; P = []; at = lambda x: x * b
    CH = [(38, 57, 62), (43, 58, 62), (41, 57, 60), (45, 57, 64), (46, 58, 62), (43, 55, 62), (39, 55, 58), (45, 57, 61)] * 2
    PAT = [(0, 0, .3), (.5, 2, .2), (1, 1, .22), (1.75, 2, .16), (2, 3, .26), (2.5, 2, .17), (3, 1, .22), (3.5, 4, .18)]
    for i, c in enumerate(CH):
        n = [c[0] + 24, c[1] + 12, c[2] + 12, c[1] + 24, c[2] + 24]
        for x, k, g in PAT: P.append((at(i * 4 + x), ks(n[k] if i % 4 != 3 or x < 2 else n[(k + 1) % 5], 2.4, .9968, 3000), g, (-.4, .1, .35, -.1, .45)[k]))
        P.append((at(i * 4), ks(c[0], 3.2, .998, 1400), .32, 0))
        for m in c: P.append((at(i * 4), strings(m if m > 45 else m + 12, 4 * b, 1000, 1.1, .9), .2, 0))
        if i % 2 == 0: P.append((at(i * 4), taiko(52, 1.8, .2), .22, 0))
        P.append((at(i * 4 + 3), rim(), .06, .5))
    mel = [(8, 69, 2), (10, 70, .5), (10.5, 69, .5), (11, 65, 1), (12, 64, 3), (20, 62, 1), (21, 63, 1), (22, 67, 2), (24, 67, 1.5), (25.5, 63, .5), (26, 62, 2), (28, 61, 1), (29, 57, 3), (40, 74, 2), (42, 72, 1), (43, 69, 1), (44, 69, 1), (45, 64, 3), (48, 70, 1.5), (49.5, 74, .5), (50, 74, 2), (52, 75, .5), (52.5, 74, .5), (53, 70, 1), (54, 67, 2), (56, 63, 2), (58, 67, 1), (59, 70, 1), (60, 69, 3.5)]
    P += [(at(t), shaku(m, d * b + .1, .35), .3, .1) for t, m, d in mel]
    return finish(wetloop(loopmix(L, P), 2.4, .34, 2800), .075)
def battle():
    b = 60 / 132; L = 96 * b; P = []; at = lambda x: x * b
    ROOT = [38, 38, 43, 45, 38, 46, 43, 45, 38, 41, 43, 45] * 2; DR = [taiko(54, 1.3, .7), taiko(66, 1., .7), shime(), shime(350), rim()]
    for i, r in enumerate(ROOT):
        full = i >= 4; hi = 8 <= i < 12 or i >= 20
        for x, k, g, p in ((0, 0, .9, 0), (1.5, 0, .55, 0), (2, 1, .6, .3), (2.5, 1, .45, -.3), (3, 0, .75, 0), (3.5, 1, .5, .3)): P.append((at(i * 4 + x), DR[k], g * (.92 if full else .75), p))
        for k in range(16):
            if full or k % 2 == 0: P.append((at(i * 4 + k * .25), DR[2 + (k % 4 == 2)], (.2 if k % 4 == 0 else .1), .45))
        if i % 4 == 3: P += [(at(i * 4 + 3 + k * .25), DR[1], .4 + .12 * k, -.4 + .25 * k) for k in range(4)]
        for k in range(8):
            m = r + (0, 0, 12, 0, 0, 13, 12, 7)[k]; P.append((at(i * 4 + k * .5), strings(m, b * .3, 2200, .012, .09, 5), .8 if k % 4 == 0 else .55, 0))
        if full:
            for k, o in ((0, 24), (.75, 24), (1, 25), (1.5, 31), (2, 29), (2.75, 25), (3, 24), (3.5, 19)): P.append((at(i * 4 + k), ks(r + o, .5, .985, 8000, .12), .3, -.35))
        if i % 4 == 0: P.append((at(i * 4), metal(330, 2.6, 18, .96), .1, .2))
        if hi:
            for m in (r + 12, r + 19, r + 24): P.append((at(i * 4), strings(m, 4 * b, 2400, .15, .3), .36, 0))
    mel = [(16, 62, 3), (19, 63, .5), (19.5, 62, .5), (20, 58, 2), (22, 62, 2), (24, 67, 3), (27, 65, 1), (28, 64, 2), (30, 57, 2), (32, 62, 1.5), (33.5, 67, .5), (34, 69, 2), (36, 72, 1.5), (37.5, 70, .5), (38, 69, 2), (40, 70, 1), (41, 69, .5), (41.5, 67, .5), (42, 62, 2), (44, 61, 2), (46, 64, 2)]
    for off in (0, 48):
        for t, m, d in mel: P += [(at(t + off), brass(m, d * b * .96, 2400, .04), .42, -.2), (at(t + off), brass(m - 12, d * b * .96, 1500, .05), .3, .25)] + ([(at(t + off), strings(m + 12, d * b, 4200, .05, .2, 8), .5, 0)] if t >= 32 or off else [])
    return finish(wetloop(loopmix(L, P), 1.7, .22, 3000), .12)

# ---- 絵巻の曲（30秒・繰り返さない）。場面は6秒ごと、題字は24.8秒に入るので、そこへ山を合わせる ----
def cue(kind):
    b = .75; P = []; at = lambda x: x * b  # 8拍 = 1場面
    def pad(t, ms, d, br, g, a=.8): P.extend((at(t), strings(m, d * b, br, a, 1.1), g, 0) for m in ms)
    def lead(l, g=.42, br=.32, up=0): P.extend((at(t), shaku(m + up, d * b + .1, br), g, -.1) for t, m, d in l)
    def hit(t, g=1., f=50): P.extend([(at(t), taiko(f, 2.6, .5), .95 * g, 0), (at(t) + .012, taiko(f * 1.3, 1.6, .6), .5 * g, .25), (at(t), metal(210, 3.2, 18, .97), .1 * g, -.2)])
    def roll(t0, t1, f=62, g=.5):
        x, k = t0, 0
        while x < t1: q = (x - t0) / (t1 - t0); P.append((at(x), taiko(f, .8, .5), g * (.25 + .75 * q), .3 * (-1) ** k)); x += .5 - .32 * q; k += 1
    if kind == 'tense':
        pad(0, (38, 50, 57), 16, 900, .5, 2.); pad(8, (51,), 8, 1300, .2, 3.); pad(16, (39, 51, 58), 8, 1300, .5); pad(24, (45, 57, 61, 64), 8.8, 1900, .5, 1.5); pad(33, (38, 50, 57, 62), 7, 1700, .55, .06)
        for i in range(8): P += [(at(i * 4 + x), taiko(50, 1.5, .25), g * (.7 + .05 * i), 0) for x, g in ((0, .6), (.5, .34))]
        for k in range(16, 66): P.append((at(k * .5), ks((62, 63, 69, 63, 62, 67, 63, 57)[k % 8] + (0, 1, -1)[(k // 16) % 3 if k > 47 else 0], 1.4, .994, 4200, .14), .12 + .003 * k, -.35 + .1 * (k % 8)))
        lead([(9, 74, 1.5), (10.5, 75, .5), (11, 74, 3), (17, 70, 1), (18, 69, .5), (18.5, 67, .5), (19, 63, 3.5), (25, 69, 1), (26, 70, 1), (27, 73, 1), (28, 76, 3)]); roll(28.5, 32.8); hit(33.05); lead([(34.5, 74, 1), (35.5, 75, .5), (36, 74, 3)], .3)
    if kind == 'sorrow':
        for i, c in enumerate([(38, 57, 62), (46, 58, 62), (43, 55, 62), (39, 55, 58), (45, 57, 61), (46, 58, 65), (43, 58, 62), (45, 57, 64), (38, 57, 62)]):
            pad(i * 4, c, 4 if i < 8 else 7.5, 1100 + 90 * i, .36, 1.); [P.append((at(i * 4 + x), ks(c[k % 3] + 12 * (1 + (k > 2)), 2.8, .997, 2600), .2 - .012 * k, -.4 + .16 * k)) for k, x in enumerate((0, .5, 1, 1.5, 2.5) if i < 8 else (0, .6, 1.3, 2.1))]
        lead([(2, 69, 2), (4, 70, 1.5), (5.5, 69, .5), (6, 65, 2), (9, 67, 1), (10, 69, .5), (10.5, 67, .5), (11, 63, 1), (12, 62, 3.5), (17, 64, 1), (18, 69, 2), (20, 74, 2.5), (22.5, 72, .5), (23, 70, 1), (24, 74, 1.5), (25.5, 75, .5), (26, 74, 1), (27, 70, 1), (28, 69, 3.5), (33, 74, 1), (34, 70, 1), (35, 69, 3.6)], .5)
        P.extend((at(x), taiko(46, 2.8, .12), .42, 0) for x in (0, 8, 16, 24, 33)); P.extend((at(t), strings(m, d * b, 2600, .4, .8, 8), .34, 0) for t, m, d in ((20, 74, 4), (24, 74, 4), (28, 73, 4)))
    if kind == 'grand':
        CH = [(38, 50, 57, 62), (43, 55, 58, 62), (46, 53, 58, 65), (41, 53, 57, 60), (43, 55, 58, 67), (39, 51, 58, 63), (46, 58, 62, 65), (45, 57, 61, 64)]
        for i, c in enumerate(CH): pad(i * 4, c, 4, 1300 + 190 * i, .34 + .03 * i, .5); [P.append((at(i * 4 + k * .5), ks(c[(1, 2, 3, 2)[k % 4]] + 12, 2., .9965, 3600), .15, -.35 + .1 * k)) for k in range(8)]; P.append((at(i * 4), taiko(50, 2.2, .35), .4 + .06 * i, 0))
        lead([(4, 74, 2), (6, 75, .5), (6.5, 74, 1), (7.5, 70, .5), (8, 69, 3), (12, 72, 1), (13, 74, 1), (14, 77, 1.8)], .5)
        for t, m, d in ((16, 74, 1.5), (17.5, 75, .5), (18, 79, 2), (20, 77, 1), (21, 75, 1), (22, 74, 2), (24, 77, 1.5), (25.5, 79, .5), (26, 81, 2), (28, 79, 1), (29, 76, 1), (30, 73, 2.6)): P += [(at(t), strings(m, d * b, 3600, .1, .35, 8), .6, 0), (at(t), brass(m - 12, d * b, 1700, .09), .2 + (t > 23) * .08, .25)]
        for i in (4, 5, 6, 7): P += [(at(i * 4 + x), taiko(64, 1.3, .5), g, p) for x, g, p in ((2, .35, .3), (3, .3, -.3), (3.5, .38, .2))]
        roll(29.5, 32.8); hit(33.05, 1.05); pad(33, (38, 50, 57, 62, 66), 6.6, 2900, .42, .05); P.append((at(33), strings(74, 6 * b, 3800, .08, .8, 8), .5, 0)); P.append((at(33), brass(62, 4 * b, 1700, .06), .26, .2))
    if kind == 'night':
        pad(0, (38, 45), 24, 700, .42, 3.); pad(12, (51,), 12, 900, .16, 3.)
        for t, m, g in ((1, 38, .5), (2.5, 50, .3), (2.75, 51, .3), (5, 45, .4), (8, 38, .5), (9.5, 57, .3), (10, 58, .3), (10.5, 57, .3), (13, 43, .4), (14.5, 51, .3), (16, 38, .5), (17, 50, .34), (17.5, 51, .34), (18, 57, .36), (19, 58, .36), (20, 57, .38), (21, 62, .4), (22, 63, .42), (23, 63, .44)): P.append((at(t), ks(m, 3., .9972, 2600, .1), g, -.2))
        lead([(4, 69, 1.5), (5.5, 70, .5), (6, 69, 2), (11, 63, 1), (12, 62, 3), (19, 74, 1), (20, 75, 3)], .3, .5); P.extend((at(x), rim(), .1 + x * .006, .4) for x in range(8, 24, 2)); P.extend((at(16 + x * .5), taiko(48, 1.1, .3), .16 + .025 * x, 0) for x in range(16))
        hit(24.1)  # 踏み込み
        for i in range(17):
            P += [(at(24 + i * .5), taiko(54 if i % 4 else 48, 1., .6), .62 if i % 2 == 0 else .4, 0), (at(24 + i * .5 + .25), shime(), .18, .4)] + [(at(24 + i * .5 + k * .25), ks((62, 63, 69, 70, 69, 63)[(i * 2 + k) % 6] + (12 if i > 9 else 0), .5, .985, 8000, .12), .3, -.35) for k in (0, 1)]
        for t, m, d in ((25, 62, 1), (26, 63, 1), (27, 67, 1), (28, 70, 1.5), (29.5, 69, .5), (30, 73, 2.6)): P.append((at(t), strings(m, d * b, 3000, .06, .2, 8), .7, 0))
        hit(33.05); pad(33, (38, 50, 57, 62), 6.6, 1500, .5, .06); lead([(35, 69, 1), (36, 74, 3)], .3)
    if kind in ('war', 'war2'):
        b = .375; w2 = kind == 'war2'; ks0 = -2 if w2 else 0; DR = [taiko(54, 1.3, .7), taiko(66, 1., .7), shime(), shime(350)]  # 16拍 = 1場面
        ROOT = [38, 38, 39, 38, 43, 41, 39, 45, 38, 43, 46, 45, 43, 39, 41, 45] if w2 else [38, 38, 38, 45, 38, 46, 43, 45, 38, 41, 43, 45, 46, 43, 39, 45]; GR = ((0, .95), (3, .7), (6, .8), (8, .55), (11, .7), (14, .6)) if w2 else ((0, .95), (4, .5), (6, .7), (8, .85), (10, .5), (12, .7), (14, .55))
        for i, r in enumerate(ROOT):
            q = i / 15; r += ks0
            for x, g in GR: P.append((at(i * 4 + x * .25), DR[0 if x % 8 in (0, 3, 6) else 1], g * (.6 + .4 * q), 0 if x % 8 == 0 else .25 * (-1) ** x))
            for k in range(8): P.append((at(i * 4 + k * .5), DR[2 + (k % 4 == 2)], .1 + .1 * q + .06 * (k % 4 == 0), .45)); P.append((at(i * 4 + k * .5), strings(r + (0, 12, 0, 13, 0, 12, 7, 12)[k], b * .36, 1500 + 900 * q, .012, .1, 5), .5 + .28 * (k % 4 == 0), 0))
            if i > 3: [P.append((at(i * 4 + k), ks(r + o, .5, .985, 8000, .12), .26, -.35)) for k, o in ((0, 24), (.75, 24), (1, 25), (1.5, 31), (2, 29), (2.75, 25), (3, 24), (3.5, 19))]
            if i % 4 == 0: P.append((at(i * 4), metal(330, 2.6, 18, .96), .12, .2)); P.append((at(i * 4), taiko(46, 2., .5), .7, 0))
            if i > 7: [P.append((at(i * 4), strings(m, 4 * b, 2300, .1, .3), .3, 0)) for m in (r + 12, r + 19, r + 24)]
        mel = [(16, 57, 2), (18, 58, 1), (19, 57, 1), (20, 62, 3), (23, 63, 1), (24, 62, 1.5), (25.5, 58, .5), (26, 57, 2), (28, 55, 1), (29, 57, 1), (30, 51, 2), (32, 62, 2), (34, 63, 1), (35, 67, 1), (36, 65, 2), (38, 63, 2), (40, 67, 1.5), (41.5, 65, .5), (42, 63, 2), (44, 64, 2), (46, 69, 2), (48, 70, 2), (50, 69, 1), (51, 67, 1), (52, 67, 2), (54, 63, 2), (56, 62, 1), (57, 63, 1), (58, 67, 2), (60, 69, 2), (62, 73, 3)] if w2 else [(16, 62, 3), (19, 63, .5), (19.5, 62, .5), (20, 58, 2), (22, 62, 2), (24, 67, 3), (27, 65, 1), (28, 64, 2), (30, 57, 2), (32, 62, 1.5), (33.5, 67, .5), (34, 69, 2), (36, 72, 1.5), (37.5, 70, .5), (38, 69, 2), (40, 70, 1), (41, 69, .5), (41.5, 67, .5), (42, 62, 2), (44, 64, 1), (45, 67, 1), (46, 69, 2), (48, 74, 3), (51, 75, .5), (51.5, 74, .5), (52, 70, 2), (54, 74, 2), (56, 75, 1.5), (57.5, 74, .5), (58, 70, 2), (60, 73, 2), (62, 76, 3)]
        for t, m, d in mel: P += [(at(t), brass(m + ks0, d * b * .96, 2300, .04), .36, -.2), (at(t), brass(m - 12 + ks0, d * b * .96, 1500, .05), .3, .25)] + ([(at(t), strings(m + 12 + ks0, d * b, 4000, .05, .2, 8), .46, 0)] if t >= 32 else [])
        roll(61, 65.6, 66, .6); hit(66.1, 1.15); pad(66, [m + ks0 for m in (38, 50, 57, 62, 69)], 12, 2400, .42, .05); P.append((at(66), brass(62 + ks0, 7 * b, 1900, .05), .3, .2)); P.append((at(66), brass(50 + ks0, 7 * b, 1400, .05), .3, -.2))
        P.extend((at(66 + x), taiko(50, 2., .3), g, 0) for x, g in ((4, .5), (6, .3), (8, .42)))
    x = rev(mix(30, P), 2.4, .3, 3000)[:30 * SR]; q = int(1.6 * SR); x[-q:] *= np.linspace(1, 0, q)[:, None] ** 1.4
    return np.tanh(x * {'war': .13, 'war2': .13, 'grand': .11, 'tense': .1, 'night': .1, 'sorrow': .085}[kind] / np.sqrt((x ** 2).mean()) / .95) * .95

if WHAT == 'pack':
    os.makedirs(OUT, exist_ok=True); meta = {'marker': .1, 's': json.load(open(f'{WORK}/sfx.json')), 'bgm': {}}
    for n in ('sfx', 'theme', 'map', 'battle'):
        sr, x = wavfile.read(f'{WORK}/{n}.wav')
        if n != 'sfx': meta['bgm'][n] = round(len(x) / sr - .4, 5)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{WORK}/{n}.wav', '-c:a', 'aac', '-b:a', '112k' if n == 'sfx' else '128k', '-movflags', '+faststart', f'{OUT}/{n}.m4a'], check=True)
    json.dump(meta, open(f'{OUT}/audio.json', 'w'), separators=(',', ':')); print({k: v for k, v in meta['bgm'].items()}, len(meta['s']), '音')
else:
    x = {'sfx': sfx, 'theme': theme, 'map': map_, 'battle': battle, **{'cue-' + k: (lambda k=k: cue(k)) for k in ('tense', 'sorrow', 'grand', 'night', 'war', 'war2')}}[WHAT](); assert np.isfinite(x).all(); wavfile.write(f'{WORK}/{WHAT}.wav', SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    print(WHAT, round(len(x) / SR, 2), '秒 最大', round(float(np.abs(x).max()), 2), 'RMS', round(float(np.sqrt((x ** 2).mean())), 3))
