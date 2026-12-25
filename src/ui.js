import { successionCharter } from './imperialSuccession.js';
// 연대기·백과·살펴보기
import { activeImmWounds, healedImmWounds } from './immwounds.js';
import { G, yearText } from './state.js';
import { lastAbout, R, J, CATS, spName, natName, heroName, featLabel, featName, skyName, worldName, placeOf, nameMode, townName, causesOf, effectsOf, plain } from './chron.js';
import { DESIRE } from './desires.js';
import { scribeLine, KINDS as SCRIBE_KINDS } from './scribe.js';
import { DOMAIN, GOV, TECH, TECHS, EFFECTS, ROLES, CURSE, techTier, eraName, NEED_TEXT } from './data.js';
import { BIOMES } from './planet.js';
import { SUFFIX, josa } from './lang.js';
import { DIET, speciesHere } from './life.js';
import { autonomyPartners, moralLabel, moralDetail, FACETS, moralScore, techContext, foodOf } from './civ.js';
import { BOND } from './gods.js';
import { heroAge } from './heroes.js';
import { isRenownedHero } from './heroStatus.js';
import { creatorEpisodes } from './creatorDossier.js';
import { GOAL_NAMES, goalText } from './goals.js';
import { partnersOf } from './trade.js';
import { nationPortrait } from './nationPortrait.js';
import { DRAGON_KINDS, dragonPower, dragonAge, DRAGON_LIFE, DRAGON_ALIGN, dragonAlign, alignName, BONDS, bondLabel } from './dragons.js';
import { phaseName, moonAngle } from './sky.js';
import { WAYS } from './withdraw.js';
import { KINDS, sagaHTML, indexOathStories } from './sagas.js';
import { warRecordLines } from './warrecords.js';
import { describeArch, likeOf, likePrefix } from './races.js';
import { bestiaryCount } from './monsters.js';
import { KINDS as HKINDS, hordeKind, rankOf, alignText } from './hordes.js';
import { downloadAge } from './export.js';
import { retellSaga, sagaPending } from './storyteller.js';
import { captureWorld } from './save.js';
import { bodyChunks, readWorldJSON, writeWorldJSON } from './worldFileJSON.js';
import { heroPortrait, beastPortrait, itemPortrait, sitePortrait, immPortrait, creatorPortrait, skyPortrait, hordePortrait, dragonPortrait, dragonFigure } from './portraits.js';
import { emblemSVG } from './emblem.js';

// 영웅이 이룬 주요 업적: 기록에 남은 것만 센다 (높은 공부터)
function heroFeats(x) {
  const S = G.S, out = [];
  const dSlain = (S.dragons || []).filter(d => d.killer && d.killer.t === 'h' && d.killer.id === x.id);
  const dHurt = (S.dragons || []).filter(d => !dSlain.includes(d) && (d.wounds || []).some(w => w.by && w.by.t === 'h' && w.by.id === x.id));
  const sealed = S.imms.filter(i => i.sealedBy === 'h:' + x.id);
  const iHurt = S.imms.filter(i => !sealed.includes(i) && (i.wounds || []).some(w => w.by === x.id));
  const beasts = (S.beasts || []).filter(b => b.killer === x.id);
  const hordes = (S.hordes || []).filter(w => w.slainBy === x.id);
  const made = (S.items || []).filter(it => it.maker && it.maker.t === 'h' && it.maker.id === x.id && !it.origin);
  const held = (S.items || []).filter(it => it.destroyed == null && it.holder.t === 'h' && it.holder.id === x.id);
  const nm = (arr, f) => arr.slice(0, 6).map(f).join(', ') + (arr.length > 6 ? ` 외 ${arr.length - 6}` : '');
  if (dSlain.length) out.push(`<b>드래곤을 베었다</b> — ${nm(dSlain, d => L('d', d.id, d.name) + ` <span class="muted">(${yr(d.died)})</span>`)}`);
  if (sealed.length) out.push(`<b>불멸자를 봉인했다</b> — ${nm(sealed, i => L('i', i.id, i.name) + ` <span class="muted">(${i.sealed != null ? yr(i.sealed) : i.sealedWas != null ? yr(i.sealedWas) + ' · 훗날 풀려남' : '훗날 풀려남'})</span>`)}`);
  if (iHurt.length) out.push(`<b>불멸자에게 상처를 입혔다</b> — ${nm(iHurt, i => L('i', i.id, i.name))}`);
  if (dHurt.length) out.push(`<b>드래곤에게 상처를 입혔다</b> — ${nm(dHurt, d => L('d', d.id, d.name))}`);
  if (beasts.length) out.push(`괴수를 쓰러뜨렸다 — ${nm(beasts, b => L('b', b.id, b.name))}`);
  if (hordes.length) out.push(`몬스터 무리를 쓸어버렸다 — ${nm(hordes, w => L('w', w.id, `${w.name} ${w.kind}`))}`);
  else if (x.slew) out.push(`몬스터 무리를 ${x.slew}번 쓸어버렸다`);
  if (x.conquests) out.push(`다른 나라의 도시를 ${x.conquests}번 빼앗았다`);
  if (x.role === 'ruler' && S.nations[x.nation]) out.push(`${L('n', x.nation, natName(S.nations[x.nation]))}의 ${GOV[S.nations[x.nation].gov].ruler} 자리에 올랐다`);
  if (x.darkLord != null) out.push(`<b style="color:#e07a6a">어둠의 군주가 되었다</b> — ${L('i', x.darkLord, S.imms[x.darkLord].name)}${josa(S.imms[x.darkLord].name, '을')} 섬긴다`);
  if (x.demigod != null) out.push(`${L('i', x.demigod, S.imms[x.demigod].name)}의 피를 이었다`);
  if (made.length) out.push(`보물을 만들었다 — ${nm(made, it => L('q', it.id, it.name))}`);
  if (held.length) out.push(`보물을 지녔다 — ${nm(held, it => L('q', it.id, it.name))}`);
  const dn = (x.pastGoals || []).filter(g => g.state === 'done').length + (x.goal && x.goal.state === 'done' ? 1 : 0);
  if (dn) out.push(`맹세를 ${dn}번 이루었다`);
  return out;
}
import { siteInfo, siteDesc } from './mysteries.js';
import { immCharacter } from './immlore.js';
import { adventureSeeds, rumorsNear, SEED_KINDS } from './adventure.js';
import { doctrineText } from './doctrine.js';
import { heldBy, HERO_ITEM_LIMIT, boonOf, boonSay, baneOf, gradeOf, holderLoc as holderLocUI } from './treasure.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 기록 속 이름: 「뜻」 보기에서는 나라·도시·땅 이름을 우리말 뜻으로 바꿔 보여 준다
const liveName = (t, id, name) => { if (nameMode() !== 'meaning' || !G.S) return name; try { if (t === 'n') return esc(natName(G.S.nations[id])); if (t === 't') return esc(townName(G.S.towns[id])); if (t === 'f') return esc(featLabel(+id)); } catch { } return name; };
const BASEJ = { 을: '을', 를: '을', 이: '이', 가: '이', 은: '은', 는: '은', 과: '과', 와: '과' };
export const linkify = text => esc(text).replace(/\{\{(\w):([\w]+)\|([^}]*)\}\}(을|를|이|가|은|는|과|와)?/g, (m, t, id, name, p) => {
  const shown = liveName(t, id, name);
  // 뜻 이름으로 바뀌었으면 뒤따르는 조사도 새 이름에 맞춘다
  const pj = p ? (shown !== name ? josa(shown.replace(/&[a-z]+;/g, ''), BASEJ[p]) : p) : '';
  return `<a class="ref" data-ref="${t}:${id}">${shown}</a>${pj}`;
});
// 보물의 등급을 별 개수로: 허름한 ★ … 전설의 ★★★★★★
// 보물이 지금 누구 손에 있는지 한마디로 (어떤 소유자 종류여도 화면이 멈추지 않게)
const holderWord = (S, it) => { const h = it.holder || {}; try {
  if (it.destroyed != null) return '세상에 없음';
  if (h.t === 'lost') return '잃어버림'; if (h.t === 'site') return '성소에 잠듦'; if (h.t === 'folk') return '백성이 지님';
  if (h.t === 'n') return esc(natName(S.nations[h.id])); if (h.t === 'h') return esc(heroName(S.heroes[h.id]));
  if (h.t === 'b') return esc(S.beasts[h.id].name) + '의 손'; if (h.t === 'w') return esc(S.hordes[h.id].name) + '의 손'; if (h.t === 'd') return esc(S.dragons[h.id].name) + '의 둥지';
} catch {} return ''; };
const gradeStars = it => '★'.repeat((it.power ?? 3) + 1);
const L = (t, id, name) => `<a class="ref" data-ref="${t}:${id}">${esc(name)}</a>`;
const yr = y => yearText(y);
const n0 = v => Math.round(v).toLocaleString('ko-KR');

export const ui = {
  filters: new Set(Object.keys(CATS)), minImp: 2, viewNation: null, dirtyChron: true, codexTab: 'imms', current: null,
};

export function initUI(map) {
  ui.map = map;
  // 초상 모서리 배지를 누르면 작은 툴팁 (줄·카드를 여는 클릭보다 먼저 잡는다)
  document.addEventListener('click', e => {
    const old = document.getElementById('pbTip');
    const b = e.target.closest && e.target.closest('.pbadge');
    if (!b) { if (old) old.remove(); return; }
    e.stopPropagation(); e.preventDefault();
    if (old) old.remove();
    const tip = document.createElement('div');
    tip.id = 'pbTip'; tip.className = 'pbtip'; tip.textContent = b.dataset.tip || b.getAttribute('data-tip') || '';
    document.body.appendChild(tip);
    const r = b.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    tip.style.top = (r.bottom + 6) + 'px';
  }, true);
  const fl = document.getElementById('cfilters');
  fl.innerHTML = Object.entries(CATS).map(([k, v]) => `<button class="on cat-${k}" data-cat="${k}">${v}</button>`).join('') +
    `<select id="impSel"><option value="3">큰 일만</option><option value="2" selected>중요한 일</option><option value="1">모든 일</option></select><select id="viewSel" title="누가 쓴 연대기인가: 창조주는 사실을, 나라의 기록자는 제 눈으로 본 것을 적는다"><option value="">창조주의 기록(사실)</option></select>`;
  fl.addEventListener('click', e => {
    const b = e.target.closest('button[data-cat]'); if (!b) return;
    const c = b.dataset.cat;
    if (e.shiftKey || e.altKey) { ui.filters = new Set([c]); fl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.cat === c)); }
    else { ui.filters.has(c) ? ui.filters.delete(c) : ui.filters.add(c); b.classList.toggle('on'); }
    ui.dirtyChron = true; renderChron();
  });
  document.getElementById('viewSel').addEventListener('change', e => { ui.viewNation = e.target.value === '' ? null : +e.target.value; ui.dirtyChron = true; renderChron(true); });
  document.getElementById('impSel').addEventListener('change', e => { ui.minImp = +e.target.value; ui.dirtyChron = true; renderChron(); });
  document.getElementById('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); });
  const CX = { ages: '시대', treasure: '보물', sites: '신비·성소', imms: '불멸자', races: '지성 종족', life: '생물', nations: '나라', heroes: '인물', faiths: '신앙', beasts: '괴수', dragons: '드래곤', hordes: '몬스터 세력', spells: '마법', myth: '저주·예언', places: '지명', sky: '하늘' };
  const cn = document.getElementById('codexNav');
  cn.innerHTML = Object.entries(CX).map(([k, v]) => `<button data-cx="${k}" class="${k === ui.codexTab ? 'on' : ''}">${v}</button>`).join('');
  cn.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; ui.codexTab = b.dataset.cx; cn.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderCodex(); });
  document.body.addEventListener('click', e => {
    const chain = e.target.closest('[data-place-chain]');
    if (chain) return openChain(Number(chain.dataset.placeChain));
    const ex = e.target.closest('[data-export]'); if (ex) { const v = ex.dataset.export; downloadAge(ui.map, v === 'all' ? null : G.S.ages[+v]); return; }
    const sg = e.target.closest('[data-saga]'); if (sg) { openSaga(+sg.dataset.saga); return; }
    const ai = e.target.closest('[data-ai]'); if (ai) { openAI(ai.dataset.ai); return; }
    const gen = e.target.closest('[data-sagagen]'); if (gen) { const id = +gen.dataset.sagagen, sgn = G.S.sagas[id]; const r = sgn && retellSaga(sgn); G.toast && G.toast(r === 'off' ? '이야기꾼이 꺼져 있습니다. 위쪽 「✒ 이야기꾼」에서 연결(Claude Code 등)을 켠 뒤 다시 눌러 주세요.' : r === 'busy' ? '이미 각색 중입니다.' : r === 'full' ? '부탁한 각색이 너무 많이 밀려 있습니다. 몇 편이 끝난 뒤 다시 눌러 주세요.' : '✒ 각색을 부탁했습니다. 끝나면 이 자리에 나타납니다.'); if (r === 'queued') openSaga(id); return; }
    const sw = e.target.closest('[data-sagasw]'); if (sw) { const id = +sw.dataset.sagasw; (ui.sagaRaw || (ui.sagaRaw = {}))[id] = !ui.sagaRaw[id]; openSaga(id); return; }
    const a = e.target.closest('[data-ref]'); if (!a) return;
    e.preventDefault();
    if (a.closest('#reader')) document.getElementById('reader').hidden = true;
    inspect(a.dataset.ref, true);
  });
  document.getElementById('readerClose').onclick = () => { document.getElementById('reader').hidden = true; };
  document.getElementById('reader').addEventListener('click', e => { if (e.target.id === 'reader') e.target.hidden = true; });
  document.getElementById('readerSave').onclick = () => { if (ui.readingSaga == null && ui.readingAI) { const b = new Blob([ui.readingAI.md], { type: 'text/markdown' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ui.readingAI.title + '.md'; a.click(); return; } const s = G.S.sagas[ui.readingSaga]; const t = G.S.llm?.sagas?.[ui.readingSaga]; if (s && t && !(ui.sagaRaw && ui.sagaRaw[ui.readingSaga])) { const b = new Blob([t], { type: 'text/markdown' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${s.title} (각색).md`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; } if (s) downloadSagas([s], `${s.title}.html`); };
  document.getElementById('btnAI').onclick = sendToAI;
  { const sel = document.getElementById('advKind'); sel.innerHTML += Object.entries(SEED_KINDS).map(([k, v]) => `<option value="${k}">${v.icon} ${v.name}</option>`).join(''); sel.onchange = renderAdventure; }
  document.getElementById('advRefresh').onclick = renderAdventure;
  document.getElementById('advList').addEventListener('click', e => {
    const go = e.target.closest('[data-advgo]'); if (go) { const [x, y] = go.dataset.advgo.split(',').map(Number); ui.map.centerOn(x, y, 3); ui.map.sel = { x, y }; return; }
    const card = e.target.closest('[data-advref]'); if (card && !e.target.closest('a')) inspect(card.dataset.advref, true);
  });
  document.getElementById('btnGuide2').onclick = openGuide;
  document.getElementById('btnAIOpen').onclick = async () => {
    let S = null;
    await G.hooks.withFileDialog('AI가 움직인 세계 읽기', async ({ signal, status }) => {
      const r = await fetch('worlds/ai.json', { cache: 'no-store', signal }); if (!r.ok) throw new Error('아직 AI가 저장한 세계가 없습니다');
      const got = await readWorldJSON(bodyChunks(r.body), { signal, progress: n => status(`세계 읽는 중 · ${(n / 1048576).toFixed(1)} MiB`) });   // 512MB가 넘어도 한 글로 만들지 않고 나눠 읽는다
      if (!got || got.seed == null) throw new Error('세계 파일이 아닙니다');
      S = got;
    });
    if (S) window.dispatchEvent(new CustomEvent('nw-load-world', { detail: S }));
  };
  document.getElementById('sagaSearch')?.addEventListener('input', renderSagas);
  document.getElementById('btnBook').onclick = () => { const l = G.S.sagas || []; if (!l.length) { G.toast && G.toast('아직 엮인 이야기가 없습니다. 큰 전쟁이나 영웅의 일생이 끝나면 책이 쓰입니다.'); return; } downloadSagas(l, `${G.S.worldName ? G.S.worldName.name : '세계'}의 이야기책.html`); G.toast && G.toast(`이야기 ${l.length}편을 내려받습니다.`); };
  document.getElementById('chronList').addEventListener('click', e => {
    const c = e.target.closest('[data-chain]'); if (c) return openChain(+c.dataset.chain);
    const g = e.target.closest('[data-goto]'); if (!g) return;
    const [x, y] = g.dataset.goto.split(',').map(Number); map.centerOn(x, y, 3); map.sel = { x, y };
  });
  G.ui = { onLog: () => { ui.dirtyChron = true; } };
}

export function showTab(t) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(d => d.classList.toggle('on', d.id === 'tab-' + t));
  if (t === 'codex') renderCodex();
  if (t === 'chron') renderChron(true);
  if (t === 'adv') renderAdventure();
  if (t === 'saga') { renderSagas(); loadAIStories(); ui.unread = 0; document.getElementById('sagaBadge').textContent = ''; }
}

// ── 이야기책 ──
// ── 모험의 씨앗 ──
export function renderAdventure() {
  const S = G.S; if (!S) return;
  const kind = document.getElementById('advKind').value;
  let list = adventureSeeds({ limit: kind ? 60 : 40 });
  if (kind) list = list.filter(s => s.kind === kind);
  const stars = d => '★'.repeat(d) + '<span class="muted">' + '★'.repeat(5 - d) + '</span>';
  document.getElementById('advList').innerHTML = list.map(s => {
    const k = SEED_KINDS[s.kind];
    return `<div class="adv-card" data-advref="${s.ref}"><div class="adv-h"><span class="adv-ic">${k.icon}</span><b>${esc(s.title)}</b><span class="adv-k">${k.name}</span></div>
      <div class="adv-t">${esc(s.text)}</div>
      <div class="adv-f"><span>난이도 ${stars(s.diff)}</span><span class="muted">${esc(s.where || '')}${s.dist != null ? ` · ${Math.round(s.dist)}칸` : ''}</span></div>
      <div class="adv-f"><span class="muted">얻는 것: ${esc(s.reward || '')}</span><span><button data-advgo="${s.loc.x},${s.loc.y}">지도</button></span></div></div>`;
  }).join('') || '<p class="muted">아직 찾아갈 만한 것이 없습니다. 세월이 흐르면 생겨납니다.</p>';
}
export function renderSagas() {
  const q = (document.getElementById('sagaSearch')?.value || '').trim().toLocaleLowerCase();
  const list = (G.S.sagas || []).filter(s => !q || (s.title + ' ' + s.subtitle).toLocaleLowerCase().includes(q))
    .sort((a,b) => b.year - a.year || b.id - a.id);
  const seen = ui.seenSagas || (ui.seenSagas = new Set());
  document.getElementById('sagaList').innerHTML = list.map(s => `<div class="saga-item ${seen.has(s.id) ? '' : 'new'}" data-saga="${s.id}"><div class="t">『${esc(s.title)}』</div><div class="s">${esc(s.subtitle)}</div></div>`).join('') || (q ? '<p class="muted">일치하는 이야기가 없습니다.</p>' : '<p class="muted">아직 쓰인 이야기가 없습니다. 세월이 흐르면 큰 이야기들이 생겨납니다.</p>');
}
// ── AI가 각색한 이야기 (MCP 서버가 stories/에 남긴 것) ──
const storyDir = () => 'stories/' + encodeURIComponent(String(G.S.seed).replace(/[^\w가-힣-]/g, '_')) + '/';
let aiIndex = [];
export async function loadAIStories() {
  const el = document.getElementById('aiList'); if (!el || !G.S) return;
  try {
    const r = await fetch(storyDir() + 'index.json', { cache: 'no-store' });
    aiIndex = r.ok ? await r.json() : [];
  } catch { aiIndex = []; }
  // 게임 안의 이야기꾼이 각색한 책도 같은 목록에 올린다(번호는 llm:책번호)
  const mine = Object.entries(G.S.llm?.sagas || {}).filter(([id]) => G.S.sagas?.[+id]).map(([id, md]) => { const sg = G.S.sagas[+id]; const t = /^#\s*(.+)/m.exec(md); return { id: 'llm:' + id, title: (t ? t[1].trim() : sg.title), subtitle: sg.subtitle, kind: 'retold' }; });
  aiIndex = [...aiIndex, ...mine];
  el.innerHTML = aiIndex.length ? `<div class="ai-head">AI가 각색한 이야기</div>` + aiIndex.slice().reverse().map(s => `<div class="saga-item ai" data-ai="${s.id}"><div class="t">『${esc(s.title)}』</div><div class="s">${esc(s.subtitle || '')} · ${esc({ myth: '신화', epic: '서사시', tragedy: '비극', chronicle: '연대기', song: '노래', legend: '전설', retold: '이야기꾼의 각색' }[s.kind] || s.kind)}</div></div>`).join('') + `<div class="ai-head">시뮬레이터가 엮은 이야기</div>` : '';
}
async function openAI(id) {
  if (String(id).startsWith('llm:')) { const sid = +String(id).slice(4); (ui.sagaRaw || (ui.sagaRaw = {}))[sid] = false; openSaga(sid); return; }
  const s = aiIndex.find(x => String(x.id) === String(id)); if (!s) return;
  let md = '';
  try { md = await (await fetch(storyDir() + s.file, { cache: 'no-store' })).text(); } catch { md = '(이야기를 읽지 못했습니다)'; }
  ui.readingSaga = null; ui.readingAI = { title: s.title, md };
  document.getElementById('readerBody').innerHTML = mdHTML(md, s);
  document.getElementById('reader').hidden = false;
  document.querySelector('#reader .book').scrollTop = 0;
}
// 아주 작은 마크다운: 제목, 문단, 인용, 굵게·기울임, 가로줄
// 작은 마크다운: 제목, 문단, 인용, 목록, 표, 코드, 굵게·기울임·코드, 가로줄
function mdBody(md) {
  const inl = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
  const lines = md.replace(/\r/g, '').split('\n');
  let h = '', i = 0, para = [];
  const flush = () => { if (para.length) { h += `<p>${para.map(inl).join('<br>')}</p>`; para = []; } };
  while (i < lines.length) {
    const raw = lines[i], l = raw.trim();
    if (/^```/.test(l)) { flush(); const buf = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]); i++; h += `<pre>${esc(buf.join('\n').replace(/^ {3}/gm, ''))}</pre>`; continue; }
    if (!l) { flush(); i++; continue; }
    if (/^#\s/.test(l)) { flush(); h += `<h2>${inl(l.replace(/^#\s+/, ''))}</h2>`; i++; continue; }
    if (/^#{2,}\s/.test(l)) { flush(); h += `<h3>${inl(l.replace(/^#+\s+/, ''))}</h3>`; i++; continue; }
    if (/^(---|\*\*\*)$/.test(l)) { flush(); h += '<hr>'; i++; continue; }
    if (/^\|/.test(l)) { flush(); const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++].trim()); const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()); h += '<table class="md">' + rows.filter(r => !/^\|[\s:|-]+\|$/.test(r)).map((r, k) => `<tr>${cells(r).map(c => k === 0 ? `<th>${inl(c)}</th>` : `<td>${inl(c)}</td>`).join('')}</tr>`).join('') + '</table>'; continue; }
    if (/^>/.test(l)) { flush(); const buf = []; while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].trim().replace(/^>\s?/, '')); h += `<blockquote>${buf.map(inl).join('<br>')}</blockquote>`; continue; }
    if (/^([-*]|\d+\.)\s/.test(l)) {
      flush(); const ol = /^\d+\./.test(l); const items = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (/^([-*]|\d+\.)\s/.test(t) && !/^\s{3,}/.test(lines[i])) { items.push([t.replace(/^([-*]|\d+\.)\s+/, '')]); i++; }
        else if (t && /^\s{2,}/.test(lines[i]) && items.length) { if (/^```/.test(t)) { const buf = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++].trim()); i++; items[items.length - 1].push({ pre: buf.join('\n') }); } else { items[items.length - 1].push(t.replace(/^>\s?/, '')); i++; } }
        else if (!t && i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1])) i++;
        else break;
      }
      h += `<${ol ? 'ol' : 'ul'}>${items.map(it => `<li>${it.map(x => typeof x === 'string' ? inl(x) : `<pre>${esc(x.pre)}</pre>`).join('<br>')}</li>`).join('')}</${ol ? 'ol' : 'ul'}>`;
      continue;
    }
    para.push(l); i++;
  }
  flush();
  return h;
}
function mdHTML(md, s) {
  const h = mdBody(md), titled = /^<h2>/.test(h);
  const sub = `<div class="sub">${esc(s.subtitle || '')} · AI가 각색함</div>`;
  return titled ? h.replace('</h2>', '</h2>' + sub) : `<h2>『${esc(s.title)}』</h2>` + sub + h;
}
// AI 안내: 게임 시작 창과 이야기책 탭에서 연다
export async function openGuide() {
  let md = '';
  try { md = await (await fetch('AI_연결_안내.md', { cache: 'no-store' })).text(); } catch { md = '# AI 안내\n\n안내 파일(AI_연결_안내.md)을 읽지 못했습니다.'; }
  ui.readingSaga = null; ui.readingAI = { title: 'AI 연결 안내', md };
  document.getElementById('readerBody').innerHTML = mdBody(md);
  document.getElementById('reader').hidden = false;
  document.querySelector('#reader .book').scrollTop = 0;
}
// 지금 브라우저에서 돌고 있는 세계의 짧은 상태 (MCP의 world_status가 읽는다)
function worldMeta() {
  const S = G.S; if (!S) return null;
  return { seed: S.seed, world: S.worldName ? S.worldName.name : '이름 없는 행성', year: yearText(S.year), mortalYear: S.mortalStart != null && S.year >= S.mortalStart ? S.year - S.mortalStart + 1 : null, era: S.era, nations: S.nations.filter(n => n.fallen == null).length, heroes: S.heroes.filter(h => h.alive).length, at: Date.now() };
}
// 게임 서버가 있을 때만 15초마다 알린다. 서버 없이 열렸으면(GitHub Pages 등) 한 번 실패한 뒤 멈춘다.
// 한 번이라도 닿았던 서버는 껐다 켤 수 있으니, 끊겨도 계속 알린다.
let noServer = false, served = false;
setInterval(() => { const m = worldMeta(); if (m && !noServer) fetch('api/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) }).then(r => { if (r.ok) served = true; else if (r.status === 404 || r.status === 405 || r.status === 501) noServer = true; }).catch(() => { if (!served) noServer = true; }); }, 15000);
async function sendToAI() {
  const btn = document.getElementById('btnAI'); if (btn.disabled) return;
  btn.disabled = true; const label = btn.textContent; btn.textContent = '보내는 중…';
  // 파일 창이 떠 있는 동안 세계의 시간이 멈추므로, 나눠 적는 사이에 세계가 바뀌지 않는다
  try { await G.hooks.withFileDialog('AI에게 세계 보내기', async ({ signal, status }) => { try {
    const chunks = [];
    await writeWorldJSON(captureWorld(), c => { chunks.push(new Blob([c])); }, { signal, progress: n => status(`세계를 적는 중 · ${(n / 1048576).toFixed(1)} MiB`) });
    status('보내는 중…');
    fetch('api/meta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(worldMeta()) }).catch(() => {});
    const r = await fetch('api/world', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: new Blob(chunks, { type: 'application/json' }), signal });
    if (!r.ok) throw new Error(r.status);
    G.toast && G.toast('세계를 AI 쪽으로 보냈습니다. 연결된 AI에게 「판월드 세계를 불러와 이야기를 각색해 줘」라고 말해 보세요.');
  } catch (e) { if (e.name === 'AbortError') throw e; G.toast && G.toast('보내지 못했습니다. tools/serve.py 서버로 열었는지 확인하세요. (' + e.message + ')'); } }); }
  finally { btn.disabled = false; btn.textContent = label; }
}
export function openSaga(id) {
  const s = G.S.sagas[id]; if (!s) return;
  (ui.seenSagas || (ui.seenSagas = new Set())).add(id);
  ui.readingSaga = id;
  const llm = G.S.llm?.sagas?.[id], showRaw = ui.sagaRaw && ui.sagaRaw[id];
  const gen = sagaPending(id) ? `<button disabled>✒ 각색 중…</button>` : `<button class="sagagen" data-sagagen="${id}">✒ ${llm ? 'AI로 다시 각색하기' : 'AI로 각색하기'}</button>`;
  const sw = `<div class="sub">${llm ? `<button class="sagasw" data-sagasw="${id}">${showRaw ? '✒ 이야기꾼의 각색본 보기' : '원문(기록) 보기'}</button> ` : ''}${gen}</div>`;
  document.getElementById('readerBody').innerHTML = llm && !showRaw
    ? mdBody(llm).replace(/<\/h2>/, () => `</h2><div class="sub">${esc(s.subtitle)} · ✒ 이야기꾼의 각색</div>${sw}`)
    : `<h2>『${esc(s.title)}』</h2><div class="sub">${esc(s.subtitle)}</div>${sw}` + s.paras.map((p, i) => `<p${i === 0 && s.epigraph ? ' class="epigraph"' : ''}>${linkify(p)}</p>`).join('');
  if (llm && !/^<h2>/.test(mdBody(llm)) && !showRaw) document.getElementById('readerBody').innerHTML = `<h2>『${esc(s.title)}』</h2><div class="sub">${esc(s.subtitle)} · ✒ 이야기꾼의 각색</div>${sw}` + mdBody(llm);
  if (s.kind === 'hero' || s.kind === 'tragedy' || s.kind === 'tyrant') {
    const stories = indexOathStories(G.S.chron)(s);
    const appendix = stories.map(lines => `<details><summary>맹세의 발자취 (${lines.length}걸음)</summary>` +
      lines.map(line => '<p>' + linkify(line) + '</p>').join('') + '</details>').join('');
    document.getElementById('readerBody').insertAdjacentHTML('beforeend', appendix);
  }
  if (s.kind === 'war') {
    const w = G.S.warlog?.[+s.key.slice(4)];
    if (w) {
      const lines = warRecordLines(w);
      document.getElementById('readerBody').insertAdjacentHTML('beforeend', '<details><summary>전투 기록 (' + lines.length +
        '건)</summary>' + lines.map(line => '<p>' + linkify(line) + '</p>').join('') + '</details>');
    }
  }
  document.getElementById('reader').hidden = false;
  document.querySelector('#reader .book').scrollTop = 0;
  renderSagas();
}
export function downloadSagas(list, fname) {
  const blob = new Blob([sagaHTML(list)], { type: 'text/html' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function sagaArrived() {
  ui.unread = (ui.unread || 0) + 1;
  const tabOn = document.getElementById('tab-saga').classList.contains('on');
  if (tabOn) renderSagas(); else document.getElementById('sagaBadge').textContent = ui.unread;
}

// 한 일의 까닭(위)과 그 일이 부른 일(아래)을 책장처럼 펼쳐 보인다
export function openChain(k) {
  const C = G.S.chron, e = C[k]; if (!e) return;
  const row = (j, cls, d) => `<div class="chn ${cls}" style="margin-left:${Math.min(d, 4) * 14}px"><span class="yy">${yr(C[j].y)}</span>${linkify(C[j].text)}</div>`;
  const up = causesOf(k, 6, 20).reverse(), down = effectsOf(k, 3, 30);
  const maxUp = up.reduce((m, x) => Math.max(m, x.depth), 0);
  document.getElementById('readerBody').innerHTML = `<h2>까닭과 이어진 일</h2><div class="sub">연대기에 남은 한 일이 무엇에서 비롯되었고, 무엇으로 이어졌는가</div>`
    + (up.length ? `<h3 class="chnh">▲ 이 일의 까닭</h3>` + up.map(x => row(x.k, 'cause', maxUp - x.depth)).join('') : `<p class="muted">이 일에 기록된 까닭은 없습니다.</p>`)
    + `<h3 class="chnh">● 이 일</h3>` + row(k, 'now', maxUp)
    + (down.length ? `<h3 class="chnh">▼ 이 일이 부른 일 (${down.length}${down.length >= 30 ? '+' : ''})</h3>` + down.map(x => row(x.k, 'effect', maxUp + x.depth)).join('') : `<p class="muted">이 일에서 이어진 기록은 아직 없습니다.</p>`);
  document.getElementById('reader').hidden = false;
}

function fillViewSel() {
  const sel = document.getElementById('viewSel'), S = G.S; if (!sel || !S) return;
  const list = S.nations.filter(n => n.capital != null).sort((a, b) => (a.fallen != null) - (b.fallen != null) || b.towns.length - a.towns.length).slice(0, 40);
  const key = list.map(n => n.id).join(',');
  if (sel.dataset.key === key) return;
  sel.dataset.key = key;
  sel.innerHTML = '<option value="">창조주의 기록(사실)</option>' + list.map(n => `<option value="${n.id}">${esc(plain(natName(n)))}의 기록자${n.fallen != null ? ' (멸망)' : ''}</option>`).join('');
  sel.value = ui.viewNation == null ? '' : String(ui.viewNation);
}
// 지금 진행 중인 이야기: 길을 떠난 영웅 두세 명. 누르면 지도에서 길을 따라가고, 「결말까지 보기」는 그 여정이 끝나면 시간을 멈춘다
// 한 곳의 수백 년: 같은 자리에 선 옛 도시와 새 도시, 그 도시들에 일어난 큰일을 한 줄기로 읽는다
function placeHistory(tw) {
  const S = G.S, C = S.chron;
  const chain = new Set([tw.id]);
  for (let t = tw; t && t.onRuinsOf != null && !chain.has(t.onRuinsOf); t = S.towns[t.onRuinsOf]) chain.add(t.onRuinsOf);
  for (let t = tw; t && t.rebuiltAs != null && !chain.has(t.rebuiltAs); t = S.towns[t.rebuiltAs]) chain.add(t.rebuiltAs);
  for (const t of S.towns) if (t.region === tw.region) chain.add(t.id);
  const ev = new Map();
  for (const id of chain) for (const k of (G.idx['t:' + id] || [])) { const e = C[k]; if (e.imp >= 2) ev.set(k, e); }
  // 같은 괴수·무리가 거듭 덮친 일은 처음 한 줄과 횟수로 줄인다
  const seenRaid = new Map(), rows = [];
  for (const [k, e] of [...ev.entries()].sort((a, b) => a[0] - b[0])) {
    const who = e.cat === 'war' ? e.refs.find(r => 'bdw'.includes(r[0])) : null;
    if (who && /덮쳤다|하늘을 덮/.test(plain(e.text))) { const f = seenRaid.get(who); if (f) { f.n++; f.last = e.y; continue; } const row = [k, e, { n: 1, last: e.y }]; seenRaid.set(who, row[2]); rows.push(row); continue; }
    rows.push([k, e]);
  }
  const keep = rows.length > 16 ? [...rows.slice(0, 5), null, ...rows.slice(-10)] : rows;
  const linked = rows.filter(([k, e]) => Number.isInteger(e.c) && C[e.c]?.challenge === 'done');
  if (rows.length < 2 && !linked.length) return '';
  const towns = [...chain].map(i => S.towns[i]).sort((a, b) => a.founded - b.founded);
  const head = towns.length > 1 ? `<p class="muted">이 자리에는 ${towns.map(t => L('t', t.id, t.name) + (t.ruined != null ? '(' + yr(t.ruined) + ' 몰락)' : '')).join(' → ')}${josaI(towns[towns.length - 1].name) === '을' ? '이' : '가'} 차례로 섰다.</p>` : '';
  return `<div class="hist"><div class="live-h">이 땅의 역사</div>${head}${linked.map(([k, e]) => `<button type="button" data-place-chain="${k}">${yr(e.y)} 왕위 교체의 까닭</button>`).join('')}${keep.map(r => r ? `<div class="pl-log"><span class="muted">${yr(r[1].y)}</span> ${linkify(r[1].text)}${r[2] && r[2].n > 1 ? ` <span class="muted">(이후 ${yr(r[2].last)}까지 ${r[2].n - 1}번 더)</span>` : ''}</div>` : '<div class="muted">…</div>').join('')}</div>`;
}
export function renderLive() {
  const el = document.getElementById('liveStories'), S = G.S; if (!el || !S) return;
  const us = S.units.filter(u => u.type === 'hero' && !u.done && S.heroes[u.hero]?.alive && u.quest && u.quest.kind !== 'return').sort((a, b) => S.heroes[b.hero].fame - S.heroes[a.hero].fame).slice(0, 3);
  const key = us.map(u => u.id).join(',') + '|' + (G.runUntil ? G.runUntil.unit : '') + '|' + (ui.map && ui.map.trackUnit);
  if (el.dataset.key === key) return; el.dataset.key = key;
  el.innerHTML = us.length ? '<div class="live-h">지금 벌어지는 일</div>' + us.map(u => {
    const h = S.heroes[u.hero], k = lastAbout(['h:' + h.id], 40, e => /떠났다|나섰|길을 떠/.test(plain(e.text)));
    const say = k != null ? S.chron[k].text : `${J(R.h(h), '이')} 길을 가고 있다.`;
    return `<div class="live"><span class="lt">${linkify(say)}</span><span class="lb"><button data-follow="${u.id}:${h.id}" title="지도에서 이 여정을 따라간다">⌖ 따라가기</button><button data-runto="${u.id}:${h.id}" title="이 여정이 끝날 때까지 시간을 흘리고, 끝나면 멈춘다">▶ 결말까지 보기</button></span></div>`;
  }).join('') : '';
}
export function renderChron(force) {
  if (!ui.dirtyChron && !force) return;
  ui.dirtyChron = false;
  const el = document.getElementById('chronList');
  if (!el.offsetParent && !force) return;
  fillViewSel(); renderLive();
  const C = G.S.chron, out = [], vn = ui.viewNation != null && G.S.nations[ui.viewNation] ? ui.viewNation : null;
  // 되풀이되는 일(같은 분야에서 같은 대상들이 잇달아 나오는 기록 3번 이상)은 가장 새것 한 줄로 묶고, 「↻」를 누르면 펼친다
  const runs = new Map(), skip = new Set(), ex = ui.expandRuns || (ui.expandRuns = new Set());
  { const ks = []; for (let k = C.length - 1; k >= 0 && ks.length < 700; k--) { const e = C[k]; if (e.imp >= ui.minImp && ui.filters.has(e.cat)) ks.push(k); }
    const key = k => C[k].cat + '|' + C[k].refs.slice().sort().join(',');
    for (let i = 0; i < ks.length;) { let j = i + 1; const kk = key(ks[i]); while (j < ks.length && key(ks[j]) === kk) j++;
      if (j - i >= 3 && C[ks[i]].refs.length >= 2 && !ex.has(ks[i])) { runs.set(ks[i], ks.slice(i, j)); for (let m = i + 1; m < j; m++) skip.add(ks[m]); } i = j; } }
  for (let k = C.length - 1; k >= 0 && out.length < 250; k--) {
    const e = C[k];
    if (e.imp < ui.minImp || !ui.filters.has(e.cat) || skip.has(k)) continue;
    let shown = e.text, mark = '';
    if (vn != null) {
      const w = scribeLine(k, vn);
      if (w.text == null) { if (w.kind === 'softened') { out.push(`<div class="ev imp${e.imp} scribe-gap"><div class="when"><span>${yr(e.y)}</span><span class="cat cat-${e.cat}">${CATS[e.cat]}</span><span class="gap" title="사실: ${esc(plain(e.text))}">⚖ 적지 않음</span></div></div>`); } continue; }
      shown = w.text;
      if (shown !== e.text) mark = `<span class="gap" title="사실: ${esc(plain(e.text))}">⚖ ${SCRIBE_KINDS[w.kind]}</span>`;
    }
    const note = G.S.llm?.notes?.[k];
    out.push(`<div class="ev imp${e.imp}"><div class="when"><span>${yr(e.y)}</span><span class="cat cat-${e.cat}">${CATS[e.cat]}</span>${mark}${runs.has(k) ? `<span class="run" data-run="${k}" title="같은 일이 ${runs.get(k).length}번 있었다: ${runs.get(k).map(x => yr(C[x].y)).reverse().join(', ')}. 눌러서 펼치기">↻ ×${runs.get(k).length}</span>` : ''}${e.x != null ? `<span class="goto" data-goto="${e.x},${e.yy}" title="지도에서 보기">⌖</span>` : ''}${e.c != null || (G.kids && G.kids[k]) ? `<span class="chain" data-chain="${k}" title="이 일의 까닭과 이어진 일">⛓</span>` : ''}</div><div class="txt">${linkify(shown)}</div>${note && vn == null ? `<div class="llm-note"><span class="muted">✒ 이야기꾼의 기록</span>${mdBody(note.text)}</div>` : ''}</div>`);
  }
  el.innerHTML = out.join('') || '<p class="muted">아직 기록이 없습니다.</p>';
}
document.addEventListener('click', e => {
  const f = e.target.closest && e.target.closest('[data-follow]'); if (f) { const [u, h] = f.dataset.follow.split(':').map(Number); G.hooks.followStory && G.hooks.followStory(u, h); renderLive(); return; }
  const g = e.target.closest && e.target.closest('[data-runto]'); if (g) { const [u, h] = g.dataset.runto.split(':').map(Number); G.hooks.runStory && G.hooks.runStory(u, h); renderLive(); return; }
});
document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('.run'); if (r) { (ui.expandRuns || (ui.expandRuns = new Set())).add(+r.dataset.run); ui.dirtyChron = true; renderChron(true); } });

// ── 백과 ─────────────────────────────
function thumb(ref) {
  const S = G.S, [t, id] = ref.split(':');
  try { const v = t === 'h' ? heroPortrait(S.heroes[id]) : t === 'b' ? beastPortrait(S.beasts[id]) : t === 'q' ? itemPortrait(S.items[id]) : t === 'x' ? sitePortrait(S.sites[id]) : t === 'd' ? dragonPortrait(S.dragons[id]) : t === 'i' ? immPortrait(S.imms[id]) : t === 'o' ? creatorPortrait() : t === 'w' ? hordePortrait(S.hordes[id]) : t === 'n' ? emblemSVG(S.nations[id],26) : ''; return v ? `<span class="thumb">${v}</span>` : ''; } catch { return ''; }
}
function row(ref, left, right, dead) { return `<div class="row-item ${dead ? 'dead' : ''}" data-ref="${ref}"><span class="rl">${['h', 'b', 'q', 'x', 'i', 'o', 'w', 'n', 'd'].includes(ref[0]) ? thumb(ref) : ''}<span>${left}</span></span><span class="r">${right || ''}</span></div>`; }

export function renderCodex() {
  const S = G.S, el = document.getElementById('codexList');
  let h = '';
  switch (ui.codexTab) {
    case 'imms':
      {
        const worshipN = im => S.nations.filter(n => n.fallen == null && n.faith != null && S.faiths[n.faith].deity === im.id).length;
        const line = (i, sub) => row('i:' + i.id, `<span class="nm"><span>${sub ? '<span class="muted">└ 권속</span> ' : ''}<b>${esc(i.name)}</b></span>${i.title ? `<span class="muted ttl">${esc(i.title)}</span>` : ''}</span>`, `영역: ${DOMAIN[i.domain].name} · 상태: ${stateWord(i)}${worshipN(i) ? ` · 섬기는 나라 ${worshipN(i)}` : ''}`, i.state === 'sealed' || i.state === 'slain');
        const elders = S.imms.filter(i => i.tier === 0 && i.state !== 'waiting');
        const orphans = S.imms.filter(i => i.tier === 1 && i.state !== 'waiting' && (i.lord == null || S.imms[i.lord].tier !== 0) && !elders.some(e => e.id === i.creator));
        h = row('o:0', `<span class="nm"><span><b>${esc(S.creator.name)}</b></span><span class="muted ttl">${esc(S.creator.title)}</span></span>`, '태초의 신 · 관조')
          + `<h3 class="muted">불멸자 ${elders.length} · 권속 ${S.imms.filter(i => i.tier === 1).length}</h3>`
          + elders.map(e => line(e, false) + S.imms.filter(x => x.tier === 1 && (x.lord === e.id || (x.lord == null && x.creator === e.id))).map(x => line(x, true)).join('')).join('')
          + (orphans.length ? `<h3 class="muted">주인을 떠난 권속</h3>` + orphans.map(x => line(x, true)).join('') : '')
          + (() => { const mh = S.heroes.filter(h => h.lifespan === Infinity && !S.species[h.sp].ageless && (h.alive || h.away)); return mh.length ? `<h3 class="muted">불멸을 얻은 필멸자</h3>` + mh.map(h => row('h:' + h.id, esc(heroName(h)), h.alive ? `${heroAge(h)}살 · 세상을 거닒` : awayWord(h.away))).join('') : ''; })()
          + (() => { const as = S.species.filter(s => s.sentient && s.ageless); return as.length ? `<h3 class="muted">늙지 않는 종족</h3>` + as.map(s => row('s:' + s.id, esc(spName(s)), s.gone ? '세상을 떠남' : `${S.nations.filter(n => n.fallen == null && n.sp === s.id).length}개 나라 · 조정자`)).join('') : ''; })();
      }
      if (S.imms.some(i => i.state === 'waiting')) h += `<p class="muted">아직 내려오지 않은 불멸자가 하늘 너머에 있습니다.</p>`;
      break;
    case 'races':
      h = S.species.filter(s => s.sentient).map(s => row('s:' + s.id, `<b>${esc(spName(s))}</b> <span class="muted">${s.arch ? esc(likePrefix(s) + archName(s)) : esc(s.form || '')}</span>`, s.gone ? WAYS[s.gone.way] : s.leaving ? '떠나는 중' : `${natCount(s)}개 나라`, s.extinct != null || !!s.gone)).join('') || '<p class="muted">아직 지성 종족이 없습니다.</p>';
      break;
    case 'life': {
      const list = S.species.filter(s => !s.sentient).sort((a, b) => (a.extinct != null) - (b.extinct != null) || b.total - a.total);
      const mons = (S.hordes || []).filter(x => x.gone == null).sort((a, b) => b.size - a.size), bs = S.beasts.filter(b => b.alive).sort((a, b) => b.power - a.power);
      h = `<h3>몬스터</h3><p class="muted">무리 짓는 몬스터 ${new Set(mons.map(x => x.kind)).size}종 ${mons.length}무리 · 홀로 사는 괴수 ${bs.length}마리 — 모두 보기는 「몬스터 세력」·「괴수」 탭</p>` + mons.slice(0, 12).map(x => row('w:' + x.id, `${esc(x.name)} ${esc(x.kind)} <span class="muted">${rankOf(x)}</span>`, alignText(x.moral))).join('') + bs.slice(0, 8).map(b => row('b:' + b.id, esc(b.name), b.dormant ? '잠듦' : '괴수')).join('') + '<h3>생물</h3>' +
      `<p class="muted">살아 있는 생물 ${list.filter(s => s.extinct == null).length}종 · 사라진 생물 ${list.filter(s => s.extinct != null).length}종</p>` + list.slice(0, 300).map(s => row('s:' + s.id, `${esc(spName(s))}${s.names.length ? ` <span class="muted">${esc(s.label)}</span>` : ''}`, `${DIET[s.diet]} · ${originWord(s)}`, s.extinct != null)).join('');
      break;
    }
    case 'nations': {
      const list = S.nations.slice().sort((a, b) => (a.fallen != null) - (b.fallen != null) || b.pop - a.pop);
      h = list.slice(0, 400).map(n => row('n:' + n.id, `<span style="color:hsl(${n.hue},70%,70%)">■</span> ${esc(natName(n))}`, n.fallen != null ? `${yr(n.founded)} – ${yr(n.fallen)}` : `${n.towns.length}도시 · ${n0(n.pop)}명 · ${moralLabel(n.moral)}`, n.fallen != null)).join('') || '<p class="muted">아직 나라가 없습니다.</p>';
      break;
    }
    case 'heroes': {
      const renowned = [], people = [];
      for (const x of S.heroes) (isRenownedHero(x) ? renowned : people).push(x);
      const rows = list => list.sort((a, b) => (!a.alive) - (!b.alive) || b.fame - a.fame || b.id - a.id).slice(0, 150)
        .map(x => row('h:' + x.id, `${x.legend ? '<span style="color:#7fe8ff">★</span> ' : ''}${esc(heroName(x))}`, `${x.legend ? '전설 · ' : ''}${ROLES[x.role] || ''} · ${x.alive ? heroAge(x) + '살' : x.away ? awayWord(x.away) : '죽음'} · 명성 ${Math.round(x.fame)}`, !x.alive)).join('');
      h = '<h3>이름을 남긴 영웅</h3>' + (rows(renowned) || '<p class="muted">아직 이름을 남긴 영웅이 없습니다.</p>');
      const open = el.querySelector('details.codex-people')?.open;
      const monsters=(S.hordeHeroes||[]).slice().sort((a,b)=>!!a.end-!!b.end||b.first-a.first||b.id-a.id).slice(0,150);
      if (monsters.length)h+='<h3>몬스터 무리의 영웅</h3>'+monsters.map(x=>
        row('u:'+x.id,esc(x.name)+' · '+esc(x.title),esc(S.hordes[x.horde]?.name||'')+' · '+esc(S.hordes[x.horde]?.kind||'')+(x.end?' · 활동 기록 종료':''),!!x.end)).join('');
      if (people.length) h += '<details class="codex-people"' + (open ? ' open' : '') + '><summary>그 밖의 인물</summary>' + rows(people) + '</details>';
      break;
    }
    case 'faiths':
      h = (S.faiths || []).map(f => row('r:' + f.id, `<b>${esc(f.name)}</b> <span class="muted">${esc(f.meaning)}</span>`, `${esc(f.deity != null ? S.imms[f.deity].name : S.creator.name + ' (창조주)')} · ${S.nations.filter(n => n.fallen == null && n.faith === f.id).length}개 나라`)).join('') || '<p class="muted">아직 신앙이 없습니다.</p>';
      break;
    case 'beasts':
      h = `<p class="muted">살아 있는 괴수 ${S.beasts.filter(b => b.alive).length} · 쓰러진 괴수 ${S.beasts.filter(b => !b.alive).length} · 도감 ${bestiaryCount()}종</p>` + S.beasts.slice().sort((a, b) => (!a.alive) - (!b.alive) || b.power - a.power).map(b => row('b:' + b.id, esc(b.name), b.alive ? (b.dormant ? '잠듦' : `습격 ${b.kills}번`) : '죽음', !b.alive)).join('') || '<p class="muted">괴수가 없습니다.</p>';
      break;
    case 'dragons': {
      const ds = S.dragons || [], live = ds.filter(d => d.alive);
      h = `<p class="muted">다른 세계에서 건너온 드래곤. 태초의 불멸자 수만큼 있으며, 저마다 한 불멸자의 정반대 속성을 지닙니다. ${DRAGON_LIFE.min.toLocaleString()}~${DRAGON_LIFE.max.toLocaleString()}년을 살지만 그 수명은 아무도 미리 알지 못하며, 하나가 죽으면 500년 뒤 같은 속성의 드래곤이 옵니다.<br>살아 있는 드래곤 ${live.length} (${['good', 'neutral', 'evil'].map(a => `<b style="color:${DRAGON_ALIGN[a].color}">${DRAGON_ALIGN[a].name}</b> ${live.filter(d => dragonAlign(d) === a).length}`).join(' · ')}) · 떠난 드래곤 ${ds.length - live.length} · 아직 오지 않은 자리 ${(S.dragonSlots || []).filter(s => s.cur == null).length}</p>`
        + (ds.length ? ds.slice().sort((a, b) => (!a.alive) - (!b.alive) || dragonPower(b) - dragonPower(a)).map(d => { const k = DRAGON_KINDS[d.from]; return row('d:' + d.id, `<span class="nm"><span><span style="color:${k.color}">🐉</span> <b>${esc(d.name)}</b></span><span class="muted ttl">${esc(d.title)}</span></span>`, `${k.name}의 드래곤 · <b style="color:${DRAGON_ALIGN[dragonAlign(d)].color}">${alignName(d)}</b> · ${d.alive ? `${dragonAge(d).toLocaleString()}살 · 힘 ${Math.round(dragonPower(d))}` : linkify(d.cause || '떠났다')}`, !d.alive); }).join('') : '<p class="muted">아직 드래곤이 오지 않았습니다.</p>');
      break;
    }
    case 'hordes': {
      const all = S.hordes || [], live = all.filter(x => x.gone == null);
      h = `<p class="muted">살아 있는 무리 ${live.length} (선한 ${live.filter(x => x.moral > 0.2).length} · 사악한 ${live.filter(x => x.moral < -0.2).length} · 주인을 섬기는 ${live.filter(x => x.master).length}) · 사라진 무리 ${all.length - live.length} · 도감 ${HKINDS.length}종</p>` + all.slice().sort((a, b) => (a.gone != null) - (b.gone != null) || b.size - a.size).slice(0, 300).map(x => row('w:' + x.id, `<b>${esc(x.name)}</b> ${esc(x.kind)} <span class="muted">${rankOf(x)}</span>`, x.gone != null ? ({ slain: '토벌됨', hid: '숨어듦', pushed: '물러남', dwindled: '사라짐', master: '흩어짐' })[x.goneWhy] || '사라짐' : `${alignText(x.moral)} · ${Math.round(x.size)}`, x.gone != null)).join('') || '<p class="muted">아직 몬스터 무리가 없습니다.</p>';
      break;
    }
    case 'spells':
      h = S.spells.map(s => row('m:' + s.id, `${esc(s.name)} <span class="muted">${esc(s.native)}</span>`, `${EFFECTS[s.effect]} ${'★'.repeat(s.power)} · ${s.knownBy.length}개 나라`)).join('');
      break;
    case 'myth':
      h = `<h3 class="muted">축복</h3>` + S.curses.filter(c => c.kind === 'bless').map(c => row('c:' + c.id, esc(c.name), `${'◆'.repeat(c.power || 3)} · ${c.active ? '살아 있음' : '사라짐'}`, !c.active)).join('') +
        `<h3 class="muted">저주</h3>` + S.curses.filter(c => c.kind !== 'bless').map(c => row('c:' + c.id, esc(c.name), `${'◆'.repeat(c.power || 3)} · ${c.active ? '살아 있음' : '풀림'}`, !c.active)).join('') +
        `<h3 class="muted">예언</h3>` + S.props.map(p => row('p:' + p.id, esc(plainShort(p.text)), p.fulfilled != null ? '이루어짐' : p.failed != null ? '빗나감' : '기다리는 중', p.failed != null)).join('');
      break;
    case 'treasure':
      h = `<p class="muted">세상에 남은 보물 ${(S.items || []).filter(it => it.destroyed == null).length}개 · 사라진 보물 ${(S.items || []).filter(it => it.destroyed != null).length}개. 지도의 「보물」 레이어에서 자리를 볼 수 있습니다.</p>` + (S.items || []).slice().sort((a, b) => (a.destroyed != null) - (b.destroyed != null) || b.power - a.power).map(it => row('q:' + it.id, `${esc(it.name)} <span class="muted">${esc(it.native)}</span> <span class="stars" title="${esc(gradeOf(it))}" style="color:#e6c15a">${gradeStars(it)}</span>`, it.destroyed != null ? '세상에 없음' : holderWord(S, it), it.destroyed != null)).join('') || '<p class="muted">아직 보물이 없습니다.</p>';
      break;
    case 'ages': {
      const A = (S.ages || []).slice().reverse();
      h = A.length ? `<p class="muted">지성의 시대는 세상의 흐름에 따라 여러 갈래로 나뉜다. 10년마다 지난 30년을 돌아보고, 가장 두드러진 흐름이 시대의 이름이 된다.</p><p><button data-export="all">지성의 시대 전체 자료 내보내기</button> <span class="muted">시대마다 「자료」를 누르면 그 시대의 게임용 자료(JSON)와 설정집(HTML)을 내려받습니다.</span></p>` + A.map((a, ri) => `<div class="ev imp3"><div class="when"><span>${yr(a.start)} – ${a.end != null ? yr(a.end) : '지금'} · ${(a.end ?? S.year) - a.start}년</span>${a.ref ? `<a class="ref" data-ref="${a.ref}">관련 보기</a>` : ''}<button data-export="${S.ages.indexOf(a)}" style="margin-left:auto;font-size:11px;padding:1px 7px">자료 내보내기</button></div><div class="txt"><b>${esc(a.name)}</b> — ${linkify(a.why)}</div></div>`).join('') : '<p class="muted">아직 지성의 시대가 오지 않았습니다.</p>';
      break;
    }
    case 'sites':
      h = S.sites.map(s => row('x:' + s.id, `${esc(s.kind)} <span class="muted">「${esc(s.name)}」</span>`, s.sanctum ? '은거처' : s.mystery ? '신비' : '성소')).join('') || '<p class="muted">아직 없습니다.</p>';
      break;
    case 'places':
      h = G.P.features.filter(f => featName(f.id)).sort((a, b) => b.area - a.area).map(f => row('f:' + f.id, esc(featName(f.id)), `${(G.S.fnames[f.id] || []).length}개의 이름`)).join('') || '<p class="muted">아직 이름 붙은 땅이 없습니다.</p>';
      break;
    case 'sky':
      h = `<div class="card"><h3>세상</h3>${namesTable(G.S.worldName ? [G.S.worldName, ...(G.S.worldNames || [])] : (G.S.worldNames || []))}` +
        [...S.sky.suns, ...S.sky.moons].map(b => `<h3>${esc(b.desc)}</h3><div class="ptwrap" style="width:70px">${skyPortrait(b.key)}</div>${namesTable(S.skyNames[b.key] || [])}${b.period ? `<p class="muted">공전 ${b.period}일</p>` : ''}`).join('') + '</div>';
      break;
  }
  el.innerHTML = h;
}
const plainShort = t => t.replace(/\{\{\w:[\w]+\|([^}]*)\}\}/g, '$1').slice(0, 42) + (t.length > 42 ? '…' : '');
const natCount = s => G.S.nations.filter(n => n.fallen == null && n.sp === s.id).length;
function stateWord(i) { const wounds = activeImmWounds(i).length; return ({ active: '세상을 거닒', withdrawn: i.hidingSince != null && wounds ? '상처 입고 숨음' : '은거', sealed: '봉인됨', waiting: '오지 않음', aiding: '세상에 나와 돕는 중', fallen: '타락함', slain: '창조주의 손에 지워짐' }[i.state]) + (wounds ? ` · 상처 ${wounds}` : ''); }
function originWord(s) {
  const S = G.S, o = s.origin;
  if (o.type === 'created') return `${S.imms[o.by]?.name ?? '?'}의 창조`;
  if (o.type === 'hybrid') return '혼혈';
  if (o.type === 'magic') return '마법으로 빚음';
  if (o.awakenedBy != null) return `${S.imms[o.awakenedBy].name}이 깨움`;
  return o.type === 'evolved' ? '진화' : o.type === 'seeded' ? '태초의 씨앗' : '자연 발생';
}
function namesTable(list) {
  if (!list.length) return '<p class="muted">아직 이름이 없다.</p>';
  return list.map(n => `<div class="kv"><span class="k">${esc(langName(n.lang))}</span><span><b>${esc(n.name)}</b>${n.meaning ? ` — 뜻: ${esc(n.meaning)}` : ''}${n.by ? ` <span class="muted">(${byLink(n.by)}, ${yr(n.year)})</span>` : ''}</span></div>`).join('');
}
function langName(id) { const l = G.S.langs[id]; return l ? (l.name || `말 ${id}`) : '?'; }
function byLink(by) {
  if (!by) return ''; const [t, id] = by.split(':'); const S = G.S;
  const o = { i: S.imms, n: S.nations, h: S.heroes, s: S.species }[t]?.[id]; if (!o) return '';
  const nm = t === 'n' ? natName(o) : t === 'h' ? heroName(o) : t === 's' ? spName(o) : o.name;
  return L(t, id, nm);
}

// ── 살펴보기 ─────────────────────────
function history(ref, n = 60) {
  const ks = (G.idx && G.idx[ref]) || [];
  if (!ks.length) return '<p class="muted">남은 기록이 없다.</p>';
  return ks.slice(-n).reverse().map(k => { const e = G.S.chron[k]; return `<div class="ev imp${e.imp}"><div class="when"><span>${yr(e.y)}</span><span class="cat cat-${e.cat}">${CATS[e.cat]}</span></div><div class="txt">${linkify(e.text)}</div></div>`; }).join('');
}
function moralHtml(m) {
  return `<div><b>${moralLabel(m)}</b> <span class="muted">${moralDetail(m)}</span></div>` + Object.entries(FACETS).map(([k, [p, nn]]) => {
    const v = m[k]; const left = v < 0 ? 50 + v * 50 : 50, w = Math.abs(v) * 50;
    return `<div class="mbar"><span>${nn}</span><span class="bar"><i style="left:${left}%;width:${w}%;background:${v >= 0 ? '#6fa8ff' : '#ff6b5b'}"></i></span><span class="r">${p}</span></div>`;
  }).join('');
}
// 드래곤의 선악: 선함·중립·악함 셋 중 하나, 가운데를 기준으로 정도를 함께 보인다
const alignBar = d => {
  const A = DRAGON_ALIGN[dragonAlign(d)], v = Math.max(-1, Math.min(1, d.moral));
  const left = v < 0 ? 50 + v * 50 : 50, w = Math.abs(v) * 50;
  return `<span class="bar mb1"><i style="left:${left}%;width:${w}%;background:${A.color}"></i></span> <b style="color:${A.color}">${A.name}</b> <span class="muted">(${v.toFixed(2)})</span>`;
};
const statBar = (v, max = 10) => `<span class="bar"><i style="left:0;width:${v / max * 100}%;background:var(--gold)"></i></span> ${v}`;

// 이야기꾼이 남긴 묘사
const llmDesc = ref => { const t = G.S?.llm?.desc?.[ref]; return t ? `<div class="llm-note"><span class="muted">✒ 이야기꾼의 묘사</span>${mdBody(t)}</div>` : ''; };
export function inspect(ref, center) {
  const S = G.S, P = G.P;
  const [t, idS] = ref.split(':'); const id = t === 'k' ? idS : +idS;
  ui.current = ref;
  let h = '', at = null;
  switch (t) {
    case 'i': {
      const i = S.imms[id], d = DOMAIN[i.domain];
      h = `<h2>${esc(i.name)}</h2><div class="sub">${esc(i.title || '')} · ${d.name}의 불멸자${i.tier ? ' (권속)' : ''}</div>
      <div class="kv"><span class="k">상태</span><span>${stateWord(i)}${i.sanctum ? ` — ${placeOf(i.sanctum.region).replace(/\{\{(\w):(\w+)\|([^}]*)\}\}/g, (m, a, b, c) => L(a, b, c))}의 ${esc(i.sanctum.kind)}` : ''}</span>
      <span class="k">성품</span><span>${['kind', 'stern', 'fickle', 'cruel', 'calm'].includes(i.temper) ? { kind: '자비로운', stern: '엄격한', fickle: '변덕스러운', cruel: '잔혹한', calm: '고요한' }[i.temper] : ''} · 선악 ${i.moral >= 0.3 ? '선함' : i.moral <= -0.3 ? '악함' : '중간'}</span>
      <span class="k">힘</span><span>${statBar(Math.round(i.power), 12)}</span>
      ${i.linger ? `<span class="k">머무는 성향</span><span>${{ early: '일찍 물러나는 이', normal: '할 일을 마치면 물러나는 이', long: '오래 머무는 이', ages: '여러 시대를 거니는 이' }[i.linger]}</span>` : ''}
      <span class="k">강림</span><span>${i.descended != null ? yr(i.descended) : '아직'}</span>
      ${i.withdrew != null ? `<span class="k">은거</span><span>${yr(i.withdrew)}</span>` : ''}
      ${(() => {
        const schism = i.schism, target = schism?.target;
        if (target?.t !== 'i' && target?.t !== 'o') return '';
        const enemy = target.t === 'o' ? L('o', 0, S.creator.name) : S.imms[target.id] ? L('i', target.id, S.imms[target.id].name) : '';
        return enemy ? '<span class="k">반역의 대상</span><span>' + enemy + (schism.state === 'pending' ? ' · 도전 중' : '') + '</span>' : '';
      })()}
      ${i.lord != null ? `<span class="k">주군</span><span>${L('i', i.lord, S.imms[i.lord].name)}</span>` : ''}</div>
      <h3>인물</h3>${immCharacter(i).map(p => `<p>${esc(p)}</p>`).join('')}
      ${immDeeds(i)}
      <h3>다른 불멸자들과의 관계</h3>` + S.imms.filter(o => o !== i && i.rel[o.id] != null).sort((a, b) => (i.rel[b.id] || 0) - (i.rel[a.id] || 0)).map(o => {
        const v = i.rel[o.id], b = i.bonds[o.id];
        return `<div class="kv"><span class="k">${L('i', o.id, o.name)}</span><span>${b ? `<span class="tag">${BOND[b]}</span>` : ''} <span class="bar"><i style="left:${v < 0 ? 50 + v / 2 : 50}%;width:${Math.abs(v) / 2}%;background:${v >= 0 ? '#6fa8ff' : '#ff6b5b'}"></i></span> ${v}</span></div>`;
      }).join('');
      if (i.home != null) at = P.regions[i.sanctum ? i.sanctum.region : i.home];
      break;
    }
    case 's': {
      const s = S.species[id];
      const lifespan = s.lifespan === Infinity || s.ageless ? '늙지 않음 (사고나 살해가 아니면 영원히 산다)' : `약 ${n0(s.lifespan)}년`;
      h = `<h2>${esc(spName(s))}</h2><div class="sub">${esc(s.label)}${s.extinct != null ? ' · 사라짐' : ''}</div>
      <p>${esc(s.form ? s.form + '. ' : '')}${esc(s.desc || describeShort(s))}${s.wonderSay ? ' ' + esc(s.wonderSay) + '.' : ''}</p>
      <div class="kv"><span class="k">먹이</span><span>${DIET[s.diet]}</span><span class="k">사는 곳</span><span>${s.fly ? '하늘을 난다 · ' : ''}${{ sea: '바다', land: '뭍', amph: '물과 뭍', cave: '땅속 동굴', deep: '깊은 바다 밑' }[s.habitat]}${s.wonder ? ' · <b>경이로운 생명</b>' : ''}, ${Math.round(s.tmin)}~${Math.round(s.tmax)}℃</span>
      <span class="k">몸집</span><span>${statBar(Math.round(s.size * 10))}</span><span class="k">지능</span><span>${statBar(Math.round(s.intel * 10))}</span><span class="k">마력 소질</span><span>${statBar(Math.round(s.magic * 10))}</span>
      <span class="k">수명</span><span>${lifespan}</span><span class="k">기원</span><span>${originLong(s)}</span>
      <span class="k">나타남</span><span>${yr(s.born)}${s.sapient != null ? ` · 지성 ${yr(s.sapient)}` : ''}</span>${s.extinct != null ? `<span class="k">사라짐</span><span>${yr(s.extinct)}</span>` : ''}
      ${s.gone ? `<span class="k">물러남</span><span>${WAYS[s.gone.way]} · ${yr(s.gone.year)}${s.gone.name ? ` — 「${esc(s.gone.name)}」${s.gone.meaning ? '(' + esc(s.gone.meaning) + ')' : ''}` : ''}${s.gone.way !== 'depart' ? (s.gone.found ? ' · 찾아낸 이가 있다' : ' · 아무도 길을 모른다') : ''}</span>` : ''}
      ${s.leaving ? `<span class="k">떠나는 중</span><span>${WAYS[s.leaving.way]} (${yr(s.leaving.start)}부터)</span>` : ''}
      ${s.sentient && !s.gone && !s.leaving && s.weary ? `<span class="k">세월의 무게</span><span>${statBar(Math.round(Math.min(1, s.weary) * 10))}</span>` : ''}
      ${!s.sentient ? `<span class="k">퍼진 곳</span><span>${s.range}개 지역</span>` : `<span class="k">나라</span><span>${S.nations.filter(n => n.fallen == null && n.sp === s.id).slice(0, 30).map(n => L('n', n.id, natName(n))).join(', ') || '없음'}</span>`}</div>
      ${s.arch ? `<h3>기질</h3><p>${esc(describeArch(s))}</p>${s.customs ? `<p class="muted">풍습: ${esc(s.customs.join(' · '))}</p>` : ''}` : ''}
      <h3>이름들</h3>${namesTable(s.names)}`;
      if (s.home != null) at = P.regions[s.home];
      break;
    }
    case 'n': {
      const n = S.nations[id], sp = S.species[n.sp], r = S.heroes[n.ruler], cap = S.towns[n.capital];
      const partners = partnersOf(n);
      const portrait = nationPortrait(n, S, P, partners);
      const portraitHtml = portrait.length ? '<h3>나라의 모습</h3>' + portrait.map(({ label, text }) => `<p><b>${esc(label)}</b> · ${esc(text)}</p>`).join('') : '';
      h = `<span class="nation-emblem">${emblemSVG(n,92)}</span><h2 style="color:hsl(${n.hue},70%,72%)">${esc(natName(n))}</h2><div class="sub">뜻: ${esc(n.meaning)} · ${L('s', sp.id, spName(sp))}의 나라 · ${esc(S.langs[n.lang].name || '')}</div>${portraitHtml}
      <div class="kv"><span class="k">세움</span><span>${yr(n.founded)}${n.parent != null ? ` (${L('n', n.parent, natName(S.nations[n.parent]))}에서 갈라짐)` : ''}</span>${n.fallen != null ? `<span class="k">무너짐</span><span>${yr(n.fallen)}</span>` : ''}
      <span class="k">${GOV[n.gov].ruler}</span><span>${r ? L('h', r.id, heroName(r)) : '없음'}</span><span class="k">수도</span><span>${cap ? L('t', cap.id, cap.name) : '-'}</span>
      <span class="k">인구</span><span>${n0(n.pop)}명 · ${n.towns.length}개 정착지</span><span class="k">안정</span><span>${statBar(Math.round(n.stability * 10))}${n.hunger > 0.03 ? ` · <b style="color:#d9822b">굶주림 ${Math.round(Math.min(1, n.hunger) * 100)}%</b>` : ''}</span>
      <span class="k">신앙</span><span>${n.faith != null ? L('r', n.faith, S.faiths[n.faith].name) + ` (${S.faiths[n.faith].deity != null ? L('i', S.faiths[n.faith].deity, S.imms[S.faiths[n.faith].deity].name) : esc(S.creator.name) + ' · 창조주'})` : '없음'}</span>
      <span class="k">전쟁 중</span><span>${n.wars.map(x => L('n', x, natName(S.nations[x]))).join(', ') || '없음'}</span>
      <span class="k">동맹</span><span>${n.allies.map(x => L('n', x, natName(S.nations[x]))).join(', ') || '없음'}</span>
      ${autonomyPartners(n).map(({ other, pact }) => '<span class="k">자치·공동방위</span><span>' + L('n', other.id, natName(other)) + ' · ' + yr(pact.until) + ' 만료 예정 · 별도 통치</span>').join('')}
      <span class="k">교역 상대</span><span>${partners.slice(0, 6).map(p => `${L('n', p.nation.id, natName(p.nation))} <span class="muted">(${p.vol >= 8 ? '활발' : p.vol >= 4 ? '꾸준' : '드묾'})</span>`).join(', ') || '없음'}</span>
      <span class="k">기술 단계</span><span>${eraName(techTier(n))}</span>
      ${n.techCollapse ? `<span class="k">기술의 단절</span><span>${yr(n.techCollapse.year)} · ${eraName(n.techCollapse.from)}에서 ${eraName(n.techCollapse.to)}로 후퇴. ${n.techCollapse.recovered != null ? (n.techCollapse.kind === 'catastrophe' ? '재앙' : '전쟁') + ' 이전 단계 회복: ' + yr(n.techCollapse.recovered) : n.fallen != null ? '회복하기 전에 나라가 사라졌다.' : S.year < n.techCollapse.until ? '장인과 전승 기반을 다시 세우는 중.' : '남은 기술에서 연구를 다시 시작했다.'}</span>` : ''}
      <span class="k">기술</span><span>${n.tech.map(k => `<span class="tag">${TECH[k].name}</span>`).join('') || '없음'}</span>
      ${n.fallen == null ? `<span class="k">다음 기술</span><span>${nextTechHtml(n)}</span>` : ''}
      <span class="k">마법</span><span>${n.spells.map(x => L('m', x, S.spells[x].name)).join(', ') || '없음'}</span></div>
      ${n.successionCrisis ? (() => { const q = n.successionCrisis, rival = S.heroes[q.claimant]; return '<h3>승계 위기</h3><p>' + L('h', rival.id, heroName(rival)) + ' 지지 도시: ' + q.backers.filter(i => S.towns[i]?.nation === n.id && S.towns[i]?.ruined == null).map(i => L('t', i, S.towns[i].name)).join(' · ') + '</p>'; })() : ''}
      <h3>성향</h3>${moralHtml(n.moral)}
      ${n.fallen != null ? (() => {
        const mine = S.towns.filter(t => t.origNation === n.id || t.lastNation === n.id);
        const ruins = mine.filter(t => t.ruined != null && t.rebuiltAs == null), others = mine.filter(t => t.ruined == null);
        const names = Object.entries(S.fnames).filter(([, ns]) => ns.some(x => x.lang === n.lang)).map(([f]) => +f);
        return `<h3>남은 흔적</h3><p>${J(esc(natName(n)), '은')} ${yr(n.fallen)}에 사라졌다.</p><div class="kv">${ruins.length ? `<span class="k">폐허와 흔적</span><span>${ruins.slice(0, 15).map(t => L('t', t.id, t.name)).join(', ')}</span>` : ''}${others.length ? `<span class="k">남의 땅이 된 옛 도시</span><span>${others.slice(0, 15).map(t => `${L('t', t.id, t.name)} <span class="muted">(${esc(S.nations[t.nation].name)})</span>`).join(', ')}</span>` : ''}${names.length ? `<span class="k">그들의 말로 남은 땅 이름</span><span>${names.slice(0, 12).map(f => L('f', f, featLabel(f))).join(', ')}</span>` : ''}${n.faith != null && S.nations.some(m => m.fallen == null && m.faith === n.faith) ? `<span class="k">이어진 신앙</span><span>${L('r', n.faith, S.faiths[n.faith].name)}</span>` : ''}</div>`;
      })() : ''}
      ${(() => { const m = Object.entries(n.memory || {}).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 8); if (!m.length) return ''; const who = k => { const [t, i] = k.split(':'); return t === 'n' ? L('n', +i, natName(S.nations[+i])) : t === 'i' ? L('i', +i, S.imms[+i].name) : t === 'd' && S.dragons[+i] ? L('d', +i, S.dragons[+i].name) + ' <span class="muted">(드래곤)</span>' : t === 'h' && S.heroes[+i] ? L('h', +i, heroName(S.heroes[+i])) : esc(k); }; return `<h3>잊지 않은 것들</h3><div class="kv">${m.map(([k, v]) => `<span class="k">${who(k)}</span><span style="color:${v < 0 ? '#e08a7a' : '#8ad08a'}">${v < 0 ? (v < -50 ? '깊은 원한' : '원한') : (v > 50 ? '깊은 은혜' : '고마움')} (${Math.round(v)})</span>`).join('')}</div>`; })()}
      <h3>정착지</h3>${n.towns.map(x => S.towns[x]).sort((a, b) => b.pop - a.pop).slice(0, 40).map(t2 => `${L('t', t2.id, t2.name)} <span class="muted">${n0(t2.pop)}</span>`).join(' · ')}
      <h3>이웃과의 사이</h3>${Object.keys(n.contact).map(Number).filter(x => S.nations[x].fallen == null).sort((a, b) => (n.rel[b] || 0) - (n.rel[a] || 0)).slice(0, 14).map(x => `<div class="kv"><span class="k">${L('n', x, S.nations[x].name)}</span><span>${relWord(n.rel[x] || 0)} (${Math.round(n.rel[x] || 0)})</span></div>`).join('')}`;
      if (cap) at = cap;
      break;
    }
    case 't': {
      const tw = S.towns[id], n = S.nations[tw.nation];
      const shopState = S.workshops?.[id], shop = shopState?.nation === n.id && tw.ruined == null ? shopState : null;
      const pact = shop?.agreement;
      const charter = tw.workshopCharter?.nation === n.id ? tw.workshopCharter : null;
      const separation = S.workshopTreaties?.[n.id];
      const charterLine = charter ? '<span class="k">시장 자치권</span><span>' + (charter.review ? '재검토 중' : '조합이 운영 규칙을 정하고 전시 징발을 면함') +
        '</span>' : separation?.town === tw.id ? '<span class="k">평화 독립</span><span>' + L('n', separation.from, natName(S.nations[separation.from])) + '에서 합의로 독립' +
        (separation.trade ? ' · 부품 공급 ' + separation.years + '해' : '') + '</span>' : '';
      const workshopLine = !shop ? '' : '<span class="k">증기 공방</span><span>' +
        (shop.idle ? '가동 중단' : shop.formed != null ? '공방 조합' : '운영 정착 중') +
        (pact ? ' · 도시 몫 ' + Math.round(pact.share * 100) + '% · 납품 ' + pact.deliveries + '해' : shop.proposal ? ' · 조정과 협상 중' : '') + '</span>';
      h = `<h2>${esc(tw.name)}</h2><div class="sub">${tw.meaning ? '뜻: ' + esc(tw.meaning) + ' · ' : ''}${tw.ruined != null ? (S.year - tw.ruined >= 250 ? '흔적만 남음' : '폐허') : townWord(tw.pop)}</div>${tw.ruined != null ? `<p>${yr(tw.ruined)}에 사라졌다. ${tw.ruinWhy ? linkify(tw.ruinWhy) : ''}${tw.rebuiltAs != null ? ` 훗날 그 자리에 ${L('t', tw.rebuiltAs, S.towns[tw.rebuiltAs].name)}${josaI(S.towns[tw.rebuiltAs].name) === '을' ? '이' : '가'} 세워졌다.` : S.year - tw.ruined >= 250 ? ' 이제는 무너진 돌 몇 개와 이름만 전해진다.' : ' 무너진 성벽과 그을린 돌이 그대로 남아 있다.'}</p>` : ''}${tw.onRuinsOf != null ? `<p class="muted">옛 ${L('t', tw.onRuinsOf, S.towns[tw.onRuinsOf].name)}의 터 위에 세워졌다.</p>` : ''}
      <div class="kv"><span class="k">나라</span><span>${L('n', n.id, natName(n))}${n.capital === tw.id ? ' (수도)' : ''}</span><span class="k">사는 이들</span><span>${L('s', tw.sp, spName(S.species[tw.sp]))}</span>
      <span class="k">인구</span><span>${n0(tw.pop)}</span><span class="k">세움</span><span>${yr(tw.founded)}${tw.origNation !== tw.nation ? ` (처음엔 ${L('n', tw.origNation, natName(S.nations[tw.origNation]))})` : ''}</span>
      <span class="k">충성</span><span>${statBar(Math.round(tw.loyalty * 10))}</span><span class="k">곳</span><span>${linkPlace(tw.region)}</span>
      ${tw.ruined == null && n.fallen == null ? foodLine(tw, n) : ''}${workshopLine}${charterLine}${successionCharter(tw,n) ? '<span class="k">승계 자치권</span><span>지방 징집권 보장 · ' + yr(successionCharter(tw,n).until) + ' 만료</span>' : ''}</div>${placeHistory(tw)}`;
      at = tw; break;
    }
    case 'h': {
      const x = S.heroes[id], n = S.nations[x.nation], sm = Math.max(10, ...Object.values(x.stats)) > 10 ? 20 : 10;
      const party = (x.party || []).filter(i => S.heroes[i]?.alive), carried = heldBy('h', x.id);
      h = `<h2>${x.legend ? '<span style="color:#7fe8ff">★</span> ' : ''}${esc(heroName(x))}</h2><div class="sub">${x.legend ? '<span style="color:#7fe8ff">전설의 영웅</span> · ' : ''}${x.meaning ? '이름의 뜻: ' + esc(x.meaning) + ' · ' : ''}${esc(x.family)} 가문 · ${ROLES[x.role] || ''}</div>
      <div class="kv"><span class="k">종족</span><span>${L('s', x.sp, spName(S.species[x.sp]))}</span><span class="k">나라</span><span>${L('n', n.id, natName(n))}</span>
      <span class="k">나이</span><span>${x.alive ? heroAge(x) + '살' : x.away ? `${heroAge(x)}살 · ${awayWord(x.away)} (${yr(x.awayYear)})` : `${yr(x.born)} – ${yr(x.died)}`}${x.lifespan === Infinity ? ' · 늙지 않음' : ''}</span>
      ${!x.alive ? `<span class="k">죽음</span><span>${linkify(x.cause || '')}</span>` : ''}
      <span class="k">성격</span><span>${x.traits.map(t2 => `<span class="tag">${t2}</span>`).join('')}</span>
      <span class="k">힘</span><span>${statBar(x.stats.str, sm)}</span><span class="k">지혜</span><span>${statBar(x.stats.wis, sm)}</span><span class="k">마력</span><span>${statBar(x.stats.mag, sm)}</span><span class="k">매력</span><span>${statBar(x.stats.cha, sm)}</span><span class="k">야망</span><span>${statBar(x.stats.amb, sm)}</span>
      <span class="k">마법</span><span>${x.spells.map(s => L('m', s, S.spells[s].name)).join(', ') || '없음'}</span><span class="k">명성</span><span>${Math.round(x.fame)}</span>
      ${(() => { const fs = heroFeats(x); return fs.length ? `<span class="k">업적</span><span>${fs.join('<br>')}</span>` : ''; })()}
      ${x.dragonBond ? `<span class="k">드래곤과의 인연</span><span><b>${bondLabel(x.dragonBond.kind, x.dragonBond.state)}</b> — ${L('d', x.dragonBond.d, S.dragons[x.dragonBond.d].name)} <span class="muted">(${DRAGON_KINDS[S.dragons[x.dragonBond.d].from].name}의 드래곤${x.dragonBond.state !== 'pending' && x.dragonBond.met ? ' · ' + yr(x.dragonBond.met) : ''})</span></span>` : ''}
      ${x.desire ? `<span class="k">욕망</span><span><b>${DESIRE[x.desire.kind]}</b> <span class="muted">(${esc(x.desire.why || '')} · ${yr(x.desire.since)}부터 · ${{ open: '품은 채', done: '이룸', broken: '꺾임' }[x.desire.state]})</span></span>` : ''}
      ${x.goal ? `<span class="k">목적</span><span><b>${GOAL_NAMES[x.goal.kind]}</b> — ${linkify(goalText(x.goal))} <span class="muted">(${yr(x.goal.since)}부터 · ${({ open: '좇는 중', done: '이룸', lost: '남이 먼저 이룸', failed: '이루지 못함', abandoned: '맹세를 버림' }[x.goal.state] || '끝남')})</span></span>` : ''}
      ${(x.pastGoals || []).length > (x.goal && x.goal.state !== 'open' ? 1 : 0) ? `<span class="k">지난 맹세</span><span>${x.pastGoals.slice(0, x.goal && x.goal.state !== 'open' ? -1 : undefined).map(g => `${linkify(g.line.replace(/겠다는$/, '겠다'))} <span class="muted">(${({ done: '이룸', lost: '남이 먼저 이룸', failed: '이루지 못함', abandoned: '맹세를 버림' }[g.state] || '끝남')})</span>`).join('<br>')}</span>` : ''}
      ${x.legend ? `<span class="k">일행</span><span>${party.map(i => L('h', i, heroName(S.heroes[i])) + ` (${ROLES[S.heroes[i].role] || ''})`).join(', ') || '아직 없음'}</span>` : ''}
      ${x.companionOf != null ? `<span class="k">따르는 이</span><span>${L('h', x.companionOf, heroName(S.heroes[x.companionOf]))}의 일행 (${yr(x.joined)}부터)</span>` : x.exParty != null ? `<span class="k">옛 일행</span><span>${L('h', x.exParty, heroName(S.heroes[x.exParty]))}와 함께 걸었다</span>` : ''}</div>
      <h3>소지 보물 ${carried.length}/${HERO_ITEM_LIMIT}</h3><p>${carried.map(it => L('q', it.id, it.name) + (it.royalNation != null ? ' (왕실)' : '')).join(' · ') || '없음'}</p>
      <h3>성향</h3>${moralHtml(x.moral)}`;
      at = x; break;
    }
    case 'u': {
      const x=S.hordeHeroes?.[id], w=S.hordes[x?.horde];
      if(!x||!w)break;
      const fate={retired:'앞장서던 시절이 끝났다',gone:'무리가 흩어진 뒤 소식이 끊겼다',nation:'무리가 나라를 세운 뒤에도 이름을 남겼다'};
      const book=(S.sagas||[]).find(s=>s.key==='horde-hero:'+id);
      h=`<h2>${esc(x.name)}</h2><div class="sub">${esc(x.title)} · ${esc(w.kind)} ${esc(x.role)}</div>
      <div class="kv"><span class="k">나온 무리</span><span>${L('w',w.id,w.name)}</span>
      <span class="k">이름을 알린 해</span><span>${yr(x.first)}</span><span class="k">행적</span><span>${x.acts.length}건</span>
      <span class="k">마지막 소식</span><span>${x.end?`${yr(x.end.year)} · ${esc(fate[x.end.result])}`:'무리에서 활동 중'}</span>
      ${w.nation!=null?`<span class="k">무리가 세운 나라</span><span>${L('n',w.nation,natName(S.nations[w.nation]))}</span>`:''}</div>
      ${book?`<button type="button" data-horde-book="${book.id}">이야기책에서 읽기</button>`:''}`;
      at=P.regions[x.region];break;
    }
    case 'w': { const x = S.hordes[id], k = hordeKind(x), m = x.master;
      const mt = m ? (m.t === 'i' ? L('i', m.id, S.imms[m.id].name) + (S.imms[m.id].tier === 1 ? ' (권속)' : ' (불멸자)') : m.t === 'b' ? L('b', m.id, S.beasts[m.id].name) + ' (괴수)' : L('n', m.id, natName(S.nations[m.id])) + '의 어둠의 군주') : '없음';
      h = `<h2>${esc(x.name)} ${esc(x.kind)}</h2><div class="sub">${rankOf(x)} · ${alignText(x.moral)} · ${x.gone != null ? '사라졌다 · ' + yr(x.gone) : '살아 있다'}</div><p>${esc(k.desc)}</p><div class="kv"><span class="k">족장</span><span>${esc(x.chief)}</span><span class="k">수</span><span>${Math.round(x.size)}${x.gone == null ? ` · 부락 ${x.camps.length}곳` : ''}</span><span class="k">성향</span><span>${statBar(Math.round((x.moral + 1) * 5))}</span><span class="k">섬기는 이</span><span>${mt}</span>${x.friend != null ? `<span class="k">벗인 나라</span><span>${L('n', x.friend, natName(S.nations[x.friend]))}</span>` : ''}<span class="k">곳</span><span>${linkPlace(x.region)}</span><span class="k">생겨남</span><span>${yr(x.born)} · ${({ wild: '황야에서 모여들었다', war: '싸움터의 죽은 자들이 일어섰다', made: '누군가 빚었다', ancient: '불멸자들의 시대부터 살았다' })[x.origin] || ''}</span><span class="k">약탈</span><span>${x.raids}번 (이김 ${x.wins} · 짐 ${x.losses} · 짓밟은 마을 ${x.razed})</span>${x.slainBy != null ? `<span class="k">토벌한 이</span><span>${L('h', x.slainBy, heroName(S.heroes[x.slainBy]))}</span>` : ''}</div>${x.deeds.length ? `<h3>내력</h3>${x.deeds.slice().reverse().map(d => `<p>· ${yr(d.y)} — ${esc(d.text)}</p>`).join('')}` : ''}`;
      const heroes=(x.heroes||[]).map(i=>S.hordeHeroes?.[i]).filter(Boolean);
      if(heroes.length)h+='<h3>무리가 기억하는 영웅</h3>'+heroes.slice().reverse().map(z=>
        '<p>· '+L('u',z.id,z.name)+' · '+esc(z.title)+' ('+yr(z.first)+')</p>').join('');
      at=x;break; }
    case 'd': {
      const x = S.dragons[id], k = DRAGON_KINDS[x.from], im = S.imms[x.opp];
      const slaves = (S.hordes || []).filter(w => w.gone == null && w.master && w.master.t === 'd' && w.master.id === x.id);
      const hoard = (S.items || []).filter(it => it.destroyed == null && it.holder.t === 'd' && it.holder.id === x.id);
      h = `<h2><span style="color:${k.color}">🐉</span> ${esc(x.name)}</h2><div class="sub">${esc(x.title)} · ${k.name}의 드래곤 · 다른 세계에서 왔다</div>
      ${(() => { const fg = dragonFigure(x); return fg ? `<div class="dfig${x.alive ? '' : ' gone'}"><img src="${fg}" alt="${esc(x.name)}" loading="lazy"></div>` : ''; })()}
      <p>${esc(k.look)}. 숨결은 ${esc(k.breath)}.</p>
      <div class="kv"><span class="k">왔을 때</span><span>${yr(x.arrived)}</span><span class="k">나이</span><span>${x.alive ? dragonAge(x).toLocaleString() + '살' : `${dragonAge(x).toLocaleString()}살에 ${linkify(x.cause || '')}`}</span>
      <span class="k">힘</span><span>${statBar(Math.round(dragonPower(x)), 80)}</span>
      <span class="k">선악</span><span>${alignBar(x)}</span>
      <span class="k">거꾸로 비춘 불멸자</span><span>${im ? L('i', im.id, im.name) + ` <span class="muted">(${DOMAIN[im.domain].name} ↔ ${k.name})</span>` : '없음'}</span>
      <span class="k">둥지</span><span>${linkPlace(x.lair)} <span class="muted">· 둘레를 제 영역으로 삼는다</span></span>
      <span class="k">쌓아 둔 금</span><span>${Math.round(x.gold).toLocaleString()}</span>
      <span class="k">드래곤의 마법</span><span>${x.spells.map(i => L('m', i, S.spells[i].name)).join(', ')} <span class="muted">(드래곤에게서만 배울 수 있다)</span></span>
      ${hoard.length ? `<span class="k">둥지의 보물</span><span>${hoard.map(it => L('q', it.id, it.name)).join(', ')}</span>` : ''}
      ${x.guardOf != null ? `<span class="k">수호하는 나라</span><span>${L('n', x.guardOf, natName(S.nations[x.guardOf]))}</span>` : ''}
      ${slaves.length ? `<span class="k">노예로 삼은 무리</span><span>${slaves.map(w => L('w', w.id, w.name + ' ' + w.kind)).join(', ')}</span>` : ''}
      ${(() => { const bs = S.heroes.filter(y => y.dragonBond && y.dragonBond.d === x.id); return bs.length ? `<span class="k">얽힌 전설</span><span>${bs.map(y => `${L('h', y.id, heroName(y))} <span class="muted">(${bondLabel(y.dragonBond.kind, y.dragonBond.state)})</span>`).join('<br>')}</span>` : ''; })()}
      ${x.friends.length ? `<span class="k">벗</span><span>${x.friends.filter(i => S.heroes[i]).map(i => L('h', i, heroName(S.heroes[i]))).join(', ')}</span>` : ''}
      <span class="k">한 일</span><span>습격 ${x.raids}번 · 마법을 가르친 일 ${x.taught}번 · 보물을 준 일 ${x.gifts}번 · 사람 모습으로 마을을 찾은 일 ${x.disguises}번</span>
      ${x.killer ? `<span class="k">쓰러뜨린 이</span><span>${x.killer.t === 'h' ? L('h', x.killer.id, heroName(S.heroes[x.killer.id])) : x.killer.t === 'n' ? L('n', x.killer.id, natName(S.nations[x.killer.id])) : L('i', x.killer.id, S.imms[x.killer.id].name)}</span>` : ''}</div>
      ${x.wounds.length ? `<h3>아물지 않는 상처 ${x.wounds.length}</h3><div class="kv">${x.wounds.map(w => `<span class="k">${yr(w.y)}</span><span>${linkify(w.what)}</span>`).join('')}</div>` : ''}
      ${x.grudges.length ? `<h3>잊지 않은 원한</h3><div class="kv">${x.grudges.map(g => `<span class="k">${g.t === 'n' ? L('n', g.id, natName(S.nations[g.id])) : g.t === 'h' ? L('h', g.id, heroName(S.heroes[g.id])) : g.t === 'i' ? L('i', g.id, S.imms[g.id].name) : L('s', g.id, spName(S.species[g.id]))}</span><span>${esc(g.why)} <span class="muted">(${yr(g.y)})</span></span>`).join('')}</div>` : ''}`;
      at = x; break;
    }
    case 'b': { const b = S.beasts[id]; h = `<h2>${esc(b.name)}</h2><div class="sub">${esc(b.kind || b.title || '')} · ${b.alive ? (b.dormant ? '잠들어 있다' : '깨어 있다') : '죽었다'}</div>${b.desc ? `<p>${esc(b.desc)}</p>` : ''}<div class="kv"><span class="k">어디서 왔나</span><span>${({ ancient: '불멸자들의 시대부터 세상에 살았다', god: '불멸자가 낳았다', wild: '사람 손이 닿지 않는 황야에서 나타났다', species: '짐승 무리에서 괴물 같은 개체로 태어났다', war: '전쟁터의 원한에서 일어났다', ruin: '폐허에 둥지를 틀었다', curse: '저주받은 땅에서 일어났다', magic: '빗나간 마법에서 태어났다' })[b.origin] || (b.fallenImm != null ? '타락한 불멸자' : '')}</span><span class="k">곳</span><span>${linkPlace(b.region)}</span></div><div class="kv"><span class="k">태어남</span><span>${yr(b.born)}</span><span class="k">힘</span><span>${statBar(Math.round(b.power), 25)}</span><span class="k">습격</span><span>${b.kills}번</span>${b.killer != null ? `<span class="k">쓰러뜨린 이</span><span>${L('h', b.killer, heroName(S.heroes[b.killer]))}</span>` : ''}<span class="k">낳은 이</span><span>${b.creator.t === 'i' ? L('i', b.creator.id, S.imms[b.creator.id].name) : '저주'}</span></div>`; at = b; break; }
    case 'm': { const s = S.spells[id]; const site = s.site != null ? S.sites[s.site] : null; h = `<h2>${esc(s.name)}</h2><div class="sub">${esc(s.native)} · ${EFFECTS[s.effect]} · 위력 ${'★'.repeat(s.power)}</div><div class="kv"><span class="k">만든 이</span><span>${s.creator.t === 'i' ? L('i', s.creator.id, S.imms[s.creator.id].name) : s.creator.t === 'o' ? L('o', 0, S.creator.name) : L('h', s.creator.id, heroName(S.heroes[s.creator.id]))}</span><span class="k">새겨진 곳</span><span>${site ? L('x', site.id, site.name) : '-'}</span><span class="k">처음 익힘</span><span>${s.firstLearned != null ? yr(s.firstLearned) : '아직'}</span><span class="k">아는 나라</span><span>${s.knownBy.filter(x => S.nations[x].fallen == null).slice(0, 30).map(x => L('n', x, S.nations[x].name)).join(', ') || '없음'}</span></div>`; if (site) at = site; break; }
    case 'x': { const s = S.sites[id]; const info = siteInfo(s); const effs = [info ? info.text : null, s.spells.length ? `가까이 사는 이들이 이곳에 새겨진 마법을 익힐 수 있다` : null, S.curses.some(c => c.active && c.kind === 'bless' && c.target.t === 'region' && c.target.id === s.region) ? '둘레의 땅이 축복을 받았다' : null, (S.items || []).some(it => it.destroyed == null && it.holder.t === 'site' && it.holder.id === s.id) ? '보물이 잠들어 있어, 영웅들이 찾아온다' : null, s.sanctum ? '시련을 넘은 영웅만이 불멸자를 만날 수 있다' : null].filter(Boolean); h = `<h2>${esc(s.name)}</h2><div class="sub">${esc(s.kind)}${s.meaning ? ' · 뜻: ' + esc(s.meaning) : ''}${s.mystery ? ' · 신비' : s.sanctum ? ' · 은거처' : ' · 성소'}</div><p>${esc(siteDesc(s))}</p>${effs.length ? `<h3>이곳의 힘</h3>${effs.map(e => `<p>· ${esc(e)}</p>`).join('')}` : ''}<div class="kv"><span class="k">세운 이</span><span>${s.imm != null ? L('i', s.imm, S.imms[s.imm].name) : L('o', 0, S.creator.name)}</span>${(S.items || []).filter(it => it.destroyed == null && it.holder.t === 'site' && it.holder.id === s.id).map(it => `<span class="k">잠든 보물</span><span>${L('q', it.id, it.name)}</span>`).join('')}<span class="k">마법</span><span>${s.spells.map(x => L('m', x, S.spells[x].name)).join(', ') || '없음'}</span><span class="k">곳</span><span>${linkPlace(s.region)}</span></div>`; at = s; break; }
    case 'c': { const c = S.curses[id]; const bl = c.kind === 'bless'; h = `<h2>${esc(c.name)}</h2><div class="sub">${bl ? '축복' : '저주'} · 힘 ${'◆'.repeat(c.power || 3)}${c.power >= 3 ? ' (불멸자의 말 — 말한 이가 사라져도 남는다)' : c.power === 2 ? ' (깊은 힘)' : ' (필멸자의 말 — 말한 이와 함께 사라진다)'} · ${c.active ? '아직 살아 있다' : (bl ? '사라졌다 · ' : '풀렸다 · ') + yr(c.lifted)}</div><p>「${linkify(c.text)}」</p><div class="kv"><span class="k">말한 이</span><span>${c.caster.t === 'i' ? L('i', c.caster.id, S.imms[c.caster.id].name) : c.caster.t === 'o' ? L('o', 0, S.creator.name) : c.caster.t === 'h' ? L('h', c.caster.id, heroName(S.heroes[c.caster.id])) : '-'}</span><span class="k">걸린 해</span><span>${yr(c.year)}</span>${c.years ? `<span class="k">기한</span><span>${c.years}년</span>` : ''}</div>`; if (c.target.t === 'region') at = P.regions[c.target.id]; break; }
    case 'p': { const p = S.props[id]; h = `<h2>예언</h2><div class="sub">${p.fulfilled != null ? '이루어짐 · ' + yr(p.fulfilled) : p.failed != null ? '빗나감 · ' + yr(p.failed) : '기다리는 중'}</div><p>「${linkify(p.text)}」</p><div class="kv"><span class="k">말한 이</span><span>${p.speaker.t === 'i' ? L('i', p.speaker.id, S.imms[p.speaker.id].name) : L('h', p.speaker.id, heroName(S.heroes[p.speaker.id]))}</span><span class="k">말한 해</span><span>${yr(p.year)}</span>${p.data.child != null ? `<span class="k">예언의 아이</span><span>${L('h', p.data.child, heroName(S.heroes[p.data.child]))}</span>` : ''}</div>`; break; }
    case 'r': { const f = S.faiths[id], im = f.deity != null ? S.imms[f.deity] : null; h = `<h2>${esc(f.name)}</h2><div class="sub">뜻: ${esc(f.meaning)} · ${im ? L('i', im.id, im.name) + josaI(im.name) : `세상을 지은 이 ${esc(S.creator.name)}${josaI(S.creator.name)}`} 섬긴다</div><div class="kv"><span class="k">생김</span><span>${yr(f.founded)} · ${L('n', f.nation, natName(S.nations[f.nation]))}</span>${f.parent != null ? `<span class="k">갈라져 나옴</span><span>${L('r', f.parent, S.faiths[f.parent].name)}</span>` : ''}<span class="k">믿는 나라</span><span>${S.nations.filter(n => n.fallen == null && n.faith === f.id).slice(0, 30).map(n => L('n', n.id, natName(n))).join(', ') || '없음'}</span></div><h3>교리</h3>${doctrineText(f).map(p => `<p>${esc(p)}</p>`).join('')}<h3>가르침의 성향</h3>${moralHtml(f.tenets)}`; break; }
    case 'f': { const f = P.features[id]; h = `<h2>${esc(featLabel(id))}</h2><div class="sub">${SUFFIX[f.type]}</div><h3>이 땅을 부르는 이름들</h3>${namesTable(S.fnames[id] || [])}`; at = f; break; }
    case 'k': { const b = [...S.sky.suns, ...S.sky.moons].find(x => x.key === id); h = `<h2>${esc(skyName(id))}</h2><div class="sub">${esc(b.desc)}</div><h3>이름들</h3>${namesTable(S.skyNames[id] || [])}`; break; }
    case 'g': return inspectRegion(id, center);
    case 'q': {
      const it = S.items[id];
      const holder = it.destroyed != null ? '세상에 없다' : it.holder.t === 'n' ? L('n', it.holder.id, natName(S.nations[it.holder.id])) + '의 보물고' : it.holder.t === 'h' ? L('h', it.holder.id, heroName(S.heroes[it.holder.id])) + '의 손' : it.holder.t === 'site' ? L('x', it.holder.id, S.sites[it.holder.id].name) + '에 잠들어 있다' : it.holder.t === 'folk' ? linkPlace(it.holder.region) + '의 백성이 지니고 있다' : it.holder.t === 'b' ? L('b', it.holder.id, S.beasts[it.holder.id].name) + '의 손' : it.holder.t === 'w' ? L('w', it.holder.id, S.hordes[it.holder.id].name) + '의 손' : it.holder.t === 'd' ? L('d', it.holder.id, S.dragons[it.holder.id].name) + '의 둥지' : linkPlace(it.holder.region) + ' 어딘가에 묻혀 있다';
      const maker = it.maker.t === 'o' ? L('o', 0, S.creator.name) : it.maker.t === 'i' ? L('i', it.maker.id, S.imms[it.maker.id].name) : it.maker.t === 'd' ? L('d', it.maker.id, S.dragons[it.maker.id].name) : it.maker.t === 'b' ? L('b', it.maker.id, S.beasts[it.maker.id].name) : L('h', it.maker.id, heroName(S.heroes[it.maker.id]));
      h = `<h2>${esc(it.name)}</h2><div class="sub">${esc(it.native)} · ${esc(it.kind)} · ${gradeOf(it)} 보물 <span style="color:#e6c15a">${gradeStars(it)}</span>${baneOf(it) ? ' · <span style="color:#e07a6a">대가가 따르는 보물</span>' : ''}</div><p>${esc(boonSay(it))}.</p>${baneOf(it) ? `<p style="color:#e0a090">그러나 ${esc(baneOf(it).say)}.</p>` : ''}
      <div class="kv"><span class="k">${({ relic: '쓰던 이', part: '몸의 주인', heirloom: '물려받은 이' })[it.origin?.kind] || '만든 이'}</span><span>${maker} · ${yr(it.year)}</span><span class="k">지금</span><span>${holder}${it.holder.t === 'n' ? ' · 보관 중에는 효과 없음' : it.royalNation != null ? ' · ' + L('n', it.royalNation, natName(S.nations[it.royalNation])) + '의 왕실 보물' : ''}</span><span class="k">거친 손</span><span>${it.moves}번</span>
      ${S.curses.filter(c => c.target.t === 'item' && c.target.id === it.id).map(c => `<span class="k">${c.kind === 'bless' ? '축복' : '저주'}</span><span>${L('c', c.id, c.name)}${c.active ? '' : ' (사라짐)'}</span>`).join('')}</div>`;
      const ref = holderLocUI(it); if (ref) at = ref;
      break;
    }
    case 'o': {
      const c = S.creator, episodes=creatorEpisodes(S);
      const archive=episodes.length ? `<ul class="creator-archive">${episodes.map(d=>`<li><button type="button" aria-haspopup="dialog" data-creator-episode="${d.entry}"><b>${esc(d.start)}${d.end?' ~ '+esc(d.end):' · 진행 중'}</b><span>${d.source==='people'?'백성의 비극':d.source==='sky'?'하늘의 전조와 신격의 대립':'창조주의 외면'} · 사건 보기</span></button></li>`).join('')}</ul>` : '<p class="muted">아직 창조주가 외면한 기록이 없습니다.</p>';
      h = `<h2>${esc(c.name)}</h2><div class="sub">${esc(c.title)} · ${esc(c.epithet)} · 태초의 신</div>
      <p>행성을 빚고, 생명의 씨앗을 내린 뒤로는 아무것도 직접 빚지 않았다. 세상을 지켜보며, 자신이 새긴 규칙이 지켜지는지만 살핀다.</p>
      <h3>창조주의 외면 기록</h3>${archive}
      <h3>세상의 규칙</h3>${c.rules.map((r, i) => `<p>${i + 1}. ${esc(r)}</p>`).join('')}
      <div class="kv"><span class="k">규칙을 지킨 일</span><span>${c.acts}번</span><span class="k">봉인한 불멸자</span><span>${S.imms.filter(i => i.sealedBy === 'creator').map(i => L('i', i.id, i.name)).join(', ') || '없음'}</span></div>`;
      break;
    }
  }
  const histRef = t === 'g' ? null : ref;
  let pic = '';
  try {
    pic = t === 'h' ? heroPortrait(S.heroes[id]) : t === 'b' ? beastPortrait(S.beasts[id]) : t === 'q' ? itemPortrait(S.items[id]) : t === 'x' ? sitePortrait(S.sites[id]) : t === 'd' ? dragonPortrait(S.dragons[id]) : t === 'i' ? immPortrait(S.imms[id]) : t === 'o' ? creatorPortrait() : t === 'k' ? skyPortrait(id) : t === 'w' ? hordePortrait(S.hordes[id]) : '';
  } catch (e) { pic = ''; }
  if (pic) h = `<div class="ptwrap">${pic}</div>` + h;
  h += llmDesc(ref);
  document.getElementById('inspect').innerHTML = `<div class="card">${h}<h3>기록</h3>${histRef ? history(histRef) : ''}</div>`;
  const bookBtn=document.querySelector('#inspect [data-horde-book]');
  if(bookBtn)bookBtn.onclick=()=>openSaga(+bookBtn.dataset.hordeBook);
  showTab('inspect');
  if (center && at) { ui.map.centerOn(at.x, at.y, 2.5); ui.map.sel = { x: at.x, y: at.y }; }
  else if (at) ui.map.sel = { x: at.x, y: at.y };
}

// ── 불멸자가 이룬 일, 관여한 무리, 그를 추앙하는 나라 ──
function kvList(label, items) { return items.length ? `<span class="k">${label}</span><span>${items.join(', ')}</span>` : ''; }
function immDeeds(i) {
  const S = G.S, mine = c => c && c.t === 'i' && c.id === i.id;
  const sps = S.species.filter(s => s.origin.by === i.id || s.origin.with === i.id || s.origin.awakenedBy === i.id);
  const races = sps.filter(s => s.sentient), life = sps.filter(s => !s.sentient);
  const sites = S.sites.filter(s => s.imm === i.id);
  const items = (S.items || []).filter(it => mine(it.maker));
  const beasts = S.beasts.filter(b => mine(b.creator));
  const blesses = S.curses.filter(c => mine(c.caster) && c.kind === 'bless'), curses = S.curses.filter(c => mine(c.caster) && c.kind !== 'bless');
  const props = S.props.filter(p => mine(p.speaker));
  const named = Object.entries(S.fnames).filter(([, ns]) => ns.some(n => n.by === 'i:' + i.id)).map(([f]) => +f);
  const servants = S.imms.filter(x => x.creator === i.id || x.lord === i.id);
  const tgt = c => c.target.t === 'nation' ? L('n', c.target.id, natName(S.nations[c.target.id])) : c.target.t === 'species' ? L('s', c.target.id, spName(S.species[c.target.id])) : c.target.t === 'region' ? linkPlace(c.target.id) : c.target.t === 'hero' ? L('h', c.target.id, heroName(S.heroes[c.target.id])) : c.target.t === 'dynasty' ? esc(c.target.family) + ' 가문' : '';
  const deeds = [
    kvList('빚은 지성 종족', races.map(s => L('s', s.id, spName(s)) + (s.origin.awakenedBy === i.id ? ' <span class="muted">(짐승을 깨움)</span>' : s.origin.with != null ? ' <span class="muted">(함께 빚음)</span>' : ''))),
    kvList('빚은 생물', life.map(s => L('s', s.id, spName(s)) + (s.wonder ? ' <span class="muted">(경이)</span>' : '') + (s.extinct != null ? ' <span class="muted">(사라짐)</span>' : ''))),
    kvList('세운 성소·신비', sites.map(s => L('x', s.id, `${s.kind} 「${s.name}」`))),
    kvList('남긴 마법', S.spells.filter(s => mine(s.creator)).map(s => L('m', s.id, s.name))),
    kvList('만든 보물', items.map(it => L('q', it.id, it.name))),
    kvList('낳은 괴수', beasts.map(b => L('b', b.id, b.name) + (b.alive ? '' : ' <span class="muted">(쓰러짐)</span>'))),
    kvList('빚거나 거느린 몬스터 무리', (S.hordes || []).filter(x => (x.master && x.master.t === 'i' && x.master.id === i.id) || x.maker === i.id).map(x => L('w', x.id, `${x.name} ${x.kind}`) + (x.gone != null ? ' <span class="muted">(사라짐)</span>' : ''))),
    kvList('내린 축복', blesses.map(c => `${L('c', c.id, c.name)} → ${tgt(c)}`)),
    kvList('건 저주', curses.map(c => `${L('c', c.id, c.name)} → ${tgt(c)}`)),
    kvList('남긴 예언', props.map(p => L('p', p.id, plainShort(p.text)))),
    kvList('이름 붙인 땅', named.slice(0, 20).map(f => L('f', f, featLabel(f)))),
    kvList(i.tier ? '함께 빚어진 권속' : '거느린 권속', servants.map(x => L('i', x.id, x.name) + ` <span class="muted">(${stateWord(x)})</span>`)),
  ].join('');
  // 관여한 무리
  const nat = new Map();
  const touch = (nid, why) => { if (nid == null || !S.nations[nid]) return; const a = nat.get(nid) || []; if (!a.includes(why)) a.push(why); nat.set(nid, a); };
  for (const sp of races) for (const n of S.nations) if (n.sp === sp.id) touch(n.id, '빚은 종족의 나라');
  for (const c of [...blesses, ...curses]) if (c.target.t === 'nation') touch(c.target.id, c.kind === 'bless' ? '축복' : '저주');
  for (const a of i.aided || []) touch(a.nation, `세상에 나와 도움 (${yr(a.year)})`);
  for (const it of items) if (it.maker && it.year && S.chron.some(e => e.refs.includes('q:' + it.id) && /아이들에게 주려고/.test(e.text))) for (const r of S.chron.find(e => e.refs.includes('q:' + it.id)).refs) if (r.startsWith('n:')) touch(+r.slice(2), '보물을 내림');
  const dl = S.heroes.find(h => h.darkLord === i.id); if (dl) touch(dl.nation, '왕좌를 빼앗아 다스림');
  const helped = [...new Set(i.helpedHeroes || [])];
  const involve = [
    kvList('관여한 나라', [...nat.entries()].slice(0, 30).map(([nid, w]) => `${L('n', nid, natName(S.nations[nid]))} <span class="muted">(${w.join('·')})</span>`)),
    kvList('벗이 된 종족', i.friends.map(s => L('s', s, spName(S.species[s])))),
    kvList('찾아온 영웅', i.visitors.map(v => L('h', v, heroName(S.heroes[v])))),
    kvList('도운 영웅', helped.map(v => L('h', v, heroName(S.heroes[v])))),
  ].join('');
  // 추앙하는 나라와 부족
  const faiths = (S.faiths || []).filter(f => f.deity === i.id);
  const fids = new Set(faiths.map(f => f.id));
  const now = S.nations.filter(n => n.fallen == null && fids.has(n.faith)), past = S.nations.filter(n => n.fallen != null && fids.has(n.faith));
  const lordFaith = i.lord != null ? (S.faiths || []).filter(f => f.deity === i.lord) : [];
  const worship = faiths.length
    ? `<div class="kv">${kvList('신앙', faiths.map(f => L('r', f.id, f.name) + (f.parent != null ? ' <span class="muted">(갈라져 나옴)</span>' : '')))}${kvList('지금 섬기는 나라', now.map(n => `${L('n', n.id, natName(n))} <span class="muted">(${n.towns.length}도시)</span>`))}${kvList('예전에 섬기던 나라', past.slice(0, 20).map(n => L('n', n.id, natName(n))))}</div>`
    : `<p class="muted">${lordFaith.length ? `그를 따로 섬기는 이들은 없다. 다만 주인 ${L('i', i.lord, S.imms[i.lord].name)}의 신앙(${lordFaith.map(f => L('r', f.id, f.name)).join(', ')}) 안에서 이름이 불린다.` : '아직 그를 신으로 섬기는 나라는 없다.'}</p>`;
  const scarLine = w => `<p>· ${yr(w.year)}: ${esc(w.what)}${w.cause ? ` <span class="muted">(${linkify(w.cause)})</span>` : ''}${w.healed == null ? '' : ` · ${yr(w.healed)}에 회복`}</p>`;
  const scars = activeImmWounds(i).map(scarLine).join(''), healed = healedImmWounds(i).map(scarLine).join('');
  const loves = [i.lover ? `<p>· 지금 사랑하는 이: ${i.lover.t === 'h' ? L('h', i.lover.id, heroName(S.heroes[i.lover.id])) : esc(i.lover.name) + ` (${L('n', i.lover.nation, natName(S.nations[i.lover.nation]))}의 평범한 이)`}</p>` : '', ...(i.lost || []).map(l => `<p>· 떠나보낸 이: ${esc(l.name)} (${yr(l.year)})</p>`), ...S.heroes.filter(h => h.demigod === i.id).map(h => `<p>· 자식: ${L('h', h.id, heroName(h))}</p>`)].join('');
  return `${scars ? `<h3>아물지 않은 상처</h3>${scars}` : ''}${healed ? `<h3>아문 상처</h3>${healed}` : ''}${loves ? `<h3>사랑과 핏줄</h3>${loves}` : ''}<h3>이룬 일</h3><div class="kv">${deeds || '<span class="k"></span><span class="muted">아직 이룬 일이 없다</span>'}</div>
  <h3>관여한 무리</h3><div class="kv">${involve || '<span class="k"></span><span class="muted">어느 무리에도 손대지 않았다</span>'}</div>
  <h3>추앙하는 나라와 부족</h3>${worship}`;
}

// 다음에 노릴 수 있는 기술과, 무엇이 그것을 막고 있는가
function nextTechHtml(n) {
  const top = techTier(n), c = techContext(n);
  const tierCount = t => TECHS.filter(x => x.tier === t).length, knownIn = t => n.tech.filter(k => TECH[k].tier === t).length;
  const cands = TECHS.filter(t => !n.tech.includes(t.key) && t.tier <= top + 1);
  if (!cands.length) return '<span class="muted">더 오를 곳이 없다 — 이 세계의 끝에 닿았다</span>';
  return cands.slice(0, 8).map(t => {
    const why = [];
    if (t.tier > 0 && knownIn(t.tier - 1) < tierCount(t.tier - 1) - 1) why.push(`${eraName(t.tier - 1)}를 더 다져야 함`);
    for (const k of t.req || []) if (!n.tech.includes(k)) why.push(TECH[k].name);
    for (const [k, v] of Object.entries(t.need || {})) {
      if (k === 'spell') { if (!c.spells.has(v)) why.push(`${EFFECTS[v]} 마법`); }
      else if ((c[k] ?? 0) < v) why.push(k === 'pop' ? `인구 ${v.toLocaleString()}` : ['coast', 'ore', 'river'].includes(k) ? NEED_TEXT[k] : `${NEED_TEXT[k]} ${v}`);
    }
    return `<span class="tag" style="${why.length ? 'opacity:0.6' : 'background:#2f4a2f'}">${esc(t.name)}</span>${why.length ? `<span class="muted"> ← ${esc(why.join(', '))}</span>` : '<span class="muted"> 연구 중</span>'}`;
  }).join('<br>');
}

const awayWord = w => ({ depart: '세상을 떠남', under: '땅속으로', hermit: '은둔 중', deep: '깊은 바다 밑' })[w] || w;
const archName = s => ({ sylvan: '숲의 일족', delver: '산의 일족', horde: '전쟁의 일족', tide: '물가의 일족', sky: '하늘의 일족', kin: '인간', hearth: '작은 이들', giant: '거인족', grave: '무덤의 일족', gnome: '재주의 일족', shade: '그늘의 일족' })[s.arch] || '';
const josaI = s => (((s.charCodeAt(s.length - 1) - 0xAC00) % 28) ? '을' : '를');
function linkPlace(rid) { return placeOf(rid).replace(/\{\{(\w):(\w+)\|([^}]*)\}\}/g, (m, a, b, c) => L(a, b, c)); }
function relWord(v) { return v > 60 ? '굳은 우정' : v > 25 ? '사이가 좋다' : v > -10 ? '무덤덤하다' : v > -40 ? '껄끄럽다' : v > -70 ? '적대' : '원수'; }
// 도시의 먹을거리: 기후대, 네 갈래 산물, 올해 수확, 먹여 살릴 수 있는 수
function foodLine(t, n) {
  const f = foodOf(t, n), parts = [['농사', f.crop], ['목축', f.herd], ['고기잡이', f.fish], ['채집·사냥', f.wild]];
  const sum = parts.reduce((s, p) => s + p[1], 0) || 1;
  const mix = parts.filter(p => p[1] / sum >= 0.05).sort((a, b) => b[1] - a[1]).map(p => `${p[0]} ${Math.round(p[1] / sum * 100)}%`).join(' · ');
  const ratio = t.pop / f.K, hv = f.harvest.kind;
  const state = ratio > 1 ? `<b style="color:#d9822b">굶주림 (먹을거리보다 ${Math.round((ratio - 1) * 100)}% 많음)</b>` : ratio > 0.85 ? '빠듯함' : '넉넉함';
  return `<span class="k">기후대</span><span>${f.zone}</span><span class="k">올해 수확</span><span>${hv}</span>
      <span class="k">먹을거리</span><span>${mix || '거의 없음'} → 약 ${n0(f.K)}명을 먹일 수 있음 · ${state}</span>`;
}
function townWord(p) { return p < 100 ? '야영지' : p < 600 ? '마을' : p < 2500 ? '고을' : p < 9000 ? '도시' : '대도시'; }
function describeShort(s) {
  const mid = (s.tmin + s.tmax) / 2;
  return `${s.wonderSay ? s.wonderSay + '. ' : ''}${s.fly ? '하늘을 나는' : { sea: '바다에 사는', land: '땅에 사는', amph: '물과 뭍을 오가는', cave: '땅속 동굴에 사는', deep: '깊은 바다 밑에 사는' }[s.habitat]} ${mid > 22 ? '더운 곳의' : mid < 0 ? '추위에 강한' : '온화한 곳의'} ${s.sentient ? '지성 종족' : s.diet === 'producer' ? '생명' : '짐승'}.`;
}
function originLong(s) {
  const S = G.S, o = s.origin;
  let t = { seeded: '태초의 씨앗', natural: '스스로 생겨남', evolved: '진화', created: '불멸자가 빚음', hybrid: '혼혈', magic: '마법으로 빚음', monster: '무리에서 일어선 겨레' }[o.type] || o.type;
  if (o.by != null && S.imms[o.by]) t += ' — ' + L('i', o.by, S.imms[o.by].name) + (o.with != null ? ', ' + L('i', o.with, S.imms[o.with].name) : '');
  if (o.parents) t += ' — ' + o.parents.map(p => L('s', p, spName(S.species[p]))).join(' × ');
  if (s.parent != null) t += ' — 조상: ' + L('s', s.parent, spName(S.species[s.parent]));
  if (o.awakenedBy != null) t += ` · ${L('i', o.awakenedBy, S.imms[o.awakenedBy].name)}이(가) 지성을 깨움`;
  if (o.byHero != null) t += ' — ' + L('h', o.byHero, heroName(S.heroes[o.byHero]));
  return t;
}

function inspectRegion(rid, center) {
  const S = G.S, P = G.P, r = P.regions[rid];
  if (!r) return;
  const tid = G.townAtRegion[rid], own = S.owner[rid];
  const sps = speciesHere(rid).slice(0, 14);
  const cs = S.curses.filter(c => c.active && c.target.t === 'region' && c.target.id === rid);
  const h = `<h2>${linkPlace(rid)}</h2><div class="sub">${BIOMES[r.biome].name} · ${r.land ? '뭍' : '바다'}</div>
  <div class="kv"><span class="k">기온</span><span>평균 ${r.temp.toFixed(1)}℃</span><span class="k">강수</span><span>${statBar(Math.round(Math.min(1, r.precip) * 10))}</span>
  <span class="k">높이</span><span>${r.land ? n0(r.elev * 6000) + 'm' : '수심 ' + n0(-r.elev * 6000) + 'm'}</span><span class="k">비옥함</span><span>${statBar(Math.round(Math.min(1, r.fert) * 10))}</span>
  <span class="k">지리</span><span>${r.feats.map(f => L('f', f, featLabel(f))).join(', ') || '-'}</span>
  ${own >= 0 ? `<span class="k">다스리는 나라</span><span>${L('n', own, natName(S.nations[own]))}</span>` : ''}
  ${tid != null ? `<span class="k">정착지</span><span>${L('t', tid, S.towns[tid].name)}</span>` : ''}
  ${cs.length ? `<span class="k">저주</span><span>${cs.map(c => L('c', c.id, c.name)).join(', ')}</span>` : ''}</div>
  <h3>이곳에 사는 생물</h3>${sps.map(x => `<div class="kv"><span class="k">${n0(x.pop)}</span><span>${L('s', x.sp.id, spName(x.sp))} <span class="muted">${DIET[x.sp.diet]}</span></span></div>`).join('') || '<p class="muted">아무것도 살지 않는다.</p>'}`;
  document.getElementById('inspect').innerHTML = `<div class="card">${h}</div>`;
  showTab('inspect');
  ui.map.sel = { x: r.x, y: r.y };
}

export function skyText() {
  const S = G.S; const day = S.year * 384 + S.month * 32 + 16;
  return S.sky.moons.map(m => `<span style="color:${m.color}">●</span> ${esc(skyName(m.key))} — ${phaseName(moonAngle(m, day))}`).join('<br>');
}
setInterval(() => { if (G.S && document.getElementById('tab-chron')?.classList.contains('on')) renderLive(); }, 2000);
