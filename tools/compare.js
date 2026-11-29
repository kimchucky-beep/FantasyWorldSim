// 씨앗마다 역사가 다른지, 같은 씨앗은 같은 역사인지
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { plain } from '../src/chron.js';
function run(seed) { newWorld(seed); while (G.S.era !== 'mortal') step(); for (let i = 0; i < 150 * 12; i++) step(); const S = G.S; return { first: plain(S.chron.find(e => /처음으로 생각하는/.test(e.text))?.text || '').slice(0, 60), races: S.species.filter(s => s.sentient).map(s => s.endonym).join(','), imms: S.imms.filter(i => i.tier === 0).map(i => i.name).join(','), n: S.chron.length }; }
const a = run('바람-1234'), b = run('바람-1234'), c = run('별-5678');
console.log('같은 씨앗 두 번:', JSON.stringify(a) === JSON.stringify(b) ? '똑같은 역사' : '다름');
console.log('A', JSON.stringify(a)); console.log('C', JSON.stringify(c));
