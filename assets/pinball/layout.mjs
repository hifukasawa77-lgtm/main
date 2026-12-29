// 盤面に埋め込まれたランプの配置。焼き込みと実行時（点灯・球への映り込み）が共有する。
import { BUMPERS, SLINGS, TARGETS } from './engine.mjs';

const CYAN = [.35, .85, 1];
const VIOLET = [.66, .42, 1];
const GOLD = [1, .68, .24];
const WHITE = [1, .93, .82];

const arc = (index, count, from, to) => (from + (to - from) * index / (count - 1)) * Math.PI / 180;

/** kind: round=丸い埋込ランプ / arrow=三角の矢印 / star=星 / wide=大きな惑星 */
export const LAMPS = [
  ...[0, 1, 2, 3, 4].map(i => {
    const angle = arc(i, 5, 152, 28);
    return { id: 'mission' + i, kind: 'round', x: 234 + 116 * Math.cos(angle), y: 366 + 116 * Math.sin(angle), r: 11.5, color: i < 3 ? CYAN : i === 3 ? VIOLET : GOLD, text: String(i + 1) };
  }),
  ...['×2', '×3', '×5', '×10'].map((text, i) => ({
    id: 'multi' + i, kind: 'round', x: 234 + [-51, -17.5, 17.5, 51][i], y: [528, 541, 541, 528][i], r: 11, color: [CYAN, CYAN, VIOLET, GOLD][i], text
  })),
  ...TARGETS.map(([x1, y1, x2, y2], i) => {
    const side = i < 2 ? 1 : -1;
    const dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy);
    const nx = Math.abs(dy) / length * side, ny = -dx / length * Math.sign(dy) * side;
    return { id: 'target' + i, kind: 'arrow', x: (x1 + x2) / 2 + nx * 23, y: (y1 + y2) / 2 + ny * 23, r: 10, color: GOLD, angle: Math.atan2(-ny, -nx) };
  }),
  { id: 'bonus', kind: 'star', x: 220, y: 214, r: 15, color: GOLD, text: '×2' },
  { id: 'extra', kind: 'round', x: 240, y: 586, r: 13.5, color: GOLD, text: '+1' },
  { id: 'planet', kind: 'wide', x: 234, y: 366, r: 84, color: VIOLET }
];

/** 発射レーンの山形ランプ（手前から奥へ） */
export const CHEVRONS = Array.from({ length: 9 }, (_, i) => ({ x: 449, y: 604 - i * 52, r: 9 }));

/** 部品の中に入っていて、点くと周りを照らす電球。 */
export const FLASHERS = [
  ...BUMPERS.map((b, i) => ({ id: 'bumper' + i, x: b.x, y: b.y, z: 13, r: 5, power: 190, color: [CYAN, VIOLET, GOLD][i], reach: 150 })),
  ...SLINGS.map(([x1, y1, x2, y2], i) => ({ id: 'sling' + i, x: (x1 + x2) / 2 + (i ? 15 : -15), y: (y1 + y2) / 2 + 5, z: 11, r: 4, power: 120, color: WHITE, reach: 120 })),
  { id: 'dome0', x: 36, y: 38, z: 22, r: 5, power: 420, color: VIOLET, reach: 330 },
  { id: 'dome1', x: 449, y: 42, z: 22, r: 5, power: 420, color: CYAN, reach: 330 }
];

/** フリッパーの焼き込みコマ数（休みの角度→上げきった角度） */
export const FLIPPER_FRAMES = 12;
/** 発射棒を引いたコマ数 */
export const PLUNGER_FRAMES = 6;
export const PLUNGER_TRAVEL = 17;
