/* 戦国風雲記: 川を「青い線」ではなく川らしく描く。上流は細く下流は広く、川幅も岸も揺らぎ、
   平野では川原と中州、山では細い谷川になる。形は地図の座標で一度だけ作って控え、毎回は塗るだけにする。
   道すじそのものは assets/js/sengoku-map-network.js（scripts/bake-sengoku-network.mjs）のまま */
(()=>{
'use strict';
const cl=(v,a,b)=>v<a?a:v>b?b:v, ss=(a,b,x)=>{ const t=cl((x-a)/(b-a),0,1); return t*t*(3-2*t); }, h1=n=>{ const s=Math.sin(n*127.1+31.7)*43758.5453; return s-Math.floor(s); };
const noise=(x,s)=>{ const i=Math.floor(x), f=x-i, u=f*f*(3-2*f); return h1(i+s*57.3)*(1-u)+h1(i+1+s*57.3)*u; }, YS=()=>MAP_VERTICAL_STRETCH;
const WIDTH=k=>.42+.33*k; // 河口での川幅（地図のカメラ座標）。k=川の大きさ 1〜3
/* 道すじをなめらかにつなぎ直し、細かく点を打つ。計算は画面と同じ縦横比（縦に伸ばした座標）で行う */
function resample(pts,step){
  const Y=YS(), P=pts.map(p=>[p[0],p[1]*Y]), o=[]; for (let i=0;i+1<P.length;i++){ const a=P[i-1]||P[i], b=P[i], c=P[i+1], d=P[i+2]||c, n=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step)); for (let j=0;j<n;j++){ const t=j/n, q=t*t, r=q*t; o.push([0,1].map(e=>.5*(2*b[e]+(c[e]-a[e])*t+(2*a[e]-5*b[e]+4*c[e]-d[e])*q+(3*b[e]-a[e]-3*c[e]+d[e])*r))); } } o.push(P[P.length-1]); return o;
}
function build(r,seed,q){
  const W=WIDTH(r.o.w), C=resample(r.pts,.7), n=C.length, Y=YS(), len=[0]; for (let i=1;i<n;i++) len.push(len[i-1]+Math.hypot(C[i][0]-C[i-1][0],C[i][1]-C[i-1][1])); const T=len[n-1]||1;
  const nor=A=>A.map((p,i)=>{ const a=A[Math.max(0,i-2)], b=A[Math.min(A.length-1,i+2)], x=b[0]-a[0], y=b[1]-a[1], l=Math.hypot(x,y)||1; return [-y/l,x/l]; });
  let N=nor(C); const P=C.map((p,i)=>{ const e=ss(0,W*5,Math.min(len[i],T-len[i])), m=((noise(len[i]/(W*4.6),seed)-.5)*2.5+(noise(len[i]/(W*1.9),seed+9)-.5)*.62)*W*e; return [p[0]+N[i][0]*m,p[1]+N[i][1]*m]; }); N=nor(P); // 小さな蛇行
  const flat=P.map(p=>1-ss(25,95,SengokuBuild.steep((p[0]-q.x)/q.k,(p[1]/Y-q.y)/q.k))), half=P.map((_,i)=>W/2*(.34+.66*Math.pow(len[i]/T,.6))*(.58+.84*noise(len[i]/(W*2.7),seed+3)));
  const bend=P.map((_,i)=>{ const a=N[Math.max(0,i-5)], b=N[Math.min(n-1,i+5)]; return cl((a[0]*b[1]-a[1]*b[0])*2.2,-1,1); }); // ＋なら進む向きの右へ曲がる
  const line=(L,R,st)=>{ const p=new Path2D(), v=(i,d)=>[P[i][0]+N[i][0]*d,(P[i][1]+N[i][1]*d)/Y]; let on=0; const go=(i,d)=>{ const a=v(i,d); p[on++?'lineTo':'moveTo'](a[0],a[1]); }; for (let i=0;i<n-1;i+=st) go(i,L(i)); go(n-1,L(n-1)); go(n-1,R(n-1)); for (let i=(Math.ceil((n-1)/st)-1)*st;i>=0;i-=st) go(i,R(i)); p.closePath(); return p; };
  const ring=(L,R)=>[line(L,R,1),line(L,R,4)]; // 寄った時の細かい形と、引いた時の軽い形
  const edge=(i,s)=>half[i]*(1+.55*(noise(len[i]/(W*.95),seed+(s>0?11:23))-.5)), taper=i=>ss(0,W*5,len[i])*ss(0,W*4,T-len[i]), sand=(i,s)=>edge(i,s)+W*taper(i)*(.05+flat[i]*(.06+1.05*Math.pow(noise(len[i]/(W*2.4),seed+(s>0?31:47)),2.1)+.5*Math.max(0,s*bend[i]))+.10*noise(len[i]/(W*.6),seed+(s>0?37:41)));
  const o={W,flat,bank:ring(i=>sand(i,1),i=>-sand(i,-1)),damp:ring(i=>sand(i,1)+W*taper(i)*(.35+.5*noise(len[i]/(W*2),seed+61)),i=>-sand(i,-1)-W*taper(i)*(.35+.5*noise(len[i]/(W*2),seed+67))),water:ring(i=>edge(i,1),i=>-edge(i,-1)),mid:ring(i=>edge(i,1)*.70-bend[i]*half[i]*.16,i=>-edge(i,-1)*.70-bend[i]*half[i]*.16),deep:ring(i=>half[i]*(.40*noise(len[i]/(W*3),seed+71)+.02-.34*bend[i]),i=>-half[i]*(.40*noise(len[i]/(W*3),seed+79)+.02+.34*bend[i])),lip:new Path2D(),flow:[],bars:new Path2D(),n:0};
  P.forEach((c,i)=>{ const s=N[i][1]>0?-1:1, d=s*edge(i,s); o.lip[i&&s===o.s?'lineTo':'moveTo'](c[0]+N[i][0]*d,(c[1]+N[i][1]*d)/Y); o.s=s; }); // 日の当たらない側の岸の影
  for (const f of [-.42,.05,.46]){ const p=new Path2D(); P.forEach((c,i)=>{ const d=half[i]*(f+.22*(noise(len[i]/(W*2),seed+f*50)-.5)); p[i?'lineTo':'moveTo'](c[0]+N[i][0]*d,(c[1]+N[i][1]*d)/Y); }); o.flow.push(p); }
  /* 中州と、曲がりの内側の寄り州 */
  for (let at=W*5,j=0;at<T-W*7;j++){ const i=len.findIndex(v=>v>=at), L=W*(1.6+2.6*h1(seed*7+j)); if (flat[i]>.6&&len[i]/T>.22&&h1(seed*13+j)<.62){ const k0=[], side=Math.abs(bend[i])>.22?Math.sign(bend[i])*.62:(h1(seed+j*3)-.5)*.6; for (let k=i;k<n&&len[k]<=at+L;k++) k0.push(k); if (k0.length>3){ const g=(k,s)=>{ const u=(len[k]-at)/L, w=half[k]*.34*Math.pow(Math.sin(Math.PI*cl(u,0,1)),.8)*(.7+.6*noise(len[k]/(W*.7),seed+s*5+90)), d=half[k]*side+s*w; return [P[k][0]+N[k][0]*d,(P[k][1]+N[k][1]*d)/Y]; }; k0.forEach((k,m)=>{ const v=g(k,1); o.bars[m?'lineTo':'moveTo'](v[0],v[1]); }); k0.reverse().forEach(k=>{ const v=g(k,-1); o.bars.lineTo(v[0],v[1]); }); o.bars.closePath(); o.n++; } } at+=L+W*(3+9*h1(seed*3+j)); }
  const m=P[n>>1]; o.at=[(m[0]-q.x)/q.k,(m[1]/Y-q.y)/q.k]; const w0=half.slice(0,Math.max(3,n*.12|0)), w1=half.slice(-Math.max(3,n*.12|0)), av=v=>v.reduce((a,b)=>a+b,0)/v.length; o.grow=av(w1)/av(w0); o.vary=Math.max(...half)/Math.min(...half); return o;
}
/* 川原の小石 */
let stones=null;
function pebbles(ctx){
  if (!stones){ const c=document.createElement('canvas'); c.width=c.height=160; const x=c.getContext('2d'); for (let i=0;i<900;i++){ const r=.8+h1(i)*2.6, l=h1(i+5000), X=h1(i+1000)*160, Y=h1(i+2000)*160; for (const [a,b] of [[0,0],[160,0],[-160,0],[0,160],[0,-160]]){ x.fillStyle=l<.5?'rgba(70,64,48,'+(.16+l*.4)+')':'rgba(240,234,212,'+(l-.3)*.6+')'; x.beginPath(); x.ellipse(X+a,Y+b,r*1.3,r*.8,h1(i+3000)*3,0,7); x.fill(); } } stones=c; }
  const p=ctx.createPattern(stones,'repeat'); if (p&&p.setTransform) p.setTransform(new DOMMatrix([.022,0,0,.022/YS(),0,0])); return p;
}
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)), rgba=(c,a)=>'rgba('+c.join()+','+a+')';
/* ctx は画面座標。list は見せる川（MapScene._networkLayer の rivers） */
function draw(ctx,scene,list,now,still){
  const z=scene.cam.zoom, C=MAP.clip, a=scene._screenToWorld(C.x-20,C.y-20), b=scene._screenToWorld(C.x+C.w+20,C.y+C.h+20), q=scene._mapPx(), s=scene._mapSeason()[0], see=list.filter(r=>!(r.box[2]<a.x||r.box[0]>b.x||r.box[3]<a.y||r.box[1]>b.y)); if (!see.length) return 0;
  ctx.save(); scene._camApply(ctx); ctx.lineCap='round'; ctx.lineJoin='round'; const near=ss(2.2,4.6,z), D=z<10?1:0;
  const V=see.map(r=>{ const g=r.river||(r.river=build(r,h1(r.o.p[0][0]+r.o.p[0][1]*3)*997|0,q)); return {r,g,snow:s>0&&window.SengokuSnow&&window.SengokuMapGL&&window.SengokuMapGL.ready?SengokuSnow.amount(g.at[0],g.at[1],s):0}; });
  const each=f=>V.forEach(f);
  if (near<1){ ctx.globalAlpha=1-near*.6; each(({r})=>{ ctx.strokeStyle='#4c6f68'; ctx.lineWidth=(.45+r.o.w*.42)/Math.max(.7,Math.min(z,2.2)); ctx.stroke(r.path); }); ctx.globalAlpha=1; }
  if (near>0){ ctx.globalAlpha=near;
    if (z>4) each(({g,snow})=>{ ctx.fillStyle=rgba(mix([66,86,44],[150,164,170],snow),.20); ctx.fill(g.damp[D]); });                                    // 湿った川べりの草
    each(({g,snow})=>{ const c=mix([168,158,120],[222,230,236],snow*.85); ctx.fillStyle=rgba(c,.66); ctx.fill(g.bank[D]); if (z>6){ ctx.strokeStyle=rgba(c,.26); ctx.lineWidth=g.W*.28; ctx.stroke(g.bank[D]); } });
    if (z>7){ ctx.fillStyle=pebbles(ctx); each(({g})=>ctx.fill(g.bank[D])); } // 川原
    each(({g})=>{ ctx.fillStyle='#8b9f86'; ctx.fill(g.water[D]); });                                                                          // 浅瀬
    each(({g})=>{ ctx.fillStyle='rgba(76,112,100,.80)'; ctx.fill(g.mid[D]); }); if (z>5) each(({g})=>{ ctx.fillStyle='rgba(38,74,74,.62)'; ctx.fill(g.deep[D]); }); // 深み
    if (z>5) each(({g,snow})=>{ ctx.fillStyle=rgba(mix([188,178,138],[228,235,240],snow*.85),.92); ctx.fill(g.bars); if (z>7){ ctx.fillStyle=pebbles(ctx); ctx.fill(g.bars); } ctx.strokeStyle='rgba(120,150,138,.55)'; ctx.lineWidth=g.W*.05; ctx.stroke(g.bars); });
    if (z>5) each(({g})=>{ ctx.strokeStyle='rgba(28,40,30,.30)'; ctx.lineWidth=g.W*.07; ctx.stroke(g.lip); });
    if (z>7){ const t=still?0:now/1000; each(({g})=>{ g.flow.forEach((p,i)=>{ const u=g.W; ctx.setLineDash([u*(.5+i*.3),u*(1.9+i*.7),u*.3,u*2.6]); ctx.lineDashOffset=-t*u*(.42+i*.12); ctx.strokeStyle='rgba(232,244,240,'+(.30-.05*i)+')'; ctx.lineWidth=u*.035; ctx.stroke(p); }); }); ctx.setLineDash([]); } // 流れのきらめき
  }
  ctx.restore(); return V.length;
}
window.SengokuRiver={draw,build,WIDTH};
})();
