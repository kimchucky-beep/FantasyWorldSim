// 연대기와 이름 표시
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
  if (sp.sentient && sp.endonym) return sp.endonym + '족';
  if (sp.names.length) return sp.names[0].name;
  return sp.label;
}
export const natName = n => `${n.name} ${GOV[n.gov].name}`;
export const heroName = h => h.epithet ? `${h.name}, ${h.epithet}` : h.name;
export const immName = i => i.name;
export function featName(fid) {
  const ns = G.S.fnames[fid]; if (!ns || !ns.length) return null;
  const f = G.P.features[fid];
  return ns[0].name + (SUFFIX[f.type] ? ' ' + SUFFIX[f.type] : '');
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

export function log(cat, imp, text, loc) {
  const S = G.S;
  if (imp <= 0) return null;
  const refs = [...text.matchAll(/\{\{(\w):([\w]+)\|/g)].map(m => m[1] + ':' + m[2]);
  const e = { y: S.year, m: S.month, cat, imp, text, refs };
  if (loc) { e.x = loc.x; e.yy = loc.y; }
  S.chron.push(e);
  const k = S.chron.length - 1;
  if (G.idx) for (const r of refs) (G.idx[r] || (G.idx[r] = [])).push(k);
  if (G.ui && G.ui.onLog) G.ui.onLog(e, k);
  return e;
}

export function rebuildIndex() {
  G.idx = {};
  G.S.chron.forEach((e, k) => { for (const r of e.refs) (G.idx[r] || (G.idx[r] = [])).push(k); });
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
