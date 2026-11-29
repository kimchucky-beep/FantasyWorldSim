// 종족의 기질: 판타지 종족처럼 저마다 뚜렷한 개성
import { G } from './state.js';
import { BI } from './planet.js';

// growth 번식, aggr 호전성, magic 마법 소질 배율, craft 기술, mil 무력, def 수비, tol 관용, greed 보물 욕심, wander 떠돌이, sea 바다
export const ARCH = {
  sylvan: {
    name: '숲의 일족', growth: 0.7, aggr: -0.4, magic: 1.7, craft: 0.9, mil: 1.0, def: 1.1, tol: -0.1, greed: 0.6, wander: 0.8, sea: 0,
    moral: { mercy: 0.2, honesty: 0.2, tolerance: -0.2, honor: 0.3 }, leave: { depart: 3, under: 0.2, hidden: 1.5 },
    lands: '깊은 숲과 오래된 나무 사이', skill: '활, 노래, 마법', values: ['자연', '아름다움', '오래된 기억'],
    looks: '서두르는 법이 없고, 짧게 사는 종족들을 조금 내려다본다',
    customs: ['도시를 나무 위와 뿌리 사이에 짓는다', '죽은 이를 가장 오래된 나무 아래 묻고 그 나무에 이름을 붙인다', '백 년에 한 번 별 아래에서 노래 잔치를 연다', '숲의 나무를 함부로 베는 자를 결코 용서하지 않는다'],
  },
  delver: {
    name: '산의 일족', growth: 0.8, aggr: 0.1, magic: 0.7, craft: 1.7, mil: 1.15, def: 1.5, tol: -0.35, greed: 2.0, wander: 0.5, sea: 0,
    moral: { mercy: -0.05, honesty: 0.35, tolerance: -0.35, honor: 0.45 }, leave: { depart: 0.3, under: 4, hidden: 0.6 },
    lands: '산의 뿌리와 깊은 굴', skill: '쇠와 돌을 다루는 솜씨, 성벽', values: ['장인의 솜씨', '명예', '조상의 보물'],
    looks: '고집이 세고 원한을 오래 기억하지만, 한 번 한 약속은 반드시 지킨다',
    customs: ['산을 파 들어가 도시를 짓는다', '모든 빚과 원한을 돌판에 새겨 대대로 물려준다', '조상이 만든 물건을 목숨보다 귀하게 여긴다', '해를 오래 보면 눈이 상한다고 믿는다'],
  },
  horde: {
    name: '전쟁의 일족', growth: 1.45, aggr: 0.9, magic: 0.6, craft: 0.8, mil: 1.3, def: 0.9, tol: -0.45, greed: 1.3, wander: 1.4, sea: 0,
    moral: { mercy: -0.45, honesty: -0.1, tolerance: -0.3, honor: 0.1 }, leave: { depart: 0.3, under: 1, hidden: 1 },
    lands: '드넓은 초원과 메마른 땅', skill: '전쟁, 짐승 몰이', values: ['힘', '전리품', '무리의 피'],
    looks: '강한 자를 따르고 약한 자를 업신여긴다. 빨리 늘어나고 쉽게 싸운다',
    customs: ['가장 강한 자가 우두머리가 된다', '적의 이빨이나 뿔을 목에 걸어 공을 자랑한다', '태어난 아이가 처음 무는 것으로 앞날을 점친다', '전사가 죽으면 그 무기를 함께 불태운다'],
  },
  tide: {
    name: '물가의 일족', growth: 1.0, aggr: -0.15, magic: 1.2, craft: 1.0, mil: 0.95, def: 1.0, tol: 0.25, greed: 0.8, wander: 1.2, sea: 6,
    moral: { mercy: 0.15, honesty: 0, tolerance: 0.3, honor: 0 }, leave: { depart: 2.5, under: 0.2, hidden: 1 },
    lands: '바닷가와 섬', skill: '배와 항해, 물의 노래', values: ['자유', '바다', '먼 곳의 이야기'],
    looks: '한곳에 오래 머물지 못하고, 낯선 이를 반긴다',
    customs: ['아이가 태어나면 처음 맞은 파도의 이름을 붙인다', '죽은 이를 작은 배에 실어 바다로 보낸다', '약속은 물 위에서 해야 지켜진다고 믿는다'],
  },
  sky: {
    name: '하늘의 일족', growth: 0.85, aggr: 0, magic: 1.3, craft: 0.9, mil: 1.05, def: 1.2, tol: -0.1, greed: 0.7, wander: 1.5, sea: 4,
    moral: { mercy: 0, honesty: 0.15, tolerance: -0.15, honor: 0.25 }, leave: { depart: 2.5, under: 0.1, hidden: 1.2 },
    lands: '높은 봉우리와 벼랑', skill: '날기, 바람 읽기, 멀리 보기', values: ['자유', '높이', '바람'],
    looks: '땅에 묶인 종족들을 안쓰럽게 여긴다',
    customs: ['둥지 같은 도시를 벼랑에 짓는다', '죽은 이를 가장 높은 바위에 두어 바람에 돌려준다', '날지 못하는 자는 어른이 아니라고 여긴다'],
  },
  kin: {
    name: '들판의 일족', growth: 1.25, aggr: 0.25, magic: 0.9, craft: 1.3, mil: 1.0, def: 1.0, tol: 0.05, greed: 1.1, wander: 1.1, sea: 2,
    moral: { mercy: 0, honesty: 0, tolerance: 0.05, honor: 0 }, leave: { depart: 0.3, under: 0.5, hidden: 0.8 },
    lands: '강가와 기름진 들판', skill: '농사, 법, 무엇이든 빨리 배우기', values: ['야망', '번영', '가문'],
    looks: '수명은 짧지만 빨리 배우고, 늘 더 많은 것을 원한다. 착한 이와 악한 이가 가장 고르게 섞여 있다',
    customs: ['가문의 이름을 무엇보다 중히 여긴다', '왕과 법을 세우는 것을 좋아한다', '죽은 이를 돌무덤에 묻고 이름을 새긴다'],
  },
  hearth: {
    name: '작은 이들', growth: 1.15, aggr: -0.7, magic: 0.8, craft: 1.1, mil: 0.7, def: 1.1, tol: 0.2, greed: 0.6, wander: 0.4, sea: 0,
    moral: { mercy: 0.4, honesty: 0.2, tolerance: 0.2, honor: 0.1 }, leave: { depart: 0.2, under: 1.2, hidden: 2.5 },
    lands: '언덕 아래 아늑한 들판', skill: '먹거리, 숨기, 조용히 버티기', values: ['평화', '좋은 음식', '고향'],
    looks: '모험을 싫어하지만, 막상 길을 나서면 누구보다 끈질기다',
    customs: ['하루 여섯 끼를 먹는다', '언덕에 굴을 파고 둥근 문을 단다', '생일에는 선물을 받지 않고 남에게 준다'],
  },
  giant: {
    name: '거인족', growth: 0.45, aggr: 0.2, magic: 0.9, craft: 0.8, mil: 1.7, def: 1.3, tol: -0.25, greed: 0.9, wander: 0.7, sea: 0,
    moral: { mercy: -0.05, honesty: 0.25, tolerance: -0.2, honor: 0.2 }, leave: { depart: 1, under: 1.5, hidden: 2 },
    lands: '춥고 높은 땅', skill: '힘, 바위 다루기', values: ['고독', '힘', '오래된 맹세'],
    looks: '수가 적고 느리지만, 한 번 움직이면 아무도 막지 못한다',
    customs: ['한 골짜기에 한 가족만 산다', '맹세를 바위에 새기고 그 바위 앞에서만 말한다', '천 년이 지나도 받은 모욕을 잊지 않는다'],
  },
  grave: {
    name: '무덤의 일족', growth: 0.6, aggr: 0.25, magic: 1.5, craft: 1.0, mil: 1.1, def: 1.2, tol: -0.3, greed: 0.8, wander: 0.5, sea: 0,
    moral: { mercy: -0.25, honesty: 0.1, tolerance: -0.3, honor: 0.05 }, leave: { depart: 1, under: 2.5, hidden: 1.5 },
    lands: '춥고 그늘진 땅', skill: '죽음의 마법, 기다리기', values: ['기억', '침묵', '끝'],
    looks: '말이 적고 웃지 않는다. 다른 종족들은 그들을 두려워한다',
    customs: ['산 자보다 죽은 조상의 말을 더 따른다', '이름을 죽을 때 한 번 더 받는다', '밤에만 장례를 치른다'],
  },
};

// 기질끼리의 오래된 감정
const FEUD = { 'sylvan-horde': -45, 'sylvan-delver': -20, 'delver-horde': -35, 'delver-giant': -25, 'hearth-horde': -30, 'grave-sylvan': -30, 'grave-hearth': -20, 'grave-kin': -15, 'tide-horde': -15, 'sky-horde': -20, 'sylvan-hearth': 20, 'delver-hearth': 10, 'kin-hearth': 15, 'sky-sylvan': 15, 'tide-kin': 10 };
export function archFeud(a, b) { if (!a || !b) return -5; if (a === b) return 20; return FEUD[a + '-' + b] ?? FEUD[b + '-' + a] ?? -5; }

const DOM_ARCH = { wild: 'sylvan', light: 'sylvan', song: 'sylvan', star: 'sylvan', dream: 'tide', sea: 'tide', earth: 'delver', fire: 'delver', time: 'giant', frost: 'giant', war: 'horde', beast: 'horde', dark: 'grave', death: 'grave', sky: 'sky', life: 'kin', wisdom: 'kin', fate: 'kin' };
export function pickArch(sp, rng) {
  const S = G.S;
  const im = sp.origin.by != null ? S.imms[sp.origin.by] : sp.origin.awakenedBy != null ? S.imms[sp.origin.awakenedBy] : null;
  if (sp.size >= 0.75) return 'giant';
  if (im) {
    const a = DOM_ARCH[im.domain] || 'kin';
    if (sp.size <= 0.3 && rng.chance(0.4) && a !== 'horde') return 'hearth';
    return a;
  }
  if (sp.habitat === 'amph') return 'tide';
  if (sp.fly) return 'sky';
  if (sp.diet === 'hunter') return 'horde';
  if (sp.size <= 0.3) return rng.chance(0.6) ? 'hearth' : 'kin';
  return rng.chance(0.7) ? 'kin' : 'horde';
}
export const archOf = sp => ARCH[sp && sp.arch] || ARCH.kin;

// 기질에 맞는 땅에서 더 번성한다
export function landAffinity(sp, r) {
  const a = sp && sp.arch;
  switch (a) {
    case 'sylvan': return [BI.forest, BI.jungle, BI.taiga].includes(r.biome) ? 1.5 : 0.75;
    case 'delver': return r.elev > 0.3 ? 1.6 : r.elev > 0.18 ? 1.1 : 0.7;
    case 'horde': return [BI.steppe, BI.savanna, BI.shrub, BI.desert].includes(r.biome) ? 1.4 : 0.9;
    case 'tide': return r.coast ? 1.6 : 0.55;
    case 'sky': return r.elev > 0.25 ? 1.5 : 0.8;
    case 'kin': return r.river > G.P.RIV.river ? 1.3 : 1;
    case 'hearth': return r.fert > 0.55 && r.elev < 0.25 ? 1.35 : 0.85;
    case 'giant': return r.temp < 5 || r.elev > 0.3 ? 1.3 : 0.75;
    case 'grave': return r.temp < 3 ? 1.3 : 0.9;
    default: return 1;
  }
}

export function describeArch(sp) {
  const a = archOf(sp);
  return `${a.name}. ${a.lands}에 살기를 좋아하고, ${a.skill}에 뛰어나다. ${a.looks}. 그들이 가장 귀하게 여기는 것은 ${a.values.join(', ')}이다.`;
}
export function customsOf(sp, rng) {
  if (sp.customs) return sp.customs;
  const a = archOf(sp);
  const pool = a.customs.slice();
  const out = [];
  while (out.length < 2 && pool.length) out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  sp.customs = out;
  return out;
}
