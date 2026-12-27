/* 幕末風雲記 — 合戦のルール（画面に触らない）。14×9の六角マスを両軍が交互に動く。
 * 入れるかどうかは fields.js の TERRAIN.pass だけで決まる（枠の描き分け・凡例・AI も同じ表を見る）。
 * 動作はすべて events の配列を返し、battleview.js がそれを順に演じる */
(function (root) {
  'use strict';
  const B = root.BAKU, K = B.battle = {}, COLS = B.COLS, ROWS = B.ROWS, int = Math.round, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const KIND = K.KIND = {
    hq: { name: '本陣', en: 'Command', move: 2, melee: 1, shoot: 0.7, w: 0.6 }, rifle: { name: '銃隊', en: 'Rifles', move: 3, melee: 0.75, shoot: 1, w: 1.2 },
    blade: { name: '抜刀隊', en: 'Swordsmen', move: 4, melee: 1.65, shoot: 0, w: 1 }, gun: { name: '砲兵', en: 'Artillery', move: 2, melee: 0.35, shoot: 0, shell: 1, w: 0.5 },
    horse: { name: '騎兵', en: 'Cavalry', move: 6, melee: 1.3, shoot: 0, w: 0.6 }, ship: { name: '軍艦', en: 'Warship', move: 4, melee: 0, shoot: 0, shell: 0.55, w: 1 },
    gatling: { name: 'ガトリング砲', en: 'Gatling', move: 2, melee: 0.3, shoot: 1, w: 0.45 },
  };
  K.TACTICS = {
    volley: { name: '一斉射撃', en: 'Volley', cost: 2, kinds: ['rifle', 'hq', 'gatling'], desc: '次の銃撃の威力 1.6倍' }, charge: { name: '抜刀突撃', en: 'Charge', cost: 2, kinds: ['blade', 'horse', 'hq', 'rifle', 'ship'], desc: '次の突撃の威力 1.6倍・迎え撃ちの銃火が半分' },
    barrage: { name: '集中砲火', en: 'Barrage', cost: 2, kinds: ['gun', 'ship'], desc: '次の砲撃が 1.5倍・まわりの敵にも及ぶ' }, breach: { name: '打ち壊し', en: 'Breach', cost: 2, kinds: ['rifle', 'blade', 'hq'], desc: '隣の城門・石垣を一気に破る' },
    raid: { name: '夜襲', en: 'Night raid', cost: 3, kinds: ['blade', 'rifle', 'horse'], desc: '夜・霧だけ。次の突撃 1.8倍・迎え撃ちを受けない', dark: true }, rally: { name: '鼓舞', en: 'Rally', cost: 2, now: true, desc: '全隊の士気 +12、本陣の近くはさらに +10' },
    ally: { name: '援軍', en: 'Reinforce', cost: 3, now: true, desc: '同盟の藩から一隊を呼ぶ（一度だけ）' },
  };
  const at = K.at = (G, r, c) => (r < 0 || c < 0 || r >= ROWS || c >= COLS ? null : G.map[r][c]);
  const near = K.near = (r, c) => (r & 1 ? [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]] : [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]]).filter(([a, b]) => a >= 0 && b >= 0 && a < ROWS && b < COLS);
  const dist = K.dist = (a, b) => { const q = (r, c) => c - (r - (r & 1)) / 2, dr = a.r - b.r, dq = q(a.r, a.c) - q(b.r, b.c); return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; };
  const T = B.TERRAIN, key = (r, c) => r * COLS + c;
  /* その隊がこのマスへ入れるか。船は水だけ、陸の隊は open だけ。城門は守り手だけが壊れる前でも通れる */
  const canEnter = K.canEnter = (G, u, r, c) => { const t = at(G, r, c); if (t === null) return false; if (u.kind === 'ship') return t === 'w'; const p = T[t].pass; return p === 'open' || (p === 'breakable' && t === 'G' && u.side === 'def'); };
  K.passability = (G, r, c) => { const t = at(G, r, c); return t === null ? 'blocked' : T[t].pass; };
  const unitAt = K.unitAt = (G, r, c) => G.units.find((u) => u.men > 0 && !u.out && u.r === r && u.c === c);
  const live = K.live = (G, side) => G.units.filter((u) => u.side === side && u.men > 0 && !u.out);
  const rnd = (G) => { let t = G.seed = (G.seed + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const foe = (s) => (s === 'atk' ? 'def' : 'atk');

  K.create = (q) => {
    const f = B.FIELDS[q.field] || B.FIELDS.campaign, sea = !!(f.sea && q.atk.foreign), base = q.kind === 'naval' || !f.sea || sea ? f : f.land || f;
    const naval = q.kind === 'naval', G = { q, field: q.field, sea: sea || naval, naval, map: f.m.map((x) => x.split('')), wall: {}, start: base, goal: { r: base.d[0], c: base.d[1] }, units: [], turn: 1, max: q.big ? 16 : 14, side: 'atk', weather: q.weather || 'clear', night: !!q.night, points: {}, allyUsed: false, seed: (q.seed || 1) >>> 0, over: null, first: {} };
    if (naval) G.wind = rnd(G) < 0.58 ? 'atk' : 'def'; /* 風上の艦隊は足 +1・砲撃 +12% */
    G.map.forEach((row, r) => row.forEach((t, c) => { if (T[t].hp) G.wall[key(r, c)] = T[t].hp; }));
    ['atk', 'def'].forEach((side) => {
      const a = q[side], land = !naval && (side === 'def' || !sea), L = []; if (naval) return fleet(G, side, a, base[side === 'atk' ? 'a' : 'd']);
      if (!land) for (let i = 0; i < 5; i++) L.push('ship');
      else { L.push('hq', 'rifle', 'rifle', 'blade'); for (let i = 0; i < Math.min(3, a.cannon + (a.daiba ? 1 : 0) + (sea ? 2 : 0)); i++) L.push('gun'); if (a.gatling) L.push('gatling'); L.push(q.big ? 'horse' : 'rifle'); if (q.big) L.push('rifle', 'blade'); const need = {}; (a.corps || []).forEach((x) => { const k = B.corpsById[x.id].kind; need[k] = (need[k] || 0) + 1; if (L.filter((y) => y === k).length < need[k]) L.push(k); }); }
      const sum = L.reduce((n, k) => n + KIND[k].w, 0); G.first[side] = a.troops; G.points[side] = 2 + int((a.gen || 50) / 40);
      const spot = spread(G, side, base[side === 'atk' ? 'a' : 'd'], L.length, !land), n = {};
      L.forEach((k, i) => { n[k] = (n[k] || 0) + 1; const men = Math.max(20, int(a.troops * KIND[k].w / sum)); G.units.push({ id: side[0] + i, side, kind: k, name: KIND[k].name + (L.filter((x) => x === k).length > 1 ? '一二三四五'[n[k] - 1] : ''), men, max: men, morale: clamp(62 + a.drill * 0.3 + (a.gen || 50) * 0.1, 40, 100), r: spot[i][0], c: spot[i][1], moved: false, acted: false, form: 'line' }); });
      if (land) (a.corps || []).forEach((x) => { const c = B.corpsById[x.id], u = G.units.find((v) => v.side === side && v.kind === c.kind && !v.corps); if (u) Object.assign(u, { corps: c.id, name: c.name, lv: x.lv, perk: c.perk, tint: c.tint, morale: clamp(u.morale + 4 + x.lv * 2, 0, 100) }); });
    });
    return G;
  };
  /* 海戦の艦隊。men=耐久。一番手が旗艦 */
  const fleet = (G, side, a, at0) => { const spot = spread(G, side, at0, a.ships.length, true); let sum = 0; a.ships.forEach((x, i) => { const c = B.shipById[x.k], men = Math.max(20, int(c.hull * x.hp / 100)); sum += men; G.units.push({ id: side[0] + i, side, kind: 'ship', ship: c.id, name: x.name, flag: i === 0, men, max: c.hull, morale: clamp(66 + a.drill * 0.25 + (a.gen || 50) * 0.08, 40, 100), r: spot[i][0], c: spot[i][1], moved: false, acted: false, form: 'line', speed: c.speed, armor: c.armor }); }); G.first[side] = sum; G.points[side] = 2 + int((a.gen || 50) / 40); };
  const perk = (u, k) => ((u.perk && u.perk[k]) || 0), pw = (u, k) => 1 + perk(u, k) + (u.lv ? (u.lv - 1) * 0.035 : 0);
  /* 布陣: 中心から歩いて行ける順。守り手は城の内側から埋まる（城門の上には置かない） */
  const spread = (G, side, [r, c], n, sea) => { const u = { side, kind: sea ? 'ship' : 'rifle' }, q = [[r, c]], seen = new Set([key(r, c)]), out = []; for (const p of q) { if (at(G, ...p) !== 'G') out.push(p); if (out.length >= n) break; near(...p).forEach((x) => { if (!seen.has(key(...x)) && canEnter(G, u, ...x)) { seen.add(key(...x)); q.push(x); } }); } return out; };

  const side = (G, u) => G.q[u.side], form = (u) => B.FORMATIONS[u.form] || {};
  K.moveLeft = (G, u) => (u.moved || u.acted ? 0 : (u.speed || KIND[u.kind].move) + perk(u, 'move') + (form(u).move || 0) + (G.wind === u.side ? 1 : 0) - (G.weather === 'snow' && u.kind !== 'ship' && KIND[u.kind].move > 2 ? 1 : 0));
  /* 動ける範囲: 敵に隣り合うマスで止まる。味方は通り抜けられるが重なれない */
  K.moves = (G, u) => {
    const max = K.moveLeft(G, u), best = new Map([[key(u.r, u.c), { r: u.r, c: u.c, cost: 0, from: null }]]), q = [best.get(key(u.r, u.c))]; if (!max) return new Map();
    while (q.length) {
      q.sort((a, b) => a.cost - b.cost); const p = q.shift(); if (p.cost > best.get(key(p.r, p.c)).cost) continue;
      if (p.from && near(p.r, p.c).some(([r, c]) => { const v = unitAt(G, r, c); return v && v.side !== u.side && u.kind !== 'ship'; })) continue;
      near(p.r, p.c).forEach(([r, c]) => { if (!canEnter(G, u, r, c)) return; const v = unitAt(G, r, c); if (v && v.side !== u.side) return; let k = u.kind === 'ship' ? 1 : T[at(G, r, c)].cost; if (u.kind === 'horse' && k > 1) k++; if (G.weather === 'rain' && at(G, r, c) === '.' && u.kind === 'gun') k++; const cost = p.cost + Math.min(k, p.from ? 99 : max), o = best.get(key(r, c)); if (cost <= max && (!o || cost < o.cost)) { const n = { r, c, cost, from: p }; best.set(key(r, c), n); q.push(n); } });
    }
    const out = new Map(); best.forEach((p, k) => { if (p.from && !unitAt(G, p.r, p.c)) out.set(k, p); }); return out;
  };
  const pathOf = (p) => { const a = []; for (let x = p; x; x = x.from) a.unshift([x.r, x.c]); return a; };
  /* その隊の得物。騎兵が撃てるのは騎兵銃（シャープス）だけ */
  const armOf = K.armOf = (G, u) => { const s = side(G, u), w = B.WEAPONS[s.weapon]; return u.ship ? B.shipById[u.ship] : KIND[u.kind].shell ? B.CANNONS[s.art || 0] : u.kind === 'gatling' ? B.GATLING : KIND[u.kind].shoot || (u.kind === 'horse' && w.carbine) ? w : null; };
  const fires = (G, u) => !KIND[u.kind].shell && !!armOf(G, u);
  K.rangeOf = (G, u) => { const w = armOf(G, u); return !w ? 0 : KIND[u.kind].shell ? w.range : Math.max(1, w.range - (G.night ? 1 : 0)); };
  /* 砲は据えてから撃つ。四斤山砲だけは動いたあとでも撃てる */
  const stuck = (G, u, from) => u.kind === 'gun' && !armOf(G, u).mobile && (u.moved || (from && (from.r !== u.r || from.c !== u.c)));
  const sight = (G) => (G.weather === 'fog' ? 3 : G.night ? 4 : 9);
  /* 攻撃できる相手。how: shoot 銃撃 / melee 突撃 / shell 砲撃 */
  K.targets = (G, u, from) => {
    if (u.acted || u.men <= 0) return []; const p = from || u, k = KIND[u.kind], out = [], R = Math.min(K.rangeOf(G, u), sight(G));
    live(G, foe(u.side)).forEach((v) => { const d = dist(p, v); if (k.shell) { if (d <= R && d >= (u.kind === 'gun' ? 2 : 1) && !stuck(G, u, from)) out.push({ how: 'shell', v, d }); } else { if (fires(G, u) && d <= R) out.push({ how: 'shoot', v, d }); } if (d === 1 && (G.naval || (k.melee && u.kind !== 'gun' && v.kind !== 'ship'))) out.push({ how: 'melee', v, d }); });
    return out;
  };
  /* 壊せる壁: 隣なら歩兵が打ち壊し、砲と軍艦は射程内から撃てる。守り手は自分の城を壊さない */
  K.breakables = (G, u, from) => { if (u.acted || u.side === 'def' || u.kind === 'horse') return []; const p = from || u, k = KIND[u.kind], o = []; Object.keys(G.wall).forEach((i) => { const r = Math.floor(i / COLS), c = i % COLS, d = dist(p, { r, c }); if (k.shell ? d <= Math.min(5, sight(G)) && !stuck(G, u, from) : d === 1) o.push({ r, c, d }); }); return o; };

  const drill = (G, u) => 0.62 + side(G, u).drill / 165, spirit = (u) => 0.55 + 0.45 * u.morale / 100, lead = (G, u) => 0.9 + (side(G, u).gen || 50) / 480 + (live(G, u.side).some((h) => h.kind === 'hq' && dist(h, u) <= 2) ? 0.08 : 0);
  const cover = (G, v) => (v.kind === 'ship' ? 0.7 : T[at(G, v.r, v.c)].cover * (v.side === 'def' && side(G, v).daiba && at(G, v.r, v.c) === 'F' ? 0.8 : 1));
  const wet = (G, w) => (G.weather === 'rain' ? w.rain : G.weather === 'snow' ? 0.5 + 0.5 * w.rain : 1);
  /* 見込みの損害（乱数なし）。画面の予告と AI が同じ式を使う */
  K.estimate = (G, u, v, how, o = {}) => {
    const s = side(G, u), k = KIND[u.kind], P = o.pos || u, d = dist(P, v), w = armOf(G, u), base = Math.pow(u.men, 0.86) * 1.45 * drill(G, u) * spirit(u) * lead(G, u), cv = cover(G, v); let x = 0;
    if (how === 'shoot') x = base * 0.2 * (k.shoot || 0.6) * w.power * wet(G, w) * (KIND[v.kind].shoot && B.WEAPONS[side(G, v).weapon].prone && v.kind !== 'gatling' ? 0.88 : 1) * (1.12 - d * 0.12) * (form(u).shoot || 1) * cv * (form(v).evade || 1) * (G.night && !perk(u, 'night') ? 0.65 : 1) * (G.weather === 'fog' && d > 1 ? 0.75 : 1) * pw(u, 'shoot');
    if (how === 'melee') x = base * 0.24 * (G.naval ? 0.95 : k.melee) * pw(u, 'melee') * (G.night && perk(u, 'night') ? 1.2 : 1) * (form(u).melee || 1) * (form(v).brace || 1) * (0.45 + 0.55 * cv) * (v.kind === 'gun' ? 1.7 : 1) * (1 + 0.14 * (near(v.r, v.c).filter(([r, c]) => { const w = unitAt(G, r, c); return w && w.side === u.side && w !== u; }).length));
    if (how === 'shell') x = Math.pow(u.men, 0.86) * (G.naval ? (G.wind === u.side ? 0.39 : 0.35) : 0.62 * k.shell) * pw(u, 'shell') * w.power * wet(G, w) * (0.75 + s.modern / 200) * drill(G, u) * spirit(u) * (w.arc + (1 - w.arc) * cv) * (d >= w.range ? 0.85 : 1) * (form(v).evade || 1) * (form(v).shell || 1) * (G.weather === 'fog' ? 0.75 : 1);
    x *= (1 - perk(v, 'guard')) * (1 - (v.armor || 0) * (how === 'melee' ? 0.4 : 1));
    if (o.tac === 'volley' && how === 'shoot') x *= 1.6; if (o.tac === 'charge' && how === 'melee') x *= 1.6; if (o.tac === 'raid' && how === 'melee') x *= 1.8; if (o.tac === 'barrage' && how === 'shell') x *= 1.5;
    return Math.max(1, x);
  };
  const hurt = (G, v, n, ev, how) => {
    n = Math.min(v.men, int(n * (0.86 + rnd(G) * 0.28))); const share = n / Math.max(1, v.men); v.men -= n; v.morale = clamp(v.morale - share * 58 * (perk(v, 'steady') ? 0.6 : 1) - (how === 'melee' ? 5 : 2), 0, 100);
    if (v.men < v.max * 0.12 || v.morale < 18) { v.out = true; ev.push({ t: 'rout', u: v.id }); live(G, v.side).forEach((w) => { w.morale = clamp(w.morale - (v.kind === 'hq' || v.flag ? 18 : dist(w, v) <= 2 ? 7 : 3), 0, 100); }); live(G, foe(v.side)).forEach((w) => { w.morale = clamp(w.morale + 3, 0, 100); }); }
    return n;
  };
  K.move = (G, u, r, c) => { const p = K.moves(G, u).get(key(r, c)); if (!p) return []; u.r = r; u.c = c; u.moved = true; return [{ t: 'move', u: u.id, path: pathOf(p) }]; };
  K.form = (G, u, f) => { if (u.moved || u.acted || u.kind === 'ship' || u.kind === 'gun' || !B.FORMATIONS[f]) return []; u.form = f; return [{ t: 'form', u: u.id, f }]; };
  const pay = (G, s, t) => { const x = K.TACTICS[t]; if (!x || G.points[s] < x.cost) return false; G.points[s] -= x.cost; return true; };
  K.tacOk = (G, u, t) => { const x = K.TACTICS[t]; if (!x || G.points[u ? u.side : G.side] < x.cost) return false; if (x.dark && !(G.night || G.weather === 'fog')) return false; if (t === 'ally') return !!G.q.ally && !G.allyUsed && G.side === G.q.me; if (x.now) return true; if (!u || u.acted || !x.kinds.includes(u.kind) || (t === 'charge' && u.kind === 'ship' && !G.naval)) return false; return t !== 'breach' || K.breakables(G, u).length > 0; };
  K.attack = (G, u, v, how, tac) => {
    if (!K.targets(G, u).some((x) => x.v === v && x.how === how)) return []; if (tac && !(K.tacOk(G, u, tac) && pay(G, u.side, tac))) tac = null;
    const ev = [], o = { tac }; u.acted = true; u.moved = true;
    if (how === 'melee') {
      if (fires(G, v) && tac !== 'raid') { const n = hurt(G, u, K.estimate(G, v, u, 'shoot') * (0.25 + armOf(G, v).react * 0.7) * (tac === 'charge' ? 0.5 : 1), ev, 'shoot'); ev.unshift({ t: 'shoot', u: v.id, v: u.id, n, react: true }); if (u.out) return end(G, ev); }
      const n = hurt(G, v, K.estimate(G, u, v, 'melee', o), ev, 'melee'); ev.splice(ev.findIndex((e) => e.t === 'rout') < 0 ? ev.length : ev.findIndex((e) => e.t === 'rout'), 0, { t: 'melee', u: u.id, v: v.id, n, tac });
      if (!v.out) { const back = [], m = hurt(G, u, K.estimate(G, v, u, 'melee') * 0.62, back, 'melee'); ev.push({ t: 'back', u: v.id, v: u.id, n: m }, ...back); }
      else if (canEnter(G, u, v.r, v.c) && !u.out && u.kind !== 'hq') { ev.push({ t: 'move', u: u.id, path: [[u.r, u.c], [v.r, v.c]] }); u.r = v.r; u.c = v.c; }
    } else if (how === 'shoot') {
      const r1 = [], n = hurt(G, v, K.estimate(G, u, v, 'shoot', o), r1, 'shoot'); ev.push({ t: 'shoot', u: u.id, v: v.id, n, tac }, ...r1);
      if (!v.out && fires(G, v) && dist(u, v) <= K.rangeOf(G, v)) { const r2 = [], m = hurt(G, u, K.estimate(G, v, u, 'shoot') * armOf(G, v).react, r2, 'shoot'); ev.push({ t: 'shoot', u: v.id, v: u.id, n: m, react: true }, ...r2); }
    } else {
      const r1 = [], n = hurt(G, v, K.estimate(G, u, v, 'shell', o), r1, 'shell'); ev.push({ t: 'shell', u: u.id, v: v.id, r: v.r, c: v.c, n, tac }, ...r1);
      const sp = armOf(G, u).splash + (tac === 'barrage' ? 0.35 : 0); if (sp) live(G, v.side).filter((w) => w !== v && dist(w, v) === 1).forEach((w) => { const r2 = [], m = hurt(G, w, K.estimate(G, u, w, 'shell') * sp, r2, 'shell'); ev.push({ t: 'hit', v: w.id, n: m }, ...r2); });
    }
    return end(G, ev);
  };
  K.breakWall = (G, u, r, c, tac) => {
    if (!K.breakables(G, u).some((x) => x.r === r && x.c === c)) return []; if (tac === 'breach' && !(K.tacOk(G, u, tac) && dist(u, { r, c }) === 1 && pay(G, u.side, tac))) tac = null;
    const k = key(r, c), s = side(G, u), n = tac === 'breach' ? 999 : KIND[u.kind].shell ? int((58 + s.modern * 0.35) * armOf(G, u).wall * (0.85 + rnd(G) * 0.3) * (tac === 'barrage' && pay(G, u.side, tac) ? 1.6 : 1)) : int((30 + s.modern * 0.12) * (0.85 + rnd(G) * 0.3) * (u.kind === 'blade' ? 1.25 : 1));
    u.acted = true; u.moved = true; G.wall[k] -= n; const down = G.wall[k] <= 0; if (down) { delete G.wall[k]; G.map[r][c] = '.'; }
    return end(G, [{ t: KIND[u.kind].shell ? 'shell' : 'smash', u: u.id, r, c, n: 0, wall: true }, { t: 'wall', r, c, down }]);
  };
  K.order = (G, t) => { /* 全軍への戦法 */
    if (!K.tacOk(G, null, t) || !K.TACTICS[t].now || !pay(G, G.side, t)) return []; const l = live(G, G.side), hq = l.find((u) => u.kind === 'hq');
    if (t === 'rally') { l.forEach((u) => { u.morale = clamp(u.morale + 12 + (hq && dist(hq, u) <= 2 ? 10 : 0), 0, 100); }); return [{ t: 'rally', side: G.side }]; }
    G.allyUsed = true; const s = G.side, p = spread2(G, s); if (!p) return []; const a = G.q.ally, u = { id: s[0] + 'x', side: s, kind: 'rifle', name: '援軍', men: a.troops, max: a.troops, morale: 88, r: p[0], c: p[1], moved: true, acted: true, form: 'line', ally: a.f }; G.units.push(u); return [{ t: 'ally', u: u.id }];
  };
  const spread2 = (G, s) => { const b = G.start[s === 'atk' ? 'a' : 'd'], q = [b], seen = new Set([key(...b)]), u = { side: s, kind: 'rifle' }; for (const p of q) { if (!unitAt(G, ...p) && at(G, ...p) !== 'G') return p; near(...p).forEach((x) => { if (!seen.has(key(...x)) && canEnter(G, u, ...x)) { seen.add(key(...x)); q.push(x); } }); } return null; };
  const menOf = K.menOf = (G, s) => live(G, s).reduce((n, u) => n + u.men, 0);
  const end = (G, ev) => { check(G); if (G.over) ev.push({ t: 'over', winner: G.over.winner, why: G.over.why }); return ev; };
  const check = (G) => {
    if (G.over) return; const lose = (s, why) => { if (!G.over) G.over = { winner: foe(s), why }; };
    ['atk', 'def'].forEach((s) => { const l = live(G, s), k = menOf(G, s) / G.first[s]; if (!l.length) lose(s, '全隊が崩れた'); else if (k < 0.3) lose(s, G.naval ? '艦隊が打ち砕かれた' : '兵の七割を失い、軍が崩れた'); else if (G.naval && k < 0.55 && !l.some((u) => u.flag)) lose(s, '旗艦を失い、艦隊が散った'); else if (!l.some((u) => u.kind === 'hq') && G.units.some((u) => u.side === s && u.kind === 'hq') && k < 0.5) lose(s, '本陣が落ち、軍が崩れた'); });
    if (G.sea && !G.naval && !live(G, 'def').some((u) => u.kind === 'gun')) lose('def', '台場の大砲がすべて沈黙した');
  };
  K.held = (G) => { if (G.naval) return false; const u = unitAt(G, G.goal.r, G.goal.c); return !!u && u.side === 'atk'; };
  K.endTurn = (G) => {
    if (G.over) return []; const ev = [];
    if (G.side === 'atk' && K.held(G)) { G.over = { winner: 'atk', why: '敵の本陣を占領した' }; ev.push({ t: 'over', winner: 'atk', why: G.over.why }); return ev; }
    G.side = foe(G.side); if (G.side === 'atk') { G.turn++; if (G.turn > G.max) { G.over = { winner: 'def', why: '日が暮れ、寄せ手は兵を引いた' }; ev.push({ t: 'over', winner: 'def', why: G.over.why }); return ev; } }
    G.points[G.side] = Math.min(9, G.points[G.side] + 1); live(G, G.side).forEach((u) => { u.moved = u.acted = false; if (!live(G, foe(u.side)).some((v) => dist(u, v) <= 2)) u.morale = clamp(u.morale + 3, 0, 100); });
    ev.push({ t: 'turn', side: G.side, n: G.turn }); return ev;
  };
  /* 目的地までの遠さ。壊れる壁は「壊す手間」を足して数えるので、AIは門へ向かう */
  const field = (G, side, goals, sea) => { const D = new Map(), q = goals.map((g) => ({ r: g.r, c: g.c, d: 0 })); q.forEach((p) => D.set(key(p.r, p.c), 0)); while (q.length) { q.sort((a, b) => a.d - b.d); const p = q.shift(); if (p.d > D.get(key(p.r, p.c))) continue; near(p.r, p.c).forEach(([r, c]) => { const t = at(G, r, c), T1 = T[t]; let w = sea ? (t === 'w' ? 1 : 99) : T1.pass === 'open' ? T1.cost : T1.pass === 'breakable' ? (side === 'def' && t === 'G' ? 1 : 2 + (G.wall[key(r, c)] || 0) / 28) : 99; if (w >= 99) return; const d = p.d + w; if (d < (D.has(key(r, c)) ? D.get(key(r, c)) : 1e9)) { D.set(key(r, c), d); q.push({ r, c, d }); } }); } return D; };
  /* AI の一隊ぶん。返り値は events */
  K.aiUnit = (G, u) => {
    if (G.over || u.out || u.men <= 0 || u.acted) return []; const ev = [], enemies = live(G, foe(u.side)); if (!enemies.length) return ev;
    const D = u.side === 'atk' ? field(G, 'atk', G.sea ? enemies.map((e) => ({ r: e.r, c: e.c })) : [G.goal], false) : field(G, 'def', enemies.map((e) => ({ r: e.r, c: e.c })), G.naval), dg = (r, c) => { const v = D.get(key(r, c)); return v === undefined ? 40 : v; };
    const spots = [{ r: u.r, c: u.c, stay: true }, ...K.moves(G, u).values()]; let best = null;
    spots.forEach((p) => {
      let s = 0; const threat = enemies.reduce((n, e) => { const d = dist(p, e); return n + (d === 1 && (e.kind === 'blade' || e.kind === 'horse') ? 1.3 : d <= 2 && fires(G, e) ? 0.6 : 0); }, 0), cv = u.kind === 'ship' ? 1 : T[at(G, p.r, p.c)].cover;
      s -= threat * (u.kind === 'gun' || u.kind === 'hq' ? 9 : u.kind === 'gatling' ? 2 : 3) * cv; s += (1 - cv) * 10;
      if (G.naval) { const n = Math.min(...enemies.map((e) => dist(p, e))); s -= Math.max(0, n - 3) * 6 + (n < 2 ? 5 : 0); }
      else if (u.side === 'atk') { if (u.kind === 'ship') s -= Math.max(0, Math.min(...enemies.map((e) => dist(p, e))) - 4) * 6; else s -= dg(p.r, p.c) * (u.kind === 'hq' ? 1.1 : u.kind === 'gun' ? 1.4 : 3.1) * (1 + G.turn / G.max); if (p.r === G.goal.r && p.c === G.goal.c) s += 400; if (u.kind === 'hq' && G.turn < G.max * 0.6 && dg(p.r, p.c) < 6) s -= 12; }
      else { const h = dist(p, G.goal); s -= h * (u.kind === 'hq' ? 9 : u.kind === 'gun' ? 5 : 2.6); if (h === 0 && u.kind !== 'gun') s += 14; if (h > 4) s -= 12; }
      if (!p.stay && u.kind === 'gun') s -= 6;
      const from = { r: p.r, c: p.c }; let act = null, as = 0;
      K.targets(G, u, from).forEach((x) => { let tac = null; const P = G.points[u.side]; if (P >= 3) tac = x.how === 'shoot' ? 'volley' : x.how === 'shell' ? 'barrage' : (G.night || G.weather === 'fog') && K.TACTICS.raid.kinds.includes(u.kind) && P >= 4 ? 'raid' : 'charge'; if (tac && !K.TACTICS[tac].kinds.includes(u.kind)) tac = null; const g = K.estimate(G, u, x.v, x.how, { pos: from, tac }), kill = g > x.v.men * 0.8; let v = 30 * g / Math.max(60, x.v.max) * (x.v.kind === 'hq' ? 1.5 : x.v.kind === 'gun' ? 1.4 : 1) + g / 14 + (kill ? 22 : 0); if (x.how === 'melee') { v -= K.estimate(G, x.v, u, 'melee') / 16 + (fires(G, x.v) && tac !== 'raid' ? K.estimate(G, x.v, u, 'shoot') / 20 : 0); if (u.kind === 'hq') v -= 18; } if (v > as) { as = v; act = { x, tac }; } });
      if (u.side === 'atk' && !G.sea) K.breakables(G, u, from).forEach((w) => { const v = 13 - dg(w.r, w.c) * 0.7 + (G.map[w.r][w.c] === 'G' ? 6 : 0) + (KIND[u.kind].shell ? 7 : 0); if (v > as) { as = v; act = { w, tac: !KIND[u.kind].shell && G.points.atk >= 3 && K.TACTICS.breach.kinds.includes(u.kind) ? 'breach' : null }; } });
      if (G.naval && !act && G.turn < 7 && enemies.some((e) => dist(p, e) <= 8)) s -= 40; /* 撃てないまま敵の間合いへ入らない＝風上が先手を取る */
      s += as + rnd(G) * 1.5; if (!best || s > best.s) best = { s, p, act };
    });
    if (!best.p.stay) ev.push(...K.move(G, u, best.p.r, best.p.c)); if (best.act && !u.out) ev.push(...(best.act.w ? K.breakWall(G, u, best.act.w.r, best.act.w.c, best.act.tac) : K.attack(G, u, best.act.x.v, best.act.x.how, best.act.tac))); u.moved = u.acted = true; return ev;
  };
  const ORD = { gun: 0, ship: 0, gatling: 1, rifle: 1, blade: 2, horse: 2, hq: 3 };
  K.aiOrder = (G) => live(G, G.side).sort((a, b) => (ORD[a.kind] - ORD[b.kind]));
  K.aiPrep = (G) => { const l = live(G, G.side), m = l.reduce((n, u) => n + u.morale, 0) / Math.max(1, l.length); if (K.tacOk(G, null, 'ally')) return K.order(G, 'ally'); return m < 52 && K.tacOk(G, null, 'rally') ? K.order(G, 'rally') : []; };
  K.aiTurn = (G) => { const ev = K.aiPrep(G); K.aiOrder(G).forEach((u) => ev.push(...K.aiUnit(G, u))); return ev; };
  /* 決着を割合にして返す。敗走した隊の半分は後から戻る。勝った側は手負いも引き取れる */
  K.result = (G) => { const w = G.over ? G.over.winner : 'def', loss = {}; ['atk', 'def'].forEach((s) => { const l = G.units.filter((u) => u.side === s && !u.ally), max = l.reduce((n, u) => n + u.max, 0), left = l.reduce((n, u) => n + (u.out ? u.men * (s === w ? 0.8 : 0.5) : u.men), 0); let k = clamp(1 - left / max, 0, 1); if (s === w) k *= 0.62; else k = Math.max(0.3, k); loss[s] = clamp(k, 0.02, 0.92); }); const ships = G.naval && Object.fromEntries(['atk', 'def'].map((s) => [s, G.units.filter((u) => u.side === s).map((u) => ({ name: u.name, hp: u.men < u.max * 0.12 ? 0 : int(100 * u.men / u.max) }))])); return { winner: w, why: G.over ? G.over.why : '', loss, turns: G.turn, ships }; };
  K.finish = (G) => { let n = 60; while (!G.over && n--) { K.aiTurn(G); if (!G.over) K.endTurn(G); } if (!G.over) G.over = { winner: 'def', why: '日が暮れ、寄せ手は兵を引いた' }; return K.result(G); };
  K.auto = (q) => K.finish(K.create(q));
})(typeof window !== 'undefined' ? window : globalThis);
