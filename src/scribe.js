// 기록자: 「무슨 일이 있었나」와 「무엇이 적혔나」를 가른다.
// 연대기(S.chron)는 창조주의 눈으로 쓴 사실이고, 이 세계의 사람은 전부를 보지 못한다.
// 어떤 나라의 기록자가 적었을 글은 사실에서 *그때그때 계산해* 만든다(저장하지 않고, 난수를 쓰지 않는다 → 역사는 그대로, 같은 씨앗이면 같은 글).
// 걸러지는 방식: 모르는 일은 빠지고(unknown), 오래되면 잊히고(forgotten), 제 나라의 불명예는 얼버무리고(softened)
// 제 나라의 자랑은 부풀리고(glorified), 적국의 일은 더 나쁘게 쓴다(smeared). 소문으로만 아는 일은 그렇게 밝혀 적는다(rumor).
import { G } from './state.js';
import { plain, R } from './chron.js';

export const KINDS = {
  told: '있는 그대로',
  rumor: '소문으로 전해짐',
  softened: '얼버무림',
  glorified: '부풀림',
  smeared: '깎아내림',
  forgotten: '잊힘',
  unknown: '알지 못함',
};

// 같은 (기록, 나라)에는 늘 같은 0~1의 수
function h01(k, nid, salt) {
  let x = (Math.imul(k + 1, 2654435761) ^ Math.imul(nid + 7, 40503) ^ Math.imul(salt + 13, 2246822519)) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const BAD = /잿더미|짓밟|불태웠|패하|패했|물러났|처형|반역|쓰러졌|무너졌|사라졌|버려졌|멸망|굶주|목숨을 잃|봉인되었|외면했다/;
const PRIDE = /이겼|물리쳤|세웠|쓰러뜨렸|이루었|이루어|찾아냈|정복|점령|건설|완성|부강|번영|영광/;
const NEGOTIATOR = /평화를 맺|맹약을 맺|동맹/;

// 이 나라의 기록자가 그 일을 아는가: 제 나라 일이거나, 맞닿은 나라의 일이거나, 온 세상이 본 일
function knows(e, n) {
  const S = G.S, ns = e.refs.filter(r => r[0] === 'n').map(r => +r.slice(2));
  if (ns.includes(n.id)) return 'own';
  if (ns.some(i => n.contact && n.contact[i] != null)) return 'near';
  // 영웅·도시가 맞닿은 나라의 것이면 그 나라 일로 본다
  for (const r of e.refs) {
    const o = r[0] === 'h' ? S.heroes[+r.slice(2)]?.nation : r[0] === 't' ? S.towns[+r.slice(2)]?.nation : null;
    if (o == null) continue;
    if (o === n.id) return 'own';
    if (n.contact && n.contact[o] != null) return 'near';
  }
  if (e.cat === 'nature' && e.imp >= 3) return 'sky';    // 하늘과 땅의 큰 일은 모두가 본다
  if ((e.cat === 'god' || e.cat === 'myth' || e.cat === 'life') && e.imp >= 3) return 'rumor';
  return null;
}

// 적었을 글. { kind, text } — text가 null이면 기록되지 않았다. truth는 늘 e.text
export function scribeLine(k, nid) {
  const S = G.S, e = S.chron[k], n = S.nations[nid];
  if (!e || !n) return { kind: 'told', text: e ? e.text : null };
  const how = knows(e, n);
  if (!how) return { kind: 'unknown', text: null };
  // 잊힘: 오래될수록, 작은 일일수록 사라진다. 큰 일(4 이상)은 오래 남는다.
  const age = Math.max(0, S.year - e.y);
  const keep = e.imp >= 4 ? 1 : Math.exp(-age / (e.imp >= 3 ? 1800 : e.imp >= 2 ? 700 : 300));
  if (h01(k, nid, 1) > keep) return { kind: 'forgotten', text: null };
  const honest = Math.max(0, Math.min(1, 0.5 + n.moral.honesty * 0.5));   // 정직한 나라일수록 덜 비튼다
  const twist = (1 - honest) * 0.9 + 0.1;                                  // 비틀 확률의 바탕 0.1~1.0
  const bad = BAD.test(plain(e.text)) && !NEGOTIATOR.test(plain(e.text));
  const mine = how === 'own';
  const atWar = e.refs.some(r => r[0] === 'n' && n.wars.includes(+r.slice(2))) || e.refs.some(r => r[0] === 'n' && (n.rel[+r.slice(2)] ?? 0) < -40);
  if (how === 'rumor') return { kind: 'rumor', text: `소문에 따르면, ${e.text}` };
  if (mine && bad) {
    const r = h01(k, nid, 2);
    if (r < 0.35 * twist) return { kind: 'softened', text: null, hidden: true };    // 적지 않았다
    if (r < 0.9 * twist) return { kind: 'softened', text: `${R.n(n)}에 시련이 닥친 해였다. 하늘이 그들을 시험했다.` };
  }
  if (mine && !bad && e.imp >= 2 && PRIDE.test(plain(e.text)) && h01(k, nid, 3) < 0.6 * twist) {
    return { kind: 'glorified', text: bump(e.text) + ' 사람들은 이를 오래도록 자랑으로 삼았다.' };
  }
  if (!mine && atWar && bad && h01(k, nid, 4) < 0.7 * twist) {
    return { kind: 'smeared', text: bump(e.text) + ' 그 잔혹함은 지금도 입에 오른다.' };
  }
  return { kind: how === 'near' || how === 'sky' ? 'told' : 'told', text: e.text };
}

// 숫자를 키운다: 「N분의 1」은 더 크게
function bump(t) { return t.replace(/(\d+)분의 1/, (m, p) => `${Math.max(2, Math.round(+p * 0.6))}분의 1`); }

// 사실과 다른가
export const differs = (k, nid) => { const l = scribeLine(k, nid); return l.kind !== 'told' || l.text !== G.S.chron[k].text; };
