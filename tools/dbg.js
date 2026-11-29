import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
newWorld('test');
for (let i = 0; i < 4; i++) { step(); const S = G.S; console.log(S.tick, S.species.map(s => `${s.id}:${s.habitat}/${s.diet} home${s.home} t${s.tmin|0}-${s.tmax|0} r${s.range} ext${s.extinct}`).join(' | ')); const r = G.P.regions[S.species[0].home]; console.log(' home', r.land, r.temp.toFixed(1), r.fert, r.precip); }
