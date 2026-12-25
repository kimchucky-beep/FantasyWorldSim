// Storage transport: keep one ordinary JSON file without one world-sized JS string.
// Timer callbacks can be throttled to one per minute in a background Chrome
// tab. Yield to the event loop without chaining zero-delay timers.
export function ioYield() {
  if (typeof MessageChannel !== 'function') return new Promise(resolve => setTimeout(resolve, 0));
  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => { port1.close(); port2.close(); resolve(); };
    port2.postMessage(0);
  });
}
const noop = () => {};
const stop = signal => signal?.throwIfAborted();

function* fields(value, depth = 0) {
  if (depth === 2 || !value || typeof value !== 'object' || typeof value.toJSON === 'function') {
    yield JSON.stringify(value); return;
  }
  if (Array.isArray(value)) {
    yield '[';
    for (let i = 0; i < value.length; i++) {
      if (i) yield ',';
      if (depth === 1) yield JSON.stringify(value[i]) ?? 'null';
      else yield* fields(value[i], depth + 1);
    }
    yield ']'; return;
  }
  yield '{';
  let first = true;
  for (const key of Object.keys(value)) {
    const item = value[key];
    if (item === undefined || typeof item === 'function' || typeof item === 'symbol') continue;
    if (!first) yield ',';
    first = false;
    yield JSON.stringify(key); yield ':';
    if (depth === 1) yield JSON.stringify(item);
    else yield* fields(item, depth + 1);
  }
  yield '}';
}

export async function writeWorldJSON(world, write, { signal, progress = noop } = {}) {
  const enc = new TextEncoder();
  const pieces = []; let pending = 0, bytes = 0, n = 0, slice = performance.now();
  async function flush() {
    if (!pending) return;
    const chunk = enc.encode(pieces.join(''));
    pieces.length = 0; pending = 0;
    await write(chunk);
    bytes += chunk.byteLength;
  }
  for (const piece of fields(world)) {
    pieces.push(piece); pending += piece.length;
    if (pending >= 256 * 1024) await flush();
    if (++n % 256 === 0 && performance.now() - slice >= 12) {
      stop(signal); progress(bytes); await ioYield(); slice = performance.now();
    }
  }
  stop(signal); await flush(); stop(signal); progress(bytes); return bytes;
}

// RegExp only lexes tokens. The stack below checks JSON grammar and assembles values
// across chunks. Do not terminate a number or escaped string at a read boundary.
const TOKEN = /[\t\r\n ]+|[{}\[\],:]|"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;
const WS = /^[\t\r\n ]*$/;
const invalid = () => new SyntaxError('JSON 파일이 손상되었거나 끝까지 저장되지 않았습니다.');
const MAX_TOKEN = 16 * 1024 * 1024;

export async function readWorldJSON(chunks, { signal, progress = noop } = {}) {
  // One regex per concurrent reader.
  const re = new RegExp(TOKEN);
  const dec = new TextDecoder('utf-8', { fatal: true });
  const root = { state: 'root' }, stack = [root];
  let tail = '', bytes = 0, slice = performance.now();

  function put(frame, value) {
    if (frame.state === 'root') { frame.value = value; frame.state = 'done'; }
    else if (frame.state === 'object-value') {
      // Match JSON.parse's own-property semantics for __proto__.
      if (frame.key === '__proto__') Object.defineProperty(frame.value, frame.key, { value, writable: true, configurable: true, enumerable: true });
      else frame.value[frame.key] = value;
      frame.key = null; frame.state = 'object-end';
    } else { frame.value.push(value); frame.state = 'array-end'; }
  }

  async function consume(data, final = false) {
    const text = tail + data; let i = 0, n = 0;
    const safeEnd = final ? text.length : Math.max(0, text.length - 128);
    while (i < safeEnd) {
      re.lastIndex = i; const token = re.exec(text);
      // Retain the whole boundary token, including a possible number exponent.
      if (!token || (!final && re.lastIndex > safeEnd)) break;
      if (++n % 4096 === 0 && performance.now() - slice >= 12) {
        stop(signal); await ioYield(); slice = performance.now();
      }
      const c = text.charCodeAt(i); i = re.lastIndex;
      if (c <= 32) continue;
      const f = stack.at(-1), s = f.state;
      if (c === 34 && (s === 'first-key' || s === 'key')) { f.key = JSON.parse(token[0]); f.state = 'colon'; }
      else if (c === 125 && (s === 'first-key' || s === 'object-end') || c === 93 && (s === 'first-item' || s === 'array-end')) stack.pop();
      else if (c === 58 && s === 'colon') f.state = 'object-value';
      else if (c === 44 && s === 'object-end') f.state = 'key';
      else if (c === 44 && s === 'array-end') f.state = 'item';
      else if ((s === 'root' || s === 'object-value' || s === 'first-item' || s === 'item') && c !== 44 && c !== 58 && c !== 93 && c !== 125) {
        if (c === 123 || c === 91) {
          const value = c === 123 ? {} : [];
          put(f, value); stack.push({ state: c === 123 ? 'first-key' : 'first-item', value });
        } else put(f, JSON.parse(token[0]));
      } else throw invalid();
    }
    tail = text.slice(i);
    // World files have no such enormous single text fields. Bound memory even on broken input.
    if (tail.length > MAX_TOKEN || (final && (!WS.test(tail) || stack.length !== 1 || root.state !== 'done'))) throw invalid();
  }

  for await (const chunk of chunks) {
    stop(signal); await consume(dec.decode(chunk, { stream: true })); bytes += chunk.byteLength;
    if (performance.now() - slice >= 12) { progress(bytes); await ioYield(); slice = performance.now(); }
  }
  stop(signal); await consume(dec.decode(), true); stop(signal); progress(bytes); return root.value;
}

// fetch 응답의 몸을 조각조각 읽는다 (몸 자체를 for await로 돌지 못하는 브라우저도 있다)
export async function* bodyChunks(body) {
  const reader = body.getReader();
  try { for (;;) { const { done, value } = await reader.read(); if (done) return; yield value; } }
  finally { reader.cancel().catch(() => {}); }
}

export async function* sliceFile(file) {
  const size = 256 * 1024;
  for (let offset = 0; offset < file.size; offset += size) {
    yield new Uint8Array(await file.slice(offset, offset + size).arrayBuffer());
  }
}
