"""フロントライン・ゼロの曲を焼く。主題1つを8曲へ編曲し、静(_a)と戦(_b)の2本に分けて書き出す。
  PYTHONPATH=<scipyの場所> python3 -I でなく通常実行:  python3 bake-music.py <VSCO-2-CE のフォルダ> <曲名...>
音源: VSCO 2 Community Edition（Versilian Studios, CC0 1.0）＋この場で合成する低音・脈・帯域ノイズ。
出力: assets/frontline/audio/<曲>_a.mp3 / _b.mp3 / music.json（ループ長）"""
import sys, os, re, glob, json, subprocess, functools
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; SRC = sys.argv[1]; OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../assets/frontline/audio')) + '/'
rng = np.random.default_rng(5)
NN = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def rd(p):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
    a = np.frombuffer(b, np.float32).reshape(-1, 2).copy(); e = np.abs(a).max(1); k = np.argmax(e > max(e.max() * .02, 1e-4)); return a[max(0, k - 60):]
rd = functools.lru_cache(400)(rd)
def f0(a):  # 自己相関で音の高さを測る（ファイル名のオクターブ表記が楽器ごとに違うため）
    x = a[int(.12 * SR):int(.12 * SR) + 16384].mean(1)
    if len(x) < 4096: x = a[:8192].mean(1)
    x = x - x.mean(); n = len(x); r = np.fft.irfft(np.abs(np.fft.rfft(x * np.hanning(n), 2 * n)) ** 2)[:n]; r /= r[0] + 1e-9; lo = SR // 1800; r = r / (1 - np.arange(n) / n * .9)
    m = r[lo:SR // 28]; pk = [i for i in range(1, len(m) - 1) if m[i] > m[i - 1] and m[i] >= m[i + 1]]
    if not pk: return None
    mx = max(m[i] for i in pk); i = next(i for i in pk if m[i] > .88 * mx); return SR / (i + lo)
class Inst:
    def __init__(s, d, gain=1, pan=0, wet=.4, rel=.3, pat=r'_([A-G]#?)(\d)_'):
        s.g, s.pan, s.wet, s.rel = gain, pan, wet, rel; s.z = {}; dv = []
        fs = sorted(glob.glob(SRC + '/' + d + '/*.wav'))
        for f in fs:
            m = re.search(pat, os.path.basename(f)); v = re.search(r'_v(\d)|dyn(\d)', f); vl = int(next(x for x in v.groups() if x)) if v else 3 if re.search(r'_ff?[_.]', f) else 1
            if m: s.z.setdefault(int(m[2]) * 12 + NN[m[1]] + 12, {}).setdefault(vl, []).append(f)
        for k in list(s.z)[::max(1, len(s.z) // 5)]:
            p = f0(rd(s.z[k][max(s.z[k])][0]))
            if p: dv.append(round((69 + 12 * np.log2(p / 440) - k) / 12))
        o = int(np.median(dv)) * 12 if dv else 0; s.z = {k + o: v for k, v in s.z.items()}; s.rr = 0
    @functools.lru_cache(600)
    def smp(s, n, vq, rr):
        k = min(s.z, key=lambda q: (abs(q - n), q)); ls = sorted(s.z[k]); fs = s.z[k][ls[min(len(ls) - 1, int(vq * len(ls)))]]; a = rd(fs[rr % len(fs)]); r = 2 ** ((n - k) / 12)
        if abs(r - 1) > 1e-4: x = np.arange(0, len(a) - 1, r); a = np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in (0, 1)], 1)
        w = a[:int(SR * 1.2)]; return a / (np.sqrt((w ** 2).mean()) * 6 + 1e-6)
    def note(s, n, v, dur):
        s.rr += 1; a = s.smp(n, min(.99, v), s.rr % 4); L = int((dur + s.rel * 2.5) * SR); need = int((dur + .1) * SR)
        if len(a) < need and len(a) > SR * 1.5:  # 足りない長さは中央を重ねてつなぐ
            X = int(.35 * SR); i0 = int(len(a) * .35); i1 = int(len(a) * .8); out = a[:i1].copy(); t = np.linspace(0, 1, X)[:, None]
            while len(out) < need + X: seg = a[i0:i1]; out[-X:] = out[-X:] * np.cos(t * np.pi / 2) + seg[:X] * np.sin(t * np.pi / 2); out = np.concatenate([out, seg[X:]])
            a = out
        a = a[:L].copy(); k = int(dur * SR); e = np.ones(len(a))
        if len(a) > k: e[k:] = np.exp(-np.arange(len(a) - k) / (s.rel * SR * .45))
        return a * e[:, None] * (.25 + .75 * v) ** 1.5
class Hit:
    def __init__(s, pats, gain=1, pan=0, wet=.35, cut=None): s.f = sorted(sum([glob.glob(SRC + '/' + p) for p in pats], [])); assert s.f, pats; s.g, s.pan, s.wet, s.cut = gain, pan, wet, cut; s.rr = 0
    def note(s, n, v, dur): s.rr += 1; a = rd(s.f[s.rr % len(s.f)]); a = a / (np.abs(a).max() + 1e-6) * .8; a = a if not n else np.stack([np.interp(np.arange(0, len(a) - 1, 2 ** (n / 12)), np.arange(len(a)), a[:, c]) for c in (0, 1)], 1); a = a[:int(SR * (s.cut or 5))].copy(); k = min(len(a), 2000); a[-k:] *= np.linspace(1, 0, k)[:, None]; return a * v ** 1.4
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
class Syn:  # 合成の低音・脈・厚み
    def __init__(s, kind, gain=1, pan=0, wet=.2): s.k, s.g, s.pan, s.wet = kind, gain, pan, wet
    def note(s, n, v, dur):
        f = hz(n); L = int((dur + (1.2 if s.k in ('pad', 'choir', 'braam') else .12)) * SR); t = np.arange(L) / SR; out = np.zeros((L, 2))
        if s.k == 'sub': x = np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t); e = np.minimum(1, t / .02) * np.where(t < dur, 1, np.exp(-(t - dur) * 20)); out += (np.tanh(x * 1.2) * e * .3)[:, None]
        elif s.k == 'pulse':
            for c, d in ((0, .997), (1, 1.003)):
                x = sum(np.sin(2 * np.pi * f * d * h * t) / h * np.exp(-t * h * 3.4) for h in range(1, 14)); out[:, c] = x * np.exp(-t * 7) * np.minimum(1, t / .002) * .32
        elif s.k in ('pad', 'choir', 'braam'):
            e = np.minimum(1, t / (.05 if s.k == 'braam' else min(1.2, dur * .4))) * np.where(t < dur, 1, np.exp(-(t - dur) * 3.2)); H = 22 if s.k == 'braam' else 12
            for c in (0, 1):
                x = np.zeros(L)
                for q in range(5):
                    d = 2 ** (rng.uniform(-9, 9) / 1200); ph = rng.uniform(0, 6.28, H); vib = .003 * np.sin(2 * np.pi * (4.6 + q * .2) * t + q) * (s.k == 'choir'); pt = 2 * np.pi * f * d * (t + np.cumsum(vib) / SR if s.k == 'choir' else t)
                    for h in range(1, H):
                        fh = f * h; a = 1 / h
                        if s.k == 'choir': a = (np.exp(-((fh - 620) / 190) ** 2) + .7 * np.exp(-((fh - 1080) / 210) ** 2) + .25 * np.exp(-((fh - 2650) / 380) ** 2) + .1) * h ** -.25
                        elif s.k == 'pad': a = 1 / h ** 1.6
                        if fh > 7000: break
                        x += a * np.sin(h * pt + ph[h]) * (np.exp(-t * h * .12) if s.k == 'braam' else 1)
                out[:, c] = (np.tanh(x * .5) if s.k == 'braam' else x * .16) * e * .22
        elif s.k == 'rise': x = rng.standard_normal((L, 2)); X = np.fft.rfft(x[:, 0]); out = x * ((t / dur).clip(0, 1) ** 3 * (t < dur))[:, None] * .12; out = sosfilt(butter(2, [400, 5000], 'band', fs=SR, output='sos'), out, axis=0)
        elif s.k == 'tick': x = rng.standard_normal((L, 2)); out = sosfilt(butter(2, 6500, 'high', fs=SR, output='sos'), x, axis=0) * np.exp(-t * 70)[:, None] * .2
        return out * v
S = 'Strings/'; Bz = 'Brass/'; DR = 'VSCO 1 Percussion/drums/'; CY = 'VSCO 1 Percussion/varMetal/'
MK = {
 'vc': lambda: Inst(S + 'Cello Section/susvib', .9, .3, .45, .4), 'va': lambda: Inst(S + 'Viola Section/susvib', .8, .12, .45, .4), 'vn': lambda: Inst(S + 'Violin Section/susVib', .85, -.3, .5, .4), 'cb': lambda: Inst(S + 'Solo Contrabass/SusVib', .8, .4, .3, .3),
 'vcs': lambda: Inst(S + 'Cello Section/spic', .95, .3, .3, .2), 'vas': lambda: Inst(S + 'Viola Section/spic', .8, .1, .32, .2), 'vns': lambda: Inst(S + 'Violin Section/Spic', .75, -.3, .35, .2), 'cbs': lambda: Inst(S + 'Solo Contrabass/Spic', .9, .4, .25, .2),
 'vnt': lambda: Inst(S + 'Violin Section/Trem', .6, -.3, .5, .4), 'vat': lambda: Inst(S + 'Viola Section/trem', .55, .1, .5, .4), 'solo': lambda: Inst(S + 'Solo Violin/Arco Vib', .8, -.1, .6, .4), 'pz': lambda: Inst(S + 'Cello Section/pizzT', .8, .25, .4, .5),
 'hn': lambda: Inst(Bz + 'F Horn/sus', .85, -.2, .55, .35), 'hns': lambda: Inst(Bz + 'F Horn/stac', .8, -.2, .5, .2), 'tb': lambda: Inst(Bz + 'Tenor Trombone/sus', .85, .2, .45, .3), 'tbs': lambda: Inst(Bz + 'Tenor Trombone/stac', .85, .2, .4, .2), 'tu': lambda: Inst(Bz + 'Tuba/sus', .8, .25, .35, .3), 'tr': lambda: Inst(Bz + 'Trumpet/sus', .55, .05, .5, .3), 'trm': lambda: Inst(Bz + 'Trumpet/straightM-sus', .5, .05, .6, .3),
 'ob': lambda: Inst('Woodwinds/Oboe/Vib', .5, -.05, .55, .3), 'cl': lambda: Inst('Woodwinds/Clarinet/susLong', .55, .05, .55, .3), 'hp': lambda: Inst(S + 'Harp', .6, -.35, .5, 1.2), 'pno': lambda: Inst('Keys/Upright Nr1', .8, -.05, .4, .7),
 'taiko': lambda: Hit([DR + 'other/ethnic/giant/mallet/*_f*', DR + 'other/ethnic/giant/sticks/*fff*'], 1.05, 0, .4), 'taikos': lambda: Hit([DR + 'other/ethnic/giant/sticks/*hit_f_*', DR + 'other/ethnic/giant/hand/*hit_f*'], .7, -.2, .35), 'bd': lambda: Hit([DR + 'bass/*fff*'], .95, 0, .35), 'ten': lambda: Hit([DR + 'tenor/tenor_lower/tenor_f*'], .6, .25, .35), 'tenh': lambda: Hit([DR + 'tenor/tenor_higher/tenorH_f*'], .5, -.25, .35),
 'sn': lambda: Hit([DR + 'snare/drum3_marching/snare3_f*'], .42, .1, .4), 'snp': lambda: Hit([DR + 'snare/drum2/snare2_p*', DR + 'snare/drum2/snare2_mp*'], .3, .1, .4), 'crash': lambda: Hit([CY + 'Cymbals/clash/crash_hit_ff_loose*', CY + 'Cymbals/clash/crash_hit_fff*'], .4, -.1, .4), 'swell': lambda: Hit(['Percussion/susCymb1-cresc-Median*'], .4, .1, .4, 6), 'gong': lambda: Hit([CY + 'Gong/gong_hit_mf*', CY + 'Gong/gong_hit_f.wav'], .4, 0, .5, 7), 'anv': lambda: Hit(['Percussion/Anvil*', 'Percussion/BrakeDrum*'], .26, .3, .5), 'timp': lambda: Hit(['Percussion/Timpani/Timpani2_Hit_v[45]*'], .8, .1, .4), 'shk': lambda: Hit(["VSCO 1 Percussion/varWood/Camo's Shaker/*"], .22, -.3, .3, .3),
 'sub': lambda: Syn('sub', .8, 0, 0), 'pulse': lambda: Syn('pulse', .75, 0, .25), 'pad': lambda: Syn('pad', .8, 0, .5), 'choir': lambda: Syn('choir', .85, 0, .6), 'braam': lambda: Syn('braam', .7, 0, .4), 'rise': lambda: Syn('rise', .7, 0, .3), 'tick': lambda: Syn('tick', .3, .2, .2)}
IR = None
def hall():
    global IR
    if IR is None:
        n = int(3 * SR); t = np.arange(n) / SR; x = rng.standard_normal((n, 2)); d = sosfilt(butter(1, 2600, fs=SR, output='sos'), x, axis=0) * np.exp(-t * 2.3)[:, None] * 1.5 + sosfilt(butter(1, 900, fs=SR, output='sos'), x, axis=0) * np.exp(-t * 1.7)[:, None] * 1.4; d *= np.minimum(1, t / .03)[:, None]
        for k in range(14): i = int(rng.uniform(.012, .09) * SR); d[i, k % 2] += rng.uniform(1, 3) * (1 - i / SR * 8)
        IR = sosfilt(butter(2, 160, 'high', fs=SR, output='sos'), d, axis=0); IR /= np.sqrt((IR ** 2).sum())
    return IR
class Track:
    def __init__(s, name, bpm, bars, root): s.name, s.b, s.L, s.r = name, 60 / bpm, bars * 4, root; s.ev = {'a': [], 'b': []}; s.bars = bars
    def n(s, st, i, t, d, p, v=.6): s.ev[st].append((i, t, d, p, v))
    def line(s, st, i, t, seq, v=.6, tr=0, leg=1.02):
        for p, d in seq:
            if p is not None: s.n(st, i, t, d * leg, p + tr, v)
            t += d
    def render(s):
        loop = s.L * s.b; N = int((loop + 4.5) * SR)
        for st in 'ab':
            dry = np.zeros((N, 2)); wet = np.zeros((N, 2)); I = {}
            for i, t, d, p, v in s.ev[st]:
                if i not in I: I[i] = MK[i]()
                q = I[i]; hum = rng.normal(0, .006) if not isinstance(q, Syn) else 0; k = max(0, int((t * s.b + hum) * SR)); a = q.note(p, max(.03, min(1, v * rng.uniform(.93, 1.05))), d * s.b); a = a[:N - k]
                if len(a) <= 0: continue
                g = np.array([np.cos((q.pan + 1) * np.pi / 4), np.sin((q.pan + 1) * np.pi / 4)]) * 1.3 * q.g; a = a * g; dry[k:k + len(a)] += a; wet[k:k + len(a)] += a * q.wet
            w = np.stack([fftconvolve(wet[:, c], hall()[:, c])[:N] for c in (0, 1)], 1); m = dry * .8 + w * 1.15; m = sosfilt(butter(2, 30, 'high', fs=SR, output='sos'), m, axis=0)
            env = np.sqrt(fftconvolve((m ** 2).mean(1), np.hanning(int(.25 * SR)) / (.125 * SR), 'same').clip(1e-9)); tgt = (.075 if st == 'a' else .13); r = np.sqrt((m ** 2).mean()); m *= tgt / (r + 1e-9); env *= tgt / (r + 1e-9); m /= (1 + (env / (tgt * 1.6)) ** 2)[:, None] ** .22; m = np.tanh(m * 1.15) / 1.15; m *= .82 / max(.82, np.abs(m).max()); f = int(1.2 * SR); m[-f:] *= np.linspace(1, 0, f)[:, None]
            p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '112k', OUT + f'{s.name}_{st}.mp3'], input=m.astype(np.float32).tobytes(), check=True)
            print(s.name, st, 'rms %.3f peak %.2f len %.1f' % (np.sqrt((m ** 2).mean()), np.abs(m).max(), N / SR), flush=True)
        return loop
# ---- 主題（ニ短調, 60=中央ハ） ----
A8 = [(62, 1.5), (64, .5), (65, 2), (69, 3), (67, 1), (65, 1.5), (64, .5), (60, 2), (64, 4), (62, 1.5), (64, .5), (65, 2), (70, 3), (69, 1), (67, 1.5), (65, .5), (64, 2), (62, 4)]
B8 = [(77, 2), (76, 1), (74, 1), (72, 3), (69, 1), (74, 2), (72, 1), (70, 1), (69, 4), (70, 2), (69, 1), (67, 1), (69, 2), (65, 2), (67, 1.5), (65, .5), (64, 2), (61, 4)]
M8 = [(62, 1.5), (64, .5), (66, 2), (69, 3), (67, 1), (66, 1.5), (64, .5), (61, 2), (64, 4), (62, 1.5), (64, .5), (66, 2), (71, 3), (69, 1), (67, 1.5), (66, .5), (64, 2), (62, 4)]
m, M_ = [0, 3, 7], [0, 4, 7]; ch = lambda r, q=m: (r, q)
CA = [ch(50), ch(53, M_), ch(48, M_), ch(45), ch(46, M_), ch(43), ch(45, M_), ch(50)]
CB = [ch(46, M_), ch(53, M_), ch(43), ch(50), ch(43), ch(50), ch(45, M_), ch(45, M_)]
CM = [ch(50, M_), ch(50, M_), ch(45, M_), ch(45, M_), ch(47), ch(43, M_), ch(45, M_), ch(50, M_)]
def voice(r, q, lo, hi): return sorted({n for k in range(-3, 5) for n in [r + x + 12 * k for x in q] if lo <= n <= hi})
def pads(T, st, t0, CH, i, lo, hi, v, tr=0, bl=4):
    for k, (r, q) in enumerate(CH):
        for p in voice(r, q, lo - tr, hi - tr): T.n(st, i, t0 + k * bl, bl * 1.04, p + tr, v)
def bass(T, st, t0, CH, i, v, tr=0, o=-12, bl=4):
    for k, (r, q) in enumerate(CH): T.n(st, i, t0 + k * bl, bl * .98, r + tr + o, v)
def ost(T, st, t0, CH, i, pat, v, tr=0, o=0, acc=(0,), step=.5, bl=4):  # pat: 和音の何番目か（None 休み）
    for k, (r, q) in enumerate(CH):
        s = 0; j = 0
        while s < bl - 1e-6:
            p = pat[j % len(pat)]
            if p is not None: T.n(st, i, t0 + k * bl + s, step * .8, r + tr + o + (q + [12 + x for x in q])[p], v * (1.25 if j % len(pat) in acc else .85))
            s += step; j += 1
def drum(T, st, t0, bars, i, hits, v=.8, p=0, skip=()):
    for b in range(bars):
        if b in skip: continue
        for h in hits: x, a = (h if isinstance(h, tuple) else (h, 1)); T.n(st, i, t0 + b * 4 + x, 1, p, v * a)
E8 = [i * .5 for i in range(8)]; S16 = [(i * .25, 1 if i % 4 == 0 else .55 if i % 2 else .72) for i in range(16)]
def fill(T, st, t):
    for i in range(8): T.n(st, 'ten', t + 2 + i * .25, 1, 0, .4 + i * .07)
    T.n(st, 'swell', t, 4, 0, .8); T.n(st, 'rise', t, 4, 60, .8)
def title():
    T = Track('title', 74, 24, 0); P = CA + CB + CA
    pads(T, 'a', 0, P, 'pad', 50, 69, .5); bass(T, 'a', 0, P, 'sub', .5, 0, -12); ost(T, 'a', 0, P, 'pno', [0, 2, 3, 2, 4, 2, 3, 2], .34, 0, 12); T.line('a', 'solo', 0, A8, .55, 12); pads(T, 'a', 32, CB, 'va', 55, 70, .35); T.line('a', 'ob', 32, B8, .5); T.line('a', 'vc', 64, A8, .6); pads(T, 'a', 64, CA, 'vnt', 69, 81, .22)
    bass(T, 'b', 0, P, 'cb', .7, 0, -12); pads(T, 'b', 32, CB + CA, 'vc', 43, 57, .6); T.line('b', 'hn', 0, A8, .6); T.line('b', 'vn', 32, B8, .85); T.line('b', 'vn', 64, A8, .95, 12); T.line('b', 'tr', 64, A8, .7); T.line('b', 'tb', 64, A8, .7, -12); pads(T, 'b', 32, CB + CA, 'choir', 57, 74, .6); bass(T, 'b', 32, CB + CA, 'tu', .7, 0, 0 - 12)
    ost(T, 'b', 32, CB + CA, 'vcs', [0, 0, 2, 0, 3, 0, 2, 1], .6, 0, 0); drum(T, 'b', 32, 16, 'taiko', [(0, 1), (2.5, .6), (3, .7)], .85); drum(T, 'b', 64, 8, 'sn', S16, .5); drum(T, 'b', 0, 8, 'gong', [(0, .5)], .5, 0, range(1, 8)); fill(T, 'b', 28); fill(T, 'b', 60); [T.n('b', 'crash', x, 4, 0, .8) for x in (32, 64, 80)]; return T
def valley():
    T = Track('valley', 104, 32, 0); P = CA + CB + CA + CB
    pads(T, 'a', 0, P, 'pad', 48, 65, .5); bass(T, 'a', 0, P, 'sub', .55, 0, -12); ost(T, 'a', 0, P, 'pulse', [0, None, 0, 0, None, 0, 2, 0], .55, 0, 0, (0, 6)); drum(T, 'a', 0, 32, 'tick', S16, .5); drum(T, 'a', 0, 32, 'taikos', [(0, .6), (3.5, .4)], .5); T.line('a', 'hn', 32, B8, .32, -12); T.line('a', 'cl', 96, B8, .4); pads(T, 'a', 64, CA, 'vat', 57, 69, .25)
    ost(T, 'b', 0, P, 'vcs', [0, 0, 3, 0, 2, 0, 1, 2] * 1, .8, 0, 0, (0, 2, 6)); ost(T, 'b', 0, P, 'cbs', [0, None, None, 0, None, None, 0, None], .8, 0, -12); ost(T, 'b', 32, CB + CA + CB, 'vas', [3, 2, 1, 2], .6, 0, 0, (0,), .25); drum(T, 'b', 0, 32, 'taiko', [0, (1.5, .7), (3, .85)], .9); drum(T, 'b', 0, 32, 'ten', [(.75, .6), (1.25, .5), (2, .9), (2.25, .5), (2.75, .7), (3.5, .8)], .6); drum(T, 'b', 32, 24, 'sn', S16, .45); drum(T, 'b', 0, 32, 'anv', [(2, 1)], .5)
    for k, (r, q) in enumerate(P):
        if k % 2 == 0: [T.n('b', 'tbs', k * 4 + x, .4, r + 0, .85) for x in (0, .75, 1.5)]; T.n('b', 'hns', k * 4 + 1.5, .4, r + 7 + 12, .7)
    T.line('b', 'hn', 32, B8, .85, 0 - 12); T.line('b', 'tr', 64, A8, .75); T.line('b', 'hn', 64, A8, .9); T.line('b', 'vn', 96, B8, .9); T.line('b', 'tb', 96, B8, .75, -12); bass(T, 'b', 64, CA + CB, 'tu', .8, 0, -12); [fill(T, 'b', x) for x in (28, 60, 92, 124)]; [T.n('b', 'crash', x, 4, 0, .75) for x in (0, 32, 64, 96)]; T.n('b', 'braam', 0, 6, 38, .8); T.n('b', 'braam', 64, 6, 38, .8); return T
def river():
    T = Track('river', 92, 28, 0); tr = -2; P = CA[:4] + CA + CB + CA; C2 = P
    pads(T, 'a', 0, C2, 'pad', 46, 62, .55, tr); bass(T, 'a', 0, C2, 'sub', .6, tr, -12); ost(T, 'a', 0, C2, 'pz', [0, None, None, 2, None, 1, None, None], .5, tr, 0); drum(T, 'a', 0, 28, 'timp', [(0, .5), (.5, .32)], .45); ost(T, 'a', 0, C2, 'hp', [4, None, None, None, 3, None, None, None], .4, tr, 12); T.line('a', 'trm', 16, A8, .4, tr); T.line('a', 'cl', 48, B8, .42, tr - 12); pads(T, 'a', 48, CB + CA, 'vnt', 67, 79, .22, tr)
    ost(T, 'b', 0, C2, 'cbs', [0, 0, None, 0], .85, tr, -12, (0,), .5); ost(T, 'b', 0, C2, 'vcs', [0, 1, 2, 1, 3, 1, 2, 1], .75, tr, 0, (0, 4), .25); drum(T, 'b', 0, 28, 'taiko', [0, (.75, .6), (2, .9), (3.25, .6)], .9); drum(T, 'b', 0, 28, 'bd', [(2, 1)], .7); drum(T, 'b', 16, 24, 'sn', [(.5, .4), (1, .9), (1.5, .4), (1.75, .5), (2.5, .4), (3, 1), (3.25, .5), (3.5, .6), (3.75, .7)], .5); T.line('b', 'hn', 16, A8, .85, tr); T.line('b', 'tb', 48, B8, .8, tr - 12); T.line('b', 'vn', 48, B8, .8, tr); T.line('b', 'tr', 80, A8, .8, tr); T.line('b', 'vn', 80, A8, .9, tr + 12); pads(T, 'b', 80, CA, 'choir', 55, 72, .7, tr); bass(T, 'b', 16, CA + CB + CA, 'tu', .75, tr, -12); [fill(T, 'b', x) for x in (12, 44, 76, 108)]; [T.n('b', 'crash', x, 4, 0, .7) for x in (16, 48, 80)]; [T.n('b', 'braam', x, 5, 36, .8) for x in (0, 8, 48)]; return T
def relay():
    T = Track('relay', 72, 20, 0); tr = 4; W = [ch(38), ch(38), ch(46, M_), ch(45), ch(38), ch(43), ch(41, M_), ch(45, M_)] ; P = W + W + W[:4]
    pads(T, 'a', 0, P, 'pad', 50, 64, .45, tr); bass(T, 'a', 0, P, 'sub', .55, tr, 0); drum(T, 'a', 0, 20, 'timp', [(0, .4), (.4, .28)], .4); ost(T, 'a', 0, P, 'pno', [None, 4, None, None, 5, None, 3, None], .3, tr, 24); pads(T, 'a', 0, P, 'vnt', 74, 82, .16, tr); T.line('a', 'solo', 32, [(p, d) for p, d in A8], .32, tr + 12); drum(T, 'a', 0, 20, 'tick', [(0, 1), (1.5, .5), (2, .8), (3.5, .6)], .4); drum(T, 'a', 0, 20, 'gong', [(0, .4)], .4, 0, [i for i in range(20) if i % 8])
    ost(T, 'b', 0, P, 'pulse', [0, 0, 2, 0, 3, 0, 2, 1], .8, tr, 12, (0, 4), .25); ost(T, 'b', 0, P, 'vcs', [0, None, 0, 0, None, 0, 3, 2], .85, tr, 12, (0,), .25); drum(T, 'b', 0, 20, 'taiko', [0, (.75, .6), (1.5, .8), (2, 1), (2.75, .6), (3.5, .8)], .85); drum(T, 'b', 0, 20, 'sn', [(1, 1), (3, 1), (1.75, .4), (2.25, .4), (3.75, .5)], .6); drum(T, 'b', 0, 20, 'shk', S16, .7); T.line('b', 'hn', 0, A8, .8, tr - 12); T.line('b', 'tb', 32, A8, .85, tr - 12); T.line('b', 'tr', 32, A8, .7, tr); bass(T, 'b', 0, P, 'tu', .7, tr, 0); [T.n('b', 'braam', x, 3.5, 42, .85) for x in range(0, 80, 16)]; [fill(T, 'b', x) for x in (28, 60)]; [T.n('b', 'crash', x, 4, 0, .7) for x in (0, 32, 64)]; return T
def road():
    T = Track('road', 108, 32, 0); tr = 3; H = [ch(46, M_), ch(53, M_), ch(48, M_), ch(50)] * 2; P = H + CB + H + CA; mel = [(65, 2), (69, 1), (70, 1), (72, 3), (69, 1), (67, 2), (69, 1), (67, 1), (65, 4), (65, 2), (69, 1), (70, 1), (72, 2), (77, 2), (76, 2), (72, 1), (67, 1), (69, 4)]
    pads(T, 'a', 0, P, 'va', 55, 69, .35, tr); bass(T, 'a', 0, P, 'sub', .5, tr, -12); ost(T, 'a', 0, P, 'pz', [0, 2, 3, 2, 4, 2, 3, 2], .45, tr, 0); drum(T, 'a', 0, 32, 'shk', S16, .5); drum(T, 'a', 0, 32, 'taikos', [(0, .6), (2.5, .4)], .5); T.line('a', 'cl', 0, mel, .45, tr); T.line('a', 'ob', 64, mel, .45, tr); T.line('a', 'hn', 32, B8, .35, tr - 12)
    ost(T, 'b', 0, P, 'vns', [3, 2, 1, 2, 4, 2, 3, 2], .65, tr, 12, (0, 4), .25); ost(T, 'b', 0, P, 'vcs', [0, 0, 2, 0], .8, tr, 0); drum(T, 'b', 0, 32, 'taiko', [0, (1.5, .7), (2.5, .8), (3.25, .5)], .85); drum(T, 'b', 0, 32, 'sn', S16, .4); drum(T, 'b', 0, 32, 'ten', [(1, .8), (3, .9), (3.5, .6)], .6); T.line('b', 'hn', 0, mel, .85, tr); T.line('b', 'tr', 32, B8, .7, tr); T.line('b', 'tb', 32, B8, .75, tr - 12); T.line('b', 'vn', 64, mel, .9, tr + 12); T.line('b', 'hn', 64, mel, .85, tr); T.line('b', 'vn', 96, A8, .9, tr + 12); T.line('b', 'tb', 96, A8, .8, tr - 12); bass(T, 'b', 0, P, 'tu', .75, tr, -12); [fill(T, 'b', x) for x in (28, 60, 92, 124)]; [T.n('b', 'crash', x, 4, 0, .7) for x in (0, 32, 64, 96)]; return T
def city():
    T = Track('city', 84, 24, 0); tr = -3; P = CA + CB + CA
    pads(T, 'a', 0, P, 'pad', 48, 64, .5, tr); bass(T, 'a', 0, P, 'cb', .5, tr, -12); T.line('a', 'vc', 0, A8, .6, tr); T.line('a', 'solo', 32, B8, .5, tr); T.line('a', 'vc', 64, A8, .6, tr - 12); pads(T, 'a', 32, CB + CA, 'va', 54, 67, .3, tr); drum(T, 'a', 0, 24, 'bd', [(0, .45), (3, .3)], .6); ost(T, 'a', 64, CA, 'hp', [0, 2, 3, 4, 5, 4, 3, 2], .4, tr, 12)
    ost(T, 'b', 0, P, 'vcs', [0, 0, 0, 3, 0, 0, 2, 1], .85, tr, 0, (0, 3, 6), .25); ost(T, 'b', 0, P, 'cbs', [0, None, 0, None], .8, tr, -12); drum(T, 'b', 0, 24, 'taiko', [0, (.5, .5), (1.5, .8), (2, .9), (3, .7), (3.5, .7)], .95); drum(T, 'b', 0, 24, 'anv', [(1, 1), (3, 1)], .6); drum(T, 'b', 32, 16, 'sn', S16, .5); pads(T, 'b', 0, P, 'choir', 53, 70, .7, tr); T.line('b', 'tb', 0, A8, .8, tr - 12); T.line('b', 'hn', 32, B8, .9, tr - 12); T.line('b', 'vn', 32, B8, .9, tr); T.line('b', 'tr', 64, A8, .85, tr); T.line('b', 'vn', 64, A8, .95, tr + 12); T.line('b', 'hn', 64, A8, .9, tr); bass(T, 'b', 0, P, 'tu', .8, tr, -12); [fill(T, 'b', x) for x in (28, 60, 92)]; [T.n('b', 'crash', x, 4, 0, .8) for x in (0, 32, 64)]; [T.n('b', 'braam', x, 6, 35, .8) for x in (0, 64)]; return T
def dam():
    T = Track('dam', 128, 40, 0); N8 = [ch(38), ch(38), ch(39, M_), ch(38), ch(46, M_), ch(43), ch(45, M_), ch(45, M_)]; P = N8 + CA + CB; up = lambda C, d: [(r + d, q) for r, q in C]; P2 = P + up(CA, 2) + up(CB, 2)
    pads(T, 'a', 0, P2, 'pad', 48, 64, .5); bass(T, 'a', 0, P2, 'sub', .6, 0, -12); ost(T, 'a', 0, P2, 'pulse', [0, 0, None, 0, 0, None, 0, None], .6, 0, 0); drum(T, 'a', 0, 40, 'tick', S16, .5); drum(T, 'a', 0, 40, 'taikos', [(0, .7), (1.5, .5), (3, .6)], .6); T.line('a', 'hn', 32, A8, .4, -12); T.line('a', 'hn', 96, A8, .45, -10); pads(T, 'a', 64, CB, 'vat', 57, 70, .3)
    ost(T, 'b', 0, P2, 'vcs', [0, 0, 2, 0, 0, 3, 0, 2], .9, 0, 0, (0, 2, 5), .5); ost(T, 'b', 0, P2, 'vas', [2, 3, 2, 1], .65, 0, 12, (0,), .25); ost(T, 'b', 0, P2, 'cbs', [0, None, 0, None, None, 0, None, 0], .85, 0, -12); drum(T, 'b', 0, 40, 'taiko', [0, (.75, .6), (1.5, .8), (2.5, .9), (3, .7), (3.5, .6)], .95); drum(T, 'b', 0, 40, 'bd', [0, (2, .9)], .7); drum(T, 'b', 32, 32, 'sn', S16, .5); drum(T, 'b', 0, 40, 'anv', [(1, 1), (3, 1)], .5); drum(T, 'b', 0, 40, 'tenh', [(.5, .5), (1.25, .5), (1.75, .6), (2.25, .6), (3.25, .6), (3.75, .7)], .6)
    for k in range(8): [T.n('b', i, k * 4 + x, .4, N8[k][0] + o, .95) for i, o in (('tbs', 12), ('hns', 19), ('tbs', 0)) for x in (0, .75, 1.5, 3)]
    pads(T, 'b', 32, P2[8:], 'choir', 55, 74, .75); T.line('b', 'hn', 32, A8, .95); T.line('b', 'tb', 32, A8, .85, -12); T.line('b', 'tr', 64, B8, .8); T.line('b', 'vn', 64, B8, .95); T.line('b', 'vn', 96, A8, 1, 14); T.line('b', 'tr', 96, A8, .9, 2); T.line('b', 'hn', 96, A8, .95, 2); T.line('b', 'tb', 128, B8, .9, -10); T.line('b', 'vn', 128, B8, 1, 2); T.line('b', 'tr', 128, B8, .85, 2); bass(T, 'b', 0, P2, 'tu', .85, 0, -12); [fill(T, 'b', x) for x in (28, 60, 92, 124, 156)]; [T.n('b', 'crash', x, 4, 0, .85) for x in (0, 32, 64, 96, 128)]; [T.n('b', 'braam', x, 6, 38, .9) for x in (0, 16)]; return T
def epi():
    T = Track('epi', 68, 20, 0); P = CM + [ch(43, M_), ch(50, M_), ch(45, M_), ch(47)] + CM
    pads(T, 'a', 0, P, 'pad', 50, 69, .45); ost(T, 'a', 0, P, 'pno', [0, 2, 3, 4, 5, 4, 3, 2], .36, 0, 0); T.line('a', 'solo', 0, M8, .5, 12); T.line('a', 'vc', 48, M8, .55); bass(T, 'a', 0, P, 'cb', .4, 0, -12)
    mid = [(74, 2), (73, 1), (71, 1), (69, 3), (66, 1), (69, 2), (73, 2), (71, 4)]; pads(T, 'b', 0, P, 'va', 55, 69, .45); pads(T, 'b', 0, P, 'vc', 43, 57, .45); T.line('b', 'hn', 0, M8, .5); T.line('b', 'vn', 32, mid, .7); T.line('b', 'vn', 48, M8, .8, 12); T.line('b', 'hn', 48, M8, .7); pads(T, 'b', 48, CM, 'choir', 57, 74, .5); drum(T, 'b', 32, 12, 'timp', [(0, .5)], .5); T.n('b', 'swell', 44, 4, 0, .7); T.n('b', 'crash', 48, 4, 0, .5); return T
ALL = dict(title=title, valley=valley, river=river, relay=relay, road=road, city=city, dam=dam, epi=epi)
if __name__ == '__main__':
    for k in sys.argv[2:]: L = ALL[k]().render(); json.dump({'loop': L, 'lead': 0}, open(OUT + f'.{k}.json', 'w'))
