/* 戦国風雲記の出来事の場面（動く絵巻）。
   一枚絵を、寄り・横移動・引きの3カットで見せ、場面に合う炎・雪・桜・雨・煙・波・光を重ねて動かす。
   歴史イベントは語り（SengokuNarration）つきで、5〜6カット・30秒の長い絵巻になる。
   動画ファイルは使わず、その場で描く。押せばいつでも飛ばせる。「動きを減らす」設定の人には流さない。 */
(function(){
'use strict';
const TAU=Math.PI*2, cl=(v,a,b)=>v<a?a:v>b?b:v, ease=t=>t<0?0:t>1?1:t*t*(3-2*t), rnd=(n)=>{ const s=Math.sin(n*127.1+311.7)*43758.5453; return s-Math.floor(s); };
const calm=()=>{ try{ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){ return false; } };
/* 場面の種類を、出来事のIDと名前から決める */
const BY_ID={'okehazama':'storm','yoshimoto-death':'storm','honnoji':'fire','hieizan':'fire','kitanosho-campaign':'fire','matsunaga-final':'fire','tenbun-hokke':'fire','honkokuji':'snow','ueda-castle-1':'war',
  'takamatsu-flood':'sea','firearms-arrival':'sea','christianity-arrival':'sea','xavier-kagoshima':'sea','mimigawa':'sea','itsukushima':'sea','kawagoe-night-battle':'night','sunomata':'night','konodai-2':'snow','salt-to-enemy':'snow','hideyoshi-kanpaku':'court','omauzoro':'court','eiroku-incident':'fire','kawanakajima':'mist','sekigahara':'mist','mikatagahara':'snow','chugoku-return':'storm','kii-campaign':'fire','nagaragawa':'mist'};
function themeOf(id,name){
  if (BY_ID[id]) return BY_ID[id]; const n=name||'';
  if (/木津川|水軍|海戦/.test(n)) return 'sea';
  if (/死|最期|葬|別離|廃嫡|切腹|諫|夭/.test(n)) return 'mourn';
  if (/婚姻|誕生|同盟|会見|瑞祥/.test(n)) return 'sakura';
  if (/就任|継承|相続|改名|完成|会議|朝廷|独立|掌握|教訓|士官|剃髪/.test(n)) return 'court';
  if (/焼|一揆|反乱|法華/.test(n)) return 'fire';
  if (/粛清|謀反|事件|追放|崩れ|出奔|変$/.test(n)) return 'night';
  if (/戦|合戦|攻|征伐|落城|陥落|平定|侵攻|制圧|乱|丸|陣/.test(n)) return 'war';
  return 'court';
}
const THEME={
  war:{fx:['ember','smoke'],tint:'255,150,70',sfx:[[.15,'horagai'],[1.7,'drums'],[2.5,'charge'],[4.2,'gun']],shake:1},
  fire:{fx:['flame','ember','smoke'],tint:'255,96,30',sfx:[[.1,'bell'],[.5,'fire'],[2.0,'melee'],[3.4,'fire']],shake:.5},
  storm:{fx:['rain','mist'],tint:'120,160,200',sfx:[[.1,'thunder'],[1.6,'wind'],[2.6,'charge'],[4.4,'thunder']],flash:1,shake:.6},
  snow:{fx:['snow','mist'],tint:'200,220,240',sfx:[[.1,'wind'],[2.4,'march'],[3.4,'wind']]},
  sea:{fx:['spray','mist'],tint:'130,190,200',sfx:[[.1,'water'],[1.9,'oar'],[3.2,'water']]},
  mist:{fx:['mist','ember'],tint:'190,200,205',sfx:[[.1,'horagai'],[2.2,'cavalry'],[3.8,'melee']],shake:.5},
  night:{fx:['mist','firefly'],tint:'110,130,190',sfx:[[.1,'bell'],[2.6,'drums']]},
  mourn:{fx:['petal','incense'],tint:'170,160,190',sfx:[[.1,'bell'],[3.1,'bell']]},
  sakura:{fx:['petal','gold'],tint:'255,196,206',sfx:[[.1,'advice'],[2.4,'advice']]},
  court:{fx:['gold','petal'],tint:'245,212,140',sfx:[[.1,'drums'],[2.6,'advice']]},
};
/* 重ねる動き。時刻 t だけで位置が決まるので、止めても巻き戻しても同じ絵になる */
function layer(ctx,kind,x,y,w,h,t,front){
  const N=(front?1:.75), wrap=v=>v-Math.floor(v), u=h/900;
  if (kind==='rain'){ ctx.strokeStyle='rgba(205,222,238,.34)'; ctx.lineWidth=1.6*u*(front?1.5:1); ctx.beginPath(); for (let i=0;i<150*N;i++){ const s=1.5+rnd(i)*.9, py=wrap(rnd(i+9)+t*s), px=wrap(rnd(i+31)-t*.12*s), X=x+px*w, Y=y+py*h*1.1, L=(24+rnd(i)*34)*u; ctx.moveTo(X,Y); ctx.lineTo(X-L*.16,Y+L); } ctx.stroke(); return; }
  if (kind==='snow'||kind==='petal'||kind==='gold'||kind==='firefly'||kind==='ember'){
    const n=(kind==='snow'?110:kind==='petal'?46:kind==='ember'?70:44)*N;
    for (let i=0;i<n;i++){
      const a=rnd(i+3), b=rnd(i+57), c=rnd(i+91), up=kind==='ember'||kind==='gold', sp=(kind==='ember'?.11+.14*a:kind==='gold'?.02+.03*a:kind==='firefly'?0:.05+.08*a);
      const py=up?1-wrap(b+t*sp):wrap(b+t*sp), px=wrap(c+Math.sin(t*(.4+a)+i)*.03+(kind==='petal'||kind==='snow'?t*.02:kind==='ember'?t*.035:0)), X=x+px*w, Y=y+py*h, r=(kind==='snow'?1.5+a*4:kind==='petal'?6+a*8:kind==='ember'?1.3+a*2.8:1.4+a*2.4)*u*(front?1.4:1);
      if (kind==='snow'){ const R=r*1.5, g=ctx.createRadialGradient(X,Y,0,X,Y,R); g.addColorStop(0,'rgba(250,252,255,'+(.5+.4*a)+')'); g.addColorStop(.5,'rgba(250,252,255,'+(.3+.3*a)+')'); g.addColorStop(1,'rgba(250,252,255,0)'); ctx.fillStyle=g; ctx.fillRect(X-R,Y-R,R*2,R*2); }
      else if (kind==='petal'){ ctx.save(); ctx.translate(X,Y); ctx.rotate(t*(.6+a)+i); ctx.scale(1,.35+.6*Math.abs(Math.sin(t*(1+b)+i))); ctx.fillStyle='rgba('+(a>.5?'255,214,222':'248,188,202')+',.85)'; ctx.beginPath(); ctx.moveTo(0,-r); ctx.bezierCurveTo(r*.9,-r*.6,r*.7,r*.7,0,r); ctx.bezierCurveTo(-r*.7,r*.7,-r*.9,-r*.6,0,-r); ctx.fill(); ctx.restore(); }
      else { const k=.35+.65*Math.abs(Math.sin(t*(1.4+a*2)+i)); ctx.globalCompositeOperation='lighter'; const col=kind==='ember'?'255,146,54':kind==='gold'?'255,222,150':'214,240,130'; const R=r*3.6, g=ctx.createRadialGradient(X,Y,0,X,Y,R); g.addColorStop(0,'rgba('+col+','+(.95*k)+')'); g.addColorStop(.22,'rgba('+col+','+(.55*k)+')'); g.addColorStop(1,'rgba('+col+',0)'); ctx.save(); ctx.translate(X,Y); if (kind==='ember'){ ctx.rotate(-1.1+a*.7); ctx.scale(1.5,.62); } ctx.translate(-X,-Y); ctx.fillStyle=g; ctx.fillRect(X-R,Y-R,R*2,R*2); ctx.restore(); ctx.globalCompositeOperation='source-over'; }
    } return; }
  const puff=(X,Y,r,col,a)=>{ const g=ctx.createRadialGradient(X,Y,0,X,Y,r); g.addColorStop(0,'rgba('+col+','+a+')'); g.addColorStop(1,'rgba('+col+',0)'); ctx.fillStyle=g; ctx.fillRect(X-r,Y-r,r*2,r*2); };
  if (kind==='mist'||kind==='smoke'){ const s=kind==='smoke'; for (let i=0;i<11;i++){ const px=wrap(rnd(i+5)+t*(.012+.02*rnd(i)))*1.4-.2, py=s?.55+.4*rnd(i+8)-.12*Math.sin(t*.3+i):.62+.36*rnd(i+8); puff(x+px*w,y+py*h,h*(.22+.2*rnd(i+2)),s?'44,36,32':'214,222,226',s?.26:.17); } return; }
  if (kind==='incense'){ ctx.lineCap='round'; for (let q=0;q<3;q++){ ctx.strokeStyle='rgba(226,226,236,.13)'; ctx.lineWidth=(9+q*7)*u; ctx.beginPath(); for (let i=0;i<=24;i++){ const v=i/24, X=x+w*(.16+.34*q)+Math.sin(v*6+t*.8+q)*w*.03*v*2, Y=y+h*(1-v*.95); i?ctx.lineTo(X,Y):ctx.moveTo(X,Y); } ctx.stroke(); } return; }
  if (kind==='flame'){ ctx.globalCompositeOperation='lighter'; for (let i=0;i<34;i++){ const a=rnd(i+4), l=wrap(rnd(i+70)+t*(.55+.5*a)), X=x+(i+.5)/34*w+Math.sin(t*3+i)*w*.008, Y=y+h*(1.02-l*.34*(0.6+a)), r=h*(.10+.05*a)*(1-l*.75), g=ctx.createRadialGradient(X,Y,0,X,Y,r); g.addColorStop(0,'rgba(255,214,110,'+(.55*(1-l))+')'); g.addColorStop(.4,'rgba(255,110,24,'+(.36*(1-l))+')'); g.addColorStop(1,'rgba(150,20,0,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(X,Y,r,0,TAU); ctx.fill(); } ctx.globalCompositeOperation='source-over'; return; }
  if (kind==='spray'){ for (let i=0;i<60;i++){ const l=wrap(rnd(i+7)+t*(.4+.3*rnd(i))), X=x+wrap(rnd(i+20)+l*.05)*w, Y=y+h*(1-.42*Math.sin(l*Math.PI)*rnd(i+44)); ctx.fillStyle='rgba(232,244,246,'+(.7*(1-l))+')'; ctx.beginPath(); ctx.arc(X,Y,(1.4+3*rnd(i+1))*u,0,TAU); ctx.fill(); } }
}
const MOVIE=6.6;
class Cinema{
  constructor(ev,drawArt,army){ this.ev=ev; this.army=army||null; this.theme=THEME[this.kind=themeOf(ev.id,ev.nameJP)]; this.drawArt=drawArt; this.t=0; this.playing=!calm(); this.still=!this.playing; this.said=0; this.art=null; this.artAt=-9; }
  /* 歴史イベントの語りを付ける。語りの無いイベントは、これまでどおりの短い絵巻のまま */
  narrate(id){ const n=window.SengokuNarration&&window.SengokuNarration.get(id); if (n){ this.tale=n; this.taleId=id; this.len=n.length; } return this; }
  get length(){ return this.len||MOVIE; }
  replay(force){ if (calm()&&!force) return; this.hush(); this.t=0; this.said=0; this.playing=true; }
  hush(){ if (this.tale) window.SengokuNarration.stop(); } // 声を止め、曲の大きさを戻す
  skip(){ this.playing=false; this.hush(); }
  update(dt){ this.t+=Math.min(dt,.1); if (!this.playing) return; const s=this.theme.sfx, k=this.tale?3.4:1; while (this.said<s.length && this.t>=s[this.said][0]*k){ if (window.SengokuSFX) window.SengokuSFX.play(s[this.said][1],{vol:this.tale?.4:.75}); this.said++; } if (this.tale) window.SengokuNarration.keep(this.taleId,this.t); if (this.t>=this.length){ this.playing=false; this.hush(); } }
  /* 絵は後から届くことがあるので、控えは届くまで描き直す */
  _art(){ if (!this.art||(this.t-this.artAt>.5&&this.artN<8)){ const c=this.art||document.createElement('canvas'); c.width=1536; c.height=864; const x=c.getContext('2d'); x.imageSmoothingQuality='high'; this.drawArt(x,0,0,1536,864); this.art=c; this.artAt=this.t; this.artN=(this.artN||0)+1; } return this.art; }
  _shot(ctx,x,y,w,h,cx,cy,z,alpha){ const a=this._art(), k=Math.max(w/1536,h/864)*z, W=1536*k, H=864*k; let X=x+w/2-W*cx, Y=y+h/2-H*cy; X=cl(X,x+w-W,x); Y=cl(Y,y+h-H,y); ctx.globalAlpha=alpha; ctx.imageSmoothingQuality='high'; ctx.drawImage(a,X,Y,W,H); if (this.army){ ctx.save(); ctx.translate(X,Y); ctx.scale(k,k); this._army(ctx,this.t); ctx.restore(); } ctx.globalAlpha=1; }
  /* 両軍が左右から進み、中央でぶつかって押し合う。絵の座標(1536x864)で描くので、寄っても引いても地面に付いている */
  _army(ctx,t){
    const T=['spear','cavalry','spear','bow','spear','gun','cavalry','spear'], P=[];
    for (let s=0;s<2;s++) for (let i=0;i<24;i++){ const row=i%5, dep=row/4, gait=T[(i*3+s*5)%8], fast=gait==='cavalry'?1.25:1, off=46+Math.floor(i/5)*112+rnd(i+s*40)*44+(row%2)*46, start=560+off, reach=ease(t/4.6*fast), push=Math.sin(t*1.7+i)*7; P.push({s,i,gait,y:500+dep*215+rnd(i+9)*12,x:768+(s?1:-1)*(start+(off*.86-start)*reach+push),z:.20+.17*dep,mv:1-reach}); }
    P.sort((a,b)=>a.y-b.y);
    for (const u of P){ const im=this.army.sprite(u.gait); if (!im) continue; const w=im.width*u.z, h=im.height*u.z, hop=Math.abs(Math.sin(t*(u.gait==='cavalry'?9:6.5)+u.i*1.9))*(3+9*u.mv)*(u.z/.4);
      ctx.fillStyle='rgba(20,14,8,.30)'; ctx.beginPath(); ctx.ellipse(u.x,u.y,w*.42,h*.08,0,0,TAU); ctx.fill();
      if (u.i%3===0) this.army.banner(ctx,u.x+(u.s?w*.30:-w*.34),u.y-h*.34,h*.62,u.s?'def':'atk',null,t);
      ctx.save(); ctx.translate(u.x,u.y-hop); if (u.s) ctx.scale(-1,1); ctx.drawImage(im,-w/2,-h*.93,w,h); ctx.restore();
      if (u.mv>.05){ const g=ctx.createRadialGradient(u.x,u.y,0,u.x,u.y,w*.7); g.addColorStop(0,'rgba(196,176,140,'+.26*u.mv+')'); g.addColorStop(1,'rgba(196,176,140,0)'); ctx.fillStyle=g; ctx.fillRect(u.x-w*.7,u.y-h*.35,w*1.4,h*.6); } }
    // ぶつかった所の火花と土煙
    const c=ease((t-3.1)/1.1); if (c>0){ for (let i=0;i<9;i++){ const q=(t*1.3+rnd(i))%1, X=768+(rnd(i+60)-.5)*150, Y=510+rnd(i+80)*200, r=40+q*70, g=ctx.createRadialGradient(X,Y,0,X,Y,r); g.addColorStop(0,'rgba(206,188,154,'+.30*c*(1-q)+')'); g.addColorStop(1,'rgba(206,188,154,0)'); ctx.fillStyle=g; ctx.fillRect(X-r,Y-r,r*2,r*2);
      if (q<.3){ ctx.strokeStyle='rgba(255,240,196,'+c*(1-q/.3)+')'; ctx.lineWidth=2.4; ctx.beginPath(); for (let j=0;j<5;j++){ const a=j*1.26+i, l=8+q*70; ctx.moveTo(X+Math.cos(a)*l*.4,Y-40+Math.sin(a)*l*.4); ctx.lineTo(X+Math.cos(a)*l,Y-40+Math.sin(a)*l); } ctx.stroke(); } } }
  }
  /* 解説の札の中でも、絵はゆっくり動き続ける */
  drawLive(ctx,x,y,w,h){
    const t=this.still?0:this.t, z=1.05+.05*Math.sin(t*.16); ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    this._shot(ctx,x,y,w,h,.5+.05*Math.sin(t*.11),.5+.03*Math.cos(t*.13),z,1); if (!this.still) this.theme.fx.forEach(k=>layer(ctx,k,x,y,w,h,t,false)); ctx.restore();
  }
  drawMovie(ctx,W,H,text){ if (this.tale) return this._drawTale(ctx,W,H,text);
    const t=this.t, th=this.theme, sh=(th.shake||0)*Math.max(0,1-Math.abs(t-3.0)*1.6)*9; ctx.save(); ctx.fillStyle='#050404'; ctx.fillRect(0,0,W,H);
    ctx.translate(Math.sin(t*67)*sh,Math.cos(t*53)*sh);
    const seg=(a,b)=>ease((t-a)/(b-a));
    // 1カット目: 左から寄る / 2カット目: 右へ流れる / 3カット目: 全景へ引く
    if (t<2.4) this._shot(ctx,0,0,W,H,.30+.06*seg(0,2.4),.56-.05*seg(0,2.4),1.75+.22*seg(0,2.4),1);
    if (t>1.95&&t<4.4) this._shot(ctx,0,0,W,H,.74-.16*seg(1.95,4.4),.42+.05*seg(1.95,4.4),1.95-.12*seg(1.95,4.4),ease((t-1.95)/.45));
    if (t>3.95) this._shot(ctx,0,0,W,H,.5,.5,1.32-.27*seg(3.95,MOVIE),ease((t-3.95)/.45));
    const g=ctx.createLinearGradient(0,0,W,H); g.addColorStop(0,'rgba('+th.tint+',.16)'); g.addColorStop(.6,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba('+th.tint+',.08)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    // 斜めに差す光が横切る
    ctx.globalCompositeOperation='lighter'; const lx=(t/MOVIE*1.8-.4)*W, lg=ctx.createLinearGradient(lx-W*.16,0,lx+W*.16,H*.25); lg.addColorStop(0,'rgba(255,240,205,0)'); lg.addColorStop(.5,'rgba(255,240,205,.10)'); lg.addColorStop(1,'rgba(255,240,205,0)'); ctx.fillStyle=lg; ctx.fillRect(0,0,W,H); ctx.globalCompositeOperation='source-over';
    th.fx.forEach(k=>{ layer(ctx,k,0,0,W,H,t,false); layer(ctx,k,-W*.1,-H*.05,W*1.2,H*1.1,t*1.35+7,true); });
    if (th.flash){ for (const q of [.12,4.42]){ const d=t-q; if (d>0&&d<.45){ ctx.fillStyle='rgba(226,236,255,'+(.42*(1-d/.45))+')'; ctx.fillRect(0,0,W,H); } } }
    ctx.restore(); ctx.save();
    const v=ctx.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.62); v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,0,.62)'); ctx.fillStyle=v; ctx.fillRect(0,0,W,H);
    const bar=H*.085*ease(t/.5); ctx.fillStyle='#050404'; ctx.fillRect(0,0,W,bar); ctx.fillRect(0,H-bar,W,bar);
    // 題字: 一文字ずつ墨がにじむように現れる
    const name=this.ev.nameJP||'', s0=4.35, size=Math.min(150,W*.82/Math.max(4,name.length)), x0=W/2-size*(name.length-1)/2;
    if (t>s0-.3){ const a=ease((t-s0+.3)/.6), sg=ctx.createLinearGradient(0,H*.56,0,H*.90); sg.addColorStop(0,'rgba(0,0,0,0)'); sg.addColorStop(.5,'rgba(0,0,0,'+.62*a+')'); sg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=sg; ctx.fillRect(0,H*.56,W,H*.34); }
    [...name].forEach((c,i)=>{ const a=ease((t-s0-i*.07)/.4); if (a<=0) return; ctx.save(); ctx.translate(x0+i*size,H*.73); const k=1.35-.35*a; ctx.scale(k,k); text(ctx,c,0,0,{size:size*.94,weight:'bold',serif:true,color:'rgba(248,232,196,'+a.toFixed(3)+')',align:'center',baseline:'middle',shadow:true}); ctx.restore(); });
    const b=ease((t-s0-.5)/.5); if (b>0){ const yr=this.ev.year?this.ev.year+'年':''; text(ctx,[yr,this.ev.nameEN||''].filter(Boolean).join('　'),W/2,H*.73+size*.78,{size:30,color:'rgba(222,208,178,'+b.toFixed(3)+')',align:'center',baseline:'middle',shadow:true}); }
    const o=Math.max(1-t/.5,ease((t-MOVIE+.45)/.45)); if (o>0){ ctx.fillStyle='rgba(0,0,0,'+cl(o,0,1)+')'; ctx.fillRect(0,0,W,H); }
    text(ctx,'押すと飛ばせます / Tap to skip',W-40,H-bar/2-2,{size:22,color:'rgba(210,200,180,.75)',align:'right',baseline:'middle'}); ctx.restore();
  }
  /* 語りつきの長い絵巻。一文ごとにカットを替え、字幕を語りに合わせて出し、語り終えたら題字で締める */
  _drawTale(ctx,W,H,text){
    const t=this.t, th=this.theme, T=this.tale.times, end=T[T.length-1][1]+.5, D=this.length, still=this.still, seg=(a,b)=>ease((t-a)/(b-a));
    // 語りの切れ目がカットの切れ目。長い一文は途中でもう一度替える
    if (!this.cuts){ const c=[0]; T.forEach(([a,b],i)=>{ if (i) c.push(a-.35); if (b-a>6.4) c.push((a+b)/2); }); c.push(end); this.cuts=c; }
    const C=this.cuts, CAM=[[.30,.56,1.70,.37,.50,1.95],[.74,.44,1.95,.57,.46,1.80],[.50,.62,1.55,.50,.42,1.75],[.24,.42,1.90,.42,.48,1.72],[.62,.52,2.10,.70,.44,1.85],[.44,.50,1.35,.56,.50,1.55],[.80,.54,1.75,.64,.50,1.95]];
    let sh=0; if (th.shake&&!still) for (const c of C.slice(1,-1)) sh=Math.max(sh,th.shake*Math.max(0,1-Math.abs(t-c-.5)*1.6)*7);
    ctx.save(); ctx.fillStyle='#050404'; ctx.fillRect(0,0,W,H); ctx.translate(Math.sin(t*67)*sh,Math.cos(t*53)*sh);
    let k=0; while (k<C.length-1&&t>=C[k+1]) k++;
    const cut=(i,a)=>{ if (still||i===C.length-1) return this._shot(ctx,0,0,W,H,.5,.5,still?1.05:1.30-.25*seg(end,D),a); const m=CAM[(i+this.seed())%CAM.length], q=cl((t-C[i])/(C[i+1]-C[i]+.6),0,1); this._shot(ctx,0,0,W,H,m[0]+(m[3]-m[0])*q,m[1]+(m[4]-m[1])*q,m[2]+(m[5]-m[2])*q,a); };
    const mix=ease((t-C[k])/.6); if (k&&mix<1) cut(k-1,1); cut(k,k?mix:1);
    const g=ctx.createLinearGradient(0,0,W,H); g.addColorStop(0,'rgba('+th.tint+',.16)'); g.addColorStop(.6,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba('+th.tint+',.08)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    if (!still){ th.fx.forEach(f=>{ layer(ctx,f,0,0,W,H,t,false); layer(ctx,f,-W*.1,-H*.05,W*1.2,H*1.1,t*1.35+7,true); }); if (th.flash) for (const q of [.12,C[2]||9,end]){ const d=t-q; if (d>0&&d<.45){ ctx.fillStyle='rgba(226,236,255,'+(.42*(1-d/.45))+')'; ctx.fillRect(0,0,W,H); } } }
    ctx.restore(); ctx.save();
    const v=ctx.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.62); v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,0,.62)'); ctx.fillStyle=v; ctx.fillRect(0,0,W,H);
    const bar=H*.075*ease(t/.5); ctx.fillStyle='#050404'; ctx.fillRect(0,0,W,bar); ctx.fillRect(0,H-bar,W,bar);
    const name=this.ev.nameJP||'', yr=this.ev.year?this.ev.year+'年':'';
    // 語りのあいだは、左上に小さく年と題
    const c1=Math.min(ease((t-.4)/.6),1-ease((t-end+.2)/.5)); if (c1>0){ text(ctx,[yr,name].filter(Boolean).join('　'),64,bar+30,{size:40,weight:'bold',serif:true,color:'rgba(246,226,182,'+c1.toFixed(3)+')',shadow:true}); }
    // 字幕: いま語っている一文を、二行までに分けて
    const i=T.findIndex(([a,b],n)=>t>=a-.12&&t<(T[n+1]?T[n+1][0]-.12:b+.45));
    if (i>=0){ const L=lines(this.tale.text[i]), a=Math.min(ease((t-T[i][0]+.12)/.3),i===T.length-1?1-ease((t-T[i][1]-.1)/.35):1), y0=H-bar-54-L.length*72, sg=ctx.createLinearGradient(0,y0-90,0,H-bar); sg.addColorStop(0,'rgba(0,0,0,0)'); sg.addColorStop(.45,'rgba(0,0,0,'+.58*a+')'); sg.addColorStop(1,'rgba(0,0,0,'+.66*a+')'); ctx.fillStyle=sg; ctx.fillRect(0,y0-90,W,H-bar-y0+90);
      L.forEach((s,n)=>text(ctx,s,W/2,y0+n*72,{size:54,weight:'bold',serif:true,color:'rgba(252,246,232,'+a.toFixed(3)+')',align:'center',shadow:true})); }
    // 締めの題字
    if (t>end-.1){ const size=Math.min(150,W*.82/Math.max(4,name.length)), x0=W/2-size*(name.length-1)/2, a=ease((t-end+.1)/.6), sg=ctx.createLinearGradient(0,H*.56,0,H*.90); sg.addColorStop(0,'rgba(0,0,0,0)'); sg.addColorStop(.5,'rgba(0,0,0,'+.62*a+')'); sg.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=sg; ctx.fillRect(0,H*.56,W,H*.34);
      [...name].forEach((c,n)=>{ const b=ease((t-end-.2-n*.06)/.4); if (b<=0) return; ctx.save(); ctx.translate(x0+n*size,H*.73); const z=1.35-.35*b; ctx.scale(z,z); text(ctx,c,0,0,{size:size*.94,weight:'bold',serif:true,color:'rgba(248,232,196,'+b.toFixed(3)+')',align:'center',baseline:'middle',shadow:true}); ctx.restore(); });
      const b=ease((t-end-.9)/.5); if (b>0) text(ctx,[yr,this.ev.nameEN||''].filter(Boolean).join('　'),W/2,H*.73+size*.78,{size:30,color:'rgba(222,208,178,'+b.toFixed(3)+')',align:'center',baseline:'middle',shadow:true}); }
    const o=Math.max(1-t/.5,ease((t-D+.45)/.45)); if (o>0){ ctx.fillStyle='rgba(0,0,0,'+cl(o,0,1)+')'; ctx.fillRect(0,0,W,H); }
    text(ctx,window.SengokuNarration.CREDIT,40,H-bar/2-2,{size:20,color:'rgba(210,200,180,.7)',baseline:'middle'});
    if (!this.noHint) text(ctx,'押すと飛ばせます / Tap to skip',W-40,H-bar/2-2,{size:22,color:'rgba(210,200,180,.75)',align:'right',baseline:'middle'}); ctx.restore();
  }
  seed(){ if (this._seed===undefined){ let n=0; for (const c of this.taleId||'') n=(n*31+c.charCodeAt(0))%997; this._seed=n; } return this._seed; }
}
/* 字幕を読点の切れ目で二行までに分ける */
function lines(s){ if (s.length<=26) return [s]; const p=s.match(/[^、。]+[、。」]*/g)||[s]; let best=null, b=1e9; for (let i=1;i<p.length;i++){ const a=p.slice(0,i).join('').length, d=Math.max(a,s.length-a); if (d<b){ b=d; best=a; } } if (!best||b>40) best=Math.ceil(s.length/2); return [s.slice(0,best),s.slice(best)]; }
window.SengokuCinema=Cinema; Cinema.lines=lines; window.SengokuCinema.themeOf=themeOf; window.SengokuCinema.themes=THEME; window.SengokuCinema.seconds=MOVIE;
})();
