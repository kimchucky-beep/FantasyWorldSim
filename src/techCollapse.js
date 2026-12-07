// Actual damaged settlements, not decades or war declarations, drive a local dark age.
import { TECH, techTier, eraName } from './data.js';
import { J, R, log } from './chron.js';
import { G } from './state.js';

const MEMORY_YEARS = 35;
const factors = { razed: 1, looted: 0.7, captured: 0.35 };
const previouslyBelonged = (n, t) => t && t.nation === n.id && t.ruined == null;
const townsOf = n => n.towns.map(id => G.S.towns[id]).filter(t => previouslyBelonged(n, t));
const popOf = towns => towns.reduce((s, t) => s + Math.max(0, t.pop || 0), 0);

// Called while the target is still under the defender. The event must be the actual battle.
export function recordTechShock(n, town, outcome, entry, priorPop) {
  const S = G.S;
  if (!factors[outcome] || !previouslyBelonged(n, town) || (!n.techDamage && techTier(n) < 3)) return;
  if (n.techCollapse?.until > S.year) return;
  let d = n.techDamage;
  if (!d || S.year - d.since > MEMORY_YEARS) {
    if (techTier(n) < 3) return;
    const towns = townsOf(n);
    if (towns.length < 3) return;
    d = n.techDamage = { since: S.year, towns: towns.length, pop: Math.max(1, popOf(towns) - town.pop + priorPop), hits: {} };
  }
  // The same place may change hands many times; one ruined district is not a whole civilization.
  const previous = d.hits[town.id];
  const hit = { entry, town: town.id, outcome, damage: Math.round(priorPop * factors[outcome]), capital: town.id === n.capital };
  if (!previous || factors[outcome] > factors[previous.outcome]) d.hits[town.id] = { ...hit, capital: hit.capital || !!previous?.capital };
  else if (hit.capital && !previous.capital) d.hits[town.id] = { ...previous, capital: true };
}

export function applyTechCollapse(n, onLost) {
  const S = G.S, d = n.techDamage;
  if (!d) return null;
  if (S.year - d.since > MEMORY_YEARS || n.fallen != null) { delete n.techDamage; return null; }
  const from = techTier(n);
  if (from < 3 || n.techCollapse?.until > S.year) return null;
  const hits = Object.values(d.hits);
  const destroyed = hits.filter(h => h.outcome !== 'captured');
  const capHit = hits.some(h => h.capital && h.outcome !== 'looted');
  const towns = townsOf(n), pop = popOf(towns);
  if (!towns.length || hits.length < 3 || destroyed.length < 2) return null;
  const damaged = hits.reduce((s,h) => s+h.damage, 0) / d.pop;
  const contracted = towns.length / d.towns;
  const remnant = pop / d.pop;
  const deep = hits.length >= Math.max(3, Math.ceil(d.towns * 0.44)) &&
    damaged >= 0.46 && contracted <= 0.5 && remnant <= 0.42 && (capHit || destroyed.length >= 3);
  const severe = damaged >= 0.32 && remnant <= 0.72 && (contracted <= 0.8 || capHit) &&
    hits.length >= Math.max(3, Math.ceil(d.towns * 0.24));
  if (!deep && !severe) return null;

  const ceiling = deep ? 0 : Math.max(1, from - 2);
  const removed = n.tech.filter(k => TECH[k]?.tier > ceiling);
  if (!removed.length) return null;
  // Knowledge from other nations and even their active trade isn't removed here.
  n.tech = n.tech.filter(k => TECH[k]?.tier <= ceiling);
  n.research = 0; n.techRun = 0;
  delete n.techDamage;
  const cap = G.S.towns[n.capital] ?? towns[0];
  const previous = hits.filter(h => Number.isInteger(h.entry)).sort((a,b) => b.damage-a.damage || a.entry-b.entry).slice(0,6).map(h => h.entry);
  const entry = S.chron.length;
  const burned = destroyed.map(h => S.towns[h.town]).filter(Boolean).slice(0,3).map(R.t);
  const event = log('civ', 3, `${J(R.n(n), '은')} 여러 고을이 불타거나 약탈당하고 장인과 기록을 지탱할 터전을 잃었다.${burned.length ? ' 전쟁이 남긴 터: ' + burned.join(', ') + '.' : ''} ${eraName(from)}의 기술을 잃고 ${eraName(techTier(n))}부터 다시 쌓아야 했다.`, cap && { x: cap.x, y: cap.y }, previous);
  event.techCollapse = { nation: n.id, from, to: techTier(n), depth: deep ? 'foundations' : 'severe', removed: removed.slice() };
  n.techCollapse = { from, to: techTier(n), entry, year: S.year, until: S.year + (deep ? 8 : 4), milestone: techTier(n) };
  for (const k of removed) onLost(k, entry);
  return event.techCollapse;
}

// Show recovery as a nation rebuilding, even when that technology never vanished worldwide.
export function recordTechRecovery(n, learned) {
  const d = n.techCollapse;
  if (!d || d.recovered != null || TECH[learned].tier <= d.milestone) return;
  const S = G.S, cap = S.towns[n.capital];
  const now = techTier(n);
  d.milestone = now;
  const recovered = now >= d.from;
  const k=S.chron.length;
  log('civ', recovered ? 3 : 2, `${J(R.n(n), '이')} ${d.kind === 'catastrophe' ? '대재앙' : '전쟁'} 뒤 무너진 전승을 되살려 「${TECH[learned].name}」에 이르렀다.${recovered ? ' 마침내 무너지기 전의 기술 단계에 다시 닿았다.' : ''}`, cap && {x: cap.x, y: cap.y}, d.entry);
  const catastrophe=S.catastrophe;
  if(d.kind==='catastrophe' && d.root!=null && catastrophe?.root===d.root) catastrophe.entries.push(k);
  if (recovered) d.recovered = S.year;
}
