// 金属の球。毎フレーム、球の表面で跳ね返った視線の先（盤面・ランプ・天井の照明）を拾って描く。
import { CAMERA, VIEW_H, VIEW_W, project } from './view.mjs';

const TINTS = [[1, 1, 1], [.93, .84, 1.08], [1.1, .95, .72]];
const MAP_W = VIEW_W / 2;
const MAP_H = VIEW_H / 2;

const smooth = (from, to, value) => { const t = Math.max(0, Math.min(1, (value - from) / (to - from))); return t * t * (3 - 2 * t); };
const window2 = (x, y, cx, cy, w, h, soft) => smooth(w + soft, w - soft, Math.abs(x - cx)) * smooth(h + soft, h - soft, Math.abs(y - cy));

export class BallPainter {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.map = null;
    this.image = null;
  }

  /** 映り込みの元になる縮小版の盤面 */
  setTable(image) {
    const canvas = document.createElement('canvas');
    canvas.width = MAP_W;
    canvas.height = MAP_H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, MAP_W, MAP_H);
    this.map = ctx.getImageData(0, 0, MAP_W, MAP_H).data;
  }

  /** 球1個を this.canvas へ描き、置く位置（画面の論理座標）と大きさを返す。lights: [{x,y,color,level,power}] */
  paint(ball, index, scale, lights) {
    const { x, y, radius } = ball;
    const [sx, sy, zoom] = project(x, y, radius);
    const r = radius * zoom * scale;
    const size = Math.ceil(r * 2) + 3;
    const half = size / 2;
    if (this.canvas.width !== size) this.canvas.width = this.canvas.height = size;
    if (this.image?.width !== size) this.image = this.ctx.createImageData(size, size);
    const pixels = this.image.data;
    const map = this.map;
    const tint = TINTS[index % 3];

    // 球からカメラへの向き V と、画面の右 R・下 D
    let vx = CAMERA.x - x, vy = CAMERA.y - y, vz = CAMERA.z - radius;
    const length = Math.hypot(vx, vy, vz);
    vx /= length; vy /= length; vz /= length;
    let dx = -vx * vy, dy = 1 - vy * vy, dz = -vz * vy;
    const down = Math.hypot(dx, dy, dz);
    dx /= down; dy /= down; dz /= down;
    const rx = dy * vz - dz * vy, ry = dz * vx - dx * vz, rz = dx * vy - dy * vx;

    for (let j = 0, at = 0; j < size; j++) {
      for (let i = 0; i < size; i++, at += 4) {
        const u = (i + .5 - half) / r, v = (j + .5 - half) / r, q = u * u + v * v;
        const cover = Math.max(0, Math.min(1, (1 - Math.sqrt(q)) * r + .5));
        if (!cover) { pixels[at + 3] = 0; continue; }
        const w = Math.sqrt(Math.max(0, 1 - q));
        const nx = rx * u + dx * v + vx * w, ny = ry * u + dy * v + vy * w, nz = rz * u + dz * v + vz * w;
        const ox = 2 * w * nx - vx, oy = 2 * w * ny - vy, oz = 2 * w * nz - vz;
        let red, green, blue;
        if (oz < -.03) {
          // 盤面に当たる向き: 当たった場所の色と、その近くで点いているランプ
          const t = Math.min(170, radius * (1 + nz) / -oz);
          const hx = x + nx * radius + ox * t, hy = y + ny * radius + oy * t;
          const [mx, my] = project(hx, hy, 0);
          const px = Math.max(0, Math.min(MAP_W - 1, mx / 2 | 0)), py = Math.max(0, Math.min(MAP_H - 1, my / 2 | 0));
          const k = (py * MAP_W + px) * 4;
          const near = .22 + .86 * smooth(0, radius * 1.5, t);
          if (map) { red = map[k] * near; green = map[k + 1] * near; blue = map[k + 2] * near; } else { red = 40 * near; green = 46 * near; blue = 92 * near; }
          for (const light of lights) {
            const lx = light.x - hx, ly = light.y - hy, glow = light.level * light.power / (lx * lx + ly * ly + 260);
            red += light.color[0] * glow; green += light.color[1] * glow; blue += light.color[2] * glow;
          }
        } else {
          // 上向き: 店の天井・四角い照明・奥の看板。真ん中が暗いと盤面に紛れるので、明るめの天井にしてある
          const up = Math.max(.03, oz), cx = ox / up, cy = oy / up;
          const wide = smooth(.1, 2.6, Math.hypot(cx, cy)), low = smooth(-.4, 1.6, cy);
          const lamp = window2(cx, cy, -.5, -.42, .34, .3, .16), strip = window2(cx, cy, .72, .3, .09, .62, .07) * .55;
          const glass = window2(cx, cy, .1, -2.3, 1.5, .55, .35) * .6;
          red = 136 + 52 * wide - 34 * low + 170 * lamp + 120 * strip + 40 * glass; green = 146 + 54 * wide - 36 * low + 166 * lamp + 124 * strip + 56 * glass; blue = 168 + 60 * wide - 32 * low + 150 * lamp + 120 * strip + 80 * glass;
        }
        const rim = Math.pow(1 - w, 4) * 74;
        pixels[at] = (red * .96 + rim) * tint[0];
        pixels[at + 1] = (green * .98 + rim) * tint[1];
        pixels[at + 2] = (blue + rim * 1.15) * tint[2];
        pixels[at + 3] = cover * 255;
      }
    }
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.putImageData(this.image, 0, 0);
    return { x: sx, y: sy, size: size / scale };
  }
}
