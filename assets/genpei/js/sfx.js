/* 源平争乱記 — 効果音と名乗りの声。音は1本の m4a に並べてあり、名前で切り出して鳴らす（assets/genpei/audio/sfx.json）
 * 読めなくても遊べる（play が false を返すので、呼ぶ側が昔ながらの合成音へ戻す） */
(function (root) {
  'use strict';
  const DIR = 'assets/genpei/audio/', V = '?v=1', KEY = 'genpeiSe', get = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (_) { return true; } };
  let ac = null, out = null, buf = null, tab = null, busy = null, talk = null; const voices = {}, loops = {};
  const S = {
    enabled: get(), state: 'idle', played: [], error: '',
    /* getAC: 曲と同じ AudioContext を使い回す（端末によっては同時に作れる数に限りがある） */
    init(getAC) { S._ac = getAC; },
    ctx() { if (!ac) { ac = S._ac(); out = ac.createGain(); out.gain.value = S.enabled ? 0.95 : 0; const c = ac.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 5; out.connect(c).connect(ac.destination); S.out = out; } if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; },
    load() {
      return busy || (busy = (async () => { try { S.state = 'loading'; const [j, a] = await Promise.all([fetch(DIR + 'sfx.json' + V), fetch(DIR + 'sfx.m4a' + V)]); if (!j.ok || !a.ok) throw new Error('HTTP ' + j.status + '/' + a.status); tab = await j.json(); buf = await S.ctx().decodeAudioData(await a.arrayBuffer());
        S.shift = 0; /* 圧縮で頭に足される無音は端末ごとに違う。先頭の目印（短い音）の位置で測る */ const d = buf.getChannelData(0), lim = Math.min(d.length, buf.sampleRate * 0.4); for (let i = 0; i < lim; i++) if (Math.abs(d[i]) > 0.12) { S.shift = i / buf.sampleRate - tab.marker; break; } if (Math.abs(S.shift) > 0.12) S.shift = 0; S.state = 'ready'; return true; } catch (e) { S.state = 'failed'; S.error = String(e && e.message || e); return false; } })());
    },
    names() { return tab ? Object.keys(tab.s) : []; },
    play(name, o) {
      if (S.state === 'idle') S.load(); if (S.enabled) S.played.push(name); if (S.played.length > 200) S.played.shift(); if (S.state !== 'ready' || !tab.s[name]) return false; if (!S.enabled) return true;
      o = o || {}; const c = S.ctx(), [at, dur] = tab.s[name], n = c.createBufferSource(), g = c.createGain(), t = c.currentTime + (o.wait || 0); n.buffer = buf; n.playbackRate.value = o.rate || 0.97 + Math.random() * 0.06; g.gain.value = o.vol == null ? 0.8 : o.vol; let e = n.connect(g); if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, o.pan)); e = e.connect(p); } e.connect(out); n.start(t, at + S.shift, dur); return true;
    },
    /* 名乗り。前の声は止める。戻り値は声の長さ（秒）。無ければ 0 */
    async voice(id) { S.hush(); const N = root.GENPEI_NANORI; if (!N || !N.lines[id] || N.silent.has(id)) return 0; const my = S._turn = {}; try { const c = S.ctx(); voices[id] = voices[id] || fetch(DIR + 'nanori/' + id + '.m4a' + V).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((a) => c.decodeAudioData(a)); const b = await voices[id]; if (S._turn !== my) return 0; S.played.push('voice:' + id); if (S.enabled) { const n = talk = c.createBufferSource(), g = c.createGain(); g.gain.value = 1; n.buffer = b; n.connect(g).connect(out); n.start(); } return b.duration; } catch (e) { delete voices[id]; S.error = 'voice ' + id + ' ' + (e && e.message); return 0; } },
    hush() { S._turn = null; if (talk) { try { talk.stop(); } catch (_) { /* もう止まっている */ } talk = null; } },
    setEnabled(on) { S.enabled = on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (_) { /* 保存できない端末 */ } if (out) out.gain.setTargetAtTime(on ? 0.95 : 0, ac.currentTime, 0.04); if (!on) S.hush(); },
    toggle() { S.setEnabled(!S.enabled); if (S.enabled) S.play('ui_ok'); return S.enabled; },
  };
  root.GENPEI_SFX = S;
})(window);
