// 전설의 영웅: 몇백 년에 한 번 태어나, 동료 서넛을 모아 큰일을 이룬다
// - 능력치 17~20, 수명은 종족과 상관없이 적어도 250년 (괴수·악당·전쟁에 죽거나 불멸자의 저주가 아니면 쓰러지지 않는다)
// - 동료가 되면 그 영웅의 능력치가 3~5 오른다. 동료가 죽으면 새 동료를 찾는다
import { G } from './state.js';
import { log, R, J } from './chron.js';
import { josa } from './lang.js';
import { GOV, ROLES } from './data.js';
import { alive as aliveNations, wrapDx } from './civ.js';
import { makeHero } from './heroes.js';
import { heroRelicSupport } from './treasure.js';
import { bindLegend } from './dragons.js';

export const LEGEND_LIFE = 200;
const STATS = ['str', 'wis', 'mag', 'cha', 'amb'];
const age = h => G.S.year - h.born;

export const partyOf = h => (h.party || []).map(id => G.S.heroes[id]).filter(x => x && x.alive);

// 일행이 싸움에 보태는 힘
export function partyPower(h, kind) {
  let s = 0;
  const companions = partyOf(h).filter(c => !c.away);
  // 장비의 공유는 실제 곁에 있는 동료에게만 적용한다.
  const nearby = companions.filter(c => Math.hypot(wrapDx(c.x - h.x), c.y - h.y) <= 4 * G.P.W / 512);
  const support = key => Math.max(heroRelicSupport(h, key), ...nearby.map(c => heroRelicSupport(c, key)));
  if (kind === 'supply') return support('supply');
  if (kind === 'lift') s += support('heal') * 0.025;
  if (nearby.length && (kind === 'duel' || kind === 'horde')) s += support('guard') * (kind === 'duel' ? 2 : 8);
  for (const c of companions) {
    if (kind === 'duel') s += (c.stats.str * 1.3 + c.stats.mag * 0.8) * 0.5;
    else if (kind === 'horde') s += (c.stats.str * 9 + c.stats.mag * 5) * 0.6;
    else if (kind === 'lift') s += (c.role === 'priest' || c.role === 'mage' || c.role === 'sage' ? 0.08 : 0.03);
    else if (kind === 'quest') s += 0.1;
  }
  return s;
}

// 리더가 쓰러질 자리에 동료가 대신 쓰러진다
export function fallInstead(h, cause, rng, die) {
  const ps = partyOf(h);
  if (ps.length && rng.chance(0.7)) {
    const c = rng.pick(ps);
    c.diedTo = h.diedTo ?? null;   // 대신 쓰러진 이의 보물도 그 몬스터가 갖는다
    die(c, `${J(R.h(h), '을')} 감싸고 ${cause}`);
    log('hero', 2, `${J(R.h(h), '은')} 벗의 죽음을 딛고 살아남았다.`, { x: h.x, y: h.y });
    return true;
  }
  return false;
}

// 전설의 영웅은 이런 죽음으로는 쓰러지지 않는다
export const legendSpared = (h, cause) => h.legend && (/소식이 끊겼다|시련을 넘지 못|돌아오지 못했다|삼켜졌다/.test(cause) || (/늙어/.test(cause) && age(h) < LEGEND_LIFE) || (/전투에서 쓰러졌다|숨결에 쓰러졌다/.test(cause) && age(h) < 100)) && G.rng.chance(0.6);   // 젊은 전설은 싸움터에서도 쉽게 쓰러지지 않는다

// 죽음·떠남 뒤 정리
export function onLegendGone(h) {
  const S = G.S;
  if (h.companionOf != null) {
    const L = S.heroes[h.companionOf];
    if (L && L.party) { L.party = L.party.filter(id => id !== h.id); if (!h.alive && L.alive) L.lost = true; }
    h.companionOf = null;
  }
  if (h.legend && h.party && h.party.length) {
    const ps = partyOf(h);
    for (const c of ps) { c.companionOf = null; c.exParty = h.id; }
    if (ps.length) log('hero', 2, `${R.h(h)}의 일행 ${ps.slice(0, -1).map(c => R.h(c) + ', ').join('')}${J(R.h(ps[ps.length - 1]), '은')} 각자의 길로 흩어졌다.`, { x: h.x, y: h.y });
    h.party = [];
  }
}

// 해마다
export function legendsYear(rng) {
  const S = G.S;
  if (S.nextLegend == null) S.nextLegend = S.year + rng.int(100, 300);
  if (S.year >= S.nextLegend) {
    if (S.heroes.some(h => h.alive && h.legend)) S.nextLegend = S.year + 20;
    else if (!birth(rng)) S.nextLegend = S.year + 20;
    else S.nextLegend = S.year + rng.int(200, 500);
  }
  for (const h of S.heroes) {
    // 리더가 세상을 떠나 숨었으면 일행은 풀려난다
    if (h.companionOf != null && !S.heroes[h.companionOf]?.alive) { h.exParty = h.companionOf; h.companionOf = null; }
    if (!h.alive || !h.legend) continue;
    // 태어날 때 드래곤이 하나도 없었으면, 올 때까지 기다렸다 인연을 맺는다
    if (!h.dragonBond && rng.chance(0.3)) bindLegend(h, rng);
    // 동료 정리: 왕좌에 오른 이는 일행을 떠난다
    for (const c of partyOf(h)) if (c.role === 'ruler') {
      h.party = h.party.filter(id => id !== c.id); c.companionOf = null;
      log('hero', 2, `${J(R.h(c), '은')} 나라의 부름을 받고 ${R.h(h)}의 일행을 떠났다.`, { x: c.x, y: c.y });
    }
    h.party = (h.party || []).filter(id => S.heroes[id]?.alive);
    for (const c of partyOf(h)) shareLife(h, c);
    if (age(h) >= h.adult && h.role !== 'ruler' && h.party.length < (h.partyMax || 3) && rng.chance(0.4)) recruit(h, rng);
  }
}

function birth(rng) {
  const S = G.S;
  const ns = aliveNations().filter(n => GOV[n.gov].rank >= 1 && n.towns.length);
  if (!ns.length) return false;
  const n = rng.wpick(ns, x => Math.sqrt(x.pop + 1));
  const role = rng.wpick(['adventurer', 'general', 'hunter', 'mage'], r => ({ adventurer: 3, general: 1.5, hunter: 1.5, mage: 1 })[r]);
  const h = makeHero(n, { role, age: 0 });
  for (const k of STATS) h.stats[k] = rng.int(17, 20);
  const sp = S.species[h.sp];
  if (h.lifespan !== Infinity) h.lifespan = Math.max(Math.round(h.lifespan * rng.range(1.5, 2.0)), rng.int(250, 400));   // 전설은 종족이 짧아도 적어도 250~400년을 산다 (예전에는 종족 수명의 1.3~1.6배라 50~160살에 늙어 죽곤 했다)
  h.legend = { born: S.year }; h.party = []; h.partyMax = rng.int(3, 4); h.fame = 6;
  const EP = ['하늘이 내린 자', '새벽의 아이', '세 달의 아이', '두 해의 검', '별을 지고 난 자', '어둠을 가르는 자', '마지막 등불', '바람의 맏이'];
  const used = new Set(S.heroes.filter(x => x.legend && x !== h).map(x => x.epithet));
  h.epithet = rng.pick(EP.filter(e => !used.has(e)).length ? EP.filter(e => !used.has(e)) : EP);
  bindLegend(h, rng);
  log('myth', 3, `두 해가 한낮에 겹치고 세 달이 한꺼번에 떠오른 그해, ${R.n(n)}에서 ${J(R.h(h), '이')} 태어났다. 아이는 울지 않고 하늘을 보았다. 훗날 사람들은 그를 「${h.epithet}」${josa(h.epithet, '을') === '을' ? '이라' : '라'} 부르게 된다.`, { x: h.x, y: h.y });
  return h;
}

const ROLE_SLOT = { general: 'war', hunter: 'war', adventurer: 'war', mage: 'magic', sage: 'wise', seer: 'wise', priest: 'holy', ruler: 'war' };

function recruit(h, rng) {
  const S = G.S;
  const have = new Set([ROLE_SLOT[h.role], ...partyOf(h).map(c => ROLE_SLOT[c.role])]);
  const W = G.P.W;
  const pool = S.heroes.filter(x => x.alive && x !== h && !x.legend && x.companionOf == null && x.role !== 'ruler' && x.darkLord == null && !x.ctrl && age(x) >= x.adult && x.nation != null)
    .map(x => {
      const d = Math.hypot(wrapDx(x.x - h.x), x.y - h.y);
      const lean = Object.keys(h.moral).reduce((s, k) => s + h.moral[k] * x.moral[k], 0);
      return { x, score: d / (W * 0.08) + (have.has(ROLE_SLOT[x.role]) ? 2 : 0) - x.fame * 0.05 - lean * 0.5, d, lean };
    })
    .filter(o => o.d < W * 0.3 && o.lean > -0.8)
    .sort((a, b) => a.score - b.score);
  let c = pool.length ? pool[0].x : null, fresh = false;
  if (!c) {
    if (!rng.chance(0.5)) return;
    const n = S.nations[h.nation];
    if (!n || n.fallen != null) return;
    const want = ['mage', 'priest', 'hunter', 'sage', 'general'].find(r => !have.has(ROLE_SLOT[r])) || 'adventurer';
    c = makeHero(n, { role: want }); fresh = true;
  }
  if (c.unit) { const u = S.units.find(z => z.id === c.unit); if (u) u.done = true; c.unit = null; c.quest = null; }
  const up = rng.int(3, 5);
  for (const k of STATS) c.stats[k] += up;
  c.companionOf = h.id; c.joined = S.year; c.x = h.x; c.y = h.y; c.fame += 2;
  shareLife(h, c);
  h.party.push(c.id);
  const lost = h.lost ? '잃은 벗의 자리를 채우려 ' : '';
  log('hero', 2, fresh
    ? `${lost}${R.n(S.nations[c.nation])}의 이름 없던 ${ROLES[c.role]} ${J(R.h(c), '이')} ${R.h(h)}의 일행에 들었다. 함께 걷는 동안 그의 힘은 눈에 띄게 자랐고, 나이 듦은 더디어졌다.`
    : `${lost}${R.n(S.nations[c.nation])}의 ${ROLES[c.role]} ${J(R.h(c), '이')} ${J(R.h(h), '을')} 만나 그 일행이 되었다. 전설과 함께 걷는 동안 그의 힘은 눈에 띄게 자랐고, 나이 듦은 더디어졌다.`, { x: h.x, y: h.y });
  h.lost = false;
}

// 전설의 곁에 선 동료는 그와 함께 늙는다: 적어도 전설이 사는 만큼은 산다
function shareLife(h, c) {
  if (c.lifespan === Infinity) return;
  const end = h.lifespan === Infinity ? G.S.year + LEGEND_LIFE : h.born + h.lifespan;
  const need = end - c.born + 5;
  if (need > c.lifespan) c.lifespan = need;
}

// 전설의 영웅이 노릴 큰 과업
export function legendAim(h, rng) {
  const S = G.S, n = S.nations[h.nation];
  const beasts = S.beasts.filter(b => b.alive && !b.dormant).sort((a, b) => b.power - a.power);
  const hordes = (S.hordes || []).filter(w => w.gone == null).sort((a, b) => b.size - a.size);
  const curses = S.curses.filter(c => c.active && c.kind === 'curse' && (c.target.t === 'nation' || c.target.t === 'region' || c.target.t === 'dynasty'))
    .sort((a, b) => (b.target.t === 'nation' && b.target.id === n?.id ? 1 : 0) - (a.target.t === 'nation' && a.target.id === n?.id ? 1 : 0));
  const k = rng.wpick(['hunt', 'horde', 'liftcurse', 'treasure'], x => ({ hunt: beasts.length ? 4 : 0, horde: hordes.length ? 3 : 0, liftcurse: curses.length ? 2 : 0, treasure: 1 })[x]);
  if (k === 'hunt') return { kind: 'hunt', target: beasts[Math.min(beasts.length - 1, rng.int(0, 1))].id };
  if (k === 'horde') return { kind: 'horde', target: hordes[Math.min(hordes.length - 1, rng.int(0, 1))].id };
  if (k === 'liftcurse') return { kind: 'liftcurse', target: curses[0].id };
  if (k === 'treasure') return { kind: 'treasure', target: null };
  return null;
}
