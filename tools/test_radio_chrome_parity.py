#!/usr/bin/env python3
"""RADIOS-DESIGN §4.2 rules 2 and 3: radio mode's fade and hold rules say the same thing on the three stacks.

The rule lives in three languages (js/radio-mode.js, apple/Core/Radios/RadioChrome.swift,
android/.../data/RadioChrome.kt), so a change to one is caught here before it ships as a difference:

  * the holds: which facts hold the chrome for the whole session (assistive technology and a Listen Together guest)
    and which hold it for now (loading, buffering, error, offline, focus in the chrome, a menu, a sheet), each
    platform's names mapped to one vocabulary (VoiceOver, Switch Control, Full Keyboard Access, TalkBack, Switch Access
    and the web's ?a11y=1 door are all "assistive");
  * the wake: a radio control's own input never reveals the chrome (Apple and Android guard their `wake` on it; the web
    lets an input the radio consumed, `defaultPrevented`, go by);
  * a hold that arrives while the chrome is hidden reveals it;
  * the idle: `numbers.chromeIdleS`, 4 s when the data has none;
  * the placement numbers Apple and Android share (floor 240, band at most 400 and at least 320, gutter 8 or 16).

    python3 tools/test_radio_chrome_parity.py            # exit 1 on any drift
    python3 tools/test_radio_chrome_parity.py --control  # plants drifts in the Android copy; each must be caught
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = {
    'web': 'js/radio-mode.js',
    'apple': 'apple/Core/Radios/RadioChrome.swift',
    'android': 'android/app/src/main/java/com/example/appname/data/RadioChrome.kt',
}
# The web's idle fallback is read where the chrome is made (js/app.js), not in radio-mode.js.
WEB_APP = 'js/app.js'
ALIASES = {
    'door': 'assistive', 'voiceOver': 'assistive', 'switchControl': 'assistive', 'fullKeyboardAccess': 'assistive',
    'talkBack': 'assistive', 'switchAccess': 'assistive',
    'guest': 'guest', 'online': 'offline', 'focusInChrome': 'focusInChrome', 'menuOpen': 'menuOpen', 'sheetOpen': 'sheetOpen',
}
PHASES = {'loading', 'buffering', 'error'}


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def holds_body(stack, src):
    pat = {
        'web': r'function holds\(f, forGood\) \{(.*?)\n  \}',
        'apple': r'static func holds\(_ f: Facts, forGood: Bool = false\) -> Bool \{(.*?)\n    \}',
        'android': r'fun holds\(f: Facts, forGood: Boolean = false\): Boolean \{(.*?)\n    \}',
    }[stack]
    m = re.search(pat, src, re.S)
    return m.group(1) if m else None


# Each platform's own assistive signals, every one of which must hold the chrome for good.
ASSISTIVE = {
    'web': {'door'},
    'apple': {'voiceOver', 'switchControl', 'fullKeyboardAccess'},
    'android': {'talkBack', 'switchAccess'},
}


def facts(text):
    names = set()
    for n in re.findall(r'\bf\.(\w+)', text):
        if n == 'phase':
            continue
        names.add(ALIASES.get(n, n))
    for p in re.findall(r'(?:Phase\.|\.|\')(Loading|Buffering|Error|loading|buffering|error)\b', text):
        names.add(p.lower())
    return names


def rules(stack, src, app=''):
    out = {}
    body = holds_body(stack, src)
    if body is None:
        return {'error': 'holds() not found'}
    cut = re.split(r'if \(?forGood\)?', body, maxsplit=1)
    out['forGood'] = facts(cut[0])
    out['assistiveMissing'] = sorted(ASSISTIVE[stack] - set(re.findall(r'\bf\.(\w+)', cut[0])))
    out['forNow'] = facts(cut[1]) if len(cut) > 1 else set()
    if stack == 'web':
        out['knobQuiet'] = 'consumed = e.defaultPrevented' in src and '!e.defaultPrevented' in src
        out['holdReveals'] = bool(re.search(r'check\(\) \{ if \(on && hidden && o\.held\(\)\) \{ reveal\(\)', src))
        m = re.search(r'chromeIdleS \?\? (\d+(?:\.\d+)?)\) \* 1000', app)
        out['idle'] = float(m.group(1)) if m else None
    elif stack == 'apple':
        out['knobQuiet'] = 'guard on, input != .radioControl else { return }' in src
        out['holdReveals'] = bool(re.search(r'if held \{\s*if hidden \{ hidden = false \}', src))
        m = re.search(r'chromeIdleS = (\d+(?:\.\d+)?)', read('apple/Core/Radios/RadioSpecData.swift'))
        out['idle'] = float(m.group(1)) if m else None
    else:
        out['knobQuiet'] = 'if (!on || input == Input.RadioControl) return this' in src
        out['holdReveals'] = 'if (held) return copy(hidden = false' in src
        m = re.search(r'val chromeIdleS: Double = (\d+(?:\.\d+)?)', read('android/app/src/main/java/com/example/appname/data/RadioSpecData.kt'))
        out['idle'] = float(m.group(1)) if m else None
    if stack != 'web':
        num = lambda pat: (lambda m: float(m.group(1)) if m else None)(re.search(pat, src))
        out['floor'] = num(r'(?:static let floor: CGFloat|const val FLOOR) = (\d+)')
        out['bandMax'] = num(r'(?:static let bandMax: CGFloat|const val BAND_MAX) = (\d+)')
        out['bandMin'] = num(r'(?:static let bandMin: CGFloat|const val BAND_MIN) = (\d+)')
        g = re.search(r'< 600f?\s*&&\s*[\w.]+\s*>\s*[\w.]+\)?\s*\?\s*(\d+)f?\s*:\s*(\d+)', src) or \
            re.search(r'if \(w < 600f && h > w\) (\d+)f else (\d+)f', src)
        out['gutter'] = (int(g.group(1)), int(g.group(2))) if g else None
    return out


def check(src, app):
    got = {k: rules(k, v, app) for k, v in src.items()}
    bad = []
    for k, r in got.items():
        if 'error' in r:
            bad.append(f'{k}: {r["error"]}')
    if bad:
        return bad, got
    want_good = {'assistive', 'guest'}
    want_now = PHASES | {'offline', 'focusInChrome', 'menuOpen', 'sheetOpen'}
    for k, r in got.items():
        if r['forGood'] != want_good:
            bad.append(f'{k}: holds for good {sorted(r["forGood"])}, the rule is {sorted(want_good)}')
        if r['forNow'] != want_now:
            bad.append(f'{k}: holds for now {sorted(r["forNow"])}, the rule is {sorted(want_now)}')
        if r['assistiveMissing']:
            bad.append(f'{k}: {r["assistiveMissing"]} no longer hold the chrome')
        if not r['knobQuiet']:
            bad.append(f'{k}: a radio control\'s own input may wake the chrome')
        if not r['holdReveals']:
            bad.append(f'{k}: a hold arriving while hidden does not reveal the chrome')
        if r['idle'] != 4.0:
            bad.append(f'{k}: idle fallback {r["idle"]}, the rule is 4 s')
    for key in ('floor', 'bandMax', 'bandMin', 'gutter'):
        a, b = got['apple'].get(key), got['android'].get(key)
        if a is None or a != b:
            bad.append(f'placement {key}: Apple {a}, Android {b}')
    return bad, got


def main():
    src = {k: read(p) for k, p in FILES.items()}
    app = read(WEB_APP)
    bad, got = check(src, app)
    if '--control' in sys.argv:
        a = src['android']
        plants = {
            'TalkBack no longer holds': a.replace('if (f.talkBack || f.switchAccess || f.guest)', 'if (f.switchAccess || f.guest)'),
            'a menu no longer holds': a.replace(' || f.menuOpen', ''),
            'a knob turn wakes': a.replace('if (!on || input == Input.RadioControl) return this', 'if (!on) return this'),
            'a hold no longer reveals': a.replace('if (held) return copy(hidden = false, ', 'if (held) return copy('),
            'the band floor moved': a.replace('const val BAND_MIN = 320f', 'const val BAND_MIN = 156f'),
        }
        for name, planted in plants.items():
            if planted == a:
                print(f'FAIL: control {name!r} did not apply')
                return 1
            caught, _ = check(dict(src, android=planted), app)
            if not caught:
                print(f'FAIL: control {name!r} was not caught')
                return 1
            print(f'control caught ({name}):', caught[0])
    for k, r in got.items():
        print(k, {x: (sorted(v) if isinstance(v, set) else v) for x, v in r.items()})
    for line in bad:
        print('FAIL', line)
    print('FAIL' if bad else 'PASS', f'{len(bad)} problems')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
