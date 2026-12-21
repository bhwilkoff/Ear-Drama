# Fix list for 1.3.0: the true list of what remains

Refreshed 2026-12-20 (evening) against main at 260ad3fb (1.2.88). The refresh before it was against be117e58 (1.2.76); 42 commits have merged since, and ticks 73 to 86 of `docs/DESIGN-AUDIT-2026-12.md` (the tick log is the evidence index) closed most of what the earlier refresh called open on Apple, plus the last web, Android, Worker and catalog rows. Source rows: `fixrows.tsv` (448 findings from 13 lists) plus the 22 stranger-walk rows (`walk-web.md`). No app code was changed to write this.

How states were decided this time. Each state comes from the tick log (ticks 73 to 86), the commit messages for the finding and issue ids (`git log be117e58..HEAD --grep`), and the device-pass documents (`DEVICE-PASS-APPLE.md`, `DEVICE-PASS-ANDROID.md`). About two dozen rows moved: all but one to `fixed-unseen`, and am:A10 (the one Mac studio window) to `fixed`, because tick 82 opened it on a Mac. Two partial rows (am:A18, gc:CT-01) stay partial with new notes. A row that no commit and no tick names keeps its last state and says so in its note ("state kept 2026-12-20"); as of this refresh, `git log be117e58..HEAD --grep` finds nothing for I115, I116, I050, I042, I053, I118, I119, I124, I145, I040, I038, I190, I191, I051, I107, I227, I228 or I244, so those rows have no new evidence. Two things are stated plainly here because the numbers below could be misread: the 1.2.79 to 1.2.88 device passes found two launch-time crashes (tvOS PDFKit at launch, the Mac studio's missing environment object) that no cloud check had caught, so "fixed-unseen" means unproven, not nearly done; and the tick 86 release pass measured the Apple TV's first focus at about 8.7 s against a 2 s contract.

States:
- `fixed`: merged on main AND seen working on a device, or (Worker and catalog) deployed and probed or dry-run on the real artifacts.
- `fixed-unseen`: merged on main with cloud builds green, never seen working on a device (the web's gates run in headless Chrome, which is not a device; the Worker rows after 1.2.73 are merged but migrations 0016 and 0017 and the deploy are not confirmed). The owner's release rule is "fix everything before submitting", and a fixed-unseen row is not yet verified.
- `partial`, `open`, `duplicate`, `wont-fix` as before. `unverified` has no rows.
In the tables below the letter after a finding is F fixed, X fixed-unseen, P partial, O open, D duplicate, W wont-fix.

`kind` is a heuristic from the finding's title and severity: feature (a new capability), design (layout, focus, what leads, states), blocker-fix, fix, hygiene (tests, gates, words, targets, lint, compat). The owner wants the headline work to be features, design and significant fixes; hygiene is the last package of each platform.

Keys are `tag:id` because ids repeat across lists: wm web-make, am apple-make, dm android-make, wl web-listen, al apple-listen, dl android-listen, gw gap-web-make, ga gap-apple-make, gv gap-web-listen, gz gap-apple-listen, gd gap-android-listen, gc gap-worker-catalog, gr gap-roku. WK-01 to WK-22 without a tag are the stranger's-walk rows (table at the end). R rows are the readers' recommendations, folded into the issue they recommend.

## Counts

Findings (470: 448 listed plus 22 walk rows): fixed 40, fixed-unseen 351, partial 22, unverified 0, open 27, duplicate 6, wont-fix 24. Before this refresh (at 1.2.76, the rows as the file then read): fixed 39, fixed-unseen 328, partial 32, open 41, duplicate 6, wont-fix 24 (the 1.2.76 header said fixed-unseen 311, partial 31, open 59; rows patched after it had already moved 17 of them). Before that (2026-12-19 15:30): fixed 244 (none seen on a device), partial 34, unverified 1, open 161, duplicate 6, wont-fix 24.
Issues (244, twins merged): fixed 19, fixed-unseen 181, partial 24, open 15, wont-fix 5. Before: fixed 19, fixed-unseen 166, partial 32, open 22, wont-fix 5.
**Still to do: 49 findings** (27 open, 22 partial), in 39 issues. **Not yet verified on a device: 351 more findings** (fixed-unseen). Of the 49, 7 wait on an owner decision (wm:W09, ga:G20, gz:G20, gz:G27, gd:G3, gd:G9, gc:CT-14), so the loop can dispatch the other 42.

| by state and severity | fixed | fixed-unseen | partial | open | duplicate | wont-fix |
|---|---|---|---|---|---|---|
| blocker | 5 | 15 | 3 | 0 | 0 | 4 |
| major | 28 | 151 | 8 | 6 | 4 | 8 |
| minor | 7 | 172 | 10 | 21 | 2 | 12 |
| recommendation | 0 | 13 | 1 | 0 | 0 | 0 |

| by platform | fixed | fixed-unseen | partial | open | duplicate | wont-fix |
|---|---|---|---|---|---|---|
| web | 0 | 144 | 5 | 2 | 6 | 1 |
| apple | 11 | 102 | 8 | 20 | 0 | 1 |
| android | 13 | 91 | 3 | 3 | 0 | 1 |
| worker/catalog | 16 | 14 | 6 | 2 | 0 | 1 |
| roku | 0 | 0 | 0 | 0 | 0 | 20 |

| still to do, by kind | partial | open | total |
|---|---|---|---|
| blocker-fix | 2 | 0 | 2 |
| feature | 5 | 3 | 8 |
| design | 8 | 10 | 18 |
| fix | 3 | 7 | 10 |
| hygiene | 4 | 7 | 11 |

Wont-fix: all 20 Roku findings (a 1.0 stub, left out of 1.3.0), gd:G23 (the Wear module stays unpublished), gz:G14 (the Apple Watch stub is not shipped), gw:G30 and gc:CT-18 (the reader recorded nothing needs fixing). Duplicates: gv:GL-01, 02, 03, 04, 10, 14 restate wl:WL-08, 09, 10, 15, 30, 23.

## What still stands between main and 1.3.0

Sizes: S under about a day of one agent, M a few days, L a package. "Owner" means a decision or an action only the owner can take; everything else the loop can dispatch. Order is by what a stranger or a classroom would feel, then what blocks a store. Every item below names its evidence; an item with none is listed as "no new evidence".

**A. Never seen on a device (the largest honest gap; L, loop, owner only for Apple's own sheets and passcodes).** 351 findings are fixed in code only. Seen so far, from the device passes: the iPhone 12 make flow (tick 57; MakeFlowUITests 5 of 5 again in tick 78), the Duo (6 of 6, Recorded state read, tick 78), the iPad (tick 68, 5 of 5), the Pixel 8a phone paths (ticks 61, 72), the Google TV and Fire TV (ticks 44, 72), the Mac (tick 82: one studio at 1360, Run-Up from the menu, Search Shows then Single recordings, Stations Download ask, a folded and unfolded transport) and the Apple TV (tick 82: Resume first focus, show and episode pages, Search with words, Back, offline Home, Top Shelf Continue faces; tick 84: Now Playing draws whenever Select arrives, 4 of 4). Still unseen: the Duo fold and unfold, a real offline test and Duo frames (screenshots come out flat black on that build); the Mac's narrow-window studio, sign-out words and "On this device"; Select on the TV play tile and the Top Shelf label tile; the audible Listen Through; Join to a real room with two clients; class sign-in and seat cards with a student on a second client; the share card; a dead-input refusal on Android; Fire TV Back and TV offline; a series page opened cold by a link on a TV; the smart-TV package on a webOS or Tizen panel; Siri and Assistant themselves; the radio download on Apple; real Safari on an iPhone for the web; VoiceOver and TalkBack on every row marked "not read". Skills `device-observation-harness`, `autonomous-fleet-testing`. Nothing since 1.2.13 is in TestFlight or on Play, so the owner's own devices have not run any of it.

**B. Blockers still partial (S to M, loop).** No evidence has moved these since 1.2.76.
1. wm:W06, web, M: the class walk (S2) was never run to completion and a typed room code in a class reading still asks for the class code (`js/read-core.js:311`).
2. dm:A09, Android, S: Join to a real room and the dead-input refusal never ran on the Pixel.
3. dm:A11, Android, S: a typed room code still asks a class code.

**C. Launch time on the Apple TV (new; M, owner decision first).** Tick 86 measured first focus at about 8.7 s on a Release build against the 2 s contract. The cause is the `sidebarAdaptable` tab view, which holds focus on its Home item (tvOS-DESIGN 2.1). Meeting the contract means changing that rule or the shell; the doc says first, then the feature. Owner call. The Google TV (about 25 s on a debug build) and Fire TV (splash past 8 s) are the same contract and have no release-build measurement.

**D. The first Google Play release (PLAY; M, mixed).** `docs/store/PLAY-FIRST-RELEASE.md`, `PLAY-READINESS.md` in this folder. Done with evidence: the bundle audit in CI (tick 75: 16 KB alignment on 20 libraries, arm64 present, no AD_ID, 11 permission entries, 75.2 MB), the GMS audit (gd:G2), the 1280x720 TV banner (gd:G21), five Pixel screenshots and two feature graphics. Not proven: the upload key and Play App Signing, the Console's App signing SHA-256 matching `.well-known/assetlinks.json`, and how bundletool aligns the .so files in derived APKs. Open for the loop: a sentence for the voice-pack download on a device without the Play Store. Owner: App access test account; IARC content-rating terms; Data safety "shared" for voice recordings; the foreground-service video; the listing words; minSdk (gd:G3); allowBackup (gd:G9); Teacher Approved (likely the Families policy, which a 13+ listing is not).

**E. Apple remainder (M, loop).** Closed in code since the last refresh: the one Mac studio window, no Better Voices sheet at launch, Add a Sound Here, the words sweep (strict, 0 problems), Run-Up, the TV Year menu, Not a Part's count and confirm, Cut at half a word, a preview that has words, Add a Screen, and about a dozen smaller rows. Still open or partial: am:A18 (Select on the TV play tile), am:A19 (a restricted microphone cannot be told from denied by the OS), am:A34 (a fourth Record button form), am:A35 (Dynamic Type at the largest sizes), am:R2 (the Again, Keep, Sent path not run on a device); al:F17, F18, F19, F23, F24, F26, F27, F28, F29, F34 (no commit or tick names them; al:F34 is dormant stubs, watch raw ids and CarPlay lists); gz:G10 (resume after a relaunch), G16 (Top Shelf expiry), G21, G22 (iPad shortcuts and menu), G23, G25, G28, G29 (a release gate would mean editing `appstore-build.yml`, which gets held), G31 (Duo resize test); ga:G20 (large Dynamic Type truncation, marked an owner call in tick 81). Each id needs one grep before work starts; some may already be closed by tick 38 and 62 work that did not name them.

**F. Siri, Shortcuts and the Top Shelf (gz:G5; S).** Built on iPhone, iPad and Mac in 1.2.62, never driven by Siri. The widget is out of scope (SCRATCHPAD, tick 76). The Top Shelf item with no allowed picture now wears the drawn label (gz:G15, fixed-unseen).

**G. Search and the catalog (M).** The Singles shelf is now on web, Android and Apple (tick 73); check that its PARITY rows say so. gc:CT-11 and CT-13 are partial after the 055 dry run (3,930 to 3,926 series, 69,125 to 68,804 episodes); the catalog 055 publish and the client suites that read it are the next step (a catalog change runs the client suites); CT-16 six Ogg-only episodes (S); CT-01 the rest of the grouping is a client design item, not a data defect. Owner: CT-14 Johnny Dollar stays shown under the unclaimed rule unless the owner rules otherwise (Avengers, Have Gun Will Travel and Thunderbirds are held).

**H. Worker remainder (S, loop).** Confirm migrations 0016 and 0017 are applied and the Worker deployed (the 1.2.73 and tick 77 changes are merged only; 761 Worker tests); WK-03 and WK-04 need a dashboard reading of the free-plan CPU and poll budget (`docs/WORKER.md`), not a guess; WK-21 route coverage. Owner: wm:W09, one Worker line, whether inviting a play already recorded may reset its parts.

**I. Web remainder (S, loop).** wm:W30 and W31 and wl:WL-23 (icon-only controls and narrow-bar widths kept on purpose elsewhere); gw:G24 (the refusal wording for other files, mirrored on three platforms, would drift); wl:WL-38 (four state fixes). WL-22 is Decision 101 and fixed-unseen. Cause of a flaky gate found and fixed in tick 83 (a shared port); about 15 other `web_fit_*` tools used the same pattern and were converted in ae70abeb and ea46bf21.

**J. Android remainder (S, loop).** dl:F40 launch-readiness pieces (no evidence); gd:G25 the radio's semantic boxes before the first frame (its TalkBack actions are in); the open device-pass rows O2, O3, O5 (`DEVICE-PASS-ANDROID.md`); TV Back memory on Home, Search, a person's page and Browse; a series page opened cold by a link does not claim TV focus (tick 72); a director's pickup of takes for a non-class shared play (tick 48). Apple has the same pickup gap (pull to refresh and foreground only).

**K. Release mechanics (S, loop then owner).** The 120 sounds were never hand-listened (owner); `docs/store/NEXT-VERSION.md` screen recordings for 1.3 (the tours for Join, parts at once, seat cards, Recorded do not all exist; `MakeFlowUITests` now does); the cold-start review on Fable after 2026-12-23 05:00 Mountain; the version bump to 1.3.0; owner go-ahead to dispatch the App Store and Play builds. The owner's history, queue and follows were set aside by the Duo test tool and restored by one plain launch each in tick 78, not read back: the owner should look.

**Pending OWNER decisions** (each blocks a row above, none can be settled by the loop):
1. Red destructive rows ("Delete Ear Drama" in the system's destructive red) against the rule that red means recording only (iPad pass, tick 68).
2. Play Console App access: a test account for reviewers.
3. IARC content-rating questionnaire terms.
4. Data safety: whether voice recordings are declared "shared" (they pass through the Worker to a director, a teacher or a room).
5. The Apple "Streams only" line (gz:G27, I039) against Decision 071.
6. A Mac Settings command (gz:G20) against Decision 075's "no Settings page".
7. `allowBackup` (gd:G9): stays false until decided.
8. minSdk 29 against Fire OS 7 (gd:G3).
9. The Apple Watch stub (gz:G14 is wont-fix unless the owner wants it; the watch is not embedded).
10. Teacher Approved (tick 74): likely the Families policy, which a 13+ listing is not.
11. tvOS first focus: 8.7 s measured on a Release build against the 2 s contract; the sidebar (`sidebarAdaptable`, tvOS-DESIGN 2.1) holds focus on Home, so the contract or the rule has to change (tick 86).
12. `SCHOOL_CONSENT_POLICY` (unset: School approval answers "Not open yet." in the app, `worker/src/plays.js:951`).
Also waiting on the owner: wm:W09, CT-14 (Johnny Dollar), the Duo's Line by line page showing the title page and not the line being recorded (tick 78), the tvOS description's "downloads" line, the App Privacy label by hand, `APPLE_PRIVATE_KEY` and one test deletion, a support-page sentence that a class made on 1.3 needs students on 1.3, and approval of the store words (Decision 060).

Done when: each finding is closed by a commit that names it; the platform's cloud build, tests and lint are green; PARITY.md and the doc rule are updated in the same change; and the result is seen on a real device by the owner's harness (not by the agent) before the row is called `fixed` rather than `fixed-unseen`.

## Issues

State per issue: fixed, fixed-unseen (every member fixed in code, at least one never seen on a device), partial (some members fixed or half-fixed), open, wont-fix. Findings: `tag:id` then F fixed, X fixed-unseen, P partial, O open, D duplicate, W wont-fix. Package labels are the old package ids (P07b is merged; its leftover rows are in section K of "What still stands"). `kind` is of the remaining work. The package is where the next work goes.

| id | sev | kind | title | platforms and findings | state | package |
|---|---|---|---|---|---|---|
| I001 | blocker | - | Join: one door takes a reading code, class code or link, and every code is shown with its address | **web** wm:W01 X, wm:W02 X, wm:W22 X, wm:R1 X; **apple** am:A2 F, am:A31 X, am:R1 X; **android** dm:A01 F, dm:A02 F | fixed-unseen | - |
| I002 | blocker | blocker-fix | A class has a visible door and needs one code, not two | **web** wm:W05 X, wm:W06 P; **apple** am:A4 X, am:A12 X, am:A14 X; **android** dm:A10 X, dm:A11 P, dm:A21 X | partial | P07b, P14 |
| I003 | blocker | - | Parts record in parallel; any part can be put down; Done is one thing | **web** wm:W04 X, wm:W07 X, wm:W08 X, wm:W10 X, wm:W11 X, wm:R2 X; **apple** am:A7 F, am:A8 F, am:A15 F; **android** dm:A06 F, dm:A12 F, dm:A13 F, dm:A14 F | fixed-unseen | - |
| I004 | blocker | fix | Shared devices (Decision 099): second ear drama, age answer per session, clear this device, sign-out keeps or clears | **web** wm:W20 X, wm:W24 X, wm:W28 X, gw:G08 X, gw:R1 X, wl:WL-16 X; **apple** am:A3 X, am:A11 X, am:R3 X, ga:G8 X, ga:R7 X; **android** dm:A18 X, dm:A19 X | fixed-unseen | - |
| I005 | blocker | - | Takes sent to a class page are kept and can be sent again | **web** wm:W03 X; **apple** am:A17 X | fixed-unseen | - |
| I006 | blocker | - | The class page: pick the play with the real finder, cast before reading, hear and export the class play | **web** wm:W21 X, wm:W25 X, wm:W36 X, wm:W38 X, wm:R5 X; **apple** am:A13 X; **android** dm:A03 X, dm:A07 X | fixed-unseen | - |
| I007 | blocker | design | A silent or dead microphone is refused, a busy one is named, a quiet room still ends a line | **web** wm:W12 X, wm:W13 X, wm:W29 X; **android** dm:A05 X, dm:A08 X; **apple** am:A19 P | partial | P06 |
| I008 | blocker | - | The screen stays awake and an interruption ends a take cleanly | **web** wm:W26 X; **apple** am:A5 F, am:A6 F; **android** dm:A04 X | fixed-unseen | - |
| I009 | major | - | One microphone check per session, no headphones gate, no room-sound file | **web** wm:W14 X, wm:R4 X; **apple** am:A20 F, am:A39 F, am:R4 X; **android** dm:A16 X | fixed-unseen | - |
| I010 | major | - | A finished ear drama says Recorded and leaves as a share-sized file (Decision 100) | **web** wm:W16 X, wm:W17 X, wm:R3 X; **apple** am:A16 F, ga:G3 F; **android** dm:A24 F | fixed-unseen | - |
| I011 | major | - | A finished drama plays in the one player: lock screen, seek, memory, interruptions (Apple) | **apple** ga:G1 X, ga:G2 X, ga:R6 X | fixed-unseen | - |
| I012 | major | - | Make-flow acts that destroy work ask first and can be undone | **web** wm:W34 X; **apple** am:A21 X, am:A22 X; **android** dm:A17 X, dm:A23 X | fixed-unseen | - |
| I013 | major | - | Deleting a sound of your own has no confirm or check | **android** dm:A36 X; **apple** ga:G6 X | fixed-unseen | - |
| I014 | major | feature | Adding a sound where none is printed is not discoverable | **web** wm:W18 X, wm:W19 X; **android** dm:A35 X; **apple** ga:G5 X | fixed-unseen | - |
| I015 | major | - | A deleted or made mark cannot be undone | **web** gw:G09 X, gw:G15 X; **apple** ga:G13 X | fixed-unseen | - |
| I016 | major | fix | Marks and casting by ear need the keyboard | **web** gw:G02 X, gw:R2 X, gw:G17 X | fixed-unseen | - |
| I017 | major | design | Better Voices sheet interrupts first launch, a join link and a first read | **web** gw:G01 X; **apple** am:A28 X, ga:G21 X | fixed-unseen | - |
| I018 | major | hygiene | Own scripts: accepted formats, refusals that name something | **web** wm:W23 X, gw:G24 P; **apple** ga:G17 X; **android** dm:A39 X | partial | P04 |
| I019 | major | - | The reader toolbar is crowded and Record hides until a part is chosen | **apple** am:A32 X, am:A33 X; **android** dm:A28 X, dm:A29 X | fixed-unseen | - |
| I020 | major | design | One primary-button form, one Record form, one filled color | **apple** am:A34 P; **android** dm:A27 X; **web** wl:WL-33 X | partial | P06 |
| I021 | major | hygiene | Controls on the recording surface are named for screen readers | **web** wm:W30 P, gw:G13 X; **apple** am:A36 X, ga:G7 X; **android** dm:A40 X | partial | P04, P06 |
| I022 | major | design | Touch targets under 44 pt (36 px rows and chips) | **web** wm:W31 P, gw:G11 X, gw:G12 X, wl:WL-23 P, gv:GL-14 D; **apple** al:F8 X; **android** dl:F33 X | partial | P04, P11, P12 |
| I023 | minor | hygiene | Large text clips or truncates | **apple** am:A35 P, ga:G20 O; **android** dl:F35 X | partial | P06 |
| I024 | major | design | The first take is taught by the controls and starts in the easy mode | **apple** am:A9 X, am:A10 F, am:R2 P; **android** dm:A15 X | partial | P06 |
| I025 | major | hygiene | The words sweep: one name for each thing (Decision 2.15, retired list) | **web** gw:G05 X, gw:G21 X, wl:WL-21 X, wl:WL-22 X, wl:WL-34 X, gv:GL-16 X; **apple** am:A26 X, am:R5 X, ga:G22 X, ga:G26 X, al:F16 X; **android** dm:A41 X, dm:A33 X, dl:F36 X | fixed-unseen | - |
| I026 | major | - | The old recorder is dead code and still routed | **apple** am:A25 X; **android** dm:A44 X | fixed-unseen | - |
| I027 | major | - | Record This opens a page that records nothing, and is named two ways | **web** gw:G22 X; **apple** ga:G9 X | fixed-unseen | - |
| I028 | major | fix | Export my data and History export: heavy, no busy state, crash or hang | **web** gw:G04 X; **apple** ga:G28 X, gz:G18 X; **android** gd:G16 X | fixed-unseen | - |
| I029 | minor | - | End room has no confirm; a guest is never told the room ended | **web** gw:G23 X, wl:WL-31 X; **android** dl:F37 X | fixed-unseen | - |
| I030 | major | - | A show page and a row Play always give a result or a reason | **apple** al:F1 X, al:F2 X; **android** dl:F2 X, dl:F28 X; **web** wl:WL-04 X, wl:WL-05 X, wl:WL-06 X | fixed-unseen | - |
| I031 | major | - | A show page has a Play | **web** wl:WL-13 X; **android** dl:F15 X | fixed-unseen | - |
| I032 | minor | - | A sleep timer that ran out while paused stops playback after Play | **apple** al:F20 X; **android** dl:F25 X | fixed-unseen | - |
| I033 | minor | - | The Voices search covers only the 300 most heard | **web** wl:WL-26 X; **apple** al:F25 X | fixed-unseen | - |
| I034 | major | - | A downloaded row or check mark deletes on one tap | **apple** al:F10 X, gz:G26 X; **android** dl:F11 X, gd:G27 X | fixed-unseen | - |
| I035 | major | - | Delete downloaded voices asks first | **apple** ga:G10 X; **android** dl:F12 X | fixed-unseen | - |
| I036 | major | - | Filters offer choices that give nothing; counts and grid disagree | **apple** al:F9 X; **android** dl:F3 X, dl:F4 X, dl:F5 X | fixed-unseen | - |
| I037 | major | - | A link opened while the player covers the screen lands underneath | **apple** al:F15 X; **android** gd:G4 X | fixed-unseen | - |
| I038 | minor | design | Links: paths claimed, parsed and landed on | **apple** gz:G23 P, gz:G24 X, gz:G25 O; **android** gd:G13 X, gd:G18 X, gd:G19 X | partial | P09 |
| I039 | major | design | Downloads honor the clean-episodes rule (Decision 071) | **apple** gz:G27 O; **android** gd:G1 X | partial | P09 |
| I040 | major | feature | A download that fails says why, retries, resumes and checks free space | **apple** gz:G9 X, gz:G10 P, gz:G28 O; **android** gd:G5 X, gd:G6 X | partial | P09 |
| I041 | minor | - | Account notices: delete-account words match what is deleted | **apple** gz:G17 X; **android** gd:G15 X; **worker/catalog** gc:WK-16 X | fixed-unseen | - |
| I042 | minor | fix | "Sign-in is not available in this build" reads as a defect | **apple** al:F26 O, gz:G29 O | open | P09 |
| I043 | major | - | A list or start that fails is silent to the driver, and the car cannot reach the phone player | **apple** gz:G4 X, gz:G12 X, gz:G13 X; **android** gd:G24 X | fixed-unseen | - |
| I044 | major | - | Radio that cannot load does nothing, and an empty radio is black | **web** gv:GL-05 X; **android** gd:G11 X | fixed-unseen | - |
| I045 | minor | - | Reduce Motion is read once | **web** gv:GL-13 X; **android** gd:G12 X | fixed-unseen | - |
| I046 | major | - | Smart TV (web): Back, disclosures and text floor | **web** wl:WL-08 X, wl:WL-09 X, wl:WL-10 X, gv:GL-01 D, gv:GL-02 D, gv:GL-03 D | fixed-unseen | - |
| I047 | major | - | The site has no icon, favicon or manifest icons | **web** wl:WL-15 X, gv:GL-04 D | fixed-unseen | - |
| I048 | minor | - | A missing address is a bare line | **web** wl:WL-30 X, gv:GL-10 D | fixed-unseen | - |
| I049 | major | - | TV focus: return to where the viewer was, and a ring on every control (Android) | **android** dl:F6 F, dl:F7 X, dl:F23 F | fixed-unseen | - |
| I050 | major | design | Apple TV cards and rows that take focus and do nothing | **apple** al:F19 O, ga:G4 X, ga:G25 X | partial | P09 |
| I051 | major | design | Mac menu bar: bare keys, doubled shortcuts, missing and dead commands | **apple** gz:G2 X, gz:G3 X, gz:G7 X, gz:G8 X, gz:G19 X, gz:G20 O, gz:G21 O, gz:G22 O, al:F22 X, al:F23 O, al:F24 O | partial | P09 |
| I052 | major | - | Mac transport bar and sidebar fit and rotor | **apple** al:F6 X, gz:G30 X | fixed-unseen | - |
| I053 | minor | fix | Stations: a chosen year or tune shows no state and is forgotten | **web** wl:WL-28 X; **android** dl:F31 X; **apple** al:F27 O | partial | P09 |
| I054 | major | - | "Listening live" stays lit after scrubbing or skipping | **apple** al:F13 X; **android** dl:F20 X | fixed-unseen | - |
| I055 | major | - | The queue cannot be seen or changed from the player | **apple** al:F12 X; **android** dl:F30 F | fixed-unseen | - |
| I056 | blocker | - | Roku channel left out of 1.3.0 | **roku** gr:RK-01 W, gr:RK-02 W, gr:RK-03 W, gr:RK-04 W, gr:RK-05 W, gr:RK-06 W, gr:RK-07 W, gr:RK-08 W, gr:RK-09 W, gr:RK-10 W, gr:RK-11 W, gr:RK-12 W, gr:RK-13 W, gr:RK-14 W, gr:RK-15 W, gr:RK-16 W, gr:RK-17 W, gr:RK-18 W, gr:RK-19 W, gr:RK-20 W | wont-fix | - |
| I057 | major | feature | Sharing a play already recorded resets every part to open | **web** wm:W09 O | open | P01b |
| I058 | major | - | Your line is never announced: the studio writes to an element that does not exist | **web** wm:W15 X | fixed-unseen | - |
| I059 | major | - | Going offline mid-session: recording continues, but every shared screen shows a generic failure and the class page's buttons freez | **web** wm:W27 X | fixed-unseen | - |
| I060 | minor | - | Literal font sizes outside the type tokens in the plays and reader styles | **web** wm:W32 X | fixed-unseen | - |
| I061 | minor | - | Recording as appears twice with different reach, and the name asked at Share is a third | **web** wm:W33 X | fixed-unseen | - |
| I062 | minor | - | A production row that is shared loses its progress | **web** wm:W35 X | fixed-unseen | - |
| I063 | minor | - | Own-sound timer and error edges | **web** wm:W37 X | fixed-unseen | - |
| I064 | minor | - | Your parts does not show a just-recorded take's state until the page is redrawn | **web** wm:W39 X | fixed-unseen | - |
| I065 | minor | - | The Takes sheet in a reading repaints every 2 seconds | **web** wm:W40 X | fixed-unseen | - |
| I066 | blocker | - | Your Parts > Record opens a list of lines with no recorder | **apple** am:A1 X | fixed-unseen | - |
| I067 | major | design | Apple TV: play tiles take focus and open nothing, and no screen says where plays are made | **apple** am:A18 P | partial | P06 |
| I068 | major | - | Closing the reader during a take throws the take away without a word | **apple** am:A23 X | fixed-unseen | - |
| I069 | major | design | The studio lost the recorder's rehearsal aids and the device voice's speed | **apple** am:A24 X | fixed-unseen | - |
| I070 | major | - | A scene card looks like a tile but makes a production and opens its cast sheet | **apple** am:A27 X | fixed-unseen | - |
| I071 | minor | - | Inviting takes two different buttons both named "Invite", after an age question and a name alert | **apple** am:A29 X | fixed-unseen | - |
| I072 | minor | - | After taking a part from an invitation the person lands in the Library tab | **apple** am:A30 X | fixed-unseen | - |
| I073 | minor | - | Recast All sits with the destructive buttons and reshuffles every voice with one tap | **apple** am:A37 X | fixed-unseen | - |
| I074 | minor | - | A production started and left without a take loses the name typed for its part | **apple** am:A38 X | fixed-unseen | - |
| I075 | minor | design | Mac: recording spreads across three windows | **apple** am:A40 X | fixed-unseen | - |
| I076 | blocker | blocker-fix | ANDROID-DESIGN says the Android recording and sharing paths have never run on a device | **android** dm:A09 P | partial | DEVICES |
| I077 | major | - | The sound library is absent in this build, and the board still offers to search it | **android** dm:A20 X | fixed-unseen | - |
| I078 | major | - | The casting board loses unsaved casting on Back and shows raw line ids | **android** dm:A22 X | fixed-unseen | - |
| I079 | major | - | The read room hides its three modes and five other verbs under a text button named "Reading" | **android** dm:A26 X | fixed-unseen | - |
| I080 | major | - | A TV swallows every make-flow link without a word | **android** dm:A30 X | fixed-unseen | - |
| I081 | minor | - | The cast sheet is blank when the production's script is not ready | **android** dm:A31 X | fixed-unseen | - |
| I082 | minor | - | Listen through can do nothing | **android** dm:A32 X | fixed-unseen | - |
| I083 | minor | - | Text, Layout, "Scroll" is shown selected in the studio while pages are drawn | **android** dm:A34 X | fixed-unseen | - |
| I084 | minor | - | Two record labels in Sound, and a clipped stepper value | **android** dm:A37 X | fixed-unseen | - |
| I085 | minor | - | An unfinished script can be deleted only by tapping its title | **android** dm:A38 X | fixed-unseen | - |
| I086 | minor | - | Library's "Marks" row is drawn like a link and opens nothing | **android** dm:A42 X | fixed-unseen | - |
| I087 | minor | - | Part cards on a phone: long verbs and voice names in a 136 dp column | **android** dm:A43 X | fixed-unseen | - |
| I088 | major | - | Changing any filter, scope or side throws keyboard focus to the page heading and scrolls to the top | **web** wl:WL-01 X | fixed-unseen | - |
| I089 | major | - | Back never returns to where you were: the list restarts at the top with only its first page | **web** wl:WL-02 X | fixed-unseen | - |
| I090 | major | - | Listening live on Stations is an empty dark pill: its color is an undefined variable | **web** wl:WL-03 X | fixed-unseen | - |
| I091 | major | - | On a phone, Browse puts more than a full screen of controls above the first show | **web** wl:WL-07 X | fixed-unseen | - |
| I092 | major | - | Home and Stations rebuild themselves every 15 seconds, dropping focus and closing an open Year menu | **web** wl:WL-11 X | fixed-unseen | - |
| I093 | major | - | Opening a show, an episode or a person never moves focus to its heading | **web** wl:WL-12 X | fixed-unseen | - |
| I094 | major | - | Choosing a different recording does nothing you can see or hear | **web** wl:WL-14 X | fixed-unseen | - |
| I095 | major | - | Space pauses the player when you open a disclosure or pick a year | **web** wl:WL-17 X | fixed-unseen | - |
| I096 | major | - | Radio mode hides Close, Play and the scrubber from touch screen-reader users after 4 seconds | **web** wl:WL-18 X | fixed-unseen | - |
| I097 | major | - | A tab left open never sees a new catalog, and after about four days every station reads "nothing on" | **web** wl:WL-19 X | fixed-unseen | - |
| I098 | major | - | Search's whole result list is a live region | **web** wl:WL-20 X | fixed-unseen | - |
| I099 | minor | - | This day in radio: year bars are about 10 px wide, and the focused bar looks the same as the chosen one | **web** wl:WL-24 X | fixed-unseen | - |
| I100 | minor | - | Search says "23 people" and shows eight, with no way to the rest | **web** wl:WL-25 X | fixed-unseen | - |
| I101 | minor | - | An episode with no recording opens as "This did not load." with a Try again that can never work | **web** wl:WL-27 X | fixed-unseen | - |
| I102 | minor | - | Surprise's "An evening" plays one episode and opens nothing | **web** wl:WL-29 X | fixed-unseen | - |
| I103 | minor | - | The mini player's button hides what is playing from screen readers | **web** wl:WL-32 X | fixed-unseen | - |
| I104 | minor | - | The decade-by-genre chart is announced as a broken grid | **web** wl:WL-35 X | fixed-unseen | - |
| I105 | minor | - | Single-letter player keys cannot be turned off | **web** wl:WL-36 X | fixed-unseen | - |
| I106 | minor | - | Harness doors work on the live site | **web** wl:WL-37 X | fixed-unseen | - |
| I107 | minor | hygiene | Small state lies at the edges | **web** wl:WL-38 O | open | P12 |
| I108 | minor | - | Static pages' dark browser bar is a different color from the app's, and "End room" does not ask | **web** wl:WL-39 X | fixed-unseen | - |
| I109 | major | - | Apple TV in Light appearance: focus rings, AirPlay and Sign in with Apple are white on white | **apple** al:F3 X | fixed-unseen | - |
| I110 | major | - | Apple TV: typing in Search does nothing on the Plays scope | **apple** al:F4 X | fixed-unseen | - |
| I111 | major | - | Apple TV: "No matches" appears on the first letter typed | **apple** al:F5 X | fixed-unseen | - |
| I112 | major | - | Apple TV: Library's Radio row uses `.buttonStyle(.plain)` | **apple** al:F7 X | fixed-unseen | - |
| I113 | major | - | Apple TV: the transport row is one fixed-size line of up to eleven labeled buttons | **apple** al:F11 X | fixed-unseen | - |
| I114 | minor | - | Pushed pages load forever when the catalog cannot open | **apple** al:F14 X | fixed-unseen | - |
| I115 | minor | feature | A listener's search offers "Add a Script" | **apple** al:F17 O | open | P09 |
| I116 | minor | design | Apple TV: About Ear Drama has nothing focus can land on | **apple** al:F18 O | open | P09 |
| I117 | minor | - | Lists that can be emptied have no empty state, and History does not refresh | **apple** al:F21 X | fixed-unseen | - |
| I118 | minor | hygiene | One glyph, four meanings; and the Level toggle has no visible name | **apple** al:F28 O | open | P09 |
| I119 | minor | hygiene | Apple TV: person page's order button names the state, not the action | **apple** al:F29 O | open | P09 |
| I120 | minor | - | 0 min in | **apple** al:F30 X | fixed-unseen | - |
| I121 | minor | design | VoiceOver never hears the time remaining; the TV's year strip cannot be changed | **apple** al:F31 X | fixed-unseen | - |
| I122 | minor | design | iPhone Search: the empty state is laid over the genre field | **apple** al:F32 X | fixed-unseen | - |
| I123 | minor | - | Apple TV Home: "All" beside Most heard voices is hard to reach | **apple** al:F33 X | fixed-unseen | - |
| I124 | minor | hygiene | Stubs: the watch shows raw ids; CarPlay lists go stale | **apple** al:F34 O | open | P09 |
| I125 | major | - | Full lists from Library open with their first rows under the top bar | **android** dl:F1 X | fixed-unseen | - |
| I126 | major | - | TV, A to Z: twenty-seven letter chips stand between Network and the decades | **android** dl:F8 X | fixed-unseen | - |
| I127 | major | - | Sheets, cards, switches and snackbars wear Material's baseline lavender-grey | **android** dl:F9 X | fixed-unseen | - |
| I128 | major | - | Play's icon touches its label on the episode page | **android** dl:F10 X | fixed-unseen | - |
| I129 | major | - | Home is built from nothing at every cold start, behind two spinners and two network fetches | **android** dl:F13 F | fixed | - |
| I130 | major | - | Typed search narrows only the first 1,000 episode matches | **android** dl:F14 X | fixed-unseen | - |
| I131 | major | - | On a phone the episode page's Play is below the first screen | **android** dl:F16 X | fixed-unseen | - |
| I132 | major | - | R22 is not met: the episode's head is not the show's control | **android** dl:F17 X | fixed-unseen | - |
| I133 | major | - | Nothing says an episode has been heard, is in progress, or is downloaded | **android** dl:F18 X | fixed-unseen | - |
| I134 | major | - | A started episode can never be removed from Continue or Up next | **android** dl:F19 X | fixed-unseen | - |
| I135 | major | - | Stations draws Listen live as an outlined play circle, the reverse of the rule and of every other Play | **android** dl:F21 X | fixed-unseen | - |
| I136 | major | - | TV: the mini player, and so speed and sleep, may be out of the D-pad's reach | **android** dl:F22 X | fixed-unseen | - |
| I137 | minor | - | The sleep timer set to "End of this episode" shows no sign that it is set | **android** dl:F24 X | fixed-unseen | - |
| I138 | minor | - | Speed is forgotten when the app restarts | **android** dl:F26 X | fixed-unseen | - |
| I139 | minor | - | After the app is killed with the player open, it returns to a sheet saying "Nothing is playing." | **android** dl:F27 X | fixed-unseen | - |
| I140 | minor | - | The media notification opens the app, not the player | **android** dl:F29 X | fixed-unseen | - |
| I141 | minor | - | Home's date is fixed when the screen is first drawn | **android** dl:F32 X | fixed-unseen | - |
| I142 | minor | - | The letter rail is taller than a small or landscape screen | **android** dl:F34 X | fixed-unseen | - |
| I143 | minor | - | Dead rows and missing haptics in Library | **android** dl:F38 F | fixed | - |
| I144 | minor | - | Back at the root of Search, Record or Library leaves the app | **android** dl:F39 X | fixed-unseen | - |
| I145 | minor | hygiene | Not launch-ready pieces | **android** dl:F40 O | open | P11 |
| I146 | major | - | Listen Together's sheet drops keyboard focus every time the member count changes | **web** gw:G03 X | fixed-unseen | - |
| I147 | major | - | A refusal in the cast-by-ear bar is written into a one-line, ellipsized slot | **web** gw:G06 X | fixed-unseen | - |
| I148 | major | - | Library > Classes hides "Waits for the school's consent" behind an ellipsis | **web** gw:G07 X | fixed-unseen | - |
| I149 | major | - | Cast by ear on a phone in landscape leaves almost no page: the dock has no height rules | **web** gw:G10 X | fixed-unseen | - |
| I150 | minor | - | Explanatory captions the owner's rule forbids | **web** gw:G14 X | fixed-unseen | - |
| I151 | minor | - | The voice settings' Kokoro control can paint a stale state | **web** gw:G16 X | fixed-unseen | - |
| I152 | minor | - | The "Hear {part}" button and line counts exist only at 860 px and wider | **web** gw:G18 X | fixed-unseen | - |
| I153 | minor | design | Two voice sheets can say "No voice" with no way forward on a managed Chromebook | **web** gw:G19 X | fixed-unseen | - |
| I154 | minor | design | The studio footer at 320 px: Done plus four icon buttons plus the record button | **web** gw:G20 X | fixed-unseen | - |
| I155 | minor | - | A sound pack download that fails for space reads "Try again" forever | **web** gw:G25 X | fixed-unseen | - |
| I156 | minor | - | Decoded sounds are cached for the life of the page | **web** gw:G26 X | fixed-unseen | - |
| I157 | minor | - | The class page's "Export class" writes names and takes to Downloads with no notice | **web** gw:G27 X | fixed-unseen | - |
| I158 | minor | - | `Together` sheet: member line is replaced whole, so a screen reader re-reads it each poll | **web** gw:G28 X | fixed-unseen | - |
| I159 | minor | fix | Home's "Try a line" starts an ear drama on first press, and the retry text says "production" | **web** gw:G29 X | fixed-unseen | - |
| I160 | minor | - | Dark-mode and undefined-variable checks found nothing to fix (recorded so nobody re-checks) | **web** gw:G30 W | wont-fix | - |
| I161 | minor | - | Turning off every voice in Library Voices changes nothing, and the switches say otherwise | **apple** ga:G11 X | fixed-unseen | - |
| I162 | minor | design | Hear is dimmed on every voice row with no reason when today's scene is not loaded | **apple** ga:G12 X | fixed-unseen | - |
| I163 | minor | fix | Cast by Ear's Done refusal is 2.5 seconds of grey subtitle | **apple** ga:G14 X | fixed-unseen | - |
| I164 | minor | design | Try Again under "Leave SharePlay to play this." creates a kept script | **apple** ga:G15 X | fixed-unseen | - |
| I165 | minor | fix | Own-script Cut places the cut by a hard-coded 4.5 pt per character | **apple** ga:G16 X | fixed-unseen | - |
| I166 | minor | fix | Report Script closes on failure and sends twice on a double tap | **apple** ga:G18 X | fixed-unseen | - |
| I167 | minor | hygiene | Search > Ear dramas hides a failed "Show more" and a stale cache | **apple** ga:G19 X | fixed-unseen | - |
| I168 | minor | - | Apple TV pairing asks the server every 2 seconds whatever the answer | **apple** ga:G23 X | fixed-unseen | - |
| I169 | minor | - | Apple TV Library says "Nothing played yet" above a list of ear dramas | **apple** ga:G24 X | fixed-unseen | - |
| I170 | minor | fix | Mac: "Save as Text" and "Save as Text..." sit side by side on an own script | **apple** ga:G27 X | fixed-unseen | - |
| I171 | minor | fix | Pitch and Speed in the voice picker stay enabled looking while "Not Read" greys them, and the preview dims with no reason on a dir | **apple** ga:G29 X | fixed-unseen | - |
| I172 | minor | design | A part's "Leave Out" and "Not a Part" in Parts have no confirm and are undoable only by the toolbar Undo | **apple** ga:G30 X | fixed-unseen | - |
| I173 | major | - | Smart TV: Left and Right on the Now Playing slider move focus instead of seeking, and a radio knob does both | **web** gv:GL-06 X | fixed-unseen | - |
| I174 | major | - | Smart TV packages leave out `fonts/`, `art/` and every script `index.html` does not name | **web** gv:GL-07 X | fixed-unseen | - |
| I175 | minor | - | One or two letters of a search are silently ignored | **web** gv:GL-08 X | fixed-unseen | - |
| I176 | minor | - | Home and lists fire one `role="alert"` per failed shelf | **web** gv:GL-09 X | fixed-unseen | - |
| I177 | minor | - | Smart TV: the Voices scope is hidden, so people cannot be browsed | **web** gv:GL-11 X | fixed-unseen | - |
| I178 | minor | - | Radio mode's first push button is named "Dial", which says nothing | **web** gv:GL-12 X | fixed-unseen | - |
| I179 | minor | - | The take-down form refuses in a line under the button and moves nothing | **web** gv:GL-15 X | fixed-unseen | - |
| I180 | minor | - | The disclosure arrows on Stations' runs are CSS text glyphs | **web** gv:GL-17 X | fixed-unseen | - |
| I181 | minor | - | The radio reads the theme once when it is mounted, so a theme change leaves the set drawn for the old room | **web** gv:GL-18 X | fixed-unseen | - |
| I182 | minor | - | Radio knobs claim the mouse wheel anywhere near them | **web** gv:GL-19 X | fixed-unseen | - |
| I183 | minor | - | The packaged TV icons are placeholders, and the webOS icon color is the recording red | **web** gv:GL-20 X | fixed-unseen | - |
| I184 | major | - | CarPlay will not connect when the entitlement lands: the scene manifest never says multiple scenes | **apple** gz:G1 X | fixed-unseen | - |
| I185 | major | feature | No Siri, Shortcuts, widget, Handoff or Spotlight on any Apple platform; the car's voice path is written and unreachable | **apple** gz:G5 P | partial | P15 |
| I186 | major | - | Mac: `onOpenURL` on a `WindowGroup` opens a new main window per link, and each main window shares one navigation state | **apple** gz:G6 X | fixed-unseen | - |
| I187 | minor | - | CarPlay never reconciles downloads or catalog when the car launches the app with no phone window | **apple** gz:G11 X | fixed-unseen | - |
| I188 | minor | - | Apple Watch stub: never populated, shows raw ids, and is not shipped | **apple** gz:G14 W | wont-fix | - |
| I189 | minor | feature | Top Shelf: an item with no allowed picture is a blank tile, and Play does not play | **apple** gz:G15 X | fixed-unseen | - |
| I190 | minor | hygiene | Top Shelf order and staleness rest on the TV staying on the Continue task | **apple** gz:G16 O | open | P09 |
| I191 | minor | design | iPhone Duo: closing the phone with the player in `panes` presentation is decided once, and a fold during `Add a Script` or the rea | **apple** gz:G31 O | open | P09 |
| I192 | major | design | The Fire TV GMS audit passes without checking anything, and the app carries GMS code unflavored | **android** gd:G2 X | fixed-unseen | - |
| I193 | major | fix | Fire OS 7 devices cannot install: minSdk 29 | **android** gd:G3 O | open | PLAY |
| I194 | major | - | No notification permission on Android 13+: the playback notification, and every later one, is never asked for | **android** gd:G7 X | fixed-unseen | - |
| I195 | major | - | Android Auto "play X" with no match plays something else, silently | **android** gd:G8 X | fixed-unseen | - |
| I196 | major | feature | A new phone loses every recording, script and mark: backup is off while the backup rules assume it is on | **android** gd:G9 O | open | PLAY |
| I197 | minor | - | Cast: the Level volume control stays live in a session where it does nothing | **android** gd:G10 X | fixed-unseen | - |
| I198 | minor | fix | Sign in with Apple's state lives in memory only | **android** gd:G14 X | fixed-unseen | - |
| I199 | minor | - | Configuration changes the Activity does not handle recreate it | **android** gd:G17 X | fixed-unseen | - |
| I200 | minor | - | Car folders say "1 episodes" | **android** gd:G20 X | fixed-unseen | - |
| I201 | minor | hygiene | The TV banner is a placeholder: a flat slate field with a default sans-serif title | **android** gd:G21 X | fixed-unseen | - |
| I202 | minor | - | The 10-foot type floor is the phone ramp | **android** gd:G22 X | fixed-unseen | - |
| I203 | minor | - | The Wear OS module is a screen that never changes | **android** gd:G23 W | wont-fix | - |
| I204 | minor | design | Radio mode on a phone: the radio's controls are gestures only for sighted touch, and the chrome fades under TalkBack's focus delay | **android** gd:G25 P | partial | P11 |
| I205 | minor | - | The Cast button is only in the full player | **android** gd:G26 F | fixed | - |
| I206 | minor | - | The Downloads empty state in Library explains instead of stating a fact | **android** gd:G28 X | fixed-unseen | - |
| I207 | blocker | feature | Most of the "shows" are single uploads, and most of the catalog has no date | **worker/catalog** gc:CT-01 P | partial | P02b |
| I208 | blocker | - | Undated, plainly modern recordings are shown as "No rights claim known" | **worker/catalog** gc:CT-02 F | fixed | - |
| I209 | major | - | The same broadcast appears twice, under two titles or two dates | **worker/catalog** gc:CT-03 F | fixed | - |
| I210 | major | - | A series' date range disagrees with its own episodes, and 29 series collapse to one date | **worker/catalog** gc:CT-04 F | fixed | - |
| I211 | major | - | One show under several names and keys | **worker/catalog** gc:CT-05 F | fixed | - |
| I212 | major | - | Pictures that are film or TV stills, or of the wrong person | **worker/catalog** gc:CT-06 F | fixed | - |
| I213 | major | - | Out-of-scope music, concerts, jingles and speeches are still in the catalog | **worker/catalog** gc:CT-07 F | fixed | - |
| I214 | major | fix | Non-US productions are shown although the catalog's own rule hides them | **worker/catalog** gc:CT-08 X | fixed-unseen | - |
| I215 | major | - | Raw file codes, cut-off words and uploader tags survive in titles | **worker/catalog** gc:CT-09 F | fixed | - |
| I216 | major | - | Series names that are file names, label numbers or typos | **worker/catalog** gc:CT-10 F | fixed | - |
| I217 | major | feature | Genres: a third have none, and the visible ones are often wrong | **worker/catalog** gc:CT-11 P | partial | P02 |
| I218 | major | - | Compilations and uploader collections are shown as series | **worker/catalog** gc:CT-12 F | fixed | - |
| I219 | major | feature | Network, credits and sponsor are missing for most episodes, and some networks are not networks | **worker/catalog** gc:CT-13 P | partial | P02 |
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
| I232 | minor | - | The identity-token nonce is optional | **worker/catalog** gc:WK-08 X | fixed-unseen | - |
| I233 | minor | - | A lost refresh response signs the person out everywhere | **worker/catalog** gc:WK-09 X | fixed-unseen | - |
| I234 | minor | - | Reports have no volume cap and cannot be rate-limited by target | **worker/catalog** gc:WK-10 X | fixed-unseen | - |
| I235 | minor | - | Take-down form: unbounded body and a storage-fill route | **worker/catalog** gc:WK-11 X | fixed-unseen | - |
| I236 | minor | fix | Reading-room and Listen Together codes are guessable at the stated limits | **worker/catalog** gc:WK-12 X | fixed-unseen | - |
| I237 | minor | - | The 13-and-over gate for individual publishing is the client's alone | **worker/catalog** gc:WK-13 X | fixed-unseen | - |
| I238 | minor | - | Account notices that reach no one, and a class that ends without warning | **worker/catalog** gc:WK-14 X | fixed-unseen | - |
| I239 | minor | - | Account deletion is two steps, not one transaction | **worker/catalog** gc:WK-15 X | fixed-unseen | - |
| I240 | minor | - | Origin `null` is refused, so smart-TV web packages cannot reach the Worker | **worker/catalog** gc:WK-17 X | fixed-unseen | - |
| I241 | minor | hygiene | Old clients (1.2.9) after Decision 098: no defect found, two things to watch | **worker/catalog** gc:WK-18 X | fixed-unseen | - |
| I242 | minor | - | `docs/WORKER.md` is stale on Durable Objects and free-plan numbers | **worker/catalog** gc:WK-19 X | fixed-unseen | - |
| I243 | minor | - | Error shape is not one shape | **worker/catalog** gc:WK-20 X | fixed-unseen | - |
| I244 | minor | hygiene | Test coverage gaps against the routes | **worker/catalog** gc:WK-21 P | partial | P01b |

## Appendix: every finding

| finding | issue | state | kind | package | note |
|---|---|---|---|---|---|
| wm:W01 | I001 | fixed-unseen | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:W02 | I001 | fixed-unseen | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:W03 | I005 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W04 | I003 | fixed-unseen | - | - | fixed 3a466269 (1.2.24) |
| wm:W05 | I002 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W06 | I002 | partial | blocker-fix | P14 | 9d725ee2 holds a seat; tick 45 ran S1 and S3 end to end (web_fit_together gate) but S2, the class walk, was not run to completion and js/read-core.js:311 still asks a typed room code in a class reading for the class code |
| wm:W07 | I003 | fixed-unseen | - | - | fixed 3a466269 (1.2.24) |
| wm:W08 | I003 | fixed-unseen | - | - | fixed 3a466269 (1.2.24) |
| wm:W09 | I057 | open | feature | P01b | owner call, one Worker line (worker/src/plays.js reopenRefusal); not touched |
| wm:W10 | I003 | fixed-unseen | - | - | fixed 3a466269 (1.2.24) |
| wm:W11 | I003 | fixed-unseen | - | - | fixed 3a466269 (1.2.24) |
| wm:W12 | I007 | fixed-unseen | - | - | fixed bda39ff7 (1.2.16) |
| wm:W13 | I007 | fixed-unseen | - | - | fixed bda39ff7 (1.2.16) |
| wm:W14 | I009 | fixed-unseen | - | - | fixed 613c36e0 (1.2.26) |
| wm:W15 | I058 | fixed-unseen | - | - | fixed bda39ff7 (1.2.16) |
| wm:W16 | I010 | fixed-unseen | - | - | 1bf52353, c0110ec4: M4A (AAC), else Ogg Opus, else WAV; js/plays-encode.js:185 |
| wm:W17 | I010 | fixed-unseen | - | - | a9dce432: a complete play reads Recorded, js/plays-ui.js:117 |
| wm:W18 | I014 | fixed-unseen | - | - | 3b1df7f3 (1.2.68): Add a sound is a button in the sound dock (I014) |
| wm:W19 | I014 | fixed-unseen | - | - | 3b1df7f3 (1.2.68): Add a sound is a button in the sound dock (I014) |
| wm:W20 | I004 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W21 | I006 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W22 | I001 | fixed-unseen | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:W23 | I018 | fixed-unseen | - | - | 8826c045, ac94a562 (1.2.52, H11): Word, ODT, RTF, HTML open; a PDF gets the paste sentence |
| wm:W24 | I004 | fixed-unseen | - | - | fe0600c9: class, reading and shared plays never count; refusal offers Delete {title}, js/plays-ui.js:471 |
| wm:W25 | I006 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W26 | I008 | fixed-unseen | - | - | fixed bda39ff7 (1.2.16) |
| wm:W27 | I059 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W28 | I004 | fixed-unseen | - | - | tick 80: already in code, recorded; not re-checked in a browser |
| wm:W29 | I007 | fixed-unseen | - | - | fixed bda39ff7 (1.2.16) |
| wm:W30 | I021 | partial | hygiene | P04 | closed for the recording surfaces (bda39ff7); tick 64 lists I021 and I022 as partial; other icon-only controls and targets remain |
| wm:W31 | I022 | partial | design | P04 | closed for the recording surfaces (bda39ff7); tick 64 lists I021 and I022 as partial; other icon-only controls and targets remain |
| wm:W32 | I060 | fixed-unseen | - | - | 3b1df7f3: literal font sizes in the plays styles use the type tokens (I060) |
| wm:W33 | I061 | fixed-unseen | - | - | 3b1df7f3: one performer name kept and prefilled (I061) |
| wm:W34 | I012 | fixed-unseen | - | - | 3b1df7f3: Discard the run and Delete take ask first (I012) |
| wm:W35 | I062 | fixed-unseen | - | - | cafc915d: Library row says what is left of my parts, js/plays-ui.js:125 |
| wm:W36 | I006 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W37 | I063 | fixed-unseen | - | - | 3b1df7f3: a sound cut at 30 seconds says so (I063) |
| wm:W38 | I006 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| wm:W39 | I064 | fixed-unseen | - | - | 3b1df7f3: Your parts shows a just-recorded take at once (I064) |
| wm:W40 | I065 | fixed-unseen | - | - | 3b1df7f3: the Takes sheet no longer rebuilds a row being typed in (I065) |
| wm:R1 | I001 | fixed-unseen | - | - | fixed 8c09b7c0 (1.2.15) |
| wm:R2 | I003 | fixed-unseen | - | - | fixed 3a466269 (1.2.24) |
| wm:R3 | I010 | fixed-unseen | - | - | a9dce432: a complete play reads Recorded, js/plays-ui.js:117 |
| wm:R4 | I009 | fixed-unseen | - | - | fixed 613c36e0 (1.2.26) |
| wm:R5 | I006 | fixed-unseen | - | - | fixed f7c5b4dc (1.2.17) |
| am:A1 | I066 | fixed-unseen | - | - | fixed 0e5b4dbc (1.2.18) |
| am:A2 | I001 | fixed | - | - | fixed 0fbe4eea (1.2.20); seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A3 | I004 | fixed-unseen | - | - | 4fdf4052: age answer per account (apple/Core/Plays/AgeGate.swift:7), class work free, Sign Out asks Keep or Clear |
| am:A4 | I002 | fixed-unseen | - | - | fixed 0fbe4eea (1.2.20) |
| am:A5 | I008 | fixed | - | - | fixed 0e5b4dbc (1.2.18); seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A6 | I008 | fixed | - | - | fixed 0e5b4dbc (1.2.18); seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A7 | I003 | fixed | - | - | fixed 629bae93 (1.2.23); seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A8 | I003 | fixed | - | - | fixed 629bae93 (1.2.23); seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A9 | I024 | fixed-unseen | - | - | 6cfaf4ce: a first studio session starts in Step |
| am:A10 | I024 | fixed | - | - | tick 76 (1.2.79): one Mac studio window; tick 82 (1.2.84) opened it on the Mac and it passed on glass at 1360 wide (two launch-time defects found and fixed) |
| am:A11 | I004 | fixed-unseen | - | - | 4fdf4052: age answer per account (apple/Core/Plays/AgeGate.swift:7), class work free, Sign Out asks Keep or Clear |
| am:A12 | I002 | fixed-unseen | - | - | fixed 0fbe4eea (1.2.20) |
| am:A13 | I006 | fixed-unseen | - | - | 18a62e49: class page casts before a reading; takes kept while the app is in front; Remove asks first |
| am:A14 | I002 | fixed-unseen | - | - | fixed 0fbe4eea (1.2.20) |
| am:A15 | I003 | fixed | - | - | fixed 629bae93 (1.2.23); seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A16 | I010 | fixed | - | - | 2a35ae10: Recorded, Play, Share, Save a Copy; apple/Core/Plays/MixFile.swift:21; seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A17 | I005 | fixed-unseen | - | - | 18a62e49: class page casts before a reading; takes kept while the app is in front; Remove asks first |
| am:A18 | I067 | partial | design | P06 | tick 38: a TV play tile opens its facts and Show a Reading; tick 73: the tile is a real Button (I067); Select on the tile still not pressed on the TV (tick 82 pressed Resume, show and episode pages) |
| am:A19 | I007 | partial | design | P06 | 0e5b4dbc and earlier: the gate returns to ready on coming back to the app and the record control stays; a restricted-microphone sentence is not built (the OS does not report it apart from denied) |
| am:A20 | I009 | fixed | - | - | a6ac2f33: the headphones step is gone; apple/Shared/MicCheckView.swift:5 (headphones is optional); seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A21 | I012 | fixed-unseen | - | - | 18a62e49: class page casts before a reading; takes kept while the app is in front; Remove asks first |
| am:A22 | I012 | fixed-unseen | - | - | f13cf4df (1.2.66): Discard the Run and a single take Delete ask first |
| am:A23 | I068 | fixed-unseen | - | - | f13cf4df, 4ec78fc5: a Mac window closed mid-take keeps the take; Close in the iOS reader keeps it |
| am:A24 | I069 | fixed-unseen | - | - | tick 73 (e474ec37): Run-Up and one saved device-voice speed with a picker in the reader Voices sheet; a speed change during Hear the Cast not observed |
| am:A25 | I026 | fixed-unseen | - | - | f13cf4df: RecordingScreen and its render tests are deleted (apple/Shared/RecordingScreen.swift is gone) |
| am:A26 | I025 | fixed-unseen | - | - | tick 73 (1.2.77): python3 tools/test_make_words.py --strict passes with 0 problems and is required for Apple again; no device read |
| am:A27 | I070 | fixed-unseen | - | - | f13cf4df: the scene card reads Record (I070) |
| am:A28 | I017 | fixed-unseen | - | - | tick 76 (eec7b628, 1.2.79): no Better Voices sheet at launch on Apple, offered once at the first read, cast or record; web and Android match in 1.2.81 (7d17583d) |
| am:A29 | I071 | fixed-unseen | - | - | 6cfaf4ce: the first Invite opens the share sheet |
| am:A30 | I072 | fixed-unseen | - | - | f13cf4df: an invitation lands in Record (I072) |
| am:A31 | I001 | fixed-unseen | - | - | apple/Shared/ReadRoomReader.swift:329 draws ShareCard(room:klass:) (found 2026-12-20) |
| am:A32 | I019 | fixed-unseen | - | - | f13cf4df: Record always on the reader bar, a parts menu when none chosen, a compact toolbar (I019) |
| am:A33 | I019 | fixed-unseen | - | - | f13cf4df: Record always on the reader bar, a parts menu when none chosen, a compact toolbar (I019) |
| am:A34 | I020 | partial | design | P06 | 6cfaf4ce: one ink lead per making screen; a fourth Record form not re-checked |
| am:A35 | I023 | partial | hygiene | P06 | 0e5b4dbc: record glyph follows Dynamic Type; the play-button style already scales to 0.7 and the review row is icons-then-words (1.2.80); not seen at the largest sizes |
| am:A36 | I021 | fixed-unseen | - | - | tick 81 (89c10755): the wide takes chip is plain text with the spoken label and the status is spoken as Recording; not read with VoiceOver |
| am:A37 | I073 | fixed-unseen | - | - | f13cf4df: Recast All moved to the Voices sheet behind a confirm (I073) |
| am:A38 | I074 | fixed-unseen | - | - | f13cf4df: a named taken part survives leaving the studio (I074) |
| am:A39 | I009 | fixed | - | - | a6ac2f33: room tone floor comes from the mic check, apple/Core/Plays/RecordingSession.swift:226; seen on the iPhone 12 (tick 57) or iPad (tick 68) |
| am:A40 | I075 | fixed-unseen | - | - | tick 76 (eec7b628): the Mac Done brings the cast window forward in the one studio window; the window itself seen in tick 82, this path not |
| am:R1 | I001 | fixed-unseen | - | - | fixed 0fbe4eea (1.2.20) |
| am:R2 | I024 | partial | fix | P06 | 6cfaf4ce: Step first, one lead; the Again/Keep/Sent path not run on a device |
| am:R3 | I004 | fixed-unseen | - | - | 4fdf4052: age answer per account (apple/Core/Plays/AgeGate.swift:7), class work free, Sign Out asks Keep or Clear |
| am:R4 | I009 | fixed-unseen | - | - | fixed 0e5b4dbc (1.2.18) |
| am:R5 | I025 | fixed-unseen | - | - | tick 73 (1.2.77): python3 tools/test_make_words.py --strict passes with 0 problems and is required for Apple again; no device read |
| dm:A01 | I001 | fixed | - | - | fixed 72fe84d9 (1.2.22); seen on the Pixel 8a (tick 61) |
| dm:A02 | I001 | fixed | - | - | fixed 72fe84d9 (1.2.22); seen on the Pixel 8a (tick 61) |
| dm:A03 | I006 | fixed-unseen | - | - | b364ab4a: the class page casts before reading, picks the play with the finder, rotates its code, Remove asks |
| dm:A04 | I008 | fixed-unseen | - | - | fixed d32ffdee (1.2.19) |
| dm:A05 | I007 | fixed-unseen | - | - | fixed d32ffdee (1.2.19) |
| dm:A06 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25); seen on the Pixel 8a (tick 61) |
| dm:A07 | I006 | fixed-unseen | - | - | b364ab4a: the class page casts before reading, picks the play with the finder, rotates its code, Remove asks |
| dm:A08 | I007 | fixed-unseen | - | - | fixed d32ffdee (1.2.19) |
| dm:A09 | I076 | partial | blocker-fix | DEVICES | tick 61: take, put down, Recorded, Save a copy (valid M4A), Join refusals ran on the Pixel 8a; not reached: Join to a real room, the dead-input refusal |
| dm:A10 | I002 | fixed-unseen | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A11 | I002 | partial | design | P07b | 72fe84d9 closed it for links; a typed room code still asks a class code; not re-checked |
| dm:A12 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25); seen on the Pixel 8a (tick 61) |
| dm:A13 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25); seen on the Pixel 8a (tick 61) |
| dm:A14 | I003 | fixed | - | - | fixed db0f5d0b (1.2.25); seen on the Pixel 8a (tick 61) |
| dm:A15 | I024 | fixed-unseen | - | - | c223e631 (1.2.44): one primary button; the PLAYS-DESIGN 2.16 lead (PlayLead, five tests) |
| dm:A16 | I009 | fixed-unseen | - | - | 33fb177f (1.2.29); android/.../screens/MicCheckView.kt, plays/MicCheck present |
| dm:A17 | I012 | fixed-unseen | - | - | d32ffdee and 7f3cf3c7 (1.2.67): Discard the run and a single take Delete ask |
| dm:A18 | I004 | fixed-unseen | - | - | f4c73d0e and c223e631: the parts half and the scene-card flow are on main |
| dm:A19 | I004 | fixed-unseen | - | - | f4c73d0e: shared device limit follows the person; refusal offers Delete {title} |
| dm:A20 | I077 | fixed-unseen | - | - | 29e45114, tick 63: the sound library is on main; the live manifest parses 120 cues |
| dm:A21 | I002 | fixed-unseen | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A22 | I078 | fixed-unseen | - | - | f60d53c0: Back asks before discarding casting; cast sheet never blank or dead |
| dm:A23 | I012 | fixed-unseen | - | - | b364ab4a: the class page casts before reading, picks the play with the finder, rotates its code, Remove asks |
| dm:A24 | I010 | fixed | - | - | 84ac17c2: Recorded, Play, Share, Save a copy; ui/ExportRow.kt:68; seen on the Pixel 8a (tick 61) |
| dm:A26 | I079 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A27 | I020 | fixed-unseen | - | - | c223e631 (1.2.44): one primary button; the PLAYS-DESIGN 2.16 lead (PlayLead, five tests) |
| dm:A28 | I019 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A29 | I019 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A30 | I080 | fixed-unseen | - | - | fixed 72fe84d9 (1.2.22) |
| dm:A31 | I081 | fixed-unseen | - | - | f60d53c0: Back asks before discarding casting; cast sheet never blank or dead |
| dm:A32 | I082 | fixed-unseen | - | - | f60d53c0: Back asks before discarding casting; cast sheet never blank or dead |
| dm:A33 | I025 | fixed-unseen | - | - | 29e45114 / c223e631 (1.2.44) and tick 63; the Android words sweep passes (2026-12-20) |
| dm:A34 | I083 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A35 | I014 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A36 | I013 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A37 | I084 | fixed-unseen | - | - | 29e45114 / c223e631 (1.2.44) and tick 63; the Android words sweep passes (2026-12-20) |
| dm:A38 | I085 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A39 | I018 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A40 | I021 | fixed-unseen | - | - | fixed d32ffdee (1.2.19) |
| dm:A41 | I025 | fixed-unseen | - | - | 29e45114 / c223e631 (1.2.44) and tick 63; the Android words sweep passes (2026-12-20) |
| dm:A42 | I086 | fixed-unseen | - | - | 549b3e7a (1.2.60), tick 58 |
| dm:A43 | I087 | fixed-unseen | - | - | 29e45114 / c223e631 (1.2.44) and tick 63; the Android words sweep passes (2026-12-20) |
| dm:A44 | I026 | fixed-unseen | - | - | 29e45114 / c223e631 (1.2.44) and tick 63; the Android words sweep passes (2026-12-20) |
| wl:WL-01 | I088 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-02 | I089 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-03 | I090 | fixed-unseen | - | - | fixed 49c0bf17 (1.2.14) |
| wl:WL-04 | I030 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-05 | I030 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-06 | I030 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-07 | I091 | fixed-unseen | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-08 | I046 | fixed-unseen | - | - | 96e66620: smart-TV Back, disclosures and 24 px text (GL-01, GL-02, GL-03) |
| wl:WL-09 | I046 | fixed-unseen | - | - | 96e66620: smart-TV Back, disclosures and 24 px text (GL-01, GL-02, GL-03) |
| wl:WL-10 | I046 | fixed-unseen | - | - | 96e66620: smart-TV Back, disclosures and 24 px text (GL-01, GL-02, GL-03) |
| wl:WL-11 | I092 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-12 | I093 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-13 | I031 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-14 | I094 | fixed-unseen | - | - | fixed f14ad719 (1.2.27) |
| wl:WL-15 | I047 | fixed-unseen | - | - | 62dc06f0: icon set, /favicon.ico, styled 404 (404.html:12; manifest.json:15) |
| wl:WL-16 | I004 | fixed-unseen | - | - | fe0600c9: Sign out asks Keep or Clear; js/account.js:237 |
| wl:WL-17 | I095 | fixed-unseen | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-18 | I096 | fixed-unseen | - | - | 3b1df7f3: radio mode faded chrome stays in the accessibility tree (I096) |
| wl:WL-19 | I097 | fixed-unseen | - | - | 3b1df7f3: a finished station list is fetched again (I097) |
| wl:WL-20 | I098 | fixed-unseen | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-21 | I025 | fixed-unseen | - | - | 3b1df7f3 names I025 (Level volume); web words gate passes |
| wl:WL-22 | I025 | fixed-unseen | - | - | Decision 101 (2026-12-20): web says Shows / N shows, Up next:, Search; Library keeps the owner's Up next, not a Queue section; native mirror done 2026-12-20: Android `SearchScreen.kt` Shows, Up next section headers (Android, iOS/macOS player pane), tvOS Search picker label, Show not found, macOS Add to queue / Remove from queue casing |
| wl:WL-23 | I022 | partial | design | P12 | 62dc06f0 and 3b1df7f3 (touch targets of 44 px on rows, chips, tiles); tick 64 keeps I022 partial |
| wl:WL-24 | I099 | fixed-unseen | - | - | 3b1df7f3: day chart takes a tap anywhere (I099) |
| wl:WL-25 | I100 | fixed-unseen | - | - | 3b1df7f3: Search pages People and Plays (I100) |
| wl:WL-26 | I033 | fixed-unseen | - | - | 3b1df7f3: Voices search covers every person (I033) |
| wl:WL-27 | I101 | fixed-unseen | - | - | 3b1df7f3: an episode with no recording opens without Play (I101) |
| wl:WL-28 | I053 | fixed-unseen | - | - | 3b1df7f3: a chosen year on Stations shows loading and failure (I053) |
| wl:WL-29 | I102 | fixed-unseen | - | - | 3b1df7f3: Surprise evening opens on Stations (I102) |
| wl:WL-30 | I048 | fixed-unseen | - | - | 62dc06f0: icon set, /favicon.ico, styled 404 (404.html:12; manifest.json:15) |
| wl:WL-31 | I029 | fixed-unseen | - | - | 3b1df7f3: a guest is told the room ended (I029) |
| wl:WL-32 | I103 | fixed-unseen | - | - | 3e7be146: Filters fold under 768 px; Space on a disclosure does not pause; results not a live region; mini player names what plays |
| wl:WL-33 | I020 | fixed-unseen | - | - | cafc915d: .btn-accent gone, Delete account outlined; no btn-accent in css/ or js/ |
| wl:WL-34 | I025 | fixed-unseen | - | - | 3b1df7f3 names I025 (Level volume); web words gate passes |
| wl:WL-35 | I104 | fixed-unseen | - | - | 3b1df7f3: decade chart is links (I104) |
| wl:WL-36 | I105 | fixed-unseen | - | - | 3b1df7f3: single-letter player keys act only inside the player (I105) |
| wl:WL-37 | I106 | fixed-unseen | - | - | 3b1df7f3: harness doors removed from the address on the live site (I106) |
| wl:WL-38 | I107 | fixed-unseen | hygiene | P12 | 1.3.4: the Play label follows the player (WK-13), a chosen Network outside the top 40 keeps its real count, a history or queue stub the catalog answers missing for is not drawn, a filtered search says it hides People, plays and Your scripts; node tests pass, not looked at in a browser |
| wl:WL-39 | I108 | fixed-unseen | - | - | 3b1df7f3: static pages dark browser bar matches (I108) |
| al:F1 | I030 | fixed-unseen | - | - | e6e7bc73: a failed or refused Play says so; apple/iOS/PlayerViews_iOS.swift:12 |
| al:F2 | I030 | fixed-unseen | - | - | e6e7bc73: a failed or refused Play says so; apple/iOS/PlayerViews_iOS.swift:12 |
| al:F3 | I109 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F4 | I110 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F5 | I111 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F6 | I052 | fixed-unseen | - | - | 7b669a30, 2b7b1c92: the Mac bar folds into More below 1240 pt, one VoiceOver group (I052) |
| al:F7 | I112 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F8 | I022 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F9 | I036 | fixed-unseen | - | - | tick 38: counted Genre and a visible set decade on the TV |
| al:F10 | I034 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F11 | I113 | fixed-unseen | - | - | 2b7b1c92 (1.2.65): the TV options row drops to icons when it outgrows the margin (I113) |
| al:F12 | I055 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F13 | I054 | fixed-unseen | - | - | d2dc4494 (1.2.43): a seek or skip ends Listening Live |
| al:F14 | I114 | fixed-unseen | - | - | d2dc4494: a pushed page that cannot load says so with Try Again |
| al:F15 | I037 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F16 | I025 | fixed-unseen | - | - | tick 73 (1.2.77): python3 tools/test_make_words.py --strict passes with 0 problems and is required for Apple again; no device read |
| al:F17 | I115 | open | feature | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| al:F18 | I116 | open | design | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| al:F19 | I050 | open | design | P09 | tick 62 fixed ga:G25 (shared-drama part rows are not TV focus stops); al:F19 itself not named |
| al:F20 | I032 | fixed-unseen | - | - | e6e7bc73 (P09 unit 1): TV dark-first, TV search, plain Radio row, 44 pt, Downloaded acts, Up next, link steps aside, lapsed timer |
| al:F21 | I117 | fixed-unseen | - | - | d2dc4494: empty states for Up next, History and a play ear dramas |
| al:F22 | I051 | fixed-unseen | - | - | Surprise is a Go menu command (apple/macOS/ContentView_macOS.swift:258, read 2026-12-20); not seen on a Mac |
| al:F23 | I051 | open | fix | P09 | tick 38 lists Surprise and Show Radio on the Mac and Option-Space, which may close some of these; state kept until a grep names them |
| al:F24 | I051 | open | design | P09 | tick 38 lists Surprise and Show Radio on the Mac and Option-Space, which may close some of these; state kept until a grep names them |
| al:F25 | I033 | fixed-unseen | - | - | tick 38: Voices search covers every voice |
| al:F26 | I042 | open | fix | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| al:F27 | I053 | open | fix | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| al:F28 | I118 | open | hygiene | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| al:F29 | I119 | open | hygiene | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| al:F30 | I120 | fixed-unseen | - | - | tick 38: Just started in the first minute |
| al:F31 | I121 | fixed-unseen | - | - | tick 81 (89c10755, 4095db34): the TV day shelf has a Year menu and the night shelf follows the pick; not seen on the TV |
| al:F32 | I122 | fixed-unseen | design | P09 | read in code 2026-12-20: the empty state is a row of the results column, above the field, not an overlay |
| al:F33 | I123 | fixed-unseen | - | - | tick 38: an All voices tile |
| al:F34 | I124 | open | hygiene | P09 | tick 38: stale CarPlay lists and the watch stub raw ids not done |
| dl:F1 | I125 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F2 | I030 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F3 | I036 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F4 | I036 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F5 | I036 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F6 | I049 | fixed | - | - | 2e096a3c (1.2.75): TV Back lands on the row left; round focus rings; seen on the Google TV (tick 72); Back memory on Home, Search, a person page and Browse not built, Fire TV Back not reached; seen on the Pixel or Google TV (ticks 44, 72) |
| dl:F7 | I049 | fixed-unseen | - | - | 584a1a90: tvFocusMark before clickable (ui/PageParts.kt:88), A to Z in its own row, TV rail item for Now Playing |
| dl:F8 | I126 | fixed-unseen | - | - | 584a1a90: tvFocusMark before clickable (ui/PageParts.kt:88), A to Z in its own row, TV rail item for Now Playing |
| dl:F9 | I127 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F10 | I128 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F11 | I034 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F12 | I035 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F13 | I129 | fixed | - | - | d9e87b9d; 91e9a8e2 (1.2.56): Home shelves and the hero height kept on disk; kept Home seen on the Pixel (tick 72); seen on the Pixel or Google TV (ticks 44, 72) |
| dl:F14 | I130 | fixed-unseen | - | - | 7f3cf3c7 (1.2.67): filtered typed search reads its episodes in SQL (I130) |
| dl:F15 | I031 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F16 | I131 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F17 | I132 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F18 | I133 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F19 | I134 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F20 | I054 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F21 | I135 | fixed-unseen | - | - | fixed bfa63dd9 (1.2.29) |
| dl:F22 | I136 | fixed-unseen | - | - | 584a1a90: tvFocusMark before clickable (ui/PageParts.kt:88), A to Z in its own row, TV rail item for Now Playing |
| dl:F23 | I049 | fixed | - | - | 2e096a3c (1.2.75): TV Back lands on the row left; round focus rings; seen on the Google TV (tick 72); Back memory on Home, Search, a person page and Browse not built, Fire TV Back not reached; seen on the Pixel or Google TV (ticks 44, 72) |
| dl:F24 | I137 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F25 | I032 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F26 | I138 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F27 | I139 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F28 | I030 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F29 | I140 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F30 | I055 | fixed | - | - | 7f3cf3c7 and 91e9a8e2: Continue Undo, Now Playing Up next button; Continue Undo seen on the Pixel (tick 72); seen on the Pixel or Google TV (ticks 44, 72) |
| dl:F31 | I053 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F32 | I141 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F33 | I022 | fixed-unseen | design | P11 | d9e87b9d: targets raised; then the year strip is one control with slider semantics and a drag, decade cells at least 48 dp wide (field scrolls); `YearStripTest`; not seen |
| dl:F34 | I142 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F35 | I023 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F36 | I025 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F37 | I029 | fixed-unseen | - | - | d9e87b9d (P11): one PlayButton, Play on the first screen, rows say played/downloaded, Continue clearable, timers, speed, notification, Stations |
| dl:F38 | I143 | fixed | - | - | 7f3cf3c7: Continue Remove and Mark as played offer Undo; seen (tick 72). The dead Marks row is gone (549b3e7a); seen on the Pixel or Google TV (ticks 44, 72) |
| dl:F39 | I144 | fixed-unseen | - | - | 13e24658: Back at a tab root returns to Home |
| dl:F40 | I145 | open | hygiene | P11 | state kept: Not launch-ready pieces; no commit or tick names it |
| gw:G01 | I017 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G02 | I016 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G03 | I146 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G04 | I028 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G05 | I025 | fixed-unseen | - | - | 48deb3f4: web words sweep, test_make_words --strict web failures 24 to 0 |
| gw:G06 | I147 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G07 | I148 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G08 | I004 | fixed-unseen | - | - | tick 80 (ab3c80ef): already in code, recorded; not re-checked in a browser |
| gw:G09 | I015 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G10 | I149 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G11 | I022 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G12 | I022 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G13 | I021 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G14 | I150 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G15 | I015 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G16 | I151 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G17 | I016 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G18 | I152 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G19 | I153 | fixed-unseen | design | P04 | the cast sheet says "No voice on this device. Recording still works."; the settings hint is gone (grep: no such string in js/); gate not extended for a voiceless browser |
| gw:G20 | I154 | fixed-unseen | design | P04 | already in code: `.st-done { flex: none }` and `tools/web_fit_studio.py` asserts Done is not clipped at 320 |
| gw:G21 | I025 | fixed-unseen | - | - | web words gate passes (tools/test_make_words.py: ok web, 73 files, 2026-12-20) |
| gw:G22 | I027 | fixed-unseen | - | - | 3b1df7f3: the episode door is Cast this episode, the screen Cast by ear (I027) |
| gw:G23 | I029 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G24 | I018 | partial | hygiene | P04 | H11 (web) opens Word, ODT, RTF, HTML and names a PDF; the refusal wording for other files not re-derived |
| gw:G25 | I155 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G26 | I156 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G27 | I157 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G28 | I158 | fixed-unseen | - | - | 4998fbb2 and fe0600c9 (P04 units 1 and 2; tick 27); G01 at js/app.js:3735 |
| gw:G29 | I159 | fixed-unseen | fix | P04 | already in code: no "production" text in the retry; the surprise of a first-tap ear drama is the owner's design |
| gw:G30 | I160 | wont-fix | - | - | the reader recorded that nothing needs fixing (checks found no defect) |
| gw:R1 | I004 | fixed-unseen | - | - | 3b1df7f3 (H7): My work on this device on web, Android (1.2.60) and Apple (1.2.61) |
| gw:R2 | I016 | fixed-unseen | fix | P04 | already in code: M selects the speech and moves into the mark bar, Mark bar and outcomes announced (`js/marks.js` say), a roving tab stop over cast-by-ear lines with Enter and arrows (`js/ear-ui.js`), role=button lines keep Space |
| ga:G1 | I011 | fixed-unseen | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:G2 | I011 | fixed-unseen | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:G3 | I010 | fixed | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV; seen on the iPhone 12 (tick 57) |
| ga:G4 | I050 | fixed-unseen | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:G5 | I014 | fixed-unseen | - | - | tick 76 (eec7b628): Add a Sound Here is a button when a Sound part has no cue; not seen on a device |
| ga:G6 | I013 | fixed-unseen | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G7 | I021 | fixed-unseen | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G8 | I004 | fixed-unseen | - | - | 4fdf4052: Clear This Device, Cast by Ear naming, per-account age answer |
| ga:G9 | I027 | fixed-unseen | - | - | 4fdf4052: Clear This Device, Cast by Ear naming, per-account age answer |
| ga:G10 | I035 | fixed-unseen | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G11 | I161 | fixed-unseen | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G12 | I162 | fixed-unseen | - | - | tick 76 (eec7b628): Hear has a fixed line offline; not seen on a device |
| ga:G13 | I015 | fixed-unseen | - | - | 4ec78fc5 (P09b unit 3): notebook deletes can be undone, drawn inside the notebook |
| ga:G14 | I163 | fixed-unseen | fix | P06 | Apple strip held 8 s, cleared by the next change, in 1.2.79 (eec7b628; EarScreen.swift, EarModel.swift); read in code 2026-12-20, not seen on a device |
| ga:G15 | I164 | fixed-unseen | - | - | tick 76 (eec7b628): Try Again under the SharePlay refusal keeps no script; not seen on a device |
| ga:G16 | I165 | fixed-unseen | fix | P06 | 2026-12-20: OwnPartsScreen splits a word at half its measured width (onGeometryChange); the 44 pt target is not built |
| ga:G17 | I018 | fixed-unseen | - | - | c4883176, 8a40f0f5 (1.2.53, H11): Word, ODT, RTF, HTML and PDF read natively |
| ga:G18 | I166 | fixed-unseen | - | - | tick 76 (eec7b628): Report Script stays open on failure; not seen on a device |
| ga:G19 | I167 | fixed-unseen | - | - | tick 76 (eec7b628): a failed Show more says so; not seen on a device |
| ga:G20 | I023 | open | design | P06 | state kept: no commit or tick names it (checked 2026-12-20); apple/Shared/OwnScreens.swift:550-555 still shows both Save as Text forms (G27) |
| ga:G21 | I017 | fixed-unseen | - | - | tick 76 (eec7b628, 1.2.79): no Better Voices sheet at launch on Apple, offered once at the first read, cast or record; web and Android match in 1.2.81 (7d17583d) |
| ga:G22 | I025 | fixed-unseen | - | - | tick 73 (1.2.77): python3 tools/test_make_words.py --strict passes with 0 problems and is required for Apple again; no device read |
| ga:G23 | I168 | fixed-unseen | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G24 | I169 | fixed-unseen | - | - | 664cc474: own-sound delete confirms (apple/Shared/AccountScreen.swift:93), 44 pt named buttons, Delete Downloaded Voices confirms, TV pairing backs off |
| ga:G25 | I050 | fixed-unseen | - | - | tick 76 (eec7b628): the TV ignores make-flow links and a shared-drama part row is not a focus stop; not seen on the TV |
| ga:G26 | I025 | fixed-unseen | - | - | tick 81 (89c10755, 1.2.83): the TV row and the play page say Add a Screen; not seen on the TV |
| ga:G27 | I170 | fixed-unseen | - | - | tick 76 (eec7b628): Share and Save a Copy on the Mac own-script page; not seen on a Mac |
| ga:G28 | I028 | fixed-unseen | - | - | tick 76 (eec7b628): Export my data no longer waits on the catalog; not seen on a device |
| ga:G29 | I171 | fixed-unseen | fix | P06 | 2026-12-20: PlayScript.previewLine takes the first line that has words and the picker draws no preview button when none; Speed and Pitch already dim under Not Read (Section .disabled) |
| ga:G30 | I172 | fixed-unseen | design | P06 | 2026-12-20: the button names the count ("Not a Part, 14 lines") and asks past five lines; no Undo capsule |
| ga:R6 | I011 | fixed-unseen | - | - | 2a35ae10: a Recorded play and a published drama play through AudioPlayer; Share; no archive link on the TV |
| ga:R7 | I004 | fixed-unseen | - | - | 4fdf4052: Clear This Device, Cast by Ear naming, per-account age answer |
| gv:GL-01 | I046 | duplicate | - | - | duplicate of wl:WL-08 |
| gv:GL-02 | I046 | duplicate | - | - | duplicate of wl:WL-09 |
| gv:GL-03 | I046 | duplicate | - | - | duplicate of wl:WL-10 |
| gv:GL-04 | I047 | duplicate | - | - | duplicate of wl:WL-15 |
| gv:GL-05 | I044 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-06 | I173 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-07 | I174 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-08 | I175 | fixed-unseen | - | - | 3e7be146: one letter says Type two letters or more |
| gv:GL-09 | I176 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-10 | I048 | duplicate | - | - | duplicate of wl:WL-30 |
| gv:GL-11 | I177 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-12 | I178 | fixed-unseen | - | - | 3b1df7f3 (I178, I180 to I183); the smart-TV package icons are rendered but a panel run is owed |
| gv:GL-13 | I045 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-14 | I022 | duplicate | - | - | duplicate of wl:WL-23 |
| gv:GL-15 | I179 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-16 | I025 | fixed-unseen | - | - | 62dc06f0 and 96e66620: radio says it did not load, sliders and radio knobs keep arrows, packages carry fonts, one alert per page, take-down focus, Support words |
| gv:GL-17 | I180 | fixed-unseen | - | - | 3b1df7f3 (I178, I180 to I183); the smart-TV package icons are rendered but a panel run is owed |
| gv:GL-18 | I181 | fixed-unseen | - | - | 3b1df7f3 (I178, I180 to I183); the smart-TV package icons are rendered but a panel run is owed |
| gv:GL-19 | I182 | fixed-unseen | - | - | 3b1df7f3 (I178, I180 to I183); the smart-TV package icons are rendered but a panel run is owed |
| gv:GL-20 | I183 | fixed-unseen | - | - | 3b1df7f3 (I178, I180 to I183); the smart-TV package icons are rendered but a panel run is owed |
| gz:G1 | I184 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G2 | I051 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G3 | I051 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G4 | I043 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G5 | I185 | partial | feature | P15 | 6dccc82a (1.2.62): Siri, Shortcuts, Spotlight, Handoff on iPhone, iPad, Mac; never driven by Siri; no widget |
| gz:G6 | I186 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G7 | I051 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G8 | I051 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G9 | I040 | fixed-unseen | - | - | d2dc4494: a failed download says why; a bulk plan on cellular asks |
| gz:G10 | I040 | partial | feature | P09 | c11b5608: Retry N failed; automatic resume after a relaunch not done |
| gz:G11 | I187 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G12 | I043 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G13 | I043 | fixed-unseen | - | - | 5372ce2c: CarPlay gets speed, sleep timer, Up next |
| gz:G14 | I188 | wont-fix | - | - | the Apple Watch stub is not shipped; owner decides if it ever is |
| gz:G15 | I189 | fixed-unseen | - | - | tick 76 (eec7b628): a Top Shelf item with no allowed picture wears the drawn show label; tick 82 lists the label tile as not yet seen on the TV |
| gz:G16 | I190 | open | hygiene | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| gz:G17 | I041 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G18 | I028 | fixed-unseen | - | - | c11b5608 and 1ba60201 (P09 units 2, 3): multi-scene manifest (apple/Tests/CarSceneManifestTests.swift:28), CarPlay failure line, Mac menus and chords, one window per link, Delete Account lists recordings, Export crash |
| gz:G19 | I051 | fixed-unseen | - | - | 7b669a30: the Controls menu always lists Download Episode |
| gz:G20 | I051 | open | fix | P09 | OWNER: Mac Settings command (no Settings command in apple/macOS today); Decision 075 says no Settings page |
| gz:G21 | I051 | open | hygiene | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| gz:G22 | I051 | open | design | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| gz:G23 | I038 | partial | design | P09 | c11b5608 and 5372ce2c: /browse and the play link claimed; /library subpaths and the OAuth return not re-checked |
| gz:G24 | I038 | fixed-unseen | design | P09 | read in code 2026-12-20: every page task returns while catalog.state is not ready (the skeleton shows, CatalogWait offers Try Again when unavailable), so a cold link never reads not found early |
| gz:G25 | I038 | open | design | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| gz:G26 | I034 | fixed-unseen | - | - | 27a2895b, 426f024c (1.2.50): the Downloads place on iPhone, iPad, Mac |
| gz:G27 | I039 | open | design | P09 | OWNER: the Streams only line vs Decision 071 |
| gz:G28 | I040 | open | design | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| gz:G29 | I042 | open | design | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| gz:G30 | I052 | fixed-unseen | - | - | 7b669a30, 2b7b1c92: the Mac transport is one named VoiceOver group |
| gz:G31 | I191 | open | design | P09 | state kept: no commit or tick names it (checked 2026-12-20) |
| gd:G1 | I039 | fixed-unseen | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G2 | I192 | fixed-unseen | - | - | tick 74 (999ad55b, de08877b): GMS audit in PLAY-READINESS.md and a Google sign-in sentence for a device without Google services; the bundle was read in CI (tick 75) |
| gd:G3 | I193 | open | fix | PLAY | OWNER: minSdk 29 (android/app/build.gradle.kts:138) vs Fire OS 7; not decided |
| gd:G4 | I037 | fixed-unseen | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G5 | I040 | fixed-unseen | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G6 | I040 | fixed-unseen | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G7 | I194 | fixed-unseen | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G8 | I195 | fixed-unseen | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G9 | I196 | open | feature | PLAY | OWNER: allowBackup stays false (AndroidManifest.xml:26); tick 63 left it as an owner call |
| gd:G10 | I197 | fixed-unseen | - | - | d9e87b9d |
| gd:G11 | I044 | fixed-unseen | - | - | 7f3cf3c7 (1.2.67): radio mode with nothing loaded closes; Reduce Motion read live (I044, I045) |
| gd:G12 | I045 | fixed-unseen | - | - | 7f3cf3c7 (1.2.67): radio mode with nothing loaded closes; Reduce Motion read live (I044, I045) |
| gd:G13 | I038 | fixed-unseen | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G14 | I198 | fixed-unseen | fix | P11 | `PendingApple` keeps state, nonce and the deletion flag encrypted for ten minutes; `PendingAppleTest`; not seen (needs the app killed while Apple's page is up) |
| gd:G15 | I041 | fixed-unseen | - | - | 7f3cf3c7: account notices lose the status number (I041) |
| gd:G16 | I028 | fixed-unseen | - | - | 7f3cf3c7: Export has a busy state (I028) |
| gd:G17 | I199 | fixed-unseen | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G18 | I038 | fixed-unseen | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G19 | I038 | fixed-unseen | - | - | 13e24658: links close the player, notification permission (AndroidManifest.xml:11), Auto plays nothing on no match, TV links say where, configChanges, /browse |
| gd:G20 | I200 | fixed-unseen | - | - | 7f3cf3c7: car folders say 1 episode (I200) |
| gd:G21 | I201 | fixed-unseen | - | - | tick 74 (f1490afe): tv-banner-1280x720.png made; not shown on a TV in the Console |
| gd:G22 | I202 | fixed-unseen | - | - | 584a1a90: a 10-foot type scale from design-tokens.json |
| gd:G23 | I203 | wont-fix | - | - | The Wear OS module stays unpublished for 1.3.0 (owner-approved recommendation) |
| gd:G24 | I043 | fixed-unseen | - | - | 2e096a3c: Auto Up next and Next episode already existed; tick 63 |
| gd:G25 | I204 | partial | design | P11 | the tuning knob offers Next and Previous station (a minute on a recording) as TalkBack actions (`tuneActionLabels`); the semantic boxes still wait for the first measured frame, the chrome hold unchanged; not seen |
| gd:G26 | I205 | fixed | - | - | 7f3cf3c7: a Cast button on the mini player; seen on the Pixel (tick 72); seen on the Pixel (tick 72) |
| gd:G27 | I034 | fixed-unseen | - | - | 12378aa7: clean episodes only (ui/screens/PrivacyUi.kt:144 area), a failed row says why with Try Again, free space checked |
| gd:G28 | I206 | fixed-unseen | - | - | 12378aa7 |
| gc:CT-01 | I207 | partial | feature | P02b | ee3c94a2, c9ad46b1, 8e1d0f38 (Decision 053): about 100 series folded or withheld; the Singles shelf is built on web, Android and Apple (1.2.73 to 1.2.77); grouping the rest is client design |
| gc:CT-02 | I208 | fixed | - | - | f86e95c8, ef421077: 865 undated modern series held (catalog/tools/audit_audio_rights.py:20; editorial/modern_signals.json) |
| gc:CT-03 | I209 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-04 | I210 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-05 | I211 | fixed | - | - | 8e1d0f38: one name is one key; the lightsout id-prefix fixed at the source (Decision 053); dry run 4,035 to 3,938 series |
| gc:CT-06 | I212 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-07 | I213 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-08 | I214 | fixed-unseen | - | - | catalog 055 (not published): dry run on catalog-2026-11-24, 3,930 to 3,926 series, 69,125 to 68,804 episodes: a Springbok serial filed as USA and a series named for its BBC; the other named series are American runs (served episodes all inside an American run) |
| gc:CT-09 | I215 | fixed | - | - | ee3c94a2 (Decision 054): an access-copy code is not a title |
| gc:CT-10 | I216 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-11 | I217 | partial | feature | P02 | catalog 055 (not published): dry run on catalog-2026-11-24, 3,930 to 3,926 series, 69,125 to 68,804 episodes: talk and audience labels place no genre, news and documentary need two sources (123 series change). Left: serial as a format badge is a client design item |
| gc:CT-12 | I218 | fixed | - | - | ee3c94a2 (Decision 054): compilations caseclosed and relicradioshow withheld |
| gc:CT-13 | I219 | partial | feature | P02 | catalog 055 (not published): dry run on catalog-2026-11-24, 3,930 to 3,926 series, 69,125 to 68,804 episodes: series networks list 42 to 27 strings, 4,272 duplicate credit rows collapsed. Left: the missing network, credits and sponsor on most episodes are not in the sources; a header that says "No credits" is a client line |
| gc:CT-14 | I220 | partial | fix | P02 | catalog 055 (not published): dry run on catalog-2026-11-24, 3,930 to 3,926 series, 69,125 to 68,804 episodes: Avengers, Have Gun Will Travel and Thunderbirds held by the 052 rule. OWNER: Johnny Dollar (780 episodes, CBS radio) stays shown; a rights position the rules do not decide |
| gc:CT-15 | I221 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-16 | I222 | partial | fix | P02 | f86e95c8: six Ogg-only episodes remain |
| gc:CT-17 | I223 | fixed | - | - | f86e95c8: one broadcast one episode, series run from its episodes, film stills dropped, out-of-scope names, label-number names, no public domain on the Cast loading screen, length 0 is unknown |
| gc:CT-18 | I224 | wont-fix | - | - | the reader recorded that nothing needs fixing (liveness fine in the sample) |
| gc:WK-01 | I225 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-02 | I226 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-03 | I227 | open | fix | P01b | needs the dashboard readings listed in docs/WORKER.md ("The readings that settle WK-03 and WK-04"); the table is an estimate |
| gc:WK-04 | I228 | open | fix | P01b | script-store and cast-sheet CPU measured offline (0.4 to 2.5 ms); exportClass and the D1 side need the dashboard readings in docs/WORKER.md |
| gc:WK-05 | I229 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-06 | I230 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-07 | I231 | fixed | - | - | 9d725ee2, c396ea7b; deployed 8d996474 (853845e1): worker/src/plays.js:898 rotate-code, plays.js:351 not_open, plays-own.js:36 cap |
| gc:WK-08 | I232 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-09 | I233 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-10 | I234 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-11 | I235 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-12 | I236 | fixed-unseen | - | - | worker/src/join-guard.js: 30 misses in ten minutes lock an address out of room, read-room and class-code joins; needs migration 0017 applied and a Worker deploy |
| gc:WK-13 | I237 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-14 | I238 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b); the NULL seen_at backfill is migration 0017 (not applied) |
| gc:WK-15 | I239 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-16 | I041 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b); POST /v1/plays/productions/:id/leave added (Worker deploy needed) |
| gc:WK-17 | I240 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-18 | I241 | fixed-unseen | - | - | worker/test/wk12-wk18.test.js: the silent-part claim and the stranger's reopen are in the replay; no source change |
| gc:WK-19 | I242 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-20 | I243 | fixed-unseen | - | - | 7d97e8a3 (3a38ebf6, 1.2.73, P01b). Merged and 749 Worker tests; migration 0016 and the Worker deploy not confirmed |
| gc:WK-21 | I244 | partial | hygiene | P01b | 7d97e8a3 added tests (749); coverage against every route not re-derived |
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

- wm:W09 (inviting a play already recorded resets its parts): owner call, one Worker line.
- gc:CT-14: Johnny Dollar (CBS radio, 780 episodes) is the one rights position the rules do not decide; the other three named programs are held by catalog 055.
- gd:G3 (Fire OS 7, minSdk 29), gd:G9 (allowBackup), gz:G20 (a Mac Settings command), gz:G27 (the Streams only line), the red destructive rows, the Apple Watch stub and `SCHOOL_CONSENT_POLICY`: owner calls, listed in "What still stands".
- Checks not yet run: the cold-start pass (Fable, after 2026-12-23 05:00 Mountain), walk-devices and design-language.
- Unmerged work: none known (Android P07b merged in 1.2.44). Not run: the first Play release (`docs/store/PLAY-FIRST-RELEASE.md` is on main; nothing submitted).

## Added 2026-12-19: the stranger's walk (`walk-web.md`, 22 findings; all 22 fixed in code, none seen on a device)

| id | severity | kind | title | state | package | note |
|---|---|---|---|---|---|---|
| WK-01 | blocker | - | (T) 30 students, 5 speaking parts: Fill evenly leaves 25 with nothing. | fixed-unseen | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-02 | major | - | (S) A taken name looks like a dead button. | fixed-unseen | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-03 | blocker | - | (K) Start recording is out of keyboard reach. | fixed-unseen | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-04 | major | - | (K) Focus falls to the page after the class code. | fixed-unseen | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-05 | major | - | (F) Invite shows no link the first time. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-06 | major | - | (F) A friend cannot record without an account, and the sheet does not say why. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-07 | major | - | (S) The microphone check is inert until the student makes a sound, and says nothing. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-08 | major | - | (S) A student sees the director's studio, no re-take, no Send, no "sent". | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-09 | major | - | (T) The projector card is a small modal. | fixed-unseen | - | a44c32c0 (js/share-card.js:50); scaling unmeasured: headless Chrome never enters full screen |
| WK-10 | major | - | (L) Tomorrow, Home does not offer the half-heard episode. | fixed-unseen | - | 947a7de3, 1307301c (1.2.58): Home leads with a Resume card; gate-checked, not on a device |
| WK-11 | minor | - | (L) The player's icon row has no words. | fixed-unseen | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-12 | minor | - | (L) Decade headers run together at 375. | fixed-unseen | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-13 | minor | - | (L) The show page's Play does not change when playing. | fixed-unseen | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-14 | minor | - | (F) The friend's Library does not say what is left. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-15 | minor | - | (T) No signal of who a play suits. | fixed-unseen | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-16 | minor | - | (S) Names are clipped before the student can read them. | fixed-unseen | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
| WK-17 | minor | - | (S) The record slab is not full width at 375. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-18 | minor | - | (F) The age question is a bare sheet with a 2026 to 1900s list. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-19 | minor | - | (F) The invitation's text counts lines twice. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-20 | minor | - | (all) Footer links sit inside working screens. | fixed-unseen | - | 3e7be146 (js/player.js:220, js/app.js:2196) |
| WK-21 | minor | - | (S) Mode names "Run through / Line by line / Step" are unexplained. | fixed-unseen | - | cafc915d (js/share-card.js:43, js/plays-ui.js:154, js/mic-check.js:147, js/age-gate.js:31) |
| WK-22 | minor | - | (T) Classes with the same name cannot be told apart in the list. | fixed-unseen | - | 4998fbb2 (P04 unit 1; js/read-core.js:399, js/read-ui.js:446) |
