/* 幕末風雲記 — 音楽と効果音（assets/bakumatsu/audio/）。
 * 効果音は1本に並べた sfx.m4a を切り出して鳴らす。先頭の目印の音を探し、端末ごとの復号の遅れを補正する。
 * 曲は [末尾0.1秒][本体L秒][頭0.3秒] で入っており、0.1〜0.1+L を回すと継ぎ目なくつながる。
 * 音が出せない端末でもゲームは止めない（理由は errors に残す） */
(function (root) {
  'use strict';
  const B = root.BAKU = root.BAKU || {}, DIR = 'assets/bakumatsu/audio/', V = '?v=1', KEY = 'bakumatsu-fuunki-audio';
  const errors = [], bufs = {}, asked = {}, last = {}, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const set = (() => { const d = { bgm: 0.55, sfx: 0.85, muted: false }; try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); ['bgm', 'sfx'].forEach((k) => { if (typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 1) d[k] = o[k]; }); d.muted = o.muted === true; } catch (e) { /* 保存が使えない端末は既定のまま */ } return d; })();
  /* できている音だけを並べる（sfx = 効果音の束、あとは曲の名）。ここに無いものは取りに行かない（404を出さない） */
  const READY = new Set(['sfx', 'theme', 'map', 'battle']);
  let ac = null, master, busB, busS, tap, meta = null, metaP = null, sfxBuf = null, sfxP = null, off = 0, cur = null, want = null, prev = null, duck = 1, unlocked = false, played = 0;
  const fail = (w, e) => { if (errors.length < 30) errors.push(w + ': ' + ((e && e.message) || e)); };
  const ctx = () => {
    if (ac) return ac;
    try { ac = new (root.AudioContext || root.webkitAudioContext)(); master = ac.createGain(); busB = ac.createGain(); busS = ac.createGain(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 5; lim.ratio.value = 9; lim.attack.value = 0.003; lim.release.value = 0.18; busB.connect(master); busS.connect(master); master.connect(lim); lim.connect(ac.destination); tap = ac.createAnalyser(); lim.connect(tap); apply(0); } catch (e) { fail('AudioContext', e); ac = null; }
    return ac;
  };
  const apply = (t) => { if (!ac) return; const n = ac.currentTime, k = t || 0.001; master.gain.setTargetAtTime(set.muted ? 0 : 1, n, k); busB.gain.setTargetAtTime(set.bgm * duck, n, k); busS.gain.setTargetAtTime(set.sfx, n, k); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* 覚えられないだけ */ } };
  const getMeta = () => metaP || (metaP = fetch(DIR + 'audio.json' + V).then((r) => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }).then((j) => { meta = j; return j; }).catch((e) => { metaP = null; fail('audio.json', e); throw e; }));
  const fetchBuf = async (n) => { const r = await fetch(DIR + n + '.m4a' + V); if (!r.ok) throw Error('HTTP ' + r.status); return ac.decodeAudioData(await r.arrayBuffer()); };
  const loadSfx = () => sfxP || (sfxP = Promise.all([getMeta(), fetchBuf('sfx')]).then(([m, b]) => { const d = b.getChannelData(0), n = Math.min(d.length, (b.sampleRate * 0.24) | 0); let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); let i = 0; while (i < n && Math.abs(d[i]) < pk * 0.5) i++; const o = i / b.sampleRate - m.marker; off = pk > 0.02 && Math.abs(o) < 0.1 ? o : 0; sfxBuf = b; }).catch((e) => { sfxP = null; fail('sfx', e); }));
  /* 復号ずみの曲は大きいので、いまの曲と直前の曲だけ手元に残す */
  const bgmBuf = (n) => bufs[n] || (bufs[n] = fetchBuf(n).catch((e) => { delete bufs[n]; throw e; }));
  const stop = (fade) => { if (!cur) return; const c = cur, n = ac.currentTime; cur = null; prev = c.name; c.g.gain.cancelScheduledValues(n); c.g.gain.setTargetAtTime(0, n, fade / 3); try { c.src.stop(n + fade * 1.6); } catch (e) { /* 止まっている */ } };
  const bgm = async (name, fade = 1.5) => {
    if (name && !READY.has(name)) name = null; want = name || null; if (!unlocked || !ctx() || (cur && cur.name === name)) return; if (!name) return stop(fade);
    try {
      const m = await getMeta(); if (!m.bgm[name]) return; const b = await bgmBuf(name); if (want !== name || (cur && cur.name === name)) return;
      stop(fade); const src = ac.createBufferSource(), g = ac.createGain(), n = ac.currentTime + 0.05; src.buffer = b; src.loop = true; src.loopStart = 0.1; src.loopEnd = 0.1 + m.bgm[name]; src.connect(g); g.connect(busB); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(1, n + Math.min(0.9, fade)); src.start(n, 0.1); cur = { name, src, g };
      Object.keys(bufs).forEach((k) => { if (![want, prev, name].includes(k)) delete bufs[k]; });
    } catch (e) { fail('bgm ' + name, e); }
  };
  /* 同じ音に似た録りが複数あるときは順に使う（_1 _2 …）。機械的な連打に聞こえなくするため */
  const turn = {};
  const pickName = (n) => { if (meta.s[n]) return n; const l = meta.alt && meta.alt[n]; if (!l) return null; turn[n] = ((turn[n] || 0) + 1) % l.length; return l[turn[n]]; };
  const play = (name, vol = 1, pan = 0, at = 0) => {
    asked[name] = (asked[name] || 0) + 1; if (!READY.has('sfx') || set.muted || !unlocked || !ctx()) return false; if (!sfxBuf) { loadSfx(); return false; }
    const id = pickName(name); if (!id) { fail('音がない', name); return false; } const s = meta.s[id], n = ac.currentTime; if (!at && last[name] && n - last[name] < 0.05) return false; last[name] = n;
    const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = sfxBuf; src.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = clamp(vol, 0, 1.6); src.connect(g); let o = g; if (pan && ac.createStereoPanner) { o = ac.createStereoPanner(); o.pan.value = clamp(pan, -0.85, 0.85); g.connect(o); } o.connect(busS); src.start(n + at, Math.max(0, s[0] + off), s[1]); played++; return true;
  };
  /* 雨・風・虫の声など、場面のあいだ鳴り続ける音 */
  let amb = null; const ambient = async (name, vol = 0.5) => { if (amb && amb.name === name) return; if (amb) { const a = amb; amb = null; a.g.gain.setTargetAtTime(0, ac.currentTime, 0.4); try { a.src.stop(ac.currentTime + 2); } catch (e) { /* 止まっている */ } } if (!name || !READY.has('sfx') || !unlocked || !ctx()) return; await loadSfx(); if (!sfxBuf || !meta.s[name]) return; const s = meta.s[name], src = ac.createBufferSource(), g = ac.createGain(); src.buffer = sfxBuf; src.loop = true; src.loopStart = s[0] + off + 0.05; src.loopEnd = s[0] + off + s[1] - 0.05; g.gain.value = 0; g.gain.setTargetAtTime(vol, ac.currentTime, 0.6); src.connect(g); g.connect(busS); src.start(0, src.loopStart); amb = { name, src, g }; };
  const unlock = () => { if (unlocked) { if (ac && ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {}); return; } unlocked = true; if (!ctx()) return; ac.resume().catch((e) => fail('resume', e)); if (READY.has('sfx')) loadSfx(); if (want) bgm(want); };
  ['pointerdown', 'keydown', 'touchend'].forEach((t) => root.addEventListener(t, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
  B.audio = { READY, play, bgm, ambient, unlock, errors, asked, set, duck(v) { duck = v; apply(0.25); }, change(k, v) { if (k === 'muted') set.muted = !!v; else if (k === 'bgm' || k === 'sfx') set[k] = clamp(+v || 0, 0, 1); save(); apply(0.05); }, debug: () => ({ state: ac && ac.state, cur: cur && cur.name, want, ready: !!sfxBuf, off, played, errors: errors.slice() }),
    level() { if (!tap) return 0; const a = new Float32Array(tap.fftSize); tap.getFloatTimeDomainData(a); let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); } };
  root.BakumatsuAudio = B.audio; /* 志士編も同じ音を使う */
})(window);
