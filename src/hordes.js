// 몬스터 무리: 고블린·오크·트롤 같은 무리 짓는 몬스터들이 부락과 세력을 이루고, 약탈하고, 쫓겨나고, 사라진다.
// 선악 성향이 있어 악한 무리는 마을을 덮치고, 선한 무리는 이웃 나라와 벗이 되어 악한 무리와 싸운다.
// 아직 세상에 머무는 불멸자와 권속, 타락한 권속, 큰 괴수가 무리를 빚거나 부하로 거느린다.
// 은거한 불멸자는 무리를 부리지 않는다: 주인이 은거하면 무리는 풀려난다.
import { G } from './state.js';
import { log, R, J, placeOf, locR } from './chron.js';
import { makeWord, josa } from './lang.js';
import { BI } from './planet.js';
import { GOV } from './data.js';
import { bfs, milPower, atWar, foundNation, foundTown, computeTerritory } from './civ.js';
import { makeSpecies } from './life.js';
import { makeLanguage, nameFrom } from './lang.js';
import { customsOf } from './races.js';
import { itemBattle } from './treasure.js';
import { epochMod } from './epochs.js';
import { eligibleHordeHero, hordeHeroAct, advanceHordeHero, finishHordeHero } from './hordeHeroes.js';

// h: 사는 곳, al: 선악(-1 악 ~ +1 선), str: 전사 하나의 힘, br: 불어나는 빠르기, d: 어울리는 불멸자 영역
export const KINDS = [
  { n: '고블린', h: ['forest', 'mountain', 'cave', 'land'], al: -0.5, str: 0.6, br: 0.09, d: ['dark', 'war'], desc: '무릎까지 오는 키에 귀가 뾰족한 초록 피부의 무리. 혼자서는 겁이 많지만, 떼를 지으면 무엇이든 훔치고 불태운다.' },
  { n: '홉고블린', h: ['mountain', 'land'], al: -0.4, str: 1.0, br: 0.06, d: ['war'], desc: '고블린보다 크고 규율이 엄하다. 줄을 맞춰 행군하고, 쇠를 다룰 줄 안다.' },
  { n: '오크', h: ['mountain', 'land', 'forest'], al: -0.6, str: 1.3, br: 0.07, d: ['war', 'dark', 'fire'], desc: '잿빛 피부에 아래 엄니가 솟았다. 싸움을 노래로 삼고, 전리품을 쌓아 족장의 자리를 다툰다.' },
  { n: '트롤', h: ['mountain', 'cave', 'cold'], al: -0.5, str: 2.6, br: 0.025, d: ['earth', 'dark'], desc: '바위 같은 살갗을 가진 거구. 베인 살이 다시 돋으며, 햇빛 아래에서는 몸이 굳는다.' },
  { n: '오우거', h: ['forest', 'mountain', 'swamp'], al: -0.6, str: 2.8, br: 0.02, d: ['beast'], desc: '사람 둘을 포갠 만 한 키. 어리석지만 배고픔은 끝이 없어, 가축과 사람을 가리지 않는다.' },
  { n: '코볼트', h: ['cave', 'mountain'], al: -0.2, str: 0.5, br: 0.1, d: ['earth', 'fire'], desc: '비늘 덮인 개 머리의 작은 족속. 굴을 파고 함정을 놓는 솜씨가 뛰어나며, 용을 섬기기를 좋아한다.' },
  { n: '하이에나 인간', h: ['desert', 'land'], al: -0.7, str: 1.1, br: 0.08, d: ['beast', 'death'], desc: '얼룩진 털과 하이에나 머리. 웃음 같은 울음소리를 내며 약한 것부터 물어뜯는다.' },
  { n: '도마뱀 인간', h: ['swamp', 'land'], al: 0, str: 1.1, br: 0.05, d: ['life', 'sea'], desc: '늪에 사는 비늘 족속. 차갑고 셈이 밝아, 자기 늪을 건드리지 않는 한 누구와도 다투지 않는다.' },
  { n: '개구리 인간', h: ['swamp'], al: -0.1, str: 0.7, br: 0.09, d: ['life', 'dream'], desc: '부풀어 오르는 목주머니로 노래하듯 운다. 비 오는 밤이면 늪 밖까지 몰려나온다.' },
  { n: '상어 인간', h: ['sea'], al: -0.6, str: 1.4, br: 0.05, d: ['sea', 'war'], desc: '바다 밑에서 올라오는 날카로운 이빨의 족속. 피 냄새를 맡으면 바닷가 마을을 덮친다.' },
  { n: '인어 무리', h: ['sea'], al: 0.3, str: 0.9, br: 0.03, d: ['sea', 'song'], desc: '물고기 꼬리에 사람의 몸. 산호 사이에 부락을 짓고, 난파한 이들을 이따금 바닷가로 밀어 보낸다.' },
  { n: '하피', h: ['mountain', 'sky'], al: -0.5, str: 0.8, br: 0.06, d: ['sky'], desc: '여자의 얼굴에 맹금의 발톱. 벼랑 둥지에서 내려와 먹을 것을 채어 가고, 남은 것은 더럽힌다.' },
  { n: '켄타우로스', h: ['land'], al: 0.4, str: 1.6, br: 0.03, d: ['beast', 'star', 'wild'], desc: '허리 위는 사람, 아래는 말. 넓은 들을 달리며 별을 읽고 활을 쏜다. 자유를 해치는 자를 가장 미워한다.' },
  { n: '사티로스', h: ['forest'], al: 0.1, str: 0.7, br: 0.05, d: ['song', 'wild'], desc: '염소의 다리와 뿔. 피리와 술과 춤을 사랑해, 그들이 머무는 숲에서는 밤새 노랫소리가 난다.' },
  { n: '숲 요정 무리', h: ['forest'], al: 0.6, str: 0.5, br: 0.03, d: ['wild', 'light', 'dream'], desc: '손바닥만 한 빛나는 날개의 족속. 길 잃은 이를 숲 밖으로 이끌기도, 나무를 해친 이를 영영 헤매게 하기도 한다.' },
  { n: '나무 수호자', h: ['forest'], al: 0.5, str: 3.0, br: 0.008, d: ['wild', 'time'], desc: '오래된 나무가 걸어 다니게 된 것. 아주 느리게 말하고 아주 오래 기억한다. 숲을 베는 자에게 분노하면 산도 무너뜨린다.' },
  { n: '그림자 요정', h: ['cave', 'forest'], al: -0.4, str: 1.2, br: 0.03, d: ['dark', 'dream'], desc: '빛을 버리고 땅 밑으로 숨어든 요정의 한 갈래. 하얀 머리칼과 잿빛 피부로, 독과 거미를 부린다.' },
  { n: '거미 족', h: ['cave', 'forest'], al: -0.6, str: 1.5, br: 0.04, d: ['dark', 'death'], desc: '사람의 윗몸에 거미의 다리. 동굴마다 실을 쳐 왕국을 엮고, 잡힌 이는 고치 속에서 오래 잠든다.' },
  { n: '뱀 인간', h: ['desert', 'swamp', 'land'], al: -0.3, str: 1.3, br: 0.03, d: ['wisdom', 'time', 'dark'], desc: '뱀의 꼬리와 사람의 팔. 옛 주문을 기억하고, 무너진 신전에 모여 잊힌 신을 섬긴다.' },
  { n: '미노타우로스 무리', h: ['mountain', 'land'], al: -0.4, str: 2.2, br: 0.02, d: ['war', 'beast'], desc: '황소 머리의 전사들. 미로처럼 얽힌 협곡을 제 땅으로 삼고, 들어온 자를 놓아주지 않는다.' },
  { n: '외눈 거인 씨족', h: ['mountain'], al: -0.2, str: 3.5, br: 0.01, d: ['earth', 'fire'], desc: '이마에 눈이 하나뿐인 거인들. 대장간 불을 꺼뜨리지 않으며, 양을 치고 바위를 던진다.' },
  { n: '서리 거인 씨족', h: ['cold', 'mountain'], al: -0.4, str: 3.8, br: 0.01, d: ['frost'], desc: '얼음 수염을 늘어뜨린 거인 씨족. 긴 겨울이 오면 산에서 내려와 남쪽 땅을 노린다.' },
  { n: '늑대 인간', h: ['forest', 'cold'], al: -0.5, str: 1.6, br: 0.03, d: ['beast', 'dream'], desc: '낮에는 사람과 다를 바 없지만, 세 달 중 가장 큰 달이 차면 짐승이 된다. 물린 이는 그들의 무리가 된다.' },
  { n: '쥐 인간', h: ['ruin', 'cave', 'swamp'], al: -0.6, str: 0.5, br: 0.12, d: ['death', 'dark'], desc: '무너진 도시 밑에 굴을 판 쥐 족속. 셀 수 없이 불어나고, 그들이 지나간 곳에는 병이 돈다.' },
  { n: '해골 병사', h: ['ruin'], al: -0.8, str: 1.0, br: 0, d: ['death'], undead: true, desc: '묻히지 못한 전사들의 뼈가 녹슨 칼을 쥐고 다시 일어섰다. 지치지도 먹지도 않는다.' },
  { n: '구울', h: ['ruin', 'swamp'], al: -0.8, str: 1.2, br: 0, d: ['death', 'dark'], undead: true, desc: '무덤을 파헤쳐 썩은 살을 먹는 굶주린 시체들. 할퀸 상처는 낫지 않는다.' },
  { n: '그렘린', h: ['cave', 'ruin'], al: -0.3, str: 0.3, br: 0.11, d: ['fire', 'dark'], desc: '쇠붙이와 기계를 망가뜨리기를 즐기는 작은 장난꾸러기들. 공방에 숨어들어 하룻밤에 수레바퀴를 모두 부순다.' },
  { n: '임프', h: ['mountain', 'ruin'], al: -0.6, str: 0.6, br: 0.06, d: ['fire', 'dark'], desc: '박쥐 날개에 꼬리 달린 작은 악마. 거짓말과 이간질로 마을 사이에 불을 붙인다.' },
  { n: '가고일', h: ['mountain', 'ruin'], al: -0.3, str: 1.4, br: 0.02, d: ['earth', 'sky'], desc: '돌로 된 날개 괴물. 낮에는 석상처럼 굳어 있다가 밤이 되면 지붕 위로 날아오른다.' },
  { n: '모래 정령 무리', h: ['desert'], al: -0.2, str: 1.0, br: 0.04, d: ['sky', 'fire'], desc: '모래바람이 마음을 얻은 것들. 대상의 길을 지우고 오아시스를 메운다.' },
  { n: '눈 요정', h: ['cold'], al: 0.2, str: 0.6, br: 0.04, d: ['frost', 'light'], desc: '눈송이처럼 하얀 작은 족속. 눈보라 속에서 길 잃은 이를 따뜻한 동굴로 이끈다.' },
  { n: '돌 난쟁이 무리', h: ['mountain', 'cave'], al: 0.2, str: 1.4, br: 0.03, d: ['earth'], desc: '바위 틈에서 태어난 다부진 족속. 보석을 사랑하고 은혜와 원한을 똑같이 오래 기억한다.' },
  { n: '그리핀 기수', h: ['mountain'], al: 0.3, str: 2.0, br: 0.015, d: ['sky', 'light'], desc: '그리핀을 길들여 벼랑에 사는 이들. 하늘에서 악한 무리를 내려다보며 지킨다.' },
  { n: '반딧불 정령', h: ['swamp', 'forest'], al: 0.4, str: 0.4, br: 0.05, d: ['light', 'dream'], desc: '늪 위를 떠도는 작은 빛들 가운데 다정한 것들. 악한 도깨비불과 늘 다툰다.' },
  { n: '어둠의 기사단', h: ['ruin', 'land'], al: -0.9, str: 2.4, br: 0, d: ['death', 'dark', 'war'], undead: true, made: true, desc: '죽음을 맹세한 기사들이 검은 갑옷째 다시 일어선 것. 주인의 명 하나에 온 나라를 짓밟는다.' },
  { n: '불꽃 악마 무리', h: ['mountain'], al: -0.9, str: 2.6, br: 0, d: ['fire', 'war'], made: true, desc: '용암에서 불러낸 뿔 달린 악마들. 지나간 곳은 재가 되고, 그 주인 외에는 누구도 따르지 않는다.' },
  { n: '빛의 날개 무리', h: ['land', 'mountain'], al: 0.9, str: 2.2, br: 0, d: ['light', 'star', 'life'], made: true, desc: '불멸자가 빛으로 빚은 날개 달린 전사들. 어둠의 무리가 일어나는 곳에 내려온다.' },
];
const KIND = Object.fromEntries(KINDS.map(k => [k.n, k]));
export const hordeKind = h => KIND[h.kind];

// 나라를 세울 수 있는 몬스터 종족: 세력이 커지면 하나로 뭉쳐 정식 나라가 된다
// race: 종족 이름, arch: 기질, size: 몸 크기, gov: 처음 나라 꼴, style: 말소리
export const RISE = {
  '고블린': { race: '고블린', arch: 'horde', size: 0.2, gov: 'tribe', style: 'harsh', way: '가장 꾀 많은 이를 왕으로 세운 동굴 왕국' },
  '홉고블린': { race: '홉고블린', arch: 'horde', size: 0.45, gov: 'kingdom', style: 'harsh', way: '서열과 규율로 다스리는 군대의 나라' },
  '코볼트': { race: '코볼트', arch: 'delver', size: 0.2, gov: 'tribe', style: 'stone', way: '굴을 파고 용을 섬기는 광산 부족' },
  '도마뱀 인간': { race: '도마뱀 인간', arch: 'tide', size: 0.4, gov: 'theocracy', style: 'tide', way: '늪 한가운데 옛 신전을 둔 사제들의 나라' },
  '뱀 인간': { race: '뱀 인간', arch: 'shade', size: 0.4, gov: 'theocracy', style: 'harsh', way: '무너진 신전에서 잊힌 신을 섬기는 사제 왕의 나라' },
  '켄타우로스': { race: '켄타우로스', arch: 'sylvan', size: 0.6, gov: 'tribe', style: 'fair', way: '별을 읽으며 초원을 달리는 유목 부족' },
  '미노타우로스 무리': { race: '미노타우로스', arch: 'horde', size: 0.6, gov: 'tribe', style: 'stone', way: '미궁을 심장으로 삼은 전사들의 도시' },
  '외눈 거인 씨족': { race: '외눈 거인', arch: 'giant', size: 0.8, gov: 'tribe', style: 'stone', way: '대장간 불을 지키는 거인 씨족의 나라' },
  '서리 거인 씨족': { race: '서리 거인', arch: 'giant', size: 0.85, gov: 'tribe', style: 'stone', way: '얼음 궁정에 모인 거인 씨족의 나라' },
  '하피': { race: '하피', arch: 'sky', size: 0.3, gov: 'tribe', style: 'harsh', way: '벼랑 둥지마다 깃발을 꽂은 둥지 부족' },
  '사티로스': { race: '사티로스', arch: 'hearth', size: 0.35, gov: 'tribe', style: 'fair', way: '노래와 축제로 다스리는 숲의 부족' },
  '숲 요정 무리': { race: '숲 요정', arch: 'sylvan', size: 0.1, gov: 'league', style: 'fair', way: '숲마다 작은 궁정을 둔 요정들의 연맹' },
  '늑대 인간': { race: '늑대 인간', arch: 'horde', size: 0.45, gov: 'tribe', style: 'harsh', way: '가장 큰 달을 섬기는 무리 부족' },
  '거미 족': { race: '거미 족', arch: 'shade', size: 0.5, gov: 'kingdom', style: 'harsh', way: '여왕이 실을 쳐 다스리는 지하 왕국' },
  '인어 무리': { race: '인어', arch: 'tide', size: 0.4, gov: 'kingdom', style: 'tide', way: '산호 궁전을 둔 바닷가의 왕국' },
};

// 무리가 하나로 뭉쳐 나라를 세운다
function riseNation(h, rng) {
  const S = G.S, P = G.P, k = KIND[h.kind], X = RISE[h.kind];
  const camps = h.camps.filter(c => P.regions[c].land && G.townAtRegion[c] == null && S.owner[c] < 0);
  if (!camps.length) return false;
  let sp = S.species.find(s => s.monsterKind === h.kind && s.extinct == null);
  const fresh = !sp;
  if (fresh) {
    const r = P.regions[camps[0]], mid = Math.max(-8, Math.min(26, r.temp));
    sp = makeSpecies({ habitat: X.arch === 'tide' ? 'amph' : 'land', diet: 'omni', size: X.size, fly: X.arch === 'sky', tmin: mid - 20, tmax: mid + 20, pmin: 0.05, pmax: 1.4, intel: 0.85, magic: 0.3, origin: { type: 'monster', horde: h.id, ...(h.maker != null ? { by: h.maker } : {}) }, home: camps[0], notable: true, form: k.desc.split('.')[0], body: X.race }, rng);
    sp.monsterKind = h.kind; sp.monsterRace = X.race; sp.arch = X.arch; sp.feral = true;
    const L = makeLanguage(rng, { style: X.style }); L.id = S.langs.length; S.langs.push(L);
    sp.lang = L.id; sp.sentient = true; sp.sapient = S.year;
    const en = nameFrom(L, rng, ['사람']); sp.endonym = en.name; L.name = en.name + '말';
    sp.names.unshift({ lang: L.id, name: en.name + '족', meaning: '사람', by: 's:' + sp.id, year: S.year, self: true });
    customsOf(sp, rng);
  }
  S.pops.forEach(p => { delete p[sp.id]; });
  const m = h.moral, gov = X.gov;
  const n = foundNation(sp, camps[0], { gov, pop: Math.round(50 + h.size * 0.5), moral: { mercy: m, honesty: m * 0.6, tolerance: m * 0.5, honor: 0.15 }, silent: true });
  for (const c of camps.slice(1, 2)) foundTown(n, c, Math.round(20 + h.size * 0.15), sp.id);
  n.fromHorde = h.id;
  h.gone = S.year; h.goneWhy = 'nation'; h.nation = n.id; deed(h, `${n.name}을(를) 세웠다`);
  computeTerritory();
  const founded=S.chron.length;
  log('civ', 3, `${J(tokW(h), '이')} 족장 ${h.chief} 아래 하나로 뭉쳐 ${J(R.n(n), '을')} 세웠다. 이제 그들은 떠도는 무리가 아니라 ${X.way}${/[가-힣]$/.test(X.way) && (X.way.charCodeAt(X.way.length - 1) - 0xAC00) % 28 ? '이' : ''}다.${fresh ? ` 다른 종족들은 처음으로 ${X.race}${josa(X.race, '을')} 하나의 겨레로 여기게 되었다.` : ''}`, locR(camps[0]));
  finishHordeHero(h,'nation',founded);
  return true;
}
const ALIVE = () => (G.S.hordes || []).filter(h => h.gone == null);

function habOf(r) {
  if (!r.land) return 'sea';
  if (r.elev > 0.4) return 'mountain';
  if (r.temp < -2) return 'cold';
  if (r.biome === BI.desert || r.biome === BI.shrub) return 'desert';
  if (r.biome === BI.swamp) return 'swamp';
  if (r.biome === BI.forest || r.biome === BI.jungle || r.biome === BI.taiga) return 'forest';
  return 'land';
}
const fitsK = (k, hab) => k.h.includes(hab) || (hab === 'mountain' && k.h.includes('cave')) || (hab !== 'sea' && k.h.includes('sky'));

export function rankOf(h) { return h.size < 40 ? '무리' : h.size < 150 ? '부락' : h.size < 500 ? '세력' : '대군세'; }
export const alignText = m => m > 0.35 ? '선한' : m > 0.1 ? '온순한' : m > -0.2 ? '제 길을 가는' : m > -0.5 ? '거친' : '사악한';
export const hordeLabel = h => `${h.name} ${h.kind} ${rankOf(h)}`;
const tokW = h => R.w(h);

export function makeHorde(o, rng) {
  const S = G.S, P = G.P; S.hordes = S.hordes || [];
  const r = P.regions[o.region], hab = habOf(r);
  let pool = KINDS.filter(k => !k.made && fitsK(k, hab) && (!o.undead || k.undead) && (!o.domain || k.d.includes(o.domain)));
  if (o.kind) pool = [KIND[o.kind]];
  if (!pool.length) pool = KINDS.filter(k => !k.made && fitsK(k, hab));
  if (!pool.length) return null;
  const k = o.kind ? pool[0] : rng.wpick(pool, k => k.al < -0.2 ? 1.6 : 1);
  const h = {
    id: S.hordes.length, lang:o.lang??0, kind: k.n, name: makeWord(S.langs[o.lang ?? 0], rng, 2), chief: makeWord(S.langs[o.lang ?? 0], rng, rng.int(2, 3)),
    region: r.id, x: r.x, y: r.y, camps: [r.id], size: o.size || rng.int(15, 45), moral: Math.max(-1, Math.min(1, k.al + rng.range(-0.25, 0.25) + (o.tilt || 0))),
    master: o.master || null, born: S.year, gone: null, raids: 0, razed: 0, wins: 0, losses: 0, origin: o.origin || 'wild', friend: null, sea: !r.land, deeds: [],
  };
  S.hordes.push(h);
  return h;
}
const deed = (h, text) => { h.deeds.push({ y: G.S.year, text }); if (h.deeds.length > 30) h.deeds.shift(); };
function masterTok(m) { const S = G.S; return m.t === 'i' ? R.i(S.imms[m.id]) : m.t === 'b' ? R.b(S.beasts[m.id]) : m.t === 'n' ? R.n(S.nations[m.id]) : m.t === 'd' ? R.d(S.dragons[m.id]) : ''; }
function masterAlive(m) {
  const S = G.S;
  if (m.t === 'i') { const im = S.imms[m.id]; return im.state === 'active' || im.state === 'aiding' || im.state === 'fallen'; }
  if (m.t === 'b') return S.beasts[m.id].alive;
  if (m.t === 'd') return !!S.dragons?.[m.id]?.alive;
  if (m.t === 'n') return S.nations[m.id].fallen == null && S.nations[m.id].darkLord != null;
  return false;
}
const wild = c => G.S.owner[c] < 0 && G.townAtRegion[c] == null;
const near = (h, dist, accept) => bfs(h.camps, h.sea ? 99 : 1, dist, accept, 1).found[0];

function vanish(h, why, text, imp = 2, cause = null) {
  h.gone = G.S.year; h.goneWhy = why; deed(h, text.replace(/\{\{[^|]+\|([^}]+)\}\}/g, '$1'));
  const fate=G.S.chron.length;
  log('nature', imp, text, { x: h.x, y: h.y }, cause);
  finishHordeHero(h,'gone',fate);
}

// ── 해마다 ──
export function hordesYear(rng) {
  const S = G.S, P = G.P; S.hordes = S.hordes || [];
  const live = ALIVE();
  // 1. 사람이 닿지 않는 땅에서 새 무리가 생겨난다
  for (let k = rng.poisson(live.length < 35 ? 0.5 : live.length < 60 ? 0.12 : 0); k > 0; k--) {
    const cand = P.regions.filter(r => wild(r.id) && (r.land || rng.chance(0.1)));
    if (!cand.length) break;
    const r = rng.pick(cand);
    const h = makeHorde({ region: r.id }, rng); if (!h) continue;
    log('nature', 1, `${placeOf(r.id)}에 ${alignText(h.moral)} ${J(tokW(h), '이')} 모여 살기 시작했다. ${KIND[h.kind].desc}`, locR(r.id));
  }
  // 2. 큰 싸움터와 폐허에서 죽은 자의 무리가 일어선다
  for (const w of S.warlog || []) {
    // 달마다 끝난 전쟁은 해가 바뀐 뒤 여기서 처음 본다: 지난해에 끝난 것까지, 전쟁마다 한 번만 살핀다
    if (w.end == null || w.end < S.year - 1 || w.battles < 6 || w.mourned) continue;
    w.mourned = true;
    if (!rng.chance(0.25)) continue;
    const t = S.towns[S.nations[w.b].capital] || S.towns[S.nations[w.a].capital]; if (!t) continue;
    const c = bfs(t.region, 0, 4, wild, 1).found[0]; if (c == null) continue;
    const h = makeHorde({ region: c, undead: true, origin: 'war', size: 20 + w.battles * 3 }, rng); if (!h) continue;
    log('myth', 2, `${w.battles}번의 싸움으로 묻히지 못한 이들이 ${placeOf(c)}에서 ${J(tokW(h), '으로')} 다시 일어섰다.`, locR(c));
  }
  // 3. 세상에 머무는 불멸자와 권속이 무리를 빚는다
  for (const im of S.imms) {
    if (!(im.state === 'active' || im.state === 'fallen')) continue;
    const dark = im.moral < -0.2 || im.state === 'fallen' || ['dark', 'death', 'war'].includes(im.domain);
    const bright = im.moral > 0.3 && ['light', 'life', 'wild', 'star', 'song', 'sky'].includes(im.domain);
    if (!(dark || bright)) continue;
    const mine = live.filter(h => h.master && h.master.t === 'i' && h.master.id === im.id).length;
    if (live.length >= 90 || mine >= (im.tier === 0 ? 3 : 2) || !rng.chance(im.state === 'fallen' ? 0.04 : 0.008)) continue;
    const home = im.home != null ? im.home : im.sanctum ? S.sites[im.sanctum.site]?.region : null;
    const c = home != null ? bfs(home, 2, 8, c => wild(c) && P.regions[c].land, 6).found : [];
    const rid = c.length ? rng.pick(c) : rng.pick(P.regions.filter(r => wild(r.id) && r.land)).id;
    const made = KINDS.filter(k => k.made && k.d.includes(im.domain) && (dark ? k.al < 0 : k.al > 0));
    const pool = KINDS.filter(k => fitsK(k, habOf(P.regions[rid])) && (dark ? k.al < 0 : k.al > 0) && (k.d.includes(im.domain) || rng.chance(0.15)));
    const kind = made.length && rng.chance(0.4) ? rng.pick(made).n : pool.length ? rng.pick(pool).n : null;
    if (!kind) continue;
    const h = makeHorde({ region: rid, kind, master: { t: 'i', id: im.id }, origin: 'made', size: rng.int(40, 120), tilt: dark ? -0.3 : 0.3 }, rng);
    im.works && (im.works.hordes = (im.works.hordes || 0) + 1);
    h.maker = im.id; deed(h, `${im.name}이(가) 빚었다`);
    log('god', 2, `${im.tier === 1 ? (im.state === 'fallen' ? '타락한 권속 ' : '권속 ') : '불멸자 '}${J(R.i(im), '이')} ${placeOf(rid)}에서 ${J(tokW(h), '을')} 빚어 부하로 삼았다. ${KIND[kind].desc}`, locR(rid));
  }
  // 4. 큰 괴수가 둘레의 악한 무리를 거느린다
  for (const b of S.beasts) {
    if (!b.alive || b.dormant || b.power < 20 || !rng.chance(0.02)) continue;
    const cand = live.filter(h => !h.master && h.moral < -0.1 && h.gone == null && Math.hypot(h.x - b.x, h.y - b.y) < 40 * P.W / 1024);
    if (!cand.length) continue;
    const h = rng.pick(cand); h.master = { t: 'b', id: b.id };
    deed(h, `${b.name}을(를) 우두머리로 섬기기 시작했다`);
    log('nature', 2, `${J(tokW(h), '은')} ${R.b(b)} 앞에 엎드려, 그것을 우두머리로 섬기기 시작했다.`, { x: h.x, y: h.y });
  }
  // 5. 어둠의 군주가 다스리는 나라는 악한 무리를 군대로 부른다
  for (const n of S.nations) {
    if (n.fallen != null || n.darkLord == null || !rng.chance(0.05)) continue;
    const cap = S.towns[n.capital];
    const cand = live.filter(h => !h.master && h.moral < -0.2 && h.gone == null && Math.hypot(h.x - cap.x, h.y - cap.y) < 80 * P.W / 1024);
    if (!cand.length) continue;
    const h = rng.pick(cand); h.master = { t: 'n', id: n.id };
    deed(h, `${n.name}의 어둠의 군주를 따르기로 했다`);
    log('war', 2, `${J(tokW(h), '이')} 어둠의 군주가 다스리는 ${R.n(n)}의 깃발 아래로 모여들었다.`, { x: h.x, y: h.y });
  }

  for (const h of live) yearOf(h, rng);
  // 6. 큰 세력은 하나로 뭉쳐 나라를 세운다 (주인 없이, 30년 넘게 버틴 세력만)
  if (S.era === 'mortal') for (const h of ALIVE()) {
    if (!RISE[h.kind] || h.master || h.sea || h.camps.length < 5 || h.size < 240 || S.year - h.born < 80) continue;
    const kin = S.nations.filter(n => n.fallen == null && S.species[n.sp]?.monsterKind === h.kind).length;
    const all = S.nations.filter(n => n.fallen == null && S.species[n.sp]?.monsterKind).length;
    const folk = S.nations.filter(n => n.fallen == null).length;
    if (all >= Math.max(1, folk * 0.2)) continue; // 몬스터 나라가 세상의 다섯 중 하나를 넘지 않게
    if (rng.chance(0.006 / (1 + kin * 3 + all))) { if (riseNation(h, rng)) S.roseCount = (S.roseCount || 0) + 1; }
  }
}

function yearOf(h, rng) {
  const S = G.S, P = G.P, k = KIND[h.kind];
  advanceHordeHero(h);
  if(!repairFloodedCamps(h,S))return;
  // 주인이 사라지거나 은거하면 풀려난다
  if (h.master && !masterAlive(h.master)) {
    const m = h.master; h.master = null;
    const why = m.t === 'i' ? `주인 ${masterTok(m)}${josa(S.imms[m.id].name, '이')} 세상을 떠나자` : m.t === 'b' ? `우두머리 ${masterTok(m)}${josa(S.beasts[m.id].name, '이')} 쓰러지자` : m.t === 'd' ? `드래곤 주인 ${J(masterTok(m), '이')} 쓰러지자` : `어둠의 군주가 사라지자`;
    if (k.made && rng.chance(0.6)) return vanish(h, 'master', `${why}, 주인의 힘으로 묶여 있던 ${J(tokW(h), '은')} 먼지가 되어 흩어졌다.`);
    h.size *= 0.6; deed(h, '주인을 잃고 흩어졌다');
    log('nature', 1, `${why}, ${J(tokW(h), '은')} 갈 곳을 잃고 흩어졌다.`, { x: h.x, y: h.y });
  }
  // 자라고, 부락을 늘린다
  const cap = 30 + h.camps.length * 55 + (h.master ? 60 : 0);
  const br = k.br || (h.master ? 0.03 : 0);
  h.size += h.size * br * (1 - h.size / cap) + (k.undead && !h.master ? -h.size * 0.01 : 0);
  if (h.size > cap * 0.8 && h.camps.length < 6 && rng.chance(0.2)) {
    const c = bfs(h.camps, h.sea ? 99 : 0, 3, c => wild(c) && !h.camps.includes(c) && (h.sea ? !P.regions[c].land : P.regions[c].land), 4).found;
    if (c.length) { h.camps.push(rng.pick(c)); if (h.camps.length === 3) { deed(h, '세력이 되었다'); log('nature', 2, `${J(tokW(h), '이')} 부락을 늘려 ${placeOf(h.region)} 일대를 차지했다. 족장 ${J(h.chief, '이')} 이끈다.`, { x: h.x, y: h.y }); } }
  }
  // 사람이 부락을 덮어 버리면 그 부락은 사라진다
  h.camps = h.camps.filter(c => G.townAtRegion[c] == null);
  if (!h.camps.length) {
    const c = bfs(h.region, h.sea ? 99 : 0, 5, c => wild(c), 1).found[0];
    const drivenOff=c==null || rng.chance(0.3);
    if(drivenOff && c!=null && eligibleHordeHero(h,'flight')) {
      const k=S.chron.length;
      log('nature',2,`도시들이 번져 ${R.w(h)}의 마지막 부락까지 잃었다.`,locR(h.region));
      moveHorde(h,c);
      shelterHorde(h,c,k,.7);
    } else if (drivenOff) return vanish(h, 'pushed', `도시들이 둘레를 메우자, ${J(tokW(h), '은')} 더 깊은 곳으로 물러나 자취를 감추었다.`, 1);
    else { h.camps = [c]; h.size *= 0.7; }
  }
  if (!h.camps.includes(h.region)) { h.region = h.camps[0]; h.x = P.regions[h.region].x; h.y = P.regions[h.region].y; }
  if (h.size < 8) return vanish(h, 'dwindled', `${J(tokW(h), '은')} 수가 줄어 끝내 사라졌다.`, 1);
  // 오래 쫓기던 무리는 땅속이나 깊은 숲으로 숨는다
  if (h.losses >= 5 && h.size < cap * 0.4 && rng.chance(0.03)) return vanish(h, 'hid', `${h.losses}번 쫓겨난 ${J(tokW(h), '은')} ${k.h.includes('cave') || k.h.includes('mountain') ? '땅속 깊은 굴로' : k.h.includes('sea') ? '깊은 바다 밑으로' : '아무도 닿지 않는 깊은 곳으로'} 숨어들었다.`);

  const evil = h.moral < -0.2, good = h.moral > 0.2;
  // 약탈: 악한 무리, 그리고 굶주린 제 길 가는 무리
  if ((evil && rng.chance((0.03 + (-h.moral) * 0.05 + (h.master ? 0.06 : 0)) * (h.master ? epochMod('raid') : 1))) || (!good && !evil && rng.chance(0.015))) raid(h, rng);
  // 선한 무리는 이웃 나라와 벗이 된다
  if (good && h.friend == null && rng.chance(0.03)) {
    const c = near(h, 5, c => G.townAtRegion[c] != null && S.towns[G.townAtRegion[c]].nation >= 0);
    if (c != null) { const n = S.nations[S.towns[G.townAtRegion[c]].nation]; if (n.moral && n.moral.mercy > -0.2) { h.friend = n.id; deed(h, `${n.name}과(와) 벗이 되었다`); log('civ', 2, `${J(tokW(h), '은')} ${J(R.n(n), '과')} 우정을 맺었다. 그들은 국경의 숲과 들을 지켜 주기로 했다.`, { x: h.x, y: h.y }); } }
  }
  if (h.friend != null && S.nations[h.friend].fallen != null) h.friend = null;
  // 선한 무리와 악한 무리는 서로 다툰다
  if (good && rng.chance(0.05)) {
    const foe = ALIVE().find(o => o !== h && o.moral < -0.3 && Math.hypot(o.x - h.x, o.y - h.y) < 30 * P.W / 1024);
    if (foe) clash(h, foe, rng);
  }
}

function moveHorde(h,to){
  const r=G.P.regions[to];h.camps=[to];h.region=to;h.x=r.x;h.y=r.y;
}
function shelterHorde(h,to,cause,rate,episode=null){
  h.size*=rate;
  const saved=Math.round(h.size);
  hordeHeroAct(h,'flight',to,cause,(hero,group,title)=>`${group}의${title||' 영웅'} ${J(hero,'이')} 살아남은 ${saved.toLocaleString('ko-KR')}명을 ${placeOf(to)}까지 이끌어 새 부락을 열었다.`,{saved,episode});
}
// 땅이 잠긴 뒤에도 뭍에 사는 부락이 지도 위의 바다에 남지 않도록 한다.
function repairFloodedCamps(h,S){
  const c=S.catastrophe, changed=c?.rupture;
  if(!Number.isInteger(changed)||h.sea||!h.camps.some(id=>c.sink.includes(id)&&!G.P.regions[id]?.land))return true;
  const old=h.camps.slice(), standing=old.filter(id=>G.P.regions[id]?.land);
  h.camps=standing;
  if(standing.length)return true;
  const to=bfs(old,1,4,id=>G.P.regions[id].land&&wild(id),1).found[0];
  if(to==null){
    vanish(h,'drowned',`${J(R.w(h),'은')} 부락이 모두 바다에 잠긴 뒤 다시 나타나지 않았다.`,2,changed);
    return false;
  }
  const can=eligibleHordeHero(h,'flight');
  moveHorde(h,to);
  if(can)shelterHorde(h,to,changed,.6,c.root);
  else {
    h.size*=.4;
    log('nature',2,`${R.w(h)}의 부락이 잠겼다. 살아남은 이들은 ${placeOf(to)}에서 다시 모였다.`,locR(to),changed);
  }
  return true;
}

export const hordeStrength = h => power(h);
function power(h) { const k = KIND[h.kind]; return h.size * k.str * (h.master ? 1.3 : 1); }

function raid(h, rng) {
  const S = G.S;
  const m = h.master, lordN = m && m.t === 'n' ? S.nations[m.id] : null;
  const c = near(h, 5, c => {
    const t = G.townAtRegion[c] != null ? S.towns[G.townAtRegion[c]] : null; if (!t || t.pop < 120) return false;
    if (lordN) return t.nation !== lordN.id && (lordN.wars.includes(t.nation) || rng.chance(0.2));
    return t.nation !== h.friend;
  });
  if (c == null) return;
  const t = S.towns[G.townAtRegion[c]], n = S.nations[t.nation];
  // 이 마을과 벗인 선한 무리가 가까이 있으면 함께 막는다
  const guard = ALIVE().find(o => o.friend === n.id && Math.hypot(o.x - t.x, o.y - t.y) < 30 * G.P.W / 1024);
  const A = power(h) * rng.range(0.6, 1.4);
  const D = (Math.pow(t.pop, 0.85) * 0.12 * milPower(n) * (t.walls ? 1.6 : 1) + (guard ? power(guard) * 0.8 : 0)) * rng.range(0.6, 1.4);
  h.raids++;
  if (A > D) {
    const loss = Math.min(0.25, 0.05 + 0.2 * (A - D) / A);
    t.pop *= 1 - loss; h.wins++; h.size *= 1.05;
    if (t.pop < 60 && t.id !== n.capital && S.year - t.founded > 40 && rng.chance(0.3)) {
      h.razed++; deed(h, `${t.name}을(를) 짓밟았다`);
      t.ruinWhy = `${hordeLabel(h)}에게 짓밟혔다`;
      G.hooks.ruinTown(t, `${J(tokW(h), '이')} ${J(R.t(t), '을')} 짓밟았다. 불탄 집터만 남았다.`);
      return;
    }
    deed(h, `${t.name}을(를) 약탈했다`);
    log('war', t.pop > 2000 || h.master ? 2 : 1, `${J(tokW(h), '이')} ${h.master ? masterTok(h.master) + '의 명을 받아 ' : ''}${J(R.t(t), '을')} 덮쳐 약탈했다.${guard ? ` ${J(tokW(guard), '이')} 함께 막아섰지만 역부족이었다.` : ''}`, { x: t.x, y: t.y });
    if (!rng.chance(0.25 + h.raids * 0.04)) return;
    punish(n, h, rng);
  } else {
    h.size *= 0.75; h.losses++;
    if (guard) { guard.wins++; deed(guard, `${t.name}을(를) 지켰다`); }
    if (guard || rng.chance(0.35)) log('war', 1, `${R.t(t)}의 사람들이 ${guard ? `${J(tokW(guard), '과')} 함께 ` : ''}${J(tokW(h), '을')} 물리쳤다.`, { x: t.x, y: t.y });
  }
}

// 나라가 군대를 보내 무리를 쓸어버린다
function punish(n, h, rng) {
  const S = G.S;
  if (n.fallen != null || GOV[n.gov].rank < 1) return;
  const gen = S.heroes.find(x => x.alive && x.nation === n.id && (x.role === 'general' || x.role === 'hunter') && !x.unit && x.companionOf == null && S.year - x.born >= (x.adult ?? 16));
  const A = n.pop * 0.05 * milPower(n) * (gen ? 1 + gen.stats.str * 0.05 : 1) * rng.range(0.6, 1.4);
  if (A > power(h) * rng.range(0.7, 1.3)) {
    h.losses++;
    if (h.camps.length > 1 && rng.chance(0.6)) {
      h.camps.pop(); h.size *= 0.5;
      deed(h, `${n.name}에 부락을 잃었다`);
      log('war', 1, `${R.n(n)}의 군대${gen ? `를 이끈 ${R.h(gen)}` : ''}가 ${tokW(h)}의 부락 하나를 불태웠다.`, { x: h.x, y: h.y });
    } else {
      const exile=eligibleHordeHero(h,'flight')&&bfs(h.camps,h.sea?99:0,4,id=>wild(id)&&(h.sea?!G.P.regions[id].land:G.P.regions[id].land),1).found[0];
      if(Number.isInteger(exile)) {
        const k=S.chron.length;
        log('war',2,`${R.n(n)}의 군대에 밀려 ${R.w(h)}의 남은 부락이 무너졌다.`,locR(h.region));
        moveHorde(h,exile); shelterHorde(h,exile,k,.48);
        return;
      }
      if (gen) G.hooks.heroDeed && G.hooks.heroDeed(gen, 'horde', h);
      vanish(h, 'slain', `${R.n(n)}의 군대가 ${J(tokW(h), '을')} 쓸어버렸다.${gen ? ` 앞장선 이는 ${R.h(gen)}.` : ''}`, 2);
      h.slainBy = gen ? gen.id : null; h.slainNation = n.id;
    }
  } else {
    h.wins++; n.weary += 0.1;
    log('war', 1, `${J(R.n(n), '이')} 보낸 토벌대가 ${tokW(h)}에게 크게 졌다.`, { x: h.x, y: h.y });
    if (gen && rng.chance(0.3)) G.hooks.heroDies(gen, `${hordeLabel(h)} 토벌에서 쓰러졌다`);
  }
}

function clash(a, b, rng) {
  const A = power(a) * rng.range(0.6, 1.4), B = power(b) * rng.range(0.6, 1.4);
  const underdog=A>B?b:a;
  const rallied=Math.max(A,B)<=Math.min(A,B)*1.20 && eligibleHordeHero(underdog,'clash');
  const [w,l]=rallied?[underdog,underdog===a?b:a]:A>B?[a,b]:[b,a];
  l.size *= 0.55; l.losses++; w.wins++; w.size *= 0.9;
  deed(w, `${l.name} ${l.kind}과(와) 싸워 이겼다`); deed(l, `${w.name} ${w.kind}에게 졌다`);
  const k=G.S.chron.length;
  log('nature',rallied?2:1,`${J(tokW(a),'과')} ${J(tokW(b),'이')} 맞붙었다. ${J(tokW(w),'이')} 이겼다.`,{x:l.x,y:l.y});
  if(rallied)hordeHeroAct(w,'clash',l.region,k,(hero,group,title)=>
    `${group}의${title||' 영웅'} ${J(hero,'이')} 무너지던 대열을 다시 모아 ${J(R.w(l),'을')} 물리쳤다.`,{opponent:l.id});
  if (l.size < 8) vanish(l, 'slain', `${J(tokW(l), '은')} ${tokW(w)}에게 져 흩어졌다.`, 1);
}

// 영웅이 몬스터 무리를 친다 (모험가 모드·명령)
export function heroAssault(h, id, rng) {
  const S = G.S, w = (S.hordes || [])[id];
  if (!w || w.gone != null) return log('hero', 1, `${J(R.h(h), '이')} 이르렀을 때 그 무리는 이미 흩어지고 없었다.`, { x: h.x, y: h.y });
  itemBattle(h, rng, tokW(w));
  const me = 30 + h.stats.str * 9 + h.stats.mag * 5 + (h.spells || []).filter(x => S.spells[x].effect === 'war').length * 12 + (G.hooks.heroItemDuel ? G.hooks.heroItemDuel(h) * 4 : 0) + (G.hooks.partyPower ? G.hooks.partyPower(h, 'horde') : 0);
  const them = power(w) * 0.35;
  const attack=(me + (G.hooks.tactic && G.hooks.tactic(h,'w') ? them*0.12 : 0))*rng.range(0.6,1.5), defense=them*rng.range(0.6,1.4);
  const rallied=attack>defense && attack<=defense*1.25 && eligibleHordeHero(w,'defend');
  if (attack>defense&&!rallied) {
    w.size *= 0.35; w.losses++; h.fame += 2; deed(w, `${h.name}에게 크게 졌다`);
    G.hooks.heroDeed && G.hooks.heroDeed(h, 'horde', w);
    if (w.size < 12 || w.camps.length <= 1) { vanish(w, 'slain', `${J(R.h(h), '이')} ${J(tokW(w), '을')} 쓸어버렸다. 살아남은 것들은 사방으로 흩어졌다.`, 2); w.slainBy = h.id; }
    else { w.camps.pop(); log('hero', 2, `${J(R.h(h), '이')} ${tokW(w)}의 부락 하나를 불태우고 족장 ${J(w.chief, '을')} 몰아냈다.`, { x: w.x, y: w.y }); }
  } else {
    const k=S.chron.length;
    w.wins++; log('hero',2,`${J(R.h(h),'이')} ${tokW(w)}에게 밀려 물러났다.`,{x:w.x,y:w.y});
    if(rallied)hordeHeroAct(w,'defend',w.region,k,(hero,group,title)=>
      `${group}의${title||' 영웅'} ${J(hero,'이')} 흩어지던 무리를 다시 불러 모아 ${J(R.h(h),'을')} 부락 밖으로 몰아냈다.`,{assailant:h.id});
    if (rng.chance(0.25)) { h.diedTo = { t: 'w', id: w.id }; if (!(G.hooks.fallInstead && G.hooks.fallInstead(h, `${hordeLabel(w)}와 싸우다 쓰러졌다`, rng, G.hooks.heroDies))) G.hooks.heroDies(h, `${hordeLabel(w)}와 싸우다 쓰러졌다`); else h.diedTo = null; }
  }
}

// 강림의 시대에도 무리가 산다
export function hordesAncient(rng) {
  const S = G.S, P = G.P; S.hordes = S.hordes || [];
  if (ALIVE().length >= 25 || !rng.chance(0.3)) return;
  const r = rng.pick(P.regions.filter(r => r.land));
  makeHorde({ region: r.id, origin: 'ancient' }, rng);
}
