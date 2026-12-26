# Design audit loop, 1.3.29

Two defects the owner reported on 2026-12-26, each as a spec a builder can work from. Product code is not written
here. Numbers marked *measured* are read off the owner's screenshot (2853 x 2007, so 951 x 669 pt at 3x) or the
code at 1.3.28.

**Status:** spec 1 needs no decision. Spec 2 waits for the owner's choice (A, B, or C, below).

---

## Spec 1: the studio on the open iPhone Duo

Owner: *"This kind of recording design is almost overlapping on my iPhone Duo."*

### What the screenshot shows

| Seen | Measured | Cause |
|---|---|---|
| The panel touches the script and crowds Close | Cards run from 434 to 867 pt: 0 pt from the script, 0 pt from the safe area, 12 pt from the Close circle | **Not known.** `StudioPanel` already calls `pageMargins()` (since 2026-11-16) and the margin does not appear. The same flush cards are in `docs/audit/2026-12/device-pass-apple/duo-open-studio.png`, which was passed. Step 0 finds out why. |
| The panel is half the screen | 433 pt of 867 | `ArrangementView` was given no size. Apple: the split "sizes the primary and secondary views equally when a display has one region" |
| Dead space over the panel | First card starts at 82 pt | The pane is a `NavigationStack` with an inline title ("Studio") that is not visible, plus the grouped List's own top space |
| The panel is cut off below | The fourth card starts at 653 of 669 pt | It scrolls; it is not clipped. Too little fits: the empty top, an empty Takes section, and 74 pt cast rows |
| A tall bar under the script | 84 pt, for one toggle and "3 of 36" | `studioBar` draws an opaque band through the bottom safe area |

### The rules

Already written, and not followed by the code:

- PLAYS-DESIGN §2.9 rule 7: *"When the reader has 860 pt (px, dp) or more, the studio's panel stands beside the
  script ... The script keeps the rest of the width."*
- iOS-DESIGN §4.15: *"the same studio as a 340-380 pt trailing pane."*
- iOS-DESIGN §3.6e: *"A fixed column beside a detail pane ... gives every row 16 pt from both of its edges."*
- iOS-DESIGN §3.6: *"every interactive element stays inside"* the strip's safe area.

New text. Add to PLAYS-DESIGN §2.9 as **rule 7a**, and point to it from iOS-DESIGN §4.15 and ANDROID-DESIGN's
studio section, before the code changes:

> **7a. The pane is a column, and the script gets the rest.** The pane is 360 wide (340 to 380), never a share of the
> window. Its cards stand 16 from both of its edges, so nothing in it is closer than 24 to a system control. It has
> no title bar: its first card, headed by the part's name, starts 16 under the safe area. While the pane stands,
> nothing is drawn in a bar under the script unless it is the transport: Hide My Lines is a toolbar button, and the
> page count is a folio, centered at the foot on the page's own ground. A partly folded screen overrides the width:
> the two sides meet at the fold.

### What every width does

| Where | Width the reader has | Studio |
|---|---|---|
| Duo open, landscape | 867 beside the strip (951 without) | Script 507, pane 360. Cards from 523 to 851; Close starts at 879, so 28 pt clear |
| Duo open, landscape, partly folded | 867 | Split at the fold; no width requested. Controls stay off the fold (`AvoidsFold`) |
| Duo open, portrait | about 669 | One column, the dock under the script (as now) |
| Duo folded; any iPhone upright | under 500 | One column, the dock under the script (as now) |
| iPhone on its side | under 860, short | Script, 320 pt dock at the side (`StudioPlace.side`, as now) |
| iPhone on its side, 860 or wider | 860 to 956 | Script, pane 360 |
| iPad 11-inch portrait | 834 | The dock (as now) |
| iPad 13-inch portrait | 1024 | Script 664, pane 360 |
| iPad landscape | 1180 to 1366 | Pane 360; two facing pages once the script still holds 860 |
| Mac | window | `.inspector`, 320 to 380, ideal 360 (as now). The reader's bottom bar stays: a Mac window has no bottom safe area and the bar is its status line |
| Android unfolded, under 860 dp | about 670 to 850 | The dock (as now) |
| Android tablet, or foldable at 860 dp or more | 860 or more | `SupportingPaneScaffold`, pane 360 dp (as now), and no bar under the script |
| Android tabletop | any | Pane below the hinge (as now) |
| Web, 860 px or more | 860 or more | `.st-side`, 360 px, 16 px padding (already right). The bottom bar stays: on the web it is the transport |
| Web, narrower | under 860 | Dialog sheet and bottom transport (as now) |
| TVs | n/a | No studio |

The open Duo is 7 pt over the 860 switch, and one earlier frame (`final-duo-studio-takes.png`, 2026-12-21) shows the
Studio as a sheet on the open Duo. If step 0 logs any open landscape width under 860, add
`ReaderMath.studioPaneMin = 820`, use it in `studioPlace` and in `wide`, and amend rule 7 for Apple only. Leave
`spreadMin` at 860. If it never does, change nothing here.

### Build

Skills for every Apple step: `app-platforms:ios-production-gotchas`, `swiftui-skills:swiftui-layout-components`,
`app-method:mobile-first-density-design`. For the device: `app-shipping:concurrent-agent-device-leases`,
`app-shipping:device-observation-harness`. For Android: `app-platforms:android-production-gotchas`.

**Step 0. Find out why the margin is missing.** This is the second attempt at this margin, so look before fixing.
Add a DEBUG door, `APP_PANE_DIAG=1` (`LaunchDoors.swift`), that prints one line whenever the numbers change:

```
[pane] reader=<w> pane=<w> class=<compact|regular> safe=<top,lead,bottom,trail> cardLead=<pt> cardTrail=<pt> cardTop=<pt> fold=<bool>
```

`cardLead` and `cardTrail` are the first section's row background measured against the pane's safe area, and `cardTop`
against its safe-area top. Read them with `onGeometryChange` in one named coordinate space on the pane. Run on the
open Duo at 1.3.28 with `APP_STUDIO_STUB=1` (no microphone) and `APP_MUTE=1`. Expect `cardLead=0 cardTrail=0`. If
`class=compact`, `PageMargins` is returning nil because the pane reports compact width; write the cause into iOS-DESIGN
§3.6a. The door stays, off by default, because the check below reads it.

**Step 1. `apple/Core/Plays/ScriptReading.swift`, `ReaderMath`.** Add:

```swift
static let paneWidth: CGFloat = 360
static let paneRange: ClosedRange<CGFloat> = 340...380
/// The width to ask for; nil while the screen is partly folded, so the system splits at the fold.
static func requestedPane(foldActive: Bool) -> CGFloat? { foldActive ? nil : paneWidth }
```

**Step 2. `apple/Shared/ScriptReader.swift`.**

- `arranged`: on the secondary, `.splitArrangementLayoutSize(minWidth:idealWidth:maxWidth:)` with 340, 360, 380, or
  all nil while a `.division` region is active. Read the region once on the container, sharing `AvoidsFold`'s measure.
- Apple does not document how a requested size and a fold interact. If the log does not show `pane` between 340 and
  380 when flat, use `sideBySide(studio)` whenever no fold is active, and `ArrangementView` with no size only while one
  is. Both branches must keep the reader's identity: `StudioModel` already lives outside the view (Decision 080), so a
  take must survive the change. Prove it with the stub engine.
- `sideBySide`: replace the literal `360` with `ReaderMath.paneWidth`.
- `pane(_:)`: apply a new modifier `PaneColumn` to `StudioPanel` inside the `NavigationStack`:
  `.contentMargins(.horizontal, 0, for: .scrollContent)`, `.contentMargins(.top, Spacing.s4, for: .scrollContent)`,
  `.padding(.horizontal, Spacing.s4)`, `.scrollContentBackground(.hidden)`,
  `.background(Color(uiColor: .systemGroupedBackground))`, `.toolbarVisibility(.hidden, for: .navigationBar)`.
  The 16 pt is padding on purpose: it depends on neither the size class nor the List's margins. The voice picker pushed
  from the pane keeps its own navigation bar and Back.
- `toolbar` (iOS): when `place == .pane`, add the Hide My Lines toggle as a `Label` (`eye.slash`,
  `.toggleStyle(.button)`, identifier `reader-hide`), so the Duo moves it into the strip.
- `studioBar` (iOS): when `place == .pane`, draw only the folio: `model.pageLabel` in `TypeRamp.caption`, muted,
  centered, 4 pt above and below, no background, identifier `reader-page-label`. Other places are unchanged.

**Step 3. `apple/Shared/StudioViews.swift`, `StudioPanel`.**

- `.pageMargins()` only when `!full`, here and in `SoundBoardView` (`SoundStudioViews.swift`, line 583): the Sound part
  fills the same pane and must meet the same edges.
- The part's name gets `.accessibilityAddTraits(.isHeader)`, since the pane has no title now.
- `takesSection`: draw no section when there are no takes and the studio has not started. Today a header ("Takes ·
  Line 1") stands over nothing.
- Cast rows: 4 pt of vertical row inset, so a row with a 44 pt voice menu is 52 pt like the row without one.

**Step 4. Android, `ReaderScreen.kt`.** In `paneMode` with a studio, the main pane's `bar()` is replaced by the same
centered folio, and Hide my lines moves to the top app bar as an `IconToggleButton` with the same description. The
part's name leaves the bar: the pane already heads with it. The dock and the tabletop posture are unchanged.

**Step 5. Web and Mac.** No code. Confirm with the checks below.

**Step 6. Finish.** PLAYS-DESIGN rule 7a; the pointers in iOS-DESIGN §4.15 and ANDROID-DESIGN; PARITY's studio row; one
version bump.

### The checks that would fail

1. **On the Duo, `tools/studio_pane_check.py` (new).** Launches with `APP_PANE_DIAG=1` and the stub, reads the last
   `[pane]` line, stops the app, and confirms it stopped. XCUITest does not work on the open Duo (iOS-DESIGN §3.6f),
   so this is the check there. Flat and open in landscape it fails unless `340 <= pane <= 380`, `cardLead >= 16`,
   `cardTrail >= 16`, and `cardTop <= 20`. *Seen red:* run it on step 0's build, which should print 433, 0, 0. If it
   is wrong, the owner sees the reported overlap again.
2. **On the iPad, `StudioPaneUITests` (new).** In landscape: the first cell of `studio-panel` starts at least 16 pt
   from the panel's leading edge; `reader-hide` is in the navigation bar; `reader-page-label` is no taller than 30 pt;
   no "Takes" header exists before Start Recording. *Seen red:* on 1.3.28.
3. **`ScriptReadingTests`.** `requestedPane(foldActive: true) == nil`, flat is 360, and `867 - 360 >= 500` keeps the
   script the wider side. *Seen red:* return 434.
4. **Android render test, 1280 x 800 dp.** The pane is 360 dp, and there is one node with the part's name as a bar or
   pane heading, not two. *Seen red:* on 1.3.28.
5. **Web, `tools/web_fit_studio.py`.** At 1000 and 1440 px, `.st-side` is 360 px wide and every child of `.st-panel` is
   at least 16 px from its edges. *Seen red:* set `.st-side .st-panel { padding: 0 }`.
6. **Frames, read by a person.** Open Duo in landscape (before starting, recording, and in review), light and dark;
   the Duo in portrait; the iPad both ways. The owner's phone needs a lease: install, open, screenshot, stop.

Not testable by an agent: folding by hand during a take. Say so in the report.

---

## Spec 2: what you have started takes one row on Home

**Owner, 2026-12-26 (replaces the three options below):** "None of these ideas make sense. You should be using a
design skill to design the Home Screen. You should always be able to get to what you have listened to previously
within your play history, but at most you should surface only one or two on the Home Screen."
So: design the whole Home screen, show it as pictures, and build after the owner has seen it.

Owner: *"The continue portion of my Home Screen has 9 items and it doesn't make sense to have to scroll past them for
the real content."*

### Today

| Platform | Resume | Continue |
|---|---|---|
| iPhone, iPad, Mac | One card, first | Up to 9 more rows, stacked (`prefix(10)`), no way to the full list |
| Web | One card, first | Up to 10 more rows, stacked |
| Android | One card, first | 3 rows, then "All N", which opens Library's front page. N stops at 20, the query's limit |
| Apple TV | A button in the hero | One sideways shelf, which repeats the resumed episode |

Rules it breaks: WEB-DESIGN §4.2r, *"One lead object. On the air (item 2) is the hero"*, and Decision 081's owner words:
the home screen *"still reads like a long list of items that feel unrelated."* Library already holds the full list, **Up
next**, on every platform (Decisions 087 and 101).

### The choice (the owner's)

| | On Home | For | Against |
|---|---|---|---|
| **A. One row (recommended)** | Phone: the Resume card, and **All 9** beside its heading. Wide: the same one row holds two or three cards side by side. No Continue section | The real content always starts in the same place, whether you have 1 started or 50 | On a phone, the second episode you started is two taps away, not one |
| **B. One card and one rail** | Resume, then a sideways rail of up to 6 small cards, with All 9 | Several started episodes in reach with one swipe | A second personal row, and one more rail on a page of rails |
| **C. Three rows** | Resume, then 3 rows, then All 9 (Android today) | Least change | Still four rows of old listening before the shelves |

Why A: the owner's complaint is height, and A is the only choice whose height never grows. The question to ask: *"How
much of what you've started should Home show?"* with A first.

### The rule, if A

Replace WEB-DESIGN §4.2 items 3 and 3b, and point to it from the four other design docs:

> **3. What you have started takes one row.** Home's first row is **Resume**: the most recently heard episode that is
> half heard (30 seconds in, more than 45 seconds from the end, not finished). Where the page is 700 wide or more the
> row holds two, from 1320 three, the next most recent after it. It never wraps to a second row and never scrolls
> sideways, except on Apple TV. When Up next holds more than the row shows, **All N** stands at the right of the
> heading and opens Up next, where N is the number of episodes that page lists. With nothing half heard the row is
> absent. Home has no Continue section.

| Width | Cards | Where |
|---|---|---|
| Under 700 | 1 | Phones, the folded Duo, the Duo in portrait, narrow windows |
| 700 to 1319 | 2 | The Duo open in landscape, iPads, Android tablets and wide foldables, Android TV (960 dp), the web |
| 1320 or more | 3 | Wide Mac windows, wide browser windows, a large iPad when its page is that wide |
| Apple TV | 6 | Its idiom is the sideways shelf: Resume stays a hero button that takes first focus; one shelf under the hero, **Continue**, holds the next 6 and skips the resumed one; its last card is **All N**, which opens Library |

With fewer half-heard episodes than columns, the cards share the width equally; one alone spans it, as today. Every
card keeps Resume's grammar: window, show, episode and time left, a progress line, and Play. The press is unchanged on
each platform.

### Build, if A

Skills: `app-method:mobile-first-density-design`, `app-method:native-platform-first`,
`app-platforms:cross-platform-parity-discipline`; then per platform `app-platforms:web-platform-patterns`,
`app-platforms:ios-production-gotchas`, `app-platforms:macos-platform-patterns`, `app-tv:tvos-platform-patterns`,
`app-platforms:android-production-gotchas`, and `app-tv:androidtv-compose-focus`.

1. **Shared cases: `catalog/tests/golden/home_started.json` (new).** Each case has `started` (id, position, length,
   finished; most recent first), `upNextTotal`, and `width`, then the answers `cards` (ids) and `all` (N or null).
   Cases: nothing; one; nine at 390, 867, and 1440; one at 1440; the newest finished; the newest under 30 seconds;
   one inside the last 45 seconds; one started with five queued (All 6); two started, two in Up next, at 867 (no All).
2. **One function per stack, each run over that file.** `HomeStarted.row` in `apple/Core/Player/HomeStarted.swift`,
   using `ResumeCard.card` for each episode; `API.homeStarted` in `js/api.js`, using `resumeCard`'s test; and
   `HomeResume.row` in Kotlin. Android's half-heard rule becomes 30 seconds and 45 seconds: it now accepts any position
   over zero.
3. **Web, `js/app.js` `renderListen`.** Remove `contBox`. `resumeSection` takes the cards; its heading uses `block-head`
   with the link `All N` to `?view=library&side=listen&list=upnext`; N is `upNextList(0).total`. The row is a grid of
   one, two, or three equal columns by the page's own width (a container query in `css/styles.css`). `homeOrder` is
   seeded with every card's show, not only the first.
4. **iPhone, iPad, Mac: `HomeResume.swift`, `ListScreens.swift`.** Remove `continuingRows`. The section draws the cards in
   one row by the page's measured width, never the size class. `SectionHead`'s trailing button (on the Mac, `PageRows`'
   heading) is `All N`, which runs `store.push(LibraryRoute.upNext)`; that route is already registered in every tab. N
   is `LibraryModel.upNext(started:queued:).count` over rows the catalog holds, and is not drawn until it is known.
   `HomeSnapshot` keeps its ten rows and needs no new field.
5. **Apple TV: `ContentView_tvOS.swift` `continueShelf`.** Skip `resumeCard`'s episode, cap at 6, then the All N card
   when more remain, running `app.selectResettingPrevious(.library)`. First focus does not change (§2.1a, §4.1h).
6. **Android and Android TV: `ListenScreen.kt`.** Remove the `cont-h` and row items and `HOME_CONTINUE`. The resume item
   draws one row of cards. All N navigates to `Route.LibraryList("upnext")`, not the Library tab. Count without the
   20-row limit. Move `resumeFocus` to the first card and `returnTo` / `returnFocus` to the card that was opened.
   In `QueueUi.kt`, "Remove from Continue" and "Removed from Continue" become "Remove from Up next" and "Removed from
   Up next" (Decision 101's word), because no heading says Continue now.
7. **Docs.** WEB-DESIGN §4.2 items 2, 3, 3b and §4.2r rule 1; iOS-DESIGN §4.1 and §4.1r; macOS-DESIGN §3.1 and §4.0;
   ANDROID-DESIGN §4.1 and F19; tvOS-DESIGN §4.1; each with its *Replaced* line. PARITY's Home rows. A decision quoting
   the owner. Android Auto, CarPlay, and the watch keep **Continue** (R17): that is a car tab, not Home.

**If B:** keep step 1 with one card at every width, and add a rail under On the air: the next 6, in the show tile's
window size, All N on its heading. **If C:** Android's layout everywhere, with All N opening Up next, at most 3 rows on
a phone and one row of 3 from 700.

### The checks that would fail

1. **The shared cases,** in `js/api.test.js`, `apple/Tests/HomeStartedTests.swift`, and `HomeResumeTest.kt`. *Seen red:*
   change the cap to 10, or drop the 30-second floor.
2. **Web, `tools/web_fit_home.py`.** Seed nine started episodes at 375, 867, and 1440 px. Fail if the row is taller than
   one card, if the hero's top moves by more than 2 px between one started and nine started, if any "Continue" heading
   is on Home, or if `All 9` does not open a page listing nine. *Seen red:* on 1.3.28, which stacks eight more rows.
   This is the check for the owner's complaint. The current "Continue does not repeat it" control is replaced by "no
   episode twice in the row".
3. **Android, `HomeRenderTest`.** The same nine at 390 dp and 1000 dp: the On air item directly follows the Resume row.
   *Seen red:* on 1.3.28.
4. **Apple, `HomeStartedUITests`,** on the iPad and iPhone 12. It needs a DEBUG door, `APP_STARTED_COUNT=9`, which draws
   nine in-progress entries in memory only and writes nothing: a door that wrote would erase the owner's lists, which
   has happened. Assert one `home-resume` on the iPhone and two on the iPad, on one line, and that `All 9` opens Up
   next. *Seen red:* on 1.3.28 plus the door.
5. **Apple TV.** Focus lands on Resume within 2 seconds, one Down reaches the shelf, and the resumed episode is not in
   it. Read the frame.
6. **Frames, read by a person:** iPhone 12, open Duo, iPad, Mac, Pixel, Google TV, Apple TV, and the web at 375 and
   1440, light and dark, with nine started.

---

## Other defects in the screenshot

| # | Seen | Do |
|---|---|---|
| 1 | "0 of 24" and "3 of 36" are bare counts of different things (lines recorded, pages) | Say "0 of 24 recorded", as the web's pane already does, on Apple and Android; the folio's place at the foot of the page explains the other |
| 2 | "Takes · Line 1" is a heading over nothing | Fixed in spec 1, step 3 |
| 3 | The current line has two boxes that do not line up: a square tint, and a white rounded outline inside it that leaves a strip of tint showing at the right | One shape: the outline takes the tint's bounds and corner. `ReaderLineView`, all platforms |
| 4 | "Heart (Kokoro) Default" is a voice, an engine, and a state in one small line | In a cast row, show "Heart"; keep the engine's name in the picker, where PLAYS-DESIGN §2.8 names it so it is "never mistaken for a system voice" |
| 5 | The cue underline runs past the last word on each line, under the trailing space | Trim the trailing space from each underlined line fragment |
| 6 | Start Recording is inset 20 pt more than the part's name and count above it | Align it to the row's own edges, at most 375 pt wide (§3.6d) |
| 7 | Cast rows are 74 pt with a menu and 52 pt without | Fixed in spec 1, step 3 |

None of these needs the owner. Items 1, 3, 4, 5, and 6 go in the same Apple change as spec 1; check Android and the web
for 1, 3, and 5.

## Seen in the captures (1.3.28)

- **Apple TV Home** (`atv/home-continue`): the Continue cards are clipped along the bottom ("57 min left" cut
  through, empty space below), and the third card is cut mid-title at the right edge. Owner saw it, 2026-12-26.
- **Apple TV Home**: Resume sits under the live broadcast's title, so it reads as resuming that show.
- Audit rule for every frame: read all four edges for cut text and controls before judging anything else.
- **Apple TV Home hero, serious** (owner, 2026-12-26): no inner margin. The words start on the panel's left edge,
  Resume's left end is sliced flat, and the dial sits flush on the right edge. Fix in 1.3.29 with the cut cards.
  Unconfirmed cause, check first: `TenFoot_tvOS.swift` ~line 137 gives the hero's board a -200 pt horizontal
  bleed, so it is meant to reach the screen's edges; something around it appears to clip at the content's
  width, which would also explain the sliced Resume and possibly the clipped Continue row.

## Findings from the 2026-12-26 frames (1.3.28)

Read by the main session: atv, gtv, iphone, pixel, web. Not yet seen: iPad, Duo, Mac, class board, Android studio.

### Broken (fix in 1.3.29)
- F1 Google TV search says "The catalog could not be read" (`gtv/search-typed`, debug build, after a launch
  door into search). Reproduce first.
- F2 Google TV Now Playing opens scrolled: the art and episode title are off screen; "Up next" is an empty column.
- F3 Web Now Playing: the Speed, Sleep, Levels, Together row is cut off at the bottom (375 and 1440).
- F4 Apple TV clips content in a band above the bottom edge on Home, Search, Plays, Library, and Stations
  (one cause, likely); Home's hero has no inner margin and slices Resume.
- F5 iPhone first screens hide the primary button under the tab bar: series Play and Follow, episode Play,
  Record's Try a Line, the play page's lower row. Heads are too tall (art fills the screen).

Fixed 2026-12-26 (fix/cutoffs), each seen on the device or browser: F1 (a cancelled query was drawn as a failure),
F2, F3 (`tools/web_fit_nowplaying.py` gates the first screen), F4 (the tab root clipped to its safe area), F5. Not
seen: the TV player's D-pad walk; the Apple TV header row clip while an episode is loaded; iPad and Duo.

### Wrong or confusing
- F6 Home (owner): surface one or two started items; design the whole screen (spec 2).
- F7 Studio on the open Duo (owner; spec 1, building).
- F8 iPhone and Apple TV draw an "FN" placeholder for First Nighter where web and Android have its photo.
- F9 Titles truncate: iPhone Now Playing and episode bar, Apple TV Now Playing.
- F10 Google TV Home: Resume's Play sits outside its focus ring, and the ring cuts through the word "Resume".
- F11 Android Resume card shows upload-style text ("Guest - James Wallace, Leon Henderson"); iPhone's
  "Resume" heading is indented past the page title.

### Polish
- F12 Web play page: Record this, Read, Print, Read together are three button styles.
- F13 Web parts: Sound and Stage directions both get an "S" initial avatar.
- F14 Google TV episode facts end in a stray separator ("57 min ·").
- F15 Web studio panel: Record looks disabled before the microphone check.
