# 캐시 없이 보내는 간단한 서버: python tools/serve.py 8150
import sys, http.server, functools, os, json, tempfile, re
from urllib.parse import urlsplit
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import llm
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    extensions_map['.md'] = 'text/markdown; charset=utf-8'
    extensions_map['.json'] = 'application/json; charset=utf-8'
    extensions_map['.webp'] = 'image/webp'
    # 브라우저의 「AI에게 보내기」: 세계를 worlds/current.json에 남겨 MCP 서버가 읽게 한다
    def send_json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code); self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    # 이 컴퓨터에서 연 게임 화면의 요청만 받는다.
    # Host가 이 컴퓨터가 아니면(이름을 속인 사이트) 모두 거절하고, POST는 다른 사이트의 것(Origin)과 JSON이 아닌 것을 거절한다.
    def local_host(self):
        try: return urlsplit('//' + self.headers.get('Host', '')).hostname in ('localhost', '127.0.0.1', '::1')
        except ValueError: return False
    def own_post(self):
        origin = self.headers.get('Origin')
        if origin is not None and origin != 'http://' + self.headers.get('Host', ''): return False
        return self.headers.get('Content-Type', '').split(';')[0].strip().lower() == 'application/json'
    def do_GET(self):
        if not self.local_host(): return self.send_error(403)
        if self.path.split('?')[0].rstrip('/') == '/api/llm/status': return self.send_json(llm.status())
        return super().do_GET()
    # 키가 든 파일은 내보내지 않는다. GET·HEAD 모두 send_head를 거치므로 여기서 막는다.
    # 퍼센트 인코딩(%2e)·대소문자·끝의 점/공백·대체 데이터 스트림(::$DATA)으로 돌아오는 요청도
    # 실제로 열릴 경로(translate_path: 디코딩·정규화 뒤)를 기준으로 판단한다.
    def is_secret(self):
        path = self.translate_path(self.path)
        name = os.path.basename(path).rstrip('. ').lower()
        if name.startswith('llm.local.json'): return True
        try: return os.path.exists(path) and os.path.samefile(path, llm.CONF)
        except OSError: return False
    def send_head(self):
        if not self.local_host():
            self.send_error(403); return None
        if self.is_secret():
            self.send_error(404); return None
        return super().send_head()
    def do_POST(self):
        if not self.local_host() or not self.own_post(): return self.send_error(403)
        route = self.path.split('?')[0].rstrip('/')
        # 이야기꾼(LLM) 중계
        if route.startswith('/api/llm/'):
            n = int(self.headers.get('Content-Length', 0) or 0)
            if n > 4 * 1024 * 1024: return self.send_error(413)
            try: body = json.loads(self.rfile.read(n).decode('utf-8')) if n else {}
            except Exception: return self.send_error(400)
            if route == '/api/llm/config': return self.send_json(llm.set_config(body))
            if route == '/api/llm/generate': return self.send_json(llm.generate(body))
            if route == '/api/llm/test': return self.send_json(llm.generate({**body, 'test': True, 'system': '너는 판타지 세계의 이야기꾼이다.', 'prompt': '두 해와 세 달이 뜨는 세계의 아침을 한국어 한 문장으로 그려라. 다른 말은 하지 마라.', 'maxTokens': 300}))
            return self.send_error(404)
        if route in ('/api/status', '/api/meta'):
            n = int(self.headers.get('Content-Length', 0))
            if n <= 0 or n > 64 * 1024:
                self.send_error(413); return
            body = self.rfile.read(n)
            if len(body) != n: return self.send_error(400, 'incomplete body')  # 끊긴 요청은 남기지 않는다
            d = os.path.join(root, 'worlds'); os.makedirs(d, exist_ok=True)
            name = 'status.json' if route == '/api/status' else 'current.meta.json'
            with open(os.path.join(d, name), 'wb') as f: f.write(body)
            self.send_response(204); self.end_headers(); return
        if route != '/api/world':
            self.send_error(404); return
        n = int(self.headers.get('Content-Length', 0))
        if n <= 0 or n > 2 * 1024 * 1024 * 1024:
            self.send_error(413); return
        d = os.path.join(root, 'worlds'); os.makedirs(d, exist_ok=True)
        # 큰 세계도 메모리에 한꺼번에 올리지 않고 나눠 쓴다.
        # 선언한 길이만큼 다 받고, 올바른 JSON 객체일 때만 current.json을 바꾼다(끊기거나 깨진 업로드가 정상 파일을 덮지 않게).
        # 임시 파일은 요청마다 따로 만들어, 동시에 두 번 보내도 서로 섞이지 않는다.
        fd, tmp = tempfile.mkstemp(prefix='current.', suffix='.json.tmp', dir=d)
        ok = False
        try:
            with os.fdopen(fd, 'w+b') as f:
                left = n
                while left > 0:
                    chunk = self.rfile.read(min(left, 8 * 1024 * 1024))
                    if not chunk: break
                    f.write(chunk); left -= len(chunk)
                if left == 0:
                    f.seek(0); ok = world_json_ok(f, n)
            if ok: os.replace(tmp, os.path.join(d, 'current.json'))
        finally:
            if not ok and os.path.exists(tmp): os.remove(tmp)
        if not ok:
            return self.send_error(400, 'incomplete or invalid world upload')
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers()
        self.wfile.write(b'{"ok":true}')
# 올린 세계가 올바른 JSON 객체인지 본다.
# 256MB까지는 실제로 해석해 본다. 그보다 크면 메모리를 아끼려고 나눠 읽으며
# 따옴표·이스케이프·괄호 짝과 맨 바깥이 객체 하나인지를 살핀다(값 하나하나의 문법까지는 보지 않는다).
FULL_PARSE_LIMIT = 256 * 1024 * 1024
TOKEN = re.compile(rb'["\\{}\[\]]')
def world_json_ok(f, n):
    if n <= FULL_PARSE_LIMIT:
        try: return isinstance(json.loads(f.read().decode('utf-8')), dict)
        except (ValueError, UnicodeDecodeError): return False
    in_str = False; skip = -1; stack = []; closed = False; pos = 0; first = True
    while True:
        chunk = f.read(8 * 1024 * 1024)
        if not chunk: break
        if first:
            if not chunk.lstrip().startswith(b'{'): return False
            first = False
        if closed:
            if chunk.strip(): return False
            pos += len(chunk); continue
        for m in TOKEN.finditer(chunk):
            i = pos + m.start(); c = m.group()
            if i <= skip: continue
            if in_str:
                if c == b'\\': skip = i + 1
                elif c == b'"': in_str = False
                continue
            if c == b'"': in_str = True
            elif c in (b'{', b'['): stack.append(c)
            elif not stack or stack.pop() != (b'{' if c == b'}' else b'['): return False
            elif not stack:
                closed = True
                if chunk[m.end():].strip(): return False
                break
        pos += len(chunk)
    return closed and not in_str
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8150
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
