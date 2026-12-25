#!/usr/bin/env python3
"""影修羅伝 v3 スプライトの焼き出し（既存の GPT Image 2 原画だけを材料に使う）

原画（source/ のアトラスと actors/v2/ の一枚絵）を、クロマキー → 部位分割 → 骨格リグ／
メッシュ変形 で動かし、アニメーションのコマを assets/kage-shura-gpt/v3/ に WebP で書き出す。

  pip install numpy scipy opencv-python-headless
  python3 scripts/bake_kage_shura_v3.py [出力先]
"""
import json, os, sys
import cv2, numpy as np
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'kage-shura-gpt')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'v3')
os.makedirs(OUT, exist_ok=True)
META = {}

# ---------- 基本 ----------
def premul(im):
    f = im.astype(np.float32) / 255; f[..., :3] *= f[..., 3:]; return f
def unpremul(f):
    f = f.clip(0, 1); a = np.maximum(f[..., 3:], 1e-4)
    return np.dstack([(f[..., :3] / a).clip(0, 1), f[..., 3]])
def save(name, f, q=88):
    im = (unpremul(f) * 255 + .5).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, name + '.webp'), im, [cv2.IMWRITE_WEBP_QUALITY, q])
def over(dst, src): return src + dst * (1 - src[..., 3:])
def resize(f, s):
    return cv2.resize(f, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC).clip(0, 1)
def trim(f, pad=2):
    ys, xs = np.where(f[..., 3] > .03)
    return f[max(0, ys.min() - pad):ys.max() + pad + 1, max(0, xs.min() - pad):xs.max() + pad + 1]

def key(path):
    """緑背景を抜き、縁の緑かぶりを取る（竹など“暗い緑”は残る）"""
    im = cv2.imread(path).astype(np.float32); b, g, r = im[..., 0], im[..., 1], im[..., 2]
    a = 1 - np.clip((g - np.maximum(r, b) - 40) / 110, 0, 1)
    aa = np.maximum(a, .05)[..., None]
    bg = np.median(im[:20, :20].reshape(-1, 3), axis=0)
    un = (im - (1 - aa) * bg) / aa
    un[..., 1] = np.minimum(un[..., 1], np.maximum(un[..., 0], un[..., 2]))
    out = np.where((a < 1)[..., None], un, im).clip(0, 255)
    return np.dstack([out, a * 255]).astype(np.uint8)
def atlas(name, dil):
    im = key(os.path.join(ROOT, 'source', f'kage-shura-{name}-atlas-source.webp'))
    m = im[..., 3] > 60
    lab, _ = nd.label(nd.binary_dilation(m, iterations=dil)); res = []
    for i, s in enumerate(nd.find_objects(lab)):
        k = (lab == i + 1) & m
        if k.sum() < 1500: continue
        c = im.copy(); c[lab != i + 1] = 0
        ys, xs = np.where(k); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        res.append(((y0 + y1) / 2 > 443, (x0 + x1) / 2, premul(c[y0:y1, x0:x1])))
    return [r[2] for r in sorted(res, key=lambda t: t[:2])]

# ---------- 変形 ----------
def poly(shape, pts, feather=1.2):
    m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 255)
    return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), feather)[..., None]
def ink(f, r=2.2, keep=.12):
    """切り口に原画と同じ墨の輪郭を入れる"""
    d = cv2.distanceTransform(((f[..., 3] > .5) * 255).astype(np.uint8), cv2.DIST_L2, 5)
    k = keep + (1 - keep) * ss(r * .5, r * 1.5, d); return np.dstack([f[..., :3] * k[..., None], f[..., 3]]).astype(np.float32)
def biggest(f):
    lab, n = nd.label(f[..., 3] > .3)
    if n < 2: return f
    k = 1 + int(np.argmax(nd.sum(f[..., 3], lab, range(1, n + 1))))
    return f * nd.binary_dilation(lab == k, iterations=2)[..., None].astype(np.float32)
def affine(f, size, piv, deg, dst, s=1.0):
    """piv を中心に deg（時計回り＋）回し、piv が dst に来るように置く"""
    t = np.deg2rad(deg); c, n = np.cos(t) * s, np.sin(t) * s
    M = np.array([[c, -n, dst[0] - c * piv[0] + n * piv[1]], [n, c, dst[1] - n * piv[0] - c * piv[1]]], np.float32)
    return cv2.warpAffine(f, M, size, flags=cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0)).clip(0, 1)
def field(f, fn, it=10):
    """前方変位 fn(x,y)->(dx,dy) を不動点反復で逆写像にして適用"""
    h, w = f.shape[:2]; Y, X = np.mgrid[0:h, 0:w].astype(np.float32); sx, sy = X.copy(), Y.copy()
    for _ in range(it):
        dx, dy = fn(sx, sy); sx, sy = (X - dx).astype(np.float32), (Y - dy).astype(np.float32)
    return cv2.remap(f, sx, sy, cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0)).clip(0, 1)
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def pad(f, l, t, r, b): return cv2.copyMakeBorder(f, t, b, l, r, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))

def sheet(name, frames, scale, foot, body_h, anims, q=88):
    """foot: 足元の基準点(px) / body_h: 体の高さ(px)。ゲーム側はこの2つで大きさと位置を決める"""
    fr = [resize(f, scale) for f in frames]; h, w = fr[0].shape[:2]
    al = np.max([f[..., 3] for f in fr], axis=0); ys, xs = np.where(al > .03)
    x0, x1, y0, y1 = max(0, xs.min() - 2), min(w, xs.max() + 3), max(0, ys.min() - 2), min(h, ys.max() + 3)
    fr = [f[y0:y1, x0:x1] for f in fr]; h, w = fr[0].shape[:2]
    cols = max(1, min(len(fr), 4000 // w)); rows = -(-len(fr) // cols)
    S = np.zeros((rows * h, cols * w, 4), np.float32)
    for i, f in enumerate(fr): S[i // cols * h:i // cols * h + h, i % cols * w:i % cols * w + w] = f
    save(name, S, q)
    META[name] = dict(w=w, h=h, cols=cols, fx=round(foot[0] * scale - x0, 1), fy=round(foot[1] * scale - y0, 1),
                      bh=round(body_h * scale, 1), anims=anims)

# ---------- 主人公 ----------
def hero(A):
    W, H = 540, 400; OX, OY = 90, 50
    size = (W, H); T = 2 * np.pi
    at = lambda x, y: (x + OX, y + OY)
    # 走り姿を「胴」と「太もも」「すね」に分け、同じ脚を両脚に使う
    run = A[1]; sh = run.shape
    leg = run * poly(sh, [(172, 150), (205, 143), (225, 148), (252, 168), (254, 190), (240, 205), (218, 226), (185, 228), (150, 240), (138, 258), (124, 250), (132, 205), (158, 202), (172, 196), (160, 176)])
    thigh = leg * poly(sh, [(150, 135), (256, 135), (256, 184), (226, 194), (172, 194), (150, 180)], .8)
    shin = leg * poly(sh, [(120, 182), (260, 178), (260, 262), (120, 262)], .8)
    thigh, shin = ink(biggest(thigh)), ink(biggest(shin))
    HIP, KNEE, ANK = (178, 166), (226, 184), (150, 220)
    ta, sa = np.degrees(np.arctan2(KNEE[1] - HIP[1], KNEE[0] - HIP[0])), np.degrees(np.arctan2(ANK[1] - KNEE[1], ANK[0] - KNEE[0]))
    keep = poly(sh, [(0, 0), (290, 0), (290, 152), (214, 151), (222, 172), (211, 168), (208, 188), (197, 178), (188, 199), (178, 184), (165, 202), (154, 187), (140, 201), (130, 188), (112, 199), (104, 184), (88, 193), (80, 181), (60, 192), (0, 194)], .8)
    torso = ink(run * keep)
    def flutter(ph, amp=1.0):
        def fn(x, y):
            w1 = ss(205, 40, x) * ss(70, 55, y) * (y < 75)            # 鉢巻
            w2 = ss(125, 20, x) * ss(128, 145, y)                      # 裾
            k = amp * (w1 * 9 * np.sin(ph + x * .035) + w2 * 7 * np.sin(ph + 1.7 + x * .04))
            return 0 * x, k
        return fn
    def draw_leg(cv, th, sn, hip, dark=1.0):
        t = np.deg2rad(th - ta); v = np.array(KNEE, float) - HIP
        kn = (hip[0] + np.cos(t) * v[0] - np.sin(t) * v[1], hip[1] + np.sin(t) * v[0] + np.cos(t) * v[1])
        for img, piv, d, dst in ((shin, KNEE, sn - sa, kn), (thigh, HIP, th - ta, hip)):
            l = affine(img, size, piv, d, dst); l = np.dstack([l[..., :3] * dark, l[..., 3]]); cv = over(cv, l)
        return cv
    def pose(front, back, bob=0, lean=0, ph=0, amp=1.0):
        cv = np.zeros((H, W, 4), np.float32); hip = at(172, 172 + bob)
        cv = draw_leg(cv, *back, (hip[0] - 8, hip[1] - 2), .62)
        tl = affine(field(torso, flutter(ph, amp)), size, (165, 165), lean, at(165, 165 + bob))
        cv = draw_leg(cv, *front, hip)
        return over(cv, tl)
    keys = np.array([[50, 78], [72, 97], [96, 118], [116, 146], [112, 176], [82, 180], [46, 150], [34, 104]], float)
    runs = [pose(keys[i], keys[(i + 4) % 8], bob=[4, 7, 1, -5][i % 4], lean=[1, 2, 0, -1][i % 4], ph=i * T / 8) for i in range(8)]
    FOOT = at(172, 308)
    # 待機：呼吸と鉢巻・裾のなびき
    idl = A[0]; k = 268 / idl.shape[0] * 1.10; idl = resize(idl, k); ih, iw = idl.shape[:2]
    base = np.zeros((H, W, 4), np.float32); ix, iy = int(FOOT[0] - iw * .60), int(FOOT[1] - ih); base[iy:iy + ih, ix:ix + iw] = idl
    def idle(ph):
        def fn(x, y):
            v = (y - iy) / ih; u = (x - ix) / iw
            br = np.sin(ph) * 1.8 * ss(.95, .35, v)
            sc = ss(.55, 0, u) * ss(.40, .30, v) * 6 * np.sin(ph + x * .05)
            hem = ss(.6, .82, v) * ss(.88, .84, v) * 3 * np.sin(ph + .8 + y * .05) + ss(.4, 0, u) * ss(.4, .5, v) * ss(.75, .7, v) * 3 * np.sin(ph + 2)
            return hem, br + sc
        return field(base, fn)
    idles = [idle(i * T / 8) for i in range(8)]
    # 斬撃：腕＋刀を肩で回す。三段（横薙ぎ／斬り上げ／兜割り）
    atk = A[3][:, :320].copy(); atk[:235, 275:] = 0; ash = atk.shape          # 斬撃の光は外し、前足は残す
    arm = atk * poly(ash, [(196, 108), (222, 106), (256, 132), (275, 142), (275, 172), (246, 164), (216, 152), (198, 138), (192, 122)], 1.2)
    body = atk * (1 - poly(ash, [(206, 122), (228, 104), (275, 128), (275, 176), (236, 164), (214, 152), (205, 140)], 1.2))
    sw = np.zeros((420, 420, 4), np.float32)       # 刀身
    def blade(deg):
        S = 4; L = np.zeros((420 * S // 2, 420 * S // 2, 4), np.float32); c = 210 * S // 2
        def P(pts): return [np.array([[c + x * S // 2, c + y * S // 2] for x, y in pts], np.int32)]
        cv2.fillPoly(L, P([(0, -4), (70, -7), (112, -13), (124, -19), (116, -7), (72, 1), (0, 4)]), (.10, .08, .08, 1), cv2.LINE_AA)
        cv2.fillPoly(L, P([(0, -3), (70, -5), (112, -12), (120, -16), (112, -8), (70, 0), (0, 3)]), (.80, .74, .70, 1), cv2.LINE_AA)
        cv2.fillPoly(L, P([(0, 0), (70, -3), (112, -10), (120, -16), (112, -8), (70, 0), (0, 3)]), (1, 1, .98, 1), cv2.LINE_AA)
        return affine(cv2.resize(L, (420, 420), interpolation=cv2.INTER_AREA), (420, 420), (210, 210), deg, (210, 210))
    AX = int(FOOT[0] - 155 * .87); s = .87; AY = int(FOOT[1] - ash[0] * s)
    def attack(armdeg, blad, lean=0, shift=0, crouch=0, ph=0):
        cv = np.zeros((H, W, 4), np.float32); piv = (196, 122)
        def b(img, extra=0, pv=None):
            pv = pv or (150, ash[0]); m = affine(img, size, pv, lean + extra, (AX + pv[0] * s + shift, AY + pv[1] * s), s); return m
        fl = lambda x, y: (0 * x, ss(150, 20, x) * ss(125, 105, y) * 7 * np.sin(ph + x * .04) + ss(110, 0, x) * ss(135, 160, y) * ss(260, 230, y) * 5 * np.sin(ph + 1 + x * .05))
        bd = b(field(body, fl))
        t = np.deg2rad(lean); q = np.array([(piv[0] - 150) * s, (piv[1] - ash[0]) * s])
        sp = (AX + 150 * s + shift + np.cos(t) * q[0] - np.sin(t) * q[1], AY + ash[0] * s + np.sin(t) * q[0] + np.cos(t) * q[1])
        a = np.deg2rad(armdeg); hv = np.array([(268 - piv[0]) * s, (157 - piv[1]) * s])
        hd = (sp[0] + np.cos(a) * hv[0] - np.sin(a) * hv[1], sp[1] + np.sin(a) * hv[0] + np.cos(a) * hv[1])
        cv = over(cv, bd)
        cv = over(cv, affine(blade(0), size, (210, 210), blad, hd, .95))
        return over(cv, affine(arm, size, piv, armdeg, sp, s))
    atks = [attack(-75, -120, -5, -6, ph=0), attack(-8, 12, 5, 6, ph=1), attack(22, 48, 7, 9, ph=2),
            attack(38, 95, 6, 0, ph=3), attack(-20, -18, 0, 8, ph=4), attack(-62, -70, -5, 9, ph=5),
            attack(-92, -165, -9, -8, ph=1), attack(-12, 6, 9, 12, ph=2.5), attack(38, 66, 13, 16, ph=4)]
    jump = [pose((36, 150), (112, 158), -4, -4, 0), pose((30, 146), (108, 152), -4, -4, 2), pose((42, 100), (104, 150), 0, 2, 1, 1.5), pose((46, 96), (100, 144), 0, 2, 3, 1.5)]
    tuck = [pose((20, 158), (44, 170), -6, 14, 1)]
    dash = [pose((24, 60), (142, 158), 12, 14, 0, 1.4), pose((26, 64), (140, 154), 12, 14, 2.5, 1.4)]
    hurt = [pose((58, 70), (92, 104), 2, -30, 1, 1.5)]
    cast = [attack(-88, -92, -3, 0, ph=0), attack(-90, -90, -3, 0, ph=2)]
    fr = idles + runs + atks + jump + tuck + dash + hurt + cast
    an = {}; i = 0
    for n, l in (('idle', idles), ('run', runs), ('atk', atks), ('jump', jump), ('tuck', tuck), ('dash', dash), ('hurt', hurt), ('cast', cast)):
        an[n] = [i, len(l)]; i += len(l)
    sheet('hero', fr, 1.0, FOOT, 258, an, 90)

# ---------- 二足の敵：左右の脚を別々に振る ----------
def biped(name, f, crotch, ramp, flip, target, swing=17, n=8, cloth=0, reach=None, still=None):
    f = pad(f, *[int(f.shape[0] * .10)] * 4); p = int((f.shape[0]) * .10 / 1.2)
    cx, cy = crotch[0] + p, crotch[1] + p; h, w = f.shape[:2]
    ys, _ = np.where(f[..., 3] > .1); foot = ys.max(); top = ys.min(); X = np.arange(w)[None, :, None]
    st = f * poly(f.shape, [(x + p, y + p) for x, y in still]) if still else 0 * f
    f = f - st
    L = f * ss(cx + 3, cx - 3, X).astype(np.float32); R = f - L; R = R.clip(0, 1)
    def side(img, deg, ph):
        t = np.deg2rad(deg)
        def fn(x, y):
            k = ss(cy - ramp * .5, cy + ramp, y)
            if reach: k = k * ss(reach[1], reach[0], (x - cx) * reach[2])   # 刀は脚と一緒に振らない
            a = t * k; rx, ry = x - cx, y - cy
            return (np.cos(a) * rx - np.sin(a) * ry - rx) + cloth * ss(.2, .8, np.abs(x - cx) / (w / 2)) * np.sin(ph + y * .02) * (1 - k), (np.sin(a) * rx + np.cos(a) * ry - ry)
        return field(img, fn, 14)
    def frame(a, b, ph, bob=0, lean=0):
        o = (side(R, b, ph) + side(L, a, ph)).clip(0, 1); o = over(o, st)
        return affine(o, (w, h), (cx, foot), lean, (cx, foot + bob)) if (bob or lean) else o
    fr = []
    for i in range(n):
        c = (1 - np.cos(2 * np.pi * i / n)) / 2                       # 0=原画の大股 → 1=脚を寄せる
        fr.append(frame(-swing * c, swing * c, i * 2 * np.pi / n, bob=-abs(np.sin(2 * np.pi * i / n)) * (foot - top) * .012))
    d = 1 if flip else -1                                              # flip前の絵で見た「後ろ」
    fr += [frame(-3, 3, 1, lean=8 * d), frame(3, -3, 3, lean=-10 * d)]
    if flip: fr = [x[:, ::-1] for x in fr]; cx = w - 1 - cx
    sheet(name, fr, target / (foot - top), (cx, foot), foot - top, dict(walk=[0, n], wind=[n, 1], strike=[n + 1, 1]))

def simple(name, f, fn, n, flip, target, foot=None, q=88):
    pd = int(max(f.shape) * .08); f = pad(f, pd, pd, pd, pd); h, w = f.shape[:2]
    Y = np.where(f[..., 3] > .1)[0]; bot, top = Y.max(), Y.min(); xs = np.where(f[..., 3] > .1)[1]; cx = np.median(xs)
    fr = [field(f, (lambda ph: lambda x, y: fn((x - pd) / (w - 2 * pd), (y - pd) / (h - 2 * pd), ph, bot - top))(i * 2 * np.pi / n)) if n > 1 else f for i in range(n)]
    if flip: fr = [x[:, ::-1] for x in fr]; cx = w - 1 - cx
    sheet(name, fr, target / (bot - top), (cx, bot), bot - top, dict(walk=[0, n]), q)

def v2(n):
    f = premul(cv2.imread(os.path.join(ROOT, 'actors', 'v2', n + '.webp'), cv2.IMREAD_UNCHANGED))
    ys, xs = np.where(f[..., 3] > .1); return f[ys.min():ys.max() + 1, xs.min():xs.max() + 1], (xs.min(), ys.min())
def half(t, k=.5): return resize(t[0], k), (t[1][0] * k, t[1][1] * k)

def enemies(A):
    biped('bandit', A[4], (182, 232), 70, False, 270, 15, cloth=3, still=[(292, 140), (440, 140), (440, 300), (330, 262), (299, 212)])
    f, o = half(v2('ashigaru')); biped('ashigaru', f, (405 - o[0], 350 - o[1]), 110, True, 270, 16)
    f, o = half(v2('kusarigama')); biped('kusarigama', f, (400 - o[0], 285 - o[1]), 100, True, 270, 15, cloth=4)
    f, o = half(v2('samurai-revenant')); biped('revenant', f, (412 - o[0], 405 - o[1]), 60, True, 340, 9, cloth=4, reach=(62, 100, -1))
    S = np.sin
    simple('fox', half(v2('fox-archer'))[0], lambda u, v, p, h: (h * .010 * S(p + v * 5) * ss(.45, 1, np.abs(u - .5) * 2), h * .008 * S(p) * ss(.9, .3, v)), 6, True, 270)
    simple('kappa', half(v2('kappa'))[0], lambda u, v, p, h: (h * .014 * S(p) * ss(1, .2, v), h * .022 * S(p + .6) * ss(1, .2, v)), 6, True, 210)
    simple('tengu', half(v2('tengu'))[0], lambda u, v, p, h: (0 * u, h * .15 * S(p) * (ss(.56, 1, u) + ss(.38, 0, u)) * ss(.62, .4, v) - h * .02 * S(p)), 8, True, 270)
    simple('yurei', half(v2('yurei'))[0], lambda u, v, p, h: (h * .035 * S(p - v * 5) * ss(.35, 1, v), h * .03 * S(p - u * 5) * ss(.3, 1, u)), 8, True, 260)
    simple('lantern', A[5], lambda u, v, p, h: (h * .035 * S(p - v * 4) * ss(.5, 1, v) + h * .02 * S(p + v * 9) * ss(.5, 1, np.abs(u - .5) * 2), h * .02 * S(p + u * 6) * ss(.5, 1, np.abs(u - .5) * 2)), 8, False, 200)
    simple('tsuchigumo', half(v2('tsuchigumo'))[0], lambda u, v, p, h: (h * .028 * S(p + u * 14) * ss(.5, 1, v), h * .04 * np.maximum(0, S(p + u * 14 + 1.6)) * -ss(.55, .95, v)), 6, True, 520, q=84)
    # 大物は一枚絵のまま（ゲーム側で帯ごとに揺らす）
    for n, o, fl, hh in (('nio-warlord', 'warlord', True, 440), ('nio-guardian', 'nio', True, 640), ('gundari-myoo', 'gundari', True, 640),
                         ('ashura', 'ashura', False, 640), ('shuten-doji', 'shuten', True, 640), ('fudo-king', 'fudo', False, 900)):
        simple(o, half(v2(n), .7)[0], None, 1, fl, hh, q=86)
    simple('goraoh', A[6], None, 1, False, 448, q=90)

def props():
    E = atlas('effects', 6); P = atlas('props', 6)
    for n, i in dict(torii=0, fireball=1, crescent=2, mandala=3, gale=4, drum=5, heart=6, kiorb=7).items(): save('fx-' + n, trim(E[i]), 88)
    for n, i in dict(rock=0, bamboo=1, branch=2, spring=3, plank=4, scroll=5, omamori=6, orb=7).items(): save('prop-' + n, trim(P[i]), 88)

# ---------- 背景 ----------
def screens():
    scr = os.path.join(ROOT, 'stages', 'screens')
    # 連続スクロール時に月が二つ並ばないよう、半分の絵から月を消す
    for i in (2, 4, 6, 8, 9):
        im = cv2.imread(os.path.join(scr, f'stage-1-screen-{i:02d}.webp')); g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
        top = g[:260].copy(); lab, n = nd.label(top > 200); sz = nd.sum(top > 200, lab, range(1, n + 1)); k = int(np.argmax(sz)) + 1
        cy, cx = nd.center_of_mass(lab == k); r = np.sqrt(sz[k - 1] / np.pi)
        h, w = g.shape; Y, X = np.mgrid[0:h, 0:w]; d = np.hypot(X - cx, Y - cy); f = im.astype(np.float32)
        ring = (d > r * 3.0) & (d < r * 4.2) & (im[..., 0] > im[..., 1] * 1.25) & (Y < cy + r * 2.4)
        # 周囲の空の色を縦方向の勾配で当てはめ、なめらかに置き換える
        out = f.copy(); wgt = ss(r * 3.6, r * 1.7, d); rng = np.random.default_rng(i)
        for c in range(3):
            co = np.polyfit(Y[ring], f[..., c][ring], 1); sky = np.polyval(co, Y) + cv2.GaussianBlur(rng.normal(0, 1, (h, w)), (0, 0), 1) * 3
            out[..., c] = f[..., c] * (1 - wgt) + sky * wgt
        leaf = ((im[..., 1].astype(int) > im[..., 0].astype(int) - 4) & (d > r * 1.35))[..., None]; leaf = cv2.GaussianBlur(leaf.astype(np.float32), (0, 0), .8)[..., None]
        out = out * (1 - leaf) + f * leaf
        cv2.imwrite(os.path.join(OUT, f'bg1-{i:02d}.webp'), out.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    # 地面テクスチャ（左右がつながる帯）
    for name, src, y0 in (('ground1', 'stage-1-screen-10', 560), ('ground2', 'stage-2-screen-10', 560)):
        im = cv2.imread(os.path.join(scr, src + '.webp')).astype(np.float32)[y0:]; ov = 200; w = im.shape[1]
        im *= (im.mean() / cv2.GaussianBlur(im, (0, 0), 90).mean(axis=2, keepdims=True)) ** .7
        t = np.linspace(0, 1, ov)[None, :, None]; o = im[:, :w - ov].copy(); o[:, :ov] = o[:, :ov] * t + im[:, w - ov:] * (1 - t)
        cv2.imwrite(os.path.join(OUT, name + '.webp'), o.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])

A = atlas('actors', 1)
only = os.environ.get('ONLY', 'hero,enemies,props,screens').split(',')
if 'hero' in only: hero(A)
if 'enemies' in only: enemies(A)
if 'props' in only: props()
if 'screens' in only: screens()
mp = os.path.join(OUT, 'sprites.json')
if os.path.exists(mp): META = {**json.load(open(mp)), **META}
json.dump(META, open(mp, 'w'), indent=1)
