#!/usr/bin/env node
/*
 * verify-mahjong.mjs — mahjong.html（AI麻雀）の必須チェック
 *
 * 旧版は「起動して例外0件」のまま、カンをするとゲームが止まり、風牌や四喜和が役にならず、
 * 強い AI が山の残りを直接のぞいていた。どれも起動検査では見えない。
 *   A. ルール（Node だけ）: 役・符・点・フリテン・カン・槍槓・喰い替え・ダブロン・流局・自動対局
 *   B. AI が見えない牌を使っていない（山と他家の手を入れ替えても同じ手を選ぶ）
 *   C. 画面（実ブラウザ）: 描画・マウス/キー/タッチ・待った・続きから・壊れた保存・画面幅・外部通信なし
 *
 * 使い方: node scripts/verify-mahjong.mjs [--inject] [--core-only]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
const FILES = { core: 'assets/js/mahjong/core.js', ai: 'assets/js/mahjong/ai.js', view: 'assets/js/mahjong/view.js', game: 'assets/js/mahjong/game.js', html: 'mahjong.html' };
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n')]));

// [名前, ❌ になるべき検査, ファイル, 元, 置き換え]
const FAULTS = [
  ['字牌と数牌の計算の控えが混ざる', '計算の順番', 'core', 'len === 7 ? 25 : 0', 'len === 7 ? 1 : 0'],
  ['カンの後に牌を引かない', '暗槓', 'core', 'S.hands[S.turn].push(id); S.drawn = id; S.rinshan = true;', 'S.drawn = id; S.rinshan = true;'],
  ['フリテンでもロンできる', '自分の河にある牌', 'core', 'if (w.includes(t) && !furiten(S, q, w))', 'if (w.includes(t))'],
  ['見逃してもフリテンにならない', '見逃した', 'core', 'else S.tempF[q] = true; }', '}'],
  ['槍槓できない', '槍槓', 'core', "S.last = { p, id: mine[0], kakan: true }; S.phase = 'react'; return S;", 'S.kans++; return rinshan(S);'],
  ['喰い替えできる', '喰い替え', 'core', '!S.kuikae.includes(ty(id))', 'true'],
  ['流局の聴牌料が合わない', '聴牌料', 'core', 'pot / k : -pot / (S.n - k)', 'pot / k : -pot / S.n'],
  ['ロンされた宣言牌で棒が出る', '宣言牌', 'core', "// リーチ宣言牌でロンされたら、リーチは成立しない（棒は出ない）\n    S.pend = null;", 'if (S.pend) { S.scores[S.pend.p] -= 1000; S.pend = null; }'],
  ['赤ドラを数えない', '赤ドラ', 'core', 'red: S.red ? every', 'red: false ? every'],
  ['重複した牌の保存を通す', '保存データ', 'core', 'new Set(all).size !== all.length', 'false'],
  ['AI が他家の手をのぞく', '見えない牌', 'ai', 'const c = counts(S.hands[p].map(ty));\n', 'const c = counts(S.hands[p].map(ty)); for (const h of S.hands) for (const i of h) c[ty(i)]++;\n'],
  ['AI が山の残りをのぞく', '見えない牌', 'ai', 'for (const id of MJ.doraTiles(S)) c[ty(id)]++;', 'for (const id of S.wall.slice(100)) c[ty(id)]++;'],
  ['助言に null と出る', '「null」', 'game', '.filter(x => x != null && x !== false)', '', '操作'],
  ['待ったで戻らない', '待った', 'game', 'S = JSON.parse(s); meta.undo = 1;', 'meta.undo = 1;', '操作'],
  ['途中を保存しない', '続きから', 'game', 'const save = () => store.set(KEY.save, { S, meta });', 'const save = () => {};', '続きから'],
  ['保存の相手の名前を確かめない', '壊れた保存', 'game', '|| !m.cast.slice(1).every(k => Object.hasOwn(CAST, k))', '', '壊れた保存'],
  ['キーで捨てられない', 'キー', 'game', "e.preventDefault(); choose(view.ui.sel); }", 'e.preventDefault(); }', '操作'],
  ['1回触れただけで捨てる', 'タッチ', 'game', "e.pointerType === 'mouse' || view.ui.sel === i", 'true', 'スマホ'],
  ['指を離すと選択が外れる', 'タッチ', 'game', "if (e.pointerType === 'mouse' && S", 'if (S', 'スマホ'],
  ['牌の絵が出ない', '404', 'view', "tiles.webp", 'tilez.webp', '続きから'],
  ['スマホで横にはみ出す', '画面幅', 'html', '.menu small{display:none}#dora{padding:3px 6px}', '#dora{padding:3px 6px}', 'スマホ'],
  ['相手の札とボタンが重なる', '重ならない', 'html', '.menu small{display:block;font-size:10px;line-height:1.1}', '', '重なり'],
  ['掛け声が別の言葉になる', '4人×6語', 'game', 'slot: .7', 'slot: .6', '掛け声'],
  ['相手の掛け声が鳴らない', '相手のリーチ', 'game', "audio.call(q, w);", '', '掛け声'],
  ['声の表記を消す', '表記', 'html', 'VOICEVOX:麒ヶ島宗麟（玄斎）', '玄斎', '掛け声'],
  ['止まっていても描き続ける', '描き直しが止まる', 'view', 'if (this.anims.length || this.fx.length || this.dirty) this.touch();', 'this.touch();', '操作'],
];

/* ── 局面を作る ── */
const parse = s => { const o = []; for (const m of s.matchAll(/([0-9]+)([mpsz])/g)) for (const d of m[1]) o.push(d === '0' ? -1 - 'mps'.indexOf(m[2]) : 'mpsz'.indexOf(m[2]) * 9 + +d - 1); return o; };
/** 手牌・ツモ順・ドラ表示を指定して配る（席0が親）。0m/0p/0s は赤5。指定の無い牌は残りから埋める */
function deal(MJ, { hands = [], draws = '', dora = '', n = 4, ...rest }) {
  const S = MJ.newMatch({ seed: 7, n }), free = new Set(Array.from({ length: 136 }, (_, i) => i)), red = MJ.RED;
  const take = t => { const id = t < 0 ? red[-1 - t] : [...free].find(i => i >> 2 === t && !red.includes(i)); if (id === undefined || !free.delete(id)) throw Error('牌が足りない ' + t); return id; };
  const H = Array.from({ length: n }, (_, p) => parse(hands[p] || '').map(take)), D = parse(draws).map(take), X = parse(dora).map(take), pool = [...free].sort((a, b) => (a * 53) % 136 - (b * 53) % 136), any = () => pool.pop();
  for (const h of H) while (h.length < 13) h.push(any());
  const w = []; for (let r = 0; r < 3; r++) for (const h of H) w.push(...h.slice(r * 4, r * 4 + 4)); for (const h of H) w.push(h[12]); w.push(...D);
  while (w.length < 136) w.push(null); if (X.length) w[130] = X[0]; for (let i = 0; i < 136; i++) if (w[i] === null) w[i] = any();
  S.dealer = S.first = 0; S.hand = 0; MJ.startHand(S, w); return Object.assign(S, rest);
}
const load = src => { const window = {}; new Function('window', 'module', src.core)(window); new Function('window', 'module', src.ai)(window); return window; };

/* ── A・B: ルールと AI ── */
function core(src, games = true) {
  const out = [], ok = (n, c, d = '') => out.push([n, !!c, String(d)]); const { MJ, MJAI: AI } = load(src), T = s => parse(s)[0];
  const test = (n, f) => { try { f(); } catch (e) { ok(n + '（例外）', false, e.message); } };
  const id = (S, p, s) => S.hands[p].find(i => i >> 2 === T(s)), cut = (S, s, o = {}) => MJ.act(S, { type: 'discard', id: id(S, S.turn, s), ...o });

  // 役・符・翻（手計算の値）
  const YAKU = [
    ['234m456p678s34599s', '5s', {}, '平和 断么九?', 1, 30], ['234m456p678s34599s', '5s', { tsumo: true }, '門前清自摸和 平和', 2, 20], ['234m456p678s34599s', '4s', { riichi: 1 }, '立直', 1, 40],
    ['223344m667788p55s', '5s', {}, '二盃口', 4, 40], ['19m19p19s12345677z', '7z', {}, '国士無双', 13], ['111222333m44455p', '5p', { tsumo: true }, '四暗刻', 13],
    ['1112345678999m5m', '5m', {}, '九蓮宝燈', 13], ['22334455667788p', '8p', { riichi: 1 }, '清一色', 12], ['113355m7799p1155z', '5z', {}, '七対子', 2, 25],
    ['111222333z44z234m', '2m', {}, '小四喜', 13], ['111222333444z55m', '5m', {}, '大四喜', 13], ['22334466888s666z', '6z', {}, '緑一色', 13],
    ['234m234p234s67899m', '9m', {}, '三色同順', 2], ['123456789m23499p', '4p', {}, '一気通貫', 3],
  ];
  test('役と符', () => {
    for (const [h, w, o, name, han, fu] of YAKU) { const r = MJ.evaluate({ hand: parse(h), win: T(w), seat: 28, round: 27, melds: [], ...o }), ys = r ? r.yaku.map(y => y.name) : []; const need = name.split(' ').filter(x => !x.endsWith('?')); ok(`役と符: ${h} → ${need.join('・')}`, r && need.every(x => ys.includes(x)) && (han === 13 ? r.base >= 8000 : r.han === han) && (fu === undefined || r.fu === fu), r ? `${ys.join('・')} ${r.han}翻${r.fu}符` : 'あがりにならない'); }
    ok('役が無い手はあがれない', !MJ.evaluate({ hand: parse('456m99s'), win: T('4m'), seat: 28, round: 27, melds: [{ type: 'chi', t: 0 }, { type: 'pon', t: 13 }, { type: 'chi', t: 20 }] }));
    ok('自風・場風が役になる', ['東', '南'].every((_, i) => MJ.evaluate({ hand: parse(`${i + 1}${i + 1}${i + 1}z456m99s`), win: T('4m'), seat: 28, round: 27, melds: [{ type: 'chi', t: 0 }, { type: 'chi', t: 20 }] })?.han === 1));
  });
  test('計算の順番', () => {
    // 色ごとの控えは全部の手で共用なので、鍵が重なると「先にどの手を計算したか」で向聴数が変わる
    const c = s => MJ.counts(parse(s)), a = load(src).MJ, b = load(src).MJ, h = c('2345m678p123s777z'); b.shantenStd(c('123m456p7899s123z')); let bad = a.shantenStd(h) === 0 && b.shantenStd(h) === 0 ? 0 : 1;
    const three = MJ.counts([]), keys = []; for (let v = 0; v < 5 ** 7; v += 7) { const z = three.slice(); let x = v, n = 0; for (let i = 0; i < 7; i++) { z[27 + i] = x % 5; n += x % 5; x = x / 5 | 0; } if (n <= 14) keys.push(z); }
    const warm = load(src).MJ, S = MJ.newMatch({ seed: 5 }), hands = Array.from({ length: 300 }, () => { const w = Array.from({ length: 136 }, (_, i) => i); for (let i = 135; i > 0; i--) { const j = Math.floor(MJ.rnd(S) * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; } return MJ.counts(w.slice(0, 13).map(i => (i >> 2) % 9 + (i % 3) * 9).filter((t, i, l) => l.slice(0, i).filter(x => x === t).length < 4)); });
    const cold = load(src).MJ, want = hands.map(x => cold.shantenStd(x)); for (const z of keys) warm.shantenStd(z); hands.forEach((x, i) => { if (warm.shantenStd(x) !== want[i]) bad++; });
    ok('計算の順番で向聴数が変わらない', !bad, `食い違い${bad}`);
  });
  test('暗槓', () => {
    const S = deal(MJ, { hands: ['1111m234p567s999s'], draws: '5z' }), L = MJ.legal(S); ok('暗槓を選べる', L.ankan.includes(0), L.ankan); MJ.act(S, { type: 'ankan', t: 0 });
    ok('暗槓のあと嶺上牌を引いて続けられる', S.phase === 'act' && S.turn === 0 && S.hands[0].length === 11 && S.drawn === S.wall[135] && S.hands[0].includes(S.drawn), `${S.phase} 手${S.hands[0].length}枚`); ok('暗槓でドラが増える', S.doras === 2, S.doras);
    MJ.act(S, { type: 'discard', id: S.drawn }); MJ.resolve(S, {}); ok('カンの後も次の人へ進む', S.turn === 1 && S.phase === 'act'); ok('カンした局面を保存から戻せる', MJ.revive(JSON.parse(JSON.stringify(S))));
  });
  test('フリテン', () => {
    // 席0は 3s・6s 待ち（6s を最初に自分で切る）
    const F = deal(MJ, { hands: ['234m456p23445s99p', '', '', ''], draws: '6s6s' }); cut(F, '6s'); MJ.resolve(F, {}); const w = MJ.waitsOf(F, 0); const six = F.drawn; ok('自分の河にある牌ではロンできない（フリテン）', w.includes(T('6s')) && F.turn === 1 && six >> 2 === T('6s') && (MJ.act(F, { type: 'discard', id: six }), !MJ.reactions(F)[0]?.ron), w);
    const G = deal(MJ, { hands: ['234m456p11145s99p', '', '', ''], draws: '1z6s6s2z' }); cut(G, '1z'); MJ.resolve(G, {}); MJ.act(G, { type: 'discard', id: G.drawn });
    G.riichi[0] = 1; const can = !!MJ.reactions(G)[0]?.ron; G.riichi[0] = 0; const yk = deal(MJ, { hands: ['234m456p23445s99p', '', '', ''], draws: '1z6s6s2z' }); cut(yk, '1z'); MJ.resolve(yk, {}); MJ.act(yk, { type: 'discard', id: yk.drawn }); const r1 = !!MJ.reactions(yk)[0]?.ron; MJ.resolve(yk, {}); MJ.act(yk, { type: 'discard', id: yk.drawn });
    ok('待ち牌をロンできる', can && r1, `${can} ${r1}`); ok('見逃した牌は、次に自分が捨てるまでロンできない', !MJ.reactions(yk)[0]?.ron && yk.tempF[0]);
  });
  test('槍槓', () => {
    const S = deal(MJ, { hands: ['55m234p567s99s123z', '34m234p567p678s22s'], draws: '5m' }), five = S.hands[0].filter(i => i >> 2 === 4), keep = five.slice(0, 3); // 5m を3枚ポンした形にする
    const four = [16, 17, 18, 19].find(i => !five.includes(i)); const own = S.hands.findIndex(h => h.includes(four)); if (own >= 0) { const o = S.hands[own], sw = S.wall[60]; o.splice(o.indexOf(four), 1, sw); }
    S.melds[0] = [{ type: 'pon', ids: keep, from: 3, called: keep[0] }]; S.hands[0] = S.hands[0].filter(i => !keep.includes(i)); S.hands[0] = S.hands[0].slice(0, 10).concat(four); S.drawn = four; S.calls = 1;
    MJ.act(S, { type: 'kakan', t: 4 }); const R = MJ.reactions(S)[1]; ok('加槓した牌を槍槓でロンできる', R?.ron?.yaku.some(y => y.name === '槍槓'), R?.ron?.yaku.map(y => y.name));
  });
  test('喰い替え', () => { const S = deal(MJ, { hands: ['3m1z2z3z4z5z', '12456m234p567s9s7z'], draws: '1z' }); cut(S, '3m'); const c = MJ.reactions(S)[1].chi; ok('チーの形を全部選べる', c.length === 3, c.length); MJ.resolve(S, { 1: { type: 'chi', ids: c.find(x => x.map(i => i >> 2).join() === '3,4' || x.map(i => i >> 2).sort((a, b) => a - b).join() === '3,4') } }); ok('喰い替え（同じ牌・反対側の牌）は捨てられない', S.turn === 1 && !MJ.legal(S).discards.some(i => [2, 5].includes(i >> 2)) && S.kuikae.includes(5), S.kuikae); });
  test('ダブロン', () => { const S = deal(MJ, { hands: ['9p1z2z3z4z', '23478m456p55s234s', '34578m234p66s567s', ''], draws: '6m' }); cut(S, '6m'); const R = MJ.reactions(S); ok('2人が同時にロンできる', R[1]?.ron && R[2]?.ron); MJ.resolve(S, { 1: { type: 'ron' }, 2: { type: 'ron' } }); ok('ダブロンで両方に支払う', S.result.wins.length === 2 && S.scores[0] < 25000 && S.scores.reduce((a, b) => a + b) === 100000, S.scores); });
  test('宣言牌', () => { const S = deal(MJ, { hands: ['234m456p678s9s99p6m', '23478m456p55s234s'], draws: '9s' }); const L = MJ.legal(S), i = id(S, 0, '6m'); ok('聴牌ならリーチできる', L.riichi.includes(i)); MJ.act(S, { type: 'discard', id: i, riichi: true }); const pts = MJ.reactions(S)[1].ron; MJ.resolve(S, { 1: { type: 'ron' } }); ok('ロンされた宣言牌ではリーチ棒を出さない', pts && S.scores[0] === 25000 - S.result.wins[0].points && S.sticks === 0, S.scores); });
  test('ドラ', () => { const S = deal(MJ, { hands: ['234m406p678s34s99p', '', '', ''], draws: '5s', dora: '8p', calls: 1 }), w = MJ.legal(S).tsumo, f = n => w?.yaku.find(y => y.name.startsWith(n))?.han; ok('赤ドラを1翻に数える', f('赤') === 1, w?.yaku.map(y => y.name + y.han)); ok('ドラ表示の次の牌を数える', f('ドラ') === 2); });
  test('聴牌料', () => { const S = deal(MJ, { hands: ['234m456p11145s99p'], draws: '1z' }); S.phase = 'react'; S.pos = 122; S.hands[0].splice(S.hands[0].indexOf(S.drawn), 1); S.last = { p: 3, id: 135, kakan: false }; for (const p of [1, 2, 3]) S.hands[p] = [0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 112, 116, 120].map(i => i + p); MJ.resolve(S, {}); ok('流局の聴牌料は合計3000点で釣り合う', S.result?.type === 'draw' && S.scores.join() === '28000,24000,24000,24000', S.scores); });
  test('保存データの検疫', () => {
    const S = MJ.newMatch({ seed: 3 }), bad = [o => { o.hands[0][0] = o.hands[1][0]; }, o => { o.scores[1] = '<img>'; }, o => { o.wall[3] = 999; }, o => { o.turn = 9; }, o => { delete o.rivers; }, o => { o.melds[0] = [{ type: 'x', ids: [] }]; }];
    ok('正しい保存データを戻せる', MJ.revive(JSON.parse(JSON.stringify(S)))); ok('壊れた保存データを受け付けない', [null, 1, 'x', {}, []].every(x => !MJ.revive(x)) && bad.every(f => { const o = JSON.parse(JSON.stringify(S)); f(o); return !MJ.revive(o); }));
  });
  // 見えない牌を入れ替えても、AI の選ぶ手は変わらない
  test('見えない牌', () => {
    let diff = 0, n = 0; for (let g = 0; g < 6; g++) { const S = MJ.newMatch({ seed: 900 + g, length: 'east' }); let k = 0; while (S.phase !== 'end' && k++ < 400) {
      const swap = p => { const o = JSON.parse(JSON.stringify(S)), dor = new Set(MJ.doraTiles(S)), slots = []; o.hands.forEach((h, q) => { if (q !== p) h.forEach((_, i) => slots.push([h, i])); }); for (let i = o.pos; i < 136; i++) if (!dor.has(o.wall[i])) slots.push([o.wall, i]); const v = slots.map(([a, i]) => a[i]); v.push(...v.splice(0, 17 + k % 23)); slots.forEach(([a, i], j) => { a[i] = v[j]; }); return o; }, rng = () => .5;
      if (S.phase === 'act') { const p = S.turn, a = AI.decide(S, p, 'even', 'hard', rng); if (k % 3 === 0) { n++; if (JSON.stringify(a) !== JSON.stringify(AI.decide(swap(p), p, 'even', 'hard', rng))) diff++; } MJ.act(S, a); }
      else { const R = MJ.reactions(S), ch = {}; for (const q in R) { const a = AI.answer(S, +q, R[q], 'speed', 'hard', rng); if (a) ch[q] = a; } MJ.resolve(S, ch); } } }
    ok('AI は見えない牌（山・他家の手）で手を変えない', n > 60 && !diff, `${n}局面で食い違い${diff}`);
  });
  if (games) test('自動対局', () => { let hands = 0, win = 0, bad = ''; for (const [g, n] of [[1, 4], [2, 4], [3, 4], [4, 2], [5, 2]]) { const S = MJ.newMatch({ seed: 40 + g, n, length: n === 2 ? 'half' : 'east' }), rng = () => MJ.rnd(S), P = ['even', 'speed', 'guard', 'value']; let k = 0; while (!S.over && !bad) { if (++k > 9000) bad = '終わらない';
      if (S.phase === 'act') MJ.act(S, AI.decide(S, S.turn, P[S.turn], 'normal', rng)); else if (S.phase === 'react') { const R = MJ.reactions(S), ch = {}; for (const q in R) { const a = AI.answer(S, +q, R[q], P[q], 'normal', rng); if (a) ch[q] = a; } MJ.resolve(S, ch); }
      else { hands++; if (S.result.type === 'win') win++; if (S.scores.reduce((a, b) => a + b) + S.sticks * 1000 !== n * 25000) bad = '点の合計がずれた'; if (!MJ.revive(JSON.parse(JSON.stringify(S)))) bad = '保存できない局面'; MJ.next(S); } } } ok('自動対局が最後まで進み、点の合計が合う', !bad && win > 3, bad || `${hands}局・あがり${win}`); });
  return out;
}

/* ── C: 画面 ── */
function serve(src) {
  const own = Object.fromEntries(Object.entries(FILES).map(([k, f]) => ['/' + f, src[k]]));
  return new Promise(res => { const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/favicon.ico') { r.writeHead(204); return r.end(); }
    if (own[u]) { r.writeHead(200, { 'content-type': MIME[path.extname(u)] }); return r.end(own[u]); } const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }); s.listen(0, '127.0.0.1', () => res(s)); });
}
async function launch() {
  const { chromium } = await import('playwright'); let last; const tries = process.env.CHROMIUM_PATH ? [{ executablePath: process.env.CHROMIUM_PATH }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  for (const t of tries) { try { return await chromium.launch(t); } catch (e) { last = e; } } throw last;
}
async function screen(browser, src, only) {
  const out = [], ok = (n, c, d = '') => out.push([n, !!c, String(d)]), srv = await serve(src), base = `http://127.0.0.1:${srv.address().port}`, errs = [], ext = [], { MJ } = load(SRC);
  const META = { level: 'normal', cast: [null, 'speed', 'guard', 'value'], undo: 0, auto: false };
  const open = async (o = {}, init) => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); }); p.on('request', r => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) ext.push(r.url()); });
    await p.addInitScript(() => { window.__MJ_TEST = true; window.__MJ_FAST = true; }); if (init) await p.addInitScript(init); await p.goto(base + '/mahjong.html'); await p.waitForSelector('#title[open]'); return p;
  };
  const step = async (n, f) => { if (only && n !== only) return; try { await f(); } catch (e) { ok(n, false, e.message.split('\n')[0]); } };
  const S0 = (o = {}) => deal(MJ, { hands: ['1111m234p567s999s', '', '', ''], draws: '5z', ...o }), begin = (p, S, m = META) => p.evaluate(([S, m]) => { window.MAHJONG.begin(S, m); }, [S, m]).then(() => p.waitForFunction(() => window.MAHJONG.pending));
  const st = p => p.evaluate(() => { const M = window.MAHJONG; return { river: M.S.rivers[0].map(x => x.id), hand: M.S.hands[0], phase: M.S.phase, kans: M.S.kans }; }), box = (p, i) => p.evaluate(i => { const b = window.MAHJONG.view.handBox.at(i); return { id: b.id, x: b.x + b.w / 2, y: b.y + b.h / 2, bottom: b.y + b.h, right: b.x + b.w }; }, i);

  await Promise.all([
    step('操作', async () => {
      const p = await open(); await begin(p, S0()); await p.waitForTimeout(500);
      const px = await p.evaluate(() => { const M = window.MAHJONG.view, c = M.cv, g = c.getContext('2d'), k = M.dpr, b = M.handBox[4], q = (x, y, w, h) => { const d = g.getImageData(x * k, y * k, Math.max(1, w * k), Math.max(1, h * k)).data; let s = [0, 0, 0], v = new Set(); for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; v.add((d[i] >> 5) + ',' + (d[i + 1] >> 5) + ',' + (d[i + 2] >> 5)); } return { a: s.map(x => x / (d.length / 4)), v: v.size }; }; return { felt: q(M.W * .5 - 60, M.H * .62, 120, 30), tile: q(b.x + 6, b.y + 10, b.w - 12, b.h - 20) }; });
      ok('卓の羅紗と牌の絵が描かれる', px.felt.a[1] > px.felt.a[0] + 15 && px.tile.a[0] > 120 && px.tile.v > 12, JSON.stringify(px));
      ok('画面に「null」「undefined」「NaN」が出ない', !/null|undefined|NaN/.test(await p.evaluate(() => document.querySelector('#stage').innerText)), await p.evaluate(() => document.querySelector('#hint').innerText.replace(/\s+/g, ' ')));
      const f0 = await p.evaluate(() => window.MAHJONG.view.frames); await p.waitForTimeout(500); const f1 = await p.evaluate(() => window.MAHJONG.view.frames); ok('動きが無いとき描き直しが止まる', f1 - f0 <= 2, `0.5秒で${f1 - f0}回`);
      await p.click('#acts .kan'); await p.waitForFunction(() => window.MAHJONG.pending?.kind === 'act' && window.MAHJONG.S.kans === 1); ok('カンのボタンで止まらず続く', (await st(p)).kans === 1);
      const b = await box(p, -1); await p.mouse.click(b.x, b.y); await p.waitForFunction(() => window.MAHJONG.S.rivers[0].length === 1); ok('マウスで選んだ牌を捨てる', (await st(p)).river[0] === b.id);
      await begin(p, S0()); const before = await st(p); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); const sel = await p.evaluate(() => window.MAHJONG.view.handBox[window.MAHJONG.view.ui.sel]?.id); await p.keyboard.press('Enter'); await p.waitForTimeout(150); let now = await st(p); ok('キーで選んだ牌を捨てる', now.river[0] === sel && sel !== undefined, `${sel} ${now.river}`);
      if (!now.river.length) { const b2 = await box(p, 0); await p.mouse.click(b2.x, b2.y); }
      await p.waitForFunction(() => window.MAHJONG.pending || window.MAHJONG.S.phase === 'end'); if ((await st(p)).phase !== 'end') { await p.click('#bUndo'); await p.waitForTimeout(250); now = await st(p); ok('待ったで捨てる前に戻る', !now.river.length && now.hand.join() === before.hand.join(), now.river); }
    }),
    step('続きから', async () => {
      const p = await open(); await begin(p, S0()); const a = await st(p);
      await p.reload(); await p.waitForSelector('#title[open]'); const has = await p.$('#btnResume'); if (has) { await has.click(); await p.waitForFunction(() => window.MAHJONG.pending); } ok('続きから、同じ手牌で再開する', has && (await st(p)).hand.join() === a.hand.join());
    }),
    step('壊れた保存', async () => {
      const S = S0(), evil = { level: 'normal', cast: [null, '<img src=x onerror=window.__x=1>', 'constructor', 'speed'] }; let bad = [];
      for (const v of ['{', '"x"', JSON.stringify({ S: {}, meta: {} }), JSON.stringify({ S, meta: evil })]) { const p = await open({}, `localStorage.setItem('mahjong_save_v2', ${JSON.stringify(v)}); localStorage.setItem('mahjong_opts_v2', '{"mode":"9","felt":5,"hint":"x"}'); localStorage.setItem('mahjong_stats_v1', '{"rank":"x","win":-3}');`); if (await p.$('#btnResume')) bad.push(v.slice(0, 20)); await p.click('#btnStart'); await p.waitForFunction(() => window.MAHJONG.pending, null, { timeout: 15000 }); if (await p.evaluate(() => window.__x)) bad.push('XSS'); await p.context().close(); }
      ok('壊れた保存データでも始められる', !bad.length, bad);
    }),
    step('あがり', async () => {
      const p = await open(); await begin(p, S0({ hands: ['234m406p678s34s99p'], draws: '5s', dora: '8p', calls: 1 })); await p.click('#acts .win'); await p.waitForSelector('#result[open]'); const t = await p.evaluate(() => document.querySelector('#result').innerText); ok('ツモのボタンで役と点が出る', /ツモ/.test(t) && /赤/.test(t) && /点/.test(t) && !/null|undefined|NaN/.test(t), t.replace(/\s+/g, ' ').slice(0, 80));
      await p.click('#result .go'); await p.waitForFunction(() => window.MAHJONG.S.hand === 2 && window.MAHJONG.S.phase !== 'end'); ok('次の局へ進む', true);
      // 2人・東風戦を「おまかせ」で最後まで
      await p.evaluate(() => { const M = window.MAHJONG; M.opt.mode = '2'; M.opt.length = 'east'; M.start(); M.toggleAuto(); }); const over = await p.evaluate(async () => { for (let i = 0; i < 1500; i++) { const M = window.MAHJONG; if (M.S.over) return true; const d = document.querySelector('#result'); if (d.open) d.querySelector('.go').click(); await new Promise(r => setTimeout(r, 12)); } return false; }); const res = await p.evaluate(() => document.querySelector('#result').innerText); ok('2人戦を最後まで打てる', over && /位でした/.test(res), res.replace(/\s+/g, ' ').slice(0, 60)); ok('おまかせの結果は戦績に入れない', await p.evaluate(() => window.MAHJONG.stat.games === 0));
    }),
    step('掛け声', async () => {
      const p = await open(); await p.mouse.click(5, 5);
      const v = await p.evaluate(async () => { const M = window.MAHJONG, bad = [], sig = new Set(), { slot, words, v } = M.VOICE, ac = new OfflineAudioContext(1, 1, 24000);
        for (const who of [...Object.values(M.CAST).filter(c => c.cv).map(c => c.img), 'you']) { const r = await fetch(`assets/mahjong-table/voice/${who}.wav?v=${v}`); if (!r.ok) { bad.push(`${who} ${r.status}`); continue; } const b = await ac.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0), n = Math.round(slot * b.sampleRate); if (Math.abs(d.length - n * words.length) > 2) bad.push(`${who} 枠の数`);
          words.forEach((w, i) => { const c = d.subarray(i * n, (i + 1) * n), e = Math.sqrt(c.reduce((a, x) => a + x * x, 0) / n), pk = c.reduce((a, x) => Math.max(a, Math.abs(x)), 0), tail = c.subarray(n - 240).reduce((a, x) => Math.max(a, Math.abs(x)), 0); if (e < .04 || pk > .99 || tail > .02) bad.push(`${who} ${w} 大きさ${e.toFixed(3)} 最大${pk.toFixed(2)} 末尾${tail.toFixed(3)}`); sig.add(e.toFixed(6)); }); }
        return { bad, kinds: sig.size, all: 4 * words.length }; });
      ok('掛け声: 4人×6語の音が入っていて、割れず、途中で切れない', !v.bad.length && v.kinds === v.all, `${v.kinds}/${v.all} ${v.bad.join(' / ')}`);
      const said = () => p.evaluate(() => window.MAHJONG.audio.said.splice(0).map(x => x.join(':')).join(' '));
      const go = async (S, k) => { await begin(p, S); await p.evaluate(() => window.MAHJONG.voices()); await said(); await p.click(k); };
      const S1 = S0({ hands: ['234m406p678s34s99p'], draws: '5s', dora: '8p', calls: 1 }); await go(S1, '#acts .win'); await p.waitForSelector('#result[open]'); const tsumo = await said();
      await p.evaluate(() => document.querySelector('#result').close()); await go(S0(), '#acts .kan'); await p.waitForTimeout(150); const kan = await said();
      ok('掛け声: ツモ・カンを、その人の声で言う', tsumo === 'you:ツモ' && /^you:カン/.test(kan), `${tsumo} / ${kan}`);
      // おまかせで何局か流し、画面の記録に出た掛け声と、鳴った声が同じ順・同じ人か
      const m = await p.evaluate(async () => { const M = window.MAHJONG; M.start(); await M.voices(); M.audio.said.length = 0; M.toggleAuto(); const NAME = { あなた: 'you', 颯: 'hayate', 玄斎: 'gensai', 豪: 'go' }, got = [], want = []; let seen = 0;
        const push = M.audio.said.push; M.audio.said.push = function (x) { got.push(x.join(':')); return push.call(this, x); };
        const brs = M.view.burst; M.view.burst = function (q, t, ...r) { want.push(`${q ? M.CAST[M.meta.cast[q]].img : 'you'}:${t}`); return brs.call(this, q, t, ...r); };
        for (let i = 0; i < 500 && !M.S.over; i++) { const d = document.querySelector('#result'); if (d.open) { if (++seen > 5) break; d.querySelector('.go').click(); } await new Promise(r => setTimeout(r, 10)); } return { got, want }; });
      ok('掛け声: 相手のリーチ・ポン・ロンなども、画面の文字と同じ人・同じ言葉で言う', m.want.length > 3 && m.got.join() === m.want.join() && m.want.some(x => !x.startsWith('you')), `${m.got.length}/${m.want.length} ${[...new Set(m.want)].join(' ')}`);
      const p2 = await open(); await p2.mouse.click(5, 5); await p2.evaluate(() => { window.MAHJONG.opt.voice = false; }); await begin(p2, S1); await p2.click('#acts .win'); await p2.waitForSelector('#result[open]'); ok('掛け声: 設定で切ると言わない', await p2.evaluate(() => window.MAHJONG.audio.said.length === 0));
      const txt = await p.evaluate(() => document.querySelector('.credit').textContent); ok('掛け声: 声の表記がある（利用条件）', ['九州そら', '麒ヶ島宗麟', '青山龍星', '玄野武宏'].every(x => txt.includes('VOICEVOX:' + x)), txt.slice(-90));
    }),
    step('重なり', async () => {
      const bad = []; for (const [w, h] of [[1920, 1080], [1440, 900], [1381, 800], [1380, 800], [1211, 908], [1100, 800], [1001, 760], [1000, 760], [941, 760], [940, 760], [844, 390], [768, 1024], [761, 700], [390, 844], [360, 640]]) for (const doras of [1, 5]) {
        const p = await open({ viewport: { width: w, height: h } }); await begin(p, { ...S0(), doras }); await p.waitForTimeout(100);
        bad.push(...(await p.evaluate(() => { const r = e => e.getBoundingClientRect(), out = [], bar = [...document.querySelectorAll('.home,#dora,.info,.menu button')], seats = [...document.querySelectorAll('.seat:not([hidden])')]; const hit = (a, b) => { const x = r(a), y = r(b); if (x.width && y.width && x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom) out.push(`${a.id || a.className || a.textContent}×${b.id || b.className || b.textContent}`); }; seats.forEach((s, i) => { bar.forEach(b => hit(s, b)); seats.slice(i + 1).forEach(q => hit(s, q)); }); bar.forEach((b, i) => bar.slice(i + 1).forEach(q => hit(b, q))); return out; })).map(x => `${w}×${h}・ドラ${doras}枚 ${x}`)); await p.context().close();
      }
      ok('相手の札と上のボタンが、どの窓の幅でも重ならない', !bad.length, bad.join(' / '));
    }),
    step('スマホ', async () => {
      for (const [n, w, h] of [['縦', 390, 844], ['小さい縦', 360, 640], ['横', 844, 390]]) {
        const p = await open({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); await begin(p, S0()); await p.waitForTimeout(150);
        const r = await p.evaluate(() => { const W = innerWidth, H = innerHeight, bad = []; if (document.documentElement.scrollWidth > W) bad.push('横スクロール'); for (const e of document.querySelectorAll('.bar button,.bar a,.seat:not([hidden]),#acts button,#hint')) { const b = e.getBoundingClientRect(); if (b.width && (b.left < 0 || b.right > W + .5 || b.top < -12 || b.bottom > H)) bad.push((e.id || e.className || e.textContent) + Math.round(b.right)); } const l = window.MAHJONG.view.handBox.at(-1); if (l.x + l.w > W || l.y + l.h > H) bad.push('手牌'); const s = document.querySelector('.side').getBoundingClientRect(); if (s.bottom > window.MAHJONG.view.handBox[0].y) bad.push('ボタンが手牌に重なる'); return bad; }); ok(`画面幅: ${n}（${w}×${h}）に全部収まる`, !r.length, r);
        if (n === '縦') { const b = await box(p, 5); await p.touchscreen.tap(b.x, b.y); await p.waitForTimeout(120); const one = (await st(p)).river.length; if (!one) await p.touchscreen.tap(b.x, b.y); await p.waitForTimeout(200); const two = (await st(p)).river; ok('タッチは1回で選び、2回目で捨てる', one === 0 && two[0] === b.id, `${one} ${two}`); }
        await p.context().close();
      }
    }),
  ]);
  ok('例外・404 が無い', !errs.length, errs.slice(0, 3).join(' / ')); ok('外部への通信が無い', !ext.length, ext.slice(0, 3)); srv.close(); return out;
}

const inject = process.argv.includes('--inject'), coreOnly = process.argv.includes('--core-only'); let fail = 0;
const log = (list, f) => { for (const [n, good, d] of list) { console.log(`${good ? '✅' : '❌'} ${n}${d && (!good || f) ? ` — ${d}` : ''}`); if (!good) fail++; } };
if (inject) {
  const browser = coreOnly ? null : await launch();
  const one = async ([name, expect, file, a, b, only]) => { const src = { ...SRC }; if (src[file].split(a).length !== 2) return [name, false, `注入先が1か所でない（${src[file].split(a).length - 1}）`]; src[file] = src[file].replace(a, () => b); const r = file === 'core' || file === 'ai' ? core(src, false) : await screen(browser, src, only), hit = r.filter(x => !x[1] && x[0].includes(expect)); return [name, hit.length > 0, hit[0]?.[0] || `落ちた検査: ${r.filter(x => !x[1]).map(x => x[0]).join('、') || 'なし'}`]; };
  const todo = FAULTS.filter(f => (!coreOnly || f[2] === 'core' || f[2] === 'ai')); for (let i = 0; i < todo.length; i += 3) log(await Promise.all(todo.slice(i, i + 3).map(one)), true); await browser?.close();
} else { log(core(SRC), true); if (!coreOnly) { const browser = await launch(); log(await screen(browser, SRC), true); await browser.close(); } }
console.log(fail ? `\n❌ ${fail}件` : '\n✅ すべて合格'); process.exit(fail ? 1 : 0);
