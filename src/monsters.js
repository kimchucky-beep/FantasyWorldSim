// 괴수 도감: 생김새와 습성, 그리고 괴수가 새로 생겨나는 길
import { G } from './state.js';
import { log, R, J, placeOf, locR } from './chron.js';
import { makeWord, josa } from './lang.js';
import { BI } from './planet.js';

// h: 사는 곳 (land 숲 산 사막 추위 늪 바다 동굴 폐허 하늘), p: 힘, d: 어울리는 불멸자 영역
export const BESTIARY = [
  { n: '불의 용', h: 'mountain', p: [24, 34], d: ['fire'], desc: '산만 한 몸에 붉은 비늘이 덮여 있다. 숨을 내쉬면 숲 하나가 재가 되고, 잠든 동안에는 금과 뼈 위에 똬리를 튼다.' },
  { n: '서리 용', h: 'cold', p: [24, 33], d: ['frost'], desc: '날개를 펴면 눈보라가 일고, 지나간 자리의 강물은 한여름에도 얼어붙는다. 눈동자는 깨진 얼음처럼 푸르다.' },
  { n: '뼈의 용', h: 'ruin', p: [22, 30], d: ['death'], desc: '살이 모두 썩어 떨어진 용의 뼈가 다시 일어선 것이다. 갈비뼈 사이로 바람이 울고, 그 소리를 들은 짐승들은 달아난다.' },
  { n: '심연의 뱀', h: 'sea', p: [22, 32], d: ['sea'], desc: '배 열 척을 이은 것보다 길다. 바다 밑에서 몸을 뒤채면 해안 마을까지 파도가 밀려온다.' },
  { n: '바다 거인', h: 'sea', p: [18, 26], d: ['sea'], desc: '허리까지 바다에 잠긴 채 걷는 거인. 머리칼은 해초이고, 배를 장난감처럼 집어 든다.' },
  { n: '크라켄', h: 'sea', p: [20, 30], d: ['sea', 'dark'], desc: '집채만 한 눈과 수십 개의 촉수를 가진 바다의 괴물. 안개 낀 날에만 수면 위로 촉수를 내민다.' },
  { n: '산을 먹는 벌레', h: 'mountain', p: [20, 28], d: ['earth'], desc: '돌을 갉아 먹으며 산속에 굴을 뚫는다. 그것이 지나간 산은 속이 비어 어느 날 무너져 내린다.' },
  { n: '돌 거인', h: 'mountain', p: [16, 24], d: ['earth', 'time'], desc: '움직이지 않으면 바위산과 구별할 수 없다. 백 년에 한 번 깨어나 골짜기를 건넌다.' },
  { n: '얼음 거인', h: 'cold', p: [16, 24], d: ['frost'], desc: '키가 성벽보다 크고, 숨결에 서리가 낀다. 겨울이 길어지는 해마다 산에서 내려온다.' },
  { n: '재의 거인', h: 'mountain', p: [18, 25], d: ['fire'], desc: '몸이 식은 용암으로 되어 있어 걸을 때마다 틈새로 붉은 빛이 샌다.' },
  { n: '폭풍 새', h: 'sky', p: [14, 22], d: ['sky'], desc: '날갯짓 한 번에 천둥이 친다. 폭풍 속에서만 모습을 드러내며, 지붕을 통째로 뜯어 간다.' },
  { n: '늑대들의 왕', h: 'forest', p: [12, 20], d: ['beast'], desc: '말만 한 몸집의 잿빛 늑대. 그것이 울면 온 숲의 늑대가 대답하고, 마을의 가축이 하룻밤에 사라진다.' },
  { n: '천 개의 이빨', h: 'land', p: [14, 21], d: ['beast', 'war'], desc: '입이 몸의 절반이다. 무엇이든 삼키고, 삼킨 것의 비명을 흉내 낸다.' },
  { n: '울부짖는 망령', h: 'ruin', p: [10, 18], d: ['death', 'dream'], desc: '전쟁터에서 묻히지 못한 이들의 울음이 모여 생긴 것. 밤마다 산 이의 이름을 부른다.' },
  { n: '그림자 짐승', h: 'forest', p: [12, 19], d: ['dark'], desc: '빛이 닿는 곳에서는 보이지 않는다. 등불이 꺼지는 순간 등 뒤에 서 있다.' },
  { n: '눈 없는 거미 여왕', h: 'cave', p: [16, 24], d: ['dark', 'death'], desc: '동굴 천장에 거꾸로 매달린 거대한 거미. 눈은 없지만 실 한 가닥의 떨림으로 모든 것을 안다.' },
  { n: '피의 황소', h: 'land', p: [12, 18], d: ['war'], desc: '뿔이 쇠처럼 검고 콧김이 붉다. 전쟁이 벌어지는 곳마다 어디선가 나타나 양쪽을 모두 짓밟는다.' },
  { n: '강철 히드라', h: 'swamp', p: [20, 28], d: ['war', 'life'], desc: '쇠비늘로 덮인 아홉 개의 머리. 하나를 베면 둘이 자란다는 말이 있다.' },
  { n: '천 개의 머리 히드라', h: 'swamp', p: [22, 30], d: ['life'], desc: '머리 수를 세다 포기한 이들만 살아 돌아왔다. 늪 전체가 그것의 몸이라는 이야기도 있다.' },
  { n: '악몽의 말', h: 'land', p: [10, 17], d: ['dream'], desc: '갈기가 연기처럼 흩날리는 검은 말. 그것을 본 이는 일곱 밤 동안 같은 꿈을 꾼다.' },
  { n: '시간을 삼키는 뱀', h: 'desert', p: [18, 26], d: ['time'], desc: '모래 속을 헤엄치는 긴 뱀. 그것에게 물린 이는 하룻밤 사이에 백 살이 늙는다.' },
  { n: '떨어진 별의 짐승', h: 'land', p: [16, 24], d: ['star'], desc: '하늘에서 떨어진 별의 조각이 짐승의 꼴이 된 것. 몸에서 차가운 빛이 나고, 밤에는 별을 그리워하며 운다.' },
  { n: '눈먼 태양 사자', h: 'desert', p: [16, 23], d: ['light'], desc: '해를 너무 오래 바라보다 눈이 먼 황금 사자. 갈기는 불처럼 뜨겁다.' },
  { n: '수수께끼의 스핑크스', h: 'desert', p: [14, 22], d: ['wisdom'], desc: '사람의 얼굴, 사자의 몸. 길목에 앉아 물음을 던지고, 답하지 못한 자를 삼킨다.' },
  { n: '운명을 먹는 뱀', h: 'cave', p: [16, 24], d: ['fate'], desc: '사람의 앞날을 실처럼 끊어 먹는다. 그것을 만난 영웅은 예언에서 이름이 지워진다.' },
  { n: '노래하는 세이렌', h: 'sea', p: [10, 17], d: ['song', 'sea'], desc: '바위 위에서 부르는 노래가 뱃사람들을 바다 밑으로 이끈다. 노래가 멎으면 그 바다는 고요하다.' },
  { n: '숲의 분노', h: 'forest', p: [14, 22], d: ['wild'], desc: '나무를 함부로 벤 자들에게 깨어나는 숲 자체. 가지가 팔이 되고 뿌리가 발이 된다.' },
  { n: '바실리스크', h: 'desert', p: [14, 20], d: ['death', 'dark'], desc: '닭의 볏을 단 뱀. 눈이 마주친 것은 돌이 된다. 그 굴 앞에는 돌이 된 짐승들이 늘어서 있다.' },
  { n: '맨티코어', h: 'land', p: [15, 22], d: ['beast', 'war'], desc: '사자의 몸, 사람 비슷한 얼굴, 독침이 달린 전갈의 꼬리. 웃는 듯한 울음소리를 낸다.' },
  { n: '그리핀', h: 'mountain', p: [12, 19], d: ['sky', 'beast'], desc: '독수리의 머리와 사자의 몸. 높은 벼랑에 둥지를 틀고, 금빛으로 빛나는 것은 무엇이든 물어 간다.' },
  { n: '와이번', h: 'mountain', p: [12, 18], d: ['fire', 'sky'], desc: '두 발과 박쥐 날개를 가진 작은 용. 무리를 지어 가축을 채어 간다.' },
  { n: '트롤 왕', h: 'mountain', p: [12, 19], d: ['earth'], desc: '햇빛을 받으면 돌이 된다지만, 그것은 늘 구름 낀 날에만 다리 밑에서 나온다.' },
  { n: '오우거 족장', h: 'forest', p: [11, 17], d: ['beast'], desc: '사람을 통째로 굽는 냄새가 그 동굴에서 늘 난다. 어리석지만 힘은 소 열 마리다.' },
  { n: '늪의 마녀 두꺼비', h: 'swamp', p: [9, 15], d: ['dark', 'life'], desc: '오두막만 한 두꺼비. 혀를 뻗어 지나가는 이를 낚아채고, 저주의 말을 개굴거린다.' },
  { n: '진흙 골렘', h: 'swamp', p: [12, 18], d: ['earth'], desc: '누군가 오래전 빚다 버린 것. 명령을 잊은 채 늪을 맴돌며 길 가는 이를 짓누른다.' },
  { n: '불타는 해골 기사', h: 'ruin', p: [13, 19], d: ['death', 'war'], desc: '무너진 성에 아직도 문지기로 서 있는 갑옷. 그 안에는 불타는 뼈만 남았다.' },
  { n: '흡혈 박쥐 떼의 어미', h: 'cave', p: [10, 16], d: ['dark'], desc: '날개를 펴면 동굴 입구를 가린다. 밤마다 새끼들을 이끌고 마을의 피를 마시러 나온다.' },
  { n: '모래 벌레', h: 'desert', p: [18, 26], d: ['fire', 'earth'], desc: '사막 밑을 헤엄치는 거대한 벌레. 발소리를 들으면 모래와 함께 대상을 통째로 삼킨다.' },
  { n: '전갈 군주', h: 'desert', p: [12, 18], d: ['war', 'fire'], desc: '수레만 한 전갈. 꼬리의 독은 쇠도 녹인다.' },
  { n: '눈보라 늑대 떼의 어미', h: 'cold', p: [11, 17], d: ['frost', 'beast'], desc: '흰 털 속에 얼음 결정이 박혀 있다. 그 무리가 지나간 마을에는 발자국만 남는다.' },
  { n: '얼음 벌레', h: 'cold', p: [12, 18], d: ['frost'], desc: '빙하 속을 기어 다니며 얼음을 먹는다. 그것이 지나간 빙하는 갈라져 무너진다.' },
  { n: '설인', h: 'cold', p: [10, 16], d: ['frost', 'beast'], desc: '눈 속에서 하얀 털로 숨는다. 발자국은 사람보다 세 배 크다.' },
  { n: '타오르는 새', h: 'sky', p: [12, 18], d: ['fire', 'light'], desc: '깃털마다 불꽃이 붙어 있다. 그것이 날아간 들판은 불타고, 재 속에서 새로 피어난다.' },
  { n: '하늘 고래', h: 'sky', p: [14, 22], d: ['sky', 'dream'], desc: '구름 사이를 헤엄치는 고래. 그림자가 지나가면 대낮에도 어두워진다.' },
  { n: '산호 거북 괴물', h: 'sea', p: [14, 20], d: ['sea', 'time'], desc: '등에 산호초가 자란 거북. 섬인 줄 알고 내린 뱃사람들과 함께 잠수한다.' },
  { n: '깊은 바다의 눈', h: 'sea', p: [18, 26], d: ['sea', 'dark'], desc: '바다 밑에서 떠오르는 거대한 눈 하나. 그것과 눈이 마주친 배는 돌아오지 못했다.' },
  { n: '해골 배', h: 'sea', p: [12, 18], d: ['death', 'sea'], desc: '선원이 모두 뼈가 된 채 바다를 떠도는 배. 안개 속에서 종소리가 들리면 그것이 가까이 있다.' },
  { n: '굴의 왕 두더지', h: 'cave', p: [10, 15], d: ['earth'], desc: '마을 밑으로 굴을 뚫어 집을 무너뜨린다. 쇠 냄새를 좋아한다.' },
  { n: '수정 골렘', h: 'cave', p: [14, 20], d: ['earth', 'star'], desc: '동굴 수정이 엉겨 만들어진 몸. 빛을 받으면 무지갯빛으로 눈이 멀 만큼 빛난다.' },
  { n: '동굴 용', h: 'cave', p: [20, 28], d: ['earth', 'dark'], desc: '빛을 본 적 없는 창백한 용. 눈은 퇴화했지만 냄새로 금과 피를 찾는다.' },
  { n: '그림자 거미 무리', h: 'cave', p: [10, 16], d: ['dark'], desc: '하나하나는 개만 하지만 수백이 함께 움직인다. 지나간 자리는 거미줄로 하얗다.' },
  { n: '썩은 숲의 군주', h: 'forest', p: [14, 21], d: ['death', 'wild'], desc: '병든 나무들이 엉겨 일어선 것. 그것이 걷는 길의 풀은 검게 시든다.' },
  { n: '거대 멧돼지', h: 'forest', p: [9, 14], d: ['beast'], desc: '엄니가 창만 하다. 밭을 갈아엎고, 사냥꾼의 화살은 가죽에 튕겨 나간다.' },
  { n: '사람을 흉내 내는 것', h: 'forest', p: [10, 16], d: ['dream', 'dark'], desc: '아는 이의 목소리로 숲속에서 부른다. 대답한 이는 다시 돌아오지 않았다.' },
  { n: '키메라', h: 'land', p: [16, 23], d: ['life', 'fire'], desc: '사자와 염소와 뱀의 머리가 한 몸에 붙어 있다. 셋이 서로 다투느라 쉬지 않는다.' },
  { n: '미노타우로스', h: 'ruin', p: [12, 18], d: ['war', 'beast'], desc: '황소 머리의 거인. 무너진 미로 같은 폐허를 제 집으로 삼는다.' },
  { n: '하르피아 무리', h: 'mountain', p: [8, 14], d: ['sky'], desc: '여자의 얼굴에 독수리의 몸. 먹을 것을 훔치고, 남은 것은 더럽힌다.' },
  { n: '레비아탄', h: 'sea', p: [28, 38], d: ['sea'], desc: '바다 자체가 몸을 가진 것 같다. 숨을 쉬면 섬 하나가 물속에 잠긴다.' },
  { n: '베헤모스', h: 'land', p: [26, 36], d: ['earth', 'life'], desc: '언덕만 한 짐승. 그것이 물을 마시면 강의 수위가 내려간다.' },
  { n: '잠든 고대 거신', h: 'mountain', p: [30, 40], d: ['time', 'earth'], desc: '산맥 하나가 사실은 잠든 거신의 등이라는 이야기가 있다. 깨어나는 날 땅이 갈라진다.' },
  { n: '역병 쥐 왕', h: 'ruin', p: [8, 14], d: ['death'], desc: '꼬리가 서로 엉킨 쥐 수십 마리가 하나처럼 움직인다. 그것이 지나간 마을에는 병이 돈다.' },
  { n: '피를 마시는 귀족', h: 'ruin', p: [12, 18], d: ['dark', 'death'], desc: '폐허가 된 성에 홀로 사는 창백한 이. 해가 진 뒤에만 손님을 맞는다.' },
  { n: '도깨비불 무리', h: 'swamp', p: [6, 11], d: ['dream'], desc: '늪 위를 떠도는 푸른 불빛들. 따라간 이는 깊은 물에 빠진다.' },
  { n: '물귀신', h: 'swamp', p: [8, 13], d: ['death', 'sea'], desc: '물가에서 다리를 붙잡아 끌어당긴다. 젖은 머리칼만 보인다.' },
  { n: '천둥 들소', h: 'land', p: [10, 15], d: ['sky', 'beast'], desc: '달리면 땅이 울리고 하늘에서 번개가 따라 친다.' },
  { n: '검은 개', h: 'ruin', p: [7, 12], d: ['death'], desc: '갈림길에서 마주치면 그해 안에 누군가 죽는다는 붉은 눈의 개.' },
  { n: '거울 속의 것', h: 'ruin', p: [10, 16], d: ['dream', 'dark'], desc: '거울 너머에서 이쪽을 본다. 거울을 깨도 다른 거울에 다시 나타난다.' },
  { n: '흙먼지 회오리 정령', h: 'desert', p: [9, 14], d: ['sky'], desc: '모래바람이 정신을 얻은 것. 대상 행렬을 하늘 높이 들어 올렸다가 떨어뜨린다.' },
  { n: '불도마뱀 군주', h: 'mountain', p: [11, 17], d: ['fire'], desc: '화산 구멍 속에서 산다. 등에서 늘 연기가 피어오른다.' },
  { n: '리치', h: 'ruin', p: [20, 30], d: ['death', 'dark'], desc: '죽음을 피하려 제 영혼을 상자에 가둔 옛 마법사. 살은 오래전에 썩었지만 눈구멍의 푸른 불은 꺼지지 않는다. 그 상자를 부수지 않는 한 몇 번이고 되살아난다.' },
  { n: '고르곤', h: 'ruin', p: [15, 22], d: ['death', 'fate'], desc: '머리칼 대신 살아 있는 뱀이 꿈틀대는 여인. 그 눈을 마주한 이는 그 자리에서 돌이 된다. 그 굴 앞에는 놀란 얼굴의 석상이 늘어서 있다.' },
  { n: '켈피', h: 'swamp', p: [9, 15], d: ['sea', 'dream'], desc: '물가에 나타나는 아름다운 검은 말. 올라탄 이는 내리지 못하고, 말은 그대로 물속 깊이 들어간다. 갈기에서 늘 물이 떨어진다.' },
  { n: '밴시', h: 'ruin', p: [8, 14], d: ['death', 'song'], desc: '머리를 풀어헤친 창백한 여인의 넋. 그 곡소리가 들린 집에서는 머지않아 누군가 죽는다.' },
  { n: '웬디고', h: 'cold', p: [13, 20], d: ['frost', 'beast'], desc: '굶주림이 사람의 몸을 비틀어 만든 것. 사슴뿔이 돋은 해골 같은 얼굴로 눈보라 속을 헤매며, 먹을수록 더 배고파진다.' },
  { n: '이끼 거인', h: 'forest', p: [12, 18], d: ['wild', 'time'], desc: '수백 년 동안 앉아 있어 몸 위로 숲이 자랐다. 일어서면 숲이 같이 일어선다.' },
];
export const VARIANTS = [
  { a: '늙은', p: 3, desc: '셀 수 없이 오래 살아 비늘 사이로 이끼가 자랐다.' },
  { a: '눈먼', p: -1, desc: '두 눈을 잃었지만 소리로 사냥한다.' },
  { a: '붉은', p: 1, desc: '몸빛이 피처럼 붉다.' },
  { a: '하얀', p: 0, desc: '눈처럼 하얀 몸은 달밤에 빛난다.' },
  { a: '굶주린', p: 1, desc: '늘 굶주려 있어 아무것도 가리지 않는다.' },
  { a: '쌍두', p: 2, desc: '머리가 둘이라 잠들 때도 한쪽은 깨어 있다.' },
  { a: '저주받은', p: 2, desc: '몸에 새겨진 검은 문양에서 누군가의 원한이 흘러나온다.' },
  { a: '날개 달린', p: 2, desc: '어울리지 않는 커다란 날개가 등에 돋아 있다.' },
];
const ByName = Object.fromEntries(BESTIARY.map(b => [b.n, b]));
export const bestiaryCount = () => BESTIARY.length * (VARIANTS.length + 1);

function regionHabitat(r) {
  if (!r.land) return 'sea';
  if (r.elev > 0.4) return 'mountain';
  if (r.temp < -2) return 'cold';
  if (r.biome === BI.desert || r.biome === BI.shrub) return 'desert';
  if (r.biome === BI.swamp) return 'swamp';
  if (r.biome === BI.forest || r.biome === BI.jungle || r.biome === BI.taiga) return 'forest';
  return 'land';
}
const fits = (tpl, hab) => tpl.h === hab || tpl.h === 'land' && hab !== 'sea' || tpl.h === 'sky' && hab !== 'sea' || tpl.h === 'cave' && hab === 'mountain';

export function makeMonster(o, rng) {
  const S = G.S, P = G.P;
  const r = P.regions[o.region];
  const hab = o.hab || regionHabitat(r);
  let pool = BESTIARY.filter(t => fits(t, hab) && (!o.domain || t.d.includes(o.domain)) && (!o.only || o.only.includes(t.h)));
  if (!pool.length) pool = BESTIARY.filter(t => fits(t, hab));
  if (!pool.length) pool = BESTIARY;
  // 전설급(힘 25 이상)은 드물게, 그다음(20 이상)도 조금 덜 나온다
  const rarity = t => t.p[0] >= 25 ? 0.35 : t.p[0] >= 20 ? 0.7 : 1;
  const tpl = o.title ? (ByName[o.title] || rng.wpick(pool, rarity)) : rng.wpick(pool, rarity);
  const v = rng.chance(o.variant ?? 0.35) ? rng.pick(VARIANTS) : null;
  const title = v ? `${v.a} ${tpl.n}` : tpl.n;
  const nm = makeWord(S.langs[o.lang ?? 0], rng, rng.int(2, 3));
  const b = {
    id: S.beasts.length, name: `${nm}, ${title}`, title, kind: tpl.n, desc: tpl.desc + (v ? ' ' + v.desc : ''), habitat: tpl.h,
    power: rng.range(tpl.p[0], tpl.p[1]) + (v ? v.p : 0), region: o.region, lair: o.region, x: r.x, y: r.y,
    alive: true, dormant: !!o.dormant, born: S.year, creator: o.creator || { t: 'wild' }, kills: 0, sea: !r.land, origin: o.origin || 'wild',
  };
  S.beasts.push(b);
  return b;
}

// ── 괴수가 새로 생겨나는 길 (해마다) ──
export function monstersYear(rng) {
  const S = G.S, P = G.P;
  const alive = S.beasts.filter(b => b.alive).length;
  if (alive >= 120) return;
  // 1. 사람 손이 닿지 않는 황야에서
  // 바다는 넓고 사람이 닿지 않아, 땅을 고르듯 고르면 문명이 땅을 채울수록 바다 괴수만 남는다.
  // 그래서 바다에서 날 몫을 따로 정하고(다섯에 하나 꼴), 살아 있는 괴수의 4분의 1을 넘으면 바다에서는 더 나지 않는다.
  const seaAlive = S.beasts.filter(b => b.alive && b.sea).length;
  for (let k = rng.poisson(alive < 100 ? 1.3 : 0.3); k > 0; k--) {
    const wantSea = rng.chance(0.2) && seaAlive < Math.max(6, alive * 0.25);
    const wild = P.regions.filter(r => S.owner[r.id] < 0 && (wantSea ? !r.land : r.land));
    if (wild.length) {
      const r = rng.pick(wild);
      const b = makeMonster({ region: r.id, origin: 'wild' }, rng);
      log('nature', b.power >= 20 ? 2 : 1, `${placeOf(r.id)}의 깊은 곳에서 ${J(R.b(b), '이')} 나타났다. ${b.desc}`, locR(r.id));
    }
  }
  // 1-2. 두려운 신비 둘레에 괴수가 꼬인다
  for (const s of S.sites) {
    if (!s.mystery || !G.hooks.siteInfo) continue;
    const e = G.hooks.siteInfo(s)?.eff; if (!e || !e.dread || !rng.chance(0.004 * e.dread)) continue;
    const b = makeMonster({ region: s.region, origin: 'dread' }, rng);
    log('nature', 1, `${R.x(s)}의 기운에 이끌려 ${J(R.b(b), '이')} 그 둘레에 자리 잡았다.`, { x: s.x, y: s.y });
  }
  // 2. 거대한 육식 짐승 무리에서 괴물 같은 개체가 태어난다
  if (rng.chance(0.025)) {
    const apex = S.species.filter(s => s.extinct == null && !s.sentient && s.diet === 'hunter' && s.size > 0.6 && s.range > 0);
    if (apex.length) {
      const sp = rng.pick(apex);
      const regs = []; S.pops.forEach((p, i) => { if (p[sp.id] != null) regs.push(i); });
      const rid = rng.pick(regs), r = P.regions[rid];
      const b = { id: S.beasts.length, name: `${makeWord(S.langs[0], rng, 2)}, 거대한 ${sp.names[0]?.name || sp.label}`, title: `거대한 ${sp.label}`, kind: sp.label, desc: `${sp.label} 무리에서 태어났지만, 몸집이 어미의 열 배였다. 무리마저 그것을 두려워해 흩어졌다.`, habitat: sp.habitat === 'sea' ? 'sea' : 'land', power: rng.range(10, 18) + sp.size * 6, region: rid, lair: rid, x: r.x, y: r.y, alive: true, dormant: false, born: S.year, creator: { t: 's', id: sp.id }, kills: 0, sea: !r.land, origin: 'species' };
      S.beasts.push(b);
      log('life', 2, `${R.s(sp)} 무리에서 괴물 같은 개체 ${J(R.b(b), '이')} 태어났다. ${b.desc}`, locR(rid));
    }
  }
  // 3. 큰 전쟁터에는 망령이 일어난다
  const wl = S.warlog || [];
  for (const w of wl) {
    if (w.end !== S.year || w.battles < 10 || !rng.chance(0.35)) continue;
    const n = S.nations[w.b]; const t = S.towns[n.capital] || S.towns[S.nations[w.a].capital];
    if (!t) continue;
    const b = makeMonster({ region: t.region, hab: 'ruin', only: ['ruin'], origin: 'war' }, rng);
    log('myth', 2, `${w.battles}번의 싸움이 남긴 원한이 ${placeOf(t.region)}에 고여, ${J(R.b(b), '이')} 일어났다. ${b.desc}`, locR(t.region));
  }
  // 4. 폐허가 된 도시에서
  if (rng.chance(0.02)) {
    const ruins = S.towns.filter(t => t.ruined != null && !t.abandoned && S.year - t.ruined > 30 && G.townAtRegion[t.region] == null);
    if (ruins.length) {
      const t = rng.pick(ruins);
      const b = makeMonster({ region: t.region, hab: 'ruin', only: ['ruin'], origin: 'ruin' }, rng);
      log('nature', 2, `잿더미가 된 ${R.t(t)}의 폐허에 ${J(R.b(b), '이')} 둥지를 틀었다. ${b.desc}`, { x: t.x, y: t.y });
    }
  }
}

// 강림의 시대: 불멸자들이 세상을 빚는 동안 황야에도 괴수가 깨어난다
export function monstersAncient(rng) {
  const S = G.S, P = G.P;
  if (S.beasts.filter(b => b.alive).length >= 90) return;
  for (let k = rng.int(4, 9); k > 0; k--) {
    const r = rng.pick(P.regions.filter(r => r.land || rng.chance(0.2)));
    makeMonster({ region: r.id, origin: 'ancient', dormant: rng.chance(0.3) }, rng);
  }
}

// 마법이 빗나가 괴물이 태어난다
export function miscastMonster(h, rid, rng) {
  const b = makeMonster({ region: rid, origin: 'magic', creator: { t: 'h', id: h.id }, variant: 0.8 }, rng);
  log('magic', 3, `${R.h(h)}의 마법이 빗나갔다. 빚으려던 생명 대신 ${J(R.b(b), '이')} 태어나 그의 손을 벗어났다. ${b.desc}`, locR(rid));
  return b;
}
