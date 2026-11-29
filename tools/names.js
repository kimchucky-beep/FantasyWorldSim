// 언어 결마다 이름 표본을 본다: node tools/names.js [씨앗]
import { RNG } from '../src/rng.js';
import { makeLanguage, personName, nameFrom, conceptsFor, STYLES, translit } from '../src/lang.js';
const rng = new RNG(+process.argv[2] || 7);
console.log(['ardel', 'kaelin', 'morgath', 'elendir', 'thorin', 'galadriel', 'sharak', 'yara', 'drogth', 'wyn'].map(w => `${w}→${translit(w)}`).join(' '));
for (const st of Object.keys(STYLES)) {
  const L = makeLanguage(rng, { style: st });
  const ps = Array.from({ length: 8 }, () => { const p = personName(L, rng); return `${p.name}(${p.latin})`; });
  const ns = Array.from({ length: 4 }, () => { const n = nameFrom(L, rng, conceptsFor('nation', rng), 'nation'); return `${n.name}(${n.meaning})`; });
  const ts = Array.from({ length: 5 }, () => nameFrom(L, rng, conceptsFor('town', rng)).name);
  console.log(`[${STYLES[st].name}] 사람: ${ps.join(' ')}\n   나라: ${ns.join(' ')}\n   도시: ${ts.join(' ')}`);
}
