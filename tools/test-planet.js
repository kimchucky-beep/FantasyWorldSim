import { generatePlanet, BIOMES, N } from '../src/planet.js';
const t0 = Date.now();
const P = generatePlanet(process.argv[2] || 'test');
console.log('ms', Date.now() - t0);
const bc = {}; for (let i = 0; i < N; i++) bc[P.biome[i]] = (bc[P.biome[i]] || 0) + 1;
console.log(Object.entries(bc).map(([k, v]) => BIOMES[k].name + ':' + (v / N * 100).toFixed(1)).join(' '));
let s = 0, r = 0, g = 0; for (let i = 0; i < N; i++) if (P.elev[i] > 0 && !P.lake[i]) { if (P.flow[i] > P.RIV.great) g++; else if (P.flow[i] > P.RIV.river) r++; else if (P.flow[i] > P.RIV.stream) s++; }
console.log(P.RIV,'stream', s, 'river', r, 'great', g);
console.log('regions', P.regions.length, 'land', P.regions.filter(x => x.land).length);
const ft = {}; for (const f of P.features) ft[f.type] = (ft[f.type] || 0) + 1; console.log(ft);
