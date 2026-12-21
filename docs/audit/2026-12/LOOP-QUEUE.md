# 1.3 loop queue (owner, 2026-12-20: "The scope of work seems like 4 things long and still isn't getting us closer to 1.3")

The loop's rule: keep three lanes busy at all times and start the next package in a lane the moment one merges.
Never stop with a lane empty while this queue has rows. Each package is a unit from `FIX-LIST-1.3.0.md`
(196 findings still to do at its last refresh). Release is cut when every row is merged, device-passed and
the owner's store items are done. Update the State column at each merge.

| Lane | Package (FIX-LIST id) | Platform | State |
|---|---|---|---|
| Devices | Pixel phone pass (DEVICES, dm:A09) | Android | DONE 2026-12-20 (1.2.64): 4 defects fixed, O1-O8 open (queued in the Android agent) |
| Devices | iPad pass, Duo fold, Recorded, D3; Apple re-pass of D1-D7, H4, H6, H7, H11 | Apple | iPad automation on; first run 2026-12-20 (2 of 5 pass); fix agent running; Duo, iPhone re-pass next |
| Apple | P06 make flow leftovers (37) | Apple | MERGED 1.2.66; open: I018, I025 words, run-up aid, Mac windows, I067 Select on TV |
| Apple | P09 listening remainder (Mac transport, TV, downloads, accessibility) | Apple | MERGED 1.2.65; owner calls G27/I039, G20 |
| Apple | P15 Home and first run for a stranger | Apple | MOSTLY on main already; Siri 1.2.62 |
| Android | P07b make flow leftovers (A26-A42, A20 sound library) | Android | partly merged (1.2.60); agent running with P11 and O1-O8 |
| Android | P11 listening remainder (shelves, Marks, Continue Undo, Auto, Cast, backup) | Android | agent running |
| Android | P10 TV and Auto (Back keeps the item, focus ring, Auto reach) | Android | queued |
| Android | H6 App Actions and shortcuts | Android | queued |
| Web (RED ON MAIN, first) | web_fit_pages stations-ended fails on every day but the snapshot's day: tools/web_fixture.py serves index/days/12-19.json for any other day, so the page shows 'Tonight in 1949 / Not surviving' (screenshot read 2026-12-20); make the fixture day-proof or freeze the gate clock, then re-run `python3 tools/web_fit_pages.py --only stations-ended --widths 375` | Web | next free slot |
| Web | P12 listening remainder; P04 make remainder; web "my work on this device" | Web | agent running |
| Worker/catalog | P01b Worker remainder; P02 and P02b catalog; H3 Singles shelf | Worker, all | queued |
| All | H10 radio as optional download, persisted Home, TV contract | all | queued, not started |
| Stores | PLAY first release (Console items), App Store 1.3 metadata, NEXT-VERSION.md | stores | declarations, Data safety draft, listing text saved; open: App access, IARC terms, foreground-service video, feature graphic, phone screenshots (owner answers: test account, terms, 'shared') |
| Stores | H12 sound pack upload and one URL line per client | all | DONE 1.2.63; hand-listen of 120 owed |
| Release | bump 1.3.0, refresh FIX-LIST states, cold-start review on Fable after 2026-12-23 05:00 Mountain, submit with owner go-ahead | all | last |

## Where it stands, 2026-12-21 03:30 Mountain (main 1.3.2, build 273): THE CUT IS UPLOADED

1.3.2 is on TestFlight (iOS, macOS, tvOS; submit=false, run 50776509286) and Play internal (run 50776519646). Nothing is in review on either store.
All lanes above are merged; every platform had a final device pass (Pixel, Google TV, Fire TV, Apple TV, Mac on glass; iPhone 12, Duo and iPad blocked by a Screen Time limit and UI Automation, so their tap flows are still unseen).
Waiting on the owner: go-ahead to submit and promote; the App Limit and UI Automation; Play App access account and IARC terms; the nine calls listed in the 03:10 message (tvOS sidebar vs 2 s, red Delete row, Data safety, Streams only line, Mac Settings, allowBackup, Teacher Approved, minSdk 29, Watch stub).
Still open for engineering when the owner answers: queue item 13, WL-38 state work, Apple al:F17-F29 rows, Android O2/O3/O5/O8, Back memory on Home/Search, the 120 sounds hand-listen, Play re-entry of release notes at release creation. Cold-start Fable review after 2026-12-23 05:00 Mountain.

## Where it stands, 2026-12-20 16:30 Mountain (main 1.2.76)

FIX-LIST refreshed at 1.2.76: 470 findings; fixed on a device 39, fixed in code and unseen on a device 311, partial 31,
open 59, wont-fix 24: 90 still to do in 68 issues. The loop's remaining lanes, in order:
1. Device passes of everything built (311 unseen): iPhone 12 and Duo re-pass (running), Mac interactive studio, Apple TV
   (show page, radio, Top Shelf, pairing, 2 s budget on a release build), two-client Join and class sign-in on real devices,
   Siri/Spotlight by the owner's voice, the radio download on Apple, Android release-build TV timing.
2. Blockers wm:W06, dm:A09, dm:A11 (partial): prove with a run.
3. Apple: make-flow leftovers (Mac recording windows, Better Voices sheet at first launch, Add a Sound Here), listening
   remainder (~20 rows), words sweep (18), Singles shelf on Apple and tvOS (agent running), Top Shelf blank-art tile, widget.
4. Catalog CT-08, CT-11, CT-13, CT-14 (judgment calls from the owner's rules); Worker WK-12, WK-18, WK-03/04 readings.
5. Play: GMS audit and TV banner (agent running); Console declarations await owner answers; re-enter the changed
   full description and release notes into the Console listing; first closed-test or production release.
6. Owner calls: red destructive rows; Play App access account; IARC terms; Data safety 'shared'; Apple 'Streams only' line;
   Mac Settings command; allowBackup; minSdk 29; Apple Watch stub; SCHOOL_CONSENT_POLICY.
7. 1.3.0 cut: bump, App Store 1.3 screen recording, cold-start Fable review (after 2026-12-23 05:00 Mountain), owner go-ahead.

8. Flaky harness: tools/web_fit_cast.py failed once ('Record this never appeared') on code that passed twice; instrument the stages, never retry-until-pass (owner 2026-09-24).
9. Naming call across five platforms: queue / Series / Shows (WL-22, WL-38): decided, Decision 101 (web applied; the Android heading is in PARITY.md; WL-38 is state work and stays open).

10. DONE 2026-12-20 (ae70abeb; `tools/web_fit_ports.py`, guard `tools/test_web_fit_ports.py` in prepush): port collisions: ~15 other tools/web_fit_*.py use `pid % N` ports that overlap (fixed only in web_fit_cast.py): bind port 0 in all.
11. Native naming rows from Decision 101: Android SearchScreen.kt:251 'Series' to 'Shows'; tvOS Picker('Browse').

12. tvOS: about a third of Select presses on the Apple TV left no log line at all (first focus lands ~8 s after launch on a debug build; once a press after a 90 s idle also failed): prove whether it is the harness (atv press path) or the app (focus engine not settled); measure on a RELEASE build. Merge branch worktree-agent-a8bc0349dbd62f677 (APP_AUTOPLAY fix) once its plays check run 50719108161 is green (bump from 1.2.85).

13. `tools/read_frames.mjs` and `tools/relay_frames.mjs` failed on a missing stub route (seat/join, 1.3.4 adds it); both now run to the end and print their frames (not wired into CI).
