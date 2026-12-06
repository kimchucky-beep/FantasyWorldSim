import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step, loadWorld } from '../src/sim.js';
import { makeHero, heroLearn, heroDies, heroesMonth } from '../src/heroes.js';
import { treatPatient } from '../src/goals.js';
import { addItem, moveItem } from '../src/treasure.js';
import { sagaHTML } from '../src/sagas.js';
import { log, R } from '../src/chron.js';

newWorld('healing-return');
while (!G.S.nations.some(n => n.capital != null)) step();
const n = G.S.nations.find(n => n.capital != null), town = G.S.towns[n.capital], h = makeHero(n, {age:25});
h.fame = 0; h.legend = false; h.spells = [];
h.x = town.x + 2; h.y = town.y;
const root = G.S.chron.length;
log('hero', 1, R.h(h) + ' 병든 친구를 치료하겠다고 맹세했다.').oath = {hero:h.id,root};
h.goal = {kind:'heal',state:'open',rel:'친구',who:'환자',since:G.S.year,entry:root,patientTown:town.id,until:G.S.year+4};
const spell = G.S.spells.length;
G.S.spells.push({id:spell,name:'시험 치유술',effect:'heal',power:1,creator:{t:'o',id:0}});
function snap() { G.S.rngState = G.rng.s; return JSON.stringify(G.S); }
const initial = snap();
for (const stage of ['no-remedy','spell','treasure-lost','return','legacy-return','treated']) {
  loadWorld(JSON.parse(initial));
  const x = G.S.heroes[h.id], g = x.goal, t = G.S.towns[town.id];
  const sagaKey = 'h:' + h.id;
  if (['spell','return','legacy-return','treated'].includes(stage)) assert.ok(heroLearn(x,spell));
  if (stage === 'treasure-lost') {
    const it = addItem({name:'시험 치유의 잔',kind:'잔',boon:'healing',power:2,maker:{t:'o',id:0},holder:{t:'h',id:x.id}});
    assert.equal(g.remedyFound.ref,'q:'+it.id);
    moveItem(it,{t:'lost',region:t.region});
    G.S.year++;
  }
  if (stage === 'return' || stage === 'legacy-return') {
    heroesMonth(G.rng);
    assert.notEqual(x.unit,null);
    assert.ok(G.S.chron[g.returnEntry].oath.returnedRoad);
    if (stage === 'legacy-return') delete G.S.chron[g.returnEntry].oath.returnedRoad;
  }
  if (stage === 'treated') {
    x.x=t.x;x.y=t.y;x.unit=null;
    assert.equal(treatPatient(x),true);
  }
  if (stage !== 'no-remedy') for (let i=0;i<65;i++) log('hero',2,R.h(x)+' 겪은 일 '+i+'.');
  const beforeDeath=snap();
  function finish() {
    const y=G.S.heroes[h.id];
    heroDies(y,'늙어 숨을 거두었다');
    const rec=y.goal, book=(G.S.sagas || []).find(s=>s.refs[0]===sagaKey);
    if(stage==='no-remedy') {assert.equal(book,undefined);assert.equal(rec.deathEntry,undefined);}
    else if(stage==='treated') {assert.equal(rec.state,'done');assert.equal(rec.deathEntry,undefined);assert.ok(book.paras.join(' ').includes('치료했다'));}
    else {
      const departed=stage.includes('return');
      const end=G.S.chron[rec.deathEntry];
      assert.equal(end.oath.healingDeath,departed?'return':'remedy');
      assert.ok(end.oath.end);
      assert.ok([].concat(end.c).includes(rec.remedyEntry));
      if(departed) assert.ok([].concat(end.c).includes(rec.returnEntry));
      assert.ok(book,stage + ': even the unknown hero gets a book');
      const lines=book.paras.join(' ');
      assert.ok(lines.includes(stage==='treasure-lost'?'시험 치유의 잔':'시험 치유술'));
      assert.equal(/치료하러.*길을 나섰다/.test(lines),departed);
      assert.ok(lines.includes(departed?'돌아갈 길에 올랐으나':'귀환길에 오르지 못해'));
      assert.match(lines,/치료하기 전에 숨을 거두었다/);
      assert.doesNotMatch(lines,/환자가 치료를 받기 전에 숨을 거두었다|치료(했|하였)다/);
    }
    const after=snap(), html=sagaHTML(G.S.sagas || []);
    loadWorld(JSON.parse(after));heroDies(G.S.heroes[h.id],'늙어 숨을 거두었다');
    assert.equal(snap(),after,'A reload must not duplicate the ending or the book');
    return html;
  }
  const book=finish();loadWorld(JSON.parse(beforeDeath));assert.equal(finish(),book);
}
console.log('healer last steps: real death, no remedy, learned spell, lost relic, actual return, legacy return, treatment, crowded storybook and reload verified');
