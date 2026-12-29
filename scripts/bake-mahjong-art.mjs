#!/usr/bin/env node
/*
 * bake-mahjong-art.mjs — AI麻雀（mahjong.html）の牌の絵と部屋の背景を焼く
 *   assets/mahjong-table/tiles.webp … 10列×4段。34種＋赤5の3枚（34=赤五萬 35=赤五筒 36=赤五索）
 *   assets/mahjong-table/room.webp  … 夜の座敷（ぼかし済み）
 * 絵はすべてこのスクリプトの Canvas 描画。文字だけは焼く PC の行書体を使うので、
 * 表示する端末にフォントが無くても同じ見た目になる。
 * 使い方: node scripts/bake-mahjong-art.mjs   （Windows の HG行書体が必要）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/mahjong-table');

function bake() {
  const W = 240, H = 324, FONT = "'HGGyoshotai','HG行書体'";
  if (!document.fonts.check(`40px ${FONT}`)) throw new Error('HG行書体がありません');
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const INK = '#16294f', RED = '#b3151d', GREEN = '#0c6b3f', TAU = Math.PI * 2;

  function blank() {
    const c = mk(W, H), g = c.getContext('2d');
    let l = g.createLinearGradient(0, 0, W * .5, H); l.addColorStop(0, '#fffdf5'); l.addColorStop(.55, '#f7f1e1'); l.addColorStop(1, '#ebe1c9');
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    // 練り物の細かなむら
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '176,150,100'},${.02 + R() * .03})`; g.beginPath(); g.ellipse(R() * W, R() * H, 4 + R() * 26, 1 + R() * 3, -.35, 0, TAU); g.fill(); }
    // 面取り
    const edge = (x0, y0, x1, y1, col, a) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); };
    edge(0, 0, 0, 14, '255,255,255', 1); edge(0, 0, 11, 0, '255,255,255', .85);
    edge(W, 0, W - 15, 0, '120,96,52', .42); edge(0, H, 0, H - 17, '120,96,52', .5);
    return c;
  }
  /** 彫り: 墨の絵を渡すと、内側に影・下縁に光を入れて牌へ重ねる */
  function engrave(base, ink) {
    const g = base.getContext('2d');
    const tint = (col) => { const c = mk(W, H), x = c.getContext('2d'); x.drawImage(ink, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, W, H); return c; };
    g.globalAlpha = .95; g.drawImage(tint('#ffffff'), 1.6, 2); g.globalAlpha = .28; g.drawImage(tint('#5a431c'), -1.2, -1.5); g.globalAlpha = 1;
    g.drawImage(ink, 0, 0);
    // 溝の中の影（左上）と、塗りの照り（右下）
    const inv = mk(W, H), v = inv.getContext('2d'); v.fillStyle = '#000'; v.fillRect(0, 0, W, H); v.globalCompositeOperation = 'destination-out'; v.drawImage(ink, 0, 0);
    const sh = mk(W, H), s = sh.getContext('2d'); s.filter = 'blur(2.2px)'; s.drawImage(inv, 2.5, 3.2); s.filter = 'none'; s.globalCompositeOperation = 'destination-in'; s.drawImage(ink, 0, 0);
    g.globalAlpha = .55; g.drawImage(sh, 0, 0); g.globalAlpha = 1;
    return base;
  }
  const inkOf = fn => { const c = mk(W, H); fn(c.getContext('2d')); return c; };
  const text = (g, s, x, y, size, col, sy = 1, bold = 3) => { g.save(); g.translate(x, y); g.scale(1, sy); g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(s), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, dx = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2; g.fillStyle = g.strokeStyle = col; g.lineWidth = bold; g.lineJoin = 'round'; g.strokeText(s, dx, dy); g.fillText(s, dx, dy); g.restore(); };

  // 筒子: 花芯のある同心円
  function pip(g, x, y, r, col, core) {
    const ring = (rr, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); };
    const cut = (rr) => { g.globalCompositeOperation = 'destination-out'; ring(rr, '#000'); g.globalCompositeOperation = 'source-over'; };
    ring(r, col); cut(r * .84); ring(r * .76, col);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 8; i++) { g.save(); g.translate(x, y); g.rotate(i * TAU / 8 + .2); g.beginPath(); g.ellipse(r * .5, 0, r * .19, r * .12, 0, 0, TAU); g.fill(); g.restore(); } g.globalCompositeOperation = 'source-over';
    cut(r * .27); ring(r * .19, core);
  }
  function pin1(g) {
    const x = W / 2, y = H / 2, r = 92;
    const ring = (rr, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); }, cut = rr => { g.globalCompositeOperation = 'destination-out'; ring(rr, '#000'); g.globalCompositeOperation = 'source-over'; };
    ring(r, GREEN); cut(r * .92); ring(r * .87, GREEN); cut(r * .63);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 20; i++) { g.save(); g.translate(x, y); g.rotate(i * TAU / 20); g.beginPath(); g.ellipse(r * .75, 0, r * .085, r * .052, 0, 0, TAU); g.fill(); g.restore(); } g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 12; i++) { g.save(); g.translate(x, y); g.rotate(i * TAU / 12); g.fillStyle = RED; g.beginPath(); g.moveTo(r * .2, 0); g.quadraticCurveTo(r * .38, -r * .15, r * .57, 0); g.quadraticCurveTo(r * .38, r * .15, r * .2, 0); g.fill(); g.restore(); }
    cut(r * .27); ring(r * .22, INK); cut(r * .13); ring(r * .085, RED);
  }
  const X = [62, 120, 178], C3 = [W * .5];
  const PIN = {
    2: [[120, 88, 46, GREEN], [120, 236, 46, INK]], 3: [[62, 66, 37, INK], [120, 162, 37, RED], [178, 258, 37, GREEN]],
    4: [[68, 88, 41, INK], [172, 88, 41, GREEN], [68, 236, 41, GREEN], [172, 236, 41, INK]],
    5: [[62, 70, 36, INK], [178, 70, 36, GREEN], [120, 162, 36, RED], [62, 254, 36, GREEN], [178, 254, 36, INK]],
    6: [[72, 62, 35, GREEN], [168, 62, 35, GREEN], [72, 170, 35, RED], [168, 170, 35, RED], [72, 262, 35, RED], [168, 262, 35, RED]].map((p, i) => i > 1 ? [p[0], i < 4 ? 176 : 258, p[2], p[3]] : p),
    7: [[56, 44, 28, GREEN], [120, 75, 28, GREEN], [184, 106, 28, GREEN], [74, 192, 32, RED], [166, 192, 32, RED], [74, 268, 32, RED], [166, 268, 32, RED]],
    8: [0, 1, 2, 3].flatMap(i => [[74, 48 + i * 76, 34, INK], [166, 48 + i * 76, 34, INK]]),
    9: [0, 1, 2].flatMap(i => [54, 120, 186].map(x => [x, 62 + i * 100, 31, [GREEN, RED, INK][i]])),
  };
  // 索子: 節のある竹
  function bamboo(g, x, y, h, col, rot = 0, w = 22) {
    g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col;
    const seg = (a, b) => { g.beginPath(); g.moveTo(-w * .5, a + 5); g.quadraticCurveTo(-w * .5, a, -w * .3, a); g.lineTo(w * .3, a); g.quadraticCurveTo(w * .5, a, w * .5, a + 5); g.quadraticCurveTo(w * .28, (a + b) / 2, w * .5, b - 5); g.quadraticCurveTo(w * .5, b, w * .3, b); g.lineTo(-w * .3, b); g.quadraticCurveTo(-w * .5, b, -w * .5, b - 5); g.quadraticCurveTo(-w * .28, (a + b) / 2, -w * .5, a + 5); g.fill(); };
    seg(-h / 2, -2); seg(2, h / 2); g.fillRect(-w * .56, -2.6, w * 1.12, 5.2);
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2.6; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, s * 11); g.lineTo(0, s * (h / 2 - 9)); g.stroke(); }
    g.restore();
  }
  const G = GREEN, SOU = {
    2: [[120, 90, 104, G], [120, 234, 104, G]], 3: [[120, 90, 104, G], [66, 234, 104, G], [174, 234, 104, G]],
    4: [[72, 90, 104, G], [168, 90, 104, G], [72, 234, 104, G], [168, 234, 104, G]],
    5: [[56, 88, 100, G], [184, 88, 100, G], [120, 162, 104, RED], [56, 236, 100, G], [184, 236, 100, G]],
    6: X.flatMap(x => [[x, 90, 104, G], [x, 234, 104, G]]),
    7: [[120, 62, 76, RED], ...X.flatMap(x => [[x, 164, 80, G], [x, 258, 80, G]])],
    8: [[50, 90, 108, G], [190, 90, 108, G], [98, 92, 104, G, -.52], [142, 92, 104, G, .52], [50, 234, 108, G], [190, 234, 108, G], [98, 232, 104, G, .52], [142, 232, 104, G, -.52]],
    9: X.flatMap((x, i) => [62, 162, 262].map(y => [x, y, 84, i === 1 ? RED : G])),
  };
  // 一索: 尾羽を広げた孔雀
  function bird(g) {
    g.translate(22, 38); g.scale(.81, .81);
    const px = 122, py = 214;
    for (let ringI = 0; ringI < 2; ringI++) for (let i = 0; i < (ringI ? 7 : 9); i++) {
      const n = ringI ? 7 : 9, a = -Math.PI * .5 + (i - (n - 1) / 2) * (ringI ? .3 : .285), L = ringI ? 112 : 168;
      g.save(); g.translate(px, py); g.rotate(a);
      g.strokeStyle = GREEN; g.lineWidth = 3.4; g.beginPath(); g.moveTo(26, 0); g.lineTo(L - 20, 0); g.stroke();
      if (!ringI) { g.lineWidth = 2; for (let k = 0; k < 4; k++) { const q = L - 74 + k * 13; g.beginPath(); g.moveTo(q, 0); g.lineTo(q + 9, -8); g.moveTo(q, 0); g.lineTo(q + 9, 8); g.stroke(); } }
      g.fillStyle = GREEN; g.beginPath(); g.ellipse(L - 10, 0, 21, 14, 0, 0, TAU); g.fill();
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(L - 7, 0, 13, 9, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
      g.fillStyle = ringI ? INK : RED; g.beginPath(); g.ellipse(L - 6, 0, 8.5, 6, 0, 0, TAU); g.fill(); g.restore();
    }
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(px, py + 4, 48, 62, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = INK; g.beginPath(); g.moveTo(px - 8, py - 52); g.bezierCurveTo(px + 26, py - 40, px + 42, py + 20, px + 12, py + 56); g.bezierCurveTo(px - 26, py + 62, px - 42, py + 18, px - 24, py - 14); g.bezierCurveTo(px - 16, py - 30, px - 30, py - 36, px - 8, py - 52); g.fill();
    g.beginPath(); g.arc(px - 10, py - 50, 16, 0, TAU); g.fill();
    g.fillStyle = RED; g.beginPath(); g.moveTo(px - 22, py - 56); g.lineTo(px - 45, py - 45); g.lineTo(px - 22, py - 42); g.fill();
    g.strokeStyle = RED; g.lineWidth = 3; for (const [x, y] of [[-16, -84], [-4, -88], [9, -82]]) { g.beginPath(); g.moveTo(px - 8, py - 62); g.lineTo(px + x, py + y); g.stroke(); g.beginPath(); g.arc(px + x, py + y, 4, 0, TAU); g.fill(); }
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(px - 14, py - 53, 4.4, 0, TAU); g.fill();
    g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(px + 4, py - 14 + i * 16, 16 - i, .1, Math.PI - .5); g.stroke(); } g.globalCompositeOperation = 'source-over';
    g.strokeStyle = RED; g.lineWidth = 5; g.lineCap = 'round'; for (const s of [-10, 8]) { g.beginPath(); g.moveTo(px + s, py + 58); g.lineTo(px + s - 3, py + 78); g.moveTo(px + s - 3, py + 78); g.lineTo(px + s - 15, py + 84); g.moveTo(px + s - 3, py + 78); g.lineTo(px + s + 9, py + 84); g.stroke(); }
  }
  const KAN = '一二三四五六七八九';
  function face(i) {
    const red = i >= 34, t = red ? [4, 13, 22][i - 34] : i;
    const ink = inkOf(g => {
      if (t < 9) { text(g, KAN[t], 120, 94, 136, red ? RED : INK, .93, 5); text(g, '萬', 120, 228, 146, RED, .98, 4); }
      else if (t === 9) pin1(g); else if (t < 18) for (const [x, y, r, c] of PIN[t - 8]) pip(g, x, y, r, red ? RED : c, red ? RED : c === RED ? INK : RED);
      else if (t === 18) bird(g); else if (t < 27) for (const [x, y, h, c, a] of SOU[t - 17]) bamboo(g, x, y, h, red ? RED : c, a || 0, t === 24 || t === 26 ? 21 : 25);
      else if (t < 31) text(g, '東南西北'[t - 27], 120, 162, 196, INK, 1.24, 6);
      else if (t === 32) text(g, '發', 120, 162, 196, GREEN, 1.24, 5); else if (t === 33) text(g, '中', 120, 162, 206, RED, 1.22, 7);
      else if (t === 31) { g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(38, 40, W - 76, H - 80); g.lineWidth = 2.6; g.strokeRect(52, 54, W - 104, H - 108); for (const [x, y] of [[45, 47], [W - 45, 47], [45, H - 47], [W - 45, H - 47]]) { g.fillStyle = INK; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); } }
    });
    return engrave(blank(), ink);
  }
  const atlas = mk(W * 10, H * 4), ag = atlas.getContext('2d'); ag.fillStyle = '#f7f1e1'; ag.fillRect(0, 0, atlas.width, atlas.height);
  for (let i = 0; i < 37; i++) ag.drawImage(face(i), i % 10 * W, (i / 10 | 0) * H);

  // ── 夜の座敷 ─────────────────────────────
  const RW = 1600, RH = 700, room = mk(RW, RH), r = room.getContext('2d');
  let q = r.createLinearGradient(0, 0, 0, RH); q.addColorStop(0, '#0d0a0a'); q.addColorStop(.5, '#1a1311'); q.addColorStop(1, '#0a0807'); r.fillStyle = q; r.fillRect(0, 0, RW, RH);
  // 中央: 月夜の庭
  const gx = 520, gw = 560, gy = 96, gh = 430;
  q = r.createLinearGradient(0, gy, 0, gy + gh); q.addColorStop(0, '#0c1c33'); q.addColorStop(.6, '#27476b'); q.addColorStop(1, '#0c1a22'); r.fillStyle = q; r.fillRect(gx, gy, gw, gh);
  q = r.createRadialGradient(900, 190, 10, 900, 190, 190); q.addColorStop(0, 'rgba(255,246,216,.95)'); q.addColorStop(.17, 'rgba(250,238,200,.9)'); q.addColorStop(.2, 'rgba(190,210,235,.35)'); q.addColorStop(1, 'rgba(120,160,210,0)'); r.fillStyle = q; r.fillRect(gx, gy, gw, gh);
  r.save(); r.beginPath(); r.rect(gx, gy, gw, gh); r.clip();
  for (let k = 0; k < 3; k++) { r.fillStyle = ['#28486a', '#1a3450', '#10243a'][k]; r.beginPath(); r.moveTo(gx, gy + gh); for (let x = 0; x <= gw; x += 8) r.lineTo(gx + x, 330 + k * 34 - 60 * Math.sin(x / 130 + k * 2.1) - 22 * Math.sin(x / 47 + k)); r.lineTo(gx + gw, gy + gh); r.fill(); }
  r.strokeStyle = '#0a1210'; r.lineWidth = 20; r.beginPath(); r.moveTo(560, 540); r.bezierCurveTo(600, 400, 540, 330, 640, 240); r.stroke(); r.lineWidth = 9; r.beginPath(); r.moveTo(590, 370); r.quadraticCurveTo(680, 330, 760, 340); r.stroke();
  for (const [x, y, w] of [[640, 220, 120], [560, 270, 90], [740, 320, 100], [700, 268, 70], [600, 180, 80]]) for (let i = 0; i < 90; i++) { const a = R() * TAU, d = Math.sqrt(R()); r.fillStyle = ['#12281f', '#1c3b2d', '#0d1d18', '#2b5240'][R() * 4 | 0]; r.beginPath(); r.ellipse(x + Math.cos(a) * d * w, y + Math.sin(a) * d * 26, 12, 5, 0, 0, TAU); r.fill(); }
  r.fillStyle = '#0b1518'; r.fillRect(gx, 470, gw, 80); r.fillStyle = '#7b8791'; r.fillRect(972, 400, 12, 76); r.fillRect(952, 380, 52, 12); r.fillRect(960, 392, 36, 28); r.fillStyle = '#ffd88a'; r.fillRect(970, 397, 16, 17); r.restore();
  // 障子
  const shoji = (x, w, glow) => {
    const s = r.createRadialGradient(x + w * glow, 330, 20, x + w * glow, 330, 420); s.addColorStop(0, '#ffdf9f'); s.addColorStop(.35, '#d49a55'); s.addColorStop(1, '#4a3020'); r.fillStyle = s; r.fillRect(x, 96, w, 340);
    r.fillStyle = '#2b1a10'; r.fillRect(x, 436, w, 92); r.fillStyle = '#1b100a'; for (let i = 0; i <= 4; i++) r.fillRect(x + w * i / 4 - 3, 96, i % 4 ? 5 : 16, 432); for (let j = 0; j <= 6; j++) r.fillRect(x, 96 + j * 56, w, j % 6 ? 5 : 13);
  };
  shoji(60, 230, .75); shoji(290, 230, .4); shoji(1080, 230, .6); shoji(1310, 230, .2);
  for (const x of [38, 508, 1068, 1536]) { q = r.createLinearGradient(x, 0, x + 30, 0); q.addColorStop(0, '#120b07'); q.addColorStop(.5, '#4a2c18'); q.addColorStop(1, '#1c100a'); r.fillStyle = q; r.fillRect(x, 0, 30, 560); }
  q = r.createLinearGradient(0, 60, 0, 100); q.addColorStop(0, '#1a0f09'); q.addColorStop(1, '#4b2e1a'); r.fillStyle = q; r.fillRect(0, 62, RW, 36);
  q = r.createLinearGradient(0, 520, 0, RH); q.addColorStop(0, '#5a4526'); q.addColorStop(.35, '#2b2012'); q.addColorStop(1, '#070504'); r.fillStyle = q; r.fillRect(0, 524, RW, RH);
  const lamp = (x, y, s) => { r.fillStyle = '#120a06'; r.fillRect(x - 40 * s, y - 86 * s, 80 * s, 8); r.fillRect(x - 40 * s, y + 80 * s, 80 * s, 9); const l = r.createRadialGradient(x, y, 6, x, y, 90 * s); l.addColorStop(0, '#fff3cf'); l.addColorStop(.5, '#ffc46b'); l.addColorStop(1, '#b8702c'); r.fillStyle = l; r.fillRect(x - 34 * s, y - 80 * s, 68 * s, 160 * s); r.fillStyle = '#120a06'; for (const o of [-34, -1, 32]) r.fillRect(x + o * s, y - 84 * s, 4, 200 * s); };
  lamp(410, 452, .8); lamp(1200, 452, .8);
  const soft = mk(RW, RH), s = soft.getContext('2d'); s.filter = 'blur(7px)'; s.drawImage(room, 0, 0); s.filter = 'none'; s.globalCompositeOperation = 'screen';
  for (const [x, y, d, a] of [[410, 440, 330, .55], [1200, 440, 330, .55], [900, 190, 260, .22]]) { const l = s.createRadialGradient(x, y, 0, x, y, d); l.addColorStop(0, `rgba(255,178,92,${a})`); l.addColorStop(1, 'rgba(255,150,60,0)'); s.fillStyle = l; s.fillRect(0, 0, RW, RH); }
  for (let i = 0; i < 36; i++) { const x = R() * RW, y = R() * 420, d = 6 + R() * 20; s.fillStyle = `rgba(255,190,110,${.02 + R() * .05})`; s.beginPath(); s.arc(x, y, d, 0, TAU); s.fill(); }
  return { tiles: atlas.toDataURL('image/webp', .9), room: soft.toDataURL('image/webp', .86) };
}

let browser; for (const o of [{ channel: 'chrome' }, { channel: 'msedge' }, {}]) { try { browser = await chromium.launch(o); break; } catch { /* 次の候補 */ } }
const page = await browser.newPage();
const res = await page.evaluate(bake);
fs.mkdirSync(OUT, { recursive: true });
for (const [k, v] of Object.entries(res)) { const b = Buffer.from(v.split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, `${k}.webp`), b); console.log(`${k}.webp ${(b.length / 1024).toFixed(0)}KB`); }
await browser.close();
