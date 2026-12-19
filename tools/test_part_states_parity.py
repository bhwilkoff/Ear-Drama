#!/usr/bin/env python3
"""PLAYS-DESIGN §2.13 (Decision 098): the four part states and the relay's refusals are one set on five stacks.

Reads the states, the refusals and the retired moves from catalog/tests/golden/part_states.json, then the same from
js/plays-core.js, Apple's Production.swift and Relay.swift, Android's Production.kt and Relay.kt, and the Worker's
plays-relay.js with the CHECK in worker/migrations/0003_plays.sql. A stack fails when its states or refusals differ
from the file's, when its relay still defines a retired move (finish, reopen, current), or when it still says
"while no other part".

    python3 tools/test_part_states_parity.py            # exit 1 on drift in a required stack
    python3 tools/test_part_states_parity.py --strict   # every stack required (ignores tools/parity_pending.json)
    python3 tools/test_part_states_parity.py --control  # plants a fifth state, a renamed refusal, a restored `current`

A stack named under this guard in tools/parity_pending.json is expected red until its port lands: its problems are
printed and do not fail the run. To make a stack required, delete its name there (the run fails while a pending
stack passes, so this cannot be forgotten).
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'test_part_states_parity'
ANDROID = 'android/app/src/main/java/com/example/appname/plays/'
FILES = {
    'web': {'relay': 'js/plays-core.js'},
    'apple': {'model': 'apple/Core/Plays/Production.swift', 'relay': 'apple/Core/Plays/Relay.swift'},
    'android': {'model': ANDROID + 'Production.kt', 'relay': ANDROID + 'Relay.kt'},
    'worker': {'relay': 'worker/src/plays-relay.js', 'model': 'worker/migrations/0003_plays.sql'},
}
DEFINES = {
    'web': r'\b(?:function|const|let)\s+({})\b',
    'apple': r'\bfunc\s+({})\s*\(',
    'android': r'\bfun\s+({})\s*\(',
    'worker': r'\bexport\s+(?:function|const)\s+({})\b',
}


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def block(text, opener):
    """The braces block that follows the first match of `opener`, or ''."""
    m = re.search(opener, text)
    if not m:
        return ''
    i = text.index('{', m.end() - 1)
    depth = 0
    for j in range(i, len(text)):
        depth += {'{': 1, '}': -1}.get(text[j], 0)
        if depth == 0:
            return text[i + 1:j]
    return ''


def lower_first(s):
    return s[:1].lower() + s[1:]


def states(stack, src):
    if stack == 'web':
        return set(re.findall(r"status(?::| ===| !==)\s*'(\w+)'", src['relay']))
    if stack == 'apple':
        m = re.search(r'enum Status\b[^{]*\{([^}]*)\}', src['model'])
        return set(re.findall(r'\b(\w+)\b', m.group(1).replace('case', ''))) if m else set()
    if stack == 'android':
        return set(re.findall(r'@SerialName\("(\w+)"\)', block(src['model'], r'enum class Status\s*\{')))
    relay = set(re.findall(r'(?:status|statusOf\([^)]*\))\s*(?:===|!==)\s*"(\w+)"', src['relay']))
    relay |= {w for group in re.findall(r'\[((?:"\w+",?\s*)+)\]\.includes\(statusOf', src['relay']) for w in re.findall(r'"(\w+)"', group)}
    relay |= set(re.findall(r'return "(\w+)";', block(src['relay'], r'export function statusOf\b[^{]*\{')))
    relay |= set(re.findall(r'\? "(\w+)" : null', src['relay']))
    return relay


def table_states(src):
    m = re.search(r"status\s+TEXT NOT NULL CHECK \(status IN \(([^)]*)\)\)", block_of_table(src['model'], 'play_parts'))
    return set(re.findall(r"'(\w+)'", m.group(1))) if m else set()


def block_of_table(sql, table):
    m = re.search(r'CREATE TABLE %s \((.*?)\n\);' % table, sql, re.S)
    return m.group(1) if m else ''


def refusals(stack, src):
    if stack == 'web':
        return set(re.findall(r"new Refusal\('(\w+)'", src['relay']))
    if stack == 'apple':
        return set(re.findall(r'\bcase\s+(\w+)', block(src['relay'], r'enum Refusal\b[^{]*\{')))
    if stack == 'android':
        return {lower_first(n) for n in re.findall(r'data (?:class|object) (\w+)', block(src['relay'], r'sealed class Refusal\b[^{]*\{'))}
    return set(re.findall(r'error: "(\w+)"', src['relay']))


def check(stack, src, golden):
    bad = []
    want = set(golden['states'])
    got = states(stack, src)
    if got != want:
        bad.append(f'{stack}: states are {sorted(got)}, the file says {sorted(want)}')
    # No row is an open part, so the table allows every state but `open`.
    if stack == 'worker' and table_states(src) != want - {'open'}:
        bad.append(f"worker: play_parts allows {sorted(table_states(src))}, the file says {sorted(want - {'open'})}")
    r = golden['refusals']
    want = set(r['worker'].values()) | set(r['workerOnly']) if stack == 'worker' else set(r['device'])
    got = refusals(stack, src)
    if got != want:
        extra, missing = sorted(got - want), sorted(want - got)
        bad.append(f'{stack}: refusals differ: not in the file {extra}, missing {missing}')
    moves = '|'.join(golden['retiredMoves'])
    still = sorted(set(re.findall(DEFINES[stack].format(moves), src['relay'])))
    if still:
        bad.append(f'{stack}: the relay still defines {still}')
    if golden['retiredPhrase'] in src['relay']:
        bad.append(f"{stack}: the relay still says \"{golden['retiredPhrase']}\"")
    return bad


def control(sources, golden):
    def planted(stack, key, a, b):
        text = sources[stack][key]
        if a not in text:
            return None, f'{stack}: the control could not plant ({a!r} is not in {FILES[stack][key]})'
        before = set(check(stack, sources[stack], golden))
        after = set(check(stack, dict(sources[stack], **{key: text.replace(a, b, 1)}), golden))
        return sorted(after - before), None

    plants = [
        ('a fifth state', 'apple', 'model', 'case open, recording, done, silent', 'case open, recording, done, silent, paused'),
        ('a renamed refusal', 'android', 'relay', 'class NotOpen(', 'class NotFree('),
        ('a restored current', 'worker', 'relay', 'export function next(', 'export function current() {}\nexport function next('),
        ('a state the table does not allow', 'worker', 'model', "('recording', 'done', 'silent')", "('recording', 'done')"),
        ('a lock on another part', 'worker', 'relay', 'return { error: "not_open" };\n  return null;', 'return { error: "another_part_is_recording" };\n  return null;'),
    ]
    ok = True
    for name, stack, key, a, b in plants:
        new, why = planted(stack, key, a, b)
        if not new:
            print(f'FAIL the control "{name}" was not caught: {why or "no new problem"}')
            ok = False
        else:
            print(f'control caught ({name}): {new[0]}')
    return ok


def main():
    golden = json.loads(read('catalog/tests/golden/part_states.json'))
    sources = {stack: {k: read(p) for k, p in files.items()} for stack, files in FILES.items()}
    if '--control' in sys.argv:
        ok = control(sources, golden)
        print('PASS every control caught' if ok else 'FAIL')
        return 0 if ok else 1
    pending = {} if '--strict' in sys.argv else json.loads(read('tools/parity_pending.json')).get(NAME, {})
    failed = 0
    for stack in FILES:
        bad = check(stack, sources[stack], golden)
        if stack in pending:
            if bad:
                print(f'EXPECTED RED until the ports land: {stack} ({pending[stack]}), {len(bad)} problems')
                for line in bad:
                    print('  expected', line)
            else:
                print(f'FAIL {stack} passes: delete "{stack}" under {NAME} in tools/parity_pending.json, so it stays required')
                failed += 1
        else:
            for line in bad:
                print('FAIL', line)
            failed += len(bad)
            if not bad:
                print(f'ok   {stack}')
    red = sorted(pending)
    print(('FAIL' if failed else 'PASS'), f'{failed} problems in required stacks;', f'expected red until the ports land: {red}' if red else 'every stack required')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
