// 외면 사건은 연대기의 전조 번호를 공유한다. 오래된 저장은 남아 있는 증거만 보여준다.
import { plain } from './chron.js';
import { yearText } from './state.js';
import { TECH } from './data.js';

const index = new WeakMap();
function episodes(S) {
  if (!S?.chron) return new Map();
  let cached=index.get(S);
  if (!cached || cached.chron!==S.chron || cached.size>S.chron.length) {
    cached={chron:S.chron,size:0,groups:new Map()}; index.set(S,cached);
  }
  for (;cached.size<S.chron.length;cached.size++) {
    const k=cached.size, e=S.chron[k], mark=e?.catastrophe;
    if (!Number.isInteger(mark?.root)) continue;
    let group=cached.groups.get(mark.root);
    if (!group) { group={entries:[]}; cached.groups.set(mark.root,group); }
    group.entries.push(k);
    if (mark.stage==='absence') group.open=k;
    if (mark.stage==='return') group.end=k;
  }
  return cached.groups;
}

export function creatorEpisodes(S) {
  return [...episodes(S).values()].filter(g=>g.open!=null).reverse().map(g=>({
    entry:g.end??g.open, start:yearText(S.chron[g.open].y,S),
    end:g.end==null?null:yearText(S.chron[g.end].y,S),
    source:S.chron[g.open].catastrophe.source,
  }));
}

export const settlementPopulation = S => Math.round(S.towns.reduce((n,t)=>n+(t.ruined==null?Math.max(0,t.pop||0):0),0));

export function catastropheImpact(S,c) {
  const fallen=[], directLoss=Math.round(Object.values(c.losses).reduce((n,d)=>n+(d.lost||0),0));
  for (const [id,d] of Object.entries(c.losses)) {
    const n=S.nations[id];
    if (d.fallCause==null || n?.fallen==null || n.fallen<c.openYear || n.fallen>S.year) continue;
    fallen.push({nation:+id,entry:d.fallCause,removed:d.lostTech??[]});
  }
  return { directLoss, dragonLoss:c.dragonPopLoss??0, beastLoss:c.beastPopLoss??0, before:c.popStart??null, after:c.popStart==null?null:settlementPopulation(S), fallen };
}

const actionStages = new Set(['sealed','withdrawn','join','divineBattle','heroBattle','defiance','flight','retreat','rebound','abandoned','rupture','settlement','techSaved','rebuilding','hordeHeroFlight','agelessReturn','agelessMuster','agelessBattle','agelessDeath','retreatIntent']);
const suppressed = new Set(['absence','return','omen','ash','fracture','techLoss','drowned']);
const refs = e => e?.refs??[];
const row = (S,k) => {
  const e=S.chron[k];
  return e?.text ? {entry:k,stage:e.catastrophe?.stage,date:Number.isFinite(e.y)?yearText(e.y,S):'',text:plain(e.text)} : null;
};
function legacyFalls(S,entries,start,end) {
  if (start==null || end==null) return [];
  const candidates=new Set(entries.filter(k=>['drowned','abandoned'].includes(S.chron[k].catastrophe.stage)));
  const found=new Map();
  for(let k=start+1;k<=end;k++) {
    const e=S.chron[k];
    if (e?.cat!=='civ' || ![].concat(e.c??[]).some(x=>candidates.has(x)) || !/마지막 고을.*무너졌다/.test(plain(e.text))) continue;
    const id=+(refs(e).find(r=>r.startsWith('n:'))?.slice(2));
    if(Number.isInteger(id) && S.nations?.[id]?.fallen===e.y) found.set(id,{nation:id,entry:k,removed:[]});
  }
  return [...found.values()];
}
const techNames = keys => (keys??[]).map(k=>TECH[k]?.name??k);
export function dossierFor(S,entry) {
  const clicked=S?.chron?.[entry], mark=clicked?.catastrophe;
  if (!mark || !['absence','return'].includes(mark.stage)) return null;
  const group=episodes(S).get(mark.root);
  const start=group?.open??(mark.stage==='absence'?entry:null), end=group?.end??(mark.stage==='return'?entry:null);
  const active=end==null, abs=S.chron[start], fin=S.chron[end];
  const causeIds=[...new Set([mark.root,...[].concat(abs?.c??[])])].filter(k=>Number.isInteger(k)&&k<start);
  const causes=causeIds.map(k=>row(S,k)).filter(Boolean);
  const entries=group?.entries??[];
  const actions=entries.filter(k=>{
    const e=S.chron[k], stage=e.catastrophe.stage;
    return actionStages.has(stage) || /^(dragon|beast)/.test(stage??'') || (!suppressed.has(stage) && refs(e).some(r=>/^[ih]:/.test(r)));
  }).map(k=>row(S,k)).filter(Boolean);
  const tech=entries.filter(k=>S.chron[k].catastrophe.stage==='techLoss')
    .map(k=>({...row(S,k),removed:techNames(S.chron[k].catastrophe.removed)}));
  const impact=fin?.catastrophe?.impact;
  const fallen=(impact?.fallen??legacyFalls(S,entries,start,end)).map(d=>({
    ...row(S,d.entry),removed:techNames(d.removed),
  })).filter(d=>d.text);
  return {active,entry:end??start,start,end,cause:abs?plain(abs.text):null,causes,actions,tech,fallen,
    impact:impact??null,source:abs?.catastrophe.source??mark.source,
  };
}
