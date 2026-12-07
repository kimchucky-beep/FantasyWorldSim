import assert from 'node:assert/strict';
import {G} from '../src/state.js';
import {newWorld,loadWorld,step} from '../src/sim.js';
import {makeHorde,hordesYear,heroAssault} from '../src/hordes.js';
import {eligibleHordeHero} from '../src/hordeHeroes.js';
import {dossierFor} from '../src/creatorDossier.js';
import {makeHero} from '../src/heroes.js';
import {applyEdit} from '../src/planet.js';
import {log,locR} from '../src/chron.js';
import {bfs} from '../src/civ.js';
import {checkWorld} from '../src/worldcheck.js';

const S=newWorld('gamma');
for(let i=0;i<6000&&(!S.nations.length||S.era!=='mortal');i++)step();
assert(S.nations.length&&S.era==='mortal');
const start=JSON.stringify(S);
const quiet={chance:()=>false,range:()=>1,poisson:()=>0};
function advanceEligible(w,kind){
  for(let i=0;i<100&&!eligibleHordeHero(w,kind);i++)G.S.year++;
  assert(eligibleHordeHero(w,kind));
}
const free=id=>G.S.owner[id]<0&&G.townAtRegion[id]==null&&G.P.regions[id].land;
function example(coast=false){
  const S=G.S,n=S.nations[0];
  const r=G.P.regions.find(r=>free(r.id)&&(!coast || r.coast&&r.nb.some(free)));
  assert(r);
  const w=makeHorde({kind:'오크',region:r.id,size:280},G.rng);
  w.moral=-.2;w.born=S.year-30;
  return {S,n,r,w};
}

{
  const {S,n,r,w}=example(), h=makeHero(n,{role:'hunter'});
  h.stats.str=10;h.stats.mag=5;h.spells=[];h.x=r.x;h.y=r.y;
  const chief=w.chief;advanceEligible(w,'defend');
  S.rngState=G.rng.s;
  const snapshot=JSON.stringify(S), mainRoll=G.rng.s;
  function fight(){
    const W=G.S.hordes[w.id], H=G.S.heroes[h.id];
    heroAssault(H,W.id,quiet);
    const hero=G.S.hordeHeroes[W.champion], act=G.S.chron[hero.acts[0].entry];
    assert.notEqual(W.chief,hero.name);
    assert.equal(W.chief,chief);
    assert.equal(W.wins,1);assert.equal(W.gone,null);
    assert.equal(act.hordeHero.assailant,H.id);
    assert.ok(act.refs.includes('u:'+hero.id)&&act.refs.includes('w:'+W.id));
    assert.equal(act.c,hero.acts[0].entry-1,'actual enemy retreat is the cause');
    assert.equal(G.rng.s,mainRoll);
    assert(!eligibleHordeHero(W,'defend'),'same year deeds cannot be duplicated');
    G.S.year=hero.servesUntil;
    hordesYear(quiet);
    assert.equal(hero.end.result,'retired');
    assert.equal(W.champion,undefined); assert(W.heroes.includes(hero.id));
    const saga=G.S.sagas.find(x=>x.key==='horde-hero:'+hero.id);
    assert.ok(saga?.paras.join(' ').includes('부락 밖으로'));
    assert.deepEqual(saga.refs,['u:'+hero.id,'w:'+W.id]);
    return JSON.stringify({hero,act,saga});
  }
  const first=fight();loadWorld(checkWorld(JSON.parse(snapshot)));assert.equal(fight(),first);
}
{
  loadWorld(JSON.parse(start)); const {S,r,w}=example(true);
  advanceEligible(w,'flight');
  const root=S.chron.length;
  log('god',3,'창조주가 외면했다.',locR(r.id)).catastrophe={root,stage:'absence'};
  const rupture=S.chron.length;
  log('nature',3,'섬이 잠겼다.',locR(r.id),root).catastrophe={root,stage:'rupture'};
  const edit={type:'tectonic',sink:[r.id],rise:[]};S.edits.push(edit);applyEdit(G.P,edit);
  const safe=bfs(r.id,1,4,free,1).found[0];assert(safe!=null);
  S.catastrophe={root,open:root,stage:'absence',rupture,sink:[r.id],entries:[root,rupture]};
  const old=w.size;hordesYear(quiet);
  assert.equal(w.region,safe);assert(G.P.regions[w.region].land);assert(w.size<old);
  const act=S.chron[S.hordeHeroes[w.champion].acts[0].entry];
  assert.equal(act.hordeHero.saved,Math.round(old*.6));
  assert.equal(act.c,rupture);
  assert.ok(dossierFor(S,root).actions.some(e=>e.stage==='hordeHeroFlight'));
}
console.log('Horde heroes: real defense reversal, chief unchanged, history and saga, deterministic reload, coast rescue and dossier');
