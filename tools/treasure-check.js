// 보물의 잃어버림·파괴·상속과 새 효과 점검: node tools/treasure-check.js [씨앗] [년수]
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { boonOf } from '../src/treasure.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 600;
newWorld(seed); while (G.S.era !== 'mortal') step();
const start = G.S.chron.length;
for (let y = 0; y < years; y++) for (let m = 0; m < 12; m++) step();
const S = G.S, ev = S.chron.slice(start).map(e => e.text);
const n = re => ev.filter(t => re.test(t)).length;
const by = {}; for (const it of S.items || []) { const k = it.destroyed != null ? '파괴' : it.holder.t; by[k] = (by[k] || 0) + 1; }
console.log(seed, years + '년 보물', S.items.length, JSON.stringify(by));
console.log('주워 감', n(/주워 갔다/), '· 팔림·도난·분실', n(/상인에게|훔쳐 달아|잃어버렸다/), '· 나라에 거둠', n(/관리가 이를 거두어/), '· 동료가 나눔', n(/나누어 거두었다/), '· 자손이 이어받음', n(/가문의/), '· 몬스터가 쥠', n(/손에 떨어졌다/), '· 괴수 죽자 넘어감', n(/둥지에 쌓였던|쓸려 나가자|죽은 자리에/), '· 전투 중 부서짐', n(/싸우는 동안/), '· 홀로 쓰러져 잊힘', n(/홀로 쓰러진/));
const eff = {}; for (const it of S.items) { const b = boonOf(it); eff[it.boon] = (eff[it.boon] || 0) + 1; }
console.log('효과', JSON.stringify(eff));
const bad = S.items.filter(it => it.destroyed == null && !['n', 'h', 'site', 'lost', 'folk', 'b', 'w', 'd'].includes(it.holder.t));
console.log('이상한 소유자', bad.length);
const st = S.heroes.filter(h => h.itemStat && Object.keys(h.itemStat).length).length;
console.log('능력치를 얻은 영웅', st);
