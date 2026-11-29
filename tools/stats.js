import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { CATS } from '../src/chron.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 300;
newWorld(seed); while (G.S.era !== 'mortal') step();
const t = Date.now();
for (let y = 0; y < years; y++) {
  for (let m = 0; m < 12; m++) step();
  if ((y + 1) % 50 === 0) { const S = G.S; const c = {}; for (const e of S.chron) if (e.imp >= 2) c[e.cat] = (c[e.cat] || 0) + 1;
    console.log(`y${y + 1} nations ${S.nations.filter(n => n.fallen == null).length}/${S.nations.length} towns ${S.towns.filter(t => t.ruined == null).length} pop ${Math.round(S.towns.reduce((s, t) => s + (t.ruined == null ? t.pop : 0), 0))} heroes ${S.heroes.filter(h => h.alive).length} wars ${S.nations.reduce((s, n) => s + n.wars.length, 0) / 2} props ${S.props.length} curses ${S.curses.length} imms ${S.imms.map(i => i.state[0]).join('')} chron ${S.chron.length}`, JSON.stringify(c)); }
}
console.log('ms', Date.now() - t);
