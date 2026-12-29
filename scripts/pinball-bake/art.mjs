// 盤面・部品に印刷されている絵（ブラウザ内で実行）。素材は使わず、すべて式と図形で描く。
import { BUMPERS, SLINGS, TARGETS } from '../../assets/pinball/engine.mjs';
import { LAMPS, CHEVRONS } from '../../assets/pinball/layout.mjs';
import { ORG, SIZE, APRON, slingPlate } from './shapes.mjs';

export const PX = 4; // 盤面1単位あたりの画素数
const TAU = Math.PI * 2;
const DISPLAY = '"Bahnschrift", "Segoe UI", sans-serif';
const JP = '"Yu Gothic UI", "Meiryo", sans-serif';

const SPACE = `#version 300 es
precision highp float; uniform vec2 uRes; uniform vec2 uOrg, uSize; uniform float uPlain; out vec4 o;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+3.7)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<8;i++){ s+=a*vn(p); p=m*p+7.1; a*=.5; } return s; }
float ridge(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<7;i++){ s+=a*(1.-abs(2.*vn(p)-1.)); p=m*p+3.3; a*=.5; } return s; }
vec3 stars(vec2 p,float cell,float dens,float size){ vec2 g=p/cell,i=floor(g); vec3 c=vec3(0);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 k=i+vec2(x,y); vec2 r=h2(k); if(h1(k+9.1)>dens)continue;
  vec2 d=(k+r-g)*cell; float m=h1(k+4.4); float s=size*(.45+m*m*1.3); float l=length(d);
  float v=exp(-l*l/(s*s))*1.3+.22*exp(-l/(s*2.2));
  if(m>.86) v+=.8*exp(-abs(d.x)*4.5/s)*exp(-abs(d.y)*.33/s)+.8*exp(-abs(d.y)*4.5/s)*exp(-abs(d.x)*.33/s);
  c+=v*mix(vec3(.62,.82,1.),vec3(1.,.83,.62),h1(k+7.7))*(.45+m); } return c; }
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x+s*p.y,-s*p.x+c*p.y); }
const vec3 LD=vec3(-.56,-.52,.645);
vec4 gas(vec2 q,float R,out vec3 n){ float r2=dot(q,q)/(R*R); if(r2>1.){ n=vec3(0,0,1); return vec4(0); }
 n=vec3(q/R,sqrt(1.-r2)); vec2 b=rot(n.xy,-.29); float lat=asin(clamp(b.y,-1.,1.)); float lon=atan(b.x,n.z);
 vec2 u=vec2(lon*1.4,lat*5.); float w=fbm(u*vec2(1.6,2.)+3.); float w2=fbm(u*vec2(3.2,5.)+vec2(w*2.6,8.)); 
 float t=lat*6.5+(w-.5)*1.25+(w2-.5)*.75; float s=.5+.5*sin(t*2.1); float f=.5+.5*sin(t*6.7+w2*4.);
 vec3 c=mix(vec3(.16,.13,.42),vec3(.50,.32,.72),smoothstep(.1,.75,s)); c=mix(c,vec3(.95,.66,.62),smoothstep(.62,1.,s)*.75);
 c=mix(c,vec3(.24,.56,.82),smoothstep(.55,1.,f)*.38); c+=.16*(w2-.45);
 vec2 e=vec2(lon-.42,(lat-.34)*2.1); float storm=length(e+.05*(vec2(w,w2)-.5)); float ring=.5+.5*sin(storm*46.-atan(e.y,e.x)*2.);
 c=mix(c,mix(vec3(1.,.70,.45),vec3(.98,.88,.76),ring),smoothstep(.27,.17,storm)*.9);
 return vec4(c,1); }
float ringTex(float r){ float a=fbm(vec2(r*16.,.5))*.8+.55*vn(vec2(r*74.,2.))+.25*vn(vec2(r*210.,5.)); float gap=smoothstep(.0,.012,abs(r-1.555)-.022);
 return smoothstep(1.26,1.30,r)*smoothstep(1.86,1.80,r)*gap*smoothstep(.25,1.1,a+.18); }
void main(){
 vec2 p=uOrg+vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes*uSize; vec2 C=uPlain>.5?vec2(-9e3):vec2(234,366); float R=84.; // uPlain: 惑星の無い星空だけ
 vec2 q=p/150.; vec2 w1=vec2(fbm(q*1.5+1.2),fbm(q*1.5+7.9)); vec2 w2=vec2(fbm(q*1.7+w1*2.3+3.),fbm(q*1.7+w1*2.1+11.));
 float a=fbm(q*1.5+w2*1.8), rg=ridge(q*1.35+w2*1.1+2.);
 float y=p.y/690.; vec3 base=mix(vec3(.030,.085,.205),vec3(.065,.055,.20),smoothstep(0.,.55,y)); base=mix(base,vec3(.115,.045,.165),smoothstep(.55,1.,y));
 float left=smoothstep(330.,40.,p.x+.35*p.y-60.), low=smoothstep(330.,640.,p.y);
 vec3 c=base*(.55+.9*a);
 c+=vec3(.04,.33,.50)*pow(a,2.2)*1.9*mix(.55,1.35,left)*(1.-.55*low);
 c+=vec3(.46,.13,.52)*pow(max(w2.x-.28,0.),1.25)*2.1*mix(.75,1.45,low);
 c+=vec3(1.,.47,.20)*pow(max(rg-.58,0.),1.7)*3.3*smoothstep(.36,.62,w2.y)*mix(.55,1.1,low);
 c+=vec3(.55,.82,1.)*pow(max(rg-.66,0.),2.)*3.6*left;
 c*=mix(.26,1.,smoothstep(.30,.62,fbm(q*2.7+w1*3.+20.))); c=c*c*1.35+c*.13; c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.18);
 float halo=length(p-C)/R; c+=vec3(.30,.34,.85)*.50*exp(-max(halo-1.,0.)*4.2)*smoothstep(.9,1.,halo);
 c+=stars(p,7.,.42,.34)*.55+stars(p,19.,.5,.62)*.8+stars(p+31.,58.,.55,1.15);
 vec2 mp=p-C+vec2(113,63); vec3 mn; float mr=13.; if(dot(mp,mp)<mr*mr){ mn=vec3(mp/mr,sqrt(1.-dot(mp,mp)/(mr*mr))); float cr=fbm(mp*.34+4.); float l=max(dot(mn,LD),0.); c=vec3(.62,.64,.72)*(.35+cr)*(l*1.25+.04); }
 vec2 rp=rot(p-C,-.29); vec2 re=rp/vec2(R,R*.30); float rr=length(re); float rt=ringTex(rr); bool front=rp.y>0.;
 vec3 rc=mix(vec3(.92,.76,.62),vec3(.60,.66,.95),vn(vec2(rr*23.,1.)))*(.55+.6*vn(vec2(rr*120.,3.)));
 float sh=1.; { vec2 s=rot(p-C,-.29); float ax=dot(s,normalize(rot(LD.xy,-.29))); float per=abs(dot(s,vec2(-normalize(rot(LD.xy,-.29)).y,normalize(rot(LD.xy,-.29)).x))); if(ax<0.) sh=mix(.10,1.,smoothstep(R*.80,R*1.02,per)); }
 if(!front) c=mix(c,rc*sh,rt*.92);
 vec3 n; vec4 g=gas(p-C,R,n); if(g.a>0.){ float l=dot(n,LD); float lit=smoothstep(-.12,.95,l); vec3 pc=g.rgb*(lit*1.02+.012);
   vec2 sp=rot((p-C)+vec2(17.,25.)*n.z,-.29); float sr=length(sp/vec2(R,R*.30)); pc*=1.-.62*ringTex(sr)*step(sp.y,0.);
   float rim=pow(1.-n.z,2.6); pc+=vec3(.36,.66,1.)*rim*1.25*smoothstep(-.35,.6,l); pc+=vec3(1.,.9,.85)*.20*pow(max(l,0.),18.); c=mix(c,pc,smoothstep(1.,.985,length(p-C)/R)); }
 if(front) c=mix(c,rc*1.12,rt*.92);
 c=c/(1.+.28*c); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);
}`;

function paintSpace(width, height, org = ORG, size = SIZE, plain = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true });
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0,1); }'], [gl.FRAGMENT_SHADER, SPACE]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program); gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, 'uRes'), width, height);
  gl.uniform2f(gl.getUniformLocation(program, 'uOrg'), ...org);
  gl.uniform2f(gl.getUniformLocation(program, 'uSize'), ...size);
  gl.uniform1f(gl.getUniformLocation(program, 'uPlain'), plain);
  gl.viewport(0, 0, width, height);
  gl.enable(gl.SCISSOR_TEST);
  for (let y = 0; y < height; y += 256) { gl.scissor(0, y, width, 256); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); }
  return canvas;
}

/** ページの背景。盤面と同じ星雲を、文字の邪魔をしない暗さにする。 */
export function paintBackdrop(width = 1920, height = 1200) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext('2d');
  c.drawImage(paintSpace(width, height, [-420, -60], [1240, 775], 1), 0, 0);
  const veil = c.createRadialGradient(width / 2, height * .45, 0, width / 2, height * .45, width * .62);
  veil.addColorStop(0, '#070a18c4'); veil.addColorStop(.55, '#070a18b8'); veil.addColorStop(1, '#070a18e4');
  c.fillStyle = veil; c.fillRect(0, 0, width, height);
  return canvas;
}

function sheet(background = null) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE[0] * PX; canvas.height = SIZE[1] * PX;
  const c = canvas.getContext('2d');
  if (background) { c.fillStyle = background; c.fillRect(0, 0, canvas.width, canvas.height); }
  c.setTransform(PX, 0, 0, PX, -ORG[0] * PX, -ORG[1] * PX);
  c.lineCap = c.lineJoin = 'round';
  return [canvas, c];
}

const rgb = (color, k = 1, a = 1) => `rgba(${color.map(v => Math.round(Math.min(1, v * k) * 255)).join(',')},${a})`;
function path(c, points, close = true) { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close) c.closePath(); }
function ring(c, x, y, r, width, style, from = 0, to = TAU) { c.beginPath(); c.arc(x, y, r, from, to); c.lineWidth = width; c.strokeStyle = style; c.stroke(); }
function disc(c, x, y, r, style) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = style; c.fill(); }
function text(c, value, x, y, size, style, { font = DISPLAY, weight = 700, spacing = 0, align = 'center', angle = 0, outline = null } = {}) {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.font = `${weight} ${size}px ${font}`; c.letterSpacing = spacing + 'px'; c.textAlign = align; c.textBaseline = 'middle';
  if (outline) { c.lineWidth = size * .22; c.strokeStyle = outline; c.lineJoin = 'round'; c.strokeText(value, spacing / 2, 0); }
  c.fillStyle = style; c.fillText(value, spacing / 2, 0); c.restore();
}
function curved(c, value, x, y, radius, middle, size, style, flip = false, step = .6) {
  const letters = [...value], stride = size * step / radius * (flip ? -1 : 1);
  letters.forEach((letter, i) => { const a = middle + (i - (letters.length - 1) / 2) * stride; text(c, letter, x + Math.cos(a) * radius, y + Math.sin(a) * radius, size, style, { angle: a + (flip ? -1 : 1) * Math.PI / 2 }); });
}
function starPath(c, x, y, outer, inner, points = 5, turn = -Math.PI / 2) { c.beginPath(); for (let i = 0; i < points * 2; i++) { const a = turn + i * Math.PI / points, r = i % 2 ? inner : outer; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }

export function lampPath(c, lamp, grow = 0) {
  const { kind, x, y, r } = lamp;
  if (kind === 'arrow') { path(c, [0, 1, 2].map(i => { const a = lamp.angle + i * TAU / 3; return [x + Math.cos(a) * (r * 1.12 + grow * 1.7), y + Math.sin(a) * (r * 1.12 + grow * 1.7)]; })); return; }
  if (kind === 'star') { starPath(c, x, y, r * 1.18 + grow * 1.5, r * .62 + grow * 1.1); return; }
  c.beginPath(); c.arc(x, y, r + grow, 0, TAU);
}

/** 三つのバンパーを載せた軌道基地（上から見た図） */
function station(c) {
  const hull = '#0a1630', trim = '#d7e4f7', cyan = '#58c8ec', gold = '#f0b45c';
  const corridor = (a, b, width) => {
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(dy, dx));
    const g = c.createLinearGradient(0, -width, 0, width); g.addColorStop(0, '#6f86ad'); g.addColorStop(.2, '#c3d2ea'); g.addColorStop(.5, '#4a5f88'); g.addColorStop(1, '#141f3b');
    c.fillStyle = '#050a18'; c.fillRect(0, -width - 1.6, length, width * 2 + 3.2); c.fillStyle = g; c.fillRect(0, -width, length, width * 2);
    c.lineWidth = .45; c.strokeStyle = '#0b1430cc';
    for (let x = 0; x < length; x += 6) { c.beginPath(); c.moveTo(x, -width); c.lineTo(x, width); c.stroke(); }
    c.fillStyle = '#ffe2a6'; for (let x = 3; x < length; x += 6) c.fillRect(x - .8, -.9, 1.6, 1.8);
    c.restore();
  };
  const panel = (x, y, angle, w, h) => {
    c.save(); c.translate(x, y); c.rotate(angle);
    c.fillStyle = '#0a1025'; c.fillRect(-1.2, -h / 2 - 1.2, w + 2.4, h + 2.4);
    const g = c.createLinearGradient(0, -h / 2, w, h / 2); g.addColorStop(0, '#2a63b8'); g.addColorStop(.45, '#18367f'); g.addColorStop(.55, '#3f86d6'); g.addColorStop(1, '#122a66');
    c.fillStyle = g; c.fillRect(0, -h / 2, w, h); c.strokeStyle = '#a9d4ff88'; c.lineWidth = .35;
    for (let i = 0; i <= w; i += 3.2) { c.beginPath(); c.moveTo(i, -h / 2); c.lineTo(i, h / 2); c.stroke(); }
    for (let i = -h / 2; i <= h / 2; i += h / 4) { c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
    c.restore();
  };
  // 太陽電池の翼
  for (const [x, y, angle] of [[170, 118, Math.PI + .28], [173, 134, Math.PI + .1], [268, 118, -.28], [266, 134, -.1]]) panel(x, y, angle, 42, 12);
  for (const [x, y, angle] of [[104, 206, Math.PI + .25], [104, 224, Math.PI], [336, 205, -.25], [336, 223, 0]]) panel(x, y, angle, 30, 13);
  corridor(BUMPERS[0], BUMPERS[1], 5.5); corridor(BUMPERS[0], BUMPERS[2], 5.5); corridor(BUMPERS[1], BUMPERS[2], 4.5);
  BUMPERS.forEach((b, index) => {
    const tint = [cyan, '#b48cff', gold][index], R = b.radius;
    disc(c, b.x, b.y, R + 17.5, '#050a18');
    const g = c.createRadialGradient(b.x - 14, b.y - 16, 4, b.x, b.y, R + 17); g.addColorStop(0, '#8ea6cd'); g.addColorStop(.55, '#41567f'); g.addColorStop(1, '#16223f');
    disc(c, b.x, b.y, R + 16, g);
    c.lineWidth = .5; c.strokeStyle = '#0a1330';
    for (let i = 0; i < 36; i++) { const a = i * TAU / 36; c.beginPath(); c.moveTo(b.x + Math.cos(a) * (R + 7), b.y + Math.sin(a) * (R + 7)); c.lineTo(b.x + Math.cos(a) * (R + 16), b.y + Math.sin(a) * (R + 16)); c.stroke(); }
    ring(c, b.x, b.y, R + 11.5, .6, '#0a1330'); ring(c, b.x, b.y, R + 16, 1.1, trim); ring(c, b.x, b.y, R + 6.4, 1.6, tint);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + .13; ring(c, b.x, b.y, R + 13.6, 1.9, i % 3 ? '#ffe5ad' : tint, a, a + .13); }
    c.save(); c.beginPath(); c.arc(b.x, b.y, R + 5.5, 0, TAU); c.clip(); c.fillStyle = '#10192f'; c.fillRect(b.x - 60, b.y - 60, 120, 120);
    for (let i = 0; i < 48; i++) { const a = i * TAU / 48; c.beginPath(); c.moveTo(b.x, b.y); c.arc(b.x, b.y, 60, a, a + TAU / 96); c.closePath(); c.fillStyle = rgb([[.2, .66, .85], [.55, .38, .9], [.92, .62, .25]][index], .75); c.fill(); }
    disc(c, b.x, b.y, R - 2, hull); c.restore();
  });
}

export function paintField() {
  const [canvas, c] = sheet();
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(paintSpace(canvas.width, canvas.height), 0, 0); c.restore();
  const [mask, m] = sheet('#000');
  const cream = '#f3ead2', gold = '#f2b765', cyan = '#6fd4f2';

  // 上のアーチに沿う軌道線
  const orbit = offset => { c.beginPath(); c.moveTo(31 + offset, 300); c.lineTo(31 + offset, 166); c.bezierCurveTo(34 + offset, 78 + offset * .7, 120 + offset * .4, 29 + offset, 228, 29 + offset); c.bezierCurveTo(350 - offset * .4, 29 + offset, 428 - offset, 74 + offset * .8, 428 - offset, 176); c.lineTo(428 - offset, 250); };
  for (const [offset, width, style] of [[5, 2.6, '#060b1bd0'], [5, 1.3, gold], [10.5, .7, '#f3ead2b0'], [15, 2.8, '#060b1b90'], [15, .9, cyan]]) { orbit(offset); c.lineWidth = width; c.strokeStyle = style; c.stroke(); }
  for (let i = 0; i < 7; i++) { const a = Math.PI * (1.13 + i * .123), x = 230 + Math.cos(a) * 176, y = 178 + Math.sin(a) * 136; c.save(); c.translate(x, y); c.rotate(Math.atan2(Math.cos(a) * 136, -Math.sin(a) * 176) + Math.PI); c.fillStyle = '#060b1b'; path(c, [[-6.5, -4.6], [5.5, 0], [-6.5, 4.6], [-3, 0]]); c.fill(); c.fillStyle = i % 2 ? gold : cream; path(c, [[-5, -3.2], [4, 0], [-5, 3.2], [-2.2, 0]]); c.fill(); c.restore(); }

  station(c);
  curved(c, 'ORBITAL STATION', 219, 151, 51, -Math.PI / 2 - .02, 7.6, cream, false, .74);
  text(c, '軌道基地', 219, 88, 7, gold, { font: JP, spacing: 2.4, outline: '#060b1b' });

  // ミッションの弧と、その下の計器盤
  c.beginPath(); c.arc(234, 366, 116, .34, Math.PI - .34); c.lineWidth = 27; c.strokeStyle = '#060b1be8'; c.stroke();
  c.lineWidth = 24.4; c.strokeStyle = '#d9c391'; c.stroke(); c.lineWidth = 23; c.strokeStyle = '#121c3b'; c.stroke();
  for (let i = 0; i <= 60; i++) { const a = .36 + (Math.PI - .72) * i / 60, long = i % 15 === 0; c.beginPath(); c.moveTo(234 + Math.cos(a) * 105, 366 + Math.sin(a) * 105); c.lineTo(234 + Math.cos(a) * (long ? 110 : 107.4), 366 + Math.sin(a) * (long ? 110 : 107.4)); c.lineWidth = .7; c.strokeStyle = '#f3ead2b8'; c.stroke(); }
  curved(c, 'MISSION', 234, 366, 98.5, Math.PI / 2 + .36, 7.4, cream, true, .72); curved(c, 'ミッション', 234, 366, 98.5, Math.PI / 2 - .38, 7, gold, true, 1.02);

  // フリッパー手前の羽根形の紋章
  for (const s of [-1, 1]) {
    path(c, [[234 + s * 8, 508], [234 + s * 74, 494], [234 + s * 90, 520], [234 + s * 60, 556], [234 + s * 8, 572]]);
    const g = c.createLinearGradient(234, 500, 234 + s * 90, 560); g.addColorStop(0, '#15224a'); g.addColorStop(.6, '#2b2164'); g.addColorStop(1, '#0c132b');
    c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = '#060b1b'; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = gold; c.stroke();
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(234 + s * (12 + i * 3), 566 - i * 1.2); c.lineTo(234 + s * (88 - i * 7), 522 + i * 6); c.lineWidth = .6; c.strokeStyle = '#8fb9ff66'; c.stroke(); }
  }
  text(c, 'COMBO', 203, 511, 7.6, cream, { spacing: 1.8, angle: .02 }); text(c, 'コンボ倍率', 265, 511, 6.6, gold, { font: JP, spacing: .6 });

  // ターゲット（軌道アレイ）側の図柄
  for (const s of [-1, 1]) {
    const x = s < 0 ? 0 : 462;
    const flip = v => s < 0 ? v : x - v, inner = v => s < 0 ? v : 437 - v;
    path(c, [[flip(34), 262], [inner(76), 262], [inner(103), 286], [inner(92), 336], [inner(60), 362], [flip(34), 362]]);
    c.fillStyle = '#0b1330d8'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = '#060b1b'; c.stroke(); c.lineWidth = 1; c.strokeStyle = gold; c.stroke();
    for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(flip(35), 268 + i * 11); c.lineTo(flip(48), 268 + i * 11); c.lineWidth = i % 2 ? .5 : 1.1; c.strokeStyle = cyan; c.stroke(); }
    text(c, s < 0 ? 'ARRAY' : 'アレイ', flip(39.5), 314, 7.6, cream, { font: s < 0 ? DISPLAY : JP, angle: s < 0 ? -Math.PI / 2 : Math.PI / 2, spacing: 1.4, outline: '#0b1330' });
  }
  TARGETS.forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineCap = 'round'; c.lineWidth = 10; c.strokeStyle = '#02040a'; c.stroke(); });

  // 左右の下り通路
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = s < 0 ? 47 : 412, y = 424 + i * 19;
    path(c, [[x - 7, y], [x, y + 9], [x + 7, y], [x + 7, y + 4.4], [x, y + 13.4], [x - 7, y + 4.4]]); c.fillStyle = '#060b1b'; c.fill();
    path(c, [[x - 6, y + .9], [x, y + 8.8], [x + 6, y + .9], [x + 6, y + 3.6], [x, y + 11.6], [x - 6, y + 3.6]]); c.fillStyle = i % 2 ? cream : cyan; c.fill();
  }

  // 埋め込みランプ（消灯時の色つき樹脂）
  for (const lamp of LAMPS) {
    if (lamp.kind === 'wide') continue;
    lampPath(c, lamp, 3); c.fillStyle = '#04070f'; c.fill();
    lampPath(c, lamp, 1.7); c.fillStyle = '#ece3cc'; c.fill();
    lampPath(c, lamp, .5); c.fillStyle = '#04070f'; c.fill();
    c.save(); lampPath(c, lamp); c.clip();
    const g = c.createRadialGradient(lamp.x - lamp.r * .3, lamp.y - lamp.r * .35, 0, lamp.x, lamp.y, lamp.r * 1.25);
    g.addColorStop(0, rgb(lamp.color, .82)); g.addColorStop(.55, rgb(lamp.color, .52)); g.addColorStop(1, rgb(lamp.color, .3)); c.fillStyle = g; c.fillRect(lamp.x - 30, lamp.y - 30, 60, 60);
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24; path(c, [[lamp.x, lamp.y], [lamp.x + Math.cos(a) * 30, lamp.y + Math.sin(a) * 30], [lamp.x + Math.cos(a + TAU / 48) * 30, lamp.y + Math.sin(a + TAU / 48) * 30]]); c.fillStyle = i % 2 ? '#ffffff16' : '#00000024'; c.fill(); }
    for (let r = 3; r < lamp.r; r += 2.4) ring(c, lamp.x, lamp.y, r, .35, '#00000030');
    c.restore();
    lampPath(m, lamp); m.fillStyle = '#f00'; m.fill();
    if (lamp.text) {
      const size = lamp.r * (lamp.text.length > 2 ? .86 : lamp.text.length > 1 ? 1.02 : 1.4);
      text(c, lamp.text, lamp.x, lamp.y + size * .06, size, '#05070f', { weight: 800 }); text(m, lamp.text, lamp.x, lamp.y + size * .06, size, '#000', { weight: 800 });
    }
  }
  text(c, 'EXTRA', 210.5, 588.4, 5.4, cream, { spacing: .8, angle: -.12 }); text(c, 'もう1球', 269, 588.4, 5.6, gold, { font: JP, angle: .12 });
  text(c, 'BONUS', 220, 237, 5.8, cream, { spacing: 1.2, outline: '#0b1330' });

  // 発射レーン（磨いた金属の溝）
  c.fillStyle = '#7f8ba4'; c.fillRect(431, 128, 36, 580); m.fillStyle = '#0f0'; m.fillRect(431, 128, 36, 580);
  for (let i = 0; i < 260; i++) { const x = 431 + (i * 7.31 % 36); c.fillStyle = i % 2 ? '#ffffff12' : '#00000018'; c.fillRect(x, 128, .35, 580); }
  for (const { x, y, r } of CHEVRONS) {
    const shape = grow => [[x - r - grow, y + 7 + grow], [x, y - 5 - grow * 1.3], [x + r + grow, y + 7 + grow], [x + r + grow, y + 12 + grow], [x, y + .5 + grow * .8], [x - r - grow, y + 12 + grow]];
    path(c, shape(1.6)); c.fillStyle = '#070b16'; c.fill(); path(m, shape(1.6)); m.fillStyle = '#000'; m.fill();
    path(c, shape(0)); const g = c.createLinearGradient(x, y - 5, x, y + 12); g.addColorStop(0, '#5a97b4'); g.addColorStop(1, '#23495f'); c.fillStyle = g; c.fill(); path(m, shape(0)); m.fillStyle = '#f00'; m.fill();
  }
  return { canvas, mask };
}

/** 盤面より上にある部品（外枠・エプロン・樹脂板・バンパーの蓋）の印刷 */
export function paintTop() {
  const [canvas, c] = sheet('#0e1426');
  // 外枠: 艶消しの濃紺に基地の図面線
  const g = c.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, '#16213f'); g.addColorStop(.5, '#0f1730'); g.addColorStop(1, '#0b1022'); c.fillStyle = g; c.fillRect(-20, -20, 528, 744);
  c.lineWidth = .35; c.strokeStyle = '#7fa9e022'; for (let i = -20; i < 510; i += 8) { c.beginPath(); c.moveTo(i, -20); c.lineTo(i, 724); c.stroke(); } for (let i = -20; i < 724; i += 8) { c.beginPath(); c.moveTo(-20, i); c.lineTo(508, i); c.stroke(); }
  c.lineWidth = 1.1; c.strokeStyle = '#d9a95a'; for (const x of [2.5, 482]) { c.beginPath(); c.moveTo(x, -10); c.lineTo(x, 720); c.stroke(); }
  c.lineWidth = .5; c.strokeStyle = '#6fd4f2aa'; for (const x of [5, 479.6]) { c.beginPath(); c.moveTo(x, -10); c.lineTo(x, 720); c.stroke(); }
  for (const [x, y, r] of [[36, 38, 27], [449, 42, 27]]) { disc(c, x, y, r, '#0a1022'); ring(c, x, y, r, 1, '#d9a95a'); ring(c, x, y, r - 3.6, .5, '#6fd4f2'); for (let i = 0; i < 40; i++) ring(c, x, y, r - 1.8, 1.7, '#e6edf9aa', i * TAU / 40, i * TAU / 40 + .035); }
  text(c, 'DOCK 01', 74, 10, 6, '#cfdcf3', { spacing: 1.4 }); text(c, 'DOCK 02', 400, 10, 6, '#cfdcf3', { spacing: 1.4 });
  for (const [word, x, y, a] of [['ORBITAL', 11.5, 410, -1], ['ARCADE', 11.5, 282, -1], ['ORBITAL', 474.5, 288, 1], ['ARCADE', 474.5, 424, 1]]) text(c, word, x, y, 6, '#9fb6dc', { spacing: 1.6, angle: a * Math.PI / 2 }); // 電球とねじの間に収める

  // スリングの樹脂板
  SLINGS.forEach((sling, index) => {
    const plate = slingPlate(index), cx = plate.reduce((s, p) => s + p[0], 0) / 3, cy = plate.reduce((s, p) => s + p[1], 0) / 3, s = index ? -1 : 1;
    c.save(); path(c, plate.map(([x, y]) => [cx + (x - cx) * 1.6, cy + (y - cy) * 1.6])); c.clip();
    const base = c.createLinearGradient(cx - 35 * s, cy - 30, cx + 35 * s, cy + 35); base.addColorStop(0, '#8f6bff'); base.addColorStop(.5, '#4a2bb0'); base.addColorStop(1, '#2394c4'); c.fillStyle = base; c.fillRect(cx - 90, cy - 90, 180, 180);
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + .2; path(c, [[cx, cy], [cx + Math.cos(a) * 120, cy + Math.sin(a) * 120], [cx + Math.cos(a + TAU / 32) * 120, cy + Math.sin(a + TAU / 32) * 120]]); c.fillStyle = '#ffffff1c'; c.fill(); }
    starPath(c, cx, cy + 1, 13, 5.2, 4); c.fillStyle = '#080d1d'; c.fill(); starPath(c, cx, cy + 1, 10.4, 3.7, 4); c.fillStyle = '#ffe0a0'; c.fill();
    c.restore();
    path(c, plate); c.lineWidth = 4.6; c.strokeStyle = '#f3d08d'; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#120b33'; c.stroke();
  });

  // バンパーの蓋
  BUMPERS.forEach((b, index) => {
    const [hi, mid, lo] = [['#d9f7ff', '#31a9d6', '#0c4f78'], ['#efe2ff', '#8a5be6', '#3b1f86'], ['#fff0cf', '#f0a33c', '#8f4a0c']][index], R = b.radius + 2;
    const g = c.createRadialGradient(b.x, b.y, 2, b.x, b.y, R); g.addColorStop(0, hi); g.addColorStop(.5, mid); g.addColorStop(1, lo); disc(c, b.x, b.y, R, g);
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24; c.beginPath(); c.moveTo(b.x + Math.cos(a) * 12, b.y + Math.sin(a) * 12); c.arc(b.x, b.y, R, a, a + TAU / 48); c.closePath(); c.fillStyle = '#ffffff30'; c.fill(); }
    ring(c, b.x, b.y, R - 1, 2.4, '#0a1024'); ring(c, b.x, b.y, R - 3.4, .8, '#fff4d8');
    starPath(c, b.x, b.y, R - 5.4, R - 12.5, 8, index * .2); c.fillStyle = '#0a1024'; c.fill(); starPath(c, b.x, b.y, R - 7.4, R - 13.6, 8, index * .2); c.fillStyle = mid; c.fill();
    disc(c, b.x, b.y, R - 14.6, '#0a1024'); ring(c, b.x, b.y, R - 15.4, .7, '#fff4d8');
    text(c, '150', b.x, b.y + .5, 10, '#fff8e6', { weight: 800, spacing: .2 });
  });

  // エプロン
  c.save(); path(c, APRON); c.clip();
  const metal = c.createLinearGradient(0, 520, 0, 715); metal.addColorStop(0, '#25345f'); metal.addColorStop(.6, '#141d3c'); metal.addColorStop(1, '#0d142b'); c.fillStyle = metal; c.fillRect(0, 500, 480, 230);
  for (let i = 0; i < 34; i++) { c.beginPath(); c.moveTo(234 - 6 * i - 50, 720); c.lineTo(234 - 13 * i - 90, 560); c.moveTo(234 + 6 * i + 50, 720); c.lineTo(234 + 13 * i + 90, 560); c.lineWidth = .4; c.strokeStyle = '#8fb9ff20'; c.stroke(); }
  c.restore();
  path(c, APRON); c.lineWidth = 7; c.strokeStyle = '#e0b15f'; c.stroke(); c.lineWidth = 4.8; c.strokeStyle = '#0c142d'; c.stroke();
  const card = (x, y, w, h, angle, draw) => { c.save(); c.translate(x, y); c.rotate(angle); c.fillStyle = '#00000060'; c.fillRect(-w / 2 + 1.4, -h / 2 + 1.8, w, h); c.fillStyle = '#d3c8ad'; c.fillRect(-w / 2, -h / 2, w, h); c.strokeStyle = '#27375f'; c.lineWidth = .7; c.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4); draw(); c.restore(); };
  const ink = '#16213f', line = (value, x, y, size, options = {}) => text(c, value, x, y, size, options.color ?? ink, { font: options.jp ? JP : DISPLAY, align: options.align ?? 'left', weight: options.weight ?? 700 });
  card(74, 645, 78, 58, 0, () => {
    line('5 MISSIONS', 0, -20.5, 7.2, { align: 'center', color: '#a43a2c' });
    ['1 バンパー10回', '2 アレイ全点灯', '3 5連続ヒット', '4 マルチボール', '5 軌道防衛 24秒'].forEach((value, i) => line(value, -34, -11.6 + i * 8, 6.3, { jp: true }));
  });
  card(392, 645, 70, 58, 0, () => {
    line('COMBO', 0, -20.5, 7.2, { align: 'center', color: '#a43a2c' });
    [['3 HITS', '×2'], ['5 HITS', '×3'], ['7 HITS', '×5'], ['10 HITS', '×10']].forEach(([a, b], i) => { line(a, -29, -10.6 + i * 9.4, 7.2); line(b, 29, -10.6 + i * 9.4, 7.6, { align: 'right', color: '#a43a2c' }); });
  });
  text(c, 'NEON PINBALL', 234, 679, 17, '#f6ead0', { weight: 800, spacing: 1.6, outline: '#070c1c' });
  text(c, 'ORBITAL ARCADE ・ 軌道基地', 234, 694.5, 7, '#e0b15f', { font: JP, spacing: 1.2 });
  return canvas;
}

/** 奥の壁の電飾看板。幅496×高さ60 */
export function paintBack() {
  const canvas = document.createElement('canvas'); canvas.width = 496 * PX; canvas.height = 60 * PX;
  const c = canvas.getContext('2d'); c.scale(PX, PX);
  const g = c.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, '#0a1840'); g.addColorStop(.55, '#2a2168'); g.addColorStop(1, '#9a4a5e'); c.fillStyle = g; c.fillRect(0, 0, 496, 60);
  let seed = 7; const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  for (let i = 0; i < 240; i++) { c.globalAlpha = .3 + random() * .7; disc(c, random() * 496, random() * 42, .15 + random() ** 4 * .9, random() > .3 ? '#dcebff' : '#ffdca8'); } c.globalAlpha = 1;
  disc(c, 82, 74, 48, '#f1b07b'); disc(c, 86, 80, 50, '#2a1c50'); disc(c, 420, 14, 7, '#e9e2f5'); disc(c, 423, 12, 6.6, '#1b2358');
  c.fillStyle = '#0a0e22'; let x = 0; while (x < 496) { const w = 6 + random() * 16, h = 6 + random() * 11; c.fillRect(x, 48 - h, w, 60); c.fillStyle = '#ffd48c'; for (let i = 0; i < w - 3; i += 2.6) for (let j = 2; j < h - 1; j += 3) if (random() > .5) c.fillRect(x + 1.6 + i, 48 - h + j, 1, 1.2); c.fillStyle = '#0a0e22'; x += w + random() * 4; }
  text(c, 'ORBITAL STATION', 248, 22.5, 19.5, '#fff3d6', { weight: 800, spacing: 6, outline: '#0a1026' });
  return canvas;
}
