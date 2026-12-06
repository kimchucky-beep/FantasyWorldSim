import assert from 'node:assert/strict';
import { G } from '../src/state.js';

const el = {};
globalThis.document = { addEventListener() {}, getElementById: () => el };
const timer = globalThis.setInterval;
globalThis.setInterval = (...args) => timer(...args).unref();
const { renderCodex, ui } = await import('../src/ui.js');
globalThis.setInterval = timer;

G.S = { nations: [], faiths: [], species: [], heroes: [], creator: { name: '창조주' }, imms: [
  { id: 0, name: '에리스', domain: 'death', state: 'withdrawn', tier: 0 },
  { id: 1, name: '사에마에신', domain: 'death', state: 'withdrawn', tier: 1, lord: 0 },
  { id: 2, name: '봉인된 자', domain: 'war', state: 'sealed', tier: 0 },
  { id: 3, name: '지워진 자', domain: 'sky', state: 'slain', tier: 0 },
] };
ui.codexTab = 'imms';
const before = JSON.stringify(G.S);
renderCodex();
const html = el.innerHTML;
assert.equal((html.match(/영역: 죽음 · 상태: 은거/g) || []).length, 2);
assert.match(html, /영역: 전쟁 · 상태: 봉인됨/);
assert.match(html, /영역: 하늘 · 상태: 창조주의 손에 지워짐/);
assert.doesNotMatch(html, /class="row-item dead" data-ref="i:[01]"/);
assert.equal(JSON.stringify(G.S), before);
console.log('immortal codex: domain and state labeled separately; no simulation state changes');
