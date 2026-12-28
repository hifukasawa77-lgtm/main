#!/usr/bin/env python3
"""bake-sengoku-omen.py — 天の巡り（豊作・豊漁・凶作・飢饉・地震・噴火・洪水・台風・大雪・干ばつ）の絵を焼く。

模型を並べた絵は漫画のように見える（2026-12-28 深澤指摘）。そこで写実の風景画（assets/sengoku/gpt/battles）を
土台に、雪・雨・濁流・ひび割れ・地割れ・噴煙を、その絵の遠近と光に合わせて重ねる。人物は置かない。
  python3 scripts/bake-sengoku-omen.py            全部
  python3 scripts/bake-sengoku-omen.py flood blizzard 名前を選ぶ
噴火の山と噴煙だけは bake-sengoku-volcano.py（Blender）で先に焼いた透過の絵を使う: VOLCANO=<png>
出力: assets/sengoku/scenes/omen-<出来事>.webp（1536x864）。依存: numpy, Pillow。
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
GPT, OUT = os.path.join(ROOT, 'assets/sengoku/gpt'), os.environ.get('SCENES_OUT') or os.path.join(ROOT, 'assets/sengoku/scenes')
W, H = 1672, 941
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
rng = np.random.default_rng(7)

def load(p): return (np.asarray(Image.open(os.path.join(GPT, p)).convert('RGB').resize((W, H), Image.LANCZOS), np.float32) / 255) ** 2.2
def plate(n): return load(f'battles/sengoku-battlefield-{n}-gpt-image-2.webp')
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(a, r):
    if a.ndim == 3: return np.stack([blur(a[..., i], r) for i in range(a.shape[2])], -1)
    k = max(1, int(r / 4)); h, w = a.shape  # 大きなぼかしは縮めてから
    im = Image.fromarray(a.astype(np.float32), 'F')
    if k > 1: im = im.resize((max(2, w // k), max(2, h // k)), Image.BOX)
    q = np.pad(np.asarray(im), int(3 * r / k) + 1, mode='edge'); n = int(3 * r / k); g = np.exp(-.5 * (np.arange(-n, n + 1) / max(.3, r / k)) ** 2); g /= g.sum()
    q = np.apply_along_axis(lambda v: np.convolve(v, g, 'same'), 0, q) if q.shape[1] < 60 else sum(g[i + n] * np.roll(q, i, 0) for i in range(-n, n + 1)); q = sum(g[i + n] * np.roll(q, i, 1) for i in range(-n, n + 1)); q = q[n + 1:-n - 1, n + 1:-n - 1]
    return np.asarray(Image.fromarray(q.astype(np.float32), 'F').resize((w, h), Image.BICUBIC)) if k > 1 else q
def lum(a): return a @ np.array([.21, .72, .07], np.float32)
def mix(a, b, m): return a + (b - a) * (m[..., None] if np.ndim(m) == 2 else m)
def C(*v): return (np.array(v, np.float32) / 255) ** 2.2
def sat(a, k): l = lum(a)[..., None]; return np.clip(l + (a - l) * k, 0, None)
def vhash(i, j, s=0): v = np.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - np.floor(v)
def vn(x, y, s=0):
    x, y = x.astype(np.float64), y.astype(np.float64); i, j = np.floor(x), np.floor(y); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    a, b, c, d = (vhash(i + p, j + q, s) for q in (0, 1) for p in (0, 1)); return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v).astype(np.float32)
def fbm(x, y, o=5, s=0, ridge=0):
    t, a = 0, .5
    for i in range(o): n = vn(x, y, s + i); t = t + a * ((1 - abs(2 * n - 1)) if ridge else n); x, y, a = x * 2.03 + 7.3, y * 2.03 + 3.1, a * .5
    return t / (1 - .5 ** o)
def poly(pts, soft=2): im = Image.new('L', (W, H)); ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255); return blur(np.asarray(im, np.float32) / 255, soft)
def ground(hy, cam=1.0): z = cam * 420 / np.maximum(YY - hy, .6); return (XX - W / 2) / 900 * z, z   # 地面の座標（地平線の高さ hy から）
def sample(a, x, y):  # 双一次。はみ出しは折り返す
    h, w = a.shape[:2]; x = np.abs(np.mod(x, 2 * w - 2) - 0); x = np.where(x > w - 1, 2 * w - 2 - x, x); y = np.mod(y, 2 * h - 2); y = np.where(y > h - 1, 2 * h - 2 - y, y)
    i, j = np.clip(x.astype(int), 0, w - 2), np.clip(y.astype(int), 0, h - 2); u, v = (x - i)[..., None], (y - j)[..., None]
    return ((a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v).astype(np.float32)
def smear(n, ang, length, wid, seed, bright=(.4, 1)):  # 風に流れる雨の筋・雪の粒（3倍で描いて縮める）
    r = np.random.default_rng(seed); im = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(im); c, s = np.cos(ang), np.sin(ang)
    for x, y, l, b in zip(r.uniform(-200, W * 2 + 200, n), r.uniform(-200, H * 2, n), r.uniform(.5, 1.3, n) * length * 2, r.uniform(*bright, n)): d.line([x, y, x + c * l, y + s * l], fill=int(255 * b), width=max(1, int(wid * 2)))
    return np.asarray(im.resize((W, H), Image.BOX), np.float32) / 255
def rain(a, k, ang=1.95, seed=3):
    out = a * (1 - .10 * k)
    for n, l, w, b, g in ((5200, 26, .5, .7, .20), (1900, 60, .8, .9, .20), (260, 120, 1.6, 2.2, .16)): out = out + (blur(smear(int(n * k), ang + (rng.random() - .5) * .05, l, w, seed + n), b) * g)[..., None] * C(190, 205, 215) * (.35 + blur(lum(a), 40)[..., None] * 1.5)
    sheet = ss(.45, .8, fbm(XX / 260 + YY / 620, YY / 1500, 4, 9)); return mix(out, C(120, 130, 138), sheet * .07 * k)
def flakes(a, k, seed=5):
    out = a
    for n, r0, r1, op in ((9000, .5, 1.1, .6), (2400, 1.1, 2.1, .72), (160, 3, 6, .42), (22, 11, 20, .16)):
        r = np.random.default_rng(seed + n); L = Image.new('L', (W, H)); d = ImageDraw.Draw(L)
        for x, y, s, b in zip(r.uniform(0, W, int(n * k)), r.uniform(0, H, int(n * k)), r.uniform(r0, r1, int(n * k)), r.uniform(.4, 1, int(n * k))): d.line([x - s * 1.9, y - s * .8, x + s * 1.9, y + s * .8], fill=int(255 * b), width=max(1, int(s * 1.7)))
        out = mix(out, C(236, 240, 246), blur(np.asarray(L, np.float32) / 255, max(.6, r0 * .5)) * op)
    return out
def cracks(x, z, s=0):  # ひび割れ: 一番目と二番目に近い点の差が小さい所。戻りは (割れ目からの遠さ, 板ごとの値)
    i, j = np.floor(x), np.floor(z); f1 = np.full(x.shape, 9., np.float32); f2 = f1.copy(); cid = np.zeros_like(f1)
    for p in (-1, 0, 1):
        for q in (-1, 0, 1):
            a, b = vhash(i + p, j + q, s), vhash(i + p, j + q, s + 5); d = np.hypot(i + p + .12 + a * .76 - x, j + q + .12 + b * .76 - z).astype(np.float32)
            n = d < f1; f2 = np.where(n, f1, np.minimum(f2, d)); cid = np.where(n, vhash(i + p, j + q, s + 9), cid); f1 = np.where(n, d, f1)
    return f2 - f1, cid.astype(np.float32)
def skymask(a, pts):  # 稜線の少し下までの目安の折れ線と、明るさで空を分ける
    y = np.interp(XX[0], [p[0] for p in pts], [p[1] for p in pts]); return ss(7, -7, YY - y[None])
def tone(a, exp=1., con=1.): x = np.clip(a * exp, 0, None); x = np.where(x < .72, x, .72 + (1 - np.exp(-(x - .72) / .28)) * .28); g = np.clip(x, 0, 1) ** (1 / 2.2); return np.clip(.5 + (g - .5) * con, 0, 1)
def save(k, a, exp=1., con=1., vig=.22, seed=1):
    g = tone(a, exp, con); r = np.hypot((XX - W / 2) / W, (YY - H / 2) / H); g = g * (1 - vig * ss(.35, .72, r))[..., None]; g = g + np.random.default_rng(seed).normal(0, .010, (H, W, 1))
    im = Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8)).resize((1536, 864), Image.LANCZOS); p = os.path.join(OUT, f'omen-{k}.webp'); im.save(p, quality=86, method=6); print(k, os.path.getsize(p) // 1024, 'KB', flush=True)

ROAD = [(0, 200), (120, 262), (330, 262), (480, 232), (620, 262), (820, 305), (900, 300), (1160, 255), (1330, 268), (1500, 290), (1672, 262)]
def huts():  # 街道の絵の、小屋と木（水や雪から守る所）
    return dict(left=poly([(50, 470), (58, 440), (110, 428), (258, 430), (316, 484), (300, 494), (278, 490), (278, 580), (190, 588), (180, 500), (60, 500)], 2.5), tree=poly([(0, 230), (60, 226), (138, 300), (126, 400), (60, 470), (0, 520)], 8), right=poly([(1446, 370), (1470, 330), (1560, 330), (1590, 372), (1588, 404), (1450, 404)], 2))

def harvest():
    a = plate('nakatomigawa'); g = lum(a); f = a[..., 1] - a[..., 0] * .72 - a[..., 2] * .2; green = ss(.004, .03, f) * ss(330, 420, YY) * ss(.02, .07, g); x, z = ground(170)
    ear = fbm(x * 95, z * 60, 3, 3); row = .5 + .5 * np.sin(z * 210 + fbm(x * 9, z * 9, 3) * 5); gold = C(206, 166, 84) * (.42 + 2.7 * g[..., None]) * (.72 + .5 * ear[..., None]) * (.90 + .14 * (row * ss(330, 620, YY))[..., None])
    a = mix(a, gold, green * .92); a = mix(a, a * np.array([1.10, 1.02, .84], np.float32), .8); beam = np.exp(-(((XX - 1180) / 620) ** 2 + ((YY - 60) / 300) ** 2)); a = a + beam[..., None] * C(255, 206, 128) * .34
    return save('harvest', a * 1.12, 1.12, 1.06)
def catch():
    a = plate('naval-empty'); b = load('naval/unit-kobaya-gpt-image-2.webp'); src = np.asarray(Image.open(os.path.join(GPT, 'naval/unit-kobaya-gpt-image-2.webp')).convert('RGB'), np.float32) / 255; src = src ** 2.2
    sea = ss(150, 172, YY); warm = np.exp(-((XX - 1010) / 420) ** 2); a = mix(a, C(255, 214, 160) * (lum(a)[..., None] * 1.25 + .12), (1 - sea) * .62); lum0 = lum(a); glint = ss(.045, .16, lum0 - blur(lum0, 9) + .035 * fbm(XX / 7, YY / 3, 3, 4)); a = a + (sea * warm * (glint * .8 + .10) * ss(760, 170, YY))[..., None] * C(255, 205, 140)
    # 群れる魚: 水面すぐ下の銀の光
    x, z = ground(120); sh = np.exp(-((XX - 760) / 250) ** 2 - ((YY - 640) / 74) ** 2) * ss(.30, .56, fbm(x * 9, z * 9, 4, 8)); r = np.random.default_rng(4); L = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(L)
    for _ in range(5200):
        px, py = r.normal(760, 190), r.normal(640, 48); t = r.normal(.12, .5); l = 5 + (py - 420) / 26 * r.uniform(.7, 1.2); c, s = np.cos(t), np.sin(t) * .5; d.line([px * 2 - c * l, py * 2 - s * l, px * 2 + c * l, py * 2 + s * l], fill=int(r.uniform(60, 255)), width=int(r.integers(2, 5)))
    fish = np.asarray(L.resize((W, H), Image.BOX), np.float32) / 255; a = mix(a, a * .8 + C(96, 150, 160) * .20, sh * .7); a = a + (fish * sh * ss(.45, .8, vn(XX / 7, YY / 4, 3)))[..., None] * C(214, 228, 228) * .75
    def boat(cx, cy, w, flip=0):
        nonlocal a; s = 1254 / w; u, v = (XX - cx) * s, (YY - cy) * s; u = -u if flip else u; q = sample(src, np.clip(u + 627, 0, 1253), np.clip(v + 627, 0, 1253)); redness = q[..., 0] / (q[..., 2] + .012)
        wood = ss(.75, 1.35, redness); m = blur(np.maximum(wood, ss(.30, .55, blur(wood, 5))), .8); near = ss(1.02, .74, np.hypot(u / 560, v / 600)); white = ss(.05, .18, lum(q) - blur(lum(q), 6)) * (1 - m)
        k = lum(blur(a, 20))[..., None]; qq = q * np.array([1.06, .98, .88], np.float32) * .86; a = mix(a, a * .62, blur(m, w / 26) * (1 - m) * .8); a = a + (white * near)[..., None] * .5; a = mix(a, qq, m * near)
    boat(1230, 330, 250, 1); boat(300, 380, 300); boat(1120, 620, 560)
    r = np.random.default_rng(11); L = Image.new('L', (W * 3, H * 3)); d = ImageDraw.Draw(L)
    for _ in range(26):  # 鳥山
        x, y = r.normal(840, 190), r.uniform(200, 540); s = (4 + (y - 180) * .020) * 3; t = r.uniform(-.4, .4); x *= 3; y *= 3; f = r.uniform(.2, .8)
        for e in (-1, 1): d.polygon([(x, y - s * .12), (x + e * s * .9, y - s * f), (x + e * s * 2, y - s * f * .5 + t * s), (x + e * s * .9, y - s * f + s * .3), (x, y + s * .2)], fill=235)
        d.ellipse([x - s * .25, y - s * .25, x + s * .25, y + s * .45], fill=255)
    b = np.asarray(L.resize((W, H), Image.BOX), np.float32) / 255; a = mix(a, C(214, 212, 204), blur(b, .7) * .82); return save('catch', a, 1.25, 1.04)
def poor():
    a = plate('yamazaki'); x, z = ground(250); m = ss(400, 500, YY); g = lum(a); f = ss(-.004, .02, a[..., 1] - a[..., 2] * .95); dead = fbm(x * 14, z * 14, 5, 2); tuft = fbm(x * 90, z * 40, 3, 6)
    dry = mix(np.broadcast_to(C(150, 132, 88), a.shape), C(92, 80, 62), ss(.35, .65, dead)) * (.22 + 2.6 * g[..., None]) * (.55 + .85 * tuft[..., None]); a = mix(sat(a, .42), dry, m * f * .9); a = a * np.array([.98, .99, .97], np.float32)
    fog = np.exp(-((YY - 430) / 120) ** 2) * (.35 + .5 * fbm(XX / 420, YY / 90, 5, 3)); a = mix(a, C(176, 180, 178), fog * .62); a = rain(a, .35, 1.75); return save('poor', a, .86, .98, .34)
def famine():
    a = plate('okitanawate'); x, z = ground(300); g = lum(a); a = sat(a, .30) * np.array([1.0, .96, .88], np.float32); m = ss(620, 700, YY) * ss(-.3, .1, (XX - 520) / 500 - (YY - 1000) / 900)
    a = a * .66; fog = ss(560, 330, YY) * ss(150, 300, YY) * (.45 + .55 * fbm(XX / 380, YY / 100, 5, 2)); a = mix(a, C(140, 134, 124), fog * .72); a = mix(a, C(118, 114, 108) * (.5 + lum(a)[..., None] * 1.4), ss(330, 180, YY) * .7)
    # 枯れ木: 枝分かれを影絵で
    L = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(L); r = np.random.default_rng(21)
    def br(x, y, t, l, w, n):
        for _ in range(4): x2, y2 = x + np.cos(t) * l / 4, y + np.sin(t) * l / 4; d.line([x, y, x2, y2], fill=255, width=max(1, int(w))); d.ellipse([x2 - w / 2, y2 - w / 2, x2 + w / 2, y2 + w / 2], fill=255); x, y = x2, y2; t += r.normal(0, .13); w *= .93
        if n:
            for k in range(r.integers(2, 4)): br(x, y, t + r.choice([-1, 1]) * r.uniform(.2, .75) - (t + 1.57) * .1, l * r.uniform(.62, .86), w * r.uniform(.55, .75), n - 1)
    br(2760, 1500, -1.66, 330, 46, 8); t1 = np.asarray(L.resize((W, H), Image.BOX), np.float32) / 255; side = blur(t1, 1) - np.roll(blur(t1, 1), 3, 1); bark = .5 + .9 * fbm(XX / 3, YY / 16, 4, 5); a = mix(a, C(44, 38, 33) * bark[..., None] + np.clip(-side, 0, 1)[..., None] * C(120, 112, 100) * .35, t1)
    # 枝と空の鴉
    L = Image.new('L', (W * 4, H * 4)); d = ImageDraw.Draw(L)
    for _ in range(22):
        x, y = r.uniform(420, 1250) * 4, r.uniform(60, 330) * 4; s = r.uniform(4, 10) * 4; f = r.uniform(-.5, .8); t = r.uniform(-.3, .3)
        for e in (-1, 1): d.polygon([(x - s * .25, y), (x + e * s * .8, y - s * f - t * e * s), (x + e * s * 1.7, y - s * f * .3 - t * e * s), (x + e * s * .9, y - s * f * .4 + s * .25), (x + s * .25, y + s * .15)], fill=255)
        d.ellipse([x - s * .5, y - s * .13, x + s * .6, y + s * .2], fill=255)
    a = mix(a, C(26, 25, 26), np.asarray(L.resize((W, H), Image.BOX), np.float32) / 255 * .92); return save('famine', a, 1.0, 1.02, .42)
def drought():
    a = plate('noda-fukushima'); g = lum(a); x, z = ground(120, 1.7); pools = sum(poly(p, 5) for p in ([(590, 300), (700, 262), (900, 250), (930, 300), (1130, 372), (1290, 440), (1230, 520), (1010, 590), (850, 690), (700, 650), (560, 590), (380, 530), (330, 480), (470, 420), (520, 340)], [(0, 440), (220, 370), (330, 330), (500, 262), (545, 262), (440, 350), (290, 400), (120, 480), (0, 530)], [(40, 940), (230, 720), (400, 630), (560, 640), (700, 720), (800, 760), (850, 810), (640, 941)], [(1180, 740), (1230, 660), (1350, 650), (1390, 700), (1360, 790), (1530, 941), (1370, 941), (1230, 830)], [(1360, 560), (1420, 490), (1540, 500), (1590, 580), (1480, 640), (1380, 620)], [(1190, 330), (1240, 310), (1672, 420), (1672, 470), (1400, 410)])); q = blur(a, 1.5); reed = np.clip(ss(.045, .11, (q[..., 0] - q[..., 2]) / (lum(q) + .02) - .16) * 1.0, 0, 1); reed = ss(.34, .72, blur(reed, 2.) + (fbm(XX / 7, YY / 4, 4, 6) - .5) * .5); wet = np.clip(pools, 0, 1) * (1 - reed * .92)
    e, cid = cracks(x * 19 + fbm(x * 16, z * 16, 4) * 1.1, z * 19 + fbm(x * 16, z * 16, 4, 4) * 1.1); e2, _ = cracks(x * 52 + fbm(x * 40, z * 40, 3) * .9, z * 52, 3); far = ss(260, 520, YY); w = .02 + .13 * fbm(x * 5, z * 5, 3, 7)
    line = ss(w * 1.9, w * .7, e) * far; fine = ss(.075, .02, e2) * ss(420, 700, YY) * .5; curl = ss(w * 5, w * 1.8, e) * (1 - line) * far; plateu = np.clip(.78 + .34 * cid + .95 * (fbm(x * 70, z * 70, 5, 2) - .5) + .5 * (vn(XX / 1.6, YY / 1.3, 4) - .5) * far, 0, 2)
    lit = blur(line, 1.1); lit = (np.roll(lit, 2, 0) - np.roll(lit, -2, 0)); mud = C(168, 146, 114) * plateu[..., None] * (.34 + .72 * fbm(x * 3.2, z * 3.2, 5, 8)[..., None]) * (1 + curl * .16)[..., None] + lit[..., None] * C(255, 235, 200) * .28
    mud = mix(mud, C(38, 28, 20), np.clip(line * .95 + fine * .55, 0, 1)); shade = np.clip(blur(1 - wet, 7) * 1.1, 0, 1) * wet; mud = mud * (1 - .35 * shade)[..., None]
    dry = C(178, 156, 108) * (.12 + 2.5 * g[..., None]); a2 = mix(a, dry, ss(195, 240, YY) * .72); a = mix(a2, mud, wet)
    sky = skymask(a, [(0, 165), (160, 146), (330, 160), (520, 175), (820, 178), (1200, 150), (1400, 172), (1672, 165)]); cl = blur(lum(a), 6)[..., None]; a = mix(a, mix(np.broadcast_to(C(150, 178, 200), a.shape), C(250, 232, 200), ss(0, 190, YY)) * (.86 + .30 * cl), sky * .93)
    sun = np.exp(-(np.hypot(XX - 1120, YY - 52) / 34) ** 2) * 3 + np.exp(-np.hypot(XX - 1120, YY - 52) / 150) * .8; a = a + sun[..., None] * C(255, 236, 196) * ss(330, 60, YY)[..., None]; haze = np.exp(-((YY - 205) / 70) ** 2); a = mix(a, C(236, 212, 172), haze * .5)
    return save('drought', a * np.array([1.03, 1, .95], np.float32), 1.0, 1.08, .2)
def snowed(a, sky, depth=1.):
    g = lum(a); lo = blur(g, 26); det = np.clip(g / (lo + .006), .25, 2.6); up = blur(g, 1.2) - np.roll(blur(g, 1.2), -5, 0); n = fbm(XX / 34, YY / 14, 5, 3); cov = np.clip(ss(.30, .62, det * .42 + up * 5 + n * .5) * 1.15, 0, 1); cov = np.clip(cov * depth, 0, 1)
    lit = .50 + .30 * ss(.4, 1.7, det) + .10 * (n - .5); return np.stack([lit * .88, lit * .94, lit * 1.04], -1).astype(np.float32), cov * (1 - sky)
def blizzard():
    p = plate('plain-road'); g = lum(p); sky = skymask(p, ROAD); x, z = ground(300); h = huts(); hut = np.clip(h['left'] + h['right'], 0, 1)
    # 元の絵の光と影をそのまま雪の明るさに移す（塗り分けない）。暗い所には土と草の色を残す
    D = g / (blur(g, 46) + .006); L = .50 * np.clip(D, 0, 2.2) ** .62; keep = ss(.62, .16, D) * .75; tint = np.stack([.86 + .10 * L, .93 + .05 * L, 1.06 - .02 * L], -1); w = mix(L[..., None] * tint, sat(p, .35) * .8, keep)
    road = poly([(560, 455), (690, 352), (735, 352), (860, 430), (1240, 442), (1660, 640), (1320, 668), (1040, 700), (985, 800), (1130, 941), (380, 941), (620, 770), (745, 610), (690, 520)], 26); und = fbm(x * 4, z * 6, 5, 4); fine = fbm(x * 70, z * 50, 4, 6); slope = np.roll(blur(und, 3), -4, 0) - np.roll(blur(und, 3), 4, 0)
    drift = .50 + .16 * (und - .5) + .05 * (fine - .5) - slope * .45 + .10 * np.clip(L - .5, -.5, .3); dr = drift[..., None] * np.array([.90, .955, 1.04], np.float32); path = poly([(0, 760), (0, 700), (500, 478), (540, 486), (200, 760), (0, 850)], 14); w = mix(w, dr, np.clip(road * .86 + path * .55, 0, .9)); w = mix(w, dr, ss(.52, .70, und) * ss(420, 560, YY) * .5 * (1 - hut))
    # 屋根の雪: 板の目を沈め、下の縁に厚みと影
    roof = np.maximum(poly([(54, 494), (104, 429), (257, 432), (207, 492)], 1.1), poly([(1453, 371), (1480, 334), (1563, 334), (1590, 371)], 1)); edge = np.clip(np.roll(roof, 6, 0) - roof, 0, 1); shade = np.clip(np.roll(roof, 15, 0) - np.roll(roof, 6, 0) - roof, 0, 1); rl = .60 + .07 * (fbm(XX / 30, YY / 16, 4, 8) - .5) + .05 * np.clip(D - 1, -.6, .6) + .06 * ss(490, 430, YY); w = mix(w, p * .55, hut * (1 - roof) * .8); w = mix(w, w * .45, shade * .7); w = mix(w, np.array([.40, .45, .54], np.float32), edge * .95); w = mix(w, rl[..., None] * np.array([.93, .97, 1.03], np.float32), roof)
    a = mix(w * .86, C(156, 166, 180) * (.50 + .95 * blur(g, 4)[..., None]), sky); far = np.exp(-((YY - 325) / 90) ** 2) * .60 * (.55 + .8 * fbm(XX / 330, YY / 90, 5, 5)) + ss(440, 200, YY) * .20; a = mix(a, C(182, 192, 205), np.clip(far, 0, .9)); drv = ss(.50, .82, fbm(XX / 280 - YY / 80, YY / 60, 5, 7)) * ss(360, 620, YY); a = mix(a, C(208, 216, 227), drv * .32); return save('blizzard', flakes(a, .8), 1.32, 1.14, .30)
def flood():
    a = plate('plain-road'); h = huts(); sky = skymask(a, ROAD); st = plate('nagashino'); a = sat(a, .5) * np.array([.70, .80, .92], np.float32) * .62; dark = np.asarray(Image.fromarray((np.clip(st[:330], 0, 1) * 255).astype(np.uint8)).resize((W, 330)), np.float32) / 255; a[:330] = mix(a[:330], dark * .72, sky[:330] * .92)
    w = plate('dannoura'); X, Z = ground(150); top = 392 + 6 * np.sin(XX / 170); v = (YY - 380) / (H - 380); src = sample(w, XX * .92 + 60, 215 + np.clip(v, 0, 1) ** .85 * 700); wl = lum(src); foam = ss(.10, .42, wl - blur(wl, 16) + .02); body = np.clip(wl / (blur(wl, 60) + .01), .3, 2.6); mudw = C(104, 92, 74) * (.40 + .46 * body[..., None]) + foam[..., None] * C(186, 180, 166) * .40
    refl = np.exp(-((v - .02) / .16) ** 2); mudw = mix(mudw, C(150, 152, 150), refl * .55); mask = ss(-3, 4, YY - top); keep = np.zeros_like(mask)
    lev = 512; keep = np.maximum(h['left'] * ss(lev + 4, lev - 3, YY), h['tree'] * ss(lev - 14, lev - 40, YY)); bank = poly([(1290, 420), (1380, 398), (1672, 398), (1672, 440), (1500, 436), (1380, 432)], 4); keep = np.maximum(keep, np.maximum(h['right'], bank)); bush = lum(plate('plain-road')); b = ss(.045, .018, blur(bush, 1.5)) * ss(520, 470, YY) * ss(385, 400, YY); keep = np.maximum(keep, blur(b, 1)); fl = np.zeros_like(a)
    m = mask * (1 - np.clip(keep, 0, 1)); ref = np.clip(sample(a, XX + 5 * np.sin(YY / 4.), 2 * lev - YY), 0, 1); rm = blur(h['left'], 3); rmask = np.clip(sample(rm[..., None], XX + 6 * np.sin(YY / 5.), 2 * lev - YY)[..., 0], 0, 1) * ss(lev + 80, lev, YY); mudw = mix(mudw, ref * .8, rmask * .6); a = mix(a, mudw, m)
    edge = blur(ss(.2, .8, keep), 3); lap = np.clip(edge - keep, 0, 1) * mask; a = a + (lap * (.5 + fbm(XX / 5, YY / 3, 3)))[..., None] * C(190, 176, 150) * .30
    # 流木と屋根板
    r = np.random.default_rng(8); tex = plate('forest-mountain'); L = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(L); D = Image.new('L', (W * 2, H * 2)); e = ImageDraw.Draw(D)
    for _ in range(34):
        y = r.uniform(440, 880); x = r.uniform(120, 1560); l = (y - 330) * r.uniform(.10, .34); t = r.normal(.18, .35); wd = max(1.6, (y - 330) * .012 * r.uniform(.5, 1.6)); q = [(x * 2 - np.cos(t) * l, y * 2 - np.sin(t) * l * .5), (x * 2 + np.cos(t) * l, y * 2 + np.sin(t) * l * .5)]; e.line([(p[0], p[1] + wd * 1.1) for p in q], fill=255, width=int(wd * 2.4)); d.line(q, fill=255, width=int(wd * 1.6))
        for k in range(r.integers(0, 4)): f = r.uniform(-.8, .8); px, py = x * 2 + np.cos(t) * l * f, y * 2 + np.sin(t) * l * .5 * f; d.line([px, py, px + r.normal(0, l * .3), py - r.uniform(.05, .3) * l], fill=235, width=max(1, int(wd * .5)))
    L = np.asarray(L.resize((W, H), Image.BOX), np.float32) / 255; D = blur(np.asarray(D.resize((W, H), Image.BOX), np.float32) / 255, 2.4); wm = ss(.4, .8, m); a = mix(a, a * .45, D * wm); a = mix(a, C(66, 56, 46) * (.30 + .9 * fbm(XX / 14, YY / 2.2, 4, 3) + np.clip(L - np.roll(L, 2, 0), 0, 1) * .7)[..., None], L * wm * (.62 + .38 * ss(.35, .5, fbm(XX / 16, YY / 10, 3, 9))))
    fog = np.exp(-((YY - 345) / 60) ** 2); a = mix(a, C(120, 128, 134), fog * .5); return save('flood', rain(a, 1.), 1.38, 1.10, .32)
def typhoon():
    a = plate('dannoura'); g = lum(a); st = plate('okehazama'); sky = skymask(a, [(0, 100), (130, 84), (300, 122), (420, 148), (620, 160), (1080, 156), (1200, 160), (1400, 98), (1480, 114), (1672, 104)]); a = sat(a, .55) * np.array([.86, .95, .92], np.float32)
    src = plate('tedorigawa')[:210]; cl = np.asarray(Image.fromarray((np.clip(src, 0, 1) * 255).astype(np.uint8)).resize((W, 260)), np.float32) / 255; cl = np.pad(cl, ((0, H - 260), (0, 0), (0, 0)), mode='edge'); swirl = fbm(XX / 420 + YY / 160, YY / 60, 6, 3); a = mix(a, sat(cl, .5) * C(150, 160, 168) * (.20 + 1.15 * swirl[..., None]) * 1.6, sky)
    x, z = ground(120); sea = ss(150, 200, YY) * (1 - poly([(0, 330), (0, 80), (330, 100), (480, 200), (360, 262), (170, 322)], 3)) * (1 - poly([(1190, 170), (1420, 90), (1672, 90), (1672, 330), (1510, 300), (1330, 262)], 3))
    # うねり: 斜めに寄せる大波。峰の表を暗く、背を明るく、砕けた峰に白
    ph = z * 26 + x * 13 + fbm(x * 5, z * 5, 4, 2) * 6.5; am = ss(.25, .7, fbm(x * 3, z * 3, 3, 6)); sw = np.sin(ph) + .35 * np.sin(ph * 2 + 1.1); far = ss(200, 420, YY); a = a * (1 + .52 * sw * am * far * sea)[..., None]; crest = ss(.86, 1.25, sw * am + .55 * fbm(x * 40, z * 26, 4, 5)) * sea * far; streak = ss(.56, .74, fbm(x * 9 + z * 30, z * 6 - x * 20, 5, 8)) * sea * ss(170, 330, YY)
    gm = ss(.02, .13, g - blur(g, 14)); a = a + ((gm * crest * .5 + gm * sea * .30))[..., None] * C(205, 216, 218) * .85
    r = np.random.default_rng(14); L = np.zeros((H, W), np.float32)  # 岬に砕ける波: 岩から噴き上がるしぶきの粒を、弧を描かせて積む
    for (x0, y0), (x1, y1), nb, hgt in (((0, 332), (170, 318), 5, 92), ((170, 318), (372, 262), 6, 84), ((372, 262), (482, 208), 5, 48), ((1326, 262), (1510, 302), 6, 84), ((1510, 302), (1672, 328), 5, 96)):
        for b in range(nb):
            t = (b + r.uniform(.0, 1.)) / nb; k = r.uniform(0, 1) ** 2.2; cx, cy, hh = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, hgt * (.16 + 1.25 * k); q = int(1500 + 11000 * k); an = r.normal(-.15, .55, q); sp = np.sqrt(r.uniform(0, 1, q)); tt = r.uniform(0, 1.25, q); px = cx + (np.sin(an) * sp * tt * 1.25 - tt * tt * .5) * hh + r.normal(0, hh * .06, q); py = cy - (np.cos(an) * sp * tt * 2.0 - tt * tt * 1.05) * hh + r.normal(0, 2.5, q)
            ok = (px > 0) & (px < W - 1) & (py > 0) & (py < min(H - 1, cy + 14)); np.add.at(L, (py[ok].astype(int), px[ok].astype(int)), r.uniform(.2, 1, ok.sum()).astype(np.float32))
    sp = np.clip(1 - np.exp(-(blur(L, .7) * .42 + blur(L, 3) * .30 + blur(L, 9) * .20)), 0, 1); a = mix(a, C(196, 206, 209) * (.72 + .5 * ss(330, 200, YY)[..., None]), sp * (.55 + .45 * ss(.25, .7, fbm(XX / 9, YY / 9, 5, 4))))
    mist = np.clip(np.exp(-((YY - 190) / 80) ** 2) * (.45 + .5 * fbm(XX / 240 + YY / 100, YY / 70, 5, 6)), 0, 1); a = mix(a, C(120, 132, 138), mist * .62); return save('typhoon', rain(a, 1.25, 2.62, 9), 1.12, 1.10, .36)
def quake():
    a = plate('plain-road')[:, ::-1].copy(); h = {k: v[:, ::-1] for k, v in huts().items()}; hx, hy = 1500, 585; m0 = h['left']; t = .13; c, s = np.cos(t), np.sin(t); u, v = XX - hx, YY - hy
    clean = a.copy(); patch = sample(a, XX - 330, YY + 20); gm = blur(np.clip(m0 * 1.3, 0, 1), 5); clean = mix(a, patch, np.clip(gm * 1.2, 0, 1)); tilt = sample(a, c * u + s * v + hx, -s * u + c * v + hy - 6); tm = np.clip(sample(m0[..., None], c * u + s * v + hx, -s * u + c * v + hy - 6)[..., 0], 0, 1); a = mix(clean, tilt, ss(.3, .7, tm))
    x, z = ground(300); L = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(L); r = np.random.default_rng(5)  # 地割れ: 手前ほど広い、ぎざぎざの口
    def rift(x0, z0, x1, z1, wd, n=64, br=1, jag=.02):
        t = np.linspace(0, 1, n); off = np.cumsum(r.normal(0, jag, n)); off -= t * off[-1]; X = x0 + (x1 - x0) * t + off * .6; Z = z0 + (z1 - z0) * t; ww = wd * np.sin(np.pi * np.clip(t * .97 + .02, 0, 1)) ** .5 * (1 + .55 * np.sin(np.cumsum(r.normal(.3, .5, n))) * .5 + r.normal(0, .10, n)); P = lambda x, z: ((x / z * 900 + W / 2) * 2, (420 / z + 300) * 2)
        d.polygon([P(a_ - w_, b_) for a_, b_, w_ in zip(X, Z, ww)] + [P(a_ + w_ * r.uniform(.8, 1.2), b_) for a_, b_, w_ in list(zip(X, Z, ww))[::-1]], fill=255)
        if br:
            for k in r.choice(np.arange(6, n - 6), 7, False): e = r.choice([-1, 1]); rift(X[k], Z[k], X[k] + e * r.uniform(.12, .5), Z[k] + r.uniform(-.1, .5), wd * .22, 26, 0, .03)
    rift(-.12, .62, .22, 4.6, .058, 90, 1, .024); cr = np.asarray(L.resize((W, H), Image.BOX), np.float32) / 255; dep = np.zeros_like(cr); k = cr.copy()
    for i in range(1, 13): dep += np.roll(np.roll(cr, i * 5, 0), 0, 1) * cr  # 口の上の縁から下へ、土の壁が見える
    wall = np.clip(1 - dep / 12, 0, 1); near = ss(360, 900, YY); earth = C(128, 88, 54) * (.16 + 1.35 * ss(.25, .8, fbm(XX / 7, YY / 26, 6, 2))[..., None]) * (.05 + .95 * ss(0.05, .9, wall)[..., None]); a = mix(a, a * .72, np.clip(blur(cr, 9) - cr * .5, 0, 1) * .6); rim = np.clip(np.roll(blur(cr, 1), -3, 0) - blur(cr, 1), 0, 1); a = a + rim[..., None] * C(230, 190, 130) * .22; a = mix(a, earth, ss(.3, .7, cr))
    e, cid = cracks(x * 7 + fbm(x * 8, z * 8, 3) * .8, z * 7 + fbm(x * 8, z * 8, 3, 3) * .8, 2); fine = ss(.05, .012, e) * ss(.44, .62, fbm(x * 2.5, z * 2.5, 3, 5)) * ss(420, 560, YY); a = mix(a, a * .28, fine * .8 * (1 - h['tree']))
    L = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(L)  # 崩れた軒の木切れ
    for _ in range(120): px, py = r.normal(1460, 70) * 2, r.normal(606, 14) * 2; l = r.uniform(8, 46); t = r.uniform(-.7, .7); d.line([px - np.cos(t) * l, py - np.sin(t) * l, px + np.cos(t) * l, py + np.sin(t) * l], fill=int(r.uniform(140, 255)), width=int(r.integers(2, 8)))
    q = np.asarray(L.resize((W, H), Image.BOX), np.float32) / 255; a = mix(a, a * .5, np.roll(blur(q, 3), 4, 0) * .8); a = mix(a, C(112, 86, 60) * (.35 + 1.0 * fbm(XX / 8, YY / 3, 4, 3))[..., None], ss(.2, .6, q))
    a = sat(a, .72); band = lambda y, h_, sd, k: np.clip(np.exp(-((YY - y) / h_) ** 2) * ss(.30, .72, fbm(XX / 210, YY / 85, 6, sd)) * k, 0, 1); a = mix(a, C(190, 168, 138), band(350, 120, 4, .72)); lo = np.exp(-((XX - 1440) / 300) ** 2 - ((YY - 560) / 90) ** 2) * ss(.34, .70, fbm(XX / 90, YY / 60, 6, 9)); a = mix(a, C(190, 162, 126), np.clip(lo * .42, 0, 1)); a = mix(a, C(186, 160, 126), np.exp(-((XX - 860) / 260) ** 2 - ((YY - 520) / 120) ** 2) * ss(.36, .75, fbm(XX / 120, YY / 70, 6, 12)) * .7)
    return save('quake', a * np.array([1.0, .95, .90], np.float32), .98, 1.06, .34)
def erupt():
    p = plate('keicho-dewa'); v = np.asarray(Image.open(os.environ['VOLCANO']).convert('RGBA').resize((W, H), Image.LANCZOS), np.float32) / 255; D = 402  # 地平線を下げて、空を広く取る
    a = np.concatenate([np.zeros((D, W, 3), np.float32), p[:H - D]]); y = np.arange(D + 120) / (D + 120) * 118; up = sample(blur(p, 1.2), XX[:D + 120], np.broadcast_to(y[:, None], (D + 120, W)).astype(np.float32)); k = ss(D + 118, D + 40, YY[:D + 120]); a[:D + 120] = mix(a[:D + 120], up, k)
    hz = np.interp(XX[0], [0, 300, 700, 900, 1200, 1400, 1672], [122, 146, 150, 146, 140, 118, 124])[None] + D + 12; sky = ss(6, -6, YY - hz); g = lum(a)
    ash = ss(.38, .74, fbm(XX / 420 + YY / 300, YY / 120, 6, 5)); a = mix(sat(a, .7) * np.array([.82, .60, .58], np.float32), C(52, 42, 43) * (.5 + .8 * fbm(XX / 120, YY / 50, 5, 9)[..., None]), sky * np.clip(ash * .85 + ss(330, 40, YY) * .45, 0, .95)); glow = np.exp(-(((XX - 836) / 420) ** 2 + ((YY - 300) / 260) ** 2)); a = a + (glow * sky * (.5 + .8 * ash))[..., None] * C(255, 92, 34) * .30
    al = v[..., 3]; plume = ss(385, 300, YY); soft = blur(al, 5); al2 = np.clip(al + (ss(.30, .85, soft + (fbm(XX / 13, YY / 11, 5, 3) - .5) * .5) - al) * plume, 0, 1); rgb = v[..., :3] ** 2.2 / np.maximum(v[..., 3:], .2); rgb = mix(sat(rgb, .62), blur(sat(rgb, .62), 2.2), plume * .55) * mix(np.ones((H, W, 1), np.float32), np.full((H, W, 1), .8, np.float32), plume) + (sat(rgb, 1.) - sat(rgb, .62)) * (ss(250, 350, YY))[..., None]; detail = .62 + .76 * fbm(XX / 16, YY / 13, 6, 4); rgb = rgb * mix(np.ones((H, W, 1), np.float32), detail[..., None], plume)
    foot = ss(420, 560, YY); rgb = mix(rgb, C(74, 48, 56), foot * .55); a = mix(a, rgb, al2 * sky); spark = np.clip(lum(v[..., :3]) - .45, 0, 1) * sky; a = a + (blur(spark, 10) * .5 + blur(spark, 40) * .8)[..., None] * C(255, 104, 34)
    fall = np.exp(-((XX - 1330) / 420) ** 2) * ss(60, 260, YY) * ss(560, 420, YY) * fbm(XX / 60 + YY / 260, YY / 900, 5, 6); a = mix(a, C(64, 46, 46), fall * .75)  # 風下に降る灰
    wet = ss(.012, .07, g) * (1 - sky) * ss(D + 150, D + 200, YY); a = a + ((1 - sky) * np.exp(-((XX - 836) / 560) ** 2) * (.25 + 2.2 * wet) * (.3 + 14 * np.minimum(g, .1)))[..., None] * C(255, 96, 40) * .11; hz2 = np.exp(-((YY - D - 150) / 34) ** 2); a = mix(a, C(110, 62, 58), hz2 * .5); r = np.random.default_rng(2)
    em = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(em)
    for _ in range(420): x, y_, s_ = r.uniform(0, W * 2), r.uniform(300, H * 2), r.uniform(.6, 2.6); d.line([x, y_, x + s_ * 3, y_ + s_], fill=int(r.uniform(40, 200)), width=max(1, int(s_)))
    a = a + (blur(np.asarray(em.resize((W, H), Image.BOX), np.float32) / 255, .6) * np.exp(-((XX - 900) / 700) ** 2))[..., None] * C(255, 130, 50) * .55; return save('erupt', a, 1.35, 1.08, .3)
ALL = dict(harvest=harvest, catch=catch, poor=poor, famine=famine, quake=quake, erupt=erupt, flood=flood, typhoon=typhoon, blizzard=blizzard, drought=drought)
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: ALL[k]()
