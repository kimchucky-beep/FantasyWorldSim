// 백과용 묘사: 현재 기록을 읽을 뿐, 세계 상태나 난수를 바꾸지 않는다.
import { GOV, TECH } from './data.js';
import { BIOMES } from './planet.js';
import { spName } from './chron.js';

const format = n => Math.round(n).toLocaleString('ko-KR');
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
  const institutions = [tech.has('law') ? '법전을 갖췄다.' : '', chartered ? '공방 조합이 자치권을 가진 도시가 ' + chartered + '곳 있다.' : '', faith?.name ? '‘' + faith.name + '’를 나라의 신앙으로 삼는다.' : ''].filter(Boolean);
  if (name) add('통치 체계', name + rulerLine + (institutions.length ? ' ' + institutions.join(' ') : ''));

  const strength = [];
  const walls = towns.filter(t => t.walls).length;
  const workshops = towns.filter(t => {
    const shop = S.workshops?.[t.id];
    return shop?.nation === n.id && shop.formed != null && !shop.idle;
  }).length;
  const activeTrade = partners.filter(p => p.vol >= 4).length;
  if (foreign >= 2 && foreign >= towns.length * 0.4) strength.push('다른 나라에서 세워진 정착지 ' + foreign + '곳이 이 나라에 속한다. 외부의 도시를 편입하며 세력을 넓힌 나라다.');
  if (workshops) strength.push('증기 공방 조합이 가동 중인 도시가 ' + workshops + '곳 있다.');
  if (activeTrade) strength.push('꾸준히 교역하는 나라가 ' + activeTrade + '곳이다.');
  if (walls) strength.push('성벽을 세운 정착지 ' + walls + '곳이 방어의 거점이다.');
  const known = knowhow.filter(k => tech.has(k)).slice(0, 2);
  if (known.length) strength.push(known.map(k => TECH[k].name).join(' · ') + ' 기술을 갖췄다.');
  if (strength.length) add('나라를 떠받치는 힘', strength.slice(0, 3).join(' '));

  const total = towns.reduce((sum, t) => sum + Math.max(0, t.pop || 0), 0);
  const groups = new Map();
  for (const t of towns) if (t.sp != null && t.pop > 0) groups.set(t.sp, (groups.get(t.sp) || 0) + t.pop);
  const counted = [...groups].filter(([id]) => S.species[id]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const names = counted.slice(0, 2).map(([id]) => '‘' + spName(S.species[id]) + '’').join(', ');
  const hungry = towns.filter(t => t.hunger >= 0.08).length;
  const restive = towns.filter(t => t.loyalty < 0.35).length;
  const people = [];
  if (total > 0) people.push(format(total) + '명이 ' + towns.length + '곳에 산다' + (names ? '. 인구가 가장 많은 정착지 종족은 ' + names + (counted.length === 1 ? '이다.' : ' 순이다.') : '.'));
  if (hungry) people.push('먹을거리가 부족한 정착지는 ' + hungry + '곳이다.');
  if (restive) people.push('중앙에 대한 충성이 낮은 정착지는 ' + restive + '곳이다.');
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
    if (cap.pop >= 9000) scene.push('이곳에만 ' + format(cap.pop) + '명이 사는 큰 도시다.');
    else if (cap.pop < 600) scene.push('수도라고는 해도 ' + format(cap.pop || 0) + '명이 사는 작은 정착지다.');
    else scene.push('수도에 사는 이는 ' + format(cap.pop) + '명이다.');
    if (cap.hunger >= 0.08) scene.push('이곳에서도 먹을거리가 모자란다.');
    add('수도의 풍경', scene.join(' '));
  }
  return rows;
}
