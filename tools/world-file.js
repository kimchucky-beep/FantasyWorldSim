// node tools/world-file.js [path-to-an-existing-export]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';
import { ioYield, writeWorldJSON, readWorldJSON } from '../src/worldFileJSON.js';
import { checkWorldAsync } from '../src/worldcheck.js';
import { prepareChronIndex } from '../src/chron.js';
import { newWorld, loadWorld, prepareSavedPlanet, step } from '../src/sim.js';
import { G, dateText } from '../src/state.js';

const timer = globalThis.setTimeout;
try {
  globalThis.setTimeout = () => { throw Error('World I/O yielded through a throttled timer'); };
  await ioYield();
} finally { globalThis.setTimeout = timer; }
const encoder = new TextEncoder();
async function* pieces(text, size) {
  const data = encoder.encode(text);
  for (let i = 0; i < data.length; i += size) yield data.subarray(i, i + size);
}
const sample = JSON.parse('{"__proto__":{"own":true},"한글":["꽃😀",2.01e-7,{},[],null,"\\\\","\\uABCD",true,-2.9e22],"note":"a\\n\\"b"}');
for (const n of [1, 7, 127, 255, 4096]) {
  const x = { ...sample, padding: '가'.repeat(n), stream: [7e-125, -1e100, 0, 1.234] };
  assert.deepEqual(await readWorldJSON(pieces(JSON.stringify(x), n)), x);
}
for (const bad of ['["끝나지 않은 문자열', '{"a":1,}', '[1,]', '[01]', '[-0.e3]', '{"a" true}', '{"a":{]', '{}{}', 'true false', '', '[1,2', '[undefined]']) {
  await assert.rejects(readWorldJSON(pieces(bad, 2)), SyntaxError);
}
const abort = new AbortController(); abort.abort();
await assert.rejects(readWorldJSON(pieces('{}', 1), { signal: abort.signal }), { name: 'AbortError' });
await assert.rejects(writeWorldJSON({}, () => {}, { signal: abort.signal }), { name: 'AbortError' });
const boom = new Error('disk write failed');
await assert.rejects(writeWorldJSON({}, () => { throw boom; }), boom);

newWorld('world-file');
for (let i = 0; i < 100; i++) step();
let S = G.S;
S.llm = { sagas: { 1: '# 꽃, "달"과 바다\\섬' } };
const savedRng = G.rng.s, snapshot = JSON.stringify(S);
const writes = [];
await writeWorldJSON(S, bytes => writes.push(Buffer.from(bytes)));
assert.equal(Buffer.concat(writes).toString(), snapshot);
const restored = await readWorldJSON(writes);
assert.deepEqual(restored, JSON.parse(snapshot));
await checkWorldAsync(restored);
const hist = await prepareChronIndex(restored);
assert.deepEqual(hist.idx, G.idx);
assert.deepEqual(hist.kids, G.kids);
loadWorld(restored, hist);
assert.equal(G.rng.s, savedRng);
assert.deepEqual(G.S.llm, S.llm);
console.log('WORLD_FILE_PASS');

const file = process.argv[2];
if (file) {
  const start = performance.now(), from = createHash('sha256'), to = createHash('sha256');
  async function* read() {
    for await (const buf of createReadStream(file, { highWaterMark: 256 * 1024 })) { from.update(buf); yield buf; }
  }
  const readback = await readWorldJSON(read());
  console.log('LARGE_READ_PASS', statSync(file).size, dateText(readback), 'chron', readback.chron.length, 'sagas', readback.sagas?.length, Math.round(performance.now() - start), 'ms');
  await writeWorldJSON(readback, buf => { to.update(buf); });
  assert.equal(to.digest('hex'), from.digest('hex'), 'streaming export differs from the original file');
  console.log('LARGE_ROUNDTRIP_SHA256_PASS');
  await checkWorldAsync(readback);
  const index = await prepareChronIndex(readback);
  console.log('LARGE_INDEX_PASS', 'edits', readback.edits.length);
  const planet = await prepareSavedPlanet(readback);
  console.log('LARGE_TERRAIN_PASS');
  loadWorld(readback, index, planet);
  assert.equal(G.S, readback);
  console.log('LARGE_LOAD_PASS', dateText(G.S), Math.round(performance.now() - start), 'ms total');
}
