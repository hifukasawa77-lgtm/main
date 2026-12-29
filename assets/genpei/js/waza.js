/* 源平争乱記 — 将の得意技
 *   武将は一人に一つ、得意技を持つ。武名1で会得し（名高い将は初めから）、武名3で冴え、武名5で一合戦に二度使える
 *   合戦: 攻めの技（遠矢・駆け・薙ぎ）は攻撃の代わり。助けの技は、使ってもその隊はまだ動ける。敵も同じ規則で使う
 *   一騎打ち: 奥義がその将の技になり、型ごとの強みが付く（duel.js が PERK を見る）
 * 規則は合戦 b と隊 u だけを書き換える。乱数は b.rng だけを使う */
(function (root) {
  'use strict';
  /* 型。aim=敵を選ぶ  act=攻撃の代わり（使うとその隊は動き終わる） */
  const KIND = {
    ya: { jp: '遠矢', en: 'Long Shot', aim: true, act: true, tip: '5マス先まで射抜く。林も越える' }, kake: { jp: '駆け', en: 'Charge', aim: true, act: true, tip: '離れた敵へ駆け込み、強く攻める' },
    nagi: { jp: '薙ぎ', en: 'Sweep', act: true, tip: 'となりの敵を、まとめて攻める' }, hakari: { jp: '計略', en: 'Ruse', aim: true, tip: '4マス内の敵を惑わせ、1合動けなくする' },
    kobu: { jp: '鼓舞', en: 'Rally', tip: '2マス内の味方の士気を上げる' }, mamori: { jp: '守り', en: 'Guard', tip: '自分ととなりの味方の損害を減らす' },
    saihai: { jp: '采配', en: 'Command', tip: 'となりの動き終えた味方が、もう一度動ける' }, shio: { jp: '潮読み', en: 'Tide Sense', tip: '海なら味方みな順潮。陸なら足が速まる' },
  };
  /* 一騎打ちでの強み */
  const PERK = { ya: '矢合わせの当たりが広い', kake: '奥義の威力が高い', nagi: '太刀の傷が深い', hakari: '相手の気配を読みやすい', kobu: '倒れかけると一度持ち直し、組討ちでも粘る', mamori: '受ける傷が浅く、組討ちでも粘る', saihai: '気合が早く満ち、組討ちでも押す', shio: '組討ちに強い' };
  const W = {
    taira_kiyomori: ['saihai', '福原の大号令'], taira_munemori: ['mamori', '一門の囲い'], taira_tomomori: ['shio', '彦島の潮見'], taira_shigehira: ['hakari', '南都の焔'], taira_koremori: ['kobu', '青海波の舞'], taira_noritsune: ['ya', '王城一の強弓'], taira_tadanori: ['kake', '薩摩守の早業'], taira_atsumori: ['kobu', '青葉の笛'], taira_tokitada: ['hakari', '平関白の口入れ'],
    ito_tadakiyo: ['mamori', '侍大将の陣構え'], moritoshi: ['nagi', '二十人力'], taguchi_shigeyoshi: ['shio', '阿波水軍'], harada_tanenao: ['mamori', '大宰府の備え'], saito_sanemori: ['kobu', '白髪を染めて'], kikuchi_takanao: ['kobu', '鎮西の旗揚げ'], jo_sukemochi: ['kake', '越後の大軍'], satake_hideyoshi: ['mamori', '金砂の山城'],
    minamoto_yoritomo: ['saihai', '鎌倉殿の下知'], minamoto_yoshitsune: ['kake', '鵯越の逆落とし'], minamoto_noriyori: ['mamori', '大手の本陣'], hojo_tokimasa: ['hakari', '伊豆の深謀'], hojo_yoshitoki: ['hakari', '静かなる謀'], kajiwara_kagetoki: ['kake', '梶原の二度の駆け'], hatakeyama_shigetada: ['nagi', '坂東一の大力'], wada_yoshimori: ['ya', '和田の遠矢'],
    miura_yoshizumi: ['mamori', '衣笠の守り'], chiba_tsunetane: ['kobu', '千葉六党の旗'], kazusa_hirotsune: ['kake', '二万騎の押し'], doi_sanehira: ['saihai', '山中の案内'], sasaki_takatsuna: ['kake', '宇治川の先陣'], kumagai_naozane: ['kake', '一番乗り'], nasu_yoichi: ['ya', '扇の的'], musashibo_benkei: ['nagi', '七つ道具'], adachi_morinaga: ['kobu', '流人の頃よりの忠'],
    minamoto_yukiie: ['hakari', '令旨の使い'], kono_michinobu: ['shio', '伊予の河野水軍'], ogata_koreyoshi: ['shio', '豊後の船寄せ'], minamoto_yoshinaka: ['hakari', '火牛の計'], tomoe_gozen: ['nagi', '一人当千'], imai_kanehira: ['mamori', '粟津の殿'], higuchi_kanemitsu: ['kake', '搦手まわり'], nenoi_yukichika: ['ya', '佐久の弓勢'],
    takeda_nobuyoshi: ['hakari', '富士川の夜討ち'], ichijo_tadayori: ['kake', '甲斐の騎馬'], yasuda_yoshisada: ['saihai', '遠江の備え'], fujiwara_hidehira: ['saihai', '北方の王者'], fujiwara_yasuhira: ['mamori', '平泉の守り'], fujiwara_kunihira: ['mamori', '阿津賀志の防塁'], sato_tsugunobu: ['mamori', '主の矢面'], sato_tadanobu: ['nagi', '吉野の身代わり'],
    kumagai_naoie: ['kake', '父と先陣'], wada_tsunemori: ['ya', '相伝の強弓'], miura_yoshimura: ['hakari', '底知れぬ知恵'], chiba_tanemasa: ['kobu', '月星の旗'], kazusa_yoshitsune: ['kake', '父の遺した騎馬'], doi_tohira: ['saihai', '浜の舟支度'], kajiwara_kagesue: ['kake', '磨墨の駆け'], sasaki_moritsuna: ['shio', '藤戸の渡り'], taira_tomoakira: ['mamori', '父を逃がす盾'],
    ito_kagekiyo: ['nagi', '錣引き'], etchu_moritsugi: ['nagi', '越中次郎の大太刀'], taguchi_noriyoshi: ['shio', '阿波の船団'], takeda_nobumitsu: ['ya', '弓馬四天王'], tate_chikatada: ['nagi', '四天王の太刀'], saito_sanesada: ['mamori', '若君を守る'],
  };
  /* 名高い将。初めから会得している */
  const FAMED = new Set(['taira_kiyomori', 'taira_tomomori', 'taira_noritsune', 'minamoto_yoritomo', 'minamoto_yoshitsune', 'nasu_yoichi', 'musashibo_benkei', 'minamoto_yoshinaka', 'tomoe_gozen', 'takeda_nobuyoshi', 'fujiwara_hidehira']);
  const R = { ya: 1.0, yaRange: 5, kake: 1.5, kakeMove: 2, nagi: 1.0, keen: 1.2, hurt: { ya: 5, kake: 12, nagi: 8, hakari: 18 }, hakariRange: 4, kobu: 18, kobuRange: 2, mamori: 0.4, mamoriKeen: 0.5, haste: 3, twice: 5, keenAt: 3, duelEdge: 8, xp: 6 };
  const known = (id, lv) => !!W[id] && (lv >= 1 || FAMED.has(id));
  const of = (id) => (W[id] ? { kind: W[id][0], jp: W[id][1], ...{ type: KIND[W[id][0]].jp, en: KIND[W[id][0]].en, tip: KIND[W[id][0]].tip, perk: PERK[W[id][0]] } } : null);
  /* 武名が a から b へ上がったとき、技に起きたこと */
  const note = (id, a, b) => { if (!W[id]) return ''; const n = `「${W[id][1]}」`; if (!known(id, a) && known(id, b)) return `会得${n}`; if (a < R.twice && b >= R.twice) return `${n}を二度使える`; if (a < R.keenAt && b >= R.keenAt) return `${n}が冴える`; return ''; };

  function make(D) {
    const { hexDistance, hexNeighbors, RULE, SAGA, GEN } = D, S = { R, KIND, PERK, LIST: W, FAMED, of, known, note }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), B = () => D.battle();
    S.level = (st, id) => { const g = SAGA.grown(st, id); return g ? g.lv : 0; };
    S.text = (st, id) => { const w = of(id), lv = S.level(st, id); return w ? { ...w, lv, on: known(id, lv), keen: lv >= R.keenAt, uses: lv >= R.twice ? 2 : 1 } : null; };
    /* 出陣の支度 */
    S.arm = (st, u) => { const w = u.gen ? S.text(st, u.gen) : null; u.waza = w && w.on ? { id: u.gen, kind: w.kind, jp: w.jp, keen: w.keen, left: w.uses } : null; };
    /* いま使える技。将が討たれれば技も消える */
    S.ready = (u) => (u && u.waza && u.waza.left > 0 && u.gen === u.waza.id && u.troops > 0 && !(u.injured > 0) ? u.waza : null);
    /* 効き目が続く合。城方の番は合の終わりなので、次の合の寄手の番まで効かせる */
    const until = (b, u) => b.round + (u.side === 'def' ? 1 : 0), foes = (b, u) => b.units.filter((x) => x.side !== u.side && x.troops > 0), mates = (b, u, n) => b.units.filter((x) => x.side === u.side && x.troops > 0 && hexDistance(u, x) <= n);
    S.guard = (b, u) => (u.guard && u.guard.to >= b.round ? 1 - u.guard.k : 1); S.haste = (b, u) => (u.haste && u.haste.to >= b.round ? u.haste.n : 0); S.tide = (b, u) => !!u.fair && u.fair >= b.round; S.dazed = (b, u) => u.dazed === b.round;
    /* 駆け込む先。いまの場所か、少し余計に動ける範囲から、敵のとなりを選ぶ */
    const landing = (b, u, reach, t) => (hexDistance(u, t) === 1 ? { hx: u.hx, hy: u.hy } : hexNeighbors(t.hx, t.hy).filter((n) => reach.has(`${n.hx},${n.hy}`)).sort((p, q) => reach.get(`${p.hx},${p.hy}`) - reach.get(`${q.hx},${q.hy}`))[0] || null);
    const wide = (b, u) => { const k = u.haste, h = S.haste(b, u); u.haste = { to: b.round, n: h + R.kakeMove }; const r = B().reachable(b, u); u.haste = k; return r; };
    S.targets = (b, u) => { const w = S.ready(u); if (!w) return []; const F = foes(b, u);
      if (w.kind === 'ya') return F.filter((t) => hexDistance(u, t) <= R.yaRange); if (w.kind === 'hakari') return F.filter((t) => hexDistance(u, t) <= R.hakariRange); if (w.kind === 'nagi') return F.filter((t) => hexDistance(u, t) === 1);
      if (w.kind === 'kake') { const r = wide(b, u); return F.filter((t) => landing(b, u, r, t)); } return []; };
    /* 使えるか。使えないなら、わけを返す */
    S.can = (b, u) => { const w = S.ready(u); if (!w) return { ok: false, why: u && u.waza && u.waza.left <= 0 ? 'この戦では、もう使った' : u && u.injured > 0 ? '手負いでは使えない' : '得意技をまだ会得していない' };
      if (w.kind === 'saihai') return mates(b, u, 1).some((x) => x !== u && x.acted && !S.dazed(b, x)) ? { ok: true } : { ok: false, why: '動き終えた味方が、となりにいない' };
      if (KIND[w.kind].aim || w.kind === 'nagi') return S.targets(b, u).length ? { ok: true } : { ok: false, why: '技の届く敵がいない' }; return { ok: true }; };
    /* 技の損害。得手の間合いで打つので、兵種の間合いの不利を受けない */
    S.power = (b, u, t, w, at) => { const me = at ? { ...u, hx: at.hx, hy: at.hy } : u, d = hexDistance(me, t), T = D.TROOPS[u.type], dist = u.type === 'kisha' ? RULE.battle.kishaRange[Math.min(3, d)] || 0.7 : d > 1 ? 1 : T.melee; return Math.max(1, Math.round(B().damage(b, me, t) / dist * R[w.kind] * (w.keen ? R.keen : 1))); };
    /* 使う。返り値 {w, u, hits:[{to,dmg,d}], helped:[隊], again:[隊], moved} */
    S.cast = (b, u, t) => {
      const w = S.ready(u), c = S.can(b, u); if (!w || !c.ok || (KIND[w.kind].aim && !S.targets(b, u).includes(t))) return null; const r = { w, u, hits: [], helped: [], again: [], moved: false, from: { hx: u.hx, hy: u.hy } }, name = GEN[u.gen].jp;
      const hit = (x) => { const dmg = S.power(b, u, x, w), d = hexDistance(u, x); r.hits.push({ to: x, dmg, d }); B().applyHit(b, u, x, dmg); if (x.troops > 0) x.morale = clamp(x.morale - R.hurt[w.kind], 0, 100); };
      if (w.kind === 'kake') { const at = landing(b, u, wide(b, u), t); r.moved = at.hx !== u.hx || at.hy !== u.hy; u.hx = at.hx; u.hy = at.hy; hit(t); } else if (w.kind === 'ya') hit(t); else if (w.kind === 'nagi') S.targets(b, u).forEach(hit);
      else if (w.kind === 'hakari') { t.morale = clamp(t.morale - R.hurt.hakari * (w.keen ? R.keen : 1), 0, 100); t.dazed = until(b, u); r.helped = [t]; }
      else if (w.kind === 'kobu') { r.helped = mates(b, u, R.kobuRange); for (const x of r.helped) x.morale = clamp(x.morale + R.kobu * (w.keen ? R.keen : 1), 0, 100); }
      else if (w.kind === 'mamori') { r.helped = mates(b, u, 1); for (const x of r.helped) x.guard = { to: until(b, u), k: w.keen ? R.mamoriKeen : R.mamori }; }
      else if (w.kind === 'saihai') { r.again = mates(b, u, 1).filter((x) => x !== u && x.acted && !S.dazed(b, x)).sort((p, q) => q.troops - p.troops).slice(0, w.keen ? 2 : 1); for (const x of r.again) x.acted = false; r.helped = r.again; }
      else if (w.kind === 'shio') { const sea = b.mode === 'naval'; r.helped = sea ? mates(b, u, 99) : mates(b, u, 1); for (const x of r.helped) { if (sea) x.fair = b.round; else x.haste = { to: b.round, n: R.haste + (w.keen ? 1 : 0) }; } }
      w.left--; if (KIND[w.kind].act) u.acted = true; SAGA.feat(u).waza = 1; b.log.unshift(`${name}の得意技「${w.jp}」${r.hits.length ? `——${r.hits.reduce((s, h) => s + h.dmg, 0)}の損害` : `——${{ hakari: `${t ? B().label(t) : ""}は惑い、動けない`, kobu: '味方の意気が上がる', mamori: '守りが固まる', saihai: '味方がもう一度動く', shio: b.mode === 'naval' ? '潮を味方につけた' : '足が速まる' }[w.kind]}`}`); return r;
    };
    /* 合が改まったとき、惑わされた隊は動けないまま始まる */
    S.turn = (b) => { for (const u of b.units) if (S.dazed(b, u)) u.acted = true; };
    /* 敵の使いどころ。使わないなら null */
    S.ai = (b, u) => {
      const w = S.ready(u); if (!w || !S.can(b, u).ok) return null; const T = S.targets(b, u), near = foes(b, u).some((t) => hexDistance(u, t) <= 3), top = (f) => T.slice().sort((p, q) => f(q) - f(p))[0];
      if (w.kind === 'ya' || w.kind === 'kake') return S.cast(b, u, top((t) => Math.min(t.troops, u.troops) + (t.gen ? 50 : 0))); if (w.kind === 'nagi') return T.length > 1 || b.round >= 4 ? S.cast(b, u) : null; if (w.kind === 'hakari') return S.cast(b, u, top((t) => t.troops));
      if (w.kind === 'kobu') return mates(b, u, R.kobuRange).some((x) => x.morale < 72) ? S.cast(b, u) : null; if (w.kind === 'mamori') return near ? S.cast(b, u) : null; if (w.kind === 'saihai') return near || b.round >= 3 ? S.cast(b, u) : null; return b.mode === 'naval' && B().withTide(b, u) < 0 ? S.cast(b, u) : null;
    };
    /* 一騎打ちへ渡す札 */
    S.duel = (u) => (u && u.waza && u.gen === u.waza.id ? { kind: u.waza.kind, jp: u.waza.jp, perk: PERK[u.waza.kind] } : null);
    S.duelEdge = (u) => (S.duel(u) ? R.duelEdge : 0);
    return S;
  }
  root.GENPEI_WAZA = { KIND, PERK, LIST: W, FAMED, R, of, known, note, make };
})(typeof window === 'undefined' ? globalThis : window);
