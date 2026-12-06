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
      ...open.map(w => w.year)].filter(Number.isFinite);
    const since = recent.length ? Math.max(...recent) : (im.woundRecoverySince ??= S.year);
    if (S.year - since < IMM_HEAL_YEARS) continue;
    const originals = [];
    const names = [];
    const k = S.chron.length;
    for (let i = 0; i < im.wounds.length; i++) {
      let w = im.wounds[i];
      if (w.year > S.year || (w.healed != null && w.healed <= S.year)) continue;
      if (typeof w === 'string') w = im.wounds[i] = { what: w }; // 시점과 힘 손실을 기록하지 않았던 옛 상처
      const original = w.entry ?? (w.what && Number.isFinite(w.year) ? lastAbout(['i:' + im.id], S.year - w.year,
        e => e.y === w.year && e.cat === 'god' && plain(e.text).includes(plain(w.what))) : null);
      if (Number.isInteger(original)) originals.push(original);
      w.healed = S.year;
      w.healedEntry = k;
      if (Number.isFinite(w.loss) && w.loss > 0) im.power += w.loss;
      if (w.what) names.push('「' + w.what + '」');
    }
    im.lastWoundHeal = S.year;
    log('god', 2, J(R.i(im), '은') + ' ' + (S.year - since).toLocaleString('ko-KR') +
      '년 동안 은거한 끝에 남아 있던 상처에서 모두 회복하였다.' +
      (names.length ? ' 기록에 남은 상처: ' + names.join(', ') + '.' : ''),
    locR(im.sanctum?.region ?? im.home), originals);
  }
}
