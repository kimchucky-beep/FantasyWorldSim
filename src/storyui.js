// 이야기꾼 설정 창: 연결 방식 고르기, 모델, API 키, 맡길 일 스위치, 한 시간 한도, 연결 시험
import { G } from './state.js';
import { storyState, refreshStatus, saveConfig, testConnection } from './storyteller.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FEAT = { saga: ['이야기책 각색', '큰 전쟁·영웅의 일생·나라의 흥망이 엮이면 신화체로 다시 씁니다'], talk: ['모험가 모드의 대화', '모험가가 닿은 곳에서 주민·은자·불멸자가 자기 말로 이야기합니다'], epoch: ['큰 사건의 선포문', '대역병·마왕군의 침공 같은 큰 사건이 시작되는 장면을 씁니다'], desc: ['새로 생긴 것의 묘사', '새 괴수·보물·종족·몬스터 무리를 목격담처럼 묘사합니다 (호출이 가장 잦습니다)'] };
const KIND = { off: '', cli: '구독으로 연결 (API 키 필요 없음)', api: 'API (쓴 만큼 요금)', local: '이 컴퓨터에서 (무료)' };

export function storyButtonText() {
  const s = storyState(), c = s.status?.config;
  if (!s.status) return '✒ 이야기꾼';
  if (!c || c.provider === 'off') return '✒ 이야기꾼';
  if (s.busy || s.queue.length) return `✒ 쓰는 중… (${s.queue.length + (s.busy ? 1 : 0)})`;
  if (s.error) return '✒ 이야기꾼: 오류';
  return `✒ ${s.status.providers[c.provider]?.name.split(' (')[0]}`;
}

export async function openStorySettings() {
  let dlg = document.getElementById('llmDlg');
  if (!dlg) { dlg = document.createElement('div'); dlg.id = 'llmDlg'; dlg.className = 'dlg'; document.body.appendChild(dlg); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.hidden = true; }); }
  dlg.hidden = false;
  dlg.innerHTML = '<div class="dlgbox llmbox"><p class="muted">연결 상태를 살피는 중…</p></div>';
  const S = await refreshStatus(true);
  if (!S) { dlg.innerHTML = `<div class="dlgbox llmbox"><h1>이야기꾼</h1><p>게임 서버에 닿지 못했습니다. 이야기꾼은 <code>python tools/serve.py 8150</code>으로 연 게임에서만 쓸 수 있습니다.</p><div class="row"><button id="llmClose">닫기</button></div></div>`; dlg.querySelector('#llmClose').onclick = () => dlg.hidden = true; return; }
  render(dlg, S);
}

function render(dlg, S) {
  const c = S.config, P = S.providers, cur = c.provider;
  const st = storyState();
  const group = k => Object.entries(P).filter(([, v]) => v.kind === k);
  const opt = ([id, v]) => `<label class="llm-p ${cur === id ? 'on' : ''}"><input type="radio" name="llmProv" value="${id}" ${cur === id ? 'checked' : ''}><b>${esc(v.name)}</b> ${v.ready ? '<span class="ok">준비됨</span>' : `<span class="no">${esc(v.why)}</span>`}</label>`;
  const p = P[cur] || P.off;
  const models = p.models || [], model = c.models?.[cur] ?? '';
  dlg.innerHTML = `<div class="dlgbox llmbox">
    <h1>✒ 이야기꾼</h1>
    <p class="muted">게임이 LLM에게 글을 부탁합니다. 역사(시뮬레이션)는 그대로 두고 <b>글만</b> 씁니다. 쓴 글은 세계와 함께 저장되어 다시 부르지 않습니다. 끄면 코드가 만든 문장으로 돌아갑니다.</p>
    ${S.direct ? `<p class="llm-direct">🌐 <b>브라우저 직접 연결</b> — 게임 서버 없이 열려 있어 이 브라우저가 LLM을 바로 부릅니다. API(Claude·OpenAI·Gemini)와 Ollama를 쓸 수 있고, 구독(Claude Code·Codex)은 <code>python tools/serve.py</code>로 열었을 때만 됩니다.</p>` : ''}
    <h3>연결 방식</h3>
    ${opt(['off', P.off])}
    <div class="llm-g">${KIND.cli}${S.direct ? ' — 게임 서버로 열었을 때만' : ''}</div>${group('cli').map(opt).join('')}
    <div class="llm-g">${KIND.api}</div>${group('api').map(opt).join('')}
    <div class="llm-g">${KIND.local}</div>${group('local').map(opt).join('')}
    ${cur !== 'off' ? `<h3>모델</h3>
      <div class="row"><input id="llmModel" list="llmModels" value="${esc(model || p.defaultModel || '')}" placeholder="${esc(p.defaultModel || '모델 이름')}"><datalist id="llmModels">${models.map(m => `<option value="${esc(m)}">`).join('')}</datalist></div>
      <p class="muted small">${cur === 'claude-code' ? '비워 두면 Claude Code의 기본 모델을 씁니다. opus·sonnet·haiku로 고를 수 있습니다.' : cur === 'codex' ? '이 컴퓨터의 Codex가 쓸 수 있는 모델 가운데 고릅니다. (ChatGPT 계정에서 안 되는 모델은 오류가 납니다)' : cur === 'anthropic' ? 'claude-opus-5-5가 가장 잘 쓰고, sonnet·haiku는 더 싸고 빠릅니다.' : cur === 'ollama' ? '받아 둔 모델 가운데 고릅니다. 한국어를 잘하는 큰 모델일수록 좋습니다.' + (S.direct ? ' 웹에서 부르려면 Ollama를 켤 때 OLLAMA_ORIGINS에 이 페이지 주소를 허락해야 합니다.' : '') : '쓰려는 모델 이름을 정확히 넣으세요.'}</p>` : ''}
    ${p.kind === 'api' ? `<h3>API 키</h3>
      <div class="row"><input id="llmKey" type="password" autocomplete="off" placeholder="${c.hasKey?.[cur] ? '저장됨 — 바꿀 때만 넣으세요' : (p.keySource === '환경 변수' ? '환경 변수의 키를 씁니다' : '여기에 붙여 넣기')}">${c.hasKey?.[cur] ? '<button id="llmKeyDel" title="저장한 키 지우기">키 지우기</button>' : ''}</div>
      <p class="muted small">${S.direct
        ? '키는 <b>이 브라우저에만</b> 저장되고, 세계 저장 파일이나 다른 곳으로 가지 않습니다. 그래도 서버에 두는 것보다는 덜 안전하니, <b>여럿이 쓰는 컴퓨터에서는 다 쓴 뒤 「키 지우기」</b>를 누르세요. 쓸 금액 한도를 걸어 둔 키를 권합니다.'
        : `키는 이 컴퓨터의 <code>llm.local.json</code>에만 저장되고(깃에 올라가지 않음) 브라우저로 돌아오지 않습니다. 환경 변수(${cur === 'anthropic' ? 'ANTHROPIC_API_KEY' : cur === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'})를 써도 됩니다.`}</p>` : ''}
    ${cur === 'ollama' ? `<h3>Ollama 주소</h3><div class="row"><input id="llmOllama" value="${esc(c.ollamaUrl)}"></div>` : ''}
    <h3>맡길 일</h3>
    ${Object.entries(FEAT).map(([k, [n, d]]) => `<label class="llm-f"><input type="checkbox" data-feat="${k}" ${c.features[k] ? 'checked' : ''}><b>${n}</b><span class="muted"> — ${d}</span></label>`).join('')}
    <h3>비용 아끼기</h3>
    <div class="row">한 시간에 최대 <input id="llmHour" type="number" min="1" max="500" value="${c.perHour}" style="width:70px"> 번 <span class="muted">(지난 한 시간 ${S.usedLastHour}번)</span></div>
    <p class="muted small">새로 생긴 것의 묘사는 힘이 센 괴수·보물, 지성 종족, 불멸자가 빚은 무리처럼 중요한 것에만 씁니다. 같은 글은 두 번 부르지 않습니다.</p>
    <div id="llmMsg" class="muted">${st.error ? '최근 오류: ' + esc(st.error) : st.done ? `지금까지 ${st.done}편을 썼습니다. 마지막: ${esc(st.last)}` : ''}</div>
    <div class="row"><button id="llmSave" class="primary">저장</button><button id="llmTest" ${cur === 'off' ? 'disabled' : ''}>연결 시험</button><button id="llmGuide">연결 안내</button><button id="llmClose">닫기</button></div>
  </div>`;
  const collect = () => {
    const prov = dlg.querySelector('input[name=llmProv]:checked')?.value || 'off';
    const out = { provider: prov, features: {}, perHour: +dlg.querySelector('#llmHour').value || 30 };
    dlg.querySelectorAll('[data-feat]').forEach(x => out.features[x.dataset.feat] = x.checked);
    const m = dlg.querySelector('#llmModel'); if (m && prov === cur) out.models = { [prov]: m.value.trim() };
    const k = dlg.querySelector('#llmKey'); if (k && k.value.trim() && prov === cur) out.keys = { [prov]: k.value.trim() };
    const o = dlg.querySelector('#llmOllama'); if (o) out.ollamaUrl = o.value.trim();
    return out;
  };
  dlg.querySelectorAll('input[name=llmProv]').forEach(r => r.onchange = async () => { const s2 = await saveConfig(collect()); render(dlg, s2); });
  dlg.querySelector('#llmSave').onclick = async () => { const s2 = await saveConfig(collect()); render(dlg, s2); dlg.querySelector('#llmMsg').textContent = '저장했습니다.'; };
  dlg.querySelector('#llmTest').onclick = async () => {
    await saveConfig(collect()); const msg = dlg.querySelector('#llmMsg'); msg.textContent = '시험하는 중… (구독 연결은 수십 초 걸릴 수 있습니다)';
    const r = await testConnection().catch(() => ({ error: 'fail', message: '게임 서버에 닿지 못했습니다' }));
    msg.innerHTML = r.text ? `<span class="ok">연결됨</span> — 「${esc(r.text)}」` : `<span class="no">실패</span> — ${esc(r.message || r.error)}`;
  };
  const del = dlg.querySelector('#llmKeyDel'); if (del) del.onclick = async () => { const s2 = await saveConfig({ keys: { [cur]: '-' } }); render(dlg, s2); };
  dlg.querySelector('#llmGuide').onclick = () => { dlg.hidden = true; G.hooks.openGuide && G.hooks.openGuide(); };
  dlg.querySelector('#llmClose').onclick = () => dlg.hidden = true;
}
