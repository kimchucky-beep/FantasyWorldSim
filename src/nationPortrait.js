// 백과용 묘사: 현재 기록을 읽을 뿐, 세계 상태나 난수를 바꾸지 않는다.
import { GOV, TECH } from './data.js';
import { BIOMES } from './planet.js';
import { spName } from './chron.js';

const rule = {
  band: '우두머리가 이끄는 무리다.',
  tribe: '족장이 이끄는 부족이다.',
  league: '맹주를 중심으로 여러 정착지가 모인 연맹이다.',
  kingdom: '왕이 다스리는 왕국이다.',
  theocracy: '대사제가 이끄는 신정국이다.',
  magocracy: '대마법사가 다스리는 마탑국이다.',
  republic: '집정관이 이끄는 공화국이다.',
  empire: '황제가 다스리는 제국이다.',
};
const surroundings = {
  ice: '만년설이 시야를 채운다', tundra: '낮은 풀과 얼어붙은 땅이 이어진다',
  taiga: '침엽수림이 짙게 펼쳐진다', steppe: '풀밭 너머로 시야가 멀리 트인다',
  forest: '나무가 빽빽한 온대림이 둘러싼다', desert: '메마른 사막이 펼쳐진다',
  savanna: '키 큰 풀 사이로 듬성듬성 나무가 보인다', jungle: '열대 우림의 짙은 녹음이 이어진다',
  shrub: '낮은 관목이 거친 땅을 덮는다', alpine: '가파른 산비탈이 치솟는다',
  swamp: '물과 뭍이 뒤섞인 습지가 넓게 펼쳐진다',
};
const knowhow = ['steam', 'runeengine', 'manalamp', 'compass', 'printing', 'castle', 'magetower', 'windmill', 'academy', 'aqueduct', 'navigation', 'iron', 'law', 'writing', 'farming', 'herding', 'boats', 'stone'];

export function nationPortrait(n, S, P, partners = []) {
  const rows = [];
  const add = (label, text) => rows.push({ label, text });
  const name = rule[n.gov] || (GOV[n.gov] ? GOV[n.gov].name + '이다.' : '');
  const ruler = n.ruler != null ? S.heroes?.[n.ruler] : null;
  const rulerLine = ruler?.name && GOV[n.gov] ? ' ' + GOV[n.gov].ruler + '의 이름은 ' + ruler.name + '.' : '';
  if (n.fallen != null) {
    if (GOV[n.gov]) add('남은 통치 기록', '국가의 마지막 체제 기록에는 ‘' + GOV[n.gov].name + '’으로 남아 있다.');
    const old = n.capital != null ? S.towns[n.capital] : null;
    if (old) add('옛 수도', old.name + (old.ruined != null ? '에는 폐허가 남아 있다.' : '에는 도시가 남아 있다.'));
    return rows;
  }
  const towns = (n.towns || []).map(id => S.towns[id]).filter(t => t && t.ruined == null && t.nation === n.id);
  const foreign = towns.filter(t => t.origNation != null && t.origNation !== n.id).length;
  const tech = new Set(n.tech || []);
  const chartered = towns.filter(t => t.workshopCharter?.nation === n.id && !t.workshopCharter.review).length;
  const faith = n.faith != null ? S.faiths?.[n.faith] : null;
  const { mercy = 0, tolerance = 0, honesty = 0 } = n.moral || {};
  const government = [];
  if (tech.has('law')) government.push('법전을 두고 다스린다.');
  if (mercy <= -0.35 && tolerance <= -0.25) government.push('다스리는 손길이 가혹하고, 다른 종족이나 믿음을 쉽게 받아들이지 않는 나라다.');
  else if (mercy <= -0.35) government.push('통치가 가혹한 편이다.');
  else if (tolerance <= -0.35) government.push('다른 종족이나 믿음이 자리 잡기 어려운 나라다.');
  else if (mercy >= 0.30 && tolerance >= 0.30) government.push('백성을 너그럽게 대하고 다른 종족과 믿음에도 열려 있다.');
  else if (mercy >= 0.35) government.push('백성의 어려움에 비교적 너그러운 통치다.');
  else if (tolerance >= 0.30) government.push('다른 종족과 믿음을 비교적 너그럽게 받아들인다.');
  else if (honesty <= -0.4) government.push('나라가 내거는 약속을 곧이곧대로 믿기는 어렵다.');
  if (chartered) government.push('일부 공방 도시에서는 조합이 시장의 일을 스스로 정한다.');
  if (faith?.name) government.push('‘' + faith.name + '’를 나라의 신앙으로 삼는다.');
  if (name) add('통치 체계', [name + rulerLine, ...government].join(' '));

  const strength = [];
  const walls = towns.filter(t => t.walls).length;
  const workshops = towns.some(t => {
    const shop = S.workshops?.[t.id];
    return shop?.nation === n.id && shop.formed != null && !shop.idle;
  });
  const busiest = partners.reduce((max, p) => Math.max(max, p.vol || 0), 0);
  const livelyTrade = busiest >= 8 || partners.filter(p => p.vol >= 4).length >= 3;
  if (foreign >= 2 && foreign >= towns.length * 0.4) strength.push('다른 나라의 옛 정착지를 여럿 편입하며 세력을 넓혀 왔다.');
  if (livelyTrade) strength.push('이웃 나라와의 교역이 활발하다.');
  else if (busiest >= 4) strength.push('이웃과 꾸준히 물자를 주고받는다.');
  if (workshops) strength.push('증기 공방 조합이 실제로 가동되는 나라다.');
  if (walls && (towns.length === 1 || walls >= towns.length / 2)) strength.push('곳곳에 성벽이 있어 병력을 모으고 버틸 거점이 있다.');
  else if (walls) strength.push('성벽을 갖춘 곳이 방어의 거점이 된다.');
  const known = knowhow.filter(k => tech.has(k)).slice(0, 2);
  if (known.length) strength.push('‘' + known.map(k => TECH[k].name).join('’ · ‘') + '’ 기술을 갖췄다.');
  if (strength.length) add('나라를 떠받치는 힘', strength.slice(0, 3).join(' '));

  const groups = new Map();
  for (const t of towns) if (t.sp != null && t.pop > 0) groups.set(t.sp, (groups.get(t.sp) || 0) + t.pop);
  const counted = [...groups].filter(([id]) => S.species[id]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const total = [...groups.values()].reduce((a, b) => a + b, 0);
  const hungry = towns.filter(t => t.hunger >= 0.08).length;
  const outlying = towns.filter(t => t.id !== n.capital && Number.isFinite(t.loyalty));
  const restive = outlying.filter(t => t.loyalty < 0.35).length;
  const people = [];
  if (counted.length) {
    const main = '‘' + spName(S.species[counted[0][0]]) + '’';
    people.push(counted[1] && counted[1][1] >= total * 0.08 ? '가장 흔히 만나는 종족은 ' + main + '이지만, ‘' + spName(S.species[counted[1][0]]) + '’ 주민이 많은 마을도 있다.' : '정착지에서는 ' + main + ' 주민을 가장 흔히 만난다.');
  }
  if (hungry && hungry >= towns.length * 0.5) people.push('먹을거리가 모자라는 것이 여러 고을의 공통된 걱정이다.');
  else if (hungry) people.push('먹을거리가 부족한 곳이 있어 고을마다 백성의 형편이 다르다.');
  else if (towns.some(t => Number.isFinite(t.hunger))) people.push('지금은 먹을거리 부족이 두드러지지 않는다.');
  if (restive && restive >= outlying.length * 0.4) people.push('수도 밖에서는 중앙의 통치에 마음을 주지 않는 곳이 흔하다.');
  else if (restive) people.push('일부 지방에서는 중앙에 대한 충성이 약하다.');
  if (n.wars?.length) people.push('나라는 아직 전쟁을 치르는 중이다.');
  if (people.length) add('백성들의 삶', people.join(' '));

  const cap = n.capital != null ? S.towns[n.capital] : null;
  if (cap?.ruined == null && cap?.nation === n.id) {
    const shop = S.workshops?.[cap.id];
    const liveShop = shop?.nation === n.id && shop.formed != null && !shop.idle;
    const place = P?.regions?.[cap.region];
    const biome = BIOMES[place?.biome]?.key;
    const near = surroundings[biome];
    const water = [place?.coast ? '바다를 낀 땅이다.' : '', place?.river > (P?.RIV?.river ?? Infinity) ? '근방에 큰 강이 흐른다.' : '', place?.lakes ? '근방에 호수가 있다.' : ''].filter(Boolean);
    const scene = ['수도의 이름은 ' + cap.name + '.'];
    scene.push(...water);
    if (near) scene.push(near + '.');
    if (cap.walls) scene.push('성벽이 수도의 윤곽을 이룬다.');
    if (liveShop) scene.push('증기 공방이 돌아가는 수도다.');
    if (cap.hunger >= 0.08 && cap.pop >= 9000) scene.push('사람이 빽빽이 모인 큰 도시지만 먹을거리는 모자란다.');
    else if (cap.hunger >= 0.08) scene.push('이곳에서도 먹을거리가 모자란다.');
    else if (cap.pop >= 9000) scene.push('사람의 기척이 끊이지 않는 큰 도시다.');
    else if (cap.pop < 600) scene.push('나라의 중심이라기엔 작고 조용한 정착지다.');
    else scene.push('수도이지만 도시의 규모는 소박하다.');
    add('수도의 풍경', scene.join(' '));
  }
  return rows;
}
