import { G, yearText } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { plain } from '../src/chron.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 1200;
newWorld(seed); while (G.S.era !== 'mortal') step();
for (let i = 0; i < years * 12; i++) step();
for (const a of G.S.ages) console.log(`${yearText(a.start)} ~ ${a.end ? yearText(a.end) : '지금'} (${(a.end ?? G.S.year) - a.start}년) ${a.name} — ${plain(a.why)}`);
