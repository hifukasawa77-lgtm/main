#!/usr/bin/env python3
"""三国志・天下三分の画像を焼く。

  python scripts/build-sanguo-art.py [map] [prov] [terr]

  map   gpt/sanguo-china-satellite-map.webp を2倍にし、同じ場所の細部を半分の大きさで
        描き足す（引き伸ばしただけのぼやけを防ぐ）→ art/map-hd.webp
  prov  全都市の勢力圏（州境）を1枚に焼く。R=(都市の番号+1)×5（0=海・圏外）→ art/provinces.webp（可逆）
  terr  戦場の絵から、森・水面の布地と岩山を切り出す → art/terr-*.webp

都市の座標は sanguo.html の CITIES から読む（二重に持たない）。都市を動かしたら prov を焼き直す。
"""
import re, sys, pathlib
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
R = pathlib.Path(__file__).resolve().parent.parent
G, A = R/'assets/sanguo/gpt', R/'assets/sanguo/art'
A.mkdir(exist_ok=True)
SRC = G/'sanguo-china-satellite-map.webp'
rng = np.random.default_rng(7)

def noise(h, w, cells):
    a = rng.random((int(h/cells)+3, int(w/cells)+3))
    z = nd.zoom(a, cells, order=3)
    return z[:h, :w]*2-1

def sea_mask(im):
    r, g, b = [im[..., i].astype(float) for i in range(3)]
    m = (b > r+18) & (b > g+2)
    lab, n = nd.label(m)
    size = nd.sum(m, lab, range(1, n+1))
    big = np.isin(lab, [i+1 for i, s in enumerate(size) if s > 9000])
    return nd.binary_closing(big, iterations=2)

def bake_map():
    im0 = Image.open(SRC).convert('RGB'); w, h = im0.size
    o = np.asarray(im0).astype(np.float32)
    big = np.asarray(im0.resize((w*2, h*2), Image.LANCZOS)).astype(np.float32)
    lum = o.mean(2)
    hp = lum - nd.gaussian_filter(lum, 3.2)
    blue = nd.gaussian_filter(((o[..., 2] > o[..., 0]+12)).astype(np.float32), 1.6)
    hp *= np.clip(1-blue*1.6, 0, 1)               # 川と海の輪郭を写さない（偽の川が生える）
    P = 96; win = np.hanning(P+2)[1:-1]; win = np.outer(win, win).astype(np.float32)
    acc = np.zeros((h*2, w*2), np.float32); wt = np.zeros_like(acc)
    for y in range(-P//2, h*2, P//2):
        for x in range(-P//2, w*2, P//2):
            cy, cx = (y+P/2)/2, (x+P/2)/2
            sy = int(np.clip(cy-P/2, 0, h-P)); sx = int(np.clip(cx-P/2, 0, w-P))
            y0, x0, y1, x1 = max(0, y), max(0, x), min(h*2, y+P), min(w*2, x+P)
            if y1 <= y0 or x1 <= x0: continue
            q = hp[sy:sy+P, sx:sx+P][y0-y:y1-y, x0-x:x1-x]; ww = win[y0-y:y1-y, x0-x:x1-x]
            acc[y0:y1, x0:x1] += q*ww; wt[y0:y1, x0:x1] += ww
    det = acc/np.maximum(wt, 1e-3)
    bl2 = nd.zoom(blue, 2, order=1)
    det *= np.clip(1-bl2*1.4, 0, 1)
    out = big + det[..., None]*.62
    out = 128+(out-128)*1.05
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(A/'map-hd.webp', quality=88, method=6)

def cities():
    t = (R/'sanguo.html').read_text(encoding='utf8')
    return [(m[1], float(m[2]), float(m[3])) for m in re.finditer(r"\{id:'(\w+)',name:'[^']+',x:([\d.]+),y:([\d.]+),owner", t)]

def bake_prov():
    im = np.asarray(Image.open(SRC).convert('RGB')); h, w = im.shape[:2]
    land = ~sea_mask(im); cs = cities(); assert 20 <= len(cs) <= 51
    o = im.astype(float); sat = nd.gaussian_filter((o.max(2)-o.min(2)), 6)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    n1, n2 = noise(h, w, 60)*26+noise(h, w, 18)*9, noise(h, w, 60)*26+noise(h, w, 18)*9
    D = np.stack([np.hypot(xx+n1-x*w, (yy+n2-y*h)*1.12) for _, x, y in cs])
    idx = D.argmin(0); d = D.min(0)
    lim = 175+noise(h, w, 90)*28
    out = np.where(land & (d < lim), idx+1, 0).astype(np.uint8)
    # 小さな飛び地を消す: 都市を含む連結成分と、広い陸だけ残す
    keep = np.zeros_like(out)
    for i, (_, x, y) in enumerate(cs):
        m = out == i+1; lab, _n = nd.label(m)
        cy, cx = int(y*h), int(x*w)
        win = lab[max(0, cy-30):cy+30, max(0, cx-30):cx+30]; ids = win[win > 0]
        ok = {int(np.bincount(ids).argmax())} if ids.size else set()
        ok |= {j+1 for j, s in enumerate(nd.sum(m, lab, range(1, _n+1))) if s > 2500}
        keep[np.isin(lab, list(ok))] = i+1
    s = Image.fromarray(np.dstack([keep*5]*3))
    s.save(A/'provinces.webp', lossless=True, quality=100, method=6)
    print({c[0]: int((keep == i+1).sum()) for i, c in enumerate(cs)})

def crop(name, box):
    im = Image.open(G/f'battles/sanguo-battlefield-{name}-gpt-image-2.webp').convert('RGB')
    w, h = im.size
    return im.crop([int(box[0]*w), int(box[1]*h), int(box[2]*w), int(box[3]*h)])

def tile(im, n=512, ov=110, tone=None):
    """端がつながる布地にする（はみ出した分を反対の端へ溶け込ませる。縦・横の順）"""
    m = n+ov; a = np.asarray(im.resize((m, m), Image.LANCZOS)).astype(np.float32)
    a = a-nd.gaussian_filter(a, (70, 70, 0))*.8+a.mean((0, 1))*.8
    if tone: a = (a.mean(2, keepdims=True)/a.mean())**1.2*np.array(tone, np.float32)
    t = np.linspace(0, 1, ov); t = t*t*(3-2*t)
    for ax in (0, 1):
        a = np.moveaxis(a, ax, 0); k = t[:, None, None]
        a[:ov] = a[:ov]*k+a[n:n+ov]*(1-k); a = np.moveaxis(a[:n], 0, ax)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def rock(im, n=420):
    a = np.asarray(im.resize((n, int(n*im.height/im.width)), Image.LANCZOS)).astype(np.float32); h, w = a.shape[:2]
    yy, xx = np.mgrid[-1:1:h*1j, -1:1:w*1j]
    r = np.hypot(xx, yy)+noise(h, w, 34)*.16+noise(h, w, 11)*.07
    al = np.clip((.9-r)/.2, 0, 1); al = al*al*(3-2*al)
    return Image.fromarray(np.dstack([a, al*255]).astype(np.uint8), 'RGBA')

def bake_terr():
    T = {'forest-green': ('yiling', (.03, .3, .3, .62)), 'forest-dark': ('mountains', (.0, .22, .2, .6)),
         'water-blue': ('red-cliffs', (.2, .15, .5, .6)), 'water-teal': ('riverbank', (.33, .5, .56, .74)), 'water-loess': ('riverbank', (.33, .5, .56, .74))}
    K = {'rock-green1': ('changban', (.06, .0, .4, .56)), 'rock-green2': ('changban', (.62, .08, .98, .58)), 'rock-brown1': ('desert', (.55, .52, .93, .92)),
         'rock-brown2': ('desert', (.0, .36, .26, .66)), 'rock-brown3': ('desert', (.2, .02, .5, .26)), 'rock-grey2': ('mountains', (.38, .52, .72, .98))}
    for k, (n, b) in T.items(): tile(crop(n, b), tone=(118, 101, 66) if 'loess' in k else None).save(A/f'terr-{k}.webp', quality=86, method=6)
    for k, (n, b) in K.items(): rock(crop(n, b)).save(A/f'terr-{k}.webp', quality=86, method=6)

for k in (sys.argv[1:] or ['map', 'prov', 'terr']): globals()['bake_'+k]()
