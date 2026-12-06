import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
import { foundTown } from '../src/civ.js';
import { makeHero, heroDies } from '../src/heroes.js';
import { imperialSuccessionYear, successionCharter, successionLevy } from '../src/imperialSuccession.js';

newWorld('imperial-succession');
while (G.S.era !== 'mortal' || !G.S.nations.length) step();
const S = G.S, n = S.nations.find(z => z.fallen == null), old = S.heroes[n.ruler], cap = S.towns[n.capital];
const sp = S.species[n.sp], continent = G.P.landmassOf[cap.region], scale = G.P.W / 512;
const slots = G.P.regions.filter(r => r.land && G.P.landmassOf[r.id] === continent && G.townAtRegion[r.id] == null).slice(0, 14);
assert.equal(slots.length, 14);
n.gov = 'empire'; n.stability = 0.8; n.wars = []; n.weary = 0;
cap.pop = 2000; cap.loyalty = 1;
const regionals = [];
slots.forEach((r,i) => {
  const t = foundTown(n, r.id, 2000, sp.id);
  const branch = i >= 9;
  t.x = (cap.x + (branch ? 120 : 10) * scale + i) % G.P.W; t.y = cap.y;
  t.loyalty = branch ? 0.52 : 0.95;
  if (branch) regionals.push(t.id);
});
n.pop = 30000;
const heir = makeHero(n,{family:old.family,age:40});
const rival = makeHero(n,{family:old.family,age:40});
const seat = S.towns[regionals[0]];
rival.home = seat.id; rival.x = seat.x; rival.y = seat.y;
rival.stats.amb = 8; rival.moral.honor = 0; rival.moral.mercy = 0.4;
heir.moral.honor = 0.2; heir.moral.mercy = 0.4;
const initial = JSON.stringify(S);

rival.home = cap.id;
heroDies(old,'늙어 숨을 거두었다');
assert.equal(n.ruler,heir.id);
assert.equal(n.successionCrisis,undefined,'without a separate territorial base, succession stays ordinary');

loadWorld(JSON.parse(initial));
let empire = G.S.nations[n.id];
heroDies(G.S.heroes[old.id],'늙어 숨을 거두었다');
const crisis = empire.successionCrisis;
assert.equal(crisis.heir,heir.id);
assert.equal(crisis.claimant,rival.id);
assert.deepEqual(crisis.backers,regionals);
const root = G.S.chron[crisis.entry];
assert.equal(root.imperialSuccession.stage,'opened');
assert.equal(root.c.length,2);
assert.match(G.S.chron[root.c[0]].text,/숨을 거두었다/);
assert.match(G.S.chron[root.c[1]].text,/자리를 이었다/);
assert.equal(successionLevy(G.S.towns[seat.id],empire),0.5);
const pending = JSON.stringify(G.S);
const get = () => {
  loadWorld(JSON.parse(pending));
  const s=G.S, e=s.nations[n.id];
  assert.equal(e.successionCrisis.entry,crisis.entry);
  return [s,e,s.heroes[heir.id],s.heroes[rival.id]];
};
const finish = (s,e) => {
  s.year=e.successionCrisis.review;
  imperialSuccessionYear([e]);
  assert.equal(e.successionCrisis,undefined);
  const event = s.chron.findLast(x => x.imperialSuccession);
  assert.equal(event.c,crisis.entry);
  return event.imperialSuccession;
};
let [s,e,king,other]=get();
assert.equal(finish(s,e).stage,'charter');
const provincial = s.towns[seat.id];
assert.equal(provincial.nation,e.id);
assert.equal(successionLevy(provincial,e),1/3);
s.year += 35;
assert.equal(successionCharter(provincial,e),null);
assert.equal(successionLevy(provincial,e),1);

[s,e,king,other]=get();
other.stats.amb=6;
for (const id of regionals) s.towns[id].pop=800;
assert.equal(finish(s,e).stage,'yielded');
assert.equal(s.towns[seat.id].nation,e.id);

[s,e,king,other]=get();
king.stats.amb=4;
for(const id of regionals) s.towns[id].pop=9000;
assert.equal(finish(s,e).stage,'court-yielded');
assert.equal(e.ruler,other.id);
assert.equal(king.role,'adventurer');
assert.equal(s.towns[seat.id].nation,e.id);

[s,e,king,other]=get();
heroDies(other,'늙어 숨을 거두었다');
imperialSuccessionYear([e]);
assert.equal(s.chron.findLast(x=>x.imperialSuccession).imperialSuccession.stage,'closed');
assert.equal(s.towns[seat.id].nation,e.id);

for (const peaceful of [true,false]) {
  [s,e,king,other]=get();
  other.stats.amb=10; other.moral.honor=1;
  if (!peaceful) king.moral.mercy=other.moral.mercy=-0.5;
  const count = s.towns.length, population = e.towns.reduce((sum,i)=>sum+s.towns[i].pop,0);
  const result = finish(s,e), next=s.nations[result.other];
  assert.equal(result.stage,peaceful?'split-peace':'split-war');
  assert.equal(next.ruler,other.id);
  assert.equal(next.capital,seat.id);
  assert.equal(e.ruler,king.id);
  assert.deepEqual(next.towns,regionals);
  assert.ok(next.towns.every(i=>s.towns[i].nation===next.id));
  assert.ok(!next.towns.some(i=>e.towns.includes(i)));
  assert.equal(s.towns.length,count);
  assert.equal(e.pop+next.pop,population);
  assert.equal(e.wars.includes(next.id),!peaceful);
  if (peaceful) assert.equal(e.truce[next.id],s.year+25);
  else assert.ok(s.warlog.some(w=>w.a===e.id&&w.b===next.id&&w.open!=null));
}
loadWorld(JSON.parse(initial));
const matureCountry=G.S.nations[n.id];
const provincialMember=G.S.heroes[rival.id];
provincialMember.alive=false;
G.S.year+=10;
const before=G.S.heroes.length;
imperialSuccessionYear([matureCountry]);
assert.equal(G.S.heroes.length,before+1);
assert.equal(G.S.heroes.at(-1).born,G.S.year);
assert.notEqual(G.S.heroes.at(-1).home,cap.id);
assert.equal(matureCountry.successionCrisis,undefined);
console.log('imperial succession: real ruler death, no unsupported claim, heir birth, causal paths, levy, save/load, surrender, charter and both divisions verified');
