#!/usr/bin/env python3
"""Has this build number already been uploaded to App Store Connect?

The archive is the expensive step — signing, three platforms, tens of minutes —
and ASC rejects a duplicate build number only at the END of it. A run failed
exactly that way on 2026-08-18: a dispatch went out alongside a push that had
been rejected (the remote had moved under it), CI checked out a tree without
the version bump, and spent the whole archive rebuilding an already-uploaded
946 before being told no.

Exit 1 when the build number is already on ASC for a platform being built, so
the workflow can stop in seconds instead of at the end. A build number is taken
per platform: a Mac upload does not stop the iOS upload of the same number.
Never fails the build on its own account: if ASC cannot be reached, it says so
and exits 0 — a guard that blocks shipping because it could not check is worse
than no guard.

Usage: python3 tools/asc_build_exists.py <marketing_version> <build_number> [mac|ios|tvos|all]
       (`all`, the default, is what submit-appstore.sh all builds: all three)
Env:   APP_BUNDLE  bundle id to check (default: APPLE_BUNDLE_ID in tools/app_config.py)
"""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

try:
    import asc_certs as C
except Exception as e:                      # pragma: no cover - import guard
    print(f"[asc] cannot load the ASC client ({e}); skipping the check")
    sys.exit(0)

try:
    from app_config import APPLE_BUNDLE_ID as _DEFAULT_BUNDLE
except Exception:                           # pragma: no cover - import guard
    _DEFAULT_BUNDLE = "com.example.appname"
# The app's identity lives in tools/app_config.py; APP_BUNDLE still overrides it.
APP_BUNDLE = os.environ.get("APP_BUNDLE") or _DEFAULT_BUNDLE


# App Store Connect's name for each platform submit-appstore.sh builds.
PLATFORMS = {"mac": "MAC_OS", "ios": "IOS", "tvos": "TV_OS"}


def main() -> int:
    if len(sys.argv) < 3:
        print("usage: asc_build_exists.py <version> <build> [mac|ios|tvos|all]")
        return 0
    version, build = sys.argv[1], sys.argv[2]
    platform = sys.argv[3] if len(sys.argv) > 3 else "all"
    if platform != "all" and platform not in PLATFORMS:
        print(f"[asc] unknown platform '{platform}' (use mac|ios|tvos|all)")
        return 1
    wanted = list(PLATFORMS) if platform == "all" else [platform]
    try:
        apps = C.api("GET", f"/v1/apps?filter[bundleId]={APP_BUNDLE}")
        data = apps.get("data") or []
        if not data:
            print(f"[asc] no app for {APP_BUNDLE}; skipping the check")
            return 0
        app_id = data[0]["id"]
        # Ask for THIS build number directly rather than paging the history.
        taken = []
        for p in wanted:
            res = C.api("GET", f"/v1/builds?filter[app]={app_id}"
                               f"&filter[version]={build}"
                               f"&filter[preReleaseVersion.platform]={PLATFORMS[p]}&limit=1")
            if res.get("data"):
                taken.append(p)
    except (Exception, SystemExit) as e:     # asc_certs exits on an HTTP error
        print(f"[asc] could not reach App Store Connect ({e}); skipping the check")
        return 0

    if taken:
        print(f"[asc] build {build} is ALREADY uploaded for {', '.join(taken)} — archiving it "
              f"again would be rejected at the end. Bump CURRENT_PROJECT_VERSION "
              f"(and check that the bump was actually PUSHED), or build only a "
              f"platform that does not have it.")
        return 1
    print(f"[asc] build {build} (v{version}) is new for {', '.join(wanted)} — proceeding")
    return 0


if __name__ == "__main__":
    sys.exit(main())
