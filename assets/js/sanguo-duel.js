/*
 * 三国志・天下三分 — 手を選ぶ一騎打ち
 *
 * 三すくみ: 猛攻 ＞ 奇手 ＞ 返し ＞ 猛攻。敵の気配（当たるとは限らない）を読んで手を選ぶ。
 * 勝った側の一撃は武力の差で重くなる。同じ手なら武力の勝負。闘気が満ちると「一閃」を放てる（返しで半減できる）。
 * 自軍の将が戦うときだけ使う。決着の後始末（討死・負傷・士気）は本体の bDuelApply() のまま。
 */
window.SanguoDuel=function(G){
  'use strict';
  const {clamp,HP}=G,X={},MAX=X.MAX=8;
  const MOVE=X.MOVE={
    atk:{jp:'猛攻',en:'ONSLAUGHT',beats:'feint',d:'奇手に勝つ',tell:['馬腹を蹴り、得物を振りかぶった','raises the blade high']},
    feint:{jp:'奇手',en:'FEINT',beats:'parry',d:'返しに勝つ',tell:['手綱を引き、横へ回りこむ','circles to the side']},
    parry:{jp:'返し',en:'PARRY',beats:'atk',d:'猛攻に勝つ',tell:['構えを低くし、こちらを待っている','waits, guard held low']},
    burst:{jp:'一閃',en:'DEATHBLOW',beats:'',d:'闘気100で放つ必殺',tell:['全身から闘気が立ちのぼる','burns with fury']}
  },KEYS=['atk','feint','parry'];
  const pick=a=>a[Math.random()*a.length|0];
  // 敵の手。武勇の将ほど攻め、知恵のある将ほど奇手を好む
  function foeMove(D){const f=D.m.foe;if(D.m.ki[f]>=100)return 'burst';const st=D[f].st,w={atk:1+Math.max(0,st.bu-60)/45,feint:1+Math.max(0,st.chi-45)/55,parry:1.15+(D.m.ki[D.m.me]>=100?1.8:0)};let r=Math.random()*(w.atk+w.feint+w.parry);for(const k of KEYS)if((r-=w[k])<0)return k;return 'atk';}
  // 気配が本当である見込み。武と知で勝るほど読める
  X.insight=D=>{const a=D[D.m.me].st,b=D[D.m.foe].st;return clamp(.44+((a.bu+a.chi)-(b.bu+b.chi))/420,.36,.62);};
  function ready(D){const m=D.m;m.foeMove=foeMove(D);m.tell=m.foeMove==='burst'?'burst':Math.random()<X.insight(D)?m.foeMove:pick(KEYS.filter(k=>k!==m.foeMove));}
  function next(D){ready(D);D.phase='choose';D.t=0;X.sync();}
  X.begin=(D,me)=>{const g=s=>Math.round(clamp(20+(s.gauge||0)*.4,0,70));D.m={me,foe:me==='a'?'d':'a',ki:{a:g(D.a),d:g(D.d)},foeMove:null,tell:null,last:null};
    D.res=Object.assign({},D.res,{exchanges:[],winner:null,loser:null,draw:true,death:false,aHp:HP,dHp:HP});};
  X.next=next;
  function blow(D,w,mul){const l=w==='a'?'d':'a',a=D[w].st.bu,b=D[l].st.bu;return clamp((19+(a-b)*.32+Math.random()*11)*mul,6,58);}
  // 1合ぶんの勝負。mv=自分の手
  X.fight=(D,mv)=>{
    const m=D.m,R=D.res;if(!m||!MOVE[mv]||(mv==='burst'&&m.ki[m.me]<100))return false;
    if(!m.foeMove)m.foeMove=foeMove(D);
    const mine=mv,his=m.foeMove,hp={a:R.aHp,d:R.dHp};let who,dmg,note='';
    const hit=(w,k)=>{who=w;dmg=blow(D,w,k);const l=w==='a'?'d':'a';hp[l]=Math.max(0,hp[l]-dmg);};
    if(mine==='burst'||his==='burst'){
      if(mine==='burst'&&his==='burst'){hit(m.me,1);const first=dmg;hit(m.foe,1);dmg=Math.max(dmg,first);if(hp.a<=0&&hp.d<=0)hp[D.a.st.bu>=D.d.st.bu?'a':'d']=1;note='相打ち / BOTH STRIKE';}
      else{const w=mine==='burst'?m.me:m.foe,g=(mine==='burst'?his:mine)==='parry';hit(w,g?.9:1.9);note=g?'一閃を受け流す / Deflected':'一閃！ / DEATHBLOW!';}
    }else if(MOVE[mine].beats===his){hit(m.me,1.12);note='読み勝った / Outplayed!';}
    else if(MOVE[his].beats===mine){hit(m.foe,1.12);note='読まれた / Read!';}
    else{const a=D.a.st.bu*(.8+Math.random()*.4)+((D.a.morale||50)-50)/10,d=D.d.st.bu*(.8+Math.random()*.4)+((D.d.morale||50)-50)/10;hit(a>=d?'a':'d',.62);note='力と力 / Strength decides';}
    const l=who==='a'?'d':'a';
    if(mine==='burst')m.ki[m.me]=0;else m.ki[m.me]=clamp(m.ki[m.me]+16,0,100);
    if(his==='burst')m.ki[m.foe]=0;else m.ki[m.foe]=clamp(m.ki[m.foe]+16,0,100);
    if((l===m.me?mine:his)!=='burst')m.ki[l]=clamp(m.ki[l]+14,0,100);
    m.last={mine,his,who,dmg,note};m.foeMove=null;
    R.aHp=hp.a;R.dHp=hp.d;R.exchanges.push({who,dmg,aHp:hp.a,dHp:hp.d});
    if(hp.a<=0||hp.d<=0){R.draw=false;R.winner=hp.a>0?D.a:D.d;R.loser=hp.a>0?D.d:D.a;R.death=Math.random()<G.deathBase+Math.abs(hp.a-hp.d)/G.marginDiv;}
    return true;};
  X.done=D=>!!D.res.winner||D.res.exchanges.length>=MAX;
  X.pick=mv=>{const D=G.duel();if(!D||!D.m||D.phase!=='choose'||!X.fight(D,mv))return false;
    D.exIdx=D.res.exchanges.length-1;D.phase='clash';D.t=0;D.slashT=0;D.slashWho=D.m.last.who;const big=D.m.last.mine==='burst'||D.m.last.his==='burst'||D.m.last.dmg>30;D.shake=big?1:.4;G.sfx('slash');if(big)G.sfx('big');X.sync();return true;};
  // 残りを任せる（自分の手は気配どおりに読む）
  X.auto=D=>{while(!X.done(D)){const m=D.m;if(!m.foeMove)ready(D);X.fight(D,m.ki[m.me]>=100?'burst':m.tell==='burst'?'parry':KEYS.find(k=>MOVE[k].beats===m.tell)||'parry');}D.exIdx=D.res.exchanges.length-1;};
  X.retreat=()=>{const D=G.duel();if(!D||!D.m||D.phase!=='choose')return false;D.res.draw=false;D.res.winner=D[D.m.foe];D.res.loser=D[D.m.me];D.res.death=false;D.res.fled=true;D.phase='result';D.t=0;X.sync();return true;};
  // 打ち合いの演出が終わったら呼ぶ
  X.after=D=>{if(X.done(D)){D.phase='result';D.t=0;D.flash=D.res.death?1:0;X.sync();}else next(D);};
  X.key=k=>{const D=G.duel();if(!D||!D.m||D.phase!=='choose')return false;const mv={1:'atk',2:'feint',3:'parry',4:'burst'}[k];if(mv)return X.pick(mv);if(k==='0'){G.skip();return true;}return false;};
  const el=document.getElementById('duelPanel');
  X.sync=()=>{const D=G.duel(),on=!!(D&&D.m&&D.phase==='choose');el.classList.toggle('hidden',!on);if(!on){el.replaceChildren();return;}
    const m=D.m,T=MOVE[m.tell],foe=m.foe==='a'?D.aName:D.dName,ki=m.ki[m.me];
    el.innerHTML=`<div class="dpTell"><b></b><small>${T.tell[1]} — 気配の確かさ / READ <b>${Math.round((m.tell==='burst'?1:X.insight(D))*100)}%</b></small></div><div class="dpMoves">${['atk','feint','parry','burst'].map((k,i)=>`<button type="button" data-mv="${k}" class="${k==='burst'?'burst':''}${k==='burst'&&ki>=100?' ready':''}"${k==='burst'&&ki<100?' disabled':''}><b>${MOVE[k].jp}</b><small>${MOVE[k].en}</small><span>${k==='burst'&&ki<100?`闘気 ${ki}/100`:MOVE[k].d}</span><i>${i+1}</i></button>`).join('')}</div><div class="dpSub"><span>猛攻 ＞ 奇手 ＞ 返し ＞ 猛攻　／　一閃は返しで半減</span><button type="button" data-mv="auto">任せる / AUTO</button><button type="button" data-mv="flee">退く / RETREAT</button></div>`;
    el.querySelector('.dpTell>b').textContent=`${foe}、${T.tell[0]}`;};
  el.addEventListener('click',e=>{const b=e.target.closest('button[data-mv]');if(!b)return;const k=b.dataset.mv;if(k==='auto')G.skip();else if(k==='flee')X.retreat();else X.pick(k);});
  return X;
};
