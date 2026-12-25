import { checkpointDelay, largeHistory, monthBudget, NORMAL_CHECKPOINT_MS, shouldPaint } from './performancePolicy.js';
// 시작과 시간의 고리
import { G, dateText, yearText } from './state.js';
import { newWorld, loadWorld, prepareSavedPlanet, step } from './sim.js';
import { checkWorld, checkWorldAsync } from './worldcheck.js';
import { MapView, LAYERS, drawSky, speciesHue } from './render.js';
import { initUI, renderChron, renderCodex, inspect, skyText, linkify, ui, sagaArrived, renderSagas, openGuide, showTab, renderAdventure, openSaga, loadAIStories, openChain } from './ui.js';
import { mountCreatorNotice } from './creatorNotice.js';
import { disasterMap, HAZARDS } from './disasterMap.js';
import { toggleMusic, setMood, moodFor, musicOn, moodName, setVolume } from './music.js';
import { startStoryteller, storySaga, storyEpoch, storyReset } from './storyteller.js';
import { openStorySettings, storyButtonText } from './storyui.js';
import { rumorsNear } from './adventure.js';
import { itemSay } from './treasure.js';
import { worldName, featLabel, natName, placeOf, plain, prepareChronIndex } from './chron.js';
import { BIOMES } from './planet.js';
import { saveWorld, loadSlot, slotInfo, captureWorld, exportFile, pickImportFile, importFile } from './save.js';
import { currentAge } from './ages.js';
import { techTier, eraName, TECH } from './data.js';
import { milPower } from './civ.js';
import { ensureEmblems } from './emblem.js';
import { isRenownedHero } from './heroStatus.js';
import { battleLegend, showsBattles } from './battleMap.js';

const $ = id => document.getElementById(id);
const map = new MapView($('map'));
initUI(map);
window.addEventListener('portraitAssetsReady', () => {
  if (!G.S) return;
  if (document.getElementById('tab-codex').classList.contains('on')) renderCodex();
  if (ui.current && document.getElementById('tab-inspect').classList.contains('on')) inspect(ui.current, false);
});
window.addEventListener('emblemAssetsReady', () => {
  if (!G.S) return;
  if (document.getElementById('tab-codex').classList.contains('on')) renderCodex();
  if (ui.current?.startsWith('n:') && document.getElementById('tab-inspect').classList.contains('on')) inspect(ui.current, false);
});

// 속도: 태초(걸음/초) · 지성(달/초)
const SPEEDS = [
  { a: 1, m: 3, label: '1초=3달' },
  { a: 2, m: 12, label: '1초=1년' },
  { a: 4, m: 36, label: '1초=3년' },
  { a: 8, m: 120, label: '1초=10년' },
  { a: 16, m: 360, label: '1초=30년' },
];
const st = { panel: (() => { try { return localStorage.getItem('nw_panel') !== '0'; } catch { return true; } })(), playing: false, speed: 1, acc: 0, last: performance.now(), lastSave: Date.now(), toastQ: [], lastToast: 0 };

const creatorNotice = mountCreatorNotice({
  root:document, current:()=>G.S, isPlaying:()=>st.playing, getSpeed:()=>st.speed,
  pause:()=>{ st.playing=false; st.acc=0; syncControls(); },
  resume:speed=>{ st.speed=speed; st.last=performance.now(); st.acc=0; st.playing=true; syncControls(); },
  journal:k=>{ showTab('chron'); openChain(k); },
});
$('speeds').innerHTML = SPEEDS.map((s, i) => `<button data-sp="${i}">${'▶'.repeat(Math.min(3, i + 1))}${i > 2 ? '+' : ''}</button>`).join('');
$('speeds').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.speed = +b.dataset.sp; st.playing = true; syncControls(); });
$('play').onclick = () => { st.playing = !st.playing; syncControls(); };
window.addEventListener('keydown', e => { if (!st.fileBusy && !creatorNotice.blocking() && e.code === 'Space' && e.target.tagName !== 'INPUT') { e.preventDefault(); st.playing = !st.playing; syncControls(); } });
function syncControls() {
  $('play').textContent = st.playing ? '⏸' : '▶';
  const mortal = G.S && G.S.era === 'mortal';
  document.querySelectorAll('#speeds button').forEach((b, i) => { b.classList.toggle('on', i === st.speed); b.title = mortal ? SPEEDS[i].label : `1초에 ${SPEEDS[i].a}걸음`; });
}

$('layers').innerHTML = Object.entries(LAYERS).map(([k, v]) => `<button data-l="${k}" class="${k === map.mode ? 'on' : ''}">${v}</button>`).join('') + `<button data-l="labels" class="on">이름표</button><button data-l="detail" class="${map.detail ? 'on' : ''}" title="확대하면 지형을 고해상도·입체로 그리고, 산에 걸린 구름과 바다의 물고기 떼·고래를 보여 줍니다. 컴퓨터가 느리면 끄세요">입체</button><button data-l="panel" class="${st.panel ? 'on' : ''}" title="과학기술과 종족별 군사력 판을 켜고 끕니다">문명 현황</button>`;
$('layers').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.l === 'labels') { map.labels = !map.labels; b.classList.toggle('on', map.labels); return; }
  if (b.dataset.l === 'detail') { map.detail = !map.detail; b.classList.toggle('on', map.detail); try { localStorage.setItem('newworld.detail', map.detail ? '1' : '0'); } catch { } return; }
  if (b.dataset.l === 'panel') { st.panel = !st.panel; b.classList.toggle('on', st.panel); try { localStorage.setItem('nw_panel', st.panel ? '1' : '0'); } catch { } updatePanel(); return; }
  map.mode = b.dataset.l; G.flags.politics = true; updateKey();
  $('layers').querySelectorAll('button[data-l]').forEach(x => { if (x.dataset.l !== 'labels' && x.dataset.l !== 'panel' && x.dataset.l !== 'detail') x.classList.toggle('on', x === b); });
});

// 정치·선악·신앙·종족 지도에서 빈 땅을 누르면 그 땅의 지형 대신, 칠해진 영역이 뜻하는 것(나라·신앙·종족)을 연다
map.onClick = (ref) => {
  if (!ref) return;
  if (ref.startsWith('battle:')) { showTab('chron'); openChain(+ref.slice(7)); return; }
  const S = G.S, m = map.mode;
  if(ref.startsWith('z:')) { showTab('chron'); return openChain(+ref.slice(2)); }
  if (ref.startsWith('g:') && ['politics', 'moral', 'faith', 'species'].includes(m)) {
    const rid = +ref.slice(2), own = S.owner[rid];
    if (own >= 0) {
      const n = S.nations[own];
      if (m === 'faith' && n.faith != null) return inspect('r:' + n.faith, false);
      if (m === 'species') { const tid = G.townAtRegion[rid]; return inspect('s:' + (tid != null ? S.towns[tid].sp : n.sp), false); }
      return inspect('n:' + own, false);
    }
  }
  inspect(ref, false);
};
map.onHover = (px, py) => {
  if (!G.S) return;
  const ref = map.pick(px, py), tip = $('tip');
  if (!ref) { tip.style.display = 'none'; return; }
  const [t, id] = ref.split(':'); const S = G.S;
  // 이름은 가져온 세계에서 올 수 있으므로 HTML로 넣기 전에 이스케이프한다
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let txt = '';
  if (t === 'battle') {
    const battle = S.chron[id]; if (!battle) return;
    const when = yearText(battle.y, S) + (S.mortalStart != null && battle.y >= S.mortalStart ? ' ' + ((battle.m ?? 0) + 1) + '월' : '');
    const line = plain(battle.text);
    txt = `<b>전투 · ${e(when)}</b><br>${e(line.length > 130 ? line.slice(0, 129) + '…' : line)}<br><span class="muted">눌러서 연대기 보기</span>`;
  }
  else if(t==='z') { const note=S.chron[id]; if(!note)return; txt='<b>'+e(yearText(note.y,S))+' · 재앙 기록</b><br>'+e(plain(note.text))+'<br><span class="muted">눌러서 인과 기록 보기</span>'; }
  else if (t === 'g') { const r = G.P.regions[id]; if (!r) return; const own = S.owner[id]; txt = `${e(plain(placeOf(+id)))}<br><span class="muted">${e(BIOMES[r.biome].name)} · ${e(r.temp.toFixed(0))}℃${own >= 0 ? ' · ' + e(natName(S.nations[own])) : ''}</span>`; }
  else if (t === 't') { const tw = S.towns[id]; txt = `<b>${e(tw.name)}</b>${tw.meaning ? ` <span class="muted">「${e(tw.meaning)}」</span>` : ''} · ${e(natName(S.nations[tw.nation]))}<br><span class="muted">인구 ${e(Math.round(tw.pop).toLocaleString())}</span>`; }
  else if (t === 'h') { const h = S.heroes[id]; txt = `★ <b>${e(h.name)}</b>${h.epithet ? ', ' + e(h.epithet) : ''}<br><span class="muted">${h.quest ? ({ learn: '마법을 찾아', hunt: '괴수를 쫓아', explore: '탐험 중', pilgrim: '불멸자를 찾아', lift: '저주를 풀러', return: '돌아가는 길', hermit: '은자를 찾아' }[h.quest.kind] || '') : ''}</span>`; }
  else if (t === 'b') { const b = S.beasts[id]; txt = `◆ <b>${e(b.name)}</b>${b.dormant ? ' (잠듦)' : ''}`; }
  else if (t === 'w') { const h = S.hordes[id]; txt = `▲ <b>${e(h.name)} ${e(h.kind)}</b><br><span class="muted">${e(Math.round(h.size))} · 부락 ${e(h.camps.length)}곳${h.master ? ' · 주인을 섬김' : ''}</span>`; }
  else if (t === 'x') { const s = S.sites[id]; txt = `✦ <b>${e(s.name)}</b> · ${e(s.kind)}`; }
  else if (t === 'n') { const nn = S.nations[id]; txt = `${e(nn.name)}${nn.meaning ? ` <span class="muted">「${e(nn.meaning)}」</span>` : ''}`; }
  else if (t === 'q') { const it = S.items[id]; txt = `◆ <b>${e(it.name)}</b> · ${e(it.kind)}<br><span class="muted">${{ n: '나라의 보물고', h: '영웅의 손', site: '성소에 잠듦', lost: '잃어버림', folk: '백성의 손', b: '괴수의 손', w: '몬스터 무리의 손', d: '드래곤의 둥지' }[it.holder.t] || ''}</span>`; }
  tip.innerHTML = txt; tip.style.display = 'block';
  const W2 = $('mapwrap').clientWidth;
  tip.style.left = Math.min(W2 - 290, px + 14) + 'px'; tip.style.top = (py + 14) + 'px';
};
map.onLeave = () => { $('tip').style.display = 'none'; };

function toast(html) { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = html; $('toasts').appendChild(d); setTimeout(() => d.remove(), 7000); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); }
G.toast = toast;
window.addEventListener('nw-load-world', e => { if (!st.fileBusy && !st.autoSaving && openWorld(e.detail)) toast('AI가 움직인 세계를 열었습니다.'); });
// 바깥에서 온 세계를 연다: 먼저 살피고(checkWorld), 불러오다 실패하면 보던 세계로 되돌린다. 열었으면 true.
function openWorld(S, chronIndex, savedPlanet) {
  const prev = { S: G.S, rng: G.rng, P: G.P, idx: G.idx, kids: G.kids, townAtRegion: G.townAtRegion, flags: { ...G.flags } };
  try { if (!chronIndex) checkWorld(S); loadWorld(S, chronIndex, savedPlanet); }
  catch (err) {
    Object.assign(G, prev); // Do not replay the previous world's terrain to restore it.
    toast('세계를 열 수 없습니다: ' + escHtml(err.message)); return false;
  }
  begin(); return true;
}
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function hookLogs() {
  if (G.ui.hooked) return; G.ui.hooked = true;
  const base = G.ui.onLog;
  G.ui.onLog = (e, k) => {
    base(e, k);
    if (e.imp >= 3 && ['god', 'myth', 'civ', 'hero', 'life'].includes(e.cat)) st.toastQ.push(e);
  };
  G.ui.onCreatorTurn = k => {
    if(ui.current==='o:0' && $('tab-inspect').classList.contains('on')) inspect('o:0',false);
    creatorNotice.refresh(); creatorNotice.open(k);
  };
  G.ui.onSaga = sg => { sagaArrived(); toast(`📖 새 이야기가 쓰였습니다: 『${sg.title}』 — 「이야기책」에서 읽을 수 있습니다.`); };
  G.ui.onAge = a => { if (G.S.ages.length > 1) toast(`⏳ ${a.name}${'이'} 열렸습니다.`.replace('대이', '대가')); };
  G.ui.onMortal = () => { st.speed = 1; syncControls(); toast('첫 지성이 태어났습니다. 이제부터 시간은 느리게 흐릅니다.'); };
}

// 이름 높은 영웅이 살아 있으면 흐름의 이름 옆에 「○○의 시대」를 붙인다(이미 그 영웅의 이름이 시대인 때는 되풀이하지 않는다)
const heroEraTag = S => { const a = S.ageHero, h = a && S.heroes[a.id]; return h && h.alive && currentAge()?.ref !== 'h:' + a.id ? ` · ${a.name}의 시대` : ''; };

function updateHeader() {
  const S = G.S;
  $('worldName').textContent = S.worldName ? `${S.worldName.name}` : '이름 없는 행성';
  $('worldName').title = (S.worldName ? `뜻: ${S.worldName.meaning}
` : '') + '눌러서 세상의 이름을 고칩니다';
  // 지성의 시대에는 역사의 시대 이름이 날짜 줄에 함께 나오므로, 이름 옆 표는 그 앞의 태초·강림 때만 쓴다
  $('era').textContent = S.era === 'mortal' ? '' : { dawn: '태초', descent: '강림의 시대' }[S.era];
  $('era').hidden = S.era === 'mortal';
  $('era').title = S.era === 'mortal' ? '지성의 시대 · 백과의 「시대」 탭에서 지나온 시대들을 볼 수 있습니다' : '';
  $('date').textContent = dateText(S) + (S.era === 'mortal' ? ` · ${currentAge()?.name || '지성의 시대'}${heroEraTag(S)} · ${eraName(Math.max(-1, ...S.nations.filter(n => n.fallen == null).map(techTier)))} · 나라 ${S.nations.filter(n => n.fallen == null).length} · 영웅 ${S.heroes.filter(h => h.alive && h.role !== 'ruler' && isRenownedHero(h)).length}` : ` · 생물 ${S.species.filter(s => s.extinct == null).length}종`);
  $('skytext').innerHTML = skyText();
  drawSky($('sky'), S);
}

// 레이어 범례: 지도에 그리는 기호를 그대로 작게 그려 보여 준다 (render.js의 기호와 모양을 맞출 것)
const G_ = {
  battle: battleLegend,
  town: '<circle cx="8" cy="8" r="4" fill="#d9c8a8" stroke="#000"/>',
  cap: '<circle cx="8" cy="8" r="3.4" fill="#d9c8a8" stroke="#000"/><circle cx="8" cy="8" r="6" fill="none" stroke="#f2c14e" stroke-width="1.6"/>',
  ruin: '<circle cx="8" cy="8" r="4.5" fill="none" stroke="#8a6f52" stroke-width="1.4"/><path d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5" stroke="#8a6f52" stroke-width="1.4"/>',
  army: '<path d="M5 14V2" stroke="#222" stroke-width="1.6"/><path d="M5 2L13 5L5 8Z" fill="#4a8fe0" stroke="#000"/>',
  migr: '<circle cx="5" cy="8" r="2.4" fill="#dde"/><path d="M8 8H15" stroke="#ccc" stroke-dasharray="2 2"/>',
  hero: '<path d="M8 1.5L9.8 6H14.5L10.7 8.8L12.1 13.5L8 10.6L3.9 13.5L5.3 8.8L1.5 6H6.2Z" fill="#ffd94a" stroke="#000" stroke-width="0.8"/>',
  beast: '<path d="M8 2L14 8L8 14L2 8Z" fill="#ff3b3b" stroke="#000"/>',
  tent: '<path d="M8 2L14 13H2Z" fill="#e0603a" stroke="#000"/><path d="M8 13V8" stroke="#000" stroke-width="1.4"/>',
  leave: '<circle cx="8" cy="8" r="2.6" fill="#eef"/><circle cx="8" cy="8" r="5" fill="none" stroke="#eef" stroke-opacity="0.4" stroke-width="2"/>',
  myst: '<path d="M8 1.5L9.4 6.6L14.5 8L9.4 9.4L8 14.5L6.6 9.4L1.5 8L6.6 6.6Z" fill="#d9a8ff" stroke="#000" stroke-width="0.7"/>',
  shrine: '<path d="M2.5 6L8 2L13.5 6Z" fill="#f2e2a0" stroke="#000" stroke-width="0.7"/><rect x="4" y="6" width="2" height="6" fill="#f2e2a0" stroke="#000" stroke-width="0.6"/><rect x="10" y="6" width="2" height="6" fill="#f2e2a0" stroke="#000" stroke-width="0.6"/><rect x="2.5" y="12" width="11" height="2" fill="#f2e2a0" stroke="#000" stroke-width="0.6"/>',
  sanct: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="#fff6c0" stroke-width="1.6"/><circle cx="8" cy="8" r="2" fill="#fff6c0"/>',
  gem: '<path d="M8 2L13 5V11L8 14L3 11V5Z" fill="#ffd34a" stroke="#2a1a00"/>',
  hut: '<path d="M2.5 8L8 3L13.5 8Z" fill="#c8b48a" stroke="#000" stroke-width="0.7"/><rect x="4" y="8" width="8" height="5.5" fill="#c8b48a" stroke="#000" stroke-width="0.7"/>',
  hidden: '<circle cx="8" cy="8" r="5.5" fill="none" stroke="#9fd49f" stroke-width="1.4" stroke-dasharray="2.5 2.5"/>',
};
const key = (g, t) => `<span class="lg"><svg viewBox="0 0 16 16" width="14" height="14">${G_[g]}</svg>${t}</span>`;
const ICONS = {
  civ: [key('cap', '수도'), key('town', '도시'), key('ruin', '폐허'), key('army', '군대'), key('migr', '이주민'), key('hero', '영웅'), key('beast', '괴수'), key('tent', '몬스터 부락(빨강 사악·회색 제 길·초록 선함)'), key('leave', '떠나는 이들')].join(''),
  mystic: [key('myst', '신비'), key('shrine', '성소'), key('sanct', '은거처'), key('gem', '잠든·잃어버린 보물'), key('beast', '괴수(흐리면 잠듦)'), key('tent', '몬스터 부락'), key('hero', '영웅'), key('hut', '은자'), key('hidden', '찾아낸 숨은 곳')].join(''),
  treasure: [key('gem', '보물(테두리 흰빛: 영웅이 지님 · 흐린 점선: 잃어버림)')].join(''),
};
function updateKey() {
  const S = G.S, el = $('layerKey'); if (!S) return;
  const m = map.mode, sw = c => `<span class="sw" style="background:${c}"></span>`;
  let h = '';
  if (m === 'disaster') {
    const { statuses,records }=disasterMap(S,G.P);
    h='<b>재앙</b> · 표식이나 피해 지대를 눌러 연대기를 봅니다.<br>굵은 선은 진행 중, 점선은 남은 흔적이에요.<br>'+
      Object.values(HAZARDS).filter(x=>x!==HAZARDS.eclipse).map(x=>sw(x.color)+x.label).join(' · ');
    for(const e of statuses) h+=`<br><button type="button" class="hazard-record" data-hazard-entry="${e.entry}">${HAZARDS[e.kind].label}${e.rebuilding?' · 복구기':e.kind==='winter'?' · 전 세계':''} ↗</button>`;
    if(!statuses.length&&!records.length) h+='<br><span class="muted">이 지도에 남은 재앙 기록이 없어요.</span>';
  }
  else if (m === 'terrain') h = '<b>지형</b> — 땅의 생김새와 생물군계(숲·사막·초원·얼음…)만 보여 줍니다. 파란 선은 강입니다.';
  else if (m === 'politics') h = '<b>정치</b> — 칠해진 색 하나가 나라 하나입니다. 같은 색이 그 나라의 땅이고, 검은 선은 국경입니다. 색이 없는 땅은 아무도 다스리지 않는 곳입니다.';
  else if (m === 'species') {
    const sps = S.species.filter(s => s.sentient && !s.gone && S.towns.some(t => t.ruined == null && t.sp === s.id));
    h = '<b>종족</b> — 그 땅에 사는 지성 종족의 색입니다.<br>' + sps.map(s => `${sw(`hsl(${speciesHue(s.id)},70%,50%)`)}${s.endonym}족`).join('<br>');
  } else if (m === 'faith') {
    const ds = [...new Set(S.nations.filter(n => n.fallen == null && n.faith != null).map(n => S.faiths[n.faith].deity))];
    const cr = ds.includes(null) ? `${sw('#d9cfa6')}${S.creator.name} (${S.creator.title}) — 창조주 신앙<br>` : '';
    h = '<b>신앙</b> — 그 나라 사람들이 섬기는 불멸자의 색입니다. 회색은 섬기는 신이 없는 곳입니다.<br>' + cr + ds.filter(d => d != null).map(d => `${sw(S.imms[d].color)}${S.imms[d].name} (${S.imms[d].title || ''})`).join('<br>');
  } else if (m === 'moral') h = '<b>선악</b> — 나라의 성향입니다. 파랑은 선(자비·정직·관용·명예), 빨강은 악. 색이 짙을수록 그 성향이 강합니다.<div class="grad" style="background:linear-gradient(90deg,#e63c32,#444,#5aaaff)"></div><div class="ends"><span>사악함</span><span>중립</span><span>성스러움</span></div>';
  else if (m === 'temp') h = '<b>기온</b> — 한 해 평균 기온입니다.<div class="grad" style="background:linear-gradient(90deg,rgb(0,80,255),rgb(128,140,128),rgb(255,80,0))"></div><div class="ends"><span>-25℃</span><span>2℃</span><span>30℃</span></div>';
  else if (m === 'precip') h = '<b>강수</b> — 땅에 내리는 비와 눈의 양입니다.<div class="grad" style="background:linear-gradient(90deg,rgb(200,120,60),rgb(100,160,155),rgb(0,200,250))"></div><div class="ends"><span>메마름</span><span>습함</span></div>';
  else if (m === 'life') h = '<b>생물</b> — 그 지역에 사는 생물의 가짓수(종 다양성)입니다. 밝을수록 여러 생물이 함께 삽니다.<div class="grad" style="background:linear-gradient(90deg,rgb(40,30,60),rgb(240,230,60))"></div><div class="ends"><span>적음</span><span>많음</span></div>';
  else if (m === 'treasure') {
    const its = (S.items || []).filter(it => it.destroyed == null), c = k => its.filter(it => it.holder.t === k).length;
    h = `<b>보물</b> — 세상에 남은 보물 ${its.length}개가 지금 있는 자리입니다. 크기가 클수록 힘이 센 보물입니다.<br>■ 나라의 보물고(수도) ${c('n')} · ★ 영웅이 지닌 것 ${c('h')} · ● 성소에 잠든 것 ${c('site')} · ◌ 잃어버려 묻힌 것 ${c('lost')} · 백성이 주운 것 ${c('folk')} · 몬스터가 쥔 것 ${c('b') + c('w') + c('d')}<br><span class="muted">누르면 그 보물의 내력을 볼 수 있습니다.</span>`;
  }
  else if (m === 'mystic') h = '<b>신비</b> — 불멸자와 마법의 흔적입니다. 보라색 땅은 저주가 걸린 곳, 금빛 땅은 축복을 받은 곳입니다.';
  if (m==='politics'||m==='terrain') {
    const {defaultRecords,statuses}=disasterMap(S,G.P);
    const hints=[...new Set([...statuses.map(e=>HAZARDS[e.kind].label),...defaultRecords.filter(e=>e.active).map(e=>HAZARDS[e.kind].label)])];
    if(hints.length||defaultRecords.length) h+='<br><button type="button" class="hazard-record" data-hazard-open>재앙 지도 · '+(hints.length?hints.join(' · '):'최근 해안 변화')+' ↗</button>';
  }
  el.innerHTML = h;
  const civ = ['politics', 'species', 'faith', 'moral'].includes(m);
  const extra = showsBattles(m) ? key('battle', '최근 전투(1년간 표시)') : '';
  $('legend').innerHTML = (civ ? ICONS.civ : m === 'mystic' ? ICONS.mystic : m === 'treasure' ? ICONS.treasure : '') + extra;
  $('legend').style.display = $('legend').innerHTML ? '' : 'none';
}

$('layerKey').addEventListener('click',e=>{
  if(e.target.closest('[data-hazard-open]')) { $('layers').querySelector('[data-l="disaster"]')?.click(); return; }
  const b=e.target.closest('[data-hazard-entry]');
  if(b&&G.S){showTab('chron');openChain(+b.dataset.hazardEntry);}
});

// 문명 현황: 세계의 기술과 종족별 군사력
function updatePanel() {
  const S = G.S, el = $('civPanel');
  if (!S || !st.panel || S.era !== 'mortal') { el.innerHTML = ''; return; }
  const ns = S.nations.filter(n => n.fallen == null);
  if (!ns.length) { el.innerHTML = ''; return; }
  const lead = ns.slice().sort((a, b) => techTier(b) - techTier(a) || b.tech.length - a.tech.length)[0];
  const lost = Object.keys(S.lostTech || {});
  const races = S.species.filter(s => s.sentient && !s.gone).map(sp => {
    const ts = S.towns.filter(t => t.ruined == null && t.sp === sp.id); if (!ts.length) return null;
    const pop = ts.reduce((a, t) => a + t.pop, 0);
    const mine = ns.filter(n => n.towns.some(id => S.towns[id].sp === sp.id));
    let mil = 0, w = 0, tier = -1;
    for (const n of mine) { const k = n.towns.filter(id => S.towns[id].sp === sp.id).length; mil += milPower(n) * k; w += k; tier = Math.max(tier, techTier(n)); }
    mil = w ? mil / w : 1;
    const soldiers = Math.round(pop * 0.08);
    return { sp, pop, soldiers, mil, power: soldiers * mil, tier };
  }).filter(Boolean).sort((a, b) => b.power - a.power);
  const max = Math.max(1, ...races.map(r => r.power));
  const fmt = v => v >= 1e6 ? (v / 1e6).toFixed(1) + '백만' : v >= 1e4 ? Math.round(v / 1e4) + '만' : Math.round(v).toLocaleString();
  const topN = ns.slice().sort((a, b) => techTier(b) - techTier(a) || b.tech.length - a.tech.length).slice(0, 5);
  const recent = [];
  for (let k = S.chron.length - 1; k >= 0 && recent.length < 3; k--) { const e = S.chron[k]; if (S.year - e.y > 80) break; if (/처음으로 「|다시 찾아냈다|잊힌 기술이 되었다|암흑기/.test(e.text)) recent.push(e); }
  el.innerHTML = `<h4>과학기술</h4>
    <div>세계에서 가장 앞선 문명: <span class="era">${eraName(techTier(lead))}</span> — ${lead.name}</div>
    ${topN.map(n => `<div class="muted">· ${n.name} <span class="era">${eraName(techTier(n))}</span> 기술 ${n.tech.length}개 · 교역 상대 ${n.partners || 0}${n.techRun > 60 ? ' · 궤도에 오름' : ''}</div>`).join('')}
    ${recent.length ? `<div style="margin-top:4px">${recent.map(e => `<div class="muted">${yearText(e.y)}: ${plain(e.text).slice(0, 60)}</div>`).join('')}</div>` : ''}
    ${lost.length ? `<div class="muted">잊힌 기술 ${lost.length}: ${lost.slice(0, 4).map(k => TECH[k].name).join(', ')}${lost.length > 4 ? '…' : ''}</div>` : ''}
    <h4 style="margin-top:7px">종족별 군사력 <span class="muted">(병력 × 군사 기술)</span></h4>
    ${races.map(r => `<div class="race"><span style="color:hsl(${speciesHue(r.sp.id)},70%,65%)">■</span> ${r.sp.endonym}족 <span class="era">${eraName(r.tier)}</span><br><span class="muted">병력 ${fmt(r.soldiers)} · 군사 기술 ×${r.mil.toFixed(1)}</span><div class="bar"><i style="left:0;width:${r.power / max * 100}%;background:hsl(${speciesHue(r.sp.id)},70%,55%)"></i></div></div>`).join('')}`;
}

let frameN = 0, lastPaint = -Infinity;
// 한 칸을 그리다 어딘가에서 걸려도 세계가 아주 멈추지는 않게 한다.
// 걸린 자리를 알리고 다음 칸으로 넘어간다 — 예전에는 한 번의 잘못으로
// 흐름과 그림과 저장이 함께 멈춰, 지도가 까맣게 굳고 아무것도 움직이지 않았다
let stumbles = 0;
function frame(now) {
  try { tick(now); } catch (e) {
    stumbles++;
    if (stumbles <= 5 || stumbles % 600 === 0) console.error(`[판월드] ${stumbles}번째로 걸렸습니다`, e);
    if (stumbles === 1) toast(`⚠ 무언가 걸렸습니다 — <b>${String(e && e.message || e).slice(0, 120)}</b><br><span class="muted">세계는 계속 흐릅니다. 자세한 것은 브라우저 콘솔(F12)에 있습니다.</span>`);
    st.last = now;
  }
  requestAnimationFrame(frame);
}
// 창이 최소화되거나 가려지면 브라우저가 화면 갱신(requestAnimationFrame)을 멈춘다. 그동안은 별도 타이머(Worker, 덜 조절된다)로 시간을 흘린다
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 200)'], { type: 'text/javascript' })));
  w.onmessage = () => { if (!document.hidden) return; try { tick(performance.now(), true); } catch (e) { stumbles++; st.last = performance.now(); } };
} catch { }
// 재생 중에는 화면이 꺼지거나 잠자기에 들어가지 않게 요청한다(지원하는 브라우저에서만)
let wakeLock = null;
async function keepAwake() {
  try {
    if (st.playing && !wakeLock && navigator.wakeLock && !document.hidden) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!st.playing && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}
setInterval(keepAwake, 5000);
document.addEventListener('visibilitychange', keepAwake);
function tick(now, hidden = false) {
  const dt = Math.min(0.25, (now - st.last) / 1000); st.last = now;
  if (st.fileBusy) return;
  const large = largeHistory(G.S);
  if (G.S && st.playing && !st.autoSaving) {
    const rate = G.S.era === 'mortal' ? SPEEDS[st.speed].m : SPEEDS[st.speed].a;
    st.acc += dt * rate;
    const t0 = performance.now();
    while (st.acc >= 1) {
      const wasMortal = G.S.era === 'mortal';
      step(); ensureEmblems();
      if (!st.playing) { st.acc = 0; break; } // 한 프레임에 여러 해를 돌려도 창조주의 전환에서 멈춘다.
      st.acc -= 1;
      if (G.runUntil) { const r = G.runUntil, u = G.S.units.find(x => x.id === r.unit), h = G.S.heroes[r.hero];
        if (!u || u.done || !h || !h.alive || G.S.year >= r.limit) { G.runUntil = null; st.playing = false; st.acc = 0; syncControls(); ui.dirtyChron = true; toast(h && !h.alive ? '여정은 영웅의 죽음으로 끝났습니다.' : '여정이 끝났습니다. 시간을 멈췄습니다.'); break; } }
      if (!wasMortal && G.S.era === 'mortal') { st.acc = 0; break; }
      if (performance.now() - t0 > monthBudget(large, hidden)) { st.acc = Math.min(st.acc, 1); break; }
    }
    map.alpha = G.S.era === 'mortal' ? Math.min(1, st.acc) : 1;
  } else map.alpha = 1;
  if (hidden) {   // 창이 가려진 동안에는 그리지 않고, 저장만 한다
    maybeAutoSave();
    return;
  }
  if (G.S) {
    if (shouldPaint(now, lastPaint, large, G.flags.terrain || G.flags.politics)) {
      map.draw(); lastPaint = now;
    }
    if (frameN % 120 === 0) updateKey();
    if (frameN % 90 === 45 && musicOn()) { setMood(moodFor(G.S)); syncMusic(); }
    if (frameN % 60 === 30) updatePanel();
    if (frameN++ % 15 === 0) { updateHeader(); renderChron(); if (document.getElementById('tab-codex').classList.contains('on') && frameN % 60 === 1) renderCodex(); }
    if (st.toastQ.length && now - st.lastToast > 1800) { const e = st.toastQ.shift(); const phase=e.catastrophe?.stage; if (phase!=='absence' && phase!=='return') { st.lastToast = now; toast(linkify(e.text)); } if (st.toastQ.length > 4) st.toastQ.splice(0, st.toastQ.length - 4); }
    maybeAutoSave();
  }
}

function begin() {
  // 다른 세계를 열 때 이전 세계의 영웅·부대 추적과 지도 선택을 남기지 않는다(번호가 새 세계에서 엉뚱한 것을 가리켜 멈출 수 있다)
  G.runUntil = null; map.trackUnit = null; map.sel = null;
  st.acc=0; st.toastQ=[]; lastPaint=-Infinity;
  st.saveInterval = NORMAL_CHECKPOINT_MS;
  creatorNotice.reset();
  ensureEmblems();
  storyReset();
  $('startDlg').hidden = true;
  hookLogs();
  map.fitted = false; map.fit();
  G.flags.terrain = G.flags.politics = true;
  st.playing = true; st.speed = 1; syncControls();
  updateHeader(); renderChron(true); updateKey(); ui.seenSagas = new Set((G.S.sagas || []).map(s => s.id)); if ($('tab-saga').classList.contains('on')) renderSagas();
  window.__sim = { G, step, inspect };
}

function create(seed) {
  $('loadMsg').textContent = '행성을 빚는 중…';
  setTimeout(() => { newWorld(seed); begin(); }, 30);
}

$('btnGuide').onclick = () => openGuide();
// 이야기꾼(LLM)
G.hooks.storySaga = storySaga; G.hooks.storyEpoch = storyEpoch; G.hooks.rumorsNear = rumorsNear; G.hooks.itemSay = itemSay; G.hooks.openGuide = openGuide;
G.hooks.storyStatus = () => { $('btnStory').textContent = storyButtonText(); };
G.hooks.storyFailed = (job, why) => toast(`✒ ${job.label}을 마치지 못했습니다 — ${String(why).slice(0, 140)}`);
G.hooks.storyWritten = job => { ui.dirtyChron = true; if (job.key.startsWith('saga:')) loadAIStories(); if (job.key.startsWith('saga:') && ui.readingSaga === +job.key.slice(5) && !document.getElementById('reader').hidden) { (ui.sagaRaw || (ui.sagaRaw = {}))[ui.readingSaga] = false; openSaga(ui.readingSaga); } if (job.key.startsWith('saga:')) toast(`✒ 이야기꾼이 ${job.label}을 마쳤습니다 — 「이야기책」에서 읽을 수 있습니다.`); if (ui.current && document.getElementById('tab-inspect').classList.contains('on')) inspect(ui.current, false); };
$('btnStory').onclick = openStorySettings;
startStoryteller();
// 배경음악: 누르면 켜고 끈다(브라우저는 누르기 전에는 소리를 낼 수 없다). 소리 크기는 기억한다
function syncMusic() { $('btnMusic').textContent = musicOn() ? `♪ ${moodName()}` : '♪ 음악'; $('btnMusic').classList.toggle('on', musicOn()); }
try { const v = localStorage.getItem('nw_vol'); if (v != null) { $('musicVol').value = v; setVolume(v / 100); } else setVolume(0.5); } catch { setVolume(0.5); }
$('btnMusic').onclick = () => { toggleMusic(moodFor(G.S)); syncMusic(); };
$('musicVol').oninput = e => { setVolume(e.target.value / 100); try { localStorage.setItem('nw_vol', e.target.value); } catch { } };
G.hooks.followStory = (unit, hero) => { map.trackUnit = unit; const u = G.S.units.find(x => x.id === unit); if (u) { map.centerOn(u.x, u.y, 3.5); map.sel = { x: u.x, y: u.y }; } };
G.hooks.runStory = (unit, hero) => { G.runUntil = { unit, hero, limit: G.S.year + 60 }; map.trackUnit = unit; st.speed = Math.max(st.speed, 3); st.playing = true; syncControls(); };
G.hooks.showTab = showTab; G.hooks.renderAdventure = renderAdventure;
G.hooks.centerOn = (x, y) => { map.centerOn(x, y, 3.5); map.sel = { x, y }; };
// 이름 보기: 소리 ↔ 뜻
try { G.nameMode = localStorage.getItem('nw_names') || 'sound'; } catch { G.nameMode = 'sound'; }
const syncNames = () => { $('btnNames').textContent = G.nameMode === 'meaning' ? '이름: 뜻' : '이름: 소리'; };
syncNames();
$('btnNames').onclick = () => {
  G.nameMode = G.nameMode === 'meaning' ? 'sound' : 'meaning'; syncNames();
  try { localStorage.setItem('nw_names', G.nameMode); } catch { }
  if (!G.S) return;
  ui.dirtyChron = true; renderChron(true); renderCodex(); if (ui.current) inspect(ui.current, false); G.flags.politics = true;
  toast(G.nameMode === 'meaning' ? '나라·도시·땅 이름을 <b>뜻</b>으로 보여 줍니다. 예: 「붉은 새 부족」' : '나라·도시·땅 이름을 본디 <b>소리</b>로 보여 줍니다.');
};
$('btnCreate').onclick = () => { if (!blockedBySave()) create($('seedIn').value.trim() || randSeed()); };
async function maybeAutoSave() {
  if (!G.S || st.fileBusy || st.autoSaving || Date.now() - st.lastSave < (st.saveInterval || NORMAL_CHECKPOINT_MS)) return;
  st.autoSaving = true; st.lastSave = Date.now();
  const started = performance.now(), badge = document.getElementById('autoSaveStatus');
  badge.hidden = false;
  try {
    await saveWorld('auto', captureWorld());
    st.saveInterval = checkpointDelay(performance.now() - started);
  } catch (e) {
    st.saveInterval = 300000;
    toast('자동저장하지 못했습니다. 이전 저장은 유지됩니다: ' + escHtml(e.message));
  } finally {
    badge.hidden = true;
    st.autoSaving = false; st.lastSave = Date.now(); st.last = performance.now();
  }
}
function blockedBySave() {
  if (!st.autoSaving) return false;
  toast('자동저장 중입니다. 잠시 뒤 다시 시도해 주세요.');
  return true;
}
const io = $('worldFileDialog');
const mb = n => (n / 1048576).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + ' MiB';
async function withFileDialog(title, task) {
  if (st.fileBusy || blockedBySave()) return;
  const abort = new AbortController(), signal = abort.signal;
  const cancel = $('worldFileCancel'), bar = $('worldFileProgress'), note = $('worldFileNote');
  function status(message, pct) {
    if (note.textContent !== message) note.textContent = message;
    if (pct == null) bar.removeAttribute('value'); else if (bar.value !== pct || !bar.hasAttribute('value')) bar.value = pct;
  }
  st.fileBusy = true;
  $('worldFileTitle').textContent = title; status('준비 중…'); cancel.disabled = false;
  cancel.onclick = () => { abort.abort(); cancel.disabled = true; status('취소 중…'); };
  io.oncancel = event => { event.preventDefault(); if (!cancel.disabled) cancel.click(); };
  try { io.showModal(); await task({ signal, status, cancel }); }
  catch (e) { if (e.name !== 'AbortError') toast('파일 작업을 끝내지 못했습니다: ' + escHtml(e.message)); }
  finally { io.close(); st.fileBusy = false; st.last = performance.now(); st.lastSave = Date.now(); }
}
G.hooks.withFileDialog = withFileDialog;
async function finishFileLoad(S, { signal, status, cancel }) {
  if (!S) throw Error('읽을 수 있는 세계가 없습니다.');
  status('세계 파일 검증 중…'); await checkWorldAsync(S, signal);
  status('연대기 색인 만드는 중…'); const hist = await prepareChronIndex(S, signal);
  status('지형 복원 중…');
  await new Promise(resolve => setTimeout(resolve, 30));
  signal.throwIfAborted();
  const P = await prepareSavedPlanet(S, signal, (n, total) =>
    status('지형 복원 중 · ' + n + ' / ' + total, Math.floor(100 * n / total)));
  status('지도와 세계를 여는 중…'); cancel.disabled = true;
  await new Promise(resolve => setTimeout(resolve, 30));
  if (openWorld(S, hist, P)) toast('세계를 불러왔습니다.');
}
$('btnContinue').onclick = () => withFileDialog('저장한 세계 이어서 보기', async opts => {
  let total = 0;
  const S = await loadSlot('auto', {
    signal: opts.signal,
    total: n => { total = n; },
    progress: n => opts.status('저장한 세계 읽는 중 · ' + mb(n) + (total ? ' / ' + mb(total) : ''),
      total ? Math.min(100, Math.floor(n / total * 100)) : undefined),
  });
  await finishFileLoad(S, opts);
});
$('btnNew').onclick = () => { if (blockedBySave()) return; st.playing = false; syncControls(); $('seedIn').value = randSeed(); $('startDlg').hidden = false; checkContinue(); };
$('btnSave').onclick = () => {
  if (!G.S) return;
  withFileDialog('브라우저에 세계 저장', async ({ signal, status, cancel }) => {
    const bytes = await saveWorld('auto', captureWorld(), {
      signal, progress: n => status('세계 기록 저장 중 · ' + mb(n)),
      finishing: () => { cancel.disabled = true; status('저장 마무리 중…'); },
    });
    toast('저장했습니다. (' + mb(bytes) + ')');
  });
};
$('btnExport').onclick = () => {
  if (!G.S || st.fileBusy) return;
  withFileDialog('세계 내보내기', async ({ signal, status, cancel }) => {
    const S = captureWorld();
    const result = await exportFile(S, {
      signal, progress: n => status('세계 기록 쓰는 중 · ' + mb(n)),
      finishing: () => { cancel.disabled = true; status('파일 마무리 중…'); },
    });
    toast((result.downloaded ? '다운로드를 시작했습니다. ' : '내보냈습니다. ') + '(' + mb(result.bytes) + ')');
  });
};
async function bringWorld() {
  if (st.fileBusy || blockedBySave()) return;
  const file = await pickImportFile();
  if (!file) return;
  return withFileDialog('세계 가져오기', async opts => {
    const S = await importFile(file, { signal: opts.signal, progress: n => opts.status(
      '세계 기록 읽는 중 · ' + mb(n) + ' / ' + mb(file.size), Math.floor(n / Math.max(1, file.size) * 100)) });
    await finishFileLoad(S, opts);
  });
}
$('btnImport').onclick = $('btnStartImport').onclick = bringWorld;
// 세상의 이름을 손으로 고친다. 전에 불리던 이름은 「세상의 이름들」에 남는다
$('worldName').style.cursor = 'pointer';
$('worldName').onclick = () => {
  if (st.fileBusy || blockedBySave()) return;
  const S = G.S; if (!S) return;
  const was = S.worldName ? S.worldName.name : '';
  const v = (prompt('세상의 이름', was) || '').trim();
  if (!v || v === was) return;
  if (S.worldName) {
    if (was) (S.worldNames || (S.worldNames = [])).push({ ...S.worldName, note: '전에 불리던 이름' });
    S.worldName = { ...S.worldName, name: v, latin: null, renamed: S.year };
  } else S.worldName = { name: v, meaning: null, latin: null, by: null, year: S.year, renamed: S.year };
  updateHeader();
  if (document.getElementById('tab-codex').classList.contains('on')) renderCodex();
  toast(`세상의 이름을 「${v}」로 고쳤습니다.`);
  st.lastSave = 0; maybeAutoSave();
};

window.addEventListener('resize', () => map.fit());
// Do not start a save while the tab unloads. Keep the last complete checkpoint.

function randSeed() { const a = ['새벽', '바람', '별', '물결', '불꽃', '뿌리', '노래', '거울', '안개', '서리']; return a[Math.floor(Math.random() * a.length)] + '-' + Math.floor(Math.random() * 9000 + 1000); }
async function checkContinue() {
  try {
    const info = await slotInfo(), button = $('btnContinue');
    button.hidden = !info;
    button.textContent = info?.seed != null ? '이어서 보기 (' + info.seed + ', ' + yearText(info.year, info) + ')' : '이어서 보기';
  } catch {}
}
$('seedIn').value = randSeed();
checkContinue();
map.fit();
requestAnimationFrame(frame);
