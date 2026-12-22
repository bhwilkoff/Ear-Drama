# Android device pass, 2026-12-19 (audit A09)

The make-an-ear-drama flow had never run on a device. This pass drove the app on every Android
device on the bench. **The Pixel 8a sat behind its secure lock screen for the whole pass and nobody
was there to open it, so personas 1 to 4 and 6 (all phone work, including the microphone) did not
run.** The Google TV and the Fire TV did, and found two real defects, fixed below.

## Devices and builds

| Device | Serial | Build | State found | State left |
|---|---|---|---|---|
| Pixel 8a | `adb-3B211JEKB14516-...` | 1.2.46-debug, installed over the bench's debug install with data kept (twice) | secure keyguard up, MyQ behind it; a passcode is never typed | app not launched, lock untouched |
| Google TV (Dongle R 4K) | 10.0.0.55:5555 | 1.2.46-debug, then the fixed build | launcher in front | Ear Drama stopped |
| Fire TV (AFTKRT) | 10.0.0.139:5555 | 1.2.46-debug (first install), then the fixed build | launcher in front, app not installed | Ear Drama stopped |

One local `./gradlew :app:assembleDebug` (debug key, so `install -r` kept data). Every launch used the
mute door; the playback seen was muted. Leases `android`, `pixel`, `androidtv`, `firetv` were held by one
process for the run and released at the end. Frames: `build/qa/android-pass/` (this worktree); the
Google TV's earlier four are in `build/qa/gtv-2026-12-19/`.

## Persona 5, listening basics on the TVs (the only persona that could run)

| Step | What the frame showed | Verdict |
|---|---|---|
| Google TV Home, before the fix (`gtv-01-home`, `gtv-02b-after-right`) | A wide photo of the Lux Radio Theatre filled the whole screen; the show's name and Listen live were below the fold. First Right from the rail moved focus onto Listen live **off screen**: no ring anywhere. | FAIL, defect 1 |
| Google TV Home, after the fix (`gtv-30-home-fixed`) | Hero on its board: picture left, "ON THE AIR · DRAMA", "Lux Radio Theater", event line, **Listen live with the focus ring**, All stations, the genre dial under it. | PASS |
| Fire TV Home (`ftv-02-right`), light theme | Same hero; Right from the rail moved the ring to All stations; dark ring readable on the light board. | PASS |
| Google TV Search, before the fix (`gtv-10-search`, `gtv-11-after-back`) | Keyboard opens over the page on arrival (kept: it is the field's job). Back puts it away, but Down, Left, Right and Center then did nothing on screen: focus stayed in the field and the keyboard came back at the next key. | FAIL, defect 2 |
| Google TV Search, after the fix (`gtv-31-search-after-back`) | Back puts the keyboard away and focus lands on **Shows** with its ring; Down reached the filter chips; Center on "single recordings" switched the list (`gtv-32-filter1940`). Filters: Popular, Network, decades, genres. | PASS |
| Google TV Library (`gtv-20-library`) | Up next with progress ("12:53 of 29:44"), Account and preferences below. | PASS |
| Fire TV Library, scrolled (`ftv-20-library-down`) | Up next, Radio (Off), Show a reading, About; focus ring on About. No Downloads place on a TV (by design: Downloads is the phone's). | PASS |
| Google TV show page (`gtv-41-episode`) | Series page: Play, Follow, episode rows, ring on the first row. Right edge of "10 min" touches the card's edge. | PASS, nit |
| Google TV episode page (`gtv-42-open-ep`) | Inferno II on its board, Play focused with ring, add and download buttons. | PASS |
| Back from the episode (`gtv-43-back`) | Returned to the series page with the ring on the **first** row, not on Inferno II. | FAIL, known: ANDROID-DESIGN §9.2c "Not yet: Back landing on the item the viewer left"; not fixed here |
| Fire TV radio mode (`ftv-10-radio`, `ftv-11-radio-later`) | Console radio full screen, needle moved between frames; `dumpsys media_session` state=3, position advancing, Back 15 and Forward 30 custom actions. Muted. | PASS |
| Series key that is not in the catalog (`gtv-40-series`) | "This series is not in the catalog." with Back. | PASS |

## Persona 3, Join, on the TVs

| Step | What the frame showed | Verdict |
|---|---|---|
| `https://eardrama.org/read` on the Google TV (`gtv-50-join-link`) | "Open this on a phone, tablet or computer.", `eardrama.org/read`, one Back button holding focus. | PASS |
| Show a reading (`appname_start_read_pair`, `gtv-51-show-a-reading`) | Pairing code from the live Worker in large type, "On the leader's device: Reading, then Add a screen.", Leave focused. | PASS |

## Not tested, and why

- **Persona 1 (stranger: Home, Record, a play with three parts), persona 2 (director: microphone check
  and the dead-input path, take, Put down, Recorded, Play, Share and Save a copy, file pulled and
  checked with ffprobe), persona 3 on a phone (Join field with a code and a link, share card, a class),
  persona 4 (reader, Listen Through), and persona 6 (home button, rotation and notification shade
  mid-take; audio focus; a phone call can never be placed):** the Pixel 8a was behind a secure
  keyguard (`isKeyguardShowing=true`, frame `000-pixel-before`). A passcode or pattern is never typed
  and `wm dismiss-keyguard` does nothing on a secure lock. The TVs have no microphone and no Record
  tab, so none of this has a second place to run. `tools/adb_drive.py` (new: launch by door, tap and
  assert by label, rotate, shade, shot) is written and checked against the Fire TV's tree, ready for
  the first unlocked Pixel.
- A TV text-entry run (typing a query on the on-screen keyboard) was not done; Search was judged by
  its keyboard, filters and focus.
- Settings: neither TV has a Settings screen (Library's Account and preferences holds the controls);
  the Pixel's was not reached.
- Downloads place: phone only; not reached.

## Defects found

1. **Google TV Home: the on-air hero hid its own words and its focus.** Cause: `OnAirHero` asked
   `ItemLead.window` for its picture with no `plateMax`, so a wide photo ran the full board width
   and filled the 540 dp screen; Listen live and the show's name lay below it, where the first Right
   put focus out of sight. `ItemHead` already capped a TV's plate at 30% of the screen's height; Home's
   hero never did. Fix: `ItemLead.hero(art, width, screenHeight, tv)` caps the plate on a TV and stands
   the words beside it, and `OnAirHero` uses it. Test: `ItemLeadTest.aTvHeroPlateLeavesRoomForItsWordsAndAPhonesDoesNot`;
   with the cap removed it fails at `ItemLeadTest.kt:90` ("the hero's window is at most 30% of the screen"),
   with it, it passes. Verified on the Google TV and the Fire TV (frames above).
2. **TV Search: no key left the field once the keyboard was put away.** Cause: Back hides Gboard but
   leaves the field focused, and the keyboard takes the D-pad again at the next key. Fix:
   `TvFocusDownWhenKeyboardCloses()` (Television.kt) moves focus down when the keyboard goes from
   shown to hidden; called from `SearchScreen` after `ClaimTvFocus`. Test: `TvLeaveFieldTest`
   (`tvImeClosed`). The Compose focus move itself is proved on the glass only (frames above): the unit
   test holds the trigger, not the move.

## Seen on the way, not fixed

- Back from an episode lands on the series page's first row (known, §9.2c).
- "10 min" on a series-page row touches the row's right edge on the Google TV.
- The Google TV's cold Home draws a spinner for about 12 seconds on a debug build.
- The disk filled twice during the pass (a 113 MiB shell failure at the worst point). Cleared the
  Gradle build cache and Homebrew downloads; other worktrees' build folders are the bulk.
- Test history: the muted radio run left "Inferno I, 0:20" in the Fire TV's Up next.

## Phone pass 2026-12-20

The Pixel 8a was unlocked for this pass. One local `./gradlew :app:assembleDebug` of this worktree (1.2.62-debug),
`adb install -r` over the bench install (data kept), every launch through the mute door, lease `pixel` held by one process and
released at the end. The microphone is the phone's own; the room was quiet but not dead, so the meter and the level detector
heard ambient sound (a dead input could not be made, see below). Frames: `docs/audit/2026-12/device-pass-android-phone/`
(1080 wide, jpg); the whole run is in `build/qa/phone/` in the worktree. Device-state changes: deleted the old "Caesar
Rodney's Ride" production (it blocked a second ear drama without an account; the Delete path is the step under test),
added "Phone Pass Knock" (a recorded two-part test play), one 7 MB download made and removed, the two test files in Downloads
removed, rotation left locked to portrait (the bench script sets it).

| Step | Frame | Verdict |
|---|---|---|
| 1 Home on a cold start, before the fix | `01-firstrun`, `01c` | FAIL, defect P1 (the Resume card was above the top of the list) |
| 1 Home on a cold start, after the fix; light | `60-home-after-fix`, `100-light-home` (not kept) | PASS |
| 1 Search (Shows, filters, the decade by genre grid) | `02-search` | PASS (Sort chip runs off the edge on purpose: the row scrolls) |
| 1 Show page, before the fix | `04-show` | FAIL, defect P2 (genre link and network on two baselines) |
| 1 Show page, after the fix | `110-show-fixed-kicker` | PASS |
| 1 Play muted, mini player, Now Playing | `06-nowplaying` | PASS (play, pause, scrub 3:26 / -19:12, speed, sleep, voices, cast). There is no status line to see while a recording plays normally; "Add to queue" sits at the screen's foot with its lower edge under the gesture bar |
| 1 Resume after backgrounding | `07` (not kept) | PASS: the card showed the episode just heard, "20 min left" |
| 2 Add a script (typed), cast, Next | `13-cast` | PASS. A speaker who appears once ("BEN: Only me.") is not made a part: "1 line has no part"; assigned by hand the line keeps its "BEN:" prefix (open, O1) |
| 2 Microphone permission, refused | `32-denied` | PASS: "Ear Drama needs the microphone to record your part." with Start recording and Open settings |
| 2 Microphone check | `33-mic-check` | PASS: input name "Pixel 8a", meter, "No headphones", "Cues are shown, not played.", Start recording enabled once the ambient sound moved the meter. Dead-input refusal not reachable on a live microphone (O2) |
| 2 Record a take (Run through), silence | `35-recording` | PASS: "Recording 0:03", red only on the record state, the line framed in red, the system's green microphone chip up; the take ended itself on the line-end detector |
| 2 Home button mid-take, return | `39-returned` | PASS: "The take stopped when you left the app." with Start recording; no half take kept |
| 4 Rotation mid-take, before the fix | `38-rotated-midtake`, `47-land-after-stop` | FAIL, defects P3 and P4 |
| 4 Rotation mid-take, after the fix | `62-after-rotate-stop` | PASS: the clock carried on (0:14 at the turn), Stop ended the run, "Discard the run / Keep 1 take" |
| 2 Stop with no rotation | `50-stop-noRotate` | PASS |
| 2 Put down, Take part again | `66-putdown` | PASS: BEN back to "Take part", no confirmation (nothing is lost) |
| 2 Recorded state | `69-recorded-top` | PASS: Play, Share, Save a copy, Read along |
| 2 Save a copy | `70-savecopy` | PASS: the picker offers "Phone Pass Knock.m4a"; the saved file is AAC LC, mono, 48 kHz, 22.8 s, 281 KB (ffprobe) |
| 3 Join, empty field | (focuses the field) | PASS |
| 3 Join, a code the live Worker does not know (`QQQQQQ`) | `73-join-bad` | PASS: "No reading with that code." from the real Worker |
| 3 Join, three letters | (text only) | PASS: "That is not a code or an Ear Drama link." |
| 3 Join, a real room | not run | NOT REACHED (O3): every room tool in `tools/` runs against the local Worker; none creates a room on the live one |
| 5 Library, Making, "On this device" row, Delete | `21`/`22-ondevice` (kept: 22) | PASS: per production "No account . N takes . size", Delete with its sentence; the Caesar Rodney delete worked |
| 5 Clear this device (words) | `81-clear-confirm` | PASS: "1 ear drama, 7 readings, 74 takes, 1 script and 3 marked scripts will be deleted from this device." Cancelled, not run |
| 5 Downloads place | `92-downloads-place` | PASS, one nit: "Waiting" for about 30 s on Wi-Fi before the 7.4 MB arrived (WorkManager's start), then "Downloaded" (O4) |
| 5 Settings words under Library | `21-making` (text) | PASS: Account and preferences holds Sign in, Voices, Radio, Listen together, Export my data, About |
| 6 Bring your own script, file picker | `96-imported` | PASS: "Open a file" opened the system picker, a three-line text file filled Title (the file's name) and Script, "2 parts . 5 lines". The heading line of the file counted as a line (O5) |
| Light and dark | `103-light-own`, `100` | PASS, no truncation seen at 1080 x 2400. In a forced-light run the status bar icons drew white on white (door only: the doors change the app's theme, not the system bar; not a product path) |
| Touch targets | uiautomator bounds | PASS for buttons (48 dp and up); the trash icons on Record's "Yours" rows are 63 px glyphs inside the row's clickable |

### Defects found and fixed here

- **P1 Home hid its own Resume card on a cold start.** The card arrives after the on-air block, and a lazy list keeps the
  item it was showing when one appears above it, so the card sat above the top of the screen until the person scrolled up.
  Fix: `ListenScreen` takes a list state and goes back to the top when the card arrives and the list still rests where the
  arrival pushed it (`HomeResume.revealAfterArrival`, a scrolled list is left alone). Test: `HomeResumeTest`
  ("a list the card pushed down..."). Verified on the glass (`60-home-after-fix`).
- **P2 The genre link and the network sat on two baselines** ("MYSTERY" low, "- CBS" high) on every show head: the kicker Row
  was top-aligned and the link carries a 48 dp touch target. Fix: `GenreKicker` centers its Row. Verified (`110`).
- **P3 Rotating or folding in the middle of a take stranded the recorder.** The run, the line or the playback was launched in
  the composable's own coroutine scope; a rotation swaps the phone dock for the wide pane, which disposes that scope and
  cancels the run mid-listen. The phase stayed Listening, the screen said "Recording 1:51" and Stop, the microphone was
  closed (the system chip gone, `dumpsys audio` showed no input), and Stop did nothing (it called pause on a run nobody was
  awaiting). Diagnostic first: `EDDIAG` prints showed Stop reaching `RecordingSession.pause()` on the same session with
  the phase still Listening. Fix: `TakeWork` (a studio-long scope, cancelled in `StudioModel.close()`); every studio
  launch that records or plays a take goes through `StudioModel.launch`. Test: `TakeWorkTest` (a run survives the layout's
  scope; the layout's own scope would have ended it; closing the studio ends it). With `cancel()` made a no-op the third
  test fails ("closing the studio ends its work"). Verified: record, rotate, Stop, "Keep 1 take" (`62`).
- **P4 The "Recording" clock restarted at 0:01 on every rotation** (a local counter in the status row). Fix: the clock is
  taken from when the microphone opened (`StudioModel.listenSince`, `SystemClock.elapsedRealtime`). Verified: 0:14 across the turn.

### Open (not fixed, not blocking)

- O1 A line assigned by hand to a part keeps its speaker prefix ("BEN: Only me." is spoken with "BEN:" in it). The web and
  Apple paths were not compared.
- O2 The dead-input refusal ("No sound from this microphone.") needs a silent input; a live microphone always moves the meter.
  The path is covered by `MicCheckTest`; it was not seen on a device.
- O3 Join to a real room on the live Worker (and a class code) not run: no tool creates a room there.
- O4 "Waiting" for about 30 s at the start of a download on Wi-Fi; the status says nothing about why.
- O5 A script file's heading line (no speaker, no colon) counts as a line ("5 lines" for four speeches).
- O6 Record's "Yours" and Library's "On this device" list seven identical "The Albany Depot" rows (no date, no length of
  take, no way to tell them apart before opening one).
- O7 Now Playing's "Add to queue" is cut at its lower edge by the gesture bar on a 2400 px screen (scrolls).
- O8 `uiautomator dump` fails ("could not get idle state") while any media plays or the mini player's progress animates;
  `tools/adb_drive.py` needs a pause first (`KEYCODE_MEDIA_PAUSE`), or a fallback to a screenshot-only step.

## Re-pass 2026-12-20 (1.2.75)

Real hardware only: Pixel 8a, Google TV (Dongle R 4K, 2 GB, armeabi-v7a) and Fire TV (AFTKRT). One local `./gradlew :app:assembleDebug` of this
worktree (1.2.75-debug), `adb install -r` on all three (data kept), muted launches (mute door), leases `pixel`, `androidtv`, `firetv` held by one
process and released at the end. Frames: `docs/audit/2026-12/device-pass-android-repass/` (jpg, 1080 max). Not touched: no passcode, no sleep or lock,
no shade, nobody's app killed but ours. Device-state changes: the Pixel's Wi-Fi was turned off for about 20 s by an on-device script that turned it back
on (verified enabled); one radio download of 29 MB (the ask said 29 MB; it ran to completion in about 10 s, over the ~15 MB cap, and was removed at once:
0 B used afterwards); "Remove from Continue" run twice on The Lodger (one Undo seen; the first removal was restored by editing `user.sqlite` back to its
row because the snackbar had timed out; it now sorts first in Up next); one extra take on "Phone Pass Knock" made and deleted (Take 1 only, as before);
Google TV `pm clear` twice (it held only four test progress rows, no follows, queue or downloads).

| Step | Frame | Verdict |
|---|---|---|
| 1 H10 Home on a cold start (Pixel, force-stop then launch) | `p02-t2`, `p03-t3` | PASS with a note: the Resume card draws from disk at about 2 s, the kept shelves and the hero's box at once, the on-air hero at about 3 to 4 s (it waits for the catalog to open) |
| 1 Home with Wi-Fi off (cold) | `p04-o3` | PASS: full Home (Resume, Studio One hero, genre dial) at about 3 s, "You are offline." under it, Wi-Fi icon gone; Wi-Fi turned back on and verified |
| 1 Radio download control: station row | `p05`, `p07` | PASS: Comedy's row has the download icon; ask "1 episode, about 29 MB. Wi-Fi only." with Cancel and Download. The other stations show none (no clean slot: absent, as designed) |
| 1 Radio download control: Tonight | `p06` | NOT SEEN: the Tonight evening's slots (Inner Sanctum, Lux, Irma) have no clean slot, so no control (by design); not exercised |
| 1 Start, Downloads place, Delete | `p09`, `p10` | PASS, but past the size cap: one row "Command Performance, 29 MB", no radio mark (H10-NOTES says none is drawn); Remove download: "Removed", Undo, "No downloads", 0 B |
| 2 H6 long-press the icon | `p21`, `p22` | PASS: Resume, Radio, Record a Play are listed; Radio opens Stations. Resume and Record not tapped (a launcher tap carries no mute extra) |
| 2 H6 `eardrama://radio`, `record`, cold with the shortcut's flags | `p14-radio`, `p11-record` | PASS |
| 2 H6 `eardrama://resume`, before the fix | `p13` | FAIL, defect R1: landed on Home, nothing played (cold and warm) |
| 2 H6 `eardrama://resume`, after the fix | `p17` | PASS: Now Playing on "Jim and Me Found Tonopah", the half-heard episode, muted |
| 3 H3 Search "lights out" | `p24` | PASS: Series, then Single recordings, then Lines |
| 3 H3 Search "john": People, Show more | `p28`, `p29` | PASS: eight People rows, Show more adds the rest (past 20) |
| 4 Voices scope "ma" | `p31` | PASS: 382 distinct voices counted scrolling (past 300) |
| 5 Library, Making, "On this device" | `p33` | PASS: expands to per-production rows with size and Delete (not run); Albany Depot now groups as "7 ear dramas" in Ear dramas |
| 5 Continue: Remove then Undo | `p35`, `p40` | PASS (the first Undo was missed by a slow dump; the second restored the row) |
| 5 Cast button on the mini player | `p18` | PASS: "Cast. Disconnected" beside Play (no cast target on the bench) |
| 6 Rotation mid-take (TakeWork) | `p46`, `p49`, `p50` | PASS: Recording 0:07 then 0:18, 0:20 across two rotations, Stop, "Keep 1 take", Discard the run deleted it |
| 6 Now Playing "Add to queue", before | `p15` | FAIL, O7 still open: the button's lower edge sits under the gesture bar |
| 6 Now Playing "Add to queue", after | `p17` | PASS: whole button in view above the bar |
| TV Back from an episode returns to the item left (Google TV) | `t4`, `t6` | PASS: Money, Money, Money was focused, Enter, Back, the ring is on the same row (the earlier pass put it on the first row) |
| TV focus ring on icon buttons | `t7` | PASS: circular ring on the episode page's add button |
| TV Home focus on first launch with history (Google TV, Fire TV) | `g6`, `w8` | PASS: ring on the Resume card on both |
| TV first-ever launch (Google TV after `pm clear`), before | `f7` | FAIL, defect R2: a spinner in the middle of Home under the header |
| TV first-ever launch, after | `k13`, `f14` | PASS: the header and rail, no spinner, then the hero with the ring on Listen live |
| TV first content under 2 s | `g6`, `f7` | NOT MEASURABLE here: on the debug build the Google TV is black for about 10 s and fills at about 25 s (2 GB, 32-bit, swapping); the Fire TV shows its splash past 8 s. The contract is measured on a release build, which was not built |
| TV offline "You are offline." | none | NOT RUN: the TVs' network cannot be cut without losing adb |
| Fire TV Back from an episode | `x1`, `x3` | NOT RUN: the keys did not move focus off the rail within the run (slow device); same code as the Google TV |

### Defects found and fixed here

- **R1 Resume and Play a Show from a link were dropped.** `AppRoot` removed the request from the inbox before resolving it; removing changes
  `inbox.size`, which is the key of the `LaunchedEffect`, so the effect restarted and cancelled the resolve's database read (Tab links resolve with no
  suspension, which is why Radio and Record worked). Fix: resolve while the request is still first, then remove it. Verified on the glass (`p17`); no JVM test
  (the cancel is in Compose's effect, not in `ListenEntry.resolve`).
- **R2 A TV's first launch drew a spinner** in Home's "Start a show" place while the shelves loaded. Fix: on a TV that place is an empty held row.
- **O7 Now Playing's Add to queue sat under the gesture bar** on a tall phone: the picture's bound is now the screen less 560 dp (was 480), so the button and
  the options row fit without scrolling on a 914 dp screen.

### Open

- Home's hero is drawn from disk only after the catalog database opens (about 3 s on the Pixel, much longer on the TVs); the shelves, Resume and the reserved
  box are immediate.
- A series page opened cold by a link did not claim focus on either TV in the run (the first Down moved the rail); opened from Home it did (earlier pass).
- Library's "Remove from Continue" Undo lasts about four seconds; an adb dump takes longer, so a driver must tap it blind.
- The Tonight evening's download control was not seen (no clean slot tonight).

## Final re-pass 1.3.0 (Android)

Real hardware only: Pixel 8a, Google TV (Dongle R 4K) and Fire TV (AFTKRT, light theme). One local debug build of this worktree (1.3.0-debug, `localcheck.sh android` exit 0 for compile and lintRelease, then `assembleDebug --no-daemon`), `adb install -r` on all three (data kept), muted launches, leases `pixel`, `androidtv`, `firetv` held by one process and released at the end. Frames: `docs/audit/2026-12/device-pass-android-final/` (jpg, 1080 max; every frame cited was opened and read). Owner data: `user.sqlite` copied off the Pixel first; Continue was never edited (The Lodger first, Jim and Me, Sam Shovel, Inferno I, Secret Council all present in `l01`); the Lodger's position moved from 0:04 to about 0:10 because the Resume link played it for seconds (paused at once). No sleep, lock, password, pattern or shade; nobody's app was killed (ours only was force-stopped on the TVs).

| Step | Frame | Verdict |
|---|---|---|
| Home Resume and Continue (Pixel, cold) | `p01`, `p02` | PASS: Resume card (The Lodger, 31 min left), on-the-air hero, then the Continue shelf with minutes left |
| Library Up next | `l01` | PASS: five rows, The Lodger first |
| Search "Shows" and the Singles switch | `s01`, `s02` | PASS: Shows 1,267, single recordings 2,659 with its own decade and genre grid |
| Join by code: junk and an unknown code | `j01`, `j02` | PASS: "That is not a code or an Ear Drama link." and "No reading with that code." in place, no dead tap |
| Recorded ear drama: Play, Share, Save a copy, Read along | `m01` | PASS |
| Share M4A | `m02` | PASS: the system sheet is "Sharing 1 file", "Phone Pass Knock.m4a" |
| Add a script, parts, Direction, Done | `a03` | PASS |
| A second ear drama signed out | `k01` | PASS (by design, Decision 099): "A second ear drama needs an account." with Sign in, Delete Phone Pass Knock, Clear this device; nothing was signed in |
| Studio: mic check, take, Done | `t02`, `t03`, `t04` | PASS: Pixel 8a input meter and "No headphones, cues are shown, not played" on the first Start; the second Start recorded, "2 of 2", "Take 1 of 1", Done; the page reads Recorded with all parts "Tester - recorded". No extra take was added (3 takes, 478 KB, `l03`) |
| Library, Making, "On this device" | `l03` | PASS: per-production rows with takes, size and Delete (not run) |
| Radio download ask | `rd01`, `rd02` | PASS: icons on the stations with a clean slot, "1 episode, about 21 MB. Wi-Fi only." with Cancel (cancelled: over the size cap, nothing downloaded) |
| Links `eardrama://radio`, `resume`, `record` | `rd01`, `dl2` | PASS: Stations opens; Resume plays the half-heard episode; Record selects the Record tab |
| Link with the player open (G4, I037), before | `g4a` | FAIL, defect F1: with Now Playing up, `eardrama://radio` left the player on top |
| Same, after the fix | `g4b` | PASS: Stations is seen, the player gave way to the mini player |
| Google TV Home, first launch frame | `g01` (3 s: header and rail, no spinner), `g02` | PASS: no spinner under the header; ring on Listen live. Launch to first content on the debug build is still about 10 s (WaitTime 10349 ms), so the under-2 s contract is not measured |
| Google TV Back keeps the item (episode list) | `h5` against `h2`, `h4` | PASS: the same episode row has the ring after Back from the episode page |
| Google TV round focus ring on the add button | `h6` | PASS |
| Google TV `eardrama://radio` | `l1` | PASS: Stations, ring on the first row |
| Fire TV launch, ring | `f02` | PASS: Resume card with the ring; no spinner; first frame at 4 s already drawn; debug WaitTime 8797 ms |
| Fire TV Back keeps the item | `x5`, `x7` | PASS: the third episode row (January 7, 1949) has the ring after Back from its page |
| Fire TV Back chain | `x8`, `x9` | PASS: series page to episode page (`x8`) to Home (`x9`); one more Back leaves to the Fire launcher, no trap |
| Home Back on a TV | `g07` (Google TV), `x9` (Fire TV) | As documented in PARITY: the scroll is kept but focus lands on the rail, not the card left (Home still claims its default) |

### Defect found and fixed here

- **F1 A Tab link did not close the player.** `AppRoot`'s inbox loop closed the player and room sheet for every request except `Tab` and `EndDoor`, so `eardrama://radio` (a Tab request that pushes Stations) and `eardrama://record` landed under Now Playing (G4, I037 stayed open for these two doors). The exclusion is now `EndDoor` only. Seen failing on the glass (`g4a`) and fixed (`g4b`). A Tab link on a TV whose Record door opens nothing also closes the player; that is the harmless side of the change.

### Not covered or open

- Join to a real room and a class code: no host on the bench; only the two refusals ran.
- The cast step of a second ear drama (signed-in) and the sign-in sheets: not run (no sign-in by rule).
- Launcher shortcuts: not long-pressed (a launcher tap carries no mute extra); the three `eardrama://` doors were run instead.
- TV first content under 2 s: needs a release build; the debug build is 8 to 10 s on both TVs.
- Stations: a station with nothing airing ("Comedy, Not in the catalog" in `g4b`) still shows the download control and asks "1 episode, about 28 MB" (`cm1`): a clean slot exists for it, so the control is honest; left as is.
- A series page opened from an episode page claims no TV focus on either TV (the first Down moved the rail); known open (row J).
- The test script "Final Pass Knock" was left as a kept script on the Pixel (it does not appear as an ear drama).

## Final pass before submission, 2026-12-21 (1.3.8)

- Pixel 8a: Home, Record, Library, the Recorded state, the M4A share sheet, the sign-in sheet, the second-ear-drama refusal (dm:A19).
- Google TV: Back returns to the Continue row and to the row on a person page. Fixed and seen: a person page and a series page opened with focus on the rail; TV date blocks and the length beside the focus ring were cut.
- Fire TV: series page after the fix. Back from a "Start a show" tile still lands on the rail (only Continue and lists remember the row).
