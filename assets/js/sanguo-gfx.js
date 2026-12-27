/*
 * 三国志・天下三分 — 描画（全国地図と戦場）
 *
 * 規則には触らない。ゲーム本体から「いまの盤面」を受け取って描くだけ。
 * 画像が1枚も読めなくても例外を出さず、本体側の従来の描き方へ戻れるように ready() で状態を返す。
 */
window.SanguoGfx=(()=>{
  'use strict';
  const DIR='assets/sanguo/art/',V='?v=1',TAU=Math.PI*2,errors=[];
  const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  const reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);
  const img={};
  function pic(n){if(!img[n]){const im=new Image();im.onerror=()=>errors.push('画像 '+n);im.src=DIR+n+'.webp'+V;img[n]=im;}return img[n];}
  const ok=im=>!!(im&&im.complete&&im.naturalWidth);
  const cv=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;};
  function srnd(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;};
  const rgb=h=>{const m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h||'');return m?[1,2,3].map(i=>parseInt(m[i],16)):[150,150,150];};
  const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`,mix=(c,d,t)=>c.map((v,i)=>v+(d[i]-v)*t);
  const FONT='"Yu Mincho","Hiragino Mincho ProN","Noto Serif JP",serif',SANS='"Yu Gothic",Meiryo,system-ui,sans-serif';
  // やわらかい筆先（霧・土煙・森の縁などに使い回す）
  const brush={};
  function soft(hard){const k=hard;if(brush[k])return brush[k];const c=cv(64,64),g=c.getContext('2d'),r=g.createRadialGradient(32,32,32*hard,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return brush[k]=c;}
  const tinted={};
  function softTint(col,hard=0){const k=col+hard;if(tinted[k])return tinted[k];const c=cv(64,64),g=c.getContext('2d');g.drawImage(soft(hard),0,0);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,64,64);return tinted[k]=c;}
  function round(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

  // ---------- 旗 ----------
  // 布は縦に細かく刻み、列ごとに上下へずらしてはためかせる。文字も布と一緒に揺れる
  const flags={};
  function flagTex(col,ch,dir=1){const k=col+ch+dir;if(flags[k])return flags[k];const c=cv(96,72),g=c.getContext('2d'),b=rgb(col);
    const gr=g.createLinearGradient(0,0,0,72);gr.addColorStop(0,rgba(mix(b,[255,255,255],.18),1));gr.addColorStop(.5,rgba(b,1));gr.addColorStop(1,rgba(mix(b,[0,0,0],.38),1));
    g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.lineTo(96,3);g.lineTo(88,14);g.lineTo(96,24);g.lineTo(86,36);g.lineTo(96,48);g.lineTo(88,58);g.lineTo(96,69);g.lineTo(0,72);g.closePath();g.fill();
    g.strokeStyle='rgba(247,223,158,.9)';g.lineWidth=3;g.strokeRect(3,4,76,64);
    g.fillStyle='#fff6df';g.font=`700 48px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=4;if(dir<0){g.translate(84,0);g.scale(-1,1);}g.fillText(ch,42,38);return flags[k]=c;}
  function flag(g,x,y,h,col,ch,t,dir=1,seed=0){   // x,y = 竿の根元 / h = 竿の高さ
    const f=flagTex(col,ch,dir),w=h*.62,fh=w*.75,n=12;
    g.save();g.translate(x,y);
    g.strokeStyle='rgba(20,14,8,.9)';g.lineWidth=Math.max(2,h*.05);g.beginPath();g.moveTo(0,0);g.lineTo(0,-h);g.stroke();
    g.strokeStyle='#c9a45c';g.lineWidth=Math.max(1,h*.025);g.beginPath();g.moveTo(0,0);g.lineTo(0,-h);g.stroke();
    g.fillStyle='#f0d08a';g.beginPath();g.arc(0,-h,Math.max(1.5,h*.035),0,TAU);g.fill();
    for(let i=0;i<n;i++){const u=i/n,dy=Math.sin(t*4.2-u*5+seed)*fh*.13*u,sh=Math.cos(t*4.2-u*5+seed)*u;
      g.save();if(dir<0)g.scale(-1,1);g.drawImage(f,u*96,0,96/n+.6,72,u*w,-h+1+dy,w/n+.8,fh);
      g.globalAlpha=Math.abs(sh)*.22;g.fillStyle=sh>0?'#fff':'#000';if(u<.88)g.fillRect(u*w,-h+1+dy,w/n+.5,fh);g.restore();}
    g.restore();}

  // ---------- 全国地図 ----------
  const MW=1774,MH=887;                       // 都市の座標は比率なので、換算の基準は元の絵の大きさで固定する
  const CITY_ART={luo_yang:'city-l',chang_an:'city-l',ye:'city-l',xu_chang:'city-l',cheng_du:'city-l',jian_ye:'city-l',han_zhong:'city-g',zi_tong:'city-g'};
  let prov=null,terrCv=null,terrKey='',cloud=null,mapScaled=null,mapKey='';
  ['map-hd','provinces','city-l','city-m','city-g'].forEach(pic);
  function provinces(){
    if(prov!==null)return prov;if(!ok(pic('provinces')))return null;
    try{const c=cv(MW,MH),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(img.provinces,0,0,MW,MH);const d=g.getImageData(0,0,MW,MH).data,o=new Uint8Array(MW*MH);for(let i=0;i<o.length;i++)o[i]=Math.round(d[i*4]/5);prov=o;}
    catch(e){errors.push('州境 '+e.message);prov=false;}   // file:// で開くと画素を読めない
    return prov;}
  // 州ごとの色。縁ほど濃く、勢力が変わる境目だけを太い線で残す
  function territory(cities,facs){
    const p=provinces();if(!p)return null;const key=cities.map(c=>c.owner).join();if(key===terrKey)return terrCv;
    const own=[-1],cols=[[0,0,0]],fid={};let n=0;
    cities.forEach((c,i)=>{if(!(c.owner in fid))fid[c.owner]=n++;own[i+1]=fid[c.owner];const f=facs[c.owner];cols[i+1]=rgb(f&&f.color);});
    const c=terrCv||cv(MW,MH),g=c.getContext('2d'),I=g.createImageData(MW,MH),D=I.data;
    const at=(x,y)=>x<0||y<0||x>=MW||y>=MH?-1:own[p[y*MW+x]];
    const R=[3,7,12,18];
    for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const i=y*MW+x,q=p[i];if(!q)continue;const o=own[q],col=cols[q];
      let a=.25,edge=0;
      for(let k=0;k<4;k++){const r=R[k];if(at(x+r,y)!==o||at(x-r,y)!==o||at(x,y+r)!==o||at(x,y-r)!==o){edge=4-k;break;}}
      a+=edge*.085;let l=0;
      if(at(x+1,y)!==o||at(x-1,y)!==o||at(x,y+1)!==o||at(x,y-1)!==o){a=.95;l=.35;}
      else if(edge<3&&(p[i+1]!==q||p[i+MW]!==q)){a=.42;l=.5;}
      D[i*4]=col[0]+(255-col[0])*l;D[i*4+1]=col[1]+(246-col[1])*l;D[i*4+2]=col[2]+(220-col[2])*l;D[i*4+3]=a*255;}
    g.putImageData(I,0,0);terrCv=c;terrKey=key;return c;}
  function clouds(){if(cloud)return cloud;const r=srnd(11),c=cv(1024,512),g=c.getContext('2d');
    for(let i=0;i<15;i++){const cx=r()*1024,cy=r()*512,s=60+r()*120;for(let k=0;k<26;k++){const x=cx+(r()-.5)*s*2.4,y=cy+(r()-.5)*s*.7,q=s*(.35+r()*.5);g.globalAlpha=.1+r()*.1;
      for(const ox of [-1024,0,1024])for(const oy of [-512,0,512])if(x+ox>-q&&x+ox<1024+q&&y+oy>-q&&y+oy<512+q)g.drawImage(soft(0),x+ox-q,y+oy-q*.7,q*2,q*1.4);}}
    return cloud=c;}
  // 街道は少したわませる（両端の都市の組で決まるので毎回同じ形）
  function road(a,b){const h=hash(a.id<b.id?a.id+b.id:b.id+a.id),k=((h%200)/100-1)*.16*(a.id<b.id?1:-1);const mx=(a.x+b.x)/2*MW,my=(a.y+b.y)/2*MH,dx=(b.x-a.x)*MW,dy=(b.y-a.y)*MH;return [mx-dy*k,my+dx*k];}
  function roadPt(a,b,u){const m=road(a,b),v=1-u;return [v*v*a.x*MW+2*v*u*m[0]+u*u*b.x*MW,v*v*a.y*MH+2*v*u*m[1]+u*u*b.y*MH];}
  const citySize=v=>clamp(56*Math.pow(v.s,.78),32,140);
  function mapReady(){return ok(pic('map-hd'));}
  function map(g,o){
    const {v,w,h,t,cities,facs,sel,me,season,weather,marches,hover,targets}=o,X=x=>v.x+x*v.s,Y=y=>v.y+y*v.s,W=MW*v.s,H=MH*v.s;
    g.fillStyle='#0c141b';g.fillRect(0,0,w,h);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    // 拡大率が変わらない間は、縮めた地図を使い回す（毎回 3548px から縮めない）
    const d=o.dpr||1,mk=(W*d|0)+'x'+(H*d|0);
    if(W*d<3300){if(mapKey!==mk&&!o.moving){mapScaled=cv(W*d,H*d);const q=mapScaled.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(img['map-hd'],0,0,mapScaled.width,mapScaled.height);mapKey=mk;}g.drawImage(mapKey===mk?mapScaled:img['map-hd'],v.x,v.y,W,H);}
    else g.drawImage(img['map-hd'],v.x,v.y,W,H);
    // 季節の光
    g.save();g.beginPath();g.rect(v.x,v.y,W,H);g.clip();
    g.globalCompositeOperation='multiply';g.fillStyle=season==='harvest'?'#f0cfa2':'#dfead2';g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';
    const T=territory(cities,facs);if(T){g.globalAlpha=.92;g.drawImage(T,v.x,v.y,W,H);g.globalAlpha=1;}
    // 海のきらめき
    if(o.motion){g.fillStyle='rgba(214,236,255,.5)';for(let i=0;i<90;i++){const r=srnd(i*7+3),x=(.7+r()*.3)*MW,y=r()*MH,ph=Math.sin(t*(.6+r())+r()*9);if(ph<.55||(prov&&prov[(y|0)*MW+(x|0)]))continue;if(x<1300&&y<760)continue;g.globalAlpha=(ph-.55)*1.1;g.fillRect(X(x),Y(y),(3+r()*6)*v.s,Math.max(1,1.1*v.s));}g.globalAlpha=1;}
    const byId={};cities.forEach(c=>byId[c.id]=c);
    // 街道
    g.lineCap='round';
    const path=(a,b)=>{const m=road(a,b);g.beginPath();g.moveTo(X(a.x*MW),Y(a.y*MH));g.quadraticCurveTo(X(m[0]),Y(m[1]),X(b.x*MW),Y(b.y*MH));};
    for(const [col,wd] of [['rgba(24,15,6,.5)',5.2],['rgba(214,184,128,.78)',2.5]]){g.strokeStyle=col;g.lineWidth=Math.max(wd*.5,wd*Math.pow(v.s,.8));cities.forEach(a=>a.neighbors.forEach(n=>{const b=byId[n];if(b&&a.id<b.id){path(a,b);g.stroke();}}));}
    const S=byId[sel];
    if(S&&targets)targets.forEach(({id,kind})=>{const b=byId[id];if(!b)return;g.save();g.strokeStyle=kind==='foe'?'rgba(255,122,96,.95)':kind==='own'?'rgba(150,226,205,.9)':'rgba(170,196,235,.8)';g.lineWidth=Math.max(2,3.2*v.s);g.setLineDash([10*v.s,9*v.s]);g.lineDashOffset=-t*26*v.s;path(S,b);g.stroke();g.restore();});
    // 雲の影
    const cl=clouds(),cw=MW*.9*v.s,chh=cw/2,off=(t*7*v.s)%cw;
    const lay=(dx,dy,a,comp)=>{g.globalAlpha=a;g.globalCompositeOperation=comp;for(let x=v.x-cw+off+dx;x<v.x+W;x+=cw)for(let y=v.y+dy;y<v.y+H;y+=chh)g.drawImage(cl,x,y,cw,chh);g.globalAlpha=1;g.globalCompositeOperation='source-over';};
    if(!shadowCl){shadowCl=cv(1024,512);const q=shadowCl.getContext('2d');q.drawImage(cl,0,0);q.globalCompositeOperation='source-in';q.fillStyle='#0a1418';q.fillRect(0,0,1024,512);}
    g.globalAlpha=weather==='rain'?.5:.3;for(let x=v.x-cw+off+34*v.s;x<v.x+W;x+=cw)for(let y=v.y+52*v.s;y<v.y+H;y+=chh)g.drawImage(shadowCl,x,y,cw,chh);g.globalAlpha=1;
    // 都市（奥から）
    const z=citySize(v);
    cities.slice().sort((a,b)=>a.y-b.y).forEach(c=>city(g,c,X(c.x*MW),Y(c.y*MH),z,{t,f:facs[c.owner],mine:c.owner===me,sel:c.id===sel,hover:c.id===hover,motion:o.motion}));
    (marches||[]).forEach(m=>march(g,m,byId,X,Y,z,t,facs));
    lay(0,0,weather==='fog'?.5:weather==='rain'?.42:.2,'source-over');
    if(weather==='rain'&&o.motion){g.strokeStyle='rgba(190,212,230,.28)';g.lineWidth=1;g.beginPath();for(let i=0;i<110;i++){const r=srnd(i+77),x=(r()*w+t*60)%w,y=(r()*h+t*620*(.8+r()*.4))%h;g.moveTo(x,y);g.lineTo(x-3,y-13);}g.stroke();}
    g.restore();
    const vg=g.createRadialGradient(w*.45,h*.5,Math.min(w,h)*.45,w*.45,h*.5,Math.max(w,h)*.72);vg.addColorStop(0,'rgba(6,9,12,0)');vg.addColorStop(1,'rgba(6,9,12,.62)');g.fillStyle=vg;g.fillRect(0,0,w,h);
  }
  let shadowCl=null;
  const shortName=f=>f?(f.flag||(f.id==='nanman'?'蛮':f.name[0])):'?';
  function city(g,c,x,y,z,{t,f,mine,sel,hover,motion}){
    const big=c.prosperity>=66,art=CITY_ART[c.id]||(big?'city-l':'city-m'),im=pic(art),b=rgb(f&&f.color),k=art==='city-g'?.98:(.78+clamp(c.prosperity,20,90)/330),s=z*k;
    g.save();
    // 足もとの影と、選択の輪
    g.fillStyle='rgba(4,8,10,.42)';g.beginPath();g.ellipse(x+s*.07,y+s*.16,s*.56,s*.24,0,0,TAU);g.fill();
    if(sel||hover||mine){const p=.5+.5*Math.sin(t*3);g.strokeStyle=sel?`rgba(255,232,168,${.75+.25*p})`:hover?'rgba(255,240,205,.85)':'rgba(240,208,138,.5)';g.lineWidth=sel?3:1.6;g.beginPath();g.ellipse(x,y+s*.1,s*(.62+(sel?.03*p:0)),s*.3,0,0,TAU);g.stroke();
      if(sel){const gl=g.createRadialGradient(x,y,0,x,y,s*.85);gl.addColorStop(0,'rgba(255,226,150,.34)');gl.addColorStop(1,'rgba(255,226,150,0)');g.fillStyle=gl;g.fillRect(x-s,y-s,s*2,s*2);}}
    if(ok(im)){const ih=s*im.naturalHeight/im.naturalWidth;g.drawImage(im,x-s/2,y-ih*.62,s,ih);}
    else{g.fillStyle=rgba(b,1);g.beginPath();g.arc(x,y,s*.2,0,TAU);g.fill();}
    if((c.loyalty||0)<35&&motion)for(let i=0;i<4;i++){const u=((t*.22+i/4)%1);g.globalAlpha=(1-u)*.4;g.drawImage(softTint('#3b3632'),x-s*.1+Math.sin(u*5+i)*5-s*.12*(1+u),y-s*.2-u*s*.6-s*.12*(1+u),s*.24*(1+u),s*.24*(1+u));g.globalAlpha=1;}
    flag(g,x-s*.3,y-s*.14,s*.62,f?f.color:'#888',shortName(f),motion?t:0,-1,hash(c.id)%9);
    // 名札
    const fs=clamp(z*.19,11,22),nm=c.name,n2=String(c.garrison);g.font=`700 ${fs}px ${FONT}`;const w1=g.measureText(nm).width;g.font=`700 ${fs*.8}px ${SANS}`;const w2=g.measureText(n2).width,pw=w1+w2+fs*1.75,ph=fs*1.55,px=x-pw/2,py=y+s*.27;
    g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=6;g.shadowOffsetY=2;const lg=g.createLinearGradient(0,py,0,py+ph);lg.addColorStop(0,'rgba(38,27,18,.95)');lg.addColorStop(1,'rgba(16,12,10,.95)');g.fillStyle=lg;round(g,px,py,pw,ph,3);g.fill();g.shadowColor='transparent';
    g.fillStyle=rgba(b,1);g.fillRect(px+2,py+2,fs*.3,ph-4);g.strokeStyle=mine?'#f0d08a':'rgba(214,184,128,.45)';g.lineWidth=mine?1.6:1;round(g,px,py,pw,ph,3);g.stroke();
    g.textBaseline='middle';g.textAlign='left';g.font=`700 ${fs}px ${FONT}`;g.fillStyle=mine?'#ffe9b8':'#f7efdf';g.fillText(nm,px+fs*.62,py+ph*.53);g.font=`700 ${fs*.8}px ${SANS}`;g.fillStyle='#d9c8a4';g.fillText(n2,px+fs*1.1+w1,py+ph*.54);
    g.restore();}
  // 他勢力の出陣。街道を部隊が進み、着いたら火花が散る
  function march(g,m,byId,X,Y,z,t,facs){const a=byId[m.from],b=byId[m.to];if(!a||!b)return;const u=(performance.now()-m.t0)/m.dur;if(u<0||u>1.35)return;const p=roadPt(a,b,clamp(ease(clamp(u,0,1))*.86,0,1)),q=roadPt(a,b,clamp(ease(clamp(u,0,1))*.86+.02,0,1)),x=X(p[0]),y=Y(p[1]),s=z*.72,dir=q[0]<p[0]?1:-1,f=facs[m.fid];
    g.save();g.globalAlpha=clamp(u<.08?u/.08:(1.35-u)/.3,0,1);
    for(let i=1;i<5;i++){const r=roadPt(a,b,clamp(ease(clamp(u,0,1))*.86-i*.022,0,1));g.globalAlpha*=.8;g.drawImage(softTint('#c8ab7c'),X(r[0])-s*.22,Y(r[1])-s*.16,s*.44,s*.3);}
    g.globalAlpha=clamp(u<.08?u/.08:(1.35-u)/.3,0,1);
    const im=pic('cav');g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.ellipse(x,y+s*.12,s*.45,s*.15,0,0,TAU);g.fill();flag(g,x,y-s*.1,s*.85,f?f.color:'#888',shortName(f),t,-dir);
    if(ok(im)){const ih=s*im.naturalHeight/im.naturalWidth;g.save();g.translate(x,y+Math.abs(Math.sin(t*11))*-2);g.scale(dir,1);g.drawImage(im,-s/2,-ih*.75,s,ih);g.restore();}
    if(u>.9){const k=clamp((u-.9)/.45,0,1),bx=X(b.x*MW),by=Y(b.y*MH);g.globalCompositeOperation='lighter';g.globalAlpha=(1-k)*.9;g.drawImage(softTint(m.win?'#ffb054':'#ffe2ae'),bx-z*(.4+k),by-z*(.4+k)*.8,z*(.8+k*2),z*(.8+k*2)*.8);}
    g.restore();}

  // ---------- 戦場 ----------
  ['spear','cav','bow'].forEach(pic);
  const SETS={red_cliffs:['forest-dark','water-blue','rock-brown1','rock-brown2'],yiling:['forest-green','water-blue','rock-green1','rock-grey2'],changban:['forest-dark','water-teal','rock-green1','rock-green2'],mountains:['forest-dark','water-teal','rock-grey2','rock-green2'],
    desert:['forest-green','water-loess','rock-brown1','rock-brown3'],tong_pass:['forest-green','water-loess','rock-brown1','rock-brown2'],jieting:['forest-green','water-loess','rock-brown3','rock-brown2'],guandu:['forest-green','water-teal','rock-brown3','rock-brown1'],
    wuzhang:['forest-green','water-teal','rock-brown2','rock-brown3'],wetland:['forest-dark','water-teal','rock-green1','rock-green2'],riverbank:['forest-dark','water-teal','rock-green1','rock-grey2'],grassland:['forest-green','water-teal','rock-green2','rock-brown3']};
  function preload(bg){['key-duel'].forEach(pic);(SETS[bg]||SETS.grassland).forEach(n=>pic('terr-'+n));}
  /* 戦場の地面を1枚に焼く。森・水はヘックスの寄り集まりを筆で塗りつないだ形に布地を流し込み、岩山は1マスずつ置く。
     大きさ・地形・読み込み済みの画像が変わったときだけ焼き直す */
  let ground=null,gKey='';
  // 岩の色を戦場の土の色へ寄せる
  const rocks={};
  function rock(im){if(rocks[im.src])return rocks[im.src];const c=cv(im.naturalWidth,im.naturalHeight),g=c.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='source-atop';g.fillStyle='rgba(74,68,54,.4)';g.fillRect(0,0,c.width,c.height);return rocks[im.src]=c;}
  function groundOf(o){
    const {w,h,dpr,bg,terrain,cols,rows,S,center,castle,neighbors}=o,set=(SETS[o.bgKey]||SETS.grassland).map(n=>pic('terr-'+n));
    const key=[w,h,dpr,S.toFixed(1),o.bgKey,o.id,ok(bg),...set.map(ok),ok(pic('city-l')),ok(pic('city-g'))].join('|');if(key===gKey)return ground;
    const c=cv(w*dpr,h*dpr),g=c.getContext('2d');g.scale(dpr,dpr);g.imageSmoothingQuality='high';
    if(ok(bg)){const s=Math.max(w/bg.naturalWidth,h/bg.naturalHeight),iw=bg.naturalWidth*s,ih=bg.naturalHeight*s;g.drawImage(bg,(w-iw)/2,(h-ih)/2,iw,ih);}else{g.fillStyle='#4a5238';g.fillRect(0,0,w,h);}
    g.fillStyle='rgba(20,22,16,.12)';g.fillRect(0,0,w,h);
    const cells=[];for(let r=0;r<rows;r++)for(let q=0;q<cols;q++)cells.push([q,r,terrain[q+','+r]||'plain']);
    const rnd=srnd(hash(o.id+''));
    const blob=(types,hard,rad,sc)=>{const m=cv(w*dpr/2,h*dpr/2),q=m.getContext('2d');q.scale(dpr/2,dpr/2);const b=soft(hard),st=(x,y,r)=>q.drawImage(b,x-r,y-r,r*2,r*2);const rr=srnd(hash(o.id+types.join()));
      cells.forEach(([a,b2,ty])=>{if(types.indexOf(ty)<0)return;const [x,y]=center(a,b2);st(x,y,S*.8*sc);for(let i=0;i<16;i++){const an=rr()*TAU,d=S*rad*(.55+rr()*.5);st(x+Math.cos(an)*d,y+Math.sin(an)*d,S*(.24+rr()*.26)*sc);}
        neighbors(a,b2).forEach(([na,nb])=>{if(types.indexOf(terrain[na+','+nb])<0)return;const [x2,y2]=center(na,nb);for(let k=1;k<4;k++)st(lerp(x,x2,k/6)+(rr()-.5)*S*.3,lerp(y,y2,k/6)+(rr()-.5)*S*.3,S*.62*sc);});});return m;};
    const fill=(m,paint)=>{const l=cv(w*dpr,h*dpr),q=l.getContext('2d');q.scale(dpr,dpr);paint(q);q.globalCompositeOperation='destination-in';q.drawImage(m,0,0,w,h);return l;};
    const cloth=(im,sz)=>q=>{if(ok(im)){for(let x=0;x<w;x+=sz)for(let y=0;y<h;y+=sz)q.drawImage(im,x,y,sz+1,sz+1);}else{q.fillStyle='#345';q.fillRect(0,0,w,h);}};
    const put=(l,dx=0,dy=0,a=1)=>{g.globalAlpha=a;g.drawImage(l,dx,dy,w,h);g.globalAlpha=1;};
    // 水: 砂の岸 → 浅瀬 → 深み
    if(cells.some(x=>x[2]==='river'||x[2]==='water')){
      const wet=['river','water'];put(fill(blob(wet,.55,.62,1.12),q=>{q.fillStyle='#b39d70';q.fillRect(0,0,w,h);}),0,0,.62);
      put(fill(blob(wet,.6,.55,1),q=>{q.fillStyle='#1b2a2a';q.fillRect(0,0,w,h);}),0,-1,.5);
      const wm=blob(wet,.6,.5,.97);put(fill(wm,q=>{cloth(set[1],S*5)(q);if((SETS[o.bgKey]||'').indexOf('water-loess')>0){q.fillStyle='rgba(84,70,44,.62)';q.fillRect(0,0,w,h);}}));o.waterMask=wm;
      if(cells.some(x=>x[2]==='water')){const dm=blob(['water'],.2,.5,.95);put(fill(dm,q=>{cloth(set[1],S*5)(q);q.fillStyle='rgba(8,26,50,.62)';q.fillRect(0,0,w,h);}));}}
    // 森: 落ち影 → 樹冠
    if(cells.some(x=>x[2]==='forest')){const fm=blob(['forest'],.72,.6,.98);const dk=fill(fm,q=>{q.fillStyle='#0b1008';q.fillRect(0,0,w,h);});put(dk,S*.05,S*.12,.42);put(dk,0,S*.04,.5);put(fill(fm,cloth(set[0],S*4)));
      const hi=fill(blob(['forest'],.2,.4,.7),q=>{q.fillStyle='#e8dc9a';q.fillRect(0,0,w,h);});g.globalCompositeOperation='soft-light';put(hi,-S*.05,-S*.1,.3);g.globalCompositeOperation='source-over';}
    // 岩山
    cells.forEach(([a,b,ty])=>{if(ty!=='mountain')return;const [x,y]=center(a,b),im=set[2+(rnd()*2|0)];if(!ok(im))return;const s=S*(2.0+rnd()*.65),ih=s*im.naturalHeight/im.naturalWidth;
      g.save();g.globalAlpha=.55;g.drawImage(softTint('#0a0c08'),x-S*1.05,y-S*.5,S*2.35,S*1.6);g.globalAlpha=.94;g.translate(x+(rnd()-.5)*S*.16,y-S*.06+(rnd()-.5)*S*.12);if(rnd()<.5)g.scale(-1,1);g.drawImage(rock(im),-s/2,-ih/2,s,ih);g.restore();});
    if(castle)drawCastle(g,o);
    // 格子は控えめに
    g.lineWidth=1;cells.forEach(([a,b])=>{const [x,y]=center(a,b);hex(g,x,y,S);g.strokeStyle='rgba(12,14,10,.34)';g.stroke();hex(g,x,y,S-1.2);g.strokeStyle='rgba(250,238,205,.13)';g.stroke();});
    const vg=g.createRadialGradient(w/2,h*.52,Math.min(w,h)*.45,w/2,h*.52,Math.max(w,h)*.7);vg.addColorStop(0,'rgba(8,8,6,0)');vg.addColorStop(1,'rgba(8,8,6,.66)');g.fillStyle=vg;g.fillRect(0,0,w,h);
    ground=c;gKey=key;glint=null;glintMask=o.waterMask||null;return c;}
  let glint=null,glintMask=null;
  function hex(g,x,y,S){g.beginPath();for(let i=0;i<6;i++){const a=Math.PI/180*(60*i-90);i?g.lineTo(x+S*Math.cos(a),y+S*Math.sin(a)):g.moveTo(x+S*Math.cos(a),y+S*Math.sin(a));}g.closePath();}
  // 城壁の一辺（石積み・女墻・両端の櫓）
  function wall(g,x0,x1,y,H,seed){const r=srnd(seed),top=y-H;g.save();
    g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.moveTo(x0,y);g.lineTo(x1,y);g.lineTo(x1+H*.35,y+H*.32);g.lineTo(x0+H*.35,y+H*.32);g.fill();
    const f=g.createLinearGradient(0,top,0,y);f.addColorStop(0,'#9a8f7c');f.addColorStop(.6,'#7a705f');f.addColorStop(1,'#4c4539');g.fillStyle=f;g.fillRect(x0,top,x1-x0,H);
    g.fillStyle='#a99e89';g.fillRect(x0,top-H*.3,x1-x0,H*.3);g.fillStyle='rgba(40,34,26,.55)';g.fillRect(x0,top-1,x1-x0,2);
    const bh=H/6;for(let i=0;i<6;i++){for(let x=x0-(i%2)*bh;x<x1;x+=bh*2){const a=Math.max(x,x0),b=Math.min(x+bh*2-1,x1);if(b<=a)continue;g.fillStyle=`rgba(${r()<.5?'255,244,220':'20,16,10'},${.04+r()*.12})`;g.fillRect(a,top+i*bh,b-a,bh-1);}g.fillStyle='rgba(25,20,14,.35)';g.fillRect(x0,top+i*bh,x1-x0,1);}
    const m=H*.2;for(let x=x0;x<x1-m*.5;x+=m*1.7){g.fillStyle='#8a8070';g.fillRect(x,top-m*.75,m,m*.85);g.fillStyle='rgba(255,248,228,.28)';g.fillRect(x,top-m*.75,m,2);g.fillStyle='#6d6454';g.fillRect(x,top-H*.3-m*.45,m*.9,m*.5);}
    g.restore();}
  function tower(g,x,y,s){g.save();g.translate(x,y);g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.ellipse(s*.12,0,s*.62,s*.2,0,0,TAU);g.fill();
    const f=g.createLinearGradient(-s*.45,0,s*.45,0);f.addColorStop(0,'#6d6454');f.addColorStop(.4,'#a29782');f.addColorStop(1,'#574f42');g.fillStyle=f;g.beginPath();g.moveTo(-s*.45,0);g.lineTo(-s*.36,-s*.9);g.lineTo(s*.36,-s*.9);g.lineTo(s*.45,0);g.fill();
    g.strokeStyle='rgba(25,20,14,.3)';for(let i=1;i<7;i++){g.beginPath();g.moveTo(-s*.43,-i*s*.13);g.lineTo(s*.43,-i*s*.13);g.stroke();}
    g.fillStyle='#6e2f22';g.fillRect(-s*.3,-s*1.18,s*.6,s*.3);g.fillStyle='#2a1a12';for(let i=-1;i<2;i++)g.fillRect(i*s*.18-s*.05,-s*1.12,s*.1,s*.2);
    const roof=(yy,ww,hh)=>{g.fillStyle='#23262a';g.beginPath();g.moveTo(-ww,yy);g.quadraticCurveTo(-ww*.5,yy-hh*.2,-ww*.32,yy-hh);g.lineTo(ww*.32,yy-hh);g.quadraticCurveTo(ww*.5,yy-hh*.2,ww,yy);g.quadraticCurveTo(0,yy+hh*.25,-ww,yy);g.fill();g.strokeStyle='rgba(190,196,200,.28)';for(let i=-4;i<5;i++){g.beginPath();g.moveTo(i*ww*.075,yy-hh);g.lineTo(i*ww*.21,yy+hh*.06);g.stroke();}g.fillStyle='#b98d4c';g.fillRect(-ww*.34,yy-hh-2,ww*.68,3);};
    roof(-s*1.16,s*.62,s*.34);g.restore();}
  function drawCastle(g,o){const {S,center,castle}=o,K=center(...castle.keep),G=center(...castle.gate),im=pic('city-l');
    const ws=[...castle.walls].map(k=>k.split(',').map(Number)).sort((a,b)=>a[0]-b[0]),H=S*.62,y=G[1]+S*.42,hw=S*Math.sqrt(3)/2;
    const g0=g.createRadialGradient(K[0],K[1]+S*.5,S,K[0],K[1]+S*.5,S*4.4);g0.addColorStop(0,'rgba(150,132,98,.5)');g0.addColorStop(1,'rgba(150,132,98,0)');g.fillStyle=g0;g.fillRect(K[0]-S*5,K[1]-S*3,S*10,S*7);
    if(ws.length){const xs=ws.map(([a,b])=>center(a,b)[0]),L=Math.min(...xs)-hw,Rr=Math.max(...xs)+hw;
      if(ok(im)){const w=S*4.7,h=w*im.naturalHeight/im.naturalWidth;g.save();g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=S*.3;g.shadowOffsetY=S*.1;g.drawImage(im,G[0]-w*.68,G[1]-h*.8+S*.1,w,h);g.restore();}
      const a=G[0]-hw*1.02,b=G[0]+hw*1.02;wall(g,L,a,y,H,5);wall(g,b,Rr,y,H,9);[L,Rr].forEach(x=>tower(g,x,y+2,S*.78));[a,b].forEach(x=>tower(g,x,y+3,S*.66));}
    else if(ok(im)){const w=S*4,h=w*im.naturalHeight/im.naturalWidth;g.drawImage(im,G[0]-w*.68,G[1]-h*.8,w,h);}
    g.font=`700 ${S*.3}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(20,12,6,.8)';round(g,K[0]-S*.52,K[1]-S*.78,S*1.04,S*.36,3);g.fill();g.fillStyle='#ffe2a0';g.fillText('本丸',K[0],K[1]-S*.59);
  }
  // 水面の光
  function water(g,o,t){if(!glintMask||!o.motion)return;const {w,h,S}=o;if(!glint)glint=cv(w/2,h/2);const q=glint.getContext('2d');q.globalCompositeOperation='source-over';q.clearRect(0,0,glint.width,glint.height);q.strokeStyle='rgba(222,240,246,.75)';q.lineWidth=1;q.beginPath();
    for(let i=0;i<260;i++){const r=srnd(i*3+1),y=r()*h/2,x=((r()*w/2+t*(5+r()*8))%(w/2)),a=Math.sin(t*(1+r()*1.5)+r()*9);if(a<.1)continue;const l=S*(.06+r()*.13)*a;q.moveTo(x-l,y);q.quadraticCurveTo(x,y-1.5,x+l,y);}q.stroke();
    q.globalCompositeOperation='destination-in';q.drawImage(glintMask,0,0,glint.width,glint.height);g.save();g.globalAlpha=.5;g.drawImage(glint,0,0,w,h);g.restore();}

  // ---------- 部隊 ----------
  const uTint={};
  function unitArt(type,side,col){const k=type+col;if(uTint[k])return uTint[k];const im=pic(type);if(!ok(im))return null;const c=cv(im.naturalWidth,im.naturalHeight),g=c.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='source-atop';g.globalAlpha=.34;g.fillStyle=col;g.fillRect(0,0,c.width,c.height);g.globalAlpha=1;g.globalCompositeOperation='soft-light';g.globalAlpha=.5;g.drawImage(im,0,0);g.globalAlpha=1;g.globalCompositeOperation='destination-in';g.drawImage(im,0,0);return uTint[k]=c;}
  // 表示位置。規則上の位置は一瞬で変わるので、絵だけ後から追いかける
  function pose(s,center,now,motion){const [tx,ty]=center(s.col,s.row);let a=s._a;if(!a||a.S!==center.S){a=s._a={S:center.S,fx:tx,fy:ty,tx,ty,t0:now,d:1,face:s.side==='atk'?1:-1};}
    if(a.tx!==tx||a.ty!==ty){const p=at(a,now);a.fx=p[0];a.fy=p[1];a.tx=tx;a.ty=ty;a.t0=now;a.d=motion?clamp(Math.hypot(tx-p[0],ty-p[1])/center.S*150,180,760):1;if(Math.abs(tx-a.fx)>2)a.face=tx>a.fx?1:-1;}
    const p=at(a,now),mv=now-a.t0<a.d;let x=p[0],y=p[1];
    if(s._l){const u=(now-s._l.t0)/s._l.d;if(u>=1)s._l=null;else if(u>=0){const k=u<.38?ease(u/.38):1-ease((u-.38)/.62);x+=s._l.dx*k;y+=s._l.dy*k;}}
    if(s._h){const u=(now-s._h)/340;if(u>=1)s._h=0;else if(u>=0)x+=Math.sin(u*28)*(1-u)*center.S*.07;}
    return {x,y,mv,face:a.face};}
  const at=(a,now)=>{const u=a.d<=1?1:ease(clamp((now-a.t0)/a.d,0,1));return [lerp(a.fx,a.tx,u),lerp(a.fy,a.ty,u)];};
  function unit(g,s,o){
    const {S,center,now,t,motion,player,facColor,char,selected,gauge,ghost}=o,p=pose(s,center,now,motion),x=p.x,y=p.y+S*.3,mine=s.side===player,sc=mine?'#5f9ad8':'#d9604f';
    const im=unitArt(s.type,s.side,mine?'#3f6fae':'#a8392c'),k=.86+.14*clamp(s.count/Math.max(1,s.count0),0,1),w=S*(s.type==='cav'?1.86:1.72)*k,ih=im?w*im.height/im.width:w*.8;
    g.save();if(ghost!=null)g.globalAlpha=ghost;else if(s.hidden)g.globalAlpha=.6;else if(s.hasActed&&mine&&o.phase==='player')g.globalAlpha=.82;
    // 陣の輪
    g.fillStyle='rgba(0,0,0,.42)';g.beginPath();g.ellipse(x,y+S*.02,S*.72,S*.31,0,0,TAU);g.fill();
    g.strokeStyle=sc;g.lineWidth=2.5;g.beginPath();g.ellipse(x,y,S*.72,S*.31,0,0,TAU);g.stroke();
    if(s.commander){g.strokeStyle='#ffd98a';g.lineWidth=1.4;g.beginPath();g.ellipse(x,y,S*.79,S*.355,0,0,TAU);g.stroke();}
    if(selected){const q=.5+.5*Math.sin(t*5);g.strokeStyle=`rgba(255,240,190,${.6+.4*q})`;g.lineWidth=3;g.beginPath();g.ellipse(x,y,S*(.8+.05*q),S*(.37+.02*q),0,0,TAU);g.stroke();}
    if(gauge>=100&&motion)for(let i=0;i<7;i++){const u=(t*.7+i/7)%1,an=i*2.4+t;g.globalAlpha=(1-u)*.7;g.fillStyle='#ffcf6a';g.fillRect(x+Math.cos(an)*S*.6,y+Math.sin(an)*S*.22-u*S*.9,2.5,5);g.globalAlpha=s.hidden?.6:1;}
    flag(g,x+(p.face>0?-1:1)*S*.42,y-S*.28,S*1.14,facColor,char,motion?t:0,p.face>0?-1:1,hash(s.id));
    if(im){const nat=s.type==='cav'?-1:1,bob=motion?(p.mv?Math.abs(Math.sin(now/62))*S*.06:Math.sin(t*2.1+hash(s.id)%7)*S*.008):0;g.save();g.translate(x,y+S*.17-bob);g.scale((s.type==='spear'?1:p.face*nat),1);if(p.mv)g.rotate(Math.sin(now/90)*.025);g.drawImage(im,-w/2,-ih,w,ih);g.restore();}
    if(p.mv&&motion&&now-(s._d||0)>55){s._d=now;dust(o.B,x,y+S*.1,S,s.type==='cav'?2:1);}
    g.restore();}
  // 顔・名札・兵数。手前の隊の旗に隠れないよう、全部隊の絵のあとでまとめて描く
  function plate(g,s,o){
    const {S,center,now,motion,player,portrait,morale,gauge,buff,confused}=o,p=pose(s,center,now,motion),x=p.x,y=p.y+S*.3,mine=s.side===player,sc=mine?'#5f9ad8':'#d9604f',small=S<34;
    g.save();if(s.hasActed&&mine&&o.phase==='player')g.globalAlpha=.82;
    if(small){const fs=11;g.font=`800 ${fs}px ${SANS}`;const pw=Math.max(S*1.3,g.measureText(s.count).width+6);g.fillStyle='rgba(14,12,12,.9)';g.fillRect(x-pw/2,y+S*.12,pw,fs+3);g.strokeStyle=sc;g.strokeRect(x-pw/2,y+S*.12,pw,fs+3);g.fillStyle=confused?'#dba6ea':'#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(s.count,x,y+S*.12+fs*.68);g.fillStyle=gauge>=100?'#ffd76a':morale>=60?'#7cc6a8':morale>=30?'#e4c27b':'#e0675e';g.fillRect(x-pw/2,y+S*.12+fs+3,pw*clamp(morale/100,0,1),2.5);g.restore();return;}
    const fs=clamp(S*.225,10,19),pr=S*.3,label=s.name||'';g.font=`700 ${fs}px ${FONT}`;const nw=g.measureText(label).width;g.font=`800 ${fs*.98}px ${SANS}`;const cw=g.measureText(s.count).width,pw=Math.max(S*1.2,nw+cw+fs*1.3+pr*1.55),ph=fs*1.42,px=x-pw/2,py=y+S*.2;
    g.fillStyle='rgba(14,12,12,.86)';round(g,px,py,pw,ph,3);g.fill();g.strokeStyle=sc;g.lineWidth=1.2;g.stroke();
    g.textBaseline='middle';g.textAlign='left';g.font=`700 ${fs}px ${FONT}`;g.fillStyle=s.commander?'#ffe2a0':'#f5ecd9';g.fillText(label,px+pr*1.6,py+ph*.54);g.textAlign='right';g.font=`800 ${fs*.98}px ${SANS}`;g.fillStyle='#fff';g.fillText(s.count,px+pw-fs*.4,py+ph*.55);
    const bar=(yy,hh,u,c)=>{g.fillStyle='rgba(0,0,0,.7)';g.fillRect(px,yy,pw,hh);g.fillStyle=c;g.fillRect(px,yy,pw*clamp(u,0,1),hh);};
    bar(py+ph+1,3.4,morale/100,morale>=60?'#7cc6a8':morale>=30?'#e4c27b':'#e0675e');if(gauge!=null)bar(py+ph+5.2,2.6,gauge/100,gauge>=100?'#ffd76a':'#a8783a');
    const fx=px+pr*.55,fy=py+ph*.5-pr*.25;if(portrait){g.save();g.fillStyle='#120e0c';g.beginPath();g.arc(fx,fy,pr+1.5,0,TAU);g.fill();if(portrait(g,s.gen,fx,fy,pr*2)){g.strokeStyle=sc;g.lineWidth=2;g.beginPath();g.arc(fx,fy,pr,0,TAU);g.stroke();}else{g.fillStyle='#e8dcc0';g.font=`700 ${pr*1.1}px ${FONT}`;g.textAlign='center';g.fillText({spear:'槍',cav:'騎',bow:'弓'}[s.type],fx,fy+1);}g.restore();}
    // 兵科の章と状態
    const badge=(bx,by,ch,c)=>{g.fillStyle='rgba(12,10,10,.88)';g.beginPath();g.arc(bx,by,fs*.72,0,TAU);g.fill();g.strokeStyle=c;g.lineWidth=1.3;g.stroke();g.fillStyle=c;g.font=`700 ${fs*.9}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(ch,bx,by+1);};
    badge(px+pw-fs*.3,py-fs*.35,{spear:'槍',cav:'騎',bow:'弓'}[s.type],{spear:'#e8c46a',cav:'#f09a72',bow:'#8fc4ea'}[s.type]);
    let n=0;[[s.hidden,'伏','#a9cde0'],[confused,'乱','#dba6ea'],[buff,buff,'#ffd76a']].forEach(([c,ch,co])=>{if(c)badge(px+pw-fs*.3-(++n)*fs*1.55,py-fs*.35,ch,co);});
    g.restore();}
  function shade(g,s,o){const p=pose(s,o.center,o.now,o.motion),S=o.S,x=p.x,y=p.y+S*.3;g.save();for(let i=0;i<5;i++){g.globalAlpha=.4;const d=softTint('#262d34');g.drawImage(d,x-S*.6+Math.sin(o.t*.7+i*2)*S*.2,y-S*(.95)+i*S*.12,S*1.2,S*.8);}g.globalAlpha=.9;g.fillStyle='#cfd8e0';g.font=`700 ${S*.5}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('？',x,y-S*.3);g.restore();}

  // ---------- 粒子と演出 ----------
  const P=B=>B._p||(B._p=[]);
  function add(B,o){const p=P(B);if(p.length<520)p.push(Object.assign({t:0,vx:0,vy:0,g:0,l:.6,s:3,k:'dot',c:'#fff',a:1},o));}
  const R=(a,b)=>a+Math.random()*(b-a);
  function dust(B,x,y,S,n=3){for(let i=0;i<n;i++)add(B,{k:'puff',x:x+R(-.4,.4)*S,y:y+R(-.1,.1)*S,vx:R(-14,14),vy:R(-16,-4),l:R(.5,1),s:S*R(.16,.32),c:'#b79f77',a:.34});}
  function spark(B,x,y,S,n=16,c='#ffd890'){for(let i=0;i<n;i++){const a=R(0,TAU),v=R(60,260);add(B,{k:'line',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,g:380,l:R(.18,.45),s:R(1,2.4),c});}add(B,{k:'flash',x,y,l:.16,s:S*.95,c:'#fff0c8',a:.85});}
  function impact(B,x,y,S,big){if(!B)return;spark(B,x,y-S*.2,S,big?34:15);dust(B,x,y+S*.2,S,big?9:4);if(big){B._shake={t:0,d:.42,a:S*.1};add(B,{k:'ring',x,y,l:.4,s:S*1.5,c:'#ffe2a0',a:.7});}}
  function arrows(B,a,b,S,n=16,fire){for(let i=0;i<n;i++)add(B,{k:'arrow',x0:a[0]+R(-.45,.45)*S,y0:a[1]-S*.4+R(-.25,.25)*S,x1:b[0]+R(-.5,.5)*S,y1:b[1]+R(-.25,.3)*S,hgt:S*R(.8,1.5),t:-R(0,.24),l:R(.42,.56),fire,s:S*.24,x:0,y:0});}
  function burst(B,x,y,S,c,n=30){for(let i=0;i<n;i++){const a=R(0,TAU),v=R(30,190);add(B,{k:'dot',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.6-60,g:-20,l:R(.5,1.1),s:R(1.5,4),c});}add(B,{k:'ring',x,y,l:.7,s:S*2.2,c,a:.8});}
  function rise(B,x,y,S,c,n=18){for(let i=0;i<n;i++)add(B,{k:'dot',x:x+R(-.7,.7)*S,y:y+R(-.1,.4)*S,vy:R(-120,-40),l:R(.6,1.2),s:R(1.5,3.5),c});}
  function parts(g,B,dt){const p=P(B);if(!p.length)return;const d=Math.min(.05,dt/1000);g.save();
    for(let i=p.length-1;i>=0;i--){const q=p[i];q.t+=d;if(q.t>=q.l){p.splice(i,1);continue;}if(q.t<0)continue;const u=q.t/q.l;
      if(q.k==='arrow'){const f=v=>[lerp(q.x0,q.x1,v),lerp(q.y0,q.y1,v)-Math.sin(v*Math.PI)*q.hgt],a=f(u),b=f(Math.min(1,u+.05)),an=Math.atan2(b[1]-a[1],b[0]-a[0]);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.strokeStyle='#e9dcc0';g.lineWidth=1.5;g.beginPath();g.moveTo(a[0]-Math.cos(an)*q.s,a[1]-Math.sin(an)*q.s);g.lineTo(a[0],a[1]);g.stroke();if(q.fire){g.globalCompositeOperation='lighter';g.drawImage(softTint('#ff8a30'),a[0]-7,a[1]-7,14,14);}continue;}
      q.x+=q.vx*d;q.y+=q.vy*d;q.vy+=q.g*d;
      if(q.k==='puff'){g.globalCompositeOperation='source-over';g.globalAlpha=q.a*(1-u);const s=q.s*(1+u*1.6);g.drawImage(softTint(q.c),q.x-s,q.y-s*.7,s*2,s*1.4);}
      else if(q.k==='line'){g.globalCompositeOperation='lighter';g.globalAlpha=1-u;g.strokeStyle=q.c;g.lineWidth=q.s;g.beginPath();g.moveTo(q.x,q.y);g.lineTo(q.x-q.vx*.035,q.y-q.vy*.035);g.stroke();}
      else if(q.k==='flash'){g.globalCompositeOperation='lighter';g.globalAlpha=q.a*(1-u);g.drawImage(softTint(q.c),q.x-q.s,q.y-q.s,q.s*2,q.s*2);}
      else if(q.k==='ring'){g.globalCompositeOperation='lighter';g.globalAlpha=q.a*(1-u);g.strokeStyle=q.c;g.lineWidth=5*(1-u)+1;g.beginPath();g.ellipse(q.x,q.y,q.s*ease(u),q.s*ease(u)*.5,0,0,TAU);g.stroke();}
      else{g.globalCompositeOperation='lighter';g.globalAlpha=(1-u)*.9;g.fillStyle=q.c;g.beginPath();g.arc(q.x,q.y,q.s*(1-u*.5),0,TAU);g.fill();}}
    g.restore();}
  // 燃えるマス。舌のように揺れる炎を重ね、火の粉と煙を上げる
  function fire(g,B,x,y,S,t,life,seed,motion){const T=motion?t:0;g.save();g.globalAlpha=.75*life;g.drawImage(softTint('#1c0d06',.3),x-S*.95,y-S*.5,S*1.9,S*1.2);g.globalCompositeOperation='lighter';g.globalAlpha=.34*life*(.85+.15*Math.sin(T*13+seed));g.drawImage(softTint('#ff6a1e'),x-S*1.3,y-S*1.25,S*2.6,S*2.4);
    for(let L=0;L<3;L++){const col=['#c8370f','#ff8a22','#ffe08a'][L],n=7-L*2;g.fillStyle=col;g.globalAlpha=[.6,.6,.62][L]*life;for(let i=0;i<n;i++){const u=(i+.5)/n-.5,ph=T*(6+i%3)+i*2.1+seed,hh=S*(.95-L*.24)*(1-Math.abs(u)*1.1)*(.75+.25*Math.sin(ph))*(.6+.4*life),bx=x+u*S*1.35,by=y+S*(.34-Math.abs(u)*.2),wd=S*(.17-L*.035),sw=Math.sin(ph*.8)*S*.1;
        g.beginPath();g.moveTo(bx-wd,by);g.bezierCurveTo(bx-wd*1.2,by-hh*.4,bx-wd*.1+sw*.3,by-hh*.6,bx+sw,by-hh);g.bezierCurveTo(bx+wd*.5+sw*.4,by-hh*.55,bx+wd*1.2,by-hh*.35,bx+wd,by);g.quadraticCurveTo(bx,by+wd*.7,bx-wd,by);g.fill();}}
    g.restore();if(motion&&Math.random()<.16)add(B,{k:'dot',x:x+R(-.5,.5)*S,y:y-S*.3,vx:R(-10,34),vy:R(-90,-40),l:R(.6,1.3),s:R(1,2.4),c:'#ffb35a'});if(motion&&Math.random()<.05)add(B,{k:'puff',x:x+R(-.3,.3)*S,y:y-S*.7,vx:R(4,26),vy:R(-46,-22),l:R(1,2),s:S*.36,c:'#2c2826',a:.34});}
  function number(g,f,S){const u=f.t/60;if(f.t<0)return;const n=/^[-+]?\d/.test(f.text),k=u<.12?.6+u/.12*.65:1.25-Math.min(.25,(u-.12)*1.5);g.save();g.globalAlpha=u<.7?1:(1-u)/.3;g.translate(f.x,f.y-S*.55-ease(Math.min(1,u*1.3))*S*.5);g.scale(k,k);g.font=`900 ${n?S*.42:S*.38}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=S*.1;g.strokeStyle='rgba(20,8,4,.92)';g.strokeText(f.text,0,0);g.fillStyle=f.color;g.fillText(f.text,0,0);g.restore();}
  // 固有戦法の名乗り
  function cutin(g,c,w,h,portrait){const u=c.t/c.d;if(u>=1)return false;const inn=ease(clamp(u/.14,0,1)),out=ease(clamp((u-.84)/.16,0,1)),a=inn*(1-out),H=Math.min(h*.34,250),y=h*.42;g.save();g.globalAlpha=a*.6;g.fillStyle='#050403';g.fillRect(0,0,w,h);g.globalAlpha=a;
    g.translate(0,y);g.transform(1,-.07,0,1,0,w*.035);const b=rgb(c.color),lg=g.createLinearGradient(0,0,w,0);lg.addColorStop(0,rgba(mix(b,[0,0,0],.55),.96));lg.addColorStop(.55,rgba(mix(b,[0,0,0],.25),.94));lg.addColorStop(1,rgba(mix(b,[0,0,0],.7),.96));const hh=H*(.2+.8*inn)*(1-out*.9);g.fillStyle=lg;g.fillRect(0,-hh/2,w,hh);
    g.fillStyle='#e9c678';g.fillRect(0,-hh/2-4,w,3);g.fillRect(0,hh/2+1,w,3);
    g.save();g.beginPath();g.rect(0,-hh/2,w,hh);g.clip();g.globalAlpha=a*.4;g.strokeStyle='#fff1cf';for(let i=0;i<26;i++){const r=srnd(i+5),yy=(r()-.5)*hh,l=w*(.1+r()*.3),x=w-((r()*w+c.t*(1.4+r()*2))%(w*1.4))+w*.1;g.lineWidth=.5+r()*2;g.beginPath();g.moveTo(x,yy);g.lineTo(x+l,yy);g.stroke();}
    g.globalAlpha=a;const ps=H*1.02,px=w*(.24-.1*(1-inn))+u*18;g.translate(px,0);if(!portrait(g,c.gen,0,0,ps)){g.fillStyle='#fff3d4';g.font=`900 ${H*.6}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText((c.name||'将')[0],0,0);}g.strokeStyle='#e9c678';g.lineWidth=4;g.beginPath();g.arc(0,0,ps/2,0,TAU);g.stroke();g.restore();
    const tx=w*(.24)+H*.68+(1-inn)*w*.2,fs=Math.min(H*.42,(w-tx-20)/Math.max(4,c.skill.length)*1.02);g.textAlign='left';g.textBaseline='middle';g.lineJoin='round';g.fillStyle='#f6e4b8';g.font=`700 ${Math.max(13,fs*.34)}px ${FONT}`;g.fillText(`${c.name}　${c.en}`,tx,-fs*.82);g.font=`900 ${fs}px ${FONT}`;g.strokeStyle='rgba(20,6,2,.9)';g.lineWidth=fs*.14;g.strokeText(c.skill,tx,fs*.12);g.fillStyle='#fff6dc';g.fillText(c.skill,tx,fs*.12);g.restore();return true;}

  return {plate,reduce,errors,pic,ok,cv,soft,softTint,flag,flagTex,FONT,SANS,MW,MH,clamp,ease,rgb,mix,rgba,hex,round,hash,shortName,
    mapReady,map,city,citySize,provinces,territory,preload,groundOf,water,unit,shade,pose,parts,dust,spark,impact,arrows,burst,rise,fire,number,cutin,resetGround(){gKey='';},terrain:()=>({key:gKey,ready:!!ground})};
})();
