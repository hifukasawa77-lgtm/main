#!/usr/bin/env node
// scripts/guides-data.mjs から guides/ の解説ページと一覧を作る。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from './guides-data.mjs';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const BASE = 'https://hifukasawa77-lgtm.github.io/main/';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function page(url, title, desc, body) {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}｜hideの部屋</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<style>
body{margin:0;background:#0b0d17;color:#e8eaf2;font:16px/1.9 system-ui,sans-serif}
header,main,footer{max-width:760px;margin:auto;padding:20px}
a{color:#67e8f9}h1{font-size:1.6rem;line-height:1.4}h2{font-size:1.2rem;border-left:4px solid #a78bfa;padding-left:10px;margin-top:32px}
.play{display:inline-block;border:1px solid #67e8f9;border-radius:10px;padding:10px 18px;text-decoration:none}
nav a{margin-right:16px}footer{color:#a7adc2}
</style>
</head>
<body>
<header><nav><a href="../index.html">hideの部屋 / Home</a><a href="index.html">作品ガイド / Guides</a></nav></header>
<main>
${body}
</main>
<footer><nav><a href="../index.html#about">運営者 / About</a><a href="../index.html#contact">お問い合わせ / Contact</a><a href="../privacy.html">プライバシーポリシー / Privacy</a></nav></footer>
</body>
</html>
`;
}
fs.mkdirSync('guides', { recursive: true });
for (const g of GUIDES) {
  const body = `<h1>${esc(g.name)} の遊び方と制作メモ</h1>
<p lang="en">Guide: ${esc(g.en)}</p>
<p>${esc(g.lead)}</p>
<p><a class="play" href="../${g.page}">${esc(g.name)}を開く / Open</a></p>
${g.sec.map(([h, p]) => `<h2>${esc(h)}</h2>\n<p>${esc(p)}</p>`).join('\n')}`;
  fs.writeFileSync(`guides/${g.slug}.html`, page(`${BASE}guides/${g.slug}.html`, `${g.name}の遊び方`, g.lead, body));
}
fs.writeFileSync('guides/index.html', page(`${BASE}guides/index.html`, '作品ガイド', '主な作品の遊び方、こつ、制作メモをまとめたページです。',
  `<h1>作品ガイド</h1>\n<p lang="en">How to play, tips and development notes.</p>\n<ul>\n${GUIDES.map((g) => `<li><a href="${g.slug}.html">${esc(g.name)}</a> — ${esc(g.lead)}</li>`).join('\n')}\n</ul>`));
console.log(`guides: ${GUIDES.length + 1} pages`);
