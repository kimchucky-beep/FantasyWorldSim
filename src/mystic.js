// 축복·저주·예언: 말한 이의 힘만큼 강하다.
// 강대한 이(불멸자)의 말은 말한 이가 사라져도 남고, 필멸자의 말은 말한 이와 함께 힘을 잃는다.
// 그리고 어느 쪽이든, 그 대상(사람·종족·가문·나라·보물)이 사라지면 함께 사라진다.
import { G } from './state.js';
import { log, R, J, placeOf, locR, natName, heroName } from './chron.js';
import { CURSES, CURSE } from './data.js';
import { alignmentDay } from './sky.js';
import { josa } from './lang.js';

export const BLESSES = [
  { key: 'bounty', name: '풍요의 축복', target: 'region', text: '{place}의 들판은 언제나 넉넉하리라', eff: { fert: 1.6 } },
  { key: 'thrive', name: '번성의 축복', target: 'species', text: '{sp}의 아이들은 강하게 자라리라', eff: { growth: 1.4 } },
  { key: 'victory', name: '승리의 축복', target: 'nation', text: '{nation}의 칼은 꺾이지 않으리라', eff: { mil: 1.35 } },
  { key: 'peace', name: '평안의 축복', target: 'nation', text: '{nation}의 집집마다 다툼이 없으리라', eff: { stab: 0.15 } },
  { key: 'line', name: '핏줄의 축복', target: 'dynasty', text: '{family} 가문의 피는 오래도록 왕좌를 지키리라', eff: { stab: 0.1 } },
  { key: 'shield', name: '수호의 축복', target: 'hero', text: '{hero}는 어떤 칼에도 쉽게 쓰러지지 않으리라', eff: { duel: 6 } },
  { key: 'gleam', name: '빛나는 보물의 축복', target: 'item', text: '{item}을 지닌 이는 결코 길을 잃지 않으리라', eff: { stab: 0.08 } },
];
export const BLESS = Object.fromEntries(BLESSES.map(b => [b.key, b]));
CURSE.doom = { key: 'doom', name: '단명의 저주', target: 'hero', text: '{hero}는 서른 해를 넘기지 못하리라', eff: { doom: 30 }, d: ['death', 'fate', 'dark'] };
CURSE.blight = { key: 'blight', name: '탐욕의 저주', target: 'item', text: '{item}을 가진 자는 결코 그것을 내려놓지 못하고, 그 때문에 무너지리라', eff: { stab: -0.2, war: 1 }, d: ['dark', 'fate', 'war'] };
if (!CURSES.includes(CURSE.doom)) CURSES.push(CURSE.doom, CURSE.blight);

const defOf = c => c.kind === 'bless' ? BLESS[c.key] : CURSE[c.key];
const K = p => ({ 1: 0.4, 2: 0.7, 3: 1 })[p || 3];
// 말한 이의 힘: 1 필멸자 · 2 대마법사·권속 · 3 불멸자·세상을 지은 이
export function casterPower(c) {
  const S = G.S;
  if (!c) return 1;
  if (c.t === 'o') return 3;
  if (c.t === 'i') return S.imms[c.id]?.tier ? 2 : 3;
  if (c.t === 'd') return 3;
  if (c.t === 'h') { const h = S.heroes[c.id]; return h && (h.lifespan === Infinity || h.stats.mag >= 9) ? 2 : 1; }
  return 2;
}
const scaleMul = (e, k) => 1 + (e - 1) * k;

export function regionFertMult(rid) {
  let m = G.hooks && G.hooks.mysteryFert ? G.hooks.mysteryFert(rid) : 1;
  for (const c of G.S.curses) if (c.active && c.target.t === 'region' && c.target.id === rid) { const e = defOf(c).eff; if (e.fert) m *= scaleMul(e.fert, K(c.power)); }
  return m;
}
export function speciesGrowthMult(spId) {
  let m = 1;
  for (const c of G.S.curses) if (c.active && c.target.t === 'species' && c.target.id === spId) { const e = defOf(c).eff; if (e.growth) m *= scaleMul(e.growth, K(c.power)); }
  return m;
}
export function cursesOn(t, id, kind = 'curse') { return G.S.curses.filter(c => c.active && (c.kind || 'curse') === kind && c.target.t === t && c.target.id === id); }
export function heroBlessDuel(h) { let d = 0; for (const c of G.S.curses) if (c.active && c.kind === 'bless' && c.target.t === 'hero' && c.target.id === h.id) d += BLESS[c.key].eff.duel * K(c.power); return d; }

export function nationCurseMods(n) {
  const key = G.S.year + ':' + G.S.curses.length + ':' + G.S.curses.filter(c => !c.active).length;
  // 세계가 바뀌면 해·저주 수·나라 번호가 같아도 캐시를 버린다
  if (G.cmKey !== key || G.cmS !== G.S) { G.cmKey = key; G.cmS = G.S; G.cmCache = new Map(); }
  const hit = G.cmCache.get(n.id); if (hit && hit.towns === n.towns.length) return hit.v;
  const v = nationCurseModsRaw(n); G.cmCache.set(n.id, { towns: n.towns.length, v }); return v;
}
function nationCurseModsRaw(n) {
  const S = G.S, out = { growth: 1, stab: 0, rel: 0, war: 0, mil: 1 };
  const ids = new Set(n.towns.map(t => S.towns[t].region));
  for (const c of S.curses) {
    if (!c.active) continue;
    const t = c.target;
    const hit = (t.t === 'nation' && t.id === n.id) || (t.t === 'dynasty' && n.dynasty != null && t.family === n.dynasty) || (t.t === 'region' && ids.has(t.id)) || (t.t === 'species' && t.id === n.sp) || (t.t === 'item' && S.items && S.items[t.id] && S.items[t.id].holder.t === 'n' && S.items[t.id].holder.id === n.id);
    if (!hit) continue;
    const e = defOf(c).eff, k = K(c.power);
    if (e.growth && t.t !== 'species') out.growth *= scaleMul(e.growth, k);
    if (e.stab) out.stab += e.stab * k;
    if (e.rel) out.rel += e.rel * k;
    if (e.war && c.power >= 2) out.war += e.war;
    if (e.mil) out.mil *= scaleMul(e.mil, k);
  }
  return out;
}

function targetName(target) {
  const S = G.S;
  switch (target.t) {
    case 'region': return placeOf(target.id);
    case 'nation': return R.n(S.nations[target.id]);
    case 'species': return R.s(S.species[target.id]);
    case 'dynasty': return target.family;
    case 'hero': return R.h(S.heroes[target.id]);
    case 'item': return R.q(S.items[target.id]);
  }
  return '?';
}
function fillText(d, tname) {
  let t = d.text;
  for (const ph of ['{nation}', '{hero}', '{item}', '{sp}', '{family}', '{place}']) {
    if (!t.includes(ph)) continue;
    const after = t[t.indexOf(ph) + ph.length];
    if ('은는을를이가'.includes(after)) {
      const map = { '은': '은', '는': '은', '을': '을', '를': '을', '이': '이', '가': '이' };
      t = t.replace(ph + after, J(tname, map[after]));
    } else t = t.replace(ph, tname);
  }
  return t;
}

// caster: {t:'i'|'h'|'o', id}, target: {t, id, family?}
function cast(kind, key, caster, target, rng, why) {
  const S = G.S, d = kind === 'bless' ? BLESS[key] : CURSE[key];
  const power = casterPower(caster);
  if (S.curses.some(x => x.active && x.key === key && x.target.t === target.t && x.target.id === target.id && (x.target.family ?? null) === (target.family ?? null))) return null;
  const c = { id: S.curses.length, kind, key, name: d.name, caster, target, power, year: S.year, active: true, lifted: null, liftedBy: null, years: power < 3 && rng.chance(0.35) ? rng.int(2, 8) * 50 : null };
  c.text = fillText(d, targetName(target));
  S.curses.push(c);
  const who = caster.t === 'i' ? R.i(S.imms[caster.id]) : caster.t === 'o' ? R.o() : caster.t === 'd' ? R.d(S.dragons[caster.id]) : R.h(S.heroes[caster.id]);
  const loc = target.t === 'region' ? locR(target.id) : null;
  const might = power >= 3 ? '' : power === 2 ? ' 그 말에는 깊은 힘이 실려 있었다.' : ' 그러나 필멸자의 말이라, 그 힘은 그리 깊지 않았다.';
  log('myth', power >= 2 ? 3 : 2, `${J(who, '이')} ${why ? why + ' ' : ''}${R.c(c)}${josa(c.name, '을')} ${kind === 'bless' ? '내렸다' : '걸었다'}. 「${c.text}」${might}`, loc);
  // 나라는 축복과 저주를 내린 이를 기억한다
  if (target.t === 'nation' && G.hooks.remember) {
    const n = S.nations[target.id], who2 = caster.t === 'i' ? 'i:' + caster.id : caster.t === 'h' ? 'n:' + S.heroes[caster.id].nation : null;
    if (who2 && who2 !== 'n:' + n.id) G.hooks.remember(n, who2, kind === 'bless' ? 30 : -40);
  }
  if (key === 'doom' && target.t === 'hero') { const h = S.heroes[target.id]; h.lifespanOrig = h.lifespan; h.lifespan = Math.min(h.lifespan, S.year - h.born + Math.round(30 / K(power))); }
  return c;
}
export const castCurse = (key, caster, target, rng, why) => cast('curse', key, caster, target, rng, why);
export const castBless = (key, caster, target, rng, why) => cast('bless', key, caster, target, rng, why);

export function liftCurse(c, by, how) {
  c.active = false; c.lifted = G.S.year; c.liftedBy = by;
  if (c.key === 'doom' && c.target.t === 'hero') { const h = G.S.heroes[c.target.id]; if (h.lifespanOrig != null) h.lifespan = h.lifespanOrig; }
  log('myth', c.power >= 2 ? 3 : 2, `${R.c(c)}${how}`);
}

// 대상이 아직 세상에 있는가
function targetGone(t) {
  const S = G.S;
  switch (t.t) {
    case 'nation': return S.nations[t.id].fallen != null;
    case 'species': { const sp = S.species[t.id]; return sp.extinct != null || !!sp.gone; }
    case 'dynasty': return !S.nations.some(n => n.fallen == null && n.dynasty === t.family) && !S.heroes.some(h => h.alive && h.family === t.family);
    case 'hero': return !S.heroes[t.id].alive;
    case 'item': { const it = S.items && S.items[t.id]; return !it || it.destroyed != null; }
  }
  return false;
}
function speakerGone(c) {
  const S = G.S;
  if (c.t !== 'h') return false;
  return !S.heroes[c.id].alive;
}

// 예언
export function openProphecies() { return G.S.props.filter(p => p.fulfilled == null && p.failed == null).length; }
export function makeProphecy(kind, speaker, data, rng) {
  const S = G.S;
  if (openProphecies() >= 10 && speaker.t === 'h') return null;
  const p = { id: S.props.length, kind, speaker, power: casterPower(speaker), year: S.year, data, fulfilled: null, failed: null, text: '' };
  const sp = speaker.t === 'i' ? R.i(S.imms[speaker.id]) : speaker.t === 'o' ? R.o() : R.h(S.heroes[speaker.id]);
  switch (kind) {
    case 'chosen': {
      const goal = data.curse != null ? `${R.c(S.curses[data.curse])}${josa(S.curses[data.curse].name, '을')} 풀` : data.beast != null ? `${R.b(S.beasts[data.beast])}${josa(S.beasts[data.beast].name, '을')} 쓰러뜨리` : '흩어진 이들을 하나로 묶으';
      p.text = `세 달이 한 줄로 서는 해, ${data.sp != null ? R.s(S.species[data.sp]) + ' 가운데서 ' : ''}별의 표식을 지닌 아이가 태어나 ${goal}리라.`;
      break;
    }
    case 'wake': p.text = `${data.after}년이 흐르면 ${placeOf(data.region)} 깊은 곳에서 ${J(R.b(S.beasts[data.beast]), '이')} 눈을 뜨리라.`; data.at = S.year + data.after; break;
    case 'fall': p.text = `${R.n(S.nations[data.nation])}의 왕관은 ${data.after}년을 넘기지 못하리라.`; data.at = S.year + data.after; break;
    case 'rise': p.text = `${R.s(S.species[data.sp])} 가운데 가장 낮은 자가 가장 높은 자리에 앉으리라.`; data.at = S.year + data.after; break;
    case 'lift': p.text = `${J(R.c(S.curses[data.curse]), '은')} ${data.after}년 뒤 스스로 풀리리라.`; data.at = S.year + data.after; break;
  }
  S.props.push(p);
  log('myth', p.power >= 2 ? 3 : 2, `${J(sp, '이')} ${R.p(p)}했다. 「${p.text}」`);
  return p;
}

export function mysticYear(rng) {
  const S = G.S;
  for (const c of S.curses) {
    if (!c.active) continue;
    if (c.power == null) c.power = casterPower(c.caster);
    const nm = josa(c.name, '은');
    if (c.years && S.year - c.year >= c.years) { liftCurse(c, null, `${nm} ${c.years}년의 세월이 다해 스스로 풀렸다.`); continue; }
    // 대상이 사라지면 함께 사라진다
    if (targetGone(c.target)) { liftCurse(c, null, `${nm} ${c.kind === 'bless' ? '받을' : '짊어질'} 이가 사라지자, 함께 사라졌다.`); continue; }
    // 필멸자의 말은 말한 이와 함께 힘을 잃는다
    if (c.power < 2 && speakerGone(c.caster)) liftCurse(c, null, `${nm} 그것을 말한 ${J(R.h(S.heroes[c.caster.id]), '이')} 세상을 떠나자 힘을 잃었다.`);
  }
  // 예언도 마찬가지다
  for (const p of S.props) {
    if (p.fulfilled != null || p.failed != null) continue;
    if (p.power == null) p.power = casterPower(p.speaker);
    const d = p.data;
    let gone = false;
    if (p.kind === 'rise') gone = targetGone({ t: 'species', id: d.sp });
    else if (p.kind === 'chosen' && d.child == null) gone = (d.curse != null && !S.curses[d.curse].active) || (d.beast != null && !S.beasts[d.beast].alive) || (d.sp != null && targetGone({ t: 'species', id: d.sp }));
    if (gone) { fail(p, '예언이 가리키던 것이 먼저 사라졌다. 예언도 함께 사라졌다.'); continue; }
    if (p.power < 2 && speakerGone(p.speaker)) fail(p, `말한 ${J(R.h(S.heroes[p.speaker.id]), '이')} 세상을 떠나자, 그 예언도 잊혀 갔다.`);
  }
  const align = S.mortalStart != null && alignmentDay(S.sky, S.year) >= 0;
  if (align && !S.firsts['align' + S.year]) {
    S.firsts['align' + S.year] = 1;
    log('nature', 2, `세 달이 하늘에서 한 줄로 섰다. 사람들은 밤새 하늘을 올려다보았다.`);
  }
  for (const p of S.props) {
    if (p.fulfilled != null || p.failed != null) continue;
    const d = p.data;
    if (p.kind === 'chosen' && align && S.year > p.year && d.child == null) G.hooks.chosenOne(p, rng);
    else if (p.kind === 'wake' && S.year >= d.at) {
      const b = S.beasts[d.beast];
      if (b.alive) { b.dormant = false; fulfill(p, `${J(R.b(b), '이')} 긴 잠에서 깨어났다.`); } else fail(p, '깨어날 괴수는 이미 죽고 없었다.');
    } else if (p.kind === 'fall') {
      const n = S.nations[d.nation];
      if (n.fallen != null) fulfill(p, `${J(R.n(n), '은')} 정말로 무너졌다.`);
      else if (S.year >= d.at) {
        // 강대한 이의 예언일수록 그 해의 흔들림이 크다
        if (rng.chance([0.3, 0.55, 0.85][p.power - 1])) { n.stability = Math.max(0, n.stability - 0.25 * p.power); n.prophecyShock = S.year; log('myth', 2, `${R.p(p)}의 해가 오자 ${R.n(n)}에 불안이 번졌다.`); }
        fail(p, `${J(R.n(n), '은')} 그 해를 넘겼다. 예언은 빗나갔다.`);
      }
    } else if (p.kind === 'rise' && S.year >= d.at) G.hooks.riseLowly(p, rng);
    else if (p.kind === 'lift' && S.year >= d.at) {
      const c = S.curses[d.curse];
      if (c.active) { liftCurse(c, null, `${c.name}${josa(c.name, '은')} 예언대로 풀렸다.`); fulfill(p, ''); } else fail(p, '저주는 그전에 이미 풀려 있었다.');
    }
  }
}

export function fulfill(p, msg) { p.fulfilled = G.S.year; log('myth', 3, `${R.p(p)}이 이루어졌다. ${msg}`); }
export function fail(p, msg) { p.failed = G.S.year; log('myth', 2, `${R.p(p)}: ${msg}`); }
export function pickCurseFor(domain, rng, targetType) {
  const c = CURSES.filter(c => c.d.includes(domain) && (!targetType || c.target === targetType));
  return c.length ? rng.pick(c) : rng.pick(CURSES.filter(c => !targetType || c.target === targetType));
}
export function pickBlessFor(targetType, rng) { const b = BLESSES.filter(b => b.target === targetType); return rng.pick(b); }
