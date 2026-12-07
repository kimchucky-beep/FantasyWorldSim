import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, startMortal, loadWorld, step } from '../src/sim.js';
import { catastropheYear } from '../src/catastrophe.js';
import { foundNation, foundTown, wrapDx } from '../src/civ.js';
import { makeHero } from '../src/heroes.js';
import { TECHS, techTier } from '../src/data.js';
import { alignmentDay } from '../src/sky.js';
import { RNG, hashStr } from '../src/rng.js';
import { checkWorld } from '../src/worldcheck.js';
import { log } from '../src/chron.js';
import { civilianCrisis } from '../src/civilianCrisis.js';
import { creatorNoticeData } from '../src/creatorNotice.js';

newWorld('cataclysm-fixture');
while(G.S.era!=='mortal' || !G.S.nations.length)step();
const S0=G.S, sp=S0.species[S0.nations[0].sp];
const P=G.P;
const coast=P.regions.find(r=>r.coast && r.temp>13 && r.elev<0.25 && G.townAtRegion[r.id]==null &&
  r.nbLand.length>=2 && P.landmassOf[r.id]>=0 &&
  P.regions.some(q=>!q.land&&!q.nbLand.length&&q.temp>6&&q.elev>-0.57&&q.cells.length>48&&Math.hypot(wrapDx(r.x-q.x),r.y-q.y)<160));
assert.ok(coast);
const testNations=n=>n.fallen==null&&n.towns.length;
const nearby=P.regions.filter(r=>r.land && !r.coast && G.townAtRegion[r.id]==null && r.fert>0.45 &&
  Math.hypot(wrapDx(r.x-coast.x),r.y-coast.y)<140).sort((a,b)=>Math.hypot(wrapDx(a.x-coast.x),a.y-coast.y)-Math.hypot(wrapDx(b.x-coast.x),b.y-coast.y));
const foreign=P.regions.filter(r=>r.land && !r.coast && G.townAtRegion[r.id]==null && !nearby.includes(r)).slice(0,7);
assert.ok(nearby.length>=5);
const doomed=foundNation(sp,coast.id,{silent:true,pop:2500,gov:'kingdom'});
const refuge=foundNation(sp,nearby[0].id,{silent:true,pop:30,gov:'kingdom'});
const remote=foundNation(sp,foreign[0].id,{silent:true,pop:100,gov:'kingdom'});
for(const r of nearby.slice(1,6)) foundTown(refuge,r.id,9000,sp.id);
for(const r of foreign.slice(1,7)) foundTown(remote,r.id,100,sp.id);
doomed.faith=null; refuge.faith=null;
doomed.tech=TECHS.map(t=>t.key);
refuge.tech=TECHS.map(t=>t.key);
remote.tech=TECHS.filter(t=>t.tier===0).map(t=>t.key);
for(const t of TECHS) S0.firsts['tech-'+t.key]=S0.year;
const before=techTier(refuge);
const [a,b,d]=S0.imms;
for(const i of [a,b,d]) {
  i.home=coast.id; i.sanctum={region:coast.id,kind:'석실'};
  i.rel={}; i.bonds={}; i.errand=null;
}
a.state='sealed'; a.sealed=S0.year; a.sealedBy='creator'; a.sealTerm=1000;
b.state=d.state='withdrawn';
a.rel[b.id]=-100; b.rel[a.id]=-100; d.rel[b.id]=-85;
const make=(nation,honor,mercy,amb)=>{
  const h=makeHero(nation,{age:95}); h.x=coast.x; h.y=coast.y; h.moral.honor=honor; h.moral.mercy=mercy;
  Object.assign(h.stats,{wis:9,amb});
  return h;
};
make(doomed,-.8,-.6,10); make(doomed,.9,.8,4); make(refuge,-.4,-.3,3);
const ids=[a.id,b.id,d.id];
for(const n of S0.nations.filter(testNations)) { n.hunger=.4; n.stability=.15; }
let y0=S0.mortalStart+420;
while(y0<S0.mortalStart+40000) {
  const rng=new RNG(hashStr('catastrophe|'+S0.seed+'|'+y0));
  const ports=S0.towns.filter(t=>t.ruined==null&&t.pop>0&&P.regions[t.region].coast&&P.regions[t.region].elev<0.43);
  if(alignmentDay(S0.sky,y0)>=0 && rng.chance(.22) &&
      rng.wpick(ports,t=>(0.4+0.6*(1-P.regions[t.region].elev))*(1+S0.nations[t.nation].hunger)).id===doomed.capital) break;
  y0++;
}
assert.ok(y0<S0.mortalStart+40000,'some real alignment+seed draw meets rare gate');
S0.year=y0;
const rng0=G.rng.s;
S0.rngState=rng0;
const notEnough=JSON.stringify(S0);
a.state='active';
catastropheYear();
assert.equal(S0.catastrophe,undefined,'alignment and misery alone cannot unbind a world with no seals');
loadWorld(JSON.parse(notEnough)); G.S.rngState=G.rng.s;
catastropheYear();
let S=G.S;
assert.equal(S.catastrophe.stage,'omen');
assert.equal(G.rng.s,rng0,'passive omen logic never consumes simulation randomness');
const event=S.catastrophe, original=event.sink.map(id=>G.P.regions[id].land);
assert.ok(event.sink.includes(coast.id));
assert.ok(event.rise.length>=2,'fixture has warm offshore cells');
const refuges=event.sanctuaries.slice();
const advance=(target)=>{
  while(G.S.year<target) { G.S.year++; catastropheYear(); }
};
const announced=[];
G.ui={ onCreatorTurn:k=>{
  const {stage}=G.S.chron[k].catastrophe;
  assert.equal(G.S.creator.averted,stage==='absence','UI sees the committed world, not a half-applied event');
  if(stage==='absence') assert.equal(G.S.imms[a.id].state,'active','seal already released before opening screen');
  if(stage==='return') assert.equal(G.S.imms[a.id].state,'sealed','seal restored before opening screen');
  announced.push(k);
}};
advance(y0+2); S=G.S;
assert.deepEqual(announced,[S.catastrophe.open]);
assert.equal(creatorNoticeData(S,event.root),null,'an omen is not a major modal');
const absence=creatorNoticeData(S,S.catastrophe.open);
assert.equal(absence.title,'창조주가 세계를 외면했다');
assert.ok(absence.details.some(s=>s.includes('굶주림')));
assert.ok(absence.details.some(s=>s.includes(a.name)&&s.includes(b.name)));
assert.ok(!absence.details.join('').includes('{{'));
assert.equal(S.creator.averted,true);
assert.deepEqual(ids.map(id=>S.imms[id].state),['active','active','active']);
assert.equal(S.chron.filter(e=>e.catastrophe?.root===event.root&&e.catastrophe.stage==='sealed').length,1);
const snapshot=JSON.stringify(S);
advance(y0+11);
S=G.S;
assert.ok(S.catastrophe.rupture!=null);
assert.ok(S.chron.some(e=>e.catastrophe?.stage==='divineBattle'));
assert.ok(S.chron.some(e=>e.catastrophe?.stage==='heroBattle'));
assert.ok(S.chron.some(e=>e.catastrophe?.stage==='defiance'));
assert.ok(S.chron.some(e=>e.catastrophe?.stage==='flight'&&e.catastrophe.saved>0));
assert.ok(S.nations[doomed.id].fallen!=null);
assert.equal(S.towns[doomed.capital].ruinWhy,'대재앙 때 바다 아래 잠겼다');
assert.equal(G.P.regions[coast.id].land,false);
assert.ok(S.catastrophe.rise.every(id=>G.P.regions[id].land));
assert.ok(refuges.every(id=>S.towns[id].ruined==null));
assert.ok(S.towns.every(t=>t.ruined!=null||G.P.regions[t.region].land));
const terrain=()=>G.P.regions.map(r=>[r.land,r.fert,r.elev,G.P.landmassOf[r.id],r.nbLand.length,r.nbSea.length]);
const terrainAt=terrain(), mid=JSON.stringify(S);
const end=y0+2+100;
const beforeBreak=G.S.chron.length;
advance(y0+2+39);
assert.equal(G.S.creator.averted,true);
const beforeRecovery=G.S.chron.filter(e=>['ash','divineBattle','heroBattle'].includes(e.catastrophe?.stage)).length;
advance(end-1);
assert.equal(G.S.creator.averted,true,'more than a lifetime later, the Creator has not yet returned');
assert.equal(G.S.chron.filter(e=>['ash','divineBattle','heroBattle'].includes(e.catastrophe?.stage)).length,beforeRecovery,'the rebuilding phase does not loop years of harm');
assert.ok(G.S.chron.slice(beforeBreak).some(e=>e.catastrophe?.stage==='rebuilding'));
advance(end);
S=G.S;
const k=S.lastCatastrophe.root;
assert.equal(announced.length,2);
assert.equal(announced[1],S.lastCatastrophe.entry);
const returning=creatorNoticeData(S,S.lastCatastrophe.entry);
assert.equal(returning.title,'창조주가 다시 세계를 주시한다');
assert.ok(returning.details.some(s=>s.includes('침몰한 고을')));
assert.ok(returning.details.some(s=>s.includes('멸망한 나라')));
G.ui=null;
const outcome=()=>JSON.stringify({chron:S.chron.slice(k),sagas:S.sagas,imms:S.imms,tech:S.nations.map(n=>n.tech),edits:S.edits,after:S.catastropheAfter,last:S.lastCatastrophe});
const expected=outcome();
assert.equal(S.creator.averted,false);
assert.equal(S.catastrophe,undefined);
assert.equal(S.catastropheAfter,end+550);
assert.equal(S.imms[a.id].state,'sealed');
assert.ok(S.sagas.some(s=>s.kind==='catastrophe'&&s.paras.join('').includes('바다에 잠겼다')));
assert.ok(techTier(S.nations[refuge.id])<before,'surviving state loses technological capacity');
for(const e of S.chron.filter(e=>e.catastrophe)) {
  assert.ok([].concat(e.c??[]).every(id=>id<S.chron.indexOf(e)));
}
assert.deepEqual(original,event.sink.map(()=>true));
loadWorld(checkWorld(JSON.parse(mid)));
assert.deepEqual(terrain(),terrainAt,'loading rebuilds the new coast, fertility, features and route graph');
advance(end); S=G.S;
assert.equal(outcome(),expected,'mid-disaster load cannot create a different outcome or second book');
loadWorld(JSON.parse(snapshot)); advance(end); S=G.S;
assert.equal(outcome(),expected,'pre-rupture load replays politics, fighting and coast exactly once');
// Resume the actual monthly entry point from the post-disaster world.
for(let i=0;i<12*4;i++)step();
assert.ok(G.S.towns.every(t=>t.ruined!=null||G.P.regions[t.region].land));
assert.equal(G.S.sagas.filter(s=>s.kind==='catastrophe').length,1);
console.log('creator eclipse: aligned omen, simultaneous release, three hero alignments, battle and relief, sunk state, replayable new coastline, deep tech loss and single chronicle');


// Independent civilian path: no aligned sky or sealed immortal is required.
loadWorld(JSON.parse(notEnough)); S=G.S;
G.ui=null;
for(const i of S.imms) if(i.state==='sealed') { i.state='active'; i.sealed=null; }
let trigger=S.year+85;
while(!new RNG(hashStr('catastrophe|'+S.seed+'|'+trigger)).chance(.16))trigger++;
const lives=G.P.regions[nearby[0].id];
const harm=(year,kind,incident,r,people=16000)=>{
  S.year=year;
  const e=log('civ',3,`기록된 피해: ${kind}`,r);
  e.civilLoss={kind,incident,people,region:r.id};
  return S.chron.length-1;
};
const famine=harm(trigger-17,'famine','famine:test',lives);
harm(trigger-13,'famine','famine:test',coast);
const raid=harm(trigger-7,'war','war:test1',coast);
harm(trigger-1,'war','war:test1',lives);
S.year=trigger;
assert.equal(civilianCrisis(S,G.P),null,'repeated harm reports from two events are not three independent events');
const flood=harm(trigger,'land','flood:test',lives);
const picked=civilianCrisis(S,G.P);
assert.equal(picked.incidents.length,3);
assert.ok(picked.entries.includes(flood));
assert.ok(picked.entries.some(k=>k===famine||S.chron[k].civilLoss.incident==='famine:test'));
catastropheYear();
assert.equal(S.catastrophe.source,'people');
assert.equal(S.catastrophe.stage,'omen');
assert.ok(S.chron[S.catastrophe.root].c.includes(flood));
advance(trigger+2); S=G.S;
assert.equal(S.creator.averted,true,'civilian tragedy starts absence even with no sealed immortals');
const opened=S.catastrophe.open;
assert.equal(S.chron[opened].catastrophe.source,'people');
assert.ok(creatorNoticeData(S,opened).details.some(x=>x.includes('기록된 피해')));
assert.ok(!creatorNoticeData(S,opened).story.includes('세 달'));
const returnYear=trigger+102;
advance(returnYear-1);
assert.equal(S.creator.averted,true);
advance(returnYear);
assert.equal(S.creator.averted,false);
assert.equal(S.catastropheAfter,returnYear+550);
assert.equal(S.lastCatastrophe.source,'people');
const restored=G.P.regions.filter(r=>r.land && Math.hypot(wrapDx(r.x-lives.x),r.y-lives.y)<65).slice(0,2);
assert.equal(restored.length,2);
harm(returnYear+5,'famine','famine:next',restored[0]);
harm(returnYear+9,'war','war:next',restored[1]);
harm(returnYear+12,'land','flood:next',restored[0]);
assert.ok(civilianCrisis(S,G.P),'fresh horrors after the return would otherwise qualify');
catastropheYear();
assert.equal(S.catastrophe,undefined,'a new severe cluster cannot bypass the shared 550-year cooldown');
// Later incidents in a spent war do not retry the same case, even after a failed draw.
S.year=returnYear+12;
S.civilianAppealIncidents={'famine:next':S.year,'war:next':S.year,'flood:next':S.year};
S.lastCivilianAppeal=S.chron.length-1;
harm(returnYear+13,'war','war:next',restored[0]);
assert.equal(civilianCrisis(S,G.P),null,'duplicate case is not new evidence for a second draw');
S.year=returnYear+550;
assert.equal(civilianCrisis(S,G.P),null,'old suffering cannot restart a catastrophe when cooldown ends');
catastropheYear();
assert.equal(S.catastrophe,undefined);
console.log('civilian eclipse: independent real incident families, causal UI, exact return, no reroll and shared cooldown');
