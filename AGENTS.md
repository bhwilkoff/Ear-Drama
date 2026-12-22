# Ear Drama: Agent Project Context

Read `docs/AGENT-RULES.md` before you change anything: it is the method every app shares, and it is edited only in the template. Claude Code and Gemini CLI load it with this file; other agents must open it. This file holds only what is true of Ear Drama.

## Why we build

Every feature in this app is built in service of human learning and
growth, not to replace thinking, but to deepen it. At each decision
point, ask: does this design invite the user to engage more fully,
think more critically, or connect more meaningfully? If a feature
makes a person more passive, reconsider it. If it opens a door to
curiosity or collaboration, prioritize it. The goal is never a slick
product. It is a tool that makes someone more human.

Built from the template for **human-shaped software**: it takes the
mechanical work off people's hands and leaves them the learning. Three
people learn here: the one who uses the app, the owner as builder
(deciding, judging and using stay theirs), and the owner as student of the
method.

## What this app does

**Ear Drama** (eardrama.org, `app.eardrama`) turns the Internet Archive's
radio drama and old-time radio into a place to listen: series and episodes
with dates, casts, networks, and sponsors, a Radio tab that rebuilds a real
broadcast evening, a player built for bedtime and the car, and radio plays
people record together. Free, no ads; signing in is optional (Decision 057).
It is Archive Watch's sister app on the same source, and its
research starts at `docs/research/RESEARCH.md`; the catalog pipeline and its
own decision log are in `catalog/`.

## Platforms

Five core platforms, one feature set: web, iOS/iPadOS, macOS, Apple TV
(tvOS), and Android. Optional: Windows (`windows/`), smart-TV web (webOS,
Tizen, and Cast, via `tv.js` and `tv.css`), Android TV and Fire TV (the same
Android app), and Roku. Read the page before touching that platform: `web.md`, `apple.md`,
`android.md`, `windows.md`, and `tv.md` in `docs/platforms/`, then
`docs/TV-PLATFORMS.md`, `docs/TVOS-PLAYBOOK.md`, or
`docs/windows/WINDOWS-PLAYBOOK.md`.

## This app's facts

- **Design docs, binding:** `docs/WEB-DESIGN.md`, `docs/iOS-DESIGN.md`,
  `docs/macOS-DESIGN.md`, `docs/tvOS-DESIGN.md`, `docs/ANDROID-DESIGN.md`,
  `docs/PLAYS-DESIGN.md`, `docs/RADIOS-DESIGN.md`.
- **Batch agents** also read `docs/AGENT-BRIEF.md`.
- **Look:** `design-tokens.json`, then `node tools/design_tokens.mjs`
  writes every platform's tokens and `node tools/test_design_tokens.mjs`
  checks them. Look at every platform, light and dark.
- **Version:** `AppVersion.xcconfig` (`tools/test_version_contract.py`).
- **Shipping:** `docs/CLOUD-SUBMISSION.md` builds in the cloud;
  `docs/APPLE-SUBMISSION-CLI.md` submits.
- **Playback:** `docs/MEDIA-PLAYBACK.md`.

## Rules true only here

- **The catalog** (owner; DECISIONS 055 and `catalog/DECISIONS.md`):
  unclaimed recordings are kept and removed on request, never called public
  domain; no paid license; an image is used unless its record marks a
  restriction (owner 2026-11-21); a synthetic voice is a live stand-in only,
  never stored. *Check: `catalog/tests/test_audio_rights.py`.*
- **Raw upload text never shows.** A title may be composed from the record's
  data, never invented (owner 2026-10-31). *No check yet.*

## Current state

`SCRATCHPAD.md`: active milestone and open questions. `DECISIONS.md`:
architecture decisions. `PARITY.md`: what exists on which platform.
This file stays under 8,000 bytes and repeats nothing from `docs/AGENT-RULES.md` (`tools/test_agent_rules.py`).
