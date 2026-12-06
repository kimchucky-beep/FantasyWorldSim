// 무역로: 맞닿은 두 나라가 싸우지 않고 사이가 나쁘지 않으면 교역이 오간다.
// 교역은 (1) 지도에 길로 보이고, (2) 열리고 끊길 때 기록이 남으며, (3) 끊기면 그 나라의 살림과 사이가 흔들린다.
// 판정에 난수를 쓰지 않는다(나라의 크기·거리·사이로만 정한다).
import { G } from './state.js';
import { log, R, J, lastAbout, plain } from './chron.js';

const GOODS = ['소금과 철', '비단과 향료', '곡식과 가죽', '구리와 유리', '술과 소금', '약초와 양모', '호박과 은'];
export const tradeKey = (a, b) => a < b ? a + '-' + b : b + '-' + a;

// 두 나라 사이의 교역량: 두 나라의 크기, 기술, 서로의 거리에 따른다. 0이면 교역이 없다
export function tradeVolume(a, b, had) {
  const S = G.S, P = G.P;
  if (a.fallen != null || b.fallen != null || a.capital == null || b.capital == null) return 0;
  if (a.contact[b.id] == null || a.wars.includes(b.id) || b.wars.includes(a.id)) return 0;
  const pact = [S.workshopTreaties?.[a.id], S.workshopTreaties?.[b.id]].find(p => p &&
    (p.from === a.id && p.to === b.id || p.from === b.id && p.to === a.id));
  if (S.workshopsEnabled !== false && pact?.trade && S.year <= pact.end) return 3; // 협약이 보장하는 한정 교역
  const lim = had ? -30 : -5;   // 한번 열린 길은 웬만한 불화에는 끊기지 않는다
  if ((a.rel[b.id] ?? 0) < lim || (b.rel[a.id] ?? 0) < lim) return 0;
  const ta = S.towns[a.capital], tb = S.towns[b.capital]; if (!ta || !tb) return 0;
  let dx = Math.abs(ta.x - tb.x); dx = Math.min(dx, P.W - dx);
  const d = Math.hypot(dx, ta.y - tb.y) / (P.W * 0.5);
  if (d > 0.8) return 0;
  const size = Math.sqrt(a.towns.length * b.towns.length), tech = 1 + 0.04 * Math.min(a.tech.length, b.tech.length);
  return +(size * tech * (1 - d)).toFixed(2);
}

// 해마다(5년에 한 번 살핀다): 새 길이 열렸는지, 있던 길이 끊겼는지
export function tradeYear() {
  const S = G.S; if (S.mortalStart == null || (S.year - S.mortalStart) % 5 !== 0) return;
  const T = S.trade || (S.trade = {}), live = S.nations.filter(n => n.fallen == null && n.capital != null);
  const now = {};
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const k = tradeKey(live[i].id, live[j].id), v = tradeVolume(live[i], live[j], T[k] && T[k].cut == null); if (v >= 2) now[tradeKey(live[i].id, live[j].id)] = v;
  }
  for (const key of Object.keys(now)) {
    const [a, b] = key.split('-').map(Number), na = S.nations[a], nb = S.nations[b];
    const old = T[key];
    if (!old || old.cut != null) {
      const recent = old && S.year - old.cut < 60;   // 막 끊긴 길이 다시 열리면 기록하지 않는다
      T[key] = { a, b, vol: now[key], since: S.year };
      if (now[key] >= 4 && !recent) log('civ', now[key] >= 8 ? 2 : 1, `${J(R.n(na), '과')} ${R.n(nb)} 사이에 교역로가 열렸다. ${J(GOODS[(a * 7 + b * 3) % GOODS.length], '이')} 오가기 시작했다.`, null,
        lastAbout(['n:' + a, 'n:' + b], 40, e => /평화|맹약|마주쳤/.test(plain(e.text))) ?? null);
    } else old.vol = now[key];
  }
  for (const [key, t] of Object.entries(T)) {
    if (t.cut != null || now[key] != null) continue;
    t.cut = S.year;
    const na = S.nations[t.a], nb = S.nations[t.b];
    if (t.vol < 4) continue;
    const war = na.wars.includes(nb.id), why = war ? '전쟁이 터지자' : (na.fallen != null || nb.fallen != null ? '한 나라가 무너지자' : '사이가 틀어지자');
    // 끊긴 교역의 대가: 교역에 기대던 나라들의 살림이 흔들리고, 서로를 탓한다
    for (const n of [na, nb]) if (n.fallen == null) n.stability = Math.max(0.05, n.stability - Math.min(0.08, 0.01 * t.vol));
    if (!war && na.fallen == null && nb.fallen == null) { na.rel[nb.id] = (na.rel[nb.id] ?? 0) - 6; nb.rel[na.id] = (nb.rel[na.id] ?? 0) - 6; }
    log('civ', t.vol >= 8 ? 3 : 2, `${why} ${J(R.n(na), '과')} ${R.n(nb)} 사이의 교역로가 끊겼다. 상인들은 짐을 싸 돌아갔고, 시장은 텅 비었다.`, null,
      lastAbout(['n:' + t.a, 'n:' + t.b], 12, e => /선포|전쟁|멸망/.test(plain(e.text))) ?? null);
  }
}

// 한 나라의 교역 상대와 교역량
export function partnersOf(n) {
  const S = G.S, out = [];
  for (const t of Object.values(S.trade || {})) if (t.cut == null && (t.a === n.id || t.b === n.id)) { const o = S.nations[t.a === n.id ? t.b : t.a]; if (o && o.fallen == null) out.push({ nation: o, vol: t.vol }); }
  return out.sort((x, y) => y.vol - x.vol);
}
export const openRoutes = () => Object.values(G.S.trade || {}).filter(t => t.cut == null);
