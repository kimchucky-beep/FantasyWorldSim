import { G } from './state.js';
import { J, R, log, locR } from './chron.js';
import { makeHero, heroAge } from './heroes.js';
import { wrapDx, foundNation, computeTerritory, declareWar, setRuler } from './civ.js';

const MIN_EMPIRE = 15, MIN_CAMP = 3, CHARTER_YEARS = 35;
const distance = (a, b) => Math.hypot(wrapDx(a.x - b.x), a.y - b.y);
const home = (n, id) => {
  const t = G.S.towns[id];
  return t && t.nation === n.id && t.ruined == null ? t : null;
};
const campPop = towns => towns.reduce((sum, t) => sum + t.pop, 0);
const contestable = (n, h) => h?.alive && h.nation === n.id && !h.away && !h.exiled && heroAge(h) >= h.adult;
const ownTowns = (n, ids = n.towns) => ids.map(id => home(n, id)).filter(Boolean);

// 왕실 일족은 미리 태어나 자라며, 황제가 죽는 날에 새 경쟁자를 만들어 내지 않는다.
function raiseDynast(n) {
  const S = G.S, ruler = S.heroes[n.ruler], cap = home(n, n.capital);
  if (!cap || n.ctrl || n.gov !== 'empire' || n.towns.length < MIN_EMPIRE || !n.dynasty ||
      !ruler?.alive || S.year - (ruler.reignStart ?? S.year) < 8 || n.nextDynast > S.year) return;
  const seats = ownTowns(n).filter(t => t !== cap && t.pop >= 100 && distance(t, cap) >= 42 * G.P.W / 512)
    .sort((a, b) => b.pop * (1.2 - b.loyalty * 0.45) - a.pop * (1.2 - a.loyalty * 0.45) || a.id - b.id);
  if (!seats.length) return;
  const peers = S.heroes.filter(h => h.nation === n.id && h.alive && !h.away && !h.exiled && h.family === n.dynasty && h.id !== n.ruler);
  const court = peers.some(h => h.home === cap.id);
  const provincial = peers.some(h => home(n, h.home) && h.home !== cap.id);
  if (court && provincial) return;
  const seat = court ? seats[0] : cap;
  const h = makeHero(n, { role: 'adventurer', family: n.dynasty, age: 0 });
  h.home = seat.id; h.x = seat.x; h.y = seat.y;
  h.dynasticSeat = seat.id;
  n.nextDynast = S.year + 8;
  log('hero', 1, J(R.h(h), '이') + ' ' + R.n(n) + '의 왕실 일족으로 ' + R.t(seat) + '에서 태어났다.', locR(seat.region));
}

function getSupport(n, cap, seat) {
  const scale = G.P.W / 512, court = [], claimant = [];
  for (const t of ownTowns(n)) {
    const dCourt = distance(t, cap), dClaim = distance(t, seat);
    if (t === cap || t.loyalty >= 0.86 || dCourt + 11 * scale < dClaim) court.push(t);
    else if (t.pop >= 60 && (t === seat || (dClaim <= 85 * scale &&
      dClaim + 12 * scale < dCourt && (t.loyalty < 0.79 || t.origNation === seat.origNation)))) claimant.push(t);
  }
  return { court, claimant };
}

function record(n, stage, line, at, cause, details) {
  const index = G.S.chron.length;
  const e = log(stage === 'split-war' ? 'war' : 'civ', 3, line, at, cause);
  e.imperialSuccession = { stage, nation: n.id, ...details };
  return index;
}

export function startImperialSuccession(n, old, heir, cause) {
  const S = G.S;
  if (S.imperialSuccessionEnabled === false || S.era !== 'mortal' || n.ctrl || n.gov !== 'empire' ||
      n.towns.length < MIN_EMPIRE || n.successionCrisis || !old?.family || heir.family !== old.family ||
      n.successionRespite > S.year) return false;
  const cap = home(n, n.capital);
  if (!cap || !contestable(n, heir) || heir.home !== cap.id) return false;
  const eligible = h => contestable(n, h) && !h.ctrl && h.id !== heir.id && h.id !== old.id &&
    h.role !== 'ruler' && h.unit == null && h.leading == null && h.companionOf == null && h.family === old.family && (h.stats.amb >= 6 || (h.goal?.kind === 'throne' && h.goal.state === 'open'));
  const total = campPop(ownTowns(n));
  const choices = S.heroes.filter(eligible).flatMap(h => {
    const seat = home(n, h.home);
    if (!seat || distance(cap, seat) < 40 * G.P.W / 512) return [];
    const { court, claimant } = getSupport(n, cap, seat);
    if (court.length < MIN_CAMP || claimant.length < MIN_CAMP || campPop(court) < total * 0.12 || campPop(claimant) < total * 0.12) return [];
    return [{ h, seat, court, claimant, power: campPop(claimant) }];
  }).sort((a, b) => b.power - a.power || b.h.stats.cha - a.h.stats.cha || a.h.id - b.h.id);
  if (!choices.length) return false;
  const { h, seat, court, claimant } = choices[0];
  const entry = record(n, 'opened', R.n(n) + '에서 ' + J(R.h(old), '이') + ' 죽은 뒤 ' + J(R.t(cap), '은') +
    ' ' + J(R.h(heir), '을') + ', ' + R.t(seat) + ' 등 ' + claimant.length + '개 도시는 왕실 일족 ' +
    J(R.h(h), '을') + ' 지지했다. 두 갈래가 같은 왕좌를 요구했다.', locR(seat.region), cause,
    { old: old.id, heir: heir.id, claimant: h.id, court: court.map(t => t.id), backers: claimant.map(t => t.id) });
  n.successionCrisis = { old: old.id, heir: heir.id, claimant: h.id, seat: seat.id, court: court.map(t => t.id),
    backers: claimant.map(t => t.id), since: S.year, review: S.year + 2, entry };
  return true;
}

export const successionClaimant = (n, h) => n?.successionCrisis?.claimant === h.id;
export const successionCharter = (t, n) => t?.successionCharter?.nation === n.id && t.successionCharter.until > G.S.year ? t.successionCharter : null;
export const successionLevy = (t, n) => successionCharter(t, n) ? 1 / 3 :
  n.successionCrisis?.backers.includes(t.id) ? 1 / 2 : 1;

function split(n, q, h, heir, towns, seat, peaceful) {
  const S = G.S;
  const next = foundNation(S.species[seat.sp], seat.region, { parent: n.id, existingTown: seat, silent: true, gov: 'kingdom',
    ruler: h.id, tech: n.tech, spells: n.spells, faith: n.faith, moral: n.moral });
  const ids = new Set(towns.map(t => t.id));
  next.successionOrigin = { nation: n.id, entry: q.entry };
  n.towns = n.towns.filter(id => !ids.has(id));
  for (const t of towns) {
    if (t !== seat) { t.nation = next.id; t.loyalty = 0.87; next.towns.push(t.id); }
    if (t.successionCharter?.nation === n.id) delete t.successionCharter;
  }
  // 이미 출전한 지방 병력은 같은 고향으로 보낸다. 도시·인구를 복제하지 않는다.
  for (const u of S.units) if (!u.done && u.nation === n.id && u.type === 'army' && ids.has(u.from)) {
    S.towns[u.from].pop += u.size; u.done = true;
    if (u.hero != null && S.heroes[u.hero]?.leading === u.id) S.heroes[u.hero].leading = null;
  }
  for (const member of S.heroes) if (member.alive && member !== heir && member.nation === n.id &&
      ids.has(member.home) && member.unit == null && member.leading == null) member.nation = next.id;
  n.pop = campPop(ownTowns(n)); next.pop = campPop(ownTowns(next));
  n.contact[next.id] = next.contact[n.id] = S.year;
  n.rel[next.id] = next.rel[n.id] = peaceful ? 14 : -65;
  n.stability = Math.max(0, n.stability - (peaceful ? 0.06 : 0.16));
  if (peaceful) n.truce[next.id] = next.truce[n.id] = S.year + 25;
  computeTerritory();
  const index = record(n, peaceful ? 'split-peace' : 'split-war', J(R.h(h), '은') + ' ' + R.t(seat) + '와 ' +
    (towns.length - 1) + '개 도시를 이끌고 ' + J(R.n(next), '을') + ' 세웠다. ' +
    J(R.h(heir), '은') + ' ' + R.n(n) + '의 왕좌에 남았다. ' +
    (peaceful ? '두 왕실은 국경을 정하고 25년간 칼을 들지 않기로 했다.' : '두 왕실은 끝내 상대의 권리를 인정하지 않았다.'),
    locR(seat.region), q.entry, { claimant: h.id, heir: heir.id, other: next.id, towns: [...ids] });
  next.successionOrigin.settlement = index;
  if (!peaceful) declareWar(n, next, G.rng, '두 왕실이 갈라진 왕좌의 권리를 두고');
}

function settle(n, q) {
  const S = G.S, heir = S.heroes[q.heir], h = S.heroes[q.claimant];
  const seat = home(n, q.seat), court = ownTowns(n, q.court), towns = ownTowns(n, q.backers).filter(t => t.id !== n.capital);
  const cap = home(n, n.capital);
  const claimantPop = campPop(towns), courtPop = campPop(court), total = campPop(ownTowns(n));
  const lost = !contestable(n, h) || !seat || !towns.includes(seat) || towns.length < MIN_CAMP || claimantPop < total * 0.10;
  const disputedCrown = !contestable(n, heir) || n.ruler !== heir.id || !cap;
  const at = cap ? locR(cap.region) : undefined;
  if (!lost && !disputedCrown && S.year < q.review) return;
  delete n.successionCrisis;
  n.successionRespite = S.year + 15;
  const both = { heir: q.heir, claimant: q.claimant };
  if (lost || disputedCrown) {
    record(n, 'closed', R.n(n) + '의 승계 다툼은 ' +
      (disputedCrown ? '조정의 왕좌가 다시 바뀌면서' : (h ? J(R.h(h), '의') + ' ' : '') + '지방 지지 기반이 무너지면서') +
      ' 더는 이어지지 않았다. 이 다툼으로 국경은 바뀌지 않았다.', at, q.entry, both);
    return;
  }
  const resolve = h.stats.amb + (h.moral.honor ?? 0) * 2;
  const confidence = claimantPop / Math.max(1, courtPop);
  if (confidence >= 1.55 && heir.stats.amb + (heir.moral.honor ?? 0) < 8 && heir.moral.mercy >= 0) {
    heir.role = 'adventurer';
    setRuler(n, h);
    record(n, 'court-yielded', J(R.h(heir), '이') + ' 더 넓은 지지를 얻은 ' + J(R.h(h), '에게') +
      ' 왕좌를 넘겨 주었다. ' + J(R.n(n), '은') + ' 갈라지지 않았다.', at, q.entry, { ...both, winner: h.id });
    return;
  }
  if ((confidence < 0.32 && resolve < 8) || resolve < 5) {
    record(n, 'yielded', J(R.h(h), '은') + ' 왕위 주장을 거두고 ' + J(R.h(heir), '을') +
      ' 인정했다. ' + J(R.n(n), '은') + ' 갈라지지 않았다.', at, q.entry, both);
    return;
  }
  const exhausted = n.wars.length > 0 || n.weary >= 0.35 || n.stability < 0.5;
  const merciful = (h.moral.mercy + heir.moral.mercy) >= 0.25;
  if ((exhausted || merciful) && resolve < 10 && confidence < 1.05) {
    const until = S.year + CHARTER_YEARS;
    const entry = record(n, 'charter', J(R.h(heir), '이') + ' ' + J(R.h(h), '의') + ' 지지 도시 ' +
      towns.length + '곳에 35년 동안 병력의 일부를 스스로 맡길 권리를 인정했다. ' + J(R.h(h), '은') +
      ' 왕위 주장을 거두고 ' + J(R.n(n), '은') + ' 하나로 남았다.', at, q.entry, { ...both, towns: towns.map(t => t.id), until });
    for (const t of towns) t.successionCharter = { nation: n.id, until, entry };
    return;
  }
  split(n, q, h, heir, towns, seat, (exhausted && heir.moral.honor > 0.2) || (merciful && n.stability >= 0.5));
}

export function imperialSuccessionYear(nations = G.S.nations) {
  if (G.S.imperialSuccessionEnabled === false) return;
  for (const n of [...nations]) {
    if (n.fallen != null || !n.towns.length) { if (n.successionCrisis) delete n.successionCrisis; continue; }
    if (n.successionCrisis) settle(n, n.successionCrisis);
    else raiseDynast(n);
  }
}
