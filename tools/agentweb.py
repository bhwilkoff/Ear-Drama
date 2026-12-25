#!/usr/bin/env python3
"""agentweb: a browser of the agent's own, so web work never touches the owner's Chrome.

It runs Chrome for Testing, headless. No window, no focus change, no sound, and no
confusion with the owner's browser: headless copies of /Applications/Google Chrome.app
register with macOS as a second running "Google Chrome", and that is the likely reason
the owner once could not open theirs. This file never runs that app.

    python3 tools/agentweb.py install                      # once per machine, ~380 MB
    python3 tools/agentweb.py path                         # the browser it will run
    python3 tools/agentweb.py URL STEP...                  # drive one page

Steps run in order, in one page. A step that fails ends the run with exit 1.
    size:375x812[@2]       a true CSS viewport (phone layout under 600 wide)
    wait:REGEX             until the page's text matches (20 s)
    click:CSS              a real mouse click at the middle of the element
    type:TEXT              into whatever has focus
    key:Enter              one key
    js:EXPR                print the value; promises are awaited
    text                   print the page's text
    shot:FILE.png          what a person would see
Options: --profile NAME keeps cookies between runs (one run at a time per name).
Example:
    python3 tools/agentweb.py http://127.0.0.1:8080/ size:375x812 wait:Home shot:home.png

In Python:
    with agentweb.open_page(url, size=(375, 812)) as page:
        page.wait_text("Home"); page.click("#join"); page.shot("joined.png")

IT CANNOT BE LEFT RUNNING. Chrome holds one end of a pipe to this process and exits
when the other end closes, which the kernel does however this process ends, kill -9
included: at once when it is idle, in about 12 s when a connection is pending. A
temporary profile left by a killed run is deleted by the next one.

OFFLINE UNTIL THE OWNER SAYS SO, on a Mac with the LuLu firewall. The browser contacts
Google by itself, even for a local page, and LuLu then puts an alert in front of the
owner's work (it took their focus on 2026-12-22). So there it reaches only this Mac's
own addresses until the owner has run, at a moment they choose, and clicked Allow:
    python3 tools/agentweb.py allow-network
Nothing here records that it was allowed: each run reads LuLu's own rules, which only
root can write, so an agent cannot grant it to itself. A new Chrome version installs its
helper at a new path, and the owner allows that one again.
AGENT_BROWSER_OFFLINE=1 keeps a test offline anywhere.

IT WAITS ITS TURN. Two agent browsers at a time on a Mac (the mac-browser-1 and -2
leases), and none starts while the Mac is loaded. When no turn comes in
AGENT_BROWSER_WAIT seconds (120) it exits 75: skipped, which is not a pass.

This file has a twin in the fleet plugin (fleet-plugin/scripts/mac/agentweb.py),
so it works in a repository without tools/. fleet-plugin/tests keeps them identical.
"""
import atexit
import base64
import contextlib
import json
import os
import platform
import plistlib
import re
import select
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import devlease  # noqa: E402

HOME = Path(os.environ.get("AGENT_CHROME_DIR") or Path.home() / ".cache" / "agent-chrome")
PROFILES = Path(os.environ.get("AGENT_PROFILE_DIR") or Path.home() / ".agent-profiles")
FEED = "https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json"
OWNERS = "/Google Chrome.app/"
LULU, LULU_RULES = Path("/Applications/LuLu.app"), Path("/Library/Objective-See/LuLu/rules.plist")
SKIPPED = 75
FLAGS = ["--headless=new", "--mute-audio", "--hide-scrollbars", "--disable-gpu",
         "--no-first-run", "--no-default-browser-check",
         # Without these two a new profile can raise the macOS keychain dialog.
         "--use-mock-keychain", "--password-store=basic",
         "--disable-background-networking", "--disable-component-update", "--disable-sync",
         "--disable-features=Translate,MediaRouter,OptimizationHints"]


# ---- which browser --------------------------------------------------------------

def find():
    """The browser to run, or "" when none is installed."""
    chosen = os.environ.get("AGENT_CHROME")
    if chosen:
        if OWNERS in chosen:
            sys.exit(f"agentweb: AGENT_CHROME is the owner's own browser ({chosen}). Unset it.")
        return chosen
    names = ("Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing", "chrome", "chrome.exe")
    return next((str(p) for n in names for p in sorted(HOME.glob(f"chrome-*/{n}")) if p.is_file()), "")


def chrome_path():
    path = find()
    if not path or not os.path.exists(path):
        print("agentweb: Chrome for Testing is not installed. Run once: "
              f"python3 {'tools/agentweb.py' if Path('tools/agentweb.py').is_file() else Path(__file__).resolve()} install",
              file=sys.stderr)
        sys.exit(SKIPPED)
    return path


def install():
    """Download the current stable Chrome for Testing. It is not signed by Google and
    publishes no checksums: HTTPS to Google's own hosts is what vouches for it."""
    arm = platform.machine() in ("arm64", "aarch64")
    if sys.platform not in ("darwin", "linux"):
        sys.exit("agentweb: install Chrome for Testing by hand here and set AGENT_CHROME")
    kind = ("mac-" + ("arm64" if arm else "x64")) if sys.platform == "darwin" else ("linux-arm64" if arm else "linux64")
    stable = json.loads(_fetch(FEED))["channels"]["Stable"]
    target, version = HOME / f"chrome-{kind}", HOME / "VERSION"
    if not target.exists() or not version.exists() or version.read_text() != stable["version"]:
        url = next(d["url"] for d in stable["downloads"]["chrome"] if d["platform"] == kind)
        if not url.startswith("https://storage.googleapis.com/chrome-for-testing-public/"):
            sys.exit(f"agentweb: unexpected download address {url}")
        HOME.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=HOME, prefix=".new-") as tmp:
            archive = Path(tmp) / "chrome.zip"
            _fetch(url, archive)
            mac = sys.platform == "darwin"
            subprocess.run(["ditto", "-xk", archive, tmp] if mac else ["unzip", "-q", archive, "-d", tmp], check=True)
            if target.exists():
                os.replace(target, Path(tmp) / "old")
            os.replace(Path(tmp) / target.name, target)
        version.write_text(stable["version"])
    print(chrome_path())


def lulu_allows(rules, browser):
    """Whether LuLu's rules let `browser` reach any address: an allow rule for its helper
    (the part that connects), and no block rule for any part of it."""
    app = os.path.realpath(browser).split("/Contents/MacOS/")[0] + "/"
    try:
        objects = plistlib.loads(rules)["$objects"]
        get = lambda rule, key: objects[rule[key].data] if isinstance(rule.get(key), plistlib.UID) else rule.get(key)
        found = [r for r in objects if isinstance(r, dict) and "action" in r
                 and os.path.realpath(str(get(r, "path"))).startswith(app) and not _set(get(r, "isDisabled"))]
        if any(get(r, "action") != 1 for r in found):
            return False
        return any(" Helper" in str(get(r, "path")) and get(r, "endpointAddr") == "*" and get(r, "endpointPort") == "*"
                   and not _set(get(r, "expiration")) and not _set(get(r, "pid")) for r in found)
    except Exception:                        # a format this does not know is not a yes
        return False


def _set(value):
    return value not in (None, "$null", 0, False)


_asking = False                              # only allow_network() sets it


def offline():
    """Why this browser may reach only this Mac's own addresses, or ""."""
    if os.environ.get("AGENT_BROWSER_OFFLINE"):
        return "AGENT_BROWSER_OFFLINE is set"
    if not LULU.exists() or _asking:
        return ""
    with contextlib.suppress(OSError):
        if find() and lulu_allows(LULU_RULES.read_bytes(), find()):
            return ""
    return ("the owner has not let it through the LuLu firewall. Ask them to run "
            f"python3 {Path(__file__).resolve()} allow-network and click Allow; do not run it for them")


def network_flags():
    return ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost"] if offline() else []


def agent_above(table, pid):
    """Whether Claude Code is an ancestor of `pid`. table: {pid: (parent, program)}"""
    for _ in range(64):
        parent, program = table.get(pid, (0, ""))
        if os.path.basename(program) == "claude":
            return True
        pid = parent
    return False


def allow_network():
    """For the owner to run: raises LuLu's alert while they are looking."""
    global _asking
    rows = (x.split(None, 2) for x in subprocess.run(["ps", "-axo", "pid=,ppid=,comm="], capture_output=True,
                                                     text=True).stdout.splitlines())
    table = {int(r[0]): (int(r[1]), r[2]) for r in rows if len(r) == 3}
    if os.environ.get("CLAUDECODE") or not sys.stdin.isatty() or agent_above(table, os.getpid()):
        sys.exit("agentweb: allow-network is for the owner to run in their own terminal")
    print("LuLu will ask about Google Chrome for Testing. Click Allow.")
    _asking = True
    try:
        with open_page() as page:
            page.goto("https://example.com/", timeout=120)
    finally:
        _asking = False
    why = offline()
    print(f"Still offline: {why}" if why else "The agent browser can reach the internet.")


def _fetch(url, to=None):
    out = subprocess.run(["curl", "-fsSL", "--proto", "=https", "--retry", "2", url, *(["-o", str(to)] if to else [])],
                         check=True, capture_output=True)
    return out.stdout


# ---- taking a turn ----------------------------------------------------------------

_turn = {"count": 0, "hold": None}


def skip(why):
    print(f"SKIPPED: {why}", file=sys.stderr)
    raise SystemExit(SKIPPED)


def _take_turn():
    """One turn covers every browser this process opens, and is inherited from a suite."""
    if _turn["count"] == 0 and sys.platform == "darwin":
        pool = ["mac-browser-1", "mac-browser-2"]
        holders = [h for h in map(devlease.read, pool) if h and h["pid"] != os.getpid()]
        if not any(devlease._ours(h) for h in holders):
            if "DEVICE_LEASE_OWNER" not in os.environ:
                devlease.OWNER = Path.cwd().name.lower()
            _turn["hold"] = _first_free(pool, float(os.environ.get("AGENT_BROWSER_WAIT", 120)))
    _turn["count"] += 1


def _first_free(pool, wait):
    end = time.time() + wait
    while True:
        why = devlease.mac_busy()
        for name in pool if not why else ():
            held = devlease.hold([name], task=f"agent browser: {Path(sys.argv[0]).name}")
            try:
                held.__enter__()
                return held
            except RuntimeError as e:
                why = str(e)
        if time.time() >= end:
            skip(why)
        time.sleep(3)


def _end_turn():
    _turn["count"] -= 1
    if _turn["count"] == 0 and _turn["hold"]:
        _turn["hold"].__exit__(None, None, None)
        _turn["hold"] = None


# ---- starting and stopping ----------------------------------------------------------

_running = set()


def temp_profile():
    """A fresh profile folder. Deletes the ones whose process is gone first."""
    root = Path(tempfile.gettempdir())
    for old in root.glob("agentweb-*-*"):
        pid = old.name.split("-")[1]
        if pid.isdigit() and not devlease._alive(int(pid)):
            shutil.rmtree(old, ignore_errors=True)
    return tempfile.mkdtemp(prefix=f"agentweb-{os.getpid()}-")


def spawn(profile, *flags, port=0):
    """Start the browser on `profile`; returns its process. End it with stop().

    It answers on proc.pipe, and on a DevTools port for clients that want one."""
    browser = chrome_path()
    _take_turn()
    try:
        with contextlib.suppress(OSError):
            os.unlink(os.path.join(profile, "DevToolsActivePort"))
        to_chrome, ours_w = os.pipe()
        ours_r, from_chrome = os.pipe()
        try:
            # Chrome talks on descriptors 3 and 4. Our two ends are closed in the child.
            proc = subprocess.Popen(
                ["/bin/sh", "-c", f'exec "$0" "$@" 3<&{to_chrome} 4>&{from_chrome}', browser, *FLAGS,
                 "--remote-debugging-pipe", f"--remote-debugging-port={port}", f"--user-data-dir={profile}",
                 *(["--no-sandbox"] if sys.platform == "linux" and os.environ.get("CI") else []),
                 *network_flags(),
                 *flags, "about:blank"],
                pass_fds=(to_chrome, from_chrome), start_new_session=True,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        finally:
            os.close(to_chrome)
            os.close(from_chrome)
    except BaseException:
        _end_turn()
        raise
    proc.pipe, proc.profile = (ours_r, ours_w), str(profile)
    _running.add(proc)
    return proc


def _group_alive(proc):
    proc.poll()                              # reap it, or the group never looks empty
    try:
        os.killpg(proc.pid, 0)
    except (ProcessLookupError, PermissionError):
        return False
    return True


def stop(proc):
    """End this browser and every process it started, and nothing else."""
    if proc not in _running:
        return
    _running.discard(proc)
    for fd in proc.pipe:
        with contextlib.suppress(OSError):
            os.close(fd)
    for sig in (signal.SIGTERM, signal.SIGKILL):
        with contextlib.suppress(ProcessLookupError, PermissionError):
            os.killpg(proc.pid, sig)
        end = time.time() + 5
        while time.time() < end and _group_alive(proc):
            time.sleep(0.05)
    if Path(proc.profile).name.startswith(f"agentweb-{os.getpid()}-"):
        shutil.rmtree(proc.profile, ignore_errors=True)
    _end_turn()


@atexit.register
def _stop_all():
    for proc in list(_running):
        stop(proc)


def page_url(proc, deadline_s=30):
    """The WebSocket address of the browser's page, for a client that speaks CDP itself."""
    port_file, end = Path(proc.profile) / "DevToolsActivePort", time.time() + deadline_s
    while time.time() < end and proc.poll() is None:
        with contextlib.suppress(OSError, ValueError, IndexError):
            port = int(port_file.read_text().split()[0])
            pages = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=3).read())
            page = next((p for p in pages if p.get("type") == "page"), None)
            if page:
                return page["webSocketDebuggerUrl"]
        time.sleep(0.1)
    code = proc.poll()
    stop(proc)
    raise RuntimeError(f"Chrome {'exited (%s) before' % code if code is not None else 'never'} showed a page")


# ---- driving one page -----------------------------------------------------------------

KEYS = {"Enter": (13, "\r"), "Tab": (9, ""), "Escape": (27, ""), "Backspace": (8, ""), "Space": (32, " "),
        "ArrowLeft": (37, ""), "ArrowUp": (38, ""), "ArrowRight": (39, ""), "ArrowDown": (40, "")}


class Page:
    """One tab, over the pipe. `events` keeps what the browser reported meanwhile."""

    def __init__(self, proc):
        self.proc, self.events, self._buf, self._id, self._session = proc, [], b"", 0, None
        target = self.call("Target.createTarget", {"url": "about:blank"}, 40)["targetId"]
        self._session = self.call("Target.attachToTarget", {"targetId": target, "flatten": True})["sessionId"]
        for domain in ("Page", "Runtime", "Network"):
            self.call(f"{domain}.enable")
        # Without this a tab nobody looks at is "hidden": no animation frames, and
        # video never loads.
        self.call("Emulation.setFocusEmulationEnabled", {"enabled": True})

    def _next(self, deadline):
        while b"\0" not in self._buf:
            left = deadline - time.time()
            if left <= 0 or not select.select([self.proc.pipe[0]], [], [], left)[0]:
                return None
            chunk = os.read(self.proc.pipe[0], 1 << 16)
            if not chunk:
                raise ConnectionError("the browser closed")
            self._buf += chunk
        raw, self._buf = self._buf.split(b"\0", 1)
        return json.loads(raw)

    def call(self, method, params=None, timeout=20):
        self._id += 1
        msg = {"id": self._id, "method": method, "params": params or {}}
        if self._session:
            msg["sessionId"] = self._session
        data = json.dumps(msg).encode() + b"\0"
        while data:
            data = data[os.write(self.proc.pipe[1], data):]
        deadline = time.time() + timeout
        while (got := self._next(deadline)) is not None:
            if got.get("id") == self._id:
                if "error" in got:
                    raise RuntimeError(f"{method}: {got['error'].get('message')}")
                return got.get("result", {})
            if "method" in got:
                self.events.append(got)
        raise TimeoutError(method)

    def size(self, width, height, scale=1):
        """Emulated, because a headless window will not go under about 500 px."""
        self.call("Emulation.setDeviceMetricsOverride",
                  {"width": width, "height": height, "deviceScaleFactor": scale, "mobile": width < 600})

    def goto(self, url, timeout=30):
        self.events.clear()
        r = self.call("Page.navigate", {"url": url}, timeout)
        if r.get("errorText"):
            why = offline() if "NAME_NOT_RESOLVED" in r["errorText"] else ""
            raise RuntimeError(f"{url}: {r['errorText']}" + (f" (the agent browser is offline: {why})" if why else ""))
        end = time.time() + timeout
        while self.js("document.readyState") != "complete":
            if time.time() > end:
                raise TimeoutError(f"{url} did not finish loading in {timeout} s")
            time.sleep(0.05)
        self.settle()

    def settle(self):
        """Web fonts in, and two frames painted."""
        self.js("document.fonts.ready.then(() => new Promise(r => "
                "requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))")

    def js(self, expr, timeout=20):
        r = self.call("Runtime.evaluate", {"expression": expr, "returnByValue": True,
                                           "awaitPromise": True, "userGesture": True}, timeout)
        if r.get("exceptionDetails"):
            d = r["exceptionDetails"]
            raise RuntimeError((d.get("exception") or {}).get("description") or d.get("text"))
        return r.get("result", {}).get("value")

    def text(self):
        return self.js("document.body ? document.body.innerText : ''") or ""

    def wait_text(self, pattern, timeout=20):
        end = time.time() + timeout
        while not re.search(pattern, self.text(), re.I):
            if time.time() > end:
                raise TimeoutError(f"/{pattern}/ never appeared in {timeout} s. The page says: {self.text()[:200]!r}")
            time.sleep(0.1)

    def click(self, css):
        at = self.js("(() => { const e = document.querySelector(%s); if (!e) return 'nothing matches';"
                     "e.scrollIntoView({block: 'center', inline: 'center', behavior: 'instant'});"
                     "const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;"
                     "if (!r.width || !r.height) return 'it has no size';"
                     "const top = document.elementFromPoint(x, y);"
                     "if (!top || !(e.contains(top) || top.contains(e))) return 'covered by ' + (top ? top.outerHTML.slice(0, 80) : 'nothing on screen');"
                     "return [x, y]; })()" % json.dumps(css))
        if not isinstance(at, list):
            raise RuntimeError(f"cannot click {css}: {at}")
        for kind in ("mouseMoved", "mousePressed", "mouseReleased"):
            self.call("Input.dispatchMouseEvent", {"type": kind, "x": at[0], "y": at[1],
                      **({} if kind == "mouseMoved" else {"button": "left", "clickCount": 1})})

    def type(self, text):
        self.call("Input.insertText", {"text": text})

    def key(self, name):
        if name not in KEYS:
            raise RuntimeError(f"unknown key {name}; one of {', '.join(KEYS)}")
        code, text = KEYS[name]
        base = {"key": " " if name == "Space" else name, "code": name, "windowsVirtualKeyCode": code}
        self.call("Input.dispatchKeyEvent", {"type": "keyDown", **base, **({"text": text} if text else {})})
        self.call("Input.dispatchKeyEvent", {"type": "keyUp", **base})

    def shot(self, path):
        data = base64.b64decode(self.call("Page.captureScreenshot", {"format": "png"}, 30)["data"])
        Path(path).write_bytes(data)
        return path


@contextlib.contextmanager
def open_page(url=None, size=None, profile=None):
    """A page in a browser of its own, gone at the end of the block."""
    if profile:
        if not re.fullmatch(r"[A-Za-z0-9_-]+", profile):
            raise ValueError("a profile name is letters, digits, - and _")
        folder, held = PROFILES / profile, devlease.hold([f"mac-profile-{profile}"], task="agent browser")
        folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    else:
        folder, held = temp_profile(), contextlib.nullcontext()
    try:
        held.__enter__()
    except RuntimeError as e:
        skip(e)
    try:
        proc = spawn(folder)
        try:
            page = Page(proc)
            if size:
                page.size(*size)
            if url:
                page.goto(url)
            yield page
            if profile:                      # a clean close is what saves the cookies
                with contextlib.suppress(Exception):
                    page._session = None
                    page.call("Browser.close", timeout=5)
                    proc.wait(5)
        finally:
            stop(proc)
    finally:
        held.__exit__(None, None, None)


def run_steps(url, steps, profile=None):
    size = None
    if steps and steps[0].startswith("size:"):
        size = _size(steps.pop(0)[5:])
    with open_page(url, size, profile) as page:
        for step in steps:
            verb, _, arg = step.partition(":")
            if verb == "size":
                page.size(*_size(arg))
            elif verb == "wait":
                page.wait_text(arg)
            elif verb == "text":
                print(page.text())
            elif verb == "js":
                print(json.dumps(page.js(arg), ensure_ascii=False))
            elif verb == "shot":
                page.settle()
                print(page.shot(arg))
            elif verb in ("click", "type", "key"):
                getattr(page, verb)(arg)
            else:
                raise RuntimeError(f"unknown step {step!r}")


def _size(arg):
    m = re.fullmatch(r"(\d+)x(\d+)(?:@([\d.]+))?", arg)
    if not m:
        raise RuntimeError(f"size is WIDTHxHEIGHT[@SCALE], not {arg!r}")
    return int(m[1]), int(m[2]), float(m[3] or 1)


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0 if argv else 2
    if argv == ["path"]:
        print(chrome_path())
        return 0
    if argv == ["network-flags"]:            # for a script that starts the browser itself
        print("\n".join(network_flags()))
        return 0
    if argv == ["allow-network"]:
        allow_network()
        return 0
    if argv == ["install"]:
        install()
        return 0
    profile = None
    if "--profile" in argv:
        i = argv.index("--profile")
        profile = argv[i + 1]
        del argv[i:i + 2]
    try:
        run_steps(argv[0], argv[1:], profile)
    except (RuntimeError, TimeoutError, ConnectionError, ValueError) as e:
        print(f"agentweb: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
    sys.exit(main(sys.argv[1:]))
