// node에서 시대 자료(JSON)를 만들어 본다: node tools/export.js [씨앗] [년수]
import { writeFileSync } from 'fs';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { buildData } from '../src/export.js';
const seed = process.argv[2] || 'abc', years = +process.argv[3] || 600;
newWorld(seed); while (G.S.era !== 'mortal') step();
for (let i = 0; i < years * 12; i++) step();
const age = G.S.ages.slice().sort((a, b) => ((b.end ?? G.S.year) - b.start) - ((a.end ?? G.S.year) - a.start))[0];
const d = buildData(age);
const out = process.env.OUT || 'export-sample.json';
writeFileSync(out, JSON.stringify(d, null, 1));
console.log(age.name, d.age, 'nations', d.nations.length, 'towns', d.towns.length, 'heroes', d.heroes.length, 'races', d.races.length, 'items', d.items.length, 'events', d.events.length, 'sagas', d.sagas.length, 'langs', Object.keys(d.lexicon).length, 'bytes', JSON.stringify(d).length);
