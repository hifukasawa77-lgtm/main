# 建物・名所・駒などの形。原点は地面の中央、1.0＝盤のマス1つの幅
import math, random
import lib
from lib import mat, glow, facade, Mesh, tree, lamp

def pal():
    return dict(
        conc=mat('conc', (.55, .55, .53), .8, noise=.18, nscale=25), roof=mat('roof', (.33, .34, .35), .85, noise=.25, nscale=40),
        dark=mat('dark', (.07, .08, .10), .45), steel=mat('steel', (.62, .65, .68), .32, .9), white=mat('white', (.86, .86, .84), .5),
        brass=mat('brass', (.83, .60, .26), .28, 1.), red=mat('red', (.62, .06, .035), .45), wood=mat('wood', (.28, .13, .06), .6, noise=.3, nscale=40),
        tile=mat('tile', (.10, .13, .16), .45, noise=.2, nscale=70), green=mat('grass', (.13, .24, .06), .95, noise=.4, nscale=50, bump=.4),
        glass=mat('glass', (.16, .32, .42), .06, .55, emit=(.6, .8, 1), emit_s=.5 if lib.NIGHT else 0),
        brick=facade('brickf', 'punch', .5), punch=facade('punch', 'punch', .36), ribbon=facade('ribbon', 'ribbon', .4, (1, .70, .38)),
        curtain=facade('curtain', 'curtain', .38, (1, .72, .42)), shop=glow('shop', (1, .62, .28), .5, 5))

def rooftop(m, P, x, y, z, w, d, rnd=random):
    """屋上の縁・室外機・水槽"""
    t = .008
    for sx, sy, ww, dd in ((0, -d/2+t/2, w, t), (0, d/2-t/2, w, t), (-w/2+t/2, 0, t, d), (w/2-t/2, 0, t, d)):
        m.box(x+sx, y+sy, z, ww, dd, .014, P['conc'])
    m.box(x-w*.18, y+d*.15, z, w*.34, d*.3, .03, P['conc'], P['roof'])
    for i in range(3):
        m.box(x+w*(.08+.12*i), y-d*.25, z, w*.08, d*.13, .014, P['steel'])
    if rnd.random() < .5: m.cyl(x+w*.25, y+d*.22, z+.006, w*.09, .03, P['white'], 12)

def residence(lv):
    P = pal(); m = Mesh('res'); W = .27
    m.box(0, 0, 0, W+.06, W+.06, .012, P['conc'])
    if lv == 1:      # 低層の家が3軒
        for x, y, c, r in ((-.07, .06, (.86, .80, .70), 'tile'), (.075, .055, (.80, .84, .86), 'wood'), (0, -.085, (.88, .84, .78), 'tile')):
            m.box(x, y, .012, .115, .10, .085, P['punch'], col=c, win=(.038, .042)); m.gable(x, y, .097, .115, .10, .05, P[r], P['white'], .012)
        m.done()
        for x, y in ((-.13, -.12), (.13, -.12), (-.14, .0), (.12, -.03)): tree(x, y, .012, .045)
    else:
        n = (6, 13)[lv-2]; fh = .044; w, d = (.25, .2) if lv == 2 else (.225, .225)
        c = (.80, .70, .58) if lv == 2 else (.86, .84, .80)
        m.box(0, 0, .012, w+.012, d+.012, .04, P['shop'], P['conc'])
        m.box(0, 0, .052, w, d, n*fh, P['punch'], P['roof'], col=c, win=(.036, fh), seed=3)
        for i in range(n):          # ベランダ
            z = .052+i*fh
            m.box(0, -d/2-.012, z, w*.92, .026, .006, P['white']); m.box(0, -d/2-.0245, z, w*.92, .002, .02, P['glass'] if lv == 3 else P['white'])
            m.box(w/2+.010, 0, z, .022, d*.7, .006, P['white']); m.box(w/2+.0205, 0, z, .002, d*.7, .02, P['glass'] if lv == 3 else P['white'])
        for q in (-1, 0, 1): m.box(q*w*.31, -d/2-.012, .052, .006, .026, n*fh, P['white'])
        z = .052+n*fh; rooftop(m, P, 0, 0, z, w, d)
        if lv == 3:
            m.box(0, 0, z+.0, w*.62, d*.62, .05, P['curtain'], P['roof'], col=(.7, .7, .7), win=(.03, .05)); m.box(0, 0, z+.05, w*.7, d*.7, .006, P['white'])
        m.done()
        for x in (-.13, -.05, .05, .13): tree(x, -.15, .0, .04)
        tree(.155, .06, 0, .04); tree(.155, -.06, 0, .04)
    lamp(0, -.2, .1, .12)

def commerce(lv):
    P = pal(); m = Mesh('com'); W = .29
    m.box(0, 0, 0, W+.05, W+.05, .012, P['conc'])
    sg = [glow('sg0', (.95, .16, .12), .8, 5), glow('sg1', (.10, .45, .85), .8, 5), glow('sg2', (1, .62, .10), .8, 5), glow('sg3', (.12, .62, .36), .8, 4), glow('sg4', (.92, .90, .84), .8, 4)]
    if lv == 1:      # 商店街
        for i, c in enumerate(((.82, .74, .62), (.72, .78, .80), (.85, .82, .76))):
            x = -.098+i*.098; h = (.13, .17, .115)[i]
            m.box(x, .03, .012, .092, .2, h, P['punch'], P['roof'], col=c, win=(.031, .045))
            m.box(x, -.0715, .012, .08, .004, .042, P['shop']); m.box(x, -.074, .058, .088, .008, .02, sg[i])
            m.quad([(x-.045, -.075, .058), (x+.045, -.075, .058), (x+.045, -.115, .044), (x-.045, -.115, .044)], sg[(i+2) % 5])
            m.box(x+.02, .06, .012+h, .03, .04, .016, P['steel'])
        m.box(.148, .02, .03, .004, .12, .035, P['shop']); m.box(.155, -.05, .07, .016, .012, .07, sg[1])
    elif lv == 2:    # 百貨店
        m.box(0, .01, .012, .29, .25, .05, P['shop'], P['conc'])
        m.box(0, .01, .062, .29, .25, .25, P['ribbon'], P['roof'], col=(.84, .78, .68), win=(.058, .05), seed=4)
        for i in range(6): m.box(-.145+i*.058, -.118, .062, .008, .01, .25, P['white'])
        for i in range(5): m.box(.148, -.105+i*.0575, .062, .01, .008, .25, P['white'])
        m.box(0, -.125, .056, .30, .03, .008, P['brass']); m.box(-.075, -.126, .1, .035, .006, .18, sg[0]); m.box(.153, .04, .12, .006, .11, .1, sg[2])
        rooftop(m, P, 0, .01, .312, .29, .25); m.cyl(.07, .05, .312, .045, .03, P['white'], 16); m.cyl(.07, .05, .342, .05, .045, P['red'], 16, .008)
    else:            # 大型複合施設。大画面つき
        m.box(0, .0, .012, .31, .29, .055, P['shop'], P['conc'])
        m.box(0, .0, .067, .31, .29, .2, P['curtain'], P['roof'], col=(.75, .76, .78), win=(.05, .05), seed=8)
        m.box(-.05, .05, .267, .2, .18, .34, P['ribbon'], P['roof'], col=(.55, .60, .66), win=(.05, .045), seed=9)
        m.cyl(.1, -.09, .067, .058, .27, P['curtain'], 24, top=P['roof'], col=(.8, .8, .82), win=(.03, .045))
        m.cyl(.1, -.09, .337, .064, .012, P['brass'], 24)
        sc = glow('screen', (.16, .52, .80), 1.2, 6); m.box(-.055, -.149, .11, .15, .008, .11, P['dark']); m.box(-.055, -.154, .115, .14, .003, .10, sc)
        m.box(-.09, -.156, .13, .03, .001, .07, sg[2]); m.box(-.03, -.156, .15, .05, .001, .03, sg[4])
        m.box(.158, .05, .1, .006, .13, .07, sg[0]); m.box(-.05, -.042, .5, .13, .006, .05, sg[2])
        rooftop(m, P, -.05, .05, .607, .2, .18)
        m.box(.06, .08, .267, .08, .09, .004, P['green'])
    m.done(); lamp(0, -.24, .1, .3, (1, .7, .45)); lamp(.24, 0, .1, .2, (.8, .8, 1))
    for x in (-.15, .16): tree(x, -.165, 0, .035)

def office(lv):
    P = pal(); m = Mesh('off')
    m.box(0, 0, 0, .33, .33, .012, P['conc'])
    if lv == 1:
        m.box(0, 0, .012, .24, .2, .036, P['shop'], P['conc']); m.box(0, 0, .048, .25, .21, .23, P['ribbon'], P['roof'], col=(.62, .66, .70), win=(.05, .046), seed=2)
        rooftop(m, P, 0, 0, .278, .25, .21); m.box(.06, -.11, .012, .08, .04, .03, P['glass'])
    elif lv == 2:
        m.box(0, 0, .012, .23, .23, .05, P['shop'], P['conc']); m.box(0, 0, .062, .24, .24, .56, P['curtain'], P['roof'], col=(.30, .36, .44), win=(.034, .046), seed=5)
        for q in (-1, 1): m.box(q*.119, -.119, .012, .014, .014, .63, P['steel']); m.box(q*.119, .119, .012, .014, .014, .63, P['steel'])
        m.box(0, 0, .33, .246, .246, .012, P['steel']); rooftop(m, P, 0, 0, .622, .24, .24)
    else:            # 段々に細くなる超高層
        z = .012; m.box(0, 0, z, .27, .27, .06, P['shop'], P['conc']); z += .06
        for w, h, c in ((.25, .42, (.42, .52, .60)), (.21, .34, (.46, .56, .64)), (.165, .24, (.50, .60, .68))):
            m.box(0, 0, z, w, w, h, P['curtain'], P['conc'], col=c, win=(.031, .043), seed=w*70)
            for q in (-1, 0, 1):
                m.box(q*w*.36, -w/2-.003, z, .006, .008, h+.012, P['steel']); m.box(w/2+.003, q*w*.36, z, .008, .006, h+.012, P['steel'])
            z += h; m.box(0, 0, z, w+.008, w+.008, .008, P['steel'])
        m.cyl(0, 0, z+.008, .055, .03, P['conc'], 20); m.cyl(0, 0, z+.038, .07, .006, P['roof'], 24); m.cyl(0, 0, z+.0445, .045, .001, P['white'], 24)
        m.beam((.05, .05, z), (.05, .05, z+.2), .004, P['white']); m.ball((.05, .05, z+.2), .008, glow('beacon', (1, .08, .05), 1, 14), 8, 6)
    m.done(); lamp(0, -.23, .1, .2, (1, .85, .65))
    for x in (-.14, -.05, .05, .14): tree(x, -.155, 0, .035)

# ---------- 名所（どれも実在の建物の写しではなく、街の特色を表す創作） ----------
def lm_tower():      # 電波塔
    P = pal(); m = Mesh('tower'); red, wh = mat('trss', (.80, .13, .05), .45), P['white']
    m.box(0, 0, 0, .5, .5, .015, P['conc']); m.box(0, 0, .015, .22, .22, .06, P['curtain'], P['roof'], col=(.7, .7, .7), win=(.03, .03))
    def r(z): return .19*(1-z/1.5)**2.1+.012
    zs = [i*.075 for i in range(17)]
    for i in range(16):
        a, b = zs[i], zs[i+1]; k = red if (i//2) % 2 == 0 else wh; t = .0065-.0002*i
        c = lambda z, q: ((-1, 1, 1, -1)[q % 4]*r(z), (-1, -1, 1, 1)[q % 4]*r(z), .015+z)
        for q in range(4):
            m.beam(c(a, q), c(b, q), t, k); m.beam(c(a, q), c(b, q+1), t*.55, k); m.beam(c(a, q+1), c(b, q), t*.55, k); m.beam(c(b, q), c(b, q+1), t*.6, k)
    for z, w in ((.46, .2), (.9, .085)):
        m.box(0, 0, z, w, w, .055, P['curtain'], P['white'], col=(.85, .85, .85), win=(.02, .055)); m.box(0, 0, z-.008, w+.015, w+.015, .01, P['white'])
    m.beam((0, 0, 1.2), (0, 0, 1.48), .008, wh); m.ball((0, 0, 1.48), .012, glow('beacon', (1, .08, .05), 1, 14), 8, 6); m.done()
    for q in (-.2, .2):
        for p in (-.2, -.07, .07, .2): tree(p, q, 0, .05)
    for q in range(4): lamp((-.2, .2, .2, -.2)[q], (-.2, -.2, .2, .2)[q], .1, .5, (1, .5, .2))

def lm_pagoda():     # 五重塔と桜
    P = pal(); m = Mesh('pagoda'); verm = mat('verm', (.55, .07, .03), .5)
    m.box(0, 0, 0, .52, .52, .015, P['conc']); m.box(0, .04, .015, .3, .3, .04, P['conc']); z = .055
    for i in range(5):
        w = .2-.022*i
        m.box(0, .04, z, w, w, .075, P['white'])
        for q in range(4):
            x = -w/2+w*q/3
            for a, b in ((x, -w/2), (x, w/2), (-w/2, x), (w/2, x)): m.box(a, b+.04, z, .012, .012, .078, verm)
        m.box(0, .04, z+.03, w+.05, w+.05, .006, verm); m.box(0, .04-w/2, z+.005, w*.3, .004, .06, P['shop']); m.box(w/2, .04, z+.005, .004, w*.3, .06, P['shop'])
        z += .078; m.box(0, .04, z, w+.06, w+.06, .012, verm); m.hip(0, .04, z+.012, w+.16, .07, P['tile'], .4 if i < 4 else .03, .025); z += .068
    m.beam((0, .04, z), (0, .04, z+.2), .006, P['brass'])
    for i in range(6): m.cyl(0, .04, z+.03+i*.022, .02-.0018*i, .006, P['brass'], 14)
    m.done()
    for a in range(9): tree(-.22+.055*a, -.2-.02*(a % 2), .015, .06, 3)
    for y in (-.12, 0, .12, .22): tree(-.22, y, .015, .065, 3); tree(.23, y, .015, .055, 3)
    lamp(0, -.2, .12, .5); lamp(.2, 0, .12, .4)

def lm_wheel():      # 大観覧車
    P = pal(); m = Mesh('wheel'); c = (0, 0, .62); R = .5; rot = math.pi/4
    ax = lambda a, r, o=0: (r*math.cos(a)*math.cos(rot)+o*math.sin(rot)*-1, r*math.cos(a)*math.sin(rot)+o*math.cos(rot), c[2]+r*math.sin(a))
    m.box(0, 0, 0, .5, .5, .015, P['conc']); m.box(0, 0, .015, .3, .2, .05, P['shop'], P['roof'], rot=rot)
    n = 24
    for o in (-.03, .03):
        for i in range(n):
            a, b = 2*math.pi*i/n, 2*math.pi*(i+1)/n
            m.beam(ax(a, R, o), ax(b, R, o), .006, P['white']); m.beam(ax(a, R*.86, o), ax(b, R*.86, o), .003, P['white']); m.beam(ax(a, .03, o), ax(a, R, o), .0022, P['white'])
        h = ax(0, 0, o*3.4)
        for q in (-1, 1): m.beam(h, (h[0]+q*.2*math.cos(rot), h[1]+q*.2*math.sin(rot), .02), .013, P['white'])
    cols = [(.85, .18, .12), (.95, .62, .10), (.15, .55, .75), (.25, .6, .3), (.55, .3, .7), (.9, .88, .8)]
    for i in range(n):
        a = 2*math.pi*i/n; p = ax(a, R+.0, 0); m.ball((p[0], p[1], p[2]-.02), .028, glow('gon%d' % (i % 6), cols[i % 6], .15, 2.5), 10, 8); m.beam(ax(a, R, -.03), ax(a, R, .03), .003, P['white'])
    m.beam(ax(0, 0, -.09), ax(0, 0, .09), .025, P['steel'], 14); m.done(smooth=False)
    for i in range(8): tree(-.2+.06*i, -.22, 0, .05)
    lamp(.2, -.2, .2, .6, (.7, .8, 1))

def lm_dome():       # ドーム球場
    P = pal(); m = Mesh('dome'); wh = mat('memb', (.88, .89, .90), .35, emit=(1, .9, .75), emit_s=.5 if lib.NIGHT else 0)
    m.cyl(0, 0, 0, .3, .015, P['conc'], 40); m.cyl(0, 0, .015, .25, .1, P['ribbon'], 40, .265, P['white'], (.75, .74, .70), (.05, .05)); m.cyl(0, 0, .115, .272, .014, P['steel'], 40)
    m.ball((0, 0, .1), .262, wh, 32, 14, (1, 1, .62), 0, .5)
    for i in range(8):
        a = math.pi*i/8
        for k in range(12):
            q = lambda t: (.264*math.cos(t)*math.cos(a), .264*math.cos(t)*math.sin(a), .1+.264*.62*math.sin(t)); m.beam(q(math.pi*k/12), q(math.pi*(k+1)/12), .0035, P['steel'])
    m.done()
    for i in range(16):
        a = i*math.pi/8; tree(.3*math.cos(a), .3*math.sin(a), 0, .045)
    lamp(0, -.36, .1, .4); lamp(.36, 0, .1, .4)

def lm_twin():       # 双子の超高層
    P = pal(); m = Mesh('twin'); m.box(0, 0, 0, .5, .5, .015, P['conc']); m.box(0, 0, .015, .4, .3, .16, P['ribbon'], P['roof'], col=(.66, .64, .62), win=(.04, .045))
    for q in (-1, 1):
        x = q*.105
        m.box(x, 0, .175, .15, .17, .7, P['curtain'], P['conc'], col=(.60, .60, .62), win=(.025, .04)); m.box(x, 0, .875, .12, .12, .2, P['curtain'], P['conc'], col=(.62, .62, .64), win=(.03, .04))
        for a in (-.066, .066):
            m.box(x+a, -.088, .175, .012, .012, .72, P['white'])
        m.box(x+.078, 0, .175, .01, .02, .72, P['white']); m.box(x, 0, 1.075, .08, .08, .05, P['steel']); m.beam((x, 0, 1.12), (x, 0, 1.22), .004, P['white']); m.ball((x, 0, 1.22), .009, glow('beacon', (1, .08, .05), 1, 14), 8, 6)
    m.box(0, 0, .6, .07, .1, .05, P['glass'], P['white']); m.done()
    for i in range(7): tree(-.2+.066*i, -.21, 0, .045); tree(.22, -.18+.066*i, 0, .045)
    lamp(0, -.26, .15, .6); lamp(.27, 0, .15, .5)

def lm_station():    # 赤れんがの駅舎
    P = pal(); m = Mesh('sta'); br = (.42, .13, .075); m.box(0, 0, 0, .62, .36, .012, P['conc'])
    m.box(0, .03, .012, .52, .16, .17, P['brick'], P['tile'], col=br, win=(.034, .055)); m.gable(0, .03, .182, .52, .16, .06, P['tile'], P['white'])
    for z in (.065, .122, .178): m.box(0, .03, z, .53, .17, .006, P['white'])
    for x in (-.23, .23):
        m.cyl(x, .02, .012, .085, .21, P['brick'], 8, col=br, win=(.034, .055)); m.cyl(x, .02, .222, .092, .012, P['white'], 8); m.ball((x, .02, .234), .082, P['tile'], 16, 10, (1, 1, 1.05), 0, .5); m.cyl(x, .02, .315, .016, .03, P['white'], 10); m.cyl(x, .02, .345, .018, .03, P['brass'], 10, .001)
    m.box(0, -.01, .012, .13, .2, .2, P['brick'], P['tile'], col=br, win=(.034, .06)); m.gable(0, -.01, .212, .13, .2, .08, P['tile'], P['white']); m.box(0, -.112, .012, .07, .006, .06, P['shop']); m.cyl(0, -.02, .28, .02, .001, P['white'])
    for x in (-.17, -.1, .1, .17): m.box(x, -.052, .012, .03, .004, .045, P['shop'])
    m.done(); 
    for x in (-.28, -.2, -.12, .12, .2, .28): tree(x, -.15, 0, .038)
    lamp(-.15, -.18, .1, .35); lamp(.15, -.18, .1, .35)

def lm_airport():    # 管制塔と旅客機
    P = pal(); m = Mesh('air'); asph = mat('asph', (.10, .105, .11), .85, noise=.2)
    m.box(0, 0, 0, .56, .5, .008, asph)
    for i in range(6): m.box(-.22+.088*i, -.16, .008, .05, .008, .0008, P['white'])
    m.box(-.03, .15, .008, .42, .14, .09, P['curtain'], P['white'], col=(.8, .8, .8), win=(.03, .045)); m.box(-.03, .14, .098, .45, .18, .01, P['white'])
    m.cyl(.2, .14, .008, .024, .42, P['white'], 16, .02); m.cyl(.2, .14, .42, .03, .03, P['white'], 16, .06); m.cyl(.2, .14, .45, .06, .05, P['glass'], 16, .068, P['white']); m.cyl(.2, .14, .5, .072, .012, P['white'], 16); m.beam((.2, .14, .51), (.2, .14, .62), .004, P['steel'])
    y, z = -.05, .055
    m.ball((0, y, z), .03, P['white'], 16, 12, (6.6, 1, 1)); bl = mat('livery', (.05, .20, .42), .3, coat=.5)
    for s in (-1, 1):
        m.quad([(.035, y, z-.006), (-.03, y+s*.17, z+.006), (-.06, y+s*.17, z+.006), (-.045, y, z-.006)][::s], P['steel']); m.quad([(-.15, y, z+.01), (-.18, y+s*.07, z+.016), (-.195, y+s*.07, z+.016), (-.185, y, z+.01)][::s], P['steel'])
        m.beam((-.025, y+s*.065, z-.016), (.03, y+s*.065, z-.016), .012, P['white'], 12)
    m.quad([(-.13, y, z+.02), (-.185, y, z+.11), (-.21, y, z+.11), (-.19, y, z+.01)], bl); m.beam((0, y, 0), (0, y, z), .004, P['dark']); m.beam((.12, y, 0), (.12, y, z), .004, P['dark'])
    m.done(); lamp(0, -.2, .12, .5, (.8, .9, 1)); lamp(.2, .0, .15, .3)

def lm_garden():     # 大温室の植物園
    P = pal(); m = Mesh('garden'); gl = mat('ghouse', (.45, .72, .66), .07, .25, emit=(.6, 1, .6), emit_s=.9 if lib.NIGHT else 0)
    m.box(0, 0, 0, .54, .54, .012, P['green']); m.box(0, -.1, .012, .06, .34, .003, P['conc']); m.box(.1, -.1, .012, .3, .05, .003, P['conc'])
    for x, y, r in ((0, .08, .17), (-.17, .06, .1), (.17, .06, .1)):
        m.cyl(x, y, .012, r, .06, gl, 28); m.ball((x, y, .072), r, gl, 28, 14, (1, 1, .95), 0, .5); m.cyl(x, y, .07, r+.006, .008, P['white'], 28)
        for i in range(6):
            a = math.pi*i/6
            for k in range(12):
                q = lambda t: (x+(r+.002)*math.cos(t)*math.cos(a), y+(r+.002)*math.cos(t)*math.sin(a), .072+(r+.002)*.95*math.sin(t)); m.beam(q(math.pi*k/12), q(math.pi*(k+1)/12), .003, P['white'])
    fl = [mat('fl%d' % i, c, .8, noise=.4, nscale=90) for i, c in enumerate([(.75, .12, .2), (.85, .55, .1), (.55, .25, .65)])]
    for i in range(6): m.box(-.2+.03*(i % 3), -.12-.05*(i//3), .012, .026, .04, .012, fl[i % 3]); m.box(.1+.04*(i % 3), -.2+.0*(i//3), .012, .03, .05, .012, fl[(i+1) % 3])
    m.done()
    for i in range(22): tree(random.uniform(-.25, .25), random.choice([-.24, .24, -.2]), .012, .05)
    lamp(0, -.2, .15, .4, (.8, 1, .7))

def lm_market():     # 大提灯の門前市
    P = pal(); m = Mesh('mkt'); verm = mat('verm', (.55, .07, .03), .5); m.box(0, 0, 0, .56, .46, .012, P['conc'])
    for x in (-.17, -.075, .075, .17): m.cyl(x, .0, .012, .016, .2, verm, 14); m.cyl(x, .1, .012, .016, .2, verm, 14)
    m.box(0, .05, .2, .42, .17, .02, verm); m.box(0, .05, .22, .40, .15, .045, P['white']); m.box(0, .05, .262, .44, .2, .014, verm)
    m.gable(0, .05, .276, .46, .26, .11, P['tile'], verm, .03); m.box(0, .05, .378, .5, .02, .018, P['tile'])
    lan = glow('lantern', (.86, .10, .04), .35, 3.2); m.ball((0, -.005, .125), .052, lan, 20, 14, (1, 1, 1.25)); m.cyl(0, -.005, .184, .03, .01, P['dark'], 16); m.cyl(0, -.005, .058, .03, .008, P['dark'], 16)
    sg = [glow('sg0', (.95, .16, .12), .8, 5), glow('sg2', (1, .62, .10), .8, 5), glow('sg3', (.12, .62, .36), .8, 4)]
    for i in range(3):
        for q in (-1, 1): m.box(q*.12, -.1-.045*i, .012, .06, .036, .035, P['shop'], P['wood']); m.box(q*.12, -.1-.045*i, .047, .075, .042, .008, sg[(i+q) % 3])
    m.done(); lamp(0, -.12, .12, .5); 
    for y in (-.18, .0, .15): tree(-.25, y, 0, .055, 3); tree(.25, y, 0, .055, 3)

LANDMARKS = dict(tower=lm_tower, pagoda=lm_pagoda, wheel=lm_wheel, dome=lm_dome, twin=lm_twin, station=lm_station, airport=lm_airport, garden=lm_garden, market=lm_market)

# ---------- 駒（縁起物） ----------
PC = [(.03, .42, .55), (.78, .12, .10), (.85, .55, .08), (.36, .20, .68)]
def base(m, c, i):
    P = pal(); m.cyl(0, 0, 0, .13, .02, P['brass'], 40); m.cyl(0, 0, .02, .118, .018, mat('pc%d' % i, c, .25, .1, coat=1), 40); m.cyl(0, 0, .038, .095, .004, P['brass'], 40)
def token(i):
    P = pal(); m = Mesh('tok'); base(m, PC[i], i); g = 'gloss'; wh = mat('porc', (.90, .88, .84), .18, coat=1); bk = mat('ink', (.02, .02, .025), .25, coat=1); rd = mat('tred', (.68, .04, .03), .2, coat=1); gd = P['brass']
    # 顔はカメラの向き（+x,-y）
    F = lambda f, s, z: ((f+s)/math.sqrt(2), (-f+s)/math.sqrt(2), z)     # f=手前 s=右
    if i == 0:      # 招き猫
        m.ball((0, 0, .13), .09, wh, 28, 18, (1, 1, 1.05)); m.ball(F(.01, 0, .265), .082, wh, 28, 18, (1.05, 1.05, .92))
        for s in (-1, 1):
            e = F(0, s*.05, .325); m.cyl(e[0], e[1], e[2]-.01, .028, .05, wh, 12, .002); e = F(.012, s*.05, .325); m.cyl(e[0], e[1], e[2]-.008, .017, .035, rd, 12, .002)
            m.ball(F(.082, s*.03, .275), .0095, bk, 10, 8, (1, 1, 1.4)); m.ball(F(.085, s*.056, .05), .03, wh, 14, 10)
            for k in (-1, 1): m.beam(F(.082, s*.035, .25+k*.004), F(.07, s*.085, .25+k*.014), .0016, bk)
        m.ball(F(.088, 0, .256), .007, rd, 10, 8); m.cyl(0, 0, .19, .072, .014, mat('collar', PC[0], .3, coat=1), 28); m.ball(F(.078, 0, .188), .017, gd, 14, 10)
        for k in range(5): m.ball(F(.045+.005*k, .075, .18+.035*k), .027, wh, 14, 10)
        m.ball(F(.07, .075, .34), .032, wh, 14, 10); p = F(.092, -.02, .125); m.ball(p, .045, gd, 18, 12, (.75, .75, 1.1))
    elif i == 1:    # だるま
        m.ball((0, 0, .175), .135, rd, 32, 22, (1, 1, 1.02)); f = F(.062, 0, .20); m.ball(f, .086, mat('skin', (.86, .68, .50), .35), 24, 16, (1, 1, .82))
        for s in (-1, 1):
            m.ball(F(.13, s*.032, .212), .022, wh, 14, 10); m.ball(F(.149, s*.031, .212), .011, bk, 10, 8)
            for k in range(6): m.ball(F(.128-.004*k, s*(.02+.011*k), .243+.008*math.sin(k*.6)), .0095, bk, 8, 6); m.ball(F(.133-.007*k, s*(.018+.010*k), .172-.003*k*k*.4), .008, bk, 8, 6)
        m.ball(F(.143, 0, .19), .012, mat('skin', (.86, .68, .50), .35), 10, 8); m.beam(F(.142, -.016, .156), F(.142, .016, .156), .004, rd)
        for s in (-1, 0, 1):
            for k in range(5): m.ball(F(.122-.008*abs(s)-.0045*k*k*.6, s*.045, .108-.014*k), .0075, gd, 8, 6)
    elif i == 2:    # こけし
        wd = mat('kwood', (.82, .58, .33), .3, noise=.12, nscale=14, coat=.7)
        m.cyl(0, 0, .042, .062, .15, wd, 32, .07); m.ball((0, 0, .192), .07, wd, 28, 14, (1, 1, .4), 0, .5); m.ball((0, 0, .285), .088, wd, 28, 20, (1, 1, .95)); m.ball((0, 0, .292), .0905, bk, 28, 20, (1, 1, .97), 0, .32)
        for z, c in ((.055, rd), (.075, gd), (.165, rd), (.18, gd)): m.cyl(0, 0, z, .066+.045*(z-.05), .009, c, 32)
        for s in (-1, 1): m.beam(F(.083, s*.018, .285), F(.074, s*.047, .29), .0035, bk); m.beam(F(.083, s*.016, .305), F(.07, s*.05, .312), .0025, bk); m.ball(F(.072, s*.052, .262), .012, mat('cheek', (.85, .30, .22), .5), 10, 8, (1, 1, .5))
        m.beam(F(.0865, 0, .285), F(.0885, 0, .268), .003, bk); m.ball(F(.086, 0, .252), .007, rd, 8, 6)
        for k in range(6): a = k*math.pi/3; m.ball(F(.068, .019*math.cos(a), .118+.019*math.sin(a)), .0095, rd, 8, 6)
        m.ball(F(.071, 0, .118), .008, gd, 8, 6); m.ball((0, 0, .378), .022, rd, 12, 8)
    else:           # 折り鶴
        pp = mat('paper', (.50, .30, .82), .55); p2 = mat('paper2', (.72, .55, .92), .55); z = .16
        A = lambda f, s, h: F(s*0+f, s, h)
        m.beam((0, 0, .04), (0, 0, .13), .008, gd)
        b = A(0, 0, z+.07); L, R_ = A(.03, -.055, z), A(.03, .055, z); L2, R2 = A(-.03, -.055, z), A(-.03, .055, z); bt = A(0, 0, z-.05)
        for q in ([L, R_, b], [R2, L2, b], [R_, R2, b], [L2, L, b], [R_, L, bt], [L2, R2, bt], [L, L2, bt], [R2, R_, bt]): m.quad(q, pp)
        for f in (1, -1):       # 翼は手前と奥へ
            w = [A(f*.012, -.05, z+.03), A(f*.012, .05, z+.03), A(f*.15, .045, z+.10), A(f*.16, -.012, z+.095)]; m.quad(w, p2 if f > 0 else pp); m.quad([(x, y, zz-.004) for x, y, zz in w][::-1], pp)
        n = A(0, .13, z+.17); m.quad([A(.014, .04, z), A(-.014, .04, z), n], pp); m.quad([A(-.014, .04, z+.02), A(.014, .04, z+.02), n], p2); m.quad([A(.014, .04, z), n, A(.014, .04, z+.03)], p2); m.quad([n, A(.012, .125, z+.16), A(0, .185, z+.135)], p2); m.quad([n, A(-.012, .125, z+.16), A(0, .185, z+.135)], pp)
        t = A(0, -.15, z+.17); m.quad([A(.014, -.04, z), A(-.014, -.04, z), t], pp); m.quad([A(.014, -.04, z), t, A(.014, -.04, z+.03)], p2)
        m.done(); return
    m.done(smooth=True)
