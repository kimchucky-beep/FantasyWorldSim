import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
newWorld(process.argv[2] || 'test'); while (G.S.era !== 'mortal') step();
for (let i = 0; i < (+process.argv[3] || 500) * 12; i++) step();
const S = G.S, P = G.P; const sz = {}; let island = 0;
for (const n of S.nations) if (n.fallen == null) { const k = Math.min(10, n.towns.length); sz[k] = (sz[k] || 0) + 1; if (n.towns.length === 1) { const f = P.landmassOf[S.towns[n.capital].region]; if (f < 0 || P.features[f].type === 'island') island++; } }
const gov = {}; for (const n of S.nations) if (n.fallen == null) gov[n.gov] = (gov[n.gov] || 0) + 1;
console.log(sz, 'single-town on islands', island, gov, 'top', S.nations.filter(n => n.fallen == null).sort((a, b) => b.towns.length - a.towns.length).slice(0, 8).map(n => n.towns.length).join(','));
const singles = S.nations.filter(n => n.fallen == null && n.towns.length === 1);
const c = {}; for (const n of singles) { const k = (n.parent != null ? 'child' : 'orig') + '-' + n.gov + '-age' + Math.min(5, Math.floor((S.year - n.founded) / 100)) + '-nb' + Object.keys(n.contact).length; c[k] = (c[k] || 0) + 1; }
console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 12));
