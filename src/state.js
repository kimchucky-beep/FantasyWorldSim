// 세계의 모든 상태
export const G = { S: null, P: null, rng: null, idx: null, ui: null, flags: { politics: true, terrain: true } };
export const VERSION = 3; // 3: 판타지풍 이름(라틴 소리→한글)

export function freshState(seed) {
  return {
    v: VERSION, seed, worldName: null, year: 0, month: 0, era: 'dawn', tick: 0, rngState: 1,
    edits: [], langs: [], fnames: {}, skyNames: {}, sky: null,
    creator: null, faiths: [], spRel: {}, worldNames: [],
    species: [], imms: [], spells: [], sites: [], curses: [], props: [], nations: [], towns: [], heroes: [], beasts: [], hordes: [], hordeHeroes: [], units: [],
    pops: [], owner: [], chron: [], firsts: {}, mortalStart: null, nextUnit: 1, sched: [], descentStart: null,
  };
}

export const yearsMortal = () => G.S.mortalStart == null ? null : G.S.year - G.S.mortalStart + 1;
export function dateText(S = G.S) {
  if (S.mortalStart == null) return `태초로부터 ${S.year.toLocaleString('ko-KR')}년`;
  return `지성력 ${(S.year - S.mortalStart + 1).toLocaleString('ko-KR')}년 ${S.month + 1}월`;
}
export function yearText(y, S = G.S) {
  if (S.mortalStart == null || y < S.mortalStart) return `태초 ${y.toLocaleString('ko-KR')}년`;
  return `지성력 ${(y - S.mortalStart + 1).toLocaleString('ko-KR')}년`;
}
