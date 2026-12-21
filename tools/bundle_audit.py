#!/usr/bin/env python3
"""Reads Play's bundle-level requirements from a built Android App Bundle (stdlib only).

    python3 tools/bundle_audit.py --aab app-release.aab [--merged-manifest AndroidManifest.xml]

Checks, each printed PASS or FAIL with what it read:
  a. 16 KB page size: every native .so in every module has all PT_LOAD p_align >= 0x4000 (ELF parsed here).
  b. ABIs: every module that ships native code has arm64-v8a, and each armeabi-v7a library has an arm64-v8a twin.
  c. AD_ID: com.google.android.gms.permission.AD_ID is in no module manifest (and not in the merged XML).
  d. Permissions: the set found equals the allowed set (the source manifest's own <uses-permission> list, the
     library-merged ones named in LIBRARY_PERMISSIONS below, and <package>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION);
     anything extra fails, so a new library cannot add a permission the Console does not declare.
  e. Size: the base module is under Play's 200 MB compressed limit; versionCode and targetSdk (36) read from
     android/app/build.gradle.kts.

A bundle's manifest is protobuf, so permissions are read as the UTF-8 strings in it; the merged XML, when given, is
parsed as XML as well. With the merged XML, check d reads its <uses-permission> list (the binary scan also sees
component android:permission attributes such as DUMP); without it, d is only as exact as the string scan. Exit 1 on any FAIL. Used by .github/workflows/bundle-audit.yml; negative controls in
tools/test_bundle_audit.py.
"""
import argparse
import os
import re
import struct
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_MANIFEST = os.path.join(ROOT, "android/app/src/main/AndroidManifest.xml")
GRADLE = os.path.join(ROOT, "android/app/build.gradle.kts")
ANDROID_NS = "{http://schemas.android.com/apk/res/android}"
AD_ID = "com.google.android.gms.permission.AD_ID"
MIN_ALIGN = 0x4000
BASE_LIMIT = 200 * 1024 * 1024
REQUIRED_TARGET_SDK = 36
# Permissions that libraries merge in (docs/audit/2026-12/PLAY-READINESS.md section 3); none needs a Console form.
LIBRARY_PERMISSIONS = {
    "android.permission.VIBRATE",
    "android.permission.USE_BIOMETRIC",
    "android.permission.USE_FINGERPRINT",
    "android.permission.ACCESS_WIFI_STATE",
    "android.permission.RECEIVE_BOOT_COMPLETED",
}
PERMISSION_RE = re.compile(rb"(?:[A-Za-z0-9_]+\.)+permission\.[A-Z0-9_]+|(?:[a-z][A-Za-z0-9_]*\.)+DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION")


def elf_load_aligns(data):
    """The p_align of every PT_LOAD segment; raises ValueError if data is not ELF."""
    if data[:4] != b"\x7fELF":
        raise ValueError("not an ELF file")
    is64 = data[4] == 2
    end = "<" if data[5] == 1 else ">"
    if is64:
        phoff, = struct.unpack_from(end + "Q", data, 0x20)
        phentsize, phnum = struct.unpack_from(end + "HH", data, 0x36)
    else:
        phoff, = struct.unpack_from(end + "I", data, 0x1C)
        phentsize, phnum = struct.unpack_from(end + "HH", data, 0x2A)
    aligns = []
    for i in range(phnum):
        off = phoff + i * phentsize
        p_type, = struct.unpack_from(end + "I", data, off)
        if p_type != 1:
            continue
        if is64:
            align, = struct.unpack_from(end + "Q", data, off + 0x30)
        else:
            align, = struct.unpack_from(end + "I", data, off + 0x1C)
        aligns.append(align)
    return aligns


def native_libs(z):
    """{(module, abi, filename): ELF bytes} for every lib/<abi>/*.so entry."""
    libs = {}
    for name in z.namelist():
        parts = name.split("/")
        if len(parts) >= 4 and parts[-3] == "lib" and parts[-1].endswith(".so"):
            libs[(parts[0], parts[-2], parts[-1])] = z.read(name)
    return libs


def check_alignment(libs):
    bad, n = [], 0
    for (mod, abi, so), data in sorted(libs.items()):
        n += 1
        aligns = elf_load_aligns(data)
        if not aligns or min(aligns) < MIN_ALIGN:
            bad.append(f"{mod}/lib/{abi}/{so} PT_LOAD p_align {[hex(a) for a in aligns]}")
    if n == 0:
        return False, "no native library found in the bundle (the check did nothing)"
    if bad:
        return False, f"{len(bad)} of {n} libraries below 0x4000: " + "; ".join(bad)
    return True, f"all {n} libraries have every PT_LOAD p_align >= 0x4000"


def check_abis(libs):
    by_mod = {}
    for mod, abi, so in libs:
        by_mod.setdefault(mod, {}).setdefault(abi, set()).add(so)
    if not by_mod:
        return False, "no native library found in the bundle (the check did nothing)"
    problems, summary = [], []
    for mod, abis in sorted(by_mod.items()):
        summary.append(f"{mod}: " + ", ".join(f"{a}({len(s)})" for a, s in sorted(abis.items())))
        if "arm64-v8a" not in abis:
            problems.append(f"{mod} has no arm64-v8a")
            continue
        for abi in ("armeabi-v7a",):
            missing = abis.get(abi, set()) - abis["arm64-v8a"]
            if missing:
                problems.append(f"{mod} {abi} libraries without arm64-v8a: {sorted(missing)}")
    return (not problems), "; ".join(problems) if problems else "; ".join(summary)


def source_permissions():
    perms = set()
    for el in ET.parse(SOURCE_MANIFEST).getroot().findall("uses-permission"):
        name = el.get(ANDROID_NS + "name")
        if el.get("{http://schemas.android.com/tools}node") != "remove":
            perms.add(name)
    return perms


def aab_permissions(z):
    found = {}
    for name in z.namelist():
        if name.endswith("manifest/AndroidManifest.xml"):
            data = z.read(name)
            for m in PERMISSION_RE.finditer(data):
                # A protobuf string is preceded by its length byte, which can itself be a letter the pattern swallowed.
                for k in range(0, 3):
                    start = m.start() + k
                    if start > 0 and data[start - 1] == m.end() - start:
                        found.setdefault(data[start:m.end()].decode(), set()).add(name.split("/")[0])
                        break
    return found


def merged_permissions(path):
    root = ET.parse(path).getroot()
    return {el.get(ANDROID_NS + "name") for el in root.findall("uses-permission")}, root.get("package")


def check_ad_id(perms):
    if AD_ID in perms:
        return False, f"{AD_ID} is in the manifest"
    return True, f"{AD_ID} appears in no manifest read"


def check_permissions(declared, allowed):
    extra = sorted(p for p in perms if p not in allowed and not p.endswith(".DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"))
    missing = sorted(p for p in allowed if p not in perms and p not in LIBRARY_PERMISSIONS)
    shown = ", ".join(sorted(perms))
    if extra or missing:
        return False, f"extra: {extra}; declared but absent: {missing}; found: {shown}"
    return True, f"{len(perms)} permissions, all allowed: {shown}"


def gradle_numbers():
    text = open(GRADLE).read()
    vc = re.search(r"versionCode\s*=\s*(\d+)", text)
    ts = re.search(r"targetSdk\s*=\s*(\d+)", text)
    return (int(vc.group(1)) if vc else None), (int(ts.group(1)) if ts else None)


def check_size(z, aab_path):
    base = sum(i.compress_size for i in z.infolist() if i.filename.startswith("base/"))
    total = os.path.getsize(aab_path)
    vc, ts = gradle_numbers()
    problems = []
    if base >= BASE_LIMIT:
        problems.append(f"base module {base / 1e6:.1f} MB is over 200 MB")
    if not vc or vc < 1:
        problems.append(f"versionCode unreadable ({vc})")
    if ts != REQUIRED_TARGET_SDK:
        problems.append(f"targetSdk {ts}, expected {REQUIRED_TARGET_SDK}")
    msg = f"base module {base / 1e6:.1f} MB compressed (limit 209.7 MB), bundle {total / 1e6:.1f} MB, versionCode {vc}, targetSdk {ts}"
    return (not problems), ("; ".join(problems) + "; " + msg) if problems else msg


def audit(aab, merged=None):
    z = zipfile.ZipFile(aab)
    libs = native_libs(z)
    perms = set(aab_permissions(z))
    declared = perms
    allowed = source_permissions() | LIBRARY_PERMISSIONS
    results = []
    if merged:
        mperms, package = merged_permissions(merged)
        perms |= mperms
        declared = mperms  # the AAB scan also sees android:permission attributes on components, which are not requests
        results.append(("merged manifest read", True, f"{len(mperms)} uses-permission entries, package {package}"))
    results += [
        ("a. 16 KB page size", *check_alignment(libs)),
        ("b. ABIs", *check_abis(libs)),
        ("c. no AD_ID", *check_ad_id(perms)),
        ("d. permissions equal the Console list", *check_permissions(declared, allowed)),
        ("e. size, versionCode, targetSdk", *check_size(z, aab)),
    ]
    return results


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--aab", required=True)
    ap.add_argument("--merged-manifest")
    args = ap.parse_args()
    if not os.path.isfile(args.aab):
        print(f"no bundle at {args.aab}")
        return 1
    results = audit(args.aab, args.merged_manifest)
    out = []
    for name, ok, msg in results:
        out.append(f"{'PASS' if ok else 'FAIL'}  {name}: {msg}")
    print("\n".join(out))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as f:
            f.write("### Bundle audit\n\n" + "\n".join(f"- {l}" for l in out) + "\n")
    return 0 if all(ok for _, ok, _ in results) else 1


if __name__ == "__main__":
    sys.exit(main())
