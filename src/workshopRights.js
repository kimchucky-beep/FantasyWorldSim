import { G } from './state.js';
import { J, R, log } from './chron.js';
import { capacity, releaseWorkshopCity } from './civ.js';
import { workshopSaga } from './sagas.js';

const CHARTER_TERM = 12, INDEPENDENCE_TERM = 20, WAIT = 8;
const leave = (s, t, n, e, stage, message, detail = {}) => {
  const k = e(stage, message, s.record, detail);
  workshopSaga(t, n, s.id + ':' + stage + ':' + G.S.year, [detail.root, k].filter(Number.isInteger));
  return k;
};

export function reviewCharter(s, t, n, working, record) {
  const c = t.workshopCharter;
  if (!c || c.nation !== n.id) return;
  const y = G.S.year;
  c.interruption = working ? 0 : c.interruption + 1;
  if (working && c.interruption === 0) c.breachDue = s.breachYear != null && s.breachYear >= c.start;
  if (c.review == null && (c.interruption >= 3 || c.breachDue || y >= c.end)) {
    const reason = c.interruption >= 3 ? '공방 가동 중단이 이어졌다.' : c.breachDue ? '공급 약속이 어긋났다.' : '헌장에 정한 검토 기한이 왔다.';
    c.review = { year: y, entry: leave(s, t, n, record, 'charter-review',
      J(R.n(n), '은') + ' ' + J(R.t(t), '의') + ' 시장 자치권을 다시 살피기로 했다. ' + reason, { root: c.entry }) };
  }
  if (c.review && y > c.review.year) {
    const supported = working && !c.breachDue && (s.agreement?.deliveries > 0 || (s.lastComplete != null && y - s.lastComplete < 8));
    if (supported) {
      c.end = y + CHARTER_TERM; c.review = null;
      leave(s, t, n, record, 'charter-renewed', J(R.n(n), '은') + ' 공급 약속이 이어지는 ' + J(R.t(t), '의') +
        ' 시장 자치권을 그대로 두었다.', { root: c.entry });
    } else {
      delete t.workshopCharter;
      s.govRetry = y + WAIT;
      leave(s, t, n, record, 'charter-revoked', J(R.n(n), '은') + ' 공급을 뒷받침하던 사정이 바뀌어 ' +
        J(R.t(t), '의') + ' 시장 자치권을 회수했다. 도시는 제국의 소속으로 남았다.', { root: c.entry });
    }
  }
}

function metrics(s, t, n, market, leverage) {
  const S = G.S, cap = S.towns[n.capital], c = t.workshopCharter;
  const dist = Math.min(Math.abs(t.x - cap.x), G.P.W - Math.abs(t.x - cap.x));
  const distance = Math.hypot(dist, t.y - cap.y) / (G.P.W * 0.5);
  const peers = market.peers.filter(id => {
    const o = S.nations[id], port = o && S.towns[o.capital];
    if (!port || o.fallen != null || n.wars.includes(id)) return false;
    const dx = Math.abs(t.x - port.x);
    return Math.hypot(Math.min(dx, G.P.W - dx), t.y - port.y) / (G.P.W * 0.5) < 0.72;
  });
  const ownFood = peers.length >= 2 && t.pop >= 8000 && (t.hunger || 0) < 0.08 ? capacity(t, n) / t.pop : 0;
  const wants = t.loyalty < 0.62 || distance > 0.50;
  const cityReady = !!c && S.year - c.start >= 8 && c.review == null && t.walls && n.tech.includes('iron')
    && ownFood >= 0.9 && s.reserve >= s.last.gross * 0.8 && wants && !s.agreement;
  const courtReady = !n.wars.length && n.towns.length >= 3 && n.peaceReleaseYear !== S.year
    && t.pop < n.pop * 0.35 && s.trust >= 0.20 && (n.moral?.honor ?? 0) >= -0.25
    && (distance + (1 - n.stability) * 0.45 + (1 - t.loyalty) * 0.18 - leverage * 0.28 >= 0.52);
  return { cityReady, courtReady, peers, distance, ownFood, leverage };
}

export function politicalYear(s, t, n, market, leverage, record) {
  const y = G.S.year, c = t.workshopCharter, p = s.political;
  if (p?.kind === 'release' && !c) {
    leave(s, t, n, record, 'release-refused', J(R.t(t), '의') + ' 시장 자치 협약이 끝나 독립 논의도 이어지지 않았다.', { root: p.entry });
    s.political = null; s.govRetry = y + WAIT;
    return true;
  }
  if (p && y <= p.year) return true;
  if (p?.kind === 'charter') {
    if ((s.completed || 0) >= 2 && s.trust >= 0.20 && leverage >= 0.42 && !c && !n.wars.length) {
      const k = leave(s, t, n, record, 'charter-granted', J(R.n(n), '은') + ' 납품 약속을 두 차례 지킨 ' + J(R.t(t), '에') +
        ' 시장과 공방 운영권을 맡겼다. 조정은 공방의 중앙 몫과 납품을 받되 별도 전시 징발권을 내려놓았다.', { root: p.entry });
      t.workshopCharter = { nation: n.id, start: y, end: y + CHARTER_TERM, entry: k, interruption: 0 };
    } else {
      leave(s, t, n, record, 'charter-refused', J(R.n(n), '은') + ' ' + J(R.t(t), '의') +
        (n.wars.length ? ' 시장 운영권은 전쟁이 끝날 때까지 넘겨주지 않기로 했다.' : ' 시장 운영권을 넘겨줄 만큼 이 공방에 의존하지는 않는다고 보았다.'), { root: p.entry });
    }
    s.political = null; s.govRetry = y + WAIT;
    return true;
  }
  if (c && (p?.kind === 'release' || (!s.agreement && !s.proposal && y >= (s.govRetry || 0)))) {
    const m = metrics(s, t, n, market, leverage);
    if (p?.kind === 'release') {
      if (m.cityReady && m.courtReady) {
        const next = releaseWorkshopCity(t, n, m.peers, INDEPENDENCE_TERM);
        const msg = J(R.n(n), '과') + ' ' + J(R.t(t), '의') + ' 공방 조합이 서로의 이익을 따져 평화로이 갈라섰다. ' +
          J(R.n(next), '이') + ' 세워졌다. 두 나라는 ' + INDEPENDENCE_TERM + '년간 서로 공격하지 않고 통행과 부품 공급을 보장하기로 했다.';
        const k = leave(s, t, n, record, 'peaceful-independence', msg, { root: p.entry, newNation: next.id });
        const treaties = G.S.workshopTreaties ?? (G.S.workshopTreaties = {});
        treaties[next.id] = { from: n.id, to: next.id, town: t.id, start: y, end: y + INDEPENDENCE_TERM,
          entry: k, quota: +(s.last.gross * 0.13).toFixed(3), years: 0, misses: 0, trade: true, active: true };
        delete G.S.workshops[t.id];
      } else {
        leave(s, t, n, record, 'release-refused', m.cityReady
          ? J(R.n(n), '은') + ' ' + J(R.t(t), '를') + ' 직접 두는 편이 낫다고 보아 독립에 동의하지 않았다. 시장 자치권은 그대로다.'
          : J(R.t(t), '의') + ' 조합은 독립해 살 조건이 달라져 제안을 거두었다. 시장 자치권은 그대로다.', { root: p.entry });
      }
      s.political = null; s.govRetry = y + WAIT;
      return true;
    }
    if (m.cityReady) {
      const entry = leave(s, t, n, record, 'release-proposed', J(R.t(t), '의') + ' 조합은 자체 식량과 성벽을 갖추고 ' +
        m.peers.length + '개 외부 시장과 거래를 이을 수 있다고 보았다. ' + J(R.n(n), '에') +
        ' 통행과 부품 공급을 약속하고 평화롭게 갈라서자고 청하였다.', { root: c.entry });
      s.political = { kind: 'release', year: y, entry };
      return true;
    }
  } else if (!c && !s.proposal && !n.wars.length && y >= (s.govRetry || 0)
    && (s.completed || 0) >= 2 && s.trust >= 0.20 && leverage >= 0.42) {
    const entry = leave(s, t, n, record, 'charter-proposed', J(R.t(t), '의') + ' 공방 조합은 두 차례의 공급 협약을 마친 뒤, ' +
      J(R.n(n), '에') + ' 공방과 시장 운영을 맡겨 달라고 청하였다.', { root: s.lastCompleteEntry });
    s.political = { kind: 'charter', year: y, entry };
    return true;
  }
  return false;
}

export function independenceYear() {
  const S = G.S, y = S.year;
  for (const p of Object.values(S.workshopTreaties || {})) {
    if (!p.active || y <= p.start) continue;
    const a = S.nations[p.from], b = S.nations[p.to], t = S.towns[p.town];
    const record = (stage, line) => {
      const k = S.chron.length;
      const e = log('civ', 2, R.t(t) + '의 ' + R.n(b) + '와 ' + R.n(a) + ' 사이에서 ' + line, t, p.tail ?? p.entry);
      e.workshop = { id: 'steam:' + t.id, town: t.id, nation: b.id, formerNation: a.id, stage };
      if (e) { p.tail = k; workshopSaga(t, a, 'independence:' + p.to + ':' + stage, [p.entry, k]); }
    };
    if (!a || !b || !t || a.fallen != null || b.fallen != null || t.nation !== b.id || t.ruined != null || y > p.end) {
      p.active = p.trade = false;
      if (a && b && t) record('treaty-ended', y > p.end ? '정해 둔 통행과 공급의 기한이 다했다.' : '나라나 도시의 소속이 바뀌어 옛 약속이 끝났다.');
      continue;
    }
    if (!p.trade) continue;
    const gross = b.tech.includes('steam') && b.tech.includes('steel') && (t.hunger || 0) < 0.25 ? Math.sqrt(t.pop) / 8 : 0;
    const possible = !a.wars.includes(b.id) && gross * 0.25 >= p.quota;
    if (possible) {
      p.misses = 0; p.years++;
      if (p.years === 1) record('treaty-delivered', '독립한 뒤 처음으로 약속한 기관 부품이 옛 조정에 도착하였다.');
      p.last = { year: y, supplied: p.quota, kept: gross - p.quota };
      a.research = (a.research || 0) + Math.min(0.5, p.quota * 0.015);
    } else if (++p.misses >= 2) {
      p.trade = false;
      record('treaty-suspended', '납품이 두 해 이어지지 않아 특별 통행·교역 약속이 끝났다. 불가침 기한은 그대로 남았다.');
    }
  }
}
