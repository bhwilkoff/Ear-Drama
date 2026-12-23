#!/usr/bin/env python3
"""
Every agent reads the same instructions and finds the same skills.

AGENTS.md holds the app's facts and docs/AGENT-RULES.md the shared method
(tools/test_agent_rules.py holds both to their size and place). CLAUDE.md
imports them for Claude Code, and GEMINI.md for Gemini CLI. An earlier setup listed AGENTS.md in
.gemini/settings.json `context.fileName` instead; Gemini CLI ignores
workspace settings until a folder is trusted (and under --skip-trust), and
listing it there as well as importing it loads the file twice. This guards
the construction, and checks that every skill a doc names is a skill the enabled plugins provide (or a
folder here), and every folder in .agents/skills/ holds a real SKILL.md. Any .gemini/commands TOML and
.gemini/settings.json must parse.

MEASURES (function): every agent, whichever tool runs it, is given the same instructions and only skills it can open
IF RED (2): fix the import, link, or name before merging; one tool's agent would start without the rules
SEEN RED: GEMINI.md: `@./AGENTS.md` -> `@./OTHER.md`

Run: python3 tools/test_agent_files.py   (exit 0 = pass)
"""
import json
import re
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / ".claude/skills"
PLUGIN_SKILLS = ROOT / ".claude/skills/PLUGIN-SKILLS.json"
fails = []


def check(ok, what, detail=""):
    print(f"  {'PASS' if ok else 'FAIL'}  {what}" + (f"  ({detail})" if detail and not ok else ""))
    if not ok:
        fails.append(what)


def first_line(path):
    return path.read_text().splitlines()[0].strip() if path.exists() else ""


# AGENTS.md's size, its links, and what it may repeat are tools/test_agent_rules.py's.

# AGENTS-SHORT.md is for small local models on the open path, where all of
# AGENTS.md would fill most of an 8K context
# (docs/research/curriculum/04-open-pathway.md). It stays short, defers to
# AGENTS.md, and only names files that exist. The open path's configs hold
# no key, and Aider's reads the short file.
SHORT_LIMIT = 4_000
short = ROOT / "AGENTS-SHORT.md"
check(short.is_file(), "AGENTS-SHORT.md exists")
if short.is_file():
    short_text = short.read_text()
    check(len(short.read_bytes()) < SHORT_LIMIT, f"AGENTS-SHORT.md is under {SHORT_LIMIT:,} bytes",
          f"{len(short.read_bytes()):,} bytes")
    check("`AGENTS.md`" in short_text and "wins" in short_text,
          "AGENTS-SHORT.md says AGENTS.md is the source and wins")
    named = set(re.findall(r"`([A-Za-z0-9_./-]+\.(?:md|html)|[a-z]+/)`", short_text))
    absent = sorted(n for n in named if not (ROOT / n.rstrip("/")).exists())
    check(not absent, "every file AGENTS-SHORT.md names exists", ", ".join(absent))
aider = ROOT / ".aider.conf.yml"
if aider.is_file():
    check(re.search(r"^read:\s*\n\s*-\s*AGENTS-SHORT\.md\s*$", aider.read_text(), re.M) is not None,
          ".aider.conf.yml reads AGENTS-SHORT.md")
oc = ROOT / "opencode.json"
if oc.is_file():
    try:
        json.loads(oc.read_text())
        check(True, "opencode.json parses")
    except json.JSONDecodeError as e:
        check(False, "opencode.json parses", str(e))
for cfg in [aider, ROOT / ".aider.model.settings.yml", oc]:
    if cfg.is_file():
        secret = re.search(r"(?im)^[^#\n]*(api[_-]?key|token|secret|password)\s*[:=]", cfg.read_text())
        check(secret is None, f"{cfg.name} holds no key", secret.group(0) if secret else "")

check(first_line(ROOT / "CLAUDE.md") == "@AGENTS.md", "CLAUDE.md opens with @AGENTS.md")
check(first_line(ROOT / "GEMINI.md") == "@./AGENTS.md", "GEMINI.md opens with @./AGENTS.md")

settings = ROOT / ".gemini/settings.json"
if settings.exists():
    try:
        data = json.loads(settings.read_text())
        check(True, ".gemini/settings.json parses")
        names = data.get("context", {}).get("fileName", [])
        names = [names] if isinstance(names, str) else names
        check("AGENTS.md" not in names, "AGENTS.md is not also in context.fileName",
              "GEMINI.md already imports it; listing it loads it twice")
    except json.JSONDecodeError as e:
        check(False, ".gemini/settings.json parses", str(e))

for toml in sorted((ROOT / ".gemini/commands").rglob("*.toml")):
    try:
        cmd = tomllib.loads(toml.read_text())
        check("prompt" in cmd, f"{toml.relative_to(ROOT)} has a prompt")
    except tomllib.TOMLDecodeError as e:
        check(False, f"{toml.relative_to(ROOT)} parses", str(e))


def skill_name(skill_md):
    m = re.search(r"^name:\s*(\S+)", skill_md.read_text(), re.M)
    return m.group(1) if m else None


agents_skills = ROOT / ".agents/skills"

# Skills come from plugins. Each plugin in PLUGIN-SKILLS.json is turned on or off
# on purpose in .claude/settings.json (a repository loads only what it uses), with
# its marketplace registered. Only a plugin that is on provides skill names.
plugin_names = set()
claude_settings = json.loads((ROOT / ".claude/settings.json").read_text())
enabled = claude_settings.get("enabledPlugins", {})
markets = claude_settings.get("extraKnownMarketplaces", {})
for plugin, names in json.loads(PLUGIN_SKILLS.read_text())["plugins"].items():
    # all-ios-skills is the whole Apple set; its skills also come in the smaller ios-* plugins of the same marketplace.
    whole_set = plugin.startswith("all-ios-skills@") and any(on and k.endswith("@swift-ios-skills") for k, on in enabled.items())
    if enabled.get(plugin) is True or whole_set:
        plugin_names |= set(names)
    check(plugin in enabled, f"{plugin} is turned on or off in .claude/settings.json")
    check(plugin.split("@")[1] in markets, f"marketplace of {plugin} is registered in .claude/settings.json")
for entry in sorted(agents_skills.iterdir()):
    md = entry / "SKILL.md"
    check(md.is_file(), f".agents/skills/{entry.name} resolves to a SKILL.md")
    if md.is_file():
        check(skill_name(md) == entry.name, f".agents/skills/{entry.name} name matches its folder")
    if entry.is_symlink():
        target = entry.resolve()
        check(target.parent == SKILLS.resolve(), f".agents/skills/{entry.name} links into .claude/skills/",
              str(target))

# A hyphenated name in backticks, on a line about skills, is a skill name. Each must exist.
missing = set()
for doc in [ROOT / "AGENTS.md", ROOT / "docs/AGENT-RULES.md", ROOT / "GEMINI.md", *sorted((ROOT / "docs/path").glob("*.md")),
            *sorted((ROOT / "docs/platforms").glob("*.md"))]:
    text = doc.read_text()
    lines = text.splitlines()
    for i, line in enumerate(lines):
        window = " ".join(lines[max(0, i - 1): i + 2]).lower()
        if "skill" not in window:
            continue
        for m in re.finditer(r"`([a-z0-9]+(?:-[a-z0-9]+)+)`", line):
            name = m.group(1)
            if name not in plugin_names and not (SKILLS / name).is_dir() and not (agents_skills / name).is_dir():
                missing.add((str(doc.relative_to(ROOT)), name))
check(not missing, "every skill named in AGENTS.md, docs/AGENT-RULES.md, GEMINI.md, docs/path, and docs/platforms exists",
      ", ".join(f"{d}: {n}" for d, n in sorted(missing)))

print(f"\n{'FAIL' if fails else 'PASS'}: {len(fails)} failure(s)")
sys.exit(1 if fails else 0)
