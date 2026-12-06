import { G, yearText } from './state.js';
import { R } from './chron.js';

// 예전 저장은 양쪽이 직접 적힌 전투만 이 전쟁에 넣는다. 없는 지휘관·전과는 추정하지 않는다.
export function warBattleEntries(w, S = G.S) {
  const a = 'n:' + w.a, b = 'n:' + w.b;
  const pool = new Set(w.entries || []);
  if (pool.size < w.battles) {
    const idx = S === G.S ? G.idx?.[a] : null;
    const next = w.open != null && w.close == null ? (S.warlog || []).find(x => x.open > w.open &&
      x.start <= (w.end ?? S.year) && (x.a === w.a && x.b === w.b || x.a === w.b && x.b === w.a)) : null;
    for (const k of idx ?? S.chron.keys()) {
      const e = S.chron[k];
      if (e?.cat !== 'war' || e.y < w.start || e.y > (w.end ?? S.year) ||
        (w.open != null && k <= w.open) || (w.close != null && k > w.close) || (next && k >= next.open)) continue;
      if (e.battle ? e.battle.war === w.id : e.refs?.includes(a) && e.refs.includes(b) && / 전투:/.test(e.text)) pool.add(k);
    }
  }
  return [...pool].sort((a,b) => a-b).map(k => S.chron[k]).filter(Boolean);
}

export function warRecordLines(w, S = G.S) {
  return warBattleEntries(w,S).map(e => {
    const battle = e.battle;
    const date = yearText(e.y, S) + ' ' + (e.m + 1) + '월';
    if (!battle) {
      const hasCommander = /군대를 이끈 이는 \{\{h:/.test(e.text);
      return date + ' · ' + e.text + (hasCommander ? ' 수비 지휘관은 기록에 없다.' : ' 양쪽 지휘관은 기록에 없다.');
    }
    const force = Number.isFinite(battle.army) ? ' 공격군 ' + Math.round(battle.army).toLocaleString('ko-KR') + '명.' : '';
    const heroes = battle.fallen?.map(id => S.heroes[id]).filter(Boolean) || [];
    const fallen = heroes.length ? ' 이 싸움에서 쓰러진 이: ' + heroes.map(R.h).join(', ') + '.' : '';
    return date + ' · ' + e.text + force + (battle.commander == null ? ' 공격 지휘관은 기록에 없다.' : '') +
      ' 수비 지휘관은 기록에 없다.' + fallen;
  });
}
