import { G } from './state.js';
import { J, R, lastAbout, log, plain } from './chron.js';
import { tradeVolume } from './trade.js';
import { workshopSaga } from './sagas.js';
import { reviewCharter, politicalYear, independenceYear } from './workshopRights.js';

// 돈의 전반을 흉내 내지 않는다. 생산·배분·비축은 공방 경제 안에서만 센다.
const MIN_POP = 2500, READY = 3, WAIT = 5, TERM = 5, BASE = 0.30;
const ASK = 0.55, COUNTER = 0.45;
const live = n => n && n.fallen == null;
const pct = x => Math.round(100 * x) + '%';
const clip = (n, a, b) => Math.max(a, Math.min(b, n));
const newShop = (t, n) => ({
  id: 'steam:' + t.id, nation: n.id, years: 0, idle: 0, reserve: 0, formed: null, record: null,
  trust: 0, retry: 0, basis: null, sequence: 0, proposal: null, agreement: null,
});

function openMarkets(S) {
  const markets = new Map();
  for (const route of Object.values(S.trade || {})) {
    const a = S.nations[route.a], b = S.nations[route.b];
    // 교역 갱신 사이에 전쟁이 나거나 관계가 끊겨도 묵은 교역로로 공급하지 않는다.
    if (route.cut != null || !live(a) || !live(b)) continue;
    const vol = tradeVolume(a, b, true);
    if (vol < 2) continue;
    for (const n of [a, b]) {
      let m = markets.get(n.id);
      if (!m) markets.set(n.id, m = { vol: 0, peers: [] });
      m.vol += vol;
      m.peers.push(n === a ? b.id : a.id);
    }
  }
  return markets;
}

function record(s, t, n, stage, message, cause = s.record, detail = {}) {
  const S = G.S, k = S.chron.length;
  const e = log('civ', 2, message, t, cause);
  e.workshop = { id: s.id, town: t.id, nation: n.id, stage, ...detail };
  s.record = k;
  return k;
}

function close(s, t, n, reason, stage = 'ended') {
  const a = s.agreement;
  if (a) {
    const k = record(s, t, n, stage, J(R.t(t), '의') + ' 공방 조합과 ' + J(R.n(n), '의') +
      ' 공급 협약이 끝났다. ' + reason + ' 실제 납품은 ' + a.deliveries + '해에 이루어졌다.', s.record,
    { agreement: a.id, deliveries: a.deliveries });
    workshopSaga(t, n, a.id + ':end', [a.root, a.entry, k]);
  } else if (s.proposal) {
    const p = s.proposal;
    const k = record(s, t, n, 'cancelled', J(R.t(t), '의') + ' 공방 조합과 ' + J(R.n(n), '의') +
      ' 협상이 중단되었다. ' + reason, p.root);
    workshopSaga(t, n, p.id + ':result', [p.root, k]);
  }
  s.agreement = s.proposal = null;
}

function settle(s, t, n, p, state, share, year, detail) {
  const court = R.n(n), town = R.t(t);
  const accepted = state !== 'rejected';
  const outcome = state === 'accepted'
    ? J(court, '은') + ' 다른 공방으로는 손실을 메우기 어렵다고 보아 제안을 받아들였다.'
    : state === 'counter'
      ? J(court, '은') + ' 몫을 줄여 역제안했고, ' + J(town, '의') + ' 조합은 그 조건으로도 공방을 유지할 수 있어 받아들였다.'
      : detail.counterDeclined ? J(town, '의') + ' 조합은 조정의 역제안으로는 공방 비용을 감당할 수 없어 거절했다.'
        : J(court, '은') + (detail.alternatives > 0 ? ' 다른 공방의 공급에 기댈 수 있어 제안을 받아들이지 않았다.' : ' 공방 몫을 더 내주는 편이 더 큰 부담이라고 보아 제안을 거절했다.');
  const terms = accepted ? ' 도시 몫은 ' + pct(share) + ', 기간은 ' + TERM + '년으로 정했다. 첫 납품은 이듬해부터다.' : ' 도시의 소속과 기존 배분은 그대로다.';
  const k = record(s, t, n, state, outcome + terms, p.root, { ...detail, share, proposal: p.id });
  if (accepted) {
    s.agreement = { id: p.id, share, start: year + 1, end: year + 1 + TERM,
      quota: p.quota, root: p.root, entry: k, deliveries: 0, misses: 0 };
  } else {
    s.retry = year + WAIT;
  }
  s.proposal = null;
  s.basis = detail.basis;
  workshopSaga(t, n, p.id + ':result', [p.root, k]);
}

function operated(s, t, n, gross, year) {
  const a = s.agreement;
  const due = a && year >= a.start;
  const supply = due ? Math.min(a.quota, gross * 0.25) : 0;
  const share = due ? a.share : BASE, net = gross - supply;
  const levy = !due && n.wars.length && t.workshopCharter?.nation !== n.id ? net * 0.08 : 0;
  const local = net * share - levy, crown = net - local;
  s.reserve = clip(s.reserve * 0.8 + local, 0, gross * 2);
  s.last = { year, gross, local, crown, supply, levy };
  const f = n.workshopRevenue;
  f.crown += crown;
  f.supply += supply;
  // 기관 부품의 실제 납품은 관영 공방의 연구를 돕는다. 무기·전쟁 행동은 추가하지 않는다.
  if (supply) n.research = (n.research || 0) + Math.min(0.5, supply * 0.015);
  if (due && supply >= a.quota) {
    a.deliveries++;
    const first = a.deliveries === 1, restored = a.misses > 0;
    a.misses = 0;
    if (first || restored) {
      const stage = first ? 'delivered' : 'resumed';
      const k = record(s, t, n, stage, J(R.t(t), '의') + ' 공방 조합이 ' + J(R.n(n), '에') +
        (first ? ' 약속한 기관 부품을 처음 납품하였다.' : ' 끊겼던 납품을 다시 시작하였다.'), s.record,
      { agreement: a.id, supply, local, crown });
      workshopSaga(t, n, a.id + ':' + stage + ':' + year, [a.root, a.entry, k]);
    }
  } else if (due) miss(s, t, n, a, '생산이 약속한 몫을 채우지 못했다.');
}

function miss(s, t, n, a, why) {
  if (++a.misses === 1) {
    const k = record(s, t, n, 'interrupted', J(R.t(t), '의') + ' 공방 조합이 ' + J(R.n(n), '에') +
      ' 약속한 납품을 마치지 못했다. ' + why, s.record, { agreement: a.id });
    workshopSaga(t, n, a.id + ':interrupted:' + G.S.year, [a.root, a.entry, k]);
  } else {
    close(s, t, n, '납품이 두 해 연속 어긋났다.', 'breached');
    s.trust = clip(s.trust - 0.16, -0.4, 0.4);
    s.retry = G.S.year + WAIT;
    s.breachYear = G.S.year;
  }
}

export function workshopsYear() {
  const S = G.S, y = S.year;
  if (S.workshopsEnabled === false || S.mortalStart == null || S.workshopYear === y) return;
  S.workshopYear = y;
  independenceYear();
  const shops = S.workshops ?? (S.workshops = {});
  if (!Object.keys(shops).length && !S.nations.some(n => live(n) && n.tech.includes('steam'))) return;
  const markets = openMarkets(S);
  for (const [id, s] of Object.entries(shops)) {
    const t = S.towns[id], n = S.nations[s.nation];
    if (t && t.ruined == null && live(n) && t.nation === n.id && t.id !== n.capital) continue;
    if (t && n) close(s, t, n, t.ruined != null ? '도시가 폐허가 되었다.' : !live(n) ?
      '협약의 상대였던 나라가 사라졌다.' : t.nation !== n.id ? '도시의 소속이 바뀌어 협약은 새 주인에게 넘어가지 않았다.' :
      '도시가 수도가 되어 조정과의 별도 협약이 끝났다.');
    if (t?.workshopCharter?.nation === s.nation && n) {
      const c = t.workshopCharter;
      delete t.workshopCharter;
      const k = record(s, t, n, 'charter-lost', J(R.t(t), '의') + ' 사정이 바뀌어 옛 시장 자치권은 효력을 잃었다.');
      workshopSaga(t, n, s.id + ':charter-lost:' + y, [c.entry, k]);
    }
    delete shops[id];
  }
  for (const n of S.nations) {
    if (!live(n)) continue;
    const boiler = n.tech.includes('steam') && n.tech.includes('steel');
    const market = markets.get(n.id);
    if (!boiler && !n.workshopRevenue) continue;
    if (n.workshopRevenue) n.workshopRevenue = { year: y, crown: 0, supply: 0 };
    const towns = n.towns.map(id => S.towns[id]).filter(t => t && t.ruined == null && t.nation === n.id && t.id !== n.capital);
    const candidates = boiler && market ? towns.filter(t => t.pop >= MIN_POP && (t.hunger || 0) < 0.25) : [];
    // 기술을 알고 있다는 이유만으로 모든 도시를 산업 중심지로 세지 않는다.
    // 큰 나라에서는 외부 시장 수만큼 거점이 분화한다. 도시별 수출액을 추정하지는 않는다.
    // 이미 유지 중인 공방의 시설·인력을 반영해, 인구가 조금 출렁여도 다른 도시로 옮겨가지 않는다.
    const slots = candidates.length <= 4 ? candidates.length : 1 + Math.ceil(Math.sqrt(market.peers.length));
    const score = t => t.pop * (shops[t.id]?.last ? 1.10 : 1);
    const eligible = candidates.sort((a, b) => score(b) - score(a) || a.id - b.id).slice(0, slots);
    const output = new Map(eligible.map(t => [t.id, Math.sqrt(t.pop) / 8 * (1 + Math.min(0.4, market.vol / 150))]));
    const total = [...output.values()].reduce((a, b) => a + b, 0);
    for (const t of towns) {
      const gross = output.get(t.id);
      let s = shops[t.id];
      if (!s && !gross) continue;
      if (!s) s = shops[t.id] = newShop(t, n);
      const note = (stage, message, cause, detail) => record(s, t, n, stage, message, cause, detail);
      if (s.agreement && y >= s.agreement.end) {
        const honored = s.agreement.deliveries === TERM;
        close(s, t, n, '정해 둔 기간이 다했다.', 'expired');
        if (honored) {
          s.trust = clip(s.trust + 0.12, -0.4, 0.4);
          s.breachYear = null;
          s.completed = (s.completed || 0) + 1; s.lastComplete = y; s.lastCompleteEntry = s.record;
          s.renewAt = y + 2;
        }
      }
      reviewCharter(s, t, n, !!gross, note);
      if (!gross) {
        s.years = 0; s.idle++; s.reserve *= 0.75; s.last = null;
        if (s.political) {
          const k = note('political-cancelled', J(R.t(t), '의') + ' 공방 조합은 생산이나 교역을 이어 갈 수 없어 조정에 낸 요구를 거두었다.', s.political.entry);
          workshopSaga(t, n, s.id + ':politics-cancelled:' + y, [s.political.entry, k]);
          s.political = null; s.govRetry = y + WAIT;
        }
        if (s.proposal) { close(s, t, n, '공방이 필요한 생산과 교역을 잇지 못했다.'); s.retry = y + WAIT; }
        if (s.agreement && y >= s.agreement.start) miss(s, t, n, s.agreement,
          !market ? '열린 교역길이 없었다.' : !boiler ? '증기 공방을 운영할 기술을 잃었다.' : '도시의 공방이 가동되지 않았다.');
        continue;
      }
      s.idle = 0; s.years++;
      if (s.years >= READY) s.formed ??= y;
      n.workshopRevenue ??= { year: y, crown: 0, supply: 0 };
      operated(s, t, n, gross, y);
      if (s.years < READY) continue;

      // 국가는 교역해도 각 도시는 추정 공방 생산량만큼만 공급에 기여한다.
      const other = total - gross, alternatives = eligible.length - 1;
      const leverage = gross / (gross + other);
      if (politicalYear(s, t, n, market, leverage, note) || s.agreement || y < s.retry) continue;
      const renewal = s.renewAt != null && y >= s.renewAt && y - s.lastComplete < WAIT;
      const reinvest = market.peers.length >= 2 && market.vol >= 20 && s.reserve >= gross * 0.95;
      const pressure = n.wars.length > 0 ? 'requisition' : (t.hunger || 0) >= 0.055 ? 'cost' : reinvest ? 'investment' : renewal ? 'renewal' : null;
      const basis = [pressure, alternatives, Math.round(leverage * 4), ...market.peers.slice().sort((a,b) => a-b)].join('|');
      if (s.proposal) {
        const p = s.proposal;
        const detail = { basis, leverage, alternatives };
        if (!pressure || leverage < 0.30 || gross * 0.25 < p.quota) {
          close(s, t, n, '협상 중에 공급이나 부담의 사정이 바뀌었다.');
          s.retry = y + WAIT; s.basis = p.basis; continue;
        }
        const honor = n.moral?.honor || 0;
        const loss = leverage + (pressure === 'requisition' ? 0.12 : 0) + s.trust * 0.25 + honor * 0.03;
        const minimum = (pressure === 'requisition' ? 0.40 : 0.38) + (t.hunger || 0) * 0.4;
        if (loss >= 0.78) settle(s, t, n, p, 'accepted', ASK, y, { ...detail, loss, minimum });
        else if (loss >= 0.54 && COUNTER >= minimum) settle(s, t, n, p, 'counter', COUNTER, y, { ...detail, loss, minimum });
        else settle(s, t, n, p, 'rejected', BASE, y, { ...detail, loss, minimum, counterDeclined: loss >= 0.54 });
      } else if (pressure && leverage >= 0.30 && s.reserve >= gross * 0.48 && (s.basis !== basis || renewal)) {
        const id = s.id + ':' + y + ':' + (++s.sequence);
        const quota = +(gross * 0.18).toFixed(3);
        const reason = pressure === 'requisition' ? '전시 징발의 부담을 덜고자' : pressure === 'investment' ? '늘어나는 주문을 감당할 새 시설을 마련하고자' : pressure === 'renewal' ? '기존의 납품 협력을 이어 가고자' : '공방을 유지할 양식과 비용을 마련하고자';
        const root = record(s, t, n, 'proposed', J(R.t(t), '의') + ' 증기 공방 조합은 ' + reason + ' ' +
          J(R.n(n), '에') + ' 기관 부품을 ' + TERM + '년간 공급하는 대가로 공방 수입의 ' +
          pct(ASK) + '를 도시에 남겨 달라고 제안했다.', s.record ??
          lastAbout(['n:' + n.id], 30, e => /증기 기관.*(익혔|알아냈|찾아냈)/.test(plain(e.text))),
        { proposal: id, share: ASK, quota, pressure, alternatives });
        s.proposal = { id, root, quota, basis }; s.renewAt = null;
      }
    }
  }
}