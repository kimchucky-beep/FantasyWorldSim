// 대륙마다 나라가 몇 개인지 시대별로 본다: node tools/continents.js [씨앗] [년수]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
const seed = process.argv[2] || 'abc', years = +process.argv[3] || 3000, every = +process.argv[4] || 500;
newWorld(seed); while (G.S.era !== 'mortal') step();
const t0 = Date.now();
for (let y = 1; y <= years; y++) {
  for (let m = 0; m < 12; m++) step();
  if (y % every) continue;
  const S = G.S, P = G.P;
  const by = {};
  for (const n of S.nations) {
    if (n.fallen != null) continue;
    const f = P.landmassOf[S.towns[n.capital].region];
    if (f >= 0 && P.features[f].type === 'continent') (by[f] = by[f] || new Set()).add(n.id);
  }
  const multi = S.nations.filter(n => n.fallen == null && new Set(n.towns.map(id => P.landmassOf[S.towns[id].region])).size > 1).length;
  const big = S.nations.filter(n => n.fallen == null).sort((a, b) => b.towns.length - a.towns.length).slice(0, 3).map(n => n.towns.length).join('/');
  const worst = Object.entries(by).sort((a, b) => b[1].size - a[1].size)[0];
  const detail = worst ? [...worst[1]].map(i => S.nations[i]).map(n => `${n.towns.length}${n.gov[0]}${S.year - n.founded}`).join(' ') : '';
  console.log(`y${y} 나라 ${S.nations.filter(n => n.fallen == null).length} · 대륙별(수도 기준) ${Object.values(by).map(s => s.size).join(',')} · 여러 땅에 걸친 나라 ${multi} · 큰 나라 도시 ${big} · 반란 ${S.chron.filter(e => /등을 돌렸다|독립을|되찾았다/.test(e.text)).length}` + (process.env.D ? `
   붐비는 대륙: ${detail}` : ''));
}
console.log('ms', Date.now() - t0);
