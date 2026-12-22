#!/usr/bin/env node
/*
 * verify-kotonoha.mjs — kotonoha.html / kotonoha-lang.js（ことのは）の必須チェック
 *
 * 仕様 specs/kotonoha_spec.md §6 の受け入れ基準のうち、機械で見られるものを守る。
 *   第1部（Node のみ・ブラウザ不要）: 言語コア kotonoha-lang.js
 *     A. 公開API・DOM非依存・eval/new Function 不使用
 *     B. 言語機能（分岐・繰り返し・関数・再帰・リテラル・優先順位）
 *     C. 全角/半角の同一性（文字列リテラル内は原文保持）
 *     D. 暴走の防止（無限ループ・無限再帰が日本語エラーで止まる）
 *     E. エラー書式「N行目: 原因。直し方」と kind／run は throw しない
 *     F. ステップ実行器と run の一致
 *     G. 内蔵のサンプル6本・レッスン7課（解答例で合格する）
 *   第2部（Playwright）: 画面 kotonoha.html
 *     H. 起動（例外0・外部通信0）／実行／エラー表示／ステップ実行
 *     I. レッスンの判定と進捗の保持／保存と読込（最大20件・壊れた保存データ）
 *     J. XSS（出力・変数ウォッチ・コールスタック・保存名・エラー表示で実行されない）
 *     K. 無限ループでも画面が応答する／スマホ幅ではみ出さない
 *
 * 使い方: node scripts/verify-kotonoha.mjs [--inject] [--core-only]
 *   --inject     故障を仕込んで ❌ が出ることを確認する（偽の緑の防止）
 *   --core-only  第1部だけ（ブラウザが無い環境向け）
 * ブラウザ: CHROMIUM_PATH があればそれ、無ければ同梱 Chromium → システムの Chrome → Edge。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INJECT = process.argv.includes('--inject');
const CORE_ONLY = process.argv.includes('--core-only');
const PAGE = 'kotonoha.html';
const LIB = 'kotonoha-lang.js';
const require = createRequire(import.meta.url);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

/** 故障注入。target は 'lib'（kotonoha-lang.js）か 'page'（kotonoha.html）。置換が当たらなければ検査自体が壊れているので落とす */
const FAULTS = [
  ['lib', '優先順位を壊す（* / % を掛け算の層で解析しない）', (s) => s.replace('(t.value === "*" || t.value === "/" || t.value === "%")', '(false)')],
  ['lib', '全角→半角の正規化をやめる', (s) => s.replace('function normChar(ch) {', 'function normChar(ch) { return ch;')],
  ['lib', 'ステップ上限を緩める（5倍まで走る）', (s) => s.replace('if (ctx.steps > ctx.maxSteps) {', 'if (ctx.steps > ctx.maxSteps * 5) {')],
  ['lib', 'run が例外を投げる', (s) => s.replace('var ke = ex instanceof KotonohaError ? ex : wrapInternal(ex, ctx.line);', 'throw ex; var ke = ex;')],
  ['page', '出力を innerHTML で描く', (h) => h.replace('div.textContent = text;\n    consoleEl.appendChild(div);', 'div.innerHTML = text;\n    consoleEl.appendChild(div);')],
  ['page', '変数ウォッチを innerHTML で描く', (h) => h.replace('tdV.textContent = String(v.value);', 'tdV.innerHTML = String(v.value);')],
  ['page', '保存名を innerHTML で描く', (h) => h.replace('nm.textContent = String(s.name);', 'nm.innerHTML = String(s.name);')],
  ['page', 'レッスンの進捗を保存しない', (h) => h.replace('lsSet(LS_PROGRESS, progress);', '')],
  ['page', 'レッスンの判定を常に合格にする', (h) => h.replace('const pass = actual.length === expected.length && expected.every((line, i) => actual[i] === line);', 'const pass = true;')],
  ['page', '保存の20件上限をやめる', (h) => h.replace('while (saves.length > 20) saves.pop();', '')],
];

function readLib(mutate) {
  const src = fs.readFileSync(path.join(ROOT, LIB), 'utf8');
  return mutate ? mutate(src) : src;
}
function loadKotonoha(mutate) {
  const src = readLib(mutate);
  const m = { exports: {} };
  const sandbox = { module: m, exports: m.exports, console };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: LIB });
  return { K: m.exports, src, sandbox };
}

/** HTML 内の const LESSONS / SAMPLES を取り出す */
function extractConst(html, name) {
  const i = html.indexOf(`const ${name} = [`);
  if (i < 0) throw new Error(`${name} が見つからない`);
  let depth = 0, j = html.indexOf('[', i), start = j;
  for (; j < html.length; j++) { if (html[j] === '[') depth++; else if (html[j] === ']') { depth--; if (depth === 0) break; } }
  return vm.runInNewContext('(' + html.slice(start, j + 1) + ')');
}

// 解答例（レッスンの starter を直した版）。judge.expected と一致するはず
const SOLUTIONS = {
  1: '表示 「ことのは」',
  2: '合計 = 12 + 30\n表示 合計',
  3: '点数 = 75\nもし 点数 >= 70 ならば\n  表示 「合格」\nそうでなければ\n  表示 「不合格」\nおわり',
  4: 'カウンタ = 1\n5 回繰り返す\n  表示 カウンタ\n  カウンタ = カウンタ + 1\nおわり',
  5: '数たち = [2, 4, 6]\n合計 = 0\n番号 = 0\n番号 < 長さ(数たち) の間繰り返す\n  合計 = 合計 + 数たち[番号]\n  番号 = 番号 + 1\nおわり\n表示 合計',
  6: '関数 足す(あ, い)\n  戻す あ + い\nおわり\n表示 足す(3, 4)',
  7: '関数 フィボナッチ(番号)\n  もし 番号 <= 1 ならば\n    戻す 番号\n  おわり\n  戻す フィボナッチ(番号 - 1) + フィボナッチ(番号 - 2)\nおわり\n表示 フィボナッチ(10)',
};

async function runCore(mutateLib) {
  let pass = 0, fail = 0; const failed = [];
  const check = (name, cond, extra = '') => {
    if (cond) { pass++; if (!INJECT) console.log(`  ✅ ${name}${extra ? '  ' + extra : ''}`); }
    else { fail++; failed.push(name); console.log(`  ❌ ${name}${extra ? '  ' + extra : ''}`); }
  };
  let K, src;
  try { ({ K, src } = loadKotonoha(mutateLib)); } catch (e) { check('kotonoha-lang.js を読み込める', false, e.message); return { pass, fail, failed }; }
  const out = (code, o) => { try { return K.run(code, o); } catch (e) { return { threw: e }; } };
  const lines = (code, o) => { const r = out(code, o); return r && r.ok ? r.output : null; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  console.log('\n[A] 公開API・安全性');
  for (const k of ['tokenize', 'parse', 'run', 'createStepper']) check(`Kotonoha.${k} が関数`, typeof K[k] === 'function');
  check('Kotonoha.KotonohaError がクラス', typeof K.KotonohaError === 'function');
  check('VERSION が文字列', typeof K.VERSION === 'string' && K.VERSION.length > 0);
  check('DOM に依存しない（document / window を参照しない）', !/\bdocument\./.test(src) && !/\bwindow\.(?!Kotonoha)/.test(src.replace(/typeof window[^;]*;/g, '')));
  check('eval を使わない', !/\beval\s*\(/.test(src));
  check('new Function を使わない', !/new\s+Function\s*\(/.test(src) && !/\bFunction\s*\(\s*['"`]/.test(src));
  check('外部通信の経路が無い（fetch / XMLHttpRequest / import）', !/\bfetch\s*\(|XMLHttpRequest|\bimport\s*\(|require\s*\(/.test(src));

  console.log('\n[B] 言語機能');
  check('表示（複数引数は連結して1行）', same(lines('表示 「あ」, 1, 真'), ['あ1真']));
  check('もし／そうでなければ（else-if 連鎖）', same(lines('点 = 75\nもし 点 >= 90 ならば\n  表示 「A」\nそうでなければ もし 点 >= 70 ならば\n  表示 「B」\nそうでなければ\n  表示 「C」\nおわり'), ['B']));
  check('N 回繰り返す', same(lines('3 回繰り返す\n  表示 「x」\nおわり'), ['x', 'x', 'x']));
  check('の間繰り返す＋抜ける＋続ける', same(lines('i = 0\n真 の間繰り返す\n  i = i + 1\n  もし i == 2 ならば\n    続ける\n  おわり\n  もし i > 4 ならば\n    抜ける\n  おわり\n  表示 i\nおわり'), ['1', '3', '4']));
  check('関数・戻す・再帰（フィボナッチ(10)=55）', same(lines(SOLUTIONS[7]), ['55']));
  check('配列の添字読み書き', same(lines('a = [1, 2, 3]\na[1] = 9\n表示 a[1], 長さ(a)'), ['93']));
  check('辞書のリテラルと添字', same(lines('d = {「あ」: 5}\n表示 d[「あ」]'), ['5']));
  check('文字列連結（文字列+数値）', same(lines('表示 「a」 + 1'), ['a1']));
  check('優先順位: 2+3*4==14 が真', same(lines('表示 2 + 3 * 4 == 14'), ['真']));
  check('優先順位: かつ／または／でない', same(lines('表示 偽 または 真 かつ でない 偽'), ['真']));
  check('比較は非結合（1 < 2 < 3 はエラー）', out('表示 1 < 2 < 3').ok === false);
  check('暗黙の型変換をしない（もし 1 ならば はエラー）', out('もし 1 ならば\n  表示 1\nおわり').ok === false);

  console.log('\n[C] 全角と半角');
  check('全角ソースが半角版と同じ結果（数字・記号・スペース）', same(lines('表示　２＋３＊４'), lines('表示 2+3*4')) && same(lines('表示　２＋３＊４'), ['14']));
  check('全角の条件式（＞＝ 等）', same(lines('点数＝８５\nもし　点数　＞＝　８０　ならば\n　表示　「良」\nおわり'), ['良']));
  check('文字列リテラルの中は原文保持（全角のまま）', same(lines('表示 「Ａ＋１」'), ['Ａ＋１']));
  check('コメント（# と ＃）は無視される', same(lines('# あ\n＃ い\n表示 1'), ['1']));

  console.log('\n[D] 暴走の防止');
  const t0 = Date.now();
  const inf = out('真 の間繰り返す\n  x = 1\nおわり');
  check('無限ループが step-limit で止まる', inf.ok === false && inf.error && inf.error.kind === 'step-limit', inf.error ? inf.error.kind : '');
  check('無限ループが5秒以内に止まる（タブを固めない）', Date.now() - t0 < 5000, `${Date.now() - t0}ms`);
  const small = out('真 の間繰り返す\n  x = 1\nおわり', { maxSteps: 50 });
  check('maxSteps が効く（50で停止）', small.ok === false && small.steps <= 51, `steps=${small.steps}`);
  const rec = out('関数 f(n)\n  戻す f(n + 1)\nおわり\nf(0)');
  check('無限再帰が例外ではなく日本語エラーで止まる', rec && !rec.threw && rec.ok === false && /[ぁ-ん]/.test(rec.error ? rec.error.message : ''), rec.threw ? String(rec.threw) : (rec.error && rec.error.kind));

  console.log('\n[E] エラー書式');
  const fmt = /^\d+行目: .+。.+/;
  for (const [label, code, kind] of [['構文', '表示 1 +', 'parse'], ['実行時（0除算）', '表示 1 / 0', 'runtime'], ['実行時（未定義変数）', '表示 ない変数', 'runtime'], ['字句（閉じ忘れ）', '表示 「あ', 'lex'], ['構文（おわり不足）', 'もし 真 ならば\n  表示 1', 'parse']]) {
    const r = out(code);
    const e = r && r.error;
    check(`${label}エラーが「N行目: 原因。直し方」`, !!e && fmt.test(e.message) && e.kind === kind, e ? `${e.kind}: ${e.message}` : 'エラー無し');
    check(`${label}エラーは line と hint を持つ`, !!e && typeof e.line === 'number' && typeof e.hint === 'string' && e.hint.length > 0);
  }
  check('run は例外を投げない（壊れた入力でも）', ['', '「', '関数', '表示 (', '[[[', 'もし もし もし'].every((s) => { try { K.run(s); return true; } catch (e) { return false; } }));
  check('parse の失敗は KotonohaError(kind=parse)', (() => { try { K.parse('表示 1 +'); return false; } catch (e) { return e instanceof K.KotonohaError && e.kind === 'parse'; } })());
  check('tokenize(tolerant) は不正文字でも throw しない', (() => { try { return Array.isArray(K.tokenize('表示 ¥¥ 「あ', { tolerant: true })); } catch (e) { return false; } })());

  console.log('\n[F] ステップ実行器');
  const prog = '合計 = 0\n3 回繰り返す\n  合計 = 合計 + 2\n  表示 合計\nおわり\n関数 二倍(x)\n  戻す x * 2\nおわり\n表示 二倍(合計)';
  const runR = out(prog);
  let st = null;
  try { const s = K.createStepper(prog); let n = 0; do { st = s.step(); n++; } while (!st.done && n < 1000); const again = s.step(); check('完了後の step は同じ最終状態を返す', again.done === true && again.steps === st.steps); } catch (e) { check('ステップ実行器が動く', false, e.message); }
  check('ステップ実行の出力が run と一致', !!st && same(st.output, runR.output), JSON.stringify(st && st.output));
  check('ステップ数が run と一致', !!st && st.steps === runR.steps, `${st && st.steps} vs ${runR.steps}`);
  try { const s = K.createStepper('x = 1\n表示 x'); const a = s.step(); check('1 ステップごとに行番号と変数が返る', typeof a.line === 'number' && Array.isArray(a.variables) && Array.isArray(a.callStack)); }
  catch (e) { check('1 ステップごとに行番号と変数が返る', false, e.message); }
  try { const s = K.createStepper('関数 f(a)\n  戻す a\nおわり\nf(1)'); let depth = 0, x; for (let i = 0; i < 20; i++) { x = s.step(); depth = Math.max(depth, x.callStack.length); if (x.done) break; } check('関数の中でコールスタックが積まれる', depth >= 2, `最大深さ=${depth}`); }
  catch (e) { check('関数の中でコールスタックが積まれる', false, e.message); }
  try { const s = K.createStepper('x = 1'); s.step(); s.reset(); check('reset で最初に戻る', s.getState().steps === 0); } catch (e) { check('reset で最初に戻る', false, e.message); }
  check('createStepper は構文エラーを throw する', (() => { try { K.createStepper('表示 1 +'); return false; } catch (e) { return e instanceof K.KotonohaError; } })());

  console.log('\n[G] 内蔵のサンプルとレッスン');
  const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
  let LESSONS = [], SAMPLES = [];
  try { LESSONS = extractConst(html, 'LESSONS'); SAMPLES = extractConst(html, 'SAMPLES'); } catch (e) { check('LESSONS / SAMPLES を読める', false, e.message); }
  check('サンプルが6本', SAMPLES.length === 6, `${SAMPLES.length}`);
  for (const s of SAMPLES) { const r = out(s.code); check(`サンプル「${s.name}」がエラー無しで動き出力する`, !!r && r.ok === true && r.output.length > 0, r.error ? r.error.message : ''); }
  const fizz = SAMPLES.find((s) => /FizzBuzz/.test(s.name));
  check('FizzBuzz の出力が正しい（15行・3,5,15の倍数）', !!fizz && (() => { const o = lines(fizz.code); return o && o.length === 15 && o[2] === 'Fizz' && o[4] === 'Buzz' && o[14] === 'FizzBuzz' && o[0] === '1'; })());
  check('レッスンが7課', LESSONS.length === 7, `${LESSONS.length}`);
  for (const L of LESSONS) {
    check(`第${L.id}課に解説・雛形・課題・期待出力がある`, !!L.explain && typeof L.starter === 'string' && !!L.task && Array.isArray(L.judge && L.judge.expected) && L.judge.expected.length > 0);
    const r = out(SOLUTIONS[L.id]);
    check(`第${L.id}課: 解答例で期待出力と一致`, !!r && r.ok && same(r.output.map((l) => l.replace(/\s+$/, '')), L.judge.expected), r.output ? JSON.stringify(r.output) : '');
    const r0 = out(L.starter);
    const starterPasses = !!r0 && r0.ok && same(r0.output.map((l) => l.replace(/\s+$/, '')), L.judge.expected);
    check(`第${L.id}課: 雛形のままでは合格しない（課題として成立）`, !starterPasses);
  }
  return { pass, fail, failed };
}

// ---------------- 第2部: 画面 ----------------
function makeServer(mutatePage, mutateLib) {
  return http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    const file = path.join(ROOT, url === '/' ? PAGE : url.replace(/^\//, ''));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    const m = file.endsWith(PAGE) ? mutatePage : file.endsWith(LIB) ? mutateLib : null;
    if (m) { const src = fs.readFileSync(file, 'utf8'); const o = m(src); if (o === src) { res.end(src); server_error = new Error('故障注入が当たっていない'); return; } res.end(o); return; }
    fs.createReadStream(file).pipe(res);
  });
}
let server_error = null;

async function launch(chromium) {
  const tries = [];
  if (process.env.CHROMIUM_PATH) tries.push({ executablePath: process.env.CHROMIUM_PATH });
  else { if (fs.existsSync('/opt/pw-browsers/chromium')) tries.push({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }); tries.push({}, { channel: 'chrome' }, { channel: 'msedge' }); }
  let last;
  for (const t of tries) { try { return await chromium.launch(t); } catch (e) { last = e; } }
  throw last;
}

async function runUi(mutatePage, mutateLib) {
  const { chromium } = await import('playwright');
  const server = makeServer(mutatePage, mutateLib);
  await new Promise((r) => server.listen(0, r));
  const BASE = `http://127.0.0.1:${server.address().port}`;
  let pass = 0, fail = 0; const failed = [];
  const check = (name, cond, extra = '') => {
    if (cond) { pass++; if (!INJECT) console.log(`  ✅ ${name}${extra ? '  ' + extra : ''}`); }
    else { fail++; failed.push(name); console.log(`  ❌ ${name}${extra ? '  ' + extra : ''}`); }
  };
  const browser = await launch(chromium);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errs = [], external = []; let fired = 0;
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => { d.accept().catch(() => {}); }); // 上書き確認(confirm)は承諾する。XSS は専用の窓口 __xssFired だけで数える
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    external.push(u); return route.abort();
  });
  await ctx.exposeBinding('__xssFired', () => { fired++; });
  const consoleText = () => page.$$eval('#console .out-line', (els) => els.map((e) => e.textContent));
  const setCode = async (code) => { await page.fill('#editor', code); };
  const XSS = '<img src=x onerror=__xssFired()>'; // 保存名は maxlength=40 なので短く

  console.log('\n[H] 起動・実行・ステップ');
  await page.goto(BASE + '/' + PAGE, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  check('起動時に例外が無い', errs.length === 0, errs.join(' | '));
  check('外部通信が0件', external.length === 0, external.join(' '));
  await setCode('表示 「こんにちは」\n表示 1 + 2');
  await page.click('#btn-run');
  let o = await consoleText();
  check('実行で出力コンソールに結果が出る', o.includes('こんにちは') && o.includes('3'), JSON.stringify(o));
  await page.click('#btn-clear');
  check('クリアで出力が消える', (await consoleText()).length === 0);
  await setCode('表示 1 +');
  await page.click('#btn-run');
  const errCount = await page.$$eval('#console .out-err', (e) => e.length);
  o = await consoleText();
  check('構文エラーが赤系クラスで表示される（行番号付き）', errCount >= 1 && o.some((t) => /1行目/.test(t)), JSON.stringify(o));
  await setCode('合計 = 5\n関数 倍(x)\n  戻す x * 2\nおわり\n表示 倍(合計)');
  await page.click('#btn-clear');
  await page.click('#btn-step');
  check('ステップ実行を始めるとエディタが読み取り専用になる', await page.$eval('#editor', (e) => e.readOnly));
  await page.click('#btn-step');
  check('ステップ数が進む', Number(await page.textContent('#step-count')) >= 2, await page.textContent('#step-count'));
  check('現在行のハイライトがある', (await page.$$('#hl-content .hl-line.current')).length === 1);
  for (let i = 0; i < 2; i++) await page.click('#btn-step');
  const vars = await page.$$eval('#vars-body tr', (r) => r.map((x) => x.textContent));
  check('変数ウォッチに変数が出る', vars.some((t) => /合計/.test(t) && /5/.test(t)), JSON.stringify(vars));
  let sawStack = false;
  for (let i = 0; i < 12 && !sawStack; i++) {
    const n = await page.$$eval('#stack-list li', (l) => l.length);
    if (n >= 2) sawStack = true; else await page.click('#btn-step').catch(() => {});
  }
  check('関数の中でコールスタックが2段以上になる', sawStack);
  await page.click('#btn-stop');
  check('停止で読み取り専用が解除される', !(await page.$eval('#editor', (e) => e.readOnly)));
  await page.click('#btn-clear');
  await setCode('表示 「前」');
  await page.selectOption('#sample-select', { index: 1 }).catch(() => {});
  const loaded = await page.$eval('#editor', (e) => e.value);
  check('サンプルを選ぶとエディタに読み込まれる', loaded !== '表示 「前」' && loaded.length > 10);

  console.log('\n[I] レッスンと保存');
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  const lessons = await page.$$('#lesson-list button');
  check('レッスン一覧が7課', lessons.length === 7, `${lessons.length}`);
  await lessons[0].click();
  await page.click('#btn-starter');
  check('「雛形」でエディタへ流し込まれる', (await page.$eval('#editor', (e) => e.value)).includes('こんにちは'));
  await page.click('#btn-judge');
  check('正答前は不合格と表示される', /fail/.test(await page.$eval('#judge-result', (e) => e.className)));
  check('不合格では進捗が保存されない', (await page.evaluate(() => localStorage.getItem('kotonoha_progress'))) === null);
  await setCode('表示 「ことのは」');
  await page.click('#btn-judge');
  check('正答で合格と表示される', /pass/.test(await page.$eval('#judge-result', (e) => e.className)));
  check('合格で ✓（passed）が付く', await lessons[0].evaluate((b) => b.classList.contains('passed')));
  await page.reload({ waitUntil: 'load' });
  check('リロード後も進捗が残る', await page.$eval('#lesson-list button', (b) => b.classList.contains('passed')));
  await page.evaluate(() => localStorage.setItem('kotonoha_progress', '{壊れた'));
  await page.reload({ waitUntil: 'load' });
  check('壊れた進捗データでも起動する', (await page.$$('#lesson-list button')).length === 7);
  await page.evaluate(() => localStorage.setItem('kotonoha_progress', '"文字列"'));
  await page.reload({ waitUntil: 'load' });
  check('配列でない進捗データでも起動する', (await page.$$('#lesson-list button')).length === 7);

  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await setCode('表示 「保存テスト」');
  await page.click('#btn-save'); await page.fill('#save-name', 'れんしゅう1'); await page.click('#btn-save-confirm');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kotonoha_saves')));
  check('保存が localStorage に残る', Array.isArray(saved) && saved.length === 1 && saved[0].name === 'れんしゅう1' && saved[0].code.includes('保存テスト'));
  await setCode('表示 「別」');
  await page.click('#btn-load');
  check('読込一覧に保存名が出る', (await page.$$eval('#save-list .name', (e) => e.map((x) => x.textContent))).includes('れんしゅう1'));
  await page.click('#save-list .btn-primary');
  check('読込でコードが復元される', (await page.$eval('#editor', (e) => e.value)).includes('保存テスト'));
  for (let i = 0; i < 24; i++) { await page.click('#btn-save'); await page.fill('#save-name', 'n' + i); await page.click('#btn-save-confirm'); }
  const n = await page.evaluate(() => JSON.parse(localStorage.getItem('kotonoha_saves')).length);
  check('保存は最大20件', n === 20, `${n}`);
  await page.evaluate(() => localStorage.setItem('kotonoha_saves', 'これはJSONではない'));
  await page.reload({ waitUntil: 'load' });
  await page.click('#btn-load');
  check('壊れた保存データでも読込画面が開く（空表示）', (await page.$$('#save-list li')).length === 0 && errs.length === 0, errs.join('|'));
  await page.click('#btn-load-cancel');

  console.log('\n[J] XSS');
  fired = 0;
  await setCode(`表示 「${XSS}」\n名 = 「${XSS}」\n辞 = {「k」: 「${XSS}」}\n表示 名`);
  await page.click('#btn-run');
  await page.waitForTimeout(150);
  check('出力コンソール: タグが実行されない・文字として出る', fired === 0 && (await page.$$('#console img')).length === 0 && (await consoleText()).some((t) => t.includes('<img')));
  await page.click('#btn-clear');
  await page.click('#btn-step');
  for (let i = 0; i < 6; i++) await page.click('#btn-step').catch(() => {});
  await page.waitForTimeout(150);
  check('変数ウォッチ・出力（ステップ）: タグが実行されない', fired === 0 && (await page.$$('#vars-body img, #console img, #stack-list img')).length === 0);
  await page.click('#btn-stop');
  await setCode(`関数 ${'<b>'}(x)\n  戻す x\nおわり`);
  await page.click('#btn-run');
  await setCode(`表示 ${XSS}`);
  await page.click('#btn-run');
  await page.waitForTimeout(150);
  check('エラー表示: ソース由来の文字列で実行されない', fired === 0 && (await page.$$('#console img')).length === 0);
  await setCode('表示 「x」');
  await page.click('#btn-save'); await page.fill('#save-name', XSS); await page.click('#btn-save-confirm');
  await page.click('#btn-load');
  await page.waitForTimeout(150);
  check('保存名: タグが実行されない', fired === 0 && (await page.$$('#save-list img')).length === 0);
  await page.click('#btn-load-cancel');
  await setCode(`関数 ${'f'}(x)\n  戻す x\nおわり\n表示 f(「${XSS}」)`);
  await page.click('#btn-step');
  for (let i = 0; i < 12; i++) await page.click('#btn-step').catch(() => {});
  await page.waitForTimeout(150);
  check('コールスタック・ハイライト層: タグが実行されない', fired === 0 && (await page.$$('#stack-list img, #hl-content img')).length === 0);
  await page.click('#btn-stop').catch(() => {});

  console.log('\n[K] 暴走・外部通信・画面幅');
  await setCode('真 の間繰り返す\n  x = 1\nおわり');
  const t0 = Date.now();
  await page.click('#btn-run');
  o = await consoleText();
  check('無限ループでも画面が応答し、上限エラーが出る', Date.now() - t0 < 8000 && o.some((t) => /上限|ステップ/.test(t)), `${Date.now() - t0}ms ${JSON.stringify(o).slice(0, 80)}`);
  check('操作中も外部通信が0件', external.length === 0, external.join(' '));
  check('操作中に例外が出ていない', errs.length === 0, errs.join(' | '));
  for (const w of [390, 768, 1440]) {
    const c = await browser.newContext({ viewport: { width: w, height: 900 } });
    const p = await c.newPage(); await c.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
    await p.goto(BASE + '/' + PAGE, { waitUntil: 'load' });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`横にはみ出さない @${w}px`, ov <= 0, `超過=${ov}`);
    await c.close();
  }
  await browser.close(); server.close();
  if (server_error) { console.log('  ❌ ' + server_error.message); fail++; failed.push(server_error.message); server_error = null; }
  return { pass, fail, failed };
}

async function runAll(fault) {
  let mutateLib = null, mutatePage = null;
  if (fault) {
    const [target, , fn] = fault;
    if (target === 'lib') mutateLib = fn; else mutatePage = fn;
  }
  const a = await runCore(mutateLib);
  if (CORE_ONLY || (fault && fault[0] === 'lib')) return a;
  const b = await runUi(mutatePage, mutateLib);
  return { pass: a.pass + b.pass, fail: a.fail + b.fail, failed: [...a.failed, ...b.failed] };
}

if (!INJECT) {
  const { pass, fail } = await runAll(null);
  console.log(`\n${fail === 0 ? '✅' : '❌'} ${pass} 項目合格 / ${fail} 不合格`);
  process.exit(fail === 0 ? 0 : 1);
} else {
  let missed = 0;
  for (const f of FAULTS) {
    console.log(`\n--- 故障注入: ${f[1]} ---`);
    const { fail, failed } = await runAll(f);
    if (fail > 0) console.log(`  ✅ 検出（${failed.length}件が❌）`); else { missed++; console.log('  ❌ すり抜けた'); }
  }
  console.log(`\n${missed === 0 ? '✅' : '❌'} 故障注入 ${FAULTS.length} 種のうち検出 ${FAULTS.length - missed}`);
  process.exit(missed === 0 ? 0 : 1);
}
