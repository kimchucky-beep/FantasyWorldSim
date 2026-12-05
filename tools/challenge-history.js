import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = pathToFileURL(resolve(process.argv[2] || '.') + '/');
const { G } = await import(new URL('src/state.js', root));
const { newWorld, step, loadWorld } = await import(new URL('src/sim.js', root));
const { sagaHTML } = await import(new URL('src/sagas.js', root));
const years = Number(process.argv[3] || 1000);
newWorld('test');
while (G.S.era !== 'mortal') step();
for (let i = 0; i < years * 12; i++) {
  step();
  if (process.argv.includes('--read') && i % 60 === 0) sagaHTML(G.S.sagas || []);
  if (process.argv.includes('--resume') && G.S.challengeStarts?.count) {
    G.S.rngState = G.rng.s;
    loadWorld(JSON.parse(JSON.stringify(G.S)));
    process.argv.splice(process.argv.indexOf('--resume'), 1);
  }
}
G.S.rngState = G.rng.s;
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
console.log(JSON.stringify({entries:G.S.chron.length,bytes:Buffer.byteLength(JSON.stringify(G.S)),history:digest(G.S.chron),rng:G.rng.s,starts:G.S.chron.filter(e=>e.challenge==='decision').length}));
