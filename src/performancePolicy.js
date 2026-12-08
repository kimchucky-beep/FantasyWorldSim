export const NORMAL_CHECKPOINT_MS = 90_000;
const MAX_CHECKPOINT_MS = 600_000;
// Keep the usual cadence for cheap saves, but let a very large world run
// between full checkpoints. The previous committed save is never removed here.
export function checkpointDelay(writeMs) {
  return Math.min(MAX_CHECKPOINT_MS, Math.max(NORMAL_CHECKPOINT_MS, Math.ceil(writeMs * 8)));
}
export function largeHistory(S) {
  return (S?.chron?.length ?? 0) >= 250_000;
}
export function monthBudget(large, hidden) {
  return hidden ? 150 : large ? 8 : 40;
}
export function shouldPaint(now, lastPaint, large, invalidated) {
  return invalidated || !large || now - lastPaint >= 32;
}
