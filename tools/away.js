// 종족과 영웅이 세상에서 물러나는 기록만 뽑아 본다
import { G, yearText } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { plain } from '../src/chron.js';
const seed = process.argv[2] || 'test', years = +process.argv[3] || 1500;
newWorld(seed); while (G.S.era !== 'mortal') step();
const t = Date.now();
for (let i = 0; i < years * 12; i++) step();
const re = /떠나기 시작|땅속|숨어|떠났다|무너진 것이 아니라|오두막|은자|다시 해를|돌문|남기로|세상 끝/;
for (const e of G.S.chron) if (re.test(e.text) && e.imp >= 2) console.log(`[${yearText(e.y)}] ${plain(e.text)}`);
const S = G.S;
console.log('ms', Date.now() - t, '| 종족', S.species.filter(s => s.sentient).map(s => `${s.endonym}${s.ageless ? '(영생)' : ''}:${s.gone ? s.gone.way : s.leaving ? 'leaving' : (s.weary || 0).toFixed(2)}`).join(' '), '| 물러난 영웅', S.heroes.filter(h => h.away).map(h => h.away).join(','));
