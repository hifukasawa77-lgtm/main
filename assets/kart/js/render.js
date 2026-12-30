/* 描画本体: 太陽光・影・環境光・霞を物理量で合わせ、最後に写真のように仕上げる */
(function () {
  'use strict';
  const K = window.KART, { G, M, V, clamp, lerp } = K, Sky = K.Sky, Tex = K.Tex;
  G.chunks.frame = `layout(std140) uniform Frame{mat4 uVP;mat4 uShSM;mat4 uShDM;vec4 uCam;vec4 uSun;vec4 uSunC;vec4 uFog;vec4 uWorld;vec4 uSH[9];vec4 uMisc;vec4 uHor;vec4 uLampC;vec4 uX;};\n`;
  // uCam.w=時刻 uSun.w=夜の度合い uSunC.w=濡れ uFog=(濃さ,高さ減衰,近く,露出) uMisc=(環境光,雪,風,街灯) uHor=(街並みの反射色,高さ) uX=(影の半径,特殊,画面幅,画面高)
  G.chunks.light = `
#include frame
uniform sampler2DShadow uShS,uShD;uniform samplerCube uEnv;uniform sampler2D uLit,uOcc,uNoi;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
const vec2 PO[8]=vec2[8](vec2(-.33,.94),vec2(.97,.12),vec2(-.92,-.35),vec2(.30,-.83),vec2(-.45,.18),vec2(.44,.55),vec2(-.20,-.48),vec2(.52,-.16));
float pcf(sampler2DShadow s,vec3 c,float r,float an){float cs=cos(an),sn=sin(an);mat2 m=mat2(cs,sn,-sn,cs);float v=0.;for(int i=0;i<PCFN;i++)v+=textureLod(s,vec3(c.xy+m*PO[i]*r,c.z),0.);return v/float(PCFN);}
float shadow(vec3 wp,vec3 n){if(uSunC.r+uSunC.g<.001)return 0.;float sl=1.-clamp(dot(n,uSun.xyz),0.,1.);float an=ign(gl_FragCoord.xy)*6.283;vec3 p=wp+n*(.05+.13*sl);vec3 c=(uShSM*vec4(p,1.)).xyz;float s=1.;if(all(lessThan(abs(c-.5),vec3(.499))))s=pcf(uShS,c,uX.x,an);
c=(uShDM*vec4(wp+n*.025,1.)).xyz;vec3 e=abs(c-.5);if(max(e.x,e.y)<.49&&c.z<1.)s=min(s,pcf(uShD,c-vec3(0.,0.,.0008),1.6/float(textureSize(uShD,0).x),an));return s;}
vec3 shIrr(vec3 n){return max(vec3(0.),(uSH[0].rgb*.282095+.666667*.488603*(uSH[1].rgb*n.y+uSH[2].rgb*n.z+uSH[3].rgb*n.x)+.25*(1.092548*(uSH[4].rgb*n.x*n.y+uSH[5].rgb*n.y*n.z+uSH[7].rgb*n.x*n.z)+.315392*uSH[6].rgb*(3.*n.z*n.z-1.)+.546274*uSH[8].rgb*(n.x*n.x-n.y*n.y)))*uMisc.x);}
vec3 envS(vec3 r,float ro){vec3 c=textureLod(uEnv,r,ro*5.).rgb*uMisc.x;float h=uHor.w*(1.+ro*.6);float t=smoothstep(h+.10+ro*.3,h-.03-ro*.2,r.y)*step(-.2,r.y+ro);return mix(c,uHor.rgb,t*.86);}
vec2 occ(vec3 wp){vec4 t=texture(uOcc,(wp.xz-uWorld.xy)*uWorld.zw);return vec2(mix(t.r,1.,clamp((wp.y-t.g)*.14,0.,1.)),wp.y-t.g);}
vec3 lampL(vec3 wp,vec3 n,float h){if(uMisc.w<=0.)return vec3(0.);vec3 l=texture(uLit,(wp.xz-uWorld.xy)*uWorld.zw).rgb;return l*uMisc.w*mix(1.,.0,clamp(h/9.,0.,1.))*(.45+.55*clamp(n.y,0.,1.));}
vec3 ef(vec3 f0,float ro,float nv){vec4 r=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;vec2 ab=vec2(-1.04,1.04)*a+r.zw;return f0*ab.x+ab.y;}
float gg(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
float vs(float nl,float nv,float a){float k=a*.5;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
struct Mt{vec3 alb;vec3 n;float ro;float me;float ao;vec3 em;float cc;float tr;};
vec3 lit(Mt m,vec3 wp,vec3 v,float sh){vec2 oc=occ(wp);float ao=m.ao*oc.x;float ro=clamp(m.ro,.045,1.),a=ro*ro;float nv=max(dot(m.n,v),.02);vec3 l=uSun.xyz,h=normalize(l+v);float nl=clamp(dot(m.n,l),0.,1.),nh=clamp(dot(m.n,h),0.,1.),vh=clamp(dot(v,h),0.,1.);
vec3 f0=mix(vec3(.04),m.alb,m.me),dc=m.alb*(1.-m.me);vec3 F=f0+(1.-f0)*pow(1.-vh,5.);vec3 sun=uSunC.rgb*sh;vec3 c=sun*nl*(dc*.31831*(1.-F)+min(gg(nh,a)*vs(nl,nv,a),40.)*F);
if(m.tr>0.){float b=clamp(-dot(m.n,l)*.6+.4,0.,1.);float fw=pow(clamp(dot(-v,l),0.,1.),5.);c+=sun*dc*vec3(1.05,1.15,.55)*m.tr*(b*.24+fw*.5);}
vec3 ir=shIrr(m.n);float bn=.5-.5*m.n.y;ir*=mix(1.,.8,bn*step(.001,uHor.w));vec3 lp=lampL(wp,m.n,oc.y);c+=dc*(ir*ao+lp*m.ao);
vec3 r=reflect(-v,m.n);r=normalize(mix(r,m.n,a*.5));float so=clamp(pow(nv+ao,exp2(-16.*ro-1.))-1.+ao,0.,1.);so*=smoothstep(-.35,.05,r.y+.3*ao);vec3 sp=ef(f0,ro,nv);c+=(ENVF(r,ro)*so+lp*.25*(1.-ro))*sp;
if(m.cc>0.){float cr=.09;vec3 cn=m.n;float cf=.04+.96*pow(1.-max(dot(cn,v),0.),5.);cf*=m.cc;c*=1.-cf;c+=ENVF(reflect(-v,cn),cr)*cf*mix(.5,1.,ao);c+=sun*nl*m.cc*min(gg(nh,.018)*vs(nl,nv,.1),60.)*(.04+.96*pow(1.-vh,5.));}
return c+m.em;}
vec3 haze(vec3 c,vec3 wp){vec3 d=wp-uCam.xyz;float l=length(d);d/=l;float hf=exp(-max(0.,min(wp.y,uCam.y+60.))*uFog.y);float f=1.-exp(-max(0.,l-uFog.z)*uFog.x*hf);vec3 s=textureLod(uEnv,normalize(vec3(d.x,max(.05,d.y*.6+.03),d.z)),2.6).rgb*uMisc.x;float g=pow(clamp(dot(d,uSun.xyz),0.,1.),8.);s+=uSunC.rgb*.045*g;s+=uLampC.rgb;return mix(c,s,f);}
`;
  const ENVD = 'ENVF=envS';
  const VS_OBJ = `layout(location=0)in vec3 aPos;layout(location=1)in vec4 aNrm;layout(location=2)in vec2 aUV;layout(location=3)in vec4 aCol;layout(location=4)in vec4 aMat;
#ifdef INST
layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;
#endif
#include frame
uniform vec4 uScale[16];out vec3 vP,vN;out vec2 vUV;out vec4 vC;flat out vec4 vM;flat out vec2 vW;
void main(){int l=int(aMat.x);vec3 p=aPos,n=aNrm.xyz;
#ifdef INST
p*=iA.w;p=vec3(p.x*iB.x+p.z*iB.y,p.y,-p.x*iB.y+p.z*iB.x)+iA.xyz;n=vec3(n.x*iB.x+n.z*iB.y,n.y,-n.x*iB.y+n.z*iB.x);
#endif
vP=p;vN=n;vUV=aUV*uScale[l].xy;vW=uScale[l].zw;vC=vec4(pow(aCol.rgb,vec3(2.2)),aCol.a);vM=vec4(aMat.x,aMat.y/127.5,aMat.zw/255.);
#ifdef INST
if(aMat.w>.5&&aMat.w<5.){float k=aMat.w,h=fract(iB.z*(7.31+k*13.17)),h2=fract(iB.z*(41.7+k*5.3));vec3 c;if(k<1.5){c=.30*(.5+.5*cos(6.2832*(h2+vec3(0.,.33,.67))));c=mix(c,vec3(dot(c,vec3(.33))),.42+.45*h);if(h<.34)c=vec3(.62,.61,.58)*(.7+.3*h2);if(h>.80)c=mix(vec3(.02,.022,.03),vec3(.05,.07,.13),h2);}else if(k<2.5)c=h<.45?vec3(.03,.05,.10)*(.7+h2):h<.75?vec3(.02,.02,.022):mix(vec3(.24,.19,.12),vec3(.10,.10,.10),h2);else if(k<3.5)c=mix(vec3(.50,.29,.19),vec3(.12,.06,.035),h*h);else c=h<.68?mix(vec3(.012,.010,.009),vec3(.09,.05,.025),h2*h2):h<.84?vec3(.55,.54,.52):vec3(.30,.03,.03)*(.3+h2);vC.rgb=c;vM.w=0.;}
#endif
gl_Position=uVP*vec4(p,1.);}`;
  const FS_TBN = `vec3 bump(vec3 n,vec3 p,vec2 uv,vec2 t,float k){vec3 dx=dFdx(p),dy=dFdy(p);vec2 ux=dFdx(uv),uy=dFdy(uv);vec3 a=cross(dy,n),b=cross(n,dx);vec3 T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y;float im=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return normalize(n+(T*t.x+B*t.y)*im*k);}`;
  const ROOM = `vec3 room(vec3 n,vec3 v,vec2 uv){float id=floor(uv.x/8.);float s1=fract(sin(id*12.99)*43758.5),s2=fract(sin(id*78.23)*24634.6);vec3 T=vec3(n.z,0.,-n.x),d=vec3(dot(-v,T),-v.y,dot(-v,-n));vec3 p=vec3(mod(uv.x,8.),uv.y,0.),B=vec3(4.6,3.3,3.4+2.*s1);vec3 t3=vec3(((d.x>0.?B.x:-.3)-p.x)/d.x,((d.y>0.?B.y:0.)-p.y)/d.y,B.z/max(d.z,.02));float t=min(t3.x,min(t3.y,t3.z));vec3 q=p+d*t;vec3 c;float deep=q.z/B.z;
if(t==t3.y){if(d.y>0.){vec2 g=abs(fract(vec2(q.x/1.5,q.z/1.6))-.5);c=vec3(.55)+3.2*step(g.x,.12)*step(g.y,.36);}else c=mix(vec3(.34,.22,.13),vec3(.30,.29,.28),step(.5,s2))*(.7+.3*step(.06,fract(q.x*3.+floor(q.z*2.)*.5)))*(1.-.3*deep);}
else{float a=t==t3.x?q.z:q.x;vec3 w=mix(vec3(.72,.62,.48),mix(vec3(.60,.64,.62),vec3(.66,.34,.24),s2),s1);float sh=step(.35,q.y)*step(q.y,2.35);vec2 r=vec2(a/.17,q.y/.46);r.x+=floor(r.y)*3.7;vec2 ce=floor(r),f=fract(r);float h=fract(sin(dot(ce,vec2(12.98,78.2))+id)*43758.5),h2=fract(h*57.3);vec3 it=.12+.55*(.5+.5*cos(6.28*(h2+vec3(0.,.33,.67))));it=mix(it,vec3(dot(it,vec3(.33))),.62);float in1=step(f.y,.30+.5*h)*step(.08,f.x)*step(h,.88);vec3 sc=mix(vec3(.14,.10,.07),it,in1);sc=mix(sc,vec3(.62,.52,.40),step(.93,f.y));c=mix(w,sc,sh)*(1.05-.35*deep)*(.65+.35*smoothstep(0.,3.,q.y));}
for(int k=0;k<2;k++){float z=1.1+float(k)*1.3;if(z<q.z){vec3 h=p+d*(z/d.z);float cx=.9+3.*fract(s1*7.+float(k)*.43+s2);vec2 u=vec2(h.x-cx,h.y);float bd=max(abs(u.x)-.20+.05*u.y,abs(u.y-.78)-.70);float hd=length((u-vec2(0.,1.62))*vec2(1.2,1.))-.13;float b=min(bd,hd);c=mix(c,mix(vec3(.10,.09,.09),vec3(.30,.20,.16),step(hd,0.)),smoothstep(.02,-.02,b)*step(.3,fract(s2*9.+float(k)*.37)));}}
return c*1.25;}
`;
  const FS_OBJ = `in vec3 vP,vN;in vec2 vUV;in vec4 vC;flat in vec4 vM;flat in vec2 vW;out vec4 o;uniform sampler2DArray uAlb,uNrm;
#include light
${FS_TBN}
void main(){vec3 v=normalize(uCam.xyz-vP);vec3 n=normalize(vN);if(dot(n,v)<0.&&!gl_FrontFacing)n=-n;vec3 uv=vec3(vUV,vM.x);vec4 a=texture(uAlb,uv),q=texture(uNrm,uv);float g=vW.x>0.?1.-a.a:0.;
vec4 no=texture(uNoi,vP.xz*.031+vP.y*.047);float mac=.86+.28*no.r;Mt m;m.alb=a.rgb*mix(vC.rgb*1.25,vec3(1.),g)*mix(mac,1.,g);vec3 ng=n;m.n=bump(n,vP,vUV,q.xy*2.-1.,1.);m.ro=clamp(q.z*vM.y,.04,1.);m.me=max(q.w,vM.z);m.ao=vC.a;m.cc=0.;m.tr=0.;m.em=vec3(0.);
if(g>.01){m.n=normalize(mix(m.n,ng,.8)+(hashw(floor(vUV*vW))-.5)*.035);}
float hg=texture(uOcc,(vP.xz-uWorld.xy)*uWorld.zw).g;float dirt=smoothstep(2.6,0.,vP.y-hg)*(1.-abs(ng.y));m.alb*=mix(vec3(1.),vec3(.62,.58,.52),dirt*(.35+.5*no.g)*(1.-g));
if(uMisc.y>0.){float s=smoothstep(.45,.75,ng.y+.25*(no.r-.5))*uMisc.y;m.alb=mix(m.alb,vec3(.80,.83,.87),s);m.ro=mix(m.ro,.75,s);m.n=normalize(mix(m.n,ng,s*.6));m.me*=1.-s;}
if(uSunC.w>0.){float w=uSunC.w*smoothstep(.6,.95,ng.y);m.alb*=1.-.4*w;m.ro=mix(m.ro,m.ro*.35,w);}
if(vM.w>0.){vec3 e=vC.rgb;if(vM.z>.4){e*=room(ng,v,vUV);m.me=0.;m.ro=.06;m.n=ng;}m.em=e*vM.w*vM.w*EMITK*uFog.w*mix(.30,1.,uSun.w);m.alb*=.12;}
if(g>.01&&uSun.w>0.){vec2 id=floor(vUV*vW);vec3 r=hashw(id);float on=step(1.-.46*uSun.w,r.x);vec3 c=mix(vec3(1.,.62,.28),vec3(.85,.93,1.),step(.72,r.y));m.em+=g*on*c*(.25+.9*r.z)*(a.rgb*2.6+.12)*uSun.w*.85;}
float sh=shadow(vP,ng);vec3 c=lit(m,vP,v,sh);o=vec4(haze(c,vP),1.);}`.replace('void main', ROOM + 'vec3 hashw(vec2 i){vec3 p=fract(vec3(i.xyx)*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yzz)*p.zyx);}\nvoid main');
  const VS_TER = `layout(location=0)in vec3 aPos;layout(location=1)in vec4 aNrm;layout(location=3)in vec4 aCol;
#include frame
out vec3 vP,vN;out vec4 vC;void main(){vP=aPos;vN=aNrm.xyz;vC=aCol;gl_Position=uVP*vec4(aPos,1.);}`;
  const FS_TER = `in vec3 vP,vN;in vec4 vC;out vec4 o;uniform sampler2DArray uAlb,uNrm;uniform vec4 uTL,uTS;uniform vec3 uTC[4];
#include light
void main(){vec3 v=normalize(uCam.xyz-vP);vec3 n=normalize(vN);vec4 w=vC;vec4 n1=texture(uNoi,vP.xz*.021),n2=texture(uNoi,vP.xz*.0047);w*=.55+.9*vec4(n1.r,n1.g,n1.b,1.-n1.r);w=pow(max(w,0.),vec4(2.5));w/=w.x+w.y+w.z+w.w+1e-5;
vec2 p=vP.xz,dx=dFdx(p),dy=dFdy(p);vec3 al=vec3(0.);vec3 nr=vec3(0.);for(int i=0;i<4;i++){if(w[i]<.02)continue;float s=uTS[i];vec2 p2=mat2(.8,.6,-.6,.8)*p*.37;vec2 d2x=mat2(.8,.6,-.6,.8)*dx*.37,d2y=mat2(.8,.6,-.6,.8)*dy*.37;vec3 a=textureGrad(uAlb,vec3(p*s,uTL[i]),dx*s,dy*s).rgb,b=textureGrad(uAlb,vec3(p2*s,uTL[i]),d2x*s,d2y*s).rgb;vec3 q=textureGrad(uNrm,vec3(p*s,uTL[i]),dx*s,dy*s).xyz;float far=clamp(length(uCam.xyz-vP)*.012,.25,.75);al+=mix(a,b,far)*uTC[i]*w[i];nr+=vec3((q.xy*2.-1.),q.z)*w[i];}
al*=.68+.42*n2.r+.25*n1.a;Mt m;m.alb=al;m.n=normalize(n+vec3(nr.x,0.,nr.y)*.95);m.ro=nr.z;m.me=0.;m.ao=1.;m.cc=0.;m.tr=0.;m.em=vec3(0.);
if(uSunC.w>0.){float w2=uSunC.w*smoothstep(.45,.6,n1.g);m.alb*=1.-.35*uSunC.w;m.ro=mix(m.ro*.8,.10,w2);m.n=normalize(mix(m.n,n,w2));}
float sh=shadow(vP,n);o=vec4(haze(lit(m,vP,v,sh),vP),1.);}`;
  // 路面: aUV=(横m, 走行距離m) aCol=(走行ラインの位置, タイヤ跡の濃さ, 路面の半幅/12, 白線)
  const FS_ROAD = `in vec3 vP,vN;in vec2 vUV;in vec4 vC;out vec4 o;uniform sampler2DArray uAlb,uNrm;uniform vec4 uRd;uniform vec3 uRC;uniform vec4 uRk;uniform samplerCube uProbe,uProbe2;uniform vec4 uPp,uPq;vec3 envR(vec3 r,float ro);
#include light
vec3 pj(vec3 r,vec3 c){vec2 o=vP.xz-c.xz;float a=dot(r.xz,r.xz)+1e-5,b=dot(o,r.xz),k=dot(o,o)-400.;float t=(-b+sqrt(max(b*b-a*k,0.)))/a;return vec3(o.x+r.x*t,vP.y-c.y+r.y*t,o.y+r.z*t);}
vec3 envR(vec3 r,float ro){if(uSunC.w<=0.)return envS(r,ro);r.y=abs(r.y)+.01;float l=ro*5.;return min(mix(textureLod(uProbe,pj(r,uPp.xyz),l).rgb,textureLod(uProbe2,pj(r,uPq.xyz),l).rgb,uPp.w),vec3(9.));}
float hh(float x){return fract(sin(x*127.1)*43758.5453);}
void main(){vec3 v=normalize(uCam.xyz-vP);vec3 n=normalize(vN);float hw=vC.b*12.;float u=vUV.x,s=vUV.y;vec3 L=vec3(vUV/uRk.x,uRd.x);vec2 r2=mat2(.80,.60,-.60,.80)*vUV/uRk.x*.43;vec3 a=texture(uAlb,L).rgb,a2=texture(uAlb,vec3(r2,uRd.x)).rgb;vec4 q=texture(uNrm,L);vec4 n1=texture(uNoi,vUV*vec2(.045,.018)),n2=texture(uNoi,vUV*vec2(.31,.045)),n3=texture(uNoi,vUV*.0061);
vec3 al=mix(mix(a,a2,.38),vec3(.052,.052,.054),.42)*uRC*1.75;al*=.72+.36*n1.r+.24*n3.g;float ro=q.z;float nk=1.;
// 補修した舗装の四角い跡
float ce=floor(s/23.),k=hh(ce);if(k<.42&&uRk.y>.5){float w=1.3+2.2*hh(ce+7.),c=(hh(ce+3.)*2.-1.)*(hw-w),l=5.+7.*hh(ce+5.);vec2 d=abs(vec2(u-c,mod(s,23.)-11.5))-vec2(w,l);float e=max(d.x,d.y);float i=smoothstep(.02,-.02,e+.03*(n2.g-.5));al=mix(al,al*(.62+.25*hh(ce+9.)),i);float ed=smoothstep(.07,.02,abs(e+.03*(n2.r-.5)));al=mix(al,vec3(.018),ed*.8);ro=mix(ro,.55,ed*.8);}
// ひび割れとタールの補修線
float cr=abs(texture(uNoi,vUV*vec2(.075,.055)+n2.rg*.02).r-.5);float cm=smoothstep(.56,.72,n3.r+.25*n1.b)*uRk.y;float ck=smoothstep(.012,.003,cr)*cm;al=mix(al,vec3(.014),ck*.85);ro=mix(ro,.5,ck*.6);float jo=smoothstep(.035,.012,abs(abs(u)-.02-.02*n2.g))*uRk.y;al=mix(al,al*.45,jo*.7);
// 走行ラインに重なったタイヤのゴム
float ln=(vC.r*2.-1.)*hw;float dl=u-ln;float tr=exp(-pow((abs(dl)-.62)/.33,2.))+.55*exp(-dl*dl/2.6);tr*=vC.g*(.55+.6*n2.b);al*=1.-.62*clamp(tr,0.,1.);ro=mix(ro,.58,clamp(tr,0.,1.)*.75);nk*=1.-.4*clamp(tr,0.,1.);
// 端にたまる砂ぼこり
float eg=smoothstep(hw-1.6,hw+.2,abs(u));al=mix(al,mix(al,uTDust(),.55),eg*(.35+.6*n1.g));
// 白線（かすれ）
float wr=smoothstep(.30,.55,n2.r*.6+n1.b*.55)*(.72+.28*a.g*5.);float pt=0.;pt=max(pt,smoothstep(.02,.0,abs(abs(u)-(hw-.42))-.075));if(uRk.z>.5)pt=max(pt,smoothstep(.02,0.,abs(u)-.07)*step(fract(s/12.),.42)*step(9.,min(s,uRd.y-s)));
float gs=s>uRd.y*.5?s-uRd.y:s;if(gs>-1.1&&gs<.1){vec2 c=floor(vec2(u/.6+40.,gs/.6));float ch=mod(c.x+c.y,2.);if(abs(u)<hw-.35){al=mix(al,ch>.5?vec3(.62):vec3(.03),.88*wr+.1);ro=.6;}}
if(gs<-1.5&&gs>-46.){float t=-gs-3.;float sl=mod(t,5.);float side=mod(floor(t/5.),2.)<.5?-1.:1.;float x=u-side*hw*.36;pt=max(pt,step(0.,t)*max(smoothstep(.02,0.,abs(sl-.1)-.06)*step(abs(x),.95),step(abs(abs(x)-.95),.06)*step(sl,1.1)));}
al=mix(al,vec3(.60,.60,.57),pt*wr*.92);ro=mix(ro,.62,pt*wr);
Mt m;m.alb=al;vec2 nx=(q.xy*2.-1.)*nk;vec3 T=normalize(cross(n,vec3(dFdy(vP))));m.n=normalize(n+vec3(nx.x,0.,nx.y)*.8);m.ro=ro;m.me=0.;m.ao=1.;m.cc=0.;m.tr=0.;m.em=vec3(0.);
if(uSunC.w>0.){float pu=smoothstep(.50,.60,n1.r*.6+n3.b*.5+.12*eg);float w=uSunC.w;m.alb*=1.-.5*w;m.ro=mix(mix(ro,.24,w*.9),.05,pu*w);nx*=1.-.6*w;m.n=normalize(n+vec3(nx.x,0.,nx.y)*.4);m.n=normalize(mix(m.n,n+vec3(n2.r-.5,0.,n2.g-.5)*.01,pu*w));}
if(uMisc.y>0.){float sn=smoothstep(.35,.95,eg*.9+.5*(n1.r-.35)-clamp(tr,0.,1.)*.9)*uMisc.y;m.alb=mix(m.alb,vec3(.74,.78,.83),sn*.9);m.ro=mix(m.ro,.7,sn);}
float sh=shadow(vP,n);o=vec4(haze(lit(m,vP,v,sh),vP),1.);}`.replace('void main', 'uniform vec3 uDu;vec3 uTDust(){return uDu;}\nvoid main');
  const VS_ROAD = `layout(location=0)in vec3 aPos;layout(location=1)in vec4 aNrm;layout(location=2)in vec2 aUV;layout(location=3)in vec4 aCol;
#include frame
out vec3 vP,vN;out vec2 vUV;out vec4 vC;void main(){vP=aPos;vN=aNrm.xyz;vUV=aUV;vC=aCol;gl_Position=uVP*vec4(aPos,1.);}`;
  // 葉: 風で揺れ、日に透ける
  const VS_LEAF = `layout(location=0)in vec3 aPos;layout(location=1)in vec4 aNrm;layout(location=2)in vec2 aUV;layout(location=3)in vec4 aCol;layout(location=4)in vec4 aMat;layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;
#include frame
out vec3 vP,vN;out vec2 vUV;out vec4 vC;flat out float vF;
#ifdef SHADOW
uniform mat4 uLVP;
#endif
void main(){vF=aMat.x;vec3 p=aPos*iA.w,n=aNrm.xyz;p=vec3(p.x*iB.x+p.z*iB.y,p.y,-p.x*iB.y+p.z*iB.x);n=vec3(n.x*iB.x+n.z*iB.y,n.y,-n.x*iB.y+n.z*iB.x);vec3 w=p+iA.xyz;float t=uCam.w;float k=uMisc.z*aMat.y/255.;w.x+=k*(sin(t*1.3+iA.x*.3+w.y*.35)*.16+sin(t*4.1+w.z*1.9+w.x)*.035);w.z+=k*(cos(t*1.1+iA.z*.3+w.y*.3)*.12+sin(t*3.7+w.x*2.1)*.035);
vP=w;vN=n;vUV=aUV;vC=vec4(pow(aCol.rgb,vec3(2.2))*(1.+(iB.z-.5)*vec3(.55,.35,.25)),aCol.a);
#ifdef SHADOW
gl_Position=uLVP*vec4(w,1.);
#else
gl_Position=uVP*vec4(w,1.);
#endif
}`;
  const FS_LEAF = `in vec3 vP,vN;in vec2 vUV;in vec4 vC;flat in float vF;out vec4 o;uniform sampler2D uFol;
#include light
void main(){vec4 t=texture(uFol,vUV);vec2 d=fwidth(vUV)*vec2(textureSize(uFol,0));float lv=max(0.,.5*log2(max(d.x*d.x,d.y*d.y)+1e-6));float a=t.a*(1.+lv*.22);if(vF>.5)a=t.a*.9;else a=(a-.42)/max(fwidth(a),.08)+.5;if(a<A_CUT)discard;vec3 v=normalize(uCam.xyz-vP);Mt m;m.alb=t.rgb*vC.rgb;m.n=normalize(vN);m.ro=.62;m.me=0.;m.ao=vC.a;m.cc=0.;m.tr=vF>.5?0.:1.;m.em=vec3(0.);
if(uMisc.y>0.){float s=smoothstep(.15,.75,vN.y+.6*(t.g-.25))*uMisc.y;m.alb=mix(m.alb,vec3(.78,.81,.86),s*.85);m.tr*=1.-s*.8;}
float sh=shadow(vP+m.n*.25,m.n);vec3 c=lit(m,vP,v,sh);o=vec4(haze(c,vP),clamp(a,0.,1.));}`;
  // 草: 1株を何万も並べる。根元は暗く先は明るい
  const VS_GRASS = `layout(location=0)in vec3 aPos;layout(location=1)in vec4 aNrm;layout(location=3)in vec4 aCol;layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;
#include frame
uniform vec4 uGF;out vec3 vP,vN;out vec4 vC;void main(){float d=distance(iA.xyz,uCam.xyz);float f=clamp((uGF.x-d)/(uGF.x*.35),0.,1.);float s=iA.w*f;vec3 p=aPos*s;p=vec3(p.x*iB.x+p.z*iB.y,p.y*iB.w,-p.x*iB.y+p.z*iB.x);vec3 w=p+iA.xyz;float k=aPos.y*aPos.y*uMisc.z*s*3.;w.x+=k*(sin(uCam.w*2.1+iA.x*.7+iA.z*.4)*.10+.06*sin(uCam.w*6.+iA.z*3.));w.z+=k*.08*cos(uCam.w*1.8+iA.z*.8);vP=w;vN=normalize(vec3(aNrm.x*iB.x+aNrm.z*iB.y,1.6,-aNrm.x*iB.y+aNrm.z*iB.x));vC=vec4(aCol.rgb,iB.z);gl_Position=uVP*vec4(w,1.);}`;
  const FS_GRASS = `in vec3 vP,vN;in vec4 vC;out vec4 o;uniform vec3 uGC[3];
#include light
void main(){vec3 v=normalize(uCam.xyz-vP);Mt m;vec3 c=mix(uGC[0],uGC[1],fract(vC.a*7.3));c=mix(c,uGC[2],step(.78,vC.a)*.8);m.alb=c*(.30+.95*vC.g)*(.8+.4*vC.r);m.n=normalize(vN);m.ro=.65;m.me=0.;m.ao=.35+.65*vC.g;m.cc=0.;m.tr=.9;m.em=vec3(0.);if(uMisc.y>0.)m.alb=mix(m.alb,vec3(.7,.74,.8),uMisc.y*.55*vC.g);float sh=shadow(vP,vec3(0.,1.,0.));o=vec4(haze(lit(m,vP,v,sh),vP),1.);}`;
  // 乗り物: 部品ごとに行列を持つ。aMat=(材質,粗さ,金属,部品番号) aCol.a=塗装のつや
  const VS_KART = `layout(location=0)in vec3 aPos;layout(location=1)in vec4 aNrm;layout(location=2)in vec2 aUV;layout(location=3)in vec4 aCol;layout(location=4)in vec4 aMat;
#include frame
uniform vec4 uScale[16];uniform mat4 uB[10];uniform vec3 uPal[4];uniform vec4 uDo;out vec3 vP,vN;out vec2 vUV;out vec4 vC;flat out vec4 vM;
#ifdef SHADOW
uniform mat4 uLVP;
#endif
void main(){mat4 b=uB[int(aMat.w)];vec4 p=b*vec4(aPos,1.);int l=int(aMat.x);vP=p.xyz;vN=mat3(b)*aNrm.xyz;vUV=l>250?aUV*uDo.zw+uDo.xy:l>15?aUV:aUV*uScale[l].xy;vC=vec4(pow(aCol.rgb,vec3(2.2)),aCol.a);if(l<200&&aCol.r>.99&&aCol.g<.01)vC.rgb=uPal[int(aCol.b*3.+.5)];vM=vec4(aMat.x,aMat.y/127.5,aMat.z/255.,aMat.w);
#ifdef SHADOW
gl_Position=uLVP*p;
#else
gl_Position=uVP*p;
#endif
}`;
  const FS_KART = `in vec3 vP,vN;in vec2 vUV;in vec4 vC;flat in vec4 vM;out vec4 o;uniform sampler2DArray uAlb,uNrm;uniform sampler2D uDec;uniform samplerCube uProbe;uniform vec4 uKx,uKp;vec3 envP(vec3 r,float ro);
#include light
vec3 envP(vec3 r,float ro){return min(textureLod(uProbe,r,ro*4.).rgb,vec3(40.));}
${FS_TBN}
void main(){if(uKp.w>0.&&fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))))<uKp.w)discard;vec3 v=normalize(uCam.xyz-vP);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;Mt m;m.em=vec3(0.);m.tr=0.;m.cc=vC.a>.99?0.:vC.a;m.ro=vM.y;m.me=vM.z;m.ao=1.;
if(vM.x>250.){vec4 d=texture(uDec,vUV);if(d.a<.4)discard;m.alb=d.rgb;m.n=n;m.cc=.8;}else if(vM.x>240.){m.alb=vC.rgb;m.n=n;m.em=vC.rgb*(vM.x>241.5?uKx.w:uKx.x)*uFog.w*2.;if(vM.x>241.5)m.alb=vec3(.02);}else{vec3 uv=vec3(vUV,vM.x);vec3 a=texture(uAlb,uv).rgb;vec4 q=texture(uNrm,uv);m.alb=a*vC.rgb*1.25;m.n=bump(n,vP,vUV,q.xy*2.-1.,m.cc>0.?.12:1.);m.ro=clamp(q.z*vM.y,.05,1.);}
vec4 no=texture(uNoi,vUV*1.7+vP.y);m.ro=clamp(m.ro+(no.r-.5)*.10,.04,1.);
// 車体の下ほど暗く、走るほど汚れる
float h=(vP-uKp.xyz).y;m.ao=mix(.42,1.,smoothstep(.0,.52,h));float du=smoothstep(.40,.03,h)*(.25+.5*no.g)*uKx.y;m.alb=mix(m.alb,uKd(),du);m.cc*=1.-du*.8;m.ro=mix(m.ro,.9,du);
if(uSunC.w>0.)m.ro*=1.-.35*uSunC.w;float sh=shadow(vP,n);vec3 c=lit(m,vP,v,sh);c+=uKx.z*vec3(.35,.75,1.)*pow(1.-max(dot(n,v),0.),2.5)*uFog.w*.9;o=vec4(haze(c,vP),1.);}`.replace('void main', 'uniform vec3 uKD;vec3 uKd(){return uKD;}\nvoid main');
  const VS_SH = `layout(location=0)in vec3 aPos;
#ifdef INST
layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;
#endif
uniform mat4 uLVP;void main(){vec3 p=aPos;
#ifdef INST
p*=iA.w;p=vec3(p.x*iB.x+p.z*iB.y,p.y,-p.x*iB.y+p.z*iB.x)+iA.xyz;
#endif
gl_Position=uLVP*vec4(p,1.);}`;
  const FS_NONE = 'out vec4 o;void main(){o=vec4(1.);}';
  const FS_SHLEAF = 'in vec2 vUV;in vec3 vP,vN;in vec4 vC;flat in float vF;out vec4 o;uniform sampler2D uFol;void main(){if(vF>.5||texture(uFol,vUV).a<.4)discard;o=vec4(1.);}';
  const FS_SKY = `in vec2 vUV;out vec4 o;uniform mat4 uIVP;uniform samplerCube uSky;
#include frame
void main(){vec4 p=uIVP*vec4(vUV*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam.xyz);vec3 c=textureLod(uSky,vec3(d.x,max(d.y,.002),d.z),0.).rgb*uMisc.x;float s=dot(d,uSun.xyz);float disc=smoothstep(.99995,.999972,s);c+=uSunC.rgb*disc*120.*uX.y*smoothstep(-.005,.01,d.y);c+=uLampC.rgb*smoothstep(.35,0.,d.y);o=vec4(min(c,vec3(400.)),1.);}`;
  const VS_SKY = 'out vec2 vUV;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUV=p;gl_Position=vec4(p*2.-1.,1.,1.);}';
  // 粒子: iA=位置,大きさ iB=色,不透明度 iC=(回転,種類,伸び,光る強さ)
  const VS_PT = `layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;layout(location=7)in vec4 iC;
#include frame
uniform vec3 uRt,uUp;out vec2 vQ;out vec4 vC;out vec3 vP;flat out vec2 vK;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;float c=cos(iC.x),s=sin(iC.x);vec2 e=vec2(q.x*iC.z,q.y);vec2 r=vec2(e.x*c-e.y*s,e.x*s+e.y*c)*iA.w;vec3 w=iA.xyz+uRt*r.x+uUp*r.y;if(iC.y>4.5)w=iA.xyz+vec3(r.x,0.,r.y);vP=w;vC=iB;vK=iC.yw;gl_Position=uVP*vec4(w,1.);}`;
  const FS_PT = `in vec2 vQ;in vec4 vC;in vec3 vP;flat in vec2 vK;out vec4 o;
#include light
void main(){float r=length(vQ),a;vec3 c=pow(vC.rgb,vec3(2.2));if(vK.x<.5){vec2 q=vQ*.23+vK.y;float n=texture(uNoi,q).r*.65+texture(uNoi,q*2.3+.4).g*.35;a=smoothstep(1.,.15,r)*smoothstep(.18,.75,n+.35-r*.35);vec3 N=normalize(vec3(vQ.x,.8,vQ.y*.5));c*=shIrr(N)*.9+uSunC.rgb*.31831*(.45+.35*vQ.y)*mix(.35,1.,shadow(vP,vec3(0.,1.,0.)))+lampL(vP,vec3(0.,1.,0.),0.);}
else if(vK.x<1.5){a=smoothstep(1.,.0,abs(vQ.y))*smoothstep(1.,.2,abs(vQ.x));c*=vK.y*uFog.w;}
else if(vK.x<2.5){a=pow(max(0.,1.-r),1.6);c*=vK.y*uFog.w;}
else if(vK.x<3.5){a=smoothstep(1.,.5,r);c*=shIrr(vec3(0.,1.,0.))+uSunC.rgb*.25;}
else if(vK.x<4.5){a=smoothstep(1.,.86,r);float rr=smoothstep(.55,1.,r);c*=vK.y*uFog.w*(.05+rr);a*=.10+rr*.6;}
else{float n=texture(uNoi,vP.xz*.35).r;a=smoothstep(1.,.80,r+.35*(n-.5));vec3 v=normalize(uCam.xyz-vP);Mt m;m.alb=vec3(.012,.010,.008)*(1.+vC.rgb);m.n=normalize(vec3((texture(uNoi,vP.xz*.9).rg-.5)*.05,1.).xzy);m.ro=.07;m.me=0.;m.ao=1.;m.cc=0.;m.tr=0.;m.em=vec3(0.);c=lit(m,vP,v,shadow(vP,vec3(0.,1.,0.)));}
a*=vC.a;if(a<.004)discard;c=mix(c,haze(c,vP),vK.x<1.?1.:.6);o=vec4(c*a,vK.x>.5&&vK.x<2.5?a*.15:a);}`;
  const VS_SKID = `layout(location=0)in vec4 aPos;
#include frame
out float vA;out vec3 vP;void main(){vA=aPos.w;vP=aPos.xyz;gl_Position=uVP*vec4(aPos.xyz,1.);}`;
  const FS_SKID = 'in float vA;in vec3 vP;out vec4 o;uniform sampler2D uNoi;void main(){float n=texture(uNoi,vP.xz*1.3).r;float a=abs(vA)*(.55+.7*n);o=vec4(vec3(vA<0.?.10:0.),clamp(a,0.,.82));}';
  // 水面（川）
  const FS_WATER = `in vec3 vP,vN;in vec2 vUV;in vec4 vC;out vec4 o;
#include light
void main(){vec3 v=normalize(uCam.xyz-vP);float t=uCam.w;vec2 p=vP.xz;vec2 d=(texture(uNoi,p*.021+t*.006).rg-.5)*1.4+(texture(uNoi,p*.083-t*.017).gb-.5)*.9+(texture(uNoi,p*.37+t*.05).rb-.5)*.45;float k=1./(1.+length(uCam.xyz-vP)*.012);Mt m;m.n=normalize(vec3(d.x*.16*k,1.,d.y*.16*k));m.alb=vec3(.020,.034,.034);m.ro=.09;m.me=0.;m.ao=1.;m.cc=.6;m.tr=0.;m.em=vec3(0.);o=vec4(haze(lit(m,vP,v,shadow(vP,vec3(0.,1.,0.))),vP),1.);}`;
  /* ---- 仕上げ ---- */
  const FS_AO = `in vec2 vUV;out vec4 o;uniform sampler2D uT0;uniform mat4 uIP;uniform vec4 uPa;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 vp(vec2 u){float z=textureLod(uT0,u,0.).r;vec4 p=uIP*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=vp(vUV);if(-p.z>90.){o=vec4(1.);return;}vec2 e=uPa.xy;vec3 dx=vp(vUV+vec2(e.x,0.))-p,dx2=p-vp(vUV-vec2(e.x,0.)),dy=vp(vUV+vec2(0.,e.y))-p,dy2=p-vp(vUV-vec2(0.,e.y));vec3 n=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2,abs(dy.z)<abs(dy2.z)?dy:dy2));float R=.55,s=clamp(R*uPa.z/-p.z,3.*e.y,.09);float a=ign(gl_FragCoord.xy)*6.283,oc=0.;for(int i=0;i<10;i++){float t=(float(i)+.5)/10.;float g=a+float(i)*2.39996;vec2 d=vec2(cos(g)*uPa.w,sin(g))*s*t;vec3 q=vp(vUV+d)-p;float l=length(q);oc+=max(0.,dot(n,q)/max(l,1e-3)-.12)*smoothstep(R*1.6,R*.2,l);}float r=clamp(1.-oc/10.*2.1,0.,1.);o=vec4(mix(r,1.,smoothstep(50.,90.,-p.z)));}`;
  const FS_BLUR = `in vec2 vUV;out vec4 o;uniform sampler2D uT0,uT1;uniform vec4 uPa;void main(){float z=textureLod(uT1,vUV,0.).r;float zl=1./(1.0002-z);float s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=vUV+uPa.xy*float(i);float d=1./(1.0002-textureLod(uT1,u,0.).r);float k=exp(-float(i*i)*.13)*step(abs(d-zl),zl*.04);s+=textureLod(uT0,u,0.).r*k;w+=k;}o=vec4(s/max(w,.001));}`;
  const FS_DOWN = `in vec2 vUV;out vec4 o;uniform sampler2D uT0;uniform vec4 uPa;vec3 t(float x,float y){return min(textureLod(uT0,vUV+vec2(x,y)*uPa.xy,0.).rgb,vec3(60.));}void main(){vec3 a=t(-2.,2.)+t(2.,2.)+t(-2.,-2.)+t(2.,-2.),b=t(0.,2.)+t(-2.,0.)+t(2.,0.)+t(0.,-2.),e=t(0.,0.),j=t(-1.,1.)+t(1.,1.)+t(-1.,-1.)+t(1.,-1.);vec3 c=e*.125+a*.03125+b*.0625+j*.125;if(uPa.z>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uPa.z,uPa.z*3.,l);c/=1.+l*.02;}o=vec4(c,1.);}`;
  const FS_UP = `in vec2 vUV;out vec4 o;uniform sampler2D uT0;uniform vec4 uPa;vec3 t(float x,float y){return textureLod(uT0,vUV+vec2(x,y)*uPa.xy,0.).rgb;}void main(){vec3 c=t(0.,0.)*4.+(t(-1.,0.)+t(1.,0.)+t(0.,-1.)+t(0.,1.))*2.+t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.);o=vec4(c/16.*uPa.z,1.);}`;
  // 目の慣れ: 画面の明るさを1点に集める
  const FS_LUM = `in vec2 vUV;out vec4 o;uniform sampler2D uT0;void main(){float s=0.,n=0.;for(int y=0;y<8;y++)for(int x=0;x<12;x++){vec2 u=(vec2(x,y)+.5)/vec2(12.,8.);float w=u.y>.62?.35:1.;vec3 c=min(textureLod(uT0,u,0.).rgb,vec3(6.));s+=w*log(dot(c,vec3(.2126,.7152,.0722))+.004);n+=w;}o=vec4(vec3(exp(s/n)),1.);}`;
  const FS_FINAL = `in vec2 vUV;out vec4 o;uniform sampler2D uT0,uT1,uT2,uT3,uT4;uniform mat4 uRe;uniform vec4 uPa,uGr,uTi;uniform mat4 uIV;uniform vec4 uKs[8],uKv[8];uniform vec4 uCm;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 aces(vec3 c){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=a*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(b*c,0.,1.);}
void main(){vec2 u=vUV;vec3 c;float ao=1.;
#ifdef MBLUR
float z=textureLod(uT1,u,0.).r;vec4 w=uIV*vec4(vec3(u,z)*2.-1.,1.);w/=w.w;vec4 pw=vec4(w.xyz,1.);for(int i=0;i<8;i++){vec3 d=w.xyz-uKs[i].xyz;if(dot(d,d)<uKs[i].w&&d.y>.015){pw.xyz-=uKv[i].xyz;break;}}vec4 pv=uRe*pw;vec2 ve=(u-(pv.xy/pv.w*.5+.5))*uPa.x;float l=length(ve);ve*=min(1.,.045/max(l,1e-5));if(l*uCm.x>1.){float j=ign(gl_FragCoord.xy)-.5;c=vec3(0.);for(int i=0;i<9;i++){float t=(float(i)+j)/8.-.5;c+=min(textureLod(uT0,u+ve*t,0.).rgb,vec3(30.));}c/=9.;}else c=textureLod(uT0,u,0.).rgb;
#else
c=textureLod(uT0,u,0.).rgb;
#endif
#ifdef SHARP
vec2 px=1./vec2(textureSize(uT0,0));
#endif
#ifdef AO
ao=textureLod(uT3,u,0.).r;c*=mix(vec3(1.),vec3(ao),.85*smoothstep(3.5,.6,dot(c,vec3(.33))));
#endif
c+=textureLod(uT2,u,0.).rgb*uPa.y;vec2 q=u-.5;q.x*=uCm.z;c*=mix(1.,smoothstep(1.15,.25,length(q)),.38);float eg=clamp(pow(uPa.z/max(texelFetch(uT4,ivec2(0),0).r,.01),.62),.80,uPa.w);c*=uTi.rgb*eg*mix(vec3(1.),vec3(1.10,1.,.86),smoothstep(1.,2.2,eg));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uGr.x);c=aces(c*uGr.y);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),uGr.z);float g=ign(gl_FragCoord.xy+vec2(uCm.w*5.588,uCm.w*3.1))-.5;c+=g*uGr.w*(1.-.6*c.g);c=mix(c,vec3(uTi.a>1.?1.:0.),abs(uTi.a>1.?uTi.a-1.:uTi.a));o=vec4(c,1.);}`;
  const FS_FXAA = `in vec2 vUV;out vec4 o;uniform sampler2D uT0;uniform vec4 uPa;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}void main(){vec2 p=uPa.xy;vec3 m=textureLod(uT0,vUV,0.).rgb;float a=L(textureLod(uT0,vUV+vec2(-1.,-1.)*p,0.).rgb),b=L(textureLod(uT0,vUV+vec2(1.,-1.)*p,0.).rgb),c=L(textureLod(uT0,vUV+vec2(-1.,1.)*p,0.).rgb),d=L(textureLod(uT0,vUV+p,0.).rgb),e=L(m);float mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));if(mx-mn<max(.04,mx*.09)){o=vec4(m,1.);return;}vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*p;vec3 A=.5*(textureLod(uT0,vUV+g*(1./3.-.5),0.).rgb+textureLod(uT0,vUV+g*(2./3.-.5),0.).rgb),B=A*.5+.25*(textureLod(uT0,vUV-g*.5,0.).rgb+textureLod(uT0,vUV+g*.5,0.).rgb);float l=L(B);o=vec4(l<mn||l>mx?A:B,1.);}`;
  // 真上から見た高さをもとに、地面近くの空の見え具合を焼く
  const FS_OCC = `in vec2 vUV;out vec4 o;uniform sampler2D uT0,uT1;uniform vec4 uPa;void main(){float g=textureLod(uT1,vUV,0.).r;float oc=0.;for(int i=0;i<28;i++){float t=(float(i)+.5)/28.,a=float(i)*2.39996;float r=.6+17.*t*t;vec2 u=vUV+vec2(cos(a),sin(a))*r*uPa.xy;float h=uPa.w-textureLod(uT0,u,0.).r*uPa.z-g;oc+=clamp(h/(h+r*1.1),0.,1.)*step(.15,h);}o=vec4(clamp(1.-oc/28.*1.25,.12,1.),g,0.,1.);}`;

  const TIERS = {
    high: { tex: 1024, sky: 1024, cloudSteps: 56, noise3: 64, shS: 4096, shD: 2048, msaa: 4, ao: true, mblur: true, px: 2.1e6, grass: 1, pcf: 8, bloom: 6, tree: 1, probe: 128, far: 1 },
    mid: { tex: 1024, sky: 512, cloudSteps: 40, noise3: 64, shS: 3072, shD: 1024, msaa: 4, ao: false, mblur: true, px: 1.35e6, grass: .6, pcf: 5, bloom: 5, tree: .7, probe: 64, far: .8 },
    low: { tex: 512, sky: 512, cloudSteps: 28, noise3: 64, shS: 2048, shD: 1024, msaa: 2, ao: false, mblur: false, px: .8e6, grass: .3, pcf: 4, bloom: 5, tree: .45, probe: 64, far: .7 },
    soft: { tex: 128, sky: 64, cloudSteps: 10, noise3: 32, shS: 512, shD: 256, msaa: 0, ao: false, mblur: false, px: .09e6, grass: 0, pcf: 1, bloom: 3, tree: .12, probe: 16, far: .5, cut: 170 }
  };
  const R = K.R = { TIERS, tier: 'mid', q: null, scale: 1, w: 0, h: 0, stats: { draws: 0, tris: 0 }, fade: 0, white: 0, P: null };
  let gl, ubo, U = new Float32Array(16 * 3 + 4 * 18), T = null, noiTex = null, ptVao, ptBuf, skid;
  R.pickTier = function () { const i = G.info, mob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100); return i.soft ? 'soft' : mob ? 'low' : /intel/i.test(i.renderer) && !/arc/i.test(i.renderer) ? 'mid' : 'high'; };
  R.init = function (canvas) {
    gl = G.init(canvas); if (!gl) return false; R.canvas = canvas; ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, U.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
    // 汎用ノイズ（4種類、繰り返し）
    const n = 256, d = new Uint8Array(n * n * 4), gr = []; for (let c = 0; c < 4; c++) { const a = new Float32Array(n * n); for (let o = 0, f = 4, w = .5; o < 6; o++, f *= 2, w *= .5) { const g = new Float32Array(f * f), r = K.rng(c * 31 + o * 7 + 3); for (let i = 0; i < g.length; i++) g[i] = r(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * f, Y = y / n * f, xi = X | 0, yi = Y | 0, u = X - xi, v = Y - yi, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (i, j) => g[(j % f) * f + i % f]; a[y * n + x] += w * lerp(lerp(q(xi, yi), q(xi + 1, yi), s), lerp(q(xi, yi + 1), q(xi + 1, yi + 1), s), t); } } let mn = 9, mx = -9; for (const v of a) { mn = Math.min(mn, v); mx = Math.max(mx, v); } for (let i = 0; i < a.length; i++) d[i * 4 + c] = (a[i] - mn) / (mx - mn) * 255; gr.push(a); }
    noiTex = R.noise = G.tex({ w: n, h: n, ifmt: gl.RGBA8, levels: 9, wrap: gl.REPEAT }); gl.bindTexture(gl.TEXTURE_2D, noiTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
    ptVao = gl.createVertexArray(); ptBuf = gl.createBuffer(); gl.bindVertexArray(ptVao); gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf); gl.bufferData(gl.ARRAY_BUFFER, 48 * 1400, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(5 + i, 1); }
    skid = { vao: gl.createVertexArray(), buf: gl.createBuffer(), max: 6000 }; gl.bindVertexArray(skid.vao); gl.bindBuffer(gl.ARRAY_BUFFER, skid.buf); gl.bufferData(gl.ARRAY_BUFFER, skid.max * 6 * 16, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.bindVertexArray(null); return true;
  };
  R.setTier = function (t) {
    R.tier = t; const q = R.q = { ...TIERS[t] }; q.msaa = Math.min(q.msaa, G.info.samples); if (!G.info.float) { q.ao = false; } R.scale = 1; const pc = `PCFN=${q.pcf} ${ENVD} EMITK=3.2`; const ac = q.msaa ? 'A_CUT=.02' : 'A_CUT=.5';
    R.P = {
      obj: G.program('物体', VS_OBJ, FS_OBJ, pc), objI: G.program('幹', VS_OBJ, FS_OBJ, pc + ' INST'), ter: G.program('地面', VS_TER, FS_TER, pc), road: G.program('路面', VS_ROAD, FS_ROAD, pc.replace('ENVF=envS', 'ENVF=envR')), leaf: G.program('葉', VS_LEAF, FS_LEAF, pc + ' ' + ac), grass: G.program('草', VS_GRASS, FS_GRASS, pc), kart: G.program('カート', VS_KART, FS_KART, `PCFN=${q.pcf} ENVF=envP EMITK=3.2`), water: G.program('水面', VS_ROAD, FS_WATER, pc),
      sh: G.program('影', VS_SH, FS_NONE), shI: G.program('影・幹', VS_SH, FS_NONE, 'INST'), shLeaf: G.program('影・葉', VS_LEAF, FS_SHLEAF, 'SHADOW'), shKart: G.program('影・カート', VS_KART, FS_NONE, 'SHADOW'), sky: G.program('空の表示', VS_SKY, FS_SKY), pt: G.program('粒子', VS_PT, FS_PT, pc), skid: G.program('タイヤ痕', VS_SKID, FS_SKID),
      ao: G.program('隅の陰り', K.FULL_VS, FS_AO), blur: G.program('ならし', K.FULL_VS, FS_BLUR), down: G.program('にじみ1', K.FULL_VS, FS_DOWN), up: G.program('にじみ2', K.FULL_VS, FS_UP), lum: G.program('明るさ', K.FULL_VS, FS_LUM), final: G.program('仕上げ', K.FULL_VS, FS_FINAL, (q.mblur ? 'MBLUR ' : '') + (q.ao ? 'AO' : '')), fxaa: G.program('縁の整え', K.FULL_VS, FS_FXAA), occ: G.program('地面の陰り', K.FULL_VS, FS_OCC)
    }; R.size(true); Sky.warm(q.cloudSteps);
  };
  R.compiled = () => Object.values(R.P).filter(G.ready).length / Object.values(R.P).length;
  const hdr = () => G.info.float ? gl.R11F_G11F_B10F : gl.RGBA16F;
  function freeT() { if (!T) return; T.tex.forEach(t => gl.deleteTexture(t)); T.fb.forEach(f => gl.deleteFramebuffer(f)); T.rb.forEach(r => gl.deleteRenderbuffer(r)); T = null; }
  R.size = function (force) {
    const c = R.canvas, cw = c.clientWidth || 960, ch = c.clientHeight || 540, dpr = Math.min(window.devicePixelRatio || 1, 2); let s = Math.min(dpr, Math.sqrt(R.q.px / (cw * ch))) * R.scale; const w = Math.max(64, Math.round(cw * s / 8) * 8), h = Math.max(64, Math.round(ch * s / 8) * 8); if (!force && T && w === R.w && h === R.h) return; freeT(); R.w = w; R.h = h; c.width = w; c.height = h; const q = R.q;
    T = { tex: [], fb: [], rb: [], bloom: [] }; const tx = (w, h, ifmt, x = {}) => { const t = G.tex({ w, h, ifmt, ...x }); T.tex.push(t); return t; }, fb = (c, d) => { const f = G.fbo(c, d); T.fb.push(f); return f; };
    T.col = tx(w, h, hdr()); T.dep = tx(w, h, gl.DEPTH_COMPONENT24, { min: gl.NEAREST, mag: gl.NEAREST }); T.res = fb([T.col], T.dep);
    if (q.msaa) { const a = gl.createRenderbuffer(), b = gl.createRenderbuffer(); T.rb.push(a, b); gl.bindRenderbuffer(gl.RENDERBUFFER, a); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, q.msaa, hdr(), w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, q.msaa, gl.DEPTH_COMPONENT24, w, h); T.ms = gl.createFramebuffer(); T.fb.push(T.ms); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, a); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { T.ms = null; q.msaa = 0; } }
    if (q.ao) { const a = w >> 1, b = h >> 1; T.ao = [tx(a, b, gl.R8), tx(a, b, gl.R8)]; T.aof = T.ao.map(t => fb([t])); T.aw = a; T.ah = b; }
    for (let i = 0, a = w >> 1, b = h >> 1; i < q.bloom && Math.min(a, b) > 4; i++, a >>= 1, b >>= 1) { const t = tx(a, b, hdr()); T.bloom.push({ t, f: fb([t]), w: a, h: b }); }
    T.lum = tx(1, 1, gl.RGBA16F, { min: gl.NEAREST, mag: gl.NEAREST }); T.lumf = fb([T.lum]); R.lumOk = false;
    if (!q.msaa) { T.ldr = tx(w, h, gl.RGBA8); T.ldrf = fb([T.ldr]); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  /* ---- 舞台の準備（影・陰り・街灯・映り込み） ---- */
  const VPS = new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]);
  R.setScene = function (sc, st) {
    R.free(); R.sc = sc; R.st = st; const q = R.q, W = sc.world, sd = Sky.sun, B = sc.shadowBox;
    const mk = (n) => { const t = G.tex({ w: n, h: n, ifmt: gl.DEPTH_COMPONENT24, cmp: true }); return { n, t, f: G.fbo([], t) }; }; R.shS = mk(q.shS); R.shD = mk(q.shD);
    const c = [(B[0] + B[3]) / 2, (B[1] + B[4]) / 2, (B[2] + B[5]) / 2], view = M.look(V.add(c, V.mul(sd, 900)), c, Math.abs(sd[1]) > .98 ? [1, 0, 0] : [0, 1, 0]), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < 8; i++) { const p = M.pt(view, [B[i & 1 ? 3 : 0], B[i & 2 ? 4 : 1], B[i & 4 ? 5 : 2]]); for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[k]); b[k + 3] = Math.max(b[k + 3], p[k]); } }
    const L = M.mul(M.ortho(b[0], b[3], b[1], b[4], -b[5] - 260, -b[2] + 40), view); R.shSM = M.mul(VPS, L); R.shRad = 1.15 / q.shS; R.shDM = M.id();
    R.frameData({ vp: M.id(), eye: [0, 0, 0] }, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.shS.f); gl.viewport(0, 0, q.shS, q.shS); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 5); if (sd[1] > 0) R.casters(L); gl.disable(gl.POLYGON_OFFSET_FILL);
    // 真上からの高さ → 地面の陰り
    const oh = 1024, od = G.tex({ w: oh, h: oh, ifmt: gl.DEPTH_COMPONENT24, min: gl.NEAREST, mag: gl.NEAREST }), of = G.fbo([], od), top = 120, bot = -40, X = W.x0, Z = W.z0, w = W.w, d = W.d;
    const OL = new Float32Array([2 / w, 0, 0, 0, 0, 0, -2 / (top - bot), 0, 0, 2 / d, 0, 0, -1 - 2 * X / w, -1 - 2 * Z / d, 1 + 2 * bot / (top - bot) * 1, 1]); OL[14] = -1 + 2 * top / (top - bot);
    gl.bindFramebuffer(gl.FRAMEBUFFER, of); gl.viewport(0, 0, oh, oh); gl.clear(gl.DEPTH_BUFFER_BIT); R.casters(OL, true);
    const gt = G.tex({ w: W.gn, h: W.gm, ifmt: gl.R16F, min: gl.NEAREST, mag: gl.NEAREST }); gl.bindTexture(gl.TEXTURE_2D, gt); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W.gn, W.gm, gl.RED, gl.FLOAT, W.gh); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    R.occ = G.tex({ w: 1024, h: 1024, ifmt: gl.RGBA16F }); const f2 = G.fbo([R.occ]); gl.viewport(0, 0, 1024, 1024); gl.disable(gl.DEPTH_TEST); const p = G.use(R.P.occ); G.bind('uT0', od); G.bind('uT1', gt); gl.uniform4f(p.u.uPa, 1 / w, 1 / d, top - bot, top); G.full(); gl.deleteFramebuffer(f2); gl.deleteFramebuffer(of); gl.deleteTexture(od); gl.deleteTexture(gt);
    // 街灯の明かりを地面に焼く
    const ln = 512, lm = 320, la = new Float32Array(ln * lm * 4); for (const l of sc.lamps || []) { const r = l.r || 13, x0 = Math.max(0, Math.floor((l.x - r * 2.2 - X) / w * ln)), x1 = Math.min(ln - 1, Math.ceil((l.x + r * 2.2 - X) / w * ln)), y0 = Math.max(0, Math.floor((l.z - r * 2.2 - Z) / d * lm)), y1 = Math.min(lm - 1, Math.ceil((l.z + r * 2.2 - Z) / d * lm)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = X + (x + .5) / ln * w - l.x, dz = Z + (y + .5) / lm * d - l.z, e = (dx * dx + dz * dz) / (r * r), k = Math.max(0, 1 - e / 4.8) / (1 + 3.2 * e) ** 1.35, o = (y * ln + x) * 4; for (let c = 0; c < 3; c++) la[o + c] += l.c[c] * k; } }
    R.lit = G.tex({ w: ln, h: lm, ifmt: gl.RGBA16F }); gl.bindTexture(gl.TEXTURE_2D, R.lit); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ln, lm, gl.RGBA, gl.FLOAT, la);
    skid.n = 0; skid.i = 0; R.prevVP = null; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  R.free = function () { if (!R.sc) return; for (const s of [R.shS, R.shD]) if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); } for (const t of [R.occ, R.lit]) gl.deleteTexture(t); (R.probes || []).forEach(p => gl.deleteTexture(p.t)); R.probes = null; R.sc.free(); R.sc = null; };
  function setScale(P) { if (P.u.uScale) gl.uniform4fv(P.u.uScale, Tex.scale); }
  // 影を落とすもの（動かないもの）。top=true は真上からの高さ用（地面そのものは描かない）
  R.casters = function (L, top) {
    const sc = R.sc; let P = G.use(R.P.sh); gl.uniformMatrix4fv(P.u.uLVP, false, L); if (!top) sc.terrain.mesh.draw(); for (const o of sc.objs) if (!o.noShadow) o.mesh.draw();
    if (sc.trees) { G.bind('uFol', sc.fol); for (const t of sc.trees) { if (!t.n) continue; P = G.use(R.P.shI); gl.uniformMatrix4fv(P.u.uLVP, false, L); t.bind(t.all, t.n); if (t.lod[0].wood) t.lod[0].wood.inst(t.n); P = G.use(R.P.shLeaf); gl.uniformMatrix4fv(P.u.uLVP, false, L); { const lf = t.lod[Math.min(1, t.lod.length - 1)].leaf; if (lf) lf.inst(t.n); } } }
  };
  R.frameData = function (cam, t) {
    const st = R.st, ex = Sky.exposure * (R.expMul || 1), W = R.sc.world, set = (o, ...a) => U.set(a, o); U.set(cam.vp, 0); U.set(R.shSM, 16); U.set(R.shDM, 32);
    set(48, cam.eye[0], cam.eye[1], cam.eye[2], t); set(52, ...Sky.sun, st.night || 0); set(56, Sky.sunCol[0] * ex, Sky.sunCol[1] * ex, Sky.sunCol[2] * ex, st.wet || 0); set(60, st.fog[0], st.fog[1], st.fog[2], 1); set(64, W.x0, W.z0, 1 / W.w, 1 / W.d); U.set(Sky.sh, 68); set(104, ex, st.snow || 0, st.wind ?? .6, st.lamp || 0);
    const hc = st.horizon || [.2, .2, .2, 0], e = Sky.eUp; set(108, hc[0] * (e[0] * .4 + Sky.sunCol[0] * .18) * ex / 3.14 + (st.lamp ? .02 : 0), hc[1] * (e[1] * .4 + Sky.sunCol[1] * .18) * ex / 3.14 + (st.lamp ? .015 : 0), hc[2] * (e[2] * .4 + Sky.sunCol[2] * .18) * ex / 3.14 + (st.lamp ? .012 : 0), hc[3]); set(112, ...(st.glow || [0, 0, 0]), 0); set(116, R.shRad, st.disc ?? 1, R.w, R.h); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U);
  };
  const bindScene = () => { G.bind('uAlb', Tex.alb, gl.TEXTURE_2D_ARRAY); G.bind('uNrm', Tex.nrm, gl.TEXTURE_2D_ARRAY); G.bind('uShS', R.shS.t); G.bind('uShD', R.shD.t); G.bind('uEnv', Sky.env, gl.TEXTURE_CUBE_MAP); G.bind('uSky', Sky.cube, gl.TEXTURE_CUBE_MAP); G.bind('uLit', R.lit); G.bind('uOcc', R.occ); G.bind('uNoi', noiTex); if (R.sc.fol) G.bind('uFol', R.sc.fol); if (K.decals) G.bind('uDec', K.decals); };
  // 見える区画だけを、隣どうしつないで描く
  function chunks(o, pl) { let a = -1, n = 0; const cut = R.q.cut, e = R.eye; for (const c of o.chunks) { if (K.boxVisible(pl, c.box) && !(cut && Math.hypot(Math.max(c.box[0] - e[0], 0, e[0] - c.box[3]), Math.max(c.box[2] - e[2], 0, e[2] - c.box[5])) > cut)) { if (a >= 0 && a + n === c.first) n += c.count; else { if (n) { o.mesh.draw(a, n); R.stats.draws++; R.stats.tris += n / 3; } a = c.first; n = c.count; } } } if (n) { o.mesh.draw(a, n); R.stats.draws++; R.stats.tris += n / 3; } }
  R.opaque = function (cam, pl, far, probe) {
    const sc = R.sc, st = R.st; R.eye = cam.eye; bindScene(); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); let P;
    if (!probe && R.drawKarts) R.drawKarts(false);
    P = G.use(R.P.road); const ri = Tex.id(st.road.tex); gl.uniform4f(P.u.uRd, ri, sc.track.len, 0, 0); gl.uniform3fv(P.u.uRC, st.road.tint); gl.uniform4f(P.u.uRk, Tex.MATS[st.road.tex].tile[0], st.road.aged ?? 1, st.road.dash ? 1 : 0, 0); gl.uniform3fv(P.u.uDu, st.dust); if (P.u.uProbe) { const a = R.probes && !probe ? [...R.probes].sort((a, b) => V.len(V.sub(a.p, cam.eye)) - V.len(V.sub(b.p, cam.eye))) : [], A = a[0], B = a[1] || A, d0 = A ? V.len(V.sub(A.p, cam.eye)) : 0, d1 = A ? V.len(V.sub(B.p, cam.eye)) : 1; G.bind('uProbe', A ? A.t : Sky.env, gl.TEXTURE_CUBE_MAP); G.bind('uProbe2', B ? B.t : Sky.env, gl.TEXTURE_CUBE_MAP); gl.uniform4f(P.u.uPp, ...(A ? A.p : cam.eye), clamp(.5 - (d1 - d0) / 24, 0, .5)); gl.uniform4f(P.u.uPq, ...(B ? B.p : cam.eye), 0); } chunks(sc.road, pl);
    P = G.use(R.P.obj); setScale(P); for (const o of sc.objs) { if (o.two) gl.disable(gl.CULL_FACE); chunks(o, pl); if (o.two) gl.enable(gl.CULL_FACE); }
    P = G.use(R.P.ter); gl.uniform4f(P.u.uTL, ...st.ground.map(g => Tex.id(g[0]))); gl.uniform4f(P.u.uTS, ...st.ground.map(g => 1 / Tex.MATS[g[0]].tile[0])); gl.uniform3fv(P.u.uTC, st.ground.flatMap(g => g[1])); chunks(sc.terrain, pl);
    if (sc.water) { P = G.use(R.P.water); sc.water.draw(); }
    if (sc.trees) { gl.disable(gl.CULL_FACE); for (const t of sc.trees) t.select(cam.eye, pl, probe ? 0 : R.q.tree); P = G.use(R.P.objI); setScale(P); for (const t of sc.trees) t.lod.forEach((l, i) => { if (t.cnt[i] && l.wood) { t.bind(t.sel[i], t.cnt[i]); l.wood.inst(t.cnt[i]); R.stats.draws++; R.stats.tris += l.wood.n / 3 * t.cnt[i]; } }); if (R.q.msaa && !probe) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); G.use(R.P.leaf); for (const t of sc.trees) t.lod.forEach((l, i) => { if (t.cnt[i] && l.leaf) { t.bind(t.sel[i], t.cnt[i]); l.leaf.inst(t.cnt[i]); R.stats.draws++; R.stats.tris += l.leaf.n / 3 * t.cnt[i]; } }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
    if (sc.grass && !probe && R.q.grass) { gl.disable(gl.CULL_FACE); P = G.use(R.P.grass); gl.uniform4f(P.u.uGF, sc.grass.far * (R.q.grass > .5 ? 1 : .75), 0, 0, 0); gl.uniform3fv(P.u.uGC, st.grassC.flat()); const m = sc.grass.mesh, fr = sc.grass.far; for (const c of sc.grass.chunks) { const dx = Math.max(c.box[0] - cam.eye[0], 0, cam.eye[0] - c.box[3]), dz = Math.max(c.box[2] - cam.eye[2], 0, cam.eye[2] - c.box[5]); if (dx * dx + dz * dz < fr * fr && K.boxVisible(pl, c.box)) { G.instRange(m, c.first, c.count); R.stats.draws++; R.stats.tris += m.n / 3 * c.count; } } }
    gl.disable(gl.CULL_FACE); P = G.use(R.P.sky); gl.uniformMatrix4fv(P.u.uIVP, false, M.inv(cam.vp)); gl.depthMask(false); G.full(); gl.depthMask(true);
  };
  // コース上の何か所かで周囲の景色を写し取り、車体の映り込みに使う
  R.bakeProbes = async function (pts, tick) {
    const n = R.q.probe, lv = Math.max(1, Math.log2(n) - 2), db = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, db); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, n, n); R.probes = []; const f = gl.createFramebuffer(), pj = M.persp(Math.PI / 2, 1, .3, 1800), D = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
    for (const p of pts) { const t = G.tex({ target: gl.TEXTURE_CUBE_MAP, w: n, h: n, ifmt: hdr(), levels: lv + 1 }); for (let i = 0; i < 6; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db); gl.viewport(0, 0, n, n); gl.clear(gl.DEPTH_BUFFER_BIT); const cam = { eye: p, vp: M.mul(pj, M.look(p, V.add(p, D[i][0]), D[i][1])) }; R.frameData(cam, 0); R.opaque(cam, M.planes(cam.vp), 1, true); } gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); R.probes.push({ p, t }); gl.flush(); if (tick) await tick(); }
    gl.deleteFramebuffer(f); gl.deleteRenderbuffer(db); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  R.probeAt = p => { let b = null, d = 1e9; for (const q of R.probes || []) { const e = (q.p[0] - p[0]) ** 2 + (q.p[2] - p[2]) ** 2; if (e < d) { d = e; b = q; } } return b ? b.t : Sky.env; };
  /* ---- タイヤ痕 ---- */
  R.skidAdd = function (a, b, c, d, k0, k1) { const v = new Float32Array([...a, k0, ...b, k0, ...c, k1, ...a, k0, ...c, k1, ...d, k1]); gl.bindBuffer(gl.ARRAY_BUFFER, skid.buf); gl.bufferSubData(gl.ARRAY_BUFFER, skid.i * 96, v); skid.i = (skid.i + 1) % skid.max; skid.n = Math.min(skid.max, skid.n + 1); };
  R.skidClear = () => { skid.n = skid.i = 0; };
  /* ---- 1コマ ---- */
  R.frame = function (cam, t, o = {}) {
    const q = R.q, sc = R.sc; if (!sc || gl.isContextLost()) return; R.stats.draws = R.stats.tris = 0; const asp = R.w / R.h, near = .12, far = 2600, proj = M.persp(cam.fov, asp, near, far), view = M.look(cam.eye, cam.at, cam.up || [0, 1, 0]); cam.vp = M.mul(proj, view);
    // 動く影（自分の周り）
    const sd = Sky.sun, S = R.shD, foc = o.focus || cam.at, rad = 15; if (sd[1] > 0) { const lv = M.look(V.add(foc, V.mul(sd, 60)), foc, Math.abs(sd[1]) > .98 ? [1, 0, 0] : [0, 1, 0]), tx = 2 * rad / S.n; lv[12] = Math.round(lv[12] / tx) * tx; lv[13] = Math.round(lv[13] / tx) * tx; const L = M.mul(M.ortho(-rad, rad, -rad, rad, 1, 120), lv); R.shDM = M.mul(VPS, L); gl.bindFramebuffer(gl.FRAMEBUFFER, S.f); gl.viewport(0, 0, S.n, S.n); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); if (R.drawKarts) R.drawKarts(true, L); gl.disable(gl.POLYGON_OFFSET_FILL); }
    R.frameData(cam, t); const target = q.msaa ? T.ms : T.res; gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, R.w, R.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const pl = M.planes(cam.vp); R.opaque(cam, pl, 1, false);
    // 半透明
    gl.enable(gl.BLEND); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); if (skid.n) { G.use(R.P.skid); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.bindVertexArray(skid.vao); gl.drawArrays(gl.TRIANGLES, 0, skid.n * 6); }
    if (o.particles && o.pn) { const P = G.use(R.P.pt); gl.uniform3f(P.u.uRt, view[0], view[4], view[8]); gl.uniform3f(P.u.uUp, view[1], view[5], view[9]); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(ptVao); gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.particles, 0, o.pn * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.pn); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true);
    if (q.msaa) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.res); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (q.ao || q.mblur) gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); const pass = (P, f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); return G.use(P); }; let P;
    if (q.ao) { P = pass(R.P.ao, T.aof[0], T.aw, T.ah); G.bind('uT0', T.dep); gl.uniformMatrix4fv(P.u.uIP, false, M.inv(proj)); gl.uniform4f(P.u.uPa, 1 / T.aw, 1 / T.ah, proj[5] / 2, 1 / asp); G.full(); P = pass(R.P.blur, T.aof[1], T.aw, T.ah); G.bind('uT0', T.ao[0]); G.bind('uT1', T.dep); gl.uniform4f(P.u.uPa, 1 / T.aw, 0, 0, 0); G.full(); P = pass(R.P.blur, T.aof[0], T.aw, T.ah); G.bind('uT0', T.ao[1]); gl.uniform4f(P.u.uPa, 0, 1 / T.ah, 0, 0); G.full(); }
    let src = T.col, sw = R.w, sh = R.h; T.bloom.forEach((b, i) => { P = pass(R.P.down, b.f, b.w, b.h); G.bind('uT0', src); gl.uniform4f(P.u.uPa, 1 / sw, 1 / sh, i ? 0 : 1.1, 0); G.full(); src = b.t; sw = b.w; sh = b.h; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.bloom.length - 1; i > 0; i--) { const a = T.bloom[i], b = T.bloom[i - 1]; P = pass(R.P.up, b.f, b.w, b.h); G.bind('uT0', a.t); gl.uniform4f(P.u.uPa, 1 / a.w, 1 / a.h, .85, 0); G.full(); } gl.disable(gl.BLEND);
    { P = pass(R.P.lum, T.lumf, 1, 1); G.bind('uT0', T.col); const d = clamp(t - (R.lastT ?? t), 0, .1); R.lastT = t; if (R.lumOk && !o.cut) { gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 1 - Math.exp(-d * 2.6)); } G.full(); gl.disable(gl.BLEND); R.lumOk = true; }
    P = pass(R.P.final, q.msaa ? null : T.ldrf, R.w, R.h); G.bind('uT4', T.lum); G.bind('uT0', T.col); G.bind('uT1', T.dep); G.bind('uT2', T.bloom[0].t); if (q.ao) G.bind('uT3', T.ao[0]); const g = R.st.grade || {};
    if (P.u.uRe) { gl.uniformMatrix4fv(P.u.uRe, false, R.prevVP || cam.vp); gl.uniformMatrix4fv(P.u.uIV, false, M.inv(cam.vp)); const ks = new Float32Array(32), kv = new Float32Array(32); ks.fill(0); (o.movers || []).slice(0, 8).forEach((m, i) => { ks.set([m.p[0], m.p[1], m.p[2], 2.4], i * 4); kv.set(m.d, i * 4); }); gl.uniform4fv(P.u.uKs, ks); gl.uniform4fv(P.u.uKv, kv); }
    gl.uniform4f(P.u.uPa, o.still ? 0 : (o.shutter ?? .34), g.bloom ?? .055, g.key ?? .255, g.lift ?? 2.6); gl.uniform4f(P.u.uGr, g.sat ?? 1.02, g.gain ?? 1, g.con ?? .18, g.grain ?? .022); const ti = g.tint || [1, 1, 1]; gl.uniform4f(P.u.uTi, ti[0], ti[1], ti[2], R.white > 0 ? 1 + R.white : R.fade); gl.uniform4f(P.u.uCm, R.w, R.h, asp, (t * 60 | 0) % 64); G.full();
    if (!q.msaa) { P = pass(R.P.fxaa, null, R.w, R.h); G.bind('uT0', T.ldr); gl.uniform4f(P.u.uPa, 1 / R.w, 1 / R.h, 0, 0); G.full(); }
    R.prevVP = cam.vp; R.cam = cam;
  };
})();
