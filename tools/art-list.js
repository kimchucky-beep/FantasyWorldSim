// 소스의 도감 정의로부터 미술 자산 목록을 다시 만듭니다. 시뮬레이션 상태는 읽거나 변경하지 않습니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BESTIARY } from '../src/monsters.js';
import { KINDS, RISE } from '../src/hordes.js';
import { DOMAINS, ROLES } from '../src/data.js';
import { ARCH } from '../src/races.js';
import { ITEM_KINDS, BOONS } from '../src/treasure.js';
import { MYST_INFO, SHRINE_DESC, SANCTUM_DESC } from '../src/mysteries.js';
import { DRAGON_KINDS } from '../src/dragons.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const art = path.join(root, 'art');
const prompts = [];
const slugMap = {};
const used = new Set();
function slug(name) {
  return [...name.normalize('NFC')].map(c => /[a-z0-9]/i.test(c) ? c.toLowerCase() : /\s/.test(c) ? '-' : `u${c.codePointAt(0).toString(16)}`).join('').replace(/-+/g, '-');
}
function add(group, name, desc, more = {}, key = slug(name)) {
  const file = `art/${group}/${key}.webp`;
  if (used.has(file)) throw new Error(`중복 자산: ${file}`);
  used.add(file);
  prompts.push({ group, key, name, desc, ...more, file });
  (slugMap[group] ||= {})[name] = key;
}

for (const b of BESTIARY) add('beasts', b.n, b.desc, { habitat: b.h });
add('beasts', '거대한 짐승', '자연의 짐승 무리에서 태어난 거대한 야수. 야생 동물의 흔적이 남은 압도적인 몸집.', {}, 'species-born');
add('beasts', '타락한 권속', '타락한 불멸자의 권속이 괴수로 변한 형상. 신적인 잔광과 무너진 날개, 검은 기운.', {}, 'fallen-immortal');
add('beasts', '전쟁터의 망령', '묻히지 못한 전쟁터의 원혼이 모여 생긴 안개 같은 괴수. 오래된 갑옷과 흐린 얼굴.', { habitat: 'ruin' }, 'battlefield-wraith');
for (const h of KINDS) add('hordes', h.n, `${h.desc} 한 마리가 아니라 서넛 이상이 함께 보이는 무리.`, { habitat: h.h, alignment: h.al });
for (const d of DOMAINS) add('immortals', d.name, `${d.titles.join(', ')}. ${d.concepts.join(', ')}의 영역. 얼굴을 또렷이 드러내지 않는 신적인 형상.`, {}, d.key);
add('creator', '세상을 지은 이', '형체를 짐작할 수 없는 빛과 원. 여러 겹의 빛나는 동심원 한가운데 세계를 낳는 빛.', {}, 'creator');
for (const [key, a] of Object.entries(ARCH)) add('heroes', a.name, `${a.lands}에 사는 지적 종족의 실루엣 위주 흉상. ${a.skill}. ${a.looks}.`, {}, key);
for (const [kind, rise] of Object.entries(RISE)) {
  const source = KINDS.find(k => k.n === kind);
  if (!source) throw new Error(`몬스터 겨레 설명 없음: ${kind}`);
  add('heroes', rise.race, `${source.desc} ${rise.way}. 괴수가 아닌 이 겨레의 사람을 가슴 위 흉상으로.`, { habitat: source.h, alignment: source.al });
}
for (const item of ITEM_KINDS) add('items', item.kind, `${item.kind} 형태의 고대 판타지 보물. ${item.boons.map(k => BOONS[k]?.say).filter(Boolean).slice(0, 3).join(' ')}`);
for (const [name, info] of Object.entries(MYST_INFO)) add('mysteries', name, info.desc);
for (const [name, desc] of Object.entries(SHRINE_DESC)) add('shrines', name, desc);
for (const d of DOMAINS) add('sanctums', `${d.name}의 은거처`, `${SANCTUM_DESC} ${d.name}의 영역(${d.concepts.join(', ')})과 ${d.site}의 풍경을 품은 닿을 수 없는 장소.`, {}, d.key);
for (const [from, k] of Object.entries(DRAGON_KINDS)) add('dragons', `${k.name}의 드래곤`, `${k.look}. 숨결은 ${k.breath}. 비늘은 ${k.scales}. 다른 세계에서 건너온 존재로, 이 세계의 「${DOMAINS.find(d => d.key === from).name}」 불멸자와 정반대의 속성을 지녔다. 머리와 목, 어깨까지 보이는 초상.`, { color: k.color }, from);
// 지도와 도감에 쓰는 전신 아이콘: 18종이 같은 자세·구도, 투명 배경
for (const [from, k] of Object.entries(DRAGON_KINDS)) add('dragons', `${k.name}의 드래곤 전신 아이콘`, `${k.look}. 뒷다리로 앉아 앞다리로 땅을 짚고, 한쪽 날개를 활짝 편 전신. 왼쪽을 향한 측면. 투명 배경. 18종이 모두 같은 자세와 구도.`, { color: k.color, icon: true }, `icon-${from}`);
add('sky', '별이 흩뿌려진 밤하늘', '두 해와 세 달이 있는 세계의 깊고 어두운 밤하늘. 작고 섬세한 별빛이 흩뿌려져 있다.', {}, 'night');
add('sky', '태양 표면 질감', '태양의 격렬한 표면과 불꽃 같은 입자. 색을 덧입히기 쉬운 회색조 질감.', {}, 'sun-texture');
add('sky', '달 표면 질감', '달의 분화구와 오래된 암석 무늬. 색을 덧입히기 쉬운 회색조 질감.', {}, 'moon-texture');

fs.mkdirSync(art, { recursive: true });
fs.writeFileSync(path.join(art, 'prompts.json'), JSON.stringify(prompts, null, 2) + '\n');
fs.writeFileSync(path.join(art, 'slug-map.json'), JSON.stringify(slugMap, null, 2) + '\n');
console.log(`${prompts.length}개 자산 목록 → art/prompts.json`);
