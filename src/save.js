// Browser saves and portable world files.
import { G } from './state.js';
import { readWorldJSON, sliceFile, writeWorldJSON } from './worldFileJSON.js';

const DB = 'newworld', STORE = 'worlds';
function open(signal) {
  return new Promise((res, rej) => {
    if (signal?.aborted) { rej(signal.reason); return; }
    const r = indexedDB.open(DB, 1);
    let abandoned = false;
    const abort = () => { abandoned = true; rej(signal.reason); };
    signal?.addEventListener('abort', abort, { once: true });
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onblocked = () => { abandoned = true; signal?.removeEventListener('abort', abort); rej(Error('다른 판월드 탭이 저장소 연결을 막고 있습니다.')); };
    r.onsuccess = () => { signal?.removeEventListener('abort', abort); if (abandoned) r.result.close(); else res(r.result); };
    r.onerror = () => { signal?.removeEventListener('abort', abort); rej(r.error); };
  });
}
function transact(db, mode, run, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return; }
    const tx = db.transaction(STORE, mode);
    let result, cause, timeout;
    const cleanup = () => { clearTimeout(timeout); signal?.removeEventListener('abort', abort); };
    function fail(error) {
      cause = error;
      try { tx.abort(); } catch {}
      cleanup();
      reject(error);
    }
    const abort = () => fail(signal.reason);
    signal?.addEventListener('abort', abort, { once: true });
    if (mode === 'readonly' && signal) timeout = setTimeout(() => fail(
      Error('브라우저 저장소가 60초 동안 응답하지 않았습니다. 시작 화면의 파일 가져오기를 사용해 주세요.')), 60000);
    tx.oncomplete = () => { cleanup(); resolve(result?.result); };
    tx.onabort = () => { cleanup(); reject(cause || tx.error || Error('저장소 작업이 중단되었습니다.')); };
    try { result = run(tx.objectStore(STORE)); }
    catch (e) { fail(e); }
  });
}
const FILE_FORMAT = 'world-chunks-1', BATCH = 24;
const manifestKey = slot => [slot, 'current'];
const chunkKey = (slot, gen, i) => [slot, gen, i];
const range = (slot, gen, from = 0, to = Number.MAX_SAFE_INTEGER) =>
  IDBKeyRange.bound(chunkKey(slot, gen, from), chunkKey(slot, gen, to));

export async function saveWorld(slot = 'auto', S = captureWorld(), options = {}) {
  const db = await open(), gen = Date.now() + '-' + Math.random();
  let count = 0, batch = [];
  async function flush() {
    if (!batch.length) return;
    await transact(db, 'readwrite', store => {
      for (const chunk of batch) store.put(chunk, chunkKey(slot, gen, count++));
    });
    batch = [];
  }
  try {
    const bytes = await writeWorldJSON({ ...S, savedAt: Date.now() }, async chunk => {
      batch.push(chunk);
      if (batch.length >= BATCH) await flush();
    }, options);
    await flush();
    options.signal?.throwIfAborted();
    options.finishing?.();
    // Only expose a fully written generation. The previous one remains
    // readable if this write fails, and for a concurrent reader.
    await transact(db, 'readwrite', store => {
      // Separate the pointer from the old monolithic save: do not read that
      // giant legacy string just to decide how to publish the new checkpoint.
      const get = store.get(manifestKey(slot));
      get.onsuccess = () => {
        const old = get.result;
        if (old?.previous) store.delete(range(slot, old.previous));
        store.put({ format: FILE_FORMAT, gen, count, bytes, seed: S.seed, year: S.year, mortalStart: S.mortalStart, previous: old?.gen ?? null }, manifestKey(slot));
      };
    });
    return bytes;
  } catch (e) {
    try { await transact(db, 'readwrite', store => store.delete(range(slot, gen))); } catch {}
    throw e;
  } finally { db.close(); }
}

async function readSlot(slot, op) {
  const db = await open();
  try { return await transact(db, 'readonly', store => store[op](slot)); }
  finally { db.close(); }
}
export async function slotInfo(slot = 'auto') {
  return await readSlot(manifestKey(slot), 'get') ?? (await readSlot(slot, 'count') ? {} : null);
}

async function* textChunks(text) {
  const enc = new TextEncoder();
  for (let i = 0; i < text.length;) {
    let j = Math.min(text.length, i + 256 * 1024);
    const c = text.charCodeAt(j - 1);
    if (j < text.length && c >= 0xd800 && c <= 0xdbff) j++;
    yield enc.encode(text.slice(i, j));
    i = j;
  }
}
export async function loadSlot(slot = 'auto', options = {}) {
  const { signal } = options;
  const db = await open(signal);
  try {
    const value = await transact(db, 'readonly', store => store.get(manifestKey(slot)), signal) ??
      await transact(db, 'readonly', store => store.get(slot), signal);
    if (!value) return null;
    if (typeof value === 'string') return await readWorldJSON(textChunks(value), options);
    if (value.format !== FILE_FORMAT) throw Error('알 수 없는 브라우저 저장 형식입니다.');
    options.total?.(value.bytes);
    async function* storedChunks() {
      for (let i = 0; i < value.count; i += BATCH) {
        options.signal?.throwIfAborted();
        const end = Math.min(value.count, i + BATCH);
        const found = await transact(db, 'readonly', store => store.getAll(range(slot, value.gen, i, end - 1)), signal);
        if (found.length !== end - i) throw Error('저장한 세계의 일부를 읽지 못했습니다.');
        yield* found;
      }
    }
    return await readWorldJSON(storedChunks(), options);
  } finally { db.close(); }
}
export function captureWorld() {
  const S = G.S, llm = S.llm;
  // The caller holds simulation time still. The independent storyteller can
  // finish a request meanwhile, so keep its existing text maps as of now.
  return { ...S, rngState: G.rng.s,
    ...(llm && { llm: { ...llm, ...(llm.sagas && { sagas: { ...llm.sagas } }), ...(llm.notes && { notes: { ...llm.notes } }), ...(llm.desc && { desc: { ...llm.desc } }) } }) };
}
const suggestName = S => 'newworld-' + String(S.seed).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_') + '-' + S.year + '.json';
export async function exportFile(S, options = {}) {
  const name = suggestName(S);
  // Write directly to the chosen file when available; no whole-file buffer.
  if (typeof window.showSaveFilePicker === 'function') {
    let handle;
    try {
      handle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: '판월드 JSON', accept: { 'application/json': ['.json'] } }] });
    } catch (e) {
      // Embedded or insecure browser contexts may expose but forbid a picker.
      if (e.name !== 'SecurityError') throw e;
    }
    if (handle) {
      options.signal?.throwIfAborted();
      const out = await handle.createWritable();
      try {
        const bytes = await writeWorldJSON(S, chunk => out.write(chunk), options);
        options.finishing?.(); await out.close(); return { bytes, downloaded: false };
      } catch (e) {
        try { await out.abort(); } catch {}
        throw e;
      }
    }
  }
  const chunks = [];
  // Keep immutable Blob parts, not a second in-memory array of byte buffers.
  const bytes = await writeWorldJSON(S, chunk => { chunks.push(new Blob([chunk])); }, options);
  options.finishing?.();
  const url = URL.createObjectURL(new Blob(chunks, { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { bytes, downloaded: true };
}

export function pickImportFile() {
  return new Promise(resolve => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.oncancel = () => resolve(null);
    i.onchange = () => resolve(i.files[0] || null);
    i.click();
  });
}
export const importFile = (file, options) => readWorldJSON(sliceFile(file), options);
