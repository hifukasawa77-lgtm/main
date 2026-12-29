import { writeFileSync } from 'node:fs';
import { openBakery } from './host.mjs';
// 使い方: node scripts/pinball-bake/try.mjs 出力先 倍率 光線数 '{設定}' 露出 絵の名前
// 設定に light / lamp の id を書くと、その灯りだけを点けた層を確かめられる。
const [, , out, scale = '1', spp = '16', json = '{}', exposure = '1', arts = '', name = 'preview'] = process.argv;
const { page, close } = await openBakery({});
const save = (name, url) => writeFileSync(`${out}/${name}`, Buffer.from(url.split(',')[1], 'base64'));
try {
  console.log(await page.evaluate(async s => { const t = performance.now(); window.bake = await import('/scripts/pinball-bake/page.mjs'); return [...bake.start(s), Math.round(performance.now() - t) + 'ms']; }, +scale));
  for (const art of arts.split(',').filter(Boolean)) save(`art-${art}.webp`, await page.evaluate(n => bake.artwork(n), art));
  const [url, ms] = await page.evaluate(([o, e]) => bake.preview(o, e), [{ spp: +spp, ...JSON.parse(json) }, +exposure]);
  save(name + '.png', url); console.log(Math.round(ms) + 'ms');
} finally { await close(); }
