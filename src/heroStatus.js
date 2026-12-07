// ‘영웅’은 인구 계층이 아니라 업적이나 명성으로 얻는 이름이다.
export function heroEmergenceChance(pop, crisis = false) {
  const former = Math.min(0.035, 0.002 + Math.sqrt(pop) / 9000);
  return crisis ? former : former / 3;
}

export const isRenownedHero = h => !!(h.legend || h.fame >= 4 || h.deeds?.length ||
  h.goal?.state === 'done' || h.pastGoals?.some(g => g.state === 'done'));
