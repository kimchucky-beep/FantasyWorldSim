// 시대: 지성의 시대를 세상의 흐름에 따라 여러 갈래로 나눈다.
// 10년마다 지난 30년을 돌아보고, 가장 두드러진 흐름이 그 시대의 이름이 된다.
import { G, yearText } from './state.js';
import { log, R, J, natName, heroName, spName } from './chron.js';
import { josa } from './lang.js';
import { GOV } from './data.js';

const WIN = 30, MIN_LEN = 40;

function stats() {
  const S = G.S, from = S.year - WIN;
  const c = { battles: 0, captured: 0, ruined: 0, fallen: 0, peace: 0, unify: 0, rebel: 0, raids: 0, leave: 0, spells: 0 };
  for (let k = S.chron.length - 1; k >= 0; k--) {
    const e = S.chron[k]; if (e.y < from) break;
    const t = e.text;
    if (/전투:/.test(t)) c.battles++;
    if (/손에 넣었다/.test(t)) c.captured++;
    if (/잿더미|불태웠다|짓밟고 약탈/.test(t)) c.ruined++;
    if (e.cat === 'civ' && e.imp >= 3 && /무너졌다|사라졌다|마지막 도시/.test(t)) c.fallen++;
    if (/평화를 맺었다/.test(t)) c.peace++;
    if (/하나가 되었다|깃발 아래로|항복했다/.test(t)) c.unify++;
    if (/등을 돌렸다/.test(t)) c.rebel++;
    if (/덮쳤다/.test(t)) c.raids++;
    if (/떠나기 시작|세상을 떠났다\. 그들은|땅속으로 내려가기|숨어들기 시작/.test(t)) c.leave++;
    if (/처음으로 익혔다|새로운 마법/.test(t)) c.spells++;
  }
  const towns = S.towns.filter(t => t.ruined == null);
  c.newTowns = S.towns.filter(t => t.founded > from).length;
  c.towns = towns.length;
  c.techs = Object.entries(S.firsts).filter(([k, v]) => k.startsWith('tech-') && v > from).length;
  const ns = S.nations.filter(n => n.fallen == null);
  c.nations = ns.length;
  const past = (S.ageHist || []).find(h => h.y <= from);
  c.nationsThen = past ? past.nations : ns.length;
  c.wars = ns.reduce((s, n) => s + n.wars.length, 0) / 2;
  const big = ns.slice().sort((a, b) => b.towns.length - a.towns.length)[0];
  c.big = big; c.bigShare = big && towns.length ? big.towns.length / towns.length : 0;
  const hs = S.heroes.filter(h => h.alive && h.fame >= 9).sort((a, b) => b.fame - a.fame);
  c.hero = hs[0] || null;
  c.heroDeeds = c.hero ? (G.idx['h:' + c.hero.id] || []).filter(k => S.chron[k].y > from).length : 0;
  c.dark = S.heroes.find(h => h.alive && h.darkLord != null) || null;
  return c;
}

// 시대 후보와 그 무게
function candidates(c) {
  const S = G.S, since = S.year - S.mortalStart;
  const L = [];
  const add = (key, name, score, why, ref) => { if (score > 0) L.push({ key, name, score, why, ref }); };
  add('dawn', '새벽의 시대', since < 120 ? 1.2 - since / 120 : 0, '처음 생각하기 시작한 이들이 아직 서툰 걸음을 내딛고 있었다.');
  add('pioneer', '개척의 시대', c.newTowns >= 4 ? c.newTowns / Math.max(6, c.towns * 0.35) : 0, `사람들이 빈 땅으로 퍼져 나가, ${WIN}년 사이에 새 정착지 ${c.newTowns}곳이 세워졌다.`);
  add('progress', '발전의 시대', (c.techs * 2 + c.spells * 0.5) / 7, `${WIN}년 사이에 세상에 없던 기술 ${c.techs}가지가 처음 나왔다.`);
  add('magic', '마법의 시대', c.spells >= 5 ? c.spells / 10 : 0, `필멸자들이 불멸자의 마법을 앞다투어 익히고, 새 마법을 만들었다.`);
  add('war', '전쟁의 시대', c.battles / 22, `${WIN}년 동안 ${c.battles}번의 싸움이 벌어졌다.`);
  add('ruin', '파괴의 시대', (c.ruined * 2 + c.fallen * 3) / 12, `도시 ${c.ruined}곳이 불타고, 나라 ${c.fallen}개가 무너졌다.`);
  add('conquest', '점령의 시대', c.captured >= 5 ? c.captured / 12 : 0, `${WIN}년 사이에 ${c.captured}개의 도시가 칼끝에 주인이 바뀌었다.`);
  add('unify', '통합의 시대', (c.unify * 2 + Math.max(0, c.nationsThen - c.nations)) / 8, `흩어져 있던 나라들이 하나로 묶였다. 나라의 수가 ${c.nationsThen}에서 ${c.nations}로 줄었다.`);
  add('divide', '분열의 시대', (c.rebel * 2 + Math.max(0, c.nations - c.nationsThen)) / 8, `도시들이 등을 돌리고, 나라의 수가 ${c.nationsThen}에서 ${c.nations}로 늘었다.`);
  add('peace', '평화의 시대', c.battles < 4 && c.wars === 0 ? 1.0 + c.peace * 0.1 : c.battles < 8 ? 0.35 : 0, `${WIN}년 동안 큰 싸움이 없었다. 사람들은 칼 대신 쟁기를 들었다.`);
  add('beast', '괴수의 시대', c.raids >= 12 ? c.raids / 28 : 0, `괴수들이 ${c.raids}번이나 마을을 덮쳤다. 사람들은 밤마다 성문을 걸어 잠갔다.`);
  add('leave', '떠남의 시대', c.leave * 0.7, '오래 살던 이들이 하나둘 세상을 떠나기 시작했다.');
  if (c.hero && c.heroDeeds >= 3) add('hero', `${c.hero.name}의 시대`, Math.min(1.7, 0.6 + c.hero.fame / 20 + c.heroDeeds * 0.05), `${J(R.h(c.hero), '의')} 이름이 온 세상에 울렸다.`.replace('의의', '의'), 'h:' + c.hero.id);
  if (c.big && c.bigShare >= 0.27 && c.big.towns.length >= 10) add('hegemon', `${c.big.name}의 시대`, Math.min(1.8, c.bigShare * 2.4), `${J(R.n(c.big), '이')} 세상 도시의 ${Math.round(c.bigShare * 100)}%를 다스렸다.`, 'n:' + c.big.id);
  if (c.dark) add('dark', '어둠의 시대', 2.2, `타락한 불멸자 ${J(R.h(c.dark), '이')} 필멸자의 왕좌에 앉았다.`, 'h:' + c.dark.id);
  if (S.epoch && S.year < S.epoch.until) add('epoch', S.epoch.ageName, 2.4, S.epoch.why);
  const left = S.firsts.godsLeft;
  if (left != null && S.year - left < 60) add('godsleft', '신들이 떠난 시대', 1.4 - (S.year - left) / 60, '마지막 불멸자마저 세상을 떠나 은거했다. 이제 세상은 필멸자들의 것이었다.');
  for (const x of L) x.score = Math.min(x.score, 1.6) + (x.score > 1.6 ? 0.1 : 0);
  return L.sort((a, b) => b.score - a.score);
}

export function startAges() {
  const S = G.S; S.ages = S.ages || [];
  if (!S.ages.length) beginAge({ key: 'dawn', name: '새벽의 시대', why: '처음 생각하기 시작한 이들이 아직 서툰 걸음을 내딛고 있었다.' }, null);
}

// 그 순간의 세계: 나라마다 도시·군주·정체·기술, 도시마다 인구
export function snapshot() {
  const S = G.S;
  return {
    year: S.year,
    nations: S.nations.filter(n => n.fallen == null).map(n => ({ id: n.id, towns: n.towns.slice(), ruler: n.ruler, gov: n.gov, tech: n.tech.slice(), wars: n.wars.slice(), allies: n.allies.slice(), faith: n.faith, capital: n.capital, moral: { ...n.moral }, pop: Math.round(n.pop) })),
    towns: Object.fromEntries(S.towns.filter(t => t.ruined == null).map(t => [t.id, Math.round(t.pop)])),
    // 시대 자료를 나중에 그때의 값으로 내보내기 위한 것: 이름난 영웅의 명성·마법·보물·인연, 불멸자의 인연
    heroes: Object.fromEntries(S.heroes.filter(h => h.alive && h.fame >= 2).map(h => [h.id, {
      fame: Math.round(h.fame), spells: h.spells.slice(), items: (S.items || []).filter(it => it.holder.t === 'h' && it.holder.id === h.id).map(it => it.id),
      dragonBond: h.dragonBond ? { kind: h.dragonBond.kind, d: h.dragonBond.d, state: h.dragonBond.state } : null, party: (h.party || []).slice(), companionOf: h.companionOf ?? h.exParty ?? null, legend: !!h.legend,
    }])),
    immBonds: Object.fromEntries(S.imms.filter(i => i.state !== 'waiting').map(i => [i.id, { ...i.bonds }])),
  };
}

export function currentAge() { const A = G.S.ages || []; return A.length ? A[A.length - 1] : null; }

export function agesYear(rng) {
  const S = G.S;
  if (S.mortalStart == null) return;
  // 마지막 불멸자가 물러난 해
  if (S.firsts.godsLeft == null && S.imms.length && S.imms.every(i => i.state !== 'active' && i.state !== 'aiding') && S.imms.some(i => i.state === 'withdrawn')) S.firsts.godsLeft = S.year;
  if ((S.year - S.mortalStart) % 10 !== 0) return;
  const c = stats();
  (S.ageHist || (S.ageHist = [])).push({ y: S.year, nations: c.nations });
  // 이름 높은 영웅이 살아 있으면, 그가 시대의 얼굴이다: 날짜 줄에 흐름의 이름과 함께 「○○의 시대」를 보인다 (난수를 쓰지 않는다)
  S.ageHero = c.hero && c.heroDeeds >= 3 ? { id: c.hero.id, name: c.hero.name } : null;
  if (S.ageHist.length > 12) S.ageHist.shift();
  // 평소보다 유난히 두드러진 흐름을 본다: 늘 있는 일은 시대의 이름이 되지 못한다
  const avg = S.ageAvg || (S.ageAvg = {});
  const ABS = new Set(['dawn', 'hero', 'hegemon', 'dark', 'godsleft', 'epoch']);
  const raw = candidates(c);
  for (const x of raw) {
    const a = avg[x.key];
    if (!ABS.has(x.key)) x.score = x.score * (0.45 + 0.55 * Math.min(2.5, x.score / Math.max(a ?? x.score, 0.15)));
    // 최근에 있었던 시대 이름은 잘 되풀이되지 않는다
    const recent = (S.ages || []).slice(-4, -1).filter(g => g.key === x.key).length;
    x.score *= [1, 0.6, 0.4, 0.3][recent];
  }
  const keys = new Set(raw.map(x => x.key));
  for (const k of Object.keys(avg)) if (!keys.has(k)) avg[k] *= 0.85;
  for (const x of candidates(c)) avg[x.key] = (avg[x.key] ?? x.score) * 0.85 + x.score * 0.15;
  const L = raw.sort((a, b) => b.score - a.score);
  const best = L[0]; if (!best) return;
  S.ages = S.ages || [];
  const cur = currentAge();
  if (!cur) return beginAge(best, null);
  const curNow = L.find(x => x.key === cur.key && x.name === (cur.base || cur.name));
  // 한 시대가 오래 갈수록 사람들은 새 이름을 찾는다
  const age = S.year - cur.start;
  const curScore = (curNow ? curNow.score : 0) * Math.max(0.35, 1 - Math.max(0, age - 60) / 260);
  const long = S.year - cur.start >= MIN_LEN;
  const urgent = best.key === 'dark' || best.key === 'godsleft' || best.key === 'epoch';
  if (best.name === (cur.base || cur.name)) return;
  if ((urgent && !curNow) || (long && best.score > curScore * 1.15 + 0.08)) beginAge(best, cur);
}

function beginAge(a, prev) {
  const S = G.S;
  const snap = snapshot();
  if (prev) { prev.end = S.year; prev.snapEnd = snap; }
  const ORD = ['', '두 번째', '세 번째', '네 번째', '다섯 번째', '여섯 번째', '일곱 번째', '여덟 번째', '아홉 번째', '열 번째'];
  const times = S.ages.filter(x => (x.base || x.name) === a.name).length;
  const name = times ? `${ORD[times] || (times + 1) + '번째'} ${a.name}` : a.name;
  const age = { name, base: a.name, key: a.key, start: S.year, end: null, why: a.why, ref: a.ref || null, snapStart: snap };
  S.ages.push(age);
  const txt = prev
    ? `${prev.name}${josa(prev.name, '이')} ${S.year - prev.start}년 만에 저물고, ${age.name}${josa(age.name, '이')} 열렸다. ${a.why}`
    : `훗날의 역사가들은 이때를 「${age.name}」${josa(age.name, '이라')} 불렀다. ${a.why}`;
  log('civ', 3, txt);
  if (G.ui && G.ui.onAge) G.ui.onAge(age);
}
