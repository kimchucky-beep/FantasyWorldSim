// 불멸자: 강림, 창조, 서로의 관계, 은거
import { G } from './state.js';
import { log, R, J, placeOf, locR, nameFeature, featLabel, lastAbout } from './chron.js';
import { DOMAINS, DOMAIN, TEMPERS, CREATE, EFFECTS, SPELL_WORDS } from './data.js';
import { makeLanguage, nameFrom, makeWord, lex, josa, ADJS } from './lang.js';
import { makeSpecies, suit, seedPop } from './life.js';
import { castCurse, castBless, makeProphecy, pickCurseFor } from './mystic.js';
import { applyEdit } from './planet.js';
import { makeItem } from './treasure.js';
import { makeWonder, makeWonderRace } from './wonders.js';
import { makeMonster } from './monsters.js';
import { MYST_INFO } from './mysteries.js';

// 영역끼리의 끌림과 반발
const OPP = [['light', 'dark'], ['life', 'death'], ['fire', 'frost'], ['fire', 'sea'], ['war', 'song'], ['war', 'wisdom'], ['sky', 'earth'], ['time', 'dream'], ['wild', 'fire'], ['fate', 'dream']];
const KIN = [['sea', 'sky'], ['wild', 'life'], ['beast', 'wild'], ['star', 'dream'], ['star', 'fate'], ['time', 'fate'], ['death', 'dark'], ['war', 'fire'], ['song', 'dream'], ['wisdom', 'star'], ['frost', 'death'], ['light', 'life'], ['earth', 'fire'], ['beast', 'war'], ['light', 'star'], ['song', 'sea']];
const pairIn = (L, a, b) => L.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
export function affinity(a, b) { return pairIn(OPP, a, b) ? -45 : pairIn(KIN, a, b) ? 30 : 0; }

export const BOND = { ally: '맹우', rival: '경쟁자', enemy: '숙적', lord: '주군', vassal: '권속', sibling: '형제', creator: '창조주', friend: '벗' };
const TEMPER = Object.fromEntries(TEMPERS.map(t => [t.key, t]));
export const divine = () => G.S.langs[0];

export const RULES = [
  '불멸자는 맡은 일을 마치면 물러나, 생명의 일에 손대지 않는다.',
  '생명은 스스로 먹고, 낳고, 이어 간다. 누구도 그 수명을 정해 주지 않는다.',
  '남겨진 마법은 사라지지 않으며, 배우려는 이는 누구든 배울 수 있다.',
  '축복과 저주와 예언은 말한 이의 힘만큼 강하다. 강대한 이의 말은 말한 이가 사라져도 남지만, 그 대상이 사라지면 함께 사라진다.',
  '불멸자끼리의 싸움이 세상을 무너뜨려서는 안 된다.',
];
export function initPantheon(rng) {
  const S = G.S;
  const L = makeLanguage(rng, { style: 'divine' }); L.id = 0; L.name = '신성어'; S.langs.push(L);
  // 태초의 신: 세상을 짓고 씨앗을 내린 뒤 규칙만 지킨다
  const cn = makeWord(L, rng, 3); L.used[cn] = 1;
  S.creator = { name: cn, title: '세상을 지은 이', epithet: '규칙을 지키는 이', rules: RULES, acts: 0 };
  const n = rng.int(7, 9);
  const doms = rng.shuffle(DOMAINS.slice()).slice(0, n);
  for (const d of doms) makeImmortal(d.key, rng);
}

// 불멸자의 동기: 신이 세상에 내려와 업적을 쌓는 까닭. 무엇을 자주 하는가(act)와 무엇을 이루면 「할 일을 다 했다」고 느끼는가(call)를 함께 기울인다.
// 동기는 영역·성정·선악에서 기운 확률로 정해지고, 같은 영역의 불멸자라도 서로 다른 까닭으로 같은 일을 한다.
export const MOTIVES = {
  teach:    { name: '지식 전수', why: '아는 것을 필멸자에게 가르치려는 뜻으로',       want: 0.8,  act: { spell: 2, name: 1.8, prophecy: 2, uplift: 2.5, mystery: 1.3 }, call: { spells: 1.8, names: 1.6, races: 1.4 } },
  help:     { name: '도움', why: '힘없는 이들을 돕고 싶다는 마음으로',             want: 0.8,  act: { bless: 3, uplift: 1.8, treasure: 1.5, quarrel: 0.5 }, call: { races: 1.6, servants: 1.4 } },
  pleasure: { name: '쾌락', why: '즐거움과 아름다움을 좇는 마음으로',               want: 0.5,  act: { treasure: 1.6, wonder: 1.8, mystery: 1.4, race: 1.3, quarrel: 0.5 }, call: { items: 1.8, mysteries: 1.5 } },
  judge:    { name: '징벌과 단죄', why: '죄를 묻고 벌하려는 뜻으로',                 want: 0.45, act: { curse: 4, beast: 1.8, quarrel: 1.5, prophecy: 1.5 }, call: { beasts: 1.8, servants: 1.3 } },
  law:      { name: '율법', why: '세상에 지킬 법도를 세우려는 뜻으로',             want: 0.7,  act: { prophecy: 2.5, name: 2, servant: 2, spell: 1.4 }, call: { names: 2, servants: 1.6, spells: 1.3 } },
  nature:   { name: '자연', why: '살아 있는 것들을 자라게 하려는 뜻으로',         want: 0.6,  act: { life: 1.8, beast: 1.8, shape: 2.5, wonder: 1.5 }, call: { species: 2, beasts: 1.6 } },
  love:     { name: '사랑', why: '곁에 둘 이들을 사랑하는 마음으로',               want: 0.9,  act: { race: 1.8, corace: 2.5, bless: 2.2, life: 1.4 }, call: { races: 1.8, servants: 1.5, species: 1.3 } },
  hope:     { name: '소망', why: '이루지 못한 소망을 이루어 주려는 마음으로',     want: 0.75, act: { bless: 2.5, prophecy: 1.6, uplift: 1.8, treasure: 1.3 }, call: { races: 1.5, items: 1.3, names: 1.3 } },
  ascetic:  { name: '고행', why: '스스로를 갈고닦으려는 뜻으로',                   want: 0.2,  act: { mystery: 2, spell: 1.4, quarrel: 0.2, race: 0.6, bless: 0.7 }, call: { mysteries: 2, spells: 1.4, items: 0.6 } },
  envy:     { name: '질투', why: '남이 가진 것을 넘어서려는 질투로',               want: 0.35, act: { quarrel: 3, curse: 1.6, treasure: 1.8, wonder: 1.4 }, call: { items: 2, beasts: 1.4 } },
  battle:   { name: '전투', why: '맞설 상대와 싸움을 구하는 마음으로',             want: 0.4,  act: { beast: 2, quarrel: 2.5, servant: 1.8, treasure: 1.4 }, call: { beasts: 2, items: 1.5, servants: 1.4 } },
  ambition: { name: '야망', why: '세상에 이름과 왕국을 남기려는 야망으로',         want: 0.85, act: { servant: 3, race: 1.6, wonderRace: 2.5, wonder: 2, corace: 1.4 }, call: { servants: 2, races: 1.8, mysteries: 1.3 } },
  survival: { name: '생존', why: '자신의 자리를 지키고 살아남으려는 마음으로',     want: 0.4,  act: { beast: 1.4, shape: 1.4, servant: 1.8, treasure: 1.4, spell: 1.6, quarrel: 0.5 }, call: { servants: 1.8, beasts: 1.4, items: 1.4 } },
};
const MOTIVE_DOMAIN = {
  sea: ['nature', 'survival'], fire: ['ambition', 'battle', 'pleasure'], earth: ['law', 'survival', 'nature'], sky: ['pleasure', 'hope'], wild: ['nature', 'survival'],
  beast: ['survival', 'battle', 'nature'], death: ['judge', 'ascetic', 'law'], dream: ['hope', 'pleasure', 'love'], time: ['law', 'ascetic'], star: ['teach', 'ascetic', 'hope'],
  light: ['help', 'judge', 'teach'], dark: ['envy', 'ambition', 'survival'], war: ['battle', 'ambition', 'judge'], wisdom: ['teach', 'law', 'ascetic'], frost: ['ascetic', 'survival'],
  life: ['love', 'help', 'nature'], fate: ['law', 'judge', 'hope'], song: ['pleasure', 'love', 'hope'],
};
const MOTIVE_TEMPER = { kind: ['help', 'love', 'hope'], stern: ['law', 'judge', 'ascetic'], fickle: ['pleasure', 'envy'], cruel: ['ambition', 'envy', 'battle', 'judge'], calm: ['ascetic', 'teach', 'nature'] };
const GOOD_MOTIVE = ['teach', 'help', 'love', 'hope', 'law', 'nature'], BAD_MOTIVE = ['pleasure', 'envy', 'ambition', 'judge', 'battle'];
function pickMotive(domain, temper, moral, lord, rng) {
  return rng.wpick(Object.keys(MOTIVES), k => {
    let w = 1;
    if ((MOTIVE_DOMAIN[domain] || []).includes(k)) w += 2;
    if ((MOTIVE_TEMPER[temper] || []).includes(k)) w += 1.5;
    if (moral >= 0.3 && GOOD_MOTIVE.includes(k)) w += 1; else if (moral <= -0.3 && BAD_MOTIVE.includes(k)) w += 1;
    if (lord && lord.motive === k) w += 2;   // 권속은 주인의 뜻을 닮기 쉽다
    return w;
  });
}

function makeImmortal(domain, rng, lord = null) {
  const S = G.S, d = DOMAIN[domain], L = divine();
  // 신들의 말에서 겹치지 않는 이름을 찾는다. 다 쓰였으면 꼬리를 늘인다(끝없이 맴돌지 않도록)
  let nm = '';
  for (let t = 0; t < 60; t++) { const w = makeWord(L, rng, rng.chance(0.6) ? 3 : 2); if (!S.imms.some(i => i.name === w)) { nm = w; break; } }
  if (!nm) { const base = makeWord(L, rng, 2); nm = base; while (S.imms.some(i => i.name === nm)) nm += '르'; }
  L.used[nm] = 1;
  const temper = rng.pick(TEMPERS).key;
  const moral = { kind: 0.7, stern: 0.2, fickle: 0, cruel: -0.7, calm: 0.25 }[temper] + rng.range(-0.2, 0.2) + (['dark', 'death', 'war'].includes(domain) ? -0.15 : ['light', 'life', 'song', 'wisdom'].includes(domain) ? 0.15 : 0);
  // 머무는 성향: 일찍 물러나는 이부터 여러 시대를 거니는 이까지
  const linger = lord == null ? rng.wpick(['early', 'normal', 'long', 'ages'], k => ({ early: 2, normal: 4, long: 3, ages: 1.2 })[k]) : 'normal';
  const mv = Math.max(-1, Math.min(1, moral)), motive = pickMotive(domain, temper, mv, lord != null ? S.imms[lord] : null, rng);
  const im = {
    linger, deadline: { early: rng.int(60, 180), normal: rng.int(250, 450), long: rng.int(650, 1100), ages: rng.int(1300, 2200) }[linger],
    motive, id: S.imms.length, name: nm, domain, title: lord == null ? rng.pick(d.titles) : null, temper, moral: Math.max(-1, Math.min(1, moral)),
    tier: lord == null ? 0 : 1, creator: lord, lord, power: lord == null ? rng.range(6, 10) : rng.range(2, 5),
    state: 'waiting', descended: null, home: null, sanctum: null, withdrew: null,
    works: { species: 0, races: 0, spells: 0, beasts: 0, names: 0, servants: 0 },
    goal: lord != null ? rng.int(2, 4) : rng.int(20, 27), wantsRace: rng.chance(MOTIVES[motive].want), rel: {}, bonds: {}, friends: [], visitors: [], color: d.color,
  };
  S.imms.push(im);
  return im;
}

export const active = () => G.S.imms.filter(i => i.state === 'active');
const immTok = i => R.i(i);
const fullName = i => i.title ? `${i.name}, ${i.title}` : i.name;

function setRel(a, b, v) { a.rel[b.id] = v; b.rel[a.id] = v; }
function addRel(a, b, dv) { setRel(a, b, Math.max(-100, Math.min(100, (a.rel[a.id === b.id ? -1 : b.id] || 0) + dv))); }
function setBond(a, b, ab, ba) { a.bonds[b.id] = ab; b.bonds[a.id] = ba; }

function updateBonds(a, b) {
  if (a.bonds[b.id] === 'lord' || a.bonds[b.id] === 'vassal' || a.bonds[b.id] === 'creator') return;
  const r = a.rel[b.id] || 0, old = a.bonds[b.id];
  let nb = r > 55 ? 'ally' : r < -70 ? 'enemy' : r < -35 ? 'rival' : null;
  if (old === 'sibling' && nb !== 'enemy') return;
  if (nb === old) return;
  if (nb) setBond(a, b, nb, nb); else { delete a.bonds[b.id]; delete b.bonds[a.id]; }
  if (nb === 'ally') log('god', 2, `${J(immTok(a), '과')} ${J(immTok(b), '은')} 서로를 ${BOND.ally}로 여기게 되었다.`);
  if (nb === 'enemy') log('god', 3, `${J(immTok(a), '과')} ${J(immTok(b), '은')} 끝내 ${BOND.enemy}이 되었다.`);
  if (nb === 'rival' && !old) log('god', 2, `${J(immTok(a), '과')} ${J(immTok(b), '은')} 서로를 못마땅히 여기기 시작했다.`);
}

function homeFor(d, rng) {
  const P = G.P;
  const regs = P.regions.filter(r => r.land);
  const score = r => {
    switch (d.prefer) {
      case 'coast': return r.coast ? 2 + r.temp / 30 : 0.1;
      case 'hot': return Math.max(0.05, r.temp - 15);
      case 'cold': return r.temp < 2 ? 3 : 0.1;
      case 'high': return Math.max(0.05, r.elev * 5);
      case 'forest': return r.fert > 0.6 ? 2 : 0.1;
      case 'wet': return r.precip > 0.6 ? 2 : 0.2;
      case 'dry': return r.precip < 0.2 ? 2 : 0.2;
      default: return 1;
    }
  };
  return rng.wpick(regs, score).id;
}

function descend(im, rng) {
  const S = G.S, d = DOMAIN[im.domain];
  im.state = 'active'; im.descended = S.year; im.home = homeFor(d, rng);
  const r = G.P.regions[im.home];
  const verbs = { sea: '물보라를 일으키며 바다에서 걸어 나왔다', fire: '불기둥이 되어 땅에 떨어졌다', sky: '바람을 타고 내려앉았다', star: '별똥별처럼 떨어졌다', dark: '그림자 속에서 몸을 일으켰다', earth: '바위를 가르고 솟아올랐다', frost: '눈보라와 함께 내려왔다', death: '안개를 끌고 고요히 내려왔다' };
  const how = verbs[im.domain] || '하늘이 갈라진 틈으로 내려왔다';
  log('god', 3, `${DOMAIN[im.domain].name}의 불멸자 ${J(immTok(im), '이')} ${placeOf(im.home)}에 ${how}. 그는 「${im.title}」${josa(im.title, '이라')} 불렸다. ${MOTIVES[im.motive] ? `${MOTIVES[im.motive].why} 내려온 길이었다.` : ''}${{ early: '', normal: '', long: ' 그는 서두르는 법이 없었다.', ages: ' 그는 이 세상을 오래도록 거닐 작정이었다.' }[im.linger] || ''}`, locR(im.home));
  // 다른 불멸자와의 첫 관계
  for (const o of S.imms) {
    if (o === im || o.state === 'waiting') continue;
    let v = affinity(im.domain, o.domain) + rng.range(-20, 20);
    if ((im.temper === 'cruel') !== (o.temper === 'cruel')) v -= 12;
    if (im.temper === 'kind' && o.temper === 'kind') v += 10;
    setRel(im, o, Math.round(v));
    if (o.tier === 0 && im.tier === 0 && affinity(im.domain, o.domain) > 0 && rng.chance(0.25)) {
      setBond(im, o, 'sibling', 'sibling'); addRel(im, o, 25);
      log('god', 2, `${J(immTok(im), '과')} ${J(immTok(o), '은')} 서로가 같은 근원에서 나온 형제임을 알아보았다.`);
    }
    updateBonds(im, o);
  }
  // 하늘과 땅의 이름
  const L = divine();
  if (!S.worldName) {
    const nm = nameFrom(L, rng, ['땅', rng.pick(['어머니', '요람', '고향'])].slice(rng.chance(0.5) ? 0 : 1));
    S.worldName = { ...nm, by: 'i:' + im.id, year: S.year };
    log('name', 3, `${J(immTok(im), '은')} 발아래의 둥근 세상을 「${nm.name}」${josa(nm.name, '이라')} 불렀다. 뜻은 「${nm.meaning}」.`);
  }
  const bodies = [...S.sky.suns, ...S.sky.moons].filter(b => !S.skyNames[b.key]);
  if (bodies.length && rng.chance(0.85)) {
    const b = bodies[0];
    const taken = new Set(Object.values(S.skyNames).flat().map(x => x.name));
    let nm, tries = 0;
    do nm = nameFrom(L, rng, b.key.startsWith('sun') ? [rng.pick(['금빛', '타오르는', '첫', '쌍둥이', '두 번째', '밝은']), rng.pick(['해', '불', '눈', '심장'])] : [rng.pick(['흰', '푸른', '붉은', '잠든', '외로운', '은빛']), rng.pick(['달', '눈', '거울', '등불', '아이'])]); while (taken.has(nm.name) && ++tries < 12);
    S.skyNames[b.key] = [{ lang: 0, ...nm, by: 'i:' + im.id, year: S.year }];
    log('name', 2, `${J(immTok(im), '은')} 하늘의 ${b.desc}에 「${nm.name}」${josa(nm.name, '이라')}는 이름을 주었다. 뜻은 「${nm.meaning}」.`);
  }
  nameNear(im, rng, 2);
}

function nameNear(im, rng, k) {
  const r = G.P.regions[im.home];
  const fs = r.feats.slice();
  for (const nb of r.nb) for (const f of G.P.regions[nb].feats) if (!fs.includes(f)) fs.push(f);
  let done = 0;
  for (const f of rng.shuffle(fs)) {
    if (done >= k) break;
    const res = nameFeature(f, 0, 'i:' + im.id, rng);
    if (res && res.first) {
      done++; im.works.names++;
      log('name', 2, `${J(immTok(im), '은')} ${featLabel(f).replace(/^.*?(\S+)$/, '그 $1')}에 「${res.entry.name}」${josa(res.entry.name, '이라')} 이름을 붙였다. 뜻은 「${res.entry.meaning}」. → ${R.f(f)}`, { x: G.P.features[f].x, y: G.P.features[f].y });
    }
  }
}

function createLife(im, rng) {
  const S = G.S, P = G.P, d = DOMAIN[im.domain];
  const used = new Set(S.species.filter(s => s.origin.by === im.id).map(s => s.body));
  const tpl = CREATE[im.domain].find(t => !used.has(t.body)); if (!tpl) return false;
  const r = P.regions[im.home];
  const habitat = tpl.habitat || 'land';
  const mid = tpl.hot ? Math.max(r.temp, 22) : tpl.cold ? Math.min(r.temp, -2) : r.temp;
  const sp = makeSpecies({
    habitat, diet: tpl.diet, fly: !!tpl.fly, size: tpl.size ?? (tpl.diet === 'producer' ? 0.2 : 0.3), body: tpl.body,
    tmin: mid - 14, tmax: mid + 14, pmin: tpl.hot ? 0 : 0.1, pmax: 1.4, intel: tpl.diet === 'producer' ? 0 : rng.range(0.1, 0.35), magic: rng.range(0.2, 0.6),
    origin: { type: 'created', by: im.id }, home: im.home, notable: true, ageless: rng.chance(0.05),
  }, rng);
  sp.lifespan = sp.ageless ? Infinity : sp.lifespan;
  const nm = nameFrom(divine(), rng, [rng.pick(d.concepts), rng.pick(['아이', '숨', '노래', '씨앗', '손'])]);
  sp.names.push({ lang: 0, name: nm.name, meaning: nm.meaning, by: 'i:' + im.id, year: S.year });
  // 살 만한 곳에 놓는다
  let targets = [im.home, ...r.nb].filter(x => suit(sp, P.regions[x]) > 0.1);
  if (!targets.length) targets = P.regions.filter(x => suit(sp, x) > 0.4).slice(0, 6).map(x => x.id);
  for (const t of targets.slice(0, 5)) seedPop(sp, t, 20);
  im.works.species++;
  log('life', 2, `${J(immTok(im), '은')} ${sp.label}${josa(sp.label, '을')} 빚고 「${nm.name}」(${nm.meaning})${josa(nm.name, '이라')} 불렀다. → ${R.s(sp)}`, locR(im.home));
  return true;
}

export function raceForm(doms) { return doms.length === 1 ? DOMAIN[doms[0]].sentient : `${DOMAIN[doms[0]].sentient.replace(/ ?인간형$/, '')}, 그리고 ${DOMAIN[doms[1]].sentient}`; }

function createRace(im, rng, partner) {
  const S = G.S, P = G.P, d = DOMAIN[im.domain];
  const r = P.regions[im.home];
  const doms = partner ? [im.domain, partner.domain] : [im.domain];
  const big = doms.some(x => x === 'frost' || x === 'time');
  const hot = doms.some(x => DOMAIN[x].hot), cold = doms.some(x => DOMAIN[x].cold);
  const mid = hot ? Math.max(r.temp, 20) : cold ? Math.min(r.temp, 0) : Math.max(4, Math.min(22, r.temp));
  const apt = Math.max(...doms.map(x => DOMAIN[x].apt));
  const sp = makeSpecies({
    habitat: doms.some(x => DOMAIN[x].amph) ? 'amph' : 'land', diet: 'omni', fly: doms.some(x => DOMAIN[x].fly),
    size: big ? rng.range(0.7, 0.95) : rng.range(0.25, 0.55), tmin: mid - 18, tmax: mid + 18, pmin: 0.05, pmax: 1.4,
    intel: rng.range(0.85, 1), magic: Math.min(1, apt * rng.range(0.7, 1.2)), ageless: rng.chance(Math.max(...doms.map(x => DOMAIN[x].ageless))),
    origin: { type: 'created', by: im.id, with: partner ? partner.id : null }, home: im.home, notable: true, form: raceForm(doms), body: '지성체',
  }, rng);
  const nm = nameFrom(divine(), rng, [rng.pick(d.concepts), rng.pick(['아이', '사람', '형제', '손'])]);
  sp.names.push({ lang: 0, name: nm.name, meaning: nm.meaning, by: 'i:' + im.id, year: S.year });
  im.works.races++; if (partner) partner.works.races++;
  const who = partner ? `${J(immTok(im), '과')} ${immTok(partner)}${josa(partner.name, '이')} 함께` : J(immTok(im), '이');
  log('god', 3, `${who} ${sp.form}${josa(sp.form, '을')} 빚었다. 불멸자들은 그들을 「${nm.name}」(${nm.meaning})${josa(nm.name, '이라')} 불렀다. 그들은 생각하고, 말하고, 이름을 지을 줄 알았다.${sp.ageless ? ' 그들은 늙지 않았다.' : ''}`, locR(im.home));
  G.hooks.awaken(sp, { type: 'created', by: im.id });
  if (rng.chance(0.6 + TEMPER[im.temper].bless * 0.1)) castBless('thrive', { t: 'i', id: im.id }, { t: 'species', id: sp.id }, rng, '자신이 빚은 아이들에게');
  return sp;
}

function uplift(im, rng) {
  const S = G.S;
  const near = new Set([im.home, ...G.P.regions[im.home].nb]);
  const cands = S.species.filter(s => s.extinct == null && !s.sentient && s.diet !== 'producer' && s.habitat !== 'sea' && [...near].some(r => S.pops[r][s.id] != null));
  if (!cands.length) return false;
  const sp = cands.sort((a, b) => b.intel - a.intel)[0];
  sp.intel = 0.85; sp.magic = Math.max(sp.magic, 0.3); sp.origin = { ...sp.origin, awakenedBy: im.id };
  sp.form = `두 발로 서고 말을 하게 된 ${sp.body}`;
  log('god', 3, `${J(immTok(im), '은')} ${J(R.s(sp), '에게')} 숨을 불어넣었다. 짐승이던 그들이 생각하고 말하기 시작했다.`, locR(im.home));
  im.works.races++;
  G.hooks.awaken(sp, { type: 'awakened', by: im.id });
  return true;
}

export function makeSiteRaw(im, rid, rng, kind) { return makeSite(im, rid, rng, kind); }
export function makeSite(im, rid, rng, kind) {
  const S = G.S, r = G.P.regions[rid];
  const nm = nameFrom(divine(), rng, [rng.pick(DOMAIN[im.domain].concepts), rng.pick(['샘', '문', '탑', '돌', '집'])]);
  const site = { id: S.sites.length, name: nm.name, meaning: nm.meaning, kind: kind || DOMAIN[im.domain].site, region: rid, x: r.x, y: r.y, imm: im.id, spells: [], year: S.year, sanctum: false };
  S.sites.push(site);
  return site;
}

export function makeSpell(creator, effect, rng, nameK, siteId) {
  const S = G.S;
  const L = creator.t === 'i' || creator.t === 'o' ? divine() : S.langs[S.nations[S.heroes[creator.id].nation].lang];
  const native = makeWord(L, rng, rng.int(2, 3));
  const sp = { id: S.spells.length, name: nameK, native, effect, power: rng.int(creator.t === 'h' ? 1 : 2, creator.t === 'h' ? 4 : 5), creator, year: S.year, site: siteId ?? null, knownBy: [], firstLearned: null };
  S.spells.push(sp);
  return sp;
}

function leaveSpell(im, rng) {
  const d = DOMAIN[im.domain];
  if (im.works.spells >= d.spells.length) return false;
  const [kname, eff] = d.spells[im.works.spells];
  const P = G.P;
  let rid = im.home;
  if (rng.chance(0.6)) { const c = P.regions[im.home].nbLand; if (c.length) rid = rng.pick(c); }
  const site = G.S.sites.find(s => s.imm === im.id && s.region === rid && !s.sanctum) || makeSite(im, rid, rng);
  const sp = makeSpell({ t: 'i', id: im.id }, eff, rng, kname, site.id);
  site.spells.push(sp.id);
  im.works.spells++;
  log('magic', 2, `${J(immTok(im), '은')} ${placeOf(rid)}의 ${site.kind} ${R.x(site)}에 마법 ${R.m(sp)}(${sp.native}, ${EFFECTS[eff]})${josa(kname, '을')}` + ' 새겨 두었다. 언젠가 누군가 이것을 익힐 것이다.', locR(rid));
  return true;
}

function makeBeast(im, rng, dormantProb = 0.5) {
  const S = G.S, d = DOMAIN[im.domain];
  let rid = im.home; const nbs = G.P.regions[im.home].nb.filter(n => G.P.regions[n].land); if (nbs.length) rid = rng.pick(nbs);
  if (im.domain === 'sea') { const s = G.P.regions[im.home].nbSea; if (s.length) rid = rng.pick(s); }
  const title = rng.chance(0.5) ? rng.pick(d.beasts) : null;
  const b = makeMonster({ region: rid, domain: im.domain, title, dormant: rng.chance(dormantProb), creator: { t: 'i', id: im.id }, origin: 'god', variant: 0.2 }, rng);
  b.power += 4;
  im.works.beasts++;
  log('god', 2, `${J(immTok(im), '은')} ${b.title}${josa(b.title, '을')} 낳았다. 그것의 이름은 ${R.b(b)}. ${b.desc}${b.dormant ? ' 그것은 곧 깊은 잠에 들었다.' : ''}`, locR(rid));
  if (b.dormant && rng.chance(0.6)) makeProphecy('wake', { t: 'i', id: im.id }, { beast: b.id, region: rid, after: rng.int(3, 20) * 100 }, rng);
  return b;
}

function shapeLand(im, rng) {
  const S = G.S, P = G.P, d = im.domain;
  const regs = P.regions.filter(r => r.land);
  const near = [im.home, ...P.regions[im.home].nbLand];
  const rid = rng.pick(near), r = P.regions[rid];
  let e, txt;
  if (d === 'earth' || d === 'fire' || d === 'sky' || rng.chance(0.3)) {
    e = { type: 'raise', cell: r.cell, r: 0.09, amt: rng.range(0.35, 0.6), regions: [rid, ...r.nbLand] };
    txt = d === 'fire' ? '땅속의 불을 불러 올려 산을 솟게 했다' : '두 손으로 땅을 밀어 올려 산을 빚었다';
  } else {
    const bio = d === 'frost' ? 'tundra' : d === 'death' || d === 'dark' ? 'shrub' : d === 'wild' || d === 'life' ? (r.temp > 20 ? 'jungle' : 'forest') : d === 'time' ? 'desert' : 'forest';
    e = { type: 'biome', region: rid, biome: bio };
    txt = { tundra: '숨을 내쉬어 땅을 얼렸다', shrub: '손을 얹어 땅의 생기를 거두었다', jungle: '노래를 불러 밀림을 일으켰다', forest: '씨앗을 뿌려 숲을 일으켰다', desert: '천 년을 한 순간에 흘려 땅을 모래로 만들었다' }[bio];
  }
  S.edits.push(e); applyEdit(P, e); G.flags.terrain = true;
  log('nature', 2, `${J(immTok(im), '이')} ${placeOf(rid)}에서 ${txt}.`, locR(rid));
  return true;
}

function makeServant(im, rng) {
  const S = G.S;
  if (im.tier !== 0 || im.works.servants >= 2) return false;
  const sv = makeImmortal(im.domain, rng, im.id);
  sv.title = `${im.name}의 ${rng.pick(['그림자', '오른손', '사자(使者)', '파수꾼', '노래', '첫째 딸', '첫째 아들', '불꽃', '숨결'])}`;
  sv.state = 'active'; sv.descended = S.year; sv.home = im.home; sv.goal = rng.int(2, 4); sv.wantsRace = false;
  sv.moral = Math.max(-1, Math.min(1, im.moral + rng.range(-0.4, 0.4)));
  setBond(sv, im, 'lord', 'vassal'); setRel(sv, im, 60 + rng.int(0, 30));
  for (const o of S.imms) if (o !== sv && o !== im && o.state !== 'waiting') setRel(sv, o, Math.round((im.rel[o.id] || 0) * 0.7 + rng.range(-10, 10)));
  im.works.servants++; im.power += 0.5;
  log('god', 2, `${J(immTok(im), '은')} 자신을 따를 불멸자를 빚었다. 그의 이름은 ${immTok(sv)}, 「${sv.title}」.`, locR(im.home));
  return true;
}

function quarrel(a, b, rng) {
  const S = G.S, P = G.P;
  const pa = a.power + rng.range(0, 5), pb = b.power + rng.range(0, 5);
  const [w, l] = pa >= pb ? [a, b] : [b, a];
  addRel(a, b, -15);
  const rid = rng.chance(0.5) ? a.home : b.home;
  log('god', 3, `${J(immTok(a), '과')} ${J(immTok(b), '이')} ${placeOf(rid)} 하늘에서 맞붙었다. 땅이 흔들리고 하늘이 찢어졌다. 이긴 쪽은 ${immTok(w)}${josa(w.name, '이다') === '이다' ? '이었다' : '였다'}.`, locR(rid));
  // 싸움의 흉터
  if (P.regions[rid].land && rng.chance(0.6)) {
    const e = { type: 'biome', region: rid, biome: rng.chance(0.5) ? 'desert' : 'shrub' };
    S.edits.push(e); applyEdit(P, e); G.flags.terrain = true;
    log('nature', 1, `그 싸움의 흉터로 ${placeOf(rid)}의 땅이 메말랐다.`, locR(rid));
  }
  w.power += 0.6; l.power = Math.max(1, l.power - 0.4);
  const gap = w.power - l.power;
  if (l.tier === 1 && l.lord !== w.id && rng.chance(0.4) && S.imms[l.lord]) {
    const old = S.imms[l.lord];
    delete l.bonds[old.id]; delete old.bonds[l.id];
    l.lord = w.id; setBond(l, w, 'lord', 'vassal'); setRel(l, w, 30); addRel(l, old, -40);
    log('god', 3, `${J(immTok(l), '은')} 옛 주인 ${J(immTok(old), '을')} 등지고 ${J(immTok(w), '의')} 권속이 되었다.`);
  } else if (l.tier === 0 && gap > 3 && !l.lord && !Object.values(l.bonds).includes('vassal') && rng.chance(0.35)) {
    l.lord = w.id; setBond(l, w, 'lord', 'vassal'); setRel(l, w, 10);
    log('god', 3, `패한 ${J(immTok(l), '은')} ${J(immTok(w), '의')} 아래에 서기로 맹세했다. 불멸자들 사이에 처음으로 위아래가 생겼다.`);
  } else if (!S.creator.averted && gap > 3.5 && w === a && rng.chance(0.15)) {
    // 싸움을 걸어 세상을 부순 쪽을 태초의 신이 봉인한다
    w.state = 'sealed'; w.sealed = S.year; w.sealedBy = 'creator'; w.sealTerm = rng.int(100, 500); S.creator.acts++;
    log('god', 3, `싸움이 세상을 무너뜨릴 지경에 이르자, 오랫동안 지켜보기만 하던 ${J(R.o(), '이')} 손을 들었다. 「불멸자끼리의 싸움이 세상을 무너뜨려서는 안 된다.」 규칙을 어긴 ${J(immTok(w), '은')} ${placeOf(w.home)} 깊은 곳에 ${w.sealTerm}년 동안 봉인되었다.`, locR(w.home));
  }
  updateBonds(a, b);
  // 동맹들이 편을 든다
  for (const o of S.imms) {
    if (o === a || o === b || o.state === 'waiting') continue;
    if (o.bonds[a.id] === 'ally' || o.bonds[a.id] === 'vassal' || o.bonds[a.id] === 'sibling') { addRel(o, b, -8); updateBonds(o, b); }
    if (o.bonds[b.id] === 'ally' || o.bonds[b.id] === 'vassal' || o.bonds[b.id] === 'sibling') { addRel(o, a, -8); updateBonds(o, a); }
  }
}

// 불멸자마다 다른 사명: 무엇을 이루었을 때 「할 일을 다 했다」고 느끼는가는 영역과 성정이 정한다.
// 가중치의 합은 예전과 같게(9) 맞춰, 은거가 빨라지거나 늦어지는 것이 아니라 *누가 무엇으로 만족하는가*만 바뀐다.
const CALL_BASE = { species: 1, spells: 1, beasts: 1, names: 0.5, servants: 1, races: 2, mysteries: 1, items: 1.5 };
const CALL_DOMAIN = {
  sea: { species: 2, beasts: 1.5 }, fire: { spells: 1.8, items: 1.5 }, earth: { items: 2, mysteries: 1.4 }, sky: { spells: 1.8, names: 2 },
  wild: { species: 2.2, beasts: 1.4 }, beast: { beasts: 2.5, species: 1.4 }, death: { servants: 2, mysteries: 1.6 }, dream: { mysteries: 2.5, names: 2 },
  time: { mysteries: 2, items: 1.5 }, star: { spells: 2, mysteries: 1.6 }, light: { races: 1.5, servants: 1.5 }, dark: { beasts: 1.8, mysteries: 1.8 },
  war: { servants: 2, beasts: 1.5, items: 1.4 }, wisdom: { races: 1.8, names: 3, spells: 1.4 }, frost: { beasts: 1.6, items: 1.6 }, life: { species: 2, races: 1.5 },
};
const CALL_TEMPER = { kind: { servants: 1.5, races: 1.3 }, stern: { spells: 1.4, items: 1.3 }, cruel: { beasts: 1.6, servants: 0.7 }, calm: { names: 1.5, mysteries: 1.4 }, fickle: null };
export function callingOf(im) {
  const w = { ...CALL_BASE };
  for (const [k, m] of Object.entries(CALL_DOMAIN[im.domain] || {})) w[k] *= m;
  for (const [k, m] of Object.entries(MOTIVES[im.motive]?.call || {})) w[k] *= m;
  const t = CALL_TEMPER[im.temper];
  if (t) for (const [k, m] of Object.entries(t)) w[k] *= m;
  else for (const k of Object.keys(w)) w[k] *= 0.6 + 0.8 * (((im.id * 2654435761 + k.length * 40503) >>> 0) % 1000) / 1000;   // 변덕스러운 이는 불멸자마다 제멋대로
  const sum = Object.values(w).reduce((a, b) => a + b, 0), f = 9 / sum;
  for (const k of Object.keys(w)) w[k] *= f;
  return w;
}
function isDone(im) {
  const w = im.works, c = callingOf(im);
  const total = w.species * c.species + w.spells * c.spells + w.beasts * c.beasts + w.names * c.names + w.servants * c.servants + w.races * c.races + (im.mysteries || 0) * c.mysteries + (im.items || 0) * c.items;
  return total >= im.goal && (!im.wantsRace || w.races > 0);
}

const SANCTUM = { sea: '심해의 궁전', sky: '구름 위 봉우리', star: '별빛 봉우리', frost: '얼음 끝의 성채', death: '안개 너머의 회랑', dark: '세상 밑의 그림자 골짜기', dream: '깨어서는 닿지 못하는 안개 섬', fire: '불의 산 꼭대기', earth: '산의 심장', time: '시간이 멈춘 모래 언덕' };
// 은거처를 정한다. 주인을 잃은(lord가 null인) 권속도 있으니 주인이 있을 때만 주인의 은거처를 따른다
function makeSanctum(im, rng) {
  const S = G.S, P = G.P;
  const lord = im.tier === 1 && im.lord != null ? S.imms[im.lord] : null;
  let target;
  if (lord && lord.sanctum) target = lord.sanctum.region;
  else if (im.domain === 'sea') target = rng.wpick(P.regions.filter(r => !r.land), r => r.nbLand.length ? 0 : 1).id;
  else if (['frost', 'death'].includes(im.domain)) target = rng.wpick(P.regions.filter(r => r.land), r => r.temp < -14 ? 1 : 0.001).id;
  else target = rng.wpick(P.regions.filter(r => r.land), r => Math.pow(Math.max(0.01, r.elev), 4) * (r.feats.length ? 1 : 0.5)).id;
  const kind = lord && lord.sanctum ? lord.sanctum.kind : (SANCTUM[im.domain] || rng.pick(['닿을 수 없는 봉우리', '지도에 없는 섬', '구름 속의 정원']));
  let site = S.sites.find(s => s.sanctum && s.region === target);
  if (!site) { site = makeSite(im, target, rng, kind); site.sanctum = true; }
  return { region: target, kind, site: site.id };
}
// 은거처가 없는 불멸자(은거한 적 없이 봉인된 이 등)에게 하나 마련해 준다
export const ensureSanctum = (im, rng) => im.sanctum || (im.sanctum = makeSanctum(im, rng));
export function withdraw(im, rng) {
  const S = G.S;
  if (im.state !== 'active' || im.catastropheRetreat) return;
  // 다시 은거할 때는 전에 머물던 은거처로 돌아간다
  const sanct = im.sanctum || makeSanctum(im, rng), target = sanct.region, kind = sanct.kind;
  im.state = 'withdrawn'; im.withdrew = S.year; im.sanctum = sanct;
  const stayed = S.mortalStart != null && S.year > S.mortalStart ? S.year - S.mortalStart : 0;
  const how = im.linger === 'ages' && stayed > 800 ? `${stayed}년 동안 필멸자들 사이를 거닐던 ` : im.linger === 'early' ? '맡은 일을 서둘러 마친 ' : '할 일을 다 마쳤다고 여긴 ';
  log('god', 3, `${how}${J(immTok(im), '은')} 누구도 닿을 수 없는 ${placeOf(target)}의 ${kind}${josa(kind, '로')} 물러났다. 그 뒤로 ${J(immTok(im), '은')} 세상을 내려다볼 뿐, 생명의 일에 손대지 않았다.`, locR(target));
  // 남겨진 권속의 선택: 주인을 따라 은거하거나, 홀로 세상에 남는다(성정이 정한다)
  for (const sv of S.imms) if (sv.tier === 1 && sv.lord === im.id && sv.state === 'active' && !sv.errand && !sv.catastropheRetreat) {
    const follow = { kind: 0.85, stern: 0.9, calm: 0.8, fickle: 0.5, cruel: 0.2 }[sv.temper] ?? 0.6;
    if (rng.chance(follow)) withdraw(sv, rng);
    else { sv.lord = null; log('god', 2, `${J(R.i(im), '이')} 세상을 등지고 물러나도, ${J(R.i(sv), '은')} 그를 따르지 않았다. 권속이던 ${J(R.i(sv), '은')} 홀로 이 땅에 남았다.`, null, lastAbout(['i:' + im.id], 3) ?? null); }
  }
}

// 강림 시대: 한 걸음(2,000년)마다
export function godsAncientTick(rng) {
  const S = G.S;
  const waiting = S.imms.filter(i => i.state === 'waiting' && i.tier === 0);
  if (waiting.length && (rng.chance(0.6) || !active().length)) descend(waiting[0], rng);
  const descended = S.imms.filter(i => i.state !== 'waiting' && i.tier === 0).length;
  const sinceDescent = (S.year - S.descentStart) / 2000;
  for (const im of active()) {
    if (!rng.chance(0.85)) continue;
    if (rng.chance(0.5)) act(im, rng, descended >= Math.min(4, S.imms.filter(i => i.tier === 0).length) && sinceDescent >= 4);
    act(im, rng, descended >= Math.min(4, S.imms.filter(i => i.tier === 0).length) && sinceDescent >= 4);
  }
  heavenDrift(rng, 1);
  // 세상을 지은 이도 아주 드물게, 놀라운 생명을 빚는다
  const c = S.creator;
  if ((c.mysteries || 0) < 5 && rng.chance(0.15)) { makeMystery({ t: 'o' }, rng); c.mysteries = (c.mysteries || 0) + 1; }
  if ((c.items || 0) < 3 && rng.chance(0.1)) { const rs = G.P.regions.filter(r => r.land); makeItem({ t: 'o' }, rng, { t: 'lost', region: rng.pick(rs).id }, '다시 한 번 손수'); c.items = (c.items || 0) + 1; }
  if ((c.wonders || 0) < 2 && rng.chance(0.07)) { if (makeWonder({ t: 'o' }, rng)) c.wonders = (c.wonders || 0) + 1; }
  else if (!c.madeRace && S.species.some(s => s.sentient) && rng.chance(0.03)) { if (makeWonderRace({ t: 'o' }, rng)) c.madeRace = true; }
}

function act(im, rng, raceOk) {
  const S = G.S, d = DOMAIN[im.domain], tm = TEMPER[im.temper];
  const others = S.imms.filter(o => o !== im && (o.state === 'active' || o.state === 'withdrawn'));
  const rivals = others.filter(o => (im.rel[o.id] || 0) < -35 && o.state === 'active');
  const allies = others.filter(o => (im.bonds[o.id] === 'ally' || im.bonds[o.id] === 'sibling') && o.state === 'active' && o.works.races === 0 && o.wantsRace);
  const acts = [
    ['life', im.works.species < CREATE[im.domain].length ? 3 : 0],
    ['spell', im.works.spells < d.spells.length ? 2 : 0],
    ['name', 1.2],
    ['beast', im.works.beasts < (im.tier === 0 ? 3 : 1) ? 0.6 + tm.curse * 0.25 : 0],
    ['shape', ['earth', 'fire', 'frost', 'sky', 'wild', 'life', 'time'].includes(im.domain) ? 0.4 : 0.1],
    ['curse', S.species.some(s => s.sentient) ? tm.curse * 0.15 : 0],
    ['bless', tm.bless * 0.18],
    ['treasure', (im.items || 0) < (im.tier === 0 ? 4 : 2) ? 1.0 : 0],
    ['mystery', (im.mysteries || 0) < (im.tier === 0 ? 6 : 3) ? 1.3 : 0],
    ['wonder', !im.madeWonder && im.tier === 0 ? 0.5 : 0],
    ['wonderRace', raceOk && !im.madeWonderRace && im.tier === 0 && S.species.some(s => s.sentient) ? 0.15 : 0],
    ['prophecy', ['fate', 'star', 'time', 'dream', 'wisdom'].includes(im.domain) && S.species.some(s => s.sentient) ? 0.4 : 0.05],
    ['race', raceOk && im.wantsRace && im.works.races === 0 && im.tier === 0 ? 1.2 : 0],
    ['corace', raceOk && im.wantsRace && im.works.races === 0 && allies.length ? 0.5 : 0],
    ['uplift', raceOk && ['wisdom', 'life', 'beast', 'song'].includes(im.domain) && im.works.races === 0 && im.wantsRace ? 0.4 : 0],
    ['servant', im.tier === 0 && im.works.servants < 2 ? 0.3 + (im.power > 8 ? 0.3 : 0) : 0],
    ['quarrel', rivals.length ? 0.5 + tm.curse * 0.15 : 0],
  ];
  const mact = MOTIVES[im.motive]?.act;
  const a = rng.wpick(acts, x => x[1] * (mact?.[x[0]] ?? 1)); if (!a) return;
  switch (a[0]) {
    case 'life': createLife(im, rng); break;
    case 'spell': leaveSpell(im, rng); break;
    case 'name': nameNear(im, rng, 2); break;
    case 'beast': makeBeast(im, rng); break;
    case 'shape': shapeLand(im, rng); break;
    case 'curse': godCurse(im, rng); break;
    case 'bless': godBless(im, rng); break;
    case 'mystery': makeMystery({ t: 'i', id: im.id }, rng); break;
    case 'wonder': im.madeWonder = true; makeWonder({ t: 'i', id: im.id }, rng); break;
    case 'wonderRace': im.madeWonderRace = true; makeWonderRace({ t: 'i', id: im.id }, rng); break;
    case 'treasure': {
      im.items = (im.items || 0) + 1;
      const mine = S.nations.filter(n => n.fallen == null && S.species[n.sp].origin.by === im.id);
      if (mine.length && rng.chance(0.5)) makeItem({ t: 'i', id: im.id }, rng, { t: 'n', id: rng.pick(mine).id }, '자신이 빚은 아이들에게 주려고');
      else { const site = S.sites.find(s => s.imm === im.id && !s.sanctum) || makeSite(im, im.home, rng); makeItem({ t: 'i', id: im.id }, rng, { t: 'site', id: site.id }); }
      break;
    }
    case 'prophecy': godProphecy(im, rng); break;
    case 'race': createRace(im, rng); break;
    case 'corace': createRace(im, rng, rng.pick(allies)); break;
    case 'uplift': if (!uplift(im, rng)) createRace(im, rng); break;
    case 'servant': makeServant(im, rng); break;
    case 'quarrel': quarrel(im, rng.pick(rivals), rng); break;
  }
  if (isDone(im) && im.state === 'active' && (im.tier === 1 || S.year - im.descended >= 6000)) withdraw(im, rng);
}

function godCurse(im, rng) {
  const S = G.S;
  const races = S.species.filter(s => s.sentient && s.extinct == null);
  const tpl = pickCurseFor(im.domain, rng);
  let target;
  if (tpl.target === 'region') target = { t: 'region', id: rng.pick([im.home, ...G.P.regions[im.home].nbLand]) };
  else if (tpl.target === 'species' && races.length) target = { t: 'species', id: rng.pick(races).id };
  else if (tpl.target === 'nation') { const ns = S.nations.filter(n => n.fallen == null); if (!ns.length) return; target = { t: 'nation', id: rng.pick(ns).id }; }
  else return;
  castCurse(tpl.key, { t: 'i', id: im.id }, target, rng, im.temper === 'cruel' ? '심심풀이로' : '노여움에 차서');
}

function godBless(im, rng) {
  const S = G.S;
  const mine = S.nations.filter(n => n.fallen == null && (S.species[n.sp].origin.by === im.id || (n.faith != null && S.faiths[n.faith].deity === im.id)));
  if (mine.length && rng.chance(0.6)) { const n = rng.pick(mine); castBless(rng.pick(['peace', 'victory']), { t: 'i', id: im.id }, { t: 'nation', id: n.id }, rng, '자신을 섬기는 이들에게'); return; }
  const rid = rng.pick([im.home, ...G.P.regions[im.home].nbLand]);
  if (G.P.regions[rid].land) castBless('bounty', { t: 'i', id: im.id }, { t: 'region', id: rid }, rng);
}

function godProphecy(im, rng) {
  const S = G.S;
  const races = S.species.filter(s => s.sentient && s.extinct == null);
  const curses = S.curses.filter(c => c.active);
  const beasts = S.beasts.filter(b => b.alive);
  const r = rng.next();
  if (r < 0.45 && (curses.length || beasts.length)) {
    const useC = curses.length && (!beasts.length || rng.chance(0.5));
    makeProphecy('chosen', { t: 'i', id: im.id }, { curse: useC ? rng.pick(curses).id : null, beast: useC ? null : rng.pick(beasts).id, sp: races.length && rng.chance(0.6) ? rng.pick(races).id : null }, rng);
  } else if (r < 0.7 && races.length) makeProphecy('rise', { t: 'i', id: im.id }, { sp: rng.pick(races).id, after: rng.int(2, 12) * 50 }, rng);
  else if (curses.length) makeProphecy('lift', { t: 'i', id: im.id }, { curse: rng.pick(curses).id, after: rng.int(2, 15) * 100 }, rng);
}

// 하늘의 관계는 은거한 뒤에도 천천히 움직인다
function heavenDrift(rng, scale) {
  const S = G.S;
  const live = S.imms.filter(i => i.state === 'active' || i.state === 'withdrawn');
  for (const a of live) for (const b of live) {
    if (a.id >= b.id || !rng.chance(0.15 * scale)) continue;
    let target = affinity(a.domain, b.domain) * 0.8 + (a.bonds[b.id] === 'sibling' ? 30 : 0) + (a.lord === b.id || b.lord === a.id ? 40 : 0) - Math.abs(a.moral - b.moral) * 25;
    const cur = a.rel[b.id] || 0;
    setRel(a, b, Math.round(cur + (target - cur) * 0.05 + rng.range(-6, 6)));
    updateBonds(a, b);
  }
  // 권속의 배신
  for (const sv of live) {
    if (sv.tier !== 1 || sv.lord == null) continue;
    const lord = S.imms[sv.lord];
    if ((sv.rel[lord.id] || 0) < -20 && rng.chance(0.3 * scale)) {
      delete sv.bonds[lord.id]; delete lord.bonds[sv.id]; sv.lord = null; setBond(sv, lord, 'enemy', 'enemy');
      log('god', 3, `${J(immTok(sv), '은')} 주인 ${J(immTok(lord), '을')} 떠나 스스로 서겠다고 선언했다.`);
    }
  }
}

// 지성 시대: 해마다
export function godsYear(rng) {
  const S = G.S;
  if (!S.creator.averted) { const c = S.creator; if ((c.mysteries || 0) < 7 && rng.chance(0.004)) { makeMystery({ t: 'o' }, rng); c.mysteries = (c.mysteries || 0) + 1; } if ((c.items || 0) < 5 && rng.chance(0.002)) { makeItem({ t: 'o' }, rng, { t: 'lost', region: rng.pick(G.P.regions.filter(r => r.land)).id }, '아무도 모르게'); c.items = (c.items || 0) + 1; } }
  for (const im of active()) {
    if (im.catastropheRoot != null || im.errand) continue; // 귀환한 불멸자의 활동은 새로운 목적을 따라 별도로 처리한다.
    if (rng.chance(im.linger === 'ages' ? 0.05 : im.linger === 'long' ? 0.07 : 0.09)) act(im, rng, true);
    if (im.catastropheRetreat) continue; // 할 일은 해도 물러나는 때는 스스로 정한다.
    if (!S.creator.averted && im.state === 'active' && !isDone(im) && S.year - Math.max(S.mortalStart, im.descended ?? 0) > (im.deadline ?? 300 + im.id * 40)) {
      S.creator.acts++;
      log('god', 2, `${R.o()}의 규칙에 따라 ${J(immTok(im), '도')} 더는 세상에 머물 수 없었다.`.replace('도도', '도'));
      withdraw(im, rng);
    } else if (im.state === 'active' && isDone(im) && (im.tier === 1 || S.year - im.descended >= 6000)) withdraw(im, rng);   // act()와 같은 하한: 내려온 지 6000년이 차야 맡은 일을 마쳐도 물러난다
  }
  if (S.imms.some(i => i.state === 'waiting' && i.tier === 0) && rng.chance(0.02)) descend(S.imms.find(i => i.state === 'waiting' && i.tier === 0), rng);
  if (rng.chance(0.08)) heavenDrift(rng, 0.3);
  // 하늘 위의 일 (필멸자는 꿈과 징조로만 안다)
  const wd = S.imms.filter(i => i.state === 'withdrawn');
  if (wd.length >= 2 && rng.chance(0.004)) {
    const a = rng.pick(wd); const enemies = wd.filter(o => o !== a && (a.rel[o.id] || 0) < -50);
    if (enemies.length) {
      const b = rng.pick(enemies); addRel(a, b, -5); updateBonds(a, b);
      log('god', 2, `그해 밤하늘이 붉게 물들었다. 사람들은 몰랐지만, 그것은 ${J(immTok(a), '과')} ${J(immTok(b), '이')} 멀리서 서로를 노려본 빛이었다.`);
    }
  }
  if (wd.length && rng.chance(0.004)) {
    const a = rng.pick(wd);
    if (a.tier === 0 && a.works.servants < 3) { a.works.servants--; const tmpState = a.state; a.state = 'active'; makeServant(a, rng); a.state = tmpState; const sv = S.imms[S.imms.length - 1]; if (sv.lord === a.id) { sv.state = 'withdrawn'; sv.sanctum = a.sanctum; sv.withdrew = S.year; } a.works.servants++; }
  }
}

export function startDescent(rng) {
  G.S.descentStart = G.S.year; G.S.era = 'descent';
  { const rs = G.P.regions.filter(r => r.land && r.elev > 0.3); const r = rng.pick(rs.length ? rs : G.P.regions.filter(r => r.land)); makeItem({ t: 'o' }, rng, { t: 'lost', region: r.id }, '처음이자 마지막으로 손수'); }
  log('god', 3, `${J(R.o(), '이')} 하늘 너머의 존재들에게 이 세상을 열어 주었다. 다만 자신이 새긴 규칙을 지키라고 일렀다. 불멸자들의 시대가 열렸다.`);
}

export { fullName, makeBeast, makeServant };

// ── 신비로운 장소: 불멸자와 세상을 지은 이가 세상 곳곳에 남긴 경이 ──
const MYSTERIES = {
  any: ['노래하는 샘', '거꾸로 흐르는 폭포', '떠다니는 돌', '별이 떨어진 구덩이', '말하는 바위', '그림자 없는 들판', '거인의 계단', '끝없는 우물', '메아리가 돌아오지 않는 골짜기', '일곱 빛깔 호수'],
  fire: ['영원히 타는 불꽃', '녹지 않는 쇠의 산'], frost: ['녹지 않는 얼음 궁전', '얼지 않는 연못'], sea: ['파도가 멈춘 만', '노래하는 산호 성'], sky: ['구름 위의 섬', '바람이 잠드는 봉우리'],
  wild: ['천 년 된 첫 나무', '걷는 숲'], beast: ['짐승들이 모여 잠드는 들판'], death: ['죽은 이가 말하는 무덤', '잿빛 안개의 숲'], dream: ['꿈이 보이는 연못', '잠의 동굴'],
  time: ['시간이 느리게 흐르는 정원', '멈춘 모래시계'], star: ['별빛이 고이는 웅덩이', '밤에만 보이는 탑'], light: ['해가 지지 않는 언덕', '빛의 기둥'], dark: ['빛을 삼키는 구멍', '검은 거울 호수'],
  war: ['칼이 꽂힌 언덕', '피의 강'], wisdom: ['글자가 저절로 새겨지는 벽', '물음에 답하는 샘'], life: ['아이를 점지하는 샘', '시들지 않는 꽃밭'], fate: ['실이 엉킨 동굴', '운명의 갈림길'], song: ['노래가 그치지 않는 골짜기', '바람의 하프'], earth: ['산의 심장 동굴', '수정 숲'],
};
function mysteryName(domain, rng) { const own = MYSTERIES[domain] || []; return rng.chance(0.6) && own.length ? rng.pick(own) : rng.pick(MYSTERIES.any); }
function newSpellName(eff, rng) { const w = rng.pick(SPELL_WORDS[eff]); return rng.chance(0.5) ? `${rng.pick(ADJS)} ${w}` : `${rng.pick(['별', '피', '바람', '그림자', '달', '뿌리', '불', '물', '뼈', '꿈', '심장', '새벽'])}의 ${w}`; }

export function makeMystery(maker, rng) {
  const S = G.S, P = G.P;
  const im = maker.t === 'i' ? S.imms[maker.id] : null;
  const domain = im ? im.domain : rng.pick(Object.keys(MYSTERIES).filter(k => k !== 'any'));
  let rid;
  if (im && im.home != null) {
    const ring = new Set([im.home]); let frontier = [im.home];
    for (let d = 0; d < 5; d++) { const nx = []; for (const r of frontier) for (const n of P.regions[r].nbLand) if (!ring.has(n)) { ring.add(n); nx.push(n); } frontier = nx; }
    rid = rng.pick([...ring].filter(r => P.regions[r].land && !S.sites.some(s => s.region === r)));
  }
  if (rid == null) rid = rng.pick(P.regions.filter(r => r.land && !S.sites.some(s => s.region === r))).id;
  const kind = mysteryName(domain, rng);
  const fakeIm = im || { id: null, domain, name: S.creator.name };
  const site = makeSiteRaw(fakeIm, rid, rng, kind); site.mystery = true; site.maker = maker;
  const who = maker.t === 'o' ? R.o() : R.i(im);
  const roll = rng.next();
  let what;
  if (roll < 0.45) {
    const eff = rng.pick(DOMAIN[domain].spells.map(x => x[1]).concat(['heal', 'ward', 'sight', 'travel']));
    const sp = makeSpell(maker.t === 'o' ? { t: 'o' } : { t: 'i', id: im.id }, eff, rng, newSpellName(eff, rng), site.id);
    site.spells.push(sp.id);
    what = `그곳에는 마법 ${R.m(sp)}(${EFFECTS[eff]})${josa(sp.name, '이')} 깃들었다`;
  } else if (roll < 0.7) {
    castBless('bounty', maker.t === 'o' ? { t: 'o' } : { t: 'i', id: im.id }, { t: 'region', id: rid }, rng);
    what = '그 둘레의 땅은 축복을 받았다';
  } else {
    const it = makeItem(maker.t === 'o' ? { t: 'o' } : { t: 'i', id: im.id }, rng, { t: 'site', id: site.id });
    if (im) im.items = (im.items || 0) + 1;
    what = `그 깊은 곳에 ${J(R.q(it), '이')} 잠들었다`;
  }
  if (im) { im.mysteries = (im.mysteries || 0) + 1; im.works.spells += 0; }
  const info = MYST_INFO[kind];
  log('magic', 2, `${J(who, '이')} ${placeOf(rid)}에 ${kind}${josa(kind, '을')} 세웠다. ${info ? info.desc + ' ' : ''}사람들은 훗날 그곳을 「${site.name}」${josa(site.name, '이라')} 불렀다. ${what}.${info ? ` ${info.text}.` : ''}`, locR(rid));
  return site;
}

export function forceRace(im) { if (im.state !== 'active') { im.state = 'active'; im.descended = im.descended ?? G.S.year; } return createRace(im, G.rng); }
