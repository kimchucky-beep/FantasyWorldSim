// 이야기꾼의 "브라우저 직접 연결": 게임 서버(tools/serve.py) 없이 열렸을 때(예: GitHub Pages)
// 브라우저가 LLM API를 바로 부른다. tools/llm.py와 같은 모양의 상태·설정·결과를 돌려준다.
// API 키는 이 브라우저의 저장소(localStorage)에만 남고, 게임 저장 파일이나 다른 곳으로 가지 않는다.
// Claude Code·Codex(구독)는 컴퓨터에서 도는 프로그램이라 여기서는 부를 수 없다.

const KEY = 'newworld.llm.direct';
const CALLS_KEY = 'newworld.llm.calls';
const FEATURES = { saga: true, epoch: true, desc: false };

const PROVIDERS = {
  'off':         { name: '끄기 (코드가 만든 문장만)', kind: 'off' },
  'claude-code': { name: 'Claude Code (Claude 구독)', kind: 'cli', why: '게임 서버(python tools/serve.py)로 열었을 때만 쓸 수 있습니다' },
  'codex':       { name: 'Codex (ChatGPT 구독)', kind: 'cli', why: '게임 서버(python tools/serve.py)로 열었을 때만 쓸 수 있습니다' },
  'anthropic':   { name: 'Claude API (Anthropic)', kind: 'api', models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'], model: 'claude-opus-5-5' },
  'openai':      { name: 'OpenAI API', kind: 'api', models: [], model: '' },
  'gemini':      { name: 'Gemini API (Google)', kind: 'api', models: [], model: '' },
  'ollama':      { name: 'Ollama (이 컴퓨터의 로컬 모델)', kind: 'local', models: [], model: '' },
};

function load() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { c = {}; }
  c.provider = c.provider || 'off'; c.models = c.models || {}; c.keys = c.keys || {};
  c.features = { ...FEATURES, ...(c.features || {}) }; c.perHour = c.perHour || 20; c.ollamaUrl = c.ollamaUrl || 'http://127.0.0.1:11434';
  return c;
}
function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* 저장소를 못 쓰면 이번 창에서만 기억한다 */ } }
function calls() { try { return (JSON.parse(localStorage.getItem(CALLS_KEY) || '[]') || []).filter(t => Date.now() - t < 3600e3); } catch { return []; } }
function addCall() { const a = calls(); a.push(Date.now()); try { localStorage.setItem(CALLS_KEY, JSON.stringify(a)); } catch { } }

async function ollamaTags(url) {
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
    const r = await fetch(url.replace(/\/$/, '') + '/api/tags', { signal: ctl.signal }); clearTimeout(t);
    if (!r.ok) return null;
    return ((await r.json()).models || []).map(m => m.name).filter(Boolean);
  } catch { return null; }
}

// probeOllama: 설정 창을 열었을 때나 Ollama를 고른 때만 찾아본다(그 밖에는 콘솔에 연결 거부가 쌓이지 않게).
export async function directStatus(probeOllama = false) {
  const c = load(), out = {};
  for (const [p, info] of Object.entries(PROVIDERS)) {
    const s = { name: info.name, kind: info.kind, models: [...(info.models || [])], defaultModel: info.model || '', ready: true, why: '' };
    if (info.kind === 'cli') { s.ready = false; s.why = info.why; }
    else if (info.kind === 'api') { s.ready = !!c.keys[p]; s.why = s.ready ? '' : 'API 키를 넣으세요 (이 브라우저에만 저장됩니다)'; s.keySource = c.keys[p] ? '이 브라우저' : ''; }
    else if (p === 'ollama') {
      const tags = (probeOllama || c.provider === 'ollama') ? await ollamaTags(c.ollamaUrl) : null;
      if (tags == null) { s.ready = false; s.why = `Ollama에 닿지 못했습니다. 켜져 있는지, 그리고 OLLAMA_ORIGINS에 이 페이지 주소를 허락했는지 확인하세요 (${c.ollamaUrl})`; }
      else { s.models = tags; s.defaultModel = tags[0] || ''; s.why = tags.length ? '' : '받아 둔 모델이 없습니다 (예: ollama pull qwen2.5:14b)'; }
    }
    out[p] = s;
  }
  return {
    direct: true, providers: out,
    config: { provider: c.provider, models: c.models, features: c.features, perHour: c.perHour, ollamaUrl: c.ollamaUrl, hasKey: { anthropic: !!c.keys.anthropic, openai: !!c.keys.openai, gemini: !!c.keys.gemini } },
    usedLastHour: calls().length,
  };
}

export async function directConfig(body) {
  const c = load();
  for (const k of ['provider', 'perHour', 'ollamaUrl']) if (k in body) c[k] = body[k];
  if (body.features) for (const [k, v] of Object.entries(body.features)) if (k in FEATURES) c.features[k] = !!v;
  if (body.models) for (const [k, v] of Object.entries(body.models)) if (k in PROVIDERS) c.models[k] = String(v);
  for (const [p, v] of Object.entries(body.keys || {})) {  // 빈 값은 그대로, '-'는 지운다
    if (v === '-') delete c.keys[p]; else if (v) c.keys[p] = String(v).trim();
  }
  save(c);
  return directStatus(true);
}

async function postJSON(url, body, headers, timeoutMs = 180000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctl.signal }); }
  catch (e) { throw new Error(e.name === 'AbortError' ? '응답이 너무 늦습니다' : '연결하지 못했습니다 (인터넷, 또는 브라우저 직접 호출 차단)'); }
  finally { clearTimeout(t); }
  let d = null; try { d = await r.json(); } catch { }
  if (!r.ok) {
    const msg = d?.error?.message || d?.error?.status || d?.message || '';
    if (r.status === 401) throw new Error('API 키가 올바르지 않습니다');
    if (r.status === 403) throw new Error('이 API 키로는 쓸 수 없습니다' + (msg ? ` (${msg})` : ''));
    if (r.status === 404) throw new Error('모델을 찾을 수 없습니다' + (msg ? ` (${msg})` : ''));
    if (r.status === 429) throw new Error('요청이 너무 잦거나 한도를 넘었습니다. 잠시 뒤 다시 시도하세요');
    throw new Error(`API 오류 ${r.status}${msg ? ': ' + msg : ''}`);
  }
  return d;
}

async function callAnthropic(c, model, system, prompt, maxTokens) {
  // Anthropic Messages API. 브라우저에서 직접 부를 때는 이 머리말로 허락을 밝혀야 한다.
  const d = await postJSON('https://api.anthropic.com/v1/messages',
    { model, max_tokens: Math.max(1024, maxTokens), system, messages: [{ role: 'user', content: prompt }] },
    { 'x-api-key': c.keys.anthropic, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' });
  if (d.stop_reason === 'refusal') throw new Error('모델이 이 글쓰기를 거절했습니다');
  return (d.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
}
async function callOpenAI(c, model, system, prompt, maxTokens) {
  if (!model) throw new Error('OpenAI 모델 이름을 설정에 넣으세요');
  const d = await postJSON('https://api.openai.com/v1/chat/completions',
    { model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }], max_completion_tokens: maxTokens },
    { Authorization: 'Bearer ' + c.keys.openai });
  return d.choices?.[0]?.message?.content || '';
}
async function callGemini(c, model, system, prompt, maxTokens) {
  if (!model) throw new Error('Gemini 모델 이름을 설정에 넣으세요');
  const d = await postJSON(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens } },
    { 'x-goog-api-key': c.keys.gemini });
  return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
}
async function callOllama(c, model, system, prompt) {
  if (!model) throw new Error('Ollama 모델을 고르세요');
  const d = await postJSON(c.ollamaUrl.replace(/\/$/, '') + '/api/chat',
    { model, stream: false, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }, {}, 600000);
  return d.message?.content || '';
}

export async function directGenerate(body) {
  const c = load(), p = body.provider || c.provider;
  if (!p || p === 'off') return { error: 'off', message: '이야기꾼이 꺼져 있습니다' };
  if (PROVIDERS[p]?.kind === 'cli') return { error: 'fail', message: PROVIDERS[p].why };
  if (!body.test && !body.manual && calls().length >= (c.perHour || 20)) return { error: 'budget', message: `한 시간 한도(${c.perHour}번)에 이르렀습니다` };
  const model = (c.models[p] || '').trim() || PROVIDERS[p]?.model || (p === 'ollama' ? ((await ollamaTags(c.ollamaUrl)) || [])[0] : '');
  const system = body.system || '', prompt = body.prompt || '', mt = body.maxTokens || 3000;
  try {
    let text;
    if (p === 'anthropic') { if (!c.keys.anthropic) throw new Error('API 키를 넣으세요'); text = await callAnthropic(c, model, system, prompt, mt); }
    else if (p === 'openai') { if (!c.keys.openai) throw new Error('API 키를 넣으세요'); text = await callOpenAI(c, model, system, prompt, mt); }
    else if (p === 'gemini') { if (!c.keys.gemini) throw new Error('API 키를 넣으세요'); text = await callGemini(c, model, system, prompt, mt); }
    else if (p === 'ollama') text = await callOllama(c, model, system, prompt);
    else return { error: 'fail', message: '알 수 없는 연결 방식' };
    text = (text || '').trim();
    if (!text) return { error: 'fail', message: '빈 답이 왔습니다' };
    if (!body.test) addCall();
    return { text, provider: p, model };
  } catch (e) { return { error: 'fail', message: String(e.message || e) }; }
}

export function directTest() {
  return directGenerate({ test: true, maxTokens: 300, system: '너는 판타지 세계의 이야기꾼이다. 한국어로 한 문장만 답하라.', prompt: '해가 둘, 달이 셋 뜨는 세계의 새벽을 한 문장으로 그려라.' });
}
