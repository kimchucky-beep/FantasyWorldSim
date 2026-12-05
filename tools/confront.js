// §40: 괴수와 맞서는 도전 — 장애·수단·위험·대가, 물러남, 이어받음, 저장·재개
import assert from 'node:assert/strict';
import { G } from '../src/state.js';
import { newWorld, step, loadWorld } from '../src/sim.js';
import { makeHero } from '../src/heroes.js';
import { challengesMonth, confrontEnd } from '../src/challenges.js';
import { goalAim } from '../src/goals.js';
import { log, R } from '../src/chron.js';

newWorld('confront');
while (G.S.era !== 'mortal') step();
for (let i = 0; i < 12 * 60; i++) step();
let S = G.S, n = S.nations.find(x => x.fallen == null && x.capital != null);
const beast = () => S.beasts.find(b => b.alive && !b.dormant);
assert.ok(beast(), '시험할 괴수가 없다');

function hero(str, mag, power, extra = {}) {
  for (const x of S.heroes) if (!x.ctrl) x.ctrl = 'sandbox';   // 같은 달에 다른 영웅이 먼저 결단하면 시험 영웅이 밀리므로 비켜 둔다
  const h = makeHero(n); h.born = S.year - h.adult - 5; h.unit = null; h.ctrl = null; h.party = []; h.companionOf = null;
  h.stats.str = str; h.stats.mag = mag; h.stats.amb = 7; h.fame = 5;
  const b = beast(); b.power = power;
  log('hero', 1, R.h(h) + '는 반드시 되찾아 오겠다고 맹세했다.', null, null);
  h.goal = { kind: 'love', t: 'b', id: b.id, who: '가족', rel: '연인', since: S.year, until: S.year + 30, state: 'open', entry: S.chron.length - 1 };
  S.chron[h.goal.entry].oath = { hero: h.id, root: h.goal.entry };
  return { h, b };
}
const month = () => { S.month = (S.month + 1) % 12; challengesMonth(); };
const hold = (fn) => { const w = G.rng.wpick; try { return fn(); } finally { delete G.rng.wpick; if (w !== Object.getPrototypeOf(G.rng).wpick) G.rng.wpick = w; } };

// 1) 힘이 충분하면 정면, 장애·위험이 결정에 남는다
{
  const { h, b } = hero(15, 8, 5);
  month(); const d = h.goal.decision;
  assert.equal(d.option, 'frontal'); assert.equal(d.id, b.id); assert.equal(d.t, 'b'); assert.ok(d.risk.includes('목숨')); assert.equal(d.underdog, false);
  month(); assert.equal(d.phase, 'execute'); assert.equal(h.goal.confront.id, b.id);
  assert.equal(goalAim(h, G.rng).q, 'hunt');
}
// 2) 힘이 모자라도 가진 수단이 있으면 수단, 수단을 빼면 선택이 달라진다
{
  const sid = S.spells.length; S.spells.push({ id: sid, name: '시험 전투술', effect: 'war' });
  const a = hero(8, 2, 0); a.h.spells = [sid];
  const pow = a.h.stats.str * 1.3 + a.h.stats.mag * 0.8; a.b.power = pow + 2 + 2;   // 수단을 더해도 -2: 수단 선택
  month(); assert.equal(a.h.goal.decision.option, 'means'); assert.deepEqual(a.h.goal.decision.means, ['싸움의 주문']);
  const c = hero(8, 2, 0); c.b.power = pow + 4;   // 같은 힘, 수단 없음
  hold(() => { G.rng.wpick = () => 'prepare'; month(); });
  assert.notEqual(c.h.goal.decision.option, 'means'); assert.equal(c.h.goal.decision.option, 'prepare');
}
// 3) 물러남은 맹세를 접고, 이어받을 이가 있으면 잇는다 (저장·재개해도 같다)
{
  const { h } = hero(6, 2, 99); const heir = makeHero(n); heir.born = S.year - heir.adult - 5; heir.fame = 9; heir.goal = null; heir.unit = null; heir.ctrl = null;
  hold(() => { G.rng.wpick = () => 'withdraw'; month(); });
  assert.equal(h.goal.decision.option, 'withdraw');
  G.S.rngState = G.rng.s; const save = JSON.stringify(S);
  const run = () => { const hh = G.S.heroes[h.id]; challengesMonth(); return JSON.stringify([hh.goal.state, G.S.chron.slice(-3).map(e => e.text), G.S.heroes[heir.id].goal?.inherited, G.rng.s]); };
  S.month = (S.month + 1) % 12; const a = run(); assert.equal(h.goal.state, 'abandoned');
  loadWorld(JSON.parse(save)); S = G.S; n = S.nations[n.id]; G.S.month = (S.month) % 12; assert.equal(run(), a);
}
// 4) 대가: 이겨도 아슬아슬하면 상처, 졌다 살아나면 괴수에게도 흔적, 약자의 도전은 이름으로 돌아온다
{
  S.challengeStarts = { year: S.year, count: 0 }; for (const x of S.heroes) x.goal = null;
  const { h, b } = hero(15, 8, 5); month(); month();
  const str = h.stats.str, pw = b.power; h.goal.decision.underdog = true;
  confrontEnd(h, 'b', b.id, 'fled', -6);
  assert.equal(h.stats.str, str - 1); assert.ok(b.power < pw); assert.equal(h.goal.decision.phase, 'failed'); assert.equal(h.scars, 1);
  assert.ok(h.epithet);
  const last = S.chron.at(-1); assert.equal(last.challenge, 'failed'); assert.ok(last.oath); assert.ok(Number.isInteger(last.c));
}
// 5) 왕좌 맹세: 나라가 흔들릴 때만 기회가 열리고, 물러남은 맹세를 접으며 같은 길로 이어받을 수 있다
{
  S.challengeStarts = { year: S.year, count: 0 }; for (const x of S.heroes) { x.goal = null; delete x.pendingChallenge; }
  const nn = S.nations.find(x => x.fallen == null && S.heroes[x.ruler]?.alive);
  const h = makeHero(nn); h.born = S.year - h.adult - 5; h.unit = null; h.ctrl = null; h.role = 'general'; h.stats.amb = 9;
  log('hero', 1, R.h(h) + '은 언젠가 스스로 왕좌에 앉겠다는 뜻을 품었다.', null, null);
  h.goal = { kind: 'throne', n: nn.id, since: S.year, state: 'open', entry: S.chron.length - 1 }; S.chron[h.goal.entry].oath = { hero: h.id, root: h.goal.entry };
  nn.stability = 0.8; month(); assert.equal(h.goal.decision, undefined);   // 안정된 나라에서는 기회가 없다
  nn.stability = 0.2; hold(() => { G.rng.wpick = () => 'withdraw'; month(); });
  const d = h.goal.decision; assert.equal(d.kind, 'confront'); assert.equal(d.t, 'r'); assert.ok(d.risk.includes('쌓은 이름'));
  assert.ok(['frontal', 'means', 'withdraw'].includes(d.option));
}
// 준비 한도(2번)에 닿은 영웅은 '준비'를 뽑았다 지우지 않고 처음부터 선택지에서 뺀다
{
  S.challengeStarts = { year: S.year, count: 0 }; for (const x of S.heroes) { x.goal = null; delete x.pendingChallenge; }
  const { h } = hero(5, 0, 40); h.prepCount = 2;
  const picked = []; const w = G.rng.wpick; G.rng.wpick = (list, f) => { if (list.includes('prepare')) picked.push(list.filter(o => f(o) > 0)); return w.call(G.rng, list, f); };
  try { for (let i = 0; i < 3; i++) month(); } finally { G.rng.wpick = w; if (w === Object.getPrototypeOf(G.rng).wpick) delete G.rng.wpick; }
  assert.ok(picked.length > 0, '결단을 뽑지 않았다'); assert.ok(picked.every(l => !l.includes('prepare')), '한도에 닿았는데 준비가 선택지에 남았다');
  assert.equal(h.prepCount, 2);
}
console.log('confrontation: frontal, means, prepare, withdraw+heir, costs, throne, prepare-cap passed');
