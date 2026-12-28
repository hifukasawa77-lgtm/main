"""名山の絵（assets/sengoku/gpt/peaks/*.webp）を焼く。使い方: python3 scripts/bake-sengoku-peaks.py [山の名...]
山ごとの形（裾を引く火山・なだらかな山・岩の峰・火口湖・外輪山など）から高さの地形を作り、
雨で削って谷を刻み、斜め上から日の光を当てて描く。写真や他所の絵は使わない。要 numpy / scipy / Pillow。"""
import os, sys, numpy as np
from scipy import ndimage as nd
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sengoku', 'gpt', 'peaks')
N = 1200
# 名: (種, 形, 高さ, 森の上限 0-1, 雪の下限 0-1（1より大=夏は雪なし）, 岩の色)
GREY, BROWN, RED = (.46, .46, .44), (.42, .38, .32), (.44, .36, .31)
P = {
 'fuji': (1, 'fuji', .60, .47, .70, (.36, .31, .32)), 'iwaki': (2, 'cone', .40, .78, 1.3, BROWN), 'hakkoda': (3, 'group', .27, .80, 1.3, BROWN), 'iwate': (4, 'cone', .43, .66, 1.3, BROWN),
 'chokai': (5, 'cone', .46, .58, .86, GREY), 'gassan': (6, 'dome', .32, .72, 1.3, BROWN), 'zao': (7, 'lake', .34, .60, 1.3, (.55, .49, .41)), 'bandai': (8, 'twin', .38, .74, 1.3, BROWN), 'nasu': (9, 'group', .36, .54, 1.3, GREY),
 'nantai': (10, 'cone', .44, .84, 1.3, BROWN), 'tsukuba': (11, 'twin', .30, 1.2, 1.3, GREY), 'akagi': (12, 'group', .30, .90, 1.3, BROWN), 'asama': (13, 'crater', .44, .56, 1.3, (.42, .37, .33)), 'myoko': (14, 'group', .42, .72, .95, GREY),
 'tateyama': (15, 'alps', .50, .42, .74, GREY), 'hotaka': (16, 'alps', .54, .42, .78, GREY), 'ontake': (17, 'dome', .46, .60, 1.3, (.48, .41, .36)), 'hakusan': (18, 'dome', .42, .60, .96, GREY), 'yatsugatake': (19, 'alps', .45, .55, .97, RED),
 'ibuki': (20, 'dome', .32, .78, 1.3, GREY), 'daisen': (21, 'twin', .42, .66, 1.3, BROWN), 'ishizuchi': (22, 'alps', .42, .80, 1.3, GREY), 'tsurugi': (23, 'dome', .36, .86, 1.3, BROWN), 'aso': (24, 'caldera', .30, .50, 1.3, (.42, .38, .34)),
 'unzen': (25, 'group', .36, .74, 1.3, GREY), 'kirishima': (26, 'craters', .34, .60, 1.3, RED), 'sakurajima': (27, 'crater', .40, .50, 1.3, (.42, .38, .36)), 'kaimon': (28, 'fuji', .46, 1.2, 1.3, GREY),
}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def noise(rng, freq, n=N):
    g = rng.random((int(freq) + 4, int(freq) + 4)); y, x = np.mgrid[0:n, 0:n] / n * freq + 1; return nd.map_coordinates(g, [y, x], order=3, mode='nearest') * 2 - 1

def fbm(rng, freq, octv=5, ridge=False):
    o = np.zeros((N, N)); a, t = 1, 0
    for _ in range(octv):
        v = noise(rng, freq); o += a * ((1 - np.abs(v)) * 2 - 1 if ridge else v); t += a; a *= .5; freq *= 2
    return o / t

def erode(h, rng, drops=200000, rounds=5, steps=110, k=.03):
    """雨粒を流して谷を刻む（まとめて計算）"""
    for _ in range(rounds):
        p = rng.random((drops, 2)) * (N - 3) + 1; v = np.zeros((drops, 2)); load = np.zeros(drops); water = np.ones(drops)
        gy, gx = np.gradient(h)
        d = np.zeros(N * N)
        for _s in range(steps):
            i = p.astype(int); idx = i[:, 0] * N + i[:, 1]; g = np.stack([gy.ravel()[idx], gx.ravel()[idx]], 1)
            v = v * .55 - g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-6) * .75; sl = np.linalg.norm(g, axis=1); cap = np.minimum(sl * 9, .06) * water; e = np.where(cap > load, (cap - load) * k * 6, (cap - load) * .10)
            load += e; d -= np.bincount(idx, e, N * N); water *= .985; p = np.clip(p + v, 1, N - 2)
        h = h + nd.gaussian_filter(d.reshape(N, N), .8) * .30
    return h

def shape(kind, rng, H, seed):
    y, x = np.mgrid[0:N, 0:N] / N * 2 - 1; w = fbm(rng, 3, 4); X, Y = x + w * .07, y + fbm(rng, 3, 4) * .07
    r = np.hypot(X, Y); th = np.arctan2(Y, X)
    def cone(cx, cy, R, k=2.6, c=0, floor=.8):
        d = np.hypot(X - cx, Y - cy) / R; v = (np.exp(-k * d) - np.exp(-k)) / (1 - np.exp(-k)); v = np.maximum(v, 0)
        return np.where(d < c, np.minimum(v, (np.exp(-k * c) - np.exp(-k)) / (1 - np.exp(-k)) * (floor + (1 - floor) * (d / max(c, 1e-6)) ** 2)), v) if c else v
    ridge = fbm(rng, 5, 5, True)
    def rad(m, seedy=0):                                                # 山頂から放射状に下る沢
        g = np.random.default_rng(seed + m + seedy).random((m, 9)); u = (th / (2 * np.pi) + .5) * m + w * 1.6 + r * .8; v = np.clip(r * 6, 0, 7.99); i, j = np.floor(u).astype(int), v.astype(int); a, b = u - i, v - j; a = a * a * (3 - 2 * a)
        q = lambda di, dj: g[(i + di) % m, np.minimum(j + dj, 8)]; n = (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b; return 1 - np.abs(n * 2 - 1) * 2
    gully = rad(26) * .55 + rad(57) * .30 + rad(110) * .15
    if kind == 'fuji': h = cone(0, 0, .97, 2.05, .075, .965); h += gully * .030 * ss(.05, .30, r) * (1 - r).clip(0) + ridge * .008 * ss(.3, .6, r)
    elif kind == 'cone': h = np.maximum(cone(0, 0, .93, 2.3, .06, .9), cone(.26, .10, .55, 2) * .55); h += (ridge * .035 + gully * .035 * ss(.05, .25, r)) * h ** .5
    elif kind == 'crater': h = np.maximum(cone(0, 0, .93, 2.0, .13, .76), cone(-.27, .02, .62, 1.5) * .52); h += (ridge * .035 + gully * .035 * ss(.14, .3, r)) * h ** .5
    elif kind == 'dome': h = (1 - ss(0, .95, np.hypot(X * .85, Y * 1.1))) ** 1.15; h = h * (.86 + .22 * ridge)
    elif kind == 'twin': h = np.maximum(cone(-.17, 0, .8, 1.9), cone(.19, .04, .78, 1.9) * .91); h = h * (.93 + .16 * ridge)
    elif kind == 'group': h = np.maximum.reduce([cone(-.05, -.02, .85, 1.7, .05, .9), cone(-.36, .06, .55, 1.6) * .74, cone(.33, .04, .58, 1.6, .06, .9) * .80, cone(.10, .22, .5, 1.6) * .62]); h = h * (.92 + .16 * ridge)
    elif kind == 'alps': e = 1 - ss(.15, .95, np.hypot(X * .82, Y * 1.25)); h = e * (.34 + .74 * np.clip((ridge + 1) / 2, 0, 1.4) ** 1.6 + .20 * np.exp(-(Y / .16) ** 2) * (.7 + .3 * np.cos(X * 11)))
    elif kind == 'lake': h = (1 - ss(0, .95, np.hypot(X * .85, Y * 1.1))) * (.88 + .20 * ridge); d = np.hypot(X + .02, (Y - .10) * 1.05); rim = np.exp(-((d - .17) / .06) ** 2) * .10; fl = .60 + .06 * (d / .17) ** 2; h = np.where(d < .17, fl + (h + rim - fl) * ss(.10, .17, d), h + rim)
    elif kind == 'craters': h = np.maximum.reduce([cone(-.36, .02, .6, 1.8, .13, .72) * .9, cone(.02, -.08, .62, 1.9, .10, .78), cone(.37, .06, .6, 2.0, .09, .8) * .92]); h += ridge * .04 * h ** .5
    elif kind == 'caldera':
        d = np.hypot(X * .93, Y * 1.02); rim = np.where(d < .74, ss(.60, .74, d), 1 - ss(.74, .97, d)) * .46 * (.86 + .2 * ridge); h = np.maximum(rim, .05 * (1 - ss(.7, .97, d)))
        h = np.maximum.reduce([h, cone(-.05, .02, .40, 1.6, .10, .70) * .95, cone(.20, -.03, .30, 1.6) * .86, cone(-.25, .05, .27, 1.7) * .66]); h += ridge * .02
    h = np.maximum(h, 0); h = h / h.max()
    fold = fbm(rng, 7, 5, True); h = np.maximum(h + (.050 * fold + .030 * ridge) * ss(.22, .55, r) * (.35 if kind == 'fuji' else 1), 0)  # 裾は、まわりの山と同じ尾根と谷にほどける
    return h * H, r, ridge

def bake(name):
    seed, kind, H, forest, snow, rock = P[name]; rng = np.random.default_rng(1560 + seed); h, r, ridge = shape(kind, rng, H, seed); lake = None
    if kind == 'lake':
        y, x = np.mgrid[0:N, 0:N] / N * 2 - 1; core = np.hypot(x + .02, (y - .10) * 1.05) < .13
    h0 = h.copy(); h = erode(h * N / 2, rng, k={'alps': .05, 'fuji': .022}.get(kind, .036)) / (N / 2); h = nd.gaussian_filter(h, .7); h = np.maximum(h, 0)
    if kind == 'lake':
        lv = np.percentile(h[core], 72); lake = core & (h < lv); h = np.where(lake, lv, h)
    t = np.clip(h / max(h.max(), 1e-6), 0, 1); z = h * N / 2; gy, gx = np.gradient(z); nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); nx, ny = -gx * nz, -gy * nz
    L = np.array([-.62, -.34, .71]); L /= np.linalg.norm(L); lit = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    sh = np.zeros((N, N)); m = z.copy()                                  # 落ち影
    for i in range(1, 130, 3): m = np.maximum(m, nd.shift(z, (i * .34 / .71 * 1.0, i * .62 / .71), order=1, mode='nearest') - i * 1.0); 
    sh = nd.gaussian_filter(ss(.5, 6, m - z), 1.2); ao = np.clip((z - nd.gaussian_filter(z, 9)) / 9, -1, 1); ao2 = np.clip((z - nd.gaussian_filter(z, 2.5)) / 2.2, -1, 1)
    slope = 1 - nz; n1, n2 = fbm(rng, 26, 4), fbm(rng, 90, 3); tree = nd.gaussian_filter(rng.random((N, N)), 1.0); tree = (tree - tree.mean()) / tree.std()
    A = lambda c: np.array(c)[None, None, :]
    light = .30 + .92 * lit * (1 - .62 * sh) + .13 * ao + .16 * ao2
    # 山肌は、地図の山の実際の色（陰・中・日なた）をそのまま使う
    def ramp(v, stops): v = np.clip(v, 0, 1.25); return np.dstack([np.interp(v, [q[0] for q in stops], [q[1][k] for q in stops]) for k in range(3)])
    wood = ramp(light * .92 + .055 * tree + .07 * n1, [(.0, (.17, .22, .19)), (.40, (.25, .32, .26)), (.68, (.35, .42, .32)), (.95, (.52, .58, .42)), (1.2, (.68, .72, .54))])
    rk = A(rock) * (1 + (.20 * n2 + .13 * n1 + .10 * tree)[..., None]) * light[..., None] * A((1.04, 1.0, .93)) + A(rock) * A((.05, .075, .12)) * (1 - lit)[..., None]
    rk = rk * .72 + wood * .28   # 岩場も、まわりの山肌の色を少し含ませる
    f = (1 - ss(forest - .13, forest + .13, t + n1 * .10 + ridge * .05 + (slope - .3) * .16))[..., None]; c = rk * (1 - f) + wood * f
    if snow < 1.2:
        s = ss(-.05, .06, t - snow + n1 * .07 + ridge * .04 - ao2 * .13 - ao * .05 - (slope - .35) * (.06 if kind == 'fuji' else .5))[..., None]; c = c * (1 - s) + ramp(light, [(.2, (.42, .48, .58)), (.6, (.70, .76, .84)), (.95, (.95, .97, .99)), (1.25, (1, 1, 1))]) * s
    if lake is not None: lk = nd.gaussian_filter(lake.astype(float), .8)[..., None]; c = c * (1 - lk) + A((.22, .58, .54)) * (.92 + .08 * n1[..., None]) * lk
    # 裾は尾根を残しながら薄れて、地図の山肌へ消える
    a = ss(*{'caldera': (.10, .34), 'dome': (.22, .62), 'lake': (.24, .60), 'fuji': (.10, .42)}.get(kind, (.14, .48)), t + ridge * .10 + n1 * .07 + ao * .05) * (1 - ss(.62, .94, r + n1 * .08)); a = nd.gaussian_filter(a, 2)
    if lake is not None: a = np.maximum(a, nd.gaussian_filter(nd.binary_dilation(core, iterations=12).astype(float), 5))
    if kind == 'caldera': a = np.maximum(a, .80 * (1 - ss(.55, .80, r + n1 * .05)))
    # 斜め上から見下ろす（奥の列から手前へ重ねる）
    sp, cp = np.sin(np.radians(37)), np.cos(np.radians(37)); up = 2; j = np.linspace(0, N - 1, N * up); Zs = nd.map_coordinates(z, np.meshgrid(j, np.arange(N), indexing='ij'), order=1); top = int(z.max() * cp) + 6; HH = int(N * sp) + top + 4
    im, al = np.zeros((HH, N, 3)), np.zeros((HH, N)); cols = np.arange(N)
    for q, jj in enumerate(j):
        k = min(N - 1, int(jj + .5)); yy = top + jj * sp - Zs[q] * cp; i0 = np.clip(np.floor(yy).astype(int), 0, HH - 1)
        for o in (1, 0):
            ii = np.minimum(i0 + o, HH - 1); aa = a[k]; hit = aa > .02; im[ii[hit], cols[hit]] = c[k][hit]; al[ii[hit], cols[hit]] = aa[hit]
    im = np.clip(im, 0, 1); im = im ** .94; rgba = np.dstack([im, al]); ys, xs = np.where(al > .03); vent = {'asama': (0, 0), 'sakurajima': (0, 0), 'aso': (-.05, .02), 'nasu': (-.05, -.02), 'kirishima': (.02, -.08)}.get(name)
    if vent: vx, vy = [int((v + 1) / 2 * N) for v in vent]; lip = z[max(0, vy - 6):vy + 7, vx].mean(); vent = ((vx - xs.min()) / (xs.max() + 1 - xs.min()), (top + vy * sp - lip * cp - ys.min()) / (ys.max() + 1 - ys.min()))  # 噴煙の口（絵の中での割合。sengoku-peaks.js の VENT へ書く）
    rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    w = 1000 if name == 'fuji' else 880 if name == 'aso' else 760; hh = round(rgba.shape[0] * w / rgba.shape[1]); rgba[..., :3] *= rgba[..., 3:]   # 縁がにじまないよう小数のまま縮める
    o = np.dstack([np.asarray(Image.fromarray(rgba[..., k].astype('float32')).resize((w, hh), Image.LANCZOS)) for k in range(4)]); al = np.clip(o[..., 3:], 0, 1); o = np.dstack([np.clip(o[..., :3] / np.maximum(al, .004), 0, 1), np.where(al < .012, 0, al)]) * 255; img = Image.fromarray(o.astype('uint8'), 'RGBA')
    os.makedirs(OUT, exist_ok=True); f = os.path.join(OUT, name + '.webp'); Image.fromarray(o.astype('uint8'), 'RGBA').save(f, quality=80, method=6, alpha_quality=80); print(name, img.size, os.path.getsize(f) // 1024, 'KB', 'vent %.3f %.3f' % vent if vent else '', flush=True)

if __name__ == '__main__':
    for n in sys.argv[1:] or P: bake(n)
