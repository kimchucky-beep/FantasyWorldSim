// 선악 분포와 그 원인을 시대별로 본다: node tools/goodevil.js [씨앗] [년수] [간격]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { moralScore, FACETS } from '../src/civ.js';
const seed = process.argv[2] || 'abc', years = +process.argv[3] || 2000, every = +process.argv[4] || 500;
newWorld(seed); while (G.S.era !== 'mortal') step();
const avg = (a, f) => a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0;
const fmt = v => (v >= 0 ? '+' : '') + v.toFixed(2);
for (let y = 1; y <= years; y++) {
  for (let m = 0; m < 12; m++) step();
  if (y % every) continue;
  const S = G.S, ns = S.nations.filter(n => n.fallen == null);
  const good = ns.filter(n => moralScore(n.moral) >= 0.1), evil = ns.filter(n => moralScore(n.moral) <= -0.1);
  const towns = f => f.reduce((s, n) => s + n.towns.length, 0);
  const rulers = ns.map(n => S.heroes[n.ruler]).filter(h => h && h.alive);
  const faiths = ns.filter(n => n.faith != null).map(n => S.faiths[n.faith].tenets);
  const facet = k => fmt(avg(ns, n => n.moral[k]));
  const born = S.nations.filter(n => n.founded > S.year - every);
  console.log(`y${y} 나라 ${ns.length} 선 ${good.length}(도시 ${towns(good)}) 악 ${evil.length}(도시 ${towns(evil)}) · 평균 ${fmt(avg(ns, n => moralScore(n.moral)))} [자비 ${facet('mercy')} 정직 ${facet('honesty')} 관용 ${facet('tolerance')} 명예 ${facet('honor')}] · 군주 ${fmt(avg(rulers, h => moralScore(h.moral)))} · 신앙 ${fmt(avg(faiths, t => moralScore(t)))} · 새 나라 ${born.length}개 지금 ${fmt(avg(born, n => moralScore(n.moral)))}`);
}
