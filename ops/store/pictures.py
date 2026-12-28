#!/usr/bin/env python3
"""Swap single store pictures on a version that is not yet in review: each file under ops/store/pictures/<slot>/ takes
the place of the picture of the same name, and every other picture stays where it is. The old picture stays in the
Asset Library. Without --apply it only lists what is there and what it would do.

    python3 ops/store/pictures.py --platform ios --version 1.3.30 [--apply]
"""
import argparse, glob, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "tools"))
import asc_release as asc  # noqa: E402
import asc_asset_library as lib  # noqa: E402
import asc_stage_assets as stage  # noqa: E402

EDITABLE = {"PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY"}
ap = argparse.ArgumentParser()
ap.add_argument("--platform", required=True, choices=["ios", "mac"])
ap.add_argument("--version", required=True)
ap.add_argument("--apply", action="store_true")
a = ap.parse_args()
platform = {"ios": "IOS", "mac": "MAC_OS"}[a.platform]
loc, state = stage.localization(asc.app_id(), platform, a.version)
if not loc:
    sys.exit(f"no {platform} {a.version}")
print(platform, a.version, state)
if a.apply and state not in EDITABLE:
    sys.exit("not editable; nothing changed")


def placed(group, ptype):
    d = asc.call(f"v1/appStoreVersionLocalizations/{loc}/placements?sort=placementGroupPosition&limit=200&include=image")
    img = {i["id"]: i["attributes"] for i in d.get("included", [])}
    out = []
    for p in d["data"]:
        if p["attributes"].get("placementGroup") == group and p["attributes"].get("placementType") == ptype:
            iid = p["relationships"]["image"]["data"]["id"]
            at = img.get(iid, {})
            out.append((p["id"], at.get("referenceName") or "", at.get("fileName") or "", p["attributes"].get("state")))
    return out


failed = False
for slot, (plat, group, ptype) in stage.GROUPS.items():
    if plat != platform:
        continue
    rows = placed(group, ptype)
    print(f"{slot} ({group}): {len(rows)}")
    for r in rows:
        print("   ", *r)
    for path in sorted(glob.glob(os.path.join(HERE, "pictures", slot, "*.png"))):
        name = os.path.basename(path)[:-4]
        hit = [i for i, r in enumerate(rows) if name in r[1] or name in r[2]]
        if len(hit) != 1:
            print(f"  {name}: {len(hit)} pictures by that name, nothing changed"); failed = True
            continue
        at = hit[0]
        print(f"  {name}: takes place {at + 1} of {len(rows)}")
        if not a.apply:
            continue
        image, st = lib.upload(path, "screens", f"1.3.30 {slot} {name}")
        if st != "PREPARE_FOR_SUBMISSION":
            print(f"  {name}: Apple answered {st}, nothing swapped"); failed = True
            continue
        old = rows[at][0]
        asc.call(f"v1/appAssetLibraryPlacements/{old}", "DELETE")
        new = lib.place(image, ptype, group, loc)
        lib.order(group, loc, [new if r[0] == old else r[0] for r in rows])
        rows = placed(group, ptype)
        for r in rows:
            print("   now", *r)
sys.exit(1 if failed else 0)
