/* お正月バナーの絵（assets/season/newyear-*.webp）を描いて焼く。全部この中で描く自作の絵。
   使い方: node scripts/bake-season-newyear.mjs
   sky = 空・富士・波（横長。中央から切り抜かれる） / left = 門松 / right = 羊と松竹梅（どちらも背景は透明） */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

function paint(kind) {
  let seed = 20270101;
  const rnd = (a = 0, b = 1) => { seed = (seed * 48271) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const TAU = Math.PI * 2;
  const [W, H] = kind === 'sky' ? [2400, 760] : [720, 800];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round';

  const lin = (x0, y0, x1, y1, ...stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(s => gr.addColorStop(s[0], s[1])); return gr; };
  const rad = (x, y, r0, r1, ...stops) => { const gr = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(s => gr.addColorStop(s[0], s[1])); return gr; };
  const disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const oval = (x, y, rx, ry, a, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
  const line = (pts, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  const poly = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };

  // 金の砂子
  function sunago(x, y, rx, ry, n, size = 3.4) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), d = Math.pow(rnd(), 0.7), s = rnd(0.8, size) * (rnd() < 0.03 ? 2.6 : 1);
      g.save(); g.translate(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry); g.rotate(rnd(0, TAU));
      g.fillStyle = ['#fff3b0', '#f6d365', '#e0a526', '#fffbe0'][i % 4]; g.globalAlpha = rnd(0.25, 0.95);
      g.fillRect(-s / 2, -s / 2, s, s * rnd(0.6, 1.4)); g.restore();
    }
  }

  // 五弁の梅
  function ume(x, y, r, red) {
    const turn = rnd(0, TAU);
    for (let i = 0; i < 5; i++) {
      const a = turn + i * TAU / 5, px = x + Math.cos(a) * r * 0.62, py = y + Math.sin(a) * r * 0.62;
      disc(px, py, r * 0.56, rad(x, y, 0, r * 1.2, [0, red ? '#8f0b1f' : '#f6c1cc'], [0.55, red ? '#e11d48' : '#fff4f6'], [1, red ? '#fb7185' : '#ffffff']));
      g.strokeStyle = red ? '#9f1239' : '#e7a9b8'; g.lineWidth = 1.2; g.beginPath(); g.arc(px, py, r * 0.56, a - 1.7, a + 1.7); g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16 + rnd(-0.1, 0.1), d = r * rnd(0.34, 0.62);
      line([[x, y], [x + Math.cos(a) * d, y + Math.sin(a) * d]], '#facc15', 1.2);
      disc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.055 + 0.6, '#fde047');
    }
    disc(x, y, r * 0.13, '#a16207');
  }

  // 松葉の房
  function pine(x, y, r) {
    oval(x, y - r * 0.12, r * 0.5, r * 0.34, 0, 'rgba(6,46,28,.22)');
    for (let i = 0; i < 170; i++) {
      const a = Math.PI + rnd(-0.35, Math.PI + 0.35), d = r * rnd(0.55, 1.08);
      const ox = x + rnd(-r * 0.18, r * 0.18), oy = y + rnd(-r * 0.08, r * 0.12);
      line([[ox, oy], [ox + Math.cos(a) * d, oy + Math.sin(a) * d]], ['#0b3d24', '#14532d', '#1f7a43', '#2f9e58', '#7cc47f'][Math.floor(rnd(0, i > 140 ? 5 : 4))], rnd(1.1, 2.4));
    }
    disc(x, y, r * 0.07, '#6b4423');
  }

  // 枝（先へ細くなる）
  function branch(pts, w0, w1) {
    const n = 46, at = t => { const u = 1 - t; return [0, 1].map(k => u * u * u * pts[0][k] + 3 * u * u * t * pts[1][k] + 3 * u * t * t * pts[2][k] + t * t * t * pts[3][k]); };
    for (let i = 0; i < n; i++) {
      const a = at(i / n), b = at((i + 1) / n), w = w0 + (w1 - w0) * i / n;
      line([a, b], '#3b2314', w); line([[a[0] - w * 0.18, a[1] - w * 0.18], [b[0] - w * 0.18, b[1] - w * 0.18]], '#8a5a3b', w * 0.32);
      if (i % 5 === 0) disc(a[0] + rnd(-w, w) * 0.3, a[1], w * 0.14, '#2a170c');
    }
    return at;
  }

  function sky() {
    g.fillStyle = lin(0, 0, 0, H, [0, '#4a0610'], [0.28, '#8e1220'], [0.52, '#d3342a'], [0.68, '#f4782f'], [0.82, '#ffc457'], [1, '#ffe8a6']);
    g.fillRect(0, 0, W, H);
    const sx = 1200, sy = 400;
    g.save(); g.translate(sx, sy);
    for (let i = 0; i < 48; i++) {
      g.rotate(TAU / 48);
      g.fillStyle = rad(0, 0, 130, i % 2 ? 1350 : 950, [0, i % 2 ? 'rgba(255,226,140,.30)' : 'rgba(255,240,190,.20)'], [1, 'rgba(255,226,140,0)']);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(1400, -46); g.lineTo(1400, 46); g.fill();
    }
    g.restore();
    disc(sx, sy, 430, rad(sx, sy, 120, 430, [0, 'rgba(255,244,190,.85)'], [0.35, 'rgba(255,190,80,.35)'], [1, 'rgba(255,190,80,0)']));
    disc(sx, sy, 178, rad(sx - 40, sy - 60, 10, 230, [0, '#fff1a8'], [0.35, '#ff9a3c'], [0.75, '#f0432a'], [1, '#d91f26']));
    g.strokeStyle = '#ffe08a'; g.lineWidth = 7; g.beginPath(); g.arc(sx, sy, 182, 0, TAU); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 196, 0, TAU); g.stroke();
    sunago(320, 40, 520, 150, 1500); sunago(2080, 50, 520, 150, 1500); sunago(1200, 0, 700, 80, 700);

    // 遠い山並み
    [['rgba(150,52,74,.55)', 530, 70], ['rgba(98,42,82,.7)', 575, 55]].forEach(([color, base, amp]) => {
      const pts = [[0, H]];
      for (let x = 0; x <= W; x += 16) pts.push([x, base - Math.abs(Math.sin(x / 190 + base)) * amp - Math.sin(x / 57) * 9 - rnd(0, 6)]);
      pts.push([W, H]); poly(pts, color);
    });

    // 富士
    const top = 262, base = 660, half = 800, flat = 66;
    const edge = (side, t) => [sx + side * (flat + (half - flat) * Math.pow(t, 1.45)), top + (base - top) * t];
    const body = () => {
      g.beginPath(); g.moveTo(...edge(-1, 1));
      for (let t = 1; t >= 0; t -= 0.02) g.lineTo(edge(-1, t)[0] + rnd(-3, 3), edge(-1, t)[1]);
      for (let x = sx - flat; x <= sx + flat; x += 11) g.lineTo(x, top + rnd(-9, 7));
      for (let t = 0; t <= 1; t += 0.02) g.lineTo(edge(1, t)[0] + rnd(-3, 3), edge(1, t)[1]);
      g.closePath();
    };
    g.save(); body(); g.fillStyle = lin(0, top, 0, base, [0, '#1d2f63'], [0.55, '#2e4a86'], [1, '#6d5b92']); g.fill(); g.clip();
    // 岩の尾根すじ
    for (let i = 0; i < 700; i++) {
      let x = sx + rnd(-flat, flat), y = top + rnd(0, 120); const drift = (x - sx) / flat + rnd(-0.5, 0.5), pts = [[x, y]];
      for (let k = 0; k < 16; k++) { x += drift * (5 + k * 1.5) + rnd(-5, 5); y += rnd(14, 28); pts.push([x, y]); }
      line(pts, x < sx ? `rgba(150,170,230,${rnd(0.05, 0.22)})` : `rgba(6,10,40,${rnd(0.08, 0.3)})`, rnd(1, 4));
    }
    // 雪（尾根に沿って下がる）
    // ふちは中点変位で細かく崩す（等間隔のとげにしない）
    let ridge = [[-300, 150], [-236, 112], [-196, 168], [-150, 108], [-104, 196], [-62, 130], [-18, 178], [30, 122], [74, 210], [118, 134], [168, 172], [214, 104], [300, 146]];
    for (let pass = 0, amp = 26; pass < 4; pass++, amp *= 0.55) {
      ridge = ridge.flatMap((p, i) => i + 1 < ridge.length ? [p, [(p[0] + ridge[i + 1][0]) / 2 + rnd(-amp, amp) * 0.4, (p[1] + ridge[i + 1][1]) / 2 + rnd(-amp, amp)]] : [p]);
    }
    const snow = [[sx - 420, top - 30], ...ridge.map(p => [sx + p[0], top + p[1]]), [sx + 420, top - 30]];
    poly(snow, lin(sx - 250, top, sx + 260, top + 200, [0, '#fff6e0'], [0.45, '#ffffff'], [1, '#aab6e4']));
    g.save(); g.beginPath(); snow.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.clip();
    for (let i = 0; i < 520; i++) {
      let x = sx + rnd(-flat, flat), y = top + rnd(-5, 100); const drift = (x - sx) / flat + rnd(-0.35, 0.35), pts = [[x, y]];
      for (let k = 0; k < 8; k++) { x += drift * (4 + k * 1.6) + rnd(-3, 3); y += rnd(10, 22); pts.push([x, y]); }
      line(pts, x < sx ? `rgba(255,190,130,${rnd(0.06, 0.24)})` : `rgba(80,100,180,${rnd(0.06, 0.26)})`, rnd(0.8, 2.6));
    }
    g.restore(); g.restore();
    line([0, .1, .2, .3, .4, .5].map(t => edge(-1, t)), 'rgba(255,214,130,.8)', 3);

    // すやり霞（金雲）
    function kasumi(x, y, len, h) {
      const bar = (bx, by, w) => { g.beginPath(); g.roundRect(bx, by, w, h, h / 2); };
      [[x, y, len], [x + len * 0.22, y + h * 0.82, len * 0.95], [x - len * 0.14, y + h * 1.64, len * 0.7]].forEach(([bx, by, w]) => {
        g.save(); bar(bx, by, w); g.fillStyle = lin(bx, by, bx, by + h, [0, '#fff6d6'], [0.5, '#f3cd74'], [1, '#d99a3a']); g.fill(); g.clip();
        sunago(bx + w / 2, by + h / 2, w / 2, h, Math.round(w * 0.8), 3); g.restore();
        g.strokeStyle = 'rgba(255,250,220,.9)'; g.lineWidth = 2; bar(bx, by, w); g.stroke();
      });
    }
    kasumi(120, 505, 500, 30); kasumi(1700, 470, 520, 30); kasumi(640, 610, 300, 22); kasumi(1480, 620, 330, 22);

    // 裾野の松林
    for (let i = 0; i < 1500; i++) {
      const x = rnd(380, 2020), y = 640 + Math.sin(x / 130) * 16 + rnd(-10, 34), h = rnd(12, 30);
      for (let k = 0; k < 3; k++) poly([[x, y - h + k * h * 0.22], [x - h * (0.18 + k * 0.08), y - h * 0.45 + k * h * 0.25], [x + h * (0.18 + k * 0.08), y - h * 0.45 + k * h * 0.25]], ['#14324a', '#1c4256', '#27505c'][i % 3]);
    }
    g.fillStyle = lin(0, 610, 0, 680, [0, 'rgba(255,236,200,0)'], [1, 'rgba(255,236,200,.55)']); g.fillRect(0, 610, W, 70);

    // 青海波
    const R = 46;
    for (let row = 0; row < 7; row++) {
      const y = 684 + row * R * 0.46;
      for (let x = (row % 2) * R; x <= W + R; x += R * 2) {
        for (let k = 0; k < 5; k++) {
          const r = R * (1 - k * 0.19);
          disc(x, y, r, k % 2 ? '#fdf0c8' : lin(x, y - r, x, y, [0, '#2a6fb0'], [1, '#0d2a5c']));
          g.strokeStyle = k ? 'rgba(255,224,138,.75)' : '#ffe08a'; g.lineWidth = k ? 1.2 : 2.6; g.beginPath(); g.arc(x, y, r, Math.PI, TAU); g.stroke();
        }
      }
    }
    sunago(1200, 700, 260, 60, 500, 4);

    // 鶴
    function crane(x, y, s, flip) {
      g.save(); g.translate(x, y); g.scale(flip * s, s);
      const wing = (dir, shade) => {
        for (let i = 0; i < 15; i++) {
          const t = i / 14, bx = -8 + dir * t * 26, by = -6 - t * 62, a = -2.25 + dir * 0.25 + t * 0.55, len = 36 + Math.sin(t * Math.PI) * 30 + t * 14;
          g.save(); g.translate(bx, by); g.rotate(a);
          oval(len / 2, 0, len / 2, 5.5, 0, i > 10 ? '#14101c' : shade); line([[2, 0], [len - 4, 0]], 'rgba(90,80,100,.45)', 0.8); g.restore();
        }
        line([[-8, -4], [-8 + dir * 12, -34], [-8 + dir * 26, -68]], shade, 11);
      };
      wing(-0.6, '#d9d3e0');
      for (let i = 0; i < 7; i++) oval(-52 - i * 2, 2 + i * 2.4, 26, 3.6, 0.18 + i * 0.05, i % 2 ? '#14101c' : '#2b2533');
      oval(-4, 0, 42, 15, -0.08, lin(0, -16, 0, 16, [0, '#ffffff'], [1, '#d8d2e2']));
      line([[30, -3], [56, -12], [80, -30]], '#ffffff', 8); line([[34, 1], [56, -7], [76, -24]], '#1b1524', 4);
      disc(82, -32, 8, '#ffffff'); disc(83, -38, 5, '#dc2626'); disc(85, -32, 1.8, '#111');
      poly([[88, -35], [112, -38], [89, -29]], '#d9a441');
      line([[-40, 8], [-88, 26], [-108, 30]], '#2b2533', 2.4); line([[-36, 11], [-82, 34], [-100, 42]], '#2b2533', 2.4);
      wing(0.5, '#ffffff'); g.restore();
    }
    crane(505, 330, 1.15, 1); crane(330, 420, 0.75, 1); crane(1780, 300, 1.05, -1); crane(1925, 190, 0.6, -1);
  }

  function ground(cx) {
    oval(cx, 766, 300, 26, 0, 'rgba(20,10,30,.35)');
  }

  function left() {
    ground(360);
    // 後ろの松と梅の枝
    [[150, 420, 120], [570, 430, 120], [250, 330, 105], [480, 350, 100]].forEach(p => pine(...p));
    const b1 = branch([[300, 560], [200, 470], [150, 380], [60, 250]], 22, 4), b2 = branch([[420, 560], [520, 470], [540, 380], [668, 300]], 20, 4);
    // 竹
    function bamboo(x, top, w) {
      const bottom = 580, cut = w * 1.25;
      poly([[x, top + cut], [x + w, top], [x + w, bottom], [x, bottom]], lin(x, 0, x + w, 0, [0, '#1c4d22'], [0.22, '#5aa845'], [0.36, '#c5e58a'], [0.52, '#63ab47'], [1, '#14381b']));
      for (let i = 0; i < 70; i++) { const px = x + rnd(3, w - 3); line([[px, top + cut + rnd(0, 300)], [px, top + cut + rnd(20, 340)]].map(p => [p[0], Math.min(p[1], bottom)]), 'rgba(20,60,20,.16)', 1); }
      // 斜めの切り口
      g.save(); g.translate(x + w / 2, top + cut / 2); g.rotate(-Math.atan2(cut, w));
      const len = Math.hypot(w, cut) / 2;
      oval(0, 0, len, w * 0.44, 0, '#8fbf52'); oval(0, 0, len * 0.9, w * 0.36, 0, rad(0, 0, 0, len, [0, '#fbf6cf'], [1, '#d8d98c']));
      oval(len * 0.08, 0, len * 0.68, w * 0.24, 0, rad(0, 8, 2, len * 0.7, [0, '#4d5a1e'], [1, '#c9c571'])); g.restore();
      for (let y = top + cut + 84; y < bottom; y += 108) {
        line([[x, y], [x + w / 2, y + 7], [x + w, y]], '#123a18', 7); line([[x, y - 7], [x + w / 2, y], [x + w, y - 7]], '#d3ec9c', 3.5);
        oval(x + w / 2, y + 13, w / 2, 4, 0, 'rgba(255,255,255,.22)');
      }
    }
    bamboo(262, 190, 70); bamboo(392, 250, 70); bamboo(325, 70, 76);
    [[200, 530, 110], [520, 535, 108], [285, 560, 88], [440, 565, 85]].forEach(p => pine(...p));
    for (let i = 0; i < 9; i++) { const p = b1(0.3 + i * 0.085); ume(p[0] + rnd(-28, 28), p[1] + rnd(-24, 24), rnd(20, 34), true); }
    for (let i = 0; i < 9; i++) { const p = b2(0.3 + i * 0.085); ume(p[0] + rnd(-28, 28), p[1] + rnd(-24, 24), rnd(20, 34), false); }
    ume(292, 545, 36, false); ume(432, 540, 38, true); ume(362, 566, 30, false);
    // 南天の実
    for (let i = 0; i < 46; i++) { const x = 362 + rnd(-52, 52), y = 515 + rnd(-30, 30); disc(x, y, 8, rad(x - 3, y - 3, 1, 9, [0, '#ff8a7a'], [0.4, '#dc2626'], [1, '#6b0f14'])); }
    // こも巻き
    const tub = () => { g.beginPath(); g.moveTo(205, 578); g.quadraticCurveTo(360, 600, 515, 578); g.lineTo(492, 752); g.quadraticCurveTo(360, 784, 228, 752); g.closePath(); };
    g.save(); tub(); g.fillStyle = lin(200, 0, 520, 0, [0, '#7a5417'], [0.3, '#e9c36a'], [0.48, '#f6da8d'], [1, '#6e4a12']); g.fill(); g.clip();
    for (let i = 0; i < 900; i++) { const x = rnd(200, 520), y = rnd(575, 780); line([[x, y], [x + (x - 360) * -0.02, y + rnd(14, 44)]], i % 2 ? 'rgba(110,72,16,.55)' : 'rgba(255,238,170,.5)', rnd(1, 2.6)); }
    g.restore();
    [620, 692, 736].forEach(y => {
      for (let x = 208; x < 512; x += 13) {
        const sag = Math.sin((x - 208) / 304 * Math.PI) * 14;
        oval(x, y + sag, 12, 7.5, -0.6, lin(0, y + sag - 8, 0, y + sag + 8, [0, '#f87171'], [1, '#7f1d1d']));
      }
    });
    // 結び目
    [[-1, 318], [1, 402]].forEach(([d, x]) => { oval(x + d * 3, 634, 32, 18, d * 0.35, '#b91c1c'); oval(x + d * 3, 634, 16, 7, d * 0.35, '#7f1d1d'); });
    line([[350, 640], [322, 700], [330, 722]], '#dc2626', 11); line([[370, 640], [398, 700], [390, 724]], '#dc2626', 11); disc(360, 634, 17, rad(354, 628, 2, 20, [0, '#fca5a5'], [1, '#991b1b']));
  }

  function right() {
    ground(350);
    [[560, 300, 115], [640, 420, 100], [110, 470, 96]].forEach(p => pine(...p));
    const b = branch([[560, 700], [670, 520], [640, 300], [500, 150]], 24, 5);
    for (let i = 0; i < 12; i++) { const p = b(0.32 + i * 0.06); ume(p[0] + rnd(-40, 40), p[1] + rnd(-28, 28), rnd(18, 32), i % 3 !== 0); }
    // 座布団
    oval(350, 728, 278, 52, 0, lin(0, 676, 0, 780, [0, '#c2263a'], [1, '#5c0c1a']));
    for (let i = 0; i < 60; i++) ume(350 + rnd(-240, 240), 736 + rnd(-18, 24), rnd(5, 8), false);
    [78, 622].forEach(x => { for (let i = 0; i < 26; i++) line([[x, 728], [x + rnd(-28, 28), 728 + rnd(14, 44)]], '#e8b84a', 2); disc(x, 728, 13, '#f6d365'); });
    // 脚
    [[235, 640], [305, 662], [398, 662], [462, 640]].forEach(([x, y]) => {
      line([[x, y - 50], [x, y + 45]], '#4a342c', 34); line([[x - 8, y - 40], [x - 8, y + 30]], '#7a5b4e', 8);
      oval(x, y + 56, 24, 15, 0, '#2a1b15'); line([[x, y + 52], [x, y + 70]], '#6b4f42', 3);
    });
    // 毛（小さな巻き毛を重ねる）
    function curl(x, y, r) {
      disc(x, y, r, rad(x - r * 0.35, y - r * 0.45, r * 0.1, r * 1.35, [0, '#ffffff'], [0.55, '#fbf2e2'], [1, '#d5bf9f']));
      g.strokeStyle = 'rgba(150,118,84,.42)'; g.lineWidth = 1.5; g.beginPath();
      const s = rnd(0, TAU), dir = rnd() < 0.5 ? 1 : -1;
      for (let k = 0; k <= 22; k++) { const a = s + dir * k * 0.34, d = r * 0.72 * (1 - k / 27); k ? g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d) : g.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      g.stroke();
    }
    function fleece(x, y, rx, ry, n, r) {
      oval(x, y, rx, ry, 0, '#e3d0b2');
      for (let i = 0; i < 60; i++) { const a = i * TAU / 60; curl(x + Math.cos(a) * rx * 0.97, y + Math.sin(a) * ry * 0.97, r * rnd(0.85, 1.15)); }
      for (let i = 0; i < n; i++) { const a = rnd(0, TAU), d = Math.sqrt(rnd()) * 0.92; curl(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, r * rnd(0.7, 1.15)); }
    }
    disc(553, 520, 34, '#e3d0b2'); for (let i = 0; i < 24; i++) curl(553 + rnd(-26, 26), 520 + rnd(-26, 26), rnd(14, 22));
    fleece(358, 540, 190, 132, 330, 27);
    // 耳
    [[-1, 190], [1, 450]].forEach(([d, x]) => { oval(x, 360, 62, 27, d * 0.38, '#d9ab8c'); oval(x + d * 8, 361, 42, 15, d * 0.38, '#f3a9a4'); });
    // 顔
    g.beginPath(); g.moveTo(320, 232); g.bezierCurveTo(432, 232, 436, 330, 412, 400); g.bezierCurveTo(394, 460, 360, 490, 320, 490); g.bezierCurveTo(280, 490, 246, 460, 228, 400); g.bezierCurveTo(204, 330, 208, 232, 320, 232);
    g.fillStyle = rad(296, 310, 20, 190, [0, '#fff1e4'], [0.65, '#f6d3b8'], [1, '#d5a283']); g.fill();
    // 頭の毛
    for (let i = 0; i < 90; i++) { const a = rnd(0, TAU), d = Math.sqrt(rnd()); curl(320 + Math.cos(a) * d * 98, 244 + Math.sin(a) * d * 46, rnd(15, 23)); }
    // 角（渦巻き、節つき）
    [-1, 1].forEach(d => {
      const pts = [];
      for (let k = 0; k <= 120; k++) { const t = k / 120, a = -Math.PI / 2 + t * 5.4, r = 66 * (1 - t * 0.62); pts.push([320 + d * (112 + Math.cos(a) * r), 328 + Math.sin(a) * r, 40 * (1 - t * 0.78)]); }
      pts.forEach(p => disc(p[0], p[1], p[2] / 2 + 2, '#6f4a1c'));
      pts.forEach((p, k) => disc(p[0], p[1], p[2] / 2, rad(p[0] - p[2] * 0.15, p[1] - p[2] * 0.2, 1, p[2] * 0.62, [0, k % 7 < 2 ? '#c99b55' : '#fbe7b5'], [1, k % 7 < 2 ? '#86591f' : '#c99449'])));
    });
    // 目・鼻・口
    [272, 368].forEach(x => {
      oval(x, 362, 17, 21, 0, rad(x, 366, 2, 22, [0, '#5a3525'], [1, '#1d0f0a'])); disc(x - 6, 354, 6.5, '#fff'); disc(x + 6, 372, 3, 'rgba(255,255,255,.85)');
      for (let i = 0; i < 3; i++) line([[x + (x < 320 ? -13 : 13), 348 + i * 5], [x + (x < 320 ? -27 : 27), 340 + i * 7]], '#3b2318', 2.6);
      line([[x - 17, 326], [x, 320], [x + 17, 326]], 'rgba(150,100,70,.7)', 4);
    });
    [252, 388].forEach(x => oval(x, 405, 27, 17, 0, rad(x, 405, 2, 28, [0, 'rgba(244,114,130,.75)'], [1, 'rgba(244,114,130,0)'])));
    oval(320, 420, 20, 13, 0, rad(314, 415, 2, 22, [0, '#e58b88'], [1, '#9c4a4d']));
    line([[320, 432], [320, 446]], '#7a3f3a', 3.4); line([[298, 448], [309, 457], [320, 446], [331, 457], [342, 448]], '#7a3f3a', 3.4);
    // 首飾りと鈴と水引
    for (let x = 228; x <= 414; x += 9) { const y = 478 + Math.sin((x - 228) / 186 * Math.PI) * 34; oval(x, y, 9, 17, 0, lin(0, y - 17, 0, y + 17, [0, '#f0535f'], [1, '#8d1226'])); disc(x, y, 2.6, '#f6d365'); }
    [['#f6d365', 0], ['#ffffff', 9], ['#dc2626', 18]].forEach(([col, o]) => [-1, 1].forEach(d => {
      g.strokeStyle = col; g.lineWidth = 6; g.beginPath(); g.moveTo(320, 522); g.bezierCurveTo(320 + d * (60 + o), 490 - o, 320 + d * (96 + o), 560 + o, 320 + d * 6, 528); g.stroke();
    }));
    disc(321, 552, 31, rad(310, 540, 3, 38, [0, '#fff7c2'], [0.45, '#f0b429'], [1, '#8a5a08']));
    line([[292, 552], [350, 552]], '#7c4a03', 4); line([[321, 560], [321, 578]], '#4a2c02', 5); disc(321, 578, 6, '#4a2c02');
    ume(150, 690, 34, true); ume(196, 716, 24, false); ume(545, 700, 30, false);
  }

  ({ sky, left, right })[kind]();
  return c.toDataURL('image/webp', kind === 'sky' ? 0.86 : 0.9).split(',')[1];
}

const out = new URL('../assets/season/', import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const kind of ['sky', 'left', 'right']) {
  const buf = Buffer.from(await page.evaluate(paint, kind), 'base64');
  writeFileSync(new URL(`newyear-${kind}.webp`, out), buf);
  console.log(`newyear-${kind}.webp ${Math.round(buf.length / 1024)}KB`);
}
await browser.close();
