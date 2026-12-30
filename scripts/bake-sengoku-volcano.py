#!/usr/bin/env python3
"""bake-sengoku-volcano.py — 噴火の絵（omen-erupt）に重ねる、夕闇の火の山と噴煙を立体から焼く（透過PNG）。
  python bake-sengoku-volcano.py <出力.png> [サンプル数]   依存: pip の bpy（Blender 5 系・Cycles の CPU）
できた絵を VOLCANO=<出力.png> で bake-sengoku-omen.py erupt に渡す。"""
import bpy, sys, math, random
import numpy as np
from mathutils import noise, Vector
out = sys.argv[1]; spp = int(sys.argv[2]) if len(sys.argv) > 2 else 48; random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3
sc.render.resolution_x, sc.render.resolution_y = 1672, 941; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = out
def mesh(n, v, f): m = bpy.data.meshes.new(n); m.from_pydata(v, [], f); m.polygons.foreach_set('use_smooth', [True] * len(f)); o = bpy.data.objects.new(n, m); sc.collection.objects.link(o); return o
def mat(n): m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; return m, t, b
# 山: 谷筋の刻まれた円錐
N, R = 520, 11.
def flow(a, d):
    m = 0
    for b, w, L in ((-1.80, .030, 4.6), (-1.42, .036, 5.6), (-1.08, .020, 3.4), (-2.2, .022, 2.8), (-1.60, .016, 3.0)): m = max(m, max(0, 1 - abs(a - b - .05 * math.sin(d * 1.3 + b * 9) - .022 * math.sin(d * 4.1 + b) - .02 * noise.noise(Vector((d * 3, b * 7, 0)))) / (w * (1.25 - d / L * .5))) * max(0, min(1, (L - d) / 1.2)))
    return m
v, f, lava = [], [], []
for j in range(N + 1):
    for i in range(N + 1):
        x, y = (i / N - .5) * 2 * R, (j / N - .5) * 2 * R; d = math.hypot(x, y); a = math.atan2(y, x)
        g = sum(abs(noise.noise(Vector((a * 7 * 2 ** k, d * .35 * 2 ** k, k)))) / 1.7 ** k for k in range(5)); h = 3.5 * math.exp(-max(0, d - .55) / 3.1) - (max(0, .55 - d) * 1.3); h += -g * .34 * min(1, d / 1.4) * math.exp(-d / 7) + .10 * noise.fractal(Vector((x * 2.6, y * 2.6, 3)), 1, 2, 6) * min(1, d); fl = flow(a, d)
        v.append((x, y, h + .02 * fl)); lava.append(fl if d > .4 else 1)
f = [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(N) for i in range(N)]
o = mesh('cone', v, f); at = o.data.attributes.new('lava', 'FLOAT', 'POINT'); at.data.foreach_set('value', lava); m, t, b = mat('rock'); o.data.materials.append(m); b.inputs['Base Color'].default_value = (.040, .034, .036, 1)
A = t.nodes.new('ShaderNodeAttribute'); A.attribute_name = 'lava'; nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 8; ma = t.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY'; t.links.new(A.outputs['Fac'], ma.inputs[0]); t.links.new(nz.outputs[0], ma.inputs[1]); rp = t.nodes.new('ShaderNodeValToRGB'); e = rp.color_ramp.elements; e[0].position = .16; e[0].color = (0, 0, 0, 1); e[1].position = .60; e[1].color = (1, .62, .20, 1); q = e.new(.30); q.color = (.75, .07, .008, 1); q = e.new(.44); q.color = (1, .24, .03, 1); t.links.new(ma.outputs[0], rp.inputs[0]); t.links.new(rp.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 5
# 噴煙: 玉を積んで一つの面にし、もくもくと膨らませる。東（右）へたなびく
bpy.ops.object.select_all(action='DESELECT'); mb = []
for i in range(900):
    u = random.random() ** .75; z = 3.0 + u * 7.4; w = .32 + u * 1.5 + max(0, u - .55) ** 1.4 * 5.2; a = random.random() * math.tau; r = math.sqrt(random.random()) * w; mb.append((math.cos(a) * r + u ** 2.2 * 4.6, math.sin(a) * r * .8, z + random.uniform(-.2, .2) - max(0, u - .8) * r * .3, .26 + u * .85 * random.uniform(.6, 1.15)))
for i in range(260): u = random.random(); mb.append((3 + u * 12, random.gauss(0, 1.1), 9.2 + u * .9 + random.gauss(0, .55), random.uniform(.55, 1.15)))
def ico(c, r, V, F):
    k = len(V)
    for p in BV: V.append((c[0] + p[0] * r, c[1] + p[1] * r, c[2] + p[2] * r))
    F.extend(tuple(k + i for i in q) for q in BF)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); s = bpy.context.object; BV = [tuple(p.co) for p in s.data.vertices]; BF = [tuple(p.vertices) for p in s.data.polygons]; bpy.data.objects.remove(s)
V, F = [], []
for x, y, z, r in mb: ico((x, y, z), r, V, F)
p = mesh('plume', V, F); rm = p.modifiers.new('r', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = .036; rm.use_smooth_shade = True
for k, (sz, st) in enumerate(((1.05, .50), (.50, .22), (.20, .075), (.10, .035))):
    tx = bpy.data.textures.new(f'n{k}', 'VORONOI' if k < 3 else 'CLOUDS'); tx.noise_scale = sz
    if k == 3: tx.noise_depth = 3
    d = p.modifiers.new(f'd{k}', 'DISPLACE'); d.texture = tx; d.strength = -st if k < 3 else st; d.mid_level = .35 if k < 3 else .5; d.texture_coords = 'GLOBAL'
m, t, b = mat('ash'); p.data.materials.append(m); b.inputs['Base Color'].default_value = (.15, .125, .12, 1); b.inputs['Subsurface Weight'].default_value = .0
# 火口の火と、噴き上がる火の粉（尾を引く弧）
def light(kind, loc, en, col, size=1, rot=None): l = bpy.data.lights.new('l', kind); l.energy = en; l.color = col; (setattr(l, 'shadow_soft_size', size) if kind == 'POINT' else setattr(l, 'angle', .3)); o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = rot or (0, 0, 0); sc.collection.objects.link(o)
for z, en in ((3.35, 900), (4.3, 420)): light('POINT', (0, -1.25, z), en, (1, .30, .07), .35)
light('POINT', (-1.3, -.6, 4.4), 260, (1, .33, .09), .4); light('SUN', (0, 0, 9), .9, (.95, .62, .60), rot=(math.radians(74), 0, math.radians(62))); light('SUN', (0, 0, 9), .34, (.42, .46, .75), rot=(math.radians(52), 0, math.radians(-50)))
V, F = [], []
for i in range(900):
    a = random.gauss(0, .34); s = random.uniform(1.6, 4.6); vx, vz, vy = math.sin(a) * s, math.cos(a) * s, random.uniform(-.6, .1); t0 = random.uniform(.05, 1.25); w = random.uniform(.0025, .008) * random.uniform(.5, 1); k = len(V)
    for j in range(5): T = t0 + j * .022; x, z = vx * T * .62, 3.15 + vz * T * .62 - 1.35 * T * T * .62; V += [(x - w * (1 - j / 9), -.95 + vy * T, z), (x + w * (1 - j / 9), -.95 + vy * T, z + w)]
    F += [(k + 2 * j, k + 2 * j + 1, k + 2 * j + 3, k + 2 * j + 2) for j in range(4)]
s = mesh('spark', V, F); m, t, b = mat('fire'); s.data.materials.append(m); b.inputs['Emission Color'].default_value = (1, .36, .07, 1); b.inputs['Emission Strength'].default_value = 7
c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); o.location = (0, -34, 2.2); o.rotation_euler = (math.radians(90), 0, 0); c.lens = 50; c.sensor_width = 36; c.shift_y = -.02; sc.camera = o
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.055, .05, .085, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
bpy.ops.render.render(write_still=True); print('ok', out)
