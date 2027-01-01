# Ear Drama iOS and iPadOS design (binding)

**Binding.** Quote the rule number before proposing any new view, tab,
sheet, route, or toolbar item on iPhone or iPad. If no rule fits,
propose a new rule first, then the feature
(`binding-design-doc-discipline`). Companion to `PARITY.md`,
`docs/CATALOG-CONTRACT.md`, and the sibling docs `docs/WEB-DESIGN.md`,
`docs/macOS-DESIGN.md`, `docs/tvOS-DESIGN.md`, and
`docs/ANDROID-DESIGN.md`. The platforms share verbs, never idioms; where
a rule here inverts a sibling's, §11 names the inversion so nobody
harmonizes it away.

Seeded 2026-10-22 from `docs/templates/IOS-DESIGN-template.md`, long
after the phone passed five views (Listen, Series, a series page,
Episode, Search, Library, the player, the transcript). It describes what
is built in `apple/iOS/`, `apple/Shared/`, and `apple/Core/`, and its
§12 lists where that code does not yet meet the rules. Mechanics this
doc does not restate live in `ios-production-gotchas`.

## §1 Principles

- **§1.1 Same verb, native idiom.** The phone has the web's verbs
  (`docs/WEB-DESIGN.md` §4) in iOS's own controls: a tab bar,
  `.searchable`, a toolbar `Menu` of pickers, swipe actions, context
  menus, sheets, and `ContentUnavailableView`. Never port the TV's
  focus layout or invent a control where a native one exists
  (`native-platform-first`).
- **§1.2 Touch replaces focus.** There is no focus engine; the tap is
  the verb and nothing moves focus on its own (§11.1).
- **§1.3 One shared data plane.** The phone reads the served projection
  through `CatalogStore` (`apple/Core/Catalog/`) and the network through
  `APIClient.shared`; views never open the database or call
  `URLSession` (`PlayEpisodeAction` in `apple/Shared/Playback.swift` is
  how a view starts an episode).
- **§1.4 The phone is the bedtime and the car.** It is the device in a
  pocket, on a nightstand, and plugged into a dashboard, so the sleep
  timer, the lock screen, downloads, and CarPlay are first-class here.
- **§1.5 Depth is at most two from a tab.** Tab, series, episode. A
  season is a scope, a transcript is a sheet, the player is a sheet. A
  person (§4.13) stands where a series does: Search, person, episode is
  two. From Detail a credited name is a push, as Detail's series link is
  (§12), so Browse, series, episode, person is the one deeper path, and it
  is the listener's to take.
- **§1.6 Only essential words on screen** (AGENTS.md). A caption is a
  refusal, a warning, or a fact a person cannot discover by looking. No
  list or blurb is written by the app (R13).

### §1.7 The shared rules as they bind the phone

The common text lives in `docs/WEB-DESIGN.md` (§4.5, §5, §8) and
`docs/research/05-design-research.md` §9. On iOS:

- **R1** the date leads every episode row (`EpisodeRowLabel`,
  `apple/Shared/Rows.swift`), in tabular figures, oldest first.
- **R5** copies of one broadcast are Versions on Detail, the rank 0
  copy first and the default.
- **R11, as amended by Decision 069** (2026-10-24): art is a served
  portrait, else the typographic card drawn from data; no stock,
  placeholder, or invented art (`apple/Shared/ArtViews.swift`, contract
  §3.3a). A row that mixes series (`EpisodeRowLabel(showSeries:)`, every
  `SeriesRowLabel`) leads with a 40 pt `ArtTile`: the series' star, else
  its first letter in its genre hue, which replaces the old genre edge.
  A series page's own rows carry none. The series page and Detail put a
  `FaceFigure` (76 pt) beside the heading, captioned with the name and,
  when owed, the CC credit; cast lines carry a 32 pt `CreditFace`, the
  slot kept in a group with any portrait; owed credits follow as one
  section. The player sheet shows `NowPlayingArt` (200 pt), and the lock
  screen (`MPMediaItemArtwork`) the same picture: the portrait at 500 px,
  else the card rendered by `ImageRenderer`. Portraits crop at the
  published face (R11a).
  *Amended by R11a: `FaceHero` replaces `FaceFigure` on the series page,
  Detail, and a person's page; the tile is 56 pt; Now Playing is full width.*
- **R11c Now Playing in design D (D3-4)**: the sheet leads with `NowPlayingArt`, the grammar's
  `PictureWindow` at the largest square the sheet offers (full width, at most 44 % tall): the
  show's picture, else its star's, else the title block, face crop and size floor. The title (L1)
  and the `EventLine` (show, date, network) follow, leading-aligned. The mini player is the
  grammar's `GrammarRow` (window, title, event line) beside the play toggle. The lock screen
  (`MPMediaItemArtwork`) gets the same picture. Every verb stays: transport, speed, sleep, AirPlay
  route picker, level, Listen Together, transcript, next story. A credited picture carries its credit.
- **R11a Faces lead** (owner, 2026-10-28: *"Portraits should show wherever they are useful or joyful (overall the visuals are not highlighted yet on the app)."* and *"The visual pass should be for all artwork. We want the app to be as visual as possible."*) (WEB-DESIGN §6.4a is the shared text).
  The only art served with evidence is a person's portrait; other image
  classes wait on the owner's V2 to V5. **The box takes the picture's
  shape, never the picture the box's** (owner, 2026-10-28: *"I think you can find better solutions for different aspect ratios of images, then just blurring and black bars."*; `artwork-presentation-design`). `Artwork.isWide`
  is width over height past `Artwork.wideAspect` (1.15, the web's and
  Android's number); an unknown size is upright, drawn at 4:5. A series
  page, Detail, and a person's page open with `FaceHero` in its own clear
  List section, the navigation title above it. Upright (a square
  included) is the print: `ShapedArt` at its own aspect inside 150 x 168 pt
  compact, 276 x 240 pt regular and on the Mac, beside its label (the name,
  which a person's page leaves to the title; the credit when owed; and the
  series' or person's facts line, which then has no section of its own).
  Wide is the plate: the column's width at its own aspect, at most 320 pt
  tall, at the leading edge, the label under it. `ShapedArt` draws a
  hairline (`brandBorder`), the control radius, and the genre's 3 pt edge,
  and nothing behind the picture: no wash, bars, or filter; while it
  loads the box is `brandSurfaceAlt` at exactly the picture's size. The
  player sheet's `NowPlayingArt` bound is a square, full width and no
  taller than 44 % of the sheet (`containerRelativeFrame`), so Play stays
  on the first screen: a portrait is drawn whole at its own aspect and its
  box shrinks to it, centered; a card fills the square; an owed credit is
  under it (Decision 069). A row's `ArtTile` is 56 pt on iOS (the Mac
  keeps 40) and a cast line's `CreditFace` 32 pt; an evening's aired
  slot leads with its series' tile. **Small crops center on the published
  face** (V4, WEB-DESIGN §6.4 is the shared text): `ArtTile`,
  `CreditFace` show the square `Artwork.cropRect` picks around
  `Artwork.face` (the contract §3.3a formula: the face about half the
  square, at most 4x zoom), drawn by `CroppedArt` as the image scaled and
  offset inside its clipped frame. The lock screen's square
  (`MPMediaItemArtwork`, the 500 px image cut in Core before it is handed
  over) is the largest square moved onto the face, never zoomed, as the
  system shows it large. Without a face an upright or square picture
  takes its largest square at 50 % across, 20 % down; a wide one is not
  cropped: the tile keeps its letter, the cast line its empty slot, the
  lock screen the whole picture. No client detects faces.
  Sizes: each box asks `Artwork.url(pixels:)` for its drawn width at the
  screen's scale (Commons' 120, 330, 500, 960); every box is sized from the
  published aspect, so nothing shifts when an image lands.
- **R11b One grammar** (owner, 2026-10-29: *"the design is still not uniform for all different levels of content (some with images, some without, some with more information, some with less). We need to a design approach that evens out all of the inconsistencies and make the app look like one complete thought."*; `catalog-experience-design` rule 11; D3-1); WEB-DESIGN §6.4b is the shared text, and
  where it amends R11 and R11a it wins. `apple/Shared/Grammar.swift`
  holds one component per object for iOS, iPadOS, macOS and tvOS:
  `PictureWindow` (the square slot on `Color.printGround` with the
  `printEdge` hairline; the series' `picture` cropped by
  `Artwork.cropRect`, graded at decode in Core by `PictureGrade`,
  `CIColorControls` saturation 0 then `CIColorMatrix` in sRGB, the
  identity levels until the projection publishes `art.grade`; else
  `TitleBlock`, the monogram as an outlined Core Text path in onBoard, cut
  solid on the pale genre-less board, where an outline all but vanishes,
  and filled tonally past 200 pt on iOS and tvOS),
  `ShowTile` (window, name, `RunStrip`, facts, on `Color.board(_:)`;
  names in one shelf share the tallest name's height, so every strip
  sits on one line), `GrammarRow` (64 pt, a 48 pt visual: `DateBlock`
  in a series' own list, the series' window where series mix; title,
  sub, length, Play), `HeadBoard` and `EventLine` (a flow layout that
  keeps each " ·" with the fact before it). Home's shelves draw
  `ShowTile`; Browse and every series list draw `GrammarRow`. The 56 pt
  `ArtTile` and the genre's 3 pt edge on rows retire with them.
- **R11c Home and Browse** (owner, 2026-10-29: *"Having more shows is better, so 5."* and *"I like the bulky blocks and colors of The Sleeve and I like the data visualization options of the Almanac."*; D3-2; WEB-DESIGN §6.4c is the shared text). A show is a series of at least five episodes (`ShowLine.isShow`); tiles in shelves and grids are shows only, and the rest are single recordings, counted and reached by a link that lists them in the same grid. Home, top to bottom, each section only with data: Continue listening, Following, the day board ("This day in radio", the date, the count, a years strip stacked by genre in the mark colors on the fixed axis from 1930, the selected year outlined, default the peak; a tap on the strip selects the year; a legend of the genres seen), that night's show tiles (six, then "All N shows that night" in place; each tile's facts are the episode title and length and it opens the episode; the single recordings counted on the right), and Most downloaded (12 show tiles, "All N shows" opens Browse). Most heard voices and New ear dramas are not built (no published list). Browse keeps every filter and sort and replaces the list with a count line ("N shows", and "N single recordings" as a plain link), the decade by genre field (a square per cell sized by `ShowLine.fieldSide`, the count under it, "N with no genre" only when above zero; a cell applies its genre and decade; counts are over the shows passing the other filters; *Replaced* (2026-11-28): the decade by genre field counted a show only in the decade of its first date, so a cell read "Western '50s: 10" and opened a longer list; it now counts a show in every decade it ran, first date through last (no last date: the first's decade alone), as the Decade filter does.), and a grid of `ShowTile` headed by the sort ("A to Z", "Popular", "Most episodes", "Oldest first"), paged by 60. The field sits beside the grid at regular width and above it on iPhone. Plays are title-block tiles (author and parts).
- **R11e Browse's A to Z jump and the D3-fix rules** (owner, 2026-10-30: *"We are building for each specific platform. It has to look good and use native design and apis on the given platform."*; *"Yes, add a letter jump"*). Sorted A to Z, Browse is one List section per letter (each tile row its own lazy row) so the system's section index (`sectionIndexLabel`, iOS 26 and later) is the jump; below 26 a drag-along letter rail (`LetterRail`) on the trailing edge, with the selection haptic per letter. The decade headers read '20s. an undated, unnumbered episode leads its row with the series' window, never an empty date block; the run strip draws one bar per year from `series.year_counts` (web: `years`), its height the count over the show's busiest year, and falls back to the first-to-last span where the catalog has none; the head board's strip is taller than the tile's; the series page's genre is a link that opens Browse at its root filtered to that genre; an episode with a `script` offers Start an ear drama (not on a TV). The head strip is 40 pt on a phone, 56 from 600 pt.
- **R11f Now Playing's people and Voices** (D3-9; owner, 2026-10-30: *"It has to look good and use native design and apis on the given platform."*; the shared text, WEB-DESIGN §6.4f). Now Playing draws **On the air** (the credited performers as round faces, portrait else monogram, each opening the person) and **That night on the radio**, the night in order (WEB-DESIGN §6.4f2 is the shared rule; `CatalogDatabase.sameDay`): each a grammar row whose visual is the hour block, else the show's window; this episode is filled and barred, with the accessibility value "This episode"; **All of that night** is a plain button under the rows. It also stands on the episode page (§4.4) as its own section after Cast and credits. **Voices** is Browse's second scope (Shows, Voices, Ear dramas) and Home's "Most heard voices" rail with All: `CatalogDatabase.voices` behind a column-exists guard, round faces over the name and the episodes, each opening the person's page; a catalog without the table draws neither. On the iPhone and iPad the player sheet scrolls: the picture, title and controls are the first screen exactly as before (`PlayerUITests`, `SeekUITests`, `SleepTimerUITests` identifiers unchanged), the two sections follow; a face or a row closes the sheet and pushes onto the tab beneath.

- **R11d Series and episode pages in direction D** (owner, 2026-10-29:
  *"an item with a picture, without one, rich or sparse, renders in the
  same structure"*; *"a share button that goes to the next line instead of
  being next to the other buttons"*; D3-3; the shared text is WEB-DESIGN
  §6.4d). It retires `FaceHero` (the print, the plate) and the typographic
  head on these two pages. **The series page** is `HeadBoard` (kicker: the
  genre, then the one primary network, `series.network` (V8, 2026-11-20: never the `networks` list, which put "CBS · NBC · AFRS · NBC RED" over Lux Radio Theater and "CBS, NBC" over Gunsmoke; none when the catalog names none); name; facts: the years or "Undated", then the
  episodes; the run strip), one `ActionRow` (Resume, Play next, or Play, which keeps its word when the
  row folds; Follow; Share), the picture's
  credit when its license asks and the window shows it, then the seasons
  and episodes as before. **The episode page** is the `HeadBoard` of its
  show (a link to the series; the show's name is the line under the
  page's own title), led by `Grammar.leadPicture`, then the episode's
  title, its event line (`Grammar.episodeFacts`), one `ActionRow` (Play,
  Add to queue, Download while there is nothing to show of it, Share), a
  long action ("Start an ear drama") and the download's progress on their
  own rows, **On the air** (`Grammar.onAirOf`: round 72 pt
  `PictureWindow`s over the name and the character, six at most, a face
  with no picture the title block, a name that has a page opens it), "Cast
  and credits" folded in a `DisclosureGroup`, then the recordings and the
  rights line. A section with nothing in it is not drawn. **A button row
  never wraps apart**: an `HStack` inside `ViewThatFits`; when the labels
  do not fit, the secondary buttons fold to 44 pt icons (the title kept
  as the accessibility label) and the primary takes the room. At regular
  width the episode page keeps a column (`ReadableColumn`, 960 pt on an iPad,
  720 on a Mac) and its board, the link to the show, spans it with the
  strip beside the words at a 176 pt window and the plain name, so the
  episode's own title leads; the series and person pages follow R11g. The rules are
  golden-tested in `PagesRulesTests` with the web's cases.
- **R11g The series and person pages on a tablet** (owner's read of the iPad, 2026-11-04: *"series and person pages sit in a narrow column with wide empty margins"*; `catalog-experience-design`: "iPad uses the width for Detail's two columns, not a stretched phone"). At regular width on iPadOS these pages are `WidePage`, not a `List`: the head board across the page, then each season or show as a `WideSection`, its rows two across in reading order, so each column keeps a phone's measure (one column under 700 pt). The board past 760 pt is composed for the width: a 240 pt window, beside it the words (the name at 1.6 times its step), the run strip and the page's buttons, which stand on the board in its one ink (`actionBoard`: the primary an onBoard fill with the board's color as its label). A person's shows stay a shelf under the board. **The head board's strip takes the show's own years** (`RunStrip.ownSpan`, at three years or more, every platform's page about one show on Apple; tvOS's `TVRunStrip` is the same rule): the page compares the show with nothing, and on the fixed axis Gunsmoke was mostly blank. The own-span axis is at least twelve years long, from the first year (`Grammar.ownSpanAxis`; V8, 2026-11-20: X Minus One's three seasons drew three slabs a third of the board wide). Tiles keep the fixed axis, where shows sit side by side. The Mac keeps its column; the phone its list.
- **R11h Marks that say nothing are left off** (owner, 2026-11-04: *"every Jack Benny row reads Cast"*). A person's row names a role only when it says something: "Cast" alone is dropped, "Cast as Mrs. Stevenson" and "Host" stay (`rolesLine`, the same on the web and Android).
- **R12** brand colors are chrome; a genre's hue is content, drawn only
  as the series row's genre mark (`Color.genre(_:)`, Decision 064).
- **R13** shelves come from `catalog.listenShelves()`, which draws the
  catalog's `meta.listenShelves` in its order (contract §5.1; the same
  list and titles on every platform): "This day in radio", "Most
  downloaded" (archive.org's own counts, Decision 067), then each genre by
  its `GenreDisplay` name, ids as published. An older catalog
  without the key falls back to the rules run on the device.
- **R15 and Decision 067: volume leveled on the device.** No per-file
  measurement is read. Each item's audio track carries an
  `MTAudioProcessingTap` (`VolumeLeveler`, `apple/Core/Player/VolumeLeveler.swift`)
  that runs Apple's DynamicsProcessor unit at the numbers every platform
  shares (`LevelNumbers`: threshold -24 dB, ratio 4 as 6 dB headroom,
  attack 3 ms, release 250 ms, makeup 10.8 dB), holding samples inside full
  scale. On by default; "Level volume" (`LevelToggle`) on the player turns
  it off, kept on the device. An item whose track or tap cannot be made
  plays unleveled. Silence is never trimmed.
- **R16** the transcript is labeled "Automatic transcript"
  (`Transcript.label`), the same words on every platform.
- **R17** the phone's tabs reduce to the car's four (§9.1): Continue,
  Stations, Browse, Downloads.
- **R18** speed, the sleep timer, and skip live on the player.
- **R20** the sleep timer's order is "End of this episode", then 15,
  30, and 45 minutes, then 1 hour (`SleepTimer.options`); it fades, and
  once it fires nothing starts until the person presses Play.
- **R21** every control carries a VoiceOver label (§7.3).
- **The rights line** is the projection's words (`meta.rightsLines`,
  falling back to `RightsDisplay.contract`). An unclaimed recording
  reads "No rights claim known. Removed on request." and is never
  called public domain; a basis with no published words shows no line.
- **R9, R10, R14 on Stations** (§4.9): a gap is drawn as a gap,
  the slot on the air is read from the file's UTC instants on the one
  clock (`RadioClock.onAir`, `apple/Core/Radio/Tonight.swift`, golden
  against `js/api.test.js`), and nothing plays after the evening.
- Not built anywhere yet, because the data plane does not carry them:
  R2 runs, R4 gaps, R6 other performances, R7 auditions (R3 arc ends:
  §12; R8 commercial chapters wait on data, contract §3.2a).

## §2 Data plane

- **§2.1 One catalog store.** `CatalogStore` opens the bundled seed,
  refreshes on launch and on every return to the foreground
  (`RootView` in `apple/App/EarDramaApp.swift`), and bumps `loadKey`
  when the database swaps. Every screen's `.task(id:)` keys on it.
- **§2.2 The projection decides; the client draws.** Rights, copy rank,
  shelves, the transcript gate, and loudness numbers arrive in the
  served database. The phone adds no filter of its own.
- **§2.3 A person's listening stays on the device** until sign-in
  (Decision 057, M5): `ListeningHistory` and `DownloadStore`. Signed in,
  history, the queue, and follows sync through the Worker (Decision 063)
  by `AccountStore` (`apple/Core/Account/AccountStore.swift`), every call
  through `APIClient`; downloads never sync.

## §3 Navigation shell

- **§3.1 Four sections, Search holding Browse** (Decision 092, owner
  2026-11-28: *"Can we combine the search and browse functionalities? It seems strange to have all of the filters without the ability to search and it seems strange to search without the ability to filter. I don't know that we need two different surfaces/pages at all."*; over Decision 075, owner 2026-11-14: *"It is entirely unclear what the app is or how to use it
  easily"*; *"The ability/functionality for recording new Ear Dramas is
  significantly buried"*). **iPhone, iPad and the Duo: four tabs, hard
  set, Home, Search, Record, Library**, with Search's
  `Tab(role: .search)` so the system places it. The same four on every
  width: the tab bar on iPhone, the sidebar on iPad, the vertical strip on
  the open Duo. **Stations** is a push from Home (`Route.stations`, from
  On the air's "All Stations") and **Surprise** a push
  from Home's toolbar button (`Route.surprise`, the shuffle symbol), as
  Archive Watch's §2.6: modes are pushes on the phone. Neither is a tab at
  any width, so the Duo's strip shows nothing twice (the 2026-11-14 Duo
  pass, `build/qa/duo-2026-11-14/01-home.png`).
  Each section owns one verb (Archive Watch §12.2): Home what is on now
  and where to start, Search find, by word and by facet (§4.2), Record making an ear
  drama (your productions, then the plays, with its own play finder), Library yours.
  **Record this** sits beside Play on any page with a castable script.
  `AppTab` (`apple/Core/Store/AppStore.swift`) holds the four; adding any
  other amends this rule first. There is no Settings tab or gear. A door or
  link that names `browse` (or the older `series`) opens Search.
  - *Replaced* (2026-11-28, Decision 092): "**iPhone, iPad and the Duo: five tabs, hard
    set, Home, Browse, Record, Search, Library** ... Each section owns one verb ...
    Browse every show by facet ... Search find ... `AppTab` ... holds the five".
  - *Replaced* (2026-11-14, Decision 075): "**iPhone: five tabs, hard
    set, Home, Browse, Stations, Search, Library** ... At regular width
    (iPad, the open Duo) the sidebar also lists Surprise ... No section is
    named for a content type: plays sit in Browse and Search beside the
    series, and recording is "Start an ear drama" on a play's page.
    `AppTab` ... holds the six".
  - *Replaced*: "Six tabs, hard set: Listen, Series, Radio, Plays,
    Library, Search. Radio follows Series, as on the web."
- **§3.2 One shell for both form factors.** `TabView(selection:)` with
  `.tabViewStyle(.sidebarAdaptable)` (`apple/iOS/ContentView_iOS.swift`):
  a tab bar on iPhone, a sidebar on iPad. No parallel split-view path.
- **§3.3 One destination registry.** Every tab's `NavigationStack`
  applies `routeDestinations()` (`RouteDestinations`,
  `apple/Shared/ListScreens.swift`), which resolves `Route.series` and
  `Route.episode`, and `Route.account` (§4.10). A new pushable screen is
  a case of `Route`, never a per-view `navigationDestination`.
- **§3.4 The store owns navigation.** `AppStore` keeps the selected tab
  and one `NavigationPath` per tab; `push(_:)` appends to the active
  tab. Each tab keeps its stack when the person leaves it (§11.4).
- **§3.5 Everything external lands in the inbox.** `.onOpenURL` and the
  launch doors post to `AppStore.inbox`; `RootView` drains it once, in
  one place.

### §3.6 Regular width on a phone: the open iPhone Duo

Owner, 2026-11-16, holding the first App Store submission for it: *"let's
fix all of the interface elements for the duo. There is no reason to have
the first version of our app not look as good as possible on one of the
most important devices for new apps"*; of the open display: *"The spacing
between the left column and the regular content is not right. In fact,
most of the interface elements don't seem to be well positioned (they are
practically on top of one another)."* The open Duo's inner display is
regular width, 951 × 669 pt in landscape with the system's vertical strip
(status, toolbar, tabs) down the right edge, 669 × 951 in portrait with
horizontal bars. Apple's guidance (HIG "Designing for iPhone Duo"; the
2026 tech talks): one compact layout and one regular layout cover every
pose; "Build layouts with layout margins and horizontal safe area insets";
the strip arrives as a trailing (or leading) safe-area inset, and every
interactive element stays inside it. These rules hold at **regular width
anywhere** (the open Duo, an iPad, a wide window); nothing reads the
device. Audit frames: `build/qa/duo-audit/` (local).

- **§3.6a One page margin, measured from the safe area.** A page's
  content keeps **24 pt (`Spacing.s6`)** from the display's leading edge
  and from the trailing safe area, where the strip stands: `WidePage`'s
  padding, and `pageMargins()` (`PageMargins`, `apple/Shared/PageParts.swift`)
  on every full-page `List` (`PageBody`, Browse, Library, Account,
  Stations, Downloads). A List spans the horizontal safe area and counts
  its content margins from its own edges, so `PageMargins` adds the
  List's measured safe-area insets to the 24 pt; it changes with the
  strip as the strip collapses on a scroll, and a margin change rebuilds
  nothing. *Why:* the system's own grouped margin hugs the safe area,
  which put every card 13 pt from the strip and 20 pt from the other
  edge (`before/03-record.png`). A bar pinned above a List (Browse's
  scope and chips) takes the same margin (`pageBarPadding()`).
  **The title and the search field stand on the page's margin.** Where a
  page has them, it takes the bar's margins (the system's own, 20 pt at
  regular width and 16 on a phone) in place of 24: Record does
  (`pageOneEdge()`), and `PageMargins` leaves it alone.
- **§3.6b Two edges for what stands on a page: boxes and words.** In a
  page List at regular width a **filled block** (a card, a board, a grid
  of tiles, Today's Scene) stands on the **box edge**, the
  grouped cards' own edge (`gridRow()`, `RowLine.box`: no horizontal
  inset), so every box on the page lines up with the cards. **Unfilled
  content** (text, a row of buttons, a picture with its words, On the air,
  an error and its Try Again) stands on the **words edge**, the List's
  own row margin, where the section headings and the words inside the
  cards begin (`gridRow(.words)`, the system's inset). A strip that
  scrolls sideways (chips, a rail of tiles) starts on the words edge and
  scrolls out to the box edges (`railPadding()`): on the box edge itself
  the section's rounded corner clipped the first chip. A compact phone
  keeps its 16 pt for both, as before. *Why:* the Yours card stood 16 pt
  left of Today's Scene (DESIGN-LOOP N14), and Home's board sat 4 pt off
  its heading.
  **A text field is a box.** *Record stands on one edge* (DESIGN-REVIEW-1.3.30 S4): the title, the search field, every box, every word and every heading on Record stand on the same left edge and the same right edge, at every width.
- **§3.6c A confirmation, menu or popover hangs on the control that asked.**
  At regular width a `confirmationDialog` draws as a popover pointing at
  the view it is attached to, so it is attached to the button that opens
  it, never to a List or a screen (Block and Delete Account, 1.0.134;
  Downloads' Remove and Remove All, Remove a published line, Delete Unused
  Takes, here; the sleep timer and the series Download menu already were).
  A short panel opened from a toolbar button (the reader's Text) is a
  `.popover` on that button with `.presentationCompactAdaptation(.sheet)`,
  so the phone keeps its sheet. Long lists (Contents, Search, Voices,
  Marks, the voice picker) stay medium/large sheets. *Why:* the owner saw
  Block "show from the middle of the screen without an anchor"; the Text
  sheet stood 650 pt wide and two-thirds empty.
- **§3.6d A control keeps a phone's measure.** A full-width button or bar
  in a regular-width card is at most 375 pt wide, leading. **The sign-in
  buttons are never in a card** (owner 2026-12-21: *"the login page that
  has the login with apple or login with google looks quite malformed
  because the buttons are small within a large box. You need to redesign
  and fix the login and prove it end to end."*): `SignInButtons` is one
  column, Sign in with Apple first and Sign in with Google under it at the
  same width, height (50 pt, the height of Apple's own sheet buttons: a
  primary action, not a row's 44 pt control; 30 pt on the Mac, where the
  system draws Apple's button at its own height whatever its frame) and corner (`Radius.control`),
  as wide as its place up to 375 pt and **centered** wherever it stands
  (the Account page, the sheets that ask for an account). Under the pair, a
  spinner while the Worker answers, else the last error in the error color
  with its icon and, under it, **Try Again** (`SignInRetryButton`: the
  same request once more, Apple's through a controller, or Google's when
  Google failed; Apple's sheet sometimes answers "Could Not Connect" in
  bursts, AKAuthenticationError -7034, and the next attempt goes through).
  The buttons stay enabled above it; each new attempt clears the old line. On the Account page the column
  stands on the page itself, a clear row with no separator, under one
  caption (the merge, §4.10). *Why:* inside a grouped Section each button
  was a row, so a wide card held two small buttons pinned left with a
  hairline between them (Duo open, 2026-12-21). *Replaced* 2026-12-21:
  "at most 375 pt wide, leading (the Account page's Sign in with Apple and
  Google), and sign-in buttons share one height (44 pt)". Earlier *why*,
  kept: an 800 pt sign-in bar reads as a banner, and Google's bordered
  capsule stood 58 pt tall and round beside Apple's rectangle. Check:
  `SignInScreenUITests` (drawn with `APP_ACCOUNT_DRAW`, which never touches
  the stored session).
- **§3.6e A column beside a pane keeps its own margins.** A fixed column
  beside a detail pane (the cast sheet beside a part, `ProductionScreen`,
  375 pt: a phone's width, the view it is on a phone) gives every row
  16 pt from both of its edges (`CastColumnRows`), where its board and
  part cards stand. *Why:* the plain List's rows began 20 pt in and ran to
  the divider, so the Personal Voice switch and the sign-in buttons
  touched it (`before/19-production.png`): the owner's "left column".
  The Mac's cast column keeps the same 16 pt (its plain List's rows began
  5 pt in, 2026-12-31). These rows are buttons and a sentence, so no hairline
  stands between them (it began under the buttons' words and touched the
  part cards, 2026-12-31).
- **§3.6k A half-height sheet has its own ground** (`SheetGround`, iPhone, iPad and
  Duo; 2026-12-31): the grouped background, never the system's glass. *Why:* Home's
  picture and tiles showed through the words and rows of Filters, a voice's page, and
  the sign-in sheets.
- **§3.6h A card is whole: clear rows and filled rows are never one Section**
  (B15b, 2026-11-24; every width, iPhone, iPad and Duo). An inset-grouped
  Section rounds its own first and last rows, so a filled row under clear
  ones has square top corners, and one above a clear row square bottom ones
  (the episode page's Automatic transcript; its show row over a credit). The
  clear rows (a board, buttons, a rail) are one Section and the filled rows
  the next; a credit under a row is that Section's footer, never a clear row.
  A `NavigationLink` inside a clear row hides its chevron (`playRowLink()`).
- **§3.6i A short window** (compact height: a phone on its side; B15b,
  2026-11-24). Nothing but the navigation bar is pinned above the content: a
  control bar scrolls as the list's first row (Browse, §4.2; Record's,
  Library's and Search's controls already scroll), the grouped List gives up
  its 35 pt above its first section (`PageMargins`), and the tab bar minimizes
  on a scroll down (`tabBarMinimizeBehavior(.onScrollDown)`, iOS 26.1), the
  mini player joining it in one row (§5.2). *Why:* Browse's pinned title,
  scope and chips with the mini player and the tab bar left no tiles at all
  on an iPhone 12 in landscape. **A page of work, and the screen a room reads
  from, have no tab bar on a phone** (picture audit, 2026-12-31): casting by
  ear (§4.22), Your Script's parts (`OwnPartsScreen`), and the shared screen
  (`ReadScreenHost`) hide it at compact width and in a short window, because
  words that do not scroll away stood under it. The shared screen also drops
  its 24 pt above and below to 8 pt there, and its address is never cut.
  **Now Playing in a short window is two columns**: the picture, then the
  title, the scrubber, the transport, and the options beside it, so Play is on
  the first screen (R11a); the picture on top had shrunk to a dot.
- **§3.6f Seeing it.** The open Duo refuses XCUITest until a person
  confirms UI Automation on it, and XCUITest frames come from the dark
  outer display, so frames are taken with `devicectl device capture
  screenshot --display-unique-id <inner>` after a launch door; below the
  first screen, the DEBUG door `APP_SCROLL_Y=<points>` scrolls the page;
  `APP_START_PLAY=<script id>` opens a play's page, `APP_LIBRARY_SIDE` Library's
  side, `APP_MINI_PLAYER=1` (with autoplay) the mini player over the screen, and
  `APP_LANDSCAPE=1` turns a phone (`LaunchDoors`; they create and store nothing)
  (`ScrollDoor_iOS.swift`). Every change under §3.6 is seen on the open
  Duo and on the iPad at regular width before it is called done.
- **§3.6g Now Playing at regular width is two panes** (§5.3, §5.9,
  Decision 080), and **a fold never stops a take** (§4.15, "Folding
  during a take"). *Replaced* (open item): "Now Playing and its queue side
  by side (IPHONE-DUO §5.1, owner Q2) needs §5.3 (the player is a sheet)
  amended first".

## §4 Surfaces

- **Home, direction A (Decision 105, owner 2026-12-26).** Binding over every Home rule below that says otherwise. Top to bottom: On the air; **Resume**, drawn only when something is half heard (30 s in, more than 45 s from the end, not finished): the most recently heard, one card under 700 wide, two from different shows from 700 and on a TV, with **History** beside it; the station dial; Start a show (chips Most downloaded, Under 15 min, About 30 min, An hour, then the genres); Today's scene; This day in radio; Most heard voices; Made here. It never wraps, scrolls, or grows. No door buttons. The cases every stack runs are `catalog/tests/golden/home_started.json`. Resume is `HomeResumeSection` (`HomeStarted`, `apple/Core/Player/HomeStarted.swift`); the page is a scroll view with one 16 pt left edge and an `.inlineLarge` title; the hero is `ItemLead.heroHeight`, and on a screen under 480 tall (a phone sideways) its window stands beside the words, 208 square at most (`ItemLead.heroColumn`). A held press or a card's menu offers Open Episode and Remove from History.
  *Replaced* (2026-12-26): Resume above On the air, a Continue list, and a By length row.
- **§4.1 Home** (Decision 075; the sections and data rules are the web's
  §4.2, shared; this is the iOS idiom). A `ScrollView` of sections, the
  large title "Ear Drama" (the tab and the Mac sidebar say Home), and one toolbar item, Surprise (a `Label` with the
  shuffle symbol), pushing §4.11. Top to bottom: **On the air** (tonight's
  slot on now, else the first genre station with a playable slot; a
  grammar row, then **Listen Live** `.borderedProminent` in ink and **All
  Stations** `.bordered`, pushing `Route.stations`; absent when nothing is
  on); **Continue** (the ten most recent in progress, only with history);
  no doors (Decision 089, 2026-11-25); **Start a Show** (a
  segmented `Picker` of "Most downloaded" and each published genre, over a
  horizontal rail of first-episode tiles, each with a Play button);
  **By Length** (Under 15 min, About 30 min, An hour; the `byLength`
  shelves; absent while unpublished); **Record a Play** (Today's Scene,
  below, then Open Parts); **This Day in Radio**; **Most Heard Voices**;
  **Made Here**. Each section has its own loading, error (with Try Again)
  and offline state and is absent when its rule yields nothing.
  - **Today's Scene** (Decision 079, owner 2026-11-15; WEB-DESIGN §4.2 item 7
    is the shared rule; port brief `docs/research/design/R2-design-review.md`
    §6): `PlayScript.todaysScene(rows, date)`, the `todaysPlay` hash over the
    scene pool (two voices and at most 20 min; else 2-3 voices and at most 30;
    else every play), golden `catalog/tests/golden/todays_play.json` `scene`.
    One card on the drama board: the kicker "Today's Scene", the title, an
    event line (author · N voices · About M min) linking to the play page; the
    opening as a page on the print ground (the first four speeches, each its
    role name in `.caption.weight(.semibold)` over its said words, three lines
    at most, a 3 pt rule in the part's hue; verse keeps its lines,
    `OpeningSpeech.verse`; `PlayScript.opening(n:)`, else the
    index row's `opening`); then, on iPhone and iPad above the page
    (audit F5, 2026-12-26: under four speeches it stood below the fold)
    and on the Mac under it, one row that never wraps: **Try a Line**
    (`.borderedProminent` in ink, `mic`: the reader's Record path for the
    answering voice, the second speaker of the opening, else the second part,
    opening the studio on that part's first line with its cue underlined),
    **Hear It** (`.bordered`: the opening read live by the play's one cast in
    device voices, `AVSpeechSynthesizer` through `VoiceCast`, lighting the
    speech being read; it becomes Stop, pauses the player first, stops when
    the view goes, keeps nothing; absent with no voice) and **Read**. Record
    a Play moves up between Start a Show and By Length.
  - **Made Here, leading** (Decision 079; WEB-DESIGN §4.2 item 7a): while
    there are one to five finished ear dramas, Made Here is drawn directly
    above Start a Show instead of last; at six or more it returns to the
    end.
  - *Replaced* (2026-11-15, Decision 079): "**Record a Play** (Today's play
    board, `PlayScript.todaysPlay`, with Record This and Parts, ...) drawn
    after By Length".
  - *Replaced* (2026-11-14): "a `List`: Continue listening ..., then
    Following ..., then the catalog's published shelves in order (R13)".
  - *Pending port* (2026-11-15 design review, `docs/research/design/R2-design-review.md`
    §6; WEB-DESIGN §4.2 items 1, 2 and 7, §4.15): the navigation title on Home
    is **Ear Drama** (built 2026-11-15; the Mac sidebar keeps "Home"); On the air's kicker reads "On the air · {source}" after
    an ink dot (Today's Scene and the move are built, above, Decision 079), and
    the rest of this note: `todaysScene` (the
    `todaysPlay` hash over two voices and at most 20 min, else 2-3 voices and
    at most 30), the title block on the drama board, the first four speeches
    as a page (role name over said words, three lines at most, a rule in the
    part's hue), then **Try a Line** (borderedProminent, `mic`: the studio on
    the answering voice's first line), **Hear It** (the opening read live by
    the cast's device voices, never kept) and **Read**. Record's second block
    is the same card. Play tiles show the index row's `opening` as a page in
    the window when it is present. Same rules on iPad and Mac.
- **§4.1r Home reads as one thing** (Decision 081, owner 2026-11-19: *"the home screen ... still reads like a long list of items that feel unrelated ... The goal is to have the home view feel more cohesive and inviting from the moment that you open the app."*; rulings: "Home: all of R3a §4.1", "label art C on every platform"). Binding over §4.1 wherever they differ; the shared
  rules are WEB-DESIGN §4.2r 1-8 (one lead object, the dial of genre stations under it, no
  doors, one art system and one window size in every rail, a show at most once per Home, two inks
  per screen, rhythm L S M L M S, framing from data only). The phone's idiom: the hero is the On the
  air board at full width with its window at tier L and **Listen live** as the ink button; the dial
  is a horizontally scrolling row of S-tier labels that tunes in on a tap (`selection` haptic). At regular width (the open
  Duo, an iPad, §3.6) the hero keeps one column's width beside the dial and Continue, never
  stretched past its tier. Built in Round 3 V6.
- **First screen and portraits** (device pass, 2026-12-25; WEB-DESIGN §4.2r and §6.4g rule 2 are the shared text).
  At compact width Home's hero window is `ItemLead.heroSide` square, centered, and `ItemHeadBoard` draws an upright
  portrait with a face as a square the board's width, cropped toward the face. Both replace "never cropped" for those
  cases only. macOS follows the second at narrow widths.
- **§4.2 Search: the field over Browse** (Decision 092, owner 2026-11-28:
  *"Can we combine the search and browse functionalities? It seems strange to have all of the filters without the ability to search and it seems strange to search without the ability to filter. I don't know that we need two different surfaces/pages at all."*).
  The Search tab is ONE page (`SearchScreen`, `apple/Shared/ListScreens.swift`): the `.searchable` field (the
  tab's own on iOS 26, prompt "Titles, people, spoken words"), then Browse's scope bar (Shows | Voices | Ear dramas),
  then on Shows ONE filter control (§4.2b), pinned under the title as below. **With
  the field empty it is Browse as it was** (the rest of this rule). **With words in it** the Shows scope is §4.5's
  results, and the chips narrow them (`SearchNarrowing`, `apple/Core/Catalog/SearchFilters.swift`): Series by the
  series' genre, network, decade (its run overlaps it, Browse's rule) and script; episodes, Aired and Automatic
  transcript by their series' genre, network and script and by their own air date's decade. **While any filter is
  set, Your Scripts, People and the plays (Plays, Characters, Lines) leave**, and return when the filters are
  cleared; a filtered search with nothing left says "No matches for “q” with these filters." and offers Clear filters
  (the web's words; with the field empty, "Nothing matches these filters."). **Sort orders the Series section** (the
  catalog's order for that sort). Typed, the panel offers only the values the query's matches and the other filters
  leave, each with its count ("Comedy (12)"), so no offered choice yields nothing; "Has a script" leaves when none
  would. The Voices and Ear dramas scopes keep the names and titles the words begin (word prefix, as every search).
  `eardrama://search?q=&genre=&decade=&network=&script=1&sort=` and `eardrama://browse…` (and their https twins)
  open this page with those filters (`DeepLink`, `SearchFilters(queryItems:)`); a series page's genre opens it with
  the field empty and that genre set (`AppStore.openSearch(genre:)`). Record keeps its own play finder (§4.14).
  - *Replaced* (2026-11-28, Decision 092): "**§4.2 Browse** (was Series) is a `List` of radio series ... so the large
    "Browse" title shows as on Home and Library", Browse being its own tab beside Search.
- **§4.2 (Browse, the field empty)** (was Series) is a `List` of radio series (the plays
  moved to Record, §4.14, Decision 075: the Kind chip goes, and so does
  every sentence below about plays in Browse), under one row of controls (§4.2b; *replaced* 2026-12-19: the row of
  capsule menus, Genre, Decade, Network, a Has a script toggle and "Sort: Most downloaded", each its own control, uncounted
  while browsing). Sort is an order, not a filter, so it is never a chip and Clear leaves it. Sort is Most downloaded (the default), A to Z, Most episodes, and Oldest first. Most downloaded is the published `downloads` (contract §3.3): counted series first, most downloaded first, then every row without a count by `sortName`. A play has no count, so under Popular it sorts after every counted series; a catalog published before the field has no counts, so Popular is A to Z. Plays
  follow the series under every order. A chip that narrows the list is
  filled with the brand's blue (Decision 064), and Clear leads the row
  once anything is set. The scope and the filter row are a bar under the navigation bar
  (`safeAreaBar` on 26, an inset whose material stops at the safe area
  before), or the list's own first row in a short window (§3.6i), over ONE
  `List` for every state, so the large "Search" title
  shows as on Home and Library (the title was blank on an iPhone 12,
  2026-10-24, under an inset whose material ran to the top edge over a
  swapped list; the fix awaits that device). A play
  carries no genre, decade, or network, so setting one narrows to
  series; "Has a script" keeps the rows whose record carries a usable
  script: the plays, and the series with an episode whose `script` is
  set (contract §3.1). A play row is its title, then its author and
  part count, and pushes the play's page (`PlayRoute.script`). An empty
  result says "Nothing matches these filters." and offers Clear filters.
- **§4.2b One Filters control on Search** (December 2026 audit, apple-listen redesign 3; the web's Filters, WEB-DESIGN §4.7a;
  `FiltersControl`, `apple/Shared/FiltersControl.swift`; rules `FilterPanel`, `apple/Core/Catalog/FilterPanel.swift`). The
  row under the scope bar is, left to right: **Clear filters** (only while a filter is set), **Filters** (**Filters · N**
  with N filters in use, a sort other than Most downloaded counting, as the web), then each set value as a chip that removes
  itself (a Genre, Decade, Network or Has a script chip; a chip's mark is an x and VoiceOver says "Remove Genre Comedy").
  Every chip and button is 44 pt tall. Filters opens a **sheet** on the iPhone and iPad (medium and large detents) listing
  every facet as a section (Genre, Decade, Network, Has a script, Sort), each choice a row with its count and a check; a
  press sets it, a press on a set one clears it, the counts redraw against the new set, and Done closes. Only choices
  that leave results appear (the chosen one always stays); the counts are the query's matches when words are typed and
  Browse's over every show when not (`SearchNarrowing`). With words typed the results list the shows first, then a **Single recordings** section (`ShowLine.partition`: three rows and Show more, eight when no show matched; December 2026 audit H3, the web's `partitionShows`), and People and Plays page with Show more, so every hit is reachable (I100; `SearchPaging`, `PagedPageRows`). The text toggle between shows and single recordings keeps its
  44 pt press. The Genre-by-decade field in the results is a chart, not a control, and stays.
- **§4.1 Resume leads Home** (December 2026 audit WK-10; `HomeResumeSection`, `apple/Shared/HomeResume.swift`; rule
  `ResumeCard`, `apple/Core/Player/ResumeCard.swift`). When an episode is half heard (30 s in, not within 45 s of the end,
  not finished) Home's first section is **Resume**: one grammar row, the show as its title, the episode and the time
  left ("15 min left", "1 hr 5 min left") beneath, a part-played bar, a play mark; pressing anywhere on it plays from
  where it stopped. Absent when nothing is in progress. **Continue** stays under On the air with the other started
  episodes and skips the one Resume shows.
- **§4.1h Home is kept on disk** (H10 part b, `docs/audit/2026-12/H10-NOTES.md`; `HomeSnapshot`, `apple/Core/Radio/HomeSnapshot.swift`; the web's `js/home-snapshot.js`). The evening on the air, the genre stations, the Continue rows and the Start a show and By length chips the last Home drew are written to Application Support (`HomeSnapshot.json`; Caches on the TV) and drawn at once at a cold start and offline; the network and the catalog refresh behind them, and a failed load never replaces a Home already drawn. Inputs are kept (slots with episode ids, episode rows), never copy; a part older than three days is not used; the clock still decides what is on now, and a Continue row for an episode finished since is not drawn. Resume and Continue play from the saved position (`ListeningHistory.resumePosition`). No words are added.
- **§4.3g Item pages wear Home's hero** (Decision 081, Round 3 V7; owner, 2026-11-19: *"We need to continue making the app more visually appealing, both from the home screen perspective ... and the individual item perspective."* Shared rules: WEB-DESIGN §6.4g 1-7, binding over
  R11d's head-board sizes on these pages; skills `artwork-presentation-design`, `uniform-imagery-design`). The series, episode,
  person, play and finished ear drama pages open on `ItemHeadBoard`: the window at tier L across the board's top on a phone and a
  320 pt column beside the words from 560 pt (the open Duo and an iPad), the words in Home's order, then the strip. A picture
  keeps its own shape (`ItemLead.window`): a wide one is a plate over the words, an upright or square one stands where the
  label would (one its cap would leave at 85% of the board's width or more spans it, WEB-DESIGN §6.4g rule 2), never cropped, graded as everywhere, its credit under the board; a series' `lead` is a wide `hero`, else its
  picture, else the label; a person's is the portrait, else the groove-ring label in a round window; a play's is `titlePage`,
  else `authorArt`, else its opening drawn as a page (`PlayOpeningWindow`); a finished ear drama keeps its part-color disc. An
  episode's head is its own dated label with the title as the heading, the show a kicker link, and its year at full ink on the
  show's strip (`markYear`); the show's picture is a grammar row under the actions, opening the series. The copies are one closed
  **Recordings** disclosure (the default copy chosen inside). `series.gallery` draws as one row of whole, ungraded pictures at
  160 pt only from two evidenced pictures (`ItemLead.gallery`), each captioned with its credit or its source's site, linked.
  The board is one `Layout`, measured from its proposal, so it is the same height wherever it is drawn. Built in Round 3 V7.
  **The primary action is on a phone's first screen, above the tab bar** (audit F5, 2026-12-26): under 560 pt the window is at
  most the screen's height less 580 pt (never under 150 pt; 70 pt less while the mini player stands), keeping its shape and
  centered (`ItemLead.headCap`). *Replaced:* the window as tall as the picture's own cap, which on an iPhone 12 put Play,
  Follow and Record This under the tab bar. **A phone on its side** (a window under 500 pt tall; picture audit, 2026-12-31) keeps the
  window beside the words, a wide picture too, and caps it at the screen's height less 232 pt (never under 120 pt;
  `ItemLead.shortReserve`), with 12 pt around the words and a 24 pt strip; Home's hero, whose buttons are in the board, takes a
  208 pt window on a screen under 480 pt tall (`ItemLead.heroColumn`, as Android does), its buttons clear of the mini player. *Why:* the 320 pt window put Play and Listen
  Live under the tab bar on every phone held sideways. Today's Scene draws its row of buttons above the opening for the same reason
  (§4.1).
- **§4.3 A series page** carries Follow / Following as the toolbar's
  primary action (the web's verb and words; a plus, then a checkmark once
  followed), with the selection haptic on change. It writes
  `FollowedSeries`, the store the account sync carries; an unfollow is a
  marker. It shows the series' one meta line (the years, the episode count, and
  "With" the show's star from `series.star`: the entry point a stranger reads first),
  then **About** when the catalog publishes `series.about_text` (owner, 2026-11-09:
  "Most people will have no idea what the shows are about"): the text in its
  paragraphs, four lines until More opens it in place, then the source line ("From
  Wikipedia"), which opens `about_url` in Safari over the app (`SFSafariViewController`;
  the Mac: the default browser). The source line is required (CC BY-SA 4.0) and the
  text is never drawn without it. No text, no About: nothing is written in its place.
  Then its episodes oldest first in sections by broadcast season, "Undated" last.
  The toolbar's Download menu (iPhone, iPad, Mac; never the TV) offers
  Download All Episodes, then one Download item per season when there
  is more than one, then Remove Downloads once any of the series is on
  the device. A download asks first, naming the count and, from each
  copy's bitrate and length, about how much space it takes ("Download
  52 episodes?", "About 640 MB."); an item whose episodes are all
  downloaded or downloading is disabled. Removing a series' downloads
  asks first (R17, the car and bedtime: a whole run before the trip).
  Only clean episodes download (Decision 071, amended 2026-12-01, Guideline
  5.2.3; owner: "Clean episodes only"): the run and each season count and
  size their clean episodes only, a season with none has no item, and a
  series with none and nothing downloaded has no Download menu.
- **§4.4 Episode detail** is a `List`: the series (the head board with its
  picture and name, a link whose name ends in a chevron so it reads as one; owner
  2026-11-09: episodes felt "totally disconnected from any recurring show"), the title,
  one facts line (date, network, sponsor, length; a full date on the episode page carries its weekday), Play or Pause, the
  download control, "Start an ear drama" when the episode's `script`
  names a bundled script (Decision 068), "Read the script" with the source named
  under it when the catalog links one (`episodes.script_url`; Safari over the app; it
  opens through `ScriptAccess.reading`, the one seam the coming reader that follows the
  voices will take over), "Automatic transcript" when the
  gate passed, the
  credits grouped by role (each name a push to its person, §4.13), Versions when there is more than one copy
  (each named by `recordings.label`, else by what tells it apart, bit rate and length,
  never "Recording 2"),
  and the rights line, except unclaimed, which is every show's default and is not
  drawn (owner, 2026-11-09). A part with no data is absent, never a
  placeholder. Play starts the audio in place; it never opens the
  player (§11.1). The toolbar carries Share: the system share sheet
  (`ShareLink`) with the episode's https twin,
  `https://eardrama.org/episode/{id}` (`SiteLinks.episode`,
  `apple/Core/Store/SiteLinks.swift`; DEEP_LINKS.md), so a person
  without the app lands on the web page. A link is shared, never the
  file (§4.8).
- **§4.4a A broadcast was a night** (bible B12; WEB-DESIGN §6.4d2 is the shared rule). The facts line is
  date, hour, network, sponsor or "Sustaining", length; the hour always says **ET**. Audition and
  Rehearsal join each copy's labels in Versions; with one copy, which has no Versions list, the word
  stands as a caption above the rights line. Broadcast history is a `DisclosureGroup` after About on
  the series page, closed, absent when empty, each run's years in their own column so the changes read
  down the edge (2026-12-25). Now Playing and radio mode read date, hour, network,
  sponsor or Sustaining.
- **§4.4b A run opens its episodes** (bible B25; WEB-DESIGN §6.4d3 is the shared rule). A run with
  broadcasts is a `Button` row in the Broadcast history `DisclosureGroup`: years, words, the count in
  caption under the words, no chevron, at least 44 pt tall, `.isSelected` while it is the narrowing. The
  season sections give way to one section headed by the row's words, with the count and **All episodes**
  (a button) in the header. The list scrolls to that header and VoiceOver focus moves to it. The choice
  is the screen's own state, so it survives a push to an episode and back.
- **§4.5 Search's results** (the words typed, §4.2) are debounced, series first (in the Sort's order, §4.2), then People (§4.13, word-prefix on
  the name, most episodes first, eight), then plays (B31 §3.3, WEB-DESIGN §4.6's plays rule, `PlaySearchSections`:
  **Plays**, word prefix on the title and author; **Characters**, a role's printed name from the library's
  `characters.json`, each row the play with "Role · N lines · author", most lines first; **Lines**, the plays with one
  speech line holding every word of three letters or more from the `search/lines/` shards intersected at the line,
  rarest word first (`search/said/` when a library has no line shards), those lines then checked in the script, only
  the exact phrase's lines when any holds it; scripts read once and not kept, a batch within about 1.6 MB a press,
  **More Lines (N plays)** for the next; each row the play's window, "Role · author" and the line in italic, verbatim,
  opening the reader at that line; *replaced* 2026-11-26: "plays (title and author, word-prefix)"), then "Aired {date}" when the query names an air date
  (`DateQuery`, contract §3.4), then episodes, then **Automatic transcript**
  (`Transcript.label`): episodes whose shown transcript says every query
  word of three letters or more, less those above, each row
  `TranscriptHitLabel`, the episode row plus the line where the words are
  said, italic, verbatim (`Transcript.snippet`), read from the transcript's
  own URL; the row stands alone when the text does not load.
- **§4.13 A person** (`PersonScreen`, `Route.person`; `withPerson`,
  contract §5) is a List: the portrait when one is served
  (`FaceFigure`, Decision 069) beside one caption of facts, the years
  from the people row and the episode count, then a section per series
  whose rows are `EpisodeRowLabel` with the roles as its note ("Cast as
  Mrs. Stevenson, Writer"). Order is a toolbar Menu with a Picker, Oldest
  first or Newest first, shown only with more than one episode; undated
  last either way. Each credit on Detail (§4.4) is a `NavigationLink` to
  its person. No bio is written (R13). The Mac uses the same screen in
  its detail column.
- **§4.6 Library** (direction B, owner 2026-11-23: *"Most people we exclusively use this app for listening, so let's do option B to make it easier for them to use the app that way."*; replaces D3-5's flat list and its rule that every section keeps its header and caption) is a `List` headed by a `Picker(.segmented)`, **Listening | Making**, remembered per device (`@AppStorage("ed.library.side")`, default Listening), then one foot under either side. **Listening**: **Up next** is the started episodes (the history store's in-progress ids, with their progress) then the queue in the person's order, each episode once, shown five rows deep and then "All N", which pushes `UpNextScreen` (`LibraryModel.upNext`; display only, the history and queue stores are unchanged; the queued rows keep `onMove` and swipe to remove, a started row swipes to Remove from History); **Shows you follow** is `FollowingShelf`'s show tiles (Following is not merged into Up next; Unfollow on a long press); **History** and **Downloads** are one line each with a count (Downloads adds the storage held), pushing `HistoryScreen` and the Downloads place (§4.8), never rows inline. **History lists every episode you have played, newest first, with no limit** (owner 2026-12-26, Decision 104): a half-heard row says the time left in the length's place, a finished one says **Played**; a press plays, from where it stopped or from the start, and the context menu has Open Episode. The line's count counts every row. *Replaced*: History listed finished episodes only. `HistoryScreen` removes one row (swipe or context menu) and ends with **Clear History**, which asks first, says whether the clearing reaches the account's other devices, and removes every played episode and saved place (never the queue, follows, or downloads; each removal is a marker that syncs). **Making**: **Your Parts** (one line, only when this device holds a class seat), **Productions** grouped by play (`LibraryPlayGroup`: one row per play with its production count and the newest one's progress line, never nine identical rows; a play with one production opens it, a play with several pushes `PlayProductionsScreen`), and **Classes** one line per class (signed in). Make a Class is Record's (`ClassDoors`, §4.19b), not Library's; a class a person belongs to opens Your Parts. *Replaced* (2026-12-18, audit A4): "Make a Class and Join a Class are Record's (`ClassDoors`, signed in)"; the account-based Join a Class gave no seat and is gone. **An empty part is absent**: no header and no caption (`SectionCaption` is not drawn in Library). A side with nothing at all is one sentence and one button ("Nothing played yet" with Browse; "Nothing recorded yet" with Record a Play). **The foot**, headed "Account and preferences", in this order: **Account** (§4.10), **Voices** (one row stating its state, "Kokoro · 1.0×", whose tap discloses the full Voices controls in place under it, `VoicesSection`; there is no Settings page, owner 2026-11-22; `AppStore.openLibraryVoices` still lands here with Voices disclosed), **Export my data** (`ExportSection`), **About Ear Drama** (pushes `AboutScreen`: Credits, Privacy, Take-down requests, §4.10a). Listen together is a player verb on Apple (SharePlay) and has no foot row. Marks ("In 3 scripts") has no place to open on Apple yet and is not drawn. The four states: loading is the skeleton rows; an unreadable catalog is `CatalogUnavailableView` heading the list; offline is the app-wide "You are offline." line (what is on the device keeps listing). Not yet seen on every device (SCRATCHPAD lists the frames).
- **§4.6b Better voices at first launch** (Decision 090; owner, 2026-11-26: *"Can we also ensure that the app download remains small, but that we start working on a onboarding for the app that allows for people to download the better quality voices for their chosen device?"*; PLAYS-DESIGN §2.8 rule 13 is
  binding and quoted: *"One step, skippable, never forced. A platform sheet over the app (never a page,
  a flow, or slides) headed Better voices"*). A `.sheet` on the root with
  `.presentationDetents([.medium])` and a drag indicator: a `NavigationStack`-less `Form` whose
  header is "Better Voices" in the title type, the fact line, then `KokoroControls` itself (the
  control `VoicesSection` draws: Download Voices (185 MB), progress and Cancel, The download failed.
  and Try Again), then **Not Now** (**Done** once ready). A swipe down is a skip. Offered only while
  `KokoroDownloadState.offersBetterVoices` holds and the store is not downloading
  (`VoicesOffer` in `Core/Plays`, the record `ed.voicesStep` in `UserDefaults`): never at launch (I017,
  2026-12-20: a first launch reaches Home with no sheet in the way; Library's Voices holds the download), once when
  the reader, a cast sheet or the recorder first opens. Free
  space is `volumeAvailableCapacityForImportantUsageKey` of Application Support; under the size plus
  20% Download is disabled with "Not enough space: N MB free." iOS draws no system-voices line (the
  Voices pane cannot be opened from an app). `APP_SKIP_ONBOARD=1`, or any other launch door, keeps it away (every UI test sets
  it; a harness launch on an owner device never meets the sheet); `APP_VOICES_STEP=1` (DEBUG) shows it without reading or writing the record. Playback carries
  on under the sheet.
- **§4.7 The transcript** is a sheet (`TranscriptSheet_iOS`,
  `apple/Shared/TranscriptViews.swift`) from Detail or the player, with
  Done. Plain, selectable text at the body size in a 680 pt measure,
  one sentence a line, fetched from archive.org when opened.
- **§4.7a The words follow the voice** (B19). WEB-DESIGN §4.5a, rules 1 to 5, in the sheet: with times, each cue is a
  row; the lit row is tinted (`brandSurfaceAlt`) with an ink bar; a drag stops the following and
  **Back to the line** stands at the foot; a row pressed plays from there through the one `AudioPlayer`. VoiceOver reads
  a row as a button and is not moved by the lighting. Reduce Motion jumps instead of scrolling. While the times are
  being read the sheet shows its one spinner; with none it is §4.7's plain text.
- **§4.8 Downloads** (`apple/Shared/Downloads.swift`) ride a background
  `URLSession` that the system relaunches the app to finish
  (`.backgroundTask(.urlSession)`), at most four transfers to a host at
  once, following archive.org's redirect to its storage node. A
  downloaded file is played, never exported: no Share or Files action.
  An episode offers Download only when its rights are clean; an unclaimed
  one streams, with no download control and no caption (Decision 071,
  2026-12-01). Earlier downloads stay listed.
  The Downloads place (`DownloadsScreen`; H5, December 2026, Android's
  `DownloadsScreen` is the model) top to bottom: a storage bar (Ear Drama's
  downloads, everything else used, the rest free; `StorageBar`,
  `StorageShares`) over "N used by Ear Drama · N free"; **Wi-Fi only**, a
  switch, on by default (`allowsCellularAccess` and
  `allowsConstrainedNetworkAccess` follow it; flipping it stops the
  transfers with their resume data, makes the background session again and
  carries on); the queue as one run (`DownloadRun`: "3 of 12", "3 of 12 · 2
  failed" or "Paused · 3 of 12", the bytes when every size is known, one
  progress bar), then **Pause** or **Resume** for the whole run (partials
  kept as the system's resume data, on disk so a relaunch keeps them),
  **Try Again** for the failed, **Cancel**, which asks "Cancel the remaining
  downloads?"; asking for a download while paused resumes the run. Rows group
  by series, each in the order it was asked for; a row's one line is its size,
  "N percent", "Waiting", "Waiting for Wi-Fi", "Paused" or the failure's
  cause with **Try Again**, and VoiceOver reads state and size ("Downloaded,
  41 MB", "Downloading, 40 percent", "Failed, Connection lost"). A single
  Remove (swipe or long-press) acts at once and offers **Undo** in a "Removed"
  banner (the file is deleted when it passes, at the next Remove, on leaving
  the place, or at launch); Cancel Download on a running row is final. A
  series' Remove asks first. At the foot **Remove all (N)** asks "Remove N
  downloads?". Empty, it says "No downloads." with one button, **Find
  episodes**, which opens Search. Every target is 44 pt. NOT built: the
  ongoing notification for a run (Android has it), and none of this is seen on
  a device yet. Playback prefers the finished
  file (`AudioPlayer.localFile`); a queued, running, failed, or partial
  download never plays, and the lock screen's picture is the one Now
  Playing draws, so with no network it is the typographic card.
  **December 2026 (G9, G10):** a bulk plan larger than the free space is
  refused in its own dialog ("Not enough space: needs X, Y free",
  `DownloadSpace`), the session never spends Low Data Mode
  (`allowsConstrainedNetworkAccess = false`), and the place's first row,
  "Retry N failed", restarts every failed download in one press
  (`DownloadStore.retryFailed`). Cellular is not yet a separate choice.
  CarPlay (G1, G4, G12): the manifest says multiple scenes on iOS; a stream
  that cannot start shows a one-line alert with OK and never pushes Now
  Playing; a message row reloads the lists when pressed. Delete Account
  names recordings and parts and says ear dramas made with others stay.
  Episode and series pages hand off through their https link (G5).

- **D3-8 Stations, Surprise, People, a person** (D3-8, 2026-10-30) Stations, Surprise, Search's people and a person's page follow WEB-DESIGN §6.4f in this platform's idiom: a `GrammarRow` per station and slot (`StationRow`, `SlotRow`; "Now" in an ink pill), head boards for Surprise's picks in a ScrollView, `PersonRowLabel` as a round-window row, and `PersonScreen` as a head board, a rail of `ShowTile`s, then date-block rows with the roles as the sub line.
- **§4.9a A station row is one action** (owner, 2026-11-04: *"eight heavy black Listen live buttons"*). The whole row tunes in, and its mark is a hollow 36 pt ring in ink: eight stations are equal choices, so none is filled. Ink fills only the one on the air, with "Listening live" beside it at regular width; a tap on that row stops it. Spoken as "Listen live to Drama".
- **§4.9b The radio as an optional download** (H10 part a, `RadioDownload`, `apple/Shared/RadioDownloadViews.swift`). One quiet **Download** menu on Stations, under the evening's heading, naming Tonight in 19xx and each station that has episodes to keep; never on Home. Only `rights == clean` slots are saved (Decision 071); the menu is absent when none is. A choice asks first: "Download N episodes?" over "About X MB. Wi-Fi only." (the Wi-Fi line only while the Downloads place's switch is on), or the free-space refusal; nothing starts before it. The files are ordinary rows in the Downloads place under their series. A file the radio asked for is held until its evening has ended plus 12 hours and is then removed silently, unless the person also downloaded that episode on its own (that keeps it); Remove acts earlier. Offline the tuned-in station plays only slots with a finished file and skips to the next that has one; "You are offline." stays the one line. A station's evening is its next 12 hours. Not on tvOS.
- **§4.9 Stations** (was Radio, Decision 068) opens with the stations row,
  the web's §4.9 as the List's first section (`StationsSection`): Tonight in
  19xx first, then each genre station from `stations.json`
  (`APIClient.stations()`, `StationClock.onNow`), one row each with the
  station's name, what is on now (series, then title), and a trailing
  "Listen live" (bordered prominent; "Listening live" bordered while on,
  which pauses). Tonight's row carries "Starts at" / "Ended at" outside the
  evening, so the evening's header no longer does. Before the evening Tonight's row scrolls to the schedule
  and moves VoiceOver to its heading, with a down chevron where the play mark sits (design audit, 2026-12-24; the
  Mac shows the schedule beside the row, and the TV moves down by focus). A genre station whose slot on now has no
  recording reads "Next at 1:30 PM" and the show, or "Off the air". A genre station tunes in
  through the same `LiveRadio` (`tuneIn(station:)`) with the slots of the
  next twelve hours, resolved in the open catalog on tap. Then Tonight in
  19xx (`RadioScreen`, `apple/Shared/RadioScreen.swift`), the web's §4.9 in a `List`: the
  evening `tonight.json` publishes for the device's own calendar date
  (`RadioClock.localDate`, never the UTC date), fetched through
  `APIClient.tonight()` from the catalog's Release (contract §2, §8).
  A header of "Tonight in 1942", the evening's date, and the network
  and station; when the date offers other published years (Decision 067),
  a menu Picker "Year" under it loads that year's whole evening on
  tonight's clock (picking stops listening live); then one row a slot.
  An evening shows whenever any of its programs survives. Each row shows one time, the
  listener's own (owner, 2026-10-31: "7:00 PM · 9:00 PM ET" read as two
  shows; the paper's Eastern time is not drawn). The slot on the air says "Now" and takes the
  surface-alt row background, repainted every 15 seconds from the
  file's instants. A surviving slot is a link to its episode with a
  borderless Play that plays it from its start, with no chevron and its
  length on the event line, so the title keeps the row's width at 375 pt;
  a gap is one quiet line with no picture frame: the time, then
  `known_series` where the file sets it, else "Not surviving" (or "Not
  in the catalog" for a withheld slot or one the open catalog lacks). Two or more consecutive gaps
  fold into one quiet line, "7:15\u20139:00 PM \u00b7 5 programs not surviving" (`RadioClock.entries`), that
  opens to the individual lines; a playable slot is always its own row (web, Android and tvOS the same).
  The newspaper's printed text is never drawn (Decision
  067; the file no longer carries it). Before the
  evening Tonight's row says "Starts at", after it "Ended at"; during it,
  "Listen live" (`LiveRadio`, `apple/Core/Radio/LiveListening.swift`)
  joins the slot on the air at the clock's offset, and each later
  surviving slot starts at its own time. A pause, another episode, the
  sleep timer, or the last slot's end stops it, and a live slot queues
  nothing behind it, so nothing autoplays after the evening (R14).
  While live the button reads "Listening live"; pressing it pauses.
  No file, or no evening for today, is the empty state "No evening is
  published for today"; an unreachable file is "Tonight could not
  load" with Try Again. The listing's credit is one caption link,
  "Schedule: {paper}, via {source}".

- **§4.11 Surprise** (`SurpriseScreen`, `apple/Shared/SurpriseScreen.swift`;
  Archive Watch PARITY §5) is a `List` of three picks drawn from the
  data when it opens, and Shuffle in the toolbar to draw again: **an
  episode** (a served, recommendable episode with a recording, at
  random, `CatalogDatabase.randomEpisode`), its series, title, and date,
  with Play; **an evening** (one of `tonight.json`'s evenings), its date
  and network, with Play, which plays its first surviving slot from the
  start, never live and never a queue; **a play** (one castable script),
  its title and author, with "Record This". Each plays or starts
  in one tap. The draw is the platform's own random: nothing needs to
  match another device. No copy is written; a pick with no data is
  absent.
- **§4.10a The site pages are About Ear Drama**, the foot's last row (§4.6), a pushed list: "Credits", "Privacy", "Take-down requests", each a `Link` to
  the website's page (`SiteLinks`), opened in the system browser. An
  empty Library keeps them (§7.4). Names only; the pages carry the words.
- **§4.10 The account lives at the foot of Library**, never a tab, a
  gear, or a sheet at launch (§3.1; Decision 057: optional, never at
  first launch). Library's last section is one row, "Account", whose
  value is the state: "Not signed in", "Synced {time}", "Sync failed",
  or, while the build carries placeholder ids (`Accounts.xcconfig`),
  "Not available" with the row disabled and no error. An empty Library
  keeps the row under its empty state (§7.4). The row pushes
  `Route.account` (`AccountScreen`, `apple/Shared/AccountScreen.swift`):
  signed out, one caption, "What this device has played is kept and added
  to your account." (the web sheet's words: the merge is a fact nobody can
  see), then §3.6d's column: the system `SignInWithAppleButton` first and
  "Sign in with Google" under it (App Review 4.8: Apple wherever Google
  is), centered on the page with no card; signed
  in, the provider, Last sync, the last error in the error color when
  there is one, Sync Now, then Sign Out and Delete Account. Delete
  Account asks first in a confirmation dialog that says what goes
  (5.1.1(v)); an Apple account then asks Apple once more for a fresh
  authorization code, sent with the deletion so the Worker revokes the
  Apple token. Signing in keeps the device's history: it is sent to the
  account once (`/v1/sync/merge`). Signing out and deleting forget the account: its tokens leave the
  Keychain and the sync cursor, last sync, and last error leave the
  device; deleting keeps the device's listening.
  **Sign Out asks about this device's listening** (Decision 099, owner 2026-12-18; audit WL-16): a
  `confirmationDialog` titled "Sign Out" with **Keep Listening on This Device**, **Clear Listening from This
  Device** (`role: .destructive`) and Cancel. Listening is what sync carries: history with positions, the
  queue, follows. Clear removes those from the device (the account keeps its copy); Keep leaves them and
  remembers the account they were last synced to, and the next sign-in merges kept rows only into that same
  account (any other account receives only rows changed after the sign-out). Takes, productions and
  scripts are never touched. (*Replaced* 2026-12-18: "Signing out and deleting keep the device's listening and
  forget the account" with every row sent to whichever account signed in next.) Sync runs on sign-in, on Sync Now, and when the app comes to
  the front or leaves it.
- **§4.14 Record** (Decision 075; the web's §4.15 is the shared rule). The title
  **Order (2026-12-27, docs/SCREENS.md):** Your Scripts and Add a Script are rare, so on a phone they stand under
  Today's Scene, never above it.
  is in Big Shoulders (§6.2), and so is every section heading on Record. **At compact width there is no small
  title** when scrolled (2026-12-27): two word buttons left it cut to "Rec..."; the large title and the tab say Record.
  **Join With a Code** (§4.19b item 1) is in the bar,
  leading; **Make a Class** and **Add a Script** are one toolbar group, both
  in words at regular width. **At compact width there is no lone plus**
  (2026-12-26: it did not say what it adds, and the bar does not fit a third
  word at 390 pt): **Add a Script** is the last row of **Your Scripts**, a
  plus and words, so that section is always drawn there. *Replaced:* "on
  iPhone Add a Script stays its plus". **Yours is two rows, then All N**
  (design review S10 and Part 2; WEB-DESIGN §4.15 item 1 is the shared rule):
  Your Parts first and not counted, the two newest, then "All N" (N every
  row), which pushes the whole list titled Yours. A row of one's own says how
  far it got, "Mr. Roberts, 12 of 40 lines" (PLAYS-DESIGN §2.14 rule 2);
  Delete is the row's swipe and context menu, never a button on the row. The page
  leads with the person's own work, each absent when empty: Yours (first row
  **Your Parts**, "From your class", when the device holds a class seat, no
  student's name), Your scripts, Classes (only those taught), then Today's
  Scene. No field stands on the page. **Today's Scene, wide** (a column of 700 pt or
  more): two columns inside the board, the words and buttons in 290 pt
  (the title at the page-title size, **Try a Line** across the column,
  **Hear It** and **Read** halves under it) and the script beside them at
  most 560 pt wide, 45 to 75 characters a line. **The script shows whole
  speeches**, up to nine lines wide and six in one column, and never cuts
  one mid-sentence; the first speech always shows. The Plays heading and
  its chips are on the first screen of the open Duo. A
  tab whose root is a `List`: **Yours** (this device's productions and the
  shared ones not yet opened, each row "N of M lines recorded",
  "Recorded" or "Shared" ("Finished" is retired, §4.12d item 7); a production with no take is never a row and is
  deleted when the studio closes without one and whenever the store loads,
  PLAYS-DESIGN §2.3 rule 3a; absent when empty), **Today's Scene** (§4.1's
  card; *replaced* 2026-11-15: "Today's Play (the board with Record This
  and Parts)"), **Plays** (B31 §3.1, owner 2026-11-26: *"We need to research a FAR BETTER way of searching for and finding a play that you might like to perform/record. I'd love to see themes and collections for plays and different ways of finding plays to read or record."*; WEB-DESIGN §4.15 item 3 is the shared rule; `apple/Shared/PlayFind.swift`
  over `apple/Core/Plays/FindCore.swift`, held by `FindCoreTests` to js/find.test.js's fixture): Record carries
  `.searchable` with the prompt "Titles, authors, characters, lines"; two letters or more replace the page under it with
  the search's play sections (§4.5) and hide Yours, Today's Scene and Made Here. Otherwise: **the facets** as one
  sideways row of chips, each a `Menu` of an inline `Picker` whose values carry their counts against the other picks
  (a value with none is not offered unless chosen): **Voices**, **Length**, **Form**, **Era** (the index's `facets`,
  never computed here: 1-2, 3-4, 5-6, 7-10, 11+; Up to 10 min, 10-20, 20-40, 40-90, Longer; the forms with Not named;
  the seven eras with Undated), "Sort: Fewest voices" (Fewest voices, Shortest, A to Z), then **Filters**, a sheet
  (`Form`, a section per facet adding How the lines are shared, Subject, Literature of the original and One act, each
  value a row with its count and a checkmark; Clear Filters, and "Show N plays" counted live); Clear leads the row when
  anything is chosen. With nothing chosen, **the ways in**: each a section whose heading is the rule that fills it, the
  count and **All** at its right (pushing `PlayRoute.collection` or `PlayRoute.scenes`), from January to March
  **Published in {year}** (PLAYS-DESIGN §3), then the editor's collections
  first (its credit under the heading; absent while the file is empty), **Scenes for two voices** (scene cards: the
  heading as printed and minutes, the play, the parts' names, on the play's board; a card opens **that scene's
  production**, made on the first tap, as Record This opens a play's, and a Read button on its corner opens the reader at
  its line; *Replaced* 2026-11-26: "a card opens the reader at its line"; the four rules of a scene's production (PLAYS-DESIGN §2.12, binding here): (1) its cast sheet lists only the parts with a line in the range, and its voices and minutes are the range's; (2) Done means every line of those parts in the range has a chosen take, never the whole play; (3) Listen Through, export, Read together and Share hold only the range, a cue outside it is out of the mix, and its title is the play's with the heading ("Adelphi, Scene II"); (4) a revision that moves either bound drops the range and says so ("The scene's lines changed. This production is the whole play now."). A production without a range is unchanged.), then `ten-minutes`, `two-voices`, `star-part`, `one-act` under the catalog's titles; a play appears once on
  the screen. Then **the grid** under the sort's name with its count. Each play a tile in the show tile's grammar on
  the form's board (else neutral): the window holds a picture of the play, else its label (§6.r); the cast fingerprint
  in the strip slot; "N voices · About M min"; Read on the window's corner. The four states: loading is the spinner
  under the Plays heading; a failed read "This did not load." with Try Again (offline: "You are offline."); filters
  that match nothing "Nothing matches these filters." with Clear Filters; a search with no hit "No plays match "q"."
  with Add a Script. A library built before B31 has no facets or collections: Voices and Length only, no rails but
  the scenes'. iPad and the open Duo take the same page at regular width with more columns; the sidebar is the app's.
  *Replaced* 2026-11-26: "the castable library under a chip bar like Browse's: Voices 1-2 / 3-5 / 6-10 / 11+, Length
  Under 30 min / 30-60 min / Over an hour ..., Kind Radio play / Stage play ... each play a tile whose window draws its
  cast (one bar per speaking part, largest first, up to seven ...)");
  then **Made Here**. The author line is each author's `display` name.
  Pushes `PlayRoute.script` and the cast sheet as before.
  **Added 2026-11-24 (Decision 088.3, R4-6)**: a `+` toolbar button, **Add a Script**, pushes
  `PlayRoute.addScript`. **Your Scripts** is a section after Yours, absent when empty; swipe to delete
  with the platform's confirmation.

- **§4.15a Read along** (PLAYS-DESIGN §2.11 binding, rewritten 2026-11-23; web sibling WEB-DESIGN §4.16a).
  **Doors**: a production's **Read Along** (`ReadAlongButton`, `StudioTarget.along`) and a finished drama's
  **Read Along** (`StudioTarget.drama`) open the reader and start reading at once from the reader's place; the
  reader's **Hear the Cast** makes the same `AlongModel(table:)` over the play's cast. **One model**:
  `AlongModel` (`apple/Shared/AlongModel.swift`) with three kinds (production, drama, table) over
  `LiveListenThrough` or `FinishedListen`; `ReadAlong` (Core) holds the pure parts: the line by plan, the
  follow, `spoken`/`word` (an `AVSpeechSynthesizer` range onto `lineText`), `textWords`, `kokoroWords`, the speed
  steps. **The word**: `SystemListenSpeaker` passes `willSpeakRangeOfSpeechString`; `KokoroLive` schedules each
  piece at a known sample of its `AVAudioPlayerNode` and reads the node's `playerTime` every 40 ms against the
  duration model's word starts (`KokoroReader.renderPieces(onTiming:)`); the page draws it with
  `ReaderLayout.drawWord` (a hue fill and a 2 pt rule), Scroll with an `AttributedString` run. **Turning**:
  `alongHeard` turns to a line, `alongWordHeard` turns when the word reaches a page not in the spread; a drag,
  tap or key stops it and **Back to the Line** returns. **Transport** (`AlongTransport`, the bottom bar): the
  speaker in the part's hue, Previous Line, Play or Pause, Next Line, the Speed menu ("1×", a Picker of the seven
  steps), Stop; icons only at compact width (each with its accessibility label), Play / Pause with its word and
  the page count at regular width (the open Duo, iPad). Speed is `ed.along.speed`; takes play at
  `AVAudioPlayer.rate`, a drama at `AVQueuePlayer.defaultRate` with `.timeDomain` items. Reduce Motion cuts the
  slide (`move(toSpread:)`). Seen on the open iPhone Duo 2026-11-23 (muted, Debug): the word moving in the
  hue on both pages of the spread, a page turning by itself inside a long speech, Kokoro and system voices. **Not built**: VoiceOver landing on the line heard when it moves into the page (rule 5's second half);
  Scroll marks the word in speeches only (a direction read aloud keeps its line tint).
- **§4.15 The script reader** (Decision 076 S1; PLAYS-DESIGN §2.7 is binding
  on the verbs, WEB-DESIGN §4.16 is the sibling; port spec
  `docs/research/design/R2-reader-port-brief.md`). **Read** sits beside
  Record This on a play's page, on Today's Scene, and as a book button on
  each Record tile; it needs no account. The reader is a
  `fullScreenCover(item:)` (never `isPresented`, ios-production-gotchas)
  over the tab, so the tab bar steps aside: a toolbar with Close, the
  title over the act and scene (`.subtitle`), and Contents, Search and
  Text (`Label`s, so the Duo's vertical strip can carry them); a bottom
  bar with **I'm Playing** (a `Picker` in a `Menu`), Next Line and Hide
  My Lines (a `Toggle` styled as a button), and the page count.
  - **Pages by default**: the script laid out into pages by TextKit 2 at
    the current size class and Dynamic Type, shown in a horizontal paging
    `ScrollView` (`.viewAligned(limitBehavior: .always)`: `.paging` counts
    the side insets of a phone held sideways), a slide, never a
    curl. Two facing pages when the reader has a regular-width area of at
    least 860 pt, measured: the open Duo is 867 to 951 pt beside the strip, an 11-inch iPad in portrait 834 (iPad landscape, the open Duo, a wide window); one
    otherwise. Turns: swipe; a tap on the outer fifth of either side;
    hardware keys ← → ↑ ↓, Page Up/Down, Space and Shift-Space (pedals),
    with the reader holding key focus (`.focusable()`, `.onKeyPress`) so an
    arrow turns the page instead of moving focus. **Scroll** (a setting):
    one `ScrollView` with a `LazyVStack` of lines, `ScrollPosition` by line id.
  - **Position** is a line id per script in `UserDefaults` with the part,
    restored on open; a Dynamic Type, text size, spacing, rotation or
    window change re-paginates and scrolls to the page holding that line.
  - **Text** (a sheet, `.presentationDetents([.medium])`, on a phone; a
    popover on its toolbar button at regular width, §3.6c): size over
    seven steps on top of Dynamic Type, line spacing, Pages / Scroll.
    **Contents** and **Search** are sheets (a `List` of acts with scenes;
    `.searchable` over `PlayScript.search`). Contents ends with a **Words** section
    when the script uses any (PLAYS-DESIGN §2.7 rule 11): a `DisclosureGroup` per
    word, the meaning and its citation as a `Link` to the page image. The
    selection's edit menu (and the Mac's context menu) gains **Meaning** for one
    of those words, in a sheet.
  - **I'm Playing**: the part's lines carry a leading rule and tint in its
    hue; Hide My Lines draws its words as capsules in the hue (the text
    still laid out, so pages stay put); a tap peeks one.
  - **iPad and Duo**: the same reader; at regular width two facing pages.
    On the **open iPhone Duo** the reader is the primary pane of the
    studio's `ArrangementView` (S4, iOS 27.1, gated); in S1 it is the
    reader alone, full width, two facing pages (the inner display is
    regular width). Closed Duo: one page. Nothing branches on the device,
    only on width (`onGeometryChange`).
  - The line is addressable by id (an `id` per line view, `ScrollViewReader`)
    and each printed run keeps its offset into `lineText`, for marks (S5),
    the read-along's `follow(line)`, and the studio dock (S3).
    A run of spaces where a transcriber wrapped a line is drawn as one space, and
    the words after it keep their offsets (picture audit, 2026-12-31).
  - **Distance and radio cues** (PLAYS-DESIGN §2.7): the `mic` SF Symbol, muted, before the
    parenthesis, on both the Core Text page (drawn over two figure spaces, so no word or mark offset
    moves) and Scroll. The studio's act (§2.9 rule 6a) is body strong in ink in the status row.
  - **The Ear Drama page** (PLAYS-DESIGN §2.7 rule 10, binding; frames in
    `docs/research/design/R2-play-typography.md`). Port `ReaderCore.layoutOf`,
    `isVerse` and `cueTail` to `PlayScript` in Core with the web's fixtures as
    golden cases (the run-in speaker, emphasis, the sound lane, brackets,
    verse). In TextKit 2: the name is `.headline` in the part's hue on its own
    paragraph with `NSParagraphStyle` keep-with-next; the words `.body`; at
    compact width the name stands over the words, and when a page is 30 em or
    wider (iPad, the open Duo) it moves into a right-aligned 8.5 em gutter
    (`headIndent` for the words, a tab-stop column for the name). Verse is a
    paragraph per printed line with `headIndent` 1.5 em for turnovers; a
    direction inside a speech italic `.secondary` with the parentheses added
    as attributes (never in the stored text); a stage direction an indented
    italic `.secondary` paragraph with a part named in capitals in its hue;
    a cue a row with `speaker.wave.2` and the cue in `.caption` capitals on
    a `.quaternary` fill. The front page (title `.largeTitle`, authors,
    Parts in their hues), an act opening a page, a scene `.title2`; a page
    that opens inside a speech heads with "NAME (cont'd)" in `.caption`. I'm
    Playing tints the part's speeches with a leading rule and underlines the
    cue (`.underlineStyle` in the hue). VoiceOver reads a speech as the name,
    then the words (one accessibility element per speech).
  - **The studio** (Decision 076 S3; PLAYS-DESIGN §2.9 binding; web sibling
    WEB-DESIGN §4.16 item 14; port spec `docs/research/design/R2-studio-port-brief.md`).
    `RecordingScreen`'s one-line stage is replaced by the reader with the studio
    attached: `ScriptReaderView(script:, studio: StudioTarget(production:, part:))`,
    opened by the cast sheet's Take Part / Record / Record Again (it was Open Part, §4.12d) and by **Record** in
    the reader's bottom bar once a part is chosen. The `RecordingSession` engine,
    take model and three-mode goldens are unchanged; Core gains `Production.deleteTake`
    (refused for the chosen take) and a part-scoped `discardUnused`.
    - **On the page**: each of my lines carries its take state after the name
      (`circle`, `circle.fill` + count in the hue, `exclamationmark.triangle.fill`),
      a `Button` that makes the line current and opens its take list; the current
      line outlined in `.primary`, dashed `record` red while its cue plays, solid
      while the microphone is open. Every other part's line a device voice reads
      carries, after the name, a dashed ring in the part's hue with `waveform` and
      the voice's short name ("Zoe"), a `Button` that opens that part's voice picker;
      none on a line with a usable human take (PLAYS-DESIGN §2.9 rule 3a, 2026-11-15).
    - **A take that ends some other way** (2026-12-18, PLAYS-DESIGN §4.7, §4.4a): the
      status row's "Line 3 of 44" gives way to one sentence in the error color
      with `exclamationmark.triangle` until the next press that records: "The
      microphone heard nothing.", "Another app is using the microphone.", "The
      microphone stopped." A lock or a switch to another app ends the take the
      same way. After the microphone is refused the gate keeps **Start
      Recording** above its sentence and **Open Settings**, and returning with
      it allowed clears the sentence (`scenePhase`). The idle timer is off
      while the studio is started, a read-along runs or a room is joined
      (`keepsScreenAwake`, one counted holder shared with radio mode). The
      round control's caption is hidden from VoiceOver (the control says it);
      "Recording 0:03" is marked as updating; the glyph scales with Dynamic
      Type inside its fixed 52 pt circle.
    - **Listen From Here and Again** (2026-11-15, PLAYS-DESIGN §2.9 rules 5, 6):
      the transport ends with `play.fill` "Listen From Here" (`stop.fill` "Stop"
      while it plays); in Run Through with no run on, a line holding a take shows
      **Again** in the status line, and that single take's round control reads
      Cancel / Stop.
    - **Compact width** (iPhone, the closed Duo, a narrow iPad window): the
      dock is a `.safeAreaInset(edge: .bottom)` under the pages: the mode
      `Picker(.segmented)`, the status line (line place and takes; speaker and
      "Device voice" during a cue; "Recording 0:03" and the level meter), and the
      transport (Previous, the round record control at thumb height, Next, Hide
      My Lines). Takes, Cast, Listen From Here, Delete Unused Takes and
      Microphone (*Replaced* 2026-12-18: Done With This Part; the dock's **Done** is §4.12d item 3) are one sheet (`.presentationDetents([.medium, .large])`)
      from a Studio button (a `Label`) and from the status line.
    - **Regular width of 860 pt or more** (iPad landscape, the open Duo, a wide
      window): the same studio as a 340-380 pt trailing pane in an `HStack`
      with the reader (`onGeometryChange` on width, never the idiom); the
      reader lays out again in what is left. On the open Duo with iOS 27.1
      this becomes `ArrangementView { reader } secondary: { studio }`
      (`.split.axes(.horizontal)`, S4, behind `if #available(iOS 27.1, *)`); the
      toolbar items stay `Label`s so they move into the Duo's vertical strip.
      **The pane's measures are PLAYS-DESIGN §2.9 rule 7a.** (*Replaced* 2026-12-26: the unsized `ArrangementView`,
      which gave the pane 433 of the flat Duo's 867. It is used only while the screen is partly folded; flat, the
      `HStack` with a 360 pane stands on the Duo as on an iPad. The pane's 16 is padding, not `pageMargins()`, whose
      margin did not appear there; why is not yet measured.)
    - **Folding during a take** (Decision 080; owner 2026-11-16, Q4: *"Keep
      recording"*). Closing the Duo mid-take changes only the width: the reader
      lays out at compact width with the dock (the script, the round record
      control and Stop on the outer display), the take, the run and the cue go
      on, and opening the phone brings back the pane on the same line. Nothing
      that records lives in a view: `StudioModel` belongs to the reader's
      loader (it ends only when the reader closes), `RecordingSession` and the
      `LiveAudio` engine are Core, and no `onDisappear`, `scenePhase` or size
      branch inside the reader stops audio (a cast reading, `table`, stops with
      the loader too). When the hardware reconfigures under a take
      (`AVAudioEngineConfigurationChange`, an interruption's end) the engine
      restarts and puts its tap back on the same capture, so the take file
      holds what came before and after (`FoldContinuityTests`). The 860 pt
      switch never rebuilds the session, only its controls.
    - **Keys** (iPad keyboard; the reader holds focus): Space record / stop /
      cancel, J / K my next and previous line, R record again, Return keep.
    - Delete Unused Takes asks with a `confirmationDialog` naming the count; a
      take's Delete is a swipe action and a context-menu item, absent on the
      chosen take. The microphone prompt and the microphone check, once a launch, are
      §4.12d item 5's, shown in the dock (*Replaced* 2026-12-18: "Headphones, room tone"); no account line ever stands beside the record
      control (Decision 079, F11). Leaving the studio with no take deletes a
      local, unshared production (PLAYS-DESIGN §2.3 rule 3a).
  - **Stage directions and Sound as parts; the sound board** (B32, 2026-11-26;
    `docs/research/design/B32-sound-board.md` §2-§3 and §7 binding on the verbs,
    Decision 091 on the mix; web sibling WEB-DESIGN §4.16 item 14a, whose rules
    this mirrors; owner 2026-11-26: *"I'd like to add the ability to record both
    stage direction (as a character) and foley sounds within a well-designed
    foley (or sound effects, depending on the need of the play)
    soundboard/interface that would allow someone to add sounds in the
    backgrounds of a recording."*). Core: `SoundBoard` (slots, edits, the
    manifest reader and its rights gate, search, the live listen's schedule),
    `OwnSoundStore` and `SoundPackStore` (`SoundStore.swift`), `LiveCues`;
    views: `apple/Shared/SoundStudioViews.swift`; tests `SoundBoardTests`.
    - **The cast sheet** lists **Sound** after the speaking parts on every
      script (`castParts` always ends Sound, then Stage directions when there are
      any): "N cues" (the reader's cue rows), "Add sounds" with none; taken,
      "9 of 12 cues · 2 beds". Stage directions keep their voice chip ("Not
      read" until cast); taken, "6 of 22 recorded · the rest silent". A shared
      production lists Sound only where its record holds the part
      (`PlaysShare.castParts`): a Sound row with no board behind it never
      appears, and the TV lists none.
    - **Stage directions** in the studio: each direction carries its take state
      at the line's end (`circle`, `circle.fill` and the count, the warning),
      a tap there opens its takes, a tap on the line makes it current; **Done
      With This Part** is enabled from the first take: an unrecorded direction
      is silent and never blocks.
    - **The Sound part's studio**: each cue row is a **slot**, its mark at the
      line's end (an empty `circle`, `speaker.wave.2.circle.fill` with the count
      past one, `minus.circle` for Leave Silent); the current slot's line is
      outlined in ink; a bed draws a 3 pt rule in the left margin from its first
      line to its last. A tap on a line with slots selects its slot (the next one
      on the same line when one is current). **Add a Sound Here** is the first
      item of the edit menu a long press opens (`UIEditMenuInteraction`) and of
      the Mac's context menu; the slot it makes is removed when left empty. The
      dock: no mode control; one status row, "Cue 13 of 34 · Thunder, close ·
      After"; the transport is Sounds (`speaker.wave.2`, opens the board),
      Previous Cue, the round record control (a performed cue: a take of the
      Sound part on the slot, never a line's chosen take; the microphone check, without its
      headphones line, comes at the launch's first press, §4.12d item 5), Next Cue, Listen From Here. Keys
      (iPad keyboard): Space records, J / K next and previous slot, S the board,
      L Hear It in Place.
    - **The board**: a `.sheet` with `.presentationDetents([.medium, .large])` and
      background interaction up to medium on compact width; the 860 pt pane at
      regular width (it replaces the studio panel there); the Mac inspector.
      Top to bottom: the slot (caps "CUE 13 OF 34 · URIAH" and the cue's words)
      and **Leave Silent** while it is empty; **In This Cue** (each sound: play,
      title, its length and placement, Remove by button, swipe and context menu;
      the selected one shows Before · Under · After · Bed as
      `Picker(.segmented)`, **Start** a `Stepper` of 0.1 s down to −2 s,
      **Level and Fades** a `DisclosureGroup` (level −12 to +6 dB, fade in and
      out None, 0.2, 0.5, 1, 2 s, Under's length Whole or Loop to the End of the
      Line, Under Voices the lane's, Off, or −3 to −18 dB), a Bed's **Until** (a
      tap on a line of the page; the sheet drops to medium while it waits) and
      **Establish** (`Picker(.segmented)`: Off, 2 s, 3 s, 4 s; PLAYS-DESIGN §4.2), and
      **Hear It in Place**); `.searchable` (opened holding the cue's first word
      that is a tag in the pack, else the first a "Make it yourself" passage answers); one row of category chips (single select);
      the results (audition, title, "0:06 · OpenGameArt · CC0", Add / In Cue;
      the title opens its record: source page, license, evidence, date
      checked); a category not downloaded heads its rows with "Weather · 1.3 MB"
      and Download, its rows dimmed. The macOS board's search is a field at the
      top of the inspector (`.searchable` would land in the window's toolbar).
    - **The pack is a source that may be absent**: `SoundPackStore.manifestURL`
      is nil until the owner rules on its archive.org item, and the library then
      shows nothing: the board is Mine, performed cues and Leave Silent. Read
      through `APIClient.soundPackData`; a row without a license in {CC0-1.0,
      PDM-1.0, US-pre-1926}, an evidence URL and a checked date, or from a
      refused host, is never listed; each file checked against its sha256.
    - **Mine** (own sounds): `Application Support/Sounds/mine/` (FLAC, the take
      format, and `index.json`), never synced, uploaded, shared or published; the
      production stores the id and the name. **Record a Sound** (up to 30 s;
      nothing plays, so no headphones gate) and **Bring a File**
      (`.fileImporter(allowedContentTypes: [.audio])`, up to 10 minutes and
      50 MB, decoded to mono 48 kHz). A slot whose own sound is not on this
      device reads "On another device". Export my data carries each one whole
      (docs/EXPORT.md `ownSounds[]`). Publish says first, as a warning: "Your
      own sounds stay on this device. The published play leaves them out."
    - **Listening**: Listen Through, Listen From Here and Hear It in Place play
      the cues at their lines (`SystemCuePlayer`, an `AVAudioPlayer` per cue),
      ducked while a voice entry sounds; a complete play renders the mix with
      the duck (`MixRenderer`, Decision 091). A sound this device lacks is named
      before the mix and the export: "2 sounds are on another device: Owl at
      night, Gate creak." with **Export Without Them** and Cancel; a mix without
      them is never recorded as current.
    - **Make it yourself** (2026-12-25, craft bible C6, B7; web sibling
      WEB-DESIGN §4.16 item 14a). *At most one quoted passage, only where the search or category asks for it, always with author, book, and year.*
      `SoundBoard.passage` over the bundled `craft-words.json`: under the
      results, or in the no-match and empty states above Record It; the typed
      words decide, else the category. Body text, then the citation as a
      `Link` to the page image. No heading, no box. The Mac inspector is the
      same view; the TV has no board.
    - **Hide Sound Names** (2026-12-25, craft bible C11, B14; web sibling WEB-DESIGN
      §4.16 item 14a). A `Toggle` above the library (in the pane and on the Mac under Search sounds, directly on the
      names it hides; the pane's field is the board's own row, never the script's bar), off each time the board opens, never stored or scored. On: search, the chips and category names,
      In This Cue, the quoted passage and Mine's buttons step aside; every
      sound reads "Sound 1", "Sound 2" with only its length, VoiceOver
      included ("Play Sound 2"), and **Show Name** stands where Add stood and
      reveals that one row. The TV has no board.
    - **States** (B32 §7): the manifest loading, three skeleton rows; no match,
      "No sound called “zeppelin”." with **Record It**; Mine empty, "No sounds of
      your own yet."; unreachable, "The sounds could not be reached." with Try
      Again; a failed category download, Try Again in its header. No hint
      banner, no walkthrough. On the open Duo (§4.20) the board is the pane;
      folding during an audition changes the layout only.
  - **Marks** (Decision 076 S5; PLAYS-DESIGN §2.10 binding; web sibling WEB-DESIGN
    §4.16 item 15; port spec `docs/research/design/R2-marks-port-brief.md`). Core
    gains `MarksCore` (the anchor, `snapWords`, `pointAfter`, the overlap rules,
    `place` over `catalog/tests/golden/marks_anchor.json`, the notebook order) and a
    `MarkStore` (a JSON file per script in Application Support, `Marks/<script id>.json`,
    the web's shape; never `UserDefaults`, never iCloud until the sync phase).
    - **Selecting**: the Core Text page takes a text selection with the system's own
      handles (`UITextInteraction` over a `UITextInput` adapter of the page, or a
      read-only `UITextView` per page in TextKit 2, whichever keeps the layout): the
      selection maps to (line id, offset) through each drawn run's offset. The edit
      menu (`UIEditMenuInteraction`, iOS 16+) gains **Highlight, Underline, Breath,
      Pause, Beat, Note** as `UIMenu` actions after the system's Copy and Look Up,
      the native mark bar (Books' own place for it). A tap on a mark opens the same
      menu for it: the four hues and Delete for a highlight, Edit and Delete for a
      beat or note; Delete offers Undo through the shake-free `UndoManager` (the
      toolbar's Undo, ⌘Z on a keyboard).
    - **Drawing**: highlights as a fill behind the glyph runs (`Color.mark(_:)`, the
      generated token), underlines as a 2 pt `.primary` rule, a note's words under a
      dotted rule with `note.text` after them; breath `/`, pause `//` and beat `//`
      with its label (`.caption` capitals in a rounded outline) drawn by the layout
      in the space between two words, never inserted into the attributed text.
      A point mark re-paginates; a highlight does not.
    - **Pencil ink** (iPad, Apple Pencil): **Ink** in the reader's toolbar (a
      `Toggle`, `pencil.tip`) turns on a `PKCanvasView` per line block
      (`drawingPolicy = .pencilOnly`: a finger still turns pages and selects),
      sized to the block; its `PKDrawing` is stored with the line's anchor
      (`Marks/<script id>-ink/<line id>.drawing`), so ink moves with its line on
      reflow, a new text size (strokes scaled by the size ratio) and a page turn;
      a line a revision changes keeps its ink only when its text is unchanged,
      else the drawing is listed in the notebook as not placed (never drawn on
      other words). `PKToolPicker` is the system's; Scribble writes into a note's
      field. iPhone and Mac draw the ink read-only at the same anchor.
    - **Notebook**: **Marks** in the toolbar (`bookmark`, a `Label`) opens a sheet
      (`.presentationDetents([.medium, .large])`): a Show Marks `Toggle`, then a
      `List` of every mark in script order (glyph, speaker in `.caption`, the
      words, a beat's label, a note), a tap closing the sheet and going to the
      line; **Not Placed** as a second section with swipe-to-delete. Empty:
      `ContentUnavailableView` "Select words on the page to mark them."
    - **Keys** (iPad keyboard, with a selection): H, U, /, P, B, N; Esc lets go.
      VoiceOver: each mark is an accessibility custom action on its speech
      ("Highlight: first thing"), and the notebook lists them all.
    - Export: `DataExport` adds `marks[]` (docs/EXPORT.md).
    - **As shipped, 2026-11-15** (where the build settled what the paragraphs above
      left open; this bullet wins). The page is a SwiftUI `Canvas`, so selection is
      the reader's own over the Core Text frame, not `UITextInteraction`: a press on a
      word selects it (`MarkSelecting`'s `SelectionLayer`, a `UIViewRepresentable`
      over each spread), dragging grows the selection by words, two handles move its
      edges, the paging scroll stands still meanwhile, and the system's
      `UIEditMenuInteraction` carries the six verbs (Highlight shows the last hue). A tap
      on a mark opens a small popover (`.presentationCompactAdaptation(.popover)`, the
      Mac's too) with the four hues, Edit for a beat or note, and Delete; Delete
      shows "Deleted" with Undo and registers with the `UndoManager`. A point mark's
      room is figure spaces (U+2007, `ed.offset` -1, never a word) set in the page
      string right after its word, so the page re-paginates and the script's text is
      untouched; a kern on the word was tried and Core Text drops it once the whole
      script is one string. Marks draw on the Pages layout; Scroll (one SwiftUI `Text`
      a line) draws none yet. Pencil ink is below.
    - **Pencil ink as shipped, 2026-11-15** (`InkCore.swift`, `ReaderInk.swift`; this bullet wins over the
      per-block-canvas paragraph above). One `PKCanvasView` per page, not per line block, so a circle or arrow in
      the margin is possible; each stroke belongs to the line its first point is in (else the nearest), and is
      stored in that line's block coordinates: origin the block's top-left, units points at the text column's width
      when drawn, a line that runs onto the next page one block of stacked pieces. Drawn scaled by the column's
      width over the stored width, so ink moves with its line on a reflow, a new text size and a page turn.
      **Ink** (`pencil.tip`, a `Toggle` in the toolbar, iPad on Pages only) turns the layer on: the Pencil draws
      (`.pencilOnly`), a finger still turns pages, the system's `PKToolPicker` offers pen, pencil, marker and the
      eraser that takes a whole stroke (no lasso: a moved stroke would have no line). Selection is off while Ink is
      on. Stored per script beside the marks (`Marks/<script id>.ink`, each line's `PKDrawing` data). A revision
      keeps a line's ink when its words are unchanged (or moves it to the one id exactly those words moved to);
      otherwise it is listed under **Not Placed** with a picture, never drawn over other words. iPhone and Mac draw
      the same ink read-only (an image of the strokes in the page's `Canvas`). Show Marks off hides the ink;
      Hide My Lines hides a hidden line's. The notebook lists inked lines (picture, speaker, first words). Scroll
      draws none, like the typed marks. Export: `ink[]` (docs/EXPORT.md). DEBUG doors `APP_READER_INK=1`,
      `APP_READER_INK_FINGER=1` (a finger draws) and `APP_READER_INK_DEMO=1` (three stored strokes).
- **§4.15b Print and line numbers** (PLAYS-DESIGN §2.17, §2.7 rule 11a). The Text settings have **Line Numbers** (a toggle). **Print** is a menu (Whole Script, My Part, One Part) in the reader's toolbar (inside More on a compact width), on a play's page, and on an own script's page; it opens the system print panel.

- **§4.12 An ear drama** (`apple/Shared/PlaysScreens.swift`,
  `StudioViews.swift`; PLAYS-DESIGN §2, Decision 067). The play's
  page (B31 §3.5, WEB-DESIGN §4.10's play rule): the head board on the form's board (else neutral) with the play's
  window (a picture of the play, else its title page or author's portrait, else its label), the kicker "Stage play ·
  Comedy · One act" (each word only when the record says it), the author with their years ("Attributed to" when the
  record's author is the catalog's dubious one), the record's year when present, "N voices", "About M min"; Record
  This and Read; the parts; then for a library play **Scenes for two voices** (its scene cards), **Same voices and
  length** (within one voice and 15 minutes, closest first) and **More by** the author's surname (All when the catalog
  publishes the author's collection), each a sideways shelf, absent when empty; the rights line. Never an age rating.
  An own script keeps its opening drawn as a page and "N parts · N lines". *Replaced* 2026-11-26: "its length as "N
  parts · N lines" (speaking parts, every line), the rights line, and "Record This" ...; nothing else marks it". The cast sheet
  lists the parts largest first; every open part has Take Part, in any
  order, and the suggested one (`Relay.next`) is `.borderedProminent`,
  the rest `.bordered`, with no caption saying why. One part records at
  a time; taking another while one records shows the refusal. At Start
  Recording no account is asked (Decision 079; *replaced* 2026-11-15: "a
  signed-out person sees "Recording needs an account." and the account
  sign-in buttons"). Signed out, beginning a production while another on
  this device counts shows "A second ear drama needs an account."
  and its two ways on in a sheet instead of the studio
  (§4.12d item 9; a class's work never counts); Invite asks as below. Listen Through is always
  offered: a complete play plays its rendered mix (the end marks it
  Finished); an incomplete one runs `Relay.listenPlan` live, takes from
  their files and the other speaking lines read by `AVSpeechSynthesizer`
  `speak`, the current line's speaker and words on screen, "Device
  voice" on a read line, and Stop. When Personal Voice is offered
  (authorized, or "Use my Personal Voice" asks), it reads those lines
  through `speak` only, never `write`. Export (a `ShareLink`) is there
  whenever the play is complete, and renders the mix first if it is
  missing or stale.
  (*Replaced* 2026-12-18, §4.12d: one part at a time and its refusal; the headphones gate and room tone at
  every Start Recording; "the end marks it Finished"; and the Export button. Parts are never locked by
  one another, the check comes once a launch, and a Recorded play leads with Play, Share and Save a
  Copy.)
- **§4.12b Making a part in direction D: three recording modes** (D3-6;
  `PlaysGrammar.swift`, `StudioViews.swift` (the old `RecordingScreen.swift` recorder was deleted, I026), `RecordingSession.swift`;
  binding, and it supersedes §4.12's plain `List` page and single teleprompter
  where they differ). Owner ruling 4 (2026-10-29): *"One option should let you
  record and have the other parts play (either human voices or generated voices
  for parts that haven't been taken yet) and it should play right through with
  your opportunity to record your part as it shows up naturally within the Ear
  Drama script. Another option should allow you to record each line individually
  or re-record any lines again by tapping them and re-recording. Another option
  could be a 'wait for tap' to advance through the script as you are
  describing."* Owner rule 2026-10-30: *"It has to look good and use native
  design and apis on the given platform. There is no reason to degrade one
  platform in order to make sure everything is uniform across all platforms."*
  - **Pages.** A play's page and the cast sheet open on `HeadBoard` on the drama
    board (`PlayScript.boardGenre`; the genre is never named), the kicker "Radio
    play", "Stage play" or "Ear drama", the author facts, the year when the
    record has it, "N parts", "N lines", and the cast fingerprint in the mark slot
    (`CastFingerprint`: one bar, each speaking part a segment as wide as its
    share of the lines, largest first, in the board's ink). Then the actions
    row, then `PartCard`s in a grid: a face (`PartFace`: the mark color with the
    performer's initial; the device voice is the same circle outlined with a
    waveform; a check badge when recorded), the name in the display face, "N
    lines", and a 24-bar presence strip in the part's mark. The cast sheet's
    "who" line is "You · 5 of 76", "Pat · recorded", "Open" or "Left silent".
    Part marks are `PlayScript.partHue` (the seven largest speaking parts take
    mystery, scifi, western, serial, documentary, comedy, news; the rest,
    directions and sound are neutral). No card has a one-sided stripe. Browse's
    play tiles and Search's rows stand on the drama board too.
  - **The recorder** keeps its slots fixed in every mode and state: header (part
    name, play title, "K of N" kept), the strip (one cell per line of the part:
    kept in the part's mark, the current one outlined, red while it records), the
    mode control, the scene, the dock. The mode control is the native
    `Picker(.segmented)` ("Run through", "Line by line", "Step"), disabled
    while busy and during a run (`RecordingSession.setMode` refuses). The
    performer's line sits in a box on their part's board with its one on-board
    color: dashed red edge and "Next" while the cue plays, solid red edge, a red
    "Recording 0:03" pill and the level meter while the microphone is open.
  - **Step**: Previous, the round red Record (Cancel while the cue plays, Stop
    while listening), Next; after a take Again (red dot), With cue (blue), Keep
    (ink). Keep lands on the next line's Ready; it does not play its cue.
  - **Run through**: the round red "From here" starts the run at the current
    line (`runThrough(from:)`): other parts play in their usable takes or the
    device voice live, the microphone opens on each of the part's lines and the
    line-end detector closes it. While it plays the dock is ink Pause (red Stop
    while the microphone is open; both pause) and "N taken". Pausing or finishing
    opens the review: "This run · N takes", each row Line n, its text, play with
    its cue, its length and Again, then Discard the run (blue) and Keep N takes
    (ink). Discard deletes the run's takes and files and puts each line back on
    the take it had.
  - **Line by line**: every line of the part with "Take k" or "Not yet"; a tap
    opens that line in place with its cue above, the line box, Record (red) or
    Stop, and Cue (blue). No dock. The aids row (Run-up, Hear it read, the
    device-voice speed) belongs to Step and Line by line only.
  - **Color** is Decision 064's: ink acts, blue finds the way, red is recording
    only. Captions are a refusal, a warning or a fact a person cannot see.
  - **iPad (regular width)** puts the scene between a left rail "In this scene"
    (the parts near the line and who holds each) and a right rail with this
    line's aids. The stand-in buffers' lifetime is unchanged (§5 of
    PLAYS-DESIGN): held for the bleed check, then released; a run creates no new
    write path. The microphone is asked for at Start Recording, never at launch.
- **§4.12c The voices on the cast sheet** (Decision 076 S2; PLAYS-DESIGN §2.8 is
  binding; owner 2026-11-14: *"The virtual voices who play the different parts should
  also be intuitive."*; the web's WEB-DESIGN §4.10 for the shared words; port spec
  `docs/research/design/R2-voices-port-brief.md`). Built 2026-11-14 (PARITY 🚧; ✅ when
  the owner hears it on a device). Every part no person holds shows its voice as a
  button under the part card's presence strip (the card's face, name and strip are one
  button already, and a button does not nest in a button), `caption` in the link color:
  the voice's `name` ("Ava (Premium)", "Samantha (Enhanced)"), "Not read" for Stage
  directions and Sound effects, and `exclamationmark.triangle` before the name when the
  cast voice is not installed and the auto-cast voice reads instead. Tapping it pushes
  (iPhone) or presents as a `.sheet` with `.presentationDetents([.medium, .large])`
  (iPad) the **voice picker**: a `Form` with Speed and Pitch as `Stepper`s, then a
  section "On this Device" of `AVSpeechSynthesisVoice.speechVoices()` filtered to
  English, not Personal Voice, not `.isNoveltyVoice`, sorted by `quality` (`.premium`,
  `.enhanced`, `.default`), the person's own language, then name; each row a selection
  row (checkmark) with a `play.circle` button that `speak`s **the part's first line**
  in that voice. The section footer is "Add voices in Settings > Accessibility > Spoken
  Content > Voices." with an **Open Settings** button that opens
  `UIApplication.openSettingsURLString` (the app's own page: no API lists, starts a
  voice download or opens the Accessibility pane; R2 §2.7). The Settings path is the
  one the brief states; the iOS 26 pane name could not be confirmed from here (no
  agent drives Settings), so it stays UNVERIFIED until the owner reads it on a device.
  The sort is quality first (the largest part gets the best voice), then the person's
  own language, then name; the web's order, no longer Apple's old language-first one. Auto-cast alternates the voices'
  own `gender` (`.male`, `.female`; `.unspecified` counts as none). Voices are chosen
  by `identifier`, never `AVSpeechSynthesisVoice(language:)`. The cast is a
  `VoiceCast` in `Core/Plays` read by `SystemStandInVoice`, `LiveListen` and the
  reader's Hear the Cast (`VoiceCast.swift`, `VoiceCastModel.swift`, `SpeechSetting`:
  one place builds an utterance's voice, pitch and rate); stored in `UserDefaults`
  (`ed.cast`, keyed `p:<production>` and `s:<script>`, the newest 80), never in
  `production.json`, never synced. Recast All lives only in the Voices sheet (I073, 2026-12-20: it no longer sits with the cast sheet's destructive buttons), behind its confirmation; the
  chips repaint on `AVSpeechSynthesizer.availableVoicesDidChangeNotification`. Debug
  doors (DEBUG only): `APP_PRODUCTION=<script id>` opens a production's cast sheet,
  `APP_PICKER=role:NAME` its picker, `APP_READER_HEAR=1` Hear the Cast; `APP_MUTE=1`
  mutes the synthesizer (volume 0, a line still takes its time). The reader gets a
  Voices toolbar item and Hear the Cast (§4.15). Personal Voice stays the
  listen-through toggle it is (§4.12) and is not in the picker.
  **Downloaded** (Kokoro, Decision 078, S6e; PLAYS-DESIGN §2.8 rule 10; built 2026-11-15,
  PARITY 🚧): a third `Form` section, "Downloaded", under "On this Device": a
  **Download Voices (SIZE)** button; while downloading a `ProgressView(value:total:)` with
  "34 MB of SIZE" in `caption` and a **Cancel** button (`role: .cancel`); a failure is
  `exclamationmark.triangle.fill` "The download failed." in the warning color with **Try
  Again**; once here the 28 Kokoro voices as the same selection rows with `play.circle`
  previews ("Heart (Kokoro)", best grade first, "English (US)" / "English (UK)" under each),
  then **Delete Downloaded Voices (SIZE)** (`role: .destructive`), and the attribution as the
  section footer. A play without published phonemes shows "Not available for this play." in
  place of the voices. The model is our own Core ML conversion (`tools/convert_kokoro_coreml.py`,
  fp32 compute with fp16-stored weights, 185 MB with the voice table; `kokoro-v4-apple-manifest.json` (v3, 532 MB, before 2026-11-26) on the
  Release `kokoro-model` since 2026-11-22; every compressed variant failed the check against PyTorch),
  fetched by `KokoroModelStore` through `APIClient.download` (HTTP Range resume, SHA-256 per
  file), kept in Application Support/Kokoro (never Caches; excluded from backup), compiled
  once per version on the device. `KokoroReader` reads the play's `phonemes/<id>.json`, renders
  100-symbol pieces on `CoreMLKokoroRenderer` (fixed-shape functions per bucket, on the CPU:
  the Neural Engine's compiler refuses the decoder and the GPU's buffers tripled the footprint on the Mac), refuses a non-finite or silent render and marks every buffer synthetic;
  `KokoroLive` plays a line once through `AVAudioPlayerNode` (nothing when muted) for Hear the
  Cast, the listen-through and the preview; `KokoroStandInVoice` hands the recorder's cue a
  `StandInAudio`. A Kokoro part's line Kokoro cannot read is read by its auto-cast system
  voice (`VoiceCast.systemFallback`). The group and the engine sit behind `KokoroFlag`: on in
  DEBUG, in a release build only once the S6a gate passes on the iPhone 12 (off: passed on the Mac
  2026-11-16, not yet measured on the iPhone; R2-kokoro-feasibility "S6e on the Mac"). DEBUG door:
  `APP_KOKORO_BENCH=1` (`KokoroBench`, the S6a bench; `APP_KOKORO_BENCH_PLAYS`, `_LINES`,
  `_MINUTES`, `_UNITS`, `_KEEP`, `_ROOT`).
- **§4.12a A shared ear drama** (phase 2; PLAYS-DESIGN §11.7, binding:
  "The same verbs on the web, iPhone, iPad, Mac, and Android ... Words on
  screen are these, on every platform"). Logic in `PlaysShare`
  (`apple/Core/Plays/PlaysShare.swift`, tested against a stub Worker);
  every call through `APIClient.workerResponse`, refreshed first.
  `share.json` (`{ pid, consented }`) sits beside `production.json`.
  On the cast sheet, above the parts: **Invite** (it was **Share**, then a second Invite;
  §4.12d item 11. Signed out, **Invite** is an outlined button with "Inviting needs an account." under it, below
  the parts, and pressing it opens a sheet with §4.10's sign-in buttons: *Replaced* 2026-12-19, device pass on the
  iPhone 12: the two sign-in buttons stood above the parts and pushed **Take Part** off the first screen; an
  optional name in an alert). Shared, the parts are the Worker's: mine and recording,
  **Record**, with **Done with This Part** and **Release** in its
  menu; open while none records, **Take Part** (`next` prominent,
  `.borderedProminent`; the rest `.bordered`) and, for sound and
  directions, **Leave Silent**; finished, mine or I direct, **Open
  Part** in its menu; another's claim reads "Recording" and the name.
  (*Replaced* 2026-12-18, §4.12d items 1 and 4: Done with This Part, Release, "open while none records", Open
  Part, and **Upload N Takes** below. Held by me: Record and Put Down; done: Record Again; takes send
  themselves.)
  Then one row each: the director's **Invite** (a `ShareLink` of the
  https twin, caption "Works for N days."); while the owner's switch is
  off, the warning "Uploads are off.", shown before anyone records
  (*Replaced* 2026-12-18, §4.12d item 4: **Upload N Takes**); **People** (a
  sheet: display names, "You" and "Director" as tags, **Report** with
  a reason Picker and an optional note, **Block** after "You will no
  longer hear their takes."); the archive.org job as PLAYS-DESIGN rule 9 words it (a quiet line, **On archive.org** as a `Link`, or the reason with **Publish Again**); once published a "Your Lines" (director: "Lines") section whose **Replace** pushes the recorder on that line and whose **Remove** asks with a `confirmationDialog` (rule 13); "N takes are hidden from you." when the Worker hides some.
  **Publish** opens a sheet (`ConsentSheet`) with the Worker's consent
  words and "I agree to publish my recording under CC0." / "Not Now", and
  is offered only while `GET /consent` says `publishes`, else "Publishing
  opens when the Ear Drama archive account is connected." (Decisions 059
  and 072); uploading asks no consent. Opening a shared cast sheet, pulling to
  refresh, and the app returning to the foreground (`scenePhase`) re-read
  the record (PLAYS-DESIGN §11.7 rule 7). Opening a shared cast sheet fetches the other members' chosen takes into
  `takes/` (never overwriting a file), so Listen Through is phase 1's.
  A read-along line voiced by someone else has **Report Take** in its
  context menu. Refusals are `PlaysShare.line`, the web's strings.
  Library's Ear dramas, signed in, also lists the shared productions not
  on this device, then **Classes** (a teacher's code as two groups of
  four, "Waits for the school's consent" on an under-13 class without
  it, **Make a Class** with a name and an "Under 13" toggle, **Join a
  Class** by code). An invite link (`eardrama://invite#TOKEN` or its
  https twin, `DeepLink.parse`) lands in the inbox, selects Library,
  and shows **Invitation** first: the title and parts; signed out "Sign
  in to join"; each open part **Take Part** with an optional name; a
  member **Open**; **Not Now** drops the token. tvOS offers none of it.

- **§4.12e The make-flow walk's defects (WT-01 to WT-04, December 2026; `docs/audit/2026-12/WALK-TOGETHER-NOTES.md` has the Worker call sequences; `Core/Plays/PlaysShare.swift`, `Relay.swift`, `OpenPlays.swift`, `SharedPlays.swift`, `Shared/InviteScreen.swift`, `StudioViews.swift`; held by `WalkTogetherTests` and `OpenPlaysTests`).** Binding rules, the same on the web and Android. **WT-01** The invitation is read with `URLRequest.cachePolicy = .reloadIgnoringLocalCacheData` (`APIClient.openWorkerResponse(fresh:)`), never from `URLSession`'s cache. A claim the Worker refuses `not_open` (a friend lost a simultaneous press) says "This part is taken." and reads the invitation again at once, so Take Part stands only beside an open or silent part (`InviteRules.canTake`); the name typed in the Take this part alert is kept for the next try. The same on the shared cast sheet: a lost claim reads the record again. **WT-02** A take that passed through to the director's device is never lost while the record redraws: `bringHome` reads the production again just before it writes and adds only takes not already there; `mergedChosen` keeps a take chosen here that the record does not show yet until the record chooses one for that line, and a take picked from the inbox that the record does not show is chosen for its line. **WT-02b** One record read per refresh, however many takes arrive (the Worker answers 429 on a second). **WT-03** Share sends the Invite form's name, else the name already given to a part on this device in Take this part (`PlaysShare.directorName`), so the friends see "Directed by". **WT-04** Record on a cast sheet opens the studio at the part's first line with no take on this device and none chosen on the Worker (`Relay.firstOpenLine`, `StudioOpen.firstOpen`), so a person who takes over a put-down part never records a kept line again; a replace-a-line door still opens at its own line. No new words on screen. NOT built: a device run of two phones at one invitation.
- **§4.12d The December 2026 rulings on making: parts, the microphone check, Recorded, shared devices**
  (owner 2026-12-18; Decisions 097 to 100; PLAYS-DESIGN §2.13, §2.14, §2.15, §4.3, §2 rule 3b and §12.12 item 8
  are binding on what happens, this section on how iPhone, iPad and the open Duo draw it; the Mac is
  macOS-DESIGN §4.5d). Where §4.12, §4.12a, §4.12b, §4.14, §4.15's studio, §4.19a or §4.20 says otherwise, this
  is the rule, and the sentences it replaces are marked there. Buttons are title case.
  1. **A part card** (one view for local and shared, `PlaysScreens.swift`; one `.play(.ink)` button a card):
     open, "44 lines" or "12 of 44" and **Take Part** (the largest open part's is ink), with **Leave Silent**
     on sound and directions; held by me, "Pat · 12 of 44", **Record** (ink) and **Put Down** (plain); held by
     another in a shared ear drama, the name and count and nothing to press (the director has **Put Down** in
     the card's menu); done, "Pat · recorded" and **Record Again**. Take Part is never disabled because
     another part is held, and no footer refusal is needed for it. `Relay.take`, `putDown`, `leaveSilent`,
     `settle`; `Relay.finish`, `reopen`, `current` and `Refusal.anotherPartIsRecording` as a rule of the
     relay are removed.
  2. **One microphone**: one `RecordingSession` a process holds it (`RecordingSession.holder`); a second
     studio's Start Recording, record control or run pressed while a cue, a take or a run is on opens nothing
     and shows "{Part} is still recording." where it was pressed: the dock's status row, or under Start
     Recording.
  3. **The dock when my part is whole**: the status row "44 of 44", and the transport leads with **Done**
     (`.play(.ink)`; dismisses the reader to the cast sheet), then Previous, the round record control, Next,
     Listen From Here. `AccessibilityNotification.Announcement("{Part} recorded")` and the `success` haptic.
     The Studio sheet and the wide panel lose Done With This Part and gain the row **Microphone**.
  4. **Takes send themselves** in a shared ear drama (`RelayAcrossTime.swift`'s member source, started when
     a take is saved); under my card "{n} takes on this device" or "Uploads are off."; **Upload N Takes**
     and **Done with This Part** are gone. The Invitation (§4.12a) offers **Take Part** on every open or
     silent part whatever else is held, a held part reads "Pat · 12 of 44", and a part's **Play** is gone
     (no route serves another person's take, Decision 082).
  5. **The microphone check** takes the dock's status row and transport at the first press of a launch that
     would open the microphone, after `AVAudioApplication.requestRecordPermission`: the input's
     `portName`; the level meter in ink; `Label("Headphones", systemImage: "headphones")` or `Label("No
     Headphones", systemImage: "speaker.wave.2")` read from `AVAudioSession.currentRoute` and again on every
     `routeChangeNotification`; without headphones the caption "Cues are shown, not played." in the muted
     color, never the error color; then one **Start Recording** (`.play(.ink)`, full width at compact
     width), disabled until the meter has moved for one second. Silence for 3 seconds: "No sound from this
     microphone." One `MicCheck` (an `@Observable` in `Core/Plays`, drawn by `Shared/MicCheckView.swift`) serves the studio, the room row and the
     sound board for the life of the process and writes nothing to disk. "Plug in headphones.", Check Again,
     Record Without Headphones and the room countdown are removed; so is the echo-cancelled start
     (`begin(echoCancelled: true)`).
  6. **Without headphones** no cue plays while recording; takes are `capture: .room`, `heard` empty. Headphones
     pulled out mid-cue stop the cue and do not open the microphone (`.oldDeviceUnavailable`).
  6a. **What leads (PLAYS-DESIGN §2.16).** One ink button on a cast sheet, `PlayLead.of(recorded:held:take:)`
     (Core/Plays/PlayLead.swift), computed once per draw: Play, else Record on the first held part with a line
     missing, else Take Part on the suggested part, else Listen Through; every other Take Part, Record and
     Listen Through is `.play(.way)`, Invite is always `.play(.way)`. Your Parts: Record is ink on the first
     part with a line not sent, under each part "{n} of {m} sent" (`RelayCore.sentLine`). A seat records in
     Step with no mode control, no Recast All, and sees "Sent" on its chosen take. The first Invite opens the
     system share sheet (a `UIActivityViewController` sheet) once the link is made; the link row (the link, Share
     Link, "Works for {n} days.") stays when it closes. The play's picture window shows its label until the
     picture loads. A first session starts in Step.
  6b. **The class page** reads in the web's order: the share card (Show Code, New Code), **Now** (Start a Reading, with a
     Picker over the plays when there are several), **Plays** (each a card: its name, the lines recorded by seat,
     Listen Through once every line is in, **Cast**; then **Choose a Play**, which makes the class production and
     opens its casting, so the cast comes before the reading), Review, Seats (Remove asks first), Class. The
     pickups for the teacher's classes are held by `PlaysLibrary.classInbox`, not by the page, so takes that arrive
     while the app is in front are kept on this device; a pickup asks for a take only once this device has that play's
     production to keep it in (December 2026 audit W03). The casting board says "{n} seats have no lines." when Fill
     Evenly (or the teacher) leaves seats with none; the teacher decides (PLAYS-DESIGN §12.4).
  6c. **Smaller guards (P06).** Deleting a sound of your own, and Delete Downloaded Voices, ask first; the last Use switch
     in Library Voices is disabled (with none on, every voice casts); the sound board's glyph buttons are 44 pt and
     named for their sound ("Remove Thunder"); the Sound part's dock reads "No sound yet" where it read "Cue 1 of 0";
     "Delete Production" is **Delete Ear Drama**. tvOS: Library draws no "Nothing played yet" above ear dramas it
     lists, and the pairing screen asks 2, 4, 8, 16, then every 30 seconds while the answers are refusals.
  7. **Recorded.** The head board's fact, Yours and Library's Making rows read "Recorded" when
     `Relay.isComplete` (`ProductionProgress`, in Core); `Production.isFinished`, "Finished", the
     uninterrupted-listen rule and `MixPlayback` (a private `AVAudioPlayer`) are removed: **Play** is
     `AudioPlayer.playMade`, so Now Playing, the remote commands, interruptions, seek and History are the one
     player's and the sound goes on when the cast sheet is left (audit G1, G2; History keeps the position
     under `made-{id}` and never syncs it). The block is `RecordedBlock`, driven by one `MixJob` (the Mixing
     bar's progress comes from `MixRenderer`; the share sheet's transfer reports to the same job).
     Sounds this device lacks name themselves, then the button repeats the act: **Play Without Them**,
     **Share Without Them** or **Save Without Them**. A failed mix says why in one line with **Try Again**. The cast sheet opens with the finished block above the parts:
     **Play** (`.play(.ink)`; a `Slider` scrubber that seeks freely), **Share** (`ShareLink` on `MixExport`)
     and **Save a Copy** (`.fileExporter`, content type `.mpeg4Audio`), stacked at compact width. While the
     mix renders: "Mixing" over a determinate `ProgressView(value:)`. On a device without every take: "The
     recording is on {name}'s device."
  8. **The file** is `{title}.m4a` (`MixExport` names its transferred file with `mixFileName`), the `mix.m4a`
     `MixRenderer` already writes: AAC, 96 kbps, mono. No WAV.
  9. **A second ear drama**: the sheet says "A second ear drama needs an account.", then Sign in with Apple
     and Google, then **Delete {title}** (`role: .destructive`) when exactly one production counts, which
     raises the production's own delete dialog and goes on. `StudioCore.needsAccount` skips any production
     with a share link or a `room`, so a seat's studio and a reading never show it.
  10. **The age answer** is `UserDefaults` `ed.over13.{account id}`, removed by `AccountStore.signOut` and
     `deleteAccount`; `ed.over13` is removed unread at launch.
  11. **Words** (PLAYS-DESIGN §2.15): "Ear Drama" wherever a label said Production ("Delete Ear Drama", "Delete
     Ear Drama and Its Recordings", the Mac window's title); **Invite** where the cast sheet said Share;
     **Delete Unused Takes** on the cast sheet as in the studio.
  12. **A finished ear drama's page** (audit G1, G3): **Listen** becomes **Play** and **Pause**, with a `Slider`
     for the position, and plays through `AudioPlayer` (its line files are one joined `AVMutableComposition`; the
     metadata is read through `APIClient`); leaving the page does not stop it. **Share** is a `ShareLink` on
     `SiteLinks.drama(id)`, the https twin `DeepLink` already opens.
  13. **Shared devices** (Decision 099): **Sign Out** asks (§4.10); **Clear This Device** (Account, under Export;
     `DeviceWork`) removes the script being added, Your Scripts, the sounds made here, marks, notes, ink and
     voice choices, ear dramas, takes, and what was listened to (history, Up next, followed shows; on this device
     only, as Sign Out's Clear; design audit, 2026-12-24) after a confirmation that counts them, and is dimmed when
     there is none of either; each ear drama also keeps its own delete. A seat picker lists a held name as plain text: there is no Move Here, and only
     the teacher releases a seat. The class page's **New Code** (`POST /classes/:id/rotate-code`, asks first)
     shows the new code at once.
  14. **Cast by Ear** is the one name of the transcript-casting screen (the door on an episode, its title, and
     the foot button); Record This is the play page's. An empty dock says "Name the first voice you hear.".
- **§4.19 Reading together** (T4, 2026-11-19; `apple/Shared/ReadViews.swift`, `apple/Core/Plays/ReadSession.swift`). Binding rule: PLAYS-DESIGN §12 and Decision 082. The verbs are the web's (WEB-DESIGN §4.17 to §4.19): join a room by code (`eardrama://read/CODE`, its https twin, or the code typed); a class room asks for the class code, then lists the names (a seat's key is held in memory for the app run only, owner 2026-11-19: a shared device keeps nothing at rest); the reader follows the lit line (my lines tinted, "Next: you, in N lines", "Back to the Line" after a scroll, "Hide My Lines" in Rehearse, no sound on a reader device); the leader moves it with Back, Next and Again (arrow keys on a keyboard) and a Reading menu: mode, Lock Joining, Read Open Parts (a message to the room that the screen obeys), Open the Screen, End. A waiting room says "Waiting for <the leader's name>" (the name travels in the snapshot). The teacher's class page: the code behind Show Code, Start a Reading, seats (paste a list, Release, Remove), plays with per-seat counts, and the casting board (parts largest first with lines, words, scenes, longest; Fill Evenly, Split by Scene, Clear, Save). Refusals and warnings use `ReadCore.refusal`'s words, one line, never an explanation. iPhone: a picker per part on the casting board. iPad: the same board, and a seat chip is dragged onto a part (`draggable` and `dropDestination`), with the picker still there. Rotation never rejoins: the session outlives the view. The open iPhone Duo's outer display showing the current line when folded (Decision 080) is NOT built: it needs the device's scene and is waiting on a hardware check (SCRATCHPAD).
- **§4.19b Join, and the share card** (December 2026 audit unit 1, A2, A4, A12, A14; binding rule PLAYS-DESIGN §12.1 rules 2 and 2a; web sibling WEB-DESIGN §4.15 item 0 and §4.17 item 12; `apple/Core/Plays/JoinCore.swift`, `ShareCard.swift`, `apple/Shared/JoinSheet.swift`). Built 2026-12-18, compiled in the cloud, **not seen on a device**.
  1. **Join With a Code** (Decision 106) is a button in Record's bar (id `join-open`): iPhone and iPad on the leading side, the Mac first in the toolbar group and **Go > Join With a Code…**; accessibility label "Join With a Code for a reading or a class"; signed out too; never on Home (Decision 089). It, and a `read` link with no code, open one sheet (`JoinSheet`, `.medium` and `.large`, title "Join", Cancel) that says before it asks: **A reading** "Read a play aloud with others. The code is six letters and numbers, from whoever started it." **A class** "Open the parts you were given. The code is eight letters and numbers, from your teacher." Then **Code** (a visible label, no placeholder, capitals, no autocorrect, focused; Return joins) and a primary **Join**, full width, disabled while blank or checking. On the Mac (a sheet about 420 wide) and in compact height, the label, field, and Join stand in one row; in compact height that row comes ahead of the descriptions. The rule is `JoinCore.target`, the web's `js/join-core.js` case for case (`JoinCoreTests`): a reading's six characters (the room is asked for first, so its refusal is said here, then `Route.readRoom`), a class's eight (the class is asked for, then Your Parts at that class's names, no account), or a pasted eardrama.org link. The sheet closes before the place opens. Refusals, one announced sentence under the field, text and focus kept, cleared on the next edit: "That is not a code. Check it and try again.", "No reading with that code.", "This reading has ended.", "No class has that code.", "You are offline." No QR scanner: the system camera opens these links. *Replaced* 2026-12-26: a "Code or link" field first on Record (`JoinField`).
  2. **The share card** (`ShareCard`, one view): a QR code of the link (CoreImage's generator through `ShareCode.image`, black on a white plate in both appearances, the plate its quiet zone), the address to type (`eardrama.org/read` or `eardrama.org/parts`, body strong), the code at the page-title size in its groups (3 + 3, 4 + 4), and **Share Link** (`ShareLink`). It heads the room's **Here** sheet, which "N here" opens for everyone (it was a button only for whoever may remove a member) and which opens by itself once for whoever opens a room alone (`JoinHold.firstSight`, once a run; never under a launch door); it is the class page's **Show Code** sheet at 320 pt (the code is no longer revealed in the row: *replaced* "the code behind Show Code" as an inline reveal with Hide Code) and the casting board's **Show Code** row, which also opens by itself after the first Save of a visit that leaves someone cast; and it sits in the shared screen's corner as a row with no button. On the teacher's device a class reading's link and QR code gain `#class={CLASS CODE}`.
  2b. **Seat cards** (H7, December 2026; PLAYS-DESIGN §12.4, §12.12 item 11; web sibling WEB-DESIGN §4.19 item 9; `apple/Core/Plays/SeatCards.swift`, `apple/Shared/SeatPinStep.swift`, `SeatCardsViews.swift`; the notes are `docs/audit/2026-12/H7-PORT-NOTES.md`). A class code is asked its way in first, a join with no PIN (`classWay`): `seat_pin_required` is Seat cards, `seat_required` is Code and name (the names list as before). **The student's PIN step** (`SeatPinStep`, in the Join sheet's class path, Your Parts and a class room's seat step): one field "PIN" on the number pad, four digits at most with spaces dropped (`SeatPin.clean` is the web's `cleanPin`), and **Join**; no class name and no list is drawn before the PIN is right; a `#class=` link asks only for the PIN. States, one line under the field, the field kept and focused: fewer than four digits "Type the PIN on your card." (no request), "You are offline." (no request), a spinner in Join while it runs, "No card has that PIN." (the field empties), "Too many wrong PINs. Ask your teacher.", "Someone is already in on another device. Your teacher can free it.", "No class has that code.", "Too many tries. Try again in a minute."; `error` haptic with each line, `success` on the seat. The PIN is never stored on the device; the seat is kept as before plus the class code, so a second open of the same link skips the door. **The teacher's class page**: in a Seat cards class each seat gains **New PIN** (swipe or long-press) and under the rows **Print Seat Cards**; the Class section gains **Way In** (menu: Seat cards, Code and name; absent for an under-13 class, which is always Seat cards); **New Code** asks "Give the class a new code?" ("The old code stops working."). Both open the card sheet (a list of name and PIN, `.monospacedDigit()`) with **Print** (`UIPrintInteractionController` over the PDF), **Share** (a `ShareLink` of "{class} seat cards.pdf", deleted on Done) and **Done**, which drops the PINs; an empty sheet says "Every seat is on a device." The PDF (`SeatCardsPDF`, Core Graphics and Core Text) is 8 cards a page, two across and four down, 62 mm tall on 12 mm margins, A4 or Letter by locale, black on white whatever the theme, each card holding the class, the seat's name, the PIN large, the QR code of `eardrama.org/parts#class=CODE` (`ShareCode.image`), the address and the code in 4 + 4. Make a Class sends `access: "card"`. Compiled in the cloud, not seen on a device.
  3. **Links**: `read` with no code opens Record at its root with the sheet up (`InboxRequest.join`); `parts#class={CODE}` and `read/{CODE}#class={CODE}` hold the class code for the run (`JoinHold`, memory only: a shared device keeps nothing at rest) and go to that class's names, in Your Parts or in the reading (`InboxRequest.seat`). A code typed by hand in a class reading still asks for the class code (PLAYS-DESIGN §12.1 rule 2a).
  4. **A class reading asks for no name** (A14): before a form is drawn the room is asked which it is, without joining (a join naming a seat is refused `adult_rooms_have_no_seats` by an adult room and `seat_key_required` by a class's; `ReadRoomScreen.ask`). A class room shows Class code and Show Names at once, or the names when a link carried the code; an adult room shows Your name and Join as before; a locked, full or ended room says so first. A taken name is a row with one **Move Here** button, no longer a button inside a button.
  5. **The class door** (A12, A4). **Make a Class** is a toolbar button on Record, beside Join With a Code and Add a Script, signed out too (owner, December 2026: *"A toolbar button"*; *replaces* a row under Classes, which sat below more than a thousand plays and was not reached). Record's **Classes** lists only the classes the person teaches (a link to each page) and is absent with none. Signed out the button opens a sheet, "Classes need an account.", with the sign-in buttons. Make opens the new class's page; a refused Make says why in an alert. The account-based **Join a Class** is retired as on the web: it added a roster row and no seat. A class a person belongs to is a link to Your Parts in Library.
- **§4.20 Your Parts and Relay across time** (T6, 2026-11-19; `apple/Shared/RelayViews.swift`, `apple/Core/Plays/RelayAcrossTime.swift`). Binding rule: PLAYS-DESIGN §12.11 and Decision 083. A seat at home: **Your Parts** is a link on the room's join form (`Route.parts`); no seat yet, the class code then the names (no account, nothing typed but the code; the key goes to the Keychain, the class and name to `ed.homeSeats`). With a seat: its name and class, each class production with a part's name and line count and **Record** (the studio opens on a production kept on this device, linked to the seat; 2026-12-18: it opens the reader with the studio directly, `ProductionStore.seatStudio`, taking the part in the seat's name when it is open and no other part records, as the web does, never the part's page), and under it every line the seat holds as its first words with the take's state: "On this device · sends when Ms. Ortiz is in Ear Drama", "Sending", "Sent", then the teacher's review ("Approved", or "Again · note" in the error colour). `RelayHub` (one `RelaySender` per linked production) asks `GET .../receiver` first, sends one take at a time, and asks again after 5, 10, 20, 40 s then every 60, on launch, and when the app comes forward. The teacher's class page holds each production's pickup while it is open (`ClassInbox`) and the progress row moves on every arrival ("3 of 43"). A credited maker is listed beside the performers who have not agreed and Publish stays off. NOT built: opening an adult room on a production (the Worker allows it for the director; no client does yet), and the review of an at-home take in the class page (review is in the room's Takes sheet). Free plan (2026-11-23, PLAYS-DESIGN §12.11 item 4): the class page's pickup runs only while the scene is active, stops after 30 minutes with no take and shows **Keep receiving takes** (a `Button` in the list's first section); a backgrounded app makes no retry ask.
- **§4.21 Adding a script** (PLAYS-DESIGN §13 binding; Decision 088.3; web sibling WEB-DESIGN §4.21). A pushed
  `Form`: `TextField`, `TextEditor`, `PasteButton` (no paste prompt), `.fileImporter` (`.plainText`). The app
  declares `public.plain-text` as a document type it can open, in the inbox the root consumes. The parts page is the
  reader's own layout (`PlayPage`); a line opens a `.sheet` with `.medium` and `.large` detents; chips are `Button`s
  in a flow layout; Undo is `UndoManager` (shake and the toolbar). On iPad and the open Duo the parts list is a
  trailing column, never a sheet over the script.
  - *As built* (2026-11-24; `apple/Shared/OwnScreens.swift`, `OwnPartsScreen.swift`, `apple/Core/Plays/OwnStore.swift`,
    `OwnPartsModel.swift`): the document type's rank is **Alternate** and files are copied in, never opened in place,
    so Ear Drama is offered in Open In and the share sheet and is the default for nothing. The lines are a `List`,
    which draws only the rows near the screen (a 1,700-line play). At regular width the trailing column shows the
    parts, and the tapped line's controls in their place; at compact width the parts head the list as chips (four,
    then "N more") and a line is the sheet. **Next** stands in the strip over the lines and is absent when every line
    has a part. The cut is placed by a tap between two words; to VoiceOver it is one adjustable control, and a
    keyboard's Left and Right move it a word. Every step is kept as it is made, in
    `Application Support/Scripts/<id>/`, three files swapped in together; a failed write says so over the lines with
    Try Again and the page keeps the work. A play's own page adds "Added by you · Kept on this device", "This script
    can't be published.", Edit, Save as Text (`ShareLink`) and Delete (a `confirmationDialog` on its button).
    No Share, no Read Together and no downloaded voice (PLAYS-DESIGN §13 items 6 and 8).
  - *H11 (2026-12-19; `apple/Core/Plays/ScriptImport.swift`, the port of `js/script-import.js`)*: **Open a File** takes
    text, Word (.docx), OpenDocument (.odt), RTF, a web page and a PDF (`OwnFile.openTypes`); a drop on the page does
    the same (iPad and Mac). Kind is found by the bytes (`%PDF`, `{\rtf`, a ZIP holding `word/document.xml` or
    `content.xml`), the name after. The ZIP is read over Foundation and the Compression framework's raw deflate; the
    markup by one tokenizer shared by Word, OpenDocument and HTML, and RTF by a tokenizer too, so the lines are the
    web's on the same fixtures (`ScriptImportFixtures`); a PDF is read by PDFKit page by page (`PDFPage.string`).
    What is read lands in the Script field as if pasted (the title from the file name when the Title is empty,
    "Replace the text?" over words), and the parts proposal runs as it does for a paste. The empty Script field shows
    the sample as its prompt: `ANNA: Who is there.` / `(A knock.)` / `BEN: Only me.`. Next continues when no part is
    found; the parts page shows every line as No part. Refusals, one sentence each, checked on the size before
    anything is read: "That file is over 5 MB."; "That file could not be read." (not a Word or OpenDocument file, cut
    short, corrupt, inflating past 32 MB, a locked PDF); "There are no words."; a PDF with no text layer (a scan): "This
    PDF has no text to read. Copy the text and paste it."; plain text as before ("That file is too long.", "That is
    not a text file."). tvOS has no file import: not applicable.
- **§4.22 Casting by ear** (PLAYS-DESIGN §13 item 10 binding; web sibling WEB-DESIGN §4.22). The shared player, the lit
  line by `follow(line)`; the parts as a bottom `safeAreaInset`; a hardware keyboard's 1-9; `selection` haptic on each
  tap that changes the part; VoiceOver: the parts are buttons whose hint is the lit line, and the lit line is
  announced only while paused.
  - *As built* (2026-11-24; `apple/Shared/EarScreen.swift`, `apple/Core/Plays/EarCore.swift`, `EarModel.swift`): the
    page holds `AudioPlayer` (`hold`: the page's speed, the episode's first copy alone, nothing after its end) and the
    mini player and tab bar step aside; leaving lets go and what is playing plays on. At regular width the parts are a
    trailing rail, each with its number, its count and Hear. Space, Left, U and Command-Z with 1-9. The `.vtt` is read
    at `/download/` through `APIClient.transcriptCues`; the episode's door stands only once it was read.
  - *Parts page, 2026-12-20* (ga:G16, G29, G30): Not a Part says how many lines it turns into directions ("Not a Part, 14
    lines") and asks first past five; the Cut flow splits a word at half its measured width, never a fixed width per
    character; a voice picker draws no preview button for a part that has no words to read, and previews the first line
    that has some. On a wide studio the takes chip is plain text, not a dimmed button, and the recording status is read
    as "Recording" (the seconds are not spoken).
- **§4.21a A shared own script** (R4-5 Apple, 2026-11-24; PLAYS-DESIGN §13 items 11 to 16 and §12.13 binding; web sibling
  WEB-DESIGN §4.21a; `apple/Core/Plays/OwnShare.swift`, `apple/Shared/OwnShareViews.swift`). Share is on the production's
  cast sheet like any play's, with "Only people you invite can read this script." beside it; a class is "Only this class
  can read this script." The rows after the people: the readers line, or "The script was not sent." with the reason and
  **Try Again** (the director) while the text is owed, or "This script was removed."; "This script can't be published."
  where Publish would be; **Read Together** over the shared production (the director's, not a class's); **Edit a Copy**
  for whoever brought it, **Report Script** for anyone else (Copyright first, then a take's reasons; the production is
  then hidden from the reporter). A shared script is frozen: its page says "Shared" and offers Edit a Copy where Edit
  was, its parts page says "This script is shared." with Edit a Copy, and a copy has a new id, its lines' ids and no
  takes. One resolver (`PlaysLibrary.resolve`) gives every door its script: a member, an invite's holder, a class's seat,
  a room's member; nothing draws that did not arrive whole (digest, canonical form, the core's check, `x-script`, the
  door's cast sheet), and a refusal reads in `OwnShare.scriptLine`'s words, never over a half-drawn page. The class picker
  lists Your Scripts under the library's plays. **Rooms** (§12.13): "N here" is a button for whoever may remove, opening
  Here with **Remove** confirmed by "Remove Ann and lock joining?"; **Leave the Reading** is in the Reading menu; `leave`
  is sent by that and a shared screen's close only, a rotation or a background pauses. A removed device reads "You are no
  longer in this reading." and stops. Not built: the play page's own **Read Together** for an unshared own script (the
  door is the shared production's); the Mac's Reading menu items stay in the toolbar (§4.19).
  - *B26 (same day)*: Add a Script's Next judges the built size (`OwnScript.builtRefusal`); a part is renamed while the
    episode is cast (long press or the context menu; one Undo); a script not yet Done is deleted from its title sheet;
    one color rule for a part (`EarCore.hue`: the first seven speaking parts, largest first) on the casting page, the
    parts page, the script's page, the reader and the studio; the label's "+N" never stands on its bars (`LabelSpec`).
- **§4.19a The room inside the reader, Record in the room, pairing (T5, 2026-11-19; `apple/Shared/ReadRoomReader.swift`, `apple/Core/Plays/ReadRecord.swift`, `ReadScreenView.swift`).** Binding rule: PLAYS-DESIGN §12.5 and §12.10. **Fix of T4's defect**: T4 drew a room as its own plain list (`ReadLineRow`), not the reader; that list is gone. A joined room is `ScriptReaderView(scriptID:, room:)`, the studio's seam for a room: the reader's own Core Text pages turn to the room's cursor and light it (the read-along's follow logic: a scroll or a page turn stops it and shows **Back to the Line**), my lines are tinted in their part's hue from the room's claims or a seat's ranges (`Marks.mineLines`, so a class seat's scene ranges tint exactly), my line at the cursor is outlined (ink; solid record red only while the microphone is open, Decision 064), and **Hide My Lines** (Rehearse, not for the leader) hides them like a played part's. The **room bar** under the page is the chrome: one line (a refusal or warning, else "Next: you, in N lines" or "Your line", else "{name} is reading" in Record, else the part, its reader and Open), "N here", the page count, then Parts (an adult room's non-leader), the leader's Back / Again / Next, and the **Reading** menu (Mode: Table Read, Rehearse, Record; Record Every Line Here in Record; Lock Joining; Read Open Parts; **Add a Screen**; Open the Screen; End the Reading; the code). The reader's Close button is absent in a room (the room is a pushed screen); the Mac keeps no Contents sidebar in a room. **The Record row** (Record mode, a reader; 2026-12-18, PLAYS-DESIGN §4.7, §4.4a: a refused microphone, a silent take or the microphone taken away puts **Start Recording** back with one sentence under it, and **Open Settings** beside "Allow the microphone."): **Start Recording** once per room (the microphone permission, then the microphone check once a process: `MicCheckView` with the input's name and an ink meter, no headphones question, no room-sound file, Decision 097; no headphones gate, no cue), **Recording** with **Stop** while a take is open, "Quiet while others record" while another holds the line, "{n} takes on this device" while the outbox waits, and **Takes** on the receiver. The engine is `RecordingSession.recordInRoom` (listen-and-keep, capture `room`, credited to the line's part); `ReadRoomRecorder` keeps one local production per room code (`Production.room`, `roomOutbox`), writes the take first, sends `line-done`, sends `PUT /v1/read/{code}/takes/{id}` and retries every 5 s on `nobody_receiving`, offline, 5xx; the receiver holds `GET .../takes/inbox` only while the room records and imports arrivals as chosen takes (newest wins); One microphone credits the line's part (and seat) and moves the cursor on. **Takes sheet**: counts per reader, each speaking line Recorded (Play, Again), On {name}'s device, Waiting or Open; in a class room with a production Approve and Again, which offers an optional note (500 characters; an empty note sends no review); Listen Through and Export (the production screen's `ListenThrough` over the room production); **Publish Under My Name** only in a 13-and-over class with a production (credit name, the CC0 consent, `publish { credit_name }`, then each line to `archive/files` one at a time, `not_ready` waits and retries, `already_sent` skipped); an under-13 class shows "An under-13 class never publishes." and One microphone is on by default there. **Names**: the join screen takes an optional name (kept on this device as a convenience; the app has no chosen account name), `bad_name` reads "That name is not allowed.", and a room the person opens carries it as `owner_name`. A missing or ended room reads "No reading with that code." / "This reading has ended." on the join screen and in the room (the shared client now reads a refusal by its status when the Worker's body has no code, the cause of T4's "could not be reached"). **Not built**: the Takes sheet's Listen Through / Export / Publish foot is not drawn in the Apple render (it is the production screen's own view and needs the player); Publish and the class review have no UI test on a device; the leader's Record row on an iPad has no regular-width variant beyond the bar; the studio, the microphone check, Join and the Recorded block ran on the iPhone 12 on 2026-12-19 (`docs/audit/2026-12/DEVICE-PASS-APPLE.md`); the room's Record row, Publish and the class review still have none.

## §5 The player

- **§5.1 One engine.** `AudioPlayer` (`apple/Core/Player/AudioPlayer.swift`)
  is shared by every Apple platform: AVPlayer, the `.playback` /
  `.spokenAudio` / `.longFormAudio` session, Now Playing, and remote
  commands. Views draw it and never touch AVFoundation.
- **§5.2 The mini player is the tab bar's accessory** on iOS 26.1 and later
  while an episode is loaded (`tabViewBottomAccessory(isEnabled:)`,
  `MiniPlayerAccessory_iOS`, `apple/iOS/PlayerViews_iOS.swift`): window,
  title, series, Play or Pause; a tap opens the player; beside a minimized
  tab bar the series gives way. The system draws its glass and edge fade and
  insets every scroll view for it; a list keeps 12 pt above it. Before 26.1
  it is `MiniPlayer_iOS` in each tab stack's bottom safe-area inset.
  **A failed stream or a refused Play says so there** (December 2026, F1, F2):
  the second line becomes the error in `semanticError` with the triangle
  (`player.errorMessage`, else `AppStore.playNotice` from `PlayRefusal`:
  "This episode could not be opened." or "No recording survives for this
  episode."); with nothing loaded, `PlayNoticeLine_iOS` shows it above the tab
  bar; it clears when another episode loads. Every control is 44 pt tall (a chip
  keeps its 24 pt capsule inside a 44 pt hit frame; a row's Play likewise,
  `Hit.minimum`). The player's top-bar list button opens Up next as a sheet at
  compact width; it toggles the playing episode only beside the pane (F12). A
  Downloaded or Cancel row acts on its icon only (`.borderless`), and Remove
  asks first (F10).
  *Replaced* (B15b, 2026-11-24): the inset on every iOS, a hard-edged
  material strip across the width with tiles cut off just above it.
- **§5.3 The player is a sheet at compact width, two panes at regular
  width** (Decision 080; owner 2026-11-16, Q2: *"Two panes"*). On a phone,
  the closed Duo and a narrow window it is a sheet with its drag indicator
  (`PlayerSheet_iOS`). At regular width (the open Duo, an iPad, a wide
  window) it is a `fullScreenCover` holding an `ArrangementView` (iOS
  27.1; an `HStack` before it): the player as the primary, what plays next
  (§5.9) as the secondary, side by side in landscape and stacked in
  portrait, the system splitting the two around the fold. The presentation
  is chosen once, by the horizontal size class when the player opens
  (`PlayerPresentation`), so folding or unfolding never dismisses it: a
  cover open when the Duo closes stays open and the split shows the player
  alone; nothing reads the device. Close (`chevron.down`, a `Label`) is the
  first toolbar item in both, so the Duo's strip carries it at the top.
  *Replaced*: "**§5.3 The player is a sheet** with its drag indicator
  (`PlayerSheet_iOS`)". The player itself: series, title, date and network, the scrubber,
  elapsed and remaining time, back 15 s, Play, forward 30 s, then
  **one options row of at most five equal slots** (amended 2026-11-29,
  Decision 094; owner: *"The controls are extremely crowded on this
  view."*): speed (its value, `1×`), the sleep timer (a moon; minutes left
  only while running), Level volume, Listen Together (§5.8), and AirPlay's
  own `AVRoutePickerView` (`RoutePicker_iOS`, labeled "AirPlay"; the
  `.longFormAudio` session routes the whole player, and Now Playing
  follows it); each slot `.frame(maxWidth: .infinity, minHeight: 44)`,
  icons and those two values only, each with its accessibility label. No
  word "Sleep" on screen. Radio is a toolbar `Menu` beside the transcript
  and Share (§5.10). *Replaced*: "then speed, the sleep timer, and
  AirPlay's own `AVRoutePickerView`". Errors
  and the offline warning sit under them, and "Next:" names what the
  queue holds. The toolbar carries Close and, when there is one, the
  transcript.
- **§5.9 What plays next, beside the player** (Decision 080; regular
  width only: the phone keeps "Next:" on the sheet). `PlayerQueuePane`
  (`apple/Shared/QueueViews.swift`), a `List` read from the player's own
  queue, never a new data path: **Up Next**, the arc's next part
  (`AudioPlayer.upNext` while `arc.nextPart` is set, "Part N of M"); then
  **Queue**, `ListeningQueue` resolved by `catalog.episodes`, each row
  dragged to reorder in place (no Edit), swiped or right-clicked to remove,
  its context menu `QueueRowMenu` (Move up, Move down, Remove): the queue
  verbs of §12 on Library's own row (its Play plays it now, as in Library),
  nothing more. An empty queue says Library's sentence.
  **Listening live** the pane is the lineup instead (`LiveRadio.lineup`):
  each slot from the one on the air to the evening's end, its time, show
  and episode, "Now" on the slot playing, gaps as `GapLine`; nothing in it
  plays, since the clock decides. A Listen Together guest sees the same
  pane; its verbs change only their own queue.
- **§5.4 The lock screen and Control Center** get title, series, the
  network as artist, position, and rate. Remote commands are skip
  intervals, never next and previous track, because setting both makes
  CarPlay and the lock screen pick one arbitrarily.
- **§5.5 Interruptions are spoken word.** When an interruption ends with
  "should resume", the player backs up 3 s
  (`PlayerNumbers.interruptionRewindSeconds`) and resumes; unplugged
  headphones pause.
- **§5.6 Progress** saves every 5 s while playing
  (`PlayerNumbers.saveEverySeconds`) and on pause; a saved position
  resumes exactly where it was saved, as on Android and the web (only an
  interruption rewinds, §5.5), only past 30 s, and an episode within
  45 s of its end counts as played (`ListeningHistory`).
- **§5.7 The player's numbers are Decision 062's, named once.**
  `PlayerNumbers` (`apple/Core/Player/PlayerNumbers.swift`) holds the
  sleep fade (`sleepFadeSeconds`, 10), the speeds (`speeds`, 0.75, 1,
  1.25, 1.5, 2), the save cadence (`saveEverySeconds`, 5), and the
  interruption rewind (`interruptionRewindSeconds`, 3). Every Apple
  platform reads them from there, and `PlayerNumbersTests` holds them
  to the decision; a literal of one of them anywhere else is a bug.
- **§5.8 Listen Together is SharePlay** (LOOP-PLAN M6, Decisions 065,
  064). One control on the player, after the sleep timer: the
  `shareplay` symbol (`ListenTogetherButton`,
  `apple/Shared/ListenTogetherViews.swift`). In a FaceTime call it
  starts at once; outside one it opens the system's own
  `GroupActivitySharingController`, which picks people and places the
  call. It never plays alone in place of starting. Once a room is live
  the same control is a menu with Leave SharePlay; the system's SharePlay
  UI carries who is there. A following member's skip, speed, and
  scrubber are disabled, and the one caption is the refusal "The host has
  the controls." Play and Pause stay theirs (Decision 067): Pause holds
  their own sound while the room plays on, and Play catches them up to
  where the host is now (`AudioPlayer.isHeld`, `SharePlayRoom.follow`); a
  held member handed the room takes it from where the room is. The control is chrome, so it takes the tint, never the
  primary ink.
  - **The rules are the Worker's, ported, not re-derived.**
    `RoomProtocol` (`apple/Core/ListenTogether/RoomProtocol.swift`, no
    import) ports `worker/src/room-protocol.js`: the arbiter, the host's
    exact copy, the clock, drift corrected by speed before seeking, and
    handoff to the member present longest. `RoomProtocolTests` reads
    golden cases written by the JS itself
    (`apple/Tests/Fixtures/make-listen-together-golden.mjs`; `--check`
    fails when stale). `SharePlayRoom` is the thin transport: the room
    message in the Worker's field names, the host's roster, and clock
    samples over one reliable `GroupSessionMessenger`; the host's device
    is the room's clock. It listens for sessions from launch. Two
    devices that start at once both claim the room; every device keeps
    the claim with the lower participant id (`RoomProtocol.claimWins`,
    no clock in it), and the loser drops its state and follows.
  - **Not AVPlayer's playback coordinator**, on purpose: it lets every
    participant drive, suspends the group for one stalled member, and
    syncs whatever item each player holds. The protocol says the
    opposite on all three.
  - **Owner step**: enable Group Activities (and Sign in with Apple, §4.10)
    on the `app.eardrama` App ID, remake the profiles, then turn on
    `CODE_SIGN_ENTITLEMENTS` in `project.yml`. The key is already in
    `apple/Resources/EarDrama.entitlements`; a signed build naming a
    capability the App ID lacks fails, so it stays off until then.
    Verifying needs two devices on two Apple IDs in a FaceTime call.

- **§5.10 Period radios** (Decision 093, amended by Decision 094; `docs/RADIOS-DESIGN.md` is binding for what they do)
  (owner, 2026-11-28: *"I'd like to upgrade the now playing screen to allow for an optional view that gives you a set fully anachronistic and realistic looking old radios that function with skeuomorphic features ... but only if you enable them."*). Off by default. A toolbar `Menu` labeled "Radio" (SF Symbol `radio`) beside the transcript and Share
  (Off, Match the air date, the radios) and the same choice as a foot row after Voices in Library. **Radio mode**
  (RADIOS-DESIGN §4.2, owner, 2026-11-29: *"The modern buttons and features should fade away when you have turned on the Radio mode ... It should be full screen for whatever screen you are using ... The controls are extremely crowded on this view."*): the player presents as a `fullScreenCover` at every width
  with `.statusBarHidden()` and `.persistentSystemOverlays(.hidden)`; the radio's rendered layers (RADIOS-DESIGN §2.9)
  stacked whole on a dark surround in portrait and landscape; the toolbar, title, scrubber, transport and options
  fade (`.opacity`, 0.3 s) after 4 s idle and return on a tap off the set; never while
  `UIAccessibility.isVoiceOverRunning`, `isSwitchControlRunning` or Full Keyboard Access is on, a menu is open or
  focus is inside them; `isIdleTimerDisabled` only while it shows and plays; swipe down or Close leaves. At regular
  width the queue pane steps aside while the radio shows. **As built (R7d, 2026-11-29):** `RadioMode_iOS`, a
  `fullScreenCover` over the sheet or the regular-width cover (Off dismisses it onto the player; Close and a swipe
  down on the room leave Now Playing), on `RadioModeStage`: a top strip (Close, Radio) and a panel (title and event
  line, scrubber and times, transport, the five-slot `PlayerOptionsRow_iOS`); the set stands above the panel in
  portrait and beside a right band in landscape when that draws it larger (RADIOS-DESIGN §4.2 rule 4), moving with
  the fade. An attached keyboard holds the chrome (iOS has no Full Keyboard Access signal), a menu tapped holds it
  until the next choice or tap, the sleep dialog holds it. The set is stacked from the bundled sprites (§2.9). *Replaced* (R7a): "A `Menu("Radio")` beside Speed and
  Sleep ... replaces only the `PictureWindow` ... inside the same 44% bound ... under 240 pt tall the picture
  returns." Each knob is one accessibility
  element with `.accessibilityAdjustableAction`; the volume knob only follows `AVAudioSession.outputVolume` (the app
  cannot set it) and its click is play/pause. Haptics: `light` for power, `selection` for detents, buttons and minute
  marks. The lock screen, Control Center and CarPlay keep the episode's picture (§5.4). Check every radio on the
  open and closed Duo, portrait and landscape, with the chrome shown and hidden.

## §6 Look

- **§6.1 Every value is a token** from `design-tokens.json`, read
  through the generated `apple/Core/Design.swift`. Never hand-edit it.
- **§6.1a Color roles (Decision 064, On Air).** The root tint is
  `Color.brandSecondary` (blue), so links, the selected tab, toggles,
  and every button that is not Play take it, and `AccentColor` is the
  same blue. Ink (`Color.brandPrimary`) is set with `.tint` on the
  primary action: Play and Pause, Listen Through, Listen live, the
  scrubber, and the progress line in a row; a prominent ink button
  sets its label in `brandOnPrimary`. Red (`Color.brandRecord`) means
  recording and nothing else (owner, 2026-10-29: *"Red means
  recording."*): Start Recording (label in `brandOnRecord`), the record
  control, and "Your line" while the microphone is open;
  `tools/test_apple_design_rules.py` fails on it anywhere else. Genre
  hues are content: the series row's leading genre mark, never chrome.
- **§6.2 Six type levels** (`TypeRamp`) over the system text styles,
  so Dynamic Type works and nothing truncates a title. The page title
  and section header set the bundled Big Shoulders Bold at their
  style's size, scaled `relativeTo:` that style (Decision 060); body
  text is the system face.
- **§6.3 `.buttonStyle(.plain)` is correct here** on a label that should
  not tint as a button (the mini player); rows with two targets use
  `.borderless`. This inverts tvOS (§11.2).
- **§6.4 Icons are SF Symbols** (R-ICON-1). Emoji are never chrome.
- **§6.5 Haptics use the one taxonomy** (`selection`, `light`, `medium`,
  `heavy`, `success`, `warning`, `error`), mapped to the system's
  `SensoryFeedback` in one place, `Haptic` (`apple/Core/Haptics.swift`).
  A view names a `Haptic`, never a `SensoryFeedback` or a feedback
  generator. Wired on the phone (`HapticFeedback_iOS`,
  `apple/iOS/ContentView_iOS.swift`): `selection` when the tab changes,
  `success` when a download finishes, `error` when the player's error
  line or "Download failed" appears. `tools/test_apple_design_rules.py`
  fails on a feedback call that skips the mapping.
- **§6.6 One text field.** **A text field is the app's own field** (owner, December 2026; DESIGN-REVIEW-1.3.30 S1; the same rule in iOS-DESIGN §6.6, macOS-DESIGN §6.4, ANDROID-DESIGN §6.5 and WEB-DESIGN §6.6): surface fill, a 1 pt controlBorder edge, the control radius (8), 48 tall (44 on the web and 32 on the Mac), body text, the prompt in textMuted. A button beside it is the same height and 8 away. Focus changes the edge to the link color at 2. A field that takes a line of text spans its column; it is not a button, so iOS-DESIGN §3.6d's 375 limit does not apply. The system's own look stays only where the system draws the container: `.searchable`, an alert, and a `Form` row. On iOS and the Mac it is `.pageField(focused:)` (`apple/Shared/PageField.swift`) with `fieldPrompt`, and a button beside it takes `.pageAction(height: PageField.height, fills: ...)`. A row of an inset-grouped `List` section is a container the system draws, like a `Form` row. `tools/test_apple_design_rules.py` (`fields_through_one_view`) fails on `.roundedBorder` anywhere and on a `TextField` with neither `.pageField` nor an entry naming its container.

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
  in our type, never logos; user-made ear dramas never take an uploaded picture. Now Playing and the lock screen show each episode's own label. Built in
  Round 3 V4.

## §7 States and accessibility

- **§7.1 Every list has four states.** Loading keeps the eventual layout
  (`SkeletonRows`, hidden from VoiceOver); empty is `EmptyState`
  (§7.4); a catalog that cannot open at all is
  `CatalogUnavailableView` with Try Again; "Series not found" and
  "Episode not found" carry no retry because retrying cannot help.
- **§7.2 Offline is a degraded mode, not a failure** (web §7.3, Android
  §7.1). While the device has no network, `OfflineLine` ("You are
  offline.", the neutral color) sits above the mini player on every tab;
  the seed or downloaded catalog, downloads, and Library keep working
  under it. `OfflineNotice` ("Offline. Episodes need a connection to
  play.", the warning color) is the refusal on Detail and the player,
  only when the episode is not downloaded, and an undownloaded episode
  that fails for the network says "You are offline." as the player's
  error line (with the `error` haptic), never a spinner. The transcript
  reader says "You are offline." and retries on its own when the network
  returns. `APP_FORCE_OFFLINE=1` renders the state.
- **§7.3 VoiceOver.** Every transport control, speed, and the sleep timer
  carries a label and a value; the mini player says "Now playing" with
  the hint "Opens the player"; an episode row reads as one element with
  its progress as a value; AirPlay is "Play on another device".
- **§7.4 One empty state: the fact and at most one action** (P4,
  2026-10-28; `universal-feature-states`). The rule it serves (AGENTS.md,
  owner): "Only essential words on screen. A caption must be a refusal, a
  warning, or a fact the person cannot discover by looking." Every empty
  list on iOS, macOS, and tvOS is one view, `EmptyState`
  (`apple/Shared/EmptyState.swift`): a title that states the fact, a
  symbol, and at most one productive action, never a description. It
  heads the screen's own list and never replaces navigation the screen
  carries: an empty Library is "Nothing played yet" with Browse (it opens
  Browse), and Account and the site pages stay under it, signed in or
  out. Browse with nothing matching offers Clear Filters; Tonight that
  could not load offers Try Again. No results echo the query, "No
  matches for “{query}”", and suggest nothing. Where no action helps (no
  shelves, nothing to pick, no evening today, no downloads, no lines in
  a part) it is the title alone. "Not found" pages use the same view
  with no action. `tools/test_apple_design_rules.py` fails on a
  title-only `ContentUnavailableView` outside `EmptyState`, and on a
  Library whose empty state is not inside its list above Account and the
  site pages. `APP_EMPTY_LIBRARY=1` (DEBUG) draws Library as a new
  listener's; `EmptyStateUITests` drives it and an empty search.
- **§7.5 No hints** (one-shot tips; P4, 2026-10-28). Each candidate
  failed `learning-orientation-design`'s test or §7.4's rule: a "press
  and hold to queue" tip teaches what Detail's Queue button already
  shows; Edit is in the toolbar; swipe-to-remove is the system's idiom.
  The one fact a person cannot see, that Search finds words said in an
  episode, belongs in the search field's prompt, not a banner (the
  prompt's words are the owner's call). So there is no HintBanner, no
  dismissal store, and no "Show tips again": a reset with nothing to
  reset is a word without a job. A hint needs a rule here first.

## §8 Values

- **§8.1** The rights line, the "Automatic transcript" label, and
  volume leveling are stated in §1.7 and are not reworded here.
- **§8.2** No analytics and no third-party code (AGENTS.md "no
  third-party Swift packages"). The privacy, credits, and take-down
  pages are the website's; the app links to them when that row lands
  (PARITY §2).

## §9 Stubs that live in the iOS target, and parity

- **§9.1 CarPlay** (`apple/iOS/CarPlay_iOS.swift`, tree in `apple/Core/Car/`) is the car's four
  tabs (R17), the twin of Android Auto's: **Continue** (up to the car's row limit of in-progress
  episodes, each with its progress), **Stations** (tonight's evening and each genre station with a
  recording on the air, tuned at the clock's position through the one `LiveRadio`, no second clock),
  **Browse** (Shows you follow, Popular shows, Genres, By length; a show opens on its episodes, a
  long one across seasons on its seasons first), **Downloads** (the finished ones, newest first).
  The tree is a pure model (`CarLibrary`, `CarStations`; `CarLibraryTests`, `CarStationsTests`,
  `CarArtTests`); the templates only draw it. Rules: a list the app chooses leaves out
  `no_recommend`; every folder answers within 8 s or with one text row (`Taking too long`), and an
  empty folder says why in one row; rows show at once and each picture follows through
  `CPListItem.setImage` (the show's picture cut square on its face, else the item's own label, drawn
  here and kept, so offline rows still have art; cached under Caches, 200 files); folders push only
  while the stack is under five, and Now Playing pops to the root first when it is that deep. Rows
  play through the one `AudioPlayer`, then `CPNowPlayingTemplate.shared`. No transcript in the car.
  There is no search screen: `CPSearchTemplate` is documented for destination search and not listed
  for audio apps; `CarLibrary.search` and `voiceTarget` wait for a Siri intent. Not seen in a car or
  the CarPlay Simulator: it is dormant until Apple grants `com.apple.developer.carplay-audio`, and
  `CarSceneManifestTests` holds the phone's scene manifest and entitlements as they were.
- **§9.2 The Apple Watch** (`apple/watchOS/EarDramaWatchApp.swift`) is
  Continue and, later, downloads only; until the phone hands its history
  over it says "Waiting on the phone". It is not embedded in the phone
  app yet. No browsing on the wrist.
- **§9.2a Siri, Shortcuts and Spotlight** (H6; `apple/App/ListenIntents.swift`, `apple/Core/Listen/`). Four App Shortcuts, each
  an intent that only posts to the inbox (`AppStore.post`, the path every deep link takes) and opens the app: "Play Ear Drama"
  (the half-heard episode Home's Resume card shows, `ResumeCard`, as the `play` request), "Play {show} on Ear Drama" (the show's
  half-heard episode, else the first of its run not heard to the end; the show is a `SeriesEntity` found by `EntityStringQuery`
  over the on-device catalog, `SpokenShow` ranking, never the network), "Play the radio on Ear Drama" (the `onAir` request: the
  root tunes in the show on the air), and "Record a play on Ear Drama" (the Record tab). Spotlight holds the series and the ear
  dramas made on this device (`SpotlightRow`: the record's own title and facts, the picture only if already cached); a tap is a
  `series:` or `ear-drama:` identifier the inbox opens. The index follows the catalog (once per catalog, by signature) and the
  productions; `DeviceWork.delete` and `.clear` remove the drama rows. Each played episode is the current `NSUserActivity`
  (the web page with `?play=1`, Handoff and prediction on), so Siri suggestions learn it.
- **§9.3** Update `PARITY.md` in the same change set as any user-facing
  change, and quote these rule numbers in proposals. A Core change moves
  all three Apple columns, so build macOS and tvOS too.

## §10 Traps this codebase has already paid for

- **§10.1 The iOS 26 tab accessory resets every tab's stack.** Putting
  the mini player in the tab view's bottom accessory changes the
  `TabView`'s identity when playback starts; the `isEnabled:` form (26.1)
  keeps it, so the accessory is used there and each stack carries the mini
  player in its own safe-area inset before it (§5.2).
- **§10.2 Own the stores in the `App`'s `@State`**, never inline in
  `body`, or a re-evaluated scene swaps in fresh stores and drops
  navigation and playback.
- **§10.3 Each platform branch is explicit** (`RootView`): a bare
  `#else` silently gives a new platform the iOS tree.
- **§10.4 `Text(verbatim:)` for dates, counts, and clocks**, so a locale
  never reformats `1943-05-25` or `1,098`.

**R14 Dates and recordings never show raw archive text** (owner, 2026-10-31: *"We want to be both unambiguous and well designed. Spelling out the month (or abbreviating it for space) is far better."*; AGENTS.md: raw upload text never shows). `AirDate.medium` is the one formatter for rows and event lines ("Sep 17, 1949", "Sep 1949", "1949"; the system's abbreviated month); `AirDate.display` is the long form for Detail; `EpisodeRow.displayTitle` uses it too. Recordings are named by `RecordingLabel` (the catalog's `recordings.label` behind a column-exists guard, else "Recording N", best copy marked); the archive.org identifier never renders. `AirDateTests` fails on an ISO shape or an identifier-shaped label.

## §11 Deliberate inversions

- **§11.1 iOS never steals focus or opens a surface on its own.** Play on
  Detail starts the audio and leaves the person where they are. tvOS
  inverts this on purpose: it focuses Play on Detail and opens Now
  Playing full screen (`docs/tvOS-DESIGN.md` §6.2).
- **§11.2 `.plain` is right here and fatal on tvOS**, which uses `.card`.
- **§11.3 The transcript is a sheet.** The Mac opens a window, the TV a
  full-screen reader, Android a route, and the web a closed section; the
  label is the same everywhere.
- **§11.4 A tab keeps its stack.** tvOS resets the stack it leaves.
- **§11.5 The player is a sheet on a phone, not a full-screen cover.**
  Audio has no picture to give the whole screen, and the sheet keeps the
  tab behind it in view. At regular width the cover is earned by the
  second pane (§5.3, Decision 080), as Music's Now Playing on iPad; the TV
  is the other platform where Now Playing fills the screen. *Replaced*:
  "**§11.5 The player is a sheet, not a full-screen cover.**"

## §12 Open (what the code does not yet meet)

Listed, not fixed. Each item names where it is.

Closed 2026-12-19 (P09b unit 2 and 3): CarPlay Now Playing carries a speed button (cycles `AudioPlayer.speeds`), a
sleep button (`SleepTimer.nextOption()`: each option, then off) and Up next (the player's `upNext` as a list); a link
`eardrama://play/{id}` or `/episode/{id}?play=1` resumes the episode (all three platforms). Recast All asks first ("Recast
all voices?", "Voices you picked by hand are cleared."). Deleting a mark, a not-placed mark or ink in the reader's notebook
has the same Undo bar, drawn inside the notebook. Close in the reader, while a take is on, stops the take and keeps it
(`RecordingSession.stopForClose()`); the Mac studio window, closed with a take on, finishes and keeps the take (`RecordingSession.end()`, A23). Not done: CarPlay lists
going stale while driving, a folder at the audio depth limit, the notebook's Not Placed delete confirmation.

Closed 2026-12-20 (P06, Apple make flow): Discard the Run and a single take's Delete (the row, its context menu and its
swipe) ask first, naming the count; the old `RecordingScreen`/`RecorderView` recorder and its render tests are gone (I026,
the studio is the one recorder). **The reader toolbar** (I019): at compact width a studio shows only Text and Voices;
the reader keeps Contents and Text, and Search, Voices and Marks sit in one More menu (`reader-more`); regular width is
unchanged. **Record is always on the reader's bar**: with a part chosen it opens the studio, with none it is a menu of the
parts to play ("Title (lines)"), and a production that cannot be made says "This device could not save a production."
A scene card that makes a production shows the microphone before its kicker and reads "Record, ..." (I070). Taking a
part from an invitation lands in Record, as every other door to a production does (I072). Recast All is only in the
Voices sheet, behind its confirmation (I073). A production left with a named, taken part and no take is kept, unlisted,
for the rest of the app run (I074; `StudioCore.holdsAName`). The studio's panel carries Hear My Line and Device Voice Speed
(I069; Run-up and the speed in the reader's Voices sheet are not back).

Closed 2026-12-19 (P09b unit 1, apple-listen F9 TV, F13, F14, F17, F21, F22, F26 to F28, F30 to F32, F34, G9, G13):
a seek or skip ends Listening Live (`TransportEvent.seeked`; the few seconds
heard again after a call do not); a page opened with no catalog draws
`CatalogUnavailableView` with Try Again (`CatalogWait`); Search never offers
"Add a Script" (Record's finder does); Up next, History and a play's
productions have empty states, and History follows every played id; Surprise
is a toolbar button on the Mac too; "Sign-in is not available."; Stations
tuning takes one tap while it resolves; Level is `dial.medium`, `waveform`
stays "sounding now"; Home's hero says "Just started" in its first minute;
VoiceOver hears the time remaining; the empty Search result is a row under
the field; Voices typed in the field search every voice; a failed download
names its cause (Not enough space, No longer available, Connection lost), a
single download larger than the free space fails with that cause, and a bulk
plan on cellular says so and asks with "Download on Cellular".

- **Listening live drifts at a speed other than 1x**: the offset is
  taken at join, and the player's speed is the listener's.

- **What plays next is the owner's rule** (Decision 067): a part of a story arc (contract §3.3) is followed by the arc's next part, automatically; at the arc's last part playback stops and the series' next story is offered as a "Next story" action, never started. Anything the person queued plays after an arc's last part, as after any episode. Outside an arc: one episode, then the queue, then stop. A live slot follows its clock, never an arc
  (`queue: false`). `PlaybackQueue.after` and `.offer` are the rule;
  `CatalogDatabase.arc(of:)` reads it; Now Playing's "Next:" line names what
  is up next and `NextStoryButton` offers the next story on the last part
  (iOS, iPadOS, macOS's transport bar, tvOS's action row), never for a
  Listen Together guest. The same on every platform.
- **R8 commercial chapters**: no data marks a commercial's start and end
  yet (contract §3.2a), so no chapters are drawn; when it does,
  `AVPlayerItem.navigationMarkerGroups` carries them. Skip stays a fixed
  interval.
- **Resume and "played" differ from the web**: past 30 s and played
  within 45 s of the end, against the web's 10 s to 95% window (§5.6).
  Decision 062 settles the fade, speeds, save cadence, and rewind
  (§5.7), not these two.
- **An untitled episode falls back to its date, then the series name**
  (`EpisodeRow.displayTitle`); the web says "Untitled".
- **Plays follow the series under every sort**; the web interleaves them.
  (Browse's facets are counted against one another since December 2026,
  on the phone and the TV: `SearchNarrowing.browseCounts`.)
- **Seasons are sections, not a scope** (`SeriesScreen`); the web and
  Android show one season at a time.
- **The series link on Detail is a push**, so Home, Episode, Series
  is a third level (§1.5), and from there another episode is a fourth.
- **The queue verbs are the web's** (`WEB-DESIGN` §4.5, §4.7): add to the
  end (an episode already queued moves to the end), remove, move up or
  down. Detail carries "Add to queue" / "In queue" under Play; every
  episode row's context menu carries "Add to queue" or "Remove from
  queue"; Library's first section, "Queue", swipes to remove, drags to
  reorder (Edit on iPhone), and its context menu has Move up, Move down,
  Remove. `ListeningQueue.onChange` calls `AudioPlayer.refreshUpNext()`,
  so the player's "Next:" line follows the queue. The verbs only order
  what the person chose; what plays next is Decision 067's, untouched.
  Following's rules are §4.1 (Home), §4.3 (the button), and §4.6 (Library).
- **R20's "one step from the lock screen"** is not built: the timer is
  only on the player sheet.
- **Deep links take only the URL's last path component**
  (`.onOpenURL` in `EarDramaApp.swift`), so `/search?q=` and `/library`
  are read as a series key. The twins in `DEEP_LINKS.md` are not routed.
- **The watch stub would show raw episode ids** (`Text(id)` in
  `ContinueView_watchOS`) once history arrives; an id never reaches the
  screen.

Closed 2026-10-23: the player's numbers are named once (§5.7), haptics
go through one mapping (§6.5), and Detail shares the https twin (§4.4). The two empty states that
explained (Listen, Library) lost their descriptions (§1.6).

**E1 rules (2026-10-30, D4 review).** The player sheet's toolbar carries Add to Queue (a toggle) and Share (`ShareLink`), icon only, beside the transcript button; the identifiers `player-queue` and `player-share` are the tests' doors. Stations after the evening ends: Tonight keeps "Ended at ..." and its button reads Replay (the first playable slot, played as an episode). Account carries an Export section: "Export My Data" (JSON) and "History (CSV)" through `ShareLink`; no upload, no sign-in needed (docs/EXPORT.md). The rights fallback computes its year from the calendar; nothing types it.

Bring the next change back to a rule here, or bring a new rule first.

- **Head board name (iPhone 12, 2026-10-31):** a long title filled five lines on Surprise. The name steps down by its length as well as its longest word (`Grammar.headNameStep`: one step past 28 characters, two past 48), holds to three lines with a 0.6 scale floor, so a head board and its Play button fit one 375 pt screen. Web balances the break (`text-wrap: balance`) and clamps to three lines; Android clamps to three.

- **Student privacy on the class page** (Decision 084, 2026-11-21; PLAYS-DESIGN §12.12, binding; `apple/Shared/ClassPrivacyViews.swift`). The class page closes with a **Class** section: **Ends {date}**, a compact date picker (today to 400 days) with **Change date**, **Export class** (the system file exporter), and **Delete class** (destructive confirmation). An under-13 class without school consent opens with **School approval**. The age question is a sheet with a year picker and no default before a first Share, Invite, Take Part or Publish; only the boolean is kept (`UserDefaults` `ed.over13`).
