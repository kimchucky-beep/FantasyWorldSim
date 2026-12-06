// 폭군·정복자가 나올 환경인가: node tools/tyrants.js [씨앗] [년수]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 600;
newWorld(seed); while (G.S.era !== 'mortal') step();
const start = G.S.chron.length;
for (let y = 0; y < years; y++) for (let m = 0; m < 12; m++) step();
const S = G.S, ev = S.chron.slice(start);
const ty = S.heroes.filter(h => h.tyrant);
console.log(`${seed} ${years}년 · 폭군 ${ty.length} · 찬탈 ${ev.filter(e => /왕좌를 빼앗았다/.test(e.text)).length} · 전쟁 ${ev.filter(e => e.cat === 'war' && /선포/.test(e.text)).length} · 도시 폐허 ${S.towns.filter(t => t.ruined != null).length}`);
for (const h of ty) console.log(`  ${h.name}「${h.epithet}」 ${h.tyrant.since}~${h.alive ? '' : h.died} 죽인 ${h.tyrant.dead} 숙청 ${h.tyrant.purges} 학살 ${h.tyrant.razed} 전쟁 ${h.tyrant.wars} · ${h.cause || '재위 중'}`);
