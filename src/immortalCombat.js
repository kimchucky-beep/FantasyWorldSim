// 전투에서 드러나는 신격. 옛 저장에도 적용하되 원래 힘과 상처 기록은 바꾸지 않는다.
const bound = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function divineCombat(im) {
  return (im.tier ? 26 : 43) + Math.max(0, im.power ?? 0) * (im.tier ? 2.3 : 2.7);
}

export function divineHeroPower(h, means = 0) {
  return (h.stats.str ?? 0) * 1.35 + (h.stats.mag ?? 0) * 1.15
    + bound((h.fame || 0) * 0.10, 0, 6) + (h.legend ? 4 : 0) + (h.demigod != null ? 5 : 0)
    + bound(means, 0, 28);
}

export function divineCounterWoundChance(attack, defense, max = 0.09) {
  return max * bound((attack / Math.max(1, defense) - 0.72) / 0.28, 0, 1);
}

export function divineSealChance(im, effort, wounds = 0, prepared = false) {
  const weight = bound(divineCombat(im) / 90, 0.32, 0.9);
  const exposed = im.state === 'fallen' ? 0.05 : 0;
  return bound(effort * (1 - weight) + exposed + Math.min(3, wounds) * 0.027, 0.01, prepared ? 0.48 : 0.20);
}

export function divineBeastPower(b, im) {
  if (!im || im.state !== 'fallen') return b.power;
  return Math.max(b.power, divineCombat(im) * 0.9);
}
