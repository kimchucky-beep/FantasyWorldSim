import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('./challenge-history.js', import.meta.url));
function sample(root, years, mode) {
  return JSON.parse(execFileSync(process.execPath, [runner, root, String(years), ...(mode ? [mode] : [])], {encoding:'utf8'}));
}
// 연대기 해시와 난수 상태만 견준다(바이트 수·도전 시작 수는 구조가 바뀌면 달라지므로 보지 않는다)
const key = r => ({hash: r.history, rng: r.rng});
const active = sample('.',1000);
assert.ok(active.starts > 0);
assert.deepEqual(key(sample('.',1000,'--resume')),key(active));
assert.deepEqual(key(sample('.',1000,'--read')),key(active));
console.log({active:key(active),starts:active.starts});
