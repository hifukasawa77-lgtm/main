/* 源平争乱記 — 一騎打ち
 *   名乗り → 一の段 矢合わせ（狙いを止める） → 二の段 太刀打ち（相手の構えを読む） → 三の段 組討ち（押し合い） → 決着（討つ・生け捕る・見逃す）
 *   勝ち負けの計算は Duel が持ち、盤面への効き目は genpei.html の Battle.settleDuel が決める。乱数は合戦の乱数（b.rng）だけを使う
 *   手: 斬り込みは誘いに勝ち、誘いは受け流しに勝ち、受け流しは斬り込みに勝つ。奥義は気合が満ちたときだけ */
(function (root) {
  'use strict';
  const W = 1440, H = 810, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), M = '"Hiragino Mincho ProN", "Yu Mincho", serif', REDUCED = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const MOVES = {
    kiri: { jp: '斬り込み', en: 'Strike', beats: 'sasoi', tip: '誘いを断つ', color: '#ff9d6b', tell: ['切っ先が、わずかに上がった', '足が、前へ出ようとしている'] },
    nagashi: { jp: '受け流し', en: 'Parry', beats: 'kiri', tip: '斬り込みを返す', color: '#8fd6e8', tell: ['太刀を立てて、動かない', '息を殺し、待っている'] },
    sasoi: { jp: '誘い', en: 'Feint', beats: 'nagashi', tip: '受け流しを崩す', color: '#c9b1ff', tell: ['肩に、力が入っていない', '目が、よそを見ている'] },
    ougi: { jp: '奥義', en: 'Secret Art', beats: null, tip: '気合が満ちれば放てる', color: '#ffd977', tell: [] },
  };
  const KEYS = ['kiri', 'nagashi', 'sasoi', 'ougi'];
  const FATE = { kill: { jp: '討ち取る', en: 'Take the head', tip: '敵の陣が大きく揺らぐ。その将は二度と現れない' }, capture: { jp: '生け捕る', en: 'Capture', tip: '身代の金を得る。将は半年のあいだ戦に出られない' }, spare: { jp: '見逃す', en: 'Let him go', tip: '評判が上がり、味方の意気も上がる。将は手負いで退く' } };
  class Duel {
    /* o: {me, foe, stat(side,key), rng, kit, canKill, onEnd({win:'me'|'foe', fate, score})}  me/foe は武将 */
    constructor(o) {
      Object.assign(this, o); this.hp = { me: 100, foe: 100 }; this.ki = { me: 20, foe: 20 }; this.phase = 'call'; this.sub = 0; this.t = 0; this.round = 1; this.shots = []; this.log = []; this.fx = new root.GENPEI_GFX.Fx(); this.lunge = { me: 0, foe: 0 }; this.hurt = { me: 0, foe: 0 }; this.shake = 0; this.flash = 0; this.btn = []; this.push = 0; this.pushes = 0; this.last = []; this.say = ''; this.tell = null; this.focus = -1; this.over = false; const wz = this.waza || {}; this.kind = { me: wz.me ? wz.me.kind : '', foe: wz.foe ? wz.foe.kind : '' }; for (const k of ['me', 'foe']) if (this.kind[k] === 'saihai') this.ki[k] = k === 'me' ? 60 : 45; this.speak('me');
    }
    /* 奥義の名。得意技を会得した将は、その技を放つ */
    art(side) { const w = this.waza && this.waza[side]; return w ? `「${w.jp}」` : ''; }
    rnd() { return this.rng(); }
    sfx(n, o) { if (this.kit.sfx) this.kit.sfx(n, o); }
    speak(side) { const g = this[side]; this.voiceLen = 0; this.hold = 3.4; if (this.kit.voice) Promise.resolve(this.kit.voice(g.id)).then((d) => { if (this.phase === 'call' && this.sub === (side === 'me' ? 0 : 1)) this.hold = Math.max(this.hold, this.t + d + 0.5); }); this.sfx('taiko_one', { vol: 0.8 }); }
    line(s) { this.say = s; this.log.unshift(s); if (this.kit.live) this.kit.live(s); }
    go(phase) { this.phase = phase; this.t = 0; this.sub = 0; this.focus = -1; this.wait = 0;
      if (phase === 'bow') { this.line('一の段　矢合わせ。狙いが重なる瞬間に放て'); this.arrow = 0; this.nock(); }
      if (phase === 'sword') { this.line('二の段　太刀打ち。相手の構えを読め'); this.sfx('sword_draw', { vol: 0.9 }); this.round = 1; this.read(); }
      if (phase === 'grapple') { this.line('三の段　組討ち。力の合う一瞬に押し込め'); this.sfx('grapple', { vol: 1 }); this.push = clamp((this.hp.me - this.hp.foe) / 2 + (this.stat('me', 'tachi') - this.stat('foe', 'tachi')) / 5, -36, 36) + ({ shio: 7, mamori: 4, kobu: 4, saihai: 6 }[this.kind.me] || 0) - (this.kind.foe === 'shio' ? 9 : 0); this.pushes = 0; this.speed = 1.5; }
      if (phase === 'end') { this.win = this.push === 0 ? (this.hp.me >= this.hp.foe ? 'me' : 'foe') : this.push > 0 ? 'me' : 'foe'; if (this.hp.me <= 0) this.win = 'foe'; else if (this.hp.foe <= 0) this.win = 'me'; this.line(this.win === 'me' ? `${this.me.jp}、${this.foe.jp}を組み伏せた` : `${this.foe.jp}の刃が、${this.me.jp}に届いた`); this.sfx('fall', { vol: 1 }); this.sfx(this.win === 'me' ? 'yell' : 'heart', { vol: 0.8, wait: 0.5 }); this.lunge[this.win] = 1; this.hurt[this.win === 'me' ? 'foe' : 'me'] = 1; }
    }
    /* 狙いの針。騎射が高いほど、当たりの幅が広く、針が遅い */
    nock() { this.aimAt = 0.32 + this.rnd() * 0.42; this.t = 0; this.loosed = false; this.sfx('draw', { vol: 0.8 }); }
    needle() { const k = this.phase === 'bow' ? 1.25 - this.stat('me', 'kisha') / 260 : this.speed; return 0.5 - 0.5 * Math.cos(this.t * k * Math.PI); }
    width() { return this.phase === 'bow' ? (0.05 + this.stat('me', 'kisha') / 900) * (this.kind.me === 'ya' ? 1.4 : 1) : 0.06 + this.stat('me', 'tachi') / 1100; }
    loose() {
      if (this.loosed) return; this.loosed = true; this.wait = 1.5; const off = Math.abs(this.needle() - this.aimAt), w = this.width(), mine = off < w * 0.35 ? 2 : off < w ? 1 : 0, p = 0.16 + this.stat('foe', 'kisha') / 220 + (this.kind.foe === 'ya' ? 0.12 : 0), r = this.rnd(), his = r < p * 0.3 ? 2 : r < p ? 1 : 0;
      this.sfx('bowstring', { vol: 1 }); this.shots.push([mine, his]);
      for (const [n, to, k] of [[mine, 'foe', 1], [his, 'me', -1]]) { const x0 = k > 0 ? 430 : 1010, x1 = k > 0 ? 1130 : 310; this.fx.add('arrow', { x0, y0: 380, x1: n ? x1 : x1 + k * 260, y1: n ? 360 + (k > 0 ? 0 : 20) : 250, h: 40, d: 0.4, wait: k > 0 ? 0 : 0.16 }); const d = n === 2 ? 20 : n ? 12 : 0; this.sfx(n ? 'arrow_hit' : 'arrow_pass', { vol: 0.9, wait: k > 0 ? 0.36 : 0.52, pan: k * 0.4 }); if (d) { this.later(k > 0 ? 0.4 : 0.56, () => this.strike(to, d, n === 2 ? '急所' : '')); } else this.later(k > 0 ? 0.4 : 0.56, () => this.fx.num({ x: x1, y: 330 }, 'はずれ', '#c9d3dd')); }
      this.ki.me = clamp(this.ki.me + (mine ? 15 : 5), 0, 100); this.ki.foe = clamp(this.ki.foe + (his ? 15 : 5), 0, 100); this.line(mine === 2 ? 'みごと、急所を射抜いた' : mine ? '矢が鎧を貫いた' : '矢は、風を切っただけだった');
    }
    later(t, f) { (this.todo || (this.todo = [])).push({ t, f }); }
    strike(to, d, tag) { this.hp[to] = clamp(this.hp[to] - d, 0, 100); this.hurt[to] = 1; if (!REDUCED.matches) this.shake = Math.min(1, d / 24); const x = to === 'foe' ? 1130 : 310; this.fx.num({ x, y: 350 }, (tag ? tag + ' ' : '') + Math.round(d), to === 'foe' ? '#ffe2a0' : '#ffb3a0'); }
    /* 相手の次の手と、その気配。知略が高いほど読みが当たる */
    read() {
      const f = this.foe, r = this.rnd(), w = { kiri: 1 + f.tachi / 90, nagashi: 1 + f.kakaku / 110, sasoi: 0.7 + f.chiryaku / 80 }, a = this.last; if (a.length > 1 && a[0] === a[1] && a[0] !== 'ougi') w[Object.keys(MOVES).find((k) => MOVES[k].beats === a[0])] += 2.4; // 同じ手を続けると読まれる
      let s = r * (w.kiri + w.nagashi + w.sasoi), mv = 'sasoi'; for (const k of ['kiri', 'nagashi', 'sasoi']) { s -= w[k]; if (s <= 0) { mv = k; break; } }
      if (this.kind.me === 'saihai') this.ki.me = clamp(this.ki.me + 14, 0, 100); if (this.ki.foe >= 100 && this.rnd() < 0.7) mv = 'ougi'; this.next = mv; this.acc = clamp(0.70 + (this.stat('me', 'chiryaku') - this.stat('foe', 'chiryaku')) / 220 + (this.kind.me === 'hakari' ? 0.12 : 0) - (this.kind.foe === 'hakari' ? 0.10 : 0), 0.45, 0.92);
      const seen = mv === 'ougi' ? 'ougi' : this.rnd() < this.acc ? mv : ['kiri', 'nagashi', 'sasoi'].filter((k) => k !== mv)[this.rnd() < 0.5 ? 0 : 1]; this.tell = seen === 'ougi' ? '気迫が満ちている。大技が来る' : MOVES[seen].tell[this.rnd() < 0.5 ? 0 : 1]; this.seen = seen; this.wait = 0;
    }
    dmg(from, to, k) { return clamp((17 + (this.stat(from, 'tachi') - this.stat(to, 'tachi')) * 0.11 + this.rnd() * 6) * k * (this.kind[from] === 'nagi' ? 1.1 : 1) * (this.kind[from] === 'kake' && k >= 1.25 ? 1.2 : 1) * (this.kind[to] === 'mamori' ? (to === 'me' ? 0.78 : 0.9) : 1), 4, 44); }
    pick(k) {
      if (this.phase !== 'sword' || this.wait > 0 || !MOVES[k] || (k === 'ougi' && this.ki.me < 100)) return false;
      const e = this.next, me = MOVES[k], fo = MOVES[e]; this.last.unshift(k); this.wait = 1.7; let s = ''; this.shown = [k, e];
      const hit = (to, d, tag, w) => this.later(w, () => { this.strike(to, d, tag); this.sfx('cut', { vol: 1 }); this.fx.slash({ x: to === 'foe' ? 1130 : 310, y: 370 }, me.color, 0); }), go = (x, w) => this.later(w, () => { this.lunge[x] = 1; this.sfx('swing', { vol: 0.9 }); });
      if (k === 'ougi' || e === 'ougi') { this.flash = 1; this.sfx('ougi', { vol: 1 }); const by = k === 'ougi' && this.art('me') ? 'me' : e === 'ougi' && this.art('foe') ? 'foe' : ''; if (by) this.call = { s: this.waza[by].jp, by, t: 0 }; }
      if (k === 'ougi' && e === 'ougi') { go('me', 0.4); go('foe', 0.4); hit('foe', this.dmg('me', 'foe', 1.5), '', 0.62); hit('me', this.dmg('foe', 'me', 1.5), '', 0.7); s = '奥義と奥義が、真っ向からぶつかった'; }
      else if (k === 'ougi') { go('me', 0.4); hit('foe', this.dmg('me', 'foe', e === 'nagashi' ? 1.25 : 2), '奥義', 0.62); s = e === 'nagashi' ? `奥義${this.art('me')}を受けた。だが、受けきれない` : `奥義${this.art('me')}、一閃`; }
      else if (e === 'ougi') { go('foe', 0.4); hit('me', this.dmg('foe', 'me', k === 'nagashi' ? 0.7 : 1.9), '奥義', 0.62); s = k === 'nagashi' ? '大技を、かろうじて受け流した' : `${this.foe.jp}の大技${this.art('foe')}をまともに受けた`; }
      else if (me.beats === e) { go('me', 0.25); if (k === 'nagashi') { go('foe', 0.1); this.later(0.3, () => this.sfx('parry', { vol: 1 })); } hit('foe', this.dmg('me', 'foe', 1.15), '', 0.45); this.ki.me = clamp(this.ki.me + 32, 0, 100); this.ki.foe = clamp(this.ki.foe + 14, 0, 100); s = `${me.jp}が決まった。相手は${fo.jp}`; }
      else if (fo.beats === k) { go('foe', 0.25); if (e === 'nagashi') { go('me', 0.1); this.later(0.3, () => this.sfx('parry', { vol: 1 })); } hit('me', this.dmg('foe', 'me', 0.95), '', 0.45); this.ki.foe = clamp(this.ki.foe + 30, 0, 100); this.ki.me = clamp(this.ki.me + 18, 0, 100); s = `${fo.jp}を読み違えた`; }
      else if (k === 'kiri') { go('me', 0.15); go('foe', 0.15); this.later(0.36, () => { this.sfx('clash', { vol: 1 }); this.fx.spark({ x: W / 2, y: 370 }, 26); this.shake = REDUCED.matches ? 0 : 0.6; }); hit('foe', this.dmg('me', 'foe', 0.35), '', 0.5); hit('me', this.dmg('foe', 'me', 0.35), '', 0.56); this.ki.me = clamp(this.ki.me + 22, 0, 100); this.ki.foe = clamp(this.ki.foe + 22, 0, 100); s = '刃と刃が、火花を散らす'; }
      else { this.sfx('step', { vol: 0.8 }); this.ki.me = clamp(this.ki.me + 26, 0, 100); this.ki.foe = clamp(this.ki.foe + 26, 0, 100); s = '互いに動かず、気合だけが高まる'; }
      if (k === 'ougi') this.ki.me = 0; if (e === 'ougi') this.ki.foe = 0; this.line(s); return true;
    }
    shove() {
      if (this.phase !== 'grapple' || this.wait > 0) return; const off = Math.abs(this.needle() - 0.5), w = this.width(), g = off < w * 0.4 ? 30 : off < w ? 20 : off < w * 2.2 ? 6 : -4, foe = 1 + this.stat('foe', 'tachi') / 9 + this.rnd() * 6 - (100 - this.hp.foe) * 0.06; this.push = clamp(this.push + g - foe, -100, 100); this.pushes++; this.wait = 0.75; this.speed += 0.2; this.sfx(g > 10 ? 'grapple' : 'step', { vol: 1 }); if (!REDUCED.matches) this.shake = g > 10 ? 0.7 : 0.3; this.lunge.me = g > 10 ? 1 : 0.3; this.line(g >= 30 ? '渾身の力で押し込んだ' : g > 10 ? '押し込んだ' : g > 0 ? '力が合わない' : '足が流れた');
    }
    choose(f) { if (this.phase !== 'end' || this.over || !this.fates().includes(f)) return; this.over = true; if (this.kit.hush) this.kit.hush(); this.sfx(f === 'kill' ? 'cut' : f === 'capture' ? 'grapple' : 'bell', { vol: 0.9 }); this.onEnd({ win: this.win, fate: f, hp: this.hp }); }
    fates() { return this.win === 'me' ? (this.canKill ? ['kill', 'capture', 'spare'] : ['spare']) : ['lost']; }
    /* 任せる。結果の計算は呼び手（これまでの一騎討ちの式）に渡す */
    auto() { if (this.over || this.phase === 'end') return; this.over = true; if (this.kit.hush) this.kit.hush(); this.onEnd({ auto: true }); }
    act(id) { if (id === 'auto') this.auto(); else if (id === 'next') this.advance(); else if (id === 'loose') this.loose(); else if (id === 'shove') this.shove(); else if (id.startsWith('f:')) this.choose(id.slice(2)); else this.pick(id); }
    advance() { if (this.phase !== 'call') return; if (this.sub === 0) { this.sub = 1; this.t = 0; this.speak('foe'); } else { if (this.kit.hush) this.kit.hush(); this.go('bow'); } }
    update(dt, input) {
      if (this.over) return; this.t += dt; this.clock = (this.clock || 0) + dt; this.fx.update(dt); for (const k of ['me', 'foe']) { this.lunge[k] = Math.max(0, this.lunge[k] - dt * 2.6); this.hurt[k] = Math.max(0, this.hurt[k] - dt * 2.2); } this.shake = Math.max(0, this.shake - dt * 2.6); this.flash = Math.max(0, this.flash - dt * 1.6); if (this.call && (this.call.t += dt) > 1.5) this.call = null;
      if (this.todo) { const go = []; this.todo = this.todo.filter((e) => { e.t -= dt; if (e.t <= 0) { go.push(e.f); return false; } return true; }); go.forEach((f) => f()); }
      if (this.phase === 'call' && this.t > this.hold) this.advance();
      if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { this.wait = 0; this.step(); } }
      const p = input.pointer, on = this.btn.filter((b) => !b.disabled); // キーボードだけでも最後まで遊べる
      if (input.justPressed('Escape')) return this.auto();
      for (let i = 0; i < 4; i++) if (input.justPressed('Digit' + (i + 1)) || input.justPressed('Numpad' + (i + 1))) { const b = this.btn.filter((x) => x.id !== 'auto')[i]; if (b && !b.disabled) return this.act(b.id); }
      if (input.justPressed('ArrowRight') || input.justPressed('ArrowDown')) this.focus = (this.focus + 1) % on.length; if (input.justPressed('ArrowLeft') || input.justPressed('ArrowUp')) this.focus = (this.focus + on.length - 1) % on.length;
      if (input.justPressed('Space') || input.justPressed('Enter')) { const b = on[this.focus] || (['call', 'bow', 'grapple'].includes(this.phase) ? on[0] : null); if (b) return this.act(b.id); }
      if (p.justPressed) { const b = on.find((x) => p.x >= x.x && p.x <= x.x + x.w && p.y >= x.y && p.y <= x.y + x.h); if (b) this.act(b.id); else if (this.phase === 'call') this.advance(); else if (this.phase === 'bow') this.loose(); else if (this.phase === 'grapple') this.shove(); }
    }
    /* 鼓舞の技を持つ将は、倒れかけたとき一度だけ持ち直す */
    /* 強みは、同じ型でも自分側を厚くしてある（読み勝つ手の側は、もともと伸びしろが小さいため） */
    revive() { for (const k of ['me', 'foe']) if (this.kind[k] === 'kobu' && this.hp[k] > 0 && this.hp[k] < 40 && !(this.risen || (this.risen = {}))[k]) { const up = k === 'me' ? 26 : 12; this.risen[k] = true; this.hp[k] += up; this.fx.num({ x: k === 'foe' ? 1130 : 310, y: 350 }, `＋${up}`, '#8fe3c4'); this.line(`${this[k].jp}、${this.art(k)}に奮い立つ`); this.sfx('yell', { vol: 0.7 }); } }
    step() {
      this.revive();
      if (this.phase === 'bow') { if (this.dead()) return this.finish(); this.arrow++; if (this.arrow < 2) this.nock(); else this.go('sword'); }
      else if (this.phase === 'sword') { if (this.dead()) return this.finish(); this.round++; this.shown = null; if (this.round > 5 || this.hp.me < 22 || this.hp.foe < 22) this.go('grapple'); else this.read(); }
      else if (this.phase === 'grapple') { if (Math.abs(this.push) >= 60 || this.pushes >= 4) this.finish(); else this.t = this.rnd(); }
    }
    dead() { return this.hp.me <= 0 || this.hp.foe <= 0; }
    finish() { if (this.push === 0 && !this.dead()) this.push = this.hp.me - this.hp.foe; this.go('end'); }

    /* ---------- 絵 ---------- */
    draw(ctx, input) {
      const G = root.GENPEI_GFX, K = this.kit, sx = (Math.sin(this.clock * 71) * this.shake * 11) || 0, sy = (Math.cos(this.clock * 57) * this.shake * 8) || 0; ctx.save(); ctx.fillStyle = '#07080c'; ctx.fillRect(0, 0, W, H);
      const bg = K.bg && K.bg(); if (bg) { const z = 1.12 + (REDUCED.matches ? 0 : 0.02 * Math.sin(this.clock * 0.5)), s = Math.max(W / bg.naturalWidth, H / bg.naturalHeight) * z, w = bg.naturalWidth * s, h = bg.naturalHeight * s; ctx.drawImage(bg, (W - w) / 2 + sx, (H - h) / 2 + sy, w, h); }
      let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(6,6,10,.80)'); g.addColorStop(0.3, 'rgba(6,6,10,.30)'); g.addColorStop(0.62, 'rgba(6,6,10,.45)'); g.addColorStop(1, 'rgba(6,6,10,.95)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      this.panel(ctx, 'foe', sx, sy); this.panel(ctx, 'me', sx, sy);
      if (this.phase === 'sword' || this.phase === 'end') this.blades(ctx, sx, sy);
      if (this.flash > 0) { ctx.fillStyle = `rgba(255,236,190,${0.4 * this.flash})`; ctx.fillRect(0, 0, W, H); if (!REDUCED.matches) { ctx.save(); ctx.translate(W / 2, 380); ctx.strokeStyle = `rgba(255,248,226,${this.flash * 0.6})`; for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; ctx.lineWidth = 1 + (i * 7 % 5); ctx.beginPath(); ctx.moveTo(Math.cos(a) * 240, Math.sin(a) * 150); ctx.lineTo(Math.cos(a) * 1000, Math.sin(a) * 700); ctx.stroke(); } ctx.restore(); } }
      this.fx.draw(ctx, M);
      if (this.call) { const c = this.call, a = Math.min(1, c.t * 7, (1.5 - c.t) * 4), y = 296, z = REDUCED.matches ? 1 : 1 + Math.max(0, 0.16 - c.t) * 2.4; ctx.save(); ctx.globalAlpha = Math.max(0, a); const q = ctx.createLinearGradient(180, 0, W - 180, 0); q.addColorStop(0, 'rgba(10,6,4,0)'); q.addColorStop(0.5, 'rgba(10,6,4,.86)'); q.addColorStop(1, 'rgba(10,6,4,0)'); ctx.fillStyle = q; ctx.fillRect(180, y - 58, W - 360, 116); ctx.translate(W / 2, y); ctx.scale(z, z); K.txt(ctx, c.s, 0, -32, { font: `700 60px ${M}`, color: c.by === 'me' ? '#ffe7ae' : '#ffb3a0', align: 'center' }); ctx.restore(); }
      for (const [k, x, a] of [['me', 40, 1], ['foe', W - 40, -1]]) this.bars(ctx, k, x, a);
      const T = { call: ['名乗り', 'Declaration'], bow: ['一の段　矢合わせ', 'Exchange of Arrows'], sword: ['二の段　太刀打ち', `Swordplay  ${Math.min(5, this.round)} / 5`], grapple: ['三の段　組討ち', 'Grapple'], end: ['決着', 'Decision'] }[this.phase];
      K.txt(ctx, T[0], W / 2, 26, { font: `600 30px ${M}`, color: '#f6e6be', align: 'center' }); K.txt(ctx, T[1], W / 2, 64, { font: '15px "Segoe UI", sans-serif', color: '#c8b78c', align: 'center' });
      this.btn = []; this['p_' + this.phase](ctx);
      if (this.phase !== 'end') this.btn.push({ id: 'auto', x: W - 216, y: H - 46, w: 196, h: 34, jp: 'おまかせ / Auto', font: `600 16px ${M}`, radius: 4 });
      const on = this.btn.filter((b) => !b.disabled), p = input.pointer; for (const b of this.btn) { if (!b.card) K.button(ctx, b, K.hit(b, p) && !b.disabled); if (b === on[this.focus]) { ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 3; ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8); } }
      ctx.restore();
    }
    panel(ctx, k, sx, sy) {
      const L = k === 'me', gen = this[k], im = this.kit.portrait(gen.id), lu = this.lunge[k], hu = this.hurt[k], col = this.kit.color(gen), sp = this.phase === 'call' ? ((L ? 0 : 1) === this.sub ? 1 : 0.42) : 1, inx = REDUCED.matches || this.phase !== 'call' ? 1 : Math.min(1, (this.clock || 0) * 2.4 + (L ? 0 : 0)), dir = L ? 1 : -1, x = (L ? 90 : W - 90 - 440) + dir * (lu * 120 - (1 - inx) * 520 - hu * 34) + sx, y = 128 + sy, w = 440, h = 440;
      ctx.save(); ctx.globalAlpha = sp; ctx.beginPath(); const s = 46; if (L) { ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - s, y + h); ctx.lineTo(x - s, y + h); } else { ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w + s, y + h); ctx.lineTo(x + s, y + h); } ctx.closePath();
      ctx.shadowColor = root.GENPEI_GFX.rgba(col, 0.9); ctx.shadowBlur = 26; ctx.fillStyle = '#120f0c'; ctx.fill(); ctx.shadowBlur = 0; ctx.save(); ctx.clip();
      if (im) { const z = 1.12 + lu * 0.1, d = Math.max(w + s, h) * z; ctx.drawImage(im, x + w / 2 - d / 2 - (L ? s / 2 : -s / 2), y + h / 2 - d / 2 + 8, d, d); } else this.kit.drawPortrait(ctx, gen, x + w / 2, y + h / 2, 170);
      const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0.5, 'rgba(8,6,4,0)'); g.addColorStop(1, 'rgba(8,6,4,.86)'); ctx.fillStyle = g; ctx.fillRect(x - s, y, w + s * 2, h); if (hu > 0) { ctx.fillStyle = `rgba(255,60,30,${hu * 0.4})`; ctx.fillRect(x - s, y, w + s * 2, h); } ctx.restore();
      ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,238,196,.7)'; ctx.stroke();
      const nx = L ? x + 34 : x + w - 34, ch = [...gen.jp]; ctx.font = `600 34px ${M}`; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,5,2,.88)'; ch.forEach((c, i) => { ctx.strokeText(c, nx, y + 48 + i * 40); }); ctx.fillStyle = '#fff3d3'; ch.forEach((c, i) => { ctx.fillText(c, nx, y + 48 + i * 40); }); ctx.restore();
    }
    bars(ctx, k, x, a) {
      const w = 480, g = this[k], K = this.kit, x0 = a > 0 ? x : x - w, sh = this.show || (this.show = { me: 100, foe: 100 }); sh[k] += (this.hp[k] - sh[k]) * 0.08; ctx.fillStyle = 'rgba(6,5,4,.8)'; ctx.fillRect(x0 - 3, 78, w + 6, 20); const f = (v, c) => { ctx.fillStyle = c; ctx.fillRect(a > 0 ? x0 + w * (1 - v / 100) : x0, 81, w * v / 100, 14); }; f(sh[k], '#d9553a'); const gr = ctx.createLinearGradient(0, 81, 0, 95); gr.addColorStop(0, '#fff0b8'); gr.addColorStop(0.5, '#e8b64e'); gr.addColorStop(1, '#a8701e'); f(this.hp[k], gr); ctx.strokeStyle = 'rgba(240,214,150,.7)'; ctx.lineWidth = 1; ctx.strokeRect(x0 - 3.5, 77.5, w + 7, 21);
      ctx.fillStyle = 'rgba(6,5,4,.8)'; ctx.fillRect(x0 + (a > 0 ? 200 : 0), 103, 280, 8); ctx.fillStyle = this.ki[k] >= 100 ? '#fff2b0' : '#7fc6e0'; const kw = 280 * this.ki[k] / 100; ctx.fillRect(a > 0 ? x0 + 480 - kw : x0, 104, kw, 6);
      const o = { font: `600 15px ${M}`, color: '#f0e2c0', align: a > 0 ? 'left' : 'right' }; K.txt(ctx, `気力 ${Math.ceil(this.hp[k])}　太刀 ${this.stat(k, 'tachi')}・騎射 ${this.stat(k, 'kisha')}・知略 ${this.stat(k, 'chiryaku')}`, x, 56, o); K.txt(ctx, this.ki[k] >= 100 ? '気合 満ちる' : '気合', a > 0 ? x : x, 102, { font: `15px ${M}`, color: this.ki[k] >= 100 ? '#fff2b0' : '#a9cfdc', align: o.align });
    }
    blade(ctx, x, y, ang, len, flip) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (flip) ctx.scale(1, -1); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10; const g = ctx.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, '#5b6873'); g.addColorStop(0.35, '#eef4f8'); g.addColorStop(0.55, '#aebac4'); g.addColorStop(1, '#fbfdff'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(len * 0.55, -26, len, -52); ctx.quadraticCurveTo(len * 0.62, -8, 0, 8); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(4, 5); ctx.quadraticCurveTo(len * 0.6, -11, len - 6, -48); ctx.stroke(); ctx.fillStyle = '#b8893c'; ctx.beginPath(); ctx.ellipse(-2, 0, 6, 17, 0, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#4a3110'; ctx.stroke(); ctx.fillStyle = '#1d1a24'; ctx.fillRect(-112, -8, 106, 16); ctx.fillStyle = '#c9b98e'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(-104 + i * 12, 0); ctx.lineTo(-98 + i * 12, -6); ctx.lineTo(-92 + i * 12, 0); ctx.lineTo(-98 + i * 12, 6); ctx.fill(); } ctx.fillStyle = '#b8893c'; ctx.fillRect(-116, -9, 6, 18); ctx.restore(); }
    blades(ctx, sx, sy) { const m = this.lunge.me, f = this.lunge.foe, i = REDUCED.matches ? 0 : Math.sin(this.clock * 1.6) * 0.02; this.blade(ctx, 506 + m * 150 + sx, 560 - m * 90 + sy, -0.62 + m * 0.75 + i, 300, false); ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); this.blade(ctx, 506 + f * 150 - sx, 560 - f * 90 + sy, -0.62 + f * 0.75 - i, 300, false); ctx.restore(); }
    tale(ctx, s, y, c) { const K = this.kit; ctx.fillStyle = 'rgba(8,6,4,.74)'; ctx.fillRect(W / 2 - 330, y - 8, 660, 42); K.txt(ctx, s, W / 2, y, { font: `19px ${M}`, color: c || '#f6ead0', align: 'center' }); }
    p_call(ctx) { const g = this.sub ? this.foe : this.me, N = root.GENPEI_NANORI, s = (N && N.lines[g.id]) || `我こそは${g.jp}。いざ、勝負。`, n = REDUCED.matches ? s.length : Math.min(s.length, Math.floor(this.t * 14)); ctx.fillStyle = 'rgba(8,6,4,.82)'; ctx.fillRect(170, 606, W - 340, 92); ctx.strokeStyle = 'rgba(216,178,106,.7)'; ctx.strokeRect(170.5, 606.5, W - 341, 91); this.kit.txt(ctx, s.slice(0, n), W / 2, 626, { font: `600 26px ${M}`, color: '#fff3d3', align: 'center' }); const wz = this.waza && this.waza[this.sub ? 'foe' : 'me']; if (wz) this.kit.txt(ctx, `得意技「${wz.jp}」　${wz.perk}`, W / 2, 668, { font: `600 17px ${M}`, color: '#ffd977', align: 'center' }); this.btn.push({ id: 'next', x: W / 2 - 150, y: 716, w: 300, h: 44, jp: this.sub ? '矢合わせへ / Begin' : '次へ / Next', font: `600 17px ${M}` }); if (this.tie) { ctx.fillStyle = 'rgba(70,16,10,.88)'; ctx.fillRect(W / 2 - 250, 566, 500, 34); this.kit.txt(ctx, this.tie, W / 2, 574, { font: `600 16px ${M}`, color: '#ffd0a0', align: 'center' }); } if (N) this.kit.txt(ctx, '声 / VOICE　' + N.credit, 20, H - 26, { font: `14px ${M}`, color: '#b9a981' }); }
    gauge(ctx, y, at, w) { const x0 = 330, L = 780, X = (v) => x0 + L * v; ctx.fillStyle = 'rgba(8,6,4,.86)'; ctx.fillRect(x0 - 10, y - 10, L + 20, 48); ctx.strokeStyle = '#b08f4f'; ctx.lineWidth = 1.4; ctx.strokeRect(x0 - 10, y - 10, L + 20, 48); const band = (r, c) => { const a = clamp(at - r, 0, 1), b = clamp(at + r, 0, 1); ctx.fillStyle = c; ctx.fillRect(X(a), y, X(b) - X(a), 28); }; if (this.phase === 'grapple') band(w * 2.2, 'rgba(120,96,56,.6)'); band(w, '#b8843a'); band(w * (this.phase === 'bow' ? 0.35 : 0.4), '#ffe9a8'); const n = X(this.loosed || this.wait > 0 ? this.stopAt : (this.stopAt = this.needle())); ctx.fillStyle = '#fff'; ctx.shadowColor = '#ffd977'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(n, y + 32); ctx.lineTo(n - 9, y + 46); ctx.lineTo(n + 9, y + 46); ctx.fill(); ctx.fillRect(n - 1.5, y - 8, 3, 44); ctx.shadowBlur = 0; }
    p_bow(ctx) { this.tale(ctx, this.say, 592); this.gauge(ctx, 652, this.aimAt, this.width()); this.kit.txt(ctx, `${Math.min(2, this.arrow + 1)} の矢 / Arrow ${Math.min(2, this.arrow + 1)} of 2　明るい所で放てば急所`, W / 2, 704, { font: `15px ${M}`, color: '#d9c9a4', align: 'center' }); this.btn.push({ id: 'loose', x: W / 2 - 170, y: 728, w: 340, h: 52, jp: '放て / Loose', font: `600 20px ${M}`, disabled: this.loosed }); }
    p_sword(ctx) {
      const K = this.kit; if (this.shown) { this.tale(ctx, this.say, 586, '#ffe9b8'); } else { this.tale(ctx, '気配 ── ' + this.tell, 586, '#cfe8f0'); K.txt(ctx, `読みの確かさ ${Math.round(this.acc * 100)}% / Read accuracy（知略の差）`, W / 2, 626, { font: `15px ${M}`, color: '#a9b8c2', align: 'center' }); }
      KEYS.forEach((k, i) => { const m = MOVES[k], w = 224, h = 112, x = W / 2 - (w * 4 + 48) / 2 + i * (w + 16), y = 650, dis = this.wait > 0 || (k === 'ougi' && this.ki.me < 100), on = this.shown && this.shown[0] === k; this.btn.push({ id: k, x, y, w, h, disabled: dis, card: true }); ctx.globalAlpha = dis && !on ? 0.5 : 1; const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, on ? '#5a4420' : '#2a2118'); g.addColorStop(1, '#120e0a'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.fillStyle = m.color; ctx.fillRect(x, y, 5, h); ctx.lineWidth = on ? 3 : 1.4; ctx.strokeStyle = on ? '#ffd977' : root.GENPEI_GFX.rgba(m.color, 0.75); ctx.strokeRect(x, y, w, h); K.txt(ctx, `${i + 1}`, x + w - 18, y + 8, { font: '600 15px "Segoe UI", sans-serif', color: '#b9a981', align: 'center' }); const own = k === 'ougi' && this.waza && this.waza.me; K.txt(ctx, own ? own.jp : m.jp, x + 22, y + 15, { font: `600 ${own ? Math.min(26, Math.floor(176 / own.jp.length)) : 26}px ${M}`, color: '#fff3d3' }); K.txt(ctx, own ? '奥義 / ' + m.en : m.en, x + 22, y + 50, { font: '15px "Segoe UI", sans-serif', color: m.color }); K.txt(ctx, m.tip, x + 22, y + 76, { font: `16px ${M}`, color: '#d9c9a4' }); ctx.globalAlpha = 1; });
    }
    p_grapple(ctx) { this.tale(ctx, this.say, 588); const x0 = 330, L = 780, c = x0 + L / 2 + L / 2 * this.push / 100; ctx.fillStyle = 'rgba(8,6,4,.86)'; ctx.fillRect(x0 - 10, 634, L + 20, 18); ctx.fillStyle = this.kit.color(this.me); ctx.fillRect(x0, 637, c - x0, 12); ctx.fillStyle = this.kit.color(this.foe); ctx.fillRect(c, 637, x0 + L - c, 12); ctx.fillStyle = '#fff'; ctx.fillRect(c - 2, 630, 4, 26); this.gauge(ctx, 678, 0.5, this.width()); this.btn.push({ id: 'shove', x: W / 2 - 170, y: 738, w: 340, h: 50, jp: '押し込め / Shove', font: `600 20px ${M}`, disabled: this.wait > 0 }); }
    p_end(ctx) {
      const K = this.kit, won = this.win === 'me'; this.tale(ctx, this.say, 586, won ? '#ffe9b8' : '#ffc2b0'); const F = this.fates(); if (won && !this.canKill) K.txt(ctx, `${this.foe.jp}は総大将。郎党が身を挺して守り、討ち取れない`, W / 2, 630, { font: `15px ${M}`, color: '#d9c9a4', align: 'center' });
      F.forEach((f, i) => { const w = 330, x = W / 2 - (w * F.length + 20 * (F.length - 1)) / 2 + i * (w + 20), d = FATE[f] || { jp: '退く / Withdraw', en: '', tip: '傷を負い、郎党に守られて陣へ戻る' }; this.btn.push({ id: 'f:' + f, x, y: 660, w, h: 60, jp: d.jp, en: d.en, font: `600 21px ${M}` }); K.txt(ctx, d.tip, x + w / 2, 730, { font: `15px ${M}`, color: '#d9c9a4', align: 'center' }); });
    }
  }
  root.GENPEI_DUEL = { Duel, MOVES, FATE };
})(window);
