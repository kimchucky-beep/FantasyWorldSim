// 이야기책 본문: 보물을 얻은 일은 전투 장면이 되지 않고, 기록이 많아도 맹세의 성취와 결말은 본문에 남는다
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { makeHero, heroDies } from '../src/heroes.js';
import { log, R, plain } from '../src/chron.js';

newWorld('sagabody');
while (G.S.era !== 'mortal') step();
for (let i = 0; i < 12 * 40; i++) step();
const S = G.S, n = S.nations.find(x => x.fallen == null && x.capital != null);
const h = makeHero(n); h.born = S.year - h.adult - 40; h.fame = 5; h.challengeCount = 1; h.stats.str = 12;
const tag = (e, end) => { e.oath = { hero: h.id, root: root.oath.root, ...(end ? { end: true } : {}) }; return e; };

// 1) 치유의 돌을 받은 일: 전투 장면(피 묻은 칼)이 붙지 않는다
const stone = log('magic', 2, `${R.h(h)}에게 치유의 돌이 주어졌다. 그는 그것을 손에 넣었다.`);
stone.refs.push('q:0'); (G.idx['q:0'] ||= []).push(S.chron.indexOf(stone));
// 2) 맹세: 다른 사건 50건 사이에 치유술 배움과 귀환 전 죽음
const root = log('hero', 1, `${R.h(h)}는 병든 어머니를 살리겠다고 맹세했다.`); root.oath = { hero: h.id, root: S.chron.indexOf(root) };
for (let i = 0; i < 50; i++) log('hero', 2, `${R.h(h)}는 ${i}번째 마을에서 이름 모를 일을 겪었다.`);
const learn = tag(log('magic', 2, `${R.h(h)}는 치유술을 깨우쳤다.`));
for (let i = 0; i < 20; i++) log('hero', 2, `${R.h(h)}는 ${i}번째 고개를 넘었다.`);
const lastWord = tag(log('hero', 1, `${R.h(h)}는 어머니에게 닿기 전에 눈을 감았다.`), true);
heroDies(h, '길에서 쓰러졌다');
const saga = S.sagas.at(-1); assert.ok(saga, '서사가 쓰이지 않았다');
const text = plain(saga.paras.join('\n'));
assert.ok(text.includes('치유술을 깨우쳤다'), '치료 수단이 본문에서 빠졌다');
assert.ok(text.includes('닿기 전에 눈을 감았다'), '귀환 전 죽음이 본문에서 빠졌다');
assert.ok(text.includes('병든 어머니를 살리겠다고'), '맹세가 본문에서 빠졌다');
assert.ok(!/치유의 돌[^.]*피 묻은 칼/.test(text) && !text.includes('피 묻은 칼을 내리며'), '보물을 얻은 일에 전투 장면이 붙었다');
console.log('saga body keeps the oath, and treasure is not a battle');
