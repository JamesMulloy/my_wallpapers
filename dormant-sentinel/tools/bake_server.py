"""Serve the wallpaper folder and accept PUT uploads into baked/, for bake.html.

Usage: python tools/bake_server.py   then open http://localhost:8794/bake.html
"""
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'baked')


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_PUT(self):
        name = os.path.basename(self.path)
        if not self.path.startswith('/baked/') or not name or name.startswith('.'):
            self.send_error(403)
            return
        data = self.rfile.read(int(self.headers['Content-Length']))
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, name), 'wb') as f:
            f.write(data)
        self.send_response(201)
        self.end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8794
print(f'serving {ROOT} on http://localhost:{port}', flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
