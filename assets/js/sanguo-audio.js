/*
 * 三国志・天下三分 — 音楽と効果音（assets/sanguo/audio/*.m4a）
 *
 * 曲はあらかじめ合奏として録音したファイル。ループ曲は [末尾0.1秒][本体 L 秒][頭0.3秒] の形で入っており、
 * loopStart=0.1 / loopEnd=0.1+L で回すと、圧縮で生じる端の無音を踏まずに継ぎ目なくつながる。
 * 効果音は1本に並べたファイルを切り出して鳴らす。先頭0.1秒の目印の音を探し、端末ごとの復号の遅れを補正する。
 * 音が出せない端末でもゲームは止めない（理由は errors に残す）。
 */
window.SanguoAudio=(()=>{
  'use strict';
  const DIR='assets/sanguo/audio/',V='?v=1',KEY='sanguo_audio_v1';
  const SFX={"marker": 0.1, "s": {"sword1": [0.25, 0.589], "sword2": [0.959, 0.61], "sword3": [1.688, 0.586], "melee": [2.394, 1.566], "slash": [4.08, 0.602], "whoosh": [4.802, 0.37], "guard": [5.293, 0.455], "arrows": [5.868, 1.549], "charge": [7.537, 2.414], "march": [10.071, 1.537], "horse": [11.728, 1.597], "cry": [13.445, 2.805], "cheer": [16.37, 2.896], "drum": [19.387, 1.344], "drums": [20.85, 2.334], "gong": [23.304, 3.594], "horn": [27.018, 3.207], "fire": [30.346, 2.586], "ram": [33.051, 1.419], "collapse": [34.59, 2.902], "thunder": [37.612, 3.228], "water": [40.96, 2.416], "ambush": [43.496, 1.842], "confuse": [45.458, 1.836], "rally": [47.414, 2.203], "rout": [49.737, 2.282], "duel": [52.139, 2.402], "crit": [54.66, 1.374], "levy": [56.154, 0.883], "click": [57.157, 0.147], "ok": [57.424, 0.958], "open": [58.502, 1.229], "gain": [59.852, 1.65], "bad": [61.621, 1.199], "turn": [62.94, 1.219]}};
  const BGM={theme:123,map:129.72973,battle:78.85712,duel:55.3846,elegy:107.58619};   // ループの長さ（秒）
  const TITLE={theme:['乱世の幕開け','Dawn of Chaos'],map:['州郡経略','Ruling the Provinces'],battle:['干戈交わる','Clash of Arms'],duel:['城塁を抜け','Storm the Walls'],elegy:['落日の挽歌','Elegy at Sunset']};
  const errors=[],bufs={},set=load();
  let ac=null,master,busB,busS,cur=null,want=null,muted=false,duck=1,sfxBuf=null,sfxOff=0,sfxP=null,nPlayed=0,last={};
  function load(){const d={bgm:.6,sfx:.8};try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');['bgm','sfx'].forEach(k=>{if(typeof o[k]==='number'&&o[k]>=0&&o[k]<=1)d[k]=o[k];});}catch(e){}return d;}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(set));}catch(e){}}
  function fail(w,e){errors.push(w+': '+(e&&e.message||e));}
  function ctx(){
    if(ac)return ac;
    try{
      ac=new (window.AudioContext||window.webkitAudioContext)();
      master=ac.createGain();
      const lim=ac.createDynamicsCompressor();lim.threshold.value=-8;lim.knee.value=6;lim.ratio.value=8;lim.attack.value=.004;lim.release.value=.2;
      busB=ac.createGain();busS=ac.createGain();busB.connect(master);busS.connect(master);master.connect(lim);lim.connect(ac.destination);
      api.tap=ac.createAnalyser();lim.connect(api.tap);
      apply(0);
    }catch(e){fail('AudioContext',e);ac=null;}
    return ac;
  }
  function apply(t=.12){if(!ac)return;const n=ac.currentTime;master.gain.setTargetAtTime(muted?0:1,n,t||.001);busB.gain.setTargetAtTime(set.bgm*duck,n,t||.001);busS.gain.setTargetAtTime(set.sfx,n,t||.001);}
  async function fetchBuf(name){const r=await fetch(DIR+name+'.m4a'+V);if(!r.ok)throw Error('HTTP '+r.status);return ac.decodeAudioData(await r.arrayBuffer());}
  // 復号済みの曲は1本で40MB前後になるので、いまの曲と直前の曲だけ手元に残す
  function bgmBuf(n){if(!bufs[n]){bufs[n]=fetchBuf(n).catch(e=>{delete bufs[n];throw e;});}return bufs[n];}
  function trim(){const keep=[want,cur&&cur.name,api.prev];Object.keys(bufs).forEach(k=>{if(BGM[k]&&keep.indexOf(k)<0)delete bufs[k];});}
  function loadSfx(){
    if(!sfxP)sfxP=fetchBuf('sfx').then(b=>{
      const d=b.getChannelData(0),n=Math.min(d.length,b.sampleRate*.24|0);let pk=0;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(d[i]));
      let i=0;while(i<n&&Math.abs(d[i])<pk*.5)i++;
      const off=i/b.sampleRate-SFX.marker;sfxOff=(pk>.02&&Math.abs(off)<.1)?off:0;sfxBuf=b;
    }).catch(e=>{sfxP=null;fail('sfx',e);});
    return sfxP;
  }
  function stopCur(fade){if(!cur)return;const c=cur;cur=null;api.prev=c.name;const n=ac.currentTime;c.g.gain.cancelScheduledValues(n);c.g.gain.setTargetAtTime(0,n,fade/3);try{c.src.stop(n+fade*1.6);}catch(e){}}
  async function bgm(name,fade=1.6){
    want=name||null;
    if(!api.unlocked||!ctx())return;
    if(cur&&cur.name===name)return;
    if(!name){stopCur(fade);return;}
    if(!BGM[name])return;
    try{
      const b=await bgmBuf(name);
      if(want!==name||(cur&&cur.name===name))return;      // 待つ間に場面が変わった
      stopCur(fade);
      const src=ac.createBufferSource(),g=ac.createGain(),n=ac.currentTime+.05;
      src.buffer=b;src.loop=true;src.loopStart=.1;src.loopEnd=.1+BGM[name];src.connect(g);g.connect(busB);
      g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(1,n+Math.min(.9,fade));src.start(n,.1);
      cur={name,src,g};trim();
    }catch(e){fail('bgm '+name,e);}
  }
  // 勝鬨・敗北の短い曲。鳴っている間は背景の曲を下げる
  async function jingle(name){
    if(!api.unlocked||!ctx())return;
    try{const b=await bgmBuf(name);const s=ac.createBufferSource();s.buffer=b;const g=ac.createGain();g.gain.value=1;s.connect(g);g.connect(master);g.gain.value=Math.max(set.bgm,.15)*1.15;
      ducking(.12);s.start();s.onended=()=>ducking(1);nPlayed++;}catch(e){fail('jingle '+name,e);}
  }
  function ducking(v){duck=v;apply(.25);}
  function one(name,{gain=1,at=0,rate=1,pan=0}={}){
    const s=SFX.s[name];if(!s||!sfxBuf||muted)return false;
    const n=ac.currentTime;if(!at&&last[name]&&n-last[name]<.045)return false;last[name]=n+at;   // 同じ音の同時多発は割れるだけ
    const src=ac.createBufferSource(),g=ac.createGain();src.buffer=sfxBuf;src.playbackRate.value=rate;g.gain.value=gain;src.connect(g);
    let out=g;if(pan&&ac.createStereoPanner){out=ac.createStereoPanner();out.pan.value=Math.max(-.8,Math.min(.8,pan));g.connect(out);}
    out.connect(busS);src.start(n+at,Math.max(0,s[0]+sfxOff),s[1]);nPlayed++;return true;
  }
  const J=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
  // ゲーム側が呼ぶ名前 → 重ねて鳴らす音の並び [遅れ秒, 音, 大きさ]
  const CUE={
    click:()=>[[0,'click',.7]],ok:()=>[[0,'ok',.6]],open:()=>[[0,'open',.55]],turn:()=>[[0,'turn',.75]],gain:()=>[[0,'gain',.7]],bad:()=>[[0,'bad',.7]],levy:()=>[[0,'levy',.8]],
    build:()=>[[0,'ram',.4],[.25,'ram',.3]],famine:()=>[[0,'bad',.8],[.5,'rout',.4]],
    march:()=>[[0,'horn',.7],[.7,'march',.7],[1.3,'horse',.45]],
    move_spear:()=>[[0,'march',.6]],move_bow:()=>[[0,'march',.5]],move_cav:()=>[[0,'horse',.75]],move:()=>[[0,'march',.55]],
    hit:()=>[[0,pick(['sword1','sword2','sword3']),.8],[.03,'melee',.55]],
    atk_spear:()=>[[0,'cry',.3],[.14,pick(['sword1','sword2','sword3']),.75],[.16,'melee',.75],[.5,'guard',.4]],
    atk_cav:()=>[[0,'horse',.7],[.05,'charge',.55],[.2,'crit',.45],[.26,'melee',.7]],
    atk_bow:()=>[[0,'arrows',.95],[.62,'guard',.45]],
    atk_near:()=>[[0,'whoosh',.5],[.14,pick(['sword1','sword2','sword3']),.75],[.2,'melee',.5]],
    big:()=>[[0,'crit',.7]],wall:()=>[[0,'ram',.8],[.3,'collapse',.35]],
    skill:()=>[[0,'gong',.55],[.12,'cry',.6],[.3,'drums',.6]],skill_hit:()=>[[0,'crit',.9],[.08,'melee',.8],[.2,'slash',.6]],
    fire:()=>[[0,'fire',.95],[.3,'cry',.3]],ambush:()=>[[0,'ambush',.8]],confuse:()=>[[0,'confuse',.85]],rally:()=>[[0,'rally',.9],[.1,'drum',.5]],
    rout:()=>[[0,'rout',.8],[.1,'cry',.35]],duel:()=>[[0,'duel',.9]],slash:()=>[[0,pick(['slash','sword1','sword2','sword3']),.9],[.05,'crit',.35]],
    siege:()=>[[0,'drums',.7],[.6,'horn',.6],[1.2,'ram',.7]],engage:()=>[[0,'horn',.65],[.5,'drums',.6]],cheer:()=>[[0,'cheer',.8]],gong:()=>[[0,'gong',.6]],
    phase:()=>[[0,'drum',.6]],thunder:()=>[[0,'thunder',.7]],water:()=>[[0,'water',.7]]
  };
  function sfx(name,o={}){
    api.asked[name]=(api.asked[name]||0)+1;
    if(name==='win'||name==='lose'){jingle(name);if(name==='win')sfx('cheer');return;}
    if(muted||!api.unlocked||!ctx())return;
    if(!sfxBuf){loadSfx();return;}
    const c=(CUE[name]||(SFX.s[name]?()=>[[0,name,.8]]:CUE.click))();
    c.forEach(([at,n,g])=>one(n,{at,gain:g*(o.gain||1),pan:o.pan||0,rate:J(.96,1.04)}));
  }
  function unlock(){
    if(api.unlocked){if(ac&&ac.state==='suspended'&&!document.hidden)ac.resume().catch(()=>{});return;}
    api.unlocked=true;if(!ctx())return;
    ac.resume().catch(e=>fail('resume',e));loadSfx();if(want)bgm(want);
  }
  ['pointerdown','keydown','touchend'].forEach(t=>addEventListener(t,unlock,{capture:true,passive:true}));
  document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend().catch(()=>{});else ac.resume().catch(()=>{});});
  const api={unlocked:false,prev:null,tap:null,asked:{},errors,TITLE,SFX,CUE,BGM,bgm,sfx,jingle,unlock,loadSfx,
    duck:ducking,
    setMuted(m){muted=!!m;apply(.05);},
    get(k){return set[k];},
    set(k,v){if(k!=='bgm'&&k!=='sfx')return;set[k]=Math.max(0,Math.min(1,+v||0));save();apply(.05);},
    debug(){return {state:ac&&ac.state,cur:cur&&cur.name,want,muted,sfxReady:!!sfxBuf,sfxOff,nPlayed,duck,errors:errors.slice()};},
    // 検査用: いま実際に出ている音の大きさ
    level(){if(!api.tap)return 0;const a=new Float32Array(api.tap.fftSize);api.tap.getFloatTimeDomainData(a);let s=0;for(const v of a)s+=v*v;return Math.sqrt(s/a.length);}
  };
  return api;
})();
