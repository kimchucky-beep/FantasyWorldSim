// 모험의 씨앗: 지금 세계에서 찾아갈 만한 것들을 골라 보여 준다.
// 잃어버린 보물, 봉인된 불멸자, 이루어지지 않은 예언, 풀리지 않은 저주, 괴수의 소굴, 몬스터 세력, 폐허, 숨은 종족, 은자, 신비의 장소.
// 시뮬레이션을 바꾸지 않는다(읽기만 한다).
import { activeImmWounds } from './immwounds.js';
import { G, yearText } from './state.js';
import { plain, heroName, natName, spName, placeOf } from './chron.js';
import { josa } from './lang.js';
const Jx = (w, p) => w + josa(w, p);
import { DOMAIN } from './data.js';
import { boonSay, baneOf } from './treasure.js';
import { rankOf, alignText } from './hordes.js';

const P_ = () => G.P;
const at = rid => { const r = P_().regions[rid]; return r ? { x: r.x, y: r.y, region: rid } : null; };
const place = rid => plain(placeOf(rid));
const ago = y => { const d = G.S.year - y; return d <= 0 ? '올해' : `${d.toLocaleString('ko-KR')}년 전`; };
const itemLoc = it => it.holder.t === 'lost' ? it.holder.region : it.holder.t === 'site' ? G.S.sites[it.holder.id]?.region : null;

export const SEED_KINDS = {
  treasure: { icon: '◆', name: '잃어버린 보물' },
  sealed: { icon: '⛓', name: '봉인된 불멸자' },
  sanctum: { icon: '✧', name: '닿을 수 없는 은거처' },
  prophecy: { icon: '☾', name: '이루어지지 않은 예언' },
  curse: { icon: '✶', name: '풀리지 않은 저주' },
  lair: { icon: '▲', name: '괴수의 소굴' },
  sleeper: { icon: 'z', name: '잠든 괴수' },
  horde: { icon: '⚑', name: '몬스터 세력' },
  ruin: { icon: '⌂', name: '폐허' },
  hidden: { icon: '◌', name: '숨은 종족의 땅' },
  hermit: { icon: '▪', name: '은자' },
  dragon: { icon: '🐉', name: '드래곤의 둥지' },
  mystery: { icon: '✦', name: '신비의 장소' },
};

// 난이도 1~5, 흥미 점수(정렬용)
export function adventureSeeds({ limit = 40, near = null } = {}) {
  const S = G.S; if (!S || !G.P) return [];
  const out = [];
  const push = o => { if (o.loc) out.push(o); };
  // 잃어버린 보물: 숨긴 이의 이야기와 힘·대가
  for (const it of S.items || []) {
    if (it.destroyed != null || !(it.holder.t === 'lost' || it.holder.t === 'site')) continue;
    const rid = itemLoc(it); if (rid == null) continue;
    const by = it.hiddenBy != null ? S.heroes[it.hiddenBy] : null;
    const bane = baneOf(it);
    push({ kind: 'treasure', ref: 'q:' + it.id, title: `${it.name} (${it.kind})`, loc: at(rid),
      text: `${by ? `${Jx(heroName(by), '이')} 세상을 떠나기 전 숨겨 둔 보물. ` : it.holder.t === 'site' ? `${S.sites[it.holder.id].name}에 잠들어 있다. ` : `${place(rid)} 어딘가에 묻혀 잊혔다. `}${boonSay(it)}.${bane ? ` 그러나 ${bane.say}.` : ''} 지금까지 ${it.moves}번 손이 바뀌었다.`,
      where: place(rid), diff: Math.min(5, 1 + it.power + (it.holder.t === 'site' ? 1 : 0)), score: 20 + it.power * 10 + it.moves * 2 + (by ? 10 : 0), reward: `보물 「${it.name}」`, action: 'treasure' });
  }
  // 드래곤의 둥지
  for (const d of G.S.dragons || []) {
    if (!d.alive) continue;
    const ev = d.moral < -0.3, good = d.moral > 0.3;
    push({ kind: 'dragon', ref: 'd:' + d.id, title: `${d.name}, ${d.title}`, loc: at(d.lair), where: place(d.lair),
      text: `다른 세계에서 건너온 드래곤. ${ev ? `금은보화를 산처럼 쌓아 두고, 둘레의 몬스터들을 노예로 부린다 (습격 ${d.raids}번).` : good ? '먼저 사람을 해치지 않으며, 찾아가 말벗이 되면 보물이나 축복, 드래곤의 마법을 내어 주기도 한다.' : '제 영역만 지킨다. 함부로 들어가면 쫓겨나지만, 호의를 보이면 말벗이 되어 준다.'} 그가 아는 마법은 이 세계의 누구도 모르는 것이다.`,
      diff: 5, score: 70 + (ev ? 20 : 0) + Math.round(d.gold / 2000), reward: ev ? '금은보화와 둥지의 보물' : '드래곤의 마법, 보물, 축복', action: ev ? 'dragonslay' : 'dragon', target: 'd:' + d.id });
  }
  // 봉인된 불멸자·은거처
  for (const im of S.imms) {
    if (im.state === 'sealed') {
      const rid = im.home != null ? im.home : im.sanctum?.region; if (rid == null) continue;
      push({ kind: 'sealed', ref: 'i:' + im.id, title: `봉인된 ${im.name}`, loc: at(rid), where: place(rid),
        text: `${DOMAIN[im.domain].name}의 ${im.tier ? '권속' : '불멸자'}. 규칙을 어기고 세상을 지은 이의 손에 봉인되었다${im.sealed ? ` (${ago(im.sealed)})` : ''}. 상처 ${activeImmWounds(im).length}개를 안고 잠들어 있다. 봉인을 건드리는 자는 무엇을 깨우게 될까.`,
        diff: 5, score: 60 + activeImmWounds(im).length * 4, reward: '금지된 앎, 혹은 재앙', action: null });
    } else if (im.state === 'withdrawn' && im.sanctum) {
      push({ kind: 'sanctum', ref: 'i:' + im.id, title: `${im.name}의 ${im.sanctum.kind}`, loc: at(im.sanctum.region), where: place(im.sanctum.region),
        text: `${DOMAIN[im.domain].name}의 ${im.tier ? '권속' : '불멸자'} ${Jx(im.name, '이')} 물러난 곳. 시련을 모두 넘은 이만이 그와 말을 나눌 수 있다. 지금까지 ${(im.visitors || []).length}명이 닿았다.`,
        diff: im.tier ? 4 : 5, score: 30 + (im.tier ? 0 : 15) - (im.visitors || []).length * 3, reward: '불멸자와의 만남, 하늘 위의 이야기', action: 'pilgrim' });
    }
  }
  // 이루어지지 않은 예언
  for (const p of S.props) {
    if (p.fulfilled != null || p.failed != null) continue;
    const child = p.data.child != null ? S.heroes[p.data.child] : null;
    const b = p.data.beast != null ? S.beasts[p.data.beast] : null, c = p.data.curse != null ? S.curses[p.data.curse] : null;
    const rid = b ? b.region : c && c.target.t === 'region' ? c.target.id : child ? null : p.data.region;
    const loc = rid != null ? at(rid) : child ? { x: child.x, y: child.y } : null;
    push({ kind: 'prophecy', ref: 'p:' + p.id, title: '예언: ' + plain(p.text).slice(0, 28) + (plain(p.text).length > 28 ? '…' : ''), loc, where: rid != null ? place(rid) : child ? `${heroName(child)}의 곁` : '',
      text: `「${plain(p.text)}」 ${ago(p.year)}에 말해졌다.${child ? ` 예언의 아이 ${heroName(child)}${child.alive ? '는 아직 살아 있다' : '는 이미 세상에 없다'}.` : ''}`,
      diff: 4, score: 45, reward: '운명을 이루거나 바꾸는 일', action: b ? 'hunt' : c ? 'liftcurse' : null, target: b ? 'b:' + b.id : c ? 'c:' + c.id : null });
  }
  // 풀리지 않은 저주 (땅과 나라에 걸린 것)
  for (const c of S.curses) {
    if (!c.active || c.kind === 'bless') continue;
    const rid = c.target.t === 'region' ? c.target.id : c.target.t === 'nation' && S.nations[c.target.id]?.capital != null ? S.towns[S.nations[c.target.id].capital]?.region : null;
    if (rid == null) continue;
    push({ kind: 'curse', ref: 'c:' + c.id, title: c.name, loc: at(rid), where: place(rid), text: `「${plain(c.text)}」 ${ago(c.year)}부터 이어져 왔다. 힘 ${c.power}.`, diff: 1 + c.power, score: 20 + c.power * 8, reward: '저주를 푼 이의 이름', action: 'liftcurse', target: 'c:' + c.id });
  }
  // 괴수
  for (const b of S.beasts) {
    if (!b.alive) continue;
    const followers = (S.hordes || []).filter(h => h.gone == null && h.master && h.master.t === 'b' && h.master.id === b.id).length;
    if (b.dormant) push({ kind: 'sleeper', ref: 'b:' + b.id, title: b.name, loc: at(b.region), where: place(b.region), text: `${b.desc} 지금은 깊이 잠들어 있다. 깨우지 않는 편이 나을지도 모른다.`, diff: Math.min(5, Math.ceil(b.power / 8)), score: 10 + b.power, reward: '전설이 될 이름', action: null });
    else push({ kind: 'lair', ref: 'b:' + b.id, title: b.name, loc: at(b.region), where: place(b.region),
      text: `${b.desc} 지금까지 마을을 ${b.kills}번 덮쳤다.${followers ? ` 몬스터 무리 ${followers}개가 그것을 우두머리로 섬긴다.` : ''}`,
      diff: Math.min(5, Math.ceil(b.power / 7)), score: 15 + b.power + b.kills * 3 + followers * 8, reward: `「${Jx(b.title || b.kind, '을')} 벤 자」라는 별칭`, action: 'hunt', target: 'b:' + b.id });
  }
  // 몬스터 세력 (악한 것, 큰 것)
  for (const h of S.hordes || []) {
    if (h.gone != null || h.moral > -0.2 || h.size < 60) continue;
    push({ kind: 'horde', ref: 'w:' + h.id, title: `${h.name} ${h.kind} ${rankOf(h)}`, loc: at(h.region), where: place(h.region),
      text: `${alignText(h.moral)} ${h.kind} 무리(약 ${Math.round(h.size)})가 부락 ${h.camps.length}곳에 산다. 족장 ${h.chief}. 약탈 ${h.raids}번, 짓밟은 마을 ${h.razed}곳.${h.master ? ' 누군가를 주인으로 섬긴다.' : ''}`,
      diff: Math.min(5, 1 + Math.floor(h.size / 120)), score: 10 + h.size / 10 + h.raids * 2 + (h.master ? 15 : 0), reward: '이웃 나라들의 감사', action: null });
  }
  // 폐허: 내력이 있는 곳
  for (const t of S.towns) {
    if (t.ruined == null || t.rebuiltAs != null || G.townAtRegion[t.region] != null) continue;
    const n = S.nations[t.lastNation ?? t.nation];
    if (!t.ruinWhy && t.pop < 1) { /* 그래도 이름은 남는다 */ }
    push({ kind: 'ruin', ref: 't:' + t.id, title: `${t.name}의 폐허`, loc: at(t.region), where: place(t.region),
      text: `한때 ${n ? natName(n) : '사라진 나라'}의 도시였다. ${t.ruinWhy ? plain(t.ruinWhy) + '. ' : ''}${ago(t.ruined)}에 무너졌다.${t.meaning ? ` 이름의 뜻은 「${t.meaning}」.` : ''}`,
      diff: 2, score: 8 + Math.min(20, (S.year - t.ruined) / 100) + (t.ruinWhy ? 6 : 0), reward: '옛 나라의 흔적과 이야기', action: 'explore' });
  }
  // 숨은 종족
  for (const sp of S.species) {
    if (!sp.gone || sp.gone.way === 'depart' || sp.gone.found) continue;
    const rid = sp.gone.dest; if (rid == null) continue;
    push({ kind: 'hidden', ref: 's:' + sp.id, title: `「${sp.gone.name}」`, loc: at(rid), where: place(rid),
      text: `${Jx(spName(sp), '이')} ${sp.gone.way === 'under' ? '땅속으로 내려가 문을 닫은' : '세상을 피해 숨어든'} 곳. ${ago(sp.gone.year)}의 일이다.${sp.gone.meaning ? ` 그 이름은 「${sp.gone.meaning}」${josa(sp.gone.meaning, '을')} 뜻한다.` : ''}`,
      diff: 4, score: 40, reward: '잊힌 종족과의 만남', action: 'explore' });
  }
  // 은자
  for (const h of S.heroes) {
    if (h.away !== 'hermit' || h.hermitRegion == null) continue;
    push({ kind: 'hermit', ref: 'h:' + h.id, title: `은자 ${heroName(h)}`, loc: at(h.hermitRegion), where: place(h.hermitRegion), text: `모든 것을 내려놓고 숨어 사는 이. 찾아온 이는 지금까지 ${h.visitors || 0}명.`, diff: 2, score: 15 + Math.min(20, h.fame || 0), reward: '오래된 지혜', action: 'hermit' });
  }
  // 신비의 장소 (효과가 강한 것)
  for (const s of S.sites) {
    if (!s.mystery) continue;
    push({ kind: 'mystery', ref: 'x:' + s.id, title: s.name ? `${s.kind} 「${s.name}」` : s.kind, loc: at(s.region), where: place(s.region), text: `${s.imm != null ? Jx(S.imms[s.imm].name, '이') + ' 세운 곳. ' : ''}${s.spells.length ? `마법 ${s.spells.length}가지가 깃들어 있다.` : ''}`, diff: 1, score: 10 + s.spells.length * 4, reward: s.spells.length ? '마법을 배울 기회' : '경이', action: s.spells.length ? 'learn' : 'explore' });
  }
  // 가까운 것 먼저(주어졌으면), 아니면 흥미 순
  for (const o of out) {
    if (o.kind === 'horde') { o.action = 'horde'; o.target = o.ref; }
    else if (o.kind === 'hermit') { o.action = 'hermit'; o.target = o.ref; }
    else if (o.kind === 'mystery' || o.kind === 'ruin' || o.kind === 'hidden' || !o.action) { o.action = 'travel'; o.target = 'g:' + o.loc.region; }
  }
  if (near) for (const o of out) o.dist = Math.hypot(o.loc.x - near.x, o.loc.y - near.y);
  const sorted = out.sort((a, b) => near ? (a.dist - b.dist) : (b.score - a.score));
  // 한 종류가 판을 다 차지하지 않게 고루 섞는다
  const per = {}, res = [];
  for (const o of sorted) { per[o.kind] = (per[o.kind] || 0) + 1; if (per[o.kind] <= (near ? 6 : 5)) res.push(o); if (res.length >= limit) break; }
  return res;
}

// 한 사람이 들을 법한 소문: 가까운 씨앗을 사람들의 말로
export function rumorsNear(x, y, n = 4) {
  const seeds = adventureSeeds({ limit: 30, near: { x, y } });
  const lines = { treasure: s => `「${s.where} 어딘가에 ${Jx(s.title.split(' (')[0], '이')} 묻혀 있다더군.」`, dragon: s => `「${s.where} 하늘에 그림자가 진다 싶으면 엎드리시오. 드래곤이오.」`, sealed: s => `「${s.where}에는 가지 마시오. 무언가가 봉인되어 있다 하오.」`, sanctum: s => `「${s.where} 너머에 불멸자가 산다는 말이 있소.」`, prophecy: s => `「옛 예언이 아직 이루어지지 않았다지. ${s.title.replace('예언: ', '')}」`, curse: s => `「${s.where}에 걸린 저주 때문에 다들 시름이오.」`, lair: s => `「${Jx(s.title, '이')} ${s.where}에 산다오. 지난번에도 마을이 당했지.」`, sleeper: s => `「${s.where} 깊은 곳에 무언가 잠들어 있다고들 하오.」`, horde: s => `「${s.where}의 ${s.title.split(' ').slice(1, -1).join(' ')} 놈들이 요즘 부쩍 설치오.」`, ruin: s => `「${s.title} 말이오? 밤이면 불빛이 보인다는 소문이 있소.」`, hidden: s => `「${s.where} 산 밑에 닫힌 돌문이 있다는 걸 아시오?」`, hermit: s => `「${s.where}에 숨어 사는 현자가 있다오.」`, mystery: s => `「${Jx(s.title, '을')} 본 적 있소? 평생 잊지 못할 거요.」` };
  return seeds.slice(0, n * 2).filter((s, i, a) => a.findIndex(o => o.kind === s.kind) === i).slice(0, n).map(s => ({ ...s, rumor: lines[s.kind](s) }));
}
