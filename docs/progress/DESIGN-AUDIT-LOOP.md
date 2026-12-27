# Design audit loop, 1.3.29

Two defects the owner reported on 2026-12-26, each as a spec a builder can work from. Product code is not written
here. Numbers marked *measured* are read off the owner's screenshot (2853 x 2007, so 951 x 669 pt at 3x) or the
code at 1.3.28.

**Status:** spec 1 needs no decision. Spec 2 (Home) waits for the owner to
pick a picture, A or B; its steps 1, 2, and 3 are plain defects and need no choice.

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

## Spec 2: Home, designed whole

**Owner, 2026-12-26:** *"You should be using a design skill to design the Home Screen. You should always be able to get
to what you have listened to previously within your play history, but at most you should surface only one or two on the
Home Screen."* And: *"it doesn't make sense to have to scroll past them for the real content."*

**The pictures** (not in the repository): `/private/tmp/claude-501/s/852872811300/scratchpad/home-design.html`. Two
directions, each with nine half-heard episodes, and first run. **Build after the owner has picked one.** This spec is A.

- **A. The broadcast leads (recommended).** On the air is the hero. One **Resume** row sits under it. Your history never
  moves anything. It keeps WEB-DESIGN §4.2r rule 1: *"One lead object. On the air (item 2) is the hero."*
- **B. Your place leads.** The half-heard episode is the hero, and On the air is a rail of station cards. For: the
  likeliest press is the biggest. Against: it opens on what you already know, and it breaks rule 1. See "If B".

### What is wrong today, and why

| Seen on 1.3.28 | Cause (read in the code; only the marked ones were also seen on a frame) |
|---|---|
| Nine rows of old listening before the shelves | `continuingRows` (Apple), `contBox` (web), `cont-h` (Android) *(seen)* |
| Apple TV: hero board stops at the words, Resume sliced, cards cut at the right and bottom, Library too | `ContentView_tvOS.swift` ~77, `root().clipped()`: it clips to the safe area, so everything meant to leave the safe area is cut. Added in `cbca3df3` to keep scrolled chips from sliding under the now-playing pill |
| Google TV: rows cut at an unseen line | `AppRoot.kt` ~332 pads the whole app by the safe area (48/27 dp), so lists scroll inside a box smaller than the screen |
| iPhone and Apple TV: "FN" where the web has First Nighter's photo | `HomeOnAir.swift` ~80 and `ContentView_tvOS.swift` ~250 look the show up in `.task(id: episode.id)`. Home draws from its disk copy before the catalog opens, the lookup returns nothing, and it never runs again because the id lacks `catalog.loadKey`. The genre color is lost the same way (gray board, *seen*) |
| "Resume" under First Nighter reads as resuming First Nighter | The TV hero holds the button for a different show |
| iPhone: three left margins (16, 31, 36), rails stop 16 pt short of the glass | Home is an inset-grouped `List` |
| A small square picture alone on a slab | `ItemLead.heroSide` draws a centered square |
| History is not a full history | Apple and Android list **finished** episodes only (Android stops at 100). Apple TV has none. Only the web lists everything played |

### Home, top to bottom

| # | Row | Phone | 700 wide or more | TV |
|---|---|---|---|---|
| 1 | **On the air**, the hero | Picture the board's full width, words, Listen Live, All Stations | Picture left, words right | Board to the glass, words at the margin, picture right |
| 2 | **Resume**, only when something is half heard | 1 episode, **History** at the heading's right | 2, side by side | 2 cards, then **History** |
| 3 | The dial (genre stations) | Genre names only | Name and show, 2 lines | Names; the show under the focused one |
| 4 | **Start a show** | Chips, then tiles | same | same |
| 5 | **Today's scene** | One heading, 2 speeches, the play, its buttons | §4.2r's 60% board | as today |
| 6 | **This day in radio**, titled by its date | Tiles, then the year strip | same | same |
| 7 | **Most heard voices** | Faces | same | same |
| 8 | **Made here** | Its present rule, which moves it up when there are enough | same | as today |

- **Gone:** the Continue section, the By length row, and Resume in the TV hero.
- **By length joins Start a show's chips:** Most downloaded, Under 15 min, About 30 min, An hour, then the genres. One
  chip is chosen at a time. `?length=` still opens with that chip chosen, and `?start=` still works.
- **Nothing on the air:** the hero is absent on phones and the web and Resume leads, then Start a show. On a TV the hero
  shows this day in radio's first show with **Play**.
- **Surprise** stays in the title bar on phones, the web, and the Mac, and stays a hero button on TVs.
- Decision 089 holds, *"never add a button on Home that only opens a tab"*: History opens a page, not a tab.
- Red stays for recording (Decision 064). The on-air dot is the board's own ink.

### The Resume rule (replaces WEB-DESIGN §4.2 items 3 and 3b)

> **3. What you have started is one row, under the hero.** **Resume** shows the most recently heard episode that is half
> heard (30 seconds in or more, more than 45 seconds from the end, not finished): one where the page is under 700 wide,
> two from 700 and on every TV, from two different shows. It never wraps, scrolls, or grows. **History** stands at its
> heading's right; on Apple TV it is the row's last card. With nothing half heard the row is absent. Home has no
> Continue section.

One item: picture (76 on a phone), show, episode on up to two lines, a progress line with "57 min left", and Play (44 or
more). The row plays. On a phone the title opens the episode; on a TV, holding Select offers Open Episode and Remove
from History. With one item at 700 or more it keeps one column's width.

**The word:** the row plays from where you stopped, so its name is Resume. "Continue" stays only in the car and on the
watch (iOS-DESIGN R17).

### History (every platform)

> **History lists every episode you have played, newest first, with no limit.** A half-heard one shows its progress line
> and the time left; a finished one says **Played**. A press plays: from where you stopped, or from the start. It is one
> press from Home (beside Resume) and one from Library, whose count counts every row.

With nothing half heard, Home has no Resume row, and Library is the way in. The empty page says "Nothing played yet".

### Sizes

- **Phone hero** (`ItemLead.heroSide` becomes a height): full board width, height `min(width * 2/3, max(120,
  screenHeight - 605))`, cropped toward the published face box. 390 x 844 gives 358 x 239, with hero, Resume, and dial
  above the tab bar. The height is the same with no history, so Resume never moves the hero. A show with no picture draws
  its label disc whole, with no box around it.
- **One left margin:** 16 on phones for the title, hero, headings, and rails. Rails run to the glass on the right.
- **iPhone title:** `.toolbarTitleDisplayMode(.inlineLarge)`, which shares a line with Surprise.
- **Apple TV, 1920 x 1080:** board 0 to 624 and to all three edges; words and picture at the 80 margin (§3.0); picture 460
  tall; Resume cards 640 x 236, gap 40; History card 360 x 236. The first screen is the hero and one row, whole, and at
  least the screen's height, so the next row starts below the glass.
- **Google TV, 960 x 540 dp:** hero 244 dp tall with a 208 dp picture; cards 376 x 142 dp, gap 16; History at the
  heading's right. No title bar on Home. The dial scrolls to the glass.

### TV focus

| From | Press | To |
|---|---|---|
| Open, something half heard | | First Resume card; Select plays |
| Open, nothing half heard | | Listen Live |
| First Resume card | Up | Listen Live |
| | Right, Right | Second card, History |
| | Down | The dial |
| | Left | The sidebar (Apple TV) or the rail (Google TV) |
| History, episode, or player | Back | The card it was opened from |

tvOS: `.defaultFocus` and one claim guard, `.focusSection()` on the hero's buttons and on each row. Google TV: History
is at the heading's right, so Up or Right from the second card reaches it, Up again reaches the hero's buttons, and
Down returns to the second card; set these with `focusProperties`.

### Build

Every step also loads `app-method:mobile-first-density-design` and `app-platforms:cross-platform-parity-discipline`.
Steps 1, 2, and 3 are defects: build them now, whichever direction is chosen. `fix/cutoffs` may hold part of step 1; read
it first.

1. **Apple TV and Google TV: nothing cut.** Skills: `app-tv:tvos-platform-patterns`, `app-tv:ten-foot-detail-design`,
   `app-tv:androidtv-compose-focus`.
   - `ContentView_tvOS.swift`: remove `.clipped()`. Only while the now-playing pill shows, mask the top edge alone:
     `.mask { Rectangle().padding(.horizontal, -200).padding(.bottom, -200) }`. Shelves keep `.scrollClipDisabled()`.
   - `AppRoot.kt`: the root keeps the background and stops padding on a TV. The rail takes the safe area at its start,
     top, and bottom; each screen's list takes 27 dp top and bottom and 48 dp at the end as `contentPadding`. This
     touches **every** TV screen: change the shared scaffold, then read every TV frame.
   - `Grammar.kt` `PictureWindow`: draw the title block until the picture has loaded (Google TV showed empty gray tiles).
2. **Apple: the hero's show.** Skill: `swiftui-skills:swiftui-patterns`. In both files the task id becomes
   `"\(episodeID)#\(catalog.loadKey)"`, and a found show is never replaced by nil. Put the choice in one function in
   `apple/Core/Catalog/HomeShows.swift`, `heroShow(found:previous:)`, so it can be tested without a screen.
3. **History, whole.** Skill: `app-data:catalog-experience-design`.
   - Apple: `LibraryPlaces.swift` `HistoryScreen` and the count in `ListScreens.swift` ~1625 use every entry by
     `updatedAt`, not `finished`.
   - Android: `UserStore` gains `history(limit, offset)` and `historyCount()`; `LibraryListScreen`, `LibraryScreen.kt`
     ~210 use them, 50 at a time. Empty text "Nothing played yet".
   - Apple TV: new `HistoryScreen_tvOS`, a grid of two 860 x 236 wide cards at the 80 margin, held Select for Remove
     from History, and **Clear History** last, which asks with Cancel focused. After a removal focus goes to the
     neighbor. Library gains a **History** line with its count.
   - Web: already whole; add "Played" and the time left if a row lacks them.
4. **Shared cases:** `catalog/tests/golden/home_started.json` (new). Each case: `started` (id, show, position, length,
   finished; newest first), `width`, `tv`, and the answer `cards`. Cases: none; one; nine at 390, 867, 1440, and TV; the
   two newest from one show (the second card skips to the next show); newest finished; newest at 29 seconds; one 44
   seconds from the end. One function each: `HomeStarted.row` (`apple/Core/Player/HomeStarted.swift`), `API.homeStarted`
   (`js/api.js`), `HomeResume.row` (Kotlin, which now accepts any position over zero).
5. **Web:** `js/app.js` `renderListen`, `css/styles.css`. Skill: `app-platforms:web-platform-patterns`. Order: liveBox,
   resumeBox, dial, startBox, sceneBox, dayBox, voicesBox, madeBox. Remove `contBox` and `lengthBox`. Two columns by a
   container query at 700. History links to the Library's history list. Seed `homeOrder` with the shows the row holds.
   On a phone the dial drops its second line (it reads "First Nighte…" today).
6. **iPhone, iPad, Mac:** `ListScreens.swift` `ListenScreen`, `HomeResume.swift`, `HomeOnAir.swift`, `PageParts.swift`.
   Skills: `app-platforms:ios-production-gotchas`, `app-platforms:macos-platform-patterns`,
   `swiftui-skills:swiftui-layout-components`. Home becomes a `WidePage` on every Apple platform with a 16 margin on a
   phone; rails use `.contentMargins(.horizontal, 16, for: .scrollContent)`. Columns come from the measured width, never
   the size class. Tiles in a rail share one height. History pushes `LibraryRoute.history`, which exists.
7. **Apple TV Home:** `ContentView_tvOS.swift`, `TenFoot_tvOS.swift`. Skills: as step 1, and
   `swiftui-skills:focus-engine`. Replace `continueShelf` with the Resume row; take Resume out of the hero;
   `landingTarget` becomes the first card.
8. **Android and Android TV:** `ListenScreen.kt`, `HomeResume.kt`. Skills: `app-platforms:android-production-gotchas`,
   `app-tv:androidtv-compose-focus`. Order as the table; remove `cont-h`, its rows, and `HOME_CONTINUE`; the row keeps
   `resumeFocus`, `returnTo`, and `returnFocus`. The focus ring goes around the whole card (F10). In `QueueUi.kt`,
   "Remove from Continue" becomes "Remove from Up next" (Decision 101's word); its own "Remove from History" stays.
9. **Docs, same change.** WEB-DESIGN §4.2 items 2, 3, 3b, 6 and §4.2r rule 1's first-screen square and order; iOS-DESIGN
   §4.1, §4.1r, and "First screen and portraits"; macOS-DESIGN §3.1; tvOS-DESIGN §4.1, §4.1h, §4.6 ("no History") and
   ~666 ("no Played section"); ANDROID-DESIGN §4.1, §9.2a, §9.2c, and ~1649. Each keeps a *Replaced* line. PARITY's Home and
   History rows. One decision quoting the owner; it amends 087 item 5 (*"Home's Continue is unchanged"*) and 089's order.

### The checks that would fail

Each is run once against 1.3.28's behavior and seen red before it counts.

| # | Check | Red when |
|---|---|---|
| 1 | The golden cases, in `js/api.test.js`, `apple/Tests/HomeStartedTests.swift`, and `HomeResumeTest.kt` | The cap is 3, the 30-second floor is dropped, or two cards share a show |
| 2 | `tools/web_fit_home.py`, 0, 1, and 9 half heard, at 375, 867, and 1440 | The hero's top or height moves over 2 px between them; the row is taller than one item; a "Continue" or "By length" heading is on Home; the hero is not first; History does not open nine rows; a rail stops short of the page's edge at 375; a station's name is cut |
| 3 | `apple/Tests/HomeHeroShowTests.swift` | `heroShow` with nothing found, then First Nighter found, does not end with First Nighter; or a later empty lookup drops it |
| 4 | History, on each stack: one half-heard, one finished, and 101 more | Either is missing, the order is wrong, or fewer than 103 are listed |
| 5 | Android `HomeRenderTest`, nine, at 390 dp, 1000 dp, and TV | The item after On the air is not Resume, or the one after Resume is not the dial |
| 6 | Apple UI test on the iPhone 12 and iPad, with a DEBUG door `APP_STARTED_COUNT=9` | Not one Resume item on the phone or two on the iPad; Resume's bottom is under the tab bar; the title, hero, and headings differ in left edge by over 1 pt |
| 7 | TV focus, Apple TV and Google TV, 9 and 0 half heard | Any row of the focus table lands elsewhere, or first focus takes over 2 seconds |
| 8 | TV edges, a frame each of Home, Search, Library, Stations, and History, at rest and three presses down | A person reading the four edges finds a letter, control, or card cut anywhere but the glass |

- **The door in check 6 is in memory only.** It reads nothing from the owner's history and writes nothing: a door that
  wrote has erased their lists before.
- **Frames read by a person before merging:** iPhone 12, open Duo, iPad, Mac, Pixel, Google TV, Apple TV, and the web at
  375 and 1440; light and dark; nine and none. Put each beside its picture above.

### If B

Steps 1 to 4 and 9 stand. The hero takes the first Resume item (two boards side by side from 700) with **Resume** and
**History** on it; the dial becomes **On the air**, a rail of station cards with All Stations. With nothing half heard, Home is
A's. Decision 081 rule 1 must be replaced first. TV first focus is the hero's Resume.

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
  Cause, read in the code and not yet run on a device: `root().clipped()` in `ContentView_tvOS.swift` ~77 (spec 2,
  step 1). It explains the hero, the sliced Resume, the cards, and F4.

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
  Cause and fix: spec 2, step 2.
- F9 Titles truncate: iPhone Now Playing and episode bar, Apple TV Now Playing.
- F10 Google TV Home: Resume's Play sits outside its focus ring, and the ring cuts through the word "Resume".
- F11 Android Resume card shows upload-style text ("Guest - James Wallace, Leon Henderson"); iPhone's
  "Resume" heading is indented past the page title.

### Polish
- F12 Web play page: Record this, Read, Print, Read together are three button styles.
- F13 Web parts: Sound and Stage directions both get an "S" initial avatar.
- F14 Google TV episode facts end in a stray separator ("57 min ·").
- F15 Web studio panel: Record looks disabled before the microphone check.

**Owner ruling, 2026-12-26: Home direction A.** Live radio leads; the last episode is one row under it. Build Spec 2's layout once `fix/cutoffs` and `fix/history-art` are in (they share files).

- F16 The iPhone, iPad, and Mac show page has no Play or Resume button (web and Apple TV do). Build with Home direction A.
- F1 to F5 are fixed on `fix/cutoffs` (frames read 2026-12-26). Still unseen: TV player D-pad walk, Apple TV top edge with an episode loaded, iPad, Duo.

- F17 Studio pane (1.3.29 branch, cloud iPad): the reader has no toolbar, so no Close and no Hide My Lines. Sent to the Home builder.
- F18 Studio: the app freezes while listing device voices (main thread). Sent to the Home builder.
