import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { heroEmergenceChance, isRenownedHero } from '../src/heroStatus.js';
import { catastropheHeroOpening } from '../src/catastrophe.js';
for (const pop of [0,100,10000,10000000]) {
  const old=Math.min(0.035,0.002+Math.sqrt(pop)/9000);
  assert.equal(heroEmergenceChance(pop),old/3);
  assert.equal(heroEmergenceChance(pop,true),old);
}
assert(!isRenownedHero({fame:0,deeds:[],role:'adventurer'}));
assert(!isRenownedHero({fame:2,deeds:[],role:'ruler'}));
assert(!isRenownedHero({fame:0,emergence:{kind:'crisis'},deeds:[]}));
for (const h of [{legend:{}},{fame:4},{deeds:[{kind:'catastrophe-stand'}]},
  {deeds:[{kind:'catastrophe-rescue'}]},{goal:{state:'done'}},{pastGoals:[{state:'done'}]}]) assert(isRenownedHero(h));
const S=newWorld('gamma');
for (let i=0; i<400 && S.era!=='mortal'; i++) step();
assert.equal(S.era,'mortal');
const center=G.P.regions.find(r=>r.land), far=G.P.regions.find(r=>r.land&&Math.abs(r.y-center.y)>135);
assert(far);
const n={id:0,capital:0}, town={nation:0,region:center.id};
S.towns=[town]; S.catastrophe={stage:'omen',openYear:S.year,center:center.id,focusLand:G.P.landmassOf[center.id],sanctuaries:[],duration:100};
assert.equal(catastropheHeroOpening(n),null);
S.catastrophe.stage='absence';
assert.equal(catastropheHeroOpening(n),S.catastrophe);
town.region=far.id; assert.equal(catastropheHeroOpening(n),null);
town.region=center.id; S.catastrophe.sanctuaries.push(0); town.id=0;
assert.equal(catastropheHeroOpening(n),null);
S.catastrophe.sanctuaries=[]; S.catastrophe.openYear=S.year-39;
assert(catastropheHeroOpening(n)); S.catastrophe.openYear--; assert.equal(catastropheHeroOpening(n),null);
delete S.catastrophe.duration; S.catastrophe.openYear=S.year-8;
assert.equal(catastropheHeroOpening(n),null);
console.log('Hero emergence: ordinary 1/3, local crisis unchanged, no automatic recognition, crisis bounds passed');
