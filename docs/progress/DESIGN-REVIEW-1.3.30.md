# Design review for 1.3.30

December 26, 2026. Read against 1.3.28 and 1.3.29 pictures. No product code changed, no device or build run. Every
finding says which build its picture shows when that matters.

Skills applied: app-method:mobile-first-density-design, app-method:binding-design-doc-discipline,
app-method:native-platform-first, app-data:catalog-experience-design, app-tv:ten-foot-detail-design,
ui-ux-pro-max:ui-ux-pro-max, frontend-design:frontend-design.

**Severity.** 1: a person sees it at once and thinks the app is unfinished. 2: slows them or reads as inconsistent.
3: polish.

**Frames** are under `/private/tmp/claude-501/s/852872811300/scratchpad/`: `audit/<platform>/` (1.3.28), `homea/` (1.3.29
Home, series, and studio pane), `cutoffs-a851/` (1.3.29 cut-off fixes), and `mac-home.png` and `mac-search.png` at the top.
In Part 3 a row with a platform and no file name means that platform's `audit/` frame of the same screen (iPhone Episode is
`audit/iphone/episode.png`). The scratchpad is temporary: copy any frame you need as a
"before" now. "Duo picture" is the owner's own screenshot of Record on the open iPhone Duo.

## Why the Join box passed the full audit

1. **Nobody saw Record wide.** iOS-DESIGN §4.19b says of the Join row: "Built 2026-12-18, compiled in the cloud, **not
   seen on a device**." In the audit the Duo install failed and the iPad was off the bench. That gap should have stopped
   the audit from being called full.
2. **The narrow picture showed it and was read for breakage only.** `audit/iphone/record.png` has the same box: 32 pt tall
   beside a 41 pt button, on its own left edge. The index row for it has nothing under "Noticed". Nothing was cut off, so
   nothing was written down.
3. **No check looks for it.** `tools/test_apple_design_rules.py` checks red, haptics, and empty states. Nothing fails when a
   screen uses the system's text box or button style where the app has its own.
4. **No doc says what a text field looks like.** The token exists ("the edge that marks a text field or menu, 3:1 on the
   page"), the web uses it, and the iOS row asks only for "one `TextField`". The builder followed the doc.

Fix all four: S1 (rule, component, and check), S12 (how an audit reads a frame), and the Not audited list below.

---

## Part 1. Shared fixes, in the order a person notices them

Each names the doc edit first (`binding-design-doc-discipline`: fix the document, then the feature), then files, behavior,
and the check that fails if it is wrong.

### S1. One text field, everywhere (severity 1)

**Seen:** Duo picture; `audit/iphone/record.png`; `audit/pixel/record.png`. Apple has 9 `.textFieldStyle(.roundedBorder)` in 8
files. Android has raw Material `OutlinedTextField` in about 20 places with a 4 dp corner, beside pill-shaped search and
buttons. The web is right (`.field-input`).

**Rule, quoted:** iOS-DESIGN §6.1 "Every value is a token." design-tokens.json, controlBorder: "the edge that marks a text
field or menu, 3:1 on the page."
**Rule to write**, as new sections iOS §6.6, macOS §6.4, ANDROID §6.5, and WEB §6.6, on the same day, each citing the others:
> A text field is the app's own field: surface fill, a 1 pt controlBorder edge, the control radius (8), 48 tall (44 on the
> web and 32 on the Mac), body text, the prompt in textMuted. A button beside it is the same height and 8 away. Focus
> changes the edge to the link color at 2. A field that takes a line of text spans its column; it is not a button, so
> §3.6d's 375 limit does not apply. The system's own look stays only where the system draws the container: `.searchable`,
> an alert, and a `Form` row.

**Build**
- Apple: new `apple/Shared/PageField.swift`, `.pageField(focused:)`: `.textFieldStyle(.plain)`, horizontal `Spacing.s3`,
  `minHeight` 48 (Mac 32), `brandSurface` fill, `strokeBorder(brandControlBorder)`, whole frame tappable to focus, prompt
  drawn as `Text(...).foregroundStyle(brandTextMuted)`. Grows with Dynamic Type. Add a `height:` to `.pageAction` so its
  neighbor matches. Replace in JoinField 21, ReaderMarks 616 and 618, OwnScreens 71, SoundStudioViews 573,
  ReadRoomReader 574, SeatPinStep 22, ClassPrivacyViews 150, ScriptReader 1939. Then read the other bare fields
  (OwnScreens 192 and 197, ReadViews 139/182/425, OwnShareViews 120, RelayViews 63, PlaysScreens 581, ClassReviewViews 49,
  ReadRoomReader 234/436, InviteScreen 86, SharedPlaysViews 90/551/690, ClassPrivacyViews 100, OwnPartsScreen 666,
  EarScreen 719): leave those inside a `Form` or alert, convert the rest.
- Android: new `ui/PageField.kt`, `PageField(value, onChange, prompt, ...)` over `OutlinedTextField` with
  `RoundedCornerShape(8.dp)` and token colors, 48 dp, prompt as placeholder with a semantics label. Replace every raw use.
  Edit ANDROID-DESIGN lines 1113 and 1720, which name `OutlinedTextField`.
- Web: `.field-input` keeps its place; give its fill `--color-surface`, and pad a textarea 12 on all sides (S-Class, below).

**Check:** in `tools/test_apple_design_rules.py`, `fields_through_one_view` fails on `.roundedBorder` anywhere, and on a
`TextField(` outside `PageField.swift` with neither `.pageField` nor an entry in a short allow list that gives its container.
New `tools/test_android_design_rules.py` (add to `tools/prepush.sh` and a workflow) fails on `OutlinedTextField(` outside
`ui/PageField.kt`. Both must fail on a broken copy, as the file's other checks do.
**Skills:** app-platforms:ios-production-gotchas, swiftui-skills:swiftui-layout-components,
app-platforms:android-production-gotchas, app-method:native-platform-first.

### S2. One family of buttons (severity 1)

**Seen:** `audit/iphone/studio-cast`: Listen Through and Read Along gray, Take Part ink on the first card and white with blue
words on the second. `audit/web/episode-*`: ink Play, outlined Add to queue, bare blue Share, in one row.
`audit/web/play-*`: four actions in three styles. "Try Again" is the app's button on Record and the system's in OwnPartsScreen,
EarScreen, PlaysScreens, and ScriptReader.

**Rule, quoted:** R11d "one ActionRow"; "A button row never wraps apart"; iOS §6.1a ink is the primary action, blue the rest.
**Rule to write:** In one row there is at most one filled primary; every other button in that row shares one look. The same
verb has the same look wherever it appears. In a list of cards the action looks the same on every card.

**Build**
- Apple: replace `.bordered` and `.borderedProminent` with `.pageAction()` or `.pageAction(primary: true)` in ShareCard 61,
  OwnScreens 284, ReaderMarks 572/574, SoundStudioViews 455/1065, TranscriptViews 181, OwnPartsScreen 25/37, EarScreen 54/264,
  AlongModel 288, PlaysScreens 206, ReadSoundViews 37, ReadRoomReader 190/194/281/300/569,
  ScriptReader 697/1102/1152/1218/2020, PlayerViews_iOS 323, ClassReviewViews 14/46, StudioViews 629,
  SharedPlaysViews 168/809, ClassPrivacyViews 158. Primary only when it plays, records, or is the sheet's one confirm. tvOS keeps the
  system's buttons (tvOS §3.0).
- Web (`js/app.js`, `js/plays-ui.js`, `css/styles.css`): Add to queue, Share, Read, Read together, and Print all take the outlined
  `.btn`. At 375 the row shows the primary with words and the rest as 44 px icons with labels for screen readers; nothing wraps and
  nothing stretches.
- Android: the production, play, and Now Playing rows go through `ActionRow` in `ui/PageParts.kt`.

**Check:** `buttons_through_page_action` fails on `.buttonStyle(.bordered` outside `apple/tvOS` and an allow list. On the web, a
case in `tools/web_fit_design.py`: in each action row all buttons share one `top`, and at most one has a filled background, and no button's words are wider than the button or its board. Add 867 to the widths it runs.
**Skills:** as S1, plus app-platforms:web-platform-patterns.

### S3. Page titles in the app's own face (severity 1)

**Seen:** every iPhone, Mac, Pixel, and Google TV frame. "Record", "Library", and "Search" are the system's face while the headings
under them are Big Shoulders. The web is right.
**Rule, quoted:** iOS §6.2 "The page title and section header set the bundled Big Shoulders Bold" (also macOS §6.2, ANDROID
§6.2, tvOS §7.1). No doc exempts the navigation bar.

**Build**
- iOS: `UINavigationBar.appearance()` `largeTitleTextAttributes` and `titleTextAttributes`, set once in `apple/App` before the
  first window, from the same bundled font as `TypeRamp`, scaled with `UIFontMetrics`. Set only the text attributes; leave the bar's
  background alone, so the system's glass stays.
- iOS section headings: Library ("Up next", "Account and preferences") and Search ("Shows", "Single recordings", "People") are gray
  system headers. Move them to `SectionHead`.
- Android: one `PageTitle` composable (`displaySmall`) used by all 16 `TopAppBar`s. A TV screen shows it as a heading with no app bar (S11).
- Mac: the window title is the system's. The page's own title, where there is one, takes `TypeRamp.pageTitle`.

**Check:** `apple/UITests/LayoutSweepUITests` cannot read a font, so use source checks: the appearance is set once and names the
bundled face; no `Section("` with a string header in `apple/Shared` or `apple/iOS` outside a `Form`; no `Text(` directly in a
`TopAppBar(title =`. Then look at one frame per platform.
**Skills:** app-platforms:ios-production-gotchas, swiftui-skills:swiftui-liquid-glass, app-platforms:android-production-gotchas.

### S4. One pair of edges on a page (severity 1)

**Seen:** Duo picture: title and search 20 to 867 pt, field from 44, board 24 to 843. `audit/iphone/record.png`: 15, 16, and 30.
`audit/iphone/*`: search 16, headings 34, boards 30. `audit/web/history-*`: Clear history 17 px in. `audit/web/library-1440`:
the right column's heading sits 8 px above the left's. `audit/web/studio-cast-*`: Read along indented. `audit/pixel/library`: play circles 4 px past the margin.
1.3.29 Home on iPhone (`homea/frames/iphone-home.png`) is right at 16: copy it.

**Rule, quoted:** iOS §3.6a "One page margin"; §3.6b "Two edges for what stands on a page: boxes and words."
**Rule to change:** §3.6b's second edge is what makes Record ragged. On Record's first screen the field is now a filled block, so it
stands on the box edge. Add: "A text field is a box." Add to §3.6a: "The title and the search field stand on the same margin."

**Build**
- `RecordScreen.swift`: `JoinField().gridRow()`.
- iPhone width: `gridRow()`, `gridRow(.words)`, and `SectionHead` all resolve to 16.
- Wide: bring the bar to the page's 24 pt with the navigation bar's layout margins. If the search field does not follow on the
  Duo, take the bar's measured edges for the page instead and correct §3.6a. Either way there is one left edge and one right edge.
- Web and Android: a text button at an edge gets a negative inset equal to its padding, so its word lines up, not its box.

**Check:** a UI test, `testRecordHasOnePairOfEdges`, on iPhone, Duo, and iPad: `join-field.minX`, `todays-scene.minX`, and the
search field's `minX` differ by at most 1 pt; `join-go.maxX`, `todays-scene.maxX`, and the search field's `maxX` the same. It
fails on 1.3.29. In `tools/web_fit_design.py`: every direct child of a page column starts at the column's left.
**Skills:** swiftui-skills:swiftui-layout-components, app-method:mobile-first-density-design.

### S5. Buttons on a colored board take the board's color (severity 1)

**Seen:** `audit/pixel/episode` (light): Resume is black on brown. `audit/web/home-*` and `audit/web/record-*` (light): Listen live
and Try a line are black on the board. Apple is right.
**Rule, quoted:** design-tokens.json, onBoard: "any button (an onBoard fill with the board's color as its [text])."
**Build:** web: `.board .btn-primary` takes `--color-on-board` with the board color as text; `.board .btn` a clear fill with half-strength
on-board edge. "Hear it" and "Read" on the web gain that edge. Android: the primary in `ActionRow` reads `LocalBoardInk`.
**Check:** `tools/web_fit_design.py`: a filled button inside `.board` has the on-board color as its background, light and dark. Android: a
`ColorRolesTest` case for the button colors under a board.
**Skills:** app-platforms:web-platform-patterns, app-platforms:android-production-gotchas.

### S6. A head says three facts, once (severity 2)

**Seen:** episode pages on every platform show five to seven facts, name the show above the title and again in the row below, and on
iPhone repeat the title in the bar, cut short. The disc's rim says "NBC · 1930s" around a CBS episode of 1949 (Pixel, web, TVs; "CBS ·
1930s" on iPhone). iPhone and web play pages say the title three times. Google TV facts end in a dangling "·".
**Rule, quoted:** catalog-experience-design rule 6, "one event line of at most three facts"; "Season and log number leave the
head." Rule 11, "Never draw the name twice in one object."
**A binding rule disagrees.** iOS §4.4a and WEB §6.4d2 (bible B12) put "date, hour, network, sponsor or 'Sustaining', length" on this
line on purpose. Recommended change to both: the head keeps date, network, and length; the hour (ET) and the sponsor or "Sustaining" open the That Night
section, whose subject they are. With no That Night section they open Cast and credits. Nothing is lost. **Do not build this part until the
owner has seen it in a picture**; the rim, the repeated names, and the dangling separator need no ruling.
**Build:** the event line as above, once shown. The kicker names
the show; delete the separate show row. The bar's title appears only after the page's title scrolls away. The rim on an **episode's** label
takes that episode's own network and year; with neither, no rim. Shared rule in `js/label-core.js`, `apple/Core/Catalog/LabelSpec.swift`, and
Android `LabelSpec`, with a new golden for a CBS 1949 episode of a show filed under NBC.
**Check:** the golden, run on all three; a unit test that an event line never ends in a separator, and, once ruled, never has more than three facts.
**Skills:** app-data:catalog-experience-design, app-platforms:cross-platform-determinism.

### S7. The disc stands on its board with no box (severity 2)

**Seen:** Apple TV, every label (Home, Resume, tiles, episode): a hairline square around the disc on its own colored board. Series and
episode heads on iPhone and web at 375: a 200 pt picture centered with empty board both sides, under a 53 pt dead gap.
**Rule to write:** The window's hairline belongs to a picture. A label has no hairline.
**Build:** `PictureWindow` in `apple/Shared/Grammar.swift` draws its stroke only for a picture. On compact heads the picture is leading at 120 pt with the
kicker, name, and facts beside it; under 340 pt of width or at accessibility text sizes it stacks. Remove the gap under the bar by extending the board to the top edge.
**Check:** UI test on series and episode: the head board's `minY` is at most 8 pt below the bar; the picture's `minX` equals the title's left edge when stacked.
**Skills:** app-data:uniform-imagery-design, app-data:artwork-presentation-design.

### S8. One listening row (severity 2)

**Seen:** Library and History on iPhone, web, and Pixel: row heights vary; iPhone shows a half-width bar between title and show and the
full length; Pixel says "0:18 of 57:00" and "57 min left" with no bar; the web shows the full length. Progress is ink on iPhone and the web, blue on
Android. Series and episode swap places as the bold line between platforms. Every row carries a heavy black play circle on iPhone. The web's Stations, Home, and Library use three different play marks.
**Rule, quoted:** R11b, "make the app look like one complete thought", GrammarRow 64 pt; iOS §6.1a, ink on "the progress line in a row".
**Rule to write:** A started row is: art, episode title (bold), show and time left (muted), a full-width 2 pt ink bar on the row's bottom edge.
An unstarted row is the same with its length and no bar. The play mark in a list is a bare 44 pt triangle; the filled circle is only the player's and Resume's.
**Build:** `GrammarRow` in `apple/Shared/Grammar.swift`, the row in Android `ui/`, and the web's row in `js/app.js`. "N min left", from the one rounding rule: tiles differ by a minute today
(29 against 28, 31 against 30), so publish minutes in the data or round down in all three.
**Check:** shared fixture of three positions with the expected words, read by the Swift, Kotlin, and Node tests; a UI test that all rows in Up next share one height.
**Skills:** app-platforms:cross-platform-determinism, app-data:shared-data-plane-contract.

### S9. The TV focus ring fits what it surrounds (severity 1 on Google TV)

**Seen:** `cutoffs-a851/gtv/` post frames, `homea/frames/` gtv-w3 and w5: a rounded ring with dark square corners showing behind it; a square ring around round
player icons (gtv-p1); a ring that touches the word History (w3), then pads it 16 px short of the right edge (w5); a row's ring that leaves out its Play circle (1.3.28).
**Rule, quoted:** ANDROID line 320, "focus ring around the whole card"; ten-foot-detail-design §7, one lit thing.
**Build:** `Modifier.tvFocusMark(shape)` in `ui/Television.kt` clips to the same shape it borders, and `shape` loses its default, so each
caller states it: `CircleShape` for icons, card shape for cards, control shape for buttons. For a text button draw the ring 8 dp outside the word and keep the word on the page edge.
**Check:** `tools/test_android_design_rules.py` fails on `tvFocusMark()` with no shape. Then one frame each of a card, icon, text button, and row, focused.
**Skills:** app-tv:androidtv-compose-focus.

### S10. Actions that destroy look like it (severity 2)

**Seen:** `audit/pixel/studio.png`: Delete Phone Pass Knock and Clear this device sit in the same stack and style as the sign-in buttons. Web: Delete ear drama, Delete class, and
Remove are the same blue as New PIN. Pixel Record: a trash can on every row. Web History: an X on every row, which squeezes titles to four lines at 375.
**Rule to write:** A destructive action uses the error color, stands last, 24 apart from the rest, and never repeats on every row: it lives in the row's menu or swipe.
**Build:** web `.btn-danger`; Android a `destructive` parameter in `ActionRow`; per-row trash and X move to a "More" menu (web and Android) and to swipe (iPhone, already the system's way).
The `error` token ("something failed") gains "and an action that destroys"; Decision 064's red stays recording only. Apple uses `role: .destructive` with that tint.
**Check:** `tools/web_fit_design.py`: any button whose label starts with Delete, Clear, or Remove has the error color. Android source check for the same words.
**Skills:** app-method:universal-feature-states.

### S11. Wide screens are designed, not stretched (severity 1)

**Seen:** Duo picture: 400 pt of black beside Join, script lines of 90 characters, no play on the first screen. `audit/web/record-1440`: 110 characters. `audit/web/nowplaying-1440`: a
520 px phone card with 40% of the window unused. Google TV Now Playing: a phone sheet with a drag handle and 32 px margins. Google TV episode: a phone app bar with a back arrow. The iPad studio pane is the good example.
**Rule, quoted:** ten-foot §4, not "a centered poster card under a back-arrow app bar"; iOS §3.6f, "seen on the open Duo and on the iPad at regular width before it is called done."
**Rule to write:** Read text runs 45 to 75 characters. From 700 pt of column, a card with words and a page puts them side by side.
**Build:** Record below; Now Playing on web at 1024 and up: art left, words, scrubber, transport, and Up next right, filling the window; Google TV Now Playing: the Apple TV's layout,
48 dp side and 27 dp top margins, no handle, no rounded sheet, icons with words.
**Check:** `tools/web_fit_design.py`: no paragraph over 80 characters a line at 1440. Google TV: a source check that a TV never composes a drag handle or `TopAppBar`.
**Skills:** app-tv:ten-foot-detail-design, app-tv:androidtv-compose-focus, app-platforms:web-platform-patterns.

### S12. How an audit reads a picture (severity 1, process)

Write in `docs/platforms/design-system.md` and send to the template (`fleet:upstream`):
> A frame is judged on eight things, each answered in the index: what is noticed first, edges, controls against our own components, type levels, spacing, use of width, words, and
> the same screen on the other platforms. "Nothing" is an answer only when it says what was checked. An audit lists every screen by platform by width; a missing frame is a gap in the headline, and the word "full" is not used while one exists.

**Check:** `tools/` script that reads the audit's `INDEX.md` and fails on an empty "Noticed" cell or a screen and width with no frame and no "not audited" line.

---

## Part 2. Record, the screen the owner pointed at

Picture: `/private/tmp/claude-501/s/852872811300/scratchpad/review/record.png`.

**Doc edits first:** iOS §4.19b (Join: "one `TextField`" becomes "the app's field, full width of the page, on the box edge"); macOS §4.9; ANDROID §4.19; iOS §4.14 for Today's Scene when wide.
Kept as ruled: Join is Record's first row; Make a Class is "a toolbar button" beside Add a Script (owner, December 2026); search stays under the title.

| What | Now | Build |
|---|---|---|
| Join field | 34 pt, system hairline, nearly invisible prompt | S1 field, 48 pt, spans the page less the button |
| Join button | 44 pt, floats 400 pt from the right | 48 pt, ends on the board's right edge |
| Left and right edges | 20, 24, 44 and 867, 843 | one pair (S4) |
| Gap under Join | 51 pt | 24 pt; 16 between search and Join |
| Title | system face | Big Shoulders (S3) |
| Make a Class, Add a Script | a lone capsule and a "+" stranded in the side strip | one group beside the title, both in words. `Label` with `.titleOnly` at regular width; on iPhone "+" stays an icon. Confirm on the Duo that the system keeps both in the top bar |
| Today's Scene, column of 700 pt or more | one long column | two: words and buttons in 290 pt, the script beside them. Try a Line full width, Hear It and Read halves under it |
| Script | four speeches at full width | whole speeches up to nine lines, never cut mid-sentence; 45 to 75 characters a line |
| Plays | below the fold | heading and filter chips on the first screen of the open Duo |

**Files:** `JoinField.swift`, `RecordScreen.swift`, `TodaysScene.swift`. Add a wide form of `boardCard`; do not reuse `SceneWideLayout`, which is Home's and stands its words off the
board (WEB §4.2r rule 6). `ScenePage` gains `maxLines`, dropping whole speeches from the end.
**iPhone width:** same field and edges; the script shows whole speeches up to six lines instead of three speeches cut with "…"; nothing sits half behind the tab bar.
**Checks:** S1 and S4's; plus, on the Duo, `join-field.height == join-go.height`, and the Plays heading's `minY` is on the first screen. All three fail on 1.3.29.

**Android Record** (`audit/pixel/record.png`, severity 1): Join is the loudest blue on the page, 3 px off the field's center; it takes S1's height and the outlined look. "Yours" lists six identical
"The Albany Depot" rows told apart by a timestamp, which push Today's Scene and every play off the first screen. They are old test data, but anyone who makes six dramas gets the same page. Show two, then "All 6" (as Home's one Resume row, owner 2026-12-26); a row says the part and how
far it got ("Mr. Roberts, 12 of 40 lines"); trash moves to the row's menu (S10). No Make a class is visible in the frame, though the code draws one: find it on a device.
**Web Record** (`homea/web/record-*`, 1.3.29, 375 to 1440, light and dark, severity 2): the field is right. The Classes heading and one lone button take a row: put Make a class beside Add a script. Two-column scene from 700 px. Buttons above the script, as on the apps.
Name and kicker in title case, not capitals. The play search is far below; move it under Join as on the apps. In the scene tiles at 375, "SCENE I · 2 MIN" breaks before MIN: keep it on one line.

---

## Part 3. The other screens

Shared fixes are named by number and not repeated.

### Home
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| iPhone, `homea/frames/iphone-home.png` | Best screen in the app: one margin, one Resume. "History" is muted gray and reads as a label | link color, as Android has it | 2 |
| iPhone, Pixel | "Tonight in 1944" and "Starts at 5:00 PM" take two lines | one line | 3 |
| iPhone | "All Stations" has an icon here and nowhere else | drop it | 3 |
| iPhone, Mac, web | tiles in one shelf differ in height when facts wrap; the play mark is top right here and bottom right on Android | fixed two-line name and one-line facts (rule 11: "tiles in a row share their slot tracks"); one corner, bottom right | 2 |
| Pixel, `homea` pixel-home | dial row 7 dp under the Resume card, tiles 18 dp in from the page edge | 24 and 0 | 2 |
| Pixel, scrolled | headings sit closer to the block above than to their own | 32 above, 12 below | 2 |
| **Web 867, `homea/web/home-evening-dark-867.png`** (the open Duo's width) | **two buttons are cut off: "All station" runs out of its board, and "Try a li" is clipped inside its own button** | a button never shrinks below its words; when the row does not fit, secondary buttons fold to icons (S2). Test at 867 with the longest show and all three scene buttons | 1 |
| Web, 1.3.29, `homea/web/home-day-*` | Resume heading is 14 px under the hero and 24 above the next; at 1440 the Resume row stops at half the page, so its play button floats mid-page; the script board is 20 px deeper at the bottom than the top; script speeches end in "…" | 32 above a heading; the row takes the whole column, or the dial moves up beside it; even padding; whole speeches (Part 2) | 2 |
| Web, 1.3.29 | the Resume example is Dragnet, which the owner ruled hidden (2026-12-19) | probably a test fixture: confirm, and use a show that ships | 2 |
| Web 1440, `homea/web/home-day-light-1440.png` | strong. "Ear Drama" twice side by side, in the rail and as the title | drop the page's | 3 |
| Web 375 | station names cut ("First Nighte…") | two lines | 2 |
| Mac, `mac-home.png` (offline, inactive) | picture windows are empty dark boxes offline; "Tonight could not load" is bare text and a button; the play's words float beside the board | the label until the picture arrives (rule 11: "Never ... a gray box"); the shared error row; words aligned to the board's top | 1 |
| Apple TV, `homea` atv-12 to 30 | one Resume row and focus are clear. Three equal buttons with no primary; the All Stations pill 4 px taller; the board is cut by a hard edge under the menu on scroll; bottom fifth empty | Resume leads and takes first focus; fix the icon's height; use the system's scroll edge; let the next shelf show | 2 |
| Google TV, `homea` gtv-23 and w frames | good at rest. Resume cards 752 and 720 wide; title cut to "Alarm Cl…"; board cut on scroll | equal cards; a third line; as Apple TV | 2 |

### Series
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| iPhone, `homea` iphone-show2 | with no history the row is Follow in ink and Share, and **no Play** | Play first, always: R11d "(Resume, Play next, or Play...; Follow; Share)" | 1 |
| iPhone, iphone-show | Play is a black bar with a triangle and no word; Follow is a bare "+" | R11d: Play "keeps its word when the row folds". Share folds first, then Follow | 1 |
| iPhone | show named twice; two link styles; a large gap before More | S6; link color; 24 | 2 |
| Web, `series-*` | over 20 season chips in a sideways rail | a menu named "Season 4, 1945" from the fifth season (anti-pattern: "Season chips past the fourth") | 2 |
| Apple TV | a "Mystery" pill repeats the kicker; no Share; description and rows on different edges | remove; add; S4 | 2 |

### Episode
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| All | too many facts, wrong rim, show named twice | S6 | 2 |
| Web, `episode-*` | the current row in That Night has a black left stripe and a gray band 12 px outside both margins | the band only, inside the margins (anti-pattern: "A card-edge stripe") | 2 |
| Pixel | title one level smaller than iPhone's; icon circles taller than the Resume pill; run strip under the buttons, above them on iPhone | page title; one height; strip above | 2 |
| Apple TV | one lonely show card leaves two thirds of a row empty; the next row is cut | join it to That Night as its first card | 2 |
| Google TV | phone bar with a back arrow and Download; board 53 px past the title's edge | S11, S4; no Download on a TV | 1 |

### Now Playing
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| iPhone | title cut to one line; empty band above the art; art narrower than the text; bottom icons unlabeled; the filled level pill looks like a chosen tab | two lines; art to the text's width; words under the icons, as on the web; a menu for level | 1 |
| Pixel | title muted gray and one level down; art 50 px in against text at 28; Add to queue outlined alone | text color, page title; one edge; S2 | 1 |
| Web, `cutoffs-a851` | fits at four sizes, and has the best labels. At 1440 a phone card floats over the page and mini player; art centered over left-aligned words | S11 | 1 |
| Apple TV | the crown is cut off the picture at the top when focus moves down; AirPlay alone at far right; dead band over the scrubber | the picture stays put; AirPlay joins the options row; close the band | 2 |
| Google TV, gtv-p1 to p9 | a phone sheet at ten feet: drag handle takes focus, small centered art, gray title, five unlabeled icons, cut cards | S11 | 1 |

### Library and History
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| iPhone, Pixel, web | rows | S8 | 1 |
| iPhone | gray system headings; "Record a Play" is a bare link; chevrons in two grays, icons blue and black | S3; S2; one of each | 2 |
| Web History | page says "Library", then a "Library" link, then "History"; a third of 1440 empty | the title is History, the link is back; two columns by month from 1024 | 2 |
| Web Library | every preference label blue | text color, with the value muted | 3 |
| Pixel | "All 24" is plain text | link color | 2 |
| Apple TV | preference rows in four widths (640, 640, 286, 324) with icons that do not line up; no History row seen | one width, one icon column; confirm History | 2 |
| Google TV | the label "Radio" smaller than its value | label L3, value L4 muted | 2 |

### Search
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| iPhone, Mac, web | the map's year labels sit on the number line, not between the squares and numbers; Pixel is right | center them, as Pixel | 3 |
| iPhone | 60 pt empty above the title; the by-decade map has no heading; Filters alone on a row | close; "By decade and genre" as Pixel; Filters joins the count's row | 2 |
| Web 1440, typed | four menus, with Sort alone on a second row; result rows have no Play | one row; Play on every row | 2 |
| Web | Shows, Voices, and Ear dramas are chips; Library's same choice is a segmented bar; no Plays | segmented, with Plays | 2 |
| Web | "Single recordings" holds rows that say "4 episodes" | the scope's rule must match its name: fix in the pipeline | 2 |
| Pixel | no page title; the '70s column cut; Add a script stranded between People and Episodes | title; fit or scroll with a visible cut; remove (it is Record's) | 2 |
| All | "Jacks 1st Paying Mc Job", "Guest - James Wallace, Leon Henderson" | raw upload text ("Raw upload text never shows"): compose from the record in the catalog | 1 |
| Mac, `mac-search.png` | 150 pt of controls; the scope centered while all else is left; page inset 16 against Home's 24 | left; one row; 24 | 2 |
| Apple TV | Filters, By Decade, and the count sit right; tile names cut at the fold; a 105 px dead band under the keyboard | left; close the band so names show | 2 |
| Google TV | field half the bar with the clear X in mid-field; genre names cut ("Docume…"); two choices stretched full width, where Apple TV has four; keyboard covers results | field full width; names wrap; natural width, all four; results beside the keyboard | 1 |

### Stations and Surprise
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| Apple TV | first focus lands on "7 programs not surviving", which plays nothing; "T" as a picture says nothing; no title | first focus on the program on the air; the station's label | 1 |
| Web Surprise 375 | Play stands outside its board, nearer the next heading; only the first line of a title is underlined | inside, 16 under the facts; underline all or none | 2 |

### Play page, production, studio, reader
| Platform, frame | Finding | Fix | Sev |
|---|---|---|---|
| iPhone, web play page | title three times; Read, Read Together, and Print are icons alone on iPhone; a solid black voice bar says nothing | once; words; part colors with names, or none | 2 |
| iPhone production | "49 lines still need a voice" between stray rules, beside "61 lines" | one sentence, no rules, one number | 2 |
| Web production | Listen through and Read along on two rows; the voice menu's caret wraps alone; "Inviting needs an account." | one row; no wrap; show it when Invite is pressed | 2 |
| iPhone reader | first page nearly empty; five icons with no words, two disabled | begin the play under the title; words, as on Pixel | 2 |
| Web studio | chosen line marked by a tint, a stripe, and an outline; Check microphone in ink; Record a washed pink when off; five buttons in three widths | tint only; outlined; neutral until ready; S2 | 1 |
| iPhone recording | clear. A red outline over a part tint frames the line twice | the red outline only | 3 |
| iPad studio pane, `homea/pane-art` | strong. Square-cornered cards; Keys cut at the bottom; Cast values tiny; Speed black where the rest are blue | card radius; scroll; body size; blue | 2 |

### Class pages (web only)
Severity 2, `audit/web-class/`: Show code floats under the square code, so attach it to the code; "No play yet." and "No names yet." restate an empty form, so cut them; the end date is said twice; text sits 4 px from the top of
its box and 12 from the side; Add is ink though it plays nothing; Delete class looks like New PIN (S10). Column 760 against 896 elsewhere: use 896.

---

## Part 4. Order of work

| # | Package | Contains | Seen on, before merge |
|---|---|---|---|
| 1 | Record | S1 Apple, S4 for Record, Part 2 | iPhone, open Duo, iPad, Mac |
| 2 | Titles and buttons, Apple | S2, S3, series Play row, S7 | iPhone, Duo, iPad, Mac, Apple TV |
| 3 | Android phone | S1, S2, S3, S5, S10, Record's Yours | Pixel, light and dark |
| 4 | Google TV | S9, S11, search, Now Playing | Google TV |
| 5 | Web | S2, S5, S10, S11, That Night, seasons | 375, 867, 1440, light and dark, Safari |
| 6 | One row, one head | S6, S8 on all, label golden | every platform |
| 7 | Audit method | S12 | none: a script |

One builder per package; 1 first. Each brief names the skills above plus app-method:mobile-first-density-design and app-method:binding-design-doc-discipline,
and asks for the before and after frame read at full size with S12's eight answers.

## Not audited

No usable picture, so nothing here says these are good:
- **iPhone Duo:** everything open except the owner's one Record picture; everything closed.
- **iPad:** everything except the studio pane.
- **Mac:** everything except Home and Search, both offline and in an inactive window. Player, series, episode, studio, reader, menus.
- **iPhone:** class pages, Add a Script, Your Parts, reading rooms; Library and History in light on 1.3.29.
- **Android:** the studio with a cast, class pages, Join results, tablets. **Fire TV:** all.
- **Apple TV:** light is never shown there by rule. **Roku and web TV:** all.
- **Web:** dark at 1440 except Home and Record; the studio cast page in light; widths between 375 and 1440 except Home and Record (the 867 fault on Home says to look at the rest).
- **Everywhere:** signed in, errors, refusals (including Join's own), offline, largest text sizes.
- Several "dark" web and Apple TV frames are copies of the light file or the reverse, so they prove nothing about the other mode. Web Now Playing's "light" frame is dark because the player always is.
- **Frames present but not opened one by one:** the other 1.3.29 web Home and Record frames in `homea/web` (seven of about sixty were read: 375, 867, and 1440); repeated focus steps on Google TV (`homea` gtv-01 to 10, 20 to 22, p2, p4, p7, p8, run and seq, w1, w2, w4; all `cutoffs-a851` pre frames and post 2, 4, 7, 9, 11, 13) and Apple TV
  (`homea` atv-01 to 11, 13, 20, 22, 27, 28), and `audit/atv` Home and plays, replaced by newer ones.
- Section 12, "Open", of each design doc was not read, so a finding here may already be listed there.
