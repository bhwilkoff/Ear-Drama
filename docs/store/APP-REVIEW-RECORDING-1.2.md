# App Review screen recording for 1.2.x: the shot list

**DRAFT, not approved.** Written 2026-11-29 from main at e2206390 (1.2.4, build 186). Nothing was recorded,
built, uploaded or set in App Store Connect for this paper. The recording answers Guideline 2.1 as November's
did (`APP-REVIEW-RECORDING.md`): "a screen recording captured on a physical device, running the latest operating
system ... The recording must begin with launching the app and show the typical user flow," with sign-in,
account deletion, and reporting and blocking user content. The notes it goes with are
`APP-REVIEW-NOTES-1.2.md`.

## Rules for this recording (from the owner's standing rulings)

- **Real devices only, no simulators.** The iPhone Duo (lease `duo`, iOS 27.2.1 or newer, the November device)
  or the iPhone 12 (lease `iphone`). Check the latest public iOS on the day and update the device first if needed.
- **Headless capture.** Never open Device Hub, QuickTime or any Mac window to watch a device (owner 2026-11-16).
  `build/store-video/tools/record_tour.sh` still opens Device Hub (`record_tour.sh:11-14`) and must change first
  (change 1 below). The November second clip's method is the model: workers loop `xcrun devicectl device capture
  screenshot --display-unique-id ...` while the test runs, and ffmpeg's concat demuxer stitches the stamped frames.
  `tools/ios_uitest.py:239-260` (`display_evidence`) already captures only while Ear Drama is running.
- **Muted** (`APP_MUTE=1`); the radio adds no sound (Decision 093). Do Not Disturb on, so no notification shows.
- **No reset doors on an owner device without a snapshot** (2026-11-23, the tap tier erased the owner's lists).
  The tour sets `APP_RESET_PRODUCTIONS=1` (`apple/UITests/AppReviewTourUITests.swift:40`), which deletes every
  production on the device (`apple/Core/Store/LaunchDoors.swift:24-25`). Change 2 below.
- **Read every frame before anything is attached**, then delete raw captures (they may hold the home screen).
- The tour runs a **Debug** build of the same commit (`tools/ios_uitest.py:380`, `Debug-iphoneos`), because the
  launch doors are DEBUG only. Apple code has not changed since build 186 (`git diff --stat 5bac6178..HEAD --
  apple project.yml` is empty), so the screens are build 186's.

## The shots, in order

Driver: **Tour** = `AppReviewTourUITests.testTour` as it is today; **Tour+** = the tour after the changes below;
**Mod** = `AppReviewModerationUITests` (`testJoin` not recorded, `testModeration` recorded); **Second** = a second
client driven by the agent (the Pixel 8a's Chrome over adb, or the iPad with launch doors); **Owner** = a person
must touch the device (Face ID, Touch ID or a passcode).

| # | Shot (about s) | What it shows | Driver | Proof the screen exists |
|---|---|---|---|---|
| 0 | Before recording: "Enable UI Automation" | iOS asks Touch ID before XCTest drives the Duo, about a minute in; without it the run records nothing | **Owner** (once per run) | `record_tour.sh:4-5`; `docs/DEVICE-HARNESSES.md:374-382` |
| 1 | Cold launch to Home (8) | the app opening, On the air | Tour (`launch`, `home`) | `AppReviewTourUITests.swift:38-52` |
| 2 | Listen Live, Now Playing, pause, resume (20) | listening, the background-audio player | Tour (`listen-live`, `play`, `pause`, `resume`) | `HomeOnAir.swift` (`listen-live`) |
| 3 | **Radio** (15): in Now Playing, Radio, Match the air date; the period radio draws; then Off | the radio is off by default and changes nothing in the audio | **Tour+** (change 6) | `apple/Shared/RadioView.swift:69-86` |
| 4 | **Search, field empty** (15): the scope bar (Shows, Voices, Ear dramas) and filters, a show, an episode, Play | Browse is now the empty Search page (Decision 092) | Tour (`browse`, `series`, `episode`), relabeled (change 4) | `apple/iOS/ContentView_iOS.swift:20`; `apple/Shared/ListScreens.swift:448-451` |
| 5 | Search with words (8): "Gang Busters", or another title (vary it) | search results | Tour (`search`) | `AppReviewTourUITests.swift:110-122` |
| 6 | **Record** (35): Today's Scene, a play's page, Read, two page turns, Contents, I'm playing a part, the studio | reading and recording on this device, no account | Tour (`record` to `studio`), after change 3 | `apple/Shared/RecordScreen.swift:18-49`; `TodaysScene.swift:213` |
| 7 | **Read room, signed out** (30): a play's page, Read Together, the room with its code, Next three times, the Reading menu (Mode, Lock Joining, End), End the Reading | a room with no account | **Tour+** (change 7) | `apple/Shared/PlaysScreens.swift:267`; `apple/Shared/ReadRoomReader.swift:154-200` |
| 8 | **Sign in with Apple** (15): the studio's gate or Library, Account; Apple's sheet; signed in | sign-in | Tour (`apple-sheet`, `signed-in`) + **Owner** (Face ID or Touch ID on Apple's sheet; choose Hide My Email) | `AppReviewTourUITests.swift:162-192`; `apple/Shared/AccountScreen.swift:127-131` |
| 9 | **Make a class** (25): Record, Classes, Make a Class, a name, Under 13 off, Make; Library, Making, the class; Show Code; paste three first names; Add Names | the teacher's side; students are typed names | **Tour+** (change 8) | `apple/Shared/RecordScreen.swift:105-111`; `SharedPlaysViews.swift:556-597`; `ListScreens.swift:1592`; `ReadViews.swift:319-340` |
| 10 | **Start a Reading and a student seat** (35): Start a Reading, pick a play, the room opens; on a second client the room link, Join, the class code, the names, one picked; the teacher's screen shows the reader | a seat with no account | **Tour+** (change 8) + **Second** (change 9) | `ReadViews.swift:343,500-523` (picker), `:149-198` (seat side on Apple); `js/read-ui.js:142-160` (web) |
| 11 | **Under 13** (15): Make a Class with Under 13 on; the row says "Waits for the school's consent"; the class page's School approval (the toggle and Approved by), not recorded | no student voice until the school's approval | **Tour+** (change 8) | `SharedPlaysViews.swift:583`; `ClassPrivacyViews.swift:96-106,125`; `ReadViews.swift:313-317` |
| 12 | **Class privacy** (15): the class page's Class section: end date, Change date, Export class (cancel the save sheet), Delete class with its confirmation ("Its names, casting and notes are deleted. Published plays stay."), Delete | the teacher's retention controls (Decision 084) | **Tour+** (change 8) | `apple/Shared/ClassPrivacyViews.swift:66-85` |
| 13 | **Room Remove** (15): with a second reader in an adult room, the leader's "N here", Remove, "Remove X and lock joining?", Remove | the leader removes a reader | **Tour+** (change 10) + **Second** | `apple/Shared/ReadRoomReader.swift:113-115,301-335` |
| 14 | **Report and Block** (30): Record, a shared production, People; the other member's Report, its reasons, Cancel; Block, its confirmation, dismissed | user-content safety (1.2) | **Mod** (`testModeration`), after change 11; the second member is the Pixel, signed in with Google, driven over adb | `apple/Shared/SharedPlaysViews.swift:376-440`; `AppReviewModerationUITests.swift` |
| 15 | Publish's consent (10), only if a finished shared production exists: Publish, the CC0 words, Not Now | publishing asks first | **Mod**, optional | `SharedPlaysViews.swift:119-135,637-681` |
| 16 | Library (10): Listening and Making, the foot (Account, Voices, Radio, Export) | the settings home | Tour (`library`) | `apple/Shared/ListScreens.swift:1596-1610` |
| 17 | **Delete Account** (20): Account, Delete Account, the confirmation, Apple asks again, signed out | account deletion | Tour (`account`, `delete-account`, `delete-confirm`) + **Owner** (Face ID or Touch ID on Apple's re-authorization) | `AppReviewTourUITests.swift:228-254`; `AccountScreen.swift:94-108` |

About 5 minutes. Shots 0, 8 and 17 need the owner, and only for Apple's own sheets (the Nov 16 clip needed the
same three touches). Everything else is driven by XCUITest and the agent's second client.

**Delete Account at the end deletes the signed-in Apple ID's synced history, queue, follows and classes on our
server** (`worker/src/account.js:25-45`). Sign in with an Apple ID whose lists the owner does not need, or accept
losing them; the November clip did the same.

## Changes the tour needs before it can record this

1. **Capture without Device Hub.** Rewrite `record_tour.sh` to the headless method above (lease `duo` or
   `iphone`, frames only while Ear Drama runs, stamped, stitched by ffmpeg). Drop `open devices://`, `wins` and
   `winrec` (`record_tour.sh:11-24`, `:35`). Keep `cut_tour.py`'s cut on `TOUR-MARK` lines.
2. **No unguarded reset.** Replace `APP_RESET_PRODUCTIONS=1` (`AppReviewTourUITests.swift:40`) with a set-aside
   and restore like `APP_RESET_USER_STATE` (`LaunchDoors.swift:21-23`: set aside, restored on the next launch
   without it), or drop the door and rely on the tour's own Delete Production step. A run must leave the owner's
   productions as it found them; check the count before and after.
3. **Today's Scene, not Today's play.** The tour looks for `todays-play` (`AppReviewTourUITests.swift:130`),
   which no longer exists (grep finds it nowhere in `apple/`); it falls back to the first "Read" anywhere. Use
   the card `todays-scene` (`TodaysScene.swift:213`) and its `read-button` (`ScriptReader.swift:1819-1821`), or
   `APP_START_PLAY=<id>` (`LaunchDoors.swift:57`) with a play chosen per run.
4. **Search as one page.** The marks still say `browse` (`AppReviewTourUITests.swift:65-70`) and the tour opens
   Search twice (`:66`, `:112`). Mark the empty page `search-browse`, show the scope bar and one filter, then type
   in the same page.
5. **Library's two sides.** Tap "Making" in Library's switch (`LibraryPlaces.swift:9`) before the class shots and
   "Listening" after; Account stays in the shared foot (`ListScreens.swift:1599-1602`).
6. **Radio step.** In Now Playing tap "Radio" (`RadioView.swift:77-86`), choose "Match the air date", hold, then
   "Off". The choice is written to the device (`RadioPrefs.swift:5`): read the owner's choice first and put it
   back. (`APP_RADIO` sets a run-only choice and never writes, `LaunchDoors.swift:79`, but it skips the menu a
   reviewer needs to see.)
7. **Read room step.** On the play page tap "Read Together" (`ReadViews.swift:241`), wait for `reading-menu`
   (`ReadRoomReader.swift:197`), Next three times, open the menu, "End the Reading" and confirm (`:190,199`).
8. **Class steps, signed in only, after `signed-in`.** "Make a Class", the "Name" field, "Under 13", "Make"
   (`SharedPlaysViews.swift:566-597`); Library, Making, the class row; "Show Code"; "Paste names, one a line",
   "Add Names", "Start a Reading", a play (`ReadViews.swift:323,339-343`). A second class with Under 13 for shot
   11. Then "Delete class" on both (`ClassPrivacyViews.swift:78-83`) so nothing is left. The class rows and the
   names field have no accessibility identifiers; labels work, but add `class-make`, `class-row`, `seat-paste`
   if the labels prove ambiguous.
9. **Hand-off to the second client.** Print a mark with the room and class codes
   (`TOUR-MARK <time> room <CODE> class <CODE>`) and wait for a reader to appear (the room's "N here",
   `ReadRoomReader.swift:113-115`). A host script reads the mark and drives the second client: the Pixel's
   Chrome over adb to `https://eardrama.org/read/<CODE>`, Join, the class code, a name (`js/read-ui.js:142-160`);
   or the iPad with `APP_START_READ_ROOM` and `APP_START_SEAT=<class code>:<name>` (`LaunchDoors.swift:47`,
   `ReadViews.swift:175-184`). The iPad route needs its UI Automation passcode (owner, once per device,
   `DEVICE-HARNESSES.md:374-382`); the Pixel route needs nobody.
10. **Room Remove.** An adult room with the second client joined by a typed name; open "N here", "Remove",
    confirm (`ReadRoomReader.swift:316,328`). End the room after.
11. **Moderation clip.** `testModeration` opens a production by title (`AppReviewModerationUITests.swift:35-44`);
    the November one ("Caesar Rodney's Ride", directed by the Pixel) may be gone. Make a fresh shared production
    on the Pixel, invite, run `testJoin` (not recorded) with `TEST_RUNNER_APPREVIEW_INVITE`, then record
    `testModeration`. Either fold it into the tour after shot 13 or record it as its own segment and join with
    the concat steps in `APP-REVIEW-RECORDING.md`.
12. **Stale header.** The tour's comment says "recorded once with devicectl screen-record"
    (`AppReviewTourUITests.swift:3-4`); `devicectl ... screen-record` is not supported on the Duo
    (`APP-REVIEW-RECORDING.md`). Say how it is captured now.

## After recording

- Read every frame (`ffmpeg -vf fps=1/3`), around each join and every Owner shot: no notification, no email on
  Apple's sheet beyond Hide My Email, no other app.
- `python3 tools/asc_review_attachment.py --platform IOS --file build/store-video/<file>.mp4 --replace` attaches
  it to the editable iOS version (`tools/asc_review_attachment.py:1-8`); the same for `MAC_OS` if the Mac
  version is to carry it. It only works once a version is editable (NEXT-VERSION section 0). That step changes
  App Store Connect, so it waits for the owner's go-ahead on the submission.
- Update the SCREEN RECORDING line of the notes if the shots differ from the list above.
