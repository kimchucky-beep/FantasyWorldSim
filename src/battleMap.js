// 지도 전투 기호는 실제 좌표가 기록된 전투에서만 만든다. 시뮬레이션은 바꾸지 않는다.
export const BATTLE_MONTHS = 12;
const STAGES = new Set(['divineBattle', 'heroBattle', 'agelessBattle', 'defiance',
  'dragonDivineResult', 'beastClash', 'beastRaid']);
const COMBAT_MODES = new Set(['terrain', 'politics', 'species', 'faith', 'moral', 'mystic']);
export const showsBattles = mode => COMBAT_MODES.has(mode);

const isBattle = e => e.battle || STAGES.has(e.catastrophe?.stage) ||
  ['clash', 'defend'].includes(e.hordeHero?.kind) ||
  (e.cat === 'war' && /^.+ 전투: /.test(e.text ?? ''));

let cache;
export function recentBattleMarks(S) {
  const log = S.chron, now = S.year * 12 + (S.month ?? 0);
  if (cache?.S === S && cache.log === log && cache.length === log.length && cache.now === now) return cache.marks;
  const marks = [], seen = new Set();
  for (let k = log.length - 1; k >= 0; k--) {
    const e = log[k], age = now - (e.y * 12 + (e.m ?? 0));
    if (age >= BATTLE_MONTHS) break;
    if (age < 0 || !Number.isFinite(e.x) || !Number.isFinite(e.yy) || !isBattle(e)) continue;
    const key = e.x + ':' + e.yy;
    if (seen.has(key)) continue;
    seen.add(key);
    marks.push({ k, x: e.x, y: e.yy });
  }
  cache = { S, log, length: log.length, now, marks };
  return marks;
}

// 두 자루 모두 위쪽이 날 끝, 아래쪽이 손잡이. 범례와 지도는 같은 벡터를 쓴다.
const BLADE = 'M0 -9 L2 -6 L1.5 3 H-1.5 L-2 -6 Z';
const GRIP = 'M-4 2 H4 V4 H1 V8 H-1 V4 H-4 Z';
const EDGE = '#21141a', STEEL = '#fff3e1', BRASS = '#f3b267';
export const battleLegend = [-44, 44].map(a =>
  `<g transform="translate(8 8) scale(.74) rotate(${a})" stroke="${EDGE}" stroke-linejoin="round"><path d="${BLADE}" fill="${STEEL}"/><path d="${GRIP}" fill="${BRASS}"/></g>`
).join('');

let blade, grip;
export const BATTLE_RADIUS = 12;
export function drawBattleMark(ctx, sx, sy, dpr) {
  blade ??= new Path2D(BLADE);
  grip ??= new Path2D(GRIP);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(dpr, dpr);
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, 2 * Math.PI);
  ctx.fillStyle = '#58241f';
  ctx.fill();
  ctx.strokeStyle = '#f2ac78';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.15;
  for (const angle of [-44, 44]) {
    ctx.save();
    ctx.rotate(angle * Math.PI / 180);
    ctx.fillStyle = STEEL; ctx.fill(blade); ctx.stroke(blade);
    ctx.fillStyle = BRASS; ctx.fill(grip); ctx.stroke(grip);
    ctx.restore();
  }
  ctx.restore();
}
