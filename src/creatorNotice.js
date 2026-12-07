// 시뮬레이션과 별개인 관측 UI. 기록을 다시 열 때 이전 일시정지 상태를 보존한다.
import { yearText } from './state.js';
import { plain } from './chron.js';
import { dossierFor } from './creatorDossier.js';

export function creatorNoticeData(S, entry) {
  const d=dossierFor(S,entry);
  if(!d) return null;
  const e=S.chron[d.entry], phase=e.catastrophe.stage, returned=phase==='return';
  return {...d,phase,returned,date:yearText(e.y,S),
    title:returned?'창조주가 다시 세계를 주시한다':'창조주가 세계를 외면했다',
    story:plain(e.text),
    details:Array.isArray(e.catastrophe.notice)?e.catastrophe.notice.map(plain):[],
  };
}

const NOTICE_IDLE_MS=30_000;
export function mountCreatorNotice({root,current,pause,resume,journal,isPlaying=()=>false,getSpeed=()=>undefined,timers=globalThis}) {
  const get=id=>root.getElementById(id);
  const dialog=get('creatorNotice'), badge=get('creatorStatus'), report=get('creatorDossier');
  let shown=null, savedFocus=null, restore=false, speed, idleTimer=null, auto=false;
  function stopIdle() {
    if(idleTimer!=null)timers.clearTimeout(idleTimer);
    idleTimer=null;
  }
  function continueTime(){
    if(!shown||!dialog.open)return;
    const previous=speed;
    hide();
    resume(previous);
  }
  function restartIdle(){
    if(!auto||!dialog.open)return;
    stopIdle();
    idleTimer=timers.setTimeout(continueTime,NOTICE_IDLE_MS);
  }
  for(const type of ['pointermove','pointerdown','wheel','keydown','click','input']){
    dialog.addEventListener(type,restartIdle,{capture:true,passive:true});
  }
  function refresh() {const S=current();badge.hidden=!S?.creator?.averted||!creatorNoticeData(S,S?.catastrophe?.open);}
  function hide(restoreTime=false) {
    stopIdle();
    const open=dialog.open, focus=savedFocus, run=open&&restoreTime&&restore, previous=speed;
    savedFocus=null; shown=null; restore=false; auto=false; speed=undefined;
    if(!open)return;
    dialog.close();
    if(focus?.isConnected&&!focus.hidden)focus.focus();
    if(run)resume(previous);
  }
  function node(tag,text,parent,cls) {
    const el=root.createElement(tag); if(text)el.textContent=text; if(cls)el.className=cls; parent.appendChild(el);return el;
  }
  function list(parent,items) {
    const ul=node('ul',null,parent,'dossier-records');
    for(const it of items){
      const li=node('li',null,ul), button=node('button',null,li);
      button.type='button'; button.dataset.dossierJournal=it.entry;
      if(it.date)node('span',it.date,button,'dossier-date');
      node('span',it.text,button);
      if(it.removed?.length)node('small','잃은 기술: '+it.removed.join(' · '),li);
    }
  }
  function section(title) {const s=node('section',null,report);node('h2',title,s);return s;}
  function outcome(data) {
    report.replaceChildren();
    if(data.cause || data.causes.length){
      const s=section('왜 창조주가 외면했나');
      if(data.cause)node('p',data.cause,s);
      if(data.causes.length)list(s,data.causes);
    }
    if(!data.returned)return;
    if(data.start!=null){
      const S=current(), s=section('외면기의 피해');
      const from=yearText(S.chron[data.start].y,S);
      node('p',from+' ~ '+data.date,s,'dossier-range');
      const d=data.impact, f=n=>n.toLocaleString('ko-KR');
      if(d?.before!=null && d.after!=null) {
        const delta=d.after-d.before, sign=delta>0?'+':delta<0?'−':'';
        node('p','세계 정착지 인구 '+f(d.before)+' → '+f(d.after)+'명 ('+sign+f(Math.abs(delta))+'명)',s);
        node('small','전체 기간의 순변화이며 출생·이주 등도 반영돼요.',s);
      }else node('p','외면기 시작·종료 인구 수치는 저장되지 않았어요.',s);
      if(d?.directLoss!=null)node('p','재와 침몰로 직접 줄어든 인구: '+f(d.directLoss)+'명 (피난으로 옮겨 간 사람 제외)',s);
      else node('small','재앙에 따른 직접 인구 감소도 이전 기록에서 확인할 수 없어요.',s);
      if(d?.dragonLoss||d?.beastLoss)node('p','습격으로 직접 줄어든 인구: 드래곤 '+f(d.dragonLoss||0)+'명 · 괴수 '+f(d.beastLoss||0)+'명',s);
      const tech=section('기술이 퇴보한 나라');
      if(data.tech.length)list(tech,data.tech); else node('p','기록된 기술 단계 하락이 없어요.',tech);
      const fallen=section('재앙으로 멸망한 나라');
      if(data.fallen.length)list(fallen,data.fallen); else node('p','기록으로 확인된 멸망이 없어요.',fallen);
    }
    if(data.actions.length){
      const s=section('누가 무슨 일을 했나');
      // 첫 몇 해의 봉인 기록만 노출하지 않고, 격전·피난·재건·후일담에서 실제로 기록된 일을 골라 본다.
      const kinds=[['agelessDeath','heroBattle','divineBattle'],['defiance','agelessBattle'],
        ['flight','abandoned'],['techSaved','settlement'],['retreat','rebound'],['agelessReturn','withdrawn','sealed'],
        ['dragonDivineResult','dragonDivineClash'],['dragonTreasureFound','dragonTreasureDefense','dragonTreasureTrail'],
        [...new Set(data.actions.filter(a=>a.stage?.startsWith('beast')).map(a=>a.stage))].reverse()];
      const highlights = kinds.map(stages=>stages.map(stage=>data.actions.find(a=>a.stage===stage)).find(Boolean)).filter(Boolean);
      const leading = (highlights.length?highlights:data.actions.slice(0,6)).sort((a,b)=>a.entry-b.entry);
      list(s,leading);
      if(data.actions.length>leading.length){
        const more=node('details',null,s); node('summary','전체 행적 '+data.actions.length+'건 시간순으로 보기',more);
        list(more,data.actions);
      }
    }
  }
  function open(entry,{replay=false}={}) {
    const data=creatorNoticeData(current(),entry);
    if(!data||dialog.open)return false;
    savedFocus=root.activeElement; shown=data; restore=replay&&isPlaying();
    speed=getSpeed(); auto=!replay;
    dialog.dataset.phase=data.phase;
    get('creatorNoticeDate').textContent=data.date;
    get('creatorNoticeTitle').textContent=data.title;
    get('creatorNoticeStory').textContent=data.returned ? data.story : '';
    const ul=get('creatorNoticeDetails');ul.replaceChildren();ul.hidden=!data.details.length;
    for(const line of data.details)node('li',line,ul);
    outcome(data);
    get('creatorNoticePause').textContent=replay?'닫기':'멈춘 채 닫기';
    get('creatorNoticeContinue').hidden=replay;
    get('creatorNoticeIdle').hidden=replay;
    pause(); dialog.showModal();
    const heading=get('creatorNoticeTitle'); heading.tabIndex=-1; heading.focus({preventScroll:true}); dialog.scrollTop=0;
    restartIdle();
    return true;
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();hide(true);});
  get('creatorNoticeContinue').addEventListener('click',continueTime);
  get('creatorNoticePause').addEventListener('click',()=>hide(true));
  function jump(k){hide();journal(k);}
  get('creatorNoticeJournal').addEventListener('click',()=>{if(shown)jump(shown.entry);});
  report.addEventListener('click',e=>{const b=e.target.closest('[data-dossier-journal]');if(b)jump(+b.dataset.dossierJournal);});
  badge.addEventListener('click',()=>open(current()?.catastrophe?.open,{replay:true}));
  root.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-creator-episode]');
    if(b)open(+b.dataset.creatorEpisode,{replay:true});
  });
  return {open,refresh,reset:()=>{hide();refresh();},blocking:()=>dialog.open};
}
