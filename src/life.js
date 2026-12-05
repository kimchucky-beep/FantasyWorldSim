// 생물, 생태계, 진화
import { G } from './state.js';
import { log, R, J, placeOf, locR, spName, plain } from './chron.js';
import { BIOMES } from './planet.js';
import { josa } from './lang.js';
import { COLORS_ADJ } from './data.js';
import { regionFertMult, speciesGrowthMult } from './mystic.js';

const BODY = {
  'sea-producer': ['녹조', '해초', '산호 덤불', '떠다니는 알갱이', '바다 이끼'],
  'land-producer': ['이끼', '풀', '덤불', '나무', '거목', '버섯', '덩굴', '갈대', '가시 덤불', '꽃'],
  'sea-grazer': ['작은 물고기 떼', '조개', '해파리', '새우 떼', '바다소'],
  'sea-hunter': ['사냥 물고기', '바다뱀', '큰 이빨 물고기', '촉수 사냥꾼', '상어'],
  'sea-omni': ['게', '바다거북', '문어'],
  'amph-grazer': ['개구리', '물가 짐승', '도롱뇽'],
  'amph-hunter': ['악어', '물가 도마뱀', '물뱀'],
  'amph-omni': ['수달', '두꺼비'],
  'land-grazer': ['풀뜯이', '뿔 짐승', '등껍질 짐승', '긴목 짐승', '굴 토끼', '큰 벌레', '네발 짐승'],
  'land-hunter': ['송곳니 짐승', '도마뱀 사냥꾼', '발톱 짐승', '독거미', '큰 고양이', '늑대'],
  'land-omni': ['떠돌이 짐승', '원숭이', '곰', '멧돼지', '너구리', '두발 짐승'],
  'fly-grazer': ['씨앗새', '나비 떼', '벌 떼', '꿀새'],
  'fly-hunter': ['맹금', '박쥐', '잠자리 사냥꾼', '수리'],
  'fly-omni': ['까마귀', '앵무새', '갈매기'],
};
const DIET = { producer: '생산자', grazer: '초식', hunter: '육식', omni: '잡식' };
export { DIET };

const fit = (v, a, b, soft) => v < a ? Math.max(0, 1 - (a - v) / soft) : v > b ? Math.max(0, 1 - (v - b) / soft) : 1;

export function suit(sp, r) {
  if (sp.habitat === 'cave') return r.land && r.elev > 0.3 ? 1 : 0;
  if (sp.habitat === 'deep') return !r.land && r.elev < -0.3 ? 1 : 0;
  if (sp.habitat === 'sea') { if (r.land) return 0; }
  else if (sp.habitat === 'land') { if (!r.land) return 0; }
  else if (r.land && !r.coast) return 0;
  let s = fit(r.temp, sp.tmin, sp.tmax, 6);
  if (r.land) {
    s *= fit(r.precip, sp.pmin, sp.pmax, 0.15);
    if (sp.diet === 'producer') s *= Math.min(1, r.fert * 1.6 + 0.05);
  }
  return s;
}

function kindKey(sp) {
  const base = sp.habitat === 'cave' ? 'land' : sp.habitat === 'deep' ? 'sea' : sp.habitat;
  const h = sp.fly ? 'fly' : base;
  if (sp.diet === 'producer') return (base === 'sea' ? 'sea' : 'land') + '-producer';
  return `${h}-${sp.diet}`;
}

const FEAT = {
  animal: ['긴꼬리', '세눈', '뿔난', '가시등', '털북숭이', '날렵한', '굼뜬', '외뿔', '두꼬리', '큰귀', '넓적부리', '긴목', '얼룩꼬리', '갈기', '붉은볏', '긴이빨', '우는', '숨는', '춤추는', '굴 파는', '나무 타는', '헤엄치는', '눈 밝은', '줄무늬등', '흰배'],
  producer: ['가시', '넓은잎', '덩굴진', '향기로운', '쓴', '달콤한', '키 작은', '휘어진', '바늘잎', '솜털', '종 모양', '붉은잎', '밤에 피는', '물가', '바위틈', '열매 맺는', '은빛잎', '속 빈'],
  sea: ['투명한', '반짝이는', '긴수염', '납작한', '가시 돋친', '등지느러미 큰', '깊은물', '얕은물', '떼 지은', '빛 내는'],
};
const SIZE_WORDS = ['큰', '거대', '작은'];
// 겹치지 않는 이름: 숫자 대신 생김새 낱말이나 사는 땅 이름을 더한다
export function makeLabel(sp, rng) {
  const used = new Set(G.S.species.map(s => s.label));
  const group = sp.diet === 'producer' ? 'producer' : sp.habitat === 'sea' || sp.habitat === 'deep' ? 'sea' : 'animal';
  const sizeWord = b => (sp.diet === 'producer' || SIZE_WORDS.some(w => b.includes(w))) ? '' : sp.size > 0.82 ? '거대한 ' : sp.size < 0.06 ? '작은 ' : '';
  for (let t = 0; t < 80; t++) {
    const body = sp.body || rng.pick(BODY[kindKey(sp)]);
    let l = `${sizeWord(body)}${sp.color} ${body}`;
    if (t >= 4) l = `${rng.pick(FEAT[group])} ${l}`;
    if (t >= 40) l = `${rng.pick(FEAT[group])} ${l}`;
    if (!used.has(l)) { sp.feature = t >= 4 ? l.split(' ')[0] : null; sp.bodyPick = body; return l; }
    sp.color = rng.pick(COLORS_ADJ);
    if (t > 10 && !sp.fixedBody) sp.body = null;
  }
  // 그래도 겹치면 사는 땅의 이름을 붙인다
  const r = sp.home != null ? G.P.regions[sp.home] : null;
  const place = r ? (plain(placeOf(r.id)).replace(/^이름 없는 /, '') || BIOMES[r.biome].name) : '먼 땅';
  let l = `${place}의 ${sp.color} ${sp.body || '생물'}`;
  while (used.has(l)) l = `${rng.pick(FEAT[group])} ${l}`;
  return l;
}

// 창조주의 눈에 보이는 모습: 크기, 빛깔, 몸을 덮은 것, 먹이와 습성, 수명
const COVER = { 'sea-producer': ['물결에 흔들리는 가는 몸', '미끈한 잎'], 'land-producer': ['단단한 줄기', '부드러운 잎', '굵은 뿌리'], sea: ['미끈한 비늘', '반투명한 몸', '단단한 껍데기'], fly: ['가벼운 깃털', '얇은 날개막'], land: ['거친 털', '두꺼운 가죽', '단단한 비늘', '부드러운 털'], amph: ['축축한 피부', '물에 젖은 비늘'], cave: ['창백한 피부', '빛을 잃은 비늘'], deep: ['스스로 빛나는 몸', '물컹한 몸'] };
const PATTERN = { '줄무늬': '줄무늬가 진', '얼룩': '얼룩덜룩한', '점박이': '점이 박힌', '투명한': '속이 비치는', '빛나는': '은은히 빛나는' };
const colorPhrase = c => PATTERN[c] || (c.endsWith('빛') ? `${c}을 띤` : `${c} 빛을 띤`);
function sizePhrase(s) { return s < 0.03 ? '눈에 잘 띄지 않을 만큼 작고' : s < 0.1 ? '손바닥만 하고' : s < 0.25 ? '고양이만 하고' : s < 0.45 ? '사람만 하고' : s < 0.7 ? '말만 하고' : s < 0.88 ? '코끼리만 하고' : '언덕만큼 크고'; }
export function describeSpecies(sp, rng) {
  const hab = sp.fly ? 'fly' : sp.habitat;
  const cover = sp.diet === 'producer' ? rng.pick(COVER[sp.habitat === 'sea' ? 'sea-producer' : 'land-producer']) : rng.pick(COVER[hab] || COVER.land);
  const mid = (sp.tmin + sp.tmax) / 2;
  const clim = mid > 22 ? '더운 땅' : mid < 0 ? '얼어붙은 땅' : mid < 10 ? '서늘한 땅' : '온화한 땅';
  const where = { sea: '바다', land: clim, amph: '물가', cave: '빛이 들지 않는 동굴', deep: '빛이 닿지 않는 깊은 바다' }[sp.habitat] || clim;
  let s;
  if (sp.diet === 'producer') {
    const water = sp.habitat === 'sea' || /해초|녹조|산호|알갱이/.test(sp.body);
    const [kind, body] = water ? ['물속의 생명', '물결에 흔들리는 가는 몸'] : /나무|거목/.test(sp.body) ? ['나무', '단단한 줄기와 넓게 뻗은 가지'] : /이끼/.test(sp.body) ? ['이끼', '땅을 부드럽게 덮는 몸'] : /버섯/.test(sp.body) ? ['버섯', '축축한 갓'] : /덤불|가시/.test(sp.body) ? ['덤불', '빽빽하게 얽힌 가지'] : /덩굴/.test(sp.body) ? ['덩굴', '무엇이든 감고 오르는 줄기'] : /꽃/.test(sp.body) ? ['꽃', '여러 겹의 꽃잎'] : ['풀', '가늘고 긴 잎'];
    s = `${colorPhrase(sp.color)} ${kind}. ${body}${josa(body, '을')} 지녔고, ${where}에서 자란다.${/향기|달콤|열매/.test(sp.label) ? ' 짐승들이 그 냄새를 따라 모여든다.' : ''}${/가시|쓴/.test(sp.label) ? ' 짐승들은 그것을 피해 다닌다.' : ''}`;
  } else {
    const inSea = sp.habitat === 'sea' || sp.habitat === 'deep';
    const eat = { grazer: inSea ? rng.pick(['물속의 작은 것들을 걸러 먹으며', '해초를 뜯으며']) : rng.pick(['풀과 열매를 뜯으며', '이끼와 나뭇잎을 먹으며', '씨앗을 주워 먹으며']), hunter: rng.pick(['다른 짐승을 사냥하며', '숨어서 먹잇감을 기다리며', '무리 지어 사냥하며']), omni: rng.pick(['무엇이든 먹으며', '사냥도 하고 열매도 따 먹으며']) }[sp.diet];
    const life = rng.pick(sp.diet === 'hunter' ? ['홀로 다닌다', '밤에 움직인다', '짝과 함께 영역을 지킨다'] : ['무리를 지어 산다', '낮에 움직이고 밤에는 숨는다', '철마다 먼 길을 옮겨 다닌다', '조용히 홀로 산다']);
    s = `${sizePhrase(sp.size)}, ${PATTERN[sp.color] || sp.color} ${cover}${josa(cover, '로')} 덮여 있다.${sp.feature ? ` 이름처럼 「${sp.feature}」 생김새가 눈에 띈다.` : ''} ${where}에서 ${eat} ${life}.`;
  }
  if (sp.ageless) s += ' 늙지 않는다.';
  else if (sp.diet !== 'producer') s += sp.lifespan > 80 ? ` 수명이 길어 ${Math.round(sp.lifespan / 10) * 10}년 가까이 산다.` : sp.lifespan < 5 ? ' 몇 해 살지 못하고 빨리 대를 잇는다.' : '';
  return s;
}

export function deriveLifespan(sp, rng) {
  if (sp.ageless) return Infinity;
  let base;
  if (sp.diet === 'producer') base = sp.body && /나무|거목/.test(sp.body) ? 300 : 3;
  else if (sp.sentient) base = 35 + 160 * sp.size + 350 * sp.magic;
  else base = 2 + 70 * Math.pow(sp.size, 1.2) + 60 * sp.magic;
  return Math.max(1, Math.round(base * rng.range(0.7, 1.5)));
}

export function describe(sp) {
  const S = G.S;
  const hab = sp.fly ? '하늘을 나는' : { sea: '바다에 사는', land: '땅에 사는', amph: '물과 뭍을 오가는', cave: '땅속 동굴에 사는', deep: '깊은 바다 밑에 사는' }[sp.habitat];
  const diet = { producer: '햇빛과 흙에서 양분을 얻는', grazer: '풀과 열매를 먹는', hunter: '다른 짐승을 사냥하는', omni: '무엇이든 먹는' }[sp.diet];
  const mid = (sp.tmin + sp.tmax) / 2;
  const clim = mid > 22 ? '더운 곳을 좋아하는' : mid < 0 ? '추위에 강한' : mid < 10 ? '서늘한 곳에 사는' : '따뜻한 곳에 사는';
  let s = `${hab} ${clim} ${sp.sentient ? '지성 종족' : sp.diet === 'producer' ? '생물' : '짐승'}. ${diet}.`;
  if (sp.form) s = `${sp.form}. ` + s;
  return s;
}

export function makeSpecies(o, rng) {
  const S = G.S;
  const sp = Object.assign({
    id: S.species.length, names: [], habitat: 'land', diet: 'producer', fly: false, size: 0.3,
    tmin: 5, tmax: 25, pmin: 0.15, pmax: 1.3, intel: 0.05, magic: 0, ageless: false,
    origin: { type: 'natural' }, born: S.year, extinct: null, sentient: false, color: rng.pick(COLORS_ADJ),
    body: null, parent: null, home: null, total: 0, range: 0, notable: false,
  }, o);
  if (sp.body) sp.fixedBody = true;
  sp.label = makeLabel(sp, rng);
  if (!sp.body) sp.body = sp.bodyPick || sp.label.split(' ').slice(-1)[0];
  delete sp.bodyPick;
  sp.lifespan = deriveLifespan(sp, rng);
  sp.desc = describeSpecies(sp, rng);
  S.species.push(sp);
  return sp;
}

export function seedPop(sp, rid, n) { const p = G.S.pops[rid]; p[sp.id] = Math.max(p[sp.id] || 0, n); }

function townPressure(rid) {
  const t = G.townAtRegion && G.townAtRegion[rid];
  if (t == null) return 1;
  const town = G.S.towns[t];
  return 1 - Math.min(0.85, town.pop / 5000);
}

export function ecologyTick(dt) {
  const S = G.S, P = G.P, rng = G.rng, SP = S.species;
  const rate = 1 - Math.exp(-0.1 * dt);
  const dispP = 1 - Math.exp(-0.004 * dt);
  const totals = new Float64Array(SP.length), ranges = new Int32Array(SP.length);
  for (const r of P.regions) {
    const pops = S.pops[r.id];
    const keys = Object.keys(pops); if (!keys.length) continue;
    const fm = regionFertMult(r.id);
    let pw = 0, ps = 0, hw = 0, hs = 0, cw = 0, ow = 0;
    const w = {};
    for (const k of keys) {
      const s = SP[k]; const u = suit(s, r); const ww = u * u * u + 1e-4; w[k] = ww;
      if (s.diet === 'producer') { pw += ww; ps += pops[k]; }
      else if (s.diet === 'grazer') { hw += ww; hs += pops[k]; }
      else if (s.diet === 'hunter') cw += ww; else ow += ww;
    }
    const press = townPressure(r.id);
    const Kp = r.fert * 1000 * fm * (r.land ? 1 : 0.6);
    const Kh = ps * 0.12 * press, Kc = hs * 0.12 * press, Ko = (ps * 0.03 + hs * 0.04) * press;
    for (const k of keys) {
      const s = SP[k]; let K;
      if (s.diet === 'producer') K = Kp * Math.min(1, w[k] / pw) * Math.min(1, pw * 3);
      else {
        const tot = s.diet === 'grazer' ? Kh * w[k] / hw : s.diet === 'hunter' ? Kc * w[k] / cw : Ko * w[k] / ow;
        K = tot / (0.3 + 2 * s.size) * speciesGrowthMult(s.id);
      }
      if (w[k] < 0.002) K = 0;
      pops[k] += (K - pops[k]) * rate;
      if (pops[k] < 0.5) { delete pops[k]; continue; }
      totals[k] += pops[k]; ranges[k]++;
    }
    // 퍼져 나가기
    for (const k of Object.keys(pops)) {
      if (pops[k] < 5) continue;
      const s = SP[k];
      const mob = s.fly ? 3 : s.diet === 'producer' ? 0.7 : s.habitat === 'sea' ? 2 : 3;
      let nbs = s.habitat === 'sea' || s.habitat === 'deep' ? r.nbSea : s.habitat === 'land' || s.habitat === 'cave' ? r.nbLand : r.nb;
      if (!rng.chance(Math.min(1, dispP * mob * 3))) continue;
      const nb = rng.pick(nbs.length ? nbs : r.nb);
      let target = nb;
      if (r.land && (s.habitat === 'land' || s.habitat === 'amph') && r.hop2 && r.hop2.length && (s.fly || (s.diet === 'producer' && rng.chance(0.2)) || rng.chance(0.03))) {
        if (rng.chance(0.3)) target = rng.pick(r.hop2);
      }
      const tp = S.pops[target];
      if (tp[k] == null && suit(s, P.regions[target]) > 0.12) tp[k] = 1;
    }
  }
  for (const s of SP) {
    if (s.extinct != null || s.sentient) continue;
    s.total = totals[s.id]; s.range = ranges[s.id];
    if (s.range === 0 && S.year > s.born) {
      s.extinct = S.year;
      if (s.notable || s.names.length) log('life', s.origin.type === 'created' ? 2 : 1, `${J(R.s(s), '이')} 세상에서 사라졌다.`);
    }
  }
}

function regionsOf(spId) { const out = []; G.S.pops.forEach((p, i) => { if (p[spId] != null) out.push(i); }); return out; }
const firstOf = key => { const S = G.S; if (S.firsts[key]) return false; S.firsts[key] = S.year; return true; };

export function speciationTick(dt) {
  const S = G.S, rng = G.rng;
  const alive = S.species.filter(s => s.extinct == null && !s.sentient && s.range > 0);
  if (!alive.length || alive.length > 230) return;
  const lam = Math.min(5, dt * (0.00012 * alive.length + 0.0003));
  const n = rng.poisson(lam);
  for (let a = 0; a < n; a++) {
    const p = rng.wpick(alive, s => Math.sqrt(s.range));
    if (!p) return;
    const regs = regionsOf(p.id); if (!regs.length) continue;
    speciate(p, rng.pick(regs));
  }
  // 땅의 빈 자리 메우기: 땅에 사는 식물에 비해 풀먹이가 너무 적으면 땅 식물에서, 풀먹이에 비해 사냥꾼이 너무 적으면 풀먹이에서 새 종이 난다.
  // (바다에서 물가를 거쳐 땅으로 올라오는 길이 너무 좁아, 땅의 동물이 시작부터 거의 없었다)
  const landOf = (d, h) => alive.filter(s => s.diet === d && s.habitat === h);
  const lp = landOf('producer', 'land'), lg = landOf('grazer', 'land'), lh = landOf('hunter', 'land');
  const fill = (from, rid, kind) => { const regs = regionsOf(from.id); if (regs.length) speciate(from, rng.pick(regs), kind); };
  if (lp.length >= 3 && lg.length < lp.length * 0.6 && rng.chance(Math.min(1, dt * 0.02))) fill(rng.wpick(lp, s => Math.sqrt(s.range)), 0, 'grazer');
  else if (lg.length >= 3 && lh.length < lg.length * 0.4 && rng.chance(Math.min(1, dt * 0.012))) fill(rng.wpick(lg, s => Math.sqrt(s.range)), 0, 'hunter');
}

export function speciate(par, rid, force) {
  const S = G.S, P = G.P, rng = G.rng, r = P.regions[rid];
  const c = {
    habitat: par.habitat, diet: par.diet, fly: par.fly, size: par.size, intel: par.intel, magic: par.magic * rng.range(0.6, 1.1),
    origin: { type: 'evolved' }, parent: par.id, home: rid, color: rng.chance(0.5) ? rng.pick(COLORS_ADJ) : par.color,
  };
  const hasAny = f => S.species.some(s => s.extinct == null && f(s));
  let innov = null, seedRegion = rid;
  const landNb = r.nbLand.length ? rng.pick(r.nbLand) : null;
  if (force === 'grazer') { c.diet = 'grazer'; c.size = rng.range(0.02, 0.35); innov = 'landanimal'; }
  else if (force === 'hunter') { c.diet = 'hunter'; innov = 'hunter'; }
  else if (par.diet === 'producer' && par.habitat === 'sea' && landNb != null && rng.chance(hasAny(s => s.diet === 'producer' && s.habitat === 'land') ? 0.05 : 0.6)) {
    c.habitat = 'land'; seedRegion = landNb; innov = 'landplant';
  } else if (par.diet === 'producer' && rng.chance(hasAny(s => s.diet !== 'producer' && s.habitat === par.habitat) ? 0.06 : 0.5)) {
    c.diet = 'grazer'; c.size = rng.range(0.02, 0.2); innov = par.habitat === 'sea' ? 'seaanimal' : 'landanimal';
  } else if (par.diet === 'grazer' && rng.chance(hasAny(s => s.diet === 'hunter' && s.habitat === par.habitat) ? 0.08 : 0.45)) {
    c.diet = 'hunter'; innov = 'hunter';
  } else if ((par.diet === 'grazer' || par.diet === 'hunter') && rng.chance(0.08)) {
    c.diet = 'omni';
  } else if (par.diet !== 'producer' && par.habitat === 'sea' && rng.chance(0.12)) {
    c.habitat = 'amph'; innov = 'amph';
  } else if (par.diet !== 'producer' && par.habitat === 'amph' && landNb != null && rng.chance(0.3)) {
    c.habitat = 'land'; seedRegion = landNb; innov = 'landanimal2';
  } else if (par.diet !== 'producer' && par.habitat === 'land' && !par.fly && rng.chance(0.06)) {
    c.fly = true; c.size = Math.min(c.size, 0.3); innov = 'fly';
  }
  c.size = Math.max(0.01, Math.min(1, c.size * Math.exp(rng.gauss() * 0.3)));
  const sr = P.regions[seedRegion];
  const mid = (par.tmin + par.tmax) / 2 * 0.55 + sr.temp * 0.45 + rng.gauss() * 2;
  const wd = Math.max(6, Math.min(40, (par.tmax - par.tmin) * Math.exp(rng.gauss() * 0.15)));
  c.tmin = mid - wd / 2; c.tmax = mid + wd / 2;
  const pm = (par.pmin + par.pmax) / 2 * 0.6 + (sr.precip || 0.5) * 0.4;
  const pw = Math.max(0.3, Math.min(1.4, (par.pmax - par.pmin) * Math.exp(rng.gauss() * 0.15)));
  c.pmin = Math.max(0, pm - pw / 2); c.pmax = pm + pw / 2;
  if (c.diet !== 'producer') c.intel = Math.max(0, Math.min(1, par.intel + rng.gauss() * 0.05 + (c.diet === 'omni' ? 0.025 : 0) + (par.intel > 0.35 ? 0.025 : 0)));
  else c.intel = 0;
  if (innov || rng.chance(0.25)) c.body = null; else { c.body = par.body; }
  const ch = makeSpecies(c, rng);
  ch.fixedBody = false;
  // 무리를 나눈다
  const pp = S.pops[rid];
  if (seedRegion === rid) {
    ch.home = rid;
    const keepParent = innov || par.range <= 3 || c.diet !== par.diet;
    S.pops[rid][ch.id] = (pp[par.id] || 2) * (keepParent ? 0.3 : 0.7);
    if (keepParent) return finishSpeciate(ch, innov, c); 
    delete pp[par.id];
    for (const nb of r.nb) if (S.pops[nb][par.id] != null && rng.chance(0.35)) { S.pops[nb][ch.id] = S.pops[nb][par.id]; delete S.pops[nb][par.id]; }
  } else { ch.home = seedRegion; S.pops[seedRegion][ch.id] = 3; }
  return finishSpeciate(ch, innov, c);
}

function finishSpeciate(ch, innov, c) {
  const lc = locR(ch.home);
  const TXT = {
    landplant: () => `${placeOf(ch.home)}의 바닷가에서 ${J(R.s(ch), '이')} 처음으로 뭍에 뿌리를 내렸다. 땅이 처음으로 푸르러졌다.`,
    seaanimal: () => `${placeOf(ch.home)}의 물속에서 처음으로 움직이며 먹는 생명, ${J(R.s(ch), '이')} 나타났다.`,
    landanimal: () => `뭍에서 처음으로 풀을 뜯는 짐승 ${J(R.s(ch), '이')} 나타났다.`,
    landanimal2: () => `${J(R.s(ch), '이')} 물을 떠나 마른 땅을 걷기 시작했다.`,
    hunter: () => `처음으로 다른 생명을 사냥하는 ${J(R.s(ch), '이')} 나타났다.`,
    amph: () => `${J(R.s(ch), '이')} 물과 뭍 사이를 오가기 시작했다.`,
    fly: () => `처음으로 하늘을 나는 짐승, ${J(R.s(ch), '이')} 날개를 폈다.`,
  };
  const fkey = innov === 'hunter' ? 'hunter-' + c.habitat : innov === 'landanimal2' ? 'landanimal' : innov;
  if (innov && firstOf(fkey)) { ch.notable = true; log('life', 3, TXT[innov](), lc); }
  // 지능이 문턱을 넘으면
  if (ch.diet !== 'producer' && ch.habitat !== 'sea' && ch.intel >= 0.8 && (ch.diet === 'omni' || ch.diet === 'hunter')) {
    G.hooks.awaken(ch, { type: 'natural' });
  }
  return ch;
}

export function hybridize(a, b, rid, rng, by) {
  const c = {
    habitat: a.habitat === b.habitat ? a.habitat : 'amph', diet: a.diet === b.diet ? a.diet : 'omni', fly: a.fly && b.fly,
    size: (a.size + b.size) / 2, tmin: Math.min(a.tmin, b.tmin), tmax: Math.max(a.tmax, b.tmax), pmin: Math.min(a.pmin, b.pmin), pmax: Math.max(a.pmax, b.pmax),
    intel: Math.max(a.intel, b.intel) * 0.95 + 0.05 * Math.min(a.intel, b.intel), magic: (a.magic + b.magic) / 2 + 0.05,
    ageless: (a.ageless && b.ageless) || ((a.ageless || b.ageless) && rng.chance(0.4)),
    origin: { type: 'hybrid', parents: [a.id, b.id], by }, home: rid, notable: true,
  };
  if (a.form && b.form) c.form = `${a.form.split(' ')[0]} ${b.form}`.replace(/인간형.*인간형/, '인간형');
  return makeSpecies(c, rng);
}

export function hybridTick(dt) {
  const S = G.S, rng = G.rng;
  const created = S.species.filter(s => s.extinct == null && !s.sentient && s.origin.type === 'created');
  if (!created.length || !rng.chance(Math.min(0.5, dt * 0.00004 * created.length))) return;
  const a = rng.pick(created);
  const regs = regionsOf(a.id); if (!regs.length) return;
  const rid = rng.pick(regs);
  const cands = Object.keys(S.pops[rid]).map(k => S.species[k]).filter(s => s.id !== a.id && s.diet === a.diet && !s.sentient && (s.habitat === a.habitat));
  if (!cands.length) return;
  const b = rng.pick(cands);
  const c = hybridize(a, b, rid, rng);
  S.pops[rid][c.id] = 5;
  log('life', 2, `${placeOf(rid)}에서 ${J(R.s(a), '과')} ${J(R.s(b), '이')} 섞여 새로운 생물 ${J(R.s(c), '이')} 태어났다.`, locR(rid));
}

export function abiogenesis(rng, again) {
  const S = G.S, P = G.P;
  const warm = P.regions.filter(r => !r.land && r.temp > 18 && r.nbLand.length);
  const pool = warm.length ? warm : P.regions.filter(r => !r.land);
  const r = rng.pick(pool);
  const sp = makeSpecies({ habitat: 'sea', diet: 'producer', size: 0.01, tmin: 6, tmax: 34, body: '떠다니는 알갱이', color: '푸른', origin: { type: 'seeded' }, home: r.id, notable: true }, rng);
  S.pops[r.id][sp.id] = 10;
  for (let k = 0; k < 4; k++) { const o = rng.pick(pool); S.pops[o.id][sp.id] = 10; }
  if (again) { log('life', 2, `생명이 모두 사라진 바다에, ${J(R.o(), '이')} 다시 한 번 씨앗을 내렸다.`, locR(r.id)); return; }
  log('life', 3, `${J(R.o(), '이')} ${placeOf(r.id)}의 따뜻한 얕은 물에 생명의 씨앗을 내렸다. 최초의 생명 ${J(R.s(sp), '이')} 생겨났다. 그 뒤로 ${J(R.o(), '은')} 어떤 생명도 직접 빚지 않았다. 생명이 스스로 이어 가는 것을 지켜보며, 규칙만을 지켰다.`, locR(r.id));
}

export function speciesHere(rid) {
  const p = G.S.pops[rid];
  return Object.keys(p).map(k => ({ sp: G.S.species[k], pop: p[k] })).sort((a, b) => b.pop - a.pop);
}
export { spName };
