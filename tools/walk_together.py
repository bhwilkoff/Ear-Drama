#!/usr/bin/env python3
"""People making one ear drama together, each in their own browser, against a local Worker with no network.

The core promise, run end to end (December 2026): a director invites friends, they each take a different part at
the same moment on their own devices, each records their own lines, the takes reach the director, the play becomes
Recorded, and it plays and leaves as a file. Every person is a separate headless Chrome profile; the site and its
play library are tools/local_site.py (a fixture library: The Fatal Pin, three speaking parts, 32 lines), the Worker
is tools/local_worker.py pointed at that library, signed in by its test token (the Apple and Google sheets are the
one thing a headless run cannot press). The microphone is the harness's stub tone (`__micGain`), audio is muted,
and Share is a stand-in that hands the file to the harness (desktop Chrome has no Share sheet).

Scenarios
  S1  friends apart: D makes the drama, takes a part, Invites; A, B and C open the link on their own profiles and
      press Continue at the same moment: B for PETER, A and C both for EMILY (exactly one wins, the other is told);
      D records, the two winners record every line at once, the takes send themselves, D's sheet counts them in
      without a reload, the play reads Recorded on D and "The recording is on Dana's device." on the friends, and
      D's Play, Save a copy and Share give a valid M4A or Ogg (afinfo/ffprobe, read-only).
  S2  the class: a teacher makes a class of 4 names, casts the play across them, Show on screen; two students open
      the seat door signed out, pick their names and record; the class page counts takes in, survives a reload.
  S3  Put down and recovery: A takes a part, records 2 lines, Put down; B takes it, sees A's two lines counted, and
      goes on; a reload in the middle of B's next line keeps the take before it (the interrupted line shows none), B
      stays signed in, and the take reaches the director.

Every page is pinned to the local Worker on every load (PIN_WORKER), and any call to the deployed Worker fails the run.

    python3 tools/walk_together.py --shots DIR [--only S1,S2,S3] [--views full]
    python3 tools/walk_together.py --gate --only S1,S3 [--break claim|drop]     # what tools/web_fit_together.py runs

Each check prints `ok <what>` or `FAIL <what>`; the last line is `PASS: ...` or `FAIL: N problems`.
--break plants a defect to prove the checks can fail: `claim` makes the Worker's part claim a plain write (the local
copy of worker/src only), `drop` makes the EMILY recorder's browser (A or C) answer one take's send itself without sending it.
"""
import argparse
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import scratch  # noqa: E402
import local_site  # noqa: E402
import local_worker  # noqa: E402
import walk_web  # noqa: E402

REPO = Path(__file__).resolve().parent.parent
PLAY = "gut-39045-4"
TITLE = "The Fatal Pin"
LINES = {"PETER": 17, "EMILY": 13, "FIRST AND SECOND BRIDESMAIDS": 2}
TOTAL = sum(LINES.values())
SHORT = "FIRST AND SECOND BRIDESMAIDS"

# A phone browser's Share sheet, stood in: the file handed to it is kept for the harness to check.
SHARE_HOOK = r"""(() => {
  navigator.canShare = () => true;
  navigator.share = async (d) => {
    const f = d && d.files && d.files[0];
    if (!f) { window.__shared = { none: true }; return; }
    const b = new Uint8Array(await f.arrayBuffer()); let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    window.__shared = { name: f.name, type: f.type, b64: btoa(s) };
  };
})();"""

# The local Worker for every load of every page, a reload included. The `?worker=` door is read once per load
# (js/config.js), and the app's own navigation drops it from the address, so a reload went to the DEPLOYED Worker with
# a local session (seen 2026-12-19: a reload "signed out" the friend; the refresh was refused there). Before any script.
PIN_WORKER = r"""(() => { const w = %s; if (!/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return;
  const q = new URLSearchParams(location.search); if (q.get('worker') === w) return; q.set('worker', w); q.set('mute', '1');
  history.replaceState(history.state, '', location.pathname + '?' + q + location.hash); })();
(() => { const of = window.fetch.bind(window); window.fetch = (input, init) => { const u = String(input && input.url ? input.url : input);
  if (/workers\.dev|api\.eardrama\.org/.test(u)) { const a = JSON.parse(sessionStorage.getItem('walk.live') || '[]'); a.push(u.slice(0, 120)); sessionStorage.setItem('walk.live', JSON.stringify(a)); }
  return of(input, init); }; })();"""

# What a page logged as an error, kept for the report (failBox and the pickup log with console.error).
ERRORS_HOOK = r"""(() => { const e = console.error.bind(console); window.__logged = [];
  console.error = (...a) => { try { window.__logged.push(a.map(x => x && (x.code || x.kind || x.status || x.message) ? [x.status, x.code || x.kind, x.message].filter(Boolean).join(' ') : String(x)).join(' ').slice(0, 160)); } catch {} e(...a); }; })();"""

# The planted defects (--break). Each must turn the gate red.
CLAIM_GUARD = "\"WHERE play_parts.status = 'silent' OR (play_parts.status = 'recording' AND ?5 - play_parts.claimed_at > ?6)\","
# The first take this browser sends is answered as delivered and never sent, every time it is tried (a one-off drop is
# healed: the sender sends again any chosen take the record lacks).
DROP_HOOK = r"""(() => {
  const orig = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    if (init && init.method === 'PUT' && /\/takes\/[^/]+$/.test(url)) {
      const first = sessionStorage.getItem('walk.drop') || url; sessionStorage.setItem('walk.drop', first);
      if (url === first) return Promise.resolve(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })); }
    return orig(input, init);
  };
})();"""


# Seconds on the studio's take clock (.st-rec, one clock per take), or -1 when the microphone is not open.
TAKE_CLOCK = """(() => { const r = document.querySelector('.st-on .st-rec'); const m = r && r.textContent.match(/Recording (\\d+):(\\d\\d)/);
  return m ? +m[1] * 60 + +m[2] : -1; })()"""


class Report:
    def __init__(self):
        self.problems = []
        self.lock = threading.Lock()

    def check(self, ok, what):
        with self.lock:
            print(f"{'ok' if ok else 'FAIL'} {what}", flush=True)
            if not ok:
                self.problems.append(what)
        return bool(ok)


def free_port():
    import socket
    with socket.socket() as so:
        so.bind(("127.0.0.1", 0))
        return so.getsockname()[1]


class Person(walk_web.Walk):
    def __init__(self, tag, goal, ctx, port, extra_hooks=()):
        # A fixed debugging port can be another session's Chrome (B3's 9533 was, 2026-12-19): always a free one.
        port = free_port()
        self.ctx = ctx
        super().__init__(tag, goal, ctx["shots"], ctx["site"], ctx["worker"], ctx["prof"], port=port)
        for hook in (PIN_WORKER % json.dumps(ctx["worker"]), SHARE_HOOK, ERRORS_HOOK, *extra_hooks):
            self.b.ws.call("Page.addScriptToEvaluateOnNewDocument", {"source": hook})
        self.downloads = Path(ctx["prof"]) / f"dl-{tag}"
        self.downloads.mkdir(parents=True, exist_ok=True)
        self.b.ws.call("Page.setDownloadBehavior", {"behavior": "allow", "downloadPath": str(self.downloads)})

    def step(self, what, note="", need=None, tag=None):
        if self.ctx.get("noshots"):
            saved, self.shots = self.shots, None
            try:
                return super().step(what, note, need, tag)
            finally:
                self.shots = saved
        return super().step(what, note, need, tag)

    def text(self):
        return self.js("document.body.innerText") or ""

    def has(self, rx, secs=12):
        return self.wait(f"{json.dumps(rx)} && new RegExp({json.dumps(rx)}).test(document.body.innerText)", secs)

    def sign_in(self, sub):
        tok = self.ctx["lw"].mint(sub)
        got = self.js(f"API.account.signIn('apple', {json.dumps(tok)}, 'bench-nonce').then(s => !!(s && s.user_id), e => 'refused ' + (e.code || e.message))", timeout=30)
        return got is True

    def answer_age(self, year="1985"):
        if self.wait("!!document.querySelector('dialog[open] #age-year')", 4):
            self.type_into("dialog[open] #age-year", year, submit=False)
            return True
        return False

    def press_continue(self):
        return self.js("""(() => { const b = [...document.querySelectorAll('dialog[open] button')].find(x => x.innerText.trim() === 'Continue');
          if (!b) return 'none'; b.click(); return 'ok'; })()""") == "ok"

    def record_part(self, n, report, who, pause_after=None, until_review=False):
        """In the reader's studio: Start recording, the microphone check (No headphones: nothing sounds), Run through,
        Record, then a line spoken and a pause per line until the run's review offers Keep. Returns takes kept."""
        if not self.wait("[...document.querySelectorAll('button')].some(b => /start recording|check microphone/i.test(b.innerText))", 20):
            report.check(False, f"{who}: the studio offers Start recording")
            return 0
        self.open_studio(report, who)
        spoken = 0
        last = None
        target = pause_after or n
        t0 = time.time()
        while spoken < target and time.time() - t0 < 30 + 12 * n:
            if self.js("[...document.querySelectorAll('button')].some(b => /^Keep \\d+ takes?$/.test(b.innerText.trim()))"):
                break
            # Speak only once the microphone is open on a NEW line (the studio's listening state), never on a clock alone.
            opened = self.next_line_open(last)
            if not opened:
                continue
            time.sleep(0.3)
            last = opened
            walk_web.speak(self, 1.4, 2.2)
            spoken += 1
        if pause_after:
            self.next_line_open(last)
            self.click_first("button[aria-label='Pause'], button[aria-label='Stop']", settle=1.5)
        kept = self.wait("(() => { const b = [...document.querySelectorAll('button')].find(b => /^Keep \\d+ takes?$/.test(b.innerText.trim())); return b ? +b.innerText.match(/\\d+/)[0] : 0; })()", 15) or 0
        self.step(f"{who}: the run's review", need=("Keep N takes", "[...document.querySelectorAll('button')].some(b => /^Keep \\d+ takes?$/.test(b.innerText.trim()))"))
        if not until_review:
            report.check(kept == target if not pause_after else kept >= target, f"{who}: the run kept a take for each of the {target} lines spoken (kept {kept})")
        self.js("[...document.querySelectorAll('button')].find(b => /^Keep \\d+ takes?$/.test(b.innerText.trim()))?.click()")
        time.sleep(1.5)
        return kept

    def close(self):
        live = self.js("JSON.parse(sessionStorage.getItem('walk.live') || '[]')")
        if isinstance(live, list) and live:
            self.ctx.setdefault("live", []).extend(f"{self.p}: {u}" for u in live)
        logged = self.js("(window.__logged || []).slice(-6)")
        if logged and isinstance(logged, list):
            print(f"   ({self.p} logged: {logged})", flush=True)
        super().close()

    def reload_mid_take(self):
        """The tab reloaded with the microphone open: the browser asks Leave site? and the person answers Reload."""
        self.b.ws.send({"id": 9001, "method": "Page.reload", "params": {}})
        time.sleep(1.5)
        self.b.ws.send({"id": 9002, "method": "Page.handleJavaScriptDialog", "params": {"accept": True}})
        time.sleep(1)
        self.b.ws.sock.settimeout(20)

    def next_line_open(self, last, secs=15):
        """Wait until the microphone is open on a line after the one spoken at `last` = (clock, when): a clock that has
        restarted (lower than the old line's would read now). The first line: any open microphone. Never a bare sleep."""
        t = time.time()
        while time.time() - t < secs:
            c = self.js(TAKE_CLOCK)
            if isinstance(c, int) and c >= 0 and (last is None or c + 1.5 < last[0] + (time.time() - last[1])):
                return (c, time.time())
            time.sleep(0.3)
        return None

    def button(self, rx):
        return f"[...document.querySelectorAll('button, label')].find(b => new RegExp({json.dumps(rx)}).test(((b.getAttribute('aria-label') || '') + ' ' + b.innerText).trim()) && b.getBoundingClientRect().width > 0 && !b.disabled)"

    def press_when(self, rx, report, who, secs=20):
        """Press the button once it is on screen: the studio's steps arrive at their own pace on a loaded machine."""
        if not self.wait(f"!!({self.button(rx)})", secs):
            report.check(False, f"{who}: {rx} appears")
            return False
        self.js(f"({self.button(rx)}).click()")
        time.sleep(0.8)
        return True

    def open_studio(self, report, who):
        """Start recording, the microphone check answered No headphones (nothing sounds), Run through, Record."""
        self.press_when("^(Check microphone|Start recording)", report, who)
        self.wait("!!document.querySelector('.mc')", 30)
        # The check hears a sound, then the room; asked again until its answers are offered (a loaded machine is slow).
        for _ in range(4):
            self.js("window.__micGain.gain.value = 0.3")
            time.sleep(1.5)
            self.js("window.__micGain.gain.value = 0.0005")
            time.sleep(1.5)
            if self.wait(f"!!({self.button('^No headphones')})", 4):
                break
        self.press_when("^No headphones", report, who)
        self.press_when("^Run through", report, who)
        self.press_when("^Record( from here)?\\b", report, who)

    def close_reader(self):
        self.click("Close", settle=2.5)


HELD = """(() => { if (!/[?&]production=/.test(location.search)) return '';
      const card = [...document.querySelectorAll('.pl-grid > li')].find(li => [...li.querySelectorAll('button')].some(b => b.innerText.trim() === 'Put down'));
      return card ? (card.querySelector('.pl-part-name') || {}).innerText || '' : ''; })()"""


def held_part(p):
    """The part this person holds on the production sheet: the card with Put down."""
    return p.js(HELD) or ""


# What this browser holds of a shared production against the Worker's record: the diagnosis when Recorded never comes.
DEVICE_VS_RECORD = """(async () => { const st = await PlaysUI.openStore(); const id = new URLSearchParams(location.search).get('production');
  const p = st.production(id); const link = st.share(id); const rec = await API.plays.get(link.pid); const have = new Set(p.takes.map(t => t.id));
  const lacking = Object.entries(rec.chosen).filter(([l, t]) => !have.has(t)).map(([l]) => l);
  const unchosen = Object.entries(rec.chosen).filter(([l, t]) => p.chosen[l] !== t).map(([l]) => l);
  return JSON.stringify({ takesHere: p.takes.length, chosenHere: Object.keys(p.chosen).length, chosenOnWorker: Object.keys(rec.chosen).length,
    takesOnWorker: rec.takes.length, lacking, unchosen }); })()"""


def lines_recorded(p):
    v = p.js("(() => { if (document.querySelector('[aria-label=Recorded]')) return -1; const m = document.body.innerText.match(/(\\d+) of (\\d+) lines recorded/); return m ? +m[1] : null; })()")
    return v


def file_kind(path):
    """afinfo on a Mac, ffprobe elsewhere; read-only. Returns (ok, words)."""
    if shutil.which("afinfo"):
        r = subprocess.run(["afinfo", str(path)], capture_output=True, text=True)
        out = r.stdout + r.stderr
        fmt = re.search(r"Data format:\s+(.*)", out)
        dur = re.search(r"estimated duration:\s+([\d.]+)", out)
        ok = r.returncode == 0 and bool(fmt) and dur and float(dur.group(1)) > 1
        return ok, f"afinfo: {fmt.group(1).strip() if fmt else '?'}; {dur.group(1) if dur else '?'} s"
    if shutil.which("ffprobe"):
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=format_name,duration:stream=codec_name", "-of", "json", str(path)], capture_output=True, text=True)
        try:
            j = json.loads(r.stdout)
            dur = float(j["format"]["duration"])
            codec = j["streams"][0]["codec_name"]
            return r.returncode == 0 and dur > 1, f"ffprobe: {j['format']['format_name']} {codec}; {dur:.1f} s"
        except Exception as e:  # noqa: BLE001
            return False, f"ffprobe could not read it: {(r.stderr or str(e))[:120]}"
    data = Path(path).read_bytes()[:12]
    ok = data[4:8] == b"ftyp" or data[:4] == b"OggS"
    return ok, f"magic only (no afinfo or ffprobe): {data[:8]!r}"


def concurrently(*fns):
    out = [None] * len(fns)
    gate = threading.Barrier(len(fns))

    def run(i, f):
        gate.wait()
        out[i] = f()
    ts = [threading.Thread(target=run, args=(i, f)) for i, f in enumerate(fns)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    return out


def in_parallel(*fns):
    out = [None] * len(fns)
    errs = []

    def run(i, f):
        try:
            out[i] = f()
        except Exception as e:  # noqa: BLE001
            errs.append(e)
    ts = [threading.Thread(target=run, args=(i, f)) for i, f in enumerate(fns)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    if errs:
        raise errs[0]
    return out


def make_drama(d, report, name="Dana"):
    """The director: a play, Record this, a name, Invite (the age question once), the link."""
    d.goto(f"?play={PLAY}")
    d.step("D: the play, signed in", need=("Record this", "[...document.querySelectorAll('button, a')].some(b => /record this/i.test(b.innerText))"))
    d.click("Record this", within="main", settle=3)
    report.check(d.wait("/[?&]production=/.test(location.search)", 15), "D: Record this makes the ear drama on the local Worker (no 503)")
    d.type_into("#pl-performer", name, submit=False)
    d.step("D: the cast sheet", need=("Invite", "[...document.querySelectorAll('button')].some(b => b.innerText.trim() === 'Invite')"))
    d.click("Invite", within="main", settle=2)
    if d.answer_age():
        d.click("Continue", settle=3)
    link = d.wait("(document.querySelector('input[aria-label=\"Invite link\"]') || {}).value", 10)
    d.step("D: Invite pressed", need=("the invite link on screen", "document.querySelector('input[aria-label=\"Invite link\"]')"))
    report.check(bool(link) and "/invite#" in link, f"D: the invite link is on screen after the first press ({link and link[:60]})")
    pid = d.js("new URLSearchParams(location.search).get('production')")
    return (link.split("/invite#")[-1] if link else None), pid


def friend_ready(f, token, sub, part, name, report):
    """A friend: the link opened cold, Take part, the sign-in sheet (stood in), the link again, Take part, the age question."""
    f.goto(f"?view=invite#invite={token}")
    f.step(f"{f.p}: the invitation, cold", need=("every part with Take part", "/Take part/.test(document.body.innerText)"))
    f.click(f"Take part: {part}", settle=2)
    report.check(f.has("Sign in with", 6), f"{f.p}: Take part signed out asks for an account")
    f.sign_in(sub)
    f.goto(f"?view=invite#invite={token}")
    f.type_into("#pl-performer", name, submit=False)
    f.click(f"Take part: {part}", settle=1.5)
    return f.answer_age()


def s1(ctx, report, brk=None):
    hooks = (DROP_HOOK,) if brk == "drop" else ()
    people = []
    try:
        d = Person("D", "I want to record a short play with friends: each takes a part on their own phone, and I end with one file.", ctx, 0)
        people.append(d)
        a = Person("A", "My friend sent a link: I want the part of EMILY.", ctx, 0, extra_hooks=hooks)
        people.append(a)
        b = Person("B", "My friend sent a link: I want the part of PETER.", ctx, 0)
        people.append(b)
        c = Person("C", "My friend sent a link: I want EMILY too.", ctx, 0, extra_hooks=hooks)
        people.append(c)
        d.goto("")
        report.check(d.sign_in("s1-director"), "D: signed in (test token for the Apple sheet)")
        token, pid = make_drama(d, report)
        if not token:
            return
        readies = in_parallel(lambda: friend_ready(a, token, "s1-a", "EMILY", "Ari", report),
                              lambda: friend_ready(b, token, "s1-b", "PETER", "Bo", report),
                              lambda: friend_ready(c, token, "s1-c", "EMILY", "Cy", report))
        report.check(all(readies), f"A, B, C: the age question stands before the claim ({readies})")
        for p in (a, b, c):
            p.step(f"{p.p}: about to press Continue")
        concurrently(a.press_continue, b.press_continue, c.press_continue)
        time.sleep(4)
        where = {p.p: held_part(p) for p in (a, b, c)}
        report.check(where["B"] == "PETER", f"B: pressed PETER at the same moment as two others and holds it ({where['B']!r})")
        told_yes = [p.p for p in (a, c) if p.js("/[?&]production=/.test(location.search)")]
        report.check(len(told_yes) == 1, f"A and C: exactly one was told EMILY is theirs ({told_yes})")
        won = [p for p in (a, c) if where[p.p] == "EMILY"]
        lost = [p for p in (a, c) if p not in won]
        report.check(len(won) == 1, f"A and C pressed EMILY at the same moment: exactly one holds it ({[p.p for p in won]})")
        for p in (a, b, c):
            p.step(f"{p.p}: after the simultaneous Continue")
        if lost:
            loser = lost[0]
            said = loser.text()
            report.check("This part is taken." in said, f"{loser.p}: the one who lost EMILY is told in a sentence")
            loser.step(f"{loser.p}: lost EMILY", need=("EMILY shown as held, not offered", "![...document.querySelectorAll('button')].some(b => b.getAttribute('aria-label') === 'Take part: EMILY')"))
            report.check(loser.wait("![...document.querySelectorAll('button')].some(b => b.getAttribute('aria-label') === 'Take part: EMILY')", 6),
                         f"{loser.p}: after losing, the invitation shows EMILY held (no Take part beside it)")
        if len(won) != 1:
            return
        emily = won[0]
        # D records the short part while the friends record theirs: three people at once.
        d.click(f"Take part: {SHORT}", settle=3)
        for p in (emily, b):
            p.click("Record", within="main", settle=3)
        seen = []

        def director():
            got = d.record_part(LINES[SHORT], report, "D")
            d.close_reader()
            d.step("D: back on the cast sheet while the friends record")
            t0 = time.time()
            while time.time() - t0 < 240:
                n = lines_recorded(d)
                if not seen or seen[-1] != n:
                    seen.append(n)
                if n == -1:
                    break
                time.sleep(1)
            return got
        def friend(p, part):
            got = p.record_part(LINES[part], report, p.p)
            p.close_reader()
            p.step(f"{p.p}: the part recorded")
            return got
        kept = in_parallel(director, lambda: friend(emily, "EMILY"), lambda: friend(b, "PETER"))
        d.step("D: every take in", need=("the Recorded block", "document.querySelector('[aria-label=Recorded]')"))
        report.check(len([x for x in seen if x not in (None, -1)]) >= 3, f"D: the sheet counted takes in as they came, without a reload ({seen})")
        if not report.check(seen[-1:] == [-1], f"D: the play reads Recorded once every line is in (kept {kept})"):
            print(f"   (D's device against the record: {d.js(DEVICE_VS_RECORD, timeout=30)})", flush=True)
        for p in (emily, b):
            p.goto(f"?view=library&side=make")
            p.click(TITLE, settle=3)
            said = p.has("The recording is on [^\\n]*device\\.", 20) and p.js("(document.body.innerText.match(/The recording is on [^\\n]*device\\./) || [''])[0]")
            report.check(said == "The recording is on Dana’s device.", f"{p.p}: says “The recording is on Dana’s device.” ({said!r})")
            p.step(f"{p.p}: the finished play, on a friend's device")
        finish(d, report, "D")
    finally:
        for p in people:
            p.close()


def finish(d, report, who):
    """Play, Save a copy, Share: one file, each a valid M4A or Ogg."""
    d.click("Play", within="[aria-label=Recorded]", settle=1)
    src = d.wait("(() => { const a = document.querySelector('audio.mix-audio'); return a && a.src && a.duration > 1 ? a.duration : 0; })()", 90)
    d.step(f"{who}: Play", need=("the mix in a player", "document.querySelector('audio.mix-audio')"))
    report.check(bool(src), f"{who}: Play mixes the takes and plays them (duration {src})")
    before = set(os.listdir(d.downloads))
    d.click("Save a copy", within="[aria-label=Recorded]", settle=1)
    got = None
    t0 = time.time()
    while time.time() - t0 < 60 and not got:
        new = [f for f in os.listdir(d.downloads) if f not in before and not f.endswith(".crdownload")]
        got = d.downloads / new[0] if new else None
        time.sleep(0.5)
    d.step(f"{who}: Save a copy", need=("Saved to your downloads.", "/Saved to your downloads/.test(document.body.innerText)"))
    if got:
        ok, words = file_kind(got)
        report.check(ok and got.suffix in (".m4a", ".ogg", ".opus", ".oga"), f"{who}: Save a copy wrote {got.name}, a valid file ({words})")
    else:
        report.check(False, f"{who}: Save a copy wrote a file")
    d.click("Share", within="[aria-label=Recorded]", settle=1)
    shared = d.wait("window.__shared", 60)
    if shared and shared.get("b64"):
        out = d.downloads / ("shared-" + shared["name"])
        out.write_bytes(base64.b64decode(shared["b64"]))
        ok, words = file_kind(out)
        report.check(ok, f"{who}: Share hands over {shared['name']} ({shared['type']}), a valid file ({words})")
    else:
        report.check(False, f"{who}: Share hands over a file ({shared})")


def s3(ctx, report, brk=None):
    people = []
    try:
        d = Person("D3", "I made a play and invited two friends.", ctx, 0)
        people.append(d)
        a = Person("A3", "I took PETER and then had to stop.", ctx, 0)
        people.append(a)
        b = Person("B3", "I am taking over PETER.", ctx, 0)
        people.append(b)
        d.goto("")
        report.check(d.sign_in("s3-director"), "D3: signed in")
        token, pid = make_drama(d, report, name="Dee")
        if not token:
            return
        friend_ready(a, token, "s3-a", "PETER", "Ari", report)
        a.press_continue()
        report.check(a.wait("(" + HELD + ") === 'PETER'", 15), "A3: holds PETER")
        a.click("Record", within="main", settle=3)
        a.record_part(LINES["PETER"], report, "A3", pause_after=2)
        a.close_reader()
        a.step("A3: two lines in, on the cast sheet")
        report.check(d.wait("(() => { const m = document.body.innerText.match(/(\\d+) of \\d+ lines recorded/); return m && +m[1] >= 2; })()", 60),
                     "D3: A3's two takes reached the director")
        a.click("Put down", settle=3)
        a.step("A3: Put down", need=("PETER open again", "[...document.querySelectorAll('button')].some(b => /Take part: PETER/.test(b.getAttribute('aria-label') || b.innerText))"))
        friend_ready(b, token, "s3-b", "PETER", "Bo", report)
        b.press_continue()
        report.check(b.wait("(" + HELD + ") === 'PETER'", 15), "B3: takes PETER after it was put down")
        b.step("B3: PETER, with A3's two lines", need=("A3's two lines counted on PETER", "/PETER[\\s\\S]*?2 of 17/.test(document.body.innerText)"))
        b.click("Record", within="main", settle=3)
        # A reload in the middle of a take: the take kept before it stays, and the line being spoken has none.
        b.open_studio(report, "B3")
        first = b.next_line_open(None)
        time.sleep(0.3)
        walk_web.speak(b, 1.4, 2.2)
        b.next_line_open(first)
        b.js("window.__micGain.gain.value = 0.3")
        time.sleep(0.8)
        kept_before = d.js("(() => { const m = document.body.innerText.match(/(\\d+) of \\d+ lines recorded/); return m ? +m[1] : 0; })()")
        b.reload_mid_take()
        time.sleep(5)
        one = "[...document.querySelectorAll('button, [aria-label]')].some(e => /^1 take\\b/.test((e.getAttribute('aria-label') || e.innerText || '').trim()))"
        b.step("B3: reloaded in the middle of a take", need=("the take kept before the reload", one))
        report.check(b.wait(one, 10), "B3: after a reload mid-take the take kept before it is still there; the interrupted line has none")
        time.sleep(8)
        state = b.js("JSON.stringify({ signedIn: API.account.signedIn(), ended: (API.account.state() || {}).ended || null })")
        report.check('"signedIn":true' in (state or ""), f"B3: still signed in after the reload ({state})")
        kept_after = d.wait("(() => { const m = document.body.innerText.match(/(\\d+) of \\d+ lines recorded/); return m && +m[1] >= 3 ? +m[1] : 0; })()", 75) or 0
        if not report.check(kept_after >= 3, f"D3: A3's two takes and B3's first survive the hand-over and the reload ({kept_before} then {kept_after})"):
            b.close_reader()
            b.step("B3: the cast sheet after the reload")
            print(f"   (B3's takes say: {b.js('[...document.querySelectorAll(\'.relay-row, .take-row, li\')].map(x => x.innerText.replace(/\\s+/g, \' \')).filter(t => /Sent|On this device|Sending/.test(t)).slice(0, 4)')})", flush=True)
            print(f"   (D3's device against the record: {d.js(DEVICE_VS_RECORD, timeout=30)})", flush=True)
        d.step("D3: the sheet after the hand-over")
    finally:
        for p in people:
            p.close()


def s2(ctx, report, brk=None):
    people = []
    try:
        t = Person("T", "I teach a class of four and want them to record a short play.", ctx, 0)
        people.append(t)
        kids = []
        for i in range(4):
            kids.append(Person(f"S{i}", "My teacher put the class code on the screen.", ctx, 0))
            people.append(kids[-1])
        t.goto("")
        report.check(t.sign_in("s2-teacher"), "T: signed in")
        t.goto("?view=record")
        t.click("Make a class", settle=2)
        t.js("(() => { const i = document.querySelector('input[aria-label=\"Class name\"]'); if (i) { i.value = 'Room 4'; i.form.requestSubmit(); } })()")
        time.sleep(3)
        t.click_first("a[href^='?class=']", settle=3)
        class_url = "?class=" + (t.js("new URLSearchParams(location.search).get('class')") or "")
        t.js("(() => { const x = document.querySelector('textarea.cl-names'); if (x) { x.value = 'Ada\\nBen\\nCal\\nDee'; x.form.requestSubmit(); } })()")
        time.sleep(3)
        t.step("T: four names", need=("four students", "['Ada', 'Ben', 'Cal', 'Dee'].every(n => document.body.innerText.includes(n))"))
        t.js("(() => { const s = document.querySelector('select[aria-label=\"Pick a play\"]'); if (!s) return; const o = [...s.options].find(x => /fatal pin/i.test(x.text)); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', {bubbles:true})); s.form.requestSubmit(); } })()")
        time.sleep(3)
        t.step("T: the casting board", need=("Fill evenly", "[...document.querySelectorAll('button')].some(x => x.textContent === 'Fill evenly')"))
        t.click("Fill evenly", settle=1.5)
        t.step("T: filled evenly")
        t.click("Save", settle=3)
        t.click("Show code", settle=1.5)
        code = (t.js("(document.querySelector('.sc-code') || {}).textContent") or "").replace(" ", "")
        t.click("Show on screen", within="dialog[open]", settle=1.5)
        t.step("T: Show on screen", need=("the code, big", "document.querySelector('.sc-code')"))
        report.check(bool(code), f"T: the class code is on screen ({code})")
        t.goto(class_url)
        time.sleep(3)
        seats = t.js("[...document.querySelectorAll('.cl-prog-row > span:first-child')].map(x => x.innerText.trim())") or []
        report.check(len(seats) >= 2, f"T: the play is cast across the class ({seats})")
        t.step("T: the class page, cast")

        def student(s, name):
            s.goto("?read-room=parts")
            s.type_into("input[aria-label='Class code']", code)
            s.click(name, within=".rr-name-list", settle=3)
            s.step(f"{s.p}: picked {name}", need=("Record", "[...document.querySelectorAll('main button, main a')].some(b => b.innerText.trim() === 'Record')"))
            s.click("Record", within="main", settle=3)
            got = s.record_part(99, report, f"{s.p} ({name})", until_review=True)
            s.close_reader()
            s.step(f"{s.p}: {name}'s part recorded")
            return got
        names = [n for n in ("Ada", "Ben", "Cal", "Dee") if n in seats]
        kept = []
        for k in range(0, len(names), 2):
            pair = names[k:k + 2]
            kept += in_parallel(*[(lambda s=kids[k + i], n=n: student(s, n)) for i, n in enumerate(pair)])
            t.step(f"T: takes arriving ({', '.join(pair)})")
        report.check(all(x > 0 for x in kept), f"students: each recorded their lines through the seat door, signed out ({dict(zip(names, kept))})")
        time.sleep(8)
        before = t.js("[...document.querySelectorAll('.cl-prog-row')].map(x => x.innerText.replace(/\\s+/g, ' '))")
        t.step("T: every seat in", need=("each seat's count", "document.querySelectorAll('.cl-prog-row').length > 0"))
        t.goto(class_url)
        time.sleep(4)
        after = t.js("[...document.querySelectorAll('.cl-prog-row')].map(x => x.innerText.replace(/\\s+/g, ' '))")
        t.step("T: the class page after a reload")
        report.check(bool(after) and after == before and all(re.search(r"(\\d+) of \\1 lines? recorded", x) for x in after),
                     f"T: the class page counts every seat's takes in and keeps them through a reload ({after})")
        rows = t.js("document.querySelectorAll('.cl-review-row').length")
        played = t.js("(() => { const b = document.querySelector('.cl-review-row button[data-take]'); if (!b) return false; b.click(); return new Promise(r => setTimeout(() => r(b.dataset.played === '1'), 1500)); })()")
        t.step("T: Review", need=("a take to hear", "document.querySelector('.cl-review-row button[data-take]')"))
        report.check(bool(rows) and played is True, f"T: Review lists the takes and plays one from this device ({rows} rows)")
        t.click_first(".cl-listen-btn", settle=2)
        dur = t.wait("(() => { const a = document.querySelector('.cl-listen audio.mix-audio'); return a && a.duration > 1 ? a.duration : 0; })()", 90)
        t.step("T: Listen through, the Recorded block", need=("the Recorded block", "document.querySelector('.cl-listen [aria-label=Recorded]')"))
        report.check(bool(t.js("!!document.querySelector('.cl-listen [aria-label=Recorded]')")) and bool(dur), f"T: Listen through opens the Recorded block and plays the mix ({dur} s)")
    finally:
        for p in people:
            p.close()


def patched_worker(scratch):
    """A copy of worker/ whose part claim is a plain write (the --break claim defect); node_modules shared."""
    dst = Path(scratch) / "worker-broken"
    shutil.copytree(REPO / "worker", dst, ignore=shutil.ignore_patterns("node_modules", ".wrangler"), symlinks=True)
    os.symlink(REPO / "worker" / "node_modules", dst / "node_modules")
    src = dst / "src" / "plays.js"
    text = src.read_text()
    if CLAIM_GUARD not in text:
        raise SystemExit("the claim guard moved: update CLAIM_GUARD in tools/walk_together.py")
    # A plain write: no check before it and its guard always true (bindings kept), so the later of two claims wins
    # too, and both claimers are told they have the part.
    for check in ("const refusal = claimRefusal(p.cast, rows, part, now);", "const r = claimRefusal(p.cast, rows, body.part, now);"):
        if check not in text:
            raise SystemExit("the claim check moved: update patched_worker in tools/walk_together.py")
        text = text.replace(check, check.split(" = ")[0] + " = null;")
    src.write_text(text.replace(CLAIM_GUARD, '"WHERE ?6 = ?6 OR ?5 = ?5",'))
    return dst


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--shots")
    ap.add_argument("--only", default="S1,S2,S3")
    ap.add_argument("--views", default="375", help="375 (light) or full (375 and 1440, light and dark)")
    ap.add_argument("--gate", action="store_true", help="no frames unless --shots; exit 1 on any problem")
    ap.add_argument("--break", dest="brk", choices=["claim", "drop"])
    ap.add_argument("--port", type=int, default=0, help="the local Worker's port (default: a free one)")
    a = ap.parse_args()
    if a.views != "full":
        walk_web.VIEWS = [(375, 812, True)]
        walk_web.THEMES = ("light",)
    work = Path(scratch.temp_dir(prefix="walk-together-"))
    site = local_site.LocalSite().start()
    if a.brk == "claim":
        local_worker.WORKER = patched_worker(work)
    lw = local_worker.LocalWorker(a.port or free_port(), scratch=work / "worker", test_auth=True, library_url=site.library_url).start()
    ctx = dict(site=site.base, worker=lw.local_base, shots=a.shots, prof=str(work / "chrome"), lw=lw, noshots=not a.shots)
    report = Report()
    t0 = time.time()
    try:
        for s in a.only.split(","):
            print(f"\n##### {s}", flush=True)
            t = time.time()
            try:
                {"S1": s1, "S2": s2, "S3": s3}[s](ctx, report, a.brk)
            except Exception as e:  # noqa: BLE001
                import traceback
                traceback.print_exc()
                report.check(False, f"{s} stopped: {type(e).__name__}: {str(e)[:200]}")
            print(f"##### {s} took {time.time() - t:.0f} s", flush=True)
        report.check(not ctx.get("live"), f"no page called the deployed Worker ({ctx.get('live', [])[:3]})")
        report.check(not site.library_reads() or all("castable" in h for h in site.library_reads()),
                     f"the Worker read its castable rows from the local library ({len(site.library_reads())} reads), never the network")
    finally:
        gone = lw.stop()
        if a.shots and lw.log_path.exists():
            os.makedirs(a.shots, exist_ok=True)
            shutil.copy(lw.log_path, os.path.join(a.shots, "wrangler.log"))
        site.stop()
        shutil.rmtree(work, ignore_errors=True)
        if not gone:
            print("FAIL the local Worker is still running", flush=True)
    n = len(report.problems)
    print(f"{'PASS' if not n else 'FAIL'}: {n} problems ({time.time() - t0:.0f} s)" + ("" if not n else ": " + "; ".join(report.problems)[:600]))
    return 1 if n else 0


if __name__ == "__main__":
    sys.exit(main())
