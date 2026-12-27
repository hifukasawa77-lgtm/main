/* 幕末風雲記 — 名のある隊・軍艦・申し入れ・忠誠と襲撃のルール。rules.js の後に読む（DOM には触らない） */
(function (root) {
  'use strict';
  const B = root.BAKU, R = B.rules, C = R.CMD, { clamp, F, SITE, LINK } = R, int = Math.round, no = (reason) => ({ ok: false, reason }), yes = { ok: true };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), built = (S, id) => R.mine(S).some((s) => S.build[s.id].includes(id)), ports = (S) => R.mine(S).filter((s) => s.sea);

  /* ---- 名のある隊 ---- */
  R.corpsLv = (e) => { let l = 1; B.CORPS_LV.forEach((v, i) => { if (e >= v) l = i + 1; }); return l; };
  R.corpsList = (S) => B.CORPS.map((c) => ({ c, own: has(S.corps, c.id), why: has(S.corps, c.id) ? '編成ずみ' : c.home && !c.home.includes(S.faction) ? c.home.map((f) => F[f].name).join('・') + 'だけ' : S.year < c.year ? `${c.year}年から` : Object.keys(S.corps).length >= B.CORPS_MAX ? `抱えられるのは${B.CORPS_MAX}隊まで` : '' })).filter((x) => x.own || !x.c.home || x.c.home.includes(S.faction));
  R.corpsOf = (S, f) => (f === S.faction ? S.field.map((id) => ({ id, lv: R.corpsLv(S.corps[id] || 0) })) : B.CORPS.filter((c) => c.home && c.home[0] === f && c.year <= S.year).slice(0, 2).map((c) => ({ id: c.id, lv: S.year - c.year >= 1 ? 3 : 2 })));
  R.deploy = (S, id) => { if (!has(S.corps, id)) return; S.field = S.field.includes(id) ? S.field.filter((x) => x !== id) : [...S.field, id].slice(-B.CORPS_FIELD); };
  C.corps = { id: 'corps', group: '軍事', name: '隊の編成', en: 'Raise a corps', icon: '隊', ap: 1, args: 'corps', desc: '奇兵隊や新選組など、固有の強みを持つ隊を組む', cost: (S, a) => (a && B.corpsById[a.id] ? B.corpsById[a.id].cost : 0),
    check: (S, a) => { const l = R.corpsList(S); if (!a) return l.some((x) => !x.why) ? yes : no('いま組める隊がない'); const x = l.find((y) => y.c.id === a.id); return !x ? no('その隊は組めない') : x.why ? no(x.why) : yes; }, run: (S, a) => { S.corps[a.id] = 0; if (S.field.length < B.CORPS_FIELD) S.field.push(a.id); return { prestige: 1 }; }, logf: (S, a) => `${B.corpsById[a.id].name}を編成した。`, art: 'drill' };

  /* ---- 軍艦 ---- */
  R.fleetOf = (S, f) => (f === S.faction ? S.fleet.filter((x) => x.hp >= 25) : (B.FLEETS[f] || []).filter(([n, k, y]) => y <= S.year && !S.sunk.includes(n) && !S.fleet.some((x) => x.name === n)).map(([name, k]) => ({ k, name, hp: 100 })));
  R.shipYard = (S) => B.SHIPS.map((s) => { const need = s.modern - ((s.home && s.home[S.faction]) || 0), cost = int(s.cost * (built(S, 'zosen') ? 0.82 : 1)), had = s.one && (S.fleet.some((x) => x.k === s.id) || S.sunk.includes(s.name) || Object.keys(B.FLEETS).some((f) => f !== S.faction && R.alive(S, f) && R.fleetOf(S, f).some((x) => x.k === s.id) && (S.rel[f] || 0) < 60)); return { s, need, cost, why: had ? '手に入らない' : S.year < s.year ? `${s.year}年から` : S.modern < need ? `近代化 ${need} が必要` : !ports(S).length ? '港のある拠点が要る' : S.fleet.length >= B.FLEET_MAX ? `${B.FLEET_MAX}隻まで` : '' }; });
  const shipName = (S, s) => { const own = (B.FLEETS[S.faction] || []).find(([n, k, y]) => k === s.id && y <= S.year && !S.sunk.includes(n) && !S.fleet.some((x) => x.name === n)); return s.one ? s.name : own ? own[0] : B.SHIP_NAMES.find((n) => !S.fleet.some((x) => x.name === n) && !S.sunk.includes(n)) || '無名丸'; };
  C.ship = { id: 'ship', group: '軍事', name: '軍艦購入', en: 'Buy a warship', icon: '艦', ap: 1, args: 'ship', desc: '艦隊をつくる。海に面した遠くの拠点へも攻め込め、海戦を指揮できる', cost: (S, a) => { const x = a && R.shipYard(S).find((y) => y.s.id === a.k); return x ? x.cost : 0; },
    check: (S, a) => { const l = R.shipYard(S); if (!a) return !ports(S).length ? no('港のある拠点が要る') : l.some((x) => !x.why) ? yes : no('いま買える軍艦がない'); const x = l.find((y) => y.s.id === a.k); return !x ? no('その船はない') : x.why ? no(x.why) : yes; }, run: (S, a) => { a.name = shipName(S, B.shipById[a.k]); S.fleet.push({ k: a.k, name: a.name, hp: 100 }); return { foreignDependency: 3, prestige: 2 }; }, logf: (S, a) => `${a.name}（${B.shipById[a.k].name}）が港に入った。`, art: 'british-arms' };
  R.seaCap = (S) => R.fleetOf(S, S.faction).reduce((n, x) => n + B.shipById[x.k].carry, 0) + (built(S, 'zosen') ? 2500 : 0);
  const baseTargets = R.targets;
  /* 地続き・短い海路に加え、艦隊か造船所があれば海に面したどの拠点へも（運べる兵には限りがある） */
  R.targets = (S) => { const o = baseTargets(S), cap = R.seaCap(S); if (cap) ports(S).forEach((s) => B.SITES.forEach((x) => { if (x.sea && S.control[x.id] !== S.faction && !o.some((t) => t.from === s.id && t.to === x.id)) o.push({ from: s.id, to: x.id, sea: true }); })); o.forEach((t) => { t.far = t.sea && !LINK[t.from].some((n) => n.id === t.to); }); return o; };
  const navy = (S, f) => Object.assign(R.force(S, f, 0), { ships: R.fleetOf(S, f).slice(0, 5) });
  const weather = (S) => { const r = R.rnd(S); return r < 0.2 ? 'rain' : r > 0.9 ? 'fog' : 'clear'; };
  const navalSpec = (S, a, d, me, site) => ({ kind: 'naval', field: 'umi', site, title: `${SITE[site].name}沖の海戦`, atk: navy(S, a), def: navy(S, d), me, ally: null, weather: weather(S), night: false, spy: R.postPower(S, 'spy'), seed: int(R.rnd(S) * 1e9) });
  const baseInvade = R.invade;
  R.invade = (S, a) => {
    const t = R.targets(S).find((x) => x.from === a.from && x.to === a.to); if (t && t.far && a.n > R.seaCap(S)) return no(`船で運べるのは${R.seaCap(S).toLocaleString()}人まで`);
    const foe = S.control[a.to], r = baseInvade(S, a); if (!r.ok || !t.sea) return r; const E = R.fleetOf(S, foe);
    if (E.length && R.fleetOf(S, S.faction).length) r.naval = navalSpec(S, S.faction, foe, 'atk', a.to); else if (E.length) { const lost = int(a.n * 0.16); r.spec.atk.troops -= lost; r.harass = lost; R.log(S, `護衛の軍艦がなく、海の上で${F[foe].name}の艦隊に襲われ ${lost.toLocaleString()}人を失った。`, 'battle'); }
    return r;
  };
  /* 海から来る敵は、艦隊があれば上陸の前に沖で迎え撃てる */
  R.navalDefend = (S) => { const p = S.pending; if (!p) return null; const l = LINK[p.from].find((n) => n.id === p.to); if (!(l && l.sea) || !R.fleetOf(S, S.faction).length) return null; const q = navalSpec(S, p.f, S.faction, 'def', p.to); if (!q.atk.ships.length) q.atk.ships = [{ k: 'steamer', name: '輸送船', hp: 90 }, { k: 'steamer', name: '借り上げ船', hp: 70 }]; return q; };
  R.settleNaval = (S, q, r, land) => {
    const win = r.winner === q.me, mineSide = q.me, foe = q[q.me === 'atk' ? 'def' : 'atk'], out = { win, lines: [] }, left = Object.fromEntries((r.ships ? r.ships[mineSide] : []).map((x) => [x.name, x.hp]));
    S.fleet = S.fleet.filter((x) => { if (!has(left, x.name)) return true; x.hp = int(clamp(left[x.name])); if (x.hp > 0) return true; out.lines.push(`${x.name}が沈んだ`); S.sunk.push(x.name); return false; });
    (r.ships ? r.ships[q.me === 'atk' ? 'def' : 'atk'] : []).forEach((x) => { if (x.hp <= 0) { out.lines.push(`敵の${x.name}を沈めた`); if ((B.FLEETS[foe.f] || []).some((y) => y[0] === x.name)) S.sunk.push(x.name); } }); S.sunk = [...new Set(S.sunk)].slice(0, 60);
    const fx = win ? { prestige: 5 } : { prestige: -3 }, b4 = S.prestige; R.apply(S, fx); out.fx = R.fxText(S, { prestige: int((S.prestige - b4) * 10) / 10 }); if (win) S.won++;
    if (q.me === 'atk' && !win && land) { const n = int(land.atk.troops * 0.88); S.garrison[land.from] += n; out.lines.push('船団は引き返した'); } if (q.me === 'atk' && win && land) { land.atk.cannon = Math.min(3, land.atk.cannon + 1); out.lines.push('海を制し、艦砲が上陸を助ける'); }
    if (q.me === 'def' && win && S.pending) { const p = S.pending; S.garrison[p.from] = (S.garrison[p.from] || 0) + int(p.n * 0.7); S.truce[p.f] = S.turn + 5; S.pending = null; out.lines.push('敵の船団は上陸できずに去った'); }
    R.log(S, `${q.title}に${win ? '勝利した' : '敗れた'}。${out.lines.join('。')}。`, 'battle'); return out;
  };

  /* ---- 忠誠 ---- */
  R.loyal = (S, id) => (has(S.loyal, id) ? S.loyal[id] : 60);
  const home = (S, id) => B.HOME[R.person(id).faction] === S.faction;
  R.loyalDrift = (S, id) => { const p = R.person(id), gap = Math.abs(B.heart(p) - S.hanron); return 0.85 - gap / 27 + (Object.values(S.post).includes(id) ? 0.45 : 0) + (home(S, id) ? 0.5 : 0); };
  R.hurt = (S, id) => Math.max(0, (S.hurt[id] || 0) - S.turn);
  C.reward = { id: 'reward', group: '内政', name: '労い', en: 'Reward a retainer', icon: '労', ap: 0, args: 'person', desc: '禄や刀を与え、忠誠を高める（行動力は使わない・月に一度）', cost: () => 40, check: (S, a) => (S.feted === S.turn ? no('労うのは月に一度まで') : !S.roster.length ? no('召し抱えた人物がいない') : a && !S.roster.includes(a.id) ? no('その人物はいない') : yes), run: (S, a) => { S.feted = S.turn; S.loyal[a.id] = clamp(R.loyal(S, a.id) + 16); return {}; }, logf: (S, a) => `${R.person(a.id).name}に刀を与えた（忠誠 ${int(S.loyal[a.id])}）。`, art: 'retain' };
  const baseAssign = R.assign; R.assign = (S, post, id) => { if (id && R.hurt(S, id)) return; baseAssign(S, post, id); };
  R.guardOk = (S) => S.year >= 1862 && S.year <= 1868;
  const leave = (S, id) => { S.roster = S.roster.filter((x) => x !== id); Object.keys(S.post).forEach((k) => { if (S.post[k] === id) delete S.post[k]; }); S.gone.push(id); delete S.loyal[id]; delete S.hurt[id]; };

  /* ---- 申し入れ ---- */
  R.bargain = (S) => { const x = R.armory(S).filter((y) => !y.why && y.k !== 'gatling' && y.w.power > (y.k === 'weapon' ? B.WEAPONS[S.weapon].power : B.CANNONS[S.cannon].power)).sort((a, b) => b.w.power - a.w.power)[0]; return x && Object.assign(x, { price: int(x.cost * 0.62) }); };
  R.exile = (S, f) => { const l = R.pool(S).filter((p) => B.HOME[p.faction] === f && !B.LORDS.includes(p.id)); return l.length ? l[S.turn % l.length].id : null; };
  R.offer = (S) => { const o = S.offer && B.offerById[S.offer.id], f = S.offer && F[S.offer.f]; if (!o || !f || !R.alive(S, f.id) || !o.when(S, f.id, R)) { S.offer = null; return null; } const need = o.yes.deal ? R.bargain(S).price : o.yes.need || 0; return { o, f, text: o.text(f.name, S, R, f.id), need, can: S.gold >= need }; };
  const makeOffer = (S) => { const bag = []; R.others(S).forEach((f) => B.OFFERS.forEach((o) => { if (o.only && o.only !== f.id) return; if (S.flags['o_' + o.id] > S.turn) return; if (o.when(S, f.id, R)) bag.push({ id: o.id, f: f.id, w: o.w * (o.only ? 5 : 1) * (LINK_OF(S, f.id) ? 2.2 : 1) }); })); let t = R.rnd(S) * bag.reduce((n, x) => n + x.w, 0); const g = bag.find((x) => (t -= x.w) <= 0); return g ? { id: g.id, f: g.f } : null; };
  const LINK_OF = (S, f) => R.sitesOf(S, f).some((x) => LINK[x.id].some((n) => S.control[n.id] === S.faction));
  R.answer = (S, ok) => {
    const x = R.offer(S); if (!x) return null; const a = ok && x.can ? x.o.yes : x.o.no, f = x.f.id, was = { ...S }; let text = a.log; const troops = R.troopsOf(S, S.faction);
    if (a.deal) { const y = R.bargain(S); S.gold -= y.price; S[y.k] = y.i; text = `${y.w.name}が全軍に行き渡った。`; }
    if (a.take) { const id = R.exile(S, f); S.roster.push(id); S.loyal[id] = 74; S.exp[id] = 0; text = `${R.person(id).name}を匿い、召し抱えた。`; }
    R.apply(S, a.fx); R.addRel(S, f, a.rel); if (a.pact) S.pact[f] = Math.max(S.pact[f], a.pact); if (a.flag) S.flags[a.flag + f] = true; if (a.debt) S.debts.push({ f, n: a.debt, due: S.turn + 6 });
    const d = {}; ['gold', 'modern', 'prestige', 'people', 'hanron', 'foreignDependency', 'drill', 'auth', 'moment'].forEach((k) => { const v = int((S[k] - was[k]) * 10) / 10; if (v) d[k] = v; }); const n = R.troopsOf(S, S.faction) - troops; if (n) d.troops = n; if (a.rel) d.rel = { [f]: a.rel };
    S.flags['o_' + x.o.id] = S.turn + 7; S.offer = null; R.log(S, `${x.f.name}：${text}`, 'event'); return { log: text, fx: R.fxText(S, d) };
  };

  /* ---- rules.js から呼ばれる差し込み口 ---- */
  R.plus = {
    start: (S) => { Object.assign(S, { corps: {}, field: [], fleet: [], sunk: [], loyal: {}, hurt: {}, guard: false, offer: null, debts: [], feted: 0 }); S.fleet = (B.FLEETS[S.faction] || []).filter((x) => x[2] <= S.year).slice(0, 3).map(([name, k]) => ({ k, name, hp: 100 })); },
    staff: (S) => S.roster.forEach((id) => { S.loyal[id] = home(S, id) ? 78 : 62; }),
    cost: (S) => S.fleet.reduce((n, x) => n + B.shipById[x.k].up, 0) + Object.keys(S.corps).length * 6 + (S.guard && S.post.kyoto ? 12 : 0),
    month: (S, rep) => {
      const line = (t, k) => { rep.lines.push(t); R.log(S, t + '。', k || ''); }; rep.news = [];
      S.fleet.forEach((x) => { x.hp = Math.min(100, x.hp + (built(S, 'zosen') ? 16 : 5)); });
      S.debts = S.debts.filter((d) => { if (d.due > S.turn) return true; if (R.alive(S, d.f) && R.rnd(S) < 0.86) { S.gold += d.n; line(`${F[d.f].name}が ${d.n}両を返してきた`, 'good'); } else line(`${F[d.f].name}に貸した金は、戻らなかった`, 'battle'); return false; });
      S.roster.slice().forEach((id) => {
        if (!has(S.loyal, id)) S.loyal[id] = home(S, id) ? 78 : 62; S.loyal[id] = clamp(int((S.loyal[id] + clamp(R.loyalDrift(S, id), -1.7, 0.8)) * 10) / 10); if (S.hurt[id] && S.hurt[id] <= S.turn) { delete S.hurt[id]; line(`${R.person(id).name}の傷が癒えた`, 'good'); }
        if (S.loyal[id] < 22 && !B.LORDS.includes(id) && R.rnd(S) < 0.13) { leave(S, id); line(`${R.person(id).name}が志を異にし、脱藩した`, 'battle'); rep.news.push({ k: 'leave', id }); }
      });
      const id = S.post.kyoto;
      if (id && R.guardOk(S) && R.rnd(S) < 0.032 * (S.guard ? 0.4 : 1) * (has(S.corps, 'shinsengumi') ? 0.6 : 1)) {
        const r = R.rnd(S) + R.stat(S, id, 2) / 320 + (S.guard ? 0.38 : 0), n = R.person(id).name;
        if (r > 0.82) { S.prestige = clamp(S.prestige + 1); line(`京の夜道で${n}が襲われたが、斬り抜けた`, 'good'); rep.news.push({ k: 'safe', id }); } else if (r > 0.42 || B.LORDS.includes(id)) { delete S.post.kyoto; S.hurt[id] = S.turn + 4; line(`京で${n}が襲われ、深手を負った`, 'battle'); rep.news.push({ k: 'hurt', id }); } else { leave(S, id); line(`京で${n}が凶刃に倒れた`, 'battle'); rep.news.push({ k: 'dead', id }); }
      }
      if (!S.pending && !S.offer && S.turn > 2 && R.rnd(S) < 0.38) S.offer = makeOffer(S); else if (S.offer) S.offer = null;
    },
    fought: (S, win) => S.field.forEach((id) => { const l = R.corpsLv(S.corps[id]); S.corps[id] += win ? 3 : 1; if (R.corpsLv(S.corps[id]) > l) R.log(S, `${B.corpsById[id].name}が歴戦を重ね、Lv${R.corpsLv(S.corps[id])} になった。`, 'good'); }),
    parse: (S, x, num) => {
      const O = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), A = (v) => (Array.isArray(v) ? v : []); const old = x.v !== 2;
      if (old) { S.roster.forEach((id) => { if (!has(S.loyal, id)) S.loyal[id] = 70; }); return; }
      S.corps = {}; Object.entries(O(x.corps)).forEach(([k, v]) => { if (has(B.corpsById, k) && Object.keys(S.corps).length < B.CORPS_MAX) S.corps[k] = int(num(v, 0, 999, 0)); }); S.field = [...new Set(A(x.field).filter((k) => typeof k === 'string' && has(S.corps, k)))].slice(0, B.CORPS_FIELD);
      const NAME = new Set([...B.SHIP_NAMES, '無名丸', ...B.SHIPS.map((s) => s.name), ...Object.values(B.FLEETS).flat().map((y) => y[0])]);
      S.fleet = A(x.fleet).filter((s) => s && has(B.shipById, s.k) && NAME.has(s.name)).slice(0, B.FLEET_MAX).map((s) => ({ k: s.k, name: s.name, hp: int(num(s.hp, 1, 100, 100)) })); S.sunk = A(x.sunk).filter((n) => NAME.has(n)).slice(0, 60);
      S.loyal = {}; S.roster.forEach((id) => { S.loyal[id] = num(O(x.loyal)[id], 0, 100, 60); }); S.hurt = {}; S.roster.forEach((id) => { const v = O(x.hurt)[id]; if (typeof v === 'number') S.hurt[id] = int(num(v, 0, 9999, 0)); });
      S.guard = x.guard === true; S.feted = int(num(x.feted, 0, 9999, 0)); S.debts = A(x.debts).filter((d) => d && has(F, d.f)).slice(0, 12).map((d) => ({ f: d.f, n: int(num(d.n, 0, 999, 150)), due: int(num(d.due, 0, 9999, S.turn + 1)) }));
      Object.entries(O(x.flags)).forEach(([k, v]) => { if (/^wed_[a-z]+$/.test(k) && v === true && has(F, k.slice(4))) S.flags[k] = true; else if (/^o_[a-z]+$/.test(k) && has(B.offerById, k.slice(2))) S.flags[k] = int(num(v, 0, 9999, 0)); });
      const o = O(x.offer); S.offer = has(B.offerById, o.id) && has(F, o.f) && o.f !== S.faction ? { id: o.id, f: o.f } : null;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
