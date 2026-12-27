// 進行中の戦場の状態。各部品はここを通して互いを見る（循環 import を避ける）
export const G = { t: 0, w: null, fx: null, snd: null, ui: null, player: null, mode: null, mission: null, actors: [], vehicles: [], points: [], timers: [], slow: 1, diff: 1, running: false, cut: null, sight: 90 };
export const enemies = t => t === 0 ? a => a.team !== 0 : a => a.team === 0; // 橙と灰は共に青の敵
export const hostile = (a, b) => (a === 0) !== (b === 0);
export const after = (s, f) => { G.timers.push({ at: G.t + s, f }); };
