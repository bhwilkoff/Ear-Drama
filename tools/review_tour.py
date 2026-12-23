"""Record an App Review screen recording on a bench iPhone or iPad without building on this Mac.

The tours are apple/UITests/AppReviewNewFlowsUITests.swift. The "Apple tour build" workflow builds them unsigned;
this signs that build with the Mac's development identity, runs one tour with `test-without-building`, and takes
device screenshots while it runs (only while Ear Drama is running, never of anything else), then cuts them into
an mp4 from the tour's "launch" mark to its "end" mark. docs/store/APP-REVIEW-RECORDING.md, "The 1.3 tours".

    gh run download <run> -n tour-build -D <dir> && tar -xzf <dir>/tour-build.tgz -C <dir>
    python3 tools/review_tour.py sign <dir>/Products
    python3 tools/review_tour.py run <dir>/Products --device iphone --test testFinishedRecording --out <mp4>

The caller's device lease (tools/devlease.py) is honored through DEVICE_LEASE_HOLDER_PID.
"""
import argparse
import os
import plistlib
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import app_config  # noqa: E402
import apple_device as ad  # noqa: E402
import bench  # noqa: E402
import devlease  # noqa: E402

PROFILES = Path.home() / "Library/Developer/Xcode/UserData/Provisioning Profiles"
TEAM = os.environ.get("ASC_TEAM_ID", "L2G756LY8N")


def profile_for(app_id):
    """The newest iOS development profile whose application identifier is TEAM.<app_id>."""
    found = []
    for p in PROFILES.glob("*.mobileprovision"):
        raw = subprocess.run(["security", "cms", "-D", "-i", str(p)], capture_output=True).stdout
        if not raw:
            continue
        d = plistlib.loads(raw)
        e = d.get("Entitlements", {})
        if e.get("application-identifier") == f"{TEAM}.{app_id}" and e.get("get-task-allow") and "iOS" in d.get("Platform", []):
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


def sign_bundle(bundle, profile_id, own, who, products):
    info = plistlib.loads((bundle / "Info.plist").read_bytes())
    bid = info["CFBundleIdentifier"]
    profile = profile_for(profile_id)
    (bundle / "embedded.mobileprovision").write_bytes(profile.read_bytes())
    ent = dict(own)
    ent.update({"application-identifier": f"{TEAM}.{bid}", "com.apple.developer.team-identifier": TEAM,
                "get-task-allow": True, "keychain-access-groups": [f"{TEAM}.{bid}"]})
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
    sign_bundle(debug / f"{app_config.APPLE_APP_NAME}.app", app_config.APPLE_BUNDLE_ID, own, who, products)
    for runner in debug.glob("*-Runner.app"):
        sign_bundle(runner, "*", {}, who, products)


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
                    "-vf", "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,"
                    "fps=10,format=yuv420p", "-threads", "2", "-c:v", "libx264", "-crf", "22", "-an",
                    "-movflags", "+faststart", str(out)], check=True, timeout=900)
    print(f"recording {out}: {len(frames)} frames over {frames[-1][0] - frames[0][0]:.0f} s")
    return True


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
    a = ap.parse_args()
    if a.verb == "sign":
        sign(a.products.resolve())
        return 0
    a.products = a.products.resolve()
    return run(a)


if __name__ == "__main__":
    sys.exit(main())
