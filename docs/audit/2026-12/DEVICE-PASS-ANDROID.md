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
