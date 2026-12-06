// 권속: 불멸자가 거느린 불멸의 존재.
// 은거처에서 영웅을 돕거나, 잠시 나와 한 종족을 돕고 다시 은거한다. 권력은 잡지 않는다.
// 그러나 주인에게서 멀어지면 타락해 괴물이 되거나, 나라를 쥐고 무시무시한 전쟁을 일으키기도 한다.
import { beginImmRetreat } from './immwounds.js';
import { G } from './state.js';
import { log, R, J, placeOf, locR } from './chron.js';
import { josa } from './lang.js';
import { DOMAIN, GOV } from './data.js';
import { castBless, liftCurse } from './mystic.js';
import { makeHero } from './heroes.js';
import { setRuler, declareWar, atWar, relOf, shiftMoral } from './civ.js';
import { BOND } from './gods.js';
import { fallenDefeated } from './bonds.js';

const servants = () => G.S.imms.filter(i => i.tier === 1);
const lordOf = sv => sv.lord != null ? G.S.imms[sv.lord] : null;

// 영웅이 위기에 처했을 때, 은거한 권속이 나타나 돕는다
export function servantAid(h, rng, kind) {
  const S = G.S;
  if (!rng.chance(0.07)) return null;
  const sp = S.species[h.sp];
  const cand = servants().filter(sv => sv.state === 'withdrawn' && sv.moral > -0.2 && (lordOf(sv)?.friends.includes(sp.id) || sp.origin.by === sv.lord || rng.chance(0.3)));
  if (!cand.length) return null;
  const sv = rng.pick(cand);
  sv.helped = (sv.helped || 0) + 1;
  (sv.helpedHeroes || (sv.helpedHeroes = [])).push(h.id);
  const what = { duel: '싸움이 가장 위태로울 때', lift: '저주의 힘이 그를 삼키려 할 때', pilgrim: '시련의 길에서 길을 잃었을 때' }[kind];
  log('god', 2, `${what}, ${R.i(lordOf(sv) || sv)}의 권속 ${J(R.i(sv), '이')} 홀연히 나타나 ${J(R.h(h), '을')} 도왔다. 그리고 아무 말 없이 사라졌다.`, { x: h.x, y: h.y });
  return sv;
}

export function servantsYear(rng) {
  const S = G.S;
  for (const sv of servants()) {
    if (sv.state === 'aiding') { endAidMaybe(sv, rng); continue; }
    if (sv.state === 'fallen') { judgeFallen(sv, rng); continue; }
    if (sv.state !== 'withdrawn') continue;
    const lord = lordOf(sv);
    // 타락: 주인과 멀어졌거나, 주인이 봉인되었거나, 본디 어두운 마음일 때
    const drift = (lord && (sv.rel[lord.id] ?? 50) < -10) || !lord || lord.state === 'sealed' || sv.moral < -0.35;
    if (rng.chance(drift ? 0.0035 : 0.0004)) { fall(sv, rng); continue; }
    // 은거처에서 이따금 보물을 벼린다
    if (rng.chance(0.006) && (sv.items || 0) < 3 && sv.sanctum) { sv.items = (sv.items || 0) + 1; G.hooks.makeItem({ t: 'i', id: sv.id }, rng, { t: 'site', id: sv.sanctum.site }, '은거처의 깊은 곳에서'); }
    // 한 종족을 잠시 돕는다
    if (sv.moral > -0.3 && rng.chance(0.0025)) aid(sv, rng);
  }
}

function aid(sv, rng) {
  const S = G.S, lord = lordOf(sv);
  const ns = S.nations.filter(n => n.fallen == null && (S.species[n.sp].origin.by === sv.lord || (lord && lord.friends.includes(n.sp)) || (n.faith != null && S.faiths[n.faith].deity === sv.lord)));
  if (!ns.length) return;
  const n = ns.sort((a, b) => (b.wars.length * 2 + b.weary) - (a.wars.length * 2 + a.weary))[0];
  const c = castBless(n.wars.length ? 'victory' : 'peace', { t: 'i', id: sv.id }, { t: 'nation', id: n.id }, rng, '은거처에서 나와');
  sv.state = 'aiding'; sv.aid = { nation: n.id, until: S.year + rng.int(4, 15), bless: c ? c.id : null };
  (sv.aided || (sv.aided = [])).push({ nation: n.id, year: S.year });
  log('god', 3, `${R.i(lord || sv)}의 권속 ${J(R.i(sv), '은')} 오랜 은거를 깨고 ${R.n(n)}의 곁에 섰다. 그러나 왕좌에는 눈길도 주지 않았다.`, locR(S.towns[n.capital]?.region));
}
function endAidMaybe(sv, rng) {
  const S = G.S, a = sv.aid;
  if (S.year < a.until && S.nations[a.nation].fallen == null) return;
  if (a.bless != null && S.curses[a.bless].active) liftCurse(S.curses[a.bless], null, `${josa(S.curses[a.bless].name, '은')} 그것을 내린 ${J(R.i(sv), '이')} 떠나며 거두어졌다.`);
  beginImmRetreat(sv); sv.aid = null;
  log('god', 2, `할 일을 마친 ${J(R.i(sv), '은')} 다시 은거처로 돌아갔다.`);
}

export function fall(sv, rng) {
  const S = G.S, P = G.P, lord = lordOf(sv);
  if (sv.state === 'fallen') return;
  sv.state = 'fallen'; sv.fell = S.year;
  if (lord) { sv.rel[lord.id] = -100; lord.rel[sv.id] = -100; sv.bonds[lord.id] = 'enemy'; lord.bonds[sv.id] = 'enemy'; sv.lord = null; }
  const dom = DOMAIN[sv.domain];
  if (rng.chance(0.55)) {
    // 괴물이 된다
    const home = sv.home != null && P.regions[sv.home].land ? sv.home : P.regions.find(r => r.land).id;
    const r = P.regions[home];
    const b = { id: S.beasts.length, name: `${sv.name}, 타락한 ${dom.name}의 권속`, title: `타락한 ${dom.name}의 권속`, power: rng.range(26, 36), region: home, lair: home, x: r.x, y: r.y, alive: true, dormant: false, born: S.year, creator: { t: 'i', id: sv.id }, kills: 0, fallenImm: sv.id, kind: '타락한 불멸자', desc: `한때 ${dom.name}의 불멸자를 섬기던 권속이었다. 주인을 잃고 비틀린 몸은 반쯤은 빛이고 반쯤은 그림자이며, 그것이 지나간 땅에서는 ${dom.name}의 기운이 썩어 간다.` };
    S.beasts.push(b); sv.beast = b.id;
    log('god', 3, `${lord ? R.i(lord) + '의 권속이던 ' : ''}${J(R.i(sv), '은')} 주인에게서 멀어진 끝에 마음이 비틀렸다. 그 몸도 마음을 따라 비틀려, 마침내 ${J(placeOf(home), '을')} 떠도는 괴물 ${J(R.b(b), '이')} 되었다.`, locR(home));
    return;
  }
  // 나라를 쥔다
  const ns = S.nations.filter(n => n.fallen == null && GOV[n.gov].rank >= 1).sort((a, b) => (a.stability - b.stability) || (b.pop - a.pop));
  if (!ns.length) { beginImmRetreat(sv); return; }
  const n = ns[0];
  const old = S.heroes[n.ruler];
  const h = makeHero(n, { role: 'ruler', age: 300, boost: 4, epithet: '타락한 불멸자' });
  h.name = sv.name; h.family = sv.name; h.meaning = null; h.lifespan = Infinity; h.traits = ['잔혹한', '야심 찬'];
  h.stats = { str: 10, wis: 9, mag: 10, cha: 9, amb: 10 };
  for (const f of Object.keys(h.moral)) h.moral[f] = -0.85;
  h.darkLord = sv.id; h.fame = 8; sv.hero = h.id;
  if (old && old.alive) { old.alive = false; old.died = S.year; old.cause = `${R.i(sv)}에게 왕좌를 빼앗기고 죽었다`; }
  setRuler(n, h); n.dynasty = h.family; n.darkLord = sv.id;
  if (GOV[n.gov].rank >= 3) n.gov = 'empire';
  for (const f of Object.keys(n.moral)) shiftMoral(n.moral, f, -0.5);
  log('god', 3, `${lord ? R.i(lord) + '의 권속이던 ' : ''}${J(R.i(sv), '은')} 은거처를 버리고 세상으로 내려왔다. 그는 ${R.n(n)}의 왕좌를 빼앗고 스스로 「${h.epithet}」${josa(h.epithet, '이라')} 불렀다. 규칙을 어긴 불멸자가 필멸자의 나라를 쥔 것이다.`, locR(S.towns[n.capital].region));
  // 무시무시한 전쟁
  let k = 0;
  for (const oid of Object.keys(n.contact).map(Number)) {
    const o = S.nations[oid]; if (o.fallen != null || atWar(n, o) || k >= 4) continue;
    declareWar(n, o, rng, `${R.i(sv)}의 명으로`); k++;
  }
}

// 규칙을 지키는 이가 타락한 불멸자를 보고 있다
function judgeFallen(sv, rng) {
  const S = G.S;
  const h = sv.hero != null ? S.heroes[sv.hero] : null, b = sv.beast != null ? S.beasts[sv.beast] : null;
  if ((h && !h.alive) || (b && !b.alive)) { fallenDefeated(sv, rng, b && b.killer != null ? b.killer : null); return; }
  const yrs = S.year - sv.fell;
  if (yrs > 20 && rng.chance(Math.min(0.06, yrs * 0.0006))) {
    // 지은 이는 규칙을 백 번 넘게 어긴 자에게만 손을 든다. 그것도 백 년 봉인뿐이다
    if ((sv.trespass || 0) < 100) return;
    sv.state = 'sealed'; sv.sealed = S.year; sv.sealedBy = 'creator'; sv.sealTerm = 100; S.creator.acts++;
    if (h && h.alive) { G.hooks.heroDies(h, '세상을 지은 이의 손에 봉인되었다'); }
    if (b && b.alive) { b.alive = false; b.died = S.year; }
    log('god', 3, `오래도록 지켜보던 ${J(R.o(), '이')} 마침내 손을 들었다. 「불멸자는 맡은 일을 마치면 물러나, 생명의 일에 손대지 않는다.」 규칙을 어긴 ${J(R.i(sv), '은')} ${yrs}년 만에 백 년 동안 봉인되었다.`);
  }
}
export function onDarkLordDeath(h) {
  const S = G.S; if (h.darkLord == null) return;
  const sv = S.imms[h.darkLord];
  if (sv.state === 'fallen') { log('god', 3, `불멸자 ${J(R.i(sv), '이')} 필멸자의 손에 쓰러졌다. 세상은 오래도록 그날을 기억했다.`); fallenDefeated(sv, G.rng, null); }
  const n = S.nations[h.nation]; if (n) { n.darkLord = null; G.hooks.remember && G.hooks.remember(n, 'i:' + sv.id, -80); }
}
