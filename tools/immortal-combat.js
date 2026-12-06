import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { bondsYear } from '../src/bonds.js';
import { divineCombat, divineHeroPower, divineCounterWoundChance, divineSealChance, divineBeastPower } from '../src/immortalCombat.js';

const deity = { tier:0, state:'fallen', power:8 };
const servant = { tier:1, state:'fallen', power:3 };
const common = { stats:{str:8,mag:7},fame:20 };
const champion = { stats:{str:10,mag:10},fame:400,legend:true,demigod:0 };
assert.ok(divineCombat(deity) > divineCombat(servant));
assert.ok(divineHeroPower(common,0) < divineCombat(servant));
assert.ok(divineHeroPower(champion,28) > divineCombat(servant));
assert.ok(divineHeroPower({...common, fame:4000}) < divineCombat(deity));
assert.equal(divineCounterWoundChance(25,65),0);
assert.ok(divineCounterWoundChance(63,65) <= 0.09);
assert.ok(divineSealChance(deity,.4,0,false) < divineSealChance(servant,.65,2,true));
assert.equal(divineBeastPower({power:13}, null),13);
assert.ok(divineBeastPower({power:20},servant) > 20);

function fixture(im,h,means=0) {
  im={id:0,name:'에델',moral:0,temper:'stern',wounds:[],...im};
  h={id:0,alive:true,sp:0,x:3,y:5,spells:[],...h};
  G.S={year:5000,month:0,nations:[],heroes:[h],imms:[im],chron:[],species:[{}],curses:[],beasts:[],spells:[]};
  G.idx={}; G.kids={};
  G.hooks={heroItemDuel:()=>means,heroDies:()=>{throw Error('unexpected death roll')}};
  const rng={chance:p=>p===0.03, range:(a,b)=>(a+b)/2,pick:a=>a[0]};
  bondsYear(rng);
  return { im,h,chron:G.S.chron };
}
const loss=fixture(deity,common);
assert.equal(loss.im.wounds.length,0);
assert.equal(loss.h.scars,1);
assert.match(loss.chron.at(-1).text,/패해 상처를 안고 물러났다/);
assert.equal(loss.chron.at(-1).c,0);
const win=fixture(servant,champion,28);
assert.equal(win.im.state,'withdrawn');
assert.equal(win.im.wounds.length,1);
assert.equal(win.im.wounds[0].by,0);
assert.equal(win.chron[win.im.wounds[0].entry].c,0);
assert.equal(win.h.honor,3);
console.log('immortal combat: mortal defeat is the norm, prepared triumph still possible, one wound with cause');
