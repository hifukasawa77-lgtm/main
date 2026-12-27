#!/usr/bin/env python3
"""源平争乱記の効果音。録音素材は使わず、すべて数式の合成で作る。
楽器の作り方（太鼓・法螺貝・刃・蹄・鬨の声・残響）と絵巻の曲（cue）は scripts/bakumatsu-media/audio.py を共用し、ここには源平の合戦に要る音だけを書く。
使い方:  python3 scripts/genpei-media/audio.py <作業フォルダ/au> sfx                      … 1本につないだ sfx.wav と番地表 sfx.json
         python3 scripts/bakumatsu-media/audio.py <作業フォルダ/au> cue-war など             … 絵巻の曲
         python3 scripts/genpei-media/audio.py <作業フォルダ/au> pack                     … m4a にして assets/genpei/audio/ へ"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = open(os.path.join(HERE, '../bakumatsu-media/audio.py'), encoding='utf8').read()
exec(compile(SRC.split('\nif WHAT ==')[0], 'bakumatsu-media/audio.py', 'exec'))  # 部品だけを借りる（書き出しの所は通さない）
OUT = os.path.join(HERE, '../../assets/genpei/audio')
rng = np.random.default_rng(1180)
sw = lambda f, d: np.sin(TAU * np.cumsum(np.interp(T(d), np.linspace(0, d, len(f)), f)) / SR)

def twang(f=150, d=.5):  # 弓弦。はじけた糸が震えて、弓の木が鳴る
    t = T(d); return one(ks(int(69 + 12 * np.log2(f / 440)), d, .985, 3600, .1) * .9 + one(bp(ns(d), 1200, 5200) * np.exp(-t * 95)) * .8 + np.sin(TAU * f * .5 * t) * np.exp(-t * 26) * .6)
def zip_(d=.4, hi=5200, lo=2100): t = T(d); return one(bp(ns(d), lo, hi) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5 * (.7 + .3 * np.sin(TAU * 47 * t)))
def tok(f=300, d=.16): return one(thud(f, d, 42, 1.4) + bp(ns(d), 700, 3200) * np.exp(-T(d) * 70) * .8)
def rattle(d=.5, n=26):  # 大鎧の札（さね）が鳴る
    return mix(d + .1, [(abs(rng.normal(.1, d * .3)) % d, metal(rng.uniform(1800, 5200), .07, 5, .8) * .6 + one(bp(ns(.07), 900, 3500) * np.exp(-T(.07) * 80)) * .6, rng.uniform(.1, .32), rng.uniform(-.5, .5)) for _ in range(n)])
def bell(f=92, d=6.):  # 梵鐘。うなりを伴って長く沈む
    t = T(d); P = ((1, 1, .55), (1.004, .7, .5), (2.02, .55, 1.), (2.98, .4, 1.5), (4.1, .3, 2.1), (5.4, .2, 3.), (6.9, .12, 4.4)); return one(sum(np.sin(TAU * f * k * t) * np.exp(-t * dc) * g for k, g, dc in P) + one(lp(ns(d), 900) * np.exp(-t * 50)) * .5)
def neigh(d=1.1):  # いななき
    t = T(d); f = np.interp(t, [0, .12, .35, .8, d], [620, 1250, 1120, 700, 420]) * (1 + .09 * np.sin(TAU * 13 * t)); ph = np.cumsum(f) / SR; x = 2 * (ph % 1) - 1 + ns(d) * .35
    return one(bp(x, 700, 3600) * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .4) * (.65 + .35 * np.sin(TAU * 13 * t + 1)))
def surf(d, lo=250, hi=5200, at=.4): t = T(d) / d; return one(bp(ns(d), lo, hi, 1) * np.where(t < at, (t / at) ** 2, (1 - (t - at) / (1 - at)) ** 1.6))
def flap(f=14, d=1.6, dens=1.): t = T(d); return one(bp(ns(d), 500, 3800) * np.maximum(0, np.sin(TAU * f * (1 + .1 * np.sin(5 * t)) * t)) ** 3 * np.sin(np.pi * t / d) * dens)

def sfx():
    X = {}
    # --- 矢
    d = 1.5; t = T(d); X['kabura'] = rev(mix(2.3, [(0, twang(140), .8, -.4), (.05, one(sw([1900, 2300, 2050, 1500, 1100], d) * (.55 + .45 * np.sin(TAU * 31 * t)) * .8 + sw([2850, 3440, 3080, 2250, 1650], d) * .35 + bp(ns(d), 1500, 5000) * .5) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .7, .75, .1), (1.5, tok(260), .7, .5)]), 1.8, .3)
    X['bowstring'] = rev(mix(.9, [(0, twang(165), 1, -.2), (.03, zip_(.45), .4, .2)]), .8, .15)
    X['draw'] = rev(mix(1.4, [(rng.uniform(0, 1.05), one(bp(ns(.05), 400, 1700) * np.exp(-T(.05) * 90)), .12 + .1 * k / 26, 0) for k in range(26)] + [(0, one(sw([90, 150, 230], 1.2) * (.5 + .5 * np.sin(TAU * 24 * T(1.2)))) * np.linspace(.1, 1, int(1.2 * SR)), .25, 0)]), .7, .1)
    X['arrows'] = rev(mix(2.6, [(rng.uniform(0, .5), twang(rng.uniform(130, 210), .3), rng.uniform(.15, .4), rng.uniform(-.9, .2)) for _ in range(16)] + [(rng.uniform(.15, 1.1), zip_(rng.uniform(.3, .6), rng.uniform(4200, 7000)), rng.uniform(.12, .34), rng.uniform(-.9, .9)) for _ in range(26)] + [(rng.uniform(.8, 1.9), tok(rng.uniform(190, 460)), rng.uniform(.14, .42), rng.uniform(-.6, .9)) for _ in range(20)]), 1.3, .18)
    X['arrow_hit'] = rev(mix(.7, [(0, zip_(.12, 7000, 3000), .4, -.3), (.09, tok(230, .2), 1, 0), (.1, one(np.sin(TAU * 88 * T(.4)) * np.sin(TAU * 31 * T(.4)) * np.exp(-T(.4) * 9)), .3, .1)]), .7, .14)
    X['arrow_pass'] = mix(.6, [(0, one(sw([3000, 2200, 1200], .42) * .12 + zip_(.42, 6800, 2400)), .9, .2)])
    X['fan_hit'] = rev(mix(1.6, [(0, zip_(.2, 7000, 3000), .5, -.4), (.18, one(hp(ns(.2), 1800) * np.exp(-T(.2) * 40)), .9, .1), (.2, tok(620, .12), .8, .1)] + [(.35 + k * .11, one(bp(ns(.12), 900, 4200) * np.exp(-T(.12) * 30)), .2 - .016 * k, .2 + .05 * k) for k in range(9)]), 1.4, .25)
    # --- 刀と組討ち
    X['sword_draw'] = rev(mix(.9, [(0, one(bp(ns(.34), 3200, 11000) * np.linspace(.1, 1, int(.34 * SR)) ** 2), .5, -.2), (.3, metal(2900, .55, 12, .9), .5, .1)]), .9, .2)
    X['swing'] = mix(.4, [(0, whoosh(.32, 350, 3400), .9, 0)])
    X['clash'] = rev(mix(1.4, [(0, blade(1380, .7, .7), 1, 0), (.2, blade(1720, .5, .4), .6, .3), (.05, rattle(.4, 14), .5, 0)]), 1., .18)
    X['parry'] = rev(mix(1.1, [(0, blade(2050, .8, .15), .7, .1), (0, one(bp(ns(.3), 2500, 9000) * np.linspace(1, 0, int(.3 * SR)) ** 1.5), .4, -.1)]), 1., .22)
    X['cut'] = rev(mix(1., [(0, whoosh(.2, 600, 5000), .6, -.2), (.12, one(bp(ns(.22), 500, 3800) * np.exp(-T(.22) * 26)), .9, 0), (.13, thud(78, .3, 16, .7), .9, 0), (.14, rattle(.4, 20), .8, 0)]), .8, .14)
    X['ougi'] = rev(mix(2.4, [(0, taiko(46, 2., .7), 1, 0), (0, whoosh(.5, 250, 7000), .8, 0), (.4, blade(980, 1.4, .9), 1, 0), (.42, taiko(40, 1.8, .9), 1, 0), (.44, metal(330, 1.9, 18, .96), .3, .2)]), 1.8, .3)
    X['grapple'] = rev(mix(1.5, [(0, thud(82, .4, 14, 1.2), 1, 0), (0, rattle(.9, 46), 1, 0), (.42, thud(64, .5, 10, 1.2), 1, .1), (.5, rattle(.5, 24), .8, .1), (.1, one(bp(ns(.7), 250, 1100) * np.exp(-T(.7) * 5)), .35, 0)]), .8, .12)
    X['fall'] = rev(mix(1.7, [(0, neigh(.7), .4, .3), (.35, thud(52, .7, 9, 1), 1, 0), (.36, rattle(.8, 40), .9, 0), (.55, thud(70, .4, 16, 1), .6, -.2)]), .9, .15)
    # --- 合戦の気配
    X['horagai'] = rev(mix(2.9, [(0, shell_horn(55, .8), .5, -.15), (.75, shell_horn(62, 1.9), .7, .1), (.77, shell_horn(61.8, 1.9), .4, -.3)]), 2.2, .4)
    X['taiko'] = rev(mix(2.5, [(a, taiko(f, 1.4, .6), g, p) for a, f, g, p in ((0, 52, 1, 0), (.42, 64, .5, .3), (.63, 64, .55, -.3), (.84, 52, .9, 0), (1.26, 52, 1, 0))]), 1.6, .24)
    X['taiko_one'] = rev(mix(1.6, [(0, taiko(50, 1.6, .55), 1, 0)]), 1.5, .22)
    X['yell'] = rev(mix(2.6, [(0, crowd(.62, 22, (2, 2)), .8, 0), (.72, crowd(1.35, 30, (2, 0)), 1, 0), (.7, taiko(58, 1.3), .5, 0)]), 1.5, .26)
    X['hoof'] = rev(hoofs(1.2, 4), .8, .1); X['stampede'] = rev(hoofs(2.6, 13, .5, 1.1), 1., .12); X['neigh'] = rev(mix(1.3, [(0, neigh(), .8, .1)]), 1.1, .2)
    X['step'] = rev(mix(1.6, [(k * .4 + rng.uniform(0, .05), thud(rng.uniform(80, 140), .16, 30, 1.3), rng.uniform(.12, .3), rng.uniform(-.8, .8)) for k in range(4) for _ in range(8)] + [(k * .4 + .08, rattle(.16, 5), .5, rng.uniform(-.5, .5)) for k in range(4)]), .8, .1)
    X['rout'] = rev(mix(2.1, [(0, crowd(1.2, 14, (0, 2)), .6, 0), (.2, hoofs(1.5, 4, .8, .2), .5, 0), (0, metal(210, 1.7, 14, .95), .35, 0), (.1, rattle(1.2, 40), .6, 0)]), 1.3, .22)
    X['collapse'] = rev(mix(2.6, [(0, thud(42, 1, 5, .8), 1, 0), (0, rumble(2.4, 170) * np.exp(-T(2.4) * 1.4), 1, 0)] + [(abs(rng.normal(.1, .5)), thud(rng.uniform(70, 260), .22, 24, 1.6), rng.uniform(.12, .4), rng.uniform(-.8, .8)) for _ in range(26)]), 1.4, .2)
    # --- 水と火と空
    w = T(.9); X['splash'] = rev(mix(1.2, [(0, one(bp(ns(.9), 500, 6500) * np.exp(-w * 5) * np.minimum(1, w / .04)), .8, 0), (0, thud(90, .3, 14, .9), .6, 0)]), .9, .15)
    X['oar'] = rev(mix(1.7, [(0, one(sw([210, 260, 190], .5) * (.5 + .5 * np.sin(TAU * 38 * T(.5)))) * np.sin(np.pi * T(.5) / .5), .22, -.3), (.35, surf(.8, 400, 4200, .2), .6, .1), (.9, one(sw([190, 240, 170], .45) * (.5 + .5 * np.sin(TAU * 34 * T(.45)))) * np.sin(np.pi * T(.45) / .45), .18, .3), (1.05, surf(.6, 400, 3600, .2), .45, -.2)]), .9, .14)
    X['wave'] = rev(mix(3.6, [(0, surf(3.2, 120, 3600, .45), .8, -.4), (.5, surf(2.8, 200, 6500, .5), .6, .5), (0, rumble(3.2, 120) * np.sin(np.pi * T(3.2) / 3.2), .5, 0)]), 1.4, .15)
    X['tide'] = rev(mix(4., [(0, surf(3.6, 90, 1800, .6), .9, 0), (.3, surf(3.2, 300, 6800, .7), .6, .4), (1.6, taiko(44, 2.2, .4), .9, 0), (1.6, bell(130, 2.2), .3, 0)]), 2.2, .3)
    X['fire'] = rev(mix(3., [(0, one(lp(ns(2.9), 420)) * np.sin(np.pi * T(2.9) / 2.9), .6, 0)] + [(rng.uniform(0, 2.7), one(bp(ns(.03), 900, 7000) * np.exp(-T(.03) * 190)), rng.uniform(.1, .6), rng.uniform(-.8, .8)) for _ in range(70)]), .8, .12)
    t = T(2.8); X['thunder'] = rev(mix(3.2, [(0, one(bp(ns(.5), 300, 5000) * np.exp(-T(.5) * 14)), .5, .3), (.05, one(rumble(2.8, 130) * np.exp(-t * 1.5) * (1 + .6 * np.sin(TAU * 3.1 * t))), 1, -.2)]), 2., .3)
    X['birds'] = rev(mix(3., [(rng.uniform(0, .8), flap(rng.uniform(9, 17), rng.uniform(1.2, 2.1)), rng.uniform(.12, .4), rng.uniform(-.9, .9)) for _ in range(26)] + [(rng.uniform(.1, 1.8), one(bp(sw([rng.uniform(600, 900), rng.uniform(420, 600)], .2) ** 3, 400, 2600)) * np.sin(np.pi * T(.2) / .2), rng.uniform(.05, .16), rng.uniform(-.9, .9)) for _ in range(16)]), 1.4, .2)
    X['cart'] = rev(mix(2.6, [(k * .62 + rng.uniform(0, .06), one(sw([300, 420, 340], .4) * (.5 + .5 * np.sin(TAU * 52 * T(.4)))) * np.sin(np.pi * T(.4) / .4), .22, .2) for k in range(4)] + [(0, rumble(2.5, 160) * np.sin(np.pi * T(2.5) / 2.5), .6, 0)]), .9, .12)
    X['bell'] = rev(mix(6., [(0, bell(), 1, 0)]), 2.6, .2); X['heart'] = mix(1.9, [(a, thud(48, .3, 15, .1), g, 0) for a, g in ((0, 1), (.27, .6), (.95, 1), (1.22, .6))])
    # --- 画面の音
    X['ui_click'] = mix(.14, [(0, rim(.12), .6, 0)]); X['ui_ok'] = rev(mix(.9, [(0, ks(74, .8), .4, -.1), (.07, ks(81, .8), .4, .1)]), .9, .2); X['ui_open'] = rev(mix(1.2, [(j * .045, ks(m, .9), .3, -.4 + j * .2) for j, m in enumerate((62, 67, 69, 74, 79))]), 1.1, .24)
    X['win'] = rev(mix(3.8, [(a, taiko(f, 1.6, .5), g, 0) for a, f, g in ((0, 52, .8), (.3, 64, .5), (.6, 64, .5), (.9, 48, 1))] + [(a, shell_horn(m, d), .5, p) for a, m, d, p in ((0, 57, .8, -.2), (.85, 62, .8, .2), (1.6, 69, 1.8, 0))] + [(1.6, crowd(1.6, 24, (2, 0)), .5, 0)]), 2., .3)
    X['lose'] = rev(mix(4., [(0, taiko(46, 2.2, .3), 1, 0), (1.3, taiko(44, 2.2, .2), .7, 0), (0, bell(104, 3.6), .4, .1)] + [(a, shell_horn(m, d), .4, p) for a, m, d, p in ((.2, 57, 1.1, -.2), (1.25, 53, 1.1, .2), (2.2, 50, 1.6, 0))]), 2.4, .35)
    def loop(x, f=1.2): n = int(f * SR); r = np.linspace(0, 1, n)[:, None]; y = x[n:].copy(); y[-n:] = y[-n:] * np.sqrt(1 - r) + x[:n] * np.sqrt(r); return y
    D = 6.2; X['rain'] = loop(mix(D, [(0, one(bp(ns(D), 900, 9000)), .5, -.6), (0, one(bp(ns(D), 900, 9000)), .5, .6), (0, rumble(D, 300), .25, 0)])); s = T(D)
    X['wind'] = loop(mix(D, [(0, one(bp(ns(D), 160 + 140 * k, 420 + 260 * k, 1) * (1.1 + np.sin(TAU * (.16 + .07 * k) * s + k * 2))), .6 - .15 * k, [-.5, .5, 0][k]) for k in range(3)]))
    LV = dict(ui_click=.3, ui_ok=.4, ui_open=.4, hoof=.6, step=.55, splash=.7, sword_draw=.55, horagai=.75, rain=.35, wind=.35, swing=.45, arrow_pass=.5, oar=.55, draw=.45, parry=.7, bell=.7, wave=.55, cart=.5, neigh=.6, heart=.8)
    head = np.zeros((int(.25 * SR), 2)); head[int(.1 * SR):int(.1 * SR) + 40] = .95; parts = [head]; pos = .25; tab = {}
    for k, x in X.items():
        a = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(2205) / 2205, 'same'))
        if k not in ('rain', 'wind'): e = a > a.max() * .008; n = len(e) - np.argmax(e[::-1]); x = x[:n].copy(); fd = min(int(.12 * SR), n // 3); x[-fd:] *= np.linspace(1, 0, fd)[:, None]
        g = .26 * LV.get(k, 1) / np.sqrt(np.convolve((x ** 2).mean(1), np.ones(4410) / 4410, 'same').max()); x = np.tanh(x * g / .9) * .9
        assert np.isfinite(x).all() and np.abs(x).max() > .03, k
        tab[k] = [round(pos, 3), round(len(x) / SR, 3)]; gap = np.zeros((int(.12 * SR), 2)); parts += [x, gap]; pos += (len(x) + len(gap)) / SR
    json.dump(tab, open(f'{WORK}/sfx.json', 'w')); return np.concatenate(parts)

if WHAT == 'pack':
    os.makedirs(OUT, exist_ok=True); tab = json.load(open(f'{WORK}/sfx.json'))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{WORK}/sfx.wav', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', f'{OUT}/sfx.m4a'], check=True)
    json.dump({'marker': .1, 's': tab}, open(f'{OUT}/sfx.json', 'w'), separators=(',', ':')); print(len(tab), '音')
elif WHAT == 'sfx':
    x = sfx(); wavfile.write(f'{WORK}/sfx.wav', SR, (np.clip(x, -1, 1) * 32767).astype(np.int16)); print('sfx', round(len(x) / SR, 1), '秒 最大', round(float(np.abs(x).max()), 2))
