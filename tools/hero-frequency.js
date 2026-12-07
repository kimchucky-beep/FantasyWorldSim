// node tools/hero-frequency.js [years] [repository to sample, or .] [seed ...]
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [span='450', repo='.', ...args] = process.argv.slice(2);
const years = Number(span);
if (!Number.isSafeInteger(years) || years < 1 || years > 20000) throw Error('Expected 1–20000 years');
const src = name => import(pathToFileURL(resolve(repo, 'src', name + '.js')).href);
const { G } = await src('state');
const { newWorld, step } = await src('sim');
const { isRenownedHero } = await import('../src/heroStatus.js');
const seeds = args.length ? args : ['alpha', 'gamma', 'dragon-tale'];
for (const seed of seeds) {
  const S = newWorld(seed);
  for (let i=0; S.era!=='mortal' && i<400; i++) step();
  if (S.era!=='mortal') throw Error('Seed did not reach mortal age: ' + seed);
  const byCentury=[], all = new Map();
  let cursor = S.chron.length, activeYears=0, renownedYears=0, introductions=0, crisisIntroductions=0;
  for (let y=1; y<=years; y++) {
    for (let m=0; m<12; m++) step();
    for (; cursor<S.chron.length; cursor++) {
      const e=S.chron[cursor];
      if (e.cat!=='hero' || !e.text.endsWith('이름을 알리기 시작했다.')) continue;
      const id=+(e.refs.find(r=>r.startsWith('h:'))?.slice(2));
      if (!Number.isInteger(id) || all.has(id)) continue;
      all.set(id,y);
      if (S.heroes[id].emergence?.kind==='crisis') crisisIntroductions++;
      else introductions++;
    }
    const active=S.heroes.filter(h=>h.alive&&h.role!=='ruler');
    activeYears+=active.length; renownedYears+=active.filter(isRenownedHero).length;
    if (y%100===0 || y===years) {
      const n=(y-1)%100+1;
      byCentury.push({end:y, introductions, crisisIntroductions,
        meanActive:+(activeYears/n).toFixed(2), meanRenowned:+(renownedYears/n).toFixed(2)});
      activeYears=renownedYears=introductions=crisisIntroductions=0;
    }
  }
  const books=new Set(S.sagas.filter(b=>['hero','tragedy','tyrant'].includes(b.kind)).map(b=>+(b.refs[0]?.slice(2))));
  for (const [i,c] of byCentury.entries()) {
    const introduced=[...all].filter(([,y])=>Math.floor((y-1)/100)===i).map(([id])=>id);
    c.documentedLives=introduced.filter(id=>books.has(id)).length;
  }
  console.log(JSON.stringify({seed,years,byCentury}));
}