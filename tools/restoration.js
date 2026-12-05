import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { makeHero, heroOrder } from '../src/heroes.js';
import { goalAim } from '../src/goals.js';

for (const choice of ['restore', 'withdraw', 'keep']) {
  newWorld('restoration');
  while (!G.S.nations.some(n => G.S.heroes[n.ruler]?.alive && n.fallen == null)) step();
  const n = G.S.nations.find(n => G.S.heroes[n.ruler]?.alive && n.fallen == null);
  const old = G.S.heroes[n.ruler];
  const challenger = makeHero(n);
  const oath = choice === 'keep' ? {kind:'heal', state:'open'} : null;
  old.goal = oath;
  old.stats.amb = choice === 'withdraw' ? 3 : 8;
  challenger.moral.mercy = 1;
  const rolls = [true, false];
  heroOrder(challenger, 'usurp', null, {chance: () => rolls.shift()});
  assert.equal(n.ruler, challenger.id);
  assert.ok(old.alive && old.exiled);
  const decision = G.S.chron.at(-1);
  assert.ok(G.S.chron[decision.c].refs.includes('h:' + challenger.id));
  if (choice === 'restore') {
    assert.equal(old.goal.deposition, decision.c);
    n.stability = 0.3;
    assert.equal(goalAim(old, G.rng).q, 'usurp');
    old.moral.mercy = 1;
    rolls.push(true, false);
    heroOrder(old, 'usurp', null, {chance: () => rolls.shift()});
    assert.equal(n.ruler, old.id);
    assert.equal(old.exiled, false);
    assert.equal(old.goal.state, 'done');
  } else assert.equal(old.goal, oath);
}
console.log('restore, withdraw, keep oath passed');
