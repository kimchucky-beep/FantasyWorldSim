// 계시: 창조주와 은거한 불멸자는 세상을 내려다보다 아주 가끔, 마음에 맞는 영웅·나라·종교에 뜻을 내린다.
// 들은 이는 매료되어 목적이 바뀐다. 불멸자가 은거 중이라 직접 손대지는 않고(첫째 규칙), 꿈과 징조로만 전한다.
// 판정에서 난수를 쓰는 것은 계시가 정해진 해뿐이다(결정성).
import { G } from './state.js';
import { log, R, J, lastAbout } from './chron.js';
import { josa } from './lang.js';
import { MOTIVES } from './gods.js';
import { canRevealTo, revealOath } from './goals.js';

const GOOD = ['teach', 'help', 'love', 'hope', 'law', 'nature'], BAD = ['pleasure', 'envy', 'ambition', 'judge', 'battle'];
const COOL = 150;   // 한 번 뜻을 받은 이는 오래 다시 받지 않는다
// 동기마다 나라가 받아들이는 방침과 종교의 가르침이 기우는 쪽
const POLICY_OF = { teach: 'research', help: 'peace', pleasure: 'growth', judge: 'military', law: 'faith', nature: 'growth', love: 'peace', hope: 'faith', ascetic: 'research', envy: 'military', battle: 'military', ambition: 'military', survival: 'growth' };
const POLICY_NAME = { military: '군비', research: '학문', growth: '번영', peace: '평화', faith: '포교' };
const TENET_OF = { teach: { tolerance: 0.25 }, help: { mercy: 0.25 }, pleasure: { honor: -0.15, tolerance: 0.1 }, judge: { mercy: -0.25 }, law: { honor: 0.25 }, nature: { tolerance: 0.15, honesty: 0.1 },
  love: { mercy: 0.25 }, hope: { honesty: 0.2 }, ascetic: { honor: 0.2, tolerance: -0.1 }, envy: { honesty: -0.25 }, battle: { honor: 0.1, mercy: -0.2 }, ambition: { honor: -0.1, tolerance: -0.2 }, survival: { tolerance: -0.25 } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const avg = m => m ? ((m.honor ?? 0) + (m.mercy ?? 0)) / 2 : 0;
// 신의 마음에 얼마나 맞는가: 선한 뜻이면 선한 쪽, 어두운 뜻이면 어두운 쪽을 좋아한다
const fit = (motive, moral) => 1 + (GOOD.includes(motive) ? Math.max(0, avg(moral)) : BAD.includes(motive) ? Math.max(0, -avg(moral)) : 0) * 2;
const tok = w => w.kind === 'o' ? R.o() : R.i(w.im);

export function revelationYear(rng) {
  const S = G.S; if (S.mortalStart == null || S.year <= S.mortalStart) return;
  const ws = S.imms.filter(i => i.state === 'withdrawn').map(im => ({ kind: 'i', im, motive: im.motive || 'law', w: 1 }));
  ws.push({ kind: 'o', motive: 'law', w: 0.5 });
  if (ws.length < 2 || !rng.chance(0.008)) return;
  const w = rng.wpick(ws, x => x.w), kind = rng.wpick(['hero', 'nation', 'faith'], k => ({ hero: 0.5, nation: 0.3, faith: 0.2 })[k]);
  if (kind === 'hero') revealHero(w, rng); else if (kind === 'nation') revealNation(w, rng); else revealFaith(w, rng);
}

const cool = x => G.S.year - (x.revealedAt ?? -1e9) >= COOL;
function revealHero(w, rng) {
  const S = G.S, cs = S.heroes.filter(h => canRevealTo(h, w.motive) && cool(h) && h.fame >= 1);
  if (!cs.length) return;
  const h = rng.wpick(cs, x => fit(w.motive, x.moral) * (w.im && S.nations[x.nation] && S.species[S.nations[x.nation].sp].origin.by === w.im.id ? 3 : 1) * (x.legend ? 2 : 1));
  const why = MOTIVES[w.motive].why;
  log('god', 2, `${J(tok(w), '이')} ${w.kind === 'o' ? '높은 곳에서' : '은거처에서'} 세상을 내려다보다 ${J(R.h(h), '에게')} 눈길을 멈추었다. ${why} 그의 꿈에 말을 건넸다.`.replace('에게에게', '에게'), { x: h.x, y: h.y },
    lastAbout(['h:' + h.id], 30) ?? null);
  const rev = S.chron.length - 1;
  if (revealOath(h, w.motive, w.kind === 'o' ? 'o' : 'i:' + w.im.id, rev, rng)) h.revealedAt = S.year;
}
function revealNation(w, rng) {
  const S = G.S, pol = POLICY_OF[w.motive];
  const cs = S.nations.filter(n => n.fallen == null && n.capital != null && n.policy !== pol && cool(n));
  if (!cs.length) return;
  const n = rng.wpick(cs, x => fit(w.motive, x.moral) * (w.im && S.species[x.sp].origin.by === w.im.id ? 3 : 1));
  log('civ', 2, `${J(tok(w), '이')} 세상을 내려다보다 ${J(R.n(n), '에')} 징조를 내렸다. ${MOTIVES[w.motive].why} 보낸 징조였다. ${J(R.n(n), '은')} 그 뜻에 매료되어 방침을 「${POLICY_NAME[pol]}」${josa(POLICY_NAME[pol], '로')} 돌렸다.`.replace('에에', '에'), null,
    lastAbout(['n:' + n.id], 30) ?? null);
  n.policy = pol; n.revealedAt = S.year; n.revealedBy = w.kind === 'o' ? 'o' : 'i:' + w.im.id;
}
function revealFaith(w, rng) {
  const S = G.S, cs = (S.faiths || []).filter(f => f.lost == null && cool(f) && S.nations.some(n => n.fallen == null && n.faith === f.id));
  if (!cs.length) return;
  const f = rng.wpick(cs, x => fit(w.motive, x.tenets) * (w.im && x.deity === w.im.id ? 5 : w.kind === 'o' && x.deity == null ? 3 : 1));
  const shift = TENET_OF[w.motive] || {};
  for (const [k, v] of Object.entries(shift)) f.tenets[k] = clamp((f.tenets[k] ?? 0) + v, -1, 1);
  f.revealedAt = S.year;
  (f.revealed ||= []).push({ y: S.year, by: w.kind === 'o' ? 'o' : 'i:' + w.im.id, motive: w.motive });
  log('myth', 2, `${J(tok(w), '이')} 세상을 내려다보다 ${J(f.name, '의')} 사제들의 꿈에 새 가르침을 내렸다. ${MOTIVES[w.motive].why} 내린 말이었고, 그들은 그것을 계시로 받아 적었다.`.replace('의의', '의'), null,
    lastAbout(['r:' + f.id], 30) ?? null);
}
