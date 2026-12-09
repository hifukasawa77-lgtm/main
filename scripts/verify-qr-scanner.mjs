#!/usr/bin/env node
/*
 * verify-qr-scanner.mjs — qr-scanner.html（QR・バーコードの読み取り／作成）の必須チェック
 *
 * 「例外0件＝読めている」ではない。バーコードは、読み取りの部品（@zxing/library・約360KB）が
 * 読み込めなくても・形式の指定を間違えても、**例外もエラーも出さずに「見つかりません」と言うだけ**で壊れる。
 * 検査は実際にバーコードを描いて読み直し（作成→画像→カメラ）、結果の中身まで見る。
 *
 *   1. 起動: 例外・404・外部通信が無い／重い部品（zxing）はバーコードを使うまで読み込まない
 *   2. 作成: 7形式すべてで「読み取り確認済み」になる／チェックデジット自動付与・誤りの拒否／PNG・SVG
 *   3. 画像から読む: 形式ごと・縦向き・背景付き・コード無し／QRの回帰
 *   4. カメラ: 偽のカメラ映像（Chromiumの fake device）で、バーコードを実際に読む
 *   5. 履歴・XSS・検索ボタン・スマホ幅
 *
 * 使い方: node scripts/verify-qr-scanner.mjs [--inject]
 *   --inject  故障を仕込んで ❌ が出ることを確認する（偽の緑の防止）
 * ブラウザ: CHROMIUM_PATH があればそれを、無ければ同梱 Chromium → システムの Chrome → Edge の順に探す。
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INJECT = process.argv.includes('--inject');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };

/** 故障注入: 配信するHTMLを書き換える。注入ごとに「これが検査に捕まること」を確かめる */
const FAULTS = [
  ['チェックデジットが常に0', (h) => h.replace('function ean13Check(d12) {', 'function ean13Check(d12) { return 0;')],
  ['縦向きを試さない', (h) => h.replace('if (rot) {', 'if (false) {')],
  ['zxingを最初から読み込む', (h) => h.replace('<script src="assets/js/JsBarcode.all.min.js"></script>', '<script src="assets/js/JsBarcode.all.min.js"></script><script src="assets/js/zxing-library.min.js"></script>')],
  ['履歴の形式を素通し', (h) => h.replace('if (barKnown(it.f)) o.f = it.f;', 'if (it.f) o.f = it.f;')],
  ['結果をinnerHTMLで描く', (h) => h.replace("code.className = 'bar-code'; code.textContent = text;", "code.className = 'bar-code'; code.innerHTML = text;")],
  ['検索を自動で開く', (h) => h.replace("searchBtn.hidden = !(bar && /^[\\x20-\\x7e]+$/.test(text));", "searchBtn.hidden = !(bar && /^[\\x20-\\x7e]+$/.test(text)); if (bar) window.open('https://www.google.com/search?q=' + text);")],
  ['EAN-13の誤ったチェックデジットを通す', (h) => h.replace("if (+t.charAt(body) !== chk) return bad(", "if (false) return bad(")],
];

function makeServer(mutate) {
  return http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    const file = path.join(ROOT, url === '/' ? 'qr-scanner.html' : url.replace(/^\//, ''));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    if (mutate && file.endsWith('qr-scanner.html')) { const src = fs.readFileSync(file, 'utf8'); const out = mutate(src); res.end(out); if (out === src) console.log('  ⚠ 注入が当たっていません（置換対象が見つからない）'); return; }
    fs.createReadStream(file).pipe(res);
  });
}

async function launch(args = []) {
  const tries = [];
  if (process.env.CHROMIUM_PATH) tries.push({ executablePath: process.env.CHROMIUM_PATH });
  else { if (fs.existsSync('/opt/pw-browsers/chromium')) tries.push({ executablePath: '/opt/pw-browsers/chromium' }); tries.push({}, { channel: 'chrome' }, { channel: 'msedge' }); }
  let last;
  for (const t of tries) { try { return await chromium.launch({ ...t, args }); } catch (e) { last = e; } }
  throw last;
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

  // ---- 偽のカメラ映像: 机色の背景の中央に EAN-13 を置いた1枚を並べた MJPEG ----
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qrscan-'));
  const b0 = await launch(); const p0 = await b0.newPage(); await p0.goto(BASE + '/');
  const jpg = await p0.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const c = cv.getContext('2d');
    c.fillStyle = '#d8d4cc'; c.fillRect(0, 0, 1280, 720);
    const b = document.createElement('canvas'); window.JsBarcode(b, '4901234567894', { format: 'EAN13', width: 3, height: 150, margin: 20, fontSize: 24 });
    c.drawImage(b, (1280 - b.width) / 2, (720 - b.height) / 2); return cv.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  await b0.close();
  const frame = Buffer.from(jpg, 'base64'); fs.writeFileSync(path.join(tmp, 'cam.mjpeg'), Buffer.concat(Array(60).fill(frame)));

  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // window.open は最初から記録用に差し替える（結果を出した瞬間に勝手に開く不具合も拾うため）
  await ctx.addInitScript(() => { window.__opened = []; window.open = (u, t, f) => { window.__opened.push([u, f]); return null; }; });
  const page = await ctx.newPage();
  const errs = [], external = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errs.push(`http ${r.status()} ${r.url()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });

  // ===== 1. 起動 =====
  console.log(INJECT ? '' : '\n[1] 起動');
  await page.goto(BASE + '/');
  check('例外・404が無い', errs.length === 0, errs.join(' / '));
  check('重い部品（zxing）はバーコードを使うまで読み込まない', await page.evaluate(() => typeof window.ZXing === 'undefined'));
  await page.click('#tgt-bar');
  await page.waitForFunction(() => typeof window.ZXing !== 'undefined', null, { timeout: 5000 }).catch(() => {});
  check('バーコードを選ぶと読み込む', await page.evaluate(() => typeof window.ZXing !== 'undefined'));

  // ===== 2. 作成 =====
  console.log(INJECT ? '' : '\n[2] バーコードを作る');
  await page.goto(BASE + '/#create'); await page.reload();
  await page.click('#type-bar');
  const verifyText = async () => page.textContent('#gen-verify');
  const cases = [['CODE128', 'Hello-123 abc'], ['EAN13', '4901234567894'], ['EAN8', '12345670'], ['UPC', '036000291452'], ['CODE39', 'ABC-123'], ['ITF', '12345678'], ['codabar', 'A123456A']];
  for (const [fmt, val] of cases) {
    await page.selectOption('#bar-format', fmt); await page.fill('#bar-input', val);
    await page.waitForFunction(() => /確認済み|サイズ不足|読み取れ/.test(document.getElementById('gen-verify').textContent), null, { timeout: 5000 }).catch(() => {});
    check(`${fmt}: 作って読み直せる`, /読み取り確認済み/.test(await verifyText()), (await verifyText()).slice(0, 40));
  }
  await page.selectOption('#bar-format', 'EAN13'); await page.fill('#bar-input', '490123456789');
  await page.waitForFunction(() => /確認済み/.test(document.getElementById('gen-verify').textContent), null, { timeout: 5000 }).catch(() => {});
  check('EAN-13: 12桁ならチェックデジット「4」を自動で付ける', /4901234567894/.test(await page.textContent('#gen-hint')));
  await page.fill('#bar-input', '4901234567895'); await page.waitForTimeout(400);
  check('EAN-13: 誤ったチェックデジットは拒否（正しくは4を案内）', /正しくは 4/.test(await verifyText()) && await page.isDisabled('#gen-png'));
  await page.selectOption('#bar-format', 'ITF'); await page.fill('#bar-input', '123'); await page.waitForTimeout(400);
  check('ITF: 奇数桁は拒否', /偶数/.test(await verifyText()) && await page.isDisabled('#gen-png'));
  for (const short of ['12', '1234']) {
    await page.fill('#bar-input', short); await page.waitForTimeout(400);
    check(`ITF: 読み直せない短い桁（${short}）は作らない`, /6〜14/.test(await verifyText()) && await page.isDisabled('#gen-png'));
  }
  // 前後の空白は CODE128 / CODE39 では中身。落とさずに作り、読み直しも同じ文字で合う
  for (const [fmt, val] of [['CODE128', ' ABC '], ['CODE39', ' ABC ']]) {
    await page.selectOption('#bar-format', fmt); await page.fill('#bar-input', val);
    await page.waitForFunction(() => /^5 文字/.test(document.getElementById('gen-count').textContent) && /確認済み/.test(document.getElementById('gen-verify').textContent), null, { timeout: 5000 }).catch(() => {});
    const norm = await page.evaluate(([f, v]) => window.QR_SCANNER.normalizeBar(f, v), [fmt, val]);
    check(`${fmt}: 前後の空白を落とさず作る`, norm.ok && norm.text === val && /^5 文字/.test(await page.textContent('#gen-count')) && /読み取り確認済み/.test(await verifyText()), `${await page.textContent('#gen-count')} ${JSON.stringify(norm)} ${(await verifyText()).slice(0, 30)}`);
  }
  await page.selectOption('#bar-format', 'CODE128'); await page.fill('#bar-input', 'こんにちは'); await page.waitForTimeout(400);
  check('CODE128: 日本語は拒否', /半角/.test(await verifyText()) && await page.isDisabled('#gen-png'));
  await page.fill('#bar-input', 'abc'); await page.fill('#bar-input', 'Z9-77'); await page.waitForTimeout(500);
  // 保存されるPNG・SVG
  const dl = page.waitForEvent('download'); await page.click('#gen-png'); const d1 = await dl;
  const pngPath = path.join(tmp, 'saved.png'); await d1.saveAs(pngPath);
  const png = fs.readFileSync(pngPath);
  check('PNG保存: 本物のPNGで名前が barcode-', png.subarray(1, 4).toString() === 'PNG' && /^barcode-/.test(d1.suggestedFilename()), d1.suggestedFilename());
  const dl2 = page.waitForEvent('download'); await page.click('#gen-svg'); const d2 = await dl2;
  const svgPath = path.join(tmp, 'saved.svg'); await d2.saveAs(svgPath);
  const svg = fs.readFileSync(svgPath, 'utf8');
  check('SVG保存: <svg>に棒（rect）が入っている', /<svg[\s\S]*<rect/.test(svg) && /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg), `${svg.length}B`);
  // 保存したPNGを、そのまま「画像から」へ入れて読めること（保存物そのものを検証）
  await page.goto(BASE + '/'); await page.setInputFiles('#file-input', pngPath);
  await page.waitForFunction(() => document.getElementById('result').classList.contains('show'), null, { timeout: 8000 }).catch(() => {});
  check('保存したPNGを読み取ると元の文字に戻る', (await page.textContent('.bar-code').catch(() => '')) === 'Z9-77');
  // QRの回帰
  await page.goto(BASE + '/#create'); await page.reload();
  await page.fill('#gen-input', 'https://example.com/a?b=1');
  await page.waitForFunction(() => /確認済み/.test(document.getElementById('gen-verify').textContent), null, { timeout: 5000 }).catch(() => {});
  check('QR作成は従来どおり（読み取り確認済み）', /読み取り確認済み/.test(await verifyText()));
  check('QRに切り替えるとバーコードの表示は消える', await page.evaluate(() => !document.getElementById('gen-bar-canvas').classList.contains('show') && !document.getElementById('gen-preview').classList.contains('is-bar')));

  // ===== 3. 画像から読む =====
  console.log(INJECT ? '' : '\n[3] 画像から読む');
  const barImg = (fmt, text, o = '') => `const b=document.createElement('canvas');JsBarcode(b,${JSON.stringify(text)},Object.assign({format:'${fmt}',width:3,height:100,margin:20},${o || '{}'}));return b;`;
  async function readImg(srcCode, wantText) {
    await page.goto(BASE + '/');
    await page.evaluate(async (src) => {
      const cv = (new Function('JsBarcode', src))(window.JsBarcode); const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
      window.QR_SCANNER.readImageFile(new File([blob], 'x.png', { type: 'image/png' }));
    }, srcCode);
    await page.waitForFunction(() => document.getElementById('result').classList.contains('show') || /見つかりませんでした/.test(document.getElementById('status').textContent), null, { timeout: 10000 }).catch(() => {});
    const shown = await page.evaluate(() => document.getElementById('result').classList.contains('show'));
    const got = shown ? (await page.textContent('.bar-code').catch(() => null)) : null;
    return { shown, got, kind: await page.textContent('#result-kind') };
  }
  for (const [fmt, text] of [['EAN13', '4901234567894'], ['EAN8', '12345670'], ['UPC', '036000291452'], ['CODE128', 'ABC-12345'], ['CODE39', 'HELLO-39'], ['ITF', '12345678'], ['codabar', 'A123456A']]) {
    const r = await readImg(barImg(fmt, text), text);
    check(`画像から ${fmt} を読む`, r.got === text, `got=${r.got}`);
  }
  let r = await readImg(`const b=document.createElement('canvas');JsBarcode(b,'4901234567894',{format:'EAN13',width:3,height:100,margin:20});const c=document.createElement('canvas');c.width=b.height;c.height=b.width;const x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(b,0,0);return c;`);
  check('縦向きのバーコードも読める', r.got === '4901234567894', `got=${r.got}`);
  r = await readImg(`const b=document.createElement('canvas');JsBarcode(b,'9784101010014',{format:'EAN13',width:2,height:80,margin:10});const c=document.createElement('canvas');c.width=1400;c.height=900;const x=c.getContext('2d');x.fillStyle='#887';x.fillRect(0,0,1400,900);x.filter='blur(1px)';x.drawImage(b,300,300);return c;`);
  check('背景付き・少しぼけた写真でも読める（ISBN-10も表示）', r.got === '9784101010014' && /4101010014|410101001X/i.test(await page.textContent('#result-val')), `got=${r.got}`);
  r = await readImg(`const c=document.createElement('canvas');c.width=300;c.height=300;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,300,300);return c;`);
  check('コードが無い画像は「見つかりません」で、結果を出さない', !r.shown && /見つかりませんでした/.test(await page.textContent('#status')));
  // QR を画像から読む回帰（作成したQRをそのまま）
  await page.goto(BASE + '/#create'); await page.reload(); await page.fill('#gen-input', 'hello-qr-123');
  await page.waitForFunction(() => /確認済み/.test(document.getElementById('gen-verify').textContent), null, { timeout: 5000 }).catch(() => {});
  const dq = page.waitForEvent('download'); await page.click('#gen-png'); const dq1 = await dq; const qrPath = path.join(tmp, 'qr.png'); await dq1.saveAs(qrPath);
  await page.goto(BASE + '/'); await page.setInputFiles('#file-input', qrPath);
  await page.waitForFunction(() => document.getElementById('result').classList.contains('show'), null, { timeout: 8000 }).catch(() => {});
  check('QRを画像から読む（回帰）', /hello-qr-123/.test(await page.textContent('#result-val')) && /テキスト|TEXT/.test(await page.textContent('#result-kind')));
  check('QRの結果には検索ボタンを出さない・「このQRを作る」', await page.isHidden('#search-btn') && /QR/.test(await page.textContent('#remake-btn')));

  // ===== 4. 結果の画面・履歴・XSS・検索 =====
  console.log(INJECT ? '' : '\n[4] 結果・履歴・XSS・検索ボタン');
  await page.goto(BASE + '/'); await page.evaluate(() => window.QR_SCANNER.onDetected('4901234567894', { format: 'EAN_13' }));
  check('JANの結果: 種類・桁数・用途（日本）・チェックデジット', /JAN・EAN-13/.test(await page.textContent('#result-val')) && /13桁/.test(await page.textContent('#result-val')) && /日本/.test(await page.textContent('#result-val')) && /正しい/.test(await page.textContent('#result-val')));
  check('検索ボタンはバーコードのときだけ出る', await page.isVisible('#search-btn') && /バーコードを作る/.test(await page.textContent('#remake-btn')));
  // 押したときだけ開く（押すまでは開かない）
  check('検索は押すまで開かない', (await page.evaluate(() => window.__opened.length)) === 0);
  await page.click('#search-btn');
  const op = await page.evaluate(() => window.__opened);
  check('押すと、番号を入れた検索ページを noopener で開く', op.length === 1 && /q=4901234567894$/.test(op[0][0]) && /noopener/.test(op[0][1]), JSON.stringify(op));
  // 「このバーコードを作る」で作成画面へ
  await page.click('#remake-btn');
  check('結果から「作る」へ引き継げる（形式・中身）', (await page.inputValue('#bar-input')) === '4901234567894' && (await page.inputValue('#bar-format')) === 'EAN13' && (await page.getAttribute('#type-bar', 'aria-checked')) === 'true');
  // XSS
  await page.goto(BASE + '/'); await page.evaluate(() => { window.__x = 0; window.QR_SCANNER.onDetected('<img src=x onerror="window.__x=1"><b>', { format: 'CODE_128' }); });
  await page.waitForTimeout(300);
  check('XSS: バーコードの中身のHTMLは実行されず文字として出る', (await page.evaluate(() => window.__x)) === 0 && /<img src=x/.test(await page.textContent('.bar-code')));
  // 履歴
  await page.goto(BASE + '/'); await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.check('#keep-history');
  await page.evaluate(() => { window.QR_SCANNER.onDetected('4901234567894', { format: 'EAN_13' }); });
  await page.reload();
  check('履歴: バーコードの形式つきで端末に残り、再読み込みで戻る', /JAN・EAN-13 · 4901234567894/.test(await page.textContent('#hist')));
  await page.evaluate(() => localStorage.setItem('qrscanner_history_v1', JSON.stringify({ v: 1, keep: true, items: [{ t: '1234', at: Date.now(), f: 'constructor' }, { t: '5678', at: Date.now(), f: 'EAN_13' }, { t: '9', at: 8.64e15 + 1, f: 'EAN_13' }] })));
  await page.reload();
  await page.evaluate(() => window.QR_SCANNER.onDetected('after-save', null)); // 読み込み後に保存し直させる
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('qrscanner_history_v1')).items);
  const hist = await page.textContent('#hist');
  check('履歴: 不正な形式名（constructor等）は捨てて保存し直さない・範囲外の時刻は落とす', !stored.some((it) => it.f === 'constructor') && !/constructor/.test(hist) && /1234/.test(hist) && /JAN・EAN-13 · 5678/.test(hist) && !/ · 9\b/.test(hist) && await page.evaluate(() => document.getElementById('history-count').textContent === '3'));
  await page.evaluate(() => localStorage.clear());

  // ===== 5. カメラ（偽の映像）=====
  console.log(INJECT ? '' : '\n[5] カメラでバーコードを読む');
  const b2 = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + path.join(tmp, 'cam.mjpeg')]);
  const c2 = await b2.newContext({ permissions: ['camera'] }); const p2 = await c2.newPage(); const errs2 = [];
  p2.on('pageerror', (e) => errs2.push(e.message));
  await p2.goto(BASE + '/'); await p2.click('#tgt-bar'); await p2.click('#start-btn');
  await p2.waitForFunction(() => document.getElementById('result').classList.contains('show'), null, { timeout: 15000 }).catch(() => {});
  check('カメラ映像の EAN-13 を実際に読む', (await p2.textContent('.bar-code').catch(() => '')) === '4901234567894', await p2.textContent('#camera-state-label'));
  check('カメラ読み取り中に例外が出ない', errs2.length === 0, errs2.join(' / '));
  // QRモードのままではバーコードを読まない（モードの意味）
  await p2.goto(BASE + '/'); await p2.click('#start-btn'); await p2.waitForTimeout(2500);
  check('QRモードではバーコードを読まない（モード切替が効いている）', !(await p2.evaluate(() => document.getElementById('result').classList.contains('show'))));
  await b2.close();

  // ===== 6. 外部通信・スマホ幅 =====
  console.log(INJECT ? '' : '\n[6] 外部通信・スマホ幅');
  check('外部への通信が無い', external.length === 0, external.join(' '));
  const m = await browser.newContext({ viewport: { width: 390, height: 844 } }); const mp = await m.newPage();
  await mp.goto(BASE + '/#create'); await mp.click('#type-bar'); await mp.fill('#bar-input', '490123456789'); await mp.waitForTimeout(800);
  const ov1 = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await mp.goto(BASE + '/'); await mp.click('#tgt-bar'); await mp.evaluate(() => window.QR_SCANNER.onDetected('9784101010014', { format: 'EAN_13' }));
  const ov2 = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('スマホ幅（390px）で横にはみ出さない（作成・結果）', ov1 <= 0 && ov2 <= 0, `作成=${ov1} 結果=${ov2}`);
  await m.close();

  await browser.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true });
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
