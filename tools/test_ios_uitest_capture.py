"""The multi-display capture photographs only while the app is running, and never after the run's terminate
(Duo, 2026-11-14: a frame taken after the app exited showed the owner's private Messages conversation).

    python3 tools/test_ios_uitest_capture.py
"""
import contextlib
import io
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ios_uitest as U  # noqa: E402

ran = failed = 0


def check(name, got, want):
    global ran, failed
    ran += 1
    if got != want:
        failed += 1
        print(f"FAIL {name}: got {got!r}, want {want!r}")


class R:
    stdout = stderr = ""


def run_case(states):
    """states: what the app-alive probe answers, in order. Returns (captures made, files left)."""
    out = Path(tempfile.mkdtemp())
    seq = iter(states)
    made = []

    def capture(did, dest):
        made.append(did)
        dest.write_bytes(b"png")
        return R()
    U.frame_blind.is_blind = lambda p: False
    U.display_evidence("udid", ["A", "B"], out, alive=lambda: next(seq), capture=capture)
    return made, sorted(p.name for p in out.iterdir())


made, left = run_case([True, True, True, True])
check("app running: both displays captured", (made, len(left)), (["A", "B"], 2))
made, left = run_case([False, False])
check("negative control: app not running, nothing is captured", (made, left), ([], []))
made, left = run_case([None, None])
check("device could not be asked: nothing is captured", (made, left), ([], []))
made, left = run_case([True, False, False])
check("app gone after the capture: the frame is deleted", (made, left), (["A"], []))

# The whole run, with the device stood in for: what happens to the screen, in order.
# MEASURES (function): no photograph of the device's screen is taken once the run has closed the app
# IF RED (3): stop the run; a frame could hold the owner's private screen
# SEEN RED: tools/ios_uitest.py: `sampler.stop.set()` -> `pass`
events = []


class Sampler:
    def __init__(self, *a):
        self.stop = self

    def start(self):
        events.append("sampler on")

    def set(self):
        events.append("sampler off")

    def join(self, timeout=None):
        pass


U.displays = lambda udid: ["A", "B"]
U.DisplaySampler = Sampler
U.crash_logs = lambda udid: set()
U.xcodebuild = lambda action, *a, **k: events.append(action) or 0
U.install_and_confirm = lambda udid, app: (True, "stand-in")
U.uitest_fixture.resolve = lambda *a, **k: {}
U.uitest_fixture.describe = lambda fx: ""
U.overlay_check = lambda *a, **k: {}
U.display_evidence = lambda *a, **k: events.append("capture")
U.ad.terminate_verified = lambda udid, *a: events.append("terminate") or (True, "gone")
out = Path(tempfile.mkdtemp())
with contextlib.redirect_stdout(io.StringIO()):  # the stood-in run reports "no tests ran"; only the order is read here
    U.run({"name": "duo"}, "udid", SimpleNamespace(fixture_seed=1, fixture=None, only=[]), out, out / "r.xcresult")
after = events[events.index("terminate") + 1:] if "terminate" in events else ["never terminated"]
check("nothing is photographed after the run's terminate", after, [])
check("the sampler runs for the tests and is off before the terminate",
      [e for e in events if e != "build-for-testing"], ["sampler on", "test-without-building", "sampler off", "terminate"])

print(f"{ran - failed}/{ran} passed")
sys.exit(1 if failed else 0)
