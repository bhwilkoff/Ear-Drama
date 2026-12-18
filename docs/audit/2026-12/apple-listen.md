# Apple listen-side audit (iPhone, iPad, Mac, Apple TV, CarPlay, Top Shelf, watch stub)

Read-only source audit, 2026-12-18. No build, no device. "certain" follows from the code; "suspect" needs a device.
Paths are under `/Users/bhwilkoff/Documents/GitHub/Ear-Drama/apple/` unless they start with `docs/`.

## Flow map

Order a new listener meets them. Button names are the strings in the code.

**Shell**
- iPhone/iPad tab bar or sidebar: `Home`, `Search`, `Record`, `Library` (`iOS/ContentView_iOS.swift`, names in `Core/Store/AppStore.swift`).
- Mac sidebar: the same four; menus `Go` (Home ⌘1, Search ⌘2, Record ⌘3, Library ⌘4, `Surprise` ⇧⌘S, `Search` ⌘F, `Back` ⌘[), `Controls` (`Play`/`Pause`, `Back 15 Seconds` ⌘←, `Forward 30 Seconds` ⌘→, `Speed`, `Sleep Timer` > `Turn Off Timer`, `SharePlay`/`Leave SharePlay`, `Download Episode`/`Remove Download`, `Add to Queue`/`Remove from Queue`, `Share Episode`, `Automatic transcript` ⌥⌘T, `Radio` submenu, `Show Radio`/`Hide Radio` ⌥⌘R), `Help` (`Ear Drama Website`, `Acknowledgments`, `Privacy`, `Take-Down Requests`) (`macOS/ContentView_macOS.swift`, `macOS/RadioWindow_macOS.swift`).
- Apple TV tab bar: `Home`, `Search`, `Library`; a trailing Now Playing entry (the episode title) on every tab root (`tvOS/ContentView_tvOS.swift`).

**Home** (nav title `Ear Drama`; `Shared/ListScreens.swift` `ListenScreen`, `Shared/HomeOnAir.swift`, `Shared/HomeRows.swift`, `Shared/HomeBrowse.swift`; TV: `ListenScreen_tvOS`)
- Hero "ON THE AIR · Tonight in 19xx": `Listen Live` / `Listening Live`, `All Stations`. Toolbar (iOS only): `Surprise`. TV hero adds `Surprise`; with nothing on air `Resume` or `Play`, `Details`, `All Stations`, `Surprise`.
- Dial of stations (no heading). `Continue` rows with a round Play. `Made here` + `All`. `Start a show` chips. `Record a play` (other auditor). `By length` chips. `Most heard voices` + `All`. Day board `This day in radio`, then "{Month day}, {year}" grid with `All N shows that night` / `Fewer shows`.
- Failure: `Tonight could not load` + `Try Again`; `Catalog unavailable` / `It downloads when you are online.` + `Try Again`.

**Search** (title `Search`, prompt `Titles, people, spoken words`; `SearchScreen`, `SearchResultsList`; TV `SearchScreen_tvOS`)
- Scope: `Shows`, `Voices`, `Ear dramas` (TV adds `Plays`).
- Chips (iOS/Mac): `Clear`, `Genre`, `Decade`, `Network`, `Has a script`, `Sort: Popular|A to Z|Most episodes|Oldest first`. TV: `Genre` menu (`Any genre`), `Sort` menu, `Clear`, `By decade`, "{N} single recordings"/"{N} shows" toggle, `Show more`.
- Grid heading: `Most downloaded first` / `A to Z` / `Most episodes` / `Oldest first`; `Show more`.
- Result sections (iOS/Mac): `Your Scripts`, `Series`, `People`, plays, "Aired …", `Episodes`, `Add a Script`, `Automatic transcript`. TV shelves: `Shows`, `People`, aired, `Episodes`, `Automatic transcript`.
- Empty: `Nothing matches` + `Clear Filters`; `No matches for “q”` + `Clear Filters` or `Add a Script`.

**Series page** (`SeriesScreen`, `Shared/ItemHead.swift`, `Shared/PageParts.swift`; TV `SeriesScreen_tvOS`): `Follow`/`Following`, `Share`, toolbar `Download` menu (`Download All Episodes`, `Download {season}`, `Remove Downloads`), `More`/`Less`. TV: `Play`/`Resume`, `Follow`/`Following`, the genre name. Not found: `Series not found`.

**Episode page** (`EpisodeScreen`; TV `EpisodeScreen_tvOS`): `Play`/`Pause`, `Add to queue`/`In queue`, `Download`, `Share`, `Automatic transcript`, `Record This`/`Read the script` (other auditor), `Cast and credits`, `Recordings`. Download row: `Downloading` + `Cancel Download`, `Downloaded · size` + `Remove Download`, `Download failed` + `Try Again`. TV: `Play · 29:30`, `Add to queue`, `Transcript`, `Share` (QR sheet with `Done`), `Cast and credits · N`, `Recordings`. Not found: `Episode not found`.

**Person page** (`PersonScreen`; TV `PersonScreen_tvOS`): toolbar `Order` (`Oldest first`, `Newest first`); TV one button reading `Oldest first` or `Newest first`; shelf `Shows`.

**Now Playing**
- iPhone sheet / iPad panes (`iOS/PlayerViews_iOS.swift`, `Shared/PlayerControls.swift`, `Shared/QueueViews.swift`): `Close player`, `Add to queue`/`In queue`, `Share`, `Automatic transcript`, `Radio`; show name link; scrubber; back 15, Play/Pause, forward 30; options row: speed `1×`, `Sleep`, `Level volume`, `SharePlay`, `AirPlay`; `Next: {title}`; `Next story`. Below: show row, `On the air`, `That night on the radio`. iPad pane sections `Up Next`, `Queue`, `On the Air`.
- Mini player (iPhone): title, Play/Pause.
- Mac transport bar (`TransportBar_macOS`): the same controls as icons, plus `On the air` popover.
- TV (`NowPlaying_tvOS`): back 15, Play/Pause, forward 30, speed, `Sleep`, `Level: On`/`Level: Off`, `Radio`, `Add to queue`/`In queue`, `SharePlay` (in a call), `Next story`, `Transcript`, AirPlay.
- Sleep dialog `Sleep timer`: `End of this episode`, `15 minutes`, `30 minutes`, `45 minutes`, `1 hour`, `Turn Off Timer`, `Cancel`.
- Radio mode (`iOS/RadioMode_iOS.swift`, `Shared/RadioModeStage.swift`, `Shared/RadioView.swift`, `macOS/RadioWindow_macOS.swift`): `Close player`, `Radio` menu, the set's knobs.

**Stations** (title `Stations`; `Shared/RadioScreen.swift`; TV `tvOS/RadioScreen_tvOS.swift`): rows `Tonight in 19xx` and each genre station (whole row listens; state `Listening live`); heading `Tonight in 19xx`, `Year` picker (TV `Year 19xx`); slot rows with Play; gap runs; `Schedule: …`. Empty `No evening is published for today`; failed `Tonight could not load` + `Try Again`.

**Surprise** (title `Surprise`; `Shared/SurpriseScreen.swift`, `tvOS/SurpriseScreen_tvOS.swift`): `An episode` + `Play`, `An evening` + `Play`, `A play`; toolbar `Shuffle`. TV: `Play`, `Details`, `Shuffle`.

**Library** (title `Library`; `LibraryScreen`, `Shared/LibraryPlaces.swift`, `Shared/Downloads.swift`; TV `LibraryScreen_tvOS`): `Listening` | `Making`; `Up next` (+ `All N`, `Edit`), `Shows you follow`, `History`, `Downloads`; foot `Account and preferences`: `Account`, `Voices`, `Radio`, export, `About Ear Drama`. Empty: `Nothing played yet` + `Search`. Pushed: `Up next`, `History`, `Downloads` (`Remove`, `Remove All Downloads`), `About Ear Drama` (`Acknowledgments`, `Privacy`, `Take-down requests`). TV adds `Show a Reading`.

**Account** (title `Account`; `Shared/AccountScreen.swift`, `tvOS/AccountScreen_tvOS.swift`): Sign in with Apple, `Sign in with Google`, `Sync Now`, `Sign Out`, `Delete Account`.

**CarPlay** (`iOS/CarPlay_iOS.swift`, `Core/Car/`): four tabs, Continue, Stations, Browse, Downloads. **Top Shelf** (`TopShelf/ContentProvider.swift`): `Continue listening`. **Watch stub** (`watchOS/EarDramaWatchApp.swift`): `Continue`, `Waiting on the phone`.

## Archive Watch defect classes: what exists here

Counted in the listen-side files only.

| | iPhone/iPad | Mac | Apple TV |
|---|---|---|---|
| Ways the main button is drawn | 3 (filled rounded rectangle `ActionButtonStyle`; 36 pt filled circle on rows and tiles; `play.circle.fill` glyph in the transport) + one stray `.bordered` (Next story) | the same 3 | 1 (system button) + circular transport |
| Ways to pick a filter value | 5 on Search alone (segmented scope, capsule menu chip, capsule toggle chip, field cell, text toggle); Home adds a single-select capsule | the same | 6 (segmented, 2 menus, `Clear`, `By decade` disclosure, field cell, count-labeled toggle) |
| Corner radii | 3 (4, 8, 12) + capsule + circle | 3 | 3; `12` typed twice instead of `Radius.card` (`tvOS/TenFoot_tvOS.swift:40-41`) |
| Literal sizes outside the type tokens | 1 point size (`LetterJump.swift:20`, iOS 18-25 only); 7 raw system styles on glyphs | 4 raw styles | 1 (`.title2`, transport glyph) |

Classes **present**: choices that give zero results (F9); a set filter with no visible value on the TV (F9); "no matches" on the first letter on the TV (F5); a failed stream that says nothing (F1); a search field that does nothing in one scope (F4); two names for one thing (F16); targets under 44 pt (F8); missing error/empty states (F14, F21); an edge count ("0 min in", F30).
Classes **not found**: filters that silently drop each other (search and browse both combine; `SearchNarrowing`); a pressed chip with no visible change on the TV (the Home chip gains a checkmark); counts that disagree with the grid; a show behind its own episodes (Series/Shows is the first section on every platform); A to Z filing under "The" (`sort_name`); grids that stop short of the margin (`ShowGrid` fills the measured width); stream fallback (retry, then the next copy, `LoadRecovery`).

## Findings

### F1 [major] iPhone: a stream that fails says nothing unless the full player is open
Surface: iPhone and iPad, every row and tile Play button.
Where: `iOS/PlayerViews_iOS.swift:6-39` and `44-92` (mini player draws no error); the only error line is `PlayerViews_iOS.swift:267`, inside the sheet; `iOS/ContentView_iOS.swift:183` fires the error haptic.
What a new user experiences: they tap the round Play on a Home row. The mini player appears, then after the retry and fallback the phone buzzes and the mini player sits on a Play icon. No words. Tapping Play again repeats it.
Why it is wrong: AGENTS.md design system: "`error` always accompanies a surfaced error banner." The Mac's bar and the TV's player show the line; the phone's first surface does not. This is Archive Watch's "a failed stream" class.
Proposed fix: show `player.errorMessage` in the mini player (replace the second line with it, in `semanticError`, with the triangle) and in the tab bar accessory; a tap still opens the sheet.
Confidence: certain.

### F2 [major] Play can do nothing at all, with no message
Surface: all Apple platforms; every Play outside the episode page.
Where: `Shared/Playback.swift:13` (`guard let detail … else { return }`); `Core/Player/AudioPlayer.swift:226-229` (no default recording sets `errorMessage` but leaves `item` unchanged, so the line appears under whatever else is loaded, or nowhere).
What a new user experiences: a row whose episode has no recording, or any Play pressed while the catalog is unavailable, does nothing. If another episode is loaded, its player now reads "No recording survives for this episode." until the next load.
Why it is wrong: a control that silently does nothing; an error attached to the wrong episode.
Proposed fix: rows of an episode with no recording draw no Play (the page already disables it, `ListScreens.swift:971`, also with no reason shown); `PlayEpisodeAction` reports a failure through one app-level line (the mini player's error slot from F1) instead of returning.
Confidence: certain for the code path; how many episodes have no recording is a data question.

### F3 [major] Apple TV in Light appearance: focus rings, AirPlay and Sign in with Apple are white on white
Surface: Apple TV, Search's decade field, A to Z letters, every round face, Now Playing's AirPlay button, Account.
Where: `tvOS/TenFoot_tvOS.swift:40-41` and `331` (`Color.white` ring and plate), `tvOS/ContentView_tvOS.swift:1427-1428` (`tintColor = .white`), `tvOS/AccountScreen_tvOS.swift:21` (`.signInWithAppleButtonStyle(.white)`). Nothing sets a color scheme on tvOS (`App/EarDramaApp.swift:100` is the test door only), and `brandBackground` is `#FFFFFF` in light.
What a new user experiences: on a TV set to Light (or Automatic in daytime) the focused decade cell and letter show only a small scale change, a focused face has no ring, the AirPlay glyph is invisible until focused, and the sign-in button is a white bar on a white page.
Why it is wrong: docs/tvOS-DESIGN.md §6.1 "dark-first" is listed as unbreakable, but the app never makes the TV dark, so the light tokens apply.
Proposed fix: either `.preferredColorScheme(.dark)` on `ContentView_tvOS` (what §6.1 says), or draw the three from tokens (`brandText` ring, `UIColor.label` tint, Apple's style by `colorScheme`).
Confidence: suspect (the code is certain; the look needs a TV in Light).

### F4 [major] Apple TV: typing in Search does nothing on the Plays scope
Surface: Apple TV Search.
Where: `tvOS/ContentView_tvOS.swift:477` (results show only when `scope == .shows`), `489-490` (`PlaysBrowse_tvOS()` takes no query), `tvOS/PlaysBrowse_tvOS.swift:9-14`.
What a new user experiences: with Plays selected they type a title on the remote and the shelves do not change. Voices and Ear dramas both narrow.
Why it is wrong: a control that lies. Archive Watch rule 4, "Filters combine, always."
Proposed fix: pass `matching: query` and keep the rows whose title or author the words begin (`SearchResultsList.plays(_:matching:)` already exists, `ListScreens.swift:1432`).
Confidence: certain.

### F5 [major] Apple TV: "No matches" appears on the first letter typed
Surface: Apple TV Search, Shows scope.
Where: `tvOS/ContentView_tvOS.swift:452` (results start empty), `529-534` (300 ms wait before the query runs), `596-601` (empty results draw the empty state at once).
What a new user experiences: they press one key and read `No matches for “d”` until the results land; with each later key the old results stay under the new words.
Why it is wrong: Archive Watch B13, the same defect. docs/tvOS-DESIGN.md §12 lists "Search has no loading state" as open.
Proposed fix: keep the query the results answer (as iOS does with `searchedFor`, `ListScreens.swift:1315-1326`) and draw a `ProgressView` until it matches.
Confidence: certain.

### F6 [major] Mac: the transport bar holds up to 15 controls and cannot fit the minimum window
Surface: Mac main window, bottom bar.
Where: `macOS/ContentView_macOS.swift:97-184` (one `HStack`, 24 pt gaps: picture, title block min 160, three transport buttons, scrubber min 200, speed, sleep, level, SharePlay, radio, AirPlay, Next story, queue, share, people, transcript), window minimum 920 at `:50`.
What a new user experiences: at the default 1180 the bar is about full; narrowed toward 920 the fixed-size controls push past the window or squeeze the title and scrubber to nothing.
Why it is wrong: docs/macOS-DESIGN.md §2.1 says the window "stops at 920 by 560, so the transport bar never crushes the split view". That was written before queue, share, people, radio and Next story joined the bar. My arithmetic: about 830 pt of controls + 312 pt of gaps + 32 pt padding.
Proposed fix: keep title, transport, scrubber, speed, sleep, AirPlay in the bar; move level, SharePlay, radio, queue, share, people and transcript into one `Menu` (ellipsis) with `ViewThatFits`, the way `ActionRow` already folds.
Confidence: suspect (widths estimated).

### F7 [major] Apple TV: Library's Radio row uses `.buttonStyle(.plain)`
Surface: Apple TV Library, "Account and preferences".
Where: `Shared/RadioView.swift:119` (and a fixed `Color.brandText` label at `:109`), drawn on the TV at `tvOS/ContentView_tvOS.swift:1149`.
What a new user experiences: moving down from Account, the focus lands on Radio with no system plate; the row may show no focus at all, so the person loses their place between Account and Show a Reading.
Why it is wrong: docs/tvOS-DESIGN.md §6.1: "**never `.buttonStyle(.plain)`** (it destroys focusability; cards are `.card`)", and §10.2.
Proposed fix: on tvOS draw the row as a plain system `Button` (no style, no fixed foreground), as `AccountRow` beside it does.
Confidence: certain that the rule is broken; the visible effect is suspect.

### F8 [major] Filter chips are 24 pt tall and row Play buttons 36 pt
Surface: iPhone and iPad: Search's chips, Home's Start a show and By length chips, every episode row's Play.
Where: `Shared/ListScreens.swift:687-694` (caption text + 4 pt vertical padding), `629-631` (`Clear`), `658`; `Shared/HomeRows.swift:48-57`; `Shared/Grammar.swift:683-693` (36 by 36 with no larger hit frame; `HomeRows.swift:117-120` does it right with a 44 pt frame); `Shared/LetterJump.swift:20-22` (20 pt letters, iOS 18-25).
What a new user experiences: the main filter controls and the Play beside a row's navigation link are easy to miss; a miss on Play opens the episode page instead.
Why it is wrong: Apple's 44 pt minimum; docs/iOS-DESIGN.md uses 44 pt for every other control.
Proposed fix: give `chipLabel` and `ChipBar` a `.frame(minHeight: 44)` with `.contentShape(Rectangle())` around the 24 pt capsule; wrap the row Play in the same 44 pt frame the tile uses.
Confidence: certain.

### F9 [major] Filters still offer choices that give nothing, and the TV hides a set decade
Surface: Search with the field empty (all platforms); Apple TV at all times.
Where: `Shared/ListScreens.swift:613-619` (counts apply only while `searching`); `tvOS/ContentView_tvOS.swift:504` and `610-616` (the TV's Genre menu never counts, and ignores the counts `catalog.search` returns at `:533`); `:621-623` and `639-643` (a decade set from the field shows only as a `Clear` button once the field is closed).
What a new user experiences: Genre "Western" + Network "Mutual" + Decade "1960s" can each be picked and land on `Nothing matches`. On the TV, a decade picked earlier keeps narrowing with nothing on screen naming it.
Why it is wrong: Archive Watch shared rules 3 and 4: "It names its value, shows when it is set" and "A list offers only choices that give results, with the count." docs/iOS-DESIGN.md §12 already lists the first half as open.
Proposed fix: compute browse counts the way `SearchNarrowing.counts` does, over `fieldBase`, and feed the same `choices(_:_:chosen:)`; on the TV label the buttons with their values ("1940s", "Mystery") and use the counts.
Confidence: certain.

### F10 [major] iPhone: the "Downloaded" row is one big delete button
Surface: iPhone and iPad episode page, after a download.
Where: `Shared/Downloads.swift:42-59` (a single default-style `Button(role: .destructive)` in a List row, icon only), `30-41` (the same for Cancel), drawn as a List row at `Shared/ListScreens.swift:1012`.
What a new user experiences: tapping anywhere on "Downloaded · 14 MB" removes the download, with no question and no undo. Tapping the progress row cancels it.
Why it is wrong: a SwiftUI List row with one button makes the whole row that button; a destructive action without confirm or undo. The series and Remove All paths do ask (`Downloads.swift:139-156`).
Proposed fix: `.buttonStyle(.borderless)` on both buttons so only the icon acts, at 44 pt.
Confidence: suspect (standard List behavior; confirm on a phone).

### F11 [major] Apple TV: the transport row is one fixed-size line of up to eleven labeled buttons
Surface: Apple TV Now Playing, standard and radio mode.
Where: `tvOS/ContentView_tvOS.swift:1359-1395` (`.fixedSize(horizontal: true, …)` on speed, Sleep, "Level: On", Radio, "Add to queue", SharePlay, Next story, Transcript, AirPlay, after three 88 pt transport buttons).
What a new user experiences: on an episode with a transcript (and on an arc's last part) the row is wider than the 1,740 pt between the safe margins, so the last buttons (Transcript, AirPlay) sit past the edge; the row does not scroll.
Why it is wrong: Archive Watch B2/B4 class (controls that do not fit their row). §5.2a asks for "one row of controls".
Proposed fix: icon-only labels for the options (each already has an accessibility label), or two rows: transport, then options.
Confidence: suspect (widths estimated).

### F12 [major] The player has a queue toggle for the playing episode, and no queue
Surface: iPhone Now Playing; Apple TV Now Playing.
Where: `Shared/QueueViews.swift:44-62` (`PlayerQueueButton` adds or removes the episode that is playing), `iOS/PlayerViews_iOS.swift:194` and `279-284` (the only view of what is next is the one line "Next: …"); the queue itself is only in Library (`ListScreens.swift:1556`) or beside the player at regular width.
What a new user experiences: the list-with-plus icon in the player's top bar, where every audio app puts "Up Next", adds the current episode to its own queue. Pressed, it reads "In queue"; the episode then replays later after something else ends (`PlaybackQueue.next` only skips it once). To see or reorder what is next they must close the player and open Library.
Why it is wrong: audio-app convention (Apple Podcasts, Overcast, Spotify: the player's list button opens the queue). The verb is the web's, kept for parity, but on a phone it is the wrong verb in that place.
Proposed fix: at compact width the toolbar button presents `PlayerQueuePane` as a sheet (it exists already for iPad); keep "Add to queue" on rows and the episode page.
Confidence: certain for behavior; the redesign is a proposal.

### F13 [minor] "Listening live" stays lit after the person scrubs or skips
Surface: all Apple players while a station or Tonight is live.
Where: `Shared/PlayerControls.swift:19`, `39`, `183` (skip and scrubber are disabled only for a SharePlay guest); `Core/Player/AudioPlayer.swift:539-543` (a seek sends no transport event); `Core/Radio/LiveListening.swift:64-73` (only pause, another episode, sleep or stop end live).
What a new user experiences: they drag the scrubber back ten minutes; Home and Stations still say "Listening Live", and at the slot's end the next show starts at the clock's place, not theirs.
Why it is wrong: a state label that is no longer true. docs/RADIOS-DESIGN.md's live row says "no seeking" for the radio set; the plain player allows it.
Proposed fix: either disable skip and scrubber while `live.day != nil || live.station != nil` (as for a guest), or treat a seek as leaving live.
Confidence: certain.

### F14 [minor] Pushed pages load forever when the catalog cannot open
Surface: series, episode, person and Surprise pages on every Apple platform (a deep link or Top Shelf item at first launch with no catalog).
Where: `Shared/ListScreens.swift:787-791`, `924-933`, `1180-1184`; `Shared/SurpriseScreen.swift:82-83`; `tvOS/ContentView_tvOS.swift:708-712`, `829-832`, `864-867`; `tvOS/SurpriseScreen_tvOS.swift:72-73`. Each `guard catalog.state == .ready else { return }` leaves the skeleton or spinner.
What a new user experiences: a spinner with no words and no Try Again. Home and Search show `CatalogUnavailableView`; these do not.
Why it is wrong: `universal-feature-states`; docs/tvOS-DESIGN.md §7.3 "a catalog that cannot open is `CatalogUnavailableView` with Try Again".
Proposed fix: one wrapper (`CatalogGate`) that draws `CatalogUnavailableView` when `state == .unavailable`, used by all four pages.
Confidence: certain.

### F15 [minor] A link opened while the player or reader covers the screen lands underneath it
Surface: iPhone, iPad, Apple TV (Top Shelf, universal links, `eardrama://`).
Where: `Core/Store/AppStore.swift:298-303` and `215-219` (push onto the selected tab), with no change to `isPlayerPresented`; covers at `iOS/ContentView_iOS.swift:82-88` and `tvOS/ContentView_tvOS.swift:35`.
What a new user experiences: they pick an episode on the Top Shelf while Now Playing is up; nothing visible changes. The page is there after they press Menu.
Why it is wrong: a destination that lands somewhere unexpected.
Proposed fix: `drainInbox` sets `isPlayerPresented = false` (and `reading = nil`) for requests that push a page.
Confidence: certain.

### F16 [minor] Two names for one thing, in seven places
Surface: all.
Where and what:
- "Series" (`ListScreens.swift:1345`, `772`) vs "Shows" (scope `Shared/FinishedViews.swift:76`, counts, `Shows you follow`, the TV's shelf `ContentView_tvOS.swift:566`).
- "Up next" = started + queue in Library (`ListScreens.swift:1556`, `LibraryPlaces.swift:111`) vs "Up Next" = the arc's next part beside "Queue" in the iPad pane (`QueueViews.swift:133`, `140`) vs "Next:" in the player (`PlayerViews_iOS.swift:280`).
- "Continue" (Home, CarPlay) vs "Continue listening" (`TopShelf/ContentProvider.swift:22`).
- Sort chip "Popular" (`Core/Catalog/CatalogModels.swift:136`) vs the grid heading it produces, "Most downloaded first" (`ListScreens.swift:308`).
- "End of this episode" (the choice, `SleepTimer.swift:23`) vs "End of episode" (its label once chosen, `:102`).
- "Take-down requests" (`SiteLinkRows.swift:10`, `21`) vs "Take-Down Requests" (`ContentView_macOS.swift:232`).
- "SharePlay" on every control vs "Listen Together" in docs and code; and the TV's `Transcript` button (`ContentView_tvOS.swift:906`, `1384`) vs "Automatic transcript" everywhere else.
Why it is wrong: Archive Watch C6, one name per thing.
Proposed fix: pick "Shows", "Up next" (and call the arc line "Next part"), "Continue", "Popular"; use `Transcript.label` on the TV buttons.
Confidence: certain.

### F17 [minor] A listener's search offers "Add a Script"
Surface: iPhone, iPad, Mac search results.
Where: `Shared/ListScreens.swift:1337-1338` (the only action under `No matches for “q”`), `1386-1391` (a row between Episodes and Automatic transcript on any search that found no play).
What a new user experiences: they search "Dragnet", get shows and episodes, and in the middle a blue "Add a Script" row. Searching a misspelled show name ends on "Add a Script".
Why it is wrong: most people only listen (the Library comment says so, `LibraryPlaces.swift:7`); the action answers a question they did not ask, and on an empty result it is not "one productive action" for them (`EmptyState`'s own rule).
Proposed fix: offer "Add a Script" only where a play was searched for (Record's finder), and leave Search's empty state with no action, or with `Clear Filters` only.
Confidence: certain for behavior; the judgment is design.

### F18 [minor] Apple TV: About Ear Drama has nothing focus can land on
Surface: Apple TV, Library > About Ear Drama.
Where: `tvOS/ContentView_tvOS.swift:1182-1192`, `Shared/SiteLinkRows.swift:8-17` (plain text only).
What a new user experiences: the page opens with no focused element; whether Menu still goes back depends on the system finding a responder.
Why it is wrong: tvOS-DESIGN §6.1 "everything reachable"; tvos-platform-patterns warns about screens with no focus stop.
Proposed fix: make each address row `.focusable()` (as `TranscriptParagraph_tvOS` does), or add a QR code per page with the existing `ShareCodeSheet_tvOS`.
Confidence: suspect.

### F19 [minor] Apple TV: cards that take focus and do nothing when pressed
Surface: Apple TV Stations, Search > Plays.
Where: `tvOS/RadioScreen_tvOS.swift:240-242` (a station with nothing playable: not disabled, no action), `:322` (`Button {}` on a gap slot), `tvOS/PlaysBrowse_tvOS.swift:63-78` (a play tile "opens nothing yet").
What a new user experiences: they press Select on a card that lifts like every other card; nothing happens.
Why it is wrong: a control that silently does nothing.
Proposed fix: `.disabled(!canListen && !isLive)` on station cards (Home's dial already does, `ContentView_tvOS.swift:337`); gap cards `.focusable()` without a button; play tiles open the play's read screen or leave the scope out until they can.
Confidence: certain.

### F20 [minor] A sleep timer that ran out while paused stops playback half a second after Play
Surface: all Apple players.
Where: `Core/Player/AudioPlayer.swift:495` (resume clears only `.fired`), `652-663` (the timer is checked only on the playback tick), `Core/Player/SleepTimer.swift:76-81`.
What a new user experiences: 15-minute timer, pause at minute 5, come back at minute 25, press Play: a blip of sound at zero volume, then paused again. The second press works.
Why it is wrong: plain bug; the comment at `:494` says "A listener pressing Play … is awake."
Proposed fix: in `resume()`, cancel the timer when its deadline has passed.
Confidence: suspect (depends on the time observer not firing while paused).

### F21 [minor] Lists that can be emptied have no empty state, and History does not refresh
Surface: iPhone, iPad, Mac: Library > Up next, History, a play's productions.
Where: `Shared/LibraryPlaces.swift:104-109`, `183-197`, `228-238` (a bare List); `:200` (History reloads only when the entry count changes, so an episode that finishes while the list is open does not appear).
What a new user experiences: after removing the last row, a blank page under the title.
Why it is wrong: `universal-feature-states`; Archive Watch C2.
Proposed fix: `EmptyState("Nothing here", …)` when the loaded list is empty, or pop back; key History on the set of finished ids.
Confidence: certain.

### F22 [minor] Mac: Surprise has no button; the doc says it has one
Surface: Mac Home.
Where: `Shared/ListScreens.swift:154-162` (`#if os(iOS)` around the toolbar item).
What a new user experiences: Surprise exists only as Go > Surprise (⇧⌘S).
Why it is wrong: docs/macOS-DESIGN.md §3.1: "**Surprise** by Home's toolbar button (⇧⌘S in the Go menu)".
Proposed fix: drop the `#if`.
Confidence: certain.

### F23 [minor] Mac: Show Radio does nothing when the main window is closed
Surface: Mac, Controls > Show Radio (⌥⌘R) after closing the main window while audio plays (§2.4 keeps it playing).
Where: `macOS/RadioWindow_macOS.swift:241-258` (`RadioWindowSync` is the only thing that opens the window), attached only at `macOS/ContentView_macOS.swift:51`.
What a new user experiences: the menu item flips to "Hide Radio"; no window opens.
Why it is wrong: a control that lies.
Proposed fix: open and dismiss the window from `RadioToggle` / the command itself (`@Environment(\.openWindow)` in `RadioCommands_macOS`).
Confidence: certain.

### F24 [minor] Mac: Play/Pause has no key shown, and Space depends on focus
Surface: Mac.
Where: `macOS/ContentView_macOS.swift:60-64` (`.onKeyPress(.space)` on the split view), `:252` (the menu item carries no shortcut).
What a new user experiences: the Controls menu shows no key for the command they use most; Space works only while key focus is inside the main window's content (not with the window closed, not in the Radio or transcript window).
Why it is wrong: docs/macOS-DESIGN.md §5.3 "Every playback command is in the menu bar" with a key table; a Mac user reads keys from the menu.
Proposed fix: give the menu item ⌘P or ⌥Space (not a bare key), keep Space as it is, and add the same `.onKeyPress` to the Radio window.
Confidence: suspect for the focus part; certain that the menu shows no key.

### F25 [minor] Voices: typing a name only searches the 300 most heard
Surface: Search > Voices, all platforms.
Where: `Shared/VoicesViews.swift:59`, `98`; `Core/Catalog/CatalogStore.swift:162` (`limit: Int = 300`).
What a new user experiences: a credited actor outside the top 300 reads `No matches for “name”` under Voices, though the Shows scope finds them under People. The count line reads "300 voices".
Why it is wrong: a search that hides what the catalog holds; a count that is a limit.
Proposed fix: with words in the field, query people by name (the same `search` People section) instead of filtering the loaded list.
Confidence: suspect (depends on how many voices the catalog publishes).

### F26 [minor] "Sign-in is not available in this build."
Surface: Account, all platforms, when the build carries no account configuration.
Where: `Shared/AccountScreen.swift:125`, `tvOS/AccountScreen_tvOS.swift:16`; the row reads "Not available" and is disabled (`AccountScreen.swift:18`, `23`).
What a new user experiences: developer wording ("build"); on the TV the disabled row gives no reason.
Why it is wrong: a refusal should say what the person can do; "build" is our word.
Proposed fix: "Sign-in is not available." Confirm the store builds never reach this state.
Confidence: certain for the text.

### F27 [minor] Stations: tuning to a genre station has no busy state
Surface: iPhone, iPad, Mac Stations page.
Where: `Shared/RadioScreen.swift:209-216` (an unguarded `Task` that resolves the slots, then tunes); Home's dial guards with `busy` (`Shared/HomeOnAir.swift:204-218`).
What a new user experiences: nothing changes for a moment after the tap; a second tap starts a second tune-in.
Proposed fix: the same `tuning` flag, with the row dimmed.
Confidence: suspect.

### F28 [minor] One glyph, four meanings; and the Level toggle has no visible name
Surface: iPhone options row, Library, Home.
Where: `waveform` is Level volume (`Shared/PlayerControls.swift:88-93`, icon only at `iOS/PlayerViews_iOS.swift:304`), Voices (`Shared/LibraryPlaces.swift:68`), "Listening Live" (`Shared/HomeOnAir.swift:180`) and the TV's playing mark (`tvOS/ContentView_tvOS.swift:82`).
What a new user experiences: an unnamed waveform button in the player that looks like the "playing" mark.
Proposed fix: `speaker.wave.2.bubble` or `dial.medium` for Level; keep `waveform` for "sounding now".
Confidence: certain.

### F29 [minor] Apple TV: person page's order button names the state, not the action
Surface: Apple TV person page.
Where: `tvOS/ContentView_tvOS.swift:795-799` ("Newest first" when newest is first; pressing it gives oldest).
Why it is wrong: on iOS the same choice is a menu with a check (`ListScreens.swift:1163-1171`); a button whose label is its current value reads as the thing it will do.
Proposed fix: a `Picker(.menu)` like Sort on Search.
Confidence: certain.

### F30 [minor] "0 min in"
Surface: Home hero, all platforms, in a show's first minute.
Where: `Core/Radio/OnAir.swift:33`, drawn at `Shared/HomeOnAir.swift:148` and `tvOS/ContentView_tvOS.swift:240`.
Why it is wrong: Archive Watch B24's class ("0m left").
Proposed fix: "Just started" under one minute.
Confidence: certain.

### F31 [minor] VoiceOver never hears the time remaining; the TV's year strip cannot be changed
Where: `Shared/PlayerControls.swift:158-159` (the pair is one element labeled only "Elapsed …"); `tvOS/ContentView_tvOS.swift:442` (`YearStrip` with no `onSelect`, so the TV shows only the busiest year of "This day in radio").
Proposed fix: label "Elapsed 4:10, 25:20 remaining"; on the TV a `Year` menu like Stations'.
Confidence: certain.

### F32 [minor] iPhone Search: the empty state is laid over the genre field
Surface: iPhone Search with filters that match nothing.
Where: `Shared/ListScreens.swift:403-408` (an overlay centered on the List) while `results()` still draws the "0 shows" line and the decade field under it (`:525-568`).
What a new user experiences: "Nothing matches" and Clear Filters drawn across the field's squares.
Proposed fix: draw the empty state as a row in the list, under the field.
Confidence: suspect.

### F33 [minor] Apple TV Home: "All" beside Most heard voices is hard to reach
Where: `tvOS/ContentView_tvOS.swift:172-174` (a button at the heading's far right; from the first faces, Up finds nothing above them).
Proposed fix: a last tile "All voices" in the shelf.
Confidence: suspect.

### F34 [minor] Stubs: the watch shows raw ids; CarPlay lists go stale
Where: `watchOS/EarDramaWatchApp.swift:39` (`Text(id)`, e.g. `dragnet|1949-06-03`); `iOS/CarPlay_iOS.swift:95-98` (a tab reloads only when selected, so Continue does not move while driving), `:175` (a folder at depth five does nothing when tapped).
Why it is wrong: raw upload text never shows (AGENTS.md). Both are dormant today; fix before either ships.
Confidence: certain.

## Redesign proposals

1. **One status line for playback, everywhere the mini player is.** F1 and F2 are the same hole: the player's truth (failed, offline, "no recording") lives only inside the full player. Give the mini player, the tab accessory and the TV's Now Playing entry one slot that carries the error or refusal, and route every Play through it.
2. **The player's queue.** Replace the playing episode's "Add to queue" toggle with an Up next button that opens the queue (sheet on iPhone, the existing pane on iPad, a popover on the Mac, a shelf on the TV), and settle the three names (F12, F16).
3. **One filter control on Search, with counts.** Today: a segmented scope, menu chips, a toggle chip, the field's cells and a text toggle, at 24 pt, uncounted when browsing; the TV has a different set and hides a set decade. One chip form at 44 pt that names its value, counts from the same function in browse and search, and the same on the TV (F8, F9, F4, F5).
4. **Split the Mac's and the TV's transport into transport + More.** Both rows grew by accretion to 11-15 controls (F6, F11). Transport, scrubber, speed, sleep and AirPlay stay; the rest go in one menu.
5. **Decide the TV's appearance.** Either the TV is dark (one line) or its focus marks come from tokens (F3); today it is neither.

## Not covered

- Not read in full: `Shared/RadioArt.swift`, `Shared/RadioSprites.swift`, `Shared/LabelView.swift`, `Shared/ArtViews.swift`, `Shared/StationMark.swift`, `Shared/TodaysScene.swift`, `tvOS/TodaysScene_tvOS.swift`, `tvOS/SharedPlaysScreen_tvOS.swift`, `iOS/ScrollDoor_iOS.swift`, `macOS/DoorFile_macOS.swift` (drawing or test doors).
- Core read only where a screen led: `CatalogDatabase.swift` (search SQL not read; "Series first" is judged from the views), `CatalogRefreshService.swift`, `DownloadStore.swift`, `AccountStore.swift`/`SyncedLists.swift`, `SharePlayRoom.swift` and `RoomProtocol.swift` (only the share path), `Core/Radios/*`, `Core/Car/CarLibrary.swift` and `CarStations.swift` (grepped), `StallWatchdog.swift`, `StartTiming.swift`, `VolumeLeveler.swift`.
- Design docs were read by section and by search, not line by line (4,266 lines): `docs/iOS-DESIGN.md` §12 and target rules; `docs/macOS-DESIGN.md` §2, §3, §5, §12; `docs/tvOS-DESIGN.md` §6, §7, §9-§12; `docs/RADIOS-DESIGN.md` only for the live row.
- Nothing was built or run: Dynamic Type, 375 pt clipping, iPad and Mac resizing, focus order and VoiceOver order are judged from layout code only. Widths in F6 and F11 are estimates.
- Export (`ExportViews.swift`), the Voices preferences section, class and read-room screens, and everything under `Core/Plays` belong to the other auditor.
