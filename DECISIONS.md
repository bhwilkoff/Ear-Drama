# Ear Drama — Architecture & Technology Decisions

Entries capture the *why* behind choices — not the *what* (the code
already shows that). Each entry should answer: **"what would the next
developer get wrong if they didn't know this?"** Lead with the rule,
follow with `**Why:**` and `**How to apply:**`. Append-only.

When a decision affects people and not just code, add one line:
**Who was in the room, who gains, who pays:** (who took part in the
decision, who benefits, and who bears the cost, in money, effort, or
something lost).

Invoke the `architectural-decision-log` skill when adding a new entry.

---

## Index

Entries 001-045 are in `docs/decisions/DECISIONS-001-045.md`, 046-065 in `docs/decisions/DECISIONS-046-065.md` and 066-089 in `docs/decisions/DECISIONS-066-089.md`, verbatim; 090 onward are below in full.

- 001: Vanilla HTML/CSS/JS for Web (archived)
- 002: Xcode Project at Repository Root (archived)
- 003: Shared Apple Version Config via xcconfig (archived)
- 004: SwiftUI + @Observable + SwiftData (Apple) — iOS 26 / tvOS 26 baseline (archived)
- 005: Cross-Platform Feature Parity (archived)
- 006: Kotlin + Jetpack Compose for Android (NOT KMP / CMP / Flutter / RN) (archived)
- 007: Material 3 + M3 Expressive; brand theme default, dynamic color opt-in (archived)
- 008: Android: Compose-only, no XML / AppCompat / ActionBar (archived)
- 009: Android: edge-to-edge + predictive back are non-negotiable (archived)
- 010: Universal Links / App Links: `/.well-known/` is the contract (archived)
- 011: Refresh JWT before every Worker / Storage / Edge Function call (archived)
- 012: Brand vs Semantic color split is binding on all platforms (archived)
- 013: One universal Apple target serves iPhone, iPad, and Apple TV (archived)
- 014: The platform set is a decision, not a default (archived)
- 015: Per-ecosystem sync on the user's OWN cloud; no backend to run (archived)
- 016: Shared data plane: published once, every client a consumer (archived)
- 017: tvOS persistence: Caches + App Group only (archived)
- 018: Debug/state env hooks ship in the app, as production no-ops (archived)
- 019: macOS joins the universal Apple target (amends 013) (archived)
- 020: Default Apple submission is a cloud build on a GitHub runner (archived)
- 021: Android publishes to Play via the Developer API from the CLI (archived)
- 022: Player title/metadata uses each platform's native chrome hook (archived)
- 023: Cross-platform multiplayer rides a transport seam; the protocol + arbiter live in Core (archived)
- 024: Online play is per-ecosystem native + a neutral backend; bot-first with honest labels (archived)
- 025: Cross-platform-identical values use order-independent hash-rank + golden-parity tests (archived)
- 026: Persist per-event detail, not just aggregates (archived)
- 027: Cloud Apple builds self-revoke stale auto-created Development certs (archived)
- 028: Smart TVs are two builds plus two zero-app routes, never six apps (archived)
- 029: Windows is an optional first-class platform, and CI is the Windows machine (archived)
- 030: The CI fleet runs on the split-lock / budget / guard / sweeper / auditor doctrine (archived)
- 031: A red X is reserved for broken (archived)
- 032: The agent is never the tester: changes ship on external observation (archived)
- 033: DECISIONS.md stays context-sized: index + recent entries; archives are verbatim (archived)
- 034: Markers carry their source, their timestamp, and their evidence (archived)
- 035: Account deletion is a launch requirement, and the anonymous account is an account (archived)
- 036: Bundled content is queried, never loaded: RAM is a shipping constraint (archived)
- 037: A generator's output is not the shipped artifact; re-running one must be additive (archived)
- 038: Randomness lives outside the selection pipeline (archived)
- 039: Store billing APIs disagree in shape; port the intent, never the code (archived)
- 040: Local persistence must never block launch: open in do/catch, fall back to in-memory (archived)
- 041: When the native project can't live at the repo root, a root workspace shim satisfies the CI host (archived)
- 042: Platform-free logic gets a sidecar SPM package so `swift test` runs without a simulator (archived)
- 043: Algorithmic surfaces honor the user's own moderation and explain every ranked item (archived)
- 044: Every user-visible affordance must control something real (archived)
- 045: Feature gating: keep the code, gate the single UI entry point (archived)
- 046: One canonical ID and one canonical asset per entity (archived)
- 047: Two backend postures: sync islands OR the hosted split — choose in M0 (archived)
- 048: Next-OS APIs are adopted additively behind BOTH a runtime and a compile-time gate (archived)
- 049: Marketplace-adjacent features never touch money (archived)
- 050: Market data is provenance-honest, and the sold history is generated, not bought (archived)
- 051: Every third-party data dependency is presumed revocable (archived)
- 052: User-facing vocabulary is a render-layer contract over frozen schema names (archived)
- 053: The look has one source, and every platform's tokens are generated from it (archived)
- 054: Ear Drama is its own app and repository, `app.eardrama`, at eardrama.org (archived)
- 055: The catalog's rules are the owner's, carried from Archive Watch and the research (archived)
- 056: Version 1.0 is the core five, with every other platform as a stub (archived)
- 057: Signing in is optional; it syncs, and it is required to make plays with others (archived)
- 058: Listening features in 1.0: Radio evenings, Listen Together, transcripts (archived)
- 059: Shared plays in 1.0: pass the phone and invite links, radio and stage scripts, CC0 (archived)
- 060: The look: the ring microphone, Big Shoulders and Public Sans, new genre hues (archived)
- 061: Playback loudness targets -21 LUFS, reached by cutting (superseded by 067 and 069) (archived)
- 062: One set of player numbers on every platform (archived)
- 063: Sign-in is verified at the Worker, which issues its own session; sync is last-write-wins per row (archived)
- 064: The palette is On Air (archived)
- 065: Listen Together rooms need no account; the host is a member and hands off (archived)
- 066: Shared plays live on the Worker, invite-only, with take audio in R2 behind the owner's switch (archived; the relay amended by 098)
- 067: The owner's rulings of 2026-10-23 on plays, Radio, playback, and the shell (archived; C7 amended by 098)
- 068: Sections are actions, as in Archive Watch; Stations; any script can become an ear drama (archived)
- 069: A show's picture is a served portrait of its star, else its typographic card (archived)
- 070: Volume is leveled by each platform's own dynamics processor, at one set of numbers (archived)
- 071: Downloads are a whole run in the apps, asked first; the web downloads nothing (archived)
- 072: Invite-only takes need an account, not the CC0 consent; the consent screen and Publish wait for the owner's words (answered 2026-10-29) (archived)
- 073: One archive.org item per production, one file per line, named so a retry can only overwrite (archived)
- 074: Take-down notices: a complete notice removes on its own, and nobody's details are public (archived)
- 075: Five sections with Record among them; Home opens on what is on the air (answered 2026-11-14) (archived)
- 076: A script reader of its own, pages first; the studio lives inside it; Kokoro for downloadable voices (answered 2026-11-14) (archived)
- 077: Audio starts without reading the whole file; Play on the loaded episode resumes it (archived)
- 078: Kokoro voices: phonemes built in the catalog; apps first; the web on WebGPU only (answered 2026-11-15) (archived)
- 079: A first take needs no account; empty productions stay out of sight; Today's scene everywhere (answered 2026-11-15) (archived; amended by 099)
- 080: At regular width Now Playing stands beside what plays next; closing the Duo never stops a take (answered 2026-11-16) (archived)
- 081: Drawn label art for everything without a picture, and a Home that reads as one thing (owner 2026-11-19) (archived)
- 082: Reading together: read rooms, classes that own productions, takes that pass through (owner 2026-11-19) (archived)
- 083: Relay across time, and credit the maker (owner 2026-11-19, T6) (archived)
- 084: Student privacy: who recorded what is deleted on a schedule, the ear drama is kept, and the school decides (owner 2026-11-21) (archived; the age answer amended by 099)
- 085: The owner's routes take a GitHub OIDC token, not a stored one (owner 2026-11-22) (archived)
- 086: Voice defaults live in Library > Voices (no Settings page); Kokoro leads them where it can run; a play's cast only overrides (owner 2026-11-22) (archived)
- 087: Library is two sides, Listening and Making, over one foot; an empty section is absent (owner 2026-11-23) (archived)
- 088: Any script can be recorded, with your own casting (owner 2026-11-24) (archived)
- 089: Home has no doors (owner 2026-11-25) (archived)
- 090: The store download carries no voice model; better voices are offered once at first launch and once at first use (owner 2026-11-26)
- 091: Sound cues are placed against lines and ducked by a computed envelope, one algorithm per stack (B32 K2, 2026-11-26)
- 092: Browse and Search are one section, Search: the field over Browse's filters (owner 2026-11-28)
- 093: Period radios on Now Playing: off by default, matched to the air year, every knob a real verb, nothing added to the audio (owner 2026-11-28)
- 094: Radio mode is full screen with chrome that fades; the dial is printed in period type; the radios are path-traced renders published once as layers (owner 2026-11-29)
- 095: Workers deploy with one Keychain Cloudflare token (tools/cf.sh), never wrangler login (owner 2026-11-30)
- 096: One contact address and one set of listing URLs, on the app's own domain (owner 2026-12-18)
- 097: One microphone check a session; without headphones no cue is played (owner 2026-12-18)
- 098: Parts are held, not locked: any part is put down and picked up, devices record in parallel, and a part is done by itself (owner 2026-12-18)
- 099: A class's work never counts toward the account limit; the age answer and the listening belong to the person, not the device (owner 2026-12-18; amends 079 and 084)
- 100: A complete play says Recorded and leads with Play, Share and Save a copy; the file is an M4A with the play's name (owner 2026-12-18)

---

## 090: The store download carries no voice model; better voices are offered once at first launch and once at first use (owner 2026-11-26)

**Rule**: no voice model enters any app bundle or Android's base module (`tools/test_no_model_in_bundle.py`, with a negative control). Better voices are offered in one skippable sheet at first launch, and, if skipped, once more the first time a script is opened to read, cast or record; never after that and never once a download began. The sheet is Library > Voices' own download control, shown only where that download is offered now (PLAYS-DESIGN §2.8 rule 13).

**Why**: the owner, 2026-11-26: *"Can we also ensure that the app download remains small, but that we start working on a onboarding for the app that allows for people to download the better quality voices for their chosen device?"* The research (`docs/research/design/B33-voices-download-research.md`) found no model in any build today, so the risk is an accidental bundle (532 MB on Apple), which only a check catches. The robotic voice is felt at the first read, cast or record; a person who skipped at launch was not yet there, so the second offer waits for that moment, and a third would be nagging.

**How to apply**:
- Reuse the platform's Voices control and download machinery; never a second download path or wording.
- One record per device (0, 1, 2), never synced; a door that forces the sheet reads and writes nothing.
- CI prints the AAB's size per module (`tools/bundle_report.py` from `play-release.yml`). The App Store workflows are never edited (held as malicious, 2026-11-09), so the IPA's size is not printed in CI: App Store Connect shows it per build (a known gap).

**Who was in the room, who gains, who pays:** the owner asked; a new person learns at once that better voices exist, what they cost in space, and that the choice is theirs; the cost is one sheet at first launch for everyone whose device can run them.

## 091: Sound cues are placed against lines and ducked by a computed envelope, one algorithm per stack (B32 K2, 2026-11-26)

**Rule**: a production's sound lives in an optional `sound` block of `production.json` (`v: 1`; slots on lines, each sound Before, Under, After or Bed, with Start, level, fades, loop, Until and its own duck). The timeline places voice takes as before, then Before and After cues in the gap (they move later lines), then Under and Bed cues (they move nothing). The duck is computed from where voice takes sit (speech and direction takes; a Sound-line take is not voice): voice intervals under 1 s apart merge, each sound's gain falls in dB over 120 ms before a voice and rises over 600 ms after it, to −6 dB for effects and −12 dB for music and beds unless the cue says otherwise (0 is Off); fades multiply it. A mix with sound renders twice so one scalar holds its sample peak at −1 dBFS. One function per language (`js/plays-core.js`, `apple/Core/Plays/MixSound.swift` + `MixTimeline.swift`, Android `plays/MixSound.kt` + `MixTimeline.kt`), held to `catalog/tests/golden/mix_sound.json` (made by `tools/mix_sound_golden.mjs` from the JS) to 1 LSB at 16 bit; mutants on every stack (`tools/sound_mutants.mjs` on the web).

**Why**: the owner, 2026-11-26: *"You should be able to duck the sound effects and foley work under the voices and/or add your own custom sounds. Ideally, I'd like to be able to background music and use public domain audio clips and music for all of it."* A detector that listens for voices would duck differently on each device and in each export, and would guess; the take's start and end are known, so the duck is a rule a person can read ("Under voices −6 dB") and every stack computes the same samples. Before and After cues add their length to the gap between lines, which is why a knock before a line lets a bed rise in the pause while Under and Bed cues never do (B32 §3.3, §4.2). Placement relative to lines keeps the studio's grammar: a longer re-take ripples every cue after it.

**How to apply**:
- There was no production schema version to bump: the block carries its own `v`. An absent block (every record made before 2026-11-26) reads as no sound, re-encodes unchanged, keeps its timeline byte for byte and keeps its fingerprint, so no finished mix goes stale. A block with a newer `v` is refused (`soundVersion`), never guessed.
- The fingerprint a mix is made from includes the block once it places a sound: moving a cue makes the mix stale.
- A performed cue (the Sound part knocking on the table, round 3: a take like any line) is referenced by the slot's `src.take`, never by `chosen`, and is kept as if chosen: Delete unused takes and deleting a take leave it.
- A pack or own sound the device lacks fails the timeline as `missingSounds` naming each one; only an explicit "without them" leaves them out, and that mix is never recorded as current. Own sounds' files are never synced or published; the block travels with the record and in Export my data (`takes[].sound`). Shared productions merge takes and `chosen` only, so the director's block stays on the director's device; publishing it is batch P (`sound.json`).
- The defaults are UNVERIFIED until the listening pass B32 §4.2 item 3 names. Changing one means changing `SOUND_DEFAULTS` on three stacks and regenerating the golden the same day.
- Not in K2: `castParts` always listing Sound (it would show a part with no board behind it; it ships with the board, W/A/D), the pack (K1), the listen plan's live cues, and any UI.

**Who was in the room, who gains, who pays:** the owner asked; whoever holds the Sound part gains a mix that behaves the same in the studio, the export and a published play; the cost is three ports of one function and a golden to keep in step.

## 092: Browse and Search are one section, Search: the field over Browse's filters (owner 2026-11-28)

**Rule**: the sections are **Home · Search · Record · Library** (four; a TV has no Record). Search is one page: the field, then Browse's scope bar (Shows | Voices | Ear dramas), then Browse's filters (Genre, Decade, Network, Has a script, Sort). With the field empty it is Browse as it was: every show, faceted, Popular first. With words in the field it is the search results, and the filters narrow them: Series by the series' genre, network, decade and script; episodes by their series' genre, network and script and by their own air date's decade. A section a filter cannot describe (People, Plays, Characters, Lines, Your scripts) leaves while any filter is set and returns when the filters are cleared. Facet counts are computed against the query's matches as well as the other facets, so no offered choice yields nothing. Sort orders the Series section. The query and the filters live in one address (`?view=search&q=&genre=&decade=&network=&script=1&sort=`); `?view=browse…` and the app link `browse` open the same page with the same filters. Record keeps its own play finder (search plus Voices, Length, Form, Era); Search still finds plays by title, character and spoken line. CarPlay and Android Auto keep their own car tabs.

**Why**: the owner, 2026-11-28: *"Can we combine the search and browse functionalities? It seems strange to have all of the filters without the ability to search and it seems strange to search without the ability to filter. I don't know that we need two different surfaces/pages at all."* Both pages read the same series index and the same projection; two tabs made a person choose between finding by facet and finding by word before they knew which would work. Apple Podcasts, Apple Music and Spotify put their browse lists inside the Search tab, and the owner chose the name Search over Browse and Find so iOS 26's separate search tab (`Tab(role: .search)`) and Android's always-drawn search bar keep the field one tap away. They chose to keep plays in Record, which is the making verb, over a fourth scope here.

**How to apply**: the binding design docs' tab and Browse/Search rules change first (WEB-DESIGN §3.1, §4.1, §4.3, §4.6; iOS, macOS, tvOS, Android design docs), then PARITY.md (the Shell, Browse and Search rows), then the build on every platform. Replaces Decision 075's five sections and Browse as a section; 075's Home, Record and "Record this" rules stand. A genre link on a series page opens Search with that genre set. `tools/app_config.py`'s anchors and any UI test that taps a Browse tab change with the ports.

**Who was in the room, who gains, who pays:** the owner asked; a listener gains one place that answers both "what is there" and "where is that"; the cost is one fewer tab for discovering by facet (the filters now sit under a field), and a port on every platform.

## 093: Period radios on Now Playing: off by default, matched to the air year, every knob a real verb, nothing added to the audio (owner 2026-11-28)

**Rule**: Now Playing can show a period radio in place of its picture window, **off by default**, chosen in one Radio menu in Now Playing's options (Off, Match the air date, a radio by name) and in one row of Library's foot after Voices; kept on the device, never synced. When on, the episode's **air year picks the radio** from one pairing table in `design-radios.json`; the person may pin one; an undated item, a play or an ear drama gets the radio last shown, else the fallback, **never an invented era**. Every drawn control does **one verb the player already has** (power click = play/pause, volume where the app can set it and a read-only follow where it cannot, tuning = seek on a dial of the item's own minutes or change station on a dial of our station names, band switch, tone = Level volume, push buttons = Tonight and the genre stations, magic eye = buffer health, the clock radio's sleep knob = the sleep timer), or it is drawn as trim. **Nothing is added to the audio**: no hum, static, tuning noise or warm-up delay. No maker names, logos, model numbers, call letters or frequencies are drawn. The standard transport stays under the radio, and the lock screen, Control Center, widgets, Top Shelf, CarPlay and Android Auto keep the episode's picture. The art is one data file of layered vector specs plus three generated texture tiles, bundled in the apps and fetched on first use on the web; a pure `pairRadio`/`radioSpec` per stack (JS, Swift, Kotlin) held to `catalog/tests/golden/radio_spec.json`; drawing native (SVG, SwiftUI `Canvas`, Compose `Canvas`). `docs/RADIOS-DESIGN.md` is the binding feature doc.

**Why**: the owner, 2026-11-28: *"I'd like to upgrade the now playing screen to allow for an optional view that gives you a set fully anachronistic and realistic looking old radios that function with skeuomorphic features. You will need to fully research period era radio designs and the ability to build those designs into the now playing view, but only if you enable them."* The research (`docs/research/design/R5-period-radios.md`) found the failure mode of skeuomorphic players: Apple's 2012 Podcasts reel-to-reel was forced on everyone and replaced the standard control, and it was removed within a year; fake warm-ups, static and dials that mean nothing are what annoy in retro radio apps. A radio paired to the air year shows how people of that year listened, which a picture cannot; without the pairing it is decoration, so pairing is the default. A knob that turns and does nothing teaches a falsehood, and a hum mixed into the program harms listeners who are hard of hearing, so the rule is one real verb per control and the audio untouched. Generic archetypes rather than famous models because several period radio names are live trademarks on retro reproductions, and a close copy of a famous shape is where trade-dress claims are plausible (R5 §2.1). One data file and a pure spec on three stacks is Decision 081's pattern for the label, already proven.

Recommendations taken by the main session on 2026-11-28, each one the owner may revise: off by default with the switch in both places; match the air date with a pin; "realistic" as the sets survive today, gently aged (slight amber on light plastics, worn veneer edges), restrained, not grungy; nothing added to the audio; four radios first (cathedral, tombstone with eye, push-button console, postwar clock radio), the battery set, the streamline tabletop and the transistor portable after, to seven; bundled in the apps; on TVs not the default, and when on, the Now Playing picture at ten-foot size with D-pad control. Decided in the design doc, also revisable: the Mac's radio is its own window (it has no Now Playing sheet); "the last pick" is the radio last shown on this device; listening live holds one radio for the session; the console has six push buttons (Dial, Tonight, four genre stations); until the tabletop is drawn its years go to the console and the console is the fallback; no caption under the radio (the year is in its accessibility label).

**How to apply**:
- `docs/RADIOS-DESIGN.md` first; each platform design doc's player section points to it (WEB-DESIGN §5.11, iOS-DESIGN §5.10, macOS-DESIGN §5.9, tvOS-DESIGN §5.6, ANDROID-DESIGN §5.5).
- Build web first, one radio end to end, then the four (R3a, R3b), then Apple (R4), Android (R5), then the other three and polish (R6), each with the evidence RADIOS-DESIGN §11 names. Devices only, muted.
- A change to a pairing row or a number in `design-radios.json` changes the golden the same day on all three stacks, with the negative controls seen to fail.
- The honesty list (RADIOS-DESIGN §4.1) is held by `tools/test_radios_data.mjs` (no text field in the art, the path grammar, budgets), `tools/test_radio_honesty.py` (no audio API in radio code; no radio in media-session, CarPlay, Android Auto or Top Shelf files) and the goldens.
- A radio is never drawn under 240 pt tall; the picture returns. Radio colors are content colors of a drawn object, never UI chrome (Decision 012).
- A new radio or a new control kind is a change to RADIOS-DESIGN first.

**Who was in the room, who gains, who pays:** the owner asked and the main session took the research's recommendations, leaving each open to the owner; listeners who turn it on gain a sense of how a show's own audience heard it, and knobs that do real things; listeners who never turn it on lose nothing. Museums and collectors whose records the research read are cited, never copied, and makers whose names are still trademarks are not drawn. The cost is seven drawn objects and a spec function kept identical on three stacks, a 300 KB data budget, and a Now Playing with one more option.

**Amended 2026-11-29 (R7a; Decision 094).** The owner, about a frame of the clock radio on the open Duo: *"The modern buttons and features should fade away when you have turned on the Radio mode ... It should be full screen for whatever screen you are using ... Text on top of an old radio doesn't make sense if it isn't integrated into the design ... The controls are extremely crowded on this view ... I'd like these to look like perfect replicas, onto-realistic and well-worn works of art."* Three parts of this rule are replaced by Decision 094: "The standard transport stays under the radio" (radio mode fades it and a tap returns it); "The art is one data file of layered vector specs plus three generated texture tiles ... drawing native" (the art is path-traced renders published as layered sprites; only the scale and needle are drawn natively); and the dial's words, still never a maker, call letters or a frequency, are now printed in the dial's period type. Everything else here holds: off by default, the pairing, one real verb per control, nothing added to the audio, the lock screen and the car keep the episode's picture, `radioSpec` and the goldens.

---

## 094: Radio mode is full screen with chrome that fades; the dial is printed in period type; the radios are path-traced renders published once as layers (owner 2026-11-29)

*Date: 2026-11-29*

**Rule**: With Radio on, Now Playing is **radio mode**: the radio fills the screen, whole and uncropped, on a dark surround; the title, event line, scrubber, transport, options and system bars fade after 4 s idle and return on a tap off the set, a pointer move, a key or a remote press; they never fade while assistive technology runs, focus is inside them, a menu is open, or the player is loading, in error, offline or following a host. The screen stays awake only while radio mode shows and audio plays. Exits are Close, the Radio menu's Off and each platform's own gesture. The **Radio** control leaves the options row for the top bar, and the options row is at most five equal icon slots (Speed with its value, Sleep, Level volume, Listen Together, AirPlay or Cast). The dial prints **only numerals (the item's minutes) or composed dial names in capitals**, in League Gothic (Jost on 1950s sets), multiplied into the rendered dial ground under the glass and lit with the lamp. The radios are **path-traced renders of original period forms**, modeled by `bpy` scripts with CC0 scans and authored wear, rendered in GitHub Actions (never on the owner's Mac), and published once as layered sprites at three widths that every client stacks; the knobs, needle and lamp stay live.

**Why**: the owner, 2026-11-29 (quoted in full in RADIOS-DESIGN's header): the mode should feel like "putting the radio up and watching/listening to it as if you were gathered around the radio", full screen on any screen; text floating on the dial "doesn't make sense if it isn't integrated"; the controls were "extremely crowded"; the sets still looked like "a vector drawing" when the owner wants "perfect replicas, onto-realistic and well-worn". Layered vectors had been pushed through R3b and R6 (bevels, crescents, figure and crazing tiles) and still read as drawn; photographic realism needs real light transport and real material scans. Photographs of surviving radios were weighed and refused: the CC0 ones cover three of the seven forms, nearly all show a maker's name, each is one famous model's trade dress (093's own reason for archetypes), they disagree in lens and light, and their knobs, needles and reflections are baked in so nothing can turn. Renders of our own forms keep the archetype honesty, give all seven one camera and light, and produce every live part as its own layer by construction. Rendering in CI keeps a resource-constrained Mac out of it and makes the art reproducible from code. Full screen reverses 093's "stays under the radio"; the Podcasts 2012 failure (R5 §4) was a skeuomorph forced on everyone that replaced the standard control, and radio mode is opt-in, hides rather than replaces, returns with one tap and never hides from assistive technology. Android names that last rule (`getRecommendedTimeoutMillis`: "some users may need extra time ... to activate assistive technology"); WCAG 2.2.1 treats a change after a set time as a time limit. A new decision rather than an amendment because the art's format changes from a data file every client draws to rendered assets every client stacks, which changes the data plane, the budgets, the checks and the build order.

**How to apply**:
- `docs/RADIOS-DESIGN.md` §2.6 (lettering), §2.9 (the rendered art), §4.2 (radio mode), §8.1 (the menu and the five-slot row), §9.2 (the checks that change) and §11 (R7b to R7f). Research: `docs/research/design/R7-radios-fullscreen-photoreal.md`.
- Art is built once, by `tools/radio_render/` in `.github/workflows/radio-render.yml`, and published; no client renders, edits or derives it. Never run Blender on the owner's Mac.
- A render ships only when its museum frame, read beside a CC0 museum photograph of its form, reads as a photograph of a real, used object; "still looks rendered" sends it back.
- No photograph of a real radio, no texture from one, no generated image, no letter baked into the art. CC0 scans only, by asset id in `materials.json` and `credits/`.
- `design-radios.json` keeps `numbers` (gaining `chromeIdleS`), `pairing`, `set`, `controls` and the scale geometry; `radioSpec` and its goldens are untouched except for that number and a `chromeHides` field.
- The five-slot options row is the player's on every platform, radio or not (iOS-DESIGN §5.3, WEB-DESIGN §6.4, ANDROID-DESIGN §5.3 as amended).

**Who was in the room, who gains, who pays:** the owner asked; R7a researched and proposed, and the main session reviews before any build. Listeners who turn Radio on gain a set that looks like the real thing and a screen given to listening; listeners using VoiceOver, TalkBack or a switch keep every control in place; listeners who never turn it on gain the uncrowded options row. Poly Haven's scan authors are credited by asset id. The cost is a render pipeline in CI, seven modeling scripts, a few megabytes of art per platform (bundled within B33 or fetched on first use), two OFL fonts, and a screen kept awake while it plays.

## 095: Workers deploy with one Keychain Cloudflare token (tools/cf.sh), never wrangler login (owner 2026-11-30)

*Date: 2026-11-30*

**Rule**: Deploy this repository's Worker with `tools/cf.sh wrangler deploy`, never `wrangler login`. The script hands wrangler the owner's one Cloudflare API token ("Claude Code deploys (humanshaped workers)": the Edit Cloudflare Workers template, the owner's account, All zones, no expiration), kept in the login Keychain as `cloudflare:CLOUDFLARE_API_TOKEN` and shared by every repository on the account. The token moves only through pipes: never echoed, on a command line, or in a file.

**Why**: wrangler's OAuth login expired on 2026-11-30, though its key was in the Keychain, and every deploy stopped at "You are not authenticated." The owner: "The whole reason why we were using the keychain version of the Wrangler login was so that this wouldn't happen again ... I don't wanna have to keep doing this"; then "Can all of my repositories use that token easily?" and "Yes, please do that." Also: "I definitely don't mess around in the creation of workers ... you need to be responsible for creating and deploying workers."

**How to apply**:
- `tools/cf.sh check` says whether the token is active, never showing it; `tools/cf.sh wrangler <command>` runs any wrangler command with it, in the Worker folder (`--dir` for another).
- Agents create and deploy Workers themselves; the owner is never asked to log in or to create a Worker.
- The token covers Workers, not D1: the owner's takedown commands still read D1 through their own wrangler login.
- A new computer: create the token as above, copy it with Cloudflare's own Copy button, then `pbpaste | tools/cf.sh store && pbcopy < /dev/null`.
- Revoking the token stops deploys in every repository at once. A brand-new token can be refused (code 10500) for about a minute.
- Source: UniversalAppTemplate's `tools/cf.sh` and its `secrets-without-bookkeeping` skill (one-time steps).

## 096: One contact address and one set of listing URLs, on the app's own domain (owner 2026-12-18)

*Date: 2026-12-18*

**Rule**: Every current contact detail for Ear Drama is one of four values: the address `support@eardrama.org`, the support URL `https://eardrama.org/support/`, the privacy policy URL `https://eardrama.org/privacy/`, and the website `https://eardrama.org`. That covers the website, the apps, the store listings and the tools that set them, and the User-Agent contact of any tool that still runs. A personal address appears nowhere a person or a store would read it as the way to reach the app.

**Why**: the owner, 2026-12-18: "We are trying to get everything synced up across all of our apps. Why wouldn't we change the app submissions and the other documentation to match our unified approach?" The website moved to the one address on 2026-12-17, while `tools/asc_listing.py` still sent the credits page as the App Store support URL and a personal address as the App Review contact, so the next listing push would have undone it.

**How to apply**:
- The App Store values live in `tools/asc_listing.py` (`SUPPORT_URL`, `PRIVACY_URL`, `MARKETING_URL`, `CONTACT`). Change them there, never in App Store Connect by hand.
- The live App Store versions (1.2.9 on iPhone and Mac, 1.2.8 on Apple TV) were read on 2026-12-18 and none was editable, so the support URL and the App Review contact change with the next release, when `asc_listing.py` runs on the new version. The privacy policy URL and the marketing URL already matched.
- Google Play's contact email and website were empty and were set through the API on 2026-12-18. Play's privacy policy URL is set only in Play Console (App content), not by the API.
- Records stay as written: session and loop logs, dated decisions, evidence already sent to App Review, outreach already sent, research notes and drafts under `docs/research/`, any line naming which Google or Apple account owns something, and fetched data.

## 097: One microphone check a session; without headphones no cue is played (owner 2026-12-18)

*Date: 2026-12-18*

**Rule**: the first press in an app run (a page load on the web) that would open the microphone shows one microphone check: the input's name, a moving level meter, and the way on. The room's floor is measured during that check from its quietest fifth and kept as a number in memory; no room tone file is written. Apple and Android read the audio route; the web asks once, **Headphones on** or **No headphones**. Without headphones no cue sounds while a microphone is open or about to open, in any mode: the cue line is lit on the page and the take is `capture: "room"`. The check returns only for a new session, a changed input, a permission regained, or the **Microphone** row. Binding text: PLAYS-DESIGN §4.3. Supersedes PLAYS-DESIGN §4.3 as written 2026-10-22 ("Headphones are asked for before every recording session"), Apple's and Android's echo-cancelled recording with the cue played aloud, and the web's "Refused" without headphones.

**Why**: the owner, 2026-12-18, chose "Mic check once (Recommended)" when asked: "every recording session starts with a required 'My headphones are on' box plus 5 seconds of room sound. A class with no headphones can only tick a box that is untrue." The audit (M8; W14, A16, A20, A39) found the gate and the five seconds repeating at every entry to the studio, dozens of times in a 45-minute period, and research 11 (E4, E31, classroom constraint 3) found that classrooms have no headphones and that people expect to see the microphone work before a take counts. The gate existed to keep the device voice out of the microphone (§5); playing nothing does that with certainty, where echo cancellation did it "device by device" and the web's checkbox did not do it at all.

**How to apply**:
- Nobody adds a per-production, per-part or per-entry gate again. A new surface that opens the microphone (a new recorder, a sound tool) uses the one `MicCheck` and its floor.
- Without headphones, never play anything while a microphone is open. With the microphone closed (With cue, Listen from here, Listen through) the speaker is fine.
- `capture` keeps its three values (`direct`, `aec`, `room`); the Worker validates them, so a fourth would be refused by every deployed Worker. `aec` stays readable on old takes and is still written by the web with headphones on.
- `roomFloor` is one function per language with a golden file; a platform that measures the floor another way will end lines at different moments.
- The bleed check still runs whenever a cue played, because the web's headphones answer is a person's word, not a measurement.

**Who was in the room, who gains, who pays:** the owner chose from two options with the audit's findings; classes without headphones and anyone retaking one line gain; a performer without headphones loses hearing the scene partner while recording, and reads the cue instead.

## 098: Parts are held, not locked: any part is put down and picked up, devices record in parallel, and a part is done by itself (owner 2026-12-18)

*Date: 2026-12-18*

**Rule**: one microphone is open at a time on a device, and that is the only thing one part ever refuses another. The four stored part states keep their strings (`open`, `recording`, `done`, `silent`), so no record and no D1 row changes shape. `recording` now means held and unfinished; any open part may be taken whatever else is held; its holder (or a shared production's director) puts it down and it is open again with every take kept; `settle` alone writes `done`, the moment a held part's last line has a usable take, and takes it back if a line goes missing. "Done with this part", "Open part", "Upload N takes" and the Worker's `another_part_is_recording` refusal are retired; in a shared production takes send themselves and the Worker marks `done` with the take that fills the last line. Binding text: PLAYS-DESIGN §2.13 (states, moves, buttons), §2.15 (words), §11.2, §11.7 rules 3 to 5, §12.4. Amends Decision 067's C7 ("nothing is claimed while a part records") and Decision 066's relay; C7's "any order, the largest suggested, never forced" and C6 stand.

**Why**: the owner, 2026-12-18, chose "Parallel, put down any time (Recommended)" when asked: "taking one part currently locks every other part of the production until all of its lines are recorded, with no way to put it down; friends in different places must record one after another." The rule had been written about the one microphone ("one part records at a time on one device, because there is one microphone") and was built as a lock on the whole production, on the device and on the Worker. The audit traced six findings to it (M4, M6, M11: a wrong tap that could only be undone by recording every line or deleting the production; an invitation that offered nothing while one friend was mid-part; Record in the reader silently making a second production; two Done buttons with a manual Upload between them). Class productions had already dropped the lock (Decision 082: "assigned parts record at once"), and every remote recorder researched (Riverside, Zencastr, Soundtrap) records each person's track at once.

**How to apply**:
- Never add a rule that reads another part's state to decide what this part may do. The one exception is the device's own open microphone.
- Never add a stored state or rename one: iOS and Mac 1.2.9, tvOS 1.2.8 and the Play build decode exactly these four, and the Worker's `CHECK` constraint allows exactly three rows.
- `done` is computed. Code that wants to finish a part adds the missing take; code that wants to reopen one records a new take. The Worker keeps `done` and `reopen` as routes only for app versions that still send them.
- The Worker ships first (it only relaxes refusals and adds a write old clients already understand), then the clients in any order: an old client beside a new one sees several held parts and still works. `docs/audit/2026-12/BUILD-LEDGER.md` has the route-by-route table.
- The four implementations share `catalog/tests/golden/part_states.json`, with the mutant "refuse a claim while another part records" that must fail on each.

**Who was in the room, who gains, who pays:** the owner chose from two options; a class passing one iPad, a person who tapped the wrong part, and friends in different towns gain; nobody loses a capability, and the Worker gives up a guarantee nobody relied on (that only one part's takes arrive at a time).

## 099: A class's work never counts toward the account limit; the age answer and the listening belong to the person, not the device (owner 2026-12-18; amends 079 and 084)

*Date: 2026-12-18*

**Rule**: three rules for a device more than one person uses.
1. **The account limit** (Decision 079's "a second production needs an account") counts only a production that holds a take, has no share link and has no reading's `room`. A class seat's production, a reading's and anything shared never count and never see the refusal. The refusal reads "A second ear drama needs an account." and offers both ways on: sign in, or **Delete {title}** when exactly one production counts.
2. **The age answer** (Decision 084, PLAYS-DESIGN §12.12 item 8) is kept under the signed-in account's id (`ed.over13.{account id}`), removed at sign-out and account deletion, and never sent; signed out it would last the session only. The device-wide `ed.over13` is deleted unread.
3. **Signing out asks** whether to keep or clear this device's listening (history with positions, the queue, follows). Kept rows are merged at the next sign-in only into the account they were last synced to; any other account receives only what was played after the sign-out.
Binding text: PLAYS-DESIGN §2 rule 3b, §12.4, §12.12 item 8; the account section of each platform doc.

**Why**: the owner, 2026-12-18, chose "Class work is free; answers per person (Recommended)" when asked: "a second production needs an account (Decision 079), the under-13 answer is stored on the device for good, and signing out keeps local listening that the next sign-in uploads. On a shared iPad or Chromebook these block or mix students." Each rule was written for one person's phone. On a cart iPad, period 1's scene made period 2's Record a sign-in wall that a 12-year-old cannot pass (A3, A19, W24); one child's birth year turned sharing off for the teacher and every later student, and a 15-year-old's turned it on for every younger one (M16); and one student's history followed the next student home in their account (WL-16).

**How to apply**:
- Any new per-person answer (a consent, an age, a preference about sharing) is keyed to the account or kept for the session. Before writing a bare key to `localStorage`, `UserDefaults` or preferences, ask whose it is when the device changes hands.
- A new kind of production that belongs to a class or a room must carry the share link or `room` that keeps it out of the limit; test it with `secondNeedsAccount`.
- Decision 079's first sentence stands (a first take needs no account), and so do its other triggers (invite, publish, taking a part in someone else's).
- The merge rule on sign-in changes which rows `syncMerge` sends, not the Worker: no Worker change.
- Takes, productions, scripts and seat keys are not "listening" and are untouched by sign-out.

**Who was in the room, who gains, who pays:** the owner chose from two options; classes on shared carts and families on one computer gain; a person who signs out to hand a device over meets one more question, and an account that signs back in is asked its birth year once more.

## 100: A complete play says Recorded and leads with Play, Share and Save a copy; the file is an M4A with the play's name (owner 2026-12-18)

*Date: 2026-12-18*

**Rule**: a production is **Recorded** when every speaking line in its range has a usable human take and no chosen take is flagged. It is computed, never stored, and replaces "Finished", which needed one uninterrupted listen (`listenedThrough` stays in the record and is read by nothing). A Recorded production's cast sheet opens with **Play**, **Share** and **Save a copy**. The file is `{title}.m4a`, AAC-LC, mono, 48 kHz, 96 kbps, at the loudness PLAYS-DESIGN §4.2 already sets (-16 LUFS, -1 dBTP), handed to the system share sheet or saved where the person chooses, on every platform that records; a TV shows the word and no file. On the web the file is encoded by the browser's own `AudioEncoder` into a container written in the repo (M4A; Ogg Opus where the browser cannot encode AAC; the 16-bit WAV where it has no encoder), and WAV stays the web's second choice. "Share" now means the system share sheet everywhere, so the cast sheet's old Share (put it on the Worker) is folded into **Invite**; "Export" is retired for the recording. Binding text: PLAYS-DESIGN §2.14, §2.15.

**Why**: the owner, 2026-12-18, chose "Recorded state + share-sized file (Recommended)" when asked: "nothing says a play is complete, and the web's only way out is a large uncompressed WAV download." The audit (M10; W16, W17, A16, A24) found that recording the last line changed almost nothing on screen, that "Finished" was unreachable for a teacher with five minutes left in the period, and that a 20-minute class play left the web as more than 100 MB, too large to email or post, for exactly the productions that can never publish (own scripts, under-13 classes). Research 11 (E40 to E45): the result people expect is an M4A or MP3 with a human name that they can put somewhere and be told where.

**How to apply**:
- Never gate a state on having listened. A craft habit (hear it before you share it) is the person's.
- No encoder package and no WASM encoder on the web (AGENTS.md: no third-party code). Ask `AudioEncoder.isConfigSupported` at run time, never sniff the browser; Firefox and desktop Linux refuse AAC today.
- Do not add a WAV mix to Apple or Android: they have always written `mix.m4a`.
- One word each: Play, Share, Save a copy, Invite, Recorded. The words guard in the ledger reads them from each platform's source.
- Publishing is a separate, confirmed step with its own consent (Decisions 059, 072, 073) and is unchanged; sharing or saving the file needs no account and no network.

**Who was in the room, who gains, who pays:** the owner chose from two options; teachers of under-13 classes and people recording their own scripts gain a file they can send; the web pays about 300 lines of container code to maintain; a person who liked the word Finished loses it.

## 101: One word table for the queue, shows and the way to find them (agent ruling from the owner's rules, 2026-12-20; closes WL-22)

*Date: 2026-12-20*

**Rule**: three words, the same on every platform. (1) **The list is "Up next"** (started episodes, then the queue in the person's order, one list; Library, its All N page, Now Playing's caption "Up next:", the Apple and Android player panes). **The verb is "Add to queue" / "In queue" / "Remove from queue"**: a thing you do to an episode, never the name of a list. The player pane's second section may still be headed "Queue" while it shows only queued episodes beside the arc's "Up next". There is no Library section called "Queue" and no "Next in queue". (2) **A series of five or more episodes is a "Show"** (owner 2026-10-29), in every heading, count and announcement ("Shows", "12 shows"); "Series" names only the data (`?series=`, `/series/`, a Route) and never appears on a screen as a heading. A series of fewer than five is a "Single recording". (3) **Finding is "Search"**: Browse stopped being a place at Decision 092, so an empty state's button says "Search", never "Browse". Android Auto and CarPlay keep "Browse" for their own tab (R17: the car's tabs keep their names).

**Why**: the audit (WL-22) found one list called three things and shows called series in one heading. The fix is not the audit's proposed Library "Queue" section: the owner chose Up next for the mixed list (Library direction B, 2026-11-23; Decision 087; iOS-DESIGN 4.6, ANDROID-DESIGN 4.6, WEB-DESIGN 4.7), and three platforms already ship it, so renaming the one that agrees would split five platforms to match one audit line. Shows and Search follow the owner's own definitions (a show is five episodes or more, 2026-10-29; one Search, 2026-11-28, Decision 092). AGENTS.md "only essential words" and "native look per platform, never uniform at a cost" bar new explanatory captions and bar changing a platform's idiom: only names change here, never a layout.

**How to apply**: a new screen that lists the person's next episodes says "Up next"; a button that adds or removes one says "queue". Never write "Series" in a heading, count or accessibility announcement; say "show", or "single recording" under five episodes. A button that sends someone to find something says "Search". WL-38 (stale Resume label, Network facet outside the top 40, history stubs, filter-withheld sections) holds no naming: it is state work and stays open.

**Who was in the room, who gains, who pays:** no owner question was asked: each word was already the owner's. A person looking for a queue finds Up next where every platform already puts it; the web pays four strings; Android pays one heading.

## 102: A typed room code still asks for the class code (owner 2026-12-21; closes wm:W06 and dm:A11)

A class room is entered with its link, or by typing the room code and then the class code. The owner chose "Keep both codes".

**Why:** with one code, anyone holding a shared or guessed room code would see a class's list of seats. Links carry both codes, so students who follow one type nothing.

**How to apply:** do not add a Worker route that returns a class's seats for a room code alone, on any platform.

## 103: Android Auto is left out of the first Play release; a teacher can unlock a class's card door (owner 2026-12-21)

(1) The first Play release carries no car declaration (`com.google.android.gms.car.application`) and its listing names no car feature. The media service, `CarLibrary` and `automotive_app_desc.xml` stay. The owner chose "Drop it for first release".

**Why:** Google's extra car review can delay approval of the whole release.

**How to apply:** to ship the car later, restore the meta-data in `AndroidManifest.xml`, send it to an internal or closed track first, and add the listing words then.

(2) The wrong-PIN limits stay (12 in 10 minutes, 30 in a UTC day). The teacher's class page says when they have closed the card door and **Unlock** reopens it (`POST /v1/plays/classes/:id/unlock`). The owner chose "Teacher can clear it".

**Why:** a young class can hit the limit, and the only reset was a new class code, which voids every printed card.

**How to apply:** any new client of the class page shows `pin_locked` with Unlock.

## 104: History lists everything played (owner 2026-12-26)

*"You should always be able to get to what you have listened to previously within your play history."* History on Apple, Apple TV, and Android lists every played episode, newest first: half heard with the time left, finished as Played. A press plays. Apple TV gains a History page, reached from Library.

**Why:** the lists held finished episodes only (Android stopped at 100), and Apple TV had none, so a half-heard episode that left Up next could not be found.

**How to apply:** read History from every entry, never the `finished` flag. Apple's local store still keeps the newest 500 entries (`ListeningHistory.capacity`, as sync carries).

## 105: Home leads with live radio; what you half heard is one row under it (owner 2026-12-26)

*"You should always be able to get to what you have listened to previously within your play history, but at most you should surface only one or two on the Home Screen." "It doesn't make sense to have to scroll past them for the real content."* Direction A, chosen from pictures. Amends 087 item 5 (Home's Continue) and 089's order.

**Why:** a list of half-heard episodes sat between the hero and everything new.

**How to apply:** On the air, then Resume (one card under 700 wide, two from 700 and on a TV, from different shows, only when something is half heard, History beside it), then the dial and the rule rows. No Continue list, no By length row (its lengths are Start a show chips), no Home button that only opens a tab. Cases: `catalog/tests/golden/home_started.json`.

## 106: Enter code is a button on Record, and the place it opens says what a code is (from the owner's 2026-12-26 correction)

*"I still don't understand how this revision has used the design skills at all. There is no context for what a code or link is and it seems like a field that is already an afterthought even though it is the first thing on the screen."* Record's bare "Code or link" field is replaced by a button in the bar, **Enter Code** (web and Android "Enter code"), because "Join" alone does not say what. It opens one place that says what a reading and a class are, how long each code is, and who gives it, then takes either code in one labeled field. The field-first rule it replaces came from the December 2026 audit (W01, W06), not from an owner ruling; its need, that a code can be typed somewhere visible, is kept.

**Why:** typing a code is rare (a link or a QR code is the usual way in) but urgent, so it is in sight as Record opens and takes none of the page from anyone else.

**How to apply:** never a bare code field on a page. A place that asks for a code first says what it opens and who gives it. A class seat on the device puts Your parts first in Yours, so a class code is typed once. Never on Home (Decision 089).

## 107: The Apple TV keeps the other platforms' sections and patterns, and records a part through a person's own iPhone (owner 2027-01-01)

*Date: 2027-01-01*

**Rule**: (1) The Apple TV has the four sections every platform has, Home, Search, Record, and Library, in that order. Plays live in Record, below your own productions, with their own finder; Search loses its Plays scope. Every TV screen starts from the same screen on iPad, Mac, or the web and keeps its names, order, grouping, and verbs. A difference is allowed only for ten feet or the remote, and is written down with its reason. (2) The TV records, with a person's own iPhone as its microphone, their part in a shared ear drama or a reading. Amends 075 and 092 (three entries on a TV), 076 (a read-along panel only), and 082 and 087 (a TV records nothing). Binding text: `docs/tvOS-DESIGN.md` §2.1 and §4.14 to §4.17; designs and build order: `docs/tvOS-PARITY-PLAN-2027-01.md`. Not built yet.

**Why**: asked where plays should live, the owner wrote: *"I don't mind doing it as a fourth top-level entry, but I don't really understand why we wouldn't use a design skill to make sure we got this right and I further don't understand why we would deviate from the design patterns that users would already be aware of from our other platforms. Can we use actual skills for working on functionality and design rather than just guessing at what might work?"* Asked whether the TV may record with a person's own iPhone as its microphone, for their parts in a shared ear drama or a reading, the owner chose *"Yes, with iPhone mic (Recommended)"*. The old rule's reason, that a TV has no microphone, stopped being the whole truth with tvOS 17's Continuity Microphone.

**How to apply**:
- Before drawing a TV screen, open the picture of its iPad, Mac, or web version, and use a design skill. Put the two side by side before merging.
- A new ear drama, Try a Line, mixing, sharing a file, and publishing stay off the TV: it may not keep a file. Record This opens the play on a phone.
- A take on a TV is temporary. The Worker's row, never the file, says a line is recorded.
- A student's name never shows on a TV (PLAYS-DESIGN §12.12 item 11): no class pages, no seats.
- Android TV and the other TVs still record nothing: they have no such microphone.

**Who was in the room, who gains, who pays:** the owner answered two questions; people who know the phone app gain a TV app they can already use, and a performer can record from the sofa; the Worker pays one field (`elsewhere`), so that a director's own take made on a TV reaches their phone.
