# 動くもの（電車・車・船）とサイコロ
import math, random
from mathutils import Matrix, Euler
import bpy
from lib import mat, glow, Mesh
import lib
from models import pal
def turned(f, a):
    def g():
        before = set(bpy.data.objects); f()
        for o in set(bpy.data.objects)-before: o.rotation_euler[2] = a
    return g
def train():
    P = pal(); m = Mesh('train'); c = mat('tbody', (.74, .77, .79), .25, .7); g = mat('tline', (.12, .55, .22), .35, coat=.6); w = glow('twin', (1, .88, .62), .15, 5)
    m.box(0, 0, .012, .34, .085, .02, P['dark']); m.box(0, 0, .03, .355, .095, .075, c, P['conc'])
    for s in (-1, 1):
        m.box(0, s*.048, .034, .356, .001, .012, g); m.box(0, s*.048, .092, .356, .001, .008, g)
        for i in range(5): m.box(-.136+.068*i, s*.0482, .058, .045, .001, .026, w if i % 2 else P['glass']); 
    for s in (-1, 1): m.box(s*.178, 0, .058, .001, .07, .028, P['glass']); m.box(s*.1785, 0, .036, .001, .07, .01, w)
    for x in (-.09, .09): m.box(x, 0, .105, .08, .05, .012, P['steel'])
    m.done(bevel=.004)
def car(i):
    def f():
        c = [(.75, .77, .78), (.62, .06, .04), (.05, .16, .38), (.88, .55, .05)][i]; m = Mesh('car'); b = mat('cb%d' % i, c, .2, .3, coat=1); d = mat('dark', (.07, .08, .10), .45); gl = mat('cg', (.03, .04, .05), .05)
        for x in (-.032, .032):
            for y in (-.021, .021): m.beam((x, y-.003, .009), (x, y+.003, .009), .009, d, 10)
        m.box(0, 0, .008, .112, .046, .018, b); m.box(-.006, 0, .026, .066, .042, .017, gl, b, taper=.82)
        for y in (-.015, .015): m.box(.0565, y, .016, .001, .01, .006, glow('hl', (1, .93, .75), 1, 14)); m.box(-.0565, y, .016, .001, .01, .005, glow('tl', (1, .05, .02), .8, 9))
        m.done(bevel=.003)
    return f
def ship():
    P = pal(); m = Mesh('ship'); w = glow('shipw', (1, .85, .55), .1, 4)
    pts = [(-.2, -.045), (.1, -.045), (.21, 0), (.1, .045), (-.2, .045)]
    for i in range(5):
        a, b = pts[i], pts[(i+1) % 5]; m.quad([(a[0]*.94, a[1]*.8, -.005), (b[0]*.94, b[1]*.8, -.005), (*b, .05), (*a, .05)], P['white'])
    m.quad([(*p, .045) for p in pts], P['wood']); m.box(-.03, 0, .045, .24, .06, .035, P['white']); m.box(-.03, 0, .056, .242, .062, .014, w); m.box(-.04, 0, .08, .16, .05, .03, P['white']); m.box(-.04, 0, .088, .162, .052, .012, w); m.beam((-.06, 0, .11), (-.06, 0, .16), .004, P['white']); m.done()
def die(R):
    def f():
        s = .1; m = Mesh('die'); m.box(0, 0, -s, 2*s, 2*s, 2*s, mat('ivory', (.90, .87, .80), .16, coat=1)); m.bottom(0, 0, -s, 2*s, 2*s, m.ms[0]); o = m.done(bevel=.022)
        p = Mesh('pip'); bk = mat('pip', (.03, .035, .05), .3, coat=.6); rd = mat('pip1', (.70, .03, .025), .3, coat=.6); t = .052
        P = {1: [(0, 0)], 2: [(-t, -t), (t, t)], 3: [(-t, -t), (0, 0), (t, t)], 4: [(-t, -t), (t, t), (-t, t), (t, -t)], 5: [(-t, -t), (t, t), (-t, t), (t, -t), (0, 0)], 6: [(-t, -t), (-t, 0), (-t, t), (t, -t), (t, 0), (t, t)]}
        F = {1: lambda a, b: (a, b, s), 6: lambda a, b: (a, b, -s), 2: lambda a, b: (a, -s, b), 5: lambda a, b: (a, s, b), 3: lambda a, b: (s, a, b), 4: lambda a, b: (-s, a, b)}
        for n in P:
            for a, b in P[n]:
                q = [1, 1, 1]; q[{1: 2, 6: 2, 2: 1, 5: 1, 3: 0, 4: 0}[n]] = .12; p.ball(F[n](a, b), .036 if n == 1 else .0185, rd if n == 1 else bk, 18, 12, q)
        o2 = p.done(smooth=True); M = R.to_4x4(); low = max(abs(M[2][0]), 0)+abs(M[2][1])+abs(M[2][2])
        M.translation = (0, 0, s*low)
        o.matrix_world = M; o2.matrix_world = M
    return f
SPRITES = {}
for k in range(8): SPRITES[f'train{k}'] = (turned(train, k*math.pi/8), .5, .5)
for c in range(4):
    for k in range(16): SPRITES[f'car{c}_{k}'] = (turned(car(c), k*math.pi/8), .2, .2)
for k in (0, 4, 8, 12): SPRITES[f'ship{k}'] = (turned(ship, k*math.pi/8), .6, .5)
UP = {1: (0, 0, 0), 6: (math.pi, 0, 0), 2: (-math.pi/2, 0, 0), 5: (math.pi/2, 0, 0), 3: (0, -math.pi/2, 0), 4: (0, math.pi/2, 0)}
for n, e in UP.items(): SPRITES[f'die{n}'] = (die(Euler((0, 0, .32)).to_matrix() @ Euler(e).to_matrix()), .8, .6)
_r = random.Random(5)
for k in range(8): SPRITES[f'roll{k}'] = (die(Euler([_r.uniform(0, 6.28) for _ in range(3)]).to_matrix()), .8, .6)
