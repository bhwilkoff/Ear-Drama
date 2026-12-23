"""Record an App Review screen recording on a bench iPhone or iPad without building on this Mac.

The tours are apple/UITests/AppReviewNewFlowsUITests.swift. The "Apple tour build" workflow builds them unsigned;
this signs that build with the Mac's development identity, runs one tour with `test-without-building`, and takes
device screenshots while it runs (only while Ear Drama is running, never of anything else), then cuts them into
an mp4 from the tour's "launch" mark to its "end" mark. docs/store/APP-REVIEW-RECORDING.md, "The 1.3 tours".

    gh run download <run> -n tour-build -D <dir> && tar -xzf <dir>/tour-build.tgz -C <dir>
    python3 tools/review_tour.py sign <dir>/Products
    python3 tools/review_tour.py run <dir>/Products --device iphone --test testFinishedRecording --out <mp4>
    python3 tools/review_tour.py host            # prints TOUR-ROOM <code>; leave it running, then:
    python3 tools/review_tour.py run <dir>/Products --test testJoinReading --env APPREVIEW_ROOM=<code> --out <mp4>

The caller's device lease (tools/devlease.py) is honored through DEVICE_LEASE_HOLDER_PID.
"""
import argparse
import json
import os
import plistlib
import re
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import app_config  # noqa: E402
import apple_device as ad  # noqa: E402
import bench  # noqa: E402
import devlease  # noqa: E402

PROFILES = Path.home() / "Library/Developer/Xcode/UserData/Provisioning Profiles"
TEAM = os.environ.get("ASC_TEAM_ID", "L2G756LY8N")


def read_profile(path):
    raw = subprocess.run(["security", "cms", "-D", "-i", str(path)], capture_output=True).stdout
    return plistlib.loads(raw) if raw else {}


def profile_for(app_id):
    """The newest of the team's iOS development profiles for this app id ("*" is the team wildcard). The prefix
    before the app id is not always the team id: an older team's wildcard carries its first App ID prefix."""
    found = []
    for p in PROFILES.glob("*.mobileprovision"):
        d = read_profile(p)
        e = d.get("Entitlements", {})
        if (e.get("application-identifier", "").partition(".")[2] == app_id and TEAM in d.get("TeamIdentifier", [])
                and e.get("get-task-allow") and "iOS" in d.get("Platform", [])):
            found.append((d["ExpirationDate"], p))
    if not found:
        raise SystemExit(f"no iOS development profile for {app_id}")
    return max(found)[1]


def identity():
    out = subprocess.run(["security", "find-identity", "-v", "-p", "codesigning"], capture_output=True, text=True).stdout
    m = re.search(r'\) ([0-9A-F]{40}) "Apple Development', out)
    if not m:
        raise SystemExit("no Apple Development identity in the keychain")
    return m.group(1)


def codesign(path, who, entitlements=None):
    cmd = ["codesign", "--force", "--sign", who, "--generate-entitlement-der", "--timestamp=none"]
    if entitlements:
        cmd += ["--entitlements", str(entitlements)]
    r = subprocess.run(cmd + [str(path)], capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        raise SystemExit(f"codesign {path.name}: {r.stderr.strip()[-300:]}")


def sign_bundle(bundle, profile, own, who, products):
    info = plistlib.loads((bundle / "Info.plist").read_bytes())
    bid = info["CFBundleIdentifier"]
    (bundle / "embedded.mobileprovision").write_bytes(profile.read_bytes())
    ent = dict(own)
    prefix = read_profile(profile)["Entitlements"]["application-identifier"].partition(".")[0]
    ent.update({"application-identifier": f"{prefix}.{bid}", "com.apple.developer.team-identifier": TEAM,
                "get-task-allow": True, "keychain-access-groups": [f"{prefix}.{bid}"]})
    path = products / f"{bid}.entitlements"
    path.write_bytes(plistlib.dumps(ent))
    inner = sorted((p for p in bundle.rglob("*") if p.suffix in (".framework", ".dylib", ".xctest", ".appex")),
                   key=lambda p: len(p.parts), reverse=True)
    for p in inner:
        codesign(p, who)
    codesign(bundle, who, path)
    print(f"signed {bundle.name} ({bid})")


def sign(products):
    debug = products / "Debug-iphoneos"
    who = identity()
    own = plistlib.loads((app_config.REPO / "apple/Resources/EarDrama.entitlements").read_bytes())
    sign_bundle(debug / f"{app_config.APPLE_APP_NAME}.app", profile_for(app_config.APPLE_BUNDLE_ID), own, who, products)
    for runner in debug.glob("*-Runner.app"):
        sign_bundle(runner, profile_for("*"), {}, who, products)


class Frames(threading.Thread):
    """Screenshots while the app runs. A frame taken when it was not running afterwards is deleted unseen."""

    def __init__(self, udid, folder):
        super().__init__(daemon=True)
        self.udid, self.folder, self.stop = udid, folder, threading.Event()

    def run(self):
        while not self.stop.is_set():
            if ad.app_alive(self.udid) is not True:
                self.stop.wait(1)
                continue
            now = time.time()
            dest = self.folder / f"{now:.3f}.png"
            ad.devicectl("device", "capture", "screenshot", "--device", self.udid, "--destination", str(dest), timeout=60)
            if dest.exists() and ad.app_alive(self.udid) is not True:
                dest.unlink()


def cut(folder, marks, out):
    times = {name: float(t) for t, name in marks}
    start = times.get("launch", 0)
    end = times.get("end", marks and float(marks[-1][0]) or 1e12) + 3
    frames = sorted((float(p.stem), p) for p in folder.glob("*.png") if start <= float(p.stem) <= end)
    if len(frames) < 3:
        print(f"no recording: {len(frames)} frames between launch and end")
        return False
    lines = []
    for (t, p), (nxt, _) in zip(frames, frames[1:] + [(frames[-1][0] + 2, None)]):
        lines += [f"file '{p}'", f"duration {max(nxt - t, 0.04):.3f}"]
    lines.append(f"file '{frames[-1][1]}'")
    concat = folder / "concat.txt"
    concat.write_text("\n".join(lines) + "\n")
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["nice", "-n", "15", "ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(concat),
                    "-vf", "scale=1920:1920:force_original_aspect_ratio=decrease:force_divisible_by=2,fps=10,format=yuv420p", "-threads", "2", "-c:v", "libx264", "-crf", "22", "-an",
                    "-movflags", "+faststart", str(out)], check=True, timeout=900)
    print(f"recording {out}: {len(frames)} frames over {frames[-1][0] - frames[0][0]:.0f} s")
    return True


SITE = "https://eardrama.org/data/plays/library/"
WORKER = "https://eardrama-api.benwilkoff.workers.dev"


def call(url, body=None, key=None):
    headers = {"User-Agent": "bench-tour", "Content-Type": "application/json"}
    if key:
        headers["x-read-key"] = key
    data = json.dumps(body).encode() if body is not None else None
    return json.load(urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=40))


def host(a):
    """The other person in the join recording: opens a signed-out reading on the deployed Worker, prints its code,
    turns a line every few seconds once a second reader is in, and ends the reading."""
    row = next(x for x in call(SITE + "index.json")["plays"] if x["id"] == a.play)
    script = next(x for x in call(SITE + row["path"])["scripts"] if x["id"] == a.play)
    part = {"speech": lambda line: f"role:{line.get('role', '')}", "direction": lambda line: "directions"}
    cast = [{"id": line["id"], "part": part.get(line["kind"], lambda line: "sound")(line)} for line in script["lines"]]
    room = call(f"{WORKER}/v1/read", {"script_id": script["id"], "script_revision": script["revision"],
                                      "cast": cast, "mode": "read"})
    url, key = f"{WORKER}/v1/read/{room['code']}", room["member_key"]
    print(f"TOUR-ROOM {room['code']}", flush=True)
    try:
        deadline = time.time() + a.wait
        state = room
        while state.get("present", 0) < 2:
            if time.time() > deadline:
                print("FAIL nobody joined")
                return 1
            time.sleep(3)
            state = call(url, key=key)
        print("a second reader is in", flush=True)
        for line in cast[1:7]:
            time.sleep(5)
            state = call(url, key=key)
            call(url + "/send", {"type": "cursor", "line": line["id"], "base": state["cursor_gen"]}, key)
        time.sleep(15)
        return 0
    finally:
        call(url + "/send", {"type": "end"}, key)
        print("reading ended", flush=True)


def run(a):
    entry = bench.require(a.device, platforms=("ios", "ipados"))
    udid = entry["udid"]
    xctestrun = next(a.products.glob("*.xctestrun"))
    work = a.products.parent / f"{a.test}-{a.device}-{int(time.time())}"
    frames = work / "frames"
    frames.mkdir(parents=True)
    log = work / "xcodebuild.log"
    env = dict(os.environ)
    for kv in a.env:
        k, v = kv.split("=", 1)
        env[f"TEST_RUNNER_{k}"] = v
    cmd = ["nice", "-n", "10", "xcodebuild", "test-without-building", "-xctestrun", str(xctestrun),
           "-destination", f"id={udid}", "-resultBundlePath", str(work / "result.xcresult"),
           f"-only-testing:EarDramaUITests/AppReviewNewFlowsUITests/{a.test}",
           "-test-timeouts-enabled", "YES", "-default-test-execution-time-allowance", "600"]
    print(f"log {log}", flush=True)
    with devlease.hold([bench.lease_name(entry)], task="review_tour", ttl=900):
        sampler = Frames(udid, frames) if a.out else None
        try:
            if sampler:
                sampler.start()
            with log.open("w") as fh:
                rc = subprocess.run(cmd, stdout=fh, stderr=subprocess.STDOUT, env=env, timeout=900).returncode
        finally:
            if sampler:
                sampler.stop.set()
                sampler.join(timeout=150)
            ok, detail = ad.terminate_verified(udid)
            print(f"{'PASS' if ok else 'FAIL'} left as found: {detail}")
    text = log.read_text(errors="replace")
    marks = re.findall(r"^TOUR-MARK ([\d.]+) (.+)$", text, re.M)
    print("marks: " + ", ".join(m for _, m in marks))
    for line in re.findall(r"^.*(?:error: -\[|Test Case .*(?:passed|failed|skipped)|Test skipped).*$", text, re.M):
        print(line[-300:])
    if a.out:
        cut(frames, marks, a.out)
    return rc


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="verb", required=True)
    s = sub.add_parser("sign")
    s.add_argument("products", type=Path)
    r = sub.add_parser("run")
    r.add_argument("products", type=Path)
    r.add_argument("--device", default="iphone")
    r.add_argument("--test", required=True)
    r.add_argument("--out", type=Path, help="the mp4 to write; without it nothing is captured")
    r.add_argument("--env", action="append", default=[], help="KEY=VALUE for the test")
    h = sub.add_parser("host", help="open a reading for testJoinReading to join")
    h.add_argument("--play", default="gut-53388")
    h.add_argument("--wait", type=int, default=420)
    a = ap.parse_args()
    if a.verb == "host":
        return host(a)
    if a.verb == "sign":
        sign(a.products.resolve())
        return 0
    a.products = a.products.resolve()
    return run(a)


if __name__ == "__main__":
    sys.exit(main())
