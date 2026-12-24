#!/usr/bin/env python3
"""Which mutants the Apple plays check runs, and that a skipped one still has to apply.

Runs the workflow's own "Negative controls" script in a small repository with a stand-in xcodebuild. A failure
means a pull request would skip a mutant it has to run, or pass a guard that no longer matches its file.
"""
import os
import pathlib
import subprocess
import tempfile
import textwrap

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT = (ROOT / ".github/workflows/apple-plays-check.yml").read_text()
STEP = TEXT[TEXT.index("      - name: Negative controls"):]
SCRIPT = textwrap.dedent(STEP[STEP.index("        run: |\n") + len("        run: |\n"):])
HEAD = SCRIPT[:SCRIPT.index("run_mutant apple/")]
MUTANT = "run_mutant apple/Core/A.swift 's#let on = true#let on = false#' ATests\n"
END = 'echo "mutants: $ran run, $skipped skipped"\n'

FILES = {
    "apple/Core/A.swift": "let on = true\n",
    "apple/Core/B.swift": "let b = 1\n",
    "apple/Tests/ATests.swift": 'struct ATests { let golden = "a_rule" }\n',
    "catalog/tests/golden/a_rule.json": "{}\n",
    ".github/workflows/apple-plays-check.yml": "# mutants\n",
}


def check(change, mutants=MUTANT, base=True):
    """(exit code, mutants built, output) for a change on top of FILES."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        repo, temp, bin_ = tmp / "repo", tmp / "temp", tmp / "bin"
        temp.mkdir()
        bin_.mkdir()

        def git(*args):
            return subprocess.run(["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=t@t", *args],
                                  check=True, capture_output=True, text=True).stdout.strip()

        def write(files):
            for name, body in files.items():
                (repo / name).parent.mkdir(parents=True, exist_ok=True)
                (repo / name).write_text(body)

        write(FILES)
        git("init", "-q")
        git("add", "-A")
        git("commit", "-qm", "base")
        sha = git("rev-parse", "HEAD")
        write(change)
        git("add", "-A")
        git("commit", "-qm", "change", "--allow-empty")
        git("remote", "add", "origin", str(repo))
        fake = bin_ / "xcodebuild"
        fake.write_text('#!/bin/sh\ncat apple/Core/A.swift >> "$RUNNER_TEMP/built"\necho "✘ Test on() recorded an issue"\n')
        fake.chmod(0o755)
        env = dict(os.environ, PATH=f"{bin_}:{os.environ['PATH']}", RUNNER_TEMP=str(temp), BASE=sha if base else "")
        r = subprocess.run(["bash", "-e", "-c", HEAD + mutants + END], cwd=repo, env=env, capture_output=True, text=True)
        built = (temp / "built").read_text().splitlines() if (temp / "built").exists() else []
        if r.returncode == 0:
            assert (repo / "apple/Core/A.swift").read_text() == change.get("apple/Core/A.swift", FILES["apple/Core/A.swift"]), \
                "the guarded file was not put back"
        return r.returncode, built, r.stdout + r.stderr


def expect(name, change, code, builds, **kw):
    got, built, out = check(change, **kw)
    assert got == code and len(built) == builds, f"{name}: exit {got}, built {built}\n{out}"
    # A mutant that is built is built broken.
    assert all(line == "let on = false" for line in built), f"{name}: built the unmutated file {built}"


expect("an unrelated file", {"apple/Core/B.swift": "let b = 2\n"}, 0, 0)
expect("only the guarded file", {"apple/Core/A.swift": "let on = true\nlet other = 1\n"}, 0, 0)
expect("the guarded line reworded", {"apple/Core/A.swift": "let on = !off\n"}, 1, 0)
expect("its suite", {"apple/Tests/ATests.swift": 'struct ATests { let golden = "a_rule" } // edited\n'}, 0, 1)
expect("its golden file", {"catalog/tests/golden/a_rule.json": '{"n":1}\n'}, 0, 1)
expect("its line in the workflow", {".github/workflows/apple-plays-check.yml": "# mutants\n" + MUTANT}, 0, 1)
expect("a weekly or manual run", {}, 0, 1, base=False)
expect("a suite with no file", {"apple/Tests/ATests.swift": "struct Renamed {}\n"}, 0, 1)

print("ok: the plays check's selection rules")
