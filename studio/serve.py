"""Nexus Studio. Loopback only, with explicit read-only asset routes."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
LABS = dict(mission='Mission', surface='Surface', vision='Vision', adaptive='Adaptive',
            diagnosis='Intelligence', cell='Cell')
ASSETS = {'/sole': 'Nexus-Locomotion.html', '/': 'studio/index.html', '/studio.js': 'studio/studio.js',
          '/bridge.js': 'studio/bridge.js', '/style.css': 'studio/style.css',
          '/embedded.css': 'studio/embedded.css'}
for name in ('style.css', 'core.js', 'app.js', 'target.html', 'summary.json'):
    ASSETS['/camera/'+name] = 'physical/'+name
for name, lab in LABS.items():
    ASSETS['/lab/'+name] = 'Nexus-'+lab+'.html'
ASSETS['/camera/'] = 'physical/index.html'
TYPES = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json'}

class Studio(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get('Host') not in [f'{h}:{self.server.server_port}' for h in ('localhost','127.0.0.1')]:
            return self.send_error(403)
        if self.path not in ASSETS:
            return self.send_error(404)
        file = ROOT / ASSETS[self.path]
        data = file.read_bytes()
        embedded = self.path.startswith('/lab/') or self.path == '/camera/'
        if embedded:
            data = data.replace(b'</html>', b'<link rel="stylesheet" href="/embedded.css"><script src="/bridge.js"></script></html>')
        self.send_response(200)
        self.send_header('Content-Type',TYPES[file.suffix]+'; charset=utf-8')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        camera = '(self)' if self.path in ('/','/camera/') else '()'
        self.send_header('Permissions-Policy',f'camera={camera}, microphone=(), serial=()')
        ancestors = "'self'" if embedded else "'none'"
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors "+ancestors)
        self.end_headers()
        self.wfile.write(data)

    def log_message(self,*args):
        pass

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',type=int,default=8880)
    parser.add_argument('--open',action='store_true')
    args=parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',args.port),Studio) as http:
        url=f'http://127.0.0.1:{http.server_port}/'
        print('Nexus Studio •',url,'• Ctrl+C to stop',flush=True)
        if args.open:
            webbrowser.open(url)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
