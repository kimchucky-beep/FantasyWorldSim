// 세계를 흔드는 큰 사건: 수천 년에 한 번, 맴도는 역사를 끊고 판을 바꾼다.
// 세 달의 겹침 · 대역병 · 대재앙(화산·대홍수·긴 겨울) · 마왕군의 침공
import { G, yearText } from './state.js';
import { log, R, J, placeOf, locR, natName } from './chron.js';
import { josa } from './lang.js';
import { bfs, moralScore } from './civ.js';
import { alignmentDay } from './sky.js';

const live = () => { const e = G.S.epoch; return e && G.S.year < e.until ? e : null; };
// 다른 모듈이 곱해 쓰는 값
export function epochMod(kind, rid = null) {
  const e = live(); if (!e) return 1;
  const inside = rid == null || !e.regions || e.regionSet?.has(rid) || (e.land != null && G.P.landmassOf[rid] === e.land);
  if (kind === 'magic') return e.key === 'conjunction' ? 2.2 : 1;
  if (kind === 'growth') return e.key === 'plague' && inside ? 0.55 : e.key === 'winter' ? 0.8 : 1;
  if (kind === 'fert') return (e.key === 'volcano' || e.key === 'flood') && inside ? 0.45 : e.key === 'winter' ? 0.75 : 1;
  if (kind === 'raid') return e.key === 'darkhost' ? 1.8 : 1;
  return 1;
}
export const currentEpoch = live;

export function epochsYear(rng) {
  const S = G.S;
  if (S.mortalStart == null) return;
  const e = S.epoch;
  if (e && S.year === e.until) endEpoch(e);
  if (live()) return;
  // 세 달의 겹침은 하늘이 실제로 정렬하는 해에만 온다: 뽑히면 다음 정렬을 기다린다
  if (S.pendingConj && alignmentDay(S.sky, S.year) >= 0 && S.towns.filter(t => t.ruined == null).length >= 6) { S.pendingConj = false; conjunction('conjunction', rng); return; }
  if (S.pendingConj) return;
  if (S.nextEpoch == null) S.nextEpoch = S.mortalStart + rng.int(800, 1500);
  if (S.year < S.nextEpoch) return;
  S.nextEpoch = S.year + rng.int(900, 2200);
  const towns = S.towns.filter(t => t.ruined == null);
  if (towns.length < 6) return;
  const beast = S.beasts.filter(b => b.alive).sort((a, b) => b.power - a.power)[0];
  const evil = (S.hordes || []).filter(h => h.gone == null && h.moral < -0.2);
  const recent = (S.epochs || []).slice(-2).map(x => x.key);
  const kinds = { conjunction: 1, plague: towns.length > 40 ? 1.2 : 0.6, volcano: 0.7, flood: 0.6, winter: 0.5, darkhost: beast && beast.power >= 18 && evil.length >= 3 ? 1.1 : 0 };
  for (const k of recent) kinds[k] *= 0.2;
  const k = rng.wpick(Object.keys(kinds), x => kinds[x]);
  if (k === 'conjunction') { S.pendingConj = true; return; }
  ({ conjunction, plague, volcano: cataclysm, flood: cataclysm, winter, darkhost })[k](k, rng, { towns, beast, evil });
}

function begin(o) {
  const S = G.S;
  const e = { ...o, start: S.year };
  S.epoch = e; (S.epochs || (S.epochs = [])).push({ key: e.key, name: e.name, start: e.start, until: e.until });
  if (e.regions) e.regionSet = new Set(e.regions);
  const note=log('myth', 3, e.text, e.loc || null);
  if(e.key!=='conjunction') note.mapEpoch={key:e.key,end:e.until,regions:e.regions?.slice() ??
    (e.key==='plague'&&e.land>=0 ? G.P.features[e.land]?.regions?.slice()??[] : [])};
  if(e.civilLoss) note.civilLoss={...e.civilLoss,incident:e.key+':'+S.year};
  G.hooks.storyEpoch && G.hooks.storyEpoch(e, S.chron.length - 1);
  return e;
}
function endEpoch(e) { log('myth', 3, e.endText || `${e.name}${josa(e.name, '이')} 지나갔다. 세상은 상처를 안고 다시 걸음을 떼었다.`); }

// 세 달의 겹침: 마법이 넘치고, 잠든 것들이 깨어난다
function conjunction(key, rng) {
  const S = G.S;
  begin({ key: 'conjunction', name: '세 달의 겹침', ageName: '세 달이 겹친 시대', until: S.year + 60, why: '세 달이 한 줄로 서자 마법이 넘쳐흘렀고, 잠든 것들이 눈을 떴다.',
    text: `흰 달과 푸른 달, 그리고 붉은 먼 달이 하늘의 한 자리에 겹쳤다. 천 년에 한 번 온다는 「세 달의 겹침」이었다. 그 빛 아래서 마법은 넘쳐흘렀고, 땅속 깊이 잠든 것들이 뒤척이기 시작했다.` });
  let woke = 0;
  for (const b of S.beasts.filter(b => b.alive && b.dormant).sort((a, b) => b.power - a.power).slice(0, 3)) { b.dormant = false; woke++; log('nature', 3, `세 달의 빛을 받고 ${J(R.b(b), '이')} 긴 잠에서 깨어났다.`, { x: b.x, y: b.y }); }
  for (const n of S.nations.filter(n => n.fallen == null)) n.stability = Math.max(0, n.stability - 0.05);
}

// 대역병: 사람이 가장 많은 땅을 휩쓴다
function plague(key, rng, { towns }) {
  const S = G.S, P = G.P;
  const by = {}; for (const t of towns) { const f = P.landmassOf[t.region]; by[f] = (by[f] || 0) + t.pop; }
  const land = +Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
  const name = rng.pick(['잿빛 기침', '검은 열병', '붉은 반점의 병', '잠들어 깨지 않는 병', '뼈가 마르는 병']);
  const hit = towns.filter(t => P.landmassOf[t.region] === land);
  const before = hit.reduce((s, t) => s + t.pop, 0);
  for (const t of hit) t.pop *= rng.range(0.45, 0.75);
  const after = hit.reduce((s, t) => s + t.pop, 0);
  for (const n of S.nations.filter(n => n.fallen == null && n.towns.some(id => P.landmassOf[S.towns[id].region] === land))) { n.stability = Math.max(0, n.stability - 0.25); n.weary += 0.5; }
  const cap = hit.sort((a, b) => b.pop - a.pop)[0];
  begin({ key: 'plague', name: `대역병 「${name}」`, ageName: '역병의 시대', until: S.year + 40, land, civilLoss:{kind:'plague',people:before-after,region:cap.region}, loc: cap ? { x: cap.x, y: cap.y } : null, why: `「${name}」이 온 땅을 휩쓸었다. 산 자가 죽은 자를 다 묻지 못했다.`,
    text: `${placeOf(cap.region)}에서 시작된 「${name}」${josa(name, '이')} 온 땅을 휩쓸었다. 마을마다 곡소리가 끊이지 않았고, 사람 ${Math.round((before - after) / 1000).toLocaleString('ko-KR')}천이 넘게 목숨을 잃었다. 사제들은 신들이 노했다고 했고, 어떤 이들은 이웃을 탓했다.`,
    endText: `「${name}」${josa(name, '이')} 마침내 물러갔다. 살아남은 이들은 무너진 마을을 다시 일으키기 시작했다.` });
}

// 대재앙: 화산이나 대홍수가 한 땅을 삼킨다
function cataclysm(key, rng, { towns }) {
  const S = G.S, P = G.P;
  const pool = key === 'flood' ? towns.filter(t => P.regions[t.region].coast || P.regions[t.region].river > P.RIV.river) : towns.filter(t => P.regions[t.region].elev > 0.2 || rng.chance(0.3));
  const c = rng.pick(pool.length ? pool : towns);
  const res = bfs(c.region, 0, 3, () => true);
  const regions = [...res.dist.keys()];
  let lost = 0, ruined = 0;
  for (const rid of regions) {
    const tid = G.townAtRegion[rid]; if (tid == null) continue;
    const t = S.towns[tid]; lost += t.pop * 0.6; t.pop *= 0.4;
    if ((t.pop < 120 || rid === c.region) && t.id !== S.nations[t.nation].capital && rng.chance(0.6)) { t.ruinWhy = key === 'flood' ? '대홍수에 잠겼다' : '불을 뿜는 산에 묻혔다'; G.hooks.ruinTown(t, `${J(R.t(t), '은')} ${key === 'flood' ? '밀려든 바다에 잠겨' : '쏟아진 불과 재에 묻혀'} 사라졌다.`); ruined++; }
  }
  const where = placeOf(c.region);
  if (key === 'flood') begin({ key: 'flood', name: '대홍수', ageName: '홍수 뒤의 시대', until: S.year + 120, regions, civilLoss:{kind:'land',people:lost,region:c.region}, loc: { x: c.x, y: c.y }, why: '바다가 땅을 삼킨 뒤, 사람들은 높은 곳에서 다시 시작했다.',
    text: `하늘이 사십 날 동안 쉬지 않고 울었다. 강이 넘치고 바다가 밀려들어 ${J(where, '이')} 물에 잠겼다. 마을 ${ruined}곳이 사라졌고, 물이 빠진 뒤에도 그 땅은 오래도록 소금기를 머금었다.` });
  else begin({ key: 'volcano', name: '불의 산이 깨어난 해', ageName: '재의 시대', until: S.year + 150, regions, civilLoss:{kind:'land',people:lost,region:c.region}, loc: { x: c.x, y: c.y }, why: '불을 뿜는 산이 깨어나 하늘을 재로 덮었다.',
    text: `${where}의 땅이 갈라지고 산이 불을 뿜었다. 대낮에도 하늘이 어두웠고, 재가 눈처럼 내렸다. 마을 ${ruined}곳이 묻혔고, 그 땅은 백 년이 넘도록 곡식을 내지 못했다.` });
}

// 긴 겨울: 온 세상이 얼어붙는다
function winter(key, rng) {
  const S = G.S;
  for (const n of S.nations.filter(n => n.fallen == null)) n.stability = Math.max(0, n.stability - 0.1);
  begin({ key: 'winter', name: '긴 겨울', ageName: '긴 겨울의 시대', until: S.year + 50, why: '두 해가 빛을 잃고, 겨울이 끝나지 않았다.',
    text: `어느 해 여름이 오지 않았다. 두 해의 빛이 흐려지고, 눈이 녹지 않았다. 사람들은 이것을 「긴 겨울」이라 불렀고, 곳간이 빈 나라들은 서로의 곳간을 노리기 시작했다.`,
    endText: '쉰 해 만에 마침내 눈이 녹았다. 긴 겨울이 끝나고, 들판에 다시 싹이 돋았다.' });
}

// 마왕군의 침공: 가장 강한 괴수가 악한 무리를 모아 대군세가 된다
function darkhost(key, rng, { beast, evil }) {
  const S = G.S;
  const near = evil.sort((a, b) => Math.hypot(a.x - beast.x, a.y - beast.y) - Math.hypot(b.x - beast.x, b.y - beast.y)).slice(0, 6);
  for (const h of near) { h.master = { t: 'b', id: beast.id }; h.size *= 1.8; (h.deeds || []).push({ y: S.year, text: `${beast.name}의 대군세에 들었다` }); }
  beast.power += 8; beast.dormant = false;
  // 공동의 적 앞에서: 선하거나 중립인 나라들이 서로 가까워진다
  const good = S.nations.filter(n => n.fallen == null && moralScore(n.moral) >= -0.1);
  for (const a of good) for (const b of good) if (a.id < b.id && a.contact[b.id] && !a.wars.includes(b.id)) { a.rel[b.id] = Math.min(100, (a.rel[b.id] || 0) + 20); b.rel[a.id] = a.rel[b.id]; }
  begin({ key: 'darkhost', name: `${beast.name}의 대군세`, ageName: '마왕군의 시대', until: S.year + 80, loc: { x: beast.x, y: beast.y }, beast: beast.id, why: `${beast.name}이(가) 악한 무리를 모아 대군세를 일으켰다. 나라들은 다툼을 멈추고 함께 맞섰다.`,
    text: `${J(R.b(beast), '이')} 깊은 소굴에서 일어나, 흩어져 있던 악한 무리 ${near.length}개를 불러 모았다. ${near.map(h => R.w(h)).join(', ')} 무리가 그 깃발 아래 섰다. 「마왕군」이라 불린 그 대군세 앞에서, 서로 다투던 나라들이 처음으로 같은 쪽을 바라보았다.`,
    endText: `마왕군의 기세가 꺾였다. ${J(R.b(beast), '은')} ${beast.alive ? '다시 소굴로 물러났다' : '이미 쓰러지고 없었다'}.` });
}
