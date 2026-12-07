// 외면기에 깨어나는 것은 이미 살던 괴수다. 드래곤·부락·타락자의 화신은 각자의 규칙을 쓴다.
import { G } from './state.js';
import { RNG, hashStr, clamp } from './rng.js';
import { J, R, log, locR, placeOf } from './chron.js';
import { bfs, spellPow, wrapDx } from './civ.js';
import { divineCombat, divineHeroPower } from './immortalCombat.js';
import { woundImm } from './bonds.js';
import { relicFromBeast } from './relics.js';
import { fail, fulfill } from './mystic.js';
import { divineSite } from './dragons.js';

const active = i => ['active','aiding','fallen'].includes(i?.state);
const dist = (a,b) => Math.hypot(wrapDx(a.x-b.x),a.y-b.y);
const age = (S,h) => S.year-h.born;
const number = n => n.toLocaleString('ko-KR');
const safeTown = (S,id) => {
  const t=S.towns[id];
  return t?.ruined==null && t?.pop>0 && S.nations[t.nation] && S.nations[t.nation].fallen==null ? t : null;
};
const move = (b,r) => { b.x=r.x; b.y=r.y; b.region=r.id; };
const trace = (c,b,stage,text,region,cause,more={}) => {
  const k=G.S.chron.length;
  const e=log(stage==='beastRaid'?'war':stage==='beastClash'?'god':'nature',3,text,locR(region),cause);
  e.catastrophe={root:c.root,stage,beast:b.id,region,...more};
  c.entries.push(k);
  return k;
};
const kill = (S,b,h) => { b.alive=false; b.died=S.year; if(h)b.killer=h.id; };

function clash(S,c,b,im,region,cause,rng){
  const bp=Math.max(1,b.power), ip=divineCombat(im);
  const won=bp+rng.range(2,27)>ip+rng.range(-4,6);
  const killed=!won && rng.chance(clamp((ip-bp)/180,.04,.42));
  const wounded=won || (!killed && rng.chance(clamp((bp/ip-.70)*.12,0,.08)));
  const outcome=won?'괴수가 길목을 지켜 내고 불멸자를 물러서게 했다.':killed?'불멸자가 끝내 그 괴수를 쓰러뜨렸다.':'불멸자의 힘에 밀린 괴수는 물러났다.';
  const line=J(R.b(b),'이')+' 제 터전 가까이 온 '+J(R.i(im),'에게')+' 맞섰다. '+outcome;
  const k=trace(c,b,'beastClash',line,region,cause,{immortal:im.id,won,killed,wounded});
  if(wounded)woundImm(im,null,rng,J(R.b(b),'에게')+' 맞서다가',k);
  if(killed)kill(S,b);

  return k;
}

function raid(S,c,b,t,cause,rng){
  const n=S.nations[t.nation];
  const ally=S.heroes.filter(h=>h.alive&&!h.away&&!h.ctrl&&!h.unit&&h.nation===n.id&&
    age(S,h)>=h.adult&&dist(t,h)<13).sort((a,z)=>brawlPower(z)-brawlPower(a)||a.id-z.id)[0];
  const ward=spellPow(n,'ward');
  const def=3.5*Math.log2(1+t.pop/110)*(t.walls?1.43:1)+ward*2.5+(ally?brawlPower(ally)*.63:0);
  const bp=Math.max(1,b.power);
  const repelled=def+rng.range(-4,9)>=bp+rng.range(-2,9);
  const killed=repelled&&rng.chance(clamp((def-bp)/70,.035,.33));
  const loss=repelled?0:Math.max(0,Math.min(Math.floor(t.pop)-8,Math.round(t.pop*rng.range(.03,.105))));
  if(loss){
    t.pop-=loss; n.pop=Math.max(0,n.pop-loss); b.kills=(b.kills||0)+1;
    c.beastPopLoss=(c.beastPopLoss||0)+loss;
  }
  b.lastRaid={n:n.id,y:S.year};

  const defender=ally?J(R.h(ally),'이')+' 지키던 ': '';
  const result=repelled?(killed?'괴수는 성벽 앞에서 쓰러졌다.':'수비를 넘지 못한 괴수가 물러나면서 인명 피해는 없었다.')
    : loss?number(loss)+'명이 목숨을 잃었고 괴수는 물러났다.':'괴수는 인명 피해를 내지 못하고 물러났다.';
  const line=J(R.b(b),'이')+' '+defender+J(R.t(t),'을')+' 덮쳤다. '+result;
  const k=trace(c,b,'beastRaid',line,t.region,cause,{town:t.id,nation:n.id,hero:ally?.id??null,loss,repelled,killed});
  if(killed){
    kill(S,b,ally);
    if(ally){
      ally.fame+=3;
      ally.deeds?.push({y:S.year,kind:'catastrophe-stand'});
      relicFromBeast(ally,b,rng);
    }
  }else if(repelled&&ally){
    ally.fame=(ally.fame||0)+1;
    ally.deeds?.push({y:S.year,kind:'catastrophe-stand'});
  }
  return k;
}
const brawlPower=h=>divineHeroPower(h,G.hooks.heroItemDuel?.(h)??0);

export function catastropheBeastsYear(S,c){
  if(c.stage!=='absence'||!S.beasts?.length||c.beastYear===S.year)return;
  c.beastYear=S.year;
  const P=G.P, center=P.regions[c.center], elapsed=S.year-c.openYear;
  if(!center||elapsed<0||elapsed>=Math.min(c.duration??8,40))return;
  const altered=new Set(c.rupture!=null?c.sink:[]);
  const busy=new Set(S.units.filter(u=>u.type==='beast'&&!u.done).map(u=>u.beast));
  const deities=Object.entries(c.imms??{}).map(([id,prior])=>{
    const i=S.imms[id], r=i?divineSite(S,i):null;
    return {i,r,prior};
  }).filter(v=>active(v.i)&&v.r && v.i.catastropheRoot===c.root);
  const currentAsh=Number.isInteger(c.lastAsh)?c.lastAsh:null;
  const candidates=S.beasts.flatMap(b=>{
    if(!b.alive||b.fallenImm!=null||busy.has(b.id))return [];
    const home=P.regions[b.lair??b.region], here=P.regions[b.region];
    if(!home||!here)return [];
    const displaced=!b.sea&&(!here.land||altered.has(home.id))&&!c.beastMarks?.[b.id]?.displaced;
    const close=dist(here,center)<95;
    const maker=deities.find(v=>b.creator?.t==='i'&&b.creator.id===v.i.id&&dist(v.r,here)<38);
    const foes=deities.filter(v=>v.i!==maker?.i&&dist(v.r,here)<25);
    const prior=c.beastMarks?.[b.id];
    if((prior?.turns??0)>=2&&!displaced || prior?.year!=null&&S.year-prior.year<8&&!displaced)return [];
    const ash=close && currentAsh!=null;
    const freed=maker && ['withdrawn','sealed'].includes(maker.prior.state);
    if(!(displaced||foes.length&&close||ash||freed))return [];
    if(b.dormant&&!displaced&&!freed&&!ash)return [];
    return [{b,home,here,displaced,close,maker,foes,free:!!freed,ash}];
  }).sort((a,z)=>Number(z.displaced)-Number(a.displaced)||Number(z.free)-Number(a.free)||a.b.id-z.b.id);
  let actions=0;
  for(const it of candidates){
    if(actions>=4)break;
    const {b,home,displaced,maker,foes,free,ash}=it;
    const rng=new RNG(hashStr('catastrophe-beast|'+S.seed+'|'+c.root+'|'+S.year+'|'+b.id));
    if(!displaced&&!rng.chance(b.dormant?.58:.47))continue;
    let here=it.here;
    const marks=c.beastMarks??=(Object.create(null));
    const mark=marks[b.id]??={turns:0};
    let cause=displaced?c.rupture:free?maker.prior.entry:ash?currentAsh:c.lastDivine??c.open;
    cause??=c.open;
    let touched=false;
    if(displaced){
      const shore=P.regions.filter(r=>r.land && dist(r,here)<105).sort((a,z)=>dist(a,here)-dist(z,here)||a.id-z.id)[0];
      if(!shore)continue;
      const location=altered.has(home.id)?home.id:here.id;
      const reason=altered.has(location)?placeOf(location)+'의 옛 터전이 바다에 잠기자':placeOf(location)+'에 땅이 사라지자';
      move(b,shore); if(!home.land)b.lair=shore.id;
      cause=trace(c,b,'beastDisplaced',reason+' '+J(R.b(b),'이')+' '+J(placeOf(shore.id),'으로')+' 피했다.',shore.id,cause,{from:location});
      mark.displaced=true; here=shore; touched=true;
    }
    if(b.dormant){
      b.dormant=false;
      cause=trace(c,b,'beastWake',J(R.b(b),'이')+(free?' 창조주의 외면으로 돌아온 주인의 기척에':' 뒤흔들린 터전에서')+' 오랜 잠을 깼다.',here.id,cause,{immortal:free?maker.i.id:null});
      for(const p of S.props??[]){
        if(p.kind!=='wake'||p.data?.beast!==b.id||p.fulfilled!=null||p.failed!=null)continue;
        if(S.year>=p.data.at)fulfill(p,J(R.b(b),'이')+' 긴 잠에서 깨어났다.');
        else fail(p,J(R.b(b),'이')+' 예언된 해보다 먼저 재앙 속에서 깨어났다.');
      }
      touched=true;
    }
    const rivals=foes.filter(v=>dist(v.r,here)<25 && active(v.i));
    const foe=rng.pick(rivals);
    let towns=[];
    if(!foe||rng.chance(.52)){
      const target=id=>{
        const t=safeTown(S,G.townAtRegion?.[id]);
        return !!t && (!b.sea||P.regions[id].coast);
      };
      const reach=bfs(here.id,b.sea?4:0,3,target,12).found;
      if(target(here.id))reach.unshift(here.id);
      towns=reach.map(id=>safeTown(S,G.townAtRegion[id])).filter(t=>t&&dist(t,here)<52);
    }
    if(towns.length){
      const target=rng.wpick(towns,t=>(1+(t.hunger||0))*Math.max(.18,1-dist(t,here)/70)*(c.sanctuaries?.includes(t.id)?.30:1));
      mark.entry=raid(S,c,b,target,touched?cause:[mark.entry,cause],rng);
      mark.turns++; touched=true;
    }else if(foe){
      const record=[touched?cause:mark.entry,cause,foe.prior.entry].filter(Number.isInteger);
      mark.entry=clash(S,c,b,foe.i,here.id,record,rng);
      mark.turns++; touched=true;
    }
    if(touched){mark.year=S.year;mark.entry??=cause;actions++;}
  }
}
