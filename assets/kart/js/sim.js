/* 競走の規則: 走り・ドリフト・道具・相手の思考。画面にも音にも触らない（Node でもそのまま動く） */
(function () {
  'use strict';
  const K = window.KART, { clamp, lerp, smooth, wrapPi, rng, hash2 } = K, sgn = v => v < 0 ? -1 : 1;
  const DT = 1 / 60, GR = 21;
  const ITEMS = K.ITEMS = {
    nitro: { ja: 'ニトロ', en: 'NITRO', note: '一気に加速', noteEn: 'Burst of speed' },
    twin: { ja: 'ニトロ×2', en: 'TWIN NITRO', note: '加速を2回', noteEn: 'Two bursts', n: 2 },
    oil: { ja: 'オイル', en: 'OIL', note: '後ろに油をまく', noteEn: 'Slick behind you' },
    emp: { ja: '電磁パルス', en: 'EMP', note: '周りの出力を落とす', noteEn: 'Cuts nearby power' },
    drone: { ja: '追尾ドローン', en: 'DRONE', note: '前の1台を追う', noteEn: 'Chases the kart ahead' },
    guard: { ja: 'ガード', en: 'GUARD', note: '攻撃を1回防ぐ', noteEn: 'Blocks one hit' },
    smoke: { ja: '煙幕', en: 'SMOKE', note: '追っ手をまく', noteEn: 'Shakes off pursuers' },
    winch: { ja: 'ウインチ', en: 'WINCH', note: '前の車に引いてもらう', noteEn: 'Reel in the kart ahead' },
    over: { ja: 'オーバードライブ', en: 'OVERDRIVE', note: 'しばらく最高出力', noteEn: 'Full power for a while' }
  };
  // 順位の割合（先頭0〜最後尾1）ごとの出やすさ
  const LOT = [[0, { oil: 5, guard: 5, smoke: 4, nitro: 1 }], [.25, { oil: 3, guard: 3, smoke: 2, nitro: 4, drone: 3, emp: 2, winch: 1 }], [.55, { nitro: 4, drone: 4, emp: 3, twin: 2, winch: 4, guard: 2 }], [.85, { twin: 5, winch: 4, over: 4, drone: 2, nitro: 2 }], [1.01, { over: 6, twin: 4, winch: 3 }]];
  const CLASS = K.CLASS = { easy: { ja: 'やさしい', en: 'EASY', top: .90, cpu: 0.84, skill: 0.52, ease: 0.28, push: 0.02, hold: 1.7 }, normal: { ja: 'ふつう', en: 'NORMAL', top: 1, cpu: 0.895, skill: 0.7, ease: 0.18, push: 0.03, hold: 1.0 }, hard: { ja: 'むずかしい', en: 'HARD', top: 1.10, cpu: 0.935, skill: 0.86, ease: 0.13, push: 0.045, hold: .5 } };
  const CHARGE = K.CHARGE = [.6, 1.35, 2.3], MINI = [.75, 1.3, 2.05];
  K.RAMP = { w: 4.6, len: 5.2, h: .95 };
  K.PTS = [15, 12, 10, 8, 6, 4, 2, 1];

  // コースの上の仕掛け: 補給ケース・加速板・踏切台
  K.placeFeatures = function (T, st) {
    const r = rng(st.seed * 31 + 5), L = T.len, F = { cases: [], pads: [], ramps: [], rows: [] }, K0 = (s, a, b) => { let m = 0; for (let d = a; d <= b; d += 3) m = Math.max(m, Math.abs(T.k[T.at(s + d).i])); return m; }, used = [[-40, 46]], free = (s, a, b) => used.every(([p, q]) => { for (const o of [-L, 0, L]) if (s + b + o > p && s + a + o < q) return false; return true; }), take = (s, a, b) => used.push([s + a, s + b]);
    // 踏切台: いちばん長い直線の中ほど
    const cand = []; for (let s = 70; s < L - 70; s += 6) { const k = K0(s, -24, 52); cand.push([k, s]); } cand.sort((a, b) => a[0] - b[0]); for (const [k, s] of cand) { if (F.ramps.length >= (st.ramps ?? 1) || k > .012) break; if (!free(s, -34, 60)) continue; F.ramps.push({ s, u: 0, ...K.RAMP }); take(s, -20, 34); }
    const rows = 4; for (let i = 0; i < rows; i++) { let b = null; for (let d = 0; d < L / 10; d += 5) { for (const q of [1, -1]) { const s = L * (.13 + i * .235) + d * q, k = K0(s, -8, 14); if (!free(s, -9, 12)) continue; const c = k + d * .0002; if (!b || c < b[0]) b = [c, s]; } } if (!b) continue; const s = b[1], n = 5, w = T.hw - 1.5; take(s, -6, 8); F.rows.push(s); for (let j = 0; j < n; j++) F.cases.push({ s, u: lerp(-w, w, j / (n - 1)), t: 0 }); }
    // 加速板: 曲がりの出口、走行ラインの上
    const ex = []; for (let s = 60; s < L - 50; s += 4) { const a = K0(s, -22, -8), b = K0(s, 0, 24); if (a > .02 && b < .016) ex.push([a - b * 2, s]); } ex.sort((a, b) => b[0] - a[0]); for (const [, s] of ex) { if (F.pads.length >= (st.pads ?? 4)) break; if (!free(s, -4, 6) || F.pads.some(p => Math.abs(p.s - s) < 90)) continue; const p = T.at(s); F.pads.push({ s, u: clamp(p.line + (r() - .5) * 2, -T.hw + 1.6, T.hw - 1.6), w: 2.5, len: 3.4 }); take(s, -4, 6); }
    for (const o of [...F.cases, ...F.pads, ...F.ramps]) { const p = T.at(o.s, o.u); Object.assign(o, { x: p.x, y: p.y, z: p.z, tx: p.tx, tz: p.tz }); } return F;
  };

  class Race {
    constructor(T, st, o = {}) {
      this.T = T; this.st = st; this.o = o; this.r = rng((o.seed || 1) * 7919 + st.seed); this.laps = o.laps || 3; this.cls = CLASS[o.level] || CLASS.normal; this.F = o.features || K.placeFeatures(T, st); this.time = 0; this.t = -(o.count ?? 4.2); this.over = false; this.ev = []; this.oils = []; this.drones = []; this.pulses = []; this.n = 0; this.items = o.items !== false; this.F.cases.forEach(c => c.t = 0);
      this.karts = o.karts.map((q, i) => this.spawn(q, i)); this.me = this.karts.find(k => !k.cpu) || null; this.finishers = 0; this.goals = []; this.rank();
    }
    spawn(q, i) {
      const T = this.T, s = T.len - 4.6 - 5 * i, u = (i & 1 ? 1 : -1) * T.hw * .36, p = T.at(s, u), t = K.TEAMS ? K.TEAMS[q.team] : { stat: [3, 3, 3] }, c = this.cls, cp = q.cpu ? c.cpu * (1 - .012 * (q.order ?? 0)) : 1;
      return { i, team: q.team, cpu: !!q.cpu, skill: q.cpu ? c.skill * (1 - .02 * (q.order ?? 0)) : 1, x: p.x, y: p.y, z: p.z, yaw: Math.atan2(p.tz, p.tx), vx: 0, vz: 0, vy: 0, v: 0, lat: 0, w: 0, st: 0, air: 0, dr: 0, drT: 0, drL: 0, hop: 0, boost: 0, spin: 0, spinA: 0, inv: 0, stun: 0, smoke: 0, inSmoke: 0, guard: 0, over: 0, item: null, itemN: 0, roul: 0, hold: null, slip: 0, trick: 0, hook: -1, hookT: 0, lo: {}, hint: p.i, s, u, prog: -(4.6 + 5 * i), lap: 0, laps: [], lapAt: 0, fin: 0, rank: i + 1, off: false, th: 0, br: 0, top: 29.5 * c.top * cp * (1 + .013 * (t.stat[0] - 3)), acc: 14.5 * (1 + .07 * (t.stat[1] - 3)), turn: 1.72 * (1 + .035 * (t.stat[2] - 3)), mass: q.team === 5 ? 1.35 : 1, ai: { off: (hash2(i, 3, this.st.seed) - .5) * 2.4, use: 2, dodge: 0, stuck: 0, dr: false }, bump: 0, pg: null, early: 0, warn: 0, stuckT: 0, wrong: 0, drifts: 0, hits: 0 };
    }
    emit(t, k, x) { this.ev.push(Object.assign({ t, k }, x)); }
    // 路面の高さ（踏切台を含む）
    ground(lo, plain) { let y = lo.y + this.T.surf(lo.u, lo.bank); if (!plain && this.T.curbAt(lo.i, lo.u)) y += .045; for (const r of this.F.ramps) { const d = this.ds(lo.s, r.s); if (d > 0 && d < r.len && Math.abs(lo.u - r.u) < r.w / 2) y += r.h * Math.pow(d / r.len, 1.25); } return y; }
    ds(a, b) { const L = this.T.len; let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }
    give(k, t, kick = 2.6) { if (k.stun > 0) t *= .5; if (t > k.boost) k.boost = t; const f = [Math.cos(k.yaw), Math.sin(k.yaw)]; k.vx += f[0] * kick; k.vz += f[1] * kick; }
    hit(k, why, by) { if (k.inv > 0 || k.over > 0 || k.fin) return false; if (k.guard > 0) { k.guard = 0; k.inv = 1; this.emit('block', k); return false; } k.spin = 1.15; k.spinA = 0; k.inv = 2.6; k.dr = 0; k.drT = 0; k.drL = 0; k.boost = 0; k.hookT = 0; k.vx *= .42; k.vz *= .42; k.hits++; this.emit('spin', k, { why, by }); return true; }
    draw(k) { const n = this.karts.length, p = n > 1 ? (k.rank - 1) / (n - 1) : 0; let a = LOT[0], b = LOT[0]; for (let i = 0; i + 1 < LOT.length; i++) if (p >= LOT[i][0]) { a = LOT[i]; b = LOT[i + 1]; } const t = clamp((p - a[0]) / (b[0] - a[0]), 0, 1), w = {}; let sum = 0; for (const [q, m] of [[a, 1 - t], [b, t]]) for (const [id, v] of Object.entries(q[1])) { w[id] = (w[id] || 0) + v * m; sum += v * m; } let x = this.r() * sum; for (const id in w) { x -= w[id]; if (x <= 0) return id; } return 'nitro'; }
    use(k) {
      const id = k.item; if (!id || k.spin > 0 || k.roul > 0) return false; const F = [Math.cos(k.yaw), Math.sin(k.yaw)]; k.itemN--; if (k.itemN <= 0) k.item = null; this.emit('use', k, { id });
      if (id === 'nitro' || id === 'twin') this.give(k, 1.45, 4); else if (id === 'over') { k.over = 6.5; this.give(k, .5, 3); } else if (id === 'guard') k.guard = 9; else if (id === 'smoke') k.smoke = 3.2;
      else if (id === 'oil') { const x = k.x - F[0] * 2.6, z = k.z - F[1] * 2.6, l = this.T.locate(x, z, k.hint); this.oils.push({ x, z, y: this.ground(l) + .012, s: l.s, u: l.u, t: 45, own: k.i, arm: .5, rot: this.r() * 6 }); if (this.oils.length > 14) this.oils.shift(); }
      else if (id === 'emp') { this.pulses.push({ x: k.x, y: k.y + .5, z: k.z, r: 1, own: k.i, done: {} }); }
      else if (id === 'drone') { let b = null; for (const q of this.karts) if (q !== k && !q.fin && q.rank === k.rank - 1) b = q; if (!b) for (const q of this.karts) if (q !== k && !q.fin && (!b || Math.abs(q.prog - k.prog) < Math.abs(b.prog - k.prog)) && q.prog > k.prog) b = q; this.drones.push({ x: k.x + F[0] * 1.5, y: k.y + 1.5, z: k.z + F[1] * 1.5, vx: k.vx + F[0] * 8, vz: k.vz + F[1] * 8, yaw: k.yaw, s: k.s, u: k.u, hint: k.hint, tg: b ? b.i : -1, own: k.i, t: 10, spin: 0 }); }
      else if (id === 'winch') { let b = null; for (const q of this.karts) if (q !== k && !q.fin) { const d = q.prog - k.prog; if (d > 2 && d < 60 && (!b || d < b.prog - k.prog)) b = q; } if (b) { k.hook = b.i; k.hookT = 1.9; } else this.give(k, 1.0, 3); }
      return true;
    }
    /* 相手の思考 */
    think(k) {
      const T = this.T, a = k.ai, v = Math.max(3, k.v), I = { st: 0, th: 1, br: 0, dr: false, it: false }; if (a.plan === undefined || (this.n + k.i * 7) % 45 === 0) a.off = clamp(a.off * .7 + (this.r() - .5) * 1.7, -2.2, 2.2);
      // 前の車・油をよける
      let dodge = 0; for (const q of this.karts) { if (q === k) continue; const d = this.ds(q.s, k.s); if (d > .5 && d < 9 && q.v < k.v + 1.5) { const du = q.u - k.u; if (Math.abs(du) < 2) dodge += (du > 0 ? -1 : 1) * (2 - Math.abs(du)) * 1.2; } } for (const o of this.oils) { const d = this.ds(o.s, k.s); if (d > 0 && d < 26 && Math.abs(o.u - k.u) < 1.7 && hash2(o.own, k.i, Math.floor(o.x)) < k.skill * .92) dodge += (o.u > k.u ? -1 : 1) * 2.2; } a.dodge += (dodge - a.dodge) * .15;
      let tu = 0; const look = 4.5 + v * .40, p0 = T.at(k.s + look); tu = p0.line * (.80 + .16 * k.skill) + a.off * (.3 + .7 * smooth(.05, .01, Math.abs(T.lk[p0.i]))); if (!k.item && !k.roul) for (const c of this.F.cases) { const d = this.ds(c.s, k.s); if (d > 2 && d < 34 && c.t <= 0 && Math.abs(c.u - k.u) < 2.4) { tu = lerp(tu, c.u, .8); break; } } for (const c of this.F.pads) { const d = this.ds(c.s, k.s); if (d > 2 && d < 30 && Math.abs(c.u - k.u) < 3 && k.skill > .8) tu = lerp(tu, c.u, .6); }
      tu = clamp(tu + a.dodge, -T.hw + 1.1, T.hw - 1.1); const p = T.at(k.s + look, tu), want = Math.atan2(p.z - k.z, p.x - k.x); const mv = k.v > 4 ? Math.atan2(k.vz, k.vx) : k.yaw; let err = wrapPi(want - lerp(0, wrapPi(mv - k.yaw), .55) - k.yaw); I.st = clamp(err * 3.0, -1, 1);
      // 曲がれる速さまで落とす
      let vs = 99, kd = 0; for (let d = 0; d < 8 + v * 1.5; d += 3) { const i = T.at(k.s + d).i, c = Math.abs(T.lk[i]); if (d < v * .55) kd = Math.max(kd, c); if (c > .006) { const va = (1.72 + .42 * k.skill) / c; vs = Math.min(vs, Math.sqrt(va * va + 2 * 17 * d)); } } if (k.v > vs + 1.5) { I.th = 0; I.br = k.v > vs + 4 ? 1 : 0; } else if (k.v > vs) I.th = .4;
      // ドリフト
      if (a.dr) { a.dr = kd > .017 && k.v > 10 && (k.dr === 0 || Math.abs(err) < .7 || err * k.dr > 0); if (k.dr && err * k.dr < -.24) a.dr = false; } else if (kd > .034 && k.v > 14 && Math.abs(I.st) > .35 && k.spin <= 0 && hash2(Math.floor(k.s / 40), k.i, 9) < k.skill * .96) a.dr = true; I.dr = a.dr;
      // 道具
      a.use -= DT; if (k.item && k.roul <= 0 && a.use <= 0) { const id = k.item, kk = Math.max(...[8, 20, 34].map(d => Math.abs(T.lk[T.at(k.s + d).i]))); let go = false; const near = (lo, hi, w = 9) => this.karts.some(q => q !== k && this.ds(q.s, k.s) > lo && this.ds(q.s, k.s) < hi && Math.abs(q.u - k.u) < w); if (id === 'nitro' || id === 'twin') go = kk < .016 && !k.boost; else if (id === 'over') go = true; else if (id === 'oil') go = near(-16, -3) || this.r() < .0015; else if (id === 'emp') go = near(-10, 12); else if (id === 'drone') go = k.rank > 1 && kk < .05; else if (id === 'guard') go = k.warn > 0 || this.r() < .002; else if (id === 'smoke') go = k.warn > 0 || near(-9, -2) || this.r() < .0015; else if (id === 'winch') go = near(4, 45, 20); if (go) { I.it = true; a.use = 1.2 + this.r() * 3; } }
      return I;
    }
    step(inp) {
      const dt = DT, T = this.T, was = this.t; this.t += dt; this.n++; this.ev.length > 400 && this.ev.splice(0, 200); if (was < 0 && this.t >= 0) { this.t = 0; this.emit('go'); } for (const m of [3, 2, 1]) if (was < -m && this.t >= -m) this.emit('count', null, { n: m });
      const run = this.t >= 0; if (run) this.time += dt;
      for (const k of this.karts) {
        const I = k.cpu || k.fin ? this.think(k) : (inp && inp(k)) || { st: 0, th: 0, br: 0 };
        // 発進: 合図の直前から踏みはじめると飛び出せる。早すぎると空転する
        if (!run) { if (k.cpu) { k.early = -1; k.th = this.t > -1.1 ? 1 : 0; } else { if (I.th > .5) { if (!k.th) k.early = this.t; k.th = 1; } else { k.th = 0; k.early = 0; } } k.st += (I.st - k.st) * .2; continue; } if (was < 0) { if (k.cpu) { if (this.r() < k.skill * .55) this.give(k, .7, 5); } else if (k.th && k.early) { const e = -k.early; if (e < 1.05 && e > .02) { this.give(k, e < .55 ? 1.4 : .9, 7); this.emit('dash', k, { good: e < .55 }); } else if (e > 2.0) { k.stun = 1.0; this.emit('stall', k); } } }
        this.drive(k, I);
      }
      // 順位は全員を動かし終えてから、ゴールの時刻の早い順に付ける（動かした順に付けると、同じコマで着いた2台が入れ替わる）
      for (const k of this.goals.sort((p, q) => p.fin - q.fin)) { k.place = ++this.finishers; this.emit('finish', k); } this.goals.length = 0;
      if (run) this.contacts(); this.things(dt); this.rank(); if (this.me ? this.me.fin : this.karts.every(k => k.fin)) this.over = true; return this.ev;
    }
    drive(k, I) {
      const dt = DT, T = this.T, dec = n => { if (k[n] > 0) k[n] = Math.max(0, k[n] - dt); }; for (const n of ['boost', 'inv', 'stun', 'smoke', 'guard', 'over', 'hop', 'bump', 'hookT', 'inSmoke']) dec(n); k.warn = 0;
      let st = clamp(I.st || 0, -1, 1), th = I.th || 0, br = I.br || 0; if (k.spin > 0) { k.spin = Math.max(0, k.spin - dt); k.spinA += dt * 11.4 * smooth(0, .5, k.spin + .1); st = 0; th = 0; br = 0; if (!k.spin) { k.spinA = 0; this.emit('recover', k); } } k.th = th; k.br = br; k.st += clamp(st - k.st, -dt * 8, dt * 8);
      let fx = Math.cos(k.yaw), fz = Math.sin(k.yaw), v = k.vx * fx + k.vz * fz, lat = -k.vx * fz + k.vz * fx; const fly = k.air > .05, cup = this.me && k.cpu && !k.fin ? (d => d > 0 ? Math.min(1, d / 90) * this.cls.push : Math.max(-1, d / 70) * this.cls.ease)(this.me.prog - k.prog + 6) : 0;
      const off = !fly && Math.abs(k.u) > T.hw + .75; k.off = off; let vm = k.top * (1 + cup); if (k.fin) vm *= .72; if (k.slip > .2) vm *= 1.05; if (k.inSmoke > 0 && k.cpu) vm *= .84; if (off && k.boost <= 0 && k.over <= 0) vm *= .58; if (k.stun > 0) vm *= .52; const bo = k.boost > 0 || k.hookT > 0; if (bo) vm *= 1.29; if (k.over > 0) vm *= 1.24;
      if (!fly) { if (th > 0 && v < vm * th) { const a = k.acc * (bo ? 2.7 : 1) * (k.over > 0 ? 1.7 : 1) * (k.stun > 0 ? .5 : 1); v += a * (1 - Math.pow(Math.max(0, v) / (vm * 1.02), 2.4)) * dt; } if (v > vm) v -= (v - vm) * (off ? 3.4 : 1.7) * dt; if (br > 0) v -= (v > .5 ? 27 : v > -7 ? 9 : 0) * br * dt; if (!th && !br) v -= (v * .42 + sgn(v) * .8) * dt; if (Math.abs(v) < .06 && !th && !br) v = 0; v -= k.lo.sl ? k.lo.sl * 5 * dt * (fx * k.lo.tx + fz * k.lo.tz) : 0; }
      // ドリフト
      if (I.dr && !k.drHeld && !fly && k.spin <= 0) { k.hop = .22; this.emit('hop', k); } if (I.dr && fly && !k.drHeld && k.air > .10 && !k.trick) { k.trick = 1; this.emit('trick', k); } k.drHeld = !!I.dr;
      if (!k.dr && I.dr && !fly && v > 11 && Math.abs(st) > .22 && k.spin <= 0 && !off) { k.dr = sgn(st); k.drT = 0; k.drL = 0; this.emit('drift', k); }
      if (k.dr) { if (!I.dr || v < 7.5 || k.spin > 0) { const L = k.drL, ok = !I.dr && v > 7.5; k.dr = 0; k.drT = 0; k.drL = 0; if (ok && L) { this.give(k, MINI[L - 1], 1.2 + L); k.drifts++; this.emit('mini', k, { L }); } } else if (!fly) { k.drT += dt * (.72 + .55 * Math.max(0, st * k.dr)) * (k.team === 4 ? 1.14 : 1); const L = k.drT > CHARGE[2] ? 3 : k.drT > CHARGE[1] ? 2 : k.drT > CHARGE[0] ? 1 : 0; if (L > k.drL) { k.drL = L; this.emit('charge', k, { L }); } } }
      // 向き
      const g = clamp(Math.abs(v) / 7, 0, 1) * sgn(v); let w; if (k.dr) w = k.dr * k.turn * (1.00 + .60 * k.st * k.dr) * g; else { w = k.st * k.turn * g * (1 - .20 * clamp((v - 18) / 20, 0, 1)); if (!k.cpu && !fly && v > 6 && k.spin <= 0) { const e = wrapPi(Math.atan2(k.lo.tz ?? 0, k.lo.tx ?? 1) - k.yaw); if (Math.abs(e) < .8) w += e * this.cls.hold * (1 - Math.abs(k.st)); } } if (off) w *= .86; if (fly) w *= .35; k.w += (w - k.w) * Math.min(1, dt * 13); k.yaw = wrapPi(k.yaw + k.w * dt);
      // 横すべり: 向きが変わっても勢いは残り、タイヤが少しずつ引き戻す
      { const sp = Math.hypot(v, lat), nx = Math.cos(k.yaw), nz = Math.sin(k.yaw); const wx = v * fx - lat * fz, wz = v * fz + lat * fx; let v2 = wx * nx + wz * nz, l2 = -wx * nz + wz * nx; if (!fly) { const gr = k.spin > 0 ? 1.6 : k.dr ? 4.6 : off ? 6 : 11, l3 = l2 * Math.exp(-gr * dt), keep = sgn(v2 || 1) * Math.sqrt(Math.max(0, sp * sp - l3 * l3)); v2 = lerp(v2, keep, k.spin > 0 ? 0 : .93) * (k.dr ? 1 - .020 * dt * 4 : 1); if (k.spin > 0) v2 *= Math.exp(-1.1 * dt); l2 = l3; } v = v2; lat = l2; fx = nx; fz = nz; }
      if (k.hookT > 0) { const q = this.karts[k.hook]; if (!q || q.prog - k.prog < 2.2 || q.fin) k.hookT = 0; else { v += 15 * dt; q.vx *= 1 - .22 * dt; q.vz *= 1 - .22 * dt; } }
      k.v = v; k.lat = lat; k.vx = v * fx - lat * fz; k.vz = v * fz + lat * fx; k.x += k.vx * dt; k.z += k.vz * dt;
      // 壁
      let lo = T.locate(k.x, k.z, k.hint, k.lo); const lim = T.wall - .95; if (Math.abs(lo.u) > lim) { const s = sgn(lo.u), nx = -lo.tz * s, nz = lo.tx * s, over = Math.abs(lo.u) - lim, vn = k.vx * nx + k.vz * nz; k.x -= nx * over; k.z -= nz * over; if (vn > 0) { k.vx -= nx * vn * 1.28; k.vz -= nz * vn * 1.28; const f = 1 - clamp(vn * .028, .004, .45); k.vx *= f; k.vz *= f; const along = Math.atan2(lo.tz, lo.tx), fw = Math.cos(k.yaw - along) > 0 ? along : along + Math.PI; k.yaw = wrapPi(k.yaw + wrapPi(fw - k.yaw) * clamp(vn * .05, .03, .5)); if (vn > 3.2) { if (vn > 6 || k.dr * s < 0) { k.dr = 0; k.drT = 0; k.drL = 0; } } if (vn > 1.2 || this.n % 5 === 0) this.emit('wall', k, { p: vn, s }); } lo = T.locate(k.x, k.z, lo.i, k.lo); }
      k.hint = lo.i; k.u = lo.u; const d = this.ds(lo.s, k.s); k.s = lo.s; k.prog += d;
      // 高さ
      const gy = this.ground(lo), gp = this.ground(lo, true); if (k.pg === null) { k.pg = gp; k.y = gy; } const slope = clamp((gp - k.pg) / dt, -9, 9); k.pg = gp; const yf = k.y + k.vy * dt; k.vy -= GR * dt; if (yf <= gy + .004) { if (k.air > .22) { this.emit('land', k, { air: k.air, vy: k.vy }); if (k.trick) this.give(k, .95, 2.4); } k.trick = 0; k.y = gy; k.vy = slope; k.air = 0; } else { k.y = yf; k.air += dt; }
      // 周回
      const lap = Math.floor(k.prog / T.len); if (lap > k.lap && !k.fin) { if (k.lap >= 0 && lap >= 1) { const t = this.time - k.lapAt; k.laps.push(t); k.lapAt = this.time; } k.lap = lap; if (lap >= this.laps) { k.fin = this.time - clamp((k.prog - lap * T.len) / Math.max(5, k.v), 0, dt); k.hold = null; this.goals.push(k); } else if (lap > 0) this.emit('lap', k, { lap: lap + 1, last: lap === this.laps - 1 }); }
      // 仕掛け
      if (k.air < .25) for (const p of this.F.pads) { const q = this.ds(k.s, p.s); if (Math.abs(q) < p.len / 2 + .7 && Math.abs(k.u - p.u) < p.w / 2 + .4 && k.v > 3) { if (k.boost < .8) this.emit('pad', k); this.give(k, 1.05, k.boost < .8 ? 3.5 : 0); } }
      if (this.items) { if (!k.fin && !k.item && !k.roul) for (const c of this.F.cases) if (c.t <= 0 && Math.abs(c.u - k.u) < 1.25 && Math.abs(this.ds(k.s, c.s)) < 1.5) { c.t = 3.2; k.roul = k.cpu ? 1.6 : 1.25; this.emit('pick', k, { c }); break; } if (k.roul > 0) { k.roul -= dt; if (k.roul <= 0) { k.roul = 0; k.item = this.draw(k); k.itemN = ITEMS[k.item].n || 1; this.emit('item', k, { id: k.item }); } } if (I.it && k.item) this.use(k); for (const o of this.oils) if ((o.arm <= 0 || o.own !== k.i) && k.air < .1 && (o.x - k.x) ** 2 + (o.z - k.z) ** 2 < 2.0) { if (this.hit(k, 'oil', o.own)) o.t = Math.min(o.t, .3); } }
      // 逆走・立ち往生
      const dir = k.vx * lo.tx + k.vz * lo.tz; k.wrong = dir < -3 ? k.wrong + dt : 0; if ((Math.abs(k.v) < 1.2 && th > .5) || (k.cpu && k.wrong > 1.5)) { k.stuckT += dt; if (k.stuckT > (k.cpu ? 1.6 : 3.2)) this.reset(k); } else k.stuckT = Math.max(0, k.stuckT - dt * 2);
    }
    reset(k) { const p = this.T.at(k.s, clamp(this.T.line[k.hint], -2, 2)); k.x = p.x; k.z = p.z; k.y = p.y; k.pg = null; k.vy = 0; k.yaw = Math.atan2(p.tz, p.tx); k.vx = p.tx * 6; k.vz = p.tz * 6; k.v = 6; k.lat = 0; k.stuckT = 0; k.inv = 1.5; k.dr = 0; k.wrong = 0; this.emit('reset', k); }
    contacts() {
      const A = this.karts; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, R = 1.82; if (d2 > R * R || Math.abs(a.y - b.y) > 1.2 || d2 < 1e-6) continue; const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, ma = a.mass * (a.over > 0 ? 4 : a.guard > 0 ? 1.8 : 1), mb = b.mass * (b.over > 0 ? 4 : b.guard > 0 ? 1.8 : 1), p = R - d, m = ma + mb; a.x -= nx * p * mb / m; a.z -= nz * p * mb / m; b.x += nx * p * ma / m; b.z += nz * p * ma / m; const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (vn < 0) { const J = -1.45 * vn / (1 / ma + 1 / mb); a.vx -= nx * J / ma; a.vz -= nz * J / ma; b.vx += nx * J / mb; b.vz += nz * J / mb; if (-vn > 1.2 && !(a.bump > 0 && b.bump > 0)) { a.bump = b.bump = .3; this.emit('bump', a, { o: b, p: -vn }); } } if (a.over > 0 && b.over <= 0) this.hit(b, 'over', a.i); else if (b.over > 0 && a.over <= 0) this.hit(a, 'over', b.i); }
      // 前の車の後ろに付くと風よけになる
      for (const k of A) { let on = false; if (k.v > 17) for (const q of A) { if (q === k) continue; const dx = q.x - k.x, dz = q.z - k.z, f = dx * Math.cos(k.yaw) + dz * Math.sin(k.yaw), l = Math.abs(-dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw)); if (f > 2.2 && f < 13 && l < 1.15 && q.v > 14) { on = true; break; } } if (on && k.boost <= 0) { k.slip += DT; if (k.slip > 1.35) { k.slip = 0; this.give(k, .9, 2); this.emit('slip', k); } } else k.slip = Math.max(0, k.slip - DT * 2.5); }
    }
    things(dt) {
      for (const c of this.F.cases) if (c.t > 0) c.t -= dt; for (const o of this.oils) { o.t -= dt; o.arm -= dt; } this.oils = this.oils.filter(o => o.t > 0);
      for (const p of this.pulses) { p.r += dt * 34; for (const k of this.karts) if (k.i !== p.own && !p.done[k.i] && Math.hypot(k.x - p.x, k.z - p.z) < p.r) { p.done[k.i] = 1; if (k.guard > 0) { k.guard = 0; this.emit('block', k); } else if (k.over <= 0 && !k.fin) { k.stun = 1.7; k.boost = 0; k.dr = 0; k.drT = 0; k.drL = 0; this.emit('stun', k, { by: p.own }); } } } this.pulses = this.pulses.filter(p => p.r < 17);
      for (const k of this.karts) if (k.smoke > 0) for (const q of this.karts) if (q !== k) { const d = this.ds(k.s, q.s); if (d > 1 && d < 20) q.inSmoke = .2; }
      for (const d of this.drones) { d.t -= dt; d.spin += dt * 60; const tg = this.karts[d.tg], lo = this.T.locate(d.x, d.z, d.hint); d.hint = lo.i; d.s = lo.s; d.u = lo.u; let ax, az, gap = 1e9; if (tg && !tg.fin) { gap = this.ds(tg.s, d.s); if (gap < -8) d.t = 0; } if (tg && gap < 20) { ax = tg.x + tg.vx * .12 - d.x; az = tg.z + tg.vz * .12 - d.z; } else { const p = this.T.at(d.s + 13, clamp(d.u * .6, -3, 3)); ax = p.x - d.x; az = p.z - d.z; } const l = Math.hypot(ax, az) || 1, sp = 43 * this.cls.top, q = 1 - Math.exp(-dt * 7); d.vx += (ax / l * sp - d.vx) * q; d.vz += (az / l * sp - d.vz) * q; d.x += d.vx * dt; d.z += d.vz * dt; d.yaw = Math.atan2(d.vz, d.vx); const gy = lo.y + this.T.surf(lo.u, lo.bank); d.y += (gy + (gap < 14 ? .75 : 1.5) - d.y) * Math.min(1, dt * 6); if (tg) { tg.warn = Math.max(tg.warn, gap < 90 && gap > -4 ? 1 - clamp(gap / 90, 0, .95) : 0); if (tg.smoke > 0 && gap < 16) { d.t = 0; this.emit('lost', tg, { d }); } else if (Math.hypot(tg.x - d.x, tg.z - d.z) < 1.35) { d.t = 0; this.emit('boom', tg, { x: d.x, y: d.y, z: d.z }); this.hit(tg, 'drone', d.own); } } else if (d.t < 7) d.t = 0; if (d.t <= 0 && !(tg && tg.spin > 1)) this.emit('dud', null, { x: d.x, y: d.y, z: d.z }); } this.drones = this.drones.filter(d => d.t > 0);
    }
    rank() { const a = [...this.karts].sort((p, q) => p.fin && q.fin ? p.fin - q.fin || p.place - q.place : p.fin ? -1 : q.fin ? 1 : q.prog - p.prog); a.forEach((k, i) => { if (k.rank !== i + 1) { if (this.t > 1 && !k.cpu && !k.fin) this.emit('rank', k, { from: k.rank, to: i + 1 }); k.rank = i + 1; } }); this.order = a; }
    // まだ走っている車の着順とおよその時間を決める
    settle() { let last = 0; for (const k of this.order) { if (!k.fin) { const left = this.laps * this.T.len - k.prog; k.fin = Math.max(last + .05, this.time + left / Math.max(20, k.top * .86)); k.est = true; } last = Math.max(last, k.fin); } this.rank(); return this.order; }
  }
  K.Race = Race; K.DT = DT;
})();
