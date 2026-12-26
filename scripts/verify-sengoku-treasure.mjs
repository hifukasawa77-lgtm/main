#!/usr/bin/env node
/*
 * verify-sengoku-treasure.mjs — 戦国風雲記の家宝購入（買う→蔵→授与→保存）が正しく働くかを機械検査する
 *
 * 金と品の出入りがずれても例外は出ないため、実際の画面のボタンを押して数を突き合わせる。
 *
 * 使い方: node scripts/verify-sengoku-treasure.mjs [--inject] [--shot 保存先.png]
 *   --inject … 故障を仕込み、狙った検査が ✗ になることを確認する
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
// [名前, 置換元, 置換後, 落ちるべき検査番号]
const FAULTS = [
  ['買うと残りの棚が入れ替わる', 'if (o && o.turn===st.turn && Array.isArray(o.ids))', 'if (false)', 3],
  ['代金を払わない', 'd.gold-=cost; d.treasures=', 'd.treasures=', 3],
  ['金が足りなくても買える', "if (d.gold<cost){ this._flash('金が足りません（'+cost+'貫必要）', 'Not enough gold'); return; }\n    d.gold-=cost; d.treasures=", 'd.gold-=cost; d.treasures=', 4],
  ['授けても蔵に残る', '.filter(id=>id!==t.id); const g=', '; const g=', 5],
  ['蔵が空でも授けられる', 'return treasureStock(st).map(treasureById).reduce(', 'return TREASURE_ITEMS.reduce(', 1],
];

function serve(patch) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
      if (rel === 'favicon.ico') { res.writeHead(204); res.end(); return; }
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      if (patch && rel === 'sengoku.html') { res.end(patch(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'))); return; }
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}
async function launch() {
  const cands = [process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }, {}, { channel: 'chrome' }, { channel: 'msedge' }].filter(Boolean);
  let err; for (const o of cands) { try { return await chromium.launch(o); } catch (e) { err = e; } }
  throw err;
}

async function run(patch, quiet, shot) {
  const server = await serve(patch), browser = await launch(), failed = new Set(), pageErrors = [];
  const say = (n, ok, text, detail) => { if (!ok) failed.add(n); if (!quiet) console.log(`  ${ok ? '✓' : '✗'} ${n}. ${text}${!ok ? '\n      ' + JSON.stringify(detail) : ''}`); };
  try {
    const p = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    p.on('pageerror', e => pageErrors.push(String(e.message)));
    await p.goto(`http://127.0.0.1:${server.address().port}/sengoku.html`);
    await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 120000 });
    await p.evaluate(() => {
      const st = buildGameState(1560, 'oda', 'normal'); st.daimyo.oda.gold = 5000; game.changeScene(new MapScene(st));
      window.S = () => game.scene; window.D = () => S().state.daimyo.oda;
      // 画面のボタンを名前で探し、使える状態なら押す
      window.press = (re, nth = 0) => { const b = S()._overlayButtons().filter(x => re.test(x.jp || ''))[nth]; if (!b || b.on === false) return false; b.action(game); return true; };
      window.GEN = Object.keys(st.generals).find(g => st.generals[g].alive && st.generals[g].daimyo === 'oda' && !isPlayerLord(st, g));
    });

    const empty = await p.evaluate(() => { S().overlay = { type: 'retainerAction', gid: GEN }; return { stock: treasureStock(S().state).length, pressed: press(/^家宝授与/) }; });
    say(1, empty.stock === 0 && !empty.pressed, '蔵が空なら家宝を授けられない', empty);

    const shop = await p.evaluate(() => { const st = S().state, seq = st.rngSeq; S().overlay = { type: 'shonin' }; const open = press(/^家宝を見る/), a = treasureOffers(st).join(), b = treasureOffers(st).join();
      const sell = JSON.stringify(st.treasureOffers.ids); treasureOffers(st).push('x'); st.awardedTreasures = {}; const m = {};
      for (let t = 1; t <= 24; t++) { const c = JSON.parse(JSON.stringify(st)); c.turn += t; m[treasureOffers(c).join()] = 1; }
      return { open, type: S().overlay.type, a, b, n: a.split(',').length, uniq: new Set(a.split(',')).size, months: Object.keys(m).length, rng: seq === st.rngSeq, sell }; });
    say(2, shop.open && shop.type === 'treasureShop' && shop.a === shop.b && shop.n === 3 && shop.uniq === 3 && shop.months > 20 && shop.rng, '商人の画面から開け、品は月ごとに3点・月の中では変わらず・乱数列を進めない', shop);
    await p.waitForTimeout(1500);

    const buy = await p.evaluate(() => { const st = S().state, ids = [...treasureOffers(st)], cost = treasurePrice(treasureById(ids[1])), g0 = D().gold; const ok = press(/^買う/, 1);
      return { ok, paid: g0 - D().gold, cost, stock: treasureStock(st), id: ids[1], same: treasureOffers(st).join() === ids.join(), sold: S()._overlayButtons().filter(b => b.jp === '売約済').length }; });
    say(3, buy.ok && buy.paid === buy.cost && buy.cost > 0 && buy.stock.join() === buy.id && buy.same && buy.sold === 1, '買うと代金が減り、蔵に入り、その棚は売約済になる', buy);
    if (shot) { await p.waitForTimeout(4000); await p.screenshot({ path: shot }); }

    const poor = await p.evaluate(() => { const st = S().state, id = treasureOffers(st)[0], again = treasureOffers(st)[1]; const keep = D().gold; S()._buyTreasure(game, again); const twice = D().gold !== keep;
      D().gold = treasurePrice(treasureById(id)) - 1; const g = D().gold, pressed = press(/^買う/, 0); S()._buyTreasure(game, id); const r = { twice, pressed, gold: D().gold === g, stock: treasureStock(st).length }; D().gold = 5000; return r; });
    say(4, !poor.twice && !poor.pressed && poor.gold && poor.stock === 1, '金が足りない品・売れた品は買えない', poor);

    const give = await p.evaluate(() => { const st = S().state, g = st.generals[GEN], id = treasureStock(st)[0], t = treasureById(id); g.loyalty = 50; S().overlay = { type: 'retainerAction', gid: GEN }; const ok = press(/^家宝授与/);
      return { ok, up: g.loyalty - 50, want: treasureLoyalty(t), stock: treasureStock(st).length, has: g.honors.treasures.includes(id), award: st.awardedTreasures[id] === GEN, onSale: treasureOnSale(st, id), text: generalTreasureText(st, GEN).includes(t.nameJP) }; });
    say(5, give.ok && give.up === give.want && give.stock === 0 && give.has && give.award && !give.onSale && give.text, '授けると表示どおり忠誠が上がり、蔵から消え、武将の家宝に載り、二度と売られない', give);

    const all = await p.evaluate(() => { const c = JSON.parse(JSON.stringify(S().state)), held = new Set(Object.values(GENERAL_KAHO)); c.daimyo.oda.treasures = []; let n = 0, bad = 0; const seen = new Set();
      for (; n < 400; n++) { c.turn++; const o = treasureOffers(c); if (!o.length) break; o.forEach(id => { if (seen.has(id) || held.has(treasureById(id).nameJP)) bad++; seen.add(id); c.daimyo.oda.treasures.push(id); }); }
      const s = S(); s.state.treasureOffers = { turn: s.state.turn, ids: [] }; s.overlay = { type: 'treasureShop' }; return { n, bad, sold: seen.size, total: TREASURE_ITEMS.length }; });
    await p.waitForTimeout(500);
    say(6, all.n < 400 && !all.bad && all.sold > 20, '買い尽くしても重複せず、武将が元から持つ品は売らず、品切れの画面も出る', all);

    const old = await p.evaluate(async () => { const st = S().state; delete st.daimyo.oda.treasures; delete st.treasureOffers; delete st.awardedTreasures; const c = JSON.parse(JSON.stringify(st)); game.changeScene(new MapScene(c)); S().overlay = { type: 'treasureShop' }; const ok = press(/^買う/, 0);
      const back = JSON.parse(JSON.stringify(c)), a = [treasureStock(c).length, treasureStock(back).length, treasureOffers(back).join() === treasureOffers(c).join()];
      c.daimyo.oda.treasures.push('<img src=x>', 'なし'); c.treasureOffers.ids.push('なし'); const clean = treasureStock(c).length === 1 && treasureOffers(c).length === 3;
      S()._openTreasureList(); const mark = document.getElementById('treasureListBody').textContent.includes('【蔵にあり】'); S()._closeTreasureList(); return { ok, a, clean, mark }; });
    await p.waitForTimeout(500);
    say(7, old.ok && old.a.join() === '1,1,true' && old.clean && old.mark, '以前の保存データでも買え、保存して読み直しても残り、壊れたIDは無視し、名鑑に所蔵が出る', old);

    const errs = [...await p.evaluate(() => (game.errors || []).map(e => String(e.key).slice(0, 160))), ...pageErrors];
    say(8, !errs.length, '例外0件', errs.slice(0, 3));
  } finally { await browser.close(); server.close(); }
  return failed;
}

if (!process.argv.includes('--inject')) {
  const i = process.argv.indexOf('--shot');
  console.log('戦国風雲記: 家宝購入の検査');
  const f = await run(null, false, i > 0 ? process.argv[i + 1] : null); console.log(f.size ? `\n✗ ${f.size}項目が不合格` : '\n✓ 全8項目合格'); process.exit(f.size ? 1 : 0);
}
console.log('故障注入'); let miss = 0;
const src = fs.readFileSync(path.join(ROOT, 'sengoku.html'), 'utf8').replace(/\r\n/g, '\n');
await Promise.all(FAULTS.map(async ([name, a, b, want]) => {
  if (!src.includes(a)) { miss++; console.log(`  ✗ ${name}: 置換元が見つからない`); return; }
  const f = await run(t => t.replace(a, () => b), true), hit = f.has(want);
  if (!hit) miss++; console.log(`  ${hit ? '✓ 検出' : '✗ すり抜け'} ${name}（落ちた検査: ${[...f].join(',') || 'なし'}）`);
}));
process.exit(miss ? 1 : 0);
