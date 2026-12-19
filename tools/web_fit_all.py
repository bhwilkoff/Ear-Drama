#!/usr/bin/env python3
"""Runs every tools/web_fit_*.py gate, one after another, and says how many gates and checks ran.

    python3 tools/web_fit_all.py --widths 375,1440 [--shots DIR] [--only own,ear] [--timeout 900]

A gate gets `--widths` and `--shots` only when its own source reads them. Its checks are its `ok`/`FAIL` lines
(each is one route, width and theme) and its `PASS/FAIL: N problems` line is its verdict. Exit 1 when a gate fails,
when a gate ends without a verdict, when no gate ran, or when a gate that ran counted no checks: a green run
must have done something (docs/CI-FLEET.md). The frames go to DIR/<gate>/.
"""
import glob, os, re, subprocess, sys, time

TOOLS = os.path.dirname(os.path.abspath(__file__))


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def main():
    widths, shots, only = arg('--widths'), arg('--shots'), arg('--only')
    timeout = int(arg('--timeout', '900'))
    gates = sorted(g for g in glob.glob(os.path.join(TOOLS, 'web_fit_*.py')) if not g.endswith('web_fit_all.py'))
    if only:
        want = set(only.split(','))
        gates = [g for g in gates if os.path.basename(g)[len('web_fit_'):-3] in want]
    if not gates:
        print('FAIL: no web_fit gate found')
        return 1
    results = []
    for g in gates:
        name = os.path.basename(g)[len('web_fit_'):-3]
        src = open(g).read()
        cmd = [sys.executable, '-u', g]
        if widths and "'--widths'" in src:
            cmd += ['--widths', widths]
        if shots and "'--shots'" in src:
            cmd += ['--shots', os.path.join(shots, name)]
        t0 = time.time()
        try:
            out = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=timeout).stdout
        except subprocess.TimeoutExpired as e:
            out = (e.stdout.decode() if isinstance(e.stdout, bytes) else e.stdout or '') + f'\nTIMED OUT after {timeout} s\n'
        lines = out.splitlines()
        checks = sum(1 for l in lines if re.match(r'(ok|FAIL)\s', l))
        verdict = next((l for l in reversed(lines) if re.match(r'(PASS|FAIL)\b', l)), None)
        passed = bool(verdict) and verdict.startswith('PASS') and checks > 0
        results.append((name, passed, checks, verdict, time.time() - t0))
        print(f'{"PASS" if passed else "FAIL"} {name}: {checks} checks, {verdict or "no verdict"} ({time.time() - t0:.0f} s)', flush=True)
        if not passed:
            print('\n'.join('    ' + l[:400] for l in lines[-40:]), flush=True)
    bad = [r for r in results if not r[1]]
    total = sum(r[2] for r in results)
    print(f'{"FAIL" if bad else "PASS"}: {len(results)} gates, {total} checks, {len(bad)} failed'
          + (': ' + ', '.join(r[0] for r in bad) if bad else ''))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
