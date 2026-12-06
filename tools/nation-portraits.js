import assert from 'node:assert/strict';
import { BI } from '../src/planet.js';
import { G } from '../src/state.js';
import { emblemSVG } from '../src/emblem.js';
import { nationPortrait } from '../src/nationPortrait.js';


const n = { id: 0, name: '가온', gov: 'empire', lang: 0, sp: 0, towns: [0, 1, 2, 3], ruler: 0, capital: 0, tech: ['law', 'steam'], founded: 10, faith: 0, wars: [], spells: [], allies: [], contact: {}, stability: .5, pop: 14000, moral: { mercy: 0, honesty: 0, tolerance: 0, honor: 0 }};
const t = { id: 0, region: 0, nation: 0, origNation: 0, sp: 0, name: '가온곶', pop: 9000, walls: true, hunger: .1, loyalty: 1 };
const S = {
  owner: [0], nations: [n], towns: [t, { ...t, id: 1, pop: 4000, origNation: 8, sp: 1, hunger: 0, loyalty: .2 },
    { ...t, id: 2, pop: 1000, origNation: 7 }, { ...t, id: 3, nation: 7 }],
  heroes: [{ id: 0, name: '<황제>' }], faiths: [{ name: '별의 신앙', deity: null }], creator: { name: '창조주' }, langs: [{ name: '가온말' }],
  species: [{ id: 0, monsterRace: '테온족' }, { id: 1, monsterRace: '라온족' }],
  workshops: { 0: { nation: 0, formed: 10 }, 1: { nation: 0, formed: 10, idle: true }, 2: { nation: 7, formed: 10 } },
};
const P = { regions: [{ id: 0, biome: BI.forest, coast: true, river: 50 }], RIV: { river: 30 } };
const before = JSON.stringify(S);
const rows = nationPortrait(n, S, P);
const x = Object.fromEntries(rows.map(({ label, text }) => [label, text]));
assert.match(x['통치 체계'], /황제가 다스리는 제국.*법전.*별의 신앙/);
assert.match(x['나라를 떠받치는 힘'], /옛 정착지를 여럿 편입/);
assert.match(x['나라를 떠받치는 힘'], /증기 공방 조합이 실제로 가동/);
assert.match(x['백성들의 삶'], /테온족.*라온족.*먹을거리가 모자라.*중앙의 통치에 마음을 주지 않는/);
assert.match(x['수도의 풍경'], /가온곶.*바다.*큰 강.*온대림.*성벽.*공방.*먹을거리/);
assert.ok(rows.every(r => !/\d/.test(r.text)));
const asGov = (moral, gov = n.gov) => nationPortrait({ ...n, gov, moral }, S, P)[0].text;
assert.match(asGov({ mercy: -.6, tolerance: -.6 }), /가혹하고.*받아들이지 않는/);
assert.match(asGov({ mercy: .7, tolerance: .7 }), /너그럽게.*열려 있다/);
assert.doesNotMatch(asGov({}), /가혹|열려/);
assert.match(asGov({}, 'republic'), /집정관.*공화국/);
assert.doesNotMatch(asGov({}, 'republic'), /투표|선거/);
assert.match(nationPortrait(n, S, P, [{vol: 9}])[1].text, /교역이 활발/);
assert.deepEqual(nationPortrait(n, S, P), rows);
assert.deepEqual(nationPortrait(JSON.parse(JSON.stringify(n)), JSON.parse(before), P), rows);
assert.equal(JSON.stringify(S), before);
assert.deepEqual(nationPortrait({ ...n, fallen: 30 }, S, P).map(r => r.label), ['남은 통치 기록', '옛 수도']);
assert.equal(nationPortrait({ ...n, capital: 3 }, S, P).some(r => r.label === '수도의 풍경'), false);
assert.equal(nationPortrait({ id: 99, gov: 'tribe', towns: [], capital: null }, S, P).length, 1);

const pane = {};
globalThis.document = { getElementById: () => pane, querySelectorAll: () => [], addEventListener: () => {} };
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = (...args) => realSetInterval(...args).unref();
const { inspect, ui } = await import('../src/ui.js');
globalThis.setInterval = realSetInterval;
G.S = S; G.P = P; G.rng = { s: 123, next: () => { throw Error('presentation must never consume RNG'); } };
ui.map = {};
// Existing UI lazily creates an emblem; snapshot after that unrelated rendering step.
emblemSVG(n, 92);
const uiBefore = JSON.stringify(S);
inspect('n:0', false);
assert.match(pane.innerHTML, /나라의 모습.*통치 체계/);
assert.match(pane.innerHTML, /수도의 풍경.*가온곶/);
assert.match(pane.innerHTML, /&lt;황제&gt;/);
assert.equal(JSON.stringify(S), uiBefore);
console.log('nation portraits: government, strength, residents, capital, historical entries, pure generation, and inspect UI verified');
n.techCollapse = { from: 7, to: 5, year: 12, until: 14 };
S.year = 13;
inspect('n:0', false);
assert.match(pane.innerHTML, /기술의 단절.*증기와 룬 단계에서 성채 단계로 후퇴.*전승 기반을 다시 세우는 중/);
S.year = 15;
inspect('n:0', false);
assert.match(pane.innerHTML, /남은 기술에서 연구를 다시 시작했다/);
