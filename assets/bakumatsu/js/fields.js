/* 幕末風雲記 — 合戦場の地形。絵（assets/battlefields/*.webp 1672×941）の上に14×9の六角マスを敷き、
 * 絵を見て1マスずつ書き起こした（色からの自動判定はしない）。
 *   入れる  : .平地 f森 t町屋 F曲輪・台場 m湿地 s浅瀬 b橋
 *   壊せば  : G城門 W石垣・塀・土塁の壁（大砲か、取り付いた隊の打ち壊しで突破口になる）
 *   入れない: w水堀・川・海 x崖・山 h大屋根の建物 -空・遠景（盤外。枠も描かない）
 * a=攻め手の布陣の中心 / d=守り手の布陣の中心（＝守り手の本陣）。sea=攻め手が軍艦の戦（船は水面だけを進む） land=同じ場所で陸戦をするときの布陣
 * 検査: node scripts/verify-bakumatsu-plus.mjs */
(function (root) {
  'use strict';
  const F = {
    'aizu-war': { a: [7, 2], d: [2, 8], m: ['--------------', '--------------', 'ttbGFFFFFFFFGw', 'ttwWWWWFFFFWbt', '....fwwWWWGwff', 't.f..t.ffwb.ff', 'ttff.....ffwbw', 'tt.tfft....fww', 'tt..tf........'] },
    akita: { a: [7, 10], d: [2, 3], m: ['--------------', 'fffff-ffxxxfff', 'tt....fwwxfttf', 't......fwwfft.', 'f...f.....bbbf', 'ffff...f...www', 'fffff...t..fww', 'fxffffff......', 'ffxffffff.....'] },
    bonari: { a: [7, 8], d: [1, 11], m: ['-------fff...f', '------xxffFFFf', '-----f..xxxx.x', '----xxf......f', '---xfffffx...f', '-wxff.FF...Fff', 'wwxff.F....xx.', 'ffxxxfx....xff', 'fffxxffff..fff'] },
    campaign: { a: [4, 2], d: [4, 13], m: ['fffff.ss.ff..f', '.f....s.ff..WW', 'f......s..ffWF', 'f.....s.....WF', '......bb....GF', '......s.f...WF', 'f......s.....W', 'fffff.ss..fff.', 'ffffff.ss.ffff'] },
    'first-choshu': { a: [7, 11], d: [2, 5], m: ['--------------', '-----------xxx', 'fffwfFF..fxxff', 'fwwfFFF...FFFf', 'xbb.f.....FFFF', 'wwfff........f', 'ffffff.......f', 'fffffff......f', 'ffffffff......'] },
    funabashi: { a: [6, 9], d: [1, 5], m: ['--------------', 'twtttttttwwwff', 'ttwwwttttb....', '..ttbbwwb.ffff', 't.w......wwfff', '..twb......bff', 'ttff.www.....w', 'fttf..fwww....', 'ffffffff.ttw..'] },
    hakodate: { a: [8, 2], d: [4, 6], m: ['--------------', 'ttttttwwwwwwww', '..wwwwwWwwww..', '.wWWt.tt..WWw.', '.bbGtt..t.Gbb.', '.wWWWWGWWWWWw.', '.wWWWWwbwWWWWw', '.wwwwwFFwwwww.', '......FF......'] },
    hatcho: { a: [6, 3], d: [1, 11], m: ['--------------', 'tttwb..f.FFFFf', 'wwmmwfttmm.fff', 'wmmw...mmmmmf.', 'fwmmwmm.......', 'f.......mwmm..', 'ff.....mwmmwmm', 'fttffmw..mwmmm', 'ftttffmmwm.mmw'] },
    katsunuma: { a: [6, 3], d: [4, 9], m: ['-------xxff..f', '---fffffxx.fff', '-fftfff...x.ff', 'ffft.tt...x.xx', 'ftt.........ww', '.....f.fx.wb..', 'fff..fffxwwwf.', 'fffxxxfwwwwfff', 'fffxxxwwwfffff'] },
    kinmon: { a: [8, 11], d: [1, 7], m: ['tttWf.f..f.hhh', 'twWWWff.f....t', 't.wwwWWWGW..ff', 'tt.www...WWWWW', 'ttt......fffff', '........wwwfff', 'wwtt.tt....wwb', 'tttt..t.....bw', 'ttttt..tt.....'] },
    kozanji: { a: [7, 2], d: [2, 9], m: ['------fffhhhff', '-----ftffhhhtf', '--fff........t', 'ffff........tt', 'ftff.........x', 'WWWGW........x', '....WWf.ff.fff', 'f...WWWfffffff', '...fxfffffffff'] },
    nihonmatsu: { a: [7, 3], d: [2, 7], m: ['---------fFFff', '-----fWWWWfFFf', '--f.FfF.WW..Ff', '-.ffxxfff.GWff', 't.fff..fff..FF', 'tttffG..W..fff', 't..t..WWWf.fff', 't...f...ss....', 'ttttttt..fss..'] },
    ooda: { a: [7, 3], d: [2, 10], m: ['--------------', 'xxwbxxxxf...xx', 'ff.wwfxff.t.xx', 't..w......ttff', 'wbb.......ft..', 'w....f....ttxf', 'ff.ttt.....fxf', 'xx...fft.fffff', 'xxf..fffffffff'] },
    satuei: { sea: true, a: [4, 10], d: [5, 2], land: { a: [7, 1], d: [3, 3] }, m: ['--------------', 'f-------------', 'ft...fwwwwwwww', '.FFfffxwwwwwww', 't.F..wxwwwwwww', '.FF..wwwwwwwww', 'f.FFFfxwwwwwww', 'ff.FFF.xwwwwww', 'fffff.xxxxwwxx'] },
    'second-choshu': { a: [7, 8], d: [3, 4], m: ['--------------', '-t.ffffwwwwwww', 'fft..wwwwwxxww', 'fff.....fwwwww', 'fff........FFx', 'ffff.......xxx', 'ffff......f.ww', 'ffffff.....fww', 'fffffffff....w'] },
    shimonoseki: { sea: true, a: [4, 11], d: [4, 5], land: { a: [6, 3], d: [3, 6] }, m: ['--------------', 'ttfffwwwwwwww-', 'ft....FFwwwwww', 'ttF...F.fwwwww', 't....FFF.xwwww', 'ttf.....fxwwww', 'tttff..FFF.xww', 'fffff...FFfxww', 'ffffffff..ffxw'] },
    shirakawa: { a: [7, 11], d: [3, 7], m: ['---------hh---', '----fffWWWWfff', 'twwfx.....xxff', 'tbxWW.....tWxf', 't.bb..WWGWWxxt', '...wwwwbxxxwwt', 'tt.t.....wwwwf', 't.t.tf...ft...', 'tttttss.ttttt.'] },
    toba: { a: [6, 2], d: [4, 8], m: ['--------------', 'twb.....fffttf', 'twtff...ff.fft', 'twwtt.f.......', 'ttwwww....f...', 'tttfbbb.......', 't....fwwww....', '.ttttttwwwwf.t', 'ttttttttffwwwt'] },
    ueno: { a: [7, 10], d: [2, 8], m: ['ttttttftfhhhff', 'f...tftf.hhfff', 'ff....ff..fftf', 'wf..f....ffftt', 'wwwwff..f.ffft', 'wwwwwf..WWGW.f', 'btbwwwf...WGWW', 'wwbwwwwf....WW', 'wwwwwwwww.t...'] },
    umi: { sea: true, a: [5, 1], d: [5, 12], m: ['--------------', '--------------', 'wwwwwwwwwwwwww', 'wwwwwwwwxxwwww', 'wwwwwwwwwwwwww', 'wwwxxxwwwwwwww', 'wwwwwwwwwwwwww', 'wwwwwwwwwwxxww', 'wwwwwwwwwwwwww'] }, /* 海戦専用。x は岩礁（scripts/bake-bakumatsu-sea.py と対） */
    utsunomiya: { a: [6, 4], d: [2, 7], m: ['fff.ttttffttwt', 'ffwWWWWWWWWwtt', 'tbwW.f....WWwt', '..wWWWWWGWWwwt', '..wwwwwwwbww.t', '.ff.....t.tt.t', '.f.....f.tt.tt', 'ff.f.ft..ttt.t', '...f.....t.tt.'] },
  };
  /* 地形: pass=侵入の可否（open/breakable/blocked）cost=移動に使う足 cover=受ける損害の倍率 hp=壁の堅さ */
  const T = (name, en, pass, cost, cover, hp) => ({ name, en, pass, cost, cover, hp: hp || 0 });
  const TERRAIN = {
    '.': T('平地', 'Open', 'open', 1, 1), f: T('森', 'Woods', 'open', 2, 0.72), t: T('町屋', 'Town', 'open', 2, 0.68), F: T('曲輪・台場', 'Works', 'open', 1, 0.55), m: T('湿地', 'Marsh', 'open', 3, 1.15), s: T('浅瀬', 'Ford', 'open', 3, 1.25), b: T('橋', 'Bridge', 'open', 1, 1.15),
    G: T('城門', 'Gate', 'breakable', 1, 0.6, 100), W: T('石垣・塀', 'Rampart', 'breakable', 2, 0.6, 170),
    w: T('水堀・川・海', 'Water', 'blocked', 99, 1), x: T('崖・山', 'Cliff', 'blocked', 99, 1), h: T('大屋根', 'Great hall', 'blocked', 99, 1), '-': T('空・遠景', 'Sky', 'blocked', 99, 1),
  };
  root.BAKU = root.BAKU || {};
  Object.assign(root.BAKU, { FIELDS: F, TERRAIN, COLS: 14, ROWS: 9 });
})(typeof window !== 'undefined' ? window : globalThis);
