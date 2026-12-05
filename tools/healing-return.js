import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step, loadWorld } from '../src/sim.js';
import { makeHero, heroesMonth } from '../src/heroes.js';
import { goalsYear, treatPatient } from '../src/goals.js';

newWorld('healing-return');
while (!G.S.nations.some(n => n.capital != null)) step();
const nation = G.S.nations.find(n => n.capital != null);
const town = G.S.towns[nation.capital];
const hero = makeHero(nation);
const spell = G.S.spells.length;
G.S.spells.push({id:spell,name:'시험 치유술',effect:'heal'});
hero.spells = [spell];
hero.goal = {kind:'heal',rel:'친구',who:'환자',state:'open',since:G.S.year,
  until:G.S.year+3,patientTown:town.id,entry:0};
hero.born = G.S.year - hero.adult - 1;
hero.x = town.x + 2;
hero.y = town.y;
assert.equal(treatPatient(hero), false);
heroesMonth(G.rng);
assert.notEqual(hero.unit, null);
assert.equal(hero.goal.state, 'open');
G.S.rngState = G.rng.s;
const save = JSON.stringify(G.S);
function finish() {
  const h = G.S.heroes[hero.id];
  for(let i=0; i<100 && h.goal.state==='open'; i++) heroesMonth(G.rng);
  assert.equal(h.goal.state,'done');
  assert.equal(G.S.chron.at(-1).c,h.goal.returnEntry);
  return JSON.stringify(G.S.chron);
}
const first = finish();
loadWorld(JSON.parse(save));
assert.equal(finish(),first);
loadWorld(JSON.parse(save));
const late = G.S.heroes[hero.id];
G.S.year = late.goal.until;
assert.equal(treatPatient(late),false);
goalsYear(G.rng);
assert.equal(late.goal.state,'failed');
console.log('travel, treatment, replay and deadline passed');
