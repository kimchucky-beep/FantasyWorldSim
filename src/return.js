// 돌아옴: 물러났던 이들이 다시 세상에 나오고, 봉인이 풀리고, 창조주가 섭리를 지킨다.
// 은둔은 끝이 아니다. 새 목적이 생기면 — 은거 중에 저절로 돋기도 하고, 누군가의 죽음이나
// 섬기던 나라의 위기가 불러내기도 한다 — 불멸자도 권속도 영웅도 다시 걸어 나온다.
// 이루고 나면 새로 맺은 인연이 또 다른 맹세를 낳고, 그러다 상처 입거나 타락하거나 다시 은거한다.
import { activeImmWounds, beginImmRetreat, healImmWoundsYear } from './immwounds.js';
import { G } from './state.js';
import { log, R, J, placeOf, locR } from './chron.js';
import { josa } from './lang.js';
import { DOMAIN } from './data.js';
import { pickGoal, killerOf } from './goals.js';
import { withdraw, ensureSanctum } from './gods.js';
import { fall } from './servants.js';
import { woundImm } from './bonds.js';
import { alignmentDay } from './sky.js';
import { castBless } from './mystic.js';
import { aliveDragons, wound as woundDragon } from './dragons.js';
import { wrapDx } from './civ.js';

const yr = () => G.S.year;
const regionOfXY = (x, y) => G.P.regionOf[Math.max(0, Math.min(G.P.H - 1, Math.floor(y))) * G.P.W + ((Math.floor(x) % G.P.W) + G.P.W) % G.P.W];
const far = (a, b) => Math.hypot(wrapDx(a.x - b.x), a.y - b.y);

export function returnYear(rng) {
  heroReturns(rng);
  immPresenceYear(rng);
  unsealYear(rng);
  if (!G.S.creator.averted) providenceYear(rng);
}

// ── 물러났던 영웅이 돌아온다 ───────────────────────
const AWAY_BACK = { hermit: 1, under: 0.5, depart: 0.25 };

// 무엇이 그를 불러내는가
function heroCause(h) {
  const S = G.S;
  // 핏줄이나 함께 걷던 이가 스러졌다
  const kin = S.heroes.filter(x => x !== h && x.died != null && S.year - x.died <= 6
    && (x.family === h.family || (h.party || []).includes(x.id) || x.companionOf === h.id || h.companionOf === x.id));
  if (kin.length) return { kind: 'kin', who: kin[kin.length - 1] };
  const n = S.nations[h.nation];
  if (n && n.fallen != null && S.year - n.fallen <= 15) return { kind: 'fall', n };
  if (n && n.fallen == null && (n.wars.length >= 2 || n.stability < 0.33)) return { kind: 'crisis', n };
  return null;
}

function heroReturns(rng) {
  const S = G.S;
  for (const h of S.heroes) {
    if (h.alive || h.died != null || !h.away) continue;
    if (S.year - (h.awayYear ?? S.year) < 15) continue;
    if (h.lifespan !== Infinity && S.year - h.born > h.lifespan) continue;
    const c = heroCause(h);
    const p = (c ? { kin: 0.05, fall: 0.04, crisis: 0.012 }[c.kind] : 0.0009) * (AWAY_BACK[h.away] ?? 0.5);
    if (!rng.chance(p)) continue;
    heroReturn(h, c, rng);
  }
}

function heroReturn(h, c, rng) {
  const S = G.S, P = G.P;
  const was = S.year - h.awayYear, way = h.away;
  h.alive = true; h.away = null; h.returned = S.year; h.returns = (h.returns || 0) + 1;
  const n = S.nations[h.nation], cap = n && n.fallen == null && S.towns[n.capital] ? S.towns[n.capital] : null;
  if (c && cap) { h.x = cap.x; h.y = cap.y; h.home = cap.id; }
  else if (h.hermitRegion != null) { const r = P.regions[h.hermitRegion]; h.x = r.x; h.y = r.y; }
  const at = { x: h.x, y: h.y };
  const came = way === 'depart' ? '세상 끝에서 돌아왔다' : way === 'under' ? '땅속에서 다시 올라왔다' : '오두막 문을 열고 나왔다';
  const why = !c ? `홀로 지낸 ${was}년 동안 마음속에서 자란 것이 끝내 그를 일으켰다`
    : c.kind === 'kin' ? `${J(R.h(c.who), '의')} 부고가 ${was}년의 고요를 깨뜨렸다`.replace('의의', '의')
      : c.kind === 'fall' ? `${J(R.n(c.n), '이')} 무너졌다는 소식이 ${was}년의 고요를 깨뜨렸다`
        : `${J(R.n(c.n), '이')} 벼랑 끝에 섰다는 소식이 ${was}년의 고요를 깨뜨렸다`;
  log('hero', h.legend || h.fame >= 8 ? 3 : 2, `${why}. ${J(R.h(h), '은')} ${came}. 사람들은 전설로만 듣던 이름이 다시 걷는 것을 보았다.`, at);
  // 돌아온 까닭이 곧 새 목적이 된다
  if (c && c.kind === 'kin') {
    const k = killerOf(c.who.cause);
    if (k) h.grudge = { t: k.t, id: k.id, victim: c.who.id, who: c.who.name, line: `${J(R.h(h), '은')} ${J(R.h(c.who), '의')} 무덤 앞에 오래 서 있다가, 그 원수를 갚겠다고 맹세했다.`.replace('의의', '의') };
  }
  pickGoal(h, rng);
}

// 돌아온 이는 맹세를 이루고 나면 다시 물러나기도 하고, 뒤틀리기도 한다
export function afterReturnedGoal(h, state, rng) {
  const S = G.S;
  if (h.returned == null || !h.alive) return;
  if (state === 'failed' && rng.chance(0.12)) {
    for (const f of Object.keys(h.moral)) h.moral[f] = Math.max(-1, h.moral[f] - 0.5);
    if (!h.traits.includes('잔혹한')) h.traits = [...h.traits, '잔혹한'];
    log('hero', 2, `맹세가 끝내 꺾이자, 돌아온 ${J(R.h(h), '의')} 눈빛이 달라졌다. 세상을 구하러 나왔던 이가 세상을 미워하기 시작했다.`.replace('의의', '의'), { x: h.x, y: h.y });
    return;
  }
  if (state === 'done' && rng.chance(0.22)) {
    G.hooks.goAway && G.hooks.goAway(h, rng.chance(0.7) ? 'hermit' : 'depart', false);
  }
}

// ── 은거를 깬 불멸자와 권속 ───────────────────────
export const ERRAND = { free: '봉인을 풀기', save: '섬기는 이들을 구하기', avenge: '원한을 갚기', mourn: '사라진 것을 애도하기' };
const lordOf = im => im.lord != null ? G.S.imms[im.lord] : null;
const kinOf = im => G.S.imms.filter(x => x !== im && (x.lord === im.id || im.lord === x.id || ['ally', 'sibling', 'vassal', 'lord'].includes(im.bonds[x.id])));

// 무엇이 불멸자를 은거에서 끌어내는가
function immCause(im) {
  const S = G.S;
  const bound = kinOf(im).filter(x => x.state === 'sealed');
  if (bound.length) return { kind: 'free', t: 'i', id: bound[0].id };
  // 제 피로 빚은 영웅이나 제 피를 이은 이가 스러졌다
  const mine = S.heroes.filter(h => h.died != null && S.year - h.died <= 8 && (h.demigod === im.id || (im.visitors || []).includes(h.id)));
  for (const v of mine) { const k = killerOf(v.cause); if (k) return { kind: 'avenge', t: k.t, id: k.id, victim: v.id }; }
  // 섬기는 나라가 무너지거나 벼랑에 섰다
  const ns = S.nations.filter(n => (n.faith != null && S.faiths[n.faith]?.deity === im.id) || S.species[n.sp]?.origin.by === im.id);
  const fell = ns.find(n => n.fallen != null && S.year - n.fallen <= 10);
  if (fell) return { kind: 'mourn', n: fell.id };
  const dying = ns.find(n => n.fallen == null && (n.wars.length >= 2 || n.stability < 0.3));
  if (dying) return { kind: 'save', n: dying.id };
  // 제가 빚은 겨레가 세상에서 사라졌다
  const sp = S.species.find(s => s.origin.by === im.id && s.extinct != null && S.year - s.extinct <= 12);
  if (sp) return { kind: 'mourn', sp: sp.id };
  return null;
}

const RETURN_CHANCE = [0.14, 0.052]; // 개인마다 굴리지 않고, 비어 있는 세상의 몫을 한 번만 굴린다.
const REASON_WEIGHT = { free: 7, avenge: 6, save: 4, mourn: 2 };
const errandDue = (year, rng) => year + rng.int(14, 34);

export function immPresenceYear(rng) {
  // 예전 버전에서 귀환 직후 사명 종료로 다시 은거한 이에게 남은 심부름을 지운다.
  for (const im of G.S.imms) if (im.errand && im.state !== 'active') im.errand = null;
  healImmWoundsYear();
  errandYear(rng);
  immReturns(rng);
}

function immReturns(rng) {
  const S = G.S;
  // 타락해 왕좌나 괴수의 몸을 택한 이의 운명은 일반적인 귀환 자리와 별개다.
  const present = S.imms.filter(im => im.state === 'active' || im.state === 'aiding').length;
  if (present >= RETURN_CHANCE.length) return;
  const eligible = S.imms.filter(im => im.state === 'withdrawn' && !im.errand &&
    S.year - (im.withdrew ?? S.year) >= (activeImmWounds(im).length ? 200 : 100));
  if (!eligible.length || !rng.chance(RETURN_CHANCE[present])) return;
  const cand = eligible.map(im => {
    const c = immCause(im);
    const rested = S.year - im.withdrew;
    const weight = (c ? REASON_WEIGHT[c.kind] : 1) * (im.tier === 0 ? 1.6 : 1) *
      (1 + Math.min(1, rested / 800)) * Math.pow(0.68, Math.min(5, activeImmWounds(im).length));
    return { im, c, weight };
  });
  const { im, c } = rng.wpick(cand, x => x.weight);
  emerge(im, c || { kind: 'mourn' }, rng);
}

function emerge(im, c, rng) {
  const S = G.S;
  const slept = S.year - (im.withdrew ?? S.year);
  im.state = 'active'; im.emerged = S.year; im.hidingSince = null;
  im.errand = { ...c, since: S.year, due: errandDue(S.year, rng), followup: false };
  im.trespass = (im.trespass || 0) + 1;
  const who = lordOf(im), tier = im.tier === 1 ? `${who ? R.i(who) + '의 ' : ''}권속 ` : '불멸자 ';
  const what = c.kind === 'free' ? `봉인된 ${J(R.i(S.imms[c.id]), '을')} 풀겠다는 뜻이었다`
    : c.kind === 'avenge' ? '갚지 않고는 견딜 수 없는 원한이 있었다'
      : c.kind === 'save' ? `${J(R.n(S.nations[c.n]), '을')} 그대로 둘 수 없었다`
        : c.n != null ? `무너진 ${J(R.n(S.nations[c.n]), '의')} 자리를 제 눈으로 보려 했다`.replace('의의', '의')
          : c.sp != null ? `제 손으로 빚은 ${J(R.s(S.species[c.sp]), '이')} 세상에서 사라진 것을 받아들이지 못했다`
            : '은거 속에서 자란 생각 하나가 끝내 그를 일으켰다';
  log('god', 3, `${slept.toLocaleString('ko-KR')}년을 은거처에서 내려다보기만 하던 ${tier}${J(R.i(im), '이')} 자리에서 일어섰다. ${what}. 세상을 지은 이의 규칙은 「불멸자는 맡은 일을 마치면 물러나, 생명의 일에 손대지 않는다」였으나, 그는 걸어 나왔다.`, im.sanctum ? locR(im.sanctum.region) : null);
}

// 나온 불멸자가 제 일을 한다
function errandYear(rng) {
  const S = G.S;
  for (const im of S.imms) {
    const e = im.errand;
    if (!e || im.state !== 'active') continue;
    // 과거 저장의 진행 중인 심부름에도 새 기한을 부여하되 오래 묵었으면 바로 결말을 낸다.
    e.due ??= errandDue(e.since ?? S.year, rng);
    if (S.year < e.due) continue;
    const ok = doErrand(im, e, rng);
    im.errand = null;
    aftermath(im, e, ok, rng);
  }
}

function doErrand(im, e, rng) {
  const S = G.S;
  if (e.kind === 'free') {
    const t = S.imms[e.id];
    if (!t || t.state !== 'sealed') return false;
    unseal(t, { t: 'i', id: im.id }, rng);
    return true;
  }
  if (e.kind === 'save') {
    const n = S.nations[e.n];
    if (!n || n.fallen != null) return false;
    castBless(n.wars.length ? 'victory' : 'peace', { t: 'i', id: im.id }, { t: 'nation', id: n.id }, rng, '은거를 깨고 내려와');
    log('god', 3, `${J(R.i(im), '이')} ${R.n(n)}의 하늘에 섰다. 그해 ${R.n(n)}의 싸움은 사람의 힘만으로 된 것이 아니었다.`, locR(S.towns[n.capital]?.region));
    return true;
  }
  if (e.kind === 'avenge') return strike(im, e, rng);
  // 애도: 아무도 해치지 않는다. 다만 그 자리에 머문다
  const rid = e.n != null && S.towns[S.nations[e.n]?.capital] ? S.towns[S.nations[e.n].capital].region
    : e.sp != null ? (S.species[e.sp].origin.region ?? im.home) : im.home;
  log('god', 2, `${J(R.i(im), '은')} ${placeOf(rid)}에 홀로 서서 오래도록 아무 말이 없었다. 그 자리의 풀이 한 해 동안 시들지 않았다.`, locR(rid));
  return true;
}

// 원수를 친다. 불멸자의 손은 무겁다
function strike(im, e, rng) {
  const S = G.S;
  if (e.t === 'b') {
    const b = S.beasts[e.id];
    if (!b || !b.alive) return false;
    b.alive = false; b.died = S.year;
    log('god', 3, `${J(R.i(im), '이')} ${J(R.b(b), '을')} 찾아갔다. 싸움은 한나절도 가지 않았다. 사람들은 그 자리에 제단을 세우고, 누가 그것을 쓰러뜨렸는지는 끝내 알지 못했다.`, { x: b.x, y: b.y });
    if (rng.chance(0.03)) woundImm(im, null, rng, '괴수의 마지막 발톱에');
    return true;
  }
  if (e.t === 'h') {
    const h = S.heroes[e.id];
    if (!h || !h.alive) return false;
    if (h.darkLord == null) {
      // 필멸자를 직접 치는 것은 규칙을 가장 크게 어기는 일이다
      im.trespass = (im.trespass || 0) + 4;
      G.hooks.heroDies && G.hooks.heroDies(h, `${R.i(im)}의 손에 스러졌다`);
      log('god', 3, `${J(R.i(im), '이')} 필멸자 ${J(R.h(h), '을')} 제 손으로 쳤다. 하늘이 한 번 어두워졌다. 규칙을 어긴 값이 어디선가 셈해지고 있었다.`, { x: h.x, y: h.y });
      return true;
    }
    G.hooks.heroDies && G.hooks.heroDies(h, `${R.i(im)}의 손에 스러졌다`);
    log('god', 3, `어둠의 군주 ${J(R.h(h), '의')} 앞에 ${J(R.i(im), '이')} 내려섰다. 왕좌는 그날로 비었다.`.replace('의의', '의'), { x: h.x, y: h.y });
    return true;
  }
  if (e.t === 'd') {
    const d = S.dragons?.[e.id];
    if (!d || !d.alive) return false;
    woundDragon(d, { t: 'i', id: im.id }, `${R.i(im)}의 손이 드래곤의 날개를 꺾었다`);
    if (rng.chance(0.1)) woundImm(im, null, rng, '드래곤의 숨결에');
    return true;
  }
  const w = S.hordes?.[e.id];
  if (!w || w.gone != null) return false;
  w.size *= 0.4;
  log('god', 3, `${J(R.i(im), '이')} ${J(R.w(w), '의')} 부락 위에 섰다. 살아남은 것들은 이름도 잊은 채 흩어졌다.`.replace('의의', '의'), { x: w.x, y: w.y });
  return true;
}

// 일을 마친 뒤: 새 인연이 또 다른 맹세를 낳거나, 상처 입거나, 타락하거나, 다시 은거한다
function aftermath(im, e, ok, rng) {
  const S = G.S;
  if (ok && e.kind === 'avenge' && !['b', 'd'].includes(e.t) && rng.chance(0.02)) woundImm(im, null, rng, '필멸자의 일에 손대다가');
  // 타락: 한번 세상에 발을 들인 권속은 돌아가지 못하기도 한다
  const lord = lordOf(im);
  if (im.tier === 1 && rng.chance(im.moral < -0.2 || !lord || lord.state === 'sealed' ? 0.18 : 0.04)) {
    log('god', 2, `세상에 발을 들인 ${J(R.i(im), '은')} 끝내 은거처로 돌아가지 못했다.`);
    fall(im, rng);
    return;
  }
  // 새로 맺은 인연이 새 맹세를 부른다
  const c = !e.followup && immCause(im);
  const fresh = c && ['kind', 't', 'id', 'victim', 'n', 'sp'].some(k => (c[k] ?? null) !== (e[k] ?? null));
  if (fresh && rng.chance(0.32)) {
    im.errand = { ...c, since: S.year, due: errandDue(S.year, rng), followup: true };
    im.trespass = (im.trespass || 0) + 1;
    log('god', 2, `한 가지를 끝낸 ${J(R.i(im), '은')} 돌아가지 않았다. ${ERRAND[c.kind]} — 세상에 내려온 이에게는 늘 다음 일이 생긴다.`);
    return;
  }
  if (im.state !== 'active') return;
  log('god', 2, `${J(R.i(im), '은')} 할 일을 마치고 다시 은거처로 올라갔다. 그러나 한 번 세상을 걸은 발은 예전 같지 않았다.`);
  withdraw(im, rng);
}

// ── 봉인은 영원하지 않다 ───────────────────────
export function unseal(im, by, rng) {
  const S = G.S;
  const yrs = S.year - (im.sealed ?? S.year);
  const wasFallen = im.fell != null;
  im.sealTerm = null;   // 이 봉인의 기한이 다음 봉인으로 이어지지 않게
  ensureSanctum(im, rng); // 한 번도 은거한 적 없이 봉인되었다면 은거처가 없다
  beginImmRetreat(im); im.unsealed = S.year; im.unsealedBy = by ? (by.t === 'h' ? 'h:' + by.id : 'i:' + by.id) : null;
  im.hidingSince = S.year; im.sealedWas = im.sealed ?? im.sealedWas ?? null; im.sealed = null;
  const who = by ? (by.t === 'h' ? R.h(S.heroes[by.id]) : R.i(S.imms[by.id])) : null;
  const where = im.sanctum ? placeOf(im.sanctum.region) : placeOf(im.home);
  log('god', 3, by
    ? `${where} 깊은 곳, ${yrs.toLocaleString('ko-KR')}년을 닫혀 있던 봉인이 ${J(who, '의')} 손에 열렸다. ${J(R.i(im), '이')} 다시 세상의 공기를 마셨다.`.replace('의의', '의')
    : `봉인은 영원한 것이 아니었다. ${where}의 돌이 제 힘에 겨워 갈라지고, ${yrs.toLocaleString('ko-KR')}년 만에 ${J(R.i(im), '이')} 걸어 나왔다.`,
    im.sanctum ? locR(im.sanctum.region) : locR(im.home));
  if (by && by.t === 'h') { const h = S.heroes[by.id]; if (h) { h.fame += 5; h.sealBroken = (h.sealBroken || 0) + 1; } }
  if (wasFallen && rng.chance(0.6)) fall(im, rng);
}

function unsealYear(rng) {
  const S = G.S;
  for (const im of S.imms) {
    if (im.state !== 'sealed') continue;
    const yrs = S.year - (im.sealed ?? S.year);
    if (im.sealTerm && yrs >= im.sealTerm) { im.sealTerm = null; unseal(im, null, rng); continue; }   // 정해진 봉인 기한이 찼다
    if (yrs < 50) continue;
    // 스스로 풀리는 일도 아주 드물게 있다
    // 세 달이 실제로 한 줄로 서는 해에는 오래된 봉인이 흔들린다(평소의 15배)
    const align = alignmentDay(S.sky, S.year) >= 0;
    if (rng.chance((im.sealedBy === 'creator' ? 0.00025 : 0.0012) * (align ? 15 : 1))) {
      if (align) log('myth', 2, `세 달이 한 줄로 선 해, ${J(R.i(im), '을')} 묶어 둔 봉인이 흔들렸다.`, im.sanctum ? locR(im.sanctum.region) : null);
      unseal(im, null, rng); continue;
    }
    // 야심에 눈먼 영웅이 봉인을 연다
    const at = im.sanctum ? G.P.regions[im.sanctum.region] : G.P.regions[im.home];
    if (!at) continue;
    const cand = S.heroes.filter(h => h.alive && h.darkLord == null && h.stats.amb >= 8
      && (h.moral.honor + h.moral.mercy) / 2 < -0.15 && far(h, at) < 60 * (G.P.W / 512));
    if (cand.length && rng.chance(0.006)) {
      const h = rng.pick(cand);
      log('hero', 3, `${J(R.h(h), '은')} 봉인된 것을 깨우면 그 힘을 나누어 받으리라 믿었다. 그는 ${placeOf(at.id)}의 돌 앞에 서서, 아무도 읽어서는 안 될 말을 읽었다.`, { x: h.x, y: h.y });
      unseal(im, { t: 'h', id: h.id }, rng);
    }
  }
}

// ── 창조주의 섭리 ───────────────────────
// 세상을 지은 이는 지켜보기만 하지만, 규칙을 깨는 것이 세상을 갉으면 손을 든다. 불멸자도 예외가 아니다
function providenceYear(rng) {
  const S = G.S;
  for (const im of S.imms) {
    const out = im.state === 'active' && im.errand, fallen = im.state === 'fallen';
    if (!out && !fallen) continue;
    const t = (im.trespass || 0) + (fallen ? 4 : 0);
    // 지은 이의 손길은 규칙을 백 번 넘게 어긴 뒤에야 닿는다 (그조차 지우지 않고 백 년 봉인)
    if (t < 100 || !rng.chance(0.0004 * (t - 99))) continue;
    slay(im, rng);
  }
}

// 지은 이도 불멸자를 지우지는 않는다. 규칙을 백 번 넘게 어긴 자를 백 년 동안 봉인할 뿐이다
export function slay(im, rng) {
  const S = G.S;
  if (S.creator.averted || ['slain', 'sealed'].includes(im.state)) return;
  im.state = 'sealed'; im.sealed = S.year; im.sealedBy = 'creator'; im.sealTerm = 100; im.errand = null;
  S.creator.acts++;
  const h = im.hero != null ? S.heroes[im.hero] : null, b = im.beast != null ? S.beasts[im.beast] : null;
  if (h && h.alive) G.hooks.heroDies && G.hooks.heroDies(h, `${R.o()}의 손에 봉인되었다`);
  if (b && b.alive) { b.alive = false; b.died = S.year; }
  log('god', 3, `그날 하늘에는 아무 소리도 없었다. 오래도록 지켜보기만 하던 ${J(R.o(), '이')} 처음으로 손을 들었고, 규칙을 백 번이 넘도록 깨던 ${J(R.i(im), '은')} 그 자리에서 봉인되었다. 지우지는 않되, 백 년을 닫아 두리라. 그동안 ${DOMAIN[im.domain].name}의 자리는 비어 있다.`, im.sanctum ? locR(im.sanctum.region) : locR(im.home));
}
