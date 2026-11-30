// 두 태양과 세 달
export const YEAR_DAYS = 384, MONTHS = 12, MONTH_DAYS = 32;

export function makeSky(rng) {
  const blue = rng.chance(0.5);
  return {
    binary: rng.int(17, 29),
    suns: [
      { key: 'sun0', desc: '크고 금빛으로 타오르는 태양', color: '#ffcf5a', size: 13 },
      { key: 'sun1', desc: blue ? '작고 푸르게 빛나는 태양' : '작고 붉게 빛나는 태양', color: blue ? '#9fd3ff' : '#ff8466', size: 7 },
    ],
    moons: [
      { key: 'moon0', desc: '크고 흰 달', color: '#ece6d6', period: rng.int(27, 33), phase0: rng.range(0, 6.283), size: 8 },
      { key: 'moon1', desc: '작고 푸른 달', color: '#9cc0e8', period: rng.int(45, 61), phase0: rng.range(0, 6.283), size: 5 },
      { key: 'moon2', desc: '붉은빛이 도는 먼 달', color: '#d88a7a', period: rng.int(101, 139), phase0: rng.range(0, 6.283), size: 4 },
    ],
  };
}

const TAU = Math.PI * 2;
export function moonAngle(m, absDay) { return ((m.phase0 + TAU * absDay / m.period) % TAU + TAU) % TAU; }
export function sunSeparation(sky, absDay) { return Math.sin(TAU * absDay / sky.binary); }

function spread(angles) {
  const a = angles.slice().sort((x, y) => x - y);
  let maxGap = a[0] + TAU - a[a.length - 1];
  for (let i = 1; i < a.length; i++) maxGap = Math.max(maxGap, a[i] - a[i - 1]);
  return TAU - maxGap;
}

const alignCache = new Map();
// 그해에 세 달이 한 줄로 서는 날(없으면 -1)
// 캐시 열쇠에 달 궤도를 넣는다: 해만 쓰면 같은 해의 다른 세계가 앞 세계의 답을 받는다.
export function alignmentDay(sky, year) {
  const key = year + '|' + sky.moons.map(m => m.period + ',' + m.phase0).join('|');
  if (alignCache.has(key)) return alignCache.get(key);
  let res = -1;
  for (let d = 0; d < YEAR_DAYS; d++) {
    const ad = year * YEAR_DAYS + d;
    if (spread(sky.moons.map(m => moonAngle(m, ad))) < 0.035) { res = d; break; }
  }
  if (alignCache.size > 5000) alignCache.clear();
  alignCache.set(key, res);
  return res;
}

export function phaseName(angle) {
  // 0 = 해와 같은 쪽(삭), π = 반대(보름)
  const a = angle / TAU;
  if (a < 0.06 || a > 0.94) return '그믐';
  if (a < 0.19) return '초승';
  if (a < 0.31) return '상현';
  if (a < 0.44) return '차오름';
  if (a < 0.56) return '보름';
  if (a < 0.69) return '기욺';
  if (a < 0.81) return '하현';
  return '그믐 전';
}
