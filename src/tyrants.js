// 폭군·정복자: 야망 있고 잔혹한 영웅이 왕좌를 차지하고, 세상을 발아래 두려다 많은 사람을 죽이는 길
// 설계 (DESIGN.md §44)
//  싹   야망이 크고 마음이 어둡고 힘 있는 영웅 → 나라가 안정되어 있어도 왕좌를 노린다(드물게)
//  군림  폭군이 된 군주 → 이웃을 치고, 정복지를 짓밟고, 의심스러운 이를 처형하고, 불온한 도시를 학살한다
//  끝   백성의 봉기와 시해, 이웃의 연합, 싸움터의 죽음. 어느 하나로 끝나며 그 이름은 오래 남는다
// 같은 씨앗이면 같은 역사: 전부 G.rng(해마다 호출)만 쓴다. 그림·표시에서 부르지 않는다.
import { G } from './state.js';
import { log, R, J, placeOf, locR } from './chron.js';
import { addTrait } from './data.js';
import { moralScore, shiftMoral, declareWar, atWar, milPower, ruinTown, alive as aliveNations } from './civ.js';

const darkOf = h => moralScore(h.moral);
export const isTyrant = h => !!h && !!h.tyrant && h.alive;
// 폭군이 다스리는 나라인가 (civ.js가 전쟁 성향과 약탈에 쓴다)
export const tyrantOf = n => { const r = n && G.S.heroes[n.ruler]; return r && r.alive && r.tyrant ? r : null; };
export const tyrantAggr = n => tyrantOf(n) ? 0.12 : 0;

const TITLES = ['피의 군주', '철혈의 패왕', '불의 정복자', '검은 왕관', '재의 왕', '천하를 삼킨 자'];
const WARWHY = ['온 세상을 발아래 두겠다며', '복종하지 않는 자는 모두 짓밟겠다며', '제 이름 아래 모든 땅을 무릎 꿇리겠다며', '피로 천하를 하나로 묶겠다며'];

// 폭군의 싹: 야망·힘·잔혹. 왕좌에 앉은 뒤에야 폭군이 된다
function budding(h) {
  if (h.tyrant || h.darkLord != null || !h.alive || h.legend) return false;
  const adult = G.S.year - h.born >= h.adult;
  return adult && h.stats.amb >= 8 && h.stats.str + h.stats.cha >= 12 && darkOf(h) <= -0.2 && h.moral.mercy < 0;
}

function crown(h, n, why) {
  const S = G.S;
  h.tyrant = { since: S.year, dead: 0, purges: 0, razed: 0, wars: 0, nation: n.id };
  h.epithet = h.epithet || TITLES[Math.abs(h.id * 7 + S.year) % TITLES.length];
  h.fame += 2;
  shiftMoral(n.moral, 'mercy', -0.15); shiftMoral(n.moral, 'honor', -0.1); shiftMoral(n.moral, 'tolerance', -0.1);
  log('hero', 3, `${J(R.h(h), '은')} ${why} 「${h.epithet}」라 불리기 시작했다. ${R.n(n)}의 백성은 숨을 죽였다.`, { x: h.x, y: h.y });
}

export function tyrantsYear(rng, usurp) {
  const S = G.S;
  // 1) 싹: 안정된 나라에서도 어둠에 물든 야심가는 왕좌를 노린다
  for (const h of S.heroes) {
    if (!budding(h)) continue;
    const n = S.nations[h.nation];
    if (!n || n.fallen != null || h.unit || h.ctrl) continue;
    if (h.role === 'ruler') { if (G.S.year - h.born < h.lifespan * 0.65 && rng.chance(0.15)) crown(h, n, '왕좌에 앉은 뒤 거리낄 것이 없음을 알았다.'); continue; }
    if (S.heroes[n.ruler]?.alive && rng.chance(0.012 + (n.stability < 0.5 ? 0.01 : 0))) {
      const before = S.chron.length;
      usurp(h, rng);
      if (h.alive && S.nations[h.nation]?.ruler === h.id && S.chron.length > before) crown(h, S.nations[h.nation], '왕좌를 피로 얻은 뒤 멈추지 않았다.');
    }
  }
  // 2) 군림과 몰락
  for (const n of aliveNations()) {
    const t = tyrantOf(n); if (!t) continue;
    reign(n, t, rng);
  }
}

function reign(n, t, rng) {
  const S = G.S, T = t.tyrant, led = n.ctrl || t.ctrl;   // 다스리는 이가 있으면 전쟁·숙청·학살을 스스로 벌이지 않는다
  // 폭정이 나라의 성향을 어둡게 하고, 불만이 쌓인다
  shiftMoral(n.moral, 'mercy', -0.01); shiftMoral(n.moral, 'honor', -0.005);
  n.stability = Math.max(0, n.stability - 0.004 - Math.min(0.02, T.dead / 40000));
  // 전쟁: 이웃 가운데 만만한 쪽을 친다 (동시에 둘까지)
  if (!led && n.wars.length < 2 && rng.chance(0.25)) {
    const cand = Object.keys(n.contact).map(Number).map(i => S.nations[i]).filter(x => x && x.fallen == null && x.capital != null && !atWar(n, x) && !n.allies.includes(x.id) && !(n.truce[x.id] && S.year < n.truce[x.id]) && milPower(x) * x.pop < milPower(n) * n.pop * 3);
    if (cand.length) { const f = rng.pick(cand); T.wars++; declareWar(n, f, rng, rng.pick(WARWHY)); }
  }
  // 숙청: 이름 높은 이는 역심의 의심을 산다
  if (!led && rng.chance(0.16)) {
    const vic = S.heroes.filter(x => x.alive && x !== t && x.nation === n.id && x.fame >= 1 && x.role !== 'ruler' && x.darkLord == null && !x.unit && !x.ctrl);
    if (!vic.length) {
      const k = rng.int(3, 40); T.purges++; T.dead += k; n.stability = Math.max(0, n.stability - 0.03);
      log('civ', 2, `${J(R.h(t), '이')} 궁정의 대신과 장수 ${k}명을 역심이 있다며 한꺼번에 처형했다.`, { x: t.x, y: t.y });
    } else {
      const v = rng.pick(vic); T.purges++; T.dead += 1;
      n.stability = Math.max(0, n.stability - 0.04);
      G.hooks.heroDies(v, `${J(R.h(t), '의')} 명으로 역심을 품었다는 죄를 쓰고 처형되었다`.replace('의의', '의'));
    }
  }
  // 학살: 충성이 식은 도시는 본보기가 된다
  if (!led && rng.chance(0.18)) {
    const towns = n.towns.map(i => S.towns[i]).filter(x => x && x.ruined == null && x.pop >= 100 && (x.loyalty ?? 1) < 0.97 && x.id !== n.capital);
    if (towns.length) {
      const tw = rng.pick(towns), lost = Math.round(tw.pop * rng.range(0.45, 0.8));
      tw.pop -= lost; T.dead += lost; T.razed++;
      shiftMoral(t.moral, 'mercy', -0.1); shiftMoral(n.moral, 'mercy', -0.04);
      if (tw.pop < 60 || rng.chance(0.18)) ruinTown(tw, `${J(R.h(t), '이')} 거역한 ${J(R.t(tw), '을')} 불태우라 명했다. 성안의 사람 ${lost.toLocaleString('ko-KR')}이 죽었다.`);
      else { tw.loyalty = Math.max(0, (tw.loyalty ?? 0.5) - 0.2); log('war', 3, `${J(R.h(t), '이')} 거역한 ${J(R.t(tw), '을')} 본보기로 삼았다. ${lost.toLocaleString('ko-KR')}의 목숨이 하루 사이에 사라졌다.`, { x: tw.x, y: tw.y }); }
    }
  }
  // 시해: 견디다 못한 이가 칼을 든다. 민심이 바닥일수록 잦다
  const hate = Math.max(0, 0.55 - n.stability) * 0.12 + Math.min(0.03, (T.dead + T.purges * 400) / 60000);
  if (rng.chance(hate) && S.year - T.since >= 3) {
    const by = S.heroes.filter(x => x.alive && x !== t && x.nation === n.id && !x.tyrant && x.darkLord == null && !x.unit).sort((a, b) => (b.moral.honor + b.moral.mercy) - (a.moral.honor + a.moral.mercy) || a.id - b.id)[0];
    const who = by ? R.h(by) : '이름 없는 시종';
    log('hero', 3, `${J(R.h(t), '은')} 침소에서 ${by ? J(who, '의') : who + '의'} 칼에 쓰러졌다. ${R.n(n)}의 백성은 오래 참았다. ${T.dead ? `폭군이 죽인 사람은 ${T.dead.toLocaleString('ko-KR')}에 이르렀다.` : ''}`.replace('의의', '의'), { x: t.x, y: t.y });
    if (by) { by.fame += 4; shiftMoral(by.moral, 'honor', 0.1); }
    G.hooks.heroDies(t, `${by ? R.h(by) : '시종'}에게 시해되었다`);
    n.stability = Math.min(1, n.stability + 0.25);
    shiftMoral(n.moral, 'mercy', 0.12);
  }
}

// 폭군이 싸움터에서 목숨을 잃으면 그 죄가 기록에 남는다 (heroes.js heroDies가 부르지 않아도 sagas가 읽는다)
export const tyrantFame = h => h && h.tyrant ? h.tyrant.dead * 0.002 + h.tyrant.purges + h.tyrant.razed * 2 : 0;

// 어둠에 물든 야심가: 새로 이름을 알리는 영웅 가운데 드물게 잔혹하고 야심 찬 이가 섞인다 (heroes.js가 새 영웅을 만들 때 부른다)
export function darkAmbition(h, rng) {
  if (h.role === 'priest' || h.role === 'seer' || h.role === 'sage') return;
  h.traits = addTrait(addTrait(h.traits, '잔혹한'), '야심 찬');
  h.moral.mercy = Math.min(h.moral.mercy, -0.4 - rng.range(0, 0.3)); h.moral.honor = Math.min(h.moral.honor, -0.2);
  h.stats.amb = Math.max(h.stats.amb, 9); h.stats.str = Math.max(h.stats.str, 6); h.stats.cha = Math.max(h.stats.cha, 6);
}
