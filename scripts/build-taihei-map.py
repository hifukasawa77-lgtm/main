#!/usr/bin/env python3
"""太平風雲記の高精細日本地図を、公開標高データから焼き上げる。

  pip install numpy pillow scipy opencv-python-headless
  python3 scripts/build-taihei-map.py --cache /tmp/taihei-dem [--preview]

入力（ネットワークから取得し --cache に保存。リポジトリには入れない）
  - AWS Terrain Tiles（Terrarium 形式・z10。SRTM / GMTED2010 / ETOPO1 等）
  - Natural Earth 1:10m（都道府県界・湖。パブリックドメイン）
出力
  - assets/taihei/map/{l0,l1-*,l2-*}.webp   2048 / 4096 / 8192px の3段タイル
  - assets/taihei/map/{snow,autumn}.webp    季節の重ね絵（アルファつき）
  - assets/taihei/map/geo.js                国境ポリゴン・国府・城の座標（0..4096 座標系）
投影: 正距円筒を東経136/北緯36.4で中心化し、時計回りに回転（横長画面に列島を収めるため）。
国境: 現代の都府県界の内側を、標高差をコストにした最短距離で国府・要地へ割り振る（稜線が国境になる）。
      史料のトレースではなく近似。ゲームの隣接関係は provinces.json が正本。
"""
import argparse, heapq, io, json, math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
import cv2
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/taihei/map')
Z = 10
W, H = 8192, 4608                      # 最大解像度
ROT = math.radians(24)                 # 時計回り
LON0, LAT0 = 135.85, 36.35
KX = math.cos(math.radians(LAT0))
SPAN = 15.3                            # 画面幅が覆う緯度換算の度数
OFFX, OFFY = -0.05, 0.05

def to_px(lon, lat, w=W):
    """経緯度 → 幅 w の地図画素"""
    x, y = (lon - LON0) * KX, (lat - LAT0)
    rx = x * math.cos(ROT) + y * math.sin(ROT)
    ry = -x * math.sin(ROT) + y * math.cos(ROT)
    s = w / SPAN
    return (rx + OFFX) * s + w / 2, (-ry + OFFY) * s + w * H / W / 2

def grid_lonlat(w, h):
    s = w / SPAN
    px, py = np.meshgrid(np.arange(w, dtype=np.float32) + .5, np.arange(h, dtype=np.float32) + .5)
    rx = (px - w / 2) / s - OFFX
    ry = -((py - h / 2) / s - OFFY)
    c, sn = math.cos(ROT), math.sin(ROT)
    return LON0 + (rx * c - ry * sn) / KX, LAT0 + (rx * sn + ry * c)

# 令制国: 国府（城のマーカー位置）と、国境を割り振るための要地
P = {
 'mutsu': [(140.99,38.30),(141.15,39.70),(140.74,40.82),(141.49,40.51),(140.47,37.40),(140.89,37.05),(139.93,37.49),(141.30,38.43)],
 'dewa': [(140.10,39.72),(139.90,38.90),(140.34,38.25),(140.55,39.31),(140.12,37.92)],
 'hitachi': [(140.28,36.20),(140.47,36.37),(140.71,36.80),(140.54,36.55),(140.64,35.97)],
 'shimotsuke': [(139.80,36.38),(139.88,36.56),(140.00,36.86),(139.45,36.33)],
 'kozuke': [(139.05,36.40),(138.99,36.65),(139.35,36.29)],
 'shimousa': [(139.91,35.75),(140.20,35.76),(140.70,35.74),(139.75,36.08),(139.97,36.00)],
 'kazusa': [(140.10,35.50),(140.30,35.43),(139.93,35.33),(140.33,35.23)],
 'awa_kanto': [(139.89,35.03),(140.06,35.09)],
 'musashi': [(139.48,35.67),(139.40,36.13),(139.08,35.98),(139.76,35.68),(139.63,35.86)],
 'sagami': [(139.55,35.32),(139.36,35.40),(139.16,35.26)],
 'echigo': [(138.24,37.12),(138.85,37.45),(139.03,37.91),(139.46,38.22),(138.80,37.07)],
 'sado': [(138.33,38.00),(138.45,38.17)],
 'etchu': [(137.05,36.78),(137.21,36.70),(137.45,36.86)],
 'noto': [(136.95,37.05),(137.10,37.38),(136.77,37.02)],
 'kaga': [(136.45,36.41),(136.65,36.56),(136.62,36.25)],
 'echizen': [(136.17,35.90),(136.22,36.10),(136.10,35.66),(136.49,35.98)],
 'wakasa': [(135.76,35.49),(135.60,35.45),(135.93,35.60)],
 'shinano': [(137.97,36.24),(138.19,36.65),(137.83,35.52),(138.25,36.40),(138.11,36.05),(137.69,35.85)],
 'kai': [(138.60,35.65),(138.50,35.75),(138.90,35.60)],
 'hida': [(137.25,36.15),(137.18,36.33),(137.24,35.85)],
 'mino': [(136.54,35.37),(136.76,35.43),(137.20,35.45),(136.95,35.72)],
 'totomi': [(137.85,34.73),(137.71,34.75),(137.82,35.00),(138.12,34.80)],
 'suruga': [(138.38,34.98),(138.68,35.18),(138.30,35.18)],
 'izu': [(138.93,35.11),(138.93,34.75),(139.08,34.95)],
 'mikawa': [(137.22,34.84),(137.16,34.96),(137.39,34.76),(137.45,35.10),(137.22,35.17)],
 'owari': [(136.80,35.24),(136.91,35.17),(136.93,34.85),(137.00,35.30)],
 'ise': [(136.55,34.72),(136.45,34.88),(136.62,35.00),(136.55,34.50),(136.40,34.40)],
 'shima': [(136.85,34.33)],
 'omi': [(136.05,35.12),(135.88,35.00),(136.27,35.38),(136.03,35.40)],
 'yamashiro': [(135.76,35.02),(135.80,34.83)],
 'yamato': [(135.80,34.60),(135.86,34.37),(135.80,34.05),(135.96,34.52)],
 'kawachi': [(135.60,34.56),(135.62,34.42),(135.62,34.75)],
 'izumi': [(135.44,34.48),(135.35,34.40)],
 'settsu': [(135.42,34.74),(135.18,34.70),(135.55,34.85),(135.30,34.92)],
 'iga': [(136.13,34.77),(136.10,34.66)],
 'kii': [(135.17,34.22),(135.40,33.75),(135.95,33.70),(136.19,34.07),(135.60,34.25)],
 'tanba': [(135.50,35.05),(135.13,35.30),(135.22,35.13),(135.57,35.20)],
 'tango': [(135.20,35.55),(135.05,35.65),(135.33,35.47)],
 'tajima': [(134.77,35.45),(134.82,35.60),(134.85,35.30)],
 'harima': [(134.75,34.85),(134.55,34.95),(134.95,34.80),(134.40,34.83),(134.70,35.05)],
 'mimasaka': [(133.98,35.06),(133.75,35.08),(134.15,35.02)],
 'bizen': [(134.03,34.72),(134.15,34.75),(133.95,34.58),(134.10,34.88)],
 'bitchu': [(133.72,34.68),(133.62,34.80),(133.55,34.98)],
 'bingo': [(133.25,34.55),(132.88,34.80),(133.27,34.86),(133.02,34.66)],
 'inaba': [(134.24,35.47),(134.23,35.33)],
 'hoki': [(133.80,35.42),(133.35,35.40),(133.50,35.48)],
 'izumo': [(133.10,35.44),(132.76,35.38),(133.00,35.20)],
 'iwami': [(132.08,34.90),(131.85,34.68),(132.45,35.18),(131.80,34.48)],
 'aki': [(132.50,34.38),(132.75,34.42),(132.40,34.65)],
 'suo': [(131.57,34.06),(132.10,34.12),(131.80,34.10),(131.47,34.18)],
 'nagato': [(130.98,34.02),(131.40,34.40),(131.18,34.22),(131.28,33.98)],
 'awa_shikoku': [(134.50,34.05),(134.10,34.05),(134.45,33.80),(133.90,33.90)],
 'sanuki': [(133.93,34.27),(133.75,34.22),(134.17,34.27)],
 'iyo': [(132.95,34.03),(132.77,33.84),(132.56,33.35),(133.28,33.95)],
 'tosa': [(133.60,33.58),(132.95,33.10),(133.35,33.45),(134.10,33.52)],
 'buzen': [(130.97,33.65),(130.88,33.85),(131.20,33.58),(131.37,33.52)],
 'bungo': [(131.60,33.21),(131.40,33.32),(131.85,33.02),(130.95,33.32),(131.40,33.00),(131.65,33.60)],
 'chikuzen': [(130.50,33.52),(130.40,33.59),(130.75,33.80),(130.65,33.55)],
 'chikugo': [(130.55,33.31),(130.47,33.10),(130.72,33.30)],
 'hizen': [(130.27,33.30),(129.72,33.18),(129.87,32.75),(130.20,32.80),(129.97,33.45),(128.85,32.70),(129.75,33.80)],
 'higo': [(130.72,32.80),(130.60,32.50),(130.75,32.22),(130.10,32.40),(130.85,33.05)],
 'hyuga': [(131.40,32.10),(131.66,32.58),(131.42,31.91),(131.35,31.60),(131.05,31.72)],
 'osumi': [(130.76,31.74),(130.90,31.38),(130.65,32.00),(130.98,30.70)],
 'satsuma': [(130.30,31.83),(130.55,31.59),(130.30,31.30),(130.45,32.02)],
 'awaji': [(134.80,34.35),(134.93,34.53)],
 'oki': [(133.28,36.23),(133.05,36.08)],
}
# 都府県（Natural Earth の iso_3166_2）→ その中にある国
PREF = {
 'JP-02':['mutsu'],'JP-03':['mutsu'],'JP-04':['mutsu'],'JP-07':['mutsu'],'JP-05':['dewa'],'JP-06':['dewa'],
 'JP-08':['hitachi','shimousa'],'JP-09':['shimotsuke'],'JP-10':['kozuke'],'JP-11':['musashi'],
 'JP-12':['shimousa','kazusa','awa_kanto'],'JP-13':['musashi'],'JP-14':['sagami','musashi'],
 'JP-15':['echigo','sado'],'JP-16':['etchu'],'JP-17':['kaga','noto'],'JP-18':['echizen','wakasa'],
 'JP-19':['kai'],'JP-20':['shinano'],'JP-21':['mino','hida'],'JP-22':['izu','suruga','totomi'],
 'JP-23':['owari','mikawa'],'JP-24':['ise','iga','shima','kii'],'JP-25':['omi'],
 'JP-26':['yamashiro','tanba','tango'],'JP-27':['settsu','kawachi','izumi'],
 'JP-28':['settsu','harima','tajima','tanba','awaji'],'JP-29':['yamato'],'JP-30':['kii'],
 'JP-31':['inaba','hoki'],'JP-32':['izumo','iwami','oki'],'JP-33':['bizen','bitchu','mimasaka'],
 'JP-34':['bingo','aki'],'JP-35':['suo','nagato'],'JP-36':['awa_shikoku'],'JP-37':['sanuki'],
 'JP-38':['iyo'],'JP-39':['tosa'],'JP-40':['chikuzen','chikugo','buzen'],'JP-41':['hizen'],
 'JP-42':['hizen'],'JP-43':['higo'],'JP-44':['bungo','buzen'],'JP-45':['hyuga'],'JP-46':['satsuma','osumi'],
}

def fetch(url, path):
    if not os.path.exists(path):
        for i in range(4):
            try:
                data = urllib.request.urlopen(url, timeout=60).read(); break
            except Exception as e:
                if i == 3: raise
        with open(path + '.part', 'wb') as f: f.write(data)
        os.replace(path + '.part', path)
    return path

def load_dem(cache):
    npy = os.path.join(cache, f'dem_{W}_{ROT:.3f}_{SPAN}_{OFFX}_{OFFY}_{LON0}_{LAT0}.npy')
    if os.path.exists(npy): return np.load(npy)
    lon, lat = grid_lonlat(W, H)
    n = 2 ** Z * 256
    gx = (lon + 180) / 360 * n
    lr = np.radians(lat)
    gy = (1 - np.log(np.tan(lr) + 1 / np.cos(lr)) / math.pi) / 2 * n
    tx0, ty0 = int(gx.min() // 256), int(gy.min() // 256)
    tx1, ty1 = int(gx.max() // 256), int(gy.max() // 256)
    need = np.unique((gx[::32, ::32] // 256).astype(int) * 100000 + (gy[::32, ::32] // 256).astype(int))
    tiles = [(int(k // 100000), int(k % 100000)) for k in need]
    print('DEM tiles', len(tiles), flush=True)
    big = np.full(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), -3000, np.float32)
    def one(t):
        x, y = t
        p = fetch(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', os.path.join(cache, f'{Z}_{x}_{y}.png'))
        a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
        big[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    with ThreadPoolExecutor(24) as ex: list(ex.map(one, tiles))
    big = cv2.GaussianBlur(big, (0, 0), .7)
    dem = np.empty((H, W), np.float32)
    # cv2.remap は 32767px を超える元画像を扱えないので、行ごとに切り出して写す
    for y0 in range(0, H, 512):
        sl = slice(y0, min(H, y0 + 512))
        mx, my = gx[sl] - tx0 * 256 - .5, gy[sl] - ty0 * 256 - .5
        a, b = max(0, int(my.min()) - 4), int(my.max()) + 5
        dem[sl] = cv2.remap(big[a:b], mx.astype(np.float32), (my - a).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    np.save(npy, dem)
    return dem

def poly_mask(feats, w, h, values):
    img = np.zeros((h, w), np.int32)
    for f, v in zip(feats, values):
        g = f['geometry']
        for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]):
            pts = np.array([to_px(x, y, w) for x, y, *_ in poly[0]])
            cv2.fillPoly(img, [np.round(pts).astype(np.int32)], int(v))
    return img

def fbm(w, h, base, octaves, seed):
    rng = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        c = max(2, base >> o)
        n = rng.random((h // c + 3, w // c + 3), dtype=np.float32)
        out += amp * cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC); tot += amp; amp *= .55
    return out / tot

def ramp(v, stops):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(v, xs, [s[1][i] for s in stops]).astype(np.float32) for i in range(3)], -1)

def smooth(a, b, v): 
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def rivers(dem, land):
    """優先度つき湛水で流向を決め、上流面積から川を描く（幅2048で計算）"""
    h, w = dem.shape
    order, parent = [], np.full(h * w, -1, np.int64)
    seen = (~land).ravel().copy(); e = dem.ravel().tolist(); heap = []
    edge = land & ndi.binary_dilation(~land, np.ones((3, 3)))
    for i in np.flatnonzero(edge.ravel()): heap.append((e[i], int(i))); seen[i] = True
    heapq.heapify(heap); seen = seen.tolist(); par = parent.tolist()
    nb = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1]
    while heap:
        z, i = heapq.heappop(heap); order.append(i)
        x = i % w
        if x == 0 or x == w - 1 or i < w or i >= w * (h - 1): continue
        for d in nb:
            j = i + d
            if not seen[j]:
                seen[j] = True; par[j] = i
                heapq.heappush(heap, (max(z + 1e-3, e[j]), j))
    acc = [1.] * (h * w)
    for i in reversed(order):
        p = par[i]
        if p >= 0: acc[p] += acc[i]
    return np.array(acc, np.float32), np.array(par), order

def provinces(dem, land, ne, cache):
    """幅2048の国割り。都府県界の内側を標高コストの最短距離で分ける"""
    h, w = dem.shape
    jp = [f for f in ne['features'] if f['properties'].get('iso_a2') == 'JP' and f['properties']['iso_3166_2'] in PREF]
    codes = sorted(PREF)
    pm = poly_mask(jp, w, h, [codes.index(f['properties']['iso_3166_2']) + 1 for f in jp])
    # 海岸線の粗さの違いを埋める: 県ラベルを最も近い県へ伸ばす（本州から12px以内の陸だけ）
    dist, idx = ndi.distance_transform_edt(pm == 0, return_indices=True)
    pm = np.where(land & (dist < 14), pm[idx[0], idx[1]], 0)
    ids = list(P); lab = np.zeros((h, w), np.int32)
    allowed = [set(ids.index(p) + 1 for p in PREF[c]) for c in codes]
    e = dem; heap = []; best = np.full((h, w), np.inf, np.float64)
    for k, pid in enumerate(ids):
        for lon, lat in P[pid]:
            x, y = to_px(lon, lat, w); x, y = int(x), int(y)
            r = 14; ys, xs = np.mgrid[max(0,y-r):y+r+1, max(0,x-r):x+r+1]
            ok = np.array([[pm[a, b] > 0 and (k + 1) in allowed[pm[a, b] - 1] for a, b in zip(ra, rb)] for ra, rb in zip(ys, xs)])
            if not ok.any(): print('! seed off land', pid, lon, lat); continue
            d = np.where(ok, (ys - y) ** 2 + (xs - x) ** 2, 1e9); m = np.unravel_index(d.argmin(), d.shape)
            yy, xx = int(ys[m]), int(xs[m]); best[yy, xx] = 0; heap.append((0., yy, xx, k + 1))
    heapq.heapify(heap)
    while heap:
        d, y, x, k = heapq.heappop(heap)
        if lab[y, x]: continue
        lab[y, x] = k
        for dy, dx in ((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and not lab[yy, xx] and pm[yy, xx] and k in allowed[pm[yy, xx] - 1]:
                nd = d + (1 + max(0, e[yy, xx] - e[y, x]) * .09) * (1.414 if dy and dx else 1)
                if nd < best[yy, xx]: best[yy, xx] = nd; heapq.heappush(heap, (nd, yy, xx, k))
    # 種の届かない離島・飛び地は、同じ県で最も近い国へ
    left = (pm > 0) & (lab == 0)
    for c in np.unique(pm[left]):
        src = np.isin(lab, list(allowed[c - 1])); _, ix = ndi.distance_transform_edt(~src, return_indices=True)
        m = left & (pm == c); lab[m] = lab[ix[0], ix[1]][m]
    return ids, lab

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--cache', required=True); ap.add_argument('--preview')
    ap.add_argument('--skip-l2', action='store_true'); a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    base = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
    ne = json.load(open(fetch(base + 'ne_10m_admin_1_states_provinces.geojson', os.path.join(a.cache, 'admin1.json'))))
    lakes = json.load(open(fetch(base + 'ne_10m_lakes.geojson', os.path.join(a.cache, 'lakes.json'))))
    dem = load_dem(a.cache); print('dem', dem.min(), dem.max(), flush=True)

    # 陸（小さな穴＝干拓地・湖は陸に含める）
    land = dem > .6
    land = ~cv2.morphologyEx((~land).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool) & (dem > -6)
    lbl, n = ndi.label(~land); size = np.bincount(lbl.ravel()); land |= (size < 60000)[lbl] & ~land
    lbl, n = ndi.label(land); size = np.bincount(lbl.ravel()); land &= (size > 60)[lbl]
    lon, lat = grid_lonlat(W // 8, H // 8)
    kor = cv2.resize(((lat > 34.8) & (lon < 129.95) | (lat > 33.9) & (lon < 129.1)).astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST) > 0
    # 朝鮮半島は舞台の外なので海として描く（海底の起伏は消えるまでぼかす）
    land &= ~kor
    kk = cv2.resize(np.where(kor, np.minimum(dem, -70), dem), (W // 8, H // 8), interpolation=cv2.INTER_AREA)
    kk = cv2.resize(cv2.GaussianBlur(np.minimum(kk, -40), (0, 0), 22), (W, H)); kw = cv2.resize(cv2.GaussianBlur(cv2.resize(kor.astype(np.float32), (W // 8, H // 8)), (0, 0), 14), (W, H))
    dem = np.where(land, dem, dem * (1 - kw) + kk * kw) ; dem = np.where(kor, np.minimum(dem, -12), dem)
    nlat = [f for f in lakes['features'] if f['properties'].get('scalerank', 9) <= 9 and f['geometry'] and 128 < np.array((f['geometry']['coordinates'][0] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates'][0][0]))[0][0] < 143 and 30 < np.array((f['geometry']['coordinates'][0] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates'][0][0]))[0][1] < 42]
    lake = poly_mask(nlat, W, H, [1] * len(nlat)) > 0
    # 湖岸は粗いポリゴンではなく、標高データの「湖面＝平ら」から起こす
    fine = np.zeros_like(lake); lb, n = ndi.label(lake)
    for i in range(1, n + 1):
        core = lb == i
        ys, xs = np.where(core)
        sl = (slice(max(0, ys.min() - 60), ys.max() + 60), slice(max(0, xs.min() - 60), xs.max() + 60))
        c, z = core[sl], dem[sl]; lv = np.median(z[c])
        near = cv2.dilate(c.astype(np.uint8), np.ones((41, 41), np.uint8)) > 0
        flat = near & (np.abs(z - lv) < 1.6); fl, _ = ndi.label(flat); ids_ = np.bincount(fl[c & flat].ravel(), minlength=1) if (c & flat).any() else [0]
        if len(ids_) > 1: fine[sl] |= ndi.binary_fill_holes(fl == (int(np.argmax(ids_[1:])) + 1))
        else: fine[sl] |= c
    lake = fine & land

    # 国割り・川（2048）
    w2, h2 = 2048, 1152
    d2 = cv2.resize(dem, (w2, h2), interpolation=cv2.INTER_AREA); l2 = cv2.resize(land.astype(np.float32), (w2, h2), interpolation=cv2.INTER_AREA) > .42
    ids, lab = provinces(d2, l2, ne, a.cache); print('provinces', len(ids), flush=True)
    w4, h4 = 3072, 1728
    d4 = cv2.resize(dem, (w4, h4), interpolation=cv2.INTER_AREA); l4 = cv2.resize(land.astype(np.uint8), (w4, h4), interpolation=cv2.INTER_NEAREST) > 0
    acc, par, order = rivers(d4, l4)
    k = W / w4; riv = np.zeros((H, W), np.uint8); big = np.zeros((H, W), np.uint8)
    segs = {}
    for i in np.flatnonzero((acc > 130) & (par >= 0)):
        j = par[i]
        if par[j] >= 0 and par[par[j]] >= 0 and False: pass
        x0, y0, x1, y1 = i % w4, i // w4, j % w4, j // w4
        t = min(9, max(1, int(round(math.sqrt(acc[i]) / 24))))
        v = int(min(255, 60 + math.sqrt(acc[i]) * 4.2))
        cv2.line(riv, (int((x0 + .5) * k * 8), int((y0 + .5) * k * 8)), (int((x1 + .5) * k * 8), int((y1 + .5) * k * 8)), v, t, cv2.LINE_AA, 3)
    riv = cv2.GaussianBlur(riv, (0, 0), 1.6).astype(np.float32) / 255
    riv = np.clip(riv * 1.25, 0, 1) * land
    print('rivers', flush=True)

    # ---- 着彩 ----
    e = np.where(land, np.maximum(dem, 0), 0)
    def shade(z, ex, az, alt):
        gy, gx = np.gradient(z)
        gx *= ex / 220; gy *= ex / 220
        nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
        lx, ly, lz = math.cos(az) * math.cos(alt), math.sin(az) * math.cos(alt), math.sin(alt)
        return ((-gx * lx - gy * ly + lz) * nz).astype(np.float32), nz.astype(np.float32)
    es = cv2.GaussianBlur(e.astype(np.float32), (0, 0), 1.0)
    s1, nz = shade(es, 3.4, math.radians(-128), math.radians(42))
    s2, _ = shade(cv2.GaussianBlur(es, (0, 0), 5), 5.0, math.radians(-128), math.radians(38))
    s3, _ = shade(es, 2.2, math.radians(-40), math.radians(50))
    sh = .55 * s1 + .3 * s2 + .15 * s3
    ao = np.clip((es - cv2.GaussianBlur(es, (0, 0), 14)) / 260, -1, 1) * .5 + np.clip((es - cv2.GaussianBlur(es, (0, 0), 50)) / 700, -1, 1) * .5
    slope = np.clip((1 - nz) * 2.2, 0, 1)
    n1, n2 = fbm(W, H, 256, 6, 3), fbm(W, H, 24, 4, 7)
    lon, lat = grid_lonlat(W // 8, H // 8)
    north = cv2.resize(((lat - 31) / 10.5).astype(np.float32), (W, H))
    ev = es + (n1 - .5) * 260 + (n2 - .5) * 90
    # 配色は戦国風雲記の全国地図に合わせる: 明るい黄土の平野、深い森の山、紺の海に青緑の海岸光
    plain = ramp(es + (n1 - .5) * 60, [(-50,(186,176,108)),(60,(180,172,102)),(260,(158,156,86)),(700,(128,136,68))])
    wood = ramp(ev, [(0,(92,116,44)),(250,(74,104,34)),(700,(56,88,26)),(1300,(46,76,24)),(2100,(58,80,32)),(2900,(104,110,66))])
    fk = smooth(.018, .085, cv2.GaussianBlur(slope, (0, 0), 5) + np.clip(es, 0, 1200) / 1200 * .085 + (n2 - .5) * .03)
    col = plain * (1 - fk[..., None]) + wood * fk[..., None]
    tuft = fbm(W, H, 9, 2, 21); col *= (1 + (tuft - .5) * .5 * fk)[..., None]
    farm = smooth(.10, .02, slope) * smooth(160, 20, es)
    fld = np.floor(n2 * 14) / 14
    col += (farm * (fld - .5) * 46)[..., None] * np.array([1.1, 1.0, .55], np.float32)
    col = col * (1 - .10 * north[..., None]) + np.array([4, 8, 10], np.float32) * north[..., None]
    col *= (1 + (n2 - .5) * .42 * (1 - farm))[..., None]
    lit = np.clip(.2 + 1.16 * sh + .5 * ao, .14, 1.62)
    warm = np.stack([lit ** 1.0, lit ** 1.03, lit ** 1.16], -1) if False else lit[..., None] * np.stack([1 + .10 * (lit - .9), np.ones_like(lit), 1 - .16 * (lit - .9)], -1)
    col = col * warm
    del warm
    snowcap = smooth(2150, 2750, es + (n1 - .5) * 500)
    col = col * (1 - snowcap[..., None] * .28) + (np.array([232, 236, 240], np.float32) * np.clip(lit * .85, .3, 1.08)[..., None]) * (snowcap[..., None] * .28)
    rc = np.array([28, 92, 118], np.float32)
    col = col * (1 - .82 * riv[..., None]) + rc * .82 * riv[..., None]
    # 海
    b = np.where(land, 0, np.minimum(dem, -1)); bs = cv2.GaussianBlur(b.astype(np.float32), (0, 0), 4)
    dl = cv2.distanceTransform((~land).astype(np.uint8), cv2.DIST_L2, 5)
    sea = ramp(bs, [(-6000,(2,20,54)),(-1200,(3,24,61)),(-250,(3,26,64)),(-60,(4,31,71)),(0,(6,46,86))])
    ss, _ = shade(bs, 1.5, math.radians(-128), math.radians(45)); sea *= np.clip(.72 + .4 * ss, .8, 1.15)[..., None]
    wav = fbm(W, H, 20, 3, 11); ang = np.linspace(0, 1, W, dtype=np.float32)[None]
    sea *= (1 + (wav - .5) * .16)[..., None]
    sea += (np.exp(-dl / 9) * 46 + np.exp(-dl / 42) * 44)[..., None] * np.array([.12, .88, .8], np.float32)
    ring = np.exp(-((dl - 26 - (n1 - .5) * 16) / 2.4) ** 2) * 16 + np.exp(-((dl - 50 - (n1 - .5) * 26) / 2.6) ** 2) * 9
    sea += ring[..., None] * np.array([.8, 1, 1], np.float32)
    lakec = np.array([10, 78, 112], np.float32) * (1 + (wav - .5) * .2)[..., None]
    lm = cv2.GaussianBlur(lake.astype(np.float32), (0, 0), 1.2)[..., None]
    col = col * (1 - lm) + lakec * lm
    m = cv2.GaussianBlur(land.astype(np.float32), (0, 0), .8)[..., None]
    img = col * m + sea * (1 - m)
    di = cv2.distanceTransform(land.astype(np.uint8), cv2.DIST_L2, 3)
    beach = np.exp(-(di / 3.2) ** 2) * land * smooth(60, 5, es); img += beach[..., None] * np.array([64, 56, 30], np.float32)
    shadow = cv2.GaussianBlur(np.roll(land.astype(np.float32), (7, 7), (0, 1)), (0, 0), 5) * (~land); img *= (1 - .34 * shadow)[..., None]
    img = np.clip(img, 0, 255)
    img = 255 * (img / 255) ** .93
    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); del img, col, sea
    print('painted', flush=True)

    def save_tiles(im, name, ts=1024, q=88):
        tot = 0
        for y in range(0, im.height, ts):
            for x in range(0, im.width, ts):
                p = os.path.join(OUT, f'{name}-{x // ts}-{y // ts}.webp')
                im.crop((x, y, min(im.width, x + ts), min(im.height, y + ts))).save(p, quality=q, method=6); tot += os.path.getsize(p)
        print(name, round(tot / 1e6, 2), 'MB')
    out.resize((2048, 1152), Image.LANCZOS).save(os.path.join(OUT, 'l0.webp'), quality=88, method=6)
    save_tiles(out.resize((4096, 2304), Image.LANCZOS), 'l1')
    if not a.skip_l2: save_tiles(out, 'l2', q=86)
    if a.preview: out.resize((2048, 1152), Image.LANCZOS).save(a.preview + '-all.png'); out.crop((3900, 2300, 5400, 3200)).save(a.preview + '-crop.png')

    # 季節
    sx = lambda v: cv2.resize(v.astype(np.float32), (2048, 1152), interpolation=cv2.INTER_AREA)
    ls, es2, lt, n12 = sx(land), sx(es), np.clip(sx(lit), .3, 1.25), sx(n1)
    lon, lat = grid_lonlat(2048, 1152)
    jside = smooth(-.6, 1.4, (lat - 35.2) - (lon - 135.5) * .33)      # 日本海側・北国ほど雪が深い
    line = 1250 - 1150 * jside - 90 * np.clip(lat - 36, 0, 6)
    sn = smooth(-220, 380, es2 + (n12 - .5) * 520 - line) * ls
    rgba = np.dstack([np.stack([222 * lt, 230 * lt, 240 * lt], -1).clip(0, 255), sn * 215]).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, 'snow.webp'), quality=78, method=6)
    fo = smooth(70, 320, es2) * smooth(1900, 1300, es2) * ls * smooth(.36, .62, n12)
    mix = np.clip((n12 - .4) * 4, 0, 1)[..., None]
    ac = (np.array([176, 74, 34]) * mix + np.array([186, 138, 48]) * (1 - mix)) * lt[..., None]
    Image.fromarray(np.dstack([ac.clip(0, 255), fo * 165]).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'autumn.webp'), quality=78, method=6)

    # 国境ポリゴン（0..4096 座標）
    up = cv2.resize(lab.astype(np.uint8), (4096, 2304), interpolation=cv2.INTER_NEAREST)
    l40 = cv2.resize(land.astype(np.uint8), (4096, 2304), interpolation=cv2.INTER_AREA) > 0
    votes = np.zeros((2304, 4096), np.float32); smoothlab = np.zeros((2304, 4096), np.uint8)
    for i in range(1, len(ids) + 1):
        ys, xs = np.where(up == i)
        y0, y1, x0, x1 = max(0, ys.min() - 12), ys.max() + 13, max(0, xs.min() - 12), xs.max() + 13
        g = cv2.GaussianBlur((up[y0:y1, x0:x1] == i).astype(np.float32), (0, 0), 2.6)
        v = votes[y0:y1, x0:x1]; mm = g > v; smoothlab[y0:y1, x0:x1][mm] = i; v[mm] = g[mm]
    smoothlab[~l40] = 0
    geo = {'w': 4096, 'h': 2304, 'provinces': {}}
    for i, pid in enumerate(ids, 1):
        mk = (smoothlab == i).astype(np.uint8)
        cs, _ = cv2.findContours(mk, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cs = sorted(cs, key=cv2.contourArea, reverse=True); polys = []
        for q, c in enumerate(cs):
            if q and cv2.contourArea(c) < 40: break
            c = cv2.approxPolyDP(c, .9, True)[:, 0]
            if len(c) > 3: polys.append([int(v) for v in np.vstack([c[:1], np.diff(c, axis=0)]).ravel()])
        d = cv2.distanceTransform(cv2.drawContours(np.zeros_like(mk), cs[:1], -1, 1, -1), cv2.DIST_L2, 5)
        _, r, _, (lx, ly) = cv2.minMaxLoc(d)
        sx_, sy_ = to_px(*P[pid][0], 4096)
        yi, xi = int(sy_), int(sx_)
        if smoothlab[yi, xi] != i:
            yy, xx = np.where(mk); q = ((yy - sy_) ** 2 + (xx - sx_) ** 2).argmin(); sx_, sy_ = xx[q], yy[q]
        geo['provinces'][pid] = {'c': [round(float(sx_)), round(float(sy_))], 'l': [lx, ly], 'r': round(r), 'a': int(mk.sum()), 'p': polys}
    adj = {}
    for dy, dx in ((0, 1), (1, 0)):
        a1, b1 = smoothlab[:2304 - dy, :4096 - dx], smoothlab[dy:, dx:]
        mm = (a1 != b1) & (a1 > 0) & (b1 > 0)
        for x, y in np.unique(np.stack([a1[mm], b1[mm]], 1), axis=0): adj.setdefault(ids[x - 1], set()).add(ids[y - 1]); adj.setdefault(ids[y - 1], set()).add(ids[x - 1])
    geo['north'] = round(math.degrees(ROT), 1)
    with open(os.path.join(OUT, 'geo.js'), 'w') as f:
        f.write('/* 自動生成: scripts/build-taihei-map.py（手で直さない） */\nwindow.TAIHEI_GEO=' + json.dumps(geo, separators=(',', ':')) + ';\n')
    game = {p['id']: set(p['adjacency']) for p in json.load(open(os.path.join(ROOT, 'assets/taihei/provinces.json')))['provinces']}
    for p in ids:
        miss = {x for x in adj.get(p, ()) if x not in game[p]}
        if miss: print('  地図では接するが隣接表に無い:', p, sorted(miss))

if __name__ == '__main__': main()
