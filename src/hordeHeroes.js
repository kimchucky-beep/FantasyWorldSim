// 군집형 몬스터의 영웅은 나라 소속 인물 배열에 넣지 않는다. 무리와 실제 행적에 매인 별개의 인물이다.
import { G, yearText } from './state.js';
import { RNG, hashStr } from './rng.js';
import { J, R, log, locR, tok } from './chron.js';
import { makeWord } from './lang.js';
import { hordeHeroSaga } from './sagas.js';

export const hordeHeroName = hero => tok('u',hero.id,hero.name);
const titles={flight:'피난을 이끈 자',defend:'무리의 방패',clash:'뒤집힌 싸움의 깃발'};
const jobs={flight:'길잡이',defend:'전사',clash:'전사'};
const customRng=(h,kind)=>new RNG(hashStr('horde-hero|'+G.S.seed+'|'+h.id+'|'+G.S.year+'|'+kind));

export function eligibleHordeHero(h,kind) {
  const S=G.S, hero=S.hordeHeroes?.[h.champion];
  if(S.era!=='mortal'||h.gone!=null||h.size<20||S.year-h.born<12||
    S.year-(h.lastHeroAction??-Infinity)<8)return false;
  if(hero&&!hero.end)return true;
  if(S.year-(h.lastHeroYear??-Infinity)<32)return false;
  return customRng(h,kind).chance(kind==='flight'?.50:.38);
}
function bringHero(h,kind){
  const S=G.S, active=S.hordeHeroes?.[h.champion];
  if(active&&!active.end)return active;
  const rng=customRng(h,kind),lang=S.langs[h.lang??0]??S.langs[0];
  let name=makeWord(lang,rng,2);
  if(name===h.chief)name=makeWord(lang,rng,3);
  const list=S.hordeHeroes??=[];
  const hero={id:list.length,horde:h.id,name,title:titles[kind],role:jobs[kind],region:h.region,
    first:S.year,servesUntil:S.year+rng.int(16,44),acts:[]};
  list.push(hero); (h.heroes??=[]).push(hero.id);
  h.champion=hero.id;h.lastHeroYear=S.year;
  return hero;
}
export function hordeHeroAct(h,kind,region,cause,describe,extra={}){
  const S=G.S, hero=bringHero(h,kind), title=hero.acts.length?'':' '+hero.role;
  const at=S.chron.length;
  const e=log('hero',3,describe(hordeHeroName(hero),R.w(h),title),locR(region),[hero.acts.at(-1)?.entry,cause].flat());
  e.hordeHero={id:hero.id,horde:h.id,kind,...extra};
  if(S.catastrophe?.stage==='absence' && extra.episode===S.catastrophe.root){
    e.catastrophe={root:extra.episode,stage:'hordeHeroFlight',hero:hero.id,horde:h.id,saved:extra.saved};
    S.catastrophe.entries.push(at);
  }
  hero.region=region;
  hero.acts.push({kind,year:S.year,entry:at});
  h.lastHeroAction=S.year;
  return hero;
}
export function finishHordeHero(h,result,cause=null){
  const S=G.S, hero=S.hordeHeroes?.[h.champion];
  if(!hero||hero.end)return;
  const entry=S.chron.length;
  const story=result==='nation' ? `그 무리가 ${J(R.n(S.nations[h.nation]),'을')} 세울 때, ${J(hordeHeroName(hero),'은')} 새 나라에까지 이름을 남겼다.`
    :result==='gone' ? `${J(R.w(h),'이')} 흩어진 뒤 ${J(hordeHeroName(hero),'의')} 소식도 더는 전해지지 않았다.`
    :`${J(hordeHeroName(hero),'은')} 더는 앞장서지 않았다. 하지만 ${R.w(h)}는 위기에 그가 한 일을 잊지 않았다.`;
  log('hero',2,story,locR(hero.region),[hero.acts.at(-1)?.entry,cause]);
  hero.end={year:S.year,result,entry};
  delete h.champion;
  hordeHeroSaga(hero,h,[...hero.acts.map(a=>a.entry),entry],yearText(hero.first,S));
}
export function advanceHordeHero(h) {
  const hero=G.S.hordeHeroes?.[h.champion];
  if(hero&&G.S.year>=hero.servesUntil)finishHordeHero(h,'retired');
}
