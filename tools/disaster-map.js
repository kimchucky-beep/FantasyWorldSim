
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step, loadWorld } from '../src/sim.js';
import { foundTown } from '../src/civ.js';
import { epochsYear } from '../src/epochs.js';
import { disasterMap } from '../src/disasterMap.js';

newWorld('ash-atlas'); while(G.S.era!=='mortal'||!G.S.towns.length) step();
let S=G.S, P=G.P;
const n=S.nations[0];
for(const r of P.regions.filter(r=>r.land&&r.coast&&G.townAtRegion[r.id]==null).slice(0,9))foundTown(n,r.id,1200,n.sp);
const snapshot=JSON.stringify(S);
const only=kind=>({wpick:()=>kind,pick:xs=>xs[0],chance:()=>true,int:(a)=>a,range:()=>0.55});
function one(kind) {
  loadWorld(JSON.parse(snapshot)); S=G.S; P=G.P;
  S.year+=19; S.nextEpoch=S.year;
  epochsYear(only(kind));
  const c=S.chron.length-1,e=S.chron[c];
  assert.equal(e.mapEpoch.key,kind);
  const view=disasterMap(S,P);
  if(kind==='winter') {
    assert.equal(view.statuses[0].kind,'winter'); assert.equal(view.records.length,0); assert.equal(view.zones.size,0);
  }else{
    const marker=view.records.find(x=>x.kind===kind); assert.ok(marker); assert.equal(marker.entry,c);
    assert.equal(marker.x,e.x); assert.equal(marker.y,e.yy); assert.ok(marker.active);
    assert.ok(view.zones.size>0&&[...view.zones.values()].every(x=>x.entry===c));
  }
  return {c,e};
}
const {c}=one('volcano');
S.year=S.epoch.until;
let view=disasterMap(S,P);
assert.ok(view.records.some(x=>x.kind==='volcano'&&!x.active));
assert.equal(view.zones.size,0);
delete S.chron[c].mapEpoch;
loadWorld(JSON.parse(JSON.stringify(S))); S=G.S; P=G.P;
assert.ok(disasterMap(S,P).records.some(x=>x.entry===c&&x.kind==='volcano'&&!x.active),'old volcano recovered from dated actual chronicle');
one('flood'); one('plague'); one('winter');
const land=P.regions.find(r=>r.land),sea=P.regions.find(r=>!r.land);
const k=S.chron.length;
S.chron.push({y:S.year,cat:'nature',text:'침몰과 융기',x:sea.x,yy:sea.y,catastrophe:{stage:'rupture',sink:[sea.id],rise:[land.id]}});
view=disasterMap(S,P); assert.equal(view.zones.get(sea.id).kind,'sank'); assert.equal(view.zones.get(land.id).kind,'rose');
assert.ok(view.records.some(x=>x.entry===k&&x.kind==='rose'&&x.x===land.x));
assert.equal(view.defaultRecords.filter(x=>x.entry===k).length,2);
assert.equal(view.activeZones.size,0,'past coastline history on normal maps is indicated by icons, not active shading');
const unchanged=JSON.stringify(S); disasterMap(S,P); assert.equal(JSON.stringify(S),unchanged);
console.log('disaster atlas: actual epoch simulation, true footprints, whole-world winter, historical volcano and coast change');
