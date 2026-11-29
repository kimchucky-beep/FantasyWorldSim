import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { clashes } from '../src/data.js';
import { moralLabel } from '../src/civ.js';
newWorld(process.argv[2] || 'test'); while (G.S.era !== 'mortal') step();
for (let i = 0; i < 600 * 12; i++) step();
const H = G.S.heroes; let bad = 0; const byLean = {};
for (const h of H) { if (h.traits.length === 2 && clashes(h.traits[0], h.traits[1])) bad++; const n = G.S.nations[h.nation]; const k = moralLabel(n.moral); (byLean[k] = byLean[k] || {}); for (const t of h.traits) byLean[k][t] = (byLean[k][t] || 0) + 1; }
console.log('영웅', H.length, '모순', bad);
for (const [k, v] of Object.entries(byLean)) console.log(k, Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, c]) => t + c).join(' '));
