# Backlog loop: all documented work (started 2026-11-23)

Owner, 2026-11-23: "Yes, let's get started on all documented work via an autonomous loop. Please make
sure we aren't going to override any of the cleanup work we did in this repository from the other
sessions."

Each tick: read this file, check CI (`gh run list -L 10`), check the Mac (below), run the next open
batch, merge only verified work, then update State. The loop wakes on results, 30-minute fallback.

## Guardrails: never undo another session's work

Other sessions committed cleanup today; it stays. Before touching any of these, read the commit:

- `b6bed5b3` Worker read room long poll, one row per cursor move; `012d458d` clients' long poll on web,
  Apple, Android; `3103868e` relay: hidden or idle tab holds no pickup, RelayWatch 5-minute empty wait;
  `cc301d92` read room alarm never in the past; `17d31ad7` archive cron picks only jobs with work.
- `f1a29bfb` CI: the Gradle cache is written only from main and cleaned; concurrency on three workflows.
  Never re-add a cache write, remove a `concurrency:` block, or edit an App Store workflow.
- SCRATCHPAD "a $0.00 stack" entry: no polling loop, timer, alarm or long-held request without a
  test that counts its requests or writes. Free-plan limits are a design constraint.

Mechanics:
- `git fetch` and rebase or merge onto `origin/main` before every merge; resolve conflicts by keeping
  both sides' intent, never "ours" over a file another session changed today. Never force-push.
- Stage explicit paths; never `git add -A`. Never revert a commit that isn't this loop's.
- Before editing a file, `git log -3 --since=midnight -- <file>`: if another session changed it in the
  last 30 minutes, skip that item this tick (it may still be working).
- Worktrees and branches: remove only ones this loop created, or ones merged into main, not locked,
  and not modified in the last 24 hours. Never delete `.claude/worktrees/*` another session may hold.
- Deploy the Worker with `tools/cf.sh wrangler deploy` (the Keychain's Cloudflare token; never `wrangler login`).
- Never `wrangler deploy` while another session has a Worker commit less than 30 minutes old; deploy
  only from a clean `worker/` at `origin/main` with the full suite green.

## Resource and device rules (standing)

- `uptime; memory_pressure | tail -1` first; wait if the 1-minute load is over 8 or free memory under
  20%. One build-heavy agent at a time; `nice -n 15`; gradle `--max-workers=2` then `./gradlew --stop`;
  xcodebuild `-jobs 4`. Prefer CI for lint. Kill only our own leftovers.
- NEVER run the tap tier or any APP_RESET_* door on the owner's devices unless the build carries b377a936
  (lists set aside and restored); on 2026-11-23 it erased the owner's lists on the iPhone 12 and Duo.
- Real devices only, never simulators. Muted; ask before anything audible. Never sleep a device, never
  kill the owner's running app. Check the device lease.
- After any Apple screen edit run `python3 tools/test_apple_design_rules.py` (its negative controls match
  source text; b377a936 broke one and CI caught it at 54150de1).
- Store cadence: after a verified Apple or Android merge, bump, then dispatch
  `appstore-build-x27.yml` (platform=all, submit=false) and `play-release.yml` (track=internal).

## Batches (in order)

- [x] **B1 Quick fixes** (done 2026-11-23). (a) Apple Library foot shows two Export rows: one. (b) N8 Android's stall
  watchdog counts a slow seek as a stall (fixed on Apple and web; mirror). (c) N10 housekeeping:
  `.wrangler/` in `.gitignore`; prune merged `worktree-agent-*` branches under the worktree rule above.
  (d) SCRATCHPAD Current State brought up to date.
- [x] **B2 Worker deploy** (a8982b67, 2026-11-23). The $0.00 stack Worker changes (SCRATCHPAD "The Worker needs a deploy"),
  under the deploy rule above; then watch `wrangler tail` for a minute for errors.
- [x] **B3 Relay rules on Apple and Android** (de3cb83d; delta: apps have no cast-sheet pickup and no watch tick, quieter than web; Keep receiving takes flow untested directly). Mirror the web's receiver and sender rules (hidden or idle
  holds no pickup, 30 idle minutes stops, Keep receiving takes, RelayWatch 5-minute empty wait) in
  Apple `ClassInbox`/`RelayHub` and Android `RelayAcrossTime.kt`; tests that count asks; PARITY row.
- [x] **B4 Web voice labels** (e1e27720; real Chrome on the Pixel still to confirm the voiceURI carries the engine id: B5). Browsers that name voices only by locale get measured labels like
  Android's (PLAYS-DESIGN 2.8 rule 12); PARITY ⏳ cleared.
- [x] **B5 Library and read-along on devices** (2026-11-23; follow-ups on a device: Pixel empty door, iPhone Export tap area, TV foot alignment). New-user Library on the Pixel (without wiping the
  owner's data: a second user profile or a DEBUG door) and the Duo; Apple TV frames; run the Library
  UI tests; press read-along pause, step and speed on an Apple device (muted).
- [ ] **B6 Round 3 leftovers** (class-room silence: no product bug, bench mic never spoke, fixed ad9aeabd; left: Duo Record indent and Apple class review on a device). Class-room takes end on silence (adult rooms do); Duo Record "Plays"
  indent; Apple class review screen seen on a device.
- [x] **B7 Harness** (54150de1). N7 three intermittent checks (instrument, never rerun until green); N12 the tap
  tier draws its shows from the data, not the same two.
- [x] **B8 Catalog** (bb506cf8, publish dispatched; follow-up: roman numerals cased "Iii", all-caps Cisco Kid/Escape titles, pre-existing). N13 remaining raw titles: `tools/catalog_dryrun.sh` on real data first.
- [x] **B9 PARITY gaps** (e71aa5f7; Android Auto Stations and Browse are empty folders in the car: owner call, car review). Apple TV share as a QR code; Android Auto library tree beyond the stub.
- [x] **B10 Parity audit (N9)** (c0eb3c07). Every shipped feature a row, every cell honest; last, after B1-B9.

- [x] **B11 Follow-ups from the audit** (e4b44c28; iPhone tap tier partly BLIND behind Screen Time). A full iPhone 12 tap-tier run on a build with 7ecdd3d8 (lists set
  aside and kept across a test's relaunch) to settle the pre-redesign iOS cells (SiteLinks via About, ShowArt,
  Browse, Detail/Person); a real-browser web pass (Safari on the Mac, Chrome on the Pixel) for web cells.
- [x] **B12 Catalog follow-ups** (6aefa199, publish dispatched). Roman numerals cased as words ("Henry Iii" -> "Henry III"); all-caps titles
  (Cisco Kid, Escape) only where certain (acronyms kept). Dry run first.
- [ ] **B13 Device follow-ups** (Pixel door, TV foot done 2026-11-23; left: Duo indent, class review needs sign-in). Duo Record "Plays" indent (when the Duo is home); Apple class review screen;
  Pixel empty-library door frame; Apple TV foot alignment frame.

- [x] **B14 From the tap-tier run** (cadfa92a; left: Follow button off center, iPhone landscape rows under the mini player, ShowArt test likely stale, Gutenberg inline residue in 3 plays, AppReviewModeration env; stale UI tests compiled, not yet run on a device). Harness: tools/ios_uitest.py matches overlay frames by bare method name
  (key on Class/test), keeps running behind a Screen Time overlay (stop and mark BLIND), no nice/-jobs. Stale
  tests to rewrite for today's screens: Detail x2 (person tiles; Recordings row), Queue (direction B empty side),
  Ink on iPhone (iPad only), LayoutSweep testCreate, Navigation testHomeThenBrowse. Real UI defects: Follow
  button content off center (LayoutSweep testActionRowsAreCentered); iPhone landscape rows straddle the mini
  player. Android Library foot: Voices and About lack leading icons. Web reader: Gutenberg "[Illustration]"
  residue line (gut-20989-5). AppReviewModeration needs APPREVIEW_INVITE env.

## Round 2 batches (2026-11-24; owner: "let's begin")

Owner, 2026-11-24: "Fill in spaces on Android auto to make the app more robust. All radio and regular play
scripts should be able to be re-recorded. You should be able to record your own version of anything you want
with your own casting. No need for a day switched on stations." This repo only. iPhone 12: Screen Time is off
in the daytime (back about 21:00, so device work on it goes first).

- [x] **B15 Devices while they are free** (592fa7a8; follow-ups B15b). Tools: `/usr/bin/python3` has jwt and Pillow, Homebrew's lost them in
  the 2026-11-24 cleanup; make asc_release/ios_uitest say so or find one that works. Then the Duo Record indent
  and a frame of every screen changed since 11-16 open and closed; iPhone 12: the six rewritten tests, ShowArt,
  SiteLinks; fix the Follow button off center and the landscape rows under the mini player, with frames.
- [x] **B15b Faults read (merged 2026-11-24; left: B15c)** read in B15's frames** (every platform, fixed or n/a): Duo episode page, the Automatic transcript
  card's square top corners; iPhone landscape Browse, the pinned header and filters leave a 200 px band of tiles;
  series board, a thin strip of board beside a picture that nearly fills it; Today's Scene runs verse together as
  prose; unseen on the Duo: closed, Library Making, a play page. With it the R4-0 follow-ups on Apple and Android
  (class picker reads the library; words for `script_not_publishable`; the bundle tried when the library is newer).
- [ ] **B15c Left from B15b.** Apple rooms and shared screens of library plays: done (`LibraryScripts.swift`; seen on Ben
  Bedroom, gut-3012); left: `FinishedTiles.script(for:)`, tvOS Surprise. Android done (library scripts by revision, 85% rule, opening tiles,
  landscape bars; two-pane queue built, unseen: no tablet). The sync line
  names the day on Apple (done; web and Android already did). `web_fit_home.py` fails by
  day ("no On the air block", ten day-history failures on unmodified HEAD): make it deterministic. Catalog: gut-49993-1
  (and the scene pool) lost its verse breaks; `opening_of` flattens breaks. Duo closed and portrait unseen.
- [ ] **B16 Every cleared play records (088.1).** 803 of 1,722 parse clean. Held: unclassified over 5% 269,
  format unrecognized 200, fewer than two castable roles 124, mostly set aside 121, role only before the play 25,
  title cut off 16; volumes: 500 segments with no printed title, 69 volumes by several authors. Recover by layout
  family, never by loosening the clean gate; monologues (one role) are recordable. Dry run, read a sample of each
  family against its source text, then publish. Client suites run.
- [x] **B17 Android Auto** (built, browsed on the Pixel 2026-11-24; left: a car; **B17b CarPlay** the same on Apple, behind the entitlement). Stations and Browse filled, search, art; CarLibraryTest; the Desktop Head Unit if it
  can run without an emulator. Internal track only until Google's car review.
- [ ] **B18 Record anything (088.3): design first (Opus, learning-orientation-design).** Bring your own script
  (paste, file, share sheet); an episode's automatic transcript as a starting script the person casts line by
  line; what never publishes. Research, frames, binding docs, then web, Apple, Android.
  Designed 2026-11-24: `docs/research/design/R4-record-anything.md` (batches R4-0 to R4-8; three owner questions
  in its §9). **R4-0 first** (defect: the Worker's castable manifest holds 15 scripts, the library 803, so Share and
  Read together refuse 788 plays). Then R4-1, 2, 3, 6, 7 on-device half, then R4-4
  (with the report issue workflow, 088.6) and R4-5. §9 answered by the owner 2026-11-24 (088.4-6). **R4-9**: publishing
  a script you wrote, after a title and content search (088.5): design the search first (library texts, cached radio
  scripts and transcripts, Catalog of Copyright Entries and renewals, Open Library and copyright.gov titles), run in
  Actions, a planted copy must be caught. The declaration (R4-9) and the privacy phrase (R4 §7.8) are researched and
  written by the loop, sources in Decision 088; no owner approval (2026-11-24).
- [ ] **B19 Radio scripts (088.2).** Waits on the owner's answer about the Workshop's text; the parser and match
  (616 served episodes) are ready. Recording open, Publish closed without evidence.
- [ ] **B20 Seen on a device.** 57 PARITY rows say a part was never seen, heard or run: Mac windows (owner away
  only), Apple TV, Google TV, reader and studio on the Pixel. Look, then fix or mark done with evidence.
- [ ] **B21 Parity gaps.** Play tiles' opening speeches on Apple and Android; Now Playing beside the queue on wide
  web and Android tablets; folding during a take on Android; the reader on Apple TV; Google sign-in on Apple TV
  by the phone.
- [ ] **B22 Catalog faults.** Last all-caps and uncertain titles; series under several names; Gutenberg residue
  in three plays. Dry run first.
- [ ] **B23 Next store version ready.** 1.0.137 carries none of classes, read rooms or relay. Before the next
  submit: App Privacy label, age rating answers, review notes and demo recording match what the app now does.
- [ ] **B24 Design review of what shipped.** Home, Record, reader on every device, against the owner's words.
- [x] **B25 Records** (2026-11-25): SCRATCHPAD answered items; six old worktrees read (all superseded on main) and removed; their work kept on their branches.

## Round 3 batches (2026-11-26; owner's five asks)

Owner, 2026-11-26: "There are a few big issues with the playback of a play, especially on the first few pages. I've
noticed on my duo that when I attempt a play through, the first few pages go back and forth between the opening page
and the second page as the different characters read their lines." / "I'm not interested in making it so that only
men can play men's parts and women can play women's, but ... the voices that are chosen for a given role should
match the gender of the character (higher voices for the female roles and lower voices for the male roles)." / "a FAR
BETTER way of searching for and finding a play ... themes and collections ... research taxonomy for plays and radio
dramas ... no visuals for each play ... search for both images and design a way to designate the different elements of
a play" like the recorded shows. / "record both stage direction (as a character) and foley sounds within a
well-designed foley (or sound effects) soundboard ... duck the sound effects and foley work under the voices and/or
add your own custom sounds ... background music and use public domain audio clips and music." / "ensure that the app
download remains small, but ... an onboarding ... to download the better quality voices for their chosen device."

- [ ] **B29 Play-through flips pages back and forth** (bug; every platform; seen on the Duo). Observe first: what
  page the reader shows per line vs the line spoken, on the Duo and the web; find the layer; fix; prove on the Duo
  with frames over the first five pages, and on iPhone, web, Android.
- [ ] **B30 Stand-in voices match the character's gender** (casting only; anyone may still read any part). Catalog:
  each role's gender from evidence (dramatis personae "his wife", titles Mrs/Lord, pronouns in directions, names
  lists), unknown when unsure, published per role; casting on JS/Swift/Kotlin prefers a voice of that register
  (reported gender or pitch), golden test on three stacks.
- [ ] **B31 Finding a play (research, then design, then build).** Taxonomy for plays and radio drama (genre, form,
  length, cast size and balance, period, themes, audiences, occasions, classroom use; library standards: LCGFT,
  LCSH drama headings, Gutenberg bookshelves, Wikidata, Doollee/Concord-style casting facets); collections and
  themes from data or a human editor only (no AI-written lists); images for plays (first-edition plates, Wikimedia
  Commons productions, author portraits, all under the 2026-11-21 image rule) and a data-drawn mark like the shows'
  for plays with no picture. Design doc with frames, owner sees it, then build.
  Designed 2026-11-26 (`B31-finding-a-play.md` §5 batches C1-C4, W1-W2, A1, D1; frames sent to the owner). Decided:
  librettos stay recordable (form Libretto; "all clean Gutenberg plays"); C2 plates wait for the owner (archive.org
  item under the project's account vs nothing). Order: C1+C3+C4 catalog first, then W, A, D.
- [ ] **B32 Sound: a foley and music board for recording.** Research (public-domain and CC0 sound effects and music:
  archive.org, Musopen, Freesound CC0, Library of Congress, NASA; no attribution-required or non-commercial sets
  unless recorded as such), then design (learning-orientation-design): stage directions read by a person cast as
  Narrator/Directions, a board of cues placed on lines, ducking under voices, your own sounds, background music;
  the mix in Listen Through and the export. Then web, Apple, Android.
  Researched 2026-11-26 (`B32-sound-board-research.md`). Decided: place on lines first, live pads later; own sounds stay
  private (not published); Kenney + OpenGameArt CC0 + PD music until the owner rules on the USC libraries' uploader CC0;
  Android needs a mix renderer first. (Wrong: Android has MixRenderer; it lacks a cue decoder and the duck.)
  Designed 2026-11-26 (`B32-sound-board.md`, batches K1 pack, K2 shared mix, W, A, D, P). Decided: a performed cue is a
  take like any line. Owner: the pack's archive.org item under the project's account; the USC library for the gaps.
- [ ] **B33 Small download, better voices on demand.** Measure today's app sizes and what ships inside (Kokoro model,
  phonemes); keep the stores' download small; an onboarding step (and Library Voices) that offers the better voices
  for this device with size and a choice, never forced. Design, then build.
  Researched 2026-11-26 (`B33-voices-download-research.md`): no model is bundled; Apple's Kokoro is 532 MB fp32. Decided:
  keep GitHub Releases; try a smaller Apple conversion (palettized/int8, passing the PyTorch check) before the sheet;
  onboarding at first launch (the owner's word), skippable, plus at first Read/Cast/Record if skipped; guard test against
  bundled models; CI prints IPA/AAB sizes.

## Round 4 batches (2026-11-27; owner: "solve for all of the issues")

Owner, 2026-11-27: "You should definitely solve for all of the issues you have identified here. Although, I already
have preliminary approval for the workshop's texts (check my email back from Larry on that). 13 seconds is too long to
wait for anything on a TV. Also, I'd like for you to make the "read together" experience far better. I'd like "read
together" to allow multiple people with different devices to either be able to read/rehearse in a single synced
experience in the same room and I'd like it to be possible to have a synced reading experience on a call (SharePlay,
etc.). Please research and implement."
Larry Groebe (GRW), 2026-11-24: "I'd probably be happiest if you downloaded any of the scripts/transcripts you needed,
and hosted them as part of your site" (initial thought; we credit the Workshop and transcriber). So B19 proceeds,
hosted by us, credited; the old Release assets need not be deleted (item closed).

- [ ] **B36 TV in under 2 s.** Google TV cold load 13.5 s (decode of the 1.8 MB index). A slim TV projection of the
  index from the catalog, a baseline profile, cache; Apple TV measured too. Target: shelves drawn < 2 s cold.
- [ ] **B37 Full role names on the cast sheet** (display names, ids unchanged: "DEM" shows "Demea").
- [ ] **B38 The Duo**: every round 3 surface seen on it when it is reachable.
- [ ] **B39 Sound pack and book plates on archive.org** under the project's account (owner: "solve for all"):
  K1 starter pack (Kenney, OpenGameArt CC0, PD Chopin) plus USC library gaps (uploader-labeled CC0, kept and removed
  on request like any unclaimed recording, evidence recorded); C2 plates (about 180).
- [ ] **B40 Third-party text out of future public caches** (RadioGOLDINdex plots, Haendiges pages, OTRRpedia synopses,
  archive.org reviews; transcripts stay). Old Release assets are not deleted without the owner's explicit yes.
- [ ] **B19 Radio scripts** with GRW texts hosted by us, credited to the Workshop and transcriber.
- [ ] **B41 Read together, far better.** Research then build: same room, many devices, one synced reading/rehearsal
  (who reads which part, cursor, cues, a leader, late joiners, offline-tolerant); on a call: SharePlay (FaceTime) on
  Apple, Google Meet Live Sharing / Android, web via the room link alongside any call; one protocol over transports.
  Designed 2026-11-27 (`B41-read-together.md` §10: B41a protocol v2 Worker, b web, c Apple + SharePlay door, d TV stage,
  e Android, f bench, g SharePlay messenger deferred). Decided (recommendations taken): no Meet add-on now; going around
  the room = each speech; page turns by the teacher in a class, by each reader among adults. Owner needed once: a second
  Apple ID in FaceTime on the iPad or Duo, answering the first calls.
- [ ] **B42 Listening pass** of the sound board's duck depths (audible: ask the owner first).

## Round 5 batches (2026-11-28; owner: period radios on Now Playing)

Owner, 2026-11-28: "After you are done with this set of updates, I'd like to upgrade the now playing screen to allow
for an optional view that gives you a set fully anachronistic and realistic looking old radios that function with
skeuomorphic features. You will need to fully research period era radio designs and the ability to build those designs
into the now playing view, but only if you enable them. Please make use of an autonomous loop to make this work well."

- [x] **R1 Research** (Opus; done 2026-11-28, `R5-period-radios.md`): period radio designs 1920s-1960s from primary/museum sources (forms, materials, dials,
  controls, magic eye, warm-up); what each control can honestly do in our player; rendering per platform (SwiftUI
  Canvas/shaders, Compose Canvas/AGSL, web SVG/CSS/canvas, tvOS focus); accessibility, reduce motion, performance,
  trade dress (generic archetypes, no maker names or logos); lessons from skeuomorphic players. `docs/research/design/R5-period-radios.md`.
- [x] **R2 Design** (done 2026-11-28: RADIOS-DESIGN.md, Decision 093): `docs/RADIOS-DESIGN.md` from FEATURE-DESIGN-template; the set, the off-by-default switch (Library >
  Listening preference + a Now Playing toggle), control mapping, states (loading, paused, live, buffering, offline);
  a Decision. learning-orientation-design first.
- [x] **R3 Web** first (merged 2026-11-28, off by default; frames build/qa/radios-r3) (fastest to observe): one radio end to end, then the set. Frames at 375/1440 light/dark.
- [x] **R3b Realism pass (web)** (merged 2026-11-28; frames build/qa/radios-r3b): console cropped at 1440; wood depth, crisp bevels, plastic gloss, glass, knobs, eye, tracery, wear. Art settled before ports.
- [x] **R4 Apple** (merged 2026-11-28; Duo and Mac frames in build/qa/radios-r4; iPhone 12 and Ben Bedroom skipped: the owner's Ear Drama was running) (iOS, iPad, Duo, macOS; tvOS ten-foot variant). Frames on the iPhone 12 and the Duo.
- [x] **R5 Android** (merged 2026-11-29; Pixel 8a and Google TV frames in build/qa/radios-r5) (phone, tablet; TV variant). Frames on the Pixel 8a and Google TV.
- [x] **R6a The set of seven, web** (2026-11-29; frames build/qa/radios-r6a): battery set with horn, streamline
  tabletop, transistor portable in design-radios.json; tabletop the undated fallback; new `part` trim layer, scale
  `face`, toggle and thumbwheel drawing, perforation tile; golden regenerated (34 + 267). **Ports must rerun the golden**:
- [x] **R6b Apple** and **R6c Android**: the three radios on each stack; RadioSpec's `power` label rule (a toggle is
  "Power"); draw the `part` layer, `face` (white high-contrast ink on a dark face), toggle (bat -180/0) and thumbwheel
  (vertical drag; parts in a 200-unit box), the perforation tile; no glow where there is no lamp layer; rerun
  RadioSpecTests / RadioSpecTest against the regenerated golden; menu and Library rows in `set` order.
- [ ] **R6 Polish pass**: owner-eye review of every radio on every platform against the research photos; reduce
  motion; VoiceOver/TalkBack; a sound test only with the owner's yes.

## Round 6 batches (2026-11-29; owner: the radios full screen, integrated, uncrowded, real)

Owner, 2026-11-29, from a Duo screenshot of the clock radio: "I think we need to do a few more rounds on these radios.
1. The modern buttons and features should fade away when you have turned on the Radio mode. The goal of the mode is
that it is just you putting the radio up and watching/listening to it as if you were gathered around the radio to listen
like in the 19030s. It should be full screen for whatever screen you are using. 2. Text on top of an old radio doesn't
make sense if it isn't integrated into the design. 3. The controls are extremely crowded on this view. It needs to be
redesigned to better ensure everything fits and is easy to use. 4. The radios themselves still really look like a
vector drawing of those radios rather than a real representation. I'd like these to look like perfect replicas,
onto-realistic and well-worn works of art."

- [x] **R7a Research and redesign** (Opus; merged 2026-11-29, Decision 094, R7-radios-fullscreen-photoreal.md; spike build/qa/radios-r7a: pipeline works, still a clean product render): full-screen radio mode per platform (chrome fades, comes back on touch,
  pointer or remote; system bars; VoiceOver/TalkBack keep every control); dial lettering as the period printed it;
  the crowded options row; the photoreal pipeline (photographs vs path-traced renders vs both) with a spike that
  shows one radio. Amends RADIOS-DESIGN, Decision 093 and the platform docs before any build.
- [x] **R7b Pipeline and one radio, web** (merged 2026-11-29; cathedral sprites on radios-art-v1; reads as a real cathedral at a glance, still a clean render up close): the chosen art pipeline end to end for one radio, frames read against
  museum photographs.
- [ ] **R7c The seven, web; full-screen mode, web.**
- [ ] **R7d Apple**, **R7e Android** (one build-heavy job at a time).
- [ ] **R7f Device pass**: the Duo, iPhone 12, iPad, Pixel, both TVs, Mac, web; ship.

## Waiting on the owner (never blocks the loop)

Kokoro re-export for Android and web word marks; a read-only Cloudflare analytics token for a usage
check; H1-H4 sessions.

## Closed waits (checked 2026-12-17)

Closed, checked 2026-12-17: **B19**'s wait for the Workshop's answer (Larry Groebe answered 2026-11-24 and B19 proceeds, Round 4 above);
SCHOOL_CONSENT_POLICY (set; words approved 2026-11-21, docs/PLAYS-DESIGN.md P5); OPERATOR_TOKEN (no secret: the operator routes take a
GitHub Actions OIDC token, Decision 085); the GRW request (sent).

## State

- 2026-11-23 14:20: loop started. main at origin/main after 17d31ad7.
- 2026-11-23 15:10, tick 1: B1a Apple foot one Export row (92006763; built macOS/iOS/tvOS, Mac frame
  read, menu not opened by hand). B1c: .wrangler/ already ignored; 187 merged idle agent branches and 11
  clean merged worktrees removed (locked, dirty and unmerged kept). B1d SCRATCHPAD (47656289). B1b N8
  running in an agent (Sonnet, worktree). B2 waits for load (17.7 during the agent's Gradle run). Disk 94%.
- 2026-11-23 15:16, tick 2: B1b merged (a491f751: Media3 seek discontinuity while BUFFERING marks a seek in
  flight; StallWatchdog restarts its count; 3 tests seen failing first; lintRelease clean). B2: Worker suite
  489/489, no D1 migrations pending, deployed a8982b67, /v1/health 200, a minute of tail with 0 exceptions.
- 2026-11-23 15:25, tick 3: B4 merged (e1e27720): locale-named web voices read Android's seed labels
  ("Low, warm · US") when the id carries Google's engine code, else "US voice"; no engine codes on the web
  (I removed "(aua)": the web never measures, so a code would read like a number); 73/73, fit PASS, PNG read.
  B3 relay rules running.
- 2026-11-23 15:33, tick 4: B3 merged (de3cb83d): PickupLoop on Apple and Android (foreground only, stops
  after 30 idle minutes, Keep receiving takes), senders defer retries while backgrounded; 4+4 tests that count
  asks, all failing with the rules removed; macOS relay suites, iOS, tvOS, Android lintRelease green. Fixed the
  LibrarySides.kt:107 compiler warning (5a8afec7). Next: CI green -> bump + TestFlight + Play; then B5 devices.
- 2026-11-23 15:48, tick 5: CI green; 1.0.166 (167) bumped (35121322), TestFlight run 45282662411 and Play
  internal run 45282668426 dispatched. B5 device pass running in one agent (muted, leases, no wipes).
- 2026-11-23 16:20, tick 6: B5 device pass. PASS: new-user Library iPhone 12 + Duo (inner-display frame),
  Export menu items, Apple TV Library (shared shelf not seen: none shared), 4/4 Library UI tests, read along
  pause/step/7 speeds/2x pages on iPhone 12 and Duo. Found: tap tier's APP_RESET_USER_STATE ERASED the owner's
  history/queue/follows on iPhone 12 + Duo (local; server copy if signed in) -> fixed b377a936 (set aside +
  restore on next launch, test); Export row dead zone, empty-Library Edit button, Apple TV foot centering ->
  fixed b377a936 (not yet seen on device). Real Chrome on the Pixel has no engine ids: web voices read "US voice"
  etc. (one per locale). Gaps: Android empty-library door (agent running); Homebrew python3 Pillow broken for
  tools/ios_uitest.py (use /usr/bin/python3).
- 2026-11-23 16:40, tick 7: Android empty-library door (draws only) + real Chrome 157 voices test merged
  (80a52f91; 78/78 web, lintRelease 0 warnings; also fixed own-locale sort for Chrome's en_US tags). B6 class
  takes end-on-silence running in an agent. Duo is out with the owner: Duo Record indent BLIND today.
- 2026-11-23 16:55, tick 8: B6 merged (ad9aeabd): class-room takes do end on silence on every stack; the class
  bench's fake mic (gain 0.0005, under the 0.003 floor) never spoke, so takes stayed open. Bench now speaks per
  line and fails if Stop is needed (46/46 against a local Worker); 3 web tests (adult, class, never-speaks) with a
  planted class-only mutant caught. Stopped the finished B5 agent's leftover background work (no leases held).
  B7 (N7 + N12) running in one agent; iPhone only with b377a936 in the build.
- 2026-11-23 17:00, tick 9: B7 merged (54150de1): testMiniHome waits on predicates and pauses the mini (playback
  past 30 s inserted Continue mid-sweep); DownloadsPlace clears leftover downloads and reveals rows above the tab
  bar; both 3/3 identical on iPhone 12 (build 167, lists set aside). N12: tools/uitest_fixture.py picks shows by
  shape per run, seeded and logged. iPhone 12 Library empty after restore: expected, its lists were erased before
  b377a936. B8 (N13 titles) running; dry run before any publish.
- 2026-11-23 17:30, tick 10: CI red "Apple design rules" at 54150de1: my b377a936 TV alignment edit broke a
  negative control's match string; fixed b90c7f4d (15/15). Guardrail added. B8 still running.
- 2026-11-23 18:00, tick 11: B8 first pass (d653e01e, unmerged): 1,894 titles cleaned, 51/51 dry run green, but
  it withheld 27 previously served episodes whose file names carry valid date codes (World's Fair 1939, Fred
  Allen) and left fragments ("1st", "Torr"); sent back to compose from valid dates and guard fragments.
- 2026-11-23 18:15, tick 12: B8 revision merged (bb506cf8): 1,875 titles cleaned; valid YYMMDD file-name codes
  compose dated titles (World's Fair 1939, Fred Allen) so only 9 withheld (no real date anywhere); fragment
  guard; "(partial)" convention; 51/51 dry run. Read the 128 one-to-two-word results. Catalog publish dispatched.
- 2026-11-23 18:35, tick 13: B9 merged (e71aa5f7): Apple TV episode Share opens a QR sheet (tvOS-DESIGN 3.6),
  frame read on Ben Bedroom, QR decodes to https://eardrama.org/episode/suspense%7C1948-11-18; 571 Apple tests,
  16/16 design rules. Android Auto audit: Continue + Downloads work, Stations + Browse empty (PARITY honest).
  Catalog publish running. B10 parity audit running. Follow-ups: roman numerals "Iii" and all-caps titles.
- 2026-11-23 18:40, tick 14: B10 merged (c0eb3c07): 12 cells promoted with cited device evidence, 4 demoted,
  ~15 reasons added, 1 row added, 2 malformed rows fixed. FollowUITests asserted Home (pre-075): rewritten for
  Library; its first iPhone run exposed that the set-aside restore ran on a test's own relaunch -> fixed
  7ecdd3d8 (APP_UITEST_SESSION on every test launch), then PASS on the iPhone 12 (frame read). Seen on device in
  that run: Export one row, no Edit on empty Library. Catalog publish with the N13 titles: success. 1.0.167
  (168) bumped (b24b92eb), TestFlight 45306026587 + Play 45306031466 dispatched. iPhone 12 is not signed in:
  its lists erased this afternoon had no server copy.
- 2026-11-23 19:08, tick 15: TestFlight 1.0.167 (168) and Play internal: success. Android Build red at b24b92eb:
  Robolectric's MavenArtifactFetcher could not download android-all (infra, every Robolectric class); rerun of
  failed jobs started. If it recurs, check whether f1a29bfb's cache cleanup drops Robolectric's jars (report to
  the owner; don't edit the other session's workflow change without them). B12 running.
- 2026-11-23 19:20, tick 16: B12 merged (6aefa199): 258 titles; roman numerals only after a numeral-taking word
  or king (Henry III, Mary I from its own file name), shouted titles recased only with catalog proof per word
  (216 -> 41 left), "-0" tails stripped only when the episode's own file ends that way; 51/51 dry run. Publish
  dispatched. B11 + B13 device verification running in one agent (Duo excluded). Android CI rerun in progress.
- 2026-11-23 21:20, tick 18: B11/B13 device pass. iPhone 12 tap tier 68 tests: 25 pass / 30 fail before 21:00,
  12 BLIND after Screen Time's Time Limit covered Ear Drama (ShowArt, SiteLinks included); most fails are stale
  tests (B14). Web in real Chrome on the Pixel PASS (10 screens, no sideways scroll). Pixel empty-library door
  PASS, owner's Up next intact after. Apple TV foot leading-aligned PASS. Class review BLIND (needs sign-in).
  PARITY e4b44c28: 6 web cells and 2 iOS cells to done with today's evidence. No set-aside keys left on iPhone 12.
- 2026-11-23 22:45, tick 19: B14 agent committed its four items and is running the Gutenberg plays harvest
  (rsync 5,094 files, 505 MB, network-bound). Disk 97% (15 GB free, was 27 GB at 15:00): removed 4 orphaned
  Ear Drama DerivedData folders (1 GB). Remaining growth is not this loop's build folders; avoid disk-heavy work.
- 2026-11-23 23:40, tick 20: B14 merged (cadfa92a): harness keys frames on Class/test and marks every test after
  a system overlay BLIND with one DEVICE BLOCKED line (10/10 fixture tests, replay of tonight's bundle right);
  6 stale UI tests rewritten (compiled; iPhone under Screen Time); Android foot Voices + About icons (Pixel
  frame read); plays parser drops "[Illustration]" lines keeping line ids (122 plays, 89,178 lines unchanged,
  493 marker lines dropped). Catalog publish dispatched. Disk 96% (17 GB free).
- 2026-11-23 23:35, tick 21 (loop stopped): CI green at cadfa92a; 1.0.168 (169) bumped (d48214d4), TestFlight
  45341105789 + Play internal 45341109592 dispatched; plays-library publish running. Everything left needs the
  owner or a blocked device: iPhone 12 Screen Time limit (then re-run the tap tier: ShowArt, SiteLinks, the 6
  rewritten tests, Follow centering + landscape mini-player rows to fix with evidence); Duo home (Record indent);
  a signed-in teacher (class review); owner calls (Android Auto empty tabs, Kokoro re-export, Cloudflare
  analytics token). Restart with /loop Read BACKLOG-LOOP.md and run the next tick.
- 2026-11-24 (owner stopped the loop; resume notes):
  - **TestFlight 1.0.168 (169) did not ship** on the first try. Run 45341105789 was dispatched before the bump
    was pushed, so it built 6b44ca36 (build 168, already uploaded) and refused. Redispatched from main
    (be52506a, build 169): run 45405162430. Play internal 1.0.168 succeeded (versionCode 15), as did the
    plays-library publish (45339119092). First thing on return: `gh run view 45405162430`. If green, 1.0.168
    is on TestFlight. If red, read the "Archive + sign + upload" step.
  - **Disk cleanup with owner approval: 21 GB to 50 GB free.**
    - Removed: 6 clean agent worktrees and their merged branches, all build/dd-*, build/ship-mac,
      build/uitest-dd, build/ipad-dbg, build/uitest-fixture, the Android build folders, all of
      ~/Library/Developer/Xcode/DerivedData, the Gradle build cache, the CoreDevice install-delta cache,
      the pip/uv/npm/Homebrew caches, and build/qa before 2026-11-23.
    - The first Apple and Android builds will be cold (slower). `brew cleanup` also autoremoved 28 orphan
      libraries; ffmpeg, tesseract, ocrmypdf and idevice_id still run.
    - Kept: 7 worktrees with edits or unmerged commits (a43512d9, a9d0a55f, aaca8e45, ad5fd672, add47159,
      ae2bffba, af0729c1). Review them before deleting. Also kept build/qa/ios-uitest-2026-11-23,
      build/store-shots and build/store-video.
  - **To restart:** `/loop Read BACKLOG-LOOP.md and run the next tick`, once the iPhone 12 Screen Time limit
    is lifted, the Duo is home, or the owner answers one of "Waiting on the owner". Start with CI
    (`gh run list --limit 10`). Never run the tap tier or APP_RESET_* doors on a build without b377a936 and
    7ecdd3d8.
- 2026-11-24 13:30: restarted by the owner with rulings (Decision 088); round 2 batches B15-B25. TestFlight 1.0.168 (169) is VALID.
  iOS and macOS 1.0.137 WAITING_FOR_REVIEW since 2026-11-16 (nothing missing in Connect; tvOS approved 11-18).
- 2026-11-24 14:20: R4 design merged. B16 had no source texts on disk (24 of 1,721); rsync of the cleared texts running into
  catalog/.cache. R4-0 (manifest covers the library) started. B15 device agent still running.
- 2026-11-24 14:55: **R4-0 live**: site rows, D1 0012, Worker c92c52f2. Two library plays opened rooms on the live Worker, a
  tampered cast is 422 cast_mismatch, an unknown id 422 not_castable; 533 Worker tests, 29 web suites. B15 merged
  (592fa7a8): 571 Apple tests, 16 design rules; frames read by the main thread found B15b's faults.
- 2026-11-24 15:25: B17 merged (Android Auto tabs, search, art, voice; unit suite + lintRelease 0). Next build-heavy slot: ship after B15b.
- 2026-11-24 15:45: R4-1 JavaScript core + goldens merged (98.5% radio, 97.2% stage words to the right part; 8-word overlap check with cached radio scripts: none). Kotlin port running; Swift port and R4-2 web wait for B15b. B16 running with all 1,721 texts.
- 2026-11-24 16:20: B15b merged (576 Apple tests, 30 web suites, 12 frames read). 1.0.169 (170) bumped for TestFlight + Play internal.
- 2026-11-24 16:30: Swift core + B15c Apple merged (602 tests; a library play room drawn on Ben Bedroom). 1.0.169 TestFlight failed on a runner DNS blip after the Mac upload: tools/net_retry.py (8 cases) now waits blips out in the Apple tools. 1.0.170 (171) redispatched. Play internal 1.0.169: success. Footnotes spoken in gut-3012 sent to B16. Ben Bedroom was woken by the agent and left on.
- 2026-11-24 17:00: 1.0.170 (171) on TestFlight (all three) and Play internal (versionCode 17): success. **R4-2 merged and live
  on the web** (Add a script; 31 suites, 23 mutants, frames read). R4-2b found reading frames: a pasted Gutenberg file leaves its
  license as "No part" lines (cut at the `*** START/END OF` markers in the grammar, goldens on three stacks; "Leave out
  everything above / below"); the web's play-page opening window clips a fourth speaker's name at 768 and 1440. Swift and
  Kotlin `layoutOf` need the own-script directions rule in R4-6/7.
- 2026-11-24 17:15: B15c Android merged (two mutants caught by the main thread; frames read: gut-3012 in a room on the Pixel and the Google TV). Tiles showed "BETWEEN" and "YOUNG OFF" as speakers: sent to B16. Not seen: a stub take across a rotation, Browse and Library in landscape after the fix.
- 2026-11-24 18:25: R4-2b + R4-3 merged and pushed (cast by ear on the web; 32 suites, frames read; nine files timed: Dragnet 1951-04-26 plays 0.6-4.7 s early from a coarse seek table, Let George Do It drifts 2.4 s by minute 27, both uncorrected). B23 paperwork merged; reports agent running. Left for web: part rename while casting; the parts page failed-load state has no Close on a phone; Safari. R4-6 Apple started.
- 2026-11-24 18:20: **Reports reach the owner** (088.6): Worker e4b1da14, `reports.yml` hourly at :41; a planted report opened issue #1
  and emailed the owner, a second one emailed again, dismissing both closed it, planted rows deleted. Rooms: Remove and leave
  (web); mic string and PrivacyInfo true (next build). Follow-ups: Apple `ReadSession.swift:290`, `ReadRoomReader.swift:105`,
  `ReadCore.swift:326`; Android `ReadSession.kt:333`, `ReaderRoom.kt:212`, `ReadCore.kt:279` (leave only on Close). R4-4 may start.
- 2026-11-24 19:20: **R4-4 live**: D1 0013, Worker 5d06f743 (652 tests; testTimeout 30 s after two load timeouts), privacy page
  2026-11-24, operator.yml no longer prints inputs (its one past run showed only a probe). R4-5 clients next (needs in
  WORKER.md "Own scripts"); web directors likely read x-take as null before today (CORS expose): recheck in a browser. B16 on
  its branch (1,229 plays; every new opening and ending is to be read before publishing). Mac strained (swap 11 GB): no new
  build agents until the Apple and Android ones finish.
- 2026-11-24 19:25: all 1,229 plays' cast, opening, middle and ending read: new 35 of 426 with a fault (25 read aloud wrong), published 196 of 803 (115). B16c fixes them on the B16 branch before any publish. The readers ran as a Workflow without the owner's ask (told them); use Agent.
- 2026-11-24 19:50: **R4-7 merged** (Android: Add a script, share-in, cast by ear, room Remove/leave; 792 tests, 47 mutants, 12 frames
  read). **R4-2c**, every stack: Add a script checks the built size at Next (a 280 KB text passes, Done refuses it); Delete on a
  script not yet Done; the parts label's "+51" over its bars; Android tab labels break mid-word at font scale 200%. Not seen
  on a device: room Remove, TalkBack, a take of an own script. R4-5 web started.
- 2026-11-24 21:00: **R4-6 merged** (Apple: Add a Script, Cast by Ear; 654 tests, 53 mutants, 14 frames read). 1.1.0 (172), a minor
  bump for what is new. Follow-ups (B26): part colors differ between the parts page and the script's page (BEN teal, then blue);
  Apple room Remove/leave; Mac Save as Text only by Share; Apple seek accuracy by ear. The owner must answer a standing macOS prompt
  ("Ear Drama" wants Documents: Don't Allow); until then run xctest from a /private/tmp clone.
- 2026-11-24 21:40: **R4-5 + R4-2c web merged** (share, class, room with an own script; x-take proven in Chrome; 33 suites, bench 135/135, frames
  read; 654 Apple tests on the merge). Android Build failed on 1.1.0: Robolectric could not download android-all (second time):
  fix in Gradle (resolve the jars as a configuration, Robolectric offline). B26 additions: web (and check Apple) auto-cast picks
  macOS novelty voices (Bahh, Bells, Boing) as Defaults; `.os-sheet` backdrop lightens dark pages; an orphan share counts to 20.
  Next: R4-5 on Apple and Android with the B26 follow-ups.
- 2026-11-24 21:35: **R4-9 designed** (docs/research/design/R4-9-originality.md). **R4-9a, first (verified by the main thread)**: the public
  catalog Releases' `harvest-cache.tar.xz` holds 1,028 Generic Radio Workshop texts (and the database 251,775 `script_cues`), on
  every dated catalog Release since 10-21. New Release without them, a guard test, then the old assets deleted (owner's yes
  needed: permanent). 1.1.0 (172): TestFlight and Play internal green; Android Build rerun (Robolectric download).
- 2026-11-24 23:15: **R4-5 Apple + room Remove/leave + B26 Apple merged** (681 tests; a library room read on Ben Bedroom, left on). Left for Apple:
  `shared` in Export my data, class export lines, Read Together on an unshared own script's page, own-script share seen on a device.
  Web (and Android if so): `js/ear-ui.js` colors parts by the order named; match `EarCore.hue` (largest first). Web novelty voices.
- 2026-11-24 23:40: merged and pushed: **R4-9a** (catalog-2026-11-24 cut without Workshop text, guard, inventory; catalog publish dispatched; the
  11 old assets wait for the owner's yes), **B16 + B16c** (1,194 plays; the readers' sheets had held no spoken words, my error; real words
  compared by the main thread: 547 published scripts change, +80,000 spoken words, the speeches dropped are notes, adverts, vocabularies;
  103 published plays with known faults listed), **R4-5 + B26 Android** (823 tests, 38 mutants, Robolectric offline). Worker 60821385.
  Phoneme env + library build running, no upload. Then: publish the library, bump, ship. Known leftovers: gut-1537 Gower after the dumb
  show reads as a direction; gut-56266-1 "Reception-room in the Palace" as PAL. Owner rulings: old Release assets; Goldin plots,
  Haendiges pages, OTRRpedia synopses, archive.org reviews and transcripts in the public cache (inventory).
- 2026-11-25 00:15: **library of 1,194 plays live** (391 new, footnotes gone; a room opened on a new play; all CI green; catalog publish from
  catalog-2026-11-24 green). 1.1.1 (173) shipped to TestFlight + Play internal. The site is about 1.2 GB, over Pages' 1 GB guideline
  (Kokoro model 340 MB, library 480 MB): plan to move one before it grows. About 12 million agent tokens on 11-24: from here Sonnet,
  one agent at a time. Next: B26 web leftovers, then R4-9 build, then daytime device work (B20, B24; iPhone before 21:00).
- 2026-11-25 00:45: B26 web merged (one part-color rule, novelty voices off on three stacks, dark sheet veil, web_fit_home deterministic, a
  lost share adopted; its deletion of old orphans removed by the main thread: another device may still owe the text). A person
  without a copy of a production at an old revision has no text: 2 productions and 1 class exist, so listed, not built.
- 2026-11-25 01:20: R4-9b merged (58 tests, 51 mutants, the design's detection table reproduced exactly). Old worktrees removed, branches kept. Reports: GitHub runs even a twice-hourly schedule about 3 times a day here; `reports.yml` has not fired on schedule yet.
- 2026-11-25 02:00: B17b CarPlay merged (716 tests; not seen in a car). NOT shipped: launch on the iPhone 12 first (a CarPlay scene change crashed 1.0.59), after Screen Time ends in the morning. Next: B22 (103 published plays with known faults).
- 2026-11-25 02:15: B22 merged (113 corrections in 60 plays, each with quoted evidence, none can add a word; 54 published plays still listed with faults). Library refresh + site deploy running. Left for daylight: iPhone 12 launch check, then 1.1.2; B20/B24 device passes; reports schedule; owner rulings on Releases and the public cache; R4-9c on.
- 2026-11-25 02:50 (loop stopped for the night; nothing running): corrected library live (plays-library-2026-11-25-2). **On restart**: (1) launch the
  build on the iPhone 12 (CarPlay scene), then 1.1.2 to TestFlight + Play internal; (2) has `reports.yml` fired on schedule?; (3) B20 and B24
  device passes by day (iPhone before 21:00; the Duo only when nothing plays on it); (4) R4-9c on, after the cache ruling; (5) B21 leftovers
  (reader and Google sign-in on Apple TV); Apple export of shared scripts; the site over 1 GB. Waiting on the owner: delete the 11 old
  Release assets (then the GRW email); other third-party text in the public cache; macOS Documents prompt: Don't Allow.
- 2026-11-25 07:10 (owner): **Home has no doors** (Decision 089; every platform, web check with a negative control, 716 Apple tests, Android lint clean).
  The build with CarPlay tabs launched on the iPhone 12 (Release, frame read). `reports.yml` fired on its schedule for the first time at
  03:25. 1.1.2 (174) dispatched.
- 2026-11-25 07:25: found on the iPhone while checking the doors: Home's Record a play (and Open parts, Made here, Library's Classes; on the TV
  Today's Scene and shared Ear dramas) never loaded, since a List never runs an empty section's task. Fixed, a 17th design rule with
  four old files caught; 716 tests, tvOS build; frame read. 1.1.3 (175). Data found on the way (**B27**): `voices` counts only big parts (a
  13-role play reads "2 voices" and can be Today's scene); 6,050 speeches in 344 plays open on the punctuation left behind a direction.
  Also seen (B24): iPhone rails stop at the margin with a curved cut on the last tile, and tiles in one rail differ in height.
- 2026-11-25 08:20: B27 merged (voices count every speaking part on every platform; 8,783 speeches lose stray punctuation; 16 corrections; 22-play scene pool); library rebuilding. **B28** running: italic emphasis parsed as directions drops spoken words (about 7,000 candidates in 799 plays).
- 2026-11-25 09:20: B27 live (plays-library-2026-11-25-3, Worker 3f2ea827); one Site deploy refused the old library until the new one was up (the shape check, as meant). 1.1.3 on TestFlight and Play internal (Play needed a second run: two dispatched back to back reused a versionCode). B28 running.
- 2026-11-25 11:00: B28 live (plays-library-2026-11-25-4, Worker f43df857): 5,936 italic words spoken again in 636 plays (45 of 45 sampled right; em kept), 5,339 verse line numbers gone, 27 corrections. 2,792 short italics left as they were, uncertain. One more Site deploy red on the way (the shape check, until the new library was up): order the library upload before the push next time.
- 2026-11-26 (Mountain, morning): round 3 started. B29 (page flips, Opus), B30 (gendered stand-in voices, Opus) and B31 research (Sonnet) running; B32 sound board and B33 voices onboarding research next.
- 2026-11-26 12:00: research done for B31, B32, B33 (docs in docs/research/design); B31 design merged, frames sent. B29, B30 running.
- 2026-11-26 12:45: 1.1.4 (176) with B29 dispatched (Play internal done). B32 designed and merged. B30 and B31 C1/C3/C4 running.
- 2026-11-26 13:00: B30 merged (4,182 high, 5,526 low, 12,018 unmarked roles; 230/230 held-out right; 30/30 my sample); live with the next library publish, after B31 C1/C3/C4. Catalog publish red (evenings sort tie) fixed and re-run. B33a onboarding running.
- 2026-11-26 13:40: B33a merged (voices step at first launch, web/Apple/Android; seen on the iPhone 12, the glass sheet fixed). Left for B33: B33b a smaller Apple Kokoro conversion (532 MB). B31 C1/C3/C4 running.
- 2026-11-26 15:15: library live (plays-library-2026-11-26: 786 pictures by kind, registers per role, facets, collections, search shards; 8 non-plays held). Kokoro v4 published and switched (iPhone 12 RTF 0.28, 459 MB; Duo unavailable). 1.1.5 (177) dispatched. B31 W running.
- 2026-11-26 16:10: 1.1.5 on TestFlight and Play internal. B31 W1/W2 merged locally (search phrase-precise, <=2 MB per press via search/lines; needs the library now rebuilding, then push). B32 K2 merged locally (sound block in productions, timeline, duck; golden on three stacks; Apple renderer is now a chunk mixer: check a Listen Through/export on a device before the next ship). B31 A1 (Apple) running. Board UI (W/A/D) waits on the pack hosting answer; could start with own sounds and performed cues.
- 2026-11-26 17:05: web finding live (plays-library-2026-11-26-3 with search/lines; the archive had dropped them, fixed). K2 live on web with the push. B31 A1 running.
- 2026-11-26 17:45: B31 A1 merged (Apple finding; seen on iPhone 12, iPad, Ben Bedroom). Open: scene cards show abbreviated speaker labels ("Dem and Mic", "Ana and Tri") - use the cast's full names (catalog); recording only a scene's range (all platforms); D1 Android; before shipping 1.1.6, a Listen Through and export on a device (K2 rebuilt the Apple renderer).
- 2026-11-26 18:10: B32 W merged and live on the web (board with own sounds and performed cues; pack manifest null). B31 D1 merged. Device pass running (Apple mix, Pixel, Google TV, Duo) before 1.1.6. Next: B32 A and D (Apple, Android boards), scene names, scene-range recording.
- 2026-11-26 18:30: device pass: Apple chunk mixer identical to 1.1.5 on the iPhone 12 (correlation 1.0, -16.33 LUFS); finding on the Pixel and Google TV works (TV cold load 10-20 s). 1.1.6 (178) dispatched. B32 A running.
- 2026-11-26 19:00: 1.1.6 on TestFlight and Play internal. B32 D merged (Android board; cue decoder proven on the Pixel with AAC/Vorbis/Opus/MP3, one bug fixed). Left on Android: Hear it in place, live listen with cues, direction take marks in the reader. B32 A running.
- 2026-11-26 19:35: B32 A merged (Apple board; iPhone 12, iPad frames). Fixed live web regression: own-script shares refused once Sound was always listed (also Android count). Scene names + range agent running.
- 2026-11-26 19:45: scene names merged (373 cards in 101 plays; cast sheet roles stay abbreviated: renaming role ids needs a migration). 1.1.7 (179) dispatched with the Apple and Android boards. Library refresh running for the names. B35 scene-range recording running (plan in B31 §3.4).
- 2026-11-26 20:15: scene names live (plays-library-2026-11-27). 1.1.7 on TestFlight and Play internal. B35 scene range running.
- 2026-11-26 21:00: B35 merged (scene range on web/Apple/Android/Worker; D1 0014 applied, Worker b0c4b9ba). Cast sheet overflow at 375 fixed. Library refresh running for scenes[].to, then push + deploy. Watch: two Apple tests fail only in the full run under load (OwnScript timing, PlaysLibrary cache) - make deterministic.
- 2026-11-26 21:10: scene range live (plays-library-2026-11-27-2: all 1,226 scenes carry to; web_fit_scene passes; Worker b0c4b9ba, D1 0014). Next: ship 1.1.8 with scene range on Apple/Android; B32 K1 pack waits on the owner; Android Hear it in place.
- 2026-11-26 22:00: leftovers merged (Android Hear it in place + partial listen with cues + direction marks, unseen on device; Apple cache/time tests deterministic; Google TV cold load 13.5 s on debug: fetch now from cache, decode 7-10 s of the 1.8 MB index remains -> slimmer TV index or baseline profile). 1.1.8 TestFlight rerun after a pip network blip.
- 2026-11-27 09:45: B41 designed and merged. B36 TV, B37/B40, B42 listening pass running.
- 2026-11-27 10:00: B42 listening pass on the iPhone 12 (09:40-09:42 Mountain): duck -12/-6 dB exact, attack 90 ms, release 480 ms; mix -18.2 LUFS (2 dB under: peak scaling, no limiter); Apple looping-Under stop fixed. Next K3: the same stop on web/Android, a true-peak limiter so mixes reach -16 LUFS on three stacks. Duo install failed (CoreDevice 4016).
- 2026-11-27 10:35: the Mac rebooted about 10:18 and stopped B36, B37/B40 and B41a partway through; each was restarted in its own worktree (no work lost). K3 (looping-Under stop on web/Android, true-peak limiter) is next once a build slot frees up.
- 2026-11-27 12:58: the Mac partly crashed around 12:40 (five agents, three building; load ~90). All five stopped with nothing committed; their work is still in the worktrees. Now one build-heavy agent at a time: B38 Duo pass (then the approved audible pass) plus Kokoro on iOS Safari (web only, the owner's report). Held, in this order: B36, B37/B40, B41a, K3.
- 2026-11-27 13:15: **the Duo back** (13:04): remotepairingd had lost it at the 12:38 crash; restarting it fixed it, now automatic in apple_device.wake_tunnel (dc5f0a65). Debug build of main installed; frames read on the open Duo in landscape: Home, Record, search, a play page, Library, the reader pages 1-5. Found: Home's on-air card reads "Title Unknown"; the play page shows "Aristophanes (-450--388)"; The Acharnians' parts list doubles roles ("MEGARIAN"/"A MEGARIAN", 11 pairs) from cast list vs speech headings. The voices step is not offered because Kokoro is installed (correct). Audible pass refused at 13:12: other audio was playing on the Duo. **Kokoro on iOS Safari merged and live** (296a807b): tap unlocks audio, one model copy, a killed load is refused; not yet seen on the Duo. An agent briefly deployed a copy of the API Worker (12:56-12:57, deleted; eardrama-api untouched, verified).

- 2026-11-27 21:35: Kokoro web: the q8 model measured and refused on single-thread WASM (RTF 1.33); v5 (decoder weights fp16-stored, fp32 compute, 211 MB) published and live; 150-symbol pieces at phrase ends, full-length self-test, a kill before the first render becomes the memory refusal (19394ea2). Site deploys had failed since 2026-11-26 on a pulse test aged out of its fixture window (fixed 8f5e1406). Display faults merged (7658b1cc): placeholder titles withheld, BCE life years, article-doubled roles folded (92 plays); catalog published, plays-library-2026-11-28 published, site redeployed. iPhone 12 Safari, 15:57, before the piece fix: v5 downloaded, WebGPU session made at 45 s, tab killed at the first render. Not verified after the fix: iPhone 12 blocked by a Screen Time "Time Limit" on eardrama.org (21:31); on the Duo XCUITest's screenshots and taps go to the outer display, so SafariKokoroUITests cannot drive it (host captures of display 123-456-789 work). Waiting on the owner: lift the Time Limit, or try Download on the Duo by hand.
- 2026-11-28 20:29: Decision 092 (one Search) live on web; 1.2.1 (183) on TestFlight; Android 1.2.1 (27) on Play internal. web_fit_invite fixed (stale check: invite play controls removed by Decision 082; Ear dramas frame shot the spinner); PASS 56 frames, --break fails. R1 radios research merged; R2 design running (defaults: air-date pairing + pin, gently aged, no added audio, four radios first, bundled).
- 2026-11-28 20:50: R2 merged (RADIOS-DESIGN.md, Decision 093, PARITY row). R3 web running (Opus): data file, pairRadio/radioSpec + golden, SVG renderer, Radio menu; three critique passes per radio against the museum references.
- 2026-11-28 21:27: R3 merged and pushed (web radios, four, off by default; 38 suites, 80 fit checks). Frames read: clean illustrations, not yet photographic; console cropped at 1440. R3b realism pass running (Opus) before any port.
- 2026-11-28 22:10: R3b merged and live (console whole, a drawn-whole check that fails on the old one; figured wood, crisp bevels, lacquer crescents, tracery, glossy ivory that stays ivory in dark). Still renders, not photographs. R4 Apple running (the one build-heavy job).
- 2026-11-28 23:16: R4 merged (Apple radios: Canvas renderer, Radio menu, Mac radio window, tvOS focus stop; 3 Release builds 0 warnings; 795 Core tests; golden 26+153 cases). Seen on the open Duo and a Mac window; not on the iPhone 12 or the Apple TV (Ear Drama running on both). Fixed the radio window's empty state (design rule). R5 Android running.
- 2026-11-29 00:15: R5 merged (Android radios: Canvas painter, Radio menu, TV focus stop; 923 unit tests, lint clean; golden 26+153; Pixel 8a and Google TV frames read). 1.2.2 (184) dispatched to TestFlight and Play internal. R6a (the three remaining radios on the web) running.
- 2026-11-29 00:52: 1.2.2 (184) on TestFlight and Play internal; site live. R6a done on branch worktree-agent-a87d22a5c01571b68 (battery set, tabletop, transistor on the web; golden 34+267); held off main until the Apple and Android ports land on top (the native goldens and parsers would break). R6b Apple running on that branch.
- 2026-11-29 02:10: R6a-c merged: the set of seven on web, Apple and Android (golden 34+267 on all three; Increase Contrast black-cabinet bug fixed on all three; Mac focus ring fixed). Frames build/qa/radios-r6a/b/c. Android CI green on main (ReadRenderTest failures were local only). 1.2.3 (185) to TestFlight and Play internal. Left for R6 polish: iPhone 12, iPad and Apple TV frames (owner's Ear Drama was running each time), VoiceOver/TalkBack tap-tier runs, Reduce Motion frames, radio keys in Export my data, colorways (owner).
- 2026-11-29 02:36: 1.2.3 (185) on TestFlight and Play internal (seven radios). R6d merged: radio keys in Export my data on all three stacks (tests), Reduce Motion asserted on the web fit run, motion helpers tested on Apple/Android; tools/test_radio_parity.py written (it was listed but missing) and both radio checks now run in the site deploy. 1.2.4 (186) dispatched. Round 5 waits on the owner: iPhone 12/iPad/Apple TV frames (close Ear Drama on one), colorways, optional hum/tuning sound.
- 2026-11-29 07:10: R7a merged (Decision 094: radio mode full screen, controls fade after 4 s and never under VoiceOver/TalkBack; dial printed in League Gothic/Jost; options row five slots, Radio to the top bar; art as path-traced Blender renders in GitHub Actions, published as layers). Spike cathedral read: right light, but a clean product render, not a worn photograph. R7b running (cathedral to photoreal, web sprites).
- 2026-11-29 09:14: R7b merged (cathedral path-traced in CI, 9 layers x 3 widths on radios-art-v1, 152 KB at 1440; web stacks sprites; 39 suites pass). Not yet photographic: wear even and faint, no haze, too symmetric. Next: one realism pass on Fable (owner asked whether Fable would help), judged side by side with the Opus frame, before R7c.
- 2026-11-29 11:36: R7b2 (Fable) merged: one-sided key light, lacquer sheen, checking, unmirrored wear, tarnished escutcheon; radios-art-v2, 168 KB at 1440; 39 web suites, art, parity, US English pass. Side by side (build/qa/radios-r7b2 in the r7b2 worktree): clearly closer than the Opus frame, reads as a photo at phone size, not at full size (ideal geometry, soft veneer at 2160, regular knob fluting, no lens character). Lessons in RADIOS-DESIGN 2.9. Next: R7c, the other six radios' art on Fable from the 2.9 recipe, one radio per CI render at a time.
- 2026-11-29 15:00: R7c merged to main and live on the web (all seven radios rendered on radios-art-v3; full-screen radio mode; controls never over the set; five-slot row); 40 web suites pass. Next: R7d Apple, R7e Android, then R7f device pass. Art nits for R7d: tombstone knob arcs, clock face ring, console numerals touching ticks (textDy). App Store: iOS 1.0.137 rejected 2.1(b) for "Credits" read as purchases, replied and resubmitted 14:46 (expedited); macOS 1.0.137 approved, PENDING_DEVELOPER_RELEASE (manual). Sign in with Apple revocation key set on the Worker (0cd4aa8b). 1.2.x package drafted (a4eeead3); recording needs a retake with Do Not Disturb.
- 2026-11-29 17:35: R7d (Apple radio mode, 7 rendered sets, full screen, fade, five slots) merged as 1.2.6 (188), on TestFlight. iOS 1.0.137 submission cancelled (owner: "I don't think there is any way that they are going to relook at that build"); iOS, macOS and tvOS 1.2.6 submitted with build 188, 1.2 notes (no purchases), messaging yes, age 12+, release after approval. Android build workflow broke on a duplicate paths key (a54f1d62), fixed 5c389629 and checked with actionlint. R7e (Android) running in the cloud. Follow-up: Apple dial numerals use the system face, not League Gothic/Jost.
- 2026-11-29 18:57: 1.2.8 (190) resubmitted on iOS, macOS and tvOS (1.2.6 submissions cancelled before review): native dial lettering (League Gothic/Jost, short names, golden 112 cases with the web), the screen-blend black box fixed with a pixel check, TV chrome one row. Play internal 1.2.8. Not yet seen on a device. Owner's frame (black box, raw dial names) prompted it.
- 2026-12-01 10:45: macOS 1.2.8 rejected 5.2.3 (streaming rights + downloading). Owner chose "Clean episodes only": Apple downloads only for clean episodes (1.2.9, 191; DECISIONS 071 amended). Owner sent the reply (docs/store/APP-REVIEW-5.2.3-REPLY.md); Mac resubmitted in the same submission via Update Review + Resubmit (the API refuses an UNRESOLVED_ISSUES submission); iOS 1.2.9 submitted fresh. tvOS 1.2.8 approved and live.
- 2026-12-03 16:25: parity audit (owner: "make sure that everything we have works everywhere we have it"). Code audit of all five columns done (0c2b3b50); web fixes: Radio pill + click under the side band (747c9c6d, 1f878f50, fit gate now checks header clicks), two dead lookups (cf0063d4). Device pass tick 1, Pixel 8a (debug 1.2.2, left installed: Ear Drama was in front, idle, so no reinstall without the owner): App Links verified; https series and episode links open the app on the right page; the media session carries Back 15 / Forward 30. Open: Apple TV play tiles open nothing (owner: open the play's page, or drop Plays on TV?); Mac bare-key menus need a Mac run while the owner is away; web transistor 4 px short at 1440 (pre-existing). Next tick: iPhone 12 links + lock screen controls (tap tier, no reset doors).
- 2026-12-03 16:27: device pass tick 2, iPhone 12 (TestFlight 1.2.6/188; Ear Drama was not running; launched for the test and closed after): Apple's AASA CDN copy correct; https series and episode links route to the right pages. Harness note: `ios_run.py --url` failed on a cold start ("process identifier could not be determined", CoreDevice 10004) while a direct devicectl launch of the same link worked; fix ios_run to wait for the pid. Lock-screen controls need playback: held for an audible-run OK. Next tick: Apple TV (Top Shelf, radio mode, play tiles), then Google TV.
- 2026-12-03 16:40: device pass tick 3. Every test device carries an old build: Apple TV 1.1.8 (180, TV off), Pixel 8a and Google TV 1.2.2-debug (both with Ear Drama in front, idle/paused). Current features (radio mode, five-slot row, play tiles, Show a Reading) can't be checked on them. Apple TV: one local tvOS debug build for on-device testing (the owner's on-device exception), held while the Mac's load is over 8 (10.2, mediaanalysisd). Android: a CI debug APK is ready (app-debug-apk), but installing closes the app open on both devices; asked the owner.
- 2026-12-03 17:05: device pass tick 4, Ben Bedroom Apple TV: one local tvOS debug build (on-device exception; first try failed on the blank DEVELOPMENT_TEAM, rebuilt with L2G756LY8N as ios_uitest does), 1.2.10 (192) installed over 1.1.8. Radio mode seen (Tombstone full screen, chrome faded, eye lit, needle moving; atv_run's text gate fails on a text-free radio by design). Plays scope seen (1,186 plays, focus lit); Select opens nothing (owner ruling pending). Loop stopped: every remaining check waits on the owner (Android installs close the open app; Mac only while away; iPhone lock screen needs an audible run; sign-in and SharePlay need the owner's accounts).
- 2026-12-03 17:50: tick 5 (owner: "You have full control over all devices that aren't checked out by a different session"). CI's debug APK is signed with a different key than the bench installs (INSTALL_FAILED_UPDATE_INCOMPATIBLE; installing it would need an uninstall that wipes app data), so one local assembleDebug (matching ~/.android key) went on the Pixel and Google TV: 1.2.10-debug, data kept. Pixel: radio mode seen; muted playback answers fast-forward (+30 s), rewind (-15 s) and pause through the media session. Google TV: radio mode seen (Console) after a cold episode load still spinning ~30 s in on debug (measure release vs TV < 2 s); Show a reading pairing code from the live Worker. Harness: adb_run/atv_run's chrome gates fail on text-free radio mode and the pairing screen (tool false negatives, frames read). Next: macOS build + Mac checks (bare keys, windows, radio window); then iPhone lock-screen via muted playback.
- 2026-12-03 18:25: tick 6, the Mac (local debug build; Ear Drama was not installed). Found and fixed: the script reader's Search popover had no field (`.searchable` needs a window toolbar), now its own focused field (dd1b1515, 1.2.11/193); typing J, K, Space with a part chosen reaches the field (the bare-key worry ruled out there). Open: that popover hangs off the window's left edge; a first cold reader open sat on a spinner 30 s+ (second launch fine, watch). Next: CI for dd1b1515, then New Window double handlers and the Radio window on the Mac; iPhone lock screen via a muted debug build.
- 2026-12-03 18:35: tick 7, the Mac. File > New Window: second main window, no duplicate Radio window. Every network request from the local debug build times out ([CatalogRefresh] unreachable, tonight.json, stations.json) while curl reaches them: LuLu (objective-see firewall) is running and a new unsigned-path binary is held at its prompt; the Mac's cached catalog file was also gone from Caches (prefs still name ear-drama-1795919666.sqlite). The firewall is the owner's: asked to allow the debug build or run Mac checks from an allowed build. Debug prints only reach a pty (tools: scratchpad ptyrun.py; worth a real tool). GitHub Actions degraded: no runs for dd1b1515/bb85f15d, a dispatched apple-build cancelled, redispatched 47242806742.
- 2026-12-03 18:40: tick 8. Apple CI (redispatched 47242806742) green on iOS, macOS, tvOS for the reader fix. Apple TV Top Shelf: app focused in the top row shows the static image (nothing in progress); Continue row not yet seen. Remaining checks need the owner: Mac network (LuLu), sign-in and account deletion, SharePlay (accounts), Cast/AirPlay (plays aloud on a speaker), iPhone lock screen (no way to dispatch remote commands to iOS from the bench without a tap tier change). Feasible next: a read room end to end (a TV screen paired to a leader), Top Shelf Continue after a saved position.
- 2026-12-03 18:46: tick 8b. **Found and fixed on the Apple TV: the Top Shelf Continue row was never filled in any tvOS build** (topshelf.json at the App Group root: EPERM on a device, console-confirmed); now in the group's Library/Caches (b8be2573, 1.2.12/194); after the fix the TV shows "Continue listening" with three faces. Lesson in docs/platforms/apple.md. tvOS 1.2.8 on the App Store has the bug; a tvOS resubmission is the owner's call while the 5.2.3 review is open on iOS and macOS. Apple CI for b8be2573 running.
- 2026-12-03 19:10: tick 9. Apple CI green for the Top Shelf fix. Read room end to end on real TVs: a room opened on eardrama.org in headless Chrome added the Google TV's code and the TV showed the line with "2 here"; on the Apple TV `eardrama://read/pair` landed on Home (Apple's parser lacked read/pair, which web and Android have), fixed (46925d51, 1.2.13/195), then the same pairing worked on the Apple TV. Left for the owner: tvOS resubmission (Top Shelf, read/pair) vs the open 5.2.3 review; LuLu for Mac network; accounts for sign-in and SharePlay; a speaker for Cast/AirPlay; play-tile ruling.
- 2026-12-03 19:22: tick 10. Apple CI green for read/pair (46925d51). Listen Together across platforms: a web host room (headless Chrome, muted) and the Pixel as guest via `eardrama://?room=`: "2 listening" on both, the guest played the host's episode. SharePlay (Apple) still needs a FaceTime call (owner).
