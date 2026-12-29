# 街区王の絵を焼くための共通部品（Blender / Cycles）。使い方は bake.py の先頭
import bpy, math, random
import numpy as np
from mathutils import Vector, Matrix

EL = math.radians(40)          # カメラの仰角。assets/block-baron/js/view.js の EL と必ずそろえる
R2 = math.sqrt(2)
NIGHT = False

def reset(night):
    global NIGHT
    NIGHT = night
    MATS.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.cycles.sample_clamp_indirect = 4
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Punchy' if not night else 'AgX - Medium High Contrast'
    s.view_settings.exposure = 0.42 if not night else 0.7
    w = bpy.data.worlds.new('w'); s.world = w
    w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground')
    ramp = nt.nodes.new('ShaderNodeValToRGB'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs[0])
    e = ramp.color_ramp.elements
    if night:
        e[0].color = (.10, .075, .13, 1); e[1].color = (.012, .022, .065, 1); e[1].position = .6; bg.inputs[1].default_value = .9
    else:
        e[0].color = (.95, .88, .80, 1); e[1].color = (.20, .40, .78, 1); e[1].position = .75; bg.inputs[1].default_value = .62
    nt.links.new(ramp.outputs[0], bg.inputs[0]); nt.links.new(bg.outputs[0], out.inputs[0])
    l = bpy.data.lights.new('sun', 'SUN')
    l.energy = .35 if night else 4.2
    l.color = (.55, .68, 1) if night else (1, .90, .76)
    l.angle = math.radians(2.5)
    o = bpy.data.objects.new('sun', l); s.collection.objects.link(o)
    o.rotation_euler = Vector((.62, .85, -1.15)).to_track_quat('-Z', 'Y').to_euler()

def camera(center, units_w, px_w, px_h, target_dy=0.0):
    """真横の見え方が全部の絵で同じになる平行投影。center は画面の中央に来る地面の点"""
    s = bpy.context.scene
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.clip_end = 200
    c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = units_w
    o = bpy.data.objects.new('c', c); s.collection.objects.link(o)
    d = Vector((math.cos(EL)/R2, -math.cos(EL)/R2, math.sin(EL)))   # 注視点からカメラへ
    o.rotation_euler = (math.pi/2 - EL, 0, math.pi/4)
    up = Vector((-math.sin(EL)/R2, math.sin(EL)/R2, math.cos(EL)))
    o.location = Vector(center) + d*60 + up*target_dy
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = px_w, px_h
    s.render.resolution_percentage = 100
    return o

def render(path, samples, transparent=False):
    s = bpy.context.scene
    s.cycles.samples = samples
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ---------- 材質 ----------
MATS = {}
def mat(name, color=(.8, .8, .8), rough=.6, metal=0., emit=None, emit_s=0., noise=0., nscale=30., coat=0., bump=0.):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = emit_s
    if noise or bump:
        tc = nt.nodes.new('ShaderNodeTexCoord'); n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = nscale; n.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        if noise:
            r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
            r.color_ramp.elements[0].color = tuple(c*(1-noise) for c in color)+(1,)
            r.color_ramp.elements[1].color = tuple(min(1, c*(1+noise)) for c in color)+(1,)
            nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
            nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    MATS[name] = m
    return m

def glow(name, color, day=.6, night=6.):
    return mat(name, color, .5, emit=color, emit_s=night*.42 if NIGHT else day*.35)

def facade(name='facade', style='punch', lit=.45, warm=(1, .60, .26)):
    """壁と窓。UVの1マス＝窓1つ。色は頂点の属性 col、部屋の明かりは属性 seed で決まる"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes.new; L = nt.links.new
    b = nt.nodes['Principled BSDF']
    uv = N('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    sep = N('ShaderNodeSeparateXYZ'); L(uv.outputs[0], sep.inputs[0])
    def M(op, a, b_=None, c=None):
        n = N('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, b_, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L(v, n.inputs[i])
        return n.outputs[0]
    fu, fv = M('FRACT', sep.outputs[0]), M('FRACT', sep.outputs[1])
    cu, cv = M('FLOOR', sep.outputs[0]), M('FLOOR', sep.outputs[1])
    x0, x1, y0, y1 = {'punch': (.2, .8, .28, .84), 'ribbon': (.04, .96, .3, .88), 'curtain': (.05, .95, .1, .95)}[style]
    win = M('MULTIPLY', M('MULTIPLY', M('GREATER_THAN', fu, x0), M('LESS_THAN', fu, x1)), M('MULTIPLY', M('GREATER_THAN', fv, y0), M('LESS_THAN', fv, y1)))
    mull = M('LESS_THAN', M('ABSOLUTE', M('SUBTRACT', fu, .5)), .035)        # 窓の桟
    glass = M('MULTIPLY', win, M('SUBTRACT', 1, mull))
    col = N('ShaderNodeAttribute'); col.attribute_name = 'col'
    seed = N('ShaderNodeAttribute'); seed.attribute_name = 'seed'
    comb = N('ShaderNodeCombineXYZ'); L(cu, comb.inputs[0]); L(cv, comb.inputs[1]); L(seed.outputs['Fac'], comb.inputs[2])
    wn = N('ShaderNodeTexWhiteNoise'); L(comb.outputs[0], wn.inputs[0])
    ns = N('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 9; tc = N('ShaderNodeTexCoord'); L(tc.outputs['Object'], ns.inputs['Vector'])
    dirt = N('ShaderNodeMix'); dirt.data_type = 'RGBA'; dirt.blend_type = 'MULTIPLY'; dirt.inputs[0].default_value = .35
    L(col.outputs['Color'], dirt.inputs[6]); L(ns.outputs[0], dirt.inputs[7])
    gl = N('ShaderNodeMix'); gl.data_type = 'RGBA'; gl.inputs[6].default_value = (.035, .075, .12, 1); gl.inputs[7].default_value = (.13, .23, .32, 1); L(wn.outputs[0], gl.inputs[0])
    mix = N('ShaderNodeMix'); mix.data_type = 'RGBA'; L(glass, mix.inputs[0]); L(dirt.outputs[2], mix.inputs[6]); L(gl.outputs[2], mix.inputs[7])
    L(mix.outputs[2], b.inputs['Base Color'])
    L(M('SUBTRACT', .72, M('MULTIPLY', glass, .64)), b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value = .6
    on = M('MULTIPLY', glass, M('LESS_THAN', wn.outputs[0], lit))
    warmth = N('ShaderNodeMix'); warmth.data_type = 'RGBA'; warmth.inputs[6].default_value = (*warm, 1); warmth.inputs[7].default_value = (.70, .85, 1, 1)
    L(M('GREATER_THAN', M('FRACT', M('MULTIPLY', wn.outputs[0], 37.3)), .72), warmth.inputs[0])
    L(warmth.outputs[2], b.inputs['Emission Color'])
    L(M('MULTIPLY', on, M('ADD', .25, M('MULTIPLY', wn.outputs[0], 1.6)) if NIGHT else .03), b.inputs['Emission Strength'])
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .006; bp.invert = True
    L(win, bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    MATS[name] = m
    return m

# ---------- 形 ----------
class Mesh:
    """面をためて最後に1つの物体にする（建物が千棟あっても速い）"""
    def __init__(s, name='m'): s.name = name; s.v = []; s.f = []; s.uv = []; s.mi = []; s.col = []; s.seed = []; s.ms = []
    def m(s, mt):
        if mt not in s.ms: s.ms.append(mt)
        return s.ms.index(mt)
    def quad(s, pts, mt, uv=None, col=(.8, .8, .8), seed=0.):
        i = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(tuple(range(i, i+len(pts))))
        s.uv += uv or [(0.01, 0.01)]*len(pts); s.mi.append(s.m(mt)); s.col += [(*col, 1)]*len(pts); s.seed += [seed]*len(pts)
    def box(s, cx, cy, z, w, d, h, mt, top=None, col=(.8, .8, .8), win=None, seed=None, rot=0., taper=1.):
        """win=(窓の幅, 階の高さ)。top は屋根の材質"""
        seed = random.random()*100 if seed is None else seed
        ca, sa = math.cos(rot), math.sin(rot)
        P = lambda x, y, zz: (cx+x*ca-y*sa, cy+x*sa+y*ca, zz)
        hw, hd = w/2, d/2; b = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
        for i in range(4):
            a, c = b[i], b[(i+1) % 4]; ln = w if i % 2 == 0 else d
            uv = None
            if win:
                nu, nv = max(1, round(ln/win[0])), max(1, round(h/win[1])); o = i*20
                uv = [(o, 0), (o+nu, 0), (o+nu, nv), (o, nv)]
            s.quad([P(*a, z), P(*c, z), P(c[0]*taper, c[1]*taper, z+h), P(a[0]*taper, a[1]*taper, z+h)], mt, uv, col, seed)
        s.quad([P(x*taper, y*taper, z+h) for x, y in b], top or mt, None, col, seed)
    def bottom(s, cx, cy, z, w, d, mt): s.quad([(cx-w/2, cy+d/2, z), (cx+w/2, cy+d/2, z), (cx+w/2, cy-d/2, z), (cx-w/2, cy-d/2, z)], mt)
    def cyl(s, cx, cy, z, r, h, mt, n=20, r2=None, top=None, col=(.8, .8, .8), win=None, seed=None):
        seed = random.random()*100 if seed is None else seed
        r2 = r if r2 is None else r2
        for i in range(n):
            a, c = 2*math.pi*i/n, 2*math.pi*(i+1)/n; uv = None
            if win:
                nv = max(1, round(h/win[1])); k = 2*math.pi*r/win[0]/n
                uv = [(i*k, 0), ((i+1)*k, 0), ((i+1)*k, nv), (i*k, nv)]
            s.quad([(cx+r*math.cos(a), cy+r*math.sin(a), z), (cx+r*math.cos(c), cy+r*math.sin(c), z),
                    (cx+r2*math.cos(c), cy+r2*math.sin(c), z+h), (cx+r2*math.cos(a), cy+r2*math.sin(a), z+h)], mt, uv, col, seed)
        if r2 > 1e-4: s.quad([(cx+r2*math.cos(2*math.pi*i/n), cy+r2*math.sin(2*math.pi*i/n), z+h) for i in range(n)], top or mt, None, col, seed)
    def beam(s, a, b, r, mt, n=6):
        a, b = Vector(a), Vector(b); d = (b-a).normalized()
        u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); w = d.cross(u)
        c = [(u*math.cos(2*math.pi*i/n)+w*math.sin(2*math.pi*i/n))*r for i in range(n)]
        for i in range(n):
            j = (i+1) % n; s.quad([a+c[i], a+c[j], b+c[j], b+c[i]], mt)
    def ball(s, c, r, mt, seg=16, ring=10, sq=(1, 1, 1), lo=0., hi=1., col=(.8, .8, .8)):
        p = lambda i, j: (c[0]+r*sq[0]*math.sin(math.pi*i/ring)*math.cos(2*math.pi*j/seg), c[1]+r*sq[1]*math.sin(math.pi*i/ring)*math.sin(2*math.pi*j/seg), c[2]+r*sq[2]*math.cos(math.pi*i/ring))
        for i in range(ring):
            if i/ring < lo-1e-6 or (i+1)/ring > hi+1e-6: continue
            for j in range(seg):
                s.quad([p(i, j), p(i+1, j), p(i+1, j+1), p(i, j+1)], mt, col=col)
    def gable(s, cx, cy, z, w, d, h, mt, wall=None, over=.02):
        """切妻屋根。棟は x 方向"""
        a, b = w/2+over, d/2+over
        s.quad([(cx-a, cy-b, z), (cx+a, cy-b, z), (cx+a, cy, z+h), (cx-a, cy, z+h)], mt)
        s.quad([(cx+a, cy+b, z), (cx-a, cy+b, z), (cx-a, cy, z+h), (cx+a, cy, z+h)], mt)
        for q in (1, -1): s.quad([(cx+q*w/2, cy-q*d/2, z), (cx+q*w/2, cy+q*d/2, z), (cx+q*w/2, cy, z+h*.92)], wall or mt)
    def hip(s, cx, cy, z, w, h, mt, k=.0, curl=.0):
        """反りのある寄棟（寺の屋根）。k=頂部の大きさの割合"""
        n = 6
        for i in range(n):
            t0, t1 = i/n, (i+1)/n
            f = lambda t: (1-t)*1+t*k; g = lambda t: h*(t**1.7)
            for q in range(4):
                a, b = [(-1, -1), (1, -1), (1, 1), (-1, 1)][q], [(1, -1), (1, 1), (-1, 1), (-1, -1)][q]
                mid = lambda t: ((a[0]+b[0])/2*w/2*f(t), (a[1]+b[1])/2*w/2*f(t))
                A = lambda t, e: (cx+e[0]*w/2*f(t), cy+e[1]*w/2*f(t), z+g(t)+curl*(1-t)**3)
                C = lambda t: (cx+mid(t)[0], cy+mid(t)[1], z+g(t))
                s.quad([A(t0, a), C(t0), C(t1), A(t1, a)], mt); s.quad([C(t0), A(t0, b), A(t1, b), C(t1)], mt)
    def done(s, smooth=False, bevel=0.):
        me = bpy.data.meshes.new(s.name); me.from_pydata(s.v, [], s.f)
        for m in s.ms: me.materials.append(m)
        me.polygons.foreach_set('material_index', s.mi)
        u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array(s.uv, 'f').ravel())
        a = me.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array(s.col, 'f').ravel())
        b = me.attributes.new('seed', 'FLOAT', 'POINT'); b.data.foreach_set('value', np.array(s.seed, 'f'))
        me.update()
        o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o)
        if smooth or bevel:
            import bmesh
            bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
            me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
        if bevel:
            b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'; b.harden_normals = True
        return o

TREES = []
def tree_protos():
    TREES.clear()
    for k, c in enumerate([(.09, .20, .045), (.13, .25, .05), (.06, .16, .05), (.62, .27, .34)]):
        m = Mesh('tree%d' % k); lf = mat('leaf%d' % k, c, .85, noise=.45, nscale=60); br = mat('bark', (.12, .07, .04), .9)
        m.cyl(0, 0, 0, .12, .5, br, 6)
        rnd = random.Random(k)
        for i in range(7):
            m.ball((rnd.uniform(-.28, .28), rnd.uniform(-.28, .28), .75+rnd.uniform(-.2, .35)), rnd.uniform(.28, .42), lf, 9, 6)
        o = m.done(smooth=True); o.hide_render = True; TREES.append(o.data)
def tree(x, y, z=0., s=.06, kind=None):
    o = bpy.data.objects.new('t', TREES[random.choice([0, 0, 1, 1, 2]) if kind is None else kind])
    o.location = (x, y, z); s *= random.uniform(.8, 1.25); o.scale = (s, s, s*random.uniform(.9, 1.2)); o.rotation_euler[2] = random.random()*6
    bpy.context.scene.collection.objects.link(o)

def lamp(x, y, z, e=.25, color=(1, .72, .4), r=.02):
    if not NIGHT: return
    l = bpy.data.lights.new('p', 'POINT'); l.energy = e; l.color = color; l.shadow_soft_size = r
    o = bpy.data.objects.new('p', l); o.location = (x, y, z); bpy.context.scene.collection.objects.link(o)
