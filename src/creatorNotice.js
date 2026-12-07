// 시뮬레이션과 별개인 관측 UI. 표시했다고 세계 상태나 난수는 바뀌지 않는다.
import { yearText } from './state.js';
import { plain } from './chron.js';

export function creatorNoticeData(S, entry) {
  const e = S?.chron[entry];
  const phase = e?.catastrophe?.stage;
  if (phase !== 'absence' && phase !== 'return') return null;
  const returned = phase === 'return';
  return {
    phase, entry, returned, date:yearText(e.y,S),
    title:returned ? '창조주가 다시 세계를 주시한다' : '창조주가 세계를 외면했다',
    story:plain(e.text),
    details:Array.isArray(e.catastrophe.notice) ? e.catastrophe.notice.map(plain) : [],
  };
}

export function mountCreatorNotice({ root, current, pause, resume, journal }) {
  const dialog=root.getElementById('creatorNotice'), badge=root.getElementById('creatorStatus');
  const get=id=>root.getElementById(id);
  let shown=null, savedFocus=null;
  function refresh() {
    const S=current();
    badge.hidden=!S?.creator?.averted || !creatorNoticeData(S,S?.catastrophe?.open);
  }
  function hide() {
    if (!dialog.open) return;
    const focus=savedFocus; savedFocus=null; shown=null;
    dialog.close();
    if(focus?.isConnected && !focus.hidden) focus.focus();
  }
  function open(entry) {
    const data=creatorNoticeData(current(),entry);
    if (!data || dialog.open) return false;
    savedFocus=root.activeElement;
    shown=data;
    dialog.dataset.phase=data.phase;
    get('creatorNoticeDate').textContent=data.date;
    get('creatorNoticeTitle').textContent=data.title;
    get('creatorNoticeStory').textContent=data.story;
    const list=get('creatorNoticeDetails'); list.replaceChildren(); list.hidden=!data.details.length;
    for(const line of data.details) {
      const li=root.createElement('li'); li.textContent=line; list.appendChild(li);
    }
    get('creatorNoticeContinue').textContent='시간 계속';
    pause();
    dialog.showModal();
    get('creatorNoticeContinue').focus();
    return true;
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault(); hide();});
  get('creatorNoticeContinue').addEventListener('click',()=>{if(shown) { hide(); resume(); }});
  get('creatorNoticePause').addEventListener('click',hide);
  get('creatorNoticeJournal').addEventListener('click',()=>{
    if(!shown) return;
    const entry=shown.entry; hide(); journal(entry);
  });
  badge.addEventListener('click',()=>open(current()?.catastrophe?.open));
  return { open, refresh, reset:()=>{hide(); refresh();}, blocking:()=>dialog.open };
}
