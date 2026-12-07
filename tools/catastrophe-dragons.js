import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld,loadWorld,step } from '../src/sim.js';
import { catastropheDragonYear,dragonTreasureYear,dragonsYear } from '../src/dragons.js';
import { dossierFor } from '../src/creatorDossier.js';
import { addItem,moveItem } from '../src/treasure.js';
import { log,R,locR } from '../src/chron.js';
import { wrapDx } from '../src/civ.js';

newWorld('dragon-treasure-raid');
for(let i=0;i<6000&&(G.S.era!=='mortal'||!G.S.nations.length);i++)step();
assert.ok(G.S.nations.length);
const saved=JSON.stringify(G.S);
const quiet={chance:()=>false,wpick:()=>null,pick:xs=>xs[0],range:(a,b)=>(a+b)/2};
const always={...quiet,chance:()=>true,wpick:xs=>xs[0]};
function example({moral=-.9,holder='lost',gods=false}={}) {
  loadWorld(JSON.parse(saved));
  const S=G.S,n=S.nations[0],town=S.towns[n.capital],r=G.P.regions[town.region];
  S.items=[]; S.dragons=[]; S.dragonSlots=[];
  const d={id:0,name:'시라',x:r.x,y:r.y,lair:r.id,alive:true,from:'fire',born:S.year-1000,lifespan:5000,moral,power0:35,wounds:[],grudges:[],friends:[],gold:0};
  S.dragons.push(d); town.pop=3000;
  const it=holder ? addItem({ name:'설원의 눈',kind:'ring',power:7,holder:holder==='lost'?{t:'lost',region:r.id}:{t:'n',id:n.id},boon:'youth',moves:0 }) : null;
  if(it)log('magic',2,R.q(it)+' 소문이 퍼졌다.',locR(r.id));
  const root=S.chron.length;
  log('nature',3,'시험 전조',locR(r.id)).catastrophe={root,stage:'omen'};
  const open=S.chron.length;
  log('god',3,'창조주가 외면했다',locR(r.id),root).catastrophe={root,stage:'absence'};
  S.catastrophe={root,open,openYear:S.year,stage:'absence',duration:100,center:r.id,entries:[root,open],imms:{},losses:{}};
  const im=S.imms[0];
  if(gods){im.state='active';im.home=r.id;im.domain='fire';im.hero=null;im.beast=null;im.errand=null;S.catastrophe.imms[im.id]={};}
  return {S,n,town,r,d,it,im,c:S.catastrophe};
}

{
  const {S,c,it,d}=example({moral:.7});
  const h=S.year; const snapshot=JSON.stringify(S);
  const future=()=>{
    for(let i=0;i<38;i++){G.S.year=h+i; dragonsYear(quiet);if(G.S.items[it.id].holder.t==='d')break;}
    const D=dossierFor(G.S,c.open);
    const trail=D.actions.find(e=>e.stage==='dragonTreasureTrail'), found=D.actions.find(e=>e.stage==='dragonTreasureFound');
    assert.ok(trail&&found,'the real yearly entry point runs and reports the hunt');
    assert.equal(G.S.chron[found.entry].c,trail.entry);
    assert.deepEqual(G.S.items[it.id].holder,{t:'d',id:d.id});
    return [trail,found];
  };
  const first=future();loadWorld(JSON.parse(snapshot));assert.deepEqual(future(),first);
}
{
  const {S,c,it,d,town,n}=example({holder:'vault'}); const pop=town.pop;
  dragonTreasureYear(d,always,c); assert.equal(d.treasureHunt.episode,c.root);
  S.year=d.treasureHunt.due;
  assert.equal(dragonTreasureYear(d,always,c),true);
  assert.deepEqual(it.holder,{t:'d',id:0});
  assert.equal(c.dragonPopLoss,pop-town.pop); assert.ok(c.dragonPopLoss>0);
  assert.ok(dossierFor(S,c.open).actions.some(e=>e.stage==='dragonTreasureRaid'));
}
{
  const {S,c,d,it,r}=example({holder:'vault'});
  dragonTreasureYear(d,always,c); const due=d.treasureHunt.due;
  moveItem(it,{t:'lost',region:r.id},null); S.year=due;
  assert.equal(dragonTreasureYear(d,always,c),false);
  assert.equal(it.holder.t,'lost'); assert.equal(S.chron.at(-1).catastrophe.stage,'dragonTreasureAbandon');
}
{
  const {S,c,d,im,r}=example({holder:null,gods:true});
  const start=S.year;
  for(let i=0;i<15;i++){S.year=start+i; if(catastropheDragonYear(d))break;}
  const rows=dossierFor(S,c.open).actions;
  const duel=rows.find(e=>e.stage==='dragonDivineClash'), end=rows.find(e=>e.stage==='dragonDivineResult');
  assert.ok(duel&&end);
  const rec=S.chron[end.entry];
  assert.equal(rec.c,duel.entry); assert.equal(rec.x,r.x); assert.equal(rec.yy,r.y);
  assert.equal(rec.catastrophe.immortal,im.id);
  if(rec.catastrophe.killed) assert.equal(d.alive,false);
  if(rec.catastrophe.injury==='immortal') assert.ok(im.wounds.at(-1).loss>0);
}
{
  const {S,c,d,im,r}=example({holder:null,gods:true});
  const old=S.chron.length;
  const distant=G.P.regions.find(q=>Math.hypot(wrapDx(q.x-r.x),q.y-r.y)>155*G.P.W/1024);
  assert.ok(distant); im.home=distant.id;
  const y=S.year;for(let i=0;i<35;i++){S.year=y+i;assert.equal(catastropheDragonYear(d),false);}
  im.home=r.id; im.state='withdrawn';S.year=y;
  assert.equal(catastropheDragonYear(d),false);
  im.state='active';c.stage='omen';assert.equal(catastropheDragonYear(d),false);
  c.stage='absence';S.year=y+40;assert.equal(catastropheDragonYear(d),false);
  assert.equal(S.chron.length,old);
}
console.log('Catastrophe dragons: actual treasure, raid loss, stale target, replay, local duel and stage/range guards passed');
