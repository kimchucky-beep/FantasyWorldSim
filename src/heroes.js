// 영웅과 괴수
import { activeImmWounds } from './immwounds.js';
import { divineSealChance, divineBeastPower } from './immortalCombat.js';
import { G } from './state.js';
import { log, R, J, placeOf, locR, nameFeature, featLabel, honor, causeFromText } from './chron.js';
import { desireMult, desireMeet } from './desires.js';
import { personName, makeWord, josa, ADJS, nameFrom } from './lang.js';
import { GOV, HERO_TRAITS, EFFECTS, SPELL_WORDS, ROLES, pickTraits, addTrait } from './data.js';
import { roomFor, bfs, pathTo, spawnUnit, moveUnit, alive as aliveNations, setRuler, foundNation, learnSpell, atWar, shiftMoral, FACETS, wrapDx, spellPow, computeTerritory, seaRange, declareWar } from './civ.js';
import { castCurse, castBless, liftCurse, makeProphecy, fulfill, fail, pickCurseFor, cursesOn, heroBlessDuel } from './mystic.js';
import { makeSpell, BOND, makeBeast, ensureSanctum } from './gods.js';
import { makeSpecies, suit, seedPop } from './life.js';
import { applyEdit } from './planet.js';
import { discoverHidden, hermits, meetHermit } from './withdraw.js';
import { onHeroEnd } from './sagas.js';
import { relicFromHero, relicFromBeast, heroLastStand } from './relics.js';
import { heroItemDuel, heroSeaLuck, itemBattle, onHeroGone, treasureTargets, itemRegion, seekTreasure, heroRelicSpeed } from './treasure.js';
import { servantAid, onDarkLordDeath } from './servants.js';
import { makeMonster, miscastMonster } from './monsters.js';
import { legendsYear, legendAim, partyPower, fallInstead, legendSpared, onLegendGone, partyOf } from './legends.js';
import { goalsYear, goalAim, chainOath, targetLive, onDeposed, onRestored, healingRemedy, treatPatient, onSlain, onGoalDeath, rememberHealingRemedy, pinHealingRemedy } from './goals.js';
import { alignmentDay } from './sky.js';
import { startImperialSuccession, successionClaimant } from './imperialSuccession.js';
import { tyrantsYear, darkAmbition } from './tyrants.js';
import { confrontOf, confrontCause, confrontEnd, confrontFall, tactic } from './challenges.js';
import { meetDragon, dragonFor, aliveDragons, isEvil as dragonEvil, bondAim, bindLegend } from './dragons.js';

import { catastropheHeroOpening } from './catastrophe.js';
import { heroEmergenceChance } from './heroStatus.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const rulerTitle = n => GOV[n.gov].ruler;
const st = (rng, bias = 0) => clamp(Math.round(5 + rng.gauss() * 1.8 + bias), 1, 10);

export function makeHero(n, o = {}) {
  const S = G.S, rng = G.rng;
  const sp = S.species[o.sp ?? n.sp], L = S.langs[n.lang];
  const pn = personName(L, rng);
  const role = o.role || 'adventurer';
  const b = { ruler: [0, 0, 0, 1, 1], general: [2, 0, -1, 0, 1], mage: [-1, 1, 3, 0, 0], sage: [-1, 3, 1, 0, -1], seer: [-1, 2, 2, 0, -1], priest: [0, 1, 1, 1, 0], adventurer: [1, 0, 0, 0, 1], hunter: [3, 0, 0, 0, 1] }[role] || [0, 0, 0, 0, 0];
  const stats = { str: st(rng, b[0]), wis: st(rng, b[1]), mag: st(rng, b[2] + sp.magic * 3 - 1), cha: st(rng, b[3]), amb: st(rng, b[4]) };
  if (o.boost) for (const k of Object.keys(stats)) stats[k] = clamp(stats[k] + o.boost, 1, 10);
  const lean = (n.moral.mercy + n.moral.honesty + n.moral.tolerance + n.moral.honor) / 4;
  const traits = pickTraits(rng, lean);
  const moral = Object.fromEntries(Object.keys(FACETS).map(f => [f, clamp(n.moral[f] * 0.7 + rng.gauss() * 0.4, -1, 1)]));
  const adj = { '자비로운': ['mercy', 0.4], '잔혹한': ['mercy', -0.5], '교활한': ['honesty', -0.4], '고결한': ['honor', 0.4], '탐욕스러운': ['mercy', -0.2], '온화한': ['tolerance', 0.3], '고집 센': ['tolerance', -0.3], '신중한': ['honesty', 0.1], '야심 찬': ['honor', -0.1] };
  for (const t of traits) if (adj[t]) moral[adj[t][0]] = clamp(moral[adj[t][0]] + adj[t][1], -1, 1);
  if (traits.includes('야심 찬')) stats.amb = Math.max(stats.amb, 8);
  const life = sp.ageless ? Infinity : Math.round(sp.lifespan * rng.range(0.75, 1.25));
  const adult = sp.ageless ? 20 : Math.max(12, Math.min(sp.lifespan * 0.2, 60));
  const age = o.age ?? Math.round(adult * rng.range(1, 2));
  const family = o.family ?? (role === 'ruler' && !o.founder && n.dynasty ? n.dynasty : makeWord(L, rng, 2));
  const cap = S.towns[n.capital] || S.towns[n.towns[0]];
  const h = {
    id: S.heroes.length, name: pn.name, meaning: pn.meaning, family, sp: sp.id, nation: n.id, role, stats, traits, moral,
    born: S.year - age, lifespan: life, adult, alive: true, died: null, cause: null, epithet: o.epithet || null, deeds: [], spells: [], fame: o.founder ? 2 : 0,
    x: cap ? cap.x : 0, y: cap ? cap.y : 0, home: cap ? cap.id : null, unit: null, quest: null, destiny: o.destiny || null, demigod: o.demigod ?? null,
  };
  S.heroes.push(h);
  return h;
}

// 한 영웅이 머릿속에 지닐 수 있는 마법: 마법사는 50, 그 밖은 20.
// 꽉 찬 뒤에도 배울 수는 있다 — 제 목적에 맞는 마법이면 가진 것 가운데 가장 값없는 것을 버리고,
// 이미 지닌 계열의 마법보다 뛰어나면 그 자리를 갈아치운다
export const spellCap = h => h.role === 'mage' ? 50 : 20;
const GOAL_EFFECT = {
  nation: ['war', 'ward', 'heal'], love: ['heal', 'life', 'travel'], heal: ['heal', 'life', 'bounty'],
  throne: ['sight', 'ward', 'bounty'], revenge: ['war', 'curse', 'travel'], world: ['war', 'ward', 'sight'],
  seal: ['ward', 'curse', 'sight'], unseal: ['ward', 'sight'],
};
const ROLE_EFFECT = { mage: { war: 1, ward: 1 }, sage: { sight: 1 }, seer: { sight: 2 }, priest: { heal: 2, ward: 1 }, general: { war: 2, ward: 1 }, hunter: { beast: 2, travel: 1 }, ruler: { ward: 1, bounty: 1 } };
const fitsGoal = (h, sp) => !!h.goal && h.goal.state === 'open' && (GOAL_EFFECT[h.goal.kind] || []).includes(sp.effect);
// 그 영웅에게 이 마법이 얼마나 값있는가: 위력에 쓰임새를 얹는다
const spellWorth = (h, sp) => sp.power * 2 + (fitsGoal(h, sp) ? 3 : 0) + ((ROLE_EFFECT[h.role] || {})[sp.effect] || 0);

export function heroLearn(h, sid, force) {
  const S = G.S;
  if (sid == null || h.spells.includes(sid)) return false;
  const sp = S.spells[sid]; if (!sp) return false;
  if (h.spells.length < spellCap(h)) { h.spells.push(sid); rememberHealingRemedy(h, 'm:' + sid); return true; }
  const held = h.spells.map(id => S.spells[id]).filter(Boolean).sort((a, b) => spellWorth(h, a) - spellWorth(h, b));
  const worth = spellWorth(h, sp);
  // 같은 계열의 더 못한 마법이 있으면 그 자리를 갈아치운다
  let drop = held.find(x => x.effect === sp.effect && spellWorth(h, x) < worth) || null;
  // 목적에 맞는 마법이라면, 가진 것 가운데 가장 값없는 것을 버린다
  if (!drop && (force || fitsGoal(h, sp)) && held.length && spellWorth(h, held[0]) < worth) drop = held[0];
  if (!drop) return false;
  h.spells = h.spells.filter(id => id !== drop.id);
  h.spells.push(sid);
  rememberHealingRemedy(h, 'm:' + sid);
  (h.forgot || (h.forgot = [])).push({ year: S.year, forgot: drop.id, learned: sid });
  if (h.fame >= 8) log('magic', 1, `${J(R.h(h), '은')} 더는 머릿속에 자리가 없었다. ${J(R.m(drop), '을')} 잊고 ${J(R.m(sp), '을')} 들였다.`, { x: h.x, y: h.y });
  return true;
}

export const heroAge = h => G.S.year - h.born;
export function moralOfHero(h) { return h.moral; }

// 지금 원정의 끝을 치르는 영웅의 번호: 그 자리에서 죽으면(일행도) 집이 아니라 길 위에서 죽은 것이다
let questing = null;
// 왕좌를 빼앗기며 죽은 군주: 새 군주는 부른 쪽이 정하므로 승계는 하지 않고, 지닌 보물과 일행만 정리한다
export function rulerSlain(r, cause) {
  const S = G.S;
  r.alive = false; r.died = S.year; r.cause = cause;
  if (r.unit) { const u = S.units.find(x => x.id === r.unit); if (u) u.done = true; r.unit = null; }
  onHeroGone(r, false, cause);
  onLegendGone(r);
}

export function heroDies(h, cause) {
  const S = G.S;
  if (!h.alive) return;
  if (legendSpared(h, cause)) {
    // 면한 죽음에는 대가가 따른다: 능력 하나가 꺾이고, 이름은 조금 닳는다
    const keys = ['str', 'wis', 'mag', 'cha', 'amb'], k = keys[G.rng.int(0, keys.length - 1)], nm = { str: '힘', wis: '지혜', mag: '마력', cha: '매력', amb: '야망' }[k];
    h.diedTo = null;
    h.stats[k] = Math.max(8, h.stats[k] - 1); h.scars = (h.scars || 0) + 1; h.fame = Math.max(3, h.fame - 0.3);
    log('hero', 2, `${J(R.h(h), '은')} 죽음의 문턱까지 갔으나 끝내 쓰러지지 않았다. 그러나 그날의 상처로 ${nm}${josa(nm, '이')} 꺾였다.`, { x: h.x, y: h.y }, causeFromText(cause, ['h:' + h.id]));
    return;
  }
  const far = !!h.unit || (questing != null && (h.id === questing || h.companionOf === questing)) || /전투|찾다가|시련|맞서다/.test(cause);
  h.alive = false; h.died = S.year; h.cause = cause;
  if (h.unit) { const u = S.units.find(x => x.id === h.unit); if (u) u.done = true; h.unit = null; }
  const n = S.nations[h.nation];
  const isRuler = n && n.ruler === h.id && n.fallen == null;
  const deathEntry = S.chron.length;
  const fell = h.goal?.decision?.phase === 'fell' || h.goal?.fell === true;
  const imp = h.fame >= 4 || h.destiny ? 3 : isRuler && GOV[n.gov].rank >= 2 ? 2 : fell ? 2 : h.fame >= 2 || isRuler || h.challengeCount > 0 ? 1 : 0;
  if (imp > 0 || isRuler) { const de = log('hero', Math.max(1, imp), `${isRuler ? `${R.n(n)}의 ${rulerTitle(n)} ` : ''}${J(R.h(h), '이')} ${cause}. ${heroAge(h)}살이었다.${h.legend && h.lifespan !== Infinity && heroAge(h) < h.lifespan * 0.6 ? ' 전설이 이토록 일찍 꺾일 줄은 아무도 몰랐다.' : ''}`, { x: h.x, y: h.y }, fell ? (h.goal.decision?.last ?? h.goal.tail ?? h.goal.entry) : causeFromText(cause, ['h:' + h.id]));
    if (fell && de) de.oath = { hero: h.id, root: S.chron[h.goal.entry]?.oath?.root ?? h.goal.entry }; }
  if (h.destiny && h.destiny.prop != null) { const p = S.props[h.destiny.prop]; if (p.fulfilled == null && p.failed == null) fail(p, `예언의 아이 ${J(R.h(h), '은')} 뜻을 이루지 못하고 죽었다.`); }
  onGoalDeath(h, imp > 0 || isRuler ? deathEntry : null);
  onSlain(h);
  heroLastStand(h, cause, G.rng);
  onHeroGone(h, far, cause); h.diedTo = null;
  onLegendGone(h);   // 일행이 보물을 나눈 뒤에 흩어진다
  relicFromHero(h, G.rng);
  onDarkLordDeath(h);
  if (isRuler) succession(n, null, deathEntry);
  onHeroEnd(h);
}

export function succession(n, forced, deathEntry) {
  const S = G.S, rng = G.rng;
  const old = S.heroes[n.ruler];
  const eligible = h => h.alive && h.nation === n.id && h.family === n.dynasty && h.role !== 'ruler' && heroAge(h) >= h.adult;
  const courtHeir = n.gov === 'empire' && S.imperialSuccessionEnabled !== false ? S.heroes.find(h => eligible(h) && !h.away && !h.exiled && h.home === n.capital) : null;
  let heir = forced || courtHeir || S.heroes.find(eligible);
  let newLine = false;
  if (!heir) {
    if (rng.chance(0.78)) heir = makeHero(n, { role: 'ruler', family: n.dynasty });
    else {
      heir = S.heroes.find(h => h.alive && h.nation === n.id && (h.role === 'general' || h.stats.amb >= 8)) || makeHero(n, { role: 'ruler' });
      newLine = true;
    }
  }
  setRuler(n, heir);
  const recordAt = S.chron.length;
  const mad = n.dynasty != null && S.curses.some(c => c.active && c.target.t === 'dynasty' && c.target.family === heir.family);
  if (mad && !heir.traits.includes('광기 어린')) { heir.traits = addTrait(heir.traits, '광기 어린'); heir.moral.mercy = clamp(heir.moral.mercy - 0.4, -1, 1); }
  if (GOV[n.gov].rank >= 1) log('hero', GOV[n.gov].rank >= 3 ? 2 : 1, newLine
    ? `${R.n(n)}의 왕좌는 새 가문으로 넘어갔다. ${J(heir.family, '가')} 가문의 ${J(R.h(heir), '이')} ${rulerTitle(n)}${josa(rulerTitle(n), '이')} 되었다.`.replace(/가 가문/, ' 가문')
    : `${J(R.h(heir), '이')} ${R.n(n)}의 ${rulerTitle(n)} 자리를 이었다.${mad ? ' 그날 밤 그의 눈빛이 이상하게 흔들렸다 — 핏줄의 저주였다.' : ''}`, locR(S.towns[n.capital]?.region));
  if (!forced && old && !old.alive) startImperialSuccession(n, old, heir, [deathEntry, recordAt]);
}

function heroDeed(h, kind, obj) {
  h.deeds.push({ y: G.S.year, kind });
  if (kind === 'horde') { h.fame += 1; h.slew = (h.slew || 0) + 1; if (h.slew >= 2 && !h.epithet) { h.epithet = '괴물 사냥꾼'; log('hero', 2, `사람들은 ${J(R.h(h), '을')} 「괴물 사냥꾼」이라 불렀다.`); } }
  if (kind === 'conquer') { h.fame += 1; h.conquests = (h.conquests || 0) + 1; if (h.conquests >= 3 && !h.epithet) { h.epithet = '정복자'; log('hero', 2, `사람들은 ${J(R.h(h), '을')} 「정복자」라 부르기 시작했다.`); } }
}

// ── 해마다 ─────────────────────────────
export function heroesYear(rng) {
  const S = G.S;
  for (const h of S.heroes) {
    if (!h.alive) continue;
    if (h.fame > 40) h.fame -= (h.fame - 40) * 0.01;
    const n = S.nations[h.nation];
    if (heroAge(h) > h.lifespan) { heroDies(h, '늙어 숨을 거두었다'); continue; }
    if (n.fallen != null && h.role === 'ruler') h.role = 'adventurer';
    // 대마법사의 경지
    if (h.spells.some(id => S.spells[id].effect === 'life') && h.stats.mag >= 9 && h.lifespan !== Infinity && rng.chance(0.08)) {
      h.lifespan = Infinity; h.epithet = h.epithet || '죽음을 넘어선 자'; h.fame += 3;
      log('magic', 3, `${J(R.h(h), '이')} 수명의 마법을 끝까지 파고들어 마침내 늙지 않는 몸이 되었다. 사람들은 그를 「죽음을 넘어선 자」라 불렀다.`, { x: h.x, y: h.y });
    }
  }
  // 일반 출현은 출생·왕위 승계·예언·전설과 별개다.
  const nations = aliveNations();
  let free = S.heroes.filter(h => h.alive && h.role !== 'ruler').length;
  const cap = Math.ceil(Math.min(28, 10 + nations.length * 0.3));
  for (const n of nations) {
    if (GOV[n.gov].rank < 1 || free >= cap) continue;
    const crisis = catastropheHeroOpening(n);
    if (!rng.chance(heroEmergenceChance(n.pop, !!crisis))) continue;
    const role = rng.wpick(['general', 'mage', 'sage', 'seer', 'priest', 'adventurer', 'hunter'], r => ({ general: n.wars.length ? 4 : 1.5, mage: n.spells.length ? 3 : 0.3, sage: n.tech.includes('writing') ? 2 : 0.5, seer: 0.6, priest: n.faith != null ? 1.5 : 0, adventurer: 2, hunter: S.beasts.some(b => b.alive && !b.dormant) ? 2 : 0.3 })[r]);
    const h = makeHero(n, { role });
    free++;
    h.emergence = { year: S.year, kind: crisis ? 'crisis' : 'ordinary' };
    if ((role === 'general' || role === 'adventurer') && rng.chance(0.08)) darkAmbition(h, rng);
    for (const sid of n.spells) if (rng.chance(h.stats.mag / 12)) heroLearn(h, sid);
    log('hero', 1, `${R.n(n)}에서 ${ROLES[role]} ${J(R.h(h), '이')} ${crisis ? '재앙이 이어지는 가운데 ' : ''}이름을 알리기 시작했다.`, { x: h.x, y: h.y }, crisis?.open ?? null);
  }
  goalsYear(rng);
  tyrantsYear(rng, usurp);
  for (const h of S.heroes) if (h.alive && !h.unit && !h.ctrl && h.goal?.decision?.phase !== 'decision' && h.role !== 'ruler' && !successionClaimant(S.nations[h.nation], h) && h.companionOf == null && heroAge(h) >= h.adult && rng.chance(h.legend ? 0.45 : h.goal?.state === 'open' ? 0.3 : 0.15)) {
    if (h.legend && bondQuest(h, rng)) continue;
    if (h.goal?.state === 'open' && rng.chance(0.75) && goalQuest(h, rng)) continue;
    h.legend ? legendQuest(h, rng) : chooseQuest(h, rng);
  }
  for (const h of S.heroes) if (h.alive && h.role === 'ruler' && !h.unit) rulerAct(h, rng);
  legendsYear(rng);
  beastsYear(rng);
}

// 전설은 제 드래곤에게로 간다: 아직 맺지 못한 인연이 있으면 그 둥지로
function bondQuest(h, rng) {
  const a = bondAim(h); if (!a) return false;
  const waited = G.S.year - (h.dragonBond.since || G.S.year);
  if (!rng.chance(waited > 120 ? 0.9 : 0.5)) return false;
  const before = G.S.chron.length;
  questDragon(h, rng, 'visit', a.target);
  if (G.S.chron.length > before) return true;
  // 길이 닿지 않는 둥지라면, 닿을 수 있는 다른 드래곤과 인연이 맺힌다
  const b2 = h.dragonBond;
  b2.tries = (b2.tries || 0) + 1;
  if (b2.tries >= 3) { const old = b2.d; (h.dragonAvoid ||= []).push(old); h.dragonBond = null; bindLegend(h, rng); }
  return false;
}

// 목적을 좇는다: 길을 떠났거나 무언가를 했으면 true
function goalQuest(h, rng) {
  const a = goalAim(h, rng); if (!a) return false;
  const before = G.S.chron.length;
  const cf = a.q === 'usurp' ? confrontOf(h, 'r', h.goal.confront?.id) : null;
  if (cf) cf.phase = 'fell';   // 반역이 실패해 처형되면 맞서다 쓰러진 것으로 기록된다
  try {
  if (a.q === 'horde') {
    const w = G.S.hordes?.[a.target]; if (!w || w.gone != null) return false;
    if (sendHero(h, w.region, { kind: 'horde', horde: w.id }, 3, 80)) log('hero', 2, `${J(R.h(h), '이')} ${R.w(w)}${/무리$/.test(w.kind) ? '' : ' 무리'}를 치러 길을 떠났다.`, { x: h.x, y: h.y });
  } else if (a.q === 'seal') questSeal(h, a.target, rng);
  else if (a.q === 'unseal') questUnseal(h, a.target, rng);
  else chooseQuest(h, rng, a.q, a.target ?? null);
  } finally { chainOath(h, before); }
  if (cf) { if (h.alive) { cf.phase = 'execute'; if (G.S.chron.length > before) confrontEnd(h, 'r', cf.id, G.S.nations[h.nation].ruler === h.id ? 'won' : 'fled', cf.edge >= 0 ? 6 : 2); } }
  return !!h.unit || G.S.chron.length > before;
}

// 불멸자를 봉인하러 간다. target: 'i:3' (불멸자·권속) 또는 'h:5' (왕좌를 쥔 타락한 불멸자)
function sealTarget(ref) {
  const S = G.S, [t, id] = [ref[0], +ref.slice(2)];
  if (t === 'h') { const dl = S.heroes[id]; if (!dl || !dl.alive || dl.darkLord == null) return null; const tw = S.towns[S.nations[dl.nation]?.capital]; return { im: S.imms[dl.darkLord], dl, region: tw ? tw.region : G.P.regionOf[Math.floor(dl.y) * G.P.W + Math.floor(dl.x)] }; }
  const im = S.imms[id]; if (!im || ['sealed', 'slain', 'waiting'].includes(im.state)) return null;
  if (im.hero != null && S.heroes[im.hero]?.alive) return sealTarget('h:' + im.hero);
  const region = im.state === 'withdrawn' && im.sanctum ? im.sanctum.region : im.beast != null && S.beasts[im.beast]?.alive ? S.beasts[im.beast].region : im.home;
  return region == null ? null : { im, dl: null, region };
}
function questSeal(h, ref, rng) {
  const T = sealTarget(ref); if (!T) return;
  if (!sendHero(h, T.region, { kind: 'seal', imm: T.im.id, dl: T.dl ? T.dl.id : null }, 30, 70)) return;
  log('hero', 2, `${J(R.h(h), '이')} 불멸자 ${J(R.i(T.im), '을')} 봉인하러 ${placeOf(T.region)}${josa('곳', '로')} 길을 떠났다.`.replace('곳로', '로'), { x: h.x, y: h.y });
}
// 필멸자가 불멸자를 묶으려 한다. 이루면 그 불멸자가 건 저주도 힘을 잃는다
function sealResolve(h, q, rng) {
  const S = G.S, im = S.imms[q.imm];
  if (!im || ['sealed', 'slain'].includes(im.state)) { log('hero', 1, `${J(R.h(h), '이')} 이르렀을 때 ${J(R.i(im), '은')} 이미 그곳에 없었다.`, { x: h.x, y: h.y }); return; }
  const dl = q.dl != null ? S.heroes[q.dl] : null;
  const ward = h.spells.filter(id => S.spells[id].effect === 'ward').length;
  const divineAid = servantAid(h, rng, 'lift');
  const help = Math.min(0.30, partyPower(h, 'lift') + heroItemDuel(h) * 0.01);
  const effort = (tactic(h, 'i') || tactic(h, 'h') ? 0.08 : 0) + (h.stats.mag + h.stats.wis) * 0.012
    + Math.min(3, ward) * 0.12 + (h.legend ? 0.15 : 0) + help + (divineAid ? 0.18 : 0);
  const p = divineSealChance(im, effort, activeImmWounds(im).length, ward > 0 || divineAid || help >= 0.15);
  if (rng.chance(p)) {
    const first = !S.firsts.mortalSeal; S.firsts.mortalSeal = S.firsts.mortalSeal || S.year;
    im.state = 'sealed'; im.sealed = S.year; im.sealedBy = 'h:' + h.id; im.sealTerm = null; im.aid = null;
    h.fame += 8; honor(h, 2);
    log('god', 3, `${J(R.h(h), '이')} ${placeOf(G.P.regionOf[Math.floor(h.y) * G.P.W + Math.floor(h.x) % G.P.W])}에서 불멸자 ${J(R.i(im), '을')} 봉인했다.${first ? ' 필멸자의 손이 불멸자를 묶은 것은 세상이 생긴 뒤 처음이었다.' : ''} `, { x: h.x, y: h.y });
    if (dl && dl.alive) heroDies(dl, `${R.h(h)}의 손에 봉인되었다`);
    if (im.beast != null && S.beasts[im.beast]?.alive) { const b = S.beasts[im.beast]; b.alive = false; b.died = S.year; b.killer = h.id; }
    for (const c of S.curses) if (c.active && c.caster.t === 'i' && c.caster.id === im.id) liftCurse(c, 'h:' + h.id, `${josa(c.name, '은')} 그것을 건 이가 봉인되자 힘을 잃었다.`);
    return;
  }
  if (rng.chance(0.5)) { const how = rng.pick(['돌이 되었다', '재가 되어 흩어졌다', '그림자에 삼켜져 사라졌다']); if (!fallInstead(h, `${R.i(im)}에게 맞서다 ${how}`, rng, heroDies)) heroDies(h, `${R.i(im)}에게 맞서다 ${how}`); }
  else log('hero', 2, `${J(R.h(h), '은')} ${J(R.i(im), '을')} 묶으려 했으나 봉인의 말이 닿지 않았다. 그는 상처를 안고 물러났다.`, { x: h.x, y: h.y });
}

// 봉인을 풀러 간다. 푸는 일은 묶는 일만큼 어렵다: 같은 힘(봉인의 마법·지혜·보물)이 든다
function questUnseal(h, ref, rng) {
  const S = G.S, im = S.imms[+ref.slice(2)]; if (!im || im.state !== 'sealed') return;
  const region = im.sanctum?.region ?? im.home; if (region == null) return;
  if (!sendHero(h, region, { kind: 'unseal', imm: im.id }, 30, 70)) return;
  const means = [h.spells.some(id => S.spells[id].effect === 'ward') ? '봉인의 마법' : null, h.stats.mag + h.stats.wis >= 16 ? '봉인을 읽는 지혜' : null, heroItemDuel(h) > 0 ? '지닌 보물' : null, G.S.mortalStart != null && alignmentDay(S.sky, S.year) >= 0 ? '세 달이 줄지어 선 때' : null].filter(Boolean);
  log('hero', 2, `${J(R.h(h), '이')} 봉인된 ${J(R.i(im), '을')} 풀어 주러 ${placeOf(region)}${josa('곳', '로')} 길을 떠났다. ${means.length ? `품에는 ${means.join('과 ')}${josa(means.at(-1), '이')} 있었다.` : '그에게는 믿을 만한 수단이 없었다.'}`.replace('곳로', '로'), { x: h.x, y: h.y });
}
function unsealResolve(h, q, rng) {
  const S = G.S, im = S.imms[q.imm];
  if (!im || im.state !== 'sealed') { log('hero', 1, `${J(R.h(h), '이')} 이르렀을 때 ${J(R.i(im), '은')} 이미 풀려나 있었다.`, { x: h.x, y: h.y }); return; }
  const ward = h.spells.filter(id => S.spells[id].effect === 'ward').length, align = alignmentDay(S.sky, S.year) >= 0;
  // 봉인하는 일과 같은 값에서 시작한다. 지은 이가 건 봉인은 훨씬 단단하다
  let p = 0.04 + (h.stats.mag + h.stats.wis) * 0.012 + ward * 0.1 + (h.legend ? 0.22 : 0) + partyPower(h, 'lift') + heroItemDuel(h) * 0.01 + (align ? 0.1 : 0) - 0.03;
  if (servantAid(h, rng, 'lift')) p += 0.2;
  if (im.sealedBy === 'creator') p *= 0.4;
  if (rng.chance(clamp(p, 0.02, 0.6))) {
    G.hooks.unseal(im, { t: 'h', id: h.id }, rng);
    if (im.state === 'fallen') { h.fame -= 3; honor(h, -2); log('hero', 2, `${J(R.h(h), '이')} 푼 것은 은혜를 아는 이가 아니라 어둠에 물든 ${J(R.i(im), '이')}었다. 그 뒤의 재앙은 풀어 준 손의 몫이기도 했다.`, { x: h.x, y: h.y }); }
    else if (im.motive && ['help', 'love', 'teach', 'hope'].includes(im.motive)) log('god', 2, `풀려난 ${J(R.i(im), '은')} ${R.h(h)}의 이름을 오래 기억하기로 했다.`, { x: h.x, y: h.y });
    return;
  }
  if (rng.chance(0.5)) { const how = rng.pick(['봉인이 되받아쳐 돌이 되었다', '풀려나던 어둠에 삼켜져 사라졌다', '봉인의 빛에 재가 되어 흩어졌다']); if (!fallInstead(h, `${R.i(im)}의 봉인을 풀다 ${how}`, rng, heroDies)) heroDies(h, `${R.i(im)}의 봉인을 풀다 ${how}`); }
  else log('hero', 2, `${J(R.h(h), '은')} ${J(R.i(im), '의')} 봉인에 손을 댔으나 돌문은 열리지 않았다. 그는 상처를 안고 물러났다.`.replace('의의', '의'), { x: h.x, y: h.y });
}

// 전설의 영웅은 가장 큰 위협부터 노린다
function legendQuest(h, rng) {
  const a = legendAim(h, rng);
  if (a && a.kind === 'horde') {
    const w = G.S.hordes[a.target];
    if (sendHero(h, w.region, { kind: 'horde', horde: w.id }, 3, 80)) { log('hero', 2, `${J(R.h(h), '이')} 일행을 이끌고 ${R.w(w)}${/무리$/.test(w.kind) ? '' : ' 무리'}를 치러 길을 떠났다.`, { x: h.x, y: h.y }); return; }
  } else if (a) {
    chooseQuest(h, rng, a.kind, a.target);
    if (h.unit) return;
  }
  chooseQuest(h, rng);
}

function rulerAct(h, rng) {
  const S = G.S, n = S.nations[h.nation];
  if (!n || n.fallen != null || n.ruler !== h.id) return;
  if (h.stats.mag >= 8 && rng.chance(0.03)) return invent(h, rng);
  if (h.stats.wis >= 7 && GOV[n.gov].rank >= 3 && rng.chance(0.02)) {
    const what = rng.pick(['큰 신전', '높은 성벽', '별을 보는 탑', '왕의 길', '거대한 다리', '도서관', '무덤 언덕']);
    h.fame += 1;
    log('civ', 1, `${R.n(n)}의 ${rulerTitle(n)} ${J(R.h(h), '이')} ${R.t(S.towns[n.capital])}에 ${what}${josa(what, '을')} 세웠다.`);
  }
}

const QUESTS = ['learn', 'hunt', 'explore', 'pilgrim', 'liftcurse', 'found', 'usurp', 'invent', 'curse', 'prophesy', 'hermit', 'bless', 'treasure', 'dragon', 'dragonslay', 'dragonsteal'];
function chooseQuest(h, rng, forced = null, target = null) {
  const S = G.S, n = S.nations[h.nation];
  if (h.exiled && n.fallen != null) { if (rng.chance(0.2)) return heroDies(h, '나라 잃은 땅을 떠돌다 소식이 끊겼다'); }
  const curses = n.fallen == null ? [...cursesOn('nation', n.id), ...n.towns.flatMap(t => cursesOn('region', S.towns[t].region))] : [];
  if (h.destiny && h.destiny.curse != null && S.curses[h.destiny.curse].active) curses.unshift(S.curses[h.destiny.curse]);
  const W = {
    learn: h.stats.mag >= 5 ? (h.role === 'mage' ? 4 : 1) : 0,
    hunt: S.beasts.some(b => b.alive && !b.dormant) ? (h.role === 'hunter' ? 5 : h.stats.str >= 7 ? 2 : 0.3) + (h.destiny?.beast != null ? 10 : 0) : 0,
    explore: h.role === 'adventurer' ? 3 : 0.5,
    pilgrim: S.imms.some(i => i.state === 'withdrawn' || i.state === 'active') ? (['sage', 'priest', 'seer'].includes(h.role) ? 0.25 : 0.05) * (h.stats.wis / 6) : 0,
    liftcurse: curses.length ? (h.role === 'priest' || h.role === 'mage' ? 3 : 0.5) + (h.destiny?.curse != null ? 10 : 0) : 0,
    found: h.stats.amb >= 8 && n.fallen == null && n.stability < 0.55 ? 0.8 : h.exiled ? 1 : 0,
    usurp: h.stats.amb >= 8 && n.fallen == null && n.stability < 0.45 && h.moral.honor < 0.2 ? 1.2 : 0,
    invent: h.stats.mag >= 8 && h.spells.length ? 0.15 / (1 + (h.invented || 0) * 0.7) : 0,
    curse: h.spells.some(id => S.spells[id].effect === 'curse') && n.wars.length && h.moral.mercy < 0.1 ? 2 : 0,
    treasure: treasureTargets().length ? (['adventurer', 'hunter'].includes(h.role) ? 0.5 : 0.08) * (h.stats.amb >= 7 ? 1.5 : 1) : 0,
    bless: n.fallen == null && (h.role === 'priest' || h.spells.some(id => ['heal', 'bounty', 'ward'].includes(S.spells[id].effect))) && h.moral.mercy > 0 ? 0.25 : 0,
    hermit: hermits().length ? (['sage', 'adventurer', 'mage'].includes(h.role) ? 0.06 : 0.01) : 0,
    dragon: aliveDragons().length ? (['sage', 'mage', 'priest', 'seer'].includes(h.role) ? 0.3 : 0.12) * (h.stats.wis >= 7 ? 1.5 : 1) : 0,
    dragonslay: aliveDragons().some(d => dragonEvil(d)) ? (h.legend ? 0.5 : h.fame >= 14 && h.stats.str >= 8 ? 0.15 : 0) : 0,
    dragonsteal: aliveDragons().some(d => dragonEvil(d)) ? (h.role === 'adventurer' && h.stats.amb >= 8 && h.moral.honesty < 0 ? 0.2 : 0.02) : 0,
    prophesy: (h.role === 'seer' ? 0.5 : h.spells.some(id => S.spells[id].effect === 'sight') ? 0.15 : 0) * (S.props.filter(p => p.fulfilled == null && p.failed == null).length < 8 ? 1 : 0),
  };
  const q = forced || rng.wpick(QUESTS, k => W[k] * desireMult(h, k)); if (!q) return;
  switch (q) {
    case 'learn': return questLearn(h, rng);
    case 'hunt': return questHunt(h, rng, target);
    case 'explore': return questExplore(h, rng);
    case 'pilgrim': return questPilgrim(h, rng, target);
    case 'liftcurse': return questLift(h, target != null ? G.S.curses[target] : curses[0], rng);
    case 'found': return questFound(h, rng);
    case 'usurp': return usurp(h, rng);
    case 'invent': return invent(h, rng);
    case 'curse': return heroCurse(h, rng);
    case 'prophesy': return prophesy(h, rng);
    case 'treasure': {
      const tg = treasureTargets().filter(it => target == null || it.id === target); const start = heroStartRegion(h);
      const res = bfs(start, heroSea(h) + 3, 40, c => tg.some(it => itemRegion(it) === c));
      if (!res.found.length) return;
      const it = tg.find(x => itemRegion(x) === res.found[0]);
      const u = spawnUnit('hero', { hero: h.id, nation: h.nation, x: h.x, y: h.y, path: pathTo(res, res.found[0]), speed: 3.5 * heroRelicSpeed(h), quest: { kind: 'treasure', item: it.id } });
      h.unit = u.id;
      log('hero', 2, `${J(R.h(h), '은')} 전설 속의 ${J(R.q(it), '을')} 찾아 길을 떠났다.`, { x: h.x, y: h.y });
      return;
    }
    case 'bless': {
      const S2 = G.S, t = rng.wpick(['peace', 'bounty', 'line', 'shield'], k => ({ peace: 2, bounty: 2, line: n.dynasty ? 1 : 0, shield: 1 })[k]);
      const friends = S2.heroes.filter(x => x.alive && x.nation === h.nation && x !== h && (x.role === 'general' || x.role === 'hunter'));
      if (t === 'shield' && friends.length) { const f = rng.pick(friends); return void castBless('shield', { t: 'h', id: h.id }, { t: 'hero', id: f.id }, rng, `벗 ${R.h(f)}의 앞길을 빌며`); }
      if (t === 'line' && n.dynasty) return void castBless('line', { t: 'h', id: h.id }, { t: 'dynasty', id: n.id, family: n.dynasty }, rng);
      if (t === 'bounty') return void castBless('bounty', { t: 'h', id: h.id }, { t: 'region', id: S2.towns[n.capital].region }, rng);
      return void castBless('peace', { t: 'h', id: h.id }, { t: 'nation', id: n.id }, rng);
    }
    case 'dragon': case 'dragonslay': case 'dragonsteal': return questDragon(h, rng, { dragon: 'visit', dragonslay: 'slay', dragonsteal: 'steal' }[q], target);
    case 'hermit': { const hm = target != null && G.S.heroes[target]?.away === 'hermit' ? G.S.heroes[target] : rng.pick(hermits()); if (!hm) return; if (sendHero(h, hm.hermitRegion, { kind: 'hermit', who: hm.id }, 2, 30)) log('hero', 1, `${J(R.h(h), '은')} 은자 ${R.h(hm)}에 대한 소문을 듣고 길을 떠났다.`); return; }
  }
}

// 드래곤을 찾아간다 (말벗·사냥·도둑질)
function questDragon(h, rng, mode, want = null) {
  const d = dragonFor(h, mode, rng, want); if (!d) return;
  if (!sendHero(h, d.lair, { kind: 'dragon', dragon: d.id, mode }, 6, 70)) return;
  const say = { visit: `${J(R.d(d), '을')} 만나러`, slay: `${J(R.d(d), '을')} 쓰러뜨리러`, steal: `${R.d(d)}의 둥지에서 보물을 훔치러` }[mode];
  log('hero', 2, `${J(R.h(h), '이')} ${say} ${placeOf(d.lair)}로 길을 떠났다.`, { x: h.x, y: h.y });
}

function heroStartRegion(h) { const S = G.S; const t = S.towns[h.home]; return t && t.ruined == null ? t.region : G.P.regionOf[Math.floor(h.y) * G.P.W + Math.floor(h.x)]; }
function heroSea(h) { const n = G.S.nations[h.nation]; return Math.max(seaRange(n), h.spells.some(id => G.S.spells[id].effect === 'travel') ? 6 : 0, heroSeaLuck(h)); }

function sendHero(h, target, quest, extraSea = 0, maxD = 30) {
  const start = heroStartRegion(h);
  const res = bfs(start, heroSea(h) + extraSea, maxD, c => c === target);
  if (!res.dist.has(target)) return false;
  const u = spawnUnit('hero', { hero: h.id, nation: h.nation, x: h.x, y: h.y, path: pathTo(res, target), speed: 3.5 * heroRelicSpeed(h), quest });
  h.unit = u.id; h.quest = quest;
  return true;
}

function questLearn(h, rng) {
  const S = G.S;
  const start = heroStartRegion(h);
  const res = bfs(start, heroSea(h), 18, c => S.sites.some(s => s.region === c && !s.sanctum && s.spells.some(id => !h.spells.includes(id))));
  if (!res.found.length) return;
  const target = res.found[0];
  const site = S.sites.find(s => s.region === target && !s.sanctum);
  const u = spawnUnit('hero', { hero: h.id, nation: h.nation, x: h.x, y: h.y, path: pathTo(res, target), speed: 3.5 * heroRelicSpeed(h), quest: { kind: 'learn', site: site.id } });
  h.unit = u.id;
}

function questHunt(h, rng, wantArg = null) {
  const S = G.S;
  const start = heroStartRegion(h);
  let want = wantArg ?? h.destiny?.beast;
  let res = bfs(start, heroSea(h) + 2, wantArg != null ? 40 : 22, c => S.beasts.some(b => b.alive && !b.dormant && b.region === c && (want == null || b.id === want)));
  if (!res.found.length && wantArg == null && want != null) { want = null; res = bfs(start, heroSea(h) + 2, 22, c => S.beasts.some(b => b.alive && !b.dormant && b.region === c)); }
  if (!res.found.length) return;
  const target = res.found[0];
  const b = S.beasts.find(b => b.alive && !b.dormant && b.region === target && (want == null || b.id === want)) || S.beasts.find(b => b.alive && !b.dormant && b.region === target);
  const u = spawnUnit('hero', { hero: h.id, nation: h.nation, x: h.x, y: h.y, path: pathTo(res, target), speed: 3.5 * heroRelicSpeed(h), quest: { kind: 'hunt', beast: b.id } });
  h.unit = u.id;
  log('hero', 1, `${J(R.h(h), '이')} ${R.b(b)}${josa(b.name, '을')} 쓰러뜨리러 길을 떠났다.`, { x: h.x, y: h.y }, confrontOf(h, 'b', b.id) ? confrontCause(h) : undefined);
}

function questExplore(h, rng) {
  const S = G.S, P = G.P;
  const res = bfs(heroStartRegion(h), heroSea(h) + 1, 16, (c, d) => d >= 6 && P.regions[c].land && S.owner[c] !== h.nation);
  if (!res.found.length) return;
  const target = rng.pick(res.found);
  const u = spawnUnit('hero', { hero: h.id, nation: h.nation, x: h.x, y: h.y, path: pathTo(res, target), speed: 3.5 * heroRelicSpeed(h), quest: { kind: 'explore' } });
  h.unit = u.id;
}

function questPilgrim(h, rng, imId = null) {
  const S = G.S;
  const im = imId != null ? S.imms[imId] : rng.pick(S.imms.filter(i => i.state === 'withdrawn' || (i.state === 'active' && i.home != null)));
  if (!im || !(im.state === 'withdrawn' || (im.state === 'active' && im.home != null))) return;
  if (im.state !== 'active' && !im.sanctum) ensureSanctum(im, rng);
  const target = im.state === 'active' ? im.home : im.sanctum?.region;
  if (target == null) return;
  // 닿을 수 없는 곳: 바다도 얼음도 건너야 한다
  if (!sendHero(h, target, { kind: 'pilgrim', imm: im.id }, 30, 60)) return;
  if (im.state === 'active') log('hero', 2, `${J(R.h(h), '이')} 아직 세상을 거닌다는 불멸자 ${J(R.i(im), '을')} 만나러 ${placeOf(target)}로 떠났다.`, { x: h.x, y: h.y });
  else log('hero', 2, `${J(R.h(h), '이')} 누구도 닿지 못한다는 ${placeOf(target)}의 ${im.sanctum.kind}${josa(im.sanctum.kind, '을')} 찾아 ${J(R.i(im), '을')} 만나러 떠났다.`, { x: h.x, y: h.y });
}

function questLift(h, c, rng) {
  if (!c) return;
  const S = G.S;
  let target = c.target.t === 'region' ? c.target.id : heroStartRegion(h);
  if (c.caster.t === 'i') { const im = S.imms[c.caster.id]; if (im.home != null && G.P.regions[im.home].land) target = im.home; }
  if (!sendHero(h, target, { kind: 'lift', curse: c.id }, 2, 30)) return;
  log('hero', 1, `${J(R.h(h), '이')} ${R.c(c)}${josa(c.name, '을')} 풀 길을 찾아 떠났다.`, { x: h.x, y: h.y });
}

function questFound(h, rng) {
  const S = G.S, n = S.nations[h.nation];
  const P = G.P;
  const start = heroStartRegion(h);
  const res = bfs(start, Math.max(heroSea(h), 2), 14, (c, d) => d >= 4 && roomFor(c) && suit(S.species[h.sp], P.regions[c]) > 0.3);
  if (!res.found.length) return;
  const target = rng.pick(res.found);
  const t = S.towns[h.home];
  const size = t && t.ruined == null ? Math.round(t.pop * 0.2) : 60;
  if (t && t.ruined == null) t.pop -= size;
  const u = spawnUnit('migrants', { nation: h.nation, sp: h.sp, from: h.home, dest: target, x: h.x, y: h.y, path: pathTo(res, target), speed: 2.5, size: Math.max(40, size), founder: h.id });
  h.unit = u.id;
  log('hero', 2, `${J(R.h(h), '이')} 따르는 이들을 이끌고 새 나라를 세우러 ${J(R.n(n), '을')} 떠났다.`, { x: h.x, y: h.y });
}

export function founderArrives(u, rng) {
  const S = G.S, h = S.heroes[u.founder];
  h.unit = null;
  if (!h.alive || G.townAtRegion[u.dest] != null) return false;
  const old = S.nations[u.nation];
  const nn = foundNation(S.species[u.sp], u.dest, { gov: 'kingdom' === old.gov ? 'tribe' : old.gov === 'band' ? 'band' : 'tribe', pop: u.size, parent: old.id, moral: h.moral, tech: old.tech, spells: old.spells, faith: old.faith, silent: true, ruler: h.id });
  h.fame += 3; h.exiled = false;
  const t = S.towns[nn.capital]; h.home = t.id; h.x = t.x; h.y = t.y;
  log('hero', 3, `${J(R.h(h), '이')} ${placeOf(u.dest)}에 ${J(R.n(nn), '을')} 세우고 첫 ${rulerTitle(nn)}${josa(rulerTitle(nn), '이')} 되었다.`, locR(u.dest));
  return true;
}

const isOpenGoal = g => g && g.state === 'open';
function usurp(h, rng) {
  const S = G.S, n = S.nations[h.nation], r = S.heroes[n.ruler];
  if (!r || !r.alive || r === h || successionClaimant(n, h)) return;
  const backing = h.goal?.backing != null && S.heroes[h.goal.backing]?.alive ? 0.08 : 0;
  const p = 0.3 + backing + (h.stats.str + h.stats.cha - r.stats.cha - 5) * 0.04 + (0.45 - n.stability);
  shiftMoral(h.moral, 'honor', -0.2); shiftMoral(h.moral, 'honesty', -0.15);
  if (rng.chance(clamp(p, 0.05, 0.85))) {
    const kill = h.moral.mercy < 0 || rng.chance(0.5);
    h.family = h.family; n.dynasty = null;
    const capital = S.towns[n.capital];
    const place = backing ? R.t(capital) + '에서 ' : '';
    log('hero', 3, `${J(R.h(h), '이')} ${place}${R.n(n)}의 ${rulerTitle(n)} ${J(R.h(r), '을')} ${kill ? '죽이고' : '몰아내고'} 왕좌를 빼앗았다.`, locR(capital.region), backing ? h.goal.backingEntry : h.goal?.deposition != null ? h.goal.entry : undefined);
    const accession = S.chron.length - 1;
    if (kill) rulerSlain(r, `${J(R.h(h), '의')} 손에 죽었다`.replace('의의', '의'));
    else { r.role = 'adventurer'; r.exiled = true; }
    setRuler(n, h); h.exiled = false; h.fame += 3;
    onRestored(h, n, accession);
    if (!kill) onDeposed(r, n, accession);
    n.stability = Math.max(0, n.stability - 0.15);
    shiftMoral(n.moral, 'honor', -0.05);
  } else {
    log('hero', 2, `${J(R.h(h), '이')} 왕좌를 노렸으나 실패했다.`);
    if (h.goal?.kind === 'throne' && isOpenGoal(h.goal)) { h.goal.fell = true; h.fame = Math.max(h.fame, 3); }
    heroDies(h, '반역죄로 처형되었다');
  }
}

function spellName(eff, rng) {
  const w = rng.pick(SPELL_WORDS[eff]);
  return rng.chance(0.5) ? `${rng.pick(ADJS)} ${w}` : `${rng.pick(['별', '피', '바람', '그림자', '달', '뿌리', '불', '물', '뼈', '꿈', '심장'])}의 ${w}`;
}

function invent(h, rng) {
  const S = G.S, n = S.nations[h.nation];
  const m = h.moral;
  const eff = rng.wpick(Object.keys(EFFECTS), e => ({ heal: 1 + m.mercy, war: 1 - m.mercy, ward: 1, bounty: 1 + m.mercy * 0.5, weather: 0.6, life: 0.6, sight: h.stats.wis / 6, curse: Math.max(0, -m.mercy - m.honor) * 1.5, travel: 0.7, beast: 0.4, shape: h.stats.mag >= 9 ? 0.5 : 0, summon: h.stats.mag >= 9 ? 0.4 : 0 })[e]);
  const sp = makeSpell({ t: 'h', id: h.id }, eff, rng, spellName(eff, rng));
  heroLearn(h, sp.id, true); h.invented = (h.invented || 0) + 1; h.fame += h.invented <= 3 ? 2 : 0;
  if (n.fallen == null) learnSpell(n, sp.id, `${R.h(h)}에게서`);
  log('magic', h.invented <= 2 ? 2 : 1, `${R.n(n)}의 ${J(R.h(h), '이')} 새로운 마법 ${R.m(sp)}(${sp.native}, ${EFFECTS[eff]})${josa(sp.name, '을')}` + ' 만들어 냈다.', { x: h.x, y: h.y });
  if (eff === 'summon') { if (rng.chance(0.3)) miscastMonster(h, heroStartRegion(h), rng); else summonLife(h, rng); }
  if (eff === 'shape') shapeByHero(h, rng);
}

function summonLife(h, rng) {
  const S = G.S, P = G.P, rid = heroStartRegion(h), r = P.regions[rid];
  const s = makeSpecies({ habitat: 'land', diet: rng.pick(['grazer', 'hunter', 'omni']), size: rng.range(0.1, 0.7), tmin: r.temp - 15, tmax: r.temp + 15, magic: 0.6, intel: rng.range(0.1, 0.4), origin: { type: 'magic', byHero: h.id }, home: rid, notable: true, fly: rng.chance(0.25) }, rng);
  const nm = nameFrom(S.langs[S.nations[h.nation].lang], rng, [rng.pick(ADJS), rng.pick(['짐승', '새', '아이', '그림자'])]);
  s.names.push({ lang: S.nations[h.nation].lang, ...nm, by: 'h:' + h.id, year: S.year });
  for (const x of [rid, ...r.nbLand]) if (suit(s, P.regions[x]) > 0.1) seedPop(s, x, 10);
  h.fame += 2;
  log('magic', 3, `${J(R.h(h), '이')} 마법으로 진흙과 숨결을 엮어 새 생명 ${J(R.s(s), '을')} 빚었다. 필멸자가 처음으로 불멸자의 일을 흉내 낸 날이었다.`.replace('처음으로 ', S.firsts.mortalSummon ? '' : '처음으로 '), locR(rid));
  S.firsts.mortalSummon = S.firsts.mortalSummon || S.year;
}

function shapeByHero(h, rng) {
  const S = G.S, P = G.P, rid = heroStartRegion(h), r = P.regions[rid];
  const e = { type: 'raise', cell: r.cell, r: 0.06, amt: 0.3, regions: [rid, ...r.nbLand] };
  S.edits.push(e); applyEdit(P, e); G.flags.terrain = true;
  log('magic', 3, `${J(R.h(h), '이')} 땅에 손을 얹자 ${placeOf(rid)}에 언덕이 솟아올랐다.`, locR(rid));
}

function heroCurse(h, rng) {
  const S = G.S, n = S.nations[h.nation];
  const e = S.nations[rng.pick(n.wars)]; if (!e || e.fallen != null) return;
  const tpl = pickCurseFor('dark', rng, rng.pick(['nation', 'dynasty', 'region', 'hero']));
  const foe = S.heroes[e.ruler];
  if (tpl.target === 'hero' && (!foe || !foe.alive)) return;
  let target = tpl.target === 'hero' ? { t: 'hero', id: foe.id } : tpl.target === 'nation' ? { t: 'nation', id: e.id } : tpl.target === 'dynasty' ? { t: 'dynasty', id: e.id, family: S.heroes[e.ruler]?.family || e.name } : { t: 'region', id: S.towns[e.capital].region };
  shiftMoral(h.moral, 'mercy', -0.15); h.fame += 1;
  castCurse(tpl.key, { t: 'h', id: h.id }, target, rng, `${J(R.n(e), '을')} 미워하여`);
}

function prophesy(h, rng) {
  const S = G.S, n = S.nations[h.nation];
  const ns = aliveNations();
  const r = rng.next();
  if (r < 0.4 && ns.length > 1) makeProphecy('fall', { t: 'h', id: h.id }, { nation: rng.pick(ns.filter(x => x.id !== n.id) || ns).id, after: rng.int(1, 8) * 25 }, rng);
  else if (r < 0.7) {
    const curses = S.curses.filter(c => c.active), beasts = S.beasts.filter(b => b.alive);
    if (!curses.length && !beasts.length) return;
    const useC = curses.length && (!beasts.length || rng.chance(0.5));
    makeProphecy('chosen', { t: 'h', id: h.id }, { curse: useC ? rng.pick(curses).id : null, beast: useC ? null : rng.pick(beasts).id, sp: n.sp }, rng);
  } else makeProphecy('rise', { t: 'h', id: h.id }, { sp: rng.pick(S.species.filter(s => s.sentient && s.extinct == null)).id, after: rng.int(1, 6) * 30 }, rng);
  h.fame += 1;
}

// ── 다달이: 영웅의 걸음 ─────────────────────
export function heroesMonth(rng) {
  const S = G.S;
  for (const u of S.units) {
    if (u.done) continue;
    if (u.type === 'hero') {
      const h = S.heroes[u.hero];
      if (!h.alive) { u.done = true; continue; }
      const arrived = moveUnit(u); h.x = u.x; h.y = u.y;
      if (h.party) for (const c of partyOf(h)) { c.x = h.x; c.y = h.y; }
      if (arrived) { u.done = true; h.unit = null; if (u.quest.kind !== 'return') { questing = h.id; try { resolve(h, u, rng); } finally { questing = null; } } }
    } else if (u.type === 'beast') {
      const b = S.beasts[u.beast];
      if (!b.alive) { u.done = true; continue; }
      const arrived = moveUnit(u); b.x = u.x; b.y = u.y;
      if (arrived) { u.done = true; raid(b, S.towns[u.town], rng); }
    }
  }
  for (const h of S.heroes) {
    const g = h.goal;
    if (!h.alive || g?.kind !== 'heal' || g.state !== 'open' || h.unit != null ||
        S.year >= g.until || !healingRemedy(h)) continue;
    if (!treatPatient(h) && !h.ctrl && h.companionOf == null) goHome(h);
  }
}

function goHome(h) {
  const S = G.S;
  const g = h.goal;
  const delivering = g?.kind === 'heal' && g.state === 'open' && S.year < g.until && !!healingRemedy(h);
  const t = S.towns[delivering ? g.patientTown ?? h.home : h.home];
  const here = G.P.regionOf[Math.floor(h.y) * G.P.W + (Math.floor(h.x) % G.P.W)];
  if (!t || t.ruined != null) return;
  const res = bfs(here, 40, 60, c => c === t.region);
  if (!res.dist.has(t.region)) { if (!delivering) { h.x = t.x; h.y = t.y; } return; }
  const path = pathTo(res, t.region);
  if (!path.length) { h.x = t.x; h.y = t.y; }   // 같은 지역 안이면 곧바로 마을에 닿는다(길이 비어 있어 제자리에서 맴돌던 문제)
  const u = spawnUnit('hero', { hero: h.id, nation: h.nation, x: h.x, y: h.y, path, tx: t.x, ty: t.y, speed: 4 * heroRelicSpeed(h), quest: { kind: 'return' } });
  h.unit = u.id;
  if (delivering && g.returnEntry == null) {
    const remedy = pinHealingRemedy(h, S.chron.length, true);
    log('hero', 1, J(R.h(h), '은') + ' 병든 ' + g.rel + ' ' + J(g.who, '을') +
      ' 치료하러 ' + R.t(t) + '까지 길을 나섰다.', { x: h.x, y: h.y },
      remedy ?? (g.decision?.phase === 'done' ? g.decision.last : g.entry));
    g.returnEntry = S.chron.length - 1;
    S.chron[g.returnEntry].oath = { hero: h.id, root: S.chron[g.entry]?.oath?.root ?? g.entry, returnedRoad: true };
  }
}

function resolve(h, u, rng) {
  const before = G.S.chron.length;
  const q = u.quest, key = q.kind === 'dragon' && q.mode === 'slay' ? { t: 'd', id: q.dragon } : q.kind === 'horde' ? { t: 'w', id: q.horde } : q.kind === 'lift' ? { t: 'c', id: q.curse } : q.kind === 'seal' ? (q.dl != null ? { t: 'h', id: q.dl } : { t: 'i', id: q.imm }) : null;
  const c = key && confrontOf(h, key.t, key.id), losses = c && key.t === 'w' ? G.S.hordes[key.id]?.losses : 0;
  if (c) c.phase = 'fell';   // 이 길에서 쓰러지면 맞서다 쓰러진 것으로 기록된다
  try { resolveQuest(h, u, rng); } finally { chainOath(h, before); }
  if (!c || !h.alive) return;
  c.phase = 'execute';
  const gone = !targetLive({ t: key.t, id: key.id });
  confrontEnd(h, key.t, key.id, gone ? 'won' : key.t === 'w' && G.S.hordes[key.id]?.losses > losses ? 'part' : 'fled', c.edge >= 0 ? 6 : 2);
}
function resolveQuest(h, u, rng) {
  const S = G.S, q = u.quest;
  switch (q.kind) {
    case 'learn': {
      const site = S.sites[q.site];
      const sid = site.spells.find(id => !h.spells.includes(id));
      if (sid != null && rng.chance(0.3 + h.stats.mag * 0.06) && heroLearn(h, sid)) {
        h.fame += 1;
        const n = S.nations[h.nation];
        log('magic', 2, `${J(R.h(h), '이')} ${R.x(site)}에서 ${R.m(S.spells[sid])}${josa(S.spells[sid].name, '을')} 깨우쳤다.`, { x: h.x, y: h.y });
        if (n.fallen == null && !n.spells.includes(sid)) learnSpell(n, sid, `${R.h(h)}의 가르침으로`);
      } else log('hero', 0, `${J(R.h(h), '은')} ${R.x(site)}의 마법을 끝내 읽어내지 못했다.`);
      break;
    }
    case 'hunt': {
      const b = S.beasts[q.beast];
      if (!b.alive) break;
      duel(h, b, rng);
      break;
    }
    case 'horde': { if (G.hooks.heroAssault) G.hooks.heroAssault(h, q.horde, rng); break; }
    case 'seal': sealResolve(h, q, rng); break;
    case 'unseal': unsealResolve(h, q, rng); break;
    case 'dragon': meetDragon(h, G.S.dragons[q.dragon], q.mode, rng); break;
    case 'travel':
    case 'explore': {
      if (q.kind === 'travel' && q.label) log('hero', 2, `${J(R.h(h), '이')} ${q.label}에 이르렀다.`, { x: h.x, y: h.y });
      const rid = G.P.regionOf[Math.floor(h.y) * G.P.W + Math.floor(h.x) % G.P.W];
      const n = S.nations[h.nation];
      let named = 0;
      for (const f of G.P.regions[rid].feats) {
        const res = nameFeature(f, n.lang, 'h:' + h.id, rng);
        if (res && res.first) { named++; log('name', 2, `탐험가 ${J(R.h(h), '이')} 누구도 가 본 적 없는 땅에 이르러 「${res.entry.name}」(${res.entry.meaning})${josa(res.entry.name, '이라')} 이름 붙였다. → ${R.f(f)}`, { x: h.x, y: h.y }); }
      }
      const o = S.owner[rid];
      if (o >= 0 && o !== n.id && !n.contact[o]) { n.contact[o] = S.nations[o].contact[n.id] = S.year; log('hero', 1, `${J(R.h(h), '은')} 먼 땅에서 ${R.n(S.nations[o])}의 사람들을 만나고 돌아왔다.`); }
      h.fame += named ? 1 : 0;
      discoverHidden(h, rid);
      break;
    }
    case 'pilgrim': return meetImmortal(h, S.imms[q.imm], rng);
    case 'treasure': seekTreasure(h, S.items[q.item], rng); break;
    case 'hermit': { const hm = S.heroes[q.who]; if (hm.away === 'hermit') meetHermit(h, hm, rng); else log('hero', 1, `${J(R.h(h), '이')} 찾아간 오두막은 비어 있었다.`); break; }
    case 'lift': {
      const c = S.curses[q.curse];
      if (!c.active) break;
      let p = (tactic(h, 'c') ? 0.06 : 0) + 0.12 + h.stats.mag * 0.03 + h.stats.wis * 0.02 + h.spells.filter(id => ['heal', 'ward', 'sight'].includes(S.spells[id].effect)).length * 0.08 + (h.destiny?.curse === c.id ? 0.5 : 0) + partyPower(h, 'lift');
      if (servantAid(h, rng, 'lift')) p += 0.3;
      if (rng.chance(clamp(p, 0, 0.9))) {
        h.fame += 3; h.epithet = h.epithet || '저주를 푼 자';
        liftCurse(c, 'h:' + h.id, `${josa(c.name, '은') === '은' ? '은' : '는'} ${R.h(h)}의 손으로 마침내 풀렸다.`);
        if (h.destiny?.prop != null && S.props[h.destiny.prop].fulfilled == null) fulfill(S.props[h.destiny.prop], `${J(R.h(h), '이')} 정말로 저주를 풀었다.`);
      } else if (rng.chance(0.3) && !(h.legend && c.caster.t === 'h')) { heroDies(h, h.legend ? `불멸자가 건 ${R.c(c)}에 맞서다 목숨을 빼앗겼다` : `${R.c(c)}의 힘에 삼켜졌다`); return; }
      else log('hero', 1, `${J(R.h(h), '은')} ${R.c(c)}${josa(c.name, '을')} 풀지 못하고 돌아섰다.`);
      break;
    }
  }
  if (h.alive) goHome(h);
}

function duel(h, b, rng) {
  const S = G.S;
  itemBattle(h, rng, R.b(b));
  const conf = confrontOf(h, 'b', b.id);
  const hp = (servantAid(h, rng, 'duel') ? 9 : 0) + heroBlessDuel(h) + heroItemDuel(h) + h.stats.str * 1.3 + h.stats.mag * 0.8 + h.spells.filter(id => S.spells[id].effect === 'war').length * 2 + (h.destiny?.beast === b.id ? 6 : 0) + partyPower(h, 'duel') + (conf?.option === 'means' ? 3 : 0) + rng.range(0, 9);
  const bp = divineBeastPower(b, S.imms[b.fallenImm]) + rng.range(0, 9);
  if (hp > bp) {
    b.alive = false; b.died = S.year; b.killer = h.id;
    h.fame += 4; h.epithet = h.epithet || `${b.title}${josa(b.title, '을')} 벤 자`;
    log('hero', 3, `${J(R.h(h), '이')} ${placeOf(b.region)}에서 ${R.b(b)}${josa(b.name, '을')} 쓰러뜨렸다. 오래도록 노래로 불릴 싸움이었다.`, { x: h.x, y: h.y }, conf ? confrontCause(h) : undefined);
    relicFromBeast(h, b, rng);
    if (conf) confrontEnd(h, 'b', b.id, 'won', hp - bp);
    if (h.destiny?.prop != null && S.props[h.destiny.prop].fulfilled == null) fulfill(S.props[h.destiny.prop], `${J(R.h(h), '이')} 예언대로 괴수를 쓰러뜨렸다.`);
  } else if (rng.chance(0.65)) {
    if (conf) confrontFall(h);
    h.diedTo = { t: 'b', id: b.id };
    if (!fallInstead(h, `${R.b(b)}에게 맞서다 쓰러졌다`, rng, heroDies)) heroDies(h, `${R.b(b)}에게 맞서다 쓰러졌다`);
    else if (conf && h.alive) confrontEnd(h, 'b', b.id, 'fled', hp - bp);
    if (h.alive) h.diedTo = null;
  } else {
    log('hero', 1, `${J(R.h(h), '은')} ${R.b(b)}에게 패하고 간신히 살아 도망쳤다.`, { x: h.x, y: h.y }, conf ? confrontCause(h) : undefined);
    if (conf) confrontEnd(h, 'b', b.id, 'fled', hp - bp);
  }
}

// 은거한 불멸자를 만나다: 불멸자는 손대지 않고, 말과 우정만 나눈다
function meetImmortal(h, im, rng) {
  // 이미 지워졌거나 봉인된 불멸자는 만날 수 없다 (길을 떠난 사이에 일이 벌어졌을 때)
  if (im.state === 'slain' || im.state === 'sealed') {
    log('hero', 1, `${J(R.h(h), '이')} 이르렀을 때 ${J(R.i(im), '은')} ${im.state === 'slain' ? '이미 세상에서 사라지고 없었다' : '봉인되어 어떤 말도 닿지 않았다'}.`, { x: h.x, y: h.y });
    goHome(h); return;
  }
  if (im.state !== 'active' && !im.sanctum) ensureSanctum(im, rng);
  if (desireMeet(h, im, rng)) return;
  const S = G.S, sp = S.species[h.sp];
  const guard = S.imms.find(x => x.tier === 1 && x.lord === im.id && x.state === 'withdrawn');
  let p = (im.state === 'active' ? 0.45 : 0) + (servantAid(h, rng, 'pilgrim') ? 0.3 : 0) - 0.05 + h.stats.wis * 0.03 + h.stats.mag * 0.015 + (im.friends.includes(sp.id) ? 0.2 : 0) + (h.role === 'priest' ? 0.1 : 0);
  if (guard) p -= 0.08;
  if (!rng.chance(clamp(p, 0.05, 0.8))) {
    if (im.state === 'active') { log('hero', 1, `${J(R.h(h), '은')} 불멸자의 발자취만 보고 돌아섰다.`); goHome(h); return; }
    if (rng.chance(0.4)) heroDies(h, `${im.sanctum.kind}${josa(im.sanctum.kind, '로')} 가는 길의 시련을 넘지 못했다`);
    else { log('hero', 1, `${J(R.h(h), '은')} ${im.sanctum.kind}의 문턱에서 길을 잃고 빈손으로 돌아섰다.${guard ? ` 문을 지키던 ${J(R.i(guard), '이')} 그를 돌려보냈다.` : ''}`); goHome(h); }
    return;
  }
  im.visitors.push(h.id); h.fame += 3;
  const tpr = im.temper;
  const opts = [
    ['friend', im.moral > -0.2 ? 3 : 0.5],
    ['wisdom', 2],
    ['story', 2],
    ['prophecy', ['fate', 'star', 'time', 'dream', 'wisdom'].includes(im.domain) ? 1.2 : 0.3],
    ['cold', tpr === 'calm' || tpr === 'stern' ? 1.2 : 0.5],
    ['doom', tpr === 'cruel' ? 1 : 0],
  ];
  const k = rng.wpick(opts, x => x[1])[0];
  log('hero', 3, im.state === 'active' ? `${J(R.h(h), '이')} 마침내 길 위에서 ${J(R.i(im), '을')} 마주했다.` : `시련을 모두 넘어선 ${J(R.h(h), '이')} 마침내 ${im.sanctum.kind}에서 ${J(R.i(im), '을')} 마주했다.${guard ? ` 문을 지키던 ${J(R.i(guard), '도')} 길을 열어 주었다.`.replace('도도', '도') : ''}`, { x: h.x, y: h.y });
  switch (k) {
    case 'friend':
      if (!im.friends.includes(sp.id)) {
        im.friends.push(sp.id);
        log('god', 3, `${J(R.i(im), '은')} 오랜 침묵을 깨고 ${J(R.h(h), '과')} 밤새 이야기를 나누었다. 그날 이후 ${J(R.i(im), '과')} ${R.s(sp)} 사이에는 조용한 우정이 이어졌다. 그래도 ${J(R.i(im), '은')} 그들의 일에 손을 대지는 않았다.`);
      } else log('god', 2, `${J(R.i(im), '은')} 오랜 벗인 ${R.s(sp)}의 아이를 반갑게 맞고, 옛이야기를 들려주었다.`);
      h.stats.wis = Math.max(h.stats.wis, Math.min(10, h.stats.wis + 1));
      break;
    case 'wisdom':
      h.stats.wis = Math.max(h.stats.wis, Math.min(10, h.stats.wis + 2)); h.epithet = h.epithet || '불멸자를 만난 자';
      log('god', 2, `${J(R.i(im), '은')} 아무것도 주지 않았다. 다만 한 가지 물음을 남겼고, ${J(R.h(h), '은')} 남은 생 동안 그 답을 찾았다.`);
      break;
    case 'story': {
      const bonds = Object.entries(im.bonds).filter(([, b]) => b);
      if (bonds.length) {
        const [oid, b] = rng.pick(bonds); const o = S.imms[oid];
        const say = { ally: '오랜 맹우', rival: '마음이 맞지 않는 이', enemy: '결코 용서하지 못할 숙적', lord: '섬기는 주인', vassal: '거느린 권속', sibling: '같은 근원에서 나온 형제', creator: '자신을 빚은 이' }[b] || '아는 이';
        log('god', 2, `${J(R.i(im), '은')} ${J(R.h(h), '에게')} 하늘 위의 일을 들려주었다. ${J(R.i(o), '은')} 그에게 ${say}${josa(say, '이라')}고. 그렇게 필멸자들은 불멸자들 사이의 일을 처음으로 알게 되었다.`.replace('처음으로 ', S.firsts.pantheonKnown ? '' : '처음으로 '));
        S.firsts.pantheonKnown = S.firsts.pantheonKnown || S.year;
      } else log('god', 2, `${J(R.i(im), '은')} 세상이 처음 생겨나던 때의 이야기를 들려주었다.`);
      break;
    }
    case 'prophecy': {
      const curses = S.curses.filter(c => c.active), beasts = S.beasts.filter(b => b.alive);
      if (curses.length || beasts.length) {
        const useC = curses.length && (!beasts.length || rng.chance(0.5));
        makeProphecy('chosen', { t: 'i', id: im.id }, { curse: useC ? rng.pick(curses).id : null, beast: useC ? null : rng.pick(beasts).id, sp: sp.id }, rng);
      }
      break;
    }
    case 'cold':
      log('god', 2, `${J(R.i(im), '은')} ${J(R.h(h), '을')} 내려다보기만 할 뿐, 한마디도 하지 않았다. ${J(R.h(h), '은')} 그 침묵을 안고 돌아왔다.`);
      break;
    case 'doom':
      log('god', 3, `${J(R.i(im), '은')} 감히 찾아온 ${J(R.h(h), '을')} 돌로 바꾸어 문 앞에 세워 두었다.`);
      heroDies(h, `${R.i(im)}의 눈길에 돌이 되었다`);
      return;
  }
  goHome(h);
}

// ── 괴수 ─────────────────────────────
function beastsYear(rng) {
  const S = G.S, P = G.P;
  for (const b of S.beasts) {
    if (!b.alive || b.dormant) continue;
    if (S.units.some(u => u.type === 'beast' && u.beast === b.id && !u.done)) continue;
    if (!rng.chance(0.07)) continue;
    const res = bfs(b.region, b.sea ? 99 : 1, 4, c => G.townAtRegion[c] != null);
    if (!res.found.length) continue;
    const target = rng.pick(res.found), t = S.towns[G.townAtRegion[target]];
    spawnUnit('beast', { beast: b.id, town: t.id, x: b.x, y: b.y, path: pathTo(res, target), tx: t.x, ty: t.y, speed: 5 });
  }
  // 잠들지 못하는 죽은 자
  for (const c of S.curses) {
    if (!c.active || c.key !== 'restless' || !rng.chance(0.01)) continue;
    if (S.beasts.some(b => b.alive && b.curse === c.id)) continue;
    const r = P.regions[c.target.id];
    const b = makeMonster({ region: r.id, hab: 'ruin', only: ['ruin'], creator: { t: 'c', id: c.id }, origin: 'curse' }, rng); b.curse = c.id;
    log('myth', 2, `${R.c(c)}의 땅에서 ${J(R.b(b), '이')} 무덤을 헤치고 일어났다.`, { x: r.x, y: r.y });
  }
}

function raid(b, t, rng) {
  const S = G.S;
  if (!t || t.ruined != null) return;
  b.region = t.region; b.lastRaid = { n: t.nation, y: S.year };
  const def = t.pop * 0.01 * (1 + 0.15 * spellPow(S.nations[t.nation], 'ward')) * (t.walls ? 1.5 : 1);
  if (def > divineBeastPower(b, S.imms[b.fallenImm]) * 3 && rng.chance(b.fallenImm == null ? 0.15 : 0.035)) {
    b.alive = false; b.died = S.year;
    log('war', 2, `${R.t(t)}의 사람들이 힘을 모아 ${R.b(b)}${josa(b.name, '을')} 쓰러뜨렸다.`, { x: t.x, y: t.y });
    return;
  }
  const loss = rng.range(0.1, 0.35);
  t.pop *= 1 - loss; b.kills++;
  if (t.pop < 40 && rng.chance(0.5)) { t.ruinWhy = `${R.b(b)}에게 짓밟혀 사라졌다`; G.hooks.ruinTown(t, `${J(R.b(b), '이')} ${J(R.t(t), '을')} 완전히 짓밟았다. 살아남은 이들은 흩어졌고, 무너진 돌담만 남았다.`); return; }
  log('war', 2, `${J(R.b(b), '이')} ${R.t(t)}${josa(t.name, '을')} 덮쳤다. 사람들의 ${Math.round(loss * 100)}분의 1이 넘게 목숨을 잃었다.`.replace(/(\d+)분의 1이 넘게/, (m, p) => `${Math.round(100 / p)}분의 1이`), { x: t.x, y: t.y });
}

// 예언의 아이
export function chosenOne(p, rng) {
  const S = G.S;
  let ns = aliveNations().filter(n => GOV[n.gov].rank >= 1);
  if (p.data.sp != null && ns.some(n => n.sp === p.data.sp)) ns = ns.filter(n => n.sp === p.data.sp);
  if (!ns.length) return;
  const n = rng.pick(ns);
  const role = p.data.beast != null ? 'hunter' : p.data.curse != null ? 'priest' : 'general';
  const h = makeHero(n, { role, age: 0, boost: 2, epithet: '별의 아이', chosen: true, destiny: { prop: p.id, curse: p.data.curse, beast: p.data.beast } });
  h.fame = 3;
  p.data.child = h.id;
  log('myth', 3, `세 달이 한 줄로 선 그해, ${R.n(n)}에서 이마에 별 모양 점을 지닌 아이 ${J(R.h(h), '이')} 태어났다. 사람들은 ${R.p(p)}을 떠올렸다.`, { x: h.x, y: h.y });
  p.data.born = S.year;
  if (p.data.curse == null && p.data.beast == null) fulfill(p, '');
}

export function riseLowly(p, rng) {
  const S = G.S;
  const ns = aliveNations().filter(n => n.sp === p.data.sp).sort((a, b) => b.pop - a.pop);
  if (!ns.length) return fail(p, '그 종족에게는 오를 왕좌가 남아 있지 않았다.');
  const n = ns[0];
  const h = makeHero(n, { role: 'general', boost: 2, epithet: rng.pick(['양치기 왕', '대장장이 왕', '노예에서 일어난 자', '거지 왕']) });
  h.stats.amb = 10; h.stats.cha = Math.max(h.stats.cha, 9);
  log('myth', 2, `${R.n(n)}의 가장 낮은 곳에서 ${J(R.h(h), '이')} 사람들을 모으기 시작했다.`, { x: h.x, y: h.y });
  const r = S.heroes[n.ruler];
  if (r && r.alive) rulerSlain(r, '민중에게 왕좌를 내주었다');
  setRuler(n, h); n.dynasty = h.family;
  fulfill(p, `${J(R.h(h), '이')} ${R.n(n)}의 ${rulerTitle(n)}${josa(rulerTitle(n), '이')} 되었다.`);
}

export { heroDeed };

// ── AI(또는 놀이하는 이)가 영웅에게 길을 정해 준다. 결과는 세계의 규칙대로 정해진다 ──
const plainText = t => String(t).replace(/\{\{\w:[\w]+\|([^}]*)\}\}/g, '$1');
export const HERO_ORDERS = { travel: '정한 곳으로 길 떠나기 (target g:지역 번호)', horde: '몬스터 무리 치기 (target w:무리)', hunt: '괴수 사냥 (target b:괴수)', pilgrim: '불멸자를 찾아감 (target i:불멸자)', treasure: '보물 찾기 (target q:보물)', learn: '마법을 배우러 감', explore: '먼 땅 탐험', liftcurse: '저주 풀기 (target c:저주, 없으면 나라에 걸린 것)', found: '새 나라를 세우러 떠남', usurp: '왕좌를 노림', invent: '새 마법 만들기', curse: '적국에 저주', bless: '축복 내리기', prophesy: '예언', dragon: '드래곤을 찾아가 말벗이 됨 (target d:드래곤)', dragonslay: '드래곤을 쓰러뜨리러 감 (target d:)', dragonsteal: '드래곤의 보물을 훔치러 감 (target d:)', hermit: '은자를 찾아감', seal: '불멸자 봉인 (target i:불멸자 또는 h:타락한 불멸자)', withdraw: '세상을 떠나 숨어 삶' };
export function heroOrder(h, kind, target, rng) {
  if (!h.alive) return '이미 세상에 없다';
  if (h.unit) return '이미 길 위에 있다. 돌아온 뒤 다시 명하라';
  if (kind === 'withdraw') { G.hooks.goAway(h, 'hermit', false); return h.alive ? '군주는 나라를 두고 떠날 수 없다' : '세상을 떠나 숨었다'; }
  if (kind === 'travel') {
    if (target == null || !G.P.regions[target]) return '갈 곳이 없다';
    const ok = sendHero(h, target, { kind: 'travel', label: placeOf(target) }, 4, 90);
    if (ok) log('hero', 1, `${J(R.h(h), '이')} ${placeOf(target)}${josa(plainText(placeOf(target)), '을')} 향해 길을 떠났다.`, { x: h.x, y: h.y });
    return ok ? '길을 떠났다' : '그곳까지 갈 길이 없다 (바다를 건널 배가 없거나 너무 멀다)';
  }
  if (kind === 'horde') {
    const w = G.S.hordes?.[target]; if (!w || w.gone != null) return '그 무리는 이미 없다';
    const ok = sendHero(h, w.region, { kind: 'horde', horde: w.id }, 3, 80);
    if (ok) log('hero', 2, `${J(R.h(h), '이')} ${R.w(w)}${/무리$/.test(w.kind) ? '' : ' 무리'}를 치러 길을 떠났다.`, { x: h.x, y: h.y });
    return ok ? '길을 떠났다' : '그곳까지 갈 길이 없다';
  }
  if (kind === 'seal') {
    if (!target || !sealTarget(String(target))) return '봉인할 불멸자가 없다 (i:불멸자 또는 h:타락한 불멸자)';
    questSeal(h, String(target), rng);
    return h.unit ? '길을 떠났다' : '그곳까지 갈 길이 없다';
  }
  if (!HERO_ORDERS[kind]) return '모르는 명령: ' + kind;
  const before = G.S.chron.length;
  chooseQuest(h, rng, kind, target);
  return h.unit ? '길을 떠났다' : G.S.chron.length > before ? '행동했다 (연대기를 보라)' : '지금은 할 수 없다 (대상이 없거나 닿을 수 없다)';
}
