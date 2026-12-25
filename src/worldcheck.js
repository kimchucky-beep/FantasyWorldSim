// 바깥에서 들어온 세계(파일 가져오기·이어서 보기·AI가 움직인 세계)를 열기 전에 살핀다.
// ① 모양: 버전·씨앗, 그리고 빈 세계(freshState)에 있는 칸들이 같은 종류(배열·객체·수·글)인지 본다.
// ② 글: 이 게임이 만드는 이름·기록에는 < > " ' ` 가 나오지 않는다. 화면은 이름을 HTML로 그리는 곳이 많으므로,
//    이 글자들은 모양이 비슷한 다른 글자로 바꿔 둔다(이름에 숨긴 스크립트가 실행되지 않게).
//    씨앗(S.seed)은 바꾸면 불러올 때 다른 땅이 빚어지므로 그대로 두고, 화면에는 언제나 글자로만(textContent) 보여 준다.
//    이야기꾼의 글(S.llm)은 화면에서 언제나 이스케이프해 그리므로 건드리지 않는다.
import { freshState, VERSION } from './state.js';
import { ioYield } from './worldFileJSON.js';

const SWAP = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': 'ˋ' };
const BAD = /[<>"'`]/, BAD_ALL = /[<>"'`]/g;
const kind = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
// 반드시 배열이어야 하고, 안의 것은 모두 객체여야 하는 칸
const CORE = ['species', 'imms', 'nations', 'towns', 'heroes', 'chron'];

function* inspectWorld(S) {
  if (kind(S) !== 'object') throw Error('세계 파일이 아닙니다.');
  if (S.v !== VERSION) throw Error('예전 버전에서 만든 세계라 열 수 없습니다.');
  if (typeof S.seed !== 'string' && typeof S.seed !== 'number') throw Error('세계의 씨앗(seed)이 올바르지 않습니다.');
  const tpl = freshState(S.seed);
  for (const [k, v] of Object.entries(tpl)) {
    if (!(k in S)) { if (CORE.includes(k)) throw Error(`세계 파일에 ${k}이(가) 없습니다.`); continue; }
    const want = kind(v), got = kind(S[k]);
    // 빈 세계에서 null인 칸(하늘·창조주 등)은 객체·수·글이 들어오고, 수 칸은 수만 받는다
    if (want === 'null' ? got === 'array' || got === 'function' : want !== got) throw Error(`세계 파일의 ${k} 형식이 올바르지 않습니다.`);
  }
  for (const k of CORE) for (const item of S[k]) {
    if (kind(item) !== 'object') throw Error(`세계 파일의 ${k} 안에 올바르지 않은 항목이 있습니다.`);
    yield;
  }
  if (!Number.isFinite(S.year) || (S.month != null && !Number.isFinite(S.month))) throw Error('세계의 해(year)가 올바르지 않습니다.');
  // One iterator per level: a million records do not build a million-entry stack.
  function* keys(o) {
    if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) yield i; }
    else yield* Object.keys(o);
  }
  const stack = [{ o: S, keys: keys(S) }];
  while (stack.length) {
    const f = stack.at(-1), next = f.keys.next();
    if (next.done) { stack.pop(); continue; }
    const k = next.value, o = f.o;
    if (o === S && (k === 'llm' || k === 'seed')) continue;
    if (typeof k === 'string' && BAD.test(k)) throw Error('세계 파일에 올바르지 않은 이름표가 있습니다.');
    const v = o[k];
    if (typeof v === 'string') { if (BAD.test(v)) o[k] = v.replace(BAD_ALL, c => SWAP[c]); }
    else if (v && typeof v === 'object') stack.push({ o: v, keys: keys(v) });
    yield;
  }
}

export function checkWorld(S) {
  for (const _ of inspectWorld(S)) {}
  return S;
}

export async function checkWorldAsync(S, signal) {
  let n = 0, at = performance.now();
  for (const _ of inspectWorld(S)) {
    if (++n % 4096 === 0 && performance.now() - at >= 12) {
      signal?.throwIfAborted(); await ioYield(); at = performance.now();
    }
  }
  signal?.throwIfAborted();
  return S;
}
