import { BUMPERS, TARGETS, RAILS, SLINGS, POSTS, tip, clamp } from './engine.mjs';
import { CAMERA, VIEW_H, VIEW_W, project } from './view.mjs';
import { CHEVRONS, FLASHERS, FLIPPER_FRAMES, LAMPS, PLUNGER_FRAMES } from './layout.mjs';
import { ATLAS } from './atlas.mjs';
import { BallPainter } from './ball.mjs';

const TAU = Math.PI * 2;
const CYAN = '#8deaff';
const VIOLET = '#c8afff';
const GOLD = '#ffd68d';
const FONT = '"Bahnschrift", "Segoe UI", "Hiragino Sans", sans-serif';
const SWING = .9;

// 球への映り込みに使うランプの位置（焼いた光の層と同じ名前）
const SOURCES = [
  ...FLASHERS.map(({ id, x, y, color }) => ({ id, x, y, color, power: id.startsWith('dome') ? 190000 : 120000 })),
  ...LAMPS.map(({ id, x, y, color, kind }) => ({ id, x, y, color, power: kind === 'wide' ? 150000 : 62000 })),
  ...CHEVRONS.map(({ x, y }, i) => ({ id: 'lane' + i, x, y, color: [.35, .85, 1], power: 42000 }))
];
const LIGHTS = Object.keys(ATLAS.lights);

function polyline(ctx, points, z, width, color) {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(...project(points[i], points[i + 1], z).slice(0, 2));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function circle(ctx, x, y, r, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // 描く前に展開しておく（最初の1回だけ画面が引っかかるのを防ぐ）
    image.onload = () => image.decode().then(() => resolve(image), () => resolve(image));
    image.onerror = () => reject(new Error(file));
    // 焼き直すと中身だけが変わるので、版を付けて古い絵が残らないようにする
    image.src = new URL(`./img/${file}?v=${ATLAS.version}`, import.meta.url).href;
  });
}

export class Renderer {
  constructor(canvas, onReady = () => {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.backdrop = document.createElement('canvas');
    this.painter = new BallPainter();
    this.shade = document.createElement('canvas');
    this.images = {};
    this.parts = new Map();
    this.levels = Object.fromEntries(LIGHTS.map(id => [id, 0]));
    this.flash = {};
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.pulses = 0;
    this.pulseClock = 0;
    this.shake = 0;
    this.quality = 2;
    this.reduced = false;
    this.scale = 0;
    this.active = [];
    for (const name of ['table', 'lights', 'parts', 'masks']) {
      loadImage(name + '.webp').then(image => {
        this.images[name] = image;
        if (name === 'table') this.painter.setTable(image);
        this.prepare();
        onReady();
      }).catch(() => { /* 絵が届かないときは図形だけの盤面で遊べる */ });
    }
  }

  resize() {
    const cap = matchMedia('(pointer: coarse)').matches ? 2 : 2.4;
    const scale = clamp(this.canvas.clientWidth * Math.min(devicePixelRatio, 2.5) / VIEW_W, .7, cap);
    const width = Math.round(VIEW_W * scale);
    if (this.canvas.width === width && this.scale) return;
    this.scale = width / VIEW_W;
    this.canvas.width = this.backdrop.width = width;
    this.canvas.height = this.backdrop.height = Math.round(VIEW_H * this.scale);
    this.prepare();
  }

  /** 下地と可動部品を、今の画面の大きさに1回だけ縮めておく（毎フレーム縮めると境目がちらつく） */
  prepare() {
    const { table, parts } = this.images;
    if (!table || !this.scale) return;
    const { width, height } = this.backdrop;
    const base = this.backdrop.getContext('2d', { alpha: false });
    base.imageSmoothingQuality = 'high';
    base.drawImage(table, 0, 0, width, height);
    this.parts.clear();
    if (!parts) return;
    const ratio = width / table.naturalWidth;
    for (const [name, [sx, sy, w, h, x, y]] of Object.entries(ATLAS.parts)) {
      const left = Math.ceil(x * ratio), top = Math.ceil(y * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor((x + w) * ratio) - left);
      canvas.height = Math.max(1, Math.floor((y + h) * ratio) - top);
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(parts, sx, sy, w, h, x * ratio - left, y * ratio - top, w * ratio, h * ratio);
      this.parts.set(name, { canvas, x: left, y: top });
    }
  }

  setReduced(reduced) {
    this.reduced = reduced;
    if (reduced) this.clear();
  }

  clear() {
    this.particles.length = this.ripples.length = this.popups.length = 0;
    for (const id of LIGHTS) this.levels[id] = 0;
    this.flash = {};
    this.pulses = this.pulseClock = this.shake = 0;
  }

  event(event) {
    const { type, index, x, y, power } = event;
    if (type === 'score') {
      if (this.popups.length >= 12) this.popups.shift();
      if (!this.reduced) this.popups.push({ x: clamp(x, 35, 445), y: y - 12, value: event.points, life: .85 });
    }
    if (type === 'nudge' && !this.reduced && this.quality > 0) this.shake = .14;
    if (type === 'bumper') {
      this.flash['bumper' + index] = 1;
      if (!this.reduced && this.quality > 0 && this.ripples.length < 10) this.ripples.push({ x, y, life: .36, color: BUMPERS[index].color });
    }
    if (type === 'sling') this.flash['sling' + (x < 234 ? 0 : 1)] = 1;
    // 大きな灯りの点滅は1秒に3回未満に抑える（光過敏への配慮）
    if (!this.reduced && ['multiball', 'mission', 'bank', 'extra', 'daily'].includes(type)) this.pulses = Math.max(this.pulses, type === 'multiball' || type === 'extra' ? 5 : 3);

    if (this.reduced || this.quality === 0 || !['bumper', 'sling', 'target', 'strike', 'rail', 'transfer'].includes(type)) return;
    const cap = this.quality === 2 ? 110 : 38;
    const count = type === 'rail' ? (power > .4 ? 4 : 1) : this.quality === 2 ? 14 : 6;
    const color = type === 'target' ? GOLD : type === 'bumper' ? BUMPERS[index].color : type === 'rail' ? '#fff0cf' : CYAN;
    for (let i = 0; i < count && this.particles.length < cap; i++) {
      const angle = Math.random() * TAU;
      const speed = 29 + Math.random() * 200;
      this.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .2 + Math.random() * .22, color });
    }
  }

  /** 各ランプの点き具合の目標値 */
  goals(game) {
    const goal = {};
    const time = game.time;
    const wave = speed => this.reduced ? .8 : .55 + .45 * Math.sin(time * speed);
    if (game.state === 'ready') {
      for (const lamp of LAMPS) goal[lamp.id] = lamp.kind === 'wide' ? .28 : .8;
      CHEVRONS.forEach((_, i) => { goal['lane' + i] = .7; });
      for (const { id } of FLASHERS) goal[id] = id.startsWith('dome') ? .14 : .3;
      return goal;
    }
    if (game.tilt > 0) return goal;
    for (let i = 0; i < 5; i++) goal['mission' + i] = i < game.mission ? .85 : i === game.mission ? .25 + .75 * wave(5) : 0;
    [2, 3, 5, 10].forEach((value, i) => { goal['multi' + i] = game.multiplier >= value ? 1 : 0; });
    for (let i = 0; i < 4; i++) goal['target' + i] = game.targetMask & (1 << i) ? 1 : 0;
    goal.bonus = game.bonus > 0 ? wave(game.bonus < 6 ? 11 : 6) : 0;
    goal.extra = game.extraBalls > 0 ? .9 : 0;
    goal.planet = game.balls.length > 1 ? .35 + .45 * wave(4) : 0;
    if (game.balls.some(ball => ball.lane)) {
      CHEVRONS.forEach((_, i) => {
        goal['lane' + i] = game.charge > 0 ? (game.charge * CHEVRONS.length > i ? 1 : .06) : this.reduced ? .5 : Math.max(0, 1 - ((time * 9 - i) % 9 + 9) % 9 / 3.2) * .9;
      });
    }
    if (this.pulses > 0) { const side = Math.floor(this.pulses) % 2; goal['dome' + side] = .85; }
    return goal;
  }

  update(dt, game) {
    this.shake = Math.max(0, this.shake - dt);
    if (this.pulses > 0) this.pulses = Math.max(0, this.pulses - dt * 2.6);
    for (const id of Object.keys(this.flash)) { this.flash[id] *= Math.exp(-dt * 8.5); if (this.flash[id] < .02) delete this.flash[id]; }
    const goal = this.goals(game);
    for (const id of LIGHTS) {
      const next = goal[id] ?? 0;
      this.levels[id] += (next - this.levels[id]) * (1 - Math.exp(-dt * (next > this.levels[id] ? 34 : 11)));
    }
    for (const group of [this.particles, this.ripples, this.popups]) {
      for (let i = group.length - 1; i >= 0; i--) {
        const item = group[i];
        item.life -= dt;
        if (item.life <= 0) group.splice(i, 1);
      }
    }
    for (const spark of this.particles) {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 200 * dt;
    }
    for (const popup of this.popups) popup.y -= dt * 34;
    const length = this.reduced ? 0 : [2, 5, 9][this.quality];
    for (const ball of game.balls) {
      if (ball.lane || !length) { ball.trail.length = 0; continue; }
      ball.trail.push([ball.x, ball.y]);
      while (ball.trail.length > length) ball.trail.shift();
    }
  }

  part(name) {
    const sprite = this.parts.get(name);
    if (sprite) this.ctx.drawImage(sprite.canvas, sprite.x, sprite.y);
  }

  /** 動く部品を、今の状態で焼いた絵に差し替える */
  drawParts(game) {
    for (let i = 0; i < 4; i++) if (game.targetMask & (1 << i)) this.part('down' + i);
    for (let i = 0; i < 3; i++) if (this.flash['bumper' + i] > .55) this.part('ring' + i);
    for (let i = 0; i < 2; i++) if (this.flash['sling' + i] > .52) this.part('kick' + i);
    const pull = Math.round(game.charge * (PLUNGER_FRAMES - 1));
    if (pull) this.part('plunger' + pull);
    game.flippers.forEach((flipper, side) => {
      const frame = Math.round(clamp(Math.abs(flipper.angle - flipper.rest) / SWING, 0, 1) * (FLIPPER_FRAMES - 1));
      if (frame) this.part(`flip${side}_${frame}`);
    });
  }

  drawLights(game) {
    const { ctx } = this;
    const image = this.images.lights;
    const ratio = this.canvas.width / (VIEW_W * ATLAS.scale);
    const ready = game.state === 'ready';
    const goal = ready ? this.goals(game) : null;
    this.active.length = 0;
    ctx.globalCompositeOperation = 'lighter';
    for (const id of LIGHTS) {
      const flash = (this.flash[id] ?? 0) * (this.reduced ? .45 : 1);
      const level = Math.min(1, ready ? goal[id] ?? 0 : Math.max(this.levels[id], flash));
      if (level < .015) continue;
      const source = SOURCES.find(lamp => lamp.id === id);
      if (source) this.active.push({ ...source, level });
      if (!image) continue;
      const [sx, sy, w, h, x, y, dw, dh] = ATLAS.lights[id];
      ctx.globalAlpha = level;
      ctx.drawImage(image, sx, sy, w, h, x * ratio, y * ratio, dw * ratio, dh * ratio);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /** 球より手前にある部品の形で、球と影の絵を切り欠く。place はその絵を置く中心と大きさ */
  hide(ctx, ball, place, game) {
    const image = this.images.masks;
    const { scale } = this;
    const left = place.x - place.size / 2, top = place.y - place.size / 2;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    if (image) {
      const toX = CAMERA.x - ball.x, toY = CAMERA.y - ball.y;
      const before = (x, y) => (x - ball.x) * toX + (y - ball.y) * toY > 0;
      const cut = (name, alpha = .9) => {
        const [sx, sy, w, h, x, y, dw, dh] = ATLAS.masks[name], k = 1 / ATLAS.scale;
        if (x * k > left + place.size || y * k > top + place.size || (x + dw) * k < left || (y + dh) * k < top) return;
        ctx.globalAlpha = alpha;
        ctx.drawImage(image, sx, sy, w, h, x * k, y * k, dw * k, dh * k);
      };
      cut('apron', 1);
      cut('plate0', .8); cut('plate1', .8);
      cut('guide0', 1); cut('guide1', 1);
      BUMPERS.forEach((b, i) => before(b.x, b.y) && cut('bumper' + i));
      POSTS.forEach(([x, y], i) => before(x, y) && cut('post' + i));
      TARGETS.forEach(([x1, y1, x2, y2], i) => !(game.targetMask & (1 << i)) && before((x1 + x2) / 2, (y1 + y2) / 2) && cut('target' + i));
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    for (const flipper of game.flippers) {
      const [tx, ty] = flipper.tip ?? tip(flipper);
      if (ball.y > Math.max(flipper.y, ty) || Math.abs(ball.x - (flipper.x + tx) / 2) > 52) continue;
      const a = project(flipper.x, flipper.y, 12), b = project(tx, ty, 12);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      ctx.lineWidth = 13 * a[2]; ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  /** 接地の影。手前の板に落ちないよう、別の紙に描いてから切り欠く */
  drawShade(ball, game) {
    const [x, y, zoom] = project(ball.x, ball.y, 0), { scale, shade } = this;
    const r = ball.radius * zoom * scale, edge = Math.ceil(r * 4), half = edge / 2;
    if (shade.width !== edge) shade.width = shade.height = edge;
    const ctx = shade.getContext('2d');
    ctx.clearRect(0, 0, edge, edge);
    const soft = ctx.createRadialGradient(half, half + r * .15, r * .2, half, half + r * .15, r * 1.75);
    soft.addColorStop(0, '#02030cd8'); soft.addColorStop(.5, '#02030c88'); soft.addColorStop(1, '#02030c00');
    ctx.fillStyle = soft;
    ctx.fillRect(0, 0, edge, edge);
    // 上側だけ淡く光らせて、星雲や惑星の上でも球の縁を見失わないようにする
    const glow = ctx.createRadialGradient(half, half - r * .35, r * .7, half, half - r * .35, r * 1.6);
    glow.addColorStop(0, '#d6ecff8c'); glow.addColorStop(1, '#d6ecff00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, edge, edge);
    const size = edge / scale;
    this.hide(ctx, ball, { x, y, size }, game);
    this.ctx.drawImage(shade, x - size / 2, y - size / 2, size, size);
  }

  drawBall(ball, index, game) {
    const { ctx } = this;
    const r = ball.radius * project(ball.x, ball.y, 0)[2];
    this.drawShade(ball, game);

    // 速いときだけ出る残像
    if (ball.trail.length > 1) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = ['#a9dcff', '#c3a6ff', '#ffd28a'][index % 3];
      ctx.lineCap = 'round';
      for (let i = 1; i < ball.trail.length; i++) {
        const [ax, ay] = ball.trail[i - 1], [bx, by] = ball.trail[i];
        const travel = Math.hypot(bx - ax, by - ay);
        if (travel < 3 || by > 652) continue; // 手前の板の下に入ったら光の筋も出さない
        const a = project(ax, ay, ball.radius), b = project(bx, by, ball.radius), fraction = i / ball.trail.length;
        ctx.globalAlpha = fraction * fraction * Math.min(.34, travel / 40);
        ctx.lineWidth = r * 1.7 * (.25 + .75 * fraction);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    const place = this.painter.paint(ball, index, this.scale, this.active);
    this.hide(this.painter.ctx, ball, place, game);
    ctx.drawImage(this.painter.canvas, place.x - place.size / 2, place.y - place.size / 2, place.size, place.size);
  }

  /** 絵がまだ届いていない間の、図形だけの盤面 */
  drawPlain(game) {
    const { ctx } = this;
    const field = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    field.addColorStop(0, '#162442'); field.addColorStop(.5, '#0f1030'); field.addColorStop(1, '#1b1433');
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.lineCap = 'round';
    for (const rail of RAILS) { polyline(ctx, rail, 0, 7, '#050a1c'); polyline(ctx, rail, 12, 3, '#9fb4dc'); }
    for (const sling of SLINGS) polyline(ctx, sling, 9, 5, '#a491dc');
    for (const [x, y, radius] of POSTS) { const [sx, sy, k] = project(x, y, 9); circle(ctx, sx, sy, radius * k, '#36446c', '#8d9ec4', 1.4); }
    TARGETS.forEach((target, i) => polyline(ctx, target, 8, 7, game.targetMask & (1 << i) ? GOLD : '#8970c3'));
    for (const { x, y, radius, color } of BUMPERS) {
      const [sx, sy, k] = project(x, y, 12);
      circle(ctx, sx, sy, radius * k, '#222d50', color, 2.4);
    }
    for (const flipper of game.flippers) polyline(ctx, [flipper.x, flipper.y, ...(flipper.tip ?? tip(flipper))], 8, 14, flipper.right ? VIOLET : CYAN);
  }

  draw(game) {
    const { ctx, canvas, scale } = this;
    const sway = this.shake ? Math.round(Math.sin(game.time * 160) * this.shake * 15 * scale) : 0;
    ctx.setTransform(1, 0, 0, 1, sway, 0);
    if (this.images.table) {
      ctx.drawImage(this.backdrop, 0, 0);
      this.drawParts(game);
    } else {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      this.drawPlain(game);
      ctx.setTransform(1, 0, 0, 1, sway, 0);
    }
    if (game.tilt > 0) {
      ctx.fillStyle = '#03050f9c'; // 照明が落ちた台
      ctx.fillRect(-20, 0, canvas.width + 40, canvas.height);
    }
    this.drawLights(game);
    ctx.setTransform(scale, 0, 0, scale, sway, 0);

    for (const ring of this.ripples) {
      const [x, y, k] = project(ring.x, ring.y, 4);
      ctx.globalAlpha = ring.life / .36 * .5;
      ctx.globalCompositeOperation = 'lighter';
      circle(ctx, x, y, (31 + (1 - ring.life / .36) * 34) * k, null, ring.color, 1.6);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    const order = game.balls.map((ball, index) => [ball, index]).sort((a, b) => a[0].y - b[0].y);
    for (const [ball, index] of order) this.drawBall(ball, index, game);

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const spark of this.particles) {
      const [x, y] = project(spark.x, spark.y, 9), [px, py] = project(spark.x - spark.vx * .022, spark.y - spark.vy * .022, 9);
      ctx.globalAlpha = clamp(spark.life * 4, 0, 1);
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const popup of this.popups) {
      const [x, y] = project(popup.x, popup.y, 26);
      const size = 14 + Math.min(8, Math.log10(Math.max(10, popup.value)) * 2);
      ctx.globalAlpha = clamp(popup.life * 3, 0, 1);
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = '#0a0d20';
      ctx.strokeText('+' + popup.value, x, y);
      ctx.fillStyle = '#ffe3a8';
      ctx.fillText('+' + popup.value, x, y);
    }
    ctx.globalAlpha = 1;
  }
}
