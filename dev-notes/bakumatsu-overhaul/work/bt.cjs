const fs=require('fs');for(const f of ['fields','data','events','rules','battle'])require(process.cwd()+'/assets/bakumatsu/js/'+f+'.js');const B=globalThis.BAKU,R=B.rules,K=B.battle;
const S=R.newGame({scenario:'kyoto',faction:'satsuma',seed:3});
let t0=Date.now();
for(const f of Object.keys(B.FIELDS)){let o='';for(const [m,x] of [['1:1',1],['1.6:1',1.6],['.6:1',.6]]){let w=0,tn=0,la=0,ld=0,ill=0;for(let i=0;i<12;i++){const sea=B.FIELDS[f].sea&&i%2;const q={field:f,atk:{...R.force(S,'choshu',3000*x),foreign:!!sea},def:{...R.force(S,'aizu',3000),fort:1},me:'atk',weather:['clear','rain','snow','fog'][i%4],night:i%5==0,seed:i*97+5};const G=K.create(q);
 let n=60;const chk=()=>G.units.forEach(u=>{if(u.out)return;const t=G.map[u.r][u.c];const p=B.TERRAIN[t].pass;if(u.kind=='ship'?t!='w':(p=='blocked'||(p=='breakable'&&!(t=='G'&&u.side=='def'))))ill++});chk();
 while(!G.over&&n--){K.aiPrep(G);for(const u of K.aiOrder(G)){K.aiUnit(G,u);chk()}if(!G.over)K.endTurn(G)}const r=K.result(G);if(r.winner=='atk')w++;tn+=r.turns;la+=r.loss.atk;ld+=r.loss.def}o+=` | ${m} ${w}/12 t${(tn/12).toFixed(1)} L${(la/12).toFixed(2)}/${(ld/12).toFixed(2)}${ill?' ILLEGAL'+ill:''}`}console.log(f.padEnd(13),o)}
console.log(Date.now()-t0,'ms')
