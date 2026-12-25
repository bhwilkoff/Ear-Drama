#!/usr/bin/env python3
"""The drafted store words fit their fields and claim nothing banned (bible B16; BIBLE §4.3).

Measures: each App Store field in docs/store/proposed/LISTING.md and each proposed Play text file is inside its store's
length, and none says "On the Air" (that place is now Stations), calls something the first radio play, drama, or
series, says radio drama "died", or says "public domain"; the App Store and Play words name old-time radio,
radio drama, and audio drama. If it fails: the listing would be refused or would state something untrue; fix the
draft before the owner reads it.

    python3 tools/test_store_listing.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANNED = [
    ("On the Air as a place", re.compile(r"On the Air")),
    ('"first" about radio', re.compile(r"\bfirst (ever )?(radio |audio )?(drama|play|serial|broadcast|series)\b", re.I)),
    ('"died"', re.compile(r"\bdied\b", re.I)),
    ('"public domain"', re.compile(r"public[- ]domain", re.I)),
]
NAMES = ("old-time radio", "radio drama", "audio drama")


def read(*parts):
    return open(os.path.join(ROOT, "docs", "store", "proposed", *parts), encoding="utf-8").read()


def fields():
    """{name: (text, limit)}, read the way tools/asc_listing.py reads the draft."""
    draft = read("LISTING.md")

    def ticked(label):
        return re.search(r"\*\*" + label + r"\*\* \(\d+ max[^)]*\):\s*`([^`]+)`", draft).group(1)

    def quoted(after):
        lines = []
        for ln in draft[draft.index(after):].splitlines()[1:]:
            if ln.startswith(">"):
                lines.append(ln[1:].lstrip())
            elif lines:
                break
        return "\n".join(lines).strip()

    out = {
        "name": (ticked("Name"), 30),
        "subtitle": (ticked("Subtitle"), 30),
        "keywords": (ticked("Keywords"), 100),
        "promotional text": (quoted("**Promotional text**"), 170),
        "description": (quoted("**Description:**"), 4000),
        "tvOS description": (quoted("**Description, tvOS**"), 4000),
    }
    for name, limit in (("title", 30), ("short_description", 80), ("full_description", 4000), ("release_notes_first", 500)):
        out[f"play {name}"] = (read("play", "en-US", name + ".txt").strip(), limit)
    return out


def faults(found):
    out = []
    for name, (text, limit) in found.items():
        if not text:
            out.append(f"{name}: empty")
        if len(text) > limit:
            out.append(f"{name}: {len(text)} characters, the store takes {limit}")
        for what, rx in BANNED:
            if rx.search(text):
                out.append(f"{name}: says {what}")
    for name in ("description", "play full_description"):
        for term in NAMES:
            if term not in found[name][0].lower():
                out.append(f"{name}: never says {term!r}")
    return out


def main():
    found = fields()
    bad = faults(found)
    # The check's own controls: each planted fault must be caught.
    for what, text in [("On the Air", "On the Air plays tonight."), ("first", "Hear the first radio drama."),
                       ("died", "Radio drama died."), ("public domain", "All public domain."), ("characters", "x" * 81)]:
        planted = dict(found, **{"play short_description": (text, 80)})
        if not any(f.startswith("play short_description") for f in faults(planted)):
            bad.append(f"control: {what} was let through")
    for f in bad:
        print("FAIL", f)
    for name, (text, limit) in found.items():
        print(f"  {name}: {len(text)}/{limit}")
    print(f"store listing: {len(found)} fields, {len(bad)} failures")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
