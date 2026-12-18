# Android listening surfaces: audit findings (December 2026)

Scope: Android phone, tablet, Android TV / Fire TV, Android Auto, Wear stub; everything except the make-a-play flow.
Read-only source audit; nothing was built or run. "certain" follows from the code; "suspect" needs a device.
Paths are under `android/app/src/main/java/com/example/appname/` unless they start with `android/` or `docs/`.

## Flow map

| # | Screen / sheet | On-screen title | Buttons and controls, as shown | File |
|---|---|---|---|---|
| 1 | Shell | (tabs) Home, Search, Record, Library (TV: Home, Search, Library) | tab items; mini player (title, show, Play / Pause); "You are offline." line | `ui/AppRoot.kt`, `ui/screens/Player.kt` (MiniPlayer) |
| 2 | Home | "Ear Drama" | top bar: Surprise (icon, Shuffle). Hero: "ON THE AIR · {source}", **Listen live** / **Listening live**, **All stations**. Dial of station tiles. Sections: "Continue", "Start a show" (chips "Most downloaded", genres), "Record a play", "By length", "Most heard voices" + "All voices", "THIS DAY IN RADIO" board, "{date}, {year}" + "All N shows that night", Made here. States: spinner, "Tonight could not load." / "You are offline." + **Try again**, "Nothing here yet." | `ui/screens/ListenScreen.kt`, `HomeOnAir.kt`, `HomeSections.kt`, `ui/HomeBrowse.kt` |
| 3 | Stations | "Stations" | station rows (unlabeled round play / live mark), "Tonight in {year}", "Year {year}" menu, slot rows (Play), "Schedule: {paper}" link. States: "No evening is published for today.", "Tonight could not load." + **Try again** | `ui/screens/RadioScreen.kt` |
| 4 | Surprise | "Surprise" | top bar: Shuffle. "An episode" + **Play**, "An evening" + **Play**, "A play" + Record this. "Nothing to pick from yet." | `ui/screens/SurpriseScreen.kt` |
| 5 | Search (field empty = Browse) | field "Titles, people, spoken words" | scopes **Shows / Voices / Ear dramas** (TV: Shows / Plays). Chips: "Has a script", sort chip ("Popular", "A to Z", "Most episodes", "Oldest first"), "Network" menu ("All networks"), decades ("1940s"), genres; TV adds letter chips. "N shows" / "N single recordings" link; "By decade and genre" field; heading "Most downloaded first" / "A to Z" / "Most episodes" / "Oldest first"; letter rail. "Nothing matches these filters." + **Clear filters** | `ui/screens/SearchScreen.kt`, `BrowseShows.kt`, `SearchFilterUi.kt`, `ui/LetterRail.kt`, `ui/Voices.kt` |
| 6 | Search (typed) | same field | same chip row; sections "Series", "People", "Your scripts", "Plays", "{aired date}", "Episodes", "Automatic transcript". "No matches for “q”." + **Clear filters** / **Add a script** | `ui/screens/SearchScreen.kt`, `data/SearchFilters.kt` |
| 7 | Series page | series name | top bar: Back, Download (menu: "Download all episodes", "Download {season}", "Remove downloads"). **Follow** / **Following**, **Share**; "Read more" / "Show less", "From {source}"; season chips; episode rows (Play). "This series is not in the catalog." | `ui/screens/SeriesScreen.kt`, `ui/ItemHead.kt`, `ui/About.kt`, `ui/Downloads.kt` |
| 8 | Episode page | (empty top bar) | Back. **Play** / **Resume at m:ss** / **Resume**, **Add to queue** / **In queue**, **Share**, **Download** (then progress / check / retry icon); "Start an ear drama" row; "Read the script · {source}"; "Automatic transcript"; "On the air"; "Cast and credits"; "Recordings"; rights line. "This episode is not in the catalog." | `ui/screens/EpisodeScreen.kt`, `ui/PageParts.kt`, `ui/QueueUi.kt`, `ui/Downloads.kt`, `ui/Share.kt` |
| 9 | Person page | person name | Back; **Oldest first / Newest first**; show tiles; episode rows. "This person is not in the catalog." | `ui/screens/PersonScreen.kt` |
| 10 | Transcript | "Automatic transcript" | Back. "The transcript did not load." / "You are offline." + **Try again**; "This episode has no transcript." | `ui/screens/TranscriptScreen.kt` |
| 11 | Player sheet (Now Playing) | (episode title) | top row icons: Automatic transcript, Radio (menu: Off, Match the air date, radios), Share. Title (opens episode), show name link, slider, Back 15 seconds, Play / Pause, Forward 30 seconds. Options row: speed "1×", Sleep timer (menu "End of this episode", "15/30/45/60 minutes", "Turn off"), Level volume, Listen together, Cast. **Add to queue** / **In queue**; "Up next: {title}"; **Next story**; "On the air"; "That night on the radio". "Nothing is playing." "No connection." / "Could not play this recording." | `ui/screens/Player.kt`, `ui/NowPlayingPeople.kt` |
| 12 | Radio mode | (episode title) | Close player (chevron), Radio menu; same transport and options row | `ui/screens/RadioModeScreen.kt`, `ui/RadioModeStage.kt`, `ui/RadioView.kt` |
| 13 | Library | "Library" | **Listening / Making**. Listening: "Up next" (+ "All N"), "Shows you follow", "History", "Downloads". Empty: "Nothing played yet." + **Search**. Foot "Account and preferences": "Sign in to sync" / "Signed in with Google", "Voices", "Radio", "Listen together", "Export my data", "About Ear Drama" (Acknowledgments, Privacy, Take-down requests). TV: "Show a reading" | `ui/screens/LibraryScreen.kt`, `LibrarySides.kt`, `SettingsScreen.kt`, `ui/AccountRow.kt`, `ui/ExportRow.kt`, `ui/SiteLinkRows.kt` |
| 14 | Library lists | "Up next" / "History" | Back; episode rows | `ui/screens/LibrarySides.kt` (LibraryListScreen) |
| 15 | Downloads | "Downloads" | Back; per series **Remove**; row trash / cancel icon; "N on this device"; **Remove All Downloads**. Dialogs: "Remove all downloads?" / "Remove this series' downloads?" (**Remove All Downloads** / **Remove Downloads**, **Cancel**). "No downloads" | `ui/Downloads.kt` |
| 16 | Account sheet | "Sign in to sync" / "Signed in with …" | **Sign in with Google**, **Sign in with Apple**; **Sync now**, **Sign out**, **Delete account** (dialog "Delete your account?") | `ui/AccountRow.kt` |
| 17 | Listen together sheet | "Listen together" | **Start a room**, "Room code" field, **Join**; in a room: code, "N listening", **Share**, **Leave**, **End room** | `ui/ListenTogether.kt`, `together/ListenTogether.kt` |
| 18 | Export sheet | "Export my data" | **Save everything (JSON)**, **Save history (CSV)** | `ui/ExportRow.kt` |
| 19 | Android Auto | "Ear Drama" | roots Continue, Stations, Browse, Downloads; Browse: "Shows you follow", "Popular shows", "Genres", "By length" | `playback/CarLibrary.kt`, `CarStations.kt` |
| 20 | Wear | "Continue" | "Waiting on the phone" | `android/wear/.../WearActivity.kt` |

Names that differ for one thing inside Android: "Popular" (sort chip) / "Most downloaded first" (grid heading) / "Most downloaded" (Home chip) / "Popular shows" (car); "Recordings" (page) vs "Versions" (code, docs §4.4); "Up next" (Library, player) vs "Continue" (Home, car) for the same started episodes; "Search" (Library empty action) vs "Browse" (docs §4.6); "Remove downloads" (menu) / "Remove Downloads" (dialog) / "Remove All Downloads"; "Try again" / "Try Again".

## Sister-audit classes: which exist here

| Class from Archive Watch | Here? | Evidence |
|---|---|---|
| Filters that do not combine / silently drop each other | **Yes, in one facet** | "Has a script" is applied after the query, on the client: F3 |
| A filter active with no chip to clear it | **Yes (off-screen chip, no Clear)** | F4 |
| Choices offered that give zero results | **Yes** | F3, F5 |
| Counts that disagree with the grid | **Yes** | F3, F5 |
| Search blank until typed | No | Browse is the empty state |
| Search puts a show behind its episodes | No | Series section leads |
| Filters act on the first N hits | **Yes, at 1,000** | F14 |
| Selected chips in Material's default purple-grey | Chips no (containers are set). **Sheets, cards, switches, snackbars yes** | F9 |
| Bare-text facet menus | Partly: Year menu and speed are text buttons; facet menus are proper menu chips | F21 |
| Play with no gap after its icon | **Yes** | F10 |
| TV secondary buttons with no outline | No (OutlinedButton) | |
| Focus rings clipped / missing | **Yes: missing on six controls; clipped in rails (suspect)** | F7, F23 |
| TV rows starting at different left edges | Not found (all 16 dp inside the safe area) | |
| Phone controls on a TV screen | **Yes** | F6, F8, F22 |
| Delete without asking | **Yes** | F11, F12 |
| Home computed from nothing at launch | **Yes** | F13 |
| "0m left" | Not present; a related "m:ss of 0:00" is possible | F33 |
| A to Z filing under "The" | No (`sort_name`) | |
| A failed stream with no fallback | No (retry, then next copy). But no loading state | F2 |
| A show's page has no Play | **Yes** | F15 |

Counts (in scope, phone; TV is the same code with the Record tab and Share removed):

- **Ways Play / the primary action is drawn: 7.** Ink `Button` with icon and label (Episode, Surprise); `Button` in the board's own ink (Home "Listen live"); 36 dp ink circle (every row, rail tile); 72 dp ink `FilledIconButton` (player); bare ink-tinted icon (mini player); bare untinted icon (Recordings rows); outlined 36 dp circle (Stations). Other filled buttons add two more forms: default blue `Button` ("Start a room", "Share", "Try again" on three screens) and `FilledTonalButton` (empty-state action, Sign in, Sync now). "Try again" alone is drawn three ways (blue filled, outlined, tonal-free text in Downloads).
- **Filter / choice control forms: 9.** Toggle `FilterChip`; menu chip; segmented buttons; decade-by-genre cell; day-board year bar; letter rail; text link toggle (shows / single recordings); text button with a menu (Year, speed); icon with a menu (sleep, Radio).
- **Corner radii: 5 plus the circle** (2, 4, 6, 8, 12 dp; `shapes.medium` is also 12). The TV focus ring is always `shapes.medium`, whatever the control's shape (F23).
- **Literal sp sizes outside the scale: 0.** But `nameStyle` and `DateBlock` set the display face at the 16 sp and 13 sp levels, so the six-level ramp is drawn as eight (`ui/Grammar.kt:277-285`, `:523`).

## Findings

### F1 [major] Full lists from Library open with their first rows under the top bar
- Surface: Library, "All N" (Up next) and "History", phone, tablet, TV.
- Where: `ui/screens/LibrarySides.kt:182-190`.
- Experience: the first episode (and part of the second) of History and of the full Up next list is hidden behind the app bar; the list looks as if it starts at its second item.
- Why wrong: the `Scaffold`'s `padding` is given only to `LoadableContent`, whose modifier is used for the loading and error states alone; the `LazyColumn(Modifier.fillMaxSize())` takes no `contentPadding`. Every other pushed list passes `contentPadding = padding`.
- Fix: `LazyColumn(Modifier.fillMaxSize(), contentPadding = padding)`; add an `EmptyMessage` for a list emptied while open.
- Confidence: certain.

### F2 [major] Pressing Play shows nothing until audio starts; the button reads "Play" while it loads
- Surface: mini player and player sheet, all devices.
- Where: `ui/screens/Player.kt:149-169` (icon from `isPlaying` only); `playback/PlaybackEngine.kt:52,65` publish `buffering` and `playWhenReady`, read only by radio mode (`ui/RadioView.kt:413`, `RadioModeScreen.kt:99`).
- Experience: archive.org often takes several seconds. In that time the mini player shows a Play triangle as if paused, and nothing moves. A new listener presses again, or leaves.
- Why wrong: `universal-feature-states` (loading); the state exists and is not drawn.
- Fix: when `playWhenReady && buffering`, draw the Pause glyph inside a `CircularProgressIndicator` ring on both buttons, say "Loading" to TalkBack, and show an indeterminate line in the mini player's progress slot.
- Confidence: certain.

### F3 [major] "Has a script" is not part of the query: wrong counts, empty choices, and a grid that refills in jumps
- Surface: Search with the field empty (Browse).
- Where: `ui/screens/BrowseShows.kt:157-160` filters the fetched page on the client; counts at `:129-131`, facets at `:120-122`, the decade field at `:132`, none of which know the chip.
- Experience: with "Has a script" on, the line still says "2,036 shows" over a grid of a few dozen; the Network menu still offers "Mutual (120)" and the field still shows "Western '50s: 10", and choosing either can give "Nothing matches these filters." Under Popular the grid loads 200 rows, keeps the few with scripts, then asks for 400, 600, and so on.
- Why wrong: ANDROID-DESIGN §4.2: "Every facet is counted against the others' selection through the one clause the list uses (`facetClause`), so no choice offered yields zero rows." Archive Watch shared rule 4.
- Fix: add `scripted: Set<String>?` (or a `hasScript` EXISTS clause on `episodes.script`) to `BrowseFilter` and `facetClause`, so the list, `seriesCounts`, `genres`, `seriesDecades`, `networks` and `fieldShows` all take it.
- Confidence: certain.

### F4 [major] An active filter can be off screen, and nothing offers Clear until the result is empty
- Surface: Search / Browse, phone; worst when arriving from a series page's genre link.
- Where: `ui/screens/SearchFilterUi.kt:86-144` (one sideways `LazyRow`: script, sort, network, decades, then genres); Clear exists only in the empty state (`BrowseShows.kt:249-256`, `SearchScreen.kt:231`).
- Experience: tap "MYSTERY" on a series page: Search opens showing fewer shows, and the selected Mystery chip is the far end of a row that needs two swipes to reach. Nothing on the first screen says a filter is on or how to remove it.
- Why wrong: shared rule 3 ("shows when it is set") and 4 ("Clear appears when anything is set"); the play finder already does it ("Clear leads the row when anything is chosen", §4.9a).
- Fix: when `filters.isSet`, lead the row with a "Clear" chip and move the selected chips to the front of the row (selected first, then the rest in their order).
- Confidence: certain.

### F5 [major] Network, decade and genre choices count single recordings, the grid shows shows
- Surface: Search / Browse.
- Where: `data/CatalogDatabase.kt:290-326` (`genres`, `seriesDecades`, `networks` build `BrowseFilter` with no `showLine`); the grid uses `showLine = !singles` (`BrowseShows.kt:125`).
- Experience: "CBS (2,781)" opens a grid of far fewer shows; a network or decade whose series all have under five episodes opens "Nothing matches these filters." In "single recordings" mode the decade field still counts shows.
- Why wrong: the same rule as F3; Archive Watch A14.
- Fix: pass `showLine = !singles` into the three facet queries and `fieldShows`.
- Confidence: certain.

### F6 [major] TV: Back from a page drops focus on the screen's default, not where the viewer was
- Surface: Android TV / Fire TV, every tab root and pushed page.
- Where: `ui/AppRoot.kt:110-111` resets `TvFocusClock` on every top change; each screen then claims again (`SearchScreen.kt:125-126`, `ListenScreen.kt:131-132`, `SeriesScreen.kt:133`, `LibraryScreen.kt:177`).
- Experience: open the 40th show in Browse, press Back: focus is in the search field (and the keyboard may open), not on the tile. From an episode back to a series, focus is on the first episode. Each Back costs a full walk down again.
- Why wrong: Google TV quality guideline (focus returns to the launching item); the brief's "Back lands where expected".
- Fix: keep the last focused item key per route (a `rememberSaveable` key in the entry, restored with `Modifier.focusRestorer()` on each rail and grid, plus `focusRequester` on the keyed item) and claim the default only on the first visit.
- Confidence: certain that the claim re-runs; suspect on the keyboard opening.

### F7 [major] TV: six controls take focus with no ring
- Surface: Android TV / Fire TV.
- Where: `tvFocusMark()` placed after `clickable`, so its `onFocusChanged` never sees the focus target: `ui/HomeBrowse.kt:127` (`TextLink`: "All voices", "N single recordings", "All N shows that night", "Read more", "From …", the player's show name), `ui/screens/HomeOnAir.kt:194-195` (every dial station), `ui/HomeBrowse.kt:254-258` (decade field cells), `ui/Downloads.kt:139` (Library's Downloads row), `ui/screens/EpisodeScreen.kt:170` (Recordings). No mark at all: the hero's picture (`HomeOnAir.kt:108-110`), the day board's year bars (`HomeBrowse.kt:166-176`, one invisible stop per year), mini player Play / Pause (`Player.kt:165`), Downloads rows and their buttons (`Downloads.kt:180-185,307-331`).
- Experience: the highlight vanishes while the D-pad walks the dial, the year bars (30 or more presses) or the Downloads page.
- Why wrong: ANDROID-DESIGN §9.2: "Every control on them wears the ring"; "never color alone".
- Fix: put `tvFocusMark()` before `clickable` at each site; add it to the unmarked ones; make the day board one focus stop on TV whose Left / Right change the year.
- Confidence: certain (modifier order), suspect only on how faint Material's own focus tint is.

### F8 [major] TV, A to Z: twenty-seven letter chips stand between Network and the decades
- Surface: Android TV Search, sorted A to Z.
- Where: `ui/screens/SearchFilterUi.kt:119-126` (letters inserted before decades and genres), fed at `BrowseShows.kt:181`.
- Experience: to reach "1940s" or "Mystery" the viewer presses Right up to thirty times; the filters they came for scroll off.
- Why wrong: shared rule 3 (one filter control); the letter jump is navigation, not a filter.
- Fix: a second row for the letters under the filter row on TV (its own `LazyRow` and focus group).
- Confidence: certain.

### F9 [major] Sheets, cards, switches and snackbars wear Material's baseline lavender-grey
- Surface: every `ModalBottomSheet` (player, Listen together, Account, Export, voice picker), `ElevatedCard` / `Card`, `Switch` track, `Snackbar`, swipe-to-remove background.
- Where: `ui/theme/Theme.kt:109-153` sets `surfaceContainer` and `surfaceContainerHigh` only. `surfaceContainerLow` (sheets, elevated cards), `surfaceContainerHighest` (cards, switch track, filled fields), `surfaceContainerLowest`, `inverseSurface`, `surfaceBright/Dim`, `errorContainer` and `error` fall to M3's defaults (#F7F2FA light, #1D1B20 dark for sheets). No sheet passes `containerColor`.
- Experience: the player sheet is a faint purple panel over a neutral white or near-black app; in dark mode it is visibly warmer than the ground beside it.
- Why wrong: ANDROID-DESIGN §6.1 ("Light and dark come from the generated tokens"); Archive Watch B10 / B50.
- Fix: map every surface-container slot and `inverseSurface` from the tokens in both schemes; map `error` / `errorContainer` from `AppSemantics` (13 uses of `colorScheme.error` and 5 of `AppSemantics.colors.error` in scope draw two different reds).
- Confidence: certain.

### F10 [major] Play's icon touches its label on the episode page
- Surface: Episode page, phone, tablet, TV.
- Where: `ui/screens/EpisodeScreen.kt:244-248` (Play / Resume), `:270-271` ("Read the script"), `:296-297` ("Automatic transcript"): `Icon` then `Text` with no spacing. Other buttons add `padding(start = S2)` (`PageParts.kt:98`, `SurpriseScreen.kt:172`).
- Experience: the triangle sits against the "P" of Play on the app's main button.
- Why wrong: Material's icon button spec (8 dp); Archive Watch B10.
- Fix: one `IconLabel(icon, text)` helper used by every icon button, with `Spacer(ButtonDefaults.IconSpacing)`.
- Confidence: certain.

### F11 [major] The "downloaded" check mark deletes the download when tapped
- Surface: Episode page action row.
- Where: `ui/Downloads.kt:100-105`.
- Experience: after a download the button becomes a check in a circle, which reads as "done". Tapping it removes the file at once, with no question and no undo.
- Why wrong: destructive action without confirm or undo; the icon states a status and performs a deletion.
- Fix: tapping the check opens a small menu ("Remove download · 28 MB"); or keep the tap and answer with a `Snackbar` "Download removed" and Undo.
- Confidence: certain.

### F12 [major] "Delete downloaded voices (107 MB)" deletes at once
- Surface: Library, Voices; and the voice picker.
- Where: `ui/screens/SettingsScreen.kt:289` and `ui/CastUi.kt:426`, both straight to `container.deleteVoices()`.
- Experience: one tap removes a 126 MB download that takes minutes to fetch again.
- Why wrong: every other bulk removal in the app asks first (`ConfirmRemove`, Delete account).
- Fix: an `AlertDialog` "Delete downloaded voices?" with the size.
- Confidence: certain.

### F13 [major] Home is built from nothing at every cold start, behind two spinners and two network fetches
- Surface: Home, phone and TV.
- Where: `ui/Components.kt:114-123` (`ScreenMemo` lives for the process only); `ui/screens/HomeSections.kt:160-185` (the hero waits on `stations.json` and `tonight.json` from GitHub Releases, memory cache only, `data/ApiClient.kt:112-140`); `ListenScreen.kt:159-160`.
- Experience: launch shows a 96 dp spinner where the hero will be and another under it; when the hero arrives (several hundred dp tall) everything below jumps down. Offline, the top of Home is "You are offline." with Try again, above the same sentence in the app-wide offline line.
- Why wrong: Archive Watch B35 ("Draw the last Home at once"); owner: "feel more cohesive and inviting from the moment that you open the app."
- Fix: persist the last `LiveLoad.Ready`, `homeShelves` and the day's rows to disk (as Archive Watch's `rememberHomePayload`); draw them at once; compute the next behind them; reserve the hero's height while loading; when offline with no cache, leave the hero absent instead of an error row.
- Confidence: certain (no disk cache); the seconds are suspect.

### F14 [major] Typed search narrows only the first 1,000 episode matches
- Surface: Search with words and a filter.
- Where: `data/CatalogDatabase.kt:632-642` (`searchBlocking(limit = 1000)` then `SearchNarrowing`).
- Experience: search a long-running show by name and pick a decade: episodes past the first 1,000 by rank are never considered, so a decade can be missing from the chips or show too few.
- Why wrong: Archive Watch A10; §4.5a says facets are "counted over the query's matches".
- Fix: apply genre, network, decade and script in the SQL (join `series`, `substr(e.air_date,1,3)`), then limit.
- Confidence: certain in code; how many queries exceed 1,000 depends on the catalog.

### F15 [major] A show's page has no Play
- Surface: Series page.
- Where: `ui/screens/SeriesScreen.kt:203-217` (Follow and Share only).
- Experience: a newcomer opens a show from Browse and finds an outlined "Follow" as the only button; to hear anything they must pick a row in a list sorted oldest first.
- Why wrong: Archive Watch B38 (fixed there as "Play on every show"); shared rule 1 (one primary button per page). R22 asks that a show "says what it is" and gives "an entry point".
- Fix: an ink **Play** leading the row: "Resume {title}" when the show has a started episode, else "Play first episode" (the published `GenreFirsts` / first dated episode); Follow becomes the folded secondary.
- Confidence: certain.

### F16 [major] On a phone the episode page's Play is below the first screen
- Surface: Episode page (and series and person pages headed by a label).
- Where: `data/ItemLead.kt:63-70` (a label is a square of the board's full width); `ui/ItemHead.kt:143-153`; the action row follows at `EpisodeScreen.kt:236`.
- Experience: at 375 x 667 dp the square label (343 dp), kicker, three-line title, facts and strip fill the screen; Play needs a scroll. On a Pixel 8a with the mini player up it sits on the fold.
- Why wrong: the player sheet has the rule (R18a: "Play and the option row are on the first screen"); the page whose only job is Play does not.
- Fix: under 560 dp cap a label window at 40% of the window height (or draw it at tier M beside the title), and place the action row directly under the title, before the strip.
- Confidence: certain by arithmetic at 667 dp tall; suspect on taller phones.

### F17 [major] R22 is not met: the episode's head is not the show's control
- Surface: Episode page.
- Where: `ui/screens/EpisodeScreen.kt:222-232`; `ui/ItemHead.kt:215-223`; `data/GrammarRules.kt:300-312`.
- Experience: the only link to the show is the 13 sp underlined kicker (about 18 dp tall). The larger "show" row lower down is drawn only when the show has a picture (`EpisodeScreen.kt:275`).
- Why wrong: ANDROID-DESIGN R22: "The episode page's head board is the show's control (its facts line ends "All N episodes ›"; click label "Open series")". Also a target under 48 dp.
- Fix: always draw the show row (label art when no picture) with "All N episodes" as its sub line, directly under the action row; give the kicker `minimumInteractiveComponentSize()`. Then correct R22's wording.
- Confidence: certain.

### F18 [major] Nothing says an episode has been heard, is in progress, or is downloaded
- Surface: every episode row (Series, Search, Person, Stations, History).
- Where: `ui/Components.kt:324-362`, `ui/Grammar.kt:540-637` (no slot for it).
- Experience: in a 900-episode show the listener cannot see where they are; a downloaded episode looks like any other, so offline there is no way to tell what will play.
- Why wrong: expected in every listening app (Pocket Casts, Apple Podcasts, Spotify); `universal-feature-states` offline.
- Fix: in `GrammarRow`'s length slot: a check when finished, "12 min left" when started, a small download glyph when on the device; the series query joins `UserStore` and `DownloadStore.records`.
- Confidence: certain.

### F19 [major] A started episode can never be removed from Continue or Up next
- Surface: Home "Continue" (up to 20 rows), Library "Up next", car "Continue".
- Where: `ui/screens/ListenScreen.kt:94-96,145-157` (`inProgress()` default limit 20, `data/UserStore.kt:129`); long press offers only queue verbs (`ui/QueueUi.kt:43-73`). ANDROID-DESIGN §12 admits "No Android verb removes an episode from history."
- Experience: sampling episodes fills Home with up to twenty rows above "Start a show", each there until played to its last 30 seconds.
- Why wrong: an action that saves something the person cannot undo; Home's rule 4.2r ("rhythm L S M L M S") is broken by a 1,280 dp list.
- Fix: Home shows three Continue rows then "All N" to Library; the long-press menu and a swipe add "Mark as played" and "Remove from Continue" (`UserStore` already writes a `deleted` marker at `:80`), with Undo.
- Confidence: certain.

### F20 [major] Now Playing does not know it is live, and lets a live listener seek
- Surface: player sheet and mini player while "Listening live".
- Where: `ui/screens/Player.kt` never reads `container.live`; `radio/LiveListening.kt:6-17` has no seek event; the slider and skips stay enabled (`Player.kt:270,277,285`).
- Experience: tune in from Home, open the player: it looks like an ordinary episode. Skip forward 30 seconds and Home still says "Listening live" though the sound is no longer at the clock; at the recording's end there is silence until the next slot's real time. Pause ends live with no word, and Play resumes as an ordinary episode.
- Why wrong: a state that lies; RADIOS / §4.10 define live by the clock.
- Fix: while `live.day` or `live.station` is set, the sheet shows an ink "On the air · {station}" line, hides the slider's thumb and the skips (or a seek calls `live.stop()` and the line changes to "Left the broadcast · Back to live").
- Confidence: certain.

### F21 [major] Stations draws Listen live as an outlined play circle, the reverse of the rule and of every other Play
- Surface: Stations.
- Where: `ui/screens/RadioScreen.kt:418-440`.
- Experience: every list in the app plays from a filled ink circle; here the idle button is an outline and the filled one means "already on". After the evening, the row's visible mark is the same triangle though it now replays one episode.
- Why wrong: ANDROID-DESIGN §4.10: "a trailing "Listen live" (the ink play button; "Listening live" outlined in ink while on, which pauses)"; E1: "Tonight's button reads Replay."
- Fix: idle: the standard filled ink circle with `Sensors`; on: outlined in ink with the same glyph and a "Listening live" label; after the evening: a text button "Replay".
- Confidence: certain.

### F22 [major] TV: the mini player, and so speed and sleep, may be out of the D-pad's reach
- Surface: Android TV / Fire TV with something playing.
- Where: `ui/AppRoot.kt:296-477` (mini player is the last child under the screen content).
- Experience: from a long grid, Down walks every row before it reaches the mini player; there is no key or rail item that opens Now Playing.
- Why wrong: "every control reachable"; TV-PLATFORMS "Every function reachable by remote".
- Fix: on TV, add a "Now Playing" rail item while an episode is loaded (or open the sheet on the remote's Play/Pause long press and on Menu); keep the mini player as a display.
- Confidence: suspect (focus search from the rail may reach it).

### F23 [minor] TV focus ring ignores the control's shape, and rail tiles may lose its top and bottom
- Surface: Android TV.
- Where: `ui/Television.kt:60-72` (always `shapes.medium`, 1.06 scale); rails with horizontal padding only (`ui/Grammar.kt:493`, `HomeSections.kt:276-279`).
- Experience: a rounded rectangle around round buttons and chips; a scaled tile in a `LazyRow` grows past the row's clip.
- Fix: `tvFocusMark(shape)` with the control's own shape; add 8 dp vertical content padding to every rail on TV.
- Confidence: certain on shape; suspect on clipping.

### F24 [minor] The sleep timer set to "End of this episode" shows no sign that it is set
- Where: `ui/screens/Player.kt:498-509` (status text only for minutes; the moon's tint never changes; no check in the menu).
- Fix: tint the moon with `primary` when armed, show "End" beside it, and check the current choice in both the sleep and speed menus (the Radio menu already does, `RadioView.kt:262`).
- Confidence: certain.

### F25 [minor] A sleep timer that ran out while paused stops playback the moment Play is pressed
- Where: `playback/SleepTimer.kt:78-92` (wall-clock deadline) with `PlaybackEngine.kt:672-688` (ticks only while playing).
- Fix: cancel a minutes timer on a user pause longer than its remainder, or restart its count on resume.
- Confidence: certain.

### F26 [minor] Speed is forgotten when the app restarts
- Where: `playback/PlaybackEngine.kt:627-630`; only leveling is kept (`VolumeLeveler.kt:36`).
- Fix: keep the chosen speed in the `player` prefs and apply it in `buildExoPlayer`.
- Confidence: certain.

### F27 [minor] After the app is killed with the player open, it returns to a sheet saying "Nothing is playing."
- Where: `ui/AppRoot.kt:92` (`playerOpen` is saveable) and `Player.kt:209-212`.
- Fix: open the sheet only while `now.episode != null`; reset `playerOpen` otherwise.
- Confidence: certain in code; needs a process-death run to see.

### F28 [minor] Play on a row whose episode has no recording does nothing
- Where: `playback/PlaybackEngine.kt:434-435,462` (`takeQueue` returns null, silently); rows always draw Play (`ui/Components.kt:353`).
- Fix: publish the failure ("Could not play this recording.") from `play` when `takeQueue` is null; do not draw Play on rows the catalog marks without a recording.
- Confidence: certain in code; depends on the catalog holding such rows.

### F29 [minor] The media notification opens the app, not the player
- Where: `playback/PlaybackService.kt:68-73` (plain `MainActivity` intent).
- Fix: add an extra that posts an inbox request opening the player sheet.
- Confidence: certain.

### F30 [minor] On a phone the queue cannot be seen, reordered or skipped from the player
- Where: `ui/screens/Player.kt:301-311` (one line, "Up next: …", not a control); the pane exists only from 860 dp. "Add to queue" on the sheet queues the episode already playing (`:299`).
- Fix: make the line a button that opens the queue (the same `PlayerQueuePane` in a sheet, with the Library's move and remove verbs); replace the sheet's "Add to queue" with it.
- Confidence: certain.

### F31 [minor] Stations forgets the chosen year, and reloads behind a full-page spinner, on every return
- Where: `ui/screens/RadioScreen.kt:128` (`remember`, lost when an episode page is pushed), `:129,154-157` (no memo; the whole page is a spinner or an error though `stations` are already in memory).
- Fix: `rememberSaveable` for `picked` and `openRuns`; draw the station rows at once and give the evening its own row state.
- Confidence: certain.

### F32 [minor] Home's date is fixed when the screen is first drawn
- Where: `ui/screens/ListenScreen.kt:91-92` (`remember { LocalDate.now() }`).
- Experience: the app left on Home overnight shows yesterday's "This day in radio" until the tab is left and re-entered.
- Fix: derive the date from a lifecycle-resumed tick, as the hero's clock does.
- Confidence: certain.

### F33 [minor] Small targets
- `ShowKicker`, `GenreKicker` (about 18 dp, `ui/ItemHead.kt:201-223`); `TextLink` (38 dp, `ui/HomeBrowse.kt:120-129`); cast names (38 dp, `ui/PageParts.kt:201-210`); day-board year bars (4 to 9 dp wide, `ui/HomeBrowse.kt:163-176`); decade cells (about 43 dp wide at 375 dp); "Schedule:" link (42 dp, `RadioScreen.kt:292-299`).
- Related edge: an in-progress row reads "3:10 of 0:00" when the length is unknown (`LibrarySides.kt:156`); omit "of …" when `durationMs <= 0`.
- Fix: `minimumInteractiveComponentSize()` on each; the year bars get one slider semantics for TalkBack and a drag gesture.
- Confidence: certain.

### F34 [minor] The letter rail is taller than a small or landscape screen
- Where: `ui/LetterRail.kt:28,48-78` (27 slots of 20 dp, 540 dp, centered).
- Experience: on a 667 dp phone, or any phone in landscape, the first and last letters are off screen.
- Fix: size each slot as `min(20.dp, available / letters)`; under 12 dp a slot, show every other letter as dots.
- Confidence: certain in landscape; suspect on small portrait phones.

### F35 [minor] At large text the date block and tile text clip
- Where: `ui/Grammar.kt:508-531` (13 sp + 20 sp in a fixed 48 dp square, no wrap); `HomeOnAir.kt:193-216` (96 dp station tile, one line each).
- Fix: let the block grow to `48.dp * fontScale` capped at 64, or drop the month line above 1.3.
- Confidence: suspect.

### F36 [minor] Downloads has no Play, and its copy is in two cases
- Where: `ui/Downloads.kt:306-333` (row opens the episode; the only button is delete); "No downloads" has no full stop; "Remove All Downloads", "Cancel Download", "Try Again" beside "Remove downloads", "Try again".
- Fix: draw downloads as `EpisodeListItem` rows with Play and a long-press Remove; sentence case throughout; no Wi-Fi-only choice exists for "Download all episodes" (`data/DownloadWorker.kt:42`), add one to the confirm dialog.
- Confidence: certain.

### F37 [minor] Listen together: a guest's dead controls are unexplained, and End room does not ask
- Where: `ui/screens/Player.kt:270-285` (disabled with no line); `RoomStatus.In.held` is never drawn; `ui/ListenTogether.kt:147-151` (one tap ends it for everyone; offline it silently does nothing, `together/ListenTogether.kt:125-135`).
- Fix: one line on the sheet in a room ("Listening with 3 · the host has the controls", "Paused for you · the room plays on"); confirm End room; say "Could not reach the room." when End fails.
- Confidence: certain.

### F38 [minor] Dead rows and missing haptics in Library
- "Marks · In 3 scripts" is not clickable (`LibrarySides.kt:228-233`): it should open the list of marked scripts or lose its row look. The Listening / Making switch plays no `selection` haptic (`:113-124`), against AGENTS.md. With Voices open, dozens of voice rows stand between Account and About (`LibraryScreen.kt:216-223`): cap at five with "All voices".
- Confidence: certain.

### F39 [minor] Back at the root of Search, Record or Library leaves the app
- Where: `ui/AppRoot.kt:215-218` (nothing handles Back at a tab root).
- Why wrong: Material navigation: Back from a non-start top-level destination returns to the start destination first.
- Fix: `BackHandler(enabled = selected != Tab.Home && stack.size == 1) { selected = Tab.Home }` (predictive back shows Home).
- Confidence: suspect on `NavDisplay`'s own handling.

### F40 [minor] Not launch-ready pieces
- The TV banner is flat grey-blue text, not the On Air mark (`android/app/src/main/res/drawable-xhdpi/tv_banner.png`; §9.2 "The banner is a placeholder").
- The Wear app says "Waiting on the phone" forever (`android/wear/.../WearActivity.kt:39-47`): do not publish it with the phone app.
- Docs behind the code: §9.1 says the car's "Stations and Browse are empty. No artwork." (both are built); §3.4 says the link filters are off (the manifest has the https filter on); §4.4 still says "Versions".
- Confidence: certain.

## Redesign proposals

1. **One Search filter bar with a state.** Replace the single sideways chip row with: a leading "Clear" when anything is set, then selected values as removable chips, then four menu chips (Genre, Decade, Network, Sort) and the "Has a script" toggle, each menu listing only values with results and their counts from one `facetClause` that knows every facet and the shows / singles line. The letter jump moves to its own row on TV. This closes F3, F4, F5, F8 and F14 with one query path and one control form.

2. **Now Playing that says what is happening.** One status line under the title carries, in order of precedence: Loading, the failure, "On the air · {station}", "Listening with N", the sleep timer. The queue is a button on the sheet at every width. The transport hides what the state forbids instead of greying it. Closes F2, F20, F24, F30, F37.

3. **Listening state on every row and one primary Play.** `GrammarRow` gains a state slot (played, minutes left, downloaded); one `PlayButton` composable in three sizes (36 row, 56 page, 72 player) replaces the seven forms; the series page leads with Play / Resume; item pages cap the head so Play is on the first screen. Closes F10, F15, F16, F17, F18, F21, F36.

4. **Home drawn from disk, with a bounded Continue.** Persist the last Home payload; show three Continue rows with "All N"; reserve the hero's height. Closes F13, F19, F32.

5. **TV focus contract in one place.** `tvFocusMark(shape)` applied by a single `tvClickable` modifier (mark, then click), focus restored per route, a Now Playing rail item, vertical padding on rails. Closes F6, F7, F22, F23.

## Not covered

- Read in outline only, not in full: `ui/RadioView.kt`, `ui/RadioArt.kt`, `ui/RadioSprites.kt`, `ui/RadioModeStage.kt`, `ui/LabelDrawing.kt`, `ui/Art.kt`, `ui/NowPlayingPeople.kt`, `data/RadioSpec*.kt`, `data/RadioChrome.kt`, `data/RadioDial.kt`, `radio/Tonight.kt`, `radio/Stations.kt`. The skeuomorphic radios' gestures, knob semantics and ten-foot behavior were not audited against RADIOS-DESIGN beyond radio mode's shell.
- `account/` (Accounts, SignIn, SessionStore, SyncEngine, WorkerApi) and `together/RoomProtocol.kt`, `RoomsApi.kt`, `EngineRoomPlayer.kt`: only their UI and the room session were read. Sign-in, sync conflicts and token refresh were not audited.
- `playback/CastRoute.kt`, `CatalogLengthSeeking.kt`, `SessionArtwork.kt`, `CarArt.kt`, `VolumeLeveler.kt`: not read. Google Cast behavior is unaudited; the brief's `ui/CastUi.kt` is the voice-casting UI (plays), of which only the delete control was checked.
- `data/DownloadStore.kt`, `DownloadWorker.kt`, `UserStore.kt`, `CatalogRepository.kt`, `CatalogFiles.kt`, `navigation/LaunchDoors.kt`: read by search only.
- `docs/TV-PLATFORMS.md` and `docs/RADIOS-DESIGN.md` were read by heading; ANDROID-DESIGN.md in full.
- Nothing was run: TalkBack order, font scale 1.3, predictive back animation, process death, and every TV focus path are from the code. Items marked suspect need the Pixel 8a and the Google TV.
