import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
import { dragonTreasureYear, dragonsYear } from '../src/dragons.js';
import { R, log } from '../src/chron.js';
import { addItem } from '../src/treasure.js';

const always = { chance: () => true, wpick: xs => xs[0], range: (a, b) => (a + b) / 2 };
newWorld('dragon-treasure-raid');
while (G.S.era !== 'mortal' || !G.S.nations.length) step();
const saved = JSON.stringify(G.S);
function setup(kind) {
  loadWorld(JSON.parse(saved));
  const S = G.S, n = S.nations[0], t = S.towns[n.capital], h = S.heroes[n.ruler];
  const r = kind === 'folk' ? G.P.regions.find(r => r.land && G.townAtRegion[r.id] == null) : G.P.regions[t.region];
  h.x = r.x; h.y = r.y;
  const d = { id: 0, name: '시라', x: r.x, y: r.y, lair: r.id, alive: true, from: 'fire', born: S.year - 1000, lifespan: 5000, moral: -0.9, power0: 28, wounds: [], grudges: [], friends: [], gold: 0 };
  S.dragons = [d]; S.dragonSlots = [];
  const holder = kind === 'hero' ? { t: 'h', id: h.id } : kind === 'vault' ? { t: 'n', id: n.id } : { t: 'folk', region: r.id };
  const it = addItem({ name: '설원의 눈', kind: 'ring', power: 5, holder, boon: 'youth', moves: 0 });
  log('magic', 3, R.q(it) + ' 소문이 퍼졌다.', { x:r.x, y:r.y });
  return { d, it, h, n, t };
}
for (const kind of ['hero', 'vault', 'town', 'folk']) {
  const {d,it,h,t} = setup(kind), S = G.S;
  const oldPop = t.pop;
  const oldScars = h.scars || 0;
  const origin = S.chron.length - 1;
  const start = S.chron.length;
  assert.equal(dragonTreasureYear(d, always), false);
  assert.equal(S.chron[start].c, origin);
  assert.ok(d.treasureHunt);
  assert.equal(dragonTreasureYear(d, always), false);
  assert.notEqual(it.holder.t, 'd');
  S.year = d.treasureHunt.due;
  assert.equal(dragonTreasureYear(d, always), true);
  assert.deepEqual(it.holder, {t:'d', id:0});
  const assault = S.chron[start+1], result = S.chron[start+2];
  assert.equal(assault.c, start);
  assert.equal(result.c, start+1);
  assert.ok(result.refs.includes('q:' + it.id));
  if (kind === 'vault' || kind === 'town') assert.ok(t.pop < oldPop);
  else assert.equal(t.pop, oldPop);
  if (kind === 'hero') { assert.ok(assault.refs.includes('h:' + h.id)); assert.equal(h.scars, oldScars + 1); assert.equal(h.alive, true); }
  assert.equal(dragonTreasureYear(d, always), false);
}
{
  const {d,it} = setup('vault');
  const holder = {...it.holder};
  dragonTreasureYear(d, always);
  G.S.year = d.treasureHunt.due;
  assert.equal(dragonTreasureYear(d, {...always,chance:()=>false}), true);
  assert.deepEqual(it.holder, holder);
  assert.match(G.S.chron.at(-1).text,/빼앗기지 않았다/);
}
{
  const {d,it,h} = setup('hero');
  dragonTreasureYear(d, always);
  const prev = G.S.chron.length;
  const due = d.treasureHunt.due;
  loadWorld(JSON.parse(JSON.stringify(G.S)));
  const dragon = G.S.dragons[d.id], item = G.S.items[it.id];
  assert.equal(dragon.treasureHunt.due, due);
  item.holder = { t:'n', id:h.nation };
  G.S.year = due;
  assert.equal(dragonTreasureYear(dragon, always), false);
  assert.match(G.S.chron[prev].text,/돌아섰다/);
  assert.equal(item.holder.t, 'n');
}
{
  const {d,h} = setup('hero');
  d.moral = .9; dragonTreasureYear(d, always); assert.equal(d.treasureHunt, undefined);
  d.moral = -.9; d.friends.push(h.id); dragonTreasureYear(d, always); assert.equal(d.treasureHunt, undefined);
  d.friends = []; d.guardOf = h.nation; dragonTreasureYear(d, always); assert.equal(d.treasureHunt, undefined);
}
{
  const {d,it} = setup('folk');
  dragonsYear({...always, chance: p => p >= 0.05 && p < 0.1, pick: xs => xs[0]});
  assert.ok(d.treasureHunt);
  G.S.year = d.treasureHunt.due;
  dragonsYear({...always, chance:p => p >= 0.5, pick: xs => xs[0]});
  assert.equal(it.holder.t, 'd');
}
console.log('dragon treasure raids: four targets, defense, motive and outcome links, protection, cooldown, save/load, actual yearly entry point');
