/* 戦国風雲記の音（Web Audio・全曲自作・外部素材なし）。
   BGM: 場面ごとの管弦楽曲。和音の進行の上に主旋律・対旋律・伴奏・太鼓を重ね、先読みで正確な時刻に並べる。
   SFX: 兵種と行動ごとに鳴らし分ける合戦の効果音。
   楽器はすべて合成: 弦楽合奏・ホルン・合唱は奏者ごとの揺れを重ねた音を音高別に1度だけ作って使い回す。
   琴・三味線・琵琶＝弦の物理モデル、尺八、法螺貝、大太鼓ほか。 */
(function(){
'use strict';
const KEY='sengokuBgm';
const read=()=>{ try{ const v=localStorage.getItem(KEY); return v==='0'?'off':v==='sfx'?'sfx':'all'; }catch(_){ return 'all'; } };
let mode=read();
// スマホでは音の計算が間に合わず途切れて「音割れ」に聞こえる。残響（全体の約7割の重さ）を短くし、出口に余裕を持たせる
const LITE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
if (LITE) window.GAMEKIT_AUDIO_OPTIONS={latencyHint:'playback'};
let ac=null, out=null, bus=null, sfxBus=null, wet=null, sfxWet=null, tap=null, noiseBuf=null;
const strings=new Map();
const mtof=m=>440*Math.pow(2,(m-69)/12);
const rnd=(a,b)=>a+Math.random()*(b-a);

/* ---- 土台 ---- */
function boot(){
  if (ac) return true;
  try{
    const c=(typeof game!=='undefined' && game && game.audio && game.audio._ac) ? game.audio._ac() : null;
    if (!c) return false;
    graph(c);
  }catch(_){ ac=null; return false; }
  return true;
}
function graph(c){ // 音の通り道を1式つくる
    ac=c;
    const comp=ac.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=4; comp.attack.value=.004; comp.release.value=.22;
    out=ac.createGain(); out.gain.value=.85; tap=ac.createAnalyser(); tap.fftSize=2048;
    if (LITE){ const lo=ac.createBiquadFilter(); lo.type='highpass'; lo.frequency.value=100; lo.Q.value=.7; out.connect(lo); lo.connect(comp); } else out.connect(comp); /* 小さなスピーカーをびりつかせる重低音は、スマホでは効果音からも切る */ const lim=ac.createDynamicsCompressor(); lim.threshold.value=-5; lim.knee.value=2; lim.ratio.value=20; lim.attack.value=.001; lim.release.value=.09; // 音割れ止め
    const fin=ac.createGain(); fin.gain.value=.80; comp.connect(lim); lim.connect(fin); fin.connect(tap); tap.connect(ac.destination);
    bus=ac.createGain(); bus.gain.value=mode==='all'?1:0; const music=ac.createGain(); music.gain.value=.80;
    // 小さなスピーカーでも聞こえるよう、出ない低音を切り、旋律の帯を少し持ち上げる
    const cut=ac.createBiquadFilter(), mid=ac.createBiquadFilter(), air=ac.createBiquadFilter(); cut.type='highpass'; cut.frequency.value=46; cut.Q.value=.6; mid.type='peaking'; mid.frequency.value=1500; mid.Q.value=.6; mid.gain.value=3.5; air.type='highshelf'; air.frequency.value=3800; air.gain.value=4;
    bus.connect(cut); cut.connect(mid); mid.connect(air); air.connect(music); music.connect(out);
    sfxBus=ac.createGain(); sfxBus.gain.value=mode==='off'?0:1; sfxBus.connect(out);
    // 山あいのような残響
    const room=secs=>{ const len=Math.floor(ac.sampleRate*secs), ir=ac.createBuffer(2,len,ac.sampleRate);
    for (let c=0;c<2;c++){ const d=ir.getChannelData(c); let lp=0; for (let i=0;i<len;i++){ const t=i/len; lp+=((Math.random()*2-1)-lp)*(.62-.50*Math.sqrt(t)); d[i]=lp*Math.pow(1-t,3.2)*(i<ac.sampleRate*.022?0:1); }
      for (const [ms,a] of [[17,.5],[29,.42],[41,.34],[59,.28],[83,.2]]) d[Math.floor(ac.sampleRate*(ms+c*3.7)/1000)]+=a*(c?-1:1); }
      return ir; };
    const ir=room(LITE?1.2:3.1);
    const conv=ac.createConvolver(); conv.buffer=ir;
    wet=ac.createGain(); wet.gain.value=.55; wet.connect(conv);
    const ret=ac.createGain(); ret.gain.value=.9; conv.connect(ret); ret.connect(bus); 
    const conv2=ac.createConvolver(); conv2.buffer=LITE?room(.6):ir; sfxWet=ac.createGain(); sfxWet.gain.value=.4; sfxWet.connect(conv2); conv2.connect(sfxBus);
    noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate); const n=noiseBuf.getChannelData(0); for (let i=0;i<n.length;i++) n[i]=Math.random()*2-1;
}
/* ---- 楽器 ---- */
function env(t,peak,a,d,dest){ const g=ac.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(.0004,t+a+d); g.connect(dest); return g; }
// 左右の置き場所は曲の出口ごとに21か所だけ作って使い回す（1音ごとに作ると重い）
const seats=new WeakMap();
function pan(dest,p){ if (!ac.createStereoPanner) return dest; const q=Math.round(Math.max(-1,Math.min(1,p||0))*10)/10, own=dest===bus; let m=own&&seats.get(dest); if (own&&!m) seats.set(dest,m=new Map()); if (m&&m.has(q)) return m.get(q); const n=ac.createStereoPanner(); n.pan.value=q; n.connect(dest); if (m) m.set(q,n); return n; }
function send(node,amount,isSfx){ const g=ac.createGain(); g.gain.value=amount; node.connect(g); g.connect(isSfx?sfxWet:wet); }
// 弦（はじいた弦の物理モデル）を音高ごとに1回だけ作って使い回す
function pluckBuffer(midi,kind){
  const k=kind+midi; if (strings.has(k)) return strings.get(k);
  const sr=ac.sampleRate, f=mtof(midi), N=Math.max(2,Math.round(sr/f-.5)), dur=kind==='koto'?3.4:kind==='biwa'?1.7:1.0;
  const b=ac.createBuffer(1,Math.floor(sr*dur),sr), d=b.getChannelData(0), ring=new Float32Array(N);
  const bright=kind==='koto'?.62:kind==='biwa'?.5:.92, damp=kind==='koto'?.9985:kind==='biwa'?.9955:.989;
  let lp=0; const pos=kind==='shami'?.12:.22, seed=[]; for (let i=0;i<N;i++){ lp+=((Math.random()*2-1)-lp)*bright; seed.push(lp); }
  for (let i=0;i<N;i++) ring[i]=seed[i]-seed[(i+Math.floor(N*pos))%N]*.8;
  let p=0, prev=0, pk=0;
  for (let i=0;i<d.length;i++){ const v=ring[p], q=ring[(p+1)%N]; d[i]=v; pk=Math.max(pk,Math.abs(v)); const s=kind==='shami'?.42:.5; ring[p]=(v*(1-s)+q*s)*damp; p=(p+1)%N; prev=v; }
  const fade=Math.floor(sr*.05); for (let i=0;i<d.length;i++){ d[i]/=pk||1; if (kind!=='koto'&&i<sr*.012) d[i]+=(Math.random()*2-1)*.5*(1-i/(sr*.012)); if (i>d.length-fade) d[i]*=(d.length-i)/fade; }
  strings.set(k,b); return b;
}
function pluck(kind,midi,t,vol,p,run){ // run=速い分散和音（短く切って重さを抑える）
  const b=pluckBuffer(midi,kind), f=mtof(midi), N=Math.max(2,Math.round(ac.sampleRate/f-.5)), tune=f*(N-(kind==='shami'?.42:.5))/ac.sampleRate, g=ac.createGain();
  g.gain.value=vol*.5; const pp=pan(bus,p); g.connect(pp); send(g,kind==='shami'?.2:.45);
  if (run) g.gain.setTargetAtTime(0,t+.7,.18);
  (kind==='koto'&&!run?[[1,0],[.5,.0018]]:[[1.15,0]]).forEach(([a,d])=>{ const s=ac.createBufferSource(), q=ac.createGain(); s.buffer=b; s.playbackRate.value=tune*(1+d); q.gain.value=a; s.connect(q); q.connect(g); s.start(t); if (run) s.stop(t+1.5); });
}
let shakuWave=null;
function shaku(midi,t,dur,vol,p,grace){ // 息の混じる尺八。出だしのしゃくり、伸ばしで深くなる揺り
  const f=mtof(midi), o=ac.createOscillator(), g=ac.createGain(), pp=pan(bus,p); if (!shakuWave||shakuWave.ac!==ac){ shakuWave=ac.createPeriodicWave(new Float32Array(9),new Float32Array([0,1,.26,.2,.05,.07,.02,.02,.01])); shakuWave.ac=ac; }
  o.setPeriodicWave(shakuWave); const from=grace?Math.pow(2,2/12):Math.pow(2,-.8/12);
  o.frequency.setValueAtTime(f*from,t); if (grace) o.frequency.setValueAtTime(f*from,t+.07); o.frequency.exponentialRampToValueAtTime(f,t+(grace?.13:Math.min(.16,dur*.3)));
  if (dur>1.6) { o.frequency.setValueAtTime(f,t+dur*.86); o.frequency.exponentialRampToValueAtTime(f*.975,t+dur); }
  const v=ac.createOscillator(), vf=ac.createGain(), va=ac.createGain(), am=ac.createGain(); v.frequency.setValueAtTime(rnd(3.9,4.4),t); v.frequency.linearRampToValueAtTime(rnd(5,5.7),t+dur);
  vf.gain.setValueAtTime(0,t+Math.min(.35,dur*.4)); vf.gain.linearRampToValueAtTime(f*(dur>.7?.009:.002),t+dur*.8); va.gain.setValueAtTime(0,t+Math.min(.35,dur*.4)); va.gain.linearRampToValueAtTime(dur>.7?.2:.03,t+dur*.8);
  v.connect(vf); vf.connect(o.frequency); v.connect(va); va.connect(am.gain);
  const a=Math.min(.1,dur*.3); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol*.8,t+a); g.gain.linearRampToValueAtTime(vol,t+dur*.55); g.gain.linearRampToValueAtTime(vol*.7,t+dur*.88); g.gain.linearRampToValueAtTime(.0001,t+dur+.12);
  o.connect(am); am.connect(g);
  const n=ac.createBufferSource(), b1=ac.createBiquadFilter(), ng=ac.createGain(); n.buffer=noiseBuf; n.loop=true; b1.type='bandpass'; b1.frequency.value=f*1.6; b1.Q.value=.9;
  ng.gain.setValueAtTime(.0001,t); ng.gain.linearRampToValueAtTime(.55,t+.025); ng.gain.exponentialRampToValueAtTime(.09,t+.18); ng.gain.linearRampToValueAtTime(.13,t+dur*.8); n.connect(b1); b1.connect(ng); ng.connect(g);
  g.connect(pp); send(g,.7); [o,v].forEach(x=>{ x.start(t); x.stop(t+dur+.15); }); n.start(t,Math.random()); n.stop(t+dur+.15);
}
/* ---- 合奏の音（音高ごとに1度だけ作る。輪にしても継ぎ目が出ないよう、全部の周期を輪の長さに合わせる） ---- */
const bank=new Map(), peakAt=(x,c,w)=>Math.exp(-Math.pow((x-c)/w,2));
const ENSEMBLE={ // roll=倍音の減り方, n=奏者, cents=音程のばらつき, vib=揺れの深さ, body=楽器の胴（または口）の響き
  vln:{sr:32000,n:9,cents:13,vib:.0042,air:.02,step:4,lo:55,hi:91,roll:n=>1/Math.pow(n,.95),body:x=>.35+.9*peakAt(x,480,200)+.8*peakAt(x,1050,420)+1.0*peakAt(x,2700,900)},
  vc:{sr:24000,n:7,cents:9,vib:.0034,air:.014,step:4,lo:27,hi:63,roll:n=>1/Math.pow(n,.98),body:x=>.4+1.0*peakAt(x,190,110)+.8*peakAt(x,430,190)+.6*peakAt(x,1500,700)},
  brass:{sr:24000,n:5,cents:7,vib:.0013,air:.008,step:4,lo:39,hi:75,roll:n=>Math.exp(-n*.13)*(n<3?.8:1),body:x=>.3+1.1*peakAt(x,520,380)+.55*peakAt(x,1300,650)},
  choir:{sr:24000,n:10,cents:17,vib:.0065,air:.05,step:4,lo:43,hi:79,roll:n=>1/Math.pow(n,1.05),body:(x,m)=>m<59?.1+1.5*peakAt(x,560,170)+.8*peakAt(x,980,210)+.35*peakAt(x,2500,380):.1+1.4*peakAt(x,760,210)+.95*peakAt(x,1230,240)+.4*peakAt(x,2850,420)}
};
function ensembleRoot(inst,m){ const e=ENSEMBLE[inst]; return Math.max(e.lo,Math.min(e.hi,e.lo+Math.round((m-e.lo)/e.step)*e.step)); }
const drain=g=>{ let r; do r=g.next(); while(!r.done); return r.value; }; // 途中で休まず最後まで作る
function ensembleBuffer(inst,root){ return bank.get(inst+root)||drain(ensembleGen(inst,root)); }
function* ensembleGen(inst,root){
  const key=inst+root; if (bank.has(key)) return bank.get(key);
  const e=ENSEMBLE[inst], f=mtof(root), T=root<48?3.6:2.4, len=Math.round(e.sr*T), S=2048, tab=new Float32Array(S+1), H=Math.min(48,Math.floor(e.sr*.44/f));
  for (let n=1;n<=H;n++){ const a=e.roll(n)*e.body(n*f,root), ph=Math.random()*6.283; for (let i=0;i<S;i++) tab[i]+=a*Math.sin(6.28318*n*i/S+ph); } tab[S]=tab[0];
  const b=ac.createBuffer(2,len,e.sr), L=b.getChannelData(0), R=b.getChannelData(1);
  for (let v=0;v<e.n;v++){
    const c=(v/(e.n-1)*2-1)*e.cents+(Math.random()-.5)*4, cyc=Math.round(f*Math.pow(2,c/1200)*T), vc=Math.round((4.9+Math.random()*1.5)*T), dc=1+(v%3), p1=Math.random()*6.283, p2=Math.random()*6.283, pn=.5+.42*Math.sin(v*2.4), gl=Math.cos(pn*1.571), gr=Math.sin(pn*1.571);
    const dv=e.vib*(.7+Math.random()*.6)*cyc/vc*S/6.283, dd=.0016*cyc/dc*S/6.283, st=cyc/len*S, ph0=Math.random()*S, wv=6.28318*vc/len, wd=6.28318*dc/len;
    for (let i=0;i<len;i++){ let x=ph0+st*i+dv*Math.sin(wv*i+p1)+dd*Math.sin(wd*i+p2); x-=Math.floor(x/S)*S; const k=x|0, s=(tab[k]+(tab[k+1]-tab[k])*(x-k))*(1+.16*Math.sin(wd*i+p1)); L[i]+=s*gl; R[i]+=s*gr; }
    yield;
  }
  let sq=0; for (let i=0;i<len;i++) sq+=L[i]*L[i]+R[i]*R[i]; const g=.2/Math.sqrt(sq/len/2);
  // 弓や息のかすれ（輪の頭と尻をなめらかにつなぐ）
  for (const D of [L,R]){ yield; let y=0, z=0; const air=new Float32Array(len), X=2000; for (let i=-X;i<len;i++){ const w=Math.random()*2-1; y+=(w-y)*.45; z+=(y-z)*.06; const q=y-z; if (i>=0) air[i]+=i>=len-X?q*(len-i)/X:q; else air[i+X]+=0; } for (let i=0;i<X;i++) air[i]*=1; for (let i=0;i<len;i++) D[i]=D[i]*g+air[i]*e.air*Math.min(1,i/X); }
  bank.set(key,b); return b;
}
/* 合奏の1音。d=強さ(0〜1)で明るさも変わる。o.a 立ち上がり・o.r 余韻・o.stac 短く刻む・o.trem 震わせる・o.pan */
function play(inst,m,t,dur,vol,d,o){
  o=o||{}; const root=ensembleRoot(inst,m), s=ac.createBufferSource(), g=ac.createGain(), lp=ac.createBiquadFilter(), f=mtof(m), b=ensembleBuffer(inst,root);
  s.buffer=b; s.loop=true; s.playbackRate.value=Math.pow(2,(m-root)/12)*(1+rnd(-.0012,.0012)); lp.type='lowpass'; lp.Q.value=.4;
  const top=inst==='brass'?f*(2.2+9*d*d)+300:inst==='choir'?1500+2600*d:inst==='vc'?700+2600*d:1700+5200*d;
  const a=o.stac?.012:o.a??(inst==='vln'?.11:inst==='brass'?.075:inst==='choir'?.32:.13), r=o.stac?.13:o.r??(inst==='choir'?.55:.3), end=o.stac?Math.min(dur,.17):dur;
  if (inst==='brass'){ lp.frequency.setValueAtTime(f*1.6,t); lp.frequency.linearRampToValueAtTime(top,t+a*2.2); lp.frequency.linearRampToValueAtTime(top*.72,t+Math.max(a*2.3,end)); } else lp.frequency.value=o.stac?top*1.25:top;
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+Math.min(a,end*.6));
  if (!o.stac && end>a*2){ g.gain.linearRampToValueAtTime(vol*(end>1.4?1.12:.92),t+end*.62); g.gain.linearRampToValueAtTime(vol*.84,t+end); } g.gain.setTargetAtTime(.0001,t+end,r/3.2);
  if (o.trem){ const w=ac.createOscillator(), wg=ac.createGain(), am=ac.createGain(); w.type='triangle'; w.frequency.value=rnd(11.5,13); wg.gain.value=.42; am.gain.value=.62; w.connect(wg); wg.connect(am.gain); s.connect(am); am.connect(lp); w.start(t); w.stop(t+end+r*1.6); } else s.connect(lp);
  lp.connect(g); g.connect(pan(bus,o.pan||0)); send(g,o.wet??(o.stac?.3:.5)); s.start(t,Math.random()*b.duration*.9); s.stop(t+end+r*1.8);
}
/* 打楽器（膜の振動の型を重ねて作る。同じ音が続かないよう3種ずつ） */
const DRUM={ // 音の高さ, 長さ, 皮の打音, 胴の響き
  O:{f:72,T:1.9,dec:[.62,.5,.38,.28,.2,.14],noise:.8,cut:.11,click:.45,drop:.30,wet:.5,A:[.62,.75,.62,.42,.34,.24]},
  N:{f:118,T:1.2,dec:[.5,.3,.22,.15,.1,.08],noise:.5,cut:.13,click:.4,drop:.24,wet:.3},
  S:{f:335,T:.4,dec:[.12,.1,.08,.06,.05,.04],noise:.7,cut:.6,click:.7,drop:.05,wet:.2},
  R:{f:900,T:.16,dec:[.035,.03,.025,.02,.02,.02],noise:.4,cut:.8,click:.9,drop:0,wet:.35}
};
function drumBuffer(k,v){ return bank.get('d'+k+v)||drain(drumGen(k,v)); }
function* drumGen(k,v){
  const key='d'+k+v; if (bank.has(key)) return bank.get(key); const c=DRUM[k], sr=ac.sampleRate, len=Math.floor(sr*c.T), b=ac.createBuffer(1,len,sr), d=b.getChannelData(0), R=[1,1.594,2.136,2.296,2.653,3.156], A=c.A||[1,.55,.42,.26,.22,.16], f=c.f*(1+(v-1)*.022); let y=0;
  for (const [i,r] of R.entries()){ yield; let ph=0; const w=Math.random()*.4, am=A[i]*(1+(Math.random()-.5)*.5); for (let n=0;n<len;n++){ const t=n/sr; ph+=6.28318*f*r*(1+c.drop*Math.exp(-t*26))/sr; d[n]+=am*Math.sin(ph+w)*Math.exp(-t/c.dec[i]*1.6); } } yield;
  for (let n=0;n<len;n++){ const t=n/sr; y+=((Math.random()*2-1)-y)*c.cut; d[n]+=y*c.noise*3*Math.exp(-t*(k==='S'?38:24))+(Math.random()*2-1)*c.click*.5*Math.exp(-t*420); }
  let m=0; for (const x of d) m=Math.max(m,Math.abs(x)); for (let n=0;n<len;n++) d[n]=Math.tanh(d[n]/m*1.5)/.905*Math.min(1,(len-n)/800); bank.set(key,b); return b;
}
let hitNo=0;
function hit(k,t,vol,p){ const s=ac.createBufferSource(), g=ac.createGain(), lp=ac.createBiquadFilter(); s.buffer=drumBuffer(k,hitNo++%3); s.playbackRate.value=rnd(.985,1.015); lp.type='lowpass'; lp.frequency.value=700+9000*Math.min(1,vol*1.4); g.gain.value=vol; s.connect(lp); lp.connect(g); g.connect(pan(bus,p||0)); send(g,DRUM[k].wet); s.start(t); }
function cymbal(t,vol,rev,dur){ // 大きな区切りの銅鑼と、その前のせり上がり
  const key='cy'; let b=bank.get(key); if (!b){ const sr=32000, len=sr*4; b=ac.createBuffer(2,len,sr); for (let c=0;c<2;c++){ const d=b.getChannelData(c), P=[]; for (let i=0;i<46;i++) P.push([180+Math.pow(Math.random(),1.5)*7200,Math.random()*6.28,.5+Math.random()*2.2]); let y=0; for (let n=0;n<len;n++){ const u=n/sr; let x=0; for (const q of P) x+=Math.sin(6.28318*q[0]*u+q[1])*Math.exp(-u*q[2]*(.6+q[0]/3600)); const w=Math.random()*2-1; y+=(w-y)*.3; d[n]=x*.03+(w-y)*.5*Math.exp(-u*3.2); } } bank.set(key,b); }
  const s=ac.createBufferSource(), g=ac.createGain(), lp=ac.createBiquadFilter(); s.buffer=b; lp.type='lowpass'; s.connect(lp); lp.connect(g); g.connect(bus); send(g,.5);
  if (rev){ s.loop=true; lp.frequency.setValueAtTime(600,t); lp.frequency.exponentialRampToValueAtTime(7000,t+dur); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(vol*3.2,t+dur); g.gain.linearRampToValueAtTime(.0001,t+dur+.12); s.start(t,.35); s.loopStart=.35; s.loopEnd=.95; s.stop(t+dur+.2); }
  else { lp.frequency.value=6500; g.gain.value=vol; s.start(t); }
}
function horn(midi,t,dur,vol,dest,isSfx){ // 法螺貝
  const f=mtof(midi), g=ac.createGain(), lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.Q.value=3; lp.frequency.setValueAtTime(f*1.6,t); lp.frequency.linearRampToValueAtTime(f*4.2,t+dur*.45); lp.frequency.linearRampToValueAtTime(f*2,t+dur);
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+Math.min(.22,dur*.3)); g.gain.setValueAtTime(vol,t+dur*.7); g.gain.linearRampToValueAtTime(.0001,t+dur);
  [0,7,-5].forEach((c,i)=>{ const o=ac.createOscillator(); o.type=i===2?'triangle':'sawtooth'; o.detune.value=c; o.frequency.setValueAtTime(f*.86,t); o.frequency.exponentialRampToValueAtTime(f,t+Math.min(.28,dur*.35)); const q=ac.createGain(); q.gain.value=.3; o.connect(q); q.connect(lp); o.start(t); o.stop(t+dur+.05); });
  lp.connect(g); g.connect(dest); send(g,.7,isSfx);
}
function drum(t,vol,size,dest,isSfx){ // size 0=締太鼓 1=中太鼓 2=大太鼓
  const S=[[310,190,.09,.55],[150,72,.26,.34],[96,38,.62,.22]][size], o=ac.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(S[0],t); o.frequency.exponentialRampToValueAtTime(S[1],t+S[2]*.45);
  const g=env(t,vol,.003,S[2]*1.5,dest); o.connect(g); o.start(t); o.stop(t+S[2]*2);
  const n=ac.createBufferSource(), f=ac.createBiquadFilter(); n.buffer=noiseBuf; f.type=size===0?'bandpass':'lowpass'; f.frequency.value=[2400,900,420][size]; const ng=env(t,vol*S[3]*1.5,.001,size===0?.07:.09,dest); n.connect(f); f.connect(ng); n.start(t,Math.random()*1.5); n.stop(t+.25);
  send(g,[.2,.3,.5][size],isSfx);
}
function tsuzumi(t,vol){ const o=ac.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(250,t); o.frequency.linearRampToValueAtTime(385,t+.09); o.frequency.exponentialRampToValueAtTime(330,t+.3); const g=env(t,vol,.004,.34,bus); o.connect(g); o.start(t); o.stop(t+.45); send(g,.5); }
function bell(midi,t,vol,dest,isSfx){ const f=mtof(midi); [[1,1,2.6],[2.76,.5,1.7],[5.4,.24,.8],[.5,.35,3]].forEach(([r,a,d])=>{ const o=ac.createOscillator(); o.frequency.value=f*r; const g=env(t,vol*a,.003,d,dest); o.connect(g); o.start(t); o.stop(t+d+.1); send(g,.4,isSfx); }); }
function wash(t,dur,vol,lo,hi,dest,isSfx){ const n=ac.createBufferSource(), f=ac.createBiquadFilter(), g=ac.createGain(); n.buffer=noiseBuf; n.loop=true; f.type='bandpass'; f.Q.value=.6; f.frequency.setValueAtTime(lo,t); f.frequency.linearRampToValueAtTime(hi,t+dur*.45); f.frequency.linearRampToValueAtTime(lo,t+dur); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+dur*.45); g.gain.linearRampToValueAtTime(.0001,t+dur); n.connect(f); f.connect(g); g.connect(dest); send(g,.25,isSfx); n.start(t,Math.random()); n.stop(t+dur+.05); }

/* ---- 曲 ----
   旋律: 「音名+オクターブ.長さ(8分音符いくつ)」を | で小節に区切る（s=半音上 f=半音下、- は休み）。
   和音: 小節ごと。1小節に2つは「F,E」、低音の指定は「F/A」。
   form: 使う主題、移調(tr)、強さ(d=[始め,終わり])、主旋律の楽器(lead)、伴奏(acc)、太鼓(dr)、頭の銅鑼(hit)、手前のせり上がり(up)
   伴奏: pad=弦の和音 bass=低弦 arp=琴の分散和音 arp2=琴の細かい分散和音 choir=合唱 horns=ホルンの和音 cnt=対旋律（チェロ）
         ost=低弦の刻み ost2=高弦の刻み gal=駆ける刻み trem=弦の震え sham=三味線 biwa=琵琶 low=重い足取り wave=波の分散和音 stab=金管の打ち込み */
const SONGS={
  // 表題: 寄せ太鼓とホルンの号令で幕が開く。弦の進軍、三味線と太鼓の掛け合い、最後は一音上がって総奏で押し切る
  title:{bpm:112,beats:8,th:{
    I:{ch:'Dm|Dm|Bb|C|Dm|Dm|Gm|A',mel:'d5.6 a4.1 d5.1|f5.6 e5.1 d5.1|f5.3 d5.1 bf4.4|c5.3 d5.1 e5.4|d5.6 a4.1 d5.1|a5.6 g5.1 f5.1|g5.3 a5.1 bf5.2 g5.2|a5.8'},
    A:{ch:'Dm|Dm|Bb|C|Gm|Dm|Bb|A',mel:'d5.3 e5.1 f5.2 a5.2|g5.1 f5.1 e5.2 d5.4|f5.3 g5.1 a5.2 bf5.2|g5.6 c5.2|bf5.3 a5.1 g5.2 bf5.2|a5.3 f5.1 d5.4|d5.2 f5.2 bf5.3 a5.1|a5.6 a4.1 a4.1'},
    A2:{ch:'Dm|Dm|Bb|C|F|C|Gm,A|Dm',mel:'d5.3 e5.1 f5.2 a5.2|g5.1 f5.1 e5.2 d5.4|f5.3 g5.1 a5.2 bf5.2|g5.6 c5.2|c6.3 bf5.1 a5.2 f5.2|g5.3 a5.1 g5.2 e5.2|g5.2 bf5.2 a5.2 cs6.2|d6.8'},
    B:{ch:'F|C|Dm|Bb|F|C|Gm|A',mel:'c6.3 a5.1 f5.2 c6.2|c6.1 bf5.1 a5.2 g5.4|f5.3 g5.1 a5.2 d6.2|d6.3 c6.1 bf5.4|a5.3 bf5.1 c6.2 f6.2|e6.3 d6.1 c6.4|bf5.2 d6.2 g5.2 bf5.2|a5.4 cs6.4'},
    P:{ch:'Dm|Dm|C|C|Bb|Bb|A|A',mel:'-.8|-.4 a4.1 d5.1 f5.1 d5.1|-.8|-.4 g4.1 c5.1 e5.1 c5.1|-.8|-.4 f4.1 bf4.1 d5.1 f5.1|e5.2 a5.2 cs6.2 a5.2|a5.8'},
    E:{ch:'Bb|C|Dm|Dm',mel:'d5.4 f5.4|e5.4 g5.4|a5.8|d5.8'}},
   form:[{k:'I',d:[.7,.85],lead:'horn',acc:'low bass stab',dr:'call',hit:1},{k:'A',d:[.72,.8],lead:'horn vc8',acc:'ost bass sham',dr:'march',hit:1},{k:'A2',d:[.8,.9],lead:'vln horn',acc:'ost bass pad sham',dr:'march'},{k:'B',d:[.8,.92],lead:'vln vln8 horn',acc:'pad bass gal cnt',dr:'ride',hit:1,up:1},
     {k:'P',d:[.55,.75],lead:'shamL',acc:'ost',dr:'solo'},{k:'B',tr:2,d:[.88,1],lead:'vln vln8 horn',acc:'pad bass gal choir',dr:'ride',hit:1,up:1},{k:'A2',tr:2,d:[.95,1],lead:'vln vln8 horn',acc:'ost bass choir stab',dr:'march',hit:1},{k:'E',tr:2,d:[.9,.8],lead:'horn',acc:'pad bass choir ost',dr:'end',hit:1}],
   dr:{call:{O:'X.......X.......|X.......X...X.X.|X.......X.......|X...X...X.x.X.X.',N:'....x.x.....x.x.|....x.x.....xxxx'},march:{O:'X.....x.X...x...|X.....x.X.x.X.x.',N:'....x..x....x.xx|....x..x....xxXX',S:'x.oox.oox.oox.oo'},
       ride:{O:'X..x..x.X..x..x.|X..x..x.X.x.X.x.',N:'....x.......x...|....x.....x.xxXx',S:'x.xxx.xxx.xxx.xx'},solo:{O:'X..x..X...x.X...|x.x.X...X.xxX.X.',N:'..xx.x..xx.x..xx|.x.x..xx.x..x.XX',R:'x...x...x...x...'},
       end:{O:'X.......X.......|X...x...X...x...|X...............|X...X...X.X.XXXX',N:'....x.x.....x.x.|....x.x.....xxxx|................|........xxxxxxxx'}}},

  // 全国地図: 国を治める日々。琴のふるさとの歌に、弦の大きな歌が答える
  map:{bpm:88,beats:8,th:{
    I:{ch:'G|C|G|Dsus',mel:'-.4 g5.2 a5.2|e5.8|-.4 b4.2 d5.2|a4.8'},
    A:{ch:'G|Em|C|D|G/B|C|Am|D',mel:'d5.2 g5.3 a5.1 b5.2|a5.1 g5.1 e5.6|g5.2 e5.1 d5.1 e5.2 g5.2|a5.6 b5.1 a5.1|b5.2 d6.3 b5.1 a5.2|g5.2 a5.1 g5.1 e5.4|c5.2 e5.2 g5.2 a5.1 g5.1|a5.8'},
    A2:{ch:'G|Em|C|D|G/B|C|Am,D|G',mel:'d5.2 g5.3 a5.1 b5.2|a5.1 g5.1 e5.6|g5.2 e5.1 d5.1 e5.2 g5.2|a5.6 b5.1 a5.1|b5.2 d6.3 b5.1 a5.2|g5.2 a5.1 g5.1 e5.4|c5.1 e5.1 g5.2 a5.2 fs5.2|g5.8'},
    B:{ch:'Em|Bm|C|G|Am|Em|C|D',mel:'b5.3 a5.1 g5.2 e5.2|fs5.4 d5.2 fs5.2|g5.3 a5.1 e5.2 g5.2|d5.6 b4.1 d5.1|e5.2 a5.3 b5.1 c6.2|b5.3 a5.1 g5.4|e5.2 g5.2 c6.2 b5.1 a5.1|a5.8'},
    C:{ch:'C|D|Bm|Em|C|D|G|G',mel:'e5.2 g5.2 c6.4|d6.3 c6.1 b5.2 a5.2|b5.3 a5.1 fs5.4|g5.6 e5.2|c6.3 b5.1 a5.2 g5.2|a5.2 b5.2 d6.4|b5.3 a5.1 g5.4|g5.8'},
    D:{ch:'Em|C|Am|D',mel:'-.2 e5.1 g5.1 b5.4|a5.2 g5.2 e5.4|-.2 c5.1 e5.1 a5.4|g5.2 fs5.2 d5.4'}},
   form:[{k:'I',d:[.25,.3],lead:'koto',acc:'pad bass'},{k:'A',d:[.32,.4],lead:'koto',acc:'pad bass arpl',dr:'tsu'},{k:'A2',d:[.4,.46],lead:'shaku',acc:'pad bass arp',dr:'tsu'},{k:'B',d:[.45,.55],lead:'vln',acc:'pad bass arp cnt',dr:'soft'},
     {k:'A2',d:[.5,.46],lead:'koto vln',acc:'pad bass cnt',dr:'tsu'},{k:'D',d:[.3,.34],lead:'biwa',acc:'pad arpl',dr:'tsu'},{k:'C',d:[.5,.74],lead:'vln horn',acc:'pad bass arp2 cnt',dr:'soft',up:1},{k:'C',tr:0,d:[.72,.66],lead:'vln vln8',acc:'pad bass choir arp2 cnt',dr:'full'},{k:'A2',d:[.45,.28],lead:'shaku',acc:'pad bass arp',dr:'tsu',rit:1}],
   dr:{tsu:{T:'........x.......|............x.x.',},soft:{O:'x...............|x.......o.......',T:'........x.......'},full:{O:'X.......x.......',N:'....o.......o.o.|....o.....o.o.oo'}}},

  // 冬の地図: 雪に閉ざされた国。琴とチェロ、遠い合唱
  mapWinter:{bpm:62,beats:8,th:{
    I:{ch:'Em|C|Em|Bsus',mel:'b5.2 e6.6|-.4 b5.2 g5.2|a5.2 b5.6|-.4 fs5.4'},
    A:{ch:'Em|C|Am|Bsus,B|Em|C|Am,B|Em',mel:'b5.3 c6.1 b5.4|g5.2 e5.6|a5.3 b5.1 c6.2 e5.2|fs5.8|e5.2 g5.2 b5.4|c6.3 b5.1 g5.4|a5.2 g5.1 e5.1 fs5.4|e5.8'},
    B:{ch:'G|D/Fs|Em|Bm|C|G/B|Am|B',mel:'d5.2 g5.2 b5.4|a5.6 fs5.2|g5.3 a5.1 b5.4|fs5.8|e5.2 g5.2 c6.4|b5.4 d5.4|c6.3 b5.1 a5.4|b5.4 ds5.4'}},
   form:[{k:'I',d:[.2,.26],lead:'koto',acc:'pad'},{k:'A',d:[.26,.34],lead:'koto',acc:'pad bass',dr:'tsu'},{k:'A',d:[.34,.42],lead:'cel',acc:'pad arpl bass',dr:'tsu'},{k:'B',d:[.4,.62],lead:'vln',acc:'pad bass arp cnt choir',dr:'far'},{k:'A',d:[.42,.24],lead:'shaku',acc:'pad bass arpl',dr:'tsu',rit:1}],
   dr:{tsu:{T:'................|............o...|................|........o.......'},far:{O:'x...............|................'}}},

  // 野戦: 低弦の刻みと寄せ太鼓。金管の主題、三味線と太鼓の掛け合い、最後は短三度上で押し切る
  field:{bpm:144,beats:8,th:{
    I:{ch:'Am|Am|F|G|Am|Am|F|E',mel:'-.8|-.8|-.8|-.8|a4.6 c5.2|b4.2 a4.6|a4.6 c5.2|b4.8'},
    A:{ch:'Am|Am|F|G|Am|F|Dm|E',mel:'a4.2 e5.3 d5.1 c5.1 d5.1|e5.6 a4.2|f5.3 e5.1 c5.2 a4.2|d5.3 e5.1 d5.2 b4.2|c5.2 a5.3 g5.1 e5.2|f5.3 g5.1 a5.4|a5.2 f5.1 e5.1 d5.2 f5.2|e5.8'},
    A2:{ch:'Am|Am|F|G|C|G|F,E|Am',mel:'a4.2 e5.3 d5.1 c5.1 d5.1|e5.6 a4.2|f5.3 e5.1 c5.2 a4.2|d5.3 e5.1 d5.2 b4.2|g5.2 c6.3 b5.1 g5.2|b5.3 a5.1 g5.2 d5.2|a5.3 f5.1 gs5.2 b5.2|a5.8'},
    B:{ch:'F|G|Em|Am|F|G|Am|E',mel:'c6.4 a5.2 c6.2|b5.3 a5.1 g5.4|g5.3 a5.1 b5.2 g5.2|a5.6 e5.2|f5.2 a5.2 c6.2 d6.2|d6.3 c6.1 b5.2 d6.2|e6.6 d6.1 c6.1|b5.8'},
    P:{ch:'Am|Am|G|G|F|F|E|E',mel:'-.8|-.4 e5.1 d5.1 c5.1 a4.1|-.8|-.4 d5.1 b4.1 g4.1 b4.1|-.8|-.4 c5.1 a4.1 f4.1 a4.1|b4.2 e5.2 gs5.2 b5.2|e5.8'},
    X:{ch:'F|G|E|E',mel:'a5.4 c6.4|b5.4 d6.4|gs5.3 b5.1 e6.4|e6.8'}},
   form:[{k:'I',d:[.4,.7],lead:'horn',acc:'ost',dr:'build'},{k:'A',d:[.7,.75],lead:'horn vc8',acc:'ost bass sham',dr:'drive',hit:1},{k:'A2',d:[.75,.85],lead:'vln horn',acc:'ost bass pad sham',dr:'drive'},{k:'P',d:[.6,.75],lead:'shamL',acc:'ost',dr:'solo'},
     {k:'B',d:[.75,.9],lead:'vln vln8',acc:'pad bass gal cnt',dr:'ride',hit:1},{k:'A2',d:[.82,.9],lead:'vln horn',acc:'ost bass stab choir',dr:'drive'},{k:'P',d:[.45,.7],lead:'horn',acc:'trem low',dr:'solo2'},{k:'B',tr:3,d:[.85,1],lead:'vln vln8 horn',acc:'pad bass gal choir',dr:'ride',hit:1,up:1},{k:'A2',tr:3,d:[.95,1],lead:'vln vln8 horn',acc:'ost bass stab choir sham',dr:'drive',hit:1},{k:'X',d:[.85,.65],lead:'horn',acc:'pad bass gal',dr:'build2'}],
   dr:{build:{O:'X...............|X...............|X.......x.......|X.......x.......|X...x...X...x...|X...x...X...x...|X.x.X.x.X.x.X.x.|XxXxXxXxXXXXXXXX',N:'........o...o...|........o...o.o.|....o...x...o.o.|....o...x...ooxx',S:'o...o...o...o...'},
       drive:{O:'X.....x.X.....x.|X.....x.X...x.x.',N:'....x..o....x.oo|....x..o..x.xxXX',S:'x.oox.oox.oox.oo'},ride:{O:'X..x..x.X..x..x.|X..x..x.X.x.X.x.',N:'....x.......x...|....x.....x.xxXx',S:'x.xxx.xxx.xxx.xx'},
       solo:{O:'X..x..X...x.X...|x.x.X...X.xxX.X.',N:'..xx.x..xx.x..xx|.x.x..xx.x..x.XX',R:'x...x...x...x...'},solo2:{O:'X...............|........x...x...',N:'o.o.o.o.o.o.o.o.',R:'....x.......x...'},build2:{O:'X.......X.......|X...x...X...x...|X.x.X.x.X.x.X.x.|XXXXXXXXXXXXXXXX',N:'xxxxxxxxxxxxxxxx'}}},

  // 攻城: 石垣を登るような重い歩み。低い金管と合唱、半音の軋み
  siege:{bpm:96,beats:8,th:{
    I:{ch:'Dm|Dm|Eb/D|Dm',mel:'d4.6 a3.2|d4.8|ef4.6 d4.2|d4.8'},
    A:{ch:'Dm|Eb|Dm|Bb|Gm|Dm|Eb|A',mel:'d5.4 a4.2 bf4.2|bf4.3 a4.1 g4.4|a4.2 d5.3 e5.1 f5.2|f5.3 d5.1 bf4.4|g5.3 f5.1 d5.2 bf4.2|a4.2 d5.2 f5.4|g5.3 f5.1 ef5.2 bf4.2|a4.4 cs5.4'},
    A2:{ch:'Dm|Eb|Dm|Bb|Gm|Dm|A|Dm',mel:'d5.4 a4.2 bf4.2|bf4.3 a4.1 g4.4|a4.2 d5.3 e5.1 f5.2|f5.3 d5.1 bf4.4|g5.3 f5.1 d5.2 bf4.2|a4.2 d5.2 f5.4|e5.2 g5.1 f5.1 e5.2 cs5.2|d5.8'},
    B:{ch:'Bb|C|Dm|Dm|Bb|C|A|A',mel:'d5.4 f5.4|e5.4 g5.4|f5.3 g5.1 a5.4|a5.8|bf5.4 a5.2 f5.2|g5.4 e5.4|a5.3 g5.1 e5.2 g5.2|e5.4 cs5.4'},
    P:{ch:'Dm|Eb|Dm|A',mel:'d4.3 d4.1 ef4.2 d4.2|bf3.3 a3.1 g3.4|d4.3 d4.1 f4.2 d4.2|cs4.2 e4.2 a4.4'}},
   form:[{k:'I',d:[.4,.55],lead:'horn',acc:'drone trem',dr:'dark'},{k:'A',d:[.6,.68],lead:'horn',acc:'low bass',dr:'step',hit:1},{k:'A2',d:[.68,.8],lead:'vc8 vln',acc:'low bass pad biwa',dr:'step'},{k:'P',d:[.5,.65],lead:'biwa',acc:'trem low',dr:'dark'},
     {k:'B',d:[.6,.85],lead:'choirL horn',acc:'pad bass ost',dr:'climb',up:1},{k:'A2',d:[.85,.95],lead:'vln vln8 horn',acc:'low bass choir stab',dr:'assault',hit:1},{k:'B',d:[.88,1],lead:'vln vln8 choirL',acc:'pad bass ost stab',dr:'assault',hit:1},{k:'P',d:[.6,.42],lead:'horn',acc:'trem low',dr:'dark'}],
   dr:{dark:{O:'X.......x.......|x...........x.x.'},step:{O:'X...x...X...x.x.|X...x...X.x.x...',N:'..............o.|......o.....o.oo'},climb:{O:'X...x...X...x...|X...x...X...x.x.|X...x...X...x...|X.x.X.x.X.x.X.x.',N:'....o.o.....o.o.',S:'o...o...o...o.o.'},assault:{O:'X..x..X.X..x..X.|X..x..X.X.x.XxXx',N:'..xx..x...xx..xx',S:'x.x.x.xxx.x.x.xx'}}},

  // 海戦: 六拍子の大波。琴の分散和音がうねり、弦が帆を張る
  naval:{bpm:98,beats:6,th:{
    I:{ch:'Gm|Eb|F|Dsus',mel:'d5.3 g5.3|bf5.6|a5.3 c6.3|a5.6'},
    A:{ch:'Gm|F|Eb|F|Gm|Cm|Eb|D',mel:'d5.3 g5.2 a5.1|a5.2 g5.1 f5.3|g5.2 f5.1 ef5.3|f5.2 g5.1 a5.3|bf5.3 a5.2 g5.1|g5.2 ef5.1 c5.3|ef5.2 f5.1 g5.2 bf5.1|a5.6'},
    A2:{ch:'Gm|F|Eb|F|Bb|F/A|Cm,D|Gm',mel:'d5.3 g5.2 a5.1|a5.2 g5.1 f5.3|g5.2 f5.1 ef5.3|f5.2 g5.1 a5.3|d6.3 c6.2 bf5.1|c6.2 a5.1 f5.3|ef5.2 g5.1 fs5.2 a5.1|g5.6'},
    B:{ch:'Eb|F|Bb|Gm|Eb|F|D|D',mel:'g5.3 bf5.3|a5.2 bf5.1 c6.3|d6.4 bf5.2|g5.3 d5.3|g5.2 a5.1 bf5.2 g5.1|c6.3 a5.3|d6.3 c6.2 a5.1|a5.3 fs5.3'},
    P:{ch:'Gm|Gm|Eb|D|Gm|Gm|Cm|D',mel:'g4.2 g4.1 bf4.2 a4.1|g4.6|g4.2 g4.1 bf4.2 g4.1|fs4.6|g4.2 bf4.1 d5.2 bf4.1|g5.6|ef5.2 d5.1 c5.2 ef5.1|d5.6'}},
   form:[{k:'I',d:[.35,.5],lead:'shaku',acc:'wave bass sea',dr:'far'},{k:'A',d:[.5,.58],lead:'shaku',acc:'wave bass pad sea',dr:'row'},{k:'A2',d:[.6,.72],lead:'vln',acc:'wave bass pad cnt sea',dr:'row'},{k:'B',d:[.7,.85],lead:'vln horn',acc:'pad bass wave cnt',dr:'sail',up:1},{k:'P',d:[.6,.75],lead:'horn',acc:'ost bass sham sea',dr:'fight'},
     {k:'A2',d:[.8,.88],lead:'vln horn',acc:'ost bass choir',dr:'fight',hit:1},{k:'B',tr:2,d:[.88,1],lead:'vln vln8 horn',acc:'pad bass wave choir',dr:'sail',hit:1,up:1},{k:'A2',tr:2,d:[.95,.9],lead:'vln vln8 horn',acc:'ost bass choir stab',dr:'fight',hit:1},{k:'I',tr:0,d:[.6,.4],lead:'shaku',acc:'wave bass sea',dr:'far'}],
   dr:{far:{O:'X...........|............'},row:{O:'X...........|X.....x.....',N:'......o...o.'},sail:{O:'X.....x.....|X.....x...x.',N:'....o.....o.|....o...o.oo'},fight:{O:'X.....X...x.|X.....X.x.x.',N:'..x.x...x.xx|..x.x...xxXX',S:'x.xxx.x.xxx.'}}},

  // 出来事: 物語の節目。鐘と合唱、弦の嘆きの歌
  event:{bpm:76,beats:8,th:{
    I:{ch:'Bm|G|Em|Fssus',mel:'-.2 fs5.2 b5.4|-.2 d5.2 b5.4|-.2 g5.2 e5.4|cs5.8'},
    A:{ch:'Bm|G|Em|Fs|Bm|D|G|Fs',mel:'fs5.2 b5.4 cs6.2|d6.3 cs6.1 b5.4|g5.2 b5.2 e6.4|cs6.6 as5.2|d6.2 cs6.2 b5.2 fs5.2|a5.6 fs5.2|g5.3 a5.1 b5.2 d5.2|cs5.8'},
    B:{ch:'G|A|Fsm|Bm|G|A|Fs|Bm',mel:'b5.4 d6.4|cs6.3 b5.1 a5.4|a5.3 b5.1 cs6.2 a5.2|b5.8|d6.3 e6.1 d6.2 b5.2|cs6.2 e6.2 a5.4|as5.4 cs6.4|b5.8'}},
   form:[{k:'I',d:[.35,.42],lead:'koto',acc:'pad bass bell choir',dr:'far'},{k:'A',d:[.42,.55],lead:'cel',acc:'pad bass arp',dr:'far'},{k:'B',d:[.55,.75],lead:'vln',acc:'pad bass arp2 cnt',dr:'slow',up:1},{k:'A',d:[.8,.92],lead:'vln vln8 horn',acc:'pad bass choir trem',dr:'grand',hit:1},{k:'B',d:[.9,.7],lead:'vln horn',acc:'pad bass choir cnt arp2',dr:'grand',hit:1},{k:'I',d:[.4,.3],lead:'shaku',acc:'pad bass bell',dr:'far',rit:1}],
   dr:{far:{O:'X...............|................'},slow:{O:'X.......x.......|x...........o...'},grand:{O:'X.....x.X.......|X.....x.X...x.x.',N:'............o.oo|....x.....x.xxxx'}}},

  // 勝鬨: 日の出の凱旋
  victory:{bpm:108,beats:8,th:{
    I:{ch:'D|G/D|A/D|D',mel:'a4.1 a4.1 d5.2 d5.1 e5.1 fs5.2|g5.4 b5.4|a5.3 g5.1 fs5.2 e5.2|fs5.8'},
    A:{ch:'D|G|A|D|Bm|G|A|A',mel:'a4.2 d5.2 fs5.2 a5.2|b5.3 a5.1 g5.4|e5.2 a5.3 b5.1 cs6.2|d6.6 a5.2|b5.3 cs6.1 d6.2 b5.2|g5.2 b5.2 d6.4|cs6.3 b5.1 a5.2 e5.2|a5.8'},
    A2:{ch:'D|G|A|D|Bm|G|A|D',mel:'a4.2 d5.2 fs5.2 a5.2|b5.3 a5.1 g5.4|e5.2 a5.3 b5.1 cs6.2|d6.6 a5.2|b5.3 cs6.1 d6.2 b5.2|g5.2 b5.2 d6.4|e6.3 d6.1 cs6.2 e6.2|d6.8'},
    B:{ch:'Bm|Fsm|G|D|Em|Bm|G|A',mel:'d6.4 b5.2 d6.2|cs6.3 b5.1 a5.4|b5.3 a5.1 g5.2 b5.2|a5.6 fs5.2|g5.2 b5.2 e6.4|d6.3 cs6.1 b5.4|b5.2 d6.2 g5.2 b5.2|a5.4 cs6.4'}},
   form:[{k:'I',d:[.75,.85],lead:'horn',acc:'stab bass trem',dr:'fan',hit:1},{k:'A',d:[.78,.86],lead:'horn vln',acc:'pad bass ost2',dr:'march',hit:1},{k:'B',d:[.6,.8],lead:'vln',acc:'pad bass arp2 cnt',dr:'soft'},{k:'A2',d:[.92,1],lead:'vln vln8 horn',acc:'pad bass choir ost2 stab',dr:'march',hit:1,up:1},{k:'B',d:[.6,.7],lead:'shaku cel',acc:'pad bass arp2',dr:'soft'},{k:'A2',d:[.85,.95],lead:'vln horn',acc:'pad bass choir stab',dr:'march',hit:1}],
   dr:{fan:{O:'X.......X...x.x.|X.......X.x.X.x.',N:'....xxxx....xxxx'},march:{O:'X.......X.......|X.......X...x.x.',N:'....x.x.....x.xx|....x.x...x.xxXX',S:'x.oox.oox.oox.oo'},soft:{O:'X.......o.......',N:'............o.o.'}}},

  // 敗走: 雨の野を行く。チェロの嘆きに、弦が静かに寄り添う
  defeat:{bpm:58,beats:8,th:{
    I:{ch:'Cm|Ab',mel:'-.4 g4.2 c5.2|ef5.4 c5.4'},
    A:{ch:'Cm|Ab|Fm|G|Cm|Eb|Fm,G|Cm',mel:'g5.3 af5.1 g5.4|ef5.2 c5.6|f5.3 g5.1 af5.2 c5.2|d5.4 b4.4|ef5.2 g5.2 c6.4|bf5.3 af5.1 g5.4|af5.2 f5.2 d5.2 b4.2|c5.8'},
    B:{ch:'Ab|Bb|Gm|Cm|Ab|Bb|Gsus,G|G',mel:'c6.4 af5.4|bf5.3 af5.1 f5.4|d5.2 g5.2 bf5.4|g5.8|af5.3 bf5.1 c6.4|d6.4 bf5.4|c6.4 b5.4|g5.8'}},
   form:[{k:'I',d:[.3,.35],lead:'cel',acc:'pad bass bell',dr:'far'},{k:'A',d:[.38,.48],lead:'cel',acc:'pad bass',dr:'far'},{k:'B',d:[.5,.78],lead:'vln',acc:'pad bass cnt arp choir',dr:'slow'},{k:'A',d:[.5,.25],lead:'shaku',acc:'pad bass arpl',dr:'far',rit:1}],
   dr:{far:{O:'x...............|................'},slow:{O:'X...............|x.......x.......'}}},
};
const SEMI={c:0,d:2,e:4,f:5,g:7,a:9,b:11};
function noteOf(s){ const m=s.match(/^([a-g])([sf]?)(\d)$/); if (!m) throw new Error('音名: '+s); return SEMI[m[1]]+(m[2]==='s'?1:m[2]==='f'?-1:0)+12*(+m[3]+1); }
function chordOf(s){ const m=s.match(/^([A-G])([sb]?)(m|sus)?(?:\/([A-G])([sb]?))?$/); if (!m) throw new Error('和音: '+s); const pc=(l,a)=>(SEMI[l.toLowerCase()]+(a==='s'?1:a==='b'?-1:0)+12)%12, r=pc(m[1],m[2]); return {r, b:m[4]?pc(m[4],m[5]):r, t:m[3]==='m'?[0,3,7]:m[3]==='sus'?[0,5,7]:[0,4,7]}; }
const near=(pc,to)=>{ let m=to-((to-pc)%12+12)%12; return to-m>6?m+12:m; };
/* 譜面 → 時刻順の音の一覧（1曲1回だけ） */
const cache={};
function song(name){
  if (cache[name]) return cache[name];
  const s=SONGS[name], ev=[], six=60/s.bpm/4*(s.beats===6?2/3*1.0:1), N=s.beats*2; let T=0, prev=[57,62,65], cprev=50;
  const add=(t,f,...a)=>ev.push([t,f,a]);
  s.form.forEach((F,fi)=>{
    const th=s.th[F.k], tr=F.tr||0, bars=th.ch.split('|'), mel=th.mel.split('|'), acc=new Set((F.acc||'').split(' ')), leads=(F.lead||'').split(' '), dr=s.dr&&s.dr[F.dr], nb=bars.length, dy=x=>F.d[0]+(F.d[1]-F.d[0])*x, next=s.form[(fi+1)%s.form.length];
    if (F.hit) add(T,'cymbal',.32*F.d[0],false);
    let hold=null; // 小節をまたいで同じ息で歌う
    bars.forEach((cs,bi)=>{
      const slow=F.rit?(bi===nb-1?1.42:bi===nb-2?1.16:1):1, q=six*slow, at=k=>T+k*q, d=dy(bi/nb), v=.42+.62*d, C=cs.split(',').map(chordOf), cl=N/C.length;
      if (next.up && bi===nb-1) add(at(0),'cymbal',.13*next.d[0],true,N*q);
      /* 主旋律 */
      let p=0; mel[bi].trim().split(/\s+/).forEach(tk=>{ const m=tk.match(/^(-|[a-g][sf]?\d)\.(\d+)$/); if (!m) throw new Error(name+' '+F.k+': '+tk); const L=+m[2]*2; if (m[1]!=='-'){ const n=noteOf(m[1])+tr, t=at(p), len=L*q, acnt=p===0?1.06:p%4===0?1:.93;
        for (const w of leads){
          if (w==='shaku') add(t,'shaku',n,len*.98,.2*v*acnt,.1,L>=6&&p===0&&bi%2===0);
          else if (w==='koto'){ add(t,'pluck','koto',n,.62*v*acnt,-.18); if (L>=8) add(t+q*4,'pluck','koto',n-12,.3*v,-.18); }
          else if (w==='biwa') add(t,'pluck','biwa',n-12,.72*v,.05);
          else if (w==='shamL') for (let k=0;k<Math.min(L,8);k+=2) add(t+k*q,'pluck','shami',n,.6*v*(k?.75:1),.15);
          else if (w==='vln') add(t,'play','vln',n,len*1.02,.30*v*acnt,d,{pan:-.22,a:L<=2?.05:.1});
          else if (w==='vln8') add(t,'play','vln',n-12,len*1.02,.24*v*acnt,d,{pan:-.35,a:L<=2?.05:.1});
          else if (w==='horn') add(t,'play','brass',n-12,len*.97,.30*v*acnt,d,{pan:.25});
          else if (w==='vc8'){ add(t,'play','vc',n-12,len,.30*v*acnt,d,{pan:.2,a:.05}); }
          else if (w==='cel') add(t,'play','vc',n-12,len*1.02,.44*v*acnt,Math.min(1,d+.3),{pan:.08,a:L<=2?.06:.12,wet:.6});
          else if (w==='choirL'){ add(t,'play','choir',n,len*1.02,.30*v,d,{pan:-.1,a:.14}); add(t,'play','choir',n-12,len*1.02,.28*v,d,{pan:.15,a:.14}); }
        } } p+=L; });
      if (p!==N) throw new Error(name+' '+F.k+' '+(bi+1)+'小節目の長さ '+p/2);
      /* 和音ごとの伴奏 */
      C.forEach((c,ci)=>{
        const k0=ci*cl, t=at(k0), len=cl*q, r=(c.r+tr)%12, tones=c.t.map(x=>(r+x)%12), bass=(m=>m<33?m+12:m)(24+(c.b+tr)%12+(((c.b+tr)%12)<3?12:0));
        // 前の和音から動きの少ない並びを選ぶ
        let best=null; for (let i=0;i<3;i++){ const w=[0,1,2].map(j=>near(tones[(i+j)%3],prev[j])).sort((a,b)=>a-b); const z=w.reduce((a,x,j)=>a+Math.abs(x-prev[j]),0)+(w[0]<51?20:0)+(w[2]>71?20:0)+(new Set(w).size<3?30:0); if (!best||z<best[0]) best=[z,w]; } const V=prev=best[1];
        const chord=(o)=>V.map(x=>x+(o||0)), tone=i=>{ const base=48+r-(r>7?12:0); return base+c.t[((i%3)+3)%3]+12*Math.floor(i/3); };
        if (acc.has('pad')) V.forEach((m,i)=>add(t,'play',i===0?'vc':'vln',m,len*1.03,.15*v,d*.7,{a:d<.5?.5:.22,pan:[.3,-.05,-.4][i],r:.5}));
        if (acc.has('trem')) V.forEach((m,i)=>add(t,'play','vln',Math.max(55,m),len*1.02,.15*v,d*.75,{a:.3,trem:1,pan:(i-1)*.4}));
        if (acc.has('drone')) [bass,bass+7,bass+12].forEach((m,i)=>add(t,'play','vc',m,len*1.06,[.2,.1,.12][i]*v,.25,{a:.8,r:1,pan:(i-1)*.25}));
        if (acc.has('bass')){ add(t,'play','vc',bass,len*.98,.30*v,d*.6,{a:.09,pan:.15}); if (d>.6) add(t,'play','vc',bass+12,len*.98,.17*v,d*.7,{a:.09,pan:.3}); }
        if (acc.has('choir')) V.forEach((m,i)=>add(t,'play','choir',m+(i===2?0:0),len*1.05,.17*v,d*.8,{pan:(i-1)*.5,a:.35}));
        if (acc.has('horns')) V.forEach((m,i)=>add(t,'play','brass',m,len,.11*v,d*.5,{pan:.2+i*.12,a:.2}));
        if (acc.has('stab') && bi%2===0) chord().forEach((m,i)=>{ add(t,'play','brass',m,q*3,.17*v,Math.min(1,d+.1),{a:.02,r:.25,pan:.1+i*.18}); if (ci===0&&N===16) add(at(k0+6),'play','brass',m,q*2,.13*v,d,{a:.02,r:.2,pan:.1+i*.18}); });
        if (acc.has('bell') && ci===0 && bi%2===0) add(t,'bell',60+((c.r+tr)%12)-12,.055);
        const n8=cl/2; // 8分音符の数
        if (acc.has('arp')) for (let i=0;i<n8;i++){ const pat=N===12?[0,2,3,4,3,2]:[0,2,3,4,5,4,3,2]; add(at(k0+i*2),'pluck','koto',tone(pat[i%pat.length])+(r<5?0:0),.34*v*(i===0?1.15:.85+rnd(0,.15)),-.35); }
        if (acc.has('arpl')) for (let i=0;i<n8/2;i++) add(at(k0+i*4),'pluck','koto',tone([0,2,4,3][i%4]),.32*v*(i?.85:1.1),-.35);
        if (acc.has('arp2')) for (let i=0;i<cl;i++) add(at(k0+i),'pluck','koto',tone([0,2,3,4,5,6,5,4,3,4,5,6,7,6,5,4][i%16]),.24*v*(i%4===0?1.2:.82),-.4+.02*(i%16),true);
        if (acc.has('wave')) for (let i=0;i<cl;i++) add(at(k0+i),'pluck','koto',tone([0,2,3,4,5,6,7,6,5,4,3,2][i%12]),.27*v*(i%6===0?1.2:.8),-.45+.07*Math.min(i%12,12-i%12),true);
        if (acc.has('ost')) for (let i=0;i<cl;i++){ const pat=N===12?[0,0,1,0,2,1,0,0,1,0,2,1]:[0,0,1,0,0,1,0,2,0,0,1,0,2,1,0,1], a=pat[i%pat.length], m=bass+12+(a===0?0:a===1?c.t[2]:12); add(at(k0+i),'play','vc',m,q,.30*v*(i%4===0?1.25:a?.95:.7),d*.9,{stac:1,pan:.18}); if (d>.7&&i%2===0) add(at(k0+i),'play','vln',m+12<55?m+24:m+12,q,.14*v,d*.7,{stac:1,pan:-.3}); }
        if (acc.has('ost2')) for (let i=0;i<cl;i++) add(at(k0+i),'play','vln',V[[0,1,2,1][i%4]]+12,q,.11*v*(i%4===0?1.35:.85),d*.75,{stac:1,pan:-.45});
        if (acc.has('gal')) for (let i=0;i<cl;i++) if (i%4!==1) add(at(k0+i),'play',i%4===0?'vc':'vln',i%4===0?bass+12:V[i%4===2?1:2],q,.26*v*(i%4===0?1.2:.7),d*.85,{stac:1,pan:i%4===0?.2:-.25});
        if (acc.has('low')) for (let i=0;i<cl;i+=2){ const a=[1,0,.6,.5,.95,0,.6,.7][(i/2)%8]; if (a) add(at(k0+i),'play','vc',bass+12+((i/2)%8===3?1:(i/2)%8===7?c.t[1]:0),q*1.7,.36*v*a,d*.8,{a:.02,r:.16,pan:.15}); }
        if (acc.has('sham')) for (let i=0;i<cl;i++){ const a=[1,0,1,1,0,1,1,0,1,0,1,1,1,0,1,1][i%16]; if (a) add(at(k0+i),'pluck','shami',tone([0,0,2,0,0,3,2,0,3,0,2,0,4,0,3,2][i%16]),.34*v*(i%4===0?1.2:.75),.35); }
        if (acc.has('biwa')) [0,6,8].forEach((k,i)=>k<cl&&add(at(k0+k),'pluck','biwa',bass+12+(i===1?7:0),.55*v*(i?.7:1),.3));
        if (acc.has('sea') && ci===0 && bi%2===0) add(t,'sea',N*q*2,.06);
        /* 対旋律: 主旋律と逆に動く、半小節ごとの線 */
        if (acc.has('cnt')) for (let h=0;h<2/C.length;h++){ const goal=cprev+((bi+h)%4<2?2:-3); let m=null, z=99; for (let x=48;x<=64;x++) if (tones.includes(x%12)&&x!==cprev){ const y=Math.abs(x-goal); if (y<z){ z=y; m=x; } } cprev=m; const L=C.length>1?cl:N/2; add(at(k0+h*L),'play','vc',m,L*q*1.02,.25*v,Math.min(1,d*.9),{pan:.32,a:.14}); }
      });
      /* 太鼓 */
      if (dr) for (const k in dr){ const rows=dr[k].split('|'), row=rows[bi%rows.length]; if (row.length!==N) throw new Error(name+' 太鼓 '+F.dr+k+' '+row.length); for (let i=0;i<N;i++){ const c=row[i]; if (c==='.') continue; const a=(c==='X'?1:c==='x'?.7:.38)*(.55+.5*d); if (k==='T') add(at(i),'tsuzumi',.2*a); else add(at(i),'hit',k,{O:.50,N:.36,S:.17,R:.15}[k]*a*rnd(.92,1.04),{O:0,N:.22,S:-.3,R:.4}[k]); } }
      T+=N*q;
    });
  });
  ev.sort((a,b)=>a[0]-b[0]);
  return cache[name]={ev,len:T,name};
}
const PLAY={ play, pluck, shaku, hit, cymbal, tsuzumi, bell:(m,t,v)=>bell(m,t,v,bus), sea:(t,dur,v)=>wash(t,dur,v,240,900,bus) };
const TIMED={play:2,pluck:2,hit:1}; // 時刻が何番目の引数か（ほかは tsuzumi 等で先頭）
function perform(e,t){ const [,f,a]=e, j=TIMED[f]??(f==='shaku'||f==='bell'?1:0), h=f==='hit'?rnd(0,.006):f==='cymbal'?0:rnd(0,.014); PLAY[f](...a.slice(0,j),t+h,...a.slice(j)); }
/* その曲で使う合奏の音を、画面を止めないよう少しずつ先に作っておく */
let warmQ=[], warmT=null;
function warm(name){
  const need=new Map(); for (const e of song(name).ev){ if (e[1]==='play'){ const r=ensembleRoot(e[2][0],e[2][1]), k=e[2][0]+r; if (!bank.has(k)&&!need.has(k)) need.set(k,()=>ensembleGen(e[2][0],r)); } else if (e[1]==='pluck'){ const k=e[2][0]+e[2][1]; if (!strings.has(k)&&!need.has(k)) need.set(k,()=>{ pluckBuffer(e[2][1],e[2][0]); return null; }); } else if (e[1]==='hit') for (let v=0;v<3;v++){ const k='d'+e[2][0]+v; if (!bank.has(k)&&!need.has(k)) need.set(k,()=>drumGen(e[2][0],v)); } }
  for (const k of ['ei','oo']) if (!bank.has('v'+k)) need.set('v'+k,Object.assign(()=>shoutGen(k),{voice:true})); // 勝鬨の声。地図の上で勝つこともあるので、どの場面でも用意する（曲はこれを待たない）
  warmQ=[...need.values()]; clearTimeout(warmT); let g=null;
  const step=()=>{ const t0=performance.now(); while (warmQ.length && performance.now()-t0<8){ if (!g) g=warmQ[0](); if (!g||g.next().done){ g=null; warmQ.shift(); } } if (warmQ.length) warmT=setTimeout(step,4); }; step();
}
/* ---- 演奏 ---- */
const BGM={
  mood:'title', _playing:'', _timer:null, _t:0, _i:0,
  /* 語りのあいだ曲を下げる。to=1で戻す */
  duck(to,sec){ if (ac&&bus&&mode==='all'){ const n=ac.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setTargetAtTime(to,n,(sec||.6)/3); } },
  /* 語りの声。decode で読み込み、speak で「何秒目から」鳴らす。音を「なし」にすると黙る */
  decode(ab){ return boot()?new Promise((ok,ng)=>ac.decodeAudioData(ab,ok,ng)):Promise.reject(new Error('no audio')); },
  speak(buf,at,len){ if (!ac||ac.state!=='running') return null; const s=ac.createBufferSource(), g=ac.createGain(), m=ac.createAnalyser(), t0=ac.currentTime; m.fftSize=1024; s.buffer=buf; g.gain.value=mode==='off'?0:1; s.connect(g); g.connect(m); g.connect(out); s.start(t0,Math.max(0,Math.min(at,buf.duration)),len);
    return {get at(){ return at+ac.currentTime-t0; }, get peak(){ return level(m); }, get running(){ return ac.state==='running'; }, mute(v){ g.gain.setTargetAtTime(v?0:1,ac.currentTime,.03); }, stop(){ g.gain.setTargetAtTime(0,ac.currentTime,.05); try{ s.stop(ac.currentTime+.3); }catch(_){} }}; },
  get enabled(){ return mode==='all'; }, get mode(){ return mode; }, songs:SONGS, song,
  ensure(){ return boot(); },
  start(){ if (this._timer || !boot()) return; this._reset(); this._timer=setInterval(()=>this._pump(),60); },
  get ready(){ return !warmQ.some(f=>!f.voice); }, // この場面の音がそろったか
  _reset(){ this._held=0; this._playing=this.mood; this._i=0; this._t=ac?ac.currentTime+.25:0; if (ac&&mode!=='off') warm(this.mood); },
  setMood(m){
    if (!SONGS[m]) m='map';
    if (this.mood===m) return; this.mood=m;
    if (!ac || !this._timer) return;
    // 前の曲を短く引いてから次へ（ぶつ切りにしない）
    const now=ac.currentTime; bus.gain.cancelScheduledValues(now); bus.gain.setValueAtTime(bus.gain.value,now); bus.gain.linearRampToValueAtTime(.0001,now+.8);
    if (mode==='all'){ bus.gain.setValueAtTime(.0001,now+.95); bus.gain.linearRampToValueAtTime(1,now+1.15); }
    SFX._duckTo=0; if (SFX._long){ SFX._long.gain.setTargetAtTime(0,now,.22); SFX._long=null; } // 勝鬨の途中で次の場面へ移ったら引く
    this._reset(); this._t=now+1.0;
  },
  _pump(){
    if (!ac || ac.state!=='running' || mode!=='all' || document.hidden){ if (ac) this._stop=this._stop??ac.currentTime; return; }
    if (this._stop!=null){ this._t+=Math.max(0,ac.currentTime-this._stop)+.1; this._stop=null; } // 止まっていたぶん後ろへずらす
    const s=song(this._playing), now=ac.currentTime;
    if (!this.ready && this._i===0 && this._held<70){ this._held++; this._t=Math.max(this._t,now+.15); return; } // 音がそろうまで、長くて4秒ほど待つ
    for (let n=0;n<400;n++){
      if (this._i>=s.ev.length){ if (this._t+s.len>now+.4) break; this._t+=s.len; this._i=0; }
      const e=s.ev[this._i], t=this._t+e[0]; if (t>now+.4) break; this._i++;
      if (t>now-.12) this._play(s,Math.max(t,now+.01),e);
    }
  },
  _play(s,t,e){ perform(e,t); },
  /* 検査・試聴用: 曲の一部を実時間を待たずに書き出す（鳴っている音には触らない） */
  async render(name,from,secs){
    if (!boot()) return null; const keep=[ac,out,bus,sfxBus,wet,sfxWet,tap,noiseBuf]; let off;
    try{ const sr=ac.sampleRate; off=new OfflineAudioContext(2,Math.ceil(sr*secs),sr); graph(off); const evs=song(name).ev.filter(e=>e[0]>=from-.01&&e[0]<from+secs-.05); let i=0;
      const feed=to=>{ const keep2=ac; [ac,out,bus,sfxBus,wet,sfxWet,tap,noiseBuf]=mine; while (i<evs.length&&evs[i][0]-from<to){ perform(evs[i],Math.max(0,evs[i][0]-from)+.02); i++; } [ac,out,bus,sfxBus,wet,sfxWet,tap,noiseBuf]=keep; };
      const mine=[ac,out,bus,sfxBus,wet,sfxWet,tap,noiseBuf]; feed(1.4); for (let t=1;t<secs-.1;t++) off.suspend(t).then(()=>{ feed(t+1.4); off.resume(); }); }
    finally{ [ac,out,bus,sfxBus,wet,sfxWet,tap,noiseBuf]=keep; }
    return off.startRendering();
  },
  setMode(m){
    mode=m; try{ localStorage.setItem(KEY,m==='all'?'1':m==='sfx'?'sfx':'0'); }catch(_){}
    if (ac){ const n=ac.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setTargetAtTime(m==='all'?1:0,n,.08); sfxBus.gain.setTargetAtTime(m==='off'?0:1,n,.03); }
    this.paint();
  },
  setEnabled(on){ this.setMode(on?'all':'off'); },
  toggle(){ boot(); this.setMode(mode==='all'?'sfx':mode==='sfx'?'off':'all'); if (mode==='all') this.start(); },
  paint(){ const b=document.getElementById('bgmToggle'); if (!b) return; const L={all:['♪','音: 曲と効果音 / Music + effects'],sfx:['効','音: 効果音だけ / Effects only'],off:['🔇','音: なし / Muted']}[mode]; b.textContent=L[0]; b.title=L[1]; b.setAttribute('aria-label',L[1]); b.classList.toggle('off',mode==='off'); },
  voice(){ return voiceTap?level(voiceTap):0; }, // 勝鬨の声だけの大きさ（検査用）
  get voiceNode(){ return voiceTap; }, get context(){ return ac; }, // 検査が音の側の時計で録るため
  peak(){ if (!tap) return 0; const d=new Float32Array(tap.fftSize); tap.getFloatTimeDomainData(d); let m=0; for (const v of d) m=Math.max(m,Math.abs(v)); return m; },
};
/* ---- 効果音 ---- */
function burst(t,vol,type,f0,f1,dur,dest,wetAmt){ const n=ac.createBufferSource(), f=ac.createBiquadFilter(); n.buffer=noiseBuf; f.type=type; f.Q.value=.8; f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(Math.max(40,f1),t+dur); const g=env(t,vol,.002,dur,dest); n.connect(f); f.connect(g); n.start(t,Math.random()); n.stop(t+dur+.08); if (wetAmt) send(g,wetAmt,true); }
function shot(t,v,d){ burst(t,.9*v,'highpass',900,500,.05,d,.5); burst(t+.004,.8*v,'lowpass',2600,160,.28,d,.9); const o=ac.createOscillator(); o.frequency.setValueAtTime(190,t); o.frequency.exponentialRampToValueAtTime(46,t+.12); const g=env(t,.7*v,.001,.16,d); o.connect(g); o.start(t); o.stop(t+.3); }
function clang(t,v,d){ const f=rnd(1700,3100); [1,1.52,2.31,3.17].forEach((r,i)=>{ const o=ac.createOscillator(); o.type='triangle'; o.frequency.value=f*r; const g=env(t,.10*v/(i+1),.001,rnd(.12,.3),d); o.connect(g); o.start(t); o.stop(t+.4); send(g,.35,true); }); burst(t,.16*v,'bandpass',5200,3000,.04,d,0); }
function hoof(t,v,d){ burst(t,.34*v,'lowpass',520,140,.06,d,.1); const o=ac.createOscillator(); o.frequency.setValueAtTime(130,t); o.frequency.exponentialRampToValueAtTime(55,t+.05); const g=env(t,.32*v,.001,.07,d); o.connect(g); o.start(t); o.stop(t+.14); }
function cry(t,v,dur,d,n){ // 鬨の声: 大勢の「おおーっ」
  const f1=ac.createBiquadFilter(), f2=ac.createBiquadFilter(), g=ac.createGain(); f1.type='bandpass'; f1.Q.value=3.2; f1.frequency.setValueAtTime(430,t); f1.frequency.linearRampToValueAtTime(700,t+dur*.4); f2.type='bandpass'; f2.Q.value=4; f2.frequency.setValueAtTime(850,t); f2.frequency.linearRampToValueAtTime(1150,t+dur*.4);
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(v*.5,t+dur*.25); g.gain.setValueAtTime(v*.5,t+dur*.6); g.gain.linearRampToValueAtTime(.0001,t+dur); f1.connect(g); f2.connect(g); g.connect(d); send(g,.8,true);
  for (let i=0;i<(n||14);i++){ const o=ac.createOscillator(), q=ac.createGain(), b=rnd(105,235), s=t+rnd(0,.16); o.type='sawtooth'; o.frequency.setValueAtTime(b*.82,s); o.frequency.linearRampToValueAtTime(b*1.18,s+dur*.4); o.frequency.linearRampToValueAtTime(b*rnd(.86,.98),t+dur); q.gain.value=.13; o.connect(q); q.connect(f1); q.connect(f2); o.start(s); o.stop(t+dur+.05); }
  burst(t+.05,v*.10,'bandpass',900,1400,dur*.8,d,.4);
}
/* 勝鬨「えい、えい、おー！」。1人ずつ、のどの震えを口の形（母音の共鳴）に通して作り、大勢ぶん重ねる */
const VOWEL={e:[560,1850,2550],i:[330,2250,2950],o:[540,900,2600],O:[620,980,2650]};
function shoutBuffer(kind){ return bank.get('v'+kind)||drain(shoutGen(kind)); }
function* shoutGen(kind){ // ei=「えいっ」 oo=「おーーっ」
  const key='v'+kind; if (bank.has(key)) return bank.get(key);
  const sr=24000, dur=kind==='ei'?.62:2.0, len=Math.floor(sr*dur), b=ac.createBuffer(2,len,sr), L=b.getChannelData(0), R=b.getChannelData(1), N=kind==='ei'?20:26;
  for (let v=0;v<N;v++){
    yield; const late=Math.random()*(kind==='ei'?.05:.10), size=rnd(.93,1.12), f0=rnd(135,215)*(v%7===0?1.35:1), on=.035, end=dur-(kind==='ei'?rnd(.18,.26):rnd(.25,.6)), far=Math.random(), pl=Math.cos((.5+(Math.random()-.5)*.9)*1.571), pr=Math.sqrt(1-pl*pl), rough=rnd(.02,.05), vb=rnd(4.5,6.5), amp=(1-.55*far)/Math.sqrt(N);
    const s=[[0,0],[0,0],[0,0]], co=[[0,0,0],[0,0,0],[0,0,0]], G=kind==='ei'?[1,1.5,.9]:[1,.72,.34]; let ph=Math.random(), y=0, jit=0, lp=0;
    for (let i=Math.floor(late*sr);i<len;i++){
      const t=i/sr-late, T=end-late; if (t>T+.12) break; const u=Math.min(1,t/T);
      const p=kind==='ei'?f0*(1.02+.42*Math.sin(Math.min(1,u*1.5)*2.4)):f0*(1.12+.34*Math.min(1,t/.22)-.34*Math.max(0,u-.72)/.28);
      if (i%32===0){ jit+=((Math.random()*2-1)*rough-jit)*.4; const A=kind==='ei'?VOWEL.e:VOWEL.o, B=kind==='ei'?VOWEL.i:VOWEL.O, k=kind==='ei'?Math.max(0,Math.min(1,(u-.42)/.30)):Math.min(1,t/.25);
        for (let j=0;j<3;j++){ const F=(A[j]+(B[j]-A[j])*k)*size, bw=[95,130,210][j], r=Math.exp(-Math.PI*bw/sr); co[j]=[2*r*Math.cos(6.28318*F/sr),-r*r,(1-r)*Math.sqrt(1-2*r*Math.cos(12.5664*F/sr)+r*r)]; } }
      ph+=p*(1+jit+.012*Math.sin(6.283*vb*t))/sr; if (ph>=1) ph-=1;
      const g=ph<.55?Math.sin(Math.PI*ph/.55)**2:ph<.62?-2.2*Math.sin(Math.PI*(ph-.55)/.07):0, src=g+(Math.random()*2-1)*.16; // のどの開閉＋息
      let o=0; for (let j=0;j<3;j++){ const q=co[j], x=src*q[2]+q[0]*s[j][0]+q[1]*s[j][1]; s[j][1]=s[j][0]; s[j][0]=x; o+=x*G[j]*(j?1:-1)*(j===2?-1:1); }
      const e=Math.min(1,t/on)*(t>T?Math.max(0,1-(t-T)/.12):1)*(kind==='ei'?1-.25*u:.82+.18*Math.min(1,t/.3)); y=Math.tanh(o*5)*e*amp; lp+=(y-lp)*(1-.62*far); L[i]+=lp*pl; R[i]+=lp*pr;
    }
  }
  let sq=0; for (let i=0;i<len;i++) sq+=L[i]*L[i]+R[i]*R[i]; const g=.2/Math.sqrt(sq/len/2); for (let i=0;i<len;i++){ L[i]=Math.tanh(L[i]*g); R[i]=Math.tanh(R[i]*g); }
  bank.set(key,b); return b;
}
let voiceTap=null; const level=n=>{ const d=new Float32Array(n.fftSize); n.getFloatTimeDomainData(d); let m=0; for (const v of d) m=Math.max(m,Math.abs(v)); return m; };
function shout(kind,t,v,d,rate){ const s=ac.createBufferSource(), g=ac.createGain(); s.buffer=shoutBuffer(kind); s.playbackRate.value=rate||1; g.gain.value=v; s.connect(g); g.connect(d); send(g,.75,true); s.start(t); }
const KACHI=2.75; // 1回ぶんの長さ（秒）
const FX={
  // 勝鬨を三度。太鼓に合わせ、だんだん大きく
  kachidoki(t,v,d){ for (let n=0;n<3;n++){ const o=t+n*KACHI, k=v*(.80+.10*n), up=1+.02*n;
    shout('ei',o,.62*k,d,up); shout('ei',o+.60,.70*k,d,up*1.02); shout('oo',o+1.18,1.0*k,d,up);
    drum(o,.42*k,1,d,true); drum(o+.60,.46*k,1,d,true); drum(o+1.18,.75*k,2,d,true); drum(o+1.20,.4*k,1,d,true); if (n===2) for (let i=0;i<10;i++) clang(o+1.3+rnd(0,.8),.45*k,d); } },
  gun(t,v,d,n){ const c=n||9; for (let i=0;i<c;i++) shot(t+i*.028+rnd(0,.03),v*rnd(.35,.6),d); },
  volley3(t,v,d){ [0,.34,.68].forEach(o=>FX.gun(t+o,v,d,8)); },
  bow(t,v,d){ for (let i=0;i<7;i++){ const s=t+i*.03+rnd(0,.02), o=ac.createOscillator(); o.type='triangle'; o.frequency.setValueAtTime(rnd(230,300),s); o.frequency.exponentialRampToValueAtTime(120,s+.09); const g=env(s,.16*v,.001,.1,d); o.connect(g); o.start(s); o.stop(s+.16); burst(s+.02,.13*v,'bandpass',3400,1300,.30,d,.2); } for (let i=0;i<5;i++) burst(t+.38+i*.03,.18*v,'lowpass',900,240,.05,d,.1); },
  fireArrow(t,v,d){ FX.bow(t,v,d); wash(t+.3,1.1,.22*v,500,1700,d,true); for (let i=0;i<9;i++) burst(t+.45+rnd(0,.7),.12*v,'highpass',2600,1800,.03,d,.1); },
  melee(t,v,d){ for (let i=0;i<9;i++) clang(t+rnd(0,.42),v*rnd(.6,1),d); burst(t,.25*v,'lowpass',700,200,.2,d,.2); cry(t,.16*v,.5,d,6); },
  spear(t,v,d){ burst(t,.22*v,'bandpass',1500,3200,.14,d,.1); FX.melee(t+.08,v,d); },
  charge(t,v,d){ cry(t,.42*v,1.35,d,16); for (let i=0;i<26;i++) hoof(t+.05+i*.052+rnd(0,.018),v*(.45+.55*i/26),d); for (let i=0;i<6;i++) clang(t+1.05+rnd(0,.35),v,d); },
  cavalry(t,v,d){ for (let i=0;i<12;i++) hoof(t+i*.06+rnd(0,.02),v*.8,d); for (let i=0;i<6;i++) clang(t+.42+rnd(0,.3),v,d); cry(t+.2,.14*v,.5,d,6); },
  cannon(t,v,d){ const o=ac.createOscillator(); o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(26,t+.6); const g=env(t,1.1*v,.002,.8,d); o.connect(g); o.start(t); o.stop(t+1); burst(t,1*v,'lowpass',3200,90,.75,d,1); burst(t+.5,.6*v,'lowpass',900,70,.7,d,.8); },
  gate(t,v,d){ [0,.28].forEach(o=>{ drum(t+o,.75*v,1,d,true); burst(t+o,.5*v,'lowpass',1300,180,.16,d,.3); }); for (let i=0;i<5;i++) burst(t+.05+rnd(0,.35),.14*v,'bandpass',1900,900,.05,d,.2); },
  breach(t,v,d){ burst(t,.9*v,'lowpass',1800,70,1.0,d,.8); for (let i=0;i<16;i++) burst(t+rnd(0,.8),.24*v,'bandpass',rnd(600,2200),400,.09,d,.3); drum(t,.9*v,2,d,true); cry(t+.45,.36*v,1.3,d,14); },
  stones(t,v,d){ for (let i=0;i<8;i++){ const s=t+i*.055+rnd(0,.03); drum(s,.22*v,1,d,true); burst(s,.26*v,'lowpass',1100,220,.09,d,.2); } },
  fire(t,v,d){ wash(t,1.4,.3*v,400,1500,d,true); for (let i=0;i<14;i++) burst(t+rnd(0,1.2),.13*v,'highpass',2400,1700,.03,d,.1); },
  water(t,v,d){ wash(t,1.7,.5*v,200,1100,d,true); wash(t+.3,1.3,.25*v,700,2600,d,true); },
  ploy(t,v,d){ drum(t,.85*v,2,d,true); drum(t+.16,.4*v,1,d,true); drum(t+.8,.7*v,2,d,true); },
  ox(t,v,d){ for (let i=0;i<4;i++){ const o=ac.createOscillator(), g=ac.createGain(), f=ac.createBiquadFilter(), a=t+i*.27, k=1+i*.07; o.type='sawtooth'; o.frequency.setValueAtTime(118*k,a); o.frequency.linearRampToValueAtTime(168*k,a+.18); o.frequency.exponentialRampToValueAtTime(92*k,a+.8); f.type='lowpass'; f.frequency.value=620; g.gain.setValueAtTime(.0001,a); g.gain.linearRampToValueAtTime(.2*v,a+.12); g.gain.exponentialRampToValueAtTime(.0001,a+.85); o.connect(f); f.connect(g); g.connect(d); o.start(a); o.stop(a+.9); } for (let i=0;i<26;i++) hoof(t+i*.05+rnd(0,.02),.5*v,d); },
  ambush(t,v,d){ cry(t,.32*v,.8,d,12); [0,.12,.24].forEach(o=>drum(t+o,.45*v,1,d,true)); },
  drums(t,v,d){ [0,.22,.44,.55,.66].forEach((o,i)=>drum(t+o,(i===4?.8:.5)*v,i===4?2:1,d,true)); },
  march(t,v,d){ for (let i=0;i<6;i++) burst(t+i*.075,.24*v,'lowpass',640,220,.05,d,.05); },
  gallop(t,v,d){ for (let i=0;i<9;i++) hoof(t+i*.07+(i%3)*.012,.42*v,d); },
  oar(t,v,d){ wash(t,.6,.2*v,300,1300,d,true); },
  horagai(t,v,d){ horn(50,t,1.15,.32*v,d,true); horn(57,t+1.05,1.7,.34*v,d,true); },
  start(t,v,d){ FX.horagai(t,v,d); FX.drums(t+1.9,v,d); cry(t+2.3,.34*v,1.5,d,16); },
  victory(t,v,d){ FX.kachidoki(t,v,d); },
  defeat(t,v,d){ bell(43,t,.28*v,d,true); horn(45,t+.2,2.2,.18*v,d,true); },
  bell(t,v,d){ bell(50,t,.24*v,d,true); },
  paper(t,v,d){ burst(t,.18*v,'bandpass',2500,4200,.16,d,.1); drum(t+.05,.2*v,1,d,true); },
  advice(t,v,d){ [74,79].forEach((m,i)=>{ const s=ac.createBufferSource(); s.buffer=pluckBuffer(m,'koto'); const g=ac.createGain(); g.gain.value=.3*v; s.connect(g); g.connect(d); send(g,.4,true); s.start(t+i*.12); }); },
  quake(t,v,d){ wash(t,2.8,.95*v,60,170,d,true); for (let i=0;i<9;i++) burst(t+.1+i*.24+rnd(0,.1),(.5-.03*i)*v,'lowpass',260,46,.34,d,.4); for (let i=0;i<8;i++) burst(t+.5+rnd(0,1.7),.12*v,'bandpass',1500,500,.07,d,.3); },
  erupt(t,v,d){ burst(t,1.0*v,'lowpass',900,40,2.4,d,1); drum(t,.8*v,2,d,true); wash(t+.15,2.9,.6*v,70,360,d,true); for (let i=0;i<10;i++) burst(t+.5+rnd(0,2),.13*v,'highpass',1900,1200,.05,d,.4); },
  flood(t,v,d){ wash(t,3,.75*v,90,620,d,true); wash(t+.3,2.4,.4*v,500,2300,d,true); for (let i=0;i<4;i++) burst(t+.5+i*.5,.2*v,'lowpass',420,90,.3,d,.5); },
  festival(t,v,d){ [0,.24,.36,.6,.84,.96,1.2,1.32,1.44,1.68].forEach((o,i)=>drum(t+o,(i%5?.34:.6)*v,i%5?0:1,d,true)); [81,79,76,79,81,84,81].forEach((m,i)=>{ const s=ac.createBufferSource(); s.buffer=pluckBuffer(m,'koto'); const g=ac.createGain(); g.gain.value=.22*v; s.connect(g); g.connect(d); send(g,.35,true); s.start(t+i*.24); }); },
  thunder(t,v,d){ burst(t,.6*v,'lowpass',700,50,1.8,d,1); burst(t+.35,.4*v,'lowpass',400,40,1.6,d,1); },
  wind(t,v,d){ wash(t,2.6,.34*v,260,820,d,true); },
};
const lastAt={}; let recent=[];
const SFX={
  names:Object.keys(FX), log:[],
  /* 同じ音は少し間を空け、重なりすぎたら間引く（自動決着で何十回も呼ばれるため） */
  play(name,o){
    o=o||{}; if (!FX[name]) return false;
    this.log.push(name); if (this.log.length>200) this.log.shift();
    if (mode==='off' || !boot() || ac.state!=='running' || document.hidden) return false;
    if (name==='victory'||name==='kachidoki') for (const k of ['ei','oo']) shoutBuffer(k); // 声を作り終えてから時刻を決める（遅い端末で出だしが過ぎてしまわないように）
    const now=ac.currentTime+(o.delay||0); if (Math.abs(now-(lastAt[name]??-9))<(o.gap??.12)) return false;
    recent=recent.filter(x=>ac.currentTime-x<.5); if (name!=='victory' && recent.filter(x=>Math.abs(now-x)<.4).length>=4) return false; // 勝鬨は間引かない
    lastAt[name]=now; recent.push(now);
    const g=ac.createGain(); g.gain.value=1; g.connect(pan(sfxBus,o.pan||0)); if (name==='victory'){ this._long=g; voiceTap=ac.createAnalyser(); voiceTap.fftSize=2048; const hp=ac.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=420; g.connect(hp); hp.connect(voiceTap); } FX[name](now+.01,o.vol??1,g);
    // 大きな音のあいだ、曲をすこし下げて聞き取りやすくする
    if (mode==='all'){ const b=bus, long=name==='victory'||name==='kachidoki', from=Math.max(now,this._duckTo||0); if (long){ this._duckTo=now+KACHI*3-.3; b.gain.setTargetAtTime(.42,now+.7,.2); b.gain.setTargetAtTime(1,this._duckTo,.7); } else if (from===now){ b.gain.cancelScheduledValues(now); b.gain.setTargetAtTime(.55,now,.03); b.gain.setTargetAtTime(1,now+.5,.35); } }
    return true;
  }
};
['pointerdown','keydown','touchend'].forEach(e=>window.addEventListener(e,()=>{ if (ac && ac.state==='suspended') ac.resume().catch(()=>{}); },{passive:true}));
document.addEventListener('DOMContentLoaded',()=>BGM.paint());
window.SengokuBGM=BGM; window.SengokuSFX=SFX;
})();
