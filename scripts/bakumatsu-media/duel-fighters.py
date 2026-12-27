#!/usr/bin/env python3
"""assets/battle/duel-*.webp（4つの型が並んだ絵）を、型ごとに切り分けて並べ直す。

突きの刀が隣の枠まで伸びているので、枠で切ると隣の人の袖や刀が写り込む。つながった画素ごとに分け、
どの型も「足もとの中心」が枠の同じ位置（横まん中・下から8px）に来るようにそろえる。
  python3 scripts/bakumatsu-media/duel-fighters.py   → assets/bakumatsu/duel/{me,foe}.webp（1型 1010x700・横4つ）
並び：構え／斬る／突く／受け流す"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CW, CH = 1010, 700
FEET = {'player': [255, 815, 1345, 1925], 'enemy': [306, 845, 1509, 1980]}   # 元の絵での、両足の中心
for src, out in (('player', 'me'), ('enemy', 'foe')):
    a = np.asarray(Image.open(os.path.join(ROOT, f'assets/battle/duel-{src}.webp')).convert('RGBA')); lab, _ = nd.label(a[..., 3] > 40)
    size = np.bincount(lab.ravel()); size[0] = 0; big = np.argsort(size)[-4:]; big = sorted(big, key=lambda k: np.where(lab == k)[1].mean())
    near = nd.distance_transform_edt(~np.isin(lab, big), return_distances=False, return_indices=True); owner = lab[near[0], near[1]]   # 縁の半透明は、近い方の人に付ける
    sheet = np.zeros((CH, CW * 4, 4), np.uint8)
    for i, k in enumerate(big):
        ys, xs = np.where((owner == k) & (a[..., 3] > 0)); foot = np.where(lab == k)[0].max(); X = xs - FEET[src][i] + CW // 2; Y = ys - foot + CH - 8
        ok = (X >= 0) & (X < CW) & (Y >= 0) & (Y < CH); sheet[Y[ok], X[ok] + CW * i] = a[ys[ok], xs[ok]]
    p = os.path.join(ROOT, f'assets/bakumatsu/duel/{out}.webp'); Image.fromarray(sheet).save(p, quality=90, method=6); print(out, os.path.getsize(p) // 1024, 'KB', [int(size[k]) for k in big])
