// 지도 전용: 증거가 있는 사건만 그린다. 판정과 난수에는 손대지 않는다.
export const HAZARDS={
  volcano:{label:'화산',glyph:'▲',color:'#ff986e',rgb:[250,98,56]},
  flood:{label:'대홍수',glyph:'≈',color:'#8ddcff',rgb:[55,159,236]},
  plague:{label:'대역병',glyph:'✚',color:'#e3b4fd',rgb:[164,92,218]},
  winter:{label:'긴 겨울',glyph:'❄',color:'#c9eaff',rgb:[167,221,245]},
  darkhost:{label:'마왕군 침공',glyph:'⚔',color:'#f4bac6',rgb:[216,86,109]},
  ash:{label:'잿빛 기근',glyph:'◇',color:'#f8cc94',rgb:[219,153,78]},
  sank:{label:'침몰한 땅',glyph:'▼',color:'#93d8e5',rgb:[46,151,182]},
  rose:{label:'새로 솟은 땅',glyph:'◆',color:'#b9ed9a',rgb:[118,209,121]},
  eclipse:{label:'창조주의 외면기',glyph:'◉',color:'#ffd2a0',rgb:[226,157,105]},
};
const cache=new WeakMap();
export const showsDisasters=mode=>mode==='disaster'||mode==='politics'||mode==='terrain';
const epochs=new Set(['volcano','flood','plague','winter','darkhost']);
const legacy={
  volcano:/의 땅이 갈라지고 산이 불을 뿜었다/,
  flood:/^하늘이 사십 날 동안 쉬지 않고 울었다/,
  plague:/에서 시작된 「[^」]+」.+온 땅을 휩쓸었다/,
  winter:/^어느 해 여름이 오지 않았다/,
  darkhost:/^오래 잠들었던|마왕군|대군세/,
};
function index(S) {
  let c=cache.get(S);
  if(!c||c.chron!==S.chron||c.cursor>S.chron.length) {
    c={chron:S.chron,cursor:0,events:[],seen:new Set(),history:new Map(),epochCount:-1};
    cache.set(S,c);
  }
  const all=S.epochs||[];
  if(c.epochCount!==all.length) {
    c.history=new Map(all.filter(a=>epochs.has(a.key)).map(a=>[a.start,a]));
    c.epochCount=all.length;
  }
  for(;c.cursor<S.chron.length;c.cursor++) {
    const entry=c.cursor,e=S.chron[entry];
    const old=c.history.get(e.y);
    const item=e.mapEpoch ?? (old && e.cat==='myth' && legacy[old.key]?.test(e.text) && !c.seen.has(e.y) ?
      {key:old.key,end:old.until,regions:[]} : null);
    if(item && epochs.has(item.key)) {
      c.events.push({kind:item.key,year:e.y,end:item.end,x:e.x,y:e.yy,entry,regions:item.regions||[],epoch:true});
      c.seen.add(e.y);
    }
    const shock=e.catastrophe;
    if(shock?.stage==='rupture') {
      if(shock.sink?.length)c.events.push({kind:'sank',year:e.y,entry,regions:shock.sink});
      if(shock.rise?.length)c.events.push({kind:'rose',year:e.y,entry,regions:shock.rise});
    }
    if(shock?.stage==='ash')
      c.events.push({kind:'ash',year:e.y,end:e.y+3,x:e.x,y:e.yy,entry,regions:shock.regions??[]});
  }
  return c;
}
export function disasterMap(S,P) {
  const c=index(S);
  if(c.model&&c.model.stamp===c.cursor&&c.model.year===S.year&&c.planet===P)return c.model;
  const records=[], zones=new Map(), statuses=[];
  const setZone=(event,active)=>{
    for(const rid of event.regions) if(P.regions[rid])zones.set(rid,{...event,active});
  };
  // 과거 지형 변화는 실제로 표시된 영역만 남긴다. 가장 최근 기록이 겹친 자리를 설명한다.
  for(const e of c.events.filter(e=>e.kind==='sank'||e.kind==='rose').slice(-20))setZone(e,false);
  const marks=c.events.filter(e=>e.kind!=='winter'&&e.year<=S.year).slice(-55);
  const lastChange=c.events.findLast(e=>(e.kind==='sank'||e.kind==='rose')&&e.year<=S.year)?.entry;
  for(const e of c.events) if(e.entry===lastChange&&!marks.includes(e)) marks.push(e);
  const savedEpoch=S.epoch;
  for(const e of c.events.filter(e=>e.end>S.year&&e.year<=S.year)) {
    if(e.kind==='winter')statuses.push(e);
    if(e.kind==='volcano'||e.kind==='flood'||e.kind==='plague'||e.kind==='darkhost'||e.kind==='ash') {
      const known=e.regions.length?e.regions : savedEpoch?.key===e.kind&&savedEpoch.start===e.year
        ? savedEpoch.regions??(Number.isInteger(savedEpoch.land)&&savedEpoch.land>=0 ? P.features?.[savedEpoch.land]?.regions??[] : [])
        : [];
      setZone({...e,regions:known},true);
      marks.push({...e,regions:known});
    }
  }
  const active=S.catastrophe;
  if(active?.stage==='absence'&&S.chron[active.open]) {
    const e=S.chron[active.open];
    statuses.push({kind:'eclipse',year:e.y,entry:active.open,rebuilding:active.rebuilding!=null});
  }
  // 한 산에서 여러 번 분화하면 마지막 분화만 지도 기호로 겹치지 않게 남긴다.
  const used=new Set();
  for(const m of marks.slice().reverse()) {
    const p=P.regions[m.regions[0]];
    const x=m.x??p?.x,y=m.y??p?.y;
    if(!Number.isFinite(x)||!Number.isFinite(y))continue;
    const key=m.kind+':'+x+':'+y;
    if(used.has(key))continue;
    used.add(key);
    records.push({...m,x,y,active:m.end>S.year});
  }
  const defaultRecords=records.filter(e=>e.active||e.entry===lastChange);
  const activeZones=new Map([...zones].filter(([,e])=>e.active));
  const keyOf=map=>[...map].map(([id,e])=>id+':'+e.kind+':'+Number(e.active)).join(',');
  c.planet=P; return c.model={stamp:c.cursor,year:S.year,records,zones,statuses,defaultRecords,activeZones,
    layerKey:keyOf(zones),activeKey:keyOf(activeZones)};
}
