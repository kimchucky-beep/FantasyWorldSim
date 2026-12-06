// 행성: 지형, 기후, 물, 지역, 지리 특징
import { RNG, makeNoise3D, hashStr, fbm, clamp } from './rng.js';

export const W = 1024, H = 512, N = W * H;
export const K = W / 512; // 예전 512칸 기준 값을 맞추는 배율
export const BIOMES = [
  { key: 'deep', name: '깊은 바다', color: [20, 44, 88], fert: 0.25, water: 1 },
  { key: 'shallow', name: '얕은 바다', color: [40, 88, 140], fert: 0.6, water: 1 },
  { key: 'ice', name: '만년설', color: [228, 235, 242], fert: 0.02 },
  { key: 'tundra', name: '툰드라', color: [128, 138, 122], fert: 0.15 },
  { key: 'taiga', name: '침엽수림', color: [52, 88, 66], fert: 0.4 },
  { key: 'steppe', name: '초원', color: [134, 154, 86], fert: 0.55 },
  { key: 'forest', name: '온대림', color: [58, 110, 52], fert: 0.75 },
  { key: 'desert', name: '사막', color: [200, 180, 128], fert: 0.06 },
  { key: 'savanna', name: '사바나', color: [160, 152, 82], fert: 0.5 },
  { key: 'jungle', name: '열대 우림', color: [34, 100, 46], fert: 0.95 },
  { key: 'shrub', name: '관목지', color: [132, 128, 88], fert: 0.3 },
  { key: 'alpine', name: '고산', color: [118, 110, 104], fert: 0.1 },
  { key: 'swamp', name: '습지', color: [68, 98, 82], fert: 0.7 },
  { key: 'lake', name: '호수', color: [58, 112, 164], fert: 0.6, water: 1 },
];
export const BI = Object.fromEntries(BIOMES.map((b, i) => [b.key, i]));

export const latOf = y => (0.5 - (y + 0.5) / H) * Math.PI;
export const lonOf = x => ((x + 0.5) / W) * 2 * Math.PI - Math.PI;
export const latDeg = y => latOf(y) * 180 / Math.PI;

export function forNbr(i, fn, four = false) {
  const x = i % W, y = (i / W) | 0;
  for (let dy = -1; dy <= 1; dy++) {
    const yy = y + dy; if (yy < 0 || yy >= H) continue;
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (four && dx && dy) continue;
      fn(yy * W + (x + dx + W) % W);
    }
  }
}

class Heap {
  constructor(n) { this.k = new Float64Array(n); this.v = new Int32Array(n); this.n = 0; }
  push(key, val) {
    let i = this.n++; const k = this.k, v = this.v;
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v; const top = v[0]; const lk = k[--this.n], lv = v[this.n];
    let i = 0;
    while (true) {
      let c = 2 * i + 1; if (c >= this.n) break;
      if (c + 1 < this.n && k[c + 1] < k[c]) c++;
      if (k[c] >= lk) break;
      k[i] = k[c]; v[i] = v[c]; i = c;
    }
    k[i] = lk; v[i] = lv; return top;
  }
}

export function generatePlanet(seed, edits = []) {
  const rng = new RNG(hashStr('planet|' + seed));
  const nA = makeNoise3D(rng), nB = makeNoise3D(rng), nC = makeNoise3D(rng), nD = makeNoise3D(rng), nE = makeNoise3D(rng);
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
  const raw = new Float32Array(N);
  const o = [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)];
  for (let y = 0; y < H; y++) {
    const la = latOf(y), cl = Math.cos(la), sl = Math.sin(la);
    for (let x = 0; x < W; x++) {
      const lo = lonOf(x), i = y * W + x;
      const px = cl * Math.cos(lo), py = cl * Math.sin(lo), pz = sl;
      vx[i] = px; vy[i] = py; vz[i] = pz;
      const wx = fbm(nB, px * 1.4 + 11, py * 1.4, pz * 1.4, 3);
      const wy = fbm(nB, px * 1.4, py * 1.4 + 23, pz * 1.4, 3);
      const wz = fbm(nB, px * 1.4, py * 1.4, pz * 1.4 + 37, 3);
      const qx = px + 0.38 * wx, qy = py + 0.38 * wy, qz = pz + 0.38 * wz;
      const cont = fbm(nA, qx * 0.72 + o[0], qy * 0.72 + o[1], qz * 0.72 + o[2], 6, 2, 0.45);
      const rid = 1 - Math.abs(nC(qx * 2.4 + o[1], qy * 2.4, qz * 2.4));
      const det = fbm(nD, px * 6 + o[2], py * 6, pz * 6, 4);
      const inland = clamp((cont + 0.02) / 0.25);
      raw[i] = cont + 0.07 * det + 0.3 * Math.pow(rid, 3) * inland * inland;
    }
  }
  const sorted = Float32Array.from(raw).sort();
  const sl = sorted[Math.floor(N * 0.62)], mn = sorted[0], mx = sorted[N - 1];
  const elev = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = raw[i];
    elev[i] = r > sl ? Math.pow((r - sl) / (mx - sl), 1.3) : -Math.pow((sl - r) / (sl - mn), 0.75);
  }
  const P = { seed, W, H, elev, vx, vy, vz, nE, tnoise: new Float32Array(N) };
  for (let i = 0; i < N; i++) P.tnoise[i] = fbm(nE, vx[i] * 3, vy[i] * 3, vz[i] * 3, 3);
  P.biomeEdit = new Int8Array(N).fill(-1);
  computeClimate(P);
  computeHydro(P);
  buildRegions(P, rng);
  buildFeatures(P, rng);
  // 진행 중에는 변경마다 기후와 물길을 다시 계산했다. 불러올 때도 같은 순서로 하나씩 재생해야 비옥도가 어긋나지 않는다(한꺼번에 적용하면 달라진다)
  for (const e of edits) applyEdit(P, e);
  return P;
}

// 마법이나 불멸자가 땅을 바꾼다
export function applyEdit(P, e, batch = false) {
  if (e.type === 'raise') {
    const c = e.cell, cxv = P.vx[c], cyv = P.vy[c], czv = P.vz[c];
    const r = e.r;
    for (const ri of e.regions || []) {
      for (const i of P.regions[ri].cells) {
        if (P.elev[i] <= 0) continue;
        const d = Math.acos(clamp(P.vx[i] * cxv + P.vy[i] * cyv + P.vz[i] * czv, -1, 1));
        P.elev[i] = Math.min(1.2, P.elev[i] + e.amt * Math.exp(-((d / r) ** 2)));
      }
    }
  } else if (e.type === 'tectonic') {
    tectonicLand(P, e);
  } else if (e.type === 'biome') {
    for (const i of P.regions[e.region].cells) if (P.elev[i] > 0 && !P.lake[i]) P.biomeEdit[i] = BI[e.biome];
  }
  if (!batch) { computeClimate(P); computeHydro(P); regionProps(P); }
}


// 재앙의 해안선은 지역 번호를 바꾸지 않는다. 옛 지명·이야기·저장 데이터가 번호를 참조한다.
function tectonicLand(P, e) {
  const R = P.regions;
  for (const [ids, land] of [[e.sink, false], [e.rise, true]]) for (const id of ids) {
    const r = R[id]; r.land = land;
    for (const i of r.cells) {
      P.elev[i] = land ? 0.055 + Math.max(0, P.tnoise[i]) * 0.18 : -0.085 - Math.max(0, P.elev[i]) * 0.25;
      P.biomeEdit[i] = -1;
    }
  }
  for (const r of R) {
    r.nbLand = r.nb.filter(id => R[id].land);
    r.nbSea = r.nb.filter(id => !R[id].land);
    r.coast = r.land && r.nbSea.length > 0;
  }
  for (const r of R) r.hop2 = r.land ? [...new Set(r.nbSea.flatMap(id => R[id].nbLand))].filter(id => id !== r.id && !r.nbLand.includes(id)) : [];
  const old = P.landmassOf, next = new Int32Array(R.length).fill(-1);
  const landArea = R.reduce((sum,r) => sum + (r.land ? r.area : 0), 0);
  const seen = new Set(), parts = [], claimed = new Set();
  for (const r of R) {
    if (!r.land || seen.has(r.id)) continue;
    const ids = [r.id], overlap = new Map(); let area = 0;
    seen.add(r.id);
    for (let k = 0; k < ids.length; k++) {
      const id = ids[k]; area += R[id].area;
      if (old[id] >= 0) overlap.set(old[id], (overlap.get(old[id]) ?? 0) + R[id].area);
      for (const nb of R[id].nbLand) if (!seen.has(nb)) { seen.add(nb); ids.push(nb); }
    }
    if (ids.reduce((sum,id) => sum + R[id].cells.length, 0) >= 6 * K * K) parts.push({ ids, area, overlap });
  }
  for (const f of P.features) if (f.type === 'continent' || f.type === 'island') f.inactive = true;
  for (const p of parts.sort((a,b) => b.area - a.area)) {
    const matched = Array.from(p.overlap).filter(([id]) => !claimed.has(id)).sort((a,b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
    const f = matched == null ? { id: P.features.length } : P.features[matched];
    if (matched == null) P.features.push(f);
    claimed.add(f.id);
    const mid = R[p.ids.reduce((a,b) => R[a].area >= R[b].area ? a : b)];
    Object.assign(f, { type: p.area > landArea * 0.05 ? 'continent' : 'island', inactive: false, regions:p.ids, area:p.area,
      x: matched != null && p.ids.includes(P.regionOf[Math.floor(f.y) * W + Math.floor(f.x)]) ? f.x : mid.x,
      y: matched != null && p.ids.includes(P.regionOf[Math.floor(f.y) * W + Math.floor(f.x)]) ? f.y : mid.y });
    for (const id of p.ids) next[id] = f.id;
  }
  P.landmassOf = next;
  const water = new Set(['ocean','sea']);
  for (const r of R) {
    r.feats = r.feats.filter(id => {
      const f = P.features[id]; return !f.inactive && f.type !== 'continent' && f.type !== 'island' && (r.land !== water.has(f.type));
    });
    if (next[r.id] >= 0) r.feats.unshift(next[r.id]);
  }
}

export function computeClimate(P) {
  const { elev } = P;
  const temp = P.temp || (P.temp = new Float32Array(N));
  const precip = P.precip || (P.precip = new Float32Array(N));
  for (let y = 0; y < H; y++) {
    const la = latOf(y);
    const base = -21 + 51 * Math.pow(Math.cos(la), 1.1);
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let t = base + P.tnoise[i] * 4;
      if (elev[i] > 0) t -= elev[i] * 30; else t = t * 0.88 + 2;
      temp[i] = t;
    }
  }
  precip.fill(0);
  for (let y = 0; y < H; y++) {
    const ld = Math.abs(latDeg(y));
    const dir = ld < 30 ? -1 : ld < 60 ? 1 : -1;
    const lm = clamp(0.22 + 0.78 * Math.exp(-((ld / 13) ** 2)) + 0.55 * Math.exp(-(((ld - 54) / 13) ** 2)) - (ld > 75 ? 0.12 : 0), 0.1, 1);
    let m = 0.6, pe = 0;
    for (let pass = 0; pass < 2; pass++) for (let k = 0; k < W; k++) {
      const x = dir > 0 ? k : W - 1 - k, i = y * W + x;
      if (elev[i] <= 0) { m = Math.min(1, m + 0.05); pe = 0; if (pass) precip[i] = lm; continue; }
      const e = elev[i], rise = Math.max(0, e - pe); pe = e;
      const oro = Math.min(0.6, rise * 9 * K);
      if (pass) precip[i] = lm * (0.3 + 0.8 * m) + oro * m * 0.9 + P.tnoise[i] * 0.1;
      m = Math.max(0, m - m * (0.016 / K + oro * 0.45 / K)); m *= 1 - 0.004 / K;
    }
  }
  // 남북으로도 조금 번지게
  const tmp = new Float32Array(N);
  for (let it = 0; it < 2 * K; it++) {
    for (let i = 0; i < N; i++) {
      if (elev[i] <= 0) { tmp[i] = precip[i]; continue; }
      let s = precip[i] * 2, c = 2;
      forNbr(i, n => { s += precip[n]; c++; }, true);
      tmp[i] = s / c;
    }
    precip.set(tmp);
  }
  for (let i = 0; i < N; i++) precip[i] = clamp(precip[i], 0, 1.3);
}

function classify(t, p, e) {
  if (t < -13) return BI.ice;
  if (e > 0.6) return t < -3 ? BI.ice : BI.alpine;
  if (t < -3) return BI.tundra;
  if (t < 5) return p > 0.32 ? BI.taiga : BI.tundra;
  if (t < 19) {
    if (p < 0.16) return BI.desert;
    if (p < 0.3) return BI.steppe;
    if (p < 0.38) return BI.shrub;
    if (p > 0.95 && e < 0.06) return BI.swamp;
    return BI.forest;
  }
  if (p < 0.16) return BI.desert;
  if (p < 0.28) return BI.shrub;
  if (p < 0.5) return BI.savanna;
  if (p > 1.0 && e < 0.05) return BI.swamp;
  return BI.jungle;
}

export function computeHydro(P) {
  const { elev, precip, temp } = P;
  const filled = new Float32Array(N), down = new Int32Array(N).fill(-1), vis = new Uint8Array(N);
  const heap = new Heap(N);
  for (let i = 0; i < N; i++) {
    if (elev[i] > 0) continue;
    vis[i] = 1; filled[i] = elev[i];
    let coast = false; forNbr(i, n => { if (elev[n] > 0) coast = true; });
    if (coast) heap.push(elev[i], i);
  }
  while (heap.n) {
    const c = heap.pop();
    forNbr(c, n => {
      if (vis[n]) return; vis[n] = 1;
      filled[n] = Math.max(elev[n], filled[c] + 1e-5); down[n] = c; heap.push(filled[n], n);
    });
  }
  // 호수
  const lake = new Uint8Array(N);
  const cand = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (elev[i] > 0 && filled[i] - elev[i] > 0.03) cand[i] = 1;
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!cand[i] || seen[i]) continue;
    const comp = [i]; seen[i] = 1;
    for (let k = 0; k < comp.length; k++) forNbr(comp[k], n => { if (cand[n] && !seen[n]) { seen[n] = 1; comp.push(n); } });
    if (comp.length >= 6 * K * K) for (const c of comp) lake[c] = 1;
  }
  // 흐름 모으기
  const land = [];
  for (let i = 0; i < N; i++) if (elev[i] > 0) land.push(i);
  land.sort((a, b) => filled[b] - filled[a]);
  // 가장 가파른 아래쪽으로 흐르게 해서 골짜기에 물이 모이도록
  for (const i of land) {
    let best = filled[i], bi = down[i];
    forNbr(i, n => { const f = n === bi ? filled[n] : filled[n] + (elev[n] <= 0 ? -1 : 0); if (f < best) { best = f; bi = n; } });
    down[i] = bi;
  }
  const flow = new Float32Array(N);
  for (const i of land) {
    flow[i] += Math.max(0.02, precip[i]) * (temp[i] < -12 ? 0.2 : 1);
    const d = down[i]; if (d >= 0) flow[d] += flow[i];
  }
  P.filled = filled; P.down = down; P.flow = flow; P.lake = lake;
  const fl = land.filter(i => !lake[i]).map(i => flow[i]).sort((a, b) => b - a);
  const q = p => fl[Math.min(fl.length - 1, Math.floor(fl.length * p))] || 1;
  P.RIV = { stream: q(0.07), river: q(0.022), great: q(0.006) };
  // 생물군계
  const biome = P.biome || (P.biome = new Uint8Array(N));
  for (let i = 0; i < N; i++) {
    const e = elev[i];
    if (e <= 0) { biome[i] = (temp[i] < -13) ? BI.ice : e > -0.1 ? BI.shallow : BI.deep; continue; }
    if (lake[i]) { biome[i] = BI.lake; continue; }
    let p = precip[i] + Math.min(0.25, flow[i] / 400);
    biome[i] = P.biomeEdit[i] >= 0 ? P.biomeEdit[i] : classify(temp[i], p, e);
  }
}

function buildRegions(P, rng) {
  const NS = 2000, golden = Math.PI * (3 - Math.sqrt(5));
  const seeds = [];
  for (let k = 0; k < NS; k++) {
    const z = 1 - (k + 0.5) / NS * 2, r = Math.sqrt(1 - z * z), ph = k * golden + rng.range(-0.25, 0.25);
    const zz = clamp(z + rng.range(-0.012, 0.012), -1, 1), rr = Math.sqrt(1 - zz * zz);
    seeds.push({ x: rr * Math.cos(ph), y: rr * Math.sin(ph), z: zz });
  }
  seeds.sort((a, b) => a.z - b.z);
  const sz = seeds.map(s => s.z);
  const lowerBound = v => { let lo = 0, hi = NS; while (lo < hi) { const m = (lo + hi) >> 1; if (sz[m] < v) lo = m + 1; else hi = m; } return lo; };
  const seedOf = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    const z = P.vz[i]; let best = -2, bi = 0;
    for (let k = lowerBound(z - 0.11); k < NS && sz[k] <= z + 0.11; k++) {
      const s = seeds[k]; const d = s.x * P.vx[i] + s.y * P.vy[i] + s.z * z;
      if (d > best) { best = d; bi = k; }
    }
    seedOf[i] = bi;
  }
  const isLand = i => P.elev[i] > 0;
  const regionOf = new Int32Array(N).fill(-1);
  const comps = [];
  for (let i = 0; i < N; i++) {
    if (regionOf[i] >= 0) continue;
    const key = seedOf[i], ld = isLand(i), id = comps.length;
    const cells = [i]; regionOf[i] = id;
    for (let k = 0; k < cells.length; k++) forNbr(cells[k], n => { if (regionOf[n] < 0 && seedOf[n] === key && isLand(n) === ld) { regionOf[n] = id; cells.push(n); } });
    comps.push({ cells, land: ld });
  }
  // 아주 작은 조각은 이웃에 붙인다
  for (let id = 0; id < comps.length; id++) {
    const c = comps[id]; if (c.cells.length >= 4 * K || c.dead) continue;
    const cnt = {};
    for (const i of c.cells) forNbr(i, n => { const r = regionOf[n]; if (r !== id && comps[r].land === c.land && !comps[r].dead) cnt[r] = (cnt[r] || 0) + 1; });
    const ks = Object.keys(cnt); if (!ks.length) continue;
    const t = +ks.sort((a, b) => cnt[b] - cnt[a])[0];
    for (const i of c.cells) { regionOf[i] = t; comps[t].cells.push(i); }
    c.dead = true;
  }
  const remap = new Int32Array(comps.length).fill(-1); const regions = [];
  comps.forEach((c, id) => { if (!c.dead) { remap[id] = regions.length; regions.push({ id: regions.length, land: c.land, cells: Int32Array.from(c.cells) }); } });
  for (let i = 0; i < N; i++) regionOf[i] = remap[regionOf[i]];
  P.regionOf = regionOf; P.regions = regions;
  // 이웃
  const nbs = regions.map(() => new Set());
  for (let i = 0; i < N; i++) { const a = regionOf[i]; forNbr(i, n => { const b = regionOf[n]; if (b !== a) nbs[a].add(b); }, true); }
  for (const r of regions) {
    r.nb = [...nbs[r.id]];
    let sx = 0, sy = 0, sz2 = 0, area = 0;
    for (const i of r.cells) { const w = Math.cos(latOf((i / W) | 0)); sx += P.vx[i] * w; sy += P.vy[i] * w; sz2 += P.vz[i] * w; area += w; }
    r.area = area;
    let best = -2, bc = r.cells[0];
    for (const i of r.cells) { const d = P.vx[i] * sx + P.vy[i] * sy + P.vz[i] * sz2; if (d > best) { best = d; bc = i; } }
    r.cell = bc; r.x = bc % W + 0.5; r.y = ((bc / W) | 0) + 0.5;
  }
  for (const r of regions) {
    r.nbLand = r.nb.filter(n => regions[n].land);
    r.nbSea = r.nb.filter(n => !regions[n].land);
    r.coast = r.land && r.nbSea.length > 0;
  }
  // 바다 한 칸 건너 닿는 땅 (날개와 씨앗의 길)
  for (const r of regions) {
    if (!r.land) continue;
    const s = new Set();
    for (const sn of r.nbSea) for (const n2 of regions[sn].nb) if (regions[n2].land && n2 !== r.id && !r.nbLand.includes(n2)) s.add(n2);
    r.hop2 = [...s];
  }
  regionProps(P);
}

export function regionProps(P) {
  for (const r of P.regions) {
    let e = 0, t = 0, p = 0, f = 0, lk = 0, riv = 0; const bc = {};
    for (const i of r.cells) {
      e += P.elev[i]; t += P.temp[i]; p += P.precip[i];
      const b = P.biome[i]; bc[b] = (bc[b] || 0) + 1; f += BIOMES[b].fert;
      if (P.lake[i]) lk++;
      if (P.elev[i] > 0 && P.flow[i] > riv) riv = P.flow[i];
    }
    const n = r.cells.length;
    r.elev = e / n; r.temp = t / n; r.precip = p / n;
    r.biome = +Object.keys(bc).sort((a, b) => bc[b] - bc[a])[0];
    r.lakes = lk; r.river = riv;
    r.fert = f / n + (riv > P.RIV.river ? 0.15 : riv > P.RIV.stream ? 0.07 : 0) + (lk ? 0.05 : 0);
    if (!r.land) r.fert = r.fert * (r.temp > 0 ? 1 : 0.5);
  }
}

function buildFeatures(P, rng) {
  const R = P.regions, feats = [];
  R.forEach(r => r.feats = []);
  const totalLand = R.filter(r => r.land).reduce((s, r) => s + r.area, 0);
  const add = (type, regs, extra = {}) => {
    const f = { id: feats.length, type, regions: regs, area: regs.reduce((s, i) => s + R[i].area, 0), ...extra };
    if (!f.x) {
      let sx = 0, sy = 0, sz = 0;
      for (const i of regs) { const c = R[i].cell; sx += P.vx[c]; sy += P.vy[c]; sz += P.vz[c]; }
      let best = -1e9, bc = R[regs[0]].cell;
      for (const i of regs) { const c = R[i].cell; const d = P.vx[c] * sx + P.vy[c] * sy + P.vz[c] * sz; if (d > best) { best = d; bc = c; } }
      f.x = bc % W + 0.5; f.y = ((bc / W) | 0) + 0.5;
    }
    feats.push(f); for (const i of regs) R[i].feats.push(f.id);
    return f;
  };
  const comps = (filter, adj) => {
    const seen = new Set(), out = [];
    for (const r of R) {
      if (!filter(r) || seen.has(r.id)) continue;
      const c = [r.id]; seen.add(r.id);
      for (let k = 0; k < c.length; k++) for (const n of adj(R[c[k]])) if (!seen.has(n) && filter(R[n])) { seen.add(n); c.push(n); }
      out.push(c);
    }
    return out;
  };
  // 땅덩이
  P.landmassOf = new Int32Array(R.length).fill(-1);
  for (const c of comps(r => r.land, r => r.nbLand)) {
    const area = c.reduce((s, i) => s + R[i].area, 0);
    const n = c.reduce((s, i) => s + R[i].cells.length, 0);
    if (n < 6 * K * K) continue;
    const f = add(area > totalLand * 0.05 ? 'continent' : 'island', c);
    for (const i of c) P.landmassOf[i] = f.id;
  }
  // 바다: 큰 바다는 몇 개의 대양으로 나눈다
  for (const c of comps(r => !r.land, r => r.nbSea)) {
    const area = c.reduce((s, i) => s + R[i].area, 0);
    if (c.length < 3) continue;
    const k = clamp(Math.round(area / (totalLand * 0.35)), 1, 7);
    if (k <= 1) { add(area > totalLand * 0.15 ? 'ocean' : 'sea', c); continue; }
    const centers = [rng.pick(c)];
    const dist = (a, b) => { const ca = R[a].cell, cb = R[b].cell; return P.vx[ca] * P.vx[cb] + P.vy[ca] * P.vy[cb] + P.vz[ca] * P.vz[cb]; };
    while (centers.length < k) {
      let best = 2, bi = c[0];
      for (const i of c) { const m = Math.max(...centers.map(cc => dist(i, cc))); if (m < best) { best = m; bi = i; } }
      centers.push(bi);
    }
    const own = new Map(); const q = [];
    centers.forEach((cc, j) => { own.set(cc, j); q.push(cc); });
    for (let h = 0; h < q.length; h++) for (const n of R[q[h]].nbSea) if (!own.has(n)) { own.set(n, own.get(q[h])); q.push(n); }
    const groups = centers.map(() => []);
    for (const i of c) if (own.has(i)) groups[own.get(i)].push(i);
    for (const g of groups) if (g.length) add(g.reduce((s, i) => s + R[i].area, 0) > totalLand * 0.18 ? 'ocean' : 'sea', g);
  }
  // 산맥
  for (const c of comps(r => r.land && r.elev > 0.38, r => r.nbLand)) if (c.length >= 2) add('mountains', c);
  // 사막과 밀림·숲
  for (const [type, bset] of [['desert', [BI.desert]], ['jungle', [BI.jungle]], ['forest', [BI.forest, BI.taiga]]]) {
    for (const c of comps(r => r.land && bset.includes(r.biome), r => r.nbLand)) if (c.length >= 5) add(type, c);
  }
  // 호수
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!P.lake[i] || seen[i]) continue;
    const cc = [i]; seen[i] = 1;
    for (let k = 0; k < cc.length; k++) forNbr(cc[k], n => { if (P.lake[n] && !seen[n]) { seen[n] = 1; cc.push(n); } });
    if (cc.length >= 10 * K * K) {
      const regs = [...new Set(cc.map(c => P.regionOf[c]))];
      const mid = cc[Math.floor(cc.length / 2)];
      add('lake', regs, { x: mid % W + 0.5, y: ((mid / W) | 0) + 0.5, size: cc.length });
    }
  }
  // 강: 큰 강 하구에서 거슬러 올라간다
  const upBest = new Int32Array(N).fill(-1), upFlow = new Float32Array(N);
  for (let i = 0; i < N; i++) { const d = P.down[i]; if (d >= 0 && P.elev[i] > 0 && P.flow[i] > upFlow[d]) { upFlow[d] = P.flow[i]; upBest[d] = i; } }
  const mouths = [];
  for (let i = 0; i < N; i++) { const d = P.down[i]; if (P.elev[i] > 0 && d >= 0 && P.elev[d] <= 0 && P.flow[i] >= P.RIV.great) mouths.push(i); }
  mouths.sort((a, b) => P.flow[b] - P.flow[a]);
  for (const m of mouths.slice(0, 32)) {
    const path = [m]; let c = m;
    while (upBest[c] >= 0 && P.flow[upBest[c]] >= P.RIV.stream && path.length < 400 * K) { c = upBest[c]; path.push(c); }
    if (path.length < 12 * K) continue;
    const regs = [...new Set(path.map(p => P.regionOf[p]))];
    const mid = path[Math.floor(path.length * 0.45)];
    add('river', regs, { x: mid % W + 0.5, y: ((mid / W) | 0) + 0.5, path, flow: P.flow[m] });
  }
  P.features = feats;
}
