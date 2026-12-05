// 식량: 기후대와 땅의 생김새가 정하는 먹을거리의 한계
// 한 지역에서 나는 먹을거리는 네 갈래다 — 채집·사냥(언제나), 농사(농경 뒤), 목축(목축 뒤), 고기잡이(물가).
// 도시의 인구 한계는 자기 자리와 둘레 빈 땅(배후지)에서 나는 먹을거리의 합으로 정해진다(civ.capacity).
import { G } from './state.js';
import { BI } from './planet.js';

const fit = (v, a, b, soft) => v < a ? Math.max(0, 1 - (a - v) / soft) : v > b ? Math.max(0, 1 - (v - b) / soft) : 1;

// 흙: 그 땅이 곡식을 얼마나 받아 주는가 (기후와 따로, 땅 자체의 성질)
const SOIL = { forest: 1, steppe: 1.05, savanna: 0.8, jungle: 0.55, swamp: 0.6, shrub: 0.6, taiga: 0.45, tundra: 0.1, desert: 0.35, alpine: 0.15, ice: 0 };
// 풀밭: 가축을 얼마나 먹이는가
const PASTURE = { steppe: 0.65, savanna: 0.6, shrub: 0.42, tundra: 0.28, alpine: 0.32, desert: 0.1, forest: 0.22, taiga: 0.16, swamp: 0.12, jungle: 0.08, ice: 0 };
// 숲과 들의 산물(열매·사냥감)
const WILD = { jungle: 0.42, forest: 0.36, swamp: 0.34, taiga: 0.26, savanna: 0.28, steppe: 0.24, shrub: 0.16, tundra: 0.1, alpine: 0.08, desert: 0.04, ice: 0.01 };

let keyOf = null;
const biomeKey = b => { if (!keyOf) { keyOf = []; for (const k in BI) keyOf[BI[k]] = k; } return keyOf[b]; };

// 기후대: 기온과 비로 나눈다
export function climateZone(r) {
  if (r.temp < -6) return '한대';
  if (r.precip < 0.13) return r.temp > 14 ? '건조(더운 사막)' : '건조(찬 사막)';
  if (r.temp < 4) return '냉대';
  if (r.temp > 23) return r.precip > 0.4 ? '열대(비 많음)' : '열대(건기 있음)';
  if (r.precip < 0.22) return '반건조';
  return '온대';
}

// ── 사냥감과 물고기: 그 둘레에 실제로 사는 동물 ──
// 야생 생물의 개체 수는 S.pops[지역][종]에 있다. 동물 한 종의 몸무게는 개체 수 × (0.3 + 2·덩치)이고(생태 계산이 먹이 상한을 이 값으로 나눠 개체 수를 정한다),
// 풀을 먹는 동물이 식물 수에 대해 채울 수 있는 몸무게의 상한이 0.12다(life.js의 Kh). 둘레의 동물이 그 상한의 몇 할을 채웠는가가 「풍성함」(0~1)이다.
// 예전에는 이 장부를 읽지 않아, 세상의 짐승과 물고기가 모두 사라져도 사냥·어획이 그대로였다.
// 다만 재어 보니 건강한 세계에서도 도시의 9할은 둘레에 동물이 한 마리도 없다(동물이 사는 땅은 3~7%).
// 그래서 풍성함은 있던 몫을 깎는 데 쓰지 않고 **덧붙는 몫**으로 쓴다 — 동물이 사는 땅에서는 사냥감이 늘고, 그들이 사라지면 그 몫이 함께 사라진다.
const FAUNA_FULL = 0.12;
export const FAUNA_BONUS = 0.35;
export function faunaOf(rid) {
  const S = G.S, pops = S.pops[rid] || {};
  let pb = 0, game = 0, fish = 0;
  for (const k in pops) {
    const sp = S.species[k]; if (!sp || sp.sentient || sp.extinct != null) continue;
    if (sp.diet === 'producer') { pb += pops[k]; continue; }
    const bm = pops[k] * (0.3 + 2 * sp.size);
    if (sp.habitat === 'sea' || sp.habitat === 'deep') fish += bm;
    else if (sp.habitat === 'amph') { game += bm * 0.5; fish += bm * 0.5; }
    else game += bm;
  }
  return { pb, game, fish };
}
const fill = (bm, pb) => Math.max(0, Math.min(1, bm / (FAUNA_FULL * Math.max(pb, 5))));
// 사냥감의 풍성함: 그 땅에 사는 짐승
export const gameFill = r => { const f = faunaOf(r.id); return fill(f.game, f.pb); };
// 물고기의 풍성함: 맞닿은 바다(없으면 그 땅의 강·호수)에 사는 물고기
export function fishFill(r) {
  const own = faunaOf(r.id); let fb = own.fish, pb = r.land ? 0 : own.pb;
  for (const n of r.nbSea) { const f = faunaOf(n); fb += f.fish; pb += f.pb; }
  return fill(fb, r.land && !r.nbSea.length ? own.pb : pb);
}

// 한 지역의 먹을거리 (종족·기술을 반영하기 전의 땅 몫). tk: { farming, herding, irrigation, boats, sailing }
export function regionFood(r, tk, sp) {
  const P = G.P, k = biomeKey(r.biome) || 'forest';
  const bigRiver = r.river > P.RIV.river, stream = r.river > P.RIV.stream;
  // 물: 비가 모자라면 강물이 대신한다(물길 다리가 있으면 더 멀리 끌어 쓴다)
  const rain = fit(r.precip, 0.22, 0.75, 0.14);
  const river = bigRiver ? (tk.irrigation ? 1 : 0.85) : stream ? (tk.irrigation ? 0.65 : 0.45) : 0;
  const water = Math.max(rain, river);
  // 곡식이 자라는 철: 너무 추우면 짧고, 너무 더우면 시든다
  const season = fit(r.temp, 9, 27, 10);
  // 높고 가파른 땅은 밭이 좁다
  const slope = Math.max(0.12, 1 - Math.max(0, r.elev - 0.12) * 2.4);
  const crop = tk.farming ? (SOIL[k] ?? 0.5) * water * season * slope * 1.35 : 0;
  const herd = tk.herding ? (PASTURE[k] ?? 0.2) * fit(r.temp, -12, 33, 8) * Math.max(0.4, slope + 0.2) * 0.7 : 0;
  const wild = (WILD[k] ?? 0.2) * (0.6 + 0.4 * season) * (1 + FAUNA_BONUS * gameFill(r));
  // 물가: 바닷가·큰 강·호수에서 물고기를 낚는다. 배가 있으면 더 멀리 나간다
  const sea = sp && (sp.habitat === 'amph' || sp.habitat === 'sea');
  let fish = (r.coast ? (sea ? 0.7 : 0.3) : 0) * (tk.sailing ? 1.45 : tk.boats ? 1.25 : 1) + (bigRiver ? 0.18 : stream ? 0.07 : 0) + (r.lakes ? 0.2 : 0);
  if (fish > 0) fish *= 1 + FAUNA_BONUS * fishFill(r);
  // 먹는 버릇: 육식 종족은 곡식보다 가축과 사냥감, 초식 종족은 고기잡이·사냥을 덜 쓴다
  let c = crop, h = herd, w = wild;
  if (sp && sp.diet === 'hunter') { c *= 0.3; h *= 1.5; w *= 1.2; }
  else if (sp && sp.diet === 'grazer') { h *= 0.5; fish *= 0.4; w *= 0.8; }
  return { crop: c, herd: h, fish, wild: w };
}

// 해마다 땅덩이마다 수확이 다르다: 대개 0.9~1.1, 드물게 가뭄·냉해로 크게 줄고, 드물게 풍년
// (G.rng를 쓰지 않는 해시라 다른 일의 운을 바꾸지 않는다. 같은 씨앗이면 같은 해에 같은 흉년)
let seedH = null, seedOf = null;
const h32 = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function harvest(land, year) {
  const S = G.S;
  if (seedOf !== S.seed) { seedOf = S.seed; seedH = 0; for (const ch of String(S.seed)) seedH = (seedH * 31 + ch.charCodeAt(0)) | 0; }
  const a = h32(year ^ seedH, (land + 7) * 131), b = h32(year * 3 + 1, (land + 11) ^ seedH);
  if (a < 0.035) return { mult: 0.55 + b * 0.15, kind: '큰 흉년' };
  if (a < 0.11) return { mult: 0.78 + b * 0.1, kind: '흉년' };
  if (a > 0.95) return { mult: 1.12 + b * 0.06, kind: '풍년' };
  return { mult: 0.92 + b * 0.16, kind: '보통' };
}
