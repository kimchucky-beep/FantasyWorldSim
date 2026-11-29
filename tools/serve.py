# 캐시 없이 보내는 간단한 서버: python tools/serve.py 8150
import sys, http.server, functools, os
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    extensions_map['.md'] = 'text/markdown; charset=utf-8'
    extensions_map['.json'] = 'application/json; charset=utf-8'
    # 브라우저의 「AI에게 보내기」: 세계를 worlds/current.json에 남겨 MCP 서버가 읽게 한다
    def do_POST(self):
        route = self.path.split('?')[0].rstrip('/')
        if route in ('/api/status', '/api/meta'):
            n = int(self.headers.get('Content-Length', 0))
            if n <= 0 or n > 64 * 1024:
                self.send_error(413); return
            body = self.rfile.read(n)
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
        tmp = os.path.join(d, 'current.json.tmp')
        # 큰 세계도 메모리에 한꺼번에 올리지 않고 나눠 쓴다
        with open(tmp, 'wb') as f:
            left = n
            while left > 0:
                chunk = self.rfile.read(min(left, 8 * 1024 * 1024))
                if not chunk: break
                f.write(chunk); left -= len(chunk)
        os.replace(tmp, os.path.join(d, 'current.json'))
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers()
        self.wfile.write(b'{"ok":true}')
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8150
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
