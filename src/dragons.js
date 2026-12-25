// 드래곤: 다른 세계에서 건너온 존재.
// - 태초의 불멸자 수만큼 있고, 저마다 짝이 되는 불멸자 영역의 정반대 속성을 지닌다.
// - 4000~7000년을 살고(어느 쪽인지는 아무도 미리 알지 못한다), 나이를 먹을수록 조금씩 강해진다(태어날 때부터 강해서 크게 자라지는 않는다).
// - 속성에 맞는 땅에 둥지를 틀고 둘레를 제 영역으로 삼는다.
// - 악한 드래곤은 둘레 몬스터 무리의 군주가 되고, 금은보화를 모으려 도시를 덮친다.
// - 선하거나 중립인 드래곤은 지성체를 먼저 건드리지 않지만, 영역을 침범하면 쫓아낸다. 영웅의 벗이나 나라의 수호자가 되기도 한다.
// - 누구든 찾아가 호의를 보이면 말벗이 되어 주고, 보물·축복·드래곤의 마법을 주기도 한다. 드래곤의 마법은 드래곤에게서만 배운다.
// - 드래곤끼리는 싸우지 않는다. 불멸자와는 거의 싸우지 않지만, 싸우면 대개 진다.
// - 죽으면 500년 뒤 같은 속성의 드래곤이 다른 세계에서 온다.
import { rememberImmWound } from './immwounds.js';
import { divineCombat, divineCounterWoundChance } from './immortalCombat.js';
import { G } from './state.js';
import { RNG, hashStr } from './rng.js';
import { log, R, J, placeOf, locR, honor } from './chron.js';
import { makeLanguage, makeWord, josa } from './lang.js';
import { DOMAIN, EFFECTS } from './data.js';
import { BI } from './planet.js';
import { wrapDx, milPower, remember } from './civ.js';
import { heroLearn } from './heroes.js';
import { makeItem, moveItem, heldBy, itemBattle, covetWeight } from './treasure.js';
import { relicFromDragon } from './relics.js';
import { onDragonEnd } from './sagas.js';
import { castBless } from './mystic.js';

// 드래곤의 자연 수명: 4,000~7,000년 사이에서 정규 분포로 정해진다. 아무도 미리 알지 못한다
export const DRAGON_LIFE = { min: 4000, max: 7000, mid: 5500 };
export const dragonLifespan = rng => Math.round(clamp(DRAGON_LIFE.mid + rng.gauss() * 620, DRAGON_LIFE.min, DRAGON_LIFE.max));
// 불멸자 영역 → 드래곤 속성 (정반대)
export const DRAGON_KINDS = {
  sea: { key: 'sand', name: '모래', color: '#d9b46a', lair: ['desert', 'shrub'], breath: '살을 말려 버리는 모래 폭풍', scales: '햇빛에 달군 사막의 빛', titles: ['사막의 군주', '물을 마시지 않는 자'], words: ['모래', '유리', '신기루'], spells: [['갈증의 바람', 'weather'], ['신기루 장막', 'ward']], look: '모래빛 비늘, 바람에 깎인 바위 같은 뿔, 사막의 열기가 아지랑이처럼 피어오르는 드래곤' },
  fire: { key: 'frost', name: '서리', color: '#a8dcf0', lair: ['ice', 'tundra', 'alpine'], breath: '숨결 닿는 모든 것을 얼려 버리는 냉기', scales: '천 년 묵은 빙하의 푸른빛', titles: ['꺼지지 않는 겨울', '얼음 왕관을 쓴 자'], words: ['얼음', '눈송이', '고드름'], spells: [['영원의 서리', 'war'], ['얼음 잠', 'life']], look: '빙하처럼 푸르고 투명한 비늘, 고드름 같은 가시, 입김마다 서리가 맺히는 드래곤' },
  earth: { key: 'storm', name: '폭풍', color: '#8fa8e0', lair: ['alpine', 'tundra', 'steppe'], breath: '하늘을 찢는 번개', scales: '먹구름의 잿빛과 번개의 흰빛', titles: ['땅을 밟지 않는 자', '천둥의 주인'], words: ['번개', '구름', '천둥'], spells: [['천둥 부르기', 'war'], ['바람 타기', 'travel']], look: '먹구름빛 비늘 사이로 번개가 흐르고, 날개를 펴면 폭풍이 이는 거대한 드래곤' },
  sky: { key: 'deep', name: '심연', color: '#7b6aa0', lair: ['alpine', 'taiga'], breath: '빛을 삼키는 땅속의 독기', scales: '땅속 깊은 곳 자수정의 빛', titles: ['하늘을 보지 않는 자', '뿌리 밑의 왕'], words: ['동굴', '자수정', '뿌리'], spells: [['땅의 귀', 'sight'], ['돌 껍질', 'ward']], look: '날개가 퇴화한 듯 짧고, 자수정 결정이 등에 돋은, 땅속 깊은 동굴에 사는 드래곤' },
  wild: { key: 'ash', name: '잿더미', color: '#9a8a7a', lair: ['shrub', 'savanna', 'desert'], breath: '숲을 하룻밤에 재로 만드는 잿불', scales: '타고 남은 숯의 빛', titles: ['숲을 지우는 자', '재의 들판'], words: ['재', '숯', '그을음'], spells: [['시듦의 숨', 'curse'], ['잿빛 땅 빚기', 'shape']], look: '숯처럼 검고 갈라진 비늘 틈으로 잿불이 비치며, 날갯짓마다 재가 흩날리는 드래곤' },
  beast: { key: 'iron', name: '강철', color: '#a9b0b8', lair: ['alpine', 'steppe', 'desert'], breath: '쇳물처럼 녹아 흐르는 불꽃', scales: '벼린 쇠의 빛', titles: ['짐승을 부리지 않는 자', '쇠비늘'], words: ['쇠', '모루', '톱니'], spells: [['쇠의 몸', 'ward'], ['녹이는 숨', 'war']], look: '갑옷처럼 겹친 강철 비늘, 칼날 같은 등지느러미, 몸에서 쇠 냄새가 나는 드래곤' },
  death: { key: 'bloom', name: '영생', color: '#7fd07a', lair: ['jungle', 'forest', 'swamp'], breath: '죽은 땅에 꽃을 피우는 숨', scales: '봄의 새잎 빛', titles: ['죽음을 모르는 자', '꽃의 요람'], words: ['꽃', '새잎', '이슬'], spells: [['되살리는 숨', 'heal'], ['천 년의 잠', 'life']], look: '비늘마다 이끼와 꽃이 자라고, 뿔에 덩굴이 감긴 푸른 드래곤' },
  dream: { key: 'waking', name: '깨어남', color: '#f0e08a', lair: ['steppe', 'savanna'], breath: '모든 환상을 걷어 내는 눈부신 숨', scales: '한낮의 금빛', titles: ['잠들지 않는 자', '눈뜬 왕'], words: ['눈', '새벽', '종'], spells: [['진실의 숨', 'sight'], ['잠 깨우기', 'heal']], look: '감기지 않는 수많은 눈이 비늘에 박힌 금빛 드래곤' },
  time: { key: 'moment', name: '찰나', color: '#e08ad0', lair: ['steppe', 'forest', 'savanna'], breath: '시간을 한순간 멈추는 숨', scales: '깨진 유리에 비친 빛', titles: ['기다리지 않는 자', '한순간의 왕'], words: ['유리', '번쩍임', '깃털'], spells: [['멈춘 순간', 'ward'], ['한걸음에 천 리', 'travel']], look: '움직일 때마다 잔상이 겹쳐 보이는, 유리처럼 빛을 쪼개는 비늘의 드래곤' },
  star: { key: 'void', name: '공허', color: '#5a5480', lair: ['tundra', 'desert', 'ice'], breath: '아무것도 남기지 않는 텅 빈 어둠', scales: '별 없는 밤의 빛', titles: ['별을 끄는 자', '빈 하늘'], words: ['공허', '틈', '침묵'], spells: [['별 지우기', 'curse'], ['빈 곳 걷기', 'travel']], look: '비늘이 빛을 반사하지 않아 몸의 윤곽만 보이고, 그 안에 아무 별도 없는 밤하늘이 들어 있는 드래곤' },
  light: { key: 'shadow', name: '그림자', color: '#4a4466', lair: ['swamp', 'jungle', 'taiga'], breath: '빛을 먹어 치우는 검은 안개', scales: '해 질 녘 그림자의 빛', titles: ['해를 등진 자', '긴 그림자'], words: ['그림자', '안개', '황혼'], spells: [['그림자 걸음', 'travel'], ['어둠의 장막', 'ward']], look: '그림자처럼 일렁이는 검보랏빛 몸, 빛 속에서는 흐릿해지는 드래곤' },
  dark: { key: 'radiant', name: '광휘', color: '#fff0b0', lair: ['alpine', 'savanna', 'steppe'], breath: '눈을 멀게 하는 백색의 빛', scales: '정오의 햇살', titles: ['밤을 지우는 자', '흰 해'], words: ['빛', '햇살', '수정'], spells: [['눈부신 창', 'war'], ['빛의 손길', 'heal']], look: '스스로 빛을 내는 하얀 금빛 비늘, 날개깃이 햇살처럼 퍼지는 드래곤' },
  war: { key: 'calm', name: '고요', color: '#8ad0c0', lair: ['forest', 'taiga', 'steppe'], breath: '칼을 내려놓게 하는 고요한 숨', scales: '잔잔한 호수의 빛', titles: ['칼을 꺾는 자', '물러섬의 왕'], words: ['호수', '안개', '이끼'], spells: [['칼 꺾기', 'ward'], ['잔잔한 물', 'bounty']], look: '잔잔한 호수 같은 청록빛 비늘, 느리고 조용한 움직임, 눈빛이 깊은 드래곤' },
  wisdom: { key: 'oblivion', name: '망각', color: '#8a9a7a', lair: ['swamp', 'taiga', 'forest'], breath: '기억을 지워 버리는 잿빛 안개', scales: '바랜 양피지의 빛', titles: ['이름을 지우는 자', '잊힌 왕'], words: ['안개', '바랜 글자', '잿빛'], spells: [['잊게 하는 말', 'curse'], ['안개 장막', 'ward']], look: '바랜 양피지 같은 빛의 비늘에 지워진 글자들이 희미하게 남은 드래곤' },
  frost: { key: 'flame', name: '화염', color: '#ff6a2a', lair: ['desert', 'savanna', 'alpine'], breath: '바위를 녹이는 불길', scales: '불타는 숯의 붉은빛', titles: ['겨울을 태우는 자', '타오르는 왕관'], words: ['불꽃', '용암', '잉걸'], spells: [['용암의 숨', 'war'], ['불의 겨울잠', 'life']], look: '용암이 흐르는 듯 붉게 빛나는 비늘, 뿔 끝에서 불꽃이 피어오르는 드래곤' },
  life: { key: 'plague', name: '역병', color: '#9aa840', lair: ['swamp', 'jungle'], breath: '살을 썩게 하는 독한 숨', scales: '썩은 늪의 누런빛', titles: ['요람을 비우는 자', '썩은 늪의 왕'], words: ['독', '늪', '이끼'], spells: [['썩음의 숨', 'curse'], ['독을 거두는 손', 'heal']], look: '누런 독액이 비늘 틈에서 배어 나오고, 지나간 자리에 풀이 시드는 늪의 드래곤' },
  fate: { key: 'chance', name: '우연', color: '#c070f0', lair: ['steppe', 'forest', 'shrub'], breath: '무엇이 될지 아무도 모르는 무지갯빛 숨', scales: '볼 때마다 바뀌는 빛', titles: ['정해진 끝을 비웃는 자', '굴러가는 주사위'], words: ['주사위', '무지개', '갈림길'], spells: [['뒤집힌 운', 'sight'], ['우연의 축복', 'bounty']], look: '볼 때마다 빛깔과 무늬가 바뀌는 비늘, 눈동자가 주사위처럼 반짝이는 드래곤' },
  song: { key: 'silence', name: '침묵', color: '#c8c8d8', lair: ['tundra', 'ice', 'alpine'], breath: '모든 소리를 지우는 하얀 숨', scales: '눈 덮인 밤의 은빛', titles: ['노래를 삼키는 자', '하얀 침묵'], words: ['눈', '은', '고요'], spells: [['소리 지우기', 'ward'], ['말 없는 눈', 'sight']], look: '날갯짓에도 소리가 나지 않는 은빛 드래곤, 그 둘레만 눈이 내리는 듯 고요하다' },
};
export const kindOf = d => DRAGON_KINDS[d.from];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const S_ = () => G.S;
const dragons = () => (G.S.dragons || (G.S.dragons = []));
export const aliveDragons = () => dragons().filter(d => d.alive);
export const dragonAge = d => G.S.year - d.born;
export const isEvil = d => d.moral < -0.3;
export const isGood = d => d.moral > 0.3;
// 드래곤의 선악은 선함·중립·악함 셋 중 하나다. 정도는 moral(-1~1)이 말해 준다
export const DRAGON_ALIGN = { good: { name: '선함', color: '#6fa8ff' }, neutral: { name: '중립', color: '#c9b98a' }, evil: { name: '악함', color: '#ff6b5b' } };
export const dragonAlign = d => isEvil(d) ? 'evil' : isGood(d) ? 'good' : 'neutral';
export const alignName = d => DRAGON_ALIGN[dragonAlign(d)].name;
// 힘: 나이 들수록 조금 자라고(최대 +8), 회복할 수 없는 상처마다 4씩 깎인다
export const dragonPower = d => d.power0 + Math.min(8, dragonAge(d) / 625) - (d.wounds || []).length * 4;
const dist = (a, b) => Math.hypot(wrapDx(a.x - b.x), a.y - b.y);
const K = () => G.P.W / 1024;
let keyOf = null;
const biomeKey = b => { if (!keyOf) { keyOf = []; for (const k in BI) keyOf[BI[k]] = k; } return keyOf[b]; };
const liveTowns = () => G.S.towns.filter(t => t.ruined == null);
const townsNear = (d, r) => liveTowns().filter(t => dist(t, d) < r * K());
export const inTerritory = (d, x) => dist(x, d) < 30 * K();

function tongue(rng) {
  const S = G.S;
  if (!S.dragonTongue) { S.dragonTongue = makeLanguage(rng, { style: 'harsh' }); S.dragonTongue.name = '드래곤의 말'; }
  return S.dragonTongue;
}

// ── 오고 가기 ─────────────────────────
function pickLair(kind, rng) {
  const S = G.S, P = G.P;
  const others = aliveDragons();
  const ok = r => r.land && G.townAtRegion[r.id] == null && !others.some(o => dist(o, r) < 160 * K());
  let cand = P.regions.filter(r => ok(r) && kind.lair.includes(biomeKey(r.biome)));
  if (!cand.length) cand = P.regions.filter(ok);
  if (!cand.length) return null;
  return rng.wpick(cand, r => (S.owner[r.id] < 0 ? 3 : 1) * (1 + r.elev));
}

function arrive(slot, rng) {
  const S = G.S, im = S.imms[slot.imm], kind = DRAGON_KINDS[slot.from];
  const r = pickLair(kind, rng); if (!r) return null;
  const L = tongue(rng);
  // 새 이름을 찾는다. 말의 짧은 이름이 다 쓰였을 수도 있으니, 예순 번 넘게 헤매면
  // 꼬리를 늘여 겹치지 않게 한다 — 끝없이 맴돌다 세상이 멈추지 않도록
  let name = '';
  for (let t = 0; t < 60; t++) { const w = makeWord(L, rng, rng.chance(0.5) ? 3 : 2); if (!dragons().some(x => x.name === w)) { name = w; break; } }
  if (!name) { const base = makeWord(L, rng, 2); name = base; while (dragons().some(x => x.name === name)) name += '르'; }
  L.used[name] = 1;
  // 짝 불멸자와 반대의 마음을 지니는 경향이 있으나, 꼭 그렇지는 않다
  const moral = clamp(-(im ? im.moral : 0) * 0.6 + rng.gauss() * 0.55, -1, 1);
  const d = {
    id: dragons().length, name, from: slot.from, kind: kind.key, opp: slot.imm, title: rng.pick(kind.titles), moral,
    arrived: S.year, born: S.year - rng.int(100, 900), lifespan: dragonLifespan(rng), power0: rng.range(60, 68),
    alive: true, died: null, cause: null, killer: null, lair: r.id, x: r.x, y: r.y, gold: rng.int(200, 600),
    item: null, spells: [], friends: [], guardOf: null, grudges: [], wounds: [], disguises: 0, raids: 0, taught: 0, gifts: 0, lastRaid: null,
  };
  dragons().push(d);
  // 자기 세계에서 가져온 보물과 마법
  for (const [nm, eff] of kind.spells) {
    const sp = { id: S.spells.length, name: nm, native: makeWord(L, rng, 3), effect: eff, power: rng.int(4, 5), creator: { t: 'd', id: d.id }, dragon: true, year: S.year, site: null, knownBy: [], firstLearned: null };
    S.spells.push(sp); d.spells.push(sp.id);
  }
  log('god', 3, `하늘이 찢어지는 소리와 함께, 다른 세계에서 ${kind.name}의 드래곤 ${J(R.d(d), '이')} 건너와 ${placeOf(r.id)}에 내려앉았다. 사람들은 그를 「${d.title}」${josa(d.title, '이라')} 불렀다. 그 비늘은 ${kind.scales}${josa(kind.scales, '이었')}고, 숨결은 ${kind.breath}${josa(kind.breath, '이었')}다.${im ? ` 그 힘은 마치 ${R.i(im)}의 ${DOMAIN[im.domain].name}을 거꾸로 비춘 듯했다.` : ''}`, locR(r.id));
  const it = makeItem({ t: 'd', id: d.id }, rng, { t: 'd', id: d.id }, '자기 세계에서 가져온');
  d.item = it.id;
  return d;
}

function dragonGone(d, cause, killer, rng) {
  const S = G.S;
  d.alive = false; d.died = S.year; d.cause = cause; d.killer = killer;
  if (d.guardOf != null) { const n = S.nations[d.guardOf]; if (n && n.guardian === d.id) n.guardian = null; d.guardOf = null; }
  // 보물: 쓰러뜨린 이에게, 아니면 둥지에 남는다
  const to = killer && killer.t === 'h' && S.heroes[killer.id]?.alive ? { t: 'h', id: killer.id } : killer && killer.t === 'n' && S.nations[killer.id]?.fallen == null ? { t: 'n', id: killer.id } : { t: 'lost', region: d.lair };
  relicFromDragon(d, to, rng, dragonPower(d));   // 몸의 일부(비늘·이빨·심장·눈)가 남는다
  const hoard = heldBy('d', d.id);
  const many = hoard.length > 2 && to.t !== 'lost';
  for (const it of (to.t === 'h' ? hoard.slice().sort((a,b) => a.power - b.power || b.id - a.id) : hoard)) moveItem(it, to, to.t === 'lost' || many ? null : `{item}은(는) {from}의 둥지에서 {to}의 손으로 넘어갔다.`.replace('은(는)', josa(it.name, '은')).replace('의 손으로', to.t === 'n' ? '의 보물고로' : '의 손으로'));
  if (many && to.t === 'h' && hoard.some(it => it.holder.t !== 'h' || it.holder.id !== to.id)) {
    const count = hoard.filter(it => it.holder.t === 'h' && it.holder.id === to.id).length;
    log('magic', 3, R.h(S.heroes[to.id]) + '이 ' + R.d(d) + '의 둥지에서 보물 ' + hoard.length + '가지를 거두고, 그 가운데 ' + count + '가지를 몸에 지녔다. 다 짊어지지 못한 것은 따로 남겼다.', locR(d.lair));
  } else if (many) log('magic', 3, `${R.d(d)}의 둥지에 쌓여 있던 보물 ${hoard.length}가지가 ${to.t === 'n' ? `${R.n(S.nations[to.id])}의 보물고로` : `${R.h(S.heroes[to.id])}의 손으로`} 넘어갔다. ${hoard.slice(0, 3).map(it => R.q(it)).join(', ')}${hoard.length > 3 ? ' 그리고 그 밖의 것들' : ''}.`, locR(d.lair));
  if (to.t === 'n') { const n = S.nations[to.id]; const t = S.towns[n.capital]; if (t) t.pop *= 1; n.stability = Math.min(1, n.stability + 0.1); }
  const slot = S.dragonSlots.find(s => s.from === d.from); if (slot) { slot.due = S.year + 500; slot.cur = null; }
  onDragonEnd(d, DRAGON_KINDS[d.from].name);   // 선한 드래곤의 곡절 많은 일생은 이야기책에 남긴다
}

// ── 해마다 ─────────────────────────
export function dragonsYear(rng) {
  const S = G.S;
  if (!S.dragonSlots) {
    if (S.year - (S.mortalStart ?? S.year) < 0) return;
    // 태초의 불멸자 수만큼, 그 정반대 속성으로
    S.dragonSlots = S.imms.filter(i => i.tier === 0).map(i => ({ imm: i.id, from: i.domain, due: S.year + rng.int(30, 600), cur: null }));
  }
  for (const s of S.dragonSlots) if (s.cur == null && S.year >= s.due) { const d = arrive(s, rng); if (d) s.cur = d.id; else s.due = S.year + 50; }
  for (const d of aliveDragons()) {
    if (dragonAge(d) >= d.lifespan) { log('god', 3, `${dragonAge(d).toLocaleString('ko-KR')}년을 산 ${J(R.d(d), '은')} 마지막으로 하늘을 한 바퀴 돌고, 다시는 날아오르지 않았다.`, locR(d.lair)); dragonGone(d, '오랜 삶을 마쳤다', null, rng); continue; }
    const rampaging = catastropheDragonYear(d);
    if (!d.alive) continue;
    if (!rampaging) dragonTreasureYear(d, rng);
    if (isEvil(d)) evilYear(d, rng); else kindYear(d, rng);
    if (d.treasureRaidYear !== S.year) grudgeYear(d, rng);
    if (rng.chance(0.015)) disguise(d, rng);
    if (!rampaging) immortalClash(d, rng);
    nationHunt(d, rng);
  }
}

// 보물 하나의 소문을 뒤쫓는다. 도시/개인 표적은 보물의 실제 소재에서만 나온다.
function treasureTarget(it, lost = false) {
  const S = G.S, h = it?.holder;
  if (!h || it.destroyed != null) return null;
  if (lost && h.t === 'lost' && G.P.regions[h.region]?.land) return { kind:'lost', at:locR(h.region), label:placeOf(h.region), region:h.region };
  if (h.t === 'h') {
    const hero = S.heroes[h.id];
    return hero?.alive ? { kind: 'hero', hero, at: { x: hero.x, y: hero.y }, label: R.h(hero) } : null;
  }
  if (h.t === 'n') {
    const n = S.nations[h.id], town = n && S.towns[n.capital];
    return n && n.fallen == null && town && town.ruined == null && town.nation === n.id
      ? { kind: 'vault', n, town, at: town, label: R.n(n) + '의 보물고' } : null;
  }
  if (h.t !== 'folk' || !G.P.regions[h.region]?.land) return null;
  const t = S.towns[G.townAtRegion?.[h.region]];
  const town = t?.ruined == null ? t : null;
  const n = S.nations[town?.nation ?? S.owner?.[h.region]];
  return town ? { kind: 'town', n, town, at: town, label: R.t(town) + '의 백성' }
    : { kind: 'folk', n, at: locR(h.region), label: placeOf(h.region) + '에 사는 이' };
}

const sameHolder = (a, b) => a?.t === b.t && a?.id === b.id && a?.region === b.region;
const protectsHolder = (d, t) => {
  const nid = t.hero?.nation ?? t.n?.id;
  return (nid != null && d.guardOf === nid) || (t.hero && d.friends?.includes(t.hero.id));
};
const townGuard = (n, t) => {
  const guardian = G.S.dragons?.[n?.guardian];
  return 5 + 3.5 * Math.log2(1 + t.pop / 200) * (t.walls ? 1.3 : 1) + (guardian?.alive ? Math.max(0, dragonPower(guardian)) * 0.55 : 0)
    + 7 * Math.log2(Math.max(0.75, n ? milPower(n) : 1));
};
const heroGuard = h => 2 + (h.stats.str ?? 0) * 1.2 + (h.stats.mag ?? 0) * 0.8
  + 2.8 * (h.spells || []).filter(id => ['war', 'ward'].includes(G.S.spells[id]?.effect)).length
  + (G.hooks.heroItemDuel?.(h) ?? 0) + (G.hooks.partyPower?.(h, 'duel') ?? 0) * 0.5;
const treasureGuard = t => t.hero ? heroGuard(t.hero) : t.town ? townGuard(t.n, t.town) : 4;

export function dragonTreasureYear(d, rng, episode = null) {
  if (!d.alive) return false;
  const S = G.S, pending = d.treasureHunt;
  if (pending) {
    if (S.year < pending.due) return false;
    delete d.treasureHunt;
    d.treasureRaidYear = S.year;
    const active = pending.episode != null && pending.episode === episode?.root ? episode : null;
    const it = S.items?.[pending.item], target = treasureTarget(it, !!active);
    const D = R.d(d);
    if ((pending.episode != null && !active) || !target || (!isEvil(d) && target.kind !== 'lost') ||
        !sameHolder(it.holder, pending.holder) || protectsHolder(d, target) ||
        target.town?.id !== pending.town || dist(d, target.at) > 165*K()) {
      if (it) dragonEvent(active,'dragonTreasureAbandon','god',2,
        `${J(D,'은')} ${J(R.q(it),'을')} 뒤쫓았으나 ${pending.episode!=null&&!active?'재앙 속에서 시작한 추적을 더는 이어 가지 않았다':'그곳에서 더는 보물을 찾을 수 없거나 빼앗을 수 없어 돌아섰다'}.`,
        locR(d.lair),pending.cause,{dragon:d.id,item:it.id});
      return false;
    }
    if (target.kind==='lost') {
      moveItem(it,{t:'d',id:d.id},null);
      dragonEvent(active,'dragonTreasureFound','magic',3,`${J(D,'이')} ${target.label}에서 잃어버렸던 ${J(R.q(it),'을')} 찾아 둥지로 가져갔다.`,
        target.at,pending.cause,{dragon:d.id,item:it.id,kind:'found'});
    } else resolveTreasureRaid(d,it,target,pending.cause,rng,active);
    return true;
  }
  if ((!episode && !isEvil(d)) || dragonPower(d)<=4 ||
      S.year-Math.max(d.treasureRaidYear??-Infinity,d.lastRaid?.y??-Infinity)<(episode?9:30) ||
      !rng.chance((episode?0.24:0.05)+Math.max(0,-d.moral-0.3)*0.06)) return false;
  const options = [];
  for (const it of S.items || []) {
    if (it.destroyed != null || (it.power ?? 3) < 2) continue;
    const target = treasureTarget(it,!!episode);
    if (!target || (!isEvil(d)&&target.kind!=='lost') || protectsHolder(d,target)) continue;
    const range = dist(target.at, d) / K();
    if (!(range <= 150)) continue;
    const events = G.idx?.['q:' + it.id] || [];
    const tip = events.at(-1);
    const e = S.chron[tip];
    const rumor = e && S.year - e.y <= 55 && e.x != null && e.yy != null && dist(target.at, { x: e.x, y: e.yy }) <= 38 * K();
    if (!rumor && range > (episode ? (target.kind==='lost'?85:70) : 55)) continue;
    const allure = covetWeight(it);
    if (allure < 3) continue;
    const risk = treasureGuard(target) / dragonPower(d);
    const w = (allure - 2) * (1 - range / 185) / (1 + risk * risk);
    if (w >= 0.16) options.push({ it, target, range, tip: rumor ? tip : null, w });
  }
  if (!options.length) return false;
  const { it, target, range, tip } = rng.wpick(options, c => c.w);
  const trail = target.kind==='lost'
    ? `${J(R.d(d),'이')} 버려진 ${J(R.q(it),'의')} 행방을 좇아 ${target.label} 일대를 뒤지기 시작했다.`
    : `${J(R.d(d),'이')} ${target.label}에게 있는 ${J(R.q(it),'을')} ${tip!=null?'소문으로 듣고':'둥지 가까이에서 알아차리고'} 탐을 냈다.`.replace('의 보물고에게 있는','의 보물고에 있는');
  const cause=dragonEvent(episode,'dragonTreasureTrail','god',2,trail,target.at,
    episode?[episode.open,tip]:tip,{dragon:d.id,item:it.id});
  d.treasureHunt = { item:it.id,holder:{...it.holder},town:target.town?.id,due:S.year+(range>75?2:1),cause };
  if (episode) d.treasureHunt.episode=episode.root;
  return false;
}

function resolveTreasureRaid(d, it, target, cause, rng, episode = null) {
  const S = G.S, D = R.d(d), Q = R.q(it), h = target.hero, t = target.town;
  const n = target.n ?? (h && S.nations[h.nation]);
  const at = target.at, def = treasureGuard(target), power = Math.max(1, dragonPower(d));
  const p = clamp(0.52 + (power - def) / Math.max(28, power + def), 0.12, 0.87);
  const won = rng.chance(p);
  d.raids = (d.raids || 0) + 1;
  if (n && n.fallen == null) {
    d.lastRaid = { n: n.id, y: S.year };
    remember(n, 'd:' + d.id, t ? (won ? -42 : -28) : (won ? -20 : -12));
  }
  const action = target.kind === 'vault' ? `${R.t(t)}에 있는 ${target.label}를 덮쳤다`
    : target.kind === 'town' ? `${J(R.t(t), '을')} 덮쳤다. 보물은 그곳 주민의 손에 있었다`
    : `${J(target.label, '을')} 덮쳤다`;
  const assault=dragonEvent(episode,'dragonTreasureRaid',h?'hero':'war',3,`${J(D,'이')} ${J(Q,'을')} 빼앗으려 ${action}.`,
    at,cause,{dragon:d.id,item:it.id});
  let damage = '';
  if (t) {
    const loss = Math.max(0, Math.min(Math.floor(t.pop) - 8, Math.floor(t.pop * rng.range(won ? 0.035 : 0.005, won ? 0.14 : 0.045))));
    if (loss) {
      t.pop -= loss;
      if (n && n.fallen == null) n.pop = Math.max(0, n.pop - loss);
      if(episode) episode.dragonPopLoss=(episode.dragonPopLoss??0)+loss;
      damage = ` 그 싸움으로 ${loss.toLocaleString('ko-KR')}명이 목숨을 잃었다.`;
    }
  }
  if (won) {
    dragonEvent(episode,'dragonTreasureFound','magic',3,`${J(D,'이')} ${J(Q,'을')} 빼앗아 둥지로 돌아갔다.${damage}`,
      at,assault,{dragon:d.id,item:it.id,kind:'stolen'});
    moveItem(it, { t: 'd', id: d.id }, null);
    if (h) {
      h.scars = (h.scars || 0) + 1;
      log('hero', 2, `${J(R.h(h), '은')} 목숨은 건졌으나 그날의 상처가 남았다.`, at, assault);
    }
  } else {
    if (h) h.fame += 2;
    const outcome = target.kind === 'vault' || target.kind === 'town' ? `${R.t(t)}의 수비가 ${J(D, '을')} 물리쳤다.`
      : `${J(target.label, '은')} ${D}에게서 벗어났다.`;
    dragonEvent(episode,'dragonTreasureDefense',h?'hero':'war',3,`${outcome} ${J(Q,'은')} 빼앗기지 않았다.${damage}`,
      at,assault,{dragon:d.id,item:it.id});
    if ((h || t) && def >= power * 0.65 && rng.chance(0.18)) {
      wound(d, h ? { t: 'h', id: h.id } : { t: 'n', id: n.id }, h ? `${R.h(h)}의 반격이 드래곤에게 상처를 남겼다` : `${R.t(t)}의 수비대가 드래곤에게 상처를 남겼다`, assault);
      if (h) honor(h, 4);
    }
  }
}

function evilYear(d, rng) {
  const S = G.S;
  // 둘레의 몬스터 무리를 노예로 삼는다
  if (rng.chance(0.08)) {
    const cand = (S.hordes || []).filter(w => w.gone == null && !w.master && w.moral < 0 && dist(w, d) < 70 * K());
    if (cand.length) {
      const w = rng.pick(cand); w.master = { t: 'd', id: d.id };
      log('nature', 2, `${J(R.w(w), '은')} ${R.d(d)} 앞에 엎드렸다. 그날부터 그들은 드래곤의 노예가 되어, 그 둥지에 금은보화를 날라 왔다.`, { x: w.x, y: w.y });
    }
  }
  // 금은보화를 찾아 도시를 덮친다
  if (!d.treasureHunt && d.treasureRaidYear !== S.year && rng.chance(0.02 + Math.max(0, -d.moral - 0.3) * 0.025)) {
    const ts = townsNear(d, 150).filter(t => t.pop >= 150);
    if (ts.length) raidTown(d, rng.wpick(ts, t => t.pop * (t.id === S.nations[t.nation].capital ? 2 : 1)), rng, 'greed');
  }
}

function kindYear(d, rng) {
  const S = G.S;
  // 영역을 침범한 마을: 먼저 건드리지는 않지만, 귀찮게 하면 쫓아낸다
  if (S.year - (d.lastRaid?.y ?? -99) >= 25 && rng.chance(isGood(d) ? 0.006 : 0.015)) {
    const ts = townsNear(d, 26).filter(t => S.nations[t.nation].guardian !== d.id && t.founded > d.arrived);
    if (ts.length) { raidTown(d, rng.pick(ts), rng, 'territory'); return; }
  }
  // 선한 드래곤은 나라의 수호자가 되기도 한다
  if (isGood(d) && d.guardOf == null && rng.chance(0.012)) {
    const ns = S.nations.filter(n => n.fallen == null && n.guardian == null && S.towns[n.capital] && dist(S.towns[n.capital], d) < 160 * K() && (n.memory?.['d:' + d.id] ?? 0) >= 0);
    if (ns.length) {
      const n = rng.wpick(ns, x => 1 + Math.max(0, x.moral.mercy + x.moral.honor));
      n.guardian = d.id; d.guardOf = n.id; d.guarded = (d.guarded || 0) + 1; remember(n, 'd:' + d.id, 60);
      log('god', 3, `${J(R.d(d), '은')} ${R.n(n)}의 사람들이 마음에 들었다. 그날부터 그는 ${R.n(n)}의 하늘을 지키는 수호자가 되었다.`, locR(S.towns[n.capital].region));
    }
  }
}

// 원한: 원한을 산 나라는 선한 드래곤에게도 습격받는다
function grudgeYear(d, rng) {
  const S = G.S;
  const gs = d.grudges.filter(g => g.t === 'n' && S.nations[g.id]?.fallen == null);
  if (!gs.length || !rng.chance(0.02)) return;
  const n = S.nations[rng.pick(gs).id];
  const ts = n.towns.map(t => S.towns[t]).filter(t => t && t.ruined == null);
  if (ts.length) raidTown(d, rng.pick(ts), rng, 'grudge');
}

function raidTown(d, t, rng, why) {
  const S = G.S, n = S.nations[t.nation], P = dragonPower(d);
  d.raids++; d.lastRaid = { n: n.id, y: S.year };
  const D = Math.pow(t.pop, 0.85) * 0.12 * milPower(n) * (t.walls ? 1.6 : 1);
  const loss = why === 'territory' ? rng.range(0.05, 0.15) : rng.range(0.12, 0.35);
  t.pop *= 1 - loss;
  const gold = why === 'greed' ? Math.round(t.pop * rng.range(0.05, 0.15)) : 0;
  d.gold += gold;
  remember(n, 'd:' + d.id, why === 'territory' ? -25 : -55);
  const lead = { greed: `금은보화를 찾아`, territory: `영역을 지키려`, grudge: `옛 원한을 갚으려` }[why];
  // 보물고의 보물을 빼앗기도 한다
  let took = '';
  if (why === 'grudge' && t.id === n.capital) { const its = heldBy('n', n.id); if (its.length && rng.chance(0.35)) { const it = rng.pick(its); moveItem(it, { t: 'd', id: d.id }, null); took = ` 왕의 보물고에서 ${J(R.q(it), '도')} 사라졌다.`; } }
  if (t.pop < 60 && t.id !== n.capital && rng.chance(0.5)) { t.ruinWhy = `${R.d(d)}의 불길에 무너졌다`; G.hooks.ruinTown(t, `${lead} 날아온 ${J(R.d(d), '이')} ${J(R.t(t), '을')} 잿더미로 만들었다.${took}`); }
  else log('war', 2, `${lead} 날아온 ${J(R.d(d), '이')} ${R.t(t)}의 하늘을 덮었다. 사람들의 ${Math.round(loss * 100)}분의 1이 목숨을 잃었다.${took}`.replace(/(\d+)분의 1/, (m, p) => `${Math.max(2, Math.round(100 / p))}분의 1`), { x: t.x, y: t.y });
  // 성벽과 군대가 드물게 회복할 수 없는 상처를 낸다
  if (rng.chance(clamp(D / (P * 2500), 0, 0.035))) wound(d, { t: 'n', id: n.id }, `${R.t(t)}의 쇠뇌가 날개를 꿰뚫었다`);
}

export function wound(d, by, what, cause) {
  const S = G.S;
  d.wounds.push({ y: S.year, by, what });
  if (!d.grudges.some(g => g.t === by.t && g.id === by.id)) d.grudges.push({ t: by.t, id: by.id, y: S.year, why: '회복할 수 없는 상처' });
  if (by.t === 'h') { const h = S.heroes[by.id]; if (h && !d.grudges.some(g => g.t === 'n' && g.id === h.nation)) d.grudges.push({ t: 'n', id: h.nation, y: S.year, why: `${h.name}의 나라` }); }
  log('god', 3, `${what}. ${J(R.d(d), '은')} ${d.wounds.length===1?'처음으로':'다시'} 피를 흘렸고, 그 상처는 끝내 아물지 않았다. 드래곤은 그 일을 결코 잊지 않았다.`, locR(d.lair), cause);
}

// 드래곤은 때때로 지성체의 모습으로 마을을 찾는다. 아무도 알아보지 못한다
function disguise(d, rng) {
  const S = G.S;
  const ts = townsNear(d, 260).filter(t => t.pop >= 100);
  if (!ts.length) return;
  const t = rng.pick(ts), n = S.nations[t.nation], sp = S.species[n.sp];
  d.disguises++;
  const what = isEvil(d) ? rng.pick(['왕의 보물고가 어디인지 묻고는', '시장의 금붙이를 오래 들여다보고는', '성벽의 높이를 재듯 바라보고는'])
    : rng.pick(['아이들에게 먼 세계의 옛이야기를 들려주고는', '병든 노인의 머리맡에 앉았다가', '대장간에서 밤새 말없이 불을 바라보고는', '술집에서 노래 한 곡을 듣고는']);
  log('god', 1, `${R.t(t)}에 ${R.s(sp)} 모습의 낯선 나그네가 찾아왔다. 그는 ${what} 홀연히 떠났다. 그가 ${R.d(d)}${josa(d.name, '이라')}는 것은 아무도 몰랐다.`, { x: t.x, y: t.y });
  if (isEvil(d)) d.mark = t.id;
  else if (rng.chance(0.15)) castBless('bounty', { t: 'd', id: d.id }, { t: 'region', id: t.region }, rng, '나그네의 모습으로 머물다 떠나며');
}

function dragonEvent(c,stage,cat,importance,text,at,cause,data={}) {
  const k=G.S.chron.length;
  const e=log(cat,importance,text,at,cause);
  if(c){e.catastrophe={root:c.root,stage,...data};c.entries.push(k);}
  return k;
}

// 실제 육신 또는 활동지가 있는 신격만 용의 영역에서 만난다. 은거처는 공격 대상으로 삼지 않는다.
export function divineSite(S,im) {
  const h=im.hero==null?null:S.heroes[im.hero], b=im.beast==null?null:S.beasts[im.beast];
  if(h?.alive && !h.away) return {x:h.x,y:h.y};
  if(b?.alive && !b.dormant) return G.P.regions[b.region];
  return G.P.regions[im.errand?.region??im.home];
}
function catastropheDragonDuel(d,c,rng) {
  const S=G.S, center=G.P.regions[c.center];
  if(S.year-(d.catastropheClashYear??-Infinity)<12) return false;
  const foes=Object.keys(c.imms??{}).flatMap(id=>{
    const im=S.imms[id];
    if(!im||!['active','aiding','fallen'].includes(im.state))return [];
    const site=divineSite(S,im);
    if(!site||!Number.isFinite(site.x)||!Number.isFinite(site.y))return [];
    const range=dist(site,d)/K();
    const grudge=d.grudges.some(g=>g.t==='i'&&g.id===im.id);
    const opposed=d.from===im.domain || im.state==='fallen';
    const friendly=S.nations[d.guardOf]?.faith!=null && S.faiths[S.nations[d.guardOf].faith]?.deity===im.id;
    if(friendly || (!grudge&&!opposed&&!isEvil(d)) || range>(grudge?105:72) ||
        (!isEvil(d)&&!grudge&&range>45) || dist(site,center)>270*K())return [];
    return [{im,site,range,grudge,opposed}];
  });
  const f=rng.wpick(foes,f=>(1+(f.grudge?1.3:0)+(f.opposed?0.4:0))/(1+f.range/42));
  if(!f||!rng.chance(f.grudge?0.40:f.opposed?0.28:0.15))return false;
  const {im,site,grudge}=f, D=R.d(d), I=R.i(im), dp=Math.max(1,dragonPower(d)), ip=divineCombat(im);
  const clash=dragonEvent(c,'dragonDivineClash','god',3,
    `${J(D,'이')} ${grudge?'묵은 상처의 원한을 갚으려':'자기 영역 가까이 모습을 드러낸'} ${J(I,'에게')} 맞섰다.`,
    site,c.open,{dragon:d.id,immortal:im.id});
  d.catastropheClashYear=S.year;
  const immWins=rng.chance(clamp(0.68+(ip-dp)*0.007,0.28,0.94));
  let won=immWins?'immortal':'dragon', injury=null, killed=false;
  if(immWins){
    if(rng.chance(0.19)) killed=true;
    else if(rng.chance(0.55)){
      injury='dragon';
      wound(d,{t:'i',id:im.id},`${J(I,'이')} 드래곤의 비늘을 찢었다`,clash);
    }
  }else if(rng.chance(0.77)){
    injury='immortal';
    const loss=Math.min(Math.max(0,im.power-1),rng.range(0.8,1.8));
    im.power-=loss;
    rememberImmWound(im,{what:`드래곤 ${d.name}의 숨결에 덴 깊은 자국`,cause:D,loss,entry:S.chron.length});
  }
  if(!d.grudges.some(g=>g.t==='i'&&g.id===im.id))d.grudges.push({t:'i',id:im.id,y:S.year,why:'외면기의 격돌'});
  const story=killed?`${J(D,'이')} ${I}의 손에 쓰러졌다.${heldBy('d',d.id).length?' 둥지에 모아 둔 보물은 주인을 잃었다.':''}`
    :immWins?`${J(I,'이')} ${J(D,'을')} 물리쳤다.${injury==='dragon'?' 드래곤에게 아물지 않는 상처가 남았다.':''}`
    :`${J(D,'이')} ${J(I,'을')} 물러서게 했다.${injury==='immortal'?' 불멸자에게는 오랜 은거가 필요한 상처가 남았다.':''}`;
  dragonEvent(c,'dragonDivineResult','god',3,story,site,clash,{dragon:d.id,immortal:im.id,won,injury,killed});
  if(killed)dragonGone(d,`${I}의 손에 쓰러졌다`,{t:'i',id:im.id},rng);
  return true;
}

// 외면기의 선택만 별도 난수열을 쓴다. 이미 뒤쫓던 보물을 복제하거나 도중에 다른 소유자를 습격하지 않는다.
export function catastropheDragonYear(d) {
  const S=G.S,c=S.catastrophe, center=G.P.regions[c?.center];
  if(c?.stage!=='absence'||!center||S.year-c.openYear>=Math.min(40,c.duration??8)
    ||dist(d,center)>270*K()||dragonPower(d)<=4) return false;
  const rng=new RNG(hashStr('catastrophe-dragon|'+S.seed+'|'+c.root+'|'+S.year+'|'+d.id));
  if(d.treasureHunt) {
    if(d.treasureHunt.episode!==c.root)return false;
    dragonTreasureYear(d,rng,c);
    return true;
  }
  if(catastropheDragonDuel(d,c,rng))return true;
  if(S.year-c.openYear+2<Math.min(40,c.duration??8))dragonTreasureYear(d,rng,c);
  return !!d.treasureHunt;
}

// 불멸자와는 거의 싸우지 않는다. 싸우면 대개 진다
function immortalClash(d, rng) {
  const S = G.S;
  const foes = S.imms.filter(i => ['active', 'aiding', 'fallen'].includes(i.state));
  for (const im of foes) {
    const grudge = d.grudges.some(g => g.t === 'i' && g.id === im.id);
    if (!rng.chance((grudge ? 0.004 : 0.0004) * (isEvil(d) || im.state === 'fallen' ? 2 : 1))) continue;
    const dp = Math.max(1, dragonPower(d)); const ip = divineCombat(im); const immWins = rng.chance(clamp(0.79 + (ip - dp) * 0.005, 0.54, 0.97));
    const clash = S.chron.length;
    log('god', 3, `하늘이 두 쪽으로 갈라졌다. 불멸자 ${J(R.i(im), '과')} 드래곤 ${J(R.d(d), '이')} 맞붙은 것이다.`, locR(d.lair));
    if (immWins) {
      if (rng.chance(divineCounterWoundChance(dp, ip, 0.075))) { rememberImmWound(im, { what: `드래곤 ${d.name}의 숨결에 덴 자국`, cause: R.d(d), entry: clash }); }
      if (rng.chance(0.3)) { log('god', 3, `싸움 끝에 ${J(R.d(d), '은')} ${R.i(im)}의 손에 쓰러졌다. 다른 세계에서 온 이가 이 세계의 흙으로 돌아갔다.`, locR(d.lair)); dragonGone(d, `${R.i(im)}의 손에 쓰러졌다`, { t: 'i', id: im.id }, rng); return; }
      else if (rng.chance(0.5)) wound(d, { t: 'i', id: im.id }, `${J(R.i(im), '이')} 드래곤의 비늘을 찢었다`);
      else log('god', 2, `${J(R.d(d), '은')} ${R.i(im)}에게 밀려 둥지로 돌아갔다. 비늘 몇 장을 잃었을 뿐, 상처는 깊지 않았다.`, locR(d.lair));
    } else {
      rememberImmWound(im, { what: `드래곤 ${d.name}에게 입은 깊은 상처`, cause: R.d(d), entry: S.chron.length });
      log('god', 3, `${J(R.i(im), '은')} 드래곤 ${R.d(d)}에게 깊은 상처를 입고 물러났다. 불멸자가 이 세계 밖의 힘에 밀린 날이었다.`, locR(d.lair));
      if (!d.grudges.some(g => g.t === 'i' && g.id === im.id)) d.grudges.push({ t: 'i', id: im.id, y: S.year, why: '하늘에서의 싸움' });
    }
    return;
  }
}

// 원한이 깊은 나라는 군대를 모아 드래곤을 친다
function nationHunt(d, rng) {
  const S = G.S;
  for (const n of S.nations) {
    if (n.fallen == null && (n.memory?.['d:' + d.id] ?? 0) < -60 && S.towns[n.capital] && dist(S.towns[n.capital], d) < 220 * K() && rng.chance(0.004)) {
      const A = Math.sqrt(n.pop) * milPower(n);
      const p = clamp(0.01 + A / (dragonPower(d) * 40) * 0.08, 0.01, 0.1);
      log('war', 2, `${R.n(n)}${josa(n.name, '이')} 오랜 원한을 갚으려 군대를 모아 ${R.d(d)}의 둥지로 나아갔다.`.replace(/\$\{[^}]*\}/, ''), locR(d.lair));
      if (rng.chance(p)) {
        log('war', 3, `${R.n(n)}의 군대가 수많은 목숨을 바친 끝에 ${J(R.d(d), '을')} 쓰러뜨렸다. 창과 쇠뇌가 하늘을 메운, 세상이 오래 기억할 싸움이었다.`, locR(d.lair));
        n.pop *= 0.9; dragonGone(d, `${R.n(n)}의 군대에 쓰러졌다`, { t: 'n', id: n.id }, rng); return;
      }
      n.pop *= rng.range(0.82, 0.93); n.stability = Math.max(0, n.stability - 0.12);
      log('war', 2, `${R.n(n)}의 군대는 ${R.d(d)}의 숨결 앞에 무너졌다. 돌아온 이는 열에 하나도 되지 않았다.`, locR(d.lair));
      if (rng.chance(0.12)) wound(d, { t: 'n', id: n.id }, `${R.n(n)}의 마지막 창이 드래곤의 비늘 틈을 찔렀다`);
      else if (!d.grudges.some(g => g.t === 'n' && g.id === n.id)) d.grudges.push({ t: 'n', id: n.id, y: S.year, why: '둥지를 친 군대' });
      return;
    }
  }
}

// ── 전설의 영웅은 반드시 드래곤과 인연을 맺는다 ───────────
// 원한 / 배움 / 벗 / 기운을 타고남 / 드래곤의 피를 이음 — 다섯 가지 중 하나
export const BONDS = {
  grudge: '드래곤에게 품은 원한', taught: '드래곤에게 배운 사이', friend: '드래곤의 벗',
  blood: '드래곤의 기운을 타고남', child: '드래곤의 피를 이음',
};
// 아직 만나지 못했거나 끝내 이루지 못한 인연을 이미 이룬 것처럼 부르지 않는다
const BOND_WAIT = { taught: '드래곤에게 배우러 나선 길', friend: '드래곤을 벗으로 찾아 나선 길' };
const BOND_LOST = { taught: '드래곤에게 끝내 배우지 못함', friend: '드래곤을 끝내 만나지 못함' };
export const bondLabel = (kind, state) => state === 'pending' && BOND_WAIT[kind] ? BOND_WAIT[kind] : state === 'lost' && BOND_LOST[kind] ? BOND_LOST[kind] : BONDS[kind];
const bondTargets = h => {
  const S = G.S, n = S.nations[h.nation];
  return aliveDragons().map(d => ({
    d,
    near: n && S.towns[n.capital] ? dist(d, S.towns[n.capital]) < 420 * K() : true,
    hurt: d.lastRaid && n && d.lastRaid.n === n.id,
  }));
};
// 태어날 때 정해지는 것(blood·child)은 그 자리에서 이루어지고,
// 사람과 사람 사이의 일(grudge·taught·friend)은 맹세와 길로 이어진다
export function bindLegend(h, rng, avoid = []) {
  const S = G.S;
  if (h.dragonBond) return true;
  const skip = [...avoid, ...(h.dragonAvoid || [])];
  let ts = bondTargets(h).filter(t => !skip.includes(t.d.id));
  if (!ts.length) ts = bondTargets(h);
  if (!ts.length) return false;
  // 찾아가서 맺는 인연(배움·벗)은 닿을 수 있는 둥지라야 한다.
  // 바다 건너뿐이라면 태어날 때부터 지닌 인연이나 원한이 맺힌다
  const reach = ts.some(t => t.near);
  const kind = rng.wpick(['child', 'blood', 'grudge', 'taught', 'friend'], k => ({
    child: ts.some(t => t.d.disguises > 0) ? 0.8 : 0,
    blood: 1.6,
    grudge: ts.some(t => t.hurt || isEvil(t.d)) ? 2 : 0.5,
    taught: reach ? 2 : 0, friend: reach ? 2 : 0,
  })[k]);
  const near = ts.filter(t => t.near);
  const pool = kind === 'child' ? ts.filter(t => t.d.disguises > 0)
    : kind === 'grudge' ? (ts.filter(t => t.hurt || isEvil(t.d)).length ? ts.filter(t => t.hurt || isEvil(t.d)) : ts)
      : kind === 'blood' ? ts
        : near; // 배움·벗은 닿을 수 있는 둥지라야 한다
  if (!pool.length) return false;
  const d = rng.wpick(pool, t => (t.near ? 3 : 1) * (kind === 'friend' || kind === 'taught' ? (isGood(t.d) ? 2 : 1) : 1)).d;
  h.dragonBond = { kind, d: d.id, since: S.year, state: kind === 'taught' || kind === 'friend' ? 'pending' : 'done' };
  const D = R.d(d), H = R.h(h), kd = DRAGON_KINDS[d.from];
  if (kind === 'blood') {
    h.stats.mag = Math.min(24, h.stats.mag + rng.int(1, 3));
    h.stats.str = Math.min(24, h.stats.str + rng.int(0, 2));
    gainDragonSpell(h, d);
    log('myth', 3, `${J(H, '이')} 태어나던 밤, ${R.n(S.nations[h.nation])}의 하늘에 ${kd.name}의 기운이 돌았다. 아이의 눈에는 ${J(D, '과')} 같은 빛이 있었고, 울음소리에 ${rng.pick(kd.words)}의 기운이 섞였다. 드래곤에게 배운 적 없이 드래곤의 말을 아는 아이였다.`, { x: h.x, y: h.y });
  } else if (kind === 'child') {
    h.stats.mag = Math.min(24, h.stats.mag + rng.int(2, 4));
    h.stats.str = Math.min(24, h.stats.str + rng.int(1, 3));
    h.dragonBlood = d.id;
    gainDragonSpell(h, d);
    if (!d.friends.includes(h.id)) d.friends.push(h.id);
    log('myth', 3, `${J(H, '의')} 어머니는 몇 해 전 마을에 머물다 간 낯선 나그네를 말하곤 했다. 그 나그네가 ${J(D, '이')} 사람의 모습으로 걸은 것임을 아는 이는 세상에 없었다. 아이는 사람으로 태어났으나 ${kd.name}의 피를 반쯤 이었다.`, { x: h.x, y: h.y });
  } else if (kind === 'grudge') {
    h.grudge = { t: 'd', id: d.id, victim: null, who: null, line: `${J(H, '은')} ${rng.pick(['잿더미가 된 고향을 등지고', '하늘이 어두워지던 그날을 잊지 않고', '묻을 것조차 남지 않은 자리에서'])} ${J(D, '에게')} 반드시 원한을 갚겠다고 맹세했다.` };
    log('hero', 2, `${J(H, '은')} 어려서부터 ${D}의 이름을 들으며 자랐다. 그 이름은 집집마다 다른 뜻으로 쓰였으나, 그에게는 하나였다.`, { x: h.x, y: h.y });
  } else {
    log('hero', 1, `${J(H, '은')} 어려서부터 ${D}의 이야기를 들으며 자랐다. 언젠가 그 둥지에 오르리라고, 그는 일찍부터 마음먹었다.`, { x: h.x, y: h.y });
  }
  return true;
}
// 핏줄로든 기운으로든, 드래곤의 말 하나를 태어날 때부터 안다
function gainDragonSpell(h, d) {
  const S = G.S, sid = d.spells.find(id => !h.spells.includes(id));
  if (sid == null) return;
  if (!heroLearn(h, sid, true)) return;
  const sp = S.spells[sid];
  if (!sp.knownBy.includes('h:' + h.id)) sp.knownBy.push('h:' + h.id);
  if (sp.firstLearned == null) sp.firstLearned = S.year;
}
// 찾아가 맺어지는 인연은 만남에서 이루어진다
function settleBond(h, d, kind) {
  const b = h.dragonBond;
  if (!b || b.state !== 'pending' || b.d !== d.id) return;
  b.kind = kind; b.state = 'done'; b.met = G.S.year;
}
// 전설이 아직 인연을 맺지 못했으면, 그 드래곤에게로 길을 돌린다
export function bondAim(h) {
  const b = h.dragonBond;
  if (!b || b.state !== 'pending') return null;
  const d = G.S.dragons[b.d];
  if (!d || !d.alive) { b.state = 'lost'; return null; }
  return { q: 'dragon', target: d.id };
}

// ── 영웅이 드래곤을 찾아간다 ────────────────
// mode: visit 말벗·가르침·선물 / slay 쓰러뜨리기 / steal 보물 훔치기
export function meetDragon(h, d, mode, rng) {
  const S = G.S, H = R.h(h), D = R.d(d);
  if (!d.alive) { log('hero', 1, `${J(H, '이')} 이르렀을 때 드래곤의 둥지는 비어 있었다.`, { x: h.x, y: h.y }); return; }
  const hates = d.grudges.some(g => (g.t === 'h' && g.id === h.id) || (g.t === 'n' && g.id === h.nation) || (g.t === 's' && g.id === h.sp));
  const die = cause => { h.diedTo = { t: 'd', id: d.id }; if (!(G.hooks.fallInstead && G.hooks.fallInstead(h, cause, rng, G.hooks.heroDies))) G.hooks.heroDies(h, cause); else h.diedTo = null; };
  if (mode === 'slay') {
    itemBattle(h, rng, D);
    const hp = h.stats.str * 1.3 + h.stats.mag * 0.8 + h.spells.filter(id => S.spells[id].effect === 'war').length * 3 + (G.hooks.heroItemDuel ? G.hooks.heroItemDuel(h) : 0) + (G.hooks.partyPower ? G.hooks.partyPower(h, 'duel') * 0.5 : 0) + (G.hooks.tactic && G.hooks.tactic(h, 'd') ? 3 : 0) + rng.range(0, 9);
    const dp = dragonPower(d) + rng.range(0, 12);
    slayScene(h, d, rng, hp, dp, die);
    return;
  }
  if (mode === 'steal') {
    const p = 0.08 + h.stats.wis * 0.02 + h.spells.filter(id => S.spells[id].effect === 'travel').length * 0.1;
    if (rng.chance(clamp(p, 0.05, 0.45))) {
      const loot = heldBy('d', d.id).filter(it => it.id !== d.item);
      if (loot.length) { const it = rng.pick(loot); moveItem(it, { t: 'h', id: h.id }, null); log('hero', 3, `${J(H, '이')} 잠든 ${D}의 둥지에 숨어들어 ${J(R.q(it), '을')} 훔쳐 냈다.`, { x: h.x, y: h.y }); }
      else { const g = Math.round(d.gold * 0.2); d.gold -= g; h.fame += 3; log('hero', 2, `${J(H, '이')} 잠든 ${D}의 둥지에서 금덩이를 한 자루 훔쳐 냈다.`, { x: h.x, y: h.y }); }
      for (const g of [{ t: 'h', id: h.id }, { t: 'n', id: h.nation }, { t: 's', id: h.sp }]) if (!d.grudges.some(x => x.t === g.t && x.id === g.id)) d.grudges.push({ ...g, y: S.year, why: '보물을 빼앗김' });
      log('god', 2, `잠에서 깬 ${J(D, '은')} 둥지가 빈 것을 알았다. 그 울부짖음이 산맥을 넘어 들렸다.`, locR(d.lair));
      return;
    }
    if (rng.chance(0.7)) die(`${D}의 둥지에서 보물을 훔치다 들켜 불에 탔다`);
    else log('hero', 1, `${J(H, '은')} ${D}의 둥지에 숨어들었다가 들킬 뻔하고 빈손으로 달아났다.`, { x: h.x, y: h.y });
    return;
  }
  // 말벗이 되러 찾아감
  const gifts = heldBy('h', h.id).filter(it => it.id !== d.item);
  // 이 드래곤과 맺으려던 인연이 아직 남아 있으면, 그 만남은 빈손으로 끝나지 않는다
  const owed = h.dragonBond && h.dragonBond.state === 'pending' && h.dragonBond.d === d.id ? 4 : 1;
  const W = {
    eat: (hates ? 5 : isEvil(d) ? 2 : 0.15) / owed,
    talk: 3 / owed,
    friend: (isGood(d) ? 3 : isEvil(d) ? 0.4 : 1.5) * owed,
    teach: d.spells.some(id => !h.spells.includes(id)) ? (h.stats.wis + h.stats.mag) / 6 * (isEvil(d) ? 0.5 : 1.2) * owed : 0,
    gift: d.gifts < 3 ? (isGood(d) ? 0.9 : 0.3) * owed : 0,
    bless: isEvil(d) ? 0.3 : 1,
    tribute: isEvil(d) && gifts.length ? 3 : 0,
  };
  let k = rng.wpick(Object.keys(W), x => W[x]);
  // 맺기로 되어 있던 인연이라면, 그 만남은 벗이 되거나 배우거나 선물을 받는 것으로 끝난다
  if (owed > 1 && !hates && k !== 'tribute') {
    const opts = ['friend'];
    if (d.spells.some(id => !h.spells.includes(id))) opts.push('teach');
    if (d.gifts < 3) opts.push('gift');
    k = rng.pick(opts);
  }
  if (k === 'eat') return die(hates ? `${D}의 원한을 산 나라의 사람이라, 둥지 앞에서 불에 탔다` : `${D}의 둥지에서 돌아오지 못했다`.replace('돌아오지 못했다', '먹이가 되었다'));
  h.fame += 2; d.visits = (d.visits || 0) + 1;
  log('hero', 2, `${J(H, '이')} ${D}의 둥지를 찾아갔다.${isEvil(d) ? ' 금은보화 위에 똬리를 튼 드래곤은 한쪽 눈만 떴다.' : ' 드래곤은 오랜만의 손님을 내려다보았다.'}`, { x: h.x, y: h.y });
  if (k === 'tribute') {
    const it = rng.pick(gifts); moveItem(it, { t: 'd', id: d.id }, null);
    log('hero', 2, `${J(H, '은')} 가져간 ${J(R.q(it), '을')} 드래곤 앞에 내려놓았다. ${J(D, '은')} 그것을 발톱으로 끌어당기더니, 값을 치르겠다고 했다.`, { x: h.x, y: h.y });
    const got = teach(h, d, rng) || bless(h, d, rng);
    settleBond(h, d, 'taught');
    return got;
  }
  if (k === 'talk') return void log('hero', 1, `${J(D, '은')} ${J(H, '과')} 밤새 이야기를 나누었다. 이 세계에는 없는 별자리와 바다와 왕국의 이야기였다.`, { x: h.x, y: h.y });
  if (k === 'friend') {
    if (!d.friends.includes(h.id)) d.friends.push(h.id);
    h.dragonFriend = d.id;
    settleBond(h, d, 'friend');
    return void log('hero', 3, `${J(D, '은')} ${J(H, '을')} 벗으로 삼았다. 다른 세계에서 온 이와 이 세계의 필멸자 사이에 우정이 맺혔다.`, { x: h.x, y: h.y });
  }
  if (k === 'teach') { if (teach(h, d, rng)) settleBond(h, d, 'taught'); return; }
  if (k === 'gift') {
    d.gifts++;
    settleBond(h, d, 'taught');
    makeItem({ t: 'd', id: d.id }, rng, { t: 'h', id: h.id }, `${R.h(h)}에게 주려고 둥지의 보물을 골라`);
    return;
  }
  bless(h, d, rng);
}
// ── 영웅과 드래곤의 싸움: 연대기에 장면으로 적는다 ───────────
// 기록에 있는 것(마법·보물·일행·드래곤의 옛 상처)만 가지고 beat를 고른다
const ROLE_BEAT = {
  priest: '기도를 올려 무너지는 바위를 붙들었다', mage: '주문으로 드래곤의 눈앞을 흐렸다',
  sage: '비늘이 겹치는 자리를 일러 주었다', hunter: '날개의 얇은 곳을 골라 화살을 박았다',
  general: '방패를 들어 뒤를 막아 섰다', adventurer: '옆구리로 파고들어 발톱을 붙들었다',
  seer: '다음 숨결이 올 자리를 먼저 외쳤다', ruler: '물러서는 이들을 제자리에 세웠다',
};
function slayScene(h, d, rng, hp, dp, die) {
  const S = G.S, H = R.h(h), D = R.d(d), kind = DRAGON_KINDS[d.from];
  const at = { x: h.x, y: h.y };
  const party = (h.party || []).map(i => S.heroes[i]).filter(c => c && c.alive);
  const war = h.spells.filter(id => S.spells[id].effect === 'war');
  const guard = h.spells.filter(id => S.spells[id].effect === 'ward');
  const items = heldBy('h', h.id);
  const full = !!h.legend || h.fame >= 14;
  const margin = hp - dp;

  log('hero', 2, `${J(H, '이')} ${D}의 둥지 앞에서 칼을 뽑았다. 드래곤이 몸을 일으키자 ${rng.pick(['그림자가 골짜기를 모두 덮었다', '발밑의 돌이 울렸다', '쌓인 금붙이가 무너져 내렸다', '하늘빛이 한 번에 바뀌었다'])}. 비늘은 ${kind.scales}이었다.`, at);

  // 첫 숨결을 무엇으로 받아 냈는가
  if (full) {
    const by = guard.length ? `${J(R.m(S.spells[guard[0]]), '을')} 외워 그 숨결을 받아 냈다`
      : items.length ? `${J(R.q(items[0]), '이')} 그 숨결을 한 번 막아 냈다`
        : war.length ? `${J(R.m(S.spells[war[0]]), '으로')} 숨결을 갈라 놓았다`
          : '바위 뒤로 몸을 던져 간신히 숨을 돌렸다';
    log('hero', 1, `첫 숨결은 ${kind.breath}이었다. ${J(H, '은')} ${by}. 그러나 두 번째 숨결이 곧 왔다.`, at);
  }

  // 일행이 빛나는 순간, 혹은 홀로인 자의 수
  if (party.length && rng.chance(full ? 0.9 : 0.5)) {
    const c = rng.pick(party);
    log('hero', 1, `${J(R.h(c), '이')} ${ROLE_BEAT[c.role] || '제 자리를 지켰다'}. 그 틈에 ${J(H, '은')} 한 걸음 더 다가섰다.`, at);
  } else if (full && war.length) {
    log('hero', 1, `${J(H, '은')} 아는 말을 차례로 썼다. ${war.slice(0, 2).map(id => R.m(S.spells[id])).join(', ')}. 드래곤은 그 모두를 견뎠다.`, at);
  }

  // 드래곤의 옛 상처는 늘 노려진다
  if (full && (d.wounds || []).length) log('hero', 1, `${J(H, '은')} ${D}의 몸에 남은 옛 상처를 보았다. 다른 누군가가 먼저 와서 남긴 자리였다.`, at);

  // 판이 갈리는 순간
  if (full) {
    if (margin > 10) log('hero', 2, `숨결과 숨결 사이가 점점 길어졌다. 천 해를 산 몸에도 지치는 때가 있다는 것을, 그날 ${J(H, '은')} 알았다.`, at);
    else if (margin > -4) log('hero', 2, `${rng.pick(['두 해가 서쪽으로 기울 때까지', '세 달이 모두 떠오를 때까지', '골짜기의 눈이 다 녹을 때까지'])} 싸움은 끝나지 않았다. 한 번은 ${J(H, '이')} 끝났다고 모두가 생각한 순간도 있었다.`, at);
    else log('hero', 2, `${J(D, '은')} 날지도 않았다. 이 싸움에서 움직인 것은 사람 쪽뿐이었다.`, at);
  }

  if (hp > dp) {
    h.fame += 12;
    if (full) {
      const spot = rng.pick(['숨을 들이켜느라 열린 목덜미', '비늘이 겹치지 않는 앞발 안쪽', '옛 상처가 아물다 만 자리', '날개가 몸에 붙는 자리']);
      log('hero', 2, `마지막에 ${J(H, '이')} 들어간 곳은 ${spot}${josa(spot, '이었')}다.`, at);
    }
    log('hero', 3, `${J(H, '이')} 마침내 ${J(D, '을')} 쓰러뜨렸다. 다른 세계에서 온 이를 필멸자의 손으로 베어 낸, 세상이 끝날 때까지 노래로 불릴 싸움이었다.`, at);
    if (full) log('god', 2, `${J(D, '이')} 쓰러진 자리에 서리가 걷혔다. ${kind.name}의 드래곤이 이 세계에 머문 것은 ${(S.year - d.arrived).toLocaleString()}해였다.`, locR(d.lair));
    dragonGone(d, `${R.h(h)}의 손에 쓰러졌다`, { t: 'h', id: h.id }, rng);
    honor(h, 1);
    return;
  }
  if (hp > dp * 0.8 && rng.chance(0.3)) { wound(d, { t: 'h', id: h.id }, `${H}의 칼이 드래곤의 눈 하나를 앗아 갔다`); honor(h, 4); }
  if (rng.chance(0.75)) die(`${D}의 숨결에 쓰러졌다`);
  else {
    if (party.length && rng.chance(0.4)) {
      const c = rng.pick(party);
      c.diedTo = { t: 'd', id: d.id };
      if (G.hooks.heroDies) G.hooks.heroDies(c, `${J(R.h(h), '을')} 끌어내다 ${D}의 숨결에 쓰러졌다`);
    }
    log('hero', 2, `${J(H, '은')} ${D}의 숨결을 피해 간신히 살아 도망쳤다.${full ? ' 그 뒤로 그는 드래곤의 이야기가 나올 때마다 말을 아꼈다.' : ''}`, at);
  }
}

function teach(h, d, rng) {
  const S = G.S, sid = d.spells.find(id => !h.spells.includes(id));
  if (sid == null) return false;
  const s = S.spells[sid]; if (!heroLearn(h, sid)) return false;
  d.taught++; h.fame += 3;
  if (!s.knownBy.includes('h:' + h.id)) s.knownBy.push('h:' + h.id);
  const first = s.firstLearned == null; if (first) s.firstLearned = S.year;
  log('magic', 3, `${J(R.d(d), '이')} ${R.h(h)}에게 드래곤의 마법 ${R.m(s)}(${EFFECTS[s.effect]})${josa(s.name, '을')} 가르쳤다.${first ? ' 인간도 불멸자도 알지 못하던 마법이었다. 이 마법은 드래곤에게서만 배울 수 있다.' : ''}`, { x: h.x, y: h.y });
  return true;
}
function bless(h, d, rng) {
  const S = G.S;
  if (rng.chance(0.5)) castBless('shield', { t: 'd', id: d.id }, { t: 'hero', id: h.id }, rng, `${R.h(h)}의 앞길을 빌며`);
  else { const n = S.nations[h.nation]; const t = n && S.towns[n.capital]; if (t) castBless('bounty', { t: 'd', id: d.id }, { t: 'region', id: t.region }, rng, `${R.h(h)}의 고향을 위해`); }
  return true;
}

// 영웅이 찾아갈 만한 드래곤
export function dragonFor(h, mode, rng, want = null) {
  const ds = aliveDragons().filter(d => want == null || d.id === want);
  if (!ds.length) return null;
  if (want != null) return ds[0];
  const near = ds.filter(d => dist(d, h) < 260 * K());
  if (!near.length) return null;
  return rng.wpick(near, d => (mode === 'visit' ? (isGood(d) ? 2 : 1) : mode === 'slay' ? (isEvil(d) ? 3 : 0.3) : 1) / (1 + dist(d, h) / (80 * K())));
}

// 나라의 군사력에 수호 드래곤이 보태는 힘
export const guardianMul = n => n.guardian != null && G.S.dragons?.[n.guardian]?.alive ? 1.35 : 1;
