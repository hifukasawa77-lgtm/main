/* 太平風雲記 — 効果音。音声ファイルは使わず、Web Audio でその場で合成する（外部通信・素材の権利問題なし）。
 * Web Audio は接続や時刻を間違えると例外も出さずに無音になるので、TaiheiSfx.render(name) で
 * 画面なしに波形を書き出せるようにしてある（verify-taihei-boot.mjs が全部の音の大きさを確かめる）。 */
'use strict';

const TaiheiSfx = (() => {
  const KEY = 'taihei-sfx';
  let ac = null, master = null, enabled = true, volume = 0.6; const last = {};
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { enabled = s.on !== false; if (Number.isFinite(s.v)) volume = Math.max(0, Math.min(1, s.v)); } } catch (e) { /* 使えない端末では既定のまま */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: enabled, v: volume })); } catch (e) { /* 保存できなくても音は鳴る */ } };

  /* 音の部品。k = { ac, out, t }（t は鳴り始めの時刻） */
  let noiseBuf = null;
  function noise(c) { if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); let s = 1234567; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } } return noiseBuf; }
  function env(k, at, a, peak, d) { const g = k.ac.createGain(), t = k.t + at; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(k.out); return g; }
  function hiss(k, at, dur, peak, type, f0, f1, q, a) { const s = k.ac.createBufferSource(), f = k.ac.createBiquadFilter(), t = k.t + at; s.buffer = noise(k.ac); s.loop = true; f.type = type; f.Q.value = q || 0.8; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1 || f0, t + dur); s.connect(f).connect(env(k, at, a || 0.006, peak, dur)); s.start(t, (at * 0.37 + f0 / 9000) % 1.5); s.stop(t + dur + (a || 0.006) + 0.05); }
  function tone(k, at, dur, peak, type, f0, f1, a) { const o = k.ac.createOscillator(), t = k.t + at; o.type = type; const v = k.v || 1; o.frequency.setValueAtTime(f0 * v, t); o.frequency.exponentialRampToValueAtTime((f1 || f0) * v, t + dur); o.connect(env(k, at, a || 0.004, peak, dur)); o.start(t); o.stop(t + dur + (a || 0.004) + 0.05); }
  const drum = (k, at, p, f) => { tone(k, at, 0.5, p, 'sine', (f || 92) * 1.7, f || 92); tone(k, at, 0.22, p * 0.4, 'triangle', (f || 92) * 2.6, (f || 92) * 1.6); hiss(k, at, 0.07, p * 0.5, 'lowpass', 900, 300); };
  const clang = (k, at, p, f) => { for (const [m, g] of [[1, 1], [2.76, 0.6], [5.4, 0.4], [8.9, 0.22]]) tone(k, at, 0.32 / Math.sqrt(m), p * g, 'sine', f * m); hiss(k, at, 0.05, p * 0.8, 'highpass', 4200); };
  const thud = (k, at, p) => { tone(k, at, 0.24, p, 'sine', 128, 46); hiss(k, at, 0.13, p * 0.7, 'lowpass', 620, 160); };
  /* 鬨の声: のこぎり波を人の声の共鳴（フォルマント）に通し、少しずつずらして大勢に聞かせる */
  function voices(k, at, dur, peak, base, n, rise) {
    for (let i = 0; i < n; i++) {
      const o = k.ac.createOscillator(), t = k.t + at + (i * 0.029) % 0.11, f = base * (0.82 + ((i * 7) % 9) * 0.055), mix = env(k, at + (i * 0.029) % 0.11, 0.09, peak / Math.sqrt(n), dur); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.9, t); o.frequency.linearRampToValueAtTime(f * (rise || 1.22), t + dur * 0.4); o.frequency.linearRampToValueAtTime(f * 0.92, t + dur);
      for (const [ff, g] of [[560 + i * 14, 1], [980 + i * 22, 0.7], [2450, 0.2]]) { const b = k.ac.createBiquadFilter(), gg = k.ac.createGain(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = 6; gg.gain.value = g * 2.4; o.connect(b).connect(gg).connect(mix); } o.start(t); o.stop(t + dur + 0.25);
    }
    hiss(k, at, dur, peak * 0.22, 'bandpass', 900, 1300, 1.2, 0.1);
  }
  /* 言葉になった掛け声。母音の共鳴を時間とともに移す（え→い、お→う）。n 人ぶんを少しずつずらす */
  const VOWEL = { e: [480, 1950, 2600], i: [300, 2300, 3000], o: [460, 820, 2500], u: [340, 1150, 2350] };
  function shout(k, at, dur, peak, base, n, a, b, turn) {
    for (let i = 0; i < n; i++) {
      const o = k.ac.createOscillator(), wob = k.ac.createOscillator(), wg = k.ac.createGain(), late = n > 1 ? ((i * 0.037) % 0.13) : 0, t = k.t + at + late, f = base * (n > 1 ? 0.78 + ((i * 7) % 11) * 0.05 : 1), mix = k.ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.88, t); o.frequency.linearRampToValueAtTime(f * 1.12, t + dur * 0.25); o.frequency.linearRampToValueAtTime(f * 0.94, t + dur); wob.frequency.value = 5.2 + (i % 4) * 0.5; wg.gain.value = f * 0.012; wob.connect(wg).connect(o.frequency);
      mix.gain.setValueAtTime(0.0001, t); mix.gain.exponentialRampToValueAtTime(peak / Math.sqrt(n), t + 0.05); mix.gain.setValueAtTime(peak / Math.sqrt(n), t + dur * 0.62); mix.gain.exponentialRampToValueAtTime(0.0001, t + dur); mix.connect(k.out);
      VOWEL[a].forEach((ff, j) => { const q = k.ac.createBiquadFilter(), gg = k.ac.createGain(), sh = 0.95 + (i % 5) * 0.03; q.type = 'bandpass'; q.Q.value = [7, 11, 12][j]; q.frequency.setValueAtTime(ff * sh, t); q.frequency.setValueAtTime(ff * sh, t + dur * (turn || 0.45)); q.frequency.linearRampToValueAtTime(VOWEL[b][j] * sh, t + dur * Math.min(0.95, (turn || 0.45) + 0.3)); gg.gain.value = [3, 2, 0.8][j]; o.connect(q).connect(gg).connect(mix); }); o.start(t); wob.start(t); o.stop(t + dur + 0.1); wob.stop(t + dur + 0.1);
    }
    hiss(k, at, dur * 0.8, peak * (n > 1 ? 0.16 : 0.05), 'bandpass', 1100, 900, 1.2, 0.05);
  }
  /* 「えい、えい」は大将ひとり、「おう」は全軍 */
  const eiou = (k, at, g) => { shout(k, at, 0.42, 0.75 * g, 172, 2, 'e', 'i'); shout(k, at + 0.52, 0.42, 0.8 * g, 180, 2, 'e', 'i'); drum(k, at + 1.04, 0.5 * g, 76); shout(k, at + 1.04, 0.85, 1.15 * g, 168, 18, 'o', 'u', 0.6); };
  const hoof = (k, at, p) => { hiss(k, at, 0.05, p, 'bandpass', 520, 300, 2.2); tone(k, at, 0.08, p * 0.8, 'sine', 165, 78); };
  const seq = (k, at, notes, step, peak, dur) => notes.forEach((f, i) => { if (f) { tone(k, at + i * step, dur || 0.5, peak, 'triangle', f); tone(k, at + i * step, (dur || 0.5) * 0.7, peak * 0.35, 'sine', f * 2); } });

  const SOUNDS = {
    /* 画面の操作 */
    tap: { len: 0.2, f: (k) => { tone(k, 0, 0.05, 0.22, 'triangle', 980, 720); hiss(k, 0, 0.025, 0.12, 'bandpass', 2600); } },
    open: { len: 0.4, f: (k) => { hiss(k, 0, 0.22, 0.2, 'bandpass', 1400, 4200, 0.7, 0.04); } },
    deny: { len: 0.4, f: (k) => { tone(k, 0, 0.1, 0.24, 'triangle', 220, 190); tone(k, 0.12, 0.14, 0.24, 'triangle', 175, 150); } },
    coin: { len: 0.6, f: (k) => { for (const [a, f] of [[0, 2300], [0.07, 2750], [0.13, 2480]]) { tone(k, a, 0.16, 0.16, 'sine', f); tone(k, a, 0.1, 0.09, 'sine', f * 2.63); } } },
    build: { len: 1, f: (k) => { for (const a of [0, 0.24, 0.48]) { hiss(k, a, 0.06, 0.5, 'bandpass', 1300, 800, 3); tone(k, a, 0.09, 0.4, 'triangle', 430, 300); } } },
    recruit: { len: 1.3, f: (k) => { drum(k, 0, 0.5); drum(k, 0.2, 0.32, 116); voices(k, 0.34, 0.4, 0.42, 150, 7); } },
    train: { len: 1, f: (k) => { for (const a of [0, 0.22, 0.5]) { hiss(k, a, 0.05, 0.34, 'bandpass', 1900, 1200, 4); tone(k, a, 0.07, 0.36, 'triangle', 720, 560); } voices(k, 0.5, 0.2, 0.34, 170, 4); } },
    harvest: { len: 0.9, f: (k) => { for (let i = 0; i < 4; i++) hiss(k, i * 0.16, 0.13, 0.22, 'highpass', 2600, 4800, 0.7, 0.03); } },
    march: { len: 1.7, f: (k) => { for (let i = 0; i < 8; i++) { thud(k, i * 0.19, 0.22); hiss(k, i * 0.19 + 0.05, 0.06, 0.12, 'highpass', 3800); } } },
    court: { len: 2.4, f: (k) => { seq(k, 0, [440, 587, 659, 880], 0.23, 0.16, 0.9); hiss(k, 0, 1.2, 0.04, 'bandpass', 2400, 3000, 2, 0.3); } },
    pact: { len: 1.4, f: (k) => { seq(k, 0, [392, 523, 659], 0.16, 0.2, 0.6); } },
    shinobi: { len: 0.9, f: (k) => { hiss(k, 0, 0.2, 0.28, 'bandpass', 700, 3200, 1.4, 0.06); clang(k, 0.26, 0.16, 1250); hiss(k, 0.36, 0.3, 0.12, 'bandpass', 2600, 700, 1, 0.05); } },
    month: { len: 2.6, f: (k) => { for (const [f, g, d] of [[196, 0.34, 2.1], [313, 0.2, 1.6], [522, 0.12, 1.1], [858, 0.06, 0.7]]) tone(k, 0, d, g, 'sine', f, f * 0.995, 0.008); hiss(k, 0, 0.06, 0.16, 'lowpass', 800); } },
    alarm: { len: 1.6, f: (k) => { for (let i = 0; i < 6; i++) clang(k, i * 0.2, 0.22, 690); } },
    revolt: { len: 1.9, f: (k) => { voices(k, 0, 1.1, 0.5, 128, 10, 1.1); for (const a of [0.15, 0.55, 0.95]) thud(k, a, 0.4); } },
    history: { len: 3, f: (k) => { drum(k, 0, 0.6, 70); seq(k, 0.3, [220, 262, 330, 294], 0.32, 0.17, 1.1); } },
    /* 合戦 */
    horagai: { len: 3, f: (k) => { for (const [a, d, f] of [[0, 0.75, 233], [0.85, 1.5, 311]]) { const o = k.ac.createOscillator(), b = k.ac.createBiquadFilter(), t = k.t + a; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.86, t); o.frequency.linearRampToValueAtTime(f, t + 0.16); o.frequency.linearRampToValueAtTime(f * 0.97, t + d); b.type = 'lowpass'; b.frequency.value = 1050; b.Q.value = 2; o.connect(b).connect(env(k, a, 0.13, 0.42, d)); o.start(t); o.stop(t + d + 0.3); hiss(k, a, d, 0.05, 'bandpass', 700, 700, 1, 0.1); } } },
    taiko: { len: 1.8, f: (k) => { drum(k, 0, 0.75, 72); drum(k, 0.32, 0.5, 84); drum(k, 0.5, 0.5, 84); drum(k, 0.7, 0.85, 72); } },
    step: { len: 0.6, f: (k) => { for (const a of [0, 0.12, 0.25, 0.37]) thud(k, a, 0.2); } },
    gallop: { len: 1, f: (k) => { for (let i = 0; i < 3; i++) for (const [a, p] of [[0, 0.5], [0.075, 0.42], [0.15, 0.6]]) hoof(k, i * 0.27 + a, p); } },
    neigh: { len: 1, f: (k) => { for (let i = 0; i < 7; i++) tone(k, i * 0.075, 0.09, 0.2, 'sawtooth', 1250 - i * 85, 980 - i * 75); } },
    charge: { len: 2.2, f: (k) => { voices(k, 0, 1.15, 0.8, 155, 14, 1.35); for (let i = 0; i < 6; i++) for (const [a, p] of [[0, 0.34], [0.07, 0.28], [0.14, 0.42]]) hoof(k, 0.2 + i * 0.25 + a, p); drum(k, 0, 0.6, 76); } },
    bow: { len: 0.9, f: (k) => { for (let i = 0; i < 6; i++) { const a = i * 0.034; tone(k, a, 0.09, 0.22, 'triangle', 330 + i * 18, 150); hiss(k, a + 0.02, 0.26, 0.17, 'bandpass', 2100, 5200, 2, 0.02); } } },
    arrowhit: { len: 0.6, f: (k) => { for (let i = 0; i < 5; i++) { const a = i * 0.05; hiss(k, a, 0.035, 0.4, 'bandpass', 1700 - i * 130, 700, 2.4); tone(k, a, 0.06, 0.34, 'triangle', 310 - i * 18, 140); } } },
    clash: { len: 0.9, f: (k) => { for (const [a, f, p] of [[0, 1480, 0.26], [0.1, 1910, 0.2], [0.22, 1260, 0.26], [0.33, 2140, 0.16]]) clang(k, a, p, f); thud(k, 0.05, 0.26); } },
    spear: { len: 0.7, f: (k) => { hiss(k, 0, 0.12, 0.26, 'bandpass', 1100, 3600, 1.2, 0.03); for (const a of [0.1, 0.19]) { tone(k, a, 0.07, 0.36, 'triangle', 520, 330); hiss(k, a, 0.04, 0.3, 'bandpass', 1500, 900, 3); } } },
    gate: { len: 1.9, f: (k) => { for (const a of [0, 0.5, 1]) { tone(k, a, 0.36, 0.95, 'sine', 96, 40); hiss(k, a, 0.16, 0.62, 'lowpass', 720, 180); tone(k, a, 0.12, 0.3, 'triangle', 250, 150); hiss(k, a + 0.07, 0.2, 0.12, 'bandpass', 2300, 1500, 6); } } },
    gatebreak: { len: 1.8, f: (k) => { tone(k, 0, 0.5, 1, 'sine', 110, 34); for (let i = 0; i < 12; i++) { const a = 0.02 + i * 0.055 + (i % 3) * 0.018; hiss(k, a, 0.07, 0.5 - i * 0.03, 'bandpass', 900 + (i * 577) % 2200, 500, 2.6); } hiss(k, 0, 0.9, 0.4, 'lowpass', 1500, 160); } },
    rocks: { len: 1.9, f: (k) => { hiss(k, 0, 1.3, 0.5, 'lowpass', 210, 120, 0.8, 0.12); for (let i = 0; i < 11; i++) { const a = 0.06 + i * 0.105 + (i % 4) * 0.02, p = 0.34 + (i % 3) * 0.16; tone(k, a, 0.16, p, 'sine', 118 + (i * 37) % 90, 44); hiss(k, a, 0.07, p * 0.8, 'bandpass', 520 + (i * 211) % 700, 260, 1.8); } } },
    fire: { len: 1.9, f: (k) => { hiss(k, 0, 1.3, 0.52, 'lowpass', 300, 1100, 0.7, 0.22); hiss(k, 0, 0.35, 0.25, 'bandpass', 500, 2600, 1, 0.08); for (let i = 0; i < 18; i++) hiss(k, 0.18 + i * 0.066 + (i % 5) * 0.013, 0.016, 0.42, 'highpass', 2100 + (i * 397) % 2400); } },
    rally: { len: 1.9, f: (k) => { drum(k, 0, 0.5); voices(k, 0.12, 0.35, 0.6, 165, 10, 1.3); voices(k, 0.72, 0.6, 0.75, 175, 14, 1.35); } },
    shield: { len: 1, f: (k) => { for (let i = 0; i < 5; i++) { hiss(k, i * 0.045, 0.07, 0.46, 'bandpass', 640 + i * 70, 380, 2.4); tone(k, i * 0.045, 0.1, 0.34, 'triangle', 215 + i * 16, 130); } voices(k, 0.26, 0.26, 0.4, 130, 7, 1.02); } },
    rout: { len: 1.5, f: (k) => { voices(k, 0, 0.8, 0.45, 205, 8, 0.72); for (let i = 0; i < 8; i++) thud(k, 0.12 + i * 0.1, 0.24 - i * 0.022); } },
    win: { len: 3.2, f: (k) => { voices(k, 0, 0.35, 0.55, 165, 12, 1.3); voices(k, 0.55, 0.35, 0.6, 170, 12, 1.3); voices(k, 1.1, 0.75, 0.75, 180, 14, 1.35); drum(k, 0, 0.6); drum(k, 0.55, 0.6); drum(k, 1.1, 0.8); seq(k, 1.2, [523, 659, 784], 0.17, 0.15, 0.9); } },
    kachidoki: { len: 6.6, f: (k) => { eiou(k, 0, 0.8); eiou(k, 2.1, 0.92); eiou(k, 4.2, 1.05); } },
    eiou: { len: 2.3, f: (k) => eiou(k, 0, 1) },
    firearrow: { len: 2.4, f: (k) => { SOUNDS.bow.f(k); for (let i = 0; i < 5; i++) hiss(k, 0.1 + i * 0.07, 0.42, 0.24, 'bandpass', 700, 2300, 0.9, 0.05); SOUNDS.fire.f({ ac: k.ac, out: k.out, t: k.t + 0.55 }); } },
    oxen: { len: 2.9, f: (k) => { for (const [a, f, d] of [[0, 128, 0.62], [0.36, 104, 0.8], [1.25, 118, 0.7]]) { const o = k.ac.createOscillator(), q = k.ac.createBiquadFilter(), t = k.t + a; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.85, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + d * 0.45); o.frequency.linearRampToValueAtTime(f * 0.8, t + d); q.type = 'bandpass'; q.Q.value = 2.2; q.frequency.setValueAtTime(260, t); q.frequency.linearRampToValueAtTime(620, t + d * 0.5); q.frequency.linearRampToValueAtTime(300, t + d); o.connect(q).connect(env(k, a, 0.08, 0.9, d)); o.start(t); o.stop(t + d + 0.2); } for (let i = 0; i < 26; i++) hoof(k, 0.2 + i * 0.085 + (i % 3) * 0.02, 0.36 + (i % 4) * 0.08); hiss(k, 0.1, 2.3, 0.22, 'lowpass', 260, 420, 0.8, 0.3); for (let i = 0; i < 14; i++) hiss(k, 0.4 + i * 0.14, 0.015, 0.3, 'highpass', 2400 + (i * 397) % 2000); } },
    flood: { len: 2.9, f: (k) => { tone(k, 0, 0.4, 0.6, 'sine', 84, 36); hiss(k, 0, 2.2, 0.6, 'lowpass', 260, 1500, 0.7, 0.35); hiss(k, 0.3, 1.9, 0.26, 'bandpass', 900, 2600, 0.7, 0.4); for (let i = 0; i < 12; i++) tone(k, 0.5 + i * 0.13, 0.08, 0.09, 'sine', 420 + (i * 173) % 500, 760 + (i * 91) % 400); } },
    nightraid: { len: 2.7, f: (k) => { for (let i = 0; i < 7; i++) tone(k, i * 0.075, 0.045, 0.1, 'sine', 4100, 4300); hiss(k, 0.55, 0.12, 0.2, 'bandpass', 900, 2600, 1.4, 0.02); for (let i = 0; i < 4; i++) clang(k, 0.75 + i * 0.16, 0.13, 720); shout(k, 0.8, 0.9, 0.8, 190, 12, 'o', 'o'); for (const [a, f] of [[1.2, 1700], [1.42, 2050], [1.7, 1500]]) clang(k, a, 0.2, f); } },
    skill: { len: 1.9, f: (k) => { hiss(k, 0, 0.28, 0.4, 'bandpass', 500, 4200, 1, 0.12); drum(k, 0.3, 0.9, 64); clang(k, 0.3, 0.2, 1040); drum(k, 0.62, 0.5, 90); drum(k, 0.76, 0.75, 72); } },
    sword: { len: 0.9, f: (k) => { hiss(k, 0, 0.12, 0.3, 'bandpass', 1500, 5200, 1.6, 0.03); for (const [a, f, p] of [[0.09, 2350, 0.26], [0.24, 1720, 0.22]]) { clang(k, a, p, f); tone(k, a, 0.35, 0.05, 'sine', f * 1.51); } hiss(k, 0.36, 0.1, 0.24, 'bandpass', 2600, 900, 1.5, 0.02); } },
    naginata: { len: 0.9, f: (k) => { for (const a of [0, 0.26]) hiss(k, a, 0.2, 0.36, 'bandpass', 420, 2100, 1.5, 0.08); clang(k, 0.2, 0.16, 1330); thud(k, 0.46, 0.32); } },
    monk: { len: 1.3, f: (k) => { shout(k, 0, 0.55, 0.6, 118, 7, 'o', 'o'); for (const a of [0.1, 0.35]) { tone(k, a, 0.09, 0.34, 'triangle', 640, 480); hiss(k, a, 0.05, 0.28, 'bandpass', 1500, 900, 3); } for (let i = 0; i < 5; i++) tone(k, 0.5 + i * 0.05, 0.06, 0.07, 'sine', 3900 + i * 160); } },
    splash: { len: 0.9, f: (k) => { for (const a of [0, 0.17, 0.36]) { hiss(k, a, 0.2, 0.42, 'bandpass', 700, 2300, 0.8, 0.02); tone(k, a + 0.03, 0.07, 0.12, 'sine', 330, 720); } } },
    shieldhit: { len: 0.5, f: (k) => { tone(k, 0, 0.13, 0.6, 'triangle', 260, 130); hiss(k, 0, 0.07, 0.5, 'bandpass', 900, 420, 2); } },
    melee: { len: 3.3, f: (k) => { shout(k, 0, 1.3, 0.34, 150, 9, 'o', 'e'); shout(k, 1.1, 1.4, 0.3, 175, 8, 'e', 'o'); for (let i = 0; i < 9; i++) clang(k, 0.1 + i * 0.3 + (i % 3) * 0.07, 0.07 + (i % 4) * 0.02, 1200 + (i * 487) % 1300); for (let i = 0; i < 12; i++) thud(k, i * 0.23, 0.13); } },
    drumroll: { len: 2.6, f: (k) => { for (let i = 0; i < 17; i++) drum(k, i * 0.235 * Math.pow(0.955, i), 0.2 + i * 0.022, 80 + (i % 2) * 8); drum(k, 2.02, 0.9, 64); } },
    wind: { len: 4.2, f: (k) => { hiss(k, 0, 2.4, 0.3, 'bandpass', 320, 760, 1.1, 1); hiss(k, 1.3, 1.9, 0.2, 'bandpass', 900, 380, 1.6, 0.8); } },
    lose: { len: 3, f: (k) => { drum(k, 0, 0.6, 62); drum(k, 0.8, 0.45, 58); seq(k, 0.15, [330, 294, 262, 196], 0.36, 0.17, 0.95); } },
  };
  /* 音ごとの大きさの釣り合い（render() で測った実効値から決めた。無い音は1倍） */
  const GAIN = { tap: 4, open: 4.5, deny: 1.6, build: 1.8, train: 1.6, harvest: 0.7, march: 0.8, court: 1.5, pact: 1.6, shinobi: 1.8, history: 1.6, alarm: 0.8, step: 1.8, neigh: 2.4, bow: 2.4, arrowhit: 2, spear: 1.8, gate: 0.8, gatebreak: 1.9, rocks: 1.1, rally: 1.6, shield: 2, rout: 1.4, recruit: 1.4, charge: 1.4, kachidoki: 0.55, eiou: 0.58, firearrow: 1.1, flood: 3, nightraid: 0.7, skill: 0.72, sword: 1.7, naginata: 2, splash: 3.6, shieldhit: 3.6, wind: 4.5 };
  const tuned = (c, name, to) => { const g = c.createGain(); g.gain.value = GAIN[name] || 1; g.connect(to); return g; };
  function chain(c) { const g = c.createGain(), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; g.connect(comp).connect(c.destination); return g; }
  function play(name, opt) {
    const s = SOUNDS[name]; if (!s || !enabled || volume <= 0 || document.hidden) return false;
    const now = performance.now(); if (now - (last[name] || -1e9) < ((opt && opt.gap) || 70)) return false; last[name] = now;
    try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; if (!ac) { ac = new C(); master = chain(ac); } if (ac.state === 'suspended') ac.resume(); master.gain.value = volume; s.f({ ac, out: tuned(ac, name, master), t: ac.currentTime + 0.01 + ((opt && opt.delay) || 0), v: 0.95 + Math.random() * 0.1 }); played.push(name); if (played.length > 200) played.shift(); return true; } catch (e) { return false; }
  }
  const played = [];
  /* 検査用: 1つの音を画面なしで鳴らし、最大振幅と実効値を返す */
  async function render(name) { const s = SOUNDS[name], c = new OfflineAudioContext(1, Math.ceil(44100 * (s.len + 0.3)), 44100); s.f({ ac: c, out: tuned(c, name, chain(c)), t: 0.01 }); const d = (await c.startRendering()).getChannelData(0); let p = 0, e = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > p) p = v; e += v * v; } return { peak: p, rms: Math.sqrt(e / d.length), finite: Number.isFinite(e) }; }
  return { play, render, names: Object.keys(SOUNDS), played, get enabled() { return enabled; }, set enabled(v) { enabled = !!v; persist(); }, get volume() { return volume; }, set volume(v) { volume = Math.max(0, Math.min(1, v)); persist(); } };
})();
