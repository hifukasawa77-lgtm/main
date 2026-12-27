/* 源平争乱記 — 歴史絵巻（30秒の動画15本）の再生と一覧。assets/genpei/video/<id>.mp4、静止画は同名の .webp
 * 終わる・飛ばす・読めない、のどれでも必ず先へ進む。語りの表記（NARRATOR）は VOICEVOX の利用条件なので消さない */
(function (root) {
  'use strict';
  const DIR = 'assets/genpei/video/', V = '?v=1', NARRATOR = '語り / NARRATION　VOICEVOX:青山龍星', errors = [];
  const LIST = [
    ['ishibashiyama', 1180, 8, '石橋山の戦い', 'Battle of Ishibashiyama', '源頼朝、伊豆に挙兵。わずか三百騎で大庭の三千に敗れ、箱根の山へ逃れる。'],
    ['fujikawa', 1180, 10, '富士川の戦い', 'Battle of Fujigawa', '水鳥の一斉に飛び立つ羽音を夜襲と思い込み、平氏の大軍は戦わずに退く。'],
    ['nanto-shoutou', 1180, 12, '南都焼討', 'The Burning of Nara', '平重衡の軍が奈良へ攻め入り、火は東大寺・興福寺の伽藍を焼く。'],
    ['kiyomori-death', 1181, 2, '清盛、逝く', 'The Death of Kiyomori', '平家を頂点へ導いた平清盛が、激しい熱病の末に世を去る。'],
    ['yowa-famine', 1181, 6, '養和の飢饉', 'The Yowa Famine', '日照りと凶作が続き、都の路傍に飢えた人々があふれる。'],
    ['kurikara', 1183, 5, '倶利伽羅峠の戦い', 'Battle of Kurikara', '木曽義仲の夜襲。追い詰められた平氏の軍勢は、峠の深い谷へ落ちていく。'],
    ['miyako-ochi', 1183, 7, '平家都落ち', 'The Taira Flee the Capital', '六波羅に火を放ち、平家は幼い安徳天皇と神器を奉じて西国へ落ちる。'],
    ['juei-senji', 1183, 10, '寿永二年十月宣旨', 'The Juei Decree', '朝廷が頼朝の東国の支配を認める。戦わずして得た、大きな名分だった。'],
    ['ujigawa-awazu', 1184, 1, '宇治川と粟津', 'Uji River and Awazu', '宇治川の先陣争い。敗れた義仲は、粟津の松原で最期を迎える。'],
    ['ichinotani', 1184, 2, '一ノ谷の戦い', 'Battle of Ichi-no-Tani', '義経、鵯越の急坂を駆け下り、平家の陣を背後から突く。'],
    ['yashima-yoichi', 1185, 2, '屋島の戦い', 'Battle of Yashima', '波に揺れる舟の扇を、那須与一の一矢が射抜く。'],
    ['dannoura', 1185, 3, '壇ノ浦の戦い', 'Battle of Dan-no-ura', '潮が変わり、平家は滅ぶ。幼い帝と宝剣は、海の底へ。'],
    ['shugo-jito', 1185, 11, '守護・地頭', 'Governors and Stewards', '諸国に守護と地頭が置かれ、武士が土地を治める世が始まる。'],
    ['koromogawa', 1189, 4, '衣川の館', 'The Fall of Yoshitsune', '兄に追われた義経は、奥州平泉の衣川で最期を迎える。'],
    ['oshu-war', 1189, 9, '奥州合戦', 'The Oshu Campaign', '頼朝の大軍が奥州を平らげ、藤原四代の栄華が終わる。'],
  ].map(([id, y, m, jp, en, body]) => ({ id, y, m, jp, en, body }));
  const by = Object.fromEntries(LIST.map((e) => [e.id, e])), READY = new Set(LIST.map((e) => e.id));
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const poster = (id) => DIR + id + '.webp' + V; let box = null, vid = null, done = null, hook = {};
  const mute = () => !(hook.sound ? hook.sound() : true), calm = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish = (how) => { if (!box) return; const f = done, b = box; box = done = null; if (vid) { vid.onended = vid.onerror = vid.ontimeupdate = null; vid.pause(); vid.removeAttribute('src'); vid.load(); vid = null; } if (b.open) b.close(); b.remove(); if (hook.duck) hook.duck(false); f(how); };
  const start = (v, bad) => { const p = v.play(); if (p) p.catch((e) => { if (e.name === 'AbortError') return; if (!v.muted && e.name === 'NotAllowedError') { v.muted = true; v.play().catch(bad); } else bad(); }); };
  const shell = (c, label) => { const d = el('dialog', 'gmv ' + c); d.setAttribute('aria-label', label); d.addEventListener('keydown', (x) => x.stopPropagation()); d.addEventListener('keyup', (x) => x.stopPropagation()); return d; };
  const play = (id) => new Promise((ok) => {
    const e = by[id]; if (!e) return ok('none'); finish('replace'); done = ok; box = shell('gmv-play', `歴史絵巻：${e.jp} / ${e.en}`); box.dataset.movie = id;
    const st = el('div', 'gmv-stage'), row = el('div', 'gmv-row'), sk = el('button', 'gmv-skip', '飛ばす / Skip ▶▶'), bar = el('div', 'gmv-bar'); sk.type = 'button'; st.style.backgroundImage = `url(${poster(id)})`; st.append(bar); row.append(el('small', 'gmv-credit', NARRATOR), sk); box.append(st, row); document.body.append(box);
    const still = () => { if (vid) { errors.push(id); vid.remove(); vid = null; } if (st.querySelector('.gmv-text')) return; const t = el('div', 'gmv-text'); t.append(el('h2', '', `${e.jp} / ${e.en}`), el('p', '', `${e.y}年${e.m}月　${e.body}`)); st.append(t); sk.textContent = '進む / Continue'; };
    const ask = () => { if (st.querySelector('.gmv-go')) return; const p = el('button', 'gmv-go', '▶'); p.type = 'button'; p.setAttribute('aria-label', '再生 / Play'); p.onclick = () => { p.remove(); if (vid) start(vid, still); else go(); }; st.append(p); };
    const go = () => { if (hook.duck) hook.duck(true); const v = vid = el('video'); v.playsInline = true; v.preload = 'auto'; v.poster = poster(id); v.src = DIR + id + '.mp4' + V; v.muted = mute(); v.setAttribute('aria-label', e.body); v.onended = () => finish('end'); v.onerror = still; v.ontimeupdate = () => { bar.style.width = (v.currentTime / (v.duration || 30) * 100) + '%'; }; st.prepend(v); start(v, ask); };
    sk.onclick = () => finish('skip'); box.addEventListener('cancel', (x) => { x.preventDefault(); finish('skip'); }); box.showModal(); sk.focus({ preventScroll: true });
    if (!READY.has(id)) still(); else if (calm()) ask(); else go(); // 動きを減らす設定の人には、自分で押したときだけ流す
  });
  /* 絵巻の一覧。題字から開く */
  const gallery = () => { const d = shell('gmv-list', '歴史絵巻 / Picture Scrolls'), h = el('header'), x = el('button', 'gmv-skip', '閉じる / Close'), g = el('div', 'gmv-grid'); x.type = 'button'; x.onclick = () => d.close(); d.addEventListener('close', () => d.remove()); h.append(el('h2', '', '歴史絵巻 / Picture Scrolls'), x);
    for (const e of LIST) { const b = el('button', 'gmv-card'), i = el('img'); b.type = 'button'; b.dataset.movie = e.id; i.src = poster(e.id); i.alt = ''; i.loading = 'lazy'; i.width = 1280; i.height = 720; b.append(i, el('strong', '', e.jp), el('span', '', `${e.y}年${e.m}月　${e.en}`)); b.onclick = () => play(e.id).then(() => { if (d.open) b.focus({ preventScroll: true }); }); g.append(b); }
    d.append(h, g, el('p', 'gmv-credit', NARRATOR)); document.body.append(d); d.showModal(); return d; };
  root.GENPEI_MOVIES = { LIST, by, READY, NARRATOR, DIR, V, errors, play, gallery, poster, setup: (h) => { hook = h; }, isOpen: () => !!box, open: () => !!document.querySelector('dialog.gmv[open]'), video: () => vid, skip: () => finish('skip') };
})(window);
