// 영웅의 목적: 모든 영웅은 어른이 되면 무언가를 위해 산다.
// 나라를 구하기 · 사랑하는 이를 되찾기 · 병든 이를 살리기 · 왕좌에 오르기 · 원한을 갚기 · 세계를 구하기 · 불멸자를 봉인하기
// 목적은 영웅이 고르는 길(heroes.js chooseQuest)을 끌어당기고, 이루거나 잃거나 꺾이면 연대기에 남는다.
import { G, yearText } from './state.js';
import { log, R, J, lastAbout } from './chron.js';
import { personName, josa } from './lang.js';
import { GOV } from './data.js';
import { wrapDx, atWar } from './civ.js';
import { heldBy, boonOf } from './treasure.js';
import { alignmentDay } from './sky.js';
import { aliveDragons, isEvil as dragonEvil, dragonPower } from './dragons.js';

export const GOAL_NAMES = { nation: '나라를 구하기', love: '사랑하는 이를 되찾기', heal: '병든 이를 살리기', throne: '왕좌에 오르기', revenge: '원한을 갚기', world: '세계를 구하기', seal: '불멸자를 봉인하기', unseal: '봉인된 불멸자를 풀어 주기' };
const age = h => G.S.year - h.born;
const objOf = (t, id) => t === 'w' ? G.S.hordes[id] : t === 'd' ? G.S.dragons[id] : G.S[{ b: 'beasts', c: 'curses', i: 'imms', h: 'heroes', n: 'nations' }[t]][id];
const nm = (t, id) => ({ b: R.b, c: R.c, i: R.i, h: R.h, w: R.w, n: R.n, d: R.d })[t](objOf(t, id));
const isOpen = g => g && g.state === 'open';
const heroPow = h => h.stats.str * 1.3 + h.stats.mag * 0.8 + (G.hooks.partyPower ? G.hooks.partyPower(h, 'duel') : 0);
const dist = (a, b) => Math.hypot(wrapDx(a.x - b.x), a.y - b.y);

// 대상이 아직 세상에 있는가
export function targetLive(g) {
  const S = G.S;
  if (g.t === 'b') return S.beasts[g.id]?.alive && !S.beasts[g.id].dormant;
  if (g.t === 'c') return !!S.curses[g.id]?.active;
  if (g.t === 'h') return !!S.heroes[g.id]?.alive;
  if (g.t === 'i') { const im = S.imms[g.id]; return !!im && im.state !== 'sealed' && im.state !== 'slain'; }
  if (g.t === 'w') return S.hordes?.[g.id] && S.hordes[g.id].gone == null;
  if (g.t === 'd') return !!S.dragons?.[g.id]?.alive;
  return true;
}
// 누가 끝냈는가: 영웅 자신, 그 일행이면 「스스로」
function doneBy(h, g) {
  const S = G.S, mine = id => id === h.id || (h.companionOf != null && id === h.companionOf) || (h.party || []).includes(id);
  if (g.t === 'b') return mine(S.beasts[g.id].killer);
  if (g.t === 'c') { const m = /^h:(\d+)$/.exec(S.curses[g.id].liftedBy || ''); return !!m && mine(+m[1]); }
  if (g.t === 'i') { const m = /^h:(\d+)$/.exec(S.imms[g.id].sealedBy || ''); return !!m && mine(+m[1]); }
  if (g.t === 'h') { const dl = S.heroes[g.id]; const sv = dl.darkLord != null ? S.imms[dl.darkLord] : null; const m = /^h:(\d+)$/.exec(sv?.sealedBy || ''); return !!m && mine(+m[1]); }
  if (g.t === 'w') return S.hordes[g.id].slainBy != null && mine(S.hordes[g.id].slainBy);
  if (g.t === 'd') { const k = S.dragons[g.id].killer; return !!k && k.t === 'h' && mine(k.id); }
  return false;
}

// 나라를 괴롭히는 것들
function nationThreats(n) {
  const S = G.S, out = [];
  if (!n || n.fallen != null) return out;
  const regs = new Set(n.towns.map(t => S.towns[t].region));
  for (const c of S.curses) if (c.active && (c.kind || 'curse') === 'curse' && ((c.target.t === 'nation' && c.target.id === n.id) || (c.target.t === 'region' && regs.has(c.target.id)) || (c.target.t === 'dynasty' && c.target.id === n.id))) out.push({ t: 'c', id: c.id, w: 2 });
  for (const b of S.beasts) if (b.alive && !b.dormant && b.lastRaid && b.lastRaid.n === n.id && S.year - b.lastRaid.y < 20) out.push({ t: 'b', id: b.id, w: 2 + b.power / 15 });
  for (const h of S.heroes) if (h.alive && h.darkLord != null && h.nation !== n.id && atWar(n, S.nations[h.nation])) out.push({ t: 'h', id: h.id, w: 3 });
  for (const d of aliveDragons()) if (d.lastRaid && d.lastRaid.n === n.id && S.year - d.lastRaid.y < 40) out.push({ t: 'd', id: d.id, w: 4 });
  return out;
}
// 세상 전체를 덮는 그늘
function worldThreats() {
  const S = G.S, out = [];
  for (const b of S.beasts) if (b.alive && !b.dormant && !b.sea && b.power >= 26) out.push({ t: 'b', id: b.id, w: b.power - 20 });
  for (const h of S.heroes) if (h.alive && h.darkLord != null) out.push({ t: 'h', id: h.id, w: 14 });
  for (const w of S.hordes || []) if (w.gone == null && w.size >= 250 && w.moral < -0.2) out.push({ t: 'w', id: w.id, w: w.size / 40 });
  for (const d of aliveDragons()) if (dragonEvil(d) && d.raids >= 3) out.push({ t: 'd', id: d.id, w: 16 });
  return out;
}
// 이 영웅의 겨레에게 저주를 건 불멸자, 그리고 왕좌를 쥔 타락한 불멸자
function immortalFoes(h) {
  const S = G.S, n = S.nations[h.nation], out = [];
  for (const c of S.curses) {
    if ((c.kind || 'curse') !== 'curse' || c.caster.t !== 'i') continue;
    const im = S.imms[c.caster.id]; if (!im || im.state === 'sealed' || im.state === 'slain' || im.state === 'waiting') continue;
    const hit = (c.target.t === 'nation' && c.target.id === h.nation) || (c.target.t === 'dynasty' && c.target.family === h.family) || (c.target.t === 'species' && c.target.id === h.sp) || (c.target.t === 'hero' && c.target.id === h.id)
      || (c.target.t === 'region' && n && n.towns.some(t => S.towns[t].region === c.target.id));
    if (hit && !out.some(o => o.t === 'i' && o.id === im.id)) out.push({ t: 'i', id: im.id, w: c.active ? 3 : 1, curse: c.id });
  }
  for (const x of S.heroes) if (x.alive && x.darkLord != null && x.id !== h.id) out.push({ t: 'h', id: x.id, w: x.nation === h.nation ? 4 : 1.5 });
  return out;
}
// 죽은 이의 원수: 사인에 남은 표식에서 읽는다
const killerOf = cause => { const m = /\{\{([bh]):(\d+)\|/.exec(cause || ''); return m ? { t: m[1], id: +m[2] } : null; };

// ── 봉인을 푸는 맹세(§43): 까닭이 기록에서 나올 때만 선다 ───────────────
const mAvg = h => (h.moral.honor + h.moral.mercy) / 2;
// 이 영웅이 이 봉인된 불멸자를 풀어 주려 할 까닭. 없으면 null
export function unsealReason(h, im) {
  const S = G.S, n = S.nations[h.nation];
  if (!im || im.state !== 'sealed' || !n) return null;
  if (S.species[h.sp]?.origin?.by === im.id) return { kind: 'kin', w: 1.6, text: `겨레를 빚은 이`, why: `${J(R.i(im), '은')} 그의 겨레를 빚은 이였다. 자기 겨레의 시조가 어둠 속에 묶여 있다는 것을 ${R.h(h)}는 견딜 수 없었다.` };
  if (n.faith != null && S.faiths[n.faith]?.deity === im.id) return { kind: 'faith', w: 1.4, text: `섬기던 신`, why: `${R.n(n)}이 섬기는 신이 바로 ${R.i(im)}였다. 기도하던 신이 봉인된 채 있다는 것을 사제들은 오래 말하지 못했다.` };
  if (im.visitors.includes(h.id)) return { kind: 'debt', w: 1.2, text: `가르침을 준 이`, why: `그는 전에 ${J(R.i(im), '을')} 찾아가 가르침을 받은 적이 있었다. 그 은혜를 갚을 길이 하나 남아 있었다.` };
  if (im.moral >= 0.2 && /^h:/.test(im.sealedBy || '') && h.moral.mercy > 0.2 && mAvg(h) > 0.2) return { kind: 'unjust', w: 0.8, text: `부당하게 묶였다고 믿는 이`, why: `그는 ${J(R.i(im), '이')} 죄 없이 묶였다고 믿었다. 자비로운 이를 어둠에 가둔 것은 정의가 아니라고 그는 말했다.` };
  if (h.stats.amb >= 8 && mAvg(h) < -0.15) return { kind: 'power', w: 0.5, text: `힘을 얻으려는 이`, why: `그는 풀려난 이가 은혜를 갚으며 나누어 줄 힘을 탐냈다.` };
  return null;
}
const unsealable = (im, h) => im.state === 'sealed' && (im.sealedBy !== 'creator' || h.legend) && unsealReason(h, im);

const LOVE = ['연인', '정혼한 이', '평생의 짝', '어릴 적 벗'];
const KIN = ['어머니', '아버지', '어린 동생', '늙은 스승', '어린 딸', '어린 아들', '누이'];

function swear(h, g, rng, why, cause = oathCause(h, g)) {
  h.goal = g;
  const big = h.legend || h.fame >= 6 || g.kind === 'world' || g.kind === 'seal';
  log('hero', big ? 2 : 1, why, { x: h.x, y: h.y }, cause);
  G.S.chron.at(-1).oath = { hero: h.id, root: g.storyRoot ?? G.S.chron.length - 1 };
  g.entry = G.S.chron.length - 1; // 맹세를 적은 기록. 맹세가 끝나면 그 결말이 이 기록을 까닭으로 삼는다
}
// 맹세를 부른 일: 그 맹세가 겨누는 것(괴수·몬스터·원수)이 이 영웅이나 그의 나라와 함께 나온 가장 최근의 기록
function oathCause(h, g) {
  if (!g.t) return null;
  const tgt = g.t + ':' + g.id, tries = [[tgt, 'h:' + h.id]];
  if (h.nation != null) tries.push([tgt, 'n:' + h.nation]);
  tries.push([tgt]);
  for (const keys of tries) { const k = lastAbout(keys, 40); if (k != null) return k; }
  return null;
}

export function onRestored(h, n, accession) {
  const g = h.goal;
  if (isOpen(g) && g.deposition != null && g.n === n.id)
    close(h, 'done', 2, J(R.h(h), '은') + ' 폐위 뒤 맹세했던 왕좌를 되찾았다.', [g.entry, accession]);
}

export function onDeposed(h, n, cause) {
  const who = J(R.h(h), '은');
  if (isOpen(h.goal)) {
    const kept = log('hero', 1, who + ' 왕좌를 잃고도 먼저 한 맹세를 지키기로 했다.', null,
      [cause, h.goal.entry]);
    if (kept) kept.oath = { hero: h.id, root: G.S.chron[h.goal.entry]?.oath?.root ?? h.goal.entry };
    return;
  }
  if (h.stats.amb < 7) {
    log('hero', 1, who + ' 쫓겨난 뒤 왕좌를 다시 요구하지 않기로 했다.', null, cause);
    return;
  }
  swear(h, { kind: 'throne', n: n.id, since: G.S.year, state: 'open', deposition: cause },
    G.rng, who + ' ' + R.n(n) + '의 왕좌를 되찾겠다고 맹세했다.', cause);
}

// 목적을 고른다
export function pickGoal(h, rng) {
  const S = G.S, n = S.nations[h.nation];
  if (!n || h.darkLord != null) return;
  // 미뤄 둔 원한이 먼저
  if (h.grudge && targetLive(h.grudge) && (h.grudge.t !== 'h' || S.heroes[h.grudge.id].darkLord != null)) return setRevenge(h, h.grudge, rng);
  h.grudge = null;
  const nat = nationThreats(n), wld = worldThreats(), foes = immortalFoes(h);
  const awake = S.beasts.filter(b => b.alive && !b.dormant && !b.sea);
  const W = {
    nation: nat.length && h.role !== 'ruler' ? 3 + (['general', 'priest', 'hunter'].includes(h.role) ? 1.5 : 0) : 0,
    love: awake.length && h.role !== 'ruler' ? 1.2 : 0,
    heal: h.role !== 'ruler' ? 1 + (['priest', 'sage', 'mage'].includes(h.role) ? 0.8 : 0) : 0,
    throne: h.role !== 'ruler' && h.stats.amb >= 7 && n.fallen == null ? (h.stats.amb - 6) * 0.8 + (h.exiled ? 1.5 : 0) : 0,
    world: wld.length ? (h.legend ? 14 : h.fame >= 12 ? 1.2 : h.fame >= 6 ? 0.2 : 0) : 0,
    seal: foes.length && h.role !== 'ruler' ? 0.6 + (h.stats.mag + h.stats.wis >= 14 ? 1.2 : 0) + (h.legend ? 2 : 0) + (foes.some(f => f.w >= 3) ? 1 : 0) : 0,
    nationRuler: h.role === 'ruler' && nat.length ? 1 : 0,
    unseal: h.role !== 'ruler' ? Math.max(0, ...S.imms.map(i => { const r = unsealable(i, h); return r ? r.w * (i.sealedBy === 'creator' ? 0.3 : 1) : 0; })) * (h.legend ? 1.5 : 1) * 0.6 : 0,
  };
  const k = rng.wpick(Object.keys(W), x => W[x]);
  if (!k) return;
  const since = S.year;
  if (k === 'nation' || k === 'nationRuler') {
    const t = rng.wpick(nat, x => x.w);
    return swear(h, { kind: 'nation', t: t.t, id: t.id, n: n.id, since, state: 'open' }, rng,
      `${J(R.h(h), '은')} ${J(R.n(n), '을')} 괴롭히는 ${J(nm(t.t, t.id), '을')} 몰아내고 고향을 구하겠다고 맹세했다.`);
  }
  if (k === 'love') {
    const raiders = awake.filter(b => b.lastRaid && b.lastRaid.n === n.id);
    const b = (raiders.length ? raiders : awake).slice().sort((a, c) => dist(a, h) - dist(c, h))[0];
    const who = personName(S.langs[n.lang], rng).name, rel = rng.pick(LOVE);
    return swear(h, { kind: 'love', t: 'b', id: b.id, who, rel, since, until: since + rng.int(15, 35), state: 'open' }, rng,
      `${J(R.b(b), '이')} 마을을 덮친 밤, ${R.h(h)}의 ${rel} ${J(who, '이')} 그 발톱에 끌려갔다. ${J(R.h(h), '은')} 반드시 되찾아 오겠다고 맹세했다.`);
  }
  if (k === 'heal') {
    const who = personName(S.langs[n.lang], rng).name, rel = rng.pick(KIN);
    // 무엇이 병을 낫게 하는가: 치유·수명의 마법이나 생명의 힘을 지닌 보물. 맹세할 때 이미 지닌 것은 셈하지 않는다
    return swear(h, { kind: 'heal', who, rel, patientTown: h.home, since, until: since + rng.int(10, 25), state: 'open', known0: cureSpells(h), cure0: cureItems(h), visited0: visitedImms(h).map(i => i.id) }, rng,
      `${R.h(h)}의 ${rel} ${J(who, '이')} 아무 약도 듣지 않는 병에 걸렸다. ${J(R.h(h), '은')} 살릴 길을 찾아 세상 끝까지라도 가겠다고 맹세했다.`);
  }
  if (k === 'throne') return swear(h, { kind: 'throne', n: n.id, since, state: 'open' }, rng,
    `${J(R.h(h), '은')} 언젠가 스스로 왕좌에 앉겠다는 뜻을 품었다.${n.stability < 0.5 ? ` 흔들리는 ${R.n(n)}의 왕좌가 그의 눈에 들어왔다.` : ''}`);
  if (k === 'world') {
    const t = rng.wpick(wld, x => x.w);
    return swear(h, { kind: 'world', t: t.t, id: t.id, since, state: 'open' }, rng,
      `${J(R.h(h), '은')} 한 나라가 아니라 온 세상을 ${nm(t.t, t.id)}의 그늘에서 건지겠다고 맹세했다.`);
  }
  if (k === 'unseal') {
    const cs = S.imms.map(i => ({ i, r: unsealable(i, h) })).filter(x => x.r), c = rng.wpick(cs, x => x.r.w * (x.i.sealedBy === 'creator' ? 0.3 : 1));
    return swear(h, { kind: 'unseal', im: c.i.id, why: c.r.kind, since, until: since + rng.int(40, 80), state: 'open' }, rng,
      `${J(R.h(h), '은')} 봉인된 ${J(R.i(c.i), '을')} 풀어 주겠다고 맹세했다. ${c.r.why}`);
  }
  if (k === 'seal') {
    const f = rng.wpick(foes, x => x.w);
    const why = f.t === 'i' && f.curse != null ? ` ${J(R.c(S.curses[f.curse]), '이')} 그의 겨레에게 내린 고통을 잊지 않았기 때문이다.` : ' 규칙을 어기고 필멸자의 왕좌를 쥔 자를 그대로 둘 수 없었다.';
    return swear(h, { kind: 'seal', t: f.t, id: f.id, since, state: 'open' }, rng,
      `${J(R.h(h), '은')} 불멸자 ${nm(f.t, f.id)}의 원수가 되어, 언젠가 그를 봉인하겠다고 맹세했다.${why}`);
  }
}
const nmPlain = (t, id) => objOf(t, id)?.name || '';

function setRevenge(h, gr, rng) {
  const S = G.S, v = S.heroes[gr.victim];
  h.grudge = null;
  swear(h, { kind: 'revenge', storyRoot: gr.storyRoot, t: gr.t, id: gr.id, who: v ? v.name : gr.who, victim: gr.victim, since: S.year, state: 'open' }, rng,
    gr.line || `${J(R.h(h), '은')} ${v ? R.h(v) : gr.who}의 무덤 앞에서 ${nm(gr.t, gr.id)}에게 반드시 원한을 갚겠다고 맹세했다.`);
}

// 영웅이 쓰러지면, 남은 이들이 원한을 품는다
export function onSlain(v) {
  const S = G.S, k = killerOf(v.cause);
  if (!k) return;
  if (k.t === 'h' && S.heroes[k.id]?.darkLord == null) return;
  const near = S.heroes.filter(x => x.alive && x !== v && x.darkLord == null && (x.family === v.family || x.companionOf === v.id || v.companionOf === x.id || (v.party || []).includes(x.id) || (x.nation === v.nation && v.fame >= 8)));
  for (const x of near.slice(0, 3)) {
    const gr = { t: k.t, id: k.id, victim: v.id, who: v.name };
    if (!isOpen(x.goal) || x.goal.kind === 'heal' || x.goal.kind === 'throne') { if (age(x) >= x.adult) setRevenge(x, gr, G.rng); else x.grudge = gr; }
    else if (!x.grudge) x.grudge = gr;
  }
}

// 죽으면서 남긴 뜻
export function onGoalDeath(h, deathEntry) {
  const g = h.goal, S = G.S; if (!isOpen(g)) return;
  if (g.kind === 'heal') pinHealingRemedy(h, S.chron.length, true);
  g.state = 'failed'; g.end = S.year;
  const honored = g.decision?.phase === 'fell' || g.fell === true;   // 맞서다 쓰러진 영웅의 맹세는 기록되고 이어진다
  const journey = g.kind === 'heal' && healingOathEntry(h, g.returnEntry);
  const remedy = g.kind === 'heal' && recordedHealingRemedy(h);
  if (journey || remedy) {
    if (journey) journey.oath.returnedRoad = true;
    const who = '병든 ' + g.rel + ' ' + J(g.who, '을');
    const stage = journey ? 'return' : 'remedy';
    const step = journey ? '환자에게 돌아갈 길에 올랐으나, ' : '치료 수단은 구했지만, 귀환길에 오르지 못해 ';
    const causes = [...new Set([journey ? g.returnEntry : null, remedy ? g.remedyEntry : null, deathEntry].filter(k => Number.isInteger(k) && S.chron[k]))];
    g.deathEntry = S.chron.length;
    const outcome = log('hero', 1, J(R.h(h), '은') + ' ' + step +
      who + ' 치료하기 전에 숨을 거두었다. 이 맹세는 이루어지지 않았다.', { x: h.x, y: h.y }, causes);
    recordOutcome(g, outcome);
    if (outcome.oath) outcome.oath.healingDeath = stage;
  } else if (h.fame >= 4 || h.legend || honored) recordOutcome(g, log('hero', 1, `${J(R.h(h), '은')} ${goalLine(g)} 맹세를 이루지 못한 채 눈을 감았다.`, { x: h.x, y: h.y }, g.decision?.last ?? g.entry ?? null));
  inheritOath(h, g, honored);
}

// 맹세를 스스로 접는다: 이어받을 사람이 있으면 그가 잇는다
export function abandonOath(h, text, cause) {
  const g = h.goal; if (!isOpen(g)) return;
  g.state = 'abandoned'; g.end = G.S.year;
  (h.pastGoals ||= []).push({ kind: g.kind, state: 'abandoned', since: g.since, end: g.end, line: goalLine(g) });
  recordOutcome(g, log('hero', 1, text, { x: h.x, y: h.y }, cause ?? g.entry));
  inheritOath(h, g, true);
}

// 맹세를 좇는 길에서 남은 기록을 앞선 걸음에 잇고 맹세의 발자취에 묶는다
export function chainOath(h, from) {
  const g = h.goal, S = G.S; if (!isOpen(g) || !Number.isInteger(g.entry)) return;
  const root = S.chron[g.entry]?.oath?.root ?? g.entry, me = 'h:' + h.id;
  for (let k = from; k < S.chron.length; k++) {
    const e = S.chron[k];
    if (e.oath || !e.refs?.includes(me) || e.cat === 'name') continue;
    e.oath = { hero: h.id, root };
    if (e.c == null) { const p = Math.max(g.tail ?? -1, g.decision?.last ?? -1, g.entry); if (p >= 0 && p < k) { e.c = p; (G.kids ||= {})[p] = [...(G.kids[p] || []), k]; } }
    g.tail = k;
  }
  // 치료 수단을 얻은 원래 기록이 있으면 그 줄을 그대로 고정한다.
  if (g.kind === 'heal') pinHealingRemedy(h, from, true);
}

// 영웅이 죽어도 이야기는 이어진다: 이름난 영웅의 못 다 한 맹세(맞설 대상이 있는 것)를 곁에 있던 이나 핏줄이 잇는다
function inheritOath(h, g, honored = false) {
  const S = G.S, rng = G.rng;
  if (!(honored ? ['nation', 'revenge', 'world', 'seal', 'love', 'throne'] : ['nation', 'revenge', 'world', 'seal']).includes(g.kind) || !(honored || h.fame >= 3 || h.legend)) return;
  const tgtGone = g.t === 'b' ? !S.beasts[g.id]?.alive : g.t === 'i' ? ['sealed', 'slain'].includes(S.imms[g.id]?.state) : false;
  if (tgtGone || !rng.chance(0.8)) return;
  const ok = x => x && x.alive && x !== h && x.unit == null && !isOpen(x.goal) && x.darkLord == null && G.S.year - x.born >= x.adult;
  const kin = [...(h.party || []).map(i => S.heroes[i]), S.heroes[h.companionOf], ...S.heroes.filter(x => x.alive && x.nation === h.nation && x.family === h.family && x.sp === h.sp)].filter(ok);
  // 접은 맹세는 곁의 핏줄이 없으면 같은 나라에서 뜻을 전해 들은 이름난 이가 잇는다
  // 같은 나라에 잇을 이가 없으면, 우호적인 이웃 나라의 같은 겨레가 소문을 듣고 잇는다(바깥의 적을 겨눈 맹세만)
  const kinOf = honored ? S.heroes.filter(x => ok(x) && x.nation === h.nation && x.role !== 'ruler').sort((a, b) => b.fame - a.fame || a.id - b.id)[0] : null;
  const far = () => S.heroes.filter(x => ok(x) && x.nation !== h.nation && x.sp === h.sp && x.role !== 'ruler' && (S.nations[x.nation]?.rel?.[h.nation] ?? 0) >= 0).sort((a, b) => b.fame - a.fame || a.id - b.id)[0];
  const heir = kin[0] ?? kinOf ?? (honored && ['nation', 'revenge', 'world', 'seal'].includes(g.kind) ? far() : null); if (!heir) return;
  const abroad = heir.nation !== h.nation;
  heir.goal = { ...g, decision: undefined, confront: undefined, tail: undefined, since: S.year, state: 'open', end: null, until: S.year + Math.max(30, (g.until ?? g.since + 60) - g.since), inherited: h.id, entry: undefined };
  const at = G.S.chron.length;
  log('hero', 2, `${J(R.h(heir), '은')} ${abroad ? `${R.n(S.nations[h.nation])}에서 ` : ''}${g.state === 'abandoned' ? '맹세를 접은' : '쓰러진'} ${J(R.h(h), '의')} 맹세를 ${abroad ? '전해 듣고 ' : ''}이어받았다. ${goalLine(g)} 뜻은 이제 그의 것이었다.`.replace('의의', '의'), { x: heir.x, y: heir.y }, g.entry ?? null);
  S.chron[at].oath = { hero: heir.id, root: S.chron[g.entry]?.oath?.root ?? at };
  heir.goal.entry = at;
}

// 목적을 한 줄로 (연대기·화면용, 토큰 포함)
export function goalLine(g) {
  const S = G.S, T = g.t ? nm(g.t, g.id) : '';
  switch (g.kind) {
    case 'nation': return `${J(R.n(S.nations[g.n]), '을')} ${T}에게서 구하겠다는`;
    case 'love': return `${g.rel} ${J(g.who, '을')} ${T}에게서 되찾겠다는`;
    case 'heal': return `병든 ${g.rel} ${J(g.who, '을')} 살리겠다는`;
    case 'throne': return g.deposition != null ? '빼앗긴 왕좌를 되찾겠다는' : '왕좌에 오르겠다는';
    case 'revenge': return g.who ? `${J(g.who, '의')} 원수 ${T}에게 원한을 갚겠다는`.replace('의의', '의') : `원수 ${T}에게 원한을 갚겠다는`;
    case 'world': return `세상을 ${T}의 그늘에서 건지겠다는`;
    case 'seal': return `불멸자 ${J(T, '을')} 봉인하겠다는`;
    case 'unseal': return `봉인된 ${J(R.i(S.imms[g.im]), '을')} 풀어 주겠다는`;
  }
  return '';
}
export function goalText(g) { return goalLine(g).replace(/겠다는$/, '겠다'); }

// 해마다: 목적을 정하고, 이루었는지 살핀다
export function goalsYear(rng) {
  const S = G.S;
  for (const h of S.heroes) {
    if (!h.alive || h.darkLord != null || age(h) < h.adult) continue;
    if (isOpen(h.goal)) { checkGoal(h, rng); continue; }
    const rest = h.goal ? S.year - (h.goal.end ?? h.goal.since) : 99;
    if (!h.goal ? true : rest >= 3 && rng.chance(0.25)) pickGoal(h, rng);
  }
}

// 병을 고치는 것들: 치유·수명의 마법, 생명의 힘(치유·장수·젊음)을 지닌 보물, 그리고 그가 만난 불멸자
const cureSpells = h => h.spells.filter(id => { const e = G.S.spells[id]?.effect; return e === 'heal' || e === 'life'; });
const cureItems = h => heldBy('h', h.id).filter(it => boonOf(it)?.eff === 'life').map(it => it.id);
const visitedImms = h => G.S.imms.filter(i => i.visitors.includes(h.id));

function recordOutcome(goal, event) {
  const oath = G.S.chron[goal.entry]?.oath;
  if (event && oath) event.oath = { ...oath, end: true };   // 맹세의 결말: 이야기책 본문에서 줄이지 않는다
}

// 맹세한 뒤 새로 얻은 치료 수단: 기록에 쓰는 이름(text)과 그 수단이 표식으로 남는 자리(ref)
function remedyOf(h) {
  const g = h.goal;
  if (!isOpen(g) || g.kind !== 'heal') return null;
  const sid = cureSpells(h).find(id => !(g.known0 || []).includes(id));
  if (sid != null) return { text: R.m(G.S.spells[sid]), ref: 'm:' + sid };
  const iid = cureItems(h).find(id => !(g.cure0 || []).includes(id));
  return iid == null ? null : { text: R.q(G.S.items[iid]), ref: 'q:' + iid };
}
export const healingRemedy = h => remedyOf(h)?.text ?? null;

// 보물을 잃거나 주문을 바꾸어도 이미 해낸 일은 사라지지 않는다.
// 실제 획득 시점에 메모만 하고, 해당 사건의 연대기를 먼저 활용한다.
export function rememberHealingRemedy(h, ref) {
  const g = h?.goal, S = G.S;
  if (!h?.alive || !isOpen(g) || g.kind !== 'heal' || g.remedyFound) return;
  const [t, raw] = ref.split(':'), id = +raw;
  if (t === 'm' ? !cureSpells(h).includes(id) || (g.known0 || []).includes(id)
    : t !== 'q' || !cureItems(h).includes(id) || (g.cure0 || []).includes(id)) return;
  g.remedyFound = { ref, year: S.year, x: h.x, y: h.y };
}
function healingOathEntry(h, index) {
  const S = G.S, g = h.goal;
  if (!Number.isInteger(index) || index < g.entry) return null;
  const e = S.chron[index], oath = S.chron[g.entry]?.oath;
  return e?.oath?.hero === h.id && e.oath.root === (oath?.root ?? g.entry) ? e : null;
}
function recordedHealingRemedy(h) {
  const S = G.S, g = h.goal, e = healingOathEntry(h, g.remedyEntry);
  if (!e?.oath.remedy) return null;
  return e.refs.some(ref => {
    const [t, raw] = ref.split(':'), id = +raw;
    if (t === 'm') return ['heal', 'life'].includes(S.spells[id]?.effect) && !(g.known0 || []).includes(id);
    const it = t === 'q' ? S.items?.[id] : null;
    return !!it && boonOf(it)?.eff === 'life' && !(g.cure0 || []).includes(id);
  }) ? e : null;
}
export function pinHealingRemedy(h, from = G.S.chron.length, addMissing = false) {
  const S = G.S, g = h.goal;
  if (!isOpen(g) || g.kind !== 'heal' || !Number.isInteger(g.entry) || !S.chron[g.entry]?.oath) return;
  if (recordedHealingRemedy(h)) return g.remedyEntry;
  if (!g.remedyFound) {
    const current = remedyOf(h);
    if (current) g.remedyFound = { ref: current.ref, year: S.year, x: h.x, y: h.y };
  }
  if (!g.remedyFound) return;
  const { ref, year, x, y } = g.remedyFound;
  for (let k = Math.max(from, g.entry + 1); k < S.chron.length; k++) {
    const e = healingOathEntry(h, k);
    if (e?.refs.includes(ref)) { e.oath.remedy = true; return g.remedyEntry = k; }
  }
  if (!addMissing) return;
  const [t, id] = ref.split(':');
  const source = t === 'm' ? S.spells[+id] : S.items?.[+id];
  if (!source) return;
  const at = S.chron.length, token = t === 'm' ? R.m(source) : R.q(source);
  const when = year < S.year ? yearText(year) + '에 ' : '';
  const event = log('hero', 1, J(R.h(h), '은') + ' ' + when + '맹세에 쓸 ' + J(token, '을') +
    (t === 'm' ? ' 익혔다.' : ' 손에 넣었다.'), { x, y }, g.decision?.last ?? g.entry);
  event.oath = { ...S.chron[g.entry].oath, remedy: true };
  g.remedyEntry = at; g.tail = at;
  return at;
}

export function treatPatient(h) {
  const g = h.goal;
  const town = G.S.towns[g.patientTown ?? h.home];
  if (!town || town.ruined != null || h.unit != null || G.S.year >= g.until ||
      Math.floor(h.x) !== Math.floor(town.x) || Math.floor(h.y) !== Math.floor(town.y)) return false;
  const remedy = healingRemedy(h);
  if (!remedy) return false;
  const cause = g.returnEntry ?? (g.decision?.phase === 'done' ? g.decision.last : g.entry);
  close(h, 'done', h.legend || h.fame >= 8 ? 2 : 1,
    J(R.h(h), '은') + ' ' + R.t(town) + '에서 ' + remedy + '의 힘으로 병든 ' +
    g.rel + ' ' + J(g.who, '을') + ' 치료했다.', cause);
  return true;
}

function close(h, state, imp, text, cause = h.goal.tail ?? h.goal.entry) {
  const g = h.goal; g.state = state; g.end = G.S.year;
  (h.pastGoals ||= []).push({ kind: g.kind, state, since: g.since, end: g.end, line: goalLine(g) });
  if (state === 'done') { h.fame += g.kind === 'world' || g.kind === 'seal' ? 4 : 2; }
  if (text) recordOutcome(g, log('hero', imp, text, { x: h.x, y: h.y }, cause));
  if (h.returned != null) G.hooks.afterReturnedGoal && G.hooks.afterReturnedGoal(h, state, G.rng);
}

function checkGoal(h, rng) {
  const S = G.S, g = h.goal, H = R.h(h), big = h.legend || h.fame >= 8 ? 1 : 0;
  const live = g.t ? targetLive(g) : true, mine = g.t && !live ? doneBy(h, g) : false;
  const T = g.t ? nm(g.t, g.id) : '';
  switch (g.kind) {
    case 'nation': {
      const n = S.nations[g.n];
      if (n.fallen != null) return close(h, 'failed', 1 + big, `${J(R.n(n), '이')} 무너지며 ${H}의 맹세도 함께 무너졌다.`);
      if (live) return;
      return mine ? close(h, 'done', 2 + big, `${J(H, '은')} 맹세대로 ${J(T, '을')} 몰아내고 ${J(R.n(n), '을')} 지켜 냈다. 고향 사람들은 그의 이름을 노래로 불렀다.`)
        : close(h, 'lost', 1, `${J(R.n(n), '을')} 괴롭히던 ${J(T, '은')} 다른 이의 손에 사라졌다. ${J(H, '은')} 새 길을 찾아야 했다.`);
    }
    case 'love': {
      if (!live) return mine ? close(h, 'done', 2 + big, `${J(H, '은')} ${T}의 소굴에서 ${g.rel} ${J(g.who, '을')} 데리고 돌아왔다. 둘은 다시는 헤어지지 않았다.`)
        : close(h, 'lost', 1 + big, `${J(T, '이')} 쓰러지자 ${g.rel} ${J(g.who, '도')} 풀려나 ${H}의 곁으로 돌아왔다. 다만 그를 구한 손은 ${H}의 손이 아니었다.`);
      if (S.year >= g.until) {
        close(h, 'failed', 1 + big, `${J(H, '은')} 끝내 닿지 못했다. ${g.rel} ${J(g.who, '은')} ${T}의 소굴에서 숨을 거두었다.`);
        h.grudge = { t: g.t, id: g.id, victim: null, who: g.who, storyRoot: S.chron[g.entry]?.oath?.root };
        return setRevenge(h, h.grudge, rng);
      }
      return;
    }
    case 'heal': {
      // 병은 병을 고치는 것으로만 낫는다. 아무 마법이나 불멸자와의 만남만으로는 낫지 않는다
      if (S.year < g.until && treatPatient(h)) return;
      if (S.year >= g.until) {
        const remedy = healingRemedy(h);
        const met = visitedImms(h).filter(i => !(g.visited0 || []).includes(i.id)).pop();
        let attempt = '';
        if (g.returnEntry != null) attempt = J(H, '은') + ' 환자에게 돌아갈 길에 나섰다. ';
        else if (remedy) attempt = J(H, '은') + ' ' + J(remedy, '을') + ' 구했다. ';
        else if (met) attempt = J(H, '은') + ' ' + J(R.i(met), '을') + ' 찾아가 말을 나누었다. ';
        const cause = g.returnEntry ?? g.decision?.last ?? g.entry;
        return close(h, 'failed', 1 + big, attempt + '병든 ' + g.rel + ' ' +
          J(g.who, '은') + ' 치료를 받기 전에 숨을 거두었다.', cause);
      }
      return;
    }
    case 'throne': {
      if (g.deposition != null && (h.nation !== g.n || S.nations[g.n]?.fallen != null))
        return close(h, 'lost', 1, J(H, '은') + ' 옛 왕좌를 되찾지 못했다.');
      if (h.role === 'ruler') return close(h, 'done', 2 + big, `${J(H, '은')} 마침내 오래 품어 온 뜻대로 왕좌에 앉았다.`);
      if (h.stats.amb < 6) return close(h, 'lost', 0, null);
      return;
    }
    case 'revenge': {
      if (live) return;
      return mine ? close(h, 'done', 2 + big, `${J(H, '은')} 마침내 ${g.who}의 원수 ${J(T, '을')} 쓰러뜨려 원한을 갚았다.`)
        : close(h, 'lost', 1, `${J(H, '이')} 노리던 ${J(T, '은')} 다른 이의 손에 쓰러졌다. 갚을 곳을 잃은 원한만 남았다.`);
    }
    case 'world': {
      if (live) return;
      if (mine) return close(h, 'done', 3, `${J(H, '이')} ${J(T, '을')} 쓰러뜨리자, 세상은 오랜 그늘에서 숨을 돌렸다. 사람들은 그를 세상을 건진 이라 불렀다.`);
      // 다른 그늘로 눈을 돌린다
      const wld = worldThreats();
      if (!wld.length) return close(h, 'lost', 1, `세상을 덮던 그늘이 걷히자 ${J(H, '은')} 칼을 거두었다.`);
      const t = rng.wpick(wld, x => x.w); g.t = t.t; g.id = t.id;
      return;
    }
    case 'unseal': {
      const im = S.imms[g.im], me = 'h:' + h.id;
      if (im.state !== 'sealed') return im.unsealedBy === me ? close(h, 'done', 3, null)
        : close(h, 'lost', 1, `${J(H, '이')} 풀어 주려던 ${J(R.i(im), '은')} ${/^h:\d+$/.test(im.unsealedBy || '') ? `${J(R.h(S.heroes[+im.unsealedBy.slice(2)]), '의')} 손에 먼저 풀려났다.` : '세월이 흘러 스스로 풀려났다.'}`.replace('의의', '의'));
      if (S.year >= g.until) return close(h, 'failed', 1 + big, `${J(H, '은')} 끝내 ${J(R.i(im), '의')} 봉인을 풀지 못했다. 돌문은 그대로 닫혀 있었다.`);
      return;
    }
    case 'seal': {
      if (live && !(g.t === 'h' && S.heroes[g.id].darkLord == null)) return;
      return mine ? close(h, 'done', 3, null)
        : close(h, 'lost', 1, `${J(H, '이')} 봉인하려던 ${J(T, '은')} 이미 다른 손에 의해 세상에서 사라졌다.`);
    }
  }
}

// 목적이 가리키는 다음 걸음: { q, target } (heroes.js가 실제로 보낸다)
export function goalAim(h, rng) {
  const S = G.S, g = h.goal;
  if (!isOpen(g)) return null;
  if (g.confront) {
    const { t, id } = g.confront;
    if (t === 'r' ? (S.nations[h.nation]?.fallen == null && S.nations[h.nation]?.ruler === id && S.heroes[id]?.alive) : targetLive({ t, id })) return t === 'r' ? { q: 'usurp' } : { b: { q: 'hunt', target: id }, d: { q: 'dragonslay', target: id }, w: { q: 'horde', target: id }, c: { q: 'liftcurse', target: id }, i: { q: 'seal', target: 'i:' + id }, h: { q: 'seal', target: 'h:' + id } }[t];
    g.confront = null;
  }
  const prep = () => rng.chance(0.5) ? { q: 'learn' } : { q: 'treasure' };
  if (g.kind === 'unseal') {
    const im = S.imms[g.im]; if (!im || im.state !== 'sealed') return null;
    const ward = h.spells.some(id => S.spells[id].effect === 'ward');
    if (im.sealedBy === 'creator' && !(S.mortalStart != null && alignmentDay(S.sky, S.year) >= 0)) return null;   // 지은 이가 건 봉인은 세 달이 줄지어 선 때에만 흔들린다
    return ward || h.legend || h.stats.mag + h.stats.wis >= 16 || rng.chance(0.25) ? { q: 'unseal', target: 'i:' + g.im } : prep();
  }
  const vsBeast = id => { const b = S.beasts[id]; if (!b || !b.alive || b.dormant) return null; return heroPow(h) + 9 < b.power * 0.85 && rng.chance(0.5) ? prep() : { q: 'hunt', target: id }; };
  if (g.kind === 'heal') return rng.wpick([{ q: 'pilgrim' }, { q: 'learn' }, { q: 'treasure' }], x => ({ pilgrim: 3, learn: 2, treasure: 2 })[x.q]);
  if (g.kind === 'throne' && g.deposition != null) {
    const n = S.nations[g.n];
    const supported = g.backing != null && S.heroes[g.backing]?.alive;
    return h.nation === g.n && n && n.fallen == null && n.ruler !== h.id &&
      (n.stability < 0.45 || supported) ? { q: 'usurp' } : null;
  }
  if (g.kind === 'throne') { const n = S.nations[h.nation]; return n && n.fallen == null && n.stability < 0.45 && h.moral.honor < 0.3 ? { q: 'usurp' } : h.stats.amb >= 8 ? { q: 'found' } : null; }
  if (g.t === 'd') { const d = S.dragons[g.id]; if (!d?.alive) return null; return heroPow(h) + 9 < dragonPower(d) * 0.75 && rng.chance(0.7) ? prep() : { q: 'dragonslay', target: g.id }; }
  if (g.t === 'b') return vsBeast(g.id);
  if (g.t === 'c') return { q: 'liftcurse', target: g.id };
  if (g.t === 'w') return { q: 'horde', target: g.id };
  if (g.t === 'h' || g.t === 'i') {
    // 봉인은 큰일이다: 먼저 힘(봉인의 마법·보물·불멸자의 지혜)을 모은다
    const ready = h.legend || h.spells.some(id => S.spells[id].effect === 'ward') || h.stats.mag + h.stats.wis >= 16;
    return ready || rng.chance(0.25) ? { q: 'seal', target: g.t + ':' + g.id } : prep();
  }
  return null;
}

export { killerOf };

// ── 계시: 내려다보는 신이 영웅에게 새 뜻을 내린다(revelation.js가 부른다) ───────────────
// 신의 동기마다 영웅이 좇을 법한 맹세의 순서. 이룰 수 있는 첫 번째가 선택된다.
const REVEAL_KINDS = { battle: ['seal', 'world', 'nation'], judge: ['seal', 'world', 'nation'], survival: ['nation', 'world'], help: ['nation', 'world'], hope: ['nation', 'world'], love: ['nation', 'world'],
  ambition: ['throne', 'world'], envy: ['throne', 'seal'], teach: ['world', 'nation'], law: ['world', 'nation'], ascetic: ['world', 'seal'], nature: ['world', 'nation'], pleasure: ['nation', 'world'] };
// 영웅에게 계시를 받을 만한 처지인가(한창 도전을 치르는 이는 건드리지 않는다)
export function canReveal(h) {
  const g = h.goal;
  return h.alive && h.nation != null && h.darkLord == null && h.unit == null && !h.away && !(isOpen(g) && (g.decision || g.confront));
}
// 계시로 세울 수 있는 맹세의 후보(난수 없음). 없으면 null
function revealOptions(h, motive) {
  const S = G.S, n = S.nations[h.nation]; if (!n || n.fallen != null) return null;
  for (const k of REVEAL_KINDS[motive] || ['world', 'nation']) {
    if (k === 'nation') { const t = nationThreats(n); if (t.length) return { k, t }; }
    if (k === 'world') { const t = worldThreats(); if (t.length) return { k, t }; }
    if (k === 'seal') { const t = immortalFoes(h); if (t.length) return { k, t }; }
    if (k === 'throne' && h.role !== 'ruler' && h.stats.amb >= 5) return { k, t: null };
  }
  return null;
}
export const canRevealTo = (h, motive) => canReveal(h) && !!revealOptions(h, motive);
function revealedGoal(h, motive, rng) {
  const o = revealOptions(h, motive); if (!o) return null;
  const since = G.S.year;
  if (o.k === 'throne') return { kind: 'throne', n: h.nation, since, state: 'open' };
  const x = rng.wpick(o.t, y => y.w);
  return { kind: o.k, t: x.t, id: x.id, ...(o.k === 'nation' ? { n: h.nation } : {}), since, state: 'open' };
}
// 새 맹세가 정해지면 옛 맹세를 접고(이어받을 이가 있으면 잇는다) 새 맹세를 세운다. 계시를 적은 기록 번호를 까닭으로 삼는다. 못 세우면 false
export function revealOath(h, motive, by, cause, rng) {
  const g = revealedGoal(h, motive, rng); if (!g) return false;
  g.revealed = by;
  if (isOpen(h.goal)) abandonOath(h, `${J(R.h(h), '은')} ${goalLine(h.goal)} 맹세를 내려놓았다. 하늘에서 내려온 뜻이 그의 마음을 온통 사로잡았기 때문이다.`, cause);
  swear(h, g, rng, `${J(R.h(h), '은')} 그 뜻에 매료되어 ${goalText(g)}고 맹세했다.`, cause);
  return true;
}
