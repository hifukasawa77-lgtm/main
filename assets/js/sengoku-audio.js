/* 戦国風雲記の音（Web Audio・全曲自作・外部素材なし）。
   BGM: 場面ごとに旋律・伴奏・拍子・展開の違う曲を、先読みで正確な拍に並べる。
   SFX: 兵種と行動ごとに鳴らし分ける合戦の効果音。
   楽器はすべて合成（琴・三味線・琵琶＝弦の物理モデル、尺八、法螺貝、太鼓、鉦、鼓、笙）。 */
(function(){
'use strict';
const KEY='sengokuBgm';
const read=()=>{ try{ const v=localStorage.getItem(KEY); return v==='0'?'off':v==='sfx'?'sfx':'all'; }catch(_){ return 'all'; } };
let mode=read();
let ac=null, out=null, bus=null, sfxBus=null, wet=null, sfxWet=null, tap=null, noiseBuf=null;
const strings=new Map();
const mtof=m=>440*Math.pow(2,(m-69)/12);
const rnd=(a,b)=>a+Math.random()*(b-a);

/* ---- 土台 ---- */
function boot(){
  if (ac) return true;
  try{
    ac=(typeof game!=='undefined' && game && game.audio && game.audio._ac) ? game.audio._ac() : null;
    if (!ac) return false;
    const comp=ac.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=4; comp.attack.value=.004; comp.release.value=.22;
    out=ac.createGain(); out.gain.value=.85; tap=ac.createAnalyser(); tap.fftSize=2048;
    out.connect(comp); comp.connect(tap); tap.connect(ac.destination);
    bus=ac.createGain(); bus.gain.value=mode==='all'?1:0; bus.connect(out);
    sfxBus=ac.createGain(); sfxBus.gain.value=mode==='off'?0:1; sfxBus.connect(out);
    // 山あいのような残響
    const len=Math.floor(ac.sampleRate*2.1), ir=ac.createBuffer(2,len,ac.sampleRate);
    for (let c=0;c<2;c++){ const d=ir.getChannelData(c); let lp=0; for (let i=0;i<len;i++){ const t=i/len; lp+=((Math.random()*2-1)-lp)*(.55-.42*t); d[i]=lp*Math.pow(1-t,2.6)*(i<ac.sampleRate*.012?0:1); } }
    const conv=ac.createConvolver(); conv.buffer=ir;
    wet=ac.createGain(); wet.gain.value=.55; wet.connect(conv);
    const ret=ac.createGain(); ret.gain.value=.9; conv.connect(ret); ret.connect(bus);
    const conv2=ac.createConvolver(); conv2.buffer=ir; sfxWet=ac.createGain(); sfxWet.gain.value=.4; sfxWet.connect(conv2); conv2.connect(sfxBus);
    noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate); const n=noiseBuf.getChannelData(0); for (let i=0;i<n.length;i++) n[i]=Math.random()*2-1;
  }catch(_){ ac=null; return false; }
  return true;
}
/* ---- 楽器 ---- */
function env(t,peak,a,d,dest){ const g=ac.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(peak,t+a); g.gain.exponentialRampToValueAtTime(.0004,t+a+d); g.connect(dest); return g; }
function pan(dest,p){ if (!ac.createStereoPanner) return dest; const n=ac.createStereoPanner(); n.pan.value=Math.max(-1,Math.min(1,p||0)); n.connect(dest); return n; }
function send(node,amount,isSfx){ const g=ac.createGain(); g.gain.value=amount; node.connect(g); g.connect(isSfx?sfxWet:wet); }
// 弦（はじいた弦の物理モデル）を音高ごとに1回だけ作って使い回す
function pluckBuffer(midi,kind){
  const k=kind+midi; if (strings.has(k)) return strings.get(k);
  const sr=ac.sampleRate, f=mtof(midi), N=Math.max(2,Math.round(sr/f-.5)), dur=kind==='koto'?2.6:kind==='biwa'?1.7:1.0;
  const b=ac.createBuffer(1,Math.floor(sr*dur),sr), d=b.getChannelData(0), ring=new Float32Array(N);
  const bright=kind==='koto'?.62:kind==='biwa'?.5:.92, damp=kind==='koto'?.9985:kind==='biwa'?.9955:.989;
  let lp=0; const pos=kind==='shami'?.12:.22, seed=[]; for (let i=0;i<N;i++){ lp+=((Math.random()*2-1)-lp)*bright; seed.push(lp); }
  for (let i=0;i<N;i++) ring[i]=seed[i]-seed[(i+Math.floor(N*pos))%N]*.8;
  let p=0, prev=0, pk=0;
  for (let i=0;i<d.length;i++){ const v=ring[p], q=ring[(p+1)%N]; d[i]=v; pk=Math.max(pk,Math.abs(v)); const s=kind==='shami'?.42:.5; ring[p]=(v*(1-s)+q*s)*damp; p=(p+1)%N; prev=v; }
  const fade=Math.floor(sr*.05); for (let i=0;i<d.length;i++){ d[i]/=pk||1; if (kind!=='koto'&&i<sr*.012) d[i]+=(Math.random()*2-1)*.5*(1-i/(sr*.012)); if (i>d.length-fade) d[i]*=(d.length-i)/fade; }
  strings.set(k,b); return b;
}
function pluck(kind,midi,t,vol,p){
  const s=ac.createBufferSource(); s.buffer=pluckBuffer(midi,kind);
  if (kind==='koto' && Math.random()<.18){ s.detune && s.detune.setValueAtTime(0,t+.12), s.detune && s.detune.linearRampToValueAtTime(rnd(20,45),t+.3), s.detune && s.detune.linearRampToValueAtTime(0,t+.55); }
  const g=ac.createGain(); g.gain.value=vol*.55; s.connect(g); const pp=pan(bus,p); g.connect(pp); send(g,kind==='shami'?.22:.42); s.start(t);
}
function shaku(midi,t,dur,vol,p,noble){
  const f=mtof(midi), o=ac.createOscillator(), o2=ac.createOscillator(), g=ac.createGain(), lp=ac.createBiquadFilter();
  o.type='sine'; o2.type='triangle'; const g2=ac.createGain(); g2.gain.value=.22; lp.type='lowpass'; lp.frequency.value=f*4.5;
  [o,o2].forEach(x=>{ x.frequency.setValueAtTime(f*.955,t); x.frequency.exponentialRampToValueAtTime(f,t+Math.min(.13,dur*.3)); if (dur>.9) x.frequency.linearRampToValueAtTime(f*.988,t+dur); });
  const v=ac.createOscillator(), vg=ac.createGain(); v.frequency.value=rnd(4.6,5.4); vg.gain.setValueAtTime(0,t); vg.gain.linearRampToValueAtTime(dur>.5?f*.011:f*.003,t+Math.min(.6,dur*.7)); v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
  const a=Math.min(noble?.12:.07,dur*.3); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+a); g.gain.setValueAtTime(vol*.86,t+Math.max(a,dur*.62)); g.gain.linearRampToValueAtTime(.0001,t+dur*1.04);
  o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
  const n=ac.createBufferSource(), bp=ac.createBiquadFilter(), ng=ac.createGain(); n.buffer=noiseBuf; n.loop=true; bp.type='bandpass'; bp.frequency.value=f*2.1; bp.Q.value=1.6;
  ng.gain.setValueAtTime(.0001,t); ng.gain.linearRampToValueAtTime(vol*.42,t+.03); ng.gain.exponentialRampToValueAtTime(vol*.09,t+.2); ng.gain.linearRampToValueAtTime(.0001,t+dur); n.connect(bp); bp.connect(ng); ng.connect(g.gain?pan(bus,p):bus);
  g.connect(pan(bus,p)); send(g,.6); [o,o2,v].forEach(x=>{ x.start(t); x.stop(t+dur+.1); }); n.start(t,Math.random()); n.stop(t+dur+.1);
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
function rim(t,vol){ const o=ac.createOscillator(); o.type='triangle'; o.frequency.setValueAtTime(980,t); o.frequency.exponentialRampToValueAtTime(620,t+.03); const g=env(t,vol,.001,.05,bus); o.connect(g); o.start(t); o.stop(t+.1); send(g,.3); }
function tsuzumi(t,vol){ const o=ac.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(250,t); o.frequency.linearRampToValueAtTime(385,t+.09); o.frequency.exponentialRampToValueAtTime(330,t+.3); const g=env(t,vol,.004,.34,bus); o.connect(g); o.start(t); o.stop(t+.45); send(g,.5); }
function bell(midi,t,vol,dest,isSfx){ const f=mtof(midi); [[1,1,2.6],[2.76,.5,1.7],[5.4,.24,.8],[.5,.35,3]].forEach(([r,a,d])=>{ const o=ac.createOscillator(); o.frequency.value=f*r; const g=env(t,vol*a,.003,d,dest); o.connect(g); o.start(t); o.stop(t+d+.1); send(g,.4,isSfx); }); }
function pad(midis,t,dur,vol){ // 笙のような持続和音
  midis.forEach((m,i)=>{ const g=ac.createGain(), lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=950+i*120; g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol/midis.length,t+dur*.32); g.gain.setValueAtTime(vol/midis.length,t+dur*.7); g.gain.linearRampToValueAtTime(.0001,t+dur*1.12);
    [-5,5].forEach(d=>{ const o=ac.createOscillator(); o.type='sawtooth'; o.frequency.value=mtof(m); o.detune.value=d; o.connect(lp); o.start(t); o.stop(t+dur*1.15); }); lp.connect(g); g.connect(pan(bus,(i-1)*.35)); send(g,.5); });
}
function wash(t,dur,vol,lo,hi,dest,isSfx){ const n=ac.createBufferSource(), f=ac.createBiquadFilter(), g=ac.createGain(); n.buffer=noiseBuf; n.loop=true; f.type='bandpass'; f.Q.value=.6; f.frequency.setValueAtTime(lo,t); f.frequency.linearRampToValueAtTime(hi,t+dur*.45); f.frequency.linearRampToValueAtTime(lo,t+dur); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(vol,t+dur*.45); g.gain.linearRampToValueAtTime(.0001,t+dur); n.connect(f); f.connect(g); g.connect(dest); send(g,.25,isSfx); n.start(t,Math.random()); n.stop(t+dur+.05); }

/* ---- 曲 ----
   音は「音階の何番目か.長さ(8分音符いくつ)」。' は1オクターブ上、, は下、- は休み。
   音階: miyako=都節（翳り） yo=陽旋（民謡・勇壮） ritsu=律（雅やか） ryukyu風は使わない */
const SCALE={miyako:[0,1,5,7,8],yo:[0,3,5,7,10],ritsu:[0,2,5,7,9],in2:[0,1,5,7,10],kumoi:[0,2,3,7,9]};
const SONGS={
  // 表題: 夜明けの野に立つ。尺八の長い旋律を琴が受ける
  title:{bpm:68,beats:8,root:62,scale:'miyako',form:['i','a','a2','b','a3','c'],parts:{
    i:{koto:'1,.1 3,.1 4,.1 1.1 3.1 4.1 1\'.2|4.1 3.1 1.1 4,.1 3,.4',pad:[1,1],big:'x.......|x...x...'},
    a:{shaku:'4.6 5.1 4.1|3.3 2.1 1.4|1.2 3.2 4.3 5.1|4.8',koto:'-.8|-.4 1.1 3.1 4.1 1\'.1|-.8|1\'.1 5.1 4.1 3.1 2.1 1.1 4,.2',pad:[1,1,3,1],big:'x.......|........|x.......|....x...'},
    a2:{shaku:'1\'.5 5.1 4.2|5.2 4.1 3.1 2.4|1.2 2.2 3.2 2.2|1.8',koto:'-.6 1.1 4.1|-.4 3.1 2.1 1.1 5,.1|-.8|4,.1 1.1 3.1 4.1 1\'.4',pad:[1,5,3,1],big:'x.......|x.......|x.......|x...x.x.'},
    b:{koto:'1.1 3.1 4.1 1\'.1 4.1 3.1 1.1 3.1|2.1 3.1 5.1 2\'.1 5.1 3.1 2.1 3.1|1.1 4.1 5.1 1\'.1 5.1 4.1 3.1 2.1|1.2 4,.2 1,.4',shaku:'-.8|-.4 5.2 4.2|1\'.6 5.2|4.8',pad:[1,5,3,1],mid:'x...x...|x...x...|x...x...|x.x.x.xx',big:'x.......|x.......|x.......|x.......'},
    a3:{shaku:'1\'.3 2\'.1 1\'.2 5.2|4.4 5.2 4.2|3.3 2.1 1.2 2.2|1.8',koto:'1.1 4.1 1\'.1 4.1 1.1 4.1 1\'.1 4.1|1.1 3.1 4.1 3.1 1.1 3.1 5.1 3.1|3,.1 1.1 3.1 1.1 5,.1 2.1 3.1 2.1|1.1 3.1 4.1 1\'.1 3\'.4',pad:[1,3,5,1],mid:'x...x.x.|x...x...|x...x.x.|x.......',big:'x...x...|x.......|x...x...|x.......'},
    c:{koto:'5.2 4.2 3.2 2.2|1.4 4,.4|3,.2 4,.2 1.4|1,.8',pad:[5,1,3,1],big:'x.......|........|........|x.......'}}},
  // 全国地図: 国を治める日々。琴の歌に、尺八が答える
  map:{bpm:84,beats:8,root:60,scale:'ritsu',form:['a','a2','b','a','c','c2','b2','d'],parts:{
    a:{koto:'1.2 2.1 3.1 4.2 3.1 2.1|4.2 5.1 4.1 3.4|2.2 3.1 4.1 3.2 2.1 1.1|2.4 5,.2 1.2',biwa:'1,.4 4,.4|3,.4 1,.4|2,.4 5,.4|5,.4 1,.4',pad:[1,3,5,1],tsu:'....x...|......x.|....x...|......x.'},
    a2:{koto:'1.2 2.1 3.1 4.2 5.2|1\'.2 5.1 4.1 5.4|4.2 3.1 2.1 3.2 2.1 5,.1|1.8',biwa:'1,.4 4,.4|3,.4 5,.4|2,.4 5,.4|1,.2 4,.2 1.4',pad:[1,3,5,1],tsu:'....x...|......x.|....x...|x.....x.'},
    b:{shaku:'5.3 1\'.1 5.2 4.2|3.6 4.2|5.3 4.1 3.2 2.2|3.8',koto:'1.1 3.1 5.1 3.1 1.1 3.1 5.1 3.1|1.1 3.1 4.1 3.1 1.1 3.1 4.1 3.1|2.1 3.1 5.1 3.1 2.1 3.1 5.1 3.1|1.1 3.1 4.1 1\'.1 4.1 3.1 1.2',pad:[5,3,2,3],tsu:'x.......|........|x.......|....x.x.'},
    c:{shaku:'1\'.4 2\'.2 1\'.2|5.3 4.1 5.4|4.2 5.1 4.1 3.2 2.2|1.4 2.4',koto:'1.2 4.2 3.2 4.2|5,.2 3.2 2.2 3.2|2.2 4.2 5,.2 2.2|1.2 3.2 5,.2 2.2',biwa:'1,.8|5,.8|2,.8|1,.4 5,.4',pad:[1,5,2,1],mid:'x.......|x.......|x.......|x...x...'},
    c2:{shaku:'1\'.4 2\'.2 3\'.2|2\'.3 1\'.1 5.4|4.2 5.2 1\'.2 5.2|1\'.8',koto:'1.1 4.1 1\'.1 4.1 1.1 4.1 1\'.1 4.1|5,.1 3.1 5.1 3.1 5,.1 3.1 5.1 3.1|2.1 4.1 5.1 4.1 2.1 4.1 5.1 4.1|1.1 3.1 4.1 1\'.1 3\'.4',biwa:'1,.8|5,.8|2,.8|1,.8',pad:[1,5,2,1],mid:'x...x...|x...x...|x...x...|x.......'},
    b2:{koto:'5.2 4.1 3.1 4.2 3.1 2.1|3.2 2.1 1.1 2.4|1.1 2.1 3.1 4.1 5.2 4.2|3.8',biwa:'5,.4 3,.4|1,.4 5,.4|4,.4 2,.4|3,.8',pad:[5,3,4,3],tsu:'....x...|......x.|....x...|x.......'},
    d:{koto:'2.2 3.2 2.2 5,.2|1.8|-.2 4,.1 5,.1 1.2 2.2|1.8',pad:[2,1,5,1],tsu:'........|....x...|........|x.......'}}},
  // 冬の地図: 雪に閉ざされた国。音数を減らす
  mapWinter:{bpm:62,beats:8,root:57,scale:'miyako',form:['a','b','a2','c'],parts:{
    a:{koto:'1\'.3 5.1 4.4|3.2 2.2 1.4|4,.2 1.2 3.4|2.8',pad:[1,3,1,5],tsu:'........|......x.|........|........'},
    b:{shaku:'4.6 5.2|4.4 3.4|2.3 3.1 2.2 1.2|1.8',koto:'-.8|-.4 1.1 3.1 4.2|-.8|1.2 3.2 4.4',pad:[1,3,5,1]},
    a2:{koto:'1\'.3 2\'.1 1\'.4|5.2 4.2 3.4|3.1 4.1 3.1 2.1 1.2 4,.2|1.8',biwa:'1,.8|3,.8|4,.8|1,.8',pad:[1,5,3,1],tsu:'x.......|........|......x.|........'},
    c:{shaku:'1\'.8|5.4 4.4|3.4 2.4|1.8',koto:'-.4 4.1 3.1 1.2|-.4 3.1 2.1 5,.2|-.4 2.1 1.1 4,.2|-.8',pad:[1,5,3,1]}}},
  // 野戦: 寄せ太鼓に三味線の刻み。後半は法螺と尺八が駆け上がる
  field:{bpm:138,beats:8,root:57,scale:'yo',form:['i','a','a','b','a2','c','c2','b2'],parts:{
    i:{big:'x.......|x...x...|x.x.x.x.|xxxxxxxx',mid:'....x...|..x...x.|.x.x.x.x|xxxxxxxx',horn:'1,.8|-.8|5,.8|-.8'},
    a:{shami:'1.1 1.1 3.1 1.1 4.1 1.1 3.1 1.1|1.1 1.1 3.1 4.1 5.1 4.1 3.1 1.1|5,.1 5,.1 2.1 5,.1 3.1 2.1 1.1 5,.1|1.1 3.1 4.1 3.1 1.2 1.2',shaku:'1\'.4 5.2 4.2|5.6 4.2|3.3 4.1 3.2 2.2|1.8',biwa:'1,.4 1,.4|1,.4 3,.4|5,.4 5,.4|1,.4 1,.4',big:'x...x...|x...x.x.|x...x...|x.x.x.xx',mid:'..x...x.|..x..x.x|..x...x.|.x.x.x.x',shime:'x.xxx.xx|x.xxx.xx|x.xxx.xx|xxxxx.xx'},
    b:{shaku:'4.2 5.1 1\'.1 2\'.4|1\'.2 5.2 4.4|3.2 4.1 5.1 1\'.2 5.2|4.8',shami:'3.1 3.1 4.1 3.1 5.1 4.1 3.1 4.1|1.1 1.1 3.1 1.1 4.1 3.1 1.1 3.1|2.1 2.1 3.1 2.1 5,.1 2.1 3.1 2.1|1.1 3.1 4.1 5.1 1\'.1 5.1 4.1 3.1',biwa:'3,.4 3,.4|1,.4 1,.4|2,.4 5,.4|1,.4 1,.4',big:'x...x...|x...x...|x...x...|x.xxx.xx',mid:'..x...x.|..x...x.|..x.x.x.|xxxxxxxx',shime:'x.xxx.xx|x.xxx.xx|x.xxx.xx|xxxxxxxx'},
    a2:{shami:'1\'.1 1\'.1 5.1 1\'.1 4.1 5.1 3.1 4.1|1.1 3.1 4.1 3.1 5.1 4.1 3.1 1.1|5,.1 1.1 2.1 3.1 4.1 3.1 2.1 1.1|1.2 1.1 1.1 1.4',horn:'1,.8|-.8|5,.6 -.2|1.8',biwa:'1,.4 1,.4|3,.4 1,.4|5,.4 5,.4|1,.8',big:'x..x..x.|x..x..x.|x..x..x.|x.......',mid:'.x..x..x|.x..x..x|.x..x..x|..xxxxxx',shime:'xxxxxxxx|xxxxxxxx|xxxxxxxx|x.......'},
    c:{shaku:'3\'.6 2\'.2|1\'.4 5.4|4.2 5.2 1\'.2 2\'.2|1\'.8',pad:[1,3,5,1],shami:'1.1 4.1 1.1 4.1 1.1 4.1 1.1 4.1|3.1 5.1 3.1 5.1 3.1 5.1 3.1 5.1|5,.1 2.1 5,.1 2.1 5,.1 2.1 5,.1 2.1|1.1 4.1 1.1 4.1 1.1 3.1 4.1 5.1',big:'x...x...|x...x...|x...x...|x...x.x.',mid:'..x...x.|..x...x.|..x...x.|..x.xxxx',shime:'x.x.x.x.|x.x.x.x.|x.x.x.x.|xxxxxxxx'},
    c2:{shaku:'3\'.3 4\'.1 3\'.2 2\'.2|1\'.2 2\'.2 1\'.2 5.2|4.2 5.2 4.2 3.2|1.8',pad:[1,3,5,1],horn:'1,.8|3,.8|5,.8|1,.8',shami:'1.1 4.1 1\'.1 4.1 1.1 4.1 1\'.1 4.1|3.1 5.1 2\'.1 5.1 3.1 5.1 2\'.1 5.1|5,.1 2.1 5.1 2.1 5,.1 2.1 5.1 2.1|1.2 1.2 1.4',big:'x...x...|x...x...|x...x...|x.x.x...',mid:'..x.x.x.|..x.x.x.|..x.x.x.|x.x.x...',shime:'xxxxxxxx|xxxxxxxx|xxxxxxxx|x.x.x...'},
    b2:{big:'x..x..x.|x..x..x.|x.x.x.x.|xxxxxxxx',mid:'.xx.xx.x|.xx.xx.x|.x.x.x.x|xxxxxxxx',shime:'x..x..x.|x..x..x.|xxxxxxxx|xxxxxxxx',shami:'-.8|1.1 1.1 3.1 1.1 4.1 3.1 1.1 5,.1|-.8|1.1 1.1 3.1 4.1 5.1 4.1 5.1 1\'.1'}}},
  // 攻城: 重い足取り。低い法螺と琵琶、都節の不穏な旋律
  siege:{bpm:92,beats:8,root:50,scale:'in2',form:['a','a2','b','c','a2','d'],parts:{
    a:{biwa:'1.2 1.1 2.1 1.2 5,.2|1.2 3.1 2.1 1.4|1.2 1.1 2.1 4.2 3.2|2.4 1.4',horn:'1,.8|-.8|1,.8|-.8',big:'x...x.x.|x...x...|x...x.x.|x.x.x...',mid:'......x.|..x.....|......x.|...x.xxx',pad:[1,1,3,2]},
    a2:{biwa:'1.2 1.1 2.1 1.2 5,.2|1.2 3.1 2.1 1.4|4.2 4.1 5.1 4.2 3.2|2.2 3.2 1.4',shaku:'4.4 5.4|4.3 3.1 2.4|1\'.4 5.2 4.2|2.4 1.4',big:'x...x.x.|x...x...|x...x.x.|x.x.x...',mid:'..x...x.|..x...x.|..x...x.|..x.xxxx',pad:[1,2,3,1]},
    b:{shami:'1\'.1 -.1 1\'.1 2\'.1 1\'.1 -.1 5.1 4.1|1\'.1 -.1 1\'.1 2\'.1 3\'.2 2\'.2|4.1 -.1 4.1 5.1 4.1 -.1 3.1 2.1|1.1 2.1 3.1 4.1 5.1 4.1 2.1 1.1',biwa:'1,.4 1,.4|1,.4 3,.4|4,.4 4,.4|2,.4 1,.4',big:'x..x..x.|x..x..x.|x..x..x.|x.x.xxxx',mid:'.x..x..x|.x..x..x|.x..x..x|xxxxxxxx',shime:'x.x.x.x.|x.x.x.x.|x.x.x.x.|xxxxxxxx'},
    c:{horn:'1,.6 -.2|2,.6 -.2|1,.6 -.2|4,.8',shaku:'-.4 1\'.2 2\'.2|1\'.4 5.4|-.4 4.2 5.2|4.8',pad:[1,2,1,4],big:'x.......|x.......|x.......|x...x...',mid:'....x...|....x...|....x...|x.xxx.xx'},
    d:{big:'x...x...|x.x.x.x.|x...x...|xxxxxxxx',mid:'..x...x.|.x.x.x.x|..x...x.|xxxxxxxx',bellp:'1.8|-.8|2.8|-.8',biwa:'1,.8|2,.8|1,.8|2,.4 1,.4'}}},
  // 海戦: 六拍子の艪の動きと寄せる波
  naval:{bpm:176,beats:6,root:55,scale:'yo',form:['a','a2','b','a','c','b2'],parts:{
    a:{shaku:'1.3 3.2 4.1|5.3 4.3|3.3 4.2 3.1|1.6',biwa:'1,.3 4,.3|1,.3 5,.3|3,.3 1,.3|5,.3 1,.3',big:'x.....|x.....|x.....|x..x..',mid:'...x..|...x.x|...x..|...xxx',sea:1},
    a2:{shaku:'1.3 3.2 4.1|5.3 1\'.3|5.2 4.1 3.2 2.1|1.6',koto:'1.1 3.1 4.1 1\'.1 4.1 3.1|1.1 3.1 5.1 1\'.1 5.1 3.1|5,.1 2.1 3.1 5.1 3.1 2.1|1.1 3.1 4.1 1\'.3',biwa:'1,.3 4,.3|3,.3 5,.3|5,.3 2,.3|1,.6',big:'x.....|x.....|x.....|x.....',mid:'...x..|...x.x|...x..|..xxxx',sea:1},
    b:{shami:'4.1 4.1 5.1 4.1 3.1 1.1|3.1 3.1 4.1 3.1 1.1 5,.1|1.1 1.1 3.1 4.1 3.1 4.1|5.2 4.1 5.3',shaku:'1\'.6|5.6|4.3 5.3|1\'.6',biwa:'1,.6|3,.6|1,.6|5,.6',big:'x..x..|x..x..|x..x..|x.xx.x',mid:'.xx.xx|.xx.xx|.xx.xx|xxxxxx',shime:'x.xx.x|x.xx.x|x.xx.x|xxxxxx'},
    c:{horn:'1,.6|-.6|5,.6|-.6',koto:'1.1 4.1 1\'.1 4.1 1.1 4.1|3.1 5.1 2\'.1 5.1 3.1 5.1|2.1 4.1 5.1 4.1 2.1 4.1|1.1 3.1 4.1 1\'.3',pad:[1,3,5,1],big:'x.....|......|x.....|...x..',sea:1},
    b2:{shaku:'3\'.3 2\'.2 1\'.1|2\'.3 5.3|1\'.2 5.1 4.2 3.1|1.6',shami:'1.1 4.1 4.1 1.1 4.1 4.1|3.1 5.1 5.1 3.1 5.1 5.1|5,.1 2.1 2.1 5,.1 2.1 2.1|1.3 1.3',biwa:'1,.6|3,.6|5,.6|1,.6',big:'x..x..|x..x..|x..x..|x..x..',mid:'.xx.xx|.xx.xx|.xx.xx|.xx...',shime:'xxxxxx|xxxxxx|xxxxxx|x..x..'}}},
  // 出来事: 物語の節目。鐘と琴、笙のうねり
  event:{bpm:76,beats:8,root:59,scale:'miyako',form:['a','b','a2','b2'],parts:{
    a:{bellp:'1.8|-.8|5,.8|-.8',koto:'1.1 3.1 4.1 1\'.1 2\'.4|1\'.1 5.1 4.1 3.1 4.4|5,.1 2.1 3.1 5.1 2\'.4|1\'.1 4.1 3.1 2.1 1.4',pad:[1,3,5,1],big:'x.......|........|x.......|......x.'},
    b:{shaku:'1\'.4 2\'.2 1\'.2|5.2 4.2 5.4|4.3 3.1 2.2 3.2|1.8',biwa:'1,.4 3,.4|5,.4 3,.4|4,.4 2,.4|1,.8',pad:[1,5,3,1],mid:'x.......|x.......|x.......|x...x.x.',big:'x...x...|x...x...|x...x...|x.......'},
    a2:{bellp:'1.8|-.8|3.8|-.8',koto:'1.1 4.1 1\'.1 4.1 3\'.2 2\'.2|1\'.1 3.1 4.1 5.1 4.4|3.1 5.1 2\'.1 5.1 3\'.2 1\'.2|5.1 4.1 3.1 2.1 1.4',shaku:'-.8|-.4 4.4|-.8|-.4 1\'.4',pad:[1,3,5,1],big:'x.......|....x...|x.......|....x...'},
    b2:{shaku:'3\'.4 2\'.4|1\'.4 5.4|4.2 5.2 4.2 2.2|1.8',koto:'1.1 3.1 5.1 3\'.1 5.1 3.1 1.1 3.1|1.1 4.1 1\'.1 4.1 5,.1 3.1 5.1 3.1|2.1 4.1 5.1 4.1 2.1 3.1 5.1 3.1|1.8',pad:[3,1,5,1],mid:'x...x...|x...x...|x...x...|x.......',big:'x.......|x.......|x.......|x.......'}}},
  // 勝鬨
  victory:{bpm:120,beats:8,root:60,scale:'yo',form:['a','b','a','c'],parts:{
    a:{horn:'1.2 1.2 5.4|1\'.8|1.2 3.2 4.4|5.8',shaku:'1\'.2 1\'.1 2\'.1 3\'.4|2\'.2 1\'.2 5.4|4.2 5.2 1\'.2 2\'.2|1\'.8',shami:'1.1 3.1 4.1 3.1 1.1 3.1 4.1 3.1|3.1 5.1 1\'.1 5.1 3.1 5.1 1\'.1 5.1|5,.1 2.1 3.1 2.1 5,.1 2.1 3.1 2.1|1.1 3.1 4.1 5.1 1\'.4',big:'x...x...|x...x...|x...x...|x.x.x...',mid:'..x...x.|..x...x.|..x...x.|..xxxxxx',pad:[1,3,5,1]},
    b:{shaku:'4.2 5.1 4.1 3.2 1.2|3.2 4.2 5.4|1\'.2 2\'.1 1\'.1 5.2 4.2|5.8',koto:'1.1 3.1 4.1 1\'.1 1.1 3.1 4.1 1\'.1|3.1 4.1 5.1 3\'.1 3.1 4.1 5.1 3\'.1|1.1 4.1 5.1 1\'.1 1.1 4.1 5.1 1\'.1|5,.1 2.1 5.1 2\'.1 5\'.4',mid:'x...x...|x...x...|x...x...|x.x.x.x.',shime:'x.xxx.xx|x.xxx.xx|x.xxx.xx|xxxxxxxx',pad:[1,3,1,5]},
    c:{horn:'1.8|5.8|1.8|1.8',big:'x.x.x...|x.x.x...|xxxxxxxx|x.......',mid:'.x.x.x..|.x.x.x..|xxxxxxxx|x.......',bellp:'1.8|-.8|5.8|1\'.8'}}},
  // 敗走
  defeat:{bpm:58,beats:8,root:55,scale:'miyako',form:['a','b'],parts:{
    a:{biwa:'1.3 2.1 1.4|5,.2 4,.2 3,.4|4,.2 5,.1 4,.1 2,.4|1,.8',shaku:'-.4 5.4|4.6 3.2|2.3 3.1 2.4|1.8',pad:[1,3,2,1],big:'x.......|........|x.......|........'},
    b:{shaku:'1\'.5 5.1 4.2|5.3 4.1 3.4|2.2 3.2 2.2 1.2|1.8',koto:'-.8|-.4 3.1 2.1 1.2|-.8|4,.2 1.2 1,.4',bellp:'1,.8|-.8|2,.8|-.8',pad:[1,5,2,1]}}},
};
const INST={koto:[12,.62,-.25],shami:[0,.42,.3],biwa:[0,.6,-.1],shaku:[12,.19,.12],horn:[0,.11,0]};
function parse(seq){ // "1.2 3'.1|…" → 小節ごとの [位置,度,長さ]
  return seq.split('|').map(bar=>{ let p=0; const o=[]; bar.trim().split(/\s+/).forEach(tk=>{ const m=tk.match(/^(-|\d)([',]*)\.(\d+)$/); if (!m) throw new Error('楽譜: '+tk); const L=+m[3]; if (m[1]!=='-') o.push([p,+m[1],(m[2].match(/'/g)||[]).length-(m[2].match(/,/g)||[]).length,L]); p+=L; }); o.len=p; return o; });
}
const cache={};
function song(name){
  if (cache[name]) return cache[name];
  const s=SONGS[name], parts={};
  for (const k in s.parts){ const src=s.parts[k], q={}; let bars=0;
    for (const i in src){ const v=src[i]; q[i]=(typeof v==='string' && INST[i]||i==='bellp')?parse(v):typeof v==='string'?v.split('|'):v; if (Array.isArray(q[i])) bars=Math.max(bars,q[i].length); }
    q.bars=bars; parts[k]=q; }
  return cache[name]=Object.assign({},s,{parsed:parts});
}
/* ---- 演奏 ---- */
const BGM={
  mood:'title', _playing:'', _timer:null, _t:0, _step:0, _bar:0, _sec:0, _once:null,
  get enabled(){ return mode==='all'; }, get mode(){ return mode; }, songs:SONGS,
  ensure(){ return boot(); },
  start(){ if (this._timer || !boot()) return; this._reset(); this._timer=setInterval(()=>this._pump(),60); },
  _reset(){ this._playing=this.mood; this._step=0; this._bar=0; this._sec=0; this._t=ac?ac.currentTime+.12:0; },
  setMood(m){
    if (!SONGS[m]) m='map';
    if (this.mood===m) return; this.mood=m;
    if (!ac || !this._timer) return;
    // 前の曲を短く引いてから次へ（ぶつ切りにしない）
    const now=ac.currentTime; bus.gain.cancelScheduledValues(now); bus.gain.setValueAtTime(bus.gain.value,now); bus.gain.linearRampToValueAtTime(.0001,now+.55);
    if (mode==='all'){ bus.gain.setValueAtTime(.0001,now+.75); bus.gain.linearRampToValueAtTime(1,now+1.1); }
    this._reset(); this._t=now+.8;
  },
  _pump(){
    if (!ac || ac.state!=='running' || mode!=='all' || document.hidden){ if (ac) this._t=Math.max(this._t,ac.currentTime+.15); return; }
    const s=song(this._playing), sp=60/s.bpm/2;
    if (this._t<ac.currentTime-.05) this._t=ac.currentTime+.05;
    while (this._t<ac.currentTime+.32){ this._play(s,this._t,sp); this._t+=sp; }
  },
  _play(s,t,sp){
    const P=s.parsed[s.form[this._sec]], b=this._bar, k=this._step, sc=SCALE[s.scale], hum=()=>rnd(0,.012);
    const pitch=(d,o)=>s.root+sc[d-1]+12*o;
    for (const i in INST) if (P[i]&&P[i][b]) for (const [p,d,o,L] of P[i][b]) if (p===k){
      const [oct,vol,pn]=INST[i], m=pitch(d,o)+oct;
      if (i==='shaku') shaku(m,t+hum(),L*sp*.97,vol,pn,s.bpm<90);
      else if (i==='horn') horn(m-(m>62?12:0),t,L*sp,vol,bus);
      else pluck(i,m,t+hum(),vol*(k%4===0?1:.8),pn);
    }
    if (P.bellp&&P.bellp[b]) for (const [p,d,o] of P.bellp[b]) if (p===k) bell(pitch(d,o)+12,t,.05,bus);
    if (P.pad && k===0){ const d=P.pad[b%P.pad.length], r=pitch(d,0); pad([r-12,r-5,r],t,s.beats*sp,.085); }
    const hit=(n,f)=>{ const row=P[n]&&P[n][b]; if (row&&row[k]==='x') f(k%4===0?1:.72); };
    hit('big',v=>drum(t,.62*v,2,bus)); hit('mid',v=>drum(t,.34*v,1,bus)); hit('shime',v=>drum(t,.10*v,0,bus)); hit('tsu',v=>tsuzumi(t,.17*v));
    if (P.sea && k===0 && b%2===0) wash(t,s.beats*sp*2,.05,240,900,bus);
    if (++this._step>=s.beats){ this._step=0; if (++this._bar>=P.bars){ this._bar=0; this._sec=(this._sec+1)%s.form.length; } }
  },
  setMode(m){
    mode=m; try{ localStorage.setItem(KEY,m==='all'?'1':m==='sfx'?'sfx':'0'); }catch(_){}
    if (ac){ const n=ac.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setTargetAtTime(m==='all'?1:0,n,.08); sfxBus.gain.setTargetAtTime(m==='off'?0:1,n,.03); }
    this.paint();
  },
  setEnabled(on){ this.setMode(on?'all':'off'); },
  toggle(){ boot(); this.setMode(mode==='all'?'sfx':mode==='sfx'?'off':'all'); if (mode==='all') this.start(); },
  paint(){ const b=document.getElementById('bgmToggle'); if (!b) return; const L={all:['♪','音: 曲と効果音 / Music + effects'],sfx:['効','音: 効果音だけ / Effects only'],off:['🔇','音: なし / Muted']}[mode]; b.textContent=L[0]; b.title=L[1]; b.setAttribute('aria-label',L[1]); b.classList.toggle('off',mode==='off'); },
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
const FX={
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
  ambush(t,v,d){ cry(t,.32*v,.8,d,12); [0,.12,.24].forEach(o=>drum(t+o,.45*v,1,d,true)); },
  drums(t,v,d){ [0,.22,.44,.55,.66].forEach((o,i)=>drum(t+o,(i===4?.8:.5)*v,i===4?2:1,d,true)); },
  march(t,v,d){ for (let i=0;i<6;i++) burst(t+i*.075,.24*v,'lowpass',640,220,.05,d,.05); },
  gallop(t,v,d){ for (let i=0;i<9;i++) hoof(t+i*.07+(i%3)*.012,.42*v,d); },
  oar(t,v,d){ wash(t,.6,.2*v,300,1300,d,true); },
  horagai(t,v,d){ horn(50,t,1.15,.32*v,d,true); horn(57,t+1.05,1.7,.34*v,d,true); },
  start(t,v,d){ FX.horagai(t,v,d); FX.drums(t+1.9,v,d); cry(t+2.3,.34*v,1.5,d,16); },
  victory(t,v,d){ [0,.95,1.9].forEach((o,i)=>{ cry(t+o,.34*v,.62,d,16); drum(t+o,.6*v,2,d,true); }); horn(57,t,1.4,.2*v,d,true); },
  defeat(t,v,d){ bell(43,t,.28*v,d,true); horn(45,t+.2,2.2,.18*v,d,true); },
  bell(t,v,d){ bell(50,t,.24*v,d,true); },
  paper(t,v,d){ burst(t,.18*v,'bandpass',2500,4200,.16,d,.1); drum(t+.05,.2*v,1,d,true); },
  advice(t,v,d){ [74,79].forEach((m,i)=>{ const s=ac.createBufferSource(); s.buffer=pluckBuffer(m,'koto'); const g=ac.createGain(); g.gain.value=.3*v; s.connect(g); g.connect(d); send(g,.4,true); s.start(t+i*.12); }); },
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
    const now=ac.currentTime+(o.delay||0); if (Math.abs(now-(lastAt[name]??-9))<(o.gap??.12)) return false;
    recent=recent.filter(x=>ac.currentTime-x<.5); if (recent.filter(x=>Math.abs(now-x)<.4).length>=4) return false;
    lastAt[name]=now; recent.push(now);
    const g=ac.createGain(); g.gain.value=1; g.connect(pan(sfxBus,o.pan||0)); FX[name](now+.01,o.vol??1,g);
    // 大きな音のあいだ、曲をすこし下げて聞き取りやすくする
    if (mode==='all'){ const b=out&&bus; b.gain.cancelScheduledValues(now); b.gain.setTargetAtTime(.55,now,.03); b.gain.setTargetAtTime(1,now+.5,.35); }
    return true;
  }
};
['pointerdown','keydown','touchend'].forEach(e=>window.addEventListener(e,()=>{ if (ac && ac.state==='suspended') ac.resume().catch(()=>{}); },{passive:true}));
document.addEventListener('DOMContentLoaded',()=>BGM.paint());
window.SengokuBGM=BGM; window.SengokuSFX=SFX;
})();
