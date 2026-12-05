import { G } from './state.js';
import { J, R, log } from './chron.js';
import { heroLearn } from './heroes.js';

function record(h, g, d, phase, words) {
  const event = log('hero', 1, words, { x: h.x, y: h.y }, d.last ?? d.basis);
  event.challenge = phase;
  event.oath = { hero: h.id, root: G.S.chron[g.entry]?.oath?.root ?? g.entry };
  d.last = G.S.chron.length - 1;
  d.phase = phase;
}

function available(h, g, chosen) {
  const S = G.S;
  if (g.kind === 'heal') {
    const n = S.nations[h.nation];
    const spell = n.spells.find(id => ['heal','life'].includes(S.spells[id]?.effect) && !h.spells.includes(id));
    if (spell != null && n.fallen == null && h.home != null && S.towns[h.home]?.nation === n.id)
      return { option: 'study', targetState: spell };
  }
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
    if (started || !h.alive || h.ctrl || h.unit != null || g.state !== 'open' || !Number.isInteger(g.entry) ||
        (h.challengeCount || 0) >= 3 || S.challengeStarts?.count >= 4 || (g.until != null && S.year >= g.until)) continue;
    const next = available(h,g);
    if (!next || (d?.targetState === next.targetState && d.option === next.option)) continue;
    const basis = g.entry;
    if (!S.chron[basis]?.refs.includes('h:' + h.id)) continue;
    const decision = g.decision = { ...next, at: [S.year,S.month], basis };
    S.challengeStarts ??= { year:S.year,count:0 };
    S.challengeStarts.count++;
    h.challengeCount = (h.challengeCount || 0) + 1;
    h.pendingChallenge = { entry:g.entry, decision };
    started = true;
    record(h,g,decision,'decision',J(R.h(h),'은') + (next.option === 'study' ? ' 병자를 위해 남은 시간을 고향의 치유술에 쓰기로 했다.' : (h.exiled ? ' 망명 중에도 왕위를 주장하며 ' : ' 왕좌를 노리며 ') + tie(h, S.heroes[next.targetState]) + '에게 뜻을 밝히기로 했다.'));
  }
}
