/* ファーレンクエスト: 描画（地面チャンクの焼き込み・静物・人物・光と天気）
   地面は 16×16 マスのチャンク単位で焼くが、模様もノイズも「世界座標」で揃えているので
   チャンクの境目は出ない。 */
(function () {
  'use strict';
  const FQ = window.FQ, { TILE, CH, G, KIND, noise, fbm, hash } = FQ;
  const DIR = 'assets/fahren/img/', IMG = {}, CU = CH * TILE;
  const PEOPLE = { hero: { w: 232, h: 284, cx: 116, by: 266, k: .137 }, man: { w: 200, h: 264, cx: 100, by: 250, k: .142 }, woman: { w: 200, h: 264, cx: 100, by: 250, k: .142 }, merchant: { w: 200, h: 264, cx: 100, by: 250, k: .142 } };
  const MON = ['ash_gargoyle', 'bat', 'boar', 'bog_witch', 'cactus_mimic', 'crystal_golem', 'desert_scarab', 'dune_serpent', 'dust_skull', 'forest_wisp', 'goblin_spear', 'goblin_warrior', 'lava_sprite', 'leaf_beetle', 'magma_hound', 'river_toad', 'sand_bandit', 'scorpion', 'slime', 'spider', 'stone_shooter', 'swamp_leech', 'worm', 'worm_hidden', 'dog', 'chicken'];
  const BOSS = ['boss_forest', 'boss_desert', 'boss_lake', 'boss_swamp', 'boss_mountain', 'boss_volcano', 'boss_sanctuary', 'boss_gran'];
  const CORE = ['ground', 'objects', 'castle', 'items', 'arm', 'hero_left', 'hero_down', 'hero_up', 'man_left', 'man_down', 'man_up', 'woman_left', 'woman_down', 'woman_up', 'merchant_down', ...MON];
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const loadOne = n => new Promise((ok, ng) => { const i = new Image(); i.onload = () => { IMG[n] = i; ok(); }; i.onerror = () => ng(new Error('画像を読み込めません: ' + n + '.webp')); i.src = DIR + n + '.webp'; });
  const load1 = n => IMG[n] ? Promise.resolve() : loadOne(n).catch(() => new Promise(r => setTimeout(r, 900)).then(() => loadOne(n)));
  async function load(progress) {
    let done = 0; const q = CORE.slice(); const work = async () => { while (q.length) { await load1(q.shift()); progress(++done / CORE.length); } };
    await Promise.all(Array.from({ length: 6 }, work)); makeTextures(); makeIndoor(); BOSS.reduce((p, b) => p.then(() => load1(b)), Promise.resolve()).catch(() => { });
  }

  // ---- 地面の模様（素材を色調整して 15 種へ増やす） ----
  const TEX = {}; const TS = 384;
  // 3×3 に詰めた絵は圧縮で隣のマスの色が端の数pxに滲み、繰り返すと細い線に見える。端を反対側と滑らかにつなぐ
  const heal = c => { const x = c.getContext('2d'), d = x.getImageData(0, 0, TS, TS), p = d.data, E = 2; const fix = (at) => { for (let q = 0; q < TS; q++) for (let k = 0; k < E * 2; k++) { const t = (k + 1) / (E * 2 + 1), i = at((TS - E + k) % TS, q), a = at(TS - E - 1, q), b = at(E, q); for (let n = 0; n < 3; n++) p[i + n] = p[a + n] * (1 - t) + p[b + n] * t; } }; fix((u, q) => (q * TS + u) * 4); fix((u, q) => (u * TS + q) * 4); x.putImageData(d, 0, 0); return c; };
  const cell = i => { const c = cv(TS, TS); c.getContext('2d').drawImage(IMG.ground, (i % 3) * TS, (i / 3 | 0) * TS, TS, TS, 0, 0, TS, TS); return heal(c); };
  const tint = (src, col, mode = 'multiply', a = 1) => { const c = cv(TS, TS), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = mode; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, TS, TS); return c; };
  function ramp(src, f) { const c = cv(TS, TS), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, TS, TS), p = d.data; let lo = 255, hi = 0; for (let i = 0; i < p.length; i += 16) { const l = (p[i] * 3 + p[i + 1] * 6 + p[i + 2]) / 10; if (l < lo) lo = l; if (l > hi) hi = l; } for (let i = 0; i < p.length; i += 4) { const l = ((p[i] * 3 + p[i + 1] * 6 + p[i + 2]) / 10 - lo) / (hi - lo || 1), r = f(l); p[i] = r[0]; p[i + 1] = r[1]; p[i + 2] = r[2]; } x.putImageData(d, 0, 0); return c; }
  function makeTextures() {
    const g = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(cell), T = TEX;
    T[G.GRASS] = g[0]; T[G.FOREST] = tint(g[0], '#8fae93'); T[G.SAND] = g[1]; T[G.ROCK] = tint(g[2], '#d6d2cc'); T[G.WET] = g[3]; T[G.MUD] = g[4]; T[G.SNOW] = g[8];
    T[G.ASH] = tint(g[2], '#8a6a62'); T[G.DIRT] = tint(tint(g[1], '#808080', 'saturation', .42), '#bfa88e'); T[G.COBBLE] = g[7]; T[G.FLOOR] = g[7]; T[G.PLANKH] = g[6]; T.water = g[5]; T.rock = g[2];
    const v = cv(TS, TS), x = v.getContext('2d'); x.translate(TS, 0); x.rotate(Math.PI / 2); x.drawImage(g[6], 0, 0); T[G.PLANKV] = v;
    T.lava = ramp(g[2], l => { const t = 1 - l; return t > .55 ? [255, 120 + (t - .55) * 280, 20 + (t - .55) * 160] : [70 + t * 330, 18 + t * 150, 10 + t * 14]; });
  }
  // 城の床石・壁石、家の漆喰壁（継ぎ目が絵の端と一致するので並べても線が出ない）
  function makeIndoor() {
    const T = TEX, S2 = TS / 2, stone = tint(tint(TEX.rock, '#808080', 'saturation', .85), '#ffffff', 'source-over', .62);
    { const c = cv(TS, TS), x = c.getContext('2d'); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = i * S2, b = j * S2; x.drawImage(stone, a, b, S2, S2, a, b, S2, S2); x.globalCompositeOperation = 'multiply'; x.fillStyle = (i + j) % 2 ? '#a99fb8' : '#f6ecdc'; x.fillRect(a, b, S2, S2); x.globalCompositeOperation = 'source-over'; x.save(); x.beginPath(); x.rect(a, b, S2, S2); x.clip(); for (let k = 0; k < 5; k++) { x.strokeStyle = (i + j) % 2 ? 'rgba(235,228,250,.22)' : 'rgba(120,100,110,.2)'; x.lineWidth = 1 + hash(k, i, j) * 2.4; x.beginPath(); let px = a + hash(k, i + 2, j) * S2, py = b; x.moveTo(px, py); while (py < b + S2) { px += (hash(k, py, i + j * 2) - .5) * 46; py += 22; x.lineTo(px, py); } x.stroke(); } const g = x.createLinearGradient(a, b, a + S2, b + S2); g.addColorStop(0, 'rgba(255,255,255,.26)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,24,50,.16)'); x.fillStyle = g; x.fillRect(a, b, S2, S2); x.restore(); x.strokeStyle = 'rgba(60,44,64,.5)'; x.lineWidth = 3; x.strokeRect(a, b, S2, S2); } T.marble = c; }
    const wall = (tone, brick) => { const c = cv(TS, TS), x = c.getContext('2d'); x.drawImage(stone, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = tone; x.fillRect(0, 0, TS, TS); x.globalCompositeOperation = 'source-over'; if (brick) for (let r = 0; r < 6; r++) for (let q = -1; q < 4; q++) { const a = q * 96 + (r % 2 ? 48 : 0), b = r * 64; x.fillStyle = `rgba(${hash((q + 4) % 4, r, 12) < .5 ? '255,246,230' : '70,54,66'},${.05 + hash((q + 4) % 4, r, 13) * .13})`; x.fillRect(a, b, 96, 64); x.strokeStyle = 'rgba(60,46,56,.55)'; x.lineWidth = 3; x.strokeRect(a, b, 96, 64); x.fillStyle = 'rgba(255,250,240,.4)'; x.fillRect(a + 2, b + 2, 92, 2.4); } return c; };
    T.ashlar = wall('#e8dccb', true); T.plaster = wall('#f0dfbd', false);
  }
  const U = { [G.PLANKH]: 64, [G.PLANKV]: 64, [G.COBBLE]: 96, [G.FLOOR]: 96 }; // 模様1枚が何uぶんか（指定なしは112）
  const ORDER = [G.WET, G.MUD, G.SAND, G.ROCK, G.ASH, G.SNOW, G.GRASS, G.FOREST, G.DIRT, G.COBBLE, G.FLOOR, G.PLANKH, G.PLANKV];
  const RANK = []; ORDER.forEach((t, i) => RANK[t] = i);

  // ---- チャンク ----
  const cache = new Map(); let CR = 4, tick = 0, tmpA, tmpB; const MR = 8, MP = 12, MS = CH * MR + MP * 2;
  function patternFill(x, tex, ox, oy, u, S) { const p = x.createPattern(tex, 'repeat'), k = u * CR / TS; p.setTransform(new DOMMatrix([k, 0, 0, k, -((ox % u + u) % u) * CR, -((oy % u + u) % u) * CR])); x.fillStyle = p; x.fillRect(0, 0, S, S); }
  function bake(sc, cx, cy) {
    const S = CU * CR, c = cv(S, S), x = c.getContext('2d'), ox = cx * CU, oy = cy * CU; if (!tmpA || tmpA.width !== S) { tmpA = cv(S, S); tmpB = cv(S, S); }
    const rank = new Int8Array(MS * MS), seen = new Set(), dun = sc.dungeon || sc.hall;
    for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) {
      const wx = cx * CH + (i - MP + .5) / MR, wy = cy * CH + (j - MP + .5) / MR;
      let tx = Math.floor(wx), ty = Math.floor(wy), g = sc.ground(Math.max(0, Math.min(sc.W - 1, tx)), Math.max(0, Math.min(sc.H - 1, ty)));
      if (g !== G.PLANKH && g !== G.PLANKV && g !== G.WALL) { const nx = (noise(wx * 1.1, wy * 1.1, 901) - .5) * 1.5 + (noise(wx * 3.1, wy * 3.1, 903) - .5) * .5, ny = (noise(wx * 1.1, wy * 1.1, 905) - .5) * 1.5 + (noise(wx * 3.1, wy * 3.1, 907) - .5) * .5; const g2 = sc.ground(Math.max(0, Math.min(sc.W - 1, Math.floor(wx + nx))), Math.max(0, Math.min(sc.H - 1, Math.floor(wy + ny)))); if (g2 !== G.PLANKH && g2 !== G.PLANKV && g2 !== G.WALL) g = g2; }
      const r = g === G.WATER || g === G.LAVA ? -1 : g === G.WALL ? 99 : RANK[g]; rank[j * MS + i] = r; if (r >= 0 && r < 99) seen.add(r);
    }
    const mask = cv(MS, MS), mx = mask.getContext('2d', { willReadFrequently: true }), md = mx.createImageData(MS, MS);
    const f0 = new Float32Array(MS * MS), f1 = new Float32Array(MS * MS), BR = 3;
    // 2値のまま使うとマス目の階段が見えるので、ぼかしてから締めて丸い輪郭にする
    const box = (s, d) => { for (let j = 0; j < MS; j++) { let v = 0; for (let i = -BR; i <= BR; i++) v += s[j * MS + Math.max(0, i)]; for (let i = 0; i < MS; i++) { d[i * MS + j] = v / (BR * 2 + 1); v += s[j * MS + Math.min(MS - 1, i + BR + 1)] - s[j * MS + Math.max(0, i - BR)]; } } };
    const setMask = t => { for (let i = 0; i < rank.length; i++) f0[i] = rank[i] >= t ? 1 : 0; box(f0, f1); box(f1, f0); box(f0, f1); box(f1, f0); for (let i = 0; i < rank.length; i++) { const v = Math.max(0, Math.min(1, (f0[i] - .36) / .28)); md.data[i * 4 + 3] = v * v * (3 - 2 * v) * 255; } mx.putImageData(md, 0, 0); };
    const kM = CR * TILE / MR, off = -MP * kM, sz = MS * kM; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    const a = tmpA.getContext('2d'), b = tmpB.getContext('2d'); a.imageSmoothingQuality = 'high'; const list = [...seen].sort((p, q) => p - q);
    list.forEach((r, n) => {
      const t = ORDER[r]; setMask(r); a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, S, S); patternFill(a, sc.hall && t === G.FLOOR ? TEX.marble : TEX[t], ox, oy, sc.hall && t === G.FLOOR ? 64 : U[t] || 112, S);
      if (sc.dungeon && t === G.FLOOR) { a.globalCompositeOperation = 'multiply'; a.fillStyle = dun.id === 'D3' ? '#a9c4d6' : dun.id === 'D7' ? '#dcd4ea' : dun.id === 'D8' ? '#9a7f90' : dun.id === 'D6' ? '#c49a8c' : dun.id === 'D1' ? '#a9bf9c' : dun.id === 'D4' ? '#a596b0' : '#cbbda8'; a.fillRect(0, 0, S, S); }
      a.globalCompositeOperation = 'destination-in'; a.drawImage(mask, off, off, sz, sz);
      const lo = n === 0 && rank.includes(-1);
      // 岸の段差（下の面へ落ちる影と、水際の白い泡）
      // 影は「余白つきのマスク」をずらして描く（切り取った後の絵をずらすと、区画の上端で上から落ちる影が欠けて段差になる）
      const shade = (col, al, dy) => { b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, S, S); b.drawImage(mask, off, off + dy * CR, sz, sz); b.globalCompositeOperation = 'source-in'; b.fillStyle = col; b.fillRect(0, 0, S, S); x.globalAlpha = al; x.drawImage(tmpB, 0, 0); x.globalAlpha = 1; };
      if (lo) { shade('#e9fbff', .34, 5.2); shade('#4a3a2b', .55, 3.6); shade('#4a3a2b', .95, 2.2); }
      else if (n && (t === G.GRASS || t === G.FOREST || t === G.SNOW || t === G.PLANKH || t === G.PLANKV || t === G.COBBLE)) shade('#1c1a12', .28, 1.1);
      x.drawImage(tmpA, 0, 0);
    });
    // 大きな濃淡（1マス1標本を滑らかに引き伸ばす）
    const v = cv(CH + 2, CH + 2), vx = v.getContext('2d'), vd = vx.createImageData(CH + 2, CH + 2);
    for (let j = 0; j < CH + 2; j++) for (let i = 0; i < CH + 2; i++) { const wx = cx * CH + i - 1, wy = cy * CH + j - 1, n = fbm(wx * .075, wy * .075, 333) - .5, q = (j * (CH + 2) + i) * 4; vd.data[q] = n > 0 ? 255 : 10; vd.data[q + 1] = n > 0 ? 236 : 24; vd.data[q + 2] = n > 0 ? 170 : 46; vd.data[q + 3] = Math.min(1, Math.abs(n) * 2.2) * 74; }
    vx.putImageData(vd, 0, 0); x.globalCompositeOperation = 'source-atop'; x.drawImage(v, -TILE * CR, -TILE * CR, (CH + 2) * TILE * CR, (CH + 2) * TILE * CR);
    // 草や石の小さな立体（陸の上だけ）
    x.setTransform(CR, 0, 0, CR, -ox * CR, -oy * CR);
    if (!dun) for (let j = cy * CH - 1; j < cy * CH + CH + 1; j++) for (let i = cx * CH - 1; i < cx * CH + CH + 1; i++) {
      const g = sc.ground(i, j); if (g !== G.GRASS && g !== G.FOREST && g !== G.WET) continue;
      for (let n = 0; n < 3; n++) { if (hash(i, j, 40 + n) > .55) continue; const px = (i + hash(i, j, 50 + n)) * TILE, py = (j + hash(i, j, 60 + n)) * TILE, h = 2.6 + hash(i, j, 70 + n) * 3; x.lineWidth = .55; for (let k = -2; k <= 2; k++) { x.strokeStyle = g === G.WET ? (k & 1 ? '#6f7a48' : '#42502f') : k & 1 ? '#86b04c' : '#3f6a2c'; x.globalAlpha = .75; x.beginPath(); x.moveTo(px + k * .5, py); x.quadraticCurveTo(px + k * .8, py - h * .6, px + k * 1.5, py - h + Math.abs(k) * .7); x.stroke(); } }
    }
    x.globalAlpha = 1; if (sc.hall) paintFloor(x, sc);
    // 接地影と平たい飾り
    const obs = [...sc.objects(ox - 80, oy - 60, ox + CU + 80, oy + CU + 60)];
    for (const o of obs) if (o.K.flat) sprite(x, o.k, o.x, o.y, o.w, o.flip);
    for (const o of obs) if (o.K.decal && !o.K.flat) sprite(x, o.k, o.x, o.y, o.w, o.flip);
    for (const o of obs) if (!o.K.decal) { const w = o.w * (o.k === 'tree' ? .42 : o.K.foot ? .46 : .34), h = Math.min(11, w * .34), s = x.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, 'rgba(8,10,20,.52)'); s.addColorStop(.6, 'rgba(8,10,20,.32)'); s.addColorStop(1, 'rgba(8,10,20,0)'); x.save(); x.translate(o.x + w * .12, o.y - 1); x.scale(w * 1.15, h); x.fillStyle = s; x.fillRect(-1, -1, 2, 2); x.restore(); }
    x.globalCompositeOperation = 'source-over'; if (dun) bakeWalls(sc, x, cx, cy); if (sc.hall) paintWall(x, sc);
    return c;
  }
  function bakeWalls(sc, x, cx, cy) {
    const hall = sc.hall, col = (sc.dungeon || hall).color, p = x.createPattern(hall ? hall.house ? TEX.plaster : TEX.ashlar : TEX[G.COBBLE], 'repeat'), pk = hall ? .125 : .21; p.setTransform(new DOMMatrix([pk, 0, 0, pk, 0, 0]));
    const W = (i, j) => sc.ground(i, j) === G.WALL, X0 = cx * CH - 1, Y0 = cy * CH - 2;
    for (let j = Y0; j < Y0 + CH + 5; j++) for (let i = X0; i < X0 + CH + 3; i++) {
      const px = i * TILE, py = j * TILE; if (!W(i, j)) { if (W(i, j - 1)) { const s = x.createLinearGradient(0, py, 0, py + 12); s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = s; x.fillRect(px, py, TILE + .3, 12); } for (const [d, a] of [[-1, 0], [1, 0]]) if (W(i + d, j)) { const s = x.createLinearGradient(d < 0 ? px : px + TILE, 0, d < 0 ? px + 7 : px + TILE - 7, 0); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = s; x.fillRect(px, py, TILE, TILE + .3); } continue; }
      x.fillStyle = '#0b0a11'; x.fillRect(px - .2, py - .2, TILE + .4, TILE + .4);
    }
    for (let j = Y0; j < Y0 + CH + 5; j++) for (let i = X0; i < X0 + CH + 3; i++) {
      if (!W(i, j)) continue; const px = i * TILE, py = j * TILE;
      if (hall && !W(i, j + 1)) { const h = hall.house ? 38 : 48, t = py + TILE - h; x.fillStyle = p; x.fillRect(px - .1, t, TILE + .2, h); const s = x.createLinearGradient(0, t, 0, t + h); s.addColorStop(0, 'rgba(30,18,30,.42)'); s.addColorStop(.3, 'rgba(30,18,30,.06)'); s.addColorStop(1, 'rgba(24,14,26,.46)'); x.fillStyle = s; x.fillRect(px - .1, t, TILE + .2, h); if (hall.house) { x.fillStyle = '#6b452a'; x.fillRect(px - .1, t, TILE + .2, 4); x.fillRect(px - .1, t + h - 5, TILE + .2, 5); if (i % 4 === 1) x.fillRect(px + 13, t, 5, h); x.fillStyle = 'rgba(255,220,160,.28)'; x.fillRect(px - .1, t + .4, TILE + .2, .8); } else { x.fillStyle = '#7c6a66'; x.fillRect(px - .1, t, TILE + .2, 4); x.fillStyle = col; x.fillRect(px - .1, t + 4, TILE + .2, 1.3); x.fillStyle = 'rgba(66,46,60,.85)'; x.fillRect(px - .1, t + h - 6, TILE + .2, 6); x.fillStyle = col; x.fillRect(px - .1, t + h - 7, TILE + .2, .9); } }
      else if (!W(i, j + 1)) { const h = 30, t = py + TILE - h; x.fillStyle = p; x.fillRect(px - .1, t, TILE + .2, h); const s = x.createLinearGradient(0, t, 0, t + h); s.addColorStop(0, 'rgba(20,16,30,.15)'); s.addColorStop(.5, 'rgba(12,10,20,.5)'); s.addColorStop(1, 'rgba(6,5,12,.86)'); x.fillStyle = s; x.fillRect(px - .1, t, TILE + .2, h); x.globalAlpha = .75; x.fillStyle = '#b9b0a4'; x.fillRect(px - .1, t, TILE + .2, 1.4); x.globalAlpha = .4; x.fillStyle = col; x.fillRect(px - .1, t + 4.5, TILE + .2, 1); x.globalAlpha = 1; }
      else for (const d of [-1, 1]) if (!W(i + d, j)) { x.fillStyle = 'rgba(150,140,140,.5)'; x.fillRect(d < 0 ? px : px + TILE - 1.4, py - .2, 1.4, TILE + .4); }
      if (!W(i, j - 1)) { x.fillStyle = 'rgba(170,160,150,.55)'; x.fillRect(px - .1, py, TILE + .2, 1.4); }
    }
  }
  // 室内の敷物・段・光（世界座標で描くので区画をまたいでもずれない）
  const RUGS = [['#7a2230', '#d8a94e', '#a83a44'], ['#2d4a72', '#d9bf7a', '#466c9c'], ['#3d5a34', '#d8b765', '#5d8150']];
  function paintFloor(x, sc) {
    if (sc.hall.house) { const [a, b, d] = RUGS[sc.hall.rug], X = sc.mid - 40, Y = 11 * TILE - 2; x.fillStyle = 'rgba(20,10,6,.35)'; x.fillRect(X + 1, Y + 1.4, 80, 34); x.fillStyle = a; x.fillRect(X, Y, 80, 34); x.strokeStyle = b; x.lineWidth = 1.4; x.strokeRect(X + 3, Y + 3, 74, 28); x.fillStyle = d; x.fillRect(X + 6, Y + 6, 68, 22); x.strokeStyle = b; x.lineWidth = .8; for (let i = 0; i < 5; i++) { const px = X + 14 + i * 13; x.beginPath(); x.moveTo(px, Y + 8); x.lineTo(px + 6, Y + 17); x.lineTo(px, Y + 26); x.lineTo(px - 6, Y + 17); x.closePath(); x.stroke(); } for (let i = 0; i < 17; i++) for (const q of [-2, 80]) { x.fillStyle = '#e0c58c'; x.fillRect(X + q, Y + 1 + i * 2, 2, .8); } return; }
    const M = sc.mid, dais = (w, y0, y1, f) => { x.fillStyle = 'rgba(255,248,236,.32)'; x.fillRect(M - w, y0, w * 2, y1 - y0); const g = x.createLinearGradient(0, y1, 0, y1 + f); g.addColorStop(0, '#a08c92'); g.addColorStop(1, '#5d4a5c'); x.fillStyle = g; x.fillRect(M - w, y1, w * 2, f); x.fillStyle = '#d9b060'; x.fillRect(M - w, y1 - 1, w * 2, 1.4); for (const s of [-1, 1]) { x.fillStyle = 'rgba(30,16,36,.3)'; x.fillRect(s < 0 ? M - w - 3 : M + w, y0, 3, y1 - y0 + f); } };
    dais(104, 8 * TILE, 13 * TILE + 14, 6); dais(92, 8 * TILE, 12 * TILE + 14, 6);
    const w = 27, y0 = 12 * TILE + 2, y1 = 47 * TILE; const g = x.createLinearGradient(M - w, 0, M + w, 0); g.addColorStop(0, '#6d1220'); g.addColorStop(.5, '#a5263a'); g.addColorStop(1, '#651020'); x.fillStyle = 'rgba(20,8,20,.4)'; x.fillRect(M - w - 1, y0, w * 2 + 3, y1 - y0 + 2); x.fillStyle = g; x.fillRect(M - w, y0, w * 2, y1 - y0);
    for (const [y, a] of [[12 * TILE + 14, .34], [13 * TILE + 14, .34]]) { x.fillStyle = `rgba(20,4,12,${a})`; x.fillRect(M - w, y, w * 2, 6); }
    x.fillStyle = '#d8a94e'; for (const s of [-1, 1]) { x.fillRect(M + s * (w - 3) - .8, y0, 1.6, y1 - y0); x.globalAlpha = .7; x.fillRect(M + s * (w - 6) - .3, y0, .6, y1 - y0); x.globalAlpha = 1; } x.strokeStyle = 'rgba(230,184,90,.55)'; x.lineWidth = .9; for (let y = 15 * TILE; y < y1 - 12; y += 26) { x.beginPath(); x.moveTo(M, y - 9); x.lineTo(M + 8, y); x.lineTo(M, y + 9); x.lineTo(M - 8, y); x.closePath(); x.stroke(); x.fillStyle = 'rgba(230,184,90,.5)'; x.beginPath(); x.arc(M, y, 1.7, 0, 7); x.fill(); }
    x.globalCompositeOperation = 'lighter'; const C = ['#4a86d8', '#c9a04a', '#b44a78', '#5ab08a']; for (const [k, y, cs] of [[9.6, 8, 0], [14.2, 8, 1], [25.8, 8, 2], [30.4, 8, 3], [13, 34, 1], [27, 34, 0]]) { const X = k * TILE, Y = y * TILE, l = x.createLinearGradient(0, Y, 0, Y + 92); l.addColorStop(0, C[cs]); l.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = .26; x.fillStyle = l; x.beginPath(); x.moveTo(X - 7, Y); x.lineTo(X + 7, Y); x.lineTo(X + 24, Y + 92); x.lineTo(X - 2, Y + 92); x.closePath(); x.fill(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  function paintWall(x, sc) {
    if (sc.hall.house) { const X = sc.hall.win * TILE, Y = 5 * TILE - 29; x.fillStyle = '#5a3820'; x.fillRect(X - 10, Y - 2, 20, 21); const g = x.createLinearGradient(0, Y, 0, Y + 17); g.addColorStop(0, '#bfe4ff'); g.addColorStop(1, '#f7f0c8'); x.fillStyle = g; x.fillRect(X - 8, Y, 16, 17); x.fillStyle = '#5a3820'; x.fillRect(X - .8, Y, 1.6, 17); x.fillRect(X - 8, Y + 7.6, 16, 1.6); x.fillStyle = '#8a5a34'; x.fillRect(X - 12, Y + 18, 24, 2.6); return; }
    for (const k of [9.6, 14.2, 25.8, 30.4]) sprite(x, 'window', k * TILE, 8 * TILE - 9, 17); for (const k of [11.9, 16.4, 23.6, 28.1]) sprite(x, 'drape', k * TILE, 8 * TILE - 8, 12.5); for (const k of [13, 27]) sprite(x, 'window', k * TILE, 34 * TILE - 9, 17); for (const k of [15.4, 24.6]) sprite(x, 'drape', k * TILE, 34 * TILE - 8, 12.5);
  }
  function sprite(x, k, px, py, w, flip) { const a = FQ_ATLAS.objects[k === 'wallv' ? 'wall' : k]; if (!a) return; if (k === 'wallv') { x.drawImage(IMG.objects, a[0] + 112, a[1], 76, a[3], px - 8.3, py - 30, 16.6, 32); return; } const h = w * a[3] / a[2], im = IMG[a[4] || 'objects']; if (flip) { x.save(); x.translate(px, 0); x.scale(-1, 1); x.drawImage(im, a[0], a[1], a[2], a[3], -w / 2, py - h + 2, w, h); x.restore(); } else x.drawImage(im, a[0], a[1], a[2], a[3], px - w / 2, py - h + 2, w, h); }
  function chunk(sc, cx, cy, force) { const k = sc.id + ':' + cx + ',' + cy, ver = sc.version[cy * sc.cw + cx]; let e = cache.get(k); if (e && e.ver === ver) { e.t = tick; return e.c; } if (!force) return e ? e.c : null; e = { c: bake(sc, cx, cy), t: tick, ver }; cache.set(k, e); const LIM = innerWidth < 900 ? 16 : 26; if (cache.size > LIM) { const o = [...cache].sort((a, b) => a[1].t - b[1].t); for (let i = 0; i < cache.size - LIM; i++) if (o[i][1].t < tick - 2) { o[i][1].c.width = 1; cache.delete(o[i][0]); } } return e.c; }
  function drawGround(ctx, sc, cam, t) {
    tick++; const z = cam.z, L = cam.x - cam.w / 2, T = cam.y - cam.h / 2, W = cam.w * z, H = cam.h * z;
    const c0 = Math.max(0, Math.floor(L / CU)), c1 = Math.min(sc.cw - 1, Math.floor((L + cam.w) / CU)), r0 = Math.max(0, Math.floor(T / CU)), r1 = Math.min(sc.chh - 1, Math.floor((T + cam.h) / CU));
    ctx.setTransform(1, 0, 0, 1, 0, 0); let wet = false, hot = false; const x0 = Math.floor(L / TILE) - 1, x1 = Math.ceil((L + cam.w) / TILE) + 1, y0 = Math.floor(T / TILE) - 1, y1 = Math.ceil((T + cam.h) / TILE) + 1;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const g = sc.ground(x, y); if (g === G.WATER) wet = true; else if (g === G.LAVA) hot = true; }
    ctx.fillStyle = '#0b0a11'; ctx.fillRect(0, 0, W, H);
    const flow = (tex, u, dx, dy, a, op) => { const p = ctx.createPattern(tex, 'repeat'), k = u * z / TS; p.setTransform(new DOMMatrix([k, 0, 0, k, (-L + dx) * z, (-T + dy) * z])); ctx.globalAlpha = a; ctx.globalCompositeOperation = op || 'source-over'; ctx.fillStyle = p; };
    if (wet) { flow(TEX.water, 128, t * 3.2, Math.sin(t * .5) * 3, 1); ctx.fillRect(0, 0, W, H); flow(TEX.water, 181, -t * 4.1, t * 2.2, .42, 'soft-light'); ctx.fillRect(0, 0, W, H); flow(TEX.water, 77, t * 2.3 + Math.sin(t) * 2, -t * 1.6, .13, 'lighter'); ctx.fillRect(0, 0, W, H); }
    if (hot) { const lay = () => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (sc.ground(x, y) === G.LAVA || sc.ground(x - 1, y) === G.LAVA || sc.ground(x + 1, y) === G.LAVA || sc.ground(x, y - 1) === G.LAVA || sc.ground(x, y + 1) === G.LAVA) ctx.fillRect(Math.floor((x * TILE - L) * z), Math.floor((y * TILE - T) * z), Math.ceil(TILE * z) + 1, Math.ceil(TILE * z) + 1); }; flow(TEX.lava, 118, t * 1.6, Math.sin(t * .3) * 4, 1); lay(); flow(TEX.lava, 171, -t * 2, t, .26 + Math.sin(t * 1.4) * .07, 'lighter'); lay(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; let baked = 0;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const im = chunk(sc, c, r, true), px = Math.round((c * CU - L) * z), py = Math.round((r * CU - T) * z); ctx.drawImage(im, px, py, Math.round(((c + 1) * CU - L) * z) - px, Math.round(((r + 1) * CU - T) * z) - py); }
    // 進行方向のチャンクを1枚だけ先に焼く（画面へ入った瞬間に引っ掛からないように）
    for (let r = Math.max(0, r0 - 1); r <= Math.min(sc.chh - 1, r1 + 1) && !baked; r++) for (let c = Math.max(0, c0 - 1); c <= Math.min(sc.cw - 1, c1 + 1); c++) { if (c >= c0 && c <= c1 && r >= r0 && r <= r1) continue; const dx = c < c0 ? L - (c + 1) * CU : c > c1 ? c * CU - L - cam.w : 0, dy = r < r0 ? T - (r + 1) * CU : r > r1 ? r * CU - T - cam.h : 0; if (Math.max(dx, dy) < 110 && !chunk(sc, c, r, false)) { chunk(sc, c, r, true); baked = 1; break; } }
  }
  function drawObject(ctx, o, t, wind) { const s = o.K.sway ? Math.sin(t * 1.1 + o.ph) * .012 * o.K.sway * wind + (o.hit || 0) * Math.sin(t * 40) * .06 : 0; ctx.globalAlpha = o.a ?? 1; if (s) { ctx.save(); ctx.transform(1, 0, s, 1, -s * o.y, 0); sprite(ctx, o.k, o.x, o.y, o.w, o.flip); ctx.restore(); } else sprite(ctx, o.k, o.x, o.y, o.w, o.flip); ctx.globalAlpha = 1; }
  function shadow(ctx, x, y, w, a = .42) { ctx.globalAlpha = a; ctx.fillStyle = '#070a14'; ctx.beginPath(); ctx.ellipse(x + 1, y, w, w * .36, 0, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1; }

  // 被弾の白点滅・凍りつき等の色替え（1枚の使い回し）
  let fl; function tinted(img, sx, sy, w, h, col, a) { fl = fl || cv(290, 290); const x = fl.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, 290, 290); x.drawImage(img, sx, sy, w, h, 0, 0, w, h); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, w, h); return fl; }
  function person(ctx, who, dir, frame, x, y, o = {}) {
    const d = dir === 'right' ? 'left' : dir, im = IMG[who + '_' + d] || IMG[who + '_down'], P = PEOPLE[who], k = P.k * (o.s || 1); if (!im) return;
    ctx.save(); ctx.translate(x, y); if (o.rot) { ctx.translate(0, -13); ctx.rotate(o.rot); ctx.translate(0, 13); } ctx.scale((dir === 'right' ? -1 : 1) * k * (o.sx || 1), k * (o.sy || 1)); if (o.a != null) ctx.globalAlpha = o.a;
    const sx = (frame % 5) * P.w, sy = (frame / 5 | 0) * P.h; if (o.tint) ctx.drawImage(tinted(im, sx, sy, P.w, P.h, o.tint, o.ta ?? .7), 0, 0, P.w, P.h, -P.cx, -P.by, P.w, P.h); else ctx.drawImage(im, sx, sy, P.w, P.h, -P.cx, -P.by, P.w, P.h); ctx.restore();
  }
  function monster(ctx, type, phase, x, y, size, o = {}) {
    const im = IMG[type], C = type.startsWith('boss_') ? 280 : 176; if (!im) { shadow(ctx, x, y, size * .4); return; } const f = ((Math.floor(phase * 12) % 12) + 12) % 12, k = size / C, sx = (f % 4) * C, sy = (f / 4 | 0) * C;
    ctx.save(); ctx.translate(x, y); if (o.rot) { ctx.translate(0, -size * .4); ctx.rotate(o.rot); ctx.translate(0, size * .4); } ctx.scale((o.flip ? -1 : 1) * k * (o.sx || 1), k * (o.sy || 1)); if (o.a != null) ctx.globalAlpha = o.a;
    if (o.tint) ctx.drawImage(tinted(im, sx, sy, C, C, o.tint, o.ta ?? .75), 0, 0, C, C, -C / 2, -C + 4, C, C); else ctx.drawImage(im, sx, sy, C, C, -C / 2, -C + 4, C, C); ctx.restore();
  }
  function item(ctx, k, x, y, h, rot = 0, o = {}) { const a = FQ_ATLAS.items[k], w = h * a[2] / a[3]; ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (o.a != null) ctx.globalAlpha = o.a; if (o.sx != null) ctx.scale(o.sx, 1); ctx.drawImage(IMG.items, a[0], a[1], a[2], a[3], -w / 2, -h / 2, w, h); ctx.restore(); }
  // 剣を持つ腕: 肩を軸に ang（右=0, 下=+90°）へ向ける
  function swordArm(ctx, sx, sy, ang, o = {}) { const L = 11; ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang - Math.PI / 2); const im = IMG.arm, w = L * im.width / im.height; const s = FQ_ATLAS.items.sword, sh = 21 * (o.s || 1), sw = sh * s[2] / s[3]; ctx.save(); ctx.translate(0, L * .9); ctx.rotate(Math.PI); ctx.drawImage(IMG.items, s[0], s[1], s[2], s[3], -sw / 2, -sh + 4, sw, sh); if (o.glow) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o.glow; ctx.drawImage(IMG.items, s[0], s[1], s[2], s[3], -sw / 2, -sh + 4, sw, sh); } ctx.restore(); ctx.drawImage(im, -w / 2, -1, w, L + 1); ctx.restore(); }

  // ---- 光（暗さを敷いて、灯りの所だけ抜く） ----
  let dk; const Q = .25;
  function lighting(ctx, cam, color, alpha, lights) {
    if (alpha < .02) return; const w = Math.ceil(cam.w * cam.z * Q), h = Math.ceil(cam.h * cam.z * Q); if (!dk || dk.width !== w || dk.height !== h) dk = cv(w, h); const x = dk.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); x.globalAlpha = alpha; x.fillStyle = color; x.fillRect(0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out';
    const z = cam.z * Q, L = cam.x - cam.w / 2, T = cam.y - cam.h / 2;
    for (const l of lights) { const px = (l.x - L) * z, py = (l.y - T) * z, r = l.r * z; if (px < -r || py < -r || px > w + r || py > h + r) continue; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(0,0,0,${l.a ?? .95})`); g.addColorStop(.45, `rgba(0,0,0,${(l.a ?? .95) * .6})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(dk, 0, 0, cam.w * cam.z, cam.h * cam.z);
    ctx.globalCompositeOperation = 'lighter'; for (const l of lights) { if (!l.c) continue; const px = (l.x - L) * cam.z, py = (l.y - T) * cam.z, r = l.r * .8 * cam.z; if (px < -r || py < -r || px > w / Q + r || py > h / Q + r) continue; const g = ctx.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, l.c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = (l.g ?? .2) * Math.min(1, alpha * 1.7); ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  let vig; function vignette(ctx, w, h, a) { if (!vig || vig.width !== 256) { vig = cv(256, 256); const x = vig.getContext('2d'), g = x.createRadialGradient(128, 128, 80, 128, 128, 185); g.addColorStop(0, 'rgba(4,6,16,0)'); g.addColorStop(1, 'rgba(4,6,16,.85)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); } ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(vig, 0, 0, w, h); ctx.globalAlpha = 1; }
  let cloud; function clouds(ctx, cam, t, a) { if (!cloud) { const n = 128; cloud = cv(n, n); const x = cloud.getContext('2d'), d = x.createImageData(n, n), P = 6; const pn = (u, v) => { const x0 = Math.floor(u), y0 = Math.floor(v); let fx = u - x0, fy = v - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const h = (i, j) => hash(((i % P) + P) % P, ((j % P) + P) % P, 555); return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy; }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = pn(i / n * P, j / n * P); d.data[(j * n + i) * 4 + 3] = Math.max(0, Math.min(1, (v - .55) * 4)) * 255; } x.putImageData(d, 0, 0); } const p = ctx.createPattern(cloud, 'repeat'), k = 620 * cam.z / 128; p.setTransform(new DOMMatrix([k, 0, 0, k, (t * 7 - cam.x + cam.w / 2) * cam.z, (t * 3 - cam.y + cam.h / 2) * cam.z])); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.fillStyle = p; ctx.fillRect(0, 0, cam.w * cam.z, cam.h * cam.z); ctx.globalAlpha = 1; }

  // ---- 全体地図 ----
  const MC = { [G.GRASS]: [104, 148, 74], [G.FOREST]: [52, 98, 58], [G.SAND]: [214, 186, 122], [G.ROCK]: [142, 132, 122], [G.WET]: [96, 104, 74], [G.MUD]: [92, 74, 98], [G.WATER]: [52, 116, 168], [G.ASH]: [92, 66, 62], [G.SNOW]: [226, 234, 242], [G.DIRT]: [186, 150, 104], [G.COBBLE]: [186, 178, 166], [G.PLANKV]: [150, 108, 66], [G.PLANKH]: [150, 108, 66], [G.LAVA]: [232, 104, 36], [G.FLOOR]: [150, 142, 150], [G.WALL]: [16, 15, 24] };
  function mapImage(sc) { const c = cv(sc.W * 2, sc.H * 2), x = c.getContext('2d'), d = x.createImageData(sc.W * 2, sc.H * 2); for (let y = 0; y < sc.H * 2; y++) for (let X = 0; X < sc.W * 2; X++) { const m = MC[sc.ground(X >> 1, y >> 1)], n = .9 + hash(X, y, 3) * .14 + (fbm(X * .03, y * .03, 333) - .5) * .4, i = (y * sc.W * 2 + X) * 4; d.data[i] = m[0] * n; d.data[i + 1] = m[1] * n; d.data[i + 2] = m[2] * n; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); for (const b of sc.buckets) for (const o of b) { if (!o.K.foot && o.k !== 'reeds') continue; const c1 = o.k === 'tree' ? '#2f5a34' : o.k === 'pine' ? '#6d8f95' : o.k === 'house' ? '#a8503c' : o.k === 'castle' ? '#8c3346' : /wall|tower|gate/.test(o.k) ? '#6a6670' : o.k === 'peak' ? '#8b8179' : null; if (!c1) continue; x.fillStyle = c1; if (o.K.foot && o.K.foot[0] > 1) x.fillRect(o.tx * 2, (o.ty - o.K.foot[1] + 1) * 2, o.K.foot[0] * 2, o.K.foot[1] * 2); else { x.beginPath(); x.arc(o.x / 8, o.y / 8 - 1, 1.7, 0, 7); x.fill(); } } return c; }
  FQ.Art = { IMG, load, load1, BOSS, drawGround, drawObject, sprite, shadow, person, monster, item, swordArm, lighting, vignette, clouds, mapImage, chunk, TEX, cache, setRes(z) { const n = z > 3.1 ? 4 : z > 2.1 ? 3 : 2; if (n !== CR) { CR = n; cache.clear(); } }, get CR() { return CR; } };
})();
