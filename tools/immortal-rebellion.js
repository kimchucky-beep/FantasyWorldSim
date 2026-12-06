import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { fallenSchismYear, fall, servantsYear } from '../src/servants.js';
import { log, R } from '../src/chron.js';

const rng = (...values) => ({
  chance: () => values.length ? values.shift() : true,
  int: min => min,
  range: (a, b) => (a + b) / 2,
  pick: x => x[0],
});
const setup = (targetState = 'withdrawn') => {
  const lord = { id: 0, name: '옛 주군', tier: 0, domain: 'fire', state: targetState, home: 0, power: 9, rel: {}, bonds: {} };
  const im = { id: 1, name: '반역자', tier: 1, creator: 0, lord: null, domain: 'fire', state: 'fallen', fell: 80, home: 0, power: 5, rel: { 0: -99 }, bonds: {}, motive: 'ambition' };
  G.P = { regions: [{ id: 0, land: true, x: 10, y: 12, feats: [] }] };
  G.S = { year: 100, month: 0, creator: { name: '창조주', rules: ['불멸자는 물러난다'], acts: 0 }, imms: [lord, im],
    heroes: [], beasts: [], nations: [], towns: [], faiths: [], curses: [], chron: [] };
  G.idx = {}; G.kids = {}; G.hooks = {}; G.ui = null;
  return { S: G.S, lord, im };
};
const recordFall = im => {
  const year = G.S.year;
  G.S.year = im.fell;
  log('god', 3, R.i(im) + '이 타락했다.');
  G.S.year = year;
};
{
  const { S, lord, im } = setup('active'); recordFall(im);
  assert.equal(fallenSchismYear(im, rng(true,true)), true);
  assert.deepEqual(im.schism.target, {t:'i', id:0});
  assert.equal(S.chron[im.schism.entry].c, 0);
  assert.equal(lord.bonds[im.id], 'enemy');
  assert.equal(im.rel[lord.id], -100);
  assert.equal(fallenSchismYear(im, rng()), false);
  G.S = JSON.parse(JSON.stringify(S)); // scheduled confrontation persists in saves
  const copy = G.S.imms[1]; G.S.year = copy.schism.due;
  assert.equal(fallenSchismYear(copy, rng()), true);
  assert.equal(copy.schism.state, 'repelled');
  assert.equal(G.S.chron[copy.schism.result].c, copy.schism.entry);
  assert.equal(fallenSchismYear(copy, rng()), false);
}
{
  const { S, lord, im } = setup();
  S.curses.push({id:0, kind:'bless', name:'오랜 축복', caster:{t:'i',id:0}, active:true, power:2});
  fallenSchismYear(im, rng()); S.year = im.schism.due; fallenSchismYear(im, rng());
  assert.equal(im.schism.state, 'broke-blessing');
  assert.equal(S.curses[0].active, false);
  assert.deepEqual(S.curses[0].liftedBy, {t:'i', id:1});
  assert.equal(lord.state, 'withdrawn');
}
{
  const { S, im } = setup();
  im.tier = 0; im.creator = null; im.trespass = 97;
  S.nations.push({id:0, name:'새벽', gov:'kingdom', faith:0, capital:0});
  S.towns.push({region:0});
  S.faiths.push({deity:null});
  // The real yearly entry point must include fallen elder gods, not just servants.
  servantsYear(rng());
  assert.deepEqual(im.schism.target, {t:'o', id:0});
  S.year = im.schism.due; servantsYear(rng());
  assert.equal(im.trespass, 111);
  assert.equal(im.schism.state, 'cursed-followers');
  assert.equal(S.curses[0].target.id, 0);
  assert.deepEqual(S.creator, { name:'창조주',rules:['불멸자는 물러난다'],acts:0 });
  assert.equal(S.chron[im.schism.result].c, im.schism.entry);
}
{
  const { S, im, lord } = setup();
  im.state = 'withdrawn'; im.lord = lord.id;
  fall(im, rng());
  assert.equal(im.formerLord, lord.id);
  assert.equal(im.lord, null);
  assert.equal(fallenSchismYear(im, rng()), false);
  S.year += 5;
  fallenSchismYear(im, rng());
  S.beasts[im.beast].alive = false;
  S.year = im.schism.due;
  assert.equal(fallenSchismYear(im, rng()), false);
  assert.equal(im.schism.state, 'abandoned');
  assert.equal(S.chron[im.schism.result].c, im.schism.entry);
}
console.log('Immortal rebellion: former-lord schism, reciprocal hostility, divine clash, blessing suppression, Creator defiance, persistence, and classic fallen servants verified.');
