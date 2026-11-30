import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { ensureEmblems, emblemOf } from '../src/emblem.js';
import { EMBLEM_PARTS } from '../src/emblem-catalog.js';

const counts=Object.fromEntries(Object.entries(EMBLEM_PARTS).map(([k,v])=>[k,v.length]));
for(const [k,min] of Object.entries({shape:14,division:20,charge:200,mark:24,border:12,crest:12,support:10})) assert(counts[k]>=min,`${k} parts`);
function run(withEmblems){
  newWorld('emblem-determinism');
  let guard=0;while(G.S.era!=='mortal' && guard++<400) step();
  for(let i=0;i<400*12;i++){
    step();
    if(withEmblems){const before=G.rng.s;ensureEmblems();assert.equal(G.rng.s,before,'emblem changed sim RNG');}
  }
  if(withEmblems) ensureEmblems();
  const S=G.S;
  const digest=createHash('sha256').update(JSON.stringify({chron:S.chron,nations:S.nations.map(n=>[n.id,n.gov,n.pop,n.fallen,n.reborn]),year:S.year,rng:G.rng.s})).digest('hex');
  return {digest,nations:S.nations.map(n=>({id:n.id,parent:n.parent,reborn:n.reborn,emblem:n.emblem})),rng:G.rng.s};
}
const baseline=run(false), first=run(true), second=run(true);
assert.equal(first.digest,baseline.digest,'emblems changed history');
assert.deepEqual(first.nations,second.nations,'same seed changed emblems');
const sig=e=>JSON.stringify(e), regular=first.nations.filter(n=>n.reborn==null);
assert.equal(new Set(regular.map(n=>sig(n.emblem))).size,regular.length,'duplicate emblems');
for(const n of first.nations){
  if(n.reborn!=null) assert.deepEqual(n.emblem,first.nations[n.reborn].emblem,'reborn mismatch');
  else if(n.parent!=null) assert.equal(n.emblem.charge,first.nations[n.parent].emblem.charge,'family charge mismatch');
}
assert(first.nations.every(n=>n.emblem && n.emblem.colors && n.emblem.marks.length),'missing emblem');
console.log(JSON.stringify({parts:counts,nations:first.nations.length,unique:regular.length,historyUnchanged:true,repeatIdentical:true}));
