import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { creatorEpisodes, dossierFor, settlementPopulation } from '../src/creatorDossier.js';
import './catastrophe.js';

const S=G.S, tick=G.rng.s;
const current=creatorEpisodes(S)[0];
assert.equal(current.source,'people');
assert.equal(current.entry,S.lastCatastrophe.entry);
const finished=dossierFor(S,current.entry);
assert.equal(finished.active,false);
assert.ok(finished.cause.includes('백성'));
assert.equal(finished.causes.filter(t=>t.text.startsWith('기록된 피해')).length,3);
assert.equal(finished.impact.after,settlementPopulation(S));
assert.ok(finished.impact.before>0 && finished.impact.directLoss>0);
assert.ok(finished.actions.length>0);
assert.deepEqual(dossierFor(S,finished.start),finished);
assert.deepEqual(dossierFor(JSON.parse(JSON.stringify(S)),finished.start),finished);
assert.equal(G.rng.s,tick,'reading uses no simulation RNG');

// A legacy save preserves events without inventing missing population totals.
const L={mortalStart:1,nations:[{fallen:5}],chron:[]};
const add=(y,cat,text,stage,extras={})=>L.chron.push({y,cat,text,catastrophe:{root:0,stage,...extras}})-1;
add(1,'nature','세 달이 겹쳤다.','omen');
const begin=add(3,'god','신들의 대립이 남아 있었다.','absence',{source:'sky'});
const sink=add(5,'nature','마지막 고을이 잠겼다.','drowned',{nation:0});
L.chron.push({y:5,cat:'civ',text:'마지막 고을을 바다에 잃자 고을나라가 무너졌다.',c:sink,refs:['n:0']});
add(7,'civ','오래국이 성채에서 불씨로 물러났다.','techLoss',{removed:['writing']});
const end=add(10,'god','창조주가 돌아왔다.','return');
assert.equal(dossierFor(L,begin).impact,null);
assert.equal(dossierFor(L,end).fallen.length,1);
assert.equal(dossierFor(L,end).tech.length,1);
const retreat=add(23,'god','시르가 뒤늦게 스스로 은거를 택했다.','retreat');
assert.equal(dossierFor(L,end).actions.at(-1).entry,retreat);
assert.equal(creatorEpisodes(L)[0].entry,end);
console.log('Creator dossier: backed causes, direct and net impacts, reload, evidence-only old saves and later retirements passed');
