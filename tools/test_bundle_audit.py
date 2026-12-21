#!/usr/bin/env python3
"""Negative controls for tools/bundle_audit.py: a planted 4 KB-aligned .so and an AD_ID manifest must fail,
and a clean planted bundle must pass (a test is not a test until seen to fail)."""
import os
import struct
import sys
import tempfile
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bundle_audit as ba  # noqa: E402


def elf(align, is64=True):
    if is64:
        h = bytearray(64)
        h[:4] = b"\x7fELF"; h[4] = 2; h[5] = 1
        struct.pack_into("<Q", h, 0x20, 64)
        struct.pack_into("<HH", h, 0x36, 56, 1)
        ph = bytearray(56)
        struct.pack_into("<I", ph, 0, 1)
        struct.pack_into("<Q", ph, 0x30, align)
    else:
        h = bytearray(52)
        h[:4] = b"\x7fELF"; h[4] = 1; h[5] = 1
        struct.pack_into("<I", h, 0x1C, 52)
        struct.pack_into("<HH", h, 0x2A, 32, 1)
        ph = bytearray(32)
        struct.pack_into("<I", ph, 0, 1)
        struct.pack_into("<I", ph, 0x1C, align)
    return bytes(h) + bytes(ph)


def manifest(perms):
    return b"\x0a\x00" + b"".join(b"\x0a" + bytes([len(p)]) + p.encode() for p in perms)


def bundle(path, so_align, perms, v7=False):
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("base/lib/arm64-v8a/libx.so", elf(so_align))
        if v7:
            z.writestr("base/lib/armeabi-v7a/libx.so", elf(so_align, False))
        z.writestr("base/manifest/AndroidManifest.xml", manifest(perms))


GOOD = sorted(ba.source_permissions())
fails = 0


def expect(label, results, name, want):
    global fails
    got = [ok for n, ok, _ in results if n.startswith(name)][0]
    if got != want:
        print(f"FAIL {label}: {name} gave {got}, wanted {want}")
        fails += 1
    else:
        print(f"ok   {label}")


with tempfile.TemporaryDirectory() as d:
    p = os.path.join(d, "good.aab"); bundle(p, 0x4000, GOOD, v7=True)
    r = ba.audit(p)
    for n in ("a.", "b.", "c.", "d.", "e."):
        expect("clean bundle", r, n, True)
    p = os.path.join(d, "align.aab"); bundle(p, 0x1000, GOOD)
    expect("4 KB aligned .so fails", ba.audit(p), "a.", False)
    p = os.path.join(d, "adid.aab"); bundle(p, 0x4000, GOOD + [ba.AD_ID])
    r = ba.audit(p)
    expect("AD_ID fails (c)", r, "c.", False)
    expect("AD_ID is also an extra permission (d)", r, "d.", False)
    p = os.path.join(d, "extra.aab"); bundle(p, 0x4000, GOOD + ["android.permission.READ_CONTACTS"])
    expect("an extra permission fails", ba.audit(p), "d.", False)
    p = os.path.join(d, "noarm.aab")
    with zipfile.ZipFile(p, "w") as z:
        z.writestr("base/lib/armeabi-v7a/libx.so", elf(0x4000, False))
        z.writestr("base/manifest/AndroidManifest.xml", manifest(GOOD))
    expect("no arm64-v8a fails", ba.audit(p), "b.", False)

sys.exit(1 if fails else 0)
