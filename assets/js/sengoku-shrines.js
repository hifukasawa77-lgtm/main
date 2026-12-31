/* 戦国風雲記: 神社と寺の絵を、地図の地面へ溶かす（窓の中の大きな絵は、もとのまま）。
   絵のまわりの芝は色を捨てて陰影だけにし（下の地面の色が透けるので、山でも平野でも、季節が変わっても合う）、木は地図の森の色へ、
   建物は日差しの色を少し落とし、ふちは丸く消す。検査は verify-sengoku-landmarks.mjs */
(()=>{
'use strict';
const cl=(v,a,b)=>v<a?a:v>b?b:v, ss=(a,b,x)=>{ const t=cl((x-a)/(b-a),0,1); return t*t*(3-2*t); }, memo=new WeakMap(), SZ=560;
/* 箱ぼかしを、足し込みの表で一度に */
function blur(L,w,h,r){ const S=new Float64Array((w+1)*(h+1)), o=new Float32Array(w*h); for (let y=0;y<h;y++){ let t=0; for (let x=0;x<w;x++){ t+=L[y*w+x]; S[(y+1)*(w+1)+x+1]=S[y*(w+1)+x+1]+t; } } const n=(2*r+1)**2;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++){ const a=Math.max(0,x-r),b=Math.min(w,x+r+1),p=Math.max(0,y-r),q=Math.min(h,y+r+1); o[y*w+x]=(S[q*(w+1)+b]-S[p*(w+1)+b]-S[q*(w+1)+a]+S[p*(w+1)+a])/n; } return o; } // 絵の外は 0 と数える
function img(im,sea){ // sea=海に建つ絵。色だけを合わせ、ふちは消さない
  const W0=im&&(im.naturalWidth||im.width); if (!W0) return im; if (memo.has(im)) return memo.get(im);
  const w=Math.min(SZ,W0), h=Math.round(w*(im.naturalHeight||im.height)/W0), c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high'; x.drawImage(im,0,0,w,h);
  let I; try{ I=x.getImageData(0,0,w,h); }catch(_){ memo.set(im,im); return im; }
  const d=I.data, N=w*h, A=new Float32Array(N), G=new Float32Array(N), L=new Float32Array(N);
  for (let i=0;i<N;i++){ const j=i*4, a=d[j+3]/255; A[i]=a; L[i]=d[j]*.3+d[j+1]*.59+d[j+2]*.11; G[i]=ss(3,16,d[j+1]-Math.max(d[j]*.96,d[j+2])); }
  const mL=blur(L.map((v,i)=>v*A[i]*G[i]),w,h,5), mG=blur(G.map((v,i)=>v*A[i]),w,h,5), inn=blur(A,w,h,Math.round(w*.055));
  for (let i=0;i<N;i++){ const j=i*4; if (!d[j+3]) continue; const l=L[i], g=G[i], edge=sea?1:ss(.40,.86,inn[i]);
    const lawn=sea?0:g*ss(58,82,mL[i]/Math.max(.05,mG[i])), t=g?[l*.86+14,l*1.02+20,l*.66+13]:0, k=g*.72, b=(1-g)*.22;
    let R=d[j], Q=d[j+1], B=d[j+2]; if (g){ R+=(t[0]-R)*k; Q+=(t[1]-Q)*k; B+=(t[2]-B)*k; } if (b){ R+=(l*1.0-R)*b; Q+=(l*1.0-Q)*b; B+=(l*.93-B)*b; } const dim=1-.08*(1-g);
    const sh=l<78, sa=sh?(78-l)/78*.75:Math.min(.16,(l-78)/140*.3), C=sh?[24,33,24]:[190,202,150], a=(1-lawn)+sa*lawn;
    if (a<=0){ d[j+3]=0; continue; } d[j]=(R*dim*(1-lawn)+C[0]*sa*lawn)/a; d[j+1]=(Q*dim*(1-lawn)+C[1]*sa*lawn)/a; d[j+2]=(B*dim*(1-lawn)+C[2]*sa*lawn)/a; d[j+3]*=a*edge; }
  x.putImageData(I,0,0); c.of=im; memo.set(im,c); return c;
}
window.SengokuShrines={img};
})();
