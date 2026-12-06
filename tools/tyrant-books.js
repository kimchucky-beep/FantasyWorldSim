// 폭군이 이야기책이 되는지: node tools/tyrant-books.js [씨앗] [년수]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 600;
newWorld(seed); while (G.S.era !== 'mortal') step();
for (let y = 0; y < years; y++) for (let m = 0; m < 12; m++) step();
const S = G.S, tb = (S.sagas || []).filter(x => x.kind === 'tyrant');
console.log(seed, years + '년 · 이야기책', (S.sagas || []).length, '· 폭군의 연대기', tb.length, '· 폭군', S.heroes.filter(h => h.tyrant).length);
for (const b of tb) console.log(' ', b.title, '|', b.subtitle, '|', b.paras.length + '문단', '|', b.paras.at(-2).slice(-90));
