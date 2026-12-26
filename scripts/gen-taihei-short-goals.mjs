#!/usr/bin/env node
/* 太平風雲記: 短編（24か月）の目標の国数を、家ごとに測って決める。
 * 「勝ち目7割以上なら攻める、無ければ兵を集めるか育てる」という素直な遊び方を各家10回ずつ走らせ、
 * 24か月後の国数の中ほどを目標にする。計略を使う人なら届き、何もしなければ届かない高さ。
 * 使い方: node scripts/gen-taihei-short-goals.mjs   → data.js の SHORT.goals に貼る1行を出す（書き換えはしない） */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const JS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets/taihei/js'), ctx = vm.createContext({ console, location: { protocol: 'file:' }, document: {}, window: {} });
vm.runInContext(['data', 'rules'].map((f) => fs.readFileSync(path.join(JS, f + '.js'), 'utf8')).join('\n') + '\n;globalThis.X = { Rule, SCENARIOS, playableCamps, neighborsOf, canAttack, freshTroops, strongestGeneralIn, makeOrder, winChance, launchAttack, campProvinces, threatTo };', ctx);
const { Rule: R, SCENARIOS, ...X } = ctx.X;
function run(sc, me, seed) {
  const st = R.buildState({ scenarioId: sc, playerCamp: me, seed }), own = () => X.campProvinces(st, me); st.simple = true; st.short = { goal: 99, until: 24 };
  while (!st.ending) {
    for (let g = 20; st.ap > 0 && g > 0; g--) {
      let best = null;
      for (const id of new Set(own().flatMap((p) => X.neighborsOf(p.id)))) {
        if (st.provinces[id].owner === me) continue; const src = X.neighborsOf(id).filter((n) => st.provinces[n].owner === me && X.freshTroops(st, st.provinces[n]) >= 60).sort((a, b) => X.freshTroops(st, st.provinces[b]) - X.freshTroops(st, st.provinces[a])); if (!src.length) continue; const c = X.canAttack(st, me, src[0], id); if (!c.ok || c.betrayal) continue;
        const n = (i) => Math.round(X.freshTroops(st, st.provinces[i]) * 0.8), gen = X.strongestGeneralIn(st, me, src[0]), o = X.makeOrder(st, me, src[0], id, n(src[0]), gen && gen.id, src.slice(1).map((i) => ({ id: i, troops: n(i) }))), w = X.winChance(st, o); if (w > 0.7 && (!best || w > best.w)) best = { w, o };
      }
      if (best) { const r = X.launchAttack(st, me, best.o.fromId, best.o.toId, best.o.parts[0].troops, best.o.genId, best.o.parts.slice(1)); if (r.ok) { st.pending.push(r.order); R.resolvePending(st, r.order, null); continue; } }
      const p = own().sort((a, b) => X.threatTo(st, b) - b.garrison - X.threatTo(st, a) + a.garrison)[0]; if (!p) break; if (R.applyOneAction(st, me, { type: 'recruit', provinceId: p.id }).ok) continue; const q = own().sort((a, b) => a.dev - b.dev)[0]; if (!R.applyOneAction(st, me, { type: 'grow', provinceId: q.id }).ok) break;
    }
    if (st.localEvent && !R.resolveLocalEvent(st, 0).ok) R.resolveLocalEvent(st, 1); while (st.offers.length) R.answerOffer(st, true); R.endTurn(st); while (st.pending.length) R.resolvePending(st, st.pending[0], null); if (!own().length) return 0; if (st.turn >= 24) break;
  }
  return own().length;
}
const goals = {};
for (const s of SCENARIOS) for (const c of X.playableCamps(s.id)) { const r = Array.from({ length: 10 }, (_, i) => run(s.id, c.id, 100 + i * 17)).sort((a, b) => a - b); goals[`${s.id}:${c.id}`] = Math.max(c.provinces + 1, r[5]); console.error(s.id, c.id, c.provinces, '→', r.join(' ')); }
console.log(JSON.stringify(goals));
