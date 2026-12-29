/* 戦国風雲記: 雪の国の城・砦・町に、地図の雪と同じ加減で雪を積もらせる。
   雪の量は地図の描画（sengoku-map-gl.js の snow の式）と同じ材料——季節・北寄り・山らしさ・高さ——から、城のまわりの平均で決める。
   絵は屋根と地面だけを白くした「雪かぶり」を画布で一度だけ作って控える（白壁・石垣の立ち面・堀の水・軒の影は残す） */
(()=>{
'use strict';
const W=1672, H=941, LV=5, cl=(v,a,b)=>v<a?a:v>b?b:v, ss=(a,b,x)=>{ const t=cl((x-a)/(b-a),0,1); return t*t*(3-2*t); };
let F=null, R=null, tried=0, now=0, seasonNow=0; const memo=new Map(), coats=new WeakMap();
function read(im){ if (!im||!(im.naturalWidth||im.width)) return null; const c=document.createElement('canvas'); c.width=W/2; c.height=H/2|0; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0,c.width,c.height); return x.getImageData(0,0,c.width,c.height).data; }
function ready(){
  if (F&&R) return true; if (tried>3) return false; const A=ASSETS.img; if (!A.mapLayerField||!A.mapLayerRelief||!(A.mapLayerField.naturalWidth||A.mapLayerField.width)||!(A.mapLayerRelief.naturalWidth||A.mapLayerRelief.width)) return false;
  try{ F=read(A.mapLayerField); R=read(A.mapLayerRelief); }catch(_){ tried=9; F=R=null; } tried++; return !!(F&&R);
}
/* 地図の画素 (x,y) の地面が、雪でどれだけ白いか（0〜1）。s=季節の雪の強さ */
function cover(x,y,s){
  const i=((cl(y/2|0,0,(H/2|0)-1))*(W/2)+cl(x/2|0,0,W/2-1))*4; if (F[i]<129) return -1; // 海
  const u=x/W, v=y/H, n=ss(0,1,u*.75+(1-v)*.55-.28), mt=cl(F[i+1]/255*1.15,0,1), h=R[i+2]/255*2.4;
  return cl(Math.max(s*ss(.42,.86,n+h*.12)*mt*.86,s*ss(.62,.98,n)*(1-ss(.12,.5,mt))*.55),0,1);
}
/* 城のまわり（半径12画素）のうち、白さ。全体の平均と、白いほうの半分の平均の中ほどを取る（谷の城も、囲む山が白ければ雪をかぶる） */
function amount(x,y,s){
  if (!(s>0)||!ready()) return 0; const key=(x|0)+','+(y|0)+','+s; if (memo.has(key)) return memo.get(key);
  const a=[]; for (let dy=-12;dy<=12;dy+=3) for (let dx=-12;dx<=12;dx+=3) if (dx*dx+dy*dy<=150){ const c=cover(x+dx,y+dy,s); if (c>=0) a.push(c); }
  a.sort((p,q)=>q-p); const n=Math.max(1,a.length>>1); let t=0, u=0; a.forEach((v,i)=>{ u+=v; if (i<n) t+=v; }); t=(t/n+u/(a.length||1))/2; if (memo.size>4000) memo.clear();
  const r=cl(t/.62,0,1); memo.set(key,r); return r;
}
/* 雪かぶりの絵。色で面を見分ける: 青みの灰=瓦、土や草の色=地面 → 白く。明るい無彩色=白壁、暗い所=軒下、青=水 → そのまま */
function coat(im,lv){
  let set=coats.get(im); if (!set) coats.set(im,set=[]); if (set[lv]!==undefined) return set[lv]; const w=im.naturalWidth||im.width, h=im.naturalHeight||im.height, k=Math.pow(lv/LV,.8);
  const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0); let I; try{ I=x.getImageData(0,0,w,h); }catch(_){ return set[lv]=null; }
  const d=I.data, L=new Float32Array(w*h), r=Math.max(1,Math.round(w/85)); for (let i=0;i<L.length;i++) L[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)/255;
  const S=new Float64Array((w+1)*(h+1)); for (let y=0;y<h;y++){ let t=0; for (let X=0;X<w;X++){ t+=L[y*w+X]; S[(y+1)*(w+1)+X+1]=S[y*(w+1)+X+1]+t; } }
  const mean=(X,y)=>{ const a=Math.max(0,X-r),b=Math.min(w,X+r+1),p=Math.max(0,y-r),q=Math.min(h,y+r+1); return (S[q*(w+1)+b]-S[p*(w+1)+b]-S[q*(w+1)+a]+S[p*(w+1)+a])/((b-a)*(q-p)); };
  for (let y=0;y<h;y++) for (let X=0;X<w;X++){
    const i=y*w+X, j=i*4; if (d[j+3]<4) continue; const A=d[j]/255,G=d[j+1]/255,B=d[j+2]/255,l=L[i],mx=Math.max(A,G,B),sat=mx?(mx-Math.min(A,G,B))/mx:0,m=mean(X,y),lit=l-m;
    const water=ss(.05,.14,B-A)*ss(.32,.5,sat), tile=ss(-.035,.025,B-A)*(1-ss(.46,.60,l)), earth=ss(.05,.14,A-B)*ss(.20,.34,l), wall=ss(.60,.72,l)*(1-ss(.22,.34,sat)), red=ss(.14,.24,A-G)*ss(.5,.65,sat);
    const face=ss(-.05,.07,lit), sh=ss(.06,.17,l);
    let a=Math.max(tile*(.90+.10*face),earth*(.78+.22*face),.26+.54*face)*sh*(1-water)*(1-wall)*(1-red*.8); a*=k; if (a<=0) continue;
    const g=cl(.93+lit*.95+(m-.35)*.18,.60,1.03); d[j]=255*(A+(.925*g-A)*a); d[j+1]=255*(G+(.955*g-G)*a); d[j+2]=255*(B+(Math.min(1,.99*g+.02)-B)*a);
  }
  x.putImageData(I,0,0); return set[lv]=c;
}
/* 描く前に場所を伝え、描き終えたら off。その間に描いた絵だけが雪をかぶる */
function at(scene,x,y){ const G=window.SengokuMapGL; now=G&&G.ready?amount(x,y,seasonNow=scene._mapSeason()[0]):0; return now; } // 雪の無い控えの地図では積もらせない
function atWorld(scene,wx,wy){ const q=scene._mapPx(); return at(scene,(wx-q.x)/q.k,(wy-q.y)/q.k); }
const off=()=>{ now=0; }, img=im=>{ const lv=Math.round(now*LV); return lv>0&&im&&(im.naturalWidth||im.width)?coat(im,lv)||im:im; };
window.SengokuSnow={at,atWorld,off,img,amount,coat,LV,get now(){ return now; }};
})();
