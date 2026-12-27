"""街区王の絵を焼く（Blender 5 / Cycles。GPU不要・4コアで全部あわせて約30分）
  uv venv -p 3.13 bl && uv pip install -p bl/bin/python bpy numpy pillow
  bl/bin/python scripts/estate-media/bake.py board|sprites|pack <作業フォルダ> [day|night] [--quick] [--only=名前の頭,…]
"""
import sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, lib, models
from lib import Mesh, mat
cmd, out = sys.argv[1], os.path.abspath(sys.argv[2]); args = sys.argv[3:]
times = [t for t in ('day', 'night') if t in args] or ['day', 'night']; quick = '--quick' in args
os.makedirs(out, exist_ok=True)
SPX = 400     # 立ちもの: 1マス＝400画素
def spx_of(name): return 850 if name[:3] in ('tok', 'die', 'rol') else SPX     # 駒とサイコロは大きく映る
def spr_list():
    L = []
    for u, f in (('res', models.residence), ('com', models.commerce), ('off', models.office)):
        for lv in (1, 2, 3): L.append((f'{u}{lv}', lambda f=f, lv=lv: f(lv), .72, 1.5))
    for k, f in models.LANDMARKS.items(): L.append(('lm_'+k, f, 1.05, 1.75))
    for i in range(4): L.append((f'tok{i}', lambda i=i: models.token(i), .95, .72))
    import props
    for k, (f, w, h) in props.SPRITES.items(): L.append((k, f, w, h))
    return L
def sprite(name, f, w, h, night, path, spx, samples):
    lib.reset(night); random.seed(name); lib.tree_protos(); f()
    g = Mesh('g'); g.quad([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], mat('catch', (.45, .45, .45), .9)); o = g.done(); o.is_shadow_catcher = True
    W, H = round(w*spx), round(h*spx); foot = .30*min(w, .6 if name[:3] == 'tok' else w)+.06            # 足元より下の余白
    lib.camera((0, 0, 0), w, W, H, target_dy=h/2-foot)
    lib.render(path, samples, True)
    return W/2, H-foot*spx
if cmd == 'sprites':
    only = [a[7:] for a in args if a.startswith('--only=')]
    meta = {}
    for n in times:
        for name, f, w, h in spr_list():
            if only and not any(name.startswith(x) for x in only[0].split(',')): continue
            ax, ay = sprite(name, f, w, h, n == 'night', f'{out}/{n}-{name}.png', spx := 200 if quick else spx_of(name), 24 if quick else 96 if spx == SPX else 56)
            meta[name] = [ax, ay, spx]
    p = f'{out}/anchors.json'; old = json.load(open(p)) if os.path.exists(p) else {}
    old.update(meta); json.dump(old, open(p, 'w'))
if cmd == 'board':
    import board
    for n in times:
        lib.reset(n == 'night'); random.seed(23); lib.tree_protos(); board.build(); s = .3 if quick else 1
        lib.camera((0, 0, 0), 16, round(4000*s), round(2750*s), target_dy=.16)
        crop = [a for a in args if a.startswith('--crop=')]       # 例 --crop=.4,.4,.2（左・下・大きさの割合）原寸の一部だけ
        r = bpy.context.scene.render
        if crop:
            x, y, w = map(float, crop[0][7:].split(',')); r.use_border = r.use_crop_to_border = True
            r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x, x+w, y, y+w
        lib.render(f'{out}/board-{n}{"-crop" if crop else ""}.png', 24 if quick else 110)

if cmd == 'pack':       # 焼いた絵 → assets/block-baron/art/（アトラス2枚・座標表・盤3枚）
    import numpy as np
    from PIL import Image, ImageEnhance
    art = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/block-baron/art')); os.makedirs(art, exist_ok=True)
    A = json.load(open(f'{out}/anchors.json')); L = []
    lift = lambda im: im.point([min(255, round(255*(min(1, v/255*1.16))**.93)) for v in range(256)]*3+([*range(256)] if im.mode == 'RGBA' else []))     # 昼だけ少し明るく
    for name, a in sorted(A.items()):
        im = [Image.open(f'{out}/{n}-{name}.png').convert('RGBA') for n in ('day', 'night')]; im[0] = lift(im[0]); spx = a[2]
        for q in (0, 1):       # 影だけの画素: ごく薄い膜を取り、画像の端では消す（端で切れると黒い四角に見える）
            a_ = np.asarray(im[q]).copy(); z = a_[..., 3].astype(float); w_ = z.shape[1]; e_ = np.clip(np.minimum(np.arange(w_), np.arange(w_)[::-1])/(w_*.16), 0, 1)
            sh = np.clip(z-10, 0, None)*255/245*(e_*e_*(3-2*e_))[None, :]; mx = a_[..., :3].max(-1); a_[..., 3] = np.where((z < 225) & (mx < 60), sh, z).round(); im[q] = Image.fromarray(a_)
        al = np.maximum(*[np.asarray(i)[..., 3] for i in im]); ys, xs = np.where(al > 5); x0, y0, x1, y1 = xs.min(), ys.min(), xs.max()+1, ys.max()+1
        so = np.asarray(im[0])[..., 3] > 235; ys, xs = np.where(so); tight = [int(xs.min()-x0), int(ys.min()-y0), int(xs.max()+1-xs.min()), int(ys.max()+1-ys.min())]
        L.append([name, [i.crop((x0, y0, x1, y1)) for i in im], a[0]-x0, a[1]-y0, spx, tight])
    L.sort(key=lambda e: -e[1][0].height); W = 4096; x = y = rowh = 0; pos = {}
    for e in L:
        w, h = e[1][0].size
        if x+w+4 > W: x, y, rowh = 0, y+rowh+4, 0
        pos[e[0]] = (x+2, y+2); x += w+4; rowh = max(rowh, h)
    H = y+rowh+4; js = {'s': {}}
    assert H <= 4096, f'アトラスが大きすぎる {H}'
    for k, n in enumerate(('day', 'night')):
        at = Image.new('RGBA', (W, H))
        for e in L: at.paste(e[1][k], pos[e[0]])
        at.save(f'{art}/sprites-{n}.webp', quality=86, method=6, alpha_quality=90)
    for name, im, ax, ay, spx, tight in L: js['s'][name] = [*pos[name], *im[0].size, round(float(ax), 1), round(float(ay), 1), spx, tight]
    for n in ('day', 'night'):
        b = Image.open(f'{out}/board-{n}.png').convert('RGB'); b = lift(b) if n == 'day' else b; b = ImageEnhance.Color(b).enhance(1.10); b = ImageEnhance.Contrast(b).enhance(1.05)
        a = np.asarray(b).astype(float); h, w, _ = a.shape; m = max(4, int(w*.01)); edge = np.concatenate([a[:m].reshape(-1, 3), a[-m:].reshape(-1, 3), a[:, :m].reshape(-1, 3), a[:, -m:].reshape(-1, 3)]).mean(0)
        u, v = np.minimum(np.arange(w), np.arange(w)[::-1])/w, np.minimum(np.arange(h), np.arange(h)[::-1])/h      # 縁は一色へ溶かす
        f = lambda t: np.clip(t/.09, 0, 1)**2*(3-2*np.clip(t/.09, 0, 1)); k = (f(u)[None, :]*f(v)[:, None])[..., None]
        a = Image.fromarray((a*k+edge*(1-k)).round().astype('uint8')); js[n] = [int(round(c)) for c in edge]
        a.save(f'{art}/board-{n}.webp', quality=84, method=6)
        if n == 'day': a.resize((1600, 1100), Image.LANCZOS).save(f'{art}/board-small.webp', quality=78, method=6)
    json.dump(js, open(f'{art}/sprites.json', 'w'), separators=(',', ':'))
    print('atlas', W, H, {f: os.path.getsize(f'{art}/{f}')//1024 for f in sorted(os.listdir(art))})
