import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { archOf } from '../src/races.js';
import { moralLabel } from '../src/civ.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 500;
newWorld(seed); while (G.S.era !== 'mortal') step();
for (let i = 0; i < years * 12; i++) step();
const S = G.S;
for (const sp of S.species.filter(s => s.sentient)) {
  const ns = S.nations.filter(n => n.fallen == null && n.sp === sp.id), ts = S.towns.filter(t => t.ruined == null && t.sp === sp.id);
  const pop = ts.reduce((a, t) => a + t.pop, 0);
  const mor = ns.length ? ns.map(n => moralLabel(n.moral)) : [];
  console.log(`${sp.endonym}족 [${archOf(sp).name}] 도시 ${ts.length} 인구 ${Math.round(pop)} 나라 ${ns.length} 성향 ${[...new Set(mor)].join('/')} ${sp.gone ? '물러남:' + sp.gone.way : ''}`);
}
const rel = Object.entries(S.spRel || {}).map(([k, v]) => { const [a, b] = k.split('-').map(Number); return `${S.species[a].endonym}-${S.species[b].endonym}:${Math.round(v)}`; });
console.log('종족 감정', rel.join(' '));
