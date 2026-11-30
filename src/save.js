// 저장: IndexedDB (세계 하나가 수 MB까지 커질 수 있다)
import { G } from './state.js';
import { ensureEmblems } from './emblem.js';

const DB = 'newworld', STORE = 'worlds';
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
export async function saveWorld(slot = 'auto') {
  ensureEmblems();
  const S = G.S; S.rngState = G.rng.s; S.savedAt = Date.now();
  const db = await open();
  const json = JSON.stringify(S);
  await new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(json, slot); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  db.close();
  return json.length;
}
export async function loadSlot(slot = 'auto') {
  const db = await open();
  const json = await new Promise((res, rej) => { const tx = db.transaction(STORE, 'readonly'); const g = tx.objectStore(STORE).get(slot); g.onsuccess = () => res(g.result); g.onerror = () => rej(g.error); });
  db.close();
  return json ? JSON.parse(json) : null;
}
export function exportFile() {
  ensureEmblems();
  const S = G.S; S.rngState = G.rng.s;
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `newworld-${S.seed}-${S.year}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function importFile() {
  return new Promise((res) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => { const f = i.files[0]; if (!f) return res(null); try { res(JSON.parse(await f.text())); } catch { res(undefined); } }; // null: 고르지 않음, undefined: 읽지 못함
    i.click();
  });
}
