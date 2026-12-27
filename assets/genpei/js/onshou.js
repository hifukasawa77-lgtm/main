/* 源平争乱記 — 恩賞と所領
 *   勝ち戦のあと、陣に加わった武士団の手柄を裁く。所領・金・感状・見送り
 *   所領: 収入の3割は武士団のもの。代わりに兵を養い、守りを固める。武士団が背けば、土地ごと失う
 * 規則は state だけを書き換え、画面は Court（評定の場）が持つ */
(function (root) {
  'use strict';
  const W = 1440, H = 810, F = '"Hiragino Mincho ProN", "Yu Mincho", serif', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const WORTH = { kokufu: 16, machi: 12, tachi: 12, minato: 11, shoen: 11, kisaku: 9, mura: 8, toride: 7, sekisho: 7, tera: 5, jinja: 5 };
  const R = { maxFiefs: 3, land: 24, home: 14, near: 5, expect: [8, 26], expectMul: 0.7, envy: -6, seizeHome: -18, letter: 6, letterDrop: 2, recall: -25, recallRep: -4, decay: 0.6, decayMax: 1.5, guard: [5, 25], lost: -12, fairRep: 3 };
  const KINDS = [['land', '所領', 'Land'], ['gold', '金', 'Gold'], ['letter', '感状', 'Letter'], ['none', '見送り', 'Pass']];

  function make(D) {
    const { DATA, RULE, log, rep, owned } = D, O = { R, KINDS };
    O.migrate = (st) => { for (const b of Object.values(st.bands)) { if (!Array.isArray(b.fiefs)) b.fiefs = b.shinon ? [b.shinon] : []; if (typeof b.letters !== 'number') b.letters = 0; } return st; };
    O.holder = (st, kid) => Object.values(st.bands).find((b) => (b.fiefs || []).includes(kid)) || null;
    O.set = (st, fid) => { const s = new Set(); for (const b of Object.values(st.bands)) if (b.faction === fid && b.fiefs) for (const k of b.fiefs) s.add(k); return s; };
    O.worth = (k) => (WORTH[k.type] || 7) + clamp(Math.log2(k.scale / 100 + 1) * 2, 0, 6);
    O.sites = (st, fid, first) => { const s = O.set(st, fid); return owned(st, fid).filter((k) => !s.has(k.id)).sort((a, b) => (b.id === first) - (a.id === first) || O.worth(b) - O.worth(a)); };

    /* ---------- 所領 ---------- */
    O.give = (st, fid, bandId, kid) => {
      const b = st.bands[bandId], k = st.kyoten[kid];
      if (!b || b.faction !== fid) return { ok: false, why: '麾下の武士団ではない' };
      if (!k || k.owner !== fid) return { ok: false, why: '自勢力の拠点ではない' };
      if (O.holder(st, kid)) return { ok: false, why: 'その所領は他の団へ与えている' };
      if (b.fiefs.length >= R.maxFiefs) return { ok: false, why: `所領は${R.maxFiefs}か所まで` };
      b.fiefs.push(kid); b.shinon = b.fiefs[0]; b.debt = 0; if (b.home === kid) b.ando = true;
      const rival = O.homeOf(st, fid, kid, bandId); if (rival) { rival.hoko = clamp(rival.hoko + R.seizeHome, 0, 100); log(st, `${rival.nameJP}、本領を${b.nameJP}へ渡され、深く恨む`); }
      return { ok: true };
    };
    /* その土地を本領とする、別の麾下の団 */
    O.homeOf = (st, fid, kid, except) => Object.values(st.bands).find((b) => b.home === kid && b.faction === fid && b.id !== except) || null;
    O.recall = (st, fid, bandId) => {
      const b = st.bands[bandId]; if (!b || b.faction !== fid) return { ok: false, why: '麾下の武士団ではない' }; if (!b.fiefs.length) return { ok: false, why: '所領を与えていない' };
      const kid = b.fiefs.pop(); b.shinon = b.fiefs[0] || null; b.hoko = clamp(b.hoko + R.recall, 0, 100); rep(st, fid, R.recallRep); log(st, `${b.nameJP}から${DATA.kyotenById[kid].jp}を召し上げた`); return { ok: true, kid };
    };
    /* 武士団が主を離れる。与えた土地は、そのまま持っていかれる */
    O.leave = (st, b, was, to) => {
      const gone = (b.fiefs || []).filter((kid) => st.kyoten[kid] && st.kyoten[kid].owner === was); for (const kid of gone) st.kyoten[kid].owner = to || null;
      if (gone.length && (was === st.faction || to === st.faction)) log(st, `${b.nameJP}は所領の${gone.map((k) => DATA.kyotenById[k].jp).join('・')}ごと去った`);
      b.fiefs = to ? gone : []; b.shinon = b.fiefs[0] || null; return gone;
    };
    /* 月ごと: 所領の兵が増え、奪われた所領は恨みになる */
    O.tick = (st) => {
      for (const b of Object.values(st.bands)) {
        if (!b.fiefs || !b.fiefs.length) continue; const lost = b.fiefs.filter((k) => st.kyoten[k].owner !== b.faction);
        if (lost.length) { b.fiefs = b.fiefs.filter((k) => !lost.includes(k)); b.shinon = b.fiefs[0] || null; b.hoko = clamp(b.hoko + R.lost * lost.length, 0, 100); if (b.faction === st.faction) log(st, `${b.nameJP}、所領の${lost.map((k) => DATA.kyotenById[k].jp).join('・')}を失い、代わりの地を望む`); }
        for (const k of b.fiefs) { const s = st.kyoten[k], cap = Math.max(b.troops, 150); if (s.garrison < cap) s.garrison = Math.min(cap, s.garrison + clamp(Math.round(b.troops * 0.04), ...R.guard)); }
      }
    };
    O.decay = (b) => -Math.min(R.decayMax, (b.fiefs || []).length * R.decay);

    /* ---------- 手柄と裁き ---------- */
    /* 出陣する隊に、攻め口に近い武士団を割り当てる */
    O.enlist = (st, fid, units, from) => {
      const near = Object.values(st.bands).filter((b) => b.faction === fid).map((b) => { const h = DATA.kyotenById[b.home]; return [b, h && from ? Math.hypot(h.mx - from.mx, h.my - from.my) : 9]; }).sort((x, y) => x[1] - y[1]);
      units.filter((u) => u.side === 'atk').forEach((u, i) => { u.band = near[i] ? near[i][0].id : null; });
    };
    O.claims = (st, b) => {
      const out = b.units.filter((u) => u.side === 'atk' && u.band && st.bands[u.band] && st.bands[u.band].faction === b.spec.fid).map((u) => {
        const f = u.feat || { near: 0, far: 0, kills: 0, duel: 0 }, dealt = f.near + f.far, say = []; if (f.duel) say.push(`一騎打ち${f.duel}勝`); if (f.first) say.push('一番槍'); if (f.kills) say.push(`${f.kills}隊を崩す`); if (dealt) say.push(`討ち取り${dealt}`); if (u.troops <= 0) say.push('陣崩れ'); if (!say.length) say.push('後詰め');
        return { band: u.band, gen: u.gen0 || null, merit: Math.round(5 + dealt / 10 + f.duel * 45 + (f.first ? 25 : 0) + f.kills * 25 + (u.troops <= 0 ? 10 : 0)), say };
      }).sort((x, y) => y.merit - x.merit);
      const top = out.length ? out[0].merit : 1; out.forEach((c, i) => { c.m = c.merit / top; c.rank = i; c.gold = Math.round((40 + 120 * c.m) / 10) * 10; c.wish = c.m > 0.66 ? '所領を望む' : c.m > 0.33 ? '金か所領を望む' : 'ひとことの賞を待つ'; }); return out;
    };
    /* 賞の重み */
    O.value = (st, c, ch) => {
      const b = st.bands[c.band]; if (!ch || ch.kind === 'none') return 0; if (ch.kind === 'gold') return 8 + 14 * c.m; if (ch.kind === 'letter') return Math.max(0, R.letter - R.letterDrop * b.letters);
      const k = DATA.kyotenById[ch.site]; if (!k) return 0; const h = DATA.kyotenById[b.home]; return R.land + O.worth(k) * 0.75 + (b.home === k.id ? R.home : h && h.province === k.province ? R.near : 0);
    };
    /* 裁きの見込み。奉公の増減を、画面と実際で同じ式から出す */
    O.judge = (st, claims, choices) => {
      const V = claims.map((c, i) => O.value(st, c, choices[i])), envy = claims.map((c, i) => claims.some((o, j) => o.m < c.m - 0.02 && V[j] > V[i] + 1));
      return claims.map((c, i) => ({ v: V[i], envy: envy[i], d: Math.round(V[i] - (R.expect[0] + R.expect[1] * c.m) * R.expectMul + (envy[i] ? R.envy : 0)) }));
    };
    O.cost = (claims, choices) => claims.reduce((s, c, i) => s + (choices[i] && choices[i].kind === 'gold' ? c.gold : 0), 0);
    O.auto = (st, fid, claims, first) => {
      const free = O.sites(st, fid, first).filter((k) => !O.homeOf(st, fid, k.id, null)); let gold = st.factions[fid].gold;
      return claims.map((c, i) => { const b = st.bands[c.band]; if (i === 0 && free.length > 1 && b.fiefs.length < R.maxFiefs) return { kind: 'land', site: free[0].id }; if (gold >= c.gold) { gold -= c.gold; return { kind: 'gold' }; } gold = 0; return { kind: 'letter' }; });   // 手柄の順を飛び越して払わない
    };
    O.apply = (st, fid, claims, choices) => {
      const f = st.factions[fid], J = O.judge(st, claims, choices); if (O.cost(claims, choices) > f.gold) return { ok: false, why: '金が足りない' };
      const sites = choices.filter((c) => c && c.kind === 'land').map((c) => c.site); if (new Set(sites).size !== sites.length) return { ok: false, why: '同じ土地を二つの団へは与えられない' };
      for (let i = 0; i < claims.length; i++) if (choices[i] && choices[i].kind === 'land') { const b = st.bands[claims[i].band]; if (!st.kyoten[choices[i].site] || st.kyoten[choices[i].site].owner !== fid || O.holder(st, choices[i].site) || b.fiefs.length >= R.maxFiefs) return { ok: false, why: 'その土地は与えられない' }; }
      claims.forEach((c, i) => {
        const b = st.bands[c.band], ch = choices[i] || { kind: 'none' }; b.hoko = clamp(b.hoko + J[i].d, 0, 100);
        if (ch.kind === 'land') { O.give(st, fid, c.band, ch.site); log(st, `${b.nameJP}に、手柄の賞として${DATA.kyotenById[ch.site].jp}を与えた`); if (D.achieve) D.achieve('reward_granted', {}); }
        else if (ch.kind === 'gold') { f.gold -= c.gold; b.debt *= 0.3; } else if (ch.kind === 'letter') { b.letters++; b.debt *= 0.9; }
      });
      const fair = claims.length > 1 && J.every((j) => j.d >= 0); if (fair) rep(st, fid, R.fairRep, '恩賞の沙汰は公平なりと、武士たちが語り合う'); else { const sore = claims.filter((c, i) => J[i].d <= -8).map((c) => st.bands[c.band].nameJP); if (sore.length) log(st, `${sore.join('・')}、恩賞に不満を抱く`); }
      return { ok: true, fair, J };
    };

    /* ---------- 評定の場 ---------- */
    /* o: {st, claims, first(いま取った土地), title, back()}  grant=新恩（人事から、ひとつの団へ土地だけを与える） */
    class Court extends D.Scene {
      constructor(o) { super(); Object.assign(this, o); this.fid = this.st.faction; this.focus = 0; this.top = 0; this.choices = this.claims.map(() => ({ kind: this.grant ? 'land' : 'none', site: null })); this.msg = ''; this.list = O.sites(this.st, this.fid, this.first); this.t = 0; }
      enter() { this.bd = D.backdrop(); if (this.grant) this.choices[0].site = this.nextSite(0, 0); D.kit.sfx('ui_open'); D.kit.live(this.grant ? `${this.st.bands[this.claims[0].band].nameJP}に与える所領を選ぶ` : `恩賞の沙汰。${this.claims.length}の武士団が手柄を申し立てる`); }
      gold() { return this.st.factions[this.fid].gold - O.cost(this.claims, this.choices); }
      taken(i) { return new Set(this.choices.filter((c, j) => j !== i && c.kind === 'land').map((c) => c.site)); }
      nextSite(i, d) { const t = this.taken(i), L = this.list.filter((k) => !t.has(k.id)); if (!L.length) return null; const at = L.findIndex((k) => k.id === this.choices[i].site); return L[at < 0 ? 0 : (at + d + L.length) % L.length].id; }
      can(i, kind) { const c = this.claims[i]; if (kind === 'land') return this.st.bands[c.band].fiefs.length < R.maxFiefs && !!this.nextSite(i, 0); if (kind === 'gold') return this.choices[i].kind === 'gold' || this.gold() >= c.gold; return true; }
      choose(i, kind, site) { this.focus = i; if (!this.can(i, kind)) { this.msg = kind === 'gold' ? '金が足りない' : '与えられる土地がない'; return false; } const ch = this.choices[i]; if (kind === 'land') ch.site = site || (ch.kind === 'land' && ch.site) || this.nextSite(i, 0); ch.kind = kind; this.msg = ''; if (kind === 'land') this.reveal(ch.site); D.kit.sfx('ui_click'); return true; }
      reveal(id) { const n = this.list.findIndex((k) => k.id === id); if (n < this.top || n >= this.top + 18) this.top = clamp(n - 8, 0, Math.max(0, this.list.length - 18)); }
      preview() { if (!this.grant) return O.judge(this.st, this.claims, this.choices); const b = this.st.bands[this.claims[0].band]; return [{ d: O.grantGain(b, this.choices[0].site), envy: false }]; }
      finish() {
        if (this.grant) { const r = D.grant(this.st, this.fid, this.claims[0].band, this.choices[0].site); if (!r.ok) { this.msg = r.why; return; } }
        else { const r = O.apply(this.st, this.fid, this.claims, this.choices); if (!r.ok) { this.msg = r.why; return; } }
        D.kit.sfx('taiko', { vol: 0.7 }); this.back();
      }
      buttons() {
        const B = [], f = `600 14px ${F}`; this.claims.forEach((c, i) => { if (this.grant) return; const y = 116 + i * 122; KINDS.forEach(([k, jp, en], j) => B.push({ id: 'kind', i, k, x: 420 + j * 100, y: y + 70, w: 94, h: 36, jp: k === 'gold' ? `金${c.gold} / ${en}` : `${jp} / ${en}`, font: f, disabled: !this.can(i, k), on: this.choices[i].kind === k })); });
        B.push({ id: 'go', x: W - 330, y: 738, w: 290, h: 50, jp: this.grant ? 'この地を与える' : '沙汰を下す', en: this.grant ? 'Grant' : 'Give Judgment', font: `600 18px ${F}`, disabled: this.grant && !this.choices[0].site });
        B.push({ id: this.grant ? 'cancel' : 'auto', x: W - 500, y: 738, w: 160, h: 50, jp: this.grant ? '戻る' : 'おまかせ', en: this.grant ? 'Back' : 'Suggest', font: `600 16px ${F}` });
        if (this.list.length > 18) B.push({ id: 'up', x: W - 130, y: 680, w: 44, h: 34, jp: '▲', font: '15px sans-serif' }, { id: 'dn', x: W - 82, y: 680, w: 44, h: 34, jp: '▼', font: '15px sans-serif' }); return B;
      }
      act(b) {
        if (b.disabled) { if (b.id === 'kind') this.choose(b.i, b.k); return; }
        if (b.id === 'kind') this.choose(b.i, b.k); else if (b.id === 'go') this.finish(); else if (b.id === 'cancel') this.back(); else if (b.id === 'auto') { this.choices = O.auto(this.st, this.fid, this.claims, this.first).map((c) => ({ site: null, ...c })); this.msg = '手柄の順に、近臣が案を立てた'; D.kit.sfx('ui_click'); }
        else this.top = clamp(this.top + (b.id === 'up' ? -12 : 12), 0, Math.max(0, this.list.length - 18));
      }
      update(dt, g) {
        this.t += dt; this.bd.update(dt); if (this.t < 0.2) return; const I = g.input, p = I.pointer, n = this.claims.length;
        if (I.justPressed('ArrowDown')) this.focus = (this.focus + 1) % n; if (I.justPressed('ArrowUp')) this.focus = (this.focus + n - 1) % n;
        if (!this.grant) KINDS.forEach(([k], j) => { if (I.justPressed('Digit' + (j + 1))) this.choose(this.focus, k); });
        const d = I.justPressed('ArrowRight') ? 1 : I.justPressed('ArrowLeft') ? -1 : 0; if (d && this.list.length) this.choose(this.focus, 'land', this.choices[this.focus].kind === 'land' ? this.nextSite(this.focus, d) : null);
        if (I.justPressed('Enter')) { this.finish(); return; } if (this.grant && I.justPressed('Escape')) { this.back(); return; }
        if (!p.justPressed) return; for (const b of this.buttons()) if (D.kit.hit(b, p)) { this.act(b); return; }
        for (let i = 0; i < 18; i++) { const k = this.list[i + this.top]; if (k && D.kit.hit({ x: 860, y: 142 + i * 30, w: 540, h: 28 }, p)) { if (this.taken(this.focus).has(k.id)) { this.msg = 'その土地は、ほかの団に決めてある'; return; } this.choose(this.focus, 'land', k.id); return; } }
        this.claims.forEach((c, i) => { if (D.kit.hit({ x: 40, y: 116 + i * 122, w: 800, h: 114 }, p)) this.focus = i; });
      }
      draw(ctx, g) {
        const K = D.kit, st = this.st, J = this.preview(), p = g.input.pointer, T = (s, x, y, z, c, o) => K.txt(ctx, s, x, y, { font: `${z} ${F}`, color: c, ...o }); this.bd.draw(ctx);
        T(this.title, 40, 24, '600 32px', '#ffe7ae'); K.txt(ctx, this.grant ? 'Grant of New Land' : 'Award of Merit', 44, 68, { font: '15px "Segoe UI", sans-serif', color: '#b9a478' }); T(this.grant ? '右の一覧から土地を選ぶ' : '団を選び、賞を決める。手柄に見合わぬ裁きは恨みを生む', 180, 65, '15px', '#d9c9a4'); T(`金 ${this.gold()}`, W - 40, 36, '600 22px', '#ffd977', { align: 'right' });
        this.claims.forEach((c, i) => {
          const y = 116 + i * 122, b = st.bands[c.band], gen = c.gen && D.GEN[c.gen], ch = this.choices[i], h = Math.round(b.hoko), to = clamp(h + J[i].d, 0, 100), on = i === this.focus;
          K.frame(ctx, 40, y, 800, 114, on ? { fill: 'rgba(58,42,22,.95)', stroke: '#ffd977' } : { fill: 'rgba(12,14,19,.92)' }); if (gen) K.portrait(ctx, gen, 98, y + 57, 44); else K.kamon(ctx, this.fid, 98, y + 57, 30);
          T(b.nameJP, 158, y + 12, '600 21px', '#fff3d3'); T(gen ? `率いたのは ${gen.jp}` : '', 158, y + 42, '15px', '#c8b78c'); if (!this.grant) { T(`手柄 ${c.merit}`, 158, y + 64, '600 15px', '#ffd977'); T(c.say.slice(0, 3).join('・'), 158, y + 87, '15px', '#d9c9a4'); T(c.wish, 420, y + 16, '15px', '#cfe6ff'); }
          else T(`いまの所領　${b.fiefs.map((k) => DATA.kyotenById[k].jp).join('・') || 'なし'}`, 158, y + 74, '16px', '#d9c9a4');
          T(`奉公 ${h} → ${to}`, 822, y + 14, '600 17px', J[i].d >= 0 ? '#8fe3c4' : '#ff9d8a', { align: 'right' }); if (J[i].envy) T('手柄の劣る者が厚く賞されたと不満', 822, y + 42, '15px', '#ff9d8a', { align: 'right' }); if (ch.kind === 'land' && ch.site) T(`賜う地　${DATA.kyotenById[ch.site].jp}`, 420, y + 42, '600 16px', '#ffe7ae');
        });
        K.frame(ctx, 850, 100, 560, 620); T('与えられる土地 / Available Land', 866, 110, '600 15px', '#ffe7ae'); T('◀ ▶ でも選べる', 1396, 112, '15px', '#b9a478', { align: 'right' }); const mine = this.choices[this.focus], tk = this.taken(this.focus), fb = st.bands[this.claims[this.focus].band];
        for (let i = 0; i < 18; i++) {
          const k = this.list[i + this.top]; if (!k) break; const y = 142 + i * 30, on = mine.kind === 'land' && mine.site === k.id, used = tk.has(k.id), hov = K.hit({ x: 860, y, w: 540, h: 28 }, p), own = fb.home === k.id, near = DATA.kyotenById[fb.home].province === k.province, riv = O.homeOf(st, this.fid, k.id, fb.id), pr = DATA.provById[k.province];
          if (on || hov) { ctx.fillStyle = on ? 'rgba(216,178,106,.34)' : 'rgba(255,240,208,.09)'; ctx.fillRect(860, y, 540, 28); } const c = used ? '#77705f' : '#f0e6d0'; T(k.jp, 872, y + 6, '600 16px', c); T(`${pr ? pr.nameJP : ''}・${D.TYPE[k.type].jp}`, 1040, y + 7, '15px', used ? '#77705f' : '#c8b78c'); T(`兵${st.kyoten[k.id].garrison}`, 1230, y + 7, '15px', used ? '#77705f' : '#c8b78c', { align: 'right' });
          const [s, col] = used ? ['決定済み', '#77705f'] : own ? ['本領', '#8fe3c4'] : riv ? ['他団の本領', '#ff9d8a'] : k.id === this.first ? ['いま取った地', '#ffd977'] : near ? ['本領と同じ国', '#8fe3c4'] : ['', '']; if (s) T(s, 1390, y + 7, '15px', col, { align: 'right' });
        }
        if (!this.list.length) T('与えられる土地がない', 872, 150, '16px', '#c8b78c'); else T(`${this.top + 1}〜${Math.min(this.list.length, this.top + 18)} / ${this.list.length}`, 866, 692, '15px', '#b9a478');
        T(this.msg || `所領の収入は${Math.round(RULE.hoko.shinonShare * 100)}%を団が取り、兵を養って守る。`, 44, 742, '15px', this.msg ? '#ffd0a0' : '#d9c9a4'); if (!this.msg) T('団が背けば、土地ごと失う。', 44, 766, '15px', '#d9c9a4');
        for (const b of this.buttons()) { K.button(ctx, b, K.hit(b, p) && !b.disabled); if (b.on) { ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 2; ctx.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2); } }
      }
    }
    O.grantGain = (b, kid) => (b.fiefs.length ? 20 : RULE.hoko.shinonGain) + (kid && b.home === kid ? R.home : 0);
    O.Court = Court; return O;
  }
  root.GENPEI_ONSHOU = { make };
})(typeof window === 'undefined' ? globalThis : window);
