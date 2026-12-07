// 이야기책: 큰 전쟁, 영웅의 일생, 제국의 흥망, 종족의 떠남을 한 편의 이야기로 엮는다
import { G, yearText } from './state.js';
import { R, J, plain, natName, heroName, spName, placeOf, log, collapseRuns } from './chron.js';
import { GOV } from './data.js';
import { josa } from './lang.js';
import { portrait, sayAny, immSay, remembered } from './quotes.js';
import { RNG, hashStr } from './rng.js';
import { warBattleEntries, warRecordLines } from './warrecords.js';

export const KINDS = { catastrophe: '대재앙의 연대기', workshop: '공방과 조정의 협약', treasure: '보물의 내력', war: '전쟁사', hero: '영웅 서사시', empire: '흥망사', race: '떠난 이들의 노래', tragedy: '비가(悲歌)', tyrant: '폭군의 연대기', dragon: '용의 전설' };
const S_ = () => G.S;
KINDS.hordeHero = '몬스터 무리의 영웅';
export function hordeHeroSaga(hero,horde,entries,start) {
  const key='horde-hero:'+hero.id;
  styleFor(key);
  publish('hordeHero',hero.name+', '+hero.title,KINDS.hordeHero+' · '+start+' – '+yearText(hero.end.year),
    weave(entries.map(k=>G.S.chron[k])),['u:'+hero.id,'w:'+horde.id],key);
}

// pin: 줄이더라도 반드시 남길 기록 번호들(그 책을 쓰게 만든 성취와 결말). 처음과 끝 기록도 늘 남긴다
function entriesFor(refs, from, to, minImp, cats, limit = 45, pin = null) {
  const S = S_(), set = new Set();
  for (const r of refs) for (const k of (G.idx[r] || [])) set.add(k);
  let ks = [...set].filter(k => { const e = S.chron[k]; return e.y >= from && e.y <= to && e.imp >= minImp && (!cats || cats.includes(e.cat)); }).sort((a, b) => a - b);
  if (ks.length > limit) {
    const keep = new Set([ks[0], ks.at(-1), ...(pin || [])]);
    const rest = ks.filter(k => !keep.has(k)), room = Math.max(10, limit - keep.size);
    let pick = rest;
    if (rest.length > room) {
      const hi = rest.filter(k => S.chron[k].imp >= minImp + 1);
      pick = hi.length >= room * 0.5 ? hi.slice(0, room) : rest.filter((k, i) => i % Math.ceil(rest.length / room) === 0);
    }
    ks = [...new Set([...keep, ...pick])].sort((a, b) => a - b);
  } else if (pin) ks = [...new Set([...ks, ...pin])].sort((a, b) => a - b);
  return collapseRuns(ks.map(k => S.chron[k]));
}
// 영웅의 맹세에서 본문에 반드시 남길 기록: 맹세를 적은 줄, 결말, 무게 있는 걸음(중요도 2 이상). 너무 많으면 결말과 처음을 먼저 지키고 무거운 것부터 채운다
function oathPins(h, cap = 24) {
  const S = S_(), must = [], more = [];
  for (const k of G.idx['h:' + h.id] || []) {
    const e = S.chron[k], o = e.oath; if (!o || o.hero !== h.id) continue;
    if (o.end || o.remedy || o.returnedRoad || k === h.goal?.returnEntry || k === o.root) must.push(k); else if (e.imp >= 2) more.push(k);
  }
  more.sort((a, b) => S.chron[b].imp - S.chron[a].imp || b - a);
  return [...must, ...more.slice(0, Math.max(0, cap - must.length))];
}

// 기록을 이야기 문단으로: 때를 잇는 말을 붙여 이어 쓴다
function weave(entries) {
  const paras = []; let cur = [], prevY = null;
  for (const e of entries) {
    let lead;
    if (prevY == null) lead = `${yearText(e.y)},`;
    else if (e.y === prevY) lead = rand(['같은 해,', '그해,', '그리고']);
    else { const d = e.y - prevY; lead = d === 1 ? rand(['이듬해,', '해가 바뀌자,', '다음 해,']) : d < 10 ? rand([`${d}년 뒤,`, `두 해가 ${d}번 같은 자리로 돌아온 뒤,`, `세 달이 ${d * 12}번 차고 기운 뒤,`]) : d < 60 ? rand(d >= 22 ? [`그로부터 ${d}년이 흘러,`, `한 세대가 지나 — ${d}년 뒤,`, `${d}번의 겨울이 지나간 뒤,`] : [`그로부터 ${d}년이 흘러,`, `${d}번의 겨울이 지나간 뒤,`]) : rand([`오랜 세월 — ${d}년이 지나,`, `노래꾼의 목소리가 몇 번이나 바뀔 만큼, ${d}년이 흐른 뒤,`]); }
    cur.push(`${lead} ${archaize(e.text)}`);
    prevY = e.y;
    if (cur.length >= 4) { paras.push(cur.join(' ')); cur = []; }
  }
  if (cur.length) paras.push(cur.join(' '));
  return paras;
}
// 책의 문체에 쓰는 난수는 세계를 흐르게 하는 난수(G.rng)와 따로 둔다. 책마다 이름표로 정해져, 문체를 손봐도 이후의 역사가 달라지지 않는다
let styleRng = new RNG(1);
const styleFor = key => { styleRng = new RNG(hashStr(String(key) + ':' + (G.S?.seed ?? ''))); };
const rand = a => a[Math.floor(styleRng.next() * a.length)];
// 신화의 말씨: 따옴표(「」) 밖의 「했다」를 이따금 「하였다」로, 「그리고」를 「그리하여」로
function archaize(t) {
  return t.split(/(「[^」]*」)/).map(part => part.startsWith('「') ? part : part.replace(/했다([.,])/g, (m, p) => styleRng.next() < 0.45 ? '하였다' + p : m).replace(/(^|\. )그리고 /g, (m, a) => styleRng.next() < 0.5 ? a + '그리하여 ' : m)).join('');
}
const EPIGRAPH = {
  hero: w => rand([`들으라, ${w}의 두 해 아래 사는 이들아. 이제 한 사람의 노래를 부르리라.`, `불가에 앉으라. 오래된 이름 하나를 꺼내어 노래하리라.`]),
  tragedy: () => rand(['이것은 슬픈 노래다. 노래꾼들은 이것을 부를 때 목소리를 낮춘다.', '이 이야기에는 빛나는 승리가 없다. 다만 잊혀서는 안 될 이름이 있을 뿐이다.']),
  tyrant: () => rand(['이것은 영광의 노래가 아니다. 한 사람의 야망이 얼마나 많은 이의 목숨 위에 서 있었는지를 적는다.', '이 이름을 입에 올릴 때 늙은이들은 문을 닫는다. 그래도 기억해야 한다.']),
  war: () => rand(['칼과 불의 노래를 들으라.', '피로 쓰인 해들의 이야기를 들으라.']),
  empire: () => rand(['높이 오른 것은 끝내 내려오기 마련이니, 이것은 한 나라가 오르고 내려온 이야기다.', '왕관은 녹슬고 성벽은 무너지나, 이름은 남는다.']),
  race: () => rand(['떠난 이들을 위하여 부르는 노래.', '이제는 볼 수 없는 이들의 노래.']),
  dragon: () => rand(['비늘 달린 벗의 노래를 들으라.', '하늘을 건너온 날개의 이야기를 들으라.']),
  treasure: () => rand(['손에서 손으로 건너간 것의 이야기.', '사람은 죽어도 보물은 남아, 다음 손을 기다린다.']),
};
const CODA = {
  dragon: () => '그가 앉았던 산등성이에는 지금도 바람이 유난히 오래 머문다고 한다.',
  hero: w => `노래는 여기서 끝나지만, ${w}의 하늘에 두 해가 뜨는 한 그 이름은 잊히지 않으리라.`,
  tyrant: () => '그가 쓰러진 뒤에도 그 이름은 오래도록 아이들을 달랠 때 경고로 쓰였다고 한다.',
  war: () => '그 땅의 흙 속에는 지금도 녹슨 칼날이 묻혀 있다고 한다.',
  empire: w => `${w}의 바람은 지금도 무너진 성벽 사이를 지나며 그 나라의 이름을 부른다.`,
};

function publish(kind, title, subtitle, paras, refs, key, opts = {}) {
  const S = S_();
  S.sagas = S.sagas || [];
  key = key || refs[0] + ':' + kind;
  if (S.sagas.some(s => s.key === key)) return;
  // 한 이야기 안에서 별칭은 처음 한 번만
  const seen = new Set();
  paras = paras.map(p => p.replace(/\{\{h:(\d+)\|([^},]+), ([^}]+)\}\}/g, (m, id, nm) => { if (seen.has(id)) return `{{h:${id}|${nm}}}`; seen.add(id); return m; }));
  const w = S.worldName ? S.worldName.name : '이 세계';
  if (EPIGRAPH[kind]) paras = [EPIGRAPH[kind](w), ...paras];
  if (CODA[kind]) paras = [...paras, CODA[kind](w)];
  const sg = { id: S.sagas.length, key, kind, title, subtitle, year: opts.year ?? S.year, paras, refs, epigraph: !!EPIGRAPH[kind] };
  S.sagas.push(sg);
  if (opts.historical) return;
  log('name', 2, `이야기 한 편이 쓰였다: 『${title}』`);
  if (G.ui && G.ui.onSaga) G.ui.onSaga(sg);
  // 공방 기록은 여러 해에 걸칠 수 있다. 원문은 자동으로 쓰되 AI 각색은 읽는 이가 직접 신청할 때만.
  if (kind !== 'workshop' && kind !== 'catastrophe') G.hooks.storySaga && G.hooks.storySaga(sg);
}

export function catastropheSaga(title, crisis) {
  const S = S_(), key = 'catastrophe:' + crisis.root;
  styleFor(key);
  const events = [...new Set(crisis.entries)].sort((a,b)=>a-b).map(k=>S.chron[k]).filter(Boolean);
  const refs = [...new Set(events.flatMap(e=>e.refs))];
  publish('catastrophe', title, KINDS.catastrophe + ' · ' + yearText(crisis.year) + ' – ' + yearText(S.year),
    weave(events), refs, key);
}
export function workshopSaga(t, n, key, entries) {
  const S = S_(), id = 'workshop:' + key;
  styleFor(id);
  const events = [...new Set(entries)].map(i => S.chron[i]).filter(Boolean);
  const stage = events.at(-1)?.workshop?.stage;
  const label = { accepted: '협약 성립', counter: '역제안 성립', rejected: '협상 결렬', delivered: '첫 납품',
    resumed: '납품 재개', interrupted: '납품 중단', breached: '협약 파기', cancelled: '협상 중단', ended: '협약 종료', expired: '협약 만료', 'charter-proposed': '자치권 청원', 'charter-granted': '시장 자치권',
    'charter-refused': '자치권 보류', 'charter-review': '자치권 재검토', 'charter-renewed': '자치권 유지', 'charter-revoked': '자치권 회수',
    'charter-lost': '자치권 소멸', 'political-cancelled': '청원 철회', 'release-proposed': '독립 청원',
    'release-refused': '독립 보류', 'peaceful-independence': '평화 독립', 'treaty-delivered': '독립 후 첫 납품',
    'treaty-suspended': '특별 통행 종료', 'treaty-ended': '독립 협약 종료' }[stage] || '협약';
  publish('workshop', t.name + ' 공방 조합과 ' + natName(n), label + ' · ' + yearText(S.year), weave(events),
    ['t:' + t.id, 'n:' + n.id], id);
}
const moralWord = m => { const s = (m.mercy + m.honesty + m.tolerance + m.honor) / 4; return s >= 0.3 ? '선한' : s <= -0.3 ? '악한' : null; };
const heroesIn = e => e.refs.filter(r => r.startsWith('h:')).map(r => S_().heroes[+r.slice(2)]).filter(Boolean);

// 기록 한 줄 뒤에, 그 자리에 있던 인물의 말을 붙인다
function withVoices(entries, focus, budget = 7) {
  let used = 0;
  return entries.map(e => {
    if (used >= budget) return e;
    const t = plain(e.text);
    const hs = heroesIn(e);
    const h = focus && hs.includes(focus) ? focus : hs[0];
    let add = '';
    if (!h) return e;
    // 싸움의 승리만 전투 장면이 된다: 보물을 얻거나 받은 일(q: 표식)은 싸움이 아니다
    if ((/쓰러뜨렸다|물리쳤다/.test(t) || (/손에 넣었다/.test(t) && e.refs.some(r => /^[bdw]:/.test(r)) && !e.refs.some(r => r.startsWith('q:')))) && h.alive !== undefined) add = ` ${J(R.h(h), '은')} 피 묻은 칼을 내리며 말했다. ${sayAny(h, 'triumph', e.y)}`;
    else if (/길을 떠났다|만나러 떠났다|찾아 떠났다|풀 길을 찾아/.test(t)) add = ` 떠나는 날 아침, ${J(R.h(h), '은')} 이렇게 말했다고 한다. ${sayAny(h, 'quest', e.y)}`;
    else if (/마주했다/.test(t)) { const im = e.refs.filter(r => r.startsWith('i:')).map(r => S_().imms[+r.slice(2)]).pop(); if (im) add = ` 불멸자는 한참 동안 그를 내려다보다가 입을 열었다. ${immSay(im, e.y)}`; }
    else if (/왕좌를 빼앗았다/.test(t)) add = ` 왕관을 쓴 날, ${J(R.h(h), '은')} 신하들 앞에서 말했다. ${sayAny(h, 'war', e.y)}`;
    else if (/전투에서 (쓰러졌다|목숨을 잃었다)/.test(t)) add = ` 숨이 끊어지기 전, ${J(R.h(h), '이')} 남긴 말은 이랬다. ${sayAny(h, 'last', e.y)}`;
    else if (/군대를 이끈 이는/.test(t)) add = ` 싸움이 시작될 때 ${J(R.h(h), '은')} 외쳤다. ${sayAny(h, 'cry', e.y)}`;
    if (!add) return e;
    used++;
    return { ...e, text: e.text + add };
  });
}

// ── 영웅의 일생 ──
export function onHeroEnd(h) {
  styleFor('h:' + h.id);
  const S = S_();
  // 이야기가 될 만한 일생: 이룬 맹세가 있거나, 명성이 높거나, 시련을 겪고도 이름이 알려진 이.
  // (시련을 한 번 겪었다는 것만으로는 부족하다 — 이룬 것 없이 맹세를 접고 늙어 간 이까지 이야기가 되던 문제)
  const oaths = [...(h.pastGoals || []), ...(h.goal ? [h.goal] : [])];
  const oathDone = oaths.some(g => g.state === 'done');
  const oathBroken = oaths.some(g => g.state === 'failed' || g.state === 'abandoned' || g.state === 'lost');
  // 많은 사람을 죽이고 세상을 피로 물들인 폭군은 그 자체로 책이 된다
  const tyrantBook = !!h.tyrant && (h.tyrant.dead >= 20 || h.tyrant.wars + h.tyrant.purges + h.tyrant.razed >= 2);
  const healerDeath = S.chron[h.goal?.deathEntry]?.oath?.healingDeath;
  const great = tyrantBook || !!healerDeath || oathDone || h.fame >= 11 || (h.destiny && h.fame >= 6) || h.darkLord || (h.challengeCount > 0 && h.fame >= 4);
  if (!great) return;
  const n = S.nations[h.nation], sp = S.species[h.sp];
  const died = h.died != null, age = (h.died ?? h.awayYear ?? S.year) - h.born;
  const young = died && h.lifespan !== Infinity && age < h.lifespan * 0.45;
  const failedDestiny = h.destiny && h.destiny.prop != null && S.props[h.destiny.prop].failed != null;
  const tragic = young || failedDestiny || /처형|돌이 되었다|삼켜졌다|나라 잃은/.test(h.cause || '') || (oathBroken && !oathDone);   // 맹세가 꺾이고 이룬 것이 없으면 비극
  const kind = tyrantBook ? 'tyrant' : tragic ? 'tragedy' : 'hero';
  const opening = `이것은 ${R.h(h)}의 이야기다. ${J(R.h(h), '은')} ${yearText(h.born)}, ${R.n(n)}의 ${h.family} 가문에서 태어났다.${h.meaning ? ` 그 이름은 「${h.meaning}」${josa(h.meaning, '이라')}는 뜻이었다.` : ''}${h.demigod != null ? ` 그의 핏속에는 불멸자 ${R.i(S.imms[h.demigod])}의 피가 흘렀다.` : ''}${h.destiny ? ' 세 달이 한 줄로 선 해에 태어난 그를, 사람들은 예언의 아이라 불렀다.' : ''}`;
  const prop = h.destiny && h.destiny.prop != null ? S.props[h.destiny.prop] : null;
  const omen = prop ? ` 그가 태어나기 전, 예언은 이렇게 말하였다. 「${plain(prop.text).replace(/^「|」$/g, '')}」` : '';
  const who = `${portrait(h)}${omen} 그는 ${h.traits.join(', ')} 사람이었다.${moralWord(h.moral) ? ` 세월이 흐를수록 그는 ${moralWord(h.moral)} 쪽으로 기울어 갔다.` : ''}`;
  const body = weave(withVoices(entriesFor(['h:' + h.id], h.born, S.year, 1, null, 45, oathPins(h)), h));
  let end;
  if (h.away) end = `${J(R.h(h), '은')} 죽지 않았다. ${{ depart: '어느 저녁, 그는 지는 해를 따라 세상 끝으로 걸어갔다', under: '그는 산 밑 동굴로 내려가 다시는 해를 보지 않았다', hermit: '그는 모든 것을 내려놓고 깊은 곳에 숨어 살았다' }[h.away]}. 떠나기 전 그가 남긴 말은 이것뿐이었다. ${sayAny(h, 'last', 'away')} ${remembered(h)}`;
  else end = `${age}살, ${J(R.h(h), '은')} ${h.cause ? plain(h.cause) : '숨을 거두었다'}. 그의 마지막 말은 이랬다. ${sayAny(h, 'last', 'end')} ${tragic ? `${failedDestiny ? '예언은 끝내 이루어지지 못했다. ' : ''}${young ? '너무 이른 끝이었다. ' : ''}노래꾼들은 지금도 그 이름을 부를 때면 목소리를 낮춘다.` : remembered(h)}`;
  // 비극의 이름은 이야기의 결에 따라: 저주(저주·석화) · 슬픔(사랑·고향을 잃음) · 고난(맹세가 거듭 꺾임) · 비극(그 밖의 이른 죽음·꺾인 예언·처형)
  const sorrow = /나라 잃은/.test(h.cause || '') || oaths.some(g => g.kind === 'love' && g.state !== 'done');
  const broken = oaths.filter(g => g.state === 'failed' || g.state === 'abandoned' || g.state === 'lost').length;
  const grief = /돌이 되었다|저주/.test(h.cause || '') || h.destiny?.curse != null ? '저주' : failedDestiny || /처형|삼켜졌다/.test(h.cause || '') || young ? (sorrow ? '슬픔' : '비극') : sorrow ? '슬픔' : broken >= 2 ? '고난' : '비극';
  const title = tyrantBook ? `${h.name}${h.epithet ? ', ' + h.epithet : '의 폭정'}` : tragic ? `${h.name}의 ${grief}` : `${h.name}${h.epithet ? ', ' + h.epithet : ''}`;
  if (tyrantBook) end += ` ${J(R.h(h), '의')} 명과 칼 아래 목숨을 잃은 이는 ${h.tyrant.dead.toLocaleString('ko-KR')}에 이르렀다고 전한다.`.replace('의의', '의');
  publish(kind, title, `${KINDS[kind]} · ${yearText(h.born)} – ${yearText(h.died ?? h.awayYear ?? S.year)}`, [opening, who, ...body, end], ['h:' + h.id]);
}

// ── 전쟁사: 그 전쟁을 산 사람들의 이야기 ──
export function warBegan(a, b, why) {
  const S = S_(); S.warlog = S.warlog || [];
  S.warlog.push({ id: S.warlog.length, a: a.id, b: b.id, start: S.year, end: null, battles: 0, why: why || '', capFell: false, peakA: a.towns.length, peakB: b.towns.length, rulerA: a.ruler, rulerB: b.ruler });
}
export function warBattle(a, b, battle, k, importance, message, town) {
  const w = openWar(a.id, b.id);
  const e = log('war', importance, message, town, w?.open ?? null);
  e.battle = { ...battle, war: w?.id ?? null };
  if (w) {
    w.battles++;
    if (battle.capital && (battle.outcome === 'captured' || battle.outcome === 'razed')) w.capFell = true;
    (w.entries ?? (w.entries = [])).push(k);
  }
  return e;
}
function openWar(x, y) { const L = S_().warlog || []; for (let i = L.length - 1; i >= 0; i--) { const w = L[i]; if (w.end == null && ((w.a === x && w.b === y) || (w.a === y && w.b === x))) return w; } return null; }

export function warEnded(a, b, result = { kind: 'unrecorded' }) {
  const S = S_(), w = openWar(a.id, b.id); if (!w) return;
  w.end = S.year;
  w.close = S.chron.length - 1;
  w.result = result;
  const fellBig = (S.nations[w.a].fallen != null || S.nations[w.b].fallen != null) && Math.min(w.peakA, w.peakB) >= 6 && w.battles >= 8;
  const epic = Math.min(w.peakA, w.peakB) >= 8 && w.battles >= 14;
  if (!(fellBig || epic || w.battles >= 25)) return;
  // 작은 전쟁의 출판 간격은 유지하되 가장 큰 전쟁을 숨기지 않는다.
  if (!fellBig && w.battles < 25 && S.lastWarSaga != null && S.year - S.lastWarSaga < 40) return;
  S.lastWarSaga = S.year;
  writeWarBook(w, false);
}

function writeWarBook(w, historical) {
  const S = S_(), A = S.nations[w.a], B = S.nations[w.b];
  if (!A || !B || w.end == null) return;
  const key = 'war:' + w.id;
  styleFor(key);
  const name = A.name + '–' + B.name + ' 전쟁';
  const paras = [yearText(w.start) + '. ' + J(R.n(A), '은') + ' 도시 ' + w.peakA +
    '곳을, ' + J(R.n(B), '은') + ' 도시 ' + w.peakB + '곳을 거느리고 있었다.'];
  const began = S.chron[w.open];
  if (began?.cat === 'war' && began.refs?.includes('n:' + w.a) && began.refs.includes('n:' + w.b)) paras.push(began.text);
  else paras.push(w.why ? '전쟁 기록에 적힌 발단은 「' + w.why + '」였다.' : '정확한 발단의 기록은 남지 않았다.');
  const rulers = [w.rulerA, w.rulerB].map(id => S.heroes[id]);
  if (rulers.some(Boolean)) paras.push('개전 당시 왕좌: ' + rulers.map((h, i) => (i ? R.n(B) : R.n(A)) + ' — ' + (h ? R.h(h) : '기록 없음')).join(' · ') + '.');
  const entries = warBattleEntries(w, S);
  const important = entries.filter(e => e.battle?.outcome === 'captured' || e.battle?.outcome === 'razed');
  const picks = new Set([entries[0], entries.at(-1), ...important.slice(0, 6), ...entries.filter(e => e.battle?.fallen?.length).slice(0, 3)]);
  if (entries.length <= 10) for (const e of entries) picks.add(e);
  else if (picks.size <= 3) for (const i of [0.2, 0.4, 0.6, 0.8]) picks.add(entries[Math.floor(entries.length * i)]);
  paras.push(...weave(entries.filter(e => picks.has(e))));
  const generals = new Map();
  for (const { battle } of entries) if (battle?.commander != null) {
    const v = generals.get(battle.commander) || { led: 0, captured: 0, repelled: 0 };
    v.led++; v.captured += +(battle.outcome === 'captured'); v.repelled += +(battle.outcome === 'defended');
    generals.set(battle.commander, v);
  }
  const credited = [...generals.entries()].sort((a,b) => b[1].led - a[1].led || a[0]-b[0]).slice(0, 8)
    .filter(([id]) => S.heroes[id]).map(([id,v]) => R.h(S.heroes[id]) + ' — 공격 지휘 ' + v.led + '회, 도시 확보 ' +
      v.captured + '회, 격퇴당함 ' + v.repelled + '회');
  if (credited.length) paras.push('이름이 남은 지휘관들. ' + credited.join(' · ') + '.');
  const r = w.result;
  if (r?.kind === 'peace') paras.push(J(R.n(A), '과') + ' ' + J(R.n(B), '이') + ' 평화를 맺었다.');
  else if (r?.kind === 'surrender' || r?.kind === 'absorbed') {
    const winner = S.nations[r.winner], loser = S.nations[r.loser];
    if (winner && loser) paras.push(J(R.n(loser), '은') + ' ' + J(R.n(winner), '에') +
      (r.kind === 'surrender' ? ' 항복했다.' : ' 흡수되었다.'));
  } else if (r?.kind === 'fallen' && S.nations[r.loser]) paras.push(J(R.n(S.nations[r.loser]), '이') + ' 무너지면서 전쟁이 끝났다.');
  else {
    const aKey = 'n:' + w.a, bKey = 'n:' + w.b;
    const peace = (G.idx?.[aKey] || []).map(k => S.chron[k]).filter(e => e.y === w.end && e.refs.includes(bKey) &&
      /평화를 맺었다|평화의 값으로|항복했다|속국이 되었고/.test(e.text));
    paras.push(...(peace.length ? peace.map(e => e.text) : ['종전 연도는 남았으나, 양측이 무엇을 얻거나 내주었는지는 확인되지 않는다.']));
  }
  if (r?.transfers?.length && S.nations[r.winner]) {
    const towns = r.transfers.map(id => S.towns[id]).filter(Boolean).map(R.t);
    if (towns.length) paras.push('종전 조건에 따라 ' + towns.join(', ') + '의 소속이 ' + R.n(S.nations[r.winner]) + '으로 넘어갔다.');
  }
  paras.push('전쟁 장부에는 싸움 ' + w.battles + '건이 남아 있다. 아래 부록에는 그중 이 전쟁에 연결할 수 있는 전투 ' +
    entries.length + '건을 실었다. 지휘관이 남아 있지 않은 싸움에 이름을 보태지 않았다.');
  publish('war', name, KINDS.war + ' · ' + yearText(w.start) + ' – ' + yearText(w.end) + ' · ' + w.battles + '번의 싸움',
    paras, ['n:' + A.id, 'n:' + B.id], key, { historical, year: w.end });
}

// 옛 세계를 읽기만 해도 누락된 큰 전쟁의 원문을 복원한다. 옛 연대기·난수·각색을 건드리지 않는다.
export function fillMissingWarBooks() {
  const S = S_(), known = new Set((S.sagas || []).map(s => s.key));
  const missing = (S.warlog || []).filter(w => w.end != null && w.battles >= 25 && !known.has('war:' + w.id));
  for (const w of missing.sort((a,b) => b.battles - a.battles || a.id - b.id)) writeWarBook(w, true);
}

// ── 선한 드래곤의 전설: 종족들에게 도움을 주고, 곡절을 겪은 드래곤만 ──
// 도움: 마법을 가르침·선물·벗·나라의 수호. 곡절: 입은 상처·품은 원한·누군가의 손에 쓰러짐·큰 사건의 수.
export function onDragonEnd(d, kindName) {
  styleFor('d:' + d.id);
  const S = S_();
  if (d.moral <= 0) return;
  const gave = (d.taught || 0) * 2 + (d.gifts || 0) * 2 + d.friends.length + (d.guarded || 0) * 4;
  const big = (G.idx['d:' + d.id] || []).filter(k => S.chron[k].imp >= 3).length;
  const twists = d.wounds.length + d.grudges.length + (d.killer ? 1 : 0) + Math.floor(big / 10);
  if (gave < 4 || twists < 2) return;
  const deeds = [d.taught ? `마법을 물려받은 이 ${d.taught}명` : '', d.gifts ? `받은 선물 ${d.gifts}번` : '', d.friends.length ? `벗 ${d.friends.length}명` : '', d.guarded ? `하늘을 지켜 준 나라 ${d.guarded}곳` : ''].filter(Boolean);
  const im = S.imms[d.opp];
  const intro = `${J(R.d(d), '은')} ${yearText(d.arrived)}에 다른 세계에서 건너온 ${kindName}의 드래곤이었다. 사람들은 그를 「${d.title}」${josa(d.title, '이라')} 불렀다.${im ? ` 그 힘은 불멸자 ${R.i(im)}를 거꾸로 비춘 듯했다.` : ''} ${deeds.length ? `그가 세상에 남긴 것은 ${deeds.join(', ')}이었다. ` : ''}그러나 그의 세월이 맑기만 하지는 않았다. 이것은 그가 세상에 머문 ${d.died - d.arrived}년의 이야기다.`;
  const body = weave(entriesFor(['d:' + d.id], d.arrived, d.died, 2, null, 45));
  const end = `${yearText(d.died)}, ${J(R.d(d), '은')} ${plain(d.cause || '숨을 거두었다')}. ${d.killer ? '그가 베푼 것을 아는 이들은 그 소식에 오래 말이 없었다.' : '그가 날아오르지 않는 하늘을, 그가 도운 이들은 한참 올려다보았다.'}`;
  publish('dragon', `${d.name}, ${d.title}`, `${KINDS.dragon} · ${yearText(d.arrived)} – ${yearText(d.died)}`, [intro, ...body, end], ['d:' + d.id]);
}

// ── 보물의 내력 ──
export function onItemSaga(it) {
  styleFor('q:' + it.id);
  const S = S_();
  const maker = it.maker.t === 'o' ? R.o() : it.maker.t === 'i' ? R.i(S.imms[it.maker.id]) : it.maker.t === 'd' ? R.d(S.dragons[it.maker.id]) : it.maker.t === 'b' ? R.b(S.beasts[it.maker.id]) : R.h(S.heroes[it.maker.id]);
  // 도입부는 기록으로 알 수 있는 것만 말한다. 누가 무엇을 했는지는 아래의 기록이 말한다
  const hands = it.moves >= 2 ? ` 그것은 ${it.moves}번 손을 바꾸었다.` : it.moves === 1 ? ' 그것은 한 번 손을 옮겼다.' : '';
  const intro = `${J(R.q(it), '은')} ${yearText(it.year)}에 ${J(maker, '이')} 만든 ${it.kind}${josa(it.kind, '이')}었다.${hands}`;
  const body = weave(entriesFor(['q:' + it.id], it.year, S.year, 1, null, 40));
  publish('treasure', `${it.name}의 내력`, `보물의 내력 · ${yearText(it.year)}부터`, [intro, ...body, '그리고 그 보물의 이야기는 아직 끝나지 않았다.'], ['q:' + it.id]);
}

// ── 제국의 흥망 ──
export function onNationFall(n) {
  styleFor('n:' + n.id);
  const S = S_();
  if ((n.peak || n.towns.length) < 12 && GOV[n.gov].rank < 4) return;
  const founder = S.chron.find(e => e.refs.includes('n:' + n.id));
  const intro = `${J(R.n(n), '은')} ${yearText(n.founded)}에 세워졌다. 그 이름은 그들의 말로 「${n.meaning}」${josa(n.meaning, '이라')}는 뜻이었다. 한때 ${n.peak || n.towns.length}개의 도시를 거느렸던 이 나라의 ${n.fallen - n.founded}년을 여기 적는다.`;
  const body = weave(entriesFor(['n:' + n.id], n.founded, n.fallen, 2, null, 50));
  const end = `${yearText(n.fallen)}, ${J(R.n(n), '은')} 역사에서 사라졌다. 그러나 그 말과 이름은 땅의 이름 속에, 그리고 이 이야기 속에 남았다.`;
  publish('empire', `${natName(n)} 흥망사`, `${KINDS.empire} · ${yearText(n.founded)} – ${yearText(n.fallen)}`, [intro, ...body, end], ['n:' + n.id]);
}

// ── 종족의 떠남 ──
export function onRaceGone(sp) {
  styleFor('s:' + sp.id);
  const S = S_();
  const g = sp.gone;
  const intro = `${J(R.s(sp), '은')} ${yearText(sp.sapient)}에 처음 생각하고 말하기 시작했다. ${sp.form ? sp.form + '. ' : ''}${sp.ageless ? '그들은 늙지 않았다. ' : ''}이것은 그들이 세상에 머문 ${g.year - sp.sapient}년의 이야기다.`;
  const body = weave(entriesFor(['s:' + sp.id], sp.sapient, S.year, 2, null, 40));
  const end = { depart: `그리고 그들은 떠났다. 죽음도 멸망도 아니었다. 다만 이 세상의 길이 그들에게 너무 길었을 뿐이다.`, under: `그리고 그들은 땅속으로 내려가 문을 닫았다. 땅 위의 이들은 이제 그들을 전설로만 안다.`, hidden: `그리고 그들은 숨었다. 「${g.name}」로 가는 길을 아는 이는 아무도 없다.` }[g.way];
  publish('race', `${spName(sp)}의 노래`, `${KINDS.race} · ${yearText(sp.sapient)} – ${yearText(g.year)}`, [intro, ...body, end], ['s:' + sp.id]);
}

// ── 이야기 한 편을 HTML 책으로 ──
export function indexOathStories(chron) {
  const byHero = new Map(), byRoot = new Map();
  for (const event of chron) {
    if (!event.oath) continue;
    const { hero, root } = event.oath;
    if (!byRoot.has(root)) byRoot.set(root, []);
    byRoot.get(root).push(event);
    if (!byHero.has(hero)) byHero.set(hero, new Set());
    byHero.get(hero).add(root);
  }
  return saga => {
    if (!['hero', 'tragedy', 'tyrant'].includes(saga.kind)) return [];
    const hero = Number(saga.refs?.[0]?.match(/^h:(\d+)$/)?.[1]);
    return Array.from(byHero.get(hero) || [], root => byRoot.get(root))
      .filter(events => events.length > 1)
      .map(events => events.map(e => yearText(e.y) + ' · ' + e.text.replace(new RegExp(String.raw`\{\{h:${hero}\|([^,}|]+), [^}|]*\}\}`, 'g'), '{{h:' + hero + '|$1}}')));   // 서사의 주인공은 별칭을 줄마다 되풀이하지 않는다
  };
}

export function sagaHTML(list) {
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const S = S_();
  const stories = indexOathStories(S.chron);
  const appendix = s => stories(s).map(lines => `<details${lines.length > 20 ? '' : ' open'}><summary>맹세의 발자취 (${lines.length}걸음)</summary>` + lines.map(line => '<p>' + esc(plain(line)) + '</p>').join('') + '</details>').join('');   // 길면 접어 둔다
  const battles = s => {
    const w = s.kind === 'war' && S.warlog?.[+s.key.slice(4)]; if (!w) return '';
    const lines = warRecordLines(w, S);
    return '<details><summary>전투 기록 (' + lines.length + '건)</summary>' + lines.map(line => '<p>' + esc(plain(line)) + '</p>').join('') + '</details>';
  };
  const body = list.map(s => `<article><h2>${esc(s.title)}</h2><p class="sub">${esc(s.subtitle)}</p>${s.paras.map((p, i) => `<p${i === 0 && s.epigraph ? ' class="epigraph"' : ''}>${esc(plain(p))}</p>`).join('')}${appendix(s)}${battles(s)}</article>`).join('<hr>');
  const world = S.worldName ? S.worldName.name : '이름 없는 행성';
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(world)}의 이야기책</title>
<style>body{margin:0;background:#f4efe3;color:#2b2418;font-family:'Noto Serif KR',serif;line-height:1.9}main{max-width:720px;margin:0 auto;padding:40px 20px}h1{text-align:center;font-size:28px}h2{font-size:23px;margin:40px 0 4px}.sub{color:#8a7a60;margin-top:0}p{font-size:17px;text-indent:1em}p.epigraph{font-style:italic;text-align:center;text-indent:0;color:#7a6a50}hr{border:0;border-top:1px solid #d6c8a8;margin:48px 0}summary{cursor:pointer;font-weight:bold;margin:24px 0 8px}@media(prefers-color-scheme:dark){body{background:#1b1914;color:#e9e1cf}.sub{color:#a89a80}hr{border-color:#4a4232}}</style></head>
<body><main><h1>${esc(world)}의 이야기책</h1>${body}</main></body></html>`;
}
