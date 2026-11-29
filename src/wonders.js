// 경이로운 생명: 불멸자와 세상을 지은 이가 빚은 놀라운 존재들
// 늙지 않는 짐승, 걷는 나무, 깊은 바다와 동굴 속의 생명, 그리고 그런 곳에 사는 지성 종족
import { G } from './state.js';
import { log, R, J, placeOf, locR } from './chron.js';
import { makeLanguage, nameFrom, josa } from './lang.js';
import { DOMAIN } from './data.js';
import { makeSpecies, seedPop, suit } from './life.js';
import { castBless } from './mystic.js';

export const WONDERS = [
  { body: '늙지 않는 흰 사슴', diet: 'grazer', size: 0.5, ageless: true, d: ['light', 'star', 'wild', 'life'], say: '그 사슴은 늙지도 죽지도 않았다. 그것을 쫓는 사냥꾼은 늘 길을 잃었다' },
  { body: '천 년 거북', habitat: 'sea', diet: 'grazer', size: 0.95, ageless: true, d: ['time', 'sea'], say: '등에 섬이 자랄 만큼 오래 산다' },
  { body: '걷는 나무', diet: 'producer', size: 0.9, ageless: true, d: ['wild', 'life', 'earth'], say: '밤이면 뿌리를 뽑아 천천히 걸어 다녔다' },
  { body: '노래하는 나무', diet: 'producer', ageless: true, d: ['song', 'wild', 'dream'], say: '바람이 불면 가지마다 다른 음이 울렸다' },
  { body: '심해의 빛 고래', habitat: 'deep', diet: 'grazer', size: 1, ageless: true, d: ['sea', 'dream', 'star'], say: '빛이 닿지 않는 바다 밑에서 스스로 빛났다' },
  { body: '심연의 빛 해파리', habitat: 'deep', diet: 'hunter', size: 0.2, d: ['sea', 'dark', 'death'], say: '깊은 물속에서 별처럼 깜박였다' },
  { body: '빛을 먹는 동굴 이끼', habitat: 'cave', diet: 'producer', d: ['earth', 'dark', 'fire', 'death'], say: '해 없이도 푸르게 빛났다' },
  { body: '수정 동굴 벌레', habitat: 'cave', diet: 'grazer', size: 0.1, d: ['earth', 'fire'], say: '돌을 먹고 수정을 남겼다' },
  { body: '눈먼 동굴 용', habitat: 'cave', diet: 'hunter', size: 0.9, ageless: true, d: ['earth', 'dark', 'fire', 'death'], say: '눈이 없지만 숨소리 하나도 놓치지 않았다' },
  { body: '불사조', diet: 'omni', fly: true, size: 0.4, ageless: true, d: ['fire', 'light', 'life'], say: '죽을 때가 되면 불타올라 재에서 다시 태어났다' },
];
export const WONDER_RACES = [
  { key: 'tree', form: '걸어 다니는 나무의 몸을 지닌 이들 — 숲이 깨어나 말을 하게 된 지성', arch: 'sylvan', size: 0.6, ageless: 0.9, where: 'surface', d: ['wild', 'life', 'song'] },
  { key: 'deep', form: '깊은 바다 밑에서 사는, 비늘과 아가미를 지닌 지성', arch: 'tide', size: 0.4, ageless: 0.5, where: 'deep', d: ['sea', 'dream', 'star'] },
  { key: 'cave', form: '땅속 동굴에서 태어나 빛을 모르는 창백한 지성', arch: 'delver', size: 0.3, ageless: 0.4, where: 'under', d: ['earth', 'dark', 'death', 'fire'] },
];

const fitTpl = (dom, list, rng) => { const a = list.filter(w => !dom || w.d.includes(dom)); return rng.pick(a.length ? a : list); };

function homeFor(habitat, near, rng) {
  const P = G.P;
  const ok = r => habitat === 'deep' ? !r.land && r.elev < -0.3 : habitat === 'cave' ? r.land && r.elev > 0.3 : habitat === 'sea' ? !r.land : r.land;
  if (near != null) {
    const ring = [near, ...P.regions[near].nb, ...P.regions[near].nb.flatMap(n => P.regions[n].nb)];
    const c = ring.filter(i => ok(P.regions[i]));
    if (c.length) return rng.pick(c);
  }
  const all = P.regions.filter(ok); return all.length ? rng.pick(all).id : near;
}

// 경이로운 짐승이나 나무
export function makeWonder(maker, rng) {
  const S = G.S;
  const im = maker.t === 'i' ? S.imms[maker.id] : null;
  const tpl = fitTpl(im && im.domain, WONDERS, rng);
  if (S.species.some(s => s.extinct == null && s.body === tpl.body)) return null;
  const habitat = tpl.habitat || 'land';
  const home = homeFor(habitat, im ? im.home : null, rng);
  const r = G.P.regions[home];
  const sp = makeSpecies({ habitat, diet: tpl.diet, fly: !!tpl.fly, size: tpl.size ?? 0.3, body: tpl.body, tmin: r.temp - 18, tmax: r.temp + 18, pmin: 0, pmax: 1.4, intel: 0.3, magic: 0.9, ageless: !!tpl.ageless, origin: { type: 'created', by: im ? im.id : null, creator: maker.t === 'o' }, home, notable: true, wonder: true }, rng);
  sp.wonderSay = tpl.say;
  const nm = nameFrom(S.langs[0], rng, [rng.pick(['빛', '별', '꿈', '노래', '기억', '새벽']), rng.pick(['아이', '숨', '씨앗'])]);
  sp.names.push({ lang: 0, name: nm.name, meaning: nm.meaning, by: maker.t === 'o' ? 'o:0' : 'i:' + maker.id, year: S.year });
  // 동굴의 초식에게는 먹을 이끼가 필요하다
  if (habitat === 'cave' && tpl.diet !== 'producer' && !S.species.some(s => s.extinct == null && s.habitat === 'cave' && s.diet === 'producer')) {
    const moss = WONDERS.find(w => w.habitat === 'cave' && w.diet === 'producer');
    const m = makeSpecies({ habitat: 'cave', diet: 'producer', body: moss.body, size: 0.05, tmin: -40, tmax: 60, magic: 0.5, origin: sp.origin, home, notable: true, wonder: true }, rng);
    seedPop(m, home, 200); for (const n of r.nb) if (suit(m, G.P.regions[n]) > 0) seedPop(m, n, 100);
  }
  seedPop(sp, home, 30);
  for (const n of r.nb) if (suit(sp, G.P.regions[n]) > 0.2) seedPop(sp, n, 10);
  const who = maker.t === 'o' ? R.o() : R.i(im);
  log('life', 3, `${maker.t === 'o' ? `오랜 침묵 끝에, ${J(who, '이')} 다시 손을 움직였다. 그는` : J(who, '이')} ${placeOf(home)}에 ${tpl.body}${josa(tpl.body, '을')} 빚었다. 「${nm.name}」(${nm.meaning}). ${tpl.say}.${sp.ageless && !/늙지|오래 산다|다시 태어/.test(tpl.say) ? ' 그것은 늙지 않았다.' : ''} → ${R.s(sp)}`, locR(home));
  return sp;
}

// 경이로운 지성 종족: 숲이 깨어난 이들, 심해의 이들, 동굴의 이들
export function makeWonderRace(maker, rng) {
  const S = G.S, P = G.P;
  const im = maker.t === 'i' ? S.imms[maker.id] : null;
  const tpl = fitTpl(im && im.domain, WONDER_RACES, rng);
  if (S.species.some(s => s.wonderRace === tpl.key)) return null;
  const surface = tpl.where === 'surface';
  const home = surface ? homeFor('land', im ? im.home : null, rng) : homeFor(tpl.where === 'deep' ? 'deep' : 'cave', im ? im.home : null, rng);
  const r = P.regions[home];
  const mid = Math.max(4, Math.min(22, r.temp));
  const sp = makeSpecies({ habitat: tpl.where === 'deep' ? 'amph' : 'land', diet: 'omni', size: tpl.size, tmin: mid - 20, tmax: mid + 20, pmin: 0.05, pmax: 1.4, intel: 0.95, magic: 0.8, ageless: rng.chance(tpl.ageless), origin: { type: 'created', by: im ? im.id : null, creator: maker.t === 'o' }, home, notable: true, form: tpl.form, body: '지성체', wonder: true }, rng);
  sp.wonderRace = tpl.key; sp.arch = tpl.arch;
  const who = maker.t === 'o' ? R.o() : R.i(im);
  if (surface) {
    log('god', 3, `${J(who, '이')} ${placeOf(home)}의 숲에 숨을 불어넣었다. 나무들이 눈을 뜨고, 뿌리를 뽑아 걷고, 말하기 시작했다. ${tpl.form}.`, locR(home));
    G.hooks.awaken(sp, { type: 'created', by: im ? im.id : null });
    return sp;
  }
  // 깊은 곳의 종족: 처음부터 땅 위의 이들은 알지 못한다
  const L = makeLanguage(rng, { style: tpl.where === 'deep' ? 'tide' : 'stone' }); L.id = S.langs.length; S.langs.push(L);
  sp.lang = L.id; sp.sentient = true; sp.sapient = S.year;
  const en = nameFrom(L, rng, ['사람']); sp.endonym = en.name; L.name = en.name + '말';
  sp.names.unshift({ lang: L.id, name: en.name + '족', meaning: '사람', by: 's:' + sp.id, year: S.year, self: true });
  const realm = nameFrom(L, rng, [rng.pick(['깊은', '고요한', '빛나는', '숨은']), rng.pick(['집', '성', '고향', '골짜기'])]);
  S.pops.forEach(p => { delete p[sp.id]; });
  sp.gone = { way: tpl.where === 'deep' ? 'deep' : 'under', year: S.year, name: realm.name, meaning: realm.meaning, dest: home, pop: 3000, found: false, born: true };
  log('god', 3, `${J(who, '이')} ${tpl.where === 'deep' ? `${placeOf(home)}의 빛이 닿지 않는 바다 밑에` : `${placeOf(home)}의 산 밑 깊은 동굴에`} ${tpl.form}${josa(tpl.form, '을')} 빚었다. 그들은 자신들의 나라를 「${realm.name}」(${realm.meaning})${josa(realm.name, '이라')} 불렀다. 땅 위의 누구도 그들이 있는 줄 몰랐다.`, locR(home));
  return sp;
}
