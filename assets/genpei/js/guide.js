/* 源平争乱記 — 手引き（チュートリアル）と、いまのおすすめ
 *   手引き: 本物の盤面を操作しながら、出兵 → 一騎打ち → 恩賞 → 月送りまでを覚える。盤面は止めず、上に案内の札と光る枠を重ねるだけ
 *   次へ進む条件は「画面がそうなったか」だけで見る（どの釦・鍵で操作してもよい）。手引きのあいだは保存を上書きしない
 *   おすすめ: 盤面を見て、次にやるとよいことを一つ選ぶ（advice） */
(function (root) {
  'use strict';
  const doc = root.document, el = (t, c, s) => { const e = doc.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
  function make(D) {
    const { Rule, RULE, DATA, Battle, SAGA } = D, G = {}, TARGET = 'kokufu_suruga', HOME = 'kokufu_izu';
    let T = null, box = null, ring = null, timer = 0;

    /* ---------- おすすめ ---------- */
    G.advice = (st, src) => {
      const me = st.faction, f = st.factions[me], inc = Rule.income(st, me), soon = Rule.bandsOf(st, me).filter((b) => b.hoko < RULE.hoko.defectBelow + 10).sort((a, b) => a.hoko - b.hoko)[0];
      if (inc.net < 0 && f.food < -inc.net * 4) return { id: 'food', s: `兵糧があと${Math.max(0, Math.floor(f.food / -inc.net))}か月で尽きる。荘園や村を取って増やそう`, jp: '軍事を開く', panel: 'gunji' };
      if (soon) return { id: 'band', s: `${soon.nameJP}が離れそうだ。安堵か新恩で報いよう`, jp: '人事を開く', panel: 'jinji' };
      let best = null;
      for (const k of DATA.kyoten) { if (st.kyoten[k.id].owner === me) continue; const a = src(k); if (!a) continue; const mine = Math.floor(st.kyoten[a.id].garrison * 0.7), foe = Rule.defenseStrength(st, k), x = mine / Math.max(1, foe); if (x < 1.5) continue; const sea = Rule.canCrossSea(st, me, a.id, k.id); if (!sea.ok || sea.failRate > 0.2) continue; const v = Math.min(x, 4) + (k.type === 'kokufu' ? 3 : k.type === 'shoen' ? 1 : 0); if (!best || v > best.v) best = { v, k, mine, foe }; }
      if (best) return { id: 'attack', s: `${best.k.jp}は攻めどき。味方${best.mine}に対し、守り${best.foe}`, jp: 'その地を見る', site: best.k.id };
      if (inc.troops < inc.levyCap * 0.8 && f.gold >= 250) return { id: 'levy', s: '兵を集めて、次の戦に備えよう', jp: '内政を開く', panel: 'naisei' };
      const r = Object.values(st.bands).filter((b) => b.faction !== me).some((b) => { const c = Rule.recruitChance(st, me, b.id, 200); return c.ok && c.score > c.threshold; });
      if (r && f.gold >= 200) return { id: 'recruit', s: '味方になりそうな武士団がいる。金200で誘ってみよう', jp: '計略を開く', panel: 'keiryaku' };
      return { id: 'end', s: 'いまは力を蓄えるとき。月を進めれば、収入が入る', jp: '月を進める', end: true };
    };

    /* ---------- 手引き ---------- */
    const sc = () => D.game.scene, map = () => D.sceneName() === 'MapScene', bat = () => D.sceneName() === 'BattleScene', B = () => sc().b;
    const mine = () => { const b = B(); return b.units.find((u) => u.id === T.a); }, foe = () => B().units.find((u) => u.id === T.d), other = () => B().units.find((u) => u.id === T.a2);
    const at = (u) => { const s = sc(), v = s.vis.get(u.id), r = s.hs * 1.05; return { x: v.x - r, y: v.y - r * 1.1, w: r * 2, h: r * 2 }; }, btn = (id) => { const b = (sc().buttons || []).find((x) => x.id === id); return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null; };
    /* 最初の合戦だけ、覚えやすい並びに置き直す */
    const stage = () => {
      const s = sc(), b = s.b, A = b.units.filter((u) => u.side === 'atk'), E = b.units.filter((u) => u.side === 'def'), y = 4;
      b.terrain.forEach((r, j) => { if (Math.abs(j - y) < 3) for (let x = 0; x < 9; x++) r[x] = 'plain'; });
      A.forEach((u, i) => { u.hx = [1, 3, 0, 0, 1][i]; u.hy = [4, 5, 2, 6, 7][i]; }); A[0].gen = A[0].gen0 = 'minamoto_yoshitsune'; A[0].type = 'kisha'; if (A[1].gen === 'minamoto_yoshitsune') A[1].gen = A[1].gen0 = 'hatakeyama_shigetada'; A[1].type = 'kisha';
      E.forEach((u, i) => { u.hx = [5, 8, 9, 9, 10][i]; u.hy = [4, 4, 3, 6, 5][i]; b.terrain[u.hy][u.hx] = 'plain'; u.troops = Math.min(u.troops, 160); u.max = u.troops; u.morale = 60; u.type = 'roto'; if (i) u.gen = u.gen0 = null; }); E[0].gen = E[0].gen0 = 'taira_koremori';
      b.sure = true; s.challenged = true; s._terrainCache = null; for (const u of b.units) s.vis.set(u.id, s._pos(u)); Object.assign(T, { a: A[0].id, a2: A[1].id, d: E[0].id });
    };
    const bar = (id) => { const c = sc().cmdButtons.find((b) => b.id === id); return { x: c.x, y: c.y, w: c.w, h: c.h }; };
    /* s: 案内 / w: 光らせる場所 / ok: 済んだか / next: 読むだけの札 */
    const STEPS = [
      { t: 'ようこそ、鎌倉殿', s: () => 'あなたは源頼朝。平氏を倒し、武士の世をひらくのが目的です。実際に操作しながら、3分ほどで基本を覚えましょう。', next: true },
      { t: '画面の見方', s: () => '上の帯が、いまの国力です。兵糧が尽きると兵が逃げます。「名分」は、朝廷や武士が認める正しさ。高いほど人が集まり、勝ちに近づきます。', w: () => D.L.bar, next: true, on: map },
      { t: '国を選ぶ', s: () => '光っている「駿河」の国を押してください。平氏の守りが薄い、となりの国です。', w: () => { const k = DATA.kyotenById[TARGET], q = sc()._m2n(k.mx, k.my); return { x: q.x - 26, y: q.y - 26, w: 52, h: 52 }; }, ok: () => map() && sc().province === 'suruga', on: map },
      { t: '拠点を選ぶ', s: () => '右の図に、国の中の拠点が並びます。「駿河国府」を押してください。', w: () => { const k = DATA.kyotenById[TARGET], q = sc()._provView().toScreen(k.mx, k.my); return { x: q.x - 30, y: q.y - 28, w: 60, h: 62 }; }, ok: () => map() && sc().sel === TARGET, on: map },
      { t: '攻めこむ', s: () => '味方と敵の強さがここに出ます。「有利」と出ていれば攻めどきです。「出兵する」を押しましょう。', w: () => { const b = (sc().actionButtons || []).find((x) => x.id === 'attack'); return b || D.L.detail; }, ok: bat, on: map },
      { t: '隊を選ぶ', s: () => '合戦です。味方は左、敵は右。光っている源義経の隊を押してください。', w: () => at(mine()), ok: () => bat() && !!sc().sel && sc().sel.id === T.a, on: bat },
      { t: '敵のとなりへ動く', s: () => '緑のマスが動ける場所です。敵将、平維盛のすぐとなり、光っているマスを押してください。', w: () => { const s = sc(), p = s._pos({ hx: 4, hy: 4 }), r = s.hs; return { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 }; }, ok: () => bat() && (!!sc().duel || D.dist(mine(), foe()) === 1), on: bat },
      { t: '一騎打ちを挑む', s: () => '敵将ととなり合うと、一騎打ちを挑めます。勝てば敵全体の士気が大きく下がります。「一騎打ち」を押しましょう。', w: () => btn('duel'), ok: () => bat() && !!sc().duel, on: bat },
      { t: '一騎打ち', s: () => { const d = sc().duel, p = d ? d.phase : ''; return { call: '名乗りを聞いたら「次へ」。声が終わるのを待たなくてもかまいません。', bow: '矢合わせ。動く針が明るい帯に重なった瞬間に「放て」を押します。', sword: '太刀打ち。中央に出る相手の気配を見て手を選びます。斬り込みそうなら「受け流し」、待っているなら「誘い」、よそ見や油断なら「斬り込み」。', grapple: '組討ち。針が中央の帯に来た瞬間に「押し込む」。三度ほどで決まります。', end: '決着です。勝ったら、討ち取る・生け捕る・見逃すを選べます。見逃した将は、いつか恩を返しに来るかもしれません。' }[p] || '決着がつきました。'; }, ok: () => !bat() || !sc().duel, on: bat, top: true },
      { t: 'ほかの隊で攻める', s: () => '次は、もう一つの隊を押し、赤く光った敵を押して攻めましょう。騎射武者は2〜3マス離れて射るのが得意です。', w: () => { const s = sc(); return s.sel ? null : at(other()); }, ok: () => !bat() || !!sc().result || B().round > 1 || !Battle.alive(B(), 'def').some((u) => u.id === T.d) || other().acted, on: bat },
      { t: '合を終える', s: () => '動かし終えたら「この合を終える」。敵の番になり、そのあとまたこちらの番が来ます。', w: () => btn('end'), ok: () => !bat() || !!sc().result || B().round > 1, on: bat },
      { t: '敵を追い払う', s: () => (sc().result ? '勝負がつきました。画面を押して進みましょう。' : '同じように、隊を選ぶ → 動く → 攻める → 合を終える、をくり返します。敵の隊をすべて崩せば勝ちです。'), ok: () => !bat(), on: bat },
      { t: '恩賞の沙汰', s: () => '働いた武士団に報います。手柄の大きい団には「所領」、ほかは「金」や「感状」を。迷ったら「おまかせ」、よければ「沙汰を下す」。', ok: map, on: () => D.sceneName() === 'Court', top: true, skip: () => map() },
      { t: '月を進める', s: () => '見事、駿河国府を手に入れました。やることを終えたら「月を進める」。収入が入り、ほかの勢力も動きます。', w: () => bar('endTurn'), ok: () => map() && sc().state.turn > 1, on: () => map() && !sc().tale },
      { t: '困ったときは', s: () => '地図の下の「おすすめ」が、次にやるとよいことを教えてくれます。「？」を押せば、いつでも遊び方を読めます。', w: () => D.L.advice, next: true, on: () => map() && !sc().tale },
      { t: 'これで基本はおしまいです', s: () => 'このまま続けて天下をめざすことも、題字へ戻って好きな勢力で始めることもできます。', end: true, on: () => map() && !sc().tale },
    ];
    G.STEPS = STEPS; G.active = () => !!T; G.step = () => (T ? T.i : -1);
    const scale = () => { const r = D.canvas.getBoundingClientRect(); return { r, kx: r.width / 1440, ky: r.height / 810 }; };
    const place = (w, top) => {
      const { r, kx, ky } = scale(), court = !!T && D.sceneName() === 'Court'; box.classList.toggle('gd-wide', court); box.style.width = court ? `${Math.min(800, 860 * kx)}px` : ''; if (w) { ring.hidden = false; const q = 6; Object.assign(ring.style, { left: `${r.left + w.x * kx - q}px`, top: `${r.top + w.y * ky - q}px`, width: `${w.w * kx + q * 2}px`, height: `${w.h * ky + q * 2}px` }); } else ring.hidden = true;
      /* 札は、光る場所と重ならない側へ寄せる */
      const bw = box.offsetWidth, bh = box.offsetHeight, vw = root.innerWidth, vh = root.innerHeight, o = w ? { l: r.left + w.x * kx - 16, t: r.top + w.y * ky - 16, r: r.left + (w.x + w.w) * kx + 16, b: r.top + (w.y + w.h) * ky + 16 } : null;
      const L = r.left + 14, R = Math.min(vw, r.right) - bw - 14, C = r.left + (r.width - bw) / 2, N = r.left + 446 * kx - bw / 2, U = r.top + 10, M = r.top + (r.height - bh) / 2, V = Math.min(vh, r.bottom) - bh - 12, hit = ([x, y]) => (o ? Math.max(0, Math.min(x + bw, o.r) - Math.max(x, o.l)) * Math.max(0, Math.min(y + bh, o.b) - Math.max(y, o.t)) : 0);
      const c = court ? [[L, V]] : top ? [[C, U]] : bat() ? [[L, V], [L, U], [R, U]] : [[o ? N : C, M], [L, V], [L, M], [L, U], [R, V], [R, U]], keep = c[T && T.pos], best = keep && T.scene === D.sceneName() && !hit(keep) ? keep : c.slice().sort((x, y) => hit(x) - hit(y))[0]; if (T) { const n = c.indexOf(best); if (n !== T.pos || T.scene !== D.sceneName()) { T.moved = Date.now(); T.pos = n; T.scene = D.sceneName(); } } box.style.left = `${Math.max(6, best[0])}px`; box.style.top = `${Math.max(6, best[1])}px`;
    };
    const paint = (st, text) => {
      if (T.shown === T.i + text) return; const fresh = T.at !== T.i; T.shown = T.i + text; T.at = T.i; box.replaceChildren(); const h = el('div', 'gd-head'); h.append(el('strong', '', st.t), el('span', '', `${T.i + 1} / ${STEPS.length}`)); box.append(h, el('p', '', text)); const row = el('div', 'gd-row');
      const add = (s, f, main) => { const b = el('button', main ? 'gd-main' : '', s); b.type = 'button'; b.onclick = f; row.append(b); return b; };
      if (st.end) { add('このまま続ける / Keep playing', () => G.finish(true), true); add('題字へ戻る / Title', () => G.finish(false)); } else { if (st.next) add('次へ / Next', () => { T.i++; tick(); }, true); add('手引きをやめる / Skip', () => { if (Date.now() - T.moved > 700) G.stop(); /* 札が動いた直後の二度押しでは閉じない */ }); }
      box.append(row); if (fresh) { box.classList.remove('gd-pop'); void box.offsetWidth; box.classList.add('gd-pop'); D.sfx('ui_open', { vol: 0.4 }); const f = row.querySelector('.gd-main'); if (f) f.focus({ preventScroll: true }); }
    };
    function tick() {
      if (!T) return; try {
        const name = D.sceneName(); if (!['MapScene', 'BattleScene', 'Court'].includes(name)) { G.stop(true); return; }
        if (name === 'BattleScene' && !T.a) stage();
        if (T.a && name === 'MapScene' && T.i < 12 && T.i > 4) T.i = sc().state.kyoten[TARGET].owner === sc().state.faction ? 13 : 4;                // 合戦が済んだ。負けていれば、もう一度攻めるところから
        if (T.i === 4 && T.a && name === 'MapScene') T.a = null;
        for (let n = 0; n < STEPS.length; n++) { const s = STEPS[T.i]; if (s.next || s.end || !((s.ok && s.ok()) || (s.skip && s.skip()))) break; T.i++; }
        const st = STEPS[T.i], show = (!st.on || st.on()) && !D.busy(); box.hidden = !show; if (!show) { ring.hidden = true; return; } paint(st, st.s()); place(st.w && !(name === 'BattleScene' && sc().queue) ? st.w() : null, st.top);
      } catch (e) { G.stop(true); if (root.console) root.console.warn('手引きを閉じました', e); }
    }
    const open = () => { if (!box) { box = el('section', 'gd-box'); box.setAttribute('role', 'region'); box.setAttribute('aria-label', '手引き / Tutorial'); box.setAttribute('aria-live', 'polite'); ring = el('div', 'gd-ring'); ring.setAttribute('aria-hidden', 'true'); doc.body.append(ring, box); } box.hidden = false; };
    G.start = () => {
      G.stop(true); const st = D.buildState('s1180', 'kamakura', 'easy'); st.tutorial = true; st.kyoten[HOME].garrison = 4200; st.kyoten[TARGET].garrison = 220; for (const k of Rule.ownedKyoten(st, 'kamakura')) if (k.id !== HOME && st.kyoten[k.id].garrison > 4000) st.kyoten[k.id].garrison = 4000;
      st.factions.kamakura.gold = Math.max(400, st.factions.kamakura.gold); Rule.bandsOf(st, 'kamakura').forEach((b) => { b.hoko = 60; }); D.openMap(st); open(); T = { i: 0, st }; clearInterval(timer); timer = root.setInterval(tick, 120); tick(); return st;
    };
    G.stop = (quiet) => { clearInterval(timer); G.offering = false; if (T) { T.st.tutorial = false; T = null; if (!quiet) D.notice('手引きを終えた。題字の「手引き」でいつでも見返せる'); } if (box) { box.hidden = true; ring.hidden = true; } };
    G.finish = (go) => { G.stop(true); if (go) D.notice('ここからは、あなたの采配で。おすすめを見ながら進めよう'); else D.toTitle(); };
    /* 初めて遊ぶ人に、手引きから始めるかを一度だけ尋ねる */
    G.offer = () => {
      open(); ring.hidden = true; box.replaceChildren(); const h = el('div', 'gd-head'); h.append(el('strong', '', 'はじめてですか？ / First time?')); const row = el('div', 'gd-row'), shut = () => { box.hidden = true; G.offering = false; };
      for (const [s, f, c] of [['手引きで覚える（約3分） / Tutorial', () => { shut(); G.start(); }, 'gd-main'], ['このまま始める / Just play', shut, '']]) { const b = el('button', c, s); b.type = 'button'; b.onclick = f; row.append(b); }
      box.append(h, el('p', '', '実際に操作しながら、出兵・一騎打ち・恩賞までを覚えられます。'), row); G.offering = true; place(null); const m = D.game.scene, w = root.setInterval(() => { if (!G.offering || D.game.scene !== m) { clearInterval(w); if (G.offering) shut(); } }, 300);
    };
    return G;
  }
  root.GENPEI_GUIDE = { make };
})(typeof window === 'undefined' ? globalThis : window);
