import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, loadWorld } from '../src/sim.js';
import { challengesMonth } from '../src/challenges.js';
import { log, R } from '../src/chron.js';

newWorld('challenge-quota');
const S = G.S;
S.nations.push({id:0, ruler:99, tech:[], towns:[]});
for (let id = 0; id < 7; id++) {
  const h = { id, name:'시험'+id, family:'가문', alive:true, nation:0, born:-40, adult:16, moral:{honor:0.5}, exiled:id!==6 };
  S.heroes.push(h);
  if (id===6) continue;
  log('hero',1,R.h(h)+' 왕좌에 뜻을 두었다.',null,null);
  h.goal={ kind:'throne', state:'open', entry:S.chron.length-1 };
}
for(let month=0;month<3;month++){S.month=month;challengesMonth();}
assert.equal(S.challengeStarts.count,3);
G.S.rngState=G.rng.s;
const save=JSON.stringify(S);
function run(){
  for(let month=3;month<10;month++){G.S.month=month;challengesMonth();}
  assert.equal(G.S.challengeStarts.count,4);
  G.S.year++;G.S.month=0;challengesMonth();
  assert.equal(G.S.challengeStarts.count,1);
  return JSON.stringify([G.S.chron,G.S.challengeStarts,G.S.heroes.map(h=>h.goal),G.rng.s]);
}
const expected=run();loadWorld(JSON.parse(save));assert.equal(run(),expected);
console.log('quota, pending decision and rollover replay passed');
for (const accept of [true,false]) {
  loadWorld(JSON.parse(save));
  const h=G.S.heroes.find(x=>x.goal?.decision?.phase==='decision');
  const d=h.goal.decision, ally=G.S.heroes[d.targetState];
  ally.exiled=accept;
  ally.moral.honor=0.5;
  challengesMonth();
  assert.equal(d.phase,accept ? 'done' : 'failed');
}
console.log('appeal accepted and refused');

loadWorld(JSON.parse(save));
const claimant = G.S.heroes.find(h => h.goal?.decision?.phase === 'decision');
const sovereign = G.S.heroes[claimant.goal.decision.targetState];
G.S.nations[claimant.nation].ruler = sovereign.id;
sovereign.role = 'ruler';
challengesMonth();
assert.equal(claimant.goal.decision.phase, 'withdraw');
assert.ok(G.S.chron[claimant.goal.decision.last].refs.includes('h:' + sovereign.id));
console.log('withdrawal names the relative who holds the crown');
