// オーケストラの描画（VSCO 2 CE / CC0 の実演サンプル＋撥弦の合成）
export const SR=44100;
let seed=7;export const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};export const reseed=n=>{seed=n;};
const NM={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export const midi=s=>{const m=/^([A-G])([#b]?)(-?\d)$/.exec(s);if(!m)throw Error('note '+s);return NM[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)+12*(+m[3]+1);};
const INST={
 vn:{re:/Violin Section__susVib/,g:.62,pan:-.42,wet:.5,w:.22,atk:.07,rel:.28,skip:.75,det:7},
 vnT:{re:/Violin Section__Trem/,g:.5,pan:-.4,wet:.5,w:.2,atk:.05,rel:.25,skip:.1,det:6},
 vnS:{re:/Violin Section__Spic/,g:.62,pan:-.4,wet:.35,w:.15,atk:.004,rel:.12,skip:0,short:1},
 va:{re:/Viola Section__susvib/,g:.5,pan:.12,wet:.45,w:.15,atk:.06,rel:.3,skip:.6,det:5},
 vaS:{re:/Viola Section__spic/,g:.55,pan:.1,wet:.35,atk:.004,rel:.12,short:1},
 vc:{re:/Cello Section__susvib/,g:.62,pan:.38,wet:.42,atk:.05,rel:.3,skip:.5,det:4},
 vcS:{re:/Cello Section__spic/,g:.75,pan:.35,wet:.3,atk:.004,rel:.14,short:1},
 cb:{re:/Contrabass__SusVib/,g:.62,pan:.45,wet:.3,atk:.06,rel:.3,skip:.4},
 cbS:{re:/Contrabass__Spic/,g:.8,pan:.42,wet:.25,atk:.004,rel:.15,short:1},
 hn:{re:/F Horn__sus__.*_v2_/,g:.72,pan:-.18,wet:.6,atk:.02,rel:.3,skip:.2,w:.12,det:5},
 hnF:{re:/F Horn__sus__.*(_v3_|D4_v1|F4_v1|G1_v2|D#1_v2|A#1_v2)/,g:.85,pan:-.18,wet:.6,atk:.012,rel:.3,skip:0,w:.16,det:7},
 tb:{re:/Tenor Trombone/,g:.6,pan:.25,wet:.5,atk:.02,rel:.22,skip:.3,w:.1,det:5},
 tu:{re:/Tuba/,g:.62,pan:.3,wet:.45,atk:.02,rel:.22,skip:.3},
 tp:{re:/Trumpet/,g:.55,pan:.1,wet:.55,atk:.01,rel:.2,skip:0,w:.12,det:5},
 fl:{re:/Flute/,g:.55,pan:-.1,wet:.62,atk:.05,rel:.25,skip:.6},
 ob:{re:/Oboe/,g:.45,pan:.06,wet:.55,atk:.03,rel:.22,skip:.4},
 hp:{re:/Harp/,g:.7,pan:-.55,wet:.45,atk:.001,rel:.9,pl:1,o:0},
};
const DR={bd:/bdrum_ff_1/,bdF:/bdrum_fff_1/,bdS:/bdrum_mp_1/,tk:/LargeMallet_hit_ff_1/,tk2:/LargeMallet_hit_ff_2/,tkM:/LargeMallet_hit_f_1/,tkS:/LargeMallet_hit_mf_1/,rim:/rimshot_1/,rim2:/rimshot_3/,te:/tenor_ff_1/,te2:/tenor_ff_2/,teS:/tenor_mf_1/,cy:/crash_hit_fff_loose/,cyM:/crash_hit_ff_loose/,cyT:/crash_hit_ff_tight/,sw:/softmall_roll2_cresc/,gg:/gong_hit_f\./,ggS:/gong_hit_mf_2/,ggR:/gong_scrape_3/,cyH:/susp_hit_metal/,w0:/slitdrum0/,w1:/slitdrum1/,w2:/slitdrum2/,w3:/slitdrum3/};
const DG={bd:1.1,bdF:1.25,bdS:.7,tk:.95,tk2:.95,tkM:.75,tkS:.5,rim:.4,rim2:.45,te:.55,te2:.55,teS:.35,cy:.5,cyM:.42,cyT:.35,sw:.4,gg:.7,ggS:.5,ggR:.4,cyH:.3,w0:.4,w1:.4,w2:.4,w3:.4};
const DP={tk:-.15,tk2:.2,tkM:-.05,tkS:.05,rim:.3,rim2:-.3,te:.35,te2:.3,teS:.33,cy:.15,cyM:-.2,gg:.3,ggS:.3,w0:-.4,w1:-.2,w2:.2,w3:.4};
const cache=new Map();let ANA;
export async function init(){ANA=await(await fetch('/work/ana.json')).json();for(const k in INST){const I=INST[k];I.s=ANA.filter(a=>'nm'in a&&I.re.test(a.f)).map(a=>({...a,m:a.nm+(I.o??12)}));if(!I.s.length)throw Error('no samples '+k);}}
const dctx=globalThis.OfflineAudioContext?new OfflineAudioContext(2,SR,SR):null;
export async function buf(f){if(!cache.has(f))cache.set(f,(async()=>dctx.decodeAudioData(await(await fetch('/vsco/'+encodeURIComponent(f))).arrayBuffer()))());return cache.get(f);}
export const smp=re=>{const a=ANA.find(a=>re.test(a.f));if(!a)throw Error(re);return a;};
export function impulse(ctx,len=3,dec=2.6,bright=5200){const n=len*SR|0,b=ctx.createBuffer(2,n,SR);for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=0;i<n;i++){const t=i/SR;const k=Math.exp(-2*Math.PI*(bright*Math.exp(-t*1.1)+500)/SR);lp=lp*k+(rnd()*2-1)*(1-k);d[i]=lp*Math.exp(-t*6.9/dec)*Math.min(1,t/.012);}for(const[t,g]of[[.013,.5],[.021,.42],[.034,.36],[.047,.3],[.066,.22]])d[(t+(c?.004:0))*SR|0]+=g*.35;let e=0;for(const x of d)e+=x*x;const s=.9/Math.sqrt(e);for(let i=0;i<n;i++)d[i]*=s;}return b;}
// 撥弦（琵琶・箏の音色）
const ksC=new Map();
function pluck(ctx,m,kind){const key=m+kind;if(ksC.has(key))return ksC.get(key);const f=440*2**((m-69)/12),P=SR/f-.5,L=Math.floor(P),fr=P-L,n=SR*(kind==='pipa'?1.6:3.2)|0,b=ctx.createBuffer(1,n,SR),d=b.getChannelData(0),x=new Float32Array(L+2);let lp=0;const br=kind==='pipa'?.85:.55;for(let i=0;i<=L+1;i++){lp+=((rnd()*2-1)-lp)*br;x[i]=lp;}const pk=Math.floor(L*(kind==='pipa'?.12:.2));const e=x.slice();for(let i=0;i<=L+1;i++)x[i]=e[i]-e[(i+pk)%(L+1)]*.9;
 const dl=x.slice(0,L+1);let p=0,prev=0,g=Math.pow(.001,1/(f*(kind==='pipa'?1.5:3.6)));for(let i=0;i<n;i++){const a=dl[p],nx=dl[(p+1)%(L+1)];const o=a*(1-fr)+nx*fr;const y=(kind==='pipa'?.62:.56)*o+(kind==='pipa'?.38:.44)*prev;prev=o;d[i]=o;dl[p]=y*g;p=(p+1)%(L+1);}
 let pkv=0;for(const v of d)pkv=Math.max(pkv,Math.abs(v));for(let i=0;i<n;i++)d[i]=d[i]/pkv*.8;for(let i=0;i<60;i++)d[i]*=i/60;ksC.set(key,b);return b;}
export class Score{
 constructor(bpm){this.b=60/bpm;this.ev=[];}
 n(i,beat,dur,m,v=.7,o={}){this.ev.push({i,t:beat*this.b,d:dur*this.b,m:typeof m==='string'?midi(m):m,v,...o});return this;}
 // "D4:1.5 F4:.5 r:1"  tr=移調
 mel(i,beat,str,v=.7,{tr=0,oct=0,leg=1.04,cres=0}={}){const T=str.trim().split(/\s+/);let b=beat,k=0;for(const x of T){const[p,d]=x.split(':');const D=+d;if(p!=='r'){for(const q of p.split('+'))this.n(i,b,D*leg,midi(q)+tr+oct*12,v*(1+cres*k/T.length));}b+=D;k++;}return b;}
 d(k,beat,v=.8,o={}){this.ev.push({k,t:beat*this.b,v,...o});return this;}
 // 打楽器の譜面: x強 o中 .休 （1文字=step拍）
 pat(k,beat,str,step=.5,v=.8){[...str.replace(/[ |]/g,'')].forEach((c,j)=>{const g={X:1.15,x:.9,o:.62,'-':.38}[c];if(g)this.d(Array.isArray(k)?k[j%k.length]:k,beat+j*step,v*g);});return this;}
 timp(beat,m,v=.8){this.ev.push({k:'timp',m:typeof m==='string'?midi(m):m,t:beat*this.b,v});return this;}
 roll(beat,dur,m,v0,v1){this.ev.push({k:'roll',m:typeof m==='string'?midi(m):m,t:beat*this.b,d:dur*this.b,v0,v1});return this;}
}
const CH={'':[0,4,7],m:[0,3,7],sus:[0,5,7],7:[0,4,7,10],m7:[0,3,7,10],maj7:[0,4,7,11],add9:[0,4,7,14],dim:[0,3,6],5:[0,7]};
export const chord=n=>{const m=/^([A-G][#b]?)([a-z0-9]*)(?:\/([A-G][#b]?))?$/.exec(n);const r=midi(m[1]+'0')%12;return{r,pcs:CH[m[2]].map(x=>(x+r)%12),bass:m[3]?midi(m[3]+'0')%12:r};};
const near=(pc,c)=>{let m=c-6;while(((m%12)+12)%12!==pc)m++;return m;};
// 弦の和音（声部がなめらかにつながる）
export function pad(s,beat,prog,v,{parts=['vn','vn','va','vc'],ctr=[72,67,60,53],bass='cb',len=4}={}){let last=ctr.slice();let b=beat;for(const it of prog){const[nm,l]=Array.isArray(it)?it:[it,len];const c=chord(nm);const used=new Set();parts.forEach((p,j)=>{let best=null;for(const pc of c.pcs){let m=near(pc,Math.round((last[j]+ctr[j])/2));const cost=Math.abs(m-last[j])+(used.has(pc)?4:0);if(best===null||cost<best[1])best=[m,cost,pc];}used.add(best[2]);last[j]=best[0];s.n(p,b,l*1.05,best[0],v);});if(bass){const m=near(c.bass,40);s.n(bass,b,l*1.03,m<33?m+12:m,v*1.05);}b+=l;}return b;}
export async function render(s,dur,{loop=false,gain=1,ir=2.7,bright=5200,wet=1}={}){
 const tail=loop?4:0,N=Math.ceil((dur+tail)*SR),ctx=new OfflineAudioContext(2,N,SR);reseed(11);
 const mix=ctx.createGain(),rv=ctx.createConvolver();rv.normalize=false;rv.buffer=impulse(ctx,3.4,ir,bright);const rg=ctx.createGain();rg.gain.value=.62*wet;const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=170;rv.connect(hp).connect(rg).connect(mix);
 const lo=ctx.createBiquadFilter();lo.type='lowshelf';lo.frequency.value=110;lo.gain.value=-1.5;const pr=ctx.createBiquadFilter();pr.type='highshelf';pr.frequency.value=3600;pr.gain.value=5;mix.connect(lo).connect(pr).connect(ctx.destination);
 const bus={};const B=(pan,w)=>{const k=pan.toFixed(2)+w;if(!bus[k]){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));const g=ctx.createGain();g.gain.value=w;p.connect(mix);p.connect(g).connect(rv);bus[k]=p;}return bus[k];};
 const play=async(a,t,o)=>{const b=await buf(a.f);const src=ctx.createBufferSource();src.buffer=b;src.playbackRate.value=o.rate||1;const g=ctx.createGain();const G=o.g;t=Math.max(0,t);
  if(o.d){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(G,t+o.atk);const e=t+Math.max(o.d,o.atk+.02);if(o.sw){g.gain.linearRampToValueAtTime(G*1.18,t+(e-t)*.5);}g.gain.setValueAtTime(G,e);g.gain.setTargetAtTime(0,e,o.rel/3);src.start(t,o.off);src.stop(e+o.rel*2.2);}
  else{g.gain.value=G;src.start(t,o.off);if(o.stop)src.stop(t+o.stop);}
  src.connect(g).connect(B(o.pan,o.wet));};
 const jobs=[];
 for(const e of s.ev){
  if(e.k==='timp'){const lo=e.m<=43,a=smp(lo?/Timpani1_Hit/:/Timpani2_Hit/),base=lo?41.46:46.81;jobs.push(play(a,e.t,{g:e.v*.62*(.057/a.rms)*3.4,off:a.on,rate:2**((e.m-base)/12),pan:.05,wet:.45,stop:4}));continue;}
  if(e.k==='roll'){const a=smp(/Timpani1_Roll/);const b=await buf(a.f);const src=ctx.createBufferSource();src.buffer=b;src.playbackRate.value=2**((e.m-41.91)/12);const g=ctx.createGain();const q=.13/a.rms;g.gain.setValueAtTime(e.v0*q,e.t);g.gain.linearRampToValueAtTime(e.v1*q,e.t+e.d);g.gain.setTargetAtTime(0,e.t+e.d,.12);src.start(e.t,.4);src.stop(e.t+e.d+.7);src.connect(g).connect(B(.05,.45));continue;}
  if(e.k){const a=smp(DR[e.k]);let off=a.on,t=e.t+(rnd()-.5)*.008;const o={g:e.v*DG[e.k]*(.19/Math.max(a.rms,.02))*.55,off,pan:DP[e.k]||0,wet:.42,rate:(e.rate||1)*(1+(rnd()-.5)*.03)};if(e.k==='sw'){o.off=Math.max(0,a.on+2.5-(e.lead||2.5));t=e.t-(e.lead||2.5);if(t<0){o.off-=t;t=0;}o.stop=(e.lead||2.5)+1.6;}if(e.k==='gg')o.stop=9;jobs.push(play(a,t,o));continue;}
  if(e.i==='pipa'||e.i==='koto'){const tremo=e.i==='pipa'&&e.d>.55&&!e.dry;const list=[];if(tremo){const r=.075;for(let q=0;q<e.d*.92;q+=r)list.push([q,(.55+.45*Math.sin(Math.min(1,q/e.d)*Math.PI))*(q?.62:1)]);}else list.push([0,1]);
   for(const[q,k]of list){const src=ctx.createBufferSource();src.buffer=pluck(ctx,e.m,e.i);const g=ctx.createGain();const G=e.v*(e.i==='pipa'?.23:.3)*k*(.94+rnd()*.12);const t=e.t+q+rnd()*.006;g.gain.setValueAtTime(G,t);if(tremo&&q<e.d*.92-.08)g.gain.setTargetAtTime(0,t+.09,.05);src.connect(g).connect(B(e.i==='pipa'?.3:-.5,.4));src.start(t);}continue;}
  const I=INST[e.i];if(!I)throw Error('inst '+e.i);let a=I.s.reduce((p,c)=>Math.abs(c.m-e.m)<Math.abs(p.m-e.m)?c:p);const dt=Math.abs(a.m-e.m);if(dt>7)console.log('far',e.i,e.m,a.m);
  const G=e.v*I.g*(.1/a.rms)*.62*(.96+rnd()*.08),t=e.t+(rnd()-.4)*(I.short?.008:.014);const slow=I.skip?a.on+Math.min(a.at,.9)*I.skip:a.on;
  const det=I.det?[-I.det,I.det]:[0];det.forEach((c,j)=>jobs.push(play(a,t+j*.009,{g:G/Math.sqrt(det.length),off:slow+j*.03,rate:2**((e.m-a.m-a.cent/100+c/100)/12),d:I.pl?Math.max(e.d,.8)+1.2:I.short?Math.min(e.d,.42):e.d,atk:e.atk??I.atk,rel:I.rel,sw:!I.short&&!I.pl&&e.d>1.2,pan:I.pan+(j?1:-1)*(I.w||0)*(det.length>1?1:0),wet:I.wet})));
 }
 await Promise.all(jobs);const out=await ctx.startRendering();
 const n=dur*SR|0,ch=[0,1].map(c=>{const d=out.getChannelData(c);const r=new Float32Array(n);r.set(d.subarray(0,n));if(loop)for(let i=n;i<d.length;i++)r[i-n]+=d[i];return r;});
 if(!loop)for(const c of ch)for(let i=0;i<SR*.7;i++)c[n-1-i]*=Math.min(1,i/(SR*.7))**1.2;return master(ch,gain,loop);}
export function master(ch,gain=1,loop){// 目標音量→先読みリミッター
 const n=ch[0].length,w=SR*.4|0;const rs=[];for(let i=0;i+w<=n;i+=w){let e=0;for(let j=i;j<i+w;j+=2)e+=ch[0][j]**2+ch[1][j]**2;rs.push(e/w);}rs.sort((a,b)=>b-a);const top=rs.slice(0,Math.max(1,rs.length*.35|0));const L=Math.sqrt(top.reduce((a,b)=>a+b,0)/top.length);const g=.2/L*gain;
 const pk=new Float32Array(n);for(let i=0;i<n;i++)pk[i]=Math.max(Math.abs(ch[0][i]),Math.abs(ch[1][i]))*g;const lim=.89,la=SR*.004|0;let env=1;const G=new Float32Array(n);const q=[];// sliding max
 for(let i=0;i<n+la;i++){if(i<n){while(q.length&&pk[q[q.length-1]]<=pk[i])q.pop();q.push(i);}const j=i-la;if(j>=0){while(q[0]<j)q.shift();const m=pk[q[0]]||0;const tgt=m>lim?lim/m:1;env=tgt<env?env+(tgt-env)*.03:env+(tgt-env)*.00012;G[j]=env;}}
 let mx=0;for(const c of ch)for(let i=0;i<n;i++){let y=c[i]*g*G[i];if(Math.abs(y)>.8){const s=Math.sign(y);y=s*(.8+.19*Math.tanh((Math.abs(y)-.8)/.19));}c[i]=y;mx=Math.max(mx,Math.abs(y));}
 return ch;}
export function wav(ch){const n=ch[0].length,b=new ArrayBuffer(44+n*4),v=new DataView(b);const s=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));s(0,'RIFF');v.setUint32(4,36+n*4,true);s(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,SR,true);v.setUint32(28,SR*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n*4,true);let o=44;for(let i=0;i<n;i++)for(let c=0;c<2;c++){v.setInt16(o,Math.max(-1,Math.min(1,ch[c][i]))*32767,true);o+=2;}return b;}
