"""The web gates are immune to the port-collision flake (2026-12-20, web_fit_cast: `8400 + pid % 400` overlapped
other harnesses' ranges, the second bind failed unseen, Chrome loaded another tool's directory).

  1. Guard: no tools/web_fit_*.py, read_frames.mjs or relay_frames.mjs derives a port from a pid.
  2. Negative control: the guard fails on the old pattern.
  3. Behavior: with a decoy server holding every port the OLD code could have chosen for this process
     (and, for three tools' own ranges, the whole range), start_server still serves ITS directory.
  4. A bind that cannot happen is raised with the server's stderr, not swallowed.
  5. webdrive.Browser(port=0) finds Chrome's own port through DevToolsActivePort (skipped without Chrome).
"""
import glob
import http.server
import os
import re
import socket
import sys
import tempfile
import threading
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import scratch  # noqa: E402
import web_fit_ports  # noqa: E402

PID_PORT = re.compile(r'pid\(?\)?\s*%|process\.pid\s*%|pid\s*%')
fails = []


def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok:
        fails.append(what)


def offenders(paths):
    return [p for p in paths if PID_PORT.search(open(p).read())]


files = sorted(glob.glob(os.path.join(ROOT, 'tools', 'web_fit_*.py'))) + [os.path.join(ROOT, 'tools', n) for n in ('read_frames.mjs', 'relay_frames.mjs')]
files = [f for f in files if not f.endswith('test_web_fit_ports.py')]
check(not offenders(files), f'no gate derives a port from a pid ({len(files)} files){": " + ", ".join(map(os.path.basename, offenders(files))) if offenders(files) else ""}')

with tempfile.TemporaryDirectory() as d:
    old = os.path.join(d, 'web_fit_old.py')
    open(old, 'w').write("    port = 8400 + os.getpid() % 400\n")
    check(offenders([old]) == [old], 'negative control: the guard fails on the old `8400 + os.getpid() % 400`')
    old2 = os.path.join(d, 'old.mjs')
    open(old2, 'w').write("const PORT = 8700 + (process.pid % 200);\n")
    check(offenders([old2]) == [old2], 'negative control: the guard fails on the old `process.pid % 200`')


def decoy(port):
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200); self.end_headers(); self.wfile.write(b'DECOY')

        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', port), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def get(port):
    return urllib.request.urlopen(f'http://127.0.0.1:{port}/marker.txt', timeout=5).read().decode()


# Every (base, modulus) the gates used to pick from, at this process's pid.
OLD = [(8300, 500), (8800, 400), (8000, 400), (9200, 400), (8400, 400), (9200, 300), (8300, 300), (7600, 400), (9400, 400), (9500, 100)]
decoys = []
for base, mod in OLD:
    p = base + os.getpid() % mod
    try:
        decoys.append(decoy(p))
    except OSError:
        pass
check(len(decoys) >= 5, f'{len(decoys)} decoys hold the ports the old code would have chosen')
work = scratch.temp_dir(prefix='ports-test-')
open(os.path.join(work, 'marker.txt'), 'w').write('MINE')
held = {s.server_address[1] for s in decoys}
for name, starter in (('web_fit_cast / reader style (static)', lambda: web_fit_ports.start_static(work)),
                      ('web_fit_sound style (niced)', lambda: web_fit_ports.start_server(web_fit_ports.STATIC, work, nice=True)),
                      ('web_fit_ear / home style (custom code, extra args)', lambda: web_fit_ports.start_server(
                          "import sys,http.server,functools\n"
                          "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
                          "http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n", work, 'extra'))):
    srv, port = starter()
    try:
        check(port not in held and get(port) == 'MINE', f'{name}: serves its own directory on port {port} beside the decoys')
    finally:
        srv.terminate(); srv.wait()

# A server that cannot start says why.
try:
    web_fit_ports.start_server("import sys\nraise SystemExit('bind failed: address in use')\n")
    check(False, 'a failing server raises')
except RuntimeError as e:
    check('bind failed' in str(e), 'a server that dies at start raises with its own stderr')

# The old fixed-port pattern, run against a decoy, loads the wrong directory: the flake, reproduced.
p = decoys[0].server_address[1] if decoys else None
if p:
    old = ("import sys,http.server,functools\nclass H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
           "http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")
    import subprocess
    o = subprocess.Popen([sys.executable, '-c', old, str(p), work], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    import time
    time.sleep(1)
    check(get(p) == 'DECOY' and o.poll() is not None, 'negative control: the old fixed-port server loses to the decoy and the page is the decoy\'s')
    o.kill()

# Chrome reports its own port.
import webdrive  # noqa: E402
if os.path.exists(webdrive.CHROME):
    prof = scratch.temp_dir(prefix='ports-chrome-')
    b = webdrive.Browser(port=0, profile=prof)
    try:
        check(b.port > 0 and b.port not in held, f'Browser(port=0) is debuggable on Chrome\'s own port {b.port}')
    finally:
        b.close()
else:
    print('skip  Browser(port=0): no Chrome here')

for s in decoys:
    s.shutdown()
print('FAIL' if fails else 'PASS', f'({len(fails)} failed)' if fails else 'web gate ports')
sys.exit(1 if fails else 0)
