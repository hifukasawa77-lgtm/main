// 焼き込み用のブラウザを立てる（GPUつきの Chrome。無ければ同梱の Chromium）。
import { createReadStream, createWriteStream } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../..', import.meta.url));
const types = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json' };

/** cache: 途中経過の置き場（リポジトリの外）。out: 仕上がりの置き場。 */
export async function openBakery({ cache = null, out = null } = {}, angle = process.env.PINBALL_ANGLE || 'vulkan') {
  const { chromium } = await import('playwright');
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/') return res.writeHead(200, { 'Content-Type': types['.html'] }).end('<!doctype html><title>bake</title>');
    const [, area, name] = path.match(/^\/(cache|out)\/([\w.-]+)$/) ?? [], folder = { cache, out }[area];
    if (area && !folder) return res.writeHead(404).end();
    if (area && req.method === 'PUT') return void req.pipe(createWriteStream(resolve(folder, name))).on('finish', () => res.writeHead(204).end());
    const file = area ? resolve(folder, name) : resolve(root, '.' + path);
    if (!area && !file.startsWith(resolve(root))) return res.writeHead(404).end();
    createReadStream(file).on('error', () => res.writeHead(404).end()).once('open', () => res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' })).pipe(res);
  });
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  const args = ['--use-angle=' + angle, '--ignore-gpu-blocklist', '--enable-gpu'];
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args }).catch(() => chromium.launch({ headless: true, args }));
  const page = await browser.newPage();
  page.on('pageerror', error => console.error('ページ例外:', error.message));
  page.on('console', message => { if (message.type() === 'error' && !message.text().includes('404')) console.error('ページ:', message.text().slice(0, 1500)); else if (message.type() === 'info') console.log(message.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  return { page, close: async () => { await browser.close(); server.close(); } };
}
