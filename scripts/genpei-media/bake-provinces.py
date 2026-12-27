#!/usr/bin/env python3
"""源平争乱記: 令制国66の形を、海岸線に沿った多角形として焼く。
   出力 assets/genpei/js/province-shapes.js（自動生成。手で直さない）
   材料 assets/sengoku/map/terrain-field.webp（赤=海岸からの距離）と kyoten_ichi.csv・provinces.json
   拠点の国か位置を変えたら焼き直す: python3 scripts/genpei-media/bake-provinces.py（約15秒）
   島ごとに「その島に拠点がある国」だけを候補にする（四国の沿岸が山陽の国に塗られるのを防ぐ）"""
import csv, json, sys, os
import numpy as np, cv2
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W, H = 1672, 941
f = np.asarray(Image.open(R + '/assets/sengoku/map/terrain-field.webp').convert('RGB').resize((W, H), Image.BILINEAR)).astype(np.float32)
land = f[..., 0] > 130; mt = f[..., 1] / 255
provs = [p['id'] for p in json.load(open(R + '/assets/genpei/provinces.json', encoding='utf8'))['provinces']]
pts = {p: [] for p in provs}
for r in csv.DictReader(open(R + '/kyoten_ichi.csv', encoding='utf-8-sig')):
    pts[r['国']].append((float(r['MX']) * W, float(r['MY']) * H))
n, comp, st, _ = cv2.connectedComponentsWithStats(land.astype(np.uint8), connectivity=4)
def comp_at(x, y):
    xi, yi = int(round(x)), int(round(y)); best = None
    for d in range(0, 14):
        a = comp[max(0, yi-d):yi+d+1, max(0, xi-d):xi+d+1]; v = a[a > 0]
        if len(v): return int(np.bincount(v).argmax())
    return 0
rng = np.random.RandomState(7)
warp = sum(cv2.resize(rng.randn(H // s + 2, W // s + 2).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * a for s, a in ((70, 11), (28, 7), (11, 2.6)))
score = np.full((len(provs), H, W), 1e6, np.float32); on = {}
for i, p in enumerate(provs):
    P = np.array(pts[p], np.float32); m = np.ones((H, W), np.uint8); q = np.ones((H, W), np.uint8)
    hull = cv2.convexHull(P.reshape(-1, 1, 2)); cv2.fillPoly(m, [np.round(hull).astype(np.int32)], 0)
    for x, y in P: cv2.circle(q, (int(round(x)), int(round(y))), 1, 0, -1)
    dh = cv2.distanceTransform(m, cv2.DIST_L2, 5); dn = cv2.distanceTransform(q, cv2.DIST_L2, 5)
    s = dh * .5 + dn * .5 + warp * (.5 if i % 2 else -.5) - np.minimum(6, len(P))
    score[i] = cv2.GaussianBlur(s, (0, 0), 2.2)
    s2 = score[i]
    for x, y in P: # 拠点の足元は必ず自分の国
        # 近くに他国の拠点があるときは、より近い方が勝つ
        xi, yi = int(round(x)), int(round(y)); ya, xa = np.mgrid[max(0, yi-4):min(H, yi+5), max(0, xi-4):min(W, xi+5)]; dd = np.hypot(xa - x, ya - y); w = s2[ya, xa]; s2[ya, xa] = np.where(dd <= 4.2, np.minimum(w, -1e5 + dd * 100), w)
        on.setdefault(comp_at(x, y), set()).add(i)
lab = np.zeros((H, W), np.int32)
for c in range(1, n):
    a = st[c, 4]; mask = comp == c; cand = sorted(on.get(c, []))
    if not cand:
        if a > 2500 or a < 5: continue          # 蝦夷地などは無主のまま
        cand = list(range(len(provs)))
        ys, xs = np.nonzero(mask)
        if xs.mean() > 1250 and ys.mean() < 160: continue
        k = cand[int(score[:, ys, xs].mean(1).argmin())]; lab[mask] = k + 1; continue
    ys, xs = np.nonzero(mask); lab[ys, xs] = np.array(cand)[score[np.array(cand)][:, ys, xs].argmin(0)] + 1
# 他国の中に取り残された拠点（飛び地）は、自国の本体まで細い道でつなぐ。放っておくと形から落ち、押しても隣の国が選ばれる
for i, p in enumerate(provs):
    for x, y in pts[p]:
        k, cc = cv2.connectedComponents((lab == i + 1).astype(np.uint8), connectivity=4); xi, yi = int(round(x)), int(round(y)); me = cc[yi, xi]
        if k < 3 or not me or (cc == me).sum() > 60: continue
        ys, xs = np.nonzero((cc > 0) & (cc != me) & (comp == comp[yi, xi]))
        if not len(xs): continue
        j = int(np.hypot(xs - x, ys - y).argmin()); m = np.zeros((H, W), np.uint8); cv2.line(m, (xi, yi), (int(xs[j]), int(ys[j])), 1, 9); cv2.circle(m, (xi, yi), 5, 1, -1)
        for q2, o in enumerate(provs):
            if q2 != i:
                for u, v in pts[o]: cv2.circle(m, (int(round(u)), int(round(v))), 2, 0, -1)
        lab[(m > 0) & land] = i + 1
S = 2; out = {}
big = cv2.resize(f[..., 0], (W * S, H * S), interpolation=cv2.INTER_CUBIC) > 130
for i, p in enumerate(provs):
    m = cv2.GaussianBlur(cv2.resize((lab == i + 1).astype(np.float32), (W * S, H * S), interpolation=cv2.INTER_LINEAR), (0, 0), 1.6) > .5
    # 陸の境は滑らかに、海岸は元の細かさで
    coast = cv2.dilate((lab == i + 1).astype(np.uint8), np.ones((3, 3), np.uint8)); coast = cv2.resize(coast, (W * S, H * S), interpolation=cv2.INTER_NEAREST) > 0
    m = (m & big).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); polys = []
    for c in sorted(cs, key=cv2.contourArea, reverse=True):
        if cv2.contourArea(c) < 40 and polys: continue
        a = cv2.approxPolyDP(c, .9, True).reshape(-1, 2)
        if len(a) > 2: polys.append([round(float(v + .5) / S, 1) for v in a.flatten()])
    out[p] = polys
miss = [p for p in provs if not out[p]]
if miss: sys.exit('形の無い国: ' + ','.join(miss))
js = ('/* 自動生成: python3 scripts/genpei-media/bake-provinces.py（手で直さない）\n   令制国66の形。座標は地図の絵（1672×941）の画素。[x,y,x,y,…] を閉じた輪として読む */\n'
      'window.GENPEI_PROVINCE_SHAPES=' + json.dumps({'w': W, 'h': H, 'p': out}, separators=(',', ':')) + ';\n')
open(R + '/assets/genpei/js/province-shapes.js', 'w', encoding='utf8', newline='\n').write(js)
print(len(js) // 1024, 'KB', '最小', min((sum(len(a) for a in v), k) for k, v in out.items()))
if len(sys.argv) > 1:
    im = np.asarray(Image.open(R + '/assets/sengoku/gpt/sengoku-japan-map-user-v1.webp').convert('RGB')).copy(); r = np.random.RandomState(3)
    ov = im.copy()
    for i, p in enumerate(provs):
        for a in out[p]: cv2.fillPoly(ov, [np.array(a).reshape(-1, 2).round().astype(np.int32)], tuple(int(v) for v in r.randint(60, 255, 3)))
    im = cv2.addWeighted(im, .5, ov, .5, 0)
    for p in provs:
        for a in out[p]: cv2.polylines(im, [np.array(a).reshape(-1, 2).round().astype(np.int32)], True, (255, 255, 255), 1, cv2.LINE_AA)
        for x, y in pts[p]: cv2.circle(im, (int(x), int(y)), 1, (0, 0, 0), -1)
    Image.fromarray(im).save(sys.argv[1])
