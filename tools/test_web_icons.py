#!/usr/bin/env python3
"""The site has an icon everywhere a browser looks for one (GL-04).

Every served HTML page links a favicon and a touch icon that exist; the manifest names a 192, a 512 and a maskable
512 PNG of exactly those sizes; /favicon.ico is a real ICO; the service worker keeps them. tools/render-web-icons.py
writes the files.
"""
import json, re, struct, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
bad = []

def png_size(p):
    b = p.read_bytes()
    if b[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    return struct.unpack('>II', b[16:24])

pages = [f for f in subprocess.check_output(['git', 'ls-files', '*.html'], cwd=ROOT, text=True).split()
         if not re.match(r'(windows|tv|docs)/', f) and 'test' not in f]
for f in pages:
    html = (ROOT / f).read_text()
    links = re.findall(r'<link[^>]+rel="(icon|apple-touch-icon)"[^>]+href="([^"]+)"', html)
    if {k for k, _ in links} != {'icon', 'apple-touch-icon'}:
        bad.append(f'{f}: needs a rel="icon" and a rel="apple-touch-icon" link')
    for _, href in links:
        target = (ROOT / href.lstrip('/')) if href.startswith('/') else (ROOT / f).parent / href
        if not target.resolve().is_file():
            bad.append(f'{f}: {href} does not exist')

man = json.loads((ROOT / 'manifest.json').read_text())
want = {('192x192', None), ('512x512', None), ('512x512', 'maskable')}
got = set()
for i in man.get('icons', []):
    p = ROOT / i['src']
    size = png_size(p) if p.is_file() else None
    side = i['sizes']
    if size != tuple(int(x) for x in side.split('x')):
        bad.append(f"manifest icon {i['src']}: file is {size}, manifest says {side}")
    got.add((side, i.get('purpose')))
for w in want - got:
    bad.append(f'manifest has no {w[0]} {w[1] or "any"} icon')
for k in ('id', 'scope'):
    if k not in man:
        bad.append(f'manifest has no {k}')

ico = (ROOT / 'favicon.ico').read_bytes() if (ROOT / 'favicon.ico').is_file() else b''
if ico[:4] != b'\x00\x00\x01\x00':
    bad.append('favicon.ico is missing or not an ICO')

sw = (ROOT / 'sw.js').read_text()
for need in ('favicon.ico', 'apple-touch-icon.png', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/icon-maskable-512.png'):
    if f"'{need}'" not in sw:
        bad.append(f'sw.js SHELL does not keep {need}')

if bad:
    print('FAIL'); [print('  ' + b) for b in bad]; sys.exit(1)
print(f'PASS  {len(pages)} pages link an icon that exists; the manifest has 192, 512 and maskable icons')
