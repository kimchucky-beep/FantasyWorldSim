// 이야기책 본문: 보물을 얻은 일은 전투 장면이 되지 않고, 기록이 많아도 맹세의 성취와 결말은 본문에 남는다
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { makeHero, heroDies, heroLearn } from '../src/heroes.js';
import { chainOath } from '../src/goals.js';
import { onHeroEnd } from '../src/sagas.js';
import { log, R, plain } from '../src/chron.js';

newWorld('sagabody');
while (G.S.era !== 'mortal') step();
for (let i = 0; i < 12 * 40; i++) step();
const S = G.S, n = S.nations.find(x => x.fallen == null && x.capital != null);
const h = makeHero(n); h.born = S.year - h.adult - 40; h.fame = 5; h.challengeCount = 1; h.stats.str = 12;

// 1) 치유의 돌을 받은 일: 전투 장면(피 묻은 칼)이 붙지 않는다
const stone = log('magic', 2, `${R.h(h)}에게 치유의 돌이 주어졌다. 그는 그것을 손에 넣었다.`);
stone.refs.push('q:0'); (G.idx['q:0'] ||= []).push(S.chron.indexOf(stone));
// 2) 치유 맹세: 다른 사건 50건 사이에 치유술을 배우고(중요도 1), 환자에게 닿기 전에 죽는다
const spell = S.spells.length; S.spells.push({ id: spell, name: '시험 치유술', native: 'x', effect: 'heal', power: 2, creator: { t: 'o' }, year: S.year, knownBy: [], firstLearned: null });
h.spells = [];
const root = log('hero', 1, `${R.h(h)}는 병든 어머니를 살리겠다고 맹세했다.`); root.oath = { hero: h.id, root: S.chron.indexOf(root) };
h.goal = { kind: 'heal', rel: '어머니', who: '아다', state: 'open', since: S.year, until: S.year + 40, patientTown: n.capital, entry: S.chron.indexOf(root), known0: [], cure0: [], visited0: [] };
for (let i = 0; i < 50; i++) log('hero', 2, `${R.h(h)}는 ${i}번째 마을에서 이름 모를 일을 겪었다.`);
const before = S.chron.length;
assert.ok(heroLearn(h, spell), '치유술을 배우지 못했다');
const learn = log('magic', 1, `${R.h(h)}는 ${R.m(S.spells[spell])}을 깨우쳤다.`);   // 실제 습득 기록은 중요도 1이다
chainOath(h, before);
assert.equal(h.goal.remedyEntry, S.chron.indexOf(learn), '치료 수단 확보 기록이 맹세에 남지 않았다');
for (let i = 0; i < 20; i++) log('hero', 2, `${R.h(h)}는 ${i}번째 고개를 넘었다.`);
const lastWord = log('hero', 1, `${R.h(h)}는 어머니에게 닿기 전에 눈을 감았다.`); lastWord.oath = { hero: h.id, root: root.oath.root, end: true };
heroDies(h, '길에서 쓰러졌다');
const saga = S.sagas.at(-1); assert.ok(saga, '서사가 쓰이지 않았다');
const text = plain(saga.paras.join('\n'));
assert.ok(text.includes('치유술을 깨우쳤다'), '치료 수단이 본문에서 빠졌다');
assert.ok(text.includes('닿기 전에 눈을 감았다'), '귀환 전 죽음이 본문에서 빠졌다');
assert.ok(text.includes('병든 어머니를 살리겠다고'), '맹세가 본문에서 빠졌다');
assert.ok(!/치유의 돌[^.]*피 묻은 칼/.test(text) && !text.includes('피 묻은 칼을 내리며'), '보물을 얻은 일에 전투 장면이 붙었다');
console.log('saga body keeps the oath, and treasure is not a battle');

// 3) 책을 쓰는 일은 세계의 난수를 건드리지 않는다
{
  const g = makeHero(n); g.born = S.year - g.adult - 40; g.fame = 20; g.challengeCount = 2;
  for (let i = 0; i < 5; i++) log('hero', 2, R.h(g) + '는 ' + i + '번째 싸움에서 이겼다. 그리고 쓰러뜨렸다.');
  const before = G.rng.s, k = S.sagas.length;
  onHeroEnd(g);
  assert.ok(S.sagas.length > k, '서사가 쓰이지 않았다');
  assert.equal(G.rng.s, before, '책을 쓰자 세계의 난수가 움직였다');
  console.log('saga writing leaves the world rng untouched');
}
