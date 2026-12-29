/* 戦国風雲記 — 湖。形（絵地図 1672×941 の画素）と名の正本。
   LIST の p がある湖は、もとの絵に無かったもの。scripts/bake-sengoku-map.mjs が同じ形で水面を焼くので、形を変えたら
   node scripts/bake-sengoku-map.mjs → bake-sengoku-relief.mjs → bake-sengoku-hamlets.mjs の順に焼き直し、terrain-*.webp?v= を上げる。
   小さい湖は、見て分かるよう実際より広げてある。街道・城・山の絵に掛からない所へ、少しずらして置く。
   [id, 名, 英名, 中心x, 中心y, 半径x, 半径y, 名を出す拡大率%, 岸の形（中心からの割合を、東から時計まわりに）] */
(()=>{
const RAW=[
  ['suwa','諏訪湖','Lake Suwa',1110.7,499.2,3.7,2.7,200,[.95,.98,.86,.98,.92,.84,.98,1.02,.98,.9,1,.92]],
  ['nojiri','野尻湖','Lake Nojiri',1131.6,415.6,3.2,2,200,[1,.72,1.02,.82,1,.7,.98,1.02,.72,1.04,.8,1.02]],
  ['chuzenji','中禅寺湖','Lake Chuzenji',1277,464,4.8,1.7,200,[1,.96,.8,.92,.84,1,1.02,.82,.96,.78,1,.9]],
  ['hamana','浜名湖','Lake Hamana',1015,628.2,4.8,5.4,200,[.9,1,.96,.86,1,.92,.78,1.02,.66,1.04,.6,1.02]],
  ['yamanaka','山中湖','Lake Yamanaka',1200,580.2,3.4,1.6,200,[1.02,.9,.8,.9,1,1,1.02,.94,.74,.8,.98,1]],
  ['kawaguchi','河口湖','Lake Kawaguchi',1187,572,3.5,1.6,200,[1,.94,.76,.98,.84,1,1.02,.8,1,.72,.98,.9]],
  ['saiko','西湖','Lake Sai',1180.8,573.4,2.1,1.2,325,[1,.94,.9,.98,.92,1,1,.92,.98,.9,.96,1]],
  ['shoji','精進湖','Lake Shoji',1176.4,575.4,1.6,1.2,325,[1,.9,1,.86,1,.92,1,.9,1,.94,.88,1]],
  ['motosu','本栖湖','Lake Motosu',1173.4,579.2,2.6,1.7,200,[1,.96,1,.92,1,.96,1,.9,.98,1,.92,1]],
  ['ashi','芦ノ湖','Lake Ashi',1210.8,614.8,2,4,200,[.8,1,1,1.02,.96,.9,.76,.92,1.02,1,.9,.84]],
  ['hachiro','八郎潟','Hachirogata Lagoon',1374.6,158.2,4,6.8,200,[.96,1,.94,.98,1.04,.9,1,.92,.98,1.02,.96,.9]],
  ['ogawara','小川原湖','Lake Ogawara',1516,84.6,2.7,4.8,200,[.9,1,.98,1,.86,.96,1,.88,.9,1.02,.84,.92]],
  ['inba','印旛沼','Inba Marsh',1370.4,568.4,4.4,1.9,200,[1,.8,.72,.98,1,.78,1,.9,.68,.9,1.02,.8]],
  ['ikeda','池田湖','Lake Ikeda',98.6,883.6,2.9,2.1,200,[1,.94,1,.92,.98,1,.94,1,.96,.9,1,.98]],
  ['jusan','十三湖','Lake Jusan',1412.8,67.2,4,2.9,200,[1,.92,1,.86,.98,.9,1.02,.9,1,.94,.86,1]],
  ['biwa','琵琶湖','Lake Biwa',857.6,543.8,14,18,150],['inawashiro','猪苗代湖','Lake Inawashiro',1351.5,394.1,6,6,150],['kasumi','霞ヶ浦','Lake Kasumigaura',1410.5,549,8,8,150],
  ['kitaura','北浦','Kitaura',1430.7,554.6,2,4,250],['shinji','宍道湖','Lake Shinji',473.5,466.1,6,3,200],['towada','十和田湖','Lake Towada',1481.3,127.1,4,4,200],['tazawa','田沢湖','Lake Tazawa',1448.8,184.6,2.5,2.5,200]
];
/* 角を二度丸めて、なめらかな岸にする */
const round=P=>{ for (let n=0;n<2;n++) P=P.flatMap((a,i)=>{ const b=P[(i+1)%P.length]; return [[a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]]; }); return P; };
const LIST=RAW.map(([id,ja,en,x,y,rx,ry,from,r])=>({id,ja,en,x,y,rx,ry,from,p:r?round(r.map((k,i)=>{ const a=i/r.length*Math.PI*2; return [x+Math.cos(a)*rx*k*1.06,y+Math.sin(a)*ry*k*1.06]; })):null}));
/* 岸までの距離（画素。水の中は負）。もとの絵に無かった湖だけ */
function dist(x,y,L){
  let best=99; for (const o of L||LIST) if (o.p&&Math.abs(x-o.x)<o.rx+6&&Math.abs(y-o.y)<o.ry+6){ let d=99, inn=false; o.p.forEach((a,i)=>{ const b=o.p[(i+1)%o.p.length], u=b[0]-a[0], v=b[1]-a[1], t=Math.max(0,Math.min(1,((x-a[0])*u+(y-a[1])*v)/(u*u+v*v||1))); d=Math.min(d,Math.hypot(x-a[0]-u*t,y-a[1]-v*t)); if ((a[1]>y)!==(b[1]>y)&&x<a[0]+u*(y-a[1])/v) inn=!inn; }); best=Math.min(best,inn?-d:d); }
  return best;
}
function names(ctx,scene){
  const z=scene.cam.zoom, C=MAP.clip, q=scene._mapPx(); let n=0; ctx.save(); ctx.beginPath(); ctx.rect(C.x,C.y,C.w,C.h); ctx.clip(); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  for (const o of LIST){ if (z<zoomFromPct(o.from)-1e-6) continue; const f=Math.max(14,Math.min(24,9+z*.8)), wide=o.rx*o.ry>=15&&o.rx*2*q.k*z>f*(o.ja.length+.8)&&o.ry*2*q.k*z*MAP_VERTICAL_STRETCH>f*2, s=scene._worldToScreen(q.x+o.x*q.k,q.y+(o.y+(wide?0:o.ry))*q.k), Y=wide?s.y:s.y+f*.85; if (s.x<C.x-90||s.x>C.x+C.w+90||Y<C.y-20||Y>C.y+C.h+20) continue; // 広い湖は水面に、小さい湖は下の岸に名を書く
    ctx.font='italic 700 '+f+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.lineWidth=f*.24; ctx.strokeStyle='rgba(6,26,40,.82)'; ctx.strokeText(o.ja,s.x,Y); ctx.fillStyle='#d8eef4'; ctx.fillText(o.ja,s.x,Y); n++; }
  ctx.restore(); return n;
}
window.SengokuLakes={LIST,dist,names};
})();
