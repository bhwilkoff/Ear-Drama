#!/usr/bin/env python3
"""Walk the real web app as four first-time people would, in headless Chrome, muted, against a LOCAL Worker.

An audit by doing (December 2026): each persona starts cold at the site root with empty storage, states a goal, and
reaches for what is on screen. Nothing is typed into the address bar except where a real person would be handed a link
(a class link, an invitation). Nothing reaches the deployed Worker: the page is pointed at `wrangler dev --local`
(tools/local_worker.py, fresh state, no credentials) through the localhost-only `?worker=` door; the microphone is the
repo's stub (a quiet tone, `__micGain`); audio is muted. The catalog is read from the working tree.

Personas
  T  a teacher: find a play for 4 to 6 speakers, read it, make a class, add students, cast them, start a reading in
     the room, show the code on the projector
  S  a student handed a class code and link: join signed out, pick the name, see the part, record, re-take, send
     (then again with Tab and Enter only)
  F  an adult friend invited to a play: open the link, take an open part, record, see what is left; then the person
     who made it sees the parts come in, listens through, shares the finished drama
  L  a listener: find an old radio drama by browsing and by search, start it, set a sleep timer, come back tomorrow

Each step prints what the person saw (visible text, the controls offered) and any step where the thing needed was not
on screen. --shots DIR writes walk-<persona>-<nn>-<what>-<w>-<theme>.png at 375x812 and 1440x900, light and dark.

    python3 tools/walk_web.py --shots DIR [--only T,S,F,L] [--worker http://localhost:8799]
"""
import argparse
import json
import os
import re
import shutil
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import scratch  # noqa: E402
import local_worker  # noqa: E402
from webdrive import Browser  # noqa: E402

VIEWS = [(375, 812, True), (1440, 900, False)]
THEMES = ("light", "dark")

MIC_HOOK = r"""(() => {
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push(String((e.reason && (e.reason.message || e.reason.code)) || e.reason)));
  const deny = () => new URLSearchParams(location.search).get('denymic') === '1';
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'stub', label: 'Stub microphone' }],
    async getUserMedia() { if (window.__denyMic) { const e = new Error('denied'); e.name = 'NotAllowedError'; throw e; }
      const ctx = new AudioContext(); const osc = ctx.createOscillator(); osc.frequency.value = 160;
      const g = ctx.createGain(); g.gain.value = 0.0005; const dest = ctx.createMediaStreamDestination(); osc.connect(g); g.connect(dest);
      osc.start(); await ctx.resume(); window.__micGain = g; window.__micOpens = (window.__micOpens || 0) + 1; return dest.stream; } } });
  window.confirm = () => true;
})();"""

SEE = r"""(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.right > 0 && r.left < innerWidth; };
  const label = (e) => ((e.getAttribute('aria-label') || e.innerText || e.value || e.placeholder || e.title || '').replace(/\s+/g, ' ').trim()).slice(0, 48);
  const top = document.querySelector('dialog[open]') || document.body;
  const ctl = [...top.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]')]
    .filter(vis).map((e) => (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' ? `[${e.tagName.toLowerCase()}:${label(e)}]` : label(e))).filter(Boolean);
  const dialog = document.querySelector('dialog[open], [role=dialog]');
  return JSON.stringify({ url: location.search + location.hash, text: top.innerText.replace(/\n{2,}/g, '\n').slice(0, 1400),
    controls: [...new Set(ctl)].slice(0, 40), dialog: !!dialog, sideways: document.documentElement.scrollWidth > innerWidth,
    errors: (window.__errors || []).slice(-3), focus: (() => { const a = document.activeElement; return a && a !== document.body ? a.tagName.toLowerCase() + ':' + label(a) : 'none'; })() });
})()"""


def serve_site(live_data="https://eardrama.org/data/"):
    """The working tree on a local port, its catalog read live (read-only GETs): index.html is the one file rewritten."""
    import http.server
    import socketserver
    import threading
    work = scratch.temp_dir(prefix="walk-site-")
    root = Path(__file__).resolve().parent.parent
    for f in os.listdir(root):
        if f not in ("index.html", ".git", "build", "android", "apple", "catalog", "docs", "worker", "windows"):
            os.symlink(root / f, os.path.join(work, f))
    html = (root / "index.html").read_text().replace('<meta name="ed-data" content="data/">', f'<meta name="ed-data" content="{live_data}">')
    Path(work, "index.html").write_text(html)

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=work, **k)

        def log_message(self, *a):
            pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


class Walk:
    def __init__(self, persona, goal, shots, site, worker, prof_dir, mic=True, port=9400):
        self.p, self.goal, self.shots, self.site, self.worker = persona, goal, shots, site, worker
        self.n = 0
        self.rows = []
        self.t0 = time.time()
        self.first_sound = None
        self.q = f"&worker={worker}&mute=1"
        prof = Path(prof_dir) / f"prof-{persona}"
        shutil.rmtree(prof, ignore_errors=True)
        self.b = Browser(port=port, profile=str(prof), headless=True)
        self.b.ws.call("Page.addScriptToEvaluateOnNewDocument", {"source": MIC_HOOK if mic else "window.confirm = () => true;"})
        self.view(375, 812, True, "light")
        time.sleep(2)
        print(f"\n=== ({persona}) {goal}", flush=True)

    def view(self, w, h, mobile, theme):
        self.b.ws.call("Emulation.setDeviceMetricsOverride", {"width": w, "height": h, "deviceScaleFactor": 1, "mobile": mobile})
        self.b.ws.call("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-color-scheme", "value": theme}]})

    def js(self, expr, timeout=20):
        try:
            return self.b.js(expr, timeout=timeout)
        except RuntimeError as e:
            return f"__err {str(e)[:100]}"

    def wait(self, expr, secs=12):
        t = time.time()
        while time.time() - t < secs:
            v = self.js(expr)
            if v and not (isinstance(v, str) and v.startswith("__err")):
                return v
            time.sleep(0.4)
        return None

    def goto(self, path, settle=3.0):
        path, _, frag = path.partition("#")
        sep = "&" if "?" in path else "?"
        try:
            self.b.goto(f"{self.site}/{path}{sep + self.q[1:] if self.q else ''}{'#' + frag if frag else ''}", settle=settle)
        except TimeoutError:
            self.b.ws.sock.settimeout(20)
            self.b.ws.send({"id": 9999, "method": "Page.handleJavaScriptDialog", "params": {"accept": True}})
            time.sleep(settle)
            print("   (leaving a page with the microphone open asked 'Leave site?'; accepted)", flush=True)

    def see(self):
        for _ in range(3):
            raw = self.js(SEE)
            try:
                return json.loads(raw)
            except Exception:  # noqa: BLE001
                time.sleep(1)
        return {"url": "?", "text": str(raw), "controls": [], "errors": [], "focus": "?", "dialog": False, "sideways": False}

    def step(self, what, note="", need=None, tag=None):
        """Record the screen. `need` names what the person was looking for; if `need` is a JS expr that is false, the step is a MISS."""
        self.n += 1
        self.js("document.fonts.ready.then(() => new Promise(r => setTimeout(r, 300)))", timeout=10)
        s = self.see()
        missed = bool(need) and not self.js(f"!!({need[1]})")
        name = f"walk-{self.p}-{self.n:02d}-" + re.sub(r"[^a-z0-9]+", "-", (tag or what).lower())[:28].strip("-")
        if self.shots:
            os.makedirs(self.shots, exist_ok=True)
            for w, h, mob in VIEWS:
                for th in THEMES:
                    self.view(w, h, mob, th)
                    time.sleep(0.35)
                    self.b.screenshot(os.path.join(self.shots, f"{name}-{w}-{th}.png"))
            self.view(375, 812, True, "light")
            time.sleep(0.25)
        row = dict(n=self.n, step=what, url=s["url"], text=s["text"], controls=s["controls"], missed=(need[0] if missed else None),
                   focus=s["focus"], errors=s["errors"], sideways=s["sideways"], t=round(time.time() - self.t0, 1), frame=name, note=note)
        self.rows.append(row)
        flat = " | ".join(s["text"].split("\n")[:14])[:420]
        print(f"[{self.p}{self.n:02d}] {what}  ({row['t']}s) {s['url'][:70]}\n   text: {flat}\n   offers: {', '.join(s['controls'][:22])}"
              + (f"\n   MISSED: {need[0]}" if missed else "") + (f"\n   note: {note}" if note else "")
              + (f"\n   ERRORS: {s['errors']}" if s["errors"] else "") + ("\n   SIDEWAYS SCROLL" if s["sideways"] else ""), flush=True)
        return not missed

    CLICK = """((t, within) => { const root = within ? document.querySelector(within) : document;
      if (!root) return 'noroot'; const want = t.toLowerCase();
      const els = [...root.querySelectorAll('button, a[href], summary, [role=tab], [role=button], label')].filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; });
      const txt = (e) => ((e.getAttribute('aria-label') || '') + ' ' + e.innerText).replace(/\\s+/g, ' ').trim().toLowerCase();
      const hit = els.find((e) => txt(e) === want) || els.find((e) => txt(e).startsWith(want)) || els.find((e) => txt(e).includes(want));
      if (!hit) return 'none'; hit.scrollIntoView({block: 'center'}); hit.click(); return 'ok:' + txt(hit).slice(0, 40); })"""

    def click(self, text, within=None, settle=1.2):
        r = self.js(f"{self.CLICK}({json.dumps(text)}, {json.dumps(within)})")
        time.sleep(settle)
        ok = isinstance(r, str) and r.startswith("ok")
        if not ok:
            print(f"   (could not press '{text}': {r})", flush=True)
        return ok

    def choose(self, select_label, option_text, settle=1.5):
        r = self.js(f"""(() => {{ const sel = [...document.querySelectorAll('select')].find((x) => (x.getAttribute('aria-label') || '').toLowerCase().includes({json.dumps(select_label.lower())}) || ((x.options[0] || {{text: ''}}).text).toLowerCase().includes({json.dumps(select_label.lower())}));
          if (!sel) return 'noselect'; const o = [...sel.options].find((x) => x.text.toLowerCase().includes({json.dumps(option_text.lower())})); if (!o) return 'nooption';
          sel.value = o.value; sel.dispatchEvent(new Event('input', {{bubbles: true}})); sel.dispatchEvent(new Event('change', {{bubbles: true}})); return 'ok'; }})()""")
        time.sleep(settle)
        return r == "ok"

    def click_first(self, sel, settle=1.5):
        r = self.js(f"(() => {{ const e = [...document.querySelectorAll({json.dumps(sel)})].find((x) => x.getBoundingClientRect().width > 0); if (!e) return 'none'; e.scrollIntoView({{block: 'center'}}); e.click(); return 'ok'; }})()")
        time.sleep(settle)
        return r == "ok"

    def type_into(self, sel, text, submit=True):
        r = self.js(f"""(() => {{ const i = document.querySelector({json.dumps(sel)}); if (!i) return 'none'; i.focus();
          const set = Object.getOwnPropertyDescriptor(i.constructor.prototype, 'value').set; set.call(i, {json.dumps(text)});
          i.dispatchEvent(new Event('input', {{bubbles: true}})); i.dispatchEvent(new Event('change', {{bubbles: true}}));
          if ({str(bool(submit)).lower()} && i.form) i.form.requestSubmit(); return 'ok'; }})()""")
        time.sleep(1.2)
        return r == "ok"

    def key(self, name):
        codes = {"Tab": (9, "Tab"), "Enter": (13, "Enter"), "Space": (32, " "), "ShiftTab": (9, "Tab")}
        vk, k = codes[name]
        mod = 8 if name == "ShiftTab" else 0
        for typ in ("keyDown", "keyUp"):
            self.b.ws.call("Input.dispatchKeyEvent", {"type": typ, "key": k, "code": k if k != " " else "Space", "windowsVirtualKeyCode": vk,
                                                      "modifiers": mod, **({"text": "\r" if k == "Enter" else ""} if typ == "keyDown" and k == "Enter" else {})})
        time.sleep(0.5)

    def close(self):
        self.b.close()


def sound_after(w, secs=20):
    """Seconds until the audio element has actually advanced (time to first sound), or None."""
    t = time.time()
    while time.time() - t < secs:
        if w.js("(() => { const a = document.querySelector('audio'); return !!(a && a.currentTime > 0.3 && !a.paused); })()") is True:
            return round(time.time() - t, 1)
        time.sleep(0.25)
    return None


def signed_in_teacher(w, c, sub=None):
    sub = sub or f"teacher-{int(time.time())}"
    """The Apple or Google sheet is the one thing a headless run cannot press: a test token the local Worker trusts stands in for it."""
    tok = c["lw"].mint(sub)
    return w.js(f"API.account.signIn('apple', {json.dumps(tok)}, 'bench-nonce').then(s => !!(s && s.user_id), e => 'refused ' + (e.code || e.message))", timeout=30)


def persona_T(c, quiet=False, port=9420):
    w = Walk("T", "I teach 30 students and want them to read a play aloud together tomorrow: a play for 4 to 6 speakers, a class, names, parts, and a reading in the room with the code on the projector.",
             None if quiet else c["shots"], c["site"], c["worker"], c["prof"], port=port)
    w.goto("")
    w.step("Home cold")
    w.click("Record")
    w.step("Record tab", need=("something that says plays for a class", "/class/i.test(document.body.innerText)"))
    w.choose("voices", "5-6")
    w.step("Voices 5 to 6", need=("a way to narrow to 5 to 6 speakers", "[...document.querySelectorAll('select')].some(s => [...s.options].some(o => /5-6/.test(o.text)))"))
    w.click("A Good Bargain")
    w.step("A play for five", need=("how many speakers, how long, and who it is for", "/5 voices/.test(document.body.innerText) && /min/.test(document.body.innerText)"))
    w.click("Read", within="main")
    time.sleep(2)
    w.step("Read it herself", need=("the script text", "document.querySelectorAll('.rd-line, [class*=rd-]').length > 3"))
    w.goto("?view=record")
    w.click("Make a class")
    w.step("Make a class, signed out", need=("a sign-in choice", "/Sign in with (Apple|Google)/.test(document.body.innerText)"))
    got = signed_in_teacher(w, c)
    w.goto("?view=record")
    w.step("Signed in (stand-in for the Apple sheet)", note=f"sign-in answer: {got}", need=("a Classes box with a name field", "document.querySelector('input[aria-label=\"Class name\"]')"))
    w.js("(() => { const i = document.querySelector('input[aria-label=\"Class name\"]'); i.value = 'Room 7 Period 3'; i.form.requestSubmit(); })()")
    time.sleep(3)
    w.step("Class made", need=("the class and its code", "document.querySelector('a[href^=\"?class=\"]')"))
    w.click_first("a[href^='?class=']", settle=3)
    w.step("The class page", need=("a place to add student names", "document.querySelector('textarea.cl-names')"))
    names = "\n".join(["Ada", "Ben", "Cal", "Dee", "Eli", "Fay", "Gus", "Hal", "Ivy", "Jo", "Kit", "Lou", "Max", "Ned", "Oz", "Pip", "Quin", "Rae", "Sam", "Tam", "Uma", "Vic", "Wes", "Xan", "Yul", "Zed", "Abe", "Bea", "Cy", "Di"])
    w.js(f"(() => {{ const t = document.querySelector('textarea.cl-names'); if (t) {{ t.value = {json.dumps(names)}; t.form.requestSubmit(); }} }})()")
    time.sleep(3)
    w.step("Thirty names pasted", need=("30 students listed", "document.querySelectorAll('.cl-remove').length >= 30"))
    w.js("(() => { const s = document.querySelector('select[aria-label=\"Pick a play\"]'); if (!s) return; const o = [...s.options].find(x => /good bargain/i.test(x.text)); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', {bubbles:true})); } })()")
    time.sleep(1)
    w.step("Pick the play for the class", need=("a play picker that holds the play she chose", "(() => { const s = document.querySelector('select[aria-label=\"Pick a play\"]'); return s && /good bargain/i.test(s.selectedOptions[0].text); })()"))
    w.js("document.querySelector('select[aria-label=\"Pick a play\"]').form.requestSubmit()")
    time.sleep(3)
    w.step("Play added to the class", need=("the casting board (Fill evenly)", "[...document.querySelectorAll('button')].some(x => x.textContent === 'Fill evenly')"))
    w.click("Fill evenly")
    w.step("Filled evenly")
    w.click("Save", settle=2.5)
    w.step("Saved", need=("the code to show the class", "/ABC|[A-Z2-9]{8}|Show code/.test(document.body.innerText)"))
    w.click("Show code", settle=1.5)
    w.step("Show code", need=("a big code and a link the room can see", "document.querySelector('.share-card, [class*=share-card]')"))
    class_code = (w.js("(document.querySelector('.sc-code') || {}).textContent") or "").replace(" ", "")
    w.goto("?view=record")
    w.click_first("a[href^='?class=']", settle=3)
    w.click("Start a reading", settle=4)
    w.step("Start a reading", need=("a room code for the projector", "/read-room=/.test(location.search)"))
    room = (w.js("new URLSearchParams(location.search).get('read-room')") or "")
    w.close()
    return {"goal": "met" if all(not r["missed"] for r in w.rows) else "partly: " + "; ".join(r["missed"] for r in w.rows if r["missed"]), "class_code": class_code, "room": room, "rows": w.rows}


def speak(w, secs=2.5, quiet_secs=3.0):
    w.js("window.__micGain && (window.__micGain.gain.value = 0.3)")
    time.sleep(secs)
    w.js("window.__micGain && (window.__micGain.gain.value = 0.0005)")
    time.sleep(quiet_secs)


def persona_S(c, name="Ada", port=9430, keyboard=False):
    tag = "K" if keyboard else "S"
    teacher = persona_T(c, quiet=True, port=port + 5)
    code = teacher["class_code"]
    w = Walk(tag, "My teacher said: join at the class code on the board, and gave me a link. I want to say my lines and send them.",
             c["shots"], c["site"], c["worker"], c["prof"], port=port)
    w.goto("?read-room=parts")
    w.step("Open the link", need=("a place to type the class code", "document.querySelector('input[aria-label=\"Class code\"]')"))
    w.type_into("input[aria-label='Class code']", code)
    w.step("Code typed", need=("the class's names to choose from", "document.querySelectorAll('.rr-name').length > 3"))
    w.click(name, within=".rr-name-list", settle=3)
    w.step("Pick my name", need=("my part and a Record button", "[...document.querySelectorAll('main button, main a')].some(b => b.innerText.trim() === 'Record')"))
    w.click("Record", within="main", settle=3)
    w.step("Record opens the reader", need=("Start recording", "[...document.querySelectorAll('button')].some(b => /start recording/i.test(b.innerText))"))
    w.click("Start recording", settle=2.5)
    w.step("Start recording pressed", need=("a clear sign I am being recorded", "/recording|stop|listening/i.test(document.body.innerText) || document.querySelector('[aria-label*=Stop i]')"))
    check_text = w.js("(document.querySelector('.mc') || {innerText: ''}).innerText")
    ways_on = "document.querySelector('.mc .mc-way') && !document.querySelector('.mc .mc-way').disabled"
    w.step("Microphone check as the student first meets it", note=f"words on the check: {check_text!r}", need=("the way on is usable without speaking", ways_on))
    w.js("window.__micGain.gain.value = 0.3")
    time.sleep(1.5)
    w.step("After making a sound", need=("a way on", ways_on))
    w.js("window.__micGain.gain.value = 0.0005")
    time.sleep(1)
    w.click_first(".mc .mc-way", settle=2)
    w.step("Headphones answered, recording", need=("a stop control or sign of recording", "document.querySelector('[data-act=own-stop], [data-act*=stop], .st-rec')"))
    w.click("Record from here", settle=1.5)
    w.step("Pressed the red button", need=("a sign it is recording", "/recording|stop/i.test(document.body.innerText + [...document.querySelectorAll('button')].map(b => b.getAttribute('aria-label')).join())"))
    speak(w, 3, 3)
    w.step("Spoke a line, then quiet", need=("what happened to my line (a take saved or a way to hear it)", "/take/i.test(document.body.innerText) && !/No take/.test(document.body.innerText)"))
    speak(w, 3, 3)
    w.step("Spoke the next line", need=("a way to re-take", "[...document.querySelectorAll('button')].some(b => /re-?take|again|redo|delete|discard/i.test(b.innerText + (b.getAttribute('aria-label') || '')))"))
    w.js("document.querySelector('audio') && document.querySelector('audio').pause()")
    w.click("Pause", settle=1)
    w.click("1 take", settle=1.5)
    w.step("Opened the take", need=("a way to hear it and re-take it", "[...document.querySelectorAll('button')].some(b => /re-?take|record again|delete|discard/i.test(b.innerText + (b.getAttribute('aria-label') || '')))"))
    w.click("Studio", settle=3)
    w.step("Studio: where does my work go", need=("a way to send my takes to the teacher", "[...document.querySelectorAll('button, a')].some(b => /send|submit|hand in|turn in|share|upload|done/i.test(b.innerText + (b.getAttribute('aria-label') || '')))"))
    w.close()
    return {"goal": "met" if all(not r["missed"] for r in w.rows) else "partly: " + "; ".join(r["missed"] for r in w.rows if r["missed"]), "rows": w.rows}


FOCUS = """(() => { const a = document.activeElement; if (!a || a === document.body || a === document.documentElement) return 'BODY';
  return a.tagName.toLowerCase() + ':' + ((a.getAttribute('aria-label') || a.innerText || a.value || a.placeholder || '').replace(/\\s+/g, ' ').trim().slice(0, 40)); })()"""


def tab_to(w, pattern, maxn=70):
    """Tab (never a pointer) until the focused control's words match `pattern`; returns (found, presses, times focus fell to the page)."""
    lost = 0
    for n in range(1, maxn + 1):
        w.key("Tab")
        f = w.js(FOCUS)
        if f == "BODY":
            lost += 1
        elif re.search(pattern, f, re.I):
            return True, n, lost
    return False, maxn, lost


def persona_K(c, name="Ada", port=9450):
    teacher = persona_T(c, quiet=True, port=port + 5)
    w = Walk("K", "Same student, keyboard only: Tab and Enter (typing the code is the only other key).",
             c["shots"], c["site"], c["worker"], c["prof"], port=port)
    w.goto("?read-room=parts")
    f = w.js(FOCUS)
    w.step("Link opened", note=f"focus on arrival: {f}", need=("focus already in the Class code field", "document.activeElement && document.activeElement.getAttribute('aria-label') === 'Class code'"))
    if not w.js("document.activeElement && document.activeElement.getAttribute('aria-label') === 'Class code'"):
        tab_to(w, "class code")
    w.b.ws.call("Input.insertText", {"text": teacher["class_code"]})
    w.key("Enter")
    time.sleep(2)
    w.step("Code typed, Enter", note=f"focus: {w.js(FOCUS)}", need=("focus placed on the names or a heading", "document.activeElement && document.activeElement !== document.body"))
    report = []
    for label, pat in (("my name", f"^button:{name}$"), ("Record", "^button:Record$|^a:Record$")):
        ok, presses, lost = tab_to(w, pat)
        report.append(f"{label}: {'reached' if ok else 'NOT reached'} in {presses} Tab presses, focus fell to the page {lost} times")
        if ok:
            w.key("Enter")
            time.sleep(3)
        w.step(f"Tab to {label}, Enter", note=report[-1], need=(f"{label} reachable by keyboard", "true" if ok else "false"))
    ok, presses, lost = tab_to(w, "Start recording")
    report.append(f"Start recording: {'reached' if ok else 'NOT reached'} in {presses} presses, focus lost {lost}")
    if ok:
        w.key("Enter")
        time.sleep(2.5)
    w.step("Tab to Start recording, Enter", note=report[-1], need=("Start recording by keyboard", "true" if ok else "false"))
    w.js("window.__micGain.gain.value = 0.3")
    time.sleep(1.5)
    w.js("window.__micGain.gain.value = 0.0005")
    time.sleep(1)
    ok, presses, lost = tab_to(w, "headphones")
    report.append(f"microphone check answer: {'reached' if ok else 'NOT reached'} in {presses} presses, focus lost {lost}")
    if ok:
        w.key("Enter")
        time.sleep(2)
    w.step("Microphone check by keyboard", note=report[-1], need=("the headphones question by keyboard", "true" if ok else "false"))
    ok, presses, lost = tab_to(w, "Record from here")
    report.append(f"Record from here: {'reached' if ok else 'NOT reached'} in {presses} presses, focus lost {lost}")
    if ok:
        w.key("Enter")
        time.sleep(1.5)
    w.step("Tab to the red record button, Enter", note=report[-1], need=("the record button by keyboard", "true" if ok else "false"))
    w.close()
    return {"goal": "met" if all(not r["missed"] for r in w.rows) else "partly: " + "; ".join(r["missed"] for r in w.rows if r["missed"]), "keyboard": report, "rows": w.rows}


def persona_F(c, port=9440):
    d = Walk("F", "A friend is recording a play and sent me a link. I want to take a part, record it, and see what is left; then, as my friend, see the parts come in, listen through and share the finished drama.",
             c["shots"], c["site"], c["worker"], c["prof"], port=port)
    d.goto("")
    signed_in_teacher(d, c, sub=f"friend-director-{int(time.time())}")
    d.goto("?play=gut-19393-4")
    d.step("The friend on a play, signed in", need=("Record this", "[...document.querySelectorAll('button, a')].some(b => /record this/i.test(b.innerText))"))
    d.click("Record this", within="main", settle=3)
    d.step("Record this: cast sheet", need=("Invite", "[...document.querySelectorAll('button')].some(b => b.innerText.trim() === 'Invite')"))
    d.click("Invite", within="main", settle=2)
    d.step("Invite pressed (age question or link)", need=("an invite link", "document.querySelector('input[aria-label=\"Invite link\"], dialog[open] button')"))
    if d.js("!!document.querySelector('dialog[open] #age-year')"):
        d.type_into("dialog[open] #age-year", "1985", submit=False)
        d.click("Continue", settle=4)
        d.step("Age question answered")
    link = d.wait("(document.querySelector('input[aria-label=\"Invite link\"]') || {}).value", 6)
    d.step("After the age question: where is the invite link", need=("the link and how long it works", "document.querySelector('input[aria-label=\"Invite link\"]')"))
    if not link:
        d.goto("?view=library&side=make")
        d.click("A Good Bargain", settle=3)
        d.step("Looking for the link in Library, Making, the shared production", need=("an Invite button", "[...document.querySelectorAll('button')].some(b => b.innerText.trim() === 'Invite')"))
        d.click("Invite", within="main", settle=3)
        link = d.wait("(document.querySelector('input[aria-label=\"Invite link\"]') || {}).value", 6)
        d.step("Second Invite press: the link", note=f"link {link}", need=("the link and how long it works", "document.querySelector('input[aria-label=\"Invite link\"]')"))
    if link:
        token = link.split("/invite#")[-1]
    else:
        made = d.js("API.plays.invite(new URLSearchParams(location.search).get('production')).then(m => m.token)", timeout=30)
        token = made if isinstance(made, str) and not made.startswith("__err") else None
        print(f"   (no link on screen: the walk asks the shared client for one, as the Share sheet would hand it over: {bool(token)})")
    w = Walk("F2", "I opened my friend's invitation link.", c["shots"], c["site"], c["worker"], c["prof"], port=port + 1)
    w.goto(f"?view=invite#invite={token}" if token else "?view=invite")
    w.step("Invitation opened, cold", need=("the play, its parts, and Take part", "/Take part/.test(document.body.innerText)"))
    w.click("Take part", settle=3)
    w.step("Take part pressed", need=("my part and a way to record it without an account", "/Record/.test(document.body.innerText)"))
    if w.js("/Sign in with/.test(document.body.innerText)"):
        signed_in_teacher(w, c, sub=f"friend-guest-{int(time.time())}")
        w.goto(f"?view=invite#invite={token}")
        w.click("Take part", settle=3)
        if w.js("!!document.querySelector('dialog[open] #age-year')"):
            w.type_into("dialog[open] #age-year", "1985", submit=False)
            w.click("Continue", settle=4)
        w.step("Signed in (stand-in for the Apple sheet), Take part again", need=("my part and Record", "/Record/.test(document.body.innerText)"))
    w.click("Record", within="main", settle=3)
    w.step("Record", need=("Start recording", "[...document.querySelectorAll('button')].some(b => /start recording|record from here/i.test(b.innerText + (b.getAttribute('aria-label') || '')))"))
    w.click("Start recording", settle=2.5)
    w.js("window.__micGain.gain.value = 0.3")
    time.sleep(1.5)
    w.js("window.__micGain.gain.value = 0.0005")
    time.sleep(1)
    w.click_first(".mc .mc-way", settle=2)
    w.click("Record from here", settle=1.5)
    speak(w, 3, 3)
    w.step("One line spoken", need=("a take", "/take/i.test(document.body.innerText) && !/No take/.test(document.body.innerText)"))
    w.goto("?view=library&side=make")
    w.step("Friend's Library, Making", need=("what is left to do", "/left|open|part|waiting/i.test(document.body.innerText)"))
    d.goto("?view=library&side=make")
    d.step("Director's Library, Making", need=("the production and its parts coming in", "/Good Bargain/.test(document.body.innerText)"))
    d.click("A Good Bargain", settle=3)
    d.step("Director opens the production", need=("who has taken which part", "/Take|taken|part/i.test(document.body.innerText)"))
    d.close()
    w.close()
    rows = d.rows + w.rows
    return {"goal": "met" if all(not r["missed"] for r in rows) else "partly: " + "; ".join(r["missed"] for r in rows if r["missed"]), "rows": rows}


def persona_L(c):
    w = Walk("L", "I want to hear an old radio drama tonight, set it to stop as I fall asleep, and pick it up tomorrow.",
             c["shots"], c["site"], c["worker"], c["prof"], port=9410)
    out = {}
    w.goto("")
    w.step("Home cold")
    w.click("Search")
    w.step("Browse by pressing Search")
    w.type_into("input[type=search], input[placeholder^=Titles]", "Suspense")
    time.sleep(2.5)
    w.step("Search by typing", need=("a result for the name typed", "document.querySelector('main a[href*=series], main a[href*=item]')"))
    w.click_first("main a[href*='series=']", settle=3)
    w.step("A show")
    w.click("Play", within="main", settle=0.2)
    out["first_sound_s"] = sound_after(w)
    w.step("Pressed Play", note=f"time to first sound {out['first_sound_s']} s", need=("the show says it is playing", "document.querySelector('main [aria-pressed=true], main .is-playing') || /Pause/.test(document.querySelector('main').innerText)"))
    w.click_first("#mini-open", settle=2)
    w.step("Player opened", need=("a Sleep control", "[...document.querySelectorAll('button')].some(b => /sleep/i.test(b.innerText + b.getAttribute('aria-label') + b.dataset.act))"))
    w.click_first("#np-sleep", settle=1)
    w.step("Sleep menu", need=("sleep choices", "document.querySelector('#sleep-menu:popover-open')"))
    w.js("document.querySelector('#sleep-menu [data-sleep=\"30\"], #sleep-menu [data-sleep]').click()")
    time.sleep(1)
    w.step("Sleep set", need=("the screen says the timer is on", "/sleep/i.test(document.getElementById('np').innerText) && /\\d+:\\d\\d|end/i.test(document.getElementById('np').innerText)"))
    w.js("document.querySelector('audio').pause()")
    w.js("document.getElementById('np').open && document.getElementById('np').close()")
    time.sleep(1)
    w.goto("")
    w.step("Tomorrow: back at the site root", need=("a way to resume what was playing", "/Rebecca|Campbell|Continue|Resume|Up next|Pick up/i.test(document.body.innerText)"))
    w.click("Library")
    w.step("Library", need=("what I was listening to", "/Suspense/i.test(document.body.innerText)"))
    w.close()
    out["goal"] = "met" if all(not r["missed"] for r in w.rows) else "partly: " + "; ".join(r["missed"] for r in w.rows if r["missed"])
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--shots")
    ap.add_argument("--only", default="L,T,S,F")
    ap.add_argument("--worker", help="reuse a running local Worker (default: start one)")
    ap.add_argument("--port", type=int, default=8799)
    a = ap.parse_args()
    srv, site = serve_site()
    lw = None
    worker = a.worker
    if worker:
        lw = local_worker.LocalWorker(a.port)
        lw.private = lw.scratch / "bench-private.json"
        keep = True
    else:
        keep = False
        lw = local_worker.LocalWorker(a.port, scratch=Path(scratch.temp_dir(prefix="walk-worker-")), test_auth=True).start()
        worker = lw.local_base
    prof = scratch.temp_dir(prefix="walk-chrome-")
    ctx = dict(site=site, worker=worker, shots=a.shots, prof=prof, lw=lw)
    out = {}
    try:
        for p in a.only.split(","):
            out[p] = globals()[f"persona_{p}"](ctx)
    finally:
        if lw and not keep:
            lw.stop()
        srv.shutdown()
        shutil.rmtree(prof, ignore_errors=True)
    print("\nSUMMARY")
    for p, r in out.items():
        print(f"  {p}: " + "; ".join(f"{k}={v}" for k, v in r.items() if k != "rows"))
    if a.shots:
        json.dump(out, open(os.path.join(a.shots, "walk.json"), "w"), indent=1, default=str)
    return 0


if __name__ == "__main__":
    sys.exit(main())
