// Only recorded civilian harm is evidence. Declarations, victories and rumors do not count.
import { wrapDx } from './civ.js';

export const CIVIL_WINDOW=45;
const nearby=(a,b)=>Math.hypot(wrapDx(a.x-b.x),a.y-b.y)<=155;

export function civilianCrisis(S,P) {
  const since=Math.max(S.year-CIVIL_WINDOW, S.lastCatastrophe?.year == null ? -Infinity : S.lastCatastrophe.year+1);
  const hits=[];
  for(let k=S.chron.length-1;k>=0;k--) {
    const e=S.chron[k]; if(e.y<since)break;
    const a=e.civilLoss, r=a && P.regions[a.region];
    if(a && r?.land && Number.isFinite(a.people) && a.people>=150) hits.push({...a,k,y:e.y,r});
  }
  for(const latest of hits) {
    if(latest.y<S.year-1 || latest.k<=(S.lastCivilianAppeal??-1))break;
    if((S.civilianAppealIncidents?.[latest.incident]??-Infinity)>=since)continue;
    const seen=new Set(), kinds=new Set(), regions=new Set(), proofs=[];
    let loss=0;
    // One protracted famine per country and one war per conflict, however often recorded.
    for(const h of hits) {
      if(!nearby(latest.r,h.r) || seen.has(h.incident))continue;
      seen.add(h.incident); kinds.add(h.kind); regions.add(h.region); loss+=h.people; proofs.push(h);
    }
    if(proofs.length<3 || kinds.size<2 || regions.size<2 || latest.y-Math.min(...proofs.map(h=>h.y))<3)continue;
    const local=S.towns.filter(t=>t.ruined==null&&nearby(latest.r,P.regions[t.region])).reduce((sum,t)=>sum+t.pop,0);
    if(loss<Math.max(1200,local*0.08))continue;
    const chosen=[latest,...proofs.filter(h=>h!==latest).sort((a,b)=>b.people-a.people||a.k-b.k).slice(0,5)];
    return { through:latest.k, region:latest.region, loss:Math.round(loss), kinds:[...kinds], incidents:[...seen], entries:chosen.map(h=>h.k).sort((a,b)=>a-b) };
  }
  return null;
}
