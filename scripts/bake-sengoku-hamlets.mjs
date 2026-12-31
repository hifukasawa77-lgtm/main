#!/usr/bin/env node
/**
 * bake-sengoku-hamlets.mjs — 城下町・村・国人衆の脇道の置き場所を決めて assets/js/sengoku-hamlets-data.js へ書く。
 * 決め方は assets/js/sengoku-hamlets.js の plan()。海・川・街道・城・町・施設・産地をよける。
 * 城・施設・町・産地・川・街道のどれかを動かしたら焼き直す（bake-sengoku-network.mjs のあと）。検査: scripts/verify-sengoku-hamlets.mjs
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(q.url.includes('favicon') ? 204 : 404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--mute-audio'] }), page = await browser.newPage(); page.on('pageerror', e => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/sengoku.html`); await page.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 90000 });
const P = await page.evaluate(async () => { const s = new MapScene(buildGameState(1560, 'uesugi', 'normal')); game.changeScene(s); for (let i = 0; i < 300 && !(SengokuHamlets.field() && SengokuHamlets.relief()); i++) await new Promise(r => setTimeout(r, 100)); return SengokuHamlets.relief() ? SengokuHamlets.plan(s) : null; });
await browser.close(); server.close(); if (!P) { console.error('地形の絵が読めず、決められなかった'); process.exit(1); }
const row = o => Object.entries(o).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n');
fs.writeFileSync(path.join(ROOT, 'assets/js/sengoku-hamlets-data.js'), `/* 自動生成: node scripts/bake-sengoku-hamlets.mjs（手で直さない）。x,y は元の地図絵（1672×941）の画素\n   joka 城下町 [決めたときの城の x, y, 並べ方, 家ごとに dx×20, dy×20, 向き+16×種類 …]（near は一枚絵: x, y, 絵, 率） / mura 村 [x, y, 絵] / paths 国人衆の砦から街道への道 / spurs 城から街道への道 {at 城の x, y, w:[{k 2道・9渡し, p}]}（w が空なら街道が城を通る） */\nwindow.SENGOKU_HAMLETS={joka:{\n${row(P.joka)}},\nmura:${JSON.stringify(P.mura)},\npaths:{\n${row(P.paths)}},\nspurs:{\n${row(P.spurs)}}};\n`);
const kinds = {}; for (const v of Object.values(P.joka)) kinds[v[2]] = (kinds[v[2]] || 0) + 1; console.log('城下町', Object.keys(P.joka).length, JSON.stringify(kinds), '家', Object.values(P.joka).reduce((a, v) => a + (v.length - 3) / 3, 0), '村', P.mura.length, '脇道', Object.values(P.paths).filter(v => v.p).length + '/' + Object.keys(P.paths).length, '城の道', Object.values(P.spurs).filter(v => v.w.length).length, '渡し', Object.entries(P.spurs).filter(v => v[1].w.some(q => q.k === 9)).map(v => v[0]).join());
