// 자연 진행으로만 창조주의 외면 빈도와 재발 간격을 센다.
// node tools/century-frequency.js [지성력 진행 연수=1600] [seed ...]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';

const [requestedYears = '1600', ...args] = process.argv.slice(2);
const years = Number(requestedYears);
if (!Number.isSafeInteger(years) || years < 1 || years > 20000) {
  console.error('Usage: node tools/century-frequency.js [years 1-20000] [seed ...]');
  process.exit(2);
}
const seeds = [...new Set(args.length ? args : ['alpha', 'gamma', '노래-7458'])];
const countBy = list => list.reduce((sum, c) => {
  sum[c.source] = (sum[c.source] ?? 0) + 1;
  return sum;
}, { sky: 0, people: 0 });
const sourceOf = (S, x) => x.source || S.chron[x.root]?.catastrophe?.source || 'sky';
const results = [];
let bad = 0;
for (const seed of seeds) {
  const started = performance.now(), S = newWorld(seed);
  for (let i = 0; S.era !== 'mortal' && i < 400; i++) step();
  if (S.era !== 'mortal') throw new Error('Seed did not reach the mortal age: ' + seed);
  const first = S.year - S.mortalStart + 1;
  for (let i = 0; i < years * 12; i++) step();
  const year = y => y - S.mortalStart + 1;
  const notices = S.chron.filter(e => e.catastrophe);
  const noticesByStage = stage => notices.filter(e => e.catastrophe.stage === stage)
    .map(e => ({ year: year(e.y), source: sourceOf(S, e.catastrophe), root: e.catastrophe.root }));
  const omens = noticesByStage('omen'), opened = noticesByStage('absence'), returned = noticesByStage('return');
  const endedByRoot = new Map(returned.map(e => [e.root, e.year]));
  const events = opened.map(({ year: absence, root, source }) => {
    const ret = endedByRoot.get(root) ?? null;
    return { source, absence, return: ret, duration: ret === null ? null : ret - absence };
  });
  const startIntervals = events.slice(1).map((e, i) => e.absence - events[i].absence);
  const restIntervals = events.slice(1).flatMap((e, i) => events[i].return === null ? [] : [e.absence - events[i].return]);
  const following = (entries, e) => entries.find(next => next.year >= e.year && next.root !== e.root);
  const cooldownViolations = returned.flatMap(e => {
    const next = following(omens, e) ?? following(opened, e);
    return next && next.year - e.year < 550 ? [{ return: e.year, nextOmenOrAbsence: next.year, elapsed: next.year - e.year }] : [];
  });
  const durationViolations = events.filter(e => e.duration !== null && e.duration !== 100);
  const overlapViolations = events.slice(0, -1).filter((e, i) => e.return === null || events[i+1].absence < e.return);
  const ongoingViolation = events.some(e => e.return === null && year(S.year) - e.absence >= 100);
  bad += cooldownViolations.length + durationViolations.length + overlapViolations.length + Number(ongoingViolation);
  const summary = { seed, years, range: [first, year(S.year)], omensBySource: countBy(omens),
    startsBySource: countBy(events), events, startIntervals, restIntervals,
    violations: { cooldown: cooldownViolations, duration: durationViolations, overlap: overlapViolations, overdue: ongoingViolation },
    elapsedSeconds: Math.round((performance.now() - started) / 1000) };
  results.push(summary);
  console.log(JSON.stringify(summary));
}
const starts = results.flatMap(r => r.events);
const worldYears = years * results.length;
console.log(JSON.stringify({ sample: { worlds: results.length, worldYears }, totalStarts: starts.length,
  startsBySource: countBy(starts), startsPerThousandWorldYears: +(starts.length * 1000 / worldYears).toFixed(3),
  completed: starts.filter(e => e.return !== null).length, totalViolations: bad }));
if (bad) process.exitCode = 1;
