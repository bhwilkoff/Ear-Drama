#!/usr/bin/env python3
"""Run the publish's real-catalog loop (.github/workflows/catalog-publish.yml) as the runner would, with a stub python3.

The publish shell is `bash -eo pipefail` and the step's folder is catalog/, where only out/ exists: a log written
anywhere else fails every publish, and nothing before the daily run says so.
"""
import os
import re
import subprocess
import sys
import tempfile
import textwrap
from pathlib import Path

WORKFLOW = Path(__file__).resolve().parent.parent / ".github/workflows/catalog-publish.yml"


def loop():
    found = re.search(r"^([ \t]+)for t in [^\n]*; do\n.*?^\1done$", WORKFLOW.read_text(), re.M | re.S)
    assert found, "the real-catalog loop is not in catalog-publish.yml"
    return textwrap.dedent(found.group(0))


def run(stub):
    """Exit status of the loop when every suite behaves as `stub` (a shell line) says."""
    with tempfile.TemporaryDirectory() as tmp:
        catalog = Path(tmp) / "catalog"
        (catalog / "out").mkdir(parents=True)
        bin_ = Path(tmp) / "bin"
        bin_.mkdir()
        (bin_ / "python3").write_text(f"#!/bin/sh\n{stub}\n")
        (bin_ / "python3").chmod(0o755)
        env = {**os.environ, "PATH": f"{bin_}{os.pathsep}{os.environ['PATH']}"}
        return subprocess.run(["bash", "-eo", "pipefail", "-c", loop()], cwd=catalog, env=env,
                              capture_output=True, text=True, timeout=60).returncode


# MEASURES (function): the daily catalog publish goes through when its real-catalog checks pass, and stops otherwise
# IF RED (3): stop the merge; the published catalog would freeze, or ship unchecked
# SEEN RED: .github/workflows/catalog-publish.yml: `tee out/$t.log` -> `tee ../out/$t.log`
def test_publish_gates():
    assert run("echo '12/12 passed'") == 0, "passing suites must not stop the publish"
    assert run("echo 'SKIP  real catalog: no projection'") != 0, "a skipped real-catalog check must stop it"
    assert run("echo '11/12 passed'; exit 1") != 0, "a failing suite must stop it"


if __name__ == "__main__":
    test_publish_gates()
    print("publish gates: ok")
