/* 戦国風雲記の日本地図レンダラー（WebGL）。
   assets/sengoku/map/ の4枚（陸の色・海の色・形・起伏）から、画面の解像度で海岸線・尾根・樹冠・田・波を
   描き足す。海岸線は距離で持っているので何倍に拡大してもにじまない。
   模様はすべて地図の座標で決まるため、動かしても絵が泳がない。細かい模様は画面の1画素より
   細かくなる倍率では自動で消す（チラつき＝「ノイズ」にしない）。
   WebGL が使えない・遅い端末では draw() が false を返し、呼び出し側は従来の画像で描く。 */
(function(){
'use strict';
const BASE_W=1672, BASE_H=941;
const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS=`
precision highp float;
uniform sampler2D uLand,uSea,uField,uNoise,uRelief; // uRelief: R=北西の光の当たり方 G=谷筋 B=高さ（scripts/bake-sengoku-relief.mjs）
uniform vec2 uOrg,uStep;      // 画面1画素 → 元絵の画素
uniform float uH,uPx;         // uPx: 元絵1画素が画面で何画素になるか
uniform float uSeaOnly;       // 1=海だけを描き、陸は透明にする（川の上へ重ねて、河口を海岸線で止める）
uniform float uTime,uAnim;    // 波の時刻（秒）, 1=波を動かす（止め絵の波は描かず、uSeaOnly=2 の重ね描きに任せる）
uniform vec3 uSeason;         // 雪, 紅葉, 桜
const vec2 SZ=vec2(${BASE_W}.,${BASE_H}.);
vec4 cubic(sampler2D t,vec2 uv,vec2 sz){ // 双三次（線形4回）
  vec2 p=uv*sz-.5,f=fract(p);p=floor(p);
  vec2 w0=f*f*(1.-f)*.5*0.+(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
  vec2 g0=w0+w1,g1=w2+w3,h0=(p-.5+w1/g0)/sz,h1=(p+1.5+w3/g1)/sz;
  return g0.y*(g0.x*texture2D(t,vec2(h0.x,h0.y))+g1.x*texture2D(t,vec2(h1.x,h0.y)))+g1.y*(g0.x*texture2D(t,vec2(h0.x,h1.y))+g1.x*texture2D(t,vec2(h1.x,h1.y)));
}
vec4 N(vec2 p){return texture2D(uNoise,p/256.);}
float vis(float wl){return smoothstep(2.2,6.,wl*uPx);} // 波長 wl(元絵px) の模様を見せてよいか
vec2 h2(vec2 p){p=mod(p,512.);vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float rg(float v){v=v*2.-1.;return 1.-sqrt(v*v+.012);}
// 焼いた起伏より細かい山ひだ。寄るほど細かい段が現れる
float fold(vec2 p){
  vec2 w=(N(p*3.1).xy-.5)*2.2;
  return rg(N((p+w)*13.).x)*.34*vis(1.3)+rg(N((p+w*.6)*31.+17.).y)*.15*vis(.55)+rg(N((p+w*.3)*73.+5.).z)*.065*vis(.24);
}
// 樹冠: 丸い木が並ぶ（x=明暗, y=1本ごとの色むら）
vec2 trees(vec2 p,float s){
  p+=(N(p*4.).xy-.5)*1.5;p/=s;vec2 i=floor(p),f=fract(p);float best=9.;vec2 dv=vec2(0.);float id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=h2(i+g);vec2 d=g+.02+.96*o-f;float q=dot(d,d)/(.35+1.15*o.x*o.y+.2*o.y);if(q<best){best=q;dv=d;id=o.y;}}
  float r=sqrt(best);
  float lit=dot(dv,normalize(vec2(1.,1.2)))*1.35*(1.-smoothstep(.35,.9,r))-smoothstep(.42,.9,r)*.72+.16;
  return vec2(lit,id-.5);
}
// 田畑: 向きの違う区画。x=色むら, y=畦
vec2 fields(vec2 p){
  vec2 w=p+(N(p*.9).zw-.5)*5.;
  vec2 bl=floor(w/11.);float an=(h2(bl).x-.5)*1.1;mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an));
  vec2 q=R*(w-bl*11.);q.x/=1.9;q.y/=1.05;
  q.x+=h2(vec2(floor(q.y)+bl.x*7.,bl.y)).x*.8;
  vec2 c=floor(q),f=fract(q);
  float e=min(min(f.x,1.-f.x)*1.9,min(f.y,1.-f.y)*1.05);
  float aa=.7/uPx;
  return vec2(h2(c+bl*31.).x-.5,1.-smoothstep(.035,.035+aa+.03,e));
}
/* 動く波。どの倍率でも画面上でほぼ同じ細かさに見えるよう、2段の大きさをなめらかに入れ替える */
vec2 train(vec2 q,vec2 dir,float sp,float seed){ // 一方向へ進む波の列。x=うねりの明暗, y=波頭の細い白い筋
  float t=uTime;vec2 w=N(q*2.6+seed).xy-.5,w2=N(q*7.+seed*1.7).zw-.5;
  float v=dot(q,dir)-t*sp+w.x*1.5+w2.x*.26,u=dot(q,vec2(-dir.y,dir.x))+w.y*.8,c=floor(v),f=v-c;
  float body=sin(6.2832*(f-.18))*.5+.32*sin(12.566*(f-.1));
  // 筋は波ごとに切れ切れで、長さも濃さもまちまち。ゆっくり現れて消える
  float seg=texture2D(uNoise,vec2(u*.040+c*.371+seed,c*.173+t*.006)).x,br=texture2D(uNoise,vec2(u*.17+c*.219,c*.41-t*.012)).y;
  float th=mix(.045,.012,seg),line=smoothstep(th*2.6,th*.4,abs(f-.42));
  return vec2(body,line*smoothstep(.50,.72,seg)*smoothstep(.30,.62,br));
}
vec2 swell(vec2 p,float L){
  vec2 q=p/L;float gust=smoothstep(.30,.72,N(q*.9+vec2(-uTime*.10,uTime*.06)).z);  // 風の当たる所だけ波が立つ
  vec2 a=train(q,vec2(.45,.893),.17,3.),b=train(q*1.7,vec2(-.26,.966),.22,29.);
  return vec2((a.x*.62+b.x*.38)*(.45+.55*gust),(a.y+b.y*.55)*(.25+.75*gust));
}
vec4 waves(vec2 p,vec2 uv){
  vec2 ov=max(max(-p,p-SZ),vec2(0.));
  float d=mix((texture2D(uField,clamp(uv,.0005,.9995)).r*255.-128.)/8.,-15.8,smoothstep(0.,3.,length(ov)));
  float land=smoothstep(-.35,.15,d+(N(p*22.).x-.5)*.6);if(land>=1.)return vec4(0.);
  float lv=log2(30./uPx),k=floor(lv),f=lv-k;
  vec2 s=mix(swell(p,exp2(k)),swell(p+17.,exp2(k+1.)),smoothstep(.2,.8,f));
  float off=smoothstep(.5,5.,-d);                                   // 岸のきわは、うねりより寄せ波
  float li=max(s.x,0.)*.11*off+s.y*.34*off,dk=max(-s.x,0.)*.20*off;
  // 岸へ寄せては返す波
  float ph=d*.62-uTime*.21+(N(p*7.).z-.5)*2.2,fr=fract(ph),brk=N(p*13.+vec2(uTime*.12,0.)).w;
  float roll=smoothstep(.62,.93,fr)*smoothstep(1.,.95,fr)*smoothstep(4.6,.4,-d)*smoothstep(.30,.62,brk);
  float lap=smoothstep(.95+.45*sin(uTime*1.3+N(p*5.).x*18.),.0,-d);  // 波打ちぎわ
  li+=(roll*.50+lap*.26)*vis(1.);
  li=clamp(li,0.,.72);dk*=1.-li;
  float a=(li+dk)*(1.-land);
  return vec4(vec3(.80,.92,.93)*li*(1.-land),a);
}
void main(){
  vec2 p=uOrg+vec2(gl_FragCoord.x,uH-gl_FragCoord.y)*uStep;
  vec2 uv=p/SZ;
  if(uSeaOnly>1.5){gl_FragColor=waves(p,uv);return;}
  vec2 cu=clamp(uv,.0005,.9995);
  vec4 F=cubic(uField,cu,SZ*2.);
  // 絵の外側は沖の海として続ける（四角い切れ目を見せない）
  vec2 ov=max(max(-p,p-SZ),vec2(0.));
  float sd=mix((F.r*255.-128.)/8.,-15.8,smoothstep(0.,3.,length(ov)));           // 元絵の画素での距離（+が陸）
  // 海岸線の細かい入り組み
  float jag=((N(p*22.).x-.5)*.95*vis(2.6)+(N(p*61.+9.).y-.5)*.38*vis(1.));
  float d=sd+jag*smoothstep(3.5,.4,abs(sd));
  float aa=max(.55/uPx,.012);
  float land=smoothstep(-aa,aa,d);
  if(uSeaOnly>.5&&land>=1.){gl_FragColor=vec4(0.);return;}
  vec3 col=vec3(0.);
  // ---- 海 ----
  if(land<1.){
    vec3 s=cubic(uSea,cu,SZ*.5).rgb;
    // 絵の外は端の色を引き伸ばすと横縞になるので、沖の一様な色へなじませる
    if(ov.x+ov.y>0.) s=mix(s,cubic(uSea,vec2(.45,.12),SZ*.5).rgb,smoothstep(0.,26.,length(ov)));
    float shelf=exp(-max(-d,0.)/5.5),deep=smoothstep(4.,60.,-d);
    s=mix(s,s*vec3(.86,.93,1.02),deep*.5);
    s+=vec3(.015,.10,.105)*shelf+vec3(.05,.13,.11)*exp(-max(-d,0.)/1.3);
    float sw=N(p*vec2(5.,8.)+3.).x-.5,s2=N(p*vec2(17.,33.)).y-.5,s3=N(p*vec2(43.,97.)).x-.5;
    s*=1.+sw*.16+(s2*.13*vis(4.)+s3*.10*vis(1.4))*(1.-uAnim*.55);
    // 岸に寄せる波
    float ph=-d*1.05+(N(p*9.).z-.5)*2.6;
    float wv=smoothstep(.80,.97,sin(ph*3.1416)*.5+.5)*smoothstep(3.6,.3,-d)*smoothstep(.36,.62,N(p*15.+5.).w)*(1.-uAnim);
    s+=vec3(.20,.25,.25)*wv*vis(1.6)*.75;
    float foam=smoothstep(.36,.02,-d+(N(p*31.).x-.5)*.35);
    s=mix(s,vec3(.74,.83,.80),foam*.55*vis(1.2));
    col=s;
  }
  // ---- 陸 ----
  if(uSeaOnly>.5){float a=1.-land;gl_FragColor=vec4((col*.95+vec3(.0008,.0018,.0036))*a,a);return;}
  if(land>0.){
    vec3 b=cubic(uLand,cu,SZ*2.).rgb;
    float mt=clamp(F.g*1.15,0.,1.);
    float north=smoothstep(.0,1.,uv.x*.75+(1.-uv.y)*.55-.28);
    if(mt>.02){
      // 雨が削った形に、画面の細かさに合わせた小さなひだを重ねる
      vec4 R=cubic(uRelief,cu,SZ*2.);
      vec2 e=vec2(max(.10,.8/uPx),0.);
      float h=R.b*2.4,near=smoothstep(4.,11.,uPx);
      float g0=fold(p),gx=fold(p+e.xy),gy=fold(p+e.yx);
      float fine=clamp(((gx-g0)*.95+(gy-g0)*1.15)/e.x,-1.6,1.6);
      float sh=(R.r*255.-128.)/70.;sh=sh<0.?sh*.62:sh;sh+=fine*(.16+.16*near)*(1.-R.g*.8);
      float m=smoothstep(.02,.42,mt),vl=smoothstep(.10,.85,R.g);
      vec3 sage=mix(vec3(.60,.69,.50),vec3(.76,.80,.64),smoothstep(0.,.9,R.b));           // 低い山は緑、高い山は白っぽい緑
      sage*=.84+.40*dot(b,vec3(.3,.59,.11));
      b=mix(b,sage,m*.88);
      b*=1.+clamp(sh,-1.,1.)*m*vec3(.46,.43,.40);
      b=mix(b,b*vec3(.86,.98,1.10),clamp(-sh,0.,1.)*m*.45);               // 陰は青みへ
      b=mix(b,vec3(.86,.89,.72),vl*m*(.74-.2*near));                       // 谷底は明るい
      float tv=vis(.34)*mt*.34;
      if(tv>.0){vec2 t=trees(p,.34);b*=1.+t.x*.62*tv;b*=1.+t.y*vec3(.20,.10,.12)*tv;
        b=mix(b,mix(vec3(.62,.27,.10),vec3(.74,.50,.14),t.y+.5)*(.55+dot(b,vec3(.9))),uSeason.y*tv*smoothstep(-.1,.5,t.y*.8+(N(p*2.2).z-.5)*1.5)*.5);
        b=mix(b,vec3(.86,.66,.70)*(.62+dot(b,vec3(.8))),uSeason.z*tv*step(.34,t.y+(N(p*5.).w-.5)*.6)*.75);}
      b=mix(b,b*vec3(1.42,.98,.66),uSeason.y*mt*(.35+.5*N(p*4.).x)*.8);
      float snow=uSeason.x*smoothstep(.42,.86,north+h*.12+(N(p*2.).y-.5)*.35)*mt;
      b=mix(b,vec3(.86,.91,.96)*(.82+clamp(sh*.16,-.28,.18)),clamp(snow,0.,1.)*clamp(.86-(tv>0.?max(-trees(p,.34).x,0.)*.7*tv:0.),.25,.9));
    }
    float pl=1.-smoothstep(.12,.5,mt);
    if(pl>.0){
      float k=pl*smoothstep(1.2,3.2,d);
      float grove=smoothstep(.66,.70,N(p*3.2+21.).x+(N(p*14.).y-.5)*.10);
      vec2 fd=fields(p);float fv=vis(1.05)*k*(1.-grove);
      b*=1.+(N(p*6.).x-.5)*.20*pl;
      b=mix(b,b*(1.+fd.x*vec3(.17,.24,.10)),fv);
      b=mix(b,b*vec3(.70,.74,.62),fd.y*fv*.42);
      float gv=vis(.62)*k*grove;
      if(gv>0.){vec2 t=trees(p+50.,.6);b=mix(b,vec3(.17,.23,.10)*(1.+t.x*.7+t.y*.3),gv*.85);}
      b=mix(b,vec3(.80,.84,.88),uSeason.x*smoothstep(.62,.98,north+(N(p*6.).y-.5)*.3)*pl*.55);
    }
    // 砂浜・磯
    float beach=smoothstep(1.25,.25,d+(N(p*19.).w-.5)*.6);
    vec3 sand=mix(vec3(.80,.74,.54),vec3(.42,.41,.36),smoothstep(.25,.7,mt+(N(p*13.).x-.5)*.5));
    b=mix(b,sand*(1.+(N(p*71.).y-.5)*.25*vis(.9)),beach*.78);
    b*=1.-.22*smoothstep(.30,0.,d)*vis(.7);
    col=mix(col,b,land);
  }
  gl_FragColor=vec4(col*.95+vec3(.0008,.0018,.0036),1.);
}`;
let gl=null, cv=null, prog=null, U=null, state='idle', failed='', lastKey='', sinceMove=0, scaleQ=1, slow=0, last=0;
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
// 継ぎ目なく繰り返す4枚の滑らかなノイズ
function noiseTexture(){
  const S=256, d=new Uint8Array(S*S*4), rnd=mulberry(1560);
  for (let ch=0;ch<4;ch++){
    const a=new Float32Array(S*S); let lo=9, hi=-9;
    for (const [n,amp] of [[16,1],[32,.5],[64,.25]]){
      const g=new Float32Array(n*n); for (let i=0;i<g.length;i++) g[i]=rnd()*2-1;
      for (let y=0;y<S;y++) for (let x=0;x<S;x++){
        const fx=x*n/S, fy=y*n/S, ix=fx|0, iy=fy|0, ux=fx-ix, uy=fy-iy;
        const sx=ux*ux*ux*(ux*(ux*6-15)+10), sy=uy*uy*uy*(uy*(uy*6-15)+10), jx=(ix+1)%n, jy=(iy+1)%n;
        a[y*S+x]+=amp*((g[iy*n+ix]*(1-sx)+g[iy*n+jx]*sx)*(1-sy)+(g[jy*n+ix]*(1-sx)+g[jy*n+jx]*sx)*sy);
      }
    }
    for (const v of a){ if (v<lo) lo=v; if (v>hi) hi=v; }
    for (let i=0;i<a.length;i++) d[i*4+ch]=255*(a[i]-lo)/(hi-lo);
  }
  return {S,d};
}
function shader(type,src){ const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s); if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)||'shader'); return s; }
function setup(img){
  cv=document.createElement('canvas');
  gl=cv.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  if (!gl) throw new Error('no webgl');
  const hp=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
  if (!hp || hp.precision<23 || gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096) throw new Error('weak gpu');
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const name=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):'';
  api.renderer=name;
  if (/swiftshader|llvmpipe|software|basic render/i.test(name) && !window.__SENGOKU_MAPGL_FORCE) throw new Error('software renderer');
  cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); state='lost'; lastKey=''; });
  cv.addEventListener('webglcontextrestored',()=>{ try{ upload(img); state='ready'; }catch(err){ state='failed'; failed=String(err&&err.message||err); } });
  upload(img);
}
function upload(img){
  prog=gl.createProgram(); gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS)); gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error('link '+gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const l=gl.getAttribLocation(prog,'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
  U={}; ['uLand','uSea','uField','uNoise','uRelief','uOrg','uStep','uH','uPx','uSeason','uSeaOnly','uTime','uAnim'].forEach(n=>U[n]=gl.getUniformLocation(prog,n));
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  const tex=(unit,name)=>{ const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,t); gl.uniform1i(U[name],unit); };
  const clampLinear=()=>{ for (const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D,k,v); };
  [['uLand',img.land],['uSea',img.sea],['uField',img.field],['uRelief',img.relief]].forEach(([n,im],i)=>{ tex(i<3?i:4,n); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im); clampLinear(); });
  const nz=noiseTexture(); tex(3,'uNoise'); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,nz.S,nz.S,0,gl.RGBA,gl.UNSIGNED_BYTE,nz.d);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  if (gl.getError()) throw new Error('gl error');
}
let sea=null, base=null, at=null, view=null, wave=null, waveAt=-1e9, waveKey='', waveMs=0, waveOff=false;
const still=()=>{ try{ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){ return false; } };
const animated=()=>api.motion && !waveOff && !still();
const api={
  motion:true, get waving(){ return animated(); }, get waveCanvas(){ return wave; },
  get ready(){ return state==='ready'; }, get state(){ return state; }, get error(){ return failed; }, renderer:'',
  init(img){
    if (state!=='idle' || !img.land || !img.sea || !img.field || !img.relief) return;
    try{ setup(img); state='ready'; }catch(e){ state='failed'; failed=String(e&&e.message||e); }
  },
  /* ctx: 地図のカメラ変換が掛かった2D文脈。 world: {x,y,w,h}=地図画像の置き場所（ワールド座標）
     clip: {x,y,w,h}=描く範囲（論理座標）, logical: カメラ変換を掛ける前の変換行列 */
  draw(ctx, world, clip, logical, season, now){
    if (state!=='ready') return false;
    const m=ctx.getTransform(), C=ctx.canvas;
    let x0=Math.max(0,Math.floor(logical.a*clip.x+logical.e)), y0=Math.max(0,Math.floor(logical.d*clip.y+logical.f));
    const x1=Math.min(C.width,Math.ceil(logical.a*(clip.x+clip.w)+logical.e)), y1=Math.min(C.height,Math.ceil(logical.d*(clip.y+clip.h)+logical.f));
    const w=x1-x0, h=y1-y0; if (w<2||h<2) return false;
    const cam=[m.a,m.d,m.e,m.f,w,h,x0,y0].map(v=>v.toFixed(3)).join(), key=cam+'|'+season.join()+'|'+animated();
    const dt=now-last; last=now;
    if (key!==lastKey.split('#')[0]) sinceMove=now;
    const moving=now-sinceMove<140 && lastKey!=='';
    // 動かしている間だけ軽く描き、止まったら画面の解像度で描き直す
    if (moving && dt>0 && dt<400){ slow+=((dt>34?1:-.5)); slow=Math.max(0,Math.min(30,slow)); if (slow>=12){ scaleQ=Math.max(.4,scaleQ-.15); slow=0; } }
    const q=moving?Math.min(scaleQ,.8):1, full=key+'#'+q;
    if (full!==lastKey){
      const gw=Math.max(1,Math.round(w*q)), gh=Math.max(1,Math.round(h*q));
      if (cv.width!==gw||cv.height!==gh){ cv.width=gw; cv.height=gh; }
      gl.viewport(0,0,gw,gh);
      const kx=BASE_W/world.w, ky=BASE_H/world.h, sx=kx/m.a, sy=ky/m.d;
      gl.uniform2f(U.uOrg,(x0-m.e)*sx-world.x*kx,(y0-m.f)*sy-world.y*ky);
      gl.uniform2f(U.uStep,sx*w/gw,sy*h/gh);
      gl.uniform1f(U.uH,gh); gl.uniform1f(U.uPx,Math.min(gw/w/sx,gh/h/sy));
      gl.uniform1f(U.uAnim,animated()?1:0);
      gl.uniform3f(U.uSeason,season[0],season[1],season[2]);
      const pass=only=>{ gl.uniform1f(U.uSeaOnly,only); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES,0,3); };
      if (!sea) sea=document.createElement('canvas');
      if (sea.width!==gw||sea.height!==gh){ sea.width=gw; sea.height=gh; }
      const sc=sea.getContext('2d'); pass(1); sc.globalCompositeOperation='copy'; sc.drawImage(cv,0,0);
      pass(0);
      // 描き終えた地図は別の画布へ控える（この後、同じ GPU の画布で毎回の波を描くため）
      if (!base) base=document.createElement('canvas');
      if (base.width!==gw||base.height!==gh){ base.width=gw; base.height=gh; }
      const bc=base.getContext('2d'); bc.globalCompositeOperation='copy'; bc.drawImage(cv,0,0);
      view={ox:(x0-m.e)*sx-world.x*kx, oy:(y0-m.f)*sy-world.y*ky, sx, sy, w, h, cam};
      lastKey=full;
    }
    ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.imageSmoothingEnabled=q!==1; ctx.drawImage(base,x0,y0,w,h); ctx.restore();
    at=[x0,y0,w,h,q];
    return true;
  },
  /* 直前に draw した範囲へ、海だけをもう一度重ねる */
  get sea(){ return sea; },
  drawSea(ctx){
    if (state!=='ready' || !sea || !at) return false;
    ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.imageSmoothingEnabled=at[4]!==1; ctx.drawImage(sea,at[0],at[1],at[2],at[3]); ctx.restore(); return true;
  },
  /* 動く波を重ねる。画面の半分の細かさで1秒24回まで（地図を動かした回は位置を合わせるため必ず描く） */
  drawWaves(ctx, now){
    if (state!=='ready' || !view || !at || !animated()) return false;
    if (view.cam!==waveKey || now-waveAt>=40){
      const s=Math.min(.5,1100/view.w), gw=Math.max(1,Math.min(cv.width,Math.round(view.w*s))), gh=Math.max(1,Math.min(cv.height,Math.round(view.h*s)));
      gl.viewport(0,0,gw,gh); gl.enable(gl.SCISSOR_TEST); gl.scissor(0,0,gw,gh);
      gl.uniform2f(U.uOrg,view.ox,view.oy); gl.uniform2f(U.uStep,view.sx*view.w/gw,view.sy*view.h/gh); gl.uniform1f(U.uH,gh);
      gl.uniform1f(U.uPx,Math.min(1/view.sx,1/view.sy)); gl.uniform1f(U.uTime,now/1000%3600); gl.uniform1f(U.uSeaOnly,2);
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES,0,3); gl.disable(gl.SCISSOR_TEST);
      if (!wave) wave=document.createElement('canvas');
      if (wave.width!==gw||wave.height!==gh){ wave.width=gw; wave.height=gh; }
      const wc=wave.getContext('2d'); wc.globalCompositeOperation='copy'; wc.drawImage(cv,0,cv.height-gh,gw,gh,0,0,gw,gh);
      // 遅い端末では波をやめて止め絵に戻す
      const gap=now-waveAt; if (waveKey===view.cam && gap<600){ waveMs+=((gap>90?1:-.5)); waveMs=Math.max(0,waveMs); if (waveMs>40) waveOff=true; }
      waveAt=now; waveKey=view.cam;
    }
    ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high'; ctx.drawImage(wave,at[0],at[1],at[2],at[3]); ctx.restore(); return true;
  }
};
window.SengokuMapGL=api;
})();
