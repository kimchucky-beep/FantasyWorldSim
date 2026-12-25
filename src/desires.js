// 욕망: 사람들(과 괴수·드래곤·권속)은 저마다의 사정에서 비롯된 바람을 품고 움직인다.
// 바람은 (1) 개인적인 까닭에서 생기고(연대기에 까닭이 이어진다), (2) 행동을 한쪽으로 기울이고, (3) 이루어지거나 꺾이며 결과를 남긴다.
// 영웅의 「맹세(goals.js)」가 한 번의 큰 약속이라면, 욕망은 그 사람의 *성향*이다. 맹세와 겹쳐 있을 수 있다.
//   greed   재물·보물을 탐한다            legacy  업적으로 역사에 이름을 남기고 싶다
//   supreme 최고·최강이 되고 싶다          mastery 마법·기술에 집착해 으뜸이 되고 싶다
//   ascend  불멸자가 되고 싶다            conquest (군주) 영토를 넓히려 한다
//   mortal  (괴수·드래곤·권속) 필멸자가 되고 싶다
import { G } from './state.js';
import { log, R, J, lastAbout, plain } from './chron.js';
import { heroDies, makeHero, heroAge, spellCap } from './heroes.js';
import { heldBy } from './treasure.js';
import { addTrait } from './data.js';
import { dragonAge } from './dragons.js';
import { josa } from './lang.js';
import { declareWar, shiftMoral, setRel, atWar } from './civ.js';

export const DESIRE = {
  greed: '재물을 탐함', legacy: '역사에 이름을 남기려 함', supreme: '최고·최강을 노림', mastery: '마법·기술에 집착함',
  ascend: '불멸자가 되려 함', conquest: '영토를 넓히려 함', mortal: '필멸자가 되려 함',
};
const isOpen = d => d && d.state === 'open';

// 행동의 쏠림: heroes.js chooseQuest의 가중치에 곱한다
const QUEST_MULT = {
  greed: { treasure: 8, dragonsteal: 6, explore: 1.5 },
  legacy: { hunt: 4, dragonslay: 4, explore: 2, found: 2 },
  supreme: { hunt: 5, dragonslay: 3 },
  mastery: { learn: 6, invent: 6, hermit: 4, pilgrim: 2 },
  ascend: { pilgrim: 15, dragon: 2, hermit: 3 },
};
export const desireMult = (h, quest) => (isOpen(h.desire) && QUEST_MULT[h.desire.kind]?.[quest]) || 1;
// 군주의 전쟁 성향에 더한다 (civ.js aggression)
export const conquestDrive = n => { const r = G.S.heroes[n.ruler]; return r && r.alive && isOpen(r.desire) && r.desire.kind === 'conquest' ? 0.03 : 0; };

// ── 까닭: 그 사람의 사정에서 찾는다. 연대기에서 실제로 있었던 일을 짚어 잇는다 ──
function circumstance(h) {
  const S = G.S, n = S.nations[h.nation], c = [];
  const me = 'h:' + h.id;
  if (h.exiled || (n && n.fallen != null)) c.push({ w: 3, say: '나라를 잃고 빈손으로 떠돌게 된 뒤', for: ['greed', 'legacy', 'conquest', 'supreme'], k: lastAbout([me, 'n:' + h.nation], 80) ?? lastAbout(['n:' + h.nation], 80, e => /멸망|사라졌|무너/.test(plain(e.text))) });
  if (n && (n.hunger || 0) > 0.08) c.push({ w: 2.5, say: '굶주림 속에서 자라며 가난이 얼마나 사람을 작게 만드는지 알게 된 뒤', for: ['greed', 'conquest'], k: lastAbout(['n:' + h.nation], 40, e => /기근|굶주|흉년/.test(plain(e.text))) });
  const lost = S.heroes.find(x => !x.alive && x.family === h.family && x.id !== h.id && x.died != null && S.year - x.died < 40 && x.fame >= 1);
  if (lost) c.push({ w: 3, say: `${plain(R.h(lost))}의 죽음을 지켜본 뒤`, for: ['ascend', 'legacy', 'mastery', 'supreme'], k: lastAbout(['h:' + lost.id], 40, e => e.imp >= 1) });
  const rival = S.heroes.find(x => x.alive && x.id !== h.id && x.nation === h.nation && x.role === h.role && x.fame > h.fame * 1.8 + 3);
  if (rival) c.push({ w: 2.5, say: `${plain(R.h(rival))}의 그늘에 가려진 채 살아온 끝에`, for: ['supreme', 'legacy', 'mastery'], k: lastAbout(['h:' + rival.id], 40, e => e.imp >= 2) });
  const sick = S.heroes.find(x => x.alive === false && x.nation === h.nation && x.family === h.family && /병|늙어/.test(x.cause || '') && S.year - x.died < 30);
  if (sick) c.push({ w: 2, say: '가까운 이가 병과 늙음 앞에서 스러져 가는 것을 본 뒤', for: ['ascend'], k: lastAbout(['h:' + sick.id], 40) });
  if (n) {
    // 고향이 짐승이나 무리의 습격을 당한 일
    let raid = null; for (const tid of n.towns.slice(0, 14)) { const k = lastAbout(['t:' + tid], 40, e => e.cat === 'war' && /덮쳤다|짓밟|불태/.test(plain(e.text))); if (k != null && (raid == null || k > raid)) raid = k; }
    if (raid != null) c.push({ w: 3, say: '고향이 약탈당하는 것을 지켜본 뒤', for: ['supreme', 'legacy', 'greed', 'mastery'], k: raid });
  }
  if (n && n.wars.length && n.stability < 0.7) c.push({ w: 1.5, say: '전쟁에 시달리는 나라에서 살며', for: ['conquest', 'supreme', 'legacy'], k: lastAbout(['n:' + h.nation], 30, e => e.cat === 'war') });
  c.push({ w: 1, say: '타고난 성미대로', for: ['greed', 'legacy', 'supreme', 'mastery', 'ascend', 'conquest'], k: null });
  return c;
}

// 어떤 바람이 어울리는가
function weights(h) {
  const S = G.S, st = h.stats, ruler = h.role === 'ruler';
  return {
    greed: (h.moral.honesty < 0 ? 1.8 : 0.7) * (['adventurer', 'hunter'].includes(h.role) ? 1.6 : 1) * (st.amb >= 6 ? 1.3 : 0.8) * (h.traits.includes('탐욕스러운') ? 4 : 1),
    legacy: (st.amb >= 7 ? 2 : 0.8) * (h.fame >= 4 ? 1.5 : 1),
    supreme: (['general', 'hunter', 'adventurer'].includes(h.role) ? 2.2 : 0.6) * (st.str >= 8 ? 1.5 : 1),
    mastery: (['mage', 'sage', 'seer'].includes(h.role) ? 2.6 : 0.4) * (st.mag + st.wis >= 14 ? 1.6 : 1),
    ascend: (st.wis >= 7 ? 1.3 : 0.5) * (S.imms.some(i => i.state === 'active' || i.state === 'withdrawn') ? 1 : 0) * (h.lifespan === Infinity ? 0 : 1) * 0.7,
    conquest: ruler ? (st.amb >= 7 ? 3 : 1) : 0,
  };
}

function assign(h, rng) {
  const W = weights(h), keys = Object.keys(W).filter(k => W[k] > 0);
  if (!keys.length) return;
  const kind = rng.wpick(keys, k => W[k]);
  const why = rng.wpick(circumstance(h).filter(c => c.for.includes(kind)), c => c.w);
  const LINE = {
    greed: `${why.say}, ${J(R.h(h), '은')} 재물과 보물에 마음을 빼앗기게 되었다.`,
    legacy: `${why.say}, ${J(R.h(h), '은')} 언젠가 제 이름이 연대기에 남게 하겠다고 다짐했다.`,
    supreme: `${why.say}, ${J(R.h(h), '은')} 누구에게도 지지 않는 최고가 되겠다는 뜻을 품었다.`,
    mastery: `${why.say}, ${J(R.h(h), '은')} 마법과 기술의 끝을 보겠다는 집념에 사로잡혔다.`,
    ascend: `${why.say}, ${J(R.h(h), '은')} 죽음을 넘어 불멸자의 반열에 오르고 싶어졌다.`,
    conquest: `${why.say}, ${J(R.h(h), '은')} 제 나라의 땅을 넓히고야 말겠다고 마음먹었다.`,
  }[kind];
  h.desire = { kind, since: G.S.year, state: 'open', why: why.say, fame0: h.fame, items0: heldBy('h', h.id).length, towns0: G.S.nations[h.nation]?.towns.length || 0 };
  if (h.fame >= 3 || h.role === 'ruler') {
    const e = log('hero', 1, LINE, { x: h.x, y: h.y }, why.k ?? null);
    if (e) h.desire.entry = G.S.chron.length - 1;
  }
  if (kind === 'greed' && !h.traits.includes('탐욕스러운') && rng.chance(0.4)) h.traits = addTrait(h.traits, '탐욕스러운');
}

const done = (h, text, cat = 1) => { h.desire.state = 'done'; h.desire.end = G.S.year; log('hero', Math.max(1, cat), text, { x: h.x, y: h.y }, h.desire.entry ?? null); };
const broke = (h, text, cat = 1) => { h.desire.state = 'broken'; h.desire.end = G.S.year; log('hero', Math.max(1, cat), text, { x: h.x, y: h.y }, h.desire.entry ?? null); };

// 해마다: 바람을 갖고, 이루었는지 살피고, 결과를 남긴다
export function desiresYear(rng) {
  const S = G.S;
  for (const h of S.heroes) {
    if (!h.alive || h.darkLord != null) continue;
    const age = heroAge(h);
    if (!h.desire) { if (age >= h.adult && (h.fame >= 2 || h.role === 'ruler') && rng.chance(0.03)) assign(h, rng); continue; }
    const d = h.desire; if (!isOpen(d)) continue;
    const n = S.nations[h.nation];
    switch (d.kind) {
      case 'greed': {
        const have = heldBy('h', h.id).length;
        if (have - d.items0 >= 2) {
          h.moral.honesty = Math.max(-1, h.moral.honesty - 0.3); h.traits = addTrait(h.traits, '탐욕스러운');
          done(h, `${J(R.h(h), '의')} 곳간에는 보물이 산을 이루었다. 그러나 가진 만큼 잃을까 두려워진 ${R.h(h)}의 눈은 더 날카롭고 어두워졌다.`.replace('의의', '의'), 1);
          // 결과: 쌓인 재물은 사람을 부른다
          h.doom = S.year + rng.int(5, 18);
        } else if (age > h.lifespan * 0.85 && h.lifespan !== Infinity) broke(h, `${J(R.h(h), '은')} 평생 재물을 좇았으나, 늙은 손에는 아무것도 남지 않았다.`, 1);
        break;
      }
      case 'legacy': {
        if (h.fame >= d.fame0 + 6 || (h.honor != null && h.honor <= 2)) { h.fame += 2; if (!h.epithet) h.epithet = '이름을 남긴 자'; done(h, `${J(R.h(h), '의')} 이름은 마침내 사람들의 입에서 입으로 전해지게 되었다. 역사가 그를 기억하기 시작했다.`.replace('의의', '의'), 2); }
        else if (age > h.lifespan * 0.85 && h.lifespan !== Infinity) broke(h, `${J(R.h(h), '은')} 끝내 이름을 남기지 못한 채 늙어 갔다. 그가 바란 것은 단 하나였다.`, 1);
        if (d.fame0 == null) d.fame0 = h.fame;
        break;
      }
      case 'supreme': {
        if (d.fame0 == null) d.fame0 = h.fame;
        const top = !S.heroes.some(x => x.alive && x !== h && x.role === h.role && x.fame > h.fame);
        const rivals = S.heroes.filter(x => x.alive && x !== h && x.role === h.role && isOpen(x.desire) && x.desire.kind === 'supreme' && x.unit == null && h.unit == null && x.nation !== undefined && Math.hypot(x.x - h.x, x.y - h.y) < 120);
        // 겨룸: 최강을 노리는 같은 길의 둘이 만나면, 하나는 쓰러진다
        if (rivals.length && rng.chance(0.06)) {
          const o = rivals[0], p = (h.stats.str + h.stats.wis + h.fame * 0.3) / ((h.stats.str + h.stats.wis + h.fame * 0.3) + (o.stats.str + o.stats.wis + o.fame * 0.3));
          const [w, l] = rng.chance(p) ? [h, o] : [o, h];
          const e = log('hero', 2, `${J(R.h(w), '과')} ${J(R.h(l), '이')} 누가 으뜸인지 가리려 맞붙었다. 해가 지기 전에 승부가 났다.`, { x: w.x, y: w.y }, w.desire.entry ?? null);
          heroDies(l, `${J(R.h(w), '과')}의 겨룸에서 쓰러졌다`.replace('과과', '과'));
          w.fame += 2;
          if (isOpen(w.desire)) done(w, `${J(R.h(w), '은')} 맞수를 꺾고 ${ROLE[w.role] || '이 길'}의 으뜸이라 불리게 되었다.`, 2);
          break;
        }
        if (top && h.fame >= 12 && h.fame >= d.fame0 + 4) { h.epithet = h.epithet || `${ROLE[h.role] || '무인'} 중의 으뜸`; done(h, `${J(R.h(h), '은')} 같은 길을 걷는 모두를 앞섰다. 사람들은 ${R.h(h)}${josa(plain(R.h(h)), '을')} 가장 강한 이라 불렀다.`, 2); }
        else if (age > h.lifespan * 0.85 && h.lifespan !== Infinity) broke(h, `${J(R.h(h), '은')} 끝내 으뜸의 자리에 오르지 못했다. 늘 한 걸음이 모자랐다.`, 1);
        break;
      }
      case 'mastery': {
        if (h.spells.length >= Math.min(spellCap(h) - 1, 6) || (h.invented || 0) >= 2) {
          // 결과: 집착은 사람을 깎는다
          const mad = rng.chance(0.35);
          if (mad) { h.traits = addTrait(h.traits, '광기 어린'); h.moral.mercy = Math.max(-1, h.moral.mercy - 0.3); }
          h.epithet = h.epithet || (h.role === 'mage' ? '대마법사' : '끝을 본 자'); h.stats.mag = Math.min(10, h.stats.mag + 1); h.fame += 2;
          done(h, `${J(R.h(h), '은')} 마침내 제 길의 끝에 닿았다.${mad ? ' 그러나 너무 오래 들여다본 심연은 그의 눈빛에 이상한 흔들림을 남겼다.' : ' 사람들은 그를 우러러보았다.'}`, 2);
        } else if (age > h.lifespan * 0.85 && h.lifespan !== Infinity) broke(h, `${J(R.h(h), '은')} 끝을 보지 못한 채 책 더미 속에서 늙어 갔다.`, 1);
        break;
      }
      case 'ascend': {
        if (age > h.lifespan * 0.9 && h.lifespan !== Infinity) broke(h, `${J(R.h(h), '은')} 불멸자의 문턱을 끝내 넘지 못하고 늙어 갔다.`, 1);
        break;
      }
      case 'conquest': {
        if (h.role !== 'ruler' || S.nations[h.nation]?.ruler !== h.id) { broke(h, `${J(R.h(h), '은')} 왕좌를 잃어, 땅을 넓힐 힘도 함께 잃었다.`, 1); break; }
        if (d.towns0 == null) d.towns0 = n.towns.length;
        if (n.towns.length >= d.towns0 + 4) {
          n.stability = Math.max(0.1, n.stability - 0.15);   // 결과: 너무 넓힌 땅은 다스리기 힘들다
          done(h, `${J(R.h(h), '은')} 소원대로 ${R.n(n)}의 땅을 곱절로 넓혔다. 그러나 넓어진 만큼 나라는 느슨해졌다.`, 2);
        }
        break;
      }
    }
  }
  // 재물이 부른 화: 곳간이 가득한 사람은 그 곳간을 노린 이들의 칼에 쓰러지기도 한다
  for (const h of S.heroes) if (h.alive && h.doom && S.year >= h.doom) { h.doom = null; const k = h.desire?.entry ?? null; if (rng.chance(0.55)) heroDies(h, '쌓아 둔 재물을 노린 이들의 칼에 쓰러졌다'); }
  conquestSchemes(rng);
  longings(rng);
}
const ROLE = { general: '장수', hunter: '사냥꾼', adventurer: '모험가', mage: '마법사', sage: '현자', priest: '사제', seer: '예언자', ruler: '군주' };

// 영토를 노리는 군주의 수단: 가장 믿어 온 동맹이 약해지면 맹약을 깨고 그 땅을 노린다
function conquestSchemes(rng) {
  const S = G.S;
  for (const n of S.nations) {
    if (n.fallen != null || n.ctrl) continue;
    const r = S.heroes[n.ruler];
    if (!r || !r.alive || r.ctrl || !isOpen(r.desire) || r.desire.kind !== 'conquest' || !rng.chance(0.012)) continue;
    const ally = n.allies.map(i => S.nations[i]).filter(a => a && a.fallen == null && !atWar(n, a) && a.pop < n.pop * 0.7 && a.towns.length >= 2).sort((a, b) => a.pop - b.pop)[0];
    if (!ally) continue;
    const pact = lastAbout(['n:' + n.id, 'n:' + ally.id], 200, e => /맹약/.test(plain(e.text)));
    n.allies = n.allies.filter(i => i !== ally.id); ally.allies = ally.allies.filter(i => i !== n.id);
    shiftMoral(n.moral, 'honor', -0.15); shiftMoral(n.moral, 'honesty', -0.1); setRel(ally, n, -70); setRel(n, ally, -20);
    log('civ', 3, `${J(R.n(n), '은')} 오랜 동맹 ${R.n(ally)}과 맺은 맹약을 저버렸다. ${J(R.h(r), '의')} 눈에는 동맹의 땅이 이미 제 영토로 보였다.`.replace('의의', '의'), null, pact ?? r.desire.entry ?? null);
    declareWar(n, ally, rng, '맹약을 깨고');
  }
}

// 불멸자를 만난 「불멸자가 되려는 이」: 만난 불멸자의 성정이 결과를 정한다 (heroes.js meetImmortal이 부른다)
export function desireMeet(h, im, rng) {
  const d = h.desire; if (!isOpen(d) || d.kind !== 'ascend') return false;
  const S = G.S, T = im.temper;
  const grant = { kind: 0.55, calm: 0.4, stern: 0.25, fickle: 0.3, cruel: 0.05 }[T] ?? 0.2;
  if (rng.chance(grant)) {
    h.lifespan = Infinity; h.demigod = im.id; h.stats.wis = Math.min(10, h.stats.wis + 1); h.fame += 3; h.epithet = `${im.name}의 사도`;
    done(h, `${J(R.i(im), '은')} ${J(R.h(h), '의')} 간청을 들어주었다. ${R.h(h)}${josa(plain(R.h(h)), '은')} 더는 늙지 않는 몸으로 ${R.i(im)}의 뜻을 대신 걷는 이가 되었다.`.replace('의의', '의'), 3);
    return true;
  }
  if (T === 'stern' && rng.chance(0.4)) { heroDies(h, `${R.i(im)}의 시험을 넘지 못해 돌이 되었다`); return true; }
  broke(h, `${J(R.i(im), '은')} ${J(R.h(h), '의')} 청을 들어주지 않았다. 빈손으로 돌아선 ${R.h(h)}의 눈에는 쓰디쓴 것이 남았다.`.replace('의의', '의'), 2);
  h.moral.mercy = Math.max(-1, h.moral.mercy - 0.15);
  return true;
}

// ── 필멸자가 되고 싶은 이들: 드래곤·권속·괴수 ──
function longings(rng) {
  const S = G.S;
  const ns = S.nations.filter(n => n.fallen == null && n.towns.length);
  // 드래곤: 짝이던 필멸자를 잃거나 너무 오래 산 끝에
  for (const d of S.dragons || []) {
    if (!d.alive) continue;
    if (!d.longing) {
      const loved = S.heroes.find(h => h.dragonBond && h.dragonBond.d === d.id && !h.alive && h.died != null && S.year - h.died < 40);
      if (rng.chance(loved ? 0.02 : 0.0004)) {
        d.longing = { since: S.year, why: loved ? `${plain(R.h(loved))}를 먼저 보낸 뒤` : '끝없는 세월에 지쳐' };
        log('god', 2, `${loved ? `${J(R.h(loved), '을')} 먼저 보낸 ` : '끝없는 세월에 지친 '}${J(R.d(d), '은')} 필멸자의 짧은 삶이 부러워졌다.`, { x: d.x ?? 0, y: d.y ?? 0 }, loved ? lastAbout(['h:' + loved.id], 40) : null);
        d.longing.entry = S.chron.length - 1;
      }
    } else if (d.longing.state == null && (d.disguises > 0 || S.year - d.longing.since > 60) && rng.chance(0.015)) {
      d.longing.state = 'done'; d.lifespan = dragonAge(d) + rng.int(30, 70); d.power0 *= 0.6;
      log('god', 3, `${J(R.d(d), '은')} 불꽃과 날개의 힘 가운데 많은 것을 내려놓았다. ${d.longing.why} 품은 소원대로, 이제 ${R.d(d)}의 남은 날은 헤아릴 수 있게 되었다.`, null, d.longing.entry ?? null);
    }
  }
  // 권속: 주인을 잃었거나 사람의 곁에 오래 머물다가
  for (const im of S.imms) {
    if (im.tier !== 1 || im.state !== 'active') continue;
    if (!im.longing) {
      const lordGone = im.lord == null || (S.imms[im.lord] && ['sealed', 'slain', 'fallen'].includes(S.imms[im.lord].state));
      if (rng.chance(lordGone ? 0.004 : 0.0003)) { im.longing = { since: S.year, why: lordGone ? '주인이 사라진 뒤 갈 곳을 잃고' : '사람들 곁에 오래 머물며' }; }
    } else if (rng.chance(0.01) && ns.length) {
      const n = rng.pick(ns);
      const h = makeHero(n, { role: rng.pick(['sage', 'adventurer', 'priest']), age: 20, epithet: `${im.name}이던 자` });
      im.state = 'slain'; im.slain = S.year;
      log('god', 3, `${im.longing.why} ${J(R.i(im), '은')} 불멸을 내려놓고 필멸자의 몸을 얻었다. 이름 없는 ${R.h(h)}으로, 그는 ${R.n(n)}의 사람들 사이로 걸어 들어갔다.`.replace(/으로,/, '로,'), null, lastAbout(['i:' + im.id], 60) ?? null);
    }
  }
  // 괴수: 오래 산 영리한 괴수가 사람의 삶을 꿈꾼다
  for (const b of S.beasts) {
    if (!b.alive || b.dormant || b.power < 12) continue;
    if (!b.longing && rng.chance(0.0002)) b.longing = { since: S.year };
    else if (b.longing && rng.chance(0.002) && ns.length) {
      const n = rng.pick(ns);
      const h = makeHero(n, { role: rng.pick(['hunter', 'adventurer']), age: 18, epithet: `${b.name}이던 자` });
      b.alive = false; b.died = S.year; b.cause = '사람의 몸을 얻어 떠났다';
      log('nature', 3, `${J(R.b(b), '은')} 사람의 삶을 오래 꿈꾼 끝에 짐승의 몸을 벗었다. 어느 날 ${R.n(n)}의 변두리에 낯선 ${R.h(h)}${josa(plain(R.h(h)), '이')} 나타났다.`, null, lastAbout(['b:' + b.id], 80) ?? null);
    }
  }
}
