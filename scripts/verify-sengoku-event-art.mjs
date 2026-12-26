#!/usr/bin/env node
/*
 * verify-sengoku-event-art.mjs — 歴史イベントの絵が、縦横比を保って描かれているかを機械検査する
 *
 * アトラスのコマを表示枠へ引き伸ばしても例外は出ず、人が横に太って見えるだけで気付きにくい。
 * 全イベントを実際に描かせ、drawImage へ渡る切り出しと描画先の比率を比べる。
 *
 * 使い方: node scripts/verify-sengoku-event-art.mjs [--inject] [--shot 保存先.png]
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
  ['コマを枠へ引き伸ばす', 'sh=h/scale;\n  const top', 'sh=ih;\n  const top', 1],
  ['隣のコマへはみ出す', 'sh/2, 0, ih-sh);', 'sh/2, -ih, ih-sh);', 2],
  ['顔の高さを見ない', '(focus===undefined?0.42:focus)', '1', 3],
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
  const server = await serve(patch), browser = await launch(), failed = new Set();
  const say = (n, ok, text, detail) => { if (!ok) failed.add(n); if (!quiet) console.log(`  ${ok ? '✓' : '✗'} ${n}. ${text}${!ok ? '\n      ' + JSON.stringify(detail).slice(0, 700) : ''}`); };
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await p.goto(`http://127.0.0.1:${server.address().port}/sengoku.html`);
    await p.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 120000 });
    const r = await p.evaluate(async () => {
      const ids = ALL_GAME_EVENT_DEFS.map(e => e.id), out = { n: ids.length, atlas: 0, blank: [], stretched: [], outside: [], hidden: [], unknown: Object.keys(EVENT_ART_FOCUS).filter(k => !ids.includes(k)) };
      const cellOf = id => { const e = EARLY_EVENT_ART_CELLS[id]; if (e) return { key: e.assetKey, c: e.col, r: e.row, C: 4, R: 2 }; const o = HISTORICAL_EVENTS.find(x => x.id === id); return o && o.atlas && !(EVENT_ART_KEYS[id] || o.assetKey) ? { key: o.atlas, c: o.col, r: o.row, C: 5, R: 5 } : null; };
      const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; const x = cv.getContext('2d');
      for (const id of ids) for (const [w, h] of [[1536, 864], [900, 380], [400, 520]]) {
        let a = null; const c = cellOf(id), t0 = performance.now();
        // 絵は使う時に読み込まれる。それまでは別の絵で代用されるので、本来の絵が描かれるまで待つ
        while (!a && performance.now() - t0 < 30000) { x.drawImage = (...v) => { a = v; }; drawGameEventArt(x, id, 0, 0, w, h); delete x.drawImage; if (a && c && a[0] !== ASSETS.img[c.key]) a = null; if (!a) await new Promise(q => setTimeout(q, 100)); }
        if (!a) { out.blank.push(id); continue; }
        const [im, sx, sy, sw, sh, , , dw, dh] = a; if (Math.abs((sw / sh) / (dw / dh) - 1) > 0.01) out.stretched.push(id + ' ' + w + 'x' + h);
        if (!c) continue; out.atlas++;
        const cw = im.naturalWidth / c.C, ch = im.naturalHeight / c.R;
        if (sx < c.c * cw - .5 || sy < c.r * ch - .5 || sx + sw > (c.c + 1) * cw + .5 || sy + sh > (c.r + 1) * ch + .5) out.outside.push(id + ' ' + w + 'x' + h);
        const f = EVENT_ART_FOCUS[id], at = c.r * ch + f * ch; if (f !== undefined && (at < sy || at > sy + sh)) out.hidden.push(id + ' ' + w + 'x' + h);
      }
      return out;
    });
    say(1, r.n > 100 && !r.blank.length && !r.stretched.length, `全${r.n}イベントの絵が、縦横比を保って描かれる`, r);
    say(2, r.atlas > 150 && !r.outside.length, 'アトラスの隣のコマがはみ出さない', r);
    say(3, !r.hidden.length && !r.unknown.length, '指定した顔や城の高さが、切り抜きの中に入る', r);
    if (shot) {
      const png = await p.evaluate(() => { const ids = ALL_GAME_EVENT_DEFS.map(e => e.id).filter(id => EARLY_EVENT_ART_CELLS[id] || (HISTORICAL_EVENTS.find(o => o.id === id && o.atlas && !o.assetKey) && !EVENT_ART_KEYS[id])); const c = document.createElement('canvas'); c.width = 8 * 240; c.height = Math.ceil(ids.length / 8) * 135; const x = c.getContext('2d'); ids.forEach((id, i) => drawGameEventArt(x, id, i % 8 * 240, Math.floor(i / 8) * 135, 238, 133)); return c.toDataURL(); });
      fs.writeFileSync(shot, Buffer.from(png.split(',')[1], 'base64'));
    }
  } finally { await browser.close(); server.close(); }
  return failed;
}

const shotAt = process.argv.indexOf('--shot');
if (process.argv.includes('--inject')) {
  console.log('=== 故障注入 ===');
  const ok = await Promise.all(FAULTS.map(async ([name, from, to, want]) => {
    let hit = false; const failed = await run(s => { hit = s.split(from).length === 2; return s.replace(from, () => to); }, true);
    const good = hit && failed.has(want); console.log(`  ${good ? '✓' : '✗'} ${name} → 検査${want}${good ? 'で検出' : hit ? 'をすり抜けた' : 'の置換元が見つからない'}`); return good;
  }));
  process.exit(ok.every(Boolean) ? 0 : 1);
}
console.log('=== 歴史イベントの絵の検査 ===');
const failed = await run(null, false, shotAt > 0 ? process.argv[shotAt + 1] : null);
console.log(failed.size ? `\n✗ 失敗: 検査 ${[...failed].join(', ')}` : '\n✓ すべて合格');
process.exit(failed.size ? 1 : 0);
