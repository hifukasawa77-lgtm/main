import A from './people.mjs';import T from './people2.mjs';import U from './people3.mjs';import fs from 'node:fs';
const G=new Function(fs.readFileSync('data.js','utf8')+';return GAME_DATA')();const ids=new Set(G.people.map(p=>p.id)),nm=new Set(G.people.map(p=>p.name.replace(/ /g,'')));
for(const p of [...A,...T,...U]){if(ids.has(p.id))console.log('dup id',p.id);if(nm.has(p.name.replace(/ /g,'')))console.log('dup name',p.name);ids.add(p.id);nm.add(p.name.replace(/ /g,''));if(p.stats.length!==4||p.stats.some(x=>!(x>0)||x>120)||!p.look||p.died&&p.died<p.from)console.log('bad',p.id)}
const c={};[...G.people,...A,...T,...U].forEach(p=>c[p.faction]=(c[p.faction]||0)+1);console.log(A.length,T.length,U.length,ids.size,c);
