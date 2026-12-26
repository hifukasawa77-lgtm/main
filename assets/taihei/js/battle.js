/* 太平風雲記 — 合戦（ヘックス戦）。前半 BattleModel は画面を持たない規則、後半 BattleView は描画と操作。 */
'use strict';

const BT = {
  cols: 14, rows: 9, turns: 14, unitMen: 95, maxUnits: 10,
  terrain: {
    plain: { jp: '平地', en: 'Plain', cost: 1, def: 1, color: [122, 134, 82] },
    field: { jp: '田', en: 'Paddy', cost: 2, def: 0.94, color: [140, 150, 86] },
    forest: { jp: '森', en: 'Forest', cost: 2, def: 1.22, color: [66, 92, 54] },
    hill: { jp: '丘', en: 'Hill', cost: 2, def: 1.28, color: [128, 118, 76] },
    mountain: { jp: '山', en: 'Mountain', cost: 3, def: 1.42, color: [104, 98, 76] },
    river: { jp: '川', en: 'River', cost: 3, def: 0.78, color: [66, 112, 128] },
    ford: { jp: '渡し', en: 'Ford', cost: 1, def: 0.92, color: [126, 128, 92] },
    sea: { jp: '海', en: 'Sea', cost: 9, def: 1, color: [44, 92, 116], block: true },
    wall: { jp: '城壁', en: 'Rampart', cost: 3, def: 1.5, color: [120, 110, 84] },
    gate: { jp: '城門', en: 'Gate', cost: 2, def: 1.2, color: [132, 114, 84] },
    keep: { jp: '本陣', en: 'Headquarters', cost: 1, def: 1.35, color: [138, 124, 92] },
  },
  doctrines: {
    balanced: { jp: '均整', en: 'Balanced', note: { jp: '徒・弓・騎馬をほどよく', en: 'A mix of foot, bow and horse' }, mix: ['kachi', 'yumi', 'kiba', 'kachi', 'naginata', 'yumi', 'kachi', 'kiba', 'nobushi', 'kachi'] },
    cavalry: { jp: '騎馬駆け', en: 'Cavalry', note: { jp: '平地と弓に強い', en: 'Strong on plains and against bows' }, mix: ['kiba', 'kiba', 'kachi', 'kiba', 'yumi', 'kiba', 'kachi', 'kiba', 'kiba', 'yumi'] },
    archers: { jp: '矢戦', en: 'Archery', note: { jp: '徒武者に強い。近寄られると脆い', en: 'Beats foot, weak up close' }, mix: ['yumi', 'naginata', 'yumi', 'yumi', 'kachi', 'yumi', 'naginata', 'yumi', 'kachi', 'yumi'] },
    guerrilla: { jp: '山岳・奇襲', en: 'Guerrilla', note: { jp: '森と山で力を出す', en: 'Excels in forest and mountain' }, mix: ['nobushi', 'akutou', 'yumi', 'nobushi', 'naginata', 'akutou', 'nobushi', 'yumi', 'kachi', 'nobushi'] },
  },
  tactics: {
    rally: { jp: '鼓舞', en: 'Rally', cost: 2, note: { jp: '味方全隊の士気 +16', en: 'All units +16 morale' } },
    charge: { jp: '突撃', en: 'Charge', cost: 3, note: { jp: 'この手番の攻め +35%', en: '+35% attack this turn' } },
    shield: { jp: '堅陣', en: 'Hold Fast', cost: 2, note: { jp: '次の手番まで守り +40%', en: '+40% defence until next turn' } },
    fire: { jp: '火矢の計', en: 'Fire Arrows', cost: 3, plan: true, aim: 3, note: { jp: '敵1隊へ火矢を放つ（雨・雪では使えない）', en: 'Burn one enemy unit (not in rain or snow)' } },
    kagyu: { jp: '火牛の計', en: 'Fire Oxen', cost: 5, plan: true, aim: 4, note: { jp: '松明を付けた牛の群れが敵1隊とその隣を蹴散らす', en: 'Torch-horned oxen trample a unit and its neighbours' } },
    youchi: { jp: '夜討ちの計', en: 'Night Raid', cost: 4, plan: true, once: true, note: { jp: '近くの敵すべてを襲い、士気を大きく下げる（一度だけ）', en: 'Strike every nearby foe and break morale (once)' } },
    mizu: { jp: '水攻めの計', en: 'Flood', cost: 4, plan: true, once: true, note: { jp: '川・渡し・田と、その隣にいる敵を押し流す（一度だけ）', en: 'Sweep away foes on or beside water and paddies (once)' } },
    rakuseki: { jp: '落石の計', en: 'Rockfall', cost: 3, plan: true, note: { jp: '丘・山・城壁にいる味方が、近くの敵へ岩を落とす', en: 'Units on heights or ramparts drop boulders on nearby foes' } },
    skill: { jp: '固有技', en: 'Signature', cost: 4, once: true, note: { jp: '名将だけの技（一度だけ）', en: 'A hero’s own technique (once)' } },
  },
};
const UNIT_KANJI = { kachi: '徒', yumi: '弓', kiba: '騎', naginata: '薙', souhei: '僧', akutou: '悪', nobushi: '伏', kaizoku: '海' };

function hexKey(c, r) { return c + ',' + r; }
function hexNeighbors(c, r) {
  const o = r & 1, d = [[-1, 0], [1, 0], [o - 1, -1], [o, -1], [o - 1, 1], [o, 1]];
  return d.map(([x, y]) => [c + x, r + y]).filter(([x, y]) => x >= 0 && y >= 0 && x < BT.cols && y < BT.rows);
}
function hexDist(a, b) {
  const q = (h) => h.c - ((h.r - (h.r & 1)) >> 1), aq = q(a), bq = q(b);
  return Math.max(Math.abs(aq - bq), Math.abs(a.r - b.r), Math.abs(aq + a.r - bq - b.r));
}

class BattleModel {
  /* rng は srand(state) を包んだ関数。同じセーブから始めた合戦は同じ地形になる */
  constructor(state, order, opts) {
    opts = opts || {};
    this.state = state; this.order = order; this.rng = () => srand(state);
    this.turn = 1; this.side = 'atk'; this.over = null; this.events = []; this.nextId = 1;
    this.season = seasonOf(state.month);
    const w = this.rng();
    this.weather = w < 0.6 ? 'clear' : (w < 0.78 ? 'mist' : (this.season === 'winter' ? 'snow' : 'rain'));
    const ev = order.kind === 'event', to = state.provinces[order.toId], di = ev ? { terrain: DATA.provById[order.toId].terrain, fort: (order.fort || 0) * 0.25, castle: order.fort || 0, stand: 1 } : defenceInfo(state, to);
    this.castle = di.castle; this.kind = di.terrain;
    this.buildMap();
    const defTroops = order.defTroops != null ? order.defTroops : to.garrison;
    const mul = (camp, foe, train) => trainMul(train) * campCombatMul(state, camp, foe);
    this.sides = {
      atk: this.makeSide('atk', order.campId, order.genId, order.troops, mul(order.campId, order.defCampId, order.train) * seasonMul(state, order.toId), order.fromId),
      def: this.makeSide('def', order.defCampId, order.defGenId, defTroops, mul(order.defCampId, order.campId, ev ? 55 : to.train) * di.stand * (di.castle ? 0.94 : 0.98), order.toId),
    };
    this.units = [];
    this.deploy('atk', opts.atkDoctrine || this.pickDoctrine('atk')); this.deploy('def', opts.defDoctrine || this.pickDoctrine('def'));
    this.beginSide('atk');
  }
  cell(c, r) { return this.cells[hexKey(c, r)]; }
  terrainAt(u) { return this.cell(u.c, u.r).t; }
  buildMap() {
    const { cols, rows } = BT, rng = this.rng; this.cells = {};
    const share = { mountain: { mountain: 0.2, hill: 0.2, forest: 0.24, field: 0.02 }, coast: { hill: 0.1, forest: 0.14, field: 0.1, mountain: 0.02 }, plain: { hill: 0.08, forest: 0.13, field: 0.16, mountain: 0.02 } }[this.kind] || {};
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) this.cells[hexKey(c, r)] = { c, r, t: 'plain' };
    // 地形は塊で置く（1マスずつ乱数で散らすと、まだら模様になって戦場に見えない）
    for (const [t, ratio] of Object.entries(share)) {
      let left = Math.round(cols * rows * ratio);
      while (left > 0) {
        let c = 2 + Math.floor(rng() * (cols - 3)), r = Math.floor(rng() * rows);
        for (let k = 0, n = 2 + Math.floor(rng() * 4); k < n && left > 0; k++) { const x = this.cells[hexKey(c, r)]; if (x.t === 'plain' && c > 1) x.t = t; left--; const nb = hexNeighbors(c, r); [c, r] = nb[Math.floor(rng() * nb.length)]; }
      }
    }
    if (this.kind === 'coast') for (let c = 0; c < cols; c++) { const d = 1 + Math.round(0.5 + 0.7 * Math.sin(c * 0.8 + rng() * 0.6)); for (let r = rows - d; r < rows; r++) this.cells[hexKey(c, r)].t = 'sea'; }
    // 川は上から下へ一筋。必ず渡しを2つ以上置く
    if (rng() < (this.kind === 'mountain' ? 0.45 : 0.62)) {
      let c = 4 + Math.floor(rng() * 4); const path = [];
      for (let r = 0; r < rows; r++) { const x = this.cells[hexKey(c, r)]; if (x.t === 'sea') break; x.t = 'river'; path.push(x); const s = rng(); const nx = r & 1 ? (s < 0.5 ? c : c + 1) : (s < 0.5 ? c - 1 : c); c = clamp(nx, 3, 8); if (!hexNeighbors(x.c, x.r).some(([a, b]) => a === c && b === r + 1)) c = x.c; }
      this.riverPath = path; const f = [Math.floor(path.length * 0.25), Math.floor(path.length * 0.7)];
      for (const i of f) if (path[i]) path[i].t = 'ford';
    }
    const kr = this.kind === 'coast' ? 3 : 4, keep = { c: cols - 3, r: kr }; this.keep = keep;
    const ring = hexNeighbors(keep.c, keep.r);
    for (const [c, r] of ring) this.cells[hexKey(c, r)].t = 'plain';
    if (this.castle >= 1) {
      const west = ring.slice().sort((a, b) => a[0] - b[0] || Math.abs(a[1] - kr) - Math.abs(b[1] - kr));
      const wall = this.castle >= 2 ? ring : west.slice(0, 4);
      for (const [c, r] of wall) this.cells[hexKey(c, r)].t = 'wall';
      const g = this.gate = this.cells[hexKey(keep.c - 1, keep.r)]; g.t = 'gate'; g.max = g.hp = this.castle >= 2 ? 90 : 55;
    }
    this.cells[hexKey(keep.c, keep.r)].t = 'keep';
    for (let r = 1; r < rows - 1; r++) for (let c = 0; c < 2; c++) { const x = this.cells[hexKey(c, r)]; if (x.t === 'mountain' || x.t === 'river') x.t = 'plain'; }
    // 念のため: 攻め手の陣から本陣まで必ず道が通るようにする
    const seen = new Set(['0,' + kr]), q = [[0, kr]];
    while (q.length) { const [c, r] = q.pop(); for (const [x, y] of hexNeighbors(c, r)) if (!seen.has(hexKey(x, y)) && !BT.terrain[this.cells[hexKey(x, y)].t].block) { seen.add(hexKey(x, y)); q.push([x, y]); } }
    if (!seen.has(hexKey(keep.c, keep.r))) for (let c = 0; c < keep.c; c++) if (this.cells[hexKey(c, kr)].t === 'sea') this.cells[hexKey(c, kr)].t = 'plain';
  }
  makeSide(id, campId, genId, troops, mul, provId) {
    const st = this.state, g = st.generals[genId] || null;
    const subs = campId && st.camps[campId] ? campGenerals(st, campId).filter((x) => x.id !== genId && !x.isEmperor && x.province === provId).sort((a, b) => b.stats.tosotsu - a.stats.tosotsu).slice(0, 2) : [];
    return { id, campId, gen: g, subs, troops: Math.round(troops), mul, gauge: 2 + (g ? Math.round(g.stats.chiryaku / 28) : 1), max: 8, charge: false, shield: false, routed: 0, used: {}, free: planOf(this.order, id), trait: g ? traitOf(g) : null };
  }
  pickDoctrine(id) { const k = this.kind === 'mountain' ? ['guerrilla', 'archers', 'balanced'] : ['balanced', 'cavalry', 'balanced', 'archers']; return id === 'def' && this.castle ? 'archers' : k[Math.floor(this.rng() * k.length)]; }
  deploy(id, doctrine) {
    const s = this.sides[id], mix = BT.doctrines[doctrine].mix, n = clamp(Math.round(s.troops / BT.unitMen), 2, BT.maxUnits), prov = this.state.provinces[id === 'atk' ? this.order.fromId : this.order.toId];
    s.doctrine = doctrine;
    const types = mix.slice(0, n);
    if (this.order.kind !== 'event' && prov.owner === s.campId) { if (facEffect(prov, 'loyaltyRegen') && n > 3) types[n - 1] = 'souhei'; if (this.kind === 'coast' && facEffect(prov, 'naval') && n > 4) types[n - 2] = 'kaizoku'; }
    if (id === 'atk' && s.campId && this.state.akutou[s.campId] && this.state.akutou[s.campId].count > 0 && n > 2) types[2] = 'akutou';
    const spots = [];
    if (id === 'atk') for (let c = 0; c < 3; c++) for (let r = 0; r < BT.rows; r++) spots.push([c, r, Math.abs(r - 4) + (2 - c) * 1.5]);
    else for (let c = this.keep.c - 3; c < BT.cols; c++) for (let r = 0; r < BT.rows; r++) spots.push([c, r, hexDist({ c, r }, this.keep) * 2 + (c >= this.keep.c ? 1.2 : 0)]);
    spots.sort((a, b) => a[2] - b[2]);
    const men = Math.floor(s.troops / n);
    types.forEach((type, i) => {
      const spot = spots.find(([c, r]) => !BT.terrain[this.cell(c, r).t].block && this.cell(c, r).t !== 'river' && !this.unitAt(c, r)); if (!spot) return;
      const gen = i === 0 ? s.gen : (s.subs[i - 1] || null), size = i === 0 ? s.troops - men * (n - 1) : men;
      this.units.push({ id: this.nextId++, side: id, type, c: spot[0], r: spot[1], men: size, max: size, morale: 70 + (UNITS[type].moraleBonus || 0) + (gen ? gen.stats.tosotsu / 10 : 0), gen: gen ? gen.id : null, lead: i === 0, moved: false, acted: false, dir: id === 'atk' ? 1 : -1 });
    });
  }
  unitAt(c, r) { return this.units.find((u) => u.c === c && u.r === r && u.men > 0) || null; }
  alive(side) { return this.units.filter((u) => u.side === side && u.men > 0); }
  men(side) { return this.alive(side).reduce((s, u) => s + u.men, 0); }
  beginSide(side) {
    this.side = side; const s = this.sides[side]; s.shield = false; s.charge = false;
    if (this.turn > 1) s.gauge = Math.min(s.max, s.gauge + 1);
    for (const u of this.alive(side)) { u.moved = false; u.acted = false; const t = this.terrainAt(u); if (t === 'keep') u.morale = Math.min(110, u.morale + 6); }
  }
  moveCost(u, c, r) {
    const t = this.cell(c, r).t, def = BT.terrain[t]; let k = def.cost;
    if (t === 'gate' && u.side === 'atk' && this.cell(c, r).hp > 0) return 99; // 門は叩き破るまで通れない。塁を越えるのは遅いができる
    if (def.block) return u.type === 'kaizoku' ? 1 : 99;
    if (u.type === 'kiba' && (t === 'forest' || t === 'mountain' || t === 'field' || t === 'wall')) k += 1;
    if ((u.type === 'nobushi' || u.type === 'akutou') && (t === 'forest' || t === 'hill' || t === 'mountain')) k = Math.max(1, k - 1);
    if (u.type === 'kaizoku' && t === 'river') k = 1;
    if (u.side === 'def' && (t === 'wall' || t === 'gate')) k = 1;
    if (this.weather === 'snow' && k < 3) k += (c + r) % 2 ? 1 : 0;
    return k;
  }
  /* 動ける場所。敵の隣に入るとそこで止まる。隣の1マスへは必ず動ける */
  reach(u) {
    const max = UNITS[u.type].move, out = new Map([[hexKey(u.c, u.r), { c: u.c, r: u.r, cost: 0, prev: null }]]), q = [out.get(hexKey(u.c, u.r))];
    const foeNear = (c, r) => hexNeighbors(c, r).some(([x, y]) => { const o = this.unitAt(x, y); return o && o.side !== u.side; });
    while (q.length) {
      q.sort((a, b) => a.cost - b.cost); const cur = q.shift();
      if (cur.cost > 0 && foeNear(cur.c, cur.r)) continue;
      for (const [c, r] of hexNeighbors(cur.c, cur.r)) {
        const o = this.unitAt(c, r), step = this.moveCost(u, c, r); if ((o && o.side !== u.side) || step >= 99) continue;
        let cost = cur.cost + step; if (cost > max) { if (cur.cost === 0) cost = max; else continue; }
        const k = hexKey(c, r), old = out.get(k); if (old && old.cost <= cost) continue;
        const n = { c, r, cost, prev: cur }; out.set(k, n); q.push(n);
      }
    }
    for (const [k, v] of out) if (this.unitAt(v.c, v.r) && !(v.c === u.c && v.r === u.r)) v.pass = true;
    return out;
  }
  range(u, c, r) { let n = UNITS[u.type].range; const t = this.cell(c, r).t; if (n > 1 && (t === 'hill' || t === 'mountain' || t === 'wall')) n += 1; if (n > 1 && this.weather !== 'clear') n = Math.max(1, n - 1); return n; }
  targets(u, c, r) { if (c == null) { c = u.c; r = u.r; } const n = this.range(u, c, r); return this.units.filter((e) => e.side !== u.side && e.men > 0 && hexDist({ c, r }, e) <= n && !(u.type !== 'yumi' && u.side === 'atk' && this.shutGate(e))); }
  /* 閉じた門の内側の兵には、弓しか届かない（先に門を破る） */
  shutGate(e) { const g = this.gate; return !!(g && g.hp > 0 && e.c === g.c && e.r === g.r); }
  defMul(u, t) { const d = BT.terrain[t].def; const b = UNITS[u.type].terrainBonus; let m = UNITS[u.type].def * d; if (b && (b[t] || (t === 'hill' && b.mountain))) m *= 1.2; if ((t === 'wall' || t === 'gate' || t === 'keep') && u.side === 'atk') m = UNITS[u.type].def * 1.05; if (this.sides[u.side].shield) m *= 1.4; return m; }
  genFor(u) { return u.gen ? this.state.generals[u.gen] : null; }
  strike(a, d, pos, counter) {
    const at = pos ? this.cell(pos.c, pos.r).t : this.terrainAt(a), dt = this.terrainAt(d), A = this.sides[a.side], lead = A.gen, g = this.genFor(a);
    let m = UNITS[a.type].atk * advantage(a.type, d.type) * A.mul * (0.8 + 0.2 * generalMul(lead)) * (g ? 1 + g.stats.busou / 420 : 1);
    if (at === 'hill' || at === 'mountain') m *= 1.1; if (at === 'river') m *= 0.72;
    if (a.type === 'akutou' && d.men === d.max) m *= 1 + UNITS.akutou.ambushBonus;
    if (a.type === 'kiba' && (dt === 'wall' || dt === 'gate' || dt === 'forest' || dt === 'mountain')) m *= 0.72;
    if (a.type === 'kiba' && dt === 'plain' && !counter) m *= 1.12;
    if (A.charge && !counter) m *= A.trait === 'mou' ? 1.45 : 1.35;
    const flank = this.units.filter((x) => x.side === a.side && x.men > 0 && x !== a && hexDist(x, d) === 1).length; m *= 1 + Math.min(3, flank) * 0.09;
    m *= 0.62 + Math.min(100, a.morale) / 230;
    const D = this.sides[d.side], res = this.defMul(d, dt) * D.mul * (0.8 + 0.2 * generalMul(D.gen));
    return Math.pow(a.men, 0.92) * 0.42 * m / res * (counter ? 0.62 : 1);
  }
  preview(a, d, pos) {
    const dist = hexDist(pos || a, d), out = Math.min(d.men, this.strike(a, d, pos)); const back = dist <= this.range(d, d.c, d.r) && !(dist > 1 && UNITS[d.type].range < 2) ? Math.min(a.men, this.strike(Object.assign({}, d, { men: d.men - out }), Object.assign({}, a, pos || {}), null, true)) : 0;
    return { out: Math.round(out), back: Math.round(back), dist };
  }
  move(u, node) {
    if (this.over || u.moved || u.side !== this.side || node.pass) return false;
    const path = []; for (let n = node; n; n = n.prev) path.unshift([n.c, n.r]);
    this.emit({ t: 'move', id: u.id, path }); if (path.length > 1) u.dir = Math.sign((node.c + (node.r & 1) / 2) - (u.c + (u.r & 1) / 2)) || u.dir; u.c = node.c; u.r = node.r; u.moved = true;
    if (u.side === 'atk' && u.c === this.keep.c && u.r === this.keep.r) this.finish('atk', 'keep');
    return true;
  }
  attack(a, d) {
    if (this.over || a.acted || a.side !== this.side || !this.targets(a).includes(d)) return false;
    a.acted = true; a.moved = true; const p = this.preview(a, d), j = () => 0.88 + this.rng() * 0.24;
    const out = Math.round(p.out * j()); this.emit({ t: 'attack', a: a.id, d: d.id, ranged: p.dist > 1, out, back: 0 });
    const e = this.events[this.events.length - 1]; this.hurt(d, out, a);
    if (d.men > 0 && p.back > 0) { e.back = Math.round(p.back * j()); this.hurt(a, e.back, d); }
    this.sides[a.side].gauge = Math.min(this.sides[a.side].max, this.sides[a.side].gauge + 0.25);
    this.checkOver(); return true;
  }
  /* 城門を叩く。破れば全隊が門を通れる */
  canBatter(u, c, r) { const g = this.gate; return !!(g && g.hp > 0 && u.side === 'atk' && u.type !== 'yumi' && hexDist({ c: c == null ? u.c : c, r: r == null ? u.r : r }, g) === 1); }
  batterPower(u) { return Math.round(Math.sqrt(u.men) * 2.3 * ({ kiba: 0.6, akutou: 1.35, souhei: 1.2 }[u.type] || 1) * (this.sides.atk.charge ? 1.35 : 1)); }
  batter(u) {
    if (this.over || u.acted || u.side !== this.side || !this.canBatter(u)) return false;
    const g = this.gate, n = Math.min(g.hp, Math.round(this.batterPower(u) * (0.88 + this.rng() * 0.24))); u.acted = true; u.moved = true; g.hp -= n;
    this.emit({ t: 'gate', a: u.id, c: g.c, r: g.r, out: n, broke: g.hp <= 0 }); if (g.hp <= 0) for (const x of this.alive('def')) x.morale -= 7;
    return true;
  }
  /* 石落とし: 塁の上の守り手は、寄せ手の手番が終わるたびに真下の敵へ石を落とす */
  dropRocks() {
    if (!this.castle) return;
    for (const d of this.alive('def')) { const t = this.terrainAt(d); if (t !== 'wall' && t !== 'gate') continue; const v = this.alive('atk').filter((a) => hexDist(a, d) === 1 && !['wall', 'gate', 'keep'].includes(this.terrainAt(a))).sort((a, b) => b.men - a.men)[0]; if (!v) continue; const n = Math.max(3, Math.round(v.men * 0.075 * (0.8 + this.rng() * 0.4))); this.emit({ t: 'rocks', a: d.id, d: v.id, out: n }); this.hurt(v, n, d); if (this.over) return; }
    this.checkOver();
  }
  hurt(u, n, by) {
    n = Math.min(u.men, Math.max(0, Math.round(n))); const before = u.men; u.men -= n; u.morale -= n / Math.max(1, before) * 62 + 2;
    const S = this.sides[u.side];
    if (u.men <= u.max * 0.12 || u.morale < 18) {
      S.routed += u.men; this.emit({ t: 'rout', id: u.id, c: u.c, r: u.r }); u.men = 0;
      if (by) by.morale = Math.min(110, by.morale + 9);
      for (const x of this.alive(u.side)) x.morale -= u.lead ? 16 : (hexDist(x, u) <= 2 ? 6 : 2);
    }
  }
  /* 計略。出陣前に選んだものは、一度だけ采配を使わない */
  costOf(side, kind) { return this.sides[side].free === kind ? 0 : BT.tactics[kind].cost; }
  foes(side) { return this.alive(side === 'atk' ? 'def' : 'atk'); }
  canTactic(side, kind) {
    const s = this.sides[side], t = BT.tactics[kind]; if (this.over || s.gauge < this.costOf(side, kind) || (t.once && s.used[kind])) return false;
    if (kind === 'skill') return !!(s.gen && HERO_SKILLS[s.gen.id] && this.alive(side).some((u) => u.lead));
    if (kind === 'fire' && (this.weather === 'rain' || this.weather === 'snow')) return false;
    return !(kind === 'charge' && s.charge) && !(kind === 'shield' && s.shield) && !(t.plan && !this.planTargets(side, kind).length);
  }
  /* その計略が届く敵。aim のある計略は、この中から一隊を選ぶ */
  planTargets(side, kind) {
    const own = this.alive(side), near = (e, n) => own.some((u) => hexDist(u, e) <= n), t = BT.tactics[kind], wet = (c, r) => { const x = this.cell(c, r); return x && ['river', 'ford', 'field'].includes(x.t); }, high = own.filter((u) => ['hill', 'mountain', 'wall', 'gate'].includes(this.terrainAt(u)));
    if (t.aim) return this.foes(side).filter((e) => near(e, t.aim)); if (kind === 'youchi') return this.foes(side).filter((e) => near(e, 2));
    if (kind === 'mizu') return this.foes(side).filter((e) => wet(e.c, e.r) || hexNeighbors(e.c, e.r).some(([c, r]) => ['river', 'ford'].includes(this.cell(c, r).t)));
    if (kind === 'rakuseki') return this.foes(side).filter((e) => high.some((u) => hexDist(u, e) <= 2) && !['wall', 'mountain'].includes(this.terrainAt(e))).sort((a, b) => b.men - a.men).slice(0, 2); return [];
  }
  fireTargets(side) { return this.planTargets(side, 'fire'); }
  tactic(side, kind, target) {
    if (side !== this.side || !this.canTactic(side, kind)) return false;
    const s = this.sides[side], t = BT.tactics[kind], can = t.plan ? this.planTargets(side, kind) : []; if (t.aim && (!target || !can.includes(target))) return false;
    s.gauge -= this.costOf(side, kind); if (s.free === kind) s.free = null; s.used[kind] = true;
    const e = { t: 'tactic', side, kind, id: target ? target.id : null, gen: s.gen ? s.gen.id : null, hits: [] }, wit = (0.85 + (s.gen ? s.gen.stats.chiryaku : 45) / 300) * (s.trait === 'chi' || (s.trait === 'umi' && kind === 'mizu') ? 1.2 : 1), hit = (u, rate, mor) => { if (u.men <= 0) return; const m0 = u.men; u.morale -= mor; this.hurt(u, u.men * rate * wit); e.hits.push({ id: u.id, out: m0 - u.men }); }; this.emit(e);
    if (kind === 'rally') for (const u of this.alive(side)) u.morale = Math.min(110, u.morale + (s.trait === 'ryo' ? 22 : 16));
    if (kind === 'charge') s.charge = true; if (kind === 'shield') s.shield = true;
    if (kind === 'fire') hit(target, { forest: 0.3, field: 0.16, wall: 0.24, gate: 0.24, keep: 0.22, river: 0.05, sea: 0.12 }[this.terrainAt(target)] || 0.18, 10);
    if (kind === 'kagyu') { const by = this.foes(side).filter((x) => x !== target && hexDist(x, target) === 1), soft = (u) => (['wall', 'gate', 'keep'].includes(this.terrainAt(u)) ? 0.5 : 1); hit(target, 0.26 * soft(target), 16); for (const u of by) hit(u, 0.11 * soft(u), 8); }
    if (kind === 'youchi') for (const u of can) hit(u, 0.07, 12); if (kind === 'mizu') for (const u of can) hit(u, 0.2, 9); if (kind === 'rakuseki') for (const u of can) hit(u, 0.17, 8);
    if (kind === 'skill') this.useSkill(side, HERO_SKILLS[s.gen.id][2], hit);
    this.checkOver(); return true;
  }
  useSkill(side, fx, hit) {
    const s = this.sides[side], own = this.alive(side), lead = own.find((u) => u.lead), foes = this.foes(side).sort((a, b) => hexDist(a, lead) - hexDist(b, lead)), up = (n) => { for (const u of own) u.morale = Math.min(110, u.morale + n); };
    if (fx === 'storm') { s.charge = true; up(10); } if (fx === 'wall') { s.shield = true; up(12); } if (fx === 'awe') for (const u of foes) u.morale = Math.max(19, u.morale - 14);
    if (fx === 'ambush') for (const u of foes.slice(0, 3)) hit(u, 0.14, 8); if (fx === 'volley') for (const u of foes.filter((x) => own.some((o) => hexDist(o, x) <= 3))) hit(u, 0.1, 5);
    if (fx === 'mend') { for (const u of own) u.men = Math.min(u.max, Math.round(u.men + u.max * 0.1)); up(8); }
  }
  endSide() {
    if (this.over) return;
    if (this.side === 'atk') { this.dropRocks(); if (this.over) return; this.beginSide('def'); }
    else { this.turn += 1; if (this.turn > BT.turns) return this.finish('def', 'time'); this.beginSide('atk'); }
    this.emit({ t: 'side', side: this.side, turn: this.turn });
  }
  checkOver() {
    if (this.over) return;
    const a = this.men('atk'), d = this.men('def'), A = this.sides.atk.troops, D = this.sides.def.troops;
    if (!this.alive('def').length || d < D * 0.14) this.finish('atk', 'rout'); else if (!this.alive('atk').length || a < A * 0.16) this.finish('def', 'rout');
  }
  finish(winner, why) { if (!this.over) { this.over = { winner, why }; this.emit({ t: 'over', winner, why }); } }
  retreat(side) { this.finish(side === 'atk' ? 'def' : 'atk', 'retreat'); }
  emit(e) { this.events.push(e); }
  /* 盤の結果を、国の兵数へ戻す。潰走した兵の一部は戻ってくる */
  result() {
    const w = this.over ? this.over.winner : 'def', left = (id) => this.men(id) + this.sides[id].routed * (w === id ? 0.7 : 0.45);
    const a = Math.min(this.order.troops, Math.round(left('atk') * (w === 'atk' ? 1 : 0.85))), d = Math.min(this.sides.def.troops, Math.round(left('def') * (w === 'def' ? 1 : 0.7)));
    return { winner: w, atkLeft: a, defLeft: d, why: this.over ? this.over.why : 'time', turns: Math.min(this.turn, BT.turns) };
  }
  /* 1隊ぶんの判断。委任中のプレイヤー側も同じものを使う */
  aiUnit(u) {
    const foes = this.alive(u.side === 'atk' ? 'def' : 'atk'); if (!foes.length) return;
    const nodes = [...this.reach(u).values()].filter((n) => !n.pass), goal = this.keep, isDef = u.side === 'def';
    const near = Math.min(...foes.map((f) => hexDist(f, goal))), engage = !isDef || near <= 6 || this.turn > 5 || foes.some((f) => hexDist(f, u) <= 4);
    let best = null;
    for (const n of nodes) {
      const t = this.cell(n.c, n.r).t, dGoal = hexDist(n, goal); let base = (BT.terrain[t].def - 1) * 22 - n.cost * 0.15;
      if (u.side === 'atk') { base -= dGoal * 4.2; if (dGoal === 0) base += 1000; const pals = this.alive('atk').filter((x) => x !== u && hexDist(x, n) <= 2).length; base += Math.min(3, pals) * 2; } else { base -= dGoal * (u.lead ? 7 : (engage ? 1.6 : 4)); if (u.lead && dGoal === 0) base += 34; if (!u.lead && engage) base -= Math.min(...foes.map((f) => hexDist(f, n))) * 2.4; }
      if (u.lead && !isDef) base -= foes.filter((f) => hexDist(f, n) <= 1).length * 5;
      let gain = 0, target = null;
      for (const f of this.targets(u, n.c, n.r)) { const p = this.preview(u, f, n), v = p.out - p.back * 0.75 + (p.out >= f.men * 0.88 ? 45 : 0) + (f.lead ? 12 : 0); if (!target || v > gain) { gain = v; target = f; } }
      if (target && gain < -12 && u.side === 'def') { target = null; gain = 0; }
      let batter = false; if (this.canBatter(u, n.c, n.r) && gain < 16) { batter = true; target = null; gain = 24; }
      const score = base + gain * 0.9; if (!best || score > best.score) best = { score, n, target, batter };
    }
    if (best.n.c !== u.c || best.n.r !== u.r) this.move(u, best.n);
    if (!this.over && best.batter) this.batter(u);
    else if (!this.over && best.target && best.target.men > 0) this.attack(u, best.target);
    u.moved = true; u.acted = true;
  }
  aiTactics(side) {
    const s = this.sides[side], own = this.alive(side), avg = own.reduce((x, u) => x + u.morale, 0) / Math.max(1, own.length), close = own.filter((u) => this.targets(u).length || this.fireTargets(side).some((f) => hexDist(f, u) <= 3)).length;
    if (avg < 48 && this.canTactic(side, 'rally')) return this.tactic(side, 'rally');
    const top = (k) => this.planTargets(side, k).sort((a, b) => b.men - a.men)[0], n = (k) => this.planTargets(side, k).length;
    if (s.free && this.canTactic(side, s.free) && (BT.tactics[s.free].aim || n(s.free) >= 2 || this.turn > 5)) return this.tactic(side, s.free, BT.tactics[s.free].aim ? top(s.free) : null);
    if (close >= 2 && this.canTactic(side, 'skill') && this.rng() < 0.5) return this.tactic(side, 'skill');
    for (const [k, min, p] of [['mizu', 3, 0.6], ['kagyu', 1, 0.3], ['youchi', 3, 0.3], ['rakuseki', 1, 0.45]]) if (n(k) >= min && this.canTactic(side, k) && this.rng() < p) return this.tactic(side, k, BT.tactics[k].aim ? top(k) : null);
    const fire = top('fire');
    if (fire && s.gauge >= 4 && this.canTactic(side, 'fire') && this.rng() < 0.5) return this.tactic(side, 'fire', fire);
    if (close >= own.length * 0.5 && this.canTactic(side, 'charge') && this.rng() < 0.6) return this.tactic(side, 'charge');
    if (side === 'def' && close >= 2 && this.canTactic(side, 'shield') && this.rng() < 0.35) return this.tactic(side, 'shield');
    return false;
  }
  aiOrder(side) { const g = this.keep; return this.alive(side).filter((u) => !u.acted).sort((a, b) => (UNITS[b.type].range - UNITS[a.type].range) || (a.lead - b.lead) || hexDist(a, g) - hexDist(b, g)); }
  aiSide(side) { this.aiTactics(side); for (const u of this.aiOrder(side)) { if (this.over) return; if (u.men > 0) this.aiUnit(u); } }
  playOut() { let guard = 80; while (!this.over && guard-- > 0) { this.aiSide(this.side); this.endSide(); } if (!this.over) this.finish('def', 'time'); return this.result(); }
}

/* ==========================================================================
 * 描画と操作
 * ========================================================================== */
class BattleView {
  /* hooks: { done(result), status(), message(jp,en) } / player: 'atk' | 'def' */
  constructor(canvas, model, player, hooks) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.m = model; this.player = player; this.hooks = hooks || {};
    this.sel = null; this.mode = null; this.hover = null; this.anim = []; this.pops = []; this.ghosts = []; this.seen = model.events.length; this.busy = false; this.auto = false; this.closed = false; this.speed = 1; this.errors = []; this.cursor = { c: 2, r: 4 };
    this.pos = new Map(model.units.map((u) => [u.id, this.center(u.c, u.r)])); this.shown = new Map(model.units.map((u) => [u.id, u.men]));
    this.onPress = (e) => { this.drag = { x: e.clientX, y: e.clientY, ox: this.ox, oy: this.oy, moved: false }; };
    this.onMove = (e) => { const d = this.drag; if (d) { const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 8) d.moved = true; if (d.moved) { this.ox = d.ox + dx; this.oy = d.oy + dy; this.goal = null; this.clampPan(); this.dirty = true; return; } } this.hover = this.pick(e); this.dirty = true; };
    this.onDown = (e) => { const d = this.drag; this.drag = null; if (d && d.moved) return; const h = this.pick(e); if (h) this.click(h.c, h.r); }; this.onCancel = () => { this.drag = null; }; this.onKey = (e) => this.key(e);
    canvas.addEventListener('pointerdown', this.onPress); canvas.addEventListener('pointercancel', this.onCancel); canvas.addEventListener('pointermove', this.onMove); canvas.addEventListener('pointerup', this.onDown); canvas.addEventListener('keydown', this.onKey); this.onSize = () => this.resize(); window.addEventListener('resize', this.onSize); if (window.ResizeObserver) { this.ro = new ResizeObserver(() => { const r = canvas.getBoundingClientRect(); if (Math.abs(r.width - this.w) > 1 || Math.abs(r.height - this.h) > 1) this.resize(); }); this.ro.observe(canvas); }
    this.resize(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop); TaiheiSfx.play('horagai'); if (player === 'def') this.runAI('atk');
  }
  destroy() { this.closed = true; if (this.ro) this.ro.disconnect(); window.removeEventListener('resize', this.onSize); this.cv.removeEventListener('pointerdown', this.onPress); this.cv.removeEventListener('pointercancel', this.onCancel); this.cv.removeEventListener('pointermove', this.onMove); this.cv.removeEventListener('pointerup', this.onDown); this.cv.removeEventListener('keydown', this.onKey); }
  /* 盤の座標は 1マス=高さ約92 の論理単位。画面へは拡大率だけ掛ける */
  center(c, r) { return [60 + c * 92 + (r & 1) * 46, 64 + r * 80]; }
  get bw() { return 60 * 2 + (BT.cols - 1) * 92 + 46; }
  get bh() { return 64 * 2 + (BT.rows - 1) * 80; }
  resize() { const r = this.cv.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = dpr; this.cv.width = Math.round(this.w * dpr); this.cv.height = Math.round(this.h * dpr); const fit = Math.min(this.w / this.bw, this.h / this.bh); this.s = Math.max(fit, Math.min(0.58, this.h / this.bh)); this.ox = (this.w - this.bw * this.s) / 2; this.oy = (this.h - this.bh * this.s) / 2; this.goal = null; if (this.s > fit + 0.01) { const us = this.m.alive(this.player), k = us.length || 1; this.look(us.reduce((t, u) => t + this.pos.get(u.id)[0], 0) / k, us.reduce((t, u) => t + this.pos.get(u.id)[1], 0) / k, true); } this.dirty = true; }
  /* 画面が狭いときは盤を大きく見せ、ドラッグと自動追従で動かす */
  clampPan() { const f = (o, view, board) => (board <= view ? (view - board) / 2 : clamp(o, view - board, 0)); this.ox = f(this.ox, this.w, this.bw * this.s); this.oy = f(this.oy, this.h, this.bh * this.s); }
  look(x, y, now) { if (this.bw * this.s <= this.w + 1 && this.bh * this.s <= this.h + 1) return; const a = [this.ox, this.oy]; this.ox = this.w / 2 - x * this.s; this.oy = this.h / 2 - y * this.s; this.clampPan(); if (now) return; this.goal = [this.ox, this.oy]; [this.ox, this.oy] = a; }
  pick(e) { const r = this.cv.getBoundingClientRect(), x = (e.clientX - r.left - this.ox) / this.s, y = (e.clientY - r.top - this.oy) / this.s; let best = null; for (const h of Object.values(this.m.cells)) { const [a, b] = this.center(h.c, h.r), d = Math.hypot(a - x, b - y); if (d < 54 && (!best || d < best.d)) best = { d, c: h.c, r: h.r }; } return best; }
  mine() { return !this.busy && !this.m.over && this.m.side === this.player && !this.auto; }
  setSel(u) { this.sel = u; this.reachMap = u && !u.moved ? this.m.reach(u) : null; this.dirty = true; if (this.hooks.status) this.hooks.status(); }
  click(c, r) {
    if (!this.mine()) return; const m = this.m, o = m.unitAt(c, r);
    if (this.mode) { if (o && m.planTargets(this.player, this.mode).includes(o)) { m.tactic(this.player, this.mode, o); this.sync(); } this.mode = null; return this.setSel(null); }
    if (o && o.side === this.player) return this.setSel(o === this.sel ? null : o);
    const u = this.sel; if (!u || u.acted) return;
    if (o) {
      if (m.targets(u).includes(o)) { m.attack(u, o); this.sync(); return this.setSel(null); }
      if (!u.moved) { // 射程の外の敵を選んだら、攻められる場所のうち最も守りの固い所へ動いてから攻める
        const n = [...this.reachMap.values()].filter((x) => !x.pass && m.targets(u, x.c, x.r).includes(o)).sort((a, b) => (hexDist(b, o) - hexDist(a, o)) || (BT.terrain[m.cell(b.c, b.r).t].def - BT.terrain[m.cell(a.c, a.r).t].def))[0];
        if (n) { m.move(u, n); if (!m.over && o.men > 0) m.attack(u, o); this.sync(); return this.setSel(null); }
      } return;
    }
    if (m.gate && m.gate.hp > 0 && c === m.gate.c && r === m.gate.r && u.side === 'atk' && u.type !== 'yumi') {
      const n = m.canBatter(u) ? null : (!u.moved && [...this.reachMap.values()].filter((x) => !x.pass && m.canBatter(u, x.c, x.r)).sort((a, b) => BT.terrain[m.cell(b.c, b.r).t].def - BT.terrain[m.cell(a.c, a.r).t].def)[0]);
      if (n) m.move(u, n); if (m.canBatter(u)) { m.batter(u); this.sync(); this.setSel(null); } return;
    }
    const n = this.reachMap && this.reachMap.get(hexKey(c, r)); if (n && !n.pass && !u.moved) { m.move(u, n); this.sync(); this.setSel(m.targets(u).length || m.canBatter(u) ? u : null); }
  }
  key(e) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); this.cursor = { c: clamp(this.cursor.c + d[0], 0, BT.cols - 1), r: clamp(this.cursor.r + d[1], 0, BT.rows - 1) }; this.hover = this.cursor; this.dirty = true; } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.hover = this.cursor; this.click(this.cursor.c, this.cursor.r); } else if (e.key === 'Tab' && this.mine() && !e.shiftKey) { const l = this.m.alive(this.player).filter((u) => !u.acted); if (l.length && this.sel !== l[l.length - 1]) { e.preventDefault(); const u = l[(l.indexOf(this.sel) + 1) % l.length]; this.cursor = { c: u.c, r: u.r }; this.setSel(u); } }
  }
  useTactic(kind) { if (!this.mine() || !this.m.canTactic(this.player, kind)) return; if (BT.tactics[kind].aim) { this.mode = this.mode === kind ? null : kind; this.dirty = true; return this.hooks.status && this.hooks.status(); } this.m.tactic(this.player, kind); this.sync(); this.setSel(null); }
  endTurn() { if (!this.mine()) return; this.setSel(null); this.m.endSide(); this.sync(); if (!this.m.over) this.runAI(this.m.side); }
  toggleAuto() { this.auto = !this.auto; if (this.auto && !this.busy && !this.m.over) this.runAI(this.m.side); if (this.hooks.status) this.hooks.status(); }
  skip() { if (this.m.over) return; this.auto = true; this.m.playOut(); this.anim = []; this.seen = this.m.events.length; this.settle(); this.finishIfOver(); }
  retreat() { if (!this.m.over) { this.m.retreat(this.player); this.sync(); } }
  settle() { for (const u of this.m.units) { this.pos.set(u.id, this.center(u.c, u.r)); this.shown.set(u.id, u.men); } this.dirty = true; }
  async runAI(side) {
    this.busy = true; if (this.hooks.status) this.hooks.status(); await this.wait(260);
    while (!this.closed && !this.m.over && (this.m.side !== this.player || this.auto)) { const s = this.m.side; this.m.aiTactics(s); this.sync(); await this.idle(); for (const u of this.m.aiOrder(s)) { if (this.closed || this.m.over) break; if (u.men > 0 && !u.acted) { this.m.aiUnit(u); this.sync(); await this.idle(); } } if (!this.m.over) { this.m.endSide(); this.sync(); } }
    this.busy = false; if (!this.closed && this.hooks.status) this.hooks.status(); this.finishIfOver();
  }
  wait(ms) { return new Promise((r) => setTimeout(r, REDUCED.matches ? 0 : ms / this.speed)); }
  async idle() { let n = 0; while (this.anim.length && !this.closed && n++ < 400) await new Promise((r) => setTimeout(r, 16)); }
  sync() { for (; this.seen < this.m.events.length; this.seen++) this.anim.push(this.m.events[this.seen]); this.dirty = true; if (this.hooks.status) this.hooks.status(); this.finishIfOver(); }
  async finishIfOver() { if (!this.m.over || this.finished) return; this.finished = true; await this.idle(); await this.wait(700); if (!this.closed) this.hooks.done && this.hooks.done(this.m.result()); }
  step(now) {
    const e = this.anim[0]; if (!e) return false; if (e.t0 == null) { e.t0 = now; this.begin(e); }
    const dur = REDUCED.matches ? 0 : ({ move: 120 * Math.max(1, (e.path || []).length - 1), attack: 430, gate: 520, rocks: 620, rout: 260, tactic: BT.tactics[e.kind] && (BT.tactics[e.kind].plan || e.kind === 'skill') ? 1250 : 620, side: 420, over: 100 }[e.t] || 100) / this.speed, k = dur ? clamp((now - e.t0) / dur, 0, 1) : 1; e.k = k;
    if (e.t === 'move' && e.path.length > 1) { const f = k * (e.path.length - 1), i = Math.min(e.path.length - 2, Math.floor(f)), a = this.center(...e.path[i]), b = this.center(...e.path[i + 1]), t = f - i; this.pos.set(e.id, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    if (k >= 1) { if (e.t === 'tactic') for (const x of e.hits) if (x.out > 0) { this.pop(x.id, '-' + x.out, '#ffd2c4'); this.shown.set(x.id, Math.max(0, this.shown.get(x.id) - x.out)); } if (e.t === 'gate') { const p = this.center(e.c, e.r); this.pops.push({ x: p[0], y: p[1] - 30, text: e.broke ? '城門破り！' : '門 -' + e.out, color: '#ffe0a0', t0: performance.now() }); this.gateHp = Math.max(0, (this.gateHp == null ? this.m.gate.max : this.gateHp) - e.out); if (e.broke) { TaiheiSfx.play('gatebreak'); this.gnd = null; } } if (e.t === 'rocks') { this.pop(e.d, '-' + e.out, '#ffd2c4'); this.shown.set(e.d, Math.max(0, this.shown.get(e.d) - e.out)); } if (e.t === 'attack' && e.ranged) TaiheiSfx.play('arrowhit'); if (e.t === 'attack') { this.pop(e.d, '-' + e.out, '#ffd2c4'); if (e.back) this.pop(e.a, '-' + e.back, '#ffd2c4'); this.shown.set(e.d, Math.max(0, this.shown.get(e.d) - e.out)); this.shown.set(e.a, Math.max(0, this.shown.get(e.a) - e.back)); } if (e.t === 'rout') { this.shown.set(e.id, 0); this.pop(e.id, '潰走', '#f8b4a0'); } this.anim.shift(); if (!this.anim.length) { for (const u of this.m.units) this.shown.set(u.id, u.men); } }
    return true;
  }
  begin(e) {
    const at = this.pos.get(e.a || e.id); if (at && !this.drag) { const sx = at[0] * this.s + this.ox; if (sx < this.w * 0.18 || sx > this.w * 0.82) this.look(at[0], at[1]); }
    const u = this.m.units.find((x) => x.id === e.a || x.id === e.id), horse = u && u.type === 'kiba';
    if (e.t === 'move' && e.path.length > 1) { const wet = e.path.some(([c, r]) => ['river', 'ford', 'sea', 'field'].includes(this.m.cell(c, r).t)); TaiheiSfx.play(horse ? 'gallop' : wet ? 'splash' : 'step'); if (horse && e.path.length > 3) TaiheiSfx.play('neigh', { gap: 6000 }); }
    if (e.t === 'attack') { if (e.ranged) TaiheiSfx.play('bow'); else if (this.m.sides[u.side].charge || horse) { TaiheiSfx.play('charge', { gap: 900 }); TaiheiSfx.play('clash', { delay: 0.18 }); } else TaiheiSfx.play({ naginata: 'naginata', souhei: 'monk', nobushi: 'spear', akutou: 'spear', kaizoku: 'splash' }[u.type] || (u.id % 2 ? 'sword' : 'clash')); const d = this.m.units.find((x) => x.id === e.d); if (!e.ranged && d && this.m.sides[d.side].shield) TaiheiSfx.play('shieldhit', { delay: 0.12 }); TaiheiSfx.play('melee', { gap: 5200, delay: 0.1 }); }
    const plain = { gate: 'gate', rocks: 'rocks', rout: 'rout' }[e.t]; if (plain) TaiheiSfx.play(plain);
    if (e.t === 'tactic') TaiheiSfx.play({ rally: 'rally', charge: 'charge', shield: 'shield', fire: 'firearrow', kagyu: 'oxen', youchi: 'nightraid', mizu: 'flood', rakuseki: 'rocks', skill: 'skill' }[e.kind]);
    if (e.t === 'side') TaiheiSfx.play('taiko', { gap: 600 });
    if (e.t === 'over') TaiheiSfx.play(e.winner === this.player ? 'kachidoki' : 'lose');
    if (e.t === 'tactic') { const sk = e.kind === 'skill' && HERO_SKILLS[e.gen], big = sk || BT.tactics[e.kind].plan; this.banner = { jp: sk ? sk[0] : BT.tactics[e.kind].jp, side: e.side, t0: performance.now(), len: big ? 1400 : 900, gen: big && e.gen && !NO_FACE.has(e.gen) ? e.gen : null }; if (big) this.fx = { kind: e.kind, t0: performance.now(), dir: e.side === 'atk' ? 1 : -1, at: (e.id != null ? [e.id] : e.hits.map((x) => x.id)).map((id) => this.pos.get(id).slice()) }; } if (e.t === 'side') this.banner = { jp: e.side === this.player ? '我が方の手番' : '敵方の手番', side: e.side, t0: performance.now() }; }
  pop(id, text, color) { const p = this.pos.get(id); this.pops.push({ x: p[0], y: p[1] - 30, text, color, t0: performance.now() }); }
  loop(now) { if (this.closed) return; try { const a = this.step(now); this.pops = this.pops.filter((p) => now - p.t0 < 1000); if (this.banner && now - this.banner.t0 > (this.banner.len || 900)) this.banner = null; if (this.fire && now - this.fire.t0 > 1100) this.fire = null; if (this.fx && now - this.fx.t0 > 1500) this.fx = null; if (a || this.fx || this.dirty || this.pops.length || this.banner || this.fire || (!REDUCED.matches && this.m.weather !== 'clear')) { this.dirty = false; this.draw(now); } } catch (e) { if (this.errors.length < 20) { this.errors.push(String(e && e.stack || e)); console.error('[Taihei battle]', e); } this.anim.shift(); } requestAnimationFrame(this.loop); }

  /* ---- 地面: ヘックスの地形から高さの場を作り、斜面の光と影をつけて一枚の絵に焼く ---- */
  ground() {
    if (this.gnd) return this.gnd; const K = 1.15, W = Math.round(this.bw * K), H = Math.round(this.bh * K), cells = Object.values(this.m.cells), winter = this.m.season === 'winter', autumn = this.m.season === 'autumn';
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), hgt = new Float32Array(W * H), HG = { mountain: 58, hill: 27, forest: 7, wall: 13, gate: 7, keep: 13, river: -12, ford: -5, sea: -16, field: -1, plain: 1 };
    let seed = this.m.keep.r * 7 + cells.reduce((s, c, i) => s + (c.t.length * i) % 97, 0); const P = new Float32Array(4096); for (let i = 0; i < 4096; i++) { seed = (seed * 16807 + 11) % 2147483647; P[i] = seed / 2147483647; }
    const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (i, j) => P[((i * 73 + j * 179) % 4096 + 4096) % 4096]; return (q(X, Y) * (1 - a) + q(X + 1, Y) * a) * (1 - b) + (q(X, Y + 1) * (1 - a) + q(X + 1, Y + 1) * a) * b; };
    const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 9, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 5) * 0.15 + noise(x * 9, y * 9) * 0.08;
    const grid = (px, py) => { const r0 = Math.round((py - 64) / 80), out = []; for (let r = r0 - 1; r <= r0 + 1; r++) { const rr = clamp(r, 0, BT.rows - 1), c0 = Math.round((px - 60 - (rr & 1) * 46) / 92); for (let c = c0 - 1; c <= c0 + 1; c++) { const [a, b] = this.center(c, r); out.push([this.m.cells[hexKey(clamp(c, 0, BT.cols - 1), rr)], (a - px) ** 2 + (b - py) ** 2]); } } return out; };
    const R = new Float32Array(W * H), G = new Float32Array(W * H), B = new Float32Array(W * H), water = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x / K, py = y / K, wob = (fbm(px / 60, py / 60) - 0.5) * 46, w2 = (fbm(px / 60 + 40, py / 60 + 12) - 0.5) * 46; let sw = 0, h = 0, r = 0, gg = 0, b = 0, wa = 0;
      for (const [c, d2raw] of grid(px + wob, py + w2)) { const w = Math.exp(-d2raw / 1250), col = BT.terrain[c.t].color; sw += w; h += w * HG[c.t]; r += w * col[0]; gg += w * col[1]; b += w * col[2]; if (c.t === 'sea' || c.t === 'river') wa += w; }
      const i = y * W + x, n = fbm(px / 26, py / 26), high = Math.max(0, h / sw); wa /= sw; water[i] = wa; hgt[i] = h / sw + (n - 0.5) * (wa > 0.5 ? 1 : 10 + high * 0.75) + Math.abs(fbm(px / 48 + 7, py / 48) - 0.5) * -high * 0.9; const t = 0.86 + n * 0.3; R[i] = r / sw * t; G[i] = gg / sw * t; B[i] = b / sw * t;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, dx = hgt[y * W + Math.min(W - 1, x + 1)] - hgt[y * W + Math.max(0, x - 1)], dy = hgt[Math.min(H - 1, y + 1) * W + x] - hgt[Math.max(0, y - 1) * W + x], l = clamp(1 - (dx * 0.62 + dy * 0.75) * -0.13 * -1, 0.45, 1.6), wt = clamp((water[i] - 0.42) * 6, 0, 1); let r = R[i], gg = G[i], b = B[i];
      if (hgt[i] > 34) { const k = clamp((hgt[i] - 34) / 24, 0, 0.7); r += (138 - r) * k; gg += (128 - gg) * k; b += (110 - b) * k; }
      if (autumn && wt < 0.5) { r *= 1.13; gg *= 0.96; b *= 0.82; } if (winter && wt < 0.5) { const k = clamp(0.62 + (fbm(x / 40, y / 40) - 0.5) * 1.1, 0.15, 0.9); r += (226 - r) * k; gg += (232 - gg) * k; b += (238 - b) * k; }
      r *= l; gg *= l; b *= l; const deep = clamp((water[i] - 0.42) * 2.2, 0, 1), rip = Math.sin((x + y * 2.4) / 7 + fbm(x / 30, y / 30) * 9) * 5; r += (54 - deep * 24 + rip - r) * wt; gg += (112 - deep * 28 + rip - gg) * wt; b += (130 - deep * 20 + rip - b) * wt; const sh = Math.exp(-(((water[i] - 0.44) / 0.05) ** 2)) * 0.4; r += (214 - r) * sh; gg += (204 - gg) * sh; b += (168 - b) * sh;
      im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0); g.scale(K, K); let k = 3; const rnd = () => P[k = (k * 5 + 1) % 4096];
    for (const c of cells) if (c.t === 'field') { const [x, y] = this.center(c.c, c.r); g.save(); g.beginPath(); this.hexPath(g, x, y, 45); g.clip(); g.translate(x, y); g.rotate(-0.2 + rnd() * 0.5); for (let a = -2; a < 2; a++) for (let b = -3; b < 3; b++) { g.fillStyle = winter ? 'rgba(190,200,205,.5)' : autumn ? `rgba(${200 + rnd() * 25},${165 + rnd() * 20},80,.62)` : `rgba(${95 + rnd() * 30},${140 + rnd() * 25},${90 + rnd() * 30},.55)`; g.fillRect(a * 29 + 1.5, b * 17 + 1.5, 26, 14); g.strokeStyle = 'rgba(70,60,35,.5)'; g.lineWidth = 1.2; g.strokeRect(a * 29 + 1.5, b * 17 + 1.5, 26, 14); } g.restore(); }
    const trees = []; for (const c of cells) { const n = { forest: 26, hill: 5, mountain: 9, plain: 1 }[c.t] || 0; const [x, y] = this.center(c.c, c.r); for (let i = 0; i < n; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 46; trees.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 7 + rnd() * 6, rnd()]); } }
    for (const [x, y, s, t] of trees.sort((a, b) => a[1] - b[1])) { g.fillStyle = 'rgba(12,16,8,.34)'; g.beginPath(); g.ellipse(x + s * 0.45, y + s * 0.3, s * 0.85, s * 0.4, 0, 0, 7); g.fill(); const pine = t < 0.6, hue = winter && !pine ? [128, 118, 104] : autumn && !pine ? [[178, 82, 38], [196, 138, 48], [150, 60, 36]][Math.floor(t * 20) % 3] : [46 + t * 34, 82 + t * 34, 42 + t * 16]; for (let i = 0; i < 3; i++) { const q = 0.72 + i * 0.24; g.fillStyle = `rgb(${hue.map((v) => Math.round(v * q)).join()})`; g.beginPath(); if (pine) { const w = s * (0.85 - i * 0.2), b = y - i * s * 0.48; g.moveTo(x - w, b); g.lineTo(x, b - s * 0.95); g.lineTo(x + w, b); } else g.arc(x - i * 1.4, y - s * 0.4 - i * s * 0.18, s * (0.72 - i * 0.17), 0, 7); g.fill(); } if (winter) { g.fillStyle = 'rgba(244,248,252,.85)'; g.beginPath(); g.ellipse(x, y - s * 1.25, s * 0.3, s * 0.2, 0, 0, 7); g.fill(); } }
    this.drawCastle(g, cells); g.strokeStyle = 'rgba(20,14,8,.2)'; g.lineWidth = 1.1; for (const c of cells) { const [x, y] = this.center(c.c, c.r); g.beginPath(); this.hexPath(g, x, y, 52); g.stroke(); }
    this.gnd = cv; return cv;
  }
  hexPath(g, x, y, r) { for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
  /* 櫓門。叩かれるほど傷み、破れると残骸になる */
  gatehouse(g, x, y, k) {
    g.save(); g.translate(x, y); g.scale(0.84, 0.84); g.fillStyle = 'rgba(15,10,5,.4)'; g.beginPath(); g.ellipse(6, 27, 28, 8, 0, 0, 7); g.fill();
    if (k <= 0) { g.strokeStyle = '#4a3018'; g.lineWidth = 6; g.lineCap = 'round'; for (const [a, b, c, d] of [[-18, 20, 14, 26], [-10, 28, 20, 12], [-20, 8, -8, 26], [4, 30, 24, 26]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } g.restore(); return; }
    g.fillStyle = '#4b321c'; g.fillRect(-21, -20, 7, 48); g.fillRect(14, -20, 7, 48); g.fillStyle = '#6d4a2a'; g.fillRect(-14, -6, 28, 33); g.strokeStyle = '#2b1a0c'; g.lineWidth = 1.4; for (let i = -14; i <= 14; i += 7) { g.beginPath(); g.moveTo(i, -6); g.lineTo(i, 27); g.stroke(); } g.fillStyle = '#23170c'; g.fillRect(-14, 3, 28, 3); g.fillRect(-14, 17, 28, 3);
    g.fillStyle = '#7b5a36'; g.fillRect(-25, -25, 50, 19); g.fillStyle = '#1d140c'; for (const a of [-17, -4, 9]) g.fillRect(a, -20, 8, 7); g.fillStyle = '#54452f'; g.beginPath(); g.moveTo(-34, -24); g.lineTo(-19, -42); g.lineTo(19, -42); g.lineTo(34, -24); g.closePath(); g.fill(); g.strokeStyle = '#2a2015'; g.stroke(); g.strokeStyle = 'rgba(230,210,160,.3)'; for (let i = -24; i <= 24; i += 8) { g.beginPath(); g.moveTo(i, -25); g.lineTo(i * 0.62, -41); g.stroke(); }
    if (k < 0.66) { g.strokeStyle = '#120b05'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-8, -4); g.lineTo(-2, 8); g.lineTo(-9, 24); if (k < 0.33) { g.moveTo(10, -3); g.lineTo(3, 12); g.lineTo(11, 25); } g.stroke(); }
    g.fillStyle = 'rgba(8,11,18,.88)'; g.fillRect(-26, 31, 52, 8); g.fillStyle = '#e9b95a'; g.fillRect(-24.5, 32.5, 49 * k, 5); g.restore();
  }
  drawCastle(g, cells) {
    // 曲輪: 踏み固めた土と、外へ落ちる土塁
    const inside = cells.filter((c) => ['wall', 'gate', 'keep'].includes(c.t)); if (this.m.castle) for (const [r, col] of [[60, 'rgba(34,24,14,.42)'], [54, '#7d6a48'], [47, '#b49c70']]) { g.fillStyle = col; for (const c of inside) { const [x, y] = this.center(c.c, c.r); g.beginPath(); this.hexPath(g, x, y, r); g.fill(); } }
    // 城壁: 本陣から見て外側の辺に、柵と土塁を描く
    const [kx, ky] = this.center(this.m.keep.c, this.m.keep.r);
    for (const c of cells) if (c.t === 'wall' || c.t === 'gate') { const [x, y] = this.center(c.c, c.r); for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6, b = a + Math.PI / 3, mx = x + Math.cos(a + Math.PI / 6) * 45, my = y + Math.sin(a + Math.PI / 6) * 45; if (Math.hypot(mx - kx, my - ky) < Math.hypot(x - kx, y - ky) + 24) continue; const p = [x + Math.cos(a) * 47, y + Math.sin(a) * 47], q = [x + Math.cos(b) * 47, y + Math.sin(b) * 47], gate = c.t === 'gate' && Math.abs(my - y) < 12; if (gate && c.hp <= 0) continue; g.lineCap = 'round'; g.strokeStyle = 'rgba(20,14,8,.45)'; g.lineWidth = 15; g.beginPath(); g.moveTo(p[0] + 3, p[1] + 5); g.lineTo(q[0] + 3, q[1] + 5); g.stroke(); g.strokeStyle = gate ? '#5b3a20' : '#6f5b3b'; g.lineWidth = 12; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); const n = 8; for (let j = 0; j <= n; j++) { const X = p[0] + (q[0] - p[0]) * j / n, Y = p[1] + (q[1] - p[1]) * j / n; g.fillStyle = gate ? '#3b2413' : '#c9b48a'; g.fillRect(X - 2.4, Y - 20, 4.8, 22); g.fillStyle = 'rgba(30,20,10,.55)'; g.fillRect(X + 0.9, Y - 20, 1.5, 22); } } }
    g.save(); g.translate(kx, ky); g.strokeStyle = 'rgba(245,232,196,.75)'; g.lineWidth = 2.5; g.setLineDash([7, 5]); g.beginPath(); this.hexPath(g, 0, 0, 44); g.stroke(); g.restore();
  }
  draw(now) {
    if (this.goal) { const k = REDUCED.matches ? 1 : 0.18; this.ox += (this.goal[0] - this.ox) * k; this.oy += (this.goal[1] - this.oy) * k; if (Math.hypot(this.goal[0] - this.ox, this.goal[1] - this.oy) < 0.6) this.goal = null; this.dirty = true; }
    const { ctx: g, m } = this, S = this.s * this.dpr; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0b1016'; g.fillRect(0, 0, this.cv.width, this.cv.height); g.setTransform(S, 0, 0, S, this.ox * this.dpr, this.oy * this.dpr); g.imageSmoothingQuality = 'high';
    g.drawImage(this.ground(), 0, 0, this.bw, this.bh); const [kx, ky] = this.center(m.keep.c, m.keep.r), icon = getImage(`assets/taihei/icons/${m.castle >= 2 ? 'kisaku' : m.castle ? 'toride' : 'tachi'}.webp`, () => { this.dirty = true; }); if (icon) { g.globalAlpha = m.unitAt(m.keep.c, m.keep.r) ? 0.5 : 1; g.drawImage(icon, kx - 46, ky - 54, 92, 92); g.globalAlpha = 1; }
    const fill = (c, r, col, line) => { const [x, y] = this.center(c, r); g.beginPath(); this.hexPath(g, x, y, 49); g.fillStyle = col; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 2.4; g.stroke(); } }, u = this.sel;
    if (this.mine() && u) { if (!u.moved && this.reachMap) for (const n of this.reachMap.values()) if (!n.pass) fill(n.c, n.r, 'rgba(120,226,240,.2)', 'rgba(170,240,250,.55)'); const reach = u.acted ? [] : m.alive(this.player === 'atk' ? 'def' : 'atk').filter((e) => m.targets(u).includes(e) || (!u.moved && this.reachMap && [...this.reachMap.values()].some((n) => !n.pass && m.targets(u, n.c, n.r).includes(e)))); for (const e of reach) fill(e.c, e.r, 'rgba(226,87,76,.3)', 'rgba(255,170,150,.9)'); fill(u.c, u.r, 'rgba(255,255,255,.14)', '#fff'); }
    if (this.mode === 'fire') for (const e of m.fireTargets(this.player)) fill(e.c, e.r, 'rgba(240,130,50,.35)', '#ffc27a');
    if (this.hover) { const [x, y] = this.center(this.hover.c, this.hover.r); g.beginPath(); this.hexPath(g, x, y, 49); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.stroke(); }
    const atk = this.anim[0] && this.anim[0].t === 'attack' ? this.anim[0] : null;
    for (const x of m.units.slice().sort((a, b) => this.pos.get(a.id)[1] - this.pos.get(b.id)[1])) if (this.shown.get(x.id) > 0) this.token(g, x, atk);
    if (atk && atk.ranged && atk.k != null) { const a = this.pos.get(atk.a), b = this.pos.get(atk.d); g.strokeStyle = '#f6efdc'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const t = clamp(atk.k * 1.35 - i * 0.035, 0, 1), dx = (i - 4) * 6, X = a[0] + (b[0] - a[0]) * t + dx, Y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 60 + (i % 3) * 5, vx = b[0] - a[0], vy = (b[1] - a[1]) - Math.cos(t * Math.PI) * 188, L = Math.hypot(vx, vy) || 1; if (t > 0 && t < 1) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X - vx / L * 16, Y - vy / L * 16); g.stroke(); } } }
    if (m.gate) { const hp = this.gateHp == null ? m.gate.max : this.gateHp, [x, y] = this.center(m.gate.c, m.gate.r); if (hp > 0) { if (u && this.mine() && !u.acted && u.side === 'atk' && (m.canBatter(u) || (!u.moved && this.reachMap && [...this.reachMap.values()].some((n) => !n.pass && m.canBatter(u, n.c, n.r))))) { g.beginPath(); this.hexPath(g, x, y, 49); g.fillStyle = 'rgba(240,190,90,.3)'; g.fill(); g.strokeStyle = '#ffd98a'; g.lineWidth = 2.4; g.stroke(); } } this.gatehouse(g, x - 47, y, hp / m.gate.max); }
    const rk = this.anim[0] && this.anim[0].t === 'rocks' ? this.anim[0] : null; if (rk && rk.k != null) { const a = this.pos.get(rk.a), b = this.pos.get(rk.d); for (let i = 0; i < 9; i++) { const t = clamp(rk.k * 1.4 - i * 0.045, 0, 1); if (t <= 0 || t >= 1) continue; const X = a[0] + (b[0] - a[0]) * t + ((i * 37) % 40) - 20, Y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 24 + ((i * 23) % 24) - 12, R = 5 + (i * 7) % 6; g.fillStyle = '#3d372e'; g.beginPath(); g.arc(X + 1.5, Y + 2, R, 0, 7); g.fill(); g.fillStyle = '#9a9080'; g.beginPath(); g.arc(X, Y, R * 0.86, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(X - R * 0.3, Y - R * 0.3, R * 0.35, 0, 7); g.fill(); } }
    if (this.fire) { const k = (now - this.fire.t0) / 1100; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 10 + (i % 7) * 6, y = this.fire.p[1] + Math.sin(a) * r * 0.6 - ((k * 90 + i * 9) % 70), f = 1 - ((k * 90 + i * 9) % 70) / 70; g.fillStyle = `rgba(${255},${120 + f * 110},${50 + f * 40},${f * (1 - k) * 0.9})`; g.beginPath(); g.arc(this.fire.p[0] + Math.cos(a) * r, y, 4 + f * 8, 0, 7); g.fill(); } }
    if (this.fx) this.drawPlan(g, now); this.drawWeather(g, now); for (const p of this.pops) { const k = (now - p.t0) / 1000; g.globalAlpha = 1 - k * k; g.font = '800 25px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(20,8,4,.9)'; g.lineJoin = 'round'; g.strokeText(p.text, p.x, p.y - k * 34); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y - k * 34); g.globalAlpha = 1; }
    if (this.banner) { if (this.banner.low == null && this.fx && this.fx.at.length) this.banner.low = this.fx.at.reduce((t, p) => t + p[1], 0) / this.fx.at.length * this.s + this.oy > this.h / 2; const k = clamp((now - this.banner.t0) / (this.banner.len || 900), 0, 1), im = this.banner.gen && getImage(`assets/taihei/characters/${encodeURIComponent(this.banner.gen)}.webp`, () => { this.dirty = true; }), bh = this.banner.gen ? 124 : 80, by = this.banner.low == null ? this.h / 2 : this.h * (this.banner.low ? 0.2 : 0.8); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.globalAlpha = Math.min(1, k * 6, (1 - k) * 4); g.fillStyle = 'rgba(8,11,18,.78)'; g.fillRect(0, by - bh / 2, this.w, bh); if (im) { const x = this.w / 2 - Math.min(300, this.w * 0.46) - (REDUCED.matches ? 0 : (1 - Math.min(1, k * 7)) * 60), z = bh / im.naturalWidth; g.save(); g.beginPath(); g.rect(x, by - bh / 2, bh, bh); g.clip(); g.drawImage(im, x, by - bh / 2 - Math.max(0, im.naturalHeight * z - bh) * 0.12, bh, im.naturalHeight * z); g.restore(); } g.fillStyle = this.banner.side === this.player ? '#b9f0f8' : '#f3c3b4'; g.font = '42px "Yuji Boku","Hiragino Mincho ProN",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${this.w < 600 && im ? 30 : 42}px "Yuji Boku","Hiragino Mincho ProN",serif`; g.fillText(this.banner.jp, this.w / 2 + (im ? Math.min(60, this.w * 0.12) : 0), by + 2); g.textBaseline = 'alphabetic'; g.globalAlpha = 1; }
  }
  token(g, u, atk) {
    let [x, y] = this.pos.get(u.id); if (atk && !atk.ranged && atk.a === u.id && atk.k != null) { const b = this.pos.get(atk.d), k = Math.sin(atk.k * Math.PI) * 0.45; x += (b[0] - x) * k; y += (b[1] - y) * k; }
    const camp = this.m.state.camps[this.m.sides[u.side].campId], color = camp ? camp.color : '#a39c86', R = u.lead ? 40 : 36, kind = u.lead ? 'commander' : { yumi: 'archer', kiba: 'cavalry', kaizoku: 'ship' }[u.type] || 'infantry', im = getImage(`assets/taihei/tokens/${u.side === this.player ? 'a' : 'b'}-${kind}.webp`, () => { this.dirty = true; }), men = this.shown.get(u.id), dim = u.side === this.player && this.m.side === u.side && u.acted && !this.busy;
    g.save(); g.fillStyle = 'rgba(8,6,3,.42)'; g.beginPath(); g.ellipse(x + 3, y + R * 0.72, R * 0.95, R * 0.36, 0, 0, 7); g.fill(); if (dim) g.filter = 'saturate(.35) brightness(.72)';
    g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = shade(color, -0.4); g.fill(); g.save(); g.clip(); if (im) { const z = R * 2 * 1.02 / Math.max(im.naturalWidth, im.naturalHeight), k = kind === 'ship' ? 1.12 : 1; g.drawImage(im, x - im.naturalWidth * z * k / 2, y - im.naturalHeight * z * k / 2, im.naturalWidth * z * k, im.naturalHeight * z * k); } else { g.fillStyle = '#f6efdc'; g.font = '30px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(UNIT_KANJI[u.type], x, y); } g.restore();
    g.lineWidth = 4.5; g.strokeStyle = shade(color, 0.12); g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.lineWidth = 1.4; g.strokeStyle = u.side === this.player ? '#c9f6ff' : '#ffd0c0'; g.beginPath(); g.arc(x, y, R + 3, 0, 7); g.stroke(); g.filter = 'none';
    const mor = clamp(u.morale / 100, 0, 1); g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(x, y, R + 6, Math.PI * 0.75, Math.PI * 2.25); g.stroke(); g.strokeStyle = mor > 0.55 ? '#8fdc9a' : mor > 0.32 ? '#f0c35a' : '#ea6a55'; g.beginPath(); g.arc(x, y, R + 6, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * mor)); g.stroke();
    g.fillStyle = shade(color, -0.3); g.strokeStyle = '#f6efdc'; g.lineWidth = 1.5; g.beginPath(); g.arc(x - R * 0.74, y - R * 0.74, 13, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fffaf0'; g.font = '700 16px "Hiragino Mincho ProN","Yu Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(UNIT_KANJI[u.type], x - R * 0.74, y - R * 0.74 + 0.5);
    g.font = '800 17px system-ui,sans-serif'; const t = String(men), w = g.measureText(t).width + 14; g.fillStyle = 'rgba(8,11,18,.9)'; g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y + R * 0.6, w, 22, 6); else g.rect(x - w / 2, y + R * 0.6, w, 22); g.fill(); g.strokeStyle = shade(color, 0.3); g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#fffaf0'; g.fillText(t, x, y + R * 0.6 + 11.5); g.textBaseline = 'alphabetic';
    if (u.gen && (this.s > 0.7 || u.lead || u === this.sel)) { const gen = this.m.state.generals[u.gen]; g.font = '15px "Yuji Boku","Hiragino Mincho ProN",serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(12,8,4,.9)'; g.strokeText(gen.jp, x, y - R - 10); g.fillStyle = '#fdf3d8'; g.fillText(gen.jp, x, y - R - 10); } g.restore();
  }
  /* 計略の見せ場: 火矢・火牛・夜討ち・水・岩 */
  drawPlan(g, now) {
    const f = this.fx, k = REDUCED.matches ? 0.6 : clamp((now - f.t0) / 1500, 0, 1), out = Math.min(1, (1 - k) * 4), W = this.bw, H = this.bh, flame = (x, y, r, i) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,236,170,${0.95 * out})`); q.addColorStop(0.4, `rgba(255,150,50,${0.75 * out})`); q.addColorStop(1, 'rgba(180,40,10,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y + Math.sin(now / 60 + i) * 2, r, 0, 7); g.fill(); };
    if (f.kind === 'youchi') { g.fillStyle = `rgba(4,8,26,${0.62 * Math.min(1, k * 5) * out})`; g.fillRect(-W, -H, W * 3, H * 3); for (const [x, y] of f.at) for (let i = 0; i < 7; i++) { const a = i * 0.9 + k * 2, r = 74 - k * 46; flame(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75, 13, i); } }
    if (f.kind === 'fire') for (const [x, y] of f.at) { for (let i = 0; i < 12; i++) { const t = clamp(k * 2.6 - i * 0.06, 0, 1), X = x - f.dir * 420 * (1 - t) + (i % 4) * 15 - 22, Y = y - Math.sin(t * Math.PI) * 150 + (i % 3) * 14 - 14; if (t > 0 && t < 1) { g.strokeStyle = '#3b2413'; g.lineWidth = 2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - f.dir * 24, Y + Math.cos(t * Math.PI) * 18); g.stroke(); flame(X, Y, 11, i); } } if (k > 0.4) for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 8 + (i % 7) * 7, u = ((k * 130 + i * 11) % 76) / 76; flame(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6 - u * 62, 16 * (1 - u) + 4, i); } }
    if (f.kind === 'kagyu') for (const [x, y] of f.at) for (let i = 0; i < 9; i++) { const X = x + f.dir * (-560 + k * 820 - (i % 3) * 62), Y = y - 58 + i * 15 + Math.sin(k * 34 + i) * 5; g.save(); g.translate(X, Y); g.scale(f.dir, 1); g.globalAlpha = out; g.fillStyle = 'rgba(20,12,6,.4)'; g.beginPath(); g.ellipse(0, 18, 28, 7, 0, 0, 7); g.fill(); g.fillStyle = i % 2 ? '#2c211b' : '#3f2f24'; g.beginPath(); g.ellipse(-2, 0, 25, 13, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(25, -3, 11, 9, 0.3, 0, 7); g.fill(); g.strokeStyle = '#2c211b'; g.lineWidth = 5; for (const a of [-16, -8, 9, 16]) { g.beginPath(); g.moveTo(a, 8); g.lineTo(a + Math.sin(k * 60 + a + i) * 8, 21); g.stroke(); } g.strokeStyle = '#e8dcc0'; g.lineWidth = 3; g.beginPath(); g.moveTo(26, -10); g.quadraticCurveTo(34, -18, 40, -14); g.stroke(); g.restore(); flame(X + f.dir * 38, Y - 18, 17, i); flame(X - f.dir * 26, Y - 2, 11, i + 3); }
    if (f.kind === 'mizu') { const F = -160 + k * (W + 420); g.save(); g.globalAlpha = out; const q = g.createLinearGradient(F - 420, 0, F, 0); q.addColorStop(0, 'rgba(70,130,160,0)'); q.addColorStop(0.7, 'rgba(70,140,170,.55)'); q.addColorStop(1, 'rgba(225,242,248,.85)'); g.fillStyle = q; g.beginPath(); g.moveTo(F - 420, 0); for (let y = 0; y <= H; y += 14) g.lineTo(F + Math.sin(y / 38 + now / 130) * 26 + Math.sin(y / 11) * 8, y); g.lineTo(F - 420, H); g.fill(); g.fillStyle = 'rgba(245,252,255,.8)'; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(F - (i * 37) % 120 + Math.sin(i + now / 90) * 10, (i * 53) % H, 2 + i % 5, 0, 7); g.fill(); } g.restore(); }
    if (f.kind === 'rakuseki') for (const [x, y] of f.at) for (let i = 0; i < 13; i++) { const t = clamp(k * 1.9 - i * 0.05, 0, 1); if (t <= 0 || t >= 1) continue; const X = x + ((i * 41) % 92) - 46, Y = y - 230 * (1 - t * t), R = 8 + (i * 7) % 11; g.fillStyle = '#37322a'; g.beginPath(); g.arc(X + 2, Y + 3, R, 0, 7); g.fill(); g.fillStyle = '#958a78'; g.beginPath(); g.arc(X, Y, R * 0.88, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(X - R * 0.3, Y - R * 0.3, R * 0.34, 0, 7); g.fill(); }
    if (f.kind === 'skill') for (const [x, y] of f.at) { g.strokeStyle = `rgba(255,232,170,${out})`; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 60 + i * 26, y - 50 + k * 20); g.lineTo(x + 10 + i * 26, y + 50 * Math.min(1, k * 4)); g.stroke(); } }
  }
  drawWeather(g, now) { const w = this.m.weather, t = REDUCED.matches ? 0 : now / 1000; if (w === 'rain') { g.fillStyle = 'rgba(20,32,48,.24)'; g.fillRect(0, 0, this.bw, this.bh); g.strokeStyle = 'rgba(200,220,235,.32)'; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < 150; i++) { const x = (i * 97.3 + t * 90) % this.bw, y = (i * 61.7 + t * 860) % this.bh; g.moveTo(x, y); g.lineTo(x - 4, y + 19); } g.stroke(); } else if (w === 'snow') { g.fillStyle = 'rgba(248,251,255,.85)'; for (let i = 0; i < 120; i++) { const x = (i * 97.3 + Math.sin(t + i) * 18 + t * 14) % this.bw, y = (i * 61.7 + t * (38 + i % 5 * 9)) % this.bh; g.beginPath(); g.arc(x, y, 1.6 + i % 3 * 0.8, 0, 7); g.fill(); } } else if (w === 'mist') { for (let i = 0; i < 5; i++) { const x = ((i * 330 + t * 14) % (this.bw + 700)) - 350, y = 90 + i * 140, q = g.createRadialGradient(x, y, 10, x, y, 330); q.addColorStop(0, 'rgba(222,228,232,.3)'); q.addColorStop(1, 'rgba(222,228,232,0)'); g.fillStyle = q; g.fillRect(x - 330, y - 330, 660, 660); } } }
}
