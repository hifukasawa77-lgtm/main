/* 質感づくり: 舗装・土・石・建物の壁などを、読み込み時にGPUで焼く（色・凹凸・粗さ・金属）。画像ファイルは使わない */
(function () {
  'use strict';
  const K = window.KART, { G, rng, clamp, lerp } = K;
  const VS = 'out vec2 vUV;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUV=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  K.FULL_VS = VS;
  const NOISE = G.chunks.noise = `
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
float hs(ivec2 p,int s){return float(pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(s)))))*2.3283064e-10;}
ivec2 wr(ivec2 p,ivec2 n){return ivec2(((p.x%n.x)+n.x)%n.x,((p.y%n.y)+n.y)%n.y);}
vec2 hs2(ivec2 p,int s){return vec2(hs(p,s),hs(p,s+91));}
float g1(ivec2 p,vec2 f,int s){float a=hs(p,s)*6.2831853;return cos(a)*f.x+sin(a)*f.y;}
float gn(vec2 q,ivec2 n,int s){vec2 f=fract(q);ivec2 a=wr(ivec2(floor(q)),n),b=wr(a+1,n);vec2 u=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(g1(a,f,s),g1(ivec2(b.x,a.y),f-vec2(1.,0.),s),u.x),mix(g1(ivec2(a.x,b.y),f-vec2(0.,1.),s),g1(b,f-1.,s),u.x),u.y)*1.4;}
float fb(vec2 uv,ivec2 n,int o,int s){float a=.5,r=0.;for(int i=0;i<o;i++){r+=a*gn(uv*vec2(n),n,s+i*7);n*=2;a*=.5;}return r;}
vec3 wo(vec2 uv,ivec2 n,int s){vec2 q=uv*vec2(n),f=fract(q);ivec2 i=ivec2(floor(q));float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=ivec2(x,y);ivec2 w=wr(i+c,n);vec2 d=vec2(c)+hs2(w,s)-f;float l=dot(d,d);if(l<a){b=a;a=l;id=hs(w,s+5);}else if(l<b)b=l;}return vec3(sqrt(a),sqrt(b),id);}
float bx(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float st(float a,float b,float v){return smoothstep(a,b,v);}
`;
  // 各材質: S.a=色(線形) S.h=高さ S.r=粗さ S.m=金属 S.g=ガラス
  const BAKE = `in vec2 vUV;layout(location=0)out vec4 oA;layout(location=1)out vec4 oN;struct Sf{vec3 a;float h,r,m,g;};
#include noise
MATERIAL
void main(){Sf s=surf(vUV);oA=vec4(s.a,1.-s.g);oN=vec4(s.h,s.r,s.m,1.);}`;
  // 高さの差から凹凸の向きを求める
  const NRM = `in vec2 vUV;out vec4 o;uniform sampler2D uT0;uniform vec4 uPa;void main(){ivec2 p=ivec2(gl_FragCoord.xy),n=textureSize(uT0,0)-1;vec4 c=texelFetch(uT0,p,0);float hx=texelFetch(uT0,(p+ivec2(1,0))&n,0).r-texelFetch(uT0,(p-ivec2(1,0))&n,0).r,hy=texelFetch(uT0,(p+ivec2(0,1))&n,0).r-texelFetch(uT0,(p-ivec2(0,1))&n,0).r;vec3 q=normalize(vec3(-hx*uPa.x,-hy*uPa.y,1.));o=vec4(q.xy*.5+.5,c.g,c.b);}`;
  const FACADE = `
Sf wall(vec2 uv){Sf s;s.m=0.;s.g=0.;s.r=.88;float f=fb(uv,ivec2(5),5,3),g=fb(uv,ivec2(60),3,8);
#if WALL==1
vec2 q=uv*vec2(BRX,BRY);float row=floor(q.y);q.x+=mod(row,2.)*.5;ivec2 c=wr(ivec2(floor(q)),ivec2(BRX,BRY));vec2 l=fract(q)-.5;float e=bx(l*vec2(3.,1.),vec2(1.44,.41),.06);float b=st(.05,-.05,e);float id=hs(c,4);s.a=mix(vec3(.42,.39,.35),mix(vec3(.34,.13,.075),vec3(.21,.075,.045),id)*(1.+.5*g),b);s.h=.75+.12*b+.04*g;
#elif WALL==2
vec2 q=uv*vec2(BRX,BRY);float row=floor(q.y);q.x+=mod(row,2.)*.5;ivec2 c=wr(ivec2(floor(q)),ivec2(BRX,BRY));vec2 l=fract(q)-.5;float e=bx(l*vec2(2.,1.),vec2(.985,.485),.03);float b=st(.02,-.02,e);float id=hs(c,4);s.a=vec3(.60,.54,.45)*(.86+.2*id+.22*f+.18*g)*(.6+.4*b);s.h=.72+.13*b+.05*g;
#elif WALL==3
s.a=vec3(.47,.46,.44)*(1.+.3*f+.12*g);s.h=.85+.02*g;
#else
s.a=vec3(.62,.59,.54)*(1.+.22*f+.08*g);s.h=.85+.02*g;
#endif
float drip=fb(vec2(uv.x,uv.y*.08),ivec2(40,2),3,21);s.a*=1.-.28*st(.05,.5,drip+f*.4);return s;}
Sf surf(vec2 uv){Sf s=wall(uv);uv=fract(uv);vec2 q=uv*vec2(NX,NY);ivec2 c=ivec2(floor(q));vec2 l=fract(q);float id=hs(c,31),id2=hs(c,57);vec2 lo=vec2(.5-WW*.5,WB),hi=vec2(.5+WW*.5,WT);vec2 ce=(lo+hi)*.5,ha=(hi-lo)*.5;vec2 asp=vec2(1.,BAYR);
vec2 p=(l-ce)*asp;vec2 hb=ha*asp;float d=bx(p,hb,.004);
#if ARCH==1
{float r=hb.x;vec2 pa=p-vec2(0.,hb.y-r);d=pa.y>0.?length(pa)-r:max(d,abs(p.x)-r);}
#elif ARCH==2
{float r=hb.x*1.7;vec2 pa=p-vec2(0.,hb.y-hb.x*1.35);if(pa.y>0.)d=length(vec2(abs(pa.x)+r-hb.x,pa.y))-r;}
#endif
#if FLOORLINE==1
float fl=st(.045,.03,abs(l.y-.02))+st(.045,.03,abs(l.y-1.02));s.h+=.14*fl;s.a*=1.+.10*fl;
#endif
#if PILASTER==1
float pi=st(.075,.065,min(l.x,1.-l.x));s.h+=.16*pi;s.a*=1.+.06*pi;
#endif
// 窓枠のまわりの石（見付け）
float tr=st(TRIM,TRIM-.008,d)*st(-.004,.004,d);s.h+=.10*tr;s.a=mix(s.a,TRIMC,tr*TRIMK);
float sill=st(.012,.004,bx(p+vec2(0.,hb.y+.02),vec2(hb.x+.05,.018),.004));s.h=max(s.h,1.1*sill);s.a=mix(s.a,TRIMC,sill*TRIMK);
float in1=st(.003,-.003,d);if(in1>0.){float fr=st(-FRAME-.004,-FRAME+.002,d);vec2 g=(l-lo)/(hi-lo);vec2 mu=abs(fract(g*vec2(MULX,MULY)+.5)-.5)/vec2(MULX,MULY)*(hi-lo)*asp;fr=max(fr,step(.5,float(MULX-1))*st(FRAME*.55,FRAME*.35,mu.x)*step(.02,g.x)*step(g.x,.98));fr=max(fr,step(.5,float(MULY-1))*st(FRAME*.55,FRAME*.35,mu.y)*step(.02,g.y)*step(g.y,.98));
 float fold=.5+.5*sin(g.x*90.+3.*sin(g.x*13.+id*9.));vec3 inner=vec3(.018,.02,.024)+vec3(.05,.045,.04)*st(.55,1.,g.y)*id2;
 float cu=id<.42?st(.0,.02,abs(g.x-.5)-mix(.1,.42,id2)):0.;inner=mix(inner,mix(vec3(.30,.28,.24),vec3(.42,.40,.37),id2)*(.55+.45*fold),cu*.75);
 float bl=(id>.42&&id<.62)?step(1.-mix(.25,.9,id2),g.y):0.;inner=mix(inner,vec3(.38,.37,.34)*(.7+.3*step(.3,fract(g.y*26.))),bl*.8);
 vec3 fc=FRAMEC;Sf w;w.a=mix(inner,fc,fr);w.h=mix(.30,.46,fr);w.r=mix(.06,.5,fr);w.m=0.;w.g=1.-fr;s.a=mix(s.a,w.a,in1);s.h=mix(s.h,w.h,in1);s.r=mix(s.r,w.r,in1);s.g=w.g*in1;}
#if SPAND==1
float sp=st(WB,WB-.01,l.y);s.a=mix(s.a,SPANDC*(1.+.1*id),sp);s.r=mix(s.r,.22,sp);s.h=mix(s.h,.42,sp);float ve=st(.03,.02,min(l.x,1.-l.x));s.a=mix(s.a,FRAMEC,ve);s.h=mix(s.h,.8,ve);s.r=mix(s.r,.35,ve);s.g*=1.-ve;s.m=ve*.0;
#endif
#if BALC==1
// 手すりと床板（奥の窓に影を落とす）
float sl=st(.10,.095,l.y);s.a=mix(s.a,vec3(.55,.54,.52)*(1.+.2*fb(uv,ivec2(9),3,2)),sl);s.h=mix(s.h,1.5,sl);s.g*=1.-sl;s.r=mix(s.r,.85,sl);float rl=step(.10,l.y)*step(l.y,.40);float ra=max(st(.012,.008,abs(l.y-.395)),st(.13,.10,abs(fract(l.x*float(BARS))-.5)));float pan=id>.0?float(BPAN):0.;float rr=max(ra,pan)*rl;s.a=mix(s.a,mix(vec3(.10,.10,.105),vec3(.60,.60,.58),pan),rr);s.h=mix(s.h,1.45,rr);s.g*=1.-rr;s.r=mix(s.r,.5,rr);s.a*=1.-.45*st(.86,1.,l.y);
#endif
return s;}`;
  // 1行=1材質。tile=[横m,縦m] amp=凹凸の深さm win=[窓の列,段]
  const F = (tile, win, d, amp = .16) => ({ tile, amp, win, src: Object.entries(Object.assign({ NX: win[0], NY: win[1], WALL: 0, ARCH: 0, WW: .5, WB: .28, WT: .82, FRAME: .018, MULX: 2, MULY: 1, TRIM: .05, TRIMC: 'vec3(.6,.57,.52)', TRIMK: '.5', FRAMEC: 'vec3(.55,.55,.54)', SPAND: 0, SPANDC: 'vec3(.05,.07,.09)', BALC: 0, BARS: 20, BPAN: 0, FLOORLINE: 0, PILASTER: 0, BRX: 40, BRY: 172, BAYR: ((tile[1] / win[1]) / (tile[0] / win[0])).toFixed(4) }, d)).map(([k, v]) => `#define ${k} ${v}\n`).join('') + FACADE });
  const MATS = {
    asphalt: { tile: [2.6, 2.6], amp: .004, src: `Sf surf(vec2 uv){Sf s;vec3 a=wo(uv,ivec2(170),1),b=wo(uv,ivec2(95),2);float big=fb(uv,ivec2(3),5,4),fi=fb(uv,ivec2(260),2,9);float st1=st(.62,.22,a.x),st2=st(.5,.2,b.x)*step(.55,b.z);float t=max(st1*.75,st2);float id=mix(a.z,b.z,step(st1*.75,st2));vec3 stone=mix(vec3(.075,.074,.073),vec3(.23,.222,.21),id*id);s.a=mix(vec3(.040,.040,.041),stone,t*.8)*(1.+.35*big+.2*fi);s.h=t*(.6+.4*id)+.25*fi;s.r=.93-.1*t*id;s.m=0.;s.g=0.;return s;}` },
    concrete: { tile: [4, 4], amp: .006, src: `Sf surf(vec2 uv){Sf s;float f=fb(uv,ivec2(3),6,1),g=fb(uv,ivec2(90),3,2);vec3 p=wo(uv,ivec2(34),5);float hole=st(.12,.03,p.x)*step(.72,p.z);float dr=fb(vec2(uv.x,uv.y*.15),ivec2(26,3),4,12);float ln=min(abs(fract(uv.y*2.)-.5),abs(fract(uv.x)-.5));float jo=st(.004,.0015,.5-max(abs(fract(uv.y*2.)-.5),abs(fract(uv.x)-.5)));s.a=vec3(.44,.43,.405)*(1.+.38*f+.12*g)*(1.-.35*st(.0,.55,dr))*(1.-.6*hole)*(1.-.45*jo);s.h=.6+.08*g+.1*f-.6*hole-.5*jo;s.r=.86+.08*f;s.m=0.;s.g=0.;return s;}` },
    grass: { tile: [2.6, 2.6], amp: .035, src: `Sf surf(vec2 uv){Sf s;float mo=fb(uv,ivec2(4),4,1);vec3 so=mix(vec3(.060,.047,.030),vec3(.10,.078,.048),fb(uv,ivec2(50),3,6)+.5);s.a=so;s.h=.0;s.r=.95;s.m=0.;s.g=0.;for(int L=0;L<5;L++){int n=26+L*9;vec2 q=uv*float(n);ivec2 i=ivec2(floor(q));vec2 f=fract(q);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=wr(i+ivec2(x,y),ivec2(n));vec2 o=vec2(x,y)+hs2(c,L*13+3)-f;float a=hs(c,L*13+7)*6.283;float le=.75+.55*hs(c,L+40);vec2 d=vec2(cos(a),sin(a));vec2 p=-o;float t=clamp(dot(p,d)/le,0.,1.);vec2 nn=vec2(-d.y,d.x);float bend=(hs(c,L+77)-.5)*.5*t*t;float e=abs(dot(p,nn)-bend);float al=dot(p,d);if(al<0.||al>le)continue;float w=.075*(1.-t*.85);if(e<w){float hh=(float(L)+t*.9+.3*hs(c,L+9))/5.6*(1.-.35*e/w);if(hh>s.h){float id=hs(c,L*13+21);vec3 g=mix(vec3(.050,.088,.020),vec3(.135,.190,.050),id);g=mix(g,vec3(.32,.27,.13),step(.86,hs(c,L+60))*.75);s.a=g*(.42+.75*t)*(1.+.35*mo)*(.8+.4*(1.-e/w));s.h=hh;s.r=.72;}}}}return s;}` },
    dirt: { tile: [3, 3], amp: .02, src: `Sf surf(vec2 uv){Sf s;float f=fb(uv,ivec2(4),6,1),g=fb(uv,ivec2(70),3,2);vec3 p=wo(uv,ivec2(44),5),q=wo(uv,ivec2(110),6);float a=st(.42,.25,p.x)*step(.62,p.z),b=st(.45,.25,q.x)*step(.4,q.z);s.a=vec3(.215,.158,.105)*(1.+.5*f+.25*g);s.a=mix(s.a,mix(vec3(.16,.15,.14),vec3(.40,.37,.33),fract(p.z*17.)),max(a,b*.7));s.h=.25+.25*f+.08*g+a*.5*(1.-p.x)+b*.2;s.r=.94;s.m=0.;s.g=0.;return s;}` },
    gravel: { tile: [2, 2], amp: .028, src: `Sf surf(vec2 uv){Sf s;vec3 a=wo(uv,ivec2(52),1),b=wo(uv,ivec2(100),2);float h1=st(.65,.0,a.x),h2=st(.6,.0,b.x)*.55;float id=h1>h2?a.z:b.z;float g=fb(uv,ivec2(160),2,3);s.h=max(h1,h2);s.a=mix(vec3(.17,.155,.135),vec3(.50,.47,.42),id)*(.45+.6*s.h)*(1.+.25*g);s.r=.88;s.m=0.;s.g=0.;return s;}` },
    sand: { tile: [5, 5], amp: .03, src: `Sf surf(vec2 uv){Sf s;float w=fb(uv,ivec2(3),4,1),g=fb(uv,ivec2(190),2,2),f=fb(uv,ivec2(6),5,5);float r=sin((uv.y*24.+w*2.4+.35*sin(uv.x*6.283*2.))*6.2831853);s.h=.5+.24*r*(.6+.8*w)+.2*f+.05*g;s.a=vec3(.60,.445,.275)*(1.+.12*r*.5+.2*f+.18*g);s.r=.93;s.m=0.;s.g=0.;return s;}` },
    snow: { tile: [5, 5], amp: .045, src: `Sf surf(vec2 uv){Sf s;float f=fb(uv,ivec2(4),6,1),g=fb(uv,ivec2(120),3,2);vec3 p=wo(uv,ivec2(9),4);s.h=.5+.55*f+.03*g-.10*st(.35,.1,p.x);s.a=vec3(.80,.825,.86)*(1.+.05*f+.05*g);s.r=.62+.2*g;s.m=0.;s.g=0.;return s;}` },
    ashlar: { tile: [4, 4], amp: .02, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*vec2(4.,8.);float row=floor(q.y);q.x+=mod(row,2.)*.5;ivec2 c=wr(ivec2(floor(q)),ivec2(4,8));vec2 l=(fract(q)-.5)*vec2(2.,1.);float f=fb(uv,ivec2(6),6,2),g=fb(uv,ivec2(80),3,5);vec3 pi=wo(uv,ivec2(60),8);float e=bx(l,vec2(.985,.485),.05)+.012*g;float b=st(.012,-.025,e);float id=hs(c,3);s.h=.35+.5*b+.08*f+.04*g-.12*st(.2,.05,pi.x)*step(.6,pi.z);s.a=vec3(.58,.55,.50)*(.78+.34*id+.3*f+.15*g)*(.45+.55*b);s.r=.9;s.m=0.;s.g=0.;return s;}` },
    brick: { tile: [2, 2], amp: .012, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*vec2(9.,26.);float row=floor(q.y);q.x+=mod(row,2.)*.5;ivec2 c=wr(ivec2(floor(q)),ivec2(9,26));vec2 l=(fract(q)-.5)*vec2(3.,1.);float g=fb(uv,ivec2(70),4,5),f=fb(uv,ivec2(4),4,8);float e=bx(l,vec2(1.42,.40),.07)+.03*g;float b=st(.03,-.03,e);float id=hs(c,3);s.h=.3+.6*b+.12*g;s.a=mix(vec3(.40,.375,.34)*(1.+.3*g),mix(vec3(.36,.135,.08),vec3(.19,.07,.045),id)*(1.+.5*g+.3*f),b);s.r=.9;s.m=0.;s.g=0.;return s;}` },
    rooftile: { tile: [2.4, 2.4], amp: .07, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*vec2(10.,8.);ivec2 c=wr(ivec2(floor(q)),ivec2(10,8));vec2 l=fract(q);float x=abs(l.x-.5)*2.;float ro=sqrt(max(0.,1.-x*x*1.25));float f=fb(uv,ivec2(5),5,2),g=fb(uv,ivec2(90),2,3);float lap=l.y;s.h=.15+.55*ro+.28*lap;s.a=vec3(.56)*(.75+.4*hs(c,3)+.35*f+.2*g)*(.35+.65*st(.0,.35,ro+.1))*(1.-.55*st(.90,1.,lap)*1.);s.r=.72+.15*f;s.m=0.;s.g=0.;return s;}` },
    bark: { tile: [1.2, 1.2], amp: .035, src: `Sf surf(vec2 uv){Sf s;float w=fb(uv,ivec2(6,3),4,1);float r=1.-abs(gn(vec2(uv.x*16.+w*2.2,uv.y*4.),ivec2(16,4),4)*2.);float r2=1.-abs(gn(vec2(uv.x*36.+w*3.,uv.y*9.),ivec2(36,9),6)*2.);float g=fb(uv,ivec2(80),3,7);s.h=.55*r+.3*r2+.12*g;s.a=vec3(.155,.118,.085)*(.35+.9*s.h)*(1.+.4*w);s.r=.95;s.m=0.;s.g=0.;return s;}` },
    paver: { tile: [3.2, 3.2], amp: .008, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*vec2(8.,8.);float row=floor(q.y);q.x+=mod(row,2.)*.5;ivec2 c=wr(ivec2(floor(q)),ivec2(8,8));vec2 l=fract(q)-.5;float f=fb(uv,ivec2(4),5,2),g=fb(uv,ivec2(110),3,5);float e=bx(l,vec2(.487,.487),.03)+.008*g;float b=st(.008,-.012,e);float id=hs(c,3);s.h=.3+.6*b+.06*g+.12*(id-.5);s.a=vec3(.36,.35,.335)*(.78+.36*id+.4*f+.2*g)*(.38+.62*b);s.r=.86-.1*id;s.m=0.;s.g=0.;return s;}` },
    cobble: { tile: [2.4, 2.4], amp: .03, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*vec2(20.,20.);float row=floor(q.y);q.x+=mod(row,2.)*.5+.3*gn(uv*8.,ivec2(8),3);ivec2 c=wr(ivec2(floor(q)),ivec2(20,20));vec2 l=fract(q)-.5+(hs2(c,9)-.5)*.10;float g=fb(uv,ivec2(110),3,5),f=fb(uv,ivec2(4),4,2);float e=bx(l,vec2(.43,.41)+(hs2(c,12)-.5)*.06,.16);float b=st(.05,-.13,e);float id=hs(c,3);s.h=.85*b+.08*g;s.a=mix(vec3(.09,.08,.07),mix(vec3(.16,.155,.15),vec3(.33,.31,.285),id)*(1.+.3*g+.35*f),st(.05,.4,b));s.r=.8-.25*b;s.m=0.;s.g=0.;return s;}` },
    rock: { tile: [7, 7], amp: .5, src: `Sf surf(vec2 uv){Sf s;float f=fb(uv,ivec2(3),7,1);vec3 c=wo(uv+.03*vec2(fb(uv,ivec2(6),4,8)),ivec2(5,8),4);float cr=st(.0,.12,c.y-c.x);float r=1.-abs(fb(uv,ivec2(5),6,11)*2.);s.h=.45*r+.35*f+.25*cr;s.a=vec3(.30,.275,.245)*(.55+.6*r+.5*f)*(.5+.5*cr);s.r=.92;s.m=0.;s.g=0.;return s;}` },
    plain: { tile: [2, 2], amp: .0012, src: `Sf surf(vec2 uv){Sf s;float f=fb(uv,ivec2(5),5,1),g=fb(uv,ivec2(120),2,2);s.h=.5+.3*g+.2*f;s.a=vec3(.80)*(1.+.05*f+.03*g);s.r=.5+.05*f;s.m=0.;s.g=0.;return s;}` },
    worn: { tile: [3, 3], amp: .004, src: `Sf surf(vec2 uv){Sf s;float f=fb(uv,ivec2(4),6,1),g=fb(uv,ivec2(70),4,2);float sc=fb(vec2(uv.x*1.,uv.y),ivec2(6,90),3,4);float ch=st(.16,.30,f*.8+g*.6);s.h=.6-.3*ch+.06*g;s.a=mix(vec3(.80)*(1.+.12*f-.18*st(.1,.5,sc)),vec3(.30,.27,.24),ch*.75);s.r=.55+.35*ch;s.m=0.;s.g=0.;return s;}` },
    carbon: { tile: [.06, .06], amp: .0006, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*8.;vec2 i=floor(q),f=fract(q);bool v=mod(i.x+i.y,4.)<2.;float t=v?f.x:f.y;float a=v?f.y:f.x;s.h=.5+.4*sin(t*3.14159);float th=.8+.2*sin(a*25.13);s.a=vec3(v?.030:.014)*th;s.r=.34;s.m=0.;s.g=0.;return s;}` },
    fabric: { tile: [.16, .16], amp: .0016, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*64.;float w=sin(q.x*6.283)*.5+sin(q.y*6.283)*.5;float f=fb(uv,ivec2(3),4,2);vec2 d=abs(fract(uv*2.)-.5);float se=st(.06,.0,.5-max(d.x,d.y));s.h=.6+.08*w+.35*f-.5*se;s.a=vec3(.78)*(1.+.10*w+.18*f-.35*se);s.r=.92;s.m=0.;s.g=0.;return s;}` },
    crowd: { tile: [7.2, 4], amp: .10, src: `Sf surf(vec2 uv){Sf s;vec2 q=uv*vec2(12.,5.);ivec2 c=ivec2(floor(q));vec2 l=fract(q);s.a=vec3(.13,.14,.16)*(.5+.5*l.y);s.h=.2;s.r=.9;s.m=0.;s.g=0.;if(l.y>.9){s.a=vec3(.32);s.h=.5;}if(hs(c,1)<.90){vec2 o=vec2(.5+.22*(hs(c,2)-.5),.0);float hgt=.66+.10*hs(c,3);float t=hs(c,4);vec3 col=.62*(.5+.5*cos(6.283*(hs(c,5)+vec3(0.,.33,.67))));col=mix(col,vec3(dot(col,vec3(.33))),.45+.4*hs(c,6));if(hs(c,7)<.3)col=vec3(.62,.61,.58);if(hs(c,7)>.8)col=vec3(.05,.055,.07);vec2 p=(l-o)*vec2(1.,1.33);float bo=bx(p-vec2(0.,.30),vec2(.25,.30),.15);float ar=bx(p-vec2(.27*sign(hs(c,8)-.5),.42+.25*step(.7,t)),vec2(.055,.20),.05);float hd=length((p-vec2(.03*(t-.5),hgt+.12))*vec2(1.,.82))-.125;vec3 sk=mix(vec3(.50,.32,.22),vec3(.20,.115,.075),hs(c,9));if(min(bo,ar)<0.){s.a=col*(.55+.5*l.y)*(1.-.25*st(-.02,-.10,bo)*hs(ivec2(l*vec2(18.,14.)),3));s.h=.75;}if(hd<0.){vec2 hp=p-vec2(0.,hgt+.12);s.a=hp.y>.02+.05*hs(c,11)?mix(vec3(.025,.02,.017),vec3(.22,.14,.08),hs(c,12)*hs(c,12)):sk;s.h=.95;}}return s;}` },
    glass: F([6, 14], [4, 4], { WALL: 3, WW: .94, WB: .24, WT: .985, FRAME: .012, MULX: 1, TRIM: '.0', TRIMK: '0.', FRAMEC: 'vec3(.20,.215,.23)', SPAND: 1, SPANDC: 'vec3(.045,.062,.075)' }, .10),
    office: F([12.8, 13.2], [4, 4], { WALL: 3, WW: .78, WB: .30, WT: .80, FRAME: .016, MULX: 3, FRAMEC: 'vec3(.12,.125,.13)', FLOORLINE: 1, PILASTER: 1 }, .30),
    apart: F([12, 12], [4, 4], { WALL: 0, WW: .74, WB: .04, WT: .80, FRAME: .016, MULX: 2, FRAMEC: 'vec3(.45,.45,.45)', BALC: 1, BARS: 26, BPAN: 0 }, .55),
    euro: F([10.4, 14], [4, 4], { WALL: 2, WW: .42, WB: .14, WT: .82, FRAME: .020, MULX: 2, MULY: 4, TRIM: .075, TRIMC: 'vec3(.68,.62,.53)', TRIMK: '.8', FRAMEC: 'vec3(.62,.60,.56)', FLOORLINE: 1, BRX: 10, BRY: 28 }, .22),
    brickwin: F([11.2, 13.6], [4, 4], { WALL: 1, WW: .40, WB: .24, WT: .78, FRAME: .020, MULX: 1, MULY: 2, TRIM: .055, TRIMC: 'vec3(.50,.45,.38)', TRIMK: '.85', FRAMEC: 'vec3(.10,.10,.10)', BRX: 48, BRY: 168 }, .16),
    arch: F([12, 14], [4, 4], { WALL: 2, ARCH: 2, WW: .46, WB: .12, WT: .84, FRAME: .022, MULX: 4, MULY: 6, TRIM: .09, TRIMC: 'vec3(.62,.50,.38)', TRIMK: '.7', FRAMEC: 'vec3(.20,.12,.07)', FLOORLINE: 1, BRX: 12, BRY: 28 }, .28),
    roman: F([12, 14], [4, 4], { WALL: 0, ARCH: 1, WW: .40, WB: .16, WT: .80, FRAME: .024, MULX: 2, MULY: 3, TRIM: .07, TRIMC: 'vec3(.62,.58,.50)', TRIMK: '.8', FRAMEC: 'vec3(.16,.10,.06)', FLOORLINE: 1 }, .20),
    mudwin: F([14, 12.8], [4, 4], { WALL: 0, WW: .30, WB: .32, WT: .74, FRAME: .022, MULX: 3, MULY: 4, TRIM: .03, TRIMC: 'vec3(.45,.36,.25)', TRIMK: '.6', FRAMEC: 'vec3(.17,.10,.055)' }, .16),
    lattice: F([12, 12], [4, 4], { WALL: 0, WW: .84, WB: .18, WT: .88, FRAME: .030, MULX: 6, MULY: 6, TRIM: .035, TRIMC: 'vec3(.33,.055,.035)', TRIMK: '1.', FRAMEC: 'vec3(.30,.05,.032)', PILASTER: 1 }, .10),
    ads: { tile: [8, 8], amp: .001, canvas: true }
  };
  const T = K.Tex = { MATS, slots: [], alb: null, nrm: null, size: 0, N: 16 };
  const progs = {};
  T.warm = names => { if (!progs.$n) progs.$n = G.program('凹凸', VS, NRM); for (const n of names) if (!MATS[n].canvas && !progs[n]) progs[n] = G.program('質感:' + n, VS, BAKE.replace('MATERIAL', () => MATS[n].src)); };
  T.id = n => { const i = T.slots.indexOf(n); if (i < 0) throw new Error('質感が未登録: ' + n); return i; };
  // このステージで使う材質だけを焼く（前のステージと同じ枠はそのまま使う）
  T.use = async function (names, size, tick) {
    const gl = G.gl; if (names.length > T.N) throw new Error('質感の枠が足りない: ' + names.length); T.warm(names);
    if (T.size !== size) { if (T.alb) { gl.deleteTexture(T.alb); gl.deleteTexture(T.nrm); } const L = Math.log2(size) + 1, o = { target: gl.TEXTURE_2D_ARRAY, w: size, h: size, d: T.N, levels: L, wrap: gl.REPEAT, aniso: size > 600 ? 12 : 4 }; T.alb = G.tex({ ...o, ifmt: gl.SRGB8_ALPHA8 }); T.nrm = G.tex({ ...o, ifmt: gl.RGBA8 }); T.size = size; T.slots = []; }
    const keep = T.slots.map(s => names.includes(s) ? s : null), todo = names.filter(n => !keep.includes(n)); for (const n of todo) { let i = keep.indexOf(null); if (i < 0) i = keep.length; keep[i] = n; } T.slots = keep;
    const f = gl.createFramebuffer(), f2 = gl.createFramebuffer(), tmp = G.tex({ w: size, h: size, ifmt: G.info.float ? gl.RGBA32F : gl.RGBA16F, min: gl.NEAREST, mag: gl.NEAREST }); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    for (const n of todo) {
      const i = T.id(n), m = MATS[n];
      if (m.canvas) { const c = T.adsCanvas(size); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.alb); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); const a = new Uint8Array(size * size * 4); for (let k = 0; k < a.length; k += 4) { a[k] = a[k + 1] = 128; a[k + 2] = 130; a[k + 3] = 0; } gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.nrm); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); continue; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T.alb, 0, i); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tmp, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, size, size); G.use(progs[n]); G.full(); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T.nrm, 0, i); const P = G.use(progs.$n), k = m.amp * size / 2; G.bind('uT0', tmp); gl.uniform4f(P.u.uPa, k / m.tile[0], k / m.tile[1], 0, 0); G.full(); gl.flush(); if (tick) await tick();
    }
    gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteTexture(tmp); gl.activeTexture(gl.TEXTURE15); if (todo.length) for (const t of [T.alb, T.nrm]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
    T.scale = new Float32Array(T.N * 4); T.slots.forEach((n, i) => { if (!n) return; const m = MATS[n]; T.scale.set([1 / m.tile[0], 1 / m.tile[1], m.win ? m.win[0] : 0, m.win ? m.win[1] : 0], i * 4); });
  };
  // 沿道の看板。実在の企業・商品は使わず、このサイトの名前と架空のチーム名だけ
  T.adsCanvas = function (s) {
    const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), h = s / 8, A = [['HIDE CIRCUIT', '#0c1c2c', '#e9f3f7'], ['TURBO KART GRAND PRIX', '#eef0ee', '#141a20'], ['SHINONOME BEARINGS', '#7d1a22', '#f7efe6'], ['KAZAMA TYRES', '#141618', '#f0c419'], ['AOBA LUBRICANTS', '#0f4c3a', '#f1f4ee'], ['MINATO COMPOSITES', '#e7e2d6', '#9a2b21'], ['TSUBAKI RADIO 88.1', '#20386b', '#ffffff'], ['HOSHINO TOOLS', '#d8741d', '#17120c']];
    A.forEach((a, i) => { const y = i * h; x.fillStyle = a[1]; x.fillRect(0, y, s, h); x.fillStyle = a[2]; x.font = `800 ${h * .46}px "Arial Narrow",Arial,sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'center'; for (const px of [.25, .75]) { x.save(); x.translate(s * px, y + h * .52); const w = x.measureText(a[0]).width; x.scale(Math.min(1, s * .44 / w), 1); x.fillText(a[0], 0, 0); x.restore(); } x.globalAlpha = .5; x.fillRect(0, y + h * .1, s, h * .02); x.fillRect(0, y + h * .88, s, h * .02); x.globalAlpha = 1; });
    const r = rng(5); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < .5 ? '30,24,18' : '190,185,175'},${r() * .07})`; x.fillRect(r() * s, r() * s, r() * s * .05, r() * s * .004 + 1); } return c;
  };
})();
