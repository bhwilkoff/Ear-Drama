"""The bench manifest: every real device a harness may touch, and what it is FOR.

`app_config.DEVICES` holds one device per kind, which is enough for a first phone.
A working bench is not like that. It has three Apple TVs on two OS versions (one is
the control for an OS-specific fault), an old player that is the hardware FLOOR,
the television the owner actually watches on, and a phone that is somebody's
personal device and must never be driven at all. Each of those facts lived in a
different place — a UDID hardcoded in one runner, an IP in another, the lease keys
only in a docstring, the roles only in prose — so a runner could not know that the
phone it was about to launch an app on belonged to a person.

The manifest is JSON so every tool (Python, shell, Node) can read it:

    $DEVICE_BENCH            an explicit path, if set
    tools/bench.json         this repo's bench (gitignored — it names real devices)
    ~/.device-bench.json     the MACHINE's bench, shared by every repo on it

The machine-wide file is the natural home: the devices belong to the desk, not to a
repo, and the lease directory (~/.device-lease/) is machine-wide for the same reason.
Start from tools/bench.example.json.

Each entry, keyed by its LEASE NAME (the key devlease uses, a cross-repo contract):

    platform      ios | ipados | tvos | macos | android | androidtv | firetv |
                  roku | webos | tizen | windows | web
    udid          devicectl UDID (Apple) — address a TV by UDID, never by name
    serial        adb serial (Android)
    mdns_prefix   Android over wireless debugging: the start of the device's mDNS
                  service name as `adb mdns services` prints it
                  ("adb-XXXXXXXX" of "adb-XXXXXXXX-XXXXXX._adb-tls-connect._tcp").
                  The TLS port rotates after sleep, so tools/gtv_scenario.py matches
                  this prefix plus `address` to find the new port. Needs `address`.
    address       IP / host (pyatv, ECP, adb over TCP, SSH)
    pyatv_id      Companion identifier for atvremote --id
    os            the OS version, as last verified — a claim with a date is a fact
    model         hardware, for "is this the floor device?"
    role          see ROLES
    apple_id      a LABEL for the signed-in account ("test account A"), never the
                  address — two devices on two accounts is what makes a real
                  SharePlay/CloudKit peer, and the harness needs to know which is which
    capabilities  subset of CAPABILITIES the device actually supports
    quirks        free-text capture/driving quirks a reader must know
    verified      YYYY-MM-DD this row last answered a real query

Roles, and what a runner does with each:

    test                         the default — drive freely
    floor                        the oldest hardware/OS you support; drive freely,
                                 and treat a failure here as a real finding
    os-control                   deliberately on an older/newer OS so an OS-specific
                                 claim can be tested rather than inferred
    owner-watches                the owner's everyday TV. Refused unless the run says
                                 --owner-ok (or BENCH_OWNER_OK=1): ask before waking a
                                 television in someone's room
    owner-personal-never-touch   REFUSED, always, by every runner, with no override.
                                 A personal phone is on the bench because it is paired,
                                 not because it is available ("never": true says the same)

A personal phone that is also the only device of its kind gets `"use": "app-only"`: a
runner may install this app, open it, take a screenshot, and stop it. Nothing else, so
no reboot, no other app, no data, no settings. require() refuses such a device to every
runner that does not say app_only_ok=True, and apple_device.devicectl() refuses every
other call to it. Either mark holds when ANY manifest carries it: a repository's
bench.json that lists the same phone as a plain test device does not lift it.

    python3 tools/bench.py              # the bench, with roles
    python3 tools/bench.py check        # validate the manifest
    python3 tools/bench.py get atv udid # one field, for shell scripts
    python3 tools/bench.py may atv      # exit 0 when a script may drive it freely
"""
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import app_config  # noqa: E402

ROLES = ("test", "floor", "os-control", "owner-watches", "owner-personal-never-touch")
NEVER = "owner-personal-never-touch"
ASK = "owner-watches"
APP_ONLY = "app-only"
REBOOT_ROLES = ("test", "floor", "os-control")
CAPABILITIES = ("screenshot", "console", "press", "launch", "install", "deeplink",
                "power", "diagfile")
PLATFORMS = ("ios", "ipados", "tvos", "macos", "android", "androidtv", "firetv",
             "roku", "webos", "tizen", "windows", "web")

# How the simple DEVICES dict maps onto manifest entries, so a template that never
# wrote a manifest keeps working exactly as before. The legacy "appletv" key is also
# reachable as "atv", the lease key every runner uses.
_LEGACY = {
    "iphone":  ("ios", "udid"),
    "ipad":    ("ipados", "udid"),
    "appletv": ("tvos", "udid"),
    "android": ("android", "serial"),
    "mac":     ("macos", None),
    "windows": ("windows", "address"),
    "web":     ("web", None),
}
_ALIASES = {"atv": "appletv", "appletv": "atv"}


class RefusedDevice(SystemExit):
    """Raised (as a clean exit, never a traceback) when a runner is asked to touch a
    device its role forbids."""


def _manifests():
    env = os.environ.get("DEVICE_BENCH")
    return [p for p in ([Path(env)] if env else []) + [app_config.REPO / "tools" / "bench.json",
                                                       Path.home() / ".device-bench.json"] if p.is_file()]


def manifest_path():
    return next(iter(_manifests()), None)


def is_never(e):
    return bool(e.get("never")) or e.get("role") == NEVER


def is_app_only(e):
    return e.get("use") == APP_ONLY


def _keys(e):
    """The lease names of a device."""
    return {str(x).lower() for x in (e.get("name"), e.get("lease"), *(e.get("aliases") or [])) if x}


def _ids(e):
    said = [e.get(k) for k in ("udid", "serial", "address", "pyatv_id")] + list(e.get("identifiers") or [])
    return {str(x).lower() for x in said if x}


def _is(e, name):
    """Whether `name` (a bench name, a device's own name, or any identifier) is this device."""
    name = str(name or "").lower()
    called = {str(x).lower() for x in e.get("names") or []}
    if e.get("model") and (is_never(e) or is_app_only(e)):   # its model is enough to know whose it is
        called.add(str(e.get("model")).lower())
    return bool(name) and (name in _keys(e) | _ids(e) | called or any(
        name.startswith(str(p).lower()) for p in e.get("identifier_prefixes") or []))


def restricted():
    """Every never-touch or app-only row, from every manifest on this machine, not only
    the one load() uses. A manifest that cannot be read stops the run: nothing else
    says which phone is somebody's own."""
    out = []
    for p in _manifests():
        try:
            data = json.loads(p.read_text())
            rows = data.get("devices", data).items()
        except (OSError, ValueError, AttributeError) as err:
            raise RefusedDevice(f"REFUSED: {p} cannot be read ({err}), so there is no telling "
                                "which device is personal. Fix it first.") from None
        out += [{**e, "name": n} for n, e in rows
                if isinstance(e, dict) and (is_never(e) or is_app_only(e))]
    return out


def _marked(e, marks):
    """The entry with the restrictions any manifest puts on the same device."""
    for r in marks:
        if _ids(e) & _ids(r) or _keys(e) & _keys(r):
            if is_never(r):
                e["never"] = True
            if is_app_only(r):
                e["use"] = APP_ONLY
    return e


def load():
    """{lease_name: entry}. Manifest first; otherwise synthesized from DEVICES."""
    marks = restricted()
    p = manifest_path()
    if p:
        data = json.loads(p.read_text())
        devs = data.get("devices", data)
        out = {}
        for name, e in devs.items():
            e = dict(e)
            e["name"] = name
            if "role" not in e:
                e.update(role="test", role_assumed=True)
            e.setdefault("capabilities", [])
            e.setdefault("quirks", [])
            out[name] = _marked(e, marks)
        return out
    out = {}
    for name, value in app_config.DEVICES.items():
        if value is None:
            continue
        platform, field = _LEGACY.get(name, (name, "address"))
        e = {"name": name, "platform": platform, "role": "test", "role_assumed": True,
             "capabilities": [], "quirks": [], "source": "app_config.DEVICES"}
        if field:
            e[field] = value
        out[name] = _marked(e, marks)
    return out


def get(name, bench=None):
    """The entry for `name` (lease key), or None. `name` may also be a raw UDID,
    serial or address — a runner passed one directly still gets its ROLE checked,
    which is what stops a personal phone being driven by pasting its UDID."""
    bench = bench if bench is not None else load()
    if name in bench:
        return bench[name]
    alias = _ALIASES.get(name)
    if alias and alias in bench:
        return bench[alias]
    for e in bench.values():
        if _is(e, name):
            return e
    # Not on this repository's bench, but personal on the machine's.
    return next((r for r in restricted() if _is(r, name)), None)


def may_reboot(e):
    """Only a device whose manifest row SAYS it is a test device, or a TV. A role nobody
    wrote down is not permission, and a personal phone is never rebooted."""
    marked = get(e.get("udid") or e.get("name")) or {}
    if any(is_never(x) or is_app_only(x) for x in (e, marked)):
        return False
    return e.get("role") in REBOOT_ROLES and (not e.get("role_assumed") or e.get("platform") == "tvos")


def owner_ok():
    return os.environ.get("BENCH_OWNER_OK") == "1"


def require(name, allow_owner=False, platforms=None, bench=None, app_only_ok=False):
    """The entry a runner may drive, or a clean refusal.

    Refuses a never-touch device ALWAYS — there is no flag for it. Refuses an
    owner-watches device unless the caller passes allow_owner (a CLI --owner-ok) or
    BENCH_OWNER_OK=1 is set. Refuses an app-only device unless the runner passes
    app_only_ok, which only one that installs, opens, screenshots, and stops this app may.
    An unknown raw id is allowed through as an ad-hoc device with role "test", and it is
    SAID; but not where the bench holds an app-only phone, because one phone answers to
    several ids and the unknown one may be its."""
    e = get(name, bench)
    if e is None and any(is_app_only(r) for r in restricted()):
        raise RefusedDevice(f"REFUSED: {name!r} is not on the bench, and may be another id of the "
                            "owner's personal phone. Use a bench name, or add this id to its device's row.")
    if e is None:
        print(f"[bench] {name!r} is not on the bench — driving it as an ad-hoc test "
              "device. Add it to the manifest so its role is known.")
        e = {"name": name, "role": "test", "role_assumed": True, "capabilities": [], "quirks": [],
             "udid": name, "serial": name, "address": name}
    role = e.get("role", "test")
    if is_never(e):
        raise RefusedDevice(
            f"REFUSED: {e['name']} is role {NEVER}. It is somebody's personal device; "
            "no harness drives it, and there is no override.")
    if is_app_only(e) and not app_only_ok:
        raise RefusedDevice(
            f"REFUSED: {e['name']} is the owner's personal phone (use {APP_ONLY}): install this app, "
            "open it, screenshot, stop. This tool does more than that. Use tools/ios_run.py.")
    if role == ASK and not (allow_owner or owner_ok() or is_app_only(e)):
        raise RefusedDevice(
            f"REFUSED: {e['name']} is the owner's everyday device (role {ASK}). Ask "
            "first, then re-run with --owner-ok (or BENCH_OWNER_OK=1).")
    if platforms and e.get("platform") and e["platform"] not in platforms:
        raise RefusedDevice(f"REFUSED: {e['name']} is a {e['platform']} device, "
                            f"this runner drives {'/'.join(platforms)}.")
    return e


def lease_name(e):
    """The key devlease uses for this device. The manifest key IS the lease key."""
    return e.get("lease") or e["name"]


def of_platform(*platforms, bench=None):
    bench = bench if bench is not None else load()
    return [e for e in bench.values() if e.get("platform") in platforms]


def check(bench=None):
    """Problems with the manifest, as strings. Empty = valid."""
    bench = bench if bench is not None else load()
    probs = []
    for n, e in bench.items():
        if e.get("role") not in ROLES:
            probs.append(f"{n}: role {e.get('role')!r} not one of {ROLES}")
        if e.get("use") not in (None, APP_ONLY):
            probs.append(f"{n}: use {e.get('use')!r} is not {APP_ONLY!r}")
        if e.get("platform") and e["platform"] not in PLATFORMS:
            probs.append(f"{n}: platform {e['platform']!r} not one of {PLATFORMS}")
        for c in e.get("capabilities", []):
            if c not in CAPABILITIES:
                probs.append(f"{n}: capability {c!r} not one of {CAPABILITIES}")
        p = e.get("platform")
        if p in ("ios", "ipados", "tvos") and not e.get("udid"):
            probs.append(f"{n}: an Apple device needs a udid (address TVs by UDID)")
        if p == "tvos" and "press" in e.get("capabilities", []) and not e.get("pyatv_id"):
            probs.append(f"{n}: 'press' on tvOS needs pyatv_id (and address)")
        if p in ("android", "androidtv", "firetv") and not (e.get("serial") or e.get("address")):
            probs.append(f"{n}: an adb device needs a serial or address")
        if p == "roku" and not e.get("address"):
            probs.append(f"{n}: a Roku needs an address (ECP is http://<address>:8060)")
        if "@" in str(e.get("apple_id", "")):
            probs.append(f"{n}: apple_id should be a LABEL, not an address")
    return probs


def _main(argv):
    bench = load()
    src = manifest_path() or "app_config.DEVICES (no manifest)"
    if argv[:1] == ["get"] and len(argv) >= 3:
        e = get(argv[1], bench)
        v = (e or {}).get(argv[2])
        if v is None:
            return 1
        print(v if not isinstance(v, list) else ",".join(v))
        return 0
    if argv[:1] == ["role"] and len(argv) >= 2:
        e = get(argv[1], bench)
        print((e or {}).get("role", "unknown"))
        return 0
    if argv[:1] == ["may"] and len(argv) >= 2:
        require(argv[1], bench=bench)
        return 0
    if argv[:1] == ["check"]:
        probs = check(bench)
        for p in probs:
            print("  " + p)
        print(f"{len(bench)} device(s) from {src}: "
              + ("OK" if not probs else f"{len(probs)} problem(s)"))
        return 1 if probs else 0
    if argv[:1] in (["-h"], ["--help"]):
        print(__doc__)
        return 0
    print(f"bench: {src}")
    for n, e in bench.items():
        ident = e.get("udid") or e.get("serial") or e.get("address") or "-"
        print(f"  {n:16} {e.get('platform', '?'):9} {(e.get('use') or e.get('role', 'test')):27} "
              f"{str(ident)[:28]:28} {e.get('os', '')}")
    if not bench:
        print("  (empty — fill in app_config.DEVICES or write a manifest)")
    return 0


if __name__ == "__main__":
    sys.exit(_main(sys.argv[1:]))
