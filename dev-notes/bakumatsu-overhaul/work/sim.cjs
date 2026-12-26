const fs=require('fs');for(const f of ['fields','data','events','rules'])require(process.cwd()+'/assets/bakumatsu/js/'+f+'.js');const B=globalThis.BAKU,R=B.rules;
R.usePeople(new Function('window',fs.readFileSync('data.js','utf8')+';return GAME_DATA')({}).people);
function auto(q,S){const x=q.atk.troops*R.quality(q.atk)*(.75+R.rnd(S)*.5),y=q.def.troops*R.quality(q.def)*1.18*(.75+R.rnd(S)*.5);const w=x>y?'atk':'def',k=Math.min(x,y)/Math.max(x,y);return{winner:w,loss:{[w]:.12+.25*k,[w=='atk'?'def':'atk']:.45+.2*(1-k)}}}
function play(f,sc,seed,style,diff){const S=R.newGame({scenario:sc,faction:f,difficulty:diff||'normal',seed});let lost=0,def=0;const tr=[];
 while(!S.over){while(S.queue.length){const e=B.eventById[S.queue[0]];const q=R.eventSpec(S,e);let r=null;if(q&&R.rnd(S)<.7){r=auto(q,S);R.settle(S,q,r)}R.resolveEvent(S,e.id,Math.floor(R.rnd(S)*e.opts.length),r)}
  if(S.pending){def++;const q=R.defendSpec(S),r=auto(q,S);R.settle(S,q,r);if(r.winner=='atk')lost++}
  if(S.over)break;
  Object.keys(B.POSTS).forEach((k,i)=>{if(!S.post[k]&&S.roster[i])R.assign(S,k,S.roster.find(x=>!Object.values(S.post).includes(x)))});
  let g=12;while(S.ap>0&&g--){const l=[];const ms=R.mine(S);const push=(c,a,w)=>{if(R.can(S,c,a).ok)l.push([c,a,w])};
   push('farm',{},S.people<45?6:1);push('reform',{},2);push('drill',{},S.drill<50?2:.5);R.armory(S).forEach(x=>{if(!x.why&&x.w.power>(x.k=='weapon'?B.WEAPONS[S.weapon].power:x.k=='cannon'?B.CANNONS[S.cannon].power:0))push('arms',{k:x.k,i:x.i},5)});push('tax',{},S.gold<80&&S.people>45?3:0.1);push('court',{},1);
   ms.forEach(s=>{push('recruit',{site:s.id},style=='war'?2:.8);Object.keys(B.BUILDINGS).forEach(b=>push('build',{site:s.id,b},1.2))});
   if(S.roster.length<8){S.cand=S.cand||R.candidates(S);push('hire',{id:S.cand[0]},1)}
   R.others(S).slice(0,40).forEach(o=>{push('envoy',{f:o.id},S.rel[o.id]>10?.4:.05);push('secret',{f:o.id},2);push('ally',{f:o.id},3);push('submit',{f:o.id},style=='war'?6:1)});
   if(style=='war')R.targets(S).forEach(t=>{if(S.control[t.to]=='neutral')return;const n=Math.floor(S.garrison[t.from]*.8);const me=n*R.quality(R.force(S,S.faction,1)),en=S.garrison[t.to]*R.quality(R.force(S,S.control[t.to],1))*1.2;if(me>en*1.25&&n>300)push('invade',{...t,n},7)});
   if(!l.length)break;let t=R.rnd(S)*l.reduce((n,x)=>n+x[2],0),i=0;while(i<l.length-1&&(t-=l[i][2])>0)i++;const [c,a]=l[i];if(c=='invade'){const q=R.invade(S,a).spec;R.settle(S,q,auto(q,S))}else R.run(S,c,a)}
  if(S.turn%36==1)tr.push(`${S.year}:g${S.gold}/${R.budget(S).net} t${R.troopsOf(S,S.faction)} s${R.mine(S).length} m${S.modern|0} p${S.people|0} w${S.prestige|0}`);
  R.endMonth(S);for(const k in S)if(typeof S[k]=='number'&&!isFinite(S[k]))throw Error('NaN '+k);
  if(S.turn%20==0&&JSON.stringify(R.parse(JSON.parse(JSON.stringify(S))).garrison)!==JSON.stringify(S.garrison))throw Error('save')}
 return{f,sc,style,end:R.ending(S).id,over:S.over,sites:R.mine(S).length,score:R.score(S),def,lost,bos:!!S.flags.boshin,auth:S.auth|0,mom:S.moment|0,fd:S.foreignDependency|0,tr}}
module.exports={play,B,R};
if(require.main===module){for(const st of ['peace','war'])for(const f of ['bakufu','satsuma','choshu','saga','aizu','nagaoka','fukui']){const r=play(f,'blackships',11,st);console.log(st,f,r.end,r.over,'s'+r.sites,r.score,`def${r.def}/${r.lost}`,r.bos,r.auth,r.mom,'fd'+r.fd,'\n   ',r.tr.join(' | '))}
 const e={};let n=0;for(const sc of B.SCENARIOS)for(const f of sc.players)for(const st of ['peace','war']){const r=play(f,sc.id,n++*7+3,st);e[r.end]=(e[r.end]||0)+1}console.log(e)}
