# Full design pass, January 2027

I want someone to open any page of Ear Drama, on any device, and see first the thing they came for. Most pages already do
that. The ones in this plan put something else first: a chart over the shows, a big mark over the episodes, a hidden search
field, or a cast page with no cast on it.

This covers the iPhone, iPhone Duo, iPad, Mac, Android phone and tablet, and the web. The Apple TV has its own plan,
`docs/tvOS-PARITY-PLAN-2027-01.md`, and nothing here repeats it. Made from `origin/main` at 9b11c782, from source and from the
pictures on file. Nothing was built, run, or photographed for it.

## Before any step

1. **Start from a `main` that has #115 and #112 in it.** `origin/fix/picture-defects-merged` holds both (60 files). They change
   the same files as half the steps here, and they already fix these, so do not do them again: the cast page's edges and stray
   rules, the label that ran under the words on Android's Home, Cast by Ear as a second black button, Now Playing on a phone held
   sideways, doubled spaces in directions, the cut part name in the reader, and the tab bar over Cast by Ear.
2. **Retake a picture before changing what an old one shows.** On January 1, every iPhone, Duo, iPad sideways, and Apple TV
   picture was older than the newest code. Web, Android, and nearly every Mac picture were current. Steps that rest on an old
   picture say so, and each also names the code that causes it.
3. **Each step changes its rule, its PARITY row, and its `docs/SCREENS.md` section in the same change.** A step marked
   **Changes a rule** quotes the words that stop being true. Keep the old words as *Replaced*, with the date, as the docs do now.

Skills for every step: `app-method:feature-shipping-discipline`, `app-method:binding-design-doc-discipline`, and
`app-platforms:cross-platform-parity-discipline`. Each step names the others it needs.

## Order of work

| Step | What a person gets | Platforms | Size |
| --- | --- | --- | --- |
| **1** | Search shows the field and the shows first | iPhone, Duo, iPad, Mac, Android, web | medium |
| **2** | A shared ear drama shows its parts when you are signed out or offline | Android | small |
| **3** | Casting by ear has whole sentences to cast, so there are fewer taps | all but the TV | medium |
| **4** | The class page reads the same everywhere, in the order of a class period | iPhone, iPad, Mac, Android | medium |
| **5** | The cast page opens on a part's lines, not on an empty pane | iPad, open Duo, Mac | small |
| **6** | A show's page reaches its episodes on the first screen | iPhone, Duo, Android | small |
| **7** | The face in Home's picture is never cut | Duo closed, small phones, web, Android | small |
| **8** | Record's three buttons stay in reach on a Mac | Mac | small |
| **9** | Android's headings are in the app's own type, and facts break between words | Android, then Apple's dots | small |
| **10** | Loading, empty, and offline are drawn where a sheet is now blank | Apple, Android | small |
| **11** | Small things, one change | see the list | small |
| **12** | Parity gaps still open | see the list | several |

Steps 1, 2, and 3 first, in that order. Steps 4 to 11 can go in any order. One pull request for each step.

---

## Step 1. Search shows the field and the shows first

**What the page is for** (`docs/SCREENS.md`, Find a show): "find a show, a person, or words they remember". The field is for most
visits, Most downloaded first is for many, the filters are for some, and By decade and genre is for few.

**What is wrong.** On an iPhone the field is not there. It is `.searchable` with no placement (`apple/Shared/ListScreens.swift:344`),
so it hides until the page is pulled down. The December device pass met the same thing: "A typed query was not run: there is no
search field in the hierarchy until the system bar is pulled" (`docs/audit/2026-12/DEVICE-PASS-APPLE.md:165`). Record's field is
always drawn, two tabs away (`apple/Shared/RecordScreen.swift:81`). Then the chart of decades fills the rest of the first screen, and
no show is on it. Newcomers shown the iPhone page on January 1 (`purpose.py`) said it was for "finding old radio shows by genre and decade,
and narrowing them with filters", and would press Filters first. On the Mac, Android, and the web at 375 px, newcomers after
"something good without knowing a title" would not have found Most downloaded first. On a Mac at its usual width the chart takes the whole window and the right half is empty.

In the code and the rules the chart is called "the field" (`GenreField`, `fieldBlock`, `.g-field-sec`). Below, "the chart" is
always that one, and "the search field" is where words are typed.

**The rule it rests on.** tvOS-DESIGN, Page order: "**pictures before charts.** A chart (the day strip, the field) never opens a
page." The chart stays: iOS-DESIGN §4.2b, "The Genre-by-decade field in the results is a chart, not a control, and stays."

**Changes a rule.** iOS-DESIGN R11c: "The field sits beside the grid at regular width and above it on iPhone." WEB-DESIGN §6.4c: "From
1024 px the field sits beside the grid." Both become: *the chart is beside the grid where there is room, and after the first rows of shows where
there is not.* Copy "pictures before charts" into WEB-DESIGN §6.4c, and point to it from iOS, macOS, and Android's R11c. iOS-DESIGN
§4.2 gains: *on the iPhone and iPad the search field is always drawn, under the title.*

**Build**

1. `apple/Shared/ListScreens.swift`, `SearchScreen`: on the iPhone and the iPad use
   `.searchable(text:, placement: .navigationBarDrawer(displayMode: .always), prompt:)`, as Record does at both widths. On the iPad
   the field is now a small one in the corner, its words cut to "Titles, people, spoken...", and newcomers began with a show
   instead. Record's runs the width of the page under the title. The Mac keeps its toolbar field. First check on a phone with iOS 26 or later whether the tab's own field
   (`Tab(role: .search)`) still opens from the tab bar. If both show, keep the one in the page.
2. The same file, `results(_:proxy:)`, the stacked branch: draw the count line, the heading, the first **six** tiles, then the
   chart under the heading **By decade and genre** (Apple has no heading there now, and the web does), then the rest and Show More. Beside
   the grid it gets the same heading: on the iPad nobody knew what the chart was for.
   Under six shows, the chart follows them all. A to Z keeps its letters and draws no chart at compact width.
3. `apple/Core/Catalog/GrammarRules.swift`, `BrowseLayout`: `sideMinColumns` is 3. Make it 2 on the Mac, where the column is
   about 800 wide. The iPad keeps 3.
4. `android/app/src/main/java/com/example/appname/ui/screens/BrowseShows.kt`, the narrow branch: take `fieldBlock()` out of the
   header and give it an item of its own, full width, after the sixth tile. The wide branch does not change.
5. `js/app.js` (Browse, from line 2215) and `css/styles.css:540`: under 1024 px, put the chart in the grid as one full-width row
   after the sixth tile. From 1024 px nothing changes. Read the grid's `subgrid` rows before adding the row.
6. The gap between Filters and the count line on Apple is twice the gap above Filters. Make both `Spacing.s2`.

**States.** Loading keeps the skeleton rows. No match: "Nothing matches these filters." and Clear filters, with no chart. Offline: the
held catalog, as now.

**Done when these would fail if it were wrong**

- `apple/UITests/SearchUITests.swift`: open Search on an iPhone and read `app.searchFields.firstMatch.isHittable` **before any
  swipe**. It fails today.
- The same file: the first show tile is higher on the page than the chart, and above the tab bar.
- `apple/Tests/HomeBrowseRulesTests.swift`: on the Mac, a column 780 wide with six decades is side by side with two columns. 390 is not.
- Android: a Robolectric test on `BrowseShows` at 411 dp, where the first tile's top is above "By decade and genre".
- Web: `tools/web_fit_pages.py` at 375, where the first `.g-grid li` is above `.g-field-sec`, with a control that puts it back.
- `purpose.py read` on new iPhone, Android, and Mac pictures: nobody starts with Filters.

**Skills:** `app-data:catalog-experience-design`, `app-method:mobile-first-density-design`, `app-platforms:ios-production-gotchas`,
`app-platforms:macos-platform-patterns`, `app-platforms:android-production-gotchas`, `app-platforms:web-platform-patterns`.

## Step 2. A shared ear drama shows its parts on Android

**What the page is for:** take a part and record it.

**What is wrong.** When an ear drama is shared and the phone is signed out, offline, or has not refreshed yet, the cast page has no
parts at all. What is left is "Sharing needs an account." and Delete ear drama. `PlaysScreens.kt` draws the parts on the device only
when `link == null`, and `sharedCastRows` begins `if (rec == null) return` (`ui/screens/SharedPlaysScreens.kt:268`). The recordings
are on the phone the whole time. Apple draws them.

**The rule it rests on.** `universal-feature-states`: "Cached data continues to work; cloud writes disable". PLAYS-DESIGN §12.5: "Each
device records its own lines and writes each take on the device first".

**Build**

1. In `PlaysScreens.kt`, draw the "Parts" block that is there for `link == null` when `link != null && rec == null` too. Record and
   play work as they do for an ear drama that is not shared. Take and Put Down are off until the record arrives, because they
   change what others see.
2. While signed in and still loading, draw the same rows. When the record arrives, the shared rows take their place by part id, so
   nothing moves.
3. "Sharing needs an account." and Sign in stay, **under** the parts.
4. Delete ear drama, Recast all, and Delete unused takes go into the top bar's overflow menu. They are rare, and deleting should not
   be the largest thing near the bottom of a short page. The dialogs that ask first do not change.

**Done when these would fail if it were wrong**

- A Robolectric test: a production with a share link, no record, and no account draws one row for each part, and a take on the
  device plays. Its control is today's code, which draws none.
- The same test with a record draws each part once.
- In airplane mode on a test phone, the parts are there.

**Skills:** `app-method:universal-feature-states`, `app-platforms:android-production-gotchas`, `app-platforms:cross-platform-parity-discipline`.

## Step 3. Casting by ear has whole sentences

**What the page is for:** give each line of an episode to the voice that says it. Lunch Kit has 783 lines.

**What is wrong.** A sentence that runs over two caption cues becomes two lines, so its halves are cast one at a time. An initial also ends a line: "Anton M." and "Leader" are two. Each is another tap for something that is not a new speaker.

**Changes a rule.** PLAYS-DESIGN §13 item 10 and R4 §2.4: "each a sentence of one cue" becomes *each a sentence, which may run over
cues that follow each other.*

**Build** the same change three times, from one set of cases:

1. `js/own-core.js` `fromCues` and `sentenceCuts`, `apple/Core/Plays/OwnScript.swift` (near 1621), and
   `android/app/src/main/java/com/example/appname/plays/OwnScript.kt`.
2. Join a cue's first line to the line before it when **all** of these are true: that line has no sentence end (`.`, `?`, or `!`,
   with any closing quote), the new one begins with a lowercase letter, the gap between them is under
   1,500 ms, and the joined line is at most 240 UTF-16 units. Its time runs from the first cue's start to the last one's end.
   A capital never joins, "I" included: it may be somebody else speaking, and a wrong join costs more than one tap.
3. One capital letter and a period is an initial, so it never ends a line. "Was it I. Then" is the accepted cost.
4. A casting already begun does not change, because its lines are stored. `EarCore.signature` is made from the cues, not the lines,
   so it does not move either. Prove that in the test, not in a comment.

**Done when these would fail if it were wrong**

- New cases in `catalog/tests/golden/ear_cast_lines.json`, run by all three stacks: a joined pair; a pair kept apart by a full
  stop, by a capital "I", by a gap of 2,000 ms, and by length; "Anton M. Leader"; and the signature before and after. Each has a wrong
  `control`, as the file does now.
- Count Lunch Kit's lines before and after, and put both numbers in the pull request. If they fall by less than a tenth, stop
  and say so: the cause is something else.

**Skills:** `app-platforms:cross-platform-determinism`, `app-platforms:cross-platform-parity-discipline`.

## Step 4. One class page, in the order of a class period

**What the page is for:** a teacher starts today's reading, and sees who has recorded what.

**The rule it rests on.** PLAYS-DESIGN §12.4: "**The class page follows the period** ... (1) how the class gets in: the address, the
code, the QR code, and Show code for the projector; (2) **Now** ... (3) each play as a card ... (4) Review; (5) Seats; (6) the class
itself." The web does this. PARITY row 242 has Android's still to do.

**What is wrong**

- **iPhone, iPad, and Mac:** the code is not on the page. Show Code and New Code are two plain rows of equal weight, and New Code is the
  one that locks out everybody holding the old code.
- **Android:** there is no Now. Each play has its own Start reading, which is off until the play's record loads, with no reason given.
  Names differ from the other platforms: Casting for Cast, New ear drama for Choose a play. Release and Remove are on every seat row.
- **Android's casting board:** all the seats stand above Parts, so the job the page is for, giving out parts, is below the first
  screen. It writes "1479 words" where every other number has its comma.

**Build**

1. `apple/Shared/ReadViews.swift`, `ClassPageScreen`: the first section is the share card in small, with the address, the code in
   the page-title face, and **Show Code** beside them. Use `ShareCard`'s parts. **New Code** moves to the Class section at the end, and
   still asks first.
2. `ui/screens/ReadScreens.kt`, the class page: share card, **Now**, Plays, Review, Seats, Class. Now has the play (a menu when there
   are several), the mode (Table read, Rehearse, and Record), and one **Start a reading**, or **Rejoin** while this device is in one.
   Each play's card has its name, lines recorded by seat, **Cast**, and **Open**. **Choose a play** is the last row of Plays.
3. While a play's record loads, Start a reading shows the busy mark inside the button. If it cannot load, the button is off, and
   the reason is the refusal's own sentence from `ReadCore.refusal`.
4. A seat row is its name and its state. Release, New PIN, and Remove are in the row's overflow menu, with Remove last in the error color.
5. `CastingBoardScreen`: under the title, the seats are one row that scrolls sideways (the name and "4 lines"), then Parts. Pressing a
   part opens its choice of seats, as now. At 840 dp and wider, the seats are a column beside the parts. Numbers go through the same
   function the rest of the app uses.
6. Names, the same on every platform in that platform's capitals: Show code, Start a reading, Cast, Open, Choose a play, New code.

**Done when these would fail if it were wrong**

- Apple UI test and Android Robolectric test on a class fixture with a code, two plays, and 30 seats: the code's text is on the
  first screen, Start a reading is above the first play, and Seats is after Review.
- `CastingBoardScreen` at 411 by 891 dp with 30 seats: the first part is on the first screen. It fails today.
- The names, read from the three sources and compared, with one wrong name planted as the control.
- PARITY row 242 says which build each was seen on.

**Skills:** `app-method:learner-experience-design`, `app-learning:in-room-presenting`, `app-method:universal-feature-states`,
`app-platforms:ios-production-gotchas`, `app-platforms:android-production-gotchas`.

## Step 5. The cast page opens on a part

**What is wrong.** On an iPad, an open Duo, and the Mac, more than half the page is "Choose a part" until someone does. The December
device pass saw it and called it "wasted width, no defect" (`DEVICE-PASS-APPLE.md:142`). It is the first thing a new ear drama shows.

**The rule it rests on.** R11g, from the owner's own read of the iPad: "series and person pages sit in a narrow column with wide empty
margins". `Relay` already knows the answer: "The suggested part: the largest open part, whatever else is held."

**Build**

1. `apple/Shared/PlaysScreens.swift`, `ProductionScreen`: the part shown is `selected`, else `Relay.firstHeld`, else `Relay.next`, else
   the part with the most lines. Work that out in one static function in `apple/Core/Plays/Relay.swift`, and use it on the Mac too.
2. Showing a part takes nothing. The cast list marks the row whose lines are showing with the system's own selection, and no part
   changes state.
3. "Choose a part" stays only for a play with no parts.

**Done when these would fail if it were wrong**

- `apple/Tests/PlaysTests.swift`: a new production gives its largest open part; one with a held part gives that one; all parts done
  gives the largest. In each, the production's state before and after is equal.
- A UI test at regular width: the pane holds the first line of that part, and no "Choose a part".

**Skills:** `app-platforms:ios-production-gotchas`, `app-platforms:macos-platform-patterns`, `app-method:native-platform-first`.

## Step 6. A show's page reaches its episodes

**What the page is for** (`docs/SCREENS.md`, Show): "choose an episode of one series".

**What is wrong** (iPhone picture is old, and the code is the same). The picture, the name, three buttons, and four lines from
Wikipedia fill the first screen. Newcomers on January 1 took it for "a detail page for the radio drama show Suspense, where you can
resume listening, save or share it, and read about it". Nobody would have found a particular night. Android has no cap on the picture
at all, so a taller picture pushes Play off as well.

**The rule it rests on.** iOS-DESIGN §4.3g: "**The primary action is on a phone's first screen, above the tab bar**". This goes one step
further, for the one page whose main job is the list under the head.

**Changes a rule.** iOS-DESIGN §4.3: "the text in its paragraphs, four lines until More opens it in place" becomes two lines at compact
width. §4.3g gains the show page's own number. The picture stays across the top: the owner asked for that (Decision 081).

**Build**

1. `apple/Core/Catalog/ItemLead.swift`: `headCap(screenHeight:, list:)`, where a page with a list under its head reserves **660**, not 580.
   The least is still 150. `SeriesScreen` passes `list: true`; the others do not. That is 214 pt on the newest iPhone, and 184 on an
   iPhone 12.
2. About is two lines at compact width, with More as now. Regular width keeps four.
3. Android's `ItemLead.kt` gains the same `headCap`, with the same numbers, for every item page's head. Use it where `ItemHeadBoard`
   sizes its window on a phone.
4. The web needs nothing: its description already starts on the first screen. Look again when the apps are done.

**Done when these would fail if it were wrong**

- `ItemLeadTests` and `ItemLeadTest.kt`, the same cases: 874 gives 214, 844 gives 184, 667 gives 150, and an episode page on 874
  still gives 294.
- A UI test on an iPhone 12's size with Suspense: the first season's heading is above the tab bar.
- `purpose.py read` on the new iPhone picture finds the episodes.

**Skills:** `app-data:artwork-presentation-design`, `app-data:catalog-experience-design`, `app-platforms:android-production-gotchas`.

## Step 7. A face is never cut

**What is wrong** (an old Duo picture, and the code is the same). On a closed Duo, Home's picture is a wide, short strip, and the strip
cuts the face at the eyes. `PictureWindow.crop` (`apple/Shared/Grammar.swift:172`) makes the square around the face as wide as the
board, then shows only the middle of it.

**The rule it rests on.** `artwork-presentation-design`: a crop is allowed only where "the face survives".

**Changes a rule.** WEB-DESIGN, Home direction A: "A phone's hero window is the board's width, `min(width*2/3, max(120, screen height -
605))` tall" gains: *unless the face would not stand whole in it. Then the window is a square beside the words.*

**Build**

1. One rule in `ItemLead` on Apple and Android, and in `js/api.js`: given the picture's face box, the window's width, and its height,
   say whether the face fits. It fits when the face's height, as drawn, and 15% more is no taller than the window.
2. When it does not fit, the board is the square of the picture at the leading edge, as tall as the window and never under 120, with
   the kicker, the name, and the facts beside it, and the buttons full width under both. This is the layout `besideFrom` already draws.
3. A label, a wide picture, and a picture with no face box do not change.

**Done when these would fail if it were wrong**

- Golden cases in `ItemLeadTests`, `ItemLeadTest.kt`, and `js/api.test.js`: for the closed Duo's size and a 375 by 667 phone, the face
  box lies wholly inside what is drawn. Run the old crop as the control; it must fail on the Duo.

**Skills:** `app-data:artwork-presentation-design`, `app-platforms:cross-platform-determinism`, `app-platforms:ios-production-gotchas`.

## Step 8. Record's buttons stay in reach on a Mac

**What is wrong.** At 1,024 wide the five facet menus push Join With a Code, Make a Class, and Add a Script behind ">>". The app opens
at 1,180 and can be as narrow as 920.

**The rule it rests on.** `docs/SCREENS.md`, Record, is the only way into a reading or a class for someone who was sent a code.
`macos-platform-patterns` Rule 13: "A row of actions keeps a small fixed set of primaries".

**Changes a rule.** macOS-DESIGN §3.1: "**the facets are toolbar menus** (Voices, Length, Form, Era, Sort, Filters...)" becomes *from
1,300 wide. Under that the toolbar has Filters and Sort, and the other facets are in Filters, which already lists them.*

**Build:** `apple/Shared/RecordScreen.swift:85` and `PlayFacetMenus` in `apple/Shared/PlayFind.swift:29`. Choose by the window's width from
the page's own geometry. A facet that is set still shows as a chip that removes itself above the grid. Class rows begin on the page's
margin with a chevron, as Yours does; on the iPhone and iPad they are plain blue words with no chevron, so give them the same row.

**Done when these would fail if it were wrong:** a Mac UI test at 920 and 1,180 wide finds all three buttons in the toolbar, hittable, and
no overflow button. At 1,400 it finds Voices too. Setting Voices at 920 from Filters changes the count.

**Skills:** `app-platforms:macos-platform-patterns`, `app-method:native-platform-first`.

## Step 9. Android's type, and where facts break

**What is wrong.** Every page title in Android's top bar is in Roboto. The rule is `docs/platforms/design-system.md:94`: "L1 and L2
(`\"face\": \"display\"`) set Big Shoulders on the web, Apple, and Android". And a fact can break in the middle of a word:
"Department S" at the end of a line and "tore" on the next, because `EventLine` joins every word of a fact with a no-break space and stops
at two lines (`ui/Grammar.kt:274`). On Apple the dot between two facts is left at the end of a line, on Stations, Home, and Record.

**Build**

1. `ui/theme/Type.kt`: `titleLarge` in `DisplayFontFamily`, at the size that sits with Apple's. Check every use of `titleLarge` outside a
   bar, and move those to the style they meant.
2. `ui/Grammar.kt`: no-break spaces only inside a fact of 24 characters or fewer. A longer fact wraps at its spaces. A head board's facts
   have no line limit; a row's keep two.
3. `apple/Shared/Grammar.swift:515`: a line never ends in the dot. The Apple TV work has a `DottedFlow` for this behind `#if os(tvOS)`.
   Use it on every Apple platform, and remove the older text.

**Done when these would fail if it were wrong**

- `GrammarRenderTest.kt`: lay out "Lux Radio Theater at the Department Store" at 300 dp, and read the line ends. None is inside a word.
- An Android test that reads the top bar title's font family on Home, a show, and a class.
- An Apple test that lays out Dangerous Assignment and File 72 (The Balkans) at 240 pt, where no line ends in the dot.

**Skills:** `app-method:mobile-first-density-design`, `app-platforms:android-production-gotchas`, `app-platforms:ios-production-gotchas`.

## Step 10. Say what is happening

**The rule it rests on.** `universal-feature-states`: "Every list, grid, search, sheet, or feature with content that loads must define
behavior for four states". And DESIGN-COPY-REVIEW, question 2: "Is there one clear main action?"

**Build**

1. `apple/Shared/SharedPlaysViews.swift:466`, `PeopleSheet`: blank while the record is missing. Loading is the system's progress view
   after 300 ms. Offline is "You're offline." and Try again. Nobody yet is "Nobody has joined yet." and **Invite**.
2. **Next**, **Join**, and **Add a Screen** on the iPhone's Your Parts, Join, and Add a Screen are gray list rows. They are the one thing
   those pages are for, so use the filled button the class page uses (`.pageAction(primary: true)`), full width. Off until the code is
   whole, as now. The words on Join are settled (`docs/progress/JOIN-PLAN.md:86`) and do not change.
3. The iPad's Now Playing gives half its height to "Up next" and one sentence when nothing is queued. With an empty queue, draw no pane and
   center the player; **Up next** appears with the first episode added. Android's Now Playing lists what is queued under the controls,
   which it does not do now, and does not offer Add to queue for the episode that is playing.
4. The Mac's Join sheet is sized to what is in it.

**Done when these would fail if it were wrong:** a unit test on `PeopleSheet`'s state for each of the four; a UI test that the filled Next is
the last control above the keyboard at 375 by 667; and an Android test that Now Playing with two queued episodes draws both.

**Skills:** `app-method:universal-feature-states`, `app-method:native-platform-first`, `app-platforms:ios-production-gotchas`,
`app-platforms:android-production-gotchas`.

## Step 11. Small things, in one change

Each is a line or two. Each needs a picture before and after.

| What | Where | The check |
| --- | --- | --- |
| A person's mark is the first and **last** words, so Arthur Q. Bryan is AB, not AQ. Leave out Jr., Sr., II, and III. A show keeps its first two words | `monogram` in `js/api.js:255`, `apple/Core/Catalog/GrammarRules.swift:16`, Android `data/GrammarRules.kt:12`; WEB-DESIGN §6.4r | the same cases in all three: Arthur Q. Bryan, William N. Robson, Sammy Davis Jr., Cher |
| A person's page says what they did, from the catalog's credits: "Cast · Writer". Newcomers said the page gave no way to know who he was. iOS-DESIGN §4.13 stays true: "No bio is written" | the head's kicker on the person page, every platform; `PersonRole.title` | a person with cast and writer credits shows both, most credits first, at most three |
| The title is shown twice, in the bar and in the head, on a show, a person, an ear drama, and a play. Draw the bar's when the head has scrolled away, as Android's episode page does | `ListScreens.swift`, `PlaysScreens.swift`, and the Android screens | a UI test: no bar title at the top, and one after a swipe. VoiceOver still reads the page's name |
| On an iPhone the script begins on its second page, and the first holds the title and the parts alone. The web's "front ... opens the flow". Begin the script under the front when a heading and two speeches fit there. An act still opens a page | `apple/Core/Plays/ScriptPagination.swift:461`; iOS-DESIGN §4.15 | `ScriptReadingTests`: The Reckoning's first line is on page 1 at 402 by 874; Hamlet's Act 1 opens page 2 |
| Android's Stations writes two times, "1:00 PM · 7:00 PM ET", with no word on either. Keep the time it plays here. The first broadcast's time is on the episode's page | `ui/screens/RadioScreen.kt`; WEB-DESIGN §6.4f says both, so change it there first, on every platform | a row has one time |
| Stations opens on Tonight, which cannot be played until its evening starts. Newcomers who wanted to know what they would join pressed its arrow and missed the line under each station. Put Tonight first only while it is on; before that, under the stations | `apple/Shared/RadioScreen.swift`, `ui/screens/RadioScreen.kt`, `js/app.js`; iOS-DESIGN §4.9 says "Tonight in 19xx first", so change it there and in WEB-DESIGN §4.9 | the first row has a play button at noon, and Tonight is first during its hours |
| A rail of shows on an iPhone's person page stops at the margin. Let it run to the screen's edge, as Home's do | `ListScreens.swift`, `PersonScreen` | the last tile's `maxX` passes the margin |
| Library's two sides on an iPhone stand 47 px in from the title. iOS-DESIGN: "The title and the search field stand on the page's margin" | `LibraryScreen` | both `minX` are equal |
| Android's Library tab is a bookmark, and the other platforms have books | `ui/AppRoot.kt:80` (`Icons.Filled.Bookmarks`) | the icon is `LibraryBooks` |
| On an iPad held sideways the clock and battery stand on top of the toolbar on Home, Now Playing, and the studio. **Old pictures.** Retake one first: if it is the capture and not the app, fix the capture instead | the capture, or `apple/iOS/ContentView_iOS.swift` | a UI test: the toolbar's `minY` is at or under the top safe area |

**Skills:** `app-method:mobile-first-density-design`, `app-data:catalog-experience-design`, `app-platforms:cross-platform-determinism`.

## Step 12. Parity gaps still open

From `PARITY.md`, checked against source on January 1. Read the row again before building: two of these may be stale.

| Gap | Where | Next |
| --- | --- | --- |
| An episode's hour ("9:00 PM ET") is in the apps and not on the web | web | `API.episodeFacts`; the rule is WEB-DESIGN §6.4d2. Small, so do it with step 9 |
| Clear this device also clears the listening history | iOS, macOS, Android | ask nothing; the web's words |
| Keyboard shortcuts for a phone or tablet with a keyboard | Android | the web's list, with the system's own shortcut helper |
| Now Playing in two panes on a wide window, with Up next | web | after step 10.3, so the two agree on an empty queue |
| The opening speeches on a play's tile | web, iOS, macOS | the Android one is the pattern |
| The Mac's Reading menu has no commands for what the window can do | macOS | `macos-platform-patterns` Rule 12: "Every command is in the menu bar" |
| Everything on the television | tvOS | its own plan, TV1 to TV8 |

**Skills:** `app-platforms:cross-platform-parity-discipline`, and the platform's own skill.

---

## How the app scores today

Nielsen's ten, out of 5, across the platforms seen. 38 of 50.

| | Score | Why |
| --- | --- | --- |
| Status is visible | 4 | Progress, sync, and live are plain. A few sheets are blank while loading (step 10) |
| Speaks a person's language | 5 | Plain names throughout |
| Control and freedom | 4 | Undo in casting, and dialogs before deleting |
| Consistent | 3 | The class page, cast names, and Android's type differ (steps 4 and 9) |
| Prevents errors | 4 | New Code stands beside Show Code (step 4) |
| Seen, not remembered | 3 | The search field is hidden on a phone (step 1) |
| Quick for those who know it | 4 | Mac menus are broad. Android has no keyboard shortcuts |
| Only what is needed | 3 | A chart, a large mark, or a full picture comes before the list people came for (steps 1, 6, and 7) |
| Recovers from errors | 4 | Refusals are sentences with something to do |
| Help | 4 | The app is plain enough to need little, and Support is there |

## What was looked at and left alone

- **Home** on the iPhone, iPad, and web, **Library**, **Search** on a wide web page, **Record** on
  the iPad and web, the web's class page, and the web's class code page do their jobs. Leave them.
- **Join's words** explain two kinds of code. They are long, and they were chosen after people got them wrong. Leave them.
- **Today's Scene** on Android once showed a play for 14 voices. That was the small catalog the pictures are taken with, not the rule.
- **Most downloaded first** is the right first list. The newcomers who missed it could not see it.

## Still not known

- No picture exists in dark mode or at the largest text sizes, so nothing here says those are right. Step 9 changes type on
  Android, so take both there first.
- The picture list has 944 pairs of a screen and a device, and none has passed yet. Most sheets and small screens were seen only
  side by side at a small size, so they have no verdict.
