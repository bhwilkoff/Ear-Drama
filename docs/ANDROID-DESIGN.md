# Ear Drama Android design (binding)

**Binding.** Quote the rule number before proposing any new screen,
route, sheet, tab, or car or TV surface on Android. If no rule fits,
propose a new rule first, then the feature
(`binding-design-doc-discipline`). Companion to `PARITY.md`,
`docs/CATALOG-CONTRACT.md`, `docs/WEB-DESIGN.md`, `docs/iOS-DESIGN.md`,
`docs/macOS-DESIGN.md`, and `docs/tvOS-DESIGN.md`. Where a rule here
inverts a sibling's, §11 says so.

Seeded 2026-10-22 from `docs/templates/ANDROID-DESIGN-template.md`. It
describes what is built in `android/app/src/main/java/com/example/appname/`
(`ui/`, `playback/`, `navigation/`, `data/`) and `android/wear/`. The
production lessons this doc does not restate live in
`android-production-gotchas`; the TV focus mechanics in
`androidtv-compose-focus`.

## §1 Principles

- **§1.1 Android feels like Material 3.** The web's verbs
  (`docs/WEB-DESIGN.md` §4) in Material's own components:
  `NavigationSuiteScaffold`, `TopAppBar`, `ListItem`, `FilterChip`,
  `DockedSearchBar`, `ModalBottomSheet`, `DropdownMenu`, and system and
  predictive back. Never port iOS chrome.
- **§1.2 Compose only, one Activity.** `MainActivity` hosts `AppRoot`;
  no Fragments, no AppCompat.
- **§1.3 One shared data plane.** Screens read the served projection
  through `CatalogDatabase` via `rememberCatalogQuery` (`ui/Components.kt`)
  and the network through `ApiClient`; a screen never opens SQLite or
  OkHttp itself.
- **§1.4 Depth is at most two from a tab**: tab, series, episode. A
  season is a scope; the player is a sheet. For an ear drama it is
  Browse, cast sheet, part: starting one replaces the play's page with
  its cast sheet. A person (§4.15) stands where a series does: Search,
  person, episode is two; from Detail a credit pushes the person, as
  Detail's series link does, and a person already on the stack is popped
  back to (§3.5), so person, episode, person never stacks.
- **§1.5 Only essential words on screen** (AGENTS.md); no list or blurb
  written by the app (R13).

### §1.6 The shared rules as they bind Android

The common text is in `docs/WEB-DESIGN.md` §4.5, §5, and §8 and
`docs/research/05-design-research.md` §9. On Android:

- **R1** the date leads every episode row (the `ListItem` overline in
  `EpisodeListItem`) and every card, as the catalog stores it
  (`1943-02-24`, `formatAirDate`) in the tabular `bodySmall`; episodes
  run oldest first.
- **R5** copies are Versions on Detail, each with its own Play, the rank
  0 copy the default.
- **R11** cards are typographic `OutlinedCard`s (date, title, series);
  no node, card, or notification carries invented art. As amended by
  Decision 069 (2026-10-24): a served portrait or the typographic card
  drawn from data is the art. A row that mixes series leads with a 40 dp
  tile (the series' star, else its first letter in its genre hue); the
  series page and Detail put the face beside the heading with the name
  and any owed CC credit; cast lines carry 32 dp round portraits; Now
  Playing and the Media3 session's `artworkUri` carry the same picture.
  One helper builds every image URL (Commons' 120 / 330 / 500 / 960 steps).
- **R11a Faces lead** (owner, 2026-10-28: *"Portraits should show wherever they are useful or joyful (overall the visuals are not highlighted yet on the app)."* and *"The visual pass should be for all artwork. We want the app to be as visual as possible."*) (WEB-DESIGN §6.4a is the shared text). The
  only art served with evidence is a person's portrait; other classes wait
  on the owner's V2 to V5. **The box takes the picture's shape, never the
  picture the box's** (owner, 2026-10-28: *"I think you can find better solutions for different aspect ratios of images, then just blurring and black bars."*; `artwork-presentation-design`). `Artwork.isWide` is width over height
  past `Artwork.WIDE_ASPECT` (1.15, the web's and Apple's number); an
  unknown size is upright, drawn at 4:5. The series page, Detail, and a
  person's page open with `FaceHero`. Upright (a square included) is the
  print: `ShapedArt` at its own aspect inside 150 x 168 dp (276 x 240 dp
  from 600 dp wide), beside its label (the name, which a person's page
  leaves to the title; the credit when owed; and the series' or person's
  facts line, which then has no row of its own). Wide is the plate: the
  column's width at its own aspect, at most 320 dp tall, at the start, the
  label under it. `ShapedArt` draws a hairline (`outlineVariant`), the 8 dp
  radius, and the genre's 3 dp edge, and nothing behind the picture: no
  wash, bars, or filter; while it loads the box is `surfaceVariant` at
  exactly the picture's size. Now Playing's bound is a square, full width
  and no taller than 44 % of the screen: a portrait is drawn whole at its
  own aspect and its box shrinks to it, centered; a card fills the
  square; an owed credit is under it. A row's `ArtTile` is 56 dp and a cast
  line's `CreditFace` 32 dp; an evening's aired slot leads with its series'
  tile. **Now Playing (D3-4)** draws the grammar's `PictureWindow` at the
  44 % bound (the show's picture, else its star's, else the title block), then the title
  and an `EventLine`; the mini player is a `GrammarRow`; the media session's artwork is the same picture. **Small crops center on the published face** (V4, WEB-DESIGN §6.4
  is the shared text): the tile and `CreditFace` show the square
  `Artwork.cropRect` picks around `Artwork.face` (the contract §3.3a
  formula: the face about half the square, at most 4x zoom), drawn as
  Coil's image at `ContentScale.FillBounds`, sized and offset inside a
  clipped box. Without a face an upright or square picture takes its
  largest square at 50 % across, 20 % down; a wide one is not cropped: the
  tile keeps its letter, the cast line its empty slot. No client detects
  faces. The Media3 session hands the system a URL
  (`artworkUri`), which it crops itself. Every box is sized from the published
  aspect, so nothing shifts when an image lands.
- **R11b One grammar** (owner, 2026-10-29: *"the design is still not uniform for all different levels of content (some with images, some without, some with more information, some with less). We need to a design approach that evens out all of the inconsistencies and make the app look like one complete thought."*; `catalog-experience-design` rule 11; D3-1); WEB-DESIGN §6.4b is the shared text, and
  where it amends R11 and R11a it wins. `ui/Grammar.kt` holds one
  composable per object, phone and TV alike: `PictureWindow` (the square
  slot on `PrintGround` with the `PrintEdge` hairline; the series'
  `picture` cropped by `Art.cropRect`, graded by a `ColorMatrix`
  (saturation 0, then scale `k` and offset `o * 255`) as Coil's color
  filter, the identity levels until the projection publishes
  `art.grade`; else `TitleBlock`, the monogram drawn with
  `TextStyle(drawStyle = Stroke)` in onBoard), `ShowTile` (window, name,
  `RunStrip`, facts, on `boardColor`; the names in one shelf take the
  tallest name's height, so every strip sits on one line), `GrammarRow`
  (64 dp, a 48 dp visual: `DateBlock` in a series' own list, the
  series' window where series mix; title, sub, length, Play),
  `HeadBoard` and `EventLine` (a `FlowRow` that keeps each " ·" with the
  fact before it). Home's shelves draw `ShowTile`; Browse and every
  series list draw `GrammarRow`; on TV the focused tile scales whole.
- **R11c Home and Browse** (owner, 2026-10-29: *"Having more shows is better, so 5."* and *"I like the bulky blocks and colors of The Sleeve and I like the data visualization options of the Almanac."*; D3-2; WEB-DESIGN §6.4c is the shared text). A show is a series of at least 5 episodes (`isShow`, `SHOW_MIN`); tiles in shelves and grids are shows only, and the rest are single recordings, counted and reachable by a link that lists them in the same tile grid. The rules are pure functions in `data/GrammarRules.kt` with the web's golden cases in `GrammarTest` (`isShow`, `dayYears`, `nightShows`, `decadeField`, `fieldSide`, `GENRE_ORDER`). Home, top to bottom, each section only with data: Continue listening and Following (kept), the day board (`DayBoard` in `ui/HomeBrowse.kt`: kicker "This day in radio", the big date, "N surviving broadcasts · N years", a bar per year stacked by genre in the genre mark colors on a fixed axis from 1930 to the last year, the selected year outlined with its label, a tap selects a year, peak year by default, a legend of the genres seen; every broadcast of the day, no limit of 20), the selected night as show tiles (first 6, then "All N shows that night" in place; each tile's facts are the episode title and length and it opens the episode; "N single recordings" at the heading's right as a plain fact), and Most downloaded (12 show tiles, then "All N shows" to Browse). Most heard voices and New ear dramas are not built (the data and the Worker are missing). Browse keeps every filter and sort as they were, then shows a count line ("2,036 shows" and, as a plain link, "7,189 single recordings"), the decade by genre field (`DecadeFieldView`: a square per cell in the genre's mark color sized by `fieldSide`, the count under it, "N with no genre" only when above 0, each non-empty cell applies its genre and decade; the other filters count, genre and decade do not; *Replaced* (2026-11-28): the decade by genre field counted a show only in the decade of its first date, so a cell read "Western '50s: 10" and opened a longer list; it now counts a show in every decade it ran, first date through last (no last date: the first's decade alone), as the Decade filter does.), then a `LazyVerticalGrid` of show tiles (a play is a title-block tile with author and parts). The section heading names the sort, "A to Z" for A to Z. From 840 dp wide the field sits beside the grid; on phones it sits above. The field cells and the year bars carry TalkBack labels. Touch targets (December 2026 audit, dl:F33): the year strip is one control, a tap or a horizontal drag anywhere on it picks the nearest year that has broadcasts (`yearAt`), and TalkBack reads it as one slider over those years (a bar a few dp wide is never a target; on a TV each bar keeps its own focus stop); a decade cell is never under 48 dp wide (`fieldCellWidth`), so the field scrolls sideways when the screen cannot hold every decade.
- **R11e Browse's A to Z jump and the D3-fix rules** (owner, 2026-10-30: *"We are building for each specific platform. It has to look good and use native design and apis on the given platform."*; *"Yes, add a letter jump"*). Sorted A to Z, Browse loads every series and a fast-scroll letter rail (`LetterRail`) sits on the trailing edge: a touch or drag jumps with the selection haptic, and TalkBack gets one custom action per letter; on a TV the letters are chips in the filter row. The decade headers read '20s. The episode page writes a full day in the device's long date format (`formatAirDateLong`), with its weekday; a year-only or month-only date stays as precise as the catalog is (R1). an undated, unnumbered episode leads its row with the series' window, never an empty date block; the run strip draws one bar per year from `series.year_counts` (web: `years`), its height the count over the show's busiest year, and falls back to the first-to-last span where the catalog has none; the head board's strip is taller than the tile's; the series page's genre is a link that opens Browse at its root filtered to that genre; an episode with a `script` offers Start an ear drama (not on a TV). The head strip is 40 dp on a phone, 56 from 600 dp.
- **R11f The three recording modes and D's recorder** (owner ruling 4, 2026-10-29: *"One option should let you record and have the other parts play (either human voices or generated voices for parts that haven't been taken yet) and it should play right through with your opportunity to record your part as it shows up naturally within the Ear Drama script. Another option should allow you to record each line individually or re-record any lines again by tapping them and re-recording. Another option could be a 'wait for tap' to advance through the script as you are describing."*; owner, 2026-10-30: *"It has to look good and use native design and apis on the given platform. There is no reason to degrade one platform in order to make sure everything is uniform across all platforms."*; D3-6; WEB-DESIGN and PLAYS-DESIGN carry the shared text). The retired recorder (`Recorder.kt`, `RecordingScreen.kt` and `Route.Recording` were removed in P07b; the studio in `StudioUi.kt` is the one recorder) had fixed slots that never move between modes or states: the top (close, the part name in the display face over the play title, "K of N" lines kept), the strip (one cell per line of the part: kept in the part's hue, the current one outlined, red while it records; TalkBack says "K of N lines kept"), the mode control, the scene, the dock. The mode control is Material 3's `SingleChoiceSegmentedButtonRow` with "Run through", "Line by line", "Step", the selected segment blue, disabled (and still showing its choice) while the microphone is armed or open and during a run; `RecordingSession.setMode` refuses the same. **Run through**: the play runs from the current line's cue to the part's last line (`Relay.runPlan`), other parts in their human takes or the device voice live, the microphone opening on each of your lines as it comes (the box armed: a dashed red edge and a "Next" pill while the cue plays) and the line-end detector closing it; the dock is the round red "From here", then ink Pause (red Stop while the microphone is open; both pause) with "N taken" beside it; Pause or the last line opens the run's review ("This run · N takes", each take with its cue, its length and Again; Discard the run, blue, deletes the run's takes and files and puts each line back on the take it had; "Keep N takes", ink). **Line by line**: every line of the part in order, with "Take k" and a check or "Not yet"; a tap opens that line in place (its cue above, your line box, then Record, red, and Cue, blue; Stop while recording); no dock. **Step**: each cue waits for a tap: the round red Record (Cancel while the cue plays, Stop while listening), then the take in the box with its take count; Again (a red dot), With cue (blue), Keep (ink), and Keep lands on the next line's Ready without playing its cue. Red means recording only (the round control, the box's recording edge and pill, Again's dot, the strip's current cell while recording); blue is wayfinding (Cue, With cue, Discard the run, Take part, the aids); ink is the action (Keep, Pause, Keep N takes, Record on the cast sheet). Your line box is your part's board (`board.<hue>`, the neutral board when the part has no hue) with its one onBoard color; a part's face is a filled circle in its mark color (`partHue`: the seven largest speaking parts take mystery, scifi, western, serial, documentary, comedy, news in that order, the rest and directions and sound stand on neutral) with the performer's initial, a dashed ring and waveform for the device voice, and a check when recorded. From 840 dp a left rail "In this scene" (the faces of the parts near the line and who holds each) and a right rail "This line" (the aids) flank the scene. The aids row is Step's and Line by line's; every state is a render in `PlaysRenderTest`. The strip, the faces and the take controls carry TalkBack descriptions, "Your line" is spoken before the microphone opens (§4.9), and no cue plays while the microphone is open (`RecordingSession.cancel` and `pause` stop a cue at once).
- **R11f Now Playing's people and Voices** (D3-9; owner, 2026-10-30: *"It has to look good and use native design and apis on the given platform."*; the shared text, WEB-DESIGN §6.4f). Now Playing draws **On the air** (the credited performers as round faces, portrait else monogram, each opening the person) and **That night on the radio**, the night in order (WEB-DESIGN §6.4f2 is the shared rule; `CatalogDatabase.sameDay`): on a phone, grammar rows whose visual is the hour block, else the show's window, this episode filled and barred and said as "This episode", with **All of that night** as a text button; on a TV, one row of cards, the hour first, whose last card is **All of that night** and hands focus to the first card it added. It stands in Now Playing and on the episode page after Cast and credits. **Voices** is Browse's second scope (Shows, Voices, Ear dramas) and Home's "Most heard voices" rail with All: `CatalogDatabase.voices` behind a column-exists guard, round faces over the name and the episodes, each opening the person's page; a catalog without the table draws neither. The sheet scrolls under its controls; `EpisodeRow.network` is read from `episodes.network`, so Now Playing's event line reads show, date, network. No Voices scope bar on a TV.

- **R11d Series and episode pages in direction D** (owner, 2026-10-29:
  *"an item with a picture, without one, rich or sparse, renders in the
  same structure"*; *"a share button that goes to the next line instead of
  being next to the other buttons"*; D3-3); WEB-DESIGN §6.4d is the shared
  text and where it differs this wins. It amends §4.3 and §4.4 and retires
  `FaceHero` on these two pages. **Series:** `HeadBoard` (kicker: the genre
  name, then the one primary network, `series.network` (V8, 2026-11-20: never the `networks` list, which put "CBS · NBC · AFRS · NBC RED" over Lux Radio Theater and "CBS, NBC" over Gunsmoke; none when the catalog names none); the name as the page's
  heading; facts: the years or "Undated", then the episode count; the run
  strip), then one button row (Follow, Share), the picture's credit when
  its license asks and the window shows it (`PictureCredit`), the season
  scope, the episodes. **Episode:** the head board of its show (the board
  is the link to the series; its name is not a heading), led by
  `leadPicture`; the episode's title as the heading; the event line
  (`episodeFacts`); one button row (Play, Add to queue, Share, Download) that
  stands inside the head board between the words and the run strip, so Play is
  on the first screen of a phone (`ItemHeadBoard(actions =)`, F16);
  "Start an ear drama" on its own row where a castable script exists;
  Automatic transcript; On the air (`onAirOf`: round 72 dp windows of up to
  six cast, name and character beneath, a tap opens the person, the title
  block where there is no picture); Cast and credits folded; recordings;
  the rights line. A section with nothing in it is not drawn. **A button
  row never wraps apart:** `ActionRow` is a `Row`, never a `FlowRow`;
  Play and Follow take the room (`weight`), and the secondary buttons fold
  to 48 dp icons (`FoldButton`, the label kept as the content description)
  under 480 dp (600 dp on the episode row, which carries four), the Resume
  label shortens under 360 dp. The pages sit in a 720 dp column on a
  tablet. On a TV Play takes the default focus and Share is absent.
  Rules golden-tested in `GrammarTest`; the row's fit at 320 to 599 dp by
  `PageActionsFitTest` (its control, a `FlowRow`, must fail); renders by
  `GrammarRenderTest` with `GRAMMAR_RENDER_DIR`.
- **R12** brand colors are chrome; dynamic color is off by default.
- **R13** shelves are the catalog's `meta.listenShelves`, in order
  (contract §5.1; the same list and titles on every platform): This day
  in radio on the person's own date, "Most downloaded" (archive.org's own
  counts, Decision 067), then each published genre's ids as given. An older catalog without the key falls back to the rules run on
  the device (This day in radio, one shelf per genre the catalog names).
- **R15 and Decisions 067, 070: volume leveled on the device.** No
  per-file measurement is read. `VolumeLeveler` (`playback/VolumeLeveler.kt`)
  puts Android's `DynamicsProcessing` effect on the player's audio session:
  one full-band compressor at the numbers every platform shares
  (`LevelNumbers`: threshold -24 dB, ratio 4, knee 12 dB, attack 3 ms,
  release 250 ms, makeup 10.8 dB) and a limiter at -1 dBFS. On by default;
  "Level volume" (an icon toggle on the player sheet, the selected state in
  blue) turns it off, kept on the device. A device that cannot make the
  effect plays unleveled. The sleep fade is the player's volume.
- **R16** "Automatic transcript" (`Transcript.LABEL`) on Detail, the
  player, and the transcript screen's title.
- **R17** the car's four roots are the phone's tabs reduced (§9.1).
- **R18a Player sheet opens whole** (N4, 2026-11-04): `skipPartiallyExpanded = true`, so Play and the option row are on the first screen, never below a half-height peek; the sheet and the page share the 16 dp margin; the option row's controls sit in equal-weight cells. A trailing button on a row ends 12 dp from the edge, where Play's circle does; a text button that opens a menu or a run starts on the page margin (zero content padding).
- **R18** speed, sleep, and skip live on the player sheet.
- **R18a** Another speaker (the owner, 2026-10-28: "All apps should be
  able to make use of native sharing like airplay or casting on their
  platforms."): Google's own Cast button (Media3 `MediaRouteButton`) ends
  the player sheet's option row, shown only while a Cast receiver is on
  the network (`CastRoute.available`), and never on a TV or a device
  without Play services (Fire TV), which offer no button. Android 13+
  opens the system output switcher from it. Media3's `CastPlayer` wraps
  the one ExoPlayer, so the queue and the place move to the receiver and
  back; Google's Default Media Receiver plays the catalog copy, never a
  downloaded file (`CastRoute.Items`). The volume keys move the speaker
  while it plays, and the sleep fade and leveling act on the phone's own
  output only. Listen Together is a separate verb. The mini player carries the same button before its Play (G26), so casting
  needs no open sheet.
- **R20** the sleep menu lists "End of this episode" first, then 15, 30,
  45, and 60 minutes (`SleepTimer`); it fades, and once fired the queue
  stops. What plays next is the owner's rule (Decision 067): a part of a story arc (contract §3.3) is followed by the arc's next part, automatically; at the arc's last part playback stops and the series' next story is offered as a "Next story" action, never started. Anything the person queued plays after an arc's last part, as after any episode. Outside an arc: one episode, then the queue, then stop. A live slot follows its clock, never an arc
  (`queue = false`). The player's playlist is the episode, the arc's
  remaining parts (`CatalogDatabase.arcAhead`), then the synced queue
  (`PlaybackQueue.after`); a queued episode leaves the queue as it starts.
  The sheet's "Next story" button (`NowPlaying.nextStory`) shows on the
  last part only, never for a Listen Together guest.
- **R21** every icon button has a `contentDescription`; §7.3.
- **The rights line** is the published `meta.rightsLines` words
  (contract §5.5, `CatalogDatabase.rightsLines`), the contract's own
  strings for a catalog that predates the key: "No rights claim known.
  Removed on request." for an unclaimed recording, never public domain;
  a clean basis with no words shows no line (`DisplayVocabulary.rightsLine`).
  **The unclaimed line is not drawn** (owner, 2026-11-09: *"the 'No rights
  claim known. Removed on request.' on each ear drama is unnecessary as that
  is the default for every show on the app"*): `displayedRightsLine` returns
  null for `unclaimed`, the vocabulary string stays for the cross-language
  parity test, and every other rights phrase still shows.
- **R22 A show is one tap from any of its episodes, and says what it is**
  (owner, 2026-11-09: *"the dramas seem totally disconnected from any
  recurring show that they are a part of ... Most people will have no idea
  what the shows are about and they will need an entry point to know whether
  or not they should listen."*). The episode page's show row is the show's
  control, always drawn (the show's picture, else its label art; the sub line
  ends "All N episodes"; click label "Open show"), directly under the head
  board, whose kicker is also a link and is a 48 dp target (December 2026
  audit F17; this replaces the earlier "facts line ends All N episodes ›");
  Now Playing names the show as a link (`onOpenSeries`); every episode row
  and Home's night tile name the show. The series page draws an About under
  its facts when the catalog has `series.about_text` (column-exists guard,
  `AboutBlock`): paragraphs collapsed to four lines with Read more, then
  "From [about_source]" opening `about_url` in a Custom Tab (the CC BY-SA
  attribution; a TV names the source without a link). Nothing is drawn when
  the columns or the value are absent. An episode with `episodes.script_url`
  offers "Read the script · [script_source]" in a Custom Tab, beside the
  ear drama and transcript rows. A recording with no clean label is named by
  its kbps and length, never "Recording N" (`RecordingLabel.title`).
- **R9, R10, R14 on the Radio tab** (§4.10): a gap is drawn as a gap,
  the slot on the air is read from the file's UTC instants on the one
  clock (`RadioClock.onAir`, `radio/Tonight.kt`, golden against
  `js/api.test.js`), and nothing plays after the evening.
- Not built anywhere yet (data plane first): R2, R4, R6, R7. R8: no data
  marks a commercial's start and end yet (contract §3.2a); Media3's chapter
  metadata will carry them when it does.

## §2 Data plane

- **§2.1 One read path.** `CatalogDatabase` over the bundled SQLite
  driver; `rememberCatalogQuery` re-runs on `dbVersion`, on its keys,
  and, with `watchUser`, on the listener's own records.
- **§2.2 The projection decides.** Rights, rank, the transcript gate,
  and loudness numbers arrive in the served database; the client adds no
  filter beyond the contract's `recommendAnd` on shelves and the queue.
- **§2.3 A person's listening stays on the device** (`UserStore`,
  `DownloadStore`) unless they sign in (Decision 057). Signed in, history,
  follows, and the queue sync through the Worker (Decision 063,
  `account/SyncEngine.kt`): the first pass sends the signed-out history
  to `/v1/sync/merge` once, later passes `PUT` only rows changed here, and
  every pass then reads `?since=` and applies last write wins per row. A
  removal is a marker (`deleted`, `following = 0`), never a missing row.
  Downloads never sync.
- **§2.4 The Worker rides the one Ktor client** (`ApiClient.client`)
  through `account/WorkerApi.kt`, which refreshes the session before every
  call when under five minutes remain, one refresh at a time, and gives a
  401 one refresh and one retry before it surfaces. The session and the
  account's state are one record, AES-GCM encrypted under an Android
  Keystore key (`KeystoreSessionStore`, `noBackupFilesDir`), never
  SharedPreferences. The Worker's URL and the Google and Apple client ids
  are gradle properties (`EARDRAMA_*`), `REPLACE_WITH` placeholders in
  git; while one is a placeholder its sign-in is not offered.

## §3 Navigation shell

- **§3.1 Four sections, Record among them** (Decision 075, owner
  2026-11-14: *"It is entirely unclear what the app is or how to use it
  easily"*; *"The ability/functionality for recording new Ear Dramas is
  significantly buried"*; Decision 092, owner 2026-11-28: *"Can we combine
  the search and browse functionalities? ... I don't know that we need two
  different surfaces/pages at all."*). **Four tabs, hard set: Home, Search,
  Record, Library** (`Tab`, `navigation/Routes.kt`), with Material icons
  Home, Search, Mic, and Bookmarks. Browse is not a tab: it is Search's
  body (§4.2, §4.5), and the doors and links named `browse` and `series`
  open Search. **Stations** is pushed from
  Home (`Route.Radio`, from On the air's "All stations") and **Surprise** is the Home top bar's one action (Shuffle),
  pushing `Route.Surprise`; neither is a tab. `NavigationSuiteScaffold`
  draws a bar, a rail, or a drawer by window size; four items is inside
  Material's three to five. Each tab owns one verb: Home what is on now
  and where to start, Search find (by word or by facet), Record making an
  ear drama (your productions, then the plays), Library yours.
  "Record this" sits beside Play on any page with a castable script.
  **On a TV** (Android TV, Fire TV) there is no Record tab: a TV records
  nothing (PLAYS-DESIGN §2), so the rail shows Home, Search,
  Library, Home has no Record a play row, and the plays, the
  Surprise play, and Ear dramas are not shown.
  - *Replaced* (2026-11-28, Decision 092): "**Five tabs, hard set: Home,
    Browse, Record, Search, Library** ... with Material icons Home,
    Explore, Mic, Search, and Bookmarks ... five items is inside
    Material's three to five. Each tab owns one verb: Home what is on now
    and where to start, Browse every show by facet, Record making an ear
    drama (your productions, then the plays), Search find, Library yours
    ... so the rail shows Home, Browse, Search, Library".
  - *Replaced* (2026-11-14, Decision 075): "**Five tabs, hard set: Home,
    Browse, Stations, Search, Library** ... No tab is named for a content
    type: plays sit in Browse and Search beside the series".
  - *Replaced*: "Six tabs, hard set: Listen, Series, Radio, Plays,
    Search, Library ... Plays records, so a TV shows the other five."
- **§3.2 One route registry.** Every destination is a case of the sealed
  `Route` (Navigation 3 `NavKey`): the five roots, `Series`, `Episode`,
  `Transcript`, `Surprise`, and the ear drama's `Script`, `Production`,
  and `Recording`,
  resolved in one `entryProvider` in `ui/AppRoot.kt`. Stations' root is
  `Route.Radio`; a slot opens the same `Episode` route.
- **§3.3 One back stack per tab** (`rememberNavBackStack`). System back
  and predictive back pop within the tab
  (`android:enableOnBackInvokedCallback="true"`); tapping the selected
  tab returns it to its root; another tab keeps its stack.
- **§3.4 Deep links and doors land in the inbox** that `MainActivity`
  posts to and `AppRoot` drains in one `LaunchedEffect`. `DeepLink.parse`
  reads DEEP_LINKS.md's shapes, `eardrama://` and its
  `https://eardrama.org` twin alike: `series/{key}`, `episode/{id}`,
  `search?q=`, `library`, and `/?room=` (§4.13); anything else opens nothing. Both manifest
  filters stay off until the store records and Play's fingerprint exist.
  The one filter on is `eardrama://oauth/apple`, Sign in with Apple's
  return, which `MainActivity` hands to the account (§4.11) before the
  inbox and which opens no screen.
- **§3.5 A push never stacks a duplicate** (`navigateTo`,
  `navigation/BackStack.kt`; every push in `AppRoot`, the inbox's
  included). A route already on the tab's stack is popped back to
  (popUpTo, singleTop when it is the top): Detail's series link from a
  series page returns to that page, and the player's Open episode from a
  transcript returns to its Detail. A transcript is Detail read, not a
  level of §1.4, and one opened over another replaces it, so a stack
  ends in at most one.

## §4 Surfaces

- **§4.1 Home** (Decision 075; the web's §4.2 holds the shared sections
  and data rules) is a `LazyColumn`, the top bar's action Surprise
  (§4.14). Top to bottom: **On the air** (an `ElevatedCard` on the board:
  tonight's slot on now, else the first genre station with a playable
  slot, as a `GrammarRow`, then **Listen live**, a filled `Button` in
  Decision 105 (owner 2026-12-26): On the air, **Resume** (`HomeResumeRow`: one card on a phone, two from 700 dp and on a TV (376 by 142 dp, gap 16), History at the heading's right, the focus ring around the whole card), the dial, Start a show (lengths among its chips). The D-pad starts on the first Resume card, else Listen live. A held press offers Open episode and Remove from History. On a TV the On the air picture is never taller than 208 dp (label art and portraits too), Home does not scroll while the focused item is already whole, and the Player opens with the D-pad on Pause. On a window under 480 dp tall (a phone sideways) the picture is held to the same 208 dp and the words stand beside it (`ItemLead.hero`), so the name and Listen live are on the first screen.
  *Replaced* (2026-12-26): Resume above On the air, a Continue list, a By length row.
  ink, and **All stations**, an `OutlinedButton` pushing `Route.Radio`;
  absent when nothing is on); **Resume** first of all (H4, walk WK-10: a card, the most recently heard episode
  that is started and not finished, with the show and the time left, one tap to continue where it stopped; absent when
  nothing is in progress; `HomeResume`), and Continue then lists the others; **Continue** (only with history); no doors
  (Decision 089, 2026-11-25);
  **Start a show** (`FilterChip`s, "Most downloaded" then each published
  genre, over a `LazyRow` of 220 dp tiles with a Play `IconButton`);
  **By length** (Under 15 min, About 30 min, An hour, from `byLength`;
  absent while unpublished); **Record a play** (Today's scene, below,
  then Open parts); **This day in radio**; **Most heard voices**; **Made
  here**. Each section has its own loading, error (Try again) and offline
  state; a section whose rule yields nothing is not drawn.
  - **Today's scene** (Decision 079, owner 2026-11-15; WEB-DESIGN §4.2 item 7
    is the shared rule; port brief `docs/research/design/R2-design-review.md`
    §6): `todaysScene(rows, date)` in `plays/`, the `todaysPlay` hash over
    the scene pool (two voices and at most 20 min; else 2-3 voices and at
    most 30; else every play), golden `catalog/tests/golden/todays_play.json`
    `scene`. One card on the drama board: the kicker "Today's scene", the
    title, an event line (author · N voices · About M min) opening the play
    page; the opening as a page on the print ground (the first four
    speeches, each its role name in `labelMedium` over its said words, three
    lines at most, a 3 dp rule in the part's hue; `openingOf`, else the index
    row's `opening`); then one `Row` that never wraps: **Try a line**
    (filled `Button` in ink, `Mic`: the reader's Record path for the
    answering voice, the second speaker of the opening, else the second
    part, opening the studio on that part's first line with its cue
    underlined), **Hear it** (`OutlinedButton`: the opening read live by the
    play's one cast in device voices through `TextToSpeech`, lighting the
    speech being read; it becomes Stop, pauses the player first, stops when
    the screen leaves, keeps nothing; absent with no voice) and **Read**.
    Record a play moves up between Start a show and By length. Not on a TV.
  - **Made here, leading** (Decision 079; WEB-DESIGN §4.2 item 7a): while
    there are one to five finished ear dramas, Made here is drawn directly
    above Start a show instead of last; at six or more it returns to the
    end.
  - *Replaced* (2026-11-15, Decision 079): "**Record a play** (Today's play,
    `todaysPlay` in `plays/`, as `PlayHeadBoard` with Record this and
    Parts, ...) drawn after By length".
  - *Pending port* (2026-11-15 design review, `docs/research/design/R2-design-review.md`
    §6; WEB-DESIGN §4.2 items 1, 2 and 7, §4.15): the top app bar title on Home
    is **Ear Drama** (built 2026-11-15; the Home tab keeps its label); On the air's kicker reads "On the air · {source}" after
    an ink dot (Today's scene and the move are built, above, Decision 079),
    and the rest of this note: `todaysScene` (the
    `todaysPlay` hash over two voices and at most 20 min, else 2-3 voices and
    at most 30), the title block on the drama board, the first four speeches
    as a page (role name over said words, three lines at most, a rule in the
    part's hue), then **Try a line** (filled `Button`, `Mic`: the studio on
    the answering voice's first line), **Hear it** (the opening read live by
    the cast's device voices, never kept) and **Read**. Record's second block
    is the same card. Play tiles show the index row's `opening` as a page in
    the window when it is present. Not on a TV.
  - *Replaced* (2026-11-14): "a `LazyColumn` of shelves ... Continue
    listening, then Following ..., then the published shelves in order".
- **§4.1h Home kept, and the radio as a download** (H10, docs/audit/2026-12/H10-NOTES.md, binding; owner round 4: *"TV < 2 s"*; Decision 071, the 5.2.3 reply). Home draws from disk before it fetches: `HomeSnapshot` (shelves, hero height) and the kept `tonight.json` / `stations.json` (`ApiClient.keptTonight`, `keptStations`), each stamped and **not drawn once three days old** (`HomeFreshness`); the fetch replaces them behind and the clock still decides what is on now. Resume and Continue start at the saved position (`startPositionFor`: 10 s to 95%). The day's rows come from the on-device catalog and are not kept. **Radio download** (phone and tablet only; never on Home, never on a TV): a `RadioDownloadButton` (the Download icon) on Tonight's header and each station row; pressing it asks "N episodes, about X. Wi-Fi only." (or "Not enough space: N free.") before anything starts; only `clean` slots that have not ended are saved, as ordinary Downloads rows, so playback, Remove and the Wi-Fi switch are the Downloads place's; the control is absent when nothing is left to save. A saved slot carries `radioUntilMs`, the evening's end plus 12 hours, and is removed silently at launch (`expireRadio`) unless the person also downloaded that episode on its own. **TV**: focus lands on Resume's Play, else Listen live, else the first Continue row; offline, Home draws from the kept files under the app-wide "You are offline."; no radio download.
- **§4.1r Home reads as one thing** (Decision 081, owner 2026-11-19: *"the home screen ... still reads like a long list of items that feel unrelated ... The goal is to have the home view feel more cohesive and inviting from the moment that you open the app."*; rulings: "Home: all of R3a §4.1", "label art C on every platform"). Binding over §4.1 wherever they differ; the shared
  rules are WEB-DESIGN §4.2r 1-8 (one lead object, the dial of genre stations under it, no
  doors, one art system and one window size in every rail, a show at most once per Home, two inks
  per screen, rhythm L S M L M S, framing from data only). Android's idiom: the hero is the On the air board
  at full width, its window at tier L, **Listen live** a filled ink button; the dial is a `LazyRow`
  of S-tier labels. On Google TV
  the hero and the dial follow tvOS-DESIGN §4.1r (focus does the work; the label never adds focus
  chrome a picture would not). Built in Round 3 V6.
- **First screen and portraits** (device pass, 2026-12-25; WEB-DESIGN §4.2r and §6.4g rule 2 are the shared text).
  On a phone Home's hero window is `ItemLead.heroSide` square (`PictureWindow`, face crop; the label shrinks whole), and
  `ItemHeadBoard` draws an upright portrait with a face as a square the board's width. These replace "a picture at its
  own shape, never cropped" for those two cases only.
- **§4.2 Browse is Search's body** (Decision 092, 2026-11-28; was a tab). With the field empty, Search is the page below,
  unchanged, under its field and scope bar (`BrowseShows`); with words in the field it is §4.5's results narrowed by the same
  filter chips (`SearchFilterRow`, one row for both), each facet counted over the query's matches with the other facets applied
  (`SearchNarrowing.counts`). *Replaced*: "**§4.2 Browse** (was Series) lists radio series" as a page of its own, with its own
  "Browse" top bar. The rest of this entry describes the empty-field page.
  *Amended* (H4, December 2026 audit F3, F4, F5, F8, F14): the row is **one filter bar with a state** (`SearchFilterRow`; its rules are
  `SearchFilterBar`, pure and tested). Left to right: **Clear** while any filter is set (Sort is an order and never counts as
  one, and Clear leaves it); each set value as a removable `InputChip` ("Remove {value}"); a menu chip each for **Genre**,
  **Decade**, **Network** and **Sort**, showing its value when set and its name when not; then the **Has a script** toggle.
  A menu lists only the choices that leave results, each with its count ("Drama (1,204)"), the chosen one kept; the first
  entry ("All genres") unsets it. Browse's counts are `genreCounts` and `decadeCounts` (`CatalogDatabase`, the same
  `facetClause` as the list); a typed search's are `SearchNarrowing.counts`, still over the first 10,000 matches, a
  documented limit. A TV walks the bar by D-pad (every chip wears `tvFocusMark`, ring before click); the A to Z letter jump
  is its own row. An empty result says why ("No matches for “fog” with these filters.") and offers **Clear filters**.
- **§4.2 Browse** (was Series) lists radio series; the plays moved to
  Record (§4.9a, Decision 075), so the Kind chip and every clause below
  about plays in Browse are replaced. A Kind chip (Any kind, Series, Plays) and a "Has a script"
  chip lead its row of `FilterChip`s (when any filter is on, **Clear** leads the row and the set chips stand next
  to it, so none is off screen; "Has a script" and the show or single-recording switch are part of the query, so
  the list, its counts and every facet agree: `BrowseFilter.seriesKeys`, `showLine`); a play carries no genre, decade, or
  network, so setting one narrows to series, and "Has a script" keeps the
  rows whose record carries a usable script: the plays, and the series
  with an episode whose `script` is set (contract §3.1). A play row
  is its title, then author and part count, and opens the play's page.
  Below the chips, a paged list
  of series (200 at a time), each one line of years and count: the sort
  and the network as dropdown chips (a `DropdownMenu`), then the decades,
  then the genres. The sort is the web's four, "Most downloaded" (the default,
  filled once another is chosen), "A to Z", "Most episodes", and "Oldest
  first" (`SeriesSort`, undated last). Sort is Most downloaded (the default), A to Z, Most episodes, and Oldest first. Most downloaded is the published `downloads` (contract §3.3): counted series first, most downloaded first, then every row without a count by `sortName`. A play has no count, so under Popular it sorts after every counted series; a catalog published before the field has no counts, so Popular is A to Z. Plays follow
  the series under every order. The
  networks are those `series.networks` names, each with the series it
  would list ("CBS (2,781)"), most first, at most 40, after "All
  networks". The decades come from the series' own dates
  (`seriesDecades`). Every facet is counted against the others'
  selection through the one clause the list uses (`facetClause`), so no
  choice offered yields zero rows (web §4.3, §10.5).
- **§4.3g Item pages wear Home's hero** (Decision 081, Round 3 V7; owner, 2026-11-19: *"We need to continue making the app more visually appealing, both from the home screen perspective ... and the individual item perspective."* Shared rules: WEB-DESIGN §6.4g 1-7). `ItemHeadBoard`
  heads the series, episode, person, play and ear drama pages: the window at tier L across the board's top on a phone and 320 dp
  beside the words from 560 dp (a tablet, a TV), a picture at its own shape through `ItemLead.window` (wide a plate, upright
  beside the words), never cropped, graded; the label (round for a person) otherwise; an episode's head is its dated label with its
  year at full ink on the show's strip and the show's picture a row under the actions; the copies are one collapsed
  **Recordings** row; `series.gallery` is a `LazyRow` of whole pictures, ungraded, drawn only from two evidenced ones.
  **TV: focus does the work.** The head and its buttons are one list item wrapped in `revealWhole()`, so a D-pad move to a button
  asks the list to reveal the whole board, never only the button (Google TV Home scrolled the hero's top off screen, 2026-11-19);
  Home's hero draws its photo through the same window, at its own shape, where a wide photo had sat small inside a square window.
  V8 (2026-11-20): this holds on the episode page too (its Play row had been a separate item, and Play's first focus scrolled the
  board's top under the bar), and on a TV a wide plate is at most 30% of the screen's height (`ItemLead.window(plateMax)`), so the
  name and the buttons stay on the first screen (Lux Radio Theater's 2:1 hero had filled it).
  A plate so capped (under 70% of the board's width, `ItemLead.cappedPlate`) stands left of the words, as an upright picture
  does, never alone at the top with an empty band beside it (V8 follow-up, 2026-11-20).
- **§4.3 A series page** shows years and count, then **Play** (the ink button: the first episode shown), Follow (Following
  once followed, a tonal button; December audit F15), then its broadcast seasons as
  `FilterChip`s, a segmented scope and never a push, the oldest selected
  first; the episodes of that season run oldest first. Follow writes the
  store sync carries (`UserStore.setFollowing`, §2.3); an unfollow is a
  marker. Share is the top bar's action (§4.12). **Links and the player** (December 2026 audit, G4, G19, G8, G7): a deep link closes Now Playing and the room sheet first, and a series, episode or person link opens in Home's stack, never the tab that was showing. Android Auto's "play X" with a name the catalog lacks plays nothing and the car says so; with no name it resumes. The first playback on Android 13+ asks for the notification permission once (`NotificationAsk`, the system's own dialog); denied, playback and the session controls still work. `/browse` is claimed beside `/search`, on Apple's AASA too. The top bar's Download
  action (as Detail's download control, on a TV too) opens a menu: Download all
  episodes, Download this season (the selected chip's, when there is
  more than one season), and Remove downloads once any of the series is
  on the device. A download asks first in an `AlertDialog` naming the
  count and about how much space it takes, from each copy's bitrate and
  length ("Download 52 episodes?", "About 640 MB."); an item whose
  episodes are all downloaded or downloading is disabled; removing a
  series' downloads asks first (iOS-DESIGN §4.3, R17). Only a clean episode (rights `clean`, Decision 071 as amended 2026-12-01) can be downloaded, as on Apple: an unclaimed one has no Download control and no caption, a series or season with no clean episode has no Download item, and a run counts and sizes only the clean ones (`DownloadRights`; earlier downloads stay listed). When the run's estimate is larger than the room left the dialog says "Not enough space: N free." with only Cancel. A failed row names its cause ("Not enough space", "Not available", "Connection lost") with a Try Again icon beside Remove, and the foot offers Try Again for all; the worker retries a dropped connection three times with exponential backoff, resuming the partial with `Range`.
- **§4.3h A run opens its episodes** (bible B25; WEB-DESIGN §6.4d3 is the shared rule). A Broadcast
  history row with broadcasts is a clickable row (ripple, 48 dp, `tvFocusMark` on a TV, TalkBack
  "Show these episodes"), the count in `bodySmall` under the words, the strong weight while it is the
  narrowing. The season chips and the season's rows give way to a heading with the row's words, the
  count, and **All episodes** (a text button), then that run's rows; the list scrolls to the heading,
  and on a TV focus moves to the first row, on the way in and on All episodes. All episodes returns to the season that was showing. The
  choice is `rememberSaveable`, so it survives an episode and back. Back is not intercepted.
- **§4.4 Episode detail**, the web's order (web §4.5): the series as a
  link, the title as a heading, the date (A full date on the episode page carries its weekday.), one facts line ("Undated" when
  there is no date, then network, sponsor, length: `detailFacts`), Play
  (or "Resume at" the saved position), the download control, "Start an
  ear drama" when the episode's `script` names a bundled script
  (Decision 068; never on a TV), "Automatic transcript" when the gate
  passed, Cast and credits (each a row that opens its person, §4.15), Versions (or the
  one copy's notes), and the rights line. A part with no data is absent;
  the sponsor shows only where the catalog carries the contract's
  `sponsor` column (probed, as Apple does; the pipeline computes it). Share is the top bar's action
  (§4.12).
- **§4.4c A broadcast was a night** (bible B12; WEB-DESIGN §6.4d2; phone and TV). The facts line is date,
  hour, network, sponsor or "Sustaining", length (`episodeFacts`), and the hour always says **ET**.
  Audition and Rehearsal join each copy's labels (Versions, or the one copy's notes). Broadcast history
  is a list item after About on the series page that expands like Recordings, closed, absent when
  empty, each run's years in their own column; on a TV each run takes focus, marked (2026-12-25). Now Playing's line reads date, hour, network, sponsor or Sustaining.
- **§4.5b Search lists the shows first** (H3, I100, I033; the web's rule, merged 2026-12-20). With words in the field the series
  matches split by `isShow` (five episodes or more, `SHOW_MIN`): **Series** holds the shows, then **Single recordings** holds the rest,
  three rows under a show and eight when no show matched, then **People**: eight rows, each section behind a "Show more" that adds
  30. People are every name the words begin, not the first eight; the Voices scope searches every person, not the 300 most heard.
  `partitionShows`, `singlesFirst` and `SHOW_MORE_STEP` hold the rule (`GrammarTest`).
- **§4.5a Search's filters** (Decision 092). The `DockedSearchBar` is always drawn, then the scope bar (Shows | Voices | Ear
  dramas; a TV's is Shows | Plays, §9.2b), then the filter chips. Typed, Series narrow by the series' genre, network, decade (its
  run overlaps it, as Browse) and script, in the Sort's order; episodes by their series' genre, network and script and by their
  own air date's decade (`SearchNarrowing`, a pure function with `SearchFiltersTest`, mirroring Apple's). People, Plays,
  Characters, Lines, Your scripts and Add a script leave while any filter is set and return when it is cleared; a filtered search
  with nothing left offers "Clear filters". With words in the field the Voices and Ear dramas scopes keep the names and titles
  the words begin. Typing on a TV leaves the Plays scope for Shows. The address is `search?q=&genre=&decade=&network=&script=1&sort=`
  (`DeepLink`, `InboxRequest.Search`); a series page's genre opens Search with that genre set. Android Auto keeps its car tabs.
- **§4.5 Search** is a `DockedSearchBar` ("Titles, series, people"),
  debounced, with Clear, series first, then People (§4.15), then plays (title and author,
  word-prefix; *replaced* 2026-11-26 by B31 §3.3, WEB-DESIGN §4.6's plays rule, `PlaySearchSections`: **Plays**, word
  prefix on the title and author; **Characters**, a role's printed name from the library's `characters.json`, each row the
  play with "Role · N lines · author", most lines first; **Lines**, the plays with one speech line holding every word of three
  letters or more from the `search/lines/` shards intersected at the line, rarest word first (`search/said/` when a library has
  no line shards), those lines then checked in the script, only the exact phrase's lines when any holds it; scripts read once
  and not kept, a batch within about 1.6 MB a press, **More lines (N plays)** for the next; each row the play's window,
  "Role · author" and the line in italic, verbatim, opening the reader at that line. The search runs from the page
  (`PlaySearchModel.run`, keyed on the query in a `LaunchedEffect`), never from a section that composes: Apple's sections each
  restarted it and the first results never showed. One letter keeps the title and author prefix. Not on a TV), then "Aired {date}" when the query names an air date
  (`DateQuery`, contract §3.4), then episodes, then **Automatic
  transcript** (`Transcript.LABEL`): each row the episode row with the
  line where the words are said as an italic second supporting line,
  verbatim (`Transcript.snippet`), read from the transcript's own URL.
- **§4.6 Library** (direction B, owner 2026-11-23: "Most people we exclusively use this app for listening, so
  let's do option B to make it easier for them to use the app that way.") is a two-way `SingleChoiceSegmentedButtonRow`,
  **Listening** | **Making**, over one `LazyColumn`, and the foot. Listening is the default for a new person; the last
  side is remembered per device (`ed.library.side` in the `ed.library` prefs). A TV has no Making side and no control.
  *Replaced* (2026-11-23): "every section keeps its header and caption", and the separate Continue, Queue and
  Following sections. **An empty section is absent: no header, no caption.** A side with nothing at all shows one
  sentence and one button (Listening: "Nothing played yet." with Browse; Making: "No ear dramas yet." with Record a
  play, which selects the Record tab).
  - **Listening**: **Up next** merges the episodes started (with "position of length") and then the queue in the
    person's order (a queued row swipes away and long-presses for Move up, Move down, Remove: `QueueRow`); an episode
    in both shows once. Five rows, then "All N" opens `Route.LibraryList("upnext")`, the whole list. **Shows you
    follow** is the shelf of the grammar's show tiles (`ShowShelf`, newest follow first; a long press offers Unfollow,
    which asks; a follow the open catalog does not serve is kept for sync and not listed). **History** is one line with
    its count, opening `Route.LibraryList("history")`. **History lists every episode you have played, newest first, with no limit** (owner 2026-12-26, Decision 104), read 50 at a time: a half-heard row draws its progress line and the time left, a finished one says **Played**; a press plays, and the long press has Open episode. *Replaced*: History listed finished episodes only, to 100. There a row swipes away or long-presses for **Remove from History**, with Undo, and the list ends with **Clear history**, which asks first, says whether the clearing reaches the account's other devices, and removes every played episode and saved place (never the queue, follows, or downloads; each removal is a marker that syncs). **Downloads** is one line with the count and storage held,
    opening `Route.Downloads`; the section is absent when there are none. **The Downloads place** (H5, December 2026 audit I034, I039, I040; `DownloadsScreen`), top to bottom: a storage bar (Ear Drama's downloads, everything else used, the rest free, from `StatFs`) over "N used by Ear Drama · N free"; **Wi-Fi only**, a switch, on by default (the worker asks `NetworkType.UNMETERED`; off, `CONNECTED`; `networkTypeFor`; turning it off or on restarts what is waiting under the new rule); the queue as one run (`DownloadRunState`: "3 of 12", "3 of 12 · 2 failed" or "Paused · 3 of 12", the bytes when every size is known, one progress bar, then **Pause** or **Resume** for the whole run, **Try again** for the failed, **Cancel**, which asks first); each unfinished row (a progress ring while downloading, "Waiting" or "Waiting for Wi-Fi", "Paused", or the failure's cause with a Try again icon); then **Downloaded**, newest first, each with its size, a Remove icon that removes at once and offers an **Undo** snackbar ("Removed"); **Remove all (N)** at the foot asks first ("Remove N downloads?"). Empty: "No downloads." and one button, **Find episodes**, which opens Search. A row's TalkBack state reads "Downloaded, 41 MB", "Downloading, 40 percent", "Waiting", "Paused" or "Failed, Connection lost". A run is every download asked for since nothing was on its way, plus anything unfinished or failed; Pause keeps the partial files and Resume carries on with `Range`; asking for a download while paused resumes. While a run is on its way and the notification permission is granted, one ongoing notification ("Downloads", the run's line, a progress bar, **Cancel**) shows (`DownloadRunNotifier`); without the permission, or on a TV, downloads run the same and nothing shows. **TV** is read-only: the storage line, the run's line and a rail of cards (title, series, state or size) that open the episode on a press; no Wi-Fi switch, no Remove, no Pause.
  - **Making** (not on a TV): **Waiting on you** (shared productions someone else directs with a speaking part open, as
    Home's Open parts), **Productions** grouped by play (`LibraryModel.groups`: one row per play, "9 productions ·
    newest finished", opening `Route.PlayProductions(scriptId)`; a play with one production is that production's row,
    with its Delete that asks first), **Classes** one line per class opening its class page, then **On this device**
    (§4.18 item 11; absent when the device holds nothing). There is no Marks row (A42). Make a class left Library: it is a button in Record's bar, drawn signed out
    too, where it opens the sign-in headed "Classes need an account." (December 2026 audit, A10). The account's
    "Join a class" is retired (2026-12-18, as on the web): it gave a roster row and no seat. A student joins with the
    class code under Record's Join with a code (§4.19).
  - **The foot**, under either side, headed "Account and preferences", in this order: **Account** (§4.11),
    **Voices** (a disclosure row whose state reads "Kokoro · 1.0x"; tapping opens the full controls in place, no Settings
    screen; Better voices opens it and scrolls to it), **Listen together**, **Export my data**, and **About Ear Drama**
    (a disclosure row that opens the site pages, §4.11a). A TV's foot is Account, Show a reading and About.
  The four states: loading and the retry message are `LoadableContent`'s; offline is the app-wide "You are offline."
  line; empty is the absent section above. `LibraryModelTest` pins the side default, the Up next merge and the
  grouping.
- **§4.6b Better voices at first use (never at launch, I017, 2026-12-20)** (Decision 090; owner, 2026-11-26: *"Can we also ensure that the app download remains small, but that we start working on a onboarding for the app that allows for people to download the better quality voices for their chosen device?"*; PLAYS-DESIGN §2.8 rule 13 is
  binding and quoted: *"One step, skippable, never forced. A platform sheet over the app (never a page,
  a flow, or slides) headed Better voices"*). A Material 3 `ModalBottomSheet` over the root: "Better
  voices" in the title type, the fact line, the same Kokoro control Library's Voices section draws
  (its Download with the size it states, progress and Cancel, Play's own
  confirmation when it asks, The download failed. and Try again), then **Not now** (`TextButton`;
  **Done** once ready). A swipe down or Back is a skip. Offered only while `BetterVoicesOffered`
  holds and nothing is downloading (`VoicesOffer`, the record `ed.voicesStep` in the app's
  preferences): at launch once the first destination is drawn, and once more when the reader, a cast
  sheet or the recorder first opens. Free space is `StatFs(filesDir).availableBytes`; under the size
  plus 20% Download is disabled with "Not enough space: N MB free." When no installed English voice
  reports quality 400 or more, one line "Better system voices are added in Settings." with **Open
  Settings** (`com.android.settings.TTS_SETTINGS`, falling back to the system Settings when no
  activity answers). Never on a TV. The `appname_skip_onboard` extra keeps it away;
  `appname_voices_step` (DEBUG) shows it without reading or writing the record.
- **§4.7 The transcript is a route** (`ui/screens/TranscriptScreen.kt`):
  the episode title, then plain selectable text in `bodyMedium`, a
  sentence a line, at most 680 dp wide, fetched from archive.org when
  opened.
- **§4.7a The words follow the voice** (B19). WEB-DESIGN §4.5a. In the route each cue is a row in a `LazyColumn`; the
  lit row takes `surfaceContainerHighest` and a `primary` bar; a drag stops the following and **Back to the line** stands
  at the foot; a tap plays from there through the `PlaybackEngine`. On a TV the rows are paragraphs of four lines, each a
  D-pad stop with the focus ring; Up or Down stops the following; Select plays from the paragraph's start. **Captions**
  is an icon toggle in the TV player's options row (the one sixth slot, over §5.3's five, and only when there are times), off by default and remembered: the line said and the next, under the
  picture. With no times, §4.7's plain text and no Captions.
- **§4.8 Episode rows carry two targets**: the row opens Detail ("Open
  episode") and the trailing button plays ("Play" and the title).
- **§4.9 Ear dramas** (`docs/PLAYS-DESIGN.md` binds what it does;
  `ui/screens/PlaysScreens.kt`, `StudioUi.kt`, `plays/`). Record
  is their tab (§4.9a, Decision 075); a play is also a row in Search, and
  a person's productions lead Record and stay in Library's Ear dramas
  (§4.6). *Replaced* (2026-11-14): "No tab of their own (Decision 068)". A play stands
  on the drama board (`PLAY_BOARD`, `board.drama`; the genre is never
  named on screen), in Browse's tiles and Search's and Surprise's rows
  as well as its own page (D3-6). The play's page (`playPage`) is
  `PlayHeadBoard`, the head board with the kicker "Radio play" or "Stage
  play", the name, the author (with born and died years when the record
  has them) as the credits, the year when it has one, "N parts" and "N
  lines", nothing invented, and the cast fingerprint in the mark slot
  (`CastFingerprint`: one bar, a segment per speaking part by its share
  of the lines, largest first, 1 px apart, in the board's one onBoard
  color); then "Record this" (was "Start an ear drama", Decision 075,
  and before that "Cast this play"; ink, the
  primary action), the parts as `PartCard`s in a grid (`PartGrid`: two
  across, three from 840 dp; a face, the name in the display face, "N
  lines", the 24-bar `PresenceStrip` in the part's hue), then the rights
  line (the evidence claims verbatim, each linked to its source, then
  the source by name). The cast sheet is the same head board (kicker
  "Ear drama"), Listen through and the share and invite verbs, then the
  same part cards with their state as the who line ("You · 5 of 76",
  "Pat · recorded", "Open", "Left silent") and the verbs in the card
  (Decision 067, batch 0b): every open part shows Take part (an
  `AlertDialog` with an optional name) while no part records, in any
  order; the part `Relay.next` suggests (the first open one) gets the
  ink button, the others the blue outlined one (`wayColors()`). Also
  Leave silent (any open sound or directions part), Record (ink), and
  Open part; the part recording is outlined in ink; then Discard unused
  takes and Delete production. (*Replaced* 2026-12-18, §4.16a items 1 and 12: buttons that vanish while
  a part records, Open part, Discard unused takes, Delete production. Every open part keeps Take part;
  a held part has Record and Put down; a done part has Record again.) Listen runs at any
  time: a finished-or-complete play plays the mix; otherwise
  `Relay.listenPlan` runs live, each take from its file and each
  speech line without one read by `TextToSpeech.speak` on a local voice
  only (never `synthesizeToFile`, never stored), with the speaker and
  words on screen and "Device voice" on those lines, and a Stop; a live
  listen writes nothing and never marks the play listened through.
  Export shows whenever the play is complete, rendering the mix if it
  is missing or stale, with no caption (*Replaced* 2026-12-18, §4.16a item 7: a Recorded play leads with Play,
  Share and Save a copy). Recording needs no account
  (Decision 079; *replaced* 2026-11-15: "signed out, the Start recording
  step shows "Recording needs an account." and the Library account row's
  sign-in sheet instead of the button"), and no account line stands
  beside the record control (F11). Signed out, beginning a
  production while another on this device counts shows "A second
  ear drama needs an account." and its two ways on in the sign-in sheet
  instead of the studio (§4.16a item 9; a class's work never counts). Recording asks for the microphone at Start recording,
  then the microphone check once a process (§4.16a items 5 and 6; *Replaced* 2026-12-18: "checks the route
  (headphones, or a refusal line with "Record without headphones", which turns on echo cancellation
  and marks the takes `aec`), counts five seconds of room tone"), then opens the recorder in
  direction D (R11f): the cue card (labeled "Device voice" when the
  device reads it), your line on your part's board in `displaySmall`,
  the lines around it dim, the takes, one 80 dp round control,
  Run-up, Hear it read, the device voice's speed, and Done with this
  part. Space or the headset key records, stops or pauses, Enter keeps
  (a Step review), and the arrows move by line. Takes are 24-bit WAV (not FLAC:
  MediaMuxer has no FLAC container), the mix is AAC in `mix.m4a`, and
  a Recorded play offers Share and Save a copy (§4.16a items 7 and 8; it read Export). A device
  voice's PCM is tagged `synthetic`; every writer (`TakeAudio.write`,
  the mix renderer, an upload) refuses it, and a listen plan's voice
  entries hold text only (`StandInNeverStoredTest`).
- **D3-8 Stations, Surprise, People, a person** (D3-8, 2026-10-30) Stations, Surprise, Search's people and a person's page follow WEB-DESIGN §6.4f in this platform's idiom: `GrammarRow` gained `badge` ("Now" in the play color), `trailing` (Listen live) and `opens = false` (a row that only states); Surprise's picks are `HeadBoard`s (the play's is `PlayHeadBoard`); `PersonListItem` is a round-window row; `PersonScreen` is a head board, a `LazyRow` of `ShowTile`s, then the rows. `PersonShows` (data/GrammarRules.kt) holds the per-show years rule.
- **§4.10 Stations** (was Radio) opens with the stations row, the web's
  §4.9 as the list's first items (`stationRows`): Tonight in 19xx first,
  then each genre station from `stations.json` (`ApiClient.stations()`,
  `radio/Stations.kt`), one `ListItem` each with the station's name
  (`titleMedium`), what is on now (series, then title), and a trailing
  "Listen live" (the ink play button; "Listening live" outlined in ink
  while on, which pauses). Tonight's row carries "Starts at" / "Ended at"
  outside the evening, so the evening's header no longer does. Before the
  evening Tonight's row scrolls to the schedule, with a down chevron where
  the play mark sits. A genre station whose slot on now has no recording
  reads "Next at 1:30 PM" and the show, or "Off the air". A genre
  station tunes in through the same `LiveRadio` with the next twelve
  hours' slots, resolved in the open catalog on tap. On a TV the first
  Listen live takes focus on entry. Then Tonight in 19xx (`RadioScreen`,
  `ui/screens/RadioScreen.kt`), the web's §4.9 in a `LazyColumn` of
  `ListItem`s: the evening `tonight.json` publishes for the device's own
  calendar date (`RadioClock.localDate`, never the UTC date), fetched
  through `ApiClient.tonight()` from the catalog's Release (contract §2,
  §8) and resolved against the open catalog (`RadioLoad`). A header of
  "Tonight in 1942" (`headlineSmall`, a heading), the evening's date, and
  the network and station; when the date offers other published years
  (Decision 067), a "Year 1947" text button opens a menu of them, and
  picking one loads that year's whole evening on tonight's clock (and ends
  listening live); then one row a slot. An evening shows whenever any of
  its programs survives. Each row leads with its
  local time (`bodySmall`, tabular) and the paper's Eastern time beneath
  it ("7:00 PM ET" alone where the two agree). The slot on the air says
  "Now", takes the `surfaceVariant` container and the ink edge (§6.1a), and is marked selected
  for TalkBack, repainted every 15 seconds from the file's instants. A
  surviving slot opens its episode ("Open episode") and has a trailing
  Play that plays it from its start (§4.8); a gap is muted, not
  clickable: `known_series` where the file sets it, then "Not surviving"
  (or "Not in the catalog" for a withheld slot or one the open catalog
  lacks), and its length. The newspaper's printed text is never drawn
  (Decision 067); the file no longer carries it. Before the evening Tonight's row says "Starts at",
  after it "Ended at"; during it, "Listen live" (`LiveRadio`,
  `radio/LiveListening.kt`) joins the slot on the air at the clock's
  offset through the one `PlaybackEngine`, with nothing queued behind
  it, and each later surviving slot starts at its own time. A pause (by
  the person, the notification, a headset, or audio focus), another
  episode, the sleep timer, a stop, or the last slot's end stops it, and
  nothing autoplays after the evening (R14). While live the button reads
  "Listening live"; pressing it pauses. No file, or no evening for
  today, is the `EmptyMessage` "No evening is published for today."; an
  unreachable file is "Tonight could not load." with Try again, or "You
  are offline." with Try again when the device has no network. The
  listing's credit is one caption link, "Schedule: {paper}, via
  {source}", opened in the browser (text only on a TV).
- **§4.11a The site pages** close Library: three `ListItem`s, "Credits",
  "Privacy", "Take-down requests", each opened in a Custom Tab
  (`SiteLinks.CREDITS`, `PRIVACY`, `TAKEDOWN`). An empty Library keeps
  them in the foot (§4.6, §7.1a). A TV shows the address as supporting text
  and opens nothing.
- **§4.11 The account is Library's first row** (`ui/AccountRow.kt`).
  Android has no Settings screen and gets none for this: an account is a
  rare job, and Library is where the records it syncs already live
  (`learner-experience-design`: account pages for rare jobs). One
  `ListItem` with the account icon: signed out, "Sign in"; signed
  in, "Signed in with Google" (or Apple) over "Synced 5 minutes ago",
  "Syncing", or "Not synced yet", or the last error in the error color
  with the `error` haptic. A build whose ids are placeholders shows the
  row unclickable with "Sign-in is not set up in this build." and no
  error. The row opens a `ModalBottomSheet`: signed out, "Sign in to sync",
  the merge line ("What this device has played is kept and added to your
  account.", the web's and Apple's words, iOS-DESIGN §3.6d, 2026-12-21; a
  sheet opened at a moment says its reason instead), then two full-width
  `FilledTonalButton`s of one size, "Sign in with
  Google" (Credential Manager, a Google ID token with a raw nonce) and
  "Sign in with Apple" (Apple's web authorization in a Custom Tab, no
  scope, returning through `eardrama.org/auth/apple/` to
  `eardrama://oauth/apple`, DEEP_LINKS.md), each only when configured,
  then a failed attempt's line and **Try again** (`OutlinedButton`, the
  same provider once more);
  signed in, the sync line, the last error, Sync now, Sign out, and
  Delete account, which asks first in an `AlertDialog` ("Delete your
  account?") and, for an Apple account, goes back through Apple for the
  code the Worker revokes. Sign-in is never asked for at launch or by any
  other screen (Decision 057). A signed-in app syncs when it comes
  forward and when it leaves (`MainActivity.onStart`/`onStop`); signed
  out, nothing reaches the Worker.
- **§4.12 Share** is a Share icon in the top bar of Detail and a series
  page ("Share" and the title for TalkBack). It sends the https twin
  (`navigation/SiteLinks.kt`, DEEP_LINKS.md, as Apple's `SiteLinks`):
  `https://eardrama.org/episode/{id}` or `/series/{key}`, the id encoded
  exactly as the web's `encodeURIComponent`, through the system share
  sheet (`ACTION_SEND`, text), titled as the web titles it ("Sorry, Wrong
  Number (1943-05-25)", or "(undated)"). A TV has no share sheet to
  another person, so it draws no Share (§9.2).
- **§4.13 Listen together** (LOOP-PLAN M6, Decision 065, docs/WORKER.md
  "Listen Together rooms") is one `ModalBottomSheet`, opened from a
  Listen together icon (Groups) on the player sheet's row of speed,
  transcript, and sleep, and from a "Listen together" row in Library
  under the account row, so a code can be typed with nothing playing.
  Least chrome, no sign-in. Out of a room the sheet shows "Start a
  room" while an episode is loaded (the room carries the host's exact
  copy, the `archive_id` and file of the recording playing, Archive
  Watch Decision 143), then a "Room code" field and Join. In a room it
  shows the code in `displaySmall`, "n listening", then Share (the
  https link, phone only), Leave, and, for the host, End room. A guest
  hears the host: play, pause, seek, and speed follow through the one
  `PlaybackEngine`, and the player sheet's skip, seek, and speed are
  disabled for a guest (a code lets someone listen, never drive). Play and
  Pause stay the guest's own (Decision 067): pausing, from the sheet, the
  notification, or a headset, holds their sound while the room plays on;
  playing catches them up to where the host is now (`ListenTogether.hold`,
  reported by `PlaybackEngine.onGuestHold`); a held guest handed the room
  takes it from where the room is. When the host leaves
  or goes quiet, the member present longest becomes host and gets the
  controls. One plain line, never the error color, for "No room has
  that code.", "This room has ended.", "This room is full.", "Too many
  tries. Wait a minute.", or "Could not reach the room."; a build whose
  Worker URL is a placeholder shows "Listen together is not available in
  this build." and offers nothing else. The rules are the Worker's,
  ported, not re-derived: `together/RoomProtocol.kt` (pure, no imports)
  carries the code normalization, the clock estimate, drift correction
  by speed before seeking, the poll cadence, and handoff from
  `worker/src/room-protocol.js`, golden-checked against it
  (`android/scripts/room-golden.mjs`, `RoomProtocolTest`);
  `together/RoomsApi.kt` is the thin HTTP adapter on the one Ktor
  client; `together/ListenTogether.kt` runs the room. A link
  `https://eardrama.org/?room=CODE` (DEEP_LINKS.md) opens the sheet with
  the code filled in and joins only when Join is pressed (§5.1: nothing
  plays without a request). On a TV the Library row and the sheet are
  D-pad stops with the ring, the code field takes focus, and Share is
  absent.

- **§4.9b The voices on the cast sheet** (Decision 076 S2; PLAYS-DESIGN §2.8 is
  binding; owner 2026-11-14: *"The virtual voices who play the different parts should
  also be intuitive."*; WEB-DESIGN §4.10 for the shared words; port spec
  `docs/research/design/R2-voices-port-brief.md`). Built 2026-11-14 (PARITY 🚧). Every part no
  person holds shows an `AssistChip` with the voice's name (and a warning icon when its
  cast voice is gone and the auto-cast one reads), "Not read" for directions and sound.
  The chip opens a `ModalBottomSheet` picker: Speed and Pitch as − value + steppers,
  then "On this device": `TextToSpeech.getVoices()` filtered to English and
  `!isNetworkConnectionRequired` and without `KEY_FEATURE_NOT_INSTALLED`, sorted by
  `quality` (500 down to 100), then the person's locale, then name, leaving out the
  locale stand-in (`en-US-language`, feature `legacySetLanguageVoice`, the same speaker
  as `en-us-x-iog-local` on the Pixel 8a); a voice's label is what it sounds like and
  its accent (PLAYS-DESIGN §2.8 rule 12; *replaced* 2026-11-23: "its locale's display
  name, numbered in sort order when two share a locale ("English (United States) 2")",
  which the owner could not choose by): "Low, warm · US", from `VoiceLabels.SEED` for
  Google's voices, else measured once on the device (`VoiceTraitStore`, four numbers in
  `ed.voicetraits`, about 0.7 s a voice, the sound never kept), with "High quality"
  under it when the engine reports quality 400 or more. A chip drops the accent when
  every voice here shares it ("Low, warm") and ellipsizes at the end, so the words that
  tell voices apart lead. The sheet is full height on a phone
  (`skipPartiallyExpanded = true`). Recast all sits with the cast sheet's manage actions;
  on a TV the chips and picker are absent and the listen-through reads the cast. The
  reader's top bar has Voices (`RecordVoiceOver`: every part with its chip, Recast all)
  and its bottom bar Hear the cast / Stop (icon only below 600 dp), a one-line "Device
  voice · PART" above the bar while it reads. Voices are re-read when the engine is up
  and on every resume. Each row is a `RadioButton` row with a play
  `IconButton` that reads the part's first line. **Get more voices** sends
  `TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA` to the engine's installer. Android
  reports no voice gender, so auto-cast alternates by voice only. The cast is a
  `VoiceCast` in `plays/` read by `SystemStandInVoice`, the live listen-through and the
  reader's Hear the cast; kept in `SharedPreferences` (`ed.cast`), never synced.
  **Downloaded** (Kokoro, Decision 078, S6d; PLAYS-DESIGN §2.8 rule 10; built
  2026-11-15, PARITY 🚧): below "On this device" and Get more voices, the picker's
  "Downloaded" heading, then an `OutlinedButton` with the download icon, "Download voices
  (126 MB)" (the engine module and the model); while downloading a `LinearProgressIndicator`
  with "34 MB of 126 MB" and a
  Cancel `TextButton`; once here the 28 Kokoro voices as the same radio rows with play
  buttons ("Heart (Kokoro)", best grade first), a "Delete downloaded voices (107 MB)"
  `TextButton` (which asks first, with the size), and the attribution line in `labelMedium`. The model (`kokoro-v2-manifest.json`'s
  three files from the Release `kokoro-model`: the q8 model, since v1's q8f16 renders NaN on
  ONNX Runtime Android) is fetched by `kokoro/KokoroModelStore.kt`
  on the one Ktor client in the app's scope (leaving the sheet does not stop it), resumed
  with `Range`, checked by SHA-256, kept under `filesDir/kokoro/v2`. `kokoro/KokoroReader.kt`
  reads the play's `phonemes/<id>.json` through the library transport, renders on ONNX
  Runtime (`OrtKokoroRenderer`, CPU, in 100-symbol pieces with an arena that shrinks after every
  render) on one background thread, refuses NaN or silent
  renders, and marks every buffer synthetic; `KokoroLive` plays a line once through an
  `AudioTrack` (nothing at all when muted) for Hear the cast, the listen-through and the
  preview, and `plays/KokoroStandIn.kt` hands the recorder's cue path a `StandInAudio`.
  DEBUG only: `KokoroBenchActivity` (the S6a bench, `src/debug/`). **Download on demand** (owner 2026-11-15): ONNX Runtime and
  `OrtKokoroRenderer` are the on-demand Play Feature Delivery module `:kokoro`, never in the
  base install. Download voices first asks Play for the module (`kokoro/KokoroModule.kt`,
  `SplitInstallManager`), then fetches the model; the button's size and the one progress line
  count both. The states: "Waiting" (pending), the bytes (downloading), "Installing", Play's own
  sheet behind **Continue download** when it asks first, "The download failed." with Try again,
  and the voices once both are here. The base reaches the engine only through `KokoroEngines`
  (by reflection, `SplitCompat` in the Application); Delete removes the model and asks Play to
  uninstall the module. A build not from Play (a sideloaded APK, Fire TV) cannot install it and
  says the download failed. The bench and local runs use `bundletool build-apks --local-testing`.
  The whole group and the cue path sit behind `BuildConfig.KOKORO_VOICES` (on; the S6a gate
  passed on the Pixel 8a 2026-11-15, R2-kokoro-feasibility "S6a on the Pixel 8a").


- **§4.9a Record** (Decision 075; the web's §4.15 is the shared rule;
  not on a TV). The top bar carries **Join with a code** and **Make a class**
  (`TextButton`s; content description "Join with a code for a reading or a class")
  and, from 600 dp, **Add a script** with its words (`Icons.Outlined.Add`, §4.23). **Under 600 dp
  there is no lone plus** (2026-12-26: it did not say what it adds, and "Record" with three words
  does not fit a phone's bar): **Add a script** is the last row of **Your scripts**, a plus and
  words, so that section is always drawn there. Your scripts stands under
  Today's Scene, never above it (2026-12-27, docs/SCREENS.md). **Yours is two rows, then All N** (design review
  S10 and Part 2; WEB-DESIGN §4.15 item 1 is the shared rule): Your parts first and not counted,
  the two newest, then "All N" (N every row), which opens `Route.Yours`, headed
  Yours. A row of one's own says how far it got, "Mr. Roberts, 12 of 40 lines" (PLAYS-DESIGN
  §2.14 rule 2), and **delete is in the row's menu** (a More button; a destructive action never
  repeats as a button on every row). The same row stands in Library.
  **Join with a code** (Decision 106), and a `read` link with no code, open a
  `ModalBottomSheet` (`JoinSheet`, its content `JoinContent`): "Join", **A
  reading** "Read a play aloud with others. The code is six letters and
  numbers, from whoever started it.", **A class** "Open the parts you were
  given. The code is eight letters and numbers, from your teacher.", **Code**
  (a visible label, no placeholder, capitals, focused), and a full-width
  **Join**, disabled while blank or checking, with `imePadding` and scrolling
  so it clears the keyboard. Under 480 dp of height (a phone on its side) the
  field and Join stand side by side ahead of the words and the sheet has no
  drag handle. Refusals are one line under the field (the web's
  words, §4.15 item 0). **Classes** lists only the classes taught, absent
  with none; **Your parts** ("From your class") leads Yours when this device
  holds a class seat. *Replaced* 2026-12-26: a "Code or link" field first on
  Record. The tab's root is a `LazyColumn`: **Yours** (this device's
  productions and the shared ones not yet opened, each "n of m lines
  recorded", "Recorded" or "Shared" ("Finished" is retired, §4.16a item 7); a production with no take is never a
  row and is deleted when the studio closes without one and whenever the
  store loads, PLAYS-DESIGN §2.3 rule 3a; absent when empty), **Your
  scripts** (own scripts on this device, the last one changed first, each a
  `GrammarRow` with its cast window, the title, and "N parts · N lines", "N
  lines have no part" while it is being corrected, or "N of N lines cast";
  absent when empty), **Today's
  scene** (§4.1's card; *replaced* 2026-11-15: "Today's play
  (`PlayHeadBoard` with Record this and Parts)"), **Plays** (B31 §3.1, owner 2026-11-26: *"We need to research a FAR BETTER way of searching for and finding a play that you might like to perform/record. I'd love to see themes and collections for plays and different ways of finding plays to read or record."*
  WEB-DESIGN §4.15 item 3 is the shared rule, iOS-DESIGN §4.14 its Apple twin; `ui/screens/PlayFind.kt` over
  `plays/FindCore.kt`, held by `FindCoreTest` to js/find.test.js's fixture). The root is a `Column`: a **`DockedSearchBar`**
  always drawn above the page ("Titles, authors, characters, lines"); two letters or more replace the page under it with the
  search's play sections (§4.5) and hide Yours, Today's scene and Made here. Otherwise the lazy grid: Yours, Your scripts,
  Today's scene, **Plays** under **the facets** as one sideways row of `FilterChip`s with `DropdownMenu`s whose values carry
  their counts against the other picks (a value with none is not offered unless chosen; "Any number", "Any length" first):
  **Voices**, **Length**, **Form**, **Era** (the index's `facets`, never computed here: 1-2, 3-4, 5-6, 7-10, 11+; Up to 10 min,
  10-20, 20-40, 40-90, Longer; the forms with Not named; the seven eras with Undated), "Sort: Fewest voices" (Fewest voices,
  Shortest, A to Z), then **Filters**, a `ModalBottomSheet` (a section per facet adding How the lines are shared, Subject,
  Literature of the original and One act, each value a row with its count and a check; Clear filters, and "Show N plays" counted
  live); Clear leads the row when anything is chosen. With nothing chosen, **the ways in**: each a section whose heading is the
  rule that fills it, the count and **All** at its right (pushing `Route.PlayCollection` or `Route.PlayScenes`), a `LazyRow` of
  tiles or scene cards, from January to March **Published in {year}** (PLAYS-DESIGN §3), then the editor's collections (its credit under the heading; absent while the file is empty), **Scenes for
  two voices** (a scene card: the heading as printed and minutes, the play, the parts' names, on the play's board; it opens
  **that scene's production**, made on the first tap, as Record this opens a play's, and a Read icon button on its corner opens the
  reader at its line; *Replaced* 2026-11-26: "it opens the reader at its line"; the four rules of a scene's production (PLAYS-DESIGN §2.12, binding here): (1) its cast sheet lists only the parts with a line in the range, and its voices and minutes are the range's; (2) Done means every line of those parts in the range has a chosen take, never the whole play; (3) Listen Through, export, Read together and Share hold only the range, a cue outside it is out of the mix, and its title is the play's with the heading ("Adelphi, Scene II"); (4) a revision that moves either bound drops the range and says so ("The scene's lines changed. This production is the whole play now."). A production without a range is unchanged.), then `ten-minutes`, `two-voices`, `star-part`, `one-act` under the catalog's titles; a play appears once on
  the screen. Then **the grid** under the sort's name with its count. Each play a tile in the show tile's grammar on the form's
  board (else neutral): the window holds a picture of the play, else its label (§6.r); the name at most three lines; the cast
  fingerprint in the strip slot; "N voices · About M min"; Read on the window's corner. The four states: loading is the spinner under
  the Plays heading; a failed read "This did not load." with Try again (offline: "You are offline."); filters that match nothing
  "Nothing matches these filters." with Clear filters; a search with no hit "No plays match "q"." with Add a script. A library
  built before B31 has no facets or collections: Voices and Length only, no rails but the scenes'; a field the client does not
  understand never loses a row (`Lenient.kt`). Then **Made here**. Author lines use each author's `display` name. *Replaced*
  2026-11-26: "Plays under a row of `FilterChip`s with menus (Voices 1-2 / 3-5 / 6-10 / 11+; Length Under 30 min / 30-60 min /
  Over an hour ...; Kind Radio play / Stage play ...), each play a tile whose window draws its cast (one bar per speaking
  part ...)".

  **A play's page** (B31 §3.5, WEB-DESIGN §4.10): for a library play the head board is on the form's board (else neutral) with
  the play's window (a picture of the play, else its title page or author's portrait, else its label), the kicker "Stage play ·
  Comedy · One act" (each word only when the record says it), the author with their years ("Attributed to" when the record's
  author is the catalog's dubious one), "N voices", "About M min"; Record this and Read; the parts; then **Scenes for two
  voices** (not on a TV), **Same voices and length** (within one voice and 15 minutes, closest first) and **More by** the author's
  surname (All when the catalog publishes the author's collection), each a `LazyRow`, absent when empty; the rights line. An own
  script keeps its opening drawn as a page.

  **Debug doors** (DEBUG builds only): `appname_play_query`, `appname_play_picks` (`voices=1-2,form=comedy`) and
  `appname_browse_scope` (`plays`) open Record and Search in a known state; `appname_start_tab` takes `search` (and the old `browse` and `series`).

- **§4.14 Surprise** (`ui/screens/SurpriseScreen.kt`; Archive Watch
  PARITY §5) is a `LazyColumn` of three picks drawn when it opens, and a
  Shuffle action in its top bar: **an episode** (a served, recommendable
  episode with a recording, at random, `CatalogDatabase.randomEpisode`)
  with Play; **an evening** (one of `tonight.json`'s evenings), its date
  and network, with Play, which plays its first surviving slot from the
  start, never live and never a queue; **a play** (one castable script)
  with "Record this", not on a TV. Each plays or starts in one
  tap. `kotlin.random.Random`: nothing needs to match another device. No
  copy is written; a pick with no data is absent.
- **§4.15 A person** (`ui/screens/PersonScreen.kt`, `Route.Person`;
  `withPerson`) is a push from a Detail credit or Search's People, at the
  depth of a series (§1.4): a top bar with the name and Back, the
  portrait when one is served (`FaceFigure`), one Meta line of the years
  from the people row and the episode count, a
  `SingleChoiceSegmentedButtonRow` of Oldest first and Newest first (only
  with more than one episode; selection haptic on change), then a
  `SectionHeader` per series and `EpisodeListItem` rows whose supporting
  line names the roles ("Cast as Mrs. Stevenson, Writer"), each with
  Play. Undated last either way. On a TV the D-pad starts on the first
  episode. No bio is written (R13).

- **§4.16 Shared ear dramas, phase 2** (binding rule: `docs/PLAYS-DESIGN.md`
  §11.7, "The same verbs on the web, iPhone, iPad, Mac, and Android (§8
  rule 7); Apple TV and the other TVs play back only and offer none of it.
  ... Every call goes through the platform's one API client, refreshed
  first. Words on screen are these, on every platform."). Android's idiom
  (`ui/screens/SharedPlaysScreens.kt`; logic in `plays/PlaysShare.kt`, pure
  Kotlin, ported from `js/plays-share.js`; calls in `plays/PlaysApi.kt`
  on `WorkerApi`, which refreshes before each one):
  - The cast sheet (§4.9) gains, for a signed-in person, **Share** (a
    dialog with an optional name; signed out: "Sharing needs an account."
    over the account row). `share.json` (`{ pid, consented }`) sits beside
    `production.json` in `filesDir/Plays/<id>/`. A shared sheet shows each
    part's Worker state and performer; Record for mine, **Take part** for an
    open part while none records (the `next` part filled, the rest
    outlined), **Leave silent** for sound and directions, **Open part** in
    the `⋮` menu for a finished part while none records, **Release** for
    mine. The director's **Invite** puts the link
    (`https://eardrama.org/invite#{token}`) in the system share sheet and
    shows "Works for N days.". **Upload N takes** is a `Button`; while the
    Worker's `uploads` is false it is replaced by "Uploads are off.".
    Uploading asks no consent (Decision 072); no consent dialog until the
    consent screen ships. **Done with this part** finishes a part
    once its takes are up. (*Replaced* 2026-12-18, §4.16a items 1 and 4: "Take part for an open part while
    none records", Open part, Release, the Upload N takes button and Done with this part. Takes send
    themselves and a part is done by itself.) **People** lists members with "You" and
    "Director" tags, and Report (reason list and an optional note) and
    Block (confirm: "You will no longer hear their takes.") for the rest.
    **Publish** (rule 9) opens an `AlertDialog` with the Worker's consent
    words and "I agree to publish my recording under CC0." / "Not now", and
    is offered only while `GET /consent` says `publishes`, else "Publishing
    opens when the Ear Drama archive account is connected."; the archive.org job reads as PLAYS-DESIGN rule 9 (a quiet line, **On archive.org** opened with `LocalUriHandler`, or the reason with **Publish again**); once published, "Your lines" (director: "Lines") rows with **Replace** (the recorder route with a `line`) and **Remove** (an `AlertDialog`, error color, rule 13). The record is re-read every
    20 s while the screen is started and at once on every return to it
    (`repeatOnLifecycle(STARTED)`), never in the background. "N takes are hidden from you." stands under Listen.
  - Listen through fetches the other members' chosen takes into the
    production's `takes/` as files that are never overwritten, then runs
    §4.9's listen-through; another member's line shows **Report**.
  - An invite link is parsed by `DeepLink.parse` into the inbox
    (`InboxRequest.Invite`), which holds the token for the session and
    selects Library. Library's Ear dramas then lists an **Invitation**
    (title and parts; signed out: "Sign in to join"; signed in: **Take
    part** per open part with an optional name, **Open** for a member,
    **Not now**), this device's productions, the shared ones this person is
    in that the device has not opened, and, signed in, **Classes** (**Make a
    class** with Under 13, the code in two groups of four, **Join a
    class**). The manifest's https filters stay as §3.4 has them. A TV draws
    none of it.

- **§4.17 The script reader** (Decision 076 S1; PLAYS-DESIGN §2.7 binding on
  the verbs; WEB-DESIGN §4.16 the sibling; port spec
  `docs/research/design/R2-reader-port-brief.md`). **Read** (a `TextButton`
  beside Record this, and a book `IconButton` on each Record tile) opens
  `Route.Reader(scriptId, lineId?)`, full screen over the bottom bar, no
  account. A `TopAppBar` (Close, the title over the act and scene, then
  Contents, Search and Text icons with content descriptions); a bottom bar
  with **I'm playing** (an `ExposedDropdownMenuBox`), Next line, Hide my
  lines (an `IconToggleButton`) and the page count.
  - **Pages by default**: the script paginated with `TextMeasurer` at the
    current font scale into pages, shown in a `HorizontalPager` (a slide,
    never a curl; `beyondViewportPageCount = 1`). Two facing pages when the
    reader holds 860 dp or more (a tablet, an open foldable in book
    posture; the same rule as Apple and web, `ReaderMath.SPREAD_MIN`),
    one otherwise. Turns: swipe; a tap on the outer fifth; hardware keys and
    pedals (DPAD left/right/up/down, PAGE_UP/PAGE_DOWN, SPACE) through
    `onPreviewKeyEvent`; and an opt-in **Volume keys turn pages** in Text.
    **Scroll** (a setting): a `LazyColumn` keyed by line id.
  - **Position** is a line id per script in `SharedPreferences` with the
    part; a font-scale, text size, spacing, rotation or fold change
    re-paginates and `scrollToPage` the page holding that line
    (`rememberSaveable` survives the configuration change).
  - **Text**, **Contents**, **Search** are `ModalBottomSheet`s (size over
    seven steps on top of the system font scale, spacing, Pages / Scroll;
    acts with scenes; a search field over `PlaysCore.search`). Contents ends with
    a **Words** section when the script uses any (PLAYS-DESIGN §2.7 rule 11): an
    expandable row per word, the meaning and a citation that opens the page image.
    A selected listed word adds **Meaning** to the mark bar, in a dialog.
  - **I'm playing**: the part's lines carry a start rule and tint in its
    hue; Hide my lines draws its words as rounded bars in the hue (still
    measured, so pages stay put); a tap peeks one.
  - **Distance and radio cues** (PLAYS-DESIGN §2.7): `Icons.Filled.Mic`, muted, before the
    parenthesis, drawn over two figure spaces so no word or mark offset moves. The studio's act
    (§2.9 rule 6a) is title medium in `onSurface` in the status row.
  - **The Ear Drama page** (PLAYS-DESIGN §2.7 rule 10, binding; frames in
    `docs/research/design/R2-play-typography.md`). `PlayPage.layoutOf`, `isVerse` and `cueTail` (`plays/PlayPage.kt`) carry
    the web's fixtures as tests; blocks are measured with `TextMeasurer`
    and cut by `ReaderPagination` (keep-with-next, widow and orphan, verse rows). Per speech: the name in `titleMedium` in the part's hue over the
    words (`bodyMedium`), never the last item measured on a page; when a page
    is 30 em or wider (expanded width) the name sits in a right-aligned
    8.5 em column in a `Row`. Verse is one `Text` per printed line with a
    hanging turnover indent (`ParagraphStyle(textIndent = TextIndent(0.sp,
    rest = 1.5.em))`); a direction inside a speech an italic
    `onSurfaceVariant` span with the parentheses added in the
    `AnnotatedString` (never stored); a stage direction an indented italic
    paragraph with a part named in capitals in its hue; a cue a row with
    the Material `volume_up` symbol and the cue in `labelMedium` capitals on
    a `surfaceContainerHigh` shape. The front page (title, authors, Parts in
    their hues); an act opens a page; "NAME (cont'd)" heads a page that opens
    inside a speech; the cue before each of my speeches underlined in my hue.
    TalkBack reads each speech as one node: the name, then the words.
  - Not on a TV: Android TV and Fire TV get the read-along panel of
    tvOS-DESIGN §4.13 (PLAYS-DESIGN §2.11 rule 10), a listen-through panel of
    the line heard with one before and one after, 28 sp body, no focus.
    **A read room's shared screen** (Decision 082, PLAYS-DESIGN §12.2 and §12.10 item 9; built 2026-11-19, Round 3 T5): **Show a reading** is a row in the
    TV's Library (`Route.ReadPair`; also `eardrama://read/pair` and the DEBUG door `appname_start_read_pair`). `ReadPairScreen` asks `POST /v1/read/pair` and shows the
    pairing code at `displayLarge`, split 3 + 3, with one line ("On the leader's device, choose Add a screen."); it asks `GET /v1/read/pair/{code}` every
    2 seconds, replaces an expired code without a word (`ReadPairing`), and when a leader types the code under Reading, Add a screen, the answer is the room as the TV's
    screen: the same panel follows the **room's cursor** (the current line, one before and one after, part names, the room code and how many are here in a corner). The TV never
    asks for typing. It speaks an unheld line only while the leader's Read open parts is on, never during a take; it records nothing, holds no part, never leads;
    one **Leave** button holds focus. Fire TV the same (no Play services needed: the room is the Worker's). Not rendered on a real TV yet (Roborazzi at 1920x1080 only).
  - **Read along** (PLAYS-DESIGN §2.11, rewritten 2026-11-23; port from iOS-DESIGN §4.15a): a production's
    Read along opens the reader and starts reading at once; the listen plan's line id drives `follow`; a touch
    stops the turning and **Back to the line** returns. Built 2026-11-23: `AlongModel` plays the plan (takes from
    file, other lines live in the part's cast voice) and holds the line heard; the word comes from
    `UtteranceProgressListener.onRangeStart` through `CastSpeaker.onRange` and `ReadAlong.spoken`/`word`
    (a hue fill and a 2 dp rule on the TextMeasurer page, drawn over the layout so a word never re-measures);
    a **Kokoro** line lights the line only, because the ONNX export has no duration output (never estimated);
    the pager turns on the word when a speech runs onto a page not in view (`animateScrollToPage`, a cut under
    Remove animations; Scroll scrolls the block into view); Hear the cast is the same model; the transport
    replaces the reader's bottom bar (speaker in hue, previous, play or pause, next, a speed `DropdownMenu` of
    0.5x to 2x, stop; the page count from 600 dp); `ed.along.speed` in the `ed.reader` prefs; takes at
    `MediaPlayer` speed with the pitch kept, a finished drama's files at `PlaybackEngine.setSpeed`. A muted
    door speaks at volume 0 so the engine's callbacks still run. Code comments cite rules 10 and 11. A **finished ear drama's** page
    plays the item's per-line MP3s as one playlist (`PlaybackEngine.playFiles`, rows
    `drama:{id}:{n}`) and offers **Read along** beside Listen when the files map onto the
    script (PLAYS-DESIGN §2.11 rule 11): `Route.Reader(along, drama)`, the row playing being
    the line heard. On a TV the drama page shows `ReadAlongPanel` under Listen.
  - **The studio** (Decision 076 S3; PLAYS-DESIGN §2.9 binding; web sibling
    WEB-DESIGN §4.16 item 14; port spec `docs/research/design/R2-studio-port-brief.md`).
    `Route.Reader(scriptId, lineId?, productionId?, part?)`: the cast sheet's
    Take part / Record / Open part and the reader's **Record** (bottom bar,
    once a part is chosen) open the reader with the studio attached; the
    `RecordingSession` engine and take model stay, plus `deleteTake` (refused for
    the chosen take) and a part-scoped `discardUnused`. Each of my lines shows
    its take state after the name (`radio_button_unchecked`, a filled circle
    with the count in the hue, `warning`), a click target that makes the line
    current and opens its take list. Every other part's line a device voice
    reads carries, after the name, a dashed ring in the part's hue with
    `GraphicEq` and the voice's short name ("Zoe"), a click target that opens
    that part's voice picker; none on a line with a usable human take
    (PLAYS-DESIGN §2.9 rule 3a, 2026-11-15). The transport ends with Listen from
    here (`PlayArrow`, Stop while it plays); in Run through with no run on, a
    line holding a take shows **Again** in the status line and that single
    take's round control reads Cancel / Stop (rules 5, 6). **Compact**: a bottom dock in the
    `Scaffold` (the `SingleChoiceSegmentedButtonRow`, the status line with the
    level meter, Previous / record / Next / Hide my lines), the take list, cast,
    Listen from here, Delete unused takes and Microphone (*Replaced* 2026-12-18: Done with this part; the dock's
    **Done** is §4.16a item 3) in a `ModalBottomSheet`. **Expanded** (the reader holds 860 dp or more: a
    tablet, an open foldable): a `SupportingPaneScaffold` with the reader as
    the main pane and the studio as the supporting pane. **The pane's rules are
    PLAYS-DESIGN §2.9 rule 7a**: under the script is the page count alone, and
    Hide my lines is in the top app bar. In tabletop posture
    the dock sits below the hinge (`currentWindowAdaptiveInfo().windowPosture`).
    Hardware keys and pedals: SPACE record / stop, J / K my lines, R again,
    ENTER keep.
    The studio reads in Pages even when Scroll is set (a line is whole only
    on a page); Scroll returns when the studio is left. The DEBUG doors
    `appname_start_studio` (a role name, with `appname_start_read`),
    `appname_studio_stub` (an engine that opens no microphone and plays
    nothing; a heard line is a synthetic tone, never room audio) and
    `appname_studio_phase` (`idle`, `listening`, `takes`) exist for frames; the
    mute door silences take playback and cue voices too. A voice chip names a
    voice by its distinguishing part (a region in initials, the number kept).
  - **Sound as a part, and the sound board** (B32 batch D, 2026-11-26;
    `docs/research/design/B32-sound-board.md` §2, §3, §7 and WEB-DESIGN §4.16
    item 14a are binding on the verbs; Decision 091 on the mix; owner
    2026-11-26: *"I'd like to add the ability to record both stage direction
    (as a character) and foley sounds within a well-designed foley (or sound
    effects, depending on the need of the play) soundboard/interface that
    would allow someone to add sounds in the backgrounds of a recording. You
    should be able to duck the sound effects and foley work under the voices
    and/or add your own custom sounds."*). Code: `plays/SoundCore.kt` (no view:
    the mirror of `js/sound-core.js`, slots, placement edits, the pack manifest
    reader with its rights gate, search, the cast sheet's words),
    `plays/SoundStore.kt` (own sounds under `filesDir/Sounds/mine/`, the pack
    cache under `noBackupFilesDir/sounds/`, the mix's resolver),
    `ui/screens/SoundScreen.kt` (the Sound part's studio and the board);
    tests `SoundCoreTest`, `SoundRenderTest` (Roborazzi), and `CueDecoderDeviceTest`
    (instrumented: real compressed files through `CueDecoder` and the AAC encoder; run by hand on a device).
    - **The cast sheet** lists **Sound** after the speaking parts on every
      script and **Stage directions** after it when the script has any
      (`PlayScript.castParts`; title "Sound", never "Sound effects"). Sound's
      card says "N cues" (`PlayScript.cueRows`, the reader's rule), "Add sounds"
      with none, and once taken "9 of 12 cues · 2 beds"; a shared production
      lists Sound only where its record holds the part. Take part / Record on
      Sound opens `Route.Sound(productionId)`, never the reader, because the
      reader's page is a pager of speaking roles (§4.17 above) and a slot is a
      cue row, not a role's line.
    - **The Sound screen** is a `LazyColumn` of the script's lines (the cue
      rows drawn as slots, the cue's own words in the cue style), a dock and
      the board. A slot carries an outlined ring (empty, the number of sounds
      in it, or a dash for Leave silent); the current slot is outlined in
      ink; its chosen sounds are listed under it in `bodySmall` ("Thunder,
      close · After"); a bed draws a 3 dp rule in the margin from its first
      line to its last. A long press on any line opens a `DropdownMenu` with
      **Add a sound here** (a slot at that line's end, dropped when left
      empty). The dock is one status row, "Cue 13 of 34 · Thunder, close ·
      After", then **Sounds** (the board), Previous slot, the round record
      control (a performed cue: a take on the slot, never a line's chosen
      take; the microphone check, without its headphones line, at the process's first press, §4.16a item 5), Next slot.
      Keys: J / K slots, Space records, S the board. A slot is never filled
      for the person: it opens empty and **Leave silent** marks it done. **Done with
      this part** is the top bar's action while the part records. The part never blocks completeness.
    - **Make it yourself** (2026-12-25, craft bible C6, B7; web sibling
      WEB-DESIGN §4.16 item 14a). *At most one quoted passage, only where the search or category asks for it, always with author, book, and year.*
      `SoundCore.passageFor` over the bundled `craft-words.json`: under the
      results, or in the no-match and Mine states above the record button;
      the typed words decide, else the category chip. `bodyMedium`, then the
      citation in `bodySmall`, underlined, opening the page image. No heading,
      no card. Android TV has no board.
    - **Hide sound names** (2026-12-25, craft bible C11, B14; web sibling WEB-DESIGN
      §4.16 item 14a). A `Switch` row above the library, off each time the board
      opens, never stored or scored. On: search, the chips and category names,
      In this cue, the quoted passage and Mine's buttons step aside; every
      sound reads "Sound 1", "Sound 2" with only its length, TalkBack included
      ("Play Sound 2"), and **Show name** stands where Add stood and reveals
      that one row. Android TV has no board.
    - **The board** is a `ModalBottomSheet` below 840 dp and the screen's
      end pane from it: the slot ("CUE 13 OF 34 · URIAH" in `labelMedium`
      caps, then its words), **Done**, **Leave silent**; **In this cue**
      (each sound: audition, title, its length and placement, Remove; for the
      selected one a `SingleChoiceSegmentedButtonRow` Before · Under · After
      · Bed, **Start** −/+ in 0.1 s down to −2 s, **Level and fades** in an
      expandable row (level −12 to +6 dB, fades 0, 0.2, 0.5, 1, 2 s, Under's
      length Whole or Loop, **Under voices** the lane's or the cue's own, Off
      included), a Bed's **Until** picked by tapping a line behind the sheet,
      which steps to its partial detent while it waits),
      a Bed's **Establish** (Off, 2 s, 3 s, 4 s; chips, PLAYS-DESIGN §4.2); **Search**
      (`OutlinedTextField` with `ImeAction.Search`, seeded with the first
      word of the cue that is a tag in the pack, else the first word a
      "Make it yourself" passage answers, else empty; the no-match button is
      **Record it**, as on every platform); one
      `FlowRow` of single-select `FilterChip`s (the pack's categories, then
      **Mine**); 72 dp results (audition, title, "0:06 · OpenGameArt · CC0",
      **Add** or **In cue**). A category not downloaded heads its rows with
      "Weather · 1.3 MB" and **Download**, dimmed; offline, "1.3 MB ·
      Offline". Not built: Hear it in place and a result's record (source page,
      evidence, date checked); the live listen with cues is the web's. A complete
      play's Listen through and Export play the mix with sound.
    - **The pack is a source that may be absent**
      (`SoundPack.MANIFEST_URL` null until the owner rules on its hosting):
      the library shows nothing and the board is search over Mine, Mine,
      performed cues and Leave silent. A manifest row outside the rights
      gate is never listed. Files are checked against their sha256 before
      use and decoded by `CueDecoder` (MediaExtractor + MediaCodec).
    - **Mine** (own sounds, B32 §3.4): this device only, never synced,
      uploaded, shared or published; the production stores the id. **Record a
      sound** (up to 30 s, no headphones gate) and **Bring a file**
      (`ActivityResultContracts.OpenDocument("audio/*")`, up to 10 minutes and
      50 MB, decoded and stored as the take format). A slot whose own sound is
      not here reads "On another device" and plays nothing. **Publish** says,
      before the consent, "Your own sounds stay on this device. The published
      play leaves them out." Export my data carries each one whole
      (`ownSounds[]`, docs/EXPORT.md).
    - **Export** of a play whose sounds this device lacks refuses naming them
      ("2 sounds are on another device: Owl at night, Gate creak.") with
      **Export without them** and Cancel; nothing is dropped silently.
  - **Marks** (Decision 076 S5; PLAYS-DESIGN §2.10 binding; web sibling WEB-DESIGN
    §4.16 item 15; port spec `docs/research/design/R2-marks-port-brief.md`).
    `plays/MarksCore.kt` mirrors `js/marks-core.js` (anchor, `snapWords`,
    `pointAfter`, overlap, `place` over `catalog/tests/golden/marks_anchor.json`,
    notebook order); marks live in Room (`MarkEntity`, keyed by script id and mark
    id; never in the backup's cloud rules until the sync phase).
    - **Selecting**: each measured page takes Compose's own text selection
      (`SelectionContainer` around the page's blocks, or the measured
      `TextLayoutResult` hit-tested for a long-press and drag with the system's
      handles, whichever keeps the page's measured layout); the selection maps to (line id, offset)
      through each drawn run's offset. The floating text toolbar (`TextToolbar`,
      the system's own) gains **Highlight, Underline, Breath, Pause, Beat, Note**
      after Copy, as the Android text-processing menu does; a tap on a mark opens
      a small `DropdownMenu` anchored to it (the four hues and Delete, Edit and
      Delete for a beat or note), a delete answered by a `Snackbar` with Undo.
    - **As built (2026-11-15)**: the page is canvas-drawn, so selection is the measured
      `TextLayoutResult` hit-tested (long press selects a word, a drag or a handle extends it;
      a long press that selects nothing is swallowed, never a page turn) and the system's floating
      toolbar is an `ActionMode` (`TYPE_FLOATING`) with Copy and the six actions. Each block keeps a
      map of its drawn runs to the line's words; a breath, pause, beat or note's end takes room as
      page-drawn text in the block (the page re-measures), never in `lineText`. Scroll mode selects
      within one block.
    - **Drawing**: highlights as a `drawBehind` fill over the run's boxes
      (`markColor(key, dark)`, the generated token), underlines as a 2 dp
      `onSurface` rule, a note's dotted rule with the `sticky_note_2` glyph;
      breath, pause and beat drawn by the page in the gap after their word (the
      beat's label in `labelSmall` capitals in an outline), never added to the
      text; a point mark re-measures the page.
    - **Notebook**: **Marks** (a `bookmark` `IconButton` in the top app bar)
      opens a `ModalBottomSheet`: a Show marks `Switch`, then a `LazyColumn` in
      script order (glyph, speaker in `labelMedium`, the words, a beat's label, a
      note), a tap going to the line; **Not placed** after, each with Delete.
      Empty: "Select words on the page to mark them."
    - **Stylus ink** (the Ink API, `androidx.ink`) is a later phase, not parity
      blocking: an iPad's ink draws nowhere on Android until then (PARITY ⏳).
    - Hardware keys with a selection: H, U, /, P, B, N; Esc lets go. TalkBack:
      each mark is a custom accessibility action on its speech.
    - Export: `DataExport` adds `marks[]` (docs/EXPORT.md).
- **§4.17a Print and line numbers** (PLAYS-DESIGN §2.17, §2.7 rule 11a). The reader's Text sheet has **Line numbers** (a switch) and **Print**; a play's page and an own script's page have **Print**. Print opens a menu (Whole script, My part, then each part) and the system print dialog. Not on a TV.

- **§4.16a The December 2026 rulings on making: parts, the microphone check, Recorded, shared devices**
  (owner 2026-12-18; Decisions 097 to 100; PLAYS-DESIGN §2.13, §2.14, §2.15, §4.3, §2 rule 3b and §12.12 item 8
  are binding on what happens, this section on how Android draws it). Where §4.9, §4.9a, §4.16, §4.17's studio,
  §4.19 or §4.21 says otherwise, this is the rule, and the sentences it replaces are marked there. Words are
  sentence case.
  1. **A part card** (`CastRow`, one composable for local and shared; one filled `Button` a card): open,
     "44 lines" or "12 of 44" and **Take part** (the largest open part's is the filled ink button, the rest
     `OutlinedButton`), with **Leave silent** on sound and directions; held by me, "Pat · 12 of 44",
     **Record** (filled) and **Put down** (`OutlinedButton`); held by another in a shared ear drama, the name
     and count and no button (the director has **Put down** in the `⋮` menu); done, "Pat · recorded" and
     **Record again** (`OutlinedButton`). `canTake = current == null` is removed: Take part is always drawn
     on an open part. `Relay.take`, `putDown`, `leaveSilent`, `settle`; `Relay.finish`, `reopen`, `current`
     and `Refusal.AnotherPartIsRecording` as a rule of the relay are removed.
  2. **One microphone**: one `RecordingSession` a process; a second door pressed while a cue, a take or a
     run is on is refused where it was pressed: the session's notice reads "{Part} is still recording." (`RecordingSession.holder`).
  3. **The dock when my part is whole**: the status row "12 of 12", and the transport leads with a filled
     **Done** (pops to the cast sheet), then Previous, the round record control, Next, Listen from here.
     `announceForAccessibility("{Part} recorded")` and the `success` haptic. `StudioPanel` loses Done with
     this part and gains the row **Microphone**.
  4. **Takes send themselves** in a shared ear drama (`RelayAcrossTime.kt`'s `MemberRelaySource`, started when
     a take is saved); under my card "{n} takes on this device" or "Uploads are off."; the **Upload N
     takes** button and **Done with this part** are gone.
  5. **The microphone check** takes the dock's status row and transport at the first press of a process that
     would open the microphone, after the `RECORD_AUDIO` request: the input's name
     (`AudioRecord.getRoutedDevice().productName`); the level meter in `onSurface`, never the record color;
     a fact row with the Material `Headphones` icon and "Headphones on" or "No
     headphones" (the web's words), read from `AudioManager.getDevices(GET_DEVICES_OUTPUTS)` and again from an
     `AudioDeviceCallback`; without headphones the caption "Cues are shown, not played." in
     `onSurfaceVariant`, never the error color; then one filled **Start recording**, disabled until the
     meter has moved for one second. Silence for 3 seconds: "No sound from this microphone." One `MicCheck`
     in `plays/` serves the studio, the room and the sound board for the life of the process and writes
     nothing. "Plug in headphones.", Check again, Record without headphones, the room countdown and the
     `VOICE_COMMUNICATION` start with `AcousticEchoCanceler` are removed.
  6. **Without headphones** no cue plays while recording: `VOICE_PERFORMANCE`, `Take.Capture.Room`, `heard`
     empty. A headset removed mid-cue stops the cue and does not open the microphone.
     *As built 2026-12-19* (`plays/MicCheck.kt`, `RoomFloor` and `LineLength` in `PlayAudioMath.kt`, `ui/screens/MicCheckView.kt`;
     `MicCheckTest` runs `room_floor.json`, with a CI mutant that takes the mean of every frame): the route is read at
     every cue, so a headset pulled mid-session changes the next line; the lit cue lines are `RecordingSession.lit`
     (the cue card's edge in the recorder). A reading room's check asks nothing about headphones (no cue plays there),
     and neither does the Sound part's. The studio sheet's **Microphone** row ends the session and asks the check again.
     **A line that never ends** (§4.7 rule 6): at 2 x words/2.5 + 3 s after its onset the Stop control wears a pulsing
     ring (a still, wider one when animation is off) and says "Press Stop when you finish."; a take is cut at 3 minutes
     and kept. A performed sound cue has only the cut. The own-sound recorder's denial has **Open settings**.
  7. **Recorded.** The head board's fact, Yours and Library's Making rows read "Recorded" when
     `Relay.isComplete`; "Finished", `listenedThrough` as a state and the no-seek rule are removed. The cast
     sheet opens with the finished block above the parts: **Play** (filled; a `Slider` that seeks freely),
     **Share** and **Save a copy** (`OutlinedButton`s). While the mix renders: "Mixing" over a determinate
     `LinearProgressIndicator`. On a device without every take: "The recording is on {name}'s device."
  8. **The file** is `{title}.m4a`, the `mix.m4a` `MixEncoder` already writes (AAC-LC, 96 kbps, mono), copied
     to `cacheDir/share/{title}.m4a` for the `FileProvider`. **Share** is `Intent.ACTION_SEND` (`audio/mp4`)
     in a chooser; **Save a copy** is `ActivityResultContracts.CreateDocument("audio/mp4")` with the name
     proposed, then a snackbar "Saved". No WAV.
  9. **A second ear drama**: the sign-in sheet's headline is "A second ear drama needs an account.", then the
     sign-in buttons, then **Delete {title}** (`TextButton` in the error color) when exactly one production
     counts, which raises the production's own delete dialog and goes on. `Production.secondNeedsAccount`
     skips any production with a share link or a `room`.
  10. **The age answer** is the preferences key `ed.over13.{account id}`, removed at sign-out and account
     deletion; `ed.over13` is removed unread at launch.
  11. **Sign out asks about this device's listening** (§4.11): an `AlertDialog`, "Sign out", with **Keep
     on this device**, **Clear this device** (the error color; it also erases the work below, the same erase as the foot's) and Cancel; the
     merge rule is WEB-DESIGN §4.11's.
     Built 2026-12-19: `SignOutMemory` (which account the listening was last synced to and when it signed out) and
     `UserStore.localChanges(all, after)`; Clear removes history, queue and follows (`UserStore.clearListening`).
     **Clear this device** (the account sheet, signed in or out, never on a TV) asks, naming what goes by count ("3 ear dramas,
     1 reading, 14 takes and 2 scripts will be deleted from this device."), then removes every ear drama, reading and take
     the scripts, sounds, marks and notes made here, and what was listened to (history, Up next, followed shows, counted
     in the question; on this device only, the account keeps its copy; design audit, 2026-12-24) (`PlaysLibrary.clearDevice`,
     `plays/DeviceWork.kt`).
     **On this device** (December 2026, H7; `ui/screens/DeviceWorkUi.kt`): a disclosure row on Library's Making side, absent
     when the device holds nothing, with its total size; open, one row per ear drama or reading (title; who made it, a class
     seat's name, else "Your account" or "No account"; "{n} takes"; size) with **Delete** (asks "Delete {title}? Its takes
     are deleted from this device.", touches only that folder), then **Clear this device** (one confirmation naming the
     counts). The seat's key in the Keystore vault is not touched. Library's old **Marks** row is gone (A42: it opened
     nothing; marks live in the reader's notebook). The limit counts only the person's own productions
     with a take (`Production.personal`: never a reading's `room`, never a class seat's); its refusal sheet offers
     **Delete {title}** beside sign-in when exactly one production holds a take. Signed out the age answer lasts the
     session in memory and nothing is written.
  12. **Words** (PLAYS-DESIGN §2.15): "ear drama" wherever a label said production; **Invite** where the cast
     sheet said Share (one button that shares, makes the link and opens the system share sheet, audit A13);
     **Delete unused takes**, with the studio's confirmation, on the cast sheet too.
  13. **A TV** (Android TV, Fire TV) records nothing and shows the state words only: tvOS-DESIGN §4.12a's rule. Apple TV records a part through a person's iPhone from its batch TV4 (Decision 107, owner 2027-01-01); Android TV has no such microphone, so this stays.
- **§4.19 Reading together** (T4 2026-11-19, T5 2026-11-19; `ui/screens/ReadScreens.kt`, `ui/screens/ReaderRoom.kt`, `plays/ReadSession.kt`, `plays/ReadRecord.kt`, `plays/ReadPairing.kt`). Binding rule: PLAYS-DESIGN §12 (§12.10 is T5's) and Decision 082. The verbs are the web's (WEB-DESIGN §4.17 to §4.19). **The room drives the existing reader** (T5 closes T4's defect: T4 had drawn a separate plain list): `ReadRoomScreen` joins, then renders `ReaderScreen(room = RoomSeam)`, so the page turns on its own measured layout. The seam, like the studio's, follows the room's cursor with `ReadAlong.Follow` (the page turns to the cursor and lights it; a touch on the page stops the turning and shows **Back to the line**); the lines this device holds are tinted from the room (a part's claims, or a class seat's assignment ranges: `Mine`, a set of line indexes beside the studio's single role); **Hide my lines** is the room bar's, only in Rehearse, the cursor's line never hidden; one fact above the buttons ("Next: you, in N lines", "Ann is reading", "Waiting for Ann"); the part menu, the studio's Record and Hear the cast are not drawn in a room (no sound from a reader device). **Join (December 2026 audit, A01, A02, A10, A11, A21; PLAYS-DESIGN §12.1 rules 2 and 2a; `plays/JoinCore.kt`, the Kotlin twin of js/join-core.js, held case for case by `JoinCoreTest`; `ui/screens/JoinScreens.kt`, `ui/ShareCard.kt`)**: Record's bar carries **Join with a code** on a phone, tablet and Chromebook (signed out too, never on Home; Decision 106), which opens the `JoinSheet` of §4.9a: a reading's six characters open its room, a class's eight open **Your parts** at that class's names, and a pasted eardrama.org link opens what it names (the app's own route, else the browser); case, spaces and dashes are forgiven. One sentence under the field refuses: "That is not a code. Check it and try again.", "No reading with that code.", "This reading has ended.", "No class has that code.", "You are offline.". Once this device holds a seat, **Your parts** leads Record's Yours. **The share card** (`ShareCard`, one composable): the link's QR code (the app's own encoder, `plays/QrCore.kt`, byte mode, level M, versions 1 to 10; black on white in both themes with its quiet zone, whole pixels a module), the address to type (`eardrama.org/read`, `eardrama.org/parts`), the code in groups (3 + 3, 4 + 4), and **Share link** (the system share sheet). It stands in: the room's **Here** sheet, which "N here" opens for everyone and which opens by itself once for a leader who is alone (it opens whole, and in a window under 480 dp tall the code stands beside a 160 dp QR); the shared screen's corner, a TV's too (the QR code and address beside the code, no button); the class page's **Show code** and the casting board's Show code, a full-window dialog set for a room to read, which the board opens by itself after the first Save that casts someone. **One code for a class reading**: on the teacher's device the room's link carries `#class=CODE`; a device that opens it (by link, QR code or the Join with a code sheet) skips the name step and the class code and goes to the class's names. The code is held in memory for the run (`JoinHold`), never stored, and forgotten once a seat is taken or the class is not found. A room code typed by hand in a class reading still asks for the class code (that needs the Worker), and a name typed first then stands first among the class's names when the class has it. `https://eardrama.org/read` with no code is claimed by the manifest (`path /read`, `/read/`) and opens Record with the Join with a code sheet up, never Home (`InboxRequest.Join`). A TV that receives a link it cannot serve (`/parts`, `/read`, an invitation, a drama, a read-along, Add a script) shows "Open this on a phone, tablet or computer." with the address and one Back button (`PhoneOnlyScreen`, A30). Join: a code by link or typed opens a join screen with the code and an optional name (40 characters; the last typed is kept in `ed.read`, the app has no chosen name to start from; a class room asks for the seat instead); `no_such_room` reads "No reading with that code." and `room_ended` "This reading has ended.", kept from the Worker's code by the shared client (`WorkerReadWire` maps the body's `error`; a test holds a 404 and a 410 to their words). **The room bar** (`RoomBar`): the fact, "N here", Parts (an adult room), and for the leader Back, Next, Again (Rehearse) and a **Read · Rehearse · Record** segmented row (the room's mode, always visible; A26) and a **More** menu: One microphone (Record mode), Lock joining, Read open parts, Open the screen, **Add a screen** (type the code a TV shows; "No screen shows that code.", "That code has expired."), End the reading. **Record in the room** (`ReadRecord`, the Kotlin mirror of js/read-record.js; the engine is `RecordingSession.recordInRoom`: no cue, `room` capture, the line's own part): in Record mode the **Record row** shows **Start recording** (the microphone permission, five seconds of room tone, once per room), **Recording** with **Stop** (red, the one place red appears), "Quiet while others record", "N takes on this device"; the take is written on the device first (a per-room local production, `Production.room`, with its outbox persisted), then sent to the receiver with `PUT /v1/read/{code}/takes/{id}`; `nobody_receiving`, offline, a timeout or a 5xx keeps it in the outbox and it is sent again every 5 seconds and on every snapshot. The receiver (`you.receives`) holds the pickup and imports each arrival as the line's chosen take; it records only in One microphone, which credits the line's part, keeps the take as the director's own and moves the cursor on. **Takes** (the receiver's sheet): counts per reader, each speaking line with Recorded / On <name>'s device / Waiting / Open, Play, Again, and in a class production Approve and Again, which offers an optional note; the class page lists takes that reached this app under Review (Play, Approve, Again, an optional note); **Listen through** and **Export** are the production page's own (`ListenThrough`); **Publish under my name** only in a class marked 13 and over with every line taken (credit name, the CC0 consent, `publish { credit_name }`, then `RoomPublish` sends each chosen take to `archive/files` one at a time, `not_ready` waits a minute and tries again, `already_sent` is skipped); an under-13 class shows "An under-13 class never publishes.". The teacher's class page and casting board are as in T4. Refusals and warnings use `ReadCore.refusal`'s words, one line. **NOT built**: the leader's arrow keys; dragging a part onto a seat; the receiver's takes are not synced to a second device; none of the microphone path has run on a real device (tests use fakes and the `appname_studio_stub` door), and that includes the December 2026 guard (§4.19b: the denied-microphone states, audio focus, the silencing callback, the screen kept on, "Your line" for TalkBack). **TV panel rule**: a Google TV opens every room as the shared screen (`ReadScreenScreen`, or `ReadPairScreen` for Show a reading below): the line large with one before and one after, the code, who is here, one **Leave** button holding focus; it holds no part, leads nothing and records nothing (rule 12). While the leader's Read open parts is on, the screen's live device voice reads a line nobody holds and stops the moment the cursor moves (`openVoiceLine`); nothing is stored.
- **§4.19a Removing a reader, and leaving** (PLAYS-DESIGN §12.13, 2026-11-24). For whoever may remove a member
  (`ReadCore.removable`), "N here" (a `TextButton` for everyone since 2026-12-18, opening the **Here** bottom sheet under its share card, §4.19) lists each member by seat, name or "A screen",
  "Away" when away, and **Remove**, confirmed by "Remove {name} and lock joining?". `leave` is sent by the person's act alone:
  the reader's Close, system back, and the shared screen's Leave all go through `AppRoot`'s one `back`, which closes the room
  it leaves (`RoomExit`); a disposal (a rotation, a tab, a call) only pauses the transport.
- **§4.19b The microphone guard** (December 2026 audit A04, A05, A08, A17, A40; research 11 E1, E3, E5, E29, E30, E32;
  PLAYS-DESIGN §4.7 binding; `ui/screens/RecordingGuards.kt`, `ui/screens/StudioGate.kt`, `plays/LiveAudio.kt`,
  `plays/RecordingSession.kt`). The studio, a reading room's Record and the Sound part share these, so they cannot drift.
  1. **The screen stays on** (`KeepScreenOn`, `View.keepScreenOn`, released on leaving) while the studio's microphone is
     open, a listen-through plays, a reading room is joined, or a read-along or Hear the cast is playing; on the Sound
     screen while its microphone is open, an own sound records, or a cue is heard in place.
  2. **A denied microphone is never a dead end** (`rememberMicrophoneAsk`, `StudioGate`). The system prompt appears at the
     press of a control that records and never before. There is no rationale screen before it, so nothing needs a cancel
     (Android's rule for an educational screen); the refusal is one line in place and reading and listening go on. A
     first no (`MicrophoneDenied`: Android will ask again) keeps the record control beside **Open settings**; once Android
     will not ask again (`MicrophoneBlocked`: `shouldShowRequestPermissionRationale` false after the answer) the record
     control goes, because it would do nothing, and **Open settings** stays. On `ON_RESUME` the permission is read again
     and a microphone allowed in Settings returns the gate to ready. Studio: "Ear Drama needs the microphone to record
     your part." over Start recording and Open settings. Room: the same line under the Record row, which wraps
     (`FlowRow`). Sound: the dock row (Sounds, Previous cue, the control, Next cue) stays, and the status line under it
     reads "Ear Drama needs the microphone to record a sound." with Open settings. Known limit: on Android 11 and later a
     prompt dismissed without an answer also reads as blocked; Open settings and the resume check still recover it.
  3. **Audio focus and interruptions.** `DeviceLiveAudio.start` requests `AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE` and
     refuses to open when it is not granted; `stop` abandons it. A focus loss of any kind, the system silencing this
     capture (`AudioManager.AudioRecordingCallback`, `isClientSilenced`), or a failed read is reported once to the session;
     `ON_STOP` reports leaving the app. `RecordingSession.interrupt` then stops the cue, ends the open take (kept only if
     the detector heard speech begin when the system took the input; kept as a Stop would keep it when the person left
     the app), ends a run with its takes kept (no review of that run), closes the microphone, and returns the screen to
     **Start recording** with one line: "Another app is using the microphone." (focus, silencing), "The microphone
     stopped." (a lost input), or "The take stopped when you left the app." (leaving mid-cue or mid-take; leaving while
     idle says nothing). Nothing reopens the microphone but the person's press, which records the room again.
     **No microphone foreground service**: the app never records off screen (a take is a line read from the page), the
     microphone closes at `ON_STOP`, and a `microphone` service could not be started from the background anyway.
  4. **A dead input is not a take** (PLAYS-DESIGN §4.7 rule 2). A capture with no onset whose whole RMS is under -60 dBFS
     (`LineEndDetector.DEAD_INPUT_RMS`, 0.001, the web's) is not written and the status line reads "The microphone heard
     nothing." until the next cue or take. Sound with no onset (a quiet reader) is kept whole. An own sound (Sound board)
     is refused by the same RMS.
  5. **Discard the run asks first**: "Delete N takes?", Delete, Cancel, the dialog Delete unused takes uses.
  6. **TalkBack.** The publish confirmations and "I agree" are whole rows with the `Checkbox` role, 48 dp tall. A room
     session waits 1.2 s and shows "Your line" as a polite live region before its microphone opens, as the studio does,
     and "Recording" is no longer a live region (it would be spoken into the take). The refusal and interruption lines
     are polite live regions. The studio's listen control reads "Stop listening" while it plays.
  7. **Not run on a device** (2026-12-18): all of the above is proven on the JVM only (`MicrophoneGuardTest`: the
     session over an audio fake, the gate's transitions, the focus-change mapping). The focus request, the silencing
     callback, the permission dialogs, the wake flag and every TalkBack utterance wait on the Pixel 8a.
- **§4.21 Your parts and Relay across time** (T6, 2026-11-19; `ui/screens/PartsScreen.kt`, `plays/RelayAcrossTime.kt`). Binding rule: PLAYS-DESIGN §12.11 and Decision 083. **Your parts** is a text button on the room's join screen (`Route.Parts`; not on a TV): the class code, then the names; the key is sealed under an Android Keystore key in `noBackupFilesDir/seats`, the class and name in `home-seats.json`. Each class production shows a part's name and line count with **Record** (the reader's studio on a production kept on this device) and every line with its take's state, as on the web (WEB-DESIGN §4.20 item 2). `RelayHub` holds one `RelaySender` per linked production; the ask, the back-off (5, 10, 20, 40, then 60 s) and the states are RelayCore's. The class page holds each production's pickup while it is open (`ClassInbox`). Roborazzi `android-relay-*` draws the waiting and sent states (`RelayRenderTest`). NOT built: a WorkManager job to send while the app is closed (the sender runs while the app is open, as the ruling says). Free plan (2026-11-23, PLAYS-DESIGN §12.11 item 4): the class page's pickup runs only while the screen is STARTED, stops after 30 minutes with no take and shows **Keep receiving takes** (a `Button` above the page); a backgrounded app makes no retry ask.
- **§4.21a Seat cards (H7, December 2026; PLAYS-DESIGN §12.4 and §12.12 item 11; `plays/ReadClass.kt` `PinDoor` and `ReadClass.classWay`, `plays/ReadCore.kt` `cleanPin`, `ui/screens/PinStep.kt`, `ui/screens/SeatCardsSheet.kt`, `ui/SeatCardsPrint.kt`, `plays/SeatCardLayout.kt`; held by `SeatCardsTest`).** The student's door asks `POST /v1/plays/seat/join` with the class code and an empty PIN, which names nobody: `seat_pin_required` is the PIN step, `seat_required` today's names. It stands at Your parts (after **Next**), a class room's seat step, a `#class=` link, and Record's Join with a code sheet, which accepts a class code on either answer. **The PIN step** is one field labeled **PIN** (the number pad, four digits, spaces dropped) and **Join** (Go submits; a progress ring replaces the label while it runs); no class name and no list is drawn before the PIN is right. One line under the field for each state, in the web's words: fewer than four digits "Type the PIN on your card." (no request), offline "You are offline." (no request), "No card has that PIN." (the field empties), "Too many wrong PINs. Ask your teacher.", "Someone is already in on another device. Your teacher can free it.", "No class has that code.", "Too many tries. Try again in a minute.", "Joining is locked."; `error` haptic with each line, `success` on the seat. The seat is kept as before (key in the Keystore vault, class, name and the normalized class code in `home-seats.json`), so a second open of the same class link skips the door; the PIN is held in the field only, never written. **The teacher**: a class made here always asks for `access: "card"` (the Worker forces it under 13); the class page's Seats section adds **New PIN** per seat and **Print seat cards**; the Class section adds **Way in** (two chips, **Seat cards** and **Code and name**, absent under 13). The card page is a bottom sheet (a row a seat with its PIN, **Print**, **Share**, **Done**; "Every seat is on a device." when none is left): the PINs live in the sheet only and Done forgets them and deletes the shared file. **The PDF** is drawn by `android.graphics.pdf.PdfDocument`, eight cards a page (two across, four down, 62 mm tall on 12 mm margins, so A4 and Letter both hold eight), black on white whatever the theme, each card with the class, the seat's name, the PIN large, the QR code of `eardrama.org/parts#class=CODE` from `QrCore`, `eardrama.org/parts` and the code 4 + 4; **Print** hands it to `PrintManager` at the job's paper, **Share** sends it through `ACTION_SEND` from the cache's `share/` folder. Nothing about the cards is logged or kept. NOT built: a device run of the print dialog and the share sheet.
- **§4.16b The make-flow walk (WT-01 to WT-04; docs/audit/2026-12/WALK-TOGETHER-NOTES.md).** The invitation is read with `Cache-Control: no-store` (`OpenPlaysApi.openInvite`), and a claim lost to someone else (`not_open`) reads the invitation again and draws it as it stands, keeping "This part is taken." and the typed name, so Take part is only ever beside an open or silent part (`OpenPlaysView.takeable`, `redrawsOn`). A take that passed through to the director's device is never written over: `PlaysShare.bringHome` reads the production again just before it writes, and `mergedChosen` keeps a take chosen here that the Worker's record does not show yet until the record chooses one; the record is read once for a take that arrives (`SharedPlays.bringHome`). The director is named for the friends by the Invite form's name, else the name already given to a part on this device (`PlaysShare.directorName`). **Record** on a cast sheet opens a part at its first line with no take here and none chosen on the Worker (`Relay.firstOpenLine`, through `onReplace`), so a person who takes over a part that was put down goes on from where it stands, never from line 1. Held by `MakeFlowWalkTest` and `PlaysShareTest`.
- **§4.24 Listening entries: launcher shortcuts, Assistant, the car (H6, December 2026; `navigation/ListenEntry.kt`, `res/xml/shortcuts.xml`, `src/debug/res/xml/shortcuts.xml`; held by `ListenEntryTest` and `tools/test_android_entry.py`).** The Apple verbs (Resume, Radio, Record a Play, "play {show}") on Android, platform APIs only. Binding rule: every entry is a link into the one inbox (DEEP_LINKS.md) and ends as the resuming `play` link (`InboxRequest.Item` with autoplay); nothing plays or routes itself. **Launcher**: three static shortcuts in `shortcuts.xml`, named by the manifest's `android.app.shortcuts`, long-press on the icon: **Resume** (`eardrama://resume`), **Radio** (`eardrama://radio`, Home's Radio push), **Record a Play** (`eardrama://record`, the Record tab; a TV has none). The words are the Apple set. The file names the package, so `src/debug` carries a copy with `.debug`, which the guard holds equal. Static, not dynamic: the three never change, and a dynamic Resume would be one more store to keep honest; nothing here needs `ShortcutManagerCompat`. **Resume** and **Play a Show** are answered on this device by `ListenEntry.resolve` as the inbox drains: Resume is `HomeResume.pick` over the listening history (Home's Resume card), nothing half heard opens Home; `eardrama://listen?show=NAME` names a series with `SpokenShow` (the whole name, then a name that begins with the words, then one that holds them; more episodes breaks a tie; case, accents, punctuation and a leading "the" never decide), then plays that show's half-heard episode, else the first not yet heard to the end, else the first; a name the catalog lacks opens Search with it. Both are `eardrama://` only and are not App Links. **Assistant**: the documented built-in intent chosen is **Open app feature** (`actions.intent.OPEN_APP_FEATURE`), declared in `shortcuts.xml` with each shortcut bound to a synonym array (`res/values/arrays.xml`), so "open Ear Drama Resume", "Radio" and "Record a Play" fire the shortcut's link, with no server. "Play {show}" is not a built-in intent we can declare: for a media app Assistant plays through the media session, so it arrives at `PlaybackService`'s `onSetMediaItems` (the car's path) with the spoken words as the search query, and `CarLibrary.voiceTarget` resolves it against the on-device catalog (a station named first, then the show by `SpokenShow`, so the exact name beats a longer title that holds it, the show's half-heard episode, else its first; nothing found says nothing, never another broadcast). Android Auto's voice uses the same path, so "play {show}" in the car and on the phone are one resolution. NOT done: a device run of any phrase (Assistant's availability, the Open app feature inventory and the media-session route are unobserved).

## §5 The player

- **§5.1 One engine.** `PlaybackEngine` owns the Media3 player; the
  `PlaybackService` (`MediaLibraryService`, `mediaPlayback`) wraps it so
  the notification, the lock screen, Bluetooth, and the car share one
  session, with back 15 and forward 30 as its media buttons. Nothing
  plays at start: the only path to the player is a request from the
  listener.
- **§5.2 The mini player** sits above the tabs while an episode is
  loaded (`MiniPlayer`, `ui/screens/Player.kt`): a progress line, title,
  series (or the problem, in the error color), and Play or Pause; a tap
  opens the player.
- **§5.3 The player is a `ModalBottomSheet`, two panes at 860 dp**: series, title (a link to
  Detail), date, any problem, the position slider with elapsed and
  remaining, back 15, a 72 dp Play, forward 30, then **one options row
  of at most five equal slots** (amended 2026-11-29, Decision 094; owner:
  *"The controls are extremely crowded on this view."*): speed (its
  value, `1×`) and the sleep timer (an icon; minutes left only while
  running) as `DropdownMenu`s, Level volume, Listen together, Cast, each
  `Modifier.weight(1f)` and at least 48 dp tall, icons and those two
  values only, each with its `contentDescription`; the transcript and
  Radio move to the sheet's top row beside Share; then "Up next".
  *Amended* (H4, December 2026 audit F2, F20, F24, F30, F37): **one status line** under the title (`NowPlayingStatus`), by
  precedence: "Loading", the failure with **Try again**, "On the air · {station}", "Listening with N" (the others in the
  room), the sleep timer ("Sleep in 12:30", "Sleep at the end of this episode"). Live playback offers no seek and the line
  agrees (`NowPlayingStatus.seekable`). On a phone the queue is an **Up next** button under the controls that opens it in a
  sheet (`PlayerQueuePane`, a tap plays the row); from 860 dp the pane is already beside the player and the button is left
  out. *Replaced*: the "Up next: {title}" line.
  **As built (R7e, 2026-11-29):** `PlayerOptionsRow` holds the five; the
  sheet's top row is the transcript (when there is one), Radio and Share
  as `IconButton`s at the right; Add to queue stays a labeled button under
  the row. A TV has no top row and no Cast (Share and Cast are phone
  verbs there), so Radio takes the fifth slot (RADIOS-DESIGN §8.1's
  Android TV row) and the transcript keeps a top-row button.
  *Replaced*: "then speed, the transcript, and the sleep timer as
  `DropdownMenu`s".
  *Amended* (B21; Decision 080, owner 2026-11-16, Q2: *"Two panes"*; the
  twin of iOS-DESIGN §5.3 and §5.9): when the window is 860 dp wide or more
  (a tablet, an open foldable; `ReaderMath.SPREAD_MIN`, the reader's and
  the studio's own switch) the sheet takes the window's width and holds two
  panes side by side: the player as the primary, **Up next** as the secondary
  (`PlayerQueuePane`), a list read from the engine's own queue
  (`NowPlaying.upNext`: the arc's next parts, then the person's queue; never
  a new data path), each row its title and show, a tap playing it. The
  "Up next:" line is the phone's and is left out when the pane is up. The
  pane is chosen by the window's width as it stands, inside the same sheet, so
  a fold, an unfold or a rotation changes the layout and never dismisses the
  player. Not built here, said in PARITY: reordering by drag in place, and the
  live lineup while listening live (the engine has no lineup to read).
  *Amended* (audit F2, 2026-12-26): **on a TV** the picture and the episode's words stand beside the controls in one
  scrolling column, so both are on the first screen; Up next is the button under the controls, never a pane; and the page
  scrolls only as far as the focused control needs, so opening never lands scrolled past the picture.
- **§5.4 The player's numbers are DECISIONS 062's** (`PlayerNumbers`):
  the sleep fade is 10 s, speeds are 0.75, 1, 1.25, 1.5, and 2, progress
  saves every 5 s and on pause, and resuming after an interruption (audio
  focus handed back after a call) starts 3 s back. A saved position
  resumes exactly where it was saved (`PlayerNumbers.fromSaved`), as on
  the web. A finished episode starts over. `PlayerNumbersTest` checks the
  web player carries the same numbers.

- **§5.5 Period radios** (Decision 093, amended by Decision 094; `docs/RADIOS-DESIGN.md` is binding for what they do)
  (owner, 2026-11-28: *"I'd like to upgrade the now playing screen to allow for an optional view that gives you a set fully anachronistic and realistic looking old radios that function with skeuomorphic features ... but only if you enable them."*). Off by default. A Radio `IconButton` in the sheet's top row opening a `DropdownMenu` (Off, Match the air date,
  the radios) and the same choice as a foot row after Voices in Library. **Radio mode** (RADIOS-DESIGN §4.2, R7a
  2026-11-29): the sheet goes full screen and immersive (`WindowInsetsControllerCompat.hide(systemBars())`,
  `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`), the radio's rendered layers (RADIOS-DESIGN §2.9) stacked whole on a dark
  surround in portrait and landscape; the top row, title, slider, transport and options fade after
  `getRecommendedTimeoutMillis(4000, FLAG_CONTENT_CONTROLS)` and return on a tap off the set; never while TalkBack
  (touch exploration) or Switch Access runs, a menu is open or focus is inside them; `keepScreenOn` only while it
  shows and plays; Back leaves. At 860 dp the queue pane steps aside while the radio shows. **As built (R7e,
  2026-11-29):** radio mode is `RadioModeScreen`, a full-screen `Dialog` (`decorFitsSystemWindows = false`, cutout
  short edges) shown in the sheet's place whenever Radio is on, so Off brings the sheet back and Close leaves Now
  Playing; the system bars are hidden on the dialog's window with the chrome. `RadioChrome` (`data/`) is the Kotlin twin
  of the Swift and web rules (the fade, the holds, `place`, `keepAwake`), `RadioModeStage` places the set stacked or
  side and fades the chrome with `AnimatedVisibility` (a hidden control leaves composition, so it takes no tap, focus
  or TalkBack node), and `RadioSpriteStack` stacks the bundled sprites (RADIOS-DESIGN §2.9). A tap on the room or on
  the set off its controls and scale, a key no radio control took, a mouse move, the remote's Play/Pause, or Down past
  the radio's last control wakes the chrome; a knob turn never does. On a TV the room is inset by the 48 x 27 dp safe
  area, the panel always stacked, focus moves to the radio when the chrome fades and back to Pause when it returns,
  and Back hides the chrome before a second Back leaves. *Replaced* (R7a): "A
  Radio `DropdownMenu` beside Speed and Sleep ... replaces only the picture window ... inside the same 44% bound;
  under 240 dp tall the picture returns." Plain gradients on every API level (no AGSL), so API 29 and 34 look the same. Each knob
  carries `progressBarRangeInfo` and `setProgress` semantics; the volume knob sets `STREAM_MUSIC`. Android TV: the
  radio at ten feet as tvOS-DESIGN §5.6 (focus section above the transport, D-pad turns, focus opens on Pause; the
  chrome fades and returns as there, Back hiding it first). The
  notification, the lock screen and Android Auto keep the episode's picture (§5.1).

## §6 Theme

- **§6.1 Brand first; dynamic color is not the default**
  (`ui/theme/Theme.kt`, `dynamicColor = false`). Light and dark come from
  the generated tokens.
- **§6.1a Color roles (Decision 064, On Air).** Material components take
  `colorScheme.primary` by default, so `Theme.kt` puts the brand's blue
  `secondary` in M3's `primary` and `secondary` slots (and a sixth of it
  over the ground in the two container slots): the selected
  `NavigationBar` item, chips, every filled button that is not the
  primary action, spinners, and the download bar follow it with no
  override. Links and the TV focus ring take `OnAir.colors.link`. Ink
  (the brand `primary`) is the primary action, set by hand through
  `OnAir.colors.play` (`playButtonColors()` on a filled button): Play
  and Pause on the player and the mini player, Play on Detail, Listen
  through, the progress line and the scrubber (the player's and a play's
  mix), the slot on the air (a 4 dp leading edge), and Listen live and
  Listening live. Red (the brand `record`) means recording and nothing
  else (owner, 2026-10-29: *"Red means recording."*), through
  `OnAir.colors.record` (`recordButtonColors()`): Start recording, the
  record control, and "Your line" while the microphone is open. M3's
  `tertiary` holds the red, so no default component reaches it, and
  dynamic color never changes `OnAir`. Genre hues are content: a series
  row's 4 dp leading mark (`OnAir.genre(key)`, the border color for a key
  the palette does not name), never a button, a tab, or a link. Tab icons
  are unchanged. `ColorRolesTest` fails on the red reached any other way
  or outside the files where recording happens (`StudioUi.kt`, `ReaderScreen.kt`, `ReaderRoom.kt`, the sound files, `MicCheckView.kt`), on a non-blue M3 `primary`, and on a
  token genre with no mark.
- **§6.2 Six type levels** (`AppTypography`, `ui/theme/Type.kt`):
  `displaySmall`, `headlineSmall`, `titleMedium`, `bodyMedium`,
  `labelMedium`, `bodySmall` with tabular figures. `displaySmall` and
  `headlineSmall` set the bundled Big Shoulders Bold (`res/font`,
  Decision 060); the rest set the system face.
  Refuse a seventh; `TypeLevelsTest` fails on any other style named.
- **§6.3 Icons are Material Symbols** (R-ICON-1); the skip icons are
  Media3's own.
- **§6.4 Haptics use the one taxonomy**, mapped in one place
  (`ui/Haptics.kt`, `Haptic`): `selection` on a tab, season, or filter
  change, when "Your line" begins, and on the mix's Play and Pause;
  `success` when a download finishes; `error` when "Download failed",
  the player's problem line, a plays refusal line, or "Tonight could not
  load." appears.

- **§6.r The label is the default art** (Decision 081; the shared rule is WEB-DESIGN §6.4r, R3a
  §3.4). Wherever this doc names the typographic card, the title block or the initial as the art
  of something without a picture, that art is now **the label**: a flat transcription disc drawn
  natively (Compose `Canvas`) from the same `labelSpec` goldens as the web (`cross-platform-determinism`):
  genre board, a run arc on the 1930-1962 dial, the monogram or the episode's date on the label,
  network · decade on the rim at tier L from `series.network`; a finished ear drama's part-hue rim;
  a person's groove ring; a stage play's **label, a printed page** (B31 2.1, WEB-DESIGN 6.4r: the form's board from the row's
  `hue` else neutral, the monogram from the left, a column per speaking part with one dimmer column for the rest, the era ruler at
  M and L, "SURNAME · LIFE YEARS" at L; `LabelSpec.make` with the shared `playPage` goldens, `LabelSpecTest`, three mutants that must
  fail; *replaced* 2026-11-26: "a play's script page with voice-band rules"). **A play's window** leads with a picture of the play
  only (`picture.kind` work, production or book; `PlayRow.windowPicture`) in tiles, rows and rails; a title page or an author's
  portrait leads only the play's own page head (`PlayRow.pageLead`). A picture that passes the
  size floor always wins, and the two never share an object's slot. Networks and sponsors are names
  in our type, never logos; user-made ear dramas never take an uploaded picture. The media notification and Android Auto show the episode's label as the session art. Built in
  Round 3 V4.
- **§6.5 One text field.** **A text field is the app's own field** (owner, December 2026; DESIGN-REVIEW-1.3.30 S1; the same rule in iOS-DESIGN §6.6, macOS-DESIGN §6.4, ANDROID-DESIGN §6.5 and WEB-DESIGN §6.6): surface fill, a 1 pt controlBorder edge, the control radius (8), 48 tall (44 on the web and 32 on the Mac), body text, the prompt in textMuted. A button beside it is the same height and 8 away. Focus changes the edge to the link color at 2. A field that takes a line of text spans its column; it is not a button, so iOS-DESIGN §3.6d's 375 limit does not apply. The system's own look stays only where the system draws the container: `.searchable`, an alert, and a `Form` row. Android does not meet this yet (§12).

## §7 States and accessibility

- **§7.1 Every query has four states** (`Loadable`): Loading (a labeled
  spinner), Ready, NoCatalog ("No catalog on this device yet.", or "You
  are offline." when the device has no network, Try again), and Failed
  ("The catalog could not be read.", Try again). An empty result is an
  `EmptyMessage` sentence; "This episode is not in the catalog." has no
  retry. Offline is a degraded mode, not a failure (web §7.3): while the
  device reports no network, "You are offline." sits in the flow above
  the mini player, in the neutral color (`OfflineLine`); the
  `appname_force_offline` door holds it for a screenshot.
- **§7.1a One empty state: the fact and at most one action** (P4,
  2026-10-28). The rule it serves (AGENTS.md, owner): "Only essential
  words on screen. A caption must be a refusal, a warning, or a fact the
  person cannot discover by looking." `EmptyMessage(text, action =
  EmptyAction(label) { })` (`ui/Components.kt`) is every empty state: the
  sentence and, when one helps, one tonal button. It never replaces
  navigation: an empty Library side shows "Nothing played yet." with Search
  (it selects the Search tab, with the `selection` haptic) under the side
  control, and the foot (Account and preferences) below, signed
  in or out. Search with nothing matching its filters offers "Clear filters". No
  results echo the query, "No matches for “{query}”.". On a TV the
  action takes the D-pad focus (`ClaimTvFocus`), except Browse's, which
  leaves the focus on the chip just pressed (`claimTvFocus = false`).
- **§7.1b No hints**, as iOS §7.5: each candidate repeats a visible
  control (Detail's "Add to queue"), and Search finding words
  said in an episode belongs in the search placeholder (the owner's copy
  call). No dismissal store, no "Show tips again"; Android has no
  Settings screen to hold one (§4.11).
- **§7.2 The transcript has its own states**: loading, "You are
  offline." or "The transcript did not load." with Try again.
- **§7.3 TalkBack.** Section headers and the Detail title are
  `heading()`; rows carry `onClickLabel`s; the slider has a description
  and a state ("m:ss of m:ss"); speed and the sleep timer announce their
  value; font scaling applies because every style is in `sp`. On the
  recording surfaces a checkbox is its whole labeled row, and "Your line"
  is said before a microphone opens, never while it is open (§4.19b
  item 6).

## §8 Values

The rights line, the transcript label, and volume leveling are as in
§1.6 and are not reworded. A downloaded file is played, never exported:
no share or open-with action (`ui/Downloads.kt`). Playback prefers the
finished file (`DownloadStore.localFile`); a queued, running, failed, or
partial download never plays. WorkManager runs at most four downloads at
once, and OkHttp follows archive.org's redirect to its storage node. A finished play's mix
is the one file the app shares, and only when the person presses Export
(`FileProvider`, `Plays/` only). Share (§4.12) sends a link, never a file. A device voice is never written to a
file (`StandInNeverStoredTest`). No analytics.

## §9 Stubs that live in the Android build, and parity

- **§9.1 Android Auto** (not declared in the first Play release, DECISIONS 103; `playback/CarLibrary.kt`) is the browse tree the
  service serves: four roots, Continue, Stations, Browse, Downloads (R17).
  Continue lists this device's in-progress episodes as playable nodes
  (title, series and date) within an 8 s budget; Downloads lists the
  finished downloads, newest first, each playing its file; Stations and
  Browse are empty. No artwork. **Up next** (December 2026, G24): an **Up next** folder ends Continue while the
  queue holds anything, listing the queue in order; a headset's or the car's next button asks the player for the next
  queued episode (`Player.COMMAND_SEEK_TO_NEXT`, in the session's overflow slot, disabled with nothing queued), and a
  folder of one episode says "1 episode". Every release with car support waits on Google's
  car review.
- **§9.2 Android TV and Fire TV** are a runtime branch of the one app
  (`ui/Television.kt`, `isTelevision()`), never a flavor. On a TV the
  focused card wears a ring and a 1.06 scale (`tvFocusMark`), never
  color alone, and each tab's screen claims focus on entry
  (`ClaimTvFocus`): Home its first card,
  Stations its Listen live button during the evening (else its first slot),
  Search its field (Browse's filters sit under it, Decision 092), Library its first row. The pushed screens and the
  player sheet claim it too: Detail its Play (tvOS-DESIGN §6.2), a series
  page its Play (on a TV the buttons stand inside the head board), so the page opens on the show's head (R11; 2026-12-26: it
  opened scrolled past the head onto the first episode), a return to the
  page or a picked season a row, the
  transcript its first sentence (each sentence a stop, since a remote has
  no scroll gesture), and the player sheet its Play or Pause. Every
  control on them wears the ring: episode and series rows, chips,
  buttons, the series link, and the player's controls. Share is absent on
  a TV (DEEP_LINKS.md: a TV shares by QR code, not built). On Radio every slot is a
  D-pad focus stop with the ring, gaps included, and a surviving slot is
  one stop that opens Detail, where Play lives (tvOS-DESIGN §4.8). The session stays on so the home screen can show a
  Now Playing card (TV-NP). The banner is the app icon and the name (`tools/make_tv_banner.py`). A TV omits
  sign-in: Credential Manager's sheet and a Custom Tab are phone surfaces,
  and a remote is no way to type an Apple ID. The account row is absent on
  a TV signed out; an account signed in on that device still syncs, as
  `android-tv`, with Sync now, Sign out, and Delete account (§4.11).
- **§9.2b Search's Plays scope on a TV** (was Browse's; Decision 092) (B31 §3.7; tvOS-DESIGN §4.2a is the Apple twin): the TV's Browse gains a segmented row
  Shows | Plays; Plays is the data collections (and the editor's) as focus shelves, each a heading with its rule and count over a
  row of 200 dp tiles (`PlaysScopeTv`, `PlayShelvesTv`), the authors' collections left out; no search, no facets, no scenes, no
  Read and no record door (a TV records nothing); a tile opens the play's page. Loading, "This did not load." with Try again,
  "You are offline." and "No plays yet." are the four states. On a phone and a tablet the plays are Record's.

- **§9.2c TV focus and the 10-foot scale** (December 2026 audit, F7, F8, F22, F39, G22). `tvFocusMark()` goes before `clickable`, never after: the ring observes the focus target beneath it, so one placed after sees nothing (the hero picture, the dial stations, the decade cells, the year bars, the mini player's Play and the Downloads rows each wear it now). A to Z's letters are their own row under the filters on a TV, so the decades stay a few presses away. While something is loaded a TV's rail gains **Now Playing**, which opens the player (speed and sleep are there). Back at the root of Search, Record or Library returns to Home before it leaves the app. On a TV the six type levels run at the 10-foot floor: 40, 28, 24, 24, 20 and 20 sp (`AppTypographyTv`, from the `androidTv` sizes in `design-tokens.json`; never hand-edited). The ring takes the control's own shape: `tvFocusMark(CircleShape)` on every icon button, the shape of the chip elsewhere, `shapes.medium` otherwise. **Back lands on the item the viewer left** (F6): a page notes the row that held focus (`TvFocusMemory`, `tvRemember`), and when it is composed again with the page still on a back stack it scrolls to that row and claims it, else the default; `AppRoot` forgets a page once it leaves every back stack, so a fresh visit starts at the default. Built on the series page's episodes, a person's page, and Home's Continue rows and Start a show and By length tiles; Not yet: Search results and Browse's grid (each still claims its default). A TV's first launch draws the hero's box at once (a kept height, else 240 dp) with no spinner; the box fills when the evening arrives. Back stays layered by the parts that own it: the sheets (Now Playing, Up next, Listen together) take it first, then the navigation stack, then a tab root returns to Home, then the system leaves the app.
- **§9.2a The TV safe area and the focus claim** (2026-11-14, from the
  Google TV Streamer check; owner: *"The android tv should be available
  too. Are you testing features on everything?"*). On a TV the whole app
  sits inside a safe area of 48 dp at each side and 27 dp at the top and
  bottom (Google's TV layout guidance: 5% of the 960 x 540 dp screen, so
  96 x 54 px at 1080p), applied once around the tab surface
  (`TvSafeHorizontal`, `TvSafeVertical`): the rail, every top bar, the
  rows and chips, and the mini player are inside it, and the background
  still fills the screen. A focused control at least 400 dp wide wears
  the ring without the 1.06 scale, so a wide row never grows under the
  rail or into the cut. Initial focus (`ClaimTvFocus`) is requested where
  the target is drawn, once its content has loaded, every frame until it
  takes, and never after the listener has pressed a key since the screen
  opened (`TvFocusClock`): a claim that waits on data must not pull focus
  back from the rail. Surprise claims its first Play. Down from Home's
  On the air row lands on Listen live, not All stations. Home keeps its
  rows across navigation (`ScreenMemo`), so Back draws it at once.
- **§9.3 Wear OS** (`android/wear/`) is Continue, saying "Waiting on the
  phone" until the phone hands its history over; minSdk 30.
- **§9.4** Update `PARITY.md` in the same change set.

## §10 Traps this codebase has already paid for

- **§10.1 Every query keys on `dbVersion`** (`rememberCatalogQuery`), or
  a screen shows yesterday's catalog after a swap.
- **§10.2 A recreated Activity must not reopen the launch doors**
  (`savedInstanceState == null` in `MainActivity`).
- **§10.3 Fire OS can report a normal UI mode on a TV**, so
  `isTelevision()` also checks the launcher's feature flags.
- **§10.4 A credit's position is its key** on Detail: one person can hold
  two roles on one broadcast.

**R14 Dates and recordings never show raw archive text** (owner, 2026-10-31: *"We want to be both unambiguous and well designed. Spelling out the month (or abbreviating it for space) is far better."*; AGENTS.md: raw upload text never shows). `formatAirDate` is the one formatter for rows, event lines, the media session and Android Auto ("Sep 17, 1949" in the device's medium format, "Sep 1949", "1949"); `formatAirDateLong` is the long form for Detail. Recordings (the section is now named Recordings, not Versions) are named by `RecordingLabel` (`recordings.label` behind a column-exists guard, else its kbps and length, best copy marked); the archive.org identifier never renders. `AirDateTest` and `RecordingLabelTest` fail on an ISO shape or an identifier-shaped label.

## §11 Deliberate inversions

- **§11.1 Play never opens the player.** Like iOS, Play on Detail
  starts the audio in place; tvOS focuses Play and opens Now Playing
  (`docs/tvOS-DESIGN.md` §6.2).
- **§11.2 The transcript is a pushed route**, where iOS uses a sheet,
  the Mac a window, tvOS a full-screen reader, and the web a closed
  section. Same label everywhere.
- **§11.3 Predictive back pops the stack**; iOS's swipe back is a fixed
  animation.
- **§11.4 The media session stays on on a TV**, the inverse of Archive
  Watch, a video app that turns its session off there.
- **§11.5 Search is the second tab** (Decision 092; was the fourth, after Browse), before Record and Library;
  Apple's `role: .search` lets the system place it.
- **§11.6 Listen live on a TV starts in place**, as Play does (§11.1);
  tvOS opens Now Playing full screen (tvOS-DESIGN §4.8). Android TV's
  player is still the phone's sheet (§12).

## §12 Open (what the code does not yet meet)

- **One text field (§6.5) is not built.** Fields are still raw `OutlinedTextField`s; the Join sheet's field is one of them (DESIGN-REVIEW-1.3.30, package 3).

- **What leads (PLAYS-DESIGN §2.16), P07b.** Built: `plays/PlayLead.kt` (`PlayLead.of(recorded, held, take)`, `PlayLeadTest`) decides the one ink button of the local and the shared cast sheet (`CastRow`, `SharedCastRow`, `ListenThrough(lead = ...)`); `PrimaryButton` (ink) and `RecordButton` (red, Start recording in a room) in `ui/Components.kt` replace the bare blue `Button` in the make flow; Your parts leads with Record on the first part with a line not sent and says "{n} of {m} sent"; the microphone check says "Say a few words." while it waits; Step is where a first session starts; a scene card leads with the microphone glyph and "Record" in its description; the part grid is one column under 400 dp or above font scale 1.15; with no sound pack the board is "Your sounds" with no search or chips; Library says Recorded. Built since (December 2026, H7 Android): the room's mode row (A26); a labeled **Record** always in the reader's bar, which asks for the part first when none is chosen (A28); the reader's top bar keeps Contents and Text and moves Voices, Marks and Search into **More** under 600 dp (A29); the Text sheet's Layout is disabled and reads Pages while the studio draws pages (A34); **Add a sound** in the Sound part's dock, at the line in view (A35); deleting an own sound asks and names the cues that use it (A36); **Rename** and **Delete** in an unfinished script's bar overflow (A38); Add a script says "There are no words." for a text of only spaces (A39); Library's Marks row removed (A42); "The recording is on {name}\u2019s device." on a shared production's page when every line has a take and this device cannot make the file (`PlaysShare.recordingElsewhere`). Not built yet: the invitation's signed-out reason, the invite link row first, Library's "Shared · n lines to go". Built since (December 2026, P11 and P07b leftovers): the words sweep (`tools/test_make_words.py` passes on Android, which left `tools/parity_pending.json`; an ear drama is never a "production" on screen); deleting one take asks "Delete take N?"; a line that printed its speaker once and is then given that speaker's part moves the name into the label ("BEN: Only me." is spoken as "Only me."; Apple and the web have the same case in `apple/Core/Plays` and `js/own-core.js`, not changed); a nameless person is "Someone"; a row of Record's Yours and Library's On this device ends with the day it was made, so rows of one title can be told apart; a download that misses once is tried again after 2 s in the worker, and WorkManager's backoff is 10 s; typed Search with a filter reads its episode list in SQL (the facet counts still come from the wide read); Account notices say "Sign in again." or "The server is not answering. Try again in a moment." (no status number); Export my data has a busy state and one save sheet; radio mode with nothing loaded closes, and its Reduce Motion is read live.

- **Stations has not run on a device.** Listening live, a slot starting at
  its own time, and each event that stops it are proven in
  `RadioTests` on the JVM, not yet heard on the Pixel or a TV.

- **Device pass 2026-12-19** (`docs/audit/2026-12/DEVICE-PASS-ANDROID.md`): the Google TV and the Fire TV ran Home, Search,
  a series and an episode page, Library, radio mode, the phone-only link screen and Show a reading (two defects fixed: Home's
  hero plate is capped on a TV, `ItemLead.hero`; Back from a TV's keyboard moves focus down, `TvFocusDownWhenKeyboardCloses`).
  The Pixel 8a was behind its lock screen, so everything below that needs a phone has still not run.
- **Plays has not run on a device.** The microphone, the route check,
  echo cancellation, the engine voices (and API 29's zero-volume
  collection), the AAC mix, and the share sheet are built from the
  documentation and wait on the Pixel 8a and one Samsung (PLAYS-DESIGN
  §4.4). The bleed threshold is Apple's unmeasured 0.5. The microphone
  guard of 2026-12-18 (§4.19b) is in the same state: exclusive audio
  focus, the silenced-capture callback, a call or an alarm mid-take, the
  screen staying awake, the permission prompt's two kinds of no, and
  TalkBack's "Your line" have run only against fakes on the JVM.

- **Shared ear dramas (§4.16) have not run on a device or against a
  deployed Worker.** `PlaysShare` is proven on the JVM against a fake
  transport (`PlaysShareTest`); `PlaysApi` and the Compose screens are
  built from the Worker's documentation. The app's one OkHttp client keeps
  its 10 second read timeout, which a 45 MB take upload may outlast on a
  slow link; nothing measured it yet. The manifest's `eardrama://` and
  https filters stay off (§3.4), so an invite link opens the app only once
  they are on.
- **The sponsor reaches Detail from the next published catalog**: the
  projection now computes `sponsor` per episode (§3.1,
  `catalog/tools/sponsors.py`); §4.4 still probes for the column, so an
  older catalog shows none (Apple likewise).
- **On a TV the pushed screens and the player sheet are the phone's
  layouts**, with focus claimed and the ring (§9.2), not a ten-foot
  design; none has run on a TV. The player is still the sheet (§11.6).
- **A TV cannot share**: DEEP_LINKS.md's QR code of the https twin is
  not built.
- **The `eardrama://` and App Link filters are off** in the manifest
  (§3.4); `DeepLink.parse` routes both once they are on.
- **The queue verbs are the web's** (`WEB-DESIGN` §4.5, §4.7): add to the
  end (an episode already queued moves to the end), remove, move up or
  down (`QueueEdit`, written through `UserStore.enqueue` and the like).
  Detail carries an "Add to queue" / "In queue" button under Play; a
  long-press on any episode row opens a menu with "Add to queue" or
  "Remove from queue"; Library's Up next swipes a queued row away to
  remove and its long-press menu adds Move up and Move down.
  `PlaybackEngine.queueChanged()` rebuilds what follows the playing
  episode by the same `PlaybackQueue.after`, so "Up next" matches. The
  verbs only order what the person chose; what plays next is Decision
  067's, untouched. A started episode's long-press menu adds **Mark as played**
  and **Remove from Continue** (`UserStore.save` to the end, `UserStore.forget`;
  both sync; each offers **Undo** in the bar at the foot of the screens, `ui/UndoBar.kt`, which puts the position back); Home shows three Continue rows and "All N"
  to Library (F19).
- **Home draws from disk** (H4, F13): the published shelves and the height the top block last took are kept on disk
  (`HomeSnapshot`, `ed.home`); a cold start draws the shelves at once and reserves the hero's height while it loads, the
  fresh read replacing them. The hero's own stations and tonight files were already kept; offline with nothing kept, the
  hero is absent rather than an error row beside the app-wide offline line.
- **R10 one Play** (December 2026 audit F10): every Play button on a listening
  page is `PlayButton` (`ui/Components.kt`): the ink fill, the triangle, the
  standard 8 dp icon gap, one line of words. A page does not draw its own.
- **Episode rows say where the listener is** (F18): `EpisodeListItem` reads
  `UserStore.progress` and `DownloadStore.records`; the length slot shows a
  check when finished, "N min left" when started (`RowStatus`), and a small
  download glyph before it when the file is on the device; TalkBack hears
  "Played" and "Downloaded".
- **Home from disk** (F13): `ApiClient` keeps the last tonight.json and
  stations.json in the cache directory (`homeCache`), and the hero draws from
  them at once on a cold start while the fetch replaces them. The shelves
  below still load from the catalog behind their own spinner (not persisted).
- **Typed search with a filter** (F14): the query's matches are read up to
  10,000 episodes and narrowed in `SearchNarrowing`, counted over the same
  matches; moving the facets into SQL would need every count in one
  `facetClause` and is not done. A query with more than 10,000 episode matches
  is the case that is still cut.
- **Player state kept** (F24, F26, F27, F29, G10): the sleep timer's choice is
  checked in its menu and its moon is blue while armed ("End" beside it for
  End of this episode); the speed's choice is checked and kept in the `player`
  preferences (`PlaybackEngine.chooseSpeed`; rooms and read-alongs use
  `setSpeed` and are not kept); a minutes timer that ran out while paused counts
  again from Play (`SleepTimer.renewIfLapsed`); a killed app that comes back with
  the player sheet open and nothing loaded draws no sheet; the media
  notification's tap opens Now Playing (`InboxRequest.OpenPlayer`); the Level
  volume toggle is disabled while a Cast receiver plays (the receiver is not
  leveled).
- **Large text and small screens** (F34, F35): the A to Z rail sizes each slot
  to the height it has and draws every other letter under 12 dp a slot (TalkBack
  keeps every letter as an action); the date block and the station tile grow with
  the font scale (to 4/3 and 3/2) and the date block drops its month line above
  1.3.
- **Sign-in has not run.** The Worker is deployed (`/v1/health`, 2026-10-30)
  but the ids are placeholders (docs/WORKER.md, Needs Ben). Apple on Android also needs
  the return page at `https://eardrama.org/auth/apple/`, which forwards
  its fragment to `eardrama://oauth/apple`; it is not built. Google needs
  an Android OAuth client for `app.eardrama` with the Play signing SHA-1
  (and `app.eardrama.debug` with the debug key) in the project that owns
  the Web client id.
- **Listen together has not run** (§4.13). Sign-in is not set up,
  so every build says it is not available; the room, drift correction,
  and handoff are proven in `ListenTogetherTest` and `RoomProtocolTest`
  on the JVM against a Worker built from `room-protocol.js`, not yet
  heard across the Pixel, an iPhone, and the web (LOOP-PLAN M6's play
  gate). A guest's notification and headset buttons still pause; the
  next read puts the guest back with the host.
- **Tab icons differ from Apple's** (Headphones and Radio against
  `play.circle` and `square.stack`).

**E1 rules (2026-10-30, D4 review).** The player sheet carries one nowrap row of Add to queue and Share under the controls (the Detail page's `QueueToggle` and `ShareButton`; Share is not offered on a TV). Stations after the evening ends: Tonight's button reads Replay. Library carries an "Export my data" row (absent on a TV) that opens a sheet of Save everything (JSON) and Save history (CSV), written through the system save sheet (docs/EXPORT.md). The rights fallback computes its year from the calendar.

Bring the next change back to a rule here, or bring a new rule first.

- **§4.23 Adding a script and casting by ear** (Decision 088.3; PLAYS-DESIGN §13 binding on what they do, WEB-DESIGN §4.21 and
  §4.22 the siblings; R4 §7.6). Code: `ui/screens/OwnAddScreen.kt`, `OwnPartsScreen.kt`, `OwnSheets.kt`, `EarScreen.kt`;
  `plays/OwnScript.kt` (the grammar), `OwnScripts.kt` (what is kept), `EarCore.kt` (what is lit, heard and tapped). Not on a TV:
  no entry, and a script sent to one opens nothing. Full screen, as the reader: the tab bar and the mini player step aside.
  1. **Add a script** (`Route.AddScript`, pushed on Record): a `TopAppBar` with Close and **Next**; an `OutlinedTextField` for
     the title and one for the text, **Paste** (the clipboard, at the cursor) and **Open a file** (`OpenDocument`: Word, OpenDocument, RTF,
     web pages, text, and PDF so that it can say why it is not read; H11). `plays/ScriptImport.kt` is the port of
     `js/script-import.js`: a `.docx` and `.odt` through `ZipInputStream` and `XmlPullParser` (an entry inflating past 32 MB is
     refused), an `.rtf` and `.html` by the web's tokenizers, the kind found by its bytes before its name. The text lands in the
     Script field as if pasted (the title from the file name when the Title is empty) and the count runs. A file over 5 MB says
     "That file is over 5 MB."; a damaged one "That file could not be read."; a PDF "Copy the text from the PDF and paste it."
     (no reader of a PDF's text ships with Android). The empty Script field shows `ANNA: Who is there.`, `(A knock.)`,
     `BEN: Only me.` as its placeholder; Next continues when no part is found.
     A text shared from any app (`ACTION_SEND` `text/plain`, its words or its file) and a text file opened from one
     (`ACTION_VIEW` `text/plain`) land in the inbox the root drains and open the same page; nothing is read past the cap
     (`OwnText`, twice 400,000 bytes), so the cap holds before any parsing. Text over text already there asks "Replace the
     text?". The foot is one caption: the count and, once it is true, "Kept on this device"; refusals stand there. The fields
     are never saved state (400 KB would not fit the system's bundle): the draft on disk is.
  2. **The parts page** (`Route.OwnParts`): Back, the title over its count (a tap renames), Undo, **Done**; the strip
     ("2 lines have no part", Next); `InputChip`s in a `FlowRow`, four (eight from 840 dp) then "N more", and **+ Part**; the
     lines as the reader draws them (the name in its hue over its words, `PlayPage.layoutOf` with no emphasis rule) in one
     `LazyColumn` keyed by line. A No part line is a dashed box in the warning color with its two nearest speakers, Direction
     and More. A line opens a `ModalBottomSheet`; **from 840 dp wide a standard side sheet** beside the lines, which stay in
     reach. The cut is a tap between two words; to TalkBack and a keyboard it is a slider over the gaps. A step announces
     itself (a polite live region) and the haptic is `selection`, or `error` with a refusal.
  3. **An own script's page** is the play's page (§4.9) with the kicker "Your script": Record this, Read; its Parts; "Added by
     you · Kept on this device" (or "Automatic transcript", a link to its episode), "This script can't be published.", then
     Edit, Save as text (`CreateDocument` `text/plain`) and Delete (an `AlertDialog`). **Read together** is here (item 8); once a
     production of it is shared the page says "Shared" in place of "Kept on this device" and **Edit a copy** takes Edit's place
     (item 7). Casting by ear's **Delete** and the parts page's stand in the sheet or menu the title leads to, for a script not yet
     Done: the title's dialog on the parts page, a **More** menu on the casting page (Material's own overflow; the web's title button
     has no twin here), each asking "Delete {title}?" and keeping nothing more for it once asked.
  4. **Casting by ear** (`Route.Ear`, from **Record this** on an episode with a shown transcript whose times were read, or begun
     here, and no castable script) uses the session's own Media3 player, held to the episode (`PlaybackEngine.hold`): at the
     page's speed (0.75x at first, then the last chosen here, never the person's own), nothing queued after it, no other copy
     tried, no saved place moved by a line played on its own; leaving lets go and what is playing plays on. The parts dock above
     the transport, and are a rail from 840 dp with each part's count and a play button. The lit line is outlined in ink and
     followed; the person's own scroll stops that, with **Back to the line**. A hardware keyboard's 1 to 9, Space, Left, U and
     Ctrl+Z; a `selection` haptic when the part changes. The lit line is announced only while paused. A Listen Together guest is
     told "Leave Listen together to play this."
  5. **Storage**: `filesDir/Scripts/<id>/` (`doc.json`, `row.json`, `script.json`), a folder swapped whole so a full disk or a
     kill never leaves half of one; `Scripts/draft.json`. Beside `Plays/`, which is untouched. A folder a newer version wrote is
     left as it is and not listed. Never backed up off the device (`allowBackup` is false).
  6. **States**: loading, the spinner; a script not here, "This script is not on this device."; a failed read, "This did not
     load." with Try again ("You are offline." with no network); "No lines." with Undo in reach; a write that fails, "This
     device is out of space." or "This device could not save it." above the page with Try again, the work kept on the page.
  7. **Sharing** (R4-5; PLAYS-DESIGN §13 items 11 to 16; docs/WORKER.md "Own scripts"; code `plays/OwnShare.kt`, `SharedPlays.kt`,
     `ui/screens/OwnShareUi.kt`). **Share** on an own script's production is the play's, and one caption under it says who can
     read it ("Only people you invite can read this script."; a class's "Only this class can read this script."; to a member,
     "Only people invited can read this script."). It asks for an account first ("Sharing needs an account.", the sign-in row).
     The Worker makes the production (`own: true`, the title, the cast sheet), then the text goes once as canonical JSON. A sending
     that may pass later (no network, a full server, a busy one, signed out) leaves the production shared and the cast sheet reads
     "The script was not sent." with why, **Try again**, and no Invite; one that never can (too long, another revision, removed)
     undoes the share and says so where Share was. `already_there` is success. What is shared is **frozen** on this device
     (`OwnScripts.freeze`; a page that opened it before gets "This script is shared." instead of a write): its parts page opens its
     page, and **Edit a copy** (a new script, the same lines' ids, no takes, "{title} (copy)") stands where Edit was. A removed text
     reads "This script was removed." (by the owner no part is taken; with the bringer's account gone members go on). **Report
     script** (a member who did not bring it) offers Copyright first, then the usual reasons, and ends in "Reported. This production
     is hidden from you." with this device's copy left to delete. **Publish** is never drawn for one: "This script can't be
     published." stands in its place, and "This play cannot be published." where any other cannot. Nothing lists, searches or
     recommends a shared script.
  8. **One resolver for the script of a production, invite, class, seat or room** (`OwnShare.Resolver.scriptOf`). A catalog play
     is the library's at the recorded revision. An own script is the production's own copy, then this device's script at that
     revision, then the Worker's by that door's key (`x-invite`, `x-seat-key`, `x-read-key`, the member's own sign-in), drawn only
     when its SHA-256 is the revision, it is canonical, the core keeps it and it matches the cast sheet the door knows (an invite's
     parts and line counts, a record's parts and takes, a room's cursor and claims, a seat's casting); else "This script did not
     arrive whole." with **Try again** (none for a removed one). A joiner's copy is made in their production's folder, and
     recording, relay, listen through and export read that. **Read together** on an own script asks once ("Share {title}? People who
     join the reading can read it."), uses the production already shared if there is one, and opens a room that carries it.
  9. **A class** (December 2026 audit A03, A07, 2026-12-19): the class page is ordered by the period: the code (Show code, Share link),
     the school's approval, each production as a card (**Start reading**, or **Rejoin reading** while the room it opened this run is held;
     **Casting**; **Open**; **Listen through** once every line is in; the lines recorded by seat), **New production**, takes to review,
     Seats (a Seat cards class adds **New PIN** to each row and **Print seat cards** under them), Class (Change date, Export class, Delete class, **Way in**, **New code**, which asks "Give the class a new code? The old code stops working.", the old code opens nothing and held seats
     keep their keys). **New production** opens the Record finder in pick mode (`RecordScreen(pick = PlayPick)`: search and facets, the
     teacher's own finished scripts first, no rails, Join or Today's scene) and lands on that production's casting: the cast comes before
     the reading, and starting a reading never makes a second production. A class leader's room bar has **Casting**. A taken seat is
     refused with the Worker's sentence ("Someone is already in on another device."); only the teacher releases it (no Move here).
     Removing a seat asks first. Takes that pass through are kept on this device by `ClassInbox`, which asks for one only once this device has that play's production to keep it in (December 2026 audit W03). The teacher's own scripts stand after the plays in the finder; a class production of one is made with its
     title, the text goes after it, a text owed shows "The script was not sent." with Try again beside that production, a removed
     one "This script was removed."; a seat fetches the text with its seat key and sends none; **Export class** adds each kept
     script's lines from this device (what did not load is named). A class script is never published ("This script can't be
     published.").
  10. **Casting by ear**: **Rename** stands under + Part (a part's name on every line of theirs and in its place in the order; a
     name another part has joins the two; one Undo takes it back; refused where a line it moves has a take).
  11. **Large text**: when the widest tab label no longer fits its tab as a whole word the bottom bar shows its icons alone, each
     named for TalkBack (`TabLabels.fit`; the rail keeps its labels); a play's label puts its "+N" clear of its bars
     (`LabelSpec`, the web's formula); Add a script's Next judges the built canonical size, not only the raw text's; a part's color
     is `PlayScript.partHue` on every page (the parts page counts the same parts in the same order); Defaults never pick a novelty
     voice (`VoiceCasting.NOVELTY`, off unless ticked).- **§4.22 Student privacy** (Decision 084, PLAYS-DESIGN §12.12; `ui/screens/PrivacyUi.kt`, `plays/AgeGate.kt`). The teacher's class page ends with **Class** (Ends {date}, **Change date** in the Material date picker bounded today to 400 days ahead, **Export class** through `CreateDocument("application/json")` as "{class name} export.json", **Delete class** in an `AlertDialog` whose confirm is in the error role) and an under-13 class without approval is headed by **School approval**. The class list shows "Deleted {date} unless opened". A class publish adds the two confirmations. The age question ("What year were you born?", a year list with no default) comes before Share, Invite, Take part and Publish / I agree, outside a class; only the Boolean is kept in preferences `ed.over13`. A director's **Delete for everyone** is offered only while the production has no archive job. Roborazzi `android-*` frames in `docs/research/design/img/privacy/` (`PrivacyRenderTest`).
