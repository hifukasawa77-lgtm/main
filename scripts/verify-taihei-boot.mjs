#!/usr/bin/env node
/*
 * verify-taihei-boot.mjs — 太平風雲記が「起動して最後まで遊べる状態か」を実ブラウザで確かめる
 *
 * 「例外0件」だけでは何も分からない。描画ループは例外を捕まえて続行し（MapView.errors / BattleView.errors）、
 * Web Audio はつなぎ間違えても例外なしで無音になり、国の札は位置がずれても何も言わない。そこで中身まで見る。
 *
 *   flow   : 実クリックで 表題→時代→家→開始→内政→翌月。地図が本当に描かれているか、采配と銭が減るか
 *   simple : かんたん（標準）。命令が4つだけか、恩賞を家臣が配るか、任せた合戦が数秒で終わるか、名将録と客将が次の周回に残るか
 *   extras : 手ほどき・計略・固有技・季節・短編・戦果の絵・実績が働くか
 *   film   : 出来事の映像25本が描けて動くか、30秒か、とばせるか
 *   panels : 全部の札（朝廷・外交・調略ほか）が開き、Esc で閉じるか
 *   map    : 66国の札が地図の「陸」の上にあり、国の形の中に収まっているか
 *   battle : 盤の合戦を操作して結果が国に反映されるか。城門・落石・弓・突撃の規則と音
 *   sound  : 全部の効果音を書き出し、無音・音割れがないか。消したら鳴らないか
 *   save   : 続きから・壊れた保存・旧版の保存・保存データへの HTML 混入
 *   mobile : 390px で横にはみ出さず、主なボタンが見えて押せるか
 *   long   : 全時代を数十か月進めて例外・年代記の失敗がないか。全部の結末が表示できるか
 *
 * 使い方: node scripts/verify-taihei-boot.mjs [--only flow,map]
 *         node scripts/verify-taihei-boot.mjs --inject   故障を仕込んで、狙った検査が ✗ になることを確認
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2), INJECT = argv.includes('--inject'), only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]); if (url === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const file = path.join(ROOT, url); if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined), args: ['--autoplay-policy=no-user-gesture-required'] });

async function open(fault, opt = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, opt)), page = await ctx.newPage(), bad = []; page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => bad.push('例外: ' + (e.stack || e))); page.on('response', (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) bad.push('404: ' + r.url().slice(BASE.length)); });
  await page.route((u) => !u.href.startsWith(BASE) && !/^(data|blob):/.test(u.href), (r) => r.abort());
  if (fault) await page.route((u) => u.pathname.endsWith(fault.file), async (r) => { const src = fs.readFileSync(path.join(ROOT, fault.file), 'utf8'); if (!src.includes(fault.from)) throw new Error('注入先が見つからない: ' + fault.name); await r.fulfill({ body: src.split(fault.from).join(fault.to), contentType: MIME[path.extname(fault.file)] }); });
  if (opt.seed) await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } }, opt.seed);
  await page.goto(BASE + 'taihei.html'); await page.waitForFunction(() => window.TAIHEI_DEBUG); return { ctx, page, bad };
}
const enter = (page, sc, camp, simple = false) => page.evaluate(([sc, camp, simple]) => { const { App, Rule } = TAIHEI_DEBUG; App.setSimple(simple); App.setPref('movie', false); localStorage.setItem('gamekit:taihei:seenHelp2', 'true'); App.enter(Rule.buildState({ scenarioId: sc, playerCamp: camp, seed: 11 })); }, [sc, camp, simple]);
const clear = async (page, max = 14) => { for (let i = 0; i < max; i++) { await page.waitForTimeout(110); const b = page.locator('dialog[open] footer .btn:not([disabled])').filter({ hasNotText: /映像を見る|止める/ }); if (!(await b.count())) { await page.waitForTimeout(160); if (!(await page.locator('dialog[open]').count())) return; const x = page.locator('dialog[open] .x'); if (await x.count()) await x.last().click(); continue; } await b.first().click(); } };
const errs = (page) => page.evaluate(() => TAIHEI_DEBUG.errors());

const SECTIONS = {
  async flow(ok, f) {
    const { ctx, page, bad } = await open(f);
    await page.getByRole('button', { name: /新たに始める/ }).click(); ok('時代の札が6枚ある', await page.locator('.scn').count() === 6); await page.locator('.scn').first().click(); await page.locator('#beginBtn').click(); await page.locator('dialog[open] footer .btn').click(); await page.waitForSelector('dialog.movie[open]'); await clear(page); await page.waitForTimeout(700); ok('初めての人に手ほどきが出る', await page.locator('#guide').count() === 1); await page.locator('#guide').getByRole('button', { name: /やめる/ }).click();
    ok('実クリックで地図まで進む', await page.evaluate(() => TAIHEI_DEBUG.App.screen === 'game' && !document.querySelector('dialog[open]')));
    const px = await page.evaluate(() => { const c = document.getElementById('map'), t = document.createElement('canvas'); t.width = 96; t.height = 60; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 96, 60); const d = g.getImageData(0, 0, 96, 60).data; let sea = 0, land = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 2] > d[i] + 24 && d[i + 2] > d[i + 1]) sea++; else if (d[i + 1] > d[i + 2] + 14) land++; } return { sea, land }; });
    ok('地図に海も陸も描かれている', px.sea > 300 && px.land > 300, JSON.stringify(px));
    const q = () => page.evaluate(() => { const { App: A } = TAIHEI_DEBUG, p = A.st.provinces[A.sel]; return { ap: A.st.ap, gold: A.st.camps[A.st.playerCamp].gold, dev: p.dev, turn: A.st.turn }; }), a = await q(); await page.locator('#info').getByRole('button', { name: /育てる/ }).click(); const b = await q();
    ok('「育てる」で命令の回数と銭が減り、開発が上がる', b.ap === a.ap - 1 && b.gold < a.gold && b.dev > a.dev, JSON.stringify([a, b]));
    const pick = await page.evaluate(() => { const { App: A, PROV_GEO: G } = TAIHEI_DEBUG; for (const id of Object.keys(G)) { if (id === A.sel) continue; const [x, y] = A.map.toScreen(...G[id].c); if (x > 260 && x < 800 && y > 160 && y < 640) return { id, x, y }; } return null; }); await page.mouse.click(pick.x, pick.y); ok('地図の国をクリックで選べる', await page.evaluate(() => TAIHEI_DEBUG.App.sel) === pick.id);
    for (let i = 0; i < 4; i++) { await page.locator('#endTurn').click(); await clear(page); } const c = await q(); ok('翌月へ進める（4回）', c.turn >= a.turn + 3, `${a.turn}→${c.turn}`); await page.keyboard.press('Tab');
    const e = await errs(page); ok('描画の中で例外が起きていない', e.length === 0, e[0]); ok('読み込み失敗・未捕捉例外なし', bad.length === 0, bad[0]); await ctx.close();
  },
  async simple(ok, f) {
    const { ctx, page, bad } = await open(f); await enter(page, 'genko', 'nancho', true); await clear(page); await page.waitForTimeout(200);
    const labels = await page.locator('#info .acts .btn .jp').allInnerTexts(); ok('自分の国への命令は4つだけ', labels.join() === '育てる,兵を集める,兵を移す,攻める', labels.join()); ok('下の欄に朝廷・調略・武将が出ない', !/朝廷|調略|武将/.test(await page.locator('#cmd').innerText()));
    ok('国の札に豊かさと治安が出て、生の値が混じらない', await page.locator('#info .stat').count() === 2 && !/object |undefined|NaN/.test(await page.locator('body').innerText()));
    await page.locator('#endTurn').hover(); await page.waitForTimeout(400); const con = await page.evaluate(() => { const c = getComputedStyle(document.getElementById('endTurn')), L = (s) => { const m = s.match(/rgba?\((\d+), (\d+), (\d+)/); return m ? 0.3 * m[1] + 0.59 * m[2] + 0.11 * m[3] : 0; }; return Math.abs(L(c.backgroundImage === 'none' ? c.backgroundColor : c.backgroundImage) - L(c.color)); }); ok('金色のボタンはカーソルを乗せても読める', con > 90, con.toFixed(0));
    const g = await page.evaluate(() => { const { App: A, Rule: R } = TAIHEI_DEBUG, st = A.st, me = st.playerCamp, p = R.campProvinces(st, me)[0], q = R.campProvinces(st, me)[1], g = R.campGenerals(st, me)[2], ap = st.ap; st.camps[me].gold = 3000; p.facilities = []; p.dev = 44; R.applyOneAction(st, me, { type: 'grow', provinceId: p.id }); g.pendingContribution = 30; g.recentRewardValue = 0; q.order = 20; const used = ap - st.ap; R.stewardTurn(st); return { used, fac: p.facilities.length, wait: g.pendingContribution, order: q.order, ap: st.ap === ap - 1 }; });
    ok('育てると施設がひとりでに建つ', g.used === 1 && g.fac === 1, JSON.stringify(g)); ok('恩賞と治安は家臣が片づけ、命令の回数は減らない', g.wait === 0 && g.order > 20 && g.ap, JSON.stringify(g));
    const war = await page.evaluate(() => { const { App: A, Rule: R } = TAIHEI_DEBUG, st = A.st, me = st.playerCamp; for (const p of R.campProvinces(st, me)) for (const n of R.neighborsOf(p.id)) if (R.canAttack(st, me, p.id, n).ok) { p.garrison = 2500; st.provinces[n].garrison = 60; st.generals.kusunoki_masashige.province = p.id; for (const x of R.campGenerals(st, me)) if (x.id !== 'kusunoki_masashige' && x.province === p.id) x.stats.tosotsu = 1; A.march(p.id, n); return n; } }), t0 = Date.now();
    ok('出陣の札に細かい設定が出ない', await page.locator('dialog[open] input[type=range]').count() === 1 && await page.locator('dialog[open] .pickable').count() === 0); await page.locator('dialog[open] footer').getByRole('button', { name: /^攻める/ }).click(); await page.waitForSelector('dialog[open] .result'); const ms = Date.now() - t0;
    ok('任せた合戦は6秒以内に決着', ms < 6000 && ms > 1500, ms + 'ms'); ok('攻め取った国が自分のものになる', await page.evaluate((n) => TAIHEI_DEBUG.App.st.provinces[n].owner === 'nancho', war)); ok('名将で勝つと名将録に載る', await page.locator('dialog[open] .newhero').count() === 1 && await page.evaluate(() => !!JSON.parse(localStorage.getItem('gamekit:taihei:meisho')).got.kusunoki_masashige)); await clear(page);
    const ev = await page.evaluate(() => { const A = TAIHEI_DEBUG.App, o = (id) => A.collect({ kind: 'event', eventId: id, genId: 'ko_moronao', defGenId: 'wada_masataka' }, 'atk', { res: { winner: 'atk' } }); const a = o('minatogawa').slot, b = o('minatogawa').slot, lose = A.collect({ kind: 'event', eventId: 'shijonawate' }, 'atk', { res: { winner: 'def' } }); return { a, b, lose: lose.slot, won: A.heroes().won }; }); ok('史実の合戦に勝つと客将の枠が増え、同じ合戦では増えない', ev.a === 1 && ev.b === 0 && ev.won.length === 1, JSON.stringify(ev));
    await page.reload(); await page.waitForFunction(() => window.TAIHEI_DEBUG); await page.evaluate(() => TAIHEI_DEBUG.App.camps('genko')); await page.locator('.camp', { hasText: '伊達' }).click(); await page.locator('.guests .mini', { hasText: '和田' }).click(); await page.locator('#beginBtn').click(); await page.locator('dialog[open] footer .btn').click(); await clear(page); ok('次の周回で客将が自分の家に加わる', await page.evaluate(() => TAIHEI_DEBUG.App.st.generals.wada_masataka.camp === TAIHEI_DEBUG.App.st.playerCamp && TAIHEI_DEBUG.App.st.playerCamp === 'date'));
    await page.evaluate(() => localStorage.setItem('gamekit:taihei:meisho', JSON.stringify({ got: { constructor: 1, '<img src=x>': 1 }, won: 'x' }))); ok('壊れた名将録でも開ける', await page.evaluate(() => { const A = TAIHEI_DEBUG.App, H = A.heroes(); A.album(); return Object.keys(H.got).length === 0 && H.won.length === 0 && document.querySelectorAll('dialog .hero').length === 30; })); await page.keyboard.press('Escape');
    await page.evaluate(() => TAIHEI_DEBUG.App.setSimple(false)); ok('「くわしい」に切り替えると元の命令が戻る', await page.locator('#info').getByRole('button', { name: /開墾/ }).count() === 1); ok('例外・404なし', bad.length === 0 && (await errs(page)).length === 0, bad[0]); await ctx.close();
  },
  async extras(ok, f) {
    const { ctx, page, bad } = await open(f);
    /* 手ほどき: 初めて始めたときだけ出て、命じるたびに進む */
    await page.evaluate(() => { const { App: A, Rule: R } = TAIHEI_DEBUG; A.setPref('movie', false); A.enter(R.buildState({ scenarioId: 'genko', playerCamp: 'nancho', seed: 11 })); }); await page.waitForTimeout(200); await clear(page); await page.waitForSelector('#guide'); const step = () => page.evaluate(() => TAIHEI_DEBUG.App.tutor), lit = () => page.locator('.guided').innerText(); const t0 = await lit(); await page.locator('#info').getByRole('button', { name: /育てる/ }).click(); const s1 = await step(); await page.locator('#info').getByRole('button', { name: /兵を集める/ }).click(); const s2 = await step(); await page.locator('#guide').getByRole('button', { name: /次へ/ }).click(); const t3 = await lit(); await page.evaluate(() => { TAIHEI_DEBUG.App.apWarned = true; }); await page.locator('#endTurn').click(); await page.waitForTimeout(300);
    ok('手ほどきが「育てる」から始まり、命じるたびに進んで終わる', /育てる/.test(t0) && s1 === 1 && s2 === 2 && /翌月/.test(t3) && await step() === null && await page.locator('#guide').count() === 0, JSON.stringify([t0, s1, s2, t3])); await clear(page);
    /* 計略: 勝ち目が上がり、銭が減り、守り専用は攻めで選べない */
    const p = await page.evaluate(() => { const { App: A, Rule: R, PLANS } = TAIHEI_DEBUG, st = A.st, me = st.playerCamp; st.month = 8; st.camps[me].gold = 900; for (const q of R.campProvinces(st, me)) for (const n of R.neighborsOf(q.id)) if (R.canAttack(st, me, q.id, n).ok) { q.garrison = 420; const g = R.strongestGeneralIn(st, me, q.id), o = { kind: 'war', campId: me, defCampId: st.provinces[n].owner, fromId: q.id, toId: n, troops: 300, train: 50, genId: g && g.id }, w0 = R.winChance(st, o), out = {}; for (const k of Object.keys(PLANS)) out[k] = +(R.winChance(st, { ...o, plan: { atk: k } }) - w0).toFixed(3); const g0 = st.camps[me].gold, x = { ...o }; const paid = R.setPlan(st, x, 'atk', 'fire') && !R.setPlan(st, x, 'atk', 'fire') ? g0 - st.camps[me].gold : -1; A.march(q.id, n); return { out, paid, bad: R.winChance(st, { ...o, plan: { atk: 'constructor' } }) === w0 }; } });
    ok('攻めの計略4種で勝ち目が上がり、守り専用と不正な名は効かない', ['fire', 'kagyu', 'youchi', 'mizu'].every((k) => p.out[k] > 0) && p.out.rakuseki === 0 && p.bad && p.paid === 60, JSON.stringify(p)); const od = () => page.locator('dialog[open] .oddsbox .big b').innerText(); const a = await od(); await page.locator('dialog[open]').getByRole('button', { name: /火牛の計/ }).click(); const b = await od(); ok('札で計略を選ぶと勝ち目の表示が変わる', a !== b, a + '→' + b); await page.keyboard.press('Escape');
    const m = await page.evaluate(() => { const { App: A, Rule: R, BattleModel, BT } = TAIHEI_DEBUG, st = A.st, r = {}, mk = (plan) => { const m = new BattleModel(st, { kind: 'war', campId: 'nancho', defCampId: null, fromId: 'kawachi', toId: 'settsu', troops: 900, defTroops: 800, train: 50, genId: 'kusunoki_masashige', parts: [], plan }, {}); m.weather = 'clear'; m.sides.atk.gauge = 8; return m; }; for (const k of ['fire', 'kagyu', 'youchi', 'mizu', 'rakuseki', 'skill']) { const m = mk(), u = m.alive('atk')[0], d = m.alive('def')[0]; u.lead = true; u.c = 5; u.r = 4; d.c = 6; d.r = 4; m.cell(5, 4).t = 'hill'; m.cell(6, 4).t = k === 'mizu' ? 'ford' : 'plain'; const n = m.men('def'), g = m.sides.atk.gauge, ok = m.tactic('atk', k, BT.tactics[k].aim ? d : null); r[k] = ok && m.men('def') < n && m.sides.atk.gauge === g - BT.tactics[k].cost && !(BT.tactics[k].once && m.canTactic('atk', k)); } const f = mk({ atk: 'fire' }); f.sides.atk.gauge = 0; r.free = f.costOf('atk', 'fire') === 0; return r; }); ok('盤の計略5種と固有技が敵を減らし、支度した計略は采配がいらない', Object.values(m).every(Boolean), JSON.stringify(m));
    ok('冬の山国は攻めにくい', await page.evaluate(() => { const { Rule: R, App: A } = TAIHEI_DEBUG, st = { month: 1 }; return R.seasonMul(st, 'shinano') < 1 && R.seasonMul({ month: 4 }, 'shinano') === 1; }));
    /* 短編・戦果の絵・実績 */
    const sh = await page.evaluate(async () => { const { App: A, Rule: R } = TAIHEI_DEBUG, st = R.buildState({ scenarioId: 'genko', playerCamp: 'ashikaga', seed: 5 }), g = R.startShort(st), re = R.migrateState(JSON.parse(JSON.stringify(st))).short; const lose = structuredClone(st); lose.turn = g.until; R.settleTurn(lose); A.enter(st); const ids = Object.keys(st.provinces).filter((id) => st.provinces[id].owner !== 'ashikaga'); for (const id of ids) if (R.campProvinces(st, 'ashikaga').length < g.goal) st.provinces[id].owner = 'ashikaga'; await new Promise((r) => setTimeout(r, 300)); R.settleTurn(st); document.querySelectorAll('dialog').forEach((d) => d.remove()); A.ending(); A.ending(); const cv = await A.resultCard(), d = cv.getContext('2d').getImageData(0, 0, 1200, 630).data; let lit = 0; for (let i = 0; i < d.length; i += 400) if (d[i] > 150) lit++; const rec = A.records(); return { win: st.ending, end: lose.ending, keep: re && re.goal === g.goal, lit, best: rec.best.length, feat: !!rec.feats.short }; });
    ok('短編は目標に届けば勝ち、月が尽きれば終わる', sh.win === 'short_win' && sh.end === 'short_end' && sh.keep, JSON.stringify(sh)); ok('結末から戦果の絵が作れ、番付に一度だけ載る', sh.lit > 20 && sh.best === 1 && sh.feat, JSON.stringify(sh)); await page.locator('.endbox').getByRole('button', { name: /戦果の絵/ }).click(); await page.waitForSelector('dialog[open] .cardimg'); ok('絵を保存できる', await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.locator('dialog[open]').getByRole('button', { name: /絵を保存/ }).click()]).then(([d]) => d.suggestedFilename() === 'taihei-result.png').catch(() => false)); await page.keyboard.press('Escape');
    await page.evaluate(() => localStorage.setItem('gamekit:taihei:records', JSON.stringify({ feats: 7, best: [{ sc: 'x' }, null, { sc: 'genko', key: 'k', house: '<img src=x>', score: 'a' }] }))); ok('壊れた記録でも番付が開く', await page.evaluate(() => { TAIHEI_DEBUG.App.board(); return document.querySelectorAll('dialog .best li').length === 1 && !document.querySelector('dialog .best img'); })); ok('例外・404なし', bad.length === 0 && (await errs(page)).length === 0, bad[0]); await ctx.close();
  },
  async film(ok, f) {
    const { ctx, page, bad } = await open(f);
    /* 25本すべてを、始め・途中・終わりの7場面で描き、真っ黒でないことと絵が動いていることを見る */
    const r = await page.evaluate(async () => { const { Movie: M, TIMELINE_EVENTS: E, App: A, Rule: R } = TAIHEI_DEBUG, st = R.buildState({ scenarioId: 'genko', playerCamp: 'nancho', seed: 1 }), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }); cv.width = 320; cv.height = 180; const dark = [], still = [], cue = []; for (const e of E) { const sb = await M.prepare(e, e.lines, st); let prev = null; for (const t of [2.5, 7, 13, 18, 23, 25, 28.5]) { M.drawFrame(g, 320, 180, t, sb, 'both'); const d = g.getImageData(0, 0, 320, 180).data; let s = 0, df = 0; for (let i = 0; i < d.length; i += 16) { s += d[i] + d[i + 1] + d[i + 2]; if (prev) df += Math.abs(d[i] - prev[i]); } if (s / (d.length / 16) < 24) dark.push(e.id + t); if (prev && df < 2000) still.push(e.id + t); prev = d; } if (sb.cues.some((c) => !TAIHEI_DEBUG.Sfx.names.includes(c[1]) || c[0] >= M.LEN)) cue.push(e.id); } return { n: E.length, len: M.LEN, dark, still, cue }; });
    ok('出来事25本の映像がどれも描け、動いている', r.n === 25 && !r.dark.length && !r.still.length, JSON.stringify(r).slice(0, 200)); ok('映像は30秒で、付けた音がすべてある', r.len === 30 && !r.cue.length, r.cue.join());
    await page.evaluate(() => { localStorage.setItem('gamekit:taihei:seenHelp2', 'true'); const { App: A, Rule: R } = TAIHEI_DEBUG; A.enter(R.buildState({ scenarioId: 'genko', playerCamp: 'nancho', seed: 11 })); }); await page.waitForSelector('dialog.movie[open]'); await page.waitForFunction(() => TAIHEI_DEBUG.Movie.now > 1.5, null, { timeout: 9000 }); ok('初めての出来事で映像が流れ、画面いっぱいに出る', await page.evaluate(() => { const b = document.querySelector('.film').getBoundingClientRect(); return b.width >= innerWidth - 1 && b.height >= innerHeight - 1; }));
    await page.locator('dialog.movie').getByRole('button', { name: /止める/ }).click(); await page.waitForTimeout(100); const n0 = await page.evaluate(() => TAIHEI_DEBUG.Movie.now); await page.waitForTimeout(300); ok('止められる', n0 === await page.evaluate(() => TAIHEI_DEBUG.Movie.now)); await page.locator('dialog.movie').getByRole('button', { name: /とばす/ }).click(); await page.waitForSelector('dialog.story[open]'); ok('とばすと物語の札が出る', await page.locator('dialog.movie').count() === 0); await clear(page);
    ok('一度見た出来事は自動では流れず、絵巻から見返せる', await page.evaluate(async () => { const A = TAIHEI_DEBUG.App, e = TAIHEI_DEBUG.TIMELINE_EVENTS.find((x) => x.id === A.seenFilms()[0]); const again = await A.film(e, e.lines); A.scroll(); return again === false && document.querySelectorAll('.filmcard:not(:disabled)').length >= 1; })); await page.keyboard.press('Escape'); ok('例外・404なし', bad.length === 0 && (await errs(page)).length === 0, bad[0]); await ctx.close();
  },
  async panels(ok, f) {
    const { ctx, page, bad } = await open(f); await enter(page, 'kenmu', 'ashikaga'); await clear(page); const miss = [];
    for (const n of ['lands', 'generals', 'court', 'diplo', 'intrigue', 'standings', 'chronicle', 'settings', 'help']) { await page.evaluate((n) => TAIHEI_DEBUG.App[n](), n); const len = await page.locator('dialog[open]').innerText().then((t) => t.length).catch(() => 0); await page.keyboard.press('Escape'); await page.waitForTimeout(60); if (len < 20 || await page.locator('dialog[open]').count()) miss.push(n); }
    ok('9種の札が開き、Escで閉じる', miss.length === 0, miss.join());
    const g = await page.evaluate(() => { const { App: A, Rule: R } = TAIHEI_DEBUG, st = A.st, g = R.campGenerals(st, st.playerCamp)[1]; g.pendingContribution = 30; const l0 = g.loyalty; A.general(g.id); return { id: g.id, l0 }; }); await page.locator('dialog[open]').getByRole('button', { name: /銭を与える/ }).click(); ok('恩賞を与えると忠義が上がる', await page.evaluate((g) => TAIHEI_DEBUG.App.st.generals[g.id].loyalty > g.l0, g)); await page.keyboard.press('Escape');
    await page.evaluate(() => TAIHEI_DEBUG.App.setPref('lang', 'en')); ok('英語表示で日本語の対訳が消え、英語が出る', await page.locator('#cmd .jp').first().isHidden() && await page.locator('#cmd .en').first().isVisible()); ok('例外・404なし', bad.length === 0, bad[0]); await ctx.close();
  },
  async map(ok, f) {
    const { ctx, page } = await open(f);
    const r = await page.evaluate(async () => { const { PROV_GEO: G, DATA } = TAIHEI_DEBUG, im = new Image(); im.src = 'assets/taihei/map/l0.webp'; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const k = im.width / TAIHEI_GEO.w, sea = [], out = []; for (const p of DATA.provinces) { const q = G[p.id]; if (!q) { out.push(p.id + '(無し)'); continue; } const d = g.getImageData(Math.round(q.c[0] * k) - 5, Math.round(q.c[1] * k) - 5, 11, 11).data; let blue = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i] * 1.3 && d[i + 2] > d[i + 1] * 0.95) blue++; if (blue > 72) sea.push(p.id + ':' + blue);/* 川は細いので過半は青くならない */ if (!g.isPointInPath(q.path, q.c[0], q.c[1])) out.push(p.id); } return { n: DATA.provinces.length, sea, out }; });
    ok('66国ある', r.n === 66); ok('国の札がすべて陸の上にある', r.sea.length === 0, r.sea.join()); ok('国の札が自国の形の中にある', r.out.length === 0, r.out.join()); await ctx.close();
  },
  async battle(ok, f) {
    const { ctx, page, bad } = await open(f); await enter(page, 'genko', 'nancho'); await clear(page);
    const t = await page.evaluate(() => { const { App: A, Rule: R } = TAIHEI_DEBUG, st = A.st, me = st.playerCamp; for (const p of R.campProvinces(st, me)) for (const n of R.neighborsOf(p.id)) if (R.canAttack(st, me, p.id, n).ok) { p.garrison = 1100; st.provinces[n].garrison = 420; st.provinces[n].facilities = ['yamajiro']; const g = R.strongestGeneralIn(st, me, p.id); A.march(p.id, n); return { from: p.id, to: n, g: g && g.id, ap: st.ap }; } return null; });
    await page.locator('dialog[open]').getByRole('button', { name: /自ら采配/ }).click(); await page.waitForFunction(() => TAIHEI_DEBUG.App.battle, null, { timeout: 9000 }); await page.waitForTimeout(500);
    const mv = await page.evaluate(() => { const v = TAIHEI_DEBUG.App.battle, m = v.m, u = m.alive('atk').find((u) => [...m.reach(u).values()].some((n) => !n.pass && (n.c !== u.c || n.r !== u.r))), n = [...m.reach(u).values()].filter((n) => !n.pass && (n.c !== u.c || n.r !== u.r)).pop(), b = v.cv.getBoundingClientRect(), s = (c, r) => { const [x, y] = v.center(c, r); return [b.left + v.ox + x * v.s, b.top + v.oy + y * v.s]; }; return { id: u.id, a: s(u.c, u.r), b: s(n.c, n.r), n: [n.c, n.r] }; });
    await page.mouse.click(...mv.a); await page.mouse.click(...mv.b); await page.waitForTimeout(500); ok('盤の隊をクリックで動かせる', await page.evaluate((m) => { const u = TAIHEI_DEBUG.App.battle.m.units.find((u) => u.id === m.id); return u.c === m.n[0] && u.r === m.n[1]; }, mv));
    const g = await page.evaluate(async () => {
      const v = TAIHEI_DEBUG.App.battle, m = v.m, out = {}, us = m.alive('atk'), foot = us.find((u) => u.type !== 'yumi' && u.type !== 'kiba'), bow = us.find((u) => u.type === 'yumi'), gate = m.gate, d = m.alive('def')[0]; const S = TAIHEI_DEBUG.Sfx, wait = (ms) => new Promise((r) => setTimeout(r, ms)); if (!gate) return { none: true };
      for (const u of us) { u.acted = false; u.moved = false; } const put = (u, c, r) => { const x = m.unitAt(c, r); if (x && x !== u) { x.c = 0; x.r = 0; } u.c = c; u.r = r; }; put(d, gate.c, gate.r); put(foot, gate.c - 1, gate.r); v.settle(); out.shut = !m.targets(foot).includes(d); out.pass = !m.reach(foot).has(gate.c + ',' + gate.r); const hp = gate.hp; out.hit = m.batter(foot) && gate.hp < hp;
      if (bow) { put(bow, gate.c - 2, gate.r); bow.acted = false; out.arrow = m.targets(bow).includes(d); m.attack(bow, d); } else out.arrow = true; const men = foot.men; m.dropRocks(); out.rock = foot.men < men; v.sync(); await wait(2600); gate.hp = 1; foot.acted = false; foot.men = Math.max(foot.men, 60); m.batter(foot); out.broke = gate.hp <= 0 && m.targets(foot).includes(d); v.sync(); await wait(900); m.sides.atk.gauge = 5; v.useTactic('charge'); await wait(800); out.sfx = S.played.slice(); return out;
    });
    ok('閉じた城門は通れず、中の兵に刀が届かない', g.shut && g.pass, JSON.stringify(g).slice(0, 160)); ok('城門を叩けば傷み、破れば攻め込める', g.hit && g.broke); ok('塁の上から石が落ちて兵が減る', g.rock); ok('弓は門の内へ届く', g.arrow);
    const need = ['march', 'horagai', 'gate', 'gatebreak', 'rocks', 'bow', 'arrowhit', 'charge'], lack = need.filter((n) => !(g.sfx || []).includes(n)); ok('場面ごとの音が鳴る（門・門破り・落石・弓・矢の命中・突撃）', lack.length === 0, '鳴らない: ' + lack.join());
    ok('盤の描画で例外なし', (await errs(page)).length === 0, (await errs(page))[0]); await page.locator('#bskip').click(); await page.waitForFunction(() => TAIHEI_DEBUG.App.screen === 'game' && document.querySelector('dialog[open] .result'), null, { timeout: 12000 });
    ok('勝敗と国の持ち主が一致し、采配が1減る', await page.evaluate((t) => { const st = TAIHEI_DEBUG.App.st, win = !!document.querySelector('dialog .result.pos'); return win === (st.provinces[t.to].owner === 'nancho') && st.pending.length === 0 && Object.values(st.provinces).every((p) => Number.isFinite(p.garrison) && p.garrison >= 0); }, t)); await clear(page); ok('例外・404なし', bad.length === 0, bad[0]); await ctx.close();
  },
  async sound(ok, f) {
    const { ctx, page } = await open(f); const r = await page.evaluate(async () => { const S = TAIHEI_DEBUG.Sfx, o = {}; for (const n of S.names) o[n] = await S.render(n); return o; }), n = Object.keys(r);
    ok('効果音が30種以上ある', n.length >= 30, String(n.length)); const mute = n.filter((k) => !r[k].finite || r[k].peak < 0.12 || r[k].rms < 0.006), loud = n.filter((k) => r[k].peak > 1.1); ok('無音・小さすぎる音がない', mute.length === 0, mute.join()); ok('音割れする音がない', loud.length === 0, loud.join());
    ok('消すと鳴らず、設定が残る', await page.evaluate(() => { const S = TAIHEI_DEBUG.Sfx; S.enabled = false; const a = S.play('gate'); S.enabled = true; const b = S.play('gate'); S.enabled = false; return !a && b && JSON.parse(localStorage.getItem('taihei-sfx')).on === false; })); await page.reload(); await page.waitForFunction(() => window.TAIHEI_DEBUG); ok('開き直しても消えたまま', await page.evaluate(() => TAIHEI_DEBUG.Sfx.enabled === false)); await ctx.close();
  },
  async save(ok, f) {
    const { ctx, page } = await open(f); await enter(page, 'nanboku', 'ashikaga'); await clear(page); await page.locator('#endTurn').click(); await clear(page); await clear(page); await page.waitForTimeout(200); const sig = () => page.evaluate(() => { const s = TAIHEI_DEBUG.App.st; return JSON.stringify([s.turn, s.year, s.month, s.ap, s.camps.ashikaga.gold, Object.values(s.provinces).map((p) => p.owner + p.garrison)]); }), a = await sig();
    await page.reload(); await page.waitForFunction(() => window.TAIHEI_DEBUG); const go = page.getByRole('button', { name: /続きから/ }); ok('「続きから」が出る', await go.count() === 1); if (await go.count()) { await go.click(); await page.waitForTimeout(250); } ok('続きが同じ状態で始まる', a === await sig().catch(() => ''));
    const raw = await page.evaluate(() => localStorage.getItem('gamekit:taihei:autosave')); await ctx.close();
    const evil = JSON.parse(raw || '{}'), x = '<img src=x onerror="window.__xss=1">'; if (raw) { for (const c of Object.values(evil.camps)) { c.jp = x; c.en = x; } for (const g of Object.values(evil.generals)) g.jp = x; evil.log = [{ year: 1340, month: 1, jp: x, en: x, kind: x }]; evil.camps.ashikaga.gold = '1e9'; evil.provinces.yamashiro.garrison = null; evil.provinces.yamato.facilities = ['constructor', '__proto__']; }
    const e = await open(f, { seed: { 'gamekit:taihei:autosave': JSON.stringify(evil) } }); await e.page.getByRole('button', { name: /続きから/ }).click().catch(() => {}); await clear(e.page); for (const n of ['chronicle', 'generals', 'standings', 'lands']) { await e.page.evaluate((n) => TAIHEI_DEBUG.App[n](), n).catch((x) => e.bad.push(String(x))); await e.page.keyboard.press('Escape'); await e.page.waitForTimeout(50); } await e.page.waitForTimeout(250);
    ok('保存データの HTML が実行されない', !(await e.page.evaluate(() => window.__xss))); ok('おかしな値の保存でも遊べる', e.bad.filter((b) => !b.startsWith('404')).length === 0 && await e.page.evaluate(() => Object.values(TAIHEI_DEBUG.App.st.provinces).every((p) => Number.isFinite(p.garrison))), e.bad[0]); await e.ctx.close();
    const bad = []; for (const [n, v] of [['壊れたJSON', '{"year":13'], ['配列', '[]'], ['空', '{}'], ['旧版', JSON.stringify({ version: 1, scenarioId: 'genko', playerCamp: 'ashikaga', year: 1335, month: 3, turn: 48, camps: {}, provinces: {}, generals: {} })]]) { const o = await open(f, { seed: { 'gamekit:taihei:autosave': v } }); if (o.bad.length || !(await o.page.getByRole('button', { name: /新たに始める/ }).count())) bad.push(n + ' ' + o.bad[0]); await o.ctx.close(); } ok('壊れた保存・旧版の保存でも表題が出る', bad.length === 0, bad[0]);
  },
  async mobile(ok, f) {
    const { ctx, page, bad } = await open(f, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const over = async (n) => { const w = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 1) wide.push(n + '+' + w); }, wide = []; await over('表題'); await enter(page, 'genko', 'ashikaga', true); await clear(page); await page.waitForTimeout(500); await over('地図');
    const hid = await page.evaluate(() => [...document.querySelectorAll('#endTurn, #info .btn, #cmd .btn:nth-child(-n+4)')].filter((b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !e || !b.contains(e); }).map((b) => b.textContent.slice(0, 12))); ok('翌月へ・国の命令・下の命令欄が隠れず押せる', hid.length === 0, hid.join('/'));
    for (const n of ['court', 'diplo', 'generals', 'lands', 'album', 'board', 'scroll']) { await page.evaluate((n) => TAIHEI_DEBUG.App[n](), n); await over(n); const d = await page.locator('dialog[open] .body').evaluate((b) => b.scrollWidth - b.clientWidth); if (d > 1) wide.push(n + '内+' + d); await page.keyboard.press('Escape'); await page.waitForTimeout(50); }
    await page.evaluate(() => { const { App: A, Rule: R } = TAIHEI_DEBUG, st = A.st, p = R.campProvinces(st, st.playerCamp)[0]; A.openBattle(R.makeOrder(st, st.playerCamp, p.id, R.neighborsOf(p.id)[0], 600, null, []), 'atk', 'balanced'); }); await page.waitForTimeout(400); await over('合戦'); const s = await page.evaluate(() => TAIHEI_DEBUG.App.battle.s * 92), tall = await page.evaluate(() => { const v = TAIHEI_DEBUG.App.battle, c = v.cv.getBoundingClientRect(); return { btn: Math.max(...[...document.querySelectorAll('.tactics .btn')].map((b) => b.offsetHeight)), sq: Math.abs(v.cv.width / v.cv.height - c.width / c.height) }; }); ok('計略のボタンがつぶれず、盤の縦横が歪まない', tall.btn < 70 && tall.sq < 0.03, JSON.stringify(tall)); ok('横にはみ出さない', wide.length === 0, wide.join()); ok('合戦のマスが指で押せる大きさ（40px以上）', s >= 40, s.toFixed(0) + 'px'); ok('例外・404なし', bad.length === 0, bad[0]); await ctx.close();
  },
  async long(ok, f) {
    const { ctx, page, bad } = await open(f); const r = await page.evaluate(() => { const { Rule: R, SCENARIOS, playableCamps } = TAIHEI_DEBUG, e = []; let n = 0; for (const s of SCENARIOS) for (const c of playableCamps(s.id).slice(0, 4)) { try { const st = R.buildState({ scenarioId: s.id, playerCamp: c.id, seed: 7 }); for (let i = 0; i < 48 && !st.ending; i++) { R.aiTurn(st, c.id); R.endTurn(st); n++; } if (st.flags.eventError) e.push(s.id + ':' + st.flags.eventError); const j = R.migrateState(JSON.parse(JSON.stringify(st))); if (!j || j.turn !== st.turn) e.push(s.id + ': 保存が戻らない'); } catch (x) { e.push(s.id + '/' + c.id + ': ' + x.message); } } return { e, n }; }); ok('全時代を進めて例外なし', r.e.length === 0 && r.n > 300, r.e[0] || r.n + 'か月');
    const m = await page.evaluate(() => { const { App: A, Rule: R } = TAIHEI_DEBUG, miss = []; for (const id of ['kenmu_success', 'shinbakufu', 'zenkoku_toitsu', 'tenka_taihei', 'hokucho_unification', 'nancho_unification', 'ruin', 'scenario_end_fallback']) { A.st = R.buildState({ scenarioId: 'genko', playerCamp: 'nancho', seed: 3 }); A.st.ending = id; try { A.ending(); const t = document.querySelector('.endbox').textContent; if (t.length < 80 || /undefined|NaN|\{/.test(t)) miss.push(id); } catch (e) { miss.push(id + e.message); } } return miss; }); ok('すべての結末が文章つきで表示できる', m.length === 0, m.join()); ok('例外・404なし', bad.length === 0, bad[0]); await ctx.close();
  },
};

const JS = 'assets/taihei/js/';
const FAULTS = [
  { name: '地図の描画が例外で止まる', sec: 'flow', file: JS + 'map.js', from: '  vignette() {', to: '  vignette() { throw new Error("x");' },
  { name: '育てても命令の回数が減らない', sec: 'flow', file: JS + 'app.js', from: "r = applyOneAction(this.st, this.st.playerCamp, a);", to: "ap0 = this.st.ap, r = applyOneAction(this.st, this.st.playerCamp, a); this.st.ap = ap0;" },
  { name: '国の札の座標がずれる', sec: 'map', file: JS + 'map.js', from: 'const PROV_GEO', to: 'for (const p of Object.values(TAIHEI_GEO.provinces)) p.c = [p.c[0] - 90, p.c[1] + 70]; const PROV_GEO' },
  { name: '効果音が出口につながっていない', sec: 'sound', file: JS + 'sfx.js', from: '.connect(comp).connect(c.destination)', to: '.connect(comp)' },
  { name: '落石の音を鳴らし忘れる', sec: 'battle', file: JS + 'battle.js', from: "rocks: 'rocks', rout", to: 'rout' },
  { name: '閉じた門の中へ刀が届く', sec: 'battle', file: JS + 'battle.js', from: 'return !!(g && g.hp > 0 && e.c === g.c', to: 'return false && !!(g && g.hp > 0 && e.c === g.c' },
  { name: '自動保存されない', sec: 'save', file: JS + 'app.js', from: "if (this.st) save.set('autosave', this.st);", to: '' },
  { name: '文字をHTMLとして差し込む', sec: 'save', file: JS + 'app.js', from: 'if (c != null && c !== false) e.append(c);', to: "if (c != null && c !== false) { if (typeof c === 'string') e.insertAdjacentHTML('beforeend', c); else e.append(c); }" },
  { name: 'スマホで合戦の盤が豆粒になる', sec: 'mobile', file: JS + 'battle.js', from: 'Math.min(0.58, this.h / this.bh)', to: '0' },
  { name: '名将録が保存されない', sec: 'simple', file: JS + 'app.js', from: "save.set('meisho', H);", to: '' },
  { name: '家臣が恩賞を配らない', sec: 'simple', file: JS + 'rules.js', from: 'autoReward(state, me, campGold(state, me) * 0.6);', to: '' },
  { name: '国の札に生の値が出る', sec: 'simple', file: JS + 'app.js', from: 'kids.flat().filter(Boolean)', to: 'kids.filter(Boolean)' },
  { name: '計略が勝ち目に効かない', sec: 'extras', file: JS + 'rules.js', from: 'return 1 + v;', to: 'return 1;' },
  { name: '映像の時計が進まない', sec: 'film', file: JS + 'movie.js', from: '!document.hidden) t += dt;', to: '!document.hidden) t += 0;' },
  { name: '短編が目標に届いても終わらない', sec: 'extras', file: JS + 'rules.js', from: "n >= state.short.goal ? 'short_win'", to: "n >= 99 ? 'short_win'" },
  { name: '札が Esc で閉じない', sec: 'panels', file: JS + 'app.js', from: "e.preventDefault(); if (!opt.must) close();", to: 'e.preventDefault();' },
];
async function run(name, fault) { const out = [], ok = (n, pass, d) => out.push({ n: `[${name}] ${n}`, pass: !!pass, d }); try { await SECTIONS[name](ok, fault); } catch (e) { ok('最後まで進む', false, String(e.message || e).split('\n').slice(0, 3).join(' ')); } return out; }
async function pool(jobs, n) { const res = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; res[k] = await jobs[k](); } })); return res; }

let fail = 0;
if (INJECT) {
  const r = await pool(FAULTS.map((f) => async () => ({ f, hit: (await run(f.sec, f)).filter((c) => !c.pass) })), 3);
  for (const { f, hit } of r) { if (!hit.length) fail++; console.log(`  ${hit.length ? '✓ 検出' : '✗ すり抜け'} ${f.name}${hit.length ? ' → ' + hit[0].n : ''}`); } console.log(fail ? `\n✗ ${fail}件の故障を見逃した` : `\n✓ 仕込んだ故障 ${r.length}件をすべて検出`);
} else {
  const names = Object.keys(SECTIONS).filter((n) => !only || only.includes(n)), r = (await pool(names.map((n) => () => run(n)), 3)).flat();
  for (const c of r) { if (!c.pass) fail++; console.log(`  ${c.pass ? '✓' : '✗'} ${c.n}${!c.pass && c.d ? ' — ' + c.d : ''}`); } console.log(fail ? `\n✗ FAIL ${fail}/${r.length}件` : `\n✓ PASS ${r.length}項目`);
}
await browser.close(); server.close(); process.exit(fail ? 1 : 0);
