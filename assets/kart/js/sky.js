/* 空と環境光: 大気の散乱と立体的な雲を計算して全天に焼き、そこから映り込みと環境光を取り出す */
(function () {
  'use strict';
  const K = window.KART, { G, clamp, V } = K;
  const FACE = 'vec3 face(int f,vec2 u){return normalize(f==0?vec3(1.,-u.y,-u.x):f==1?vec3(-1.,-u.y,u.x):f==2?vec3(u.x,1.,u.y):f==3?vec3(u.x,-1.,-u.y):f==4?vec3(u.x,-u.y,1.):vec3(-u.x,-u.y,-1.));}';
  const N3 = `in vec2 vUV;out vec4 o;uniform float uZ;
#include noise
float h3(ivec3 p,int s){return float(pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(p.z)+pcg(uint(s))))))*2.3283064e-10;}
ivec3 w3(ivec3 p,int n){return ivec3(((p.x%n)+n)%n,((p.y%n)+n)%n,((p.z%n)+n)%n);}
float pn(vec3 q,int n,int s){vec3 f=fract(q);ivec3 i=ivec3(floor(q));vec3 u=f*f*f*(f*(f*6.-15.)+10.);float r[8];for(int k=0;k<8;k++){ivec3 c=ivec3(k&1,(k>>1)&1,k>>2);ivec3 w=w3(i+c,n);float z=h3(w,s)*2.-1.,a=h3(w,s+9)*6.2831853,q2=sqrt(1.-z*z);r[k]=dot(vec3(q2*cos(a),q2*sin(a),z),f-vec3(c));}return mix(mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y),mix(mix(r[4],r[5],u.x),mix(r[6],r[7],u.x),u.y),u.z);}
float wl(vec3 p,int n,int s){vec3 q=p*float(n),f=fract(q);ivec3 i=ivec3(floor(q));float a=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 c=ivec3(x,y,z),w=w3(i+c,n);vec3 d=vec3(c)+vec3(h3(w,s),h3(w,s+1),h3(w,s+2))-f;a=min(a,dot(d,d));}return 1.-min(1.,sqrt(a));}
void main(){vec3 p=vec3(vUV,uZ);float pf=0.,a=.5;int n=4;for(int k=0;k<4;k++){pf+=a*pn(p*float(n),n,k);n*=2;a*=.5;}pf=clamp(pf*1.15+.5,0.,1.);float w=wl(p,4,3)*.625+wl(p,8,4)*.25+wl(p,16,5)*.125;float pw=clamp((pf-(1.-w)*.55)/(1.-(1.-w)*.55),0.,1.);pw=mix(pf*w*1.7,pw,.5);o=vec4(pw,wl(p,8,11)*.6+wl(p,16,12)*.4,wl(p,16,13)*.6+wl(p,32,14)*.4,pf);}`;
  const ATM = G.chunks.atm = `
uniform vec3 uSunD;uniform vec4 uAt;// x=靄 y=雲量 z=雲の濃さ w=巻雲
const float RE=6360e3,RA=6450e3;const vec3 bR=vec3(5.8,13.5,33.1)*1e-6,bO=vec3(.65,1.881,.085)*1.4e-6;
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),h=b*b-dot(o,o)+r*r;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dn(float h){return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ex(vec3 o){return exp(-(bR*o.x+vec3(4.2e-6*uAt.x)*o.y+bO*o.z));}
vec3 sT(vec3 p,vec3 s){float e=rs(p,s,RA).y;vec2 g=rs(p,s,RE-900.);float bl=g.x>0.&&g.x<1e8?0.:1.;vec3 o=vec3(0.);float pr=0.;for(int i=1;i<=9;i++){float t=e*pow(float(i)/9.,2.);float m=(t+pr)*.5;o+=dn(max(0.,length(p+s*m)-RE))*(t-pr);pr=t;}return ex(o)*bl;}
float hg(float c,float g){return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5));}
vec3 atm(vec3 rd,float mx,out vec3 tr){vec3 o=vec3(0.,RE+60.,0.);float e=min(mx,rs(o,rd,RA).y);vec2 g=rs(o,rd,RE);if(g.x>0.)e=min(e,g.x);float c=dot(rd,uSunD);float pR=.0596831*(1.+c*c),pM=hg(c,.76)*.92+hg(c,.93)*.05;vec3 od=vec3(0.),L=vec3(0.);float pr=0.;vec3 up=normalize(uSunD+vec3(0.,.14,0.));
for(int i=1;i<=22;i++){float t=e*pow(float(i)/22.,1.8),dt=t-pr,m=(t+pr)*.5;pr=t;vec3 p=o+rd*m;vec3 d=dn(max(0.,length(p)-RE))*dt;od+=d*.5;vec3 T=ex(od);od+=d*.5;vec3 s=sT(p,uSunD);vec3 ms=sT(p,up)*.125;vec3 bM=vec3(3.9e-6*uAt.x);L+=T*(d.x*bR*(s*pR+ms)+d.y*bM*(s*pM+ms));}tr=ex(od);return L*22.;}
`;
  const CLEAR = `in vec2 vUV;out vec4 o;uniform int uF;uniform vec4 uCs;
${FACE}
#include noise
#include atm
void main(){vec2 u=vUV*2.-1.;vec3 rd=face(uF,u);vec3 r2=rd;r2.y=max(rd.y,.0015);r2=normalize(r2);vec3 tr;vec3 col=atm(r2,1e9,tr);vec3 O=vec3(0.,RE+60.,0.);float c=dot(rd,uSunD);
 if(rd.y>0.)if(uAt.w>0.){float t=rs(O,r2,RE+8500.).y;vec3 p=O+r2*t;vec2 q=p.xz*.00001+uCs.zw;vec2 wq=.16*vec2(fb(q*.22,ivec2(64),3,3),fb(q*.22,ivec2(64),3,5));float a=fb((q+wq)*vec2(.07,.34),ivec2(64),5,8);float b=fb(q*.05,ivec2(64),3,2);float d=smoothstep(.0,.75,a+b*.8)*uAt.w*smoothstep(.02,.22,rd.y);vec3 s=sT(p,uSunD)*22.;col=mix(col,col*.75+s*(.035+.35*hg(c,.55)),d*.6);}
o=vec4(max(col,0.),1.);}`;
  const SKY = `in vec2 vUV;out vec4 o;uniform int uF;uniform sampler3D uT0;uniform samplerCube uSky;uniform vec4 uCs;uniform vec3 uSunD,uSunQ;uniform vec4 uAt;
${FACE}
#include noise
const float RE=6360e3;const vec3 bR=vec3(5.8,13.5,33.1)*1e-6;
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),h=b*b-dot(o,o)+r*r;h=sqrt(max(h,0.));return vec2(-b-h,-b+h);}
float hg(float c,float g){return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5));}
vec3 clr(vec3 d,float l){return textureLod(uSky,d,l).rgb;}
float rem(float v,float a,float b){return clamp((v-a)/(b-a),0.,1.);}
const float CB=1500.,CH=1500.;
float cd(vec3 p,bool det){float h=(length(p)-RE-CB)/CH;if(h<0.||h>1.)return 0.;vec3 q=vec3(p.x+uCs.x,p.y-RE,p.z+uCs.y);float lo=texture(uT0,q*vec3(.000062,.00010,.000062)).a;float b=texture(uT0,q*.000155).r;float cov=clamp(uAt.y+(lo-.5)*.9,0.,1.);float sh=smoothstep(0.,.10,h)*smoothstep(1.,.25+.5*lo,h);float d=rem(b*sh,1.-cov,1.)*cov;if(d<=0.)return 0.;if(det){vec4 n=texture(uT0,q*.00078);float e=n.g*.62+n.b*.38;vec4 n2=texture(uT0,q*.0031);e=mix(e,n2.g*.6+n2.b*.4,.32);e=mix(1.-e,e,clamp(h*4.,0.,1.));d=rem(d,e*.40,1.);}return d*uAt.z;}
void main(){vec2 u=vUV*2.-1.;vec3 rd=face(uF,u);vec3 r2=rd;r2.y=max(rd.y,.0015);r2=normalize(r2);vec3 col=clr(r2,0.);vec3 O=vec3(0.,RE+60.,0.);
if(rd.y>.0){float c=dot(rd,uSunD);
 if(uAt.y>0.&&rd.y>.012){float t0=rs(O,r2,RE+CB).y,t1=rs(O,r2,RE+CB+CH).y;t1=min(t1,t0+9000.);if(t0<70000.){const int S=CSTEP;float dt=(t1-t0)/float(S);float j=hs(ivec2(gl_FragCoord.xy),uF);float T=1.;vec3 L=vec3(0.);float dm=0.,ws=0.;vec3 sun=uSunQ;vec3 am=clr(vec3(.25,1.,.1),2.)*1.35,low=clr(vec3(r2.x,.09,r2.z),1.5);float ph=mix(hg(c,.72),hg(c,-.18),.42)+.02;
 for(int i=0;i<S;i++){float t=t0+(float(i)+j)*dt;vec3 p=O+r2*t;float d=cd(p,true);if(d>.001){float h=(length(p)-RE-CB)/CH;float od=0.,ls=70.;vec3 q=p;for(int k=0;k<5;k++){q+=uSunD*ls;od+=cd(q,k<2)*ls;ls*=1.65;}float tau=od*.055;float be=max(exp(-tau),.55*exp(-tau*.22))*(1.-.55*exp(-d*22.));vec3 li=sun*be*ph*2.1+mix(low*.55,am,.35+.65*h)*(.30+.30*h);float a=1.-exp(-d*dt*.055);L+=T*a*li;dm+=T*a*t;ws+=T*a;T*=1.-a;if(T<.01)break;}}
 if(ws>0.){dm/=ws;vec3 at=exp(-dm*(bR*.75+vec3(3.4e-6*uAt.x)));float fa=smoothstep(.012,.05,rd.y);col=mix(col,col*T+L*at+col*(1.-at)*(1.-T),fa);}}}
}
o=vec4(max(col,0.)*.045,1.);}`;
  const ENV = `in vec2 vUV;out vec4 o;uniform int uF;uniform float uR,uLv;uniform vec3 uGr;uniform vec4 uHz;uniform samplerCube uSky;
${FACE}
vec3 L(vec3 d,float l){vec3 h=normalize(vec3(d.x,max(d.y,.004),d.z));vec3 s=textureLod(uSky,h,l).rgb;s=mix(s,uGr,smoothstep(.0,-.06,d.y));return s;}
float rad(uint b){b=(b<<16u)|(b>>16u);b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u);b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u);b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u);b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u);return float(b)*2.3283064365386963e-10;}
void main(){vec3 n=face(uF,vUV*2.-1.);if(uR<.02){o=vec4(L(n,uLv),1.);return;}vec3 up=abs(n.y)<.99?vec3(0.,1.,0.):vec3(1.,0.,0.),t=normalize(cross(up,n)),b=cross(n,t);float a=uR*uR;vec3 s=vec3(0.);float w=0.;for(int i=0;i<48;i++){vec2 x=vec2((float(i)+.5)/48.,rad(uint(i)));float p=6.2831853*x.x,c=sqrt((1.-x.y)/(1.+(a*a-1.)*x.y)),q=sqrt(1.-c*c);vec3 h=t*(q*cos(p))+b*(q*sin(p))+n*c;vec3 l=2.*dot(n,h)*h-n;float nl=dot(n,l);if(nl>0.){float D=a*a/(3.14159*pow(c*c*(a*a-1.)+1.,2.));float pd=D*.25+1e-4;float lv=.5*log2(6.*uLv*uLv/(4.*3.14159*48.*pd))+.7;s+=L(l,max(lv,0.))*nl;w+=nl;}}o=vec4(s/max(w,1e-4),1.);}`;
  const S = K.Sky = { cube: null, env: null, size: 0, noise: null, sh: new Float32Array(36), sun: [0, 1, 0], sunCol: [1, 1, 1], ground: [0, 0, 0] };
  const P = {};
  S.warm = steps => { if (!P.n3) { P.n3 = G.program('雲の元', K.FULL_VS, N3); P.env = G.program('映り込み', K.FULL_VS, ENV); P.clear = G.program('大気', K.FULL_VS, CLEAR); } if (!P['s' + steps]) P['s' + steps] = G.program('空', K.FULL_VS, SKY, 'CSTEP=' + steps); };
  // 太陽の光が大気を抜けて届く色（シェーダーの sT と同じ式）
  function sunTrans(sy, haze) {
    const RE = 6360e3, RA = 6450e3, o = RE + 60, b = o * sy, e = -b + Math.sqrt(b * b - o * o + RA * RA), od = [0, 0, 0]; let pr = 0; if (sy < 0) { const g = b * b - o * o + (RE - 900) ** 2; if (g > 0) return [0, 0, 0]; }
    for (let i = 1; i <= 24; i++) { const t = e * (i / 24) ** 2, m = (t + pr) / 2, h = Math.max(0, Math.sqrt(o * o + m * m + 2 * o * m * sy) - RE), d = t - pr; od[0] += Math.exp(-h / 8000) * d; od[1] += Math.exp(-h / 1300) * d; od[2] += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * d; pr = t; }
    return [[5.8, .65], [13.5, 1.881], [33.1, .085]].map(([r, z]) => Math.exp(-(r * 1e-6 * od[0] + 4.2e-6 * haze * od[1] + z * 1.4e-6 * od[2])));
  }
  S.build = async function (st, q, tick) {
    const gl = G.gl, N = q.sky, steps = q.cloudSteps, float = G.info.float, fmt = float ? gl.R11F_G11F_B10F : gl.RGBA16F; S.warm(steps); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const f = gl.createFramebuffer();
    if (!S.noise) { const n = q.noise3; S.noise = G.tex({ target: gl.TEXTURE_3D, w: n, h: n, d: n, ifmt: gl.RGBA8, levels: 1, wrap: gl.REPEAT }); const p = G.use(P.n3); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); for (let z = 0; z < n; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, S.noise, 0, z); gl.uniform1f(p.u.uZ, (z + .5) / n); G.full(); if (z % 16 === 15) { gl.flush(); if (tick) await tick(); G.use(P.n3); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); } } }
    if (S.size !== N) { if (S.cube) { gl.deleteTexture(S.cube); gl.deleteTexture(S.env); } S.cube = G.tex({ target: gl.TEXTURE_CUBE_MAP, w: N, h: N, ifmt: fmt, levels: Math.log2(N) + 1 }); S.env = G.tex({ target: gl.TEXTURE_CUBE_MAP, w: 128, h: 128, ifmt: fmt, levels: 6 }); S.size = N; }
    const el = st.sun[0] * Math.PI / 180, az = st.sun[1] * Math.PI / 180, sd = S.sun = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
    const T = 4, tile = N / T, cn = Math.min(256, N), clr = G.tex({ target: gl.TEXTURE_CUBE_MAP, w: cn, h: cn, ifmt: gl.RGBA16F, levels: Math.log2(cn) + 1 });
    { const p = G.use(P.clear); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, cn, cn); gl.uniform3fv(p.u.uSunD, sd); gl.uniform4f(p.u.uAt, st.haze, st.cloud[0], st.cloud[1], st.cloud[2]); gl.uniform4f(p.u.uCs, 0, 0, st.cloud[3] * .37, st.cloud[4] * .21); for (let face = 0; face < 6; face++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, clr, 0); gl.uniform1i(p.u.uF, face); G.full(); gl.flush(); if (tick) await tick(); } gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, clr); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); }
    const sq = sunTrans(Math.max(sd[1], -.2) + .012, st.haze * .35).map(v => v * 22);
    for (let face = 0; face < 6; face++) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const p = G.use(P['s' + steps]); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, S.cube, 0); gl.viewport(0, 0, N, N); gl.enable(gl.SCISSOR_TEST); gl.scissor(i * tile, j * tile, tile, tile); G.bind('uT0', S.noise, gl.TEXTURE_3D); G.bind('uSky', clr, gl.TEXTURE_CUBE_MAP); gl.uniform3fv(p.u.uSunQ, sq);
      gl.uniform1i(p.u.uF, face); gl.uniform3fv(p.u.uSunD, sd); gl.uniform4f(p.u.uAt, st.haze, st.cloud[0], st.cloud[1], st.cloud[2]); gl.uniform4f(p.u.uCs, st.cloud[3] * 1000, st.cloud[4] * 1000, st.cloud[3] * .37, st.cloud[4] * .21); G.full(); gl.disable(gl.SCISSOR_TEST); gl.flush(); if (tick && (i + j * T) % 4 === 3) await tick();
    }
    gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, S.cube); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    // 16×16×6 を読み戻して環境光（球面調和）を求める
    const lv = Math.log2(N) - 4, px = new Float32Array(16 * 16 * 4), rad = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (let face = 0; face < 6; face++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, S.cube, lv); gl.readPixels(0, 0, 16, 16, gl.RGBA, gl.FLOAT, px); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const u = (x + .5) / 8 - 1, v = (y + .5) / 8 - 1, d = [[1, -v, -u], [-1, -v, u], [u, 1, v], [u, -1, -v], [u, -v, 1], [-u, -v, -1]][face], l = Math.hypot(...d), k = (y * 16 + x) * 4; rad.push({ d: d.map(c => c / l), w: 4 / 256 / l ** 3, c: [px[k], px[k + 1], px[k + 2]] }); } }
    const sT = sunTrans(sd[1], st.haze), up = [0, 0, 0]; S.sunCol = sT.map(v => v * 22 * .045 * (st.sunMul ?? 1)); for (const r of rad) if (r.d[1] > 0) for (let k = 0; k < 3; k++) up[k] += r.c[k] * r.d[1] * r.w;
    const ga = st.groundAlb; S.ground = up.map((e, k) => ga[k] / Math.PI * (e * .8 + S.sunCol[k] * Math.max(0, sd[1]) * .7)); S.eUp = up;
    const sh = new Float32Array(36); for (const r of rad) { const [x, y, z] = r.d, t = clamp(y / .06 + 1, 0, 1), B = [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)]; for (let k = 0; k < 3; k++) { const c = S.ground[k] * (1 - t) + r.c[k] * t; for (let i = 0; i < 9; i++) sh[i * 4 + k] += c * B[i] * r.w * (st.amb ?? 1.45); } } S.sh = sh;
    // 明るさの基準: 地面の白い紙がほどよい明るさになるよう露出を決める
    const lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722, E = lum(up) + lum(S.sunCol) * Math.max(sd[1], .20); S.exposure = Math.min(st.evMax ?? 60, 1.42 * (st.ev ?? 1) / (E / Math.PI));
    const p = G.use(P.env); G.bind('uSky', S.cube, gl.TEXTURE_CUBE_MAP); for (let m = 0; m < 6; m++) for (let face = 0; face < 6; face++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, S.env, m); gl.viewport(0, 0, 128 >> m, 128 >> m); gl.uniform1i(p.u.uF, face); gl.uniform1f(p.u.uR, m / 5); gl.uniform1f(p.u.uLv, m ? N : Math.max(0, Math.log2(N / 128))); gl.uniform3fv(p.u.uGr, S.ground); G.full(); }
    gl.deleteFramebuffer(f); gl.deleteTexture(clr); if (tick) await tick();
  };
})();
