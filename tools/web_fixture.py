"""One local copy of the published catalog for the web gates (WEB-DESIGN, gates).

The gates used to read https://eardrama.org/data/, so a catalog publish could turn a green gate red with no code
change (2026-12-19: `home` and `pages`). They now read tools/fixtures/web-data/, a small frozen catalog built by
tools/make_web_fixture.py, served on a loopback port with the catalog's own paths and open CORS.

    base(argv)  the data URL a gate puts in <meta name="ed-data">: the fixture, or the live site with `--live`
    LIVE        True with `--live` on the command line or ED_WEB_LIVE=1 (a human checking the real data)
    today()     the fixture's own "today" (a date key of tonight.json); gates that need its recorded evening read this
"""
import datetime, functools, http.server, json, os, re, sys, threading, zoneinfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, 'tools', 'fixtures', 'web-data')
LIVE_URL = 'https://eardrama.org/data/'
LIVE = '--live' in sys.argv or os.environ.get('ED_WEB_LIVE') == '1'
_server = None


class _Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def guess_type(self, path):
        return 'application/json'

    def do_GET(self):
        rel = self.path.split('?')[0].lstrip('/')
        if not os.environ.get('ED_WEB_RECORD'):
            if rel in ('tonight.json', 'stations.json'):
                return self._send(_moved(os.path.join(DIR, rel)))
            if rel.startswith('index/days/') and not os.path.exists(os.path.join(DIR, rel)):
                return self._send(_day_as(rel[len('index/days/'):-len('.json')]))
        rec = os.environ.get('ED_WEB_RECORD')
        if rec:
            rel = self.path.split('?')[0].lstrip('/')
            dest = os.path.join(rec, rel)
            if not os.path.exists(dest):
                import urllib.request
                try:
                    body = urllib.request.urlopen(LIVE_URL + rel, timeout=30).read()
                except Exception:
                    return self.send_error(404)
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                open(dest, 'wb').write(body)
            self.directory = rec
        super().do_GET()


    def _send(self, body):
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


SNAPSHOT_DAY = datetime.date(2026, 12, 19)


def today():
    """The date key the snapshot's day is moved to: today in New York."""
    return datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date().isoformat()


def _moved(path):
    """The snapshot's 2026 dates, moved by whole days so the snapshot's day is today in New York."""
    delta = (datetime.date.fromisoformat(today()) - SNAPSHOT_DAY).days
    text = open(path).read()
    if delta:
        text = re.sub(r'2026-\d\d-\d\d', lambda m: str(datetime.date.fromisoformat(m.group(0)) + datetime.timedelta(days=delta)), text)
    return text.encode()


def _day_as(md):
    """The snapshot's day file with each row's date moved to `md` (MM-DD), so the page's "this day" filter (a date ending
    in the asked-for month and day) keeps the rows whatever day it is. Ids are left alone: they are opaque keys."""
    d = json.load(open(os.path.join(DIR, 'index', 'days', SNAPSHOT_DAY.strftime('%m-%d') + '.json')))
    at = d['fields'].index('date')
    for r in d['rows']:
        if isinstance(r[at], str) and re.fullmatch(r'\d{4}-\d\d-\d\d', r[at]):
            r[at] = r[at][:5] + md
    return json.dumps(d, separators=(',', ':')).encode()


class _Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


def base(argv=None):
    """The data base URL (trailing slash). The server lives as long as the gate's process."""
    global _server
    if LIVE:
        return LIVE_URL
    if _server is None:
        _server = _Server(('127.0.0.1', 0), functools.partial(_Handler, directory=DIR))
        threading.Thread(target=_server.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{_server.server_address[1]}/'


def get(path):
    """A parsed catalog file, from the fixture or (with --live) the site."""
    if LIVE or os.environ.get('ED_WEB_RECORD'):
        import urllib.request
        return json.load(urllib.request.urlopen(LIVE_URL + path, timeout=30))
    if path in ('tonight.json', 'stations.json'):
        return json.loads(_moved(os.path.join(DIR, path)))
    with open(os.path.join(DIR, path)) as f:
        return json.load(f)
