#!/usr/bin/env python3
"""A test counts when it has been seen to fail for the right reason. docs/TESTING.md is the standard.

    python3 tools/testproof.py check                 # tests changed since HEAD, uncommitted included
    python3 tools/testproof.py check --staged        # what is about to be committed (.githooks/pre-commit)
    python3 tools/testproof.py check --base origin/main
    python3 tools/testproof.py prove js/api.test.js "a failed request is an error"
    python3 tools/testproof.py prove --base origin/main --runner node,python3
    python3 tools/testproof.py audit [--json]        # every test in the repository; judges nothing

`check` reads and runs nothing: each new test has its card, the break on the card applies, and
the test is not one of the shapes that cannot fail. A test that was here before, moved or edited,
needs no card; an edit may not leave it unable to fail. `prove` copies the repository to a scratch
folder, sees the test pass, makes the break, and requires one of the test's own assertions to
fail: an error thrown on the way there proves nothing. The checkout is never edited.

The card, in the comment above the test:

    MEASURES (function): what a person would see, hear, lose, or be told
    IF RED (2): what we would do
    SEEN RED: path/to/product/file: `text now` -> `text that breaks it`
    EXPECTS: docs/file.md "words that file says"      (design and copy tests: required)
    SOURCE RULE: why reading source is the point      (only when a test matches source text)
    RUN: command                                      (only when the default for the language is wrong)

A test_* file with no test functions is one test, and its card sits at the top.
"""
import argparse
import ast
import ctypes
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
from pathlib import Path, PurePosixPath

KINDS = ("feature", "function", "design", "copy")
LANGS = {".js": "js", ".mjs": "js", ".cjs": "js", ".ts": "js", ".py": "py", ".swift": "swift", ".kt": "kt", ".cs": "cs"}
BY_NAME = re.compile(r"(^|/)(test_[^/]*\.(py|mjs|js)|[^/]*[._-]test\.(js|mjs|cjs|ts)|[^/]*Tests?\.(swift|kt|cs))$")
BY_FOLDER = re.compile(r"(^|/)(tests?|[A-Za-z-]*Tests|androidTest|__tests__)/")
IGNORED = re.compile(r"(^|/)(node_modules|build|dist|bin|obj|vendor|\.claude|\.agents|fixtures)/")
RUN = {
    "js": "node {file}",
    "py": "python3 {file}",
    "swift": "sh tools/test_apple.sh",
    "kt": "sh android/gradlew -p android :app:testDebugUnitTest",
    "cs": "dotnet test {folder}",
}


# ── reading source ────────────────────────────────────────────────────────

def skip_token(s, i, lang):
    """The index after the string, comment, or regex that starts at i, or i when none does."""
    if s.startswith("#" if lang == "py" else "//", i):
        j = s.find("\n", i)
        return len(s) if j < 0 else j
    if s.startswith("/*", i) and lang != "py":
        j = s.find("*/", i + 2)
        return len(s) if j < 0 else j + 2
    if s.startswith(('"""', "'''"), i):
        j = s.find(s[i:i + 3], i + 3)
        return len(s) if j < 0 else j + 3
    c = s[i]
    if c == '"' or (c == "'" and lang != "swift") or (c == "`" and lang in ("js", "kt")):
        j = i + 1
        while j < len(s) and s[j] != c:
            if s[j] == "\n" and c != "`":
                return i + 1
            j += 2 if s[j] == "\\" else 1
        return j + 1
    if c == "/" and lang == "js" and re.search(r"(^|[(,=:\[!&|?{};\n>]|\breturn)\s*$", s[max(0, i - 12):i]):
        m = re.compile(r"/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+/[a-z]*").match(s, i)
        if m:
            return m.end()
    return i


def balanced(s, i, lang):
    """The index after the bracket that closes the one at i."""
    depth = 0
    while i < len(s):
        j = skip_token(s, i, lang)
        if j > i:
            i = j
            continue
        if s[i] in "([{":
            depth += 1
        elif s[i] in ")]}":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return len(s)


def code_only(s, lang):
    """The source with its comments (and a Python docstring) emptied."""
    out, i = [], 0
    while i < len(s):
        j = max(skip_token(s, i, lang), i + 1)
        if not s.startswith("#" if lang == "py" else ("//", "/*"), i) and not s.startswith(('"""', "'''"), i):
            out.append(s[i:j])
        i = j
    return "".join(out)


def body_end(s, i, lang):
    """Where a function ends, from the index after its parameter list: a block, or `= expression`."""
    m = re.compile(r"\s*(?::\s*[\w<>?.]+\s*)?(=>|=)").match(s, i) if lang in ("kt", "cs") else None
    if not m:
        brace = s.find("{", i)
        return balanced(s, brace, lang) if brace >= 0 else i
    i, seen = m.end(), False
    while i < len(s):
        j = skip_token(s, i, lang)
        if j > i:
            i = j
        elif s[i] in "([{":
            i, seen = balanced(s, i, lang), True
        elif s[i] == ";" or (s[i] == "\n" and seen and lang == "kt") or s[i] == "}":
            return i
        else:
            i += 1
    return i


def comment_above(lines, n):
    """The comment block that ends on the line before index n."""
    out, i = [], n - 1
    while i >= 0 and re.match(r"\s*(//|/\*|\*|#(?!if|end|else))", lines[i]):
        out.append(lines[i])
        i -= 1
    return "\n".join(reversed(out))


def tests_in(path, src):
    """[{name, start, body, card, line, whole}] for one file."""
    lang = LANGS.get(PurePosixPath(path).suffix)
    if not lang:
        return []
    lines = src.split("\n")
    found = []

    def add(name, a, b, extra=""):
        line = src.count("\n", 0, a)
        found.append({"name": name, "body": src[a:b], "line": line + 1, "whole": False,
                      "card": comment_above(lines, line) + "\n" + extra, "lang": lang})

    if lang == "py":
        try:
            tree = ast.parse(src)
        except SyntaxError:
            return []
        starts = [0]
        for text in lines:
            starts.append(starts[-1] + len(text) + 1)
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test"):
                first = min([node.lineno] + [d.lineno for d in node.decorator_list])
                add(node.name, starts[first - 1], starts[node.end_lineno], ast.get_docstring(node) or "")
    elif lang == "js":
        for m in re.finditer(r"^[ \t]*(?:await\s+)?((?:test|it)(?:\.(?:skip|only|todo))?)\(\s*(['\"`])((?:\\.|(?!\2).)*)\2\s*,", src, re.M):
            add(m[3].replace("\\", ""), m.start(1), balanced(src, m.end(1), lang))
    else:
        pattern = {
            "swift": r"^[ \t]*(?:@Test\b(?:\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?(?:\s*@\w+(?:\([^)]*\))?)*\s*(?:\w+\s+)*?func\s+(\w+|`[^`]+`)|(?:@MainActor\s+)?(?:override\s+)?func\s+(test\w+))\s*\(",
            "kt": r"^[ \t]*@Test\b(?:\([^)]*\))?(?:\s*@\w+(?:\([^)]*\))?)*\s*(?:\w+\s+)*fun\s+(\w+|`[^`]+`)\s*\(",
            "cs": r"^[ \t]*\[(?:\w*Fact|\w*Theory|Test|TestMethod|TestCase)\b[^\n]*\](?:\s*(?://[^\n]*|\[[^\n]*\]))*\s*(?:\w[\w<>]*\s+)+(\w+)\s*\(",
        }[lang]
        for m in re.finditer(pattern, src, re.M):
            name = next(g for g in m.groups() if g).strip("`")
            after = balanced(src, m.end() - 1, lang)
            end = body_end(src, after, lang)
            start = m.start() + len(m[0]) - len(m[0].lstrip())
            add(name, start, end)
    if not found and BY_NAME.search(path):
        found = [{"name": PurePosixPath(path).name, "body": src, "line": 1, "whole": True, "lang": lang,
                  "card": "\n".join(lines[:80])}]
    return found


def is_test_file(path):
    if IGNORED.search(path) or PurePosixPath(path).suffix not in LANGS:
        return False
    return bool(BY_NAME.search(path) or BY_FOLDER.search(path))


# ── the card ──────────────────────────────────────────────────────────────

def card_of(test):
    text = "\n".join(re.sub(r"^\s*(///?|/?\*+/?|#+)? ?", "", ln).replace("*/", "") for ln in test["card"].split("\n"))
    label = r"(?:MEASURES|IF RED|SEEN RED|EXPECTS|SOURCE RULE|RUN)\b[^:\n]*:"
    out = {}
    for m in re.finditer(rf"^({label})(.*?)(?=^{label}|^\s*$|\Z)", text, re.M | re.S):
        out.setdefault(m[1].split("(")[0].rstrip(": "), (m[1], " ".join(m[2].split())))
    return out


def seen_red(card):
    m = re.match(r"(\S+):\s*`(.+?)`\s*->\s*`(.*?)`", card.get("SEEN RED", ("", ""))[1])
    return {"file": m[1], "old": m[2], "new": m[3]} if m else None


# ── the shapes that cannot fail ───────────────────────────────────────────

ASSERT = re.compile(r"#expect|#require|\bXCT(?:Assert\w*|Fail|Unwrap)|\bIssue\.record|\bAssert\.\w+|\bShould\w*"
                    r"|\b(?:assert|expect|check|verify|must|require|fail|ok|refuse|eq)\w*(?:\.\w+)*\s*(?=[(<])", re.I)
FAILS = re.compile(r"\b(?:raise|throw|sys\.exit|process\.exit(?:Code)?)\b")
WEAK = re.compile(r"^typeof\s|NotNil|NotNull|!==?\s*(?:null|nil|undefined)|\bis not None\b|isinstance\(|hasattr\("
                  r"|toBeDefined|toBeTruthy|toBeInstanceOf|DoesNotThrow|NoThrow|constructor\.name|^\s*true\s*$", re.I)
FROZEN = re.compile(r"toMatchSnapshot|toMatchInlineSnapshot|toHaveScreenshot|assertSnapshot|verifyRoborazzi|captureRoboImage|VisualBaseline\.Matches")
SKIPPED = re.compile(r"^(?:test|it)\.(?:skip|todo)|@Ignore\b|@Disabled\b|\.disabled\(|\bSkip\s*=|@(?:unittest\.)?skip\b|pytest\.mark\.skip\b")
READS = r"(?:readFileSync|read_text|readText|ReadAllText|contentsOf|\bopen|\breadFile|\bsource|\bread)\s*\("
SOURCE = re.compile(r"\.(?:m?js|ts|css|html|swift|kt|cs|axaml|xaml|py|sql)\b")
MATCHES = r"(?:\.(?:includes|contains|match|matchAll|indexOf|test|search|find|count)\(|\bassert\.(?:match|doesNotMatch)|assertIn\b|assertNotIn\b|assertRegex|\bin\b|re\.(?:search|match|findall))"


def statements(body, lang):
    """The text of every assertion in a body, name included."""
    out = []
    for m in ASSERT.finditer(body):
        i = body.find("(", m.end())
        if i < 0:
            continue
        end = balanced(body, i, lang)
        tail = re.match(r"(?:\s*\.\w+(?:\([^()]*\))?)+", body[end:])
        out.append((m[0], body[i + 1:end - 1], tail[0] if tail else ""))
    if lang == "py":
        out += [("assert", m[1], "") for m in re.finditer(r"^\s*assert\s+(?!\()(.+)$", body, re.M)]
    return out


def split_args(text, lang):
    parts, i, a = [], 0, 0
    while i < len(text):
        j = skip_token(text, i, lang)
        if j > i:
            i = j
        elif text[i] in "([{":
            i = balanced(text, i, lang)
        else:
            if text[i] == ",":
                parts.append(text[a:i].strip())
                a = i + 1
            i += 1
    return [p for p in parts + [text[a:].strip()] if p]


LITERAL = re.compile(r"^(?:-?[\d_.]+\w?|'[^']*'|\"[^\"$\\]*\"|true|false|True|False)$")


def weak(name, args, tail, lang):
    parts = split_args(args, lang)
    if not parts:
        return False
    if WEAK.search(name + tail) or WEAK.search(parts[0]):
        # "refusal(work) is not null" asks a rule for its answer; "client is not null" asks nothing.
        return parts[0].startswith("typeof") or not re.search(r"\w\([^)\s]", parts[-1] if lang == "kt" else parts[0])  # Kotlin puts the message first
    if len(parts) > 1 and re.search(r"equal|eq\b", name, re.I) and LITERAL.match(parts[0]) and parts[0] == parts[1]:
        return True
    same = re.match(r"^\s*(\S+)\s*={2,3}\s*(\S+)\s*$", parts[0])
    return bool(same and LITERAL.match(same[1]) and same[1] == same[2])


def helpers_that_check(src, lang):
    """Names in this file whose body can fail, so a test that only calls one is judged by it."""
    names = set()
    for m in re.finditer(r"(?:function\s+|def\s+|func\s+|fun\s+|const\s+)(\w+)\s*(?:=\s*(?:async\s*)?)?\(", src):
        after = balanced(src, m.end() - 1, lang)
        if lang == "py":
            indent = re.search(r"[ \t]*$", src[:m.start()])[0]
            stop = re.compile(rf"\n{indent}(?=\S)").search(src, after)
            chunk = src[after:stop.start() if stop else len(src)]
        else:
            chunk = src[after:body_end(src, after, lang)]
        if ASSERT.search(chunk) or FAILS.search(chunk):
            names.add(m[1])
    return names


def shapes(test, src, card=None):
    """Why this test cannot fail usefully: [(code, sentence)]."""
    lang, out = test["lang"], []
    body, src = code_only(test["body"], lang), code_only(src, lang)
    # A definition is not a call: the test's own name must not count as its check.
    inner = body if test["whole"] else re.sub(r"(?:func|fun|def|void|Task)\s+(?:`[^`]+`|\w+)", "", body, count=1)
    if SKIPPED.search(body) and not test["whole"]:
        out.append(("skipped", "it is skipped, and a skipped test is not a pass"))
    states = statements(inner, lang)
    called = any(re.search(rf"\b{re.escape(h)}\s*\(", inner) for h in helpers_that_check(src, lang)) if not test["whole"] else False
    if not states and not FAILS.search(inner) and not called:
        out.append(("no-check", "it checks nothing: no line in it can fail"))
    elif states and not called and not FAILS.search(inner) and all(weak(*s, lang) for s in states):
        out.append(("exists-only", "it only checks that something exists, has a type, or does not crash"))
    if FROZEN.search(body):
        out.append(("frozen", "it compares with a frozen picture; measure the documented expectation instead"))
    if "SOURCE RULE" not in (card or {}):
        held = [m[1] for m in re.finditer(rf"\b(\w+)\s*(?::\s*\w+\s*)?=\s*[^\n;]*{READS}[^\n]*", src) if SOURCE.search(m[0])]
        for name, args, tail in states:
            text = re.sub(r"\"[^\"\n]*\"|'[^'\n]*'", "''", args + tail)
            if any(re.search(rf"\b{re.escape(v)}\b", text) for v in held) and re.search(MATCHES, name + "(" + text):
                out.append(("source-text", "it matches source text, so a rename breaks it and a real break may not"))
                break
    return out


# ── the repository ────────────────────────────────────────────────────────

class Repo:
    def __init__(self, root, staged=False):
        self.root, self.staged = Path(root), staged

    def git(self, *args):
        r = subprocess.run(["git", "-c", "core.quotepath=off", *args], cwd=self.root, capture_output=True, text=True, errors="replace")
        return r.stdout if r.returncode == 0 else None

    def read(self, path, ref=None):
        if ref or self.staged:
            return self.git("show", f"{ref or ''}:{path}")
        try:
            return (self.root / path).read_text(errors="replace")
        except OSError:
            return None

    def files(self):
        return sorted(set((self.git("ls-files", "-co", "--exclude-standard") or "").split("\n")) - {""})

    def changed(self, base, gone=False):
        args = ["diff", "--name-only", "--no-renames"] + ([] if gone else ["--diff-filter=d"]) + (["--cached"] if self.staged else [])
        names = self.git(*args, base)
        if names is None:
            raise SystemExit(f"testproof: git cannot read {base}")
        if not self.staged:
            names += self.git("ls-files", "-o", "--exclude-standard") or ""
        return sorted(set(names.split("\n")) - {""})


def squash(s):
    return " ".join(s.split())


def without_card(test):
    """What a test does. For a whole-file test, comment lines are not part of it."""
    if not test["whole"]:
        return squash(test["body"])
    return squash("\n".join(l for l in test["body"].split("\n") if not re.match(r"\s*(//|#|\*|/\*)", l)))


def changed_tests(repo, base):
    """[(path, source, test, the test it was at base or None)] for every test whose body is new here."""
    names = repo.changed(base, gone=True)
    sources = {p: repo.read(p) for p in names if PurePosixPath(p).suffix in LANGS}
    # A deleted file holds no tests; read as empty, a whole-file one would look new.
    now = {p: tests_in(p, s) if s is not None else [] for p, s in sources.items()}
    was = {}
    for p in now:
        src = repo.read(p, base) or ""
        was[p] = [{**t, "source": src} for t in tests_in(p, src)]
    # A moved test is not a new one: what left one file may turn up in another.
    left = [t for p in was for t in was[p] if without_card(t) not in {without_card(n) for n in now[p]}]
    out = []
    for path in filter(is_test_file, now):
        for t in now[path]:
            same = [o for o in was[path] + left if without_card(o) == without_card(t) and (t["whole"] or o["name"] == t["name"])]
            if not same:
                out.append((path, repo.read(path), t, next((o for o in was[path] + left if o["name"] == t["name"]), None)))
    return out


def problems(repo, src, test, before):
    card, out = card_of(test), []
    found = shapes(test, src, card)
    if before and not card_of(before) and not card:
        # Here before the standard: only what this edit made worse counts.
        had = {code for code, _ in shapes(before, before["source"])}
        return [why for code, why in found if code not in had]
    out += [why for _, why in found]

    head, text = card.get("MEASURES", ("", ""))
    kind = re.search(r"\((\w+)\)", head)
    if not text or not kind or kind[1] not in KINDS:
        out.append(f"needs `MEASURES ({'|'.join(KINDS)}):` and what a person would see, hear, lose, or be told")

    head, text = card.get("IF RED", ("", ""))
    level = re.search(r"\((\d)\)", head)
    if not text or not level or level[1] not in "0123":
        out.append("needs `IF RED (1|2|3):` and what we would do")
    elif level[1] == "0":
        out.append("is level 0: nobody would act on it, so delete it")

    br = seen_red(card)
    if not br:
        out.append("needs SEEN RED: file: `text now` -> `text that breaks it`")
    elif is_test_file(br["file"]):
        out.append(f"SEEN RED breaks a test file ({br['file']}); break the product")
    else:
        product = repo.read(br["file"])
        n = -1 if product is None else product.count(br["old"])
        if n != 1:
            out.append(f"SEEN RED no longer applies: {br['file']} " + ("does not exist" if n < 0 else f"holds that text {n} times, not once"))
        elif br["old"] == br["new"]:
            out.append("SEEN RED changes nothing")

    if kind and kind[1] in ("design", "copy"):
        m = re.match(r"(\S+)\s+[\"“](.+?)[\"”]", card.get("EXPECTS", ("", ""))[1])
        if not m:
            out.append(f"is a {kind[1]} test, so it needs `EXPECTS: docs/file.md \"words that file says\"`")
        else:
            doc = repo.read(m[1])
            if doc is None or squash(m[2]) not in squash(doc):
                out.append(f"EXPECTS cites words that {m[1]} does not say")
        if kind[1] == "copy":
            for name, args, tail in statements(test["body"], test["lang"]):
                if re.search(r"equal|eq\b|toBe\b|toHaveText", name + tail, re.I) and re.search(r"(['\"])(?:[^'\"\s]+\s+){5,}[^'\"]+\1", " , ".join(split_args(args, test["lang"])[:2]) + tail):
                    out.append("freezes one sentence; measure the rule the sentence follows")
                    break
    return out


def cmd_check(repo, base):
    tests = changed_tests(repo, base)
    bad = 0
    for path, src, test, before in tests:
        found = problems(repo, src, test, before)
        bad += bool(found)
        for p in found:
            print(f"FAIL {path}:{test['line']} \"{test['name']}\" {p}")
    if bad:
        print(f"\n{bad} of {len(tests)} new or changed tests do not count yet. The standard: docs/TESTING.md")
        return 1
    print(f"testproof: {len(tests)} new or changed tests, none refused" if tests else "testproof: no new or changed tests")
    return 0


# ── the proof ─────────────────────────────────────────────────────────────

NOT_HERE = 75      # a test's own way to say this computer cannot run it (no browser, too busy)
FAIL_MARK = re.compile(r"\bfail(?:ed|ure)?\b|✗|✕|✘|✖|❌|\bnot ok\b", re.I)
CRASH = re.compile(r"\b(?:Syntax|Reference|Type|Range|Name|Attribute|Import|ModuleNotFound|Indentation)Error\b")
# How each language's runners print an assertion that failed. Any other error is a crash.
OWN = {
    "js": re.compile(r"ERR_ASSERTION|\bAssertionError\b|^\s*(?:Error: )?expect\(", re.M),
    "py": re.compile(r"\bAssertionError\b|^E\s+assert\b| - assert\b", re.M),
    "swift": re.compile(r"Expectation failed|Issue recorded|\bXCT\w+ failed|error: .* : failed - "),
    "kt": re.compile(r"\bAssertionError\b|\bAssertionFailedError\b|\bComparisonFailure\b|\bMultipleFailure"),
}
NO_THROW = re.compile(r"Got unwanted exception|XCTAssertNoThrow failed|Unexpected exception thrown|Assert\.DoesNotThrow")
NEXT_TEST = re.compile(r"^\s*(?:[✖✔✘✗✕◇]|not ok \d|ok \d|(?:FAIL|ERROR): |={20}|Ran \d|Failed \S+ \[|Passed \S+ \[|\[xUnit|.* > .* (?:FAILED|PASSED)$)")
NOT_BUILT = re.compile(r"SyntaxError|IndentationError|Cannot find module|ModuleNotFoundError|\*\* BUILD FAILED \*\*|Testing cancelled because the build failed"
                       r"|^e: file:|Compilation error|error CS\d+|\.swift:\d+:\d+: error: (?!Expectation failed|Issue recorded)", re.M)


def copy_repo(repo, dest, link):
    clone = getattr(ctypes.CDLL(None), "clonefile", None) if sys.platform == "darwin" else None
    for name in repo.files():
        a, b = repo.root / name, dest / name
        if not a.is_file() and not a.is_symlink():
            continue
        b.parent.mkdir(parents=True, exist_ok=True)
        if a.is_symlink():
            b.symlink_to(os.readlink(a))
        elif not clone or clone(os.fsencode(a), os.fsencode(b), 0) != 0:
            shutil.copy2(a, b)
    for name in link:
        if (repo.root / name).exists() and not (dest / name).exists():
            (dest / name).parent.mkdir(parents=True, exist_ok=True)
            (dest / name).symlink_to(repo.root / name)
    # Some tools ask git for the file list, so the copy is a repository of its own.
    for args in (["init", "-q"], ["add", "-A", "-f"]):
        subprocess.run(["git", *args], cwd=dest, capture_output=True)


def run(cmd, cwd, limit):
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    p = subprocess.Popen(shlex.split(cmd), cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                         errors="replace", env={**env, "TESTPROOF": "1", "NO_COLOR": "1",
                                               "PYTHONDONTWRITEBYTECODE": "1"}, start_new_session=True)
    try:
        out, _ = p.communicate(timeout=limit)
        return p.returncode, re.sub(r"\x1b\[[0-9;]*m", "", out)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid, signal.SIGKILL)
        p.communicate()
        return None, ""


def failing_lines(out, test):
    lines = out.split("\n")
    if test["whole"]:
        return [i for i, l in enumerate(lines) if FAIL_MARK.search(l) and not re.search(r"\b0 (?:fail|failed|failures?)\b", l, re.I)]
    return [i for i, l in enumerate(lines) if test["name"] in l and FAIL_MARK.search(l.replace(test["name"], ""))]


def own_check(out, test, path, broken=""):
    """Did an assertion of this test fail, or did something throw before it was reached?"""
    lines, lang, name = out.split("\n"), test["lang"], PurePosixPath(path).name
    if test["whole"]:
        runner = re.search(r"^Ran \d+ tests? in |^TAP version|failing tests:$", out, re.M)
        died = re.search(r"^Traceback \(most recent|^Node\.js v\d", out, re.M)
        said = re.search(r"^[\s\[*-]*(?:FAIL(?:ED)?\b|[✗✘✖✕❌]|not ok\b)", out, re.M)
        if not runner and (said or not died):
            return True
        text = out
    else:
        text = ""
        for i in failing_lines(out, test):
            j = i + 1
            while j < len(lines) and not NEXT_TEST.match(lines[j]):
                j += 1
            text += "\n".join(lines[i:j]) + "\n"
    if NO_THROW.search(text):
        return False
    if lang == "cs":  # xUnit prints only the message a test gave, so look for the exception instead
        return not re.search(r"^\s*(?!Xunit\.)(?:\w+\.)*\w*Exception\s*:", text, re.M)
    said = OWN[lang].search(text)
    frames = re.findall(r'^\s*File "([^"]+)", line \d+.*\n\s*(.*)', text[:said.start()] if said else text, re.M)
    if said:  # an `assert` inside the product is not the test's
        return not (frames and broken and frames[-1][0].endswith("/" + broken))
    # A test may also say no with its own throw or raise.
    if lang == "js" and not CRASH.search(text):
        frame = re.search(r"^\s+at (.*)|^\s+stack: \|-\n(.*)", text, re.M)  # the line that threw, in either report
        return bool(frame and re.search(rf"[/\\]{re.escape(name)}:\d+", frame[1] or frame[2]))
    if lang == "py":
        return bool(frames and PurePosixPath(frames[-1][0]).name == name and frames[-1][1].startswith("raise "))
    return False


def prove(path, test, br, cmd, tree, limit, green):
    """(True, the failing line) or (False, why it is not a proof)."""
    if cmd not in green:
        green[cmd] = run(cmd, tree, limit)
    code, out = green[cmd]
    if code is None:
        return False, f"took longer than {limit} s before the break"
    if code != 0 or (failing_lines(out, test) and not test["whole"]):
        return False, "is already failing before the break:\n" + tail(out)
    target = tree / br["file"]
    kept = target.read_text()
    if kept.count(br["old"]) != 1:
        return False, "the break no longer applies"
    target.unlink()
    target.write_text(kept.replace(br["old"], br["new"]))
    try:
        code, out = run(cmd, tree, limit)
    finally:
        target.write_text(kept)
    if code is None:
        return False, f"took longer than {limit} s after the break"
    own = own_check(out, test, path, br["file"])
    if NOT_BUILT.search(out) and (test["whole"] or not own):
        return False, "stopped on code that does not build, not on its own check:\n" + tail(out)
    lines, hits = out.split("\n"), failing_lines(out, test)
    if not hits:
        return False, ("SURVIVED: still passes with the break in place" if code == 0
                       else "the run failed, but not at this test:\n" + tail(out))
    if not own:
        return False, "an error was thrown before any assertion of this test failed; break what it asserts instead:\n" + "\n".join(lines[hits[-1]:hits[-1] + 8])
    return True, lines[hits[0]].strip()[:200]


def tail(out):
    return "\n".join("      " + l for l in out.strip().split("\n")[-12:])


def cmd_prove(repo, args):
    if args.file:
        src = repo.read(args.file)
        if src is None:
            raise SystemExit(f"testproof: no file {args.file}")
        fresh = None
        picked = [(args.file, src, t) for t in tests_in(args.file, src) if not args.name or t["name"] == args.name]
        if not picked:
            raise SystemExit(f"testproof: no test named {args.name!r} in {args.file}")
    else:
        # A changed product file re-proves every card that breaks it: the tests that guard this change.
        touched, picked = set(repo.changed(args.base)), []
        fresh = {(p, t["name"]) for p, _, t, _ in changed_tests(repo, args.base)}
        for path in filter(is_test_file, repo.files()):
            src = repo.read(path) or ""
            if "SEEN RED:" not in src:
                continue
            for t in tests_in(path, src):
                br = seen_red(card_of(t))
                if br and ((path, t["name"]) in fresh or br["file"] in touched):
                    picked.append((path, src, t))
    runners = args.runner.split(",") if args.runner else None
    failed, proved, left, not_here, stale, green = 0, 0, {}, [], [], {}
    with tempfile.TemporaryDirectory(prefix="testproof-") as tmp:
        tree = Path(tmp).resolve() / repo.root.name
        tree.mkdir()
        copied = False
        for path, src, test in picked:
            card = card_of(test)
            br = seen_red(card)
            label = f"{path} \"{test['name']}\""
            cmd = card["RUN"][1].strip("`") if "RUN" in card else RUN[test["lang"]].format(file=shlex.quote(path), folder=shlex.quote(str(PurePosixPath(path).parent)))
            if not br:
                print(f"FAIL {label}: no SEEN RED line to prove")
                failed += 1
                continue
            if fresh is not None and (path, test["name"]) not in fresh and (repo.read(br["file"]) or "").count(br["old"]) != 1:
                stale.append(f"{label}: {br['file']} no longer holds `{br['old']}`")
                continue
            if runners and not any(r in cmd.split()[:2] or cmd.startswith(r) for r in runners):
                left.setdefault(cmd, []).append(f'{path} "{test["name"]}"')
                continue
            if not copied:
                copy_repo(repo, tree, args.link)
                copied = True
            if not (tree / br["file"]).is_file():
                ok, note = False, f"the break names {br['file']}, which does not exist"
            else:
                ok, note = prove(path, test, br, cmd, tree, args.timeout, green)
                if green[cmd][0] == NOT_HERE and not os.environ.get("CI"):
                    not_here.append(f'{path} "{test["name"]}": {tail(green[cmd][1]).split(chr(10))[-1].strip()}')
                    continue
            print(f"{'RED ' if ok else 'FAIL'} {label}\n      {note}")
            proved += ok
            failed += not ok
    print(f"\ntestproof: {proved} seen red, {failed} FAILED, {sum(map(len, left.values())) + len(not_here)} NOT PROVED HERE, {len(stale)} with an old break")
    for text in not_here:       # preflight repeats a line that starts with SKIP beside its "ok"
        print(f"SKIP  not proved here: {text}")
    notes = [("Not proved in this job", f"{len(t)} need `{cmd}`: {'; '.join(t[:5])}{' and more' if t[5:] else ''}", not cmd.startswith(("node", "python3"))) for cmd, t in left.items()]
    notes += [("SEEN RED is out of date; update it when you next touch the test", s, True) for s in stale]
    for title, text, loud in notes:
        print(f"::warning title={title}::{text}" if loud and os.environ.get("GITHUB_ACTIONS") else f"  {title}: {text}")
    return 1 if failed else 0


def cmd_audit(repo, as_json):
    rows, total, carded = [], 0, 0
    levels = {}
    for path in filter(is_test_file, repo.files()):
        src = repo.read(path)
        if src is None:
            continue
        for t in tests_in(path, src):
            total += 1
            card = card_of(t)
            kind = re.search(r"\((\w+)\)", card.get("MEASURES", ("", ""))[0])
            level = re.search(r"\((\d)\)", card.get("IF RED", ("", ""))[0])
            if kind and level:
                carded += 1
                key = f"{kind[1]} {level[1]}"
                levels[key] = levels.get(key, 0) + 1
            for code, why in shapes(t, src, card):
                rows.append({"file": path, "line": t["line"], "test": t["name"], "shape": code, "why": why})
    if as_json:
        print(json.dumps({"tests": total, "carded": carded, "by_kind_and_level": levels, "suspects": rows}, indent=1))
        return 0
    for r in rows:
        print(f"{r['shape']:<12} {r['file']}:{r['line']} {r['test']}")
    print(f"\n{total} tests, {carded} with a card {levels or ''}, {len(rows)} to look at. Read each before deleting it: this is a text search.")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description="A test counts when it has been seen to fail. docs/TESTING.md")
    ap.add_argument("--root", default=None, help="the repository (default: the one this folder is in)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check")
    c.add_argument("--staged", action="store_true")
    c.add_argument("--base", default="HEAD")
    p = sub.add_parser("prove")
    p.add_argument("file", nargs="?")
    p.add_argument("name", nargs="?")
    p.add_argument("--base", default="HEAD")
    p.add_argument("--runner", help="only commands that start with one of these, such as node,python3")
    p.add_argument("--link", action="append", default=[], help="an ignored path the test needs, such as node_modules")
    p.add_argument("--timeout", type=int, default=900)
    a = sub.add_parser("audit")
    a.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)
    root = args.root or subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip() or "."
    repo = Repo(root, staged=getattr(args, "staged", False))
    base = getattr(args, "base", "HEAD")
    if base != "HEAD":
        args.base = base = (repo.git("merge-base", base, "HEAD") or base).strip()
    if args.cmd == "check":
        return cmd_check(repo, base)
    if args.cmd == "prove":
        return cmd_prove(repo, args)
    return cmd_audit(repo, args.json)


if __name__ == "__main__":
    sys.exit(main())
