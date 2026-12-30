// 盤面の光線計算（WebGL2・焼き込み専用。公開ページでは使わない）。
import { BUMPERS, POSTS, SLINGS, TARGETS } from '../../assets/pinball/engine.mjs';
import { CAMERA, FOCAL, SHIFT_X, SHIFT_Y, VIEW_H, VIEW_W } from '../../assets/pinball/view.mjs';
import { PLUNGER_TRAVEL } from '../../assets/pinball/layout.mjs';
import { BULBS, ORG, SIZE, fields } from './shapes.mjs';
import { paintBack, paintField, paintTop } from './art.mjs';
import { denoise } from './denoise.mjs';

const f = value => { const s = String(+value.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };
const vec = (...values) => `vec${values.length}(${values.map(f).join(',')})`;
const list = (type, name, items) => `const ${type} ${name}[${items.length}]=${type}[${items.length}](${items.join(',')});`;

// 照明（盤面の周りの電球・スリング板の下）: 位置と半径 / 明るさ
const GI = [
  ...BULBS.map(([x, y]) => ({ x, y, z: 21.5, r: 2.3, color: y < 130 ? [1, .86, .68] : [1, .80, .55], power: y > 505 ? 46 : y < 130 ? 58 : 40 })),
  ...SLINGS.map(([x1, y1, x2, y2], i) => ({ x: (x1 + x2) / 2 + (i ? 13 : -13), y: (y1 + y2) / 2 + 3, z: 10, r: 2.4, color: [1, .8, .58], power: 34 })),
  ...BUMPERS.map((b, i) => ({ x: b.x, y: b.y, z: 12, r: 3, color: [[.7, .92, 1], [.88, .76, 1], [1, .84, .58]][i], power: 85 }))
];

const SHADER = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o0;
uniform sampler2D uA,uB,uField,uMask,uTop,uBack;
uniform vec2 uRes; uniform int uFrame,uSpp; uniform float uEnv,uGi;
uniform vec2 uFlip; uniform vec4 uTargetZ; uniform vec3 uRing; uniform vec2 uKick; uniform float uPlunger;
uniform vec4 uLight; uniform vec3 uLightC; // 点滅する電球（1個だけ）
uniform vec4 uLamp; uniform vec3 uLampC; uniform float uLampA; // 埋め込みランプ（1個だけ） kind=w
uniform int uMaskId,uAux;
const float PI=3.14159265;
const vec2 ORG=${vec(...ORG)},SIZE=${vec(...SIZE)};
${list('vec4', 'BULB', GI.map(b => vec(b.x, b.y, b.z, b.r)))}
${list('vec3', 'BULBC', GI.map(b => vec(...b.color.map(v => v * b.power))))}
${list('vec3', 'BUMP', BUMPERS.map(b => vec(b.x, b.y, b.radius)))}
${list('vec3', 'BUMPC', [vec(.10, .58, .82), vec(.42, .20, .86), vec(.92, .50, .12)])}
${list('vec3', 'POST', POSTS.map(p => vec(...p)))}
${list('vec4', 'TARG', TARGETS.map(t => vec(...t)))}
${list('vec4', 'SLNG', SLINGS.map(s => vec(...s)))}
const vec3 DOME[2]=vec3[2](vec3(36.,38.,13.),vec3(449.,42.,13.));
const int FIELD=1,RAIL=2,DECK=3,APRON=4,PLATE=5,BODY=6,CAP=7,CHROME=8,POSTB=9,RUBBER=10,SCREW=11,TARGET=12,BAT=13,BATR=14,DOMEI=15,WALL=16,BACK=17,SPRING=18,SKIRT=19,SOCKET=20,BATCAP=21,GATE=22;

uint seed;
float rnd(){ seed=seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; w=(w>>22u)^w; return float(w)*(1./4294967296.); }
vec3 ball3(){ float z=2.*rnd()-1.,a=6.2831853*rnd(),r=sqrt(max(0.,1.-z*z)); return vec3(r*cos(a),r*sin(a),z); }

int gId;
void U(inout float d,float e,int id){ if(e<d){ d=e; gId=id; } }
float ext(float d2,float z,float zc,float h,float r){ vec2 w=vec2(d2+r,abs(z-zc)-h+r); return min(max(w.x,w.y),0.)+length(max(w,0.))-r; }
float seg(vec2 p,vec2 a,vec2 b,out float t){ vec2 q=p-a,e=b-a; t=clamp(dot(q,e)/dot(e,e),0.,1.); return length(q-e*t); }
float torus(vec2 rz,float R,float r){ return length(vec2(rz.x-R,rz.y))-r; }

float map(vec3 p){
  float d=p.z; gId=FIELD;
  vec2 uv=(p.xy-ORG)/SIZE; vec4 a=texture(uA,uv),b=texture(uB,uv);
  U(d,ext(a.r-1.7,p.z,8.6,8.6,.8),RAIL);
  U(d,ext(-a.g,p.z,7.4,7.6,.9),DECK);
  U(d,ext(a.b,p.z,19.6,1.7,1.1),APRON);
  U(d,ext(a.a,p.z,20.3,1.25,.9),PLATE);
  { float zb=a.b<0.?21.2:a.a<0.?21.5:15.; float s=max(length(vec2(b.r,p.z-zb+1.7))-3.5,-max(b.r-1.25,zb+.7-p.z)); U(d,s,SCREW); }
  U(d,ext(b.g-3.1,p.z,17.,2.2,.5),SOCKET);
  U(d,ext(p.x+8.,p.z,0.,61.,1.5),WALL); U(d,ext(488.-p.x,p.z,0.,61.,1.5),WALL); U(d,ext(p.y+12.,p.z,0.,61.,1.5),BACK);
  for(int i=0;i<3;i++){ vec2 q=p.xy-BUMP[i].xy; float r=length(q),R=BUMP[i].z,bound=max(r-R-3.,p.z-31.); if(bound>5.){ d=min(d,bound); continue; }
    U(d,ext(abs(r-R*.60)-.7,p.z,10.5,10.5,.4),BODY);
    float cone=mix(R-1.,R*.66,clamp((p.z-2.)/5.,0.,1.)); U(d,ext(r-cone,p.z,3.7,2.3,.7)*.8,SKIRT);
    float zr=mix(17.2,9.6,uRing[i]); U(d,torus(vec2(r,p.z-zr),R-1.5,1.5),CHROME); U(d,ext(abs(r-(R-3.6))-1.3,p.z,zr,.55,.3),CHROME);
    vec2 rod=vec2(abs(q.x)-(R*.78),q.y); U(d,max(length(rod)-1.1,abs(p.z-zr-4.)-6.),CHROME);
    float k=r/(R+1.6),top=22.4+4.6*(1.-k*k); vec2 w=vec2(r-(R+1.6)+1.,abs(p.z-top)-1.5+1.); U(d,(min(max(w.x,w.y),0.)+length(max(w,0.))-1.)*.86,CAP); }
  for(int i=0;i<4;i++){ vec2 q=p.xy-POST[i].xy; float r=length(q),R=POST[i].z,bound=max(r-R,p.z-23.); if(bound>5.){ d=min(d,bound); continue; }
    float an=atan(q.y,q.x); U(d,ext(r-5.4-.5*cos(an*8.),p.z,8.5,8.5,.5)*.8,POSTB); U(d,ext(r-7.2,p.z,1.,1.2,.5),POSTB); U(d,ext(r-7.4,p.z,16.4,1.1,.6),POSTB);
    U(d,torus(vec2(r,(p.z-8.2)*.86),R-3.1,3.1),RUBBER); float hx=max(abs(q.x)*.866+abs(q.y)*.5,abs(q.y)); U(d,ext(hx-3.1,p.z,19.2,1.8,.5),SCREW); }
  for(int i=0;i<2;i++){ vec4 s=SLNG[i]; vec2 mid=(s.xy+s.zw)*.5; float bound=max(length(p.xy-mid)-54.,p.z-20.); if(bound>5.){ d=min(d,bound); continue; }
    float t; vec2 e=normalize(s.zw-s.xy); vec2 n=i==0?vec2(e.y,-e.x):vec2(-e.y,e.x); vec2 q=p.xy; float raw=seg(q,s.xy,s.zw,t); float side=dot(q-s.xy,n); q-=n*uKick[i]*7.*sin(PI*t)*smoothstep(-1.,1.,side); float t2; float r=seg(q,s.xy,s.zw,t2);
    U(d,ext(abs(r-2.0)-1.0,p.z,9.,2.1,.9)*.9,RUBBER);
    float e1=length(p.xy-s.xy),e2=length(p.xy-s.zw); U(d,ext(min(e1,e2)-2.,p.z,9.8,9.8,.3),CHROME); U(d,ext(min(e1,e2)-3.6,p.z,3.,3.,.5),POSTB); U(d,ext(min(e1,e2)-3.6,p.z,16.,2.2,.5),POSTB); }
  for(int i=0;i<4;i++){ vec4 s=TARG[i]; vec2 mid=(s.xy+s.zw)*.5; float bound=length(p.xy-mid)-19.; if(bound>5.){ d=min(d,bound); continue; }
    float t; vec2 e=normalize(s.zw-s.xy),q=p.xy-mid; vec2 l=vec2(dot(q,e),dot(q,vec2(-e.y,e.x))); vec2 w=abs(l)-vec2(length(s.zw-s.xy)*.5+2.6,2.5)+.9; float b2=min(max(w.x,w.y),0.)+length(max(w,0.))-.9; U(d,ext(b2,p.z,uTargetZ[i]-15.,15.,.9),TARGET); }
  for(int i=0;i<2;i++){ vec2 pv=vec2(i==0?153.:327.,607.); float bound=max(length(p.xy-pv)-84.,p.z-17.); if(bound>5.){ d=min(d,bound); continue; }
    vec2 dir=vec2(cos(uFlip[i]),sin(uFlip[i])); vec2 q=p.xy-pv; vec2 l=vec2(dot(q,dir),abs(dot(q,vec2(-dir.y,dir.x)))); float r1=9.,r2=6.4,h=72.; float bb=(r1-r2)/h,aa=sqrt(1.-bb*bb),k=dot(l.yx,vec2(-bb,aa)); float c2=k<0.?length(l)-r1:k>aa*h?length(l-vec2(h,0.))-r2:dot(l.yx,vec2(aa,bb))-r1;
    U(d,ext(c2+1.7,p.z,8.,5.6,1.1),BAT); U(d,ext(abs(c2+1.1)-1.1,p.z,7.4,3.3,1.),BATR); float r=length(q); U(d,ext(r-4.7,p.z,14.,1.3,.6),BATCAP); }
  for(int i=0;i<2;i++){ vec3 q=vec3(p.xy-DOME[i].xy,p.z-15.); float bound=length(q)-18.; if(bound>5.){ d=min(d,bound); continue; }
    float r=length(q.xy),an=atan(q.y,q.x); float s=abs(length(vec3(q.xy,max(q.z-2.,0.)))-DOME[i].z+.8+.32*cos(an*30.))-.8; U(d,max(s,-q.z)*.8,DOMEI); U(d,ext(r-DOME[i].z-1.8,p.z,16.,1.6,.6),SOCKET); }
  { vec3 q=p-vec3(449.,0.,8.); float tip=653.+uPlunger; float bound=max(max(abs(q.x)-12.,p.z-17.),tip-6.-p.y); if(bound>5.) d=min(d,bound); else {
      float r=length(q.xz); U(d,max(r-2.1,max(tip-p.y,p.y-702.)),SPRING); vec2 w=vec2(r-5.2,abs(p.y-tip-1.6)-1.6)+.7; U(d,min(max(w.x,w.y),0.)+length(max(w,0.))-.7,RUBBER);
      float a0=tip+5.,pitch=(686.-a0)/6.,y=clamp(floor((p.y-a0)/pitch),0.,5.); float yy=p.y-a0-(y+.5)*pitch-q.x*.12*pitch*.5; U(d,(length(vec2(r-5.,yy))-.95)*.9,SPRING); } }
  { vec3 q=p-vec3(449.,127.,0.); float w=length(vec2(q.y,p.z-19.))-.8; U(d,max(w,abs(q.x)-19.),GATE); float w2=length(vec2(abs(q.x)-6.,q.y*.9+(p.z-19.)*-.35))-.55; U(d,max(w2,abs(p.z-14.)-5.),GATE); }
  return d;
}

float opaque(int id){ return id==CAP||id==PLATE||id==BODY||id==DOMEI?0.:1.; }
float thick(int id){ return id==CAP?4.2:id==PLATE?3.2:id==BODY?2.:id==DOMEI?2.4:0.; }

float march(vec3 ro,vec3 rd,float tmax,out int id){ float t=0.; id=0; for(int i=0;i<150;i++){ vec3 p=ro+rd*t; if(p.z>64.&&rd.z>0.) return tmax; float d=map(p); if(d<.012+t*.00004){ id=gId; return t; } t+=d; if(t>tmax) return tmax; } id=gId; return t; }
vec3 normal(vec3 p){ vec3 n=vec3(0); for(int i=min(uFrame,0);i<4;i++){ vec3 e=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.); n+=e*map(p+.05*e); } return normalize(n); }

vec3 lin(vec3 c){ return c*c*(c*.305306011+.682171111)+c*.012522878; }
struct Mat{ vec3 alb; float metal,rough,f0,trans; vec3 emit; };

float lampShape(vec2 q){ int kind=int(uLamp.w+.5); float r=uLamp.z;
  if(kind==1){ float c=cos(uLampA),s=sin(uLampA); q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y); float m=-1e9; for(int i=0;i<3;i++){ float a=PI+float(i)*2.0943951; m=max(m,dot(q,vec2(cos(a),sin(a)))); } return (r*.56-m); }
  if(kind==2){ return r*1.18-length(q); } 
  if(kind==4){ return min(9.-abs(q.x),1.); }
  return r-length(q); }

Mat material(int id,vec3 p,vec3 n){
  Mat m=Mat(vec3(.5),0.,.05,.05,0.,vec3(0)); vec2 uv=(p.xy-ORG)/SIZE; vec3 top=lin(texture(uTop,uv).rgb);
  if(id==FIELD){ vec3 c=lin(texture(uField,uv).rgb); vec3 k=texture(uMask,uv).rgb; m.alb=min(c*1.18,.92); m.f0=.075; m.rough=.022;
    if(k.g>.5&&k.r<.5){ m.metal=1.; m.alb=c*1.5; m.rough=.24; }
    if(uLamp.w>.5||uLamp.z>0.){ vec2 q=p.xy-uLamp.xy; float s=lampShape(q); int kind=int(uLamp.w+.5); if(s>0.){ float r=length(q)/uLamp.z;
        if(kind==3){ float L=dot(c,vec3(.3,.5,.2)); m.emit=(c*.62+uLampC*L*.75)*(1.2-.7*r*r); }
        else if(kind==4){ m.emit=uLampC*k.r*2.4; }
        else m.emit=mix(uLampC,vec3(dot(uLampC,vec3(.3,.5,.2))),-.12)*k.r*(1.9*exp(-r*r*2.6)+.85)*(.8+.4*smoothstep(-.2,.2,sin(atan(q.y,q.x)*24.))); } } }
  else if(id==RAIL){ m.alb=n.z>.6?vec3(.86,.90,.97):vec3(.24,.33,.55); m.metal=1.; m.rough=n.z>.6?.10:.26; }
  else if(id==DECK){ m.alb=top; m.f0=.05; m.rough=.09; if(n.z<.5){ m.alb=vec3(.02,.028,.06); } }
  else if(id==APRON){ m.alb=top; m.f0=.05; m.rough=.06; if(n.z<.55){ m.alb=vec3(.86,.62,.30); m.metal=1.; m.rough=.12; } }
  else if(id==PLATE){ m.alb=n.z>.5?top:vec3(.55,.45,.95); m.trans=.5; m.f0=.06; m.rough=.03; }
  else if(id==BODY){ m.alb=vec3(.86,.88,.92); m.trans=.55; m.f0=.05; m.rough=.1; }
  else if(id==CAP){ m.alb=n.z>.35?top:top*.8+.06; m.trans=.48; m.f0=.06; m.rough=.03; }
  else if(id==CHROME||id==SPRING||id==GATE){ m.alb=vec3(.90,.91,.94); m.metal=1.; m.rough=.05; }
  else if(id==SOCKET){ m.alb=vec3(.72,.70,.66); m.metal=1.; m.rough=.16; }
  else if(id==SCREW){ m.alb=vec3(.82,.80,.78); m.metal=1.; m.rough=.12; }
  else if(id==SKIRT){ vec3 c=vec3(.8); for(int i=0;i<3;i++) if(distance(p.xy,BUMP[i].xy)<BUMP[i].z+2.) c=BUMPC[i]; m.alb=c*.75+.05; m.rough=.05; }
  else if(id==POSTB){ m.alb=vec3(.42,.66,.90); m.f0=.07; m.rough=.03; }
  else if(id==RUBBER){ m.alb=p.x>434.?vec3(.05):vec3(.80,.78,.74); m.f0=.03; m.rough=.35; }
  else if(id==TARGET){ m.alb=vec3(.30,.13,.66); m.rough=.04; m.f0=.06; for(int i=0;i<4;i++){ vec4 s=TARG[i]; vec2 mid=(s.xy+s.zw)*.5; vec2 q=p.xy-mid; if(length(q)<20.){ vec2 e=normalize(s.zw-s.xy); float u=dot(q,e),v=p.z-uTargetZ[i]+10.; if(n.z<.4){ float di=abs(u)+abs(v); if(di<7.2) m.alb=vec3(.95,.86,.62); if(di<5.4) m.alb=vec3(.86,.34,.14); if(di<2.6) m.alb=vec3(.97,.9,.7); if(abs(abs(u)-10.4)<.7||abs(v-8.)<.6) m.alb=vec3(.92,.85,.7); } else m.alb=abs(u)<10.?vec3(.96,.80,.46):vec3(.30,.13,.66); } } }
  else if(id==BAT||id==BATR||id==BATCAP){ bool left=p.x<240.; vec2 pv=vec2(left?153.:327.,607.); float an=left?uFlip.x:uFlip.y; vec2 dir=vec2(cos(an),sin(an)),q=p.xy-pv; float u=dot(q,dir),v=abs(dot(q,vec2(-dir.y,dir.x)));
    vec3 tint=left?vec3(.06,.50,.74):vec3(.42,.18,.84);
    if(id==BATR){ m.alb=tint*.9+.02; m.f0=.04; m.rough=.18; }
    else if(id==BATCAP){ m.alb=vec3(.86,.58,.22); m.f0=.12; m.rough=.05; }
    else { m.alb=vec3(.90,.89,.86); m.rough=.04; m.f0=.06; if(n.z>.6){ float w=mix(4.6,2.6,u/72.); if(u>11.&&u<66.&&v<w) m.alb=tint; if(u>13.&&u<64.&&v<w-1.1) m.alb=mix(tint*1.25,vec3(.95,.95,.98),step(.5,fract((u+v*1.2)/9.))*.0); if(u>20.&&u<60.&&abs(fract((u-v*1.3)/10.)-.5)<.13&&v<w-1.1) m.alb=vec3(.97,.93,.82); } } }
  else if(id==DOMEI){ m.alb=p.x<200.?vec3(.40,.16,.86):vec3(.08,.55,.82); m.trans=.62; m.f0=.07; m.rough=.03; }
  else if(id==WALL){ float y=p.z; m.alb=mix(vec3(.05,.10,.26),vec3(.17,.07,.30),clamp(y/54.,0.,1.)); m.f0=.10; m.rough=.05; float st=fract(sin(dot(floor(p.yz*.5),vec2(12.99,78.23)))*43758.5); if(st>.985) m.alb=vec3(.8,.85,.95); if(abs(y-46.)<1.) m.alb=vec3(.85,.58,.24); if(abs(y-42.)<.5) m.alb=vec3(.2,.7,.9); if(y>57.||n.z>.5){ float e=p.x<200.?-8.-p.x:p.x-488.; m.metal=0.; m.f0=.05; m.rough=.12; m.alb=vec3(.022,.028,.062); if(e>1.6&&e<2.7||e>4.2&&e<4.7){ m.metal=1.; m.alb=vec3(.86,.60,.26); m.rough=.16; } } }
  else if(id==BACK){ vec3 c=lin(texture(uBack,vec2((p.x+8.)/496.,1.-p.z/60.)).rgb); m.alb=c*.5; m.emit=c*1.25*uEnv; if(p.z>58.||n.z>.5){ m.alb=vec3(.15,.19,.33); m.metal=1.; m.rough=.2; m.emit=vec3(0); } }
  return m;
}

float box(vec2 q,vec2 c,vec2 h,float s){ vec2 d=smoothstep(h+s,h-s,abs(q-c)); return d.x*d.y; }
vec3 env(vec3 d){ float up=max(d.z,.02); vec2 q=d.xy/up;
  vec3 c=mix(vec3(.13,.16,.27),vec3(.10,.13,.22),smoothstep(1.6,.0,length(q)));
  c+=vec3(1.,.97,.92)*3.7*(box(q,vec2(-.66,-.15),vec2(.15,.7),.12)+box(q,vec2(.66,-.15),vec2(.15,.7),.12));
  c+=vec3(.62,.82,1.)*2.0*box(q,vec2(0.,-1.55),vec2(.95,.16),.05);
  c+=vec3(.95,.62,.95)*1.1*box(q,vec2(0.,1.5),vec2(.9,.2),.08);
  return c; }

// 電球までの見通し。半透明の樹脂は色を付けて通す。
vec3 visible(vec3 ro,vec3 rd,float tmax){ vec3 T=vec3(1); float t=.02; bool inside=false; for(int i=0;i<72;i++){ if(t>=tmax) return T; float d=map(ro+rd*t); if(d<.012){ int id=gId; if(opaque(id)>.5) return vec3(0); if(!inside){ vec3 p=ro+rd*t; vec3 tint=id==BODY?vec3(.9):id==DOMEI?(p.x<200.?vec3(.55,.25,1.):vec3(.2,.75,1.)):sqrt(lin(texture(uTop,(p.xy-ORG)/SIZE).rgb)); T*=tint*.62; inside=true; } t+=.5; } else { inside=false; t+=max(d,.02); } } return T*step(tmax,t+1.); }

vec3 trace(vec3 ro,vec3 rd,out int first){
  vec3 L=vec3(0),T=vec3(1); bool spec=true; first=0;
  for(int b=0;b<6;b++){
    float tb=1e6; vec3 glow=vec3(0);
    if(spec){ if(uGi>0.) for(int i=0;i<BULB.length();i++){ vec3 q=ro-BULB[i].xyz; float B=dot(q,rd),C=dot(q,q)-BULB[i].w*BULB[i].w,D=B*B-C; if(D>0.){ float t=-B-sqrt(D); if(t>.01&&t<tb){ tb=t; glow=BULBC[i]/max(BULBC[i].r,max(BULBC[i].g,BULBC[i].b))*vec3(3.4,2.5,1.5)*uGi; } } }
      if(uLight.w>0.){ vec3 q=ro-uLight.xyz; float B=dot(q,rd),C=dot(q,q)-uLight.w*uLight.w,D=B*B-C; if(D>0.){ float t=-B-sqrt(D); if(t>.01&&t<tb){ tb=t; glow=uLightC/(uLight.w*uLight.w)*.5; } } } }
    int id; float t=march(ro,rd,min(tb,1500.),id);
    if(tb<1e5&&t>=tb-.01){ L+=T*min(glow,vec3(b==0?14.:5.)); break; }
    if(id==0){ L+=T*env(rd)*uEnv; break; }
    if(b==0) first=id;
    vec3 p=ro+rd*t,n=normal(p); if(dot(n,rd)>0.) n=-n;
    Mat m=material(id,p,n); L+=T*m.emit*(b==0?1.:spec?.8:1.);
    float c=clamp(-dot(rd,n),0.,1.),F=m.f0+(1.-m.f0)*pow(1.-c,5.)*(1.-m.rough); 
    float ps=m.metal>.5?1.:clamp(F*1.6,.08,.7);
    if(rnd()<ps){ T*=m.metal>.5?m.alb+(1.-m.alb)*pow(1.-c,5.):vec3(F/ps); rd=normalize(reflect(rd,n)+m.rough*ball3()*sqrt(rnd())); if(dot(rd,n)<.01) rd=normalize(rd+n*(.02-dot(rd,n))); ro=p+n*.04; spec=true; }
    else { T*=m.alb*(1.-F)/(1.-ps);
      // 近い電球ほど選ばれやすくして1個だけ調べる
      float sum=0.; vec4 pick=vec4(0); vec3 pc=vec3(0); float pw=0.;
      if(uGi>0.) for(int i=0;i<BULB.length();i++){ vec3 l=BULB[i].xyz-p; float d2=dot(l,l); float facing=dot(l,n)*inversesqrt(d2); float w=BULBC[i].r/(d2+30.)*(facing>0.?.12+facing:.02+m.trans*-facing); sum+=w; if(rnd()*sum<w){ pick=BULB[i]; pc=BULBC[i]*uGi; pw=w; } }
      if(uLight.w>0.){ vec3 l=uLight.xyz-p; float w=uLightC.r+uLightC.g+uLightC.b; w/=dot(l,l)+30.; sum+=w; if(rnd()*sum<w){ pick=uLight; pc=uLightC; pw=w; } }
      if(pw>0.){ vec3 l=pick.xyz+ball3()*pick.w-p; float d2=max(dot(l,l),pick.w*pick.w),dist=sqrt(d2); l/=dist; float cs=dot(l,n); float w=cs>0.?(1.-m.trans):m.trans; if(w>0.){ float s=cs>0.?1.:-1.; float th=thick(id); vec3 q=p+(cs>0.?n*.05:-n*(th+.1)); vec3 v=visible(q,l,dist-pick.w*1.05-(cs>0.?0.:th)); L+=min(T*w*v*pc*abs(cs)/d2*(sum/pw)*8.,vec3(b==0?60.:6.)); } }
      if(rnd()<m.trans){ ro=p-n*(thick(id)+.1); n=-n; } else ro=p+n*.05;
      rd=normalize(n+ball3()*.999); spec=false; }
    float q=max(T.r,max(T.g,T.b)); if(b>1){ if(rnd()>q) break; T/=min(q,1.); }
  }
  return L; }

void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); uvec2 ip=uvec2(gl_FragCoord.xy);
  vec3 sum=vec3(0); float cover=0.;
  for(int s=0;s<uSpp;s++){ seed=(ip.x*1973u+ip.y*9277u+uint(uFrame*uSpp+s)*26699u)|1u; rnd(); seed^=ip.y*7919u+uint(uFrame*uSpp+s)*104729u; rnd();
    vec2 j=vec2(rnd()+rnd(),rnd()+rnd())-.5; vec2 v=(px-.5+j)/uRes*${vec(VIEW_W, VIEW_H)};
    float ix=(v.x-${f(SHIFT_X)})/${f(FOCAL)},iy=(${f(SHIFT_Y)}-v.y)/${f(FOCAL)}; const float cs=${f(CAMERA.cos)},sn=${f(CAMERA.sin)};
    vec3 rd=normalize(vec3(ix,-sn-iy*cs,-cs+iy*sn)),ro=${vec(CAMERA.x, CAMERA.y, CAMERA.z)}; ro+=rd*((63.-ro.z)/rd.z); int id;
#ifdef AUX
    { float t=march(ro,rd,1500.,id); vec3 p=ro+rd*t; vec3 n=normal(p); Mat m=material(id,p,n); sum+=uAux==0?(m.metal>.5&&id!=FIELD?vec3(1.):m.alb):n; cover+=p.z; }
#elif defined(MASK)
    { float t=march(ro,rd,1500.,id); vec3 p=ro+rd*t; int k=0; if(id==APRON||id==SCREW&&p.y>520.&&p.z>18.) k=1; else if(id==PLATE) k=p.x<234.?2:3; else if(id==CAP||id==BODY||id==CHROME||id==SKIRT){ for(int i=0;i<3;i++) if(distance(p.xy,BUMP[i].xy)<BUMP[i].z+3.) k=4+i; }
      else if(id==TARGET){ for(int i=0;i<4;i++) if(distance(p.xy,(TARG[i].xy+TARG[i].zw)*.5)<20.) k=7+i; } else if(id==RAIL||id==DECK||id==SOCKET){ if(p.y>505.&&p.x<236.) k=11; else if(p.y>488.&&p.x<431.) k=12; }
      if(k==0&&(id==POSTB||id==RUBBER||id==SCREW)) for(int i=0;i<4;i++) if(distance(p.xy,POST[i].xy)<POST[i].z+1.) k=13+i;
      if(k==uMaskId) cover+=1.; }
#else
    { vec3 c=trace(ro,rd,id); if(!any(isnan(c))&&!any(isinf(c))) sum+=min(c,vec3(24.)); }
#endif
  }
#ifdef AUX
  o0=vec4(sum,cover);
#elif defined(MASK)
  o0=vec4(cover);
#else
  o0=vec4(sum,float(uSpp));
#endif
}`;

export class Tracer {
  constructor(scale) {
    this.width = Math.round(VIEW_W * scale); this.height = Math.round(VIEW_H * scale); this.scale = scale;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 4;
    const gl = this.gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
    for (const name of ['EXT_color_buffer_float', 'EXT_float_blend', 'OES_texture_float_linear']) if (!gl.getExtension(name)) throw new Error(name + ' が使えません');
    this.programs = {};
    this.use('LIGHT');
    const field = fields(); this.art = { ...paintField(), top: paintTop(), back: paintBack() };
    [[0, 'uA', field.a], [1, 'uB', field.b], [2, 'uField', this.art.canvas], [3, 'uMask', this.art.mask], [4, 'uTop', this.art.top], [5, 'uBack', this.art.back]].forEach(([unit, name, data]) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      if (data instanceof Float32Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, field.width, field.height, 0, gl.RGBA, gl.FLOAT, data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data);
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    });
    gl.activeTexture(gl.TEXTURE7); this.target = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.target); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.width, this.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.target, 0);
    gl.viewport(0, 0, this.width, this.height); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  }

  /** 光線計算用と、見え方の範囲（マスク）用でプログラムを分ける。1本にまとめるとコンパイルに数十秒かかる。 */
  use(key) {
    const { gl } = this;
    if (!this.programs[key]) {
      const program = gl.createProgram(), source = SHADER.replace('#version 300 es', '#version 300 es\n#define ' + key);
      for (const [type, code] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0,1); }'], [gl.FRAGMENT_SHADER, source]]) {
        const shader = gl.createShader(type); gl.shaderSource(shader, code); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      this.programs[key] = program;
    }
    gl.useProgram(this.programs[key]);
    this.uniform = name => gl.getUniformLocation(this.programs[key], name);
    ['uA', 'uB', 'uField', 'uMask', 'uTop', 'uBack'].forEach((name, unit) => gl.uniform1i(this.uniform(name), unit));
    return this.programs[key];
  }

  /** region=[x,y,w,h]（出力画素）。線形RGBの Float32Array（w*h*4）を返す。 */
  async render({ region = [0, 0, this.width, this.height], spp = 64, env = 1, gi = 1, flip = [.32, Math.PI - .32], targets = [21, 21, 21, 21], ring = [0, 0, 0], kick = [0, 0], plunger = 0, light = null, lamp = null, mask = 0, aux = -1, clean = true } = {}) {
    const options = arguments[0] ?? {}; this.use(aux >= 0 ? 'AUX' : mask ? 'MASK' : 'LIGHT');
    const { gl } = this, u = this.uniform, [x, y, w, h] = region, bottom = this.height - y - h, flat = mask || aux >= 0, per = flat ? 16 : 2;
    gl.uniform2f(u('uRes'), this.width, this.height); gl.uniform1i(u('uSpp'), per); gl.uniform1i(u('uMaskId'), mask); gl.uniform1i(u('uAux'), Math.max(0, aux));
    gl.uniform1f(u('uEnv'), env); gl.uniform1f(u('uGi'), gi); gl.uniform2f(u('uFlip'), ...flip); gl.uniform4f(u('uTargetZ'), ...targets); gl.uniform3f(u('uRing'), ...ring); gl.uniform2f(u('uKick'), ...kick); gl.uniform1f(u('uPlunger'), plunger * PLUNGER_TRAVEL);
    gl.uniform4f(u('uLight'), ...(light ? [light.x, light.y, light.z, light.r] : [0, 0, 0, 0])); gl.uniform3f(u('uLightC'), ...(light ? light.color.map(v => v * light.power) : [0, 0, 0]));
    gl.uniform4f(u('uLamp'), ...(lamp ? [lamp.x, lamp.y, lamp.r, { round: 0, arrow: 1, star: 2, wide: 3, chevron: 4 }[lamp.kind]] : [0, 0, 0, 0])); gl.uniform3f(u('uLampC'), ...(lamp ? lamp.color : [0, 0, 0])); gl.uniform1f(u('uLampA'), lamp?.angle ?? 0);
    gl.scissor(x, bottom, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const tile = 192, frames = Math.max(1, Math.round(spp / per)), pixel = new Float32Array(4), read = () => { const data = new Float32Array(w * h * 4); gl.readPixels(x, bottom, w, h, gl.RGBA, gl.FLOAT, data); return data; }; let half = null;
    for (let frame = 0; frame < frames; frame++) {
      gl.uniform1i(u('uFrame'), frame);
      for (let ty = 0; ty < h; ty += tile) for (let tx = 0; tx < w; tx += tile) { gl.scissor(x + tx, bottom + ty, Math.min(tile, w - tx), Math.min(tile, h - ty)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.readPixels(x, bottom, 1, 1, gl.RGBA, gl.FLOAT, pixel);
      if (gl.isContextLost()) throw new Error('GPU の接続が切れました');
      if (!flat && clean && frame === Math.floor(frames / 2) - 1) half = read();
      if (frame % 8 === 7) await new Promise(resolve => setTimeout(resolve));
    }
    const upright = raw => { const out = new Float32Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = ((h - 1 - j) * w + i) * 4, b = (j * w + i) * 4, k = 1 / (flat ? frames * per : raw[a + 3]); for (let c = 0; c < 4; c++) out[b + c] = raw[a + c] * k; } return out; };
    const out = upright(read());
    if (flat || !half) return out;
    const albedo = await this.render({ ...options, spp: 32, aux: 0 }), shape = await this.render({ ...options, spp: 32, aux: 1 });
    return denoise(out, upright(half), albedo, shape, w, h);
  }
}
