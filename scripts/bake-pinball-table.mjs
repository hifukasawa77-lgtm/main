#!/usr/bin/env node
// NEON PINBALL の盤面を光線計算で焼き込む。
//   node scripts/bake-pinball-table.mjs                      全部（GPUつきのPCで約10分）
//   node scripts/bake-pinball-table.mjs --only lights,masks  一部だけ（base を先に焼いておく）
//   node scripts/bake-pinball-table.mjs --draft              荒い試し焼き（約1分）
// engine.mjs の座標・view.mjs のカメラ・layout.mjs のランプ・scripts/pinball-bake/ の絵や形を変えたら焼き直す。
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openBakery, root } from './pinball-bake/host.mjs';
import { geometryKey } from '../assets/pinball/view.mjs';

const args = process.argv.slice(2), draft = args.includes('--draft'), pick = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : ['base', 'lights', 'parts', 'masks', 'backdrop'];
const cache = join(tmpdir(), 'neon-pinball-bake'), out = join(root, 'assets/pinball/img'), manifest = join(root, 'assets/pinball/atlas.mjs'), SCALE = 3;
for (const folder of [cache, out]) mkdirSync(folder, { recursive: true });
const old = existsSync(manifest) ? (await import('file:///' + manifest.replaceAll('\\', '/'))).ATLAS : {};
const atlas = { ...old, geometry: geometryKey(), scale: SCALE, version: Date.now().toString(36) };
const { page, close } = await openBakery({ cache, out });
try {
  await page.evaluate(async scale => { window.bake = await import('/scripts/pinball-bake/page.mjs'); return bake.start(scale); }, SCALE);
  for (const [name, method, spp] of [['base', 'bakeBase', draft ? 24 : 192], ['lights', 'bakeLights', draft ? 12 : 64], ['parts', 'bakeParts', draft ? 16 : 112], ['masks', 'bakeMasks', 0], ['backdrop', 'bakeBackdrop', 0]]) {
    if (!pick.includes(name)) continue;
    const began = Date.now(), table = await page.evaluate(([call, samples]) => bake[call](samples), [method, spp]);
    if (table) atlas[name] = table;
    console.log(`✓ ${name} ${Math.round((Date.now() - began) / 1000)}秒`);
  }
} finally { await close(); }
const rows = table => Object.entries(table ?? {}).sort(([a], [b]) => a < b ? -1 : 1).map(([key, value]) => `    ${key}: ${JSON.stringify(value)}`).join(',\n');
writeFileSync(manifest, `// 自動生成（scripts/bake-pinball-table.mjs）。手で直さない。\n// 名前: [切り出しx, y, 幅, 高さ, 画面x, 画面y, 画面での幅, 高さ]（画面側は scale 倍の画素）\nexport const ATLAS = {\n  geometry: '${atlas.geometry}', scale: ${atlas.scale}, version: '${atlas.version}',\n  lights: {\n${rows(atlas.lights)}\n  },\n  parts: {\n${rows(atlas.parts)}\n  },\n  masks: {\n${rows(atlas.masks)}\n  }\n};\n`);
console.log('✓ assets/pinball/atlas.mjs');
