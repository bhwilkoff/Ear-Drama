#!/usr/bin/env python3
"""Freezes the published catalog files the web gates read into tools/fixtures/web-data/ (a deliberate, reviewed step).

    ED_WEB_RECORD=DIR python3 tools/web_fit_home.py ...     # each gate run records what it asked the site for into DIR
    python3 tools/make_web_fixture.py DIR                   # copies DIR into the fixture and prints what it holds

Gates then read the copy (tools/web_fixture.py), so a catalog publish cannot turn one red. Re-run it on purpose when a
gate needs a file the fixture lacks. tonight.json and stations.json carry their snapshot's dates; the fixture server
moves every 2026 date in them by whole days to today (web_fixture.py), so the evening is always tonight.
"""
import json, os, shutil, sys

DEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'web-data')


def main(src):
    if not os.path.isfile(os.path.join(src, 'manifest.json')):
        print('FAIL: no manifest.json in', src); return 1
    shutil.rmtree(DEST, ignore_errors=True)
    shutil.copytree(src, DEST)
    f = os.path.join(DEST, 'tonight.json')
    t = json.load(open(f))
    t['days'] = {k: t['days'][k] for k in sorted(t['days'])[:6]}
    json.dump(t, open(f, 'w'), separators=(',', ':'))
    n = size = 0
    for d, _, fs in os.walk(DEST):
        for f in fs:
            n += 1; size += os.path.getsize(os.path.join(d, f))
    print(f'fixture: {n} files, {size // 1024} KB in {DEST}')
    return 0


sys.exit(main(sys.argv[1]) if len(sys.argv) > 1 else print(__doc__) or 2)
