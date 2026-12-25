// 문명: 정착지, 나라, 신앙, 선악, 외교, 전쟁, 기술, 마법 습득
import { G } from './state.js';
import { log, R, J, placeOf, locR, nameFeature, featLabel, natName, spName, lastAbout, causeFromText } from './chron.js';
import { makeLanguage, deriveLanguage, nameFrom, conceptsFor, lex, josa, makeWord, styleForDomain } from './lang.js';
import { TECHS, TECH, GOV, townKind, EFFECTS, DOMAIN, techTier, eraName, TECH_ERAS } from './data.js';
import { applyTechCollapse, recordTechShock, recordTechRecovery } from './techCollapse.js';
import { suit, deriveLifespan, hybridize } from './life.js';
import { regionFertMult, nationCurseMods, castCurse, pickCurseFor } from './mystic.js';
import { makeHero, heroDies, rulerTitle } from './heroes.js';
import { BOND } from './gods.js';
import { warBegan, warBattle, warEnded, onNationFall } from './sagas.js';
import { pickArch, archOf, archFeud, landAffinity, customsOf, archForm, likeOf, likePrefix } from './races.js';
import { heroBaseStat, returnRoyalTreasures, onCapitalTaken, onNationGone, covet, covetWeight } from './treasure.js';
import { epochMod } from './epochs.js';
import { conquestDrive } from './desires.js';
import { tyrantAggr, tyrantOf } from './tyrants.js';
import { regionFood, harvest, climateZone, gameFill, fishFill } from './food.js';
import { nationSiteMods } from './mysteries.js';
import { imperialSuccessionYear, successionLevy, successionCharter, successionClaimant } from './imperialSuccession.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const alive = () => G.S.nations.filter(n => n.fallen == null);
export const liveTowns = () => G.S.towns.filter(t => t.ruined == null);

// ── 선악 ─────────────────────────────
export const FACETS = { mercy: ['자비로운', '잔인한'], honesty: ['정직한', '기만적인'], tolerance: ['관대한', '배타적인'], honor: ['명예로운', '비열한'] };
export const moralScore = m => (m.mercy + m.honesty + m.tolerance + m.honor) / 4;
// 어른이 된 영웅만 반란을 이끌고 군대를 이끈다 (아이 군주는 싸움터에 나가지 않는다)
const grown = h => !!h && G.S.year - h.born >= (h.adult ?? 16);

export function moralLabel(m) {
  const s = moralScore(m);
  return s >= 0.55 ? '성스러운' : s >= 0.28 ? '선한' : s >= 0.1 ? '온건한' : s > -0.1 ? '중립' : s > -0.28 ? '냉혹한' : s > -0.55 ? '악한' : '사악한';
}
export function moralDetail(m) {
  return Object.entries(FACETS).filter(([k]) => Math.abs(m[k]) >= 0.3).map(([k, [p, n]]) => m[k] > 0 ? p : n).join('·');
}
export function shiftMoral(m, facet, dv) { m[facet] = clamp(m[facet] + dv, -1, 1); }
function blendMoral(m, t, k) { for (const f of Object.keys(FACETS)) m[f] = clamp(m[f] + (t[f] - m[f]) * k, -1, 1); }
const randMoral = (rng, base, spread = 0.3) => Object.fromEntries(Object.keys(FACETS).map(f => [f, clamp((base?.[f] ?? 0) + rng.gauss() * spread, -1, 1)]));

// ── 런타임 색인 ─────────────────────────
export function rebuildCivIndex() {
  const S = G.S;
  G.townAtRegion = new Array(G.P.regions.length).fill(null);
  for (const t of S.towns) if (t.ruined == null) G.townAtRegion[t.region] = t.id;
  computeTerritory();
}

export function computeTerritory() {
  const S = G.S, P = G.P;
  const own = new Int32Array(P.regions.length).fill(-1);
  const str = new Float32Array(P.regions.length);
  for (const t of S.towns) if (t.ruined == null) { own[t.region] = t.nation; str[t.region] = 1e9; }
  for (const t of S.towns) {
    if (t.ruined == null) for (const nb of P.regions[t.region].nbLand) if (str[nb] < t.pop && own[nb] !== -2) {
      if (str[nb] >= 1e9) continue; own[nb] = t.nation; str[nb] = t.pop;
    }
  }
  S.owner = Array.from(own);
  G.flags.politics = true;
}

// ── 지성의 깨어남 ─────────────────────────
export function awaken(sp, origin) {
  const S = G.S, rng = G.rng, P = G.P;
  sp.sentient = true; sp.intel = Math.max(sp.intel, 0.85); sp.sapient = S.year;
  sp.origin = { ...sp.origin, ...origin, sentientBy: origin.type };
  if (origin.type !== 'created') { sp.magic = Math.max(sp.magic, rng.range(0.1, 0.4)); sp.lifespan = deriveLifespan(sp, rng); }
  if (!sp.form) sp.form = `영리해진 ${sp.body}`;
  const dom = sp.origin.by != null ? S.imms[sp.origin.by]?.domain : sp.origin.awakenedBy != null ? S.imms[sp.origin.awakenedBy]?.domain : null;
  const L = makeLanguage(rng, { style: styleForDomain(dom, rng) }); L.id = S.langs.length; S.langs.push(L);
  sp.lang = L.id;
  const en = nameFrom(L, rng, ['사람']);
  sp.endonym = en.name; L.name = en.name + '말';
  sp.names.unshift({ lang: L.id, name: en.name + '족', meaning: '사람', by: 's:' + sp.id, year: S.year, self: true });
  // 그 종의 무리가 살던 곳에서 시작한다
  let regs = [];
  S.pops.forEach((p, i) => { if (p[sp.id] != null) regs.push([i, p[sp.id]]); delete p[sp.id]; });
  regs.sort((a, b) => b[1] - a[1]);
  let starts = regs.map(x => x[0]).filter(r => P.regions[r].land && G.townAtRegion[r] == null);
  if (!starts.length) starts = [sp.home, ...P.regions[sp.home].nbLand].filter(r => P.regions[r] && P.regions[r].land && G.townAtRegion[r] == null);
  if (!starts.length) starts = P.regions.filter(r => r.land && G.townAtRegion[r.id] == null && suit(sp, r) > 0.3).slice(0, 3).map(r => r.id);
  const first = !S.firsts.sentient;
  if (first) S.firsts.sentient = S.year;
  const how = origin.type === 'natural' ? `누구의 손도 빌리지 않고, ${J(R.s(sp), '이')} 스스로 생각하기 시작했다. 그들은 자신들을 「${en.name}」${josa(en.name, '이라')} 불렀다 — 뜻은 「사람」.`
    : `${J(R.s(sp), '은')} 자신들을 「${en.name}」${josa(en.name, '이라')} 불렀다 — 그들의 말로 「사람」이라는 뜻이다.`;
  log('civ', 3, (first ? '세상에 처음으로 생각하는 존재가 나타났다. ' : '') + how, locR(starts[0] ?? sp.home));
  sp.arch = sp.arch || pickArch(sp, rng);
  // 판타지 원형에 맞는 생김새 + 빚은 이의 흔적 (경이로운 종족은 본래의 모습을 그대로 둔다)
  if (!sp.wonder) sp.form = archForm(sp, dom, rng);
  const A = archOf(sp); customsOf(sp, rng);
  log('civ', 2, `${J(R.s(sp), '은')} ${likePrefix(sp)}${A.name}이었다. ${sp.form}. ${A.looks}. 그들은 ${sp.customs.join('. 또 ')}.`);
  const nb = Math.min(starts.length, rng.int(2, 3));
  for (let k = 0; k < nb; k++) foundNation(sp, starts[k], { gov: 'band', pop: rng.int(40, 90) });
  if (S.era !== 'mortal') G.hooks.startMortal();
}

// ── 신앙 ─────────────────────────────
function deityFor(sp, rid) {
  const S = G.S;
  if (sp.origin.by != null && S.imms[sp.origin.by]) return sp.origin.by;
  if (sp.origin.awakenedBy != null) return sp.origin.awakenedBy;
  const r = G.P.regions[rid];
  let best = null, bd = 1e9;
  for (const s of S.sites) { const d = Math.hypot(wrapDx(s.x - r.x), s.y - r.y); if (d < bd) { bd = d; best = s.imm; } }
  return bd < 60 * (G.P.W / 512) ? best : null;
}
export const wrapDx = dx => { const W = G.P.W; dx = ((dx % W) + W) % W; return dx > W / 2 ? dx - W : dx; };

function tenetsOf(im) {
  const t = { mercy: im.moral, honesty: im.moral * 0.6, tolerance: { kind: 0.4, calm: 0.4, fickle: 0, stern: -0.1, cruel: -0.4 }[im.temper], honor: { stern: 0.5, kind: 0.2, calm: 0.2, fickle: -0.3, cruel: -0.2 }[im.temper] };
  if (['wisdom', 'fate'].includes(im.domain)) t.honesty += 0.3;
  if (im.domain === 'war') { t.honor += 0.3; t.mercy -= 0.3; }
  if (['dark', 'dream'].includes(im.domain)) t.honesty -= 0.3;
  for (const k of Object.keys(t)) t[k] = clamp(t[k], -1, 1);
  return t;
}

// 창조주 신앙: 섬길 불멸자가 없는 곳에서 사람들은 세상을 지은 이와 그가 남긴 규칙을 올려다본다.
// deity가 null인 신앙이 그것이다
export const isCreatorFaith = f => !!f && f.deity == null;
const CREATOR_CONCEPTS = ['처음', '규칙', '말씀', '빈 자리', '하늘'];
// 지은 이는 규칙을 지키는 이이니, 그 가르침은 약속과 진실을 가장 높이 둔다
const creatorTenets = rng => ({ mercy: 0.3 + rng.gauss() * 0.12, honesty: 0.55 + rng.gauss() * 0.12, tolerance: 0.3 + rng.gauss() * 0.15, honor: 0.55 + rng.gauss() * 0.12 });

function foundFaith(n, deity, parent, rng) {
  const S = G.S, im = deity == null ? null : S.imms[deity], L = S.langs[n.lang];
  const nm = nameFrom(L, rng, [rng.pick(im ? DOMAIN[im.domain].concepts : CREATOR_CONCEPTS), rng.pick(['길', '노래', '약속', '빛', '불', '눈'])]);
  let tenets = parent != null ? randMoral(rng, S.faiths[parent].tenets, 0.3) : im ? tenetsOf(im) : creatorTenets(rng);
  if (parent != null) { const ps = moralScore(S.faiths[parent].tenets); for (const k of Object.keys(tenets)) tenets[k] = clamp(tenets[k] + (ps < 0 ? 0.12 : 0.02), -1, 1); }
  const f = { id: S.faiths.length, name: nm.name + '교', meaning: nm.meaning, deity, founded: S.year, nation: n.id, parent, tenets, schisms: 0 };
  S.faiths.push(f);
  return f;
}
export const faithTok = f => `{{r:${f.id}|${f.name}}}`;

function assignFaith(n, rng) {
  const S = G.S, sp = S.species[n.sp];
  const d = deityFor(sp, S.towns[n.capital].region);
  if (d == null) { if (rng.chance(0.5)) takeCreatorFaith(n, rng, '섬길 불멸자가 가까이 없어'); else n.faith = null; return; }
  const existing = S.faiths.filter(f => f.deity === d && S.nations.some(m => m.fallen == null && m.faith === f.id));
  if (existing.length && rng.chance(0.85)) { n.faith = rng.pick(existing).id; return; }
  const f = foundFaith(n, d, null, rng);
  n.faith = f.id;
  const im = S.imms[d];
  log('civ', 2, `${J(R.n(n), '의')} 사람들은 불멸자 ${J(R.i(im), '을')} 신으로 섬기기 시작했다. 그 믿음은 ${faithTok(f)}(${f.meaning})${josa('교', '이라')} 불렸다.`, locR(S.towns[n.capital].region));
}

// 창조주 신앙을 받아들인다. 섬기는 얼굴이 없는 믿음이라 쉽게 갈라지지 않는다.
// 이미 그런 믿음이 돌고 있으면 그것을 따르고, 아주 드물게만 새로 세운다
function takeCreatorFaith(n, rng, why) {
  const S = G.S, at = locR(S.towns[n.capital].region);
  const all = (S.faiths || []).filter(isCreatorFaith);
  const live = all.filter(f => S.nations.some(m => m.fallen == null && m.faith === f.id));
  const join = live.length && rng.chance(0.88) ? rng.pick(live) : all.length && rng.chance(0.6) ? rng.pick(all) : null;
  if (join) {
    n.faith = join.id;
    log('civ', 2, `${R.n(n)}에서는 ${why}, 사람들이 ${J(faithTok(join), '을')} 받아들였다. 불멸자가 아니라 세상을 지은 이 ${J(R.o(), '을')} 올려다보는 믿음이었다.`, at);
    return join;
  }
  const f = foundFaith(n, null, null, rng);
  n.faith = f.id;
  log('civ', 3, `${R.n(n)}에서는 ${why}, 사람들이 불멸자들보다 먼저 계신 이 — 세상을 지은 ${J(R.o(), '을')} 섬기기로 했다. 신상도 신전의 불도 없이 그가 남긴 규칙만 읽는 그 믿음은 ${faithTok(f)}(${f.meaning})${josa('교', '이라')} 불렸다.`, at);
  return f;
}

// ── 나라와 정착지 ─────────────────────────
function pickColor(rng) {
  const used = alive().map(n => n.hue);
  let best = 0, bd = -1;
  for (let k = 0; k < 12; k++) { const h = rng.range(0, 360); const d = Math.min(360, ...used.map(u => Math.min(Math.abs(u - h), 360 - Math.abs(u - h)))); if (d > bd) { bd = d; best = h; } }
  return best;
}

export function foundNation(sp, rid, o = {}) {
  const S = G.S, rng = G.rng;
  const parentLang = o.parent != null ? S.langs[S.nations[o.parent].lang] : S.langs[sp.lang];
  const L = deriveLanguage(parentLang, rng); L.id = S.langs.length; S.langs.push(L);
  const nm = nameFrom(L, rng, conceptsFor(o.gov === 'band' ? 'band' : 'nation', rng), o.gov === 'band' ? null : 'nation');
  const hue = pickColor(rng);
  let baseMoral = o.moral;
  if (!baseMoral) { const im = sp.origin.by != null ? S.imms[sp.origin.by] : null; baseMoral = im ? randMoral(rng, tenetsOf(im), 0.1) : null; }
  const n = {
    id: S.nations.length, name: nm.name, meaning: nm.meaning, gov: o.gov || 'tribe', sp: sp.id, lang: L.id, hue, founded: S.year, fallen: null,
    capital: null, towns: [], tech: o.tech ? o.tech.slice() : [], research: 0, spells: o.spells ? o.spells.slice() : [], faith: o.faith ?? null,
    rel: {}, wars: [], allies: [], truce: {}, contact: {}, stability: 0.75, ruler: null, rulers: 0, dynasty: null, moral: randMoral(rng, baseMoral, 0.3),
    parent: o.parent ?? null, conquests: 0, weary: 0, pop: 0, warStart: {},
  };
  L.name = nm.name + '말';
  { const am = archOf(sp).moral; for (const f of Object.keys(FACETS)) n.moral[f] = clamp(n.moral[f] + am[f] * 0.6, -1, 1); }
  S.nations.push(n);
  const t = o.existingTown ?? foundTown(n, rid, o.pop || 60, sp.id, o.townName);
  if (o.existingTown) {
    const former = S.nations[t.nation];
    former.towns = former.towns.filter(id => id !== t.id);
    former.pop = Math.max(0, former.pop - t.pop);
    t.nation = n.id; t.loyalty = 1;
    n.towns.push(t.id); n.pop = t.pop;
  }
  n.capital = t.id;
  if (n.faith == null && !o.existingTown) assignFaith(n, rng);
  const ruler = o.ruler != null ? S.heroes[o.ruler] : makeHero(n, { role: 'ruler', founder: true });
  setRuler(n, ruler, true);
  if (!o.silent) {
    const by = o.by ? o.by + ' ' : '';
    log('civ', o.gov === 'band' ? 2 : 3, `${by}${placeOf(rid)}에 ${J(R.n(n), '이')} 생겨났다. 이름의 뜻은 「${nm.meaning}」. 첫 ${rulerTitle(n)}는 ${R.h(ruler)}.`, locR(rid));
  }
  if (!o.existingTown) nameSurroundings(n, t, rng);
  return n;
}

// 이미 있는 도시만 이양한다. 반란 절차, 가짜 창건 도시나 선전포고를 거치지 않는다.
export function releaseWorkshopCity(t, parent, peers, years) {
  const S = G.S, gov = parent.tech.includes('law') && parent.tech.includes('coin') &&
    (parent.moral.tolerance ?? 0) >= 0 ? 'republic' : 'kingdom';
  const n = foundNation(S.species[t.sp], t.region, { parent: parent.id, existingTown: t, tech: parent.tech,
    spells: parent.spells, faith: parent.faith, moral: parent.moral, silent: true, gov });
  delete t.workshopCharter;
  n.peaceOrigin = { country: parent.id, year: S.year };
  parent.peaceReleaseYear = S.year;
  setRel(parent, n, 24);
  n.contact[parent.id] = parent.contact[n.id] = S.year;
  parent.truce[n.id] = n.truce[parent.id] = S.year + years + 1;
  for (const id of peers) {
    const other = S.nations[id];
    if (!other || other.fallen != null || other.id === parent.id) continue;
    n.contact[id] = other.contact[n.id] = S.year;
    setRel(n, other, Math.max(-15, relOf(parent, other) - 5));
  }
  computeTerritory();
  return n;
}

export function setRuler(n, h, founding = false) {
  const S = G.S;
  const former = S.heroes[n.ruler];
  if (former && former !== h) returnRoyalTreasures(former, n.id);
  n.ruler = h.id; n.rulers++; h.role = 'ruler'; h.nation = n.id;
  if (!founding && n.dynasty !== h.family) {
    n.dynasty = h.family;
  } else if (founding) n.dynasty = h.family;
  h.reignStart = S.year;
  // 왕좌에 오르면 나라의 성향이 군주를 닮아 간다
}

function townCell(rid) {
  const P = G.P, r = P.regions[rid];
  let best = r.cell, bs = -1;
  for (const i of r.cells) {
    if (P.elev[i] <= 0 || P.lake[i]) continue;
    let s = Math.min(1, P.flow[i] / P.RIV.river) * 0.6 + (1 - P.elev[i]) * 0.3 + G.rng.next() * 0.2;
    let coast = 0; for (const n of [i - 1, i + 1, i - P.W, i + P.W]) if (n >= 0 && n < P.elev.length && (P.elev[n] <= 0 || P.lake[n])) coast = 1;
    s += coast * 0.4;
    if (s > bs) { bs = s; best = i; }
  }
  return best;
}

export function foundTown(n, rid, pop, spId, forceName) {
  const S = G.S, rng = G.rng, P = G.P;
  const L = S.langs[n.lang];
  const taken = new Set(S.towns.filter(o => o.ruined == null || o.rebuiltAs == null).map(o => o.name));
  let nm = forceName ? { name: forceName, meaning: null } : nameFrom(L, rng, conceptsFor('town', rng));
  for (let k = 0; !forceName && taken.has(nm.name) && k < 15; k++) nm = nameFrom(L, rng, k < 8 ? conceptsFor('town', rng) : [rng.pick(['새', '큰', '작은', '높은', '옛']), rng.pick(['언덕', '샘', '문', '다리', '항구', '들판', '성', '골짜기'])]);
  const cell = townCell(rid);
  const old = S.towns.filter(o => o.ruined != null && o.region === rid && !o.rebuiltAs).sort((a, b) => b.ruined - a.ruined)[0];
  const t = { id: S.towns.length, name: nm.name, meaning: nm.meaning, nation: n.id, sp: spId ?? n.sp, region: rid, cell, x: cell % P.W + 0.5, y: ((cell / P.W) | 0) + 0.5, pop, founded: S.year, ruined: null, loyalty: 1, walls: false, temple: false, origNation: n.id };
  S.towns.push(t);
  n.towns.push(t.id);
  G.townAtRegion[rid] = t.id;
  if (old) { old.rebuiltAs = t.id; t.onRuinsOf = old.id; log('civ', 2, `${J(R.n(n), '이')} 옛 ${R.t(old)}의 ${S.year - old.ruined >= 250 ? '흔적' : '폐허'} 위에 ${J(R.t(t), '을')} 세웠다. 무너진 돌들이 새 집의 주춧돌이 되었다.`, { x: t.x, y: t.y }); }
  computeTerritory();
  return t;
}

function nameSurroundings(n, t, rng) {
  const S = G.S, P = G.P, r = P.regions[t.region];
  const fs = new Set(r.feats); for (const nb of r.nb) for (const f of P.regions[nb].feats) fs.add(f);
  for (const f of fs) {
    if (!rng.chance(0.6)) continue;
    const res = nameFeature(f, n.lang, 'n:' + n.id, rng);
    if (res && res.first) log('name', 2, `${J(R.n(n), '은')} ${featLabel(f).replace(/^이름 없는 /, '그 ')}${josa(featLabel(f), '을')} 「${res.entry.name}」${josa(res.entry.name, '이라')} 불렀다. 뜻은 「${res.entry.meaning}」. 그것이 이 땅에 붙은 첫 이름이었다. → ${R.f(f)}`, { x: P.features[f].x, y: P.features[f].y });
  }
  // 하늘과 세상의 이름: 종족마다 처음 한 번
  const sp = S.species[n.sp];
  if (!sp.namedSky) {
    sp.namedSky = true;
    for (const b of [...S.sky.suns, ...S.sky.moons]) {
      const list = S.skyNames[b.key] || (S.skyNames[b.key] = []);
      const mine = new Set(Object.values(S.skyNames).flat().filter(x => x.lang === n.lang).map(x => x.name));
      let nm, tries = 0;
      do nm = nameFrom(S.langs[n.lang], rng, conceptsFor(b.key.startsWith('sun') ? 'sun' : 'moon', rng)); while (mine.has(nm.name) && ++tries < 12);
      list.push({ lang: n.lang, ...nm, by: 'n:' + n.id, year: S.year });
    }
    const w = nameFrom(S.langs[n.lang], rng, conceptsFor('world', rng));
    (S.worldNames || (S.worldNames = [])).push({ lang: n.lang, ...w, by: 'n:' + n.id, year: S.year });
    log('name', 1, `${J(R.s(sp), '은')} 하늘의 두 태양과 세 달에 저마다 이름을 붙였다. 그들은 자신들이 사는 세상을 「${w.name}」(${w.meaning})${josa(w.name, '이라')} 불렀다.`);
  }
  // 주변 짐승과 풀에 이름 붙이기
  const here = Object.entries(S.pops[t.region]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  for (const [k] of here) {
    const s = S.species[k];
    if (s.names.some(x => x.lang === n.lang || S.langs[x.lang]?.parent === S.langs[n.lang].parent && x.lang !== 0 && false)) continue;
    if (!rng.chance(0.5)) continue;
    const nm = nameFrom(S.langs[n.lang], rng, [rng.pick([s.color, '큰', '작은', '빠른', '오래된']), rng.pick(['짐승', '풀', '나무', '새', '물고기', '사냥꾼', '뿔', '이빨'].filter(x => s.diet === 'producer' ? ['풀', '나무'].includes(x) : !['풀', '나무'].includes(x)))]);
    const firstName = s.names.length === 0;
    s.names.push({ lang: n.lang, name: nm.name, meaning: nm.meaning, by: 'n:' + n.id, year: S.year });
    if (firstName) log('name', 1, `${J(R.n(n), '은')} ${s.label}${josa(s.label, '을')} 「${nm.name}」(${nm.meaning})${josa(nm.name, '이라')} 불렀다. → ${R.s(s)}`, locR(t.region));
  }
}

// ── 수용력과 성장 ─────────────────────────
export function techMult(n, key) {
  let m = 1;
  for (const k of n.tech) { const t = TECH[k]; if (t[key]) m *= t[key]; }
  return m;
}
export function spellPow(n, eff) { return Math.min(6, n.spells.reduce((s, id) => s + (G.S.spells[id].effect === eff ? G.S.spells[id].power : 0), 0)); }
// 도시가 놓인 땅덩이 (대륙·섬)
export const landOf = t => G.P.landmassOf[(typeof t === 'number' ? G.S.towns[t] : t).region];
const isContinent = f => f != null && f >= 0 && G.P.features[f].type === 'continent';
export function landsOf(n) { return new Set(n.towns.map(id => landOf(id))); }
export function homeLand(n) { return n.capital != null ? landOf(n.capital) : -1; }
// 바다 건너 다른 대륙을 칠 수 있는가: 먼바다 뱃길과 강한 군대, 앞선 기술을 모두 갖추고, 상대는 뒤처지고 갈라져 있어야 한다
export function overseasOK(a, b) {
  if (seaRange(a) < 12 || a.towns.length < 10) return false;
  if (techTier(a) <= techTier(b)) return false;
  if (milPower(a) < milPower(b) * 1.3) return false;
  const bl = homeLand(b); if (!isContinent(bl)) return true;
  const rivals = G.S.nations.filter(x => x.fallen == null && x.capital != null && homeLand(x) === bl).length;
  return rivals >= 3 || b.towns.length * 2 < a.towns.length;
}
function seaRange(n) { let s = 0; for (const k of n.tech) if (TECH[k].sea) s = Math.max(s, TECH[k].sea); if (spellPow(n, 'travel')) s = Math.max(s, 3); const sp = G.S.species[n.sp]; if (sp.habitat === 'amph' || sp.fly) s = Math.max(s, 3); s = Math.max(s, archOf(sp).sea); return s; }

// 새 정착지는 다른 정착지와 한 지역 이상 떨어져야 한다
export const roomFor = c => { const R2 = G.P.regions; if (!R2[c].land || G.townAtRegion[c] != null) return false; for (const x of R2[c].nb) { if (G.townAtRegion[x] != null) return false; for (const y of R2[x].nbLand) if (G.townAtRegion[y] != null) return false; } return true; };

// 도시가 먹여 살릴 수 있는 사람 수: 자기 자리와 둘레 빈 땅에서 나는 먹을거리(food.js)의 합
const FOOD_SCALE = 2000;
export function foodOf(t, n, withHarvest = true) {
  const S = G.S, P = G.P, r = P.regions[t.region], sp = S.species[t.sp];
  const has = k => n.tech.includes(k);
  const tk = { farming: has('farming'), herding: has('herding'), irrigation: has('aqueduct'), boats: has('boats'), sailing: has('sailing') };
  const sum = { crop: 0, herd: 0, fish: 0, wild: 0 };
  const add = (q, w) => {
    const y = regionFood(q, tk, sp), m = w * Math.max(0.1, suit(sp, q)) * landAffinity(sp, q) * regionFertMult(q.id);
    sum.crop += y.crop * m; sum.herd += y.herd * m; sum.fish += y.fish * m; sum.wild += y.wild * m;
  };
  add(r, 1);
  for (const nb of r.nbLand) if (G.townAtRegion[nb] == null) add(P.regions[nb], 0.55);
  // 농경·목축 밖의 기술(토기·주화·풍차·증기…)과 마법·보물·시대가 거둔 것을 늘린다
  let tm = 1; for (const k of n.tech) { if (k === 'farming' || k === 'herding') continue; const x = TECH[k]; if (x.food) tm *= x.food; }
  const mult = tm * (1 + 0.08 * (spellPow(n, 'bounty') + spellPow(n, 'weather'))) * epochMod('fert', t.region);
  const hv = withHarvest ? harvest(landOf(t) ?? 0, S.year) : { mult: 1, kind: '보통' };
  const total = (sum.crop + sum.herd + sum.fish + sum.wild) * mult * hv.mult;
  const K = 60 + FOOD_SCALE * total / (0.5 + sp.size);
  return { ...sum, mult, harvest: hv, total, K, zone: climateZone(r) };
}
export function capacity(t, n) { return foodOf(t, n).K; }

function moveUnit(u, dt = 1) {
  const P = G.P;
  u.px = u.x; u.py = u.y;
  let left = u.speed * dt * (P.W / 512);
  while (left > 0 && u.pi < u.path.length) {
    const r = P.regions[u.path[u.pi]];
    const tx = u.pi === u.path.length - 1 && u.tx != null ? u.tx : r.x, ty = u.pi === u.path.length - 1 && u.ty != null ? u.ty : r.y;
    const dx = wrapDx(tx - u.x), dy = ty - u.y, d = Math.hypot(dx, dy);
    if (d <= left) { u.x = (tx + P.W) % P.W; u.y = ty; left -= d; u.pi++; }
    else { u.x = (u.x + dx / d * left + P.W) % P.W; u.y += dy / d * left; left = 0; }
  }
  return u.pi >= u.path.length;
}

// 지역 그래프 위의 길 찾기
export function bfs(start, sea, maxD, accept, limit = Infinity) {
  const P = G.P;
  const starts = Array.isArray(start) ? start : [start];
  const dist = new Map(), par = new Map(), seaRun = new Map(), root = new Map();
  const q = [], found = [];
  for (const s0 of starts) { if (dist.has(s0)) continue; dist.set(s0, 0); seaRun.set(s0, 0); root.set(s0, s0); q.push(s0); }
  const startSet = new Set(starts);
  for (let h = 0; h < q.length; h++) {
    const c = q[h], d = dist.get(c);
    if (!startSet.has(c) && accept && accept(c, d)) { found.push(c); if (found.length >= limit) break; }
    if (d >= maxD) continue;
    const rc = P.regions[c];
    for (const nb of rc.nb) {
      if (dist.has(nb)) continue;
      const land = P.regions[nb].land;
      const sr = land ? 0 : seaRun.get(c) + 1;
      if (!land && sr > sea) continue;
      dist.set(nb, d + 1); par.set(nb, c); seaRun.set(nb, sr); root.set(nb, root.get(c)); q.push(nb);
    }
  }
  return { dist, par, found, root };
}
export function pathTo(res, target) { const p = []; let c = target; while (c != null && res.par.has(c)) { p.push(c); c = res.par.get(c); } return p.reverse(); }

export function spawnUnit(type, o) {
  const S = G.S;
  const u = Object.assign({ id: S.nextUnit++, type, pi: 0, px: o.x, py: o.y }, o);
  S.units.push(u);
  return u;
}

// ── 해마다 ─────────────────────────────
export function civYear(rng) {
  const S = G.S, P = G.P;
  G.migrating = new Set(S.units.filter(u => u.type === 'migrants' && !u.done).map(u => u.from));
  G.migDest = new Set(S.units.filter(u => u.type === 'migrants' && !u.done).map(u => u.dest));
  const nations = alive();
  for (const n of nations) {
    const mods = nationCurseMods(n);
    let pop = 0, famine = 0, hungry = 0;
    for (const tid of n.towns) {
      const t = S.towns[tid];
      let K = capacity(t, n);
      // 헌장을 가진 도시는 중앙 허가 없이 공방 비축을 써 흉년의 부족분을 일부 메운다.
      const shop = S.workshopsEnabled !== false && t.workshopCharter?.nation === n.id && S.workshops?.[tid];
      if (shop?.last && t.pop > K && shop.reserve > 0) {
        const spent = Math.min(shop.reserve * 0.15, (t.pop - K) / 2000);
        shop.reserve -= spent;
        K += spent * 400;
      }
      if ((S.year + t.id) % 6 === 0) foodChain(t, n);
      const lv = S.species[t.sp].leaving;
      if (lv && !t.remain) { if (t.founded > lv.start) t.remain = true; else { t.pop *= 0.97; pop += t.pop; continue; } }
      const g = 0.05 * (S.species[t.sp].ageless ? 0.3 : 1) * mods.growth * techMult(n, 'growth') * pol(n, 'growth') * epochMod('growth', t.region) * nationSiteMods(n).growth * archOf(S.species[t.sp]).growth * (1 + 0.1 * Math.min(3, spellPow(n, 'heal'))) * (S.species[t.sp].feral ? 0.5 : 1);
      // 굶주림: 먹을거리보다 사람이 많으면(사람이 늘었거나, 흉년·재앙으로 거둔 것이 줄었거나) 모자란 몫만큼 배를 곯는다
      const short = t.pop > K ? (t.pop - K) / t.pop : 0;
      t.hunger = (t.hunger || 0) * 0.6 + short;
      hungry += t.pop * Math.min(1, t.hunger); 
      if (t.pop > K) {
        // 넘친 만큼이 빠르게 줄어든다(굶어 죽고, 흩어진다)
        const lost = (t.pop - K) * 0.35; t.pop -= lost; famine += lost;
      } else t.pop += t.pop * g * (1 - t.pop / K);
      if (t.pop < 20 && t.id !== n.capital && S.year - t.founded > 30) { t.ruinWhy = '사람들이 하나둘 떠나, 끝내 아무도 남지 않았다'; ruinTown(t, `${J(R.t(t), '은')} 사람들이 모두 떠나 버려졌다.`); continue; }
      if (t.pop < 8) { t.pop = 8; }
      pop += t.pop;
      t.walls = t.walls || (n.tech.includes('walls') && t.pop > 600);
      // 이주
      if (t.pop > 0.7 * K && t.pop > 80 && rng.chance(0.3) && !G.migrating.has(t.id) && !(t.noRoom > S.year)) launchMigrants(n, t, rng);
    }
    // 큰 굶주림은 연대기에 남긴다 (한 나라에 열다섯 해에 한 번만)
    if (famine > 500 && famine > pop * 0.08 && !(n.famineYear > S.year - 30)) {
      n.famineYear = S.year; n.stability = Math.max(0, n.stability - 0.06);
      const cap = S.towns[n.capital] || S.towns[n.towns[0]];
      const hv = cap ? harvest(landOf(cap) ?? 0, S.year) : null;
      const report=log('civ', famine > pop * 0.15 ? 2 : 1, `${J(R.n(n), '은')} ${hv && hv.kind !== '보통' && hv.kind !== '풍년' ? hv.kind + '으로 ' : '먹을거리가 사람 수를 따르지 못해 '}굶주렸다. 약 ${Math.round(famine).toLocaleString()} 명이 굶어 죽거나 흩어졌다.`, cap ? locR(cap.region) : undefined);
      if(cap) report.civilLoss={kind:'famine',incident:'famine:'+n.id,people:famine,region:cap.region};
    }
    n.pop = pop;
    n.hunger = pop > 0 ? hungry / pop : 0; // 나라 사람 가운데 배곯는 이의 몫(누적)
  }
  imperialSuccessionYear(nations);
  diplomacy(rng);
  for (const n of alive()) { applyTechCollapse(n, checkLost); techYear(n, rng); magicYear(n, rng); govYear(n, rng); moralYear(n, rng); }
  faithYear(rng);
  hybridYear(rng);
  computeTerritory();
}

function launchMigrants(n, t, rng) {
  const S = G.S, P = G.P, sp = S.species[t.sp];
  const sea = seaRange(n);
  const res = bfs(t.region, sea, 7 + Math.min(6, sea), (c) => roomFor(c) && !G.migDest.has(c) && !P.regions[c].nb.some(x => G.migDest.has(x)) && suit(sp, P.regions[c]) > 0.25);
  if (!res.found.length) { t.noRoom = G.S.year + 8 + G.rng.int(0, 8); return; }
  const pick = rng.wpick(res.found, c => P.regions[c].fert * suit(sp, P.regions[c]) * landAffinity(sp, P.regions[c]) ** 2 / (1 + res.dist.get(c) * 0.5) * (S.owner[c] === -1 || S.owner[c] === n.id ? 1 : 0.2));
  if (pick == null) return;
  const size = Math.round(t.pop * 0.3); t.pop -= size;
  G.migDest.add(pick);
  spawnUnit('migrants', { nation: n.id, sp: t.sp, from: t.id, dest: pick, x: t.x, y: t.y, path: pathTo(res, pick), speed: 2.5 * techMult(n, 'speed'), size });
}

function arriveMigrants(u, rng) {
  const S = G.S, P = G.P, n = S.nations[u.nation];
  if (u.founder != null && G.hooks.founderArrives(u, rng)) return;
  if (!roomFor(u.dest)) { // 그새 누가 가까이에 자리 잡았다
    const near = [u.dest, ...P.regions[u.dest].nb].map(x => G.townAtRegion[x]).find(x => x != null && S.towns[x].nation === u.nation);
    if (near != null) { S.towns[near].pop += u.size; return; }
    if (G.townAtRegion[u.dest] != null) return;
  }
  if (G.townAtRegion[u.dest] != null) { // 이미 누가 차지했다
    const t = S.towns[G.townAtRegion[u.dest]];
    if (t.nation === u.nation) t.pop += u.size;
    return;
  }
  const far = u.path.length;
  const sp = S.species[u.sp];
  const crossSea = u.path.some(r => !P.regions[r].land);
  let newNation = false;
  if (n.fallen != null) newNation = true;
  else if (n.gov === 'band') newNation = rng.chance(0.05);
  else if (crossSea && isContinent(P.landmassOf[u.dest]) && !landsOf(n).has(P.landmassOf[u.dest])) newNation = seaRange(n) >= 12 ? rng.chance(0.5) : true;
  else newNation = (far > 8 || crossSea) && !P.regions[u.dest].nb.some(x => S.owner[x] === n.id) ? rng.chance((GOV[n.gov].rank >= 2 && P.landmassOf[u.dest] === homeLand(n) ? 0.008 : 0.03) + (n.stability < 0.35 ? 0.04 : 0)) : false;
  if (newNation) {
    const nn = foundNation(sp, u.dest, { gov: n.gov === 'band' ? 'band' : 'tribe', pop: u.size, parent: n.id, moral: n.moral, tech: n.tech, spells: n.spells, faith: n.faith, silent: true });
    log('civ', 2, `${R.n(n)}에서 떠난 이들이 ${placeOf(u.dest)}에 이르러 ${J(R.n(nn), '을')} 세웠다. 그들의 말은 고향 말과 조금씩 달라지기 시작했다.`, locR(u.dest));
    setRel(n, nn, 40);
  } else {
    const t = foundTown(n, u.dest, u.size, u.sp);
    nameSurroundings(n, t, rng);
    log('civ', 1, `${J(R.n(n), '의')} 사람들이 ${placeOf(u.dest)}에 ${J(R.t(t), '을')} 세웠다.`, locR(u.dest));
  }
}

// ── 외교 ─────────────────────────────
const relOf = (a, b) => a.rel[b.id] ?? 0;
// ── 나라의 기억: 다른 나라·불멸자에 대한 원한(-)과 은혜(+). 세월이 흐르며 옅어지지만 쉽게 사라지지 않는다 ──
export function remember(n, key, dv) {
  if (!n || n.fallen != null || !dv) return;
  const m = n.memory || (n.memory = {});
  m[key] = clamp((m[key] || 0) + dv, -100, 100);
}
export const memoryOf = (n, key) => (n && n.memory && n.memory[key]) || 0;
function memoryYear(n) {
  const m = n.memory; if (!m) return;
  const kind = n.moral.mercy > 0.3, cold = moralScore(n.moral) < -0.25;
  for (const k of Object.keys(m)) {
    const v = m[k];
    // 자비로운 나라는 원한을 빨리 놓고, 악한 나라는 은혜를 빨리 잊는다
    const keep = v < 0 ? (kind ? 0.985 : cold ? 0.997 : 0.993) : (cold ? 0.97 : 0.994);
    m[k] = v * keep;
    if (Math.abs(m[k]) < 3) delete m[k];
  }
}
const isGood = n => moralScore(n.moral) >= -0.1;
const isEvil = n => moralScore(n.moral) < -0.2;

function setRel(a, b, v) { a.rel[b.id] = clamp(v, -100, 100); b.rel[a.id] = a.rel[b.id]; }
export const atWar = (a, b) => a.wars.includes(b.id);
const spKey = (a, b) => a < b ? a + '-' + b : b + '-' + a;
export function spRel(a, b) { if (a === b) return 30; const S = G.S; return (S.spRel || (S.spRel = {}))[spKey(a, b)] ?? archFeud(S.species[a]?.arch, S.species[b]?.arch); }
export function addSpRel(a, b, dv) { if (a === b) return; const S = G.S; S.spRel = S.spRel || {}; const k = spKey(a, b); S.spRel[k] = clamp((S.spRel[k] ?? archFeud(S.species[a]?.arch, S.species[b]?.arch)) + dv, -100, 100); }

function relTarget(a, b) {
  const S = G.S;
  let t = 0;
  t += spRel(a.sp, b.sp) * 0.5;
  if (a.faith != null && b.faith != null) {
    if (a.faith === b.faith) t += 18;
    else {
      const fa = S.faiths[a.faith], fb = S.faiths[b.faith];
      if (fa.deity === fb.deity) t -= 10; // 같은 신을 다르게 섬긴다
      // 창조주를 섬기는 쪽은 상대의 신을 「먼저 보내진 일꾼」으로 보니, 다투지도 손잡지도 않는다
      else if (fa.deity == null || fb.deity == null) t -= 6;
      else { const ia = S.imms[fa.deity], bond = ia.bonds[fb.deity]; t += bond === 'enemy' ? -30 : bond === 'rival' ? -15 : bond === 'ally' || bond === 'sibling' ? 12 : -4; }
      t += Math.min(0, (a.moral.tolerance + b.moral.tolerance) * 10);
    }
  }
  t += (a.moral.tolerance + b.moral.tolerance) * 5;
  t -= Math.abs(moralScore(a.moral) - moralScore(b.moral)) * 25;
  if (a.towns.length > 3 && b.towns.length > 3) t -= 10;
  t += (memoryOf(a, 'n:' + b.id) + memoryOf(b, 'n:' + a.id)) * 0.4;
  // 한 나라를 괴롭힌 불멸자를 다른 나라가 섬기면 그 나라도 곱게 보이지 않는다
  if (b.faith != null) t += Math.min(0, memoryOf(a, 'i:' + G.S.faiths[b.faith].deity)) * 0.2;
  if (a.faith != null) t += Math.min(0, memoryOf(b, 'i:' + G.S.faiths[a.faith].deity)) * 0.2;
  const ca = nationCurseMods(a), cb = nationCurseMods(b); t += ca.rel + cb.rel;
  if (a.allies.includes(b.id)) t += 25;
  // 선한 나라는 크고 악한 나라에 맞서 서로 손잡고, 기만적인 나라끼리는 서로 믿지 못한다
  const ma = moralScore(a.moral), mb = moralScore(b.moral);
  if (ma > 0.1 && mb < -0.25 && b.towns.length >= 6) t -= 25 + b.towns.length * 0.5;
  if (mb > 0.1 && ma < -0.25 && a.towns.length >= 6) t -= 15;
  if (ma > 0.15 && mb > 0.15) t += 12;
  if (a.moral.honesty < -0.3 && b.moral.honesty < -0.3) t -= 12;
  const it = covet(a, b); if (it && (archOf(S.species[a.sp]).greed >= 1.3 || a.moral.honor < 0 || covetWeight(it) > 4)) t -= 6 * covetWeight(it);
  return t;
}

function contactsOf() {
  const S = G.S, P = G.P, pairs = new Set();
  G.landPair = new Set();
  for (const r of P.regions) {
    const o = S.owner[r.id]; if (o < 0) continue;
    for (const nb of r.nb) {
      let p = S.owner[nb];
      if (p < 0 && !P.regions[nb].land) for (const n2 of P.regions[nb].nb) { const q = S.owner[n2]; if (q >= 0 && q !== o) { pairs.add(o < q ? o + ',' + q : q + ',' + o); } }
      if (p >= 0 && p !== o) { const k = o < p ? o + ',' + p : p + ',' + o; pairs.add(k); if (r.land && P.regions[nb].land) G.landPair.add(k); }
    }
  }
  return [...pairs].map(s => s.split(',').map(Number));
}
const landPair = (a, b) => G.landPair && G.landPair.has(a.id < b.id ? a.id + ',' + b.id : b.id + ',' + a.id);
// 같은 대륙(또는 같은 섬)에 함께 사는가
const sameLand = (a, b) => landsOf(a).has(homeLand(b)) || landsOf(b).has(homeLand(a));

function diplomacy(rng) {
  const S = G.S;
  autonomyYear();
  for (const [ia, ib] of contactsOf()) {
    const a = S.nations[ia], b = S.nations[ib];
    if (a.fallen != null || b.fallen != null) continue;
    if (!a.contact[b.id]) {
      a.contact[b.id] = b.contact[a.id] = S.year;
      setRel(a, b, relTarget(a, b) + rng.range(-20, 20));
      const sa = S.species[a.sp], sb = S.species[b.sp];
      const key = 'meet' + spKey(sa.id, sb.id);
      if (sa.id !== sb.id && !S.firsts[key]) {
        S.firsts[key] = S.year;
        const v = relOf(a, b);
        log('civ', 3, `${J(R.s(sa), '과')} ${J(R.s(sb), '이')} 처음으로 마주쳤다. ${R.n(a)}의 사람들은 ${R.n(b)}의 낯선 모습을 ${v > 15 ? '호기심 어린 눈으로' : v < -15 ? '두려움과 미움으로' : '말없이 경계하며'} 바라보았다.`, locR(S.towns[a.capital].region));
        addSpRel(sa.id, sb.id, v > 0 ? 5 : -5);
      }
    }
    const cur = relOf(a, b);
    setRel(a, b, cur + (relTarget(a, b) - cur) * 0.08 + rng.gauss() * 3 - (atWar(a, b) ? 2 : 0));
    if (!atWar(a, b)) maybeWar(a, b, rng);
    if (!atWar(a, b)) maybeAlly(a, b, rng);
    maybeUnite(a, b, rng);
  }
  // 전쟁 끝내기
  for (const a of alive()) for (const bid of a.wars.slice()) {
    const b = S.nations[bid]; if (a.id > b.id && atWar(b, a)) continue;
    if (b.fallen != null) { endWar(a, b, null); continue; }
    const yrs = S.year - (a.warStart[b.id] ?? S.year);
    const blood = nationCurseMods(a).war || nationCurseMods(b).war;
    const p = 0.04 + yrs * 0.012 + (a.weary + b.weary) * 0.08 + (a.moral.mercy + b.moral.mercy) * 0.03 - (blood ? 0.08 : 0);
    if (rng.chance(clamp(p, 0.01, 0.6))) endWar(a, b, 'peace');
  }
  // 배신
  for (const a of alive()) for (const bid of a.allies.slice()) {
    const b = S.nations[bid];
    if (a.ctrl || pactBetween(a, b)) continue;   // 다스리는 나라는 스스로 동맹을 저버리지 않는다
    const stab = isEvil(a) && b.wars.length > 0 && b.weary > 0.3 && a.towns.length >= b.towns.length * 0.6;
    if ((a.moral.honesty < -0.35 && relOf(a, b) < 10 && rng.chance(0.03)) || (stab && rng.chance(0.05))) {
      remember(b, 'n:' + a.id, -50);
      a.allies = a.allies.filter(x => x !== b.id); b.allies = b.allies.filter(x => x !== a.id);
      shiftMoral(a.moral, 'honesty', -0.1); setRel(a, b, -70);
      declareWar(a, b, rng, `동맹을 저버리고`);
    }
  }
}

// 통일의 야망: 같은 땅에 나라가 많고, 내가 크고, 상대는 작으며, 군주의 야심이 클수록
function unifyDrive(att, def) {
  const S = G.S;
  if (GOV[att.gov].rank < 2 || att.towns.length < 3 || !landPair(att, def)) return 0;
  if (att.pop < def.pop * 1.8) return 0;
  const hl = homeLand(att);
  const crowd = S.nations.filter(x => x.fallen == null && x.capital != null && homeLand(x) === hl).length;
  const r = S.heroes[att.ruler];
  let d = 0.004 + Math.max(0, crowd - 3) * 0.004 + (r ? Math.max(0, r.stats.amb - 5) * 0.004 : 0) + Math.max(0, aggression(att)) * 0.1;
  if (att.stability < 0.35 || att.wars.length >= 2) d *= 0.2;
  if (moralScore(att.moral) > 0.35 && att.moral.mercy > 0.3) d *= 0.4;
  return Math.min(0.05, d);
}

function aggression(n) {
  const S = G.S, r = S.heroes[n.ruler];
  let g = -n.moral.mercy * 0.04 - n.moral.honor * 0.015 + (r ? (r.stats.amb - 5) * 0.008 : 0) + archOf(G.S.species[n.sp]).aggr * 0.04 - (G.S.species[n.sp].ageless ? 0.06 : 0);
  if (nationCurseMods(n).war) g += 0.08;
  if (n.policy === 'peace') g -= 0.1; else if (n.policy === 'military') g += 0.03;
  if (n.darkLord != null && r && r.darkLord != null && r.alive) g += 0.3;
  if (r && r.traits.includes('광기 어린')) g += 0.05;
  g += conquestDrive(n) + tyrantAggr(n);
  return g;
}

function maybeWar(a, b, rng) {
  const S = G.S;
  if (pactBetween(a, b) || (a.ctrl && b.ctrl)) return;
  if (a.truce[b.id] && S.year < a.truce[b.id]) return;
  const r = relOf(a, b);
  const [att, def] = a.pop * (1 + aggression(a) * 5) > b.pop * (1 + aggression(b) * 5) ? [a, b] : [b, a];
  if (att.ctrl) return; // 다스리는 이가 정한 나라는 스스로 전쟁을 걸지 않는다
  const near = sameLand(a, b);
  // 바다 건너 다른 대륙: 해군과 육군이 크게 앞선 나라가 뒤처지고 갈라진 땅을 노릴 때만, 드물게
  if (!near) {
    if (!overseasOK(att, def) || r > -10 || !rng.chance(0.12)) return;
    const p = 0.02 + aggression(att);
    if (!rng.chance(clamp(p, 0, 0.15))) return;
    declareWar(att, def, rng, `먼바다에 함대를 띄워 뒤처진 ${R.n(def)}의 땅을 노리고`);
    return;
  }
  // 굶주림: 배곯는 나라가 먹을거리가 넉넉한 이웃(나라든 부족이든)의 곡창을 노린다
  {
    const [h, f] = (a.hunger || 0) >= (b.hunger || 0) ? [a, b] : [b, a];
    const need = (h.hunger || 0) - (f.hunger || 0);
    if (!h.ctrl && need > 0.08 && !h.allies.includes(f.id) && r < 40 && milPower(h) * h.pop > milPower(f) * f.pop * 0.6) {
      let p = Math.min(0.25, (need - 0.08) * 0.9) * (1 + Math.max(0, aggression(h)) * 3);
      if (h.moral.mercy > 0.4 && h.moral.honor > 0.3) p *= 0.35; // 선한 나라는 굶어도 칼을 덜 든다
      if (r > 10) p *= 0.5;
      if (rng.chance(p)) {
        const town = f.towns.map(id => S.towns[id]).sort((x, y) => (capacity(y, f) - y.pop) - (capacity(x, f) - x.pop))[0];
        declareWar(h, f, rng, rng.pick([`굶주린 백성을 먹이려고 ${R.n(f)}의 곡창을 노리고`, `흉년 끝에 ${town ? R.t(town) + '의 기름진 들' : '이웃의 들판'}을 빼앗으려고`, `곳간이 비자 ${R.n(f)}의 땅으로 쏟아져 들어가`]));
        return;
      }
    }
  }
  // 통일의 야망: 같은 땅의 큰 나라가 훨씬 작은 이웃을 삼키려 한다
  const ambit = unifyDrive(att, def);
  if (r > -25 && !(ambit > 0 && r < 25 && !att.allies.includes(def.id) && rng.chance(ambit))) return;
  if (a.gov === 'band' && b.gov === 'band' && rng.chance(0.6)) return;
  const p = r <= -25 ? 0.03 + (-r - 25) / 500 + aggression(att) : 1;
  if (!rng.chance(clamp(p, 0, r <= -25 ? 0.4 : 1))) return;
  let why = '';
  if (r > -25) why = rng.pick([`온 땅을 한 깃발 아래 두겠다며`, `${R.n(def)}의 땅을 넘보고`, `흩어진 땅을 하나로 묶겠다며`]);

  const fa = att.faith != null ? S.faiths[att.faith] : null, fb = def.faith != null ? S.faiths[def.faith] : null;
  if (!why && memoryOf(att, 'n:' + def.id) < -35) why = rng.pick(['오래된 원한을 잊지 않고', '선대가 당한 일을 갚겠다며', '피로 맺힌 원한을 풀겠다며']);
  if (why) {}
  else if (fa && fb && fa.id !== fb.id && att.moral.tolerance < -0.15) why = `${J(faithTok(fb), '을')} 섬기는 이교도를 벌하겠다며`;
  else if (att.sp !== def.sp && spRel(att.sp, def.sp) < -30) why = `${J(R.s(S.species[def.sp]), '을')} 몰아내겠다며`;
  else if (covet(att, def) && (archOf(S.species[att.sp]).greed >= 1.3 || att.moral.honor < 0.1) && rng.chance(0.7)) { const it = covet(att, def); why = `${R.n(def)}의 보물 ${J(R.q(it), '을')} 차지하려고`; }
  else if (att.moral.mercy < -0.3) why = '땅과 노예를 탐내어';
  else why = '국경의 다툼 끝에';
  declareWar(att, def, rng, why);
}

// 방금 시작된 전쟁 기록에 선포한 기록의 번호를 달아, 뒤이은 싸움·화평이 그 전쟁을 따라가게 한다
const markWar = () => { const L = G.S.warlog; if (L && L.length) L[L.length - 1].open = G.S.chron.length - 1; };

export function declareWar(a, b, rng, why) {
  const S = G.S;
  if (atWar(a, b)) return;
  const broken = pactBetween(a, b);
  if (broken) closePact(broken, broken === a ? b : a, '맹약을 어기고 상대에게 전쟁을 선포했다');
  a.wars.push(b.id); b.wars.push(a.id); a.warStart[b.id] = b.warStart[a.id] = S.year;
  warBegan(a, b, why);
  a.allies = a.allies.filter(x => x !== b.id); b.allies = b.allies.filter(x => x !== a.id);
  const holy = why && why.includes('이교도');
  // 무엇이 이 전쟁을 불렀는가: 두 나라가 함께 나온 가장 가까운 기록(전의 싸움·약속·외면), 굶주림 때문이라면 그 흉년과 기근
  const grievance = lastAbout(['n:' + a.id, 'n:' + b.id], 80, e => e.cat !== 'nature')
    ?? (why && /굶주|흉년/.test(why) ? lastAbout(['n:' + a.id], 15, e => /기근|굶주|흉년/.test(e.text)) : null);
  log('war', a.towns.length + b.towns.length >= 6 || holy ? 2 : 1, `${J(R.n(a), '이')} ${why ? why + ' ' : ''}${R.n(b)}에 ${holy ? '성전(聖戰)' : '전쟁'}을 선포했다.`, locR(S.towns[b.capital].region), grievance ?? null);
  markWar();
  remember(b, 'n:' + a.id, -30);
  const join = (al, text, cause) => { al.wars.push(a.id); a.wars.push(al.id); al.warStart[a.id] = a.warStart[al.id] = S.year; warBegan(al, a, '침공에 맞서'); log('war', 2, text, locR(S.towns[b.capital].region), cause); markWar(); remember(b, 'n:' + al.id, 35); remember(al, 'n:' + a.id, -15); };
  const attackRecord = S.chron.length - 1;
  for (const { other: al, pact } of autonomyPartners(b)) {
    if (al === a || atWar(al, a)) continue;
    const causes = [pact.entry, attackRecord];
    if (pactBetween(al, a) || al.truce[a.id] > S.year) {
      log('war', 2, J(R.n(al), '은') + ' ' + R.n(a) + '와의 선약 때문에 ' + R.n(b) + '의 방어전에 합류하지 않았다.', locR(S.towns[b.capital].region), causes);
      continue;
    }
    join(al, J(R.n(al), '은') + ' 자치·공동방위 협약에 따라 ' + R.n(b) + '의 방어에 합류해 ' + R.n(a) + '에 맞섰다.', causes);
  }
  if (why === '반역자를 벌하겠다며') return;
  for (const al of b.allies.map(i => S.nations[i])) {
    if (al.fallen != null || atWar(al, a) || pactBetween(al, b)) continue;
    // 악한 동맹은 맹약보다 제 이익을 먼저 센다
    const p = 0.35 + al.moral.honor * 0.4 + moralScore(al.moral) * 0.15 - (isEvil(al) ? 0.12 : 0);
    if (rng.chance(clamp(p, 0.03, 0.9))) { join(al, `${J(R.n(al), '은')} 동맹 ${J(R.n(b), '과')}의 맹약을 지켜 ${R.n(a)}에 맞섰다.`); shiftMoral(al.moral, 'honor', 0.04); }
    else if (al.moral.honor < 0 || isEvil(al)) { shiftMoral(al.moral, 'honor', -0.05); remember(b, 'n:' + al.id, -25); log('war', 1, `${J(R.n(al), '은')} 동맹 ${J(R.n(b), '을')} 외면했다.`); }
  }
  // 침공에 맞선 연합: 악한 나라나 너무 커진 나라가 이웃을 칠 때, 선하거나 중립인 이웃들이 모여든다
  const threat = isEvil(a) || a.towns.length > Math.max(8, b.towns.length * 3);
  if (!threat) return;
  let joined = 0;
  const near = Object.keys(b.contact).map(Number).map(i => S.nations[i]).filter(c => c && c.fallen == null && c !== a && c !== b && !atWar(c, a) && !c.allies.includes(a.id) && !b.allies.includes(c.id) && !pactBetween(c, a));
  for (const c of near) {
    if (joined >= 2) break;
    if (isGood(c)) {
      if (relOf(c, b) < -20 || atWar(c, b)) continue;
      const p = 0.05 + Math.max(0, moralScore(c.moral)) * 0.3 + (isEvil(a) ? 0.1 : 0) + (relOf(c, b) > 20 ? 0.1 : 0) + (memoryOf(c, 'n:' + a.id) < -20 ? 0.12 : 0) + (memoryOf(c, 'n:' + b.id) > 20 ? 0.1 : 0) + (a.towns.length > c.towns.length * 2 ? 0.08 : 0) - c.wars.length * 0.1;
      if (rng.chance(clamp(p, 0, 0.45))) { joined++; join(c, `${isEvil(a) ? '악한 ' : '거대한 '}${R.n(a)}의 침공에 맞서, ${J(R.n(c), '이')} ${R.n(b)}의 곁에 섰다.`); }
    } else if (isEvil(c) && !atWar(c, b) && relOf(c, b) < 15 && rng.chance(0.12)) {
      // 악한 이웃은 함께 싸우지 않고, 상처 입은 쪽의 빈틈을 노린다
      c.wars.push(b.id); b.wars.push(c.id); c.warStart[b.id] = b.warStart[c.id] = S.year; warBegan(c, b, '빈틈을 노려');
      remember(b, 'n:' + c.id, -35);
      log('war', 2, `${J(R.n(b), '이')} ${J(R.n(a), '과')} 싸우는 틈을 타, ${J(R.n(c), '이')} 그 등 뒤를 쳤다.`, locR(S.towns[b.capital].region)); markWar();
    }
  }
}

export function endWar(a, b, how) {
  const S = G.S;
  const ending = { kind: how === 'peace' ? 'peace' : how || 'unrecorded', transfers: [] };
  if (how === 'surrender') { ending.winner = a.id; ending.loser = b.id; ending.transfers = b.towns.slice(); }
  a.wars = a.wars.filter(x => x !== b.id); b.wars = b.wars.filter(x => x !== a.id);
  delete a.warStart[b.id]; delete b.warStart[a.id];
  const sa = (a.warScore || {})[b.id] || 0, sb = (b.warScore || {})[a.id] || 0;
  if (a.warScore) delete a.warScore[b.id]; if (b.warScore) delete b.warScore[a.id];
  if (how === 'peace' && a.fallen == null && b.fallen == null && Math.abs(sa - sb) >= 2) {
    const [W, L] = sa > sb ? [a, b] : [b, a], diff = Math.abs(sa - sb);
    if (homeLand(W) === homeLand(L) && L.towns.length <= 3 && W.pop > L.pop * 2.5 && G.rng.chance(0.5)) {
      for (const u of S.units) if (u.type === 'army' && ((u.nation === a.id && u.enemy === b.id) || (u.nation === b.id && u.enemy === a.id))) u.done = true;
      log('war', 2, `${J(R.n(L), '은')} 전쟁에 져 ${R.n(W)}의 속국이 되었고, 얼마 뒤 그 땅에 녹아들었다.`, locR(S.towns[L.capital].region));
      ending.kind = 'absorbed'; ending.winner = W.id; ending.loser = L.id; ending.transfers = L.towns.slice();
      absorb(W, L, true);
      warEnded(a, b, ending);
      return;
    }
    const cap = S.towns[W.capital];
    const give = L.towns.map(id => S.towns[id]).filter(t => t.id !== L.capital && landOf(t) === homeLand(W))
      .sort((x, y) => Math.hypot(wrapDx(x.x - cap.x), x.y - cap.y) - Math.hypot(wrapDx(y.x - cap.x), y.y - cap.y)).slice(0, Math.min(3, Math.floor(diff / 2)));
    for (const t of give) { L.towns = L.towns.filter(x => x !== t.id); W.towns.push(t.id); t.nation = W.id; t.loyalty = 0.35; }
    if (give.length) { ending.winner = W.id; ending.loser = L.id; ending.transfers = give.map(t => t.id); log('war', 2, `${J(R.n(L), '은')} 평화의 값으로 ${give.map(t => R.t(t)).join(', ')}${josa(give[give.length - 1].name, '을')} ${R.n(W)}에 내주었다.`); computeTerritory(); }
  }
  if (how === 'peace' && a.fallen == null && b.fallen == null) {
    a.truce[b.id] = b.truce[a.id] = S.year + 15 + G.rng.int(0, 25);
    shiftMoral(a.moral, 'mercy', 0.02); shiftMoral(b.moral, 'mercy', 0.02);
    setRel(a, b, relOf(a, b) + 25); remember(a, 'n:' + b.id, 6); remember(b, 'n:' + a.id, 6);
    log('war', a.towns.length + b.towns.length >= 8 ? 2 : 1, `${J(R.n(a), '과')} ${J(R.n(b), '이')} 칼을 거두고 평화를 맺었다.`);
  }
  for (const u of S.units) if (u.type === 'army' && ((u.nation === a.id && u.enemy === b.id) || (u.nation === b.id && u.enemy === a.id))) u.done = true;
  warEnded(a, b, ending);
}

function maybeAlly(a, b, rng) {
  const evilPair = isEvil(a) && isEvil(b), goodPair = isGood(a) && isGood(b);
  // 악한 이웃이 가까이 있으면 선한 나라들은 더 쉽게 손잡는다
  const evilNear = goodPair && [a, b].some(n => Object.keys(n.contact).some(i => { const o = G.S.nations[i]; return o.fallen == null && isEvil(o) && o.towns.length >= 4; }));
  const need = evilPair ? 68 : evilNear ? 38 : goodPair ? 48 : 55;
  if (a.allies.includes(b.id) || relOf(a, b) < need || !rng.chance(evilPair ? 0.04 : 0.06)) return;
  a.allies.push(b.id); b.allies.push(a.id);
  log('civ', 2, `${J(R.n(a), '과')} ${J(R.n(b), '이')} 서로 돕기로 맹약을 맺었다.`);
}

// 자치·공동방위 협약: 나라와 땅은 그대로 두고, 공격받을 때만 서로 돕는다.
const PACT_YEARS = 30, PACT_LIMIT = 4;
const activePact = (n, p = n.autonomyPact) => p && p.ended == null && p.until > G.S.year && n.fallen == null && G.S.nations[p.patron]?.fallen == null && G.S.nations[p.patron]?.towns.length > 0;
const pactBetween = (a, b) => activePact(a) && a.autonomyPact.patron === b.id ? a : activePact(b) && b.autonomyPact.patron === a.id ? b : null;

export function autonomyPartners(n) {
  const mine = activePact(n) ? [{ other: G.S.nations[n.autonomyPact.patron], pact: n.autonomyPact }] : [];
  return mine.concat(G.S.nations.filter(m => m.autonomyPact?.patron === n.id && activePact(m)).map(m => ({ other: m, pact: m.autonomyPact })));
}

function pactRecord(small, big, stage, message, cause, reason) {
  const entry = G.S.chron.length;
  const e = log('civ', 2, message, G.S.towns[small.capital] ? locR(G.S.towns[small.capital].region) : null, cause);
  e.autonomy = { stage, small: small.id, patron: big.id, ...(reason ? { reason } : {}) };
  return entry;
}

function closePact(small, big, reason) {
  const p = small.autonomyPact;
  p.ended = G.S.year; p.reopen = G.S.year + 12;
  pactRecord(small, big, 'ended', J(R.n(small), '과') + ' ' + J(R.n(big), '이') + ' 맺은 자치·공동방위 협약이 끝났다. ' + reason + '.', p.entry, reason);
}

export function autonomyYear(nations = alive()) {
  for (const small of nations) {
    const p = small.autonomyPact;
    if (!p || p.ended != null) continue;
    const big = G.S.nations[p.patron];
    if (!big || big.fallen != null || !big.towns.length) {
      if (big) closePact(small, big, '공동방위 상대가 무너졌다');
      else { p.ended = G.S.year; p.reopen = G.S.year + 12; }
    } else if (atWar(small, big)) closePact(small, big, '두 나라가 서로 무기를 들었다');
    else if (G.S.year >= p.until) {
      if (relOf(small, big) < 30 || !sameLand(small, big) || big.wars.length >= 4 || big.stability < 0.35) {
        closePact(small, big, '양국이 약속을 갱신하지 않았다');
      } else {
        p.until = G.S.year + PACT_YEARS;
        p.entry = pactRecord(small, big, 'renewed', J(R.n(small), '과') + ' ' + J(R.n(big), '이') + ' 자치와 공동방위 약속을 서른 해 더 이어 가기로 했다.', p.entry);
      }
    }
  }
}

function tryAutonomy(big, small, rng) {
  const S = G.S;
  if (S.autonomyPactsEnabled === false || big.towns.length < 12 || !small.towns.length || small.towns.length > 5 ||
      big.pop <= small.pop * 3 || (S.year + big.id + small.id) % 4 !== 0 || big.wars.length >= 4 ||
      small.autonomyPact?.reopen > S.year) return false;
  const parent = small.parent != null && small.parent !== big.id ? S.nations[small.parent] : null;
  const recovering = parent && parent.fallen == null && S.year - small.founded < 180;
  const threatened = small.wars.some(i => (S.nations[i]?.towns.length || 0) > small.towns.length) ||
    (recovering && relOf(small, parent) < 10);
  if (relOf(big, small) < (threatened ? 28 : 40) || activePact(big) || autonomyPartners(small).length || autonomyPartners(big).length >= PACT_LIMIT) return false;
  const why = threatened ? '외적을 막으면서도 나라의 이름을 지키고자' : recovering ? '되찾은 자치를 넘기지 않고자' : '왕좌와 세금을 스스로 맡으면서 국경을 지키고자';
  const ruler = S.heroes[big.ruler];
  const accept = 0.22 + (threatened ? 0.19 : 0) + (recovering ? 0.12 : 0) +
    (big.stability < 0.65 ? 0.13 : 0) + (big.moral.mercy || 0) * 0.12 + (big.moral.honor || 0) * 0.1 -
    Math.max(0, (ruler?.stats.amb ?? 5) - 5) * 0.04;
  if (!rng.chance(clamp(accept, 0.15, 0.89))) return false;
  const prior = recovering ? lastAbout(['n:' + parent.id, 'n:' + small.id], Math.min(180, S.year - small.founded + 2), e => /독립을 선언|되찾았다/.test(e.text)) : null;
  const entry = pactRecord(small, big, 'signed', J(R.n(small), '은') + ' ' + why + ' ' + R.n(big) + '에 합병 대신 공동방위를 청했다. 양국은 작은 나라의 왕좌와 땅, 세금을 그대로 두고 외적의 침공에 서로 돕기로 했다.', prior, why);
  small.autonomyPact = { patron: big.id, since: S.year, until: S.year + PACT_YEARS, entry };
  return true;
}

export function maybeUnite(a, b, rng) {
  const S = G.S;
  if (atWar(a, b) || pactBetween(a, b)) return;
  const pacts = S.workshopTreaties;
  if (pacts && ((pacts[a.id]?.from === b.id && S.year <= pacts[a.id].end) ||
    (pacts[b.id]?.from === a.id && S.year <= pacts[b.id].end))) return;
  const [big, small] = a.pop >= b.pop ? [a, b] : [b, a];
  // 작은 나라가 큰 이웃에 스스로 복속한다
  if (!sameLand(a, b)) return;
  // 합병의 확률에 묶이지 않고, 양국이 별도 외교 선택으로 협약을 검토한다.
  if (tryAutonomy(big, small, rng) || relOf(a, b) < 40) return;
  // 힘에 눌린 복속: 붐비는 땅에서 작은 나라는 훨씬 큰 이웃에게 무릎을 꿇는다
  if (!atWar(a, b) && landPair(a, b)) {
    const [bg, sm] = a.towns.length >= b.towns.length ? [a, b] : [b, a];
    const hl = homeLand(bg), crowd = S.nations.filter(x => x.fallen == null && x.capital != null && homeLand(x) === hl).length;
    const k = crowd > 5 ? 3 : 4;
    if (sm.towns.length <= 4 && bg.towns.length >= Math.max(3, sm.towns.length * k) && bg.pop > sm.pop * k && GOV[bg.gov].rank >= (crowd > 5 ? 1 : 2) && relOf(a, b) > (crowd > 5 ? -60 : -30)) {
      if (rng.chance((sm.towns.length === 1 ? 0.02 : 0.006) + Math.max(0, crowd - 4) * 0.005)) {
        log('civ', 2, `힘에 눌린 ${J(R.n(sm), '은')} 끝내 ${R.n(bg)}에 무릎을 꿇었다.`, locR(S.towns[sm.capital].region));
        absorb(bg, sm, true); return;
      }
    }
  }
  if (small.towns.length <= (big.towns.length >= 12 ? 5 : 3) && big.pop > small.pop * 3 && GOV[big.gov].rank >= 1 && (small.sp === big.sp || big.moral.tolerance > 0 || small.faith === big.faith) && (small.faith === big.faith || rng.chance(0.4)) && rng.chance(small.towns.length === 1 ? 0.12 : 0.07)) {
    log('civ', 2, `${J(R.n(small), '은')} 스스로 ${R.n(big)}의 깃발 아래로 들어갔다.`);
    absorb(big, small);
    return;
  }
  if (a.sp !== b.sp || GOV[a.gov].rank > 1 || GOV[b.gov].rank > 1 || !rng.chance(0.08)) return;
  absorb(big, small);
  if (GOV[big.gov].rank < 2 && big.towns.length >= 3) big.gov = 'league';
  log('civ', 2, `${J(R.n(small), '이')} ${J(R.n(big), '과')} 하나가 되었다. ${J(R.n(big), '은')} 이제 여러 무리를 거느린다.`);
}

// ── AI(또는 놀이하는 이)가 나라를 다스린다. 명령은 세계의 규칙 안에서 이루어진다 ──
export const NATION_ORDERS = { declare_war: '전쟁 선포 (target n:나라)', make_peace: '평화 제안 (상대가 받아들여야 한다)', propose_alliance: '동맹 제안', break_alliance: '동맹 끊기', send_army: '군대 보내기 (전쟁 중인 나라)', gift: '선물과 사절 (관계↑, 안정 조금↓)', policy: '나라의 방침 (military 군비·research 학문·growth 번영·peace 평화·faith 포교·balanced 균형)' };
export function nationOrder(n, kind, targetId, rng, o = {}) {
  const S = G.S;
  if (n.fallen != null) return '이미 무너진 나라다';
  const t = targetId != null ? S.nations[targetId] : null;
  if (kind !== 'policy' && (!t || t.fallen != null || t === n)) return '대상 나라가 없다';
  switch (kind) {
    case 'declare_war':
      if (atWar(n, t)) return '이미 전쟁 중이다';
      if (!n.contact[t.id]) return '아직 서로 만난 적이 없는 나라다';
      if (!sameLand(n, t) && !overseasOK(n, t) && seaRange(n) < 5) return '바다를 건널 배가 없다';
      if (n.truce[t.id] && S.year < n.truce[t.id]) { shiftMoral(n.moral, 'honor', -0.1); log('war', 2, `${J(R.n(n), '이')} 맺은 지 얼마 되지 않은 평화의 약속을 깼다.`); }
      declareWar(n, t, rng, o.reason || `${rulerTitle(n)}의 명으로`); return '전쟁을 선포했다';
    case 'make_peace': {
      if (!atWar(n, t)) return '전쟁 중이 아니다';
      const lead = ((n.warScore || {})[t.id] || 0) - ((t.warScore || {})[n.id] || 0);
      const p = 0.25 + t.weary * 0.3 + t.moral.mercy * 0.15 + (lead > 0 ? 0.15 : lead < 0 ? -0.1 : 0) + memoryOf(t, 'n:' + n.id) / 300;
      if (rng.chance(clamp(p, 0.05, 0.9))) { endWar(n, t, 'peace'); return '평화가 맺어졌다'; }
      log('war', 1, `${J(R.n(t), '은')} ${R.n(n)}의 평화 제안을 물리쳤다.`); return '상대가 거절했다';
    }
    case 'propose_alliance': {
      if (n.allies.includes(t.id)) return '이미 동맹이다';
      if (atWar(n, t)) return '전쟁 중인 나라와는 동맹할 수 없다';
      const evil = moralScore(t.moral) < -0.2 && moralScore(n.moral) < -0.2;
      const p = (relOf(n, t) - 10) / 80 + (evil ? -0.25 : 0) + memoryOf(t, 'n:' + n.id) / 200;
      if (rng.chance(clamp(p, 0, 0.9))) { n.allies.push(t.id); t.allies.push(n.id); log('civ', 2, `${J(R.n(n), '과')} ${J(R.n(t), '이')} 서로 돕기로 맹약을 맺었다.`); return '동맹이 맺어졌다'; }
      setRel(n, t, relOf(n, t) - 3); return '상대가 받아들이지 않았다';
    }
    case 'break_alliance':
      if (!n.allies.includes(t.id)) return '동맹이 아니다';
      n.allies = n.allies.filter(x => x !== t.id); t.allies = t.allies.filter(x => x !== n.id); setRel(n, t, relOf(n, t) - 30); remember(t, 'n:' + n.id, -20);
      log('civ', 2, `${J(R.n(n), '이')} ${R.n(t)}${josa(natName(t), '과')}의 맹약을 거두었다.`); return '동맹을 끊었다';
    case 'send_army':
      if (!atWar(n, t)) return '전쟁 중인 나라에만 군대를 보낼 수 있다';
      { const k = S.units.length; sendArmy(n, t, rng); return S.units.length > k ? '군대가 떠났다' : '보낼 군대가 없거나 길이 없다'; }
    case 'gift':
      setRel(n, t, relOf(n, t) + 15); remember(t, 'n:' + n.id, 12); n.stability = Math.max(0, n.stability - 0.03);
      log('civ', 1, `${J(R.n(n), '이')} ${R.n(t)}에 사절과 선물을 보냈다.`); return '관계가 좋아졌다';
    case 'policy': {
      const p = o.policy || 'balanced';
      if (p !== 'balanced' && !POLICY[p]) return '모르는 방침: ' + p;
      n.policy = p === 'balanced' ? null : p;
      log('civ', 1, `${J(R.n(n), '이')} 나라의 방침을 「${({ military: '군비', research: '학문', growth: '번영', peace: '평화', faith: '포교', balanced: '균형' })[p]}」으로 정했다.`); return '방침을 바꾸었다';
    }
  }
  return '모르는 명령: ' + kind;
}

function absorb(big, small, conquered = false) {
  const S = G.S;
  onNationGone(small, big);
  for (const tid of small.towns) { const t = S.towns[tid]; t.nation = big.id; t.loyalty = conquered ? 0.4 : 0.8; big.towns.push(tid); }
  small.towns = [];
  fallNation(small, conquered ? null : `${J(R.n(small), '은')} 이름만 남기고 ${R.n(big)} 속으로 녹아들었다.`, true);
  { const bt = techTier(big); for (const k of small.tech) if (!big.tech.includes(k) && (!conquered || TECH[k].tier <= bt || G.rng.chance(0.3))) big.tech.push(k); }
  for (const k of small.tech) checkLost(k);
  for (const k of small.spells) if (!big.spells.includes(k)) big.spells.push(k);
}

export function fallNation(n, msg, techInherited = false, cause = null) {
  const S = G.S;
  if (n.fallen != null) return;
  // 무엇 때문에 무너졌는가: 가장 가까운 싸움의 기록과, 치르던 전쟁을 선포한 기록
  const lastFight = lastAbout(['n:' + n.id], 3, e => e.cat === 'war');
  let declared = null; const WL = S.warlog || [];
  for (let i = WL.length - 1; i >= 0 && declared == null; i--) { const w = WL[i]; if (w.end == null && w.open != null && (w.a === n.id || w.b === n.id)) declared = w.open; }
  const fallCause = cause != null ? [].concat(cause) : [lastFight, declared].filter(x => x != null);
  for (const { other, pact } of autonomyPartners(n)) {
    const small = n.autonomyPact === pact ? n : other, big = small === n ? other : n;
    closePact(small, big, J(R.n(n), '이') + ' 무너졌다');
  }
  n.fallen = S.year;
  delete n.successionCrisis;
  for (const oid of n.wars) warEnded(n, S.nations[oid], { kind: 'fallen', loser: n.id });
  for (const o of S.nations) { o.wars = o.wars.filter(x => x !== n.id); o.allies = o.allies.filter(x => x !== n.id); }
  n.wars = []; n.allies = [];
  const r = S.heroes[n.ruler]; if (r && r.alive) { r.role = 'adventurer'; r.exiled = true; }
  onNationGone(n, null);
  if (!techInherited) for (const k of n.tech) checkLost(k);
  log('civ', 3, msg || `${J(R.n(n), '이')} 무너졌다. ${n.founded != null ? (S.year - n.founded) + '년 만의 일이었다.' : ''}`, null, fallCause.length ? fallCause : null);
  onNationFall(n);
}

// ── 전쟁: 군대가 실제로 걸어간다 ─────────────
export function civMonth(rng) {
  const S = G.S;
  for (const a of alive()) for (const bid of a.wars) {
    if (S.units.some(u => u.type === 'army' && u.nation === a.id && u.enemy === bid && !u.done)) continue;
    if (!rng.chance(0.06 + aggression(a))) continue;
    sendArmy(a, S.nations[bid], rng);
  }
  for (const u of S.units) {
    if (u.done || (u.type !== 'army' && u.type !== 'migrants')) continue;
    if (moveUnit(u)) {
      u.done = true;
      if (u.type === 'migrants') arriveMigrants(u, rng); else battle(u, rng);
    }
  }
}

function sendArmy(a, b, rng) {
  const S = G.S;
  const sea = seaRange(a);
  const srcs = a.towns.map(id => S.towns[id]).filter(t => t.pop * successionLevy(t, a) >= 60);
  if (!srcs.length) return;
  const byRegion = new Map(srcs.map(t => [t.region, t]));
  // 제 본토와 섬들까지는 걸어서·배로 가지만, 다른 대륙의 깊은 곳은 먼바다를 다스리는 나라만 노린다
  const home = homeLand(a), far = overseasOK(a, b);
  const reach = c => { const f = G.P.landmassOf[c]; return f === home || !isContinent(f) || far; };
  const res = bfs(srcs.map(t => t.region), sea, 12, c => G.townAtRegion[c] != null && S.towns[G.townAtRegion[c]].nation === b.id && reach(c), 1);
  if (!res.found.length) return;
  const c = res.found[0];
  const best = { t: byRegion.get(res.root.get(c)), c, res };
  const size = Math.round(Math.min(best.t.pop * 0.25 * successionLevy(best.t, a), a.pop * 0.08));
  if (size < 15) return;
  best.t.pop -= size;
  const gen = S.heroes.find(h => h.alive && h.nation === a.id && h.role === 'general' && !h.unit && grown(h) && !successionClaimant(a, h)) || (rng.chance(0.3) && grown(S.heroes[a.ruler]) ? S.heroes[a.ruler] : null);
  const target = S.towns[G.townAtRegion[best.c]];
  const u = spawnUnit('army', { nation: a.id, enemy: b.id, from: best.t.id, target: target.id, x: best.t.x, y: best.t.y, path: pathTo(best.res, best.c), tx: target.x, ty: target.y, speed: 4 * techMult(a, 'speed'), size, hero: gen && gen.alive ? gen.id : null });
  if (gen && gen.alive) gen.leading = u.id;
}

const POLICY = { military: { mil: 1.2, research: 0.85 }, research: { research: 1.35, mil: 0.9 }, growth: { growth: 1.25, mil: 0.95 }, peace: { research: 1.05 }, faith: {} };
const pol = (n, k) => (n.policy && POLICY[n.policy] && POLICY[n.policy][k]) || 1;
export function milPower(n) { return (n.guardian != null && G.S.dragons?.[n.guardian]?.alive ? 1.35 : 1) * pol(n, 'mil') * techMult(n, 'mil') * (1 + 0.12 * spellPow(n, 'war')) * archOf(G.S.species[n.sp]).mil * nationCurseMods(n).mil * nationSiteMods(n).war; }

function battle(u, rng) {
  const S = G.S, a = S.nations[u.nation], t = S.towns[u.target];
  const hero = u.hero != null ? S.heroes[u.hero] : null;
  if (hero) hero.leading = null;
  const home = S.towns[u.from];
  if (a.fallen != null || t.ruined != null || t.nation !== u.enemy || !atWar(a, S.nations[t.nation])) { if (home && home.ruined == null && home.nation === a.id) home.pop += u.size; return; }
  const b = S.nations[t.nation];
  const A = u.size * milPower(a) * (hero && hero.alive ? 1 + heroBaseStat(hero, 'str') * 0.04 + heroBaseStat(hero, 'wis') * 0.03 : 1) * rng.range(0.7, 1.3);
  const D = t.pop * 0.3 * milPower(b) * archOf(S.species[t.sp]).def * techMult(b, 'def') * (t.walls ? 1.5 : 1) * (1 + 0.12 * spellPow(b, 'ward')) * rng.range(0.7, 1.3);
  const bname = t.name + ' 전투';
  const before = { town: t.id, attacker: a.id, defender: b.id, commander: hero?.alive ? hero.id : null,
    army: u.size, capital: t.id === b.capital, fortified: !!t.walls, fallen: [] };
  const priorPop = t.pop;
  const report = (outcome, importance, line) => {
    const refs = outcome === 'defended' ? ' 목표는 ' + R.t(t) + '였다.' : ' 수비국은 ' + R.n(b) + '이었다.';
    const leader = before.commander == null ? '' : ' 공격군을 이끈 이는 ' + R.h(hero) + '.';
    const k = S.chron.length;
    const e = warBattle(a, b, { ...before, outcome }, k, importance, bname + ': ' + line + refs + leader, t);
    if(outcome==='razed'||outcome==='looted') e.civilLoss={kind:'war',incident:'war:'+(e.battle?.war??[a.id,b.id].sort((x,y)=>x-y).join(':')),people:priorPop*(outcome==='razed'?1:0.7),region:t.region};
    recordTechShock(b, t, outcome, k, priorPop);
    return e;
  };
  let entry;
  addSpRel(a.sp, t.sp, -2);
  const tsp = S.species[t.sp];
  if (A > D) {
    tsp.losses = (tsp.losses || 0) + 1;
    (a.warScore = a.warScore || {})[b.id] = (a.warScore[b.id] || 0) + (b.capital === t.id ? 2 : 1);
    const loss = 0.3 * D / A;
    const survivors = Math.round(u.size * (1 - loss));
    a.conquests++; b.weary += 0.3; a.weary += 0.1;
    const cruel = a.moral.mercy < -0.35 || (hero && hero.moral.mercy < -0.5) || !!tyrantOf(a);
    if ((cruel && rng.chance(0.6)) || rng.chance(0.12 + (a.moral.mercy < 0 ? 0.1 : 0))) {
      t.pop *= 0.3; shiftMoral(a.moral, 'mercy', -0.05);
      if (hero) shiftMoral(hero.moral, 'mercy', -0.08);
      remember(b, 'n:' + a.id, -15);
      if (t.pop < 60 || rng.chance(0.3)) {
        entry = report('razed', 3, J(R.n(a), '이') + ' 이겼고 ' + J(R.t(t), '은') + ' 잿더미가 되었다.');
        ruinTown(t, J(R.n(a), '이') + ' ' + J(R.t(t), '을') + ' 불태웠다. 살아남은 이는 거의 없었다.');
      } else entry = report('looted', t.pop > 3000 ? 2 : 1, J(R.n(a), '이') + ' ' + J(R.t(t), '을') + ' 짓밟고 약탈했다.');
      if (home && home.ruined == null) home.pop += survivors;
    } else {
      t.pop *= 0.75; t.pop += survivors * 0.5; if (home && home.ruined == null) home.pop += survivors * 0.5;
      const wasCap = b.capital === t.id;
      remember(b, 'n:' + a.id, wasCap ? -30 : -8);
      if (wasCap) { onCapitalTaken(a, b); if (rng.chance(0.4)) loseTech(b, `수도 ${R.t(t)}${josa(t.name, '이')} 함락되며 도서관과 공방이 불타,`, rng); }
      entry = report('captured', wasCap ? 3 : t.pop > 4000 ? 2 : 1, J(R.n(a), '이') + ' ' + J(R.t(t), '을') + ' 손에 넣었다.');
      b.towns = b.towns.filter(x => x !== t.id); a.towns.push(t.id); t.nation = a.id; t.loyalty = 0.3;
      if (a.moral.mercy > 0.3) shiftMoral(a.moral, 'mercy', 0.01);
      if (hero) G.hooks.heroDeed(hero, 'conquer', t);
      if (!b.towns.length) fallNation(b, `${J(R.n(b), '은')} 마지막 도시 ${J(R.t(t), '을')} 잃고 사라졌다.`);
      else if (b.towns.length <= 2 && a.pop > b.pop * 3 && rng.chance(0.35 + a.moral.mercy * 0.15)) {
        log('war', 2, `더는 버틸 수 없게 된 ${J(R.n(b), '이')} ${R.n(a)}에 항복했다. 남은 도시들은 ${R.n(a)}의 것이 되었다.`, { x: t.x, y: t.y });
        endWar(a, b, 'surrender'); absorb(a, b, true);
      }
      else if (wasCap) { b.capital = b.towns.slice().sort((x, y) => S.towns[y].pop - S.towns[x].pop)[0]; b.stability -= 0.2; }
    }
    if (b.fallen == null && !b.towns.length) fallNation(b);
    if (rng.chance(0.15)) {
      const fallen = killDefender(b, rng, bname);
      if (fallen != null) entry.battle.fallen.push(fallen);
    }
  } else {
    b.weary += 0.1; a.weary += 0.25;
    (b.warScore = b.warScore || {})[a.id] = (b.warScore[a.id] || 0) + 1;
    t.pop *= 0.92;
    if (home && home.ruined == null) home.pop += u.size * 0.4;
    entry = report('defended', 1, J(R.n(b), '이') + ' ' + R.n(a) + '의 군대를 물리쳤다.');
    if (hero && hero.alive && rng.chance(0.25)) {
      heroDies(hero, bname + '에서 쓰러졌다');
      if (!hero.alive) entry.battle.fallen.push(hero.id);
    }
  }
  computeTerritory();
}

function killDefender(b, rng, bname) {
  const S = G.S;
  const hs = S.heroes.filter(h => h.alive && h.nation === b.id && (h.role === 'general' || h.role === 'ruler') && grown(h));
  const v = hs.length ? rng.pick(hs) : null;
  if (v && (v.darkLord == null || rng.chance(0.15))) {
    heroDies(v, bname + '에서 목숨을 잃었다');
    if (!v.alive) return v.id;
  }
  return null;
}

export function ruinTown(t, msg, options = {}) {
  const S = G.S, n = S.nations[t.nation];
  t.ruined = S.year; t.ruinWhy = t.ruinWhy || msg; t.lastNation = n.id; t.pop = 0;
  n.towns = n.towns.filter(x => x !== t.id);
  G.townAtRegion[t.region] = null;
  if (!options.quiet) log('war', 2, msg, { x: t.x, y: t.y }, causeFromText(msg, ['t:' + t.id], 30) ?? lastAbout(['t:' + t.id], 15, e => e.imp >= 2));
  if (!n.towns.length) fallNation(n, options.fallText, false, options.cause);
  else if (n.capital === t.id) n.capital = n.towns[0];
  if (!options.batch) computeTerritory();
}

// ── 기술 ─────────────────────────────
// 먹이사슬이 도시를 흔든다: 둘레의 사냥감이나 물고기가 눈에 띄게 줄면 사냥꾼과 어부가 떠나고, 그 일이 기록에 남는다 (판정에 난수 없음)
function foodChain(t, n) {
  const S = G.S, r = G.P.regions[t.region]; if (!r || t.ruined != null || t.pop < 120) return;
  for (const [key, f, what, text] of [
    ['game', gameFill(r), '사냥감', '둘레의 사냥감이 씨가 말랐다. 사냥꾼들은 먼 땅으로 떠났고, 남은 이들은 곡식과 가축에 더 기대야 했다.'],
    ['fish', fishFill(r), '물고기', '앞바다의 물고기가 눈에 띄게 줄었다. 어부들이 배를 접고 떠났고, 포구는 한산해졌다.'],
  ]) {
    const had = '_had' + key, lost = '_lost' + key;
    if (f >= 0.35) { t[had] = true; t[lost] = false; }
    else if (f < 0.08 && t[had] && !t[lost]) {
      t[lost] = true; t[had] = false; t.pop *= 0.92;
      log('civ', 2, `${J(R.t(t), '은')} ${text}`, { x: t.x, y: t.y }, lastAbout(['t:' + t.id], 40, e => e.imp >= 2) ?? null);
    }
  }
}

export function techYear(n, rng) {
  const S = G.S;
  if (n.techCollapse?.until > S.year) return;
  // 교역 상대: 싸우지 않고, 사이가 아주 나쁘지 않은 이웃
  const partners = Object.keys(n.contact).map(Number).filter(id => { const m = S.nations[id]; return m.fallen == null && !n.wars.includes(id) && (n.rel[id] ?? 0) > -15; }).length;
  n.partners = partners;
  const trade = 0.35 + 0.18 * Math.min(partners, 6);
  const top = techTier(n);
  // 평화와 안정이 이어지면 궤도에 오른다
  if (!n.wars.length && n.stability > 0.5) n.techRun = (n.techRun || 0) + 1; else n.techRun = Math.max(0, (n.techRun || 0) - 3);
  const momentum = 1 + Math.min(1, (n.techRun || 0) / 150);
  const base = Math.pow(Math.max(1, n.pop), 0.4) / 18 * (S.species[n.sp].ageless ? 1.7 : 1) * techMult(n, 'research') * pol(n, 'research') * archOf(S.species[n.sp]).craft * (S.species[n.sp].feral ? 0.38 : 1) * nationSiteMods(n).wisdom * (0.5 + n.stability * 0.7);
  n.research += base * trade * momentum;
  // 모래성: 흔들리고, 고립되고, 싸우는 나라는 쌓은 것을 잃는다
  let risk = 0;
  if (n.stability < 0.4) risk += (0.4 - n.stability) * 0.25;
  risk += n.wars.length * 0.015;
  if (partners < 2 && top >= 5) risk += 0.03;
  risk *= 1 + Math.max(0, top) * 0.08;
  if (top >= 2 && rng.chance(risk)) {
    if (n.stability < 0.2 && top >= 4 && rng.chance(0.35)) {
      const k = rng.int(2, 4);
      log('civ', 2, `${R.n(n)}에 암흑기가 닥쳤다. 도서관이 불타고 장인들이 흩어지며 여러 기술이 한꺼번에 잊혔다.`);
      for (let i = 0; i < k; i++) loseTech(n, '', rng, true);
    } else loseTech(n, partners < 2 && top >= 5 ? '바깥과의 교류가 끊긴 채 세대가 바뀌며' : n.wars.length ? '긴 전쟁에 장인들이 끌려가며' : '나라가 흔들리는 동안', rng);
    n.techRun = 0;
  }
  const maxTier = techTier(n);
  // 시대의 문턱: 지금 시대의 기술을 거의 다 알아야 다음 시대 기술을 시작한다
  const tierCount = t => TECHS.filter(x => x.tier === t).length;
  const knownIn = t => n.tech.filter(k => TECH[k].tier === t).length;
  const gate = t => t === 0 || knownIn(t - 1) >= tierCount(t - 1) - 1;
  const ctx = techContext(n);
  const avail = TECHS.filter(t => !n.tech.includes(t.key) && t.tier <= maxTier + 1 && gate(t.tier) && (t.req || []).every(k => n.tech.includes(k)) && needsMet(t, ctx));
  if (!avail.length) return;
  const low = Math.min(...avail.map(a => a.tier));
  // 전쟁 중에는 군사 기술이 먼저 나온다
  const pool = avail.filter(x => x.tier <= low + 1);
  const t = n.wars.length ? (rng.wpick(pool, x => x.mil || x.def ? 3 : 1) || rng.pick(pool)) : rng.pick(pool);
  const known = S.nations.some(m => m !== n && m.fallen == null && m.tech.includes(t.key) && n.contact[m.id] && !n.wars.includes(m.id));
  let cost = 40 * Math.pow(2.6, t.tier) * (1 + Math.max(0, t.tier - 2) * 0.6) * (known ? 0.6 : 1);
  if (n.wars.length) cost *= t.mil || t.def ? 0.7 : 1.4;
  if (t.tier >= 5 && partners < 2) cost *= 3;
  if (n.research < cost) return;
  n.research -= cost; n.tech.push(t.key);
  recordTechRecovery(n, t.key);
  if (!S.firsts['tech-' + t.key]) {
    S.firsts['tech-' + t.key] = S.year;
    const newEra = !S.firsts['era-' + t.tier];
    if (newEra) S.firsts['era-' + t.tier] = S.year;
    log('civ', t.tier >= 2 ? 3 : 2, `${J(R.n(n), '이')} 세상에서 처음으로 「${t.name}」${josa(t.name, '을')} 알아냈다.${newEra && t.tier > 0 ? ` 세상이 ${eraName(t.tier)}에 들어섰다.` : ''}`, locR(S.towns[n.capital].region));
  } else if (S.lostTech && S.lostTech[t.key]) {
    log('civ', 3, `오랫동안 잊혀 있던 「${t.name}」${josa(t.name, '을')} ${J(R.n(n), '이')} 다시 찾아냈다.`, locR(S.towns[n.capital].region));
    delete S.lostTech[t.key];
  }
}

// 이 나라가 지금 갖춘 조건
export function techContext(n) {
  const S = G.S, P = G.P;
  const regs = n.towns.map(id => P.regions[S.towns[id].region]);
  const own = P.regions.filter(r => S.owner[r.id] === n.id);
  return {
    coast: regs.some(r => r.coast) ? 1 : 0, ore: own.some(r => r.land && r.elev > 0.28) || regs.some(r => r.elev > 0.22) ? 1 : 0,
    river: regs.some(r => r.river > P.RIV.river) ? 1 : 0, pop: n.pop, towns: n.towns.length, partners: n.partners || 0,
    peace: n.techRun || 0, gov: GOV[n.gov].rank, magic: n.spells.length, spells: new Set(n.spells.map(id => S.spells[id].effect)),
  };
}
export function needsMet(t, c) {
  const nd = t.need; if (!nd) return true;
  for (const [k, v] of Object.entries(nd)) {
    if (k === 'spell') { if (!c.spells.has(v)) return false; }
    else if ((c[k] ?? 0) < v) return false;
  }
  return true;
}

// 기술을 잊는다. 마지막으로 알던 나라마저 잊으면 세상에서 사라진다
export function loseTech(n, why, rng, quiet) {
  const S = G.S;
  const top = techTier(n); if (top < 2) return;
  const cand = n.tech.filter(k => TECH[k].tier >= top - 1 && !n.tech.some(o => TECH[o].tier > TECH[k].tier && TECH[o].tier === top + 1));
  if (!cand.length) return;
  const k = rng.pick(cand); n.tech = n.tech.filter(x => x !== k);
  // 그 기술에 기대던 윗단계 기술도 함께 무너진다
  const fall = n.tech.filter(x => (TECH[x].req || []).includes(k)); for (const x of fall) { n.tech = n.tech.filter(y => y !== x); checkLost(x); }
  if (!quiet) log('civ', 1, `${why} ${J(R.n(n), '은')} 「${TECH[k].name}」${josa(TECH[k].name, '을')} 잊었다.`);
  checkLost(k);
}
export function checkLost(k, cause) {
  const S = G.S;
  if (!S.firsts['tech-' + k]) return;
  if (S.nations.some(m => m.fallen == null && m.tech.includes(k))) return;
  S.lostTech = S.lostTech || {};
  if (S.lostTech[k]) return;
  S.lostTech[k] = S.year;
  log('civ', 3, `세상에서 「${TECH[k].name}」${josa(TECH[k].name, '을')} 아는 이가 모두 사라졌다. 그것은 잊힌 기술이 되었다.`, null, cause);
}

// ── 마법 익히기 ─────────────────────────
function magicYear(n, rng) {
  const S = G.S, P = G.P;
  const sp = S.species[n.sp];
  const mm = techMult(n, 'magic');
  // Keep discovery order and random draws; avoid scanning a centuries-old spellbook for every candidate.
  const known = new Set(n.spells);
  const discover = (sid, from) => {
    learnSpell(n, sid, from);
    known.add(sid);
  };
  for (const tid of n.towns) {
    const t = S.towns[tid];
    const near = new Set([t.region, ...P.regions[t.region].nb]);
    for (const s of S.sites) {
      if (s.sanctum || !s.spells.length) continue;
      if (!near.has(s.region)) continue;
      for (const sid of s.spells) {
        if (known.has(sid)) continue;
        if (rng.chance(0.03 * S.species[t.sp].magic * mm * archOf(S.species[t.sp]).magic * nationSiteMods(n).magic * epochMod('magic'))) discover(sid, `${placeOf(s.region)}의 ${s.kind} ${R.x(s)}에서`);
      }
    }
  }
  // 이웃과 동맹에게서 배운다
  for (const aid of [...n.allies, ...Object.keys(n.contact).map(Number)]) {
    const m = S.nations[aid]; if (!m || m.fallen != null || atWar(n, m)) continue;
    for (const sid of m.spells) if (!known.has(sid) && rng.chance(0.004 * sp.magic * mm * (n.allies.includes(m.id) ? 3 : 1) * (n.faith === m.faith ? 1.5 : 1))) discover(sid, `${R.n(m)}에게서`);
  }
}

export function learnSpell(n, sid, from) {
  const S = G.S, s = S.spells[sid];
  n.spells.push(sid); if (!s.knownBy.includes(n.id)) s.knownBy.push(n.id);
  if (s.firstLearned == null && s.creator.t === 'h') s.firstLearned = S.year;
  if (s.firstLearned == null) {
    s.firstLearned = S.year;
    log('magic', 3, `${J(R.n(n), '이')} ${from} 마법 ${R.m(s)}(${EFFECTS[s.effect]})${josa(s.name, '을')}` + ` 처음으로 익혔다. 불멸자의 힘이 필멸자의 손에 들어왔다.`, locR(S.towns[n.capital].region));
  }
}

// ── 나라의 형태, 안정, 반란 ─────────────────
function govYear(n, rng) {
  const S = G.S;
  const k = n.towns.length, rank = GOV[n.gov].rank;
  n.peak = Math.max(n.peak || 0, k);
  let ng = n.gov;
  const hasT = x => n.tech.includes(x);
  if (rank === 0 && (k >= 2 || n.tech.length >= 3)) ng = 'tribe';
  if (rank <= 2 && hasT('writing') && k >= 3) {
    const f = n.faith != null ? S.faiths[n.faith] : null;
    ng = hasT('magetower') && rng.chance(0.5) ? 'magocracy' : f && rng.chance(0.25) ? 'theocracy' : hasT('law') && hasT('coin') && n.moral.tolerance > 0.2 && rng.chance(0.3) ? 'republic' : 'kingdom';
  }
  if (rank === 3 && k >= 9 && n.conquests >= 3) ng = 'empire';
  if (ng !== n.gov) {
    const old = R.n(n); n.gov = ng;
    log('civ', GOV[ng].rank >= 3 ? 3 : 2, `${J(old, '은')} 이제 ${J(R.n(n), '이')} 되었다.${ng === 'empire' ? ' 많은 땅과 많은 종족이 한 왕좌 아래 묶였다.' : ''}`, locR(S.towns[n.capital].region));
  }
  // 안정
  const ruler = S.heroes[n.ruler];
  const reach = 5 + GOV[n.gov].rank * 3 + (hasT('writing') ? 2 : 0) + (hasT('law') ? 4 : 0) + (hasT('wheel') ? 2 : 0) + (hasT('coin') ? 2 : 0) + (hasT('printing') ? 4 : 0) + (hasT('steam') || hasT('runeengine') ? 6 : 0);
  let st = 0.72 - 0.012 * Math.max(0, k - reach) + (ruler ? (heroBaseStat(ruler, 'cha') - 5) * 0.03 : -0.2) - n.weary * 0.15 + nationCurseMods(n).stab;
  for (const x of n.tech) if (TECH[x].stab) st += TECH[x].stab;
  if (n.wars.length) st -= 0.05 * n.wars.length;
  if (ruler && ruler.traits.includes('광기 어린')) st -= 0.15;
  // 굶주린 백성은 왕좌를 원망한다 (곳간을 연 자비로운 나라는 덜 흔들린다)
  if (n.hunger > 0.02) st -= Math.min(0.45, n.hunger * 1.2) * (n.moral.mercy > 0.3 ? 0.7 : 1);
  // 폭정은 반란을 부른다: 크고 악한 나라일수록 흔들린다
  { const ms = moralScore(n.moral); if (ms < -0.2) st -= (-ms) * (0.15 + Math.min(0.25, k * 0.012)); else if (ms > 0.2) st += ms * 0.08; }
  st += nationSiteMods(n).peace - nationSiteMods(n).dread * 0.03;
  n.stability = clamp(n.stability + (st - n.stability) * 0.3, 0, 1);
  n.weary = Math.max(0, n.weary * 0.85 - 0.02);
  // 도시들의 충성
  const cap = S.towns[n.capital];
  for (const tid of n.towns) {
    const t = S.towns[tid]; if (t.id === n.capital) { t.loyalty = 1; continue; }
    const d = Math.hypot(wrapDx(t.x - cap.x), t.y - cap.y);
    let target = n.stability + 0.4 - d / (260 * G.P.W / 512);
    const foreign = t.sp !== n.sp, ms = moralScore(n.moral);
    // 차별: 다른 종족을 품지 못하는 나라일수록 그들의 마음이 떠난다
    if (foreign) target -= 0.12 + Math.max(0, -spRel(t.sp, n.sp)) / 300 + Math.max(0, -n.moral.tolerance) * 0.25 - Math.max(0, n.moral.tolerance) * 0.08;
    // 정복당한 땅의 옛 기억과 다른 믿음
    if (t.origNation !== n.id) { target -= 0.08; const o = S.nations[t.origNation]; if (o && o.faith != null && n.faith != null && o.faith !== n.faith) target -= 0.06; if (o && o.fallen != null && S.year - o.fallen < 300) target -= 0.04; }
    // 지나친 폭정
    if (ms < -0.25) target -= (-ms - 0.25) * (foreign || t.origNation !== n.id ? 0.6 : 0.3);
    // 바다 건너의 땅
    if (landOf(t) !== landOf(cap)) target -= seaRange(n) >= 12 ? 0.1 : 0.25;
    if (t.pop > cap.pop * 0.8 && rng.chance(0.3)) target -= 0.15; // 수도와 겨루는 큰 도시
    // 굶주린 도시: 수도가 곡식을 거두어 가면 마음이 떠난다
    if (t.hunger > 0.03) target -= Math.min(0.7, t.hunger * 1.6);
    if (S.workshopsEnabled !== false && t.workshopCharter?.nation === n.id && !t.workshopCharter.review) target += 0.12;
    if (successionCharter(t, n)) target += 0.14;
    t.loyalty = clamp(t.loyalty + (target - t.loyalty) * 0.2, 0, 1);
  }
  // 반란
  const restless = n.towns.map(id => S.towns[id]).filter(t => t.id !== n.capital && t.loyalty < 0.15);
  if (!restless.length) return;
  const share = restless.length / k;
  // 대분열: 나라의 절반 넘게 마음이 떠났고 왕좌가 흔들리면, 여러 땅이 한꺼번에 떨어져 나간다
  if (k >= 15 && share > 0.5 && rng.chance(0.01 + (n.stability < 0.35 ? 0.03 : 0) + (S.heroes[n.ruler] ? 0 : 0.03))) {
    log('war', 3, `${J(R.n(n), '이')} 안에서부터 갈라졌다. 오래 억눌렸던 땅들이 저마다 깃발을 올렸다.`, locR(S.towns[n.capital].region));
    for (let i = 0; i < 2 + Math.floor(k / 25) && n.fallen == null; i++) {
      const left = n.towns.map(id => S.towns[id]).filter(t => t.id !== n.capital && t.loyalty < 0.25);
      if (!left.length) break;
      rebellion(n, left, rng, true);
    }
    return;
  }
  const tries = 1 + Math.floor(restless.length / 20);
  for (let i = 0; i < tries && n.fallen == null; i++) {
    const left = restless.filter(t => t.nation === n.id);
    const starving = left.some(t => t.hunger > 0.12);
    if (left.length && rng.chance(0.025 + Math.min(0.06, restless.length * 0.006) + (n.prophecyShock === S.year ? 0.3 : 0) + (starving ? Math.min(0.2, n.hunger * 0.8 + 0.05) : 0))) rebellion(n, left, rng);
  }
}

function rebellion(n, restless, rng, wide = false) {
  const S = G.S;
  const lead = restless.sort((a, b) => b.pop - a.pop)[0];
  const kin = t => (lead.sp !== n.sp ? t.sp === lead.sp : true) || (lead.origNation !== n.id && t.origNation === lead.origNation);
  const group = [lead, ...restless.filter(t => t !== lead && kin(t) && landOf(t) === landOf(lead) && (landOf(lead) !== homeLand(n) || Math.hypot(wrapDx(t.x - lead.x), t.y - lead.y) < (wide ? 70 : lead.sp !== n.sp || lead.origNation !== n.id ? 45 : 30) * G.P.W / 512))];
  const old = lead.origNation !== n.id ? S.nations[lead.origNation] : null;
  const reborn = old && old.fallen != null && old.sp === lead.sp;
  const why = lead.hunger > 0.12 ? 'hunger' : lead.sp !== n.sp && n.moral.tolerance < 0 ? 'race' : moralScore(n.moral) < -0.25 ? 'tyrant' : old ? 'old' : landOf(lead) !== landOf(S.towns[n.capital]) ? 'sea' : '';
  const sp = S.species[lead.sp];
  const rebel = S.heroes.find(h => h.alive && h.nation === n.id && h.role !== 'ruler' && h.stats.amb >= 7 && grown(h) && h.companionOf == null && !h.ctrl && !h.unit) || makeHero(n, { role: 'general', sp: lead.sp });
  for (const t of group) { n.towns = n.towns.filter(x => x !== t.id); G.townAtRegion[t.region] = null; }
  const nn = foundNation(sp, lead.region, { gov: GOV[n.gov].rank >= 3 ? 'kingdom' : 'tribe', pop: lead.pop, parent: n.id, moral: moralScore(n.moral) < -0.15 ? { mercy: n.moral.mercy + 0.5, honesty: n.moral.honesty + 0.3, tolerance: n.moral.tolerance + 0.2, honor: n.moral.honor + 0.4 } : { ...n.moral, honor: n.moral.honor - 0.1 }, tech: n.tech, spells: n.spells, faith: n.faith, silent: true, ruler: rebel.id, townName: lead.name });
  if (moralScore(n.moral) < -0.15) { for (const f of Object.keys(FACETS)) rebel.moral[f] = clamp(rebel.moral[f] + 0.4, -1, 1); }
  // 처음 세운 자리 대신 원래 도시를 그대로 넘긴다
  const fresh = S.towns[nn.capital];
  S.towns.pop(); nn.towns = []; G.townAtRegion[fresh.region] = null;
  for (const t of group) { t.nation = nn.id; t.loyalty = 0.9; nn.towns.push(t.id); G.townAtRegion[t.region] = t.id; }
  nn.capital = lead.id;
  for (const t of group) t.origNation = nn.id;
  rebel.nation = nn.id;
  nn.memory = Object.assign({}, n.memory || {}, reborn && old.memory ? old.memory : {});
  remember(nn, 'n:' + n.id, -50);
  if (reborn) { nn.name = old.name; nn.meaning = old.meaning; nn.hue = old.hue; nn.reborn = old.id; }
  setRel(n, nn, -80);
  const hv = harvest(landOf(lead) ?? 0, S.year);
  const cause = why === 'hunger' ? `${hv.kind === '큰 흉년' || hv.kind === '흉년' ? hv.kind + '이 든 해, ' : ''}굶주림에 지친 백성이 곳간을 부수고 들고일어났다. ` : why === 'race' ? `차별에 지친 ${J(R.s(sp), '이')} 들고일어났다. ` : why === 'tyrant' ? `폭정을 견디다 못한 사람들이 들고일어났다. ` : why === 'old' ? `빼앗긴 옛 나라를 잊지 않은 이들이 들고일어났다. ` : why === 'sea' ? `바다 건너 먼 왕좌의 명령은 더 닿지 않았다. ` : '';
  log('war', 3, `${cause}${R.n(n)}의 ${J(R.t(lead), '이')} 등을 돌렸다. ${J(R.h(rebel), '이')} ${group.length > 1 ? `${group.length}개 도시를 이끌고 ` : ''}${reborn ? `옛 ${J(R.n(nn), '을')} 되찾았다.` : `${J(R.n(nn), '을')} 세워 독립을 선언했다.`}`, { x: lead.x, y: lead.y });
  declareWar(n, nn, rng, '반역자를 벌하겠다며');
  computeTerritory();
}

// ── 성향이 자연스럽게 움직인다 ─────────────────
function moralYear(n, rng) {
  const S = G.S;
  memoryYear(n);
  const ruler = S.heroes[n.ruler];
  if (ruler && ruler.alive) blendMoral(n.moral, ruler.moral, 0.03);
  if (n.faith != null) blendMoral(n.moral, S.faiths[n.faith].tenets, 0.015);
  if (!n.wars.length) { shiftMoral(n.moral, 'mercy', 0.006); if (n.stability > 0.6) { shiftMoral(n.moral, 'honor', 0.003); shiftMoral(n.moral, 'honesty', 0.003); } }
  // 극단으로 치우친 성향은 세대가 바뀌며 조금씩 누그러진다
  for (const k of Object.keys(FACETS)) if (Math.abs(n.moral[k]) > 0.6) shiftMoral(n.moral, k, -Math.sign(n.moral[k]) * 0.004);
  if (n.towns.some(id => S.towns[id].sp !== n.sp)) shiftMoral(n.moral, 'tolerance', 0.004);
  // 평화와 교역, 배움은 사람들을 온화하게 한다
  if (!n.wars.length && n.stability > 0.45) {
    const civ = 0.0008 + (n.tech.includes('law') ? 0.0005 : 0) + (n.tech.includes('philosophy') ? 0.0008 : 0) + (n.tech.includes('printing') ? 0.0005 : 0) + Math.min(3, n.partners || 0) * 0.0003;
    for (const k of Object.keys(FACETS)) { const goal = k === 'tolerance' ? 0.05 : 0.12; if (n.moral[k] < goal) shiftMoral(n.moral, k, civ); }
  }
  // 폭정에 지친 백성은 다음 세대의 왕을 다르게 길러 낸다
  { const ms = moralScore(n.moral); if (ms < -0.3 && n.stability < 0.5) for (const k of Object.keys(FACETS)) if (n.moral[k] < 0) shiftMoral(n.moral, k, 0.006); }
  for (const k of Object.keys(FACETS)) shiftMoral(n.moral, k, rng.gauss() * 0.01);
}

function faithYear(rng) {
  const S = G.S;
  // 신이 물러난 뒤의 믿음은 세대를 거치며 사람의 얼굴을 닮아 간다
  for (const f of S.faiths || []) {
    if (isCreatorFaith(f)) continue; // 지은 이는 처음부터 손대지 않기로 한 이이니, 떠난 것이 아니다
    const st = S.imms[f.deity]?.state;
    if (!['withdrawn', 'sealed', 'slain'].includes(st)) continue;
    for (const k of Object.keys(f.tenets)) { const goal = k === 'tolerance' ? 0 : 0.08; f.tenets[k] += (goal - f.tenets[k]) * 0.001; }
  }
  for (const n of alive()) {
    if (n.faith == null) { if (rng.chance(0.02)) assignFaith(n, rng); continue; }
    // 같은 신앙끼리 칼을 겨누면 갈라진다
    const f = S.faiths[n.faith];
    // 섬기던 불멸자가 봉인되거나 쓰러진 뒤, 응답 없는 세월이 길어지면 몇몇 나라는 그 위를 올려다본다
    if (!isCreatorFaith(f)) {
      const im0 = S.imms[f.deity];
      if (im0 && ['sealed', 'fallen', 'withdrawn'].includes(im0.state) && rng.chance(im0.state === 'withdrawn' ? 0.0003 : 0.0012)) {
        takeCreatorFaith(n, rng, `${J(R.i(im0), '이')} 오래 응답하지 않아`);
        continue;
      }
    }
    for (const eid of n.wars) {
      const e = S.nations[eid];
      if (e.faith === n.faith && rng.chance(0.08)) {
        const nf = foundFaith(n, f.deity, f.id, rng);
        f.schisms++;
        n.faith = nf.id;
        log('civ', 2, `${J(faithTok(f), '을')} 함께 섬기던 ${J(R.n(n), '과')} ${J(R.n(e), '이')} 서로를 이단이라 불렀다. ${J(R.n(n), '은')} ${faithTok(nf)}${josa('교', '을')} 따로 세웠다.`);
        break;
      }
    }
    // 이웃에게 믿음이 번진다
    if (rng.chance(n.policy === 'faith' ? 0.07 : 0.02)) {
      const nb = Object.keys(n.contact).map(i => S.nations[i]).filter(m => m.fallen == null && m.faith !== n.faith && !atWar(n, m) && m.moral.tolerance > -0.3 && memoryOf(m, 'i:' + f.deity) > -20 && memoryOf(m, 'n:' + n.id) > -30);
      if (nb.length) {
        const m = rng.pick(nb);
        if (rng.chance(0.15)) { const old = m.faith; m.faith = n.faith; log('civ', 1, `${J(R.n(m), '이')} ${faithTok(S.faiths[n.faith])}${josa('교', '을')} 받아들였다.`); if (old != null) shiftMoral(m.moral, 'tolerance', 0.03); }
      }
    }
  }
}

function hybridYear(rng) {
  const S = G.S, P = G.P;
  if (!rng.chance(0.2)) return;
  for (const n of alive()) {
    const ts = n.towns.map(id => S.towns[id]);
    for (const t of ts) {
      if (!rng.chance(0.004)) continue;
      const other = ts.find(o => o.sp !== t.sp && P.regions[t.region].nb.includes(o.region));
      if (!other) continue;
      const a = S.species[t.sp], b = S.species[other.sp];
      if (spRel(a.id, b.id) < -20) continue;
      const c = hybridize(a, b, t.region, rng, null);
      c.sentient = true; c.intel = Math.max(a.intel, b.intel);
      c.arch = a.arch === b.arch ? a.arch : rng.chance(0.5) ? rng.pick([a.arch, b.arch]) : 'kin'; customsOf(c, rng);
      const L = deriveLanguage(S.langs[n.lang], rng); L.id = S.langs.length; S.langs.push(L); c.lang = L.id;
      const en = nameFrom(L, rng, ['사람']); c.endonym = en.name; c.sapient = S.year;
      c.lifespan = c.ageless ? Infinity : Math.round((a.lifespan === Infinity ? 600 : a.lifespan) * 0.5 + (b.lifespan === Infinity ? 600 : b.lifespan) * 0.5);
      c.names.unshift({ lang: L.id, name: en.name + '족', meaning: '사람', by: 's:' + c.id, year: S.year, self: true });
      c.form = `${a.form || a.body}과 ${b.form || b.body}의 피를 함께 이은 이들`;
      t.sp = c.id;
      addSpRel(c.id, a.id, 30); addSpRel(c.id, b.id, 30);
      log('civ', 3, `${R.t(t)}에서 ${J(R.s(a), '과')} ${R.s(b)}의 피가 섞여 새 종족이 태어났다. 그들은 스스로를 「${en.name}」${josa(en.name, '이라')} 불렀다. → ${R.s(c)}`, { x: t.x, y: t.y });
      return;
    }
  }
}

export { relOf, setRel, seaRange, moveUnit, absorb };
