// 나라 문양. 모든 선택은 세계 씨앗과 나라 ID만으로 결정하며 G.rng에 손대지 않는다.
import { G } from './state.js';
import { hashStr } from './rng.js';
import { EMBLEM_PARTS as P } from './emblem-catalog.js';
export const emblemCreditAuthors = [...new Set(P.charge.filter(p => p.source).map(p => p.source.author))].sort();

const assets = new Map();
const pending = new Map();
let knownState = null, knownCount = 0;
const base = new URL('../art/emblem/', import.meta.url);
let refreshTimer = null;
const eventReady = () => {
  if (typeof window === 'undefined' || refreshTimer != null) return;
  refreshTimer = setTimeout(() => { refreshTimer = null; window.dispatchEvent(new Event('emblemAssetsReady')); }, 40);
};
const textPart = (layer, id) => {
  const meta = P[layer].find(x => x.id === id);
  if (!meta) return '';
  if (assets.has(id)) return assets.get(id);
  if (typeof fetch !== 'undefined' && !pending.has(id)) {
    pending.set(id, fetch(new URL(meta.file, base)).then(r => {
      if (!r.ok) throw Error('missing emblem part');
      return r.text();
    }).then(t => { const body = t.replace(/^.*?<svg[^>]*>/s, '').replace(/<\/svg>\s*$/s, ''); assets.set(id, body); eventReady(); return body; })
      .catch(() => { assets.set(id, ''); eventReady(); return ''; }).finally(() => pending.delete(id)));
  }
  return '';
};
export async function prefetchEmblems(nations) {
  for (const n of nations) emblemOf(n);
  const metas = new Set();
  for (const n of nations) for (const [layer, id] of Object.entries(n.emblem || {})) {
    if (layer === 'marks') for (const mark of id) metas.add(mark);
    else if (P[layer]) metas.add(id);
  }
  for (const id of metas) { const layer = id.split('-')[0]; textPart(layer, id); }
  await Promise.all([...metas].map(id => pending.get(id)).filter(Boolean));
}
export function primeEmblemPart(id, body) { assets.set(id, body.replace(/^.*?<svg[^>]*>/s, '').replace(/<\/svg>\s*$/s, '')); }

const rngFor = id => { let s = hashStr(`${G.S?.seed ?? ''}:${id}`); return () => {
  s = (s + 0x6D2B79F5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), s | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}; };
const choose = (a,r) => a[Math.floor(r()*a.length)];
const moral = n => n.moral ? ((n.moral.mercy||0)+(n.moral.honesty||0)+(n.moral.tolerance||0)+(n.moral.honor||0))/4 : 0;
const domainOf = n => G.S?.faiths?.[n.faith]?.deity != null ? G.S.imms[G.S.faiths[n.faith].deity]?.domain : null;
const DOMAIN_MARK = { sea:8, fire:4, earth:16, sky:0, wild:5, beast:9, death:11, dream:1, time:3, star:0, light:22, dark:23, war:24, wisdom:9, frost:2, life:19, fate:20, song:6 };
const CREST = { band:0, tribe:2, league:3, kingdom:5, theocracy:6, magocracy:7, republic:8, empire:9 };
const categoryFor = arch => ({ sylvan:['plant','bird','beast'], delver:['tool','land','beast'], horde:['monster','beast','tool'], tide:['beast','sky','tool'], sky:['bird','sky','monster'], hearth:['plant','tool','land'], giant:['land','beast','tool'], grave:['body','rune','sky'], gnome:['tool','rune','plant'], shade:['monster','rune','body'], kin:['beast','tool','plant'] })[arch] || ['beast','tool','sky'];
const signature = e => JSON.stringify([e.shape,e.division,e.charge,e.marks,e.border,e.crest,e.support,e.colors]);

export function emblemOf(n) {
  if (!n) return null;
  if (n.emblem) return n.emblem;
  const S=G.S, r=rngFor(n.id), previous=S.nations.slice(0,n.id);
  for (const p of previous) if (!p.emblem) emblemOf(p);
  if (n.reborn != null && S.nations[n.reborn]) {
    n.emblem = structuredClone(emblemOf(S.nations[n.reborn]));
    return n.emblem;
  }
  const parent=n.parent != null ? S.nations[n.parent] : null;
  if (parent) {
    const e=structuredClone(emblemOf(parent));
    e.crest=P.crest[CREST[n.gov] ?? 2].id;
    e.marks=[...e.marks, P.mark[(n.id*7)%P.mark.length].id].slice(-3);
    if (n.founded && parent.fallen == null && n.gov !== parent.gov) e.marks[0]=P.mark[24].id; // 분가/반란의 끊어진 사슬
    n.emblem=e;
  } else {
    const score=moral(n), arch=S.species[n.sp]?.arch || 'kin', groups=categoryFor(arch), preferred=choose(groups,r);
    const pool=P.charge.filter(c => c.category===preferred && (score > -.25 || c.temper !== 'sharp' || r() > .35));
    const charge=choose(pool.length?pool:P.charge,r);
    const hue=Math.round(n.hue||0), dark=score<-.25, light=score>.25;
    const d=domainOf(n), markIndex=DOMAIN_MARK[d] ?? Math.floor(r()*P.mark.length);
    n.emblem={
      shape:choose(P.shape,r).id, division:choose(P.division,r).id, charge:charge.id,
      marks:[P.mark[markIndex].id], border:choose(P.border.filter(b=>dark ? b.temper==='sharp' : light ? b.temper==='round' : true),r).id,
      crest:P.crest[CREST[n.gov]??2].id,
      support:P.support[n.gov==='empire' ? 5+Math.floor(r()*3) : Math.floor(r()*5)].id,
      colors:{ c1:`hsl(${hue},${dark?24:light?31:27}%,${dark?18:light?31:23}%)`,c2:`hsl(${(hue+(r()<.5?18:342))%360},${dark?18:light?23:20}%,${dark?32:light?46:37}%)`,metal:dark?'#a2a09b':light?'#bea77d':r()<.5?'#9e8d70':'#aaa8a0',ink:dark?'#131316':'#161a1b',charge:light?'#e0cfaa':'#cbbb97' }
    };
  }
  const used=new Set(previous.filter(p=>p.emblem && p.id!==n.reborn).map(p=>signature(p.emblem)));
  let attempts=0;
  while(used.has(signature(n.emblem)) && attempts++<P.mark.length*P.division.length) {
    const e=n.emblem;
    e.marks=[P.mark[(n.id+attempts)%P.mark.length].id];
    e.division=P.division[(n.id+Math.floor(attempts/P.mark.length))%P.division.length].id;
  }
  return n.emblem;
}
export function ensureEmblems() {
  const S=G.S; if(!S?.nations) return;
  if(S!==knownState){ knownState=S; knownCount=0; }
  for(let i=knownCount;i<S.nations.length;i++) emblemOf(S.nations[i]);
  knownCount=S.nations.length;
}

const fallback = (e,size) => `<svg class="emblem" width="${size}" height="${Math.round(size*1.2)}" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg"><path d="M10 12 H90 V68 Q85 97 50 112 Q15 97 10 68Z" fill="${e.colors.c1}" stroke="${e.colors.metal}" stroke-width="5"/><circle cx="50" cy="58" r="22" fill="${e.colors.metal}"/><path d="M50 37 L55 53 L73 53 L59 63 L64 80 L50 69 L36 80 L41 63 L27 53 L45 53Z" fill="${e.colors.c2}"/></svg>`;
export function emblemSVG(n,size=56) {
  const e=emblemOf(n); if(!e) return '';
  const layers=['shape','division','charge','mark','border','crest','support'];
  const bodies={}; let missing=false;
  for(const layer of layers){
    const ids=layer==='mark'?e.marks:[e[layer]];
    bodies[layer]=ids.map(id=>textPart(layer,id));
    if(bodies[layer].some(x=>!x)) missing=true;
  }
  if(missing) return fallback(e,size);
  const clip=`em-${n.id}-${size}`;
  const marks=bodies.mark.map((x,i)=>`<g transform="translate(${i===1?-25:i===2?25:0} ${i?48:0})">${x}</g>`).join('');
  const c=e.colors;
  return `<svg class="emblem" width="${size}" height="${Math.round(size*1.2)}" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" style="--c1:${c.c1};--c2:${c.c2};--metal:${c.metal};--ink:${c.ink}"><defs><clipPath id="${clip}">${bodies.shape}</clipPath><pattern id="${clip}-etch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-2 7L7-2 M4 9L9 4" stroke="#e9dbb9" stroke-opacity=".12" stroke-width=".55"/><path d="M0 2L2 0" stroke="#0b1114" stroke-opacity=".22" stroke-width=".8"/></pattern><radialGradient id="${clip}-patina"><stop stop-color="#e3c895" stop-opacity=".11"/><stop offset=".65" stop-color="#151c1c" stop-opacity=".05"/><stop offset="1" stop-color="#070b0c" stop-opacity=".38"/></radialGradient></defs><g opacity=".62" style="--metal:${c.metal}">${bodies.support}</g>${bodies.shape}<g clip-path="url(#${clip})">${bodies.division}<rect x="0" y="0" width="100" height="120" fill="url(#${clip}-etch)"/><rect x="0" y="0" width="100" height="120" fill="url(#${clip}-patina)"/><g transform="translate(1.4 1.7)" style="--metal:${c.ink}" opacity=".82">${bodies.charge}</g><g style="--metal:${c.charge||c.metal}" stroke="${c.ink}" stroke-width=".45" stroke-linejoin="round" paint-order="stroke fill">${bodies.charge}</g><g opacity=".74">${marks}</g></g><g opacity=".75">${bodies.border}</g><g style="--c1:transparent;--ink:${c.metal}" opacity=".7">${bodies.shape}</g><g transform="translate(22.5 3) scale(.55)" opacity=".68" style="--metal:${c.metal}">${bodies.crest}</g></svg>`;
}
