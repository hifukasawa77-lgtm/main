require(process.cwd()+'/assets/bakumatsu/js/fields.js');const {FIELDS,TERRAIN}=globalThis.BAKU;
const nb=(r,c)=>r&1?[[r,c-1],[r,c+1],[r-1,c],[r-1,c+1],[r+1,c],[r+1,c+1]]:[[r,c-1],[r,c+1],[r-1,c-1],[r-1,c],[r+1,c-1],[r+1,c]];
for(const[k,f]of Object.entries(FIELDS)){if(f.m.length!=9||f.m.some(x=>x.length!=14))console.log('SIZE',k,f.m.map(x=>x.length).join());
 const at=(r,c)=>(f.m[r]||'')[c];const run=(s,ok)=>{const q=[s],d=new Map([[s+'',0]]);for(const p of q)for(const n of nb(...p)){if(!at(...n)||d.has(n+'')||!ok(at(...n)))continue;d.set(n+'',d.get(p+'')+1);q.push(n);}return d;};
 const land=c=>TERRAIN[c].cost<9;const D=run(f.a,f.sea?c=>c=='w':land),L=run(f.d,land);console.log(k,'a',at(...f.a),'d',at(...f.d),f.sea?'sea cells '+D.size:'dist '+D.get(f.d+''),'reach',D.size,L.size);}
