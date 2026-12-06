// 시대 자료 내보내기: 게임 제작용 JSON과 사람이 읽는 설정집 HTML
import { activeImmWounds, healedImmWounds } from './immwounds.js';
import { G, yearText } from './state.js';
import { KINDS as KINDS_H } from './hordes.js';
import { goalText } from './goals.js';
import { DRAGON_KINDS, dragonPower, dragonAge, BONDS, bondLabel } from './dragons.js';
import { plain, spName, natName, heroName, featName, featLabel, skyName, placeOf } from './chron.js';
import { GOV, TECH, EFFECTS, ROLES, techTier, eraName, DOMAIN } from './data.js';
import { BIOMES, W, H } from './planet.js';
import { moralLabel, moralDetail, milPower } from './civ.js';
import { archOf, describeArch } from './races.js';
import { siteDesc, siteInfo } from './mysteries.js';
import { boonSay, baneOf } from './treasure.js';
import { portrait } from './quotes.js';
import { speciesHue } from './render.js';
import { STYLES } from './lang.js';
import { emblemOf, emblemSVG, prefetchEmblems, emblemCreditAuthors } from './emblem.js';

const S_ = () => G.S;
const P_ = () => G.P;
const alive = (from, to, born, end) => born <= to && (end == null || end >= from);
const T = s => plain(s || '');
const yr = y => y == null ? null : (S_().mortalStart != null && y >= S_().mortalStart ? y - S_().mortalStart + 1 : null);

// ── 시대의 범위와 그 무렵의 모습 ──
export function rangeOf(age) {
  const S = S_();
  if (!age) return { name: '지성의 시대 전체', start: S.mortalStart, end: S.year, why: '', snapStart: null, snapEnd: null };
  return { name: age.name, start: age.start, end: age.end ?? S.year, why: age.why, snapStart: age.snapStart, snapEnd: age.snapEnd || (age.end == null ? null : null) };
}

export function buildData(age) {
  const S = S_(), P = P_(), r = rangeOf(age), A = r.start, B = r.end;
  const snap = r.snapEnd || (age && age.end == null ? null : r.snapEnd);
  const liveSnap = snap || { year: S.year, nations: S.nations.filter(n => n.fallen == null).map(n => ({ id: n.id, towns: n.towns.slice(), ruler: n.ruler, gov: n.gov, tech: n.tech.slice(), wars: n.wars.slice(), allies: n.allies.slice(), faith: n.faith, capital: n.capital, moral: { ...n.moral }, pop: Math.round(n.pop) })), towns: Object.fromEntries(S.towns.filter(t => t.ruined == null).map(t => [t.id, Math.round(t.pop)])) };
  const snapOf = new Map(liveSnap.nations.map(x => [x.id, x]));
  const nations = S.nations.filter(n => alive(A, B, n.founded, n.fallen)).map(n => {
    const sn = snapOf.get(n.id);
    const ruler = S.heroes[sn ? sn.ruler : n.ruler];
    const tech = sn ? sn.tech : n.tech;
    return {
      id: n.id, name: n.name, title: natName(n), meaning: n.meaning, government: GOV[sn ? sn.gov : n.gov].name, species: spName(S.species[n.sp]), speciesId: n.sp, emblem: emblemOf(n),
      founded: yr(n.founded), fallen: yr(n.fallen), color: `hsl(${Math.round(n.hue)},60%,52%)`,
      capital: S.towns[sn ? sn.capital : n.capital]?.name || null, towns: (sn ? sn.towns : n.towns).map(id => S.towns[id].name), population: sn ? sn.pop : Math.round(n.pop),
      ruler: ruler ? { id: ruler.id, name: heroName(ruler), title: GOV[sn ? sn.gov : n.gov].ruler } : null,
      techEra: eraName(Math.max(-1, ...tech.map(k => TECH[k] ? TECH[k].tier : -1))), techs: tech.map(k => TECH[k]?.name).filter(Boolean),
      moral: { label: moralLabel(sn ? sn.moral : n.moral), detail: moralDetail(sn ? sn.moral : n.moral), ...(sn ? sn.moral : n.moral) },
      faith: (sn ? sn.faith : n.faith) != null ? S.faiths[sn ? sn.faith : n.faith].name : null,
      wars: (sn ? sn.wars : n.wars).map(id => S.nations[id].name), allies: (sn ? sn.allies : n.allies).map(id => S.nations[id].name),
      language: S.langs[n.lang]?.name || null, spells: n.spells.map(id => S.spells[id].name),
    };
  });
  const towns = S.towns.filter(t => alive(A, B, t.founded, t.ruined)).map(t => ({
    id: t.id, name: t.name, meaning: t.meaning, x: +t.x.toFixed(1), y: +t.y.toFixed(1), lon: +((t.x / W) * 360 - 180).toFixed(2), lat: +(90 - (t.y / H) * 180).toFixed(2),
    nation: S.nations[(liveSnap.nations.find(x => x.towns.includes(t.id)) || {}).id ?? t.nation]?.name, species: spName(S.species[t.sp]),
    population: liveSnap.towns[t.id] ?? Math.round(t.pop), founded: yr(t.founded), ruined: yr(t.ruined), ruinCause: t.ruinWhy ? T(t.ruinWhy) : null,
    biome: BIOMES[P.regions[t.region].biome].name, place: T(featName(P.regions[t.region].feats.find(f => featName(f))) || ''),
  }));
  // 지나간 시대의 자료에는, 그때의 값을 알 수 없는 것(명성·마법·보물·용과의 인연·일행·불멸자의 인연)을 지금 값으로 내보내지 않고 비운다
  const past = !!(age && age.end != null);
  const hsnap = past && snap && snap.heroes ? snap.heroes : null;   // 시대가 끝날 때 적어 둔 값(옛 저장에는 없다)
  const heroes = S.heroes.filter(h => alive(A, B, h.born, h.died ?? h.awayYear) && (h.fame >= 3 || h.role === 'ruler')).sort((a, b) => b.fame - a.fame).slice(0, 150).map(h => ({
    id: h.id, name: h.name, epithet: h.epithet, meaning: h.meaning, family: h.family, species: spName(S.species[h.sp]), nation: S.nations[h.nation]?.name, role: ROLES[h.role] || h.role,
    born: yr(h.born), died: h.died != null && h.died <= B ? yr(h.died) : null,
    // 이 시대가 끝난 뒤에 죽거나 떠난 일은 그때까지 아무도 모르는 일이다
    fate: h.died != null ? (h.died <= B && h.cause ? T(h.cause) : null) : h.away && h.awayYear != null && h.awayYear <= B ? { depart: '세상 끝으로 떠남', under: '땅속으로', hermit: '은둔' }[h.away] : null,
    ageless: h.lifespan === Infinity, demigodOf: h.demigod != null ? S.imms[h.demigod].name : null, darkLord: h.darkLord != null,
    goal: h.goal && h.goal.since <= B ? { kind: h.goal.kind, oath: plain(goalText(h.goal)), state: h.goal.end != null && h.goal.end > B ? 'open' : h.goal.state } : null, legend: past ? (hsnap?.[h.id] ? hsnap[h.id].legend : null) : !!h.legend, dragonBond: past ? (hsnap?.[h.id]?.dragonBond ? { kind: bondLabel(hsnap[h.id].dragonBond.kind, hsnap[h.id].dragonBond.state), dragon: S.dragons[hsnap[h.id].dragonBond.d]?.name } : null) : h.dragonBond ? { kind: bondLabel(h.dragonBond.kind, h.dragonBond.state), dragon: S.dragons[h.dragonBond.d]?.name } : null, party: past ? (hsnap?.[h.id] ? hsnap[h.id].party.map(i => S.heroes[i]?.name).filter(Boolean) : null) : (h.party || []).map(i => S.heroes[i]?.name).filter(Boolean), companionOf: past ? (hsnap?.[h.id]?.companionOf != null ? S.heroes[hsnap[h.id].companionOf]?.name : null) : h.companionOf != null ? S.heroes[h.companionOf]?.name : h.exParty != null ? S.heroes[h.exParty]?.name : null,
    stats: { 힘: h.stats.str, 지혜: h.stats.wis, 마력: h.stats.mag, 매력: h.stats.cha, 야망: h.stats.amb }, traits: h.traits, moral: { label: moralLabel(h.moral), detail: moralDetail(h.moral), ...h.moral },
    portrait: T(portrait(h)), spells: past ? (hsnap?.[h.id] ? hsnap[h.id].spells.map(id => S.spells[id]?.name).filter(Boolean) : null) : h.spells.map(id => S.spells[id].name), items: past ? (hsnap?.[h.id] ? hsnap[h.id].items.map(id => S.items[id]?.name).filter(Boolean) : null) : (S.items || []).filter(it => it.holder.t === 'h' && it.holder.id === h.id).map(it => it.name), fame: past ? (hsnap?.[h.id] ? hsnap[h.id].fame : null) : Math.round(h.fame),
    deeds: (G.idx['h:' + h.id] || []).map(k => S.chron[k]).filter(e => e.y >= A && e.y <= B && e.imp >= 2).map(e => ({ year: yr(e.y), text: T(e.text) })),
  }));
  const races = S.species.filter(s => s.sentient && alive(A, B, s.sapient ?? s.born, s.gone?.year ?? s.extinct)).map(s => {
    const a = archOf(s);
    return { id: s.id, name: spName(s), form: s.form, description: s.desc, archetype: a.name, temperament: describeArch(s), customs: s.customs || [], ageless: !!s.ageless, lifespan: s.lifespan === Infinity ? null : s.lifespan, magicAptitude: +s.magic.toFixed(2), size: +s.size.toFixed(2), origin: s.origin.type, creator: s.origin.by != null ? S.imms[s.origin.by]?.name : null, language: S.langs[s.lang] ? { name: S.langs[s.lang].name, style: STYLES[S.langs[s.lang].style]?.name } : null, gone: s.gone ? { way: s.gone.way, year: yr(s.gone.year), place: s.gone.name } : null };
  });
  const wildlife = S.species.filter(s => !s.sentient && alive(A, B, s.born, s.extinct) && (s.wonder || s.notable || s.names.length)).slice(0, 120).map(s => ({ id: s.id, name: spName(s), label: s.label, description: s.desc, wonder: !!s.wonder, diet: s.diet, habitat: s.habitat, ageless: !!s.ageless }));
  // 불멸자의 상태가 바뀐 해가 이 시대의 끝보다 뒤라면, 그때는 아직 세상을 거닐고 있었다(그 사이의 여러 번 바뀜은 가리지 못한다)
  const stateAt = i => { const y = { withdrawn: i.withdrew, sealed: i.sealed, slain: i.slain, active: i.emerged }[i.state]; return y != null && y > B ? 'active' : i.state; };
  const immortals = S.imms.filter(i => i.state !== 'waiting').map(i => ({ id: i.id, name: i.name, title: i.title, domain: DOMAIN[i.domain].name, tier: i.tier ? '권속' : '불멸자', lord: i.lord != null ? S.imms[i.lord].name : null, temper: i.temper, state: stateAt(i), power: +i.power.toFixed(1), wounds: activeImmWounds(i, B).map(w => w.what || w), healedWounds: healedImmWounds(i, B).map(w => ({ what: w.what, healed: yearText(w.healed) })), sanctum: i.sanctum ? i.sanctum.kind : null, bonds: past ? (snap?.immBonds?.[i.id] ? Object.entries(snap.immBonds[i.id]).map(([id, b]) => ({ with: S.imms[id].name, bond: b })) : null) : Object.entries(i.bonds).map(([id, b]) => ({ with: S.imms[id].name, bond: b })), faiths: (S.faiths || []).filter(f => f.deity === i.id).map(f => f.name) }));
  const beasts = S.beasts.filter(b => alive(A, B, b.born, b.died)).slice(0, 120).map(b => ({ id: b.id, name: b.name, kind: b.kind || b.title, description: b.desc, power: +b.power.toFixed(1), habitat: b.habitat, dormant: !!b.dormant, x: +b.x.toFixed(1), y: +b.y.toFixed(1), slainBy: b.killer != null ? heroName(S.heroes[b.killer]) : null }));
  const dragons = (S.dragons || []).filter(d => d.arrived <= B && (d.died == null || d.died >= A)).map(d => ({ id: d.id, name: d.name, title: d.title, element: DRAGON_KINDS[d.from].name, fromAnotherWorld: true, oppositeImmortal: S.imms[d.opp]?.name || null, look: DRAGON_KINDS[d.from].look, breath: DRAGON_KINDS[d.from].breath, arrived: yr(d.arrived), age: dragonAge(d), lifespan: '4,000~7,000년 사이. 미리 알 수 없다', power: Math.round(dragonPower(d)), alignment: d.moral < -0.3 ? '사악함' : d.moral > 0.3 ? '선함' : '제 길을 감', lair: T(placeOf(d.lair)), gold: Math.round(d.gold), dragonMagic: d.spells.map(i => S.spells[i].name), raids: d.raids, guardianOf: d.guardOf != null ? natName(S.nations[d.guardOf]) : null, alive: d.alive, cause: d.cause ? T(d.cause) : null }));
  const hordes = (S.hordes || []).filter(h => alive(A, B, h.born, h.gone)).slice(0, 150).map(h => ({ id: h.id, name: `${h.name} ${h.kind}`, kind: h.kind, chief: h.chief, size: Math.round(h.size), camps: h.camps.length, alignment: +h.moral.toFixed(2), description: KINDS_H.find(k => k.n === h.kind)?.desc, master: h.master ? (h.master.t === 'i' ? S.imms[h.master.id].name : h.master.t === 'b' ? S.beasts[h.master.id].name : natName(S.nations[h.master.id])) : null, friendNation: h.friend != null ? natName(S.nations[h.friend]) : null, x: +h.x.toFixed(1), y: +h.y.toFixed(1), history: h.deeds.map(d => ({ year: yr(d.y), text: d.text })) }));
  const items = (S.items || []).filter(it => it.year <= B && (it.destroyed == null || it.destroyed >= A)).map(it => ({ id: it.id, name: it.name, native: it.native, kind: it.kind, effect: boonSay(it), drawback: baneOf(it) ? baneOf(it).say : null, power: it.power, maker: it.maker.t === 'o' ? S.creator.name : it.maker.t === 'i' ? S.imms[it.maker.id].name : it.maker.t === 'd' ? S.dragons[it.maker.id]?.name : it.maker.t === 'b' ? S.beasts[it.maker.id]?.name : heroName(S.heroes[it.maker.id]), madeYear: yr(it.year), holderNow: it.holder.t, history: (G.idx['q:' + it.id] || []).map(k => S.chron[k]).filter(e => e.y <= B).map(e => ({ year: yr(e.y), text: T(e.text) })) }));
  const sites = S.sites.map(s => ({ id: s.id, name: s.name, kind: s.kind, type: s.sanctum ? '은거처' : s.mystery ? '신비' : '성소', description: siteDesc(s), effect: siteInfo(s)?.text || null, spells: s.spells.map(id => ({ name: S.spells[id].name, effect: EFFECTS[S.spells[id].effect], power: S.spells[id].power })), x: +s.x.toFixed(1), y: +s.y.toFixed(1), owner: s.imm != null ? S.imms[s.imm].name : S.creator.name }));
  const mysticals = S.curses.filter(c => c.year <= B && (c.active || (c.lifted ?? 0) >= A)).map(c => ({ name: c.name, kind: c.kind === 'bless' ? '축복' : '저주', text: T(c.text), power: c.power, year: yr(c.year), lifted: yr(c.lifted) }));
  const prophecies = S.props.filter(p => p.year <= B && (p.fulfilled == null && p.failed == null || (p.fulfilled ?? p.failed) >= A)).map(p => ({ text: T(p.text), year: yr(p.year), fulfilled: yr(p.fulfilled), failed: yr(p.failed) }));
  const events = S.chron.filter(e => e.y >= A && e.y <= B && e.imp >= 2).map(e => ({ year: yr(e.y), month: e.m + 1, category: e.cat, importance: e.imp, text: T(e.text), x: e.x ?? null, y: e.yy ?? null }));
  const sagas = (S.sagas || []).filter(s => s.year >= A && s.year <= B).map(s => ({ title: s.title, kind: s.kind, subtitle: s.subtitle, text: s.paras.map(T) }));
  const places = P.features.filter(f => featName(f.id)).map(f => ({ id: f.id, type: f.type, name: T(featName(f.id)), x: +f.x.toFixed(1), y: +f.y.toFixed(1), names: (S.fnames[f.id] || []).map(n => ({ name: n.name, meaning: n.meaning, language: S.langs[n.lang]?.name })) }));
  const lexicon = {};
  for (const L of S.langs) { if (!L || !L.lexL) continue; const pairs = Object.entries(L.lexL).slice(0, 60).map(([k, v]) => ({ 뜻: k, 소리: v, 한글: L.lex[k] })); if (pairs.length) lexicon[L.name || ('말 ' + L.id)] = { style: STYLES[L.style]?.name, words: pairs }; }
  const seasons = S.ages ? S.ages.filter(a => a.start <= B && (a.end ?? S.year) >= A).map(a => ({ name: a.name, start: yr(a.start), end: a.end ? yr(a.end) : null, why: T(a.why) })) : [];
  return {
    caveat: age && age.end != null ? '시대가 끝난 뒤에 일어난 일은 영웅의 죽음·떠남·맹세 결과와 불멸자의 마지막 상태 변화까지만 걸렀다. 명성·마법·지닌 보물·용과의 인연·일행·불멸자의 인연은 그 시대가 끝날 때 적어 둔 값이고, 그때 적어 두지 않은 인물(시대 도중에 죽은 이 등)이나 옛 저장은 비워 두었다(null). 주요 인물은 지금의 명성으로 골랐다.' : null,
    format: 'newworld-age-export', version: 1, world: { name: S.worldName?.name || null, meaning: S.worldName?.meaning || null, seed: S.seed, creator: S.creator?.name, rules: S.creator?.rules, sky: { suns: S.sky.suns.map(b => ({ desc: b.desc, name: T(skyName(b.key)) })), moons: S.sky.moons.map(b => ({ desc: b.desc, name: T(skyName(b.key)), period: b.period })) }, mapSize: { w: W, h: H, note: 'x,y는 1024×512 격자 좌표. 동서로 이어진 구면을 펼친 지도' } },
    age: { name: r.name, start: yr(A), end: yr(B), why: T(r.why), ages: seasons },
    nations, towns, heroes, races, wildlife, immortals, beasts, dragons, monsterHordes: hordes, items, sites, blessingsAndCurses: mysticals, prophecies, places, events, sagas, lexicon,
  };
}

// ── 그 시대 끝 무렵의 정치 지도 그림 ──
export function ageMapPNG(map, data) {
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 800;
  const ctx = cv.getContext('2d');
  ctx.drawImage(map.base, 0, 0, 1600, 800);
  const sx = 1600 / W, sy = 800 / H, S = S_();
  const hueOf = new Map(S.nations.map(n => [n.name, n.hue]));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of data.towns) {
    if (t.ruined != null && t.ruined < (data.age.end ?? 1e9)) continue;
    const h = hueOf.get(t.nation) ?? 0;
    ctx.fillStyle = `hsl(${h},75%,58%)`; ctx.strokeStyle = '#111'; ctx.lineWidth = 1;
    const r = 2 + Math.min(4, Math.log10(Math.max(10, t.population)) - 1);
    ctx.beginPath(); ctx.arc(t.x * sx, t.y * sy, r, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.font = '600 13px "Noto Serif KR", serif';
  for (const n of data.nations) {
    if (n.fallen != null && n.fallen < data.age.end) continue;
    const ts = data.towns.filter(t => t.nation === n.name && t.ruined == null); if (ts.length < 2) continue;
    const x = ts.reduce((a, t) => a + t.x, 0) / ts.length, y = ts.reduce((a, t) => a + t.y, 0) / ts.length;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3; ctx.strokeText(n.title, x * sx, y * sy); ctx.fillStyle = `hsl(${hueOf.get(n.name)},80%,85%)`; ctx.fillText(n.title, x * sx, y * sy);
  }
  ctx.font = 'italic 12px serif';
  for (const p of data.places.filter(p => p.type === 'continent' || p.type === 'ocean')) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3; ctx.strokeText(p.name, p.x * sx, p.y * sy); ctx.fillStyle = 'rgba(230,240,255,0.85)'; ctx.fillText(p.name, p.x * sx, p.y * sy); }
  return cv.toDataURL('image/jpeg', 0.85);
}

// ── 설정집 HTML ──
export function settingBook(data, mapPng) {
  const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const Y = y => y == null ? '' : `지성력 ${y}년`;
  const sec = (title, body) => body ? `<section><h2>${title}</h2>${body}</section>` : '';
  const w = data.world, a = data.age;
  const nations = data.nations.filter(n => n.towns.length || n.fallen == null).sort((x, y) => y.towns.length - x.towns.length).map(n => `<div class="card"><span style="float:right">${emblemSVG(G.S.nations[n.id],68)}</span><h3>${esc(n.title)} <small>${esc(n.meaning)}</small></h3><p>${esc(n.species)}의 나라 · 수도 ${esc(n.capital)} · 도시 ${n.towns.length} · 인구 ${n.population.toLocaleString()} · ${esc(n.techEra)}</p><p>군주: ${esc(n.ruler?.title)} ${esc(n.ruler?.name)} · 성향: ${esc(n.moral.label)}${n.moral.detail ? ` (${esc(n.moral.detail)})` : ''} · 신앙: ${esc(n.faith || '없음')}</p>${n.wars.length ? `<p>전쟁 중: ${n.wars.map(esc).join(', ')}</p>` : ''}${n.allies.length ? `<p>동맹: ${n.allies.map(esc).join(', ')}</p>` : ''}<p class="muted">${Y(n.founded)} 세움${n.fallen ? ` · ${Y(n.fallen)} 무너짐` : ''}</p></div>`).join('');
  const heroes = data.heroes.slice(0, 60).map(h => `<div class="card"><h3>${esc(h.name)}${h.epithet ? `, ${esc(h.epithet)}` : ''}</h3><p>${esc(h.species)} · ${esc(h.nation)} · ${esc(h.role)} · ${h.traits.map(esc).join(', ')} · ${esc(h.moral.label)}</p><p>${esc(h.portrait)}</p><p class="muted">${Y(h.born)} 태어남${h.died ? ` · ${Y(h.died)} ${esc(h.fate || '')}` : h.fate ? ` · ${esc(h.fate)}` : ''}</p>${h.deeds.length ? `<ul>${h.deeds.slice(0, 8).map(d => `<li>${Y(d.year)} — ${esc(d.text)}</li>`).join('')}</ul>` : ''}</div>`).join('');
  const races = data.races.map(r => `<div class="card"><h3>${esc(r.name)} <small>${esc(r.archetype)}</small></h3><p>${esc(r.form || '')}. ${esc(r.description || '')}</p><p>${esc(r.temperament)}</p><p class="muted">풍습: ${r.customs.map(esc).join(' · ')}${r.ageless ? ' · 늙지 않음' : ''}${r.language ? ` · 말: ${esc(r.language.name)}(${esc(r.language.style)})` : ''}</p></div>`).join('');
  const imms = data.immortals.map(i => `<li><b>${esc(i.name)}</b> — ${esc(i.title || '')} (${esc(i.domain)}의 ${esc(i.tier)}${i.lord ? `, ${esc(i.lord)}의 권속` : ''}) · ${esc(i.state)}${i.wounds.length ? ` · 아물지 않은 상처: ${i.wounds.map(esc).join(', ')}` : ''}${i.healedWounds?.length ? ` · 아문 상처: ${i.healedWounds.map(w => esc(w.what) + ' (' + esc(w.healed) + ')').join(', ')}` : ''}</li>`).join('');
  const sites = data.sites.map(s => `<li><b>${esc(s.kind)} 「${esc(s.name)}」</b> (${esc(s.type)}) — ${esc(s.description)}${s.effect ? ` <i>${esc(s.effect)}.</i>` : ''}${s.spells.length ? ` 마법: ${s.spells.map(x => esc(x.name)).join(', ')}` : ''}</li>`).join('');
  const items = data.items.map(it => `<li><b>${esc(it.name)}</b> (${esc(it.native)}, ${esc(it.kind)}, 힘 ${it.power}) — ${esc(it.effect)}. 만든 이: ${esc(it.maker)}</li>`).join('');
  const beasts = data.beasts.slice(0, 50).map(b => `<li><b>${esc(b.name)}</b> — ${esc(b.description)}${b.slainBy ? ` <i>(${esc(b.slainBy)}에게 쓰러짐)</i>` : ''}</li>`).join('');
  const myst = data.blessingsAndCurses.map(c => `<li>${esc(c.kind)} <b>${esc(c.name)}</b> (힘 ${c.power}) — 「${esc(c.text)}」</li>`).join('') + data.prophecies.map(p => `<li>예언 — 「${esc(p.text)}」 ${p.fulfilled ? '(이루어짐)' : p.failed ? '(빗나감)' : ''}</li>`).join('');
  const events = data.events.map(e => `<li><span class="muted">${Y(e.year)}</span> ${esc(e.text)}</li>`).join('');
  const sagas = data.sagas.map(s => `<article><h3>『${esc(s.title)}』</h3><p class="muted">${esc(s.subtitle)}</p>${s.text.map(t => `<p>${esc(t)}</p>`).join('')}</article>`).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(a.name)} 설정집</title>
<style>:root{color-scheme:light dark}body{margin:0;background:#f4efe3;color:#2b2418;font-family:'Noto Serif KR',serif;line-height:1.8}main{max-width:900px;margin:0 auto;padding:32px 18px}h1{font-size:30px;margin:0}h2{border-bottom:2px solid #c9b78f;padding-bottom:4px;margin-top:40px}h3{margin:0 0 4px}h3 small{font-weight:400;color:#8a7a60;font-size:14px}.card{border:1px solid #d9caa6;border-radius:8px;padding:10px 14px;margin:10px 0;background:#faf6ec}.muted{color:#8a7a60;font-size:14px}img{width:100%;border-radius:8px;border:1px solid #c9b78f}li{margin:4px 0}article{margin:20px 0}@media(prefers-color-scheme:dark){body{background:#1b1914;color:#e9e1cf}.card{background:#24211a;border-color:#4a4232}.muted,h3 small{color:#a89a80}h2{border-color:#5a4a32}}</style></head><body><main>
<h1>${esc(a.name)}</h1><p class="muted">${esc(w.name || '이름 없는 행성')} · ${Y(a.start)} – ${a.end ? Y(a.end) : '지금'} · 씨앗 ${esc(w.seed)}</p><p>${esc(a.why)}</p>
${mapPng ? `<img src="${mapPng}" alt="이 시대 끝 무렵의 지도">` : ''}
${sec('세상', `<p>${esc(w.name || '이름 없는 행성')}${w.meaning ? ` — 뜻: ${esc(w.meaning)}` : ''}. 세상을 지은 이 ${esc(w.creator)}.</p><p>하늘: ${w.sky.suns.map(s => esc(s.name)).join(', ')} / 달: ${w.sky.moons.map(m => esc(m.name)).join(', ')}</p><ol>${(w.rules || []).map(r => `<li>${esc(r)}</li>`).join('')}</ol>${a.ages.length > 1 ? `<p class="muted">이 기간에 걸친 시대들: ${a.ages.map(x => esc(x.name)).join(' → ')}</p>` : ''}`)}
${sec('나라들', nations)}${sec('종족', races)}${sec('주요 인물', heroes)}${sec('불멸자와 권속', imms ? `<ul>${imms}</ul>` : '')}${sec('신비와 성소', sites ? `<ul>${sites}</ul>` : '')}${sec('보물', items ? `<ul>${items}</ul>` : '')}${sec('괴수', beasts ? `<ul>${beasts}</ul>` : '')}${sec('축복·저주·예언', myst ? `<ul>${myst}</ul>` : '')}${sec('연표', events ? `<ul>${events}</ul>` : '')}${sec('이 시대의 이야기', sagas)}
<p class="muted">Emblem icons made by ${esc(emblemCreditAuthors.join(', '))} · <a href="https://game-icons.net">Game-icons.net</a> · CC BY 3.0.</p>
<p class="muted">게임 제작용 자료는 함께 내려받은 JSON 파일에 들어 있습니다.</p></main></body></html>`;
}

export async function downloadAge(map, age) {
  const data = buildData(age);
  await prefetchEmblems(data.nations.map(n => G.S.nations[n.id]));
  const png = (() => { try { return ageMapPNG(map, data); } catch { return null; } })();
  const base = `${(data.world.name || '세계')}-${data.age.name}`.replace(/[\\/:*?"<>|\s]+/g, '_');
  const save = (text, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
  save(JSON.stringify(data, null, 1), base + '.json', 'application/json');
  setTimeout(() => save(settingBook(data, png), base + '_설정집.html', 'text/html'), 400);
  return data;
}
