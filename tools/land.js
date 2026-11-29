import { generatePlanet, N } from '../src/planet.js';
const seed = process.argv[2] || 'test'; const t = Date.now();
const P = generatePlanet(seed); const c = {}; let land = 0;
for (let i = 0; i < N; i++) if (P.elev[i] > 0) { land++; c[P.biome[i]] = (c[P.biome[i]] || 0) + 1; }
const tot = P.features.filter(f => f.type === 'continent' || f.type === 'island').reduce((s, f) => s + f.area, 0);
const lm = P.features.filter(f => f.type === 'continent' || f.type === 'island').sort((a, b) => b.area - a.area).slice(0, 6).map(f => (f.area / tot * 100).toFixed(0) + '%');
console.log(seed, Date.now() - t + 'ms', 'land', (land / N * 100).toFixed(0) + '%', 'continents', P.features.filter(f => f.type === 'continent').length, 'islands', P.features.filter(f => f.type === 'island').length, 'top', lm.join(' '), 'regions', P.regions.length, 'landR', P.regions.filter(r => r.land).length, 'rivers', P.features.filter(f => f.type === 'river').length);
console.log(JSON.stringify(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v / land * 100).toFixed(0)]))));
