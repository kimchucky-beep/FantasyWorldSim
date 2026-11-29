import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { techTier, eraName } from '../src/data.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 2000;
newWorld(seed); while (G.S.era !== 'mortal') step();
const out = []; const t = Date.now();
for (let y = 1; y <= years; y++) { for (let m = 0; m < 12; m++) step(); if (y % 250 === 0) { const ns = G.S.nations.filter(n => n.fallen == null); const top = Math.max(...ns.map(techTier)); { const lost = G.S.chron.filter(e => /잊었다|암흑기/.test(e.text)).length; out.push(`y${y}:${eraName(top)}(퇴보 ${lost}, 잊힌 ${Object.keys(G.S.lostTech || {}).length})`); } } }
console.log(seed, out.join(' '), 'ms', Date.now() - t);
