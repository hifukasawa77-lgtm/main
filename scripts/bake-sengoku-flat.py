#!/usr/bin/env python3
"""実際の標高から「平らな土地」を測り、戦国の絵地図（1672×941）の画素で scripts/sengoku-flat.webp へ書く（明るさ＝平らな割合。可逆）。山のけわしさも scripts/sengoku-rough.webp へ書く。
   傾きで見るので、松本・甲府・福島のような標高の高い盆地や扇状地も平地として拾える（高さや色で決めると漏れる）。
   python3 scripts/bake-sengoku-flat.py --cache <作業フォルダ>   （要 numpy・scipy・pillow・node。物差し sengoku-geo.mjs を変えたときだけ実行）
   標高: Terrain Tiles（AWS Open Data・elevation-tiles-prod）。太平風雲記の地図（build-taihei-map.py）と同じ出どころ"""
import argparse, concurrent.futures as cf, json, math, os, subprocess, urllib.request
import numpy as np
from PIL import Image
from scipy import ndimage as ni
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser(); ap.add_argument('--cache', required=True); C = ap.parse_args().cache; os.makedirs(C, exist_ok=True)
Z, W, H = 9, 1672, 941; N = 2 ** Z * 256
X = lambda lon: (lon + 180) / 360 * N
Y = lambda lat: (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * N
x0, x1, y0, y1 = int(X(128.2) // 256), int(X(142.6) // 256), int(Y(41.9) // 256), int(Y(30.3) // 256)
def tile(k):
    x, y = k; p = f'{C}/{Z}_{x}_{y}.png'
    if not os.path.exists(p):
        d = urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', timeout=40).read(); open(p + '.t', 'wb').write(d); os.replace(p + '.t', p)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32); return k, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
E = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
with cf.ThreadPoolExecutor(12) as ex:
    for (x, y), a in ex.map(tile, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]): E[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a
lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (np.arange(E.shape[0]) + y0 * 256 + .5) / N)))); m = 40075017 * np.cos(np.radians(lat)) / N  # 1画素の幅（m）
G = ni.gaussian_filter(E, 1); gy, gx = np.gradient(G); slope = np.hypot(gx, gy) / m[:, None]
land = (E > .5).astype(np.float32); flat = ((slope < .045) & (E > .5)).astype(np.float32); s = 700 / m.mean()  # 半径およそ1kmの、陸のうち平らな割合
F = ni.gaussian_filter(flat, s) / np.maximum(.02, ni.gaussian_filter(land, s))
# 絵地図の画素 → 経緯度
js = "import{pxToGeo}from'./scripts/sengoku-plains.mjs';const g=pxToGeo(),o=[];for(let y=0;y<=940+4;y+=4)for(let x=0;x<=1671+4;x+=4)o.push(...g(x,y).map(v=>+v.toFixed(5)));console.log(JSON.stringify(o))"
g = np.array(json.loads(subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, capture_output=True, check=True, text=True).stdout)).reshape(-1, len(range(0, 1676, 4)), 2)
yy, xx = np.mgrid[0:H, 0:W] / 4.; lo, la = (ni.map_coordinates(g[..., k], [yy, xx], order=1) for k in (0, 1))
q = [Y(la) - y0 * 256 - .5, X(lo) - x0 * 256 - .5]; V = np.clip(ni.map_coordinates(F, q, order=1), 0, 1); L = ni.map_coordinates(ni.gaussian_filter(land, s), q, order=1); V[L < .12] = 0
Image.fromarray((V * 255).astype(np.uint8)).convert('RGB').save(f'{ROOT}/scripts/sengoku-flat.webp', lossless=True, quality=100, method=6)
# 山のけわしさ（およそ2km四方の高低差。明るさ1＝2m）。絵地図で平野になってしまった山を戻すのに使う（sengoku-plains.mjs の MOUNTS）
P = np.maximum(E, 0); R = ni.gaussian_filter(ni.maximum_filter(P, 9) - ni.minimum_filter(P, 9), 2)
Image.fromarray((np.clip(ni.map_coordinates(R, q, order=1) / 2, 0, 255)).astype(np.uint8)).convert('RGB').save(f'{ROOT}/scripts/sengoku-rough.webp', lossless=True, quality=100, method=6)
np.save(f'{C}/geo.npy', np.stack([lo, la])); print('平らな画素', int((V > .5).sum()))
