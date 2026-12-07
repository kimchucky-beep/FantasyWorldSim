// 불멸자와 필멸자 사이: 상처(죽지 않는다), 대립, 사랑과 교류, 성스러운 업적,
// 불멸을 얻은 영웅(권속처럼 살다 물러난다), 늙지 않는 종족(느리게 늘고, 오래 조정자로 산다)
import { activeImmWounds, beginImmRetreat, rememberImmWound } from './immwounds.js';
import { G } from './state.js';
import { divineCombat, divineHeroPower, divineCounterWoundChance } from './immortalCombat.js';
import { log, R, J, placeOf, locR, natName, honor } from './chron.js';
import { josa, personName } from './lang.js';
import { DOMAIN } from './data.js';
import { castBless, liftCurse } from './mystic.js';
import { makeHero } from './heroes.js';
import { moralScore, atWar } from './civ.js';

const WOUNDS = ['한쪽 눈을 잃었다', '날개 한쪽이 꺾여 다시는 온전히 날지 못했다', '목소리의 절반을 잃었다', '왼팔이 돌처럼 굳었다', '가슴에 박힌 화살촉을 끝내 뽑지 못했다', '이름의 한 글자를 빼앗겼다', '빛나던 머리칼이 잿빛으로 변했다', '한쪽 다리를 절게 되었다', '그림자를 잃었다', '심장의 불이 반쯤 꺼졌다'];
const immTok = i => R.i(i);

// 불멸자는 죽지 않는다. 다만 오래 가는 상처를 입는다
export function woundImm(im, by, rng, cause, source) {
  const S = G.S;
  const w = rng.pick(WOUNDS.filter(x => !activeImmWounds(im).some(o => o.what === x))) || rng.pick(WOUNDS);
  const before = im.power;
  im.power = Math.max(1, im.power - rng.range(0.8, 2));
  rememberImmWound(im, { what: w, by, cause, loss: before - im.power, entry: S.chron.length });
  log('god', 3, `${J(immTok(im), '은')} ${cause ? cause + ' ' : ''}${w}. 불멸자는 죽지 않았지만, 상처의 무게는 오래 남았다.`, null, source);
  return w;
}

// 타락한 불멸자가 쓰러질 때: 죽지 않고, 상처 입은 채 숨는다
export function fallenDefeated(sv, rng, by, outcome = {}) {
  const S = G.S;
  if (sv.state !== 'fallen') return;
  const hurt = outcome.wound ?? rng.chance(by != null && S.heroes[by]?.legend ? 0.55 : 0.18);
  if (hurt) woundImm(sv, by, rng, outcome.cause ?? (by != null && S.heroes[by] ? `${R.h(S.heroes[by])}의 손에 쓰러지며` : '쓰러지며'), outcome.entry);
  beginImmRetreat(sv); sv.hidingSince = S.year; sv.defeated = (sv.defeated || 0) + 1;
  const avatar = S.heroes[sv.hero], beast = S.beasts[sv.beast];
  sv.hero = null; sv.beast = null;
  if (avatar?.alive) G.hooks.heroDies?.(avatar, '타락한 불멸자가 세상에 드러낸 모습을 거두자 사라졌다');
  if (beast?.alive) { beast.alive = false; beast.died = S.year; }
  log('god', 3, `그러나 ${J(immTok(sv), '은')} 죽지 않았다. ${hurt ? "상처를 안고" : "세상에 드러낸 모습을 거두고"} 누구도 모르는 곳으로 숨어들었다. 사람들은 언젠가 그가 다시 일어날까 두려워했다.`, null, outcome.entry);
}

// ── 해마다 ──
export function bondsYear(rng) {
  const S = G.S;
  const live = S.imms.filter(i => ['active', 'withdrawn', 'aiding', 'fallen'].includes(i.state));
  for (const im of live) {
    const rebuilding=S.catastrophe?.rebuilding!=null && im.catastropheRoot===S.catastrophe.root;
    if (!rebuilding && (im.state === 'active' || im.state === 'fallen')) confrontMaybe(im, rng);
    if (im.state !== 'fallen') loveMaybe(im, rng);
    if (im.state === 'active' || im.state === 'aiding') holyDeedMaybe(im, rng);
    griefMaybe(im, rng);
    // 숨어든 타락한 이가 다시 일어나기도 한다
    if (im.state === 'withdrawn' && im.hidingSince != null && S.year - im.hidingSince > 150 && rng.chance(0.002)) { im.hidingSince = null; G.hooks.fallAgain && G.hooks.fallAgain(im, rng); }
  }
  agelessHeroesYear(rng);
  mediateYear(rng);
}

// 불세출의 영웅이나 강대한 나라와 맞선다
function confrontMaybe(im, rng) {
  const S = G.S;
  if (!rng.chance(im.state === 'fallen' ? 0.03 : 0.004 * (im.temper === 'cruel' || im.temper === 'fickle' ? 2 : 1))) return;
  const heroes = S.heroes.filter(h => h.alive && h.fame >= 10 && h.darkLord == null);
  const nations = S.nations.filter(n => n.fallen == null && n.towns.length >= 12 && n.darkLord !== im.id &&
    (im.state === 'fallen' || moralScore(n.moral) < -0.25 || (n.faith != null && (im.rel[S.faiths[n.faith]?.deity] ?? 0) < -40)));
  if (!heroes.length && !nations.length) return;
  const vsHero = heroes.length && (!nations.length || rng.chance(0.6));
  const ip = divineCombat(im) + rng.range(0, 8);
  const clash = S.chron.length;
  if (vsHero) {
    const h = rng.pick(heroes), at = { x: h.x, y: h.y };
    const means = (G.hooks.heroItemDuel?.(h) ?? 0) + (G.hooks.partyPower?.(h, 'duel') ?? 0) * 0.8
      + (h.spells || []).filter(id => ['war', 'ward'].includes(S.spells[id]?.effect)).length * 2.5;
    const hp = divineHeroPower(h, means) + rng.range(0, 8);
    log('god', 3, `불멸자 ${J(R.i(im), '과')} ${J(R.h(h), '이')} 맞섰다. 「물러서라, 필멸자여.」 「물러설 곳은 없다.」`, at);
    if (hp > ip) {
      h.fame += 6;
      const cause = `${R.h(h)}와의 싸움에서`;
      if (im.state === 'fallen') fallenDefeated(im, rng, h.id, { wound: true, cause, entry: clash });
      else {
        woundImm(im, h.id, rng, cause, clash);
        if (im.state === 'active' && rng.chance(0.5)) G.hooks.withdrawImm?.(im, rng);
      }
      honor(h, 3);
    } else {
      if (rng.chance(divineCounterWoundChance(hp, ip))) { woundImm(im, h.id, rng, `이겼지만 ${R.h(h)}의 마지막 일격에`, clash); honor(h, 3); }
      if (rng.chance(0.38)) G.hooks.heroDies(h, `불멸자 ${R.i(im)}에게 맞서다 쓰러졌다`);
      else {
        h.scars = (h.scars || 0) + 1;
        log('hero', 2, `${J(R.h(h), '은')} 불멸자 ${J(R.i(im), '에게')} 패해 상처를 안고 물러났다.`, at, clash);
      }
    }
  } else {
    const n = rng.pick(nations), cap = S.towns[n.capital];
    const readiness = Math.max(0.65, Math.min(2.4, G.hooks.milPower?.(n) ?? 1));
    const np = Math.sqrt(Math.max(0, n.pop || 0)) / 105 * readiness + rng.range(0, 8);
    const at = cap ? { x: cap.x, y: cap.y } : null;
    log('god', 3, `불멸자 ${J(R.i(im), '이')} ${R.n(n)}의 앞에 섰다. ${moralScore(n.moral) < -0.25 ? '그 나라의 잔혹함을 더는 두고 볼 수 없었다.' : '두 세력은 충돌을 피하지 않았다.'}`, at);
    if (np > ip) {
      const cause = `${R.n(n)}의 군대와 맞서다`;
      if (im.state === 'fallen') fallenDefeated(im, rng, null, { wound: true, cause, entry: clash });
      else woundImm(im, null, rng, cause, clash);
      log('war', 3, `${J(R.n(n), '은')} 불멸자 ${J(R.i(im), '을')} 물리쳤다. 그 승리는 오래 노래로 남았다.`, at, clash);
      n.stability = Math.min(1, n.stability + 0.1);
    } else {
      const loss = cap ? Math.min(cap.pop, Math.floor(cap.pop * 0.12)) : 0;
      if (cap) { cap.pop -= loss; n.pop = Math.max(0, n.pop - loss); }
      n.stability = Math.max(0, n.stability - 0.12);
      log('war', 3, `${R.n(n)}의 군대는 ${R.i(im)}에게 밀려 흩어졌다.${cap ? ' 수도 ' + J(R.t(cap), '은') + ' 큰 피해를 입었다.' : ''}`, at, clash);
      if (rng.chance(divineCounterWoundChance(np, ip, 0.045))) woundImm(im, null, rng, '이겼지만 수많은 창에 찔려', clash);
    }
  }
}

// 사랑과 교류
function loveMaybe(im, rng) {
  const S = G.S;
  const lost = (im.lost || []).length;
  if (im.lover || !rng.chance((im.state === 'withdrawn' ? 0.0006 : 0.003) / (1 + Math.pow(lost, 1.6) * 0.5))) return;
  const pool = S.heroes.filter(h => h.alive && !h.darkLord && (im.state !== 'withdrawn' || im.visitors.includes(h.id)));
  const ns = S.nations.filter(n => n.fallen == null);
  if (!ns.length) return;
  let lover;
  if (pool.length && rng.chance(0.6)) { const h = rng.pick(pool); lover = { t: 'h', id: h.id, nation: h.nation, name: h.name, since: S.year }; log('god', 3, `불멸자 ${J(immTok(im), '은')} ${J(R.h(h), '과')} 사랑에 빠졌다. 영원을 사는 이와 한 생을 사는 이의 사랑이었다.`, { x: h.x, y: h.y }); }
  else {
    const n = rng.pick(ns), t = S.towns[n.capital];
    const pn = personName(S.langs[n.lang], rng);
    lover = { t: 'p', name: pn.name, nation: n.id, since: S.year, dies: S.year + rng.int(25, 60) };
    log('god', 3, `불멸자 ${J(immTok(im), '은')} ${R.n(n)}의 ${t ? R.t(t) + '에 사는 ' : ''}평범한 ${pn.name}${josa(pn.name, '과')} 사랑에 빠졌다. 그는 왕도 영웅도 아니었다.`, t ? { x: t.x, y: t.y } : null);
  }
  im.lover = lover;
  // 반신의 아이
  if (rng.chance(0.6)) {
    const n = S.nations[lover.nation];
    if (n && n.fallen == null) {
      const c = makeHero(n, { role: rng.pick(['general', 'mage', 'adventurer']), age: 0, boost: 3, demigod: im.id, epithet: `${im.name}의 아이` });
      c.fame = 4;
      log('hero', 3, `${J(immTok(im), '과')} ${lover.t === 'h' ? R.h(S.heroes[lover.id]) : lover.name} 사이에서 아이 ${J(R.h(c), '이')} 태어났다. 반은 불멸자의 피였다.`, { x: c.x, y: c.y });
    }
  }
}
function griefMaybe(im, rng) {
  const S = G.S, L = im.lover; if (!L) return;
  const dead = L.t === 'h' ? !S.heroes[L.id].alive : S.year >= L.dies;
  if (!dead) return;
  im.lover = null; (im.lost || (im.lost = [])).push({ name: L.name, year: S.year });
  log('god', 3, `${J(immTok(im), '이')} 사랑한 ${L.t === 'h' ? R.h(S.heroes[L.id]) : L.name}${josa(L.name, '이')} 세상을 떠났다. 불멸자는 오래도록 그 무덤 곁을 떠나지 못했다.`);
  const n = S.nations[L.nation];
  if (im.moral < 0.1 && im.tier === 1 && rng.chance(0.35)) { log('god', 2, `슬픔은 ${J(immTok(im), '을')} 조금씩 비틀었다.`); G.hooks.fallAgain && G.hooks.fallAgain(im, rng); }
  else if (n && n.fallen == null) castBless(rng.pick(['peace', 'victory']), { t: 'i', id: im.id }, { t: 'nation', id: n.id }, rng, `사랑한 이의 사람들을 위해`);
}

// 성스러운 업적
function holyDeedMaybe(im, rng) {
  const S = G.S;
  if (im.moral < 0 || !rng.chance(0.004)) return;
  const curses = S.curses.filter(c => c.active && c.kind !== 'bless' && c.target.t === 'nation');
  const wars = []; for (const n of S.nations) if (n.fallen == null) for (const o of n.wars) if (o > n.id) wars.push([n, S.nations[o]]);
  const beasts = S.beasts.filter(b => b.alive && !b.dormant && b.kills >= 2 && b.fallenImm == null);
  const opts = [['curse', curses.length ? 1 : 0], ['war', wars.length ? 1 : 0], ['beast', beasts.length ? 1 : 0]];
  const k = rng.wpick(opts, x => x[1]); if (!k) return;
  if (k[0] === 'curse') { const c = rng.pick(curses); liftCurse(c, 'i:' + im.id, `${josa(c.name, '은')} 불멸자 ${R.i(im)}의 손길로 풀렸다. 그것은 오래 기억될 성스러운 일이었다.`); }
  else if (k[0] === 'war') { const [a, b] = rng.pick(wars); G.hooks.endWar(a, b, 'peace'); log('god', 3, `불멸자 ${J(immTok(im), '이')} ${R.n(a)}과 ${R.n(b)} 사이의 싸움터 한가운데로 걸어 들어갔다. 양쪽 군대는 칼을 내려놓았다.`); }
  else { const b = rng.pick(beasts); b.alive = false; b.died = S.year; log('god', 3, `불멸자 ${J(immTok(im), '이')} 마을을 짓밟던 ${R.b(b)}${josa(b.name, '을')} 쓰러뜨렸다. 사람들은 그 자리에 제단을 세웠다.`, { x: b.x, y: b.y }); if (rng.chance(divineCounterWoundChance(b.power, divineCombat(im), 0.035))) woundImm(im, null, rng, '괴수의 마지막 발톱에'); }
}

// 업적이나 마법으로 불멸을 얻은 영웅: 권속처럼 오래 세상을 거닐다 물러난다
function agelessHeroesYear(rng) {
  const S = G.S;
  for (const h of S.heroes) {
    if (!h.alive || h.lifespan !== Infinity || S.species[h.sp].ageless) continue;
    if (h.immortalSince == null) { h.immortalSince = S.year; h.guardYears = rng.int(200, 550); }
    const n = S.nations[h.nation];
    // 권속처럼: 자기 사람들을 지키고 돕는다
    if (n && n.fallen == null && rng.chance(0.008)) castBless(n.wars.length ? 'victory' : 'peace', { t: 'h', id: h.id }, { t: 'nation', id: n.id }, rng, '오랜 세월을 지켜본 눈으로');
    if (h.catastropheMuster!=null && h.catastropheMuster===S.catastrophe?.root && S.year-S.catastrophe.openYear<38) continue;
    if (S.year - h.immortalSince > h.guardYears && h.role !== 'ruler' && !h.unit) {
      log('hero', 3, `필멸자로 태어나 불멸을 얻은 ${J(R.h(h), '은')} ${S.year - h.immortalSince}년 동안 세상을 지켜본 끝에, 불멸자의 권속처럼 조용히 물러났다.`);
      G.hooks.goAway(h, rng.chance(0.6) ? 'hermit' : 'depart', false);
    }
  }
}

// 늙지 않는 종족: 오래 살아 높은 지혜를 얻고, 이웃의 싸움을 중재한다
function mediateYear(rng) {
  const S = G.S;
  for (const n of S.nations) {
    if (n.fallen != null || !S.species[n.sp].ageless || n.wars.length || !rng.chance(0.06)) continue;
    const near = Object.keys(n.contact).map(Number).map(id => S.nations[id]).filter(m => m.fallen == null && m.wars.length);
    for (const a of near) {
      const b = a.wars.map(id => S.nations[id]).find(o => o.fallen == null && n.contact[o.id]);
      if (!b) continue;
      G.hooks.endWar(a, b, 'peace');
      a.rel[n.id] = (a.rel[n.id] || 0) + 15; b.rel[n.id] = (b.rel[n.id] || 0) + 15;
      log('civ', 2, `늙지 않는 ${R.s(S.species[n.sp])}의 나라 ${J(R.n(n), '이')} ${R.n(a)}과 ${R.n(b)} 사이를 중재했다. 그들은 백 년 전의 일도 어제처럼 기억했고, 양쪽 모두 그 말에 귀를 기울였다.`);
      break;
    }
  }
}
