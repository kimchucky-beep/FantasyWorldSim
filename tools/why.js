import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
newWorld(process.argv[2] || 'abc'); while (G.S.era !== 'mortal') step();
for (let i = 0; i < 500 * 12; i++) step();
const pat = { migr: /떠난 이들이/, rebel: /등을 돌렸다/, hero: /세우고 첫/, unite: /하나가 되었다/, absorb: /깃발 아래로/, surr: /항복했다/, fall: /사라졌다|무너졌다/ };
const c = {}; for (const e of G.S.chron) for (const [k, r] of Object.entries(pat)) if (r.test(e.text)) c[k] = (c[k] || 0) + 1; console.log(c);
