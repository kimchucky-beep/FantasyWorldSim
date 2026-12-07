// 세상에서 물러나는 길: 떠남 · 땅속 · 은둔 (종족과 영웅 모두)
import { G } from './state.js';
import { log, R, J, placeOf, locR, spName } from './chron.js';
import { nameFrom, josa, ADJS } from './lang.js';
import { bfs, pathTo, spawnUnit, moveUnit, fallNation, computeTerritory, foundNation, wrapDx } from './civ.js';
import { suit } from './life.js';
import { onHeroEnd, onRaceGone } from './sagas.js';
import { archOf } from './races.js';
import { onHeroGone } from './treasure.js';
import { heroLearn } from './heroes.js';

export const WAYS = { depart: '세상 끝으로 떠남', under: '땅속으로 내려감', hidden: '은둔', deep: '깊은 바다 밑' };
const UNDER_DOMAINS = ['earth', 'dark', 'death', 'fire', 'frost'];

const townsOf = spId => G.S.towns.filter(t => t.ruined == null && t.sp === spId);

export function withdrawYear(rng) {
  const S = G.S;
  let world = 0; for (const t of S.towns) if (t.ruined == null) world += t.pop;
  for (const sp of S.species) {
    if (!sp.sentient || sp.extinct != null || sp.gone) continue;
    const ts = townsOf(sp.id);
    if (sp.leaving) { continueLeaving(sp, ts, rng); continue; }
    if (!ts.length) continue;
    const age = S.year - (sp.sapient ?? S.year);
    if (age < 250) continue;
    const ageless = sp.ageless || sp.lifespan === Infinity;
    let mine = 0; for (const t of ts) mine += t.pop;
    const share = world ? mine / world : 1;
    // 세월의 무게: 늙지 않는 종족일수록, 세상에서 자리가 좁아질수록 무거워진다
    const w = (ageless ? 0.0011 : 0.00012) * (sp.arch === 'sylvan' || sp.arch === 'shade' ? 1.4 : sp.arch === 'horde' || sp.arch === 'kin' ? 0.5 : 1) + (share < 0.08 ? 0.001 : share < 0.15 ? 0.0004 : 0) + (sp.losses || 0) * 0.00002;
    sp.weary = (sp.weary || 0) + w * rng.range(0.5, 1.5);
    if (sp.weary >= 1) startLeaving(sp, ts, rng);
  }
  emergeYear(rng);
  heroAwayYear(rng);
}

function chooseWay(sp, ts, rng) {
  const S = G.S;
  const im = sp.origin.by != null ? S.imms[sp.origin.by] : null;
  const ageless = sp.ageless || sp.lifespan === Infinity;
  const nats = [...new Set(ts.map(t => t.nation))].map(i => S.nations[i]);
  const tol = nats.reduce((s, n) => s + n.moral.tolerance, 0) / Math.max(1, nats.length);
  return rng.wpick(['depart', 'under', 'hidden'], k => ({
    depart: (ageless ? 2.2 : 0.4) * (im && im.state === 'withdrawn' ? 1.5 : 1),
    under: (im && UNDER_DOMAINS.includes(im.domain) ? 2.5 : 0.7) * (sp.size < 0.45 ? 1.3 : 1),
    hidden: 1.2 + (tol < -0.2 ? 1 : 0),
  })[k] * archOf(sp).leave[k]);
}

function startLeaving(sp, ts, rng) {
  const S = G.S, P = G.P;
  const way = chooseWay(sp, ts, rng);
  const cap = ts.slice().sort((a, b) => b.pop - a.pop)[0];
  const L = S.langs[sp.lang];
  let dest, name = null;
  if (way === 'depart') {
    const im = sp.origin.by != null ? S.imms[sp.origin.by] : null;
    if (im && im.sanctum) dest = im.sanctum.region;
    else {
      const res = bfs(cap.region, 99, 70, c => P.regions[c].coast);
      dest = res.found.length ? res.found[res.found.length - 1] : cap.region;
    }
  } else if (way === 'under') {
    const cand = new Set(); for (const t of ts) { cand.add(t.region); for (const nb of P.regions[t.region].nbLand) cand.add(nb); }
    dest = [...cand].sort((a, b) => P.regions[b].elev - P.regions[a].elev)[0];
    name = nameFrom(L, rng, [rng.pick(['깊은', '숨은', '고요한', '어두운', '오래된']), rng.pick(['집', '골짜기', '성', '고향', '뿌리'])]);
  } else {
    const res = bfs(cap.region, 2, 30, (c, d) => d >= 3 && P.regions[c].land && S.owner[c] < 0 && G.townAtRegion[c] == null && suit(sp, P.regions[c]) > 0.15);
    dest = res.found.length ? res.found.sort((a, b) => (P.regions[b].elev + P.regions[b].fert * 0.3) - (P.regions[a].elev + P.regions[a].fert * 0.3))[0] : cap.region;
    name = nameFrom(L, rng, [rng.pick(['숨은', '잊힌', '고요한', '푸른', '안개']), rng.pick(['골짜기', '숲', '들판', '샘', '집'])]);
  }
  sp.leaving = { way, start: S.year, dest, name: name?.name ?? null, meaning: name?.meaning ?? null, pop: 0 };
  for (const t of ts) t.remain = rng.chance(0.15);
  const ageless = sp.ageless || sp.lifespan === Infinity;
  const where = placeOf(dest);
  const txt = {
    depart: `${ageless ? `늙지 않는 ${J(R.s(sp), '에게')} 이 세상의 시간은 너무 길었다. ` : `${J(R.s(sp), '은')} 이 땅에서 머물 날이 다했다고 여겼다. `}그들은 하나둘 짐을 꾸려 ${where} 너머로 떠나기 시작했다.`,
    under: `${J(R.s(sp), '은')} 해와 달 아래의 삶을 접고, ${where}의 산 밑 땅속 깊은 곳으로 내려가기 시작했다. 그들은 그곳을 「${name?.name}」${josa(name?.name || '', '이라')} 불렀다. 뜻은 「${name?.meaning}」.`,
    hidden: `${J(R.s(sp), '은')} 다른 종족들의 눈을 피해 ${where} 깊은 곳으로 숨어들기 시작했다. 그들은 그곳을 「${name?.name}」${josa(name?.name || '', '이라')} 불렀다.`,
  }[way];
  log('civ', 3, txt, locR(dest));
  const stay = ts.filter(t => t.remain);
  if (stay.length) log('civ', 2, `그러나 ${stay.slice(0, 4).map(t => R.t(t)).join(', ')}의 ${J(R.s(sp), '은')} 남기로 했다.`);
}

function continueLeaving(sp, ts, rng) {
  const S = G.S, L = sp.leaving;
  const going = ts.filter(t => !t.remain);
  for (const t of going) {
    if (!rng.chance(0.2)) continue;
    const size = t.pop < 80 ? t.pop : Math.round(t.pop * rng.range(0.4, 0.7));
    t.pop -= size;
    const res = bfs(t.region, L.way === 'depart' ? 99 : 6, 80, c => c === L.dest);
    if (res.dist.has(L.dest) && t.region !== L.dest) spawnUnit('leaving', { sp: sp.id, nation: t.nation, x: t.x, y: t.y, path: pathTo(res, L.dest), speed: 2.5, size, way: L.way });
    else L.pop += size;
    if (t.pop < 25) abandonTown(t, sp);
  }
  const moving = S.units.some(u => u.type === 'leaving' && u.sp === sp.id && !u.done);
  if (!townsOf(sp.id).some(t => !t.remain) && !moving) finishLeaving(sp, rng);
}

function abandonTown(t, sp) {
  const S = G.S, n = S.nations[t.nation];
  t.ruined = S.year; t.pop = 0; t.abandoned = true;
  n.towns = n.towns.filter(x => x !== t.id);
  G.townAtRegion[t.region] = null;
  log('civ', 1, `${J(R.t(t), '은')} 조용히 비워졌다. 문은 닫혀 있었고, 불은 꺼져 있었다.`, { x: t.x, y: t.y });
  if (!n.towns.length) {
    const r = S.heroes[n.ruler]; if (r && r.alive) goAway(r, sp.leaving.way, true);
    n.departing = sp.leaving.way;
    fallNation(n, `${J(R.n(n), '은')} 무너진 것이 아니라, 떠났다.`);
  } else if (n.capital === t.id) n.capital = n.towns.slice().sort((a, b) => S.towns[b].pop - S.towns[a].pop)[0];
  computeTerritory();
}

function finishLeaving(sp, rng) {
  const S = G.S, L = sp.leaving;
  const remnant = townsOf(sp.id);
  for (const h of S.heroes) if (h.alive && h.sp === sp.id && !remnant.some(t => t.nation === h.nation)) goAway(h, L.way, true);
  const yrs = S.year - L.start;
  if (remnant.length) log('civ', 3, `${yrs}년에 걸친 떠남이 끝났다. 떠날 ${J(R.s(sp), '은')} 모두 ${{ depart: '떠났', under: '땅속으로 내려갔', hidden: '숨어들었' }[L.way]}고, 남기로 한 이들만 남았다.`, locR(L.dest));
  else if (L.way === 'depart') log('civ', 3, `${yrs}년에 걸친 떠남 끝에, 마지막 ${J(R.s(sp), '이')} 세상을 떠났다. 그들은 죽지 않았다. 다만 이 세상에서 보이지 않게 되었을 뿐이다.`, locR(L.dest));
  else if (L.way === 'under') log('civ', 3, `마지막 ${J(R.s(sp), '이')} 땅속의 「${L.name}」${josa(L.name, '으로')} 내려갔다. 입구는 닫혔고, 땅 위에서 그들을 본 이는 없었다.`.replace('으로으로', '으로'), locR(L.dest));
  else log('civ', 3, `${J(R.s(sp), '은')} 이제 「${L.name}」에서 숨어 산다. 길을 아는 이는 아무도 없다.`, locR(L.dest));
  if (remnant.length) {
    log('civ', 2, `세상에 남은 ${J(R.s(sp), '은')} ${remnant.length}개 정착지뿐이었다.`);
    sp.remnantOf = { way: L.way, year: S.year, name: L.name, dest: L.dest, pop: L.pop };
    sp.weary = 0.4; sp.leaving = null;
    return;
  }
  sp.gone = { way: L.way, year: S.year, name: L.name, meaning: L.meaning, dest: L.dest, pop: L.pop, found: false };
  sp.leaving = null;
  onRaceGone(sp);
}

// 땅속이나 숨은 곳의 종족은 아주 드물게 다시 나온다
function emergeYear(rng) {
  const S = G.S, P = G.P;
  for (const sp of S.species) {
    const g = sp.gone; if (!g || g.way === 'depart') continue;
    if (S.year - g.year < 200 || !rng.chance(g.born ? 0.003 : 0.0015)) continue;
    const cand = [g.dest, ...P.regions[g.dest].nbLand].filter(r => P.regions[r].land && G.townAtRegion[r] == null);
    if (!cand.length) continue;
    const n = foundNation(sp, cand[0], { gov: 'kingdom', pop: Math.max(150, Math.round(g.pop * 0.3)), silent: true });
    log('civ', 3, g.way === 'deep'
      ? `깊은 바다 밑에 살던 ${J(R.s(sp), '이')} 처음으로 물 밖으로 올라와 ${placeOf(cand[0])}의 바닷가에 ${J(R.n(n), '을')} 세웠다. 땅 위의 종족들은 눈을 의심했다.`
      : g.way === 'under'
      ? `${g.born ? '땅속 깊은 곳에서만 살던' : '땅속으로 사라졌던'} ${J(R.s(sp), '이')} ${S.year - g.year}년 만에 다시 해를 보러 올라왔다. 그들은 ${J(R.n(n), '을')} 세웠다. 땅 위의 이들은 그들을 전설로만 알고 있었다.`
      : `숨어 살던 ${J(R.s(sp), '이')} ${S.year - g.year}년 만에 「${g.name}」에서 나와 ${J(R.n(n), '을')} 세웠다.`, locR(cand[0]));
    sp.gone = null; sp.weary = 0;
  }
}

// 탐험하던 영웅이 숨은 종족이나 땅속 입구를 찾는다
export function discoverHidden(h, rid) {
  const S = G.S, P = G.P;
  for (const sp of S.species) {
    const g = sp.gone; if (!g || g.way === 'depart' || g.found) continue;
    if (g.dest !== rid && !P.regions[g.dest].nb.includes(rid)) continue;
    g.found = S.year; h.fame += 2;
    log('hero', 3, g.way === 'deep'
      ? `${J(R.h(h), '이')} 바닷가에서 물속으로 이어진 빛을 따라가다, 깊은 바다 밑에 사는 ${R.s(sp)}의 「${g.name}」${josa(g.name, '을')} 보았다.`
      : g.way === 'under'
      ? `${J(R.h(h), '이')} ${placeOf(g.dest)}의 산 밑에서 닫힌 돌문을 찾아냈다. 그 너머에는 땅속으로 사라진 ${R.s(sp)}의 「${g.name}」${josa(g.name, '이')} 있었다.`
      : `${J(R.h(h), '이')} 길을 잃고 헤매다 「${g.name}」에 숨어 사는 ${J(R.s(sp), '을')} 만났다. 그들은 그를 돌려보내며, 이곳을 잊어 달라고 했다.`, locR(g.dest));
  }
}

// ── 영웅도 물러난다 ─────────────────────
export function goAway(h, way, withKin) {
  const S = G.S, P = G.P;
  if (!h.alive) return;
  const n = S.nations[h.nation];
  if (n && n.ruler === h.id && n.fallen == null && !withKin) return;
  // 전설의 영웅은 제 뜻으로 세상을 등지지 않는다 (종족이 통째로 떠날 때와 놀이하는 이의 명령은 예외)
  if (h.legend && !withKin && !h.ctrl && S.year - h.born < 300) return;
  h.alive = false; h.away = way === 'hidden' ? 'hermit' : way; h.awayYear = S.year;
  if (h.unit) { const u = S.units.find(x => x.id === h.unit); if (u) u.done = true; h.unit = null; }
  onHeroGone(h, false);
  if (withKin) { onHeroEnd(h); return; }
  if (way === 'hermit' || way === 'hidden') {
    const start = P.regionOf[Math.floor(h.y) * P.W + (Math.floor(h.x) % P.W)];
    const res = bfs(start, 1, 14, (c, d) => d >= 3 && P.regions[c].land && G.townAtRegion[c] == null && S.owner[c] < 0);
    const rid = res.found.length ? G.rng.pick(res.found) : start;
    const r = P.regions[rid]; h.x = r.x; h.y = r.y; h.hermitRegion = rid;
    log('hero', h.fame >= 3 ? 2 : 1, `${J(R.h(h), '은')} 모든 것을 내려놓고 ${placeOf(rid)} 깊은 곳에 오두막을 지어 홀로 살기 시작했다.`, locR(rid));
  } else if (way === 'under') log('hero', h.fame >= 3 ? 2 : 1, `${J(R.h(h), '은')} 산 밑 동굴로 내려가 다시는 해를 보지 않았다.`, { x: h.x, y: h.y });
  else log('hero', h.fame >= 3 ? 2 : 1, `${J(R.h(h), '은')} 지는 해를 따라 세상 끝으로 걸어갔다. 그는 죽지 않았다. 다만 다시 돌아오지 않았다.`, { x: h.x, y: h.y });
  onHeroEnd(h);
}

function heroAwayYear(rng) {
  const S = G.S;
  for (const h of S.heroes) {
    if (h.away === 'hermit' && h.lifespan !== Infinity && S.year - h.born > h.lifespan) {
      h.away = null; h.died = S.year; h.cause = '오두막에서 홀로 조용히 숨을 거두었다';
      if (h.fame >= 3) log('hero', 1, `은자 ${J(R.h(h), '이')} ${h.cause}.`, { x: h.x, y: h.y });
      continue;
    }
    if (!h.alive || h.role === 'ruler' || h.destiny || h.unit ||
        (h.catastropheMuster!=null && h.catastropheMuster===S.catastrophe?.root && S.year-S.catastrophe.openYear<38)) continue;
    const age = S.year - h.born, ageless = h.lifespan === Infinity;
    if (ageless ? age < 300 : age < h.lifespan * 0.6) continue;
    if (!rng.chance((ageless ? 0.006 : 0.004) * (h.stats.amb <= 5 ? 1.5 : 0.6))) continue;
    const way = rng.wpick(['depart', 'under', 'hermit'], k => ({ depart: ageless ? 2 : 0.4, under: 0.6, hermit: 2 })[k]);
    goAway(h, way, false);
  }
}

// 은자를 찾아가는 영웅
export function hermits() { return G.S.heroes.filter(h => h.away === 'hermit' && h.hermitRegion != null && (h.visitors || 0) < 3); }
export function meetHermit(h, hm, rng) {
  const S = G.S;
  hm.visitors = (hm.visitors || 0) + 1;
  h.stats.wis = Math.max(h.stats.wis, Math.min(10, h.stats.wis + 1)); h.fame += 1;
  const spell = hm.spells.find(id => !h.spells.includes(id));
  if (spell != null && rng.chance(0.5)) heroLearn(h, spell);
  log('hero', 2, `${J(R.h(h), '이')} 숲 속 오두막에 홀로 사는 은자 ${J(R.h(hm), '을')} 찾아냈다. 은자는 오래 말이 없다가, 몇 마디를 건넸다.${spell != null && h.spells.includes(spell) ? ` ${J(R.h(h), '은')} 그에게서 ${R.m(S.spells[spell])}${josa(S.spells[spell].name, '을')} 배웠다.` : ''}`, { x: hm.x, y: hm.y });
}

export function withdrawMonth() {
  const S = G.S;
  for (const u of S.units) {
    if (u.done || u.type !== 'leaving') continue;
    if (moveUnit(u)) {
      u.done = true;
      const sp = S.species[u.sp];
      if (sp.leaving) sp.leaving.pop += u.size;
      else if (sp.gone) sp.gone.pop += u.size;
    }
  }
}
