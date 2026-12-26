#!/usr/bin/env node
/*
 * verify-hyakki.mjs — hyakki.html（百鬼演武録）の必須チェック
 *
 * 旧版は「例外0件・404なし」のまま、キャラが黒い四角ごと表示され、スマホでは必殺技が絶対に出ず、
 * 120Hz画面では倍速で動いていた。起動検査では見えないので、絵の透明度と勝負の中身まで見る。
 *   A. 起動・404・絵の切り抜き（背景の箱が残っていない）
 *   B. 勝負の規則（相打ち・投げ・投げ抜け・上段下段・見切り・相殺・時間切れ・引き分け）
 *   C. 8人の全技が例外なく終わる／CPU同士で勝負がつく（固まり・範囲外・NaN なし）
 *   D. 百鬼の道を最後まで通せる／実キー・タッチ・休止・壊れた保存データ
 *   E. 進行の速さが画面の描画頻度に依存しない／画面幅
 *
 * 使い方: node scripts/verify-hyakki.mjs [--inject]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const SRC = fs.readFileSync(path.join(ROOT, 'hyakki.html'), 'utf8').replace(/\r\n/g, '\n');

const FAULTS = [
  ['奥義の締めが出ない', '締めまで', 'if (at.last && f.t + (at.gap || 0) > at.s + at.a) f.hitsLeft = 0;', ''],
  ['休止しても先行入力が残る', '先行入力も消える', ' KEEP[i] = {}; } }', ' } }'],
  ['稽古相手の設定が反映されない', '稽古相手', "if (G.mode === 'train' && G.tr.dummy === 3) G.p[1].ai = aiFor(save.diff);", ''],
  ['相打ちで落ちる', '相打ち', "for (const [f, o, kind, hb, at, counter, dir] of list) {", "for (const [f, o, kind, hb, , counter, dir] of list) { const at = f.atk;"],
  ['下段が立ち守りで防げる', '足払い（下段）を防げない', "return lvl === 'low' ? cr :", "return lvl === 'low' ? true :"],
  ['投げ抜けが効かない', '抜けられる', "|| (o.st === 'attack' && o.atk.throw && o.t <= o.atk.s + o.atk.a)", ''],
  ['画面の描画頻度で速さが変わる', '144Hz', 'acc += dt; pollPads();', 'acc = STEP; pollPads();'],
  ['タッチの必殺が効かない', '必殺ボタン', "setBtn('touch', 0, b, on); el.classList", "if (b !== 'S') setBtn('touch', 0, b, on); el.classList"],
  ['壊れた保存データを信じる', '壊れた保存', 'if (Number.isFinite(s.vol)) save.vol = clamp(s.vol, 0, 1);', 'save.vol = s.vol;'],
  ['時間切れで終わらない', '時間切れ', 'else if (G.timer <= 0)', 'else if (false)'],
  ['絵に背景の箱が残る', '四角', "g.drawImage(im, x, y, w, h, 0, 0, w, h);\n  if (kind === 'lit')", "g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.drawImage(im, x, y, w, h, 0, 0, w, h);\n  if (kind === 'lit')"],
];

function serve(html) {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      if (u === '/favicon.ico') { r.writeHead(204); return r.end(); }
      if (u === '/hyakki.html') { r.writeHead(200, { 'content-type': MIME['.html'] }); return r.end(html); }
      const f = path.join(ROOT, u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}
async function launch() {
  const { chromium } = await import('playwright'); let last;
  const tries = process.env.CHROMIUM_PATH ? [{ executablePath: process.env.CHROMIUM_PATH }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  for (const t of tries) { try { return await chromium.launch(t); } catch (e) { last = e; } }
  throw last;
}

/** ページ内で動く検査。合否の一覧 [名前, 真偽, 補足] を返す */
function rules() {
  const H = window.HYAKKI, G = H.G, out = [], ok = (n, c, d = '') => out.push([n, !!c, String(d)]);
  const press = (w, k, on = true) => H.setBtn('key', w, k, on), run = n => { for (let i = 0; i < n; i++) H.tick(); };
  const free = () => { for (const s of [0, 1]) for (const k of ['l', 'r', 'u', 'd', 'L', 'M', 'H', 'S', 'X', 'T']) press(s, k, false); };
  // 二人対戦で始めると、両者を検査から操作できる
  const start = (a = 0, b = 4, gap = 100, mode = 'vs') => { free(); H.startMode(mode); G.sel.c = [a, b]; G.sel.stage = 0; H.beginMatch(); while (G.phase !== 'fight') H.tick(); G.p[0].x = -gap / 2; G.p[1].x = gap / 2; run(2); return G.p; };
  const tap = (w, k) => { press(w, k); H.tick(); press(w, k, false); };

  // 絵: 枠の四隅が透けていて、中身がある
  let box = [], thin = [];
  for (const f of H.FIGHTERS) for (const pose of Object.keys(H.ATLAS[f.id])) {
    const c = H.frame(f.id, pose, 'lit', 0, 1); if (!c || !c.getContext) { continue; }
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let solid = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) solid++;
    const q = solid / (c.width * c.height); if (q > 0.9) box.push(`${f.id}/${pose}`); if (q < 0.08) thin.push(`${f.id}/${pose}`);
  }
  ok('絵に背景の四角が残っていない', !box.length, box.slice(0, 4)); ok('絵が空でない', !thin.length, thin.slice(0, 4));

  // 相打ち
  let [a, b] = start(); let ah = a.hp, bh = b.hp; press(0, 'L'); press(1, 'L'); try { H.tick(); free(); run(12); ok('同時に当たれば相打ち（両者の体力が減る）', a.hp < ah && b.hp < bh, `${a.hp}/${b.hp}`); } catch (e) { ok('同時に当たれば相打ち（両者の体力が減る）', false, e.message); }

  // 上段・下段の守り
  const guard = (atkKeys, low) => { const [p, q] = start(0, 4, 100); press(1, 'r'); if (low) press(1, 'd'); run(12); for (const k of atkKeys.slice(0, -1)) press(0, k); tap(0, atkKeys.at(-1)); const h = q.hp; run(16); free(); return h - q.hp; };
  ok('立ち守りは中段を防ぐ', guard(['L'], false) === 0); ok('立ち守りは足払い（下段）を防げない', guard(['d', 'M'], false) > 0); ok('しゃがみ守りは足払いを防ぐ', guard(['d', 'M'], true) === 0);
  [a, b] = start(0, 4, 100); press(1, 'r'); press(1, 'd'); run(12); a.air = true; a.y = -90; a.vy = 1; a.st = 'air'; bh = b.hp; tap(0, 'M'); run(22); ok('しゃがみ守りは跳び攻撃（上段）を防げない', b.hp < bh, bh - b.hp);

  // 見切り
  [a, b] = start(0, 4, 100); tap(0, 'H'); run(8); press(1, 'r'); run(14); ok('当たる直前に守ると見切りになる', b.stats.just === 1, b.stats.just);

  // 投げ・投げ抜け
  [a, b] = start(0, 4, 66); press(1, 'r'); run(1); bh = b.hp; tap(0, 'T'); run(20); ok('投げは守りを崩す', b.hp < bh); free();
  [a, b] = start(0, 4, 76); bh = b.hp; tap(0, 'T'); tap(1, 'T'); run(14); ok('投げは投げで抜けられる', b.hp === bh && a.hp === a.maxHp, `${a.st}/${b.st}`);

  // 飛び道具の相殺
  [a, b] = start(0, 6, 460); tap(0, 'S'); if (1) tap(1, 'S'); run(26); const two = H.shots().length; run(26); ok('飛び道具どうしは相殺する', two === 2 && H.shots().length === 0 && a.hp === a.maxHp && b.hp === b.maxHp, `${two}→${H.shots().length}`);

  // コマンド入力（↓→＋攻撃）と連携
  [a, b] = start(0, 4, 460); press(0, 'd'); run(3); press(0, 'r'); run(1); press(0, 'd', false); run(2); tap(0, 'L'); ok('↓→＋攻撃で必殺が出る', a.atk === H.SP.proj, a.key); free();
  [a, b] = start(0, 4, 90); tap(0, 'L'); run(9); tap(0, 'M'); run(16); tap(0, 'H'); run(26); ok('拳→蹴→武器がつながる', a.stats.maxCombo >= 3, a.stats.maxCombo);
  [a, b] = start(0, 4, 90); b.hp = 1; a.meter = 100; tap(0, 'X'); let g = 0; while (!G.result && g++ < 4000 && G.wins[0] < 1) H.tick(); ok('奥義で倒すと1本取る', G.wins[0] === 1, G.phase);

  // 奥義の締め・先行入力の消去・稽古相手の設定
  const weak = []; for (let i = 0; i < 8; i++) for (const gap of [90, 200]) { const [p, q] = start(i, (i + 3) % 8, gap); p.meter = 100; tap(0, 'X'); let blown = false, n = 0; while ((p.st === 'attack' || G.cut || G.stop) && n++ < 400) { H.tick(); if (q.st === 'blow') blown = true; } if (!blown) weak.push(`${p.def.id}@${gap}`); }
  ok('全員の奥義が締めまで決まり、相手が吹き飛ぶ', !weak.length, weak);
  [a, b] = start(0, 4, 100); tap(0, 'H'); while (!G.stop) H.tick(); tap(0, 'S'); H.nav('pause'); H.nav('pause'); g = 0; let leak = false; while (g++ < 60) { H.tick(); if (a.key === 'S') leak = true; } ok('休止すると先行入力も消える', !leak);
  start(0, 4, 100, 'train'); G.tr.dummy = 3; start(0, 4, 100, 'train'); ok('稽古相手「戦う」が次の稽古でも効く', !!G.p[1].ai); G.tr.dummy = 0;

  // 時間切れ・引き分け
  [a, b] = start(0, 4, 300); b.hp -= 50; G.timer = 3; run(5); ok('時間切れは体力の多い側が取る', G.wins[0] === 1 && G.how === 'time', G.how);
  start(0, 0, 300); let r = 0; while (!G.result && r++ < 6000) { if (G.phase === 'fight') G.timer = Math.min(G.timer, 2); H.tick(); } ok('引き分けが続いても必ず決着する', !!G.result, `round ${G.round}`);

  // 全員・全技
  const bad = [];
  for (let i = 0; i < 8; i++) for (const keys of [['L'], ['M'], ['H'], ['d', 'L'], ['d', 'M'], ['d', 'H'], ['S'], ['d', 'S'], ['T'], ['X'], ['u', 'L'], ['u', 'M'], ['u', 'H']]) for (const gap of [90, 320]) {
    try {
      const [p, q] = start(i, (i + 3) % 8, gap); p.meter = 100; if (keys[0] === 'u') { press(0, 'u'); run(8); press(0, 'u', false); } else if (keys[0] === 'd') press(0, 'd'); tap(0, keys.at(-1)); press(0, 'd', false);
      const hit = p.st === 'attack' || p.key; let n = 0; while ((p.st === 'attack' || G.cut || G.stop) && n++ < 400) H.tick(); if (!hit || n >= 400) bad.push(`${p.def.id}:${keys.join('')}`);
      run(90); if (![p.x, p.y, q.x, q.y, q.hp].every(Number.isFinite)) bad.push(`${p.def.id}:${keys.join('')} NaN`);
    } catch (e) { bad.push(`${H.FIGHTERS[i].id}:${keys.join('')} ${e.message}`); }
  }
  ok('8人の全技が出て、必ず終わる', !bad.length, bad.slice(0, 4));
  return out;
}
/** CPU同士の自動対戦と、百鬼の道の完走 */
function autoplay() {
  const H = window.HYAKKI, G = H.G, out = [], bad = [], sec = []; let wins = 0, n8 = 0;
  const fight = () => { let n = 0, last = '', same = 0; while (!G.result && n++ < 40000) { if (!G.p[0].ai) G.p[0].ai = H.aiFor(2); H.tick(); for (const f of G.p) if (![f.x, f.y, f.hp].every(Number.isFinite) || Math.abs(f.x) > 700 || f.y > 1 || f.hp < 0) return `範囲外 ${f.def.id}`; const s = G.p.map(f => f.st + f.t + f.x + f.hp).join() + G.phase + G.pt + G.timer + G.stop + (G.cut ? G.cut.t : '') + G.slow; same = s === last ? same + 1 : 0; last = s; if (same > 200) return `固まり ${s}`; if (G.phase === 'ko' && G.pt === 1) sec.push(99 - G.timer / 60); } return G.result ? '' : '終わらない'; };
  try {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (i !== j) { H.save.diff = 2; H.startMode('cpu'); G.sel.c = [i, j]; G.sel.stage = (i + j) % 4; H.beginMatch(); const e = fight(); if (e) bad.push(`${i}対${j} ${e}`); n8++; if (G.result && G.result.w === 0) wins++; }
  } catch (e) { bad.push(e.message); }
  const avg = sec.reduce((a, b) => a + b, 0) / Math.max(1, sec.length);
  out.push(['CPU同士56試合が例外・固まりなく決着', !bad.length && n8 === 56, bad.slice(0, 3).join(' / ')]);
  out.push(['1本の長さが極端でない（10〜80秒）', avg > 10 && avg < 80, `平均${avg.toFixed(1)}秒`]);
  out.push(['左右どちらかだけが有利でない', wins > 14 && wins < 42, `左 ${wins}/56`]);
  // 百鬼の道: 相手の体力を1にして勝ち進む
  H.save.diff = 0; H.startMode('arcade'); G.sel.c[0] = 0; H.nav('ok'); let steps = 0, foes = [];
  while (G.scene !== 'ending' && steps++ < 300000) {
    if (G.scene === 'vs' && G.t === 25) H.nav('ok'); if (G.scene === 'fight') { if (G.result) { foes.push(G.sel.c[1]); while (G.result && G.result.t < 26) H.tick(); if (G.result.w !== 0) break; H.nav('ok'); continue; } if (G.phase === 'fight') { G.p[1].hp = Math.min(G.p[1].hp, 1); if (!G.p[0].ai) G.p[0].ai = H.aiFor(3); G.p[0].hp = G.p[0].maxHp; } }
    H.tick();
  }
  out.push(['百鬼の道を7人倒して終幕まで行ける', G.scene === 'ending' && new Set(foes).size === 7, `${G.scene} ${foes.length}人`]);
  out.push(['制覇と得点が残る', H.save.clear[H.FIGHTERS[0].id] === true && H.save.best > 0, H.save.best]);
  return out;
}

async function check(browser, html) {
  const srv = await serve(html), base = `http://127.0.0.1:${srv.address().port}/hyakki.html`, res = [], errs = [];
  const open = async ({ freeze = false, storage, ctx = {} } = {}) => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...ctx }), p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith('http://127.0.0.1')) errs.push(`${r.status()} ${r.url()}`); });
    await p.addInitScript(([f, s]) => { window.__HYAKKI_TEST = true; window.__HYAKKI_FREEZE = f; if (s) localStorage.setItem('hyakki_v2', s); }, [freeze, storage]);
    await p.goto(base); await p.waitForFunction(() => window.HYAKKI && HYAKKI.G.scene === 'title', null, { timeout: 20000 }); return p;
  };
  const guard = async (n, fn) => { try { res.push(...await fn()); } catch (e) { res.push([n, false, e.message.split('\n')[0]]); } };
  await Promise.all([
    guard('勝負の規則', async () => { const p = await open({ freeze: true }); return p.evaluate(rules); }),
    guard('自動対戦', async () => { const p = await open({ freeze: true }); return p.evaluate(autoplay); }),
    guard('実キー', async () => {
      const p = await open(), out = []; await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(80);
      out.push(['キーでメニューを選べる', await p.evaluate(() => HYAKKI.G.scene === 'select' && HYAKKI.G.mode === 'cpu')]);
      for (let i = 0; i < 3; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(80); }
      await p.waitForFunction(() => HYAKKI.G.phase === 'fight', null, { timeout: 8000 }); const x = await p.evaluate(() => { HYAKKI.G.p[1].ai = null; return HYAKKI.G.p[0].x; });
      await p.keyboard.down('ArrowRight'); out.push(['矢印キーで歩く', await p.waitForFunction(x => HYAKKI.G.p[0].x > x + 20, x, { timeout: 4000 }).then(() => true, () => false)]); await p.keyboard.up('ArrowRight');
      await p.keyboard.press('Escape'); const t = await p.evaluate(() => HYAKKI.G.timer); await p.waitForTimeout(200); out.push(['Escで休止し、時間が止まる', await p.evaluate(t => HYAKKI.G.paused && HYAKKI.G.timer === t, t)]);
      await p.keyboard.press('Escape'); await p.keyboard.down('ArrowRight'); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); out.push(['画面を離れると休止し、押しっぱなしが残らない', await p.evaluate(() => HYAKKI.G.paused && !HYAKKI.SRC.key[0].r)]);
      return out;
    }),
    guard('タッチ', async () => {
      const out = [];
      for (const [n, w, h] of [['縦390', 390, 844], ['横844', 844, 390]]) {
        const p = await open({ ctx: { viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
        if (h > w) { await p.locator('#navpad [data-n="down"]').tap(); await p.locator('#navpad [data-n="ok"]').tap(); out.push([`${n}: 大きなボタンでメニューを選べる`, await p.evaluate(() => HYAKKI.G.scene === 'select' && HYAKKI.G.mode === 'cpu')]); }
        await p.evaluate(() => { const H = HYAKKI, G = H.G; H.startMode('train'); G.sel.c = [0, 4]; H.beginMatch(); }); await p.waitForFunction(() => HYAKKI.G.phase === 'fight', null, { timeout: 8000 });
        out.push([`${n}: 横にはみ出さない`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)]);
        const hid = await p.evaluate(() => [...document.querySelectorAll('#pad [data-b], #stick, #pauseBtn')].filter(e => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width < 40 || r.height < 36 || r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !(t && (t === e || e.contains(t))); }).map(e => e.id || e.dataset.b));
        out.push([`${n}: 操作ボタンが全部画面内にあって押せる大きさ`, !hid.length, hid.join()]);
        for (const [b, k] of [['S', 'S'], ['X', 'X']]) {
          await p.waitForFunction(() => HYAKKI.G.p[0].st === 'idle' && !HYAKKI.G.cut, null, { timeout: 8000 }); await p.locator(`#pad [data-b="${b}"]`).tap();
          out.push([`${n}: ${b === 'S' ? '必殺' : '奥義'}ボタンで技が出る`, await p.waitForFunction(k => HYAKKI.G.p[0].key === k, k, { timeout: 1500 }).then(() => true, () => false)]);
        }
        await p.context().close();
      }
      return out;
    }),
    guard('保存データ', async () => {
      const out = []; for (const s of ['{"vol":"x","diff":9,"best":null,"clear":[1]}', '{こわれ', 'null']) { const p = await open({ storage: s }); out.push([`壊れた保存データでも起動する ${s.slice(0, 12)}`, await p.evaluate(() => { const s = HYAKKI.save; return Number.isFinite(s.vol) && [0, 1, 2, 3].includes(s.diff) && Number.isFinite(s.best); })]); await p.context().close(); }
      return out;
    }),
    guard('進行の速さ', async () => {
      const p = await open({ freeze: true }); // 進行だけを止め、rAF の時刻を合成して 60Hz と 144Hz を比べる
      const q = await browser.newPage(); q.on('pageerror', e => errs.push(e.message));
      await q.addInitScript(() => { window.__HYAKKI_TEST = true; const cb = []; window.requestAnimationFrame = f => cb.push(f); window.__pump = t => cb.splice(0).forEach(f => f(t)); });
      await q.goto(base); await q.waitForFunction(() => { window.__t = (window.__t || 0) + 16; window.__pump(window.__t); return window.HYAKKI && HYAKKI.G.scene === 'title'; }, null, { timeout: 20000, polling: 30 });
      const n = await q.evaluate(() => [60, 144].map(hz => { HYAKKI.toTitle(); let t = window.__t; for (let i = 0; i < hz; i++) window.__pump(t += 1000 / hz); window.__t = t; return HYAKKI.G.t; }));
      await p.context().close(); await q.close(); return [['1秒ぶんの進みが 60Hz と 144Hz で同じ', Math.abs(n[0] - n[1]) <= 3 && Math.abs(n[0] - 60) <= 3, n.join('/')]];
    }),
  ]);
  srv.close(); res.unshift(['例外・404が出ない', !errs.length, [...new Set(errs)].slice(0, 3).join(' / ')]); return res;
}

const browser = await launch(); let fail = 0;
if (process.argv.includes('--inject')) {
  // 狙った検査そのものが落ちたときだけ「検出」とする（無関係な失敗を検出と数えない）。4件ずつ並べる
  const done = [], one = async ([n, want, a, b]) => { if (SRC.split(a).length !== 2) return [n, false, '置換箇所が見つからない']; const bad = (await check(browser, SRC.replace(a, () => b))).filter(r => !r[1]); return [n, bad.some(r => r[0].includes(want)), bad.map(r => r[0]).slice(0, 3).join('、')]; };
  for (let i = 0; i < FAULTS.length; i += 4) done.push(...await Promise.all(FAULTS.slice(i, i + 4).map(one)));
  for (const [n, ok, d] of done) { console.log(`${ok ? '✅ 検出' : '❌ すり抜け'} ${n} — ${d}`); if (!ok) fail++; }
} else for (const [n, ok, d] of await check(browser, SRC)) { console.log(`${ok ? '✅' : '❌'} ${n}${d ? ` — ${d}` : ''}`); if (!ok) fail++; }
await browser.close(); console.log(fail ? `\n❌ ${fail}件` : '\n✅ すべて合格'); process.exit(fail ? 1 : 0);
