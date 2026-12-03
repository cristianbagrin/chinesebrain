"""Minimal stand-in for netflix.com/watch, for testing the subtitle overlay offline.

Run: python3 tests/netflix-mock/server.py 8900
Serves /watch/<id> (a fake player DOM and player API, mock.js), /manifest.json (shaped like the
decrypted Cadmium manifest, tests/fixtures/netflix/manifest.json) whose subtitle addresses point
back here (/nf-subs/...: the DFXP and WebVTT fixtures), and a test video. A test build (CB_TEST=1)
lets the background download from http://127.0.0.1:<port>/nf-subs/; real builds only from Netflix's CDN.
"""
import http.server, json, os, subprocess, sys, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
FIX = os.path.join(HERE, '..', 'fixtures', 'netflix')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8900

def manifest(hydrated, movie_id, nozh):
    m = json.load(open(os.path.join(FIX, 'manifest.json'), encoding='utf-8'))
    r = m['result']
    r['movieId'] = int(movie_id)
    base = f'http://127.0.0.1:{PORT}/nf-subs/'
    for t in r['timedtexttracks']:
        for prof, d in t.get('ttDownloadables', {}).items():
            name = 'en.vtt' if t['language'] == 'en' else 'zh-Hant.dfxp.xml'
            if 'urls' in d:
                d['urls'] = [{'cdn_id': 1, 'url': base + name + '?' + prof}]
            if 'downloadUrls' in d:
                d['downloadUrls'] = {'1': base + name + '?' + prof}
        if t['language'] == 'zh-Hant' and not t.get('isForcedNarrative') and not hydrated:
            t['ttDownloadables'] = {}
    if nozh:
        r['timedtexttracks'] = [t for t in r['timedtexttracks'] if not t['language'].startswith('zh')]
    return json.dumps(m, ensure_ascii=False)

class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass
    def send(self, code, ctype, body):
        b = body.encode() if isinstance(body, str) else body
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        if u.path.startswith('/watch/'):
            return self.send(200, 'text/html; charset=utf-8', open(os.path.join(HERE, 'watch.html'), encoding='utf-8').read())
        if u.path == '/mock.js':
            return self.send(200, 'text/javascript; charset=utf-8', open(os.path.join(HERE, 'mock.js'), encoding='utf-8').read())
        if u.path == '/manifest.json':
            print('MANIFEST', self.path, flush=True)
            return self.send(200, 'application/json; charset=utf-8',
                             manifest(q.get('hydrated') == ['1'], q.get('id', ['1'])[0], q.get('nozh') == ['1']))
        if u.path.startswith('/nf-subs/'):
            print('SUBS', self.path, flush=True)
            name = os.path.basename(u.path)
            return self.send(200, 'text/plain; charset=utf-8', open(os.path.join(FIX, name), encoding='utf-8').read())
        if u.path == '/v.webm':
            path = os.path.join(HERE, '.v.webm')
            if not os.path.exists(path):
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=10', '-t', '20',
                                '-c:v', 'libvpx', '-b:v', '200k', path], check=True)
            data = open(path, 'rb').read()
            # Byte ranges, or the browser can't seek in the video.
            rng = self.headers.get('Range', '')
            if rng.startswith('bytes='):
                a, _, b = rng[6:].partition('-')
                a = int(a or 0)
                b = int(b) if b else len(data) - 1
                part = data[a:b + 1]
                self.send_response(206)
                self.send_header('Content-Type', 'video/webm')
                self.send_header('Accept-Ranges', 'bytes')
                self.send_header('Content-Range', f'bytes {a}-{a + len(part) - 1}/{len(data)}')
                self.send_header('Content-Length', str(len(part)))
                self.end_headers()
                self.wfile.write(part)
                return
            self.send_response(200)
            self.send_header('Content-Type', 'video/webm')
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        self.send(404, 'text/plain', 'not found')

http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
