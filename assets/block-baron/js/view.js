/* 街区王 — 盤の描画（Canvas 2D）。規則には触らない。
 * 絵は scripts/estate-media/ の Blender で焼いたもの。EL・座標は lib.py / board.py と必ずそろえる。 */
(function (root) {
  'use strict';
  var B = root.BB, D = root.BB_DATA, T = B.T, V = '20261227a', DIR = 'assets/block-baron/art/';
  var EL = 40 * Math.PI / 180, U = 100, W = 1600, H = 1100, CX = 800, CY = 566, R2 = Math.SQRT2, SN = Math.sin(EL), CS = Math.cos(EL);
  var cv, g, back, front, bg, fg, dpr = 1, cw = 0, ch = 0, errors = [];
  var img = {}, meta = null, dirty = true, raf = 0, last = 0, clock = 0, quiet = false;
  var cam = { x: W / 2, y: H / 2, z: 1, tx: W / 2, ty: H / 2, tz: 1, fit: 1 }, inset = { l: 0, r: 0, t: 0, b: 0 };
  var S = { st: null, pos: [0, 0, 0, 0], sel: -1, hover: -1, pick: null, night: 0, nightTo: 0, nightQ: -1, births: {}, floats: [], hops: {}, dice: null, coins: [], fire: [], rain: 0, active: 0, lang: 'ja', camMoved: false };

  function P(x, y, z) { return [CX + (x + y) / R2 * U, CY - ((y - x) / R2 * SN + (z || 0) * CS) * U]; }
  function tilePos(i) { var s = i >> 3, k = i & 7, c = 4.25, t = 3.5 - (k - .5); return k === 0 ? [[c, -c], [-c, -c], [-c, c], [c, c]][s].concat(s, 1) : [[t, -c], [-c, -t], [-t, c], [c, t]][s].concat(s, 0); }
  function axes(s) { return s % 2 === 0 ? { r: [1, 0], f: [0, 1] } : { r: [0, 1], f: [-1, 0] }; }   // r=横 f=奥
  function at(i, u, v) { var p = tilePos(i), a = p[3] ? { r: [1 / R2, 1 / R2], f: [-1 / R2, 1 / R2] } : axes(p[2]); return [p[0] + a.r[0] * u + a.f[0] * v, p[1] + a.r[1] * u + a.f[1] * v]; }
  function stand(i, k) { var c = tilePos(i)[3], q = c ? [[0, -.44], [-.36, -.3], [.36, -.3], [0, -.16]][k] : [[-.28, -.5], [.02, -.5], [.3, -.5], [.16, -.26]][k]; return at(i, q[0], q[1]); }
  function lotPos(i, k) { var n = T[i].lots, s = n === 2 ? .46 : .305; return at(i, (k - (n - 1) / 2) * s, .33); }

  function load(done, prog) {
    var n = 0, list = [['bs', 'board-small.webp'], ['atlas0', 'sprites-day.webp'], ['atlas1', 'sprites-night.webp']];
    var one = function (k, f, cb) { var im = new Image(); im.decoding = 'async'; im.onload = function () { img[k] = im; dirty = true; cb && cb(true); }; im.onerror = function () { errors.push('img ' + f); cb && cb(false); }; im.src = DIR + f + '?v=' + V; };
    fetch(DIR + 'sprites.json?v=' + V).then(function (r) { if (!r.ok) throw new Error('sprites.json ' + r.status); return r.json(); }).then(function (j) { meta = j; step(); }).catch(function (e) { errors.push(String(e)); step(); });
    list.forEach(function (a) { one(a[0], a[1], step); });
    function step() { n++; prog && prog(n / 4); if (n === 4) { done(!errors.length); one('b0', 'board-day.webp'); one('b1', 'board-night.webp'); } }   // 大きい絵は後から
  }

  // ---- カメラ ----
  function fit(snap) {
    var w = cw - inset.l - inset.r, h = ch - inset.t - inset.b, z = Math.min(w / 1500, h / 1060); cam.fit = Math.max(.1, z); cam.tz = cam.fit; cam.tx = 800 - (inset.l - inset.r) / 2 / z; cam.ty = 552 - (inset.t - inset.b) / 2 / z; S.camMoved = false; if (snap) { cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz; } dirty = true;
  }
  function focus(i, z) { var p = tilePos(i), q = P(p[0], p[1], .3); cam.tz = Math.max(cam.fit, z); cam.tx = q[0] - (inset.l - inset.r) / 2 / cam.tz; cam.ty = q[1] - (inset.t - inset.b) / 2 / cam.tz; }
  function zoomAt(f, px, py) { var z = Math.max(cam.fit * .9, Math.min(3.6, cam.tz * f)), k = 1 / cam.tz - 1 / z; cam.tx += (px - cw / 2) * k; cam.ty += (py - ch / 2) * k; cam.tz = z; clampCam(); S.camMoved = true; }
  function pan(dx, dy) { cam.tx -= dx / cam.tz; cam.ty -= dy / cam.tz; cam.x = cam.tx; cam.y = cam.ty; clampCam(); S.camMoved = true; }
  function clampCam() { cam.tx = Math.max(60, Math.min(W - 60, cam.tx)); cam.ty = Math.max(20, Math.min(H - 20, cam.ty)); }
  function toWorld(px, py) { var lx = (px - cw / 2) / cam.z + cam.x, ly = (py - ch / 2) / cam.z + cam.y, a = (lx - CX) / U * R2, b = (CY - ly) / U / SN * R2; return [(a - b) / 2, (a + b) / 2]; }
  function hit(px, py) { var p = toWorld(px, py); for (var i = 0; i < 32; i++) { var q = tilePos(i), w = q[3] || q[2] % 2 ? .75 : .5, h = q[3] || q[2] % 2 === 0 ? .75 : .5; if (Math.abs(p[0] - q[0]) <= w && Math.abs(p[1] - q[1]) <= h) return i; } return -1; }
  function screen(x, y, z) { var q = P(x, y, z); return [(q[0] - cam.x) * cam.z + cw / 2, (q[1] - cam.y) * cam.z + ch / 2]; }

  // ---- 部品 ----
  function spr(c, name, x, y, s, a, nightK, lift) {
    if (!meta || !Object.prototype.hasOwnProperty.call(meta.s, name)) return; var m = meta.s[name], q = P(x, y, lift || 0), k = U / m[6] * (s || 1), n = S.night * (nightK === undefined ? 1 : nightK);
    var dx = q[0] - m[4] * k, dy = q[1] - m[5] * k; a = a === undefined ? 1 : a;
    if (img.atlas0) { c.globalAlpha = a; c.drawImage(img.atlas0, m[0], m[1], m[2], m[3], dx, dy, m[2] * k, m[3] * k); }
    if (n > .01 && img.atlas1) { c.globalAlpha = a * n; c.drawImage(img.atlas1, m[0], m[1], m[2], m[3], dx, dy, m[2] * k, m[3] * k); } c.globalAlpha = 1;
  }
  function poly(c, pts) { c.beginPath(); pts.forEach(function (p, i) { var q = P(p[0], p[1], p[2] || 0); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); }
  function tilePoly(c, i, m) { var q = tilePos(i), w = (q[3] || q[2] % 2 ? .73 : .4825) + m, h = (q[3] || q[2] % 2 === 0 ? .73 : .4825) + m; poly(c, [[q[0] - w, q[1] - h], [q[0] + w, q[1] - h], [q[0] + w, q[1] + h], [q[0] - w, q[1] + h]]); }
  function local(i, u0, u1, v0, v1) { return [at(i, u0, v0), at(i, u1, v0), at(i, u1, v1), at(i, u0, v1)]; }
  function mix(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; }
  function ground(c, i, u, v, fn) {    // 地面に寝かせた座標。1マス＝100
    var q = tilePos(i), a = q[3] ? axes(q[2] % 2 ? 1 : 0) : axes(q[2]), p, k = .01 * U / R2; p = q[3] ? [q[0] + a.r[0] * u + a.f[0] * v, q[1] + a.r[1] * u + a.f[1] * v] : at(i, u, v);
    var o = P(p[0], p[1]), X = [(a.r[0] + a.r[1]) * k, -(a.r[1] - a.r[0]) * SN * k], Y = [-(a.f[0] + a.f[1]) * k, (a.f[1] - a.f[0]) * SN * k]; c.save(); c.transform(X[0], X[1], Y[0], Y[1], o[0], o[1]); fn(c); c.restore();
  }
  var SERIF = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","IPAMincho",serif', SANS = '"Hiragino Sans","Yu Gothic UI","Noto Sans JP","IPAGothic",sans-serif';
  function label(c, i) {
    var t = T[i], corner = !(i & 7), ink = mix([38, 30, 22], [246, 238, 220], S.night), sub = mix([92, 78, 58], [205, 196, 178], S.night), ja = S.lang === 'ja', name = ja ? t.ja : t.en;
    ground(c, i, 0, corner ? -.52 : -.36, function (x) {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ink; var fs = corner ? 19 : ja ? 21 : 17; x.font = '700 ' + fs + 'px ' + SERIF; while (x.measureText(name).width > (corner ? 96 : 90) && fs > 9) { fs--; x.font = '700 ' + fs + 'px ' + SERIF; }
      x.fillText(name, 0, t.type === 'ward' ? -9 : 0);
      if (t.type === 'ward' && S.st) { var full = B.owner(S.st, i), v = full !== null ? B.rents(S.st, i, -1)[full] : B.price(S.st, i); x.font = '600 14px ' + SANS; x.fillStyle = full !== null ? ink : sub; x.fillText((full !== null ? (ja ? '賃料 ' : 'Rent ') : '') + v.toLocaleString() + (ja ? '億' : ''), 0, 13); }
    });
  }
  function hexA(h, a) { return 'rgba(' + parseInt(h.slice(1, 3), 16) + ',' + parseInt(h.slice(3, 5), 16) + ',' + parseInt(h.slice(5, 7), 16) + ',' + a + ')'; }
  function base(c) {
    var n = S.night, d = img.b0 || null; c.fillStyle = mix(meta ? meta.day : [40, 48, 62], meta ? meta.night : [3, 5, 13], n); c.fillRect(cam.x - cw / cam.z, cam.y - ch / cam.z, cw * 2 / cam.z, ch * 2 / cam.z);
    if (d) c.drawImage(d, 0, 0, W, H); else if (img.bs) c.drawImage(img.bs, 0, 0, W, H);
    if (n > .01 && img.b1) { c.globalAlpha = n; c.drawImage(img.b1, 0, 0, W, H); c.globalAlpha = 1; } else if (n > .01) { c.fillStyle = 'rgba(4,8,22,' + n * .7 + ')'; c.fillRect(0, 0, W, H); }
    var dusk = 4 * n * (1 - n); if (dusk > .02) { c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(255,120,40,' + dusk * .55 + ')'; c.fillRect(-W, -H, W * 3, H * 3); c.globalCompositeOperation = 'source-over'; }
  }
  function plates(c, i) {
    var t = T[i], st = S.st; if (t.type !== 'ward' || !st) return; var q = st.wards[i], own = B.owner(st, i), w = t.lots === 2 ? .2 : .144;
    if (own !== null) { poly(c, local(i, -.46, .46, -.665, -.085)); c.fillStyle = hexA(D.COLORS[own], .30); c.fill(); c.strokeStyle = D.COLORS[own]; c.lineWidth = 2.2; c.stroke(); }
    q.lots.forEach(function (l, k) { if (!l) return; var p = (k - (t.lots - 1) / 2) * (t.lots === 2 ? .46 : .305); poly(c, local(i, p - w, p + w, .13, .53)); c.fillStyle = hexA(D.COLORS[l.o], .92); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .8; c.stroke(); });
    if (q.strike > 0) { poly(c, local(i, -.46, .46, -.665, -.085)); c.fillStyle = 'rgba(240,170,30,.28)'; c.fill(); }
  }
  function builds(c, i) {
    var t = T[i], st = S.st; if (t.type !== 'ward' || !st) return; var q = st.wards[i], sc = t.lots === 2 ? 1.08 : .84, o = q.lots.map(function (_, k) { return k; });
    if (q.mark) { var p = at(i, 0, .34); spr(c, 'lm_' + t.lm, p[0], p[1], grow(i + ':m') * 1.22); return; }
    o.sort(function (a, b) { var A = lotPos(i, a), Z = lotPos(i, b); return (A[0] - A[1]) - (Z[0] - Z[1]); }).forEach(function (k) { var l = q.lots[k], p = lotPos(i, k); if (l) spr(c, l.use + l.lv, p[0], p[1], sc * grow(i + ':' + k)); });
  }
  function grow(k) { var b = S.births[k]; if (b === undefined) return 1; var t = (clock - b) / 620; if (t >= 1) { delete S.births[k]; return 1; } if (t < 0) return .01; return 1 + 1.9 * Math.pow(t - 1, 3) + .9 * Math.pow(t - 1, 2); }
  var DEPTH = T.map(function (_, i) { return i; }).sort(function (a, b) { var p = tilePos(a), q = tilePos(b); return (p[0] - p[1]) - (q[0] - q[1]); });
  function setT(c) { var k = cam.z * dpr; c.setTransform(k, 0, 0, k, (cw / 2 - cam.x * cam.z) * dpr, (ch / 2 - cam.y * cam.z) * dpr); }
  function statics() {   // 動かない部分は2枚に焼いておき、電車をその間に通す
    [back, front].forEach(function (k) { if (k.width !== cv.width || k.height !== cv.height) { k.width = cv.width; k.height = cv.height; } });
    bg.setTransform(1, 0, 0, 1, 0, 0); fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, front.width, front.height); setT(bg); setT(fg); bg.imageSmoothingQuality = fg.imageSmoothingQuality = 'high';
    base(bg); DEPTH.forEach(function (i) { plates(bg, i); label(bg, i); });
    DEPTH.forEach(function (i) { var s = tilePos(i)[2]; builds((s === 0 || s === 3) && (i & 7) ? fg : bg, i); });
    dirty = false;
  }

  // ---- 街を行き交うもの ----
  function loop(s, r, c) {   // 角の丸い四角を一周。s は 0〜1
    var L = 2 * (r - c), A = Math.PI / 2 * c, tot = 4 * (L + A), d = ((s % 1) + 1) % 1 * tot, q = Math.floor(d / (L + A)), e = d - q * (L + A), x, y, th;
    if (e < L) { x = r; y = -(r - c) + e; th = Math.PI / 2; } else { var a = (e - L) / c; x = r - c + c * Math.cos(a); y = r - c + c * Math.sin(a); th = Math.PI / 2 + a; }
    var k = q * Math.PI / 2, co = Math.round(Math.cos(k)), si = Math.round(Math.sin(k)); return [x * co - y * si, x * si + y * co, th + k, tot];
  }
  function traffic(c) {
    var t = clock / 1000, L = [], i, p, dir = function (th, n, full) { return ((Math.round(th / full * n) % n) + n) % n; };
    for (i = 0; i < 6; i++) { p = loop(t * .021 - i * .376 / 25.5, 3.29, .5); L.push([p, 'train' + dir(p[2], 8, Math.PI), .93, .012]); }
    for (i = 0; i < 14; i++) { var ccw = i % 2, v = .0075 + (i % 3) * .0002; p = loop((ccw ? 1 : -1) * t * v + i / 14 + (i % 5) * .012, ccw ? 2.91 : 3.05, ccw ? .42 : .5); L.push([p, 'car' + (i % 4) + '_' + dir(p[2] + (ccw ? 0 : Math.PI), 16, Math.PI * 2), 1, 0]); }
    [[t * .03, 1], [t * .024 + .5, 0]].forEach(function (a) { var u = a[0] % 1, b = u < .5, k = b ? u * 2 : 2 - u * 2, al = Math.min(1, Math.min(u % .5, .5 - u % .5) * 14); L.push([a[1] ? [.75 + k * 1.7, -2.68] : [2.62, -2.5 + k * 1.5], a[1] ? (b ? 'ship0' : 'ship8') : (b ? 'ship4' : 'ship12'), .62, -.08, al]); });
    L.sort(function (a, b) { return (a[0][0] - a[0][1]) - (b[0][0] - b[0][1]); }).forEach(function (a) { if (a[4] !== undefined) wake(c, a); spr(c, a[1], a[0][0], a[0][1], a[2], a[4], 1, a[3]); });
  }
  function wake(c, a) { var q = P(a[0][0], a[0][1], -.085); c.save(); c.globalAlpha = .22 * a[4]; c.translate(q[0], q[1]); c.scale(1, SN); c.strokeStyle = '#dff6ff'; c.lineWidth = 1; for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 12 + ((clock / 90 + i * 9) % 27), 0, 7); c.globalAlpha = .2 * a[4] * (1 - ((clock / 90 + i * 9) % 27) / 27); c.stroke(); } c.restore(); }
  var GL = []; for (var gi = 0; gi < 70; gi++) { var ge = -2.1 + (gi * .618 % 1) * 4.0, gd = 4.05 + (gi * .377 % 1) * 1.15; GL.push([(gd + ge) / 2, (ge - gd) / 2, gi * 1.7]); }
  GL = GL.filter(function (p) { return Math.abs(p[0]) < 2.75 && Math.abs(p[1]) < 2.75 && !(p[0] < 1.65 && p[1] > -2.6) && !(p[0] < 2.35 && p[1] > -1.85); });
  function glints(c) { c.globalCompositeOperation = 'lighter'; GL.forEach(function (p) { var a = Math.pow(Math.max(0, Math.sin(clock / 900 + p[2])), 6) * (1 - S.night * .6); if (a < .05) return; var q = P(p[0], p[1], -.085); c.fillStyle = 'rgba(200,240,255,' + a * .6 + ')'; c.fillRect(q[0] - 3.5, q[1] - .5, 7, 1); }); c.globalCompositeOperation = 'source-over'; }

  // ---- 駒・サイコロ・演出 ----
  function tokens(c) {
    if (!S.st) return; var L = S.st.players.filter(function (p) { return !p.out; }).map(function (p) {
      var h = S.hops[p.id], a, z = 0; if (h) { var k = Math.min(1, (clock - h.t) / h.d), e = k * k * (3 - 2 * k), A = stand(h.a, p.id), Z = stand(h.b, p.id); a = [A[0] + (Z[0] - A[0]) * e, A[1] + (Z[1] - A[1]) * e]; z = Math.sin(Math.PI * k) * h.h; if (k >= 1) { S.pos[p.id] = h.b; delete S.hops[p.id]; h.cb && h.cb(); } } else a = stand(S.pos[p.id], p.id);
      return { id: p.id, a: a, z: z };
    }); L.sort(function (a, b) { return (a.a[0] - a.a[1]) - (b.a[0] - b.a[1]); }).forEach(function (o) {
      var q = P(o.a[0], o.a[1]); if (o.id === S.active) { c.save(); c.translate(q[0], q[1]); c.scale(1, SN); var r = 25 + Math.sin(clock / 260) * 2.2; c.strokeStyle = D.COLORS[o.id]; c.lineWidth = 3; c.globalAlpha = .9; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); c.globalAlpha = .18; c.fillStyle = D.COLORS[o.id]; c.fill(); c.restore(); }
      if (o.z > .01) { c.save(); c.translate(q[0], q[1]); c.scale(1, SN); c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); c.restore(); }
      spr(c, 'tok' + o.id, o.a[0], o.a[1], 1.5, 1, .35, o.z);
    });
  }
  function dice(c) {
    var d = S.dice; if (!d) return; var t = clock - d.t, n = d.v.length, R = d.roll, a = t > R + d.hold ? Math.max(0, 1 - (t - R - d.hold) / 260) : 1; if (a <= 0) { S.dice = null; return; }
    for (var i = 0; i < n; i++) { var k = Math.min(1, t / R), e = 1 - Math.pow(1 - k, 2.4), off = (i - (n - 1) / 2) * 1.25, x = 2.6 * (1 - e) + off / R2 + .1, y = -3.6 * (1 - e) + off / R2 - .1 + (i % 2) * .12, z = Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) * 1.8;
      var q = P(x, y); c.save(); c.translate(q[0], q[1]); c.scale(1, SN); c.globalAlpha = a * .35 / (1 + z); c.fillStyle = '#000'; c.beginPath(); c.arc(0, 0, 58 + z * 14, 0, 7); c.fill(); c.restore();
      spr(c, k < 1 ? 'roll' + ((Math.floor(t / 62) + i * 3) % 8) : 'die' + d.v[i], x, y, 4.2, a, .15, z); }
  }
  function floats(c) {
    S.floats = S.floats.filter(function (f) { return clock - f.t < f.d; }); S.floats.forEach(function (f) { var k = (clock - f.t) / f.d; if (k < 0) return; var q = P(f.x, f.y, .75 + k * .7), s = 1 / cam.z; c.save(); c.translate(q[0], q[1]); c.scale(s, s); c.globalAlpha = Math.min(1, (1 - k) * 2.4); c.font = '800 ' + f.s + 'px ' + SANS; c.textAlign = 'center'; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = 'rgba(12,16,26,.88)'; c.strokeText(f.text, 0, 0); c.fillStyle = f.c; c.fillText(f.text, 0, 0); c.restore(); });
    S.coins = S.coins.filter(function (o) { return clock - o.t < o.d; }); S.coins.forEach(function (o) { var k = (clock - o.t) / o.d; if (k < 0) return; k = k * k * (3 - 2 * k); var x = o.a[0] + (o.b[0] - o.a[0]) * k, y = o.a[1] + (o.b[1] - o.a[1]) * k, q = P(x, y, .3 + Math.sin(Math.PI * k) * 1.5), w = Math.abs(Math.cos(clock / 90 + o.r)); c.fillStyle = '#8a5a12'; c.beginPath(); c.ellipse(q[0], q[1] + 1.4, 7 * w + 1, 7, 0, 0, 7); c.fill(); c.fillStyle = '#f3c65a'; c.beginPath(); c.ellipse(q[0], q[1], 7 * w + 1, 7, 0, 0, 7); c.fill(); c.fillStyle = '#fff0b8'; c.beginPath(); c.ellipse(q[0] - 1.5 * w, q[1] - 1.5, 3 * w, 3, 0, 0, 7); c.fill(); });
    S.fire = S.fire.filter(function (o) { return clock - o.t < 1700; }); if (S.fire.length) { c.globalCompositeOperation = 'lighter'; S.fire.forEach(function (o) { var k = (clock - o.t) / 1700; if (k < 0) return; var e = 1 - Math.pow(1 - k, 3), q = P(o.x, o.y, o.z); c.fillStyle = o.c; c.globalAlpha = Math.pow(1 - k, 1.4); for (var i = 0; i < 44; i++) { var a = i * 2.399, r = Math.sqrt((i + .5) / 44) * o.r * e; c.beginPath(); c.arc(q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r + k * k * 34, 1.9, 0, 7); c.fill(); } }); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  }
  function marks(c) {
    if (S.pick) S.pick.forEach(function (i) { tilePoly(c, i, .0); c.fillStyle = 'rgba(80,215,240,' + (.16 + .1 * Math.sin(clock / 240)) + ')'; c.fill(); c.strokeStyle = 'rgba(120,230,250,.9)'; c.lineWidth = 1.6; c.stroke(); });
    if (S.hover >= 0 && S.hover !== S.sel) { tilePoly(c, S.hover, .01); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.6; c.stroke(); }
    if (S.sel >= 0) { tilePoly(c, S.sel, .015); c.strokeStyle = '#ffd98a'; c.lineWidth = 3; c.stroke(); }
  }
  function rain(c) { if (S.rain < .02) return; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.strokeStyle = 'rgba(190,215,240,' + .20 * S.rain + ')'; c.lineWidth = 1; c.beginPath(); for (var i = 0; i < 110; i++) { var x = (i * 97.3 + clock * .10) % (cw + 60) - 30, y = (i * 61.7 + clock * (.75 + (i % 5) * .07)) % (ch + 40) - 20; c.moveTo(x, y); c.lineTo(x - 3, y - 15); } c.stroke(); c.fillStyle = 'rgba(20,30,48,' + .16 * S.rain + ')'; c.fillRect(0, 0, cw, ch); }

  function frame(now) {
    raf = requestAnimationFrame(frame); var dt = Math.min(80, now - last); last = now; clock += dt;
    try {
      if (!cw || !img.bs) return; var k = quiet ? 1 : 1 - Math.pow(.0035, dt / 1000), dx = cam.tx - cam.x, dy = cam.ty - cam.y, dz = cam.tz - cam.z;
      if (Math.abs(dx) + Math.abs(dy) > .15 || Math.abs(dz) > .0006) { cam.x += dx * k; cam.y += dy * k; cam.z += dz * k; dirty = true; } 
      S.night += (S.nightTo - S.night) * Math.min(1, dt / 900); if (Math.abs(S.nightTo - S.night) < .01) S.night = S.nightTo; var nq = Math.round(S.night * 30); if (nq !== S.nightQ) { S.nightQ = nq; dirty = true; }
      if (Object.keys(S.births).length) dirty = true;
      S.rain += ((S.st && S.st.market.now === 'slump' && !quiet ? 1 : 0) - S.rain) * Math.min(1, dt / 1500);
      if (dirty) statics();
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(back, 0, 0); setT(g); g.imageSmoothingQuality = 'high';
      if (!quiet) glints(g); traffic(g); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(front, 0, 0); setT(g); marks(g); tokens(g); floats(g); dice(g);
      rain(g);
    } catch (e) { if (errors.length < 20) errors.push(String(e && e.stack || e)); }
  }
  function resize() { var r = cv.getBoundingClientRect(); cw = Math.round(r.width); ch = Math.round(r.height); dpr = Math.min(2, root.devicePixelRatio || 1); if (cw * ch * dpr * dpr > 7e6) dpr = Math.max(1, Math.sqrt(7e6 / (cw * ch))); cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); dirty = true; }
  function init(canvas, reduce) { cv = canvas; g = cv.getContext('2d', { alpha: false }); back = document.createElement('canvas'); front = document.createElement('canvas'); bg = back.getContext('2d', { alpha: false }); fg = front.getContext('2d'); quiet = !!reduce; resize(); last = performance.now(); raf = requestAnimationFrame(frame); }

  // 画面部品（札や釦）に置く小さな絵
  function thumb(name, w, h) { var c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.style.width = w + 'px'; c.style.height = h + 'px'; c.setAttribute('aria-hidden', 'true'); if (meta && img.atlas0 && Object.prototype.hasOwnProperty.call(meta.s, name)) { var m = meta.s[name], b = m[7] || [0, 0, m[2], m[3]], k = Math.min(w * 2 / b[2], h * 2 / b[3]), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img.atlas0, m[0] + b[0], m[1] + b[1], b[2], b[3], (w * 2 - b[2] * k) / 2, h * 2 - b[3] * k, b[2] * k, b[3] * k); } return c; }

  root.BB_VIEW = {
    S: S, cam: cam, errors: errors, V: V, init: init, load: load, resize: resize, fit: fit, focus: focus, zoomAt: zoomAt, pan: pan, hit: hit, screen: screen, tilePos: tilePos, thumb: thumb, P: P, loop: loop,
    inset: function (o) { inset = o; }, touch: function () { dirty = true; }, now: function () { return clock; }, size: function () { return [cw, ch, dpr]; }, ready: function () { return !!(img.b0 && img.b1 && meta); }, meta: function () { return meta; }, quiet: function (v) { quiet = v; },
    hop: function (p, a, b, d, h, cb) { S.hops[p] = { a: a, b: b, t: clock, d: d, h: h, cb: cb }; }, born: function (k) { S.births[k] = clock; dirty = true; },
    roll: function (v, roll, hold) { S.dice = { v: v, t: clock, roll: roll, hold: hold }; },
    float: function (i, text, c, delay, s) { var p = at(i, 0, -.1); S.floats.push({ x: p[0], y: p[1], text: text, c: c, t: clock + (delay || 0), d: 1500, s: s || 21 }); },
    coinsTo: function (a, b) { var A = tilePos(a), Z = tilePos(b); for (var i = 0; i < 9; i++) S.coins.push({ a: [A[0], A[1]], b: [Z[0], Z[1]], t: clock + i * 55, d: 760, r: i }); },
    firework: function () { for (var i = 0; i < 5; i++) S.fire.push({ x: -1.5 + (i * 1.7 % 3.4), y: -1.2 + (i * 2.3 % 3), z: 2.4 + i % 3 * .5, r: 70 + i % 3 * 26, c: ['#ffd27a', '#8fe3ff', '#ff9aa8', '#c9a8ff', '#a8f0c0'][i], t: clock + i * 260 }); }
  };
})(self);
