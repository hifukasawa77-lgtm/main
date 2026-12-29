// 盤面を見下ろすカメラ。焼き込み（scripts/pinball-bake/）と実行時の描画が同じ式を使う。
// ここを変えたら必ず焼き直す（node scripts/bake-pinball-table.mjs）。
import { RAILS, BUMPERS, TARGETS, SLINGS, POSTS, WIDTH, HEIGHT } from './engine.mjs';

/** 画面（キャンバス）の論理サイズ。盤面の論理座標 480×690 とは別物。 */
export const VIEW_W = 480;
export const VIEW_H = 636;

const TILT = 13 * Math.PI / 180;
export const CAMERA = { x: 244, y: 950, z: 1250, cos: Math.cos(TILT), sin: Math.sin(TILT) };

function depth(y, z) { return -(y - CAMERA.y) * CAMERA.sin - (z - CAMERA.z) * CAMERA.cos; }
function rise(y, z) { return (-(y - CAMERA.y) * CAMERA.cos + (z - CAMERA.z) * CAMERA.sin) / depth(y, z); }

// 手前の端で盤面の横幅 494 が画面幅に、手前の縁（y=703, 高さ20）が画面の下端に合うように決める。
export const FOCAL = VIEW_W / 494 * depth(690, 0);
export const SHIFT_X = VIEW_W / 2;
export const SHIFT_Y = VIEW_H + FOCAL * rise(703, 20);

/** 盤面の点 (x, y, 高さz) → 画面座標と、その場所の拡大率。 */
export function project(x, y, z = 0) {
  const w = depth(y, z);
  return [SHIFT_X + FOCAL * (x - CAMERA.x) / w, SHIFT_Y - FOCAL * rise(y, z), FOCAL / w];
}

/** 当たり判定の形の指紋。焼いた絵と engine.mjs がずれていないかを検査で突き合わせる。 */
export function geometryKey() {
  const source = JSON.stringify([RAILS, BUMPERS.map(b => [b.x, b.y, b.radius]), TARGETS, SLINGS, POSTS, WIDTH, HEIGHT, CAMERA, VIEW_W, VIEW_H]);
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619) >>> 0;
  return hash.toString(16).padStart(8, '0');
}
