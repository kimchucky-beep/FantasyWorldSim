import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
import { log, locR } from '../src/chron.js';
import { RNG, hashStr } from '../src/rng.js';
import { makeHero } from '../src/heroes.js';
import { catastropheBeastsYear } from '../src/catastropheBeasts.js';

newWorld('cataclysm-fixture');
for(let k=0;k<5000 && (G.S.era!=='mortal'||!G.S.nations.length);k++)step();
const S=G.S, n=S.nations.find(x=>x.fallen==null), t=S.towns[n.capital], r=G.P.regions[t.region];
assert.ok(t); S.towns.forEach(x=>{x.pop=0;}); t.pop=230; n.pop=230; t.walls=false;n.spells=[];
S.units=[]; S.beasts=[]; S.heroes=[];
const battle=(kind,text,cause=null)=>{
  const k=S.chron.length; const e=log('god',3,text,locR(r.id),cause);
  e.catastrophe={root,stage:kind}; return k;
};
const root=S.chron.length;
battle('omen','흔들린 터전');
const open=battle('absence','창조주의 외면',root);
const ash=battle('ash','오래 내린 재',open);
const im=S.imms[0], foe=S.imms[1];
im.state='active'; im.home=r.id; im.sanctum={region:r.id}; im.catastropheRoot=root;
foe.state='sealed';
const seal=battle('sealed','봉인이 열린 창조주의 권속',open);
const year=S.year;
const c=S.catastrophe={root,open,openYear:year-3,duration:100,stage:'absence',center:r.id,sink:[],sanctuaries:[],lastAsh:ash,entries:[root,open,ash,seal],imms:{[im.id]:{state:'sealed',entry:seal}}};
const beast=(id,at=r,extra={})=>({name:'괴수 '+id,id,alive:true,dormant:false,region:at.id,lair:at.id,x:at.x,y:at.y,power:55,creator:{t:'i',id:im.id},sea:false,kills:0,...extra});
let id=0;
const roll=(i,first,y=S.year)=>{const rng=new RNG(hashStr('catastrophe-beast|'+S.seed+'|'+root+'|'+y+'|'+i));return rng.chance(first);};
while(!roll(id,.58))id++;
S.beasts[id]=beast(id,r,{dormant:true});
const excluded=id+1; S.beasts[excluded]=beast(excluded,r,{fallenImm:im.id});
const beastId=id;
S.beasts=Array.from({length:S.beasts.length},(_,i)=>S.beasts[i]??beast(i,r,{alive:false}));
const state=G.rng.s, pop=t.pop, before=JSON.stringify(S);
const get=(name)=>G.S.chron.filter(e=>e.catastrophe?.root===root&&e.catastrophe?.stage===name);
const run=()=>{
  const s=G.S, c=s.catastrophe;
  catastropheBeastsYear(s,c);
  assert.equal(get('beastWake').length,1);
  assert.equal(s.beasts[beastId].dormant,false);
  assert.equal(get('beastRaid').length,1);
  const loss=get('beastRaid')[0].catastrophe.loss;
  assert.ok(loss>0);
  assert.equal(s.towns[t.id].pop,pop-loss);
  assert.equal(c.beastPopLoss,loss);
  assert.equal(G.rng.s,state);
  assert.ok(c.entries.includes(s.chron.indexOf(get('beastRaid')[0])));
  const previous=s.chron.length;
  catastropheBeastsYear(s,c);
  assert.equal(s.chron.length,previous);
  return { marks:c.beastMarks, loss, records:[...get('beastWake'),...get('beastRaid')].map(e=>e.text) };
};
const result=run(); loadWorld(JSON.parse(before));
assert.deepEqual(run(),result);

// Near an active opposing immortal, a strong beast can wound a god, not kill it.
// No local civilian target is needed; use the same map but remove the only reachable settlement from the fixture.
loadWorld(JSON.parse(before));const Q=G.S;const C=Q.catastrophe;
Q.towns.forEach(x=>{x.pop=0;});
Q.beasts[beastId].creator={t:'wild'};
Q.beasts[beastId].power=250; Q.beasts[beastId].dormant=false;
while(!roll(beastId,.47,Q.year))Q.year++;
catastropheBeastsYear(Q,C);
const duel=get('beastClash').at(-1);
assert.ok(duel&&duel.catastrophe.won&&duel.catastrophe.immortal===im.id);
assert.ok(Q.imms[im.id].wounds.length>0&&Q.imms[im.id].state==='active');
assert.equal(C.beastPopLoss,undefined);

// An actual loss of ground moves a land beast to a live region, once; an omen never triggers action.
loadWorld(JSON.parse(before));
const F=G.S,K=F.catastrophe,water=G.P.regions.find(p=>!p.land&&Math.hypot(p.x-r.x,p.y-r.y)<85);
assert.ok(water);
const b=F.beasts[beastId];Object.assign(b,{region:water.id,lair:water.id,x:water.x,y:water.y});
K.rupture=ash;K.sink=[water.id];K.stage='omen';
catastropheBeastsYear(F,K);assert.equal(get('beastDisplaced').length,0);
K.stage='absence';catastropheBeastsYear(F,K);
assert.equal(get('beastDisplaced').length,1);assert.ok(G.P.regions[b.region].land);
assert.equal(K.beastMarks[b.id].displaced,true);
console.log('Catastrophe beasts: bounded real actors, linked raid losses and clash wounds, real relocations, replay and isolated RNG passed');
