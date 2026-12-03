// 드래곤 시험: node tools/dragons.js [씨앗] [해]
import { G, yearText } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { plain } from '../src/chron.js';
import { DRAGON_KINDS, dragonPower, dragonAge } from '../src/dragons.js';
const seed = process.argv[2] || 'test'; const years = +process.argv[3] || 1200;
newWorld(seed);
let guard = 0; while (G.S.era !== 'mortal' && guard++ < 400) step();
for (let i = 0; i < years * 12; i++) step();
const S = G.S, ds = S.dragons || [];
console.log('태초의 불멸자', S.imms.filter(i => i.tier === 0).length, '· 드래곤 자리', (S.dragonSlots || []).length, '· 온 드래곤', ds.length, '· 살아 있는', ds.filter(d => d.alive).length, '·', yearText(S.year));
for (const d of ds) {
  const k = DRAGON_KINDS[d.from];
  console.log(`\n🐉 ${d.name} 「${d.title}」 ${k.name}(↔ ${S.imms[d.opp]?.domain}) ${d.alive ? '살아 있음' : plain(d.cause)} 나이 ${dragonAge(d)} 힘 ${dragonPower(d).toFixed(1)} 선악 ${d.moral.toFixed(2)} 금 ${d.gold}`);
  console.log(`   둥지 ${plain(require_place(d.lair))} · 습격 ${d.raids} · 상처 ${d.wounds.length} · 원한 ${d.grudges.length} · 가르침 ${d.taught} · 선물 ${d.gifts} · 벗 ${d.friends.length} · 변신 ${d.disguises}${d.guardOf != null ? ` · 수호: ${S.nations[d.guardOf].name}` : ''}`);
  console.log('   노예 무리', (S.hordes || []).filter(w => w.master && w.master.t === 'd' && w.master.id === d.id).length, '· 보물', (S.items || []).filter(it => it.destroyed == null && it.holder.t === 'd' && it.holder.id === d.id).length, '· 드래곤 마법', d.spells.map(i => S.spells[i].name).join(', '));
  const ev = (G.idx['d:' + d.id] || []).map(i => S.chron[i]).filter(e => e.imp >= 2);
  for (const e of ev.slice(0, 8)) console.log('    ', yearText(e.y), plain(e.text).slice(0, 130));
}
function require_place(rid) { return G.P.regions[rid] ? `지역 ${rid}` : '?'; }
const dm = S.spells.filter(s => s.dragon);
console.log('\n드래곤 마법', dm.length, '· 배운 영웅', S.heroes.filter(h => h.spells.some(i => S.spells[i].dragon)).length);
console.log('드래곤 목적을 품은 영웅', S.heroes.filter(h => h.goal && h.goal.t === 'd').length);
