// 보물: 세상을 지은 이·불멸자·권속·대마법사가 만든 물건. 대대로 전해지고, 잃어버려지고, 빼앗긴다.
import { G } from './state.js';
import { log, R, J, placeOf, locR, natName } from './chron.js';
import { josa, ADJS, makeWord } from './lang.js';
import { DOMAIN } from './data.js';
import { castCurse, casterPower } from './mystic.js';
import { bfs, pathTo, spawnUnit } from './civ.js';
import { makeMonster } from './monsters.js';

// 보물마다 고유한 힘(boon) 하나와, 때로는 대가(bane) 하나를 지닌다.
// 나라의 보물고에 있으면 나라에, 영웅의 손에 있으면 영웅에게 작용한다.
export const BOONS = {
  valor:     { eff: 'war', mil: 1.25, duel: 6, say: '이것을 든 군대는 쉽게 지지 않는다' },
  returning: { eff: 'war', mil: 1.12, duel: 5, say: '던지면 반드시 주인의 손으로 돌아온다' },
  rally:     { eff: 'war', mil: 1.15, say: '불면 흩어진 군대가 다시 모인다' },
  command:   { eff: 'rule', stab: 0.15, say: '이것을 지닌 이의 말을 사람들이 따른다' },
  concord:   { eff: 'rule', stab: 0.08, rel: 10, say: '다투던 이들도 이 앞에서는 입을 다문다' },
  bulwark:   { eff: 'ward', def: 1.35, duel: 3, say: '이것이 지키는 성문은 무너지지 않는다' },
  deflect:   { eff: 'ward', def: 1.1, duel: 5, say: '지닌 이를 칼날이 비껴간다' },
  monsterbane: { eff: 'ward', monster: 1.8, duel: 4, say: '괴물들은 이것의 빛을 보면 물러난다' },
  arcane:    { eff: 'magic', magic: 1.8, mag: 2, say: '쥔 이의 마법을 깊게 한다' },
  wisdom:    { eff: 'sight', research: 1.25, say: '지닌 이의 생각을 맑게 해, 배움이 빨라진다' },
  foresight: { eff: 'sight', stab: 0.05, research: 1.08, say: '먼 곳과 다가올 날을 비춘다' },
  healing:   { eff: 'life', growth: 1.2, say: '아픈 이를 낫게 하고 역병을 물리친다' },
  longlife:  { eff: 'life', life: 1.6, say: '지닌 이의 수명을 길게 늘인다' },
  youth:     { eff: 'life', ageless: true, say: '지닌 동안은 늙지 않는다' },
  bounty:    { eff: 'bounty', food: 1.25, say: '이것을 지닌 나라의 곳간은 마르지 않는다', sayBy: { 잔: '이것에 담긴 물은 마르지 않는다' } },
  harvest:   { eff: 'bounty', food: 1.2, say: '뿌리는 곳마다 곡식이 넘친다' },
  swift:     { eff: 'travel', duel: 2, speed: 1.2, say: '지닌 이를 바람처럼 실어 나른다' },
};
export const BANES = {
  madness:   { stab: -0.12, say: '지닌 이의 마음을 조금씩 갉아먹는다' },
  greed:     { covet: 2.5, say: '보는 이마다 그것을 탐내, 다툼이 끊이지 않는다' },
  bloodlust: { aggr: 0.06, say: '피를 부른다. 지닌 나라는 칼을 거두지 못한다' },
  withering: { food: 0.85, growth: 0.9, say: '그것이 놓인 땅은 조금씩 시든다' },
  lifedrain: { life: 0.6, say: '지닌 이의 수명을 갉아먹는다' },
  corruption:{ corrupt: true, say: '지닌 이를 조금씩 비틀어 놓는다' },
  beacon:    { lure: true, say: '괴물들을 불러들인다' },
  distrust:  { rel: -12, say: '지닌 이를 아무도 믿지 않게 된다' },
  clinging:  { cling: true, say: '한번 쥔 손을 놓아주지 않아, 주인이 죽으면 함께 묻힌다' },
};
// 생김새에 어울리는 힘들 (앞의 것일수록 흔하다)
export const ITEM_KINDS = [
  { kind: '검', boons: ['valor', 'monsterbane', 'deflect', 'command'] },
  { kind: '창', boons: ['returning', 'valor', 'monsterbane'] },
  { kind: '왕관', boons: ['command', 'concord', 'foresight', 'wisdom'] },
  { kind: '홀', boons: ['command', 'concord', 'arcane', 'wisdom'] },
  { kind: '방패', boons: ['bulwark', 'monsterbane', 'deflect'] },
  { kind: '갑옷', boons: ['deflect', 'bulwark', 'longlife'] },
  { kind: '지팡이', boons: ['arcane', 'healing', 'wisdom', 'harvest'] },
  { kind: '반지', boons: ['arcane', 'foresight', 'command', 'swift', 'deflect', 'longlife', 'youth'] },
  { kind: '거울', boons: ['foresight', 'wisdom', 'arcane'] },
  { kind: '뿔피리', boons: ['rally', 'valor', 'monsterbane'] },
  { kind: '잔', boons: ['bounty', 'healing', 'longlife'] },
  { kind: '씨앗 주머니', boons: ['harvest', 'healing', 'bounty'] },
  { kind: '망토', boons: ['swift', 'deflect', 'arcane'] },
  // 괴수와 드래곤의 몸에서 나온 것(만들어지는 것이 아니라 남는 것): 무작위로 빚는 보물에는 쓰이지 않는다
  { kind: '송곳니', part: 'beast', boons: ['valor', 'monsterbane', 'deflect'] },
  { kind: '발톱', part: 'beast', boons: ['returning', 'valor', 'swift'] },
  { kind: '가죽', part: 'beast', boons: ['deflect', 'bulwark', 'swift'] },
  { kind: '뿔', part: 'beast', boons: ['monsterbane', 'healing', 'arcane'] },
  { kind: '깃', part: 'beast', boons: ['swift', 'foresight', 'wisdom'] },
  { kind: '심장', part: 'beast', boons: ['longlife', 'valor', 'healing'] },
  { kind: '눈', part: 'beast', boons: ['foresight', 'wisdom', 'arcane'] },
  { kind: '비늘', part: 'dragon', boons: ['bulwark', 'deflect', 'monsterbane'] },
  { kind: '이빨', part: 'dragon', boons: ['valor', 'monsterbane', 'returning'] },
  { kind: '용의 심장', part: 'dragon', boons: ['longlife', 'healing', 'arcane', 'youth'] },
  { kind: '용의 눈', part: 'dragon', boons: ['foresight', 'wisdom', 'arcane'] },
];
// 보물의 등급: 힘 0(허름한)에서 5(전설의)까지. 힘의 세기는 등급에 비례한다
export const GRADES = ['허름한', '쓸 만한', '빼어난', '대단한', '진귀한', '전설의'];
export const gradeOf = it => GRADES[it.power ?? 3] || '대단한';
const KIND = Object.fromEntries(ITEM_KINDS.map(k => [k.kind, k]));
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
export const holderTok = it => { const S = G.S, h = it.holder; return h.t === 'n' ? R.n(S.nations[h.id]) : h.t === 'h' ? R.h(S.heroes[h.id]) : h.t === 'd' ? R.d(S.dragons[h.id]) : h.t === 'site' ? R.x(S.sites[h.id]) : placeOf(h.region); };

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
  items().push(it);
  if (holder.t === 'h') onGain(it, S.heroes[holder.id]);
  const who = maker.t === 'o' ? R.o() : maker.t === 'i' ? R.i(S.imms[maker.id]) : maker.t === 'd' ? R.d(S.dragons[maker.id]) : R.h(S.heroes[maker.id]);
  const where = holder.t === 'lost' ? `아무도 모르는 ${holderTok(it)} 깊은 곳에 숨겨졌다` : holder.t === 'site' ? `${holderTok(it)}에 놓였다` : holder.t === 'd' ? `${holderTok(it)}의 둥지에 쌓였다` : `${holderTok(it)}의 것이 되었다`;
  log('magic', power >= 3 ? 3 : 2, `${J(who, '이')} ${why ? why + ' ' : ''}${R.q(it)}(${it.native})${josa(it.native, '을')} 만들었다. ${itemSay(it)}. 그것은 ${where}.`, holderLoc(it));
  if (maker.t === 'i' && S.imms[maker.id].temper === 'cruel' && rng.chance(0.4)) castCurse('blight', maker, { t: 'item', id: it.id }, rng, '그 보물에');
  return it;
}
// 만든 이 없이 남은 보물(유품·몸의 일부·물려받은 물건)을 세상에 더한다
export function addItem(fields) {
  const S = G.S, it = { id: items().length, moves: 0, destroyed: null, bane: null, native: '', year: S.year, ...fields };
  items().push(it);
  if (it.holder.t === 'h') onGain(it, S.heroes[it.holder.id]);
  return it;
}
// 보물이 부서지거나 사라진다. 지닌 이에게 걸렸던 힘도 함께 거둔다. 글에서 {item}은 보물 이름으로 바뀐다
export function breakItem(it, text, imp = 1) {
  const S = G.S; if (it.destroyed != null) return;
  const loc = holderLoc(it);
  if (it.holder.t === 'h') onLose(it, S.heroes[it.holder.id]);
  it.destroyed = S.year; it.holder = { t: 'gone' };
  if (text) log('magic', imp, text.replace(/\{item(?::(은|이|을|와|과))?\}/g, (m, j) => j ? J(R.q(it), j) : R.q(it)), loc);
}
export function holderLoc(it) {
  const S = G.S, h = it.holder;
  if (h.t === 'n') { const n = S.nations[h.id]; const t = S.towns[n.capital]; return t ? { x: t.x, y: t.y } : null; }
  if (h.t === 'h') { const x = S.heroes[h.id]; return { x: x.x, y: x.y }; }
  if (h.t === 'site') { const s = S.sites[h.id]; return { x: s.x, y: s.y }; }
  if (h.t === 'd') { const d = S.dragons[h.id]; return { x: d.x, y: d.y }; }
  if (h.t === 'lost') return locR(h.region);
  return null;
}
export const heldBy = (t, id) => items().filter(it => it.destroyed == null && it.holder.t === t && it.holder.id === id);

// 손이 바뀐다
export function moveItem(it, to, how) {
  const S = G.S;
  const from = holderTok(it);
  if (it.holder.t === 'h') onLose(it, S.heroes[it.holder.id]);
  it.holder = to; it.moves++;
  if (to.t === 'h') onGain(it, S.heroes[to.id]);
  if (how) log('magic', it.power >= 3 ? 3 : 2, fillT(how, { item: R.q(it), from, to: holderTok(it) }), holderLoc(it));
  if (!it.saga && worthABook(it)) { it.saga = true; G.hooks.itemSaga && G.hooks.itemSaga(it); }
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
function onGain(it, h) {
  if (!h || h.lifespan == null) return;
  if (boonOf(it).ageless) { if (h.lifespan !== Infinity) { h.lifeBeforeRing = h.lifespan; h.lifespan = Infinity; } return; }
  const f = lifeFactor(it);
  if (f !== 1 && h.lifespan !== Infinity) { h.lifespan *= f; (h.itemLife || (h.itemLife = {}))[it.id] = f; }
}
function onLose(it, h) {
  if (!h) return;
  if (boonOf(it).ageless) { if (h.lifeBeforeRing != null) { h.lifespan = h.lifeBeforeRing; h.lifeBeforeRing = null; } return; }
  const f = h.itemLife && h.itemLife[it.id];
  if (f) { if (h.lifespan !== Infinity) h.lifespan /= f; delete h.itemLife[it.id]; }
}
// 나라와 영웅에게 주는 힘 (힘의 세기는 보물의 힘 1~3에 비례, 대가는 그대로)
export function nationItemMods(n) {
  const out = { mil: 1, def: 1, stab: 0, food: 1, magic: 1, research: 1, growth: 1, rel: 0, aggr: 0, monster: 1, lure: 0 };
  for (const it of heldBy('n', n.id)) {
    const k = boonOf(it), s = K(it.power), c = baneOf(it);
    if (k.mil) out.mil *= 1 + (k.mil - 1) * s; if (k.def) out.def *= 1 + (k.def - 1) * s;
    if (k.stab) out.stab += k.stab * s; if (k.food) out.food *= 1 + (k.food - 1) * s; if (k.magic) out.magic *= 1 + (k.magic - 1) * s;
    if (k.research) out.research *= 1 + (k.research - 1) * s; if (k.growth) out.growth *= 1 + (k.growth - 1) * s;
    if (k.rel) out.rel += k.rel * s; if (k.monster) out.monster *= 1 + (k.monster - 1) * s;
    if (c) {
      if (c.stab) out.stab += c.stab; if (c.food) out.food *= c.food; if (c.growth) out.growth *= c.growth;
      if (c.rel) out.rel += c.rel; if (c.aggr) out.aggr += c.aggr; if (c.lure) out.lure++;
    }
  }
  return out;
}
export function heroItemDuel(h) { let d = 0; for (const it of heldBy('h', h.id)) d += (boonOf(it).duel || 0) * K(it.power) + (boonOf(it).mag || 0); return d; }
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
  for (const it of heldBy('n', n.id)) {
    if (by) moveItem(it, { t: 'n', id: by.id }, `{item}은 {from}과 함께 {to}의 것이 되었다.`);
    else if (n.departing === 'depart') { it.destroyed = G.S.year; it.holder = { t: 'gone' }; log('magic', 2, `${J(R.q(it), '은')} ${R.n(n)}의 사람들과 함께 세상을 떠났다.`); }
    else moveItem(it, { t: 'lost', region: cap ? cap.region : G.P.regions.find(r => r.land).id }, `{from}이 사라지자 {item}도 잊히고 말았다. 그것은 지금도 어딘가에 묻혀 있다.`);
  }
}
export function onHeroGone(h, far) {
  const S = G.S, n = S.nations[h.nation];
  const P = G.P;
  const ascended = h.immortalSince != null || (h.lifespan === Infinity && !S.species[h.sp].ageless);
  for (const it of heldBy('h', h.id)) {
    // 쓰러진 곳이 싸움터면, 허름한 물건은 주인과 함께 부서진다
    if (far && it.power <= 1 && G.rng.chance(0.35)) { breakItem(it, `${J(R.h(h), '의')} {item:은} 그와 함께 부러지고 말았다.`.replace('의의', '의'), 1); continue; }
    if (baneOf(it)?.cling && h.away !== 'depart') {
      const rid = G.P.regionOf[Math.floor(h.y) * G.P.W + (Math.floor(h.x) % G.P.W)];
      moveItem(it, { t: 'lost', region: rid }, `{item}은 끝내 {from}의 손을 놓지 않았다. 그것은 주인과 함께 묻혔다.`);
      continue;
    }
    // 불멸을 얻은 영웅은 세상을 떠나기 전 보물을 어딘가에 숨겨 둔다. 그것을 감당할 이가 언젠가 찾아오도록.
    if (ascended && (h.away === 'depart' || h.away === 'hermit')) {
      const here = P.regionOf[Math.floor(h.y) * P.W + (Math.floor(h.x) % P.W)];
      const far = [];
      for (const r of P.regions) if (r.land && S.owner[r.id] < 0 && G.townAtRegion[r.id] == null) { const d = Math.hypot(r.x - h.x, r.y - h.y); if (d > 15 * P.W / 1024 && d < 120 * P.W / 1024) far.push(r); }
      const site = S.sites.find(s => s.mystery && Math.hypot(s.x - h.x, s.y - h.y) < 120 * P.W / 1024 && G.rng.chance(0.4));
      const rid = far.length ? G.rng.pick(far).id : here;
      it.hiddenBy = h.id;
      const how = G.rng.pick(['언젠가 그것을 감당할 이가 찾아오리라 하며', '그 힘이 다시 전쟁을 부르지 않기를 바라며', '자신이 걸어온 길의 끝에 표식처럼', '아무에게도 그 자리를 말하지 않은 채']);
      if (site) moveItem(it, { t: 'site', id: site.id }, `세상을 떠나기 전, {from}은 {item}을 ${R.x(site)} 깊은 곳에 숨겼다. ${how}.`);
      else moveItem(it, { t: 'lost', region: rid }, `세상을 떠나기 전, {from}은 {item}을 ${placeOf(rid)}의 아무도 모르는 곳에 숨겼다. ${how}.`);
      continue;
    }
    if (h.away === 'depart') { it.destroyed = S.year; it.holder = { t: 'gone' }; log('magic', 2, `${J(R.h(h), '은')} 세상을 떠나며 ${J(R.q(it), '도')} 가지고 갔다.`.replace('도도', '도')); continue; }
    if (!far && n && n.fallen == null) moveItem(it, { t: 'n', id: n.id }, `{from}이 남긴 {item}은 {to}에 대대로 전해졌다.`);
    else { const rid = G.P.regionOf[Math.floor(h.y) * G.P.W + (Math.floor(h.x) % G.P.W)]; moveItem(it, { t: 'lost', region: rid }, `{from}이 쓰러진 자리에 {item}이 떨어져 그대로 잊혔다.`); }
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
  // 대가가 작용한다
  for (const it of items()) {
    if (it.destroyed != null || !it.bane) continue;
    const c = BANES[it.bane], hd = it.holder;
    if (c.corrupt && rng.chance(0.25)) {
      const m = hd.t === 'h' ? S.heroes[hd.id].moral : hd.t === 'n' ? S.nations[hd.id].moral : null;
      if (m) { const f = rng.pick(Object.keys(m)); m[f] = Math.max(-1, m[f] - 0.03); }
    }
    if (c.lure && (hd.t === 'n' || hd.t === 'h') && rng.chance(0.006 * it.power)) {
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

// 영웅의 보물 찾기
export function treasureTargets() { return items().filter(it => it.destroyed == null && (it.holder.t === 'lost' || it.holder.t === 'site')); }
export function itemRegion(it) { const h = it.holder; return h.t === 'lost' ? h.region : h.t === 'site' ? G.S.sites[h.id].region : null; }
export function seekTreasure(h, it, rng) {
  const S = G.S;
  if (it.destroyed != null || !(it.holder.t === 'lost' || it.holder.t === 'site')) return log('hero', 1, `${J(R.h(h), '이')} 찾아간 곳에 ${J(R.q(it), '은')} 이미 없었다.`);
  const p = 0.25 + h.stats.wis * 0.03 + h.stats.str * 0.02 - (it.power - 1) * 0.08;
  if (rng.chance(p)) {
    h.fame += 3;
    moveItem(it, { t: 'h', id: h.id }, `${J(R.h(h), '이')} 오랜 여정 끝에 {from}에서 {item}을 찾아냈다.`);
  } else if (rng.chance(0.3)) G.hooks.heroDies(h, `${J(R.q(it), '을')} 찾다가 돌아오지 못했다`);
  else log('hero', 1, `${J(R.h(h), '은')} ${J(R.q(it), '을')} 찾아 헤맸지만 빈손으로 돌아섰다.`);
}
