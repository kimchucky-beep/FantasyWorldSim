import { activeImmWounds } from './immwounds.js';
import { G } from './state.js';
import { J, R, log } from './chron.js';
import { heroLearn } from './heroes.js';
import { heldBy, heroItemDuel } from './treasure.js';
import { abandonOath, targetLive } from './goals.js';
import { dragonPower } from './dragons.js';
import { hordeStrength } from './hordes.js';

function record(h, g, d, phase, words, imp = 1) {
  const event = log('hero', imp, words, { x: h.x, y: h.y }, d.last ?? d.basis);
  event.challenge = phase;
  event.oath = { hero: h.id, root: G.S.chron[g.entry]?.oath?.root ?? g.entry };
  d.last = g.tail = G.S.chron.length - 1;
  d.phase = phase;
}

// ── 맞서는 도전 (§40): 장애·수단·위험·대가. 괴수·드래곤·무리·저주·불멸자가 대상이다 ──
const warSpells = h => h.spells.filter(id => G.S.spells[id].effect === 'war').length;
const wound = h => { h.stats.str = Math.max(1, h.stats.str - 1); h.scars = (h.scars || 0) + 1; h.fame = Math.max(3, h.fame - 0.3); };
const nameOf = (t, id) => { const S = G.S; return t === 'b' ? R.b(S.beasts[id]) : t === 'd' ? R.d(S.dragons[id]) : t === 'w' ? R.w(S.hordes[id]) : t === 'c' ? R.c(S.curses[id]) : t === 'i' ? R.i(S.imms[id]) : (t === 'h' || t === 'r') ? R.h(S.heroes[id]) : ''; };
export const confrontLive = (h, t, id) => t === 'r' ? (G.S.nations[h.nation]?.fallen == null && G.S.nations[h.nation]?.ruler === id && !!G.S.heroes[id]?.alive) : !!targetLive({ t, id });
export function confrontOf(h, t, id) { const g = h.goal, d = g?.decision; return g?.confront && d?.kind === 'confront' && d.t === t && d.id === id && d.phase === 'execute' ? d : null; }
export const confrontCause = h => h.goal?.decision?.last;
export function confrontFall(h) { const d = h.goal.decision; d.phase = 'fell'; h.fame = Math.max(h.fame, 3); if (!h.epithet) h.epithet = '끝까지 맞선 자'; }
export const tactic = (h, t) => h.goal?.confront?.t === t && h.goal.confront.option === 'means';
// result: 'won'(대상이 사라졌다) | 'part'(크게 꺾었으나 남았다) | 'fled'(졌으나 살아 돌아왔다). margin은 이긴 정도(작을수록 아슬아슬)
export function confrontEnd(h, t, id, result, margin) {
  const S = G.S, g = h.goal, d = g.decision, who = J(R.h(h), '은'), nm = nameOf(t, id); g.confront = null;
  if (result === 'won') {
    const hurt = margin < 5; if (hurt) wound(h);
    if (d.underdog) { h.fame += 2; if (!h.epithet || /벤 자$|한 자$/.test(h.epithet)) h.epithet = '이길 수 없던 싸움을 이긴 자'; }
    record(h, g, d, 'done', who + ' ' + nm + '에게 맞선 끝에 뜻을 이루었다.' + (hurt ? ' 그러나 그 싸움에서 입은 상처로 힘이 꺾였다.' : '') + (d.underdog ? ' 사람들은 그가 이길 수 없는 싸움을 이겼다고 말했다.' : ''), 2);
  } else if (result === 'part') {
    if (margin < 5) wound(h);
    record(h, g, d, 'partial', who + ' ' + nm + '을 크게 꺾었으나 끝내 뿌리 뽑지는 못했다.' + (margin < 5 ? ' 그날의 상처로 힘이 꺾였다.' : ''), 2);
  } else {
    wound(h);
    if (t === 'b') { const b = S.beasts[id]; b.power = Math.max(1, b.power - Math.min(3, Math.max(1, Math.round(-margin / 3)))); }
    if (d.underdog && !h.epithet) h.epithet = '맞선 자';
    record(h, g, d, 'failed', who + ' ' + nm + '에게 맞섰으나 뜻을 이루지 못했다. 목숨은 건졌으나 그날의 상처로 힘이 꺾였다.' + (t === 'b' ? ' 괴수도 상처를 입었다.' : ''), 2);
  }
}

// 왕좌 맹세: 장애는 왕좌를 쥔 군주와 흔들리는 나라, 수단은 얻어 둔 친족·동료의 지지다. 나라가 흔들리는 때에만 기회가 생긴다
function throneCase(h, g) {
  const S = G.S, n = S.nations[h.nation], r = n && S.heroes[n.ruler];
  if (!n || n.fallen != null || !r?.alive || !r.stats || !h.stats || r === h || h.role === 'ruler' || !(n.stability < 0.45)) return null;
  const backed = g.backing != null && S.heroes[g.backing]?.alive;
  const p0 = 0.3 + (h.stats.str + h.stats.cha - r.stats.cha - 5) * 0.04 + (0.45 - n.stability), edge0 = (p0 - 0.4) * 20, edge = edge0 + (backed ? 1.6 : 0);
  const means = backed ? ['친족과 동료의 지지'] : [], risk = ['목숨', '쌓은 이름'];
  const base = { kind: 'confront', t: 'r', id: r.id, edge: Math.round(edge), underdog: edge0 < -4, means, risk };
  if (edge0 >= 0) return { ...base, option: 'frontal', targetState: `r${r.id}:f` };
  if (means.length && edge + 3 >= -2) return { ...base, option: 'means', targetState: `r${r.id}:m` };
  return { ...base, option: 'weak', targetState: `r${r.id}:w${Math.floor(edge / 4)}` };
}

// 영웅이 아는 만큼의 장애와, 가진 것 가운데 맞는 수단, 걸린 위험
function threatCase(h, g) {
  const S = G.S, t = g.t, id = g.id;
  if (S.year - h.born < h.adult) return null;
  if (g.kind === 'throne' && g.t == null) return throneCase(h, g);
  const party = G.hooks.partyPower ? G.hooks.partyPower(h, 'duel') : 0, item = heroItemDuel(h), wars = warSpells(h);
  const ward = h.spells.filter(x => S.spells[x].effect === 'ward').length, aid = h.spells.filter(x => ['heal', 'ward', 'sight'].includes(S.spells[x].effect)).length;
  let edge0, edge, means = [];
  if (t === 'b') {
    const b = S.beasts[id]; if (!b?.alive || b.dormant) return null;
    edge0 = h.stats.str * 1.3 + h.stats.mag * 0.8 + party - b.power; edge = edge0 + item + wars * 2;
    if (item > 0) means.push('보물'); if (wars > 0) means.push('싸움의 주문'); if (party > 0) means.push('길벗');
  } else if (t === 'd') {
    const d = S.dragons?.[id]; if (!d?.alive) return null;
    edge0 = h.stats.str * 1.3 + h.stats.mag * 0.8 - dragonPower(d) - 1.5; edge = edge0 + wars * 3 + item + party * 0.5;
    if (item > 0) means.push('보물'); if (wars > 0) means.push('싸움의 주문'); if (party > 0) means.push('길벗');
  } else if (t === 'w') {
    const w = S.hordes?.[id]; if (!w || w.gone != null) return null;
    const them = Math.max(1, hordeStrength(w) * 0.35), me0 = 30 + h.stats.str * 9 + h.stats.mag * 5, extra = wars * 12 + item * 4 + (G.hooks.partyPower ? G.hooks.partyPower(h, 'horde') : 0);
    edge0 = 10 * (me0 - them) / them; edge = 10 * (me0 + extra - them) / them;
    if (item > 0) means.push('보물'); if (wars > 0) means.push('싸움의 주문'); if (party > 0) means.push('길벗');
  } else if (t === 'c') {
    const c = S.curses[id]; if (!c?.active) return null;
    const p0 = 0.12 + h.stats.mag * 0.03 + h.stats.wis * 0.02 + (h.destiny?.curse === c.id ? 0.5 : 0), pe = aid * 0.08 + (G.hooks.partyPower ? G.hooks.partyPower(h, 'lift') : 0);
    edge0 = (p0 - 0.35) * 20; edge = (p0 + pe - 0.35) * 20;
    if (aid > 0) means.push('치유와 수호의 말'); if (party > 0) means.push('길벗');
  } else if (t === 'i' || t === 'h') {
    // 왕좌를 쥔 타락한 불멸자(영웅의 몸)를 봉인하는 맹세도 같은 불멸자의 힘을 가늠한다
    const dl = t === 'h' ? S.heroes[id] : null, im = t === 'h' ? (dl?.alive && dl.darkLord != null ? S.imms[dl.darkLord] : null) : S.imms[id];
    if (!im || ['sealed', 'slain'].includes(im.state)) return null;
    const p0 = 0.04 + (h.stats.mag + h.stats.wis) * 0.012 + (h.legend ? 0.22 : 0) + (im.state === 'fallen' ? 0.12 : 0) + (im.tier === 1 ? 0.06 : 0) - (activeImmWounds(im).length ? 0 : 0.03);
    const pe = ward * 0.1 + item * 0.01 + (G.hooks.partyPower ? G.hooks.partyPower(h, 'lift') : 0);
    edge0 = (p0 - 0.3) * 20; edge = (p0 + pe - 0.3) * 20;
    if (ward > 0) means.push('봉인의 말'); if (item > 0) means.push('보물');
  } else return null;
  const risk = ['목숨', ...(party > 0 ? ['길벗'] : []), ...(h.fame >= 3 ? ['쌓은 이름'] : [])];
  const base = { kind: 'confront', t, id, edge: Math.round(edge), underdog: edge0 < -4, means, risk };
  if (edge0 >= 0) return { ...base, option: 'frontal', targetState: `${t}${id}:f` };
  if (means.length && edge + 3 >= -2) return { ...base, option: 'means', targetState: `${t}${id}:m` };
  return { ...base, option: 'weak', targetState: `${t}${id}:w${Math.floor(edge / 4)}` };
}

function available(h, g, chosen) {
  const S = G.S;
  if (g.kind === 'heal') {
    const n = S.nations[h.nation];
    const spell = n.spells.find(id => ['heal','life'].includes(S.spells[id]?.effect) && !h.spells.includes(id));
    if (spell != null && n.fallen == null && h.home != null && S.towns[h.home]?.nation === n.id)
      return { option: 'study', targetState: spell };
  }
  if (g.t && g.kind !== 'heal') { const c = threatCase(h, g); if (c) return c; }
  if (g.kind === 'throne' && h.role !== 'ruler') {
    // 세계에 기록된 인연만 쓴다: 같은 가문, 길벗(동료·원정대). 망명 여부와 무관하게 왕좌를 노리는 이가 대상이다
    const tied = new Set([h.companionOf, ...(h.party || []), ...S.heroes.filter(x => x.companionOf === h.id).map(x => x.id)].filter(i => i != null));
    const ok = x => x && x !== h && x.alive && x.nation === h.nation && S.year - x.born >= x.adult && ((x.family && x.family === h.family) || tied.has(x.id));
    const relative = chosen == null ? S.heroes.find(ok) : (ok(S.heroes[chosen]) ? S.heroes[chosen] : null);
    if (relative && (chosen != null || g.appealed !== relative.id)) return { option: 'appeal', targetState: relative.id };
    const c = threatCase(h, g); if (c) return c;
  }
}
const tie = (h, x) => x.family && x.family === h.family ? '친족' : '동료';

// 한 번에 한 건만 확정해 같은 해에도 다음 달의 다른 영웅에게 기회를 남긴다.
export function challengesMonth() {
  const S = G.S;
  if (S.challengeStarts && S.challengeStarts.year !== S.year) S.challengeStarts = { year: S.year, count: 0 };
  let started = false;
  for (const h of S.heroes) {
    const g = h.goal;
    if (h.pendingChallenge && h.pendingChallenge.entry !== g?.entry) {
      const pending = h.pendingChallenge;
      record(h, pending, pending.decision, 'cancel', J(R.h(h), '은') + ' 처음의 맹세가 끝나 남은 준비를 거두었다.');
      delete h.pendingChallenge;
    }
    if (!g) continue;
    const d = g.decision;
    if (d?.phase === 'decision') {
      delete h.pendingChallenge;
      const who = J(R.h(h), '은');
      if (!h.alive || g.state !== 'open' || h.ctrl || h.unit != null || (g.until != null && S.year >= g.until)) {
        record(h, g, d, 'cancel', who + ' 달라진 사정으로 준비를 중단했다.');
        continue;
      }
      if (d.kind === 'confront' || d.kind === 'beast') { confrontStart(h, g, d, who); continue; }
      const next = available(h, g, d.option === 'appeal' ? d.targetState : undefined);
      if (next?.option !== d.option || next.targetState !== d.targetState) {
        record(h, g, d, 'cancel', who + ' 전에 정한 수단을 더 쓸 수 없어 물러났다.');
        continue;
      }
      if (d.option === 'study') {
        record(h,g,d,'execute',who + ' 고향에 전해지는 치유술을 익혀 보았다.');
        const learned = heroLearn(h,d.targetState);
        record(h,g,d,learned ? 'done' : 'failed', who + (learned ? ' 치유술을 익혀 맹세를 이룰 길을 얻었다.' : ' 끝내 그 마법을 익히지 못했다.'));
        if (learned && g.remedyEntry == null && Number.isInteger(d.last)) { g.remedyEntry = d.last; if (S.chron[d.last]?.oath) S.chron[d.last].oath.remedy = true; }
      } else {
        const ally = S.heroes[d.targetState];
        if (S.nations[h.nation].ruler === ally.id && h.moral.honor >= 0.3) {
          record(h,g,d,'withdraw', who + ' 왕좌에 있는 ' + tie(h, ally) + ' ' + J(R.h(ally), '을') + ' 왕위 다툼에 끌어들이지 않기로 했다.');
          continue;
        }
        record(h,g,d,'execute',who + ' ' + R.h(ally) + '에게' + (h.exiled ? ' 왕좌를 되찾도록' : ' 왕좌에 오르도록') + ' 지지해 달라고 청했다.');
        const accepted = ally.moral.honor < 0 || ally.exiled === true;
        record(h,g,d,accepted ? 'done' : 'failed',J(R.h(ally),'은') + (accepted ? ' 왕위 요구를 지지했다.' : ' 왕위 다툼에 끼기를 거절했다.'));
        if (accepted) { g.backing = ally.id; g.backingEntry = d.last; }
      }
      continue;
    }
    if (started || d?.phase === 'execute' || !h.alive || h.ctrl || h.unit != null || g.state !== 'open' || !Number.isInteger(g.entry) ||
        (h.challengeCount || 0) >= 3 || S.challengeStarts?.count >= 4 || (g.until != null && S.year >= g.until)) continue;
    const next = available(h,g);
    if (!next || (d?.targetState === next.targetState && (d.option === next.option || next.option === 'weak'))) continue;
    const basis = g.entry;
    if (!S.chron[basis]?.refs.includes('h:' + h.id)) continue;
    if (next.option === 'prepare' && (h.prepCount || 0) >= 2) continue;
    if (next.option === 'weak') {
      // 힘이 모자란 줄 아는 영웅의 선택: 맞서거나, 힘을 기르거나, 맹세를 접거나. 확정할 때만 난수를 쓴다
      const love = g.kind === 'love';
      next.option = G.rng.wpick(['frontal', 'prepare', 'withdraw'], o => ({ frontal: Math.max(0.05, 0.25 + (h.stats.amb - 6) * 0.05) + (love ? 0.35 : 0), prepare: (h.prepCount || 0) >= 2 ? 0 : 1, withdraw: love ? 0.05 : 0.3 })[o]);   // 준비 한도에 닿았으면 처음부터 선택지에서 뺀다(뽑았다 지우면 추첨만 낭비된다)
    }
    if (next.option === 'appeal') g.appealed = next.targetState;
    const decision = g.decision = { ...next, at: [S.year,S.month], basis };
    S.challengeStarts ??= { year:S.year,count:0 };
    if (next.option !== 'prepare') { S.challengeStarts.count++; h.challengeCount = (h.challengeCount || 0) + 1; }
    else if ((h.prepCount = (h.prepCount || 0) + 1) > 2) { delete g.decision; continue; }
    h.challengeCount = h.challengeCount || 0;
    h.pendingChallenge = { entry:g.entry, decision };
    started = true;
    if (next.kind === 'confront') { record(h, g, decision, 'decision', J(R.h(h), '은') + ' ' + nameOf(next.t, next.id) + (next.option === 'withdraw' ? '의 힘을 가늠해 보고 물러설 마음을 먹었다.' : next.option === 'prepare' ? '의 힘을 가늠해 보고 먼저 힘을 기르기로 했다.' : '에게 맞서기로 마음을 정했다.')); continue; }
    record(h,g,decision,'decision',J(R.h(h),'은') + (next.option === 'study' ? ' 병자를 위해 남은 시간을 고향의 치유술에 쓰기로 했다.' : (h.exiled ? ' 망명 중에도 왕위를 주장하며 ' : ' 왕좌를 노리며 ') + tie(h, S.heroes[next.targetState]) + '에게 뜻을 밝히기로 했다.'));
  }
}

// 결정 다음 달: 장애 앞에서 실제로 행동에 옮긴다
function confrontStart(h, g, d, who) {
  if (d.kind === 'beast') { d.kind = 'confront'; d.t = 'b'; d.id = d.beast; }   // 옛 저장
  const t = d.t, id = d.id, nm = nameOf(t, id);
  if (!confrontLive(h, t, id)) { record(h, g, d, 'cancel', who + ' 맞서려던 상대가 사라져 길을 거두었다.'); return; }
  const means = d.means.length ? d.means.join('·') : '';
  if (d.option === 'withdraw') {
    record(h, g, d, 'withdraw', who + ' ' + J(nm, '은') + ' 자신이 감당할 상대가 아님을 깨닫고, 맹세를 거두기로 마음먹었다.');
    abandonOath(h, who + ' 결국 그 맹세를 접었다.', d.last);
  } else if (d.option === 'prepare') {
    d.phase = 'prepared';   // 결정 기록 한 줄이면 된다: 이어지는 배움·보물 찾기가 맹세에 묶여 남는다
  } else {
    g.confront = { t, id, option: d.option };
    record(h, g, d, 'execute', d.option === 'means'
      ? who + ' 힘으로는 모자라도 ' + means + '에 기대어 ' + nm + '의 약한 곳을 노리러 나섰다. 걸린 것은 ' + d.risk.join('과 ') + '이었다.'
      : who + (d.underdog ? ' 이길 가망이 낮은 줄 알면서도 ' : ' ') + nm + '에게 맞서러 나섰다. 걸린 것은 ' + d.risk.join('과 ') + '이었다.');
  }
}
