# Fix list for 1.3.0: the true list of what remains

Refreshed 2026-12-19 (about 15:30 Mountain) against the code on main at 64e847c0. The first version, written about 09:00 the same day, is kept beside this one as `FIX-LIST-1.3.0.before-refresh.md`; it was written before about 30 merges and overstated what was open. Source rows: `fixrows.tsv` (448 findings from 13 lists) plus the 22 stranger-walk rows (`walk-web.md`). No app code was changed to write this.

How states were decided: `fixed` cites the merged commit (found by `git log --grep` for the finding ids and the topic, and by the tick log in `docs/DESIGN-AUDIT-2026-12.md`, ticks 2 to 35) and, where cheap, a file:line that holds the behavior (a grep or read on main). `partial` says what is left. `unverified` means a commit claims it and I could not find the behavior. **Everything marked fixed is fixed in code with cloud builds green; none of it has been seen on a real device** (every tick says so). Work on branches that never reached main (Android P07b, `a91c526f`) counts as open. `kind` is a heuristic from the finding's title and severity: feature (a new capability), design (layout, focus, what leads, states), blocker-fix, fix, hygiene (tests, gates, words, targets, lint, compat). The owner wants the headline work to be features, design and significant fixes; hygiene is the last package of each platform.

Keys are `tag:id` because ids repeat across lists: wm web-make, am apple-make, dm android-make, wl web-listen, al apple-listen, dl android-listen, gw gap-web-make, ga gap-apple-make, gv gap-web-listen, gz gap-apple-listen, gd gap-android-listen, gc gap-worker-catalog (CT catalog, WK Worker), gr gap-roku. WK-01 to WK-22 without a tag are the stranger's-walk rows (table at the end). R rows are the readers' recommendations, folded into the issue they recommend.

## Counts

Findings (470: 448 listed plus 22 walk rows): fixed 244, partial 34, unverified 1, open 161, duplicate 6, wont-fix 24. Before the refresh: fixed 77, partial 15, open 327 (of 448, plus 22 walk rows all open).
Issues (244, twins merged): fixed 97, partial 43, open 99, wont-fix 5. Before: fixed 19, partial 18, open 203, wont-fix 4.
**Still to do: 196 findings** (161 open, 34 partial, 1 unverified), in 142 issues.

| by state and severity | fixed | partial | unverified | open | duplicate | wont-fix |
|---|---|---|---|---|---|---|
| blocker | 20 | 1 | 0 | 2 | 0 | 4 |
| major | 139 | 17 | 0 | 37 | 4 | 8 |
| minor | 75 | 14 | 1 | 120 | 2 | 12 |
| recommendation | 10 | 2 | 0 | 2 | 0 | 0 |

| by platform | fixed | partial | unverified | open | duplicate | wont-fix |
|---|---|---|---|---|---|---|
| web | 104 | 9 | 0 | 38 | 6 | 1 |
| apple | 59 | 13 | 1 | 68 | 0 | 1 |
| android | 68 | 7 | 0 | 35 | 0 | 1 |
| worker/catalog | 13 | 5 | 0 | 20 | 0 | 1 |
| roku | 0 | 0 | 0 | 0 | 0 | 20 |

| still to do, by kind | partial | unverified | open | total |
|---|---|---|---|---|
| blocker-fix | 1 | 0 | 1 | 2 |
| feature | 6 | 0 | 21 | 27 |
| design | 12 | 0 | 67 | 79 |
| fix | 10 | 1 | 39 | 50 |
| hygiene | 5 | 0 | 33 | 38 |

Wont-fix: all 20 Roku findings (a 1.0 stub, left out of 1.3.0), gd:G23 (the Wear module stays unpublished), gz:G14 (the Apple Watch stub is not shipped), gw:G30 and gc:CT-18 (the reader recorded nothing needs fixing). Duplicates: gv:GL-01, 02, 03, 04, 10, 14 restate wl:WL-08, 09, 10, 15, 30, 23, and those are now fixed or partial with them.

Blockers still open (2 findings): wm:W06 (partial: a typed room code in a class reading still asks for the class code; P14 proves it) and dm:A09 (the Android recording and sharing path has never run on a device; DEVICES). The other blockers are fixed in code. The honest read: the remaining list is mostly design and listening work on Apple and Android, a catalog rule, the first Google Play release and the device passes, not the make-flow blockers.

## The ten most significant open items

1. **The make flow, proved end to end (P14; wm:W06, I001 to I006, I057).** A teacher with 30 students, or a friend in another city, needs each person to join, record their own part at the same time and end with one finished play. Each piece is fixed in code and tested alone; the whole has never been run with three real parties, so the promise of the app is unproven.
2. **The first Google Play release (PLAY; gd:G2, G3, G9, G21).** Android has never been submitted. A teacher whose students have Chromebooks or Android phones, and every listener on Android, cannot get the app at all until a signed bundle, Data safety and rating answers, a listing and a closed test exist.
3. **The Android make flow is unmerged and unrun (P07b, dm:A09, A15, A20, A27, A33, A43, A44).** The branch with the one-button lead, Your parts, the sound library and the old recorder's removal has not been read in the cloud or merged, and the recording and sharing path has never run on a Pixel. An Android student recording a part is the first place a class breaks.
4. **Single uploads shown as shows (P02b; gc:CT-01, CT-12).** 59% of the catalog's series are one upload each, so a listener who browses meets thousands of one-episode "shows" and cannot find a real run of an old program.
5. **Takes can still be lost on Apple (P06; am:A22, A23, A38, ga:G13).** A student can delete takes with no confirm in three places, close the reader mid-take and lose it without a word, or lose a typed name; the notebook's deletions cannot be undone. Losing a take is the worst thing a classroom tool can do.
6. **Sound in an ear drama (P04, P06, P07b; wm:W18, W19, dm:A20, ga:G5, dm:A35).** A play is only a read-through until a door slams. A person cannot add a sound where the script prints none without a long press nobody can discover, and Android's sound library is absent from this build.
7. **Home and first run for a stranger (P15; WK-10, al:F33).** Tomorrow, Home does not offer the half-heard episode, so the first thing a returning listener wants (pick up where I was) lives only in Library.
8. **Siri, Shortcuts and a Top Shelf Play that resumes (P15; gz:G5, G15).** Someone in the car or at the TV asks for the show by voice. Today no Apple surface answers, and Top Shelf Play opens a blank tile. These are the features a listener feels daily.
9. **Apple TV and Mac listening reach (P09; am:A18, ga:G25, al:F6, F11, F19).** Play tiles that take focus and open nothing, a transport row of eleven labeled buttons, and a Mac transport bar of 15 controls that cannot fit the minimum window make the apps hard to use from the couch and at a desk.
10. **A script from a file (P04, P06; wm:W23, ga:G17).** A teacher's script is a PDF or a Word file. Add a script accepts plain text only and refuses the rest after the person has picked it.

## Packages (what remains, ordered by impact)

Done and not listed: P01 (Worker privacy and race fixes, deployed 853845e1), P03 (web M4A encoder), P05 (Apple Recorded, shared devices, one player), P08 web part (words sweep), P13 on the web (what leads at each stage) and the web make flow in P04 units 1 to 3. Their rows are in the issues table as fixed. Sizes: S under 10 findings, M 10 to 30, L over 30. Models: Sonnet by default; Opus only for design judgment or a hard algorithm; Fable is not used before 2026-12-23. Order of work: P14, PLAY and the P07b merge first; then DEVICES on the TestFlight and Play internal builds of main; P02b and P15 in parallel (they touch different files); then P06, P09, P11, P10, P04, P12, P02, P01b one build-heavy agent at a time; then the two sweeps last; then the version bump to 1.3.0 and `docs/store/NEXT-VERSION.md`.

### P14: End-to-end proof of the make flow: three real browser profiles against the real Worker, then the class, Put down and recovery; kept as a CI gate
- Kind: feature + blocker-fix. Size: M (1 open or partial findings). Platform: web, Worker (then Apple and Android by device). Model: **Opus (a hard test design)**.
- Issues: I002
- Why and read first: The promise (a director and friends in different places each record their own part of one ear drama, ending in a finished shareable play) has never been run end to end. Findings it closes or exposes: wm:W06 and issues I001 to I006, I057. Read: docs/PLAYS-DESIGN.md 2.14 to 2.16, tools/walk_web.py, Decisions 097 to 100.

### PLAY: The first Google Play release: signed bundle, Data safety and content rating, listing and graphics, internal then closed testing; nothing has ever been submitted
- Kind: feature. Size: M (4 open or partial findings). Platform: android. Model: **Sonnet (owner does the Console accounts)**.
- Issues: I192, I193, I196, I201
- Why and read first: Owner rule: Android has no submitted build at all. Needs the owner calls minSdk 29 vs Fire OS 7 (gd:G3), backup rules (gd:G9), the GMS audit (gd:G2) and the TV and listing banner (gd:G21). Write docs/store/PLAY-FIRST-RELEASE.md (not on main yet). Skill play-cli-submission.

### DEVICES: Device passes on the Pixel 8a, iPhone 12, Duo, iPad, Mac and the TVs against the walk scripts; frames read; defects fixed
- Kind: blocker-fix. Size: L (1 open or partial findings). Platform: all. Model: **Sonnet**.
- Issues: I076
- Why and read first: About 220 findings are fixed in code only; none has been seen on a device. dm:A09 (Android recording and sharing never run on a device) is the open blocker. Needs TestFlight and Play internal builds of main first. Skills device-observation-harness, autonomous-fleet-testing.

### P07b: Android make flow leftovers: merge and finish branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f), then A26 to A42
- Kind: feature + design. Size: M (19 open or partial findings). Platform: android. Model: **Sonnet**.
- Issues: I002, I004, I012, I013, I014, I018, I019, I020, I024, I025, I026, I077, I079, I083, I084, I085, I086, I087
- Why and read first: Built but never merged: the old recorder removal (dm:A44), the section 2.16 lead (A15, A27), Your parts, sound library (A20), part cards (A43). Read its android-build run once (gh run watch <id> --interval 60, never a loop), merge if green, then the rest of tick 33's not-done list.

### P02b: Catalog: group single uploads into shows (CT-01) and compilations (CT-12)
- Kind: feature. Size: M (2 open or partial findings). Platform: catalog. Model: **Opus (the grouping rule is a judgment; answer it from the owner's own rules)**.
- Issues: I207, I218
- Why and read first: 59% of the catalog's "shows" are single uploads, so a listener meets thousands of one-episode series. Dry-run on real data, shrink_reason named, client suites run (memory: a catalog change runs the client suites).

### P06: Apple make flow leftovers: Apple TV play tiles, reader close during a take, own recorder code, Mac three-window recording, destructive acts, notebook undo, sound board, own-script cut
- Kind: design + fix. Size: L (37 open or partial findings). Platform: apple. Model: **Sonnet**.
- Issues: I001, I007, I012, I014, I015, I017, I018, I019, I020, I021, I023, I024, I025, I026, I028, I050, I067, I068, I069, I070, I072, I073, I074, I075, I162, I163, I164, I165, I166, I167, I170, I171, I172
- Why and read first: Takes can still be lost (am:A22 delete takes without a confirm, am:A23 closing the reader throws a take away); am:A18, ga:G25 are TV focus stops that open nothing. Read docs/audit/2026-12/P13-PORT-NOTES.md and iOS-DESIGN 4.12d.

### P15: Home and first run for a stranger, Siri and Shortcuts, a Top Shelf Play that resumes
- Kind: feature + design. Size: M (3 open or partial findings). Platform: web, apple, android. Model: **Opus (design judgment; run learning-orientation-design first)**.
- Issues: I185, I189; walk rows: WK-10
- Why and read first: WK-10: tomorrow, Home does not offer the half-heard episode. gz:G5: no Siri, Shortcuts, widget or Spotlight; gz:G15 Top Shelf Play does not resume (needs a play deep link on all three platforms). These are the features a listener feels daily.

### P09: Apple listening remainder: Mac transport bar and menus, TV transport and Genre, downloads, links, Library states, accessibility
- Kind: design + fix. Size: L (39 open or partial findings). Platform: apple. Model: **Sonnet**.
- Issues: I033, I034, I036, I038, I039, I040, I042, I043, I050, I051, I052, I053, I054, I113, I114, I115, I116, I117, I118, I119, I120, I121, I122, I123, I124, I190, I191
- Why and read first: al:F6, F11, F13, F14, F17 to F34 and gz:G9, G10, G13, G19 to G31 (ticks 29: never reached). Skills macos-platform-patterns, tvos-platform-patterns, ios-production-gotchas.

### P11: Android listening remainder: shelves behind a spinner, Marks row, Continue Undo, search depth, Auto, Cast button, backup of recordings
- Kind: design + fix. Size: M (14 open or partial findings). Platform: android. Model: **Sonnet**.
- Issues: I022, I028, I041, I044, I045, I055, I129, I130, I143, I145, I198, I200, I204, I205
- Why and read first: dl:F13, F30, F33, F38, F40; gd:G11, G12, G14 to G16, G20, G25, G26. Run lintRelease before every push.

### P10: Android TV and Auto: Back keeps the item left, focus ring shape, Auto reach
- Kind: design. Size: S (3 open or partial findings). Platform: android. Model: **Sonnet**.
- Issues: I043, I049
- Why and read first: dl:F6, F23, gd:G24. Verify on the real TVs (adb connect 10.0.0.55:5555 and 10.0.0.139:5555).

### P04: Web make flow remainder: sounds, script files, small edges
- Kind: feature + fix. Size: M (21 open or partial findings). Platform: web. Model: **Sonnet**.
- Issues: I004, I012, I014, I016, I018, I021, I022, I025, I027, I060, I061, I063, I064, I065, I153, I154, I159
- Why and read first: wm:W18, W19 (sound without a printed line), W23 (a PDF or Word script), W28, W30 to W40, gw:G08, G19 to G24, G29. Read docs/WEB-DESIGN.md 4.10.

### P12: Web listening remainder: stale tabs, radio, search, Voices, accessibility, smart-TV package icons
- Kind: fix + design. Size: M (23 open or partial findings). Platform: web. Model: **Sonnet**.
- Issues: I022, I025, I029, I033, I053, I096, I097, I099, I100, I101, I102, I104, I105, I106, I107, I108, I178, I180, I181, I182, I183
- Why and read first: wl:WL-18 to WL-39 (partly), gv:GL-12, GL-17 to GL-20. Gates read the live catalog; a fixture projection (G1b) would make them deterministic but is not headline work.

### P02: Catalog remainder: duplicate keys left, non-US originators, cut-off titles, genres, networks and credits, franchises beyond the five held, Ogg-only episodes
- Kind: fix. Size: M (7 open or partial findings). Platform: catalog. Model: **Sonnet**.
- Issues: I211, I214, I215, I217, I219, I220, I222
- Why and read first: gc:CT-05, 08, 09, 11, 13, 14, 16. Rights evidence is needed for CT-14 beyond the five (owner call).

### P01b: Worker remainder: part reopen on re-invite, free-plan CPU and poll budget, nonce, refresh loss, report caps, origin null, error shape, doc and test gaps
- Kind: fix + hygiene. Size: M (17 open or partial findings). Platform: Worker. Model: **Sonnet**.
- Issues: I041, I057, I227, I228, I232, I233, I234, I235, I236, I237, I238, I239, I240, I241, I242, I243, I244
- Why and read first: wm:W09 (owner call, one line) and gc:WK-03 to WK-21; WK-03 and WK-04 need a measurement, not a guess. Deploy with the cloud suite green first; probe three routes after.

### SWEEP-APPLE: Words sweep, Apple (python3 tools/test_make_words.py --strict lists 18 lines)
- Kind: hygiene. Size: S (4 open or partial findings). Platform: apple. Model: **Sonnet**.
- Issues: I025
- Why and read first: Last, after P06 and P09 merge. am:A26, am:R5, al:F16, ga:G22.

### SWEEP-ANDROID: Words sweep, Android (25 lines)
- Kind: hygiene. Size: S (1 open or partial findings). Platform: android. Model: **Sonnet**.
- Issues: I025
- Why and read first: Last, after P07b and P11 merge. dm:A41.

Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; and the result is seen on a real device by the owner's harness (not by the agent) before the row is called verified.

## Issues

State per issue: fixed, partial (some members fixed or half-fixed), open, wont-fix. Findings: `tag:id` then F fixed, P partial, O open, U unverified, D duplicate, W wont-fix. `kind` is of the remaining work. The package is where the next work goes.

| id | sev | kind | title | platforms and findings | state | package |
|---|---|---|---|---|---|---|
| I001 | blocker | fix | Join: one door takes a reading code, class code or link, and every code is shown with its address | **web** wm:W01 F, wm:W02 F, wm:W22 F, wm:R1 F; **apple** am:A2 F, am:A31 U, am:R1 F; **android** dm:A01 F, dm:A02 F | partial | P06 |
| I002 | blocker | blocker-fix | A class has a visible door and needs one code, not two | **web** wm:W05 F, wm:W06 P; **apple** am:A4 F, am:A12 F, am:A14 F; **android** dm:A10 F, dm:A11 P, dm:A21 F | partial | P14, P07b |
| I003 | blocker | - | Parts record in parallel; any part can be put down; Done is one thing | **web** wm:W04 F, wm:W07 F, wm:W08 F, wm:W10 F, wm:W11 F, wm:R2 F; **apple** am:A7 F, am:A8 F, am:A15 F; **android** dm:A06 F, dm:A12 F, dm:A13 F, dm:A14 F | fixed | - |
| I004 | blocker | feature | Shared devices (Decision 099): second ear drama, age answer per session, clear this device, sign-out keeps or clears | **web** wm:W20 F, wm:W24 F, wm:W28 P, gw:G08 P, gw:R1 P, wl:WL-16 F; **apple** am:A3 F, am:A11 F, am:R3 F, ga:G8 F, ga:R7 F; **android** dm:A18 P, dm:A19 F | partial | P04, P07b |
| I005 | blocker | - | Takes sent to a class page are kept and can be sent again | **web** wm:W03 F; **apple** am:A17 F | fixed | - |
| I006 | blocker | - | The class page: pick the play with the real finder, cast before reading, hear and export the class play | **web** wm:W21 F, wm:W25 F, wm:W36 F, wm:W38 F, wm:R5 F; **apple** am:A13 F; **android** dm:A03 F, dm:A07 F | fixed | - |
| I007 | blocker | design | A silent or dead microphone is refused, a busy one is named, a quiet room still ends a line | **web** wm:W12 F, wm:W13 F, wm:W29 F; **android** dm:A05 F, dm:A08 F; **apple** am:A19 P | partial | P06 |
| I008 | blocker | - | The screen stays awake and an interruption ends a take cleanly | **web** wm:W26 F; **apple** am:A5 F, am:A6 F; **android** dm:A04 F | fixed | - |
| I009 | major | - | One microphone check per session, no headphones gate, no room-sound file | **web** wm:W14 F, wm:R4 F; **apple** am:A20 F, am:A39 F, am:R4 F; **android** dm:A16 F | fixed | - |
| I010 | major | - | A finished ear drama says Recorded and leaves as a share-sized file (Decision 100) | **web** wm:W16 F, wm:W17 F, wm:R3 F; **apple** am:A16 F, ga:G3 F; **android** dm:A24 F | fixed | - |
| I011 | major | - | A finished drama plays in the one player: lock screen, seek, memory, interruptions (Apple) | **apple** ga:G1 F, ga:G2 F, ga:R6 F | fixed | - |
| I012 | major | fix | Make-flow acts that destroy work ask first and can be undone | **web** wm:W34 P; **apple** am:A21 F, am:A22 O; **android** dm:A17 P, dm:A23 F | partial | P04, P06, P07b |
| I013 | major | fix | Deleting a sound of your own has no confirm or check | **android** dm:A36 O; **apple** ga:G6 F | partial | P07b |
| I014 | major | feature | Adding a sound where none is printed is not discoverable | **web** wm:W18 O, wm:W19 O; **android** dm:A35 O; **apple** ga:G5 P | partial | P04, P07b, P06 |
| I015 | major | feature | A deleted or made mark cannot be undone | **web** gw:G09 F, gw:G15 F; **apple** ga:G13 O | partial | P06 |
| I016 | major | fix | Marks and casting by ear need the keyboard | **web** gw:G02 F, gw:R2 O, gw:G17 F | partial | P04 |
| I017 | major | design | Better Voices sheet interrupts first launch, a join link and a first read | **web** gw:G01 F; **apple** am:A28 O, ga:G21 O | partial | P06 |
| I018 | major | feature | Own scripts: accepted formats, refusals that name something | **web** wm:W23 O, gw:G24 O; **apple** ga:G17 O; **android** dm:A39 O | open | P04, P06, P07b |
| I019 | major | design | The reader toolbar is crowded and Record hides until a part is chosen | **apple** am:A32 O, am:A33 O; **android** dm:A28 O, dm:A29 O | open | P06, P07b |
| I020 | major | design | One primary-button form, one Record form, one filled color | **apple** am:A34 P; **android** dm:A27 O; **web** wl:WL-33 F | partial | P06, P07b |
| I021 | major | design | Controls on the recording surface are named for screen readers | **web** wm:W30 P, gw:G13 F; **apple** am:A36 P, ga:G7 F; **android** dm:A40 F | partial | P04, P06 |
| I022 | major | design | Touch targets under 44 pt (36 px rows and chips) | **web** wm:W31 P, gw:G11 F, gw:G12 F, wl:WL-23 P, gv:GL-14 D; **apple** al:F8 F; **android** dl:F33 P | partial | P04, P12, P11 |
| I023 | minor | design | Large text clips or truncates | **apple** am:A35 P, ga:G20 O; **android** dl:F35 F | partial | P06 |
| I024 | major | design | The first take is taught by the controls and starts in the easy mode | **apple** am:A9 F, am:A10 O, am:R2 P; **android** dm:A15 O | partial | P06, P07b |
| I025 | major | hygiene | The words sweep: one name for each thing (Decision 2.15, retired list) | **web** gw:G05 F, gw:G21 P, wl:WL-21 O, wl:WL-22 O, wl:WL-34 O, gv:GL-16 F; **apple** am:A26 O, am:R5 O, ga:G22 P, ga:G26 O, al:F16 P; **android** dm:A41 O, dm:A33 O, dl:F36 F | partial | P04, P12, SWEEP-APPLE, P06, SWEEP-ANDROID, P07b |
| I026 | major | design | The old recorder is dead code and still routed | **apple** am:A25 O; **android** dm:A44 O | open | P06, P07b |
| I027 | major | design | Record This opens a page that records nothing, and is named two ways | **web** gw:G22 O; **apple** ga:G9 F | partial | P04 |
| I028 | major | design | Export my data and History export: heavy, no busy state, crash or hang | **web** gw:G04 F; **apple** ga:G28 O, gz:G18 F; **android** gd:G16 O | partial | P06, P11 |
| I029 | minor | fix | End room has no confirm; a guest is never told the room ended | **web** gw:G23 F, wl:WL-31 O; **android** dl:F37 F | partial | P12 |
| I030 | major | - | A show page and a row Play always give a result or a reason | **apple** al:F1 F, al:F2 F; **android** dl:F2 F, dl:F28 F; **web** wl:WL-04 F, wl:WL-05 F, wl:WL-06 F | fixed | - |
| I031 | major | - | A show page has a Play | **web** wl:WL-13 F; **android** dl:F15 F | fixed | - |
| I032 | minor | - | A sleep timer that ran out while paused stops playback after Play | **apple** al:F20 F; **android** dl:F25 F | fixed | - |
| I033 | minor | design | The Voices search covers only the 300 most heard | **web** wl:WL-26 O; **apple** al:F25 O | open | P12, P09 |
| I034 | major | design | A downloaded row or check mark deletes on one tap | **apple** al:F10 F, gz:G26 O; **android** dl:F11 F, gd:G27 F | partial | P09 |
| I035 | major | - | Delete downloaded voices asks first | **apple** ga:G10 F; **android** dl:F12 F | fixed | - |
| I036 | major | design | Filters offer choices that give nothing; counts and grid disagree | **apple** al:F9 P; **android** dl:F3 F, dl:F4 F, dl:F5 F | partial | P09 |
| I037 | major | - | A link opened while the player covers the screen lands underneath | **apple** al:F15 F; **android** gd:G4 F | fixed | - |
| I038 | minor | design | Links: paths claimed, parsed and landed on | **apple** gz:G23 P, gz:G24 O, gz:G25 O; **android** gd:G13 F, gd:G18 F, gd:G19 F | partial | P09 |
| I039 | major | design | Downloads honor the clean-episodes rule (Decision 071) | **apple** gz:G27 O; **android** gd:G1 F | partial | P09 |
| I040 | major | feature | A download that fails says why, retries, resumes and checks free space | **apple** gz:G9 P, gz:G10 P, gz:G28 O; **android** gd:G5 F, gd:G6 F | partial | P09 |
| I041 | minor | fix | Account notices: delete-account words match what is deleted | **apple** gz:G17 F; **android** gd:G15 O; **worker/catalog** gc:WK-16 O | partial | P11, P01b |
| I042 | minor | design | "Sign-in is not available in this build" reads as a defect | **apple** al:F26 O, gz:G29 O | open | P09 |
| I043 | major | feature | A list or start that fails is silent to the driver, and the car cannot reach the phone player | **apple** gz:G4 F, gz:G12 F, gz:G13 O; **android** gd:G24 O | partial | P09, P10 |
| I044 | major | design | Radio that cannot load does nothing, and an empty radio is black | **web** gv:GL-05 F; **android** gd:G11 O | partial | P11 |
| I045 | minor | fix | Reduce Motion is read once | **web** gv:GL-13 F; **android** gd:G12 O | partial | P11 |
| I046 | major | - | Smart TV (web): Back, disclosures and text floor | **web** wl:WL-08 F, wl:WL-09 F, wl:WL-10 F, gv:GL-01 D, gv:GL-02 D, gv:GL-03 D | fixed | - |
| I047 | major | - | The site has no icon, favicon or manifest icons | **web** wl:WL-15 F, gv:GL-04 D | fixed | - |
| I048 | minor | - | A missing address is a bare line | **web** wl:WL-30 F, gv:GL-10 D | fixed | - |
| I049 | major | design | TV focus: return to where the viewer was, and a ring on every control (Android) | **android** dl:F6 O, dl:F7 F, dl:F23 O | partial | P10 |
| I050 | major | design | Apple TV cards and rows that take focus and do nothing | **apple** al:F19 O, ga:G4 F, ga:G25 O | partial | P09, P06 |
| I051 | major | design | Mac menu bar: bare keys, doubled shortcuts, missing and dead commands | **apple** gz:G2 F, gz:G3 F, gz:G7 F, gz:G8 F, gz:G19 O, gz:G20 O, gz:G21 O, gz:G22 O, al:F22 O, al:F23 O, al:F24 O | partial | P09 |
| I052 | major | design | Mac transport bar and sidebar fit and rotor | **apple** al:F6 O, gz:G30 O | open | P09 |
| I053 | minor | fix | Stations: a chosen year or tune shows no state and is forgotten | **web** wl:WL-28 O; **android** dl:F31 F; **apple** al:F27 O | partial | P12, P09 |
| I054 | major | design | "Listening live" stays lit after scrubbing or skipping | **apple** al:F13 O; **android** dl:F20 F | partial | P09 |
| I055 | major | feature | The queue cannot be seen or changed from the player | **apple** al:F12 F; **android** dl:F30 O | partial | P11 |
| I056 | blocker | - | Roku channel left out of 1.3.0 | **roku** gr:RK-01 W, gr:RK-02 W, gr:RK-03 W, gr:RK-04 W, gr:RK-05 W, gr:RK-06 W, gr:RK-07 W, gr:RK-08 W, gr:RK-09 W, gr:RK-10 W, gr:RK-11 W, gr:RK-12 W, gr:RK-13 W, gr:RK-14 W, gr:RK-15 W, gr:RK-16 W, gr:RK-17 W, gr:RK-18 W, gr:RK-19 W, gr:RK-20 W | wont-fix | - |
| I057 | major | feature | Sharing a play already recorded resets every part to open | **web** wm:W09 O | open | P01b |
| I058 | major | - | Your line is never announced: the studio writes to an element that does not exist | **web** wm:W15 F | fixed | - |
| I059 | major | - | Going offline mid-session: recording continues, but every shared screen shows a generic failure and the class page's buttons freez | **web** wm:W27 F | fixed | - |
| I060 | minor | hygiene | Literal font sizes outside the type tokens in the plays and reader styles | **web** wm:W32 O | open | P04 |
| I061 | minor | hygiene | Recording as appears twice with different reach, and the name asked at Share is a third | **web** wm:W33 O | open | P04 |
| I062 | minor | - | A production row that is shared loses its progress | **web** wm:W35 F | fixed | - |
| I063 | minor | fix | Own-sound timer and error edges | **web** wm:W37 O | open | P04 |
| I064 | minor | design | Your parts does not show a just-recorded take's state until the page is redrawn | **web** wm:W39 O | open | P04 |
| I065 | minor | design | The Takes sheet in a reading repaints every 2 seconds | **web** wm:W40 O | open | P04 |
| I066 | blocker | - | Your Parts > Record opens a list of lines with no recorder | **apple** am:A1 F | fixed | - |
| I067 | major | design | Apple TV: play tiles take focus and open nothing, and no screen says where plays are made | **apple** am:A18 O | open | P06 |
| I068 | major | design | Closing the reader during a take throws the take away without a word | **apple** am:A23 O | open | P06 |
| I069 | major | design | The studio lost the recorder's rehearsal aids and the device voice's speed | **apple** am:A24 O | open | P06 |
| I070 | major | design | A scene card looks like a tile but makes a production and opens its cast sheet | **apple** am:A27 O | open | P06 |
| I071 | minor | - | Inviting takes two different buttons both named "Invite", after an age question and a name alert | **apple** am:A29 F | fixed | - |
| I072 | minor | design | After taking a part from an invitation the person lands in the Library tab | **apple** am:A30 O | open | P06 |
| I073 | minor | design | Recast All sits with the destructive buttons and reshuffles every voice with one tap | **apple** am:A37 O | open | P06 |
| I074 | minor | hygiene | A production started and left without a take loses the name typed for its part | **apple** am:A38 O | open | P06 |
| I075 | minor | design | Mac: recording spreads across three windows | **apple** am:A40 O | open | P06 |
| I076 | blocker | blocker-fix | ANDROID-DESIGN says the Android recording and sharing paths have never run on a device | **android** dm:A09 O | open | DEVICES |
| I077 | major | feature | The sound library is absent in this build, and the board still offers to search it | **android** dm:A20 O | open | P07b |
| I078 | major | - | The casting board loses unsaved casting on Back and shows raw line ids | **android** dm:A22 F | fixed | - |
| I079 | major | design | The read room hides its three modes and five other verbs under a text button named "Reading" | **android** dm:A26 O | open | P07b |
| I080 | major | - | A TV swallows every make-flow link without a word | **android** dm:A30 F | fixed | - |
| I081 | minor | - | The cast sheet is blank when the production's script is not ready | **android** dm:A31 F | fixed | - |
| I082 | minor | - | Listen through can do nothing | **android** dm:A32 F | fixed | - |
| I083 | minor | design | Text, Layout, "Scroll" is shown selected in the studio while pages are drawn | **android** dm:A34 O | open | P07b |
| I084 | minor | design | Two record labels in Sound, and a clipped stepper value | **android** dm:A37 O | open | P07b |
| I085 | minor | fix | An unfinished script can be deleted only by tapping its title | **android** dm:A38 O | open | P07b |
| I086 | minor | design | Library's "Marks" row is drawn like a link and opens nothing | **android** dm:A42 O | open | P07b |
| I087 | minor | hygiene | Part cards on a phone: long verbs and voice names in a 136 dp column | **android** dm:A43 O | open | P07b |
| I088 | major | - | Changing any filter, scope or side throws keyboard focus to the page heading and scrolls to the top | **web** wl:WL-01 F | fixed | - |
| I089 | major | - | Back never returns to where you were: the list restarts at the top with only its first page | **web** wl:WL-02 F | fixed | - |
| I090 | major | - | Listening live on Stations is an empty dark pill: its color is an undefined variable | **web** wl:WL-03 F | fixed | - |
| I091 | major | - | On a phone, Browse puts more than a full screen of controls above the first show | **web** wl:WL-07 F | fixed | - |
| I092 | major | - | Home and Stations rebuild themselves every 15 seconds, dropping focus and closing an open Year menu | **web** wl:WL-11 F | fixed | - |
| I093 | major | - | Opening a show, an episode or a person never moves focus to its heading | **web** wl:WL-12 F | fixed | - |
| I094 | major | - | Choosing a different recording does nothing you can see or hear | **web** wl:WL-14 F | fixed | - |
| I095 | major | - | Space pauses the player when you open a disclosure or pick a year | **web** wl:WL-17 F | fixed | - |
| I096 | major | design | Radio mode hides Close, Play and the scrubber from touch screen-reader users after 4 seconds | **web** wl:WL-18 O | open | P12 |
| I097 | major | feature | A tab left open never sees a new catalog, and after about four days every station reads "nothing on" | **web** wl:WL-19 O | open | P12 |
| I098 | major | - | Search's whole result list is a live region | **web** wl:WL-20 F | fixed | - |
| I099 | minor | design | This day in radio: year bars are about 10 px wide, and the focused bar looks the same as the chosen one | **web** wl:WL-24 O | open | P12 |
| I100 | minor | fix | Search says "23 people" and shows eight, with no way to the rest | **web** wl:WL-25 O | open | P12 |
| I101 | minor | design | An episode with no recording opens as "This did not load." with a Try again that can never work | **web** wl:WL-27 O | open | P12 |
| I102 | minor | feature | Surprise's "An evening" plays one episode and opens nothing | **web** wl:WL-29 O | open | P12 |
| I103 | minor | - | The mini player's button hides what is playing from screen readers | **web** wl:WL-32 F | fixed | - |
| I104 | minor | fix | The decade-by-genre chart is announced as a broken grid | **web** wl:WL-35 O | open | P12 |
| I105 | minor | fix | Single-letter player keys cannot be turned off | **web** wl:WL-36 O | open | P12 |
| I106 | minor | hygiene | Harness doors work on the live site | **web** wl:WL-37 O | open | P12 |
| I107 | minor | hygiene | Small state lies at the edges | **web** wl:WL-38 O | open | P12 |
| I108 | minor | hygiene | Static pages' dark browser bar is a different color from the app's, and "End room" does not ask | **web** wl:WL-39 O | open | P12 |
| I109 | major | - | Apple TV in Light appearance: focus rings, AirPlay and Sign in with Apple are white on white | **apple** al:F3 F | fixed | - |
| I110 | major | - | Apple TV: typing in Search does nothing on the Plays scope | **apple** al:F4 F | fixed | - |
| I111 | major | - | Apple TV: "No matches" appears on the first letter typed | **apple** al:F5 F | fixed | - |
| I112 | major | - | Apple TV: Library's Radio row uses `.buttonStyle(.plain)` | **apple** al:F7 F | fixed | - |
| I113 | major | design | Apple TV: the transport row is one fixed-size line of up to eleven labeled buttons | **apple** al:F11 O | open | P09 |
| I114 | minor | design | Pushed pages load forever when the catalog cannot open | **apple** al:F14 O | open | P09 |
| I115 | minor | feature | A listener's search offers "Add a Script" | **apple** al:F17 O | open | P09 |
| I116 | minor | design | Apple TV: About Ear Drama has nothing focus can land on | **apple** al:F18 O | open | P09 |
| I117 | minor | design | Lists that can be emptied have no empty state, and History does not refresh | **apple** al:F21 O | open | P09 |
| I118 | minor | hygiene | One glyph, four meanings; and the Level toggle has no visible name | **apple** al:F28 O | open | P09 |
| I119 | minor | hygiene | Apple TV: person page's order button names the state, not the action | **apple** al:F29 O | open | P09 |
| I120 | minor | fix | 0 min in | **apple** al:F30 O | open | P09 |
| I121 | minor | design | VoiceOver never hears the time remaining; the TV's year strip cannot be changed | **apple** al:F31 O | open | P09 |
| I122 | minor | design | iPhone Search: the empty state is laid over the genre field | **apple** al:F32 O | open | P09 |
| I123 | minor | design | Apple TV Home: "All" beside Most heard voices is hard to reach | **apple** al:F33 O | open | P09 |
| I124 | minor | hygiene | Stubs: the watch shows raw ids; CarPlay lists go stale | **apple** al:F34 O | open | P09 |
| I125 | major | - | Full lists from Library open with their first rows under the top bar | **android** dl:F1 F | fixed | - |
| I126 | major | - | TV, A to Z: twenty-seven letter chips stand between Network and the decades | **android** dl:F8 F | fixed | - |
| I127 | major | - | Sheets, cards, switches and snackbars wear Material's baseline lavender-grey | **android** dl:F9 F | fixed | - |
| I128 | major | - | Play's icon touches its label on the episode page | **android** dl:F10 F | fixed | - |
| I129 | major | feature | Home is built from nothing at every cold start, behind two spinners and two network fetches | **android** dl:F13 P | partial | P11 |
| I130 | major | design | Typed search narrows only the first 1,000 episode matches | **android** dl:F14 P | partial | P11 |
| I131 | major | - | On a phone the episode page's Play is below the first screen | **android** dl:F16 F | fixed | - |
| I132 | major | - | R22 is not met: the episode's head is not the show's control | **android** dl:F17 F | fixed | - |
| I133 | major | - | Nothing says an episode has been heard, is in progress, or is downloaded | **android** dl:F18 F | fixed | - |
| I134 | major | - | A started episode can never be removed from Continue or Up next | **android** dl:F19 F | fixed | - |
| I135 | major | - | Stations draws Listen live as an outlined play circle, the reverse of the rule and of every other Play | **android** dl:F21 F | fixed | - |
| I136 | major | - | TV: the mini player, and so speed and sleep, may be out of the D-pad's reach | **android** dl:F22 F | fixed | - |
| I137 | minor | - | The sleep timer set to "End of this episode" shows no sign that it is set | **android** dl:F24 F | fixed | - |
| I138 | minor | - | Speed is forgotten when the app restarts | **android** dl:F26 F | fixed | - |
| I139 | minor | - | After the app is killed with the player open, it returns to a sheet saying "Nothing is playing." | **android** dl:F27 F | fixed | - |
| I140 | minor | - | The media notification opens the app, not the player | **android** dl:F29 F | fixed | - |
| I141 | minor | - | Home's date is fixed when the screen is first drawn | **android** dl:F32 F | fixed | - |
| I142 | minor | - | The letter rail is taller than a small or landscape screen | **android** dl:F34 F | fixed | - |
| I143 | minor | design | Dead rows and missing haptics in Library | **android** dl:F38 P | partial | P11 |
| I144 | minor | - | Back at the root of Search, Record or Library leaves the app | **android** dl:F39 F | fixed | - |
| I145 | minor | hygiene | Not launch-ready pieces | **android** dl:F40 O | open | P11 |
| I146 | major | - | Listen Together's sheet drops keyboard focus every time the member count changes | **web** gw:G03 F | fixed | - |
| I147 | major | - | A refusal in the cast-by-ear bar is written into a one-line, ellipsized slot | **web** gw:G06 F | fixed | - |
| I148 | major | - | Library > Classes hides "Waits for the school's consent" behind an ellipsis | **web** gw:G07 F | fixed | - |
| I149 | major | - | Cast by ear on a phone in landscape leaves almost no page: the dock has no height rules | **web** gw:G10 F | fixed | - |
| I150 | minor | - | Explanatory captions the owner's rule forbids | **web** gw:G14 F | fixed | - |
| I151 | minor | - | The voice settings' Kokoro control can paint a stale state | **web** gw:G16 F | fixed | - |
| I152 | minor | - | The "Hear {part}" button and line counts exist only at 860 px and wider | **web** gw:G18 F | fixed | - |
| I153 | minor | design | Two voice sheets can say "No voice" with no way forward on a managed Chromebook | **web** gw:G19 O | open | P04 |
| I154 | minor | design | The studio footer at 320 px: Done plus four icon buttons plus the record button | **web** gw:G20 O | open | P04 |
| I155 | minor | - | A sound pack download that fails for space reads "Try again" forever | **web** gw:G25 F | fixed | - |
| I156 | minor | - | Decoded sounds are cached for the life of the page | **web** gw:G26 F | fixed | - |
| I157 | minor | - | The class page's "Export class" writes names and takes to Downloads with no notice | **web** gw:G27 F | fixed | - |
| I158 | minor | - | `Together` sheet: member line is replaced whole, so a screen reader re-reads it each poll | **web** gw:G28 F | fixed | - |
| I159 | minor | fix | Home's "Try a line" starts an ear drama on first press, and the retry text says "production" | **web** gw:G29 O | open | P04 |
| I160 | minor | - | Dark-mode and undefined-variable checks found nothing to fix (recorded so nobody re-checks) | **web** gw:G30 W | wont-fix | - |
| I161 | minor | - | Turning off every voice in Library Voices changes nothing, and the switches say otherwise | **apple** ga:G11 F | fixed | - |
| I162 | minor | design | Hear is dimmed on every voice row with no reason when today's scene is not loaded | **apple** ga:G12 O | open | P06 |
| I163 | minor | fix | Cast by Ear's Done refusal is 2.5 seconds of grey subtitle | **apple** ga:G14 O | open | P06 |
| I164 | minor | design | Try Again under "Leave SharePlay to play this." creates a kept script | **apple** ga:G15 O | open | P06 |
| I165 | minor | fix | Own-script Cut places the cut by a hard-coded 4.5 pt per character | **apple** ga:G16 O | open | P06 |
| I166 | minor | fix | Report Script closes on failure and sends twice on a double tap | **apple** ga:G18 O | open | P06 |
| I167 | minor | hygiene | Search > Ear dramas hides a failed "Show more" and a stale cache | **apple** ga:G19 O | open | P06 |
| I168 | minor | - | Apple TV pairing asks the server every 2 seconds whatever the answer | **apple** ga:G23 F | fixed | - |
| I169 | minor | - | Apple TV Library says "Nothing played yet" above a list of ear dramas | **apple** ga:G24 F | fixed | - |
| I170 | minor | fix | Mac: "Save as Text" and "Save as Text..." sit side by side on an own script | **apple** ga:G27 O | open | P06 |
| I171 | minor | fix | Pitch and Speed in the voice picker stay enabled looking while "Not Read" greys them, and the preview dims with no reason on a dir | **apple** ga:G29 O | open | P06 |
| I172 | minor | design | A part's "Leave Out" and "Not a Part" in Parts have no confirm and are undoable only by the toolbar Undo | **apple** ga:G30 O | open | P06 |
| I173 | major | - | Smart TV: Left and Right on the Now Playing slider move focus instead of seeking, and a radio knob does both | **web** gv:GL-06 F | fixed | - |
| I174 | major | - | Smart TV packages leave out `fonts/`, `art/` and every script `index.html` does not name | **web** gv:GL-07 F | fixed | - |
| I175 | minor | - | One or two letters of a search are silently ignored | **web** gv:GL-08 F | fixed | - |
| I176 | minor | - | Home and lists fire one `role="alert"` per failed shelf | **web** gv:GL-09 F | fixed | - |
| I177 | minor | - | Smart TV: the Voices scope is hidden, so people cannot be browsed | **web** gv:GL-11 F | fixed | - |
| I178 | minor | design | Radio mode's first push button is named "Dial", which says nothing | **web** gv:GL-12 O | open | P12 |
| I179 | minor | - | The take-down form refuses in a line under the button and moves nothing | **web** gv:GL-15 F | fixed | - |
| I180 | minor | hygiene | The disclosure arrows on Stations' runs are CSS text glyphs | **web** gv:GL-17 O | open | P12 |
| I181 | minor | fix | The radio reads the theme once when it is mounted, so a theme change leaves the set drawn for the old room | **web** gv:GL-18 O | open | P12 |
| I182 | minor | fix | Radio knobs claim the mouse wheel anywhere near them | **web** gv:GL-19 O | open | P12 |
| I183 | minor | hygiene | The packaged TV icons are placeholders, and the webOS icon color is the recording red | **web** gv:GL-20 O | open | P12 |
| I184 | major | - | CarPlay will not connect when the entitlement lands: the scene manifest never says multiple scenes | **apple** gz:G1 F | fixed | - |
| I185 | major | feature | No Siri, Shortcuts, widget, Handoff or Spotlight on any Apple platform; the car's voice path is written and unreachable | **apple** gz:G5 P | partial | P15 |
| I186 | major | - | Mac: `onOpenURL` on a `WindowGroup` opens a new main window per link, and each main window shares one navigation state | **apple** gz:G6 F | fixed | - |
| I187 | minor | - | CarPlay never reconciles downloads or catalog when the car launches the app with no phone window | **apple** gz:G11 F | fixed | - |
| I188 | minor | - | Apple Watch stub: never populated, shows raw ids, and is not shipped | **apple** gz:G14 W | wont-fix | - |
| I189 | minor | feature | Top Shelf: an item with no allowed picture is a blank tile, and Play does not play | **apple** gz:G15 O | open | P15 |
| I190 | minor | hygiene | Top Shelf order and staleness rest on the TV staying on the Continue task | **apple** gz:G16 O | open | P09 |
| I191 | minor | design | iPhone Duo: closing the phone with the player in `panes` presentation is decided once, and a fold during `Add a Script` or the rea | **apple** gz:G31 O | open | P09 |
| I192 | major | design | The Fire TV GMS audit passes without checking anything, and the app carries GMS code unflavored | **android** gd:G2 O | open | PLAY |
| I193 | major | fix | Fire OS 7 devices cannot install: minSdk 29 | **android** gd:G3 O | open | PLAY |
| I194 | major | - | No notification permission on Android 13+: the playback notification, and every later one, is never asked for | **android** gd:G7 F | fixed | - |
| I195 | major | - | Android Auto "play X" with no match plays something else, silently | **android** gd:G8 F | fixed | - |
| I196 | major | feature | A new phone loses every recording, script and mark: backup is off while the backup rules assume it is on | **android** gd:G9 O | open | PLAY |
| I197 | minor | - | Cast: the Level volume control stays live in a session where it does nothing | **android** gd:G10 F | fixed | - |
| I198 | minor | fix | Sign in with Apple's state lives in memory only | **android** gd:G14 O | open | P11 |
| I199 | minor | - | Configuration changes the Activity does not handle recreate it | **android** gd:G17 F | fixed | - |
| I200 | minor | fix | Car folders say "1 episodes" | **android** gd:G20 O | open | P11 |
| I201 | minor | hygiene | The TV banner is a placeholder: a flat slate field with a default sans-serif title | **android** gd:G21 O | open | PLAY |
| I202 | minor | - | The 10-foot type floor is the phone ramp | **android** gd:G22 F | fixed | - |
| I203 | minor | - | The Wear OS module is a screen that never changes | **android** gd:G23 W | wont-fix | - |
| I204 | minor | design | Radio mode on a phone: the radio's controls are gestures only for sighted touch, and the chrome fades under TalkBack's focus delay | **android** gd:G25 O | open | P11 |
| I205 | minor | feature | The Cast button is only in the full player | **android** gd:G26 O | open | P11 |
| I206 | minor | - | The Downloads empty state in Library explains instead of stating a fact | **android** gd:G28 F | fixed | - |
| I207 | blocker | feature | Most of the "shows" are single uploads, and most of the catalog has no date | **worker/catalog** gc:CT-01 O | open | P02b |
| I208 | blocker | - | Undated, plainly modern recordings are shown as "No rights claim known" | **worker/catalog** gc:CT-02 F | fixed | - |
| I209 | major | - | The same broadcast appears twice, under two titles or two dates | **worker/catalog** gc:CT-03 F | fixed | - |
| I210 | major | - | A series' date range disagrees with its own episodes, and 29 series collapse to one date | **worker/catalog** gc:CT-04 F | fixed | - |
| I211 | major | fix | One show under several names and keys | **worker/catalog** gc:CT-05 P | partial | P02 |
| I212 | major | - | Pictures that are film or TV stills, or of the wrong person | **worker/catalog** gc:CT-06 F | fixed | - |
| I213 | major | - | Out-of-scope music, concerts, jingles and speeches are still in the catalog | **worker/catalog** gc:CT-07 F | fixed | - |
| I214 | major | fix | Non-US productions are shown although the catalog's own rule hides them | **worker/catalog** gc:CT-08 P | partial | P02 |
| I215 | major | fix | Raw file codes, cut-off words and uploader tags survive in titles | **worker/catalog** gc:CT-09 P | partial | P02 |
| I216 | major | - | Series names that are file names, label numbers or typos | **worker/catalog** gc:CT-10 F | fixed | - |
| I217 | major | feature | Genres: a third have none, and the visible ones are often wrong | **worker/catalog** gc:CT-11 O | open | P02 |
| I218 | major | feature | Compilations and uploader collections are shown as series | **worker/catalog** gc:CT-12 O | open | P02b |
| I219 | major | feature | Network, credits and sponsor are missing for most episodes, and some networks are not networks | **worker/catalog** gc:CT-13 O | open | P02 |
| I220 | major | fix | Large commercially owned or television programs sit in the catalog as "no rights claim known" | **worker/catalog** gc:CT-14 P | partial | P02 |
| I221 | minor | - | Public domain wording | **worker/catalog** gc:CT-15 F | fixed | - |
| I222 | minor | fix | Episodes whose first copy is Ogg or Opus | **worker/catalog** gc:CT-16 P | partial | P02 |
| I223 | minor | - | Lengths at the edges | **worker/catalog** gc:CT-17 F | fixed | - |
| I224 | minor | - | Audio liveness is fine in the sample | **worker/catalog** gc:CT-18 W | wont-fix | - |
| I225 | major | - | A class code is the only secret, and anyone holding it can take a student's seat | **worker/catalog** gc:WK-01 F | fixed | - |
| I226 | major | - | Two members can claim the same part at once, and the second silently wins | **worker/catalog** gc:WK-02 F | fixed | - |
| I227 | major | fix | The free-plan budget is not measured for the held polls | **worker/catalog** gc:WK-03 O | open | P01b |
| I228 | major | fix | Nothing tests the free plan's 10 ms CPU limit | **worker/catalog** gc:WK-04 O | open | P01b |
| I229 | major | - | One account can fill the shared script store for everyone | **worker/catalog** gc:WK-05 F | fixed | - |
| I230 | major | - | The name gate refuses real surnames | **worker/catalog** gc:WK-06 F | fixed | - |
| I231 | major | - | A dismissed report still hides a take from every open-invite viewer, forever | **worker/catalog** gc:WK-07 F | fixed | - |
| I232 | minor | fix | The identity-token nonce is optional | **worker/catalog** gc:WK-08 O | open | P01b |
| I233 | minor | fix | A lost refresh response signs the person out everywhere | **worker/catalog** gc:WK-09 O | open | P01b |
| I234 | minor | design | Reports have no volume cap and cannot be rate-limited by target | **worker/catalog** gc:WK-10 O | open | P01b |
| I235 | minor | fix | Take-down form: unbounded body and a storage-fill route | **worker/catalog** gc:WK-11 O | open | P01b |
| I236 | minor | fix | Reading-room and Listen Together codes are guessable at the stated limits | **worker/catalog** gc:WK-12 O | open | P01b |
| I237 | minor | hygiene | The 13-and-over gate for individual publishing is the client's alone | **worker/catalog** gc:WK-13 O | open | P01b |
| I238 | minor | fix | Account notices that reach no one, and a class that ends without warning | **worker/catalog** gc:WK-14 O | open | P01b |
| I239 | minor | fix | Account deletion is two steps, not one transaction | **worker/catalog** gc:WK-15 O | open | P01b |
| I240 | minor | design | Origin `null` is refused, so smart-TV web packages cannot reach the Worker | **worker/catalog** gc:WK-17 O | open | P01b |
| I241 | minor | hygiene | Old clients (1.2.9) after Decision 098: no defect found, two things to watch | **worker/catalog** gc:WK-18 O | open | P01b |
| I242 | minor | hygiene | `docs/WORKER.md` is stale on Durable Objects and free-plan numbers | **worker/catalog** gc:WK-19 O | open | P01b |
| I243 | minor | hygiene | Error shape is not one shape | **worker/catalog** gc:WK-20 O | open | P01b |
| I244 | minor | hygiene | Test coverage gaps against the routes | **worker/catalog** gc:WK-21 O | open | P01b |

## Appendix: every finding

| finding | issue | state | kind | package | note |
|---|---|---|---|---|---|
| wm:W01 | I001 | fixed | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:W02 | I001 | fixed | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:W03 | I005 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W04 | I003 | fixed | - | - | fixed 3a466269 (1.2.24) |
| wm:W05 | I002 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W06 | I002 | partial | blocker-fix | P14 | 9d725ee2 stops a class code moving a held seat; a typed room code in a class reading still asks for the class code (js/read-core.js:311); P14 proves it end to end |
| wm:W07 | I003 | fixed | - | - | fixed 3a466269 (1.2.24) |
| wm:W08 | I003 | fixed | - | - | fixed 3a466269 (1.2.24) |
| wm:W09 | I057 | open | feature | P01b | not touched: owner call, one Worker line (worker/src/plays.js reopenRefusal) |
| wm:W10 | I003 | fixed | - | - | fixed 3a466269 (1.2.24) |
| wm:W11 | I003 | fixed | - | - | fixed 3a466269 (1.2.24) |
| wm:W12 | I007 | fixed | - | - | fixed bda39ff7 (1.2.16) |
| wm:W13 | I007 | fixed | - | - | fixed bda39ff7 (1.2.16) |
| wm:W14 | I009 | fixed | - | - | fixed 613c36e0 (1.2.26) |
| wm:W15 | I058 | fixed | - | - | fixed bda39ff7 (1.2.16) |
| wm:W16 | I010 | fixed | - | - | 1bf52353, c0110ec4: M4A (AAC), else Ogg Opus, else WAV; js/plays-encode.js:185 |
| wm:W17 | I010 | fixed | - | - | a9dce432: a complete play reads Recorded, js/plays-ui.js:117 |
| wm:W18 | I014 | open | feature | P04 | not touched: no sound line still means no sound; adding a sound still a long press |
| wm:W19 | I014 | open | feature | P04 | not touched: no sound line still means no sound; adding a sound still a long press |
| wm:W20 | I004 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W21 | I006 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W22 | I001 | fixed | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:W23 | I018 | open | feature | P04 | not touched: Add a script is plain text only (no pdf/docx in js/own-ui.js, own-core.js) |
| wm:W24 | I004 | fixed | - | - | fe0600c9: class, reading and shared plays never count; refusal offers Delete {title}, js/plays-ui.js:471 |
| wm:W25 | I006 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W26 | I008 | fixed | - | - | fixed bda39ff7 (1.2.16) |
| wm:W27 | I059 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W28 | I004 | partial | fix | P04 | cafc915d: Take part signed out says why (js/plays-ui.js:154) and the age question is a year field; the name field still waits until after sign-in (unverified) |
| wm:W29 | I007 | fixed | - | - | fixed bda39ff7 (1.2.16) |
| wm:W30 | I021 | partial | hygiene | P04 | closed for the recording surfaces (bda39ff7); other icon-only controls remain |
| wm:W31 | I022 | partial | design | P04 | closed for the recording surfaces (bda39ff7); targets found by gap G11, G12 remain |
| wm:W32 | I060 | open | hygiene | P04 | not touched since the list (tick 27: W32 to W40 not touched) |
| wm:W33 | I061 | open | hygiene | P04 | not touched since the list (tick 27: W32 to W40 not touched) |
| wm:W34 | I012 | partial | fix | P04 | Delete unused takes asks (3a466269); other destructive acts remain |
| wm:W35 | I062 | fixed | - | - | cafc915d: Library row says what is left of my parts, js/plays-ui.js:125 |
| wm:W36 | I006 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W37 | I063 | open | fix | P04 | not touched since the list (tick 27: W32 to W40 not touched) |
| wm:W38 | I006 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W39 | I064 | open | design | P04 | not touched since the list (tick 27: W32 to W40 not touched) |
| wm:W40 | I065 | open | design | P04 | not touched since the list (tick 27: W32 to W40 not touched) |
| wm:R1 | I001 | fixed | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:R2 | I003 | fixed | - | - | fixed 3a466269 (1.2.24) |
| wm:R3 | I010 | fixed | - | - | a9dce432: a complete play reads Recorded, js/plays-ui.js:117 |
| wm:R4 | I009 | fixed | - | - | fixed 613c36e0 (1.2.26) |
| wm:R5 | I006 | fixed | - | - | fixed f7c5b4dc (1.2.17) |
| am:A1 | I066 | fixed | - | - | fixed 0e5b4dbc (1.2.18) |
| am:A2 | I001 | fixed | - | - | fixed 0fbe4eea (1.2.20) |
| am:A3 | I004 | fixed | - | - | 4fdf4052: age answer per account (apple/Core/Plays/AgeGate.swift:7), class work free, Sign Out asks Keep or Clear |
| am:A4 | I002 | fixed | - | - | fixed 0fbe4eea (1.2.20) |
| am:A5 | I008 | fixed | - | - | fixed 0e5b4dbc (1.2.18) |
| am:A6 | I008 | fixed | - | - | fixed 0e5b4dbc (1.2.18) |
| am:A7 | I003 | fixed | - | - | fixed 629bae93 (1.2.23) |
| am:A8 | I003 | fixed | - | - | fixed 629bae93 (1.2.23) |
| am:A9 | I024 | fixed | - | - | 6cfaf4ce: a first studio session starts in Step |
| am:A10 | I024 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A11 | I004 | fixed | - | - | 4fdf4052: age answer per account (apple/Core/Plays/AgeGate.swift:7), class work free, Sign Out asks Keep or Clear |
| am:A12 | I002 | fixed | - | - | fixed 0fbe4eea (1.2.20) |
| am:A13 | I006 | fixed | - | - | 18a62e49: class page casts before a reading; takes kept while the app is in front; Remove asks first |
| am:A14 | I002 | fixed | - | - | fixed 0fbe4eea (1.2.20) |
| am:A15 | I003 | fixed | - | - | fixed 629bae93 (1.2.23) |
| am:A16 | I010 | fixed | - | - | 2a35ae10: Recorded, Play, Share, Save a Copy; apple/Core/Plays/MixFile.swift:21 |
| am:A17 | I005 | fixed | - | - | 18a62e49: class page casts before a reading; takes kept while the app is in front; Remove asks first |
| am:A18 | I067 | open | design | P06 | tick 25: TV play-tile focus not done (I067) |
| am:A19 | I007 | partial | design | P06 | record control keeps its sentence and Open Settings (0e5b4dbc E3); gate retry and restricted-mic wording unverified |
| am:A20 | I009 | fixed | - | - | a6ac2f33: the headphones step is gone; apple/Shared/MicCheckView.swift:5 (headphones is optional) |
| am:A21 | I012 | fixed | - | - | 18a62e49: class page casts before a reading; takes kept while the app is in front; Remove asks first |
| am:A22 | I012 | open | fix | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A23 | I068 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A24 | I069 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A25 | I026 | open | design | P06 | apple/Shared/RecordingScreen.swift:9 still compiled; Mac Recording menu items removed in 1ba60201 (gz:G7) |
| am:A26 | I025 | open | hygiene | SWEEP-APPLE | words sweep for Apple not run (python3 tools/test_make_words.py --strict lists 18 lines) |
| am:A27 | I070 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A28 | I017 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A29 | I071 | fixed | - | - | 6cfaf4ce: the first Invite opens the share sheet |
| am:A30 | I072 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A31 | I001 | unverified | fix | P06 | 0fbe4eea claims a share card on every code; looked for a share or invite control in apple/Shared/ReadRoomReader.swift and found none (it may live elsewhere) |
| am:A32 | I019 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A33 | I019 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A34 | I020 | partial | design | P06 | 6cfaf4ce: one ink lead per making screen (PlayLead.of); a fourth Record form not re-checked |
| am:A35 | I023 | partial | hygiene | P06 | record glyph follows Dynamic Type (0e5b4dbc); literal sizes and one-line buttons remain |
| am:A36 | I021 | partial | design | P06 | recording status marked as updating (0e5b4dbc); disabled takes chip remains |
| am:A37 | I073 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A38 | I074 | open | hygiene | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:A39 | I009 | fixed | - | - | a6ac2f33: room tone floor comes from the mic check, apple/Core/Plays/RecordingSession.swift:226 |
| am:A40 | I075 | open | design | P06 | not touched (tick 25 lists A23 and the Mac three-window recording as not done); apple/macOS/ContentView_macOS.swift:291 still opens recording windows |
| am:R1 | I001 | fixed | - | - | fixed 0fbe4eea (1.2.20) |
| am:R2 | I024 | partial | fix | P06 | 6cfaf4ce: Step first, one lead; Again/Keep/Sent path not run on a device |
| am:R3 | I004 | fixed | - | - | 4fdf4052: age answer per account (apple/Core/Plays/AgeGate.swift:7), class work free, Sign Out asks Keep or Clear |
| am:R4 | I009 | fixed | - | - | fixed 0e5b4dbc (1.2.18) |
| am:R5 | I025 | open | hygiene | SWEEP-APPLE | words sweep for Apple not run (python3 tools/test_make_words.py --strict lists 18 lines) |
| dm:A01 | I001 | fixed | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A02 | I001 | fixed | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A03 | I006 | fixed | - | - | b364ab4a: the class page casts before reading, picks the play with the finder, rotates its code, Remove asks |
| dm:A04 | I008 | fixed | - | - | fixed d32ffdee (1.2.19) |
| dm:A05 | I007 | fixed | - | - | fixed d32ffdee (1.2.19) |
| dm:A06 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25) |
| dm:A07 | I006 | fixed | - | - | b364ab4a: the class page casts before reading, picks the play with the finder, rotates its code, Remove asks |
| dm:A08 | I007 | fixed | - | - | fixed d32ffdee (1.2.19) |
| dm:A09 | I076 | open | blocker-fix | DEVICES | recording and sharing never run on a device; needs the device pass |
| dm:A10 | I002 | fixed | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A11 | I002 | partial | design | P07b | closed for links (72fe84d9); the name is still thrown away and a typed room code asks a class code (P01 for seat names) |
| dm:A12 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25) |
| dm:A13 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25) |
| dm:A14 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25) |
| dm:A15 | I024 | open | design | P07b | built on unmerged branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f, P07b; cloud run unread); main still has ui/screens/RecordingScreen.kt:83 |
| dm:A16 | I009 | fixed | - | - | 33fb177f (1.2.29); android/.../screens/MicCheckView.kt, plays/MicCheck present |
| dm:A17 | I012 | partial | fix | P07b | safety only: Discard the run asks (d32ffdee); the other two delete paths and names remain |
| dm:A18 | I004 | partial | design | P07b | f4c73d0e closed the parts half; the scene-card flow is on branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f), not merged |
| dm:A19 | I004 | fixed | - | - | f4c73d0e: shared device limit follows the person; refusal offers Delete {title} |
| dm:A20 | I077 | open | feature | P07b | built on unmerged branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f, P07b; cloud run unread); main still has ui/screens/RecordingScreen.kt:83 |
| dm:A21 | I002 | fixed | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A22 | I078 | fixed | - | - | f60d53c0: Back asks before discarding casting; cast sheet never blank or dead |
| dm:A23 | I012 | fixed | - | - | b364ab4a: the class page casts before reading, picks the play with the finder, rotates its code, Remove asks |
| dm:A24 | I010 | fixed | - | - | 84ac17c2: Recorded, Play, Share, Save a copy; ui/ExportRow.kt:68 |
| dm:A26 | I079 | open | design | P07b | not done (tick 33 lists them); not on main |
| dm:A27 | I020 | open | design | P07b | built on unmerged branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f, P07b; cloud run unread); main still has ui/screens/RecordingScreen.kt:83 |
| dm:A28 | I019 | open | design | P07b | not done (tick 33 lists them); not on main |
| dm:A29 | I019 | open | design | P07b | not done (tick 33 lists them); not on main |
| dm:A30 | I080 | fixed | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A31 | I081 | fixed | - | - | f60d53c0: Back asks before discarding casting; cast sheet never blank or dead |
| dm:A32 | I082 | fixed | - | - | f60d53c0: Back asks before discarding casting; cast sheet never blank or dead |
| dm:A33 | I025 | open | hygiene | P07b | built on unmerged branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f, P07b; cloud run unread); main still has ui/screens/RecordingScreen.kt:83 |
| dm:A34 | I083 | open | design | P07b | not done (tick 33 lists them); not on main |
| dm:A35 | I014 | open | feature | P07b | not done (tick 33 lists them); not on main |
| dm:A36 | I013 | open | fix | P07b | not done (tick 33 lists them); not on main |
| dm:A37 | I084 | open | design | P07b | not done (tick 33 lists them); not on main |
| dm:A38 | I085 | open | fix | P07b | not done (tick 33 lists them); not on main |
| dm:A39 | I018 | open | fix | P07b | not done (tick 33 lists them); not on main |
| dm:A40 | I021 | fixed | - | - | fixed d32ffdee (1.2.19) |
| dm:A41 | I025 | open | hygiene | SWEEP-ANDROID | words for one thing; Android words sweep not run (25 lines) |
| dm:A42 | I086 | open | design | P07b | not done (tick 33 lists them); not on main |
| dm:A43 | I087 | open | hygiene | P07b | built on unmerged branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f, P07b; cloud run unread); main still has ui/screens/RecordingScreen.kt:83 |
| dm:A44 | I026 | open | design | P07b | built on unmerged branch worktree-agent-a4cde67a2c4cdb5b5 (a91c526f, P07b; cloud run unread); main still has ui/screens/RecordingScreen.kt:83 |
| wl:WL-01 | I088 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-02 | I089 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-03 | I090 | fixed | - | - | fixed 49c0bf17 (1.2.14) |
| wl:WL-04 | I030 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-05 | I030 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-06 | I030 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-07 | I091 | fixed | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-08 | I046 | fixed | - | - | 96e66620: smart-TV Back, disclosures and 24 px text (GL-01, GL-02, GL-03) |
| wl:WL-09 | I046 | fixed | - | - | 96e66620: smart-TV Back, disclosures and 24 px text (GL-01, GL-02, GL-03) |
| wl:WL-10 | I046 | fixed | - | - | 96e66620: smart-TV Back, disclosures and 24 px text (GL-01, GL-02, GL-03) |
| wl:WL-11 | I092 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-12 | I093 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-13 | I031 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-14 | I094 | fixed | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-15 | I047 | fixed | - | - | 62dc06f0: icon set, /favicon.ico, styled 404 (404.html:12; manifest.json:15) |
| wl:WL-16 | I004 | fixed | - | - | fe0600c9: Sign out asks Keep or Clear; js/account.js:237 |
| wl:WL-17 | I095 | fixed | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-18 | I096 | open | design | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-19 | I097 | open | feature | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-20 | I098 | fixed | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-21 | I025 | open | hygiene | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-22 | I025 | open | hygiene | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-23 | I022 | partial | design | P12 | 62dc06f0: Reload and Try again are 44 px; row and chip targets not re-measured |
| wl:WL-24 | I099 | open | design | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-25 | I100 | open | fix | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-26 | I033 | open | design | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-27 | I101 | open | design | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-28 | I053 | open | fix | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-29 | I102 | open | feature | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-30 | I048 | fixed | - | - | 62dc06f0: icon set, /favicon.ico, styled 404 (404.html:12; manifest.json:15) |
| wl:WL-31 | I029 | open | fix | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-32 | I103 | fixed | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-33 | I020 | fixed | - | - | cafc915d: .btn-accent gone, Delete account outlined; no btn-accent in css/ or js/ |
| wl:WL-34 | I025 | open | hygiene | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-35 | I104 | open | fix | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-36 | I105 | open | fix | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-37 | I106 | open | hygiene | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-38 | I107 | open | hygiene | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| wl:WL-39 | I108 | open | hygiene | P12 | not touched (tick 32: WL-18 to WL-38 only in part) |
| al:F1 | I030 | fixed | - | - | e6e7bc73: a failed or refused Play says so; apple/iOS/PlayerViews_iOS.swift:12 |
| al:F2 | I030 | fixed | - | - | e6e7bc73: a failed or refused Play says so; apple/iOS/PlayerViews_iOS.swift:12 |
| al:F3 | I109 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F4 | I110 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F5 | I111 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F6 | I052 | open | fix | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F7 | I112 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F8 | I022 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F9 | I036 | partial | design | P09 | e6e7bc73: iOS choices that give nothing are hidden; the TV Genre menu and hidden decade remain |
| al:F10 | I034 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F11 | I113 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F12 | I055 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F13 | I054 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F14 | I114 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F15 | I037 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F16 | I025 | partial | hygiene | SWEEP-APPLE | e6e7bc73 renamed in part (Shows, Popular, Continue, Transcript); other places remain, words sweep |
| al:F17 | I115 | open | feature | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F18 | I116 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F19 | I050 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F20 | I032 | fixed | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F21 | I117 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F22 | I051 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F23 | I051 | open | fix | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F24 | I051 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F25 | I033 | open | hygiene | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F26 | I042 | open | fix | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F27 | I053 | open | fix | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F28 | I118 | open | hygiene | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F29 | I119 | open | hygiene | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F30 | I120 | open | fix | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F31 | I121 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F32 | I122 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F33 | I123 | open | design | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| al:F34 | I124 | open | hygiene | P09 | not reached (tick 29: F6, F11, F13, F14, F17 to F19, F21 to F34 open) |
| dl:F1 | I125 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F2 | I030 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F3 | I036 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F4 | I036 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F5 | I036 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F6 | I049 | open | design | P10 | tick 26: TV Back keeping the item left, and ring shape, not done |
| dl:F7 | I049 | fixed | - | - | 584a1a90: tvFocusMark before clickable (ui/PageParts.kt:88), A to Z in its own row, TV rail item for Now Playing |
| dl:F8 | I126 | fixed | - | - | 584a1a90: tvFocusMark before clickable (ui/PageParts.kt:88), A to Z in its own row, TV rail item for Now Playing |
| dl:F9 | I127 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F10 | I128 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F11 | I034 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F12 | I035 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F13 | I129 | partial | feature | P11 | d9e87b9d: the hero draws from disk; the shelves still wait behind a spinner |
| dl:F14 | I130 | partial | design | P11 | search reads 10,000 matches before narrowing (bfa63dd9), not narrowed in SQL |
| dl:F15 | I031 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F16 | I131 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F17 | I132 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F18 | I133 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F19 | I134 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F20 | I054 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F21 | I135 | fixed | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F22 | I136 | fixed | - | - | 584a1a90: tvFocusMark before clickable (ui/PageParts.kt:88), A to Z in its own row, TV rail item for Now Playing |
| dl:F23 | I049 | open | design | P10 | tick 26: TV Back keeping the item left, and ring shape, not done |
| dl:F24 | I137 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F25 | I032 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F26 | I138 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F27 | I139 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F28 | I030 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F29 | I140 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F30 | I055 | open | feature | P11 | not done (tick 28) |
| dl:F31 | I053 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F32 | I141 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F33 | I022 | partial | design | P11 | d9e87b9d: targets raised; year bars and decade cells not |
| dl:F34 | I142 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F35 | I023 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F36 | I025 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F37 | I029 | fixed | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F38 | I143 | partial | design | P11 | d9e87b9d: dead rows fixed; the Marks row still opens nothing (dm:A42) |
| dl:F39 | I144 | fixed | - | - | 13e24658: Back at a tab root returns to Home |
| dl:F40 | I145 | open | hygiene | P11 | not done (tick 28) |
| gw:G01 | I017 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G02 | I016 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G03 | I146 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G04 | I028 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G05 | I025 | fixed | - | - | 48deb3f4: web words sweep, test_make_words --strict web failures 24 to 0 |
| gw:G06 | I147 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G07 | I148 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G08 | I004 | partial | fix | P04 | fe0600c9: Clear this device (js/app.js:2902); a class seat's second sign-out step is not done |
| gw:G09 | I015 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G10 | I149 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G11 | I022 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G12 | I022 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G13 | I021 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G14 | I150 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G15 | I015 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G16 | I151 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G17 | I016 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G18 | I152 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G19 | I153 | open | design | P04 | not touched (tick 27); G22 Record this keeps its name (owner call) |
| gw:G20 | I154 | open | design | P04 | not touched (tick 27); G22 Record this keeps its name (owner call) |
| gw:G21 | I025 | partial | hygiene | P04 | 48deb3f4 swept the retired words; three names for one code across the shared screens not re-checked |
| gw:G22 | I027 | open | design | P04 | not touched (tick 27); G22 Record this keeps its name (owner call) |
| gw:G23 | I029 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G24 | I018 | open | hygiene | P04 | not touched (tick 27); G22 Record this keeps its name (owner call) |
| gw:G25 | I155 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G26 | I156 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G27 | I157 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G28 | I158 | fixed | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G29 | I159 | open | fix | P04 | not touched (tick 27); G22 Record this keeps its name (owner call) |
| gw:G30 | I160 | wont-fix | - | - | the reader recorded that nothing needs fixing (checks found no defect) |
| gw:R1 | I004 | partial | feature | P04 | fe0600c9 built Clear this device; one place for it on every surface not checked |
| gw:R2 | I016 | open | fix | P04 | not touched (tick 27); G22 Record this keeps its name (owner call) |
| ga:G1 | I011 | fixed | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:G2 | I011 | fixed | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:G3 | I010 | fixed | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:G4 | I050 | fixed | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:G5 | I014 | partial | feature | P06 | 664cc474: dock reads No sound yet; Add a Sound Here not done (tick 25) |
| ga:G6 | I013 | fixed | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G7 | I021 | fixed | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G8 | I004 | fixed | - | - | 4fdf4052: Clear This Device, Cast by Ear naming, per-account age answer |
| ga:G9 | I027 | fixed | - | - | 4fdf4052: Clear This Device, Cast by Ear naming, per-account age answer |
| ga:G10 | I035 | fixed | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G11 | I161 | fixed | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G12 | I162 | open | design | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G13 | I015 | open | feature | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G14 | I163 | open | fix | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G15 | I164 | open | design | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G16 | I165 | open | fix | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G17 | I018 | open | feature | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G18 | I166 | open | fix | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G19 | I167 | open | hygiene | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G20 | I023 | open | design | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G21 | I017 | open | design | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G22 | I025 | partial | hygiene | SWEEP-APPLE | 664cc474 renamed Delete Ear Drama; other retired words remain |
| ga:G23 | I168 | fixed | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G24 | I169 | fixed | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G25 | I050 | open | design | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G26 | I025 | open | hygiene | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G27 | I170 | open | fix | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G28 | I028 | open | fix | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G29 | I171 | open | fix | P06 | not touched (tick 25 lists G13 as not done) |
| ga:G30 | I172 | open | design | P06 | not touched (tick 25 lists G13 as not done) |
| ga:R6 | I011 | fixed | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:R7 | I004 | fixed | - | - | 4fdf4052: Clear This Device, Cast by Ear naming, per-account age answer |
| gv:GL-01 | I046 | duplicate | - | - | duplicate of wl:WL-08 |
| gv:GL-02 | I046 | duplicate | - | - | duplicate of wl:WL-09 |
| gv:GL-03 | I046 | duplicate | - | - | duplicate of wl:WL-10 |
| gv:GL-04 | I047 | duplicate | - | - | duplicate of wl:WL-15 |
| gv:GL-05 | I044 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-06 | I173 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-07 | I174 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-08 | I175 | fixed | - | - | 3e7be146: one letter says Type two letters or more |
| gv:GL-09 | I176 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-10 | I048 | duplicate | - | - | duplicate of wl:WL-30 |
| gv:GL-11 | I177 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-12 | I178 | open | design | P12 | not touched (TV package icons remain placeholders) |
| gv:GL-13 | I045 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-14 | I022 | duplicate | - | - | duplicate of wl:WL-23 |
| gv:GL-15 | I179 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-16 | I025 | fixed | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-17 | I180 | open | hygiene | P12 | not touched (TV package icons remain placeholders) |
| gv:GL-18 | I181 | open | fix | P12 | not touched (TV package icons remain placeholders) |
| gv:GL-19 | I182 | open | fix | P12 | not touched (TV package icons remain placeholders) |
| gv:GL-20 | I183 | open | hygiene | P12 | not touched (TV package icons remain placeholders) |
| gz:G1 | I184 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G2 | I051 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G3 | I051 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G4 | I043 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G5 | I185 | partial | feature | P15 | c11b5608: Handoff for episode and series pages; Siri, Shortcuts, widgets, Spotlight not built (needs a design pass and a device) |
| gz:G6 | I186 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G7 | I051 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G8 | I051 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G9 | I040 | partial | feature | P09 | c11b5608: space check, Low Data Mode; cellular choice and failure cause not done |
| gz:G10 | I040 | partial | feature | P09 | c11b5608: Retry N failed; automatic resume after a relaunch not done |
| gz:G11 | I187 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G12 | I043 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G13 | I043 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G14 | I188 | wont-fix | - | - | the Apple Watch stub is not shipped; owner decides if it ever is |
| gz:G15 | I189 | open | feature | P15 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G16 | I190 | open | hygiene | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G17 | I041 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G18 | I028 | fixed | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G19 | I051 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G20 | I051 | open | fix | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G21 | I051 | open | hygiene | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G22 | I051 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G23 | I038 | partial | design | P09 | c11b5608: /browse claimed; /library subpaths and the OAuth return not re-checked |
| gz:G24 | I038 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G25 | I038 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G26 | I034 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G27 | I039 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G28 | I040 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G29 | I042 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G30 | I052 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gz:G31 | I191 | open | design | P09 | not touched (tick 29: G13, G15 need the play deep link on all three platforms) |
| gd:G1 | I039 | fixed | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G2 | I192 | open | design | PLAY | owner calls pending: Fire OS minSdk, backup rules, GMS audit; belong to the first Play release |
| gd:G3 | I193 | open | fix | PLAY | owner calls pending: Fire OS minSdk, backup rules, GMS audit; belong to the first Play release |
| gd:G4 | I037 | fixed | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G5 | I040 | fixed | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G6 | I040 | fixed | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G7 | I194 | fixed | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G8 | I195 | fixed | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G9 | I196 | open | feature | PLAY | owner calls pending: Fire OS minSdk, backup rules, GMS audit; belong to the first Play release |
| gd:G10 | I197 | fixed | - | - | d9e87b9d |
| gd:G11 | I044 | open | design | P11 | not touched |
| gd:G12 | I045 | open | fix | P11 | not touched |
| gd:G13 | I038 | fixed | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G14 | I198 | open | fix | P11 | not touched |
| gd:G15 | I041 | open | hygiene | P11 | not touched |
| gd:G16 | I028 | open | design | P11 | not touched |
| gd:G17 | I199 | fixed | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G18 | I038 | fixed | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G19 | I038 | fixed | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G20 | I200 | open | fix | P11 | not touched |
| gd:G21 | I201 | open | hygiene | PLAY | TV banner still a placeholder; a listing graphic for Play and the TV |
| gd:G22 | I202 | fixed | - | - | 584a1a90: a 10-foot type scale from design-tokens.json |
| gd:G23 | I203 | wont-fix | - | - | The Wear OS module stays unpublished for 1.3.0 (owner-approved recommendation) |
| gd:G24 | I043 | open | feature | P10 | not touched |
| gd:G25 | I204 | open | design | P11 | not touched |
| gd:G26 | I205 | open | feature | P11 | not touched |
| gd:G27 | I034 | fixed | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G28 | I206 | fixed | - | - | 12378aa7 |
| gc:CT-01 | I207 | open | feature | P02b | 59% of series are single uploads; needs a grouping rule from the owner's own rules (tick 35) |
| gc:CT-02 | I208 | fixed | - | - | f86e95c8, ef421077: 865 undated modern series held (catalog/tools/audit_audio_rights.py:20; editorial/modern_signals.json) |
| gc:CT-03 | I209 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-04 | I210 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-05 | I211 | partial | fix | P02 | f86e95c8: an undated remainder stays in its show; tick 30 found the data still inconsistent (episodes under lightsout1945 carry prefix lightsout; a third key unfound) |
| gc:CT-06 | I212 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-07 | I213 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-08 | I214 | partial | fix | P02 | f86e95c8: bare Springbok only (catalog/tools/otr_parse.py:333); other non-US originators remain |
| gc:CT-09 | I215 | partial | fix | P02 | f86e95c8: file-code titles 140 to 21; cut-off fixed-width titles remain |
| gc:CT-10 | I216 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-11 | I217 | open | feature | P02 | not touched: genres and network/credits/sponsor gaps |
| gc:CT-12 | I218 | open | feature | P02b | compilations and uploader collections shown as series; part of the same grouping rule |
| gc:CT-13 | I219 | open | feature | P02 | not touched: genres and network/credits/sponsor gaps |
| gc:CT-14 | I220 | partial | fix | P02 | f86e95c8, 46309c3c: five franchises held by key_prefix (audit_audio_rights.py:563); Avengers, Have Gun Will Travel, Johnny Dollar, Thunderbirds need rights evidence |
| gc:CT-15 | I221 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-16 | I222 | partial | fix | P02 | f86e95c8: Ogg-first episodes 45 to 6; six Ogg-only episodes remain |
| gc:CT-17 | I223 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-18 | I224 | wont-fix | - | - | the reader recorded that nothing needs fixing (liveness fine in the sample) |
| gc:WK-01 | I225 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-02 | I226 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-03 | I227 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-04 | I228 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-05 | I229 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-06 | I230 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-07 | I231 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-08 | I232 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-09 | I233 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-10 | I234 | open | design | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-11 | I235 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-12 | I236 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-13 | I237 | open | hygiene | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-14 | I238 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-15 | I239 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-16 | I041 | open | fix | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-17 | I240 | open | design | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-18 | I241 | open | hygiene | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-19 | I242 | open | hygiene | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-20 | I243 | open | hygiene | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gc:WK-21 | I244 | open | hygiene | P01b | not touched; tick 19 says WK-03 and WK-04 need a measurement |
| gr:RK-01 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-02 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-03 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-04 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-05 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-06 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-07 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-08 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-09 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-10 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-11 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-12 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-13 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-14 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-15 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-16 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-17 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-18 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-19 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |
| gr:RK-20 | I056 | wont-fix | - | - | Roku is left out of 1.3.0 (gap-roku verdict: a 1.0 stub, not a shippable channel) |

## Not decided here

- wm:W09 (inviting a play already recorded resets its parts): owner call, one Worker line; P01b lists it.
- gc:CT-14 beyond the five held franchises (Avengers, Have Gun Will Travel, Johnny Dollar, Thunderbirds): rights evidence needed. gc:CT-01 needs a grouping rule, answered from the owner's own rules (P02b).
- gd:G3 (Fire OS 7, minSdk 29) and gd:G9 (backup on while rules assume it): owner calls, now in PLAY.
- gz:G5 (Siri, Shortcuts, widgets, Handoff): propose a design first (P15); gz:G14 (Apple Watch stub) is wont-fix unless the owner wants it.
- Checks not yet run: the cold-start pass (Fable, after 2026-12-23), walk-devices and design-language. This list is the 13 passes plus the web walk.
- Unverified: am:A31 (a read room's share control on Apple: the commit claims it, I did not find it). Unmerged: Android P07b at a91c526f, cloud result unread. Not run yet: P14, P02b and the first Play release (`docs/store/PLAY-FIRST-RELEASE.md` is not on main).

## Added 2026-12-19: the stranger's walk (`walk-web.md`, 22 findings; 21 fixed in code, 1 open)

| id | severity | kind | title | state | package | note |
|---|---|---|---|---|---|---|
| WK-01 | blocker | - | (T) 30 students, 5 speaking parts: Fill evenly leaves 25 with nothing. | fixed | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-02 | major | - | (S) A taken name looks like a dead button. | fixed | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-03 | blocker | - | (K) Start recording is out of keyboard reach. | fixed | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-04 | major | - | (K) Focus falls to the page after the class code. | fixed | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-05 | major | - | (F) Invite shows no link the first time. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-06 | major | - | (F) A friend cannot record without an account, and the sheet does not say why. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-07 | major | - | (S) The microphone check is inert until the student makes a sound, and says nothing. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-08 | major | - | (S) A student sees the director's studio, no re-take, no Send, no "sent". | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-09 | major | - | (T) The projector card is a small modal. | fixed | - | a44c32c0 (js/share-card.js:50); scaling unmeasured: headless Chrome never enters full screen |
| WK-10 | major | feature | (L) Tomorrow, Home does not offer the half-heard episode. | open | P15 | Home still does not offer the half-heard episode tomorrow (tick 35) |
| WK-11 | minor | - | (L) The player's icon row has no words. | fixed | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-12 | minor | - | (L) Decade headers run together at 375. | fixed | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-13 | minor | - | (L) The show page's Play does not change when playing. | fixed | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-14 | minor | - | (F) The friend's Library does not say what is left. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-15 | minor | - | (T) No signal of who a play suits. | fixed | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-16 | minor | - | (S) Names are clipped before the student can read them. | fixed | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-17 | minor | - | (S) The record slab is not full width at 375. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-18 | minor | - | (F) The age question is a bare sheet with a 2026 to 1900s list. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-19 | minor | - | (F) The invitation's text counts lines twice. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-20 | minor | - | (all) Footer links sit inside working screens. | fixed | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-21 | minor | - | (S) Mode names "Run through / Line by line / Step" are unexplained. | fixed | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-22 | minor | - | (T) Classes with the same name cannot be told apart in the list. | fixed | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
