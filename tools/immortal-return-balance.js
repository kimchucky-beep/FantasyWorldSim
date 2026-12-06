import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { RNG } from '../src/rng.js';
import { immPresenceYear } from '../src/return.js';

const makeImm = (id, params = {}) => ({
  id, name: '신' + id, domain: 'death', tier: 0, state: 'withdrawn',
  home: 0, sanctum: { region: 0, site: 0, kind: '숲' },
  withdrew: 0, bonds: {}, rel: {}, wounds: [], ...params,
});
function reset(count = 20) {
  G.S = { year: 400, month: 0, mortalStart: 0, imms: Array.from({length: count}, (_, i) => makeImm(i)),
    heroes: [], nations: [], species: [], chron: [] };
  G.P = { regions: [{ x: 0, y: 0, land: true, feats: [] }], features: [] };
  G.idx = {}; G.kids = {};
}
const active = () => G.S.imms.filter(im => im.state === 'active');
const yes = { chance: () => true, int: (a) => a, wpick: (a, w) => a.reduce((m,x) => w(x) > w(m) ? x : m) };
reset(6);
const [a,b,c,d,e,f] = G.S.imms;
a.errand = { kind: 'mourn', since: 0 };
d.state = 'sealed'; e.state = 'fallen'; f.wounds = [{ year: 350 }];
f.withdrew = 350;
immPresenceYear(yes);
assert.equal(active().length, 1);
assert.equal(a.errand.since, G.S.year, 'previous withdrawn errand must not permanently block a return');
assert.equal(a.errand.due - a.errand.since, 14, 'return lasts years, not just the same tick');
G.S.year++;
immPresenceYear(yes); assert.deepEqual(active().map(im => im.id), [a.id,b.id]);
G.S.year++;
immPresenceYear(yes); assert.equal(c.state, 'withdrawn', 'do not admit a third');
assert.equal(f.state, 'withdrawn');
G.S.year = a.errand.due;
immPresenceYear(yes);
assert.equal(a.state, 'withdrawn'); assert.equal(a.errand, null);
assert.equal(d.state, 'sealed'); assert.equal(e.state, 'fallen');
assert.equal(f.state, 'withdrawn', 'injured do not take the slot while healing');

for (const seed of [1, 93, 2026]) {
  reset();
  const rng = new RNG(seed);
  const bins = [0,0,0];
  for (let k=0; k<1800; k++) {
    G.S.year++;
    immPresenceYear(rng);
    const n = active().length;
    assert.ok(n <= 2);
    bins[n]++;
    if (k === 500) {
      // World round-trip: existing due dates and state are sufficient; no unpersisted pacing timers.
      const due = active().map(im => im.errand.due);
      G.S = JSON.parse(JSON.stringify(G.S));
      assert.deepEqual(active().map(im => im.errand.due), due);
    }
  }
  assert.ok(bins[1] + bins[2] > 0.70 * 1800);
  assert.ok(bins[0] > 0.07 * 1800 && bins[2] > 0.22 * 1800);
  console.log('return scheduler seed', seed, 'years with 0/1/2:', bins.join('/'));
}
console.log('immortal return pacing checks passed');
