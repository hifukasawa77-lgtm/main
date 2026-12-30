/* 源平争乱記 — 武将の因縁と成長
 *   仇(ada)   一騎打ちで討たれた将の、子や兄弟が討ち手を狙う。遺児は喪が明けてから世に出る
 *   恩(on)    見逃された将が、やがて恩人の陣へ来る
 *   宿敵(riv) 決着がつかないまま刃を交えた二人。再び戦えば武功が大きい
 *   成長      合戦の働きで武功を積み、よく使った腕が伸びる
 * 規則は state だけを書き換える。画面は Tale（地図に重ねる一枚の場面）が持つ */
(function (root) {
  'use strict';
  const W = 1440, H = 810, F = '"Hiragino Mincho ProN", "Yu Mincho", serif', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  /* 遺児・兄弟。[id, 名, 勢力, 統率, 騎射, 太刀, 知略, 家格, 水練, 生, 没, 誰の, 続柄, 列伝] 父兄が一騎打ちで討たれたときだけ世に出る */
  const HEIRS = [
    ['kumagai_naoie', '熊谷直家', 'kamakura', 58, 74, 78, 48, 40, 42, 1165, 1221, 'kumagai_naozane', '子', '直実の子。父とともに一ノ谷の先陣を争ったと伝わる。'],
    ['wada_tsunemori', '和田常盛', 'kamakura', 66, 80, 78, 50, 46, 50, 1165, 1213, 'wada_yoshimori', '子', '義盛の嫡子。弓馬に優れたという。'],
    ['miura_yoshimura', '三浦義村', 'kamakura', 74, 68, 68, 84, 50, 66, 1163, 1239, 'miura_yoshizumi', '子', '義澄の子。のち幕府の重鎮となる、底の知れぬ知恵者。'],
    ['chiba_tanemasa', '千葉胤正', 'kamakura', 70, 68, 66, 62, 50, 52, 1141, 1202, 'chiba_tsunetane', '子', '常胤の嫡子。父とともに頼朝の挙兵に馳せ参じた。'],
    ['kazusa_yoshitsune', '上総能常', 'kamakura', 62, 70, 72, 46, 44, 54, 1155, 1184, 'kazusa_hirotsune', '子', '広常の嫡子。'],
    ['doi_tohira', '土肥遠平', 'kamakura', 66, 64, 64, 64, 42, 50, 1155, 1237, 'doi_sanehira', '子', '実平の子。のち安芸に下り、小早川の祖となる。'],
    ['kajiwara_kagesue', '梶原景季', 'kamakura', 68, 84, 80, 64, 44, 50, 1162, 1200, 'kajiwara_kagetoki', '子', '景時の嫡子。宇治川で佐々木高綱と先陣を争った。'],
    ['sasaki_moritsuna', '佐々木盛綱', 'kamakura', 68, 78, 76, 58, 44, 72, 1151, 1220, 'sasaki_takatsuna', '兄', '高綱の兄。藤戸の海を馬で渡り、先陣を果たした。'],
    ['taira_tomoakira', '平知章', 'taira', 54, 70, 72, 54, 66, 66, 1169, 1184, 'taira_tomomori', '子', '知盛の子。一ノ谷で父を逃がすために踏みとどまった。'],
    ['ito_kagekiyo', '伊藤景清', 'taira', 66, 80, 94, 62, 42, 56, 1155, 1196, 'ito_tadakiyo', '子', '忠清の子。悪七兵衛と呼ばれた猛者。屋島の錣引きで名高い。'],
    ['etchu_moritsugi', '越中盛嗣', 'taira', 64, 74, 90, 48, 40, 58, 1155, 1194, 'moritoshi', '子', '盛俊の子。越中次郎兵衛。壇ノ浦ののちも逃れ、源氏を狙い続けたという。'],
    ['taguchi_noriyoshi', '田口教能', 'taira', 64, 60, 62, 60, 46, 88, 1155, 1197, 'taguchi_shigeyoshi', '子', '成良の子。阿波の兵を率いた。'],
    ['takeda_nobumitsu', '武田信光', 'kai', 72, 80, 74, 70, 52, 42, 1162, 1248, 'ichijo_tadayori', '弟', '忠頼の弟。弓馬の四天王に数えられた。'],
    ['tate_chikatada', '楯親忠', 'kiso', 66, 78, 76, 48, 36, 40, 1155, 1184, 'nenoi_yukichika', '子', '行親の子。義仲四天王の一人。'],
    ['saito_sanesada', '斎藤実貞', 'taira', 52, 68, 68, 58, 42, 40, 1165, 1210, 'saito_sanemori', '子', '実盛の子。斎藤五と呼ばれ、平維盛の子に仕えた。'],
  ];
  /* もう世に出ている縁者。討たれれば、この中の誰かが仇を狙う */
  const KIN = {
    imai_kanehira: [['higuchi_kanemitsu', '兄'], ['tomoe_gozen', '縁者']], higuchi_kanemitsu: [['imai_kanehira', '弟']], tomoe_gozen: [['imai_kanehira', '縁者']], sato_tsugunobu: [['sato_tadanobu', '弟']], sato_tadanobu: [['sato_tsugunobu', '兄']],
    fujiwara_kunihira: [['fujiwara_yasuhira', '弟']], fujiwara_yasuhira: [['fujiwara_kunihira', '兄']], hojo_tokimasa: [['hojo_yoshitoki', '子']], hojo_yoshitoki: [['hojo_tokimasa', '父']], musashibo_benkei: [['minamoto_yoshitsune', '主']],
    minamoto_yoshitsune: [['musashibo_benkei', '郎党'], ['sato_tadanobu', '郎党']], minamoto_noriyori: [['minamoto_yoshitsune', '弟']], taira_shigehira: [['taira_tomomori', '兄']], taira_tomomori: [['taira_shigehira', '弟']], taira_noritsune: [['taira_tomomori', '一門']],
    taira_tadanori: [['taira_noritsune', '一門']], taira_atsumori: [['taira_noritsune', '一門']], taira_koremori: [['taira_shigehira', '一門']], taira_tokitada: [['taira_noritsune', '一門']], nasu_yoichi: [['minamoto_yoshitsune', '主']], adachi_morinaga: [['hojo_yoshitoki', '同輩']],
  };
  /* 絆。隣り合って戦うと攻めが強まる */
  const TIES = [['minamoto_yoshinaka', 'imai_kanehira', '乳兄弟'], ['minamoto_yoshinaka', 'tomoe_gozen', '主従'], ['imai_kanehira', 'higuchi_kanemitsu', '兄弟'], ['minamoto_yoshitsune', 'musashibo_benkei', '主従'], ['minamoto_yoshitsune', 'sato_tadanobu', '主従'], ['minamoto_yoshitsune', 'sato_tsugunobu', '主従'],
    ['minamoto_yoshitsune', 'nasu_yoichi', '主従'], ['sato_tsugunobu', 'sato_tadanobu', '兄弟'], ['taira_tomomori', 'taira_noritsune', '一門'], ['taira_tomomori', 'taira_shigehira', '兄弟'], ['minamoto_yoritomo', 'adachi_morinaga', '主従'], ['minamoto_yoritomo', 'minamoto_noriyori', '兄弟'], ['hojo_tokimasa', 'hojo_yoshitoki', '父子'],
    ['miura_yoshizumi', 'wada_yoshimori', '一族'], ['takeda_nobuyoshi', 'ichijo_tadayori', '父子'], ['fujiwara_yasuhira', 'fujiwara_kunihira', '兄弟'], ['fujiwara_hidehira', 'fujiwara_kunihira', '父子'], ['taira_munemori', 'taira_tomomori', '兄弟']];
  const TIE = new Map(); for (const [a, b, w] of TIES) { TIE.set(a + '|' + b, w); TIE.set(b + '|' + a, w); }
  const LV = [24, 60, 110, 170, 250], STAT = { sotsu: '統率', kisha: '騎射', tachi: '太刀', suiren: '水練' }, TITLE = { sotsu: '名将', kisha: '弓取り', tachi: '剛の者', suiren: '海の武者' };
  const R = { step: 3, statMax: 9, mourn: 3, graceWait: 3, graceP: 0.16, vowEdge: 8, graceEdge: -8, tieMul: 1.10, favorMax: 3 };

  function make(D) {
    const { GEN, log, isLord, available, rep } = D, S = { R, STAT, TITLE, LV, TIES };
    S.migrate = (st) => { for (const k of ['sworn', 'heirs', 'growth', 'favor']) if (!st[k] || typeof st[k] !== 'object') st[k] = {}; for (const k of ['bonds', 'tales']) if (!Array.isArray(st[k])) st[k] = []; return st; };
    /* いま、どの勢力に属しているか（恩に報いて移った将がいる） */
    S.side = (st, g) => (st && has(st.sworn, g.id) ? st.sworn[g.id] : g.faction);
    S.born = (st, g) => !g.heirOf || (!!st && has(st.heirs, g.id) && st.heirs[g.id] <= st.turn);
    S.tie = (a, b) => (a && b && TIE.get(a + '|' + b)) || null;
    S.live = (st) => st.bonds.filter((x) => !x.done);
    S.find = (st, k, a, b) => st.bonds.find((x) => !x.done && x.k === k && ((x.a === a && x.b === b) || (k === 'riv' && x.a === b && x.b === a)));
    S.vows = (st, id) => st.bonds.filter((x) => !x.done && x.k === 'ada' && x.a === id);
    S.tell = (st, fid, t) => { st.tales.push({ fid, ...t }); if (st.tales.length > 12) st.tales.shift(); };
    const human = (st, fid) => (st.humanFactions || [st.faction]).includes(fid);
    const bind = (st, k, a, b, o) => { if (a === b || S.find(st, k, a, b)) return null; const x = { k, a, b, y: st.year, m: st.month, turn: st.turn, ...o }; st.bonds.push(x); if (st.bonds.length > 80) st.bonds.splice(st.bonds.findIndex((y) => y.done) < 0 ? 0 : st.bonds.findIndex((y) => y.done), 1); return x; };

    /* ---------- 因縁 ---------- */
    /* 一騎打ちの結末から因縁が生まれ、果たされる */
    S.onDuel = (st, r) => {
      const win = GEN[r.winGenId], lose = GEN[r.loseGenId]; if (!win || !lose) return;
      const vow = S.find(st, 'ada', win.id, lose.id), riv = S.find(st, 'riv', win.id, lose.id), hard = r.death || r.fate === 'capture';
      if (riv) S.gain(st, win.id, 12);
      if (vow && hard) {
        vow.done = true; S.gain(st, win.id, 30); log(st, `${win.jp}、${GEN[vow.of].jp}の仇、${lose.jp}に本懐を遂げる`);
        for (const fid of new Set([S.side(st, win), S.side(st, lose)])) if (human(st, fid)) S.tell(st, fid, { type: 'done', gen: win.id, foe: lose.id, of: vow.of });
      }
      if (r.death) {
        for (const x of st.bonds) if (!x.done && (x.a === lose.id || (x.b === lose.id && x !== vow))) x.done = true;
        const from = S.side(st, lose), heir = HEIRS.find((h) => h[11] === lose.id), foes = [];
        if (heir && !has(st.heirs, heir[0]) && heir[10] >= st.year && heir[9] <= st.year - 14) { st.heirs[heir[0]] = st.turn + R.mourn; if (from !== heir[2]) st.sworn[heir[0]] = from; foes.push([heir[0], heir[12]]); }
        const kin = (KIN[lose.id] || []).find(([id]) => GEN[id] && id !== win.id && available(st, GEN[id]) && S.side(st, GEN[id]) === from); if (kin) foes.push(kin);
        for (const [id, rel] of foes) bind(st, 'ada', id, win.id, { of: lose.id, rel });
      } else if (r.fate === 'spare') { if (riv) riv.done = true; bind(st, 'on', lose.id, win.id, { due: st.turn + R.graceWait }); }
      else bind(st, 'riv', win.id, lose.id, {});
    };
    /* 月が進むたび: 遺児が世に出る。恩を受けた将が訪ねてくる */
    S.tick = (st) => {
      for (const id of Object.keys(st.heirs)) {
        if (st.heirs[id] !== st.turn) continue; const v = S.vows(st, id)[0], g = GEN[id]; if (!g) continue;
        const foe = v && GEN[v.b], of = GEN[g.heirOf]; log(st, `${of.jp}の${g.rel}、${g.jp}が喪を終えて立つ${foe ? `。狙うは${foe.jp}` : ''}`);
        for (const fid of new Set([S.side(st, g), foe && S.side(st, foe)])) if (fid && human(st, fid)) S.tell(st, fid, { type: 'heir', gen: id, foe: foe ? foe.id : null, of: of.id });
      }
      for (const x of S.live(st)) {
        const a = GEN[x.a], b = GEN[x.b]; if (!a || !b) { x.done = true; continue; }
        if (x.k === 'riv') continue;
        const goneA = has(st.fallen, x.a) || a.died < st.year, goneB = has(st.fallen, x.b) || b.died < st.year; if (goneA || goneB) { x.done = true; continue; }
        if (x.k !== 'on' || st.turn < x.due || Math.random() >= R.graceP) continue;
        const to = S.side(st, b); if (to === S.side(st, a) || !st.factions[to] || !st.factions[to].alive || isLord(st, a) || !available(st, a)) continue;
        x.done = true; if (human(st, to)) S.tell(st, to, { type: 'join', gen: a.id, foe: b.id }); else S.join(st, a.id, to);
      }
    };
    S.join = (st, id, to) => { st.sworn[id] = to; log(st, `${GEN[id].jp}、恩に報いて${D.FACTIONS[to].jp}の陣に加わる`); };
    S.decline = (st, id, fid) => { rep(st, fid, 6, `${GEN[id].jp}の申し出を断り、もとの主へ返した。義を重んじる将と評判になる`); };
    /* 一騎打ちでの太刀の増減 [a, b] と、画面に出すひと言 */
    S.edge = (st, a, b) => {
      let ea = 0, eb = 0, say = ''; if (!a || !b) return { a: 0, b: 0, say };
      const va = S.find(st, 'ada', a.id, b.id), vb = S.find(st, 'ada', b.id, a.id); if (va) { ea += R.vowEdge; say = `${GEN[va.of].jp}の仇討ち　${a.jp} 太刀 +${R.vowEdge}`; } if (vb) { eb += R.vowEdge; say = `${GEN[vb.of].jp}の仇討ち　${b.jp} 太刀 +${R.vowEdge}`; }
      if (S.find(st, 'on', a.id, b.id)) { ea += R.graceEdge; say = say || `${a.jp}は${b.jp}に恩がある　太刀 ${R.graceEdge}`; } if (S.find(st, 'on', b.id, a.id)) { eb += R.graceEdge; say = say || `${b.jp}は${a.jp}に恩がある　太刀 ${R.graceEdge}`; }
      if (!say && S.find(st, 'riv', a.id, b.id)) say = '宿敵、再びまみえる　勝てば武功が大きい'; return { a: ea, b: eb, say };
    };
    /* 出陣の将を並べる。仇を狙う者 → 殿の寵将 → 月ごとの順番 */
    S.muster = (st, fid, gens, foeFid) => {
      const n = gens.length, rot = gens.map((_, i) => gens[(i + st.turn * 3) % n]), fav = st.favor[fid] || [], hunt = (g) => S.vows(st, g.id).some((x) => GEN[x.b] && S.side(st, GEN[x.b]) === foeFid && available(st, GEN[x.b]));
      const rank = (g) => (fav.includes(g.id) ? 0 : hunt(g) ? 1 : 2); return rot.map((g, i) => [g, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map((x) => x[0]);
    };
    /* 仇を狙う敵将がいて、狙われた味方が陣にいないなら、陣に加える（寵将の席は奪わない） */
    S.confront = (st, units) => {
      for (const [me, foe] of [['atk', 'def'], ['def', 'atk']]) {
        const mine = units.filter((u) => u.side === me), fav = st.favor[(mine[0] || {}).faction] || []; if (!mine.length) continue;
        for (const h of units.filter((u) => u.side === foe && u.gen)) for (const v of S.vows(st, h.gen)) {
          const t = GEN[v.b]; if (!t || S.side(st, t) !== mine[0].faction || !available(st, t) || mine.some((u) => u.gen === t.id)) continue;
          const seat = mine.slice().reverse().find((u) => !fav.includes(u.gen) && !S.vows(st, u.gen || '').length); if (seat) seat.gen = t.id;
        }
      }
    };
    S.toggleFavor = (st, fid, id) => { const f = st.favor[fid] || (st.favor[fid] = []), i = f.indexOf(id); if (i >= 0) { f.splice(i, 1); return { ok: true, on: false }; } if (f.length >= R.favorMax) return { ok: false, why: `寵将は${R.favorMax}人まで` }; f.push(id); return { ok: true, on: true }; };
    S.boundText = (st, id) => S.live(st).filter((x) => x.a === id || x.b === id).map((x) => { const o = GEN[x.a === id ? x.b : x.a]; return x.k === 'ada' ? (x.a === id ? { c: '#ff9d8a', s: `仇　${o.jp}を狙う（${GEN[x.of].jp}の仇）` } : { c: '#ff9d8a', s: `仇　${o.jp}に狙われている` }) : x.k === 'on' ? { c: '#8fe3c4', s: x.a === id ? `恩　${o.jp}に命を救われた` : `恩　${o.jp}を見逃した` } : { c: '#ffd977', s: `宿敵　${o.jp}` }; });

    /* ---------- 成長 ---------- */
    const rec = (st, id) => (has(st.growth, id) ? st.growth[id] : (st.growth[id] = { xp: 0, lv: 0, add: {}, use: {} }));
    S.gain = (st, id, n) => { rec(st, id).xp += n; };
    S.grown = (st, id) => (st && has(st.growth, id) ? st.growth[id] : null);
    S.stat = (st, g, key) => { const r = S.grown(st, g.id); return Math.min(99, g[key] + ((r && r.add[key]) || 0)); };
    S.title = (st, id) => { const r = S.grown(st, id); if (!r || r.lv < 3) return ''; const k = Object.keys(STAT).sort((a, b) => (r.add[b] || 0) - (r.add[a] || 0))[0]; return TITLE[k]; };
    S.feat = (u) => u.feat || (u.feat = { near: 0, far: 0, kills: 0, first: false, duel: 0 });
    /* 合戦が終わったあと、生き残った将に武功をつける */
    S.afterBattle = (st, b, res) => {
      const out = [], seen = new Set();
      for (const u of b.units) {
        const id = u.gen, g = GEN[id]; if (!g || seen.has(id) || has(st.fallen, id) || (st.absent && st.absent[id] > st.turn)) continue; seen.add(id);
        const f = S.feat(u), r = rec(st, id), won = res.winner === u.side, dealt = f.near + f.far; r.xp += Math.round(6 + Math.min(16, dealt / 80) + (won ? 6 : 0) + f.duel * 20 + (f.waza ? 6 : 0));
        const use = { kisha: f.far, tachi: f.near + f.duel * 200, suiren: b.mode === 'naval' ? dealt * 1.2 : 0, sotsu: (won ? 160 : 40) + dealt * 0.2 + f.kills * 60 }; for (const k in use) r.use[k] = (r.use[k] || 0) + use[k];
        const ups = [], lv0 = r.lv; while (r.lv < LV.length && r.xp >= LV[r.lv]) { r.lv++; const k = Object.keys(STAT).filter((x) => (r.add[x] || 0) < R.statMax && g[x] + (r.add[x] || 0) < 99).sort((x, y) => (r.use[y] || 0) - (r.use[x] || 0))[0]; if (!k) continue; const was = S.stat(st, g, k); r.add[k] = (r.add[k] || 0) + R.step; r.use[k] *= 0.4; ups.push([k, was, S.stat(st, g, k)]); }
        const learn = root.GENPEI_WAZA ? root.GENPEI_WAZA.note(id, lv0, r.lv) : ''; if (ups.length || learn) out.push({ id, side: u.faction, lv: r.lv, ups, learn, title: S.title(st, id) });
      }
      for (const fid of new Set(out.map((x) => x.side))) if (human(st, fid)) { const l = out.filter((x) => x.side === fid); S.tell(st, fid, { type: 'grow', list: l }); log(st, `${l.map((x) => GEN[x.id].jp).join('・')}、戦を経て腕を上げる`); }
      return out;
    };

    /* ---------- 場面。地図に重ねて一枚ずつ見せる ---------- */
    S.next = (st) => { const i = st.tales.findIndex((t) => t.fid === st.faction); return i < 0 ? null : new Tale(st, st.tales.splice(i, 1)[0]); };
    class Tale {
      constructor(st, t) { this.st = st; this.t = t; this.age = 0; this.focus = 0; this.done = false; const K = D.kit; if (K.sfx) K.sfx(t.type === 'grow' ? 'ui_open' : 'taiko_one', { vol: 0.7 }); if (K.live) K.live(`${this.head()[0]}。${this.lines().join(' ')}`); }
      head() { return { grow: ['武功', 'Your Warriors Grow'], heir: ['仇討ちの誓い', 'A Vow of Vengeance'], join: ['恩に報いる', 'A Debt Repaid'], done: ['本懐を遂げる', 'Vengeance Fulfilled'] }[this.t.type]; }
      lines() {
        const t = this.t, g = GEN[t.gen], f = GEN[t.foe], me = this.st.faction;
        if (t.type === 'grow') return t.list.map((x) => `${GEN[x.id].jp} 武名${x.lv} ` + x.ups.map(([k, a, b]) => `${STAT[k]} ${a}→${b}`).join('、') + (x.learn ? ` 得意技 ${x.learn}` : ''));
        if (t.type === 'heir') return S.side(this.st, g) === me ? [`討たれた${GEN[t.of].jp}の${g.rel}、${g.jp}が、陣に加わった。`, f ? `「必ずや、${f.jp}を討ち果たしてみせまする」` : ''] : [`${GEN[t.of].jp}の${g.rel}、${g.jp}が立った。`, f ? `狙うは${f.jp}の首ひとつ。戦場で必ず挑んでくる。` : ''];
        if (t.type === 'join') return [`かつて${f.jp}に命を救われた${g.jp}が、わずかな供を連れて陣を訪れた。`, '「あの日の恩を、お返しに参った。それがしの太刀、お使いくだされ」'];
        return [`${g.jp}が、${GEN[t.of].jp}の仇、${f.jp}をついに討ち取った。`, '「これで、泉下の者も浮かばれよう」'];
      }
      buttons() { const o = { font: `600 18px ${F}` }; return this.t.type === 'join' ? [{ id: 'yes', x: W / 2 - 330, y: 560, w: 320, h: 56, jp: '陣に迎える', en: 'Welcome them', ...o }, { id: 'no', x: W / 2 + 10, y: 560, w: 320, h: 56, jp: 'もとの主へ返す（評判 +6）', en: 'Send them back', ...o }] : [{ id: 'ok', x: W / 2 - 150, y: 560, w: 300, h: 56, jp: '続ける', en: 'Continue', ...o }]; }
      update(dt, input) {
        this.age += dt; if (this.age < 0.25) return; const B = this.buttons(), p = input.pointer; let pick = null;
        if (B.length > 1 && (input.justPressed('ArrowLeft') || input.justPressed('ArrowRight'))) this.focus ^= 1;
        if (input.justPressed('Enter') || input.justPressed('Space')) pick = B[this.focus].id; else if (B.length > 1 && input.justPressed('Digit1')) pick = 'yes'; else if (B.length > 1 && input.justPressed('Digit2')) pick = 'no'; else if (B.length === 1 && input.justPressed('Escape')) pick = 'ok';
        if (p.justPressed) for (const b of B) if (D.kit.hit(b, p)) pick = b.id; if (!pick) return;
        if (pick === 'yes') S.join(this.st, this.t.gen, this.st.faction); if (pick === 'no') S.decline(this.st, this.t.gen, this.st.faction); if (D.kit.sfx) D.kit.sfx('ui_click'); this.done = true;
      }
      draw(ctx, input) {
        const K = D.kit, t = this.t, grow = t.type === 'grow', x = W / 2 - 430, w = 860; ctx.fillStyle = 'rgba(5,6,9,.76)'; ctx.fillRect(0, 0, W, H); K.frame(ctx, x, 170, w, 470);
        const [jp, en] = this.head(); K.txt(ctx, jp, W / 2, 192, { font: `600 32px ${F}`, color: '#ffe7ae', align: 'center' }); K.txt(ctx, en, W / 2, 234, { font: '15px "Segoe UI", sans-serif', color: '#b9a478', align: 'center' });
        if (grow) {
          t.list.slice(0, 5).forEach((r, i) => { const y = 262 + i * 58, g = GEN[r.id]; ctx.fillStyle = 'rgba(255,240,208,.05)'; ctx.fillRect(x + 30, y, w - 60, 52); K.portrait(ctx, g, x + 62, y + 26, 22); K.txt(ctx, g.jp, x + 100, y + 8, { font: `600 18px ${F}`, color: '#fff3d3' }); K.txt(ctx, `武名 ${'★'.repeat(r.lv)}${'☆'.repeat(LV.length - r.lv)}${r.title ? '　' + r.title : ''}`, x + 100, y + 32, { font: `15px ${F}`, color: '#ffd977' });
            if (r.learn) K.txt(ctx, `得意技　${r.learn}`, x + w - 50, y + 30, { font: `600 16px ${F}`, color: '#ffb877', align: 'right' }); K.txt(ctx, r.ups.map(([k, a, b]) => `${STAT[k]} ${a} → ${b}`).join('　'), x + w - 50, y + (r.learn ? 6 : 16), { font: `600 18px ${F}`, color: '#8fe3c4', align: 'right' }); });
        } else {
          const g = GEN[t.gen], f = GEN[t.foe], two = !!f; K.portrait(ctx, g, two ? W / 2 - 290 : W / 2, 340, 78); K.txt(ctx, g.jp, two ? W / 2 - 290 : W / 2, 428, { font: `600 19px ${F}`, color: '#fff3d3', align: 'center' });
          if (two) { K.portrait(ctx, f, W / 2 + 290, 340, 78); K.txt(ctx, f.jp, W / 2 + 290, 428, { font: `600 19px ${F}`, color: '#fff3d3', align: 'center' }); K.txt(ctx, { heir: '仇', join: '恩', done: '討' }[t.type], W / 2, 290, { font: `700 84px ${F}`, color: t.type === 'join' ? '#8fe3c4' : '#d8543f', align: 'center' }); }
          this.lines().forEach((s, i) => K.txt(ctx, s, W / 2, 476 + i * 30, { font: `17px ${F}`, color: '#f0e6d0', align: 'center' }));
        }
        this.buttons().forEach((b, i, A) => { K.button(ctx, b, K.hit(b, input.pointer)); if (A.length > 1 && i === this.focus) { ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 2; ctx.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6); } });
      }
    }
    S.Tale = Tale; return S;
  }
  root.GENPEI_SAGA = { HEIRS, KIN, make };
})(typeof window === 'undefined' ? globalThis : window);
