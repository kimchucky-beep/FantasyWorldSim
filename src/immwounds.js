import { G } from './state.js';
import { J, R, locR, log, lastAbout, plain } from './chron.js';

export const IMM_HEAL_YEARS = 200;
export const activeImmWounds = (im, year = Infinity) => (im.wounds || []).filter(w =>
  (w.year == null || w.year <= year) && (w.healed == null || w.healed > year));
export const healedImmWounds = (im, year = Infinity) => (im.wounds || []).filter(w => w.healed != null && w.healed <= year);

export function beginImmRetreat(im) {
  im.state = 'withdrawn';
  im.withdrew = G.S.year;
}

// 같은 상처가 다시 생겼을 때도 사건을 덮어쓰지 않고 별도의 이력으로 남긴다.
export function rememberImmWound(im, { what, by = null, cause = null, loss = 0, entry = null }) {
  const w = { year: G.S.year, what, by, cause, loss, entry };
  (im.wounds ?? (im.wounds = [])).push(w);
  return w;
}

export function healImmWoundsYear() {
  const S = G.S;
  for (const im of S.imms) {
    if (im.state !== 'withdrawn' || im.errand || !im.wounds?.length) continue;
    const open = activeImmWounds(im, S.year);
    if (!open.length) continue;
    // 옛 저장에는 권속의 마지막 복귀 시각이 없는 경우가 있다. 확인 가능한 활동의 마지막 시각보다 앞서 세지 않는다.
    const lastAid = im.aided?.at(-1)?.year;
    const recent = [im.withdrew, im.hidingSince, im.unsealed, im.emerged, im.fell,
      lastAid == null || (im.withdrew ?? -Infinity) >= lastAid ? null : lastAid + 15,
      im.lastWoundHeal, ...open.map(w => w.year)].filter(Number.isFinite);
    const since = recent.length ? Math.max(...recent) : (im.woundRecoverySince ??= S.year);
    if (S.year - since < IMM_HEAL_YEARS) continue;
    let w = open.reduce((a,b) => (a.year ?? -Infinity) <= (b.year ?? -Infinity) ? a : b);
    if (typeof w === 'string') {
      const i = im.wounds.indexOf(w);
      w = im.wounds[i] = { what: w }; // 날짜가 없는 옛 상처는 그대로 날짜를 비워 둔다.
    }
    const original = w.entry ?? (w.what && Number.isFinite(w.year) ? lastAbout(['i:' + im.id], S.year - w.year,
      e => e.y === w.year && e.cat === 'god' && plain(e.text).includes(plain(w.what))) : null);
    w.healed = im.lastWoundHeal = S.year;
    if (Number.isFinite(w.loss) && w.loss > 0) im.power += w.loss;
    const k = S.chron.length;
    log('god', 2, J(R.i(im), '은') + ' ' + (S.year - since).toLocaleString('ko-KR') +
      '년 동안 은거한 끝에 오래된 상처 하나에서 회복하였다. 기록에 남은 그 상처는 「' +
      (w.what ?? String(w)) + '」이다.', locR(im.sanctum?.region ?? im.home), original);
    w.healedEntry = k;
  }
}
