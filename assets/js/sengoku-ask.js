/* 戦国風雲記: ゲームの中に出す確認・お知らせ・文字入力の窓。
   ブラウザの confirm / alert / prompt は使わない。Android ではそれが出た瞬間に全画面が解け、
   横向きの固定も外れて縦画面へ戻ってしまう。
   SengokuAsk.confirm(文, はい) ／ .alert(文) ／ .input(文, 初めの値, 決定(文字列)) ／ .copy(文, 写す文字列) */
(function(){
'use strict';
const CSS='.sg-ask{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(3,5,10,.72);touch-action:manipulation;-webkit-tap-highlight-color:transparent}'
 +'.sg-ask-card{box-sizing:border-box;width:min(520px,100%);max-height:100%;overflow:auto;padding:22px 22px 18px;border-radius:16px;background:rgba(12,18,31,.98);border:1px solid rgba(232,192,122,.55);box-shadow:0 16px 60px rgba(0,0,0,.6);text-align:center;font-family:inherit}'
 +'.sg-ask-jp{font-size:18px;line-height:1.6;color:#f3ead2;font-weight:700}.sg-ask-en{margin-top:4px;font-size:13px;color:#9fb2c6}'
 +'.sg-ask-in{box-sizing:border-box;width:100%;margin-top:14px;padding:10px 12px;font-size:16px;color:#f8fafc;background:#070b14;border:1px solid rgba(148,163,184,.55);border-radius:10px;font-family:inherit;resize:none}'
 +'.sg-ask-row{display:flex;gap:12px;margin-top:18px}.sg-ask-row button{flex:1;min-height:48px;padding:6px 10px;font-size:16px;font-weight:700;font-family:inherit;color:#e2e8f0;background:rgba(30,41,59,.95);border:1px solid rgba(148,163,184,.5);border-radius:10px;cursor:pointer}'
 +'.sg-ask-row button.go{color:#1a1204;background:#e8c07a;border-color:#f2d79f}.sg-ask-row button.bad{color:#fff;background:#b4322f;border-color:#f08a86}.sg-ask-row button:focus-visible{outline:3px solid #7dd3fc;outline-offset:2px}';
let cur=null;
const el=(tag,cls,text)=>{ const e=document.createElement(tag); if (cls) e.className=cls; if (text!=null) e.textContent=text; return e; };
function close(){ if (cur){ cur.remove(); cur=null; } }
/* o={jp,en,field:{value,max,readonly,rows},buttons:[{jp,cls,fn(値, ボタン)→true なら閉じない}],esc:番号,focus:番号} */
function open(o){
  close(); if (!document.getElementById('sgAskCss')){ const s=el('style'); s.id='sgAskCss'; s.textContent=CSS; document.head.appendChild(s); }
  const root=el('div','sg-ask'), card=el('div','sg-ask-card'), jp=el('div','sg-ask-jp',o.jp), row=el('div','sg-ask-row'); let armed=false, f=null;
  root.setAttribute('role','dialog'); root.setAttribute('aria-modal','true'); jp.id='sgAskText'; root.setAttribute('aria-labelledby','sgAskText'); card.append(jp); if (o.en) card.append(el('div','sg-ask-en',o.en));
  if (o.field){ f=el(o.field.rows?'textarea':'input','sg-ask-in'); if (o.field.rows) f.rows=o.field.rows; f.value=o.field.value||''; if (o.field.max) f.maxLength=o.field.max; f.readOnly=!!o.field.readonly; f.setAttribute('aria-labelledby','sgAskText'); f.autocomplete='off'; card.append(f); }
  const press=(b,btn)=>{ const v=f?f.value:null; if (b.fn&&b.keep){ b.fn(v,btn); return; } close(); if (b.fn) b.fn(v); };
  const btns=o.buttons.map(b=>{ const e=el('button',b.cls||'',b.jp); e.type='button'; e.onclick=ev=>{ if (ev.detail>0&&!armed) return; press(b,e); }; row.append(e); return e; }); // 窓を開いた指が離れただけでは押したことにしない
  card.append(row); root.append(card);
  /* 下の地図やゲームへ、指も鍵盤も通さない。離した合図（mouseup・touchend）は通す（止めるとゲームが押しっぱなしと思う） */
  root.addEventListener('pointerdown',()=>{ armed=true; },true);
  ['pointerdown','mousedown','touchstart','touchmove','click','wheel'].forEach(t=>root.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
  root.addEventListener('keydown',e=>{ e.stopPropagation(); if (e.isComposing) return;
    if (e.key==='Escape'){ e.preventDefault(); press(o.buttons[o.esc||0],btns[o.esc||0]); }
    else if (e.key==='Enter'&&e.target===f&&!o.field.rows){ e.preventDefault(); const i=o.buttons.length-1; press(o.buttons[i],btns[i]); }
    else if (e.key==='Tab'){ const L=(f?[f]:[]).concat(btns), i=L.indexOf(document.activeElement); e.preventDefault(); L[(i+(e.shiftKey?-1:1)+L.length)%L.length].focus(); } });
  document.body.appendChild(root); cur=root; const t=f&&!f.readOnly?f:btns[o.focus||0]; try{ t.focus({preventScroll:true}); }catch(_){}
}
window.SengokuAsk={ close, isOpen:()=>!!cur,
  confirm(jp,en,yes,opt={}){ open({jp,en,esc:0,buttons:[{jp:'やめる'},{jp:opt.ok||'はい',cls:opt.danger?'bad':'go',fn:yes}]}); },
  alert(jp,en){ open({jp,en,buttons:[{jp:'閉じる',cls:'go'}]}); },
  input(jp,en,value,done,opt={}){ open({jp,en,field:{value,max:opt.max,rows:opt.rows},buttons:[{jp:'やめる'},{jp:'決める',cls:'go',fn:done}]}); },
  copy(jp,en,value){ open({jp,en,field:{value,readonly:true,rows:3},buttons:[{jp:'閉じる'},{jp:'写す',cls:'go',keep:true,fn:(v,b)=>{ const f=cur.querySelector('textarea'), ok=()=>{ b.textContent='写しました'; }, old=()=>{ f.select(); try{ if (document.execCommand('copy')) ok(); }catch(_){} }; if (navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(ok,old); else old(); }}]}); } };
})();
