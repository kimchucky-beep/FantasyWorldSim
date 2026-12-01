// 세계의 자료: 불멸자 영역, 생물 틀, 괴수, 저주, 기술, 정체
export const DOMAINS = [
  { key: 'sea', name: '바다', titles: ['깊은 물의 주인', '파도를 엮는 자', '심연의 어머니'], concepts: ['바다', '파도', '소금'], color: '#3d8fd1', prefer: 'coast', sentient: '물갈퀴와 아가미를 지닌 인간형', amph: true, apt: 0.5, ageless: 0.2, beasts: ['심연의 뱀', '바다 거인'], spells: [['파도 부르기', 'weather'], ['물의 숨', 'travel'], ['심해의 창', 'war']], site: '물속 신전' },
  { key: 'fire', name: '불', titles: ['불꽃을 쥔 자', '타오르는 심장', '재의 군주'], concepts: ['불', '재', '심장'], color: '#e0562a', prefer: 'hot', sentient: '붉은 비늘과 뜨거운 피를 지닌 인간형', hot: true, apt: 0.5, ageless: 0.15, beasts: ['불의 용', '재의 거인'], spells: [['불꽃의 창', 'war'], ['재 속의 씨앗', 'bounty'], ['불의 문', 'travel']], site: '불타는 제단' },
  { key: 'earth', name: '대지', titles: ['산을 빚는 자', '돌의 아버지', '깊은 뿌리'], concepts: ['돌', '산', '땅'], color: '#9b7a4c', prefer: 'high', sentient: '돌처럼 단단한 피부의 땅딸막한 인간형', apt: 0.3, ageless: 0.25, beasts: ['산을 먹는 벌레', '돌 거인'], spells: [['산 일으키기', 'shape'], ['돌의 피부', 'ward'], ['깊은 뿌리', 'bounty']], site: '돌기둥' },
  { key: 'sky', name: '하늘', titles: ['바람을 부리는 자', '구름의 왕', '높은 곳의 눈'], concepts: ['하늘', '바람', '구름'], color: '#8fc6e8', prefer: 'high', sentient: '등에 날개가 달린 가벼운 인간형', fly: true, apt: 0.5, ageless: 0.15, beasts: ['폭풍 새'], spells: [['비 부르기', 'weather'], ['바람 타기', 'travel'], ['천둥의 창', 'war']], site: '바람의 봉우리' },
  { key: 'wild', name: '숲', titles: ['푸른 숨결', '뿌리의 어머니', '잎사귀 왕관'], concepts: ['숲', '나무', '뿌리'], color: '#3f9a4a', prefer: 'forest', sentient: '나무껍질 피부에 잎사귀 머리카락을 지닌 인간형', apt: 0.6, ageless: 0.35, beasts: ['숲의 분노'], spells: [['잎의 숨결', 'heal'], ['숲 깨우기', 'bounty'], ['가시 울타리', 'ward']], site: '태고의 나무' },
  { key: 'beast', name: '짐승', titles: ['울부짖는 자', '이빨과 발톱의 주인', '첫 사냥꾼'], concepts: ['늑대', '이빨', '사냥꾼'], color: '#b0703a', prefer: 'any', sentient: '짐승의 얼굴과 꼬리를 지닌 인간형', apt: 0.2, ageless: 0.1, beasts: ['늑대들의 왕', '천 개의 이빨'], spells: [['짐승의 말', 'beast'], ['사냥꾼의 눈', 'war'], ['무리의 피', 'heal']], site: '뼈 무덤' },
  { key: 'death', name: '죽음', titles: ['마지막 문지기', '잿빛 손', '고요한 끝'], concepts: ['죽음', '뼈', '그림자'], color: '#7d7d8c', prefer: 'cold', sentient: '뼈처럼 마른 회색 인간형', apt: 0.7, ageless: 0.5, beasts: ['뼈의 용', '울부짖는 망령'], spells: [['죽은 자의 목소리', 'sight'], ['시든 손길', 'curse'], ['뼈의 군대', 'war']], site: '무덤 언덕' },
  { key: 'dream', name: '꿈', titles: ['잠의 직조자', '밤의 속삭임'], concepts: ['꿈', '밤', '안개'], color: '#a585d6', prefer: 'wet', sentient: '반쯤 투명한 몸을 지닌 인간형', apt: 0.9, ageless: 0.4, beasts: ['악몽의 말'], spells: [['꿈 걷기', 'sight'], ['잠의 노래', 'ward'], ['환영', 'war']], site: '안개 샘' },
  { key: 'time', name: '시간', titles: ['모래시계의 주인', '기다리는 자', '천 년의 눈'], concepts: ['기억', '새벽', '황혼'], color: '#d6c27a', prefer: 'dry', sentient: '느리게 숨 쉬는 이끼 낀 거인', apt: 0.6, ageless: 0.7, beasts: ['시간을 삼키는 뱀'], spells: [['느린 세월', 'life'], ['앞날 보기', 'sight'], ['멈춘 순간', 'ward']], site: '모래시계 탑' },
  { key: 'star', name: '별', titles: ['별을 세는 자', '밤하늘의 눈'], concepts: ['별', '하늘', '등불'], color: '#e8e8ff', prefer: 'high', sentient: '별빛처럼 빛나는 눈을 가진 키 큰 인간형', apt: 0.9, ageless: 0.6, beasts: ['떨어진 별의 짐승'], spells: [['별의 지도', 'travel'], ['별빛 예언', 'sight'], ['떨어지는 별', 'war']], site: '별 떨어진 자리' },
  { key: 'light', name: '빛', titles: ['새벽을 여는 자', '눈부신 이'], concepts: ['빛', '해', '새벽'], color: '#ffd86b', prefer: 'hot', sentient: '금빛 피부의 인간형', apt: 0.6, ageless: 0.4, beasts: ['눈먼 태양 사자'], spells: [['정화의 빛', 'heal'], ['빛의 장막', 'ward'], ['태양의 축복', 'bounty']], site: '빛의 제단' },
  { key: 'dark', name: '어둠', titles: ['그림자 속의 왕', '빛을 삼키는 자'], concepts: ['어둠', '그림자', '밤'], color: '#4a3a6a', prefer: 'cold', sentient: '어둠 속에서 보는 창백한 인간형', apt: 0.7, ageless: 0.3, beasts: ['그림자 짐승', '눈 없는 거미 여왕'], spells: [['그림자 걸음', 'travel'], ['어둠의 맹세', 'curse'], ['공포', 'war']], site: '검은 동굴' },
  { key: 'war', name: '전쟁', titles: ['칼의 주인', '피를 마시는 자', '첫 함성'], concepts: ['칼', '피', '전쟁'], color: '#b8323a', prefer: 'any', sentient: '뿔이 난 근육질 인간형', apt: 0.2, ageless: 0.1, beasts: ['피의 황소', '강철 히드라'], spells: [['전쟁의 함성', 'war'], ['강철 피부', 'ward'], ['피의 맹세', 'curse']], site: '칼의 언덕' },
  { key: 'wisdom', name: '지혜', titles: ['말을 준 자', '첫 글자의 어머니'], concepts: ['지혜', '눈', '열쇠'], color: '#5fb8a8', prefer: 'any', sentient: '커다란 눈과 긴 손가락의 작은 인간형', apt: 0.8, ageless: 0.3, beasts: ['수수께끼의 스핑크스'], spells: [['진실의 눈', 'sight'], ['말의 힘', 'heal'], ['봉인', 'ward']], site: '글자 새긴 바위' },
  { key: 'frost', name: '서리', titles: ['겨울의 여왕', '얼음 왕관', '흰 침묵'], concepts: ['얼음', '겨울', '흰'], color: '#bfe6ff', prefer: 'cold', sentient: '흰 털로 덮인 거인', cold: true, apt: 0.4, ageless: 0.3, beasts: ['서리 용', '얼음 거인'], spells: [['얼음 성벽', 'ward'], ['겨울 숨결', 'war'], ['얼음 잠', 'life']], site: '얼음 궁전' },
  { key: 'life', name: '생명', titles: ['첫 숨을 준 자', '요람의 주인'], concepts: ['생명', '씨앗', '어머니'], color: '#7fd16b', prefer: 'wet', sentient: '털 없는 매끈한 인간형', apt: 0.5, ageless: 0.3, beasts: ['천 개의 머리 히드라'], spells: [['생명 빚기', 'summon'], ['치유의 손', 'heal'], ['풍요의 비', 'bounty']], site: '생명의 샘' },
  { key: 'fate', name: '운명', titles: ['실을 잣는 자', '정해진 끝'], concepts: ['약속', '종', '열쇠'], color: '#c9a0c0', prefer: 'any', sentient: '여섯 손가락을 지닌 인간형', apt: 0.7, ageless: 0.4, beasts: ['운명을 먹는 뱀'], spells: [['운명의 실', 'sight'], ['맹세의 사슬', 'curse'], ['행운', 'ward']], site: '실 잣는 동굴' },
  { key: 'song', name: '노래', titles: ['첫 노래', '메아리의 주인'], concepts: ['노래', '종', '바람'], color: '#f0a0b8', prefer: 'any', sentient: '목에 울림주머니가 있는 인간형', apt: 0.6, ageless: 0.2, beasts: ['노래하는 세이렌'], spells: [['위로의 노래', 'heal'], ['전쟁 북', 'war'], ['메아리 걷기', 'travel']], site: '메아리 계곡' },
];
export const DOMAIN = Object.fromEntries(DOMAINS.map(d => [d.key, d]));

export const TEMPERS = [
  { key: 'kind', name: '자비로운', bless: 3, curse: 0.3 },
  { key: 'stern', name: '엄격한', bless: 1.5, curse: 1 },
  { key: 'fickle', name: '변덕스러운', bless: 1.5, curse: 1.5 },
  { key: 'cruel', name: '잔혹한', bless: 0.5, curse: 3 },
  { key: 'calm', name: '고요한', bless: 1, curse: 0.5 },
];

// 불멸자가 빚는 생물의 틀
export const CREATE = {
  sea: [{ habitat: 'sea', diet: 'hunter', body: '바다뱀', size: 0.85 }, { habitat: 'sea', diet: 'grazer', body: '노래하는 고래', size: 1 }, { habitat: 'sea', diet: 'producer', body: '빛나는 해초' }],
  fire: [{ diet: 'hunter', body: '불도마뱀', size: 0.5, hot: 1 }, { diet: 'producer', body: '재 나무', hot: 1 }, { diet: 'grazer', body: '용암 거북', size: 0.6, hot: 1 }],
  earth: [{ diet: 'grazer', body: '바위등 짐승', size: 0.8 }, { diet: 'producer', body: '수정 이끼' }, { diet: 'hunter', body: '굴 파는 발톱 짐승', size: 0.4 }],
  sky: [{ diet: 'hunter', body: '폭풍 독수리', fly: 1, size: 0.5 }, { diet: 'grazer', body: '하늘 해파리', fly: 1, size: 0.4 }, { diet: 'producer', body: '바람 씨앗 풀' }],
  wild: [{ diet: 'producer', body: '하늘 나무' }, { diet: 'grazer', body: '뿔 사슴', size: 0.5 }, { diet: 'producer', body: '꽃 덤불' }],
  beast: [{ diet: 'hunter', body: '그림자 늑대', size: 0.5 }, { diet: 'hunter', body: '큰 이빨 고양이', size: 0.6 }, { diet: 'omni', body: '곰', size: 0.7 }],
  death: [{ diet: 'hunter', body: '시체 까마귀', fly: 1, size: 0.2 }, { diet: 'producer', body: '창백한 버섯' }, { diet: 'hunter', body: '뼈 거미', size: 0.3 }],
  dream: [{ diet: 'grazer', body: '꿈 나방', fly: 1, size: 0.05 }, { diet: 'producer', body: '잠 꽃' }, { diet: 'omni', body: '안개 여우', size: 0.3 }],
  time: [{ diet: 'grazer', body: '천 년 거북', size: 0.8 }, { diet: 'producer', body: '느린 나무' }],
  star: [{ diet: 'grazer', body: '별빛 나비', fly: 1, size: 0.05 }, { diet: 'producer', body: '밤에 빛나는 풀' }, { diet: 'hunter', body: '은빛 늑대', size: 0.5 }],
  light: [{ diet: 'grazer', body: '흰 사슴', size: 0.5 }, { diet: 'producer', body: '태양 꽃' }, { diet: 'omni', body: '금빛 새', fly: 1, size: 0.2 }],
  dark: [{ diet: 'hunter', body: '어둠 표범', size: 0.6 }, { diet: 'hunter', body: '밤 박쥐', fly: 1, size: 0.15 }, { diet: 'producer', body: '검은 이끼' }],
  war: [{ diet: 'hunter', body: '쇠비늘 짐승', size: 0.7 }, { diet: 'grazer', body: '싸움 코끼리', size: 1 }, { diet: 'omni', body: '붉은 멧돼지', size: 0.5 }],
  wisdom: [{ diet: 'omni', body: '말하는 까마귀', fly: 1, size: 0.15 }, { diet: 'grazer', body: '긴 귀 짐승', size: 0.3 }, { diet: 'producer', body: '기억 나무' }],
  frost: [{ diet: 'hunter', body: '서리 늑대', size: 0.5, cold: 1 }, { diet: 'grazer', body: '털복숭이 거수', size: 1, cold: 1 }, { diet: 'producer', body: '얼음 꽃', cold: 1 }],
  life: [{ diet: 'grazer', body: '알록달록 풀뜯이', size: 0.4 }, { diet: 'producer', body: '열매 나무' }, { diet: 'omni', body: '날쌘 원숭이', size: 0.3 }],
  fate: [{ diet: 'hunter', body: '실 거미', size: 0.2 }, { diet: 'producer', body: '운명 덩굴' }],
  song: [{ diet: 'grazer', body: '노래새', fly: 1, size: 0.1 }, { habitat: 'sea', diet: 'grazer', body: '노래 고래', size: 1 }, { diet: 'producer', body: '피리 갈대' }],
};

export const EFFECTS = { heal: '치유', war: '파괴', ward: '수호', bounty: '풍요', weather: '날씨', life: '수명', sight: '예지', curse: '저주', travel: '이동', beast: '짐승 부림', shape: '땅 빚기', summon: '생명 빚기' };
export const SPELL_WORDS = {
  heal: ['손길', '숨결', '꿰매기', '물방울', '따스함'], war: ['창', '불길', '벼락', '폭풍', '칼날'], ward: ['장막', '성벽', '방패', '울타리', '맹세'],
  bounty: ['비', '이삭', '씨앗', '축복', '샘'], weather: ['구름', '비', '바람', '안개'], life: ['세월', '잠', '샘', '불꽃'], sight: ['눈', '거울', '꿈', '별'],
  curse: ['사슬', '낙인', '독', '그림자'], travel: ['날개', '문', '걸음', '다리'], beast: ['피리', '말', '고삐', '부름'], shape: ['손', '숨', '노래'], summon: ['씨앗', '알', '숨', '진흙'],
};

export const CURSES = [
  { key: 'drought', name: '메마름의 저주', target: 'region', text: '{place}에는 다시는 비가 내리지 않으리라', eff: { fert: 0.35 }, d: ['fire', 'sky', 'death', 'dark', 'fate', 'war'] },
  { key: 'winter', name: '영원한 겨울', target: 'region', text: '{place}의 봄은 얼어붙고 겨울만 머무르리라', eff: { fert: 0.4 }, d: ['frost', 'dark', 'time'] },
  { key: 'restless', name: '잠들지 못하는 죽은 자', target: 'region', text: '{place}에 묻힌 자들은 결코 잠들지 못하리라', eff: { fert: 0.7, undead: 1 }, d: ['death', 'dark', 'dream'] },
  { key: 'barren', name: '빈 요람의 저주', target: 'species', text: '{sp}의 아이들은 백에 하나만 살아남으리라', eff: { growth: 0.4 }, d: ['death', 'fate', 'dark', 'life'] },
  { key: 'madness', name: '광기의 핏줄', target: 'dynasty', text: '{family} 가문의 왕들은 왕관을 쓰는 날 미쳐 버리리라', eff: { stab: -0.25 }, d: ['dream', 'dark', 'fate', 'war'] },
  { key: 'discord', name: '갈라진 혀', target: 'nation', text: '{nation}의 말은 누구에게도 믿음을 얻지 못하리라', eff: { rel: -30 }, d: ['wisdom', 'fate', 'song', 'dark'] },
  { key: 'blood', name: '피의 갈증', target: 'nation', text: '{nation}은 칼을 내려놓는 날 스스로 무너지리라', eff: { war: 1 }, d: ['war', 'death'] },
  { key: 'withering', name: '시듦의 저주', target: 'nation', text: '{nation}의 곡식은 거두기도 전에 시들리라', eff: { growth: 0.5 }, d: ['death', 'wild', 'fire', 'sky'] },
];
export const CURSE = Object.fromEntries(CURSES.map(c => [c.key, c]));

//      partners 교역 상대, peace 평화로 이어진 해, gov 정체 등급, magic 아는 마법 수, spell 특정 마법 효과)
export const TECH_ERAS = ['불씨', '씨앗', '구리', '쇠', '학당', '성채', '깨달음', '증기와 룬'];
export const TECHS = [
  { key: 'fire', name: '불 다루기', tier: 0, food: 1.1 },
  { key: 'stone', name: '돌 도구', tier: 0, mil: 1.1 },
  { key: 'story', name: '노래와 이야기', tier: 0, stab: 0.04 },
  { key: 'burial', name: '장례 의식', tier: 1, stab: 0.04, req: ['story'] },
  { key: 'farming', name: '농경', tier: 1, food: 1.6, req: ['fire'], need: { pop: 300 } },
  { key: 'herding', name: '목축', tier: 1, food: 1.2, req: ['stone'] },
  { key: 'pottery', name: '토기', tier: 1, food: 1.1, req: ['fire'] },
  { key: 'boats', name: '통나무배', tier: 1, sea: 2, req: ['stone'], need: { coast: 1 } },
  { key: 'writing', name: '새김 글', tier: 2, stab: 0.05, magic: 1.2, research: 1.3, req: ['story', 'pottery'], need: { pop: 2500, towns: 2 } },
  { key: 'bronze', name: '구리 벼림', tier: 2, mil: 1.3, req: ['fire', 'stone'], need: { ore: 1 } },
  { key: 'wheel', name: '수레바퀴', tier: 2, speed: 1.25, req: ['herding'] },
  { key: 'walls', name: '돌 성벽', tier: 2, def: 1.5, req: ['stone', 'farming'], need: { towns: 2 } },
  { key: 'astronomy', name: '별 읽기', tier: 2, magic: 1.1, research: 1.05, req: ['story', 'burial'] },
  { key: 'sailing', name: '돛배', tier: 3, sea: 5, req: ['boats', 'wheel'], need: { coast: 1 } },
  { key: 'law', name: '법전', tier: 3, stab: 0.08, req: ['writing'], need: { gov: 2 } },
  { key: 'iron', name: '쇠 벼림', tier: 3, mil: 1.4, req: ['bronze'], need: { ore: 1, pop: 6000 } },
  { key: 'coin', name: '주화', tier: 3, stab: 0.04, food: 1.1, req: ['writing', 'bronze'], need: { partners: 1 } },
  { key: 'runes', name: '룬 문자', tier: 3, magic: 1.5, research: 1.1, req: ['writing', 'astronomy'], need: { magic: 1 } },
  { key: 'aqueduct', name: '물길 다리', tier: 4, food: 1.3, req: ['walls', 'math'], need: { river: 1 } },
  { key: 'math', name: '셈법', tier: 4, research: 1.2, req: ['writing', 'astronomy', 'coin'] },
  { key: 'philosophy', name: '사색의 학문', tier: 4, stab: 0.05, research: 1.1, req: ['law', 'writing'], need: { peace: 30 } },
  { key: 'navigation', name: '먼바다 뱃길', tier: 4, sea: 12, req: ['sailing', 'astronomy'], need: { coast: 1, partners: 1 } },
  { key: 'academy', name: '학당', tier: 4, magic: 1.3, stab: 0.04, research: 1.15, req: ['math', 'law'], need: { towns: 4, pop: 15000 } },
  { key: 'alchemy', name: '연금술', tier: 4, magic: 1.3, food: 1.1, req: ['runes', 'pottery'], need: { magic: 2 } },
  { key: 'steel', name: '강철', tier: 5, mil: 1.4, req: ['iron', 'alchemy'], need: { ore: 1, partners: 1 } },
  { key: 'magetower', name: '마탑', tier: 5, magic: 2, research: 1.1, req: ['runes', 'academy'], need: { magic: 3 } },
  { key: 'castle', name: '성채', tier: 5, def: 1.4, req: ['walls', 'iron', 'math'] },
  { key: 'windmill', name: '물레방아와 풍차', tier: 5, food: 1.2, req: ['aqueduct', 'wheel'] },
  { key: 'compass', name: '자석 바늘', tier: 5, sea: 18, req: ['navigation', 'alchemy'] },
  { key: 'cursesmith', name: '저주 각인술', tier: 5, mil: 1.3, req: ['runes', 'iron'], need: { spell: 'curse' } },
  { key: 'printing', name: '목판 활자', tier: 6, stab: 0.08, research: 1.3, req: ['academy', 'coin', 'philosophy'], need: { partners: 2, pop: 40000 } },
  { key: 'blackpowder', name: '불가루', tier: 6, mil: 1.5, req: ['alchemy', 'steel'], need: { ore: 1 } },
  { key: 'lens', name: '별 보는 유리', tier: 6, research: 1.15, req: ['alchemy', 'astronomy', 'math'] },
  { key: 'scholars', name: '학자들의 회합', tier: 6, research: 1.25, stab: 0.03, req: ['academy', 'printing'], need: { towns: 6, peace: 40 } },
  { key: 'spiritbind', name: '정령 결속', tier: 6, magic: 1.4, food: 1.1, req: ['magetower', 'alchemy'], need: { magic: 4 } },
  { key: 'steam', name: '증기 기관', tier: 7, food: 1.25, speed: 1.3, mil: 1.1, req: ['windmill', 'steel', 'lens'], need: { peace: 60, partners: 3, towns: 8, pop: 80000 } },
  { key: 'runeengine', name: '룬 증기로', tier: 7, food: 1.15, mil: 1.2, research: 1.2, req: ['spiritbind', 'steel'], need: { magic: 5, partners: 2 } },
  { key: 'clockwork', name: '태엽 장치', tier: 7, research: 1.2, def: 1.1, req: ['lens', 'steel', 'scholars'], need: { peace: 50 } },
  { key: 'manalamp', name: '마나 등불', tier: 7, stab: 0.06, research: 1.1, req: ['spiritbind', 'printing'], need: { magic: 4, towns: 6 } },
];
export const TECH = Object.fromEntries(TECHS.map(t => [t.key, t]));
export const techTier = n => Math.max(-1, ...n.tech.map(k => TECH[k] ? TECH[k].tier : -1));
export const eraName = tier => tier < 0 ? '선사' : TECH_ERAS[Math.min(tier, TECH_ERAS.length - 1)] + ' 단계';  // 역사의 시대(ages.js)와 헷갈리지 않게 '단계'라 부른다
export const NEED_TEXT = { coast: '바닷가 도시', ore: '광석이 나는 산지', river: '큰 강', pop: '인구', towns: '도시', partners: '교역 상대', peace: '평화로 이어진 해', gov: '나라의 틀', magic: '아는 마법', spell: '특정 마법' };

export const GOV = {
  band: { name: '무리', rank: 0, ruler: '우두머리' },
  tribe: { name: '부족', rank: 1, ruler: '족장' },
  league: { name: '연맹', rank: 2, ruler: '맹주' },
  kingdom: { name: '왕국', rank: 3, ruler: '왕' },
  theocracy: { name: '신정국', rank: 3, ruler: '대사제' },
  magocracy: { name: '마탑국', rank: 3, ruler: '대마법사' },
  republic: { name: '공화국', rank: 3, ruler: '집정관' },
  empire: { name: '제국', rank: 4, ruler: '황제' },
};

export const ROLES = { ruler: '군주', general: '장군', mage: '마법사', sage: '현자', adventurer: '모험가', priest: '사제', seer: '예언자', hunter: '괴수 사냥꾼' };
export const HERO_TRAITS = ['용맹한', '교활한', '자비로운', '잔혹한', '탐욕스러운', '고결한', '광기 어린', '신중한', '호기심 많은', '야심 찬', '온화한', '고집 센'];
// 한 사람 안에 함께 있을 수 없는 성격
const CLASH = [['자비로운', '잔혹한'], ['온화한', '잔혹한'], ['고결한', '교활한'], ['고결한', '탐욕스러운'], ['고결한', '잔혹한'], ['자비로운', '탐욕스러운'], ['온화한', '광기 어린'], ['신중한', '광기 어린'], ['온화한', '고집 센'], ['신중한', '용맹한'], ['자비로운', '광기 어린']];
export const clashes = (a, b) => CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const GOOD = ['자비로운', '고결한', '온화한'], BAD = ['잔혹한', '교활한', '탐욕스러운'];
// 성격 두 가지: 서로 부딪히지 않고, 자란 나라의 성향을 닮는다 (lean: -1 악 ~ +1 선)
export function pickTraits(rng, lean = 0) {
  const w = t => t === '광기 어린' ? 0.3 : GOOD.includes(t) ? Math.max(0.1, 1 + lean * 2) : BAD.includes(t) ? Math.max(0.1, 1 - lean * 2) : 1;
  const out = [];
  for (let k = 0; k < 40 && out.length < 2; k++) {
    const t = rng.wpick(HERO_TRAITS, w);
    if (!out.includes(t) && !out.some(o => clashes(o, t))) out.push(t);
  }
  return out;
}
// 새 성격을 얹을 때, 부딪히는 옛 성격을 밀어낸다
export function addTrait(traits, t) {
  if (traits.includes(t)) return traits;
  const keep = traits.filter(o => !clashes(o, t));
  return [...keep.slice(0, 1), t];
}

export const TOWN_KINDS = [[100, '야영지'], [600, '마을'], [2500, '고을'], [9000, '도시'], [1e12, '대도시']];
export const townKind = p => TOWN_KINDS.find(k => p < k[0])[1];

export const COLORS_ADJ = ['붉은', '푸른', '흰', '검은', '금빛', '은빛', '잿빛', '초록', '보랏빛', '주황빛', '얼룩', '줄무늬', '점박이', '투명한', '빛나는', '갈색', '누런'];
