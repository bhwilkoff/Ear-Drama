# Android gap pass: radio, account, Cast, downloads, TV, Auto, Wear, lifecycle, links (December 2026)

Scope: Android surfaces that `android-listen.md` did not cover (its own "Not covered" list). Read-only source audit of `main`;
nothing was built or run. "certain" follows from the code; "suspect" needs a device. Paths are under
`android/app/src/main/java/com/example/appname/` unless they start with `android/`, `docs/` or `tools/`.
Skipped because `android-listen.md` lists them: F6 to F8 and F22 (TV focus; not re-verified, no TV focus code changed since),
F11 and F12 (download check mark, delete voices), F27 and F29 (killed app / notification opens app), F37 to F40.
The other agent's branch items (Library lists, Play loading, Search filters, theme containers, check mark, microphone check) are not reported.

## Flow map

| # | Screen / sheet | On-screen title | Buttons and controls, as shown | File |
|---|---|---|---|---|
| 1 | Radio mode (full-screen dialog) | (episode title, clickable) | "Close player" (chevron), Radio menu (Off, Match the air date, radios), the radio's knobs and buttons, "Back 15 seconds", Play / Pause, "Forward 30 seconds", options row (speed, Sleep timer, Level volume, Listen together, Cast) | `ui/screens/RadioModeScreen.kt`, `ui/RadioModeStage.kt`, `ui/RadioView.kt`, `ui/RadioArt.kt`, `ui/RadioSprites.kt` |
| 2 | Radio menu | "Radio" (icon) | "Off", "Match the air date", one row per radio (selectable) | `ui/RadioView.kt:250-290` |
| 3 | Account sheet, signed out | "Sign in to sync" (or the caller's `why`) | "Sign in with Google", "Sign in with Apple"; error line | `ui/AccountRow.kt` |
| 4 | Account sheet, signed in | "Signed in with Google/Apple" | "Sync now", "Sign out", "Delete account"; dialog "Delete your account?" ("Delete account", "Cancel") | `ui/AccountRow.kt` |
| 5 | Export sheet | "Export my data" | "Save everything (JSON)", "Save history (CSV)"; "The file could not be saved." | `ui/ExportRow.kt`, `data/DataExport.kt` |
| 6 | Cast | (system Cast button, no label of ours) | Media3 `MediaRouteButton` in the player's options row | `ui/screens/Player.kt:409-413`, `playback/CastRoute.kt` |
| 7 | Downloads place | "Downloads" | Back; per series "Remove"; row Close / Trash icon; "N on this device"; "Remove All Downloads"; dialogs "Remove all downloads?", "Remove this series' downloads?" | `ui/Downloads.kt` |
| 8 | Download control (episode page) | (icon) | "Download", "Cancel Download", "Remove Download, N MB", "Download failed. Try Again" | `ui/Downloads.kt:74-110` |
| 9 | Series download menu and plan dialog | (icon "Download") | "Download all episodes", "Download {season}", "Remove downloads"; "Download N episodes?" / "About N MB." ("Download", "Cancel") | `ui/Downloads.kt:245-302` |
| 10 | Android Auto | "Ear Drama" | Continue, Stations, Browse (Shows you follow, Popular shows, Genres, By length), Downloads; messages "Nothing in progress", "Nothing is on the air right now", "Stations need a connection", "No downloads yet", "Taking too long. Try again in a moment", "Open Ear Drama on your phone to download the catalog" | `playback/CarLibrary.kt`, `CarStations.kt`, `PlaybackService.kt` |
| 11 | Phone-only page (TV) | (one sentence plus address) | Back | `ui/screens/` `PhoneOnlyScreen` via `ui/AppRoot.kt:461` |
| 12 | Wear | "Continue" | "Waiting on the phone" | `android/wear/src/main/java/com/example/appname/wear/WearActivity.kt` |

Names that differ for one thing: "Remove Download" (row) / "Remove downloads" (menu) / "Remove Downloads" (dialog) / "Cancel Download" (two cases); "Download failed" (row text) / "Download failed. Try Again" (page icon); "Sign out" vs the dialog verb "Delete account" used for both the row and the confirm.

## Tool results (run read-only)

- `python3 tools/audit_fire_tv_manifest.py`: prints usage only; it needs an APK path and none is built. Not run against anything.
- `python3 tools/audit_fire_tv_gms.py`: "PASS: Fire TV-safe (zero GMS) AND Cast present on google" with "no build output found; source check only" and "negative control skipped". That pass is false: see G2.
- `python3 tools/audit_tv_g6.py`: "No build output found." Not run.

## Findings

### G1 [major] Android downloads every episode; the "clean episodes only" rule (Decision 071, amended 2026-12-01) is not implemented
- Surface: episode page, series page Download menu, Downloads, bulk plan dialog.
- Where: `ui/Downloads.kt:74-84` (`DownloadButton` offers Download whenever `detail.recordings.isNotEmpty()`), `:257-260` (`prepare` builds a request for every missing id), `data/DownloadStore.kt:64-75` (`DownloadRequest.from` takes `recordings.first()` with no rights test), `:83-91` (`DownloadPlan`). `EpisodeRow` carries `rights` and `rightsBasis` (`data/Models.kt:195-196`); nothing reads them for downloads. Apple has `DownloadRights.downloadable` / `isDownloadable` (`apple/Core/Downloads/DownloadStore.swift:74`, `apple/Tests/DownloadRightsTests.swift`).
- Experience: a listener can store an unclaimed recording ("No rights claim known. Removed on request.") on the phone, and "Download all episodes" counts and sizes every episode, claimed or not.
- Why wrong: AGENTS.md catalog rules and iOS-DESIGN §4.3 / §4.4 say an unclaimed episode streams with no download control and no caption, and a season or series with no clean episodes has no Download item. Android is the one Apple-parity gap on a rights rule.
- Fix: add `isDownloadable(row)` in `data/` (the same predicate as Apple's), hide `DownloadButton` when false (no caption), filter `downloads.missing(ids)` and the plan to clean episodes, hide the season and series menu items when none are clean, add a unit test with a negative control mirroring `DownloadRightsTests`, and update PARITY.md. Earlier downloads stay listed.
- Confidence: certain.

### G2 [major] The Fire TV GMS audit passes without checking anything, and the app carries GMS code unflavored
- Surface: Fire TV, release gate.
- Where: `tools/audit_fire_tv_gms.py:83-108` (`check_sources` looks for the literal `media3.cast` or `libs.play.services` in `build.gradle.kts` lines) against `android/app/build.gradle.kts` (`implementation(libs.bundles.media3)`, whose bundle in `android/gradle/libs.versions.toml:198` contains `media3-cast`; `libs.credentials.play.services`, `libs.googleid`, `libs.play.feature.delivery`, all unflavored) and `android/app/build.gradle.kts` has no product flavors at all.
- Experience: the script prints PASS and "Cast present on google" with no artifact. The same APK that ships to Fire TV contains Cast, Credential Manager's Play-services path and Play Feature Delivery. The runtime guards (`CastRoute.initialize` in `runCatching`, no sign-in on TV, Kokoro install needs Play) make this work, but nothing proves it.
- Why wrong: docs/CI-FLEET.md: a green run must have done something. SCRATCHPAD (2026-10-28) records the owner's choice of one build with Fire TV guarded; that choice needs a test that the guards hold, not a script that passes by pattern.
- Fix: make the script resolve `libs.bundles.*` and catalog aliases, fail when no artifact is built in CI, and add one device or Robolectric check that `CastRoute.initialize` and `GoogleSignIn` stay off with `isGooglePlayServicesAvailable != SUCCESS`. Record the check in the decision, or exit non-zero with "source check only".
- Confidence: certain for the audit gap; suspect for runtime behavior on a Fire TV.

### G3 [major] Fire OS 7 devices cannot install: minSdk 29
- Surface: Fire TV Sticks, Cubes, Fire OS 7 TV editions.
- Where: `android/app/build.gradle.kts:138` (`minSdk = 29`); docs/TV-PLATFORMS.md "TV-PS" and the Fire OS section (line 210): Fire OS 7 is API 28 and needs `minSdk` 28 or lower; Archive Watch runs 23. `tools/audit_fire_tv_manifest.py` would fail this on any APK.
- Experience: the Amazon store (or sideload) filters out the largest Fire installed base; the app reads as "incompatible".
- Why wrong: PARITY.md lists "Android TV / Fire TV" as one cell, and ANDROID-DESIGN §9.2 says Fire TV the same.
- Fix: either drop `minSdk` to 28 (check `DayNight` theme parent, `KeystoreSessionStore`, Credential Manager and `Build.VERSION` guards; the theme comment says API 29 is the floor for DayNight) or state in PARITY.md that Fire TV is not served below Fire OS 8 and remove "Fire TV" from the cell. Run the manifest audit on the release APK in the Play and Amazon upload steps.
- Confidence: certain on the number; whether an Amazon release is planned is the owner's call.

### G4 [major] A deep link opened while Now Playing (or radio mode) is up changes nothing the person can see
- Surface: every deep link and App Link when the player is open (a share tapped from a message while listening).
- Where: `ui/AppRoot.kt:137-221` drains the inbox and pushes onto `stacks.getValue(selected)`; the only `playerOpen = false` in that block is `EndDoor` (`:220`). The sheet is drawn after the scaffold (`:510-517`), so it covers the new page. `MainActivity.onNewIntent` (`MainActivity.kt:82-88`) just appends to the inbox.
- Experience: the app comes forward showing the player; the episode, series, person, invite or Join page is built behind it. Closing the sheet reveals a page the person did not ask for, or the invite's page after the token was already consumed.
- Why wrong: ANDROID-DESIGN §3.5 (a push goes through `navigateTo`) assumes the page is seen. iOS closes the player for a link.
- Fix: in the inbox loop set `playerOpen = false` and `roomSheet = false` for every request except `Tab` that is a no-op and `EndDoor`'s existing branch, and dismiss radio mode the same way (it is a `Dialog` in `PlayerSheet`, so closing the sheet closes it).
- Confidence: certain for the sheet; suspect for radio mode's dialog.

### G5 [major] A failed download is final: no reason, no retry on its row, no resume, no automatic retry
- Surface: Downloads place; episode page; every bulk run.
- Where: `data/DownloadWorker.kt:97-107` (any `IOException` becomes `transferFailed`; the job returns `Result.success()` so WorkManager never retries), `:117-135` (no `Range`, no partial kept: `into.delete()`), `data/DownloadStore.kt:367-374` (`Failed`, nothing about why), `ui/Downloads.kt:315-331` (a failed row says "Download failed" and offers only the trash icon; retry exists only on the episode page, `:106-108`).
- Experience: a 52-episode run on a weak connection leaves rows reading "Download failed"; the person must open each episode page to retry one by one, and each retry starts at byte 0 of a 15 to 30 MB file. Nothing says whether the cause was no network, a full disk or a 404.
- Why wrong: universal-feature-states (error state with a way out); ANDROID-DESIGN §4.6 says a partial never plays but promises "Try Again".
- Fix: return `Result.retry()` for `IOException` with `BackoffPolicy.EXPONENTIAL` and a cap of 3, keep the partial and send `Range: bytes=n-` (archive.org honors it), give a failed row a Retry icon beside Remove (`downloads.download(...)` already restarts a Failed record), and add a "Retry all" to the Downloads foot when any row failed.
- Confidence: certain.

### G6 [major] Downloads never look at free space; a full disk reads as "Download failed"
- Surface: bulk download dialog, every download.
- Where: no `StatFs` or `usableSpace` anywhere in `android/app/src/main` (grep); `ui/Downloads.kt:289-295` shows "About N MB." and always offers Download; `DownloadWorker.kt:123-134` writes until `IOException` ("No space left on device"), which `DownloadStore.kt:367` turns into the same `Failed`.
- Experience: "Download 120 episodes? About 1.8 GB." on a phone with 600 MB free, then a run that fails halfway with no explanation.
- Why wrong: ANDROID-DESIGN §4.3 promises the space is named so the person can decide; the decision cannot be made without the room left. A warning is allowed text.
- Fix: in `SeriesDownloadAction` compare `plan.estimatedBytes` to `context.filesDir.usableSpace` and, if it does not fit, show "Not enough space: about N MB free." with only Cancel; in the worker, stop the whole run on `ENOSPC` (cancel the remaining queued tokens) and tell the person once.
- Confidence: certain.

### G7 [major] No notification permission on Android 13+: the playback notification, and every later one, is never asked for
- Surface: Android 13+ (the main phones), Android Auto's notification path, headset and watch controls.
- Where: `android/app/src/main/AndroidManifest.xml:4-11` declares INTERNET, WAKE_LOCK, FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK and RECORD_AUDIO; no `POST_NOTIFICATIONS`, and no request in code (grep `POST_NOTIFICATIONS` finds nothing). `playback/PlaybackService.kt` relies on Media3's default notification.
- Experience: the foreground service runs with no notification in the shade (only the system's Task Manager entry). The lock-screen player and quick-settings media control still draw from the session on current Android, but some OEM skins and Auto head units depend on the notification. A listener who never granted the permission sees nothing to pause from the shade, and after 14 the service's own notice is hidden.
- Why wrong: ANDROID-DESIGN §3.x says the notification carries Play and Pause, back 15 and forward 30; it cannot on 13+ without the permission.
- Fix: declare the permission and ask once, in context, the first time a person presses Play (a system dialog, no copy of ours), and ask again never; confirm on a Pixel 8a with the permission denied and granted. Keep the app working when denied.
- Confidence: suspect (needs the Pixel; Media3's exact fallback differs by release).

### G8 [major] Android Auto "play X" with no match plays something else, silently
- Surface: Android Auto and Assistant voice ("play Ear Drama", "play The Shadow").
- Where: `playback/CarLibrary.kt` `voiceTarget` (the comment promises "never nothing while the catalog has anything"): a query with no station and no search hit falls to `resumeTarget()`, then `db()?.randomEpisode()`; `playback/PlaybackService.kt:204-206` builds the queue from that.
- Experience: a driver asks for a show the catalog lacks and hears an unrelated random broadcast with no message. The car has no screen to say so.
- Why wrong: a spoken request with a non-empty query must either play what was named or say it found nothing (Auto's voice guidelines). The silent random is a "control that lies".
- Fix: when `q` is non-empty and nothing matched, return null so `onSetMediaItems` throws `UnsupportedOperationException("Nothing to play")` (Auto then says it could not find it); keep resume / random only for an empty query.
- Confidence: certain.

### G9 [major] A new phone loses every recording, script and mark: backup is off while the backup rules assume it is on
- Surface: device change, reinstall, Android "restore from backup".
- Where: `AndroidManifest.xml:24` `allowBackup="false"` while `res/xml/backup_rules.xml` and `data_extraction_rules.xml` exclude only `downloads/` and `marks.db` (written as if the rest were backed up); account sync (`account/SyncEngine.kt`) carries history, follows and queue only. The Making side lives in `filesDir/Plays` and its own databases.
- Experience: the take a person recorded, their own scripts and their sound board vanish on a phone upgrade; "Export my data" lists takes without audio (`data/DataExport.kt:68-82`), so it is no way to carry them either.
- Why wrong: "build for the future" (owner 2026-10-28) and the learning frame: someone's made thing is lost without a word. Apple's apps keep these in the iCloud-excluded or backed-up set on purpose.
- Fix: decide per folder. Turn `allowBackup` on, keep the exclusions that already exist (downloads, marks, the downloaded voice model, the session store which is already in `noBackupFilesDir`), and test a restore on the Pixel; or state in Decisions that Making is device-local and have Export write a zip of takes. Either way PARITY.md gets the row.
- Confidence: suspect (backup behavior needs a device), certain that the files disagree.

### G10 [minor] Cast: the Level volume control stays live in a session where it does nothing
- Surface: Now Playing and radio mode while casting.
- Where: `ui/screens/Player.kt` `LevelToggle` (`~:423-435`); `playback/PlaybackEngine.kt:664` (the comment says the session's volume is the speaker's); `playback/VolumeLeveler.kt` attaches to the local `ExoPlayer` audio session only.
- Experience: the toggle shows "On" and moves, the receiver is not leveled.
- Why wrong: a control that silently does nothing.
- Fix: disable it (`enabled = !casting`) while a Cast session is active; `PlaybackEngine` already knows it (`:68`).
- Confidence: certain for the code path; suspect for the visible state.

### G11 [minor] Radio mode with nothing loaded is a black screen
- Surface: radio mode dialog.
- Where: `ui/screens/RadioModeScreen.kt:244` (`val episode = now.episode ?: return`) after the dialog, window flags and back handler are set; `dismissOnBackPress = false` (`:~137`).
- Experience: if the episode clears while radio mode is open (the queue ended and was cleared, a sleep timer with nothing left, an `EndDoor` in a bench run), the person sees an empty dark window; the phone's chrome (Close player) never draws because it sits under the `return`. Back works through `BackHandler`, a tap does nothing.
- Fix: when `now.episode == null` call `onClose()` once in a `LaunchedEffect` instead of returning.
- Confidence: suspect.

### G12 [minor] Reduce Motion is read once; the radio ignores a change while it is open
- Surface: radio mode and Now Playing with a radio.
- Where: `ui/RadioView.kt:468` and `ui/screens/RadioModeScreen.kt:195`, `remember { RadioMotion.reduce() }`.
- Experience: turning animations off in Settings (or Developer options' animator scale) while a radio is showing leaves the lamp fade and the chrome fade running until the radio is re-composed.
- Why wrong: RADIOS-DESIGN §5.5 says Reduce Motion is honored live, as the high-contrast text setting is in `rememberHighContrastText` (`RadioView.kt:925-948`).
- Fix: observe `Settings.Global.ANIMATOR_DURATION_SCALE` with a `ContentObserver` in a `DisposableEffect`, as the high-contrast reader does.
- Confidence: certain.

### G13 [minor] A drama, read-along or Add-a-script link does nothing on a TV
- Surface: Android TV / Fire TV, links from a phone or the web.
- Where: `ui/AppRoot.kt:194` (`Drama`), `:197-215` (`ReadAlong`, `Read`, `AddScript`) are `if (!container.isTelevision)` with no else; `Parts`, `Join` and `Invite` do show `PhoneOnlyScreen` (`:160-168`, `:190`).
- Experience: the link opens the app and shows the page it was on; no word.
- Why wrong: DEEP_LINKS.md rows say a TV shows "Open this on a phone, tablet or computer." for the others; the comment at `:193` says "opens nothing there" but the rule elsewhere is "never nothing".
- Fix: send `Route.PhoneOnly()` with the link's address for these branches, or stop the manifest claiming them on a TV by adding `tools:node` filters only if the owner prefers a browser handoff.
- Confidence: certain.

### G14 [minor] Sign in with Apple's state lives in memory only
- Surface: Library, Account sheet (phone), including Apple account deletion.
- Where: `account/Accounts.kt:138` (`@Volatile private var pendingApple`), `:177-182` (a callback with no matching `pending` reads "Apple sign-in did not finish.").
- Experience: if Android kills the app while the Custom Tab is up (low memory, a long visit to Apple's page), the return link is rejected and the person sees a failure after a successful Apple sign-in. For deletion the same.
- Fix: keep `state`, `nonce` and `forDeletion` in the encrypted `SessionStore`'s neighbor (or `SavedStateHandle` via `MainActivity`) with a 10-minute expiry, and restore them in `handleCallback`.
- Confidence: suspect.

### G15 [minor] Sign-in notices tell the person nothing they can act on, and "Delete your account?" names only part of what goes
- Surface: Account sheet.
- Where: `account/SignIn.kt:47-49` ("No Google account is on this device.", "Google sign-in did not finish."); `account/Accounts.kt:218-222` ("The server answered 503.", "That did not finish."); `ui/AccountRow.kt:135` ("Your synced history, queue, and followed series are removed from the server.") against `docs/WORKER.md:144-150` (deletion removes every row that names the person, which includes shared plays, takes and class seats).
- Experience: a status code in a sentence; a person who shared plays is not told those go too.
- Why wrong: a warning must be true and complete (owner rule); a status number is not a fact a listener can use.
- Fix: map `WorkerException` to "The server is not answering. Try again in a moment." (5xx) and "Sign in again." (401), add "Your shared plays and class seats" to the dialog when any exist on this device, and keep the status in the log only. For "No Google account", offer nothing more; Credential Manager's own sheet already offers to add one.
- Confidence: certain on the strings; suspect on what the server removes beyond the doc.

### G16 [minor] Export: no busy state, no error handling on the gather, two taps open two save sheets
- Surface: Export sheet.
- Where: `ui/ExportRow.kt:115-122` (`scope.launch { pending = gather().json(); saveJson.launch(...) }` with no try/catch and no disabled state), `:71-99` (`gather` reads the catalog, the plays store, marks, scripts and sounds).
- Experience: a slow gather shows nothing; a second tap queues a second document picker; a thrown exception in the plays store ends the composition scope and the app.
- Fix: a `busy` flag that disables both buttons, `runCatching` around the gather with "The file could not be saved." on failure, and clear `failed` when a new attempt starts (it persists until the sheet closes, `:107`).
- Confidence: certain for the missing guard; suspect for a real exception.

### G17 [minor] Configuration changes the Activity does not handle recreate it
- Surface: font size change, Display size change, a Bluetooth keyboard connecting, language change, while a reader or recorder is open.
- Where: `AndroidManifest.xml:39` handles `orientation|screenSize|smallestScreenSize|screenLayout|keyboardHidden|uiMode` but not `keyboard`, `navigation`, `fontScale`, `density`, `locale`, `layoutDirection`.
- Experience: changing text size from the quick settings tile (the thing a low-vision listener does first) or connecting a keyboard restarts the Activity; `rememberSaveable` and the nav stacks survive, but a take being recorded, a room socket or an open sheet depend on non-saved state (`ui/AppRoot.kt:96-110`: `voicesRequest`, `incomingSearch`, `browseDramas` are plain `remember`).
- Fix: add `keyboard|navigation|fontScale|density|layoutDirection|locale|colorMode` (Compose reads them live) and retest the recorder and reader on the Duo.
- Confidence: suspect.

### G18 [minor] Android App Links claim fewer paths than the router parses
- Surface: links from Chrome, Gmail, messages.
- Where: `AndroidManifest.xml:54-69` claims `eardrama.org` only and `pathPrefix="/series/"` (not `/series` or `/browse`); `navigation/DeepLink.kt:18` accepts `www.eardrama.org`; `:39-40` route `series` with no key and `browse`.
- Experience: `https://eardrama.org/series` or `/browse?genre=western` opens in the browser while the same text as `eardrama://browse` opens Search; the `www` form never reaches the app.
- Why wrong: DEEP_LINKS.md says every route has a twin; `tools/test_deep_links.mjs` holds the claimed set equal, not the parsed set.
- Fix: add `path="/series"`, `path="/browse"` and a `www.eardrama.org` host (with its own assetlinks entry or a redirect) only if the web serves them; otherwise delete the dead parse branches.
- Confidence: certain.

### G19 [minor] Links push onto whichever tab is showing
- Surface: any deep link.
- Where: `ui/AppRoot.kt:146-197` (`stacks.getValue(selected).navigateTo`).
- Experience: a link opened while in Library builds the episode inside Library; Back returns to Library's list, and the Home and Search stacks never change. From the Record tab a series page is pushed into the reader's stack.
- Fix: route `Series`, `Episode`, `Person`, `Transcript` to Home's stack (select Home first), as the doors already do for Stations and Surprise (`:141-145`).
- Confidence: certain on the behavior; design call.

### G20 [minor] Car folders say "1 episodes"
- Surface: Android Auto browse (a show or a season with one episode).
- Where: `playback/CarLibrary.kt` `seriesNode` (`"${row.episodes} episodes"`) and `seriesChildren` (`"${it.episodes} episodes"`).
- Fix: one `plural(n, "episode")` helper; the phone has one at `ui/Downloads.kt:137`.
- Confidence: certain.

### G21 [minor] The TV banner is a placeholder: a flat slate field with a default sans-serif title
- Surface: Leanback launcher row; Play's TV listing.
- Where: `res/drawable-xhdpi/tv_banner.png` (320x180; viewed: blue-grey slab, "Ear Drama" in a system bold face), `AndroidManifest.xml:28`; PARITY.md line 296 ("Banner art is a placeholder for the owner").
- Experience: the row among streaming apps reads unfinished and does not match the On Air palette or the Big Shoulders display face used everywhere else.
- Why wrong: docs/TV-PLATFORMS.md (banner must carry the name; Google TV quality) and ANDROID-DESIGN §6.1a (On Air roles).
- Fix: draw it from the label art (`data/LabelSpec.kt` / `ui/LabelDrawing.kt`) at 320x180, 640x360 (xxhdpi) and the Play 1280x720 asset, in the brand face; add it to the design-token generator so it cannot drift.
- Confidence: certain.

### G22 [minor] The 10-foot type floor is the phone ramp
- Surface: Android TV / Fire TV, every screen.
- Where: `ui/theme/Type.kt:17-26` (16 sp body, 13 sp caption, 14 sp tabular; no TV scale), `ui/theme/Theme.kt` (no `isTelevision` branch), `ui/AppRoot.kt:226-232` applies only the safe area.
- Experience: captions and the meta line read at 13 sp on a 960 x 540 dp screen: about 24 px at 1080p, under tvOS's 29 pt body floor and Google's 10-foot guidance.
- Why wrong: AGENTS.md ("29pt is tvOS's body floor") and docs/TV-PLATFORMS.md ("10-foot legibility").
- Fix: in `AppTheme`, when `LocalIsTelevision` is true, scale the six levels (body 24 sp, caption 20 sp, titles up in the same ratio) from `design-tokens.json`'s tv block; the tokens generator then owns it. Render at 1920x1080 with Roborazzi.
- Confidence: certain on the ramp; suspect on how bad it looks on the Google TV.

### G23 [minor] The Wear OS module is a screen that never changes
- Surface: Wear.
- Where: `android/wear/src/main/java/com/example/appname/wear/WearActivity.kt` ("Continue" then "Waiting on the phone", forever); no data layer listener in the app or the watch; `android/wear/build.gradle.kts` is a separate `application`.
- Experience: if installed, a watch app that shows one sentence and does nothing.
- Why wrong: ship-time rule: a surface people can reach must work or not be reachable.
- Fix: do not upload the wear module to any track for 1.3.0 (nothing in `tools/` or CI uploads it today; keep it that way and say so in PARITY.md), or hand the Continue list over through the Wearable Data Layer.
- Confidence: certain.

### G24 [minor] Android Auto cannot reach what the phone's player offers: no queue, no speed, no "next story"
- Surface: Android Auto, notification, Bluetooth head units.
- Where: `playback/PlaybackService.kt:74-86` (`setMediaButtonPreferences(back, forward)` only), `playback/CarLibrary.kt` (no queue folder; four tabs).
- Experience: a driver can skip back 15 and forward 30, but not to the next episode in a show's queue, and cannot see "Up next". A headset's next-track button seeks 30 seconds when Media3 has no next item, which reads as a bug.
- Fix: add `SLOT_FORWARD`/next only when the queue has a next item (Media3 `COMMAND_SEEK_TO_NEXT` state), and an "Up next" folder under Continue; keep speed and sleep on the phone.
- Confidence: suspect.

### G25 [minor] Radio mode on a phone: the radio's controls are gestures only for sighted touch, and the chrome fades under TalkBack's focus delay
- Surface: radio mode with TalkBack or Switch Access.
- Where: `ui/RadioView.kt:717-780` (a whole-panel `pointerInput`, no `semantics { }` on the gesture layer), `:822-850` (the semantic boxes are placed only `if (k > 0)` after the first layout), `ui/screens/RadioModeScreen.kt:162-178` (`rememberAssistive` holds the chrome while TalkBack runs).
- Experience: until the first measured frame the radio has one node ("Image" with the radio's name); the knobs appear after. Knobs expose `setProgress` and click, which works, but a knob has no "adjust by detent" actions and `progressBarRangeInfo` ranges are degrees (the spoken value is `stateDescription`, so correct only when `valueText` is set for every control).
- Fix: assert in a Robolectric semantics test that every `Role.Control` has a non-empty `stateDescription`, and add `customActions` ("Next station", "Previous station") on the tuning knob.
- Confidence: suspect.

### G26 [minor] The Cast button is only in the full player
- Surface: mini player, Library, Home while something plays.
- Where: `ui/screens/Player.kt:409-413` placed in `PlayerOptionsRow` (`:378`); `MiniPlayer` (`:130-145`) has Play / Pause only.
- Experience: casting needs the sheet open; with the sheet closed the only route is the system output switcher from the notification.
- Fix: none required if the system switcher is the accepted route (ANDROID-DESIGN §3); otherwise add the button to the mini player when `CastRoute.available`.
- Confidence: certain on placement; design call.

### G27 [minor] A downloaded episode's row in Downloads deletes at once; the page's check mark does too
- Surface: Downloads place.
- Where: `ui/Downloads.kt:323-331` (the trash icon calls `onRemove` with no confirm or undo; series Remove and Remove All do ask).
- Experience: one mistaken tap on a trash icon beside a 30 MB file removes it; nothing offers undo.
- Fix: a snackbar "Removed. Undo" is not possible after the file is deleted, so confirm only when the file is Downloaded (not for Cancel on an active row), or move the file to a trash name for 10 seconds.
- Confidence: certain. (Related to F11 on the page; this is the list.)

### G28 [minor] The Downloads empty state in Library explains instead of stating a fact
- Surface: Library, Listening.
- Where: `ui/Downloads.kt:133` (`SectionCaption("Downloaded episodes play with no network.")`).
- Why wrong: AGENTS.md "only essential words": a caption must be a refusal, a warning or an undiscoverable fact. The section is also drawn with its heading when empty, while Decision 087 and the owner's direction B say an empty section is absent.
- Fix: delete the empty branch (`records.isEmpty()` returns nothing); the Download control on pages is the discovery.
- Confidence: certain.

## Redesign proposals

1. **Downloads as a run, not a pile of jobs.** G1, G5, G6 and G27 are one design gap: Android lacks Apple's rights gate, storage check, retry, and a place that shows a failed run. Replace the per-episode jobs with one foreground-eligible run record (count, bytes, state) per series: the plan dialog checks rights and space, the Downloads place shows one row per run with Retry failed / Remove, and the worker resumes with `Range`. Build it once on `DownloadStore`'s existing token model.

## Not covered

- Nothing was run: no TV, Pixel, Auto head unit, Cast receiver or Wear device; no APK or AAB existed, so `audit_fire_tv_manifest.py` and `audit_tv_g6.py` could not be exercised and `audit_fire_tv_gms.py` ran source-only.
- Radio drawing internals (`ui/RadioArt.kt`, `RadioSprites.kt`, `data/RadioSpec*.kt`, `RadioDial.kt`, `RadioChrome.kt`, `RadioRender.kt`) were read only for gestures, key handling, semantics and Reduce Motion; the path-traced art, scale drawing and every one of the seven radios' knob-by-knob behavior against `docs/RADIOS-DESIGN.md` were not checked.
- `account/SyncEngine.kt` conflict rules and `data/UserStore.kt` were read for the call path only; the Worker's behavior on deletion was taken from `docs/WORKER.md`, not the Worker source.
- Google Cast: only `CastRoute.kt` and the engine's wrapping; session reconnection after a process restart, the receiver's CORS and live-station casting were not examined.
- TV focus on every screen: F6 to F8 and F22 were not re-verified; `ui/Television.kt` shows no change to `tvFocusMark` or the claim logic. No new per-screen D-pad walk was made.
- Android Auto: the browse tree and service were read; the car's own UI limits (list depth, template rules), `CarArtProvider`'s ANR risk (`runBlocking` on a binder thread, up to 5 s plus a 4 s fetch) and voice intents beyond `onSetMediaItems` were not tested.
- TalkBack order, 48 dp targets and font scale 1.3 to 2.0 were checked only on the surfaces above; Home, Search, Library and Player were covered by the first audit.
- Lifecycle: process death for the recorder, the reader and rooms; foldable postures; predictive-back animation; background microphone limits for a take recorded with the screen off; battery optimization for the relay.
- `ui/screens/PhoneOnlyScreen`, `plays/` flows and `kokoro/` module install were not read.
