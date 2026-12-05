import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { indexOathStories, sagaHTML } from '../src/sagas.js';

newWorld('test');
while (G.S.era !== 'mortal') step();
for (let year = 0; year < 1500; year++) {
  for (let month = 0; month < 12; month++) step();
  if (year % 50 !== 49) continue;
  const stories = indexOathStories(G.S.chron);
  const book = G.S.sagas?.find(s => stories(s).length);
  if (!book) continue;
  const state = JSON.stringify(G.S), rng = G.rng.s;
  assert.match(sagaHTML([book]), /맹세의 발자취/);
  assert.deepEqual(indexOathStories([])(book), []);
  assert.equal(JSON.stringify(G.S), state);
  assert.equal(G.rng.s, rng);
  console.log(book.title, stories(book)[0]);
  break;
}
assert.ok(G.S.sagas?.some(s => indexOathStories(G.S.chron)(s).length));
const entries = [[1,0,'첫 맹세'],[3,1,'다른 맹세'],[2,0,'계승'],[2,0,'결말']]
  .map(([hero,root,text],y) => ({y,text,oath:{hero,root}}));
const read = indexOathStories(entries);
for (const id of [1,2]) {
  const [lines] = read({kind:'hero',refs:['h:'+id]});
  assert.deepEqual(lines.map(line => line.split(' · ')[1]), ['첫 맹세','계승','결말']);
}
