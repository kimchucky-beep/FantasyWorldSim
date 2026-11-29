// 연합·배신·기억 집계: node tools/alliance.js [씨앗] [년수]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { moralScore } from '../src/civ.js';
import { plain } from '../src/chron.js';
const seed = process.argv[2] || 'abc', years = +process.argv[3] || 2000;
newWorld(seed); while (G.S.era !== 'mortal') step();
for (let y = 1; y <= years; y++) for (let m = 0; m < 12; m++) step();
const S = G.S, c = re => S.chron.filter(e => re.test(e.text));
const ns = S.nations.filter(n => n.fallen == null);
const pair = (f) => { let k = 0; for (const n of ns) for (const a of n.allies) if (a > n.id && f(n, S.nations[a])) k++; return k; };
const G2 = n => moralScore(n.moral) >= -0.1, E = n => moralScore(n.moral) < -0.2;
console.log(seed, `연합 참전 ${c(/침공에 맞서,/).length} · 동맹 맹약 지킴 ${c(/맹약을 지켜/).length} · 외면 ${c(/외면했다/).length} · 빈틈 노림 ${c(/등 뒤를 쳤다/).length} · 배신 ${c(/동맹을 저버리고/).length} · 원한 전쟁 ${c(/원한을|선대가 당한/).length}`);
console.log(` 지금 동맹: 선-선 ${pair((a, b) => G2(a) && G2(b))} · 악-악 ${pair((a, b) => E(a) && E(b))} · 섞임 ${pair((a, b) => !(G2(a) && G2(b)) && !(E(a) && E(b)))} · 나라 ${ns.length} (선 ${ns.filter(G2).length} 악 ${ns.filter(E).length})`);
const mem = ns.flatMap(n => Object.entries(n.memory || {}).map(([k, v]) => [n, k, v])).sort((a, b) => Math.abs(b[2]) - Math.abs(a[2])).slice(0, 5);
for (const [n, k, v] of mem) console.log(` 기억: ${n.name} → ${k} ${v.toFixed(0)}`);
for (const e of [...c(/침공에 맞서,/).slice(-2), ...c(/등 뒤를 쳤다/).slice(-2), ...c(/원한을/).slice(-1)]) console.log('  ·', plain(e.text));
