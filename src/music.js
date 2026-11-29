// 배경음악: 음원 없이 Web Audio로 그 자리에서 연주하는 음악.
// 세계의 분위기(지금 시대·큰 사건)에 따라 곡의 결이 바뀌고, 바뀔 때는 천천히 겹쳐 넘어간다.
// 시뮬레이션과는 따로 돈다(난수도 따로 쓴다).

// 분위기: 음계(반음 간격), 화음 진행(음계의 몇째 음에서 시작), 빠르기, 소리의 결
const MOODS = {
  calm:   { name: '평화',  root: 50, scale: [0, 2, 4, 7, 9, 12, 14, 16], prog: [0, 3, 4, 2], bpm: 66, pad: 'triangle', cutoff: 1400, arp: 0.55, bell: 0.08, drum: 0 },
  mystic: { name: '신비',  root: 52, scale: [0, 2, 4, 6, 7, 9, 11, 12], prog: [0, 1, 4, 3], bpm: 58, pad: 'sine', cutoff: 2600, arp: 0.7, bell: 0.25, drum: 0 },
  war:    { name: '전쟁',  root: 45, scale: [0, 2, 3, 5, 7, 8, 10, 12], prog: [0, 5, 6, 4], bpm: 92, pad: 'sawtooth', cutoff: 900, arp: 0.45, bell: 0, drum: 1 },
  dark:   { name: '어둠',  root: 40, scale: [0, 1, 3, 5, 7, 8, 10, 12], prog: [0, 1, 0, 6], bpm: 52, pad: 'sawtooth', cutoff: 520, arp: 0.2, bell: 0.04, drum: 0.4 },
  sorrow: { name: '애도',  root: 47, scale: [0, 2, 3, 5, 7, 9, 10, 12], prog: [0, 3, 5, 4], bpm: 54, pad: 'triangle', cutoff: 1000, arp: 0.35, bell: 0.12, drum: 0 },
  dawn:   { name: '태초',  root: 43, scale: [0, 7, 12, 14, 19, 24], prog: [0, 0, 1, 0], bpm: 44, pad: 'sine', cutoff: 1800, arp: 0.15, bell: 0.2, drum: 0 },
};
// 시대·사건의 열쇠 → 분위기
export function moodFor(S) {
  if (!S) return 'dawn';
  const e = S.epoch && S.year < S.epoch.until ? S.epoch.key : null;
  if (e === 'darkhost') return 'dark';
  if (e === 'conjunction') return 'mystic';
  if (e === 'plague' || e === 'winter' || e === 'flood' || e === 'volcano') return 'sorrow';
  if (S.era !== 'mortal') return 'dawn';
  const a = S.ages && S.ages[S.ages.length - 1];
  const k = a ? a.key : 'dawn';
  return ({ war: 'war', conquest: 'war', ruin: 'war', beast: 'war', dark: 'dark', magic: 'mystic', progress: 'mystic', godsleft: 'sorrow', leave: 'sorrow', divide: 'sorrow', peace: 'calm', pioneer: 'calm', unify: 'calm', hero: 'calm', hegemon: 'calm', dawn: 'calm', epoch: 'sorrow' })[k] || 'calm';
}

let ctx = null, master = null, verb = null, cur = null, timer = null, volume = 0.5, on = false, moodKey = 'calm', step = 0, nextT = 0;
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function makeVerb() {
  const len = ctx.sampleRate * 3.2, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const v = ctx.createConvolver(); v.buffer = buf; return v;
}
function init() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  verb = makeVerb(); const wet = ctx.createGain(); wet.gain.value = 0.55; verb.connect(wet); wet.connect(master);
}
// 한 곡(분위기)의 버스: 바뀔 때 새 버스를 만들고 옛 버스는 천천히 줄인다
function newBus() {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(master); g.connect(verb);
  g.gain.setTargetAtTime(1, ctx.currentTime, 2.5);
  return g;
}
function voice(bus, { f, t, dur, type = 'sine', gain = 0.1, a = 0.02, r = 0.5, cutoff = 4000, detune = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 0.4;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.setTargetAtTime(0, t + Math.max(a, dur - r), r / 3);
  o.connect(lp); lp.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + r + 0.5);
}
function drum(bus, t, low) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(low ? 90 : 160, t); o.frequency.exponentialRampToValueAtTime(low ? 38 : 70, t + 0.25);
  g.gain.setValueAtTime(low ? 0.5 : 0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.5);
  if (!low) { // 북가죽 소리
    const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.15, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const ng = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; ng.gain.value = 0.06;
    n.buffer = b; n.connect(bp); bp.connect(ng); ng.connect(bus); n.start(t);
  }
}

// 한 박자씩 앞을 내다보며 음을 깔아 둔다
function schedule() {
  if (!on || !ctx) return;
  const M = MOODS[moodKey], beat = 60 / M.bpm;
  while (nextT < ctx.currentTime + 0.6) {
    const t = nextT, bar = Math.floor(step / 8), inBar = step % 8;
    const deg = M.prog[bar % M.prog.length], sc = M.scale;
    const note = i => M.root + sc[(deg + i) % sc.length] + 12 * Math.floor((deg + i) / sc.length);
    // 마디 첫 박: 화음 패드 (세 음, 살짝 어긋난 두 겹)
    if (inBar === 0) for (const i of [0, 2, 4]) for (const dt of [-6, 6]) voice(cur, { f: mtof(note(i)), t, dur: beat * 8, type: M.pad, gain: M.pad === 'sawtooth' ? 0.018 : 0.035, a: beat * 2, r: beat * 3, cutoff: M.cutoff, detune: dt });
    // 낮은 음
    if (inBar === 0 || (M.drum && inBar === 4)) voice(cur, { f: mtof(note(0) - 12), t, dur: beat * 4, type: 'sine', gain: 0.09, a: 0.05, r: beat * 2, cutoff: 600 });
    // 아르페지오·선율: 확률로 듬성듬성
    if (rnd() < M.arp && inBar % (M.bpm > 80 ? 1 : 2) === 0) voice(cur, { f: mtof(note(Math.floor(rnd() * 6)) + 12), t, dur: beat * 1.5, type: 'triangle', gain: 0.05, a: 0.01, r: beat, cutoff: 3200 });
    // 종소리
    if (rnd() < M.bell / 2) { const f = mtof(note(Math.floor(rnd() * 5)) + 24); voice(cur, { f, t, dur: beat * 3, type: 'sine', gain: 0.035, a: 0.005, r: beat * 3 }); voice(cur, { f: f * 2.76, t, dur: beat * 2, type: 'sine', gain: 0.01, a: 0.005, r: beat * 2 }); }
    // 북
    if (M.drum && rnd() < M.drum) { if (inBar === 0 || inBar === 4) drum(cur, t, true); else if (inBar === 6 || (inBar === 7 && rnd() < 0.4)) drum(cur, t, false); }
    nextT += beat; step++;
  }
}

export function setMood(key) {
  if (!MOODS[key] || key === moodKey && cur) return;
  moodKey = key;
  if (!ctx || !on) return;
  const old = cur; cur = newBus(); step = 0;
  if (old) { old.gain.setTargetAtTime(0, ctx.currentTime, 2.5); setTimeout(() => old.disconnect(), 12000); }
}
export function musicOn() { return on; }
export function moodName() { return MOODS[moodKey].name; }
export function setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master && on) master.gain.setTargetAtTime(volume * 0.6, ctx.currentTime, 0.3); }
export function toggleMusic(startMood) {
  init();
  on = !on;
  if (on) {
    ctx.resume(); moodKey = startMood || moodKey; cur = newBus(); step = 0; nextT = ctx.currentTime + 0.1;
    master.gain.setTargetAtTime(volume * 0.6, ctx.currentTime, 1);
    timer = setInterval(schedule, 150);
  } else {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    clearInterval(timer); timer = null;
    setTimeout(() => { if (!on && ctx) ctx.suspend(); }, 1500);
  }
  return on;
}
