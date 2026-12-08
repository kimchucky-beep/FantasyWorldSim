// 연대기와 이름 표시
import { ioYield } from './worldFileJSON.js';
import { G } from './state.js';
import { josa, SUFFIX, nameFrom, conceptsFor } from './lang.js';
import { GOV } from './data.js';

export const CATS = { nature: '자연', god: '불멸자', life: '생명', civ: '문명', war: '전쟁', magic: '마법', hero: '영웅', myth: '예언·저주', name: '이름' };

export const tok = (t, id, name) => `{{${t}:${id}|${name}}}`;
export const plain = s => String(s).replace(/\{\{\w:[\w]+\|([^}]*)\}\}/g, '$1');
// 이름(또는 토큰)에 조사를 붙인다
export const J = (s, t) => s + josa(plain(s), t);

export function spName(sp) {
  if (!sp) return '?';
  if (sp.monsterRace) return sp.monsterRace;
  if (sp.sentient && sp.endonym) return sp.endonym + '족';
  if (sp.names.length) return sp.names[0].name;
  return sp.label;
}
// 이름 보기: 'sound' 소리(본디 이름) · 'meaning' 뜻(우리말로 옮긴 이름). 화면에서만 바뀌고 기록은 그대로다
export const nameMode = () => G.nameMode || 'sound';
const mean = (o, k = 'meaning') => nameMode() === 'meaning' && o && o[k] ? o[k] : null;
export const townName = t => mean(t) || t.name;
export const natName = n => `${mean(n) || n.name} ${GOV[n.gov].name}`;
export const heroName = h => h.epithet ? `${h.name}, ${h.epithet}` : h.name;
export const immName = i => i.name;
export function featName(fid) {
  const ns = G.S.fnames[fid]; if (!ns || !ns.length) return null;
  const f = G.P.features[fid];
  return (mean(ns[0]) || ns[0].name) + (SUFFIX[f.type] ? ' ' + SUFFIX[f.type] : '');
}
export function featLabel(fid) {
  return featName(fid) || `이름 없는 ${SUFFIX[G.P.features[fid].type]}`;
}
export function skyName(key) {
  const ns = G.S.skyNames[key]; if (ns && ns.length) return ns[0].name;
  const b = [...G.S.sky.suns, ...G.S.sky.moons].find(x => x.key === key);
  return b ? b.desc : key;
}
export function worldName() { return G.S.worldName ? G.S.worldName.name : '이름 없는 행성'; }

export const R = {
  i: o => tok('i', o.id, o.name),
  s: o => tok('s', o.id, spName(o)),
  n: o => tok('n', o.id, natName(o)),
  t: o => tok('t', o.id, o.name),
  h: o => tok('h', o.id, heroName(o)),
  b: o => tok('b', o.id, o.name),
  m: o => tok('m', o.id, o.name),
  w: o => tok('w', o.id, `${o.name} ${o.kind}`),
  x: o => tok('x', o.id, o.name),
  c: o => tok('c', o.id, o.name),
  p: o => tok('p', o.id, '예언'),
  f: fid => tok('f', fid, featLabel(fid)),
  k: key => tok('k', key, skyName(key)),
  r: o => tok('r', o.id, o.name),
  q: o => tok('q', o.id, o.name),
  d: o => tok('d', o.id, o.name),
  o: () => tok('o', 0, G.S.creator.name),
};

// 그 지역을 부를 이름: 가장 좁은 이름 있는 지리 특징, 없으면 땅덩이
export function placeOf(rid) {
  const r = G.P.regions[rid]; if (!r) return '어딘가';
  const order = ['lake', 'river', 'mountains', 'desert', 'jungle', 'forest', 'island', 'continent', 'sea', 'ocean'];
  const fs = r.feats.slice().sort((a, b) => order.indexOf(G.P.features[a].type) - order.indexOf(G.P.features[b].type));
  const named = fs.find(f => featName(f));
  if (named != null) return R.f(named);
  if (fs.length) return R.f(fs[fs.length - 1]);
  return r.land ? '어느 외딴 땅' : '어느 바다';
}

// 이름 뒤에 붙는 말: 더 높은 공을 세우면 앞서의 것을 갈아치운다 (1이 가장 높다)
export const HONORS = {
  1: '드래곤을 벤 자', 2: '불멸자를 봉인한 자',
  3: '불멸자에게 상처를 입힌 자', 4: '드래곤에게 상처를 입힌 자',
};
export function honor(h, rank) {
  if (!h || (h.honor != null && h.honor <= rank)) return false;
  const had = h.epithet;
  h.honor = rank; h.epithet = HONORS[rank];
  log('hero', 2, `그날부터 사람들은 ${J(tok('h', h.id, h.name), '을')} ${had ? `「${had}」가 아니라 ` : ''}「${h.epithet}」${josa(h.epithet, '이라')} 불렀다.`, { x: h.x, y: h.y });
  return true;
}

// 인과: 한 일이 다른 일의 까닭이 되면 그 까닭의 번호(연대기의 몇 번째 기록인가)를 e.c에 남긴다. 까닭이 여럿이면 배열.
// cause를 주지 않으면(undefined) 전쟁 기록만 그 전쟁을 선포한 기록을 까닭으로 삼고, null을 주면 까닭이 없다는 뜻이다.
export function log(cat, imp, text, loc, cause) {
  const S = G.S;
  if (imp <= 0) return null;
  const refs = [...new Set([...text.matchAll(/\{\{(\w):([\w]+)\|/g)].map(m => m[1] + ':' + m[2]))];
  const e = { y: S.year, m: S.month, cat, imp, text, refs };
  if (loc) { e.x = loc.x; e.yy = loc.y; }
  const k = S.chron.length;
  const c = fixCause(cause === undefined ? defaultCause(cat, refs, k) : cause, k);
  if (c != null) e.c = c;
  S.chron.push(e);
  if (G.idx) for (const r of refs) (G.idx[r] || (G.idx[r] = [])).push(k);
  if (c != null) linkKids(c, k);
  if (G.ui && G.ui.onLog) G.ui.onLog(e, k);
  return e;
}

// 까닭으로 쓸 수 있는 번호만 남긴다: 정수이고, 이 기록보다 앞서고, 겹치지 않는 것
function fixCause(c, k) {
  if (c == null) return null;
  const list = [...new Set([].concat(c).filter(x => Number.isInteger(x) && x >= 0 && x < k))];
  return list.length === 0 ? null : list.length === 1 ? list[0] : list;
}
function linkKids(c, k, K = G.kids || (G.kids = Object.create(null))) { for (const p of [].concat(c)) (K[p] || (K[p] = [])).push(k); }

// 까닭을 주지 않은 기록의 기본 짐작: 전쟁은 선포 기록, 괴수·드래곤·무리의 습격은 그것이 나타난 일(앞선 습격이 아니라), 불멸자의 일은 같은 이의 바로 앞선 큰일
function defaultCause(cat, refs, k) {
  if (cat === 'war') { const w = warCause(refs, k); if (w != null) return w; }
  const kinds = cat === 'god' ? 'i' : (cat === 'war' || cat === 'nature') ? 'bdw' : '';
  if (!kinds) return null;
  const who = refs.find(r => kinds.includes(r[0]));
  if (!who) return null;
  return lastAbout([who], 40, e => e.imp >= 2 && e.cat !== 'hero' && (cat !== 'war' || e.cat !== 'war'));
}

// 싸움·화평·점령 같은 전쟁 기록은 두 나라가 맞붙은 전쟁의 선포 기록을 까닭으로 삼는다
function warCause(refs, k) {
  const L = G.S.warlog; if (!L || !L.length) return null;
  const ns = refs.filter(r => r[0] === 'n').map(r => +r.slice(2));
  if (ns.length < 2) return null;
  for (let i = L.length - 1, seen = 0; i >= 0 && seen < 400; i--, seen++) {
    const w = L[i];
    if (w.open == null || w.open >= k) continue;
    if (w.end != null && w.end < G.S.year) continue;
    if (ns.includes(w.a) && ns.includes(w.b)) return w.open;
  }
  return null;
}

// 어떤 대상들이 함께 나온 가장 최근의 기록(within년 안). 까닭을 짚을 때 쓴다
export function lastAbout(keys, within = 60, pred = null) {
  const S = G.S, ix = G.idx && G.idx[keys[0]]; if (!ix) return null;
  for (let i = ix.length - 1; i >= 0; i--) {
    const e = S.chron[ix[i]]; if (!e) continue;
    if (e.y < S.year - within) break;
    if (keys.every(r => e.refs.includes(r)) && (!pred || pred(e))) return ix[i];
  }
  return null;
}
// 글 속에 나온 대상(자기 자신 빼고)과 함께 있던 가장 가까운 기록들을 까닭 후보로 삼는다.
export function causeFromText(text, subj = [], within = 40) {
  const refs = [...new Set([...String(text).matchAll(/\{\{(\w):([\w]+)\|/g)].map(m => m[1] + ':' + m[2]))].filter(r => !subj.includes(r));
  const out = [];
  for (const r of refs) {
    const k = (subj.length ? lastAbout([r, subj[0]], within) : null) ?? lastAbout([r], Math.min(within, 12));
    if (k != null && !out.includes(k)) out.push(k);
    if (out.length >= 2) break;
  }
  // 대상이 없는 글이면, 이 사람이 떠나거나 맞서기로 한 가장 가까운 기록을 짚는다 (늙어 죽은 일 같은 것은 이어 붙이지 않는다)
  if (!out.length && subj.length && /맞서|전투|토벌|싸우|찾다가|시련|처형/.test(plain(text))) { const k = lastAbout([subj[0]], 8, e => e.imp >= 1 && /떠났다|맹세|치러|쓰러뜨리러|나섰|노렸다/.test(plain(e.text))); if (k != null) out.push(k); }
  return out.length ? out : null;
}
const parentsOf = k => { const c = G.S.chron[k] && G.S.chron[k].c; return c == null ? [] : [].concat(c); };
// 한 일의 까닭들(가까운 것부터 먼 것으로), 그 일이 부른 일들(가까운 것부터). 둘 다 { k, depth } 목록
export function causesOf(k, maxDepth = 6, max = 24) {
  const out = [], seen = new Set([k]); let layer = [k];
  for (let d = 1; d <= maxDepth && layer.length && out.length < max; d++) {
    const next = [];
    for (const x of layer) for (const p of parentsOf(x)) if (!seen.has(p)) { seen.add(p); next.push(p); out.push({ k: p, depth: d }); }
    layer = next;
  }
  return out.slice(0, max);
}
export function effectsOf(k, maxDepth = 3, max = 24) {
  const out = [], seen = new Set([k]); let layer = [k];
  for (let d = 1; d <= maxDepth && layer.length && out.length < max; d++) {
    const next = [];
    for (const x of layer) for (const c of (G.kids && G.kids[x]) || []) if (!seen.has(c)) { seen.add(c); next.push(c); out.push({ k: c, depth: d }); }
    layer = next;
  }
  return out.slice(0, max);
}

const newIndex = () => ({ idx: Object.create(null), kids: Object.create(null) });
function addToIndex({ idx, kids }, e, k) {
  for (const r of e.refs) (idx[r] || (idx[r] = [])).push(k);
  if (e.c != null) linkKids(e.c, k, kids);
}

export function rebuildIndex() {
  const index = newIndex();
  G.S.chron.forEach((e, k) => addToIndex(index, e, k));
  Object.assign(G, index);
}

export async function prepareChronIndex(S, signal) {
  const index = newIndex();
  let at = performance.now();
  for (let k = 0; k < S.chron.length; k++) {
    addToIndex(index, S.chron[k], k);
    if (k % 1024 === 0 && performance.now() - at >= 12) {
      signal?.throwIfAborted();
      await ioYield();
      at = performance.now();
    }
  }
  signal?.throwIfAborted();
  return index;
}

// 같은 꼴의 기록이 셋 이상 이어지면 첫 기록 하나와 요약 한 줄로 묶는다
const shapeOf = t => t.replace(/\{\{(\w):[^}]*\}\}/g, '{$1}').replace(/\([^)]*\)/g, '').replace(/[0-9,]+/g, '#');
export function collapseRuns(entries, min = 3) {
  const out = [];
  for (let i = 0; i < entries.length;) {
    const k = shapeOf(entries[i].text); let j = i + 1;
    while (j < entries.length && shapeOf(entries[j].text) === k) j++;
    const run = entries.slice(i, j);
    if (run.length >= min) {
      const first = run[0], last = run[run.length - 1];
      const seen = new Set((first.text.match(/\{\{\w:[^}]*\}\}/g) || []));
      const extra = [];
      for (const e of run.slice(1)) for (const t of (e.text.match(/\{\{\w:[^}]*\}\}/g) || [])) if (!seen.has(t)) { seen.add(t); extra.push(t); }
      const yrs = last.y - first.y;
      out.push(first, { ...last, text: `그 뒤 ${yrs > 0 ? yrs.toLocaleString('ko-KR') + '년 동안 ' : ''}같은 일이 ${run.length - 1}번 더 있었다${extra.length ? ' — ' + extra.slice(0, 8).join(', ') + (extra.length > 8 ? ' 등' : '') : ''}.`, refs: [...new Set(run.flatMap(e => e.refs || []))], imp: Math.max(...run.map(e => e.imp)), collapsed: run.length - 1 });
    } else out.push(...run);
    i = j;
  }
  return out;
}
export const locR = rid => { const r = G.P.regions[rid]; return r ? { x: r.x, y: r.y } : null; };

// 언어로 지리 특징에 이름 붙이기. 처음 붙는 이름이면 true
export function nameFeature(fid, langId, by, rng) {
  const S = G.S, L = S.langs[langId];
  const list = S.fnames[fid] || (S.fnames[fid] = []);
  if (list.some(n => n.lang === langId)) return null;
  const f = G.P.features[fid];
  const nm = nameFrom(L, rng, conceptsFor(f.type, rng));
  const entry = { lang: langId, name: nm.name, meaning: nm.meaning, by, year: S.year };
  list.push(entry);
  return { entry, first: list.length === 1 };
}
