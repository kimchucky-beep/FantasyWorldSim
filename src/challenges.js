import { G } from './state.js';
import { J, R, log } from './chron.js';
import { heroLearn } from './heroes.js';
import { heldBy, heroItemDuel } from './treasure.js';
import { abandonOath } from './goals.js';

function record(h, g, d, phase, words, imp = 1) {
  const event = log('hero', imp, words, { x: h.x, y: h.y }, d.last ?? d.basis);
  event.challenge = phase;
  event.oath = { hero: h.id, root: G.S.chron[g.entry]?.oath?.root ?? g.entry };
  d.last = g.tail = G.S.chron.length - 1;
  d.phase = phase;
}

// ── 괴수와 맞서는 도전 (§40): 장애·수단·위험·대가 ──
const warSpells = h => h.spells.filter(id => G.S.spells[id].effect === 'war').length;
const wound = h => { h.stats.str = Math.max(1, h.stats.str - 1); h.scars = (h.scars || 0) + 1; h.fame = Math.max(3, h.fame - 0.3); };
export function confrontOf(h, b) { const g = h.goal, d = g?.decision; return g?.confront && d?.kind === 'beast' && d.beast === b.id && d.phase === 'execute' ? d : null; }
export const confrontCause = h => h.goal?.decision?.last;
export function confrontFall(h) { const d = h.goal.decision; d.phase = 'fell'; h.fame = Math.max(h.fame, 3); if (!h.epithet) h.epithet = '끝까지 맞선 자'; }
export function confrontEnd(h, b, result, margin) {
  const g = h.goal, d = g.decision, who = J(R.h(h), '은'); g.confront = null;
  if (result === 'won') {
    const hurt = margin < 5; if (hurt) wound(h);
    if (d.underdog) { h.fame += 2; if (!h.epithet || /벤 자$/.test(h.epithet)) h.epithet = '이길 수 없던 싸움을 이긴 자'; }
    record(h, g, d, 'done', who + ' ' + R.b(b) + '에게 맞선 끝에 뜻을 이루었다.' + (hurt ? ' 그러나 그 싸움에서 입은 상처로 힘이 꺾였다.' : '') + (d.underdog ? ' 사람들은 그가 이길 수 없는 싸움을 이겼다고 말했다.' : ''), 2);
  } else {
    wound(h);
    const dent = Math.min(3, Math.max(1, Math.round(-margin / 3))); b.power = Math.max(1, b.power - dent);
    if (d.underdog && !h.epithet) h.epithet = '괴수에게 맞선 자';
    record(h, g, d, 'failed', who + ' ' + R.b(b) + '에게 상처를 입혔으나 쓰러뜨리지는 못했다. 목숨은 건졌으나 그날의 상처로 힘이 꺾였다.', 2);
  }
}

// 영웅이 아는 만큼의 장애와, 가진 것 가운데 맞는 수단, 걸린 위험
function beastCase(h, g) {
  const S = G.S, b = S.beasts[g.id];
  if (!b || !b.alive || b.dormant || S.year - h.born < h.adult) return null;
  const party = G.hooks.partyPower ? G.hooks.partyPower(h, 'duel') : 0;
  const pow = h.stats.str * 1.3 + h.stats.mag * 0.8 + party, item = heroItemDuel(h), wars = warSpells(h);
  const edge0 = pow - b.power, edge = edge0 + item + wars * 2;
  const means = [item > 0 && '보물', wars > 0 && '싸움의 주문', party > 0 && '길벗'].filter(Boolean);
  const risk = ['목숨', ...(party > 0 ? ['길벗'] : []), ...(h.fame >= 3 ? ['쌓은 이름'] : [])];
  const base = { kind: 'beast', beast: b.id, edge: Math.round(edge), underdog: edge0 < -4, means, risk };
  const bucket = Math.floor(edge / 4);
  if (edge >= 0) return { ...base, option: 'frontal', targetState: `${b.id}:f` };
  if (means.length && edge + 3 >= -2) return { ...base, option: 'means', targetState: `${b.id}:m` };
  return { ...base, option: 'weak', targetState: `${b.id}:w${bucket}` };
}

function available(h, g, chosen) {
  const S = G.S;
  if (g.kind === 'heal') {
    const n = S.nations[h.nation];
    const spell = n.spells.find(id => ['heal','life'].includes(S.spells[id]?.effect) && !h.spells.includes(id));
    if (spell != null && n.fallen == null && h.home != null && S.towns[h.home]?.nation === n.id)
      return { option: 'study', targetState: spell };
  }
  if (g.t === 'b' && g.kind !== 'heal') { const c = beastCase(h, g); if (c) return c; }
  if (g.kind === 'throne' && h.role !== 'ruler') {
    // 세계에 기록된 인연만 쓴다: 같은 가문, 길벗(동료·원정대). 망명 여부와 무관하게 왕좌를 노리는 이가 대상이다
    const tied = new Set([h.companionOf, ...(h.party || []), ...S.heroes.filter(x => x.companionOf === h.id).map(x => x.id)].filter(i => i != null));
    const ok = x => x && x !== h && x.alive && x.nation === h.nation && S.year - x.born >= x.adult && ((x.family && x.family === h.family) || tied.has(x.id));
    const relative = chosen == null ? S.heroes.find(ok) : (ok(S.heroes[chosen]) ? S.heroes[chosen] : null);
    if (relative) return { option: 'appeal', targetState: relative.id };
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
      if (d.kind === 'beast') { confrontStart(h, g, d, who); continue; }
      const next = available(h, g, d.option === 'appeal' ? d.targetState : undefined);
      if (next?.option !== d.option || next.targetState !== d.targetState) {
        record(h, g, d, 'cancel', who + ' 전에 정한 수단을 더 쓸 수 없어 물러났다.');
        continue;
      }
      if (d.option === 'study') {
        record(h,g,d,'execute',who + ' 고향에 전해지는 치유술을 익혀 보았다.');
        const learned = heroLearn(h,d.targetState);
        record(h,g,d,learned ? 'done' : 'failed', who + (learned ? ' 치유술을 익혀 맹세를 이룰 길을 얻었다.' : ' 끝내 그 마법을 익히지 못했다.'));
      } else {
        const ally = S.heroes[d.targetState];
        if (S.nations[h.nation].ruler === ally.id && h.moral.honor >= 0.3) {
          record(h,g,d,'withdraw', who + ' 왕좌에 있는 ' + tie(h, ally) + ' ' + J(R.h(ally), '을') + ' 왕위 다툼에 끌어들이지 않기로 했다.');
          continue;
        }
        record(h,g,d,'execute',who + ' ' + R.h(ally) + '에게' + (h.exiled ? ' 왕좌를 되찾도록' : ' 왕좌에 오르도록') + ' 지지해 달라고 청했다.');
        const accepted = ally.moral.honor < 0 || ally.exiled === true;
        record(h,g,d,accepted ? 'done' : 'failed',J(R.h(ally),'은') + (accepted ? ' 왕위 요구를 지지했다.' : ' 왕위 다툼에 끼기를 거절했다.'));
      }
      continue;
    }
    if (started || d?.phase === 'execute' || !h.alive || h.ctrl || h.unit != null || g.state !== 'open' || !Number.isInteger(g.entry) ||
        (h.challengeCount || 0) >= 3 || S.challengeStarts?.count >= 4 || (g.until != null && S.year >= g.until)) continue;
    const next = available(h,g);
    if (!next || (d?.targetState === next.targetState && (d.option === next.option || next.option === 'weak'))) continue;
    const basis = g.entry;
    if (!S.chron[basis]?.refs.includes('h:' + h.id)) continue;
    if (next.option === 'weak') {
      // 힘이 모자란 줄 아는 영웅의 선택: 맞서거나, 힘을 기르거나, 맹세를 접거나. 확정할 때만 난수를 쓴다
      const love = g.kind === 'love';
      next.option = G.rng.wpick(['frontal', 'prepare', 'withdraw'], o => ({ frontal: Math.max(0.05, 0.25 + (h.stats.amb - 6) * 0.05) + (love ? 0.35 : 0), prepare: 1, withdraw: love ? 0.05 : 0.3 })[o]);
    }
    const decision = g.decision = { ...next, at: [S.year,S.month], basis };
    S.challengeStarts ??= { year:S.year,count:0 };
    if (next.option !== 'prepare') { S.challengeStarts.count++; h.challengeCount = (h.challengeCount || 0) + 1; }
    else if ((h.prepCount = (h.prepCount || 0) + 1) > 2) { delete g.decision; continue; }
    h.challengeCount = h.challengeCount || 0;
    h.pendingChallenge = { entry:g.entry, decision };
    started = true;
    if (next.kind === 'beast') { record(h, g, decision, 'decision', J(R.h(h), '은') + ' ' + R.b(S.beasts[next.beast]) + (next.option === 'withdraw' ? '의 힘을 가늠해 보고 물러설 마음을 먹었다.' : next.option === 'prepare' ? '의 힘을 가늠해 보고 먼저 힘을 기르기로 했다.' : '에게 맞서기로 마음을 정했다.')); continue; }
    record(h,g,decision,'decision',J(R.h(h),'은') + (next.option === 'study' ? ' 병자를 위해 남은 시간을 고향의 치유술에 쓰기로 했다.' : (h.exiled ? ' 망명 중에도 왕위를 주장하며 ' : ' 왕좌를 노리며 ') + tie(h, S.heroes[next.targetState]) + '에게 뜻을 밝히기로 했다.'));
  }
}

// 결정 다음 달: 괴수 앞에서 실제로 행동에 옮긴다
function confrontStart(h, g, d, who) {
  const S = G.S, b = S.beasts[d.beast];
  if (!b?.alive || b.dormant) { record(h, g, d, 'cancel', who + ' 맞서려던 괴수가 사라져 길을 거두었다.'); return; }
  const means = d.means.length ? d.means.join('·') : '';
  if (d.option === 'withdraw') {
    record(h, g, d, 'withdraw', who + ' ' + J(R.b(b), '은') + ' 자신이 감당할 상대가 아니라며 걸었던 것을 지키기로 했다.');
    abandonOath(h, who + ' 끝내 맹세를 접었다.', d.last);
  } else if (d.option === 'prepare') {
    d.phase = 'prepared';   // 결정 기록 한 줄이면 된다: 이어지는 배움·보물 찾기가 맹세에 묶여 남는다
  } else {
    g.confront = { beast: b.id, option: d.option };
    record(h, g, d, 'execute', d.option === 'means'
      ? who + ' 힘으로는 모자라도 ' + means + '에 기대어 ' + R.b(b) + '의 약한 곳을 노리러 나섰다. 걸린 것은 ' + d.risk.join('과 ') + '이었다.'
      : who + (d.underdog ? ' 이길 가망이 낮은 줄 알면서도 ' : ' ') + R.b(b) + '에게 맞서러 나섰다. 걸린 것은 ' + d.risk.join('과 ') + '이었다.');
  }
}
