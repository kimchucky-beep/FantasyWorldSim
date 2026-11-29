// 이야기책 표본: node tools/sagas.js [씨앗] [년수] [몇 편]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { plain } from '../src/chron.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 600, show = +process.argv[4] || 2;
newWorld(seed); while (G.S.era !== 'mortal') step();
for (let i = 0; i < years * 12; i++) step();
const L = G.S.sagas || [];
const c = {}; for (const s of L) c[s.kind] = (c[s.kind] || 0) + 1;
console.log('이야기', L.length, JSON.stringify(c));
for (const kind of ['war', 'hero', 'tragedy', 'empire', 'race']) {
  const s = L.filter(x => x.kind === kind).slice(-1)[0]; if (!s) continue;
  console.log(`\n=== 『${s.title}』 ${s.subtitle}`);
  s.paras.slice(0, show + 1).forEach(p => console.log('  ' + plain(p)));
  console.log('  …');
  console.log('  ' + plain(s.paras[s.paras.length - 1]));
}
