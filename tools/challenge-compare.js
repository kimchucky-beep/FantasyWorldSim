import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('./challenge-history.js', import.meta.url));
const baseline = process.argv[2];
assert.ok(baseline, '기준 버전의 작업 폴더를 지정하세요');
function sample(root, years, mode) {
  return JSON.parse(execFileSync(process.execPath, [runner, root, String(years), ...(mode ? [mode] : [])], {encoding:'utf8'}));
}
const zero = sample('.',20);
assert.equal(zero.starts,0);
assert.deepEqual(zero,sample(baseline,20));
const active = sample('.',1000);
assert.ok(active.starts > 0);
assert.deepEqual(sample('.',1000,'--resume'),active);
assert.deepEqual(sample('.',1000,'--read'),active);
console.log({zero,baseline:sample(baseline,1000),active});
