/* 源平争乱記 — 合戦の盤面（高精細）。規則の地形（b.terrain）から描き起こすので、絵と入れる・入れないが食い違わない
 *   素材は scripts/genpei-media/bake-field.py が立体から焼く: ground.webp（継ぎ目の無い地面 4x3）と props.webp（立ちもの）
 *   1. maps()  高さ・落ち影・水辺までの距離・道・地面の配合を、盤の半分の細かさで作る（CPU）
 *   2. shade() 地面の質感を混ぜ、光と水を描く（WebGL2 で一度だけ）
 *   3. props() 木・岩・塀・家を、奥から手前へ置く
 * WebGL2 か素材が無ければ paint() は null を返し、gfx.js の field()（素材の要らない描き方）が代わる */
(function (root) {
  'use strict';
  const F = { ready: false, failed: '', art: null, info: null, miss: new Set() }, ROOT = 'assets/genpei/field/', TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }, img = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(s)); i.src = s; });
  let loading = null, ground = null;
  F.load = () => loading || (loading = Promise.all([img(ROOT + 'ground.webp?v=1'), img(ROOT + 'props.webp?v=1'), fetch(ROOT + 'props.json?v=1').then((r) => r.json())]).then(([g, p, j]) => { ground = g; F.art = p; F.info = j; F.ready = true; return true; }).catch((e) => { F.failed = String(e.message || e); return false; }));

  /* 地面の番号（ground.webp の並び） */
  const [GRASS, DRY, SNOW, ROAD, FOREST, ROCK, MUD, SAND, BED, LEAF, SOIL, MOSS] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  /* 地形 → [高さ, 荒さ, 水の深さ(0=陸), {地面:重み}]  g は「その季節の草」 */
  const K = {
    plain: [0.10, 0.10, 0, { g: 1 }], road: [0.08, 0.06, 0, { g: 1 }], forest: [0.18, 0.14, 0, { f: 0.8, g: 0.2 }], hill: [0.62, 0.24, 0, { g: 0.8, m: 0.2 }], mountain: [1.15, 0.42, 0, { r: 0.6, m: 0.4 }], cliff: [1.05, 0.5, 0, { r: 0.85, m: 0.15 }], ravine: [-0.85, 0.5, 0, { r: 1 }],
    marsh: [0.0, 0.10, 0, { [MUD]: 0.8, g: 0.2 }], mudflat: [0.0, 0.05, 0, { [SAND]: 0.55, [MUD]: 0.45 }], rice_paddy: [0.06, 0.03, 0, { [SOIL]: 0.6, g: 0.4 }], earthwork: [0.22, 0.10, 0, { [SOIL]: 0.8, g: 0.2 }], gate: [0.12, 0.05, 0, { [ROAD]: 0.6, g: 0.4 }], saku: [0.14, 0.08, 0, { g: 0.7, [SOIL]: 0.3 }], sakamogi: [0.14, 0.08, 0, { g: 0.6, [SOIL]: 0.4 }], palisade: [0.20, 0.08, 0, { [SOIL]: 0.6, g: 0.4 }], earthen_wall: [0.16, 0.05, 0, { [ROAD]: 0.5, g: 0.5 }], building: [0.14, 0.04, 0, { [ROAD]: 0.7, g: 0.3 }],
    river: [-0.10, 0.04, 0.34, { [BED]: 1 }], ford: [-0.05, 0.04, 0.16, { [BED]: 1 }], bridge: [-0.20, 0.03, 0.62, { [BED]: 1 }], deep_river: [-0.30, 0.03, 0.86, { [BED]: 1 }], wet_moat: [-0.40, 0.03, 0.92, { [BED]: 0.4, [MUD]: 0.6 }], garden_pond: [-0.30, 0.03, 0.66, { [BED]: 1 }], irrigation_channel: [-0.14, 0.03, 0.42, { [BED]: 1 }],
    sea: [-0.3, 0.03, 1.1, { [SAND]: 1 }], deep_sea: [-0.5, 0.03, 1.6, { [SAND]: 1 }], fast_current: [-0.4, 0.03, 1.25, { [SAND]: 1 }], rocky_islet: [0.75, 0.5, 0, { r: 0.8, m: 0.2 }], shore: [-0.06, 0.03, 0.22, { [SAND]: 1 }],
  };
  F.KIND = K;
  const season = (m) => (m === 12 || m <= 2 ? 's' : m === 10 || m === 11 ? 'a' : m === 3 || m === 4 ? 'c' : 'g');
  const mixFor = (t, se) => { const out = new Float32Array(12), add = (i, v) => { out[i] += v; }, grass = (v) => (se === 's' ? (add(SNOW, v * 0.86), add(DRY, v * 0.14)) : se === 'a' ? (add(DRY, v * 0.52), add(GRASS, v * 0.48)) : se === 'c' ? (add(GRASS, v * 0.86), add(DRY, v * 0.14)) : add(GRASS, v)); for (const [k, v] of Object.entries(t[3])) { if (k === 'g') grass(v); else if (k === 'f') se === 's' ? (add(SNOW, v * 0.6), add(FOREST, v * 0.4)) : se === 'a' ? (add(LEAF, v * 0.75), add(FOREST, v * 0.25)) : (add(FOREST, v * 0.7), add(MOSS, v * 0.3)); else if (k === 'r') se === 's' ? (add(ROCK, v * 0.6), add(SNOW, v * 0.4)) : add(ROCK, v); else if (k === 'm') se === 's' ? add(SNOW, v) : add(MOSS, v); else add(+k, v); } return out; };
  const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const noise = (seed) => { const R = rnd(seed), t = new Float32Array(65536); for (let i = 0; i < 65536; i++) t[i] = R(); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = (yi & 255) << 8, b = ((yi + 1) & 255) << 8, p = xi & 255, q = (xi + 1) & 255; return lerp(lerp(t[a | p], t[a | q], fx), lerp(t[b | p], t[b | q], fx), fy); }; };
  const ROADLIKE = new Set(['road', 'bridge', 'gate', 'ford']), WALL = { palisade: 'pal', saku: 'saku', earthen_wall: 'tsuiji' };

  /* ---------- 1. 盤の下地 ---------- */
  const grid = (b, hs, ox, oy) => { const rows = b.terrain.length, cols = b.terrain[0].length, dx = hs * Math.sqrt(3); return { rows, cols, dx, cx: (c, r) => ox + dx * (c + 0.5 * (r & 1)), cy: (r) => oy + hs * 1.5 * r, at: (c, r) => b.terrain[clamp(r, 0, rows - 1)][clamp(c, 0, cols - 1)] }; };
  const near = (c, r) => { const o = r & 1; return [[c + o, r - 1], [c - 1 + o, r - 1], [c - 1, r], [c - 1 + o, r + 1], [c + o, r + 1], [c + 1, r]]; };   // props の向き 0..5 と同じ並び
  /* 同じ仲間の、隣り合うマスを線で結ぶ。水はどの隣とも、道は左右と斜め一方だけ（網の目にしない） */
  const lines = (g, test, web) => { const m = new Map(), key = (c, r) => (r + 2) * 64 + c + 2; for (let r = -1; r <= g.rows; r++) for (let c = -1; c <= g.cols; c++) { if (!test(g.at(c, r), c, r)) continue; const X = g.cx(c, r), Y = g.cy(r), n = near(c, r), L = [[X, Y, X, Y]], side = test(g.at(c - 1, r), c - 1, r) || test(g.at(c + 1, r), c + 1, r); n.forEach(([a, d], i) => { if (a < -1 || d < -1 || a > g.cols || d > g.rows || !test(g.at(a, d), a, d)) return; if (!web && side && i !== 2 && i !== 5) return; L.push([X, Y, g.cx(a, d), g.cy(d)]); }); m.set(key(c, r), L); } return (c, r) => m.get(key(c, r)); };
  const segd = (px, py, s) => { const vx = s[2] - s[0], vy = s[3] - s[1], l = vx * vx + vy * vy, t = l ? clamp(((px - s[0]) * vx + (py - s[1]) * vy) / l, 0, 1) : 0; return Math.hypot(px - s[0] - vx * t, py - s[1] - vy * t); };
  F.maps = (b, hs, ox, oy, w, h, se, seed) => {
    const g = grid(b, hs, ox, oy), N = noise(seed ^ 77), mw = Math.round(w / 2), mh = Math.round(h / 2), n = mw * mh, A = new Float32Array(n * 4), T = [0, 1, 2].map(() => new Uint8Array(n * 4)), B = new Uint8Array(n * 4), mixes = {}, wet = lines(g, (t) => K[t] && K[t][2] > 0, true), way = lines(g, (t) => ROADLIKE.has(t), false), acc = new Float32Array(12);
    for (const t in K) mixes[t] = mixFor(K[t], se);
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
      const x = (i + 0.5) * 2, y = (j + 0.5) * 2, n1 = N(x / 30, y / 30) - 0.5, n2 = N(x / 30 + 90, y / 30 + 13) - 0.5, n3 = N(x / 11 + 40, y / 11) - 0.5, n4 = N(x / 11, y / 11 + 70) - 0.5, wx = x + n1 * hs * 0.62 + n3 * hs * 0.16, wy = y + n2 * hs * 0.62 + n4 * hs * 0.16, sx = x + n1 * hs * 0.46 + n3 * hs * 0.2, sy = y + n2 * hs * 0.46 + n4 * hs * 0.2, rx = x + n1 * hs * 0.26, ry = y + n2 * hs * 0.5;
      const r0 = Math.round((wy - oy) / (hs * 1.5)); let s = 0, z = 0, ro = 0, dp = 0, ds = 0, wd = 99, rd = 99, fast = 0, pud = 0; acc.fill(0);
      for (let r = r0 - 1; r <= r0 + 1; r++) { const c0 = Math.round((wx - ox) / g.dx - 0.5 * (r & 1)); for (let c = c0 - 1; c <= c0 + 1; c++) {
        const t = g.at(c, r), k = K[t] || K.plain, ex = wx - g.cx(c, r), ey = wy - g.cy(r), e = Math.exp(-(ex * ex + ey * ey) / (hs * hs) * 4.4), W2 = wet(c, r), R2 = way(c, r); s += e; z += k[0] * e; ro += k[1] * e; if (k[2]) { dp += k[2] * e; ds += e; } if (t === 'fast_current') fast += e; if (t === 'marsh' || t === 'mudflat') pud += e;
        if (!k[2]) { const m = mixes[t] || mixes.plain; for (let q = 0; q < 12; q++) acc[q] += m[q] * e; }
        if (W2) for (const l of W2) wd = Math.min(wd, segd(sx, sy, l)); if (R2) for (const l of R2) rd = Math.min(rd, segd(rx, ry, l)); } }
      const o = (j * mw + i) * 4, f = N(x / 46, y / 46) * 0.5 + N(x / 18 + 7, y / 18) * 0.3 + N(x / 7, y / 7 + 9) * 0.2; s = s || 1; let tot = 0; for (let q = 0; q < 12; q++) tot += acc[q]; const water = wd / hs - 0.76, road = sm(0.46, 0.26, rd / hs);
      if (tot < 1e-3) { acc[b.mode === 'naval' ? SAND : BED] = 1; tot = 1; } const mr = K.road ? road * 0.92 : 0; for (let q = 0; q < 12; q++) acc[q] = acc[q] / tot * (1 - mr) + (q === ROAD ? mr : 0); { const e = sm(0.34, 0.02, water); for (let q = 0; q < 12; q++) acc[q] *= 1 - e * 0.75; acc[b.mode === 'naval' ? SAND : BED] += e * 0.75; }
      A[o] = z / s + (f - 0.5) * (ro / s) * 2.2 * (water < 0 ? 0.2 : 1) * (1 - road * 0.8); A[o + 1] = water; A[o + 2] = ds ? dp / ds : 0; A[o + 3] = 1;
      B[o + 1] = 255 * clamp(fast / s, 0, 1); B[o + 2] = 255 * clamp(pud / s, 0, 1); B[o + 3] = 255; for (let q = 0; q < 12; q++) T[q >> 2][o + (q & 3)] = 255 * clamp(acc[q], 0, 1);
    }
    /* 落ち影。光の来る左上へ、高さをたどる */
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) { const z0 = A[(j * mw + i) * 4]; let sh = 0; for (let k = 1; k < 15; k++) { const q = k * 1.35, a = Math.round(i - q), d = Math.round(j - q); if (a < 0 || d < 0) break; sh = Math.max(sh, (A[(d * mw + a) * 4] - z0 - q * 0.062) * 3.2); } B[(j * mw + i) * 4] = 255 * (1 - clamp(sh, 0, 0.62)); }
    return { mw, mh, A, B, T, g };
  };

  /* ---------- 2. 光と質感 ---------- */
  const VS = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const FS = `#version 300 es
precision highp float;precision highp sampler2DArray;in vec2 v;out vec4 o;uniform sampler2DArray G;uniform sampler2D A,B,T0,T1,T2;uniform vec2 S;uniform float hs,sea,snow,seed;
float h(vec2 p){p=fract(p*vec2(.1031,.1030)+seed);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.5+n(p*2.03+7.)*.27+n(p*4.1+3.)*.15+n(p*8.3)*.08;}
vec3 tx(float k,vec2 p){vec2 u=p/(hs*6.4);float m=smoothstep(.35,.65,n(p/61.));vec3 a=texture(G,vec3(u,k)).rgb,b=texture(G,vec3(vec2(-u.y,u.x)*.83+.37,k)).rgb;return mix(a,b,m);}
float wave(vec2 p){return fb(vec2(p.x*.055+fb(p*.03)*1.6,p.y*.15))*.6+fb(vec2(p.x*.16,p.y*.42)+9.)*.4;}
void main(){vec2 p=v*S,e=1./vec2(textureSize(A,0));vec4 a=texture(A,v),b=texture(B,v);float w[12];vec4 t0=texture(T0,v),t1=texture(T1,v),t2=texture(T2,v);
for(int i=0;i<4;i++){w[i]=t0[i];w[i+4]=t1[i];w[i+8]=t2[i];}
vec3 c=vec3(0);float s=0.;for(int i=0;i<12;i++){if(w[i]<.02)continue;vec3 q=tx(float(i),p);float l=dot(q,vec3(.3,.6,.1));float k=w[i]*exp((l-.4)*3.2*(1.-w[i]))*(.55+.9*n(p/13.+float(i)*17.)*(1.-w[i])+.45*w[i]);k=pow(k,1.6);if(i==0||i==11)q=mix(vec3(l),q,.86)*vec3(1.42,1.32,1.18);else if(i==4||i==9)q*=1.35;else if(i==1)q*=1.12;else if(i==5)q=mix(q,q*vec3(1.16,1.06,.90),1.)*1.12;c+=q*k;s+=k;}c/=max(s,1e-4);
float big=fb(p/150.);vec3 wm=mix(vec3(.80,.86,.84),vec3(1.20,1.12,.94),big);c*=mix(wm,vec3(.80,.84,.90)*(.9+.2*big),snow*w[2]);
float gx=texture(A,v+vec2(e.x*1.5,0)).r-texture(A,v-vec2(e.x*1.5,0)).r,gy=texture(A,v+vec2(0,e.y*1.5)).r-texture(A,v-vec2(0,e.y*1.5)).r;
float li=clamp(1.-(gx+gy)*2.6,.50,1.42);li*=b.r;c*=mix(vec3(.62,.70,.88),mix(vec3(1.05,1.01,.93),vec3(1.0,1.0,1.02),snow),clamp(li,0.,1.))*li;
float d=a.g+(fb(p/7.)-.5)*.10,dep=a.b;if(sea>.5){float t=0.;for(int i=0;i<16;i++){float r=hs*(.25+.65*float(i)/16.),g=float(i)*2.4;vec4 q=texture(A,(p+vec2(cos(g),sin(g))*r)/S);t+=q.g<0.?q.b:.2;}dep=mix(dep,t/16.,.88);}
float pd=b.b*smoothstep(.50,.60,fb(p/26.+31.))*(1.-smoothstep(0.,.1,-d));
c*=1.-.38*smoothstep(.20,.0,d)*step(-.02,d)*(1.-snow*.5);
float wet=max(smoothstep(.015,-.03,d),pd*.85);
if(wet>0.){float shore=smoothstep(0.,.62,-d);float D=mix(dep*mix(.30,1.,shore),.14,step(.01,pd)*step(-.02,d));
float w0=wave(p),wx=wave(p+vec2(2.,0))-w0,wy=wave(p+vec2(0,2.))-w0;vec3 bed=tx(sea>.5?7.:8.,p+vec2(wx,wy)*60.*(.3+D))*1.05;
vec3 deep=sea>.5?vec3(.040,.150,.215):mix(vec3(.120,.180,.150),vec3(.070,.125,.125),clamp(dep-.4,0.,1.));vec3 ab=sea>.5?vec3(3.2,1.6,1.15):vec3(2.3,1.55,1.75);vec3 tr=exp(-ab*D*1.5);vec3 u=bed*tr*vec3(.92,.99,.95)+deep*(1.-tr)*(1.05+.40*n(p/40.));
float lit=(-wx-wy*1.7)*(sea>.5?1.:.62);u+=vec3(.42,.56,.62)*clamp(lit*3.4,0.,.40)*(.35+D*.5);u-=vec3(.10,.09,.07)*clamp(-lit*3.4,0.,.6)*(.4+D*.4);float gl=smoothstep(.64,.80,fb(vec2(p.x*.11,p.y*.52)+wx*8.))*smoothstep(.02,.07,lit);u+=vec3(1.,.95,.82)*gl*.42;
float fo=smoothstep(.10,.0,abs(d+.035-.03*n(p/5.)))*smoothstep(.36,.62,fb(p/4.2+vec2(0,p.x*.02)));if(sea>.5)fo=max(fo,.8*smoothstep(.05,.0,abs(d+.22+.05*n(p/15.)))*smoothstep(.45,.62,fb(p/6.)));u=mix(u,vec3(.90,.95,.95),clamp(fo,0.,1.)*(pd>.01?.0:.62));
float cu=b.g;if(cu>.02){float st=smoothstep(.50,.74,fb(vec2(p.x*.035+fb(p*.02)*2.,p.y*.21)));u=mix(u,vec3(.86,.95,.96),clamp(st*cu*1.05+cu*.10,0.,.9));}
if(sea>.5){float cr=smoothstep(.66,.76,fb(vec2(p.x*.045,p.y*.20)+fb(p*.02)*1.4));u=mix(u,vec3(.72,.86,.90),cr*.34*clamp(dep-.5,0.,1.));}
c=mix(c,u*mix(.80,1.,b.r),wet);}
c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.93);vec2 q=(v-vec2(.47,.44))*vec2(1.,.86);c*=mix(vec3(1.06,1.03,.97),vec3(.62,.64,.74),smoothstep(.22,.74,length(q)));o=vec4(c,1.);}`;
  let gl = null, prog = null, arr = null, dead = false;
  const boot = () => {
    if (gl && !gl.isContextLost()) return true; if (dead) return false; const c = cv(4, 4); gl = c.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true }); if (!gl) { dead = true; F.failed = 'WebGL2 が無い'; return false; }
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    arr = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr); const z = ground.width / 4, one = cv(z, z), x = one.getContext('2d'); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(z)) + 1, gl.RGBA8, z, z, 12);
    for (let i = 0; i < 12; i++) { x.drawImage(ground, i % 4 * z, (i >> 2) * z, z, z, 0, 0, z, z); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, z, z, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return true;
  };
  F.shade = (m, w, h, q, o) => {
    if (!boot()) return null; const c = gl.canvas; c.width = Math.round(w * q); c.height = Math.round(h * q); gl.viewport(0, 0, c.width, c.height); gl.useProgram(prog); const U = (n) => gl.getUniformLocation(prog, n), kill = [];
    const tex = (i, n, data, fl) => { const t = gl.createTexture(); kill.push(t); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, fl ? gl.RGBA16F : gl.RGBA8, m.mw, m.mh, 0, gl.RGBA, fl ? gl.FLOAT : gl.UNSIGNED_BYTE, data); for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.LINEAR); for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); gl.uniform1i(U(n), i); };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr); gl.uniform1i(U('G'), 0); tex(1, 'A', m.A, true); tex(2, 'B', m.B); m.T.forEach((t, i) => tex(3 + i, 'T' + i, t)); gl.uniform2f(U('S'), w, h); gl.uniform1f(U('hs'), o.hs); gl.uniform1f(U('sea'), o.sea ? 1 : 0); gl.uniform1f(U('snow'), o.snow ? 1 : 0); gl.uniform1f(U('seed'), (o.seed % 97) / 97);
    gl.drawArrays(gl.TRIANGLES, 0, 3); kill.forEach((t) => gl.deleteTexture(t)); if (gl.getError() || gl.isContextLost()) return null; const out = cv(c.width, c.height); out.getContext('2d').drawImage(c, 0, 0); c.width = c.height = 4; return out;
  };

  /* ---------- 3. 立ちもの ---------- */
  F.props = (b, g, hs, se, seed, w, h, month) => {
    const R = rnd(seed ^ 991), L = [], s = se === 's' ? 's' : '', pick = (n) => Math.floor(R() * n), put = (n, x, y, k, z) => { if (F.info.s[n]) L.push([n, x, y, k || 1, z || 0]); else F.miss.add(n); }, siege = /siege|castle|ichinotani|yashima|seki/.test(b.artId || ''), rich = /temple|gosho|kokufu|byodoin/.test(b.artId || '');
    const tree = (x, y, k) => { const r = R(); if (r < 0.52) put(`cedar${s}${pick(3)}`, x, y, k); else if (r < 0.60) put(`matsu${s}${pick(2)}`, x, y, k * 0.9); else put(`leaf${se === 'c' && R() < 0.55 ? 'g' : se}${pick(3)}`, x, y, k * 0.95); }, bush = (x, y, k) => put(`bush${se === 'c' ? 'g' : se}${pick(2)}`, x, y, k), reed = (x, y, k) => put(`reed${se === 'c' ? 'g' : se}${pick(2)}`, x, y, k), stone = (x, y, k) => put(`stone${s}${pick(3)}`, x, y, k);
    /* マスの中に、間をあけて n 個 */
    const scat = (X, Y, n, sp, gap, f) => { const P = []; for (let t = 0; t < n * 14 && P.length < n; t++) { const a = R() * TAU, q = Math.sqrt(R()) * hs * sp, x = X + Math.cos(a) * q * 0.95, y = Y + Math.sin(a) * q * 0.88; if (P.some((o) => Math.hypot(o[0] - x, (o[1] - y) * 1.25) < gap * hs)) continue; P.push([x, y]); f(x, y); } };
    const wallAt = (c, r) => r >= 0 && r < g.rows && c >= 0 && c < g.cols && (WALL[b.terrain[r][c]] || b.terrain[r][c] === 'gate');
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      const t = b.terrain[r][c], X = g.cx(c, r), Y = g.cy(r);
      if (t === 'forest') scat(X, Y + 3, 10, 0.86, 0.36, (x, y) => tree(x, y, 0.82 + R() * 0.3));
      else if (t === 'plain') { const q = R(); if (q < 0.10) scat(X, Y, 1, 0.7, 0.4, (x, y) => tree(x, y, 0.8)); else if (q < 0.34) scat(X, Y, 1 + pick(2), 0.75, 0.5, (x, y) => bush(x, y, 0.7 + R() * 0.3)); else if (q < 0.46) scat(X, Y, 1, 0.75, 0.4, (x, y) => stone(x, y, 0.55 + R() * 0.3)); else if (q < 0.54 && se !== 's') scat(X, Y, 2, 0.7, 0.3, (x, y) => reed(x, y, 0.5)); }
      else if (t === 'hill') { scat(X, Y - 2, 3, 0.70, 0.5, (x, y) => (R() < 0.62 ? tree(x, y, 0.78) : bush(x, y, 0.9))); scat(X, Y, 2, 0.7, 0.4, (x, y) => stone(x, y, 0.8)); }
      else if (t === 'mountain') { put(`peak${s}${pick(2)}`, X, Y + hs * 0.16, 0.86); scat(X, Y + 6, 4, 0.92, 0.5, (x, y) => tree(x, y, 0.72)); }
      else if (t === 'cliff') { put(`crag${s}${pick(3)}`, X - hs * 0.26, Y + hs * 0.02, 0.92); put(`crag${s}${pick(3)}`, X + hs * 0.36, Y + hs * 0.26, 0.76); if (R() < 0.7) tree(X + hs * 0.1, Y - hs * 0.42, 0.7); }
      else if (t === 'ravine') { for (const [x, y, k] of [[-0.72, -0.1, 0.55], [0.72, 0.14, 0.52], [-0.4, 0.62, 0.5], [0.42, -0.6, 0.46]]) put(`crag${s}${pick(3)}`, X + x * hs, Y + y * hs, k); }
      else if (t === 'rocky_islet') { put(`crag${s}${pick(3)}`, X, Y + 3, 0.95); put(`stone${s}2`, X - hs * 0.55, Y + hs * 0.3, 1); put(`stone${s}1`, X + hs * 0.6, Y + hs * 0.25, 1); put(`matsu${s}${pick(2)}`, X + hs * 0.08, Y - hs * 0.26, 0.8); }
      else if (t === 'marsh') scat(X, Y, 8, 0.86, 0.32, (x, y) => reed(x, y, 0.62 + R() * 0.3));
      else if (t === 'mudflat') scat(X, Y, 3, 0.8, 0.5, (x, y) => (R() < 0.5 ? reed(x, y, 0.5) : stone(x, y, 0.5)));
      else if (t === 'rice_paddy') put(`paddy${se === 's' ? 's' : month >= 8 ? 'r' : 'g'}${pick(2)}`, X, Y, 1, -200);
      else if (t === 'bridge') put(`bridge${s}`, X, Y, 1.02, -14);
      else if (t === 'gate') put(`gate${s}`, X, Y, 0.94);
      else if (t === 'sakamogi') put(`abatis${s}`, X, Y, 1);
      else if (t === 'earthwork') put(`berm${s}${pick(2)}`, X, Y, 1.0, -30);
      else if (t === 'building') { if (rich) { put(`hall${s}`, X, Y + 2, 0.96); if (R() < 0.6) tree(X + hs * 0.72, Y + hs * 0.30, 0.6); } else if (siege && R() < 0.4) put(`tower${s}`, X, Y + 4, 0.9); else { put(`hut${s}${pick(2)}`, X - hs * 0.14, Y - 3, 0.9); put(`hut${s}1`, X + hs * 0.52, Y + hs * 0.44, 0.56); } }
      else if (t === 'garden_pond') scat(X, Y, 5, 1.0, 0.5, (x, y) => { if (Math.hypot(x - X, y - Y) > hs * 0.7) stone(x, y, 0.6); });
      else if (t === 'river' || t === 'ford' || t === 'shore') scat(X, Y, t === 'ford' ? 3 : 1, 0.8, 0.4, (x, y) => stone(x, y, 0.36 + R() * 0.2));
      const k = WALL[t]; if (k) { const n = near(c, r); let any = false; n.forEach(([a, d], i) => { if (wallAt(a, d)) { put(`${k}${s}${i}`, X, Y, 1, i < 2 ? -10 : i > 2 && i < 5 ? 10 : 0); any = true; } }); const o = r & 1; if (r === 0 && any) put(`${k}${s}${o ? 1 : 0}`, X, Y, 1, -10); if (r === g.rows - 1 && any) put(`${k}${s}${o ? 3 : 4}`, X, Y, 1, 10); if (!any) { put(`${k}${s}2`, X, Y, 1); put(`${k}${s}5`, X, Y, 1); } }
    }
    /* 盤の外周の、マスの無い余白にも木を立てる */
    if (b.mode !== 'naval') for (let i = 0; i < 46; i++) { const e = i % 4, x = e === 0 ? R() * 14 : e === 1 ? w - R() * 14 : R() * w, y = e === 2 ? 10 + R() * 10 : e === 3 ? h - R() * 12 : R() * h, c = Math.round((x - g.cx(0, 0)) / g.dx), r = Math.round((y - g.cy(0)) / (hs * 1.5)), t = g.at(c, r); if (t === 'plain' || t === 'forest' || t === 'hill') (R() < 0.6 ? tree : bush)(x, y, 0.8); }
    return L.sort((a, c) => a[2] + a[4] - c[2] - c[4]);
  };

  /* ---------- 動く水面。波頭の模様を2枚、別の向きへ流して重なった所だけ光らせ、水の形で切り抜く ---------- */
  let glint = null, sheet = null;
  const wetMask = (m) => { const c = cv(m.mw, m.mh), x = c.getContext('2d'), d = x.createImageData(m.mw, m.mh); let n = 0, x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (let i = 0; i < m.mw * m.mh; i++) { const a = sm(-0.04, -0.20, m.A[i * 4 + 1]); if (a > 0) { n++; const X = i % m.mw, Y = Math.floor(i / m.mw); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } d.data[i * 4 + 3] = 255 * a * (0.75 + 0.25 * m.B[i * 4 + 1] / 255); } x.putImageData(d, 0, 0); c.box = [x0 * 2, y0 * 2, (x1 - x0 + 1) * 2, (y1 - y0 + 1) * 2]; return n > 40 ? c : null; };
  const glints = () => { const c = cv(256, 256), x = c.getContext('2d'), R = rnd(5); x.strokeStyle = '#fffaf0'; x.lineCap = 'round'; for (let i = 0; i < 210; i++) { const X = R() * 256, Y = R() * 256, l = 5 + R() * 15, b = R() * 3 - 1.5; x.globalAlpha = 0.25 + R() * 0.75; x.lineWidth = 0.8 + R() * 1.5; for (const a of [-256, 0, 256]) for (const e of [-256, 0, 256]) { if (X + a < -30 || X + a > 286 || Y + e < -8 || Y + e > 264) continue; x.beginPath(); x.moveTo(X + a - l, Y + e); x.quadraticCurveTo(X + a, Y + e - 2.5 + b, X + a + l, Y + e + b); x.stroke(); } } return c; };
  F.water = (ctx, bx, by, w, h, t, dir) => {
    if (!F.wet) return false; const [x0, y0, bw, bh] = F.wet.box, step = Math.floor(t * 15); glint = glint || glints();   // 水のある範囲だけを、1秒に15回
    if (!sheet || sheet.of !== F.wet || sheet.step !== step) {
      if (!sheet || sheet.width !== bw || sheet.height !== bh) sheet = cv(bw, bh); sheet.of = F.wet; sheet.step = step; const x = sheet.getContext('2d'), lay = (op, dx, dy, k) => { x.globalCompositeOperation = op; const p = x.createPattern(glint, 'repeat'); p.setTransform(new DOMMatrix([k, 0, 0, k, dx - x0, dy - y0])); x.fillStyle = p; x.fillRect(0, 0, bw, bh); };
      lay('copy', t * 9 * dir, Math.sin(t * 0.5) * 5, 1); lay('source-over', -t * 5 * dir + 90, t * 3, 0.8); lay('destination-in', -t * 7 * dir, -t * 2.4, 1.9); x.globalCompositeOperation = 'destination-in'; x.drawImage(F.wet, -x0, -y0, w, h);
    }
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.62; ctx.drawImage(sheet, bx + x0, by + y0); ctx.restore(); return true;
  };

  /* 盤面を1枚に描く。描けないときは null */
  F.paint = (b, hs, ox, oy, w, h, month, seed, q) => {
    F.wet = null; if (!F.ready) return null; try {
      const se = season(month), m = F.maps(b, hs, ox, oy, w, h, se, seed), out = F.shade(m, w, h, q, { hs, sea: b.mode === 'naval', snow: se === 's', seed }); if (!out) return null; F.wet = wetMask(m); const x = out.getContext('2d'); x.setTransform(q, 0, 0, q, 0, 0); x.imageSmoothingQuality = 'high'; const S = F.info.s;
      F.last = F.props(b, m.g, hs, se, seed, w, h, month); for (const [n, px, py, k] of F.last) { const a = S[n], u = hs / F.info.px * k; x.drawImage(F.art, a[0], a[1], a[2], a[3], px - a[4] * u, py - a[5] * u, a[2] * u, a[3] * u); } return out;
    } catch (e) { F.failed = String(e.message || e); dead = true; return null; }
  };
  root.GENPEI_FIELD = F;
})(window);
