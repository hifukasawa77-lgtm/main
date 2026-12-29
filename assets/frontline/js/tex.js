// 質感の読み込みと、共通の見た目（霧・濡れ・雪・汚れ）を足した素材
import { THREE } from './core.js';
export const VER = '1';
const BASE = new URL('../tex/', import.meta.url).href, cache = {}, mats = {};
export const U = { // 全素材で共有する値
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uFogCol: { value: new THREE.Color(.5, .55, .6) },
  uFog: { value: new THREE.Vector4(.006, .05, 0, .5) }, // 濃さ, 高さの減り, 基準の高さ, 太陽側の光り
  uSnow: { value: 0 }, uWet: { value: 0 }, uWind: { value: new THREE.Vector2(.6, .25) }
};
const loader = new THREE.TextureLoader(); export const loading = { n: 0, done: 0, fail: [] }; let aniso = 4; export const setAniso = a => aniso = a;
export function tex(name, srgb = true) {
  if (cache[name]) return cache[name];
  loading.n++;
  const t = loader.load(BASE + name + '.webp?v=' + VER, () => { loading.done++; }, undefined, () => { loading.done++; loading.fail.push(name); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return cache[name] = t;
}
export const texN = n => tex(n + '_n', false);
export const FOG_PARS = `uniform vec4 uFog; uniform vec3 uFogCol, uSunDir, uSunCol;
vec3 applyFog(vec3 c, vec3 rel, float amt){ float d=length(rel); vec3 dir=rel/max(d,1e-3); float h0=cameraPosition.y-uFog.z; float k=uFog.y*dir.y; float od=uFog.x*exp(-uFog.y*max(h0,-4.))*(abs(k)>1e-4? (1.-exp(-clamp(k*d,-6.,60.)))/k : d);
 float f=1.-exp(-od*amt); float s=max(dot(dir,uSunDir),0.); vec3 fc=uFogCol+uSunCol*uFog.w*(pow(s,6.)*.35+pow(s,40.)*.5); return mix(c,fc,clamp(f,0.,1.)); }`;
export function hook(m, o = {}) { // 霧・濡れ・雪・大きなムラ
  m.fog = false; const key = JSON.stringify({ s: !!o.sway, v: !!o.view, w: o.weather !== false, m: o.macro !== false, e: o.key || '', a: !!o.add });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, o.uniforms || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRel; uniform float uTime; uniform vec2 uWind;\n' + (o.vPars || ''))
      .replace('#include <project_vertex>', `${o.sway ? `{ vec3 wp=(modelMatrix*${'vec4(0.,0.,0.,1.)'}).xyz;\n#ifdef USE_INSTANCING\n wp=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;\n#endif\n float sw=${o.sway}; transformed.xz+=uWind*sw*(sin(uTime*1.3+wp.x*.21+wp.z*.17)+.45*sin(uTime*3.7+position.x*1.7+position.y+wp.x)); }` : ''}\n#include <project_vertex>\n vRel=transpose(mat3(viewMatrix))*mvPosition.xyz;${o.view ? '\n gl_Position.xy*=uFovK; gl_Position.z=gl_Position.z*.06-gl_Position.w*.94;' : ''}`);
    if (o.view) sh.vertexShader = 'uniform float uFovK;\n' + sh.vertexShader;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRel; uniform float uSnow,uWet,uTime;\n${FOG_PARS}\nfloat hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}\n${o.fPars || ''}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vRel,${o.view ? '0.' : '1.'});`);
    if (o.macro !== false) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { vec3 mw=cameraPosition+vRel; float mv=vn(mw.xz*.23+mw.y*.31)*.6+vn(mw.xz*1.1-mw.y*.7)*.4; diffuseColor.rgb*=.78+.42*mv; }`);
    if (o.weather !== false) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 ww=cameraPosition+vRel; float up=wn.y;
      float sn=uSnow*smoothstep(.42,.72,up+(vn(ww.xz*3.)-.5)*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.78,.85)*(.85+.2*vn(ww.xz*9.)),sn); roughnessFactor=mix(roughnessFactor,.85,sn); metalnessFactor*=1.-sn;
      float wt=uWet*(.45+.55*smoothstep(.2,.9,up)); diffuseColor.rgb*=1.-.38*wt; roughnessFactor=mix(roughnessFactor,.28,wt*.75); }\n#include <lights_physical_fragment>`);
    if (o.patch) o.patch(sh);
  };
  m.customProgramCacheKey = () => key; return m;
}
export const viewK = { value: 1 };
export function M(name, o = {}) { // 名前つきの共有素材。size=1枚が覆うメートル
  const k = name + JSON.stringify(o); if (mats[k]) return mats[k];
  const m = new THREE.MeshStandardMaterial({ map: tex(name), normalMap: texN(name), roughness: o.rough ?? .92, metalness: o.metal ?? 0, color: o.color ?? 0xffffff, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vc });
  m.normalScale.setScalar(o.nk ?? 1); m.envMapIntensity = o.env ?? 1; const s = 1 / (o.size ?? 2);
  if (s !== 1) { m.map = m.map.clone(); m.normalMap = m.normalMap.clone(); m.map.repeat.set(s, s); m.normalMap.repeat.set(s, s); lateClone(name, m, s); }
  hook(m, { view: o.view, uniforms: o.view ? { uFovK: viewK } : null, weather: !o.view, macro: !o.view }); return mats[k] = m;
}
// 読み込み前に clone した絵は、元が届いたときに中身を共有させる（Source を共有しているので印だけ付ける）
const late = []; function lateClone(name, m, s) { late.push(m); }
export function touchAll() { for (const m of late) { m.map.needsUpdate = true; m.normalMap.needsUpdate = true; } late.length = 0; }
export function plain(color, o = {}) {
  const k = 'p' + color + JSON.stringify(o); if (mats[k]) return mats[k];
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? .6, metalness: o.metal ?? 0, emissive: o.emi ?? 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.op, opacity: o.op ?? 1, side: o.side ?? THREE.FrontSide }); m.envMapIntensity = o.env ?? 1;
  hook(m, { view: o.view, uniforms: o.view ? { uFovK: viewK } : null, weather: !o.view, macro: false }); return mats[k] = m;
}
