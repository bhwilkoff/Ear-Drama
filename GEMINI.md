@./AGENTS.md
@./docs/AGENT-RULES.md

## Gemini

This app's facts live in `AGENTS.md` and the shared method in
`docs/AGENT-RULES.md`, both imported above, so every agent reads the same
files. Edit those, not this one. Only notes that apply to Google's agents
alone belong here. The research behind
them is `docs/research/gemini-and-other-agents.md`.

- **Loading.** Gemini CLI reads this file and expands the imports at the
  top. Antigravity reads `AGENTS.md` and this file on its own, but not
  `docs/AGENT-RULES.md`: open it at the start of a session. Each platform's rules live in
  `docs/platforms/`. Read
  that page before you touch the platform, because it does not load on
  its own.
- **Trust.** Gemini CLI loads neither this file nor the skills until the
  person trusts the folder. If you were started without these
  instructions, say so and ask them to trust it.
- **Skills** come from Claude plugins in this app. For Gemini CLI, the
  template repository holds every skill file; `.agents/skills/template-skills`
  says how to find and load the right one.
- **Memory.** "What to write down" in `docs/AGENT-RULES.md` applies. A rule for the
  whole project goes in `AGENTS.md` under "Rules true only here", never
  in this file. A personal correction goes in your private project
  memory, each with a "Why" line.
