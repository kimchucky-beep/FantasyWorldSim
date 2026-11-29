import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
newWorld('sv'); while (G.S.era !== 'mortal') step(); for (let i = 0; i < 200 * 12; i++) step();
G.S.rngState = G.rng.s;
const json = JSON.stringify(G.S); const c0 = G.S.chron.length;
const ref = []; for (let i = 0; i < 24; i++) step(); const c1 = G.S.chron.length;
loadWorld(JSON.parse(json)); for (let i = 0; i < 24; i++) step();
console.log('size', json.length, 'chron before', c0, 'continued', c1, 'after reload', G.S.chron.length);
