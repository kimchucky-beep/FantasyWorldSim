// 전설의 영웅 시험: node tools/legends.js [씨앗] [해]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { plain } from '../src/chron.js';
import { yearText } from '../src/state.js';
const seed = process.argv[2] || 'test'; const years = +process.argv[3] || 1500;
newWorld(seed);
let guard = 0; while (G.S.era !== 'mortal' && guard++ < 400) step();
for (let i = 0; i < years * 12; i++) step();
const S = G.S;
for (const h of S.heroes.filter(h => h.legend)) {
  console.log(`\n★ ${h.name} 「${h.epithet}」 ${yearText(h.born)} – ${h.alive ? '살아 있음' : (h.died != null ? yearText(h.died) : yearText(h.awayYear)) + ' ' + plain(h.cause || h.away || '')} 나이 ${(h.died ?? S.year) - h.born} 수명 ${h.lifespan} 명성 ${Math.round(h.fame)} 능력 ${Object.values(h.stats).join('/')}`);
  const mates = S.heroes.filter(x => x.joined != null && (x.companionOf === h.id || x.exParty === h.id || (h.party || []).includes(x.id)));
  console.log('  일행:', mates.map(x => `${x.name}(${x.role} ${x.alive ? '삶' : '죽음 ' + ((x.died ?? x.awayYear) - x.born) + '살 ' + plain(x.cause || x.away || '').slice(0, 24)} 수명 ${x.lifespan})`).join(', '));
  const ev = (G.idx['h:' + h.id] || []).map(k => S.chron[k]).filter(e => e.imp >= 2);
  console.log('  큰 기록', ev.length); for (const e of ev.slice(0, 25)) console.log('   ', yearText(e.y), plain(e.text).slice(0, 110));
}
console.log('\nnextLegend', S.nextLegend - S.year, '해 뒤');
