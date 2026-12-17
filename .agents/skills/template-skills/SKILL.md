---
name: template-skills
description: "Use at the start of any task in this repository, and whenever a row in the AGENTS.md \"How we build\" table matches what you are about to do. Claude Code loads this app's skills from plugins; other agents read the SKILL.md folders in the template repository. This skill is the pointer: it says how to find and load the right one."
---

# Where the skills live

In Claude Code, this app's skills come from plugins registered in
`.claude/settings.json`, named `plugin:skill`. For every other agent, the
skill files are in the template repository,
`github.com/bhwilkoff/UniversalAppTemplate`, under `.claude/skills/<name>/`.

1. Read the "How we build" table in `AGENTS.md`. Each row names the
   skill to use for a situation.
2. Open `.claude/skills/<skill-name>/SKILL.md` in the template (or in this
   repository when the folder is here) and follow it as you would any
   skill. Read its `references/` files when it points to them.
3. When no row matches, scan `.claude/skills/README.md`, the catalog.

Do not copy skills into this folder or into `.claude/skills/`; the
plugins are the source in this app.
