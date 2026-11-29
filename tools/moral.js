import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { moralLabel, moralScore } from '../src/civ.js';
const seed = process.argv[2] || 'test';
newWorld(seed); while (G.S.era !== 'mortal') step();
const out = [];
for (let y = 1; y <= 800; y++) { for (let m = 0; m < 12; m++) step(); if (y % 200 === 0) { const ns = G.S.nations.filter(n => n.fallen == null); const c = {}; for (const n of ns) { const k = moralLabel(n.moral); c[k] = (c[k] || 0) + n.towns.length; } out.push(`y${y} ` + JSON.stringify(c)); } }
console.log(seed, out.join(' | '));
