# Tiny local receiver: GET serves files from this folder, POST /save?name=x.webm writes the body here.
import http.server, os, urllib.parse
D = os.path.dirname(os.path.abspath(__file__))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=D, **k)
    def end_headers(s): s.send_header('Access-Control-Allow-Origin', '*'); s.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_POST(s):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(s.path).query); name = os.path.basename(q['name'][0])
        n = int(s.headers['Content-Length']); open(os.path.join(D, name), 'wb').write(s.rfile.read(n))
        s.send_response(200); s.end_headers(); s.wfile.write(b'ok')
http.server.ThreadingHTTPServer(('127.0.0.1', 8791), H).serve_forever()
