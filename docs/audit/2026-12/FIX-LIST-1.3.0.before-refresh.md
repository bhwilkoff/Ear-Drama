# Fix list for 1.3.0: every finding of the December 2026 audit, deduplicated

Built 2026-12-19 from `fixrows.tsv` (448 rows from 13 lists), the tick log in `docs/DESIGN-AUDIT-2026-12.md` (ticks 2 to 17), `git log` through 97cc4ec5, `BUILD-LEDGER.md` and PARITY.md. No app code was changed to write it. A finding is closed only by a commit that names it; "fixed" below means a merged commit says it closed that id (or its text retires the thing, marked unverified). **Nothing here has been seen on a real device**: every tick says "not on a device", so "fixed" means fixed in code with the cloud builds green. The owner's rule (2026-12-19): fix everything, or carry a written reason, before submitting.

Keys are `tag:id` because ids repeat across lists: wm web-make, am apple-make, dm android-make, wl web-listen, al apple-listen, dl android-listen, gw gap-web-make, ga gap-apple-make, gv gap-web-listen, gz gap-apple-listen, gd gap-android-listen, gc gap-worker-catalog (CT catalog, WK Worker), gr gap-roku. The 14 `R` rows are the readers' recommendations (no severity); each is folded into the issue it recommends.

## Counts

Findings (448): fixed 77, partial 15, open 327, duplicate 6, wont-fix 23. Issues (244, twins merged): fixed 19, partial 18, open 203, wont-fix 4.

| by severity | fixed | partial | open | duplicate | wont-fix |
|---|---|---|---|---|---|
| blocker | 14 | 2 | 5 | 0 | 4 |
| major | 51 | 7 | 127 | 4 | 8 |
| minor | 6 | 5 | 188 | 2 | 11 |
| recommendation (R rows) | 6 | 1 | 7 | 0 | 0 |

| by platform | fixed | partial | open | duplicate | wont-fix |
|---|---|---|---|---|---|
| android | 26 | 5 | 79 | 0 | 1 |
| apple | 15 | 5 | 122 | 0 | 0 |
| roku | 0 | 0 | 0 | 0 | 20 |
| web | 36 | 5 | 88 | 6 | 1 |
| worker/catalog | 0 | 0 | 38 | 0 | 1 |

Wont-fix reasons: all 20 Roku findings (gap-roku: a 1.0 stub, left out of 1.3.0); gd:G23 (the Wear module stays unpublished for 1.3.0, owner-approved recommendation); gw:G30 and gc:CT-18 (the reader recorded that nothing needs fixing, kept so nobody re-checks). No finding was marked wrong by a reader. Duplicates: gv:GL-01, 02, 03, 04, 10, 14 restate wl:WL-08, 09, 10, 15, 30, 23 and confirm those are still not fixed.

Blockers not yet closed (7 findings): gc:CT-01 and CT-02 (catalog; P02), dm:A03 and A07 (the Android class page; P07), dm:A09 (Android recording path never run on a device; needs the device pass, P07), wm:W06 and am:A3 (partial; the Worker answer and Decision 099; P01, P05). The other 14 blockers are fixed in code, and 4 Roku blockers are wont-fix.

## Packages (13; each open or partial finding sits in exactly one)

An issue that spans platforms appears in the package of each platform that still has work, so one issue can list two or three packages; each finding belongs to one. Sizes: S under 10 findings, M 10 to 30, L over 30 or heavy deploy. Fable is never used; Opus only where marked.

### P01 Worker fixes and deploy
- Platform: Worker (Cloudflare). Size: M (24 findings in 23 issues). Model: **Sonnet**. Routes, SQL and tests are mechanical once the fix lines in gap-worker-catalog are followed.
- Issues: I002, I041, I057, I225, I226, I227, I228, I229, I230, I231, I232, I233, I234, I235, I236, I237, I238, I239, I240, I241, I242, I243, I244
- Read first: docs/audit/2026-12/gap-worker-catalog.md (WK rows), worker/src/plays.js, plays-relay.js, plays-seats.js, read-rooms.js, docs/WORKER.md, Decisions 097 to 100, BUILD-LEDGER "098 Parts > Worker", skills zero-cost-hosted-backend and ci-fleet-engineering.
- Depends on: None; goes first. The clients' remaining items (typed room code in a class reading asks the class code: wm:W06, am:A14, dm:A11 need `seat_required` to carry seat names) wait on it.
- Deploy and checks: CI green, then `tools/cf.sh wrangler deploy`; replay the 1.2.9 call order (WK-18) and check an invitation read while a part is held still offers the next part; a conditional claim test with two claims in `Promise.all` that fails on the old source (WK-02); no D1 migration unless WK-13 or WK-05 needs a column (say so first). Owner calls inside: wm:W09 (sending a typed name as a credit breaks "it never leaves the device").
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P02 Catalog pipeline
- Platform: Catalog pipeline (`catalog/`). Size: L (17 findings in 17 issues). Model: **Sonnet**. Rules are settled: the owner ruled 2026-12-19 to hold undated items with modern signals (CT-02) and to hide Twilight Zone, Dr Who, Gunsmoke, Dragnet and Superman (CT-14). Escalate to Opus for one task only if CT-01/CT-03/CT-05 clustering needs a judgment the data cannot give.
- Issues: I207, I208, I209, I210, I211, I212, I213, I214, I215, I216, I217, I218, I219, I220, I221, I222, I223
- Read first: docs/audit/2026-12/gap-worker-catalog.md (CT rows), catalog/DECISIONS.md, skills evidence-gated-catalog-curation, content-corpus-derivation, canonical-entity-identity, catalog/tools/audit_audio_rights.py, catalog/editorial/, AGENTS.md catalog rules (unclaimed kept, never called public domain).
- Depends on: None for the data work; the client suites run after it. CT-14 remainder (Avengers, Have Gun Will Travel, Johnny Dollar, Thunderbirds) was not in the owner's five: ask or leave visible with a note.
- Deploy and checks: Dry run on the real data first (counts of what each rule changes, sampled and read), then the client suites (memory rule: Apple tests read `build_projection.py`; grep client tests for the file), `catalog/tests/test_audio_rights.py`, tests never pin catalog contents; then dispatch the catalog publish. Ids that change need the identity forwards check (canonical-entity-identity).
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P03 Web finished-file encoder
- Platform: Web. Size: S (one hard task) (1 findings in 1 issues). Model: **Opus**. A hard algorithm: a share-sized AAC file in the browser (WebCodecs plus an MP4 muxer, original code), with a measured fallback where a browser has no AAC encoder (measure a Chromebook).
- Issues: I010
- Read first: PLAYS-DESIGN 2.14, Decision 100, BUILD-LEDGER "100 Recorded > Web", wm:W16, web-platform-patterns, resilient-media-streaming.
- Depends on: None; P04's Recorded state uses its output.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P04 Web make flow
- Platform: Web. Size: L (44 findings in 32 issues). Model: **Sonnet**. Gap fixes and rulings 099 and 100 on web (states and share sheet) from written specs.
- Issues: I004, I010, I012, I014, I015, I016, I017, I018, I021, I022, I028, I029, I060, I061, I062, I063, I064, I065, I146, I147, I148, I149, I150, I151, I152, I153, I154, I155, I156, I157, I158, I159
- Read first: BUILD-LEDGER (099, 100 web), PLAYS-DESIGN 2.13 to 2.15 and 4.7, WEB-DESIGN, docs/audit/2026-12/web-make.md and gap-web-make.md, skills web-platform-patterns, universal-feature-states, cross-platform-parity-discipline.
- Depends on: After P13 (cast sheet and play page design) for anything on those two surfaces; P03 for the file; P08 last. Run every web fit gate the change could touch (G1), not the builder's own list.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P05 Apple Recorded, shared devices and one player
- Platform: Apple (iPhone, iPad, Mac; tvOS draws states). Size: M (12 findings in 4 issues). Model: **Sonnet**. Rulings 099 and 100 and one player, from written specs.
- Issues: I004, I010, I011, I050
- Read first: BUILD-LEDGER (099, 100 Apple), PLAYS-DESIGN 2.14, iOS-DESIGN, macOS-DESIGN, apple-make.md A3 A11 A16, gap-apple-make.md G1 to G4 G8 R6 R7, ios-production-gotchas, macos-platform-patterns, tvos-platform-patterns. Cloud builds only (apple-build.yml, apple-plays-check.yml); no simulators.
- Depends on: After P13 for the play page; before P08.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P06 Apple make flow and class page
- Platform: Apple. Size: L (40 findings in 35 issues). Model: **Sonnet**. Class page and make-flow fixes with known fixes.
- Issues: I005, I006, I007, I012, I013, I014, I015, I017, I018, I019, I021, I023, I026, I028, I035, I067, I068, I069, I071, I072, I073, I074, I075, I161, I162, I163, I164, I165, I166, I167, I168, I169, I170, I171, I172
- Read first: apple-make.md, gap-apple-make.md, iOS-DESIGN, PLAYS-DESIGN 2.13, 4.4a, 4.7; Apple tests run in apple-plays-check.yml with a mutant per rule.
- Depends on: After P13 and P01 (A14 remainder); before P08. One Apple build-heavy agent at a time.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P07 Android make flow, class page, Recorded and shared devices
- Platform: Android. Size: L (23 findings in 19 issues). Model: **Sonnet**. Class page, rulings 099 and 100, and make-flow fixes with known fixes.
- Issues: I004, I006, I010, I012, I013, I014, I018, I019, I026, I076, I077, I078, I079, I081, I082, I083, I084, I085, I086
- Read first: android-make.md, ANDROID-DESIGN (section 12 says the recording path never ran on a device: A09), PLAYS-DESIGN, BUILD-LEDGER (099, 100 Android), skills android-production-gotchas. Run `lintRelease` (CI treats lint warnings as errors); real Pixel 8a only, no emulators; no new Play version while one is in review.
- Depends on: After P13 and P01 (A11 remainder); before P08.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P08 Words sweep, all three platforms
- Platform: Web, Apple, Android. Size: M (14 findings in 1 issues). Model: **Sonnet**. A word list applied per platform, checked by `tools/test_make_words.py` and the parity guard.
- Issues: I025
- Read first: PLAYS-DESIGN 2.15, the retired-words lists at the end of gap-web-make.md and gap-apple-make.md, tools/test_make_words.py, tools/test_us_english.py.
- Depends on: Last among the make-flow packages (P04, P05, P06, P07) so it sweeps the final strings.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P09 Apple listening, Mac menus, CarPlay
- Platform: Apple (iPhone, iPad, Mac, Apple TV, CarPlay, Top Shelf). Size: L (64 findings in 44 issues). Model: **Sonnet**. Listening and system-hook fixes with known fixes; CarPlay needs the entitlement manifest change.
- Issues: I022, I028, I030, I032, I033, I034, I036, I037, I038, I039, I040, I041, I042, I043, I050, I051, I052, I053, I054, I055, I109, I110, I111, I112, I113, I114, I115, I116, I117, I118, I119, I120, I121, I122, I123, I124, I184, I185, I186, I187, I188, I189, I190, I191
- Read first: apple-listen.md, gap-apple-listen.md, apple.md platform page, skills macos-platform-patterns, tvos-platform-patterns, ten-foot-detail-design, carplay; Apple Watch stub (gz:G14): ship it unlisted or delete it, say which.
- Depends on: After P08 only for words in menus; otherwise independent. One Apple build-heavy agent at a time.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P10 Android downloads, links, notifications, Auto, TV focus
- Platform: Android and Android TV / Fire TV. Size: L (33 findings in 28 issues). Model: **Sonnet**. Downloads rule (clean episodes, Decision 071), retry and space, links, notification permission, Android Auto, backup, TV focus, from known fixes. Owner calls inside: gd:G3 (Fire OS 7 needs minSdk 28 or a Fire build) and gd:G9 (backup rules).
- Issues: I028, I034, I037, I038, I039, I040, I041, I043, I044, I045, I049, I126, I136, I144, I192, I193, I194, I195, I196, I197, I198, I199, I200, I201, I202, I204, I205, I206
- Read first: gap-android-listen.md, android-listen.md F6 to F8 F22 F23, DECISIONS 071, androidtv-compose-focus, smart-tv-platform-expansion, android-production-gotchas, play-cli-submission only for the release.
- Depends on: Independent of P11 if it keeps to different files; lintRelease before merge.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P11 Android listening surfaces
- Platform: Android. Size: M (21 findings in 21 issues). Model: **Sonnet**. Listening surfaces left from the F-list.
- Issues: I022, I023, I029, I030, I032, I053, I055, I129, I130, I131, I132, I133, I134, I137, I138, I139, I140, I141, I142, I143, I145
- Read first: android-listen.md (open rows), ANDROID-DESIGN, universal-feature-states.
- Depends on: After P10 if both touch the Library screens.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P12 Web listening and smart-TV web
- Platform: Web (site, apps, smart-TV layer). Size: L (38 findings in 36 issues). Model: **Sonnet**. Listening and smart-TV fixes with known fixes.
- Issues: I004, I022, I029, I033, I044, I045, I046, I047, I048, I053, I091, I095, I096, I097, I098, I099, I100, I101, I102, I103, I104, I105, I106, I107, I108, I173, I174, I175, I176, I177, I178, I179, I180, I181, I182, I183
- Read first: web-listen.md, gap-web-listen.md, WEB-DESIGN, docs/TV-PLATFORMS.md, skills web-platform-patterns, smarttv-web-app; make the five red fit gates green or delete what they cannot prove (G1), then run all in CI.
- Depends on: After P08 for words only.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

### P13 Play page, cast sheet and first-take redesign
- Platform: Web, Apple, Android (design first, then ports in P04, P06, P07). Size: M (11 findings in 5 issues). Model: **Opus**. Design judgment, judged from rendered frames: what leads on a play's page and a cast sheet (three ink buttons, a blank picture square), one primary button form, the first take taught by the controls. One task, not in parallel.
- Issues: I020, I024, I027, I070, I087
- Read first: mobile-first-density-design, native-platform-first, artwork-presentation-design, binding-design-doc-discipline, PLAYS-DESIGN, the three platform design docs, the frames of the cast sheet and play page, am:A9 A10 A27 A34, dm:A15 A27 A43, wl:WL-33, gw:G22, ga:G9. Fix the doc first, then the features.
- Depends on: First of the make-flow packages: it settles the doc rule the ports follow.
- Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

Order: P01 and P13 first (P02 in parallel, it touches only `catalog/`); then P03, P04, P05, P06, P07 (one build-heavy agent at a time, three at most overall); P09, P10, P11, P12 as agents free up; P08 last; then the device walk, G1 (fit gates in CI), the version bump to 1.3.0 and `docs/store/NEXT-VERSION.md`.

## Issues

State per issue: fixed, partial (some members fixed or half-fixed), open. Findings: `tag:id` then F fixed, P partial, O open, D duplicate, W wont-fix.

| id | sev | title | platforms and findings | state | package |
|---|---|---|---|---|---|
| I001 | blocker | Join: one door takes a reading code, class code or link, and every code is shown with its address | **web** wm:W01 F, wm:W02 F, wm:W22 F, wm:R1 F; **apple** am:A2 F, am:A31 F, am:R1 F; **android** dm:A01 F, dm:A02 F | fixed | - |
| I002 | blocker | A class has a visible door and needs one code, not two | **web** wm:W05 F, wm:W06 P; **apple** am:A4 F, am:A12 F, am:A14 F; **android** dm:A10 F, dm:A11 P, dm:A21 F | partial (web partial; apple fixed; android partial) | P01 |
| I003 | blocker | Parts record in parallel; any part can be put down; Done is one thing | **web** wm:W04 F, wm:W07 F, wm:W08 F, wm:W10 F, wm:W11 F, wm:R2 F; **apple** am:A7 F, am:A8 F, am:A15 F; **android** dm:A06 F, dm:A12 F, dm:A13 F, dm:A14 F | fixed | - |
| I004 | blocker | Shared devices (Decision 099): second ear drama, age answer per session, clear this device, sign-out keeps or clears | **web** wm:W20 F, wm:W24 O, wm:W28 O, gw:G08 O, gw:R1 O, wl:WL-16 O; **apple** am:A3 P, am:A11 O, am:R3 O, ga:G8 O, ga:R7 O; **android** dm:A18 P, dm:A19 O | partial (web partial; apple partial; android partial) | P04, P05, P07, P12 |
| I005 | blocker | Takes sent to a class page are kept and can be sent again | **web** wm:W03 F; **apple** am:A17 O | partial (web fixed; apple open) | P06 |
| I006 | blocker | The class page: pick the play with the real finder, cast before reading, hear and export the class play | **web** wm:W21 F, wm:W25 F, wm:W36 F, wm:W38 F, wm:R5 F; **apple** am:A13 O; **android** dm:A03 O, dm:A07 O | partial (web fixed; apple open; android open) | P06, P07 |
| I007 | blocker | A silent or dead microphone is refused, a busy one is named, a quiet room still ends a line | **web** wm:W12 F, wm:W13 F, wm:W29 F; **android** dm:A05 F, dm:A08 F; **apple** am:A19 P | partial (web fixed; android fixed; apple partial) | P06 |
| I008 | blocker | The screen stays awake and an interruption ends a take cleanly | **web** wm:W26 F; **apple** am:A5 F, am:A6 F; **android** dm:A04 F | fixed | - |
| I009 | major | One microphone check per session, no headphones gate, no room-sound file | **web** wm:W14 F, wm:R4 F; **apple** am:A20 F, am:A39 F, am:R4 F; **android** dm:A16 F | fixed | - |
| I010 | major | A finished ear drama says Recorded and leaves as a share-sized file (Decision 100) | **web** wm:W16 O, wm:W17 O, wm:R3 P; **apple** am:A16 O, ga:G3 O; **android** dm:A24 O | partial (web partial; apple open; android open) | P03, P04, P05, P07 |
| I011 | major | A finished drama plays in the one player: lock screen, seek, memory, interruptions (Apple) | **apple** ga:G1 O, ga:G2 O, ga:R6 O | open | P05 |
| I012 | major | Make-flow acts that destroy work ask first and can be undone | **web** wm:W34 P; **apple** am:A21 O, am:A22 O; **android** dm:A17 P, dm:A23 O | partial (web partial; apple open; android partial) | P04, P06, P07 |
| I013 | major | Deleting a sound of your own has no confirm or check | **android** dm:A36 O; **apple** ga:G6 O | open | P06, P07 |
| I014 | major | Adding a sound where none is printed is not discoverable | **web** wm:W18 O, wm:W19 O; **android** dm:A35 O; **apple** ga:G5 O | open | P04, P06, P07 |
| I015 | major | A deleted or made mark cannot be undone | **web** gw:G09 O, gw:G15 O; **apple** ga:G13 O | open | P04, P06 |
| I016 | major | Marks and casting by ear need the keyboard | **web** gw:G02 O, gw:R2 O, gw:G17 O | open | P04 |
| I017 | major | Better Voices sheet interrupts first launch, a join link and a first read | **web** gw:G01 O; **apple** am:A28 O, ga:G21 O | open | P04, P06 |
| I018 | major | Own scripts: accepted formats, refusals that name something | **web** wm:W23 O, gw:G24 O; **apple** ga:G17 O; **android** dm:A39 O | open | P04, P06, P07 |
| I019 | major | The reader toolbar is crowded and Record hides until a part is chosen | **apple** am:A32 O, am:A33 O; **android** dm:A28 O, dm:A29 O | open | P06, P07 |
| I020 | major | One primary-button form, one Record form, one filled color | **apple** am:A34 O; **android** dm:A27 O; **web** wl:WL-33 O | open | P13 |
| I021 | major | Controls on the recording surface are named for screen readers | **web** wm:W30 P, gw:G13 O; **apple** am:A36 P, ga:G7 O; **android** dm:A40 F | partial (web partial; apple partial; android fixed) | P04, P06 |
| I022 | major | Touch targets under 44 pt (36 px rows and chips) | **web** wm:W31 P, gw:G11 O, gw:G12 O, wl:WL-23 O, gv:GL-14 D; **apple** al:F8 O; **android** dl:F33 O | partial (web partial; apple open; android open) | P04, P09, P11, P12 |
| I023 | minor | Large text clips or truncates | **apple** am:A35 P, ga:G20 O; **android** dl:F35 O | partial (apple partial; android open) | P06, P11 |
| I024 | major | The first take is taught by the controls and starts in the easy mode | **apple** am:A9 P, am:A10 O, am:R2 O; **android** dm:A15 O | partial (apple partial; android open) | P13 |
| I025 | major | The words sweep: one name for each thing (Decision 2.15, retired list) | **web** gw:G05 O, gw:G21 O, wl:WL-21 O, wl:WL-22 O, wl:WL-34 O, gv:GL-16 O; **apple** am:A26 O, am:R5 O, ga:G22 O, ga:G26 O, al:F16 O; **android** dm:A41 O, dm:A33 O, dl:F36 O | open | P08 |
| I026 | major | The old recorder is dead code and still routed | **apple** am:A25 O; **android** dm:A44 O | open | P06, P07 |
| I027 | major | Record This opens a page that records nothing, and is named two ways | **web** gw:G22 O; **apple** ga:G9 O | open | P13 |
| I028 | major | Export my data and History export: heavy, no busy state, crash or hang | **web** gw:G04 O; **apple** ga:G28 O, gz:G18 O; **android** gd:G16 O | open | P04, P06, P09, P10 |
| I029 | minor | End room has no confirm; a guest is never told the room ended | **web** gw:G23 O, wl:WL-31 O; **android** dl:F37 O | open | P04, P11, P12 |
| I030 | major | A show page and a row Play always give a result or a reason | **apple** al:F1 O, al:F2 O; **android** dl:F2 F, dl:F28 O; **web** wl:WL-04 F, wl:WL-05 F, wl:WL-06 F | partial (apple open; android partial; web fixed) | P09, P11 |
| I031 | major | A show page has a Play | **web** wl:WL-13 F; **android** dl:F15 F | fixed | - |
| I032 | minor | A sleep timer that ran out while paused stops playback after Play | **apple** al:F20 O; **android** dl:F25 O | open | P09, P11 |
| I033 | minor | The Voices search covers only the 300 most heard | **web** wl:WL-26 O; **apple** al:F25 O | open | P09, P12 |
| I034 | major | A downloaded row or check mark deletes on one tap | **apple** al:F10 O, gz:G26 O; **android** dl:F11 F, gd:G27 O | partial (apple open; android partial) | P09, P10 |
| I035 | major | Delete downloaded voices asks first | **apple** ga:G10 O; **android** dl:F12 F | partial (apple open; android fixed) | P06 |
| I036 | major | Filters offer choices that give nothing; counts and grid disagree | **apple** al:F9 O; **android** dl:F3 F, dl:F4 F, dl:F5 F | partial (apple open; android fixed) | P09 |
| I037 | major | A link opened while the player covers the screen lands underneath | **apple** al:F15 O; **android** gd:G4 O | open | P09, P10 |
| I038 | minor | Links: paths claimed, parsed and landed on | **apple** gz:G23 O, gz:G24 O, gz:G25 O; **android** gd:G13 O, gd:G18 O, gd:G19 O | open | P09, P10 |
| I039 | major | Downloads honor the clean-episodes rule (Decision 071) | **apple** gz:G27 O; **android** gd:G1 O | open | P09, P10 |
| I040 | major | A download that fails says why, retries, resumes and checks free space | **apple** gz:G9 O, gz:G10 O, gz:G28 O; **android** gd:G5 O, gd:G6 O | open | P09, P10 |
| I041 | minor | Account notices: delete-account words match what is deleted | **apple** gz:G17 O; **android** gd:G15 O; **worker/catalog** gc:WK-16 O | open | P01, P09, P10 |
| I042 | minor | "Sign-in is not available in this build" reads as a defect | **apple** al:F26 O, gz:G29 O | open | P09 |
| I043 | major | A list or start that fails is silent to the driver, and the car cannot reach the phone player | **apple** gz:G4 O, gz:G12 O, gz:G13 O; **android** gd:G24 O | open | P09, P10 |
| I044 | major | Radio that cannot load does nothing, and an empty radio is black | **web** gv:GL-05 O; **android** gd:G11 O | open | P10, P12 |
| I045 | minor | Reduce Motion is read once | **web** gv:GL-13 O; **android** gd:G12 O | open | P10, P12 |
| I046 | major | Smart TV (web): Back, disclosures and text floor | **web** wl:WL-08 O, wl:WL-09 O, wl:WL-10 O, gv:GL-01 D, gv:GL-02 D, gv:GL-03 D | open | P12 |
| I047 | major | The site has no icon, favicon or manifest icons | **web** wl:WL-15 O, gv:GL-04 D | open | P12 |
| I048 | minor | A missing address is a bare line | **web** wl:WL-30 O, gv:GL-10 D | open | P12 |
| I049 | major | TV focus: return to where the viewer was, and a ring on every control (Android) | **android** dl:F6 O, dl:F7 O, dl:F23 O | open | P10 |
| I050 | major | Apple TV cards and rows that take focus and do nothing | **apple** al:F19 O, ga:G4 O, ga:G25 O | open | P05, P09 |
| I051 | major | Mac menu bar: bare keys, doubled shortcuts, missing and dead commands | **apple** gz:G2 O, gz:G3 O, gz:G7 O, gz:G8 O, gz:G19 O, gz:G20 O, gz:G21 O, gz:G22 O, al:F22 O, al:F23 O, al:F24 O | open | P09 |
| I052 | major | Mac transport bar and sidebar fit and rotor | **apple** al:F6 O, gz:G30 O | open | P09 |
| I053 | minor | Stations: a chosen year or tune shows no state and is forgotten | **web** wl:WL-28 O; **android** dl:F31 O; **apple** al:F27 O | open | P09, P11, P12 |
| I054 | major | "Listening live" stays lit after scrubbing or skipping | **apple** al:F13 O; **android** dl:F20 F | partial (apple open; android fixed) | P09 |
| I055 | major | The queue cannot be seen or changed from the player | **apple** al:F12 O; **android** dl:F30 O | open | P09, P11 |
| I056 | blocker | Roku channel left out of 1.3.0 | **roku** gr:RK-01 W, gr:RK-02 W, gr:RK-03 W, gr:RK-04 W, gr:RK-05 W, gr:RK-06 W, gr:RK-07 W, gr:RK-08 W, gr:RK-09 W, gr:RK-10 W, gr:RK-11 W, gr:RK-12 W, gr:RK-13 W, gr:RK-14 W, gr:RK-15 W, gr:RK-16 W, gr:RK-17 W, gr:RK-18 W, gr:RK-19 W, gr:RK-20 W | wont-fix | - |
| I057 | major | Sharing a play already recorded resets every part to open | **web** wm:W09 O | open | P01 |
| I058 | major | Your line is never announced: the studio writes to an element that does not exist | **web** wm:W15 F | fixed | - |
| I059 | major | Going offline mid-session: recording continues, but every shared screen shows a generic failure and the class page's buttons freez | **web** wm:W27 F | fixed | - |
| I060 | minor | Literal font sizes outside the type tokens in the plays and reader styles | **web** wm:W32 O | open | P04 |
| I061 | minor | Recording as appears twice with different reach, and the name asked at Share is a third | **web** wm:W33 O | open | P04 |
| I062 | minor | A production row that is shared loses its progress | **web** wm:W35 O | open | P04 |
| I063 | minor | Own-sound timer and error edges | **web** wm:W37 O | open | P04 |
| I064 | minor | Your parts does not show a just-recorded take's state until the page is redrawn | **web** wm:W39 O | open | P04 |
| I065 | minor | The Takes sheet in a reading repaints every 2 seconds | **web** wm:W40 O | open | P04 |
| I066 | blocker | Your Parts > Record opens a list of lines with no recorder | **apple** am:A1 F | fixed | - |
| I067 | major | Apple TV: play tiles take focus and open nothing, and no screen says where plays are made | **apple** am:A18 O | open | P06 |
| I068 | major | Closing the reader during a take throws the take away without a word | **apple** am:A23 O | open | P06 |
| I069 | major | The studio lost the recorder's rehearsal aids and the device voice's speed | **apple** am:A24 O | open | P06 |
| I070 | major | A scene card looks like a tile but makes a production and opens its cast sheet | **apple** am:A27 O | open | P13 |
| I071 | minor | Inviting takes two different buttons both named "Invite", after an age question and a name alert | **apple** am:A29 O | open | P06 |
| I072 | minor | After taking a part from an invitation the person lands in the Library tab | **apple** am:A30 O | open | P06 |
| I073 | minor | Recast All sits with the destructive buttons and reshuffles every voice with one tap | **apple** am:A37 O | open | P06 |
| I074 | minor | A production started and left without a take loses the name typed for its part | **apple** am:A38 O | open | P06 |
| I075 | minor | Mac: recording spreads across three windows | **apple** am:A40 O | open | P06 |
| I076 | blocker | ANDROID-DESIGN says the Android recording and sharing paths have never run on a device | **android** dm:A09 O | open | P07 |
| I077 | major | The sound library is absent in this build, and the board still offers to search it | **android** dm:A20 O | open | P07 |
| I078 | major | The casting board loses unsaved casting on Back and shows raw line ids | **android** dm:A22 O | open | P07 |
| I079 | major | The read room hides its three modes and five other verbs under a text button named "Reading" | **android** dm:A26 O | open | P07 |
| I080 | major | A TV swallows every make-flow link without a word | **android** dm:A30 F | fixed | - |
| I081 | minor | The cast sheet is blank when the production's script is not ready | **android** dm:A31 O | open | P07 |
| I082 | minor | Listen through can do nothing | **android** dm:A32 O | open | P07 |
| I083 | minor | Text, Layout, "Scroll" is shown selected in the studio while pages are drawn | **android** dm:A34 O | open | P07 |
| I084 | minor | Two record labels in Sound, and a clipped stepper value | **android** dm:A37 O | open | P07 |
| I085 | minor | An unfinished script can be deleted only by tapping its title | **android** dm:A38 O | open | P07 |
| I086 | minor | Library's "Marks" row is drawn like a link and opens nothing | **android** dm:A42 O | open | P07 |
| I087 | minor | Part cards on a phone: long verbs and voice names in a 136 dp column | **android** dm:A43 O | open | P13 |
| I088 | major | Changing any filter, scope or side throws keyboard focus to the page heading and scrolls to the top | **web** wl:WL-01 F | fixed | - |
| I089 | major | Back never returns to where you were: the list restarts at the top with only its first page | **web** wl:WL-02 F | fixed | - |
| I090 | major | Listening live on Stations is an empty dark pill: its color is an undefined variable | **web** wl:WL-03 F | fixed | - |
| I091 | major | On a phone, Browse puts more than a full screen of controls above the first show | **web** wl:WL-07 O | open | P12 |
| I092 | major | Home and Stations rebuild themselves every 15 seconds, dropping focus and closing an open Year menu | **web** wl:WL-11 F | fixed | - |
| I093 | major | Opening a show, an episode or a person never moves focus to its heading | **web** wl:WL-12 F | fixed | - |
| I094 | major | Choosing a different recording does nothing you can see or hear | **web** wl:WL-14 F | fixed | - |
| I095 | major | Space pauses the player when you open a disclosure or pick a year | **web** wl:WL-17 O | open | P12 |
| I096 | major | Radio mode hides Close, Play and the scrubber from touch screen-reader users after 4 seconds | **web** wl:WL-18 O | open | P12 |
| I097 | major | A tab left open never sees a new catalog, and after about four days every station reads "nothing on" | **web** wl:WL-19 O | open | P12 |
| I098 | major | Search's whole result list is a live region | **web** wl:WL-20 O | open | P12 |
| I099 | minor | This day in radio: year bars are about 10 px wide, and the focused bar looks the same as the chosen one | **web** wl:WL-24 O | open | P12 |
| I100 | minor | Search says "23 people" and shows eight, with no way to the rest | **web** wl:WL-25 O | open | P12 |
| I101 | minor | An episode with no recording opens as "This did not load." with a Try again that can never work | **web** wl:WL-27 O | open | P12 |
| I102 | minor | Surprise's "An evening" plays one episode and opens nothing | **web** wl:WL-29 O | open | P12 |
| I103 | minor | The mini player's button hides what is playing from screen readers | **web** wl:WL-32 O | open | P12 |
| I104 | minor | The decade-by-genre chart is announced as a broken grid | **web** wl:WL-35 O | open | P12 |
| I105 | minor | Single-letter player keys cannot be turned off | **web** wl:WL-36 O | open | P12 |
| I106 | minor | Harness doors work on the live site | **web** wl:WL-37 O | open | P12 |
| I107 | minor | Small state lies at the edges | **web** wl:WL-38 O | open | P12 |
| I108 | minor | Static pages' dark browser bar is a different color from the app's, and "End room" does not ask | **web** wl:WL-39 O | open | P12 |
| I109 | major | Apple TV in Light appearance: focus rings, AirPlay and Sign in with Apple are white on white | **apple** al:F3 O | open | P09 |
| I110 | major | Apple TV: typing in Search does nothing on the Plays scope | **apple** al:F4 O | open | P09 |
| I111 | major | Apple TV: "No matches" appears on the first letter typed | **apple** al:F5 O | open | P09 |
| I112 | major | Apple TV: Library's Radio row uses `.buttonStyle(.plain)` | **apple** al:F7 O | open | P09 |
| I113 | major | Apple TV: the transport row is one fixed-size line of up to eleven labeled buttons | **apple** al:F11 O | open | P09 |
| I114 | minor | Pushed pages load forever when the catalog cannot open | **apple** al:F14 O | open | P09 |
| I115 | minor | A listener's search offers "Add a Script" | **apple** al:F17 O | open | P09 |
| I116 | minor | Apple TV: About Ear Drama has nothing focus can land on | **apple** al:F18 O | open | P09 |
| I117 | minor | Lists that can be emptied have no empty state, and History does not refresh | **apple** al:F21 O | open | P09 |
| I118 | minor | One glyph, four meanings; and the Level toggle has no visible name | **apple** al:F28 O | open | P09 |
| I119 | minor | Apple TV: person page's order button names the state, not the action | **apple** al:F29 O | open | P09 |
| I120 | minor | 0 min in | **apple** al:F30 O | open | P09 |
| I121 | minor | VoiceOver never hears the time remaining; the TV's year strip cannot be changed | **apple** al:F31 O | open | P09 |
| I122 | minor | iPhone Search: the empty state is laid over the genre field | **apple** al:F32 O | open | P09 |
| I123 | minor | Apple TV Home: "All" beside Most heard voices is hard to reach | **apple** al:F33 O | open | P09 |
| I124 | minor | Stubs: the watch shows raw ids; CarPlay lists go stale | **apple** al:F34 O | open | P09 |
| I125 | major | Full lists from Library open with their first rows under the top bar | **android** dl:F1 F | fixed | - |
| I126 | major | TV, A to Z: twenty-seven letter chips stand between Network and the decades | **android** dl:F8 O | open | P10 |
| I127 | major | Sheets, cards, switches and snackbars wear Material's baseline lavender-grey | **android** dl:F9 F | fixed | - |
| I128 | major | Play's icon touches its label on the episode page | **android** dl:F10 F | fixed | - |
| I129 | major | Home is built from nothing at every cold start, behind two spinners and two network fetches | **android** dl:F13 O | open | P11 |
| I130 | major | Typed search narrows only the first 1,000 episode matches | **android** dl:F14 P | partial | P11 |
| I131 | major | On a phone the episode page's Play is below the first screen | **android** dl:F16 P | partial | P11 |
| I132 | major | R22 is not met: the episode's head is not the show's control | **android** dl:F17 O | open | P11 |
| I133 | major | Nothing says an episode has been heard, is in progress, or is downloaded | **android** dl:F18 O | open | P11 |
| I134 | major | A started episode can never be removed from Continue or Up next | **android** dl:F19 O | open | P11 |
| I135 | major | Stations draws Listen live as an outlined play circle, the reverse of the rule and of every other Play | **android** dl:F21 F | fixed | - |
| I136 | major | TV: the mini player, and so speed and sleep, may be out of the D-pad's reach | **android** dl:F22 O | open | P10 |
| I137 | minor | The sleep timer set to "End of this episode" shows no sign that it is set | **android** dl:F24 O | open | P11 |
| I138 | minor | Speed is forgotten when the app restarts | **android** dl:F26 O | open | P11 |
| I139 | minor | After the app is killed with the player open, it returns to a sheet saying "Nothing is playing." | **android** dl:F27 O | open | P11 |
| I140 | minor | The media notification opens the app, not the player | **android** dl:F29 O | open | P11 |
| I141 | minor | Home's date is fixed when the screen is first drawn | **android** dl:F32 O | open | P11 |
| I142 | minor | The letter rail is taller than a small or landscape screen | **android** dl:F34 O | open | P11 |
| I143 | minor | Dead rows and missing haptics in Library | **android** dl:F38 O | open | P11 |
| I144 | minor | Back at the root of Search, Record or Library leaves the app | **android** dl:F39 O | open | P10 |
| I145 | minor | Not launch-ready pieces | **android** dl:F40 O | open | P11 |
| I146 | major | Listen Together's sheet drops keyboard focus every time the member count changes | **web** gw:G03 O | open | P04 |
| I147 | major | A refusal in the cast-by-ear bar is written into a one-line, ellipsized slot | **web** gw:G06 O | open | P04 |
| I148 | major | Library > Classes hides "Waits for the school's consent" behind an ellipsis | **web** gw:G07 O | open | P04 |
| I149 | major | Cast by ear on a phone in landscape leaves almost no page: the dock has no height rules | **web** gw:G10 O | open | P04 |
| I150 | minor | Explanatory captions the owner's rule forbids | **web** gw:G14 O | open | P04 |
| I151 | minor | The voice settings' Kokoro control can paint a stale state | **web** gw:G16 O | open | P04 |
| I152 | minor | The "Hear {part}" button and line counts exist only at 860 px and wider | **web** gw:G18 O | open | P04 |
| I153 | minor | Two voice sheets can say "No voice" with no way forward on a managed Chromebook | **web** gw:G19 O | open | P04 |
| I154 | minor | The studio footer at 320 px: Done plus four icon buttons plus the record button | **web** gw:G20 O | open | P04 |
| I155 | minor | A sound pack download that fails for space reads "Try again" forever | **web** gw:G25 O | open | P04 |
| I156 | minor | Decoded sounds are cached for the life of the page | **web** gw:G26 O | open | P04 |
| I157 | minor | The class page's "Export class" writes names and takes to Downloads with no notice | **web** gw:G27 O | open | P04 |
| I158 | minor | `Together` sheet: member line is replaced whole, so a screen reader re-reads it each poll | **web** gw:G28 O | open | P04 |
| I159 | minor | Home's "Try a line" starts an ear drama on first press, and the retry text says "production" | **web** gw:G29 O | open | P04 |
| I160 | minor | Dark-mode and undefined-variable checks found nothing to fix (recorded so nobody re-checks) | **web** gw:G30 W | wont-fix | - |
| I161 | minor | Turning off every voice in Library Voices changes nothing, and the switches say otherwise | **apple** ga:G11 O | open | P06 |
| I162 | minor | Hear is dimmed on every voice row with no reason when today's scene is not loaded | **apple** ga:G12 O | open | P06 |
| I163 | minor | Cast by Ear's Done refusal is 2.5 seconds of grey subtitle | **apple** ga:G14 O | open | P06 |
| I164 | minor | Try Again under "Leave SharePlay to play this." creates a kept script | **apple** ga:G15 O | open | P06 |
| I165 | minor | Own-script Cut places the cut by a hard-coded 4.5 pt per character | **apple** ga:G16 O | open | P06 |
| I166 | minor | Report Script closes on failure and sends twice on a double tap | **apple** ga:G18 O | open | P06 |
| I167 | minor | Search > Ear dramas hides a failed "Show more" and a stale cache | **apple** ga:G19 O | open | P06 |
| I168 | minor | Apple TV pairing asks the server every 2 seconds whatever the answer | **apple** ga:G23 O | open | P06 |
| I169 | minor | Apple TV Library says "Nothing played yet" above a list of ear dramas | **apple** ga:G24 O | open | P06 |
| I170 | minor | Mac: "Save as Text" and "Save as Text..." sit side by side on an own script | **apple** ga:G27 O | open | P06 |
| I171 | minor | Pitch and Speed in the voice picker stay enabled looking while "Not Read" greys them, and the preview dims with no reason on a dir | **apple** ga:G29 O | open | P06 |
| I172 | minor | A part's "Leave Out" and "Not a Part" in Parts have no confirm and are undoable only by the toolbar Undo | **apple** ga:G30 O | open | P06 |
| I173 | major | Smart TV: Left and Right on the Now Playing slider move focus instead of seeking, and a radio knob does both | **web** gv:GL-06 O | open | P12 |
| I174 | major | Smart TV packages leave out `fonts/`, `art/` and every script `index.html` does not name | **web** gv:GL-07 O | open | P12 |
| I175 | minor | One or two letters of a search are silently ignored | **web** gv:GL-08 O | open | P12 |
| I176 | minor | Home and lists fire one `role="alert"` per failed shelf | **web** gv:GL-09 O | open | P12 |
| I177 | minor | Smart TV: the Voices scope is hidden, so people cannot be browsed | **web** gv:GL-11 O | open | P12 |
| I178 | minor | Radio mode's first push button is named "Dial", which says nothing | **web** gv:GL-12 O | open | P12 |
| I179 | minor | The take-down form refuses in a line under the button and moves nothing | **web** gv:GL-15 O | open | P12 |
| I180 | minor | The disclosure arrows on Stations' runs are CSS text glyphs | **web** gv:GL-17 O | open | P12 |
| I181 | minor | The radio reads the theme once when it is mounted, so a theme change leaves the set drawn for the old room | **web** gv:GL-18 O | open | P12 |
| I182 | minor | Radio knobs claim the mouse wheel anywhere near them | **web** gv:GL-19 O | open | P12 |
| I183 | minor | The packaged TV icons are placeholders, and the webOS icon color is the recording red | **web** gv:GL-20 O | open | P12 |
| I184 | major | CarPlay will not connect when the entitlement lands: the scene manifest never says multiple scenes | **apple** gz:G1 O | open | P09 |
| I185 | major | No Siri, Shortcuts, widget, Handoff or Spotlight on any Apple platform; the car's voice path is written and unreachable | **apple** gz:G5 O | open | P09 |
| I186 | major | Mac: `onOpenURL` on a `WindowGroup` opens a new main window per link, and each main window shares one navigation state | **apple** gz:G6 O | open | P09 |
| I187 | minor | CarPlay never reconciles downloads or catalog when the car launches the app with no phone window | **apple** gz:G11 O | open | P09 |
| I188 | minor | Apple Watch stub: never populated, shows raw ids, and is not shipped | **apple** gz:G14 O | open | P09 |
| I189 | minor | Top Shelf: an item with no allowed picture is a blank tile, and Play does not play | **apple** gz:G15 O | open | P09 |
| I190 | minor | Top Shelf order and staleness rest on the TV staying on the Continue task | **apple** gz:G16 O | open | P09 |
| I191 | minor | iPhone Duo: closing the phone with the player in `panes` presentation is decided once, and a fold during `Add a Script` or the rea | **apple** gz:G31 O | open | P09 |
| I192 | major | The Fire TV GMS audit passes without checking anything, and the app carries GMS code unflavored | **android** gd:G2 O | open | P10 |
| I193 | major | Fire OS 7 devices cannot install: minSdk 29 | **android** gd:G3 O | open | P10 |
| I194 | major | No notification permission on Android 13+: the playback notification, and every later one, is never asked for | **android** gd:G7 O | open | P10 |
| I195 | major | Android Auto "play X" with no match plays something else, silently | **android** gd:G8 O | open | P10 |
| I196 | major | A new phone loses every recording, script and mark: backup is off while the backup rules assume it is on | **android** gd:G9 O | open | P10 |
| I197 | minor | Cast: the Level volume control stays live in a session where it does nothing | **android** gd:G10 O | open | P10 |
| I198 | minor | Sign in with Apple's state lives in memory only | **android** gd:G14 O | open | P10 |
| I199 | minor | Configuration changes the Activity does not handle recreate it | **android** gd:G17 O | open | P10 |
| I200 | minor | Car folders say "1 episodes" | **android** gd:G20 O | open | P10 |
| I201 | minor | The TV banner is a placeholder: a flat slate field with a default sans-serif title | **android** gd:G21 O | open | P10 |
| I202 | minor | The 10-foot type floor is the phone ramp | **android** gd:G22 O | open | P10 |
| I203 | minor | The Wear OS module is a screen that never changes | **android** gd:G23 W | wont-fix | - |
| I204 | minor | Radio mode on a phone: the radio's controls are gestures only for sighted touch, and the chrome fades under TalkBack's focus delay | **android** gd:G25 O | open | P10 |
| I205 | minor | The Cast button is only in the full player | **android** gd:G26 O | open | P10 |
| I206 | minor | The Downloads empty state in Library explains instead of stating a fact | **android** gd:G28 O | open | P10 |
| I207 | blocker | Most of the "shows" are single uploads, and most of the catalog has no date | **worker/catalog** gc:CT-01 O | open | P02 |
| I208 | blocker | Undated, plainly modern recordings are shown as "No rights claim known" | **worker/catalog** gc:CT-02 O | open | P02 |
| I209 | major | The same broadcast appears twice, under two titles or two dates | **worker/catalog** gc:CT-03 O | open | P02 |
| I210 | major | A series' date range disagrees with its own episodes, and 29 series collapse to one date | **worker/catalog** gc:CT-04 O | open | P02 |
| I211 | major | One show under several names and keys | **worker/catalog** gc:CT-05 O | open | P02 |
| I212 | major | Pictures that are film or TV stills, or of the wrong person | **worker/catalog** gc:CT-06 O | open | P02 |
| I213 | major | Out-of-scope music, concerts, jingles and speeches are still in the catalog | **worker/catalog** gc:CT-07 O | open | P02 |
| I214 | major | Non-US productions are shown although the catalog's own rule hides them | **worker/catalog** gc:CT-08 O | open | P02 |
| I215 | major | Raw file codes, cut-off words and uploader tags survive in titles | **worker/catalog** gc:CT-09 O | open | P02 |
| I216 | major | Series names that are file names, label numbers or typos | **worker/catalog** gc:CT-10 O | open | P02 |
| I217 | major | Genres: a third have none, and the visible ones are often wrong | **worker/catalog** gc:CT-11 O | open | P02 |
| I218 | major | Compilations and uploader collections are shown as series | **worker/catalog** gc:CT-12 O | open | P02 |
| I219 | major | Network, credits and sponsor are missing for most episodes, and some networks are not networks | **worker/catalog** gc:CT-13 O | open | P02 |
| I220 | major | Large commercially owned or television programs sit in the catalog as "no rights claim known" | **worker/catalog** gc:CT-14 O | open | P02 |
| I221 | minor | Public domain wording | **worker/catalog** gc:CT-15 O | open | P02 |
| I222 | minor | Episodes whose first copy is Ogg or Opus | **worker/catalog** gc:CT-16 O | open | P02 |
| I223 | minor | Lengths at the edges | **worker/catalog** gc:CT-17 O | open | P02 |
| I224 | minor | Audio liveness is fine in the sample | **worker/catalog** gc:CT-18 W | wont-fix | - |
| I225 | major | A class code is the only secret, and anyone holding it can take a student's seat | **worker/catalog** gc:WK-01 O | open | P01 |
| I226 | major | Two members can claim the same part at once, and the second silently wins | **worker/catalog** gc:WK-02 O | open | P01 |
| I227 | major | The free-plan budget is not measured for the held polls | **worker/catalog** gc:WK-03 O | open | P01 |
| I228 | major | Nothing tests the free plan's 10 ms CPU limit | **worker/catalog** gc:WK-04 O | open | P01 |
| I229 | major | One account can fill the shared script store for everyone | **worker/catalog** gc:WK-05 O | open | P01 |
| I230 | major | The name gate refuses real surnames | **worker/catalog** gc:WK-06 O | open | P01 |
| I231 | major | A dismissed report still hides a take from every open-invite viewer, forever | **worker/catalog** gc:WK-07 O | open | P01 |
| I232 | minor | The identity-token nonce is optional | **worker/catalog** gc:WK-08 O | open | P01 |
| I233 | minor | A lost refresh response signs the person out everywhere | **worker/catalog** gc:WK-09 O | open | P01 |
| I234 | minor | Reports have no volume cap and cannot be rate-limited by target | **worker/catalog** gc:WK-10 O | open | P01 |
| I235 | minor | Take-down form: unbounded body and a storage-fill route | **worker/catalog** gc:WK-11 O | open | P01 |
| I236 | minor | Reading-room and Listen Together codes are guessable at the stated limits | **worker/catalog** gc:WK-12 O | open | P01 |
| I237 | minor | The 13-and-over gate for individual publishing is the client's alone | **worker/catalog** gc:WK-13 O | open | P01 |
| I238 | minor | Account notices that reach no one, and a class that ends without warning | **worker/catalog** gc:WK-14 O | open | P01 |
| I239 | minor | Account deletion is two steps, not one transaction | **worker/catalog** gc:WK-15 O | open | P01 |
| I240 | minor | Origin `null` is refused, so smart-TV web packages cannot reach the Worker | **worker/catalog** gc:WK-17 O | open | P01 |
| I241 | minor | Old clients (1.2.9) after Decision 098: no defect found, two things to watch | **worker/catalog** gc:WK-18 O | open | P01 |
| I242 | minor | `docs/WORKER.md` is stale on Durable Objects and free-plan numbers | **worker/catalog** gc:WK-19 O | open | P01 |
| I243 | minor | Error shape is not one shape | **worker/catalog** gc:WK-20 O | open | P01 |
| I244 | minor | Test coverage gaps against the routes | **worker/catalog** gc:WK-21 O | open | P01 |

## Appendix: every finding

| finding | issue | state | note |
|---|---|---|---|
| wm:W01 | I001 | fixed | fixed 8c09b7c0 (1.2.15) |
| wm:W02 | I001 | fixed | fixed 8c09b7c0 (1.2.15) |
| wm:W03 | I005 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W04 | I003 | fixed | fixed 3a466269 (1.2.24) |
| wm:W05 | I002 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W06 | I002 | partial | typed room code in a class reading still asks for the class code (Worker seat_required answer; P01) |
| wm:W07 | I003 | fixed | fixed 3a466269 (1.2.24) |
| wm:W08 | I003 | fixed | fixed 3a466269 (1.2.24) |
| wm:W09 | I057 | open |  |
| wm:W10 | I003 | fixed | fixed 3a466269 (1.2.24) |
| wm:W11 | I003 | fixed | fixed 3a466269 (1.2.24) |
| wm:W12 | I007 | fixed | fixed bda39ff7 (1.2.16) |
| wm:W13 | I007 | fixed | fixed bda39ff7 (1.2.16) |
| wm:W14 | I009 | fixed | fixed 613c36e0 (1.2.26) |
| wm:W15 | I058 | fixed | fixed bda39ff7 (1.2.16) |
| wm:W16 | I010 | open |  |
| wm:W17 | I010 | open |  |
| wm:W18 | I014 | open |  |
| wm:W19 | I014 | open |  |
| wm:W20 | I004 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W21 | I006 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W22 | I001 | fixed | fixed 8c09b7c0 (1.2.15) |
| wm:W23 | I018 | open |  |
| wm:W24 | I004 | open |  |
| wm:W25 | I006 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W26 | I008 | fixed | fixed bda39ff7 (1.2.16) |
| wm:W27 | I059 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W28 | I004 | open |  |
| wm:W29 | I007 | fixed | fixed bda39ff7 (1.2.16) |
| wm:W30 | I021 | partial | closed for the recording surfaces (bda39ff7); other icon-only controls remain |
| wm:W31 | I022 | partial | closed for the recording surfaces (bda39ff7); targets found by gap G11, G12 remain |
| wm:W32 | I060 | open |  |
| wm:W33 | I061 | open |  |
| wm:W34 | I012 | partial | Delete unused takes asks (3a466269); other destructive acts remain |
| wm:W35 | I062 | open |  |
| wm:W36 | I006 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W37 | I063 | open |  |
| wm:W38 | I006 | fixed | fixed f7c5b4dc (1.2.17) |
| wm:W39 | I064 | open |  |
| wm:W40 | I065 | open |  |
| wm:R1 | I001 | fixed | fixed 8c09b7c0 (1.2.15) |
| wm:R2 | I003 | fixed | fixed 3a466269 (1.2.24) |
| wm:R3 | I010 | partial | Recorded stage and file not built (Decision 100) |
| wm:R4 | I009 | fixed | fixed 613c36e0 (1.2.26) |
| wm:R5 | I006 | fixed | fixed f7c5b4dc (1.2.17) |
| am:A1 | I066 | fixed | fixed 0e5b4dbc (1.2.18) |
| am:A2 | I001 | fixed | fixed 0fbe4eea (1.2.20) |
| am:A3 | I004 | partial | second-production half closed (629bae93); the account refusal for shared signed-out devices (Decision 099) remains |
| am:A4 | I002 | fixed | fixed 0fbe4eea (1.2.20) |
| am:A5 | I008 | fixed | fixed 0e5b4dbc (1.2.18) |
| am:A6 | I008 | fixed | fixed 0e5b4dbc (1.2.18) |
| am:A7 | I003 | fixed | fixed 629bae93 (1.2.23) |
| am:A8 | I003 | fixed | fixed 629bae93 (1.2.23) |
| am:A9 | I024 | partial | named in a6ac2f33 but the first-take mode is not verified; first take still starts in Run through (unverified) |
| am:A10 | I024 | open |  |
| am:A11 | I004 | open |  |
| am:A12 | I002 | fixed | fixed 0fbe4eea (1.2.20) |
| am:A13 | I006 | open |  |
| am:A14 | I002 | fixed | fixed 0fbe4eea (1.2.20) |
| am:A15 | I003 | fixed | fixed 629bae93 (1.2.23) |
| am:A16 | I010 | open |  |
| am:A17 | I005 | open |  |
| am:A18 | I067 | open |  |
| am:A19 | I007 | partial | record control keeps its sentence and Open Settings (0e5b4dbc E3); gate retry and restricted-mic wording unverified |
| am:A20 | I009 | fixed | fixed a6ac2f33 (1.2.28; retired in its text, not named by id: unverified) |
| am:A21 | I012 | open |  |
| am:A22 | I012 | open |  |
| am:A23 | I068 | open |  |
| am:A24 | I069 | open |  |
| am:A25 | I026 | open |  |
| am:A26 | I025 | open |  |
| am:A27 | I070 | open |  |
| am:A28 | I017 | open |  |
| am:A29 | I071 | open |  |
| am:A30 | I072 | open |  |
| am:A31 | I001 | fixed | fixed 0fbe4eea (share card on every code; not named by id: unverified) |
| am:A32 | I019 | open |  |
| am:A33 | I019 | open |  |
| am:A34 | I020 | open |  |
| am:A35 | I023 | partial | record glyph follows Dynamic Type (0e5b4dbc); literal sizes and one-line buttons remain |
| am:A36 | I021 | partial | recording status marked as updating (0e5b4dbc); disabled takes chip remains |
| am:A37 | I073 | open |  |
| am:A38 | I074 | open |  |
| am:A39 | I009 | fixed | fixed a6ac2f33 (1.2.28; retired in its text, not named by id: unverified) |
| am:A40 | I075 | open |  |
| am:R1 | I001 | fixed | fixed 0fbe4eea (1.2.20) |
| am:R2 | I024 | open |  |
| am:R3 | I004 | open |  |
| am:R4 | I009 | fixed | fixed 0e5b4dbc (1.2.18) |
| am:R5 | I025 | open |  |
| dm:A01 | I001 | fixed | fixed 72fe84d9 (1.2.22) |
| dm:A02 | I001 | fixed | fixed 72fe84d9 (1.2.22) |
| dm:A03 | I006 | open |  |
| dm:A04 | I008 | fixed | fixed d32ffdee (1.2.19) |
| dm:A05 | I007 | fixed | fixed d32ffdee (1.2.19) |
| dm:A06 | I003 | fixed | fixed db0f5d0b (1.2.25) |
| dm:A07 | I006 | open |  |
| dm:A08 | I007 | fixed | fixed d32ffdee (1.2.19) |
| dm:A09 | I076 | open |  |
| dm:A10 | I002 | fixed | fixed 72fe84d9 (1.2.22) |
| dm:A11 | I002 | partial | closed for links (72fe84d9); the name is still thrown away and a typed room code asks a class code (P01 for seat names) |
| dm:A12 | I003 | fixed | fixed db0f5d0b (1.2.25) |
| dm:A13 | I003 | fixed | fixed db0f5d0b (1.2.25) |
| dm:A14 | I003 | fixed | fixed db0f5d0b (1.2.25) |
| dm:A15 | I024 | open |  |
| dm:A16 | I009 | fixed | fixed 33fb177f (1.2.29; mic check; not named by id: unverified) |
| dm:A17 | I012 | partial | safety only: Discard the run asks (d32ffdee); the other two delete paths and names remain |
| dm:A18 | I004 | partial | parts half closed (db0f5d0b); signed-out sign-in prompt belongs to Decision 099 |
| dm:A19 | I004 | open |  |
| dm:A20 | I077 | open |  |
| dm:A21 | I002 | fixed | fixed 72fe84d9 (1.2.22) |
| dm:A22 | I078 | open |  |
| dm:A23 | I012 | open |  |
| dm:A24 | I010 | open |  |
| dm:A26 | I079 | open |  |
| dm:A27 | I020 | open |  |
| dm:A28 | I019 | open |  |
| dm:A29 | I019 | open |  |
| dm:A30 | I080 | fixed | fixed 72fe84d9 (1.2.22) |
| dm:A31 | I081 | open |  |
| dm:A32 | I082 | open |  |
| dm:A33 | I025 | open |  |
| dm:A34 | I083 | open |  |
| dm:A35 | I014 | open |  |
| dm:A36 | I013 | open |  |
| dm:A37 | I084 | open |  |
| dm:A38 | I085 | open |  |
| dm:A39 | I018 | open |  |
| dm:A40 | I021 | fixed | fixed d32ffdee (1.2.19) |
| dm:A41 | I025 | open |  |
| dm:A42 | I086 | open |  |
| dm:A43 | I087 | open |  |
| dm:A44 | I026 | open |  |
| wl:WL-01 | I088 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-02 | I089 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-03 | I090 | fixed | fixed 49c0bf17 (1.2.14) |
| wl:WL-04 | I030 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-05 | I030 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-06 | I030 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-07 | I091 | open |  |
| wl:WL-08 | I046 | open |  |
| wl:WL-09 | I046 | open |  |
| wl:WL-10 | I046 | open |  |
| wl:WL-11 | I092 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-12 | I093 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-13 | I031 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-14 | I094 | fixed | fixed f14ad719 (1.2.27) |
| wl:WL-15 | I047 | open |  |
| wl:WL-16 | I004 | open |  |
| wl:WL-17 | I095 | open |  |
| wl:WL-18 | I096 | open |  |
| wl:WL-19 | I097 | open |  |
| wl:WL-20 | I098 | open |  |
| wl:WL-21 | I025 | open |  |
| wl:WL-22 | I025 | open |  |
| wl:WL-23 | I022 | open |  |
| wl:WL-24 | I099 | open |  |
| wl:WL-25 | I100 | open |  |
| wl:WL-26 | I033 | open |  |
| wl:WL-27 | I101 | open |  |
| wl:WL-28 | I053 | open |  |
| wl:WL-29 | I102 | open |  |
| wl:WL-30 | I048 | open |  |
| wl:WL-31 | I029 | open |  |
| wl:WL-32 | I103 | open |  |
| wl:WL-33 | I020 | open |  |
| wl:WL-34 | I025 | open |  |
| wl:WL-35 | I104 | open |  |
| wl:WL-36 | I105 | open |  |
| wl:WL-37 | I106 | open |  |
| wl:WL-38 | I107 | open |  |
| wl:WL-39 | I108 | open |  |
| al:F1 | I030 | open |  |
| al:F2 | I030 | open |  |
| al:F3 | I109 | open |  |
| al:F4 | I110 | open |  |
| al:F5 | I111 | open |  |
| al:F6 | I052 | open |  |
| al:F7 | I112 | open |  |
| al:F8 | I022 | open |  |
| al:F9 | I036 | open |  |
| al:F10 | I034 | open |  |
| al:F11 | I113 | open |  |
| al:F12 | I055 | open |  |
| al:F13 | I054 | open |  |
| al:F14 | I114 | open |  |
| al:F15 | I037 | open |  |
| al:F16 | I025 | open |  |
| al:F17 | I115 | open |  |
| al:F18 | I116 | open |  |
| al:F19 | I050 | open |  |
| al:F20 | I032 | open |  |
| al:F21 | I117 | open |  |
| al:F22 | I051 | open |  |
| al:F23 | I051 | open |  |
| al:F24 | I051 | open |  |
| al:F25 | I033 | open |  |
| al:F26 | I042 | open |  |
| al:F27 | I053 | open |  |
| al:F28 | I118 | open |  |
| al:F29 | I119 | open |  |
| al:F30 | I120 | open |  |
| al:F31 | I121 | open |  |
| al:F32 | I122 | open |  |
| al:F33 | I123 | open |  |
| al:F34 | I124 | open |  |
| dl:F1 | I125 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F2 | I030 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F3 | I036 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F4 | I036 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F5 | I036 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F6 | I049 | open |  |
| dl:F7 | I049 | open |  |
| dl:F8 | I126 | open |  |
| dl:F9 | I127 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F10 | I128 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F11 | I034 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F12 | I035 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F13 | I129 | open |  |
| dl:F14 | I130 | partial | search reads 10,000 matches before narrowing (bfa63dd9), not narrowed in SQL |
| dl:F15 | I031 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F16 | I131 | partial | Play is on the first screen on a phone via a height cap (bfa63dd9); the action row remains |
| dl:F17 | I132 | open |  |
| dl:F18 | I133 | open |  |
| dl:F19 | I134 | open |  |
| dl:F20 | I054 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F21 | I135 | fixed | fixed bfa63dd9 (1.2.29) |
| dl:F22 | I136 | open |  |
| dl:F23 | I049 | open |  |
| dl:F24 | I137 | open |  |
| dl:F25 | I032 | open |  |
| dl:F26 | I138 | open |  |
| dl:F27 | I139 | open |  |
| dl:F28 | I030 | open |  |
| dl:F29 | I140 | open |  |
| dl:F30 | I055 | open |  |
| dl:F31 | I053 | open |  |
| dl:F32 | I141 | open |  |
| dl:F33 | I022 | open |  |
| dl:F34 | I142 | open |  |
| dl:F35 | I023 | open |  |
| dl:F36 | I025 | open |  |
| dl:F37 | I029 | open |  |
| dl:F38 | I143 | open |  |
| dl:F39 | I144 | open |  |
| dl:F40 | I145 | open |  |
| gw:G01 | I017 | open |  |
| gw:G02 | I016 | open |  |
| gw:G03 | I146 | open |  |
| gw:G04 | I028 | open |  |
| gw:G05 | I025 | open |  |
| gw:G06 | I147 | open |  |
| gw:G07 | I148 | open |  |
| gw:G08 | I004 | open |  |
| gw:G09 | I015 | open |  |
| gw:G10 | I149 | open |  |
| gw:G11 | I022 | open |  |
| gw:G12 | I022 | open |  |
| gw:G13 | I021 | open |  |
| gw:G14 | I150 | open |  |
| gw:G15 | I015 | open |  |
| gw:G16 | I151 | open |  |
| gw:G17 | I016 | open |  |
| gw:G18 | I152 | open |  |
| gw:G19 | I153 | open |  |
| gw:G20 | I154 | open |  |
| gw:G21 | I025 | open |  |
| gw:G22 | I027 | open |  |
| gw:G23 | I029 | open |  |
| gw:G24 | I018 | open |  |
| gw:G25 | I155 | open |  |
| gw:G26 | I156 | open |  |
| gw:G27 | I157 | open |  |
| gw:G28 | I158 | open |  |
| gw:G29 | I159 | open |  |
| gw:G30 | I160 | wont-fix | the reader recorded that nothing needs fixing (checks found no defect) |
| gw:R1 | I004 | open |  |
| gw:R2 | I016 | open |  |
| ga:G1 | I011 | open |  |
| ga:G2 | I011 | open |  |
| ga:G3 | I010 | open |  |
| ga:G4 | I050 | open |  |
| ga:G5 | I014 | open |  |
| ga:G6 | I013 | open |  |
| ga:G7 | I021 | open |  |
| ga:G8 | I004 | open |  |
| ga:G9 | I027 | open |  |
| ga:G10 | I035 | open |  |
| ga:G11 | I161 | open |  |
| ga:G12 | I162 | open |  |
| ga:G13 | I015 | open |  |
| ga:G14 | I163 | open |  |
| ga:G15 | I164 | open |  |
| ga:G16 | I165 | open |  |
| ga:G17 | I018 | open |  |
| ga:G18 | I166 | open |  |
| ga:G19 | I167 | open |  |
| ga:G20 | I023 | open |  |
| ga:G21 | I017 | open |  |
| ga:G22 | I025 | open |  |
| ga:G23 | I168 | open |  |
| ga:G24 | I169 | open |  |
| ga:G25 | I050 | open |  |
| ga:G26 | I025 | open |  |
| ga:G27 | I170 | open |  |
| ga:G28 | I028 | open |  |
| ga:G29 | I171 | open |  |
| ga:G30 | I172 | open |  |
| ga:R6 | I011 | open |  |
| ga:R7 | I004 | open |  |
| gv:GL-01 | I046 | duplicate | duplicate of WL-08 |
| gv:GL-02 | I046 | duplicate | duplicate of WL-09 |
| gv:GL-03 | I046 | duplicate | duplicate of WL-10 |
| gv:GL-04 | I047 | duplicate | duplicate of WL-15 |
| gv:GL-05 | I044 | open |  |
| gv:GL-06 | I173 | open |  |
| gv:GL-07 | I174 | open |  |
| gv:GL-08 | I175 | open |  |
| gv:GL-09 | I176 | open |  |
| gv:GL-10 | I048 | duplicate | duplicate of WL-30 |
| gv:GL-11 | I177 | open |  |
| gv:GL-12 | I178 | open |  |
| gv:GL-13 | I045 | open |  |
| gv:GL-14 | I022 | duplicate | duplicate of WL-23 |
| gv:GL-15 | I179 | open |  |
| gv:GL-16 | I025 | open |  |
| gv:GL-17 | I180 | open |  |
| gv:GL-18 | I181 | open |  |
| gv:GL-19 | I182 | open |  |
| gv:GL-20 | I183 | open |  |
| gz:G1 | I184 | open |  |
| gz:G2 | I051 | open |  |
| gz:G3 | I051 | open |  |
| gz:G4 | I043 | open |  |
| gz:G5 | I185 | open |  |
| gz:G6 | I186 | open |  |
| gz:G7 | I051 | open |  |
| gz:G8 | I051 | open |  |
| gz:G9 | I040 | open |  |
| gz:G10 | I040 | open |  |
| gz:G11 | I187 | open |  |
| gz:G12 | I043 | open |  |
| gz:G13 | I043 | open |  |
| gz:G14 | I188 | open |  |
| gz:G15 | I189 | open |  |
| gz:G16 | I190 | open |  |
| gz:G17 | I041 | open |  |
| gz:G18 | I028 | open |  |
| gz:G19 | I051 | open |  |
| gz:G20 | I051 | open |  |
| gz:G21 | I051 | open |  |
| gz:G22 | I051 | open |  |
| gz:G23 | I038 | open |  |
| gz:G24 | I038 | open |  |
| gz:G25 | I038 | open |  |
| gz:G26 | I034 | open |  |
| gz:G27 | I039 | open |  |
| gz:G28 | I040 | open |  |
| gz:G29 | I042 | open |  |
| gz:G30 | I052 | open |  |
| gz:G31 | I191 | open |  |
| gd:G1 | I039 | open |  |
| gd:G2 | I192 | open |  |
| gd:G3 | I193 | open |  |
| gd:G4 | I037 | open |  |
| gd:G5 | I040 | open |  |
| gd:G6 | I040 | open |  |
| gd:G7 | I194 | open |  |
| gd:G8 | I195 | open |  |
| gd:G9 | I196 | open |  |
| gd:G10 | I197 | open |  |
| gd:G11 | I044 | open |  |
| gd:G12 | I045 | open |  |
| gd:G13 | I038 | open |  |
| gd:G14 | I198 | open |  |
| gd:G15 | I041 | open |  |
| gd:G16 | I028 | open |  |
| gd:G17 | I199 | open |  |
| gd:G18 | I038 | open |  |
| gd:G19 | I038 | open |  |
| gd:G20 | I200 | open |  |
| gd:G21 | I201 | open |  |
| gd:G22 | I202 | open |  |
| gd:G23 | I203 | wont-fix | The Wear OS module stays unpublished for 1.3.0 (owner-approved recommendation) |
| gd:G24 | I043 | open |  |
| gd:G25 | I204 | open |  |
| gd:G26 | I205 | open |  |
| gd:G27 | I034 | open |  |
| gd:G28 | I206 | open |  |
| gc:CT-01 | I207 | open |  |
| gc:CT-02 | I208 | open |  |
| gc:CT-03 | I209 | open |  |
| gc:CT-04 | I210 | open |  |
| gc:CT-05 | I211 | open |  |
| gc:CT-06 | I212 | open |  |
| gc:CT-07 | I213 | open |  |
| gc:CT-08 | I214 | open |  |
| gc:CT-09 | I215 | open |  |
| gc:CT-10 | I216 | open |  |
| gc:CT-11 | I217 | open |  |
| gc:CT-12 | I218 | open |  |
| gc:CT-13 | I219 | open |  |
| gc:CT-14 | I220 | open |  |
| gc:CT-15 | I221 | open |  |
| gc:CT-16 | I222 | open |  |
| gc:CT-17 | I223 | open |  |
| gc:CT-18 | I224 | wont-fix | the reader recorded that nothing needs fixing (liveness fine in the sample) |
| gc:WK-01 | I225 | open |  |
| gc:WK-02 | I226 | open |  |
| gc:WK-03 | I227 | open |  |
| gc:WK-04 | I228 | open |  |
| gc:WK-05 | I229 | open |  |
| gc:WK-06 | I230 | open |  |
| gc:WK-07 | I231 | open |  |
| gc:WK-08 | I232 | open |  |
| gc:WK-09 | I233 | open |  |
| gc:WK-10 | I234 | open |  |
| gc:WK-11 | I235 | open |  |
| gc:WK-12 | I236 | open |  |
| gc:WK-13 | I237 | open |  |
| gc:WK-14 | I238 | open |  |
| gc:WK-15 | I239 | open |  |
| gc:WK-16 | I041 | open |  |
| gc:WK-17 | I240 | open |  |
| gc:WK-18 | I241 | open |  |
| gc:WK-19 | I242 | open |  |
| gc:WK-20 | I243 | open |  |
| gc:WK-21 | I244 | open |  |
| gr:RK-01 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-02 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-03 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-04 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-05 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-06 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-07 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-08 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-09 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-10 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-11 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-12 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-13 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-14 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-15 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-16 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-17 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-18 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-19 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-20 | I056 | wont-fix | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |

## Not decided here

- wm:W09 (inviting a play already recorded resets its parts): owner call, one Worker line; P01 lists it.
- CT-14 beyond the five hidden franchises (Avengers, Have Gun Will Travel, Johnny Dollar, Thunderbirds): rights evidence needed; CT-01 (single uploads shown as series) needs a rule on grouping before it is built.
- gd:G3 (Fire OS 7, minSdk 29) and gd:G9 (backup on while rules assume it): owner calls.
- gz:G14 (Apple Watch stub, not shipped) and gz:G5 (Siri, Shortcuts, widgets, Handoff: new features, not defects; propose, do not build unasked).
- Fixed rows are fixed in code only: the apple and android tests ran in the cloud, nothing was seen on a device. A few rows are marked unverified where the commit text, not an id, says it closed them (am:A20, A39, A31, dm:A16).
- A fresh issue can be missing: the cold-start pass (Fable, after 2026-12-23), walk-web, walk-devices and design-language are not yet run, so this list is the 13 passes' findings only.

## Added 2026-12-19: the stranger's walk (`walk-web.md`, 22 findings, all open)

The web walked by a script as a teacher, a student, a student by keyboard, a friend and a listener (`tools/walk_web.py`). Each is assigned to a package above; P13 (the play page, cast sheet and first-take redesign) now includes the first-take findings.

| id | severity | title | state | package |
|---|---|---|---|---|
| WK-01 | blocker | (T) 30 students, 5 speaking parts: Fill evenly leaves 25 with nothing. | open | P04 |
| WK-02 | major | (S) A taken name looks like a dead button. | open | P04 |
| WK-03 | blocker | (K) Start recording is out of keyboard reach. | open | P04 |
| WK-04 | major | (K) Focus falls to the page after the class code. | open | P04 |
| WK-05 | major | (F) Invite shows no link the first time. | open | P13 |
| WK-06 | major | (F) A friend cannot record without an account, and the sheet does not say why. | open | P13 |
| WK-07 | major | (S) The microphone check is inert until the student makes a sound, and says nothing. | open | P13 |
| WK-08 | major | (S) A student sees the director's studio, no re-take, no Send, no "sent". | open | P13 |
| WK-09 | major | (T) The projector card is a small modal. | open | P04 |
| WK-10 | major | (L) Tomorrow, Home does not offer the half-heard episode. | open | P12 |
| WK-11 | minor | (L) The player's icon row has no words. | open | P12 |
| WK-12 | minor | (L) Decade headers run together at 375. | open | P12 |
| WK-13 | minor | (L) The show page's Play does not change when playing. | open | P12 |
| WK-14 | minor | (F) The friend's Library does not say what is left. | open | P13 |
| WK-15 | minor | (T) No signal of who a play suits. | open | P12 |
| WK-16 | minor | (S) Names are clipped before the student can read them. | open | P04 |
| WK-17 | minor | (S) The record slab is not full width at 375. | open | P13 |
| WK-18 | minor | (F) The age question is a bare sheet with a 2026 to 1900s list. | open | P13 |
| WK-19 | minor | (F) The invitation's text counts lines twice. | open | P13 |
| WK-20 | minor | (all) Footer links sit inside working screens. | open | P12 |
| WK-21 | minor | (S) Mode names "Run through / Line by line / Step" are unexplained. | open | P13 |
| WK-22 | minor | (T) Classes with the same name cannot be told apart in the list. | open | P04 |
