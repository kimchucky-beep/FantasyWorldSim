import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
import { autonomyPartners, autonomyYear, declareWar, fallNation, foundNation, foundTown, maybeUnite } from '../src/civ.js';
import { log, R } from '../src/chron.js';

newWorld('autonomy-defence');
while (G.S.era !== 'mortal' || !G.S.nations.length) step();
const S = G.S;
const big = S.nations.find(n => n.fallen == null);
const sp = S.species[big.sp];
const land = G.P.landmassOf[S.towns[big.capital].region];
const regions = G.P.regions.filter(r => r.land && G.P.landmassOf[r.id] === land && G.townAtRegion[r.id] == null).slice(0, 20);
assert.ok(regions.length >= 18);
while (big.towns.length < 12) foundTown(big, regions.shift().id, 1000, sp.id);
big.pop = 90000;
big.stability = 0.8;
big.gov = 'kingdom';
const opts = { gov: 'kingdom', silent: true, pop: 1000, faith: big.faith, tech: [] };
const former = foundNation(sp, regions.shift().id, opts);
const small = foundNation(sp, regions.shift().id, { ...opts, parent: former.id });
const enemy = foundNation(sp, regions.shift().id, opts);
const refused = foundNation(sp, regions.shift().id, opts);
const relation = (a,b,v) => { a.rel[b.id] = b.rel[a.id] = v; };
for (const n of [small, refused]) relation(n,big,65);
relation(small, former, -55);
const town = small.capital, owner = S.towns[town].nation, ruler = small.ruler;
const withinTalkYear = n => { while ((S.year + big.id + n.id) % 4) S.year++; };
withinTalkYear(small);
const origin = S.chron.length;
log('war', 2, R.n(former) + '에서 갈라져 ' + R.n(small) + '이 독립을 선언했다.');
const random = { chance: () => true };
maybeUnite(big, small, random);
const pact = small.autonomyPact;
assert.equal(pact.patron,big.id);
assert.equal(pact.until,S.year+30);
assert.equal(S.chron[pact.entry].c,origin);
assert.equal(small.ruler,ruler);
assert.equal(S.towns[town].nation,owner);
assert.equal(small.fallen,null);
maybeUnite(big, small, random);
assert.equal(small.fallen,null,'no automatic annexation while the treaty is honored');

withinTalkYear(refused);
let calls = 0;
maybeUnite(big, refused, { chance: () => ++calls > 1 });
assert.ok(refused.fallen != null,'a refused counteroffer can still lead to existing annexation');
assert.equal(refused.autonomyPact,undefined);

const checkpoint = JSON.stringify(S);
loadWorld(JSON.parse(checkpoint));
assert.equal(autonomyPartners(G.S.nations[big.id])[0].other.id,small.id);
assert.equal(G.S.towns[town].nation,owner);
function loaded() { return [big,small,enemy].map(n => G.S.nations[n.id]); }
let [b,s,e] = loaded();
declareWar(e,s,G.rng,'국경의 다툼 끝에');
assert.ok(b.wars.includes(e.id));
const defence = G.S.chron.findLast(x => x.text.includes('자치·공동방위 협약에 따라'));
assert.ok([defence.c].flat().includes(pact.entry));
assert.ok(G.S.warlog.some(w => w.a===b.id && w.b===e.id && w.end==null));

loadWorld(JSON.parse(checkpoint));
[b,s,e] = loaded();
declareWar(e,b,G.rng,'국경의 다툼 끝에');
assert.ok(s.wars.includes(e.id),'mutual defensive obligation');

loadWorld(JSON.parse(checkpoint));
[b,s,e] = loaded();
declareWar(b,e,G.rng,'국경의 다툼 끝에');
assert.ok(!s.wars.includes(e.id),'the patron cannot pull the member into offensive war');

loadWorld(JSON.parse(checkpoint));
[b,s,e] = loaded();
G.S.year = pact.until;
autonomyYear();
assert.equal(s.autonomyPact.until,pact.until+30);
assert.equal(G.S.chron[s.autonomyPact.entry].autonomy.stage,'renewed');
G.S.year = s.autonomyPact.until;
relation(s,b,10);
autonomyYear();
assert.equal(s.autonomyPact.ended,G.S.year);
assert.equal(s.fallen,null, 'a non-renewal does not annex the member');
assert.equal(autonomyPartners(s).length,0);

loadWorld(JSON.parse(checkpoint));
[b,s,e] = loaded();
declareWar(b,s,G.rng,'맹약을 저버리고');
assert.ok(s.wars.includes(b.id));
assert.equal(s.autonomyPact.ended,G.S.year);
assert.equal(autonomyPartners(s).length,0);
loadWorld(JSON.parse(checkpoint));
[b,s,e] = loaded();
b.truce[e.id] = G.S.year + 5;
s.allies.push(b.id); b.allies.push(s.id);
declareWar(e,s,random,'국경의 다툼 끝에');
assert.ok(!b.wars.includes(e.id));
assert.ok(G.S.chron.at(-1).text.includes('선약 때문에'));

loadWorld(JSON.parse(checkpoint));
[b,s,e] = loaded();
fallNation(b);
assert.equal(s.autonomyPact.ended,G.S.year);
assert.equal(s.fallen,null);

console.log('autonomy-defence ok: annexation alternative, causal chronicle, bilateral defence, offensive exclusion, renewal, breach, and save/load');
