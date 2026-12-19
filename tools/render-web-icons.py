#!/usr/bin/env python3
"""The web's icon set, rendered from branding/icon-master.svg (GL-04). Headless Chrome and the standard library only.

    python3 tools/render-web-icons.py

Writes assets/icons/{icon-192,icon-512,icon-maskable-512}.png, assets/icons/favicon.svg, apple-touch-icon.png and
favicon.ico at the repo root (a browser asks /favicon.ico whatever the page says). The maskable icon keeps the mark
inside the middle 80% so a launcher's mask never cuts it. tools/test_web_icons.py checks the result.
"""
import re
import struct
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
MASTER = (ROOT / "branding/icon-master.svg").read_text()


def shoot(svg_text, out, size):
    with tempfile.TemporaryDirectory() as tmp:
        svg = Path(tmp) / "i.svg"
        svg.write_text(svg_text)
        page = Path(tmp) / "i.html"
        page.write_text('<!doctype html><html><head><style>html,body{margin:0}img{display:block;width:%dpx;height:%dpx}</style></head>'
                        '<body><img src="%s"></body></html>' % (size, size, svg.as_uri()))
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
                        f"--user-data-dir={tmp}/p", "--force-device-scale-factor=1", f"--window-size={size},{size}",
                        "--allow-file-access-from-files", f"--screenshot={out}", page.as_uri()],
                       check=True, capture_output=True, timeout=60)


def maskable():
    m = re.search(r'(<rect width="1024" height="1024"[^>]*/>)(.*)</svg>', MASTER, re.S)
    return MASTER[:m.start()] + m.group(1) + '<g transform="translate(102.4 102.4) scale(0.8)">' + m.group(2) + '</g></svg>'


def ico(pngs):
    head = struct.pack("<HHH", 0, 1, len(pngs))
    body, entries, offset = b"", b"", 6 + 16 * len(pngs)
    for size, data in pngs:
        entries += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(data), offset)
        body += data
        offset += len(data)
    return head + entries + body


def main():
    icons = ROOT / "assets/icons"
    icons.mkdir(parents=True, exist_ok=True)
    (icons / "favicon.svg").write_text(MASTER)
    shoot(MASTER, icons / "icon-192.png", 192)
    shoot(MASTER, icons / "icon-512.png", 512)
    shoot(maskable(), icons / "icon-maskable-512.png", 512)
    shoot(MASTER, ROOT / "apple-touch-icon.png", 180)
    parts = []
    with tempfile.TemporaryDirectory() as tmp:
        for s in (48, 32, 16):
            p = Path(tmp) / f"{s}.png"
            shoot(MASTER, p, s)
            parts.append((s, p.read_bytes()))
    (ROOT / "favicon.ico").write_bytes(ico(parts))
    print("wrote assets/icons/*, apple-touch-icon.png, favicon.ico")


if __name__ == "__main__":
    main()
