#!/usr/bin/env python3
"""The smart-TV packages carry everything the page loads (GL-07).

tv/build-tv-packages.sh stages a fixed list. A face, a script js/app.js loads once Radio is on, or the radios' art
that the list leaves out is a missing file on a set that has no network path to it. This reads the script's own
lists and fails by name for every reference the app makes that the staged folder would not hold.
"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sh = (ROOT / 'tv/build-tv-packages.sh').read_text()
app = (ROOT / 'js/app.js').read_text()
index = (ROOT / 'index.html').read_text()
css = (ROOT / 'css/styles.css').read_text()

def bash_list(name):
    m = re.search(r'^%s=\(([^)]*)\)' % name, sh, re.M)
    return m.group(1).split() if m else []

files, dirs = set(bash_list('APP_FILES')), bash_list('APP_DIRS')
scripts = set(re.findall(r'<script src="(js/[^"]+)"', index)) | set(re.findall(r"loadScript\('(js/[^']+)'\)", app))
staged_loader = 'grep -o "loadScript(' in sh
problems = []

def staged(path):
    return path in files or path in scripts or any(path.startswith(d.rstrip('/') + '/') for d in dirs) or path == 'css/styles.css'

for s in sorted(set(re.findall(r"loadScript\('(js/[^']+)'\)", app))):
    if not staged_loader:
        problems.append(f'{s}: js/app.js loads it at run time, the build script stages only the scripts index.html names')
    if not (ROOT / s).is_file():
        problems.append(f'{s}: loaded by js/app.js and absent from the repo')
for u in sorted(set(re.findall(r'url\("\.\./([^")]+)"\)', css))):
    if not staged(u):
        problems.append(f'{u}: css/styles.css loads it and the package does not stage it')
for needle in ['design-radios.json', 'art/radios/']:
    if not staged(needle.rstrip('/') + ('/x' if needle.endswith('/') else '')):
        problems.append(f'{needle}: the radios need it and the package does not stage it')

if problems:
    print('FAIL'); [print('  ' + p) for p in problems]; sys.exit(1)
print('PASS  the TV packages stage every font, radio script, and radio art the app loads')
