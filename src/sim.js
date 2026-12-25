// 시대와 시간의 흐름
import { G, freshState } from './state.js';
import { RNG, hashStr } from './rng.js';
import { applyEdit, generatePlanet } from './planet.js';
import { ioYield } from './worldFileJSON.js';
import { makeSky } from './sky.js';
import { clashes, TECH } from './data.js';
import { log, rebuildIndex, R, J, worldName } from './chron.js';
import { ecologyTick, speciationTick, hybridTick, abiogenesis } from './life.js';
import { initPantheon, godsAncientTick, godsYear, startDescent, forceRace } from './gods.js';
import { awaken, civYear, civMonth, rebuildCivIndex } from './civ.js';
import { heroesYear, heroesMonth, chosenOne, riseLowly, heroDeed, founderArrives } from './heroes.js';
import { mysticYear } from './mystic.js';
import { withdrawYear, withdrawMonth } from './withdraw.js';
import { relicsYear } from './relics.js';
import { treasureYear, makeItem, boonOf, heroItemDuel, normalizeTreasureCarriage } from './treasure.js';
import { servantsYear } from './servants.js';
import { revelationYear } from './revelation.js';
import { returnYear, afterReturnedGoal, slay as slayImm, unseal } from './return.js';
import { monstersYear, monstersAncient } from './monsters.js';
import { hordesYear, hordesAncient, heroAssault } from './hordes.js';
import { dragonsYear } from './dragons.js';
import { challengesMonth, tactic } from './challenges.js';
import { tradeYear } from './trade.js';
import { workshopsYear } from './workshops.js';
import { desiresYear } from './desires.js';
import { epochsYear } from './epochs.js';
import { catastropheYear } from './catastrophe.js';
import { mysteryFert, siteInfo } from './mysteries.js';
import { agesYear, startAges } from './ages.js';
import { ensureCoreRaces } from './races.js';
import { bondsYear } from './bonds.js';
import { withdraw } from './gods.js';
import { endWar, milPower, ruinTown, remember } from './civ.js';
import { goAway } from './withdraw.js';
import { fall } from './servants.js';
import { heroDies } from './heroes.js';
import { partyPower, fallInstead } from './legends.js';
import { onItemSaga, fillMissingWarBooks } from './sagas.js';

G.hooks = { tactic, heroItemDuel, heroAssault, remember, ruinTown, withdrawImm: withdraw, endWar, milPower, goAway, fallAgain: fall, siteInfo, mysteryFert, makeItem, heroDies, itemSaga: onItemSaga, awaken, startMortal, chosenOne, riseLowly, heroDeed, founderArrives, forceRace, partyPower, fallInstead, afterReturnedGoal, slayImm, unseal };

export function newWorld(seed) {
  const S = freshState(seed);
  S.treasureCarryVersion = 1;
  G.S = S;
  G.rng = new RNG(hashStr('sim|' + seed));
  G.P = generatePlanet(seed, []);
  S.pops = G.P.regions.map(() => ({}));
  S.owner = new Array(G.P.regions.length).fill(-1);
  S.sky = makeSky(G.rng);
  initPantheon(G.rng);
  rebuildCivIndex();
  rebuildIndex();
  G.flags.terrain = G.flags.politics = true;
  const cont = G.P.features.filter(f => f.type === 'continent').length;
  log('nature', 3, `태초에 ${J(R.o(), '이')} 있었다. ${S.creator.title}는 두 개의 태양 — ${S.sky.suns[0].desc}과 ${S.sky.suns[1].desc} — 곁에 한 행성을 빚었다. 바다가 땅의 셋 가운데 둘을 덮었고, 큰 대륙 ${cont}개와 섬들이 솟았다. 밤하늘에는 세 개의 달을 걸었다.`);
  log('god', 3, `${J(R.o(), '은')} 세상에 다섯 가지 규칙을 새겼다. ` + S.creator.rules.map((r, i) => `${i + 1}. ${r}`).join(' '));
  return S;
}

// Replay exactly the same edits as a synchronous load, but leave time
// for the browser to paint progress and accept cancellation between edits.
export async function prepareSavedPlanet(S, signal, progress = () => {}) {
  const P = generatePlanet(S.seed);
  const edits = S.edits || [];
  let at = performance.now();
  for (let i = 0; i < edits.length; i++) {
    signal?.throwIfAborted();
    applyEdit(P, edits[i]);
    if (performance.now() - at >= 12) {
      progress(i + 1, edits.length);
      await ioYield(); at = performance.now();
    }
  }
  signal?.throwIfAborted();
  return P;
}

export function loadWorld(S, chronIndex, savedPlanet) {
  G.S = S;
  // JSON은 Infinity를 null로 바꾼다: 늙지 않는 존재를 되살린다
  for (const x of S.heroes) if (x.lifespan == null) x.lifespan = Infinity;
  for (const x of S.species) if (x.lifespan == null) x.lifespan = Infinity;
  for (const n of S.nations) n.tech = n.tech.filter(k => TECH[k]);
  S.hordes = S.hordes || [];
  if (S.epoch) delete S.epoch.regionSet;   // 예전 세계에 남은 칸(JSON을 거치면 빈 객체가 된다)
  // 보물에 힘이 따로 생기기 전의 세계: 늙지 않는 힘이 없는 보물로 얻은 불멸을 거둔다
  for (const it of S.items || []) if (!it.boon) { boonOf(it); }
  const ringHolders = new Set();
  for (const it of S.items || []) if (it.destroyed == null && it.holder.t === 'h' && it.boon === 'youth') ringHolders.add(it.holder.id);
  for (const h of S.heroes) if (h.lifeBeforeRing != null && !ringHolders.has(h.id)) { h.lifespan = h.lifeBeforeRing; h.lifeBeforeRing = null; }
  if (S.lostTech) for (const k of Object.keys(S.lostTech)) if (!TECH[k]) delete S.lostTech[k];
  // 예전 세계의 모순된 성격도 바로잡는다
  for (const h of S.heroes) if (h.traits && h.traits.length === 2 && clashes(h.traits[0], h.traits[1])) h.traits = [h.traits[0]];
  G.rng = new RNG(S.rngState);
  G.P = savedPlanet ?? generatePlanet(S.seed, S.edits);
  rebuildCivIndex();
  if (chronIndex) Object.assign(G, chronIndex);
  else rebuildIndex();
  normalizeTreasureCarriage();
  fillMissingWarBooks();
  G.flags.terrain = G.flags.politics = true;
}

export function startMortal() {
  const S = G.S;
  if (S.era === 'mortal') return;
  S.era = 'mortal'; S.mortalStart = S.year; S.month = 0;
  log('civ', 3, `지성의 시대가 열렸다. 이 해를 지성력 1년으로 센다. 이제부터 시간은 느리게 흐른다.`);
  startAges();
  if (G.ui && G.ui.onMortal) G.ui.onMortal();
}

const DAWN_DT = 25000, DESCENT_DT = 2000;
const NATURE = [
  '큰 화산들이 잇달아 터져 하늘이 수백 년 동안 잿빛이었다.',
  '긴 얼음의 시대가 찾아왔다가 물러갔다.',
  '하늘에서 큰 돌이 떨어져 바다가 끓어올랐다.',
  '땅이 천천히 갈라지고 바닷물이 새로운 골짜기로 흘러들었다.',
  '두 태양이 유난히 가까워진 시기, 세상이 몹시 더웠다.',
];

export function step() {
  const S = G.S, rng = G.rng;
  if (S.era === 'mortal') {
    challengesMonth();
    civMonth(rng);
    heroesMonth(rng);
    withdrawMonth();
    S.month++;
    if (S.month >= 12) { S.month = 0; S.year++; yearly(rng); }
    S.units = S.units.filter(u => !u.done);
  } else {
    const dt = S.era === 'dawn' ? DAWN_DT : DESCENT_DT;
    S.year += dt; S.tick++;
    if (S.tick === 1) abiogenesis(rng);
    else if (S.era === 'dawn' && !S.species.some(s => s.extinct == null && s.range > 0)) abiogenesis(rng, true);
    ecologyTick(dt);
    speciationTick(dt);
    hybridTick(dt);
    if (S.era === 'dawn') {
      if (rng.chance(0.12)) log('nature', 1, rng.pick(NATURE));
      const lifeForms = S.species.filter(s => s.extinct == null).length;
      if (S.tick >= 10 && lifeForms >= 8) startDescent(rng);
    } else {
      godsAncientTick(rng);
      monstersAncient(rng);
      if (S.era === 'descent') hordesAncient(rng);
      // 아무도 지성을 빚지 않으면, 결국 누군가는 빚는다
      if (S.era === 'descent' && (S.year - S.descentStart) / DESCENT_DT > 30 && !S.species.some(s => s.sentient)) {
        const im = S.imms.find(i => i.state === 'active' && i.tier === 0) || S.imms.find(i => i.tier === 0);
        im.wantsRace = true; if (im.state === 'waiting') im.state = 'active';
        if (im.home == null) im.home = G.P.regions.find(r => r.land && r.temp > 8).id;
        G.hooks.forceRace && G.hooks.forceRace(im);
      }
    }
  }
  S.rngState = rng.s;
}

function yearly(rng) {
  ecologyTick(1);
  speciationTick(1);
  hybridTick(1);
  catastropheYear();
  civYear(rng);
  withdrawYear(rng);
  treasureYear(rng);
  relicsYear(rng);
  heroesYear(rng);
  godsYear(rng);
  servantsYear(rng);
  returnYear(rng);
  revelationYear(rng);
  bondsYear(rng);
  monstersYear(rng);
  hordesYear(rng);
  dragonsYear(rng);
  desiresYear(rng);
  tradeYear();
  workshopsYear();
  ensureCoreRaces(rng);
  epochsYear(rng);
  mysticYear(rng);
  agesYear(rng);
}
