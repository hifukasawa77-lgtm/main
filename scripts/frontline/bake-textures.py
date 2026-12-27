"""フロントライン・ゼロの質感を焼く（numpy + Pillow。通信なし）。
  python3 scripts/frontline/bake-textures.py            … 全部
  python3 scripts/frontline/bake-textures.py brick fire … 名前を指定
素材: unity-frontline/Assets/Resources/FrontlineTextures/*.png（生成画像15種）＋この場で計算する模様。
出力: assets/frontline/tex/<名前>.webp（色） / <名前>_n.webp（法線。明るさを高さとみなす）"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
SRC = R + '/unity-frontline/Assets/Resources/FrontlineTextures/'
OUT = R + '/assets/frontline/tex/'
S = 1024
os.makedirs(OUT, exist_ok=True)

def noise(beta=2.0, seed=0, n=S, lo=0, hi=1e9, aniso=(1, 1)):
    """つなぎ目の無い 1/f^beta 雑音（0..1 に正規化）"""
    r = np.random.default_rng(seed)
    f = np.fft.rfft2(r.standard_normal((n, n)))
    ky = np.fft.fftfreq(n)[:, None] * n * aniso[1]; kx = np.fft.rfftfreq(n)[None, :] * n * aniso[0]
    k = np.hypot(kx, ky); k[0, 0] = 1
    f *= k ** (-beta / 2) * (k >= lo) * (k <= hi); f[0, 0] = 0
    a = np.fft.irfft2(f, (n, n)); a = (a - a.mean()) / (a.std() + 1e-9)
    return np.clip(a * 0.2 + 0.5, 0, 1)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * (t[..., None] if np.ndim(t) == 2 and np.ndim(a) != 2 else t)
def C(h): return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
def blur(a, s):
    n = a.shape[0]; ky = np.fft.fftfreq(n)[:, None]; kx = np.fft.rfftfreq(n)[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (kx * kx + ky * ky)), a.shape)
def voronoi(cells, seed, n=S):
    r = np.random.default_rng(seed); p = r.random((cells, cells, 2)); idr = r.random((cells, cells))
    y, x = np.mgrid[0:n, 0:n] / n * cells; iy, ix = y.astype(int), x.astype(int)
    f1 = np.full((n, n), 9.); f2 = f1.copy(); ident = np.zeros((n, n))
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cy, cx = (iy + dy) % cells, (ix + dx) % cells
            d = np.hypot(iy + dy + p[cy, cx, 0] - y, ix + dx + p[cy, cx, 1] - x)
            m = d < f1; f2 = np.where(m, f1, np.minimum(f2, d)); ident = np.where(m, idr[cy, cx], ident); f1 = np.where(m, d, f1)
    return f1, f2, ident
def save(name, a, q=88, size=S):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    if im.size[0] != size: im = im.resize((size, size * im.size[1] // im.size[0]), Image.LANCZOS)
    im.save(OUT + name + '.webp', quality=q, method=6)
def normal(name, h, k, size=S):
    size = min(size, 1024 if name in ('grass', 'mud', 'gravel', 'brick', 'plaster', 'rock', 'soil') else 512)
    h = h - blur(h, 60)
    h = np.tanh(h * 2.2) * .5 if k > 0 else h
    k = abs(k) * S / 1024 * 3.2
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    l = np.sqrt(dx * dx + dy * dy + 1)
    save(name + '_n', np.stack([-dx / l, dy / l, 1 / l], -1) * .5 + .5, 84, size)

def photo(name, src, k, grade=None, size=S):
    a = np.asarray(Image.open(SRC + src + '.png').convert('RGB').resize((S, S), Image.LANCZOS), float) / 255
    if grade: a = grade(a)
    save(name, a, 86, size); g = a.mean(-1); normal(name, g + .5 * blur(g, 2), k, size)
def desat(s, tint, gain=1.): return lambda a: np.clip((a.mean(-1, keepdims=True) * (1 - s) + a * s) * C(tint) * 2 * gain, 0, 1)

def concrete(): photo('concrete', 'Concrete', 1.6, desat(.8, '7c7a76'))
def bark(): photo('bark', 'Bark', 3, desat(.35, '7a7064', .9), 512)
def burnt(): photo('burnt', 'Burnt', 2.6, None, 512)
def camoA(): photo('camoA', 'CamoAzure', .8, desat(.62, '7b8076', .95))
def camoE(): photo('camoE', 'CamoEmber', .8, desat(.72, '807a70', .8))
def camoZ(): photo('camoZ', 'CamoAzure', .8, desat(.06, '6f7072', .62))
def cloth(): photo('cloth', 'Cloth', 1.4, None, 512)
def crate(): photo('crate', 'Crate', 2.2, desat(.7, '7d7a72', .9), 512)
def crater(): photo('crater', 'Crater', 2.4, None, 512)
def soil(): photo('soil', 'Ground', 2.2, desat(.75, '7a7870', .82))
def metalA(): photo('metalA', 'MetalAzure', 1.4, desat(.5, '7c8078', .95))
def metalE(): photo('metalE', 'MetalEmber', 1.4, desat(.75, '7d7a72', .85))
def metalD(): photo('metalD', 'MetalDark', .7, None)
def rust(): photo('rust', 'MetalRust', 1.8, desat(.7, '7c7872', .85))
def sandbag(): photo('sandbag', 'Sandbag', 2.4, desat(.8, '7c7a74', .85))
def skin(): photo('skin', 'Skin', .5, desat(.32, '84796f', 1.3), 512)

def grass():
    r = np.random.default_rng(5); im = Image.new('RGB', (S, S), (48, 46, 28)); h = Image.new('L', (S, S), 40)
    d, dh = ImageDraw.Draw(im), ImageDraw.Draw(h); n1 = noise(2.4, 3)
    for i in range(52000):
        x, y = r.random(2) * S; a = r.normal(-1.57, 1.0); L = r.uniform(8, 30); t = i / 52000
        g = .35 + .65 * t; dry = n1[int(y) % S, int(x) % S] + r.normal(0, .13) > .56
        c = np.array([120, 108, 62] if dry else [78, 92, 40]) * g * r.uniform(.75, 1.2)
        x2, y2 = x + np.cos(a) * L, y + np.sin(a) * L
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -40 < x + ox < S + 40 and -40 < y + oy < S + 40:
                    d.line((x + ox, y + oy, x2 + ox, y2 + oy), tuple(int(v) for v in np.clip(c, 0, 255)), 2)
                    dh.line((x + ox, y + oy, x2 + ox, y2 + oy), int(40 + 200 * t * r.uniform(.7, 1)), 2)
    save('grass', np.asarray(im, float) / 255, 84); normal('grass', np.asarray(h, float) / 255, 1.3)
def mud():
    a, b, c = noise(2.6, 11), noise(1.6, 12), noise(2.1, 13, lo=6)
    f1, f2, _ = voronoi(38, 14); peb = ss(.33, .12, f1) * (noise(2.2, 15, lo=4) > .56)
    h = a * .5 + b * .35 + peb * .25; col = mix(C('2c2219'), C('6a5540'), np.clip(h * 1.2 - .1, 0, 1))
    wet = ss(.47, .40, c); col = mix(col, col * .55, wet); col = mix(col, C('7c7063') * (.7 + .6 * b[..., None]), peb * .8)
    save('mud', col); normal('mud', h * (1 - .7 * wet), 3)
def gravel():
    f1, f2, i = voronoi(46, 21); g1, g2, j = voronoi(110, 22); n = noise(1.5, 23); w = noise(2.4, 24)
    s = ss(.02, .22, f2 - f1); s2 = ss(.02, .25, g2 - g1); m = (w > .47)
    h = np.where(m, s * (.6 + .4 * i), s2 * (.35 + .3 * j)); sh = np.where(m, i, j)
    col = mix(C('3b352d'), C('8b8375'), np.clip(h * (.55 + .6 * sh) + (n - .5) * .7, 0, 1))
    save('gravel', col); normal('gravel', h * .8 + n * .2, 2.2)
def rock():
    r1 = 1 - abs(noise(2.2, 31, aniso=(1, .6)) * 2 - 1); r2 = 1 - abs(noise(1.9, 32, lo=5) * 2 - 1); n = noise(1.4, 33)
    f1, f2, i = voronoi(7, 34); crack = ss(.0, .035, f2 - f1 + (n - .5) * .08)
    h = r1 * .5 + r2 * .35 + n * .2 + crack * .2 + i * .15
    col = mix(C('34322f'), C('8d887e'), np.clip((h - .45) * 1.25, 0, 1)); col = mix(col, C('4d5234'), ss(.55, .68, noise(2.3, 35)) * .55)
    save('rock', col); normal('rock', h, 3.4)
def snow():
    a, b = noise(2.7, 41), noise(1.2, 42); h = a * .8 + b * .2
    col = mix(C('aebccb'), C('eef3f7'), np.clip(h * 1.3 - .1, 0, 1)); d = ss(.60, .72, noise(2.2, 43, lo=3)); col = mix(col, C('6d6a5e'), d * .35)
    save('snow', col, 90); normal('snow', h, 1.5)
def asphalt():
    n, b = noise(.5, 51), noise(2.4, 52); f1, f2, i = voronoi(6, 53); cr = ss(.012, .0, f2 - f1 + (noise(1.8, 54) - .5) * .2) * ss(.5, .6, noise(2.4, 56))
    col = mix(C('25262a'), C('5b5a58'), np.clip(n * .7 + b * .5 - .15, 0, 1)); col = mix(col, C('15140f'), cr * .85); col = mix(col, C('6b5b45'), ss(.56, .72, noise(2.5, 55)) * .5)
    save('asphalt', col); normal('asphalt', n * .35 + (1 - cr) * .6, 1.6)
def bricks(rows=16, cols=8, seed=61, jit=1.):
    y, x = np.mgrid[0:S, 0:S] / S; r = np.random.default_rng(seed); w = (noise(2, seed + 1, lo=8) - .5) * .012
    v = (y + w) * rows; iy = np.floor(v).astype(int) % rows; u = (x + w) * cols + (iy % 2) * .5; ix = np.floor(u).astype(int) % cols
    fu, fv = u % 1, v % 1; e = np.minimum(np.minimum(fu, 1 - fu) * rows / cols * 1.0 * cols / rows * 2, np.minimum(fv, 1 - fv))
    return ss(.05, .13, e), r.random((rows, cols))[iy, ix], r.random((rows, cols))[ix % rows, iy % cols] if rows <= cols else r.random((rows, cols))[iy, (ix + 3) % cols]
def brick():
    m, i, j = bricks(); n = noise(1.5, 65); b = noise(2.4, 66)
    col = mix(C('5a2f22'), C('9a5a42'), np.clip(i * .8 + (n - .5) * .9 + .1, 0, 1)); col = mix(col, C('3a2a26'), (j > .86) * .7); col = mix(C('817a6e') * (.6 + .7 * n[..., None]), col, m)
    col = col * (1 - .45 * ss(.5, .72, b)[..., None]); save('brick', col); normal('brick', m * (.7 + .2 * i) + n * .25, 2.6)
def plaster():
    m, i, j = bricks(); n, b = noise(1.3, 71), noise(2.5, 72); hole = ss(.655, .672, b + (n - .5) * .16)
    f1, f2, _ = voronoi(5, 73); cr = ss(.018, 0, f2 - f1 + (noise(1.9, 74) - .5) * .16) * ss(.45, .6, noise(2.4, 75))
    base = mix(C('8f8776'), C('c3b9a4'), np.clip(b * .4 + n * .6, 0, 1)); st = noise(2.2, 76, aniso=(4, .5)); base = mix(base, C('59503f'), ss(.55, .8, st) * .6)
    br = mix(C('706a60'), mix(C('5a3226'), C('91583f'), i), m); col = mix(mix(base, C('2c2822'), cr * .8), br * .85, hole)
    rim = ss(.64, .66, b + (n - .5) * .16) * (1 - hole); col = mix(col, C('d8d0be'), rim * .5)
    save('plaster', col); normal('plaster', np.where(hole > .5, m * .4 + n * .2, .85 + n * .12) - cr * .4, 2.4)
def roof():
    y, x = np.mgrid[0:S, 0:S] / S; rows, cols = 12, 10; v = y * rows; iy = np.floor(v).astype(int); u = x * cols + (iy % 2) * .5; ix = np.floor(u).astype(int) % cols
    fu, fv = u % 1 - .5, v % 1; r = np.random.default_rng(81); i = r.random((rows, cols))[iy, ix]; n = noise(1.5, 82)
    h = np.sqrt(np.clip(1 - (fu * 2) ** 2, 0, 1)) * .5 + fv * .5; col = mix(C('38241d'), C('8a5038'), np.clip(i * .6 + n * .5 - .05, 0, 1)) * (.35 + .75 * ss(0, .25, fv) * ss(0, .5, h))[..., None]
    col = mix(col, C('4a4f33'), ss(.55, .75, noise(2.4, 83)) * .6); save('roof', col); normal('roof', h + n * .1, 3)
def planks():
    y, x = np.mgrid[0:S, 0:S] / S; k = 7; iu = np.floor(x * k).astype(int); fu = x * k % 1; r = np.random.default_rng(91); i = r.random(k)[iu]
    g = noise(1.7, 92, aniso=(9, .35)); g2 = noise(1.1, 93, aniso=(16, .2)); g = np.take_along_axis(g, (np.arange(S)[None, :] + 0 * iu), 1)
    off = (iu * 137) % S; g = g[(np.arange(S)[:, None] + off) % S, np.arange(S)[None, :]]; e = ss(.0, .035, np.minimum(fu, 1 - fu))
    seam = np.ones((S, S))
    for q in range(k): yy = int(r.random() * S); seam[(yy - 2) % S:(yy + 2) % S + 1, iu[0] == q] = .1
    h = (g * .6 + g2 * .4); col = mix(C('3a2e22'), C('8a765c'), np.clip(h * 1.1 + (i - .5) * .4 - .05, 0, 1)) * (e * seam * .85 + .15)[..., None]
    save('planks', col); normal('planks', h * .5 + e * seam * .6, 2.2)
def corrug():
    y, x = np.mgrid[0:S, 0:S] / S; h = np.sin(x * 2 * np.pi * 14) * .5 + .5; n, b = noise(1.4, 101), noise(2.3, 102, aniso=(2, .6)); ru = ss(.47, .62, b + (n - .5) * .3)
    col = mix(C('565b5c') * (.75 + .5 * n[..., None]), mix(C('4a2413'), C('8c5230'), n), ru) * (.55 + .5 * h)[..., None]; save('corrug', col, size=512); normal('corrug', h * .9 + n * .08, 1.6, 512)

# ---- 透け抜きの草木（RGBA） ----
def rgba(name, im, size, q=88):
    im = im.resize(size, Image.LANCZOS); a = np.asarray(im, float) / 255; al = a[..., 3:]; w = al.copy(); c = a[..., :3] * al  # 縁の黒ずみを防ぐため色を外へにじませる
    for s in (2, 5, 12, 30):
        k = np.stack([np.asarray(Image.fromarray((np.clip(c[..., i], 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(s)), float) / 255 for i in range(3)], -1)
        kw = np.asarray(Image.fromarray((np.clip(w[..., 0], 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(s)), float)[..., None] / 255
        c = np.where(w > .5, c, np.where(kw > .004, k / np.maximum(kw, .004), c)); w = np.where(kw > .004, 1, w)
    out = np.concatenate([np.clip(c, 0, 1), al], -1); Image.fromarray((out * 255).astype('uint8')).save(OUT + name + '.webp', quality=q, method=6, exact=True)
def tuft():
    """草むら4種を横に並べた1枚（緑・枯れ・丈高・花つき）"""
    N = 512; W = Image.new('RGBA', (N * 4, N)); r = np.random.default_rng(7)
    for k in range(4):
        im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im); cnt = [95, 80, 60, 80][k]
        for i in range(cnt):
            x0 = N / 2 + r.normal(0, N * .15); H = N * r.uniform(.35, [.75, .7, .96, .7][k]); lean = r.normal(0, .32) + (x0 - N / 2) / N * .9; w = r.uniform(3, 7)
            base = np.array([[88, 104, 48], [150, 134, 84], [112, 116, 62], [92, 104, 52]][k]) * r.uniform(.6, 1.15); P = []
            for t in np.linspace(0, 1, 9): P.append((x0 + lean * H * t ** 1.8, N - 2 - H * t * (1 - .12 * abs(lean) * t), w * (1 - t) ** .7, t))
            for a, b in zip(P, P[1:]):
                c = tuple(int(v) for v in np.clip(base * (.42 + .75 * a[3]), 0, 255)) + (255,)
                d.polygon([(a[0] - a[2], a[1]), (a[0] + a[2], a[1]), (b[0] + b[2], b[1]), (b[0] - b[2], b[1])], c)
            if k == 3 and r.random() < .22: x, y = P[-1][:2]; d.ellipse((x - 7, y - 6, x + 7, y + 6), (206, 196, 170, 255))
            if k == 2 and r.random() < .5:
                for t in np.linspace(.75, 1, 7): x = x0 + lean * H * t ** 1.8; y = N - H * t; d.ellipse((x - 5, y - 7, x + 5, y + 7), (166, 146, 96, 255))
        W.paste(im, (N * k, 0))
    rgba('tuft', W, (1024, 256))
def branch():
    """針葉の枝・広葉の枝・枯れ枝・つた の 2x2"""
    N = 1024; W = Image.new('RGBA', (N * 2, N * 2)); r = np.random.default_rng(8)
    def twig(d, x, y, a, L, w, depth, kind):
        x2, y2 = x + np.cos(a) * L, y + np.sin(a) * L; d.line((x, y, x2, y2), (62, 50, 38, 255), max(2, int(w)))
        n = int(L / (6 if kind == 0 else 22))
        for i in range(n):
            t = (i + r.random()) / n; px, py = x + (x2 - x) * t, y + (y2 - y) * t
            if kind == 0:
                for s in (-1, 1):
                    q = a + s * r.uniform(.6, 1.05); l = r.uniform(26, 46) * (1.1 - .4 * t); g = r.uniform(.5, 1.15); d.line((px, py, px + np.cos(q) * l, py + np.sin(q) * l), (int(58 * g), int(78 * g), int(46 * g), 255), 4)
            elif kind == 1 and depth < 2:
                q = a + r.normal(0, 1.1); l = r.uniform(28, 52); g = r.uniform(.5, 1.2); ax, ay = np.cos(q), np.sin(q); c = (int(92 * g), int(100 * g), int(44 * g), 255); ww = l * .3
                d.polygon([(px, py), (px + ax * l * .4 - ay * ww, py + ay * l * .4 + ax * ww), (px + ax * l, py + ay * l), (px + ax * l * .4 + ay * ww, py + ay * l * .4 - ax * ww)], c); d.line((px, py, px + ax * l * .9, py + ay * l * .9), (int(60 * g), int(66 * g), int(30 * g), 255), 2)
        if depth > 0:
            m = [9, 7, 6, 6][kind]
            for i in range(m):
                t = .12 + .85 * (i + r.random() * .5) / m; s = 1 if i % 2 else -1; twig(d, x + (x2 - x) * t, y + (y2 - y) * t, a + s * r.uniform(.5, .95), L * r.uniform(.32, .5) * (1.15 - .6 * t), w * .5, depth - 1, kind)
    for k in range(4):
        im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im); kind = [0, 1, 2, 1][k]; twig(d, N / 2, N - 6, -1.5708, N * .82, 16, 2 if kind else 1, kind)
        if k == 3: twig(d, N * .4, N - 6, -2.0, N * .6, 12, 2, 1); twig(d, N * .6, N - 6, -1.1, N * .6, 12, 2, 1)
        W.paste(im, ((k % 2) * N, (k // 2) * N))
    rgba('branch', W, (1024, 1024))

# ---- 煙と爆発（R=濃さ G=熱 B=陰影） ----
def fire():
    """8x8 の連番。中心から巻き上がる球の集まりを雑音でちぎる。陰影は濃さの勾配から"""
    n = 192; F = 64; r = np.random.default_rng(9); sheet = np.zeros((n * 8, n * 8, 3)); y, x = np.mgrid[0:n, 0:n] / n * 2 - 1
    big = [noise(2.0, 200 + i, 512, lo=2) for i in range(3)]; puffs = [(r.uniform(0, 6.28), r.uniform(.1, 1) ** .7, r.uniform(.5, 1.1), r.random()) for _ in range(46)]
    for f in range(F):
        t = f / (F - 1); den = np.zeros((n, n)); g = 1 - (1 - t) ** 4
        for a, d, s, ph in puffs:
            R0 = .60 * g * d; px = np.cos(a) * R0; py = np.sin(a) * R0 * .85 - .16 * t * d; sz = (.10 + .20 * g) * s
            q = np.hypot(x - px, y - py) / sz; den = np.maximum(den, np.clip(1 - q, 0, 1) ** .55 * (1 - .15 * ph))
        def smp(b, sc, dx, dy): return b[((y * sc + dy) * 256).astype(int) % 512, ((x * sc + dx) * 256).astype(int) % 512]
        w = smp(big[0], .9 / (0.5 + g * .8), 0, t * .35) * .6 + smp(big[1], 1.9 / (0.5 + g * .8), .3, t * .6) * .4
        k = np.clip(den * 1.35 + (w - .5) * 1.35 - .12 - .62 * t ** 1.9, 0, 1); edge = ss(1., .72, np.hypot(x, y)); k = ss(0, .55, k) * edge
        heat = np.clip(1.5 * (1 - t * 2.1) + (smp(big[2], 1.2, t * .2, t * .5) - .5) * 2.4 * (0.25 + t) + (den - .6) * .5, 0, 1) * k
        gx = np.roll(k, 3, 1) - np.roll(k, -3, 1); gy = np.roll(k, 3, 0) - np.roll(k, -3, 0); sh = np.clip(.52 - gy * .55 - gx * .2 + (w - .5) * .9, 0, 1)
        i, j = divmod(f, 8); sheet[i * n:(i + 1) * n, j * n:(j + 1) * n] = np.stack([k, heat, sh], -1)
    save('fire', sheet, 82, 1536)
def smoke():
    n = 256; sheet = np.zeros((n * 4, n * 4, 3)); y, x = np.mgrid[0:n, 0:n] / n * 2 - 1; r = np.random.default_rng(10)
    for f in range(16):
        w = noise(2.3, 300 + f, n, lo=1.5); w2 = noise(1.8, 330 + f, n, lo=5); den = np.zeros((n, n))
        for _ in range(16): a, d, s = r.uniform(0, 6.28), r.uniform(0, .5), r.uniform(.25, .48); den = np.maximum(den, np.clip(1 - np.hypot(x - np.cos(a) * d, y - np.sin(a) * d) / s, 0, 1) ** .6)
        k = ss(.05, 1.0, den * 1.25 + (w - .5) * .75 + (w2 - .5) * .22) * ss(1, .6, np.hypot(x, y)); b = blur(k, 5); gy = np.roll(b, 5, 0) - np.roll(b, -5, 0); gx = np.roll(b, 5, 1) - np.roll(b, -5, 1)
        i, j = divmod(f, 4); sheet[i * n:(i + 1) * n, j * n:(j + 1) * n] = np.stack([k, w2 * k, np.clip(.55 - gy * 1.5 - gx * .5 + (w2 - .5) * .7, 0, 1)], -1)
    save('smoke', sheet, 84)
def flash():
    """発砲炎4種（2x2）"""
    n = 256; sheet = np.zeros((n * 2, n * 2, 3)); y, x = np.mgrid[0:n, 0:n] / n * 2 - 1; r = np.random.default_rng(12)
    for f in range(4):
        a = np.arctan2(y, x); d = np.hypot(x, y); k = np.zeros((n, n))
        for _ in range(7): q = r.uniform(-3.14, 3.14); w = r.uniform(.10, .3); L = r.uniform(.45, .95); da = np.abs((a - q + np.pi) % (2 * np.pi) - np.pi); k = np.maximum(k, np.clip(1 - da / w * (0.4 + d * 1.2), 0, 1) * np.clip(1 - d / L, 0, 1))
        k = np.clip(k * 1.3 * (.6 + .8 * noise(1.8, 400 + f, n)) + np.exp(-d * d * 22) * 1.2, 0, 1) * ss(1, .8, d); i, j = divmod(f, 2); sheet[i * n:(i + 1) * n, j * n:(j + 1) * n] = np.stack([k, k ** 1.7, k ** 3], -1)
    save('flash', sheet, 88, 512)
def hole():
    n = 256; y, x = np.mgrid[0:n, 0:n] / n * 2 - 1; d = np.hypot(x, y); a = np.arctan2(y, x); w = noise(1.8, 500, n); e = d + (w - .5) * .5
    c = mix(C('050505'), C('a09a90') * (.7 + .5 * w[..., None]), ss(.13, .3, e)); al = ss(.62, .34, e); save('hole', np.concatenate([c, al[..., None]], -1), 88, 128)
def water(): h = noise(2.1, 600, 512, lo=3) + .4 * noise(1.6, 601, 512, lo=10); global S; o = S; S = 512; normal('water', h, 3, 512); S = o; 

ALL = {k: v for k, v in list(globals().items()) if callable(v) and k in '''concrete bark burnt camoA camoE camoZ cloth crate crater soil metalA metalE metalD rust sandbag skin
 grass mud gravel rock snow asphalt brick plaster roof planks corrug tuft branch fire smoke flash hole water'''.split()}
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: ALL[k](); print(k, flush=True)
