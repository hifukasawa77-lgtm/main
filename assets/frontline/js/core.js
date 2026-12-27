// 共通の道具: 数学・乱数・雑音・設定・保存・入力
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function RNG(s) { s = (s | 0) || 1; const f = () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.i = n => Math.floor(f() * n); f.pick = a => a[Math.floor(f() * a.length)]; return f; }
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
function h2(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
export function noise2(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), u), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), u), v); }
export function fbm(x, y, o = 4) { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= .5; } return s / n; }

// ---- 設定と保存（この端末の localStorage だけ） ----
const KEY = 'frontline_zero_v2';
const RANKS = [0, 400, 1100, 2100, 3500, 5400, 7900, 11000, 15000, 20000];
export const RANK_NAMES = [['二等兵', 'Private'], ['一等兵', 'Private 1st Class'], ['上等兵', 'Lance Corporal'], ['伍長', 'Corporal'], ['軍曹', 'Sergeant'], ['曹長', 'Staff Sergeant'], ['少尉', '2nd Lieutenant'], ['中尉', '1st Lieutenant'], ['大尉', 'Captain'], ['少佐', 'Major']];
export const defaults = () => ({
  v: 2, xp: 0, ch: 0, diff: 1, flags: {}, logs: [], medals: {}, best: {}, cls: 'assault', load: {}, endings: [],
  stat: { kills: 0, heads: 0, deaths: 0, shots: 0, hits: 0, caps: 0, revives: 0, tanks: 0, wins: 0, stealth: 0 },
  set: { sens: 1, music: .7, sfx: .9, q: 'auto', fov: 75, invert: false, lang: 'ja', shake: 1, crouchToggle: true, subs: true }
});
const num = (v, d, a, b) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
export function sanitize(o) { // 壊れた保存でも必ず遊べる形へ直す
  const d = defaults(); if (!o || typeof o !== 'object') return d;
  d.xp = Math.floor(num(o.xp, 0, 0, 1e7)); d.ch = Math.floor(num(o.ch, 0, 0, 6)); d.diff = Math.floor(num(o.diff, 1, 0, 3));
  if (['assault', 'medic', 'engineer', 'recon'].includes(o.cls)) d.cls = o.cls;
  if (o.flags && typeof o.flags === 'object') for (const k of ['relay', 'convoy', 'sacrifice', 'final', 'ilsa']) if (typeof o.flags[k] === 'string') d.flags[k] = o.flags[k].slice(0, 16);
  if (Array.isArray(o.logs)) d.logs = [...new Set(o.logs.filter(x => Number.isInteger(x) && x >= 0 && x < 12))];
  if (Array.isArray(o.endings)) d.endings = [...new Set(o.endings.filter(x => ['A', 'B', 'C'].includes(x)))];
  if (o.medals && typeof o.medals === 'object') for (const k of Object.keys(o.medals).slice(0, 40)) if (/^[a-z0-9_]{1,20}$/.test(k) && o.medals[k] === true) d.medals[k] = true;
  if (o.best && typeof o.best === 'object') for (const k of ['0', '1', '2', '3', '4', '5']) if (['S', 'A', 'B', 'C'].includes(o.best[k])) d.best[k] = o.best[k];
  if (o.load && typeof o.load === 'object') for (const c of ['assault', 'medic', 'engineer', 'recon']) { const l = o.load[c]; if (l && typeof l === 'object') d.load[c] = { w: idOf(l.w), optic: idOf(l.optic), barrel: idOf(l.barrel), mag: idOf(l.mag) }; }
  for (const k in d.stat) d.stat[k] = Math.floor(num(o.stat && o.stat[k], 0, 0, 1e9));
  const s = o.set || {}; d.set.sens = num(s.sens, 1, .1, 4); d.set.music = num(s.music, .7, 0, 1); d.set.sfx = num(s.sfx, .9, 0, 1); d.set.fov = num(s.fov, 75, 55, 100); d.set.shake = num(s.shake, 1, 0, 1);
  if (['auto', 'low', 'mid', 'high'].includes(s.q)) d.set.q = s.q; if (['ja', 'en'].includes(s.lang)) d.set.lang = s.lang; for (const k of ['invert', 'crouchToggle', 'subs']) if (typeof s[k] === 'boolean') d.set[k] = s[k];
  return d;
}
export let save = defaults();
export let saveOK = true;
function idOf(v) { v = String(v || ''); return /^[a-z0-9]{1,12}$/.test(v) && !(v in {}) ? v : ''; }
export function loadSave() { try { save = sanitize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { save = defaults(); } return save; }
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); saveOK = true; } catch (e) { saveOK = false; } }
export function resetSave() { const s = save.set; save = defaults(); save.set = s; store(); return save; }
export const rankOf = xp => { let r = 0; while (r < 9 && xp >= RANKS[r + 1]) r++; return r; };
export const rankSpan = r => [RANKS[r], RANKS[Math.min(9, r + 1)]];
export const T = (ja, en) => save.set.lang === 'en' ? (en ?? ja) : ja;

// ---- 入力（キー・マウス・パッド・タッチを1つの形へ） ----
export const input = {
  keys: new Set(), hit: new Set(), mx: 0, my: 0, fire: false, ads: false, fireHit: false, wheel: 0, locked: false, touch: false,
  tmove: { x: 0, y: 0 }, tfire: false, tads: false, pad: null, enabled: false,
  down(...k) { return k.some(c => this.keys.has(c)); }, pressed(...k) { return k.some(c => this.hit.has(c)); },
  frame() { this.hit.clear(); this.mx = this.my = 0; this.fireHit = false; this.wheel = 0; },
  clear() { this.keys.clear(); this.fire = this.ads = this.tfire = this.tads = false; this.tmove.x = this.tmove.y = 0; }
};
export function bindInput(canvas) {
  addEventListener('keydown', e => { if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (!e.repeat) { input.hit.add(e.code); input.keys.add(e.code); } if (input.enabled && /^(Space|Tab|Arrow|Key[QEFGRZXCVTBM]|Digit|Control|Shift|Alt)/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => input.keys.delete(e.code));
  addEventListener('blur', () => input.clear());
  canvas.addEventListener('mousedown', e => { if (!input.enabled) return; if (!input.locked && !input.touch) { lock(canvas); return; } if (e.button === 0) { input.fire = true; input.fireHit = true; } if (e.button === 2) input.ads = true; });
  addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; if (e.button === 2) input.ads = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => { if (input.locked) { input.mx += clamp(e.movementX, -300, 300); input.my += clamp(e.movementY, -300, 300); } });
  addEventListener('wheel', e => { if (input.enabled) input.wheel += Math.sign(e.deltaY); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { input.locked = document.pointerLockElement === canvas; if (!input.locked) { input.fire = input.ads = false; if (input.onUnlock) input.onUnlock(); } });
}
export function lock(c) { if (input.touch) return; try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
let padPrev = [];
export function pollPad(dt) {
  const p = navigator.getGamepads && [...navigator.getGamepads()].find(q => q && q.connected && q.mapping === 'standard'); if (!p) { input.pad = null; return; }
  const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, b = p.buttons.map(x => x.pressed);
  const map = { 0: 'Space', 1: 'KeyC', 2: 'KeyR', 3: 'KeyX', 4: 'KeyG', 5: 'KeyF', 8: 'KeyM', 9: 'Escape', 10: 'ShiftLeft', 11: 'KeyV', 12: 'KeyB', 13: 'KeyT', 14: 'KeyZ', 15: 'KeyE' };
  for (const i in map) if (b[i] && !padPrev[i]) input.hit.add(map[i]);
  input.pad = { x: dz(p.axes[0]), y: dz(p.axes[1]), fire: p.buttons[7].value > .4, ads: p.buttons[6].value > .4, sprint: b[10], use: b[15] };
  if (input.pad.fire && !padPrev.f) input.fireHit = true; input.mx += dz(p.axes[2]) * 1300 * dt; input.my += dz(p.axes[3]) * 900 * dt; padPrev = b; padPrev.f = input.pad.fire;
}
