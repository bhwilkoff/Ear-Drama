#!/usr/bin/env python3
"""PLAYS-DESIGN §2.15 and §11.7: one name for one thing, the same words on the web, Apple and Android.

Reads catalog/tests/golden/make_words.json and, over the string literals of each platform's sources (comments
are not read): every sentence is there word for word (a slot is the platform's own interpolation); every button
word is a string by itself, compared without case on Apple (title case there); no retired form is there; and the
word "production" stands in no sentence, heading or button.

    python3 tools/test_make_words.py            # exit 1 on drift in a required platform
    python3 tools/test_make_words.py --strict   # every platform required (ignores tools/parity_pending.json)
    python3 tools/test_make_words.py --control  # plants a retired button, a reworded refusal, "production" in a label

A platform named under this guard in tools/parity_pending.json is expected red until its words sweep lands: its
problems are printed and do not fail the run. To make it required, delete its name there (the run fails while a
pending platform passes, so this cannot be forgotten).
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'test_make_words'
ROOTS = {
    'web': (['js', 'index.html'], ('.js', '.html')),
    'apple': (['apple/Shared', 'apple/Core/Plays', 'apple/macOS', 'apple/tvOS'], ('.swift',)),
    'android': (['android/app/src/main/java'], ('.kt',)),
}
SKIP = ('.test.js', '.min.js')


def files(platform):
    roots, ends = ROOTS[platform]
    out = []
    for r in roots:
        top = os.path.join(ROOT, r)
        if os.path.isfile(top):
            out.append(top)
            continue
        for d, dirs, names in os.walk(top):
            dirs.sort()
            out += [os.path.join(d, n) for n in sorted(names) if n.endswith(ends) and not n.endswith(SKIP)]
    return out


def literals(text, js):
    """The string literals of a source text, comments skipped. A quote with no partner on its line is not a string."""
    out, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        two = text[i:i + 2]
        if two == '//':
            i = text.find('\n', i)
            i = n if i < 0 else i
        elif two == '/*':
            j = text.find('*/', i + 2)
            i = n if j < 0 else j + 2
        elif text[i:i + 3] == '"""' and not js:
            j = text.find('"""', i + 3)
            j = n if j < 0 else j
            out.append(text[i + 3:j])
            i = j + 3
        elif c == '"' or (js and c in "'`"):
            j, multi = i + 1, c == '`'
            while j < n and text[j] != c and (multi or text[j] != '\n'):
                j += 2 if text[j] == '\\' else 1
            if j < n and text[j] == c:
                out.append(text[i + 1:j])
                i = j + 1
            else:
                i += 1
        else:
            i += 1
    return out


def html_strings(text):
    return re.findall(r'>([^<>]+)<', text) + re.findall(r'(?:aria-label|title|placeholder|value|alt)="([^"]*)"', text)


def norm(s):
    s = re.sub(r'\\u\{?2019\}?', "'", s).replace('\u2019', "'").replace("\\'", "'").replace('\\"', '"')
    return re.sub(r'\s+', ' ', s).strip()


def strings(platform, texts):
    out = []
    for path, text in texts.items():
        found = html_strings(text) if path.endswith('.html') else literals(text, js=path.endswith('.js'))
        for s in found:
            out.append(norm(s))
            # Markup inside a script's string: the words between its tags are strings too.
            if '<' in s:
                out += [norm(x) for x in html_strings(s)]
    return out


def said(s):
    """What a string says once its interpolations are out: `${x.production}` and `\\(production.title)` name code."""
    return re.sub(r'\$\{[^}]*\}|\\\([^)]*\)|\$\w+', ' ', s)


def prose(s):
    """A string a person reads, not a key, a path, a selector or a list of capitals."""
    return bool(re.match(r'^\s*[A-Z]', s)) and s != s.upper() and not re.search(r'[/_=#]', s) and len(s) < 200


def check(platform, texts, golden):
    found = strings(platform, texts)
    joined = '\n'.join(found)
    lowered = {s.lower() for s in found}
    exact = set(found)
    fold = platform == 'apple'
    bad = []
    for s in golden['sentences']:
        if platform not in s.get('only', [platform]):
            continue
        pattern = re.sub(r'\\\{\w+\\\}', '.+?', re.escape(s['text']))
        if not re.search(pattern, joined):
            bad.append(f"{platform}: the sentence for {s['key']} is not there: \"{s['text']}\"")
    for b in golden['buttons']:
        if platform not in b.get('only', [platform]):
            continue
        if (b['text'].lower() not in lowered) if fold else (b['text'] not in exact):
            bad.append(f"{platform}: the word \"{b['text']}\" is not there")
    for r in golden['retired']:
        if 'is' in r and r['is'].lower() in lowered:
            bad.append(f"{platform}: the retired \"{r['is']}\" is still there")
        if 'has' in r and r['has'] in joined:
            bad.append(f"{platform}: the retired \"{r['has']}\" is still there")
    word = re.compile(r'\b%ss?\b' % re.escape(golden['retiredWord']), re.I)
    for s in sorted({s for s in found if word.search(said(s)) and prose(said(s))}):
        bad.append(f"{platform}: \"{golden['retiredWord']}\" on screen: \"{s[:90]}\"")
    return bad


def control(sources, golden):
    """Each plant goes into a copy cleaned of what it plants, so today's own red cannot stand in for the catch."""
    def swapped(platform, old, new):
        return {path: re.sub(re.escape(old), new, text, flags=re.I) for path, text in sources[platform].items()}

    def caught(platform, clean, plant, rules=golden):
        first = sorted(path for path in clean if not path.endswith('.html'))[0]
        return sorted(set(check(platform, dict(clean, **{first: clean[first] + plant}), rules)) - set(check(platform, clean, rules)))

    still = 'A speaking part needs a voice.'
    probe = dict(golden, sentences=golden['sentences'] + [{'key': 'speaking_part_needs_a_voice', 'text': still}])
    whole = set(check('apple', sources['apple'], probe))
    results = [
        ('a retired button', caught('web', swapped('web', 'Done with this part', 'Done'), "\nconst planted = 'Done with this part';\n")),
        ('"production" in a button label', caught('android', sources['android'], '\nval planted = "Delete this production"\n')),
        # A refusal every platform has today, reworded on one: its sentence must go missing.
        ('a reworded refusal', sorted(set(check('apple', swapped('apple', still, 'A speaking part wants a voice.'), probe)) - whole)),
    ]
    ok = True
    for name, new in results:
        if not new:
            print(f'FAIL the control "{name}" was not caught')
            ok = False
        else:
            print(f'control caught ({name}): {new[0]}')
    # A comment is not a string: the same retired words in a comment must change nothing.
    quiet = caught('web', swapped('web', 'Done with this part', 'Done'), '\n// Done with this part\n/* Done with this part */\n')
    if quiet:
        print('FAIL a comment was read as a string:', quiet[0])
        ok = False
    else:
        print('control passed (a comment is not read)')
    return ok


def main():
    with open(os.path.join(ROOT, 'catalog/tests/golden/make_words.json'), encoding='utf-8') as f:
        golden = json.load(f)
    sources = {}
    for platform in ROOTS:
        sources[platform] = {}
        for path in files(platform):
            with open(path, encoding='utf-8') as f:
                sources[platform][os.path.relpath(path, ROOT)] = f.read()
        if not sources[platform]:
            print(f'FAIL {platform}: no source files were read')
            return 1
    if '--control' in sys.argv:
        ok = control(sources, golden)
        print('PASS every control caught' if ok else 'FAIL')
        return 0 if ok else 1
    pending = {}
    if '--strict' not in sys.argv:
        with open(os.path.join(ROOT, 'tools/parity_pending.json'), encoding='utf-8') as f:
            pending = json.load(f).get(NAME, {})
    failed = 0
    for platform in ROOTS:
        bad = check(platform, sources[platform], golden)
        if platform in pending:
            if bad:
                print(f'EXPECTED RED until the ports land: {platform} ({pending[platform]}), {len(bad)} problems')
                for line in bad:
                    print('  expected', line)
            else:
                print(f'FAIL {platform} passes: delete "{platform}" under {NAME} in tools/parity_pending.json, so it stays required')
                failed += 1
        else:
            for line in bad:
                print('FAIL', line)
            failed += len(bad)
            if not bad:
                print(f'ok   {platform} ({len(sources[platform])} files)')
    red = sorted(pending)
    print(('FAIL' if failed else 'PASS'), f'{failed} problems in required platforms;', f'expected red until the ports land: {red}' if red else 'every platform required')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
