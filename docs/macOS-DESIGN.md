# Ear Drama macOS design (binding)

**Binding.** Quote the rule number before proposing any new window,
sidebar section, menu command, sheet, or toolbar item on the Mac. If no
rule fits, propose a new rule first, then the feature
(`binding-design-doc-discipline`). Companion to `PARITY.md`,
`docs/CATALOG-CONTRACT.md`, `docs/WEB-DESIGN.md`, `docs/iOS-DESIGN.md`,
`docs/tvOS-DESIGN.md`, and `docs/ANDROID-DESIGN.md`. Where a rule here
inverts a sibling's or the template's, §11 says so.

Seeded 2026-10-22 from `docs/templates/MACOS-DESIGN-template.md`. The
template's Part A (a Mac-exclusive heavy feature) does not apply: Ear
Drama's Mac app is the shared parity face only, so this doc follows the
web doc's numbering and keeps the template's Part B rules where they
fit. It describes what is built in `apple/macOS/ContentView_macOS.swift`,
the screens it shares with iOS in `apple/Shared/`, and `apple/Core/`.
Mechanics live in `macos-platform-patterns`.

## §1 Principles

- **§1.1 The Mac is a pointer, keyboard, menu bar, resizable-window
  app**, never the iPhone app resized. Same verbs as every platform
  (`docs/WEB-DESIGN.md` §4), Mac idioms: a split view, the menu bar with
  key equivalents, tooltips, more than one window.
- **§1.2 One shared data plane.** `CatalogStore` and `APIClient.shared`
  in `apple/Core/`, exactly as on iOS (`docs/iOS-DESIGN.md` §2). Views
  never open the database or call `URLSession`.
- **§1.3 Depth is at most two from a sidebar section.** Section, series,
  episode. A transcript is its own window, not a push.
- **§1.4 Only essential words on screen** (AGENTS.md); no list or blurb
  written by the app (R13).

### §1.5 The shared rules as they bind the Mac

Stated once in `docs/WEB-DESIGN.md` and `docs/iOS-DESIGN.md` §1.7; the
Mac uses the same Core, so the same code holds them:

- **R1** the date leads every episode row, oldest first; **R5** Versions
  on Detail; **R11** typographic rows with served art (Decision 069: the
  shared `ArtTile` on rows that mix series, `FaceFigure` beside the series
  and Detail headings, `CreditFace` on cast lines, the series' tile in the
  transport bar, and the system Now Playing artwork, as iOS-DESIGN R11);
  *D3-4: the transport bar's tile is the grammar's `PictureWindow` (40 pt, the show's picture, else
  its star's, else the title block) and its text is the title over an `EventLine`.*
  **R11a** faces lead, as iOS-DESIGN R11a: the series page, Detail, and a
  person's page open with `FaceHero` (the print beside its label inside
  276 x 240 pt, or the plate for a wide picture, at most 320 pt tall; no
  wash or bars (owner, 2026-10-28: *"I think you can find better solutions for different aspect ratios of images, then just blurring and black bars."*; `artwork-presentation-design`)), the Mac's rows keep
  the 40 pt tile, and an evening's aired slot leads with its tile; the
  tile, `CreditFace`, and the system Now Playing square center on the
  published face, as iOS-DESIGN R11a (V4), a wide picture without one
  left uncropped;
  **R11b** one grammar, as iOS-DESIGN R11b (owner, 2026-10-29: *"the design is still not uniform for all different levels of content (some with images, some without, some with more information, some with less). We need to a design approach that evens out all of the inconsistencies and make the app look like one complete thought."*; `catalog-experience-design` rule 11; D3-1): the same
  `apple/Shared/Grammar.swift` components, the pointer's hover lifting a
  tile's board, never a stripe;
  **R11c** Home and Browse as iOS-DESIGN R11c (owner, 2026-10-29: *"Having more shows is better, so 5."* and *"I like the bulky blocks and colors of The Sleeve and I like the data visualization options of the Almanac."*; D3-2): shows are series of five or more episodes, the day board and its years strip, that night's tiles, Most downloaded, and Browse's count line, decade by genre field (beside the grid, always regular width) and tile grid; tiles hover-lift, the grid is reachable by keyboard;
**R11f** Now Playing's people and Voices (D3-9; owner, 2026-10-30: *"It has to look good and use native design and apis on the given platform."*; the shared text, WEB-DESIGN §6.4f). Now Playing draws **On the air** (the credited performers as round faces, portrait else monogram, each opening the person) and **That night on the radio**, the night in order (WEB-DESIGN §6.4f2 is the shared rule; `CatalogDatabase.sameDay`): each a grammar row whose visual is the hour block, else the show's window; this episode is filled and barred, with the accessibility value "This episode"; **All of that night** is a button under the rows. It stands in the "On the air" popover and on the episode page after Cast and credits. **Voices** is Browse's second scope (Shows, Voices, Ear dramas) and Home's "Most heard voices" rail with All: `CatalogDatabase.voices` behind a column-exists guard, round faces over the name and the episodes, each opening the person's page; a catalog without the table draws neither. The Mac has no Now Playing sheet: the transport bar's "On the air" button (person.2.wave.2) opens a popover with the two sections; a face or a row closes it and opens the page in the window.
**R11h** An episode opens its show, and a show says what it is (owner, 2026-11-09: episodes felt "totally disconnected from any recurring show"; "an entry point to know whether or not they should listen"). As iOS-DESIGN §4.3 and §4.4 in the Mac's idiom (a full date on the episode page carries its weekday): Detail's head board is the link to the show, its name ending in a chevron; the transport bar's show name is a link (`.link` style) that opens the series page in the window, and the "On the air" popover leads with the show's row. The series page's meta line adds "With" the star; **About** (`series.about_text`) sits under the board at a 720 pt measure, four lines until More, the source line opening `about_url` in the default browser. "Read the script" (`episodes.script_url`, through `ScriptAccess.reading`) opens the source's page in the default browser, the source named under the button. Versions never say "Recording 2", and the unclaimed rights line is not drawn.

**R11i** A broadcast was a night (bible B12; iOS-DESIGN §4.4a, WEB-DESIGN §6.4d2): the episode's facts line is date, hour, network, sponsor or "Sustaining", length, and the hour always says **ET**; Audition and Rehearsal join each copy's labels; Broadcast history is a `DisclosureGroup` under About at the 720 pt measure, closed, absent when empty; the radio window's facts read the same. The transport bar stays show and date.

**R11j** A run opens its episodes (bible B25; WEB-DESIGN §6.4d3, iOS-DESIGN §4.4b). A Broadcast history row with broadcasts is a plain-style `Button` across the measure (hover highlight from the system, Full Keyboard Access reaches it), the count in caption under the words; the season sections give way to one section headed by the row's words with the count and **All episodes**, and the page scrolls to it. Esc does nothing new.

**R11e** Browse's A to Z jump (owner, 2026-10-30: *"We are building for each specific platform. It has to look good and use native design and apis on the given platform."*; *"Yes, add a letter jump"*): a row of letter buttons (`LetterRow`) under the decade field scrolls the List to a letter's section; the rest as iOS-DESIGN R11e.   **R11d** series and episode pages in direction D, as iOS-DESIGN R11d
  (WEB-DESIGN §6.4d): the head board, one button row that never wraps
  apart, On the air as round faces that lift on hover, Cast and credits
  folded; the toolbar keeps the series' download menu, the menu bar and
  keyboard commands are unchanged;
  **R12** brand is chrome only;
  **R13** shelves are the catalog's `meta.listenShelves`, in order
  (`docs/iOS-DESIGN.md` R13).
- **R15 and Decision 067**: volume leveled on the device by the shared
  `VolumeLeveler` tap (iOS-DESIGN §1.7); "Level volume" sits beside the
  sleep timer in the player bar.
- **R16**: "Automatic transcript" is the label on the menu item, the
  toolbar button's tooltip, and the transcript window's subtitle.
- **R18**: speed, the sleep timer, and skip are on the transport bar and
  in the Controls menu.
- **R20**: the sleep timer's order is "End of this episode", 15, 30, 45
  minutes, 1 hour; it fades, and once fired nothing starts until Play.
- **R21**: every control has an accessibility label and a `.help`
  tooltip.
- **The rights line** is the projection's words; unclaimed reads "No
  rights claim known. Removed on request." and is never public domain.

## §2 Scenes and windows

- **§2.1 The main window** is one `WindowGroup` (`apple/App/EarDramaApp.swift`)
  whose title is the episode playing, or "Ear Drama" when nothing is. It opens
  at 1180 by 780 and stops at 920 by 560, so the transport bar never crushes
  the split view.
- **§2.2 The transcript window** is a second `WindowGroup`, id
  `transcript`, opened with a `TranscriptRef` (title and URL), default
  560 by 680, at least 360 by 320, titled with the episode and
  subtitled "Automatic transcript" (`TranscriptWindow_macOS`,
  `apple/Shared/TranscriptViews.swift`). It sits beside the main window
  while the episode plays, which is why it is a window.
- **§2.3 No Settings scene.** Nothing in 1.0 is a preference: speed and
  the sleep timer live on the player (R18).
- **§2.4 Closing the main window keeps playing**, as Music does. The
  episode belongs to the app's one `AudioPlayer`, not to the window, so
  the red button closes the browse window and the sound goes on, driven
  from the Controls menu, the media keys, and the system's Now Playing
  item, all of which work with no window open. Reopening from the Dock
  shows the transport bar on the episode still playing, never a second
  copy. Stop is the person's: Pause, or quitting the app. This inverts
  template §B13 on purpose (§11.6).

## §3 Navigation shell

- **§3.1 Four sidebar sections, hard set** (Decision 092, owner 2026-11-28:
  *"Can we combine the search and browse functionalities? It seems strange to have all of the filters without the ability to search and it seems strange to search without the ability to filter. I don't know that we need two different surfaces/pages at all."*; over Decision 075, owner
  2026-11-14: *"It is entirely unclear what the app is or how to use it
  easily"*): Home, Search, Record, Library, in `AppTab` order
  (`apple/Core/Store/AppStore.swift`), ⌘1 to ⌘4 in the Go menu (§5.5).
  Search holds Browse (§4.0).
  Home follows Decision 105 (iOS-DESIGN §4.1): On the air, two Resume cards with History, the dial, then the rule rows.
  *Replaced* (2026-12-26): a Continue row.
  Home is iOS-DESIGN §4.1 as a `WidePage` (§4.0a): On the air, Continue,
  then the rule rows (no doors, Decision 089).
  **Stations** is pushed in Home's stack (On the air's All Stations) and **Surprise** by Home's toolbar button (⇧⌘S in the Go
  menu); neither is a sidebar section. **Record** is iOS-DESIGN §4.14 as
  a `WidePage`: Yours (two rows, then "All N"; a row says how far it got; iOS-DESIGN §4.14, 2026-12-26; the toolbar keeps Add a Script in words), Today's Scene, Your Scripts, the plays, Made here. Finding a play (B31 §3.7, owner 2026-11-26: *"We need to research a FAR BETTER way of searching for and finding a play that you might like to perform/record. I'd love to see themes and collections for plays and different ways of finding plays to read or record."*): the search
  field is the window's toolbar field (`.searchable`, "Titles, authors, characters, lines"); **the facets are toolbar
  menus** (Voices, Length, Form, Era, Sort, Filters; each value with its count; Filters a 420 by 520 sheet), so the
  page under them is the ways in and the grid alone, the grid a page of 60 tiles at a time with Show more; a scene
  card opens **that scene's production** window, made on the first click (*Replaced* 2026-11-26: it opened the script's
  window at its line), its Read button and a found line open the script's own window at that line; the four rules of a scene's production (PLAYS-DESIGN §2.12, binding here): (1) its cast sheet lists only the parts with a line in the range, and its voices and minutes are the range's; (2) Done means every line of those parts in the range has a chosen take, never the whole play; (3) Listen Through, export, Read together and Share hold only the range, a cue outside it is out of the mix, and its title is the play's with the heading ("Adelphi, Scene II"); (4) a revision that moves either bound drops the range and says so ("The scene's lines changed. This production is the whole play now."). A production without a range is unchanged.
  The script window is `ReaderWindow_macOS.value`, the script id and
  "#line". *Replaced* 2026-11-26: "the plays under the chip bar". "Record This" beside Play on a play's page, or on an episode
  whose `script` is set, opens the production's window; Library still
  lists Ear dramas. A new section amends this rule first.
  - **Today's Scene and Made Here leading** (Decision 079): Home and Record
    take iOS-DESIGN §4.1's Today's Scene card and Made Here rule in the
    `WidePage`; Try a Line opens the production's window on the answering
    voice's first line (§4.5), Read the script's window (§4.7). Signed out,
    a second ear drama asks for an account in a sheet, as iOS (§4.5d item 5; a class's work never counts).
  - *Pending port* (2026-11-15 design review): the heading and the kicker of
    iOS-DESIGN's pending Home note.
  - *Replaced* (2026-11-28, Decision 092): "Five sidebar sections, hard set ...
    Home, Browse, Record, Search, Library, in `AppTab` order ... ⌘1 to ⌘5 in the Go menu".
  - *Replaced* (2026-11-14, Decision 075): "Six sidebar sections, hard
    set (Decision 068 ...): Home, Browse, Stations, Surprise, Search,
    Library ... ⌘1 to ⌘6 ... Plays are rows in Browse and Search".
  - *Replaced*: "Six sidebar sections, hard set: Listen, Series, Radio,
    Plays, Search, Library ... Radio follows Series as on the web and is
    ⌘3."
- **§3.2 One `NavigationSplitView`.** The sidebar is a selectable `List`
  of the sections (180 to 210 pt); the detail column is one
  `NavigationStack` bound to the selected section's path and re-created
  per section (`.id(store.selectedTab)`), so each section keeps its own
  path. Every stack applies the shared `routeDestinations()` registry.
- **§3.3 Search's field lives in the toolbar** (`.searchable(placement:
  .toolbar)`, ⌘F focuses it) over the shared `SearchScreen` (§4.0): Browse with the field empty, the shared
  `SearchResultsList` narrowed by the chips with words in it, so its sections are
  iOS's (iOS-DESIGN §4.5: Aired, Episodes, Automatic transcript).
- **§3.4 Everything external lands in the inbox**, drained by `RootView`
  (the same rule as iOS §3.5).

## §4 Surfaces

The four screens are iOS's (`apple/Shared/ListScreens.swift`); a List on
the Mac is already a Mac list, with context menus on right-click. What
each holds is `docs/iOS-DESIGN.md` §4.1 to §4.6, and the Mac differs
only here:

- **§4.0a Pages are pages, lists are lists (R11h).** Home, a series, a person,
  and an episode are `WidePage`s on the Mac, never a `List` (Mac audit,
  2026-11-04: Home's tile grids drew one point tall). A macOS `List` row keeps the
  height of its first measure, so anything that learns its width after layout
  (`ShowGrid`) stays collapsed; a `ReadableColumn` around a `List` also clipped the
  toolbar's hairline and the scroller to the column. The head board and the rows
  share one left edge. Rows run two across at 700 pt and three at 1320 pt, each a
  phone's measure (iOS-DESIGN R11g); an episode's page keeps a 960 pt measure.
  Search is a `WidePage` too, its sections two across. Stations is a `WidePage` of
  two panes, the stations beside tonight's listing, stacked when narrow; Surprise's
  picks stand side by side as the window allows. Library stays a List.
  Automatic transcript is a page button in the episode's button row, and a
  recording is a row, not a button shape.
- **§4.0 Search holds Browse** (Decision 092) as iOS's (`docs/iOS-DESIGN.md` §4.2): the toolbar's field, then the
  scope bar and the one Filters control (iOS-DESIGN §4.2b), in a `safeAreaBar` under the toolbar; Filters opens a
  **popover** (340 by 460 pt) of the same facets and counts, and the set values are chips beside it; typed, the
  choices count the query's matches, and People and the plays leave while a filter is set. **Resume** leads Home
  (iOS-DESIGN §4.1, December 2026 audit WK-10): a wide row under the heading "Resume", pressed to continue.
  - *Replaced* (2026-11-28, Decision 092): "**§4.0 Browse** is iOS's (`docs/iOS-DESIGN.md` §4.2): the same chips,
    "Sort: Most downloaded" by default, in a `safeAreaBar` under the toolbar."
- **§4.1 The transcript opens a window** from Detail, the transport bar,
  or the Controls menu (§2.2), never a sheet.
- **§4.1c The words follow the voice** (B19). WEB-DESIGN §4.5a, rules 1 to 5, in the transcript window, drawn as
  iOS-DESIGN §4.7a: the lit row follows while the main window plays; a scroll of the window's own stops it, with
  **Back to the line** at the foot; a row is a button, reached and pressed by keyboard under Full Keyboard Access.
- **§4.1r Home reads as one thing** (Decision 081, owner 2026-11-19: *"the home screen ... still reads like a long list of items that feel unrelated ... The goal is to have the home view feel more cohesive and inviting from the moment that you open the app."*; rulings: "Home: all of R3a §4.1", "label art C on every platform"). The shared rules are WEB-DESIGN §4.2r 1-8 and
  iOS-DESIGN §4.1r; the Mac differs only in being a `WidePage` (§4.0a): the hero spans the page's
  first column at tier L with the dial of genre stations under it, and rails keep the show tile's
  one window size at every window width (more tiles, never bigger ones). Built in Round 3 V6.
- **§4.1b Better voices, at first use (never at launch, I017)** (Decision 090; owner, 2026-11-26: *"Can we also ensure that the app download remains small, but that we start working on a onboarding for the app that allows for people to download the better quality voices for their chosen device?"*; PLAYS-DESIGN §2.8 rule 13 is
  binding and quoted: *"One step, skippable, never forced. A platform sheet over the app (never a page,
  a flow, or slides) headed Better voices"*). iOS-DESIGN §4.6b in the Mac's idiom: a window-modal
  `.sheet` on the main window (never an app-modal alert or a separate window), a `Form` 420 pt wide
  with the fact line, `KokoroControls`, and **Not Now** as the cancel action (Escape) and **Done** as
  the default action once ready. The Mac adds the system-voices line when no `.enhanced` or
  `.premium` English voice is installed: "Better system voices are added in Settings." with **Open
  Settings**, which opens the Accessibility pane (§4.5c's URL). Same `VoicesOffer` record and doors.
- **§4.2 Downloads** are the same background `URLSession`, the same
  series Download menu (in the toolbar), and the same Downloads place
  pushed from Library's row as iOS (`docs/iOS-DESIGN.md` §4.3, §4.6,
  §4.8); a row's Remove is on right-click. H5 (December 2026): the place is
  iOS's whole (storage bar, Wi-Fi only, the run with Pause, Resume, Try again
  and Cancel, row states, Undo after a single Remove, Remove all (N), the empty
  "No downloads." with Find episodes, which opens Search); on a Mac a row's
  Try again and the run's buttons are borderless buttons in the list. Only clean episodes download
  (Decision 071, amended 2026-12-01 after the Mac 1.2.8 rejection under
  Guideline 5.2.3): the menu bar's Download Episode is absent for an
  unclaimed episode, as the episode page's Download is. Library is iOS's list (§4.6, direction B, owner 2026-11-23): the same `List` with a `Picker(.segmented)`, Listening | Making, remembered (`ed.library.side`), the same Up next, Shows you follow (right-click a tile for Unfollow), History and Downloads lines, Productions grouped by play (a production opens in its own window), Classes, and the foot "Account and preferences" (Account, Voices disclosed in place, Export my data, About Ear Drama, whose Credits, Privacy and Take-down requests are `Link`s here as well as in the Help menu); an empty part is absent, with no header or caption. A download is played, never
  exported.
- **D3-8** (D3-8, 2026-10-30) Stations, Surprise, Search's people and a person's page follow WEB-DESIGN §6.4f in this platform's idiom: the same views as iOS-DESIGN's D3-8 note, in the detail column at the readable measure; hover and the pointer are the platform's own.
- **§4.3g Item pages wear Home's hero** (Decision 081, Round 3 V7; owner, 2026-11-19: *"We need to continue making the app more visually appealing, both from the home screen perspective ... and the individual item perspective."*). As iOS-DESIGN §4.3g in the Mac's idiom: the same
  `ItemHeadBoard` heads a series, episode, person, play and ear drama page inside the `WidePage`, always at the 320 pt
  beside-the-words column (a window is never narrower than 560 pt) or, for a wide picture, as a plate; the buttons sit under the
  board, not on it; the gallery row is 200 pt tall and scrolls with the trackpad; a caption's credit opens the evidence in the
  default browser.
- **§4.3 Stations** is iOS's `RadioScreen` (`docs/iOS-DESIGN.md` §4.9) in
  the detail column: the same stations row (Tonight, then each genre
  station, each with what is on now and Listen live), slots, times, gaps,
  and Listen live on the one `LiveRadio`. A slot's Play is a borderless button the pointer
  reaches without opening the episode; the listing's credit is a link
  the default browser opens. Space pauses as anywhere (§5.3), and a
  pause ends listening live.
- **§4.3b Home kept on disk and the radio download** are iOS-DESIGN §4.1h and §4.9b unchanged: the snapshot is in the app's Application Support, and the Download menu sits in the right pane's evening heading.
- **§4.4 The account is Library's last row**, as on iOS
  (`docs/iOS-DESIGN.md` §4.10), pushed in the detail column: not a
  Settings scene (§2.3 holds; an account is not a preference) and not a
  menu item. Signed out it is iOS-DESIGN §3.6d's centered column, never a
  card. Sign in with Google opens the system's web authentication
  sheet (`ASWebAuthenticationSession`, PKCE, no third-party package). Sign Out asks about this Mac's
  listening (Decision 099; iOS-DESIGN §4.10's dialog and merge rule, "on This Mac").
- **§4.6 A person** is iOS's `PersonScreen` (`docs/iOS-DESIGN.md`
  §4.13) pushed in the detail column from a credit on Detail or from
  Search's People; the order Menu is in the toolbar, and a row's Play is
  on right-click.
- **§4.5 An ear drama** is `docs/iOS-DESIGN.md` §4.12 in the
  production's window: any open part can be taken, the suggested one
  prominent; recording needs no account (Decision 079; *replaced*
  2026-11-15: "Start Recording needs an account and offers the same
  sign-in buttons in the window"), and a production left with no take is
  deleted when its window closes (PLAYS-DESIGN §2.3 rule 3a); Listen Through runs live at any time;
  Export appears whenever the play is complete (*Replaced* 2026-12-18, §4.5d item 4: a Recorded play leads with
  Play, Share and Save a Copy…).
- **§4.5b Making a part** is `docs/iOS-DESIGN.md` §4.12b (D3-6; owner ruling 4,
  quoted there) in the production's window: the same head board, part cards,
  three modes and native segmented control. The window is wide, so the scene
  stands between the left rail "In this scene" and the right rail with this
  line's aids and the keys. Keys (the Recording menu, kept as `.commands` and
  `FocusedValues`): Space records, stops or pauses a run; Return keeps (Keep N
  takes in a run's review); R records again; up and down arrows (left and right
  in the dock) move by line, and in Line by line the selection. Run-up keeps
  Shift-Command-R. Nothing opens the microphone at launch.
- **§4.5c The voices on the cast sheet** is `docs/iOS-DESIGN.md` §4.12c (Decision
  076 S2; PLAYS-DESIGN §2.8) in the production's window: the voice is a pop-up
  `Menu` in each part's row (the voices by quality, then "Not read" for directions and
  sound) with "Voice Settings…" opening an inspector popover (Speed and Pitch
  `Stepper`s, each voice's Hear button reading the part's first line). The footer's
  path is System Settings > Accessibility > Read & Speak (or Spoken Content) >
  System Voice > Manage Voices; the footer's **Open Settings** opens
  `x-apple.systempreferences:com.apple.Accessibility-Settings.extension` (the
  Accessibility pane; the pane's own name and an anchor to Spoken Content are
  UNVERIFIED on macOS 26, R2 §2.7). Built 2026-11-14 (PARITY 🚧): the chip is a `Menu`
  in the part card, "Voice Settings..." opens the picker `Form` in a popover.
  **Downloaded** (Kokoro, S6e; `docs/iOS-DESIGN.md` §4.12c's paragraph is the shared
  text): the popover `Form` carries the same "Downloaded" section (Download Voices with its
  size, progress and Cancel, the 28 voices with Hear buttons, Delete Downloaded Voices, the
  attribution footer), and the row's pop-up `Menu` lists the downloaded voices after the
  system ones once they are here. Same engine and flag as iOS; the Mac bench is the same door
  (`APP_KOKORO_BENCH=1` in the launch environment).
- **§4.5a A shared ear drama** is `docs/iOS-DESIGN.md` §4.12a (PLAYS-DESIGN
  §11.7, binding: the same verbs and words on every platform) in the
  production's window: Share, Invite, Upload, and People sit in the cast
  sheet's sidebar above the parts (Publish joins them only when the consent
  screen ships, Decision 072); a part's Put Down, Leave Silent and Record Again are in its
  row's menu and on right-click (*Replaced* 2026-12-18, §4.5d item 1: Done with This Part, Release, Open Part;
  Share and Upload in the sidebar are Invite alone, takes send themselves); People is a sheet on
  the window. Coming back to the app re-reads the record. The invitation shows in
  Library's Ear dramas in the main window, and Open or Take Part opens
  the production's own window.
- **§4.5d The December 2026 rulings on making** are iOS-DESIGN §4.12d in the Mac's idiom (owner 2026-12-18;
  Decisions 097 to 100; PLAYS-DESIGN §2.13, §2.14, §2.15, §4.3 binding). Where §4.5, §4.5a, §4.5b or §4.7 says
  otherwise, this is the rule. What differs on a Mac:
  1. **A part's row**: **Put Down**, **Leave Silent** and **Record Again** are in the row's menu and on
     right-click, as Done with This Part, Release and Open Part were; **Take Part** and **Record** stay
     on the row. Choosing another part in the cast sheet while one is recording ends that take (kept, as a
     closed window keeps it) and opens the new part in the same place: a production has one window.
  2. **Done** is the inspector's and the dock's primary button when the part is whole, with Return as its key;
     it returns the production's window to the part's lines; in the **Recording** menu Return's item reads **Done**
     then, and **Keep** in a review. The **Recording** menu loses Done With This Part and
     gains **Microphone…**, which opens the check.
  3. **The microphone check** names the input (Core Audio's device name, `MacInput.name`) and,
     when the Mac has more than one input, offers them in a `Picker` (a pop-up menu); the route is read from
     the default output device (headphones or not). The rest is iOS's.
  3a. **What leads** is iOS-DESIGN §4.12d item 6a: Record on a held part is ink only when it leads, otherwise
     outlined. The first Invite draws the link row (Share Link is a `ShareLink`); a Mac does not open the picker by
     itself.
  4. **The finished block**: Play, Share (`ShareLink`, the sharing picker) and **Save a Copy…**
     (`.fileExporter`, the save panel, `{title}.m4a` proposed). File > **Save a Copy…** (Shift-Command-S) and
     File > **Share…** are enabled in a Recorded production's window.
  5. **A second ear drama** and **Sign Out**: iOS's sheet and dialog.
- **§4.7b One window for recording (2026-12-20, I075; replaces the earlier "bring the production's window forward")**: a production's window holds the cast sheet at its left (an `HSplitView`, 280-380 pt) and, when a part is being recorded, the reader with the studio as its inspector (§4.7) at its right; no part open shows the part's lines. Record and Take Part on the cast sheet, Record in a reader window, and a Record door elsewhere (`StudioOpen.open` hands the part to the production's window through `AppStore.studioRequest`) all land there, so a Mac never shows a cast window, a reader window and a studio window at once. While the studio is open the reader has no Contents column, as on iPhone and iPad (2026-12-28: cast sheet, contents, page and inspector left the page no width at the default 1360 pt, and the app quit). Done returns the window to the part's lines and keeps it open. Closing the window with a take on finishes the take and keeps it. A finished drama's read-along (§4.7a) still opens the Studio window: it records nothing. **Recording > Run-Up** (Shift-Command-R) is in the menu with Record, Keep and Record Again.
- **§4.7a Read along** (PLAYS-DESIGN §2.11, rewritten 2026-11-23; iOS-DESIGN §4.15a is the same view and
  model): the production window's Read along is the reader reading along at once; the word heard is marked in
  the speaker's hue and the pages turn themselves; the transport is the reader's bottom bar with words (the
  speaker, Previous Line, Play or Pause, Next Line, the Speed menu, Stop, the page count). **Keys**: Space plays
  and pauses (the Reader menu's Turn Page gives Space up while a read-along transport shows), Option-Left and
  Option-Right step a line; the arrows still turn pages, which stops the turning, and **Back to the Line** (in the
  bar's place above the transport) returns. A finished ear drama's page opens the same window on the library's
  script (`StudioTarget.drama`), the item's line files as the transport (PLAYS-DESIGN §2.11 rule 11).
- **§4.7 The script reader** (Decision 076 S1; PLAYS-DESIGN §2.7 binding on
  the verbs; `docs/iOS-DESIGN.md` §4.15 for the shared SwiftUI view; port spec
  `docs/research/design/R2-reader-port-brief.md`). **Read** on a play's page,
  Today's Scene and each Record tile opens the script in **its own window**
  (`WindowGroup(for: ScriptReaderID.self)`, one per script, restored with the
  window), never a sheet: a Mac reads in a resizable window. A `NavigationSplitView`
  with **Contents** as the sidebar (acts with their scenes, the one holding the
  position selected, then the **Words** section of PLAYS-DESIGN §2.7 rule 11
  when the script uses any; toggle with the standard sidebar button) and the pages as
  the detail; the toolbar carries **I'm Playing** (a `Picker`), Next Line, Hide
  My Lines, Search (`.searchable` in the toolbar, results as a popover list) and
  Text (a popover: size, spacing, Pages / Scroll).
  - **Pages by default**, two facing pages once the detail is 860 pt wide or
    more (most windows), one when narrower; a slide on turn. Keys through a
    **Reader** menu (`.commands`, `FocusedValues`): → ← ↓ ↑, Page Down/Up,
    Space and Shift-Space, Home and End, J and K for my next and previous line,
    ⌘F Search, ⌘+ and ⌘− text size, ⌘0 the default size; a trackpad two-finger
    swipe turns; a click on the outer fifth of a page turns. **Scroll** is a
    setting.
  - The position is a line id per script in `UserDefaults`, kept through
    window resizes and text size changes (re-paginate, return to the line).
  - The studio (S3) becomes the window's `.inspector`; the reader is the same, less its Contents column (§4.7b).
    Specified 2026-11-14 (PLAYS-DESIGN §2.9; port spec
    `docs/research/design/R2-studio-port-brief.md`): a production's part opens
    the reader window with the studio attached; the **inspector** (`.inspector`,
    toggle ⌥⌘I, 320-380 pt) holds the mode `Picker(.segmented)`, the transport
    (Previous, record, Next, Listen From Here; 2026-11-15) with the status line
    (Again in Run Through for a line holding a take) and level meter, the dashed
    device-voice ring and voice name after each other part's name on the page (a
    click opens that part's voice picker; PLAYS-DESIGN §2.9 rule 3a), the current
    line's take list (a `List`: play, With Cue, choose, Delete on unchosen takes,
    Record Again), the cast with voices, Listen From Here, Delete Unused
    Takes (confirmation with the count) and Microphone… (*Replaced* 2026-12-18: Done With This Part; §4.5d item 2). A **Recording**
    menu carries every key (Space record / stop, J / K my lines, R again,
    Return keep, ⌥⌘I the inspector). Each of my lines shows its take state after
    the name, clickable. A window too narrow for inspector and page shows the
    inspector over the page (the system's own behavior).
    **A take that ends some other way** (2026-12-18, PLAYS-DESIGN §4.7, §4.4a): the
    status line says "The microphone heard nothing." for a dead input (under
    -60 dBFS, no onset), and "The microphone stopped." when the default input device changes
    or disappears under an open take (the take ends and keeps what it heard; a
    change of format alone does not end it). After the microphone is refused the
    gate keeps **Start Recording** with its sentence and **Open Settings**, and
    the sentence goes when the app becomes active with it allowed. The display
    does not sleep while a studio is started, a read-along runs or a room is
    joined. A window in the background keeps recording, as a Mac app does.
    Your Parts > **Record** opens the production's window on the seat's part.
  - **Stage directions and Sound; the sound board** (B32, 2026-11-26; iOS-DESIGN
    §4.15 "Stage directions and Sound as parts; the sound board" is the same
    view and its rules hold here; web sibling WEB-DESIGN §4.16 item 14a). The
    Sound part's **inspector is the board** (the slot, In This Cue with the
    selected sound's settings, the search field at its top, the categories, the
    results, Mine, Listen From Here; *Replaced* 2026-12-18, §4.5d item 2: Done With This Part) with the dock's
    status and transport at its head, since a Mac window has no dock. **Add a
    Sound Here** is in the page's context menu (with a selection: a double-click
    or a drag first) and in the **Recording** menu for the current slot's line.
    The one quoted passage (iOS-DESIGN §4.15 "Make it yourself") is in the
    inspector too.
    The Recording menu for Sound: Record This Cue (Space), Next Cue (J),
    Previous Cue (K), Add a Sound Here, Hear It in Place (L), Show / Hide Sounds
    (S, the inspector) and ⌥⌘I; disabled, never hidden. Bring a File is the
    system's open panel (`.fileImporter`). Own sounds live in the app
    container's `Application Support/Sounds/mine/` and are in no sync.
  - **Distance and radio cues** (PLAYS-DESIGN §2.7, §2.9 rule 6a): as iOS-DESIGN §4.15, the `mic`
    symbol before the parenthesis and the act in ink in the studio's status row.
  - **The page is the Ear Drama page** (PLAYS-DESIGN §2.7 rule 10; iOS-DESIGN
    §4.15 for the shared TextKit set-up). Most Mac windows give a page of 30 em
    or more, so the speaker's name sits in the right-aligned gutter; a narrow
    window stacks it over the words. Text size changes (⌘+ ⌘−) re-evaluate the
    gutter with the re-pagination.
  - **Marks** (Decision 076 S5; PLAYS-DESIGN §2.10 binding; the shared Core and
    drawing are iOS-DESIGN §4.15 "Marks"; port spec
    `docs/research/design/R2-marks-port-brief.md`). A drag selects words with the
    pointer; a **Marks** menu (`.commands`) carries Highlight ⌘⇧H, Underline ⌘U,
    Breath ⌘/, Pause ⌘⇧/, Beat ⌘⇧B, Note ⌘⇧N and Show Marks ⌘⇧M (a Mac takes no
    bare letter keys in a document window: they would type), and the same six sit
    in the selection's context menu (right-click), with the four hues as a
    submenu of Highlight. A click on a mark opens a small popover (`.popover`) with
    the hues or the label or the note, and Delete; ⌘Z undoes a delete
    (`UndoManager`). The notebook is a second sidebar section under Contents
    (**Marks**, in script order, a click going to the line; **Not Placed** after
    it), so it sits beside the pages instead of over them. Pencil ink from an
    iPad draws read-only at its line; the Mac makes no ink (ink is ⏳ on every Apple
    platform for now). As shipped: a drag selects by characters and is grown to whole
    words when let go, a double-click selects a word, the notebook sits under the
    Contents in the sidebar, the same `MarkSelecting` / `MarkPopover` as iOS-DESIGN
    §4.15's "As shipped" bullet.
- **§4.7b Print and line numbers** (PLAYS-DESIGN §2.17, §2.7 rule 11a). File > Print… (⌘P) prints the focused reader's script, its sides when a part is chosen; disabled, never hidden, with no reader. The reader's toolbar, the play's page and an own script's page have the same **Print** menu as iOS. The Text popover has **Line Numbers**.

- **§4.9 Reading together** (T4, 2026-11-19; the same views as iOS-DESIGN §4.19, "native look per platform"). Binding rule: PLAYS-DESIGN §12 and Decision 082. The verbs are the web's (WEB-DESIGN §4.17 to §4.19): join a room by code (`eardrama://read/CODE`, its https twin, or the code typed); a class room asks for the class code, then lists the names (a seat's key is held in memory for the app run only, owner 2026-11-19: a shared device keeps nothing at rest); the reader follows the lit line (my lines tinted, "Next: you, in N lines", "Back to the Line" after a scroll, "Hide My Lines" in Rehearse, no sound on a reader device); the leader moves it with Back, Next and Again (arrow keys on a keyboard) and a Reading menu: mode, Lock Joining, Read Open Parts (a message to the room that the screen obeys), Open the Screen, End. A waiting room says "Waiting for <the leader's name>" (the name travels in the snapshot). The teacher's class page: the code behind Show Code, Start a Reading, seats (paste a list, Release, Remove), plays with per-seat counts, and the casting board (parts largest first with lines, words, scenes, longest; Fill Evenly, Split by Scene, Clear, Save). Refusals and warnings use `ReadCore.refusal`'s words, one line, never an explanation. A Mac keeps the class page in the window it opened in; **Open the Screen** opens a second window (`ReadScreenWindow_macOS`) meant for the projector. Arrow keys move the cursor for the leader; the Reading menu's items live in the toolbar, and menu-bar commands for them are NOT built yet (SCRATCHPAD). **Join and the share card** (2026-12-18, December 2026 audit unit 1; the same views and rules as iOS-DESIGN §4.19b, PLAYS-DESIGN §12.1 rules 2 and 2a): **Join With a Code** (Decision 106) is first in Record's toolbar group and in **Go > Join With a Code…**, and opens the sheet of iOS-DESIGN §4.19b item 1, about 420 wide with Join beside the field (Return joins), signed out too; Today's Scene takes iOS-DESIGN §4.14's wide form and whole-speech rule; Make a Class and Add a Script are one toolbar group, both in words; "N here" opens Here, headed by the share card, for everyone; Show Code on the class page and the casting board is a sheet holding the class's card (440 by 520 at least) with Share Link, the Mac's share picker; the projector window's corner holds the room's card as a row. Make a Class is a toolbar button on Record (iOS-DESIGN §4.19b item 5), which signed out asks for the account; Record's Classes lists the classes taught; Join a Class is retired. **Seat cards** (H7, December 2026; the same views and rules as iOS-DESIGN §4.19b item 2b): the PIN step in Join, Your Parts and a class room; on the class page New PIN is a swipe or a right-click on a seat, Print Seat Cards sits under the seats, Way In is a menu in the Class section. The card sheet (420 by 420 at least) lists name and PIN with **Print**, which runs `NSPrintOperation` on the same PDF (the print panel's PDF menu saves it), and **Done**; there is no Share (the print panel's PDF menu covers AirDrop and Files). Compiled in the cloud, not seen on a Mac.
- **§4.10 Your Parts and Relay across time** (T6, 2026-11-19; the same views as iOS-DESIGN §4.20, "native look per platform"). The Mac's Your Parts is a pushed page in the Library's stack with the same rows; the class page in its window holds the pickup while it is open, so a teacher's Mac receives at-home takes with the window open. No menu-bar command is built (SCRATCHPAD). Free plan (2026-11-23, PLAYS-DESIGN §12.11 item 4): the class page's pickup runs only while the scene is active, stops after 30 minutes with no take and shows **Keep receiving takes** (a `Button` in the list's first section); a backgrounded app makes no retry ask.
- **§4.9a The room inside the reader, Record in the room, Add a Screen (T5, 2026-11-19; same views as iOS-DESIGN §4.19a).** The room is the reader (`ScriptReaderView(room:)`) in the window it was opened in, without the Contents sidebar; the room bar sits under the page with the Reading menu in it (T4's plain list is gone). The Record row, the Takes sheet (a 460 by 560 sheet), Publish Under My Name and the leader's **Add a Screen** (a small sheet that takes the code a TV shows, any case, spaces allowed) are iOS's, with the arrow keys still moving the cursor for the leader. **Open the Screen** still opens the second window for a projector. **Menu-bar commands for the Reading menu are NOT added** (the Reading menu stays in the room bar; a Reading command menu is listed in SCRATCHPAD). The microphone is asked for at Start Recording; the Mac needs no headphones gate.
- **§4.11a A shared own script** is iOS-DESIGN §4.21a in a window (R4-5 Apple, 2026-11-24): the same rows on the cast
  sheet; Report Script and Remove are sheets and confirmation dialogs. **Save as Text** is two doors on the Mac, named as a finished play's are (§2.14, ga:G27): **Share**, the
  share sheet, and **Save a Copy…**, the system save panel (`fileExporter`; the sandbox entitlement is `readwrite`, as
  the class export's save panel already needs), so a file goes where the person says. Leave the Reading is in the
  Reading menu of the room bar; closing the window pauses.
- **§4.10a Recorded, the file and shared devices** (Decision 100 and 099; the same views and rules as iOS-DESIGN §4.12d
  items 7 to 14, "native look per platform"). The cast sheet's finished block is **Play**, **Share** (`ShareLink`:
  the Mac's sharing picker) and **Save a Copy** (`.fileExporter`: the save panel, named `{title}.m4a`); a finished ear
  drama's page adds Share on its https twin; both play through `AudioPlayer`, so the media keys, Control Center and
  Now Playing work and the sound goes on when the window is left. Account holds **Clear This Device**, and Sign Out
  asks to keep or clear listening. The menu-bar File > Save a Copy... and Share... of a Recorded production's window
  are NOT built yet (SCRATCHPAD); the buttons are in the block. Compiled in the cloud, not seen on a Mac.
- **§4.11 Adding a script and casting by ear** are iOS-DESIGN §4.21 and §4.22 in a window (the Mac's idiom;
  PLAYS-DESIGN §13; Decision 088.3): **File > New Script…** (⌘N where no document is open), **File > Open Script…**
  (⌘O), a text file dropped on the window or the Dock icon; the parts as an inspector column; the line sheet as a
  popover at the line; 1-9, Space, Left and ⌘Z. Needs `ENABLE_USER_SELECTED_FILES = readonly` in `project.yml`.
  - *H11 (2026-12-19)*: **File > Open Script…** and a drop on the window read text, Word, OpenDocument, RTF, a web page
    and a PDF (iOS-DESIGN §4.21, `ScriptImport`); the words are the same on every platform.
  - *As built* (2026-11-24): New Script takes ⌘N and New Window moves to ⇧⌘N. The pages are pushed in the main
    window's Record section, its transport bar stepping aside while casting. A **Casting** menu holds Play or Pause,
    Back 5 Seconds, Leave Out and the parts by number, disabled when no casting is in front; its items carry no bare
    key (§5.3), so 1-9, Space, Left and U are the page's own. Save as Text is the share menu.

## §5 The player

- **§5.1 One engine,** the shared `AudioPlayer`. The Mac has no audio
  session, so it sets `MPNowPlayingInfoCenter.playbackState` itself and
  the system's Now Playing menu-bar item and media keys follow.
- **§5.2 The transport is a bar along the window's bottom edge**
  (`TransportBar_macOS`), shown while an episode is loaded: title,
  series and date, back 15 s, Play, forward 30 s, the scrubber with
  elapsed and remaining time, speed, the sleep timer, Listen Together,
  AirPlay's own `AVRoutePickerView` (`RoutePicker_macOS`, given the
  player to route, since the Mac has no audio session), and the
  transcript button. Errors, or the offline warning, sit under it. The
  Controls menu has no AirPlay item: AVKit opens its picker only from its
  own button.
  Controls are `.borderless`, and speed and sleep are `.fixedSize()` so
  their labels never truncate (template §B11).
- **§5.3 Every playback command is in the menu bar** (template §B10), in
  a Controls menu (`PlaybackCommands_macOS`), disabled rather than hidden
  when nothing is loaded. No item takes a bare key, because a bare key
  in the menu bar is taken from every text field:

  | Command | Key |
  |---|---|
  | Play / Pause | Space, from the main or Radio window (not a menu key); ⌥Space in the Controls menu |
  | Back 15 Seconds | ⌥⌘← |
  | Forward 30 Seconds | ⌥⌘→ |
  | Speed (submenu) | |
  | Sleep Timer (submenu, with Turn Off Timer) | |
  | Download Episode, or Remove Download | |
  | Automatic transcript | ⌥⌘T |

  Space plays and pauses through the main window's `.onKeyPress`, which
  a focused text field receives first, so typing a space in Search never
  pauses. Play / Pause is disabled while a production window records a
  part (PLAYS-DESIGN), so the microphone never hears the episode.
  **December 2026 (G2, G3, G7, G8, G6):** the Reader, Studio and Recording
  menus take no bare key either: Space, Return, J, K, R, S, L and the arrows
  are the reader's own `onKeyPress` (`ReaderKeys`, on the Mac too), which a
  focused text field receives first. The skip commands moved to ⌥⌘← and ⌥⌘→
  so ⌘← and ⌘→ stay the text field's line start and end. Note is ⌥⌘N, so
  ⇧⌘N is only New Window (`tools/test_apple_design_rules.py` fails on a bare
  key or a chord used twice). The Recording menu serves the studio only
  (`\.studio`); the old `recordingControls` items are gone. A link opens in
  the window that exists, never a second main window
  (`handlesExternalEvents(matching: ["*"])`).
- **§5.5 The Go menu** (`GoCommands_macOS`, template §B10) comes before
  Controls and carries the sidebar sections in `AppTab` order, ⌘1
  onward; Search ⌘F, which opens the Search section and focuses its
  field; and Back ⌘[, which pops the section's stack and is disabled at
  its root (`AppStore.goBack`).
- **§5.6 The Help menu** (`HelpCommands_macOS`) replaces the system
  placeholder with the website's own pages: Ear Drama Website, Credits,
  Privacy, and Take-Down Requests (`SiteLinks`,
  `apple/Core/Store/SiteLinks.swift`).
- **§5.7 Share** is in Detail's toolbar: the system share sheet with the
  episode's https twin (`SiteLinks.episode`, DEEP_LINKS.md), as on iOS
  (`docs/iOS-DESIGN.md` §4.4).
- **§5.8 Listen Together is SharePlay**, as `docs/iOS-DESIGN.md` §5.8:
  the `shareplay` control in the transport bar after the sleep timer,
  and SharePlay (or Leave SharePlay) in the Controls menu. Outside a call
  the system's sharing sheet opens on the window
  (`GroupActivitySharingController`, `presentAsSheet`). A following
  member's skip and speed are disabled in the bar and the menu, with
  "The host has the controls." under the bar; Play and Pause stay theirs,
  a hold that catches up on play (Decision 067, iOS-DESIGN §5.8).
- **§5.4 Progress** saves every 5 s and on pause (template §B3c); resume
  and "played" follow `docs/iOS-DESIGN.md` §5.6. The numbers are
  Decision 062's, named once in `PlayerNumbers` (`docs/iOS-DESIGN.md`
  §5.7).

- **§5.9 Period radios** (Decision 093, amended by Decision 094; `docs/RADIOS-DESIGN.md` is binding for what they do)
  (owner, 2026-11-28: *"I'd like to upgrade the now playing screen to allow for an optional view that gives you a set fully anachronistic and realistic looking old radios that function with skeuomorphic features ... but only if you enable them."*). Off by default. The Mac has no Now Playing sheet, so the radio is its own window, `Window("Radio")`
  (RADIOS-DESIGN §10.2): opened by a Radio submenu in the Controls menu (Off, Match the air date, the radios), a
  `radio` button in the transport bar, or ⌥⌘R; closing it sets Off. It keeps the radio's aspect when resized (240 pt
  tall at least) and remembers its frame. Knobs turn by drag, the scroll wheel and the arrow keys under Full Keyboard
  Access, each also an `accessibilityRepresentation { Slider }`; the volume knob sets the player's own volume. The
  same choice is a foot row after Voices in Library. The system Now Playing item keeps the episode's picture.
  **Full screen (R7a, 2026-11-29):** the Radio window takes the system's full screen (`.fullScreenPrimary`, ⌃⌘F, the
  green button; never entered by the app on its own); there the radio's rendered layers (RADIOS-DESIGN §2.9) fill
  the screen on a dark surround, a transport strip is the chrome and fades after 4 s without pointer or key input
  (never while Full Keyboard Access or VoiceOver is on or focus is in it), the pointer hides until it moves
  (`NSCursor.setHiddenUntilMouseMoves`), Esc leaves full screen. In a window nothing fades: the radio is an object on
  the desk. **As built (R7d, 2026-11-29):** `RadioFullScreen_macOS` on `RadioModeStage` (the Radio menu at the top,
  a panel of title, scrubber, transport and the five slots), shown when the window reports
  `willEnterFullScreen` (the aspect lock is lifted there and restored on exit); open menus
  (`NSMenu.didBeginTracking`), VoiceOver, Switch Control and Full Keyboard Access hold the chrome; the display is kept
  awake (`ProcessInfo.beginActivity(.idleDisplaySleepDisabled)`) only while it plays. The set is stacked from the
  bundled sprites (RADIOS-DESIGN §2.9) in the window too.

## §6 Look

- **§6.1 Tokens only**, through the generated `apple/Core/Design.swift`,
  in light and dark (`NSColor` appearance-matched pairs).
- **§6.1a Color roles** are iOS-DESIGN §6.1a's (Decision 064): the
  windows' tint and `AccentColor` are the blue `brandSecondary`, so the
  sidebar selection is blue wherever the person's system accent is
  Multicolor (a chosen system accent wins, as the Mac intends); ink
  (`brandPrimary`) on Play, Listen live, the scrubber, and the progress
  line; red (`brandRecord`) only on recording: Start Recording, the
  record control, and "Your line" (owner, 2026-10-29: *"Red means
  recording."*); genre hues only as the series row's genre mark.
- **§6.2 Six type levels** (`TypeRamp`) over the system text styles;
  the page title and section header set the bundled Big Shoulders Bold
  (Decision 060).
- **§6.3 Icons are SF Symbols**; every icon-only button has a `.help`
  tooltip and an accessibility label.

- **§6.r The label is the default art** (Decision 081; the shared rule is WEB-DESIGN §6.4r, R3a
  §3.4). Wherever this doc names the typographic card, the title block or the initial as the art
  of something without a picture, that art is now **the label**: a flat transcription disc drawn
  natively (SwiftUI `Canvas`) from the same `labelSpec` goldens as the web (`cross-platform-determinism`):
  genre board, a run arc on the 1930-1962 dial, the monogram or the episode's date on the label,
  network · decade on the rim at tier L from `series.network`; a finished ear drama's part-hue rim;
  a person's groove ring; a stage play's **label, a printed page** (B31 2.1, WEB-DESIGN 6.4r: the form's board
  from the row's `hue` else neutral, the monogram from the left, a column per speaking part with one dimmer column
  for the rest, the era ruler at M and L, "SURNAME · LIFE YEARS" at L; `LabelSpec.make` with the shared `playPage`
  goldens, `LabelSpecTests`; *replaced* 2026-11-26: "a play's script page with voice-band rules"). **A play's
  window** leads with a picture of the play only (`picture.kind` work, production or book; `PlayRow.windowPicture`)
  in tiles, rows and rails; a title page or an author's portrait leads only the play's own page head
  (`PlayRow.pageLead`). A picture that passes the
  size floor always wins, and the two never share an object's slot. Networks and sponsors are names
  in our type, never logos; user-made ear dramas never take an uploaded picture. Now Playing in Control Center shows the episode's label. Built in
  Round 3 V4.
- **§6.4 One text field.** **A text field is the app's own field** (owner, December 2026; DESIGN-REVIEW-1.3.30 S1; the same rule in iOS-DESIGN §6.6, macOS-DESIGN §6.4, ANDROID-DESIGN §6.5 and WEB-DESIGN §6.6): surface fill, a 1 pt controlBorder edge, the control radius (8), 48 tall (44 on the web and 32 on the Mac), body text, the prompt in textMuted. A button beside it is the same height and 8 away. Focus changes the edge to the link color at 2. A field that takes a line of text spans its column; it is not a button, so iOS-DESIGN §3.6d's 375 limit does not apply. The system's own look stays only where the system draws the container: `.searchable`, an alert, and a `Form` row.

## §7 States and accessibility

- **§7.1 The four states** are iOS's (`docs/iOS-DESIGN.md` §7.1):
  skeleton rows, `EmptyState` (§7.4), `CatalogUnavailableView`
  with Try Again, and no retry where retrying cannot help.
- **§7.2 Offline** is iOS §7.2: `OfflineLine` ("You are offline.",
  neutral) sits above the transport bar, or alone along the window's
  bottom edge when nothing is loaded; the refusal (`OfflineNotice`)
  shows on Detail and the transport bar only when the episode is not
  downloaded, and a network failure is the player's line "You are
  offline."; the transcript window says "You are offline." and retries
  when the network returns. No haptic (§8).
- **§7.3 VoiceOver and the keyboard.** Labels and values on every
  control; every command reachable from the menu bar, so the app is
  usable without the pointer.
- **§7.4 One empty state** is iOS §7.4, the same `EmptyState` view
  (AGENTS.md: "Only essential words on screen. A caption must be a
  refusal, a warning, or a fact the person cannot discover by
  looking."): the fact and at most one action. An empty Library is
  "Nothing played yet" with Search, which selects Search in the sidebar,
  and the Account row stays under it; the site pages are the Help
  menu's (§5.6), so they are not in Library on the Mac.
- **§7.5 No hints**, as iOS §7.5: every command is in the menu bar
  with its key, which is where a Mac person looks, so a tip would
  repeat a menu. No dismissal store, no "Show Tips Again".

## §8 Values

The rights line, the transcript label, and volume leveling are
§1.5's and are not reworded. No analytics, no third-party packages. The
credits, privacy, and take-down pages are the website's; the Help menu
links to them (§5.6).

## §9 Parity

Update `PARITY.md` in the same change set. A Core change moves the iOS,
macOS, and tvOS columns together, so build all three. No stub lives in
the Mac target.

**§9.1 Siri, Shortcuts and Spotlight** (H6): the same four App Shortcuts, the Spotlight index and the played-episode `NSUserActivity` as iOS-DESIGN §9.2a. A Spotlight tap on an ear drama made here opens its Production window (`AppStore.openProduction`, taken by the main window), not a page in the sidebar.

## §10 Traps this codebase has already paid for

- **§10.1 Own the stores in the `App`'s `@State`** (`docs/iOS-DESIGN.md`
  §10.2); the Controls menu receives the same `AudioPlayer`, never a
  second one.
- **§10.2 Re-create the detail stack per section** (`.id`), or a path
  from one section is replayed into another's root.
- **§10.3 macOS `AVPlayerItem` has no `externalMetadata`**; the window
  title carries what is playing (template §B3d).

**R14 Dates and recordings never show raw archive text** (owner, 2026-10-31: *"We want to be both unambiguous and well designed. Spelling out the month (or abbreviating it for space) is far better."*; AGENTS.md: raw upload text never shows). `AirDate.medium` is the one formatter for rows and event lines ("Sep 17, 1949", "Sep 1949", "1949"); `AirDate.display` the long form for Detail. Recordings are named by `RecordingLabel` (`recordings.label` behind a column-exists guard, else "Recording N", best copy marked); the archive.org identifier never renders. Shared with iOS; `AirDateTests` holds both rules.

## §11 Deliberate inversions

- **§11.1 The player never replaces the window root.** The template's
  §B2a makes an immersive surface the root so a video's chrome is the
  only chrome; audio has no picture, so the Mac keeps the split view and
  adds a transport bar, as the Music app does. Do not "fix" this toward
  the template.
- **§11.2 Speed is our own menu, not the `AVPlayerView` HUD** (template
  §B3a), because there is no player view for audio to carry one.
- **§11.3 The transcript is a window**; iOS uses a sheet, tvOS a
  full-screen reader, Android a route, the web a closed section.
- **§11.4 A sidebar, not tabs.** iOS uses a tab bar that becomes a
  sidebar on iPad; tvOS a focus sidebar.
- **§11.5 Play never steals focus or opens a surface**, like iOS and
  unlike tvOS (`docs/tvOS-DESIGN.md` §6.2).
- **§11.6 Closing the main window keeps playing** (§2.4). Template §B13
  stops a window's playback because a video window IS its player; here
  the player is the app's and the window only browses, so the
  longer-lived owner wins, as `macos-platform-patterns` Rule 15 asks.
  Do not "fix" this toward the template.

## §12 Open (what the code does not yet meet)

Closed 2026-12-19 (P09b unit 2): below 1240 pt the transport bar folds Level, Add to queue, Share, On the air and
the transcript into one More menu (`transport-more`), so it fits the 920 pt minimum (§2.1); Surprise is on Home's
toolbar; Show Radio opens the Radio window even with the main window closed; Play / Pause shows ⌥Space in the Controls menu.
Closed 2026-12-20 (P09): below 1240 pt SharePlay, Radio and Next story fold into More as well, the gaps narrow, and the
transport is one VoiceOver group ("Playback") with AirPlay named; the Controls menu always lists Download Episode (dimmed
on an episode that streams only), Cancel Download while one runs, Level Volume and Next Story.

- **Every iOS §12 item that lives in shared code holds here too**: the
  queue and arc rule (the transport bar carries "Next story" on an arc's
  last part), the resume and "played" windows, the untitled fallback,
  uncounted facets, seasons as sections, the Detail series link as a
  third push, and the two explaining empty
  states. The queue verbs (iOS §12) are here as the right-click menu on
  an episode row, the Detail button, Library's Queue section (drag to
  reorder), and the Controls menu's "Add to Queue" / "Remove from Queue"
  for the episode now playing. Haptics are n/a on the Mac (the trackpad's feedback is the
  system's).
- **The Controls menu offers "Remove Download" for a failed download**,
  because it tests only that a record exists
  (`downloads.records[item.episode.id] != nil`).

Closed 2026-10-23: Play / Pause takes no bare key (§5.3), the Go and
Help menus (§5.5, §5.6), the closing rule (§2.4), Share (§5.7), and the
player's numbers named once (§5.4).

**E1 rules (2026-10-30, D4 review).** The transport bar carries Add to queue and Share as borderless icon buttons before "On the air"; the Controls menu carries Share Episode beside Add to Queue. Stations after the evening ends: Tonight's button reads Replay. Account carries the Export section (docs/EXPORT.md), shared with iOS.

Bring the next change back to a rule here, or bring a new rule first.

- **Student privacy on the class page** (Decision 084, 2026-11-21; PLAYS-DESIGN §12.12, binding; `apple/Shared/ClassPrivacyViews.swift`). The class page closes with a **Class** section: **Ends {date}**, a compact date picker (today to 400 days) with **Change date**, **Export class** (the save panel), and **Delete class** (destructive confirmation). An under-13 class without school consent opens with **School approval**. The age question is a sheet with a year picker and no default before a first Share, Invite, Take Part or Publish; only the boolean is kept (`UserDefaults` `ed.over13`).

**Device pass 2026-12-19** (`docs/audit/2026-12/DEVICE-PASS-APPLE.md`): the Record tab, a play's page, the production window and the reader with its studio pane drew on the Mac from the launch doors, and the menu bar's Recording menu holds Record. The make flow's press-through (the studio's take, Recorded, Save a Copy) ran on the iPhone 12, not on the Mac; the shared fixes (the input node read before the engine starts, the M4A type, the reader range) are in the Mac build and are unit-tested in `apple-plays-check.yml`.
