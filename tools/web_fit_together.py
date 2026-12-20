#!/usr/bin/env python3
"""Gate: an ear drama made together, end to end, on a local Worker and a fixture library (no live data, no network).

Runs tools/walk_together.py's S1 (a director and three friends: parts claimed at the same moment, exactly one winner
for a contested part, every line recorded, the takes in on the director's sheet without a reload, Recorded, and
Play, Save a copy and Share giving a valid M4A or Ogg) and S3 (Put down, another takes the part on, the takes
survive; a reload in the middle of a take). Each check is an `ok`/`FAIL` line; the verdict is the last line.

    python3 tools/web_fit_together.py [--shots DIR]
    python3 tools/web_fit_together.py --break claim    # the Worker's part claim made a plain write: must FAIL
    python3 tools/web_fit_together.py --break drop     # one EMILY take answered without being sent: must FAIL

Needs Chrome and worker/node_modules (wrangler); the Worker runs as `wrangler dev --local`, never deployed.
"""
import os
import subprocess
import sys

TOOLS = os.path.dirname(os.path.abspath(__file__))


def main():
    cmd = [sys.executable, '-u', os.path.join(TOOLS, 'walk_together.py'), '--gate', '--only', 'S1,S3']
    if '--shots' in sys.argv:
        cmd += ['--shots', sys.argv[sys.argv.index('--shots') + 1]]
    if '--break' in sys.argv:
        cmd += ['--break', sys.argv[sys.argv.index('--break') + 1]]
    return subprocess.run(cmd).returncode


if __name__ == '__main__':
    sys.exit(main())
