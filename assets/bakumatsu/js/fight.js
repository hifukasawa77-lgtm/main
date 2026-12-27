/* 幕末風雲記 — 合戦の画面の操作。ルールは battle.js、絵は battleview.js。
 * B.fight(spec) は決着までを受け持ち、R.settle に渡す結果で約束を果たす */
(function (root) {
  'use strict';
  const B = root.BAKU, K = B.battle, U = B.ui, R = B.rules, { h, $, num } = U;
  const HOW = { shoot: ['銃撃', 'Fire', '銃'], melee: ['突撃', 'Charge', '斬'], shell: ['砲撃', 'Shell', '砲'] }, USE = { volley: 'shoot', charge: 'melee', raid: 'melee', barrage: 'shell' };
  const WX = { clear: ['晴', 'Clear'], rain: ['雨', 'Rain'], snow: ['雪', 'Snow'], fog: ['霧', 'Fog'] };
  B.fight = (spec) => new Promise((resolve) => {
    const G = K.create(spec), me = spec.me, foe = me === 'atk' ? 'def' : 'atk', el = $('battle'); let sel = null, aim = null, tac = null, busy = true, all = false, undo = null, done = false;
    const old = $('field'), cv = old.cloneNode(false); old.replaceWith(cv); el.hidden = false; document.body.classList.add('in-battle'); U.hush();
    const view = B.view = new B.BattleView(cv, G, { cell, hover, key }); view.speed = U.prefs.speed; view.legend = U.prefs.legend; B.fightState = { G, view };
    /* 四隅の札に隠れない広さを盤へ伝える。広い画面は左の列（題と選んだ隊）の右に盤ぜんたいを収め、
     * 右下の命令に隠れた隊を選んだときは show() が見える所へ寄せる。縦持ちは上の帯と下の札のあいだに収める */
    const layout = () => {
      const w = innerWidth, H = innerHeight, m = w < 900, box = (id) => $(id).getBoundingClientRect(), T = box('b-top'), S = box('b-side'), low = H - box('b-cmd').top + 8;
      if (m && H >= w) { view.pad = { l: 0, r: 0, t: T.bottom + 4, b: $('b-dock').offsetHeight + 4 }; view.fitPad = null; }
      else { const l = T.right + 8, r = (S.width || 312) + (m ? 16 : 32); view.pad = { l, r, t: m ? 4 : 16, b: low }; view.fitPad = m ? { l: 0, r: 0, t: 0, b: low } : { l, r: 12, t: 16, b: low }; }
      view.clampView(view.view); view.dirty = true;
    };
    const rs = () => { layout(); view.fit(true); }; addEventListener('resize', rs);
    const say = (t) => { $('b-say').textContent = t; };

    /* ---- 左上の札（題・刻・両軍）、右上の札（空模様と相性）、道具 ---- */
    const force = (s) => { const q = G.q[s], n = K.menOf(G, s), hide = s !== me && G.q.spy < 60; return h('div.force' + (s === me ? '.mine' : ''), null, U.crest(q), h('span', null, h('b', null, q.label || q.name), h('small', null, `${s === 'atk' ? '攻め手' : '守り手'}・${G.naval ? '船体 ' : ''}${hide ? '約' + num(Math.round(n / 100) * 100)   : num(n)}${G.naval ? '' : '人'}`), U.meter(n, G.first[s], U.lite(q.color)))); };
    const top = () => {
      const w = WX[G.weather], wind = G.naval ? (G.wind === me ? '風上' : '風下') : '';
      $('b-head').replaceChildren(h('div.b-mid', null, h('strong', null, spec.title), h('span', null, `第${Math.min(G.turn, G.max)}刻 / ${G.max}　${G.side === me ? '自軍の番' : '敵軍の番'}`, h('i.b-wx', null, `　${w[0]}${G.night ? '・夜' : ''}${wind ? '・' + wind : ''}`)), h('span.points', { title: '戦機。戦法に使う / Tactic points' }, '戦機 ', h('b', null, '●'.repeat(G.points[me])), h('i', null, '○'.repeat(Math.max(0, 9 - G.points[me]))))), h('div.b-forces', null, force(me), force(foe)));
      $('b-info').replaceChildren(h('b', null, `天候 / ${w[0]}${G.night ? '・夜' : ''}${wind ? '・' + wind : ''}`), h('b', null, '兵科相性 / Counters'), ...(G.naval ? [h('span', null, '近いほど砲がよく当たる'), h('br'), h('small', null, '風上の艦隊は足が速く、砲も強い')] : [h('span', null, '突撃 ＞ 砲兵　砲撃 ＞ 縦陣'), h('br'), h('small', null, G.weather === 'rain' ? '雨：火縄銃・ゲベール銃は撃ちにくい' : G.weather === 'fog' ? '霧：遠くは狙えない' : '方陣 ＞ 突撃　散兵 ＞ 銃と砲')]));
      const speed = `×${view.speed}`, b = (cls, t, title, f, on) => h('button' + cls, { onclick: f, title, 'aria-label': title, 'aria-pressed': on }, t);
      $('b-tools').replaceChildren(b('.c-snd', '♪', '音量 / Sound', U.sound), b('.c-help', '？', '合戦の遊び方 / Help', tips), b('', '枠', 'マスの見分け / Legend', () => { view.legend = !view.legend; U.pref('legend', view.legend); legend(); top(); rs(); }, String(view.legend)), b('', speed, '演出の速さ / Speed', () => { const n = view.speed % 3 + 1; view.speed = n; U.pref('speed', n); top(); }));
    };
    /* ---- 凡例。枠の色は battleview の PASS_STROKE と同じ ---- */
    const legend = () => { const P = B.PASS_STROKE, k = (cls, c, ja, en) => h('span.lg.' + cls, { style: `--l:${c}` }, h('i'), h('span', null, ja, h('small', { lang: 'en' }, en))); $('b-legend').replaceChildren(...(view.legend ? G.naval ? [k('open', P.open, '入れる：海', 'Open sea'), k('cliff', P.cliff, '入れない：岩礁・島', 'Rocks: blocked')] : [k('open', P.open, '入れる', 'Open'), k('break', P.breakable, '壊せば入れる：城門・石垣', 'Break to enter'), k('water', P.water, G.sea ? '海・水堀：陸の隊は入れない' : '入れない：海・川・水堀', 'Water: blocked'), k('cliff', P.cliff, '入れない：崖・大屋根', 'Cliff, roof: blocked'), k('none', 'transparent', '枠なし：空・遠景', 'Sky: off the field')] : []), h('span#b-hint', { id: 'b-hint' }, hint || '')); };
    let hint = '';
    function hover(c) { hint = ''; if (c) { const t = K.at(G, c.r, c.c), T = B.TERRAIN[t], u = K.unitAt(G, c.r, c.c), w = G.wall[c.r * B.COLS + c.c]; hint = `${T.name}：${T.pass === 'open' ? `入れる${T.cost > 1 ? `（足 ${T.cost}）` : ''}${T.cover < 1 ? `・身を隠せる（損害 −${Math.round((1 - T.cover) * 100)}%）` : ''}` : T.pass === 'breakable' ? `壊せば入れる（残り ${Math.max(0, Math.round(w))}）` : G.sea && t === 'w' ? '軍艦だけが入れる' : '入れない'}${u ? ` ／ ${u.name}` : ''}`; } const e = $('b-hint'); if (e && e.textContent !== hint) e.textContent = hint; }

    /* ---- 隊を選び、狙いを決める ---- */
    const refresh = () => {
      view.sel = sel; view.moves = !busy && sel ? K.moves(G, sel) : null; const T = !busy && sel ? K.targets(G, sel) : []; view.hits = T.filter((x, i) => T.findIndex((y) => y.v === x.v) === i); view.walls = !busy && sel ? K.breakables(G, sel) : [];
      top(); side(); layout();
    };
    const pick = (u) => { sel = u; aim = null; tac = null; if (u) U.sfx('ui_click', 0.4); refresh(); look(); };
    const look = () => { if (sel) view.show(sel.r, sel.c); };
    const next = () => { const l = K.live(G, me).filter((u) => !u.acted), i = l.indexOf(sel); return l[(i + 1) % l.length] || null; };
    /* 届かない敵には、動けば届く場所を探して「近づいて撃つ」を出す */
    const plans = (u, v) => { const o = K.targets(G, u).filter((x) => x.v === v).map((x) => ({ how: x.how, at: null })); K.moves(G, u).forEach((p) => K.targets(G, u, p).forEach((x) => { if (x.v !== v || o.some((y) => y.how === x.how && !y.at)) return; const t = B.TERRAIN[K.at(G, p.r, p.c)], s = p.cost * 0.4 + t.cover * 6 - x.d * 0.8, y = o.find((z) => z.how === x.how); if (!y) o.push({ how: x.how, at: p, s }); else if (s < y.s) { y.at = p; y.s = s; } })); return o; };
    function cell(r, c) {
      if (busy || done) return; const u = K.unitAt(G, r, c);
      if (u && u.side === me) return pick(u);
      if (u) { aim = { v: u, list: sel ? plans(sel, u) : [] }; return refresh(); }
      if (sel) { const w = K.breakables(G, sel).find((x) => x.r === r && x.c === c); if (w) { aim = { wall: w }; return refresh(); } const p = K.moves(G, sel).get(r * B.COLS + c); if (p) return void move(p); }
      aim = null; hover({ r, c }); refresh();
    }
    function key(e) { const k = e.key.toLowerCase(); if (busy || done) return; if (k === 'n') { const u = next(); if (u) pick(u); } else if (k === 'e') turnEnd(); else if (k === 'escape') pick(null); }
    const act = async (ev) => { busy = true; refresh(); await view.play(ev); busy = false; aim = null; tac = null; if (G.over) return finish(); if (sel && (sel.out || sel.men <= 0)) sel = null; refresh(); look(); };
    const move = async (p) => { undo = { u: sel, r: sel.r, c: sel.c }; await act(K.move(G, sel, p.r, p.c)); };
    const strike = async (x) => { const u = sel, v = aim.v, t = tac && USE[tac] === x.how ? tac : null; undo = null; const ev = x.at ? K.move(G, u, x.at.r, x.at.c) : []; ev.push(...K.attack(G, u, v, x.how, t)); await act(ev); };
    const smash = async (t) => { undo = null; const w = aim.wall; await act(K.breakWall(G, sel, w.r, w.c, t)); };

    /* ---- 番の進行 ---- */
    const ai = async () => { busy = true; refresh(); await view.play(K.aiPrep(G)); for (const u of K.aiOrder(G)) { if (G.over || done) return; if (u.out || u.men <= 0 || u.acted) continue; const ev = K.aiUnit(G, u); if (ev.length) await view.play(ev); if (G.turn !== shown) { shown = G.turn; } top(); } };
    let shown = 0;
    const cycle = async () => { busy = true; sel = null; aim = null; undo = null; refresh(); while (!G.over) { await view.play(K.endTurn(G)); top(); if (G.over) break; if (G.side === me && !all) break; await ai(); } busy = false; if (G.over) return finish(); sel = next(); refresh(); look(); say('我が軍の番です'); };
    const turnEnd = () => { if (busy || done) return; const left = K.live(G, me).filter((u) => !u.acted && (K.targets(G, u).length || K.breakables(G, u).length)).length; if (!left) return cycle(); U.modal({ title: 'まだ動ける隊があります', en: 'Some units can still act', cls: 'small', body: [h('p', null, `${left}隊が、いまの場所から攻撃できます。このまま番を終えますか。`)], foot: [U.btn('番を終える', 'End turn', () => { U.close(); cycle(); }, { main: 1 }), U.btn('続ける', 'Keep going', () => U.close())] }); };
    const leave = async (f) => { U.close(); if (done) return; await f(); };
    const auto = () => U.modal({ title: 'おまかせ', en: 'Hand over command', cls: 'small', body: [h('div.stack', null, U.btn('この番だけ任せる', 'This turn only', () => leave(async () => { await ai(); if (G.over) { busy = false; return finish(); } await cycle(); })), U.btn('最後まで任せて見る', 'Watch to the end', () => leave(async () => { all = true; view.speed = 3; await ai(); if (G.over) { busy = false; return finish(); } await cycle(); })), U.btn('結果だけ見る', 'Skip to the result', () => leave(() => { busy = true; K.finish(G); view.skip(); busy = false; finish(); })))], foot: [U.btn('自分で指揮を続ける', 'Keep command', () => U.close(), { main: 1 })] });
    const retreat = () => U.modal({ title: '兵を退きますか', en: 'Retreat?', cls: 'small', body: [h('p', null, me === 'def' ? 'この合戦は負けとなり、拠点を失います。' : 'この合戦は負けとなりますが、残った兵は連れて帰れます。')], foot: [U.btn('退く', 'Retreat', () => { U.close(); if (!done) { G.over = { winner: foe, why: '兵を退いた' }; finish(); } }, { main: 1 }), U.btn('戦い続ける', 'Fight on', () => U.close())] });

    /* ---- 右（スマホは下）の指揮所 ---- */
    const bar = (l, v, max, t) => h('div.ln', null, h('span', null, l), U.meter(v, max), h('b', null, t));
    const card = (u, mine) => { const s = G.q[u.side], a = K.armOf(G, u), hide = !mine && G.q.spy < 60, T = B.TERRAIN[K.at(G, u.r, u.c)]; return h('div.u-card' + (mine ? '' : '.foe'), { style: `--c:${u.ally ? R.F[u.ally].color : s.color}` }, h('h3', null, u.name, h('small', { lang: 'en' }, K.KIND[u.kind].en)), bar(u.kind === 'ship' ? '船体' : '兵', u.men, u.max, hide ? '約' + num(Math.round(u.men / 50) * 50) : num(u.men)), bar('士気', u.morale, 100, Math.round(u.morale)), h('p.u-info', null, a ? `${a.name}・射程 ${K.rangeOf(G, u)}` : '刀と槍', `　${T.name}${T.cover < 1 ? '（身を隠せる）' : ''}　${B.FORMATIONS[u.form] && u.kind !== 'ship' && u.kind !== 'gun' ? B.FORMATIONS[u.form].name : ''}`)); };
    const aimBox = () => {
      if (!aim) return ''; if (aim.wall) { const w = aim.wall, t = B.TERRAIN[K.at(G, w.r, w.c)]; return h('div.aim', null, h('h4', null, `${t.name}を破る`), h('p.u-info', null, `残り ${Math.round(G.wall[w.r * B.COLS + w.c])}。破れば、そこから城内へ入れます。`), h('div.row2', null, U.btn(K.KIND[sel.kind].shell ? '砲で撃つ' : '打ち壊す', 'Break', () => smash(null), { main: 1 }), w.d === 1 && !K.KIND[sel.kind].shell && U.btn('一気に破る', 'Breach', () => smash('breach'), { disabled: !K.tacOk(G, sel, 'breach'), note: '戦機2' }))); }
      const v = aim.v; return h('div.aim', null, card(v, false), sel && !busy ? (aim.list.length ? h('div.acts', null, aim.list.map((x) => { const H = HOW[x.how], t = tac && USE[tac] === x.how ? tac : null, n = K.estimate(G, sel, v, x.how, { pos: x.at || undefined, tac: t }), w = B.WEAPONS[G.q[v.side].weapon], back = x.how === 'shell' ? '反撃なし' : x.how === 'shoot' ? '撃ち返しあり' : t === 'raid' ? '迎え撃ちなし' : w.react > 0.7 ? '迎え撃ちが激しい' : '迎え撃ちあり'; return h('button.act', { onclick: () => strike(x) }, h('i', null, H[2]), h('span', null, h('b', null, (x.at ? '近づいて' : '') + H[0]), h('small', { lang: 'en' }, (x.at ? 'Move & ' : '') + H[1])), h('em', null, `約${num(Math.min(v.men, n))}人`, h('small', null, back))); })) : h('p.hint', null, sel.acted ? 'この隊は、もう動き終えています。' : 'ここからは届きません。')) : h('p.hint', null, '先に自分の隊を選んでください。'));
    };
    /* ---- 左下＝選んだ隊、右下＝その隊への命令、下＝軍ぜんたいの采配 ---- */
    const side = () => {
      const kids = [], turn = !busy;
      $('b-unit').replaceChildren(...(sel ? [card(sel, true)] : []));
      if (busy) kids.push(h('p.wait', null, G.side === me ? (all ? 'おまかせで進めています…' : '…') : '敵軍が動いています… / Enemy turn'), U.btn('飛ばす', 'Skip', () => view.skip()));
      else {
        if (aim) kids.push(aimBox());
        if (sel) {
          const forms = !['ship', 'gun'].includes(sel.kind) && !sel.moved && !sel.acted; if (forms) kids.push(h('div.seg', { role: 'group', 'aria-label': '陣形 / Formation' }, Object.entries(B.FORMATIONS).map(([k, f]) => h('button', { 'aria-pressed': String(sel.form === k), title: f.desc, onclick: () => { K.form(G, sel, k); view.play([{ t: 'form', u: sel.id, f: k }]); aim = null; refresh(); } }, f.name)))); if (forms) kids.push(h('p.hint', null, `${B.FORMATIONS[sel.form].name}：${B.FORMATIONS[sel.form].desc}`));
          const L = Object.entries(K.TACTICS).filter(([k, t]) => !t.now && k !== 'breach' && t.kinds.includes(sel.kind)); if (L.length && !sel.acted) kids.push(h('div.tacs', null, L.map(([k, t]) => h('button.tac', { 'aria-pressed': String(tac === k), disabled: !K.tacOk(G, sel, k), title: t.desc, onclick: () => { tac = tac === k ? null : k; refresh(); } }, h('b', null, t.name), h('small', null, t.desc), h('i', null, '●'.repeat(t.cost))))));
          if (undo && undo.u === sel && !sel.acted && sel.moved) kids.push(U.btn('動きを戻す', 'Undo move', () => { sel.r = undo.r; sel.c = undo.c; sel.moved = false; undo = null; view.sync(sel); aim = null; refresh(); }));
          if (!kids.length) kids.push(h('p.hint', null, sel.acted ? 'この隊は、もう動き終えています。' : '緑のマスへ動き、赤いマスの敵を攻めます。'));
        } else if (!aim) kids.push(h('p.hint', null, '盤の上で、白い輪の自分の隊を選びます。緑のマスへ動き、赤いマスの敵を攻めます。'));
      }
      $('b-side').replaceChildren(...kids.flat().filter(Boolean));
      const left = K.live(G, me).filter((u) => !u.acted).length, cmd = (k, ja, en, f, o = {}) => { const b = U.btn(ja, en, f, o); b.dataset.do = k; if (o.k) b.style.setProperty('--k', o.k); return b; }, order = (k, c) => { const t = K.TACTICS[k], b = cmd(k, t.name, k === 'ally' ? 'Reinforce' : 'Rally', () => act(K.order(G, k)), { disabled: !turn || !K.tacOk(G, null, k), note: `戦機${t.cost}`, k: c }); b.title = t.desc; return b; };
      $('b-cmd').replaceChildren(cmd('end', '番を終える', 'End turn', turnEnd, { disabled: !turn, note: turn ? `残り${left}隊` : '' }), cmd('next', '次の隊', 'Next unit', () => { const u = next(); if (u) pick(u); }, { disabled: !turn, k: 'rgba(56,189,248,.7)' }), cmd('auto', 'おまかせ', 'Auto', auto, { disabled: !turn, k: 'rgba(52,211,153,.7)' }), order('rally', 'rgba(251,146,60,.8)'), ...(G.q.ally ? [order('ally', 'rgba(167,139,250,.75)')] : []), cmd('retreat', '退く', 'Retreat', retreat, { disabled: !turn, k: 'rgba(248,113,113,.7)' }));
    };
    const tips = () => { U.pref('btip', true); U.modal({ title: '合戦の指揮', en: 'How to command', body: [h('ol.tips', null, (G.naval ? [['自分の軍艦を選ぶ', '白い輪の軍艦が味方です。緑のマスへ動けます。岩礁と島には入れません。'], ['敵艦を選んで撃つ', '赤いマスの敵艦を押すと、砲撃の見込みが出ます。近いほどよく当たります。'], ['風を読む', '風上の艦隊は足が1つ速く、砲撃も一割ほど強くなります。風上・風下は、天候の横に出ます。'], ['勝ち負け', `敵の軍艦をすべて沈めるか退ければ勝ち。${G.max}刻たつと、船体の残りで決まります。`], ['戦機を使う', '番ごとに1つ貯まります。集中砲火や鼓舞に使います。']] : [['自分の隊を選ぶ', '白い輪の隊が味方です。緑のマスへ動けます。'], ['敵を選んで攻める', '赤いマスの敵を押すと、銃撃・突撃・砲撃の見込みが出ます。届かない敵にも「近づいて撃つ」が選べます。'], ['枠の色を見る', '橙の破線（城門・石垣）は壊せば入れます。水色（海・川・水堀）と赤茶（崖・大屋根）には入れません。空や遠くの山には枠がありません。'], [me === 'atk' ? (G.sea ? '台場の大砲を黙らせる' : '敵の本陣を占領する') : '日暮れまで本陣を守る', G.sea ? '台場の大砲をすべて倒せば攻め手の勝ちです。' : `金色の枠が本陣です。攻め手がそこで番を終えると攻め手の勝ち。${G.max}刻まで守れば守り手の勝ちです。`], ['戦機を使う', '番ごとに1つ貯まります。一斉射撃・抜刀突撃・集中砲火・打ち壊し・夜襲・鼓舞に使います。']]).map(([a, b]) => h('li', null, h('b', null, a), h('span', null, b)))), h('p.hint', null, '矢印キーでマスを選び Enter で決定、N で次の隊、E で番を終えます。画面は指でつまむかホイールで拡大できます。')], foot: [U.btn('分かった', 'Got it', () => U.close(), { main: 1 })] }); };

    const finish = () => {
      if (done) return; done = true; busy = true; view.moves = view.hits = view.walls = null; const r = K.result(G), win = r.winner === me; B.audio.ambient(null); B.audio.play(win ? 'win' : 'lose', 1); const n = (s) => num(G.first[s] * r.loss[s]), lost = G.naval ? '船体を失った' : '人を失った';
      U.modal({ title: win ? '勝利' : '敗北', en: win ? 'Victory' : 'Defeat', eyebrow: spec.title, lock: 1, cls: 'small result ' + (win ? 'won' : 'lost'), body: [h('p.why', null, G.over.why), h('div.vs', null, h('div', null, h('small', null, G.q[me].name), h('b', null, `−${n(me)}`), h('small', null, lost)), h('div', null, h('small', null, G.q[foe].name), h('b', null, `−${n(foe)}`), h('small', null, lost)))], foot: [U.btn('先へ進む', 'Continue', () => { U.close(); removeEventListener('resize', rs); view.destroy(); el.hidden = true; document.body.classList.remove('in-battle'); B.fightState = null; resolve(r); }, { main: 1 })] });
    };
    /* ---- はじまり ---- */
    B.audio.bgm('battle'); if (G.weather === 'rain') B.audio.ambient('rain', 0.5); else if (G.weather === 'snow') B.audio.ambient('wind', 0.4); else if (G.night) B.audio.ambient('crickets', 0.3);
    legend(); top(); side(); view.resize(); layout(); view.fit(true); cv.focus({ preventScroll: true }); say(`${spec.title}。${me === 'atk' ? '攻め手' : '守り手'}として戦います。`);
    const go = async () => { view.banner = { text: spec.title, en: `${G.q.atk.name} vs ${G.q.def.name}`, t: performance.now(), side: me }; B.audio.play('horagai', 0.7); if (me === 'atk') { busy = false; sel = next(); refresh(); look(); } else { await ai(); if (G.over) { busy = false; return finish(); } await cycle(); } };
    if (!U.prefs.btip) { tips(); const w = setInterval(() => { if (!U.isOpen()) { clearInterval(w); go(); } }, 120); } else go();
  });
})(window);
