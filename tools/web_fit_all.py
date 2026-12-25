#!/usr/bin/env python3
"""Runs every tools/web_fit_*.py gate, one after another, and says how many gates and checks ran.

    python3 tools/web_fit_all.py --widths 375,1440 [--shots DIR] [--only own,ear] [--shard 2/4] [--timeout 900]

--shard K/N runs the K-th of N groups of gates, split by their measured seconds (WEIGHT; a gate not listed counts
as the median), so a new gate lands in some shard on its own and no shard is left out.

A gate gets `--widths` and `--shots` only when its own source reads them. Its checks are its `ok`/`FAIL` lines
(each is one route, width and theme) and its `PASS/FAIL: N problems` line is its verdict. Exit 1 when a gate fails,
when a gate ends without a verdict, when no gate ran, or when a gate that ran counted no checks: a green run
must have done something (docs/CI-FLEET.md). The frames go to DIR/<gate>/.
"""
import glob, os, re, signal, subprocess, sys, time

TOOLS = os.path.dirname(os.path.abspath(__file__))
# Seconds each gate took at 375 px on a laptop (2026-12-19); only their proportions matter.
WEIGHT = {'together': 700, 'pages': 340, 'invite': 200, 'studio': 135, 'scene': 130, 'home': 115, 'label': 95, 'plays': 95, 'ear': 80, 'own': 80,
          'marks': 70, 'library': 60, 'sound': 60, 'nowplaying': 55, 'voices': 35, 'actions': 30, 'class': 25, 'along': 20,
          'join': 20, 'cast': 15, 'design': 90, 'reader': 15, 'encode': 15}


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def main():
    widths, shots, only = arg('--widths'), arg('--shots'), arg('--only')
    timeout = int(arg('--timeout', '900'))
    gates = sorted(g for g in glob.glob(os.path.join(TOOLS, 'web_fit_*.py')) if not g.endswith(('web_fit_all.py', 'web_fit_ports.py')))
    if only:
        want = set(only.split(','))
        gates = [g for g in gates if os.path.basename(g)[len('web_fit_'):-3] in want]
    shard = arg('--shard')
    if shard:
        k, n = (int(x) for x in shard.split('/'))
        name_of = lambda g: os.path.basename(g)[len('web_fit_'):-3]
        default = sorted(WEIGHT.values())[len(WEIGHT) // 2]
        bins = [[0, []] for _ in range(n)]
        for g in sorted(gates, key=lambda g: (-WEIGHT.get(name_of(g), default), g)):
            lightest = min(bins, key=lambda b: b[0])
            lightest[0] += WEIGHT.get(name_of(g), default)
            lightest[1].append(g)
        gates = sorted(bins[k - 1][1])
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
        proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True)
        try:
            out = proc.communicate(timeout=timeout)[0]
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, signal.SIGKILL)
            out = (proc.communicate()[0] or '') + f'\nTIMED OUT after {timeout} s\n'
        lines = out.splitlines()
        checks = sum(1 for l in lines if re.match(r'(ok|FAIL)\s', l))
        verdict = next((l for l in reversed(lines) if re.match(r'(PASS|FAIL)\b', l)), None)
        passed = bool(verdict) and verdict.startswith('PASS') and checks > 0
        results.append((name, passed, checks, verdict, time.time() - t0))
        print(f'{"PASS" if passed else "FAIL"} {name}: {checks} checks, {verdict or "no verdict"} ({time.time() - t0:.0f} s)', flush=True)
        if not passed:
            shown = [l for l in lines if re.match(r'\s*(FAIL|.*Traceback|.*Error|TIMED OUT)', l)] + ['...'] + lines[-12:]
            print('\n'.join('    ' + l[:400] for l in shown), flush=True)
    bad = [r for r in results if not r[1]]
    total = sum(r[2] for r in results)
    print(f'{"FAIL" if bad else "PASS"}: {len(results)} gates, {total} checks, {len(bad)} failed'
          + (': ' + ', '.join(r[0] for r in bad) if bad else ''))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
