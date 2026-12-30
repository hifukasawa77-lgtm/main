/* 太平風雲記 — 出来事の映像（30秒）。動画ファイルは置かず、出来事の絵・戦場の絵・武将の顔を材料に
 * その場で描く（通信量を増やさず、画面の大きさに合わせて鮮明に出せる）。
 * drawFrame(g, W, H, t) は時刻 t だけで絵が決まるので、書き出しや検査にもそのまま使える。 */
'use strict';

const TaiheiMovie = (() => {
  const LEN = 30, FONT = '"Yuji Boku","Hiragino Mincho ProN","Yu Mincho",serif';
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, frac = (x) => x - Math.floor(x), rnd = (i) => frac(Math.sin(i * 127.1 + 11.7) * 43758.5453);
  /* 出来事ごとの空気。無いものは月から決める */
  const MOOD = { akasaka_castle: 'ember', chihaya_castle: 'ember', rokuhara_fall: 'ember', kamakura_bakufu_fall: 'ember', nitta_kanto_campaign: 'dust', nakasendai_no_ran: 'dust', minatogawa: 'dust', chikugogawa: 'mist', oki_escape: 'mist', kasagiyama: 'ember', nanboku_gouitsu: 'petal', kenmu_shinsei: 'petal', young_yoshimitsu: 'petal', kyushu_tandai_counterattack: 'dust', meitoku_rebellion: 'snow' };
  const moodOf = (ev) => MOOD[ev.id] || ([12, 1, 2].includes(ev.month) ? 'snow' : ev.month <= 4 ? 'petal' : ev.month >= 9 ? 'leaf' : 'mist');

  /* 絵コンテ。cam = [中心x, 中心y, 倍率]（絵の幅・高さに対する割合） */
  function storyboard(ev, lines, st) {
    const b = ev.battle, gen = (id) => (id && st ? st.generals[id] : null), duo = b ? [gen(b.generalId), gen(b.defGeneralId)].filter(Boolean) : [], cut = (l) => { const j = l.jp.split(/(?<=。)/).filter(Boolean), e = l.en.split(/(?<=[.!?])\s+/).filter(Boolean); return j.length > 1 && j.length === e.length ? j.map((x, i) => ({ jp: x, en: e[i] })) : [l]; }, caps = lines.flatMap(cut);
    const field = BATTLEFIELD_ART_DEFS[ev.id] ? 'field' : 'main', shots = [
      { a: 0, b: 4.4, art: 'main', from: [0.5, 0.42, 1.7], to: [0.5, 0.46, 1.45], dark: 0.62, title: true },
      { a: 4.4, b: 11, art: 'main', from: [0.3, 0.45, 1.32], to: [0.62, 0.5, 1.2] }, { a: 11, b: 16, art: b ? field : 'main', from: [0.68, 0.36, 1.85], to: [0.55, 0.42, 1.5], duo: duo.length ? duo : null, dark: duo.length ? 0.45 : 0 },
      { a: 16, b: 21.5, art: field, from: [0.62, 0.55, 1.25], to: [0.36, 0.5, 1.45], march: !!b }, { a: 21.5, b: 26.2, art: 'main', from: [0.5, 0.52, 1.75], to: [0.5, 0.5, 1.3], clash: !!b }, { a: 26.2, b: LEN, art: 'main', from: [0.5, 0.5, 1.12], to: [0.5, 0.5, 1], end: true, dark: 0.3 }];
    const span = 21 / caps.length; caps.forEach((c, i) => { c = caps[i] = { jp: c.jp, en: c.en }; c.a = 4.8 + i * span; c.b = c.a + span - 0.35; });
    const cues = b ? [[0.1, 'history'], [4.4, 'wind'], [8, 'taiko'], [11, 'skill'], [13.2, 'drumroll'], [16, 'horagai'], [17.6, 'march'], [19.5, 'gallop'], [21.5, 'charge'], [22.4, 'firearrow'], [23.3, 'clash'], [24, 'melee'], [25.2, 'sword'], [26.4, 'month'], [27.4, 'history']] : [[0.1, 'history'], [4.4, 'wind'], [9, 'court'], [11, 'month'], [15.4, 'wind'], [16.2, 'taiko'], [21.5, 'drumroll'], [23.8, 'wind'], [26.4, 'month'], [27, 'court']];
    return { ev, caps, shots, cues, mood: moodOf(ev), duo };
  }
  const load = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(), t = setTimeout(() => ok(null), 6000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); ok(null); }; i.src = src; });
  async function prepare(ev, lines, st) {
    const sb = storyboard(ev, lines, st), [main, field, ...faces] = await Promise.all([load(EVENT_ART_DEFS[ev.id]), load(BATTLEFIELD_ART_DEFS[ev.id]), ...sb.duo.map((g) => load(NO_FACE.has(g.id) ? null : `assets/taihei/characters/${encodeURIComponent(g.id)}.webp`))]);
    if (document.fonts) await Promise.race([document.fonts.load(`40px ${FONT}`, ev.jp), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); sb.img = { main, field: field || main, faces }; return sb;
  }

  /* 絵を画面いっぱいに。下の帯ほど大きく横へ動かし、手前と奥が違う速さで流れるように見せる */
  function plate(g, W, H, im, s, t) {
    const k = ease((t - s.a) / (s.b - s.a)), c = [0, 1, 2].map((i) => s.from[i] + (s.to[i] - s.from[i]) * k), base = Math.max(W / im.naturalWidth, H / im.naturalHeight), z = base * c[2] * 1.06, w = im.naturalWidth * z, h2 = im.naturalHeight * z, shake = s.clash ? Math.sin(t * 47) * H * 0.0035 : 0;
    const x = clamp(W / 2 - w * c[0], W - w + W * 0.024, -W * 0.024) + shake, y = clamp(H / 2 - h2 * c[1], H - h2, 0) + shake * 0.7, drift = (k - 0.5) * W * 0.045 * Math.sign(s.to[0] - s.from[0] || 1), n = 54;
    for (let i = 0; i < n; i++) { const y0 = i / n, sy = y0 * im.naturalHeight, sh = im.naturalHeight / n, dy = y + sy * z; if (dy > H || dy + sh * z < 0) continue; const near = Math.max(0, y0 - 0.45) / 0.55; g.drawImage(im, 0, sy, im.naturalWidth, Math.min(sh + 1, im.naturalHeight - sy), x - drift * near * near, dy, w, Math.min(sh + 1, im.naturalHeight - sy) * z + 0.6); }
  }
  function particles(g, W, H, t, mood) {
    const u = H / 720, n = { ember: 80, snow: 130, petal: 46, leaf: 40, dust: 34, mist: 0 }[mood];
    for (let i = 0; i < n; i++) {
      const r = rnd(i), d = 0.4 + rnd(i + 500) * 1.1;
      if (mood === 'ember') { const p = frac(r + t * 0.09 * d), x = (rnd(i + 90) * W + Math.sin(t * 1.4 + i) * 26 * u + t * 26 * d * u) % W, y = H * (1.05 - p * 1.1), q = (1 - p) * (0.55 + 0.45 * Math.sin(t * 9 + i)); g.fillStyle = `rgba(255,${130 + 90 * rnd(i + 7)},60,${Math.max(0, q)})`; g.beginPath(); g.arc(x, y, (1 + d * 1.7) * u, 0, 7); g.fill(); } else if (mood === 'snow') { g.fillStyle = `rgba(248,251,255,${0.35 + d * 0.4})`; g.beginPath(); g.arc((rnd(i + 90) * W + Math.sin(t * 0.8 + i) * 30 * u - t * 22 * d * u + W * 9) % W, (r * H + t * 74 * d * u) % H, (0.9 + d * 2) * u, 0, 7); g.fill(); } else if (mood === 'dust') { const x = (rnd(i + 90) * W * 1.4 + t * 60 * d * u) % (W * 1.4) - W * 0.2, y = H * (0.62 + r * 0.4), R = (70 + 120 * d) * u, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(190,160,115,.1)'); q.addColorStop(1, 'rgba(190,160,115,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); } else { const x = (rnd(i + 90) * W - t * 40 * d * u + W * 20) % W, y = (r * H + t * 54 * d * u) % H; g.save(); g.translate(x, y); g.rotate(t * d * 1.6 + i); g.scale(1, 0.45 + 0.45 * Math.sin(t * 2.2 * d + i)); g.fillStyle = mood === 'petal' ? `rgba(250,${205 + r * 30},${214 + r * 24},.85)` : `rgba(${190 + r * 50},${70 + r * 70},36,.88)`; g.beginPath(); g.ellipse(0, 0, (4 + d * 5) * u, (2.6 + d * 3) * u, 0, 0, 7); g.fill(); g.restore(); }
    }
    for (let i = 0; i < 5; i++) { const R = W * 0.36, x = frac(rnd(i) + t * 0.012 * (i % 2 ? 1 : -1) + 5) * (W + R * 2) - R, y = H * (0.66 + 0.09 * i), a = mood === 'mist' ? 0.17 : 0.07, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(214,222,230,${a})`); q.addColorStop(1, 'rgba(214,222,230,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
  }
  /* 手前を行く軍勢の影。奥・中・手前の三列 */
  function army(g, W, H, t, a) {
    const u = H / 720;
    for (let row = 0; row < 3; row++) {
      const s = (0.62 + row * 0.42) * u, gap = 46 * s, off = frac((t - a) * (0.45 + row * 0.2) / 1) * gap, step = Math.floor((t - a) * (0.45 + row * 0.2)), y = H * (0.86 + row * 0.07); g.fillStyle = g.strokeStyle = ['rgba(26,24,30,.72)', 'rgba(14,13,18,.88)', 'rgba(5,5,8,.97)'][row];
      for (let i = -2; i < W / gap + 2; i++) { const id = i - step, x = i * gap + off, b = Math.sin(t * 7 + id * 1.7) * 2.4 * s, Y = y + b; g.beginPath(); g.moveTo(x - 15 * s, H + 9); g.lineTo(x - 14 * s, Y - 20 * s); g.lineTo(x + 14 * s, Y - 20 * s); g.lineTo(x + 15 * s, H + 9); g.fill(); g.beginPath(); g.arc(x, Y - 30 * s, 9.5 * s, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 15 * s, Y - 26 * s); g.quadraticCurveTo(x, Y - 52 * s, x + 15 * s, Y - 26 * s); g.fill();
        if (rnd(id + 900) < 0.75) { g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(x + 11 * s, Y + 10 * s); g.lineTo(x + 19 * s, Y - 108 * s); g.stroke(); g.beginPath(); g.moveTo(x + 16.5 * s, Y - 106 * s); g.lineTo(x + 20 * s, Y - 126 * s); g.lineTo(x + 22 * s, Y - 105 * s); g.fill(); } if (rnd(id + 40) < 0.13) { g.lineWidth = 3 * s; g.beginPath(); g.moveTo(x - 9 * s, Y); g.lineTo(x - 9 * s, Y - 176 * s); g.stroke(); g.beginPath(); g.moveTo(x - 9 * s, Y - 174 * s); for (let j = 0; j <= 6; j++) g.lineTo(x - 9 * s - 30 * s + Math.sin(t * 5 + j) * 3 * s, Y - 174 * s + j * 13 * s); g.lineTo(x - 9 * s, Y - 96 * s); g.fill(); } }
    }
  }
  function volley(g, W, H, t, a) {
    const u = H / 720; g.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const p = (t - a - 0.4 - rnd(i) * 2.6) / 1.15; if (p <= 0 || p >= 1) continue; const lr = i % 2 ? 1 : -1, x = lr > 0 ? -60 + p * W * 1.1 : W + 60 - p * W * 1.1, top = H * (0.12 + rnd(i + 60) * 0.3), y = top + (p - 0.5) ** 2 * H * 1.1, vx = lr * W * 1.1, vy = 2 * (p - 0.5) * H * 1.1, L = Math.hypot(vx, vy), n = 40 * u; g.strokeStyle = 'rgba(30,20,12,.9)'; g.lineWidth = 2.2 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x - vx / L * n, y - vy / L * n); g.stroke(); if (i % 3 === 0) { const q = g.createRadialGradient(x, y, 0, x, y, 17 * u); q.addColorStop(0, 'rgba(255,236,170,.95)'); q.addColorStop(0.4, 'rgba(255,140,50,.7)'); q.addColorStop(1, 'rgba(200,50,10,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 17 * u, 0, 7); g.fill(); } }
  }
  function words(g, text, max, jp) { const out = []; let cur = ''; for (const w of jp ? [...text] : text.split(/(?<= )/)) { if (cur && g.measureText(cur + w).width > max && !(jp && /[、。」』]/.test(w))) { out.push(cur); cur = ''; } cur += w; } if (cur) out.push(cur); return out; }
  function label(g, text, x, y, size, color, align, a) { g.globalAlpha = a; g.font = `${size}px ${FONT}`; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,6,10,.85)'; g.lineWidth = size * 0.16; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); g.globalAlpha = 1; }
  function duoShot(g, W, H, t, s, sb) {
    const n = s.duo.length, R = Math.min(H * 0.3, W * 0.21), k = ease((t - s.a) / 0.8);
    s.duo.forEach((gen, i) => { const im = sb.img.faces[i], lr = n === 1 ? 0 : i ? 1 : -1, x = W / 2 + lr * W * 0.24 + lr * (1 - k) * W * 0.4 - lr * (t - s.a) * W * 0.004, y = H * 0.4; g.save(); g.globalAlpha = k; g.fillStyle = 'rgba(8,8,14,.9)'; g.fillRect(x - R - 5, y - R - 5, R * 2 + 10, R * 2 + 10); g.strokeStyle = '#e8c887'; g.lineWidth = Math.max(1.5, H / 360); g.strokeRect(x - R - 5, y - R - 5, R * 2 + 10, R * 2 + 10); if (im) { const z = R * 2 / im.naturalWidth * 1.08; g.beginPath(); g.rect(x - R, y - R, R * 2, R * 2); g.clip(); g.drawImage(im, x - R * 1.08, y - R - Math.max(0, im.naturalHeight * z - R * 2) * 0.12, R * 2.16, im.naturalHeight * z); } g.restore(); label(g, gen.jp, x, y + R + H * 0.055, Math.min(H * 0.058, W * 0.062), '#fdf3d8', 'center', k); });
    if (n > 1) label(g, '対', W / 2, H * 0.4, Math.min(H * 0.11, W * 0.1), '#e8c887', 'center', ease((t - s.a - 0.5) / 0.5));
  }
  function drawFrame(g, W, H, t, sb, lang) {
    t = clamp(t, 0, LEN - 0.001); const i = sb.shots.findIndex((s) => t < s.b), s = sb.shots[i], prev = sb.shots[i - 1], bar = W > H ? H * 0.085 : H * 0.03, mix = prev ? ease((t - s.a) / 0.7) : 1; g.save(); g.fillStyle = '#05070d'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
    if (mix < 1) plate(g, W, H, sb.img[prev.art], Object.assign({}, prev, { b: prev.b + 0.7, to: prev.to }), t); g.globalAlpha = mix; plate(g, W, H, sb.img[s.art], s, t); g.globalAlpha = 1;
    if (s.dark) { g.fillStyle = `rgba(5,7,13,${s.dark * mix})`; g.fillRect(0, 0, W, H); } if (sb.mood === 'ember') { g.fillStyle = `rgba(255,110,30,${0.05 + 0.025 * Math.sin(t * 5.1) * Math.sin(t * 3.3)})`; g.fillRect(0, 0, W, H); }
    particles(g, W, H, t, sb.mood); if (s.march) army(g, W, H, t, s.a); if (s.clash) { volley(g, W, H, t, s.a); army(g, W, H, t, s.a - 9); } if (s.duo) duoShot(g, W, H, t, s, sb);
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.55); v.addColorStop(0, 'rgba(3,4,8,0)'); v.addColorStop(1, 'rgba(3,4,8,.72)'); g.fillStyle = v; g.fillRect(0, 0, W, H); const lo = g.createLinearGradient(0, H * 0.6, 0, H); lo.addColorStop(0, 'rgba(3,4,8,0)'); lo.addColorStop(1, 'rgba(3,4,8,.86)'); g.fillStyle = lo; g.fillRect(0, H * 0.6, W, H * 0.4); g.fillStyle = '#000'; g.fillRect(0, 0, W, bar); g.fillRect(0, H - bar, W, bar);
    const ts = Math.min(H * 0.13, W * 0.86 / Math.max(5, sb.ev.jp.length)), date = `${sb.ev.year}年${sb.ev.month ? kanjiMonth(sb.ev.month) : ''}`;
    if (s.title || s.end) { const a = s.title ? ease((t - 0.5) / 1.1) * (1 - ease((t - 3.7) / 0.7)) : ease((t - s.a - 0.5) / 1), z = 1 + (t - s.a) * 0.008; label(g, date, W / 2, H * 0.36, ts * 0.34, '#e8c887', 'center', a); if (lang === 'en') label(g, sb.ev.en, W / 2, H * 0.49, Math.min(ts * 0.62, W * 1.5 / sb.ev.en.length), '#fdf3d8', 'center', a); else { label(g, sb.ev.jp, W / 2, H * 0.49, ts * z, '#fdf3d8', 'center', a); if (lang !== 'ja') label(g, sb.ev.en, W / 2, H * 0.49 + ts * 0.86, Math.min(ts * 0.28, W * 1.6 / sb.ev.en.length), '#cfd6e2', 'center', a); } g.fillStyle = `rgba(232,200,135,${a})`; const lw = ease((t - s.a - 0.6) / 1.4) * W * 0.3; g.fillRect(W / 2 - lw / 2, H * 0.41, lw, Math.max(1, H / 540)); }
    const cap = sb.caps.find((c) => t >= c.a && t < c.b); if (cap) { const a = Math.min(ease((t - cap.a) / 0.5), ease((cap.b - t) / 0.4)), f = Math.max(17, Math.min(H * 0.046, W * 0.048)), max = W * 0.86, rows = []; g.font = `${f}px ${FONT}`; if (lang !== 'en') for (const w of words(g, cap.jp, max, true)) rows.push([w, f, '#fffaf0']); const ef = lang === 'en' ? f * 0.92 : f * 0.56; g.font = `${ef}px ${FONT}`; if (lang !== 'ja') for (const w of words(g, cap.en, max, false)) rows.push([w, ef, '#cfd6e2']); let y = H - bar - f * 0.9; for (const [w, z, c] of rows.reverse()) { label(g, w, W / 2, y, z, c, 'center', a); y -= z * 1.42; } }
    const fade = Math.max(1 - ease(t / 0.8), ease((t - LEN + 0.9) / 0.85)); if (fade > 0) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, W, H); } g.restore();
  }

  /* 再生。終わるか、とばすと解決する。戻り値は最後まで見たか */
  async function play(ev, lines, st, lang) {
    const sb = await prepare(ev, lines, st); if (!sb.img.main) return false;
    return new Promise((done) => {
      const cv = h('canvas', { class: 'film', role: 'img', 'aria-label': `${ev.jp}の映像。${lines.map((l) => l.jp).join('')} / Film: ${ev.en}. ${lines.map((l) => l.en).join(' ')}` }), prog = h('span', {}), g = cv.getContext('2d'); let raf = 0, t = 0, last = 0, cue = 0, paused = false, over = false;
      const finish = (full) => { if (over) return; over = true; cancelAnimationFrame(raf); window.removeEventListener('resize', size); TaiheiMovie.now = null; s.close(); done(full); }, pause = btn('止める', 'Pause', () => { paused = !paused; pause.setAttribute('aria-pressed', String(paused)); }, { cls: 'ghost', quiet: true, pressed: false });
      const s = sheet(ev.jp, ev.en, [cv, h('span', { class: 'track' }, prog)], { cls: 'movie', silent: true, onclose: () => finish(false), actions: [pause, btn('とばす', 'Skip', () => finish(false), { quiet: true })] });
      const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(2, Math.round(r.width * d)); cv.height = Math.max(2, Math.round(r.height * d)); }; size(); window.addEventListener('resize', size);
      const tick = (now) => { if (over) return; const dt = last ? Math.min(0.25, (now - last) / 1000) : 0; last = now; if (!paused && !document.hidden) t += dt; while (cue < sb.cues.length && sb.cues[cue][0] <= t) sfx(sb.cues[cue++][1]); TaiheiMovie.now = t; try { drawFrame(g, cv.width, cv.height, t, sb, lang); } catch (e) { console.error('[Taihei movie]', e); return finish(false); } prog.style.width = t / LEN * 100 + '%'; if (t >= LEN) return finish(true); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick);
    });
  }
  return { LEN, play, prepare, drawFrame, moodOf, now: null };
})();
