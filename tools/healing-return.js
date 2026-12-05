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
  // 길 떠난 영웅이 실제로 도착하도록 세계를 흐르게 한다(세계가 달라져도 시험이 흔들리지 않게)
  for(let i=0; i<1500 && h.goal.state==='open'; i++) step();
  assert.equal(h.goal.state,'done');
  assert.ok(G.S.chron.some(e => e.c === h.goal.returnEntry && /치료했다/.test(e.text)));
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
const outcome = G.S.chron.find(e => e.c === late.goal.returnEntry && e.text.includes('숨을 거두었다'));
assert.ok(outcome?.text.includes('돌아갈 길에 나섰다'));
loadWorld(JSON.parse(save));
const waiting = G.S.heroes[hero.id];
delete waiting.goal.returnEntry;
G.S.year = waiting.goal.until;
goalsYear(G.rng);
assert.ok(G.S.chron.some(e => e.c === waiting.goal.entry &&
  e.text.includes('시험 치유술') && e.text.includes('숨을 거두었다')));
console.log('travel, treatment, replay and deadline passed');
