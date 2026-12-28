#!/usr/bin/env python3
"""Take one waiting version of Ear Drama back from App Review, so a newer build can go in its place.

One-off for 1.3.30, at the owner's word (2026-12-28: "submit new builds to the app stores even if you have to
developer reject an older build to submit the new one"). It acts only on the platform and version named, only
while that version is WAITING_FOR_REVIEW, and only when the submission holds nothing else. Without --apply it
prints what it would do.

    python3 ops/store/withdraw.py --platform mac --version 1.3.29 [--apply]
"""
import argparse
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import asc_submit as S  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--platform", required=True, choices=sorted(S.PLATFORMS))
ap.add_argument("--version", required=True)
ap.add_argument("--apply", action="store_true")
a = ap.parse_args()
S.PLATFORM = S.PLATFORMS[a.platform]
S.TOK = S.token()
app = S.call(f"v1/apps?filter[bundleId]={S.BUNDLE}")["data"]
app = next(x for x in app if x["attributes"]["bundleId"] == S.BUNDLE)
print("app:", app["attributes"]["name"], S.BUNDLE, S.PLATFORM)


def state():
    return next(((v["id"], v["attributes"]["appStoreState"]) for v in S.versions(app["id"])
                 if v["attributes"]["versionString"] == a.version), (None, "missing"))


vid, st = state()
print(f"{a.version}: {st}")
if st != "WAITING_FOR_REVIEW":
    sys.exit("not waiting for review; nothing changed")
subs = [r for r in S.call(f"v1/reviewSubmissions?filter[app]={app['id']}&filter[platform]={S.PLATFORM}&limit=50")["data"]
        if r["attributes"].get("state") == "WAITING_FOR_REVIEW"]
if len(subs) != 1:
    sys.exit(f"{len(subs)} waiting submissions; expected 1, nothing changed")
items = S.call(f"v1/reviewSubmissions/{subs[0]['id']}/items?limit=50&include=appStoreVersion")["data"]
ids = [((i.get("relationships", {}).get("appStoreVersion", {}).get("data")) or {}).get("id") for i in items]
print("submission holds", len(items), "item(s); the version is", "in it" if ids == [vid] else f"not alone in it: {ids}")
if ids != [vid]:
    sys.exit("the submission holds something else; nothing changed")
new = S.call(f"v1/builds?filter[app]={app['id']}&filter[version]=305&filter[preReleaseVersion.platform]={S.PLATFORM}"
             "&filter[preReleaseVersion.version]=1.3.30&limit=5")["data"]
ready = [b["attributes"].get("processingState") for b in new]
print("1.3.30 (305):", ready or "not there")
if ready != ["VALID"]:
    sys.exit("its replacement is not ready; nothing changed")
if not a.apply:
    print("would take it back from review (dry run)")
    sys.exit(0)
S.call(f"v1/reviewSubmissions/{subs[0]['id']}", method="PATCH", body={"data": {
    "type": "reviewSubmissions", "id": subs[0]["id"], "attributes": {"canceled": True}}})
for _ in range(30):
    time.sleep(10)
    st = state()[1]
    print(f"{a.version}: {st}", flush=True)
    if st in S.EDITABLE:
        sys.exit(0)
sys.exit("still not editable after five minutes")
