#!/usr/bin/env node
/*
 * verify-notebook.mjs — notebook.html（AI Notebook）の必須チェック
 *
 * このページは貼り付けた本文を外部のAI（運営者の Cloudflare Worker `notebook-proxy` 経由）へ送る。
 * privacy.html §3-2 は「生成ボタンを押したときだけ送る」「最大5件・合計20,000文字」「資料と結果は
 * 端末の localStorage に残る」と約束している。この検査は、その約束が壊れていないかを実際に開いて確かめる。
 *
 *   1. 起動: 例外が無い／外部送信（Worker 宛て）が0件／資料を追加しただけでも送らない
 *   2. 送信の中身: ボタンごとの mode・本文・送信先／5件の上限／1件8,000字の切り詰め／合計20,000字の扱い
 *   3. 保存と復元: localStorage にだけ残る／再読み込みで復元／削除で消える
 *   4. 出力の安全性: CDN（marked・DOMPurify）が読めないとき textContent で出す（XSS の経路を作らない）
 *   5. エラー表示: 429・500・不正なJSON・通信失敗で、エラーが出てボタンが戻る／メッセージはエスケープ
 *   6. Worker URL: https の *.workers.dev だけ許可／確認ダイアログ／保存値の検証（汚染されても本文を送らない）／送信先の表示
 *   7. スマホ幅などではみ出さない
 *
 * 外部通信は全て塞ぎ、Worker 宛ての POST は偽の応答に差し替えて、送られた中身を記録する（本物のAIは呼ばない）。
 * 注意: CDN の marked / DOMPurify は、この検査では読ませない（外部を塞ぐため）。整形（DOMPurify.sanitize）
 *       経路の検査は含まない。そこは「CDNが読めない場合の安全な退避」だけを確かめる。
 *
 * 使い方: node scripts/verify-notebook.mjs [--inject]
 *   --inject  故障を仕込んで ❌ が出ることを確認する（偽の緑の防止）
 * ブラウザ: CHROMIUM_PATH があればそれを、無ければ同梱 Chromium → システムの Chrome → Edge の順に探す。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INJECT = process.argv.includes('--inject');
const PAGE = 'notebook.html';
const DEFAULT_WORKER = 'https://notebook-proxy.hi-fukasawa77.workers.dev';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };

/** 故障注入: 配信するHTMLを書き換える。注入ごとに「これが検査に捕まること」を確かめる */
const FAULTS = [
  ['起動時に勝手に送る', (h) => h.replace("  updateWorkerStatus();\n  renderSources();", "  updateWorkerStatus();\n  fetch(workerUrl, { method: 'POST', body: '{}' }).catch(() => {});\n  renderSources();")],
  ['資料を追加しただけで送る', (h) => h.replace("sources.push({ title, text });", "sources.push({ title, text }); fetch(workerUrl, { method: 'POST', body: JSON.stringify({ sources: [text] }) }).catch(() => {});")],
  ['エラーメッセージをエスケープしない', (h) => h.replace("エラー: ${escHtml(err.message)}", "エラー: ${err.message}")],
  ['CDNが無いとき innerHTML で出す', (h) => h.replace("el.textContent = text;                 // 整形なし", "el.innerHTML = text;                 // 整形なし")],
  ['1件の切り詰めをやめる', (h) => h.replace("const text  = textArea.value.trim().slice(0, sourceLimit());", "const text  = textArea.value.trim();")],
  ['結果を保存しない', (h) => h.replace("localStorage.setItem('nb-result', JSON.stringify(resultCache));", "")],
  ['https以外のURLを通す', (h) => h.replace("if (u.protocol !== 'https:') return null;", "")],
  ['合計20,000字の上限をページ側で外す', (h) => h.replace('const sourceLimit = () => Math.max(0, Math.min(MAX_SOURCE_CHARS, MAX_TOTAL_CHARS - totalChars()));', 'const sourceLimit = () => MAX_SOURCE_CHARS;')],
  ['保存済みが合計超過でも送る', (h) => h.replace('if (totalChars() > MAX_TOTAL_CHARS) {', 'if (false) {')],
  ['送信先の検証をやめる（どのhttpsも通す）', (h) => h.replace("if (!/^[a-z0-9-]+(\\.[a-z0-9-]+)*\\.workers\\.dev$/.test(u.hostname)) return null;", "")],
  ['読み込み時の検証をやめる（保存値をそのまま使う）', (h) => h.replace("const ok = parseWorkerUrl(saved);", "const ok = saved;")],
  ['5件の上限をやめる', (h) => h.replace("document.getElementById('btn-add-source').disabled = sources.length >= MAX_SOURCES || sourceLimit() === 0;", "document.getElementById('btn-add-source').disabled = sourceLimit() === 0;").replace("if (sources.length >= MAX_SOURCES || sourceLimit() === 0) return;", "if (sourceLimit() === 0) return;")],
];

function makeServer(mutate) {
  return http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    const file = path.join(ROOT, url === '/' ? PAGE : url.replace(/^\//, ''));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    if (mutate && file.endsWith(PAGE)) { const src = fs.readFileSync(file, 'utf8'); const out = mutate(src); res.end(out); if (out === src) throw new Error('故障注入が当たっていない（置換対象が見つからない）'); return; }
    fs.createReadStream(file).pipe(res);
  });
}

async function launch() {
  const tries = [];
  if (process.env.CHROMIUM_PATH) tries.push({ executablePath: process.env.CHROMIUM_PATH });
  else { if (fs.existsSync('/opt/pw-browsers/chromium')) tries.push({ executablePath: '/opt/pw-browsers/chromium' }); tries.push({}, { channel: 'chrome' }, { channel: 'msedge' }); }
  let last;
  for (const t of tries) { try { return await chromium.launch(t); } catch (e) { last = e; } }
  throw last;
}

/** 本文 n 文字の資料を1件追加する（画面の操作どおり: 追加→ペースト→追加ボタン） */
async function addSource(page, text, title = '') {
  await page.click('#btn-add-source');
  await page.fill('#nb-source-title', title);
  await page.fill('#nb-source-text', text);
  await page.click('#modal-confirm');
}

async function run(mutate) {
  const server = makeServer(mutate);
  await new Promise((r) => server.listen(0, r));
  const BASE = `http://127.0.0.1:${server.address().port}`;
  let pass = 0, fail = 0; const failed = [];
  const check = (name, cond, extra = '') => {
    if (cond) { pass++; if (!INJECT) console.log(`  ✅ ${name}${extra ? '  ' + extra : ''}`); }
    else { fail++; failed.push(name); console.log(`  ❌ ${name}${extra ? '  ' + extra : ''}`); }
  };

  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errs = [], external = [], posts = [];
  let reply = { status: 200, body: { summary: '要約です', outline: '- 見出し' }, raw: null, abort: false };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => { page.__dialog = d.message(); (page.__accept ? d.accept() : d.dismiss()).catch(() => {}); });
  // 外部は全て塞ぐ（CDN の marked/DOMPurify も読ませない）。Worker 宛ては偽の応答にして記録する
  await ctx.route('**/*', async (route) => {
    const u = route.request().url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    const m = route.request().method();
    if (m === 'POST' || /workers\.dev/.test(u)) {
      posts.push({ url: u, method: m, body: route.request().postData() });
      if (reply.abort) return route.abort();
      if (reply.raw !== null) return route.fulfill({ status: reply.status, contentType: 'application/json', body: reply.raw, headers: { 'access-control-allow-origin': '*' } });
      return route.fulfill({ status: reply.status, contentType: 'application/json', body: JSON.stringify(reply.body), headers: { 'access-control-allow-origin': '*' } });
    }
    external.push(u);
    return route.abort();
  });
  // Worker への事前確認（OPTIONS）は通す
  await ctx.route(/workers\.dev/, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' } });
    return route.fallback();
  });
  const resetPosts = () => { posts.length = 0; };
  const waitIdle = async () => { await page.waitForFunction(() => ![...document.querySelectorAll('.btn-gen')].some((b) => b.disabled), null, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(100); };

  // ===== 1. 起動（送信しない約束） =====
  console.log(INJECT ? '' : '\n[1] 起動');
  await page.goto(BASE + '/');
  await page.waitForTimeout(500);
  check('例外が無い', errs.length === 0, errs.join(' / '));
  check('起動しただけでは、Worker へ何も送らない', posts.length === 0, JSON.stringify(posts.map((p) => p.url)));
  check('CDN（marked/DOMPurify）が読めない旨を画面に出す', await page.locator('.md-unavailable').count() === 1);
  await addSource(page, 'これはテストの本文です。', '資料A');
  await page.waitForTimeout(300);
  check('資料を追加しただけでは、Worker へ何も送らない', posts.length === 0, JSON.stringify(posts.map((p) => p.url)));
  check('追加した資料が一覧に出る（件数 1 / 5）', /1 \/ 5/.test(await page.textContent('#src-count')));
  check('送信先は既定の Worker（Worker URL 未確認の表示）', /未確認/.test(await page.textContent('#worker-status-text')));

  // ===== 2. 送信の中身 =====
  console.log(INJECT ? '' : '\n[2] 送信の中身');
  for (const [btn, mode] of [['#btn-gen-summary', 'summary'], ['#btn-gen-outline', 'outline'], ['#btn-gen-both', 'both']]) {
    resetPosts(); await page.click(btn); await waitIdle();
    const body = posts[0] ? JSON.parse(posts[0].body) : null;
    check(`${mode}: ボタンを押した時だけ1回送る`, posts.length === 1, `回数=${posts.length}`);
    check(`${mode}: mode と本文が正しい`, !!body && body.mode === mode && Array.isArray(body.sources) && body.sources.length === 1 && body.sources[0] === 'これはテストの本文です。', JSON.stringify(body));
    check(`${mode}: 送信先は既定の Worker`, !!posts[0] && posts[0].url.startsWith(DEFAULT_WORKER), posts[0] && posts[0].url);
  }
  // 5件の上限
  for (let i = 2; i <= 5; i++) await addSource(page, `本文${i}`, `資料${i}`);
  check('5件まで追加できる（5 / 5）', /5 \/ 5/.test(await page.textContent('#src-count')));
  check('5件で「追加」ボタンが使えなくなる', await page.isDisabled('#btn-add-source'));
  // 1件8,000字の切り詰め（ペースト段階: 追加時に slice）
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  await addSource(page, 'あ'.repeat(9000), '長い資料');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('nb-sources') || '[]'));
  check('1件は8,000字までに切り詰めて持つ', stored.length === 1 && stored[0].text.length === 8000, `長さ=${stored[0] && stored[0].text.length}`);
  // 合計20,000字: ページ側でも止める（privacy.html §3-2 の約束。超えた本文を一度も外へ出さない）
  // 8,000字 + 8,000字 + 残り4,000字 まで追加でき、それ以上は追加できない
  await addSource(page, 'い'.repeat(8000), '長い資料2');
  check('合計の表示が出る（16,000 / 20,000）', /16,000 \/ 20,000/.test(await page.textContent('#src-total')), await page.textContent('#src-total'));
  await page.click('#btn-add-source');
  check('残り枠が1件の上限より小さいとき、追加画面の上限表示が残りに合う', /\/ 4,000/.test(await page.textContent('#char-count')), await page.textContent('#char-count'));
  await page.fill('#nb-source-title', '長い資料3'); await page.fill('#nb-source-text', 'う'.repeat(8000)); await page.click('#modal-confirm');
  const stored3 = await page.evaluate(() => JSON.parse(localStorage.getItem('nb-sources') || '[]'));
  const total3 = stored3.reduce((n, x) => n + x.text.length, 0);
  check('合計は20,000字を超えて持たない（3件目は残り4,000字に切り詰め）', stored3.length === 3 && total3 === 20000, `件数=${stored3.length} 合計=${total3}`);
  check('合計が上限に達すると「追加」ボタンが使えなくなる', await page.isDisabled('#btn-add-source'));
  reply = { status: 200, body: { summary: '要約', outline: '- 見出し' }, raw: null, abort: false };
  resetPosts(); await page.click('#btn-gen-summary'); await waitIdle();
  const sent = posts[0] ? JSON.parse(posts[0].body) : null;
  check('上限ちょうど（20,000字）は送れる', !!sent && sent.sources.reduce((s, x) => s + x.length, 0) === 20000, sent && String(sent.sources.reduce((s, x) => s + x.length, 0)));
  // 保存済みの資料が上限を超えているとき（旧版で追加した分）は、送らずに止める
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('nb-sources')); s[0].text = s[0].text + 'え'.repeat(1000); localStorage.setItem('nb-sources', JSON.stringify(s)); });
  await page.reload(); await page.waitForTimeout(300);
  page.__dialog = null; resetPosts(); await page.click('#btn-gen-summary'); await page.waitForTimeout(400);
  check('保存済みの合計が上限超過なら、送信せずに止める（Worker 宛て0件）', posts.length === 0, `回数=${posts.length}`);
  check('止めた理由を画面に出す（合計超過）', !!page.__dialog && /20,000/.test(page.__dialog), page.__dialog);
  // Worker 側の 400（想定外の超過）が来たときの表示は別に見る
  await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await page.waitForTimeout(300);
  await addSource(page, 'あ'.repeat(100), '短い');
  reply = { status: 400, body: { error: 'Total text too long' }, raw: null, abort: false };
  resetPosts(); await page.click('#btn-gen-summary'); await waitIdle();
  check('Worker の 400 がそのまま画面に出る', /Total text too long/.test(await page.textContent('#result-summary')));
  check('エラー後に生成ボタンが再び押せる', !(await page.isDisabled('#btn-gen-summary')));

  // ===== 3. 保存と復元 =====
  console.log(INJECT ? '' : '\n[3] 保存と復元');
  await page.evaluate(() => { localStorage.clear(); }); await page.reload();
  reply = { status: 200, body: { summary: '要約の結果', outline: '- 見出しの結果' }, raw: null, abort: false };
  await addSource(page, '保存のテスト本文', '保存用');
  resetPosts(); await page.click('#btn-gen-both'); await waitIdle();
  const ls = await page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('nb-sources') || '[]'), r: JSON.parse(localStorage.getItem('nb-result') || '{}') }));
  check('資料が localStorage（nb-sources）に残る', ls.s.length === 1 && ls.s[0].text === '保存のテスト本文');
  check('結果が localStorage（nb-result）に残る', ls.r.summary === '要約の結果' && ls.r.outline === '- 見出しの結果');
  check('結果が画面に出る（CDN なしでも素のまま）', /要約の結果/.test(await page.textContent('#result-summary')) && /見出しの結果/.test(await page.textContent('#result-outline')));
  resetPosts(); await page.reload(); await page.waitForTimeout(300);
  check('再読み込みで資料が復元される', /1 \/ 5/.test(await page.textContent('#src-count')));
  check('再読み込みで結果が復元される', /要約の結果/.test(await page.textContent('#result-summary')));
  check('再読み込みしても、何も送らない', posts.length === 0, `回数=${posts.length}`);
  await page.click('.source-del-btn'); await page.waitForTimeout(200);
  const afterDel = await page.evaluate(() => JSON.parse(localStorage.getItem('nb-sources') || '[]'));
  check('資料を削除すると localStorage からも消える', afterDel.length === 0);

  // ===== 4. 出力の安全性（CDN が読めないとき） =====
  console.log(INJECT ? '' : '\n[4] 出力の安全性');
  await page.evaluate(() => { localStorage.clear(); window.__xss = 0; }); await page.reload();
  const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script><b id="evil">太字</b>';
  reply = { status: 200, body: { summary: payload, outline: payload }, raw: null, abort: false };
  await addSource(page, '本文', 'XSS'); await page.click('#btn-gen-both'); await waitIdle(); await page.waitForTimeout(300);
  check('応答に HTML が混ざっても実行されない', await page.evaluate(() => !window.__xss));
  check('応答の HTML は要素にならず、文字として出る', await page.locator('#result-summary img, #result-summary script, #result-summary #evil').count() === 0
    && /<img src=x/.test(await page.textContent('#result-summary')));

  // ===== 5. エラー表示 =====
  console.log(INJECT ? '' : '\n[5] エラー表示');
  const cases = [
    ['429', { status: 429, body: { error: 'Too many requests' }, raw: null, abort: false }, /Too many requests/],
    ['500（本文なし）', { status: 500, body: null, raw: 'not json', abort: false }, /HTTP 500/],
    ['200 だが不正なJSON', { status: 200, body: null, raw: '{broken', abort: false }, /エラー/],
    ['通信失敗', { status: 200, body: null, raw: null, abort: true }, /エラー/],
  ];
  for (const [name, r, re] of cases) {
    reply = r; await page.click('#btn-gen-summary'); await waitIdle();
    check(`${name}: エラーが出て、ボタンが戻る`, re.test(await page.textContent('#result-summary')) && !(await page.isDisabled('#btn-gen-summary')));
  }
  reply = { status: 400, body: { error: '<img src=x onerror="window.__xss=3"><b id="evil2">x</b>' }, raw: null, abort: false };
  await page.click('#btn-gen-summary'); await waitIdle(); await page.waitForTimeout(200);
  check('エラーメッセージはエスケープされる（HTMLとして実行しない）', await page.evaluate(() => !window.__xss) && await page.locator('#result-summary #evil2, #result-summary img').count() === 0);

  // ===== 6. Worker URL =====
  // 送信先は https の *.workers.dev だけ。保存値も読み込み時に検証する（他ページの XSS で書き換えられても本文を送らない）
  console.log(INJECT ? '' : '\n[6] Worker URL');
  const setUrl = async (v) => { page.__dialog = null; await page.fill('#worker-url-input', v); await page.click('#btn-set-url'); await page.waitForTimeout(200); };
  const savedUrl = () => page.evaluate(() => localStorage.getItem('nb-worker-url'));
  const resetUrl = async () => { await page.evaluate(() => localStorage.removeItem('nb-worker-url')); await page.reload(); await page.waitForTimeout(300); };
  page.__accept = true;
  check('既定の送信先のホスト名が状態バーに出る', new RegExp(DEFAULT_WORKER.replace('https://', '').replace(/\./g, '\\.')).test(await page.textContent('#worker-status-text')), await page.textContent('#worker-status-text'));
  for (const [label, v] of [['http://', 'http://a.workers.dev/x'], ['workers.dev 以外のドメイン', 'https://evil.example/x'], ['ユーザー情報つき', 'https://user@a.workers.dev/'], ['ポート指定', 'https://a.workers.dev:8443/'], ['クエリつき', 'https://a.workers.dev/x?y=1'], ['IP アドレス', 'https://127.0.0.1/'], ['似たドメイン', 'https://a.workers.dev.evil.com/']]) {
    await setUrl(v);
    const kept = await savedUrl();
    check(`拒否: ${label}`, !!page.__dialog && /workers\.dev/.test(page.__dialog) && !kept, `保存=${kept}`);
    if (kept) await resetUrl();
  }
  // 確認ダイアログを断れば保存されない
  page.__accept = false;
  await setUrl('https://notebook-proxy.example.workers.dev/nb');
  check('運営者以外の Worker は確認が出て、断れば保存されない', !!page.__dialog && /example\.workers\.dev/.test(page.__dialog) && !(await savedUrl()), page.__dialog);
  page.__accept = true;
  await setUrl('https://notebook-proxy.example.workers.dev/nb');
  check('確認を承諾すると localStorage に保存される', (await savedUrl()) === 'https://notebook-proxy.example.workers.dev/nb');
  check('カスタム送信先は警告つきでホスト名が出る', /カスタム送信先/.test(await page.textContent('#worker-status-text')) && /example\.workers\.dev/.test(await page.textContent('#worker-status-text')), await page.textContent('#worker-status-text'));
  reply = { status: 200, body: { summary: 'ok' }, raw: null, abort: false };
  resetPosts(); await page.click('#btn-gen-summary'); await waitIdle();
  check('設定した URL が送信先になる', !!posts[0] && posts[0].url.startsWith('https://notebook-proxy.example.workers.dev/nb'), posts[0] && posts[0].url);
  await page.reload(); await page.waitForTimeout(300);
  check('再読み込みしてもカスタム送信先が保たれる', /example\.workers\.dev/.test(await page.textContent('#worker-status-text')));
  await setUrl('');
  check('空のまま「設定」で既定に戻る（保存も消える）', !(await savedUrl()) && new RegExp('hi-fukasawa77').test(await page.textContent('#worker-status-text')));
  // 保存値の汚染: 他ページの XSS が localStorage を書き換えた想定
  await page.evaluate(() => localStorage.setItem('nb-worker-url', 'https://evil.example/steal'));
  await page.reload(); await page.waitForTimeout(300);
  check('汚染された保存値は無視され、既定に戻る（保存も消える）', !(await savedUrl()) && /hi-fukasawa77/.test(await page.textContent('#worker-status-text')), String(await savedUrl()));
  await page.evaluate(() => localStorage.setItem('nb-worker-url', 'https://evil.example/steal'));
  await page.reload(); await page.waitForTimeout(300);
  await addSource(page, '汚染テストの本文', '汚染');
  resetPosts(); await page.click('#btn-gen-summary'); await waitIdle();
  check('汚染された保存値のとき、本文は既定の Worker にだけ送られる（攻撃者の URL へは0件）', posts.length === 1 && posts[0].url.startsWith(DEFAULT_WORKER) && !external.some((u) => /evil\.example/.test(u)), posts[0] && posts[0].url);
  await resetUrl();

  // ===== 7. 外部通信・スマホ幅 =====
  console.log(INJECT ? '' : '\n[7] 外部通信・画面');
  check('Worker 宛て以外の外部通信が無い（CDN は塞いだ）', external.every((u) => /cdn\.jsdelivr\.net/.test(u)), external.filter((u) => !/cdn\.jsdelivr\.net/.test(u)).join(' '));
  for (const w of [390, 768, 1440]) {
    const c = await browser.newContext({ viewport: { width: w, height: 900 } }); const p = await c.newPage();
    await c.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
    await p.goto(BASE + '/'); await p.waitForTimeout(300);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`横にはみ出さない @${w}px`, ov <= 0, `超過=${ov}`);
    await c.close();
  }

  await browser.close(); server.close();
  return { pass, fail, failed };
}

if (!INJECT) {
  const { pass, fail } = await run(null);
  console.log(`\n${fail === 0 ? '✅' : '❌'} ${pass} 項目合格 / ${fail} 不合格`);
  process.exit(fail === 0 ? 0 : 1);
} else {
  let missed = 0;
  for (const [name, mutate] of FAULTS) {
    console.log(`\n--- 故障注入: ${name} ---`);
    const { fail, failed } = await run(mutate);
    if (fail > 0) console.log(`  ✅ 検出（${failed.length}件が❌）`); else { missed++; console.log('  ❌ すり抜けた'); }
  }
  console.log(`\n${missed === 0 ? '✅' : '❌'} 故障注入 ${FAULTS.length} 種のうち検出 ${FAULTS.length - missed}`);
  process.exit(missed === 0 ? 0 : 1);
}
