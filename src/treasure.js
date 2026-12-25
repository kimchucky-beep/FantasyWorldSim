// 보물: 세상을 지은 이·불멸자·권속·대마법사가 만든 물건. 대대로 전해지고, 잃어버려지고, 빼앗긴다.
import { G } from './state.js';
import { log, R, J, placeOf, locR, natName } from './chron.js';
import { josa, ADJS, makeWord } from './lang.js';
import { DOMAIN } from './data.js';
import { castCurse, casterPower } from './mystic.js';
import { bfs, pathTo, spawnUnit } from './civ.js';
import { makeMonster } from './monsters.js';
import { rememberHealingRemedy } from './goals.js';

// 보물마다 고유한 힘(boon) 하나와, 때로는 대가(bane) 하나를 지닌다.
// 왕실 보물도 실제로 지닌 사람과 곁의 동료에게만 작용한다.
export const BOONS = {
  valor:     { eff: 'war', duel: 6, say: '이것을 든 이의 칼에 용기가 깃든다' },
  returning: { eff: 'war', duel: 5, say: '던지면 반드시 주인의 손으로 돌아온다' },
  rally:     { eff: 'war', duel: 2, support: 'guard', say: '불면 흩어진 동료가 곁으로 모인다' },
  command:   { eff: 'rule', stat: { cha: 2 }, say: '이것을 지닌 이의 목소리에 힘을 더한다' },
  concord:   { eff: 'rule', support: 'guard', say: '곁의 동료들이 서로 등을 맡기게 한다' },
  bulwark:   { eff: 'ward', duel: 3, support: 'guard', say: '지닌 이와 곁에 선 동료들을 감싸 지킨다' },
  deflect:   { eff: 'ward', duel: 5, say: '지닌 이를 칼날이 비껴간다' },
  monsterbane: { eff: 'ward', duel: 4, say: '괴물들은 이것의 빛을 보면 물러난다' },
  arcane:    { eff: 'magic', mag: 2, stat: { mag: 2 }, say: '쥔 이의 마법을 깊게 한다' },
  might:     { eff: 'might', stat: { str: 2 }, say: '쥔 이의 팔에 바위를 밀어낼 힘이 깃든다' },
  charm:     { eff: 'charm', stat: { cha: 2 }, say: '보는 이의 마음이 절로 기운다' },
  mindful:   { eff: 'sight', stat: { wis: 2 }, say: '어지러운 생각이 가라앉고 이치가 또렷해진다' },
  seafarer:  { eff: 'travel', sea: 4, say: '지닌 이에게 순풍을 부르고 바다에서 길을 비춘다' },
  tide:      { eff: 'bounty', sea: 3, support: 'supply', say: '고기가 주인의 그물에 들어 동료의 끼니가 된다' },
  rain:      { eff: 'bounty', support: 'supply', say: '메마른 길에서도 지닌 이와 동료에게 마실 물을 내어 준다' },
  forge:     { eff: 'war', duel: 3, support: 'guard', say: '이것으로 손본 동료들의 무기가 좀처럼 무뎌지지 않는다' },
  trade:     { eff: 'rule', stat: { cha: 1, wis: 1 }, say: '지닌 이가 장터에서 사람과 물건의 가치를 읽게 돕는다' },
  fortune:   { eff: 'luck', duel: 3, say: '지닌 이에게는 우연이 늘 좋은 쪽으로 구른다' },
  plaguebane:{ eff: 'life', support: 'heal', say: '열병으로 앓는 지닌 이와 그 곁의 동료를 돌본다' },
  wisdom:    { eff: 'sight', stat: { wis: 2 }, say: '지닌 이의 생각을 맑게 해 배움이 빨라진다' },
  foresight: { eff: 'sight', stat: { wis: 1 }, support: 'guard', say: '지닌 이와 동료에게 닥칠 위험을 비춘다' },
  healing:   { eff: 'life', support: 'heal', say: '지닌 이와 곁에서 돌보는 동료를 낫게 한다' },
  longlife:  { eff: 'life', life: 1.6, say: '지닌 이의 수명을 길게 늘인다' },
  youth:     { eff: 'life', ageless: true, say: '지닌 동안은 늙지 않는다' },
  bounty:    { eff: 'bounty', support: 'supply', say: '지닌 이와 동료의 여행 식량이 마르지 않는다', sayBy: { 잔: '이것에 담긴 물은 마르지 않는다' } },
  harvest:   { eff: 'bounty', support: 'supply', say: '지닌 이와 곁의 동료에게 한 끼를 내어 준다' },
  swift:     { eff: 'travel', duel: 2, speed: 1.2, say: '지닌 이를 바람처럼 실어 나른다' },
};
export const BANES = {
  madness:   { stat: { wis: -2 }, say: '지닌 이의 마음을 조금씩 갉아먹는다' },
  greed:     { covet: 2.5, say: '보는 이마다 그것을 탐내, 다툼이 끊이지 않는다' },
  bloodlust: { corrupt: true, say: '피를 부른다. 지닌 이는 칼을 거두기 어렵다' },
  withering: { stat: { str: -2 }, say: '지닌 이의 몸이 조금씩 여윈다' },
  lifedrain: { life: 0.6, say: '지닌 이의 수명을 갉아먹는다' },
  corruption:{ corrupt: true, say: '지닌 이를 조금씩 비틀어 놓는다' },
  beacon:    { lure: true, say: '괴물들을 불러들인다' },
  distrust:  { stat: { cha: -2 }, say: '지닌 이를 아무도 믿지 않게 된다' },
  clinging:  { cling: true, say: '한번 쥔 손을 놓아주지 않아, 주인이 죽으면 함께 묻힌다' },
};
// 생김새에 어울리는 힘들 (앞의 것일수록 흔하다)
export const ITEM_KINDS = [
  { kind: '검', boons: ['valor', 'monsterbane', 'might', 'deflect', 'command'] },
  { kind: '창', boons: ['returning', 'valor', 'monsterbane', 'fortune'] },
  { kind: '왕관', sturdy: true, boons: ['command', 'concord', 'charm', 'foresight', 'wisdom'] },
  { kind: '홀', sturdy: true, boons: ['command', 'concord', 'charm', 'arcane', 'wisdom', 'trade'] },
  { kind: '방패', boons: ['bulwark', 'monsterbane', 'deflect'] },
  { kind: '갑옷', boons: ['deflect', 'bulwark', 'might', 'longlife'] },
  { kind: '지팡이', boons: ['arcane', 'healing', 'wisdom', 'rain', 'harvest'] },
  { kind: '반지', sturdy: true, boons: ['arcane', 'foresight', 'charm', 'command', 'swift', 'fortune', 'deflect', 'longlife', 'youth'] },
  { kind: '거울', boons: ['foresight', 'mindful', 'wisdom', 'arcane', 'charm'] },
  { kind: '뿔피리', boons: ['rally', 'valor', 'monsterbane'] },
  { kind: '잔', boons: ['bounty', 'healing', 'longlife', 'concord'] },
  { kind: '씨앗 주머니', boons: ['harvest', 'rain', 'healing', 'bounty'] },
  { kind: '망토', boons: ['swift', 'deflect', 'arcane', 'fortune'] },
  { kind: '낫', boons: ['harvest', 'rain', 'bounty'] },
  { kind: '그물', boons: ['tide', 'bounty', 'seafarer'] },
  { kind: '나침반', boons: ['seafarer', 'foresight', 'trade'] },
  { kind: '닻', sturdy: true, boons: ['seafarer', 'tide', 'bulwark'] },
  { kind: '종', sturdy: true, boons: ['concord', 'plaguebane', 'healing', 'rally'] },
  { kind: '두루마리', boons: ['mindful', 'wisdom', 'arcane', 'foresight'] },
  { kind: '모루', sturdy: true, boons: ['forge', 'valor', 'might'] },
  { kind: '하프', boons: ['charm', 'concord', 'healing'] },
  { kind: '저울', sturdy: true, boons: ['trade', 'concord', 'fortune'] },
  { kind: '팔찌', sturdy: true, boons: ['might', 'fortune', 'charm', 'deflect'] },
  // 괴수와 드래곤의 몸에서 나온 것(만들어지는 것이 아니라 남는 것): 무작위로 빚는 보물에는 쓰이지 않는다
  { kind: '송곳니', part: 'beast', sturdy: true, boons: ['valor', 'monsterbane', 'deflect'] },
  { kind: '발톱', part: 'beast', sturdy: true, boons: ['returning', 'valor', 'swift'] },
  { kind: '가죽', part: 'beast', sturdy: true, boons: ['deflect', 'bulwark', 'swift'] },
  { kind: '뿔', part: 'beast', sturdy: true, boons: ['monsterbane', 'healing', 'arcane'] },
  { kind: '깃', part: 'beast', sturdy: true, boons: ['swift', 'foresight', 'wisdom'] },
  { kind: '심장', part: 'beast', sturdy: true, boons: ['longlife', 'valor', 'healing'] },
  { kind: '눈', part: 'beast', sturdy: true, boons: ['foresight', 'wisdom', 'arcane'] },
  { kind: '비늘', part: 'dragon', sturdy: true, boons: ['bulwark', 'deflect', 'monsterbane'] },
  { kind: '이빨', part: 'dragon', sturdy: true, boons: ['valor', 'monsterbane', 'returning'] },
  { kind: '용의 심장', part: 'dragon', sturdy: true, boons: ['longlife', 'healing', 'arcane', 'youth'] },
  { kind: '용의 눈', part: 'dragon', sturdy: true, boons: ['foresight', 'wisdom', 'arcane'] },
];
// 보물의 등급: 힘 0(허름한)에서 5(전설의)까지. 힘의 세기는 등급에 비례한다
export const GRADES = ['허름한', '쓸 만한', '빼어난', '대단한', '진귀한', '전설의'];
export const gradeOf = it => GRADES[it.power ?? 3] || '대단한';
const KIND = Object.fromEntries(ITEM_KINDS.map(k => [k.kind, k]));
// 몬스터와 싸우는 동안 부서질 수 있는가: 전설의 보물과 질긴 것(반지·왕관·몸에서 나온 것 등)은 부서지지 않는다
export const breakable = it => (it.power ?? 3) < 5 && !(KIND[it.kind] && KIND[it.kind].sturdy);
// 예전 세계의 보물: 종류에서 결정적으로 힘을 정해 준다
function ensureEff(it) {
  if (!it.boon) { const ks = (KIND[it.kind] || ITEM_KINDS[0]).boons.filter(b => b !== 'youth'); it.boon = ks[it.id % ks.length]; it.bane = it.bane ?? null; }
  return it;
}
export const boonOf = it => BOONS[ensureEff(it).boon];
export const baneOf = it => ensureEff(it).bane ? BANES[it.bane] : null;
export const boonSay = it => { const b = boonOf(it); return (b.sayBy && b.sayBy[it.kind]) || b.say; };
export const itemSay = it => { const c = baneOf(it); return c ? `${boonSay(it)}. 그러나 ${c.say}` : boonSay(it); };
// 예전 코드와 맞추기: kindOf(it).say / .eff / 수치들
export const kindOf = it => ({ ...boonOf(it), kind: it.kind, say: itemSay(it) });
const fillT = (t, v) => t.replace(/\{(\w+)\}(이|은|을|과)?/g, (m, k, p) => p ? J(v[k], p) : v[k]);
const K = p => ({ 0: 0.2, 1: 0.4, 2: 0.7, 3: 1, 4: 1.4, 5: 1.8 })[p ?? 3];
const items = () => (G.S.items || (G.S.items = []));
export const holderTok = it => { const S = G.S, h = it.holder; return h.t === 'n' ? R.n(S.nations[h.id]) : h.t === 'h' ? R.h(S.heroes[h.id]) : h.t === 'd' ? R.d(S.dragons[h.id]) : h.t === 'site' ? R.x(S.sites[h.id]) : h.t === 'b' ? R.b(S.beasts[h.id]) : h.t === 'w' ? R.w(S.hordes[h.id]) : h.t === 'folk' ? `${placeOf(h.region)}의 백성` : placeOf(h.region); };

export function makeItem(maker, rng, holder, why) {
  const S = G.S;
  // 만든 이의 힘이 곧 등급이지만, 솜씨가 늘 최고는 아니다: 평범한 물건에 그치는 것도 있다
  const power = Math.max(0, casterPower(maker) - (maker.t === 'o' ? 0 : rng.wpick([0, 1, 2], v => [5, 3, 1.5][v])));
  const tpl = rng.pick(ITEM_KINDS.filter(k => !k.part));
  const im = maker.t === 'i' ? S.imms[maker.id] : null;
  // 늙지 않는 힘은 아주 드물고, 대개 무거운 대가가 따른다
  const boon = rng.wpick(tpl.boons, b => b === 'youth' ? 0.12 : 1 / (1 + tpl.boons.indexOf(b) * 0.35));
  const dark = (im && (im.moral < -0.2 || ['dark', 'death', 'war'].includes(im.domain))) || (maker.t === 'h' && S.heroes[maker.id].moral && (S.heroes[maker.id].moral.mercy + S.heroes[maker.id].moral.honor) < -0.6);
  const baneP = (dark ? 0.6 : 0.22) + (boon === 'youth' ? 0.5 : 0) + (power >= 3 ? 0.08 : 0);
  const banes = Object.keys(BANES).filter(k => !(k === 'lifedrain' && (boon === 'longlife' || boon === 'youth')) && !(k === 'withering' && (boon === 'harvest' || boon === 'bounty')));
  const bane = rng.chance(Math.min(0.9, baneP)) ? rng.pick(banes) : null;
  const dom = maker.t === 'i' ? DOMAIN[S.imms[maker.id].domain] : null;
  const word = dom ? rng.pick(dom.concepts) : rng.pick(['별', '새벽', '바람', '뿌리', '심장', '그림자', '달', '서리', '불꽃', '기억']);
  const name = rng.chance(0.6) ? `${word}의 ${tpl.kind}` : `${rng.pick(ADJS)} ${tpl.kind}`;
  const it = { id: items().length, name, native: makeWord(S.langs[0], rng, 2), kind: tpl.kind, boon, bane, power, maker, year: S.year, holder, moves: 0, destroyed: null };
  registerItem(it);
  const who = maker.t === 'o' ? R.o() : maker.t === 'i' ? R.i(S.imms[maker.id]) : maker.t === 'd' ? R.d(S.dragons[maker.id]) : R.h(S.heroes[maker.id]);
  const where = holder.t === 'lost' ? `아무도 모르는 ${holderTok(it)} 깊은 곳에 숨겨졌다` : holder.t === 'site' ? `${holderTok(it)}에 놓였다` : holder.t === 'd' ? `${holderTok(it)}의 둥지에 쌓였다` : `${holderTok(it)}의 것이 되었다`;
  log('magic', power >= 3 ? 3 : 2, `${J(who, '이')} ${why ? why + ' ' : ''}${R.q(it)}(${it.native})${josa(it.native, '을')} 만들었다. ${itemSay(it)}. 그것은 ${where}.`, holderLoc(it));
  if (maker.t === 'i' && S.imms[maker.id].temper === 'cruel' && rng.chance(0.4)) castCurse('blight', maker, { t: 'item', id: it.id }, rng, '그 보물에');
  return it;
}
// 만든 이 없이 남은 보물(유품·몸의 일부·물려받은 물건)을 세상에 더한다
export function addItem(fields) {
  const it = { id: items().length, moves: 0, destroyed: null, bane: null, native: '', year: G.S.year, ...fields };
  registerItem(it);
  return it;
}
// 보물이 부서지거나 사라진다. 지닌 이에게 걸렸던 힘도 함께 거둔다. 글에서 {item}은 보물 이름으로 바뀐다
export function breakItem(it, text, imp = 1) {
  const S = G.S; if (it.destroyed != null) return;
  const loc = holderLoc(it);
  const old = it.holder.t === 'h' ? S.heroes[it.holder.id] : null;
  if (old) onLose(it, old);
  it.destroyed = S.year; it.holder = { t: 'gone' }; delete it.royalNation;
  if (old) refreshStats(old);
  if (text) log('magic', imp, text.replace(/\{item(?::(은|이|을|와|과))?\}/g, (m, j) => j ? J(R.q(it), j) : R.q(it)), loc);
}
export function holderLoc(it) {
  const S = G.S, h = it.holder;
  if (h.t === 'n') { const n = S.nations[h.id]; const t = S.towns[n.capital]; return t ? { x: t.x, y: t.y } : null; }
  if (h.t === 'h') { const x = S.heroes[h.id]; return { x: x.x, y: x.y }; }
  if (h.t === 'site') { const s = S.sites[h.id]; return { x: s.x, y: s.y }; }
  if (h.t === 'd') { const d = S.dragons[h.id]; return { x: d.x, y: d.y }; }
  if (h.t === 'lost' || h.t === 'folk') return locR(h.region);
  if (h.t === 'b') { const b = S.beasts[h.id]; return b ? { x: b.x, y: b.y } : null; }
  if (h.t === 'w') { const w = S.hordes[h.id]; return w ? { x: w.x, y: w.y } : null; }
  return null;
}
export const heldBy = (t, id) => items().filter(it => it.destroyed == null && it.holder.t === t && it.holder.id === id);

// 손이 바뀐다
export function moveItem(it, to, how, royalNation = null) {
  const S = G.S;
  if (it.destroyed != null || (it.holder.t === to.t && it.holder.id === to.id && it.holder.region === to.region)) return;
  const from = holderTok(it), old = it.holder.t === 'h' ? S.heroes[it.holder.id] : null;
  const next = to.t === 'h' ? S.heroes[to.id] : null;
  if (next) makeRoom(next, it);
  if (old) onLose(it, old);
  const custody = (it.holder.t === 'n' && royalNation === it.holder.id) || (to.t === 'n' && it.royalNation === to.id);
  it.holder = to;
  if (!custody) it.moves++;
  if (royalNation == null) delete it.royalNation; else it.royalNation = royalNation;
  if (old) refreshStats(old);
  if (next) { onGain(it, next); refreshStats(next); }
  if (how) log('magic', custody ? 1 : it.power >= 3 ? 3 : 2, fillT(how, { item: R.q(it), from, to: holderTok(it) }), holderLoc(it));
  if (!custody && !it.saga && worthABook(it)) { it.saga = true; G.hooks.itemSaga && G.hooks.itemSaga(it); }
}
// 이야기책이 될 만한 보물인가: 연대기에 크게(중요도 3 이상) 남은 일이 다섯을 넘었을 때, 또는 손을 여섯 번 바꿨을 때.
// 예전에는 손을 정확히 여섯 번 바꿔야 했는데, 600년을 돌려도 그런 보물이 한 번도 나오지 않아 보물 책이 사실상 없었다.
// 손바뀜 횟수가 아니라 세상에 남긴 일로 따진다. 셋으로 하면 600년에 8~17권으로 이야기책의 절반이 보물이 되어, 다섯으로 했다
function worthABook(it) {
  const S = G.S, ks = (G.idx && G.idx['q:' + it.id]) || [];
  let big = 0; for (const k of ks) if (S.chron[k] && S.chron[k].imp >= 3) big++;
  return big >= 5 || it.moves >= 6;
}

// 영웅의 수명에 닿는 힘: 손에 넣을 때 걸고, 놓을 때 거둔다
function lifeFactor(it) { const b = boonOf(it), c = baneOf(it); return (b.life || 1) * (c && c.life ? c.life : 1); }
const lifeTotal = h => { const fs = Object.values(h.itemLife || {}); return Math.max(1, ...fs) * Math.min(1, ...fs); };
function scaleCarriedLife(h, factor) {
  if (factor === 1) return;
  if (h.lifeBeforeRing != null) h.lifeBeforeRing *= factor;
  else if (Number.isFinite(h.lifespan)) h.lifespan *= factor;
}
function onGain(it, h) {
  if (!h) return;
  if (boonOf(it).eff === 'life') rememberHealingRemedy(h, 'q:' + it.id);
  if (h.lifespan == null) return;
  if (boonOf(it).ageless) { if (h.lifespan !== Infinity) { h.lifeBeforeRing = h.lifespan; h.lifespan = Infinity; } return; }
  const f = lifeFactor(it);
  if (f !== 1) { const prior = lifeTotal(h); (h.itemLife ||= {})[it.id] = f; scaleCarriedLife(h, lifeTotal(h) / prior); }
}
function onLose(it, h) {
  if (!h) return;
  if (boonOf(it).ageless && h.lifeBeforeRing != null && !heldBy('h', h.id).some(i => i !== it && boonOf(i).ageless)) {
    if (h.lifespan === Infinity) h.lifespan = h.lifeBeforeRing;
    h.lifeBeforeRing = null;
  }
  const f = h.itemLife && h.itemLife[it.id];
  if (f) { const prior = lifeTotal(h); delete h.itemLife[it.id]; scaleCarriedLife(h, lifeTotal(h) / prior); }
}
// 국고와 개인의 소유를 구분한다. 왕실 물건도 왕의 개인 소지 한도를 사용한다.
export const HERO_ITEM_LIMIT = 10;
const rankItems = (a, b) => (b.power ?? 3) - (a.power ?? 3) || a.id - b.id;
const retainedFirst = (a, b) => Number(a.royalNation != null) - Number(b.royalNation != null) || rankItems(a, b);
function storage(it, h) {
  const S = G.S, P = G.P, royal = S.nations[it.royalNation], home = S.towns[h.home], n = S.nations[h.nation];
  if (royal && royal.fallen == null) return { t: 'n', id: royal.id };
  const region = P.regionOf[Math.floor(h.y) * P.W + Math.floor(h.x)] ?? home?.region ?? P.regions.find(r => r.land)?.id ?? 0;
  const here = S.towns[G.townAtRegion[region]];
  return n && n.fallen == null && here?.nation === n.id && here.ruined == null ? { t: 'n', id: n.id } : { t: 'lost', region };
}
function makeRoom(h, incoming) {
  const held = heldBy('h', h.id).filter(it => it !== incoming).sort(retainedFirst);
  while (held.length >= HERO_ITEM_LIMIT) {
    const it = held.pop(), dest = storage(it, h);
    moveItem(it, dest, dest.t === 'n' ? '{from}은 더 짊어질 수 없어 {item}을 {to}의 보물고에 맡겼다.' : '{from}은 더 짊어질 수 없어 {item}을 {to}에 남겨 두었다.');
  }
}
function registerItem(it) {
  if (it.holder.t === 'h') makeRoom(G.S.heroes[it.holder.id], it);
  items().push(it);
  if (it.holder.t === 'h') { const h = G.S.heroes[it.holder.id]; onGain(it, h); refreshStats(h); }
}
function clearStats(h) {
  if (!h.stats) return;
  for (const mods of Object.values(h.itemStat || {})) for (const [key, value] of Object.entries(mods)) h.stats[key] -= value;
  delete h.itemStat;
}
function refreshStats(h, held = heldBy('h', h.id)) {
  if (!h.stats) return;
  clearStats(h);
  const good = {}, bad = {};
  for (const it of held) {
    for (const [key, val] of Object.entries(boonOf(it).stat || {})) good[key] = Math.max(good[key] ?? 0, Math.max(1, Math.round(val * K(it.power))));
    for (const [key, val] of Object.entries(baneOf(it)?.stat || {})) bad[key] = Math.min(bad[key] ?? 0, Math.min(-1, Math.round(val * K(it.power))));
  }
  const mods = {};
  for (const key of new Set([...Object.keys(good), ...Object.keys(bad)])) {
    mods[key] = (good[key] ?? 0) + (bad[key] ?? 0); h.stats[key] += mods[key];
  }
  if (Object.keys(mods).length) h.itemStat = { equipped: mods };
}
// 개인 장비가 황제의 안정도나 지휘하는 군대 전체의 수치로 다시 새어 들어가지 않는다.
export function heroBaseStat(h, key) { return h.stats[key] - (h.itemStat?.equipped?.[key] ?? 0); }

export function normalizeTreasureCarriage() {
  // 예전 저장본의 초과분은 남긴다. 과거 사건이나 보물의 손바뀜 횟수는 다시 쓰지 않는다.
  const held = new Map(), S = G.S;
  for (const it of items()) if (it.destroyed == null && it.holder.t === 'h') {
    const group = held.get(it.holder.id) || []; group.push(it); held.set(it.holder.id, group);
  }
  for (const h of S.heroes) {
    const group = held.get(h.id) || [];
    if (S.treasureCarryVersion === 1 && group.length <= HERO_ITEM_LIMIT) continue;
    if (S.treasureCarryVersion !== 1 && h.itemLife) {
      const previous = Object.values(h.itemLife).reduce((p,v) => p * v, 1);
      const retained = Object.fromEntries(group.map(it => [it.id, lifeFactor(it)]).filter(([,v]) => v !== 1));
      h.itemLife = retained;
      scaleCarriedLife(h, lifeTotal(h) / previous);
    }
    group.sort(retainedFirst);
    for (const it of group.slice(HERO_ITEM_LIMIT)) {
      onLose(it, h); it.holder = storage(it, h); delete it.royalNation;
    }
    refreshStats(h, group.slice(0, HERO_ITEM_LIMIT));
  }
  S.treasureCarryVersion = 1;
}
export function returnRoyalTreasures(h, only = null) {
  for (const it of heldBy('h', h.id)) {
    if (it.royalNation == null || (only != null && it.royalNation !== only)) continue;
    const dest = storage(it, h);
    moveItem(it, dest, dest.t === 'n' ? '{from}이 지니던 왕실 보물 {item}이 {to}의 보물고로 돌아갔다.' : '{from}이 지니던 옛 왕실 보물 {item}이 {to}에 남았다.');
  }
}
export function equipRoyalTreasures() {
  const S = G.S, vaults = new Map(), carried = new Map();
  for (const it of items()) {
    if (it.destroyed != null) continue;
    if (it.holder.t === 'h' && it.royalNation != null) {
      const n = S.nations[it.royalNation], h = S.heroes[it.holder.id];
      if (!n || !h?.alive || h.away || n.fallen != null || n.ruler !== h.id || h.nation !== n.id) {
        if (h) returnRoyalTreasures(h, it.royalNation);
      }
    }
  }
  for (const it of items()) {
    if (it.destroyed != null) continue;
    if (it.holder.t === 'n') { const v = vaults.get(it.holder.id) || []; v.push(it); vaults.set(it.holder.id, v); }
    else if (it.holder.t === 'h') carried.set(it.holder.id, (carried.get(it.holder.id) || 0) + 1);
  }
  for (const [id, vault] of vaults) {
    const n = S.nations[id], h = S.heroes[n?.ruler];
    if (n?.fallen != null || !h?.alive || h.away || h.nation !== id) continue;
    const slots = HERO_ITEM_LIMIT - (carried.get(h.id) || 0);
    if (slots <= 0) continue;
    for (const it of vault.sort(rankItems).slice(0, slots)) moveItem(it, {t:'h', id:h.id}, '{to}이 {from}의 보물고에서 왕실 보물 {item}을 꺼내 몸에 지녔다.', id);
  }
}
// 보물에 따로 깃든 축복·저주 역시 소지자 기준으로만 읽는다.
const relicOmen = (held, key) => {
  if (!held.length) return 0;
  const ids = new Set(held.map(it => it.id));
  let power = 0;
  for (const c of G.S.curses) if (c.active && c.key === key && c.target.t === 'item' && ids.has(c.target.id)) power = Math.max(power, c.power ?? 1);
  return power;
};
export const heroSeaLuck = h => { let v = 0; for (const it of heldBy('h', h.id)) { const k = boonOf(it); if (k.sea) v = Math.max(v, Math.round(k.sea * (0.5 + K(it.power) * 0.5))); } return v; };
export const heroRelicSpeed = h => Math.max(1, ...heldBy('h', h.id).map(it => 1 + ((boonOf(it).speed ?? 1) - 1) * K(it.power)));
export const heroRelicSupport = (h, type) => Math.max(0, ...heldBy('h', h.id).filter(it => boonOf(it).support === type).map(it => K(it.power)));
export function heroItemDuel(h) {
  const best = new Map(), held = heldBy('h', h.id);
  for (const it of held) { const b = boonOf(it), v = ((b.duel || 0) + (b.mag || 0)) * K(it.power); best.set(it.boon, Math.max(best.get(it.boon) ?? 0, v)); }
  return [...best.values()].sort((a,b) => b-a).slice(0,3).reduce((p,v,i) => p + v / (2 ** i), 0) - relicOmen(held, 'blight');
}
// 탐낼 만한 보물: 이웃이 가진 것 (탐욕을 부르는 보물이 먼저)
export function covet(a, b) {
  const its = heldBy('n', b.id);
  if (!its.length) return null;
  const w = it => it.power * (baneOf(it)?.covet || 1);
  return its.sort((x, y) => w(y) - w(x))[0];
}
export const covetWeight = it => it.power * (baneOf(it)?.covet || 1);

// ── 이야기의 흐름에 따른 보물의 이동 ──
export function onCapitalTaken(a, b) { for (const it of heldBy('n', b.id)) moveItem(it, { t: 'n', id: a.id }, `{item}이 {from}의 보물고에서 {to}의 손으로 넘어갔다.`); }
export function onNationGone(n, by) {
  const S = G.S, cap = S.towns[n.capital];
  const its = items().filter(it => it.destroyed == null && ((it.holder.t === 'n' && it.holder.id === n.id) || it.royalNation === n.id)); if (!its.length) return;
  const list = arr => { const t = arr.map(it => R.q(it)); return t.length > 1 ? t.join(', ') + ' 모두' : J(t[0], '은'); };
  const imp = it => its.some(x => x.power >= 3) ? 3 : 2;
  // 보물이 여럿이어도 한 문장으로 묶어 적는다
  if (by) {
    const loc = cap ? { x: cap.x, y: cap.y } : null;
    for (const it of its) moveItem(it, { t: 'n', id: by.id }, null);
    log('magic', imp(), `${J(R.n(n), '이')} 사라지자 ${list(its)} ${J(R.n(by), '의')} 보물고로 넘어갔다.`.replace('의의', '의'), loc);
  } else if (n.departing === 'depart') {
    for (const it of its) breakItem(it);
    log('magic', imp(), `${list(its)} ${R.n(n)}의 사람들과 함께 세상을 떠났다.`);
  } else {
    const rid = cap ? cap.region : G.P.regions.find(r => r.land).id;
    for (const it of its) moveItem(it, { t: 'lost', region: rid }, null);
    log('magic', imp(), `${J(R.n(n), '이')} 사라지자 ${list(its)} 잊히고 말았다. 그것들은 지금도 ${placeOf(rid)} 어딘가에 묻혀 있다.`, locR(rid));
  }
}
// 여럿이 나누어 가진다: 값진 것부터 차례로 한 사람씩. 받는 이의 능력치도 함께 오른다
function divide(items, heirs, h, text) {
  const order = items.slice().sort((x, y) => y.power - x.power || x.id - y.id), hs = heirs.slice().sort((x, y) => x.id - y.id);
  order.forEach((it, i) => moveItem(it, { t: 'h', id: hs[i % hs.length].id }, text));
}
export function onHeroGone(h, far, cause = '') {
  const S = G.S, n = S.nations[h.nation];
  const P = G.P;
  returnRoyalTreasures(h);
  const ascended = h.immortalSince != null || (h.lifespan === Infinity && !S.species[h.sp].ageless);
  const here = () => P.regionOf[Math.floor(h.y) * P.W + (Math.floor(h.x) % P.W)];
  const held = heldBy('h', h.id);
  // 불멸을 얻어 떠나는 영웅·주인을 놓지 않는 보물은 따로 처리한다
  const rest = [], took = [];
  for (const it of held) {
    if (baneOf(it)?.cling && h.away !== 'depart') { moveItem(it, { t: 'lost', region: here() }, `{item}은 끝내 {from}의 손을 놓지 않았다. 그것은 주인과 함께 묻혔다.`); continue; }
    // 불멸을 얻은 영웅은 세상을 떠나기 전 보물을 어딘가에 숨겨 둔다. 그것을 감당할 이가 언젠가 찾아오도록.
    if (ascended && (h.away === 'depart' || h.away === 'hermit')) {
      const far2 = [];
      for (const r of P.regions) if (r.land && S.owner[r.id] < 0 && G.townAtRegion[r.id] == null) { const d = Math.hypot(r.x - h.x, r.y - h.y); if (d > 15 * P.W / 1024 && d < 120 * P.W / 1024) far2.push(r); }
      const site = S.sites.find(s => s.mystery && Math.hypot(s.x - h.x, s.y - h.y) < 120 * P.W / 1024 && G.rng.chance(0.4));
      const rid = far2.length ? G.rng.pick(far2).id : here();
      it.hiddenBy = h.id;
      const how = G.rng.pick(['언젠가 그것을 감당할 이가 찾아오리라 하며', '그 힘이 다시 전쟁을 부르지 않기를 바라며', '자신이 걸어온 길의 끝에 표식처럼', '아무에게도 그 자리를 말하지 않은 채']);
      if (site) moveItem(it, { t: 'site', id: site.id }, `세상을 떠나기 전, {from}은 {item}을 ${R.x(site)} 깊은 곳에 숨겼다. ${how}.`);
      else moveItem(it, { t: 'lost', region: rid }, `세상을 떠나기 전, {from}은 {item}을 ${placeOf(rid)}의 아무도 모르는 곳에 숨겼다. ${how}.`);
      continue;
    }
    if (h.away === 'depart') { breakItem(it); took.push(it); continue; }
    rest.push(it);
  }
  // 떠나며 가져간 보물은 한 문장으로 묶는다
  if (took.length) {
    const toks = took.map(it => R.q(it)), last = J(toks[toks.length - 1], '도');
    log('magic', took.some(it => it.power >= 3) ? 3 : 2, `${J(R.h(h), '은')} 세상을 떠나며 ${toks.length > 1 ? toks.slice(0, -1).join(', ') + ', ' : ''}${last} 가지고 갔다.`.replace('도도', '도'));
  }
  if (!rest.length) return;
  // 몬스터에게 죽었다면 몬스터가 가진다
  const to = h.diedTo;
  if (to && ((to.t === 'b' && S.beasts[to.id]?.alive) || (to.t === 'w' && S.hordes?.[to.id] && S.hordes[to.id].gone == null) || (to.t === 'd' && S.dragons[to.id]?.alive))) {
    for (const it of rest) moveItem(it, { t: to.t, id: to.id }, `{from}이 쓰러지자 {item}은 {to}의 손에 떨어졌다.`);
    return;
  }
  // 원정 중에 죽었다
  if (far) {
    const lead = h.companionOf != null ? S.heroes[h.companionOf] : null;   // 일행의 한 사람이 쓰러졌으면 이끌던 이와 남은 동료가 거둔다
    const mates = [...(h.party || []).map(id => S.heroes[id]), ...(lead ? [lead, ...(lead.party || []).map(id => S.heroes[id])] : []), ...S.heroes.filter(x => x.companionOf === h.id)].filter((x, i, a) => x && x.alive && a.indexOf(x) === i);
    if (mates.length) { divide(rest, mates, h, `{from}이 쓰러지자 곁을 지키던 {to}가 {item}을 나누어 거두었다.`.replace('{to}가', '{to}이')); return; }
    for (const it of rest) moveItem(it, { t: 'lost', region: here() }, `{from}이 홀로 쓰러진 자리에 {item}이 떨어져 그대로 잊혔다.`);
    return;
  }
  // 집에서 죽었다: 가문의 자손이 나누어 이어받는다
  const kin = S.heroes.filter(x => x.alive && x !== h && x.family === h.family && S.year - x.born >= x.adult && x.born > h.born);
  const heirs = kin.filter(x => x.nation === h.nation).length ? kin.filter(x => x.nation === h.nation) : kin;
  if (heirs.length) { divide(rest, heirs, h, `{from}이 남긴 {item}은 가문의 {to}에게 전해졌다.`); return; }
  for (const it of rest) {
    if (n && n.fallen == null) moveItem(it, { t: 'n', id: n.id }, `{from}이 남긴 {item}은 {to}에 대대로 전해졌다.`);
    else moveItem(it, { t: 'lost', region: here() }, `{from}이 쓰러진 자리에 {item}이 떨어져 그대로 잊혔다.`);
  }
}

// 몬스터와 싸우는 동안 부서질 수 있는 보물은 이기든 지든 부서질 수 있다
export function itemBattle(h, rng, foe) {
  for (const it of heldBy('h', h.id)) {
    if (!breakable(it)) continue;
    const p = Math.max(0.03, 0.2 - (it.power ?? 3) * 0.035);
    if (rng.chance(p)) breakItem(it, `${J(R.h(h), '이')} ${J(foe, '과')} 싸우는 동안 {item:은} 산산이 부서지고 말았다.`.replace('과과', '과'), (it.power ?? 3) >= 3 ? 3 : 2);
  }
}

// ── 해마다 ──
export function treasureYear(rng) {
  const S = G.S, P = G.P;
  for (const it of items()) {
    if (it.destroyed != null) continue;
    // 성소에 놓인 보물: 가까운 나라가 꺼내 온다
    if (it.holder.t === 'site') {
      const s = S.sites[it.holder.id];
      const t = [s.region, ...P.regions[s.region].nb].map(r => G.townAtRegion[r]).find(x => x != null);
      if (t != null && rng.chance(0.015)) { const n = S.nations[S.towns[t].nation]; moveItem(it, { t: 'n', id: n.id }, `{to}의 사람들이 {from}에 잠들어 있던 {item}을 꺼내 왔다.`); }
    }
  }
  holdersYear(rng);
  equipRoyalTreasures();
  // 대가는 실제 소지자에게만 작용한다
  for (const it of items()) {
    if (it.destroyed != null || !it.bane || it.holder.t !== 'h') continue;
    const c = BANES[it.bane], hd = it.holder;
    if (c.corrupt && rng.chance(0.25)) {
      const m = S.heroes[hd.id]?.moral;
      if (m) { const f = rng.pick(Object.keys(m)); m[f] = Math.max(-1, m[f] - 0.03); }
    }
    if (c.lure && rng.chance(0.006 * it.power)) {
      const loc = holderLoc(it); if (!loc) continue;
      const rid = P.regionOf[Math.floor(loc.y) * P.W + (Math.floor(loc.x) % P.W)];
      const c2 = bfs(rid, 0, 6, c => S.owner[c] < 0 && G.townAtRegion[c] == null && P.regions[c].land, 1).found[0];
      if (c2 == null) continue;
      const b = makeMonster({ region: c2, origin: 'lure' }, rng);
      log('nature', 2, `${R.q(it)}의 기운에 이끌려 ${J(R.b(b), '이')} ${placeOf(c2)}에 나타났다.`, locR(c2));
    }
  }
  // 대마법사가 보물을 만든다
  for (const h of S.heroes) if (h.alive && h.stats.mag >= 9 && h.spells.length >= 3 && rng.chance(0.002) && heldBy('h', h.id).length < 2) makeItem({ t: 'h', id: h.id }, rng, { t: 'h', id: h.id }, '평생의 마법을 쏟아부어');
}

// 잃어버린 보물은 파괴된 것이 아니다: 사냥꾼·농부·나물 캐는 이가 우연히 다시 찾기도 한다.
// 백성이나 나라가 가진 보물은 팔리거나 도둑맞거나 괴수의 침략 속에 잃어버려 홀연히 사라지기도 한다(그것도 파괴가 아니라 잃어버림).
const FINDERS = ['사냥꾼이 짐승을 쫓다가', '농부가 밭을 갈다가', '나물을 캐던 아낙이', '나무꾼이 땔감을 구하다가', '물가에서 빨래하던 아이가', '고기를 잡던 어부가', '약초꾼이 산자락을 헤매다'];
function holdersYear(rng) {
  const S = G.S, P = G.P;
  const townNear = rid => G.townAtRegion[rid] != null ? 2 : P.regions[rid].nb.some(r => G.townAtRegion[r] != null) ? 1 : 0;
  for (const it of items()) {
    if (it.destroyed != null) continue;
    const h = it.holder;
    if (h.t === 'lost') {
      const near = townNear(h.region);
      if (near && rng.chance(0.0008 + near * 0.001)) moveItem(it, { t: 'folk', region: h.region }, `${rng.pick(FINDERS)} {from}에서 낡은 {item}을 주워 갔다. 그것이 무엇인지 아는 이는 아직 없었다.`);
    } else if (h.t === 'folk') {
      if (rng.chance(0.012) && S.owner[h.region] >= 0 && S.nations[S.owner[h.region]]?.fallen == null) {
        const n = S.nations[S.owner[h.region]];
        moveItem(it, { t: 'n', id: n.id }, `{from}이 간직하던 {item}의 소문이 퍼져, ${R.n(n)}의 관리가 이를 거두어 보물고에 들였다.`);
      } else if (rng.chance(0.012)) {
        const rid = rng.chance(0.5) ? h.region : (P.regions[h.region].nb.filter(r => P.regions[r].land)[0] ?? h.region);
        moveItem(it, { t: 'lost', region: rid }, rng.pick(['{from}이 장터의 떠돌이 상인에게 {item}을 헐값에 팔아 넘겼고, 그것은 어디론가 흘러가 자취를 감추었다.', '도둑이 {from}의 집에 들어 {item}을 훔쳐 달아났다. 그 뒤로 본 이가 없다.', '괴수가 마을을 덮치던 밤, {from}은 {item}을 잃어버렸다.']));
      }
    } else if (h.t === 'n') {
      const n = S.nations[h.id]; if (!n || n.fallen != null) continue;
      if (rng.chance(n.stability < 0.4 || (n.hunger || 0) > 0.15 ? 0.004 : 0.0012) && n.towns.length) {
        const tw = S.towns[rng.pick(n.towns)], monsters = S.beasts.some(b => b.alive && !b.dormant) || (S.hordes || []).some(w => w.gone == null);
        const why = (n.hunger || 0) > 0.15 ? 'sell' : n.stability < 0.4 ? 'steal' : monsters ? 'raid' : rng.pick(['sell', 'steal']);
        moveItem(it, { t: 'lost', region: tw.region }, why === 'sell' ? `곳간이 비자 {from}이 보물고의 {item}을 상인에게 팔았다. 산 이가 누구인지는 기록에 남지 않았다.` : why === 'steal' ? `도둑이 {from}의 보물고에 들어 {item}을 훔쳐 달아났다. 끝내 잡히지 않았다.` : `괴수가 ${R.t(tw)}을 덮친 혼란 속에 {from}은 {item}을 잃어버렸다.`);
      }
    } else if (h.t === 'b') {
      const b = S.beasts[h.id];
      if (!b || !b.alive) {
        const k = b && b.killer != null ? S.heroes[b.killer] : null;
        if (k && k.alive) moveItem(it, { t: 'h', id: k.id }, `{from}이 쓰러지자 그 둥지에 쌓였던 {item}은 {to}의 손에 들어왔다.`);
        else moveItem(it, { t: 'lost', region: b ? b.region : G.P.regions.find(r => r.land).id }, `{from}이 죽은 자리에 {item}이 남았다. 아무도 그것을 거두지 않았다.`);
      }
    } else if (h.t === 'w') {
      const w = S.hordes?.[h.id];
      if (!w || w.gone != null) {
        const k = w && w.slainBy != null ? S.heroes[w.slainBy] : null;
        if (k && k.alive) moveItem(it, { t: 'h', id: k.id }, `{from}이 쓸려 나가자 그들이 쥐고 있던 {item}은 {to}의 손에 들어왔다.`);
        else moveItem(it, { t: 'lost', region: w ? w.region : G.P.regions.find(r => r.land).id }, `{from}이 흩어진 자리에 {item}이 남았다.`);
      }
    }
  }
}

// 영웅의 보물 찾기
export function treasureTargets() { return items().filter(it => it.destroyed == null && (it.holder.t === 'lost' || it.holder.t === 'site' || it.holder.t === 'folk')); }
export function itemRegion(it) { const h = it.holder; return h.t === 'lost' || h.t === 'folk' ? h.region : h.t === 'site' ? G.S.sites[h.id].region : null; }
export function seekTreasure(h, it, rng) {
  const S = G.S;
  if (it.destroyed != null || !(it.holder.t === 'lost' || it.holder.t === 'site' || it.holder.t === 'folk')) return log('hero', 1, `${J(R.h(h), '이')} 찾아간 곳에 ${J(R.q(it), '은')} 이미 없었다.`);
  const supply = Math.max(heroRelicSupport(h, 'supply'), G.hooks.partyPower?.(h, 'supply') || 0) + relicOmen(heldBy('h',h.id), 'gleam');
  const p = 0.25 + supply * 0.03 + h.stats.wis * 0.03 + h.stats.str * 0.02 - (it.power - 1) * 0.08;
  if (rng.chance(p)) {
    h.fame += 3;
    moveItem(it, { t: 'h', id: h.id }, it.holder.t === 'folk' ? `${J(R.h(h), '이')} 소문을 좇아 {from}에게서 {item}을 후한 값을 치르고 사들였다.` : `${J(R.h(h), '이')} 오랜 여정 끝에 {from}에서 {item}을 찾아냈다.`);
  } else if (rng.chance(0.3)) G.hooks.heroDies(h, `${J(R.q(it), '을')} 찾다가 돌아오지 못했다`);
  else log('hero', 1, `${J(R.h(h), '은')} ${J(R.q(it), '을')} 찾아 헤맸지만 빈손으로 돌아섰다.`);
}
