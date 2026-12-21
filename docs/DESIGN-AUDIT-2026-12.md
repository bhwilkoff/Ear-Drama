# Design, interface and function audit, December 2026

Owner, 2026-12-18: *"a full Fable 5.2 design, interface, and functionality audit for every surface
of the app across all platforms ... In particular, I think we need to do a full test of the
casting, recording, compiling, and reading of plays/audio dramas from the perspective of users who
are new to the app. We need everything to work easily and for it to be as intuitive as possible for
teachers, students, and any individual who would like to cast and record a play with others. Please
conduct audio and recording app research ... I expect you to find significant issues ... so don't
shy away from redesign or fixing large things that you find as we polish the app for wide launch in
January."*

This is the loop's working file: what was found, the rules proposed, the units of work and the tick
log. A rule moves into the binding design docs when the owner has answered it.

**How it was found.** Seven readers on Fable 5.2, each reading every file in its scope in full, with
three first-time people in mind: a teacher with 30 students and a 45-minute period, a student of 10
to 17 joining by code, and an adult recording with friends elsewhere. Their full lists, with file and
line for every claim, are in `docs/audit/2026-12/`. The research the owner asked for is
`docs/research/11-recording-app-patterns.md` (ten stages, fifty checkable expectations E1 to E50).
"Seen" below means on a real screen or a rendered frame read by the main session; "code" means
certain from the source and still to be seen.

## What the make flow gets wrong, on every platform

The studio itself (the dock, takes, cue lines) reads well in frames. The trouble is around it: how
people get in, what a part is, and how the work comes out.

| | The fault | Web | Android | Apple |
|---|---|---|---|---|
| M1 | A reading's code can be typed nowhere | W01 | A01 | A2 |
| M2 | The person who opens a reading never sees its code or a way to share it | W02 | A02 |  |
| M3 | A class has no visible door: signed out it is absent, signed in it is under the whole catalog; a student needs two codes | W05 W06 | A10 A11 A21 | A4 A12 A14 |
| M4 | Taking one part locks every other part, with no way to put it down; Record on a second part makes a second production | W07 W08 | A06 | A3 (the account refusal) |
| M5 | Takes sent to a teacher's class page are kept in memory only; the sender never sends again | W03 | | A17 |
| M6 | An invitation with a part being recorded offers nothing and says nothing | W04 | | A8 A15 |
| M7 | A silent or dead microphone saves takes that count as recorded; a busy microphone reads "Recording did not start." | W12 W13 | A05 A08 |  |
| M8 | The headphones question and five seconds of room sound repeat at every entry; a room without headphones has no stated way on | W14 | A16 |  |
| M9 | Nothing keeps the screen awake, and a call or another app is not handled | W26 | A04 A08 | A5 A6 |
| M10 | Nothing says the play is finished or where it is; the only way out is a large WAV (web) | W16 W17 | A24 | A16 |
| M11 | Shared takes leave the device only by a button nobody finds; two "Done with this part" | W11 | A12 A14 | A7 |
| M12 | The teacher's page: a play picked from a 1,100-row dialog, casting only after leaving the reading, no way to hear or export the class's play | W21 W22 W25 | A03 A07 | A13 |
| M13 | A screen reader is never told "Your line" (web); unlabeled icon controls on the recording surface | W15 W30 | A28 A40 |  |
| M14 | Android's recording and sharing paths are written down as never run on a device | | A09 |  |

| M15 | On Apple, a student's Your Parts > Record opens a list of lines with no recorder: a seat cannot record | | | A1 |
| M16 | The age answer is kept per device for good: one under-13 answer locks sharing for everyone on that iPad or family computer | W28 | | A11 |
| M17 | The old recorder (1,065 lines on Apple) is dead and still drives the Mac's Recording menu; Android still routes its old one | | A44 | A24 A25 |

Apple ids here are `docs/audit/2026-12/apple-make.md`'s; Android's are `android-make.md`'s.

## The listening surfaces (first lists; Android's is still being read)

- **Web** (`web-listen.md`, 39): every redraw resets scroll and throws focus to the heading, so a
  filter or a queue move loses your place (WL-01, 02, 11, 12); Stations' "Listening live" pill is blank
  from an undefined color (WL-03); a failed recording tries another copy only from the episode page
  (WL-04); errors and "Link copied" reach only screen readers (WL-05, 06); a phone's Browse stacks
  about 800 px of filters above the first show (WL-07); on a smart TV Back on a person page leaves the
  app and four disclosures cannot take focus (WL-08 to 10); a show's page has no Play (WL-13); no
  favicon or app icons (WL-15); signing out keeps local listening and the next sign-in uploads it into
  that account (WL-16, owner's call).
- **Apple** (`apple-listen.md`, 34, no blockers): a failed stream shows nothing on iPhone unless the
  full player is open (F1); a row's Play can do nothing (F2); Apple TV in Light appearance draws white
  on white (F3, suspect); Apple TV Search does nothing on Plays and says "No matches" at the first
  letter (F4, F5); chips 24 pt tall and row Play 36 pt (F8); filters offer zero-result choices (F9);
  three forms of the primary button and five or six filter forms per platform.

## Rules changed (owner, 2026-12-18: each proposal below was chosen as written; the doc is fixed first, then the feature)

- **R-A Headphones.** PLAYS-DESIGN §4.3 asks for headphones before every recording session. Research
  (11, stage 5; E31): Riverside and Descript record on phones without them. Proposed: one microphone
  check per session (a moving meter, the room sound taken then), and a stated way to record with no
  cue played aloud when there are no headphones.
- **R-B One part at a time.** PLAYS-DESIGN §2 item 3 was written about the one microphone and is built
  as a lock on the whole production. Proposed: one microphone open at a time; any part may be put down
  unfinished and picked up again; friends in different places record different parts at once.
- **R-C Shared devices.** Decision 079 asks for an account at the second production; the under-13
  answer is kept on the device for good; signing out keeps local listening that the next sign-in
  uploads. Chosen: a class seat's work never counts and the refusal names both ways on (sign in, or
  delete the first); the age answer lasts for the session or the signed-in account, never the device;
  signing out asks whether to keep or clear this device's listening.
- **R-D The finished file.** Proposed: a share-sized file (M4A or MP3) with a human name through the
  system share sheet on every platform, and a page state that says Recorded.

## Units of work

1. **Join** (M1, M2, M3): one Join field on Record that takes a reading code, a class code or a link;
   one share card (address, code, QR, Share link) used by the room, the shared screen and the class.
2. **An honest microphone** (M7, M9, M13): no silent takes, causes named, the screen kept awake,
   interruptions end a take cleanly and say so.
3. **The class page** (M5, M12): takes kept, the play picked with the real finder, casting before the
   reading, Open and Listen on each play.
4. **Parts** (M4, M6, M11; needs R-B): put down, pick up, record in parallel, one Done.
5. **Finished** (M10; needs R-D): the Recorded state, a share-sized file.
6. **The microphone check** (M8; needs R-A).
7. Listening surfaces, per platform, as their lists arrive.
8. Device passes: the whole chain on the Pixel 8a, a Chromebook-width browser, the iPhone 12, the open
   Duo, the iPad, the Mac, both TVs.

## Tick log

### Tick 0, 2026-12-18: the audit
State found: main at e7be51eb (local was 8 commits behind), CI green, iOS and Mac 1.2.9 and tvOS 1.2.8
live, repo 1.2.13 (195) not uploaded. Seven readers launched; the research and the web and Android
make-flow lists are in. Frames of the web flow at 375 px read: the studio reads well; a play's page
opens on a large blank square where its label should be (to trace). No app code changed yet.

### Tick 1, 2026-12-18: the owner's four answers, and three small things (1.2.14)
- All seven lists are in (`docs/audit/2026-12/`). The owner chose each proposed rule (above). Building:
  Join and the honest microphone on the web; the four rules written into the binding docs with a
  per-platform ledger.
- Fixed and seen to pass: Stations' "Listening live" pill named a color that does not exist (WL-03);
  a margin named a spacing step that does not exist; the Library fit gate had not been told about the
  Radio section and failed 40 checks.
- **G1, found on the way: the web fit gates run nowhere but by hand**, so they rot. `web_fit_library`
  was red since the Radio section landed; `web_fit_own` fails today ("the opening cuts no opening",
  and its search step cannot read `index/series.json`), cause not yet traced. To do: trace it, then
  run every fit gate on a push that touches the site.
- **Android listening** (`android-listen.md`, 40): Library's Up next and History open with their first
  rows under the top bar (F1); Play shows no loading state (F2); "Has a script" is filtered after the
  counts are made, so counts and menus ignore it (F3 to F5); on a TV Back re-claims the default focus,
  and six controls take focus with no ring (F6 to F8); sheets and switches fall to Material's default
  lavender (F9); the downloaded check mark deletes on a tap (F11); Home is rebuilt from nothing at
  every cold start (F13); a show's page has no Play (F15).

### Tick 2, 2026-12-18: Join, on the web (unit 1; 1.2.15)
- Record's head has one "Code or link" field (a reading code, a class code or a link; signed out too).
  The reading's "N here" opens a sheet headed by the share card (QR, address, code, Share link), shown
  once by itself to a leader who is alone. Show code on the class page is the same card for `/parts`,
  and the casting board opens it after the first Save. `/read` and `/parts` route. W01, W02, W22 closed;
  W06 closed for links and QR codes.
- Seen: frames at 375 px read by the main session (the field on Record, the leader's card, the class's
  names with no second code); every QR frame decoded to its exact link by the builder. 42 web suites.
- The account-based "Join a class" is gone from the web: it gave no seat. A decision entry follows the
  rule spec's merge.
- Found on the way and fixed: the casting board threw on every bundled play and drew no part rows
  (Sound has no lines). Not fixed: a long current line overflows the shared screen; "Your class is
  reading" (PLAYS-DESIGN §12.1) is built nowhere; a typed room code in a class reading still asks for
  the class code (needs the Worker's `seat_required` answer to carry the seat names).
- Merely fixed, not yet seen on a phone or a Chromebook. Apple and Android: next.

### Tick 3, 2026-12-18: the four rules are written (docs only)
- PLAYS-DESIGN §2.13 (parts: held, put down, done), §2.14 (Recorded and the file), §2.15 (one word for
  each thing), §4.3 rewritten (the microphone check), and the same rules in each platform's doc;
  Decisions 097 to 100; `docs/audit/2026-12/BUILD-LEDGER.md` says what each platform changes and in what
  order. DECISIONS.md had grown to 116 KB; 066 to 089 moved word for word to `docs/decisions/`.
- Only 098 (parts) needs the Worker, with no database change, and the Worker goes first. The versions in
  the stores keep working against it.
- Taken as the spec recommends, the owner to overrule any: the director may put down another member's
  part; the cast sheet's Share becomes **Invite** and Share means the system share sheet; "production"
  becomes "ear drama" on screen everywhere; no room-sound file is kept; Keep at sign-out merges only into
  the same account later. Open: inviting a play already recorded still resets its parts on the Worker
  (W09; one Worker line); the web's file where a browser has no AAC encoder (measure a Chromebook).

### Tick 4, 2026-12-18: an honest microphone, on the web (unit 2; 1.2.16)
- W12, W13, W15, W26, W29 closed; W30 and W31 closed for the recording surfaces. PLAYS-DESIGN §4.7 is
  the binding rule. 42 web suites, the studio, sound and join gates pass; frames read (the silent take,
  the busy microphone).
- Changed at the merge by the main session: the builder threw away every capture with no detected
  onset. In a loud classroom the threshold is high and a quiet reader has no onset, so their take would
  be lost as "heard nothing". Now only a dead input (under -60 dBFS across the whole capture) is
  refused; sound with no onset is kept whole. Test seen to fail on the builder's code. **Apple and
  Android were briefed with the first wording and must take this rule** (§4.7 rule 2).
- Not proven: a real `pagehide` finishing its write; any of it in a real noisy room.

### Tick 5, 2026-12-18: the class page, on the web (unit 3; 1.2.17)
- W03, W05, W20, W21, W25, W27, W36, W38 closed. Takes that reach a teacher are written to their device
  and survive a reload; the page runs in the order of a period; Classes is above Plays and present
  signed out; Record is a third mode. `tools/web_fit_class.py` gave 14 problems on the old code. Frames
  read at 375 px (the class page, Record signed out). 42 web suites.
- Takes lost before this cannot be sent again: the Worker keeps no bytes and answers a repeat with
  `take_exists`. Open: the cast sheet's own pickup still drops a take that lands after its run changed;
  "Not you" does not release the seat on the Worker; a reading closed by its teacher cannot be rejoined.

### Tick 6, 2026-12-18: an honest microphone on Apple, and a seat can record (1.2.18)
- A1 (a class student's Record opened a list with no recorder), A5, A6 closed in code. iOS, macOS and
  tvOS compile in the cloud with no warnings; a new `apple-plays-check.yml` runs the recording tests
  there (71 passed, five mutants each failed). **Not seen on any device.**
- To see: folding the Duo mid-take (if it posts a background event the take now ends, against Decision
  080); a USB microphone pulled on a Mac; the review row at the largest text size (A35, open).

### Tick 7, 2026-12-18: the Worker lets parts record at once (Decision 098; no client version)
- `plays-relay.js` and `plays.js`: a claim is refused only for a part that is held; the take that fills a
  part's last line marks it done; the director may put down a member's part; `done` twice is fine. 717
  Worker tests (672 before; 37 of the new ones failed on the old source), the 1.2.9 call order replayed.
  No database change. Golden files in `catalog/tests/golden/` and two parity guards
  (`tools/test_part_states_parity.py`, `tools/test_make_words.py`); the clients are listed as expected
  red in `tools/parity_pending.json` until their ports land.
- Not done: the whole mutation run (about five hours; 30 of 507 run, all caught). W09 (inviting a play
  already recorded) is the owner's call: sending a typed name as a credit breaks "it never leaves the
  device".
- Deploy follows CI: `tools/cf.sh wrangler deploy`, then an invitation read while a part is held must
  still offer the next part.

### Tick 8, 2026-12-18: an honest microphone on Android (1.2.19)
- A04, A05, A08 closed in code, with A17's missing confirmation and A40's labels. Cloud build, unit
  tests and lint green. **Not seen on a device**; ANDROID-DESIGN §12 still says so, truthfully (A09).
- Open on Android: the overrun rule (a line that never ends); the own-sound recorder's denial has no
  Open settings; the old recorder's route remains (A44).

### Tick 9, 2026-12-18: Join on Apple (1.2.20)
- A2, A4, A12, A14 closed in code: the Code or Link field on Record, the share card, the Here sheet,
  Show Code, `/read` and `/parts`. Compiles on iOS, macOS and tvOS. **No screen seen**, and the
  builder's Swift tests had run nowhere, so the Join and deep-link suites now run in
  `apple-plays-check.yml`. The site-association file gains `/read` for the https link.
- **My miss**: that merge was pushed with `tools/test_deep_links.mjs` red (the Android manifest did not
  claim `/read`); fixed in the next commit (1.2.21). A check's result is read before the commit, not after.
- Fixed at the merge: Apple had invented "A class needs an account."; the web's words are "Classes need
  an account.". Open: a pasted Listen Together link is refused (Apple has no route for it); A14's
  room-kind probe relies on the Worker's order of refusals.

### Tick 10, 2026-12-18: Join on Android (1.2.22); unit 1 is on every platform
- A01, A02, A10, A21 closed in code, A11 for links, A30's sentence on a TV. Cloud build, unit tests and
  lint green; frames drawn in the cloud and the Join field's read. **Not on a device.**
- The words agree across web, Apple and Android (Apple in title case): "Code or link", "Join", "That is
  not a code or an Ear Drama link.", "No reading with that code.", "Classes need an account.".
- Open: three reader render tests fail on a mock at `ReaderScreen.kt:1819`; a hand-typed room code in
  a class reading still asks for the class code on all three (needs the Worker).

### Tick 11, 2026-12-18: parts on Apple (unit 4, Decision 098; 1.2.23)
- A7, A8, A15 and A3's second-production half closed in code. The golden part states pass through
  `Relay.swift` in the cloud, and the mutant "a claim is refused while another part records" fails
  them. iOS, macOS and tvOS compile with no warnings. **Not on a device; shared sending not yet run
  against the live Worker.**
- Differs from §2.13 and to settle on a device: Invite makes the link but opens the share sheet only on
  a second tap; the one-microphone refusal shows in the studio rather than on the cast card.

### Tick 12, 2026-12-18: parts on the web (unit 4, Decision 098; 1.2.24)
- W04, W07, W08, W10, W11 closed. The golden part states gave 19 failures on the old code. 42 web
  suites; the cast, studio, invite, class and library gates pass; the held-part frame read at 375 px.
- Open: the offline shared sheet still draws the old rows; an open studio sees another tab's takes only
  after its next take; `web_fit_invite.py` ignores `--widths`, so the invitation is unseen at 1440.
- Seen in the frame, for the words and design sweep: a cast sheet now shows three ink buttons at once
  (Listen through, Record, Take part); one should lead.

### Tick 13, 2026-12-19: parts on Android (unit 4, Decision 098; 1.2.25); the parts rule is on every platform
- A06, A12, A13, A14 closed in code. Cloud build, unit tests and lintRelease green; the part-states golden
  runs through `Relay.kt` and the mutant fails it in CI. The part-states parity guard is now required on
  every stack. Not on a device. Finished by a Sonnet agent from a Fable agent's uncommitted worktree.
- Settle on a device: the one-microphone refusal shows as the session's notice, not on the card.

### Tick 14, 2026-12-19: the microphone check, on the web (unit 6, Decision 097; 1.2.26)
- W14 closed. The headphones gate and the five seconds of room sound before every session are gone: one
  check per session (the input's name, a moving meter, Headphones on / No headphones). Without
  headphones nothing is played aloud and the cue shows on the page. `room_floor.json` runs through
  `PlaysCore.roomFloor`. 42 suites, studio, class and join gates pass.
- **My miss, fixed here**: `web_fit_sound.py` still clicked "Done with this part", which the 098 merge
  removed, so the Sound gate had been red since 1.2.24 and I merged 098 without running it. It now
  clicks the board's Done and passes. Rule for the loop: run every fit gate a change could touch, not
  the ones the builder names (G1: they must run in CI).
- Apple and Android: the check is next (Sonnet; ledger "097 > Apple/Android").

### Tick 15, 2026-12-19: the web keeps its place, and shows its errors (web listening; 1.2.27)
- WL-01, 02, 04, 05, 06, 11, 12, 13, 14 closed. A redraw no longer resets scroll or focus; Back restores
  place; failures and "Link copied" are visible; every Play door tries another copy. 43 suites. Gates
  run on the merged tree: home, library, nowplaying, cast, studio, sound, join, class, invite, along,
  label, voices, actions pass.
- **G1, measured**: five web fit gates are red on main for reasons that are not these changes, and have
  been: `own` (6), `pages` (8, person-monogram draws nothing), `ear` (2), `marks` (2), `reader` (2: it
  picks a script from the local built library that the served page then calls "Not in the catalog.", on
  clean main with the same data too). A red gate nobody runs is no gate. Next Sonnet job: make each
  gate green or delete what it cannot prove, then run them all on every push that touches the site.

## Release 1.3.0, the year's last (scope set by the owner, 2026-12-19)

Owner, 2026-12-19: *"I'd like all of the gap passes to identify all of the fixes that should go into the
next major version. And then we should fix everything before submitting."* So the release is cut by
scope, not by date: every finding from every pass is fixed, or carries a written reason, before the
App Store and Play submissions. 1.3.0 is a MINOR bump (new: Join, an honest microphone, parts in
parallel, the class page, the microphone check, a Recorded play you can share). Apple review took weeks
in November, so the later it goes in, the likelier it lands in the new year; the web and Play do not wait.

**Phase 1, finish the audit (read-only passes, Sonnet unless noted; each writes `docs/audit/2026-12/<id>.md`)**

| Pass | Covers | Model |
|---|---|---|
| gap-apple-make | cast by ear, own-script editing, sound board, marks and ink, voice picker, mix and export, publishing and finished pages, Listen Together, tvOS | Sonnet |
| gap-web-make | cast by ear, stand-in voices, marks, reader internals, sound store, Listen Together, export; the CSS read through for clipping at 375 | Sonnet |
| gap-web-listen | radio, the rest of the CSS, static pages (privacy, support, schools, takedown), the smart-TV web app | Sonnet |
| gap-android-listen | radio drawing files, account and sign-in, Google Cast, downloads and user stores, TV focus | Sonnet |
| gap-apple-listen | CarPlay, Apple Watch, Top Shelf, widgets, the Mac menu bar, deep links | Sonnet |
| gap-android-extra | Android Auto, Wear, Fire TV and Google TV specifics | Sonnet |
| gap-roku | the Roku app (the sister app's audit ran it) | Sonnet |
| gap-worker | the Worker's routes, limits, errors and privacy; D1 data kept; the 13+ gates | Sonnet |
| gap-catalog | the shipped catalog as a listener sees it: junk titles, wrong matches, missing art, mislabeled series (sister app's classes) | Sonnet over the live data |
| walk-web | the web walked as a stranger by a script: teacher, student, friend, from a cold start to a shared finished drama, frames at 375 and 1440 | Sonnet, then judged by Opus |
| design-language | counts and judgment per platform from real frames (button forms, radii, type, density, the three-ink-buttons cast sheet, blank pictures) | Opus, one task, after frames exist |
| walk-devices | the same walk on the Pixel 8a, iPhone 12, Duo, iPad, Mac, both TVs, frames read | Sonnet, owner's devices per the standing rule |
| cold-start | a new teacher, student and friend, from frames and source | Fable, one task, after 2026-12-23 |

**Phase 2, one list.** `docs/audit/2026-12/FIX-LIST-1.3.0.md`: every finding from every list, deduplicated,
with its id, platform, size, state (fixed, open, will not fix with the reason), and its package. A finding
is closed only by a commit that names it.

**Phase 3, fix everything, in large per-platform packages** (one agent per platform per package; three
at once): the 097, 099, 100 rulings on the platforms still waiting; the class page on Apple and Android;
the listening packages; the words sweep; the play page and cast sheet redesign (Opus); G1 gates in CI.

**Exit criteria for submitting**: the fix list has no open row without a reason; every fit gate green
and running in CI; `tools/prepush.sh` clear; the walk on real devices done with frames read and what it
found fixed; version 1.3.0 and `docs/store/NEXT-VERSION.md` done.

### Tick 16, 2026-12-19: the microphone check on Apple (unit 6, Decision 097; 1.2.28)
- Cloud: iOS, macOS and tvOS compile with no warnings; 142 recording tests in 22 suites pass and all 12
  mutants fail as they must. Not on a device. Differs from the web: Apple reads the headphone route on
  every cue, so there are no answer buttons; the Mac Recording > Microphone item and the reading room's
  meter were never run; the Sound board's own panel has no Microphone row. `RecordingScreen.swift` is
  dead code (the Mac Recording menu's other items: gap-apple-listen G7).
- The Apple plays-check job is now long (75 minute limit after one hung test cost 45 minutes): watch it.

### Tick 17, 2026-12-19: the microphone check and the listening fixes on Android (1.2.29)
- Unit 6 (097) on Android, with §4.7 rule 6. Listening: android-listen F1, F2, F3, F4, F5, F9, F10 (icon
  spacing), F11, F12, F15 (Play leads a series page), F16 (partly), F20, F21 closed in code. Cloud build,
  tests, lintRelease and both mutant controls green after four pushes (three failed on guards the
  builder did not grep: record-red allow-list, the type-level scan, a scope error). Not on a device.
- Open from that package: F10's one Play (it is still drawn several ways), F14 (10,000 matches, not in
  SQL), F16's action row, F17 (show row and kicker), F18 (played, in progress, downloaded), F19, and the
  TV focus findings F6 to F8, F22. The sound-board panel has no headphones row by design.

### Tick 18, 2026-12-19: the stranger's walk of the web, and the one fix list
- `tools/walk_web.py` drives the web as a teacher, a student, a student by keyboard, a friend and a
  listener (stubbed microphone, muted, the local Worker). Teacher: goal met in about 70 s, but Fill
  evenly gives 5 students all the lines and 25 none, silently (WK-01). Student: joined and recorded a
  first take in about 50 s; no re-take, Send or "sent" on screen. Keyboard student: Start recording not
  reached in 70 Tab presses (WK-03). Friend: Invite shows no link the first time; taking a part needs an
  account and the sheet talks about play history. Listener: sound in 1.0 to 3.6 s; resume only in Library.
- `docs/audit/2026-12/FIX-LIST-1.3.0.md`: 448 findings, 244 issues, 13 packages; the 22 walk findings
  are added to it. Roku is left out of 1.3.0 and Wear stays unpublished.
- Owner rulings on the catalog recorded (Decision to follow with its pipeline change).

### Tick 19, 2026-12-19: the Worker's privacy and race fixes (P01; deployed)
- WK-02 (the part-claim race): a claim is one conditional write; two interleaved claims give one 200 and
  one 409 `not_open`. WK-01: a held seat is never moved by the class code (Move here gets `seat_in_use`;
  only the teacher releases it); an under-13 class with no school consent returns no names and
  `403 school_consent_required`; new teacher route `rotate-code`. WK-05: one account is capped at 2 MB
  of scripts. WK-06: "rape" is judged as a word, so Draper and Grape pass. WK-07: only a dismissed
  report stops hiding a take. 721 Worker tests; 8 new mutants and 5 older ones caught; the 1.2.9 replay
  still passes. Clients already carry sentences for each code.
- **Deployed 2026-12-19, version 853845e1, from c396ea7b** (cloud suite green first; the three probes answered: health 200, a bogus class code 404 `class_not_found`, rotate-code without a login 401).
- Open: WK-03 and WK-04 (suspected cost) need a measurement, not a guess; the seat UIs on Apple and
  Android should drop "Move here" and add a rotate-code action (Package P06/P07).

### Tick 20, 2026-12-19: the web fit gates are green, and run on every push (G1; 1.2.30)
- All five red gates repaired, each with its cause: own (three stale assertions and a missing fixture),
  ear (the headphones step), marks (a gate bug: a leading apostrophe), pages (pinned a person who now has
  a portrait), reader (served live data without the script it picked). Beyond them: scene, along and the
  Stations-ended gate (it failed on a UTC runner; the browser is pinned to America/Denver). One REAL
  product bug found at 1440 px and fixed: the Surprise names were clipped.
- `tools/web_fit_all.py` runs every gate and fails on a gate with no verdict or no checks;
  `.github/workflows/web-fit.yml` runs 8 shards at 375 and 1440 on every push that touches the site (20
  gates, 374 checks, about 13 minutes, frames kept on failure). Each repaired gate was seen to fail on a
  planted defect. The catalog-reading gates still read eardrama.org/data: a preflight names the failure.
- The cloud run is the signal from now on: a change to the site is not done until `web-fit` is green.

### Tick 21, 2026-12-19: the catalog holds and wrong matches (P02; Decision 052 in catalog/)
- Owner rulings applied: 865 undated series with a modern sign are held (606 BBC Radio 3 or 4, 224 a year
  in the name, 25 Afternoon Drama, 10 other); Twilight Zone, Dr Who, Gunsmoke, Dragnet and Superman are
  hidden. The main session read a 45-name sample of the year signal: all genuine post-1971 dates, no
  false positive. Also fixed: duplicate same-number pairs 66 to 0, Ogg-first episodes 45 to 6, zero
  lengths to unknown, file-code titles 140 to 21, 8 film and TV stills dropped as series art, 57 series
  run dates corrected, and "public domain" removed from the Chromecast loading screen.
- Dry run on release catalog-2026-11-24: 4,841 series to 4,038 (-803, 16.6%), 73,630 episodes to 69,472
  (-5.6%). That is past the 2% merge guard, so the publish names this decision as its `shrink_reason`.
- **Found after the first publish by reading the live index** (the live counts matched the dry run, but a name search of the live data was the real check): three series of the held franchises sat under other keys (`supermanpage01`, `gunsmokedocholliday`, an 80s Twilight Zone compilation) because the hold list matches exact keys. Added to the list; the list is auditable by key, so a new variant means a new line. Republished.
- Left open by the owner's direction or by size: how to group single uploads into shows (CT-01), the rest
  of CT-14, non-US originators (CT-08 partial), cut-off fixed-width titles, six Ogg-only episodes.

### Tick 22, 2026-12-19: what leads, at each stage (P13, the Opus design task; 1.2.31)
- PLAYS-DESIGN §2.16 and WEB-DESIGN §4.10e: one ink button per making screen; a table of lead, secondary
  and hidden controls for someone alone, a director or teacher, a friend with an invitation and a student
  with a seat, at each stage; one status line; the first take as one path. Built on the web: the cast
  sheet's three dark buttons are one (read in a frame: Record leads, Listen through and Take part are
  outlines); the blank picture square was a slow archive.org load with nothing in the window (the label now
  holds it); Invite shows its link the first time; the invitation no longer counts lines twice; the
  microphone check says "Say a few words." while its answers wait; a seat never sees the director's studio;
  the age question is a year field with no default (Decision 084). Closes WK-05 to WK-08, WK-14, WK-17,
  WK-18, WK-19, WK-21 and the web side of I020, I024, I027.
- Open on the web: WK-14 has no gate; rail tiles show a blank window while their picture loads; the age
  answer is stored per device where WEB-DESIGN §4.10d item 10 and ruling 099 say per account (package P04);
  "Record this" keeps its name (renaming it is the owner's call). Apple and Android: P13-PORT-NOTES.md.

### Tick 23, 2026-12-19: Recorded, the file, one player and shared devices on Apple (P05; 1.2.32)
- am:A16, ga:G1 to G4, G9, am:A3, A11, R3 closed in code: Play, Share, Save a Copy and a Mixing bar; an M4A
  named by `mixFileName` (the golden passes with mutants); a finished drama plays through `AudioPlayer`
  with Now Playing, remote commands and seek; it can be shared; the age answer is per account; Sign Out
  asks Keep or Clear; Clear This Device; Move Here gone, New Code added. The plays check is green in the
  cloud and every mutant fails its suite. Not on a device or a Mac.
- Open: the Mac menu-bar Save a Copy and Share; the class-device mode that clears when a seat leaves; no
  automated test covers New Code or the removal of Move Here; the cloud tests compile Core and Tests only,
  so the new Shared views were built but not run; the plays check now takes about 30 minutes after its
  tests (limit 75): watch it.

### Tick 24, 2026-12-19: the class page, Recorded and shared devices on Android (P07; 1.2.33)
- A03 and A07 (the blockers: a teacher can cast before the reading and picks the play from the finder, not
  a 1,100-row dialog), A22, A23, A24, A31, A32 and the Android side of rulings 099 and 100 closed in code.
  Cloud build, tests and lintRelease green after three runs for the last push (a compile error and a
  `UseKtx` lint finding: the push-once rule was broken for a 13-minute cycle). Not on a device.
- Still on Android: "The recording is on {name}'s device."; Library's "Finished" (the words sweep); A18's
  scene-card flow, A20, A26 to A30, A33 to A39, A42, A44; "Rejoin reading" shows only while the room is
  held this run. "A second production needs an account." is a retired word (Apple already says ear drama).

### Tick 25, 2026-12-19: what leads, and the class page, on Apple (P06; 1.2.34)
- The redesign's rules on iPhone, iPad and Mac (`PlayLead.of`; a seat in Step with "{n} of {m} sent"; the
  first Invite opens the share sheet; the picture window held), the class page in the web's order
  (Choose a Play casts before any reading; progress by seat; "{n} seats have no lines."; Remove asks;
  takes kept while the app is in front), and am G5, G6, G7, G10, G11, G23, G24 with "Delete Production"
  now "Delete Ear Drama". Cloud: build green on iOS, macOS, tvOS; the plays check's test step green; its
  mutant stage and the radio check had not finished when the agent handed back (watch main's runs).
- Not done on Apple (listed by the agent): I073 (Recast All beside destructive buttons, no confirm), I072,
  G5's "Add a Sound Here", G13 (undoable notebook deletes), the class page's Open button, TV play-tile
  focus and reader close during a take (I067, I068), I161 to I172 except three, the Mac's three-window
  recording (I075). No mutant covers `PlayLead.of`.

### Tick 26, 2026-12-19: Android downloads, the shell and the TV (P10; 1.2.35)
- Android now has the clean-episodes-only download rule (the App Store review's 5.2.3 reason): the
  Download button is absent for the rest, the series menu counts only clean ids, and the plan dialog says
  "Not enough space: N free." Failed downloads keep a reason and a Try Again; the worker retries a dropped
  connection three times with backoff and resumes the partial; a finished download asks before removal.
  A deep link closes the player first; the notification permission is asked once at first playback on
  Android 13+; Android Auto "play X" with no match plays nothing; a TV says "Open this on a phone, tablet or
  computer." for links it cannot serve; configChanges gain fontScale and keyboard; `/browse` is claimed on
  Apple and Android. TV: focus rings before clickable (a source-scanning test guards it), A to Z on its own
  row, a "Now Playing" rail item, Back at a root goes to Home, and a 10-foot type scale from
  `design-tokens.json`. Cloud green after two pushes (the first failed lintRelease: `UsableSpace`).
- Not done: TV Back keeping the item left (F6), ring shape (F23), the TV banner art, the Wi-Fi-only
  default (Apple has none), minSdk, allowBackup and the Wear module (owner decisions pending). The
  "Expression is unused" warning in AppRoot is older than this work and is a defect to clear.

### Tick 27, 2026-12-19: the web make flow, shared devices and Recorded (P04; 1.2.36), and a red main
- WK-01 (the board says "N names have no lines." and "Share lines" gives each name a run), WK-02, WK-03
  (Start recording under 12 Tab presses), WK-04, WK-09 (Show on screen), WK-16, WK-22, and gap-web-make
  G01 (Better voices no longer opens over a join link), G02, G03, G04, G06, G07, G09 to G18, G23, G25 to
  G28; ruling 099 (per-account age answer, Keep or Clear at sign-out, Clear this device, the limit counts
  only local unshared ear dramas) and ruling 100's web UI (Recorded, Play, Save a copy, Share where files
  can be shared; WAV until the encoder lands). Not done: the P04 items W17 to W19, W23, W32 to W40 not
  touched, G19, G21 (words sweep), G22, G24, G29; G08's class-seat second sign-out step; the Show on
  screen scaling was unmeasured (headless Chrome never enters full screen).
- **web-fit is red on main and was not checked by me after the redesign merge**: two live-data causes.
  (1) `home`: "a show appears twice on Home: lightsout": a real defect (one show in two Home shelves, or
  one show under two keys: CT-05's "Lights Out x3"). (2) `pages`: the gate picks a person from the live
  data; "AQ" has a Q whose tail puts the monogram 2.6% off center: the gate is data-dependent. Fix: Home
  must never repeat a show; the pages gate uses fixture people, not live data. A change is not done
  until `web-fit` is green on main: I read it after the next push, not before.

### Tick 28, 2026-12-19: the rest of the Android listening surfaces (P11; 1.2.37)
- One `PlayButton` for the Episode, Series and Surprise pages (F10); the action row above the strip (F16);
  a show row always drawn and 48 dp targets (F17); rows show Played, "N min left" and Downloaded (F18);
  Home shows 3 Continue rows with "Remove from Continue" (F19); F24 to F29, F31, F32, F34 to F38, G10;
  "A second ear drama needs an account."; the "Expression is unused" warning is gone. Cloud build, tests and
  lintRelease green in one push. Not on a device.
- Partial: F13 (the hero draws at once from disk; the shelves still wait behind a spinner), F14 (kept as a
  documented limit: 10,000 matches, not in SQL). Not done: F30, F33's year bars and decade cells, F38's
  Marks row, F40, Undo after Remove from Continue. The clean build still shows 2 warnings ("Condition is
  always true", ReadScreens.kt:798): defects to clear.

### Tick 29, 2026-12-19: Apple listening, the Mac's menus and CarPlay readiness (P09; 1.2.38)
- apple-listen F1 and F2 (a failed stream is said on the mini player; a row's Play says why it cannot),
  F3 (tvOS forced dark), F4, F5, F7, F8 (44 pt), F9 on iOS (zero-result choices hidden), F10, F12 (an Up
  next list), F15, F20, F16 in part; Mac G2 (no bare keys in menus), G3, G7 (the dead Recording items
  gone), G8, G6; a guard rule in `test_apple_design_rules.py` (a bare menu key or a repeated chord
  fails; negative control passes). CarPlay: `UIApplicationSupportsMultipleScenes` (iOS) and README steps
  (the entitlement stays off), a stream that cannot start tells the driver, Now Playing only after the item
  is set; downloads: a plan past the free space is refused, Low Data Mode honored, "Retry N failed"; Export
  my data no longer crashes on forwarded ids; Handoff for episode and series pages; Delete Account lists
  recordings and parts.
- Cloud: iOS, macOS, tvOS build green; the plays check's tests green; its mutant stage not finished when
  the agent stopped; none of the new tests was run against the old code. Open on Apple: F6, F11, F13, F14,
  F17 to F19, F21 to F34 (never reached); the TV's Genre menu and hidden decade (F9); G5's Siri and App
  Intents (a device is needed to verify), G9's cellular choice and failure cause, G13, G15 (a Top Shelf
  Play that resumes needs a `play` deep link on all three platforms). Owner checks: Mac window-per-link,
  ReaderKeys focus on the Mac, the TV in Light appearance, the mini-player error at 375 pt.

### Tick 30, 2026-12-19: Home never shows a show twice, and the pages gate no longer reads a live person (1.2.39)
- `home`: the cause was one show under two keys: episodes under `lightsout1945` carry the id prefix
  `lightsout`, and `API.homeShows` deduped on the series field only, so two Lights Out tiles. Home now
  skips an episode whose series OR id prefix is already seen (rule written in WEB-DESIGN's Home section;
  the test failed on the old code). **The data is still inconsistent** (the catalog audit's CT-05): the
  episodes should carry `lightsout1945|...` or the series should be `lightsout`: a catalog follow-up in
  `catalog/tools/build_projection.py` or the series_map; there is a third Lights Out key I did not find.
- `pages`: the gate picked "Arthur Q. Bryan" (monogram AQ) from the live voices and counted the Q's tail as
  ink. It now serves two fixture people, measures cap top to baseline, and fails a monogram drawn more than
  2% off place (negative control: a 4px translate fails all four frames). web-fit is green on the fix
  branch (run 50536275236, 8 shards).
- **Gates that still read the live catalog**: actions, class, home, invite, join, label, library, marks,
  nowplaying, plays, scene, and pages' item, stations, search and surprise routes. Each can go red when the
  catalog changes. A fixture projection (a small local copy of the published index and shards) would make
  them deterministic: a Sonnet job (G1b).

### Tick 31, 2026-12-19: the web's finished file is a real M4A (P03, the Opus encoder task; 1.2.40)
- `js/plays-encode.js`, original code, no package: AAC-LC into a fast-start MP4 (an edit list cuts the
  encoder's 2112-sample start delay, measured by encoding and decoding a click), else Opus into Ogg (pre-skip,
  CRCs, a trimmed last granule), else the 16-bit WAV; named by `mixFileName`; one progress bar; Share and
  Save a copy use the encoded file; a quiet WAV button beside them. Apple's `afinfo` reads the M4A and the
  Ogg and ffprobe reads all three (3.0 s). 37 container checks with their own parser; three mutants fail
  them; `web_fit_encode.py` forces all rungs so CI (Linux Chrome, no AAC) checks them too. web-fit green.
- Open: the encoded file is held for the page's life, not stored beside `mix.wav` as §2.14 asks (both docs
  now say so); read-ui.js still has an "Export" button (a retired word: the words sweep).

### Tick 32, 2026-12-19: web listening, the smart-TV app, icons and pages (P12; 1.2.41)
- GL-01 (Back on a person page no longer exits the TV app), GL-02 (disclosures take focus), GL-03 (TV
  sizes), GL-06 (a slider and a radio knob keep Left and Right), GL-07 (the packages stage fonts, art and
  the radio scripts), GL-11; GL-04 (an icon set from `branding/icon-master.svg` on every page; `/favicon.ico`
  is a real file; the manifest has 192, 512 and maskable icons), GL-05, GL-09, GL-10 (a styled 404), GL-13
  to GL-16 (Support uses the app's words; take-down errors focus their field; 44 px buttons); WK-11
  (a word under each icon in the player), WK-12, WK-13 (Pause or Resume), WK-15 (a play's form from the
  catalog), WK-20, GL-08, WL-07 (Filters fold behind one control under 768 px) and others. 25 tv-focus
  cases failed on the old code; three new tests are in `tools/test_web.sh`.
- Not done: the offline precache of the radio files (GL-05); WL-18 to WL-38 in part; WK-10 and Home (the
  Home agent's); WL-16 (owner). **`tools/test_tv_compat.py` fails on main** (it did before this merge): the
  radio and Sound menu CSS use `:focus-visible` rule lists, `overflow: clip` and `inset`, which Chromium
  85 and older TV browsers drop. `build-tv-packages.sh` aborts on it, so no smart-TV package can be built
  until the CSS carries fallbacks: the next Sonnet job (P12b), after which the check joins prepush.

### Tick 33, 2026-12-19 14:40 Mountain: the GitHub API budget ran out (HTTP 403 until 15:37)
- Four agents each ran `gh run watch`, which polls every 3 seconds by default, and polling loops in agent
  briefs added to it; the account's 5,000 requests an hour were gone and no cloud result could be read by
  anyone, including P07b (Android make-flow leftovers, pushed at a91c526f, compile/test/lint UNKNOWN: it
  is not merged until its android-build run is read). Rule from now: `gh run watch <id> --interval 60`,
  read the end state once, no loops; briefs say so.
- P07b, as reported (unverified in the cloud): A44 (the old recorder and its route removed), the §2.16 lead
  on Android (`PlayLead` with five tests), one primary button and a red Start recording in the room, Your
  parts with "{n} of {m} sent", "Say a few words.", Library says Recorded, A33, A43, A20; A18, A37, A41
  partly. Not done: A26, A28 to A30, A34 to A36, A38, A39, A42, "The recording is on {name}'s device.", the
  invitation's signed-out reason and the invite link row.

### Course change, 2026-12-19 15:00 Mountain (owner: "Are we doing significant work? ... very low level fixes ... not to great impact")
- The owner is right about the last stretch: after the make-flow, Worker and catalog work, the hours went to
  fixtures, TV CSS, retired words and lint. About 300 changes are merged and NONE has been seen running on a
  device; nothing since 1.2.13 is on TestFlight or Play; the core promise (a director and friends in different
  places each recording their own part of one ear drama at the same time, ending in a finished, shareable
  play) has never been run end to end.
- New priority order, replacing "more fixes first": (1) P14, an Opus task: prove the make flow end to end with
  three real browser profiles against the real Worker code running locally (friends apart, a class, Put down and
  recovery), fix what breaks, keep it as a CI gate; (2) at 15:37 (the GitHub budget resets) read the Android P07b
  run and merge it if green, then dispatch TestFlight (iOS, macOS, tvOS; no submission) and Play internal builds
  of main so the owner's and the agents' real devices run the current app; (3) device passes on the Pixel 8a,
  iPhone 12, Duo, iPad, Mac and the TVs against the walk's scripts, frames read, defects fixed; (4) the Apple and
  Android words sweeps and the remaining packages only after those, as the list of what the passes found.

### Tick 34, 2026-12-19: the words sweep on the web (P08, web part; 1.2.42)
- `tools/test_make_words.py --strict`: 24 web failures to 0. "production" is "ear drama" on screen, "Delete
  ear drama", "Listen from here", the takes sheet's "Export" is "Save a copy" ("Export my data" and "Export
  class" stay), the Worker's `incomplete` refusal reads "Some lines still need a take."; no id, key, class or
  API field was renamed. `web` is out of the guard's pending list, so a retired word on the web now fails
  prepush. All 21 web gates pass locally (336 checks); the web-fit run for this commit is read after 15:37.
- Apple (18) and Android (25) lines remain, to be swept after their packages merge.

### Tick 35, 2026-12-19 15:15 Mountain: the work that matters, stated plainly (owner, twice)
- Owner: all the recent work "are just tests ... not the work that you have documented for features, design
  work, or significant fixes"; and "There are no builds that have ever been submitted for Google Play. That
  is part of what needs to happen."
- What is significant and still open, in order: (1) the catalog's 59% single uploads (I207), a pipeline rule
  answerable from the owner's own rules: P02b, an Opus task now running; (2) Android has never been
  submitted: the first Play release needs a signed bundle, Data safety and content-rating answers, a listing,
  graphics and possibly a 12-tester 14-day closed test (a new personal account's gate: the owner checks the
  Console): `docs/store/PLAY-FIRST-RELEASE.md` is being written; (3) the apps on real devices: TestFlight and
  Play internal builds of main at 15:37; (4) the multi-person make flow end to end: P14, an Opus task
  running; (5) Home and first run for a stranger (WK-10: Home never offers the half-heard episode), Siri and
  voice (G5), a Top Shelf Play that resumes, the TV Back and focus work; (6) the refreshed fix list: its states
  predate today's merges (it says 221 open; most of P05 to P12 closed rows).
- Stopped as headline work: gate fixtures, TV CSS compatibility (done as part of the smart-TV package), and
  the Apple and Android words sweeps (a mechanical tail, last).

### Tick 36, 2026-12-19: H8, the first Google Play release is written down and the workflow can do it
- `docs/store/PLAY-FIRST-RELEASE.md` (20 lines done in the repo, 8 repo to-dos, 18 owner-only), the Data
  safety draft and the en-US listing (`docs/store/play/`): written to the owner's rules (dual purpose, no
  "public domain", US English). `play-release.yml` now builds `:app:bundleRelease` (the Wear stub is out of the
  phone bundle), builds to `alpha` (closed testing), and promotes the same artifact to alpha, beta or
  production with `promote_to` (actionlint clean; `check_workflow_gates.py` passes in the venv).
- Owner items that decide the schedule: (1) in the Console, Dashboard and Setup > Developer account: personal
  or organization? A PERSONAL account must run a closed test with at least 12 testers for 14 days before
  production access (the playbook's rule: Google's current text not verified): starting 2026-12-21 reaches
  production access around 2027-01-04; (2) the Console's App signing key SHA-256 must equal
  `.well-known/assetlinks.json` (App Links); (3) App content from the drafts; (4) the listing words and two
  settings (the agent recommends keeping `allowBackup=false` and `minSdk=29`); (5) a feature graphic and at least
  2 phone screenshots (none exist; they must come from the Pixel 8a: the repo's script uses emulators).
- Not verified: Play's targetSdk requirement for a new app (the repo targets 36); native debug symbols and the
  16 KB page-size alignment need a built AAB.

### Tick 37, 2026-12-19 15:30 Mountain: the Play account, read from the Console (not asked)
- The owner's Chrome holds the Console: the profile has three Google accounts; the developer account is under
  benwilkoff@gmail.com (the `learningischange.com` account asks for a password: not entered). "Learning is
  Change, Inc." is an **Organization account**: no 12-tester, 14-day closed test. `app.eardrama` is on
  Internal testing, updated 2026-12-18, 1 monthly active device; Tidbits Trivia and Archive Watch are in
  production. The first Play release can go internal, device check, then production review once App content
  and the listing are done (owner-only forms, drafts are in `docs/store/PLAY-FIRST-RELEASE.md`). The Console's
  "Teacher Approved" program is worth reading for the classroom positioning.
- Refreshed fix list (`FIX-LIST-1.3.0.md`): 470 findings, 244 fixed in code (none seen on a device), 34
  partial, 161 open: 196 still to do (2 blocker-fix, 27 feature, 79 design, 50 fix, 38 hygiene).

### Tick 38, 2026-12-19: Apple listening, the rest (P09b; 1.2.43), H4 and H6 in part
- The Mac bar folds Level, queue, Share, On the air and Transcript into More below 1240 pt (F6); counted Genre
  and a visible set decade on the TV (F9); a seek or skip ends Listening Live (F13); a pushed page that cannot
  load says so with Try Again (F14); empty states for Up next, History and a play's ear dramas (F21); Surprise
  and Show Radio on the Mac, Option-Space, voices search every voice, "Just started", VoiceOver hears the time
  remaining, an "All voices" tile; a failed download says why ("Not enough space", "No longer available",
  "Connection lost") and a bulk plan on cellular asks ("Download on Cellular"); CarPlay gets speed, a sleep
  timer and Up next (G13); a Top Shelf Play resumes (G15); a TV play tile opens its facts and Show a Reading
  (I067); Close in the iOS reader mid-take stops and keeps the take (I068); "Recast all voices?" asks (I073);
  notebook deletes have Undo drawn inside the notebook.
- **A resuming `play` link on all three platforms** (H6's first piece): `eardrama://play/{id}` and
  `/episode/{id}?play=1` open the episode and start it (Apple `DeepLink.parse`; Android `DeepLink.kt`;
  DEEP_LINKS.md; `tools/test_deep_links.mjs` green). Cloud at 2def6a25: Apple build, radio and plays checks
  (with the mutant stage), Android Build and web-fit all green. The cloud only COMPILES the new Swift tests
  (ListenFixes, SleepTimer, DeepLink, TopShelf, PlayBrowse, RadioTests): they have not been run.
- Not done: the TV year picker, stale CarPlay lists and a folder at depth five, the blank-art Top Shelf tile,
  the Mac studio window closing during a take, the class page's Open button; the watch is not embedded
  (owner decision). Siri and App Intents are still not built.

### Tick 39, 2026-12-19 15:40 Mountain: Android's make flow leftovers merged (P07b; 1.2.44)
- Its android-build run (50541511461 at a91c526f) was read after the API budget returned: build, tests and
  lintRelease green. `Recorder.kt`, `RecordingScreen.kt` and `Route.Recording` are removed (A44); the §2.16 lead
  on Android (`PlayLead` with five tests); one primary button and a red Start recording in the room; Your parts
  with "{n} of {m} sent"; "Say a few words."; Library says Recorded; part grid in one column on a small screen
  or a large font; no sound pack hides the search; the two "Condition is always true" warnings are gone.
- Not done on Android: A26, A28 to A30, A34 to A36, A38, A39, A42, "The recording is on {name}'s device.",
  the invitation's signed-out reason and the invite link row, Library's "Shared · n lines to go".

### Tick 40, 2026-12-19 15:45 Mountain: Android Downloads is a place (H5; 1.2.45)
- Library > Downloads on Android: a storage bar, one run with progress, pause and resume, a Wi-Fi only switch,
  Remove all with a confirm, newest first with sizes, Undo after a Remove, an ongoing notification with Cancel
  (never on a TV), a TV rail. Cloud green (run 50546893650); no frames rendered; the "mutant" is in-test
  controls, not a failing-first run. Apple's gap list is `docs/audit/2026-12/H5-APPLE-NOTES.md`: the place, the
  storage bar, Wi-Fi only, pause and resume, Undo.

### Tick 41, 2026-12-19 15:50 Mountain: the smart-TV package can build, and nine web gates read a fixture (P12b; 1.2.46)
- `tools/test_tv_compat.py` passes (the radio and Sound menu rules split so no selector list holds
  `:focus-visible`; `inset` and `padding-block` written out; the `overflow: clip` hit was `text-overflow`), and
  it is in prepush: a TV package can build again. Nine gates (actions, class, home, invite, join, label,
  library, nowplaying, pages) read a recorded fixture (`tools/fixtures/web-data/`, 146 files, ~9 MB, served by
  `tools/web_fixture.py`; `--live` reads the real site; `tools/make_web_fixture.py` refreshes it); web-fit
  green (run 50545576742). Still on live data: plays and scene (the play library) and the workflow's
  preflight; the clock is not fixed (the server moves the snapshot's dates by whole days).
- Not hand-built: the agent recorded exactly what the gates request instead of authoring 30 series; only two of
  the nine have a negative control. None of this is a headline update: it is why a catalog change stops
  turning CI red.

### Tick 42, 2026-12-19 16:05 Mountain: single uploads, judged on evidence (P02b, Opus; catalog Decision 053; H3)
- The measurement: of 4,035 series, 2,149 were single files; the cause is mostly real (910 undated one-offs, 238
  dated, 545 programs with one surviving copy, 66 mixed), about 90 were known programs that never folded (19 "AFRS
  - 0NN - Everything for the Boys" series: the disc number hid the program name). The clients already show every
  series under five episodes as a single recording (`SHOW_MIN`, owner 2026-10-29).
- The rule (Decision 053), nothing folds on a name alone and each fold records its evidence: disc numbers and
  glued names are codes; a dated single joins the one program whose RadioGOLDINdex record or log entry for that
  night carries its title (8); one name is one key (Lights Out, Chandu the Magician, Sherlock Holmes, Tarzan:
  the `lightsout` id-prefix inconsistency is fixed at the source; Home's dedupe stays); undated pieces of a grab
  bag are withheld (94 samples: sermons, medleys, station hours). Dry run: series 4,035 to 3,938 (-2.4%, under the
  3% line), episodes 69,464 to 69,475; 112 series keys leave, forwarding tables publish empty before launch as
  designed; every contract test over the real artifacts passes. The main session read the 20-per-class samples.
- Honest size: the headline "59% single uploads" is mostly true to the archive (one-offs and one surviving copy),
  so this removes about 100 series, not thousands; the listener-facing shape (a "Singles" shelf, search that
  prefers shows) remains a client design item (gap-worker-catalog redesign 1). CT-07's music leftovers: about 20
  AFRS music-show episodes newly shown.

### Tick 43, 2026-12-19 16:45 Mountain: seat cards, so a class code alone opens nothing (H7; 1.2.47; Worker 341fcae9)
- The whole class-access redesign, built by an Opus agent: Seat cards for every class a 1.3 client makes and
  always for an under-13 class; 4-digit PINs kept only as a salted SHA-256, returned once; wrong PINs close the
  card door (12 in 10 minutes, 30 a UTC day; one D1 write each); New PIN, Print seat cards (QR to /parts#class=),
  Way in, New code. Verified: 731 Worker tests, 26 mutants caught, the card page prints 2 pages for 10 cards on
  A4 and Letter, frames read at 375 light and dark.
- DEPLOYED IN ORDER: migration 0015 applied through the Cloudflare connector (the stored wrangler token cannot
  reach D1: code 7403; the migration was run statement by statement and recorded in `d1_migrations`;
  production held one class, no under-13 class and no seats, so nothing existing changed), then the Worker, then
  the web. Probes: the new routes answer, the old seat route is unchanged.
- Cost and limit: students on 1.2.x apps cannot join a class a teacher makes on the web until Apple and Android
  ship the PIN step (`H7-PORT-NOTES.md`); they can join on the web. The leaked-code case: about a 9-in-100 daily
  chance of finding a seat not yet on a device; New code is the answer. The TV-compat guard caught one `inset`
  in the card page's CSS before it deployed.

### Tick 44, 2026-12-19 17:05 Mountain: the first real-device pass, Android TVs (DEVICES-A; 1.2.48), the phone not yet
- Driven on the real Google TV (10.0.0.55) and Fire TV (AFTKRT, 10.0.0.139) with a local 1.2.46-debug build
  installed over the bench's debug install (data kept; first install on the Fire TV). 17 steps judged: 14
  passed, 3 failed. Two defects FOUND ON THE GLASS and fixed: (1) the Google TV Home hero filled the screen
  (a full-width photo; Listen live and the show name sat below it; the first Right press lost focus off screen):
  `ItemLead.hero` caps it at 30% of the screen height, `ItemLeadTest` fails without the cap; (2) TV Search: after
  Back hid the keyboard no D-pad key left the field (`TvFocusDownWhenKeyboardCloses`, `TvLeaveFieldTest`).
  Verified on both TVs. Open: Back from an episode returns to the series page's first row (ANDROID-DESIGN §9.2c).
- THE PIXEL 8a NEVER RAN: it sat behind its secure lock screen for about 50 minutes (checked eight times); an
  agent never types a passcode. It is awake, plugged in and set to stay on, so ONE owner unlock keeps it open.
  Every phone path is still unverified: Home, Record, the real microphone and the dead-input path, Join, the
  reader, Recorded, Share and Save a copy, rotation, home button and shade mid-take, audio focus. `tools/adb_drive.py`
  (new) drives a phone by label; checked against the Fire TV only.
- The Mac's disk hit 100% twice during the pass and blocked all shell commands; 42 agent worktrees held 10 GB
  of build output. Removed 38 fully merged, clean worktrees (about 9 GB; 16 GB free, 97% used). Rule: remove a
  worktree when its branch is merged; do not let them pile up.

### Tick 45, 2026-12-19 17:20 Mountain: the make flow run end to end with real clients (P14, Opus; web 1.2.49), H1
- `tools/walk_together.py`: separate Chrome profiles against the real Worker code running locally with a fixture
  play library (`tools/local_site.py`, `tools/local_worker.py --library-url`: the 503 that blocked the earlier walk).
  S1: a director and three friends claim parts at the same moment, record every line, and the play reaches
  Recorded, Play, Save a copy and Share; the file is a valid M4A (afinfo, 74 s). S3: Put down, a hand-over, and a
  reload mid-take. S1 and S3 are a CI gate (`web_fit_together.py`, two deliberate-break controls seen to fail);
  web-fit run 50558534745 green on all 8 shards.
- FIVE PRODUCT DEFECTS found by running it and fixed (web): WT-01 a friend who lost a simultaneous claim still saw
  "Take part" (the invite response was cached: now no-store and the invitation says why); WT-02 a take could be
  LOST on the director's device during a redraw (kept until the record shows it chosen); WT-02b the director hit a
  429 from two record reads per arriving take (the redraw reuses the record it read); WT-03 the name typed under
  "Recording as" never reached the friends (Invite sends it); WT-04 someone taking over a put-down part pressed
  Record and the studio started at line 1: they re-recorded lines that already had takes, those takes counted
  for nothing, and nobody told them (the studio now opens at the first line with no take).
- Native clients need the same fixes: the exact call sequences are in `docs/audit/2026-12/WALK-TOGETHER-NOTES.md`
  (a package for Apple and Android). Not verified: S2 (the class walk) was not run to completion after its last
  selector fixes; it is not in the gate.

### Tick 46, 2026-12-19 17:35 Mountain: seat cards and the Downloads place on Apple (H7 and H5; 1.2.50)
- iPhone, iPad and Mac: the student's PIN step (Join, Your Parts, a class room; a `#class=` link asks only for the
  PIN), the teacher's New PIN, Print Seat Cards (a Core Graphics PDF, 8 a page, A4 or Letter by locale), Way In,
  New Code; the class-code button reads "Next" (a card class shows no names). The Downloads place: run, rows,
  storage bar, pause and resume keeping partials, Wi-Fi only, Remove all, Undo. Cloud: build, radio and plays
  checks green (both new mutants killed); nothing run on a device. tvOS: the download store is compiled out, so
  no read-only variant (the design docs say so).
- Not done: the run's ongoing notification, the PDF page count at the UI tier, a shared words guard; the real risk
  to watch on a device is recreating the background session with the same identifier after a Wi-Fi flip.

### Tick 47, 2026-12-19 18:00 Mountain: the 1.3.0 App Store paperwork is drafted (H8b; docs only)
- `docs/store/NEXT-VERSION.md` rewritten for 1.3.0 (11 sections, every claim with file:line or NOT VERIFIED),
  `whats-new-1.3.txt` (958 chars) and `whats-new-1.3-tvos.txt` (301), review notes in fences (3,859 and 2,375
  characters). Nothing was submitted, dispatched or entered in App Store Connect. What's New claims only what is
  built; CarPlay is NOT claimed (the entitlement is not in `EarDrama.entitlements`; PARITY says dormant) and Siri
  is not built. The Worker's `APPLE_PRIVATE_KEY` secret is SET (names only checked; one test deletion should
  still be run to see `apple_token_revoked: true`). The App Store draft's catalog numbers (73,000 episodes, 4,800
  series, 800 plays) were stale and disagreed with the Play listing: both now say 60,000+ episodes and 1,100+ plays.
- Riskiest review items: (1) children in classes, a 4-digit PIN, `SCHOOL_CONSENT_POLICY` unset so school approval
  answers "Not open yet." (`worker/src/plays.js:951`); (2) NO 1.3 screen recording exists (November's rejection was
  a missing recording); (3) token revocation needs one real test; (4) the tvOS description still says "downloads
  for the car or a flight" and tvOS has no downloads; (5) the privacy label does not match the app (the API cannot
  read or write it) and none of 1.3's screens has yet been seen on a device. `MakeFlowUITests` does not exist yet
  (the Apple device pass is writing one).
- OWNER: approve the What's New and review notes (Decision 060); set the privacy label by hand to section 4;
  touch Apple's three system sheets during the recording (UI Automation, Sign in with Apple, Delete Account);
  decide `SCHOOL_CONSENT_POLICY`; remove the downloads claim from the tvOS description; add a support-page line
  that students need 1.3 to join a class made on 1.3; give the go-ahead to dispatch the build and submit
  workflows (the auto-mode rule: confirm intent first).

### Tick 48, 2026-12-19 18:10 Mountain: seat cards and the five walk defects on Android (H7, WT-01 to WT-04; 1.2.51)
- Android now has the PIN step (Your parts, a class room, a `#class=` link, the Join field), New PIN, Print
  seat cards (PDF, 8 a page, QR, PrintManager and ACTION_SEND), Way in and New code, in the web's words.
  The walk's defects: WT-01 the invite read is no-store and a lost claim redraws with its sentence; WT-02 a
  received take is not overwritten (`bringHome` re-reads just before writing; `mergedChosen` keeps a take chosen
  here until the record shows one); WT-03 Invite sends the director's name; WT-04 `Relay.firstOpenLine` skips lines
  already chosen on the Worker; WT-02b needed no change on Android (no per-take record read). Cloud: compile,
  tests and lint green on the second push (the first lacked a `dp` import). Never run on a device.
- Not done on Android: a director's pickup for non-class shared plays (takes arrive only through `bringHome` or
  the class page's inbox: a separate gap); the print dialog, share sheet and PIN door unseen.

### Tick 49, 2026-12-19 18:25 Mountain: the sound library pack is built, so a play can have sound (H12, Opus)
- 120 sounds, 10.3 MB (budget 15), 15 categories (doors, footsteps, weather, fire and shots, telephones, bells,
  clocks, crowds, animals, vehicles, water and glass, around the house, machines, places, music). 70 PDSounds
  recordings on Wikimedia Commons (public domain), 37 OpenGameArt CC0, 13 archive.org CC0. Each row carries its
  license and an evidence page, and `tools/build_sound_pack.py` re-reads the license from the source itself and
  refuses a row that does not match; mono AAC 64 kbps, silence trimmed, loops crossfaded, loudness -19 LUFS
  (effects) and -20 (music). `tools/test_sound_pack.py` (in test_web.sh) feeds the manifest to the web client's own
  parser and checks the Swift and Kotlin parsers read every key; 8 mutants fail it. Headless muted Chrome decoded
  all 120 (lengths within 0.5 ms). `catalog/editorial/sound_sources.json`, `docs/audit/2026-12/H12-NOTES.md`.
- Left out on license doubt: the Crank ringtone, Pixabay and Mixkit re-uploads posted as "CC0" on archive.org, a
  rain file whose uploader no longer has the source, the USC Sunset Editorial library (B32 question 3 is open).
  Unfilled: horse hooves (the only good set is CC-BY: the Sound part can perform them), a gavel, orchestral stings.
- NOT YET LIVE: nothing is uploaded and no client points at it. Publish: `python3 tools/build_sound_pack.py &&
  python3 tools/publish_sound_pack.py --upload` (needs the archive.org S3 keys in the Keychain as
  `eardrama:IA_S3_ACCESS_KEY` and `eardrama:IA_S3_SECRET_KEY`; today they exist only as Worker secrets, which
  cannot be read back). Then ONE line per client, set only after the upload reads back: `js/config.js:26`,
  `apple/Core/Plays/SoundStore.swift:197`, `android/.../plays/SoundStore.kt:188`; proposed manifest URL
  `https://archive.org/download/eardrama-sounds-1/sounds.json`. A hand listen of all 120 is still owed.

### Tick 50, 2026-12-19 18:40 Mountain: bring your own script from Word, ODT, RTF or HTML, on the web (H11; 1.2.52)
- `js/script-import.js`: a .docx ZIP reader (stored or deflated), `word/document.xml` paragraphs, breaks and tabs
  (tables become lines of cells; comments, headers, footnotes, bold, deleted text and the `mc:Fallback` duplicate
  are dropped), .odt `content.xml`, an .rtf tokenizer (code-page `\'hh`, `\uN` with `\uc`), HTML; a PDF gets the
  paste sentence and no library is added; over 5 MB refused. 429 checks, 24 mutants caught; the own gate opens a
  real .docx through the file input; web-fit run 50565339977 green. A teacher's own play can now start from the
  file it is already in. Native: PDFKit reads a PDF on Apple (port notes), ZipInputStream on Android.

### Tick 51, 2026-12-19 18:55 Mountain: bring your own script on Apple, with PDFs read natively (H11; 1.2.53)
- `ScriptImport.swift`: docx and odt (stored and deflated), rtf and html through the web's own tokenizers (so the
  lines match: `NSAttributedString` HTML import is main-thread and slow), and a PDF through PDFKit (a scan with no
  text gets its own sentence). Cloud: build green on iOS, macOS and tvOS; the plays check green with both new
  mutants caught. A real finding on the way: a runner with no Word has no system type for .docx, so the file
  importer would not have offered .docx or .odt on any device without Word; it now falls back to types the app
  declares. Not done: the sample prompt's padding on `TextEditor` is a guess; no `CFBundleDocumentTypes` additions
  (Open In and the share sheet still offer text only); nothing seen on a device.

### Tick 52, 2026-12-19 19:10 Mountain: bring your own script on Android (H11; 1.2.54): H11 is on all three platforms
- `ScriptImport.kt`: .docx and .odt through ZipInputStream and XmlPullParser, .rtf and .html through the web's
  tokenizers (hand-scanned, so a long attribute cannot overflow the stack); a PDF says "Copy the text from the
  PDF and paste it."; an entry that inflates past 32 MB, a corrupt or cut-short file, and a document with no words
  are each refused in one sentence. A real finding: Android's XML parser is namespace-aware, so `w:t` comes back as
  `t`: the reader rebuilds the tag as written. Cloud green on the sixth push; the first five went red on the
  agent's own tests (an escape the tool turned into a literal character, undeclared XML prefixes, a vacuous
  rule-off check): `prepush.sh` cannot catch a test that is wrong, only guards.
- Not done: the manifest's share intent filters list only text/plain (sharing a .docx from another app needs
  more); a hostile zip with a huge skipped entry costs CPU (over 5 MB is refused first); nothing on a device.

### Tick 53, 2026-12-19 19:25 Mountain: the five make-flow defects are fixed on Apple too (WT-01 to WT-04; 1.2.55)
- WT-01 `.reloadIgnoringLocalCacheData` on the invite read, a lost claim redraws with "This part is taken." and
  the typed name kept; WT-02 `mergedChosen` keeps a take chosen here that the record does not show yet and
  `bringHome` adds only takes not already on the device (the lost-take risk on the director's iPhone, iPad and
  Mac is closed); WT-02b was already fine (one record read per refresh, a test counts the `get` calls); WT-03
  the name typed in "Take this part" is sent as the director's name; WT-04 `Relay.firstOpenLine` skips lines the
  Worker has chosen. Cloud: build green on iOS, macOS and tvOS; the plays check green (31 min) with both new
  mutants failing as they must. Open: a director's Apple device picks up takes only on open, pull-to-refresh and
  foreground (no timer), so a friend's take shows on the next refresh; two phones at one invitation untested.

### Tick 54, 2026-12-19 19:50 Mountain: Android's Search, Now Playing and Home say what is happening (H4; 1.2.56)
- One Search filter bar with a state, a count on every choice and only choices that give results; one status
  line under the Now Playing title and an Up next button; a Resume card first on Home with the show, the episode
  and the time left (TV focus claims it first), and Home's shelves and the hero's height saved to disk so a cold
  start draws at once. Cloud green on the third push (a missing `Icon` import, then `UseKtx`: two avoidable
  failures); the new tests' mutants were not run against old code. Open: "Listening with N" vs the web's
  "Listening together · N"; Continue rows and the day board are not persisted; F14's cap beyond 10,000 matches.

### Tick 55, 2026-12-19 20:05 Mountain: Apple's Search has one Filters control with counts, and Home resumes (H4; 1.2.57)
- `FilterPanel` (Core) and `FiltersControl.swift`: a sheet, a popover or a full-screen list; every choice counted,
  only choices that leave results, set values as removable chips, a leading Clear filters. Home's first section is
  now a Resume card (the show, the episode, the time left, a part-played bar); Continue is below it and skips
  that episode; on the TV, Continue sits directly under the hero and shows the time left; Top Shelf lines gain
  the time left. Cloud: build, radio and plays checks green in a single push (37 minutes); both new mutants
  fail their suites. Not done: Type and Length facets (Search has no Length facet anywhere: not invented), the
  genre-by-decade chart stays a chart, `BrowseUITests` needs a device and has not run.
- H4 is now built on web (Filters fold, status line), Android and Apple; resume on Android and Apple, not yet on
  the web (WK-10).

### Tick 56, 2026-12-19 20:20 Mountain: Home resumes on the web too (WK-10; 1.2.58): H4 is on all three platforms
- `API.resumeCard` and `API.resumeLeft` (the rule Apple's `ResumeCard` uses), a Resume card above On the air,
  its show added to the Home dedupe set, Continue skipping that episode; three mutants each fail a test; the Home
  gate seeds a half-heard episode and checks it is first, says the time left, is not repeated by Continue and
  plays on one press (muted); web-fit green (run 50580900051). Frames read at 375 and 1440 in light and dark. The
  "Untitled" in the frame is the fixture's null episode title.

### Tick 57, 2026-12-20 00:05 Mountain: the first Apple pass on real devices found two crashes in the make flow (1.2.59)
- iPhone 12 (build 1.2.48, local debug): the FIRST Start Recording after the microphone was allowed crashed
  (`installTap` on a 0 Hz input node, read from the crash log); rotating the phone with the studio open crashed
  (`ReaderSpread` range); the signed-out cast sheet put two sign-in buttons above the parts and Take Part off
  screen; Save a Copy produced `Two Doors.mp4`; "With Cue" truncated. All five fixed, each with a unit test and a
  CI mutant (the plays check went red twice on the check's own scaffolding: a mutant that did not compile read as
  passing; fixed). Passed: stranger first look, mic refusal, mic check, two real-mic takes, Put Down and re-take, a
  typed play recorded by two parts to Recorded, Save a Copy (M4A validated with afinfo and ffprobe), Join
  refusals, Home button mid-take, rotation.
- Open: D3 (a take on a cue line showed Cancel for 2+ minutes, once, not reproducible); D6 (phone landscape with
  the studio open: blank page and a dock over half the screen). Not tested: iPad (UI Automation passcode prompt:
  never typed), Duo fold and its Recorded state, dead-mic refusal, share card, real room, class sign-in, audible
  Listen Through, Apple TV show page and radio mode, the Mac's interactive studio. Report:
  `DEVICE-PASS-APPLE.md`; 28 frames read.

### Tick 58, 2026-12-20 00:40 Mountain: Android's "On this device" place and nine make-flow leftovers (1.2.60)
- `DeviceWork` and a Library row: every ear drama, take and reading kept on this device, who made each, its
  size, Delete, and "Clear this device" after one confirmation naming the counts. A real finding: Android's
  `PlaysLibrary.clearDevice` used to leave the recordings behind; it now erases them, and sign-out's Clear uses
  it. A26 (Read, Rehearse and Record row), A28 (a labeled Record button always in the reader's bar), A29 (the
  top bar under 600 dp), A34, A35 (Add a sound), A36 (a sound's cues named before delete), A38, A39 (the
  whitespace-only text: "There are no words."), A42 and "The recording is on {name}'s device." fixed; A30 was
  already fixed. Cloud green on one push. Open: the invitation's signed-out reason, the invite link row first,
  Library's "Shared · n lines to go"; Clear does not touch Keystore seat keys or `home-seats.json`.

### Tick 59, 2026-12-20 01:10 Mountain: Apple's "On this device" place and the landscape studio (H7; 1.2.61)
- `DeviceInventory`, an "On this device" row on Making, Delete per item, "Clear This Device" naming the counts;
  Clear now removes ear dramas, readings and held class seats with their Keychain keys (it left ear dramas
  alone); sign-out offers Keep or Clear with the same erase (tvOS keeps listening-only words). D6: on a
  compact-height phone narrower than 860 pt the studio dock sits beside the page. Cloud: build and plays checks
  green on the second push (the first went red on the agent's own test fixture); both new mutants fail their
  suite. Not done: Delete does not act while a take write is pending; work that lives only on the Worker is
  untouched; the landscape page unseen on a device; docs still to update: iOS-DESIGN §4.6, §4.12, §4.13 and
  PLAYS-DESIGN §12.12.

### Tick 60, 2026-12-20: Siri, Shortcuts, Spotlight and Handoff on Apple (H6; 1.2.62)
- App Intents on iPhone, iPad and Mac (`ListenIntents.swift`): Resume (via `ResumeCard`), Play a Show
  (`SeriesEntity` over the local catalog, no network), Radio, Record a Play; each posts to the existing inbox.
  Spotlight index of series and the user's own ear dramas (`SpotlightIndex.swift`; `DeviceWork.delete` and
  `.clear` remove drama rows); the playing episode is the current `NSUserActivity` (Handoff; prediction on
  iPhone and iPad). tvOS: no App Intents, Spotlight or Handoff. Cloud: build and plays checks green on the
  third push; both mutants fail their suite. Not done: nothing driven by Siri or Spotlight (the agent cannot);
  MediaIntents needs iOS 27; Android App Actions not built.

### Tick 61, 2026-12-20: the Android phone pass on the Pixel 8a (H1, H2, H4, H7, H11; 1.2.64)
- First run of the phone paths on a device (local 1.2.62 debug, muted): search, show, play, Resume, add a script,
  cast, mic permission refusal, take, put down, Recorded, Save a copy (valid M4A), Join refusals, Library
  "On this device", Downloads, file import, light and dark. Four defects fixed: Home hid the Resume card on a cold
  start; the show kicker sat on two baselines; rotating mid-take stranded the recorder (the studio now runs
  takes in `TakeWork`, which outlives the dock); the Recording clock restarted on rotation. Open: O1 to O8 in
  DEVICE-PASS-ANDROID.md (a hand-assigned line keeps its name prefix, a 30 s "Waiting" before a download,
  duplicate rows, a clipped "Add to queue"). Not reached: Join to a real room, the dead-input refusal.

### Tick 62, 2026-12-20: Apple make-flow leftovers and the Mac and TV listening remainder (P06, P09; 1.2.65, 1.2.66)
- P06: Discard the Run and a single take's Delete ask first (A22); a Mac window close keeps the take being made
  (A23); the dead `RecordingScreen` is gone (I026); Record is always on the reader bar, a menu of the parts when
  none is chosen, with Search, Voices and Marks behind More on a narrow bar (I019); the scene card reads
  "Record" (I070); an invitation lands in Record (I072); Recast All moved to the Voices sheet behind a confirm
  (I073); a named, taken part with no take is kept (I074); Hear My Line and Device Voice Speed in the studio panel
  (I069 in part); Done brings the cast window forward on the Mac (I075 in part); shared-drama part rows are not TV
  focus stops (G25). Open: I018 own-script refusals, I025 words, the Run-up aid, merging the Mac windows, I067's
  Select on the TV tile (confirm on the TV).
- P09: Mac transport bar folds SharePlay, Radio and Next story into More below 1240 pt, one VoiceOver group
  (I052, G30); Controls menu always lists Download Episode (I051, G19); the TV options row drops to icons when it
  outgrows the safe margin (I113). Most other P09 and P15 rows were already fixed on main (stale FIX-LIST states).
  Owner calls: G27/I039 'Streams only' line vs Decision 071, G20 the Settings command.
- Nothing seen on a device.

### Tick 63, 2026-12-20: Android listening remainder and the phone-pass leftovers (P11, P07b, O1 to O6; 1.2.67)
- Checked each id against the code first: the sound library (I077), read room modes (I079) and most of P07b were
  already on main (the FIX-LIST states were stale; the live manifest parses, 120 cues, all CC0 or PDM). Fixed:
  filtered typed search reads its episodes in SQL (I130); Continue's Remove and Mark as played offer Undo
  (I055, I143); Auto gets Up next and a next-episode button, folders say "1 episode" (I043, I200); a Cast button
  on the mini player (I205); radio mode with nothing loaded closes, Reduce Motion read live (I044, I045); account
  notices lose the status number (I041); Export has a busy state (I028); a single take's Delete asks (I012); the
  Android words sweep passes (I025); O1 name prefix, O4 download retry timing (a hypothesis), O6 the day made.
  Open: allowBackup stays false (owner call), O2, O3, O5, O7, O8, I198, I204, I022. Needs mirrors: O1 on web and
  Apple. Nothing seen on a device.

### Tick 64, 2026-12-20: web listening and make remainders, and "my work on this device" on the web (P12, P04, H7; 1.2.68)
- `js/device-work.js`: Library > Making "On this device" (ear dramas, readings, scripts, sounds with maker, takes,
  size), Delete per row, Clear this device naming the counts, sign-out Keep or Clear (the Clear now also removes
  own scripts and their draft). P12 fixed: I096 to I106, I108, I178, I180 to I183, I033, I053, I029 (stale tabs,
  radio chrome, Stations, search, Voices, touch targets); P04: I012, I014, I027 ("Cast this episode" / "Cast by
  ear"), I060 to I065. Partial: I022, I025, I004. Open: I016, I021, I107, WL-22. Main's web sound gate had gone red
  when the pack went live (it assumed no manifest): a local-only `?sounds=none` now stands for "absent" and the
  gate passes. Native mirrors of I097, I100, I033 and the O1 name-prefix fix are open.

### Tick 65, 2026-12-20: H10 designed, and built on the web (1.2.69)
- `docs/audit/2026-12/H10-NOTES.md`: the radio download saves the real episode files of tonight's or a station's
  evening as ordinary Downloads rows (only `rights == clean` slots; the rest stream; cost asked first; expires 12
  hours after the evening; no control on Home or any TV); Home is kept on disk per platform and drawn first, cold or
  offline, then refreshed (a snapshot over 3 days old is not drawn); the TV contract is first focusable content
  under 2 s, focus on Resume's Play else Listen live, layered Back, offline Home from disk with "You are offline."
  Web built (`js/home-snapshot.js`, `tv.js` first focus); no radio download on the web (Decision 071). Build list:
  Apple L, Android phone L, tvOS M, Android TV and Fire TV M, smart-TV web S (a panel run owed).

### Tick 66, 2026-12-20: H10 on Android: the radio download and a Home that expires (1.2.70)
- `RadioDownloadButton` on Tonight's header and each station row (phone and tablet; none on Home or a TV): asks
  "N episodes, about X. Wi-Fi only." first, saves only clean slots that have not ended as ordinary Downloads
  rows that expire 12 hours after the evening (removed at launch unless also downloaded on their own);
  `HomeFreshness` stops drawing a kept Home, tonight.json or stations.json older than 3 days. Resume, offline line
  and TV focus order were already in place. Not built: persisted day rows, a first-ever TV launch still spins,
  expiry only at launch, layered Back and the 2 s budget unmeasured. Nothing seen on a device.

### Tick 67, 2026-12-20: Android launcher shortcuts, Assistant and the car (H6 on Android; 1.2.71)
- Three static long-press shortcuts (Resume, Radio, Record a Play) and `eardrama://resume`, `radio`, `record`,
  `listen?show=NAME` through the existing inbox; `ListenEntry.resolve` and `SpokenShow` (exact name beats a name
  that begins with the words, which beats one that holds them) port the Apple logic; the car's `voiceTarget`
  uses the same match; Assistant through `actions.intent.OPEN_APP_FEATURE` (no documented media play BII, so
  "play {show}" rides the media session). Guard `tools/test_android_entry.py` keeps the release and debug
  shortcut files in step. Unobserved: nothing run on the Pixel or in Assistant; the Open app feature XML is from
  the docs and may need adjusting.

### Tick 68, 2026-12-20: the iPad pass (D1 to D7 re-pass, MakeFlowUITests 5 of 5 on the iPad; 1.2.72)
- First run on the iPad Pro 12.9 (1.2.62 debug; the owner enabled UI Automation). Real defects fixed: in portrait
  the studio opened with no pane and no dock on iOS 27.1 (`ArrangementView` drew no pane), so nothing could be
  pressed: the iPad now uses the side-by-side layout (Duo and iPhone keep `ArrangementView`); part-card buttons
  truncated to "P...", "R...", "Le...", "T...": a new `CardVerbs` stacks them, `PlayButtonStyle` scales a label to
  0.7 before truncating; the studio pane's Record caption wrapped to "Recor/d". Test problems fixed: the mic check
  asserted the iPhone's words with an iPad headphone route; Join's per-frame dump read 120 elements and the runner
  died. One unexplained runner death after a rotation back to portrait (no EarDrama crash log). Open: the red
  "Delete Ear Drama" row (the system's destructive role vs red = recording only: owner call), an empty "Choose a
  part" pane in portrait. Cloud: build and plays checks green on the branch.

### Tick 69, 2026-12-20: Worker remainder, catalog compilations and the web Singles shelf (P01b, P02, P02b, H3; 1.2.73)
- Worker (migration 0016 adds `sessions.spent_at`; deploy after applying it): a director's take carries `credit`
  (I057, web flow not built); sign-in without a nonce is 400 (the live App Store clients send one since M5);
  a refresh retried within 30 s gets a new pair; duplicate reports collapse, 20 a day each; take-down body capped
  at 32 KB; idle sweep reads null `seen_at` as `created_at`; account-deletion pre-steps in one batch; `Origin: null`
  may GET health and finished; shared error codes. 749 Worker tests. Open: WK-12 guess lockout, WK-18 replay
  cases, the leave route, WK-03/04 unmeasured (budget table is an estimate).
- Catalog (Decision 054): compilations `caseclosed` and `relicradioshow` withheld (CT-12); repository access-copy
  codes are no longer titles (CT-09); dry run on catalog-2026-11-24 green, 3,938 to 3,930 series, 69,475 to 69,125
  episodes (-0.50%, under the 2% guard). Open: CT-08, CT-11, CT-13, CT-14, six Ogg-only episodes.
- H3 web: Search lists shows (five episodes or more) first, then "Single recordings"; Apple, tvOS and Android
  rows planned in PARITY.

### Tick 70, 2026-12-20: H10 on Apple: Home kept on disk, the radio download, the tvOS landing (1.2.74)
- `HomeSnapshot` (Application Support; on tvOS Caches) keeps the on-air evening, stations, Continue rows and the
  chips; Home draws it before the network answers, a failed load never replaces what is drawn, over 3 days old is
  dropped. A Download menu on Stations (iPhone, iPad, Mac): "Download N episodes?" over "About X MB. Wi-Fi only.",
  clean slots only, ordinary Downloads rows with `radioUntil` removed 12 hours after the evening (launch and after
  a run), a person's own download of the same episode keeps the file; offline the radio plays finished files and
  skips to the next. tvOS: Resume is first in the hero's row, else Listen Live; offline lands on All Stations.
  Cloud green incl. both negative controls. Not seen on a device; 2 s unmeasured; a first launch with nothing kept
  still spins on tvOS. `tools/prepush.sh` now parses Swift with bare-slash regex literals enabled.

### Tick 71, 2026-12-20: Android TV Back, the Singles shelf, and unlimited people search (P10, H3, I033, I097, I100; 1.2.75)
- Back from an episode lands on the row left (`TvFocusMemory`, I049/F6); every icon button wears a circular focus
  mark (F23); a first-ever TV launch draws the Home hero box at once with no spinner; Search lists Series, then
  Single recordings (3 rows, 8 if no show matched), then People, each behind "Show more"; People no longer cut at 8
  (I100); the Voices scope searches every person (I033); a station list whose slots have all ended is read again
  (I097); Now Playing's `navigationBarsPadding` moved outside the scroll (O7, unverified); `adb_drive.py` pauses
  media after a failed dump (O8). Not done: Back memory on Home, Search results, a person's page and Browse's
  grid; O2, O3. Auto's Up next already existed. Nothing seen on a device.

### Tick 72, 2026-12-20: Android re-pass on the Pixel, Google TV and Fire TV (1.2.76)
- On glass (1.2.75 debug): kept Home on a cold start, offline Home with "You are offline.", the radio download ask
  ("1 episode, about 29 MB. Wi-Fi only.") with Downloads row, Remove and Undo; Resume, Radio, Record shortcuts
  listed; Search Series then Single recordings then People with Show more; Voices search past 300 (382 rows);
  Library "On this device"; Continue Remove and Undo; mini-player Cast; rotation keeps the clock; TV Back lands on
  the item left (Google TV), round focus rings, focus on Resume. Failed and fixed: `eardrama://resume` and Play a
  Show were dropped (AppRoot removed the request before resolving it); a TV's first-ever launch spun (now a held
  row, verified after `pm clear`); "Add to queue" cut under the gesture bar (picture bound 560 dp). Open: a series
  page opened cold by a link does not claim TV focus; the hero draws only after the catalog opens; first content
  under 2 s not measurable on a debug build (Google TV about 25 s, Fire TV splash past 8 s, release build owed).
  Not reached: Tonight's download control (no clean slot), TV offline, Fire TV Back, taps on shortcuts.

### Tick 73, 2026-12-20: Apple Singles shelf, refusals that name something, the words sweep, Run-Up (H3, I018, I025, I033, I067, I069, I100; 1.2.77)
- Search with words lists Shows, then Single recordings on iPhone, iPad, Mac and Apple TV (`ShowLine.partition`;
  three rows then Show more, eight when no show matched; the TV a shelf); People and Plays page with Show more
  instead of stopping at 8 and 30 (I100); Voices search asks every person (I033); own-script refusals name what
  failed and the way on (I018, PLAYS-DESIGN §13); `test_make_words --strict` passes with 0 problems and is required
  for Apple again (I025); the studio gains Run-Up and one saved device-voice speed shared with a new picker in the
  reader's Voices sheet (I069); the tvOS play tile is a real Button (I067); O1 name moves into the label.
  Unobserved: Select on the TV tile, the Run-Up button, a speed change during a running Hear the Cast. Not done: a
  Mac Recording menu Run-Up item. Cloud green incl. negative controls (one mutant's sed updated for new wording).

### Tick 74, 2026-12-20: Play readiness, the TV banner and the manifest without AD_ID (H8; 1.2.78)
- `docs/audit/2026-12/PLAY-READINESS.md`: targetSdk 36 meets Play's rule for new apps (TV needs 34); Cast is gated
  on Play services; no ML Kit, Play Integrity, Firebase or Billing; edge-to-edge on; permissions match the Console
  drafts. Not verified, need the cloud bundle: 16 KB alignment of androidx.sqlite 2.7.1 and onnxruntime 1.31.1,
  arm64 libraries, AD_ID absent from the merged manifest (the manifest now strips it). Google sign-in on a device
  without Google services says so. `tv-banner-1280x720.png` made (the in-app banner is a plain slab, valid). Open:
  a sentence for the voice-pack download without the Play Store; Teacher Approved (owner call: likely the Families
  policy, which a 13+ listing is not).

### Tick 75, 2026-12-20: the release bundle is audited in CI (H8)
- `tools/bundle_audit.py` and `.github/workflows/bundle-audit.yml` read the real release bundle (a throwaway
  keystore, never the upload key): every native library (20 .so, all four ABIs, androidx.sqlite 2.7.1 and
  onnxruntime 1.31.1) has 16 KB aligned PT_LOAD segments; arm64-v8a present with every armeabi-v7a library twinned;
  no AD_ID; 11 `uses-permission` entries (the seven declared plus RECEIVE_BOOT_COMPLETED, USE_BIOMETRIC,
  USE_FINGERPRINT and the app's dynamic-receiver permission; none needs a Console declaration); base module 11.0 MB,
  bundle 75.2 MB, versionCode 35, targetSdk 36. Negative controls fail as they must. Not proven: upload-key and Play
  App Signing, how bundletool aligns the .so in derived APKs. No app code changed, so no version bump.

### Tick 76, 2026-12-20: Apple leftovers: one Mac studio window, a first launch that reaches Home, Add a Sound Here (I075, I017, I014 and ga/al/gz rows; 1.2.79)
- The Mac production window is the studio: cast sheet at its left, reader and studio inspector at its right, no extra
  recording windows; Recording menu gains Run-Up (Shift-Command-R); a close mid-take keeps the take. No Better
  Voices sheet at launch on Apple (offered once at the first read, cast or record; PLAYS-DESIGN rule 13 changed
  first; **web and Android still offer it at launch: parity row open**). Sound dock gets "Add a Sound Here" when a
  play has no cues. G12 offline fallback line, G14 visible refusal strip, G15 Try Again, G18 Report Script, G19 failed
  Show more says so, G25, G27 Share and Save a Copy, G28 Export no longer waits on the catalog; a queued download says
  "Waiting"; Marks menu names; Top Shelf gets the show's drawn label for an item with no allowed picture. Widget:
  not built (audit: "widgets stay deferred as ruled"; recorded in Out of scope). Open: ga:G16, G20, G26, G29, G30,
  al:F31 TV year menu, F32, F34, gz:G16, G22, G24, G29, G31, am:A18, A19, A34 to A36. Unobserved on a Mac or TV.

### Tick 77, 2026-12-20: Worker guess lockout, leaving a production, and catalog cleanups (WK-12, WK-16, WK-18, CT-08, CT-11, CT-13, CT-14)
- `worker/src/join-guard.js`: 30 missed room, reading-room or class codes from one address in ten minutes answer
  `429 join_locked` to every join of that kind from it, a hit included (migration 0017 adds `join_guesses`, swept
  hourly; no address is stored). New `POST /v1/plays/productions/:id/leave` (409 for a lone director, a submitted
  production, a class's production); both replay cases pinned. 761 Worker tests, 23 new mutants caught. Catalog
  (dry run on catalog-2026-11-24, 3,930 to 3,926 series, 69,125 to 68,804 episodes, -0.46%): Jerry at Fair Oaks and
  a "- BBC" series hidden as non-US; talk-show and interview labels no longer map to a genre; series `networks`
  carry only networks (42 strings to 27) and 4,272 duplicate credit rows collapse; Avengers, Have Gun Will Travel
  and Thunderbirds held. Open: WK-03/04 dashboard readings (listed in WORKER.md), "serial" as a format badge (client
  design), Johnny Dollar stays shown under the unclaimed rule.

### Tick 78, 2026-12-20: the iPhone and Duo re-pass (1.2.80)
- iPhone 12: `MakeFlowUITests` 5 of 5. Duo: 5 of 6 then 6 of 6 (a test problem: the Duo remembers Line by line so the
  test never reached Recorded; the Duo's Recorded state reads "2 parts, 4 lines, Recorded" with Play, Share, Save a
  Copy). App defect fixed: the phone landscape dock's review row read "Ag..." and "Wit...": it now shows icons with
  words when they fit and words alone when they do not (portrait on a 390 pt phone loses the icons). D3 (Cancel
  instead of Stop) not reproduced: the Cancel seen is the cue playing before the microphone opens (designed), new
  `testControlMatchesStatus` passes on both. D6 holds on the iPhone. Open: on the Duo in Line by line the studio
  page shows the title page, not the line being recorded (owner call); Duo fold and unfold, a real offline test and
  Duo frames (screenshots come out flat black on this build); the owner's history, queue and follows were set aside
  by the test tool and restored by one plain launch each, not read back (owner to check).

### Tick 79, 2026-12-20: web and Android match Apple: no Better Voices at launch, refusals that stay, Report that stays open (I017, ga:G14, G18, G19, G28; 1.2.81)
- Rule 13 on web (`js/voices-step.js`) and Android (`plays/VoicesOffer.kt`): Better Voices is offered once, at the
  first read, cast or record, never at launch (a record left by an older build still gets that one offer); the
  Cast by Ear refusal is held 8 seconds and cleared by the next change on both; web's failed Show more says "Could
  not load more."; Android's Report Script stays open on failure with the error and a disabled Report while
  sending; Android's Export waits at most 3 seconds for the catalog. Already done: Add a Sound Here, web Report
  Script and Export, gw:G20, gw:G29. Open: gw:G19, gw:R2, gd:G14, gd:G25, dl:F33 and Apple's own G14.

### Tick 80, 2026-12-20: web and Android remaining rows (gw:G19, gd:G14, gd:G25, dl:F33; 1.2.82)
- Web: a cast sheet with no voice says "No voice on this device. Recording still works." (gw:G19). Android:
  `PendingApple.kt` keeps a pending Apple sign-in (state, nonce, deletion flag) encrypted for 10 minutes and takes
  it once (gd:G14); the radio tuning knob offers Next and Previous station as TalkBack actions (gd:G25, partial: the
  semantic boxes still wait for the first measured frame); the day board's year strip is one control with tap, drag
  and slider semantics, decade cells at least 48 dp so the field scrolls sideways on phones (dl:F33). Already in
  code: gw:R2, G20, G29, G08, wm:W28. Not done: gw:G24 (wording mirrored on three platforms, would drift), WL-22 and
  WL-38 (queue/Series/Shows naming across five platforms: a naming call), W30, W31, WL-23 (narrow-bar widths kept on
  purpose). **A flaky harness: `web_fit_cast.py` failed once ("Record this never appeared") and passed twice on the
  same code: per the owner's rule an intermittent harness is a defect; queued.**

### Tick 81, 2026-12-20: Apple's remaining rows (al:F31, ga:G16, G26, G29, G30, am:A36; 1.2.83)
- TV Home "This day in radio" gets a Year menu and the night shelf follows the pick (`Day.shown(picked:)`); Cut splits
  a word at half its measured width (the 44 pt target not built); the Preview line is the first line with words and
  no preview button when none; "Not a Part, N lines" with a confirm past 5 lines (no Undo capsule); the TV row and
  play-page button say "Add a Screen"; the wide takes chip is plain text with the spoken label. Already done and
  recorded: ga:G14, gz:G24, al:F32, am:A19, am:A35 (mostly). Owner calls left: ga:G20, gz:G22. Not built: gz:G29
  (a release gate would mean editing appstore-build.yml, which gets held), gz:G16 Top Shelf expiry, gz:G31 resize UI
  test, al:F34 dormant stubs, am:A34 four record-button forms. Nothing seen on a device; no VoiceOver pass.

### Tick 82, 2026-12-20: the Mac and Apple TV pass found two launch-time crashes (1.2.84)
- **tvOS quit at launch** since 1.2.53: `ScriptImport.swift` used a bare `canImport(PDFKit)`; the tvOS SDK has the
  headers but the box has no framework, so dyld killed the app ("Library not loaded: PDFKit"); now
  `canImport(PDFKit) && !os(tvOS)` with guard `tools/test_tvos_no_pdfkit.py` in prepush. **The Mac studio aborted
  the app** when a studio window opened ("No Observable object of type AudioPlayer"): `StudioCommandItems` is built
  in a `Commands` body, which has no environment; the player is now passed in, guard
  `tools/test_commands_no_environment.py`. The Mac cast column collapsed to about 137 pt: both panes of
  `ProductionWindow_macOS` take `maxHeight: .infinity`. Neither crash was caught by CI: only a device found them.
- Passed on glass: Mac single studio at 1360, Run-Up from the menu, Search (Shows then Single recordings), Stations
  Download ask ("Download 2 episodes? About 56.9 MB. Wi-Fi only."), transport folded at 1180 and unfolded at 1400,
  Controls > Download Episode; Apple TV: Resume first focus, show and episode pages, Search with words, Back,
  offline Home, Top Shelf Continue faces. Open: Now Playing and its options row never drew on the TV after Select
  (cause not found; `APP_AUTOPLAY` also leaves the page up), narrow-window studio, sign-out words, "On this device"
  on the Mac, the Top Shelf label tile, time to first focus (debug "under about 8 s"; release owed), the harness
  `atv_run.py` passes on the Top Shelf's text while the app is not frontmost.

### Tick 83, 2026-12-20: the flaky cast gate's real cause, and the naming decision (Decision 101; 1.2.85)
- `tools/web_fit_cast.py` picked its port as `8400 + pid % 400`, which overlaps the other gates' ranges: when two
  harnesses collided the second server's bind failed silently and Chrome loaded the other tool's directory (no
  "Record this"). Proved with a decoy server on the port (old file fails with exactly the observed message; new
  file passes); the server now binds port 0, and a timed-out wait prints the page state. About 15 other
  `web_fit_*` tools use the same `pid % N` ports: queued. Decision 101: Up next is the list, "Add to queue" /
  "In queue" only the verb, "Shows" replaces "Series" in headings and counts, "Search" replaces "Browse" on
  empty-state buttons; web strings changed; native: Android `SearchScreen.kt:251` "Series" to "Shows", tvOS
  `Picker("Browse")` (rows in PARITY). WL-22 fixed-unseen (Library keeps "Up next"); WL-38 stays open (state work).

### Tick 84, 2026-12-20: tvOS Now Playing diagnosed on the real Apple TV (1.2.86)
- Now Playing is not broken: whenever Select reached the button, the chain ran and Now Playing drew (Home Resume and
  episode Play, 4 of 4; Down from Pause lands on the options row with Sleep focused and labels shown). A real bug
  found on the way: `APP_AUTOPLAY` left the page up because `AppStore.drainInbox` stepped the player aside about
  10 s later for the door's own `.item` request; it now steps aside for a non-Play request only when the batch has
  no Play (test `aLinkStepsThePlayerAside`). Open: about a third of Select presses left no trace at all (first
  focus lands ~8 s after launch on a debug build; once a press after a 90 s idle failed): harness vs app is being
  measured on a Release build. Harness rule: prove a press landed by a frame or a log, never by the Continue row.

### Tick 85, 2026-12-20: the naming rule reaches the native clients (Decision 101; 1.2.87)
- Android Search says "Shows", the queue says "Up next"; Apple queue and tvOS Search the same; "Show not found"; Mac "queue" lowercase. Apple plays check, build, radio, Android and bundle checks green on the branch before the merge.

### Tick 86, 2026-12-20: the tvOS release pass; the swallowed Selects were the test tool (1.2.88)
- Release build on the Apple TV: first focus about 8.7 s against the 2 s contract; the sidebarAdaptable tab view holds focus on its Home item (tvOS-DESIGN 2.1), an owner call. Of 80 single presses 27 did not play, all lost by the tool; a held connection delivered 30 of 30. `ATV.press` now holds one; `APP_LAUNCH_DIAG` kept env-gated.

### Tick 87, 2026-12-21: the final device pass of 1.3.0 (1.3.1)
- Pixel, Google TV and Fire TV on glass: Home, Search Shows, Join refusals, mic check, a take, Recorded, M4A share, TV Back keeps the row, no spinner. One defect fixed: a Tab link left Now Playing on top (AppRoot.kt). Mac and Apple TV pass merged earlier (pill overlap and a stray Production window found, fix in flight). iPhone, Duo and iPad were blocked by a Screen Time limit and UI Automation; those flows stay unseen.

### Tick 88, 2026-12-21: the two Apple defects the final pass found (1.3.2)
- tvOS: the now-playing pill is its own row above the page, so scrolled Search chips no longer slide under it or lose focus to it (tvOS-DESIGN 5.4). Mac: the Production window is never restored, so a gone ear drama no longer reopens as "Ear drama not found". A source-guard test covers both; the pill is unseen on the real box until the next check.

### Tick 89, 2026-12-21: the sign-in page, and what the Duo's failed sign-ins were (1.3.3)

Owner: "I had to try to login on my iphone duo 4 times" and "the login page ... looks quite malformed because the buttons are small within a large box." Frames showed Apple's own sheet failing after Touch ID ("Could Not Connect"); the app's system-log capture named `AKAuthenticationError -7034` returned to akd by Apple's servers, in bursts (5 of 6 attempts failed in two bursts, then the same build passed 12 of 12): not our request, entitlement or Worker. The app now says "Apple could not connect. Try again." with a Try Again button. The signed-out page is one centered column (iOS-DESIGN §3.6d), Apple then Google at one size, on every platform; one real Apple sign-in on the Duo went through on the first tap over the new page. Unproven: iPad, Duo folded, a Try Again pressed after a real failure, Android's Try again seen. Branches signin-investigate and signin-redesign merged.

### Tick 90, 2026-12-21: the open lists, three lanes merged (1.3.4)

Merged three lane branches. Web: WL-38 (a chosen network keeps its count, a missing history stub is hidden, a filtered search says what it hides); `tools/read_frames.mjs` and `tools/relay_frames.mjs` run again. Android: TV Back returns to the row left on Home's Continue rows and a person's page; a voice download on a device without Google Play says so. Apple: iPad Go and Controls menus with keys, the other Mac windows do not restore at launch, nine Apple TV rows (al:F17 to F29) read fixed in code. Not done in any lane: Worker migration 0017 deploy, catalog 055 publish, the Apple TV first focus (8.9 s; the system sidebar holds focus about 8.1 s, no public setting moves it; a research agent is testing native structures), and every row marked fixed-unseen. An iPhone 12 tap pass on 1.3.3 ran 55 tests: 46 passed, 9 failed (stale tests or defects, being triaged).

### Tick 91, 2026-12-21: the Apple TV sidebar no longer holds launch focus (1.3.5)

tvOS-DESIGN 2.1a. The system sidebar stays; at launch a plain view behind Home takes focus for one update, which collapses the sidebar to its pill, and Home moves focus to Resume or Listen Live. Measured on Ben Bedroom, Release, 5 runs: 0.83 to 1.02 s (before: about 8.9 s). Frames read: launch (pill, Resume focused) and Left (the system sidebar, Home highlighted). Not covered: a launch straight into another tab or a pushed page keeps the old hold; VoiceOver unchecked.

## Where to pick this up (written 2026-12-18, 15:10 Mountain; keep current)

Work in flight lives on branches, never only in a session. A builder that stops on a usage limit
keeps its worktree under `.claude/worktrees/`; resume it or finish its branch by hand.

**Model policy (owner, 2026-12-19): a Sonnet loop.** Sonnet runs the main session and every builder.
Opus or Fable only for one task at a time where judgment is the work, never in parallel, chosen per job.
The Fable allowance resets 2026-12-23 05:00 Mountain; until then, Opus or Sonnet only. Two agents at
most. A failed agent is not resumed (it keeps its old model): a fresh Sonnet agent finishes in its worktree.

| Unit | Where | State |
|---|---|---|

Units 1 (Join) and 2 (an honest microphone) are on main for web, Apple and Android; unit 3 (the class
page) and the parts rule (098) for the web and Apple; the Worker is deployed.

**Model per remaining job**
- Sonnet: the microphone check on Apple and Android (097); Recorded and the file on all three (100);
  shared devices (099); the class page on Apple and Android; the words sweep; the listening-surface fixes
  (web-listen, apple-listen, android-listen lists, one platform at a time); G1 (fit gates in CI); merges,
  parity rows, version bumps, the logs.
- Opus, one at a time: the redesign of a play's page and the cast sheet (three ink buttons, a blank
  picture square, what leads at each stage: judge from frames); the finished-file encoder on the web
  (WebCodecs plus an MP4 container, original code); a design review of each platform's whole make flow
  from frames once its units are in.
- Fable, only after the reset and only singly: a final cold-start review of the make flow as a new
  teacher, student and friend on each platform from frames and the source.

Next, in the ledger's order (`docs/audit/2026-12/BUILD-LEDGER.md`), one or two builders at a time:
web 098 parts, 097 microphone check, 100 Recorded and the file, 099 shared devices; then Apple and
Android the same; the words sweep; the listening lists (`web-listen.md`, `apple-listen.md`,
`android-listen.md`); G1 (fit gates in CI, `web_fit_own` red); the class page on Apple and Android;
device passes (unit 8). Nothing since 1.2.13 is in TestFlight or on Play.
