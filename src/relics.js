// 유품·몸의 일부·물려받은 물건: 만들어진 보물이 아니라 남겨진 보물.
// 뛰어난 영웅이 쓰던 물건에는 기운이 깃들고, 쓰러진 괴수와 드래곤의 몸에서는 송곳니·가죽·심장·비늘이 남는다.
// 평범한 영웅도 물려받은 허름한 물건 하나쯤은 지닌다. 등급이 낮은 것은 닳아 부서지고, 높은 것도 마지막 일격 앞에서는 산산이 깨진다.
// 등급 0~5(허름한~전설의)는 treasure.js의 힘 값이다. 난수는 정해진 일이 일어난 때에만 쓴다(결정성).
import { G } from './state.js';
import { log, R, J, placeOf, locR } from './chron.js';
import { ITEM_KINDS, addItem, breakItem, heldBy, itemSay, holderTok, holderLoc } from './treasure.js';

const ROLE_KINDS = { ruler: ['왕관', '홀', '검'], general: ['검', '창', '방패', '갑옷', '뿔피리'], mage: ['지팡이', '반지', '거울'], sage: ['지팡이', '거울', '반지'], adventurer: ['검', '망토', '반지', '뿔피리'],
  priest: ['잔', '지팡이', '홀'], seer: ['거울', '반지', '지팡이'], hunter: ['창', '망토', '뿔피리', '방패'] };
const WORN = ['낡은', '손때 묻은', '오래된', '투박한', '물려받은', '닳은'];
const BREAK = { 검: '부러지고 말았다', 창: '부러지고 말았다', 방패: '두 쪽으로 쪼개졌다', 갑옷: '찢어져 쓸 수 없게 되었다', 지팡이: '두 동강이 났다', 뿔피리: '갈라져 소리가 나지 않게 되었다', 거울: '깨어지고 말았다', 잔: '깨어지고 말았다', 왕관: '찌그러져 형체를 잃었다', 홀: '부러지고 말았다', 망토: '해져 누더기가 되었다', 반지: '금이 가 빛을 잃었다' };
const boonOfKind = (kind, rng, dragon) => {
  const bs = (ITEM_KINDS.find(k => k.kind === kind)?.boons || ['valor']).filter(b => dragon || b !== 'youth');
  return rng.wpick(bs, b => 1 / (1 + bs.indexOf(b) * 0.35));
};
const first = name => (name || '').split(',')[0];

// 쓰러진 영웅이 마지막 일격 앞에서 보물을 잃는다(맞서다 쓰러졌을 때만)
export function heroLastStand(h, cause, rng) {
  if (!/맞서다|시련|전투/.test(cause)) return;
  for (const it of heldBy('h', h.id)) if (it.power >= 3 && rng.chance(0.25)) { breakItem(it, `{item:은} ${J(R.h(h), '의')} 마지막 일격을 받아내고 산산이 부서졌다.`.replace('의의', '의'), 2); break; }
}

// 뛰어난 영웅이 쓰던 물건에 기운이 깃든다
export function relicFromHero(h, rng) {
  const S = G.S; if (h.fame < 3 && !h.legend) return null;
  if (!rng.chance(h.legend ? 0.9 : h.fame >= 8 ? 0.6 : 0.25)) return null;
  let power = h.legend ? (h.fame >= 20 ? 4 : 3) : h.fame >= 8 ? 2 : 1;
  if (power > 1 && rng.chance(0.2)) power--;
  const kind = rng.pick(ROLE_KINDS[h.role] || ROLE_KINDS.adventurer);
  const dark = h.moral && h.moral.mercy + h.moral.honor < -0.6;
  const heir = S.heroes.find(x => x.alive && x !== h && x.family === h.family && x.nation === h.nation && x.role !== 'ruler' && S.year - x.born >= x.adult);
  const n = S.nations[h.nation];
  const rid = G.P.regionOf[Math.floor(h.y) * G.P.W + (Math.floor(h.x) % G.P.W)];
  const holder = heir ? { t: 'h', id: heir.id } : n && n.fallen == null ? { t: 'n', id: n.id } : { t: 'lost', region: rid };
  const it = addItem({ name: `${h.name}의 ${kind}`, kind, boon: boonOfKind(kind, rng), bane: dark && rng.chance(0.3) ? 'bloodlust' : null, power, maker: { t: 'h', id: h.id }, holder, origin: { kind: 'relic', hero: h.id } });
  const where = holder.t === 'h' ? `${R.h(S.heroes[holder.id])}에게 전해졌다` : holder.t === 'n' ? `${R.n(n)}의 보물고에 모셔졌다` : `${placeOf(rid)}에 묻혀 잊혔다`;
  log('magic', power >= 3 ? 3 : 1, `${J(R.h(h), '이')} 평생 곁에 두던 ${J(kind, '에')} 그의 기운이 깃들었다. 사람들은 그것을 ${J(R.q(it), '이라')} 불렀다. ${itemSay(it)}. 그것은 ${where}.`.replace('이라 ', '이라 '), holderLoc(it));
  return it;
}

const partsOf = which => ITEM_KINDS.filter(k => k.part === which).map(k => k.kind);   // 모듈이 서로 물려 있어, 쓸 때 헤아린다
// 괴수가 쓰러진 자리에서 몸의 일부가 남는다. 센 괴수일수록 자주, 높은 등급으로
export function relicFromBeast(h, b, rng) {
  const pw = b.power; if (!rng.chance(pw < 10 ? 0.1 : pw < 18 ? 0.3 : pw < 26 ? 0.6 : 0.9)) return null;
  const base = pw < 10 ? 0 : pw < 18 ? 1 : pw < 26 ? 2 : pw < 36 ? 3 : 4;
  const power = Math.min(5, base + (rng.chance(0.5) ? 1 : 0));
  const kind = rng.pick(partsOf('beast'));
  const it = addItem({ name: `${first(b.name)}의 ${kind}`, kind, boon: boonOfKind(kind, rng), bane: null, power, maker: { t: 'b', id: b.id }, holder: { t: 'h', id: h.id }, origin: { kind: 'part', beast: b.id } });
  log('magic', power >= 3 ? 2 : 1, `${J(R.h(h), '은')} 쓰러진 ${R.b(b)}의 ${J(kind, '을')} 거두었다. ${J(R.q(it), '은')} ${itemSay(it)}.`, holderLoc(it));
  return it;
}
// 드래곤의 몸: 비늘·이빨·심장·눈. 늘 가장 높은 등급이다. to는 쓰러뜨린 이(영웅·나라) 또는 둥지 자리
export function relicFromDragon(d, to, rng, pw) {
  const n = rng.chance(0.4) ? 2 : 1, kinds = rng.shuffle(partsOf('dragon')).slice(0, n), out = [];
  for (const kind of kinds) {
    const power = pw >= 12 && rng.chance(0.5) ? 5 : 4;
    const it = addItem({ name: `${first(d.name)}의 ${kind}`, kind, boon: boonOfKind(kind, rng, true), bane: null, power, maker: { t: 'd', id: d.id }, holder: to, origin: { kind: 'part', dragon: d.id } });
    log('magic', 3, `쓰러진 ${R.d(d)}의 몸에서 ${J(kind, '이')} 남았다. ${J(R.q(it), '은')} ${itemSay(it)}. 그것은 ${to.t === 'lost' ? `${placeOf(to.region)}에 남았다` : `${holderTok(it)}의 것이 되었다`}.`, holderLoc(it));
    out.push(it);
  }
  return out;
}

// 해마다: 물려받은 물건이 평범한 영웅에게 생기고, 길 위의 물건은 닳는다
export function relicsYear(rng) {
  const S = G.S, has = new Set();
  for (const it of S.items || []) if (it.destroyed == null && it.holder.t === 'h') has.add(it.holder.id);
  for (const h of S.heroes) {
    if (!h.alive) continue;
    if (!has.has(h.id) && S.year - h.born >= h.adult && rng.chance(0.003)) {
      const kind = rng.pick(ROLE_KINDS[h.role] || ROLE_KINDS.adventurer), power = rng.chance(0.7) ? 0 : 1;
      addItem({ name: `${rng.pick(WORN)} ${kind}`, kind, boon: boonOfKind(kind, rng), bane: null, power, maker: { t: 'h', id: h.id }, holder: { t: 'h', id: h.id }, origin: { kind: 'heirloom' } });
    }
  }
  for (const it of S.items || []) {
    if (it.destroyed != null || it.holder.t !== 'h' || it.power > 3 || it.origin?.kind === 'part') continue;
    const h = S.heroes[it.holder.id]; if (!h || !h.alive || !h.unit) continue;   // 길을 걷는 동안만 닳는다
    if (rng.chance([0.02, 0.01, 0.004, 0.0015][it.power])) breakItem(it, `${J(R.h(h), '의')} {item:은} 먼 길에서 ${BREAK[it.kind] || '부서지고 말았다'}.`.replace('의의', '의'), it.power >= 2 ? 2 : 1);
  }
}
