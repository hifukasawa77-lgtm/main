// 描画: 空・環境光・影・後処理（HDR → 接触陰影 → ブルーム → 光芒 → 色調整）
import { THREE, clamp, damp } from './core.js';
import { U, setAniso, viewK } from './tex.js';
const FS_V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export const gfx = { exposure: 1, dmg: 0, flash: 0, sat: 1, desat: 0, scope: 0, night: 0, q: 'high', fade: 0, letter: 0 };
let R, sc, cam, sun, hemi, skyMesh, skyScene, pmrem, envRT, fsq, fsScene, fsCam, rt = {}, mat = {}, W = 1, H = 1, scale = 1, sunOff = new THREE.Vector3();
const Q = { low: { ms: 0, sh: 1024, sr: 38, ao: 0, px: .7, gr: 0, bl: 4 }, mid: { ms: 2, sh: 2048, sr: 48, ao: 1, px: .9, gr: 1, bl: 5 }, high: { ms: 4, sh: 4096, sr: 60, ao: 1, px: 1, gr: 1, bl: 6 } };
export const SKY = `uniform vec3 uZen,uHor,uSunDir,uSunCol,uGnd,uCloudC; uniform float uCloud,uStars,uTime,uSunSize; varying vec3 vD;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float sd=max(dot(d,uSunDir),0.);
 vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.75,y),.62)); c+=uSunCol*(pow(sd,5.)*.10+pow(sd,24.)*.22+pow(sd,220.)*.7)*(1.-uCloud*.55);
 if(uStars>0.&&d.y>0.){ vec2 q=d.xz/(d.y+.35)*150.; vec2 g=floor(q); float r=h(g); float s=step(.985,r)*smoothstep(.5,.0,length(fract(q)-.5)); c+=vec3(.8,.9,1.)*s*uStars*(.3+.7*h(g+7.))*smoothstep(.0,.3,d.y); }
 float disc=smoothstep(uSunSize,uSunSize+.00025,dot(d,uSunDir)); c+=uSunCol*disc*14.*(1.-uCloud*.8);
 if(d.y>.005){ vec2 p=d.xz/(d.y+.09)*1.15+uTime*vec2(.004,.0016); float w=fb(p*.8); float a=fb(p+w*1.1); float cv=smoothstep(.72-.5*uCloud,1.02-.42*uCloud,a+w*.18);
  float l=fb(p+uSunDir.xz*.16+w*1.1); float lit=clamp(.62+(a-l)*2.6,0.,1.5); vec3 cc=mix(uCloudC*.42,uCloudC,lit)+uSunCol*pow(sd,8.)*.35*(1.-cv*.6); c=mix(c,cc,cv*smoothstep(.0,.16,d.y)*.94);
  float ci=smoothstep(.5,.95,fb(p*vec2(.35,1.3)+9.)); c=mix(c,uCloudC*1.05+uSunCol*.05,ci*.22*(1.-cv)*smoothstep(.05,.3,d.y)); }
 if(d.y<0.) c=mix(uHor,uGnd,smoothstep(0.,-.18,d.y)); gl_FragColor=vec4(c,1.); }`;
export function initGfx(canvas) {
  R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = true; R.info.autoReset = false;
  setAniso(Math.min(8, R.capabilities.getMaxAnisotropy()));
  sc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(75, 1, .04, 1400); sc.add(cam);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sc.add(sun, sun.target); hemi = new THREE.HemisphereLight(0xffffff, 0x444444, .3); sc.add(hemi);
  const sm = new THREE.ShaderMaterial({ uniforms: { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uCloudC: { value: new THREE.Color() }, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uCloud: { value: .5 }, uStars: { value: 0 }, uTime: U.uTime, uSunSize: { value: .99985 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*500.,1.); gl_Position=p.xyww; }', fragmentShader: SKY, side: THREE.BackSide, depthWrite: false });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), sm); skyMesh.frustumCulled = false; skyMesh.renderOrder = -10; sc.add(skyMesh);
  skyScene = new THREE.Scene(); const s2 = new THREE.Mesh(skyMesh.geometry, sm.clone()); s2.material.uniforms = sm.uniforms; s2.material.vertexShader = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position*50.,1.); }'; skyScene.add(s2);
  pmrem = new THREE.PMREMGenerator(R); fsScene = new THREE.Scene(); fsCam = new THREE.Camera(); fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false; fsScene.add(fsq);
  const S = (u, f, o) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS_V, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false, ...o });
  const v = x => ({ value: x });
  mat.ao = S({ tD: v(null), uPI: v(new THREE.Matrix4()), uP: v(new THREE.Matrix4()), uR: v(new THREE.Vector2()) }, `uniform sampler2D tD; uniform mat4 uPI,uP; uniform vec2 uR;
   vec3 vp(vec2 u){ float d=texture2D(tD,u).x; vec4 p=uPI*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
   void main(){ float d0=texture2D(tD,vUv).x; if(d0>.99999||d0<.03){ gl_FragColor=vec4(1.,1.,0.,1.); return; } vec3 p=vp(vUv); vec2 e=uR;
    vec3 a=vp(vUv+vec2(e.x,0.))-p,b=p-vp(vUv-vec2(e.x,0.)),c=vp(vUv+vec2(0.,e.y))-p,d=p-vp(vUv-vec2(0.,e.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(d.z)?c:d; vec3 n=normalize(cross(dx,dy));
    float r=.75; float pr=r*uP[1][1]*.5/-p.z; pr=clamp(pr,.004,.16); float ang=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))*6.283; float o=0.;
    for(int i=0;i<12;i++){ float t=(float(i)+.5)/12.; float q=ang+t*15.1; vec2 u=vUv+vec2(cos(q)*uR.x/uR.y,sin(q))*pr*t*vec2(1.,1.); vec3 s=vp(u)-p; float l=dot(s,s); o+=max(0.,dot(s,n)-.02*-p.z*.08-.012)/(l+.02)*smoothstep(r*r*1.6,r*r*.3,l); }
    float ao=clamp(1.-o*.17,0.,1.); ao=mix(ao,1.,smoothstep(45.,90.,-p.z)); gl_FragColor=vec4(ao,clamp(-p.z/200.,0.,1.),0.,1.); }`);
  mat.aob = S({ t: v(null), d: v(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 d; void main(){ vec2 c=texture2D(t,vUv).xy; float s=c.x,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=texture2D(t,vUv+d*float(i)).xy; float k=exp(-abs(q.y-c.y)*200./(.4+c.y*20.))*(1.-abs(float(i))*.2); s+=q.x*k; w+=k; } gl_FragColor=vec4(s/w,c.y,0.,1.); }`);
  mat.pre = S({ t: v(null), p: v(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 p; vec3 g(vec2 o){ vec3 c=min(texture2D(t,vUv+p*o).rgb,vec3(24.)); return c/(1.+max(c.r,max(c.g,c.b))*.25); } void main(){ vec3 c=(g(vec2(-1.))+g(vec2(1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.)))*.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.55,1.7,l),1.); }`);
  mat.dn = S({ t: v(null), p: v(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 p; vec3 g(float x,float y){ return texture2D(t,vUv+p*vec2(x,y)).rgb; } void main(){ gl_FragColor=vec4(g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,2.)+g(0.,-2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125,1.); }`);
  mat.up = S({ t: v(null), p: v(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 p; vec3 g(float x,float y){ return texture2D(t,vUv+p*vec2(x,y)).rgb; } void main(){ gl_FragColor=vec4((g(0.,0.)*4.+(g(-1.,0.)+g(1.,0.)+g(0.,1.)+g(0.,-1.))*2.+g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))/16.*.85,1.); }`, { blending: THREE.AdditiveBlending, transparent: true });
  mat.ray = S({ t: v(null), tD: v(null), s: v(new THREE.Vector3()) }, `uniform sampler2D t,tD; uniform vec3 s; float h(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.0058))));} void main(){ vec2 d=(s.xy-vUv)/28.; vec2 u=vUv+d*h(gl_FragCoord.xy); vec3 c=vec3(0.); float w=1.; for(int i=0;i<28;i++){ float k=step(.99999,texture2D(tD,u).x); c+=min(texture2D(t,u).rgb,vec3(3.))*k*w; w*=.94; u+=d; } gl_FragColor=vec4(c/28.*s.z*smoothstep(1.3,.1,length(s.xy-vUv)),1.); }`);
  mat.fin = S({ t: v(null), tA: v(null), tB: v(null), tG: v(null), uE: v(1), uT: v(0), uRes: v(new THREE.Vector2()), uDmg: v(0), uFl: v(0), uSat: v(1), uTint: v(new THREE.Vector3(1, 1, 1)), uSh: v(new THREE.Vector3(0, 0, 0)), uScope: v(0), uFade: v(0), uLet: v(0), uAO: v(1), uCon: v(1), uAsp: v(1.7) }, `uniform sampler2D t,tA,tB,tG; uniform float uE,uT,uDmg,uFl,uSat,uScope,uFade,uLet,uAO,uCon,uAsp; uniform vec2 uRes; uniform vec3 uTint,uSh;
   vec3 aces(vec3 x){ mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
   float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
   void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec2 ca=q*r2*(.004+uDmg*.02); vec3 c=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b);
    vec3 nb=texture2D(t,vUv+vec2(1.,0.)/uRes).rgb+texture2D(t,vUv-vec2(1.,0.)/uRes).rgb+texture2D(t,vUv+vec2(0.,1.)/uRes).rgb+texture2D(t,vUv-vec2(0.,1.)/uRes).rgb; vec3 sh=c-nb*.25; c=max(c+clamp(sh,-.12*c-.02,.12*c+.02)*.55,0.);
    float ao=mix(1.,texture2D(tA,vUv).x,uAO); c*=mix(vec3(ao),vec3(1.),clamp(dot(c,vec3(.3))*.22,0.,.5)); c+=texture2D(tB,vUv).rgb*.16+texture2D(tG,vUv).rgb; c*=uE; c=aces(c*1.05);
    c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.22*uCon); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat*(1.-uDmg*.55)); c=c*mix(vec3(1.),uTint,.9)+uSh*(1.-l)*(1.-l);
    c*=1.-smoothstep(.12,.72,r2)*.62; c=mix(c,vec3(.32,.02,.01)*(.4+l),uDmg*smoothstep(.05,.42,r2)*.85);
    if(uScope>0.){ vec2 sq=vec2(q.x*uAsp,q.y); float d=length(sq); float m=smoothstep(.43,.425,d); vec2 a=abs(sq); float x=max(smoothstep(.0011,.0004,a.x)*step(.012,a.y),smoothstep(.0011,.0004,a.y)*step(.012,a.x)); x=max(x,smoothstep(.0045,.0035,min(a.x,a.y))*step(.2,max(a.x,a.y))); vec2 mk=abs(fract(sq*20.+.5)-.5)/20.; x=max(x,step(mk.y,.0008)*step(a.x,.008)*step(a.y,.19)); x=max(x,step(mk.x,.0008)*step(a.y,.008)*step(a.x,.19)); vec3 z=mix(c*(1.-smoothstep(.3,.43,d)*.7),vec3(0.02),x*.9); z=mix(z,vec3(1.,.15,.08),smoothstep(.0024,.0014,d)); c=mix(c,z*m,uScope); }
    c+=(h(vUv*uRes+fract(uT)*91.)-.5)*.032*(1.-l*.6); c=mix(c,vec3(1.),uFl); float lb=step(abs(q.y),.5-uLet*.115); c*=lb*(1.-uFade); gl_FragColor=vec4(c,1.); }`);
  setQuality('high'); return { R, sc, cam, sun };
}
export const three = () => ({ R, sc, cam, sun, hemi });
export function setQuality(q) {
  gfx.q = q; const c = Q[q]; sun.shadow.mapSize.set(c.sh, c.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } const s = sun.shadow.camera; s.left = s.bottom = -c.sr; s.right = s.top = c.sr; s.near = 1; s.far = 260; s.updateProjectionMatrix(); sun.shadow.bias = -.0003; sun.shadow.normalBias = .035 * (4096 / c.sh) ** .5 * 1.6; sun.shadow.radius = 1.6; if (W > 1) resize();
}
const mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, ...o });
export function resize(w = innerWidth, h = innerHeight, k = scale) {
  scale = k; const c = Q[gfx.q], pr = Math.min(devicePixelRatio || 1, gfx.q === 'high' ? 1.5 : 1) * c.px * k; R.setPixelRatio(1); W = Math.max(2, Math.round(w * pr)); H = Math.max(2, Math.round(h * pr)); R.setSize(W, H, false);
  for (const i in rt) { if (Array.isArray(rt[i])) rt[i].forEach(x => x.dispose()); else rt[i].dispose(); } rt = {};
  rt.main = mk(W, H, { samples: c.ms, depthBuffer: true }); rt.main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  rt.ao = mk(W / 2, H / 2, { type: THREE.UnsignedByteType }); rt.ao2 = mk(W / 2, H / 2, { type: THREE.UnsignedByteType }); rt.ray = mk(W / 4, H / 4); rt.b = []; for (let i = 0; i < c.bl; i++) rt.b.push(mk(W / 2 ** (i + 1), H / 2 ** (i + 1)));
  cam.aspect = w / h; cam.updateProjectionMatrix();
}
export const getScale = () => scale;
function pass(m, target, clear = true) { fsq.material = m; R.setRenderTarget(target); R.autoClear = clear; R.render(fsScene, fsCam); R.autoClear = true; }
// 天候・時刻の見た目。s は maps.js の sky
export function setSky(s) {
  const u = skyMesh.material.uniforms, C = (k, c, g = 1) => u[k].value.set(c).multiplyScalar(g);
  C('uZen', s.zen, s.gain ?? 1); C('uHor', s.hor, s.gain ?? 1); C('uGnd', s.gnd ?? '#3a352c', s.gain ?? 1); C('uCloudC', s.cloudC ?? '#ffffff', s.gain ?? 1); u.uCloud.value = s.cloud; u.uStars.value = s.stars ?? 0; u.uSunSize.value = s.moon ? .9995 : .99985;
  const e = s.el * Math.PI / 180, a = s.az * Math.PI / 180; U.uSunDir.value.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); U.uSunCol.value.set(s.sunC).multiplyScalar(s.skySun ?? 1);
  sun.color.set(s.sunC); sun.intensity = s.sun; hemi.color.set(s.zen); hemi.groundColor.set(s.gnd ?? '#3a352c'); hemi.intensity = s.hemi ?? .25; U.uFogCol.value.set(s.fogC).multiplyScalar(s.gain ?? 1); U.uFog.value.set(s.fog, s.fogH ?? .04, s.fogY ?? 0, s.fogSun ?? .5); U.uSnow.value = s.snow ?? 0; U.uWet.value = s.wet ?? 0; U.uWind.value.set(.05, .02).multiplyScalar(s.wind ?? 1);
  gfx.exposure = s.exp ?? 1; const f = mat.fin.uniforms; f.uTint.value.fromArray(s.tint ?? [1, 1, 1]); f.uSh.value.fromArray(s.lift ?? [0, 0, 0]); gfx.sat = s.sat ?? 1; f.uCon.value = s.con ?? 1; gfx.rays = s.rays ?? .35;
  sc.environmentIntensity = s.env ?? 1; bakeEnv();
}
export function bakeEnv() { const old = envRT; envRT = pmrem.fromScene(skyScene, .02, .1, 100); sc.environment = envRT.texture; if (old) old.dispose(); }
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
export function renderFrame(dt, focus) {
  U.uTime.value += dt; const c = Q[gfx.q]; R.info.reset();
  // 影は見ている場所を追う。画素の格子に合わせてちらつきを止める
  const f = focus || cam.position, d = U.uSunDir.value, st = 2 * c.sr / c.sh; cam.getWorldDirection(tmp2); tmp2.y = 0; tmp2.normalize().multiplyScalar(c.sr * .55); tmp.copy(f).add(tmp2);
  sun.position.copy(d).multiplyScalar(120); sun.target.position.set(0, 0, 0); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); const m = new THREE.Matrix4().lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0)), mi = m.clone().transpose(); tmp.applyMatrix4(mi); tmp.x = Math.round(tmp.x / st) * st; tmp.y = Math.round(tmp.y / st) * st; tmp.applyMatrix4(m); sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(d, 120);
  cam.updateMatrixWorld(); R.setRenderTarget(rt.main); R.render(sc, cam);
  const depth = rt.main.depthTexture;
  if (c.ao) {
    const a = mat.ao.uniforms; a.tD.value = depth; a.uPI.value.copy(cam.projectionMatrixInverse); a.uP.value.copy(cam.projectionMatrix); a.uR.value.set(1 / W, 1 / H); pass(mat.ao, rt.ao);
    const b = mat.aob.uniforms; b.t.value = rt.ao.texture; b.d.value.set(2 / W, 0); pass(mat.aob, rt.ao2); b.t.value = rt.ao2.texture; b.d.value.set(0, 2 / H); pass(mat.aob, rt.ao);
  }
  mat.pre.uniforms.t.value = rt.main.texture; mat.pre.uniforms.p.value.set(.5 / W, .5 / H); pass(mat.pre, rt.b[0]);
  for (let i = 1; i < rt.b.length; i++) { mat.dn.uniforms.t.value = rt.b[i - 1].texture; mat.dn.uniforms.p.value.set(1 / rt.b[i - 1].width, 1 / rt.b[i - 1].height); pass(mat.dn, rt.b[i]); }
  for (let i = rt.b.length - 1; i > 0; i--) { mat.up.uniforms.t.value = rt.b[i].texture; mat.up.uniforms.p.value.set(1 / rt.b[i].width, 1 / rt.b[i].height); pass(mat.up, rt.b[i - 1], false); }
  let ray = 0; if (c.gr) { tmp.copy(cam.position).addScaledVector(d, 500).project(cam); cam.getWorldDirection(tmp2); const k = tmp2.dot(d); ray = clamp((k - .15) * 1.6) * gfx.rays; if (ray > .01) { const g = mat.ray.uniforms; g.t.value = rt.main.texture; g.tD.value = depth; g.s.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5, ray); pass(mat.ray, rt.ray); } }
  if (ray <= .01) { R.setRenderTarget(rt.ray); R.setClearColor(0, 1); R.clear(); }
  const u = mat.fin.uniforms; u.t.value = rt.main.texture; u.tA.value = rt.ao.texture; u.uAO.value = c.ao ? .92 : 0; u.tB.value = rt.b[0].texture; u.tG.value = rt.ray.texture; u.uE.value = gfx.exposure; u.uT.value = U.uTime.value; u.uRes.value.set(W, H); u.uDmg.value = gfx.dmg; u.uFl.value = gfx.flash; u.uSat.value = gfx.sat * (1 - gfx.desat); u.uScope.value = gfx.scope; u.uFade.value = gfx.fade; u.uLet.value = gfx.letter; u.uAsp.value = W / H; pass(mat.fin, null);
}
export const viewFov = (fov, want = 58) => { viewK.value = Math.tan(fov * Math.PI / 360) / Math.tan(want * Math.PI / 360); };
