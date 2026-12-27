/* 幕末風雲記 — 画面の部品（要素づくり・小窓・知らせ・兵器の絵）。
 * 文字は必ず textContent で入れる。innerHTML へ渡すのは、この中で組んだ家紋と兵器のSVGだけ */
(function (root) {
  'use strict';
  const B = root.BAKU, U = B.ui = {}, $ = U.$ = (id) => document.getElementById(id);
  const h = U.h = (tag, props, ...kids) => {
    const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
    Object.entries(props || {}).forEach(([k, v]) => { if (v == null || v === false) return; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k === 'data') Object.assign(e.dataset, v); else if (k === 'svg') e.innerHTML = v; else if (typeof v !== 'string' && k in e) e[k] = v; else e.setAttribute(k, v === true ? '' : v); });
    e.append(...kids.flat(9).filter((x) => x != null && x !== false && x !== '')); if (t === 'button' && !(props && props.type)) e.type = 'button'; return e;
  };
  U.bi = (ja, en) => [h('b', null, ja), h('small', { lang: 'en' }, en)];
  U.crest = (f, cls = '') => h('span.crest' + (cls ? '.' + cls : ''), { svg: B.crestSvg(f.crest), style: `--c:${f.color}`, title: `${f.name}（${f.crestName || ''}）` });
  U.chips = (l) => h('span.chips', null, l.map((t) => h('i' + (/[+]|増/.test(t) ? '.up' : /-|−/.test(t) ? '.down' : ''), null, t)));
  U.meter = (v, max = 100, color) => h('span.meter', { style: `--v:${Math.max(0, Math.min(100, v / max * 100))}%${color ? `;--m:${color}` : ''}` });
  /* 藩の色は濃い色が多い。黒い札の上でも読めるところまで、白を混ぜて明るくする */
  const LITE = new Map(), lum = (c) => c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  U.lite = (hex) => { if (!LITE.has(hex)) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; let k = 0, d = c; while (lum(d) < 0.27 && k < 0.9) { k += 0.05; d = c.map((v) => Math.round(v + (255 - v) * k)); } LITE.set(hex, `rgb(${d.join(',')})`); } return LITE.get(hex); };
  U.num = (n) => Math.round(n).toLocaleString();
  U.sfx = (n, v) => B.audio.play(n, v == null ? 0.6 : v);

  /* ---- 小窓。lock のときは中のボタンでしか閉じない ---- */
  const dlg = $('command-dialog'), box = $('command-content'); let locked = false, onclose = null;
  U.modal = ({ title, en, body, foot, lock, cls, close, art, eyebrow, purse }) => {
    locked = !!lock; onclose = close || null; dlg.className = 'command-dialog ' + (cls || '');
    const head = h('header.m-head', null, h('div', null, eyebrow && h('p.eyebrow', null, eyebrow), h('div.m-t', null, h('h2', { id: 'm-title' }, title), en && h('small', { lang: 'en' }, en))), purse && h('div.m-purse', null, purse), !lock && h('button.m-x', { onclick: () => U.close(), 'aria-label': '閉じる / Close' }, '✕ 閉じる'));
    dlg.setAttribute('aria-labelledby', 'm-title'); box.replaceChildren(...[art && h('div.m-art', { style: `background-image:url("${art}")` }), head, h('div.m-body', null, body), foot && foot.length && h('footer.m-foot', null, foot)].filter(Boolean));
    if (!dlg.open) { dlg.showModal(); U.sfx('ui_open', 0.4); } box.querySelector('.m-body').scrollTop = 0; const f = box.querySelector('.m-foot .main:not(:disabled), .m-body [data-first]'); if (f) f.focus({ preventScroll: true }); return box;
  };
  U.close = () => { const f = onclose; onclose = null; locked = false; if (dlg.open) dlg.close(); if (f) f(); };
  /* 戻り先のある窓でも、戻らずに閉じる（命令を出したあと、結果の知らせを隠さないため） */
  U.drop = () => { onclose = null; U.close(); };
  /* Esc の連打などでブラウザが強制的に閉じても、答えのいる問いは出し直す（待ちが残って固まるのを防ぐ） */
  /* 左の命令は描き直されるので、窓を閉じたら、開いた釦と同じ役の釦へ焦点を戻す（キーボードだけで続けて遊べるように） */
  let from = '';
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('#left [data-menu], #left [data-cmd], #left [data-do]'); if (b) from = b.dataset.menu ? `[data-menu="${b.dataset.menu}"]` : b.dataset.cmd ? `[data-cmd="${b.dataset.cmd}"]` : `[data-do="${b.dataset.do}"]`; }, true);
  dlg.addEventListener('close', () => { setTimeout(() => { if (dlg.open || !from || document.activeElement !== document.body) return; const b = document.querySelector('#left ' + from); if (b) b.focus({ preventScroll: true }); }, 0); if (dlg.open) return; if (locked && !root.bakumatsuCharacterActive) dlg.showModal(); else if (onclose) { const f = onclose; onclose = null; f(); } });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (!locked) U.close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg && !locked) U.close(); });
  U.isOpen = () => dlg.open;
  U.btn = (ja, en, onclick, o = {}) => h('button.btn' + (o.main ? '.main' : '') + (o.cls ? '.' + o.cls : ''), { onclick, disabled: !!o.disabled, title: o.title || null, data: o.data || null }, U.bi(ja, en), o.note && h('span.note', null, o.note));

  /* ---- 画面の隅に出す知らせ ---- */
  let timer = 0;
  U.toast = ({ text, fx, art, bad, lines, ms }) => { const t = $('toast'); clearTimeout(timer); t.className = 'toast' + (bad ? ' bad' : '') + (art ? ' has-art' : ''); t.replaceChildren(...[art && h('img', { src: art, alt: '', width: 480, height: 270 }), h('div', null, h('p', null, text), lines && lines.length ? h('ul', null, lines.map((l) => h('li', null, l))) : '', fx && fx.length ? U.chips(fx) : '')].filter(Boolean)); t.hidden = false; timer = setTimeout(() => { t.hidden = true; }, ms || (art ? 4200 : 3000)); };
  U.hush = () => { clearTimeout(timer); $('toast').hidden = true; };

  /* ---- 覚えておく設定 ---- */
  const PK = 'bakumatsu-fuunki-prefs'; U.prefs = { movies: true, speed: 1, legend: true, terr: true, tip: false, btip: false };
  try { const o = JSON.parse(localStorage.getItem(PK) || '{}'); Object.keys(U.prefs).forEach((k) => { if (typeof o[k] === typeof U.prefs[k]) U.prefs[k] = o[k]; }); if (![1, 2, 3].includes(U.prefs.speed)) U.prefs.speed = 1; } catch (e) { /* 既定のまま */ }
  U.pref = (k, v) => { U.prefs[k] = v; try { localStorage.setItem(PK, JSON.stringify(U.prefs)); } catch (e) { /* 覚えられないだけ */ } };

  /* 全画面。できない端末（iPhone の Safari など）と、マウスの端末では釦を出さない */
  U.full = () => { const d = document; try { const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => U.toast({ text: 'この端末では全画面にできません。', bad: 1 })); } catch (e) { U.toast({ text: 'この端末では全画面にできません。', bad: 1 }); } };
  U.canFull = !!(document.fullscreenEnabled && root.matchMedia && root.matchMedia('(pointer: coarse)').matches);

  U.sound = () => { const a = B.audio, row = (k, ja, en) => { const o = h('output', null, Math.round(a.set[k] * 100) + '%'); return h('label.row', null, h('span', null, U.bi(ja, en)), h('input', { type: 'range', min: '0', max: '100', value: String(Math.round(a.set[k] * 100)), oninput: (e) => { a.change(k, e.target.value / 100); o.textContent = e.target.value + '%'; }, onchange: () => { if (k === 'sfx') a.play('rifle', 0.8); } }), o); };
    U.modal({ title: '音量', en: 'Sound', cls: 'small', body: [row('bgm', '音楽', 'Music'), row('sfx', '効果音', 'Effects'), h('label.row.check', null, h('input', { type: 'checkbox', checked: a.set.muted, onchange: (e) => { a.change('muted', e.target.checked); } }), h('span', null, U.bi('音を消す', 'Mute all'))), h('p.hint', null, '銃と大砲の音は、種類ごとに違います。兵器購入の画面で聞き比べられます。')] }); };

  /* ---- 小銃の絵。筒先が右 ---- */
  const wood = (d) => `<path d="${d}" fill="url(#gw)" stroke="#2c1809" stroke-width=".8"/>`, GUN = {
    hinawa: { L: 208, butt: 'M8 30 C14 24 30 25 44 26 L62 25 L196 27 L196 32 L62 33 C48 34 40 36 30 41 L16 43 C8 42 6 36 8 30Z', part: '<path d="M60 24c-3-9 4-14 10-11l-2 3c-4-1-6 2-5 7Z" fill="#c69a4a" stroke="#4b330e" stroke-width=".7"/><path d="M69 14c8-6 14 2 9 6s-14 5-10 12 13 4 17 9" fill="none" stroke="#a7452a" stroke-width="2.2"/><circle cx="69" cy="14" r="2" fill="#ffb04a"/><rect x="58" y="22" width="16" height="3" fill="#c69a4a"/><circle cx="66" cy="38" r="3" fill="none" stroke="#c69a4a" stroke-width="1.6"/>', oct: 1 },
    gewehr: { L: 222, bands: [104, 142, 178], bay: 1, cap: 1, thick: 6.4 }, minie: { L: 222, bands: [104, 142, 178], bay: 1, cap: 1, sight: 1 }, enfield: { L: 218, bands: [98, 136, 174], bay: 1, cap: 1, sight: 1, brass: 1 },
    sharps: { L: 158, fore: 108, cap: 1, lever: 1, block: 1, sight: 1 }, snider: { L: 214, bands: [98, 136, 174], bay: 1, cap: 1, trap: 1, sight: 1, brass: 1 }, chassepot: { L: 220, bands: [112, 158], sword: 1, bolt: 1, sight: 1 }, spencer: { L: 166, fore: 116, cap: 1, lever: 1, tube: 1, sight: 1, frame: 1 } };
  U.gun = (id) => {
    const g = GUN[id] || GUN.gewehr, L = g.L, T = g.thick || 5, fore = g.fore || L - 12, D = '<defs><linearGradient id="gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6334"/><stop offset=".45" stop-color="#6d3f1d"/><stop offset="1" stop-color="#3a1f0c"/></linearGradient><linearGradient id="gm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd8df"/><stop offset=".4" stop-color="#76828d"/><stop offset="1" stop-color="#2b333b"/></linearGradient></defs>'; let s = '';
    if (g.oct) s = `<rect x="70" y="21" width="${L - 66}" height="7" fill="url(#gm)" stroke="#1c2228" stroke-width=".7"/><rect x="${L - 4}" y="19.6" width="8" height="9.8" rx="1" fill="#59636d"/><path d="M70 23.4h${L - 66}" stroke="#e8eef2" stroke-width=".7"/>` + wood(g.butt) + g.part;
    else {
      s = `<rect x="70" y="${24 - T / 2}" width="${L - 66}" height="${T}" fill="url(#gm)" stroke="#1c2228" stroke-width=".6"/>` + wood(`M6 33 L4 47 C4 50 8 51 11 50 L50 37 C58 35 62 37 70 35 L${fore} 31 L${fore + 5} 28 L${fore + 3} 25 L70 25 L54 24 C46 24 40 27 32 29Z`) + `<path d="M4 34 L3 49 L7 50.5 L8.5 33Z" fill="${g.brass ? '#c69a4a' : '#59636d'}"/>`;
      if (g.bay) s += `<path d="M${L} 26.6 L${L + 22} 25 L${L} 24.2Z" fill="#dfe6eb" stroke="#3b444c" stroke-width=".5"/><path d="M${L - 4} 28h4v-6" fill="none" stroke="#59636d" stroke-width="1.6"/>`; if (g.sword) s += `<path d="M${L - 8} 28 l8 3 q14 1 28 -6 l-2 5 q-14 6 -28 3z" fill="#dfe6eb" stroke="#3b444c" stroke-width=".5"/>`;
      (g.bands || []).forEach((x) => { s += `<rect x="${x}" y="20.6" width="4" height="12" rx="1" fill="${g.brass ? '#c69a4a' : '#5d6771'}"/>`; }); if (g.bands) s += `<path d="M96 33.4H${L - 8}" stroke="#aeb8c0" stroke-width="1"/>`; if (g.sight) s += '<path d="M92 21l3-4h4l2 4z" fill="#3a434b"/>'; if (g.frame) s += '<rect x="58" y="22" width="30" height="14" rx="3" fill="url(#gm)" stroke="#1c2228" stroke-width=".7"/>'; if (g.block) s += '<rect x="66" y="20" width="12" height="17" rx="2" fill="url(#gm)" stroke="#1c2228" stroke-width=".8"/>';
      if (g.cap) s += '<path d="M54 26h20l-3 8H57z" fill="#6b7680" stroke="#1f262c" stroke-width=".6"/><path d="M61 27c-5-2-7-8-3-12l3 1c-2 3 0 6 5 7l5-1v3z" fill="#8c98a2" stroke="#1f262c" stroke-width=".6"/>'; if (g.trap) s += '<path d="M72 17l16 1v5H72z" fill="#d7dfe5" stroke="#1f262c" stroke-width=".7"/><circle cx="74" cy="18" r="1.6" fill="#1f262c"/>'; if (g.bolt) s += '<rect x="60" y="20.4" width="28" height="5" rx="2" fill="#dbe3e8" stroke="#1f262c" stroke-width=".6"/><path d="M72 21l2-10" stroke="#aab4bc" stroke-width="2.4"/><circle cx="74.4" cy="10" r="3" fill="#cfd8df" stroke="#1f262c" stroke-width=".6"/>';
      s += g.lever ? '<path d="M56 37c-2 10 14 12 22 7l3-8" fill="none" stroke="#7d8892" stroke-width="2.3"/>' : `<path d="M56 36c0 9 14 9 16 0" fill="none" stroke="${g.brass ? '#c69a4a' : '#7d8892'}" stroke-width="2"/>`; s += '<path d="M64 36l-2 5" stroke="#1f262c" stroke-width="1.4"/>'; if (g.tube) s += '<path d="M9 42 L54 31" stroke="#e2c27a" stroke-width="2.6" stroke-dasharray="4 2.2"/>';
    }
    return `<svg viewBox="0 6 252 50" aria-hidden="true">${D.replace(/gw|gm/g, (m) => m + id)}${s.replace(/#g([wm])\)/g, (m, k) => `#g${k}${id})`)}</svg>`;
  };
  U.weaponArt = (x) => { if (x.k === 'weapon') return h('span.w-art', { svg: U.gun(x.w.id) }); const c = h('canvas.w-art', { width: 480, height: 200, 'aria-hidden': 'true' }), g = c.getContext('2d'); g.scale(4, 4); g.translate(56, 46); g.lineCap = g.lineJoin = 'round'; B.drawCannon(g, x.w.id, false); return c; };
})(window);
