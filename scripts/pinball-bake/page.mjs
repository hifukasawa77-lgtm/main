// 焼き込みページの窓口（Playwright から呼ぶ）。
import { FLASHERS, FLIPPER_FRAMES, LAMPS, CHEVRONS, PLUNGER_FRAMES } from '../../assets/pinball/layout.mjs';
import { BUMPERS, POSTS, SLINGS, TARGETS } from '../../assets/pinball/engine.mjs';
import { project } from '../../assets/pinball/view.mjs';
import { paintBackdrop } from './art.mjs';
import { box } from './denoise.mjs';
import { Tracer } from './tracer.mjs';

const EXPOSURE = 1.15;
let tracer;
const curve = x => { x = Math.max(0, x) * EXPOSURE; return Math.min(1, (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)); };
const encode = x => x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055;
const tone = x => encode(curve(x));

export const bakeBackdrop = () => save('backdrop.webp', paintBackdrop(), .82);
export function start(scale) { tracer = new Tracer(scale); return [tracer.width, tracer.height]; }
export function artwork(name) { return tracer.art[name].toDataURL('image/webp', .9); }

function canvasOf(w, h) { const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; return [canvas, canvas.getContext('2d')]; }
function toCanvas(w, h, pixel) { const [canvas, c] = canvasOf(w, h), image = c.createImageData(w, h); for (let i = 0; i < w * h; i++) { const [r, g, b, a = 1] = pixel(i); image.data[i * 4] = r * 255 + .5; image.data[i * 4 + 1] = g * 255 + .5; image.data[i * 4 + 2] = b * 255 + .5; image.data[i * 4 + 3] = a * 255 + .5; } c.putImageData(image, 0, 0); return canvas; }
async function save(name, canvas, quality) { const blob = await new Promise(done => canvas.toBlob(done, 'image/webp', quality)); await fetch('/out/' + name, { method: 'PUT', body: blob }); console.info(`${name} ${canvas.width}×${canvas.height} ${Math.round(blob.size / 1024)}KB`); }

/** レンズのにじみ。明るい所だけを2段階にぼかして足す。 */
function bloom(data, w, h, threshold, strength) {
  const out = new Float32Array(w * h * 3);
  for (let c = 0; c < 3; c++) {
    let plane = new Float32Array(w * h); for (let i = 0; i < plane.length; i++) plane[i] = Math.min(6, Math.max(0, data[i * 4 + c] - threshold));
    for (const [radius, weight] of [[tracer.scale * 1.5, 1], [tracer.scale * 4.5, .8]]) { for (let pass = 0; pass < 3; pass++) plane = box(plane, w, h, Math.max(1, Math.round(radius))); for (let i = 0; i < plane.length; i++) out[i * 3 + c] += plane[i] * weight * strength; }
  }
  return out;
}

/** 盤面座標の箱（高さ0〜zまで）が画面で占める画素の範囲 */
function regionOf(x0, y0, x1, y1, z = 24) {
  const points = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].flatMap(([x, y]) => [project(x, y, 0), project(x, y, z)]), s = tracer.scale;
  const left = Math.max(0, Math.floor(Math.min(...points.map(p => p[0])) * s)), top = Math.max(0, Math.floor(Math.min(...points.map(p => p[1])) * s));
  const right = Math.min(tracer.width, Math.ceil(Math.max(...points.map(p => p[0])) * s)), bottom = Math.min(tracer.height, Math.ceil(Math.max(...points.map(p => p[1])) * s));
  return [left, top, right - left, bottom - top];
}

export async function preview(options, exposure = 1) {
  const region = options.region ?? [0, 0, tracer.width, tracer.height], began = performance.now(), data = await tracer.render(options);
  const glow = options.mask ? null : bloom(data, region[2], region[3], 1.2, .1);
  const canvas = toCanvas(region[2], region[3], i => options.mask ? [data[i * 4], data[i * 4], data[i * 4]] : [0, 1, 2].map(c => tone((data[i * 4 + c] + glow[i * 3 + c]) * exposure)));
  return [canvas.toDataURL('image/png'), performance.now() - began];
}

let base = null; // 線形の下地（にじみ込み）と、にじみだけ
async function loadBase() {
  if (base) return base;
  const response = await fetch('/cache/base.bin'); if (!response.ok) throw new Error('先に base を焼いてください');
  const all = new Float32Array(await response.arrayBuffer()), n = tracer.width * tracer.height * 3;
  return base = { light: all.subarray(0, n), glow: all.subarray(n, n * 2) };
}

export async function bakeBase(spp) {
  const { width: w, height: h } = tracer, data = await tracer.render({ spp }), glow = bloom(data, w, h, 1.2, .1), all = new Float32Array(w * h * 6);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) { all[i * 3 + c] = data[i * 4 + c] + glow[i * 3 + c]; all[w * h * 3 + i * 3 + c] = glow[i * 3 + c]; }
  await fetch('/cache/base.bin', { method: 'PUT', body: all.buffer });
  base = { light: all.subarray(0, w * h * 3), glow: all.subarray(w * h * 3) };
  await save('table.webp', toCanvas(w, h, i => [tone(all[i * 3]), tone(all[i * 3 + 1]), tone(all[i * 3 + 2])]), .88);
}

/** 小さい絵を棚に並べて1枚にまとめる。戻り値は名前→[元x,元y,幅,高さ,画面x,画面y,縮小率] */
async function pack(file, sprites, quality, maxWidth = 2048) {
  const order = [...sprites].sort((a, b) => b.canvas.height - a.canvas.height), table = {}; let x = 0, y = 0, shelf = 0, right = 0;
  for (const sprite of order) { const { width, height } = sprite.canvas; if (x + width + 2 > maxWidth) { x = 0; y += shelf + 2; shelf = 0; } sprite.at = [x, y]; x += width + 2; right = Math.max(right, x); shelf = Math.max(shelf, height); }
  const [canvas, c] = canvasOf(right, y + shelf);
  for (const { name, canvas: image, at, region, res } of order) { c.drawImage(image, ...at); table[name] = [...at, image.width, image.height, region[0], region[1], region[2], region[3], res].slice(0, 8); }
  await save(file, canvas, quality);
  return table;
}

function shrink(canvas, res) { if (res === 1) return canvas; const [small, c] = canvasOf(Math.round(canvas.width * res), Math.round(canvas.height * res)); c.imageSmoothingQuality = 'high'; c.drawImage(canvas, 0, 0, small.width, small.height); return small; }

/** 点いた分だけの明るさ（下地との差）。実行時に加算で重ねる。 */
async function lightLayer(name, options, region, res, spp, haze = .16) {
  const { light } = await loadBase(), [x, y, w, h] = region, data = await tracer.render({ ...options, env: 0, gi: 0, region, spp }), glow = bloom(data, w, h, .35, haze);
  const edge = i => { const px = i % w, py = i / w | 0, d = Math.min(px, py, w - 1 - px, h - 1 - py) / (Math.min(w, h) * .16); const t = Math.min(1, d); return t * t * (3 - 2 * t); };
  const canvas = toCanvas(w, h, i => { const k = edge(i), j = ((y + (i / w | 0)) * tracer.width + x + i % w) * 3; return [0, 1, 2].map(c => Math.max(0, tone(light[j + c] + (data[i * 4 + c] + glow[i * 3 + c]) * k) - tone(light[j + c]))); });
  return { name, canvas: shrink(canvas, res), region, res };
}

export async function bakeLights(spp) {
  const sprites = [];
  for (const lamp of FLASHERS) { const { reach } = lamp; sprites.push(await lightLayer(lamp.id, { light: lamp }, regionOf(lamp.x - reach, lamp.y - reach, lamp.x + reach, lamp.y + reach), lamp.id.startsWith('dome') ? .5 : .75, lamp.id.startsWith('dome') ? spp / 3 : spp)); }
  for (const lamp of LAMPS) { const reach = lamp.kind === 'wide' ? lamp.r + 22 : lamp.r + 17; sprites.push(await lightLayer(lamp.id, { lamp }, regionOf(lamp.x - reach, lamp.y - reach, lamp.x + reach, lamp.y + reach, 0), 1, spp / 2, .09)); }
  for (const [i, lamp] of CHEVRONS.entries()) sprites.push(await lightLayer('lane' + i, { lamp: { ...lamp, kind: 'chevron', color: i > 6 ? [1, .68, .24] : [.35, .85, 1] } }, regionOf(lamp.x - 22, lamp.y - 18, lamp.x + 22, lamp.y + 24, 0), 1, spp / 2));
  return pack('lights.webp', sprites, .86);
}

/** 動く部品。下地と同じ照明で、その部品の周りだけを焼き直した不透明の絵。 */
export async function bakeParts(spp) {
  const { glow } = await loadBase(), sprites = [];
  const part = async (name, options, region) => { const [x, y, w, h] = region, data = await tracer.render({ ...options, region, spp }); sprites.push({ name, region, res: 1, canvas: toCanvas(w, h, i => { const j = ((y + (i / w | 0)) * tracer.width + x + i % w) * 3; return [0, 1, 2].map(c => tone(data[i * 4 + c] + glow[j + c])); }) }); };
  const rest = [.32, Math.PI - .32];
  for (let side = 0; side < 2; side++) for (let i = 1; i < FLIPPER_FRAMES; i++) { const flip = [...rest], swing = .9 * i / (FLIPPER_FRAMES - 1); flip[side] += side ? swing : -swing; await part(`flip${side}_${i}`, { flip }, side ? regionOf(242, 556, 340, 646, 16) : regionOf(140, 556, 238, 646, 16)); }
  for (let i = 0; i < 4; i++) { const targets = [21, 21, 21, 21]; targets[i] = .5; const [x1, y1, x2, y2] = TARGETS[i]; await part('down' + i, { targets }, regionOf(Math.min(x1, x2) - 10, y1 - 10, Math.max(x1, x2) + 10, y2 + 10, 23)); }
  for (let i = 0; i < 3; i++) { const ring = [0, 0, 0]; ring[i] = 1; const { x, y, radius } = BUMPERS[i]; await part('ring' + i, { ring }, regionOf(x - radius - 5, y - 12, x + radius + 5, y + radius + 6, 18)); }
  for (let i = 0; i < 2; i++) { const kick = [0, 0]; kick[i] = 1; const [x1, y1, x2, y2] = SLINGS[i]; await part('kick' + i, { kick }, regionOf(Math.min(x1, x2) - 8, y1 - 10, Math.max(x1, x2) + 8, y2 + 8, 14)); }
  for (let i = 1; i < PLUNGER_FRAMES; i++) await part('plunger' + i, { plunger: i / (PLUNGER_FRAMES - 1) }, regionOf(434, 646, 465, 694, 15));
  return pack('parts.webp', sprites, .9);
}

/** 球より手前にある部品の形。球の絵をこの形に切り欠いて、下や裏を通るように見せる。 */
export async function bakeMasks() {
  const regions = [null, regionOf(0, 500, 436, 716), ...SLINGS.map(([x1, y1, x2, y2], i) => regionOf(Math.min(x1, x2) - (i ? 12 : 30), y1 - 12, Math.max(x1, x2) + (i ? 30 : 12), y2 + 12)), ...BUMPERS.map(b => regionOf(b.x - b.radius - 5, b.y - b.radius - 5, b.x + b.radius + 5, b.y + b.radius + 5, 30)),
    ...TARGETS.map(([x1, y1, x2, y2]) => regionOf(Math.min(x1, x2) - 8, y1 - 8, Math.max(x1, x2) + 8, y2 + 8)), regionOf(20, 500, 156, 612, 18), regionOf(322, 484, 438, 612, 18), ...POSTS.map(([x, y, r]) => regionOf(x - r - 3, y - r - 3, x + r + 3, y + r + 3))];
  const names = [null, 'apron', 'plate0', 'plate1', 'bumper0', 'bumper1', 'bumper2', 'target0', 'target1', 'target2', 'target3', 'guide0', 'guide1', 'post0', 'post1', 'post2', 'post3'], sprites = [];
  for (let id = 1; id < names.length; id++) { const region = regions[id], data = await tracer.render({ mask: id, region, spp: 32 }); sprites.push({ name: names[id], region, res: 1, canvas: shrink(toCanvas(region[2], region[3], i => [1, 1, 1, data[i * 4]]), .5) }); }
  return pack('masks.webp', sprites, 1, 1024);
}
