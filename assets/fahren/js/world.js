/* ファーレンクエスト: 世界の生成（DOMに触らない純粋ロジック）
   旧版は 25×25 枚の画面を切り替えていた。ここでは同じ配置図から 640×432 マスの
   一続きの世界を決定的に作る（乱数は座標ハッシュだけ＝何度作っても同じ）。 */
(function (root) {
  'use strict';
  const FQ = root.FQ = root.FQ || {};
  // 初版の一続きの世界は 400×275。面積で約2.5倍に広げた（どちらも区画 16 の倍数）
  const TILE = 16, N = 25, W = 640, H = 432, RW = W / N, RH = H / N, CH = 16, OLD = { W: 400, H: 275, RW: 16, RH: 11 };
  const LAYOUT = ['FFFFFFFFFPPPMMMMMOOOOOOOO', 'FFFFFFFFFPPPPMMMMMOOOOOOO', 'FFFFFFFFPPPPPMMMMMOOOOOOO', 'FFFFFFFPPPPPPMMMMMOOOOOOO', 'FFFFFFFPPPPPPMMMMMMOOOOOO', 'FFFFFFPPPPPPPMMMMMMOOOOOO', 'FFFFFPPPPPPPPMMMMMMOOOOOO', 'FFFFPPPVPPPPPMMMMMMOOOOOO', 'FFFPPPPPPPPPPMMMMMLLLLOOO', 'DDPPPPPPPPPPMMMMLLLLLLOOO', 'DDDPPPCCCCCFMMMLLLLLLLLOO', 'DDDPPPCCCCCPPMMLLLLLLLLMM', 'DDDPPPCCCCCPPLLLLLLLMMMMM', 'DDDPPPCCCCCPPLLLLLLLMMMMM', 'DDDPPPCCCCCPPLLLLLLLMMMMM', 'DDDPPPPPPPPPLLLLLLLWWMMMM', 'DDDPPPVPPPPPLLLLLLWWWWMMM', 'DDPPPPPPPPPPPLLLLWWWWWMMM', 'DDPPPPPPPPPPPPLLWWWWWWMMM', 'DPPPPPPPPFFPPWWWWWWWWWWWW', 'DPPPPPPPFFFFPWWWWWWWWWWWW', 'DPPPPPVPPFFPPWWWWWWWWWWWW', 'DPPPPPPPPPPPWWWWWWWWWWWWW', 'DDPPPPPPPPPMMWWWWWWWWWWWW', 'DDDDDPPPPPMMMMWWWWWWWWWWW'];
  // 地面の種類
  const G = { GRASS: 0, FOREST: 1, SAND: 2, ROCK: 3, WET: 4, MUD: 5, WATER: 6, ASH: 7, SNOW: 8, DIRT: 9, COBBLE: 10, PLANKV: 11, PLANKH: 12, LAVA: 13, FLOOR: 14, WALL: 15 };
  const BIOMES = {
    town: { n: '王都・村', e: 'Town', lv: 1 }, grass: { n: '草原', e: 'Grassland', lv: 1 }, forest: { n: '森林', e: 'Forest', lv: 3 }, desert: { n: '砂漠', e: 'Desert', lv: 4 },
    lake: { n: '蒼湖', e: 'Azure Lake', lv: 5 }, swamp: { n: '湿原', e: 'Marsh', lv: 7 }, mountain: { n: '山岳', e: 'Mountains', lv: 8 }, snow: { n: '雪嶺', e: 'Snowfields', lv: 9 }, volcano: { n: '火山', e: 'Volcano', lv: 11 }
  };
  const CODE = { P: 'grass', F: 'forest', M: 'mountain', O: 'volcano', D: 'desert', W: 'swamp', L: 'lake' };

  const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const noise = (x, y, s = 0) => { const x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s); return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy; };
  const fbm = (x, y, s = 0) => noise(x, y, s) * 0.55 + noise(x * 2.1 + 9, y * 2.1 + 4, s + 1) * 0.3 + noise(x * 4.3, y * 4.3, s + 2) * 0.15;

  // 静物。w=見た目の幅（論理px） foot=[横,縦]マスの当たり
  const KIND = {
    tree: { w: 54, foot: [1, 1], sway: 1, fade: 1 }, pine: { w: 40, foot: [1, 1], sway: .7, fade: 1 }, deadtree: { w: 48, foot: [1, 1], sway: .4, fade: 1 }, cactus: { w: 18, foot: [1, 1] },
    rock_moss: { w: 34, foot: [2, 1], rock: 1 }, boulder: { w: 32, foot: [2, 1], rock: 1 }, rock_red: { w: 40, foot: [2, 1], rock: 1 }, rock_lava: { w: 34, foot: [2, 1], light: '#ff7a2a' }, obsidian: { w: 34, foot: [2, 1] },
    peak: { w: 74, foot: [4, 2], fade: 1 }, crystal: { w: 32, foot: [2, 1], light: '#8fd8ff' }, ruin: { w: 50, foot: [3, 1] }, reeds: { w: 26, foot: null, sway: 1.4 }, bush: { w: 22, foot: [1, 1], cut: 1, sway: .5 },
    house: { w: 88, foot: [5, 3], fade: 1 }, fence_h: { w: 48, foot: [3, 1] }, fence_v: { w: 9, foot: [1, 1] }, mailbox: { w: 14, foot: [1, 1] }, banner: { w: 17, foot: [1, 1], sway: .6 },
    wall: { w: 64, foot: [4, 1] }, wallv: { w: 16, foot: [1, 1] }, wall_broken: { w: 52, foot: [3, 1] }, wall_banner: { w: 48, foot: [3, 1] }, tower_s: { w: 40, foot: [2, 1], fade: 1 }, tower_l: { w: 66, foot: [4, 2], fade: 1 }, tower_t: { w: 28, foot: [1, 1], fade: 1 },
    gate_open: { w: 112, foot: [7, 1], gap: [3, 1], fade: 1 }, gate_closed: { w: 128, foot: [8, 2] }, flowers: { w: 20, decal: 1 }, pebbles: { w: 20, decal: 1 }, plaza: { w: 128, decal: 1, flat: 1 },
    castle: { w: 352, foot: [20, 8], fade: 1 }, throne: { w: 44, foot: [4, 1] }, column: { w: 27, foot: [2, 1], fade: 1 }, candle_stand: { w: 13, foot: [1, 1], light: '#ffb35c' },
    bed: { w: 32, foot: [2, 2] }, table: { w: 46, foot: [3, 1] }, stool: { w: 13, foot: [1, 1] }, bookcase: { w: 31, foot: [2, 1] }, shelf: { w: 31, foot: [2, 1] }, barrel: { w: 15, foot: [1, 1] }, hearth: { w: 47, foot: [3, 1], light: '#ff9a4a' }, trunk: { w: 23, foot: [2, 1] }, pot: { w: 14, foot: [1, 1] }
  };

  class Scene {
    constructor(w, h, id) { this.W = w; this.H = h; this.id = id; this.g = new Uint8Array(w * h); this.solid = new Uint8Array(w * h); this.road = new Uint8Array(w * h); this.cw = Math.ceil(w / CH); this.chh = Math.ceil(h / CH); this.buckets = Array.from({ length: this.cw * this.chh }, () => []); this.cutAt = new Map(); this.doors = []; this.version = new Uint16Array(this.cw * this.chh); }
    i(x, y) { return y * this.W + x; }
    in(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }
    ground(x, y) { return this.in(x, y) ? this.g[y * this.W + x] : G.WALL; }
    isSolid(x, y) { return !this.in(x, y) || this.solid[y * this.W + x] > 0; }
    // 足元の矩形で当たりを見る（x=中心, y=足元）
    blocked(x, y, hw = 5, hh = 5) {
      const l = Math.floor((x - hw) / TILE), r = Math.floor((x + hw - .01) / TILE), t = Math.floor((y - hh) / TILE), b = Math.floor((y + 1) / TILE);
      for (let j = t; j <= b; j++) for (let i = l; i <= r; i++) if (this.isSolid(i, j)) return true;
      for (const d of this.doors) if (!d.open && x + hw > d.x && x - hw < d.x + d.w && y + 1 > d.y && y - hh < d.y + d.h) return true;
      return false;
    }
    nearestFree(x, y, hw = 5) {
      if (!this.blocked(x, y, hw)) return [x, y];
      const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
      for (let r = 0; r < 40; r++) { let best = null, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const px = (cx + i) * TILE + 8, py = (cy + j) * TILE + 11; if (!this.blocked(px, py, hw)) { const d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = [px, py]; } } } if (best) return best; }
      return [x, y];
    }
    canPlace(tx, ty, k, pad = 0) { const f = KIND[k].foot || [1, 1]; for (let j = -pad; j < f[1] + pad; j++) for (let i = -pad; i < f[0] + pad; i++) { const x = tx + i, y = ty - j; if (!this.in(x, y)) return false; const q = this.i(x, y); if (this.solid[q] || this.road[q] || this.g[q] === G.WATER || this.g[q] === G.LAVA) return false; } return true; }
    // tx,ty = 当たりの左下のマス
    put(k, tx, ty, o = {}) {
      const K = KIND[k], f = K.foot || [1, 1], w = K.w * (o.s || 1), ob = { k, w, x: (tx + f[0] / 2) * TILE + (o.jx || 0), y: (ty + 1) * TILE - 2 + (o.jy || 0), flip: !!o.flip, K, tx, ty, ph: hash(tx, ty, 77) * 6.28 };
      if (K.foot && !o.ghost) for (let j = 0; j < f[1]; j++) for (let i = 0; i < f[0]; i++) { if (K.gap && i >= K.gap[0] && i < K.gap[0] + K.gap[1]) continue; if (this.in(tx + i, ty - j)) this.solid[this.i(tx + i, ty - j)] = 1; }
      const c = Math.min(this.cw - 1, Math.max(0, Math.floor(ob.x / TILE / CH))), r = Math.min(this.chh - 1, Math.max(0, Math.floor(ob.y / TILE / CH))); ob.b = r * this.cw + c; this.buckets[ob.b].push(ob);
      if (K.cut) this.cutAt.set(this.i(tx, ty), ob); return ob;
    }
    remove(ob) { const a = this.buckets[ob.b], n = a.indexOf(ob); if (n < 0) return; a.splice(n, 1); const f = ob.K.foot || [0, 0]; for (let j = 0; j < f[1]; j++) for (let i = 0; i < f[0]; i++) this.solid[this.i(ob.tx + i, ob.ty - j)] = 0; this.cutAt.delete(this.i(ob.tx, ob.ty)); if (!ob.K.cut) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const v = ob.b + y * this.cw + x; if (v >= 0 && v < this.version.length) this.version[v]++; } }
    *objects(x0, y0, x1, y1) { const S = TILE * CH; for (let r = Math.max(0, Math.floor(y0 / S)); r <= Math.min(this.chh - 1, Math.floor(y1 / S)); r++) for (let c = Math.max(0, Math.floor(x0 / S)); c <= Math.min(this.cw - 1, Math.floor(x1 / S)); c++) yield* this.buckets[r * this.cw + c]; }
  }

  const roomCenter = (rx, ry) => [Math.floor((rx + 12.5) * RW), Math.floor((ry + 12.5) * RH)];
  const DUNGEONS = [
    { id: 'D1', r: [-10, -10], name: '月根の森祠', en: 'Moonroot Shrine', boss: 'boss_forest', bossName: '翠樹王ヴェイル', stone: 'Emerald Stone', sj: '翠の聖石', color: '#5fd38a', power: '最大ライフ +1・少しずつ回復', biome: 'forest', lv: 4 },
    { id: 'D2', r: [-10, 2], name: '砂海の砦', en: 'Fort of Sands', boss: 'boss_desert', bossName: '琥砂王アクラバ', stone: 'Amber Stone', sj: '琥珀の聖石', color: '#f0b445', power: '剣の威力 +15%', biome: 'desert', lv: 5 },
    { id: 'D3', r: [7, 2], name: '蒼湖の神殿', en: 'Azure Temple', boss: 'boss_lake', bossName: '水鱗王ネラル', stone: 'Azure Stone', sj: '蒼の聖石', color: '#4fb4f0', power: '回避のスタミナ消費 -40%', biome: 'lake', lv: 6 },
    { id: 'D4', r: [5, 5], name: '泥霧の洞窟', en: 'Mire Cavern', boss: 'boss_swamp', bossName: '沼母モルヴァナ', stone: 'Violet Stone', sj: '紫の聖石', color: '#a978e0', power: '泥で遅くならない・爆弾強化', biome: 'swamp', lv: 8 },
    { id: 'D5', r: [5, 9], name: '鉄峰の地下庫', en: 'Iron Vault', boss: 'boss_mountain', bossName: '岩鎧王ガルド', stone: 'Silver Stone', sj: '銀の聖石', color: '#c5d3dc', power: '受けるダメージ -20%', biome: 'mountain', lv: 9 },
    { id: 'D6', r: [10, -10], name: '焔冠の城塞', en: 'Flamecrown Keep', boss: 'boss_volcano', bossName: '溶翼王イグノヴァ', stone: 'Crimson Stone', sj: '紅の聖石', color: '#ff6a45', power: '回転斬りが炎の輪を放つ', biome: 'volcano', lv: 12 },
    { id: 'D7', r: [10, 0], name: '白翼の洞窟', en: 'Whitewing Cave', boss: 'boss_sanctuary', bossName: '堕天騎士セラフィス', stone: 'Opal Stone', sj: '白の聖石', color: '#efe6ff', power: '溜めが早くなる', biome: 'mountain', lv: 10 },
    { id: 'D8', r: [10, -8], name: '黒冠の魔王城', en: 'Black Crown Castle', boss: 'boss_gran', bossName: '魔王グラン', stone: 'Final Gate', sj: '', color: '#c0405e', final: true, biome: 'volcano', lv: 14 }
  ];
  DUNGEONS.forEach(d => { d.key = d.r.join(','); [d.tx, d.ty] = roomCenter(...d.r); });
  const VILLAGES = [{ id: 'v1', name: 'ミルド村', en: 'Milde', r: [-5, -5] }, { id: 'v2', name: 'サンデ村', en: 'Sande', r: [-6, 4] }, { id: 'v3', name: 'ノルク村', en: 'Norc', r: [-6, 9] }];
  VILLAGES.forEach(v => { [v.tx, v.ty] = roomCenter(...v.r); });
  const CASTLE = { x: 162, y: 176, w: 112, h: 80, cx: 218, cy: 221 };

  function biomeAt(tx, ty) {
    const c = CASTLE; if (tx >= c.x - 1 && tx <= c.x + c.w && ty >= c.y - 1 && ty <= c.y + c.h) return 'town';
    for (const v of VILLAGES) if (Math.abs(tx - v.tx) < 13 && Math.abs(ty - v.ty) < 9) return 'town';
    const wx = tx + (fbm(tx * .042, ty * .042, 11) - .5) * 38, wy = ty + (fbm(tx * .042, ty * .042, 23) - .5) * 30;
    const rx = Math.max(0, Math.min(N - 1, Math.floor(wx / RW))), ry = Math.max(0, Math.min(N - 1, Math.floor(wy / RH))), k = LAYOUT[ry][rx];
    if (k === 'M' && ry < 7) return 'snow'; return CODE[k] || 'grass';
  }

  function buildWorld() {
    const S = new Scene(W, H, 'world'), B = new Uint8Array(W * H), names = Object.keys(BIOMES);
    S.biome = B; S.biomeAt = (x, y) => names[B[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const b = biomeAt(x, y), i = y * W + x; B[i] = names.indexOf(b); let g = G.GRASS;
      if (b === 'forest') g = G.FOREST; else if (b === 'desert') g = G.SAND; else if (b === 'mountain') g = fbm(x * .09, y * .09, 5) > .56 ? G.GRASS : G.ROCK; else if (b === 'snow') g = G.SNOW;
      else if (b === 'volcano') g = fbm(x * .11, y * .11, 31) > .66 ? G.LAVA : G.ASH;
      else if (b === 'swamp') { const n = fbm(x * .1, y * .1, 41); g = n > .64 ? G.WATER : n > .45 ? G.MUD : G.WET; }
      else if (b === 'lake') { const n = fbm(x * .075, y * .075, 51); g = n > .6 ? G.GRASS : n > .555 ? G.SAND : G.WATER; }
      S.g[i] = g;
    }
    // 草原と水の境に砂浜を敷く
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (S.g[i] === G.GRASS && (S.g[i - 1] === G.WATER || S.g[i + 1] === G.WATER || S.g[i - W] === G.WATER || S.g[i + W] === G.WATER)) S.g[i] = G.SAND; }
    const disc = (cx, cy, r, g) => { for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 2; x <= r + 2; x++) { const d = Math.hypot(x * .85, y) + (noise(x * .5 + cx, y * .5 + cy, 3) - .5) * 2.4; if (d <= r && S.in(cx + x, cy + y)) { const i = S.i(cx + x, cy + y); S.g[i] = g; S.road[i] = 1; } } };
    const base = { forest: G.FOREST, desert: G.SAND, lake: G.GRASS, swamp: G.WET, mountain: G.ROCK, volcano: G.ASH };
    for (const d of DUNGEONS) { disc(d.tx, d.ty, 8, base[d.biome] ?? G.GRASS); disc(d.tx, d.ty + 2, 4, d.biome === 'desert' ? G.COBBLE : G.COBBLE); }

    // ---- 道（半分の解像度で A*。水の上は橋になる） ----
    const hw = W >> 1, hh = H >> 1, cost = new Float32Array(hw * hh), paved = new Uint8Array(hw * hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) { const g = S.g[y * 2 * W + x * 2]; const c = CASTLE, inC = x * 2 >= c.x - 2 && x * 2 <= c.x + c.w + 1 && y * 2 >= c.y - 2 && y * 2 <= c.y + c.h + 1; cost[y * hw + x] = (inC ? 60 : 0) + 1 + noise(x * .14, y * .14, 61) * 2.2 + (g === G.WATER ? 2.4 : g === G.LAVA ? 5 : 0) + (x < 2 || y < 2 || x > hw - 3 || y > hh - 3 ? 20 : 0); }
    const route = (a, b) => {
      const sx = a[0] >> 1, sy = a[1] >> 1, ex = b[0] >> 1, ey = b[1] >> 1, n = hw * hh, dist = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), heap = [], st = sy * hw + sx, en = ey * hw + ex, D = [1, -1, hw, -hw];
      const push = (f, i) => { let k = heap.length; heap.push([f, i]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
      const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let m = k; const a1 = 2 * k + 1, b1 = a1 + 1; if (a1 < heap.length && heap[a1][0] < heap[m][0]) m = a1; if (b1 < heap.length && heap[b1][0] < heap[m][0]) m = b1; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return t; };
      dist[st] = 0; push(0, st);
      while (heap.length) { const [, i] = pop(); if (i === en) break; const x = i % hw, y = (i / hw) | 0; for (let d = 0; d < 4; d++) { if (d === 0 && x === hw - 1 || d === 1 && x === 0 || d === 2 && y === hh - 1 || d === 3 && y === 0) continue; const j = i + D[d], turn = from[i] >= 0 && i - from[i] !== D[d] ? 1.5 : 0, c = dist[i] + (paved[j] ? .35 : cost[j]) + turn; if (c < dist[j] - 1e-4) { dist[j] = c; from[j] = i; const jx = j % hw, jy = (j / hw) | 0; push(c + (Math.abs(jx - ex) + Math.abs(jy - ey)) * .35, j); } } }
      for (let i = en, prev = -1; i >= 0; prev = i, i = from[i]) { paved[i] = 1; const x = (i % hw) * 2, y = ((i / hw) | 0) * 2, nx = from[i] >= 0 ? from[i] - i : i - prev, horiz = Math.abs(nx) === 1; brush(x, y, horiz); if (from[i] >= 0) brush(x + (from[i] % hw * 2 - x) / 2, y + (((from[i] / hw) | 0) * 2 - y) / 2, horiz); }
    };
    const brush = (x, y, horiz) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (!S.in(X, Y)) continue; const q = S.i(X, Y), g = S.g[q]; S.road[q] = 1; if (g === G.LAVA) S.g[q] = G.ASH; else if (g === G.WATER) S.g[q] = horiz ? G.PLANKH : G.PLANKV; else if (g !== G.COBBLE && g !== G.PLANKH && g !== G.PLANKV && noise(X * .7, Y * .7, 8) + (i && j ? 0 : .4) > .34) S.g[q] = B[q] === 0 ? G.COBBLE : G.DIRT; } };
    const c = CASTLE, gate = { n: [c.cx, c.y - 3], s: [c.cx, c.y + c.h + 2], w: [c.x - 3, c.cy], e: [c.x + c.w + 2, c.cy] };
    const V = VILLAGES.map(v => [v.tx, v.ty]), Dp = Object.fromEntries(DUNGEONS.map(d => [d.id, [d.tx, d.ty + 5]]));
    [[gate.n, V[0]], [gate.s, V[1]], [V[1], V[2]], [gate.w, Dp.D2], [gate.e, Dp.D3], [V[0], Dp.D1], [Dp.D3, Dp.D4], [Dp.D4, Dp.D5], [V[2], Dp.D5], [Dp.D3, Dp.D7], [Dp.D7, Dp.D8], [Dp.D8, Dp.D6], [V[0], Dp.D6], [V[2], Dp.D2]].forEach(([a, b]) => route(a, b));

    // ---- 王都（中央の柱は X+56。北寄りに城、その前庭、広場、城下の順） ----
    const rect = (x, y, w, h, g) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = S.i(x + i, y + j); S.g[q] = g; S.road[q] = 1; } };
    // 家は扉の前を空けておく（絵の扉は中央から右へ寄っている。反転すると左）
    S.houses = []; const house = (tx, ty, flip, seed) => { if (!S.canPlace(tx, ty, 'house')) return; const o = S.put('house', tx, ty, { flip }), dx = tx + (flip ? 1 : 3); o.home = { id: 'h' + S.houses.length, n: S.houses.length, x: o.x + (flip ? -20 : 20), y: (ty + 2) * TILE - 3, v: seed }; S.houses.push(o.home); for (let j = 1; j < 4; j++) for (let i = 0; i < 2; i++) { const q = S.i(dx - (flip ? 1 : 0) + i, ty + j); if (S.g[q] !== G.COBBLE) S.g[q] = G.DIRT; S.road[q] = 1; } };
    const X = c.x, Y = c.y, npcs = S.npcs = [], st = (x, y, w, h) => rect(X + x, Y + y, w, h, G.COBBLE), put = (k, x, y, o) => S.put(k, X + x, Y + y, o);
    st(55, -3, 4, 12); st(55, 66, 4, 17); st(-3, 44, 16, 4); st(99, 44, 16, 4); // 四つの門へ
    st(10, 7, 92, 3); st(10, 66, 92, 3); st(10, 7, 3, 62); st(99, 7, 3, 62); st(13, 44, 86, 4); // 環状路と大通り
    st(43, 38, 27, 15); st(54, 53, 6, 13); // 広場と南大路
    st(43, 23, 27, 3); st(39, 26, 35, 5); st(53, 26, 8, 13); // 城の前庭と参道
    for (let x = 0; x < 52; x += 4) for (const y of [1, 79]) { put('wall', x, y); put('wall', x + 60, y); }
    for (const y of [1, 79]) { put('wallv', 52, y); put('gate_open', 53, y + (y < 9 ? 1 : 0)); }
    for (let y = 2; y < 79; y++) if (y < 43 || y > 48) { put('wallv', 0, y); put('wallv', 111, y); }
    for (const [x, y] of [[0, 2], [108, 2], [0, 79], [108, 79]]) put('tower_l', x, y); for (const y of [42, 49]) { put('tower_s', 0, y); put('tower_s', 110, y); }
    // 城: 左右を内壁で囲った前庭の奥に建つ。扉は正面の中央
    S.castle = put('castle', 46, 25); S.hallDoor = { x: (X + 56) * TILE, y: (Y + 26) * TILE + 4 };
    for (const x of [27, 31, 35, 74, 78, 82]) put('wall', x, 31); for (const x of [39, 72]) put('tower_s', x, 31); for (const x of [24, 86]) put('tower_t', x, 31); for (let y = 15; y < 31; y++) { put('wallv', 24, y); put('wallv', 86, y); }
    put('tower_t', 24, 14); put('tower_t', 86, 14);
    for (const [x, y] of [[51, 29], [62, 29], [51, 35], [62, 35], [43, 41], [69, 41], [43, 52], [69, 52]]) put('banner', x, y);
    S.put('plaza', X + 56, Y + 49, { ghost: 1, jx: -8 });
    for (const [x, y, f] of [[15, 15], [16, 23, 1], [15, 31], [90, 15, 1], [91, 23], [90, 31, 1], [16, 40], [24, 39, 1], [33, 40], [75, 40, 1], [84, 39], [92, 40, 1], [16, 54, 1], [25, 55], [34, 54, 1], [44, 60], [16, 63], [26, 63, 1], [36, 63], [64, 60, 1], [73, 54], [82, 55, 1], [91, 54], [74, 63, 1], [83, 63], [92, 63, 1], [20, 75], [36, 75, 1], [70, 75], [88, 75, 1]]) house(X + x, Y + y, f, 0);
    for (const [x, y] of [[5, 12], [5, 24], [5, 36], [5, 56], [5, 70], [106, 12], [106, 24], [106, 36], [106, 56], [106, 70], [28, 28], [33, 28], [28, 20], [34, 21], [28, 13], [39, 17], [82, 28], [77, 28], [82, 20], [76, 21], [82, 13], [71, 17], [22, 48], [40, 48], [72, 48], [90, 48], [40, 57], [71, 57], [50, 62], [62, 62], [30, 75], [48, 75], [64, 75], [80, 75], [20, 5], [40, 5], [72, 5], [92, 5]]) if (S.canPlace(X + x, Y + y, 'tree')) put('tree', x, y);
    for (const y of [28, 32, 36]) for (const x of [49, 64]) if (S.canPlace(X + x, Y + y, 'bush')) put('bush', x, y);
    const npc = (type, tx, ty, o) => npcs.push(Object.assign({ type, x: tx * TILE + 8, y: ty * TILE + 12, id: o.id || type + tx + '_' + ty }, o));
    npc('man', X + 50, Y + 42, { id: 'captain', name: 'ガルド兵長', stay: 1 }); npc('man', X + 53, Y + 27, { id: 'guard_l', name: '城門の衛兵', stay: 1, text: ['ここはファーレン城。リーネ王女は奥の玉座の間におられる。', '扉から中へ入られよ。'] }); npc('man', X + 58, Y + 27, { id: 'guard_r', name: '城門の衛兵', stay: 1, text: ['王女殿下は勇者の到着を待っておられるぞ。'] });
    npc('merchant', X + 46, Y + 40, { id: 'smith', shop: 'weapon', name: '鍛冶師ボルド', stay: 1 }); npc('merchant', X + 66, Y + 40, { id: 'armorer', shop: 'armor', name: '防具屋ハンス', stay: 1 }); npc('merchant', X + 66, Y + 50, { id: 'grocer', shop: 'item', name: '道具屋トマ', stay: 1 }); npc('woman', X + 46, Y + 50, { id: 'inn', shop: 'inn', name: '宿屋の娘ミナ', stay: 1 });
    npc('woman', X + 38, Y + 46, { id: 'healer', name: '薬師エルナ' }); npc('man', X + 54, Y + 74, { name: '門番', text: ['南門の先は草原とサンデ村だ。', '東の橋を渡れば蒼湖、その先は危険な湿原と火山だぞ。'] }); npc('man', X + 76, Y + 46, { name: '城下の男', text: ['道の光る石は「転移石」。一度触れれば、地図からいつでも戻って来られる。'] });
    npc('woman', X + 57, Y + 60, { name: '城下の女', text: ['大通りをまっすぐ北へ行くと、お城の扉が見えるわ。'] });
    npc('dog', X + 62, Y + 54, { text: ['ワン！ ワン！'] }); npc('chicken', X + 30, Y + 49, { text: ['コケッコッコー！'] }); npc('chicken', X + 28, Y + 50, { text: ['ココッ。'] });
    for (let x = 0; x < c.w; x++) for (let y = 0; y < c.h; y++) { const h = hash(x, y, 91); if (!S.canPlace(X + x, Y + y, 'bush')) continue; if (h < .012) put('bush', x, y); else if (h < .03) S.put('flowers', X + x, Y + y); }

    // ---- 村 ----
    VILLAGES.forEach((v, n) => {
      const x = v.tx, y = v.ty; disc(x, y + 1, 4, G.COBBLE); rect(x - 1, y - 6, 3, 12, G.COBBLE); rect(x - 9, y + 1, 18, 2, G.COBBLE);
      for (const [a, b, f] of [[-9, -2], [4, -2, 1], [-9, 7], [4, 7, 1]]) house(x + a, y + b, f, n + 1);
      for (const [a, b] of [[-12, -5], [10, -5], [-12, 7], [10, 8], [3, -7], [-4, 9]]) if (S.canPlace(x + a, y + b, 'tree')) S.put('tree', x + a, y + b);
      for (const [a, b] of [[-3, 8], [3, 8], [-3, -5], [3, -5]]) if (S.canPlace(x + a, y + b, 'bush')) S.put('bush', x + a, y + b);
      if (S.canPlace(x + 10, y - 1, 'mailbox')) S.put('mailbox', x + 10, y - 1);
      npc('merchant', x + 3, y, { shop: n === 1 ? 'weapon' : 'item', name: '行商人', stay: 1 });
      if (n === 0) { npc('man', x - 3, y + 2, { id: 'farmer', name: '農夫ロイ' }); npc('woman', x + 5, y + 3, { name: '村の女', text: ['西の深い森には「月根の森祠」があるの。', '最初に挑むなら、あそこがいいって冒険者さんが言ってたわ。'] }); }
      if (n === 1) { npc('woman', x - 3, y + 2, { id: 'dogowner', name: 'サラ' }); npc('man', x + 5, y + 3, { name: '旅人', text: ['攻撃が来る瞬間に転がると、時間がゆっくりになる「見切り」ができるぞ。', 'そのあとの一撃は必ず会心だ。'] }); }
      if (n === 2) { npc('man', x - 3, y + 2, { id: 'explorer', name: '探検家ジル' }); npc('woman', x + 5, y + 3, { name: '村の女', text: ['大きな岩は爆弾で壊せるの。中にお金が入っていることもあるわ。'] }); }
      npc('chicken', x - 5, y + 4, { text: ['コケーッ！'] });
    });

    // ---- 転移石とダンジョンの門 ----
    S.waystones = [{ id: 'castle', name: '王都ファーレン', x: X + 51, y: Y + 55 }, ...VILLAGES.map(v => ({ id: v.id, name: v.name, x: v.tx - 4, y: v.ty - 1 })), ...DUNGEONS.map(d => ({ id: d.id, name: d.name, x: d.tx + 5, y: d.ty + 5 }))].map(w => { S.put('crystal', w.x, w.y).way = w; return Object.assign(w, { px: (w.x + 1) * TILE, py: (w.y + 1) * TILE + 9 }); });
    S.gates = DUNGEONS.map(d => { S.put('gate_open', d.tx - 3, d.ty); S.solid[S.i(d.tx, d.ty - 1)] = 1; S.solid[S.i(d.tx, d.ty)] = 0; return { d, x: d.tx * TILE + 8, y: (d.ty + 1) * TILE - 2 }; });

    // ---- 静物の散布 ----
    const rd = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (S.road[y * W + x]) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) rd[(y + j) * W + x + i] = 1;
    const TABLE = { grass: [['tree', .007, .13], ['bush', .012, .03], ['rock_moss', .004, 0], ['flowers', .035, .02], ['pebbles', .012, 0]], forest: [['tree', .15, .1], ['bush', .04, 0], ['rock_moss', .008, 0], ['ruin', .0015, 0], ['flowers', .02, 0]], desert: [['cactus', .014, .01], ['rock_red', .009, .015], ['ruin', .001, 0]], lake: [['tree', .05, .05], ['reeds', .06, 0], ['bush', .02, 0], ['flowers', .03, 0]], swamp: [['deadtree', .035, .04], ['reeds', .06, .03], ['rock_moss', .006, 0]], mountain: [['peak', .012, .05], ['boulder', .02, 0], ['tree', .012, 0], ['pebbles', .05, 0]], snow: [['pine', .05, .09], ['peak', .008, .025], ['crystal', .003, 0], ['boulder', .006, 0]], volcano: [['obsidian', .016, .012], ['rock_lava', .014, .012]], town: [] };
    for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 4; x++) {
      const q = y * W + x, b = names[B[q]], cl = Math.max(0, fbm(x * .1, y * .1, 71) - .48) * 4; let h = hash(x, y, 101); const list = TABLE[b]; if (!list.length) continue;
      if (S.solid[q] || S.g[q] === G.WATER || S.g[q] === G.LAVA || rd[q]) continue;
      for (const [k, p, cp] of list) { const P = p + cp * cl; if (h < P) { const big = !KIND[k].cut && KIND[k].foot; if (S.canPlace(x, y, k, big ? 1 : 0)) S.put(k, x, y, { flip: hash(x, y, 5) < .5, s: k === 'house' ? 1 : .86 + hash(x, y, 6) * .32, jx: big && KIND[k].foot[0] === 1 ? (hash(x, y, 7) - .5) * 5 : 0, jy: 0 }); break; } h -= P; }
    }
    // 水と溶岩は通れない
    for (let i = 0; i < W * H; i++) if (S.g[i] === G.WATER || S.g[i] === G.LAVA) S.solid[i] = 1;
    // ---- 到達できる所だけに宝箱・薬草・手配魔獣を置く ----
    const reach = S.reach = flood(S, c.cx, c.cy);
    S.chests = []; S.herbs = []; const pick = (n, test, seed, out, gap) => { for (let t = 0; t < 60000 && out.length < n; t++) { const x = 3 + Math.floor(hash(t, 1, seed) * (W - 6)), y = 3 + Math.floor(hash(t, 2, seed) * (H - 6)), i = y * W + x; if (reach[i] && !S.road[i] && !S.solid[i - 1] && !S.solid[i + 1] && test(names[B[i]]) && out.every(o => Math.abs(o.tx - x) + Math.abs(o.ty - y) > gap)) out.push({ tx: x, ty: y, x: x * TILE + 8, y: y * TILE + 12, id: out.length, b: names[B[i]] }); } };
    pick(90, b => b !== 'town', 201, S.chests, 26); pick(175, b => b === 'grass' || b === 'forest', 202, S.herbs, 9);
    const el = []; pick(1, b => b === 'forest', 203, el, 5); const e2 = []; pick(1, b => b === 'desert', 204, e2, 5); const e3 = []; pick(1, b => b === 'mountain', 205, e3, 5);
    S.wanted = [{ ...el[0], type: 'boar', name: '暴れ猪ガンブ', id: 'w1', lv: 5 }, { ...e2[0], type: 'scorpion', name: '砂刃ザラド', id: 'w2', lv: 7 }, { ...e3[0], type: 'crystal_golem', name: '晶巨人オルム', id: 'w3', lv: 10 }];
    const dg = []; pick(1, b => b === 'grass', 207, dg, 5); S.lostDog = dg[0];
    return S;
  }
  function flood(S, sx, sy) { const m = new Uint8Array(S.W * S.H), q = [S.i(sx, sy)]; m[q[0]] = 1; while (q.length) { const i = q.pop(), x = i % S.W, y = (i / S.W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (S.in(X, Y)) { const j = S.i(X, Y); if (!m[j] && !S.solid[j]) { m[j] = 1; q.push(j); } } } } return m; }

  // ---- ファーレン城の中（玄関広間 → 玉座の間） ----
  function buildHall() {
    const S = new Scene(40, 52, 'hall'); S.g.fill(G.WALL); S.solid.fill(1); S.hall = { id: 'HALL', name: 'ファーレン城', en: 'Fahren Castle', color: '#d9ab48' };
    const room = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = S.i(x + i, y + j); S.g[q] = G.FLOOR; S.solid[q] = 0; } return { x, y, w, h }; };
    S.rooms = [room(6, 8, 28, 22), room(10, 34, 20, 11), room(17, 30, 6, 4), room(18, 45, 4, 3)];
    S.mid = 20 * TILE; S.exit = { x: S.mid, y: 48 * TILE }; S.start = { x: S.mid, y: 44 * TILE };
    S.put('throne', 18, 11); for (let x = 18; x < 22; x++) S.solid[S.i(x, 12)] = 1; for (const y of [14, 18, 22, 26]) for (const x of [10, 28]) S.put('column', x, y); for (const y of [37, 42]) for (const x of [13, 25]) S.put('column', x, y);
    for (const x of [15, 24]) S.put('candle_stand', x, 11); for (const x of [15, 24]) for (const y of [20, 27]) S.put('candle_stand', x, y);
    S.torches = [[6, 7], [33, 7], [10, 33], [29, 33]].map(([x, y]) => ({ x: x * TILE + 8, y: (y + 1) * TILE - 26 })); S.chests = []; S.doors = [];
    const n = (type, x, y, o) => Object.assign({ type, x, y, stay: 1 }, o);
    S.npcs = [n('princess', S.mid, 12 * TILE - 1, { id: 'princess', name: 'リーネ王女', seat: 1, reach: 20 }),
      n('man', 13 * TILE + 8, 13 * TILE + 8, { id: 'royal_l', name: '近衛騎士', text: ['王女殿下の御前である。失礼のないように。'] }), n('man', 26 * TILE + 8, 13 * TILE + 8, { id: 'royal_r', name: '近衛騎士', text: ['我らは城を離れられぬ。勇者殿、王国を頼む。'] }),
      n('merchant', 24 * TILE, 16 * TILE + 8, { id: 'minister', name: '大臣オルド', text: ['この城は、七つの聖石の力に守られておったのです。', '聖石が戻れば、玉座の間にも昔の輝きが戻りましょう。'] }),
      n('woman', 15 * TILE, 40 * TILE, { id: 'maid', name: '侍女アンナ', text: ['ようこそ、ファーレン城へ。', '赤い絨毯をまっすぐ進むと、玉座の間でございます。'] })];
    S.biomeAt = () => 'town'; return S;
  }

  // ---- 家の中（間取り3種×左右反転、住人と家具は家ごとに決まる） ----
  const PLANS = [
    { p: [['hearth', 2, 5], ['bookcase', 6, 5], ['shelf', 8, 5], ['pot', 11, 5], ['bed', 14, 7], ['table', 4, 9], ['stool', 3, 9], ['stool', 7, 9], ['barrel', 2, 12], ['barrel', 3, 13], ['trunk', 14, 12]], win: 12.2, npc: [9, 10], npc2: [12, 9] },
    { p: [['bed', 2, 7], ['shelf', 5, 5], ['hearth', 8, 5], ['bookcase', 14, 5], ['table', 10, 10], ['stool', 9, 10], ['stool', 13, 10], ['barrel', 15, 12], ['barrel', 14, 13], ['pot', 2, 13], ['trunk', 2, 11]], win: 12.6, npc: [6, 9], npc2: [8, 12] },
    { p: [['bed', 2, 7], ['bed', 5, 7], ['shelf', 9, 5], ['hearth', 13, 5], ['table', 7, 10], ['stool', 6, 10], ['stool', 10, 10], ['bookcase', 14, 10], ['trunk', 2, 12], ['pot', 15, 13], ['barrel', 2, 10]], win: 7.9, npc: [12, 8], npc2: [5, 12] }];
  function buildHouse(o) {
    const S = new Scene(18, 17, o.id), t = o.n, plan = PLANS[t % 3], mir = hash(t, 3, 800) < .5, fx = (x, w) => mir ? 17 - x - w + 1 : x; S.g.fill(G.WALL); S.solid.fill(1);
    for (let y = 5; y < 14; y++) for (let x = 2; x < 16; x++) { const q = S.i(x, y); S.g[q] = G.PLANKH; S.solid[q] = 0; } for (let y = 14; y < 16; y++) for (let x = 8; x < 10; x++) { const q = S.i(x, y); S.g[q] = G.PLANKH; S.solid[q] = 0; }
    const M = FQ.HOMES, [name, type] = M.names[t % M.names.length]; S.hall = { id: o.id, house: 1, name: name + 'の家', en: 'House', color: '#b98a52', win: mir ? 18 - plan.win : plan.win, rug: hash(t, 5, 800) * 3 | 0 }; S.rooms = [{ x: 2, y: 5, w: 14, h: 9 }]; S.mid = 9 * TILE; S.exit = { x: S.mid, y: 16 * TILE }; S.start = { x: S.mid, y: 12 * TILE + 4 };
    for (const [k, x, y] of plan.p) S.put(k, fx(x, KIND[k].foot[0]), y); S.torches = []; S.chests = []; S.doors = []; const at = q => ({ x: fx(q[0], 1) * TILE + 8, y: q[1] * TILE + 12 });
    S.npcs = [Object.assign({ type, id: o.id + 'a', name, text: M.says[t % M.says.length] }, at(plan.npc))]; if (hash(t, 7, 800) < .35) S.npcs.push(Object.assign({ type: hash(t, 8, 800) < .5 ? 'dog' : 'chicken', id: o.id + 'b', text: ['……。（こちらを見ている）'] }, at(plan.npc2)));
    S.biomeAt = () => 'town'; return S;
  }
  const inside = (id, w) => { if (id === 'hall') return buildHall(); const o = w.houses.find(h => h.id === id); return o ? buildHouse(o) : null; };

  // 初版の世界（400×275）の位置を、広げた世界の同じ場所へ移す。目印の近くなら目印からの距離を保つ
  function fromOld(x, y) {
    const tx = x / TILE, ty = y / TILE, C0 = { x: 96, y: 110, w: 80, h: 55 }, c = CASTLE; if (tx >= C0.x && tx < C0.x + C0.w && ty >= C0.y && ty < C0.y + C0.h) return [(c.x + (tx - C0.x) * c.w / C0.w) * TILE, (c.y + (ty - C0.y) * c.h / C0.h) * TILE];
    for (const v of [...DUNGEONS, ...VILLAGES]) { const ox = (v.r[0] + 12) * OLD.RW + 8, oy = (v.r[1] + 12) * OLD.RH + 5; if (Math.abs(tx - ox) < 13 && Math.abs(ty - oy) < 9) return [(v.tx + tx - ox) * TILE, (v.ty + ty - oy) * TILE]; }
    return [x * W / OLD.W, y * H / OLD.H];
  }

  // ---- ダンジョン（7部屋を一続きの地図に並べる） ----
  const ROOMS = [{ n: '入口', x: 1, y: 4 }, { n: '回廊', x: 1, y: 3 }, { n: '大広間', x: 1, y: 2 }, { n: '奥の通路', x: 1, y: 1 }, { n: '最深部', x: 1, y: 0 }, { n: '封印の間', x: 0, y: 3 }, { n: '試練の間', x: 2, y: 3 }];
  function buildDungeon(d) {
    const n = +d.id[1], S = new Scene(26 * 3 + 4, 20 * 5 + 6, d.id), mir = n % 2 === 0; S.g.fill(G.WALL); S.solid.fill(1); S.dungeon = d; S.road.fill(0);
    const F = { forest: G.FOREST, desert: G.SAND, lake: G.WATER, swamp: G.MUD, mountain: G.ROCK, volcano: G.LAVA }[d.biome];
    const set = (x, y, g, s = 0) => { const i = S.i(x, y); S.g[i] = g; S.solid[i] = s; };
    S.rooms = ROOMS.map((r, i) => { const gx = mir ? 2 - r.x : r.x, boss = i === 4, w = boss ? 22 : i === 2 ? 22 : 18 + (hash(n, i, 1) * 3 | 0), h = boss ? 14 : 11 + (hash(n, i, 2) * 3 | 0), x = 2 + gx * 26 + ((26 - w) >> 1), y = 4 + r.y * 20 + ((16 - h) >> 1); for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) set(x + k, y + j, G.FLOOR); return { i, n: r.n, x, y, w, h, cx: 2 + gx * 26 + 13, cy: y + (h >> 1), px0: x * TILE, py0: y * TILE, px1: (x + w) * TILE, py1: (y + h) * TILE }; });
    const R = S.rooms; const vert = (a, b) => { for (let y = R[b].cy; y <= R[a].cy; y++) for (let k = -1; k <= 1; k++) set(R[a].cx + k, y, G.FLOOR); }, hor = (a, b) => { const l = Math.min(R[a].cx, R[b].cx), r = Math.max(R[a].cx, R[b].cx); for (let x = l; x <= r; x++) for (let k = -1; k <= 1; k++) set(x, R[1].cy + k, G.FLOOR); };
    vert(0, 1); vert(1, 2); vert(2, 3); vert(3, 4); hor(1, 5); hor(1, 6);
    for (let k = -1; k <= 1; k++) for (let y = R[0].y + R[0].h; y < R[0].y + R[0].h + 3; y++) set(R[0].cx + k, y, G.FLOOR);
    S.exit = { x: R[0].cx * TILE + 8, y: (R[0].y + R[0].h + 2) * TILE }; S.start = { x: R[0].cx * TILE + 8, y: (R[0].y + R[0].h - 2) * TILE };
    const lane = (r, x, y) => Math.abs(x - R[r].cx) <= 2 || Math.abs(y - R[r].cy) <= 2;
    R.forEach((r, i) => { if (i === 4) return; for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) { if (lane(i, x, y)) continue; const v = fbm(x * .24 + n * 9, y * .24, 300 + n); if (v > .6) set(x, y, F, F === G.LAVA || F === G.WATER ? 1 : 0); } });
    const prop = { forest: ['bush', 'ruin', 'rock_moss'], desert: ['ruin', 'rock_red', 'cactus'], lake: ['ruin', 'crystal', 'rock_moss'], swamp: ['deadtree', 'reeds', 'ruin'], mountain: ['boulder', 'crystal', 'ruin'], volcano: ['obsidian', 'rock_lava', 'ruin'] }[d.biome];
    R.forEach((r, i) => { const q = i === 4 ? 0 : 4; for (let t = 0; t < 60 && q; t++) { const x = r.x + 1 + (hash(t, i, 400 + n) * (r.w - 4) | 0), y = r.y + 1 + (hash(t, i, 500 + n) * (r.h - 2) | 0); if (r.props >= q) break; const k = prop[t % prop.length], f = KIND[k].foot || [1, 1]; let ok = S.canPlace(x, y, k); for (let a = 0; a < f[0]; a++) if (lane(i, x + a, y)) ok = false; if (ok) { S.put(k, x, y); r.props = (r.props || 0) + 1; } } });
    for (const [x, y] of [[2, 2], [R[4].w - 4, 2], [2, R[4].h - 3], [R[4].w - 4, R[4].h - 3]]) S.put('tower_t', R[4].x + x, R[4].y + y);
    S.torches = []; R.forEach(r => { for (const f of [.2, .8]) { const x = r.x + Math.round(r.w * f); if (S.solid[S.i(x, r.y - 1)]) S.torches.push({ x: x * TILE + 8, y: r.y * TILE - 12 }); } });
    const door = (type, a, b, horiz) => { if (horiz) { const left = R[b].cx < R[a].cx, x = left ? R[b].x + R[b].w : R[b].x - 1; S.doors.push({ type, room: b, x: x * TILE, y: (R[1].cy - 1) * TILE, w: TILE, h: TILE * 3, open: false }); } else S.doors.push({ type, room: b, x: (R[a].cx - 1) * TILE, y: (R[b].y + R[b].h) * TILE, w: TILE * 3, h: TILE, open: false }); };
    door('lock', 1, 5, true); door('boss', 3, 4, false);
    S.chests = [{ id: 'key', room: 6, x: R[6].cx * TILE + 8, y: (R[6].cy) * TILE - 6, hidden: true, loot: 'key' }, { id: 'bosskey', room: 5, x: R[5].cx * TILE + 8, y: R[5].cy * TILE - 6, loot: 'bosskey' }, { id: 'vessel', room: 5, x: (R[5].cx + (mir ? 4 : -4)) * TILE + 8, y: R[5].cy * TILE - 6, loot: 'vessel' }, { id: 'gold', room: 2, x: (R[2].x + 2) * TILE + 8, y: (R[2].y + 2) * TILE, loot: 'gold' }];
    for (const c of S.chests) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const tx = Math.floor(c.x / TILE) + a, ty = Math.floor(c.y / TILE) + b, q = S.i(tx, ty); for (const o of [...S.objects(c.x - 60, c.y - 60, c.x + 60, c.y + 60)]) if (o.K.foot && tx >= o.tx && tx < o.tx + o.K.foot[0] && ty === o.ty) S.remove(o); if (S.g[q] !== G.WALL) set(tx, ty, G.FLOOR); }
    S.biomeAt = () => d.biome; return S;
  }
  Object.assign(FQ, { TILE, CH, G, KIND, BIOMES, LAYOUT, DUNGEONS, VILLAGES, CASTLE, Scene, hash, noise, fbm, buildWorld, buildHall, buildHouse, inside, buildDungeon, flood, fromOld, OLD, FOG: { w: W / 8, h: H / 8, ow: 50, oh: 35 }, roomToWorld: (rx, ry, x, y) => fromOld((rx + 12) * OLD.RW * TILE + x, (ry + 12) * OLD.RH * TILE + y) });
  if (typeof module !== 'undefined') module.exports = FQ;
})(typeof window !== 'undefined' ? window : globalThis);
