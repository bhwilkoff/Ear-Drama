"""Ports for the web gates: the kernel picks them, so no two harnesses can hold the same one.

A port derived from the process id collided with the other gates' ranges; the second bind failed with stderr discarded
and Chrome loaded another tool's directory (web_fit_cast, 2026-12-20: "Record this never appeared"). Here the
server binds port 0 and says which port it got; a bind that fails raises with the server's own stderr.

    srv, port = web_fit_ports.start_server(SERVER_CODE, work)       # code reads its directory from sys.argv[2]
    ... web_fit_ports.page_state(ev) ...                            # what to print when a wait times out
"""
import os
import subprocess
import sys
import tempfile
import time

# The tool's own server code binds ('127.0.0.1', int(sys.argv[1])) with argv[1] == '0'; the wrapper reports the
# port the kernel gave once the socket is bound (listening), then runs the tool's code unchanged.
_WRAP = ("import sys,socketserver\n"
         "_o=socketserver.TCPServer.server_activate\n"
         "def _a(self):\n _o(self)\n print(self.server_address[1],flush=True)\n"
         "socketserver.TCPServer.server_activate=_a\n"
         "code=sys.argv[1]; sys.argv=['server']+sys.argv[2:]\n"
         "exec(compile(code,'<server>','exec'))\n")

STATIC = ("import sys,http.server,functools\n"
          "class S(http.server.ThreadingHTTPServer):\n request_queue_size=256\n daemon_threads=True\n"
          "class H(http.server.SimpleHTTPRequestHandler):\n def log_message(self,*a): pass\n"
          "S(('127.0.0.1',int(sys.argv[1])),functools.partial(H,directory=sys.argv[2])).serve_forever()\n")


def start_server(code, *args, nice=False, deadline=30.0):
    """Run `code` as a server on a kernel-chosen port. Its argv is ['server', '0', *args]. Returns (Popen, port).
    stderr goes to a file, so a failure to bind or start is read back and raised, never lost."""
    err = tempfile.NamedTemporaryFile('w+', prefix='web-fit-server-', suffix='.err', delete=False)
    cmd = [sys.executable, '-c', _WRAP, code, '0', *map(str, args)]
    srv = subprocess.Popen((['nice', '-n', '15'] if nice else []) + cmd, stdout=subprocess.PIPE, stderr=err, text=True)
    line = ''
    t0 = time.time()
    # readline blocks until the server prints or exits, and exit closes the pipe, so a dead server returns '' at once.
    line = srv.stdout.readline()
    err.flush()
    if not line.strip().isdigit():
        srv.kill(); srv.wait()
        raise RuntimeError(f'the local server did not start ({time.time() - t0:.1f}s, exit {srv.returncode}): '
                           + (open(err.name).read().strip()[-800:] or 'no stderr'))
    err.close()
    os.unlink(err.name)
    return srv, int(line)


def start_static(root, **kw):
    return start_server(STATIC, root, **kw)


def free_port():
    """A port the kernel just handed out, for a process that cannot bind 0 itself. A window remains between
    this and the bind; prefer start_server or Browser(port=0) wherever the process can report its own port."""
    import socket
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


STATE_JS = ("JSON.stringify({ url: location.pathname + location.search, ready: document.readyState,"
            " views: [...document.querySelectorAll('main > section, [id^=view-]')].filter(v => !v.hidden).map(v => v.id),"
            " buttons: [...document.querySelectorAll('button')].slice(0, 12).map(b => b.textContent.trim().slice(0, 24)),"
            " body: (document.body ? document.body.innerText : '').slice(0, 160) })")


def page_state(ev):
    """Evidence for a wait that timed out: where the page is and what it drew. `ev` evaluates JS in the page."""
    try:
        return ev(STATE_JS)
    except Exception as e:  # noqa: BLE001
        return f'unreadable ({e})'
