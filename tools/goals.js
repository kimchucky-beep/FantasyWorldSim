// 영웅의 목적 시험: node tools/goals.js [씨앗] [해]
import { G, yearText } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { plain } from '../src/chron.js';
import { goalText } from '../src/goals.js';
const seed = process.argv[2] || 'test'; const years = +process.argv[3] || 800;
newWorld(seed);
let guard = 0; while (G.S.era !== 'mortal' && guard++ < 400) step();
for (let i = 0; i < years * 12; i++) step();
const S = G.S, tally = {};
for (const h of S.heroes) for (const g of [...(h.pastGoals || []), ...(h.goal && h.goal.state === 'open' ? [{ kind: h.goal.kind, state: 'open' }] : [])]) {
  const k = g.kind; tally[k] ||= { open: 0, done: 0, lost: 0, failed: 0 }; tally[k][g.state]++;
}
const failedAtDeath = S.heroes.filter(h => h.goal && h.goal.state === 'failed' && !h.alive).length;
console.log('영웅', S.heroes.length, '목적 가진 이', S.heroes.filter(h => h.goal).length);
console.table(tally);
console.log('지금 해', yearText(S.year));
const swore = S.chron.filter(e => /맹세했다|품었다/.test(e.text)).length;
const ends = S.chron.filter(e => /원한을 갚았다|지켜 냈다|데리고 돌아왔다|자리를 털고|봉인했다|세상은 오랜 그늘|왕좌에 앉았다/.test(e.text));
console.log('맹세 기록', swore, '이룬 기록', ends.length);
for (const e of ends.slice(-12)) console.log(' ', yearText(e.y), plain(e.text).slice(0, 120));
for (const e of S.chron.filter(e => /봉인했다/.test(e.text))) console.log('봉인:', yearText(e.y), plain(e.text));
const sample = S.heroes.filter(h => h.alive && h.goal).slice(-6);
for (const h of sample) console.log('·', h.name, '—', plain(goalText(h.goal)), h.goal.state);
