@AGENTS.md

## Claude Code

The project instructions live in `AGENTS.md`, imported above, so every
agent reads the same file. Edit `AGENTS.md`, not this one. Only notes
that apply to Claude Code alone belong here.

- **Skills** come from the plugins registered in `.claude/settings.json`
  (`universal-app-skills` and `swift-ios-skills`), named `plugin:skill`,
  such as `app-method:learning-orientation-design`. Claude Code loads them
  on its own; invoke one by name when its trigger in the AGENTS.md table
  matches. The catalog is `.claude/skills/README.md`. The template
  repository holds the skill files for other tools.
- **Auto memory** is the memory ratchet's home:
  `~/.claude/projects/<repo>/memory/`, with `MEMORY.md` as its index.
  Save corrections and confirmed choices there with a `**Why:**` line.
- **Session start**: `.claude/hooks/session-start.sh` prints the
  Current State section of `SCRATCHPAD.md` at launch.
- **Verifying a picture**: render to PNG and `Read` it before you call
  a visual change done.
