/*
 * 三国志・天下三分 — 歴史絵巻（15秒の動画10本）の再生と一覧
 * 動画は assets/sanguo/movies/<id>.mp4、静止画は同名の .webp。
 * 再生できない端末では静止画と説明文に切り替わり、必ず先へ進める。
 */
window.SanguoMovies=(()=>{
  'use strict';
  const DIR='assets/sanguo/movies/',V='?v=2',NARRATOR='語り / NARRATION　VOICEVOX:青山龍星';
  const LIST=[
    ['oath',184,'桃園の誓い','The Oath of the Peach Garden','黄巾の乱に揺れる天下で、劉備・関羽・張飛は桃の花の下に義兄弟の契りを結んだ。'],
    ['hulao',191,'虎牢関の戦い','The Battle of Hulao Pass','反董卓連合軍の前に、赤兎馬を駆る呂布が立ちはだかる。'],
    ['xiapi',198,'下邳の落日','The Fall of Lü Bu','水に囲まれた下邳の城で、天下無双の飛将は最期の時を迎える。'],
    ['wuchao',200,'烏巣、炎上す','Wuchao in Flames','曹操は自ら五千騎を率いて夜を駆け、袁紹軍の兵糧を焼き払った。'],
    ['visits',207,'天下三分の計','The Longzhong Plan','三たび草廬を訪れた劉備に、諸葛亮は天下を三つに分ける大計を説く。'],
    ['redcliffs',208,'赤壁の戦い','The Battle of Red Cliffs','東南の風が吹いた夜、黄蓋の火船が曹操の大船団を焼き尽くした。'],
    ['yizhou',214,'劉備、蜀を得る','Liu Bei Gains the Land of Shu','険しい桟道の先に広がる天府の国。ここに三国の形が定まる。'],
    ['fancheng',219,'樊城、水に沈む','The Drowning of Fancheng','秋の長雨に漢水があふれ、関羽は于禁の七軍を水に沈めた。'],
    ['baidi',222,'白帝城の遺命','The Last Will at Baidicheng','夷陵に敗れた劉備は、白帝城で諸葛亮に後のすべてを託した。'],
    ['wuzhang',234,'五丈原、星落つ','A Star Falls on Wuzhang Plains','秋風の吹く陣中で、丞相・諸葛亮の命の灯が静かに消える。']
  ].map(([id,year,jp,en,text])=>({id,year,jp,en,text}));
  const byId=Object.fromEntries(LIST.map(m=>[m.id,m]));
  const SCENARIO={yellow_turban:'oath',anti_dong_zhuo:'hulao',lu_bu_campaign:'xiapi',guandu:'wuchao',three_visits:'visits',red_cliffs:'redcliffs',yi_province:'yizhou',five_routes:'baidi'};
  const A=()=>window.SanguoAudio,errors=[],reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);
  let box=null,vid=null,done=null,muted=false,live=[],prevFocus=null;
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
  const css=el('style');css.textContent=`
.mvBox{position:fixed;inset:0;z-index:60;background:#000;display:grid;place-items:center}
.mvBox.hidden{display:none}.mvStage{position:relative;width:min(100vw,177.78vh);aspect-ratio:16/9;background:#000 center/cover no-repeat}
.mvStage video{width:100%;height:100%;display:block;object-fit:contain}
.mvSkip{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:14px;z-index:2;background:rgba(10,8,6,.72);border-color:rgba(228,194,123,.6);color:#f6e4b8;min-height:44px}
.mvCredit{position:absolute;left:12px;top:9px;font-size:10.5px;letter-spacing:.04em;color:rgba(255,246,226,.72);text-shadow:0 1px 3px #000;pointer-events:none}.mvGrid .mvCredit{position:static;grid-column:1/-1;font-size:12px;text-shadow:none;color:var(--muted)}
.mvBar{position:absolute;left:0;bottom:0;height:3px;width:0;background:#e4c27b}
.mvText{position:absolute;inset:auto 0 0 0;padding:60px 26px 26px;background:linear-gradient(transparent,rgba(0,0,0,.88));color:#f5efe3;line-height:1.8}
.mvText h2{margin:0;font-family:"Yu Mincho","Hiragino Mincho ProN",serif;color:#e4c27b;font-size:clamp(20px,3.4vw,38px)}.mvText p{margin:4px 0 0;max-width:62em}
.mvPlay{position:absolute;inset:0;margin:auto;width:76px;height:76px;border-radius:50%;font-size:26px;padding:0 0 0 6px;background:rgba(10,8,6,.66);border:2px solid #e4c27b;color:#f6e4b8}
.mvGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.mvCard{padding:0;overflow:hidden;text-align:left;border-radius:10px;display:block}.mvCard img{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;display:block}.mvCard span{display:block;padding:9px 11px 11px}.mvCard small{display:block;color:var(--muted);font-size:11px}.mvCard b{font-family:"Yu Mincho","Hiragino Mincho ProN",serif;font-size:17px;color:#f6e4b8;font-weight:700}
.mvInline{position:relative;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:#000;aspect-ratio:16/9;max-height:54vh;margin:0 auto}.mvInline video{width:100%;height:100%;display:block;object-fit:contain}
.mvAgain{position:absolute;right:10px;bottom:10px;background:rgba(10,8,6,.72);font-size:12px}`;
  document.head.appendChild(css);
  function build(){
    if(box)return;box=el('div','mvBox hidden');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
    document.body.appendChild(box);
    box.addEventListener('keydown',e=>{e.stopPropagation();if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();const p=box.querySelector('.mvPlay');if(p&&e.key!=='Escape')p.click();else finish('skip');}});
  }
  function finish(how){
    if(!box||box.classList.contains('hidden'))return;
    if(vid){vid.pause();vid.removeAttribute('src');vid.load();vid=null;}
    box.classList.add('hidden');box.replaceChildren();
    if(A())A().duck(1);
    const f=done;done=null;if(prevFocus&&prevFocus.focus)try{prevFocus.focus({preventScroll:true});}catch(e){}
    if(f)f(how);
  }
  const vol=()=>{const a=A();return a?Math.min(1,a.get('bgm')*1.25):.7;};
  function video(m,onEnd,onFail){
    const v=document.createElement('video');v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.poster=DIR+m.id+'.webp'+V;v.src=DIR+m.id+'.mp4'+V;v.volume=vol();v.muted=muted;
    v.setAttribute('aria-label',`${m.jp} / ${m.en}`);
    v.onended=()=>onEnd('end');v.onerror=()=>{errors.push('動画 '+m.id);onFail();};return v;
  }
  const start=(v,blocked)=>{const p=v.play();if(p)p.catch(e=>{if(e.name==='AbortError')return;if(!v.muted&&e.name==='NotAllowedError'){v.muted=true;v.play().catch(blocked);}else blocked();});};
  function play(id,cb){
    const m=byId[id];if(!m){if(cb)cb('none');return;}
    build();finish('replace');done=cb||null;prevFocus=document.activeElement;
    box.setAttribute('aria-label',`歴史絵巻：${m.jp} / ${m.en}`);
    const st=el('div','mvStage'),sk=el('button','mvSkip','飛ばす / SKIP ▶▶'),bar=el('div','mvBar');st.style.backgroundImage=`url(${DIR}${m.id}.webp${V})`;
    const still=()=>{if(vid){vid.remove();vid=null;}if(st.querySelector('.mvText'))return;const t=el('div','mvText');t.append(el('h2','',m.jp+' / '+m.en),el('p','',`${m.year}年　${m.text}`));st.appendChild(t);sk.textContent='進む / CONTINUE';if(A())A().duck(1);};
    st.append(bar,el('small','mvCredit',NARRATOR));box.append(st,sk);box.classList.remove('hidden');sk.onclick=()=>finish('skip');sk.focus({preventScroll:true});
    const go=()=>{if(A())A().duck(0);vid=video(m,finish,still);vid.ontimeupdate=()=>{if(vid&&vid.duration)bar.style.width=vid.currentTime/vid.duration*100+'%';};st.insertBefore(vid,bar);start(vid,ask);};
    const ask=()=>{if(st.querySelector('.mvPlay'))return;const p=el('button','mvPlay','▶');p.setAttribute('aria-label','再生 / Play');p.onclick=()=>{p.remove();if(vid)start(vid,still);else go();};st.appendChild(p);p.focus({preventScroll:true});};
    if(reduce)ask();else go();       // 動きを減らす設定の人には、自分で押したときだけ流す
  }
  // シナリオ開幕の頁に埋め込む（押さなくても先へ進める）
  function inline(host,id){
    const m=byId[id];if(!m)return false;stopInline();host.className='mvInline';host.replaceChildren();
    const again=el('button','mvAgain','⛶ 全画面で観る / FULL');again.onclick=()=>{stopInline();play(id);};
    const v=video(m,()=>{if(A())A().duck(1);},()=>{const i=el('img');i.src=DIR+id+'.webp'+V;i.alt=m.jp;i.style.cssText='width:100%;height:100%;object-fit:cover';v.replaceWith(i);if(A())A().duck(1);});
    v.controls=reduce;host.append(v,again,el('small','mvCredit',NARRATOR));live.push(v);
    if(!reduce){if(A())A().duck(0);start(v,()=>{v.controls=true;if(A())A().duck(1);});}
    return true;
  }
  function stopInline(){live.forEach(v=>{try{v.onended=v.onerror=null;v.pause();v.removeAttribute('src');v.load();}catch(e){}});live=[];if(A())A().duck(1);}
  function gallery(host){host.className='mvGrid';host.replaceChildren(...LIST.map(m=>{const b=el('button','mvCard'),i=el('img'),s=el('span');i.src=DIR+m.id+'.webp'+V;i.alt='';i.loading='lazy';i.width=640;i.height=360;s.append(el('small','',m.year+'年 / A.D. '+m.year),el('b','',m.jp),el('small','',m.en));b.append(i,s);b.dataset.movie=m.id;b.onclick=()=>play(m.id);return b;}),el('small','mvCredit',NARRATOR));}
  return {LIST,byId,NARRATOR,SCENARIO,DIR,V,play,inline,stopInline,gallery,errors,isOpen:()=>!!(box&&!box.classList.contains('hidden')),skip:()=>finish('skip'),setMuted(m){muted=!!m;if(vid)vid.muted=muted;live.forEach(v=>v.muted=muted);},setVolume(){if(vid)vid.volume=vol();live.forEach(v=>v.volume=vol());},video:()=>vid};
})();
