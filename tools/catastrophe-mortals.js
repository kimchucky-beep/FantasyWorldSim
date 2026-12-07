import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
import { catastropheYear } from '../src/catastrophe.js';
import { makeHero } from '../src/heroes.js';
import { log, locR } from '../src/chron.js';

newWorld('cataclysm-fixture');
for(let i=0;i<5000&&(!G.S.nations.length||G.S.era!=='mortal');i++)step();
const S=G.S,n=S.nations[0],town=S.towns[n.capital],r=G.P.regions[town.region];
assert.equal(S.era,'mortal');
const mortalSp=S.species.length; S.species.push({...S.species[n.sp],id:mortalSp,ageless:false,lifespan:120});
const [a,b,d]=S.imms;
for (const i of S.imms) { i.state='waiting'; i.rel={}; i.errand=null; }
for (const i of [a,b,d]) { i.sanctum={region:r.id,kind:'석실'}; i.home=r.id; }
a.state='sealed'; a.sealed=S.year; a.sealedBy='creator'; a.sealTerm=1000; a.power=35;
b.state=d.state='withdrawn'; b.linger='early'; d.linger='ages';
a.rel[b.id]=b.rel[a.id]=-100;
const cast=(away,ageless=true)=>{
  const h=makeHero(n,{age:90});
  Object.assign(h.moral,{mercy:0.8,honor:0.8});
  Object.assign(h.stats,{str:1,mag:1,amb:1});
  h.sp=mortalSp; h.lifespan=ageless?Infinity:140;
  if(away){h.alive=false;h.away=away;h.awayYear=S.year-3;}
  return h;
};
const returned=Array.from({length:42},(_,i)=>cast(['hermit','under','depart'][i%3]).id);
const working=cast(null); working.role='ruler';
const duty=G.P.regions.find(p=>p.land&&Math.abs(p.y-r.y)>100);
assert.ok(duty);
working.x=duty.x; working.y=duty.y;
working.unit=9210;
const already=working.id;
const ordinary=cast('hermit',false).id;
const dead=cast('hermit').id; S.heroes[dead].died=S.year-1; S.heroes[dead].away=null;
const innate=cast('hermit').id;
S.heroes[innate].sp=S.species.length;
S.species.push({...S.species[n.sp],id:S.species.length,ageless:true,lifespan:Infinity});
const avatar=cast('hermit').id; S.heroes[avatar].darkLord=a.id;
const root=S.chron.length;
log('nature',3,'오래된 슬픔이 겹쳤다.',locR(r.id)).catastrophe={stage:'omen',root,source:'people'};
S.catastrophe={year:S.year-2,stage:'omen',root,entries:[root],imms:{},sides:{},losses:{},source:'people',center:r.id,focusLand:G.P.landmassOf[r.id],sink:[],rise:[],sanctuaries:[]};
const opening=S.year;
const records=(stage)=>G.S.chron.filter(e=>e.catastrophe?.root===root&&e.catastrophe.stage===stage);
catastropheYear();
assert.equal(G.S.catastrophe.openYear,opening);
assert.deepEqual(records('agelessReturn').map(e=>e.catastrophe.hero),returned);
assert.deepEqual(records('agelessMuster').map(e=>e.catastrophe.hero),[already]);
assert.equal(records('agelessBattle').length,returned.length+1);
const fight=records('agelessBattle').find(e=>e.catastrophe.hero===already);
assert.equal(fight.catastrophe.region,duty.id);
assert.equal(working.x,duty.x); assert.equal(working.y,duty.y);
if(working.alive)assert.equal(working.unit,9210,'an existing journey is not cancelled by mobilization');
const fallen=records('agelessDeath');
assert.ok(fallen.length>0,'we actually lose an immortal mortal in battle');
assert.ok(fallen.every(e=>G.S.heroes[e.catastrophe.hero].died===opening&&!G.S.heroes[e.catastrophe.hero].alive));
for(const id of [ordinary,dead,innate,avatar]) assert.ok(!G.S.heroes[id].alive);
assert.ok(returned.some(id=>G.S.heroes[id].alive));
assert.ok([b,d].every(i=>i.state==='active'));

const end=opening+100;
G.S.year=end;
catastropheYear();
assert.equal(G.S.creator.averted,false);
assert.equal(G.S.imms[a.id].state,'sealed');
assert.equal(records('retreat').length,0);
assert.ok([b,d].every(i=>i.state==='active'&&i.catastropheRetreat.due>end));
const first=b.catastropheRetreat.due<d.catastropheRetreat.due?b:d; const second=first===b?d:b;
const ids=[first.id,second.id], times=ids.map(id=>G.S.imms[id].catastropheRetreat.due);
assert.ok(times[0]<times[1]);
const before=JSON.stringify(G.S);
function future() {
  for(let i=0;i<times.length;i++){
    G.S.year=times[i];
    catastropheYear();
    assert.equal(G.S.imms[ids[i]].state,'withdrawn');
    assert.equal(G.S.imms[ids[i]].withdrew,times[i]);
    if(i===0) assert.equal(G.S.imms[ids[1]].state,'active');
  }
  return records('retreat').map(e=>[e.y,e.catastrophe.immortal,e.c]);
}
const timeline=future();
loadWorld(JSON.parse(before));
assert.deepEqual(future(),timeline);
loadWorld(JSON.parse(before));
const waiting=G.S.imms[ids[0]];
waiting.errand={kind:'mourn',due:times[1]+5};
G.S.year=times[0]; catastropheYear();
assert.equal(waiting.state,'active'); assert.ok(waiting.catastropheRetreat,'busy gods retain their personal plans');
G.S.year=times[1]; waiting.errand=null; catastropheYear(); catastropheYear();
assert.equal(waiting.state,'withdrawn');
assert.equal(G.S.imms[ids[1]].state,'active','overlapping plans cannot cause same-year withdrawal');
G.S.year++; catastropheYear(); assert.equal(G.S.imms[ids[1]].state,'withdrawn');
for(const e of fallen) assert.equal(G.S.heroes[e.catastrophe.hero].alive,false,'deaths survive reload and return');
console.log('Acquired immortals: all eligible return/fight simultaneously, real deaths persist, divine retirements stagger and replay');
