# Apple gap audit: surfaces the listen audit did not cover (CarPlay, Watch, Top Shelf, system hooks, Mac menu bar, deep links, downloads, iPad, account)

Read 2026-12-19, current main, read-only. Skipped everything `apple-listen.md` already lists (F1-F34); where a finding extends one, it says so. Nothing was built or run.

## Flow map

**CarPlay** (`iOS/CarPlay_iOS.swift`, `Core/Car/CarLibrary.swift`, `CarStations.swift`; dormant until the entitlement lands). Root `CPTabBarTemplate`, four tabs in order: `Continue`, `Stations`, `Browse`, `Downloads` (symbols play.circle, radio, square.grid.2x2, arrow.down.circle). Browse folders: `Shows you follow`, `Popular shows`, `Genres`, `By length`; show -> its episodes, or `Season N`/`Undated` when over 100 episodes across seasons. Message rows: `Open Ear Drama on your phone to download the catalog`, `Taking too long. Try again in a moment`, `Stations need a connection`, `Nothing is on the air right now`, `Nothing in progress`, `No downloads yet`, `Follow a show on your phone and it appears here`, `Nothing here yet`. Tapping an episode or station plays and pushes the shared `CPNowPlayingTemplate`. No search, no Now Playing buttons configured.

**Apple Watch** (`watchOS/EarDramaWatchApp.swift`): one list titled `Continue`; empty text `Waiting on the phone`; rows are raw ids. Not embedded in the phone app (`project.yml:254-259`).

**Top Shelf** (`TopShelf/ContentProvider.swift`, `Core/TopShelf/*`): one section `Continue listening`, up to 10 square items titled `Show: Episode`; select and play both open `eardrama://episode/{id}`. Nil (static image) when nothing in progress.

**System hooks**: no widget, App Intent, Siri/Shortcuts intent, `NSUserActivity` (Handoff/Spotlight) or Live Activity exists anywhere in `apple/` (grep: only `onContinueUserActivity(NSUserActivityTypeBrowsingWeb)` at `App/EarDramaApp.swift:122`, the receive side).

**Mac menu bar** (`App/EarDramaApp.swift:128-135`; `macOS/ContentView_macOS.swift`; `Shared/EarScreen.swift`; `Shared/ScriptReader.swift`; `Shared/StudioViews.swift`): File (replaced New group): `New Script…` ⌘N, `Open Script…` ⌘O, `New Window` ⇧⌘N. Go: `Home`/`Search`/`Record`/`Library` ⌘1-4, `Surprise` ⇧⌘S, `Search` ⌘F, `Back` ⌘[. Controls: `Play`/`Pause`, `Back 15 Seconds` ⌘←, `Forward 30 Seconds` ⌘→, `Speed`, `Sleep Timer`, `SharePlay`/`Leave SharePlay`, `Download Episode`/`Remove Download`, `Add to Queue`/`Remove from Queue`, `Share Episode`, `Automatic transcript` ⌥⌘T, `Radio` submenu, `Show Radio`/`Hide Radio` ⌥⌘R. Recording: (studio) `Record`/`Stop`/`Pause`/`Cancel`, `Done`/`Keep`, `Record Again`, `My Next Line`, `My Previous Line`, `Show Studio` ⌥⌘I; (no studio) `Record`, `Keep`, `Again`, `Previous Line`, `Next Line`, `Run-Up`. Casting: `Play Episode`, `Back 5 Seconds`, `Back to the Line`, `Leave Out`, `Give to`. Reader: `Next Page`, `Previous Page`, `Page Down`, `Page Up`, `Turn Page`, `Turn Page Back`, `First Page`, `Last Page`, `My Next Line`, `My Previous Line`, `Bigger Text` ⌘+, `Smaller Text` ⌘-, `Default Text Size` ⌘0. Marks: `Highlight` ⇧⌘H, `Underline` ⌘U, `Breath` ⌘/, `Pause` ⇧⌘/, `Beat` ⇧⌘B, `Note` ⇧⌘N, `Show Marks`/`Hide Marks` ⇧⌘M. Help: `Ear Drama Website`, `Acknowledgments`, `Privacy`, `Take-Down Requests`.

**Deep links** (`Core/Store/DeepLink.swift`, `.well-known/apple-app-site-association`, `DEEP_LINKS.md`): series, episode, person, drama, search/browse, library, parts, read/{CODE}, read, read/pair, invite#token.

**Downloads** (`Core/Downloads/*`, `Shared/Downloads.swift`): episode row `Download` / `Downloading` + `Cancel Download` / `Downloaded · size` + `Remove Download` / `Download failed` + `Try Again`; series menu `Download All Episodes`, `Download {season}`, `Remove Downloads`; confirmation `Download N episodes?` + `About X.`; Library `Downloads` row, place `Downloads` with `Remove`, `Remove All Downloads`.

**Account** (`Shared/AccountScreen.swift`, `Shared/ExportViews.swift`, `Core/Account/*`): `Account` page, sign-in buttons, `Sync Now`, `Sign Out`, `Delete Account` (confirm `Delete Account?`), `Export my data` (`Everything (JSON)`, `History (CSV)`).

## Findings

### G1 [major] CarPlay will not connect when the entitlement lands: the scene manifest never says multiple scenes
Surface: CarPlay (iPhone build).
Where: `project.yml:136` (`INFOPLIST_KEY_UIApplicationSceneManifest_Generation: YES`, no `UIApplicationSupportsMultipleScenes`), `apple/Resources/EarDrama-Info.plist` (no scene manifest), `apple/README.md:226-236` (the switch-on steps list only the entitlement).
What a new user experiences: the owner follows the README, gets the entitlement, ships; the car shows "no app" or the app's icon opens nothing, and nothing in the phone app hints why.
Why it is wrong: CarPlay needs a scene manifest with `UIApplicationSupportsMultipleScenes` true so the template scene can run beside the phone scene; the generated manifest defaults it to NO. The dynamic `configurationForConnecting` (`CarPlay_iOS.swift:24-39`) never runs if the system refuses a second scene. The README's checklist would not catch it, and the simulator cannot test it before the grant.
Proposed fix: add `INFOPLIST_KEY_UIApplicationSupportsMultipleScenes: YES` (iOS only) now (this also gives iPad a second window, see G22) and add it to the README's switch-on steps; add a CI check that the built iOS Info.plist carries it. Verify in the CarPlay simulator once the entitlement is in a development profile.
Confidence: suspect (needs the entitlement to prove; the rule is Apple's documented requirement).

### G2 [major] The Mac's Reader, Studio and Recording menus put bare keys in the menu bar, against the binding doc
Surface: Mac menu bar.
Where: `Shared/ScriptReader.swift:1909-1921` (bare ←, →, Page Up/Down, Space, Home, End, J, K), `Shared/StudioViews.swift:1062-1103` (bare Space, Return, R, J, K, L, S), `macOS/ContentView_macOS.swift:387-401` (bare Space, Return, R, ↑, ↓). Contradicts `docs/macOS-DESIGN.md` §5.3 ("No item takes a bare key, because a bare key in the menu bar is taken from every text field") and the Marks note at line 364 ("a Mac takes no bare letter keys in a document window: they would type").
What a new user experiences: in the reader, typing a note, a line search, a title or a script field while a reader or studio window is focused can turn pages, record, or skip a line instead of typing. A cast sheet name field or the Note composer (`ReaderMarks.swift:597`) is the likely place.
Why it is wrong: menu key equivalents are offered before a text field sees the key; the doc says exactly this and the same app's Controls and Casting menus obey it.
Proposed fix: move these bare keys to per-view `.onKeyPress` (which a focused text field receives first, as Space already does at `ContentView_macOS.swift:60`), keep the menu items without keys, or give them modifier keys (⌥← / ⌥→ for pages, ⌘↩ for Keep). Keep one doc and delete the exception. Add a UI test that types "j k r" into the Note field with the reader focused.
Confidence: suspect on the typing loss (needs a Mac run); certain on the rule violation.

### G3 [major] ⇧⌘N is bound twice: New Window and the Note mark
Surface: Mac menu bar.
Where: `Shared/EarScreen.swift:383-384` (`New Window` ⇧⌘N) and `Shared/ScriptReader.swift:1938-1939` (`Note` ⇧⌘N).
What a new user experiences: in a reader window with text selected, ⇧⌘N opens a new main window instead of adding a note, or the reverse depending on menu order; one of the two never fires.
Why it is wrong: two commands, one key; the Marks menu also disables Note without a selection, so with no selection ⇧⌘N does nothing visible in the reader while the File item is still reachable.
Proposed fix: give Note a different key (⌃⌘N or ⌥⌘N) or drop the key and keep the context menu entry; add a test that walks every `.keyboardShortcut` in `Commands` and fails on a duplicate key + modifier pair (with a seeded duplicate as the negative control).
Confidence: certain.

### G4 [major] CarPlay: a stream that cannot start says nothing to the driver
Surface: CarPlay Continue, Browse, Downloads.
Where: `iOS/CarPlay_iOS.swift:158-162` (episode handler calls `completion()` at once), `:185-194` (`play`: a nil `episodeDetail` returns silently; an error after `player.play` never reaches the car), `:207-216` (Now Playing is pushed whether or not anything plays).
What a new user experiences: in a tunnel or with no signal the driver taps an episode, the row stops spinning, Now Playing opens on an empty player, or nothing happens at all. Continue and Browse list streaming episodes with no mark of which ones will not play offline.
Why it is wrong: extends F1 (a failed stream says nothing outside the full player) to the car, where nobody can open the full player. The car has no `AudioPlayer.errorMessage` surface.
Proposed fix: observe `player.errorMessage` and `catalog.isOnline` in the scene delegate; on a failure present a `CPAlertTemplate` (one line, `OK`) and pop Now Playing; offline, show downloaded episodes first or mark streaming rows disabled with `detailText` "Needs a connection" (a refusal the driver cannot discover by looking). Only push Now Playing after `player.item` is set.
Confidence: certain (the handler paths), suspect (the exact car presentation).

### G5 [major] No Siri, Shortcuts, widget, Handoff or Spotlight on any Apple platform; the car's voice path is written and unreachable
Surface: iPhone, iPad, Mac, Watch, CarPlay, Apple TV.
Where: grep over `apple/` finds no `AppIntent`, `WidgetKit`, `INPlayMediaIntent`, `NSUserActivity`, `CSSearchableItem`. `Core/Car/CarLibrary.swift:194-227` (`search`, `voiceTarget`, `resumeTarget`) has no caller outside tests. `PARITY.md:383` marks widgets 🔮 after 1.0; `docs/iOS-DESIGN.md:1638` says `voiceTarget` waits for a Siri intent.
What a new user experiences: "Hey Siri, play Dragnet on Ear Drama" and "continue my radio drama" do nothing; a driver in CarPlay has no voice path, which CarPlay audio apps are expected to have; the show page open on the Mac does not hand off to the phone; Spotlight finds no show.
Why it is wrong: for a bedtime-and-car audio app this is the entry the app is built for, and Android's twin of `CarLibrary` is already wired to the platform's voice search.
Proposed fix: ship before the year-end release the cheap three: (1) an `AudioPlaybackIntent` "Play" / "Continue" with an `AppEntity` for a series, both calling `CarLibrary.voiceTarget`; (2) `INPlayMediaIntent` handling for CarPlay Siri when the entitlement lands; (3) `.userActivity("app.eardrama.view", ...)` on the episode and series pages with `webpageURL = SiteLinks.episode(id)`, which the existing `onContinueUserActivity(NSUserActivityTypeBrowsingWeb)` already receives (Handoff and Spotlight for free). Update PARITY rows for each. Widgets stay deferred as ruled.
Confidence: certain (absence); the design call is the owner's.

### G6 [major] Mac: `onOpenURL` on a `WindowGroup` opens a new main window per link, and each main window shares one navigation state
Surface: Mac, Universal Links and `eardrama://`.
Where: `App/EarDramaApp.swift:98` (`WindowGroup(id: "main")`), `:121-124` (`onOpenURL`, `onContinueUserActivity`), `ScriptCommands_macOS` `New Window` (`Shared/EarScreen.swift:383`), `macOS/ContentView_macOS.swift:13-41` (every window reads `store.selectedTab` and `store.path(for:)`).
What a new user experiences: a link tapped in Safari or Messages with the app already open can open a second main window; the two windows then mirror each other's tab and pushed page (one `AppStore`), and the `.onChange(of: store.reading)` and `.task(id: store.playDoor)` handlers run in both, so a reader or production can open twice.
Why it is wrong: macOS `WindowGroup` creates a window for each handled URL unless `handlesExternalEvents` limits it; and an app with a single shared navigation store cannot show two independent main windows, so "New Window" gives a twin, not a window.
Proposed fix: either make the main scene a single `Window("Ear Drama", id: "main")` and drop File > New Window, or add `.handlesExternalEvents(matching: ["*"])` on the main group with the other groups opting out, and make per-window state (`selectedTab`, paths) `@SceneStorage`/window-local. Pick the first: the app has one player and one history.
Confidence: suspect (needs a Mac run).

### G7 [major] The Mac menu's "Recording" item list is driven by a focused value nothing sets
Surface: Mac menu bar, main window.
Where: `macOS/ContentView_macOS.swift:383-408` (`legacy`), `:246` and `:253` (`recording != nil`), `Shared/RecordingScreen.swift:52` (the only `focusedSceneValue(\.recordingControls ...)`), and no view references `RecordingScreen` (grep: only its own file).
What a new user experiences: the Recording menu, in any window that is not a studio, shows six disabled commands (`Record`, `Keep`, `Again`, `Previous Line`, `Next Line`, `Run-Up`) that can never turn on, plus a second vocabulary: `Again`/`Previous Line` here and `Record Again`/`My Previous Line` in the studio.
Why it is wrong: dead code in the menu bar, two names for one thing, and the Controls menu's `recording != nil` guard (`:253`) can never be true.
Proposed fix: delete `RecordingControls`, `RecordingScreen`, `legacy`, and the `recording` guards; when no studio is focused, show the studio's items disabled (`StudioCommandItems` with a nil model) so the menu keeps its shape. Delete `RecorderView` if the grep for callers is also empty.
Confidence: certain.

### G8 [major] Mac: ⌘← and ⌘→ skip the episode and take the cursor keys from every text field
Surface: Mac menu bar, Controls.
Where: `macOS/ContentView_macOS.swift:254-259`.
What a new user experiences: in the Search field, a cast name field or the script editor, ⌘← (start of line) and ⌘→ (end of line) skip 15 seconds back or 30 forward instead of moving the cursor.
Why it is wrong: §5.3's own reason (a menu key is taken from every text field) applies to these two equally; macOS text editing owns ⌘←/→.
Proposed fix: use ⌥⌘← and ⌥⌘→ (Music's idiom for seeking is ⌥⌘ arrows), or ⌘⇧←/→ is also text selection, so ⌥⌘ only. Update §5.3's table.
Confidence: suspect (AppKit routes key equivalents before the field; confirm on a Mac).

### G9 [major] Downloads: no check for free space, no cellular or Low Data Mode choice, and a failure is never explained
Surface: iPhone, iPad, Mac.
Where: `Core/Downloads/BackgroundDownloadTransport.swift:23-33` (`allowsCellularAccess` left true, no `allowsConstrainedNetworkAccess = false`), `Shared/Downloads.swift:222-226` (the plan sheet states "About X." and never compares it with the space left), `Core/Downloads/DownloadStore.swift:418-422` and `:429-437` (a full disk or a 404 both end as `Download failed`).
What a new user experiences: "Download All Episodes" on a 600-episode show on cellular starts hundreds of tasks; on a nearly full phone half the files fail at the move and the Downloads place shows a column of `Download failed` with no cause; Low Data Mode is ignored.
Why it is wrong: a confirmation that says "About 38 GB" and lets the person proceed with 3 GB free is a control that lies by omission; storage failures are the one cause the person can fix.
Proposed fix: in `prepare`, read `volumeAvailableCapacityForImportantUsageKey` (the call already exists in `VoicesOffer.swift:66`) and refuse with `Not enough space: needs X, Y free` as the dialog message; set `allowsConstrainedNetworkAccess = false` and ask once on cellular for a bulk plan; keep the failure's category on the record (`.noSpace`, `.notFound`, `.network`) and name it on the failed row.
Confidence: certain.

### G10 [major] After a relaunch, every interrupted download is marked failed, one at a time to retry
Surface: iPhone, iPad, Mac.
Where: `Core/Downloads/DownloadStore.swift:360-364` (`reconnect`: any queued or downloading record whose token the system no longer carries becomes `.failed`), `Shared/Downloads.swift:113-122` (Try Again exists only on the episode page), `:31-170` (the Downloads place has no retry).
What a new user experiences: a bulk run killed by a reboot or a force-quit leaves hundreds of `Download failed` rows; the only repair is opening each episode and pressing Try Again.
Why it is wrong: a background session survives app death, so only the transfers the system lost are failed, but the person has no bulk way back; `DownloadPlan` already knows how to restart failed ones.
Proposed fix: a `Try Again` row action and a section header action `Retry N failed` on the Downloads place, calling `downloads.download(DownloadPlan(requests, records:))` from the stored records (the `DownloadRecord` has the url); also show a failed count in the Library row summary.
Confidence: certain.

### G11 [minor] CarPlay never reconciles downloads or catalog when the car launches the app with no phone window
Surface: CarPlay Downloads, Continue.
Where: `App/EarDramaApp.swift:114` (`downloads.reconnect()` is a `.task` on the window content), `:244-258` (`catalog.start`, `account.start`, sync: `RootView` tasks), `iOS/CarPlay_iOS.swift:77-80` (the scene starts only the catalog).
What a new user experiences: started cold from the car, the Downloads tab lists records whose files were removed (until the phone window opens once), and a bulk download left `queued` shows as downloaded-looking rows that fail when tapped.
Why it is wrong: `localFile` checks the file exists (`DownloadStore.swift:242-246`), so playback falls to the network, but the list shows what the person cannot play offline in the one place they chose for offline.
Proposed fix: call `await CarPlayServices.downloads?.reconnect()` beside `catalog.start()`; in `CarLibrary.downloaded()` list only records with `state == .downloaded` and an existing file (the closure at `CarPlay_iOS.swift:120` already filters state; add `localFile != nil`).
Confidence: suspect.

### G12 [minor] CarPlay: a list that loaded slowly or empty has no way to try again, and the first tab is never reloaded when it is the one already showing
Surface: CarPlay.
Where: `iOS/CarPlay_iOS.swift:95-98` (reload only on `didSelect`), `Core/Car/CarLibrary.swift:92-94`, `:165` (`Taking too long. Try again in a moment`), `:68` (`showsSpinnerWhileEmpty` only from 18.4, `CarPlay_iOS.swift:68`).
What a new user experiences: `Taking too long. Try again in a moment` stays until the driver switches tabs and back (selecting the visible tab does nothing); on iOS 18.0-18.3 the lists are blank, not spinning, until the catalog opens; folders pushed from a tab never refresh.
Why it is wrong: extends F34's staleness; a message that tells the driver to try again with nothing to press.
Proposed fix: give message rows a handler that reloads the template they sit in; set `emptyViewTitleVariants = ["Loading"]` on the four tabs for 18.0-18.3 before the first fill; reload on `catalog.state` and `history.inProgressIDs` changes while connected.
Confidence: certain for the dead end, suspect for the 18.0-18.3 blank.

### G13 [minor] CarPlay Now Playing carries no buttons beyond the system's: no speed, no sleep timer, no Up Next
Surface: CarPlay Now Playing.
Where: `iOS/CarPlay_iOS.swift:207-216` (pushes `CPNowPlayingTemplate.shared`, never calls `updateNowPlayingButtons`; `CPNowPlayingTemplate.shared.isUpNextButtonEnabled` unset); `Core/Player/AudioPlayer.swift:895-913` (rate command present; `nextTrackCommand.isEnabled = false`).
What a new user experiences: the bedtime listener's sleep timer and the long-drive listener's speed are on the phone only; Up Next shows nothing.
Why it is wrong: the player's two signature controls (sleep, speed; the learning-oriented "bedtime and the car" promise) have no car verb.
Proposed fix: add `CPNowPlayingPlaybackRateButton` and a custom `CPNowPlayingImageButton` for the sleep timer cycling `SleepTimer.options`; `isUpNextButtonEnabled = true` with the queue as a `CPListTemplate` (the queue is already `player.queuedIDs`).
Confidence: certain.

### G14 [minor] Apple Watch stub: never populated, shows raw ids, and is not shipped
Surface: Watch.
Where: `watchOS/EarDramaWatchApp.swift:39` (`Text(id)` prints `dragnet|1949-06-03`), `:6-23` (`ListeningHistory` reads the watch's own empty defaults; no WatchConnectivity anywhere in `apple/`), `project.yml:254-259` (not embedded).
What a new user experiences: if it ever ships, `Waiting on the phone` forever, because no code hands the history over; if it had history, a list of internal ids. It cannot play or control anything.
Why it is wrong: extends F34 (raw ids); there is no path from phone to watch, so the empty state's promise is false. App Review sees a watch app that does nothing.
Proposed fix: keep it out of the 1.3.0 archive (confirm the phone app does not embed it and PARITY says ⏳); when it grows, push the in-progress list as `WCSession.updateApplicationContext` with titles resolved on the phone, and add Play/Pause and 30-second skip through `MPRemoteCommandCenter` / the phone's session.
Confidence: certain.

### G15 [minor] Top Shelf: an item with no allowed picture is a blank tile, and Play does not play
Surface: Apple TV Top Shelf.
Where: `TopShelf/ContentProvider.swift:319-323` (image set only when `artURL` is non-nil; `playAction` and `displayAction` are the same episode link), `Core/TopShelf/TopShelfSnapshot+Catalog.swift:17-18` (artwork withheld when a face owes a credit).
What a new user experiences: a Continue item for a credited-portrait series shows an empty tile with a title; pressing Play on a Top Shelf item opens the episode page instead of resuming (the Continue promise), costing a second press.
Why it is wrong: "no artwork rather than a stand-in" is right, but a sectioned item with no image still draws a placeholder tile; and a Continue shelf item is the one place Play should resume.
Proposed fix: for an item with no art, render the show's label art (`LabelView.image`, already used on Now Playing) in the app and writing it into the group's Caches with `file://` URL, so no tile is blank; add `eardrama://play/{id}` (twin `https://eardrama.org/episode/{id}?play=1`, documented in DEEP_LINKS first) for `playAction`.
Confidence: suspect (tile look needs a TV), certain (the Play action).

### G16 [minor] Top Shelf order and staleness rest on the TV staying on the Continue task
Surface: Apple TV Top Shelf.
Where: `tvOS/ContentView_tvOS.swift:42-50` (publish happens in a `.task` of the tab view, only while the app runs; skipped while `catalog.state != .ready`), `Core/TopShelf/TopShelfSnapshot.swift:352-357`, `:416-428`.
What a new user experiences: after finishing an episode on the phone and syncing, the shelf keeps the old Continue list until the TV app is opened again; a first launch with a slow catalog writes nothing, so a stale snapshot from an older version survives an update.
Why it is wrong: staleness cannot be seen by the person, and there is no expiry on a snapshot.
Proposed fix: add `writtenAt` to the snapshot and have the provider return nil when it is older than 14 days; on the TV, publish also from `scenePhase == .background`.
Confidence: suspect.

### G17 [minor] The sign-in "Delete Account" message promises less than the deletion does
Surface: iPhone, iPad, Mac (TV has its own).
Where: `Shared/AccountScreen.swift:97-99` ("Your synced history, queue, and follows are deleted from the server."), `worker/src/account.js:93-105` (also deletes takes, parts, consents, reports, blocks, productions; clears other people's references).
What a new user experiences: a person who recorded parts in a class or shared room is told only about history, queue and follows, then loses their recordings on the server.
Why it is wrong: App Store 5.1.1(v) and the owner's 2026-11-21 ruling (delete who-recorded-what, keep ear dramas) mean the confirmation is where the person learns what goes; a destructive action should name its consequences.
Proposed fix: one line from the data: "Your recordings and parts on the server are deleted too. Ear dramas others made with you stay." (state the ruling exactly); fail-safe the line so it appears only when the person has productions (`plays.store.productions` is on the screen's environment).
Confidence: certain (the message), the wording is the owner's.

### G18 [minor] "Export my data" can crash when two stored ids forward to one
Surface: Account and Library foot (iPhone, iPad, Mac).
Where: `Shared/ExportViews.swift:92-93` (`Dictionary(uniqueKeysWithValues:)` over `catalog.episodes(ids)` and `catalog.series(...)`); `Core/Catalog/CatalogDatabase.swift:487-497` (`episodes(ids:)` returns one row per resolved id, so two ids that forward to one return the row twice); the Car code already guards the same call (`CarLibrary.swift:268`, `uniquingKeysWith`).
What a new user experiences: after the catalog moves an id and history/queue hold both the old and new, opening Account traps the app (the export is gathered when the row appears, signed in or not).
Why it is wrong: a precondition crash in a settings-adjacent screen the person visits to delete their data.
Proposed fix: `uniquingKeysWith: { a, _ in a }` on both dictionaries; add a test with two ids forwarded to one.
Confidence: suspect (needs a forwarded pair, which §3.5 forwarding produces).

### G19 [minor] Mac: the Controls menu hides Download when an episode is not downloadable, and Next Story, Level and Queue have no menu items
Surface: Mac menu bar.
Where: `macOS/ContentView_macOS.swift:284-295` (no item at all when `isDownloadable` is false; the doc says commands are disabled, never hidden, §5.3), `:143` and `:131` (Next Story and Level are in the bar only), `:146` (queue button only).
What a new user experiences: Download disappears from the menu for unclaimed episodes with no hint; Next Story, Level and "Open the queue" can be reached only by pointer; a keyboard user cannot reach them.
Why it is wrong: contradicts §5.3's "every playback command is in the menu bar" and "disabled, never hidden".
Proposed fix: render `Download Episode` always, disabled when not downloadable (a disabled item is the refusal the person can see); add `Next Story`, `Level` (toggle), and `Show Up Next` items.
Confidence: certain.

### G20 [minor] Mac: there is no Settings command; ⌘, does nothing
Surface: Mac menu bar, app menu.
Where: `App/EarDramaApp.swift:128-135` (no `Settings` scene, no `CommandGroup(replacing: .appSettings)`); Library's foot is the settings home (owner 2026-11-22, `library_is_the_settings_home`).
What a new user experiences: ⌘, and the app menu's absent "Settings…" give nothing, the one shortcut every Mac user tries for voices and the radio.
Why it is wrong: not a Settings page (the owner's rule stands); the app menu still advertises none and the keyboard route to Library's preferences section is missing.
Proposed fix: `CommandGroup(replacing: .appSettings) { Button("Settings…") { store.selectedTab = .library; scroll to the foot } }` ⌘, opening Library's `Account and preferences` group. Owner call: this proposes a route, not a page.
Confidence: certain (absence).

### G21 [minor] Mac: two forms of one command name and a Back that has no Forward
Surface: Mac menu bar.
Where: `Shared/EarScreen.swift:359` (`Play Episode`/`Pause Episode` in Casting) vs `macOS/ContentView_macOS.swift:252` (`Play`/`Pause` in Controls); `ScriptReader.swift:1934` (`Pause` mark) vs the transport's `Pause`; `ContentView_macOS.swift:215` (`Back` ⌘[ with no `Forward` ⌘]).
What a new user experiences: three commands named Pause in three menus with different effects; a `Back` with no `Forward` after an accidental back.
Why it is wrong: two names for one thing across the menu bar; navigation commands come in pairs.
Proposed fix: name the mark `Pause Mark` (and `Breath Mark`, `Beat Mark`); add `Forward` ⌘] if the navigation path keeps a forward stack (else say Back only, accepting the pair gap).
Confidence: certain.

### G22 [major] iPad: no hardware-keyboard shortcuts and no menu-bar commands for playback or navigation, and one window only
Surface: iPad.
Where: `iOS/ContentView_iOS.swift` (no `keyboardShortcut`, no `onKeyPress`); `App/EarDramaApp.swift:126-137` (`.commands` is macOS-only); `project.yml:136` (no multiple scenes); the only iPad keys are the studio's and the reader's (`ScriptReader.swift`, `AlongModel.swift:250-258`).
What a new user experiences: with a keyboard case, Space does not pause, ⌘1-4 does not change tab, ⌘F does not search, and the iPadOS menu bar shows only the system's items; there is no way to open a second window in Stage Manager.
Why it is wrong: `docs/iOS-DESIGN.md` binds the iPad to the same verbs; the Mac already has each command, written once for the menu bar. `docs/macOS-DESIGN.md` §5.3-5.5 can be shared.
Proposed fix: share `GoCommands_macOS` and the playback commands as `Commands` on iOS (SwiftUI `.commands` works on iPadOS 14+); declare multiple scenes (G1) and decide per iPad design whether a second window is allowed (the shared `AppStore` would then mirror, see G6, so keep one window and set `UIApplicationSupportsMultipleScenes` with `handlesExternalEvents` limits).
Confidence: certain for the missing shortcuts, suspect for window behavior.

### G23 [minor] Universal Links: `/browse`, `/library/…` subpaths and the OAuth return are decided in code but not in the site-association file
Surface: Deep links, iPhone, iPad, Mac.
Where: `Core/Store/DeepLink.swift:21` (`browse` parses, Decision 092) vs `.well-known/apple-app-site-association` (no `/browse`, no `/read/pair`, no `/search/`); `DEEP_LINKS.md` table has no `browse` row.
What a new user experiences: `https://eardrama.org/browse?...` shared from the web opens in Safari, never the app, though `eardrama://browse` opens it.
Why it is wrong: the doc's rule is "Declare an AASA path only after the app that handles it is" shipped, and "Add a row BEFORE adding a deep link in code"; the code is ahead of both. `tools/test_deep_links.mjs` holds AASA equal to Android's filter and the 404 forwarder, not to `DeepLink.parse`.
Proposed fix: add `{"/":"/browse"}` and `/read/pair`, add the DEEP_LINKS row and Android's twin in the same change, and make `test_deep_links.mjs` also read the heads from `DeepLink.swift` and fail on any head the AASA omits.
Confidence: certain.

### G24 [minor] A link to content the catalog does not have lands on an empty page, not a message, when the app starts cold
Surface: Deep links, every Apple platform.
Where: `Core/Store/DeepLink.swift:17-20` (a series/episode/person/drama head with any value is accepted), `App/EarDramaApp.swift:211-225`, the inbox consumer at `App/EarDramaApp.swift:260` onward, the pages' `Series not found` / `Episode not found` states (listed in `apple-listen.md`'s flow map).
What a new user experiences: a cold start from a link opens before the catalog is ready; the page shows `…not found` for a second, then the content, or stays `not found` if the first catalog download is still running and the page asked once.
Why it is wrong: F14 covers pages that load forever; this is the opposite, a false `not found` before the catalog opens, on the path every share lands on.
Proposed fix: hold the inbox request until `catalog.state == .ready` or failed (the pushing code already knows `whenReady()`, `CatalogStore.whenReady`), and show `Opening…` through the loading state, not `not found`; on a failed first download show the offline state with Try Again.
Confidence: suspect.

### G25 [minor] The Top Shelf and the tvOS scheme hand the app a link the TV may not route
Surface: Apple TV deep links.
Where: `Core/TopShelf/TopShelfSnapshot.swift:361-366` (`eardrama://episode/{id}`), `App/EarDramaApp.swift:218-224` (a TV ignores invite only), `DEEP_LINKS.md:65` (tvOS: scheme only).
What a new user experiences: unchanged and fine for episode links; but `drama`, `read` and `parts` links on a TV (a shared Read Together code scanned or opened) are accepted and posted to the inbox with no TV route for `parts`.
Why it is wrong: an inbox request that nothing consumes either lingers and fires later at an unrelated moment, or is dropped silently; DEEP_LINKS says a TV ignores `/parts`.
Proposed fix: ignore `.parts`, `.join`, `.seat` and `.script` in `open(_:)` under `#if os(tvOS)`, as `.invite` already is, and add a test that posts each head into a tvOS-configured store.
Confidence: suspect.

### G26 [minor] Download rows and the Mac menu: removing a download asks nothing, and a running one reads as "Remove Download"
Surface: Mac menu bar, iPhone/iPad Library.
Where: `macOS/ContentView_macOS.swift:284-285` (`Remove Download` for any record, including a running one, with no confirmation or undo), `Shared/Downloads.swift:35-36` (the swipe action removes the file at once).
What a new user experiences: a stray ⌘-click or swipe deletes a 40 MB file offline; a transfer shows as `Remove Download`, not `Cancel`.
Why it is wrong: destructive action without confirm or undo; two names for one command (`Cancel Download` elsewhere).
Proposed fix: label by state (`Cancel Download` while active); a removal of a finished file offers `Undo` for the session (keep the file one beat in a trash folder) or confirms when offline (when the file cannot be fetched again).
Confidence: certain.

### G27 [minor] A download never starts from an episode that is not clean, and the page says nothing
Surface: iPhone, iPad, Mac episode page.
Where: `Shared/Downloads.swift:22-30` (`case nil:` draws the button only `if detail.episode.isDownloadable`), `:176-178` (the series menu is absent when nothing is clean).
What a new user experiences: most unclaimed episodes show no Download at all; a person who found the button on one show wonders where it went on the next, and the Mac menu loses it too (G19).
Why it is wrong: Decision 071 (as amended) is a rule the person cannot discover by looking; the owner's captions rule allows a refusal.
Proposed fix: show a disabled `Download` with one line "Streams only" under it on non-clean episodes (a refusal, not an explanation); keep the series menu but disabled with the same line.
Confidence: certain (the absence); the line is the owner's call.

### G28 [minor] The download progress bar says "Downloading" on every row, never which, and a stuck queued row has no state
Surface: iPhone, iPad Downloads place.
Where: `Shared/Downloads.swift:158-163` (`ProgressView(value:)` with `accessibilityLabel("Downloading")`, no value), `Core/Downloads/DownloadStore.swift:384-395` (`queued` rows with `fraction == nil` show an empty bar for as long as four per host are busy).
What a new user experiences: a bulk run shows hundreds of rows at 0% for an hour; VoiceOver reads "Downloading" for each with no percent.
Why it is wrong: a count or state that does not say it is waiting; the episode page's version has `accessibilityValue` and this one does not.
Proposed fix: `Waiting` text for `.queued` and the percent as `accessibilityValue`; a header `N of M downloaded` on the place.
Confidence: certain.

### G29 [minor] The Account row on the TV and the "Sign-in is not available in this build" text read as a defect to a reviewer
Surface: Account.
Where: `Shared/AccountScreen.swift:5-26` (row disabled at `.unavailable`), `:121-123`; builds without ids show it.
What a new user experiences: a disabled row `Not available` in a shipping build is possible if `Accounts.xcconfig` keys are empty in CI (unlike local).
Why it is wrong: App Review testing 4.8/5.1.1(v) needs a working Sign in with Apple and a working Delete Account on the reviewer's device; a build with empty ids fails review with no code defect.
Proposed fix: add a release gate in `appstore-build` (the restore-last-green rule applies, so do it in a separate check step) that fails the archive when `EDGoogleClientID` or `EDWorkerURL` still hold a placeholder; also test the Delete Account path end to end in the review demo.
Confidence: suspect.

### G30 [minor] Mac accessibility and focus: the sidebar `List` and the 15-control transport bar have no rotor structure or full-keyboard-access order
Surface: Mac VoiceOver, Full Keyboard Access.
Where: `macOS/ContentView_macOS.swift:24-26` (a bare `List` of `Label`s with no landmark), `:94-184` (one flat `HStack` of 15 controls, the AirPlay `NSViewRepresentable` at `:140` has `.help` but no `accessibilityLabel`), `RoutePicker_macOS` (`:413-425`).
What a new user experiences: with VoiceOver the AirPlay control is announced by its class; Tab walks through 15 controls before it reaches page content; no `accessibilityElement(children: .contain)` and label `Playback` groups the transport.
Why it is wrong: extends F6 (the transport is too wide) to the keyboard and VoiceOver cases; an unlabeled icon control.
Proposed fix: wrap the transport in `.accessibilityElement(children: .contain).accessibilityLabel("Playback")`, label the route picker `AirPlay`, add `.accessibilityAddTraits(.isHeader)` on section titles, and `.focusSection()` for sidebar versus detail.
Confidence: suspect (needs a VoiceOver run).

### G31 [minor] iPhone Duo: closing the phone with the player in `panes` presentation is decided once, and a fold during `Add a Script` or the reader has no state-keeping rule written
Surface: iPhone Duo, iPad Stage Manager resize.
Where: `iOS/ContentView_iOS.swift:70-95` (`PlayerPresenter` reads width once when the player opens, as Decision 080 says); `docs/research/IPHONE-DUO.md` §5.2, §10 (the fold mid-take is handled; the other pushed pages are not stated).
What a new user experiences: unknown; the Decision covers the player and a take. A Stage Manager window resized below 700 pt keeps a `panes` cover that no longer fits while the sheet form is open, and the reverse leaves a sheet in a wide window.
Why it is wrong: the stated invariant ("a fold or resize changes its layout, never its presentation") is held for the player only.
Proposed fix: one UI test that resizes a regular window through 860/700/560 with the player open and the reader open; record the result in IPHONE-DUO.md.
Confidence: suspect.

## Redesign proposals

1. **One command table for Mac and iPad.** Today the Mac has seven `Commands` structs with their own keys (G2, G3, G7, G8, G19, G21) and the iPad has none (G22). Write one `AppCommands` table (verb, title, key, enabled, action) read by the Mac menu bar and by the iPad's `.commands`, with a test that fails on a duplicate key, a bare key outside the studio, or a command named twice. It also fixes the doc's own contradiction (§5.3 vs §4.7).
2. **A listening-entry layer (Siri, Handoff, Spotlight, car voice).** G5, G11, G12 and G13 are one seam: `CarLibrary` already answers `search`, `voiceTarget` and `resumeTarget`. Put an `AudioPlaybackIntent` and an `INPlayMediaIntent` handler on that, plus `NSUserActivity` on the episode and series pages, and let the car, Siri, Shortcuts and Spotlight all call it. This is the only Apple-side feature the audit found that Android already has.
3. **Downloads as a managed place.** G9, G10, G26, G27 and G28 each patch a gap in one owner-promised feature (offline). One design: a Downloads place with a storage bar (used, free), a Wi-Fi-only preference in Library's foot, a failed section with `Retry N`, and refusal lines on non-clean episodes.

## Not covered

- Not built or run: the Mac key-routing claims (G2, G3, G6, G8) and the CarPlay manifest claim (G1) are from code and Apple's documented behavior, not from a Mac or the CarPlay simulator. The entitlement is pending, so nothing on the car screen could be observed.
- Not read in full: `Core/Car/CarStations.swift` (skimmed for `tune`/`list`), `Core/Car/CarArt.swift`, the rest of `Core/Account/*` (only `deleteAccount`, `start`, `APIClient.deleteAccount` and the worker's `account.js`), `Shared/ClassPrivacyViews.swift` and `Core/Plays/AgeGate.swift` (the 13+ question: seen to exist at `ClassPrivacyViews.swift:168-187` and `SharedPlaysViews.swift:601`, not walked; the Make auditor owns it), `macOS/RadioWindow_macOS.swift` lines 1-235, the inbox consumer in `RootView` past `EarDramaApp.swift:260`, `AppStore.swift`.
- `docs/iOS-DESIGN.md`, `macOS-DESIGN.md` and `tvOS-DESIGN.md` were searched by keyword (carplay, keyboard, §5.3, §4.7, §9), not read line by line.
- Not checked: the Android CarLibrary twin (to confirm the parity claim in G5), `EarDrama-tvOS-Info.plist`, `TopShelf.entitlements`, the `appstore-build` workflow, Mac Services and Touch Bar (none exist; Touch Bar is retired hardware), drag and drop beyond finding the three `dropDestination` sites (`OwnScreens.swift:235`, `ReadViews.swift:696`, `RecordScreen.swift:78`), `AppStore.swift`'s inbox hold behavior (G24, G25 are from the parse and open sides only), and the VoiceOver rotor on every Apple surface.
