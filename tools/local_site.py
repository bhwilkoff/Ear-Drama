#!/usr/bin/env python3
"""The working tree as the site, with a play library that needs no network, for the local Worker's benches.

    python3 tools/local_site.py [--library DIR] [--port N]     # serves until Ctrl-C; prints the site and library URLs
    from local_site import LocalSite                           # walk_together.py, web_fit_together.py

The local Worker (tools/local_worker.py) makes a production only from a manifest row: its own bundle's, or the
published library's `castable/<id>.json`, fetched from PLAY_LIBRARY_URL (worker/src/plays-castable.js), with a 5 s
timeout. Left at its default that is eardrama.org, so a bench that makes a play depended on the live site, and a
slow answer came back as `503 library_unavailable` after about 6 s. Here the library is served from this port and the
Worker is pointed at it (`LocalWorker(library_url=site.library_url)`), so nothing is fetched from the network:

  * /data/plays/library/   the fixture library (tools/fixtures/plays-library: one short real play, The Fatal Pin,
                           three speaking parts), its castable/ rows written at start by
                           worker/tools/castable-manifest.mjs, exactly as tools/assemble_site.sh does for a deploy;
  * /data/plays/castable-scripts.json   the bundle, from catalog/plays;
  * every other /data/ path answers 404 (the catalog is not part of a plays bench);
"""
import argparse
import http.server
import os
import shutil
import socketserver
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = REPO / "tools" / "fixtures" / "plays-library"
SKIP = {"data", ".git", "build", "android", "apple", "catalog", "docs", "worker", "windows", "tools", "node_modules"}


class LocalSite:
    def __init__(self, library=FIXTURE, port=0):
        self.library = Path(library)
        self.port = port
        self.work = None
        self.srv = None
        self.hits = []

    def start(self):
        self.work = Path(tempfile.mkdtemp(prefix="local-site-"))
        for f in sorted(os.listdir(REPO)):
            if f not in SKIP:
                os.symlink(REPO / f, self.work / f)
        lib = self.work / "data" / "plays" / "library"
        shutil.copytree(self.library, lib)
        r = subprocess.run(["node", str(REPO / "worker/tools/castable-manifest.mjs"), "--library", str(lib)], capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError("castable rows: " + (r.stdout + r.stderr)[-400:])
        shutil.copy(REPO / "catalog/plays/castable-scripts.json", self.work / "data" / "plays" / "castable-scripts.json")
        shutil.copy(REPO / "catalog/plays/craft-words.json", self.work / "data" / "plays" / "craft-words.json")
        hits = self.hits
        work = str(self.work)

        class H(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *a, **k):
                super().__init__(*a, directory=work, **k)

            def end_headers(self):
                self.send_header("cache-control", "no-store")
                super().end_headers()

            def do_GET(self):
                hits.append(self.path)
                super().do_GET()

            def log_message(self, *a):
                pass
        socketserver.ThreadingTCPServer.allow_reuse_address = True
        self.srv = socketserver.ThreadingTCPServer(("127.0.0.1", self.port), H)
        self.srv.daemon_threads = True
        self.port = self.srv.server_address[1]
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        return self

    @property
    def base(self):
        return f"http://127.0.0.1:{self.port}"

    @property
    def library_url(self):
        return f"{self.base}/data/plays/library"

    def library_reads(self):
        return [h for h in self.hits if "/data/plays/library/castable/" in h]

    def stop(self):
        if self.srv:
            self.srv.shutdown()
            self.srv.server_close()
        if self.work:
            shutil.rmtree(self.work, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--library", default=str(FIXTURE))
    ap.add_argument("--port", type=int, default=8798)
    a = ap.parse_args()
    s = LocalSite(a.library, a.port).start()
    print(f"local site {s.base}; library {s.library_url} (pass it to local_worker.py --library-url)", flush=True)
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        s.stop()


if __name__ == "__main__":
    sys.exit(main())
