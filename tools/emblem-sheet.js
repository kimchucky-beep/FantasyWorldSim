// Usage: node tools/emblem-sheet.js [seed] [mortal years]
import fs from 'node:fs';
import path from 'node:path';
import { G } from '../src/state.js';
import { newWorld, step } from '../src/sim.js';
import { ensureEmblems, emblemSVG, primeEmblemPart } from '../src/emblem.js';
import { EMBLEM_PARTS } from '../src/emblem-catalog.js';

const seed=process.argv[2] || 'emblem-review', years=+(process.argv[3] || 400);
newWorld(seed);
let guard=0; while(G.S.era!=='mortal' && guard++<400) step();
for(let i=0;i<years*12;i++) step();
ensureEmblems();
const root=path.resolve('art/emblem');
for(const [layer,items] of Object.entries(EMBLEM_PARTS)) for(const p of items) primeEmblemPart(p.id,fs.readFileSync(path.join(root,p.file),'utf8'));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nations=G.S.nations;
const cards=nations.map(n=>`<article>${emblemSVG(n,110)}<div><b>${esc(n.name)}</b><small>${esc(n.gov)} · ${esc(G.S.species[n.sp]?.arch)} · #${n.id}</small><small>${n.parent!=null?`부모 #${n.parent}`:'독립 건국'}${n.reborn!=null?` · 옛 나라 #${n.reborn} 재건`:''}</small></div></article>`).join('');
const sig=e=>JSON.stringify(e);
const nonReborn=nations.filter(n=>n.reborn==null), unique=new Set(nonReborn.map(n=>sig(n.emblem)));
const family=nations.filter(n=>n.parent!=null && n.reborn==null);
const inherited=family.filter(n=>n.emblem.charge===nations[n.parent]?.emblem.charge).length;
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><title>나라 문양 검수</title><style>body{background:#101722;color:#eee;font-family:system-ui;margin:24px}h1{font-size:24px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px}article{display:flex;align-items:center;gap:8px;background:#202a36;padding:8px;border-radius:8px}article svg{flex:none}small{display:block;color:#abc;font-size:11px}</style><h1>나라 문양 — ${esc(seed)}</h1><p>${years}년 · 전체 ${nations.length}개 · 재건 제외 고유 ${unique.size}/${nonReborn.length} · 분가 상징 계승 ${inherited}/${family.length}</p><main>${cards}</main></html>`;
const out=path.join(root,'sheet.html');fs.writeFileSync(out,html);
console.log(JSON.stringify({seed,years,nations:nations.length,unique:unique.size,nonReborn:nonReborn.length,inherited,families:family.length,file:out}));
