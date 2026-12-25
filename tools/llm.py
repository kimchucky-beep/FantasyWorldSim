# 이야기꾼 중계: 게임(브라우저)이 글을 부탁하면 고른 LLM에게 전한다.
# 연결 방식 — API: Claude(Anthropic SDK)·OpenAI·Gemini / 로컬: Ollama / 구독: Claude Code·Codex 명령줄
# API 키는 브라우저로 돌려보내지 않는다. 환경 변수나 이 폴더의 llm.local.json(깃에 올리지 않음)에만 둔다.
import json, os, shutil, subprocess, tempfile, time, threading, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONF = os.path.join(ROOT, 'llm.local.json')
LOCK = threading.Lock()
CALLS = []  # 최근 부른 시각 (한 시간 한도용)

PROVIDERS = {
    'off':        {'name': '끄기 (코드가 만든 문장만)', 'kind': 'off'},
    'claude-code': {'name': 'Claude Code (Claude 구독)', 'kind': 'cli', 'models': ['', 'opus', 'sonnet', 'haiku'], 'model': ''},
    'codex':      {'name': 'Codex (ChatGPT 구독)', 'kind': 'cli', 'models': [], 'model': ''},
    'anthropic':  {'name': 'Claude API (Anthropic)', 'kind': 'api', 'env': 'ANTHROPIC_API_KEY', 'models': ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'], 'model': 'claude-opus-5-5'},
    'openai':     {'name': 'OpenAI API', 'kind': 'api', 'env': 'OPENAI_API_KEY', 'models': [], 'model': ''},
    'gemini':     {'name': 'Gemini API (Google)', 'kind': 'api', 'env': 'GEMINI_API_KEY', 'models': [], 'model': ''},
    'ollama':     {'name': 'Ollama (이 컴퓨터의 로컬 모델)', 'kind': 'local', 'models': [], 'model': ''},
}
FEATURES = {'saga': True, 'epoch': True, 'desc': False}  # 묘사는 호출이 잦아 기본으로 꺼 둔다

def load():
    try:
        with open(CONF, encoding='utf-8') as f: c = json.load(f)
    except Exception: c = {}
    c.setdefault('provider', 'off'); c.setdefault('models', {}); c.setdefault('keys', {})
    c.setdefault('features', dict(FEATURES)); c.setdefault('perHour', 20); c.setdefault('ollamaUrl', 'http://127.0.0.1:11434')
    for k, v in FEATURES.items(): c['features'].setdefault(k, v)
    return c

def save(c):
    with open(CONF, 'w', encoding='utf-8') as f: json.dump(c, f, ensure_ascii=False, indent=1)

def which(name):
    return shutil.which(name) or shutil.which(name + '.exe')

def codex_models():
    p = os.path.join(os.path.expanduser('~'), '.codex', 'models_cache.json')
    try:
        with open(p, encoding='utf-8') as f: data = json.load(f)
        out = []
        def walk(o):
            if isinstance(o, dict):
                if 'slug' in o and isinstance(o['slug'], str): out.append(o['slug'])
                for v in o.values(): walk(v)
            elif isinstance(o, list):
                for v in o: walk(v)
        walk(data)
        return [m for m in dict.fromkeys(out) if 'review' not in m and 'reserve' not in m]
    except Exception:
        return []

def key_for(c, p):
    info = PROVIDERS[p]
    return (c['keys'].get(p) or os.environ.get(info.get('env', '') or '_none_') or '').strip()

def status():
    c = load()
    out = {}
    for p, info in PROVIDERS.items():
        s = {'name': info['name'], 'kind': info['kind'], 'models': list(info.get('models', [])), 'defaultModel': info.get('model', '')}
        if p == 'claude-code': s['ready'] = bool(which('claude')); s['why'] = '' if s['ready'] else 'Claude Code가 설치되어 있지 않습니다 (claude 명령을 찾지 못함)'
        elif p == 'codex':
            s['ready'] = bool(which('codex')); s['models'] = codex_models(); s['why'] = '' if s['ready'] else 'Codex가 설치되어 있지 않습니다 (codex 명령을 찾지 못함)'
            if s['models']: s['defaultModel'] = codex_pick(s['models'])
        elif p == 'anthropic':
            try:
                import anthropic  # noqa
                sdk = True
            except Exception: sdk = False
            k = key_for(c, p)
            s['ready'] = sdk and (bool(k) or bool(which('ant')))
            s['why'] = '' if s['ready'] else ('Python용 Anthropic SDK가 필요합니다: pip install anthropic' if not sdk else 'API 키를 넣거나 ANTHROPIC_API_KEY 환경 변수를 설정하세요')
            s['keySource'] = 'llm.local.json' if c['keys'].get(p) else ('환경 변수' if os.environ.get('ANTHROPIC_API_KEY') else '')
        elif p in ('openai', 'gemini'):
            k = key_for(c, p); s['ready'] = bool(k); s['why'] = '' if k else f"API 키를 넣거나 {info['env']} 환경 변수를 설정하세요"
            s['keySource'] = 'llm.local.json' if c['keys'].get(p) else ('환경 변수' if os.environ.get(info['env']) else '')
        elif p == 'ollama':
            try:
                with urllib.request.urlopen(c['ollamaUrl'].rstrip('/') + '/api/tags', timeout=1.5) as r:
                    tags = json.loads(r.read().decode('utf-8'))
                s['models'] = [m.get('name') for m in tags.get('models', []) if m.get('name')]; s['ready'] = True; s['why'] = '' if s['models'] else '받아 둔 모델이 없습니다 (예: ollama pull qwen2.5:14b)'
                if s['models']: s['defaultModel'] = s['models'][0]
            except Exception:
                s['ready'] = False; s['why'] = f"Ollama가 켜져 있지 않습니다 ({c['ollamaUrl']})"
        else: s['ready'] = True; s['why'] = ''
        out[p] = s
    return {'providers': out, 'config': {'provider': c['provider'], 'models': c['models'], 'features': c['features'], 'perHour': c['perHour'], 'ollamaUrl': c['ollamaUrl'], 'hasKey': {p: bool(c['keys'].get(p)) for p in ('anthropic', 'openai', 'gemini')}}, 'usedLastHour': used_last_hour()}

def set_config(body):
    with LOCK:
        c = load()
        for k in ('provider', 'perHour', 'ollamaUrl'):
            if k in body: c[k] = body[k]
        if 'features' in body: c['features'].update({k: bool(v) for k, v in body['features'].items() if k in FEATURES})
        if 'models' in body: c['models'].update({k: str(v) for k, v in body['models'].items() if k in PROVIDERS})
        for p, v in (body.get('keys') or {}).items():  # 빈 값은 그대로 두고, '-'는 지운다
            if p not in ('anthropic', 'openai', 'gemini') or v is None or v == '': continue
            if v == '-': c['keys'].pop(p, None)
            else: c['keys'][p] = str(v).strip()
        if c['provider'] not in PROVIDERS: c['provider'] = 'off'
        save(c)
    return status()

def used_last_hour():
    now = time.time()
    while CALLS and now - CALLS[0] > 3600: CALLS.pop(0)
    return len(CALLS)

# ── 실제로 부르기 ──
def generate(body):
    c = load()
    p = body.get('provider') or c['provider']
    if p == 'off' or p not in PROVIDERS: return {'error': 'off'}
    if not body.get('test') and not body.get('manual') and used_last_hour() >= int(c.get('perHour') or 30): return {'error': 'budget', 'message': f"한 시간 한도({c.get('perHour')}번)에 이르렀습니다"}
    system, prompt = body.get('system', ''), body.get('prompt', '')
    max_tokens = int(body.get('maxTokens') or 4000)
    model = (c['models'].get(p) or body.get('model') or '').strip()
    CALLS.append(time.time())
    try:
        if p == 'anthropic': text = call_anthropic(c, model or 'claude-opus-5-5', system, prompt, max_tokens)
        elif p == 'openai': text = call_openai(c, model, system, prompt, max_tokens)
        elif p == 'gemini': text = call_gemini(c, model, system, prompt, max_tokens)
        elif p == 'ollama': text = call_ollama(c, model, system, prompt)
        elif p == 'claude-code': text = call_cli_claude(model, system, prompt)
        elif p == 'codex': text = call_codex_any(model, system, prompt)
        else: return {'error': 'unknown'}
        return {'text': text.strip(), 'provider': p, 'model': model}
    except Exception as e:
        return {'error': 'fail', 'message': str(e)[:400]}

def call_anthropic(c, model, system, prompt, max_tokens):
    import anthropic
    k = c['keys'].get('anthropic')
    client = anthropic.Anthropic(api_key=k) if k else anthropic.Anthropic()
    args = dict(model=model, max_tokens=max(1024, max_tokens), system=system, messages=[{'role': 'user', 'content': prompt}], output_config={'effort': 'medium'})
    try:
        # 안전 분류기가 거절하면 서버가 다른 모델로 이어 쓰게 한다 (Haiku에는 없는 기능)
        if 'haiku' in model: resp = client.messages.create(**args)
        else: resp = client.beta.messages.create(**args, betas=['server-side-fallback-2026-07-01'], fallbacks='default')
    except anthropic.AuthenticationError: raise RuntimeError('API 키가 올바르지 않습니다')
    except anthropic.PermissionDeniedError: raise RuntimeError('이 API 키로는 쓸 수 없는 모델입니다')
    except anthropic.NotFoundError: raise RuntimeError(f'모델을 찾을 수 없습니다: {model}')
    except anthropic.RateLimitError: raise RuntimeError('요청이 너무 잦습니다. 잠시 뒤 다시 시도하세요')
    except anthropic.APIStatusError as e: raise RuntimeError(f'API 오류 {e.status_code}: {e.message}')
    except anthropic.APIConnectionError: raise RuntimeError('인터넷 연결을 확인하세요')
    if resp.stop_reason == 'refusal': raise RuntimeError('모델이 이 글쓰기를 거절했습니다')
    return ''.join(b.text for b in resp.content if b.type == 'text')

def http_json(url, payload, headers, timeout=180):
    req = urllib.request.Request(url, data=json.dumps(payload).encode('utf-8'), headers={'Content-Type': 'application/json', **headers}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r: return json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'{e.code}: {e.read().decode("utf-8", "replace")[:300]}')
    except urllib.error.URLError as e:
        raise RuntimeError(f'연결 실패: {e.reason}')

def call_openai(c, model, system, prompt, max_tokens):
    if not model: raise RuntimeError('OpenAI 모델 이름을 설정에 넣으세요')
    k = key_for(c, 'openai')
    d = http_json('https://api.openai.com/v1/chat/completions', {'model': model, 'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': prompt}], 'max_completion_tokens': max_tokens}, {'Authorization': 'Bearer ' + k})
    return d['choices'][0]['message']['content'] or ''

def call_gemini(c, model, system, prompt, max_tokens):
    if not model: raise RuntimeError('Gemini 모델 이름을 설정에 넣으세요')
    k = key_for(c, 'gemini')
    d = http_json(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', {'systemInstruction': {'parts': [{'text': system}]}, 'contents': [{'role': 'user', 'parts': [{'text': prompt}]}], 'generationConfig': {'maxOutputTokens': max_tokens}}, {'x-goog-api-key': k})
    return ''.join(p.get('text', '') for p in d['candidates'][0]['content'].get('parts', []))

def call_ollama(c, model, system, prompt):
    if not model: raise RuntimeError('Ollama 모델을 고르세요')
    d = http_json(c['ollamaUrl'].rstrip('/') + '/api/chat', {'model': model, 'stream': False, 'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': prompt}]}, {}, timeout=600)
    return d.get('message', {}).get('content', '')

def run_cli(cmd, text, timeout, out_file=None, strict=False):
    with tempfile.TemporaryDirectory() as tmp:  # 이 폴더의 파일을 건드리지 않게 빈 폴더에서 부른다
        r = subprocess.run(cmd, input=text.encode('utf-8'), cwd=tmp, capture_output=True, timeout=timeout, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        out = ''
        if out_file and os.path.exists(out_file):
            with open(out_file, encoding='utf-8', errors='replace') as f: out = f.read()
        if not out: out = r.stdout.decode('utf-8', 'replace')
        if r.returncode != 0 and strict and out.strip():  # Claude Code는 오류(로그인 만료 등)를 표준출력에 적고 0이 아닌 코드로 끝난다 — 글로 착각하지 않는다
            raise RuntimeError(out.strip().splitlines()[0][:300] + ' (터미널에서 claude 를 열어 /login 으로 다시 로그인하세요)' if 'authenticate' in out or 'OAuth' in out or 'login' in out.lower() else out.strip().splitlines()[0][:300])
        if r.returncode != 0 and not out.strip():
            err = r.stderr.decode('utf-8', 'replace').strip().splitlines()
            raise RuntimeError((err[-1] if err else f'종료 코드 {r.returncode}')[:300])
        return out

def call_cli_claude(model, system, prompt):
    exe = which('claude')
    if not exe: raise RuntimeError('Claude Code를 찾지 못했습니다')
    cmd = [exe, '-p', '--output-format', 'text', '--no-session-persistence', '--strict-mcp-config', '--tools', '']
    if model: cmd += ['--model', model]
    return run_cli(cmd, f'{system}\n\n---\n\n{prompt}', 240, strict=True)

# ChatGPT 계정의 Codex 명령줄은 목록에 있어도 못 쓰는 모델이 있다. 되는 것으로 확인된 모델을 먼저 고른다.
CODEX_OK = ['gpt-5.6-terra', 'gpt-5.6-luna', 'gpt-5.6-sol']
def codex_pick(models):
    for m in CODEX_OK:
        if m in models: return m
    return next((m for m in models if 'terra' in m), models[0] if models else '')

def call_codex_any(model, system, prompt):
    """고른 모델이 'ChatGPT 계정에서 지원하지 않음'으로 거절되면, 되는 모델을 차례로 시도하고 성공한 것을 기억한다."""
    model = model or codex_pick(codex_models())
    try: return call_cli_codex(model, system, prompt)
    except RuntimeError as e:
        if 'not supported' not in str(e) and 'model_not_found' not in str(e): raise
        tried = {model}
        for m in CODEX_OK + codex_models():
            if m in tried: continue
            tried.add(m)
            try: text = call_cli_codex(m, system, prompt)
            except RuntimeError as e2:
                if 'not supported' in str(e2) or 'model_not_found' in str(e2): continue
                raise
            c = load(); c.setdefault('models', {})['codex'] = m; save(c)
            return text
        raise RuntimeError(f'이 계정의 Codex에서 쓸 수 있는 모델을 찾지 못했습니다 ({model})')

def call_cli_codex(model, system, prompt):
    exe = which('codex')
    if not exe: raise RuntimeError('Codex를 찾지 못했습니다')
    fd, out = tempfile.mkstemp(suffix='.txt'); os.close(fd); os.remove(out)
    cmd = [exe, 'exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '--color', 'never', '-o', out]
    if model: cmd += ['-m', model]
    cmd += ['-']
    try: return run_cli(cmd, f'{system}\n\n---\n\n{prompt}\n\n(파일을 읽거나 명령을 실행하지 말고, 위 부탁에 대한 글만 답하라.)', 300, out)
    finally:
        try: os.remove(out)
        except Exception: pass
