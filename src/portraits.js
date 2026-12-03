// 간단한 초상화: 코드로 그리는 SVG. 같은 대상은 늘 같은 모습.
import { G } from './state.js';
import { hashStr } from './rng.js';
import { DOMAIN } from './data.js';
import { DRAGON_KINDS } from './dragons.js';
import { moonAngle } from './sky.js';

// 그림 목록은 한 번만 읽습니다. 실패하면 아래의 기존 SVG 그림을 그대로 사용합니다.
let artFiles = new Set();
const artBase = new URL('../art/', import.meta.url);
fetch(new URL('manifest.json', artBase)).then(r => {
  if (!r.ok) throw new Error('art manifest unavailable');
  return r.json();
}).then(data => {
  artFiles = new Set(Array.isArray(data.files) ? data.files : []);
  window.dispatchEvent(new Event('portraitAssetsReady'));
}).catch(() => {});
const artSlug = name => [...String(name).normalize('NFC')].map(c => /[a-z0-9]/i.test(c) ? c.toLowerCase() : /\s/.test(c) ? '-' : `u${c.codePointAt(0).toString(16)}`).join('').replace(/-+/g, '-');
function artPortrait(group, key, overlay = '') {
  const path = `art/${group}/${key}.webp`;
  if (!artFiles.has(path)) return null;
  const href = new URL(`${group}/${key}.webp`, artBase).href;
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="pt"><image href="${href}" width="120" height="120" preserveAspectRatio="xMidYMid slice"/>${overlay}</svg>`;
}
const dim = opacity => `<rect width="120" height="120" fill="#080d16" opacity="${opacity}"/>`;
const rim = (color, width = 3) => `<rect x="3" y="3" width="114" height="114" rx="8" fill="none" stroke="${color}" stroke-width="${width}"/>`;

const rnd = (key) => { let s = hashStr(key + ':' + (G.S?.seed || '')); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const svg = (inner, bg) => `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="pt"><defs><radialGradient id="g${bg.id}" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="${bg.a}"/><stop offset="1" stop-color="${bg.b}"/></radialGradient></defs><rect width="120" height="120" rx="10" fill="url(#g${bg.id})"/>${inner}</svg>`;
// 초상 모서리 배지: 아이콘은 (0,0) 가운데 기준. 클릭하면 ui.js가 data-tip을 툴팁으로 띄운다
const BADGE = {
  ruler: '<path d="M-10 6 L-8 -6 L-3.5 0 L0 -9 L3.5 0 L8 -6 L10 6Z" fill="#e3c063" stroke="#7a5a1a" stroke-width="1"/>',
  general: '<path d="M-9 7 Q-9 -8 0 -8 Q9 -8 9 7Z" fill="#b7c4c8" stroke="#4a5458"/><path d="M0 -8 V7" stroke="#4a5458" stroke-width="2"/>',
  seer: '<path d="M-10 0 Q0 -10 10 0 Q0 10 -10 0Z" fill="#d9c7b6"/><circle r="3.6" fill="#5a3a7a"/>',
  horn: '<path d="M-6 8 Q-9 -3 -4 -9 Q-3 -1 -1 7Z M6 8 Q9 -3 4 -9 Q3 -1 1 7Z" fill="#e6d8bd"/>',
  beast: '<path d="M-8 7 L-6 -8 L-1 2Z M8 7 L6 -8 L1 2Z" fill="#e3c063"/>',
};
const escA = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const badgeCol = (list, cx) => list.map(([k, tip], i) => `<g class="pbadge" data-tip="${escA(tip)}" transform="translate(${cx},${17 + i * 30})" style="cursor:pointer"><title>${escA(tip)}</title><circle r="14" fill="#1a1410" fill-opacity="0.78" stroke="#d9b55d" stroke-width="1.5"/>${BADGE[k]}</g>`).join('');

let uid = 0;
const BG = (a, b) => ({ a, b, id: ++uid });

// ── 영웅 ──
const SKIN = { shade: ['#4a4658', '#3d3a4a', '#5a5068'], gnome: ['#f0c8a8', '#e4b894', '#d8a888'], sylvan: ['#e8d6b0', '#d9c9a0', '#c9d6b0'], delver: ['#c9946e', '#b5805c', '#d6a27a'], horde: ['#8a9a6e', '#7d8a5e', '#9aa078'], tide: ['#9ab8c4', '#8aa8b8', '#a8c8cc'], sky: ['#f0e0d0', '#e8d8c8'], kin: ['#f0cfae', '#d9a77e', '#a8714d', '#7a4e33', '#f4d9c0'], hearth: ['#eec2a0', '#e0b090'], giant: ['#9aa6b4', '#8c98a8'], grave: ['#b8b8b0', '#a8a8a4'] };
const CLOTH = { ruler: '#7a2f4a', general: '#6a7078', mage: '#2f3f7a', sage: '#7a6040', priest: '#d8d0c0', seer: '#5a3a7a', adventurer: '#5a6a3a', hunter: '#3a5a3a' };
export function heroPortrait(h) {
  const S = G.S, r = rnd('h' + h.id), sp = S.species[h.sp], n = S.nations[h.nation];
  const arch = sp?.arch || 'kin', form = sp?.form || '';
  const skin = /나무/.test(form) ? '#8a6a4a' : pick(r, SKIN[arch] || SKIN.kin);
  const hair = pick(r, ['#2a1a10', '#5a3a20', '#a87a3a', '#d8c08a', '#c0c0c0', '#7a2a1a', '#1a1a2a', '#e8e8e0']);
  const cloth = CLOTH[h.role] || '#555';
  const hue = n ? Math.round(n.hue) : 220;
  const ageless = h.lifespan === Infinity, dark = h.darkLord != null, demi = h.demigod != null;
  const cruel = h.traits.includes('잔혹한') || h.moral.mercy < -0.4, kind = h.traits.includes('자비로운') || h.traits.includes('온화한');
  let artOverlay = `<rect width="120" height="120" fill="hsl(${hue},65%,48%)" opacity="0.09"/>`;
  if (arch === 'sky' || /날개/.test(form)) artOverlay += `<path d="M36 85 Q3 67 15 26 Q24 55 48 72Z M84 85 Q117 67 105 26 Q96 55 72 72Z" fill="#dce1e8" opacity="0.38"/>`;
  // 얼굴을 가리지 않게 모서리 배지로: 왼쪽 위는 종족(뿔·짐승), 오른쪽 위는 역할(군주·장군·예언자). 한 자리에 여럿이면 아래로 쌓는다
  const bl = [], br = [], body = form.split(/[.。]/)[0]; // 생김새의 첫 문장(몸)만 본다: 「짐승의 흔적을 지녔다」 같은 내력은 빼고
  if (/뿔/.test(body)) bl.push(['horn', `뿔 달린 종족 — ${body}`]);
  if (/짐승/.test(body)) bl.push(['beast', `짐승의 모습을 한 종족 — ${body}`]);
  if (h.role === 'ruler') br.push(['ruler', n ? `군주 — ${n.name}의 왕좌에 앉은 이` : '군주']);
  if (h.role === 'general') br.push(['general', '장군 — 군대를 이끈다']);
  if (h.role === 'seer') br.push(['seer', '예언자 — 앞날을 내다본다']);
  artOverlay += badgeCol(bl, 17) + badgeCol(br, 103);
  if (h.role === 'mage') artOverlay += `<path d="M101 112 L105 35" stroke="#987657" stroke-width="4"/><circle cx="105" cy="31" r="7" fill="#9ecbfb"/>`;
  if (h.role === 'sage') artOverlay += `<path d="M79 102 Q93 91 106 97 L105 113 Q92 108 79 116Z" fill="#d9c89d" stroke="#735c45"/>`;
  if (h.role === 'adventurer') artOverlay += `<path d="M13 112 L27 76" stroke="#6c513d" stroke-width="4"/><path d="M12 76 L32 76 L22 65Z" fill="#d6c08b"/>`;
  if (h.role === 'priest') artOverlay += `<circle cx="60" cy="92" r="8" fill="none" stroke="#f4dc8e" stroke-width="3"/><path d="M60 80 V104 M48 92 H72" stroke="#f4dc8e" stroke-width="2"/>`;
  if (h.role === 'hunter') artOverlay += `<path d="M16 35 Q37 74 16 106" stroke="#b38d57" stroke-width="4" fill="none"/>`;
  if (ageless || demi) artOverlay += rim(demi ? '#f8d777' : '#cce8ff', 2);
  if (dark) artOverlay += `<rect width="120" height="120" fill="#2a0617" opacity="0.26"/>`;
  if (h.alive === false && !h.away) artOverlay += `<rect width="120" height="120" fill="#444" opacity="0.5" style="mix-blend-mode:saturation"/>${dim(0.34)}`;
  else if (h.away) artOverlay += `<path d="M0 90 Q45 59 120 90 V120 H0Z" fill="#b6c7d2" opacity="0.36"/>`;
  // 몬스터에서 일어선 겨레는 제 종족 그림을 먼저 찾고, 없으면 기질 그림으로 돌아간다
  const heroArt = (sp?.monsterRace ? artPortrait('heroes', artSlug(sp.monsterRace), artOverlay) : null) || artPortrait('heroes', arch, artOverlay);
  if (heroArt) return heroArt;
  let o = '';
  if (ageless || demi) o += `<circle cx="60" cy="50" r="34" fill="none" stroke="${demi ? '#ffd86b' : '#cfe8ff'}" stroke-width="2" opacity="0.7"/>`;
  if (dark) o += `<circle cx="60" cy="55" r="48" fill="#200010" opacity="0.6"/>`;
  if (arch === 'sky' || /날개/.test(form)) o += `<path d="M30 70 Q5 40 18 20 Q30 45 45 60Z M90 70 Q115 40 102 20 Q90 45 75 60Z" fill="#e8e8f0" opacity="0.85"/>`;
  o += `<path d="M18 120 Q22 82 60 78 Q98 82 102 120Z" fill="${cloth}"/>`;
  if (h.role === 'ruler' || h.role === 'general') o += `<path d="M40 86 L60 100 L80 86" stroke="#d8b860" stroke-width="2.5" fill="none"/>`;
  o += `<rect x="52" y="66" width="16" height="16" rx="4" fill="${skin}"/>`;
  if (arch === 'sylvan' || arch === 'shade' || /요정/.test(form)) o += `<path d="M36 46 L26 34 L40 42Z M84 46 L94 34 L80 42Z" fill="${skin}"/>`;
  if (/짐승/.test(form)) o += `<path d="M38 30 L34 12 L48 24Z M82 30 L86 12 L72 24Z" fill="${hair}"/>`;
  o += `<ellipse cx="60" cy="50" rx="${arch === 'giant' ? 24 : arch === 'hearth' || arch === 'gnome' ? 19 : 21}" ry="${arch === 'delver' ? 22 : 25}" fill="${skin}"/>`;
  if (/뿔/.test(form) || arch === 'horde' && r() < 0.5) o += `<path d="M42 32 Q34 14 44 8 Q42 20 48 30Z M78 32 Q86 14 76 8 Q78 20 72 30Z" fill="#d8d0c0"/>`;
  if (arch === 'tide') o += `<path d="M42 58 l-4 2 M42 62 l-4 2 M78 58 l4 2 M78 62 l4 2" stroke="#4a6a7a" stroke-width="1.5"/>`;
  // 머리칼
  const hs = Math.floor(r() * 4);
  if (h.role === 'sage' || h.role === 'seer' || h.role === 'priest') o += `<path d="M34 54 Q34 18 60 18 Q86 18 86 54 Q82 34 60 32 Q38 34 34 54Z" fill="${cloth}"/><path d="M30 60 Q28 16 60 14 Q92 16 90 60 L90 80 L84 62 Q86 26 60 26 Q34 26 36 62 L30 80Z" fill="${cloth}" opacity="0.9"/>`;
  else if (hs === 0) o += `<path d="M38 44 Q40 24 60 24 Q80 24 82 44 Q76 32 60 32 Q44 32 38 44Z" fill="${hair}"/>`;
  else if (hs === 1) o += `<path d="M37 50 Q36 22 60 22 Q84 22 83 50 L86 74 L80 50 Q78 30 60 30 Q42 30 40 50 L34 74Z" fill="${hair}"/>`;
  else if (hs === 2) o += `<path d="M38 42 Q46 20 60 26 Q74 20 82 42 Q70 30 60 34 Q50 30 38 42Z" fill="${hair}"/>`;
  else o += `<path d="M39 40 Q42 26 60 26 Q78 26 81 40 Z" fill="${hair}"/>`;
  if (arch === 'delver' || (arch === 'giant' && r() < 0.6)) o += `<path d="M42 58 Q46 82 60 84 Q74 82 78 58 Q70 66 60 66 Q50 66 42 58Z" fill="${hair}"/>`;
  // 얼굴
  const eye = dark ? '#ff3030' : ageless ? '#9fe0ff' : '#1a1a1a';
  o += `<ellipse cx="52" cy="50" rx="2.6" ry="${h.alive === false && !h.away ? 0.6 : 2.2}" fill="${eye}"/><ellipse cx="68" cy="50" rx="2.6" ry="${h.alive === false && !h.away ? 0.6 : 2.2}" fill="${eye}"/>`;
  o += cruel ? `<path d="M46 43 L56 46 M74 43 L64 46" stroke="#2a1a10" stroke-width="1.8"/>` : kind ? `<path d="M46 45 Q51 42 56 44 M64 44 Q69 42 74 45" stroke="#2a1a10" stroke-width="1.4" fill="none"/>` : `<path d="M46 44 L56 44 M64 44 L74 44" stroke="#2a1a10" stroke-width="1.4"/>`;
  o += `<path d="M54 ${cruel ? 64 : 62} Q60 ${cruel ? 62 : kind ? 66 : 64} 66 ${cruel ? 64 : 62}" stroke="#5a2a20" stroke-width="1.5" fill="none"/>`;
  if (r() < 0.22 || h.traits.includes('용맹한') && r() < 0.5) o += `<path d="M66 44 L72 58" stroke="#8a3a30" stroke-width="1.5"/>`;
  // 차림
  if (h.role === 'ruler') o += `<path d="M42 30 L46 16 L53 26 L60 12 L67 26 L74 16 L78 30Z" fill="#e8c040" stroke="#a07a10"/>`;
  if (h.role === 'general') o += `<path d="M37 40 Q38 18 60 18 Q82 18 83 40 L78 38 Q76 24 60 24 Q44 24 42 38Z" fill="#9aa0a8" stroke="#5a6068"/>`;
  if (h.role === 'mage') o += `<line x1="96" y1="118" x2="104" y2="40" stroke="#6a4a2a" stroke-width="3"/><circle cx="104" cy="38" r="5" fill="#8fd0ff"/>`;
  if (h.role === 'hunter') o += `<path d="M10 40 Q30 75 10 110" stroke="#6a4a2a" stroke-width="2.5" fill="none"/>`;
  return svg(o, BG(`hsl(${hue},40%,40%)`, `hsl(${hue},45%,14%)`));
}

// ── 괴수 ──
// 지도에 크게 확대했을 때 띄울 괴수 그림. 읽는 중이거나 그림이 없으면 null (그러면 지도는 마름모를 그린다)
const mapImgs = new Map();
export function beastImage(b) {
  const key = b.fallenImm != null ? 'fallen-immortal' : b.origin === 'species' ? 'species-born' : b.origin === 'war' ? 'battlefield-wraith' : artSlug(b.kind || b.title || '');
  const path = `art/beasts/${key}.webp`;
  if (!artFiles.has(path)) return null;
  let im = mapImgs.get(path);
  if (!im) { im = new Image(); im.src = new URL(`beasts/${key}.webp`, artBase).href; mapImgs.set(path, im); }
  return im.complete && im.naturalWidth ? im : null;
}
// 지도에 띄울 드래곤 전신 아이콘 (투명 배경). 읽는 중이거나 그림이 없으면 null
export function dragonImage(d) {
  const path = `art/dragons/icon-${d.from}.webp`;
  if (!artFiles.has(path)) return null;
  let im = mapImgs.get(path);
  if (!im) { im = new Image(); im.src = new URL(`dragons/icon-${d.from}.webp`, artBase).href; mapImgs.set(path, im); }
  return im.complete && im.naturalWidth ? im : null;
}
// 도감에 쓰는 전신 그림의 주소 (없으면 null)
export function dragonFigure(d) {
  const path = `art/dragons/icon-${d.from}.webp`;
  return artFiles.has(path) ? new URL(`dragons/icon-${d.from}.webp`, artBase).href : null;
}
export function beastPortrait(b) {
  const r = rnd('b' + b.id), k = (b.kind || b.title || '') + ' ' + (b.title || '');
  const beastKey = b.fallenImm != null ? 'fallen-immortal' : b.origin === 'species' ? 'species-born' : b.origin === 'war' ? 'battlefield-wraith' : artSlug(b.kind || b.title || '');
  let beastOverlay = '';
  if (/붉은/.test(b.title || '')) beastOverlay += `<rect width="120" height="120" fill="#be2d24" opacity="0.22" style="mix-blend-mode:color"/>`;
  if (/하얀/.test(b.title || '')) beastOverlay += `<rect width="120" height="120" fill="#eaf4ff" opacity="0.22" style="mix-blend-mode:screen"/>`;
  if (/늙은/.test(b.title || '')) beastOverlay += `<path d="M8 89 Q40 72 64 92 M32 108 Q65 95 105 106" fill="none" stroke="#93a478" stroke-width="4" opacity="0.7"/>`;
  if (/눈먼/.test(b.title || '')) beastOverlay += `<path d="M42 52 L54 52 M66 52 L78 52" stroke="#f0f4e9" stroke-width="5"/>`;
  if (/굶주린/.test(b.title || '')) beastOverlay += `<path d="M30 87 Q60 99 90 87" fill="none" stroke="#381a1a" stroke-width="5" opacity="0.65"/>`;
  if (/쌍두/.test(b.title || '')) beastOverlay += `<path d="M68 53 Q83 26 102 38 L108 63 Q90 75 72 63Z" fill="#31343c" opacity="0.78"/><circle cx="96" cy="48" r="3" fill="#f4d57d"/>`;
  if (/저주받은/.test(b.title || '')) beastOverlay += `<path d="M20 30 L35 38 L31 57 L48 66 M93 24 L81 40 L91 59" fill="none" stroke="#140b23" stroke-width="5" opacity="0.85"/>`;
  if (/날개 달린/.test(b.title || '')) beastOverlay += `<path d="M35 79 Q8 43 12 13 L50 59Z M85 79 Q112 43 108 13 L70 59Z" fill="#2a2930" opacity="0.72"/>`;
  if (b.dormant) beastOverlay += dim(0.38)+`<path d="M88 29 Q94 24 103 29 M95 38 Q101 34 108 38" fill="none" stroke="#c7d7dc" stroke-width="2"/>`;
  if (!b.alive) beastOverlay += dim(0.48)+`<path d="M15 105 L105 15" stroke="#c4b6ad" stroke-width="3" opacity="0.75"/>`;
  const beastArt = artPortrait('beasts', beastKey, beastOverlay);
  if (beastArt) return beastArt;
  const col = /불|붉은|용암|재의|타오르/.test(k) ? '#c84020' : /서리|얼음|하얀|흰|눈보라|설인/.test(k) ? '#c8e0f0' : /그림자|어둠|검은|흡혈|빛을 삼키/.test(k) ? '#3a2a4a' : /바다|심연|크라켄|해골 배|산호|세이렌/.test(k) ? '#2a7a7a' : /뼈|해골|망령|유령/.test(k) ? '#d8d0b8' : /숲|이끼|썩은/.test(k) ? '#4a6a2a' : /모래|사막|전갈|스핑크스|태양/.test(k) ? '#c8a050' : pick(r, ['#7a4a3a', '#5a5a6a', '#6a3a5a', '#4a5a3a', '#8a6a3a']);
  const hab = b.habitat || 'land';
  const bg = { sea: BG('#2a5a7a', '#0a1a2a'), cave: BG('#3a3040', '#0a080e'), cold: BG('#8aa8c0', '#2a3a4a'), desert: BG('#c8a070', '#4a3020'), mountain: BG('#7a7a8a', '#2a2a34'), swamp: BG('#4a5a3a', '#141a10'), forest: BG('#3a5a2a', '#0e180a'), ruin: BG('#5a5050', '#1a1414'), sky: BG('#8ab0d8', '#2a3a5a') }[hab] || BG('#6a6a5a', '#1a1a14');
  const eyes = (x, y, s = 3) => b.dormant ? `<path d="M${x - s} ${y} l${s * 2} 0 M${x + 10 - s} ${y} l${s * 2} 0" stroke="#000" stroke-width="1.5"/>` : `<circle cx="${x}" cy="${y}" r="${s}" fill="#ffe040"/><circle cx="${x + 10}" cy="${y}" r="${s}" fill="#ffe040"/>`;
  let o = '';
  if (/용|와이번/.test(k) && !/동굴 용/.test(k) || /동굴 용/.test(k)) o += `<path d="M20 60 Q8 30 30 20 Q34 40 46 48Z M100 60 Q112 30 90 20 Q86 40 74 48Z" fill="${col}" opacity="0.8"/><ellipse cx="60" cy="78" rx="30" ry="22" fill="${col}"/><path d="M48 50 Q60 30 72 50 L70 64 L50 64Z" fill="${col}"/><path d="M50 40 L44 26 L54 36Z M70 40 L76 26 L66 36Z" fill="#e8e0c8"/>${eyes(55, 48)}`;
  else if (/뱀|벌레|레비아탄/.test(k)) o += `<path d="M20 100 Q40 70 70 90 Q100 110 95 75 Q90 50 60 60 Q40 66 45 45" stroke="${col}" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="45" cy="42" r="12" fill="${col}"/>${eyes(40, 40, 2.5)}`;
  else if (/히드라/.test(k)) { for (let i = 0; i < 5; i++) { const x = 25 + i * 17; o += `<path d="M60 100 Q${x} 70 ${x} 40" stroke="${col}" stroke-width="7" fill="none"/><circle cx="${x}" cy="38" r="7" fill="${col}"/><circle cx="${x - 2}" cy="36" r="1.6" fill="#ffe040"/><circle cx="${x + 2}" cy="36" r="1.6" fill="#ffe040"/>`; } o += `<ellipse cx="60" cy="102" rx="30" ry="14" fill="${col}"/>`; }
  else if (/거인|트롤|오우거|골렘|베헤모스|거신|미노|귀족|기사/.test(k)) o += `<path d="M30 120 L36 70 Q60 56 84 70 L90 120Z" fill="${col}"/><circle cx="60" cy="48" r="18" fill="${col}"/>${/미노/.test(k) ? `<path d="M44 38 Q30 30 34 20 M76 38 Q90 30 86 20" stroke="#e8e0c8" stroke-width="4" fill="none"/>` : ''}${eyes(53, 46)}`;
  else if (/새|그리핀|하르피아|폭풍/.test(k)) o += `<path d="M10 50 Q40 30 56 60 Q80 30 110 50 Q80 50 64 76 L56 76 Q40 50 10 50Z" fill="${col}"/><circle cx="60" cy="58" r="9" fill="${col}"/><path d="M60 62 L66 68 L60 66Z" fill="#e0b040"/>${eyes(55, 56, 2)}`;
  else if (/거미|전갈/.test(k)) { o += `<ellipse cx="60" cy="70" rx="22" ry="16" fill="${col}"/><circle cx="60" cy="50" r="10" fill="${col}"/>`; for (let i = 0; i < 4; i++) o += `<path d="M${44 - i * 2} ${62 + i * 6} L${18 - i * 2} ${50 + i * 14} M${76 + i * 2} ${62 + i * 6} L${102 + i * 2} ${50 + i * 14}" stroke="${col}" stroke-width="3"/>`; o += eyes(55, 48, 2); }
  else if (/눈/.test(k) && /깊은 바다의 눈|눈 하나/.test(k + b.desc)) o += `<ellipse cx="60" cy="60" rx="40" ry="24" fill="#f0e8d0"/><circle cx="60" cy="60" r="16" fill="${col}"/><circle cx="60" cy="60" r="7" fill="#000"/>`;
  else if (/크라켄|해파리|촉수/.test(k)) { o += `<ellipse cx="60" cy="44" rx="26" ry="20" fill="${col}"/>`; for (let i = 0; i < 6; i++) o += `<path d="M${40 + i * 8} 60 Q${30 + i * 12} 90 ${40 + i * 8} 112" stroke="${col}" stroke-width="5" fill="none"/>`; o += eyes(53, 44); }
  else if (/망령|유령|도깨비|물귀신|그림자|거울|사람을 흉내/.test(k)) o += `<path d="M30 110 Q30 30 60 26 Q90 30 90 110 L80 98 L70 110 L60 98 L50 110 L40 98Z" fill="${col}" opacity="0.75"/>${eyes(52, 56, 3.5)}`;
  else if (/쥐/.test(k)) { for (let i = 0; i < 7; i++) { const x = 20 + r() * 80, y = 60 + r() * 40; o += `<ellipse cx="${x}" cy="${y}" rx="8" ry="5" fill="${col}"/><circle cx="${x + 6}" cy="${y - 1}" r="1.2" fill="#ff4040"/>`; } }
  else if (/정령|불꽃|회오리/.test(k)) o += `<path d="M60 20 Q90 60 70 100 Q60 110 50 100 Q30 60 60 20Z" fill="${col}" opacity="0.85"/>${eyes(53, 64, 2.5)}`;
  else o += `<ellipse cx="60" cy="78" rx="34" ry="22" fill="${col}"/><circle cx="${40 + r() * 6}" cy="58" r="16" fill="${col}"/><path d="M30 92 l-2 20 M48 96 l0 18 M72 96 l0 18 M90 92 l2 20" stroke="${col}" stroke-width="7"/>${/뿔|황소|들소|외뿔/.test(k) ? `<path d="M34 46 Q26 34 30 28 M52 46 Q58 34 56 28" stroke="#e8e0c8" stroke-width="3" fill="none"/>` : ''}${eyes(36, 56, 2.5)}`;
  if (b.dormant) o += `<text x="88" y="30" fill="#fff" font-size="14" opacity="0.7">z z</text>`;
  if (!b.alive) o += `<path d="M20 20 L100 100 M100 20 L20 100" stroke="#000" stroke-width="3" opacity="0.4"/>`;
  return svg(o, bg);
}

// ── 보물 ──
export function itemPortrait(it) {
  let itemOverlay = `<circle cx="60" cy="60" r="${26 + it.power * 8}" fill="${it.power >= 3 ? '#ffe8a3' : '#d9c296'}" opacity="${0.06 + it.power * 0.055}"/>`;
  if (it.destroyed != null) itemOverlay += dim(0.42)+`<path d="M29 13 L58 55 L43 77 L75 106 M80 16 L67 48 L91 84" fill="none" stroke="#d5c9b5" stroke-width="2.5"/>`;
  const itemArt = artPortrait('items', artSlug(it.kind), itemOverlay);
  if (itemArt) return itemArt;
  const metal = it.power >= 3 ? ['#ffe080', '#c89a20'] : it.power === 2 ? ['#f0f0f8', '#9aa0b0'] : ['#e0a870', '#8a5a30'];
  const [m, d] = metal, gem = pick(rnd('q' + it.id), ['#e04040', '#40a0e0', '#40c080', '#b060e0', '#f0f0ff']);
  const k = it.kind;
  let o = `<circle cx="60" cy="60" r="${30 + it.power * 6}" fill="${m}" opacity="0.15"/>`;
  if (k === '검') o += `<path d="M58 14 L62 14 L64 80 L56 80Z" fill="#e8eef8" stroke="${d}"/><rect x="42" y="80" width="36" height="6" rx="2" fill="${m}"/><rect x="57" y="86" width="6" height="18" fill="${d}"/><circle cx="60" cy="108" r="5" fill="${gem}"/>`;
  else if (k === '창') o += `<line x1="60" y1="112" x2="60" y2="30" stroke="#7a5a30" stroke-width="4"/><path d="M60 8 L68 32 L60 28 L52 32Z" fill="#e8eef8" stroke="${d}"/>`;
  else if (k === '왕관') o += `<path d="M28 80 L32 40 L46 62 L60 32 L74 62 L88 40 L92 80Z" fill="${m}" stroke="${d}" stroke-width="2"/><circle cx="60" cy="64" r="6" fill="${gem}"/><circle cx="40" cy="70" r="3.5" fill="${gem}"/><circle cx="80" cy="70" r="3.5" fill="${gem}"/>`;
  else if (k === '홀') o += `<line x1="60" y1="112" x2="60" y2="34" stroke="${m}" stroke-width="6"/><circle cx="60" cy="28" r="11" fill="${gem}" stroke="${m}" stroke-width="3"/>`;
  else if (k === '방패') o += `<path d="M30 24 L90 24 L90 60 Q90 92 60 106 Q30 92 30 60Z" fill="${m}" stroke="${d}" stroke-width="3"/><circle cx="60" cy="58" r="10" fill="${gem}"/>`;
  else if (k === '갑옷') o += `<path d="M34 30 L50 24 Q60 34 70 24 L86 30 L92 56 L80 58 L80 104 L40 104 L40 58 L28 56Z" fill="${m}" stroke="${d}" stroke-width="2"/>`;
  else if (k === '지팡이') o += `<line x1="52" y1="112" x2="66" y2="30" stroke="#6a4a2a" stroke-width="5"/><circle cx="67" cy="24" r="10" fill="${gem}" opacity="0.9"/><circle cx="67" cy="24" r="16" fill="${gem}" opacity="0.25"/>`;
  else if (k === '반지') o += `<circle cx="60" cy="66" r="24" fill="none" stroke="${m}" stroke-width="8"/><circle cx="60" cy="40" r="9" fill="${gem}" stroke="${d}"/>`;
  else if (k === '거울' || k === '구슬') o += `<circle cx="60" cy="54" r="28" fill="#cfe0f0" stroke="${m}" stroke-width="6"/><path d="M46 44 Q52 36 60 36" stroke="#fff" stroke-width="3" fill="none" opacity="0.8"/><rect x="56" y="82" width="8" height="26" fill="${m}"/>`;
  else if (k === '뿔피리') o += `<path d="M24 80 Q40 40 96 30 L98 44 Q50 52 36 86Z" fill="${m}" stroke="${d}" stroke-width="2"/>`;
  else if (k === '잔') o += `<path d="M36 30 L84 30 Q82 62 60 66 Q38 62 36 30Z" fill="${m}" stroke="${d}" stroke-width="2"/><rect x="57" y="66" width="6" height="26" fill="${m}"/><ellipse cx="60" cy="96" rx="18" ry="5" fill="${m}"/>`;
  else if (k === '망토') o += `<path d="M40 24 Q60 30 80 24 L96 106 Q60 96 24 106Z" fill="${gem}" stroke="${m}" stroke-width="3"/>`;
  else o += `<path d="M40 50 Q60 30 80 50 L84 100 Q60 108 36 100Z" fill="#8a6a40" stroke="${m}" stroke-width="2"/><circle cx="60" cy="40" r="6" fill="${m}"/>`;
  if (it.bane) o = `<circle cx="60" cy="60" r="52" fill="#a01020" opacity="0.18"/>` + o + `<path d="M14 106 Q30 96 22 84 M106 106 Q92 98 100 86" stroke="#c03040" stroke-width="2" fill="none" opacity="0.7"/>`;
  if (it.destroyed != null) o += `<rect width="120" height="120" fill="#000" opacity="0.5"/>`;
  return svg(o, BG(it.bane ? '#3a2024' : '#3a3020', '#0e0a06'));
}

// ── 신비·성소 ──
export function sitePortrait(s) {
  const r = rnd('x' + s.id), k = s.kind;
  const im = s.imm != null ? G.S.imms[s.imm] : null, glow = im ? DOMAIN[im.domain].color : '#fff0c0';
  const siteGroup = s.sanctum ? 'sanctums' : s.mystery ? 'mysteries' : 'shrines';
  const siteKey = s.sanctum ? (im?.domain || '') : artSlug(k);
  const siteArt = artPortrait(siteGroup, siteKey, `<circle cx="60" cy="52" r="34" fill="${glow}" opacity="${s.sanctum ? 0.12 : 0.08}"/>${s.sanctum ? `<path d="M0 104 Q34 78 60 93 Q89 76 120 101 V120 H0Z" fill="#cbd5dc" opacity="0.24"/>` : ''}`);
  if (siteArt) return siteArt;
  let o = `<path d="M0 90 Q30 80 60 86 Q90 92 120 84 L120 120 L0 120Z" fill="#2a3a22"/>`;
  if (/샘|연못|호수|웅덩이|우물|만/.test(k)) o += `<ellipse cx="60" cy="92" rx="34" ry="10" fill="${/검은|피/.test(k) ? '#2a1020' : '#5ab0e0'}"/><ellipse cx="60" cy="90" rx="20" ry="4" fill="#fff" opacity="0.3"/>`;
  if (/폭포/.test(k)) o += `<rect x="40" y="20" width="40" height="70" fill="#7a7a80"/><rect x="52" y="20" width="16" height="70" fill="#b0e0ff"/>${/거꾸로/.test(k) ? '<path d="M60 18 l-6 8 m6 -8 l6 8" stroke="#fff" stroke-width="2"/>' : ''}`;
  if (/돌|바위|기둥|계단/.test(k)) for (let i = 0; i < 5; i++) o += `<rect x="${16 + i * 20}" y="${50 - (i % 2) * 8}" width="10" height="${40 + (i % 2) * 8}" fill="#8a8a8a" stroke="#555"/>`;
  if (/나무|숲|꽃|덤불/.test(k)) o += `<rect x="55" y="54" width="10" height="36" fill="#5a3a20"/><circle cx="60" cy="46" r="26" fill="#3a7a3a"/><circle cx="46" cy="54" r="14" fill="#4a8a40"/><circle cx="74" cy="54" r="14" fill="#4a8a40"/>${/꽃/.test(k) ? '<circle cx="40" cy="86" r="3" fill="#f06090"/><circle cx="80" cy="88" r="3" fill="#f0d040"/>' : ''}`;
  if (/불|제단/.test(k)) o += `<rect x="42" y="72" width="36" height="18" fill="#6a6a6a"/><path d="M60 30 Q76 50 68 72 L52 72 Q44 50 60 30Z" fill="#ff8030"/><path d="M60 46 Q66 58 62 72 L58 72 Q54 58 60 46Z" fill="#ffe060"/>`;
  if (/얼음|궁전|성/.test(k)) o += `<path d="M30 90 L30 50 L40 40 L40 30 L50 40 L60 18 L70 40 L80 30 L80 40 L90 50 L90 90Z" fill="#cfe8f8" stroke="#8ab0d0"/>`;
  if (/탑/.test(k)) o += `<rect x="50" y="20" width="20" height="70" fill="#d8d0c0" stroke="#8a8070"/><path d="M46 22 L60 6 L74 22Z" fill="#8a6a50"/><rect x="57" y="40" width="6" height="8" fill="#ffd870"/>`;
  if (/동굴|구멍|굴/.test(k)) o += `<path d="M20 90 Q24 40 60 36 Q96 40 100 90Z" fill="#5a5a60"/><path d="M40 90 Q42 60 60 56 Q78 60 80 90Z" fill="#0a0a10"/>`;
  if (/산|봉우리|언덕/.test(k)) o += `<path d="M10 90 L50 30 L64 50 L80 34 L112 90Z" fill="#7a7a8a"/><path d="M50 30 L58 42 L44 42Z" fill="#fff"/>`;
  if (/구름|섬/.test(k)) o += `<path d="M30 56 L90 56 L74 80 L46 80Z" fill="#6a5a40"/><rect x="34" y="40" width="52" height="16" rx="8" fill="#5a8a40"/><ellipse cx="30" cy="70" rx="18" ry="8" fill="#fff" opacity="0.8"/><ellipse cx="92" cy="74" rx="16" ry="7" fill="#fff" opacity="0.8"/>`;
  if (/모래시계/.test(k)) o += `<path d="M44 26 L76 26 L62 58 L76 90 L44 90 L58 58Z" fill="#e8d8a0" stroke="#8a6a30" stroke-width="3"/>`;
  if (/별|빛|기둥|해가/.test(k)) o += `<rect x="54" y="0" width="12" height="90" fill="${glow}" opacity="0.4"/>`;
  if (/칼/.test(k)) o += `<path d="M58 30 L62 30 L62 80 L58 80Z" fill="#e8eef8"/><rect x="50" y="34" width="20" height="4" fill="#a08040"/>`;
  if (/하프|노래|메아리/.test(k)) for (let i = 0; i < 6; i++) o += `<line x1="${30 + i * 12}" y1="30" x2="${36 + i * 10}" y2="90" stroke="#e0d0a0" stroke-width="1.2"/>`;
  if (/무덤|뼈/.test(k)) o += `<path d="M40 90 L40 60 Q50 48 60 60 L60 90Z M66 90 L66 66 Q74 58 82 66 L82 90Z" fill="#9a9a90"/>`;
  if (s.sanctum) o += `<ellipse cx="30" cy="40" rx="26" ry="10" fill="#fff" opacity="0.6"/><ellipse cx="90" cy="30" rx="24" ry="9" fill="#fff" opacity="0.6"/><circle cx="60" cy="40" r="30" fill="${glow}" opacity="0.2"/>`;
  o += `<circle cx="${20 + r() * 80}" cy="${10 + r() * 20}" r="1.5" fill="#fff" opacity="0.8"/><circle cx="${20 + r() * 80}" cy="${10 + r() * 20}" r="1" fill="#fff" opacity="0.7"/>`;
  return svg(o, BG(s.sanctum ? '#5a6a8a' : s.mystery ? '#4a3a6a' : '#3a4a5a', '#0a0e18'));
}

// ── 불멸자 ──
const SYMBOL = {
  sea: 'M30 70 Q40 60 50 70 Q60 80 70 70 Q80 60 90 70', fire: 'M60 40 Q74 58 66 76 L54 76 Q46 58 60 40Z', earth: 'M36 76 L54 46 L62 58 L70 50 L86 76Z', sky: 'M34 58 Q50 46 66 58 Q78 66 86 56 M38 70 Q54 60 70 70',
  wild: 'M60 76 L60 52 M60 60 Q46 50 46 40 Q58 42 60 56 Q62 42 74 40 Q74 50 60 60', beast: 'M44 50 L50 76 L56 52 L62 78 L68 52 L76 76', death: 'M48 52 Q60 38 72 52 L72 66 L66 70 L54 70 L48 66Z', dream: 'M68 44 A16 16 0 1 0 72 72 A12 12 0 1 1 68 44Z',
  time: 'M46 42 L74 42 L62 58 L74 76 L46 76 L58 58Z', star: 'M60 40 L65 54 L80 54 L68 63 L72 78 L60 69 L48 78 L52 63 L40 54 L55 54Z', light: 'M60 46 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0', dark: 'M42 58 Q60 42 78 58 Q60 74 42 58Z',
  war: 'M50 44 L70 74 M70 44 L50 74', wisdom: 'M44 48 L60 44 L76 48 L76 74 L60 70 L44 74Z M60 44 L60 70', frost: 'M60 40 L60 78 M44 50 L76 68 M76 50 L44 68', life: 'M60 78 L60 56 Q48 52 50 42 Q60 44 60 56 Q60 44 70 42 Q72 52 60 56', fate: 'M40 50 Q60 70 80 50 M40 64 Q60 44 80 64', song: 'M52 72 a6 5 0 1 1 0.1 0 M58 72 L58 44 L72 40 L72 66 M72 66 a6 5 0 1 1 0.1 0',
};
export function immPortrait(im) {
  const d = DOMAIN[im.domain], c = d.color;
  const small = im.tier === 1, fallen = im.state === 'fallen' || (im.wounds || []).length >= 2;
  const s = small ? 0.8 : 1;
  let immortalOverlay = small ? `<rect x="13" y="13" width="94" height="94" rx="9" fill="none" stroke="${im.lord != null ? (DOMAIN[G.S.imms[im.lord]?.domain]?.color || c) : c}" stroke-width="3"/><rect width="120" height="120" fill="#071017" opacity="0.12"/>` : '';
  if (im.state === 'withdrawn') immortalOverlay += `<path d="M0 30 Q55 2 120 38 M0 92 Q65 70 120 90" fill="none" stroke="#b9d7e4" stroke-width="18" opacity="0.28"/>`;
  if (im.state === 'sealed') immortalOverlay += `<path d="M10 18 L108 100 M108 18 L10 100 M5 59 H115" fill="none" stroke="#b8bec5" stroke-width="4" opacity="0.83"/>`;
  if (im.state === 'fallen') immortalOverlay += `<rect width="120" height="120" fill="#5d0712" opacity="0.32"/><path d="M13 102 Q30 76 20 50 M106 100 Q91 77 100 43" fill="none" stroke="#d54c37" stroke-width="5" opacity="0.72"/>`;
  for (let i = 0; i < Math.min(5, (im.wounds || []).length); i++) immortalOverlay += `<path d="M${27+i*15} 13 L${32+i*14} 27 L${29+i*12} 36" fill="none" stroke="#201b22" stroke-width="2.5"/>`;
  const immArt = artPortrait('immortals', im.domain, immortalOverlay);
  if (immArt) return immArt;
  let o = `<circle cx="60" cy="60" r="${46 * s}" fill="${c}" opacity="${fallen ? 0.12 : 0.25}"/>`;
  o += `<circle cx="60" cy="60" r="${36 * s}" fill="none" stroke="${c}" stroke-width="3" ${(im.wounds || []).length ? 'stroke-dasharray="14 4 30 6 9 3"' : ''}/>`;
  o += `<path d="M${60 - 22 * s} 120 L60 ${60 + 4} L${60 + 22 * s} 120Z" fill="#f0f0f8" opacity="0.15"/>`;
  o += `<path d="${SYMBOL[im.domain] || SYMBOL.star}" fill="${/M\d+ \d+ Q|L\d+ \d+ M/.test(SYMBOL[im.domain]) && !/Z/.test(SYMBOL[im.domain]) ? 'none' : c}" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(${60 - 60 * s} ${60 - 60 * s}) scale(${s})"/>`;
  if (im.state === 'sealed') o += `<path d="M24 24 L96 96 M96 24 L24 96" stroke="#c0c0c0" stroke-width="2" opacity="0.6"/><circle cx="60" cy="60" r="40" fill="none" stroke="#c0c0c0" stroke-width="4" opacity="0.6"/>`;
  if (im.state === 'fallen') o += `<circle cx="60" cy="60" r="50" fill="#300010" opacity="0.45"/>`;
  return svg(o, BG(im.state === 'withdrawn' ? '#2a2a40' : '#3a3050', '#06060e'));
}
export function creatorPortrait() {
  const creatorArt = artPortrait('creator', 'creator');
  if (creatorArt) return creatorArt;
  let o = '';
  for (let i = 0; i < 5; i++) o += `<circle cx="60" cy="60" r="${12 + i * 10}" fill="none" stroke="#fff6d0" stroke-width="${2 - i * 0.3}" opacity="${0.9 - i * 0.15}"/>`;
  o += `<circle cx="60" cy="60" r="8" fill="#fffbe8"/>`;
  return svg(o, BG('#2a2a3a', '#000'));
}

// ── 하늘 ──
export function skyPortrait(key) {
  const S = G.S, b = [...S.sky.suns, ...S.sky.moons].find(x => x.key === key); if (!b) return '';
  if (artFiles.has('art/sky/night.webp')) {
    const sun = key.startsWith('sun'), radius = sun ? b.size * 2.2 : 14 + b.size * 2;
    const textureKey = sun ? 'sun-texture' : 'moon-texture';
    const texture = artFiles.has(`art/sky/${textureKey}.webp`) ? `<image href="${new URL(`sky/${textureKey}.webp`, artBase).href}" x="${60-radius}" y="${60-radius}" width="${radius*2}" height="${radius*2}" preserveAspectRatio="xMidYMid slice" opacity="0.68"/>` : '';
    let skyOverlay = `<defs><clipPath id="skyclip-${key}"><circle cx="60" cy="60" r="${radius}"/></clipPath></defs><circle cx="60" cy="60" r="${radius+10}" fill="${b.color}" opacity="0.2"/><g clip-path="url(#skyclip-${key})"><circle cx="60" cy="60" r="${radius}" fill="${b.color}"/>${texture}</g>`;
    if (!sun) { const day=S.year*384+S.month*32+16,a=moonAngle(b,day)/(Math.PI*2),d=2*radius*(1-2*Math.abs(a-0.5)),dir=a<0.5?1:-1;skyOverlay+=`<circle cx="${60-dir*(2*radius-d)}" cy="60" r="${radius}" fill="#070b17" opacity="0.9" clip-path="url(#skyclip-${key})"/>` }
    return artPortrait('sky','night',skyOverlay);
  }
  let o = '';
  for (let i = 0; i < 18; i++) { const r = rnd(key + i); o += `<circle cx="${r() * 120}" cy="${r() * 120}" r="${r() * 1.2 + 0.3}" fill="#fff" opacity="0.7"/>`; }
  if (key.startsWith('sun')) o += `<circle cx="60" cy="60" r="44" fill="${b.color}" opacity="0.18"/><circle cx="60" cy="60" r="${b.size * 2.2}" fill="${b.color}"/>`;
  else {
    const day = S.year * 384 + S.month * 32 + 16, a = moonAngle(b, day) / (Math.PI * 2);
    const R = 14 + b.size * 2, d = 2 * R * (1 - 2 * Math.abs(a - 0.5)), dir = a < 0.5 ? 1 : -1;
    o += `<clipPath id="mc${key}"><circle cx="60" cy="60" r="${R}"/></clipPath><circle cx="60" cy="60" r="${R + 10}" fill="${b.color}" opacity="0.12"/><circle cx="60" cy="60" r="${R}" fill="${b.color}"/><circle cx="${60 - dir * (2 * R - d)}" cy="60" r="${R}" fill="#0a0a18" opacity="0.88" clip-path="url(#mc${key})"/>`;
  }
  return svg(o, BG('#141a34', '#02030a'));
}

// ── 몬스터 무리: 무리 지은 실루엣 셋, 종류마다 다른 표식 ──
export function hordePortrait(h) {
  const r = rnd('w' + h.id), k = h.kind;
  const edge = h.moral > 0.2 ? '#79cdb1' : h.moral < -0.2 ? '#dc685c' : '#a8aaaf';
  let hordeOverlay = rim(edge, 2);
  hordeOverlay += `<circle cx="47" cy="60" r="2" fill="${edge}"/><circle cx="73" cy="60" r="2" fill="${edge}"/>`;
  if (h.size >= 500) hordeOverlay += `<path d="M7 102 Q12 69 23 75 L31 109 M89 107 L98 73 Q109 71 115 106" fill="#111923" opacity="0.72"/>`;
  if (h.master) hordeOverlay += `<circle cx="102" cy="19" r="9" fill="none" stroke="#f1d17b" stroke-width="3"/>`;
  if (h.gone != null) hordeOverlay += dim(0.52);
  const hordeArt = artPortrait('hordes', artSlug(k), hordeOverlay);
  if (hordeArt) return hordeArt;
  const col = /고블린/.test(k) ? '#6a9a3a' : /오크/.test(k) ? '#6a7a5a' : /트롤|가고일|돌/.test(k) ? '#7a8078' : /오우거|외눈/.test(k) ? '#a07a5a' : /해골|기사단/.test(k) ? '#d8d0b8' : /구울|쥐/.test(k) ? '#7a7a6a' : /요정|반딧불|빛의/.test(k) ? '#e8e0a0' : /인어|상어/.test(k) ? '#3a8a9a' : /도마뱀|개구리|뱀/.test(k) ? '#5a8a4a' : /악마|임프|불꽃/.test(k) ? '#c04a2a' : /서리/.test(k) ? '#b8d8f0' : /그림자|거미/.test(k) ? '#4a3a5a' : pick(r, ['#8a6a4a', '#6a5a7a', '#7a7a4a']);
  const hab = /인어|상어/.test(k) ? BG('#2a5a7a', '#0a1a2a') : /요정|나무|사티로스|늑대/.test(k) ? BG('#3a5a2a', '#0e180a') : /해골|구울|기사단|쥐/.test(k) ? BG('#5a5050', '#1a1414') : /서리|눈 요정/.test(k) ? BG('#8aa8c0', '#2a3a4a') : /하이에나|모래|뱀 인간/.test(k) ? BG('#c8a070', '#4a3020') : BG('#6a6a7a', '#1a1a24');
  const big = /트롤|오우거|거인|나무 수호자|미노|악마/.test(k) ? 1.35 : /고블린|코볼트|그렘린|임프|요정|반딧불/.test(k) ? 0.75 : 1;
  const eye = h.moral > 0.2 ? '#a0e0ff' : '#ff5030';
  const fig = (x, s) => {
    const y = 108;
    let f = `<path d="M${x - 10 * s} ${y} L${x - 8 * s} ${y - 34 * s} Q${x} ${y - 42 * s} ${x + 8 * s} ${y - 34 * s} L${x + 10 * s} ${y}Z" fill="${col}"/><circle cx="${x}" cy="${y - 44 * s}" r="${9 * s}" fill="${col}"/>`;
    if (/고블린|요정/.test(k)) f += `<path d="M${x - 8 * s} ${y - 46 * s} L${x - 18 * s} ${y - 52 * s} L${x - 7 * s} ${y - 40 * s}Z M${x + 8 * s} ${y - 46 * s} L${x + 18 * s} ${y - 52 * s} L${x + 7 * s} ${y - 40 * s}Z" fill="${col}"/>`;
    if (/미노|악마|사티로스|임프/.test(k)) f += `<path d="M${x - 6 * s} ${y - 50 * s} Q${x - 14 * s} ${y - 62 * s} ${x - 8 * s} ${y - 66 * s} M${x + 6 * s} ${y - 50 * s} Q${x + 14 * s} ${y - 62 * s} ${x + 8 * s} ${y - 66 * s}" stroke="#e8e0c8" stroke-width="${2.5 * s}" fill="none"/>`;
    if (/하피|가고일|임프|빛의 날개|숲 요정|반딧불|그리핀/.test(k)) f += `<path d="M${x - 6 * s} ${y - 30 * s} Q${x - 26 * s} ${y - 50 * s} ${x - 24 * s} ${y - 22 * s}Z M${x + 6 * s} ${y - 30 * s} Q${x + 26 * s} ${y - 50 * s} ${x + 24 * s} ${y - 22 * s}Z" fill="${col}" opacity="0.8"/>`;
    if (/켄타우로스/.test(k)) f += `<ellipse cx="${x + 10 * s}" cy="${y - 10 * s}" rx="${16 * s}" ry="${8 * s}" fill="${col}"/>`;
    if (/거미/.test(k)) for (let i = 0; i < 3; i++) f += `<path d="M${x} ${y - 14 * s} L${x - 18 * s} ${y - (4 - i * 6) * s} M${x} ${y - 14 * s} L${x + 18 * s} ${y - (4 - i * 6) * s}" stroke="${col}" stroke-width="${2 * s}"/>`;
    if (/외눈/.test(k)) f += `<circle cx="${x}" cy="${y - 45 * s}" r="${3 * s}" fill="#ffe040"/>`;
    else f += `<circle cx="${x - 3 * s}" cy="${y - 45 * s}" r="${1.5 * s}" fill="${eye}"/><circle cx="${x + 3 * s}" cy="${y - 45 * s}" r="${1.5 * s}" fill="${eye}"/>`;
    if (/오크|홉고블린|기사단|해골/.test(k)) f += `<path d="M${x + 12 * s} ${y - 10 * s} L${x + 14 * s} ${y - 50 * s}" stroke="#c8c8d0" stroke-width="${2 * s}"/>`;
    return f;
  };
  let o = fig(32, big * 0.8) + fig(88, big * 0.8) + fig(60, big);
  if (h.master) o += `<circle cx="100" cy="18" r="7" fill="none" stroke="#ffd34a" stroke-width="2"/>`;
  if (h.gone != null) o += `<rect width="120" height="120" fill="#000" opacity="0.45"/>`;
  return svg(o, hab);
}

// 드래곤 초상: 코덱스 그림(art/dragons/<속성>.webp)이 있으면 그것을, 없으면 SVG로 그린다
export function dragonPortrait(d) {
  const K = DRAGON_KINDS[d.from] || {};
  const col = K.color || '#d0b060';
  let ov = '';
  if (!d.alive) ov += dim(0.48) + `<path d="M15 105 L105 15" stroke="#c4b6ad" stroke-width="3" opacity="0.75"/>`;
  if ((d.wounds || []).length) ov += `<path d="M86 24 L70 54 M96 40 L84 66" fill="none" stroke="#8a1a14" stroke-width="3" opacity="0.8"/>`;
  const art = artPortrait('dragons', d.from, ov);
  if (art) return art;
  const bg = BG(col, '#0a0c12');
  const r = rnd('d' + d.id);
  const wing = `<path d="M50 62 Q16 22 4 48 Q18 42 22 54 Q30 44 36 58 Q42 50 48 66Z" fill="${col}" opacity="0.85"/><path d="M70 62 Q104 22 116 48 Q102 42 98 54 Q90 44 84 58 Q78 50 72 66Z" fill="${col}" opacity="0.85"/>`;
  const body = `<path d="M44 66 Q60 58 76 66 Q84 86 70 104 Q60 112 48 104 Q36 86 44 66Z" fill="${col}"/>`;
  const neck = `<path d="M54 68 Q50 40 66 24 L88 12 L70 22 Q58 34 62 66Z" fill="${col}"/>`;
  const head = `<path d="M62 22 Q74 8 94 10 L108 6 L96 16 Q90 26 74 28Z" fill="${col}"/><circle cx="84" cy="16" r="3" fill="${d.moral < -0.3 ? '#ff5230' : '#fff6d0'}"/>`;
  const horn = `<path d="M70 14 L62 2 L74 10Z M78 10 L74 0 L84 8Z" fill="#efe2c4"/>`;
  const tail = `<path d="M54 104 Q44 118 22 116 Q40 112 46 98Z" fill="${col}" opacity="0.9"/>`;
  const glow = `<circle cx="100" cy="14" r="${8 + r() * 4}" fill="${col}" opacity="0.28"/>`;
  return svg(`${glow}${wing}${tail}${body}${neck}${head}${horn}`, bg);
}
