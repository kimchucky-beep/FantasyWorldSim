// MCP가 쓰는 세계 읽기 도구: 세계를 불러오고, 인물·나라·불멸자·괴수·몬스터를 사람이 읽을 말로 풀어 준다.
// 브라우저 시뮬레이터와 같은 코드(src/)를 그대로 쓴다.
import { activeImmWounds, healedImmWounds } from '../src/immwounds.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { G, yearText } from '../src/state.js';
import { newWorld, loadWorld, step } from '../src/sim.js';
import { scribeLine, KINDS as SCRIBE_KINDS } from '../src/scribe.js';
import { plain, spName, natName, heroName, placeOf, featLabel, collapseRuns, causesOf, effectsOf } from '../src/chron.js';
import { DOMAIN, GOV, ROLES, EFFECTS, TECH, techTier, eraName } from '../src/data.js';
import { BOND } from '../src/gods.js';
import { describeArch } from '../src/races.js';
import { moralLabel, moralDetail, moralScore } from '../src/civ.js';
import { WAYS } from '../src/withdraw.js';
import { KINDS as HKINDS, rankOf, alignText } from '../src/hordes.js';
import { portrait, remembered } from '../src/quotes.js';
import { siteDesc, siteInfo } from '../src/mysteries.js';
import { boonSay, baneOf, HERO_ITEM_LIMIT } from '../src/treasure.js';
import { immCharacter } from '../src/immlore.js';
import { adventureSeeds } from '../src/adventure.js';
import { doctrine } from '../src/doctrine.js';
import { CRAFT } from '../src/storycraft.js';
import { nationOrder, NATION_ORDERS } from '../src/civ.js';
import { heroOrder, HERO_ORDERS } from '../src/heroes.js';
import { DESIRE } from '../src/desires.js';
import { GOAL_NAMES, goalText } from '../src/goals.js';
import { partnersOf } from '../src/trade.js';
import { readWorldJSON, writeWorldJSON } from '../src/worldFileJSON.js';
import { DRAGON_KINDS, dragonPower, dragonAge, alignName, BONDS } from '../src/dragons.js';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const CURRENT = path.join(ROOT, 'worlds', 'current.json');
export const STORIES = path.join(ROOT, 'stories');

let loadedFrom = null, loadedMtime = 0, dirty = false, note = null;
export const STATUS = path.join(ROOT, 'worlds', 'status.json');
export const ready = () => !!G.S;
const ageOf = S => S.mortalStart != null && S.year >= S.mortalStart ? { era: '지성의 시대', mortalYear: S.year - S.mortalStart + 1 } : { era: S.era === 'dawn' ? '태초(생명의 새벽)' : '불멸자들의 강림', mortalYear: null };
export function info() {
  const S = G.S; if (!S) return null;
  const o = { seed: S.seed, world: worldTitle(), year: yearText(S.year), ...ageOf(S), loadedFrom: loadedFrom === CURRENT ? '브라우저가 보낸 세계(worlds/current.json)' : loadedFrom, changedByAI: dirty };
  if (note) { o.note = note; if (!dirty) note = null; }
  // 브라우저에서 지금 다른 세계가 돌고 있으면 어느 답에서든 함께 알린다
  try {
    const live = JSON.parse(fs.readFileSync(STATUS, 'utf8'));
    if (Date.now() - live.at < 90000 && live.seed !== S.seed) o.browserNow = `주의: 사용자의 브라우저에서는 지금 다른 세계 「${live.world}」(씨앗 ${live.seed}, ${live.year})가 돌고 있습니다. AI가 보고 있는 것은 「${worldTitle()}」입니다. 그 세계를 보려면 사용자에게 「이야기책 → AI에게 보내기」를 눌러 달라고 하세요.`;
    else if (Date.now() - live.at < 90000 && live.mortalYear != null && o.mortalYear != null && live.mortalYear - o.mortalYear > 5) o.browserNow = `참고: 브라우저의 같은 세계는 지금 ${live.year}로, AI 사본보다 ${live.mortalYear - o.mortalYear}년 앞서 있습니다.`;
  } catch { }
  return o;
}
const worldTitle = () => G.S.worldName ? G.S.worldName.name : '이름 없는 행성';

// ── 불러오기 ──
// 한 글(문자열)로 담을 수 있는 크기는 512MB까지라, 큰 파일은 나눠 읽는다
const WHOLE_LIMIT = 256 * 1024 * 1024;
export async function loadFile(p) {
  const S = fs.statSync(p).size <= WHOLE_LIMIT ? JSON.parse(fs.readFileSync(p, 'utf8')) : await readWorldJSON(fs.createReadStream(p, { highWaterMark: 1024 * 1024 }));
  if (!S || S.seed == null) throw new Error('세계 파일이 아닙니다');
  loadWorld(S); loadedFrom = p; dirty = false; note = null;
  try { loadedMtime = fs.statSync(p).mtimeMs; } catch { loadedMtime = 0; }
  return info();
}
export function loadSeed(seed, years) {
  newWorld(String(seed)); while (G.S.era !== 'mortal') step();
  for (let i = 0; i < Math.max(0, years | 0) * 12; i++) step();
  loadedFrom = `씨앗 ${seed}, ${years}년 시뮬레이션`; dirty = false; note = null; loadedMtime = 0;
  return info();
}
// 브라우저에서 새로 보내면 알아서 다시 읽는다. 단, AI가 이미 시간을 흘리거나 명령을 내린 사본이면 덮어쓰지 않고 알린다
export async function ensure() {
  if (G.S) {
    if (loadedFrom === CURRENT && fs.existsSync(CURRENT)) {
      const m = fs.statSync(CURRENT).mtimeMs;
      if (m > loadedMtime + 1) {
        if (!dirty) { await loadFile(CURRENT); note = '브라우저에서 새로 보낸 세계를 다시 불러왔습니다.'; }
        else note = '브라우저에서 새 세계를 보냈지만, 지금 사본은 AI가 시간을 흘리거나 명령을 내린 상태라 그대로 두었습니다. 새 세계를 보려면 world_load를 부르세요(지금 사본은 world_save로 먼저 남길 수 있습니다).';
      }
    }
    return;
  }
  if (fs.existsSync(CURRENT)) await loadFile(CURRENT);
  else throw new Error('불러온 세계가 없습니다. 브라우저 시뮬레이터에서 「AI에게 보내기」를 누르거나 world_load로 씨앗을 지정하세요.');
}
// 시간을 흘리고, 그동안 다스리는 나라·영웅에게 일어난 일과 세상의 큰일을 돌려준다
export function advance(years) {
  const S = G.S, from = S.chron.length; dirty = true;
  for (let i = 0; i < years * 12; i++) step();
  const mine = controlled().map(c => c.ref);
  const evs = S.chron.slice(from).filter(e => e.imp >= 3 || e.refs.some(r => mine.includes(r)));
  return { ...info(), controlled: controlled(), events: evs.slice(-60).map(evOut), hiddenEvents: Math.max(0, evs.length - 60) };
}
export function controlled() {
  const S = G.S;
  return [...S.nations.filter(n => n.ctrl).map(n => ({ ref: 'n:' + n.id, name: natName(n), fallen: n.fallen != null, towns: n.towns.length, wars: n.wars.map(x => natName(S.nations[x])), allies: n.allies.map(x => natName(S.nations[x])), policy: n.policy || 'balanced', stability: pct(n.stability) })),
    ...S.heroes.filter(h => h.ctrl).map(h => ({ ref: 'h:' + h.id, name: heroName(h), alive: h.alive, busy: !!h.unit, fame: Math.round(h.fame) }))];
}
export function setControl(ref, on) {
  const [t, id] = ref.split(':'), o = t === 'n' ? G.S.nations[+id] : t === 'h' ? G.S.heroes[+id] : null;
  if (!o) throw new Error('나라(n:)나 영웅(h:)만 다스릴 수 있습니다');
  o.ctrl = !!on; dirty = true;
  return { ref, name: refName(ref), controlled: o.ctrl, note: on ? (t === 'n' ? '이 나라는 이제 스스로 전쟁을 걸지 않고 명령을 기다립니다. 다른 나라는 여전히 이 나라를 칠 수 있습니다.' : '이 영웅은 이제 스스로 길을 떠나지 않고 명령을 기다립니다.') : '다시 세상의 흐름에 맡겼습니다.' };
}
export function nationCommand({ ref, action, target, policy, reason }) {
  const n = G.S.nations[+ref.split(':')[1]];
  if (!n) throw new Error('그런 나라가 없습니다');
  const from = G.S.chron.length; dirty = true;
  const result = nationOrder(n, action, target ? +target.split(':')[1] : null, G.rng, { policy, reason });
  return { result, events: G.S.chron.slice(from).map(evOut), orders: NATION_ORDERS };
}
export function heroCommand({ ref, action, target }) {
  const h = G.S.heroes[+ref.split(':')[1]];
  if (!h) throw new Error('그런 영웅이 없습니다');
  const from = G.S.chron.length; dirty = true;
  const result = heroOrder(h, action, action === 'seal' ? target : target ? +target.split(':')[1] : null, G.rng);
  return { result, events: G.S.chron.slice(from).map(evOut), orders: HERO_ORDERS };
}
// AI가 움직인 세계를 파일로: 브라우저 이야기책 탭의 「AI가 움직인 세계 열기」로 연다
export async function saveWorld(p = path.join(ROOT, 'worlds', 'ai.json')) {
  const S = G.S; S.rngState = G.rng.s;
  fs.mkdirSync(path.dirname(p), { recursive: true });
  // 다 적은 뒤에 바꿔 놓는다: 도중에 끊겨도 앞서 저장한 세계가 깨지지 않는다
  const tmp = p + '.tmp', f = await fs.promises.open(tmp, 'w');
  try { await writeWorldJSON(S, chunk => f.appendFile(chunk)); await f.close(); fs.renameSync(tmp, p); }
  catch (e) { await f.close().catch(() => {}); fs.rmSync(tmp, { force: true }); throw e; }
  return { saved: p, ...info() };
}

// ── 공통 ──
const Y = y => y == null ? null : yearText(y);
const mortalYear = y => G.S.mortalStart != null ? y - G.S.mortalStart + 1 : y;
const fromMortal = n => G.S.mortalStart != null ? G.S.mortalStart + n - 1 : n;
export const toSimYear = n => n == null ? null : fromMortal(n);
const pct = v => Math.round(v * 100) / 100;
function events(ref, limit = 60, minImp = 1) {
  const S = G.S, ks = (G.idx[ref] || []).filter(k => S.chron[k].imp >= minImp);
  const pick = ks.length > limit ? ks.filter(k => S.chron[k].imp >= minImp + 1).slice(-limit) : ks;
  return collapseRuns(pick.map(k => S.chron[k])).map(evOut);
}
// 기록의 번호(id)와 까닭(because)·이어진 일의 수(ledTo)를 함께 내보낸다
export const evOutK = (e, k) => ({ id: k, ...evOut(e), ...(e.c != null ? { because: [].concat(e.c) } : {}), ...(G.kids && G.kids[k] ? { ledTo: G.kids[k].length } : {}) });
export const evOut = e => ({ year: yearText(e.y), y: mortalYear(e.y), importance: e.imp, category: e.cat, text: plain(e.text), refs: e.refs });
const nm = {
  h: id => heroName(G.S.heroes[id]), n: id => natName(G.S.nations[id]), i: id => G.S.imms[id].name, s: id => spName(G.S.species[id]),
  b: id => G.S.beasts[id].name, d: id => G.S.dragons[id].name, w: id => `${G.S.hordes[id].name} ${G.S.hordes[id].kind}`, q: id => G.S.items[id].name, x: id => G.S.sites[id].name,
  t: id => G.S.towns[id].name, c: id => G.S.curses[id].name, p: () => '예언', r: id => G.S.faiths[id].name, m: id => G.S.spells[id].name,
  f: id => featLabel(id), o: () => G.S.creator.name, k: id => id,
};
export const refName = ref => { const [t, id] = ref.split(':'); try { return nm[t] ? nm[t](isNaN(+id) ? id : +id) : ref; } catch { return ref; } };
const link = ref => ({ ref, name: refName(ref) });
const immLabel = i => `${i.name}${i.title ? ', ' + i.title : ''}`;
const STATE = { waiting: '아직 깨어나지 않음', active: '세상에 머무름', withdrawn: '은거함', sealed: '봉인됨', fallen: '타락함', aiding: '은거를 깨고 한 종족을 돕는 중' };
const holderText = h => { const S = G.S; return h.t === 'n' ? `${natName(S.nations[h.id])}의 보물고` : h.t === 'h' ? `${heroName(S.heroes[h.id])}의 손` : h.t === 'site' ? `${S.sites[h.id].name}에 잠듦` : h.t === 'lost' ? `${placeOf(h.region).replace(/\{\{[^|]+\|([^}]+)\}\}/g, '$1')} 어딘가에 잃어버림` : h.t === 'folk' ? `${plain(placeOf(h.region))} 백성의 손` : h.t === 'd' ? `드래곤 ${S.dragons[h.id].name}의 둥지` : h.t === 'b' ? `괴수 ${S.beasts[h.id].name}의 손` : h.t === 'w' ? `몬스터 무리 ${refName('w:' + h.id)}의 손` : '세상을 떠남'; };

// ── 지금 어느 세계를 보고 있는가 ──
const readJSON = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
export function status() {
  const meta = readJSON(path.join(ROOT, 'worlds', 'current.meta.json'));
  const live = readJSON(STATUS);
  const fresh = live && Date.now() - live.at < 60000;
  const sent = fs.existsSync(CURRENT) ? { ...(meta || {}), sentAt: new Date(fs.statSync(CURRENT).mtimeMs).toLocaleString('ko-KR') } : null;
  const out = {
    aiCopy: G.S ? info() : '아직 불러온 세계가 없습니다',
    lastSentFromBrowser: sent || '브라우저에서 아직 보낸 세계가 없습니다',
    browserNow: live ? { ...live, seenAgo: Math.round((Date.now() - live.at) / 1000) + '초 전', running: fresh } : '브라우저 상태를 알 수 없습니다 (시뮬레이터를 tools/serve.py로 열고, 새 판으로 새로 고쳐야 알려 줍니다)',
  };
  const same = (a, b) => a && b && a.seed === b.seed;
  if (G.S && live && !same({ seed: G.S.seed }, live)) out.advice = `브라우저에서는 지금 다른 세계(${live.world}, ${live.year})가 돌고 있습니다. 그 세계를 보려면 사용자에게 「이야기책 → AI에게 보내기」를 눌러 달라고 한 뒤 world_load를 부르세요.`;
  else if (G.S && live && live.mortalYear != null && info().mortalYear != null && live.mortalYear - info().mortalYear > 5) out.advice = `브라우저의 세계는 AI 사본보다 ${live.mortalYear - info().mortalYear}년 앞서 있습니다. 최신 상황을 보려면 「AI에게 보내기」를 다시 누르게 한 뒤 world_load를 부르세요.`;
  return out;
}

export function seeds({ kind, near, limit = 30 } = {}) {
  let n = null; if (near) { const [t, id] = near.split(':'); const o = t === 'h' ? G.S.heroes[+id] : t === 'n' ? G.S.towns[G.S.nations[+id]?.capital] : null; if (o) n = { x: o.x, y: o.y }; }
  let l = adventureSeeds({ limit: kind ? 80 : limit, near: n }); if (kind) l = l.filter(s => s.kind === kind);
  return l.slice(0, limit).map(s => ({ kind: s.kind, ref: s.ref, title: s.title, where: s.where, difficulty: s.diff, reward: s.reward, text: s.text, heroAction: s.action ? { action: s.action, target: s.target || s.ref } : null, distance: s.dist != null ? Math.round(s.dist) : undefined }));
}

// ── 목록 ──
export const KIND_KEYS = { hero: 'h', nation: 'n', immortal: 'i', servant: 'i', race: 's', species: 's', beast: 'b', horde: 'w', item: 'q', site: 'x', town: 't', curse: 'c', prophecy: 'p', faith: 'r', spell: 'm', dragon: 'd' };
export function list(kind, { alive = false, limit = 50, query = '' } = {}) {
  const S = G.S, q = query.trim();
  const has = s => !q || s.includes(q);
  let out = [];
  switch (kind) {
    case 'hero': out = S.heroes.filter(h => (!alive || h.alive) && has(heroName(h))).sort((a, b) => b.fame - a.fame).map(h => ({ ref: 'h:' + h.id, name: heroName(h), role: ROLES[h.role], nation: natName(S.nations[h.nation]), fame: Math.round(h.fame), alive: h.alive, away: h.away ? WAYS[h.away === 'hermit' ? 'hidden' : h.away] || h.away : null, life: `${Y(h.born)} – ${h.died != null ? Y(h.died) : h.away ? Y(h.awayYear) : '살아 있음'}` })); break;
    case 'nation': out = S.nations.filter(n => (!alive || n.fallen == null) && has(natName(n))).sort((a, b) => (a.fallen != null) - (b.fallen != null) || (b.peak || 0) - (a.peak || 0)).map(n => ({ ref: 'n:' + n.id, name: natName(n), race: spName(S.species[n.sp]), towns: n.towns.length, peakTowns: n.peak || n.towns.length, founded: Y(n.founded), fallen: Y(n.fallen), character: moralLabel(n.moral) })); break;
    case 'immortal': case 'servant': out = S.imms.filter(i => i.state !== 'waiting' && (kind === 'servant' ? i.tier === 1 : i.tier === 0) && has(i.name)).map(i => ({ ref: 'i:' + i.id, name: immLabel(i), domain: DOMAIN[i.domain].name, state: STATE[i.state], lord: i.lord != null ? S.imms[i.lord].name : null })); break;
    case 'race': out = S.species.filter(s => s.sentient && has(spName(s))).map(s => ({ ref: 's:' + s.id, name: spName(s), form: s.form, ageless: !!s.ageless, nations: S.nations.filter(n => n.fallen == null && n.sp === s.id).length, gone: s.gone ? WAYS[s.gone.way] : null, extinct: s.extinct != null })); break;
    case 'species': out = S.species.filter(s => !s.sentient && (!alive || s.extinct == null) && has(spName(s))).sort((a, b) => (b.wonder ? 1 : 0) - (a.wonder ? 1 : 0) || b.total - a.total).map(s => ({ ref: 's:' + s.id, name: spName(s), kind: s.label, wonder: !!s.wonder, extinct: s.extinct != null })); break;
    case 'beast': out = S.beasts.filter(b => (!alive || b.alive) && has(b.name)).sort((a, b) => b.power - a.power).map(b => ({ ref: 'b:' + b.id, name: b.name, kind: b.kind, power: Math.round(b.power), alive: b.alive, dormant: !!b.dormant, raids: b.kills })); break;
    case 'horde': out = (S.hordes || []).filter(h => (!alive || h.gone == null) && has(h.name + ' ' + h.kind)).sort((a, b) => (a.gone != null) - (b.gone != null) || b.size - a.size).map(h => ({ ref: 'w:' + h.id, name: `${h.name} ${h.kind}`, rank: rankOf(h), alignment: alignText(h.moral), size: Math.round(h.size), master: h.master ? refName(h.master.t === 'n' ? 'n:' + h.master.id : h.master.t + ':' + h.master.id) : null, gone: h.gone != null })); break;
    case 'item': out = (S.items || []).filter(it => has(it.name)).map(it => ({ ref: 'q:' + it.id, name: it.name, kind: it.kind, power: it.power, where: holderText(it.holder), moves: it.moves })); break;
    case 'site': out = S.sites.filter(s => has(s.name)).map(s => ({ ref: 'x:' + s.id, name: s.name, kind: s.kind, type: s.sanctum ? '은거처' : s.mystery ? '신비' : '성소' })); break;
    case 'curse': out = S.curses.filter(c => (!alive || c.active) && has(c.name)).map(c => ({ ref: 'c:' + c.id, name: c.name, kind: c.kind === 'bless' ? '축복' : '저주', active: c.active, text: plain(c.text) })); break;
    case 'prophecy': out = S.props.map(p => ({ ref: 'p:' + p.id, text: plain(p.text), state: p.fulfilled != null ? '이루어짐' : p.failed != null ? '빗나감' : '기다림', year: Y(p.year) })); break;
    case 'faith': out = (S.faiths || []).filter(f => has(f.name)).map(f => ({ ref: 'r:' + f.id, name: f.name, meaning: f.meaning, deity: f.deity != null ? S.imms[f.deity].name : S.creator.name + '(창조주)' })); break;
    case 'dragon': out = (S.dragons || []).filter(d => (!alive || d.alive) && has(d.name)).sort((a, b) => (!a.alive) - (!b.alive) || dragonPower(b) - dragonPower(a)).map(d => ({ ref: 'd:' + d.id, name: d.name, title: d.title, kind: DRAGON_KINDS[d.from].name + '의 드래곤', opposite: S.imms[d.opp] ? `${S.imms[d.opp].name}(${DOMAIN[S.imms[d.opp].domain].name})의 정반대` : null, age: dragonAge(d), power: Math.round(dragonPower(d)), alignment: alignName(d), moral: +d.moral.toFixed(2), alive: d.alive, cause: d.alive ? null : plain(d.cause || ''), raids: d.raids, where: plain(placeOf(d.lair)) })); break;
    case 'age': out = (S.ages || []).map((a, i) => ({ index: i, name: a.name, from: Y(a.start), to: a.end != null ? Y(a.end) : '지금', why: plain(a.why) })); break;
    case 'saga': out = (S.sagas || []).map(s => ({ id: s.id, title: s.title, subtitle: s.subtitle, refs: s.refs })); break;
    default: throw new Error('모르는 종류: ' + kind);
  }
  return { total: out.length, items: out.slice(0, limit) };
}

export function search(query, limit = 30) {
  const out = [];
  for (const k of ['hero', 'nation', 'immortal', 'servant', 'race', 'beast', 'dragon', 'horde', 'item', 'site', 'faith', 'curse']) for (const x of list(k, { query, limit: 10 }).items) out.push({ kind: k, ...x });
  return out.slice(0, limit);
}

// ── 한 대상의 자세한 기록 ──
export function get(ref, { timeline = 60 } = {}) {
  const S = G.S, [t, sid] = ref.split(':'), id = +sid;
  let d;
  switch (t) {
    case 'h': { const h = S.heroes[id]; const n = S.nations[h.nation];
      d = { kind: '영웅', name: heroName(h), meaning: h.meaning, family: h.family, race: spName(S.species[h.sp]), nation: link('n:' + h.nation), role: ROLES[h.role], traits: h.traits, stats: h.stats, character: moralDetail(h.moral), portrait: plain(portrait(h)),
        born: Y(h.born), died: Y(h.died), cause: h.cause ? plain(h.cause) : null, away: h.away ? (h.away === 'depart' ? '세상 끝으로 떠남' : h.away === 'under' ? '땅속으로 내려감' : '숨어 삶') : null, ageless: h.lifespan === Infinity || h.lifespan == null,
        demigodOf: h.demigod != null ? link('i:' + h.demigod) : null, destiny: h.destiny ? { prophecy: h.destiny.prop != null ? plain(S.props[h.destiny.prop].text) : null, curse: h.destiny.curse != null ? S.curses[h.destiny.curse].name : null, beast: h.destiny.beast != null ? S.beasts[h.destiny.beast].name : null } : null,
        fame: Math.round(h.fame), itemLimit: HERO_ITEM_LIMIT, spells: (h.spells || []).map(x => S.spells[x].name), items: (S.items || []).filter(it => it.destroyed == null && it.holder.t === 'h' && it.holder.id === h.id).map(it => link('q:' + it.id)),
        lovedBy: S.imms.filter(i => i.lover && i.lover.t === 'h' && i.lover.id === h.id).map(i => link('i:' + i.id)), kin: S.heroes.filter(o => o !== h && o.family === h.family).slice(0, 12).map(o => link('h:' + o.id)), remembered: h.died != null || h.away ? plain(remembered(h)) : null,
        ruled: n.ruler === h.id || h.reignStart != null ? natName(n) : null,
        legend: !!h.legend, party: (h.party || []).map(x => link('h:' + x)), companionOf: h.companionOf != null ? link('h:' + h.companionOf) : h.exParty != null ? link('h:' + h.exParty) : null,
        desire: h.desire ? { kind: DESIRE[h.desire.kind], because: h.desire.why, since: yearText(h.desire.since), state: { open: '품은 채', done: '이룸', broken: '꺾임' }[h.desire.state], entry: h.desire.entry ?? null } : null,
        goal: h.goal ? { kind: GOAL_NAMES[h.goal.kind], oath: plain(goalText(h.goal)), state: { open: '좇는 중', done: '이룸', lost: '남이 먼저 이룸', failed: '이루지 못함' }[h.goal.state], since: Y(h.goal.since), end: h.goal.end != null ? Y(h.goal.end) : null } : null,
        dragonBond: h.dragonBond ? { kind: BONDS[h.dragonBond.kind], dragon: S.dragons[h.dragonBond.d]?.name, ref: 'd:' + h.dragonBond.d, met: h.dragonBond.state === 'pending' ? '아직 만나지 못했다' : h.dragonBond.met ? Y(h.dragonBond.met) : '태어날 때부터' } : null,
        pastGoals: (h.pastGoals || []).map(g => `${plain(g.line).replace(/겠다는$/, '겠다')} — ${{ done: '이룸', lost: '남이 먼저 이룸', failed: '이루지 못함' }[g.state]}`) };
      break; }
    case 'i': { const i = S.imms[id];
      d = { kind: i.tier === 1 ? '권속' : '불멸자', name: immLabel(i), character: immCharacter(i).join(' '), domain: DOMAIN[i.domain].name, temper: i.temper, goodness: pct(i.moral), state: STATE[i.state], power: pct(i.power), lord: i.lord != null ? link('i:' + i.lord) : null,
        bonds: Object.entries(i.bonds || {}).map(([o, b]) => ({ with: link('i:' + o), bond: BOND[b] || b })), wounds: activeImmWounds(i).map(w => w.what || w), healedWounds: healedImmWounds(i).map(w => ({ what: w.what, healed: Y(w.healed) })), lover: i.lover ? { name: i.lover.t === 'h' ? heroName(S.heroes[i.lover.id]) : i.lover.name, ref: i.lover.t === 'h' ? 'h:' + i.lover.id : null, since: Y(i.lover.since) } : null, lostLoves: (i.lost || []).map(l => `${l.name} (${Y(l.year)}에 잃음)`),
        servants: S.imms.filter(x => x.lord === i.id || x.creator === i.id).map(x => link('i:' + x.id)), faiths: (S.faiths || []).filter(f => f.deity === i.id).map(f => link('r:' + f.id)),
        worshippers: S.nations.filter(n => n.fallen == null && n.faith != null && S.faiths[n.faith].deity === i.id).map(n => link('n:' + n.id)),
        madeRaces: S.species.filter(s => s.sentient && (s.origin.by === i.id || s.origin.awakenedBy === i.id)).map(s => link('s:' + s.id)), madeLife: S.species.filter(s => !s.sentient && s.origin.by === i.id).slice(0, 20).map(s => link('s:' + s.id)),
        madeBeasts: S.beasts.filter(b => b.creator && b.creator.t === 'i' && b.creator.id === i.id).map(b => link('b:' + b.id)), madeHordes: (S.hordes || []).filter(h => h.maker === i.id || (h.master && h.master.t === 'i' && h.master.id === i.id)).map(h => link('w:' + h.id)),
        sites: S.sites.filter(s => s.imm === i.id).map(s => link('x:' + s.id)), items: (S.items || []).filter(it => it.maker.t === 'i' && it.maker.id === i.id).map(it => link('q:' + it.id)),
        spells: S.spells.filter(s => s.creator.t === 'i' && s.creator.id === i.id).map(s => s.name), sanctum: i.sanctum ? i.sanctum.kind : null, withdrew: Y(i.withdrew), helpedHeroes: (i.helpedHeroes || []).map(x => link('h:' + x)) };
      break; }
    case 'n': { const n = S.nations[id];
      d = { kind: '나라', name: natName(n), meaning: n.meaning, race: link('s:' + n.sp), government: GOV[n.gov].name, founded: Y(n.founded), fallen: Y(n.fallen), parent: n.parent != null ? link('n:' + n.parent) : null, reborn: n.reborn != null ? link('n:' + n.reborn) : null,
        character: moralDetail(n.moral), towns: n.towns.length, peakTowns: n.peak || n.towns.length, capital: n.capital != null ? S.towns[n.capital].name : null, population: Math.round(n.pop), era: eraName(techTier(n)), techs: n.tech.map(k => TECH[k].name),
        faith: n.faith != null ? link('r:' + n.faith) : null, ruler: n.ruler != null ? link('h:' + n.ruler) : null, rulers: n.rulers, wars: n.wars.map(x => link('n:' + x)), allies: n.allies.map(x => link('n:' + x)), trade: partnersOf(n).slice(0, 8).map(p => ({ with: link('n:' + p.nation.id), volume: p.vol >= 8 ? '활발' : p.vol >= 4 ? '꾸준' : '드묾' })), spells: n.spells.map(x => S.spells[x].name),
        royalTreasuresInUse: (S.items || []).filter(it => it.destroyed == null && it.royalNation === id).map(it => link('q:' + it.id)), darkLord: n.darkLord != null ? link('i:' + n.darkLord) : null, treasures: (S.items || []).filter(it => it.destroyed == null && it.holder.t === 'n' && it.holder.id === n.id).map(it => link('q:' + it.id)),
        memory: Object.entries(n.memory || {}).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 12).map(([k, v]) => ({ ...link(k), feeling: v < 0 ? '원한' : '은혜', strength: Math.round(v) })), monsterFriends: (S.hordes || []).filter(h => h.gone == null && h.friend === n.id).map(h => link('w:' + h.id)), greatHeroes: S.heroes.filter(h => h.nation === n.id && h.fame >= 6).sort((a, b) => b.fame - a.fame).slice(0, 12).map(h => link('h:' + h.id)) };
      break; }
    case 's': { const s = S.species[id];
      d = { kind: s.sentient ? '지성 종족' : '생물', name: spName(s), label: s.label, form: s.form, description: s.desc, temperament: s.arch ? describeArch(s) : null, customs: s.customs || null, ageless: !!s.ageless, wonder: !!s.wonder,
        origin: s.origin.by != null ? link('i:' + s.origin.by) : s.origin.awakenedBy != null ? link('i:' + s.origin.awakenedBy) : '스스로 생겨남', born: Y(s.born), awakened: Y(s.sapient), extinct: Y(s.extinct), gone: s.gone ? { way: WAYS[s.gone.way], place: s.gone.name, year: Y(s.gone.year) } : null,
        nations: S.nations.filter(n => n.sp === s.id).slice(0, 30).map(n => ({ ...link('n:' + n.id), fallen: n.fallen != null })) };
      break; }
    case 'd': { const x = S.dragons[id], k = DRAGON_KINDS[x.from], im = S.imms[x.opp];
      d = { kind: '드래곤', name: x.name, title: x.title, element: k.name, otherWorld: true,
        opposite: im ? { immortal: link('i:' + im.id), domain: DOMAIN[im.domain].name } : null,
        look: k.look, breath: k.breath, arrived: Y(x.arrived), age: dragonAge(x), lifespan: '4,000~7,000년 사이. 미리 알 수 없다', alive: x.alive, died: Y(x.died), cause: x.cause ? plain(x.cause) : null,
        killedBy: x.killer ? link((x.killer.t === 'h' ? 'h:' : x.killer.t === 'n' ? 'n:' : 'i:') + x.killer.id) : null,
        power: Math.round(dragonPower(x)), alignment: alignName(x), moral: +x.moral.toFixed(2),
        lair: plain(placeOf(x.lair)), territory: '둥지에서 30 남짓한 거리의 땅을 제 영역으로 삼는다', gold: Math.round(x.gold),
        dragonSpells: x.spells.map(i => ({ ...link('m:' + i), effect: EFFECTS[S.spells[i].effect], note: '드래곤에게서만 배울 수 있는 마법' })),
        hoard: (S.items || []).filter(it => it.destroyed == null && it.holder.t === 'd' && it.holder.id === x.id).map(it => link('q:' + it.id)),
        guardianOf: x.guardOf != null ? link('n:' + x.guardOf) : null,
        slaveHordes: (S.hordes || []).filter(w => w.gone == null && w.master && w.master.t === 'd' && w.master.id === x.id).map(w => link('w:' + w.id)),
        friends: x.friends.filter(i => S.heroes[i]).map(i => link('h:' + i)),
        wounds: x.wounds.map(w => ({ year: Y(w.y), what: plain(w.what) })),
        grudges: x.grudges.map(g => ({ ...link((g.t === 's' ? 's:' : g.t + ':') + g.id), why: g.why, since: Y(g.y) })),
        deeds: { raids: x.raids, taughtMagic: x.taught, gaveTreasure: x.gifts, visitedInDisguise: x.disguises } };
      break; }
    case 'b': { const b = S.beasts[id];
      d = { kind: '괴수', name: b.name, type: b.kind, description: b.desc, power: Math.round(b.power), alive: b.alive, dormant: !!b.dormant, born: Y(b.born), died: Y(b.died), lair: plain(placeOf(b.lair ?? b.region)), raids: b.kills, origin: b.origin,
        maker: b.creator && b.creator.t === 'i' ? link('i:' + b.creator.id) : null, slainBy: b.killer != null ? link('h:' + b.killer) : null, followers: (S.hordes || []).filter(h => h.master && h.master.t === 'b' && h.master.id === b.id).map(h => link('w:' + h.id)) };
      break; }
    case 'w': { const h = S.hordes[id], k = HKINDS.find(x => x.n === h.kind);
      d = { kind: '몬스터 무리', name: `${h.name} ${h.kind}`, rank: rankOf(h), alignment: alignText(h.moral), description: k?.desc, chief: h.chief, size: Math.round(h.size), camps: h.camps.length, home: plain(placeOf(h.region)), born: Y(h.born), gone: Y(h.gone), goneWhy: h.goneWhy || null,
        master: h.master ? link(h.master.t === 'n' ? 'n:' + h.master.id : h.master.t + ':' + h.master.id) : null, maker: h.maker != null ? link('i:' + h.maker) : null, friendNation: h.friend != null ? link('n:' + h.friend) : null,
        raids: h.raids, wins: h.wins, losses: h.losses, razed: h.razed, slainBy: h.slainBy != null ? link('h:' + h.slainBy) : null, history: h.deeds.map(x => `${Y(x.y)} — ${x.text}`) };
      break; }
    case 'q': { const it = S.items[id];
      d = { kind: '보물', name: it.name, native: it.native, type: it.kind, power: it.power, effect: boonSay(it), drawback: baneOf(it) ? baneOf(it).say : null, made: Y(it.year), maker: it.maker.t === 'o' ? S.creator.name : link(it.maker.t + ':' + it.maker.id), where: holderText(it.holder), effectActive: it.destroyed == null && it.holder.t === 'h' && !!S.heroes[it.holder.id]?.alive, royalNation: it.royalNation != null ? link('n:' + it.royalNation) : null, hiddenBy: it.hiddenBy != null ? link('h:' + it.hiddenBy) : null, destroyed: Y(it.destroyed), moves: it.moves };
      break; }
    case 'x': { const s = S.sites[id];
      d = { kind: s.sanctum ? '은거처' : s.mystery ? '신비' : '성소', name: s.name, meaning: s.meaning, type: s.kind, description: siteDesc(s), effect: siteInfo(s)?.text || null, place: plain(placeOf(s.region)), founder: s.imm != null ? link('i:' + s.imm) : S.creator.name, spells: s.spells.map(x => S.spells[x].name) };
      break; }
    case 'c': { const c = S.curses[id]; d = { kind: c.kind === 'bless' ? '축복' : '저주', name: c.name, text: plain(c.text), power: c.power, active: c.active, year: Y(c.year), lifted: Y(c.lifted), caster: c.caster.t === 'o' ? S.creator.name : link((c.caster.t === 'i' ? 'i:' : 'h:') + c.caster.id) }; break; }
    case 'p': { const p = S.props[id]; d = { kind: '예언', text: plain(p.text), year: Y(p.year), speaker: link((p.speaker.t === 'i' ? 'i:' : 'h:') + p.speaker.id), fulfilled: Y(p.fulfilled), failed: Y(p.failed), child: p.data.child != null ? link('h:' + p.data.child) : null }; break; }
    case 'r': { const f = S.faiths[id]; d = { kind: '신앙', name: f.name, meaning: f.meaning, doctrine: doctrine(f), deity: f.deity != null ? link('i:' + f.deity) : { ref: 'o:0', name: S.creator.name, kind: '창조주' }, founded: Y(f.founded), parent: f.parent != null ? link('r:' + f.parent) : null, tenets: moralDetail(f.tenets), nations: S.nations.filter(n => n.fallen == null && n.faith === f.id).map(n => link('n:' + n.id)) }; break; }
    case 't': { const tw = S.towns[id]; d = { kind: '도시', name: tw.name, meaning: tw.meaning, nation: link('n:' + tw.nation), founded: Y(tw.founded), ruined: Y(tw.ruined), ruinWhy: tw.ruinWhy ? plain(tw.ruinWhy) : null, population: Math.round(tw.pop), place: plain(placeOf(tw.region)) }; break; }
    case 'o': { const c = S.creator; d = { kind: '세상을 지은 이', name: c.name, title: c.title, epithet: c.epithet, rules: c.rules, acts: c.acts }; break; }
    default: throw new Error('이 종류는 아직 자세히 볼 수 없습니다: ' + ref);
  }
  return { ref, ...strip(d), timeline: events(ref, timeline) };
}
const strip = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length)));

export function chronicle({ from, to, ref, minImportance = 2, category, limit = 80, eventId, as } = {}) {
  if (eventId != null) return chain(eventId);
  const S = G.S, a = from != null ? toSimYear(from) : -Infinity, b = to != null ? toSimYear(to) : Infinity;
  const keep = k => { const e = S.chron[k]; return e.y >= a && e.y <= b && e.imp >= minImportance && (!category || e.cat === category); };
  let sel;
  if (ref) sel = (G.idx[ref] || []).filter(keep);
  else { sel = []; for (let k = 0; k < S.chron.length; k++) if (keep(k)) sel.push(k); }
  if (as != null) {
    const n = S.nations[as]; if (!n) return { error: `나라 ${as}가 없습니다` };
    // 그 나라의 기록자가 적었을 글: 모르는 일·잊힌 일은 빠지고, 제 나라 일은 비틀린다. truth는 사실(창조주의 기록)
    const ev = [];
    for (const k of sel) { const l = scribeLine(k, as); if (l.text == null && !l.hidden) continue; ev.push({ ...evOutK(S.chron[k], k), written: l.text == null ? null : plain(l.text), how: SCRIBE_KINDS[l.kind] }); }
    return { as: natName(n), note: '기록자는 전부를 보지 못한다. written이 그 나라 기록자가 적은 글(null은 적지 않음), text가 사실이다. how가 「있는 그대로」가 아니면 사실과 다르다.', total: ev.length, events: ev.slice(-limit) };
  }
  return { total: sel.length, events: sel.slice(-limit).map(k => evOutK(S.chron[k], k)) };
}

// 한 기록의 까닭과 그 기록이 부른 일. 기록의 번호(id)는 chronicle이 돌려준다
export function chain(id) {
  const S = G.S, e = S.chron[id];
  if (!e) return { error: '그런 기록이 없습니다', id };
  const line = k => evOutK(S.chron[k], k);
  return {
    event: line(id),
    causes: causesOf(id, 6, 24).map(c => ({ depth: c.depth, ...line(c.k) })),
    effects: effectsOf(id, 3, 30).map(c => ({ depth: c.depth, ...line(c.k) })),
    note: 'causes는 가까운 까닭부터, effects는 가까운 일부터다. 연대기에 까닭이 적히지 않은 일(자연스러운 흐름, 인과를 따로 묶지 않은 사건)은 비어 있을 수 있다.',
  };
}

export function overview() {
  const S = G.S;
  const alive = S.nations.filter(n => n.fallen == null).sort((a, b) => b.towns.length - a.towns.length);
  return {
    ...(info().browserNow ? { browserNow: info().browserNow } : {}),
    world: worldTitle(), seed: S.seed, now: yearText(S.year), era: S.era,
    creator: { name: S.creator.name, title: S.creator.title, rules: S.creator.rules },
    sky: { suns: S.sky.suns.map(s => s.desc), moons: S.sky.moons.map(m => m.desc) },
    ages: (S.ages || []).map(a => `${a.name} (${Y(a.start)} – ${a.end != null ? Y(a.end) : '지금'}): ${plain(a.why)}`),
    immortals: S.imms.filter(i => i.tier === 0 && i.state !== 'waiting').map(i => `${immLabel(i)} — ${DOMAIN[i.domain].name}, ${STATE[i.state]}`),
    servants: S.imms.filter(i => i.tier === 1).length,
    races: S.species.filter(s => s.sentient).map(s => `${spName(s)}${s.gone ? ` (${WAYS[s.gone.way]})` : s.extinct != null ? ' (사라짐)' : ''}`),
    nations: alive.slice(0, 20).map(n => `${natName(n)} — ${spName(S.species[n.sp])}, 도시 ${n.towns.length}, ${moralLabel(n.moral)}`), fallenNations: S.nations.length - alive.length,
    heroes: { total: S.heroes.length, famous: S.heroes.filter(h => h.fame >= 8).sort((a, b) => b.fame - a.fame).slice(0, 15).map(h => `${heroName(h)} (h:${h.id})`) },
    beasts: S.beasts.filter(b => b.alive).length, hordes: (S.hordes || []).filter(h => h.gone == null).length, treasures: (S.items || []).length, mysteries: S.sites.length, sagas: (S.sagas || []).length,
    hint: '대상은 ref로 가리킵니다 (h:영웅, n:나라, i:불멸자·권속, s:종족·생물, b:괴수, w:몬스터 무리, q:보물, x:신비·성소, c:축복·저주, p:예언, r:신앙, t:도시, o:0 세상을 지은 이).',
  };
}

// ── 이야기 재료: AI가 신화처럼 각색할 수 있게 한 대상의 일생과 그 둘레를 엮는다 ──
export function storyMaterial(ref, { castSize = 12 } = {}) {
  const S = G.S;
  const main = get(ref, { timeline: 120 });
  // 등장인물: 연대기에 함께 나온 대상들을 자주 나온 순서대로
  const count = new Map();
  for (const k of G.idx[ref] || []) for (const r of S.chron[k].refs) if (r !== ref && /^[hinbwqsx]:/.test(r)) count.set(r, (count.get(r) || 0) + 1);
  const cast = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, castSize).map(([r, c]) => { let brief = null; try { const g = get(r, { timeline: 0 }); brief = pickBrief(g); } catch { } return { ref: r, name: refName(r), together: c, brief }; });
  // 이야기의 굴곡: 중요한 일과 운명의 장치(예언·저주·사랑·배신·타락·상처)를 짚는다
  const tl = main.timeline || [];
  const hooks = tl.filter(e => /예언|저주|축복|사랑|배신|타락|상처|봉인|맹세|쓰러뜨렸다|쓰러졌다|숨을 거두었다|왕좌|무너졌다|떠났다|숨겼다|되찾았다|독립/.test(e.text)).map(e => `${e.year}: ${e.text}`);
  const themes = [];
  const all = tl.map(e => e.text).join(' ');
  if (/타락|어둠의 군주|비틀렸다/.test(all)) themes.push('타락과 그 대가');
  if (/사랑/.test(all)) themes.push('불멸과 필멸 사이의 사랑');
  if (/예언/.test(all)) themes.push('예언과 운명');
  if (/저주/.test(all)) themes.push('저주와 그 풀림');
  if (/배신|동맹을 저버리고/.test(all)) themes.push('배신');
  if (/쓰러뜨렸다|괴수|무리/.test(all)) themes.push('괴물과의 싸움');
  if (/무너졌다|사라졌다|폐허/.test(all)) themes.push('영광의 몰락');
  if (/떠났다|은거|숨었다/.test(all)) themes.push('떠남과 남겨진 이들');
  if (/독립|되찾았다|등을 돌렸다/.test(all)) themes.push('억압과 해방');
  const third = Math.max(1, Math.floor(tl.length / 3));
  return {
    subject: main, cast, turningPoints: hooks.slice(0, 30), themes,
    arc: { beginning: tl.slice(0, third).map(e => `${e.year}: ${e.text}`).slice(0, 12), middle: tl.slice(third, third * 2).map(e => `${e.year}: ${e.text}`).slice(0, 14), end: tl.slice(third * 2).map(e => `${e.year}: ${e.text}`).slice(-14) },
    world: { name: worldTitle(), creator: S.creator.name, sky: `해 ${S.sky.suns.length}개, 달 ${S.sky.moons.length}개`, now: yearText(S.year) },
    guidance: GUIDE,
  };
}
const pickBrief = g => { const keys = ['kind', 'role', 'domain', 'type', 'race', 'nation', 'state', 'alignment', 'description', 'character', 'traits']; const o = {}; for (const k of keys) if (g[k] != null) o[k] = typeof g[k] === 'object' && g[k].name ? g[k].name : g[k]; return o; };

export const GUIDE = [
  '사실(누가, 언제, 무엇을 했고 어떻게 끝났는지)은 기록과 어긋나지 않게 지킨다. 기록에 없는 대사·속마음·장면 묘사는 인물의 성격과 성향에 맞게 지어내도 된다.',
  '문체는 신화와 연대기의 높은 말씨: 「~하였다」「~이었으니」 같은 예스러운 종결, 긴 호흡의 문장과 짧은 단언을 섞는다. 별칭(「정복자」, 「별의 아이」)과 가문·계보를 자주 부른다.',
  '복선과 회수: 예언·저주·맹세·보물을 앞에서 내비치고 뒤에서 거둔다. 비극은 성격의 결함에서 오게 한다.',
  '불멸자는 멀고 위엄 있게, 필멸자는 가깝고 뜨겁게 그린다. 은거한 불멸자는 세상일에 직접 손대지 않는다(이 세계의 규칙).',
  '장소는 땅의 이름과 하늘(해와 달)로 분위기를 잡고, 이름의 뜻(meaning)을 풀어 시처럼 쓴다.',
  '끝은 여운으로: 노래꾼들이 지금도 부르는 이야기, 남겨진 폐허나 보물, 아직 끝나지 않은 운명.',
  ...CRAFT,
];

// ── 각색한 이야기 저장: 브라우저의 이야기책에서 읽힌다 ──
export function saveRetelling({ ref, title, subtitle, kind = 'myth', text }) {
  const S = G.S, dir = path.join(STORIES, String(S.seed).replace(/[^\w가-힣-]/g, '_'));
  fs.mkdirSync(dir, { recursive: true });
  const idxP = path.join(dir, 'index.json');
  const idx = fs.existsSync(idxP) ? JSON.parse(fs.readFileSync(idxP, 'utf8')) : [];
  const id = (idx.reduce((m, x) => Math.max(m, x.id), 0) || 0) + 1;
  const file = `${id}.md`;
  fs.writeFileSync(path.join(dir, file), text, 'utf8');
  idx.push({ id, file, title, subtitle: subtitle || '', kind, ref: ref || null, worldYear: yearText(S.year), saved: new Date().toISOString() });
  fs.writeFileSync(idxP, JSON.stringify(idx, null, 1), 'utf8');
  return { id, path: path.join(dir, file) };
}
export function listRetellings() {
  const S = G.S, idxP = path.join(STORIES, String(S.seed).replace(/[^\w가-힣-]/g, '_'), 'index.json');
  return fs.existsSync(idxP) ? JSON.parse(fs.readFileSync(idxP, 'utf8')) : [];
}
export function saga(id) { const s = (G.S.sagas || [])[id]; if (!s) throw new Error('그런 이야기가 없습니다'); return { title: s.title, subtitle: s.subtitle, refs: s.refs, text: s.paras.map(plain).join('\n\n') }; }
