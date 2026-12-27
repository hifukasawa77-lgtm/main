#!/usr/bin/env python3
"""源平争乱記 — 合戦の盤面の素材を、立体から焼く（Blender Cycles・CPU。外部の素材や通信は使わない）

  uv venv v && uv pip install --python v/bin/python bpy numpy pillow      # Python 3.13
  v/bin/python scripts/genpei-media/bake-field.py [--only=名前の先頭,…] [--quick]
  v/bin/python scripts/genpei-media/bake-field.py --pack                  # 1枚ずつの焼き上がりを束ねる

出力: assets/genpei/field/ground.webp（継ぎ目の無い地面 4x3）・props.webp＋props.json（立ちもの）
座標: 1 = マスの大きさ hs。盤の下向き y は、斜めに見下ろすぶん 1/sin(仰角) に伸ばして置く（足元が盤のマスと合う）
光は左上から。gfx.js の陰影と同じ向き
"""
import sys, os, math, json, time
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.join(ROOT, 'assets/genpei/field')
TMP = os.environ.get('FIELD_TMP', '/tmp/genpei-field'); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
ARG = dict((a[2:].split('=') + [''])[:2] for a in sys.argv[1:] if a.startswith('--')); ONLY = [x for x in ARG.get('only', '').split(',') if x]; QUICK = 'quick' in ARG
PX, ELEV = 80, math.radians(50); SE, CE = math.sin(ELEV), math.cos(ELEV); TILE = 512; TL = TILE / PX

def pack():
    from PIL import Image
    names = ['grass', 'grass_dry', 'snow', 'road', 'forest', 'rock', 'mud', 'sand', 'bed', 'leaf', 'soil', 'moss']; g = Image.new('RGB', (TILE * 4, TILE * 3))
    for i, n in enumerate(names): g.paste(Image.open(f'{TMP}/g_{n}.png').convert('RGB'), (i % 4 * TILE, i // 4 * TILE))
    g.save(f'{OUT}/ground.webp', quality=88, method=6)
    L = []
    for f in sorted(os.listdir(TMP)):
        if not f.startswith('p_') or not f.endswith('.png'): continue
        im = Image.open(f'{TMP}/{f}').convert('RGBA'); a = np.array(im); a[..., 3] = np.where(a[..., 3] < 14, 0, a[..., 3]); im = Image.fromarray(a); bb = im.getbbox(); L.append((f[2:-4], im.crop(bb), im.width / 2 - bb[0], json.load(open(f'{TMP}/{f[:-4]}.json'))['ay'] - bb[1]))
    L.sort(key=lambda e: -e[1].height); W, x, y, rh, P, J = 2048, 0, 0, 0, [], {}
    for n, im, ax, ay in L:
        if x + im.width > W: x, y, rh = 0, y + rh + 2, 0
        P.append((im, x, y)); J[n] = [x, y, im.width, im.height, round(ax, 1), round(ay, 1)]; x += im.width + 2; rh = max(rh, im.height)
    o = Image.new('RGBA', (W, y + rh)); [o.paste(im, (a, b)) for im, a, b in P]; o.save(f'{OUT}/props.webp', quality=88, method=6, exact=False)
    json.dump({'px': PX, 's': dict(sorted(J.items()))}, open(f'{OUT}/props.json', 'w'), separators=(',', ':')); print('props', o.size, len(J), [os.path.getsize(f'{OUT}/{f}') // 1024 for f in ('ground.webp', 'props.webp', 'props.json')], 'KB')
if 'pack' in ARG: pack(); sys.exit()

import bpy
from mathutils import noise, Vector
R = np.random.default_rng(1)
def reset(seed):
    global R; R = np.random.default_rng(seed); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 24 if QUICK else 44; s.cycles.use_denoising = True; s.cycles.max_bounces = 6
    s.view_settings.view_transform = 'Standard'; s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; s.cycles.filter_width = 1.1
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background'] if 'Background' in w.node_tree.nodes else w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (0.55, 0.68, 0.9, 1); b.inputs[1].default_value = 1.05
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.7; l.angle = 0.05; l.color = (1, 0.93, 0.80); o = link(bpy.data.objects.new('sun', l)); o.rotation_euler = Vector((0.62, -0.62, -0.92)).to_track_quat('-Z', 'Y').to_euler(); return s
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mat(kind='diff', col=None, rough=0.9, noisec=None, scale=6, moss=0, snow=0, bump=0.0, stretch=(1, 1, 1)):
    """頂点色 Col × むら。moss/snow は上を向いた面に乗る"""
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; N = t.nodes; K = t.links; N.clear(); out = N.new('ShaderNodeOutputMaterial')
    if col is None: a = N.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; c = a.outputs[0]
    else: a = N.new('ShaderNodeRGB'); a.outputs[0].default_value = (*col, 1); c = a.outputs[0]
    def mix(f, x, y, mode='MIX'):
        q = N.new('ShaderNodeMixRGB'); q.blend_type = mode
        for i, v in enumerate((f, x, y)):
            if hasattr(v, 'links'): K.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v if i == 0 else (*v, 1)
        return q.outputs[0]
    co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); K.new(co.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = stretch
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 8; K.new(mp.outputs[0], nz.inputs['Vector'])
    if noisec: rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = 0.36; rp.color_ramp.elements[1].position = 0.64; rp.color_ramp.elements[0].color = (*noisec[0], 1); rp.color_ramp.elements[1].color = (*noisec[1], 1); K.new(nz.outputs[0], rp.inputs[0]); c = mix(1.0, c, rp.outputs[0], 'MULTIPLY')
    if moss or snow:
        g = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); K.new(g.outputs['Normal'], sp.inputs[0]); ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; K.new(nz.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = 0.9; K.new(sp.outputs[2], ad.inputs[2]); r2 = N.new('ShaderNodeValToRGB'); lo = 1.55 - 0.7 * max(moss, snow); r2.color_ramp.elements[0].position = max(0, lo - 0.55); r2.color_ramp.elements[1].position = max(0.02, lo - 0.40); K.new(ad.outputs[0], r2.inputs[0]); c = mix(r2.outputs[0], c, (0.60, 0.65, 0.72) if snow else (0.075, 0.105, 0.03))
    if kind == 'leaf':
        d = N.new('ShaderNodeBsdfDiffuse'); tr = N.new('ShaderNodeBsdfTranslucent'); K.new(c, d.inputs[0]); K.new(c, tr.inputs[0]); s = N.new('ShaderNodeMixShader'); s.inputs[0].default_value = 0.35; K.new(d.outputs[0], s.inputs[1]); K.new(tr.outputs[0], s.inputs[2]); K.new(s.outputs[0], out.inputs[0])
    else:
        p = N.new('ShaderNodeBsdfPrincipled'); K.new(c, p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough
        if bump: bn = N.new('ShaderNodeBump'); bn.inputs['Strength'].default_value = bump; bn.inputs['Distance'].default_value = 0.03; K.new(nz.outputs[0], bn.inputs['Height']); K.new(bn.outputs[0], p.inputs['Normal'])
        K.new(p.outputs[0], out.inputs[0])
    return m
def mesh(V, F, m, col=None, smooth=False):
    me = bpy.data.meshes.new('q'); me.from_pydata([tuple(v) for v in np.asarray(V, float)], [], [tuple(int(i) for i in f) for f in F]); 
    if col is not None: a = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT'); c = np.ones((len(V), 4)); c[:, :3] = col; a.data.foreach_set('color', c.ravel())
    if smooth: me.shade_smooth()
    me.materials.append(m); return link(bpy.data.objects.new('q', me))
def jitter(c, n, a=0.25): return np.clip(np.asarray(c)[None, :] * (1 + (R.random((n, 1)) - 0.5) * 2 * a) * (1 + (R.random((n, 3)) - 0.5) * a * 0.6), 0.002, 1)
def cards(P, U, W, c, m):
    """葉や藁。P=根元 U=伸びる向き W=幅の向き（いずれも n×3）"""
    n = len(P); V = np.stack([P - W * 0.5, P + W * 0.5, P + U * 0.62 + W * 0.42, P + U, P + U * 0.62 - W * 0.42], 1).reshape(-1, 3); i = np.arange(n)[:, None] * 5; return mesh(V, i + np.arange(5)[None, :], m, np.repeat(c, 5, 0))
def unit(v): return v / np.maximum(1e-9, np.linalg.norm(v, axis=1, keepdims=True))
def box(c, s, m, rot=0, tilt=(0, 0)):
    x, y, z = np.array(s) / 2; V = np.array([[a * x, b * y, d * z] for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]); o = mesh(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m); o.location = c; o.rotation_euler = (tilt[0], tilt[1], rot); b = o.modifiers.new('b', 'BEVEL'); b.width = min(s) * 0.12; b.segments = 2; return o
def cyl(a, b, r, m, r2=None, n=10, tip=0):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; r2 = r if r2 is None else r2; t = np.arange(n) / n * math.tau; ring = lambda q, z: np.stack([np.cos(t) * q, np.sin(t) * q, np.full(n, z)], 1); V = np.vstack([ring(r, 0), ring(r2, L), ring(r2 * 0.05, L + tip)]); F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n + (i + 1) % n, 2 * n + i) for i in range(n)]
    o = mesh(V, F, m, smooth=False); o.location = a; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o
def ico(sub): 
    import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1); V = np.array([v.co[:] for v in b.verts]); F = [[v.index for v in f.verts] for f in b.faces]; b.free(); return V, F
def rock(c, s, m, seed, rough=0.34, sub=5):
    V, F = ico(sub); P = []
    for v in V:
        q = Vector(v); d = 1 + rough * (noise.noise(q * 1.1 + Vector((seed, 0, 0))) * 1.1) - rough * 0.8 * abs(noise.noise(q * 2.3 + Vector((0, seed, 0)))); cell = noise.voronoi(q * 1.7 + Vector((seed, seed, 0)))[0][0]; d += (cell - 0.4) * rough * 0.75 + noise.fractal(q * 7, 1, 2, 4) * 0.035; P.append(v * d)
    P = np.array(P) * np.array(s); P[:, 2] = np.maximum(P[:, 2], -0.25 * s[2]); o = mesh(P, F, m); o.location = c; o.rotation_euler = (0, 0, seed * 1.7); return o

# ---------- 立ちもの ----------
SEA = {'g': [(0.050, 0.085, 0.022), (0.105, 0.150, 0.035)], 'a': [(0.36, 0.055, 0.018), (0.50, 0.18, 0.025)], 'c': [(0.70, 0.36, 0.42), (0.86, 0.60, 0.63)], 's': [(0.42, 0.46, 0.52), (0.64, 0.68, 0.74)]}
def bark(): return mat(col=(0.105, 0.062, 0.035), noisec=((0.45,) * 3, (1.3,) * 3), scale=9, bump=0.6, stretch=(3, 3, 0.7))
def cedar(H, rad, snow, seed):
    cyl((0, 0, 0), (0, 0, H * 0.94), H * 0.028, bark(), H * 0.008); n = 5200; t = R.random(n) ** 0.72; z = H * (0.13 + 0.85 * t); lay = np.floor(t * 15); a = R.random(n) * math.tau; arm = 0.5 + 0.5 * np.cos(a * 5 + lay * 2.4); rr = rad * (1 - t) ** 0.80 * (0.42 + 0.62 * np.sqrt(R.random(n))) * (0.74 + 0.30 * arm) + 0.02; dz = -((t * 15) % 1) * H * 0.02 - rr * 0.30
    P = np.stack([np.cos(a) * rr, np.sin(a) * rr, z + dz], 1); O = np.stack([np.cos(a), np.sin(a), np.full(n, -0.28)], 1) + (R.random((n, 3)) - 0.5) * 0.8; U = unit(O) * (H * 0.062); W = unit(np.cross(U, R.random((n, 3)) - 0.5)) * H * 0.022
    k = (rr / (rad + 1e-6)) / np.maximum(0.08, (1 - t)); c = jitter((0.045, 0.085, 0.028), n, 0.4) * (0.55 + 0.75 * np.clip(k, 0, 1))[:, None]
    if snow: w = (R.random(n) < 0.50) & (k > 0.45); c[w] = jitter((0.62, 0.67, 0.74), w.sum(), 0.06)
    cards(P, U, W, c, mat('leaf'))
def leafy(H, rad, sea, seed, twist=0.1, blobs=9, trunk=0.045):
    m = bark(); top = np.array([twist * H, twist * 0.4 * H, H * 0.50]); cyl((0, 0, 0), top * 0.55, H * trunk, m, H * trunk * 0.75); cyl(top * 0.55, top, H * trunk * 0.75, m, H * trunk * 0.5); lo, hi = SEA[sea]; core = mat(col=tuple(np.array(lo) * (0.35 if sea != 's' else 0.25)))
    for i in range(blobs):
        a = i * 2.4 + seed; q = 0 if i == 0 else math.sqrt(i / blobs); c = np.array([top[0] + math.cos(a) * rad * 0.66 * q, top[1] + math.sin(a) * rad * 0.66 * q, H * (0.80 - 0.26 * q * q + 0.05 * (R.random() - 0.5))]); s = rad * (0.44 + 0.14 * R.random()) * np.array([1, 1, 0.72]); cyl(top * 0.9, c, H * 0.014, m, H * 0.006, 6)
        if sea != 's': rock(c, s * 0.72, core, seed + i, 0.2, 3)
        n = 1150 if sea != 's' else 420; D = unit(R.normal(size=(n, 3))); P = c + D * s * (0.70 + 0.36 * R.random((n, 1))); U = unit(D * 0.5 + R.normal(size=(n, 3)) * 0.8) * H * 0.052; W = unit(np.cross(U, R.normal(size=(n, 3)))) * H * 0.040; f = np.clip(D[:, 2:3] * 0.5 + 0.5, 0, 1) * R.random((n, 1)) ** 0.6; col = (np.array(lo) * (1 - f) + np.array(hi) * f) * (0.8 + 0.4 * R.random((n, 1))); cards(P, U, W, np.clip(col, 0, 1), mat('leaf'))
def matsu(H, snow, seed):
    """傾いだ赤松。枝先に、平たい葉の雲"""
    m = mat(col=(0.20, 0.085, 0.045), noisec=((0.4,) * 3, (1.3,) * 3), scale=8, bump=0.7); P = [np.array([0, 0, 0.0])]
    for i in range(5): P.append(P[-1] + np.array([math.sin(i * 1.5 + seed) * 0.13 * H, math.cos(i * 1.2 + seed) * 0.05 * H, H * 0.19]))
    for i in range(5): cyl(P[i], P[i + 1], H * 0.045 * (1 - i * 0.14), m, H * 0.045 * (0.86 - i * 0.14))
    for i in range(8):
        a = i * 2.4 + seed; b = P[2 + i % 4]; r = H * (0.36 - 0.05 * (i % 4)); c = b + np.array([math.cos(a) * r, math.sin(a) * r, H * 0.10]) if i > 1 else P[5] + np.array([0.06 * (i - 0.5), 0, 0.04]); cyl(b, c, H * 0.016, m, H * 0.007, 6); n = 1000; D = R.normal(size=(n, 3)); D[:, 2] = np.abs(D[:, 2]); D = unit(D); rad = H * (0.20 + 0.05 * R.random()); Q = c + D * rad * np.array([1, 1, 0.40]) * (0.55 + 0.5 * R.random((n, 1))); U = unit(D + np.array([0, 0, 0.9]) + R.normal(size=(n, 3)) * 0.35) * H * 0.055; W = unit(np.cross(U, R.normal(size=(n, 3)))) * H * 0.013; col = jitter((0.050, 0.088, 0.032), n, 0.4) * (0.55 + 0.7 * D[:, 2:3])
        if snow: w = (D[:, 2] > 0.45) & (R.random(n) < 0.7); col[w] = jitter((0.64, 0.69, 0.76), w.sum(), 0.05)
        cards(Q, U, W, col, mat('leaf'))
def stone(snow, moss=0.35): return mat(col=(0.30, 0.28, 0.245), noisec=((0.42, 0.42, 0.45), (1.15, 1.1, 1.0)), scale=3.2, bump=0.8, moss=0 if snow else moss, snow=0.62 if snow else 0)
def crag(w, h, n, snow, seed, moss=0.22):
    m = stone(snow, moss)
    for i in range(n): a = i * 2.4 + seed; q = math.sqrt((i + 0.2) / n) * w; k = 1 - 0.55 * i / n; rock((math.cos(a) * q, math.sin(a) * q / SE * 0.9, 0), (w * 0.46 * (0.7 + 0.5 * R.random()), w * 0.46, h * k * (0.75 + 0.4 * R.random())), m, seed + i * 3.1, 0.46)
def blades(n, spread, L, wd, cols, lean=0.35, at=None, hexed=0):
    P = np.zeros((n, 3)); a = R.random(n) * math.tau; q = np.sqrt(R.random(n)) * spread; P[:, 0] = np.cos(a) * q; P[:, 1] = np.sin(a) * q / SE
    if at is not None: P[:, :2] += at
    U = np.stack([R.normal(size=n) * lean, R.normal(size=n) * lean, np.ones(n)], 1); U = unit(U) * (L * (0.6 + 0.6 * R.random((n, 1)))); W = unit(np.cross(U, R.normal(size=(n, 3)))) * wd; i = R.integers(0, len(cols), n); cards(P, U, W, np.array(cols)[i] * (0.7 + 0.6 * R.random((n, 1))), mat('leaf'))
WOOD = lambda c=(0.21, 0.125, 0.065): mat(col=c, noisec=((0.5,) * 3, (1.35,) * 3), scale=7, bump=0.35, stretch=(1, 1, 5), rough=0.8)
def thatch(cx, cy, z, lx, ly, h, snow, over=0.0, c=(0.30, 0.215, 0.105)):
    """茅葺きの寄棟。棟は x 向き"""
    m = mat('leaf'); base = mat(col=tuple(np.array(c) * 0.45)); rx = lx * 0.42; V = [(-lx, -ly, z), (lx, -ly, z), (lx, ly, z), (-lx, ly, z), (-rx, 0, z + h), (rx, 0, z + h)]; V = [(a + cx, b + cy, d) for a, b, d in V]; mesh(V, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], base)
    for A, B, C, D in ((0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5, 5), (3, 0, 4, 4)):
        A, B, C, D = (np.array(V[i]) for i in (A, B, C, D)); n = int(4200 * (1 if C is not D else 0.6)); u, v = R.random((n, 1)), R.random((n, 1)); lo = A + (B - A) * u; hi = D + (C - D) * u; P = lo + (hi - lo) * v; nrm = np.cross(B - A, D - A); nrm = nrm / np.linalg.norm(nrm); P = P + nrm * 0.02 * R.random((n, 1)); U = unit(lo - hi + nrm * 0.16) * 0.11 + R.normal(size=(n, 3)) * 0.007; W = unit(np.cross(U, nrm + R.normal(size=(n, 3)) * 0.2)) * 0.013; col = jitter(c, n, 0.4)
        if snow: w = R.random(n) < 0.8; col[w] = jitter((0.62, 0.66, 0.72), w.sum(), 0.04)
        cards(P, U, W, col, m)
    cyl((cx - rx - 0.05, cy, z + h + 0.015), (cx + rx + 0.05, cy, z + h + 0.015), 0.035, mat(col=(0.75, 0.8, 0.86) if snow else (0.13, 0.085, 0.045)))
def hut(lx, ly, hz, snow, rot=0, at=(0, 0), roof=0.42):
    w = WOOD(); p = mat(col=(0.42, 0.34, 0.22), noisec=((0.75,) * 3, (1.1,) * 3), scale=8); x, y = at; box((x, y, 0.05), (lx * 1.8, ly * 1.8, 0.1), WOOD((0.12, 0.08, 0.05))); box((x, y, hz / 2 + 0.1), (lx * 1.55, ly * 1.5, hz), p)
    for i in range(5):
        for s in (-1, 1): cyl((x - lx * 0.8 + i * lx * 0.4, y + s * ly * 0.78, 0), (x - lx * 0.8 + i * lx * 0.4, y + s * ly * 0.78, hz + 0.1), 0.020, w)
    for i in (0.3, 0.75): box((x, y - ly * 0.77, 0.1 + hz * i), (lx * 1.62, 0.02, 0.03), w)
    box((x - lx * 0.2, y - ly * 0.77, 0.1 + hz * 0.38), (lx * 0.36, 0.03, hz * 0.76), mat(col=(0.035, 0.025, 0.018))); thatch(x, y, hz + 0.08, lx * 1.12, ly * 1.22, roof, snow)
def hall(snow):
    """檜皮葺きの殿舎。階と高欄"""
    w = WOOD((0.26, 0.11, 0.06)); box((0, 0, 0.10), (1.36, 0.94, 0.05), WOOD((0.30, 0.20, 0.11))); box((0, 0, 0.30), (0.94, 0.56, 0.36), mat(col=(0.72, 0.66, 0.54)))
    for i in range(6):
        for s in (-1, 1): cyl((-0.6 + i * 0.24, s * 0.40, 0), (-0.6 + i * 0.24, s * 0.40, 0.48), 0.022, w)
    for i in range(3): box((-0.36 + i * 0.36, -0.285, 0.29), (0.2, 0.02, 0.28), mat(col=(0.05, 0.04, 0.03)))
    for i in range(3): box((0, -0.50 - i * 0.05, 0.09 - i * 0.03), (0.34, 0.05, 0.03), w)
    thatch(0, 0, 0.46, 0.84, 0.66, 0.44, snow, c=(0.185, 0.115, 0.066)); box((0, 0, 0.93), (0.80, 0.08, 0.06), mat(col=(0.13, 0.11, 0.10)))
def dirs(d): a = [(0.866 / 2, -0.75), (-0.866 / 2, -0.75), (-0.866, 0), (-0.866 / 2, 0.75), (0.866 / 2, 0.75), (0.866, 0)][d]; return np.array([a[0], -a[1] / SE])   # 盤の上向き・右から反時計回り。半マスぶん
def along(d, over=0.03): e = dirs(d); L = np.linalg.norm(e); u = e / L; return e, L + over, u, np.array([-u[1], u[0]]), math.atan2(u[1], u[0])
def tsuiji(d, snow):
    e, L, u, v, a = along(d); c = u * L / 2; box((*c, 0.05), (L, 0.27, 0.12), stone(0, 0.1), a); box((*c, 0.38), (L, 0.18, 0.62), mat(col=(0.70, 0.63, 0.50), noisec=((0.72, 0.70, 0.66), (1.12,) * 3), scale=4, bump=0.2), a)
    for i in range(5): box((*c, 0.20 + i * 0.095), (L, 0.186, 0.008), mat(col=(0.66, 0.62, 0.52)), a)
    k = mat(col=(0.115, 0.108, 0.100), noisec=((0.6,) * 3, (1.4,) * 3), scale=9, rough=0.7, snow=0.8 if snow else 0); n = max(3, int(L / 0.075))
    for s in (-1, 1):
        q = [np.array([*(u * t + v * s * w), z]) for t in (0, L) for w, z in ((0, 0.80), (0.165, 0.70))]; mesh([q[0], q[2], q[3], q[1]], [(0, 1, 2, 3)], k)
        for i in range(n): t = (i + 0.5) / n * L; cyl((*(u * t), 0.81), (*(u * t + v * s * 0.175), 0.70), 0.017, k, n=8)
    cyl((0, 0, 0.83), (*(u * L), 0.83), 0.036, k)
def fence(d, tall, dense, snow, seed):
    e, L, u, v, a = along(d, 0); m = WOOD((0.23, 0.15, 0.085)); t2 = mat(col=(0.46, 0.34, 0.20)); n = int(L / dense)
    for i in range(n): p = u * (i + 0.5) * L / n + v * (R.random() - 0.5) * 0.03; h = tall * (0.9 + 0.2 * R.random()); r = min(dense * 0.44, 0.052) * (0.85 + 0.25 * R.random()); lean = (R.random(2) - 0.5) * 0.05; cyl((*p, 0), (p[0] + lean[0], p[1] + lean[1], h), r, m, r * 0.92, 9); cyl((p[0] + lean[0], p[1] + lean[1], h), (p[0] + lean[0], p[1] + lean[1], h + 0.01), r * 0.92, mat(col=(0.8, 0.85, 0.9)) if snow else t2, r * 0.9, 9, 0.10)
    for z in (0.32, 0.72): cyl((*(v * 0.05), tall * z), (*(u * L + v * 0.05), tall * z), 0.022, m); cyl((*(-v * 0.05), tall * z), (*(u * L - v * 0.05), tall * z), 0.022, m)
def gate(snow, seed):
    """塀は上下に走り、道は左右に抜ける。棟は y 向き"""
    m = WOOD((0.17, 0.085, 0.045)); y = 0.62 / SE
    for s in (-1, 1): box((0, s * y, 0.44), (0.13, 0.13, 0.88), m); box((0.26, s * y, 0.36), (0.09, 0.09, 0.72), m); box((0.13, s * y, 0.62), (0.32, 0.05, 0.07), m)
    box((0, 0, 0.80), (0.12, 2 * y + 0.3, 0.13), m); box((0, 0, 0.68), (0.07, 2 * y, 0.07), m)
    for s in (-1, 1): box((0.24, s * (y - 0.05), 0.34), (0.52, 0.04, 0.62), WOOD((0.24, 0.15, 0.08)), s * 0.12)
    o0 = set(bpy.data.objects); thatch(0, 0, 0.86, y + 0.16, 0.36, 0.30, snow, c=(0.15, 0.105, 0.07)); new = [o for o in bpy.data.objects if o not in o0]
    for o in new: o.rotation_euler = (0, 0, math.pi / 2)
    c = [o for o in new if len(o.data.vertices) == 30]
    for o in c: o.location = (0, -o.location.x if o.location.x else 0, o.location.z); o.rotation_euler = (-math.pi / 2, 0, 0); o.location = (0, -(y + 0.16) * 0.42 - 0.05, 1.175)
    for o in c: o.rotation_euler = Vector((0, 1, 0)).to_track_quat('Z', 'Y').to_euler()
def bridge(snow):
    m = WOOD((0.27, 0.175, 0.10)); r = WOOD((0.33, 0.10, 0.05)); L, n = 1.12, 30; H = lambda t: 0.10 + 0.20 * (1 - t * t)
    for i in range(n): t = -1 + 2 * (i + 0.5) / n; box((t * L, 0, H(t)), (2 * L / n * 0.92, 0.86, 0.045), mat(col=tuple(np.array((0.56, 0.60, 0.66) if snow else (0.29, 0.20, 0.12)) * (0.8 + 0.4 * R.random())), noisec=((0.7,) * 3, (1.15,) * 3), scale=9, stretch=(3, 0.5, 1)), 0, (0, 0.36 * t))
    for s in (-1, 1):
        y = s * 0.44; T = np.linspace(-1, 1, 13)
        for a, b in zip(T[:-1], T[1:]): 
            for z in (0.30, 0.18): cyl((a * L, y, H(a) + z), (b * L, y, H(b) + z), 0.022 if z > 0.2 else 0.014, r, n=8)
        for t in np.linspace(-1, 1, 7): cyl((t * L, y, H(t) - 0.02), (t * L, y, H(t) + 0.36), 0.030, r, n=8, tip=0.04)
        for t in (-0.55, 0, 0.55): cyl((t * L, y * 0.9, -0.3), (t * L, y * 0.9, H(t)), 0.045, m)
def sakamogi(snow):
    m = WOOD((0.20, 0.13, 0.08))
    for i in range(7):
        y = (-0.72 + i * 0.24) / SE; q = (R.random() - 0.5) * 0.1; cyl((0.30 + q, y, 0), (-0.34 + q, y + 0.10, 0.52), 0.035, m, 0.022, 8, 0.09); cyl((-0.22 + q, y + 0.05, 0), (0.24 + q, y - 0.06, 0.44), 0.030, m, 0.02, 8, 0.08)
        for j in range(4): t = 0.45 + j * 0.14; b = np.array([0.30 + q - 0.64 * t, y + 0.10 * t, 0.52 * t]); cyl(b, b + np.array([-0.12, (j % 2 - 0.5) * 0.36, 0.12]), 0.012, m, 0.004, 5)
    cyl((0, -0.86 / SE, 0.2), (0, 0.80 / SE, 0.2), 0.032, m)
def paddy(kind, seed):
    """一枚のマスに、畦で区切った田を並べる"""
    soil = mat(col=(0.24, 0.175, 0.095), noisec=((0.6,) * 3, (1.3,) * 3), scale=5, bump=0.7); inside = lambda x, y: abs(x) < 0.80 and abs(y) * 0.5 + abs(x) * 0.866 * 0.62 < 0.80; cells = []; ys = [-0.86, -0.42, 0.02, 0.45, 0.88]
    for j in range(4):
        y0, y1 = ys[j], ys[j + 1]; half = 0.82 if j in (1, 2) else 0.50; n = 3 if j in (1, 2) else 2; cut = np.linspace(-half, half, n + 1); cut[1:-1] += (R.random(n - 1) - 0.5) * 0.16
        for a, b in zip(cut[:-1], cut[1:]): cells.append((a, b, y0, y1))
    for a, b, y0, y1 in cells:
        Y0, Y1 = y0 / SE, y1 / SE
        for p, q in (((a, Y0), (b, Y0)), ((a, Y1), (b, Y1)), ((a, Y0), (a, Y1)), ((b, Y0), (b, Y1))): box(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.02 + R.random() * 0.012), (abs(q[0] - p[0]) + 0.06, abs(q[1] - p[1]) + 0.06, 0.08), soil)
        w = kind == 'g'; box(((a + b) / 2, (Y0 + Y1) / 2, 0.012), (b - a, Y1 - Y0, 0.02), mat(col=(0.085, 0.125, 0.085) if w else (0.17, 0.125, 0.07) if kind != 's' else (0.66, 0.70, 0.76), rough=0.3 if w else 0.95)); nx, ny = int((b - a) / (0.066 if w else 0.050)), int((Y1 - Y0) / (0.090 if w else 0.062)); G = np.array([(a + 0.05 + (i + 0.5) * (b - a - 0.1) / nx, Y0 + 0.05 + (k + 0.5) * (Y1 - Y0 - 0.1) / ny) for i in range(nx) for k in range(ny)]); per = {'g': 6, 'r': 13, 's': 4}[kind]; n = len(G) * per; P = np.zeros((n, 3)); P[:, :2] = np.repeat(G, per, 0) + R.normal(size=(n, 2)) * 0.010; P[:, 2] = 0.02; h = {'g': 0.085, 'r': 0.17, 's': 0.045}[kind]; U = unit(np.stack([R.normal(size=n) * 0.4 + (0.35 if kind == 'r' else 0), R.normal(size=n) * 0.4, np.ones(n)], 1)) * h * (0.7 + 0.5 * R.random((n, 1))); W = unit(np.cross(U, R.normal(size=(n, 3)))) * 0.011; cards(P, U, W, jitter({'g': (0.21, 0.34, 0.055), 'r': (0.50, 0.345, 0.085), 's': (0.30, 0.235, 0.13)}[kind] if not (kind == 'r' and (len(cells) + int(a * 9)) % 4 == 0) else (0.40, 0.33, 0.09), n, 0.3), mat('leaf'))
def berm(snow, seed):
    n = 60; X, Y = np.meshgrid(np.linspace(-0.62, 0.62, n), np.linspace(-0.98, 0.98, n)); Z = np.clip(0.42 - np.abs(X) * 0.86, 0, 0.27) * np.clip((0.98 - np.abs(Y)) * 5, 0, 1); Z += np.array([noise.fractal(Vector((x * 3, y * 3, seed)), 1, 2, 4) for x, y in zip(X.ravel(), Y.ravel())]).reshape(X.shape) * 0.05 * (Z > 0.01); V = np.stack([X.ravel(), Y.ravel() / SE, Z.ravel() - 0.015], 1); F = [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(n - 1) for i in range(n - 1)]; mesh(V, F, mat(col=(0.20, 0.135, 0.075), noisec=((0.55,) * 3, (1.3,) * 3), scale=6, bump=0.8, snow=0.75 if snow else 0), smooth=True)
def yagura(snow):
    m = WOOD(); 
    for x in (-0.26, 0.26):
        for y in (-0.26, 0.26): cyl((x * 1.15, y * 1.15, 0), (x, y, 1.05), 0.035, m)
    for z in (0.3, 0.65):
        for s in (-1, 1): cyl((-0.29, s * 0.29, z), (0.29, s * 0.29, z + 0.28), 0.018, m); cyl((s * 0.29, -0.29, z + 0.28), (s * 0.29, 0.29, z), 0.018, m)
    box((0, 0, 1.05), (0.74, 0.74, 0.05), m); 
    for s in (-1, 1): box((0, s * 0.35, 1.18), (0.74, 0.03, 0.22), WOOD((0.28, 0.19, 0.11))); box((s * 0.35, 0, 1.18), (0.03, 0.74, 0.22), WOOD((0.28, 0.19, 0.11)))
    for x in (-0.3, 0.3):
        for y in (-0.3, 0.3): cyl((x, y, 1.05), (x, y, 1.55), 0.022, m)
    thatch(0, 0, 1.52, 0.52, 0.48, 0.30, snow)
def pebbles(n, spread, r, snow):
    for i in range(n): a = R.random() * math.tau; q = math.sqrt(R.random()) * spread; s = r * (0.5 + R.random()); rock((math.cos(a) * q, math.sin(a) * q / SE, 0), (s, s * 0.9, s * 0.7), stone(snow, 0.15), i * 3.3 + 1, 0.3, 4)
JOBS = {}
for s in ('', 's'):
    for i in range(3): JOBS[f'cedar{s}{i}'] = (2.2, lambda i=i, s=s: cedar(1.45 - i * 0.16, 0.36 + 0.03 * i, s, i)); JOBS[f'crag{s}{i}'] = (3.4, lambda i=i, s=s: crag(0.60 + 0.08 * i, 0.95 + 0.12 * i, 7, s, 3 + i * 5)); JOBS[f'stone{s}{i}'] = (1.8, lambda i=i, s=s: crag(0.16 + 0.10 * i, 0.16 + 0.07 * i, 2 + i, s, 9 + i * 4, 0.55))
    for i in range(2): JOBS[f'matsu{s}{i}'] = (3.6, lambda i=i, s=s: matsu(1.15, s, i * 2 + 1)); JOBS[f'peak{s}{i}'] = (3.8, lambda i=i, s=s: crag(0.86, 1.30 + i * 0.2, 9, s, 21 + i * 7, 0.45)); JOBS[f'berm{s}{i}'] = (3.4, lambda i=i, s=s: berm(s, i * 5 + 2))
    for d in range(6): JOBS[f'tsuiji{s}{d}'] = (3.8, lambda d=d, s=s: tsuiji(d, s)); JOBS[f'pal{s}{d}'] = (3.8, lambda d=d, s=s: fence(d, 0.72, 0.095, s, d)); JOBS[f'saku{s}{d}'] = (3.8, lambda d=d, s=s: fence(d, 0.52, 0.19, s, d + 9))
    JOBS[f'hut{s}0'] = (3.4, lambda s=s: hut(0.52, 0.40, 0.34, s)); JOBS[f'hut{s}1'] = (3.4, lambda s=s: hut(0.42, 0.36, 0.42, s, roof=0.50)); JOBS[f'hall{s}'] = (3.6, lambda s=s: hall(s)); JOBS[f'gate{s}'] = (4.4, lambda s=s: gate(s, 1)); JOBS[f'bridge{s}'] = (4.0, lambda s=s: bridge(s)); JOBS[f'abatis{s}'] = (3.6, lambda s=s: sakamogi(s)); JOBS[f'tower{s}'] = (4.4, lambda s=s: yagura(s))
for sea in 'gacs':
    for i in range(3): JOBS[f'leaf{sea}{i}'] = (2.4, lambda i=i, sea=sea: leafy(1.02 - i * 0.12, 0.40 + i * 0.02, sea, i * 2 + 1))
for sea, c in (('g', [(0.085, 0.14, 0.03), (0.15, 0.20, 0.05)]), ('a', [(0.42, 0.30, 0.12), (0.26, 0.20, 0.08)]), ('s', [(0.42, 0.34, 0.22), (0.72, 0.75, 0.80)])):
    for i in range(2): JOBS[f'reed{sea}{i}'] = (1.8, lambda i=i, c=c: (blades(420, 0.26, 0.46, 0.020, c, 0.16), blades(60, 0.22, 0.60, 0.045, [(0.45, 0.36, 0.22)], 0.10))); JOBS[f'bush{sea}{i}'] = (1.6, lambda i=i, sea=sea: leafy(0.42, 0.24, 'g' if sea == 'g' else 'a' if sea == 'a' else 's', i + 5, 0.02, 5))
for k in 'grs':
    for i in range(2): JOBS[f'paddy{k}{i}'] = (3.2, lambda i=i, k=k: paddy(k, i))

def shoot(name, size, fn, seed):
    s = reset(seed); fn(); g = bpy.data.meshes.new('g'); g.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); g.materials.append(mat(col=(0.16, 0.17, 0.09))); o = link(bpy.data.objects.new('g', g)); o.is_shadow_catcher = True
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = size; co = link(bpy.data.objects.new('c', c)); up = 0.14 * size; f = Vector((0, CE, -SE)); u = Vector((0, SE, CE)); co.location = u * up - f * 20; co.rotation_euler = (math.pi / 2 - ELEV, 0, 0); s.camera = co; n = int(size * PX); s.render.resolution_x = s.render.resolution_y = n; s.render.filepath = f'{TMP}/p_{name}.png'; bpy.ops.render.render(write_still=True); json.dump({'ay': n / 2 + up * PX}, open(f'{TMP}/p_{name}.json', 'w'))

# ---------- 地面（真上から・上下左右がつながる） ----------
def field(beta, seed, lo=1, n=512):
    r = np.random.default_rng(seed); f = np.fft.fft2(r.normal(size=(n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n)); k[0, 0] = 1; a = np.where(k < lo, 0, k ** (-beta)); a[0, 0] = 0; z = np.real(np.fft.ifft2(f * a)); return (z - z.mean()) / z.std()
def ramp(z, cs): z = np.clip(z, 0, 1)[..., None] * (len(cs) - 1); i = np.minimum(z.astype(int), len(cs) - 2); cs = np.array(cs); return cs[i[..., 0]] * (1 - (z - i)) + cs[i[..., 0] + 1] * (z - i)
def sheet(Z, col, rough=0.95):
    n = Z.shape[0]; Z = np.pad(Z, ((8, 9), (8, 9)), mode='wrap'); C = np.pad(col, ((8, 9), (8, 9), (0, 0)), mode='wrap'); N = n + 17; t = (np.arange(N) - 8) / n * TL; X, Y = np.meshgrid(t, t); V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1); i = (np.arange(N - 1)[:, None] * N + np.arange(N - 1)[None, :]).ravel(); mesh(V, np.stack([i, i + 1, i + N + 1, i + N], 1), mat(rough=rough), C.reshape(-1, 3), True)
def wrap(P, *A):
    """端の近くにあるものは、反対側にも置く"""
    out = [[P], *[[a] for a in A]]
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx or dy: Q = P + np.array([dx * TL, dy * TL, 0]); k = (Q[:, 0] > -0.4) & (Q[:, 0] < TL + 0.4) & (Q[:, 1] > -0.4) & (Q[:, 1] < TL + 0.4); out[0].append(Q[k]); [o.append(a[k]) for o, a in zip(out[1:], A)]
    return [np.concatenate(o) for o in out]
def zat(Z, P): n = Z.shape[0]; return Z[(P[:, 1] / TL * n).astype(int) % n, (P[:, 0] / TL * n).astype(int) % n]
def turf(Z, n, L, wd, cols, lean=0.9, mask=None):
    P = np.zeros((n, 3)); P[:, :2] = R.random((n, 2)) * TL
    if mask is not None: P = P[R.random(n) < mask[(P[:, 1] / TL * 512).astype(int) % 512, (P[:, 0] / TL * 512).astype(int) % 512]]
    n = len(P); P[:, 2] = zat(Z, P); U = unit(np.stack([R.normal(size=n) * lean, R.normal(size=n) * lean, np.ones(n) * 0.9], 1)) * L * (0.5 + 0.8 * R.random((n, 1))); W = unit(np.cross(U, R.normal(size=(n, 3)) * 0.3 + np.array([0, 0, 1]))) * wd; c = np.array(cols)[R.integers(0, len(cols), n)] * (0.62 + 0.7 * R.random((n, 1))) * (1 + 0.16 * zat(BIG, P))[:, None]; cards(*wrap(P, U, W, np.clip(c, 0, 1)), mat('leaf'))
def stones(Z, n, r0, r1, c, seed, moss=0):
    V0, F0 = ico(2); Pc = np.zeros((n, 3)); Pc[:, :2] = R.random((n, 2)) * TL; r = r0 + (r1 - r0) * R.random(n) ** 3; Pc[:, 2] = zat(Z, Pc) + r * 0.2; col = np.array(c)[R.integers(0, len(c), n)] * (0.7 + 0.6 * R.random((n, 1))); sh = np.stack([0.7 + 0.6 * R.random(n), 0.7 + 0.6 * R.random(n), 0.4 + 0.3 * R.random(n)], 1) * r[:, None]; Pc, sh, col = wrap(Pc, sh, col); V, F, C = [], [], []
    for i in range(len(Pc)): b = V0 * (1 + 0.22 * np.sin(V0[:, [1, 2, 0]] * (2 + i % 3) + i)); a = i * 1.3; q = np.stack([b[:, 0] * math.cos(a) - b[:, 1] * math.sin(a), b[:, 0] * math.sin(a) + b[:, 1] * math.cos(a), b[:, 2]], 1) if False else b; V.append(q * sh[i] + Pc[i]); F.append(np.array(F0) + i * len(V0)); C.append(np.repeat(col[i][None], len(V0), 0))
    mesh(np.vstack(V), np.vstack(F), mat(rough=0.85), np.vstack(C), True)
def litter(Z, n, s, cols):
    P = np.zeros((n, 3)); P[:, :2] = R.random((n, 2)) * TL; P[:, 2] = zat(Z, P) + 0.01 + 0.02 * R.random(n); a = R.random(n) * math.tau; U = np.stack([np.cos(a), np.sin(a), (R.random(n) - 0.4) * 0.7], 1) * s * (0.6 + 0.7 * R.random((n, 1))); W = np.stack([-np.sin(a), np.cos(a), (R.random(n) - 0.5) * 0.7], 1) * s * 0.62; c = np.array(cols)[R.integers(0, len(cols), n)] * (0.6 + 0.8 * R.random((n, 1))); cards(*wrap(P, U, W, np.clip(c, 0, 1)), mat('leaf'))
BIG = field(1.6, 5, 2)
def ground(name):
    s = reset(abs(hash(name)) % 999 if False else sum(map(ord, name))); fine = field(1.5, 3, 6); mid = field(1.9, 8, 3); G = [(0.095, 0.145, 0.032), (0.135, 0.185, 0.045), (0.075, 0.115, 0.03), (0.19, 0.215, 0.07)]
    if name == 'grass': Z = mid * 0.03; sheet(Z, ramp(fine * 0.2 + 0.5, [(0.05, 0.05, 0.02), (0.10, 0.10, 0.04)])); turf(Z, 74000, 0.13, 0.020, G); litter(Z, 260, 0.045, [(0.75, 0.72, 0.55), (0.72, 0.55, 0.15), (0.5, 0.4, 0.62)])
    elif name == 'grass_dry': Z = mid * 0.03; sheet(Z, ramp(fine * 0.2 + 0.5, [(0.09, 0.062, 0.03), (0.17, 0.12, 0.06)])); turf(Z, 60000, 0.135, 0.018, [(0.33, 0.245, 0.095), (0.25, 0.20, 0.075), (0.18, 0.18, 0.06), (0.40, 0.31, 0.14)])
    elif name == 'snow': Z = mid * 0.05 + fine * 0.012; sheet(Z, ramp(mid * 0.2 + 0.5, [(0.46, 0.51, 0.59), (0.60, 0.63, 0.68)])); turf(Z, 3800, 0.10, 0.014, [(0.34, 0.27, 0.15), (0.24, 0.19, 0.10)], 0.7, np.clip(BIG * 0.5, 0, 1))
    elif name == 'road': Z = mid * 0.025 + fine * 0.016; sheet(Z, ramp(fine * 0.18 + mid * 0.12 + 0.5, [(0.20, 0.135, 0.075), (0.31, 0.22, 0.13), (0.40, 0.30, 0.19)])); stones(Z, 900, 0.012, 0.055, [(0.30, 0.26, 0.21), (0.40, 0.34, 0.26)], 1); turf(Z, 9000, 0.075, 0.014, G[1:], 0.9, np.clip(mid * 0.6 - 0.2, 0, 1))
    elif name == 'forest': Z = mid * 0.05; sheet(Z, ramp(fine * 0.2 + 0.5, [(0.035, 0.028, 0.014), (0.085, 0.062, 0.03)])); litter(Z, 15000, 0.055, [(0.115, 0.066, 0.03), (0.075, 0.05, 0.025), (0.06, 0.075, 0.025)]); turf(Z, 26000, 0.10, 0.018, [(0.045, 0.08, 0.022), (0.06, 0.10, 0.03)], 0.9, np.clip(mid * 0.5 + 0.5, 0, 1)); stones(Z, 60, 0.03, 0.10, [(0.14, 0.14, 0.12)], 2)
    elif name == 'rock': rid = 1 - np.abs(field(1.5, 11, 3)); Z = rid * 0.10 + mid * 0.09 + fine * 0.02; sheet(Z, ramp(rid * 0.35 + fine * 0.12 + 0.3, [(0.10, 0.092, 0.08), (0.21, 0.195, 0.165), (0.31, 0.29, 0.25)])); turf(Z, 9000, 0.08, 0.016, [(0.09, 0.12, 0.035), (0.15, 0.15, 0.06)], 0.9, np.clip(mid - 0.4, 0, 1)); stones(Z, 260, 0.02, 0.10, [(0.24, 0.22, 0.19)], 3)
    elif name == 'mud': Z = mid * 0.05 + fine * 0.012; sheet(Z, ramp(mid * 0.2 + 0.5, [(0.075, 0.060, 0.040), (0.17, 0.135, 0.09)]), 0.45); turf(Z, 16000, 0.12, 0.016, [(0.12, 0.14, 0.045), (0.20, 0.18, 0.08)], 0.7, np.clip(mid * 0.8, 0, 1))
    elif name == 'sand': Z = mid * 0.02 + fine * 0.010 + 0.012 * np.sin(np.arange(512)[:, None] / 512 * math.tau * 22 + mid * 1.6); sheet(Z, ramp(fine * 0.15 + 0.5, [(0.42, 0.34, 0.22), (0.58, 0.49, 0.34)])); stones(Z, 420, 0.008, 0.03, [(0.5, 0.46, 0.38), (0.24, 0.22, 0.2)], 4)
    elif name == 'bed': Z = mid * 0.03; sheet(Z, ramp(fine * 0.2 + 0.5, [(0.10, 0.09, 0.07), (0.20, 0.175, 0.13)])); stones(Z, 5200, 0.022, 0.13, [(0.24, 0.22, 0.19), (0.31, 0.27, 0.21), (0.16, 0.17, 0.17), (0.36, 0.33, 0.28)], 5)
    elif name == 'leaf': Z = mid * 0.04; sheet(Z, ramp(fine * 0.2 + 0.5, [(0.05, 0.035, 0.016), (0.10, 0.07, 0.03)])); litter(Z, 26000, 0.055, [(0.34, 0.075, 0.02), (0.42, 0.20, 0.035), (0.20, 0.09, 0.03), (0.13, 0.10, 0.035)]); turf(Z, 9000, 0.09, 0.016, G, 0.9, np.clip(mid * 0.6, 0, 1))
    elif name == 'soil': Z = mid * 0.03 + fine * 0.02; sheet(Z, ramp(fine * 0.2 + 0.5, [(0.12, 0.078, 0.042), (0.24, 0.165, 0.095)])); stones(Z, 500, 0.012, 0.04, [(0.26, 0.21, 0.16)], 6); turf(Z, 12000, 0.08, 0.015, G, 0.9, np.clip(mid * 0.7, 0, 1))
    elif name == 'moss': Z = mid * 0.05; sheet(Z, ramp(fine * 0.2 + 0.5, [(0.03, 0.04, 0.012), (0.07, 0.085, 0.025)])); turf(Z, 60000, 0.06, 0.018, [(0.075, 0.115, 0.022), (0.11, 0.145, 0.035), (0.06, 0.085, 0.025)], 1.1)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = TL; co = link(bpy.data.objects.new('c', c)); co.location = (TL / 2, TL / 2, 10); s.camera = co; s.render.film_transparent = False; s.cycles.samples = 24 if QUICK else 48; s.render.resolution_x = s.render.resolution_y = TILE; s.render.filepath = f'{TMP}/g_{name}.png'; bpy.ops.render.render(write_still=True)

GN = ['grass', 'grass_dry', 'snow', 'road', 'forest', 'rock', 'mud', 'sand', 'bed', 'leaf', 'soil', 'moss']; part = [int(x) for x in ARG.get('part', '1/1').split('/')]
todo = [(f'g_{n}', lambda n=n: ground(n)) for n in GN] + [(n, lambda n=n, i=i: shoot(n, JOBS[n][0], JOBS[n][1], 100 + i)) for i, n in enumerate(JOBS)]
for i, (n, f) in enumerate(todo):
    if ONLY and not any(n.startswith(o) for o in ONLY): continue
    if i % part[1] != part[0] - 1: continue
    t = time.time(); f(); print('BAKED', n, round(time.time() - t, 1), flush=True)
