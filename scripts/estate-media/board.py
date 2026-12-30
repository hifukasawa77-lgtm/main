# 盤面: 外周32マス（角4＋辺7×4）と、中央の東京の街。座標は view.js の tilePos と必ずそろえる
import math, random
import numpy as np
import bpy, lib, models
from lib import Mesh, mat, glow, tree, lamp
from models import pal
AREA = {'E': (.06, .30, .55), 'N': (.07, .38, .20), 'W': (.72, .45, .08), 'C': (.58, .08, .10)}
#        0 が手前の角。手前左の辺 → 左の角 → 奥左 → 奥の角 → 奥右 → 右の角 → 手前右
KIND = ['start', 'E', 'E', 'chance', 'E', 'auction', 'E', 'E', 'bank', 'N', 'N', 'N', 'chance', 'N', 'N', 'N',
        'plan', 'W', 'W', 'W', 'chance', 'W', 'W', 'W', 'air', 'C', 'C', 'C', 'auction', 'C', 'C', 'C']
LOTS = [0, 2, 2, 0, 2, 0, 2, 2, 0, 2, 2, 2, 0, 2, 2, 2, 0, 2, 2, 2, 0, 2, 2, 2, 0, 2, 3, 3, 0, 3, 3, 3]
def pos(i):
    """マスの中心と向き。side 0=手前左 1=奥左 2=奥右 3=手前右"""
    s, k = divmod(i, 8); c = 4.25
    if k == 0: return [(c, -c), (-c, -c), (-c, c), (c, c)][s]+(s, True)
    t = 3.5-(k-.5)
    return [(t, -c), (-c, -t), (-t, c), (c, t)][s]+(s, False)
def bay(x, y):
    """正なら海。手前の角に湾、奥から川が流れこむ"""
    d = x-y; e = x+y
    v = d-(2.85+.55*math.sin(e*1.7+.6)+.28*math.sin(e*4.1))
    if abs(e+1.5) < .42 and 1.9 < d < 4.4: v = max(v, .1)
    rx = .95+.32*math.sin(y*1.5+.5)+.12*math.sin(y*3.3)          # 大きな川
    if y > -1.6: v = max(v, .125-abs(x-rx))
    rx2 = 2.15+.18*math.sin(y*1.9)
    if y > -.6: v = max(v, .07-abs(x-rx2))
    for ix, iy, a, b in ((1.95, -1.55, .30, .17), (1.35, -2.25, .20, .30)):  # 埋立地
        if abs(x-ix) < a and abs(y-iy) < b: v = -.1
    return v
def build():
    P = pal(); rnd = random.Random(23)
    wood = mat('table', (.022, .026, .040) if not lib.NIGHT else (.020, .022, .034), .5, noise=.10, nscale=1.2)
    m = Mesh('table'); m.quad([(-40, -40, -.34), (40, -40, -.34), (40, 40, -.34), (-40, 40, -.34)], wood); m.done()
    # 台座と真鍮の縁
    m = Mesh('base'); rose = mat('rosew', (.12, .038, .020), .3, noise=.45, nscale=9, coat=.8)
    m.box(0, 0, -.34, 10.5, 10.5, .10, rose)
    for q in (-1, 1): m.box(0, q*5.24, -.34, 10.62, .14, .26, rose); m.box(q*5.24, 0, -.34, .14, 10.34, .26, rose)
    m.done(bevel=.012)
    m = Mesh('rim'); 
    for s, o in ((10.36, 0), (6.98, 0)):
        for q in (-1, 1): m.box(0, q*s/2, -.09, s+.06, .06, .10, P['brass']); m.box(q*s/2, 0, -.09, .06, s+.06, .10, P['brass'])
    m.done(bevel=.012)
    m = Mesh('bed'); m.box(0, 0, -.2, 10.3, 10.3, .045, mat('bed', (.05, .055, .065), .6)); m.done()
    ring(P, rnd); city(P, rnd)

def ring(P, rnd):
    stone = mat('stone', (.52, .47, .40), .5, noise=.12, nscale=14, bump=.12); lawn = P['green']; pad = mat('pad', (.42, .41, .38), .85, noise=.2, nscale=60, bump=.3)
    spec = {'chance': (.50, .22, .62), 'auction': (.20, .24, .32)}
    A = Mesh('tiles'); B = Mesh('inlay'); C = Mesh('pads'); D = Mesh('furn')
    for i in range(32):
        x, y, s, corner = pos(i); k = KIND[i]
        if corner:
            A.box(x, y, -.055, 1.46, 1.46, .055, stone); B.box(x, y, 0, 1.36, 1.36, .003, P['brass']); B.box(x, y, 0, 1.33, 1.33, .004, stone); corner_model(k, x, y, P); continue
        ax = s in (0, 2)          # 横長の辺か
        W, H = (.965, 1.46) if ax else (1.46, .965)
        A.box(x, y, -.055, W, H, .055, stone)
        # 奥側＝建物の敷地、手前側＝通り。奥は辺0,2で +y、辺1,3で -x
        f = (0, 1) if ax else (-1, 0); r = (1, 0) if ax else (0, 1)
        at = lambda u, v: (x+r[0]*u+f[0]*v, y+r[1]*u+f[1]*v)
        def b(M, u, v, z, w, d, h, mt, top=None): p = at(u, v); M.box(p[0], p[1], z, *((w, d) if ax else (d, w)), h, mt, top)
        col = AREA.get(k) or spec[k]; en = mat('en_'+k, col, .22, .15, coat=1)
        b(B, 0, -.035, 0, .925, .085, .004, P['brass']); b(B, 0, -.035, 0, .905, .062, .0065, en)
        b(B, 0, -.69, 0, .925, .03, .004, P['brass'])
        if k in AREA:
            b(C, 0, .36, 0, .925, .66, .008, lawn)
            n = LOTS[i]; g = .46 if n == 2 else .305
            for j in range(n):
                u = (j-(n-1)/2)*g; w = .40 if n == 2 else .288
                b(C, u, .33, 0, w, .40, .012, P['conc']); b(C, u, .33, 0, w-.02, .38, .0135, pad)
            for u in np.linspace(-.42, .42, 7): p = at(u, .635); tree(p[0], p[1], .008, .042)
            for u in (-.44, .44):
                p = at(u, .07); D.beam((*p, 0), (*p, .13), .004, P['dark']); D.ball((*p, .135), .012, glow('bulb', (1, .72, .4), .4, 14), 8, 6); 
                if u < 0: lamp(p[0], p[1], .16, .09)
        elif k == 'chance':      # 鳥居と石灯籠
            b(C, 0, .36, 0, .925, .66, .008, lawn); b(C, 0, .33, 0, .2, .62, .012, P['conc']); v = mat('verm', (.55, .07, .03), .5)
            for v0, sc in ((.2, 1.), (.42, .85), (.6, .7)):
                for u in (-.15, .15): p = at(u*sc, v0); D.cyl(p[0], p[1], .008, .018*sc, .36*sc, v, 12)
                b(D, 0, v0, .28*sc, .40*sc, .022*sc, .022*sc, v); b(D, 0, v0, .355*sc, .48*sc, .035*sc, .018*sc, v); b(D, 0, v0, .373*sc, .52*sc, .045*sc, .014*sc, P['dark'])
            for u in (-.27, .27):
                p = at(u, .14); D.cyl(*p, .008, .03, .02, P['conc'], 8); D.cyl(*p, .028, .014, .06, P['conc'], 8); D.cyl(*p, .088, .028, .035, glow('tl_', (1, .6, .25), .2, 5), 6); D.cyl(*p, .123, .042, .03, P['conc'], 6, .005); lamp(*p, .2, .15, (1, .55, .25))
            for q in range(12): p = at(rnd.choice([-1, 1])*rnd.uniform(.3, .43), rnd.uniform(.25, .64)); tree(*p, .008, .07, 3 if q % 3 == 0 else None)
        else:                     # 競売場の木槌
            b(C, 0, .36, 0, .925, .66, .008, P['conc']); w = mat('gavel', (.33, .13, .05), .25, noise=.4, nscale=20, coat=1)
            p = at(-.12, .24); D.cyl(*p, .008, .15, .035, w, 32); D.cyl(*p, .043, .13, .012, P['brass'], 32)
            a, c2 = at(-.12, .24), at(.36, .5); h = .13
            d = np.array([c2[0]-a[0], c2[1]-a[1]]); d /= np.linalg.norm(d); n = (-d[1], d[0])
            e = lambda t: (a[0]+n[0]*t, a[1]+n[1]*t, h)
            D.beam(e(-.13), e(.13), .062, w, 24); D.beam(e(-.10), e(-.08), .066, P['brass'], 24); D.beam(e(.08), e(.10), .066, P['brass'], 24); D.beam((*a, h), (*c2, h+.05), .02, w, 14)
            lamp(a[0], a[1], .4, .4)
            for u in (-.4, -.25, .1, .4): p = at(u, .62); tree(*p, .008, .05)
    A.done(bevel=.012); B.done(); C.done(); D.done(smooth=True)

def moved(f, x, y, s=1., rot=0.):
    before = set(bpy.data.objects); f()
    from mathutils import Matrix
    M = Matrix.Translation((x, y, .004)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Scale(s, 4)
    for o in set(bpy.data.objects)-before:
        bpy.context.view_layer.update(); o.matrix_world = M @ o.matrix_world
def corner_model(k, x, y, P):
    bx, by = x-.27, y+.27        # 奥へ寄せ、手前に駒の場所を残す
    if k == 'start': moved(models.lm_station, bx, by, 1.6)
    if k == 'air': moved(models.lm_airport, bx, by, 1.6)
    if k == 'bank':              # 円柱の並ぶ銀行
        def f():
            m = Mesh('bank'); st = mat('marble', (.74, .71, .64), .4, noise=.1)
            for i in range(4): m.box(0, 0, .016*i, .60-.03*i, .50-.03*i, .016, st)
            m.box(0, .03, .064, .44, .34, .27, st); m.box(0, -.142, .064, .1, .004, .16, P['shop'])
            for i in range(6): m.cyl(-.21+.084*i, -.19, .064, .02, .25, st, 18, .017); m.box(-.21+.084*i, -.19, .312, .046, .046, .012, st)
            for i in range(4): m.cyl(.235, -.1+.09*i, .064, .018, .25, st, 16); m.box(.222, -.055+.09*i, .1, .004, .04, .14, P['shop'])
            m.box(0, -.01, .324, .52, .44, .035, st)
            a = .27; m.quad([(-a, -.235, .359), (a, -.235, .359), (0, -.235, .46)], st)
            m.quad([(-a, -.235, .359), (0, -.235, .46), (0, .21, .46), (-a, .21, .359)], P['tile']); m.quad([(a, -.235, .359), (a, .21, .359), (0, .21, .46), (0, -.235, .46)], P['tile'])
            m.cyl(0, -.24, .385, .001, .001, st); m.ball((0, -.238, .40), .026, P['brass'], 16, 10, (1, .3, 1)); m.done()
            for q in (-.27, .27): tree(q, -.24, 0, .06)
            lamp(0, -.3, .15, .5); lamp(.32, 0, .15, .35)
        moved(f, bx, by, 1.5)
    if k == 'plan':              # 都市計画局の庁舎と建設中のクレーン
        def f():
            m = Mesh('plan'); m.box(-.12, 0, .0, .26, .32, .12, P['ribbon'], P['conc'], col=(.7, .68, .64), win=(.045, .04)); m.box(-.12, .03, .12, .17, .2, .42, P['curtain'], P['roof'], col=(.55, .62, .68), win=(.03, .045)); models.rooftop(m, P, -.12, .03, .54, .17, .2)
            y = mat('crane', (.85, .50, .04), .45)
            for i in range(5):
                for a, b in ((.1, -.05), (.28, -.05), (.1, .13), (.28, .13)): m.box(a, b, .075*i, .014, .014, .075, P['conc'])
                m.box(.19, .04, .075*i+.068, .21, .21, .01, P['conc'])
            for q in range(13):
                z = .055*q
                for a, b in ((-.018, -.018), (.018, -.018), (.018, .018), (-.018, .018)): m.beam((.19+a, .2+b, z), (.19+a, .2+b, z+.055), .003, y)
                m.beam((.172, .182, z), (.208, .182, z+.055), .002, y); m.beam((.208, .182, z), (.208, .218, z+.055), .002, y)
            z = .73; m.box(.19, .2, .715, .05, .05, .04, y)
            for q in range(14): a = .19-.035*q; m.beam((a, .19, z), (a-.035, .19, z), .003, y); m.beam((a, .21, z), (a-.035, .21, z), .003, y); m.beam((a, .19, z), (a-.0175, .2, z+.035), .002, y); m.beam((a-.0175, .2, z+.035), (a-.035, .21, z), .002, y)
            m.beam((.19, .2, z), (.33, .2, z), .005, y); m.box(.31, .2, z-.04, .05, .04, .04, P['conc']); m.beam((.19, .2, z+.1), (-.2, .2, z+.03), .0018, P['dark']); m.beam((.19, .2, z), (.19, .2, z+.1), .004, y); m.beam((-.2, .2, z), (-.2, .2, z-.2), .0015, P['dark']); m.done()
            for q in (-.25, -.15, -.05): tree(q, -.22, 0, .05)
            lamp(0, -.26, .15, .4); lamp(.2, .04, .2, .25)
        moved(f, bx, by, 1.5)

def city(P, rnd):
    # 地面（海の部分だけ低い）
    n = 900; L = 3.46; xs = np.linspace(-L, L, n)
    V = np.array([[bay(x, y) for x in xs] for y in xs]); Z = -.02-.11*np.clip(V/.035+.5, 0, 1)
    vs = [(xs[i], xs[j], Z[j, i]) for j in range(n) for i in range(n)]
    fs = [(j*n+i, j*n+i+1, (j+1)*n+i+1, (j+1)*n+i) for j in range(n-1) for i in range(n-1)]
    me = bpy.data.meshes.new('land'); me.from_pydata(vs, [], fs); me.materials.append(mat('land', (.20, .20, .185), .9, noise=.2, nscale=18)); me.materials.append(mat('quay', (.36, .35, .32), .9))
    zz = Z; me.polygons.foreach_set('material_index', [1 if zz[j, i] < -.03 else 0 for j in range(n-1) for i in range(n-1)])
    o = bpy.data.objects.new('land', me); bpy.context.scene.collection.objects.link(o)
    WT = mat('water', (.022, .21, .31) if not lib.NIGHT else (.008, .035, .085), .12, noise=.22, nscale=2.2, bump=.10, coat=.5)
    m = Mesh('sea'); m.quad([(-L, -L, -.085), (L, -L, -.085), (L, L, -.085), (-L, L, -.085)], WT); m.done()
    # 外周の線路と環状道路
    asph = mat('asph2', (.055, .058, .064), .8, noise=.2, nscale=40); ball = mat('ballast', (.23, .21, .19), .95, noise=.35, nscale=120)
    m = Mesh('loop')
    def ringband(r0, r1, z, h, mt, cr):
        def pt(r, a, c):      # 角の丸い四角
            k = r-c; q = int(a//(math.pi/2)) % 4; cx, cy = [(k, k), (-k, k), (-k, -k), (k, -k)][q]; return cx+(c)*math.cos(a), cy+(c)*math.sin(a)
        A = [q*math.pi/2+j*math.pi/2/14 for q in range(4) for j in range(15)]; A = [a-1e-9 if j % 15 == 14 else a for j, a in enumerate(A)]
        for j in range(len(A)):
            a, b = A[j], A[(j+1) % len(A)]; p, q, r, s = pt(r0, a, cr-(r1-r0)), pt(r1, a, cr), pt(r1, b, cr), pt(r0, b, cr-(r1-r0))
            m.quad([(*p, z+h), (*q, z+h), (*r, z+h), (*s, z+h)], mt); m.quad([(*q, z), (*r, z), (*r, z+h), (*q, z+h)], P['conc']); m.quad([(*s, z), (*p, z), (*p, z+h), (*s, z+h)], P['conc'])
    ringband(3.17, 3.41, -.09, .105, ball, .62); ringband(3.243, 3.255, .015, .008, P['steel'], .54); ringband(3.325, 3.337, .015, .008, P['steel'], .55)
    ringband(2.84, 3.12, -.09, .085, asph, .5); ringband(2.977, 2.983, -.005, .001, P['white'], .45)
    for q in range(4):
        for i in range(74):
            t = -2.72+i*.0745; x, y, wx, wy = [(t, -3.29, .026, .15), (t, 3.29, .026, .15), (-3.29, t, .15, .026), (3.29, t, .15, .026)][q]; m.box(x, y, .014, wx, wy, .005, P['wood'])
    m.done()
    # 街区。碁盤目を少し回して、奥ほど低く
    B = Mesh('bld'); G = Mesh('gr'); T = .0
    step = .43; cols = [(.74, .66, .53), (.62, .60, .56), (.80, .76, .69), (.52, .30, .20), (.55, .60, .66), (.84, .82, .77), (.62, .42, .28), (.70, .55, .38), (.45, .52, .50)]
    def free(x, y, r):
        return all(bay(x+a*r, y+b*r) < -.05 for a in (-1, 0, 1) for b in (-1, 0, 1)) and abs(x) < 2.80-r and abs(y) < 2.80-r
    park = lambda x, y: ((x+.62)/.72)**2+((y-.62)/.60)**2
    TW, ST, FW, PG = (.0, -.85), (-1.75, -1.55), (2.25, -2.25), (1.62, 1.85)
    keep = lambda x, y, r: park(x, y) > 1.12 and all(math.hypot(x-a[0], y-a[1]) > a[2]+r for a in ((*TW, .36), (*ST, .44), (*PG, .30)))
    cores = [(-1.75, -.55, 1.0), (-.75, -1.55, 1.1), (.25, -.15, .95), (1.55, -.35, .75), (-1.9, 1.0, .5), (.2, 1.75, .55), (1.5, .8, .6)]
    for i in range(-7, 8):
        for j in range(-7, 8):
            x0, y0 = i*step, j*step
            for a in range(2):
                for b in range(2):
                    x, y = x0+(a-.5)*.185+rnd.uniform(-.006, .006), y0+(b-.5)*.185+rnd.uniform(-.006, .006)
                    if not free(x, y, .1) or not keep(x, y, .08): continue
                    G.box(x, y, -.02, .18, .18, .008, P['conc'])
                    if rnd.random() < .12: G.box(x, y, -.012, .165, .165, .004, P['green']); [tree(x+rnd.uniform(-.07, .07), y+rnd.uniform(-.07, .07), -.01, .05) for _ in range(4)]; continue
                    dens = max(c*math.exp(-((x-u)**2+(y-v)**2)/.42) for u, v, c in cores)
                    h = .06+.10*rnd.random()+dens*rnd.uniform(.35, 1.15)
                    h = min(h, (min(x+3.05, 3.05-y))/.843*.92)            # 奥のマスを隠さない高さまで
                    w, d = rnd.uniform(.10, .165), rnd.uniform(.10, .165); c = rnd.choice(cols); f = rnd.uniform(.82, 1.12); c = tuple(v*f for v in c)
                    if h < .17 and rnd.random() < .6:          # 低い所は小さな建物を寄せ集める
                        for u in (-.043, .043):
                            for v in (-.043, .043):
                                hh = rnd.uniform(.035, .085); c = tuple(q*rnd.uniform(.85, 1.1) for q in rnd.choice(cols))
                                if rnd.random() < .45: B.box(x+u, y+v, -.012, .068, .062, hh*.7, P['punch'], col=c, win=(.022, .028)); B.gable(x+u, y+v, -.012+hh*.7, .068, .062, .024, rnd.choice([P['tile'], P['wood'], P['roof']]), P['white'], .004)
                                else: B.box(x+u, y+v, -.012, .07, .066, hh, P['punch'], P['roof'], col=c, win=(.022, .028))
                        continue
                    st = rnd.choice(['punch', 'punch', 'ribbon', 'curtain'] if h < .5 else ['curtain', 'curtain', 'ribbon'])
                    z = -.012; B.box(x, y, z, w+.008, d+.008, .03, P['shop'] if rnd.random() < .6 else P['conc'], P['conc']); z += .03
                    if st == 'curtain': c = rnd.choice([(.26, .40, .54), (.38, .52, .62), (.20, .30, .42), (.50, .50, .47), (.30, .48, .48)])
                    win = (.021, .030)
                    if h > .55 and rnd.random() < .6: B.box(x, y, z, w, d, h*.68, P[st], P['roof'], col=c, win=win); B.box(x, y, z+h*.68, w*.74, d*.74, h*.32, P[st], P['roof'], col=c, win=win); w2, d2 = w*.74, d*.74
                    else: B.box(x, y, z, w, d, h, P[st], P['roof'], col=c, win=win); w2, d2 = w, d
                    B.box(x-w2*.15, y+d2*.12, z+h, w2*.4, d2*.35, .018, P['conc'], P['roof']); B.box(x+w2*.22, y-d2*.2, z+h, w2*.2, d2*.2, .009, P['steel'])
                    if h > .75: B.beam((x, y, z+h), (x, y, z+h+.07), .0025, P['white']); B.ball((x, y, z+h+.07), .006, glow('beacon', (1, .08, .05), 1, 14), 6, 4)
            # 街路樹
            for q in range(3):
                x, y = x0+step/2, y0-.14+.14*q
                if free(x, y, .03) and keep(x, y, .02) and rnd.random() < .85: tree(x, y, -.02, .036)
    # 夜の道の明かり
    if lib.NIGHT:
        for i in range(-6, 7):
            for j in range(-6, 7):
                x, y = (i+.5)*step, (j+.5)*step
                if free(x, y, .03) and keep(x, y, .02): lamp(x, y, .05, .035, (1, .62, .3), .01)
    # 緑地と堀
    pk = Mesh('park')
    for i in range(40):
        a, b = 2*math.pi*i/40, 2*math.pi*(i+1)/40
        q = lambda a, s: (-.62+.72*s*math.cos(a), .62+.60*s*math.sin(a))
        pk.quad([(*q(a, .84), -.012), (*q(a, .98), -.012), (*q(b, .98), -.012), (*q(b, .84), -.012)], WT)
        pk.quad([(*q(a, .98), -.02), (*q(a, 1.02), -.004), (*q(b, 1.02), -.004), (*q(b, .98), -.02)], P['conc']); pk.quad([(*q(a, .84), -.012), (*q(b, .84), -.012), (*q(b, .80), .012), (*q(a, .80), .012)], P['conc'])
    pk.quad([(*q(2*math.pi*i/40, .81), .012) for i in range(40)], P['green']); pk.done()
    for _ in range(330):
        a, r = rnd.uniform(0, 6.283), math.sqrt(rnd.random())*.77; x, y = q(a, r)
        if math.hypot(x+.62, y-.62) > .2: tree(x, y, .01, .055, 3 if rnd.random() < .12 else None)
    def palace():
        m = Mesh('pal'); m.box(0, 0, 0, .34, .26, .05, P['conc']); m.box(0, 0, .05, .24, .17, .05, P['white']); m.hip(0, 0, .1, .34, .06, P['tile'], .55, .02); m.box(0, 0, .15, .15, .1, .04, P['white']); m.hip(0, 0, .19, .24, .055, P['tile'], .35, .015); m.done()
    moved(palace, -.62, .62, .9); lamp(-.62, .35, .15, .3)
    moved(models.lm_tower, *TW, 1.05); moved(models.lm_dome, *ST, 1.15); moved(models.lm_pagoda, *PG, .85)
    moved(models.lm_wheel, 1.95, -1.55, .72); G.box(1.35, -2.25, -.02, .34, .5, .01, P['green'])
    for _ in range(24): tree(1.35+rnd.uniform(-.15, .15), -2.25+rnd.uniform(-.23, .23), -.01, .05)
    # 湾にかかる吊り橋（埋立地どうしを結ぶ）
    m = Mesh('br'); a, b = np.array([.55, -2.05]), np.array([1.72, -1.72]); d = b-a; ln = np.linalg.norm(d); u = d/ln; nrm = np.array([-u[1], u[0]]); at = lambda t, o=0.: a+d*t+nrm*o
    zd = lambda t: .015+.12*math.sin(math.pi*min(max(t, 0), 1))**.6
    for i in range(40):
        t0, t1 = i/40, (i+1)/40; p = [(*at(t0, -.045), zd(t0)), (*at(t0, .045), zd(t0)), (*at(t1, .045), zd(t1)), (*at(t1, -.045), zd(t1))]
        m.quad(p, asph); m.quad([(x, y, z-.014) for x, y, z in p][::-1], P['white'])
        for o in (-.045, .045): m.beam((*at(t0, o), zd(t0)), (*at(t1, o), zd(t1)), .006, P['white'])
    cab = lambda t: .13+.30*((abs(t-.5)/.26)**2 if abs(t-.5) < .26 else max(0, 1-(abs(t-.5)-.26)/.24)**1.0)
    for t in (.24, .76):
        for o in (-.05, .05): m.beam((*at(t, o), -.09), (*at(t, o), .44), .013, P['white'], 8)
        for z in (.2, .32, .43): m.beam((*at(t, -.05), z), (*at(t, .05), z), .009, P['white'])
    for i in range(48):
        t0, t1 = i/48, (i+1)/48
        for o in (-.05, .05):
            m.beam((*at(t0, o), cab(t0)), (*at(t1, o), cab(t1)), .0035, P['white'])
            if i % 2 == 0 and .03 < t0 < .97: m.beam((*at(t0, o), cab(t0)), (*at(t0, o), zd(t0)), .0014, P['white']); 
            if lib.NIGHT and i % 3 == 0: m.ball((*at(t0, o), cab(t0)), .006, glow('brl', (.75, .88, 1), 0, 12), 6, 4)
    m.done(); B.done(); G.done()
