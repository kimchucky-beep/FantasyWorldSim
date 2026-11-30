// 모험가 모드(시제품): 영웅 한 사람이 되어 세계를 걷는다.
// 세계는 평소처럼 흘러가고, 내 영웅만은 스스로 길을 떠나지 않고 내가 정해 준 길을 간다. 결과는 세계의 규칙이 정한다.
import { G, yearText } from './state.js';
import { R, J, plain, natName, heroName, spName, placeOf } from './chron.js';
import { ROLES, GOV } from './data.js';
import { heroOrder, makeHero, heroAge } from './heroes.js';
import { heldBy, boonSay } from './treasure.js';
import { rumorsNear, SEED_KINDS } from './adventure.js';
import { heroPortrait } from './portraits.js';
import { likePrefix } from './races.js';
import { storyTalk, storyState } from './storyteller.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const linkify = t => esc(t).replace(/\{\{(\w):([\w]+)\|([^}]*)\}\}/g, (m, k, id, name) => `<a class="ref" data-ref="${k}:${id}">${name}</a>`);
const me = () => { const S = G.S; return S && S.player != null ? S.heroes[S.player] : null; };

export function choosePlayer(id) {
  const S = G.S, h = S.heroes[id];
  if (!h || !h.alive) return G.toast && G.toast('살아 있는 영웅만 고를 수 있습니다.');
  const old = me(); if (old && old !== h) old.ctrl = false;
  S.player = h.id; h.ctrl = true;
  G.toast && G.toast(`이제 당신은 <b>${esc(heroName(h))}</b>입니다. 「모험」 탭에서 갈 곳을 고르세요.`);
  G.hooks.showTab && G.hooks.showTab('adv');
}
export function newAdventurer(nid) {
  const S = G.S, n = S.nations[nid];
  if (!n || n.fallen != null) return;
  const h = makeHero(n, { role: 'adventurer' });
  choosePlayer(h.id);
}
export function leavePlayer() { const h = me(); if (h) h.ctrl = false; G.S.player = null; G.hooks.renderAdventure && G.hooks.renderAdventure(); }

export function playerAct(action, target) {
  const h = me(); if (!h) return;
  const id = target ? +String(target).split(':')[1] : null;
  const r = heroOrder(h, action, id, G.rng);
  G.toast && G.toast(`${esc(heroName(h))}: ${esc(r)}`);
  G.hooks.renderAdventure && G.hooks.renderAdventure();
}
// 길을 떠난 영웅이 돌아오거나 무슨 일이 생길 때까지 시간을 흘린다 (최대 30년)
export function playerWait(stepFn, done) {
  const h = me(); if (!h) return;
  // 길 위에 있으면 닿을 때까지(최대 30년), 쉬고 있으면 한 해만 흘린다
  const S = G.S, from = S.chron.length, until = S.year + (h.unit ? 30 : 1);
  const tick = () => {
    for (let i = 0; i < 24; i++) {
      // 기다리는 사이 다른 세계로 바뀌었으면 멈춘다(새 세계를 대신 흘려 보내지 않게)
      if (G.S !== S) { done && done(); return; }
      stepFn();
      const mine = S.chron.slice(from).some(e => e.refs.includes('h:' + h.id) && e.imp >= 2);
      const u = h.unit ? S.units.find(x => x.id === h.unit && !x.done) : null, busy = u && u.quest?.kind !== 'return';
      if (!h.alive || (!busy && mine) || S.year >= until) { done && done(); return; }
    }
    setTimeout(tick, 0);
  };
  tick();
}

export function renderPlayer(el) {
  const S = G.S; if (!el || !S) return;
  const h = me();
  if (!h) {
    const ns = S.nations.filter(n => n.fallen == null).sort((a, b) => b.towns.length - a.towns.length).slice(0, 30);
    el.innerHTML = `<div class="pl-intro"><b>모험가 모드</b> — 영웅 한 사람이 되어 이 세계를 걸어 보세요. 세계는 그대로 흘러가고, 당신의 영웅만은 당신이 정해 준 길을 갑니다.
      <div class="row"><select id="plNation">${ns.map(n => `<option value="${n.id}">${esc(natName(n))} · ${esc(spName(S.species[n.sp]))}</option>`).join('')}</select><button id="plNew" class="primary">이 나라의 젊은 모험가로 시작</button></div>
      <div class="muted">또는 백과·살펴보기에서 살아 있는 영웅을 열고 「이 영웅으로 모험하기」를 누르세요.</div></div>`;
    el.querySelector('#plNew').onclick = () => newAdventurer(+el.querySelector('#plNation').value);
    return;
  }
  const n = S.nations[h.nation], sp = S.species[h.sp];
  if (!h.alive) {
    el.innerHTML = `<div class="pl-intro"><b>${esc(heroName(h))}의 이야기는 끝났습니다.</b><p>${esc(h.cause ? plain(h.cause) : h.away ? '세상을 떠났습니다' : '')} (${yearText(h.died ?? h.awayYear ?? S.year)}, ${heroAge(h)}살)</p><div class="row"><button id="plAgain">다른 영웅으로 이어 가기</button></div></div>`;
    el.querySelector('#plAgain').onclick = leavePlayer;
    return;
  }
  const items = heldBy('h', h.id);
  const here = G.P.regionOf[Math.floor(h.y) * G.P.W + (Math.floor(h.x) % G.P.W)];
  const unit = h.unit ? S.units.find(u => u.id === h.unit) : null;
  const state = unit ? `길 위에 있다 — ${({ travel: '정한 곳으로', hunt: '괴수를 쫓아', horde: '몬스터 무리를 치러', treasure: '보물을 찾아', pilgrim: '불멸자를 만나러', lift: '저주를 풀러', learn: '마법을 배우러', explore: '탐험하러', hermit: '은자를 찾아', return: '고향으로 돌아가는 중' })[unit.quest?.kind] || '여행 중'}` : '쉬고 있다 — 다음 길을 정하세요';
  const log = (G.idx['h:' + h.id] || []).slice(-6).map(k => S.chron[k]).reverse();
  const rum = rumorsNear(h.x, h.y, 3);
  el.innerHTML = `<div class="pl"><div class="pl-pt">${heroPortrait(h)}</div><div class="pl-main">
    <div class="pl-name">${esc(heroName(h))}</div>
    <div class="muted">${esc(likePrefix(sp))}${esc(spName(sp))} · ${esc(natName(n))} · ${ROLES[h.role] || ''} · ${heroAge(h)}살 · 명성 ${Math.round(h.fame)}</div>
    <div class="pl-stats">힘 ${h.stats.str} · 지혜 ${h.stats.wis} · 마력 ${h.stats.mag} · 매력 ${h.stats.cha} · 야망 ${h.stats.amb}</div>
    <div>지금 ${linkify(placeOf(here))} · <b>${esc(state)}</b></div>
    ${items.length ? `<div class="muted">지닌 보물: ${items.map(it => `${esc(it.name)}(${esc(boonSay(it))})`).join(', ')}</div>` : ''}
    ${h.spells.length ? `<div class="muted">아는 마법 ${h.spells.length}가지</div>` : ''}
  </div></div>
  <div class="pl-sec">소문</div>${rum.map(r => `<div class="pl-rumor">${esc(r.rumor)} ${!h.unit && r.action ? `<button data-advact="${r.action}" data-advtarget="${r.target || r.ref}">가 보기</button>` : ''}</div>`).join('') || '<div class="muted">둘레에서 들리는 소문이 없다.</div>'}
  ${(() => { const T = (S.llm?.talk || []).filter(x => x.hid === h.id).slice(-2).reverse(); const can = storyState().status?.config?.provider && storyState().status.config.provider !== 'off' && storyState().status.config.features.talk; return (T.length || can) ? `<div class="pl-sec">이야기 ${can && !h.unit ? '<button id="plTalk">주민과 이야기하기</button>' : ''}</div>${T.map(x => `<div class="pl-talk"><span class="muted">${yearText(x.y)} · ${esc(x.place)}</span>${esc(x.text).split('\n').join('<br>')}</div>`).join('') || '<div class="muted">아직 나눈 이야기가 없다.</div>'}` : ''; })()}
    <div class="pl-sec">최근 일</div>${log.map(e => `<div class="pl-log"><span class="muted">${yearText(e.y)}</span> ${linkify(e.text)}</div>`).join('') || '<div class="muted">아직 아무 일도 없었다.</div>'}
  <div class="row"><button id="plWait" ${h.unit ? 'class="primary"' : ''}>${h.unit ? '도착할 때까지 시간 흘리기' : '한 해 쉬기'}</button><button id="plFind">지도에서 보기</button><button id="plFollow" class="${G.follow ? 'primary' : ''}">${G.follow ? '따라가기 끄기' : '따라가기'}</button><button id="plQuit">모험 그만두기</button></div>`;
  el.querySelector('#plWait').onclick = () => { const b = el.querySelector('#plWait'); b.disabled = true; b.textContent = '시간이 흐르는 중…'; G.hooks.playerWait(() => { G.hooks.renderAdventure && G.hooks.renderAdventure(); }); };
  el.querySelector('#plFind').onclick = () => { G.hooks.centerOn && G.hooks.centerOn(h.x, h.y); };
  el.querySelector('#plFollow').onclick = () => { G.follow = !G.follow; if (G.follow && G.hooks.centerOn) G.hooks.centerOn(h.x, h.y); renderPlayer(el); };
  { const tb = el.querySelector('#plTalk'); if (tb) tb.onclick = () => { if (storyTalk(h, 'town')) { tb.disabled = true; tb.textContent = '이야기꾼이 쓰는 중…'; } }; }
  el.querySelector('#plQuit').onclick = () => { G.follow = false; leavePlayer(); };
  el.onclick = e => { const a = e.target.closest('[data-advact]'); if (a) playerAct(a.dataset.advact, a.dataset.advtarget); };
}
