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
    name: '인간', growth: 1.25, aggr: 0.25, magic: 0.9, craft: 1.3, mil: 1.0, def: 1.0, tol: 0.05, greed: 1.1, wander: 1.1, sea: 2,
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
  gnome: {
    name: '재주의 일족', growth: 1.0, aggr: -0.5, magic: 1.4, craft: 1.7, mil: 0.75, def: 1.25, tol: 0.2, greed: 0.9, wander: 0.8, sea: 0,
    moral: { mercy: 0.25, honesty: 0.1, tolerance: 0.25, honor: 0.05 }, leave: { depart: 0.8, under: 2, hidden: 2 },
    lands: '언덕 속 굴과 숲 가장자리', skill: '태엽 장치, 환영 마법, 보석 세공', values: ['호기심', '발명', '좋은 농담'],
    looks: '작고 재빠르며 무엇이든 뜯어보고 다시 맞춰 보아야 직성이 풀린다. 싸움보다 꾀로 이긴다',
    customs: ['아이가 처음 만든 장난감을 평생 간직한다', '이름을 여섯 개쯤 지니고, 친한 사이일수록 긴 이름을 부른다', '죽은 이가 남긴 발명품을 고쳐 쓰는 것을 가장 큰 추모로 여긴다'],
  },
  shade: {
    name: '그늘의 일족', growth: 0.7, aggr: 0.35, magic: 1.7, craft: 1.25, mil: 1.15, def: 1.35, tol: -0.4, greed: 1.2, wander: 0.6, sea: 0,
    moral: { mercy: -0.35, honesty: -0.3, tolerance: -0.35, honor: -0.05 }, leave: { depart: 1, under: 3.5, hidden: 1.4 },
    lands: '빛이 닿지 않는 깊은 굴과 지하의 도시', skill: '어둠의 마법, 독, 거미 길들이기', values: ['권세', '비밀', '가문의 서열'],
    looks: '아름답고 오래 살지만, 서로를 믿지 않는다. 지상의 숲의 일족을 오래된 원수로 여긴다',
    customs: ['어머니의 가문이 모든 것을 정한다', '햇빛을 본 날을 불길한 날로 여겨 그날은 아무 일도 하지 않는다', '배신은 죄가 아니라, 들킨 것이 죄라고 가르친다'],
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
const FEUD = { 'sylvan-shade': -60, 'shade-hearth': -20, 'shade-delver': -25, 'shade-gnome': -25, 'shade-grave': 10, 'shade-horde': 5, 'gnome-delver': 25, 'gnome-hearth': 20, 'gnome-horde': -30, 'gnome-kin': 10, 'gnome-sylvan': 10, 'sylvan-horde': -45, 'sylvan-delver': -20, 'delver-horde': -35, 'delver-giant': -25, 'hearth-horde': -30, 'grave-sylvan': -30, 'grave-hearth': -20, 'grave-kin': -15, 'tide-horde': -15, 'sky-horde': -20, 'sylvan-hearth': 20, 'delver-hearth': 10, 'kin-hearth': 15, 'sky-sylvan': 15, 'tide-kin': 10 };
export function archFeud(a, b) { if (!a || !b) return -5; if (a === b) return 20; return FEUD[a + '-' + b] ?? FEUD[b + '-' + a] ?? -5; }

const DOM_ARCH = { wild: 'sylvan', light: 'sylvan', song: 'sylvan', star: 'sylvan', dream: 'tide', sea: 'tide', earth: 'delver', fire: 'delver', time: 'giant', frost: 'giant', war: 'horde', beast: 'horde', dark: 'shade', death: 'grave', sky: 'sky', life: 'kin', wisdom: 'gnome', fate: 'kin' };
export function pickArch(sp, rng) {
  const S = G.S;
  const im = sp.origin.by != null ? S.imms[sp.origin.by] : sp.origin.awakenedBy != null ? S.imms[sp.origin.awakenedBy] : null;
  if (sp.size >= 0.75) return 'giant';
  let a = null;
  if (im) {
    a = DOM_ARCH[im.domain] || 'kin';
    if (sp.size <= 0.3 && (a === 'delver' || a === 'kin') && rng.chance(0.4)) a = 'gnome';
    else if (sp.size <= 0.3 && rng.chance(0.4) && a !== 'horde' && a !== 'shade') a = 'hearth';
  }
  // 대표 종족이 아직 없고, 고른 기질이 이미 있으면 빠진 대표 종족을 먼저 채운다
  const have = new Set(S.species.filter(s => s.sentient && s !== sp && s.arch && !s.monsterKind).map(s => s.arch));
  const pick = a || naturalArch(sp, rng);
  const miss = CORE.filter(k => !have.has(k));
  if (have.has(pick) && miss.length && rng.chance(0.75)) return miss[0];
  return pick;
}
// 판타지에 반드시 있어야 할 대표 종족 (먼저 나올 차례대로)
const CORE = ['kin', 'sylvan', 'delver', 'horde', 'hearth', 'gnome', 'shade', 'tide', 'giant'];
export const CORE_ARCH = CORE;
// 대표 종족은 한 세계에 반드시 한 번은 나온다. 불멸자가 빚지 않았으면 짐승 가운데 하나가 스스로 깨어난다.
// 나온 뒤에는 살아남든 사라지든 세계의 흐름에 맡긴다(다시 억지로 만들지 않는다).
export function ensureCoreRaces(rng) {
  const S = G.S; if (S.mortalStart == null) return;
  const since = S.year - S.mortalStart; if (since < 30) return;
  const seen = new Set(S.species.filter(s => s.sentient && s.arch && !s.monsterKind).map(s => s.arch));
  const miss = CORE.filter(k => !seen.has(k)); if (!miss.length) return;
  // 지성력 30~600년 사이에 드문드문, 600년이 넘도록 없으면 해마다 하나씩
  if (!rng.chance(since >= 600 ? 1 : 0.004 * miss.length)) return;
  const arch = rng.pick(miss);
  let cands = S.species.filter(s => s.extinct == null && !s.sentient && !s.wonder && s.diet !== 'producer' && s.habitat !== 'sea' && (s.total > 0 || s.range > 0));
  if (!cands.length) return;
  const fit = s => arch === 'giant' ? s.size : arch === 'hearth' || arch === 'gnome' ? -s.size : arch === 'tide' ? (s.habitat === 'amph' ? 10 : 0) + s.intel : arch === 'sylvan' || arch === 'shade' ? s.intel + (s.size > 0.3 && s.size < 0.7 ? 1 : 0) : s.intel;
  cands.sort((a, b) => fit(b) - fit(a) || a.id - b.id);
  const sp = cands[0];
  sp.arch = arch; sp.intel = Math.max(sp.intel, 0.85); sp.magic = Math.max(sp.magic || 0, 0.2);
  G.hooks.awaken(sp, { type: 'natural' });
}
function naturalArch(sp, rng) {
  if (sp.habitat === 'amph') return 'tide';
  if (sp.fly) return 'sky';
  if (sp.diet === 'hunter') return 'horde';
  if (sp.size <= 0.3) return rng.chance(0.6) ? 'hearth' : 'kin';
  return rng.chance(0.7) ? 'kin' : 'horde';
}
export const archOf = sp => ARCH[sp && sp.arch] || ARCH.kin;

// ── 판타지 원형: 기질마다 한눈에 알아볼 생김새, 그리고 빚은 이(불멸자의 영역)에서 오는 이 세계만의 특징 하나 ──
export const LIKE = { gnome: '노움', shade: '다크엘프', sylvan: '엘프', delver: '드워프', horde: '오크', tide: '인어', sky: '날개 달린 종족', hearth: '하플링', giant: '거인', grave: '망자의 일족' };
const LOOKS = {
  gnome: ['하플링보다도 작고, 큰 코와 반짝이는 눈, 늘 그을음 묻은 손가락을 지닌 이들', '뾰족한 모자와 긴 수염을 즐기고, 웃을 때 눈가가 온통 주름지는 작은 이들', '작은 몸에 쉴 새 없이 움직이는 손, 주머니마다 공구와 보석 조각을 넣고 다니는 이들'],
  shade: ['흑요석이나 잿빛 피부에 은빛 머리칼, 뾰족한 귀를 지닌 어둠 속의 요정들', '붉거나 보랏빛으로 빛나는 눈과 칼날처럼 가는 몸을 지녀, 그림자 속에서 소리 없이 움직이는 이들', '숲의 일족을 닮았으나 피부가 밤처럼 어둡고, 햇빛 아래에서는 눈을 뜨지 못하는 이들'],
  sylvan: ['키가 크고 가늘며 귀 끝이 뾰족하고, 몇백 년을 살아도 얼굴에 주름이 지지 않는 이들', '달빛 같은 피부와 긴 머리칼, 사슴처럼 가벼운 걸음을 지닌 이들', '뾰족한 귀와 맑은 눈을 지녔고, 숲에서는 그림자처럼 보이지 않는 이들'],
  delver: ['키가 작고 어깨가 떡 벌어졌으며, 땋은 수염을 자랑으로 여기는 이들', '바위처럼 단단한 몸에 굵은 손가락, 어둠 속에서도 쇠의 결을 보는 눈을 지닌 이들', '작지만 무쇠처럼 무겁고, 목소리가 굴처럼 낮게 울리는 이들'],
  horde: ['잿빛이나 푸른빛 피부에 아래 엄니가 솟은 억센 이들', '사람보다 한 뼘 크고 근육이 불거졌으며, 흉터를 훈장처럼 여기는 이들', '거친 털과 튀어나온 턱, 짐승 같은 후각을 지닌 이들'],
  tide: ['허리 아래가 비늘로 덮이고, 목덜미에 아가미가 있는 이들', '물갈퀴 달린 손발과 젖은 듯 빛나는 피부, 바다빛 눈을 지닌 이들', '물속에서도 숨 쉬고 노래하며, 머리칼이 해초처럼 흔들리는 이들'],
  sky: ['등에 커다란 깃털 날개가 돋고, 뼈가 새처럼 가벼운 이들', '매의 눈과 날개를 지녀 구름 사이를 날아다니는 이들', '어깨에서 날개가 펼쳐지고, 바람의 소리를 말처럼 알아듣는 이들'],
  kin: ['둥근 귀와 다양한 피부빛을 지닌, 가장 흔하고 가장 빨리 배우는 이들', '짧게 살지만 무엇이든 빨리 익히고, 늘 더 먼 곳을 바라보는 이들', '키도 생김새도 제각각이지만, 서로를 가문으로 묶어 내는 이들'],
  hearth: ['어른이 되어도 다른 종족의 허리춤에 닿는 작은 이들, 맨발이 단단하고 웃음이 많다', '둥근 얼굴과 곱슬머리, 작은 몸에 어울리지 않는 큰 식욕을 지닌 이들', '작고 날래며, 숨으려 마음먹으면 아무도 찾지 못하는 이들'],
  giant: ['언덕만 한 키에 바위 같은 피부를 지닌, 수가 적고 느린 이들', '보통 종족의 세 배가 넘는 키에, 한 걸음마다 땅이 울리는 이들', '얼음이나 돌처럼 차고 단단한 몸, 천 년을 기억하는 눈을 지닌 거구들'],
  grave: ['핏기 없이 창백하고, 심장이 아주 느리게 뛰는 이들', '뼈가 드러날 듯 마른 몸과 어둠 속에서 빛나는 눈을 지닌, 죽음과 가까운 이들', '숨결이 차고 그림자가 옅으며, 산 자와 죽은 자 사이에 선 듯한 이들'],
};
const TWIST = {
  sea: '피부에 비늘 무늬가 어렴풋이 비치고, 바다가 멀면 잠을 이루지 못한다', fire: '피부 아래로 불씨 같은 붉은 빛이 흐르고, 몸이 늘 따뜻하다', earth: '살갗에 돌결이 서려 있고, 땅에 손을 대면 그 밑의 광맥을 느낀다',
  sky: '머리칼이 늘 바람에 날리듯 흔들리고, 높은 곳에서 더 또렷이 생각한다', wild: '피부에 나뭇결이 있고, 봄이면 머리칼에 작은 잎이 돋는다', beast: '짐승의 송곳니와 꼬리를 지녔고, 보름달 밤에는 짐승의 말을 알아듣는다',
  death: '체온이 낮고 그림자가 유난히 옅어, 죽은 이의 목소리를 듣는다고 한다', dream: '눈동자가 보는 각도마다 빛깔을 바꾸고, 꿈과 생시를 잘 구별하지 못한다', time: '태어날 때부터 노인의 눈빛을 지녔고, 다른 종족보다 천천히 숨 쉰다',
  star: '눈에 별빛 같은 점이 박혀 있고, 밤하늘을 보면 길을 잃지 않는다', light: '피부가 희미하게 빛나, 어둠 속에서도 서로를 알아본다', dark: '어둠 속에서 고양이처럼 보고, 햇빛을 오래 보면 눈이 아프다',
  war: '이마에 작은 뿔이 돋고, 싸움이 다가오면 피가 끓어 잠을 이루지 못한다', wisdom: '눈이 크고 손가락이 길며, 한 번 본 글자를 잊지 않는다', frost: '숨결에 서리가 맺히고, 눈보라 속에서도 추위를 타지 않는다',
  life: '상처가 빨리 아물고, 그들이 사는 땅에서는 꽃이 일찍 핀다', fate: '손바닥의 금이 별자리처럼 얽혀 있고, 가끔 남의 앞날을 본다', song: '목에 울림주머니가 있어, 말할 때 두 목소리가 겹쳐 들린다',
};
// 기질이 정해진 뒤 생김새를 다시 쓴다. 짐승에서 깨어난 종족은 그 짐승의 흔적을 남긴다
export function archForm(sp, domain, rng) {
  const base = rng.pick(LOOKS[sp.arch] || LOOKS.kin);
  const twist = domain && TWIST[domain] ? TWIST[domain] : null;
  const beast = sp.origin && (sp.origin.awakenedBy != null || sp.origin.type === 'natural') && sp.body && sp.body !== '지성체' ? `${sp.body}에서 깨어나 그 짐승의 흔적을 지녔다` : null;
  return [base, beast, twist].filter(Boolean).join('. ');
}
export const likeOf = sp => (sp && sp.monsterRace ? null : LIKE[sp && sp.arch]) || null;
// 「엘프를 닮은 」처럼 조사까지 붙인 앞말
export const likePrefix = sp => { const l = likeOf(sp); if (!l) return ''; const c = l.charCodeAt(l.length - 1) - 0xAC00; return l + (c >= 0 && c % 28 ? '을' : '를') + ' 닮은 '; };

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
    case 'gnome': return r.elev > 0.18 && r.elev < 0.35 ? 1.35 : [BI.forest].includes(r.biome) ? 1.15 : 0.85;
    case 'shade': return r.elev > 0.3 ? 1.4 : [BI.forest, BI.jungle, BI.taiga].includes(r.biome) ? 1.1 : 0.8;
    default: return 1;
  }
}

export function describeArch(sp) {
  const a = archOf(sp);
  return `${likePrefix(sp)}${a.name}. ${a.lands}에 살기를 좋아하고, ${a.skill}에 뛰어나다. ${a.looks}. 그들이 가장 귀하게 여기는 것은 ${a.values.join(', ')}이다.`;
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
