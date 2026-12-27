/* 幕末風雲記 — 歴史絵巻（30秒の動画29本）の再生と一覧。
 * assets/bakumatsu/video/<id>.mp4、静止画は同名の .webp。再生できない端末では静止画と説明文に切り替わり、必ず先へ進める */
(function (root) {
  'use strict';
  const B = root.BAKU, DIR = 'assets/bakumatsu/video/', V = '?v=2', NARRATOR = '語り / NARRATION　VOICEVOX:青山龍星', errors = [];
  /* 語りを収録して多重化した動画だけ NARRATED に足す（利用条件の表記は、語りが入っているものにだけ出す） */
  const NARRATED = new Set(['kurofune', 'washin', 'ansei', 'sakurada', 'namamugi', 'satuei', 'seihen', 'ikedaya', 'kinmon', 'first-choshu', 'shimonoseki', 'kozanji', 'ooda', 'satcho', 'second-choshu', 'taisei', 'toba', 'katsunuma', 'edojo', 'utsunomiya', 'funabashi', 'shirakawa', 'ueno', 'hatcho', 'nihonmatsu', 'akita', 'bonari', 'aizu-war', 'hakodate']);
  /* できている動画だけを並べる。ここに無い事件は取りに行かず（404を出さない）、合戦場の絵で代える */
  const READY = new Set(['kurofune', 'washin', 'ansei', 'sakurada', 'namamugi', 'satuei', 'seihen', 'ikedaya', 'kinmon', 'first-choshu', 'shimonoseki', 'kozanji', 'ooda', 'satcho', 'second-choshu', 'taisei', 'toba', 'katsunuma', 'edojo', 'utsunomiya', 'funabashi', 'shirakawa', 'ueno', 'hatcho', 'nihonmatsu', 'akita', 'bonari', 'aizu-war', 'hakodate']), ready = (id) => READY.has(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const poster = (id) => (ready(id) ? DIR + id + '.webp' + V : B.desk ? B.desk.eventArt(B.eventById[id]) : ''); let box = null, vid = null, done = null;
  const vol = () => { const s = B.audio.set; return s.muted ? 0 : Math.min(1, 0.25 + s.bgm * 1.1); };
  const finish = (how) => { if (!box) return; const f = done, b = box; box = null; done = null; if (vid) { vid.onended = vid.onerror = vid.ontimeupdate = null; vid.pause(); vid.removeAttribute('src'); vid.load(); vid = null; } if (b.open) b.close(); b.remove(); B.audio.duck(1); if (f) f(how); };
  const start = (v, blocked) => { const p = v.play(); if (p) p.catch((e) => { if (e.name === 'AbortError') return; if (!v.muted && e.name === 'NotAllowedError') { v.muted = true; v.play().catch(blocked); } else blocked(); }); };
  /* 終わる・飛ばす・読めない、のどれでも必ず約束が果たされる */
  const play = (id) => new Promise((ok) => {
    const e = B.eventById[id]; if (!e) return ok('none'); finish('replace'); done = ok; box = el('dialog', 'mv'); box.setAttribute('aria-label', `歴史絵巻：${e.title} / ${e.en}`); box.dataset.movie = id;
    const st = el('div', 'mv-stage'), sk = el('button', 'mv-skip', '飛ばす / Skip ▶▶'), bar = el('div', 'mv-bar'); sk.type = 'button'; st.style.backgroundImage = `url(${poster(id)})`; st.append(bar); if (NARRATED.has(id)) st.append(el('small', 'mv-credit', NARRATOR)); box.append(st, sk); document.body.append(box);
    const still = () => { if (vid) { vid.remove(); vid = null; } if (st.querySelector('.mv-text')) return; const t = el('div', 'mv-text'); t.append(el('h2', '', `${e.title} / ${e.en}`), el('p', '', `${e.y}年${e.m}月　${e.body}`)); st.append(t); sk.textContent = '進む / Continue'; B.audio.duck(1); };
    const ask = () => { if (st.querySelector('.mv-play')) return; const p = el('button', 'mv-play', '▶'); p.type = 'button'; p.setAttribute('aria-label', '再生 / Play'); p.onclick = () => { p.remove(); if (vid) start(vid, still); else go(); }; st.append(p); p.focus({ preventScroll: true }); };
    const go = () => { B.audio.duck(0); const v = vid = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.poster = poster(id); v.src = DIR + id + '.mp4' + V; v.volume = vol(); v.muted = B.audio.set.muted; v.setAttribute('aria-label', `${e.title} / ${e.en}`); v.onended = () => finish('end'); v.onerror = () => { errors.push(id); still(); }; v.ontimeupdate = () => { if (v.duration) bar.style.width = v.currentTime / v.duration * 100 + '%'; }; v.onclick = () => (v.paused ? start(v, ask) : v.pause()); st.insertBefore(v, bar); start(v, ask); };
    sk.onclick = () => finish('skip'); box.addEventListener('cancel', (x) => { x.preventDefault(); finish('skip'); }); box.addEventListener('keydown', (x) => x.stopPropagation()); box.showModal(); sk.focus({ preventScroll: true });
    if (!ready(id)) still(); else if (B.REDUCED && B.REDUCED.matches) ask(); else go(); /* 動きを減らす設定の人には、自分で押したときだけ流す */
  });
  const gallery = (seen) => { const g = el('div', 'mv-grid'); B.EVENTS.forEach((e) => { const b = el('button', 'mv-card'), i = el('img'), s = el('span'); b.type = 'button'; b.dataset.movie = e.id; i.src = poster(e.id); i.alt = ''; i.loading = 'lazy'; i.width = 480; i.height = 270; s.append(el('small', '', `${e.y}年${e.m}月`), el('b', '', e.title), el('small', '', e.en)); if (seen && seen[e.id] && seen[e.id] !== 'past') s.append(el('em', '', seen[e.id] === 'alt' ? '起こらなかった' : '決断ずみ')); b.append(i, s); b.onclick = () => play(e.id); g.append(b); }); if (NARRATED.size) g.append(el('small', 'mv-note', NARRATOR)); return g; };
  const cr = document.querySelector('#step-title .credit'); if (cr) cr.hidden = !NARRATED.size;
  B.movies = { READY, NARRATED, ready, play, gallery, poster, errors, NARRATOR, DIR, V, isOpen: () => !!box, skip: () => finish('skip'), video: () => vid };
})(window);
