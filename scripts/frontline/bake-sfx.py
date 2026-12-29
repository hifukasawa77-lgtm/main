"""効果音を焼く。合成した層＋打楽器の実音（VSCO 2 CE, CC0）を重ね、1本の sfx.mp3 と位置表 sfx.json にする。
  python3 bake-sfx.py <VSCO-2-CE のフォルダ>"""
import sys, os, json, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; SRC = sys.argv[1]; OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../assets/frontline/audio')) + '/'; r = np.random.default_rng(3)
T = lambda d: np.arange(int(d * SR)) / SR
def flt(x, k, f, o=2): return sosfilt(butter(o, f, k, fs=SR, output='sos'), x)
def ns(d, lo=None, hi=None, o=2):
    x = r.standard_normal(int(d * SR))
    if lo and hi: return flt(x, 'band', [lo, hi], o)
    return flt(x, 'high', lo, o) if lo else flt(x, 'low', hi, o) if hi else x
def ex(d, k, a=.0005): t = T(d); return np.exp(-t * k) * np.minimum(1, t / a)
def swp(d, f0, f1, k): t = T(d); f = f1 + (f0 - f1) * np.exp(-t * k); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def nz(x, p=1): return x / (np.abs(x).max() + 1e-9) * p
def mix(*a):  # (音, 大きさ, 開始秒)
    n = max(int(o * SR) + len(x) for x, g, o in a); y = np.zeros(n)
    for x, g, o in a: k = int(o * SR); y[k:k + len(x)] += x * g
    return y
def smp(p, rate=1, d=2):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC + '/' + p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; a = np.frombuffer(b, np.float32).copy(); k = np.argmax(np.abs(a) > np.abs(a).max() * .05); a = a[max(0, k - 20):]; a = np.interp(np.arange(0, len(a) - 1, rate), np.arange(len(a)), a)[:int(d * SR)]; k = min(1500, len(a)); a[-k:] *= np.linspace(1, 0, k); return nz(a)
def tail(d, k, f0, f1, ec=()):  # 野外の残響: 高い音から先に消える
    n = int(d * SR); t = np.arange(n) / SR; x = r.standard_normal(n); y = np.zeros(n); W = 2048; hop = 512; w = np.hanning(W)
    for i in range(0, n - W, hop): fc = f1 + (f0 - f1) * np.exp(-i / SR * 3.2); X = np.fft.rfft(x[i:i + W] * w); fr = np.fft.rfftfreq(W, 1 / SR); y[i:i + W] += np.fft.irfft(X / (1 + (fr / fc) ** 2) * (fr > 60)) * w
    e = np.exp(-t * k) * np.minimum(1, t / .012)
    for o, g, wd in ec: e += g * np.exp(-((t - o) / wd) ** 2 * (t < o)) * np.exp(-(t - o).clip(0) * 9) * (t > o - wd * 2)
    return nz(y) * e
DR = 'VSCO 1 Percussion/drums/'; import glob
fd = lambda p: [os.path.relpath(x, SRC) for x in sorted(glob.glob(SRC + '/' + p))]
BD = fd(DR + 'bass/*fff*') or fd(DR + 'bass/*ff*'); SN = fd(DR + 'snare/drum3_marching/snare3_fff*'); TK = fd(DR + 'other/ethnic/giant/mallet/*ff*')
S = {}
def add(n, *v): S[n] = [np.asarray(x, float) for x in v]
def shot(body, bright, low, dur, tl, ring=0, v=0):
    c = nz(ns(.004, 1800)) * ex(.004, 500, .0001); b = nz(ns(dur, None, bright)) * ex(dur, 26 / body); b2 = nz(ns(dur, 300, 2600)) * ex(dur, 13 / body); th = swp(.22, 190 * low, 46 * low, 34) * ex(.22, 17); bd = smp(BD[v % len(BD)], 1.5 * low, .3) * ex(.3, 8, .0002)[:int(.3 * SR)][:len(smp(BD[v % len(BD)], 1.5 * low, .3))]; sn = smp(SN[v % len(SN)], .72 * low, .16)
    x = mix((c, .9, 0), (b, 1, 0), (b2, .55, .002), (th, .95, 0), (bd, .7, 0), (sn, .3, .001)); x = np.tanh(x * 2.4); m = nz(ns(.03, 2400, 7000)) * ex(.03, 130); t = tail(tl, 3.4, 3200 * bright / 8000, 420, ((.13, .28, .03), (.31, .2, .05)))
    a = [(x, 1, 0), (t, .34, .012), (m, .1, .035), (m, .08, .062)]
    if ring: q = T(.3); a.append((np.sin(2 * np.pi * ring * q) * np.exp(-q * 22), .05, .02))
    return nz(np.tanh(mix(*a) * 1.25), .92)
add('ar', *[shot(1.1, 7600, 1, .24, .95, 2750, i) for i in range(3)]); add('smg', *[shot(.75, 8800, 1.22, .18, .6, 3300, i) for i in range(3)]); add('lmg', *[shot(1.35, 6600, .88, .28, 1.05, 2100, i) for i in range(3)]); add('sg', *[shot(2, 5600, .74, .42, 1.4, 0, i) for i in range(2)]); add('dmr', *[shot(1.7, 7400, .84, .34, 1.5, 2400, i) for i in range(2)]); add('sr', *[shot(2.5, 6800, .68, .5, 2.2, 1700, i) for i in range(2)]); add('pis', *[shot(.65, 9000, 1.36, .15, .5, 3900, i) for i in range(3)])
def sup(l): return nz(mix((nz(ns(.09, 250, 3200)) * ex(.09, 46, .001), 1, 0), (swp(.1, 210 * l, 80, 40) * ex(.1, 38), .7, 0), (nz(ns(.03, 3000, 8000)) * ex(.03, 150), .3, .028), (nz(ns(.25, None, 900)) * ex(.25, 16, .004), .22, .01)), .6)
add('sup', *[sup(1 + .1 * i) for i in range(3)])
def far(l): return nz(mix((tail(1.5, 3, 900, 260, ((.2, .5, .05), (.45, .3, .08))), 1, 0), (swp(.2, 130 * l, 48, 20) * ex(.2, 15, .004), .8, 0)), .7)
add('far', *[far(1 + .12 * i) for i in range(3)])
def boom(s, d):
    c = nz(ns(.01, 900)) * ex(.01, 300, .0001); b = nz(ns(d, None, 1500 / s)) * ex(d, 4.6 / s, .001); lo = swp(d, 95 / s, 27, 6) * ex(d, 3.4 / s, .002); tk = smp(TK[int(s * 3) % len(TK)], .62, 1.2); cr = np.zeros(int(d * SR))
    for _ in range(int(70 * s)): i = int((r.random() ** 1.5) * .8 * d * SR); q = nz(ns(.02, 1200, 6000)) * ex(.02, 220) * r.uniform(.05, .4); q = q[:len(cr) - i]; cr[i:i + len(q)] += q
    return nz(np.tanh(mix((c, .8, 0), (b, 1.2, 0), (lo, 1.4, 0), (tk, .8, 0), (cr, .28, .1), (tail(d, 1.9, 1700, 200, ((.4, .3, .08), (.8, .2, .1))), .55, .05)) * 1.9), .96)
add('boom', boom(1, 2.4), boom(1.15, 2.6), boom(.9, 2.2)); add('boomfar', *[nz(flt(boom(1.5, 2.8), 'low', 420), .8) for _ in range(2)]); add('cannon', nz(np.tanh(mix((shot(3, 5200, .55, .6, 2.4), 1, 0), (boom(1.1, 1.8), .8, 0)) * 1.3), .96)); add('rocket', nz(mix((shot(1.2, 6000, .7, .3, .6), .8, 0), (nz(ns(1.6, 300, 3800)) * ex(1.6, 2.2, .03), .7, .03)), .85)); add('mg50', *[shot(1.7, 6000, .72, .3, 1.1, 0, i) for i in range(3)])
def met(fs, d, k, g=1): t = T(d); return sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * k * (1 + i * .35)) / (1 + i * .4) for i, f in enumerate(fs)) * g
def clk(f=2600, d=.05, k=90, n=.6): return nz(mix((nz(ns(d, f * .6, min(f * 2.4, 16000))) * ex(d, k), 1, 0), (met([f * .42, f * .71, f * 1.13], d, k * .8), n, 0)))
add('magout', nz(mix((clk(1900), .7, 0), (nz(ns(.13, 900, 5200)) * ex(.13, 22, .02), .4, .03), (clk(1300), .5, .13)), .6)); add('magin', nz(mix((nz(ns(.09, 900, 4200)) * ex(.09, 30, .03), .4, 0), (clk(1250, .08, 60), 1, .09), (clk(2300), .5, .115), (swp(.07, 210, 90, 50) * ex(.07, 45), .5, .09)), .7)); add('bolt', nz(mix((clk(2400, .06, 70), .8, 0), (nz(ns(.08, 1500, 6000)) * ex(.08, 30, .02), .35, .01), (clk(1700, .09, 55), 1, .11), (met([820, 1340, 2210], .16, 34), .22, .11)), .7)); add('pump', nz(mix((clk(1200, .09, 45), 1, 0), (nz(ns(.1, 700, 3600)) * ex(.1, 25, .03), .5, .02), (clk(1500, .09, 50), 1, .17)), .75)); add('shellin', nz(mix((clk(1700, .06, 70), .8, 0), (nz(ns(.08, 800, 3600)) * ex(.08, 34, .02), .5, .02)), .5), nz(mix((clk(1550, .06, 70), .8, 0), (nz(ns(.08, 700, 3200)) * ex(.08, 34, .02), .5, .025)), .5)); add('dry', nz(clk(2900, .04, 120), .5)); add('swap', nz(mix((nz(ns(.22, 500, 3400)) * ex(.22, 14, .05), .6, 0), (clk(1800), .5, .15)), .5)); add('ads', nz(mix((nz(ns(.12, 600, 3000)) * ex(.12, 26, .04), 1, 0), (clk(3000, .03, 140), .3, .07)), .22))
add('shell', *[nz(mix((met([f, f * 1.51, f * 2.23], .18, 26), 1, 0), (met([f * 1.03, f * 1.6], .12, 40), .5, .09), (met([f * .98, f * 1.55], .1, 50), .3, .15)), .35) for f in (4300, 4900, 3900)])
def grains(d, n, lo, hi, k, sp=.7):
    x = np.zeros(int(d * SR))
    for _ in range(n): i = int(r.random() ** 1.4 * sp * d * SR); q = nz(ns(.014, lo, hi)) * ex(.014, k) * r.uniform(.15, 1); q = q[:len(x) - i]; x[i:i + len(q)] += q
    return x
def st(lo, hi, n, th, tg, extra=None): a = [(grains(.2, n, lo, hi, 330), 1, 0), (nz(ns(.12, None, th)) * ex(.12, 34, .004), tg, 0), (grains(.14, n // 2, lo, hi, 330), .5, .07)]; a += [extra] if extra is not None else []; return nz(mix(*a), .5)
add('st_dirt', *[st(500, 3600, 20, 230, 1.6) for _ in range(4)]); add('st_stone', *[st(1500, 7000, 9, 330, 1.3) for _ in range(4)]); add('st_wood', *[st(500, 2600, 7, 260, 1.5, (met([148, 233, 391], .16, 32), .7, 0)) for _ in range(4)]); add('st_snow', *[nz(mix((grains(.26, 60, 700, 3800, 260, .85), 1, 0), (nz(ns(.2, None, 260)) * ex(.2, 18, .02), .6, 0)), .5) for _ in range(4)]); add('st_metal', *[st(1200, 6000, 7, 300, .9, (met([420, 763, 1190, 1870], .28, 18), .35, 0)) for _ in range(3)]); add('st_mud', *[nz(mix((nz(ns(.18, 180, 1400)) * ex(.18, 18, .02), 1, 0), (grains(.2, 14, 500, 2400, 260), .5, .03)), .5) for _ in range(3)])
add('jump', nz(nz(ns(.2, 300, 2200)) * ex(.2, 18, .03), .35)); add('land', nz(mix((nz(ns(.2, None, 260)) * ex(.2, 20, .003), 1.4, 0), (grains(.22, 24, 500, 4000, 300), .8, 0)), .7)); add('slide', nz(ns(.75, 350, 3200)) * (np.minimum(1, T(.75) / .06) * np.exp(-T(.75) * 3.2)) * .5); add('cloth', *[nz(nz(ns(.22, 700, 4600)) * ex(.22, 14, .05), .25) for _ in range(3)])
add('hit', nz(mix((clk(3400, .035, 130, .3), 1, 0), (met([1900, 2850], .05, 80), .4, 0)), .55)); add('kill', nz(mix((clk(2100, .06, 70, .5), 1, 0), (met([1180, 1770, 2360], .22, 22), .55, .012), (swp(.12, 240, 80, 30) * ex(.12, 26), .6, 0)), .75)); add('head', nz(mix((met([2637, 3951, 5274], .5, 10), .8, 0), (clk(3600, .04, 110), .8, 0)), .7)); add('hurt', *[nz(mix((swp(.18, 170 * q, 58, 26) * ex(.18, 18), 1, 0), (nz(ns(.12, 200, 1700)) * ex(.12, 30), .6, 0)), .8) for q in (1, 1.15, .9)]); add('flesh', *[nz(mix((nz(ns(.09, 180, 1500)) * ex(.09, 42), 1, 0), (swp(.08, 230, 90, 40) * ex(.08, 40), .7, 0)), .6) for _ in range(3)]); add('heart', nz(mix((swp(.16, 74, 44, 20) * ex(.16, 16, .012), 1, 0), (swp(.16, 66, 40, 20) * ex(.16, 16, .012), .7, .2)), .8))
def whiz(q): d = .32; t = T(d); e = np.exp(-((t - .1) / .045) ** 2) * (1 + 3 * np.exp(-((t - .1) / .01) ** 2)); f = 3200 * q - 1700 * q / (1 + np.exp(-(t - .1) * 60)); return nz(nz(ns(d, 1800, 8000)) * e * .6 + np.sin(2 * np.pi * np.cumsum(f) / SR) * e * .16, .6)
add('whiz', *[whiz(q) for q in (1, 1.2, .85, 1.05)])
add('i_dirt', *[nz(mix((nz(ns(.14, 150, 1900)) * ex(.14, 32), 1, 0), (grains(.3, 26, 600, 4000, 280), .5, .03)), .5) for _ in range(3)]); add('i_stone', *[nz(mix((nz(ns(.05, 1200, 7000)) * ex(.05, 90), 1, 0), (grains(.34, 26, 1500, 7000, 300), .5, .03), (swp(.05, 420, 150, 60) * ex(.05, 60), .5, 0)), .55) for _ in range(3)]); add('i_wood', *[nz(mix((met([310, 520, 910], .12, 48), 1, 0), (nz(ns(.06, 700, 4500)) * ex(.06, 70), .8, 0), (grains(.25, 12, 900, 5000, 300), .3, .04)), .55) for _ in range(2)]); add('i_metal', *[nz(mix((met([q, q * 1.47, q * 2.09, q * 2.8], .5, 13), .9, 0), (clk(3800, .04, 110), 1, 0)), .55) for q in (1150, 1480, 980)])
add('ric', *[(lambda d: nz(np.sin(2 * np.pi * np.cumsum(3100 * q - 1700 * T(d) / d * q + 120 * np.sin(T(d) * 90)) / SR) * ex(d, 7, .004) + nz(ns(d, 2500, 9000)) * ex(d, 14) * .3, .4))(.55) for q in (1, .8)])
add('pin', nz(mix((met([3300, 4700], .1, 50), 1, 0), (clk(2600), .6, .06)), .45)); add('throw', nz(nz(ns(.3, 400, 2600)) * np.exp(-((T(.3) - .1) / .06) ** 2), .45)); add('gbounce', *[nz(mix((met([q, q * 1.6], .1, 50), 1, 0), (swp(.06, 300, 120, 50) * ex(.06, 60), .8, 0)), .5) for q in (900, 1100)]); add('knife', nz(nz(ns(.22, 1500, 9000)) * np.exp(-((T(.22) - .07) / .035) ** 2), .5)); add('stab', nz(mix((nz(ns(.14, 200, 2200)) * ex(.14, 26), 1, 0), (nz(ns(.09, 3000, 9000)) * ex(.09, 50), .4, 0)), .7)); add('fbang', nz(np.tanh(mix((nz(ns(.3)) * ex(.3, 30, .0001), 3, 0), (np.sin(2 * np.pi * 3150 * T(3.2)) * ex(3.2, 1.3, .02), .22, .03), (tail(1.2, 4, 5000, 500), .6, 0))), .95)); add('smk', nz(ns(1.8, 900, 6000) * ex(1.8, 1.7, .05), .5))
add('heal', nz(mix((nz(ns(.35, 1200, 6500)) * np.exp(-((T(.35) - .12) / .08) ** 2), .5, 0), (clk(1500), .5, .3), (np.sin(2 * np.pi * 660 * T(.3)) * ex(.3, 9, .02), .18, .34)), .5))
tn = lambda f, d, k=10, a=.004: (np.sin(2 * np.pi * f * T(d)) + .25 * np.sin(4 * np.pi * f * T(d))) * ex(d, k, a)
add('u_hover', nz(mix((clk(2400, .025, 170), 1, 0)), .14)); add('u_click', nz(mix((clk(1500, .05, 90), 1, 0), (swp(.06, 300, 130, 60) * ex(.06, 50), .8, 0)), .5)); add('u_back', nz(mix((clk(1000, .05, 80), 1, 0), (swp(.08, 180, 90, 60) * ex(.08, 40), .8, 0)), .45)); add('u_type', *[nz(clk(q, .022, 190, .3), .16) for q in (2600, 3000, 2300)]); add('u_open', nz(mix((smp(BD[0], .8, 1.2), 1, 0), (nz(ns(.5, 200, 2400)) * np.minimum(1, T(.5) / .3) * ex(.5, 6), .25, 0)), .7))
add('r_on', nz(mix((clk(2200, .03, 120), .7, 0), (nz(ns(.16, 700, 3200)) * ex(.16, 16), .6, .01), (tn(1450, .07, 30), .25, .1)), .4)); add('r_off', nz(mix((nz(ns(.13, 700, 3000)) * ex(.13, 26), .8, 0), (clk(1700, .03, 120), .7, .09)), .35)); add('r_bed', nz(ns(3.2, 600, 2700) * (1 + .6 * np.sin(T(3.2) * 23) * np.sin(T(3.2) * 3.1)), .3))
add('cap', nz(mix((tn(587, .5, 7), .7, 0), (tn(880, .8, 5), .8, .13), (smp(TK[0], 1.1, .9), .7, .13)), .7)); add('lost', nz(mix((tn(440, .5, 7), .8, 0), (tn(311, .9, 5), .9, .16), (smp(TK[0], .8, .9), .6, .16)), .65)); add('obj', nz(mix((tn(698, .3, 9), .5, 0), (tn(1047, .8, 5), .6, .1), (smp(BD[0], .9, 1), .7, 0)), .6)); add('medal', nz(mix((met([1319, 1976, 2637, 3951], .9, 5), .6, .02), (clk(2600), .5, 0)), .5)); add('rank', nz(mix((tn(587, .4, 6), .5, 0), (tn(740, .4, 6), .5, .12), (tn(880, .4, 6), .5, .24), (tn(1175, 1.4, 3), .7, .36), (smp(BD[0], .9, 1.4), .8, .36)), .7)); add('alert', nz(mix((tn(932, .2, 6), .8, 0), (tn(932, .2, 6), .8, .24), (nz(ns(.4, 300, 1200)) * ex(.4, 9), .3, 0)), .5)); add('beep', nz(tn(1760, .07, 18), .4)); add('spot', nz(mix((tn(1568, .08, 30), .7, 0), (clk(3000), .4, 0)), .35))
def jet(): d = 5; t = T(d); e = np.exp(-((t - 2.1) / .75) ** 2) + .35 * np.exp(-((t - 2.9) / 1.1) ** 2) * (t > 2); return nz(np.tanh((nz(ns(d, 120, 900)) * 1.4 + nz(ns(d, 1500, 6000)) * np.exp(-((t - 1.95) / .4) ** 2) * .8) * e * 2), .9)
def whis(): d = 1.7; t = T(d); return nz((np.sin(2 * np.pi * np.cumsum(2100 - 1350 * (t / d) ** 1.3) / SR) * .6 + nz(ns(d, 900, 4200)) * .5) * (t / d) ** 1.6 * np.minimum(1, (d - t) / .02), .75)
add('jet', jet()); add('whistle', whis()); add('thunder', nz(tail(4.5, .9, 700, 120, ((.5, .8, .1), (1.2, .7, .2), (2, .4, .3))), .9))
def loopy(d): return d + .25
def chop(): d = loopy(2.4); t = T(d); f = 12.5; p = (t * f) % 1; e = np.exp(-p * 7); return nz(flt(r.standard_normal(len(t)), 'low', 700) * e * 1.6 + np.sin(2 * np.pi * 52 * t) * e * .5 + flt(r.standard_normal(len(t)), 'band', [1500, 5000]) * (.08 + .1 * e), .85)
def engine(f, d, gr):
    d = loopy(d); t = T(d); x = sum(np.sin(2 * np.pi * f * h * t + h * h) / h ** .8 * (1 + .3 * np.sin(2 * np.pi * f / 2 * t + h)) for h in range(1, 18)); y = nz(np.tanh(x * .5)) * .7 + nz(ns(d, 60, 500)) * .35; c = np.zeros(len(t)); i = 0
    while gr and i < len(c) - 900: q = met([r.uniform(700, 1500), r.uniform(1700, 3200)], .02, 180) * r.uniform(.3, 1); c[i:i + len(q)] += q[:len(c) - i]; i += int(SR / gr * r.uniform(.8, 1.2))
    return nz(y + c * .22, .8)
add('heli', chop()); add('tank', engine(27, 2.6, 17)); add('truck', engine(38, 2.2, 0))
def wind(): d = loopy(9); t = T(d); e = .55 + .3 * np.sin(2 * np.pi * t / 9) + .2 * np.sin(4 * np.pi * t / 9 + 1); return nz(nz(ns(d, 90, 520)) * e + nz(ns(d, 500, 1500, 1)) * e ** 3 * .35, .7)
def rain(): d = loopy(6); return nz(nz(ns(d, 900, 9000, 1)) * .35 + grains(d, 1500, 1200, 8000, 420, 1)[:int(d * SR)] * .3 + nz(ns(d, None, 300)) * .15, .6)
def fire(): d = loopy(5); return nz(nz(ns(d, None, 380)) * .5 + grains(d, 260, 900, 7000, 300, 1) * .9, .6)
def water(): d = loopy(6); t = T(d); return nz(nz(ns(d, 200, 1100)) * (.7 + .25 * np.sin(2 * np.pi * t / 1.5) * np.sin(2 * np.pi * t / 6)) + nz(ns(d, 1500, 5000)) * .25, .5)
def night():
    d = loopy(6); t = T(d); y = nz(ns(d, None, 200)) * .05
    for f, p, g in ((4100, .62, .5), (4550, .81, .35), (3650, 1.03, .3)): c = (t % p) / p; y += np.sin(2 * np.pi * f * t) * g * (c < .4) * (.5 + .5 * np.sin(2 * np.pi * 31 * t)) * np.sin(np.pi * np.clip(c / .4, 0, 1))
    return nz(y, .3)
def birds():
    d = loopy(9); y = np.zeros(int(d * SR))
    for _ in range(15):
        i = r.uniform(0, 7.6); b = r.uniform(2300, 4300)
        for k in range(r.integers(2, 6)): q = .06 + r.random() * .06; t = T(q); s = np.sin(2 * np.pi * np.cumsum(b * (1 + r.uniform(-.2, .25) * t / q + .05 * np.sin(t * 180))) / SR) * np.sin(np.pi * t / q) * r.uniform(.2, .8); j = int((i + k * .13) * SR); y[j:j + len(s)] += s
    return nz(y + nz(ns(d, 200, 900)) * .02, .35)
for n, f in dict(wind=wind, rain=rain, fire=fire, water=water, night=night, birds=birds).items(): add('amb_' + n, f())
def siren(): d = loopy(4); t = T(d); f = 430 + 230 * (.5 - .5 * np.cos(2 * np.pi * t / 4)); x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)); return nz(flt(x, 'band', [350, 1900]), .5)
add('siren', siren()); add('door', nz(mix((met([92, 171, 263, 402], 1.1, 5), 1, 0), (clk(800, .12, 30), .9, 0), (nz(ns(.6, 200, 1500)) * ex(.6, 7), .4, .05)), .8)); add('fix', nz(mix((clk(2100, .05, 80), .8, 0), (clk(1800, .05, 80), .7, .16), (met([1200, 2100], .2, 24), .4, .16)), .5), nz(mix((clk(1700, .05, 80), .8, 0), (met([1500, 2600], .2, 24), .4, .02)), .5))
add('groan', nz(mix((swp(3.4, 74, 41, 1.2) * ex(3.4, .9, .4), .7, 0), (met([61, 97, 143, 211], 3.4, 1), .6, .1), (nz(ns(3.2, 80, 500)) * ex(3.2, 1.2, .5), .7, 0)), .85))
BR = 'Brass/'; g1 = lambda p: fd(p)[0]
def sting(ns_, good):
    a = []
    for i, (p, rate, t, g) in enumerate(ns_): a.append((smp(p, rate, 3.4) * ex(3.4, .9, .01)[:len(smp(p, rate, 3.4))], g, t))
    a += [(smp(BD[0], .8, 2), 1, 0), (smp(TK[-1], .9, 2), .8, .02 if good else .5)]; return nz(np.tanh(mix(*a)), .85)
hn = g1(BR + 'F Horn/sus/MOHorn_sus_A1_v3*') if fd(BR + 'F Horn/sus/MOHorn_sus_A1_v3*') else fd(BR + 'F Horn/sus/*v3*')[0]; tb = fd(BR + 'Tenor Trombone/sus/*v3*')[3]
add('win', sting([(hn, 1, 0, .8), (hn, 1.498, .02, .7), (hn, 2, .35, .8), (hn, 2.52, .7, .9), (tb, .75, .7, .5)], 1)); add('lose', sting([(hn, .5, 0, .9), (hn, .595, .02, .8), (hn, .5 * .943, .6, .9), (tb, .5, .6, .6)], 0))
# 並べて書き出す
G = {'amb': .4}; y = [np.zeros(int(.3 * SR))]; y[0][int(.1 * SR)] = .95; y[0][int(.1 * SR) + 1] = -.95; pos = .3; M = {}
for n, vs in S.items():
    M[n] = []
    for v in vs:
        v = v[:]; k = min(len(v), 220)
        if not n.startswith('amb') and n not in ('tank', 'heli', 'truck', 'siren'):
            e = np.abs(v); l = np.nonzero(e > .004)[0][-1]; v = v[:l + 1].copy(); k = min(len(v), 220); v[-k:] *= np.linspace(1, 0, k)
        M[n].append([round(pos, 4), round(len(v) / SR, 4)]); y += [v, np.zeros(int(.07 * SR))]; pos = sum(map(len, y)) / SR if False else pos + len(v) / SR + int(.07 * SR) / SR
    if len(M[n]) == 1: M[n] = M[n][0]
y = np.concatenate(y); assert np.isfinite(y).all(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '112k', OUT + 'sfx.mp3'], input=y.astype(np.float32).tobytes(), check=True); json.dump({'mark': .1, 's': M}, open(OUT + 'sfx.json', 'w'), separators=(',', ':'))
print(len(S), 'sounds', round(len(y) / SR, 1), 's'); print(' '.join(f'{n}:{np.sqrt((v[0] ** 2).mean()):.2f}' for n, v in S.items()))
