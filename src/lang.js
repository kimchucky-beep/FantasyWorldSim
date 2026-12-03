// 언어: 각 언어는 라틴 문자로 된 소리를 갖고, 창조주에게는 외래어처럼 한글로 들린다. 뜻은 한국어로 풀어 준다.

export const ADJS = ['붉은', '푸른', '흰', '검은', '금빛', '은빛', '잿빛', '초록', '큰', '작은', '높은', '깊은', '오래된', '새로운', '첫', '마지막', '영원한', '고요한', '성난', '슬픈', '따뜻한', '차가운', '어두운', '밝은', '먼', '거룩한', '잊힌', '부서진', '숨은', '자유로운', '늙은', '젊은', '빠른', '강한', '현명한', '굳센', '외로운', '흐르는', '타오르는', '잠든', '노래하는', '떠도는', '빛나는', '거친', '부드러운', '쌍둥이', '두 번째', '맑은', '마른', '젖은'];
export const NOUNS = ['빛', '어둠', '물', '불', '땅', '하늘', '산', '강', '바다', '숲', '돌', '바람', '별', '달', '해', '피', '뼈', '왕', '사람', '신', '늑대', '용', '새', '물고기', '꽃', '나무', '성', '문', '길', '집', '어머니', '아버지', '아이', '죽음', '생명', '꿈', '노래', '칼', '방패', '눈', '손', '심장', '뿔', '날개', '비늘', '이빨', '얼음', '모래', '안개', '천둥', '재', '소금', '금', '은', '쇠', '곰', '사슴', '뱀', '호수', '샘', '언덕', '골짜기', '섬', '들판', '여름', '겨울', '봄', '가을', '새벽', '황혼', '밤', '영혼', '기억', '약속', '자유', '지혜', '힘', '전쟁', '평화', '뿌리', '씨앗', '파도', '구름', '비', '고향', '형제', '여왕', '사냥꾼', '길손', '장인', '현자', '거인', '그림자', '거울', '종', '열쇠', '탑', '다리', '항구', '등불', '화살', '창'];
const ADJ_SET = new Set(ADJS);

export const SUFFIX = { continent: '대륙', island: '섬', ocean: '대양', sea: '바다', mountains: '산맥', river: '강', lake: '호수', desert: '사막', jungle: '밀림', forest: '숲' };

export function hasFinal(word) {
  if (!word) return false;
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xAC00 || c > 0xD7A3) return /[0-9]$/.test(word) ? '013678'.includes(word[word.length - 1]) : false;
  return (c - 0xAC00) % 28 !== 0;
}
function finalIsRieul(word) {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 === 8;
}
// 조사: '이','을','은','과','로','이라','아','이다','에게'
export function josa(word, t) {
  const f = hasFinal(word);
  switch (t) {
    case '이': return f ? '이' : '가';
    case '을': return f ? '을' : '를';
    case '은': return f ? '은' : '는';
    case '과': return f ? '과' : '와';
    case '로': return f && !finalIsRieul(word) ? '으로' : '로';
    case '이라': return f ? '이라' : '라';
    case '아': return f ? '아' : '야';
    case '이다': return f ? '이다' : '다';
    case '이었': return f ? '이었' : '였';
    default: return t;
  }
}

// ── 소리: 각 언어는 라틴 문자로 된 소리를 갖고, 창조주에게는 외래어처럼 한글로 들린다 ──
export const STYLES = {
  fair:  { name: '요정풍', on: ['l', 'r', 'n', 'm', 's', 'th', 'v', 'd', 'f', 'g', 'c', 'h'], cl: ['gl', 'dr'], vow: ['a', 'e', 'i', 'o', 'a', 'e', 'i', 'ae', 'ia'], fin: ['l', 'n', 'r', 's', 'th', 'nd', 'l', 'n'], fp: 0.42, open: 0.3 },
  stone: { name: '돌의 말', on: ['d', 'g', 'b', 'k', 't', 'r', 'th', 'm', 'n', 'z', 'h', 'b'], cl: ['dr', 'gr', 'br', 'thr'], vow: ['a', 'o', 'u', 'i', 'a', 'o', 'e'], fin: ['r', 'n', 'm', 'k', 'd', 'th', 'rn', 'rk', 'l', 'n'], fp: 0.6, open: 0.12 },
  harsh: { name: '거친 말', on: ['g', 'k', 'z', 'r', 'sh', 'b', 'd', 'm', 'n', 't', 'g', 'k'], cl: ['gr', 'kr'], vow: ['a', 'u', 'o', 'a', 'u', 'i'], fin: ['k', 'g', 'z', 'sh', 'r', 'm', 'th', 'sk', 'n'], fp: 0.62, open: 0.18 },
  plain: { name: '들의 말', on: ['b', 'c', 'd', 'g', 'h', 'l', 'm', 'n', 'r', 's', 't', 'v', 'w', 'f', 'j'], cl: ['br', 'tr', 'st'], vow: ['a', 'e', 'i', 'o', 'u', 'a', 'e'], fin: ['n', 'r', 's', 'l', 'm', 'd', 'th', 'c', 'rd', 'ld', 'n'], fp: 0.45, open: 0.15 },
  tide:  { name: '물결의 말', on: ['l', 'm', 'n', 's', 'h', 'v', 'w', 'r', 'sh', 'l', 'n', 'th'], cl: [], vow: ['a', 'e', 'i', 'o', 'u', 'ai', 'a', 'e'], fin: ['l', 'n', 's', 'r', 'n'], fp: 0.3, open: 0.3 },
  divine: { name: '신성어', on: ['l', 'r', 'n', 'm', 's', 'th', 'v', 'd', 'h', 'z'], cl: [], vow: ['a', 'e', 'i', 'o', 'a', 'e', 'ae', 'u'], fin: ['l', 'n', 'r', 's', 'th', 'n', 'l'], fp: 0.4, open: 0.35 },
};
const DOMAIN_STYLE = { wild: 'fair', light: 'fair', star: 'fair', song: 'fair', sky: 'fair', dream: 'tide', sea: 'tide', life: 'plain', wisdom: 'plain', fate: 'plain', time: 'stone', earth: 'stone', frost: 'stone', fire: 'harsh', war: 'harsh', dark: 'harsh', death: 'harsh', beast: 'harsh' };
export function styleForDomain(d, rng) { return DOMAIN_STYLE[d] || rng.pick(['plain', 'harsh', 'stone', 'fair']); }

function subset(rng, arr, min) {
  const u = [...new Set(arr)]; rng.shuffle(u);
  return u.slice(0, Math.max(min, Math.round(u.length * rng.range(0.55, 0.85))));
}
export function makeLanguage(rng, opts = {}) {
  const style = opts.style || rng.pick(['plain', 'harsh', 'stone', 'fair', 'tide']);
  const st = STYLES[style];
  return {
    style, on: subset(rng, st.on, 6), cl: subset(rng, st.cl, 0), vow: subset(rng, st.vow, 3), fin: subset(rng, st.fin, 3),
    fp: Math.max(0.1, Math.min(0.75, st.fp + rng.range(-0.1, 0.1))), open: st.open,
    syl: [rng.range(0.2, 0.8), rng.range(0.8, 1.4), rng.range(0.05, 0.35)],
    lex: {}, lexL: {}, used: {}, parent: null,
  };
}

// 사투리: 소리 몇 개가 바뀌고, 부모 말의 낱말은 그 바뀐 소리로 물려받는다
const SHIFT = { k: ['g', 'c', 'kh'], g: ['k', 'gh'], d: ['t', 'th'], t: ['d', 'th'], b: ['v', 'p'], v: ['b', 'f'], s: ['z', 'sh'], z: ['s'], th: ['d', 's'], l: ['r'], r: ['l'], m: ['n'], n: ['m'], f: ['v', 'p'], a: ['e', 'o'], e: ['a', 'i'], i: ['e'], o: ['u', 'a'], u: ['o'] };
export function deriveLanguage(par, rng) {
  const L = { style: par.style, on: par.on.slice(), cl: par.cl.slice(), vow: par.vow.slice(), fin: par.fin.slice(), fp: Math.max(0.1, Math.min(0.75, par.fp + rng.range(-0.08, 0.08))), open: par.open, syl: par.syl.slice(), lex: {}, lexL: {}, used: {}, parent: par.id ?? null };
  const map = {};
  const keys = Object.keys(SHIFT); const n = rng.int(1, 2);
  for (let k = 0; k < n; k++) { const a = rng.pick(keys); map[a] = rng.pick(SHIFT[a]); }
  const shift = w => tokens(w).map(t => map[t] ?? t).join('');
  L.on = L.on.map(x => map[x] ?? x); L.vow = L.vow.map(x => map[x] ?? x);
  for (const [k, w] of Object.entries(par.lexL || {})) {
    if (!rng.chance(0.75)) continue;
    const nw = shift(w), h = translit(nw);
    if (!L.used[h]) { L.lexL[k] = nw; L.lex[k] = h; L.used[h] = 1; }
  }
  return L;
}

function sylLatin(L, rng, first, last) {
  let s = '';
  if (!(first && rng.chance(L.open))) s += (L.cl.length && rng.chance(0.12)) ? rng.pick(L.cl) : rng.pick(L.on);
  s += rng.pick(L.vow);
  if (rng.chance(last ? L.fp : L.fp * 0.45)) s += rng.pick(L.fin);
  return s;
}
export function makeLatin(L, rng, n) {
  if (!n) { const w = L.syl; const r = rng.next() * (w[0] + w[1] + w[2]); n = r < w[0] ? 1 : r < w[0] + w[1] ? 2 : 3; }
  let s = '';
  for (let i = 0; i < n; i++) s += sylLatin(L, rng, i === 0, i === n - 1);
  return s.replace(/(.)\1\1/g, '$1$1');
}
export function makeWord(L, rng, n) {
  let h, w, t = 0;
  do { w = makeLatin(L, rng, n); h = translit(w); t++; } while ((L.used[h] || h.length > 5) && t < 30);
  L.used[h] = 1;
  return h;
}
export function lex(L, concept, rng) {
  if (!L.lexL) L.lexL = {};
  if (L.lexL[concept]) return L.lex[concept];
  let w, h, t = 0;
  do { w = makeLatin(L, rng, rng.chance(0.65) ? 1 : 2); h = translit(w); t++; } while ((L.used[h] || h.length > 4) && t < 30);
  L.lexL[concept] = w; L.lex[concept] = h; L.used[h] = 1;
  return h;
}

export function meaningOf(cs) {
  if (cs.length === 1) return cs[0];
  if (cs.length === 2) return ADJ_SET.has(cs[0]) ? `${cs[0]} ${cs[1]}` : `${cs[0]}의 ${cs[1]}`;
  if (ADJ_SET.has(cs[0])) return `${cs[0]} ${cs[1]}의 ${cs[2]}`;
  return `${cs[0]}의 ${cs[1]} ${cs[2]}`;
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function firstSyl(w) { const m = w.match(/^[^aeiouy]*[aeiouy]+[^aeiouy]?/); return m ? m[0] : w; }
// 언어마다 즐겨 쓰는 끝소리 (나라·땅 이름에 붙는다)
const ENDS = { fair: ['ia', 'end', 'ion', 'ael', 'or', 'iel'], stone: ['dun', 'ar', 'grim', 'ok', 'heim', 'dor'], harsh: ['uk', 'gar', 'ash', 'oth', 'ak'], plain: ['ton', 'ia', 'an', 'ford', 'el', 'ar'], tide: ['ai', 'ea', 'is', 'ana', 'el'], divine: ['iel', 'ar', 'ion', 'ael', 'eth'] };
export function nameFrom(L, rng, cs, kind) {
  for (const c of cs) lex(L, c, rng);
  const parts = cs.map(c => L.lexL[c]);
  if (!L.ends) L.ends = (ENDS[L.style] || ENDS.plain).filter(() => rng.chance(0.6)).concat([rng.pick(ENDS[L.style] || ENDS.plain)]);
  if (kind === 'nation') {
    const root = parts[parts.length > 1 && rng.chance(0.5) ? 1 : 0];
    for (let t = 0; t < 6; t++) {
      const latin = firstSyl(root) + rng.pick(L.ends), name = translit(latin);
      if (name.length >= 2 && name.length <= 4 || t === 5) return { name, meaning: meaningOf(cs), latin: cap(latin) };
    }
  }
  const suf = translit(parts.join('')).length < 2 ? rng.pick(L.ends) : '';
  let latin = parts.join('') + suf;
  let name = translit(latin);
  // 너무 길면 앞 낱말을 줄인다
  if (name.length > 4 && parts.length > 1) { latin = firstSyl(parts[0]) + parts.slice(1).join('') + suf; name = translit(latin); }
  if (name.length > 5) { latin = firstSyl(parts[0]) + firstSyl(parts[parts.length - 1]) + suf; name = translit(latin); }
  if (name.length > 5) { latin = firstSyl(parts[parts.length - 1]) + suf; name = translit(latin); }
  return { name, meaning: meaningOf(cs), latin: cap(latin) };
}

export function personName(L, rng) {
  if (rng.chance(0.25)) {
    const cs = rng.chance(0.5) ? [rng.pick(NOUNS)] : [rng.pick(ADJS), rng.pick(NOUNS)];
    return nameFrom(L, rng, cs);
  }
  let w, h, t = 0;
  do { w = makeLatin(L, rng, rng.chance(0.65) ? 2 : 3); h = translit(w); t++; } while ((h.length > 4 || h.length < 2) && t < 20);
  return { name: h, meaning: null, latin: cap(w) };
}

// ── 라틴 소리 → 한글 (외래어 표기처럼: Ardel → 아르델, Galadriel → 갈라드리엘) ──
const DIG = ['th', 'sh', 'ch', 'kh', 'gh', 'ng'];
function tokens(w) {
  w = w.toLowerCase().replace(/x/g, 'ks').replace(/q/g, 'k').replace(/ph/g, 'f').replace(/c(?=[ei])/g, 's').replace(/c(?!h)/g, 'k');
  const out = [];
  for (let i = 0; i < w.length;) {
    const two = w.slice(i, i + 2);
    if (DIG.includes(two)) { out.push(two); i += 2; } else { out.push(w[i]); i++; }
  }
  return out;
}
const VOW = new Set(['a', 'e', 'i', 'o', 'u']);
const ON = { b: 7, d: 3, f: 17, g: 0, gh: 0, h: 18, j: 12, k: 15, kh: 15, l: 5, m: 6, n: 2, p: 17, r: 5, s: 9, sh: 9, ch: 14, t: 16, th: 9, v: 7, z: 12, ng: 2 };
const JU = { a: 0, e: 5, i: 20, o: 8, u: 13 };
const JU_Y = { a: 2, e: 7, i: 20, o: 12, u: 17 };
const JU_W = { a: 9, e: 15, i: 16, o: 14, u: 13 };
const CODA = { l: 8, n: 4, m: 16, ng: 21, k: 1, p: 17 };
const comp = (a, b, c) => String.fromCharCode(0xAC00 + a * 588 + b * 28 + c);

export function translit(w) {
  const T = tokens(w);
  const it = T.map((t, i) => {
    if (t === 'y' || t === 'w') return VOW.has(T[i + 1]) ? { g: t } : { v: t === 'y' ? 'i' : 'u' };
    return VOW.has(t) ? { v: t } : { c: t };
  });
  const nuc = []; let cs = [], glide = null;
  for (const x of it) {
    if (x.c) cs.push(x.c);
    else if (x.g) glide = x.g;
    else { nuc.push({ pre: cs, g: glide, v: x.v }); cs = []; glide = null; }
  }
  const tail = cs;
  const lone = (out, c) => out.push([ON[c] ?? 11, c === 'sh' || c === 'ch' ? 20 : 18, 0]);
  const out = [];
  if (!nuc.length) { for (const c of tail) lone(out, c); return out.map(([a, b, c]) => comp(a, b, c)).join(''); }
  nuc.forEach((n, k) => {
    let onset = null;
    const pre = n.pre;
    if (k === 0) {
      for (let j = 0; j < pre.length - 1; j++) lone(out, pre[j]);
      if (pre.length) onset = pre[pre.length - 1];
    } else if (pre.length === 1) {
      const c = pre[0];
      if (c === 'l') { out[out.length - 1][2] = 8; onset = 'l'; }
      else if (c === 'ng') { out[out.length - 1][2] = 21; onset = null; }
      else onset = c;
    } else if (pre.length >= 2) {
      const c0 = pre[0];
      if (CODA[c0] && !out[out.length - 1][2]) out[out.length - 1][2] = CODA[c0]; else lone(out, c0);
      for (let j = 1; j < pre.length - 1; j++) lone(out, pre[j]);
      onset = pre[pre.length - 1];
    }
    const cho = onset == null ? 11 : (ON[onset] ?? 11);
    let ju = n.g === 'y' ? JU_Y[n.v] : n.g === 'w' ? JU_W[n.v] : JU[n.v];
    if (onset === 'sh' && !n.g) ju = JU_Y[n.v];
    out.push([cho, ju, 0]);
  });
  if (tail.length) {
    const c0 = tail[0];
    if (CODA[c0] && !out[out.length - 1][2]) out[out.length - 1][2] = CODA[c0]; else lone(out, c0);
    for (let j = 1; j < tail.length; j++) lone(out, tail[j]);
  }
  return out.map(([a, b, c]) => comp(a, b, c)).join('');
}

const pickAN = (rng, nouns) => rng.chance(0.55) ? [rng.pick(ADJS), rng.pick(nouns)] : [rng.pick(NOUNS), rng.pick(nouns)];
export function conceptsFor(kind, rng, hint) {
  switch (kind) {
    case 'river': return pickAN(rng, ['물', '강', '뱀', '노래']);
    case 'mountains': return pickAN(rng, ['산', '뿔', '이빨', '벽', '탑']);
    case 'ocean': case 'sea': return pickAN(rng, ['바다', '물', '파도', '거울']);
    case 'continent': case 'island': return pickAN(rng, ['땅', '섬', '고향', '들판']);
    case 'lake': return pickAN(rng, ['호수', '거울', '눈', '샘']);
    case 'desert': return pickAN(rng, ['모래', '재', '들판']);
    case 'jungle': case 'forest': return pickAN(rng, ['숲', '나무', '뿌리']);
    case 'nation': return hint ? [hint, rng.pick(['땅', '사람', '집', '형제', '아이', '고향'])] : pickAN(rng, ['땅', '사람', '집', '고향', '나라']);
    case 'band': return [rng.pick(['붉은', '흰', '검은', '빠른', '떠도는', '굳센', '푸른']), rng.pick(['늑대', '사슴', '새', '곰', '뱀', '손', '눈', '불'])];
    case 'town': return rng.chance(0.4) ? [rng.pick(NOUNS)] : [rng.pick(ADJS), rng.pick(['언덕', '샘', '문', '다리', '항구', '들판', '성', '집', '골짜기', '돌', '나무', '탑'])];
    case 'world': return rng.chance(0.5) ? [rng.pick(['어머니', '고향', '땅', '요람'])] : [rng.pick(['푸른', '첫', '쌍둥이', '고요한', '영원한']), rng.pick(['땅', '고향', '별', '요람'])];
    case 'sun': return [rng.pick(['금빛', '큰', '타오르는', '첫', '늙은', '밝은', '작은', '쌍둥이', '두 번째']), rng.pick(['해', '불', '눈', '심장', '등불'])];
    case 'moon': return [rng.pick(['흰', '푸른', '붉은', '잠든', '외로운', '작은', '은빛', '슬픈']), rng.pick(['달', '눈', '거울', '등불', '여왕', '아이'])];
    default: return [rng.pick(NOUNS)];
  }
}
