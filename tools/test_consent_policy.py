#!/usr/bin/env python3
"""A school's approval is recorded against the privacy policy a school can read.

When a teacher confirms a school's approval for a class under 13, the Worker writes
`SCHOOL_CONSENT_POLICY` beside it (worker/src/plays.js, the school-consent route), and the class
export hands that version back to the teacher. The only policy anyone can read is the one printed at
the top of privacy/index.html. If the two differ, every approval names a policy that is no longer
published. When this fails: set the variable in worker/wrangler.toml to the page's version, and
deploy the Worker.

    python3 tools/test_consent_policy.py
    python3 tools/test_consent_policy.py --self-test
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VERSION = r"privacy-\d{4}-\d{2}-\d{2}"


def published(page):
    found = re.findall(rf"Version ({VERSION})\.", page)
    return found[0] if len(found) == 1 else None


def recorded(toml):
    found = re.findall(rf'^SCHOOL_CONSENT_POLICY\s*=\s*"({VERSION})"\s*$', toml, re.M)
    return found[0] if len(found) == 1 else None


def problem(page, toml):
    on_page, in_worker = published(page), recorded(toml)
    if on_page is None:
        return "privacy/index.html does not print exactly one `Version privacy-YYYY-MM-DD.`"
    if in_worker is None:
        return "worker/wrangler.toml does not set exactly one SCHOOL_CONSENT_POLICY"
    if on_page != in_worker:
        return f"a school's approval is recorded as {in_worker}, and the published policy is {on_page}"
    return None


def self_test():
    page = "<p>Last updated December 17, 2026. Version privacy-2026-12-17.</p>"
    assert problem(page, 'SCHOOL_CONSENT_POLICY = "privacy-2026-12-17"\n') is None
    assert "published policy is privacy-2026-12-17" in problem(page, 'SCHOOL_CONSENT_POLICY = "privacy-2026-11-21"\n')
    assert "does not set" in problem(page, '# SCHOOL_CONSENT_POLICY = "privacy-2026-12-17"\n')
    assert "does not print" in problem("<p>Last updated.</p>", 'SCHOOL_CONSENT_POLICY = "privacy-2026-12-17"\n')
    print("self-test: 4 cases")


def main():
    if "--self-test" in sys.argv:
        return self_test()
    why = problem((ROOT / "privacy" / "index.html").read_text(), (ROOT / "worker" / "wrangler.toml").read_text())
    if why:
        raise SystemExit(f"FAIL: {why}")
    print("school consent policy: the Worker records the published version")


if __name__ == "__main__":
    main()
