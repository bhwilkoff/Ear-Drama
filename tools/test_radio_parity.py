#!/usr/bin/env python3
"""RADIOS-DESIGN §9: the stored keys (§8.3), the menu's fixed choices and the radio names match on the three stacks.

Apple and Android name each radio from design-radios.json; the web names them in js/app.js (RADIO_NAMES) and in
index.html's menu, so those two must say what the data says, in the data's `set` order.

    python3 tools/test_radio_parity.py            # exit 1 on any drift
    python3 tools/test_radio_parity.py --control  # plants a renamed key and a renamed radio; both must be caught
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEYS = ['ed.radio.on', 'ed.radio.pin', 'ed.radio.last']
FILES = {
    'web': 'js/app.js',
    'apple': 'apple/Core/Radios/RadioSpec.swift',
    'android': 'android/app/src/main/java/com/example/appname/data/RadioSpec.kt',
}
FIXED = [('off', 'Off'), ('match', 'Match the air date')]


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def check(src, data, html):
    bad = []
    for stack, text in src.items():
        if stack == 'web':
            found = set(re.findall(r"ed\.radio\.(on|pin|last)", text)) | (
                {'on', 'pin', 'last'} if 'ed.radio.${key}' in text else set())
            missing = [k for k in KEYS if k.split('.')[-1] not in found]
        else:
            missing = [k for k in KEYS if f'"{k}"' not in text]
        if missing:
            bad.append(f'{stack}: stored keys missing {missing}')
        for k, label in FIXED:
            if label not in text:
                bad.append(f'{stack}: menu choice {k!r} is not labeled {label!r}')
    names = [(rid, data['radios'][rid]['name']) for rid in data['set']]
    m = re.search(r"const RADIO_NAMES = \{(.*?)\};", src['web'], re.S)
    web = dict(re.findall(r"(\w+): '([^']*)'", m.group(1))) if m else {}
    for rid, name in names:
        if web.get(rid) != name:
            bad.append(f'web RADIO_NAMES[{rid}] = {web.get(rid)!r}, data says {name!r}')
    menu = re.findall(r'name="radio-choice" value="(\w+)"> ([^<]+)<', html)
    menu = [(v, t.strip()) for v, t in menu if v not in ('off', 'match')]
    if menu != names:
        bad.append(f'index.html menu {menu} differs from the data {names}')
    return bad


DIAL = {
    'web': 'js/radio-core.js',
    'apple': 'apple/Core/Radios/RadioDial.swift',
    'android': 'android/app/src/main/java/com/example/appname/data/RadioDial.kt',
}


def dial_numbers(stack, text):
    """The dial's printing constants (§2.6) as one stack states them: glyphs, advance widths, cap heights, tracking."""
    out = {}
    g = re.search(r"GLYPHS = '((?:[^'\\]|\\.)*)'", text) or re.search(r'Array\("([^"]*)"\)', text) or re.search(r'GLYPHS = "([^"]*)"', text)
    out['glyphs'] = g.group(1).replace("\\'", "'") if g else None
    for face in ('dial', 'dial-geo'):
        key = re.escape(face)
        m = re.search(rf"(?:'{key}'|\"{key}\"|\b{key}\b)\s*(?::|to doubleArrayOf\()\s*\[?([\d.,\s]+)", text)
        out[face] = [float(v) for v in re.findall(r'\d+(?:\.\d+)?', m.group(1))] if m else None
    caps = re.search(r"CAP\s*=\s*(?:mapOf\()?\{?([^}\n)]*)", text) or re.search(r"cap: \[String: Double\] = \[([^\]]*)\]", text)
    out['cap'] = sorted(float(v) for v in re.findall(r'0\.\d+', caps.group(1))) if caps else None
    t = re.search(r"isNumeral\((?:t|text)\)\s*\)?\s*(?:\?|else)?[^\n]*?0\.06[^\n]*?0\.12", text)
    out['tracking'] = bool(t)
    return out


def check_dial(src):
    nums = {k: dial_numbers(k, v) for k, v in src.items()}
    bad = []
    for stack in ('apple', 'android'):
        for k, v in nums['web'].items():
            if nums[stack].get(k) != v:
                bad.append(f'{stack} dial {k} is {nums[stack].get(k)!r}, the web says {v!r}')
    return bad


def main():
    src = {k: read(p) for k, p in FILES.items()}
    data = json.loads(read('design-radios.json'))
    html = read('index.html')
    bad = check(src, data, html)
    dial = {k: read(p) for k, p in DIAL.items()}
    if any(v is None or v is False for v in dial_numbers('web', dial['web']).values()):
        bad.append(f"the web's dial constants did not parse: {dial_numbers('web', dial['web'])}")
    bad += check_dial(dial)
    if '--control' in sys.argv:
        planted = dict(src, android=src['android'].replace('"ed.radio.pin"', '"ed.radio.pinned"'))
        a = check(planted, data, html)
        d2 = json.loads(json.dumps(data))
        d2['radios'][d2['set'][1]]['name'] += ' set'
        b = check(src, d2, html)
        c = check_dial(dict(dial, apple=dial['apple'].replace('354, 240, 363', '354, 241, 363')))
        e = check_dial(dict(dial, android=dial['android'].replace('"dial-geo" to 0.7', '"dial-geo" to 0.72')))
        if not a or not b or not c or not e:
            print('FAIL: the control was not caught', a, b, c, e)
            return 1
        print('control caught:', a[0], '|', b[0], '|', c[0], '|', e[0])
    for line in bad:
        print('FAIL', line)
    print('FAIL' if bad else 'PASS', f'{len(bad)} problems')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
