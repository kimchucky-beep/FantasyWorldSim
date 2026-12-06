import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
import { civMonth, endWar, foundNation, foundTown } from '../src/civ.js';
import { log, R, rebuildIndex } from '../src/chron.js';
import { warBegan, fillMissingWarBooks, sagaHTML } from '../src/sagas.js';
import { warBattleEntries, warRecordLines } from '../src/warrecords.js';

newWorld('war-records');
while (G.S.era !== 'mortal' || !G.S.nations.length) step();
let S=G.S;
const a=S.nations.find(n=>n.fallen==null), sp=S.species[a.sp];
const land=G.P.regions.filter(r=>r.land && G.townAtRegion[r.id]==null);
const b=foundNation(sp,land[0].id,{gov:'kingdom',pop:60000,silent:true});
const t=foundTown(b,land[1].id,50000,sp.id,'분레이');
const h=S.heroes[a.ruler]; h.alive=true;
a.wars=[b.id]; b.wars=[a.id]; a.warStart[b.id]=b.warStart[a.id]=S.year;
warBegan(a,b,'국경 다툼 끝에');
const w=S.warlog.at(-1); w.open=S.chron.length;
log('war',2,R.n(a)+'에서 '+R.n(b)+'에 전쟁을 선포했다.');
for(let i=0;i<25;i++){
  S.units=[{type:'army',nation:a.id,enemy:b.id,target:t.id,from:a.capital,size:3,hero:i%2?h.id:null,path:[],pi:0}];
  civMonth({chance:()=>false,range:()=>1});
}
assert.equal(w.battles,25);
assert.equal(w.entries.length,25);
const battles=warBattleEntries(w);
assert.ok(battles.every(e=>e.battle.outcome==='defended'&&e.battle.attacker===a.id&&e.battle.defender===b.id&&e.c===w.open));
assert.equal(battles.filter(e=>e.battle.commander===h.id).length,12);
assert.equal(battles.filter(e=>e.battle.commander===null).length,13);
a.warScore={};b.warScore={};
endWar(a,b,'peace');
assert.equal(w.result.kind,'peace');
const key='war:'+w.id, sg=S.sagas.find(s=>s.key===key);
assert.match(sagaHTML([sg]),/전투 기록 \(25건\)/);
assert.match(sagaHTML([sg]),/평화를 맺었다/);
assert.match(sagaHTML([sg]),/공격 지휘 12회/);
assert.match(sagaHTML([sg]),/수비 지휘관은 기록에 없다/);
const rows=warRecordLines(w);
loadWorld(JSON.parse(JSON.stringify(S))); S=G.S;
assert.deepEqual(warRecordLines(S.warlog[w.id]),rows);
assert.equal(S.sagas.filter(s=>s.key===key).length,1);
const old=S.warlog[w.id];
delete old.entries;delete old.result;delete old.close;
for (const e of S.chron) if(e.battle?.war===old.id) {
  delete e.battle; e.text=e.text.split(' 공격군을 이끈')[0]; e.refs=e.refs.filter(k=>!k.startsWith('h:'));
}
S.sagas.pop();
rebuildIndex();
const chron=S.chron.length, seedState=G.rng.s;
fillMissingWarBooks(); fillMissingWarBooks();
assert.equal(S.sagas.filter(s=>s.key===key).length,1);
assert.equal(S.chron.length,chron);
assert.equal(G.rng.s,seedState);
assert.equal(warBattleEntries(old).length,25);
assert.ok(warRecordLines(old).every(s=>s.includes('양쪽 지휘관은 기록에 없다')));
console.log('war record: game battle path, commanders, recap, peace, reload and legacy coverage verified');