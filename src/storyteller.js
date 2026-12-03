// 이야기꾼: 게임이 LLM에게 글을 부탁한다 (게임 서버 tools/serve.py의 /api/llm 중계, 서버가 없으면 llmdirect.js로 브라우저에서 직접).
// 맡은 일 — ① 이야기책 각색 ② 모험가 모드의 대화 ③ 큰 사건의 선포문 ④ 새 괴수·보물·종족·몬스터 무리의 묘사.
// 시뮬레이션(역사)에는 손대지 않는다. 쓴 글은 G.S.llm에 남아 세계와 함께 저장되고, 다시 부르지 않는다.
// 연결이 없거나 꺼져 있으면 아무 일도 하지 않고, 게임은 코드가 만든 문장으로 그대로 돌아간다.
import { G, yearText } from './state.js';
import { plain, natName, heroName, spName, placeOf } from './chron.js';
import { DOMAIN } from './data.js';
import { directStatus, directConfig, directGenerate, directTest } from './llmdirect.js';
import { craftText } from './storycraft.js';

const st = { direct: false, status: null, queue: [], busy: false, last: '', error: '', done: 0, seen: null, chronSeen: 0 };
export const storyState = () => st;
const box = () => { const S = G.S; S.llm = S.llm || {}; for (const k of ['sagas', 'notes', 'desc']) S.llm[k] = S.llm[k] || {}; S.llm.talk = S.llm.talk || []; return S.llm; };
const on = f => st.status && st.status.config.provider !== 'off' && st.status.config.features[f];
const world = () => (G.S.worldName ? G.S.worldName.name : '이름 없는 행성');

// ── 서버와 말하기 ──
// 게임 서버(tools/serve.py)로 열렸으면 서버를 거치고, 서버가 없으면(GitHub Pages 등) 브라우저가 직접 부른다.
async function server(path, body) {
  const r = await fetch('api/llm/' + path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status);
  const j = await r.json(); if (!j || typeof j !== 'object') throw new Error('json');
  return j;
}
export async function refreshStatus(probe = false) {
  // 서버가 없다고 한 번 확인되면 다시 두드리지 않는다
  if (!st.direct) { try { st.status = await server('status'); st.direct = false; G.hooks.storyStatus && G.hooks.storyStatus(); return st.status; } catch { st.direct = true; } }
  try { st.status = await directStatus(probe); } catch { st.status = null; }
  G.hooks.storyStatus && G.hooks.storyStatus();
  return st.status;
}
export async function saveConfig(cfg) {
  st.status = st.direct ? await directConfig(cfg) : await server('config', cfg);
  G.hooks.storyStatus && G.hooks.storyStatus(); return st.status;
}
export async function testConnection() {
  return st.direct ? directTest() : server('test', {});
}
async function ask(system, prompt, maxTokens = 3000) {
  return st.direct ? directGenerate({ system, prompt, maxTokens }) : server('generate', { system, prompt, maxTokens });
}

// ── 이야기꾼의 목소리 (모든 부탁에 공통) ──
const SYSTEM = () => `너는 판타지 세계 「${world()}」의 이야기꾼이다. 이 세계에는 해가 둘(크고 금빛인 해, 작고 붉은 해), 달이 셋(흰 달, 푸른 달, 붉은빛 먼 달) 뜬다. 「세상을 지은 이」 ${G.S.creator?.name || ''}이(가) 세계를 빚었고, 불멸자들은 맡은 일을 마치면 은거해 세상일에 손대지 않는다.
규칙:
- 주어진 기록의 사실(누가, 언제, 무엇을 했고 어떻게 끝났는지, 이름)은 바꾸지 않는다. 대사·속마음·장면·풍경은 인물의 성격에 맞게 지어내도 된다.
- 한국어로, 신화와 연대기의 높은 말씨로 쓴다. 이름은 주어진 그대로 쓴다.
- 머리말·설명·주석 없이 부탁받은 글만 쓴다.`;

// ── 일감 ──
function enqueue(job) {
  if (st.queue.some(j => j.key === job.key) || box().done?.[job.key]) return;
  if (st.queue.length >= 25) { const i = st.queue.findIndex(j => j.low); if (i >= 0) st.queue.splice(i, 1); else return; }
  job.world = G.S; st.queue.push(job); pump();
}
async function pump() {
  if (st.busy || !st.queue.length) return;
  st.busy = true; G.hooks.storyStatus && G.hooks.storyStatus();
  const job = st.queue.shift();
  try {
    const r = await ask(SYSTEM(), job.prompt, job.max || 3000);
    // 기다리는 사이 다른 세계로 바뀌었으면(새 세계·불러오기) 옛 세계의 글은 버린다. 새 세계의 llm에 섞이지 않게.
    if (job.world !== G.S) { /* 버림 */ }
    else if (r && r.text) { job.save(r.text); st.done++; st.error = ''; st.last = job.label; (box().done || (box().done = {}))[job.key] = 1; G.hooks.storyWritten && G.hooks.storyWritten(job); }
    else if (r && r.error === 'budget') { st.error = r.message; st.queue.unshift(job); st.busy = false; G.hooks.storyStatus && G.hooks.storyStatus(); setTimeout(pump, 60000); return; }
    else if (r && r.error !== 'off') st.error = r.message || r.error || '알 수 없는 오류';
  } catch (e) { st.error = st.direct ? 'LLM에 닿지 못했습니다' : '게임 서버에 닿지 못했습니다 (tools/serve.py로 열었는지 확인)'; }
  st.busy = false; G.hooks.storyStatus && G.hooks.storyStatus();
  setTimeout(pump, 400);
}

// ① 이야기책 각색: 시뮬레이터가 이야기를 엮을 때 부른다
export function storySaga(sg) {
  if (!on('saga')) return;
  const body = sg.paras.map(plain).join('\n\n');
  enqueue({ key: 'saga:' + sg.id, label: `『${sg.title}』 각색`, max: 8000,
    prompt: `아래는 시뮬레이터가 기록을 이어 붙여 만든 이야기 『${sg.title}』(${sg.subtitle})의 초고다. 이것을 그리스 로마 신화나 실마릴리온처럼 읽히되, 손에 땀을 쥐게 하는 한 편의 이야기로 다시 써라. 읽는 이가 「이 위업이 얼마나 놀랍고, 얼마나 힘들게, 어떤 꾀로 이루어졌는가」를 느껴야 한다.
- 연대기를 나열하지 말고, 결정적인 장면 너덧 개와 그 사이의 흐름으로 엮어라. 가장 큰 싸움(또는 고비) 하나를 이야기의 심장으로 삼아 가장 길게 써라.
${craftText()}
- 길이는 한국어 3,000~5,000자. 첫 줄은 「# 제목」, 그 아래는 산문으로 잇고 장면이 바뀌는 곳은 빈 줄로 나눈다.

[초고]
${body.slice(0, 12000)}`,
    save: t => { box().sagas[sg.id] = t; } });
}

// ③ 큰 사건의 선포문: 큰 사건이 시작될 때 부른다 (chron 번호에 붙여 둔다)
export function storyEpoch(e, idx) {
  if (!on('epoch')) return;
  enqueue({ key: 'epoch:' + idx, label: `「${e.name}」 선포문`, max: 2000,
    prompt: `세계에 큰 사건 「${e.name}」이(가) 시작되었다(${yearText(G.S.year)}). 기록은 이렇다: 「${plain(e.text)}」
이 사건이 시작되는 장면을, 훗날 연대기에 남을 한 장면으로 써라. 그 땅의 사람들이 무엇을 보고 들었는지, 사제나 노래꾼이 무엇이라 외쳤는지 넣어라. 한국어 500~800자.`,
    save: t => { box().notes[idx] = { title: e.name, text: t }; } });
}

// ② 모험가 모드의 대화
export function storyTalk(h, kind = 'town', extra = '') {
  if (!on('talk') || !h) return false;
  const S = G.S, n = S.nations[h.nation];
  const here = G.P.regionOf[Math.floor(h.y) * G.P.W + (Math.floor(h.x) % G.P.W)];
  const t = S.towns.find(t => t.ruined == null && Math.hypot(t.x - h.x, t.y - h.y) < 6) || null;
  const tn = t ? S.nations[t.nation] : null;
  const mem = tn ? Object.entries(tn.memory || {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(([k, v]) => { const [ty, id] = k.split(':'); const who = ty === 'n' ? natName(S.nations[+id]) : ty === 'i' ? S.imms[+id]?.name : k; return `${who}에 대한 ${v < 0 ? '원한' : '고마움'}`; }).join(', ') : '';
  const rum = (G.hooks.rumorsNear ? G.hooks.rumorsNear(h.x, h.y, 4) : []).map(r => r.rumor).join(' / ');
  const key = `talk:${h.id}:${S.year}:${here}:${kind}`;
  enqueue({ key, label: '모험가의 대화', max: 1500,
    prompt: `모험가 ${heroName(h)}(${spName(S.species[h.sp])}, ${natName(n)} 출신, 성격: ${(h.traits || []).join(', ')})이(가) ${plain(placeOf(here))}에 있다.${t ? ` 가까운 마을은 ${tn ? natName(tn) : ''}의 「${t.name}」이다.` : ''}
${kind === 'town' ? `그 마을 사람 한두 명이 모험가에게 말을 건다. 사람들 사이에 도는 소문은: ${rum || '(별다른 소문 없음)'}.${mem ? ` 이 나라 사람들이 품은 감정: ${mem}.` : ''} 주민들의 성격과 말투가 드러나게, 소문을 자기 말로 들려주게 하라.` : extra}
대화 장면을 한국어 400~700자로 써라. 대사는 「」로 감싼다.`,
    save: txt => { const L = box().talk; L.push({ hid: h.id, y: S.year, place: plain(placeOf(here)), kind, text: txt }); if (L.length > 60) L.splice(0, L.length - 60); } });
  return true;
}

// ④ 새로 생긴 괴수·보물·종족·몬스터 무리의 묘사: 주기적으로 새 것을 살핀다
function describeNew() {
  const S = G.S; if (!S) return;
  const seen = st.seen || (st.seen = { b: S.beasts.length, q: (S.items || []).length, s: S.species.length, w: (S.hordes || []).length });
  if (!on('desc')) { st.seen = { b: S.beasts.length, q: (S.items || []).length, s: S.species.length, w: (S.hordes || []).length }; return; }
  for (let i = seen.b; i < S.beasts.length; i++) { const b = S.beasts[i]; if (b.power >= 15 || b.fallenImm != null) enqueue({ key: 'desc:b:' + i, low: true, label: `${b.name} 묘사`, max: 1200, prompt: `새로 나타난 괴수 「${b.name}」(${b.kind || b.title})를 묘사하라. 본래 설명: 「${b.desc}」. 사는 곳: ${plain(placeOf(b.region))}. 처음 그것을 본 사람의 목격담처럼, 생김새·소리·냄새·남긴 흔적을 한국어 300~500자로 써라.`, save: t => { box().desc['b:' + i] = t; } }); }
  for (let i = seen.q; i < (S.items || []).length; i++) { const it = S.items[i]; if (it.power >= 2) { const mk = it.maker.t === 'i' ? S.imms[it.maker.id]?.name : it.maker.t === 'h' ? heroName(S.heroes[it.maker.id]) : S.creator.name; enqueue({ key: 'desc:q:' + i, low: true, label: `${it.name} 묘사`, max: 1200, prompt: `새로 만들어진 보물 「${it.name}」(${it.kind}, 만든 이: ${mk})를 묘사하라. 그 힘: ${G.hooks.itemSay ? G.hooks.itemSay(it) : ''}. 생김새, 손에 쥐었을 때의 느낌, 새겨진 무늬, 얽힌 전설의 첫 줄을 한국어 300~500자로 써라.`, save: t => { box().desc['q:' + i] = t; } }); } }
  for (let i = seen.s; i < S.species.length; i++) { const sp = S.species[i]; if (sp.sentient || sp.wonder) enqueue({ key: 'desc:s:' + i, low: !sp.sentient, label: `${spName(sp)} 묘사`, max: 1500, prompt: `새로 깨어난 ${sp.sentient ? '지성 종족' : '경이로운 생물'} 「${spName(sp)}」을 묘사하라. 생김새: ${sp.form || sp.desc || sp.label}. ${sp.customs ? '풍습: ' + sp.customs.join(', ') + '.' : ''} ${sp.origin?.by != null ? `빚은 이: ${S.imms[sp.origin.by]?.name}(${DOMAIN[S.imms[sp.origin.by]?.domain]?.name}).` : ''} 그들이 처음 세상을 본 날과 그들의 모습·성격을 한국어 400~600자로 써라.`, save: t => { box().desc['s:' + i] = t; } }); }
  for (let i = seen.w; i < (S.hordes || []).length; i++) { const w = S.hordes[i]; if (w.origin === 'made' || w.master) enqueue({ key: 'desc:w:' + i, low: true, label: `${w.name} ${w.kind} 묘사`, max: 1000, prompt: `새로 일어난 몬스터 무리 「${w.name} ${w.kind}」(족장 ${w.chief})를 묘사하라. 그들의 부락, 깃발이나 토템, 싸우는 모습, 족장의 생김새를 한국어 300~450자로 써라.`, save: t => { box().desc['w:' + i] = t; } }); }
  st.seen = { b: S.beasts.length, q: (S.items || []).length, s: S.species.length, w: (S.hordes || []).length };
}

// 내 모험가가 불멸자·은자를 만나거나 어딘가에 닿으면 그 장면을 쓴다
function watchPlayer() {
  const S = G.S; if (!S) return;
  if (st.chronSeen > S.chron.length || !st.chronSeen) st.chronSeen = S.chron.length;
  const h = S.player != null ? S.heroes[S.player] : null;
  for (let k = st.chronSeen; k < S.chron.length; k++) {
    const e = S.chron[k];
    if (!h || !e.refs.includes('h:' + h.id) || !on('talk')) continue;
    const t = plain(e.text);
    if (/마주했다|은자|이르렀다|쓰러뜨렸다|찾아냈다|불태우고/.test(t)) storyTalk(h, 'event', `방금 이런 일이 있었다: 「${t}」. 이 순간을 모험가와 그 자리에 있던 이(불멸자·은자·주민·쓰러진 적 등)의 대화나 독백이 담긴 장면으로 써라.`);
  }
  st.chronSeen = S.chron.length;
}

export function storyReset() { st.seen = null; st.chronSeen = 0; st.queue.length = 0; }
let started = false;
export function startStoryteller() {
  if (started) return; started = true;
  refreshStatus();
  setInterval(() => { if (G.S) { describeNew(); watchPlayer(); } }, 3000);
  setInterval(refreshStatus, 60000);
}
