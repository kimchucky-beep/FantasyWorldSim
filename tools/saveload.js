import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
newWorld('sv'); while (G.S.era !== 'mortal') step(); for (let i = 0; i < 200 * 12; i++) step();
G.S.rngState = G.rng.s;
const json = JSON.stringify(G.S); const c0 = G.S.chron.length;
const ref = []; for (let i = 0; i < 24; i++) step(); const c1 = G.S.chron.length;
loadWorld(JSON.parse(json)); for (let i = 0; i < 24; i++) step();
console.log('size', json.length, 'chron before', c0, 'continued', c1, 'after reload', G.S.chron.length);

// 불러온 세계가 저장한 세계와 같은 땅·생태인지: 비옥도·고도와 개체 수까지 견준다(연대기 건수만으로는 잡히지 않는다)
import assert from 'node:assert/strict';
const fp = () => ({ fert: G.P.regions.map(r => +r.fert.toFixed(6)), elev: G.P.regions.map(r => +r.elev.toFixed(6)), pops: JSON.stringify(G.S.pops) });
for (const seed of ['gamma', 'sv']) {
  newWorld(seed); while (G.S.era !== 'mortal') step();
  for (let i = 0; i < 220 * 12; i++) step();
  G.S.rngState = G.rng.s;
  const saved = JSON.stringify(G.S), a = fp(), nEdits = G.S.edits.length;
  loadWorld(JSON.parse(saved)); const b = fp();
  assert.deepEqual(b.fert, a.fert, seed + ': 불러오자 비옥도가 달라졌다(지형 변경 ' + nEdits + '건)');
  assert.deepEqual(b.elev, a.elev, seed + ': 불러오자 고도가 달라졌다');
  assert.equal(b.pops, a.pops, seed + ': 불러오자 개체 수가 달라졌다');
  for (let i = 0; i < 12 * 3; i++) step();
  const after = fp();
  loadWorld(JSON.parse(saved)); for (let i = 0; i < 12 * 3; i++) step();
  assert.deepEqual(fp().fert, after.fert, seed + ': 이어 진행한 땅이 달라졌다'); assert.equal(fp().pops, after.pops, seed + ': 이어 진행한 개체 수가 달라졌다');
  console.log(seed, 'terrain/ecology identical after reload; edits', nEdits);
}
