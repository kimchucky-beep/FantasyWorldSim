import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import '../src/sim.js';
import { RNG } from '../src/rng.js';
import { rebuildIndex } from '../src/chron.js';
import { workshopsYear } from '../src/workshops.js';
import { sagaHTML } from '../src/sagas.js';

function fixture(count = 1, pressure = 'levy') {
  const nation = (id, name, towns, tech, wars) => ({
    id, name, gov: 'kingdom', capital: towns[0], towns, tech, wars, research: 0,
    moral: { honor: 0 }, contact: { [1 - id]: 1 }, rel: { [1 - id]: 10 },
  });
  const town = (id, nation, hunger) => ({ id, name: id === 1 ? '누그주즈' : '도시' + id, nation, x: 10 + 10 * nation, y: 10, pop: 10000, hunger });
  const ids = Array.from({ length: count + 1 }, (_, i) => i);
  G.S = { seed: 'workshop', year: 0, month: 0, mortalStart: 0, chron: [], sagas: [],
    nations: [nation(0, '세시온', ids, ['steam','steel','iron','writing'], pressure === 'levy' ? [2] : []),
      nation(1, '이웃', [ids.length, ids.length + 1, ids.length + 2], ['iron','writing','law'], [])],
    towns: [...ids.map(id => town(id, 0, pressure === 'hunger' ? 0.1 : 0)), ...[0,1,2].map(i => town(ids.length + i, 1, 0))],
    trade: { '0-1': { a: 0, b: 1, vol: 8 } },
  };
  G.P = { W: 512 };
  G.rng = new RNG(1234);
  G.ui = null;
  rebuildIndex();
}
const advance = n => { for (let i = 0; i < n; i++) { G.S.year++; workshopsYear(); } };
const stages = () => G.S.chron.filter(e => e.workshop).map(e => e.workshop.stage);
const shop = () => G.S.workshops[1];

fixture();
const rng = G.rng.s;
G.hooks.storySaga = () => assert.fail('workshop sagas must not enqueue automatic AI writing');
advance(3);
assert.deepEqual(stages(), ['proposed']);
assert.equal(G.S.workshops[0], undefined);
assert.ok(shop().last.levy > 0);
const pending = JSON.stringify(G.S);
advance(2);
assert.deepEqual(stages(), ['proposed', 'accepted', 'delivered']);
assert.equal(shop().agreement.share, 0.55);
assert.ok(G.S.nations[0].research > 0);
assert.ok(Math.abs(shop().last.gross - shop().last.local - shop().last.crown - shop().last.supply) < 1e-10);
assert.equal(G.S.nations[0].workshopRevenue.crown, shop().last.crown);
assert.equal(G.S.chron.find(e => e.workshop?.stage === 'accepted').c, shop().agreement.root);
const html = sagaHTML(G.S.sagas);
assert.match(html, /누그주즈 공방 조합/);
assert.match(html, /처음 납품/);
const uninterrupted = JSON.stringify(G.S);
G.S = JSON.parse(pending);
rebuildIndex();
advance(2);
assert.equal(JSON.stringify(G.S), uninterrupted);
workshopsYear();
assert.equal(JSON.stringify(G.S), uninterrupted);
assert.equal(G.rng.s, rng);
advance(5);
assert.deepEqual(stages(), ['proposed','accepted','delivered','expired']);
assert.equal(G.S.chron.find(e => e.workshop?.stage === 'expired').workshop.deliveries, 5);
fixture(2);
advance(4);
assert.equal(shop().agreement.share, 0.45);
assert.ok(stages().includes('counter'));
fixture(2);
advance(3);
G.S.towns[1].hunger = 0.18;
advance(1);
assert.equal(G.S.chron.find(e => e.workshop?.town === 1 && e.workshop.stage === 'rejected').workshop.counterDeclined, true);
fixture(3);
advance(12);
assert.equal(stages().filter(s => s === 'proposed').length, 3);
assert.equal(stages().filter(s => s === 'rejected').length, 3);
assert.equal(G.S.nations.length, 2);
assert.deepEqual(G.S.nations[0].wars, [2]);
assert.equal(G.S.towns[1].nation, 0);
assert.equal(shop().agreement, null);
fixture(8);
advance(5);
assert.equal(Object.keys(G.S.workshops).length, 2, 'a large nation concentrates workshops in actual hubs');
assert.ok(stages().includes('delivered'));
fixture(1, null);
advance(10);
assert.deepEqual(stages(), []);
fixture(1, 'hunger');
G.S.nations[0].tech = ['iron','steel'];
advance(10);
assert.equal(shop(), undefined);
fixture();
advance(5);
G.S.nations[0].wars = [1, 2];
advance(1);
assert.ok(stages().includes('interrupted'));
G.S.nations[0].wars = [2];
advance(1);
assert.ok(stages().includes('resumed'));
G.S.trade['0-1'].cut = G.S.year;
advance(2);
assert.equal(shop().agreement, null);
assert.ok(stages().includes('breached'));
assert.equal(G.S.nations[0].workshopRevenue.supply, 0);
fixture();
advance(4);
G.S.towns[1].nation = 1;
G.S.nations[0].towns = [0];
G.S.nations[1].towns.push(1);
advance(1);
assert.equal(shop(), undefined);
assert.ok(stages().includes('ended'));
assert.doesNotMatch(sagaHTML(G.S.sagas), /처음 납품/);
console.log('workshops: eligibility, bargaining, supply, expiry, breach, ownership, save and storybook verified');