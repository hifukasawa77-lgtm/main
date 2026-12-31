#!/usr/bin/env node
/**
 * verify-castle-layouts.mjs
 * 全城（城タイプ別4＋特別城35）の攻城レイアウトが「遊べる形」になっているかを機械検査する。
 * CASTLE_TRACED_LAYOUTS に城を1つ足すたびに実行すること。
 *
 * 検査項目:
 *   1) 天守が盤内にあり、ちょうど1マスであること
 *   2) 全塁が無傷なら、攻め手のスポーン(最下2行)から天守へ到達できないこと
 *      （＝防衛線が閉じている。素通りで落城しない）
 *   3) 破壊可能な塁（城門・柵・城壁・石垣・土塁・櫓）をすべて破れば天守へ到達できること
 *      （＝水堀や盤端で完全に封じられておらず、落城可能）
 *   4) 城内に守備隊を置ける空きマスが十分あること
 *   5) 門と柵だけを破って（石垣に坑道を掘らずに）天守まで歩いて行けること
 *   6) 城24枚・野戦26枚で実際に合戦を始め、両軍の全部隊が
 *      「水堀・深い水・崖・山・空」のマスに湧かず、互いに歩いて出会える場所にいること
 *   7) 委任AIで数ラウンド戦わせ、どの部隊も一度もそれらのマスへ入らないこと
 *      （移動先の候補にも出ないこと）
 *
 * 故障注入: node scripts/verify-castle-layouts.mjs --inject （仕込んだ壊れ方を検出できるか）
 *
 * 使い方: node scripts/verify-castle-layouts.mjs
 *   sengoku.html をヘッドレスChromiumで読み、ページ内の実際の定義を使って検査する。
 *   失敗があれば終了コード1。
 * 依存: playwright（グローバル導入を想定。PLAYWRIGHT_PKG で場所を上書き可）
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL_PW = path.join(ROOT, 'node_modules', 'playwright', 'index.js');
// 置き場所の指定 → このリポジトリ（worktree なら親の node_modules も Node が探す） → 旧来のグローバル導入先
const loadPw = async (spec) => { const m = await import(path.isAbsolute(spec) ? pathToFileURL(spec).href : spec); return m.default ?? m; };
const { chromium } = process.env.PLAYWRIGHT_PKG ? await loadPw(process.env.PLAYWRIGHT_PKG)
  : fs.existsSync(LOCAL_PW) ? await loadPw(LOCAL_PW)
  : await loadPw('playwright').catch(() => loadPw('/opt/node22/lib/node_modules/playwright/index.js'));

/* sengoku.html は同一オリジンから画像を読むので、簡易HTTPサーバで配信する */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.csv': 'text/csv' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// 他の verify-*.mjs と同じくブラウザ実体の場所を明示する。
// 素の chromium.launch() は playwright パッケージの版に紐づくビルド番号を要求するため、
// プリインストール環境（PLAYWRIGHT_BROWSERS_PATH 配下の別ビルド）では
// 「Executable doesn't exist」で落ちる。この1行が無いせいで本検査だけ実行できなかった。
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));
await page.goto(`${base}/sengoku.html`, { waitUntil: 'load' });
await page.waitForFunction(() => typeof buildSpecialCastleLayout === 'function', null, { timeout: 30000 });

const results = await page.evaluate(() => {
  // レイアウト（kind→[[c,r]...]）を castleCells 相当へ展開する
  const toCells = (spec) => {
    const cells = {};
    for (const kind in spec) for (const [c, r] of spec[kind]) {
      if (cells[c + ',' + r] && cells[c + ',' + r].kind === 'keep') continue;
      cells[c + ',' + r] = { kind, destroyed: false };
    }
    if (spec.keep && spec.keep[0]) cells[spec.keep[0].join(',')] = { kind: 'keep', destroyed: false };
    return cells;
  };
  // 攻め手スポーン(最下2行)から到達できるマス。breakAll=true で破壊可能な塁を破った状態
  const reachable = (cells, breakAll) => {
    const blocked = (c, r) => {
      const cell = cells[c + ',' + r];
      if (!cell) return false;
      const pass = castleCellPassability(breakAll ? { ...cell, destroyed: true } : cell);
      return pass !== 'open';
    };
    const seen = {}, q = [];
    for (let c = 0; c < HEX.cols; c++) for (const r of [HEX.rows - 1, HEX.rows - 2]) {
      const k = c + ',' + r;
      if (!blocked(c, r) && !seen[k]) { seen[k] = 1; q.push([c, r]); }
    }
    for (let i = 0; i < q.length; i++) for (const [nc, nr] of hexNeighbors(q[i][0], q[i][1])) {
      const k = nc + ',' + nr;
      if (seen[k] || blocked(nc, nr)) continue;
      seen[k] = 1; q.push([nc, nr]);
    }
    return seen;
  };

  const targets = [];
  for (const t of ['hirajiro', 'yamajiro', 'hirayamajiro', 'umajiro', 'toride']) {
    targets.push({ id: t, source: 'CASTLE_HEX_LAYOUTS', spec: castleSpecFor(t, 'siege' + t[0].toUpperCase() + t.slice(1)).spec });
  }
  for (const [key, keep] of Object.entries(SPECIAL_CASTLE_KEEP_HEX)) {
    const drawn = CASTLE_TRACED_LAYOUTS[key];
    // ゲーム(_buildCastleCells)と同じ補修を通した後の姿を検査する
    const spec = castleSpecFor('special', key).spec;
    void keep;
    targets.push({ id: key, source: drawn ? 'CASTLE_TRACED_LAYOUTS(トレース済み)' : '生成リング(トレース未了)', spec });
  }

  return targets.map(({ id, source, spec }) => {
    const issues = [];
    const keeps = spec.keep || [];
    if (keeps.length !== 1) issues.push(`天守が${keeps.length}マス（1マスであること）`);
    const [kc, kr] = keeps[0] || [-1, -1];
    if (!(kc >= 0 && kc < HEX.cols && kr >= 0 && kr < HEX.rows)) issues.push(`天守が盤外 (${kc},${kr})`);
    const cells = toCells(spec);
    const kk = kc + ',' + kr;
    if (issues.length === 0) {
      if (reachable(cells, false)[kk]) issues.push('無傷のまま天守へ到達できる（防衛線が開いている）');
      if (!reachable(cells, true)[kk]) issues.push('全塁を破っても天守へ到達できない（落城不能）');
    }
    if (issues.length === 0) {
      const o = Object.create(BattleScene.prototype); o.castleCells = cells; o.terrainMap = {}; o.naval = false;
      const w = o._walkField(kc, kr, true);
      let near = 1e9;
      for (let c = 0; c < HEX.cols; c++) for (const r of [HEX.rows - 1, HEX.rows - 2]) if (!cells[c + ',' + r]) near = Math.min(near, w[c + ',' + r] ?? 1e9);
      if (near >= 80) issues.push(`門と柵だけでは天守へ通じない（手数 ${near}）`);
    }
    let inside = 0;
    for (let r = 0; r < HEX.rows; r++) for (let c = 0; c < HEX.cols; c++) {
      const cell = cells[c + ',' + r];
      if ((!cell || cell.kind === 'keep') && hexDist(c, r, kc, kr) <= 4) inside++;
    }
    if (inside < 6) issues.push(`城内の空きマスが少なすぎる (${inside})`);
    const counts = {};
    for (const k in cells) counts[cells[k].kind] = (counts[cells[k].kind] || 0) + 1;
    return { id, source, keep: [kc, kr], inside, counts, issues };
  });
});

let ng = 0;
for (const r of results) {
  const tag = r.issues.length ? 'NG' : 'ok';
  if (r.issues.length) ng++;
  const cnt = Object.entries(r.counts).map(([k, v]) => `${k}:${v}`).join(' ');
  console.log(`${tag} ${r.id.padEnd(22)} 天守[${r.keep}] ${r.source.padEnd(28)} ${cnt}`);
  for (const m of r.issues) console.log(`     - ${m}`);
}
/* ---- 実際に合戦を始めて動かす（湧く場所・歩く場所） ---- */
async function runBattles(pg) {
  return pg.evaluate(() => {
    const st = buildGameState(1560, 'date', 'normal'), ms = new MapScene(st);
    const quiet = { audio: new Proxy({}, { get: () => () => {} }), changeScene() {}, input: { pointer: {} } };
    const keepKey = battlefieldKeyForContext, keepImg = siegeImageKeyFor, out = [];
    const TYPES = { siegeHirajiro: 'hirajiro', siegeYamajiro: 'yamajiro', siegeHirayamajiro: 'hirayamajiro', siegeUmajiro: 'umajiro', siegeToride: 'toride' };
    const jobs = Object.keys(FIELD_HEX_LAYOUTS).map(k => ['field', k]).concat(Object.keys(CASTLE_TERRAIN_MASK).map(k => ['siege', k]));
    for (const [kind, key] of jobs) {
      const bad = new Set();
      const c = ms._buildBattleContext('mutsu', 'dewa', 6000, st.provinces.mutsu.generals.slice(0, 5));
      c.defender.soldiers = Math.max(5000, c.defender.soldiers | 0);
      const naval = key === 'battleNaval';
      c.battleType = kind === 'siege' ? 'siege' : naval ? 'naval' : 'field';
      battlefieldKeyForContext = () => key; siegeImageKeyFor = () => key;
      const type0 = c.defender.castleType;
      st.pendingBattle = c;
      const s = new BattleScene(st);
      const orig = BattleScene.prototype._buildCastle;
      s._buildCastle = function (lv) { this.siegeImageKey = key; this.castleType = TYPES[key] || 'special'; return orig.call(this, lv); };
      try {
        s.enter(quiet);
        const wet = (x, y) => {
          const t = s.terrainMap[x + ',' + y];
          if (kind === 'field') return t === undefined || t === 'sky' || t === 'mountain' || (t === 'water' && !naval);
          const cell = s.castleCells[x + ',' + y];
          return t === undefined || !!(cell && ['sky', 'cliff', 'moat'].includes(cell.kind));
        };
        const look = (when) => s.stacks.forEach(u => { if (wet(u.col, u.row)) bad.add(`${when}: ${u.side} ${u.type} が (${u.col},${u.row}) にいる`); });
        look('開始時');
        const pos = s.stacks.map(u => u.col + ',' + u.row);
        if (new Set(pos).size !== pos.length) bad.add('同じマスに2部隊が重なっている');
        const atk = s.stacks.filter(u => u.side === 'atk'), def = s.stacks.filter(u => u.side === 'def');
        if (kind === 'field') {
          const seen = { [atk[0].col + ',' + atk[0].row]: 1 }, q = [[atk[0].col, atk[0].row]];
          for (let i = 0; i < q.length; i++) for (const [x, y] of hexNeighbors(q[i][0], q[i][1])) if (!seen[x + ',' + y] && !wet(x, y)) { seen[x + ',' + y] = 1; q.push([x, y]); }
          [...atk, ...def].forEach(u => { if (!seen[u.col + ',' + u.row]) bad.add(`${u.side} ${u.type} が孤立している`); });
        } else atk.forEach(u => { if (s.castleCells[u.col + ',' + u.row]) bad.add(`寄手 ${u.type} が城郭の上に湧いた`); });
        if (kind === 'siege') def.forEach(u => { if (!u.ambush && s._outside[u.col + ',' + u.row]) bad.add(`守備 ${u.type} が城の外に湧いた`); });
        let guard = 0, met = false;
        while (!s.over && s.round <= 8 && guard++ < 400) {
          for (const u of s.stacks) { s._computeRange(u); for (const k in s.reach) { const [x, y] = k.split(',').map(Number); if (wet(x, y)) bad.add(`移動先の候補に (${k}) が出る`); } }
          s.reach = {}; s.targets = {}; s.wallTargets = {};
          s.phase = 'player'; s.delegated = true;
          let g2 = 0; const r0 = s.round;
          while (!s.over && s.round === r0 && g2++ < 60) { s._delegateStep(quiet); look('移動後'); }
          if (s.stacks.some(u => u.count < u.count0)) met = true;
        }
        if (!met) bad.add('8ラウンド動かしても一度も戦いにならない');
      } catch (e) { bad.add('例外: ' + String(e.stack || e).slice(0, 220)); }
      try { s.exit(); } catch (e) { /* 入力の後片付けだけ */ }
      out.push({ key, kind, bad: [...bad].slice(0, 5) });
    }
    battlefieldKeyForContext = keepKey; siegeImageKeyFor = keepImg;
    return out;
  });
}
const battles = await runBattles(page);
for (const b of battles) if (b.bad.length) { ng++; console.log(`NG ${b.kind} ${b.key}`); b.bad.forEach(m => console.log('     - ' + m)); }
console.log(`\n合戦を実際に動かした戦場 ${battles.length}枚 / 失敗 ${battles.filter(b => b.bad.length).length}`);

if (process.argv.includes('--inject')) {
  const faults = {
    '水堀を通れるようにする': () => { CASTLE_PASSABILITY.moat = 'open'; },
    '崖を通れるようにする': () => { CASTLE_PASSABILITY.cliff = 'open'; },
    '空中（盤外）を通れるようにする': () => { CASTLE_PASSABILITY.sky = 'open'; },
    '野戦の山・水・空を通れるようにする': () => { fieldTerrainBlocked = () => false; },
    '寄手の初期位置を直さない': () => { BattleScene.prototype._placeSiegeAttackers = () => {}; },
  };
  let missed = 0;
  for (const [name, fn] of Object.entries(faults)) {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await pg.goto(`${base}/sengoku.html`, { waitUntil: 'load' });
    await pg.waitForFunction(() => typeof castleSpecFor === 'function', null, { timeout: 30000 });
    await pg.evaluate(fn);
    const n = (await runBattles(pg)).filter(b => b.bad.length).length;
    console.log(`${n ? '✅ 検出' : '❌ すり抜け'} ${name}（${n}枚）`);
    if (!n) missed++;
    await pg.close();
  }
  if (missed) ng += missed;
}
const traced = results.filter(r => r.source.startsWith('CASTLE_TRACED')).length;
console.log(`\n${results.length}城を検査 / 失敗 ${ng} / トレース済み ${traced} / 未了 ${results.length - 4 - traced}`);
if (pageErrors.length) console.log('pageerror:', pageErrors.slice(0, 3));

await browser.close();
server.close();
process.exit(ng || pageErrors.length ? 1 : 0);
