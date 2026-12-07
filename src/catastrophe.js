// 창조주의 외면: 전조, 봉인 파열, 필멸자의 선택, 바다가 바뀌는 전쟁, 다시 관조.
import { G } from './state.js';
import { RNG, hashStr, clamp } from './rng.js';
import { log, R, J, locR, placeOf } from './chron.js';
import { TECH, techTier, eraName } from './data.js';
import { alignmentDay } from './sky.js';
import { affinity, ensureSanctum } from './gods.js';
import { activeImmWounds, beginImmRetreat } from './immwounds.js';
import { woundImm } from './bonds.js';
import { divineCombat, divineHeroPower } from './immortalCombat.js';
import { capacity, checkLost, rebuildCivIndex, ruinTown, wrapDx } from './civ.js';
import { applyEdit } from './planet.js';
import { catastropheSaga } from './sagas.js';
import { CIVIL_WINDOW, civilianCrisis } from './civilianCrisis.js';
import { settlementPopulation, catastropheImpact } from './creatorDossier.js';
import { catastropheBeastsYear } from './catastropheBeasts.js';

const NAME = '두 해가 흐려진 날';
const eligibleYear=420, cooldown=550, century=100;
const earlyClashes=new Set([1,2,3,5,7,9,12,16,20,24,28,32,36]);
const ashYears=new Set([1,2,3,5,7,8,10]);
const ready = h => h.alive && !h.away && !h.ctrl && h.unit == null && h.leading == null &&
  h.companionOf == null && h.darkLord == null && G.S.year - h.born >= h.adult;
const fighting = i => i && (i.state === 'active' || i.state === 'fallen');
const distance = (a,b) => Math.hypot(wrapDx(a.x - b.x), a.y - b.y);
const nations = S => S.nations.filter(n => n.fallen == null && n.towns.length);
const towns = S => S.towns.filter(t => t.ruined == null && t.pop > 0);
const enemies = (a,b) => Math.min(a.rel?.[b.id] ?? 0, b.rel?.[a.id] ?? 0, affinity(a.domain,b.domain) * 0.8);
const at = (x,y) => G.P.regionOf[Math.max(0, Math.min(G.P.H-1, Math.floor(y))) * G.P.W + ((Math.floor(x) % G.P.W) + G.P.W) % G.P.W];
const liveImms = S => S.imms.filter(i => ['active','fallen','sealed','withdrawn'].includes(i.state));
const coordinates = i => G.P.regions[i.sanctum?.region ?? i.home];
const yearOf = c => G.S.year - c.year;

function write(c, cat, text, cause, region, details = {}, book = true) {
  const k = G.S.chron.length;
  const e = log(cat, 3, text, region == null ? null : locR(region), Array.isArray(cause)?cause.flat():cause);
  e.catastrophe = { root:c.root, ...details };
  if (book) c.entries.push(k);
  return k;
}

function shape(S, rng, harmedRegion=null) {
  const P = G.P, live = towns(S);
  const harmed=P.regions[harmedRegion];
  const coasts = live.filter(t => P.regions[t.region].coast && P.regions[t.region].elev < 0.43 && (!harmed||distance(t,harmed)<125));
  if (!coasts.length) {
    if(!harmed||live.length<6)return null;
    const sanctuaries=live.slice().sort((a,b)=>distance(b,harmed)-distance(a,harmed)).slice(0,Math.max(3,Math.ceil(live.length*0.09))).map(t=>t.id);
    return {port:null,center:harmed.id,focusLand:P.landmassOf[harmed.id],sink:[],rise:[],sanctuaries};
  }
  const port = rng.wpick(coasts, t => (0.4 + 0.6 * (1 - P.regions[t.region].elev)) * (1 + (S.nations[t.nation].hunger || 0)));
  const start = P.regions[port.region];
  const sink = [start.id], seen = new Set(sink);
  const limit = rng.int(6, 14);
  for (let k = 0; k < sink.length && sink.length < limit; k++) {
    const next = P.regions[sink[k]].nbLand.filter(i => !seen.has(i) && P.regions[i].elev < 0.39 &&
      (P.regions[i].coast || P.regions[i].elev < 0.12) &&
      distance(start, P.regions[i]) < 78).sort((a,b) => P.regions[a].elev - P.regions[b].elev || a-b);
    for (const id of next) { if (sink.length >= limit) break; seen.add(id); sink.push(id); }
  }
  const land = P.landmassOf[start.id];
  // 따뜻한 얕은 바다 가운데 기존 육지와 직접 닿지 않는 곳만 새 섬으로.
  const seas = P.regions.filter(r => !r.land && !r.nbLand.length && r.temp > 6 && r.elev > -0.57 &&
    r.cells.length > 48 && distance(start, r) < 230);
  const offshore = rng.wpick(seas, r => Math.max(1, 240 - distance(start,r)) * (0.65 + r.elev));
  const rise = offshore ? [offshore.id] : [];
  const rlim = rng.int(4, 10);
  for (let k=0; k<rise.length && rise.length<rlim; k++) for (const id of P.regions[rise[k]].nbSea) {
    const r = P.regions[id];
    if (rise.length < rlim && !rise.includes(id) && !r.nbLand.length && r.temp > 0 &&
        r.elev > -0.66 && r.cells.length > 20 && distance(r,offshore) < 75) rise.push(id);
  }
  if (rise.length < 2) rise.length = 0;
  const safe = live.filter(t => !seen.has(t.region)).sort((a,b) =>
    ((P.landmassOf[b.region] !== land ? 0.5 : 0) + P.regions[b.region].fert + P.regions[b.region].elev) -
    ((P.landmassOf[a.region] !== land ? 0.5 : 0) + P.regions[a.region].fert + P.regions[a.region].elev));
  if (safe.length < 5) return null;
  // 세계 전체의 소거가 아니라, 살아남은 이가 달라지는 위기.
  const sanctuaries = safe.slice(0, Math.max(3, Math.ceil(live.length * 0.09))).map(t=>t.id);
  return { port:port.id, center:start.id, focusLand:land, sink, rise, sanctuaries };
}

function rivalPair(imms) {
  let pair=null, strongest=Infinity;
  for (const a of imms) for(const b of imms) if(a.id<b.id) {
    const hostility=enemies(a,b);
    if(hostility<=-30 && hostility<strongest) { pair=[a,b]; strongest=hostility; }
  }
  return pair;
}
function mortalPressure(ns) {
  const hungry=ns.filter(n=>(n.hunger || 0)>0.085);
  if(hungry.reduce((count,n)=>count+n.towns.length,0)>=3)
    return { kind:'hunger', nation:hungry.slice().sort((a,b)=>b.hunger-a.hunger||a.id-b.id)[0].id };
  const war=ns.find(n=>n.wars.length>=2&&n.stability<0.43);
  return war ? { kind:'war', nation:war.id } : null;
}
function pressureLine(S, pressure) {
  const n=S.nations[pressure?.nation]; if(!n) return null;
  return pressure.kind==='war' ? `${J(R.n(n),'이')} 여러 전쟁을 한꺼번에 치르며 흔들렸다.`
    : `${R.n(n)}을 비롯한 여러 고을에 굶주림이 번졌다.`;
}
function eligible(S,ns) {
  return S.mortalStart!=null && S.year-S.mortalStart>=eligibleYear && S.year>=(S.catastropheAfter??0) && ns.length>=2 && ns.reduce((n,a)=>n+a.towns.length,0)>=12;
}
function omenInputs(S,ns) {
  const imms=liveImms(S);
  if(!ns.some(n=>techTier(n)>=3)) return null;
  if (!imms.some(i=>i.state === 'sealed') || imms.filter(i=>i.state==='withdrawn').length < 2) return null;
  // 전쟁만으로는 발동하지 않는다. 신격의 실제 관계/영역 대립과 여러 고을의 굶주림이 겹쳐야 한다.
  if (!rivalPair(imms)) return null;
  return mortalPressure(ns);
}

function warn(S, rng) {
  const ns=nations(S); if(!eligible(S,ns))return;
  const pressure=omenInputs(S,ns);
  const sky=pressure && alignmentDay(S.sky,S.year)>=0 && rng.chance(0.22);
  const cry=sky?null:civilianCrisis(S,G.P); if(!sky&&!cry)return;
  if(cry) {
    // 피해가 쌓여도 새 증거가 없는 해에는 같은 비극을 다시 뽑지 않는다.
    S.lastCivilianAppeal=cry.through;
    const decided=S.civilianAppealIncidents=Object.fromEntries(Object.entries(S.civilianAppealIncidents??{}).filter(([,y])=>S.year-y<=CIVIL_WINDOW));
    for(const incident of cry.incidents)decided[incident]=S.year;
    if(!rng.chance(0.16))return;
  }
  const map=shape(S,rng,cry?.region); if(!map)return;
  const source=cry?'people':'sky';
  const c=S.catastrophe={year:S.year,stage:'omen',root:S.chron.length,entries:[],imms:{},sides:{},losses:{},pressure,source,cry,...map};
  const p=S.towns[c.port];
  const legend=cry
    ? `${placeOf(cry.region)} 둘레에서 서로 다른 재난이 세월을 두고 같은 땅을 덮쳤다. 살아남은 백성의 탄식이 겹쳐, 성소의 등불이 하나둘 꺼졌다.`
    : `세 달이 한 줄로 섰다. ${pressureLine(S,pressure)} ${R.t(p)} 앞바다가 여러 차례 물러났고 두 해의 둘레에 잿빛 고리가 비쳤다. 봉인석에는 처음으로 금이 갔다.`;
  write(c,'nature',legend,cry?.entries??null,cry?.region??p?.region,{stage:'omen',source});
}

function open(S,c,rng) {
  const all = liveImms(S);
  const sealed=all.filter(i=>i.state==='sealed'), withdrawn=all.filter(i=>i.state==='withdrawn');
  const pair=rivalPair(all);
  if (c.source!=='people' && (!sealed.length || withdrawn.length < 2 || !pair)) {
    write(c,'myth','잿빛 고리는 사라졌다. 갈라진 봉인석은 버텼고, 그해의 전조는 재앙으로 이어지지 않았다.',c.root,c.center,{stage:'averted'});
    S.catastropheAfter = S.year + 35; delete S.catastrophe; return;
  }
  c.popStart=settlementPopulation(S);
  c.stage='absence'; c.openYear=S.year; c.duration=century; c.source??='sky'; S.creator.averted=true;
  const [a,b]=pair??[];
  const quarrel=!pair?null:Math.min(a.rel?.[b.id]??0,b.rel?.[a.id]??0)<=-30
    ? `${J(R.i(a),'과')} ${J(R.i(b),'의')} 오래된 적대는 가라앉지 않았다.`
    : `${J(R.i(a),'과')} ${R.i(b)}의 서로 맞서는 영역이 긴장을 키웠다.`;
  const ground=pressureLine(S,c.pressure) ?? S.chron[c.root]?.text;
  const grief=c.cry?.entries?.map(k=>S.chron[k]?.text).filter(Boolean)??[];
  const change=[sealed.length?`봉인 ${sealed.length}곳이 같은 해에 열렸다.`:null,
    withdrawn.length?`은거한 불멸자 ${withdrawn.length}명이 돌아왔다.`:null].filter(Boolean).join(' ');
  const notice=[...(c.source==='people'?grief.slice(-4):[ground]),quarrel,change].filter(Boolean);
  const story=c.source==='people'
    ? `같은 땅의 백성들이 한 비극을 추스를 새도 없이 다른 비극을 맞았다. 마침내 그 울음이 겹치자 ${J(R.o(),'이')} 그 고통을 차마 바라보지 못하고 시선을 거두었다.`
    : `세 달이 겹치던 해에 봉인석이 갈라졌지만 불멸자들의 대립은 끝나지 않았다. ${J(R.o(),'이')} 더는 봉인으로 그 다툼을 억누르지 않기로 하고 세계에서 시선을 거두었다.`;
  c.open=write(c,'god',story,[c.root,...(c.cry?.entries??[])],c.center,{stage:'absence',source:c.source,notice});
  for (const i of all) {
    if (i.state !== 'sealed' && i.state !== 'withdrawn' && !all.some(b=>i!==b&&enemies(i,b)<=-30)) continue;
    const prior = c.imms[i.id] = { state:i.state, sealed:i.sealed ?? null, by:i.sealedBy ?? null, term:i.sealTerm ?? null, errand:i.errand ?? null };
    if (i.state === 'sealed' || i.state === 'withdrawn') {
      ensureSanctum(i,rng);
      const k = write(c,'god',prior.state === 'sealed' ? `${J(R.i(i),'을')} 묶던 봉인석이 갈라졌다. 그를 풀어 준 필멸자는 없었다.` :
        `${J(R.i(i),'이')} 은거를 끝내고 세상으로 나왔다.`,c.open,coordinates(i)?.id,{stage:prior.state,immortal:i.id});
      i.state='active'; i.errand=null;
      if (prior.state==='sealed') { i.sealedWas=i.sealed; i.unsealed=S.year; i.unsealedBy=null; i.sealed=null; i.sealedBy=null; i.sealTerm=null; }
      else i.emerged=S.year;
      prior.entry=k;
    }
    i.catastropheRoot=c.root;
  }
  musterAgeless(S,c);
  catastropheBeastsYear(S,c);
  G.ui?.onCreatorTurn?.(c.open);
}

// 늙지 않는 종족이나 신격이 쓰는 화신이 아니라, 필멸자로 태어나 불멸을 얻은 사람.
const gainedImmortality = (S,h) => h.lifespan===Infinity && S.species[h.sp] && !S.species[h.sp].ageless &&
  h.darkLord==null && h.died==null && (h.alive||h.away);

function recordBattleDeath(S,c,h,k,opponent,region) {
  G.hooks.heroDies?.(h,`${J(opponent,'에게')} 맞서다 목숨을 잃었다`);
  if(h.alive || h.died!==S.year || c.mortals?.[h.id]==null) return;
  write(c,'hero',`늙지 않는 몸을 얻었던 ${J(R.h(h),'이')} ${J(opponent,'에게')} 맞서다 목숨을 잃었다. 불멸은 그를 전장에서 지켜 주지 못했다.`,
    k,region,{stage:'agelessDeath',hero:h.id});
}

function musterAgeless(S,c) {
  c.mortals={};
  const front=G.P.regions[c.center], gods=Object.keys(c.imms).map(id=>S.imms[id]).filter(fighting);
  for(const h of S.heroes.filter(h=>gainedImmortality(S,h))) {
    const away=h.away, since=h.awayYear, n=S.nations[h.nation], faith=S.faiths[n?.faith]?.deity;
    const v=h.moral||{};
    const patron=gods.find(i=>i.id===faith) ?? ((v.honor||0)<0.1 && h.stats.amb>=8 ? gods[0] : null);
    const side=patron?'allies':(v.mercy||0)>=0.05||(v.honor||0)>=0.25?'resistance':'league';
    const kind=patron?'divine:'+patron.id:side==='league'?'league:'+h.nation:side;
    if(away) {
      h.alive=true; h.away=null; h.awayYear=null; h.returned=S.year; h.returns=(h.returns||0)+1;
      h.x=front.x; h.y=front.y;
    }
    // 이미 맡은 여행·부대·왕국을 버리게 하지 않는다. 첫 대결도 실제 지점에서 벌어진다.
    const region=at(h.x,h.y) ?? c.center;
    h.catastropheMuster=c.root;
    const from=away==='under'?'땅 아래에서 나왔다':away==='depart'?'세상 끝에서 돌아왔다':'은거처를 나왔다';
    const why=patron?`${R.i(patron)}의 편에 섰다`:side==='resistance'?'신격의 싸움으로부터 필멸자를 지키겠다고 나섰다':'어느 신격에도 기대지 않고 독자 깃발을 들었다';
    const line=away?`필멸자로 태어나 불멸을 얻은 ${J(R.h(h),'은')} ${from}. ${why}.`
      : `필멸자로 태어나 불멸을 얻은 ${J(R.h(h),'도')} 창조주의 외면을 보고 격전에 합류했다. ${why}.`;
    const entry=write(c,'hero',line,c.open,region,{stage:away?'agelessReturn':'agelessMuster',hero:h.id,side,patron:patron?.id??null,since:since??null,region});
    c.mortals[h.id]=entry;
    c.sides[h.id]={kind,side,entry,acts:0};
  }
  agelessClashes(S,c);
}

function agelessClashes(S,c) {
  const gods=Object.keys(c.imms).map(id=>S.imms[id]).filter(fighting);
  const all=Object.keys(c.mortals??{}).map(Number);
  for(const id of all) {
    const h=S.heroes[id], side=c.sides[id];
    if(!h?.alive || !side) continue;
    const rng=new RNG(hashStr('catastrophe-ageless|'+S.seed+'|'+S.year+'|'+id));
    const patron=side.kind.startsWith('divine:')?S.imms[+side.kind.split(':')[1]]:null;
    const rivals=gods.filter(i=>!patron || (i!==patron && enemies(i,patron)<=-30));
    const god=rng.pick(rivals);
    const region=at(h.x,h.y) ?? c.center;
    const rival=!god?rng.pick(all.map(i=>S.heroes[i]).filter(x=>x.alive && x!==h &&
      distance(h,x)<18 && c.sides[x.id].kind!==side.kind)):null;
    if(!god&&!rival) continue;
    const power=x=>divineHeroPower(x,G.hooks.heroItemDuel?.(x)??0);
    const enemyPower=god?divineCombat(god):power(rival);
    const p=power(h)+(patron?divineCombat(patron)*0.32:0)+rng.range(3,36);
    const win=p>=enemyPower+rng.range(-6,8);
    const who=god?R.i(god):R.h(rival);
    const k=write(c,'hero',`${placeOf(region)}에서 늙지 않는 필멸자 ${J(R.h(h),'이')} ${J(who,'에게')} 맞섰다. ${win?'격전을 버텨 상대를 물러서게 했다.':'끝내 전장에서 밀려났다.'}`,
      [side.entry,c.lastBattle??c.open],region,{stage:'agelessBattle',hero:id,immortal:god?.id??null,opponent:rival?.id??null,won:win,region});
    h.deeds?.push({y:S.year,kind:'catastrophe-stand'});
    if(win) h.fame=(h.fame||0)+0.8;
    else {
      h.scars=(h.scars||0)+1;
      if(rng.chance(clamp(0.035+(enemyPower-p)/950,0.035,0.13))) recordBattleDeath(S,c,h,k,who,region);
    }
  }
}

function exposure(c,t) {
  const r=G.P.regions[t.region];
  if (c.sanctuaries.includes(t.id)) return 0.045;
  return clamp((G.P.landmassOf[r.id]===c.focusLand ? 0.23 : 0.10) +
    (r.coast ? 0.10 : 0) + (t.hunger || 0) * 0.12 + Math.max(0, 120-distance(r,G.P.regions[c.center]))/950,
    0.07,0.46);
}

// 전조와 재건기를 제외하고, 실제 피해권 안에 있는 수도만 해당한다.
export function catastropheHeroOpening(n) {
  const S=G.S, c=S.catastrophe, t=S.towns[n.capital];
  if (c?.stage!=='absence' || S.year-c.openYear >= Math.min(c.duration??8,40) || !t || t.ruined!=null || t.nation!==n.id) return null;
  const center=G.P.regions[c.center], region=G.P.regions[t.region];
  return center && region && distance(region,center)<135 && exposure(c,t)>=0.16 ? c : null;
}

function join(S,c) {
  const gods=Object.keys(c.imms).map(id=>S.imms[id]).filter(fighting);
  const candidates=S.heroes.filter(ready).filter(h=> {
    const r=G.townAtRegion[at(h.x,h.y)], t=S.towns[r];
    return t && exposure(c,t) >= 0.16 && c.sides[h.id]==null;
  }).sort((a,b)=> (b.fame||0)-(a.fame||0) || a.id-b.id);
  for (const h of candidates.slice(0, Math.max(0, 18-Object.keys(c.sides).filter(id=>S.heroes[id]?.alive).length))) {
    const t=S.towns[G.townAtRegion[at(h.x,h.y)]], n=S.nations[h.nation];
    const v=h.moral || {}, s=h.stats, faith=S.faiths[n?.faith]?.deity;
    const god=gods.slice().sort((a,b)=> ((b.id===faith?70:0) -(a.id===faith?70:0))+
      (Math.abs((a.moral||0)-(v.mercy||0))-Math.abs((b.moral||0)-(v.mercy||0)))*15 || a.id-b.id)[0];
    const side=god && (god.id===faith || ((v.honor||0)<0.1 && s.amb>=8)) ? 'allies' :
      (v.mercy||0)>=0.05 || (v.honor||0)>=0.25 ? 'resistance' : 'league';
    const kind=side==='allies'?'divine:'+god.id:side==='league'?'league:'+t.nation:side;
    const reason=side==='allies' ? `${R.i(god)}의 편에 섰다` : side==='resistance' ?
      '불멸자에게 고을의 운명을 맡기지 않겠다고 선언했다' : '자신이 지킬 피난민을 모아 독자 깃발을 들었다';
    const entry=write(c,'hero',`${R.t(t)}에서 ${J(R.h(h),'이')} ${reason}.`,c.open,t.region,{stage:'join',hero:h.id,side,patron:side==='allies'?god.id:null});
    c.sides[h.id]={kind,side,entry,acts:0};
  }
}

function battles(S,c,rng) {
  const actors=Object.keys(c.imms).map(id=>S.imms[id]).filter(i=>fighting(i)&&i.catastropheRoot===c.root);
  const pairs=[];
  for (const a of actors) for (const b of actors) if (a.id < b.id && enemies(a,b)<=-30) pairs.push([a,b]);
  const front=G.P.regions[c.center];
  const roster=S.heroes.filter(h=>ready(h) && c.sides[h.id] && distance(h,front) < 135);
  const actual=new Map(roster.map(h=>[h.id,divineHeroPower(h,G.hooks.heroItemDuel?.(h) ?? 0)]));
  const force=kind=>roster.filter(h=>c.sides[h.id].kind===kind).reduce((n,h)=>n+actual.get(h.id)*0.32,0);
  const pair=rng.wpick(pairs,([a,b])=> (a.id===c.previousPair?.[0] && b.id===c.previousPair?.[1] ? 0.35 : 1) * -enemies(a,b));
  let cause=c.lastBattle ?? c.open;
  c.rightOfWay=null;
  if (pair) {
    const [a,b]=pair, pa=divineCombat(a)+force('divine:'+a.id)+rng.range(-9,9), pb=divineCombat(b)+force('divine:'+b.id)+rng.range(-9,9);
    const w=pa>=pb?a:b, l=w===a?b:a;
    const supporters=roster.filter(h=>c.sides[h.id].kind==='divine:'+a.id||c.sides[h.id].kind==='divine:'+b.id).slice(0,6);
    const support=supporters.length ? ' 그날 신격과 함께 싸운 이들은 ' + supporters.map(R.h).join(', ') + '였다.' : '';
    cause=c.lastDivine=c.lastBattle=write(c,'god',`${J(R.i(a),'과')} ${J(R.i(b),'이')} 맞붙었다. ${J(R.i(w),'이')} 전장을 차지했고 ${J(R.i(l),'은')} 물러섰다.${support}`,cause,c.center,{stage:'divineBattle',winner:w.id,loser:l.id,supporters:supporters.map(h=>h.id)});
    c.previousPair=[a.id,b.id]; c.imms[w.id].wins=(c.imms[w.id].wins||0)+1;
    if ((c.imms[l.id].hurt||0)<2 && rng.chance(0.38)) {
      c.imms[l.id].hurt=(c.imms[l.id].hurt||0)+1; const k=S.chron.length;
      woundImm(l,null,rng,'재앙의 격전에서',cause);
      if(S.chron.length>k) c.entries.push(k);
    }
    for (const h of supporters) h.fame=(h.fame||0)+0.4;
  }
  const rivals=roster.filter(h=>c.sides[h.id].side!=='allies');
  const sides=[...new Set(roster.map(h=>c.sides[h.id].kind))];
  if (sides.length > 1) {
    const a=rng.pick(rivals.length?rivals:roster), b=rng.pick(roster.filter(h=>c.sides[h.id].kind!==c.sides[a.id].kind));
    const ar=c.sides[a.id], br=c.sides[b.id];
    const power=h=>actual.get(h.id)+force(c.sides[h.id].kind)+rng.range(-10,10);
    const w=power(a)>=power(b)?a:b, l=w===a?b:a;
    cause=write(c,'hero',`${J(R.h(a),'과')} ${J(R.h(b),'이')} 피난길의 통행권을 두고 서로 다른 깃발 아래 맞섰다. ${J(R.h(w),'이')} 길목을 차지했다.`,[cause,ar.entry,br.entry],c.center,{stage:'heroBattle',winner:w.id,loser:l.id});
    c.rightOfWay=w.id;
    for (const h of [w,l]) h.deeds?.push({y:S.year,kind:'catastrophe-stand'});
    w.fame=(w.fame||0)+0.9; l.scars=(l.scars||0)+1;
    if (rng.chance(0.035)) {
      if(c.mortals?.[l.id]!=null) recordBattleDeath(S,c,l,cause,R.h(w),c.center);
      else G.hooks.heroDies?.(l,`피난길에서 ${R.h(w)}와 맞서다 목숨을 잃었다`);
    }
  }
  const resistors=rivals.filter(h=>h.alive&&c.sides[h.id].side==='resistance');
  if (resistors.length && actors.length) {
    const h=resistors.sort((a,b)=>actual.get(b.id)-actual.get(a.id)||a.id-b.id)[0], side=c.sides[h.id];
    {
      const i=pair?.[0] ?? actors[0], hp=actual.get(h.id)+force(side.kind), ip=divineCombat(i);
      const win=hp+rng.range(-8,22)>=ip;
      const k=write(c,'hero',`${J(R.h(h),'이')} 피난길을 가로막은 ${R.i(i)}에 맞섰다. ${win?'동료들과 함께 그를 피난길에서 물러나게 했다.':'불멸자의 힘에 밀려 물러났다.'}`,[cause,side.entry],c.center,{stage:'defiance',hero:h.id,immortal:i.id,won:win});
      h.deeds?.push({y:S.year,kind:'catastrophe-stand'});
      if (win) { c.rightOfWay=h.id; h.fame=(h.fame||0)+1.1; }
      else if(rng.chance(0.03)) {
        if(c.mortals?.[h.id]!=null) recordBattleDeath(S,c,h,k,R.i(i),c.center);
        else G.hooks.heroDies?.(h,`${R.i(i)}에 맞서다 목숨을 잃었다`);
      }
      cause=k;
    }
  }
  return cause;
}

function refuge(S,c,t,live) {
  return live.filter(d=>d!==t && !c.sink.includes(d.region) && d.sp===t.sp &&
      (d.nation===t.nation || (!S.nations[t.nation].wars.includes(d.nation) && (S.nations[d.nation].rel[t.nation]??0)>=-25)) &&
      distance(d,t)<175)
    .sort((a,b)=>(distance(a,t)+exposure(c,a)*80)-(distance(b,t)+exposure(c,b)*80)||a.id-b.id)[0];
}
function rescue(S,c,t,live,h,cause) {
  const d=refuge(S,c,t,live); if (!d) return null;
  const n=S.nations[t.nation], receiver=S.nations[d.nation];
  const available=Math.max(0,capacity(d,receiver)*1.25-d.pop);
  const saved=Math.max(0,Math.floor(Math.min(t.pop*(h && c.rightOfWay===h.id?0.55:h?0.38:0.15),available)));
  if (saved < 6) return null;
  t.pop-=saved; d.pop+=saved;
  const skill=h?.stats.wis ?? 0;
  const key=skill>=7 ? n.tech.filter(k=>TECH[k].tier>=2 && !(c.savedTech?.[receiver.id]||[]).includes(k) &&
    (TECH[k].req||[]).every(r=>receiver.tech.includes(r))).sort((a,b)=>TECH[b].tier-TECH[a].tier)[0] : null;
  const archive=key ? ` 그들과 함께 「${TECH[key].name}」을 익힌 장인과 기록도 건너갔다.` : '';
  const k=write(c,'hero',`${h?J(R.h(h),'이')+' 이끈 ':''}${R.t(t)} 피난민 ${saved.toLocaleString('ko-KR')}명이 ${R.t(d)}에 닿았다.${archive}`,h?[cause,c.sides[h.id]?.entry]:cause,t.region,
    {stage:'flight',from:t.id,to:d.id,hero:h?.id??null,saved,key});
  if (h) { c.sides[h.id].acts++; h.fame=(h.fame||0)+0.8; h.deeds?.push({y:S.year,kind:'catastrophe-rescue'}); h.x=d.x; h.y=d.y; }
  if (key) {
    c.savedTech??={}; (c.savedTech[receiver.id]??=[]).push(key);
    (c.archive??=[]).push({nation:receiver.id,town:d.id,key,entry:k});
  }
  c.lastFlight=k;
  return k;
}

function winter(S,c,cause) {
  const sample=towns(S), changes=[];
  for (const t of sample) {
    const pressure=exposure(c,t), n=S.nations[t.nation], protection=t.walls?0.03:0;
    const lost=Math.min(t.pop-8,Math.round(t.pop*Math.max(0.01,pressure-protection)));
    if (lost<=0) continue;
    c.losses[n.id]??={before:n.towns.length,pop:n.towns.reduce((sum,id)=>sum+S.towns[id].pop,0),lost:0,ruined:0};
    // 사람을 이동시키는 피난과, 피난하지 못해 줄어든 인구는 별개다.
    t.pop-=lost; t.hunger=clamp((t.hunger||0)*0.6+pressure,0,1);
    c.losses[n.id].lost+=lost;
    if(pressure>=0.22) { c.townStarts??={}; c.townStarts[t.id]??=t.pop+lost; }
    changes.push({t,lost,pressure});
  }
  const k=write(c,'nature',`재가 두 해를 가렸다. ${changes.length}곳에서 수확과 인구가 줄었고, 바닷길을 잃은 고을은 굶주림에서 벗어나지 못했다.`,cause,c.center,{stage:'ash',towns:changes.length,
    regions:changes.filter(({pressure})=>pressure>=0.20).map(({t})=>t.region)});
  for (const n of nations(S)) if (c.losses[n.id]) { n.stability=Math.max(0.02,n.stability-0.035); n.research*=0.85; }
  return k;
}

function relief(S,c,cause) {
  const live=towns(S);
  // 큰 길목을 얻었다고 적힌 영웅은 그해 실제로 더 많은 피난민을 이끌 기회를 얻는다.
  const candidates=Object.keys(c.sides).map(id=>S.heroes[id]).filter(ready)
    .sort((a,b)=>Number(b.id===c.rightOfWay)-Number(a.id===c.rightOfWay)||a.id-b.id);
  const helped=new Set();
  for(const h of candidates) {
    if(c.sides[h.id].acts>=2)continue;
    const t=S.towns[G.townAtRegion[at(h.x,h.y)]];
    if(!t||helped.has(t.id)||t.hunger<0.20||exposure(c,t)<0.21)continue;
    if(rescue(S,c,t,live,h,cause)!=null) helped.add(t.id);
    if(helped.size>=4)break;
  }
}

function abandoned(S,c,cause) {
  let changed=false;
  for(const t of towns(S)) {
    const start=c.townStarts?.[t.id], n=S.nations[t.nation], d=c.losses[n.id];
    if(!start || !d || c.sanctuaries.includes(t.id) || t.pop>=Math.max(28,start*0.17) ||
        n.stability>0.34 || t.hunger<0.22) continue;
    // 아주 적은 잔류민이 남은 곳만 버린다. 피난처에 자리가 있어야 실제로 옮긴다.
    const dest=refuge(S,c,t,towns(S));
    if (!dest || capacity(dest,S.nations[dest.nation])*1.25-dest.pop<t.pop) continue;
    const remaining=Math.max(1,Math.round(t.pop)); dest.pop+=t.pop;
    const k=write(c,'civ',`${R.n(n)}의 ${R.t(t)}에서 마지막 주민 ${remaining.toLocaleString('ko-KR')}명이 식량이 남은 ${R.t(dest)}로 옮겨 갔다. 빈 고을은 버려졌다.`,cause,t.region,{stage:'abandoned',town:t.id,to:dest.id,saved:remaining});
    t.ruinWhy='재의 기근을 버티지 못해 마지막 주민이 떠났다';
    d.ruined++;
    if(n.towns.length===1){
      d.lostTech=n.tech.filter(k=>TECH[k].tier>0); n.tech=n.tech.filter(k=>TECH[k].tier===0); d.fallCause=k;
    }
    const startAt=S.chron.length;
    ruinTown(t,t.ruinWhy,{quiet:true,cause:k,fallText:`마지막 고을을 잃은 ${J(R.n(n),'이')} 잿빛 기근 끝에 무너졌다.`,batch:true});
    const f=S.chron.slice(startAt).findIndex(e=>e.refs.includes('n:'+n.id)&&e.text.includes('잿빛 기근'));
    if(f>=0)c.entries.push(startAt+f);
    changed=true;
  }
  if(changed)rebuildCivIndex();
}

function rupture(S,c,cause) {
  const P=G.P, marked=new Set(c.sink), live=towns(S);
  const loss=live.filter(t=>marked.has(t.region));
  const originalLand=P.features[P.landmassOf[c.center]], vanishes=originalLand?.type==='island' && originalLand.regions.every(id=>marked.has(id));
  const why=c.lastDivine!=null?'불멸자들이 맞선 뒤':'재와 기근이 겹친 사이';
  const root=write(c,'nature',`${why} ${placeOf(c.center)}의 해안이 꺼졌다. ${vanishes?'섬 하나가 통째로 잠겼다.':'물이 예전 해안선 안으로 밀려들었다.'}${c.rise.length?' 먼바다에는 물 위로 새 땅이 솟았다.':''}`,cause,c.center,{stage:'rupture',sink:c.sink,rise:c.rise});
  for (const t of loss) {
    const n=S.nations[t.nation];
    c.losses[n.id]??={before:n.towns.length,pop:n.towns.reduce((sum,id)=>sum+S.towns[id].pop,0),lost:0,ruined:0};
    const h=S.heroes.filter(h=>ready(h)&&c.sides[h.id]&&distance(h,t)<40)
      .sort((a,b)=> Number(b.id===c.rightOfWay)-Number(a.id===c.rightOfWay) || distance(a,t)-distance(b,t)||a.id-b.id)[0];
    const journey=rescue(S,c,t,live,h,root);
    const d=c.losses[n.id]; d.ruined++; d.lost+=t.pop;
    const end=write(c,'nature',`${R.n(n)}의 ${J(R.t(t),'이')} 바다에 잠겼다.`,journey==null?root:[root,journey],t.region,{stage:'drowned',town:t.id,nation:n.id});
    t.ruinWhy='대재앙 때 바다 아래 잠겼다';
    // 기존 멸망·수도 이전·조약 해체를 사용하되 전쟁 피해로 기록하지 않는다.
    const last=n.towns.length===1;
    if (last) {
      d.gone=true;
      // 망국 피난대가 모든 기술을 원래대로 물려받지 못한다.
      const removed=n.tech.filter(k=>TECH[k].tier>0); n.tech=n.tech.filter(k=>TECH[k].tier===0);
      d.lostTech=removed; d.fallCause=end;
    }
    const start=S.chron.length;
    ruinTown(t,`${J(R.t(t),'이')} 바다에 잠겼다.`,{quiet:true, cause:end, fallText:`마지막 고을을 바다에 잃자 ${J(R.n(n),'이')} 무너졌다.`,batch:true});
    if (last) {
        const f=S.chron.slice(start).findIndex(e=>e.refs.includes('n:'+n.id) && e.text.includes('마지막 고을'));
      if (f>=0) c.entries.push(start+f);
    }
  }
  const edit={type:'tectonic',sink:c.sink.slice(),rise:c.rise.slice()};
  S.edits.push(edit); applyEdit(P,edit);
  rebuildCivIndex(); G.flags.terrain=true;
  // 예전 육로를 따라 잠긴 바다로 걸어가지 않는다. 피해지 근처의 사람을 실제 육상으로 물린다.
  const safe=P.regions.filter(r=>r.land);
  const nearest=(x,y)=>safe.reduce((p,r)=>!p||distance({x,y},r)<distance({x,y},p)?r:p,null);
  for (const u of S.units) {
    if (u.done) continue;
    const target=S.towns[u.target ?? u.town];
    if (!(u.path || []).slice(u.pi ?? 0).some(id=>marked.has(id)) && !(target?.ruined!=null && target.ruined===S.year) &&
        !marked.has(at(u.x,u.y))) continue;
    u.done=true;
    const h=S.heroes[u.hero]; if (h?.unit===u.id) h.unit=null; if (h?.leading===u.id) h.leading=null;
    if (u.type==='migrants'&&S.heroes[u.founder]?.unit===u.id) S.heroes[u.founder].unit=null;
    if (u.type==='migrants'||u.type==='army') {
      const from=S.towns[u.from], country=S.nations[u.nation];
      const dest=from?.ruined==null&&from?.nation===u.nation?from:S.towns[country?.capital];
      if (dest && dest.ruined==null && dest.nation===u.nation) dest.pop+=u.size;
    }
  }
  for (const h of S.heroes) if (h.alive && marked.has(at(h.x,h.y))) {
    const r=nearest(h.x,h.y); if (r) { h.x=r.x; h.y=r.y; }
  }
  for(const b of S.beasts) if(b.alive && marked.has(at(b.x,b.y)) && !b.sea && b.type!=='sea') {
    const r=nearest(b.x,b.y); if(r) { b.x=r.x; b.y=r.y; }
  }
  c.rupture=root; return root;
}

function loseKnowledge(S,c,cause) {
  // 모든 나라의 손실을 먼저 반영하고 남은 전승을 모은 뒤, 정말 사라진 기술만 세계 상실로 기록.
  const lost=[];
  for (const n of nations(S)) {
    const d=c.losses[n.id]; if(!d || !d.pop) continue;
    const from=techTier(n), ratio=d.lost/d.pop;
    if(from<1 || ratio<0.35) continue;
    const ceiling=ratio>=0.76 && (d.ruined>0 || n.stability<0.30) ? 0 : ratio>=0.56 ? Math.max(0,from-2) : Math.max(0,from-1);
    const gone=n.tech.filter(k=>TECH[k].tier>ceiling);
    if(!gone.length) continue;
    n.tech=n.tech.filter(k=>TECH[k].tier<=ceiling);
    n.research=0; n.techRun=0; delete n.techDamage;
    const k=write(c,'civ',`${J(R.n(n),'이')} 공방과 전승의 터전을 잃고 ${eraName(from)}에서 ${eraName(techTier(n))} 단계로 물러났다.`,cause,S.towns[n.capital]?.region,{stage:'techLoss',nation:n.id,from,to:techTier(n),removed:gone});
    n.techCollapse={kind:'catastrophe',root:c.root,entry:k,year:S.year,from,to:techTier(n),milestone:techTier(n),until:S.year+(ceiling===0?12:6)};
    for(const tech of gone) lost.push([tech,k]);
  }
  for(const d of Object.values(c.losses)) for(const tech of d.lostTech||[]) lost.push([tech,d.fallCause]);
  for(const a of c.archive||[]) {
    const n=S.nations[a.nation], t=S.towns[a.town]; if(!n || n.fallen!=null || t?.ruined!=null || t?.nation!==n.id) continue;
    if(n.tech.includes(a.key)) continue;
    // 장인이 가져온 기술과, 그 기술을 실제로 쓰는 기반을 구별한다.
    if(!(TECH[a.key].req||[]).every(k=>n.tech.includes(k))) continue;
    n.tech.push(a.key);
    if(S.lostTech?.[a.key]) delete S.lostTech[a.key];
    write(c,'civ',`${J(R.n(n),'이')} 피난 온 장인에게서 「${TECH[a.key].name}」을 이어받았다.`,[a.entry,cause],t.region,{stage:'techSaved',nation:n.id,key:a.key});
  }
  for(const [tech,k] of lost) checkLost(tech,k);
}

function traceSettlement(S,c) {
  if(c.rupture==null || c.firstSettlement!=null || !c.rise.length)return;
  const t=towns(S).filter(t=>c.rise.includes(t.region)&&t.founded>S.chron[c.rupture].y)
    .sort((a,b)=>a.founded-b.founded||a.id-b.id)[0];
  if(!t)return;
  const built=(G.idx?.['t:'+t.id]??[]).find(k=>S.chron[k].y===t.founded&&S.chron[k].cat==='civ');
  c.firstSettlement=write(c,'civ',`${R.n(S.nations[t.nation])}의 사람들이 재앙 뒤 솟은 땅에 ${J(R.t(t),'을')} 세워 살아가고 있다.`,
    [c.rupture,built],t.region,{stage:'settlement',town:t.id});
}
function close(S,c) {
  c.stage='over'; S.creator.averted=false; S.creator.acts=(S.creator.acts||0)+1;
  const aftermath=c.rupture!=null ? '재가 걷혔어도 바뀐 해안선은 되돌아가지 않았다.' : '재가 걷혔어도 지난 기근의 피해는 사라지지 않았다.';
  const cause=write(c,'god',`${J(R.o(),'이')} 다시 세계를 주시했다. 불멸자의 싸움이 세상을 무너뜨려서는 안 된다는 규칙이 돌아왔다. ${aftermath}`,
    [c.open,c.lastBattle,c.rupture,c.rebuilding,c.firstSettlement],c.center,{stage:'return',source:c.source??'sky'});
  const plans=[];
  for (const [id,old] of Object.entries(c.imms)) {
    const i=S.imms[id]; if(i.catastropheRoot!==c.root) continue;
    delete i.catastropheRoot;
    if(!fighting(i))continue;
    if(old.state==='sealed' || (old.wins||0)>=3) {
      beginImmRetreat(i); i.state='sealed'; i.errand=null;
      i.sealedBy=old.state==='sealed'?old.by:'creator'; i.sealTerm=old.state==='sealed'?old.term:100;
      i.sealed=old.state==='sealed' ? (old.sealed ?? c.openYear)+(S.year-c.openYear) : S.year;
      write(c,'god',`${J(R.i(i),'의')} 봉인이 다시 닫혔다.`,cause,coordinates(i)?.id,{stage:'rebound',immortal:i.id});
    } else if(old.state==='withdrawn') {
      // 창조주가 돌아와도 이전에 은거하던 이들이 같은 해에 함께 사라지지는 않는다.
      const wounds=activeImmWounds(i,S.year).length;
      const own=new RNG(hashStr('catastrophe-retreat|'+S.seed+'|'+c.root+'|'+i.id));
      const linger=({early:3,long:15,ages:26})[i.linger]??10;
      const delay=Math.max(2,linger+own.int(2,18)-Math.min(12,wounds*4));
      plans.push({i,delay,wounds});
    } else { i.state=old.state; i.errand=old.errand; }
  }
  let due=S.year;
  for(const {i,delay,wounds} of plans.sort((a,b)=>a.delay-b.delay||a.i.id-b.i.id)) {
    due=Math.max(due+1,S.year+delay);
    const entry=write(c,'god',`${J(R.i(i),'은')} 아직 세상을 떠나지 않았다. ${wounds?'상처를 안고도 곧바로 사라지는 대신, 스스로 물러날 때를 정했다.':'남은 일을 돌아본 뒤 제 뜻으로 물러나기로 했다.'}`,
      cause,coordinates(i)?.id,{stage:'retreatIntent',immortal:i.id});
    i.catastropheRetreat={root:c.root,due,entry};
  }
  for(const id of Object.keys(c.mortals??{})) {
    const h=S.heroes[id];
    if(h?.catastropheMuster===c.root) delete h.catastropheMuster;
  }
  S.catastropheAfter=S.year+cooldown;
  catastropheSaga(NAME,c);
  const stages=c.entries.map(k=>S.chron[k]?.catastrophe?.stage);
  const count=stage=>stages.filter(x=>x===stage).length;
  const fallen=Object.keys(c.losses).filter(id=>S.nations[id]?.fallen!=null && S.nations[id].fallen>=c.openYear && c.losses[id].fallCause!=null).length;
  const refugeFacts=[];
  if(count('drowned')) refugeFacts.push(`침몰한 고을 ${count('drowned')}곳`);
  if(fallen) refugeFacts.push(`재앙으로 멸망한 나라 ${fallen}곳`);
  if(count('techLoss')) refugeFacts.push(`기술이 퇴보한 나라 ${count('techLoss')}곳`);
  S.chron[cause].catastrophe.notice=[
    `창조주가 시선을 거둔 지 ${S.year-c.openYear}년이 지나 외면기가 끝났다.`,
    count('rebound') || count('retreat') ? `다시 봉인된 불멸자 ${count('rebound')}명, 은거로 돌아간 불멸자 ${count('retreat')}명.` : null,
    refugeFacts.length ? refugeFacts.join(' · ') + '. 피해는 되돌리지 않는다.' : null,
  ].filter(Boolean);
  S.chron[cause].catastrophe.impact=catastropheImpact(S,c);
  S.lastCatastrophe={root:c.root,year:S.year,entry:cause,source:c.source??'sky'};
  delete S.catastrophe;
  G.ui?.onCreatorTurn?.(cause);
}

function individualRetreats(S) {
  if(S.lastCatastropheRetreatYear===S.year) return;
  const due=S.imms.filter(i=>i.catastropheRetreat?.due<=S.year)
    .sort((a,b)=>a.catastropheRetreat.due-b.catastropheRetreat.due||a.id-b.id);
  for(const im of due) {
    const plan=im.catastropheRetreat;
    // 이미 봉인되거나 스스로 자취를 감춘 경우만 대기에서 뺀다. 남은 사명은 마칠 때까지 기다린다.
    if(!fighting(im)) { delete im.catastropheRetreat; continue; }
    if(im.errand || im.catastropheRoot!=null) continue;
    delete im.catastropheRetreat;
    beginImmRetreat(im); im.hidingSince=im.fell!=null?S.year:null;
    write({root:plan.root},'god',`${J(R.i(im),'이')} 남은 일을 마친 뒤 홀로 은거처로 물러났다.`,
      plan.entry,coordinates(im)?.id,{stage:'retreat',immortal:im.id},false);
    S.lastCatastropheRetreatYear=S.year;
    break;
  }
}

// 자기만의 난수를 해마다 다시 만들므로 아무 일도 없는 해에는 기존 세계의 난수열을 바꾸지 않는다.
export function catastropheYear() {
  const S=G.S;
  if(S.era!=='mortal') return;
  individualRetreats(S);
  if(S.catastrophesEnabled===false && !S.catastrophe) return;
  const rng=new RNG(hashStr('catastrophe|'+S.seed+'|'+S.year)), c=S.catastrophe;
  if(!c) { warn(S,rng); return; }
  if(c.lastYear===S.year)return;
  c.lastYear=S.year;
  if(c.stage==='omen') { if(yearOf(c)>=2) open(S,c,rng); return; }
  const elapsed=S.year-c.openYear;
  // 이미 8년 외면기로 시작한 옛 저장은 당시에 약속된 기간대로 마친다.
  if(elapsed>=(c.duration??8)) { close(S,c); return; }
  if(c.duration==null) {
    join(S,c);
    const cause=battles(S,c,rng), ash=winter(S,c,cause);
    if(elapsed>=3&&c.rupture==null&&c.lastDivine!=null) rupture(S,c,[c.lastDivine,ash]);
    if(elapsed>=4) relief(S,c,ash);
    if(elapsed===7) { abandoned(S,c,ash); loseKnowledge(S,c,[c.rupture,ash]); }
    if([3,7].includes(elapsed))catastropheBeastsYear(S,c);
    return;
  }
  let cause=c.lastBattle??c.open;
  if(elapsed<38&&earlyClashes.has(elapsed)) {
    join(S,c); cause=battles(S,c,rng);
    if([3,9,16,24,36].includes(elapsed)) agelessClashes(S,c);
  }
  if(ashYears.has(elapsed)) c.lastAsh=winter(S,c,cause);
  if(elapsed===8&&c.sink.length&&(c.lastDivine!=null||c.source==='people')) rupture(S,c,[c.lastDivine,c.lastAsh,c.open]);
  if([3,7,12,17,24,32,37].includes(elapsed))catastropheBeastsYear(S,c);
  if([5,10,13,17,23,30,37].includes(elapsed)) { join(S,c); relief(S,c,[c.lastAsh,c.rupture,cause]); }
  if(elapsed===12) c.mid=write(c,'civ','재가 옅어졌지만 성읍과 권력은 예전 자리에 그대로 있지 않았다. 피난길과 남은 터전을 두고 맞서는 이들이 있었다.',[c.lastAsh,c.rupture,c.open],c.center,{stage:'fracture'});
  if(elapsed===13) { abandoned(S,c,c.mid); loseKnowledge(S,c,[c.rupture,c.lastAsh,c.mid]); }
  if(elapsed===40) c.rebuilding=write(c,'civ',`${c.lastBattle!=null?'재앙의 큰 격전이 잦아들었다.':'재앙의 가장 거센 시기가 지났다.'} 창조주는 아직 돌아오지 않았다. 남은 이들은 이제 자기 힘으로 다시 터전을 일굴 수 있었다.`,
    [c.lastBattle,c.lastFlight,c.mid??c.open],c.center,{stage:'rebuilding'});
  if(elapsed>=40&&elapsed%5===0) traceSettlement(S,c);
}
