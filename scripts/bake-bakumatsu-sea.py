#!/usr/bin/env python3
"""幕末風雲記の海戦の背景（assets/battlefields/umi.webp）を、薩英戦争の絵 satuei.webp の海から組み直す。
海面は、同じ高さ（同じ遠さ）の海を小片に切り、継ぎ目が最も目立たない線でつないで横へ広げる。
色の大きなむらは小片から抜いておき、奥行きだけで決めた色へ細部を乗せる（小片ごとの明るさの段が出ない）。
岩礁の位置は assets/bakumatsu/js/fields.js の umi の 'x' と対。動かしたら両方直す。
使い方: python3 scripts/bake-bakumatsu-sea.py [出力先]"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/battlefields/satuei.webp')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets/battlefields/umi.webp')
W, H, HZ = 1672, 941, 196                      # HZ=水平線
rng = np.random.default_rng(11)
src = Image.open(SRC).convert('RGB')
S0, S1 = 238, 846                              # 元の絵で海だけが続く高さ
h = H - HZ
sea = np.asarray(src.crop((0, S0, W, S1)).resize((W, h), Image.LANCZOS)).astype(np.float32)
ky = h / (S1 - S0)

# 使ってよい所（陸・岩・島を外す）
ok = np.zeros((h, W), bool)
for y in range(h):
    sy = S0 + y / ky
    ok[y, int(np.interp(sy, [238, 300, 420, 600, 700, 780, 846], [1000, 1010, 1060, 960, 1000, 1080, 1150])):] = True
def ban(x0, y0, x1, y1): ok[max(0, int((y0 - S0) * ky)):int((y1 - S0) * ky), x0:x1] = False
ban(1060, 262, 1340, 356)

# 大きな明暗を抜いて細部だけにする（使えない所は混ぜない）
def blur(a, m, r):
    n = int(r * 3); g = np.exp(-(np.arange(-n, n + 1) / r) ** 2 / 2); g /= g.sum(); F = np.fft.rfft(g, max(a.shape[:2]) + 2 * n + 1)
    def one(z, ax):                            # 端を折り返さない畳み込み
        L = max(a.shape[:2]) + 2 * n + 1; q = np.fft.irfft(np.fft.rfft(z, L, axis=ax) * (F[:, None] if ax == 0 else F[None]), L, axis=ax)
        return q[n:n + z.shape[0]] if ax == 0 else q[:, n:n + z.shape[1]]
    f = lambda z: one(one(z.astype(np.float64), 0), 1)
    d = f(m.astype(np.float32)) + 1e-4
    return np.stack([f(a[..., i] * m) / d for i in range(3)], -1)
low = blur(sea, ok, 26); det = (sea - low) * ok[..., None]
glint = blur(np.abs(det), ok, 40).mean(-1)     # きらめきの強さ

PH, PW, OV = 92, 190, 44
used = []
canvas = np.zeros((h, W, 3), np.float32); done = np.zeros((h, W), bool)
def cut(e):                                    # 縦に下りる最小の継ぎ目
    c = e.copy()
    for i in range(1, len(c)):
        p = np.pad(c[i - 1], 1, constant_values=1e9); c[i] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    out = np.zeros(len(c), int); out[-1] = int(c[-1].argmin())
    for i in range(len(c) - 2, -1, -1):
        j = out[i + 1]; a = max(0, j - 1); out[i] = a + int(c[i, a:j + 2].argmin())
    return out
for y in range(0, h, PH - OV):
    y0 = min(y, h - PH)
    for x in range(0, W, PW - OV):
        x0 = min(x, W - PW); sunny = np.exp(-((x0 + PW / 2 - 1180) / 250) ** 2); best = None
        for _ in range(260):
            sy = int(np.clip(y0 + rng.integers(-6 - y0 // 4, 7 + y0 // 9), 0, h - PH)); sx = int(rng.integers(955, W - PW))
            if not ok[sy:sy + PH, sx:sx + PW].all(): continue
            p = det[sy:sy + PH, sx:sx + PW]
            m = done[y0:y0 + PH, x0:x0 + PW]; q = canvas[y0:y0 + PH, x0:x0 + PW]
            e = float((((p - q) ** 2).mean(-1) * m).sum() / max(1, m.sum()))
            e += (glint[sy + PH // 2, sx + PW // 2] - (4.5 + 11 * sunny)) ** 2 * 1.4
            e += sum(26 for (a, b, c, d) in used if abs(a - sy) < 40 and abs(b - sx) < 60 and abs(c - y0) < 260 and abs(d - x0) < 700)  # 同じ波を近くで使い回さない
            if best is None or e < best[0]: best = (e, p, sy, sx)
        used.append((best[2], best[3], y0, x0)); p = best[1]; q = canvas[y0:y0 + PH, x0:x0 + PW]; m = done[y0:y0 + PH, x0:x0 + PW]
        err = ((p - q) ** 2).mean(-1); a = np.ones((PH, PW), np.float32); rr, cc = np.arange(PH)[:, None], np.arange(PW)[None]
        if x0 and m[-1, 0]: a = np.minimum(a, np.clip((cc - cut(err[:, :OV])[:, None] + 3) / 6, 0, 1))
        if y0 and m[0, PW // 2]: a = np.minimum(a, np.clip((rr - cut(err[:OV].T)[None, :] + 3) / 6, 0, 1))
        a = np.where(m, a, 1)[..., None]; canvas[y0:y0 + PH, x0:x0 + PW] = q * (1 - a) + p * a; done[y0:y0 + PH, x0:x0 + PW] = True

# 奥行きで決めた地の色 ＋ 日の当たる帯
yy = np.linspace(0, 1, h)[:, None]; xx = np.arange(W)[None, :]
stops = [0, .05, .16, .38, .7, 1]; col = [(116, 138, 158), (84, 112, 140), (52, 86, 120), (32, 70, 106), (22, 66, 98), (18, 62, 88)]
base = np.stack([np.interp(yy[:, 0], stops, [c[i] for c in col]) for i in range(3)], -1)[:, None, :]
sun = np.exp(-((xx - 1180) / (190 + yy * 240)) ** 2) * (1 - yy * .72)
swell = 1 + .045 * np.sin(xx / 310 + yy * 7.3 + .8) * np.sin(yy * 11 - xx / 520) # 弱いうねり
im = base * swell[..., None] + sun[..., None] * np.array([62, 54, 38]) + canvas * (1.02 + .15 * yy[..., None])

out = Image.new('RGB', (W, H)); top = src.crop((560, 0, W, 214)).resize((W, int(214 * W / 1112)), Image.LANCZOS)
c = top.size[1] - HZ; out.paste(top.crop((0, c, W, c + HZ)), (0, 0)); a = np.asarray(out).astype(np.float32).copy(); a[HZ:] = im
for i in range(-3, 9):                          # 水平線をなじませる
    k = np.exp(-(i / 4) ** 2) * .55; a[HZ + i] = a[HZ + i] * (1 - k) + np.array([150, 164, 176]) * k

# 岩礁。青い海でない所（岩と白波）だけを移す
def rock(box, at, scale, flip):
    r = src.crop(box); r = r.resize((int(r.width * scale), int(r.height * scale)), Image.LANCZOS)
    if flip: r = r.transpose(Image.FLIP_LEFT_RIGHT)
    p = np.asarray(r).astype(np.float32); m = ((p[..., 2] - p[..., 0] < 16) | (p.min(-1) > 150)).astype(np.uint8) * 255
    m = Image.fromarray(m).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(3.4)); m = np.asarray(m) / 255.
    hh, ww = m.shape; ex = np.minimum(np.arange(ww), np.arange(ww)[::-1]) / ww; ey = np.minimum(np.arange(hh), np.arange(hh)[::-1]) / hh
    m = (m * np.clip(ex * 12, 0, 1)[None] * np.clip(ey * 9, 0, 1)[:, None])[..., None]; y, x = at[1] - hh // 2, at[0] - ww // 2
    sh = np.asarray(Image.fromarray((m[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)))[..., None] / 255.
    a[y + 10:y + 10 + hh, x:x + ww] *= 1 - .3 * sh; s = a[y:y + hh, x:x + ww]; a[y:y + hh, x:x + ww] = s * (1 - m) + p * m
R1, R2 = (1080, 280, 1330, 345), (560, 455, 1030, 560)
rock(R1, (1096, 372), 1.5, 0); rock(R1, (520, 572), 1.75, 1); rock(R2, (1330, 772), .62, 0)
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(OUT, quality=90, method=6); print(OUT, os.path.getsize(OUT) // 1024, 'KB')
