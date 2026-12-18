# Android: the "make an ear drama" flow (phone, tablet, Chromebook, Android TV)

Read-only source audit, 2026-12-18. Paths are relative to
`android/app/src/main/java/com/example/appname/`. Personas: **T** teacher with 30 students on shared
tablets, **S** student 10 to 17 with a code or link, **I** adult recording with friends elsewhere.
"Certain" follows from the code; "suspect" needs a device.

## Flow map

Order a new person meets them. Names are the strings in the code.

| # | Screen / sheet | Title on screen | Buttons and controls, as shown | File |
|---|---|---|---|---|
| 1 | Tab bar | Home · Search · Record · Library (Record absent on a TV) | tab items | `ui/AppRoot.kt`, `navigation/Routes.kt` |
| 1a | Better voices sheet (first launch, and once at the first reader / cast sheet) | "Better voices" | "Download voices (N MB)", "Open Settings", "Not now" / "Done" | `ui/VoicesStep.kt` |
| 2 | Record tab | "Record" | top bar "Add a script"; search field "Titles, authors, characters, lines" (clear: "Clear search"); sections "Yours", "Your scripts", [signed in only] "Make a class" "Join a class", TODAY'S SCENE card ("Try a line", "Hear it"/"Stop", "Read"), "Plays" (chips: "Clear", Voices, Length, Form, Era, "Sort: …", "Filters"/"Filters · N"), rails with "All", grid under the sort's name, "Made here" ("All N") | `ui/screens/RecordScreen.kt`, `PlayFind.kt`, `TodaysScene.kt`, `LibrarySides.kt` (ClassDoors) |
| 2a | Filters sheet | "Filters" | "Clear filters", value rows, "Show N plays" | `PlayFind.kt` |
| 2b | Search results in Record | "Plays", "Characters", "Lines" | rows, "More lines (N plays)", empty: "Add a script" | `PlayFind.kt` |
| 2c | Collection / scenes pages | collection title / "Scenes for two voices" | tiles; scene cards (tap = record the scene, book icon "Read this scene") | `PlayFind.kt` |
| 3 | Play page | (no bar title; head board) kicker "Radio play"/"Stage play"/"Your script" | "Record this", "Read together", "Read"; "Parts" cards; "Scenes for two voices", "Same voices and length", "More by X" ("All"); own script foot: "Cast by ear", "Edit"/"Edit a copy", "Save as text", "Delete" | `ui/screens/PlaysScreens.kt` (ScriptScreen, playPage), `OwnPage.kt` |
| 4 | Cast sheet (production) | production title; kicker "Ear drama" | "Listen through"/"Play" (pause/play icon), "Read along", "Export", "Export without them", "Cancel"; "Share" (dialog "Share": "Your name", "Share", "Not now"); "Parts" cards: voice chip, "Take part", "Leave silent", "Record", "Open part"; "Recast all", "Discard unused takes", "Delete production", "Delete for everyone" | `PlaysScreens.kt` (ProductionScreen, CastRow, ListenThrough) |
| 4a | Take part dialog | part name | "Your name", "Take part", "Cancel" | `PlaysScreens.kt` |
| 4b | Voice picker sheet | PART NAME | "Speed", "Pitch" steppers; "Downloaded"; "On this device"; "Default", "Not read", voice rows (play: "Hear X"); "Get more voices", "Better voices" | `ui/CastUi.kt` |
| 4c | Shared cast sheet | same | per card "Take part", "Leave silent", "Record", "Done with this part", "Release", "Open part"; "Upload N takes"; "Invite"; "People" (menu: "Report", "Block"); "I agree to publish my recording under CC0.", "Not now"; "Publish"; "On archive.org"; "Publish again"; "Lines"/"Your lines": "Replace", "Remove"; own script: "Try again", "Read together", "Edit a copy", "Report script" | `ui/screens/SharedPlaysScreens.kt`, `OwnShareUi.kt` |
| 5 | Invitation | (no title) kicker "Ear drama · in progress" | "Listen through"/"Stop", "Open", "Your name", per part play icon, "Take part"; sign-in sheet "Taking a part needs an account." | `ui/screens/OpenPlaysScreens.kt` |
| 5a | Age question | "What year were you born?" | year list, "Continue", "Cancel"; refusal "Sharing is for 13 and over. Your teacher can add you to a class." "OK" | `ui/screens/PrivacyUi.kt` |
| 6 | Reader | play title + place | bar icons: Close, "Voices", "Marks", "Contents", "Search", "Text"; bottom: "I'm playing…" menu ("Nobody", parts), "Hear the cast"/"Read along", "Next line", "Hide my lines", "Record" (mic icon), "Studio" (tune icon), page label; read-along transport: "Previous line", "Play"/"Pause", "Next line", speed, "Stop"; "Back to the line" | `ui/screens/ReaderScreen.kt` |
| 6a | Reader sheets | "Voices", marks notebook, "Contents", "Search" ("Search in the script"), "Text" ("Size" A− A+, "Line spacing" Tight/Normal/Loose, "Layout" Pages/Scroll, "Volume keys turn pages") | | `ReaderScreen.kt`, `ReaderMarks.kt`, `CastUi.kt` |
| 7 | Studio (dock in the reader; pane ≥ 860 dp) | part name in bar | gate: "Start recording", "Headphones on"; "Plug in headphones." "Check again" "Record without headphones"; "Ear Drama needs the microphone to record your part." "Open settings"; "Quiet, please. Recording the room." N; modes "Run through" / "Line by line" / "Step"; status "Line N of M", "Again", takes button ("No take" / "Take 2 of 3" / "Re-take"); round control "Record" / "From here" / "Stop" / "Pause" / "Cancel"; "Previous line", "Next line", "Listen from here"; review "Again" "With cue" "Keep"; run review "Discard the run" "Keep N takes" | `ui/screens/StudioUi.kt`, `plays/RecordingSession.kt`, `plays/StudioCore.kt`, `plays/LiveAudio.kt` |
| 7a | Studio sheet / pane | part name, "k of n" | "This run"; "Takes · Line N": "Take N", play, "With cue", delete; "Record"/"Record again"; "Cast"; "Listen through from here"/"Stop listening"; "Delete unused takes"; "Done with this part" ("N lines to go"); "Keys" | `StudioUi.kt` |
| 8 | Sound | "Sound" | bar "Done with this part"; dock: "Sounds", "Previous cue", "Perform it" then "Record"/"Stop", "Next cue"; long-press a line: "Add a sound here"; board: "Done", "Leave silent"/"Silent. Undo", "In this cue" ("Remove"), Before/Under/After/Bed, "Until" ("Pick a line"), "Start", "Hear it in place", "Level and fades", "Sounds" ("Search sounds", chips, "Mine"), "Record a sound", "Bring a file", "Delete", "Add", "Record it" | `ui/screens/SoundScreen.kt`, `SoundBoard.kt` |
| 9 | Read together: join | "Reading" | code, "Your name, optional", "Join", "Your parts"; class: "Class code", "Show names", name rows, "Move here" | `ui/screens/ReadScreens.kt` |
| 9a | Read room (the reader + room bar) | play title | fact line, "N here", "Start recording" / "Recording" "Stop" / "Quiet while others record", "Takes", "Hide my lines", "Parts", "Back", "Again", "Next", "Reading" menu: "Table read", "Rehearse", "Record", "Record every line here", "Lock joining", "Read open parts", "Open the screen", "Add a screen", "End the reading" | `ui/screens/ReaderRoom.kt` |
| 9b | Takes sheet (receiver) | "Takes" | "Play", "Approve", "Again", "Send"; "Listen through", "Export"; "Credit name", checkboxes, "I agree", "Publish under my name" | `ReaderRoom.kt` |
| 10 | Class page | class name | "Keep receiving takes"; "School approval" ("Record"); code "Show code"/"Hide code"; "Seats" ("Release", "Remove"); "Paste names, one a line", "Add names"; "Start a reading"; "Review"; per production: "k of n" rows, "Casting"; "Class": "Change date", "Export class", "Delete class" | `ReadScreens.kt`, `PrivacyUi.kt`, `ClassReviewRow.kt` |
| 10a | Casting board | "Casting" | "Fill evenly", "Clear", "Save"; "Seats"; "Parts" pickers ("None", names, "Pick") | `ReadScreens.kt` |
| 11 | Your parts (a seat at home) | "Your parts" | "Class code", "Show names", name rows; per part "Record" | `ui/screens/PartsScreen.kt` |
| 12 | Add a script | "Add a script" | "Next"; "Title"; "Paste", "Open a file"; "Script"; "Replace the text?" | `ui/screens/OwnAddScreen.kt` |
| 12a | Parts page of an own script | script title (tap to rename) | "Undo", "Done"; "N lines have no part" "Next"; part chips, "N more", "Part" (+); line sheet: part chips, "Direction", "Sound", "Split here", "Join to line above", "Edit words", "Leave out", "More", "Leave out everything above/below" | `ui/screens/OwnPartsScreen.kt`, `OwnSheets.kt` |
| 12b | Cast by ear | episode title | "Undo", "Done", "Delete"; part chips, "Part", "Leave out"; "Back 5 seconds", play, speed; "Back to the line"; line sheet "Hear it", "Play from here" … | `ui/screens/EarScreen.kt` |
| 13 | Finished drama | kicker "Ear drama" | "Listen", "Read along", "Share", "View on archive.org", "Credits" | `OpenPlaysScreens.kt` |
| 14 | Library | "Library" | "Listening" / "Making"; Making: "Waiting on you", "Productions" (delete icon "Delete production"), "Marks", "Classes"; empty "No ear dramas yet." "Record a play"; foot: account row "Sign in to sync", "Voices", "Listen together", export, "About Ear Drama"; TV: "Show a reading" | `ui/screens/LibraryScreen.kt`, `LibrarySides.kt` |
| TV | Show a reading | "Show a reading" | pairing code, "On the leader's device: Reading, then Add a screen.", "Leave" | `ReadScreens.kt` |

## Findings

### A01 [blocker] A reading code cannot be typed anywhere on a phone, tablet or Chromebook
- **Surface:** Read together, joining (S, T, I).
- **Where:** `ui/AppRoot.kt:150` and `navigation/DeepLink.kt:47` are the only ways a `Route.ReadRoom` is opened for someone who did not start the room (the others are the leader's own `ReadTogetherButton`, `ReadScreens.kt:138`, and the class page, `ReadScreens.kt:812`). No screen holds a code field for a reading. Library's "Listen together" has a "Room code" field (`ui/ListenTogether.kt:107`), which is the listening-room system, not this one.
- **What a new user meets:** the teacher says "the code is ABC 123". The student opens Ear Drama on the class tablet and finds no place to put it. If they find Library, "Listen together", "Room code", it is the wrong room and it refuses.
- **Why wrong:** PLAYS-DESIGN §12.1 rule 2: "**Joining**: a six-character code (Listen Together's alphabet, read aloud the same way), or, for a seat, the class's own "Your class is reading" with Join." ANDROID-DESIGN §4.19: "Join: a code by link or typed opens a join screen". Neither the typed code nor "Your class is reading" exists. The join screen even groups the code "so it reads aloud" (`ReadScreens.kt:231`).
- **Fix:** one "Join a reading" door on Record (always drawn, signed out too) that takes a code and opens `Route.ReadRoom(code)`; have the Listen together field recognize a reading code and hand it over; for a device that holds a seat, show "Your class is reading" with Join.
- **Confidence:** certain.

### A02 [blocker] The leader of a reading is never shown the room's code and has no Share or Invite
- **Surface:** Read room, leader (T, I).
- **Where:** `ui/screens/ReaderRoom.kt:143-322` (RoomBar): the only use of `snap.code` is `seam.onOpenScreen(snap.code)` at line 300. The code is drawn only by the shared screen, `ReadScreens.kt:445`. No `shareLink` call exists for a room (the only share links are `ListenTogether.kt:139`, episode, series, drama, and a production's invite).
- **What a new user meets:** I taps "Read together" on a play and lands in the reader with "1 here", "Parts", "Back", "Next", "Reading". Nothing says how anyone else gets in. The code appears only if they guess Reading, then "Open the screen", which turns their phone into the shared screen.
- **Why wrong:** an action that makes something (a room) that then appears nowhere; the one fact the leader needs cannot be discovered by looking.
- **Fix:** the room bar's "N here" opens a People sheet for everyone that leads with the code (grouped) and a "Share link" button (`https://eardrama.org/read/CODE`); show the code in the top bar's subtitle while the leader is alone.
- **Confidence:** certain.

### A03 [blocker] A teacher who leaves their class reading has no way back in, and casting can only be done after leaving
- **Surface:** Class page, casting board, read room (T).
- **Where:** a class production is made only inside "Start a reading" (`ReadScreens.kt:803-814`, `makeClassProduction`), which opens a room and navigates into it. Casting is reached only from the class page ("Casting", `ReadScreens.kt:760`). The room bar offers a class leader no casting (`ReaderRoom.kt:270`, "Parts" is `kind == "adult"` only). Back or Close runs `roomExit.leave()` (`AppRoot.kt:215-218`, `ReadSession.leave`, `plays/ReadSession.kt:340`). The class page lists each production's progress and "Casting" and nothing that reopens its room.
- **What a new user meets:** T presses "Start a reading", picks a play, and is in a room where no student holds a part. To cast they must leave the room (students see "Waiting for the teacher"), open "Casting", "Fill evenly", "Save", and then there is no button that returns to that reading. "Start a reading" again posts a new production (`classProduction` is a plain POST; whether the Worker reuses the first one is not visible here).
- **Why wrong:** the order the screens force (room before casting, no return) is the reverse of the work; a 45-minute period is lost here.
- **Fix:** split the verbs: "New production" (pick a play, lands on Casting) and, on each production row, "Start reading" / "Rejoin reading" beside "Casting". In a class room give the leader "Casting" in the Reading menu.
- **Confidence:** certain that no door exists; suspect on whether a second "Start a reading" duplicates the production.

### A04 [blocker] Nothing keeps the screen on while recording, reading together or reading along
- **Surface:** Studio (all modes), read room, read along, sound.
- **Where:** the only `keepScreenOn` in the app is `ui/screens/RadioModeScreen.kt:236`. `StudioUi.kt`, `ReaderScreen.kt`, `ReaderRoom.kt`, `SoundScreen.kt` set none; the manifest declares no microphone foreground service.
- **What a new user meets:** in Run through (the default mode) the play runs by itself and the page follows; the performer reads without touching the glass. At the device's screen timeout (30 s to 2 min on school tablets) the display sleeps, the activity stops, and Android silences a background app's microphone. Takes are cut or silent; a student following a class reading has to keep tapping to stay awake.
- **Why wrong:** platform convention for any capture or teleprompter surface; the app already does it for Radio mode.
- **Fix:** `view.keepScreenOn = true` while a studio session is started, a room is joined, or a read-along/listen-through plays; release it on dispose.
- **Confidence:** certain the flag is absent; suspect on the exact effect per device.

### A05 [blocker] A denied microphone is a dead end in all three recorders
- **Surface:** Studio gate, read room "Start recording", Sound dock.
- **Where:** `StudioUi.kt:445-455, 484-489`: once `gate = MicrophoneDenied` the only control is "Open settings"; the gate is reset only inside `begin()`, which nothing can call from that state, and nothing re-checks on resume. `ReaderRoom.kt:188`: `rememberLauncherForActivityResult { granted -> if (granted) arm() }`, a denial does nothing and shows nothing. `SoundScreen.kt:751-754`: the denied state replaces the whole dock row, so "Sounds", "Previous cue" and "Next cue" vanish too.
- **What a new user meets:** (studio) deny once, or "don't ask again": "Ear Drama needs the microphone to record your part." and "Open settings". They allow it in Settings, come back, and see the same sentence and the same button forever; only closing the reader and reopening it recovers. (room) a student taps "Start recording", denies, and the button simply stays; with "don't ask again" every later tap does nothing at all. (sound) after a denial the person cannot even open the Sounds board, which needs no microphone.
- **Why wrong:** `universal-feature-states` Unavailable state; plain bug in the room (a control that silently does nothing).
- **Fix:** on `ON_RESUME` re-check `RECORD_AUDIO` and return the gate to Ready; in the denied state keep "Start recording" beside "Open settings" (a first denial may be asked again); in the room show the same refusal line and "Open settings"; in Sound keep the dock row and put the refusal on the status line.
- **Confidence:** certain.

### A06 [blocker] A part once taken cannot be put down, and the app says nothing about why every other part lost its button
- **Surface:** Cast sheet (local production), reader's Record.
- **Where:** `PlaysScreens.kt:711-725` (CastRow): a part in `Recording` has only "Record"; while any part records, every Open part draws no button (`if (canTake)`, `canTake = current == null`, line 581) and "Open part" is disabled. `Relay.finish` (`plays/Relay.kt:60-67`) refuses until every line has a take. There is no local release (the shared sheet has "Release", `SharedPlaysScreens.kt:528`). In the reader, Record on a second part runs `StudioCore.productionFor` (`plays/StudioCore.kt:55-61`) which, finding the first part still recording, returns `Pick.Make`: a second production is created silently, or signed out the person gets "A second production needs an account." (`plays/StudioOpen.kt:15-18`).
- **What a new user meets:** a child taps "Take part" on the wrong card, or the bell rings with 9 of 40 lines recorded. Every other card now has no action and no sentence. The only ways on are to record all 40 lines or delete the production. In the reader, switching "I'm playing" to another role and pressing the microphone either scatters takes across two productions or raises a sign-in sheet about a "second production" nobody asked for.
- **Why wrong:** the rule (PLAYS-DESIGN §2 item 3: "one part records at a time on one device, because there is one microphone") is about the microphone, not about finishing; as built it also forbids setting a part down. The rule's wording is the problem: fix the doc, then the code.
- **Fix:** rule: one microphone open at a time; a part may be set down unfinished. Add "Put down" (the shared sheet's "Release") on a Recording card; it returns the part to Open and keeps its takes. Show "Emma is recording Juliet." on the sheet while another part records. `productionFor` should set down the other part in the same production instead of making a new one.
- **Confidence:** certain.

### A07 [blocker] "Start a reading" lists the whole library as buttons in a dialog, with no search
- **Surface:** Class page (T).
- **Where:** `ReadScreens.kt:796-827`: `rows.forEach { row -> TextButton(onClick = { begin(row.id) }) { Text(row.title) } }` inside `Column(Modifier.verticalScroll(...))` in an `AlertDialog`; `rows` is every play of the published library (1,100 and more, `RecordScreen.kt:86`). The teacher's own scripts come after all of them.
- **What a new user meets:** a dialog of 1,100+ titles composed at once (not lazy), no search, no filter by voices or length, no author, and their own script at the very bottom.
- **Why wrong:** Record already has the finder (facets, search, rails); the teacher's one path to a class production bypasses all of it.
- **Fix:** drop the dialog. Put "Read with a class" on the play page and the cast sheet (a menu of the teacher's classes), so the play is chosen with the real finder; or open Record's finder in a pick mode.
- **Confidence:** certain on the design; suspect on how long the dialog takes to open.

### A08 [blocker] The recording path has no audio-focus or interruption handling
- **Surface:** Studio, room record, sound record.
- **Where:** `plays/LiveAudio.kt:93-131`: `AudioRecord` is started and read on a thread until `stop()`; no `requestAudioFocus`, no `OnAudioFocusChangeListener`, no `AudioRecordingCallback`, no lifecycle stop. `grep` finds no audio-focus call under `plays/` or `ui/`. `rememberStudio` ends the session only on dispose (`StudioUi.kt:334-342`).
- **What a new user meets:** a phone call or a second app's audio arrives mid-take: the microphone is silenced by the system, the detector hears silence and ends the line, and a clipped or empty take is saved as the line's chosen take with no notice. Music from another app keeps playing under the cues and into the microphone. Pressing Home mid-run leaves the session running with the microphone open in the background.
- **Why wrong:** platform convention; a saved take that is silently wrong is the worst outcome a recorder has.
- **Fix:** request `AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE` for a session; on loss or `ON_STOP` call `pause()`/`stopListening()` and discard the open take with a line ("The take stopped: another app took the microphone."); register `AudioManager.AudioRecordingCallback` and treat `isClientSilenced` the same way.
- **Confidence:** certain the handling is absent; suspect on the take's exact contents.

### A09 [blocker] ANDROID-DESIGN says the Android recording and sharing paths have never run on a device
- **Surface:** everything from Start recording to Export and Upload.
- **Where:** `docs/ANDROID-DESIGN.md` §12: "**Plays has not run on a device.** The microphone, the route check, echo cancellation, the engine voices (and API 29's zero-volume collection), the AAC mix, and the share sheet are built from the documentation and wait on the Pixel 8a and one Samsung"; "**Shared ear dramas (§4.16) have not run on a device or against a deployed Worker** … The app's one OkHttp client keeps its 10 second read timeout, which a 45 MB take upload may outlast"; §4.19: "none of the microphone path has run on a real device".
- **Why wrong:** either the doc is stale (it also says the App Link filters are off, and the manifest has them on) or the make flow ships unobserved. Either is a launch defect: `docs/AUTONOMOUS-LOOPS.md`, "ship only on external observation".
- **Fix:** run the full chain on the Pixel 8a and a Chromebook (record with and without headphones, a call mid-take, mix, export, share, upload a long take, room record on two devices), then rewrite §12 to what was seen.
- **Confidence:** suspect (the doc may lag the work).

### A10 [major] Signed out, Record shows no trace that classes exist
- **Surface:** Record tab, first 60 seconds (T).
- **Where:** `ui/screens/LibrarySides.kt:264`: `if (account == null || LocalIsTelevision.current) return`.
- **What a new user meets:** a teacher opens the app for the first time: Record has a search field, Today's scene and 1,100 plays. Nothing says "class". The door appears only after they find Library, "Sign in to sync", and come back.
- **Why wrong:** `universal-feature-states`: "the Unavailable state for a capability, sign-in, permission or credential this device lacks (never a silently missing button)".
- **Fix:** always draw "Make a class" and "Join a class"; signed out, the tap raises the sign-in sheet with "A class needs an account." (the pattern `StudioOpen` already uses).
- **Confidence:** certain.

### A11 [major] A student joining a class reading needs two codes, and the name they typed is thrown away
- **Surface:** Read room join (S).
- **Where:** `ReadScreens.kt:333-341` asks "Your name, optional" then "Join"; a class room answers `seat_required` (line 295) and the screen swaps to `SeatPicker` (lines 375-418), which asks for a "Class code" and "Show names".
- **What a new user meets:** they have the reading's code (by link). They type their name and press Join, and the screen now asks for a different code they were never given, then shows the roster to pick from; the name they typed is unused.
- **Why wrong:** PLAYS-DESIGN §12.4: "a student joins with the class code and **picks their name**": one code. The room already knows its class.
- **Fix:** let the room's join answer carry the seat list (or a class token) so the roster shows at once; do not ask a name before knowing the room is a class room; keep the class code only for "Your parts" at home.
- **Confidence:** certain on the screens; the Worker change is outside this scope.

### A12 [major] In a shared production takes leave the device only when someone finds "Upload N takes"
- **Surface:** Shared cast sheet (I).
- **Where:** the only caller of `sharing.upload` is the button at `SharedPlaysScreens.kt:296-302`, drawn after the whole Parts grid. In the reader the studio hides "Done with this part" for a shared production (`StudioUi.kt:877`), and on the card it is disabled until `waiting == 0 && ready` (`SharedPlaysScreens.kt:527`) with no reason shown.
- **What a new user meets:** a friend in another city records every line, closes the reader, sees their card with "Record", a greyed "Done with this part" and "Release". Nothing says the takes are still on their phone. They close the app. Nobody else ever hears them.
- **Why wrong:** an action that saves something that then appears nowhere; a disabled primary step with no refusal.
- **Fix:** upload on leaving the studio and on each kept take when online (keep the button as "Try again" on failure); on the card write "12 takes on this device" beside the disabled button; show "Done with this part" in the studio for shared productions too and let it upload first.
- **Confidence:** certain.

### A13 [major] Share is two steps with the second one out of sight
- **Surface:** Cast sheet (I).
- **Where:** `PlaysScreens.kt:522-541` draws "Share" above Parts; after sharing the item is gone and "Invite" is drawn after `shared-parts`, own-script, error and upload items (`SharedPlaysScreens.kt:304-313`).
- **What a new user meets:** tap "Share", a dialog asks "Your name", tap "Share": no share sheet opens, the button disappears, the cards change. The control that actually makes a link, "Invite", is below every part card (a 20-part play is several screens down).
- **Why wrong:** on Android "Share" means the system share sheet; here it means "put this on the server". Two names (Share, Invite) for what the person thinks of as one act.
- **Fix:** one button, "Invite", where Share was: signed-in tap asks the name once, shares the production, makes the invite and opens the system share sheet; after that the same slot reads "Invite" and re-opens it.
- **Confidence:** certain.

### A14 [major] A finished part is never announced, and "Done with this part" is behind an icon on a phone
- **Surface:** Studio dock (compact).
- **Where:** `StudioUi.kt:877-884`: "Done with this part" lives in `StudioPanel`, which on a phone is the sheet opened by the tune icon "Studio" (`ReaderScreen.kt:2134-2136`). After the last line `StudioController.keep()` (`plays/StudioCore.kt:194-204`) stays on the last line; the dock shows "Line 12 of 12" and Record.
- **What a new user meets:** they record their last line and nothing changes. Close returns to a cast sheet whose card still says "You · 12 of 12" with "Record", and every other part is still locked (A06).
- **Why wrong:** PLAYS-DESIGN §2 item 5: ""Done with this part" returns to the cast sheet, which now shows that part as recorded" is the step that passes the phone; the dock hides it.
- **Fix:** when `missing == 0` the dock's status row becomes "All 12 lines recorded" and the round control's neighbor becomes a filled "Done with this part"; on Close with nothing missing, finish the part.
- **Confidence:** certain.

### A15 [major] The first record press is a red button labeled "From here", under three unexplained modes
- **Surface:** Studio, first take.
- **Where:** `StudioUi.kt:398` ("Run through", "Line by line", "Step"), `:675` (`mode == Mode.Run -> Triple("From here", Icons.Filled.Mic, true)`); default mode Run (`RecordingSession.kt:41`).
- **What a new user meets:** after "Start recording" and the room-tone count, the only red control says "From here". In the other two modes the same control says "Record". "Step" and "Line by line" differ in a way the names do not carry (Step reviews each take; Line by line does not).
- **Why wrong:** two names for the record control; a person must already know what a run is. (The three modes and Run-through-first are owner rulings; the labels are not.)
- **Fix:** label the control "Record" in every mode (TalkBack: "Record from this line on"); rename the segments to what happens: "Straight through", "One line", "One line, then review" or keep the names and make the label do the work.
- **Confidence:** certain.

### A16 [major] The headphones gate greets every session as an error and forgets the answer
- **Surface:** Studio gate, Sound dock (T: tablets without headphones).
- **Where:** `StudioUi.kt:177-185, 490-496`; `SoundScreen.kt:314-322, 755-761`. `pendingEcho` is per model, never stored.
- **What a new user meets:** each student, each time: "Start recording", then in the error color "Plug in headphones." with a filled "Check again" and a text "Record without headphones". In a class with no headphones the filled button can never succeed. In Sound the same gate guards "Perform it", although a performed cue plays nothing (`RecordingSession.recordCue`, "the microphone opens at once, no cue played").
- **Why wrong:** the primary button is the one that cannot work; a refusal is shown for a supported path (echo-cancelled capture); the Sound gate guards against bleed that cannot occur.
- **Fix:** offer both at the gate from the start ("Start recording" with headphones detected; without: "Record without headphones" as the filled button and "Headphones on" as the tip); remember the last choice per device; remove the gate from Sound.
- **Confidence:** certain.

### A17 [major] One tap deletes a whole run; three delete paths, two names, one confirmation
- **Surface:** Studio review, take list, cast sheet.
- **Where:** `StudioUi.kt:658` "Discard the run" calls `session.discardRun()` directly, beside "Keep N takes"; `:980` delete icon on a take, no confirm, no undo; `PlaysScreens.kt:607-611` "Discard unused takes" on the cast sheet, no confirm; `StudioUi.kt:871-875, 901-912` "Delete unused takes" in the studio, with a confirm.
- **What a new user meets:** a student who just recorded 30 lines in one run mis-taps the left button and they are gone.
- **Why wrong:** destructive actions without confirm or undo; two names for one thing.
- **Fix:** "Discard the run" asks "Delete 30 takes?"; a deleted take offers a snackbar Undo (the reader already has the host, `ReaderScreen.kt:1745`); one name, "Delete unused takes", with the same confirm in both places.
- **Confidence:** certain.

### A18 [major] Tapping a scene card creates a production; signed out with one already made, it raises a sign-in sheet
- **Surface:** Record's "Scenes for N voices" rails, the scenes page, a play page's scenes.
- **Where:** `PlayFind.kt:285-293, 305`: when a range is known the card's own click is `record` (`StudioOpen.recordScene`) and reading is the 48 dp book icon in the corner. `recordScene` sets `accountAsk` when `secondNeedsAccount` (`plays/StudioOpen.kt:53-56`).
- **What a new user meets:** the card shows a scene's heading, minutes, title and names; no word says Record. They tap to look and land on a cast sheet titled "Ear drama". If the device already holds a production with a take and nobody is signed in, the tap produces "A second production needs an account." for looking at a scene.
- **Why wrong:** `PlayScenesScreen`'s own comment says a scene "opens the reader at the scene's first line"; every other tile's main tap opens, never makes.
- **Fix:** main tap reads the scene (the reader's own Record then records it, scoped); the corner control is a labeled "Record" button.
- **Confidence:** certain.

### A19 [major] On shared tablets the second group cannot start a production without an account
- **Surface:** Record this, Try a line, scene cards (T, S).
- **Where:** `plays/Production.kt:274-275` (`secondNeedsAccount`), used by `StudioOpen` (all three doors).
- **What a new user meets:** period 2 picks up the tablet period 1 used. "Record this" gives a sign-in sheet headed "A second production needs an account." Students under 13 cannot have one (`PrivacyUi.kt:227`).
- **Why wrong:** the rule (Decision 079, PLAYS-DESIGN §2 item 3) assumes one person per device; on a shared device it reads as a wall, and its words do not say what would lift it. The rule is the problem for this persona.
- **Fix:** keep the rule, change the refusal: the sheet names the production in the way ("This tablet already holds After Taps (9 lines).") with "Open it", "Delete it" and sign-in; and let a class seat's production (which needs no account) be reachable by typed class code from Record (A01, A21).
- **Confidence:** certain.

### A20 [major] The sound library is absent in this build, and the board still offers to search it
- **Surface:** Sound board.
- **Where:** `plays/SoundStore.kt:188`: `val MANIFEST_URL: String? = null`; `SoundBoard.kt:168-184, 202`: with `PackUi.Absent` the board still draws "Sounds", "Search sounds" and a lone "Mine" chip.
- **What a new user meets:** "Search sounds": type "door": "No sound called "door"." and "Record it". There is no pack to find anything in, and nothing says so.
- **Why wrong:** a control that silently searches nothing; owner ruling B32 (foley board) is half-delivered on this platform until the pack's hosting is decided.
- **Fix:** owner call on hosting (the code says it waits on it). Until then draw the board as "Your sounds": no search field, "Record a sound" and "Bring a file" first.
- **Confidence:** certain.

### A21 [major] "Your parts" (a student's lines at home) is reachable only by a link
- **Surface:** Relay across time (S at home).
- **Where:** `Route.Parts` is opened by `InboxRequest.Parts` (`AppRoot.kt:152`, the `/parts` link) and by the "Your parts" text button on the room join screen (`ReadScreens.kt:340`), itself link-only (A01). Library's Making side lists productions and classes for accounts; a seat has no account.
- **What a new user meets:** a student told "record your lines at home" opens the app and finds no door.
- **Why wrong:** a made thing (a seat's assignment) that appears nowhere in the app's tabs.
- **Fix:** Record shows "Your parts" under "Yours" whenever `home-seats.json` holds a seat, and "Join a class" (A10) opens the class-code screen for a signed-out student.
- **Confidence:** certain.

### A22 [major] The casting board loses unsaved casting on Back and shows raw line ids
- **Surface:** Casting board (T).
- **Where:** `ReadScreens.kt:843-885`: `dirty` only enables "Save"; no `BackHandler` (the app's only ones are `EarScreen.kt:665`, `OwnPartsScreen.kt:389`, `RadioModeScreen.kt:240`). `:951`: `Text("Scene from ${r.from}: …")` where `from` is a line id (`plays/ReadCore.kt:388`, ids are "L0042", `plays/OwnScript.kt:984`). `:936`: "…, longest 45".
- **What a new user meets:** 30 parts assigned by hand, system Back: all gone, no question. Split rows read "Scene from L0042: 12 lines". "longest 45" is a number with no unit.
- **Why wrong:** back that discards work without asking; internal ids on screen; a count that cannot be read.
- **Fix:** save on every change (the other editors here autosave) or confirm on back while dirty; label a range by its scene heading (`ScriptReading.sectionsOf`); "longest speech 45 words".
- **Confidence:** certain.

### A23 [major] Removing a student from the class takes one tap, no confirmation
- **Surface:** Class page (T).
- **Where:** `ReadScreens.kt:720-721`: "Release" and "Remove" call the wire at once. `PLAYS-DESIGN §12.8` notes removing a seat drops its assignments.
- **Why wrong:** destructive without confirm or undo; "Release" and "Remove" sit side by side as two text buttons on every row.
- **Fix:** "Remove Lucy? Her casting is removed." with the error-role button (`DestructiveConfirm` exists); move both into a row menu.
- **Confidence:** certain.

### A24 [major] Nothing tells a person the drama is finished, or where it went
- **Surface:** Cast sheet, Listen through.
- **Where:** `PlaysScreens.kt:812-817, 889-908`: hearing the mix to the end sets `listenedThrough`; the only changes are the button's word ("Listen through" to "Play") and a progress line becoming a slider. Before that the mix cannot be scrubbed (`LinearProgressIndicator`), and nothing says a seek would not count. Export is already offered. A local production has no publish path at all unless shared (and "Share" does not say so).
- **What a new user meets:** the class listens to the end. The screen looks the same. Is it done? Where is it? (Library, Making, "Productions", "Finished".) Can others hear it? (Only through Share, Invite, everyone's consent, Publish.)
- **Why wrong:** PLAYS-DESIGN §2 item 6: "hearing it to the end marks the play finished": marked where? The state is real and invisible.
- **Fix:** a "Finished" kicker and date on the head board once finished; when complete but not heard through, the caption "Listen to the end to finish." (a fact not discoverable by looking); after finishing, the action row leads with "Export" and "Publish" (which walks into Share when needed).
- **Confidence:** certain.

### A26 [major] The read room hides its three modes and five other verbs under a text button named "Reading"
- **Surface:** Read room, leader (T, I).
- **Where:** `ReaderRoom.kt:275-304`.
- **What a new user meets:** to record together the leader must discover that "Reading" is a menu and that "Record" in it is a mode. "Record every line here", "Read open parts", "Open the screen" and "Add a screen" each need prior knowledge.
- **Why wrong:** a mode is state, and the selected state is invisible until the menu opens; `native-platform-first`: M3's single-choice segmented row is the control for three exclusive modes (the studio already uses it).
- **Fix:** a segmented row "Read · Rehearse · Record" in the room bar for the leader; an overflow (More) icon for the rest; rename "Record every line here" to "One microphone" (the doc's own name, §12.3).
- **Confidence:** certain.

### A27 [major] The primary button has three looks, and one "Start recording" is blue
- **Surface:** whole flow.
- **Where:** ink via `playButtonColors()` ("Record this", "Take part" on the cast sheet, "Listen through", "Try a line", "Next", "Done"); M3 default blue `Button {}` ("Upload N takes" `SharedPlaysScreens.kt:297`, "Publish" `:355`, "Take part" on the invitation `OpenPlaysScreens.kt:428`, "Join" `ReadScreens.kt:339`, "Start recording" in a room `ReaderRoom.kt:249`, "Check again" `StudioUi.kt:493`, "Add names", "Start a reading", "Show names", "Save", "Record" on Your parts `PartsScreen.kt:173`, "Next" in a room); tonal (`EmptyMessage` actions, sign-in). The studio's "Start recording" is red (`StudioUi.kt:475`).
- **Why wrong:** ANDROID-DESIGN §6.1a / `Theme.kt:36-43`: ink "is the primary action"; red "means recording and nothing else: Start recording, the record control". The room's Start recording breaks the second, the blue filled buttons the first.
- **Fix:** one `PrimaryButton` (ink) and one `RecordButton` (red) composable; replace bare `Button {}` in the flow; the room's "Start recording" uses the red one.
- **Confidence:** certain.

### A28 [major] In the reader, Record does not exist until a part is chosen, and then it is an unlabeled icon
- **Surface:** Reader bottom bar.
- **Where:** `ReaderScreen.kt:2130-2132`: the mic `IconButton` is drawn only when `part != null`; the chooser is a text button "I'm playing…" (`:2092-2097`).
- **What a new user meets:** "Read" from a play page: a page of script, a bar with "I'm playing…", a play triangle and "1 / 84". No way to record is visible; the app's central verb is two discoveries away.
- **Why wrong:** the make half of the app is owner-ruled equal to the listen half (positioning, 2026-11-16).
- **Fix:** always draw a labeled "Record" in the bar (not on a TV, not in a room); with no part chosen it opens the "I'm playing" menu first.
- **Confidence:** certain.

### A29 [major] The reader's top bar carries five icon actions and Close; the title has almost no room at 360 dp
- **Surface:** Reader top bar.
- **Where:** `ReaderScreen.kt:2256-2274`: Voices, Marks, Contents, Search, Text (5 × 48 dp) plus Close (48 dp) leave about 56 dp of a 360 dp bar for a two-line title.
- **Why wrong:** M3 guidance is at most three top-bar actions with overflow; a title that clips to a few letters at 375 pt, worse at font scale 1.3.
- **Fix:** keep Contents and Text; move Voices, Marks and Search into an overflow menu on compact widths (all five fit from 600 dp).
- **Confidence:** suspect on exact pixels; certain on the count.

### A30 [major] A TV swallows every make-flow link without a word
- **Surface:** Android TV / Fire TV.
- **Where:** `AppRoot.kt:144, 152, 163-171, 176-194`: Record tab request, `/parts`, an invitation, a drama, read-along, read and add-script links all do nothing on a TV. `:172-175`: `InboxRequest.Along` still pushes `Route.Drama` on a TV although `InboxRequest.Drama` is refused one line above. A play page on a TV (`PlaysScreens.kt:375-382`) draws no actions and no sentence.
- **What a TV user can do:** browse plays (`PlaysScopeTv`), open a play page (parts, no verbs), listen through a production already on the box, be the shared screen ("Show a reading" in Library, or a `/read/CODE` link), see the read-along panel. **Cannot:** record, cast, read, join as a reader, see productions, open an invitation, sign in. **Does the screen say so:** no.
- **Why wrong:** AGENTS.md: a capability a device lacks "gets a sentence on screen"; `universal-feature-states` Unavailable.
- **Fix:** on a TV an invitation or record link opens a one-line page ("Open this on a phone or tablet to record." with the https address); the play page carries the same line where its buttons would be; make Along and Drama agree.
- **Confidence:** certain.

### A31 [minor] The cast sheet is blank when the production's script is not ready
- **Where:** `PlaysScreens.kt:504-507`: `if (production == null || script == null) { if (production == null) EmptyMessage(...); return@Scaffold }`: with a production and a null script (loading, or the stored copy unreadable) nothing is drawn, forever in the second case.
- **Fix:** spinner while loading; "This production's script could not be read." with Delete when it stays null.
- **Confidence:** certain.

### A32 [minor] "Listen through" can do nothing
- **Where:** `PlaysScreens.kt:909-911`: `val cast = voices ?: return@Button` after pausing the player; `voices` is null until the cast handle exists.
- **Fix:** disable the button until the handle is ready.
- **Confidence:** suspect (a short window).

### A33 [minor] "Export without them" is also the label when the person asked to listen
- **Where:** `PlaysScreens.kt:954`: the label is fixed while the action is `if (forExport) exportMix(true) else listenMix(true)`.
- **Fix:** "Listen without them" when `!forExport`.
- **Confidence:** certain.

### A34 [minor] Text, Layout, "Scroll" is shown selected in the studio while pages are drawn
- **Where:** `ReaderScreen.kt:2197`: `shownPrefs = if (studio != null && !prefs.pages) prefs.copy(layout = "pages")`; the Text sheet still shows the stored choice and accepts a change that does nothing.
- **Fix:** disable the Layout row in the studio.
- **Confidence:** certain.

### A35 [minor] "Add a sound here" is a long-press with no visible sign
- **Where:** `SoundScreen.kt:648, 660-662`. A play with no printed cues shows "No cues in this play" and a disabled dock (`:544`), so the long-press is the only way in.
- **Fix:** an "Add a sound" button in the dock that adds at the line in view; keep the long-press.
- **Confidence:** certain.

### A36 [minor] Deleting one of your own sounds has no confirmation
- **Where:** `SoundBoard.kt:385`, `SoundScreen.kt:511`: "Delete" removes the file at once; cues that used it then read "On another device".
- **Fix:** confirm, naming how many cues use it.
- **Confidence:** certain.

### A37 [minor] Two record labels in Sound, and a clipped stepper value
- **Where:** `SoundScreen.kt:770` "Perform it" before the session starts, `:774` "Record" after, `SoundBoard.kt:233` "Record it". `SoundBoard.kt:329`: the value's box is `size(width = 64.dp, height = 24.dp)`, shorter than a 16 sp line at font scale 1.3.
- **Fix:** one label ("Perform it" is the doc's word); `widthIn(min = 64.dp)` and no fixed height.
- **Confidence:** certain on labels; suspect on the clip.

### A38 [minor] An unfinished script can be deleted only by tapping its title
- **Where:** `OwnPartsScreen.kt:320, 401-411`: Delete lives in the rename dialog opened by tapping the top-bar title.
- **Fix:** an overflow menu in the bar with "Rename" and "Delete" (Cast by ear already has one, `EarScreen.kt:683-686`).
- **Confidence:** certain.

### A39 [minor] "Next" on Add a script is disabled with no reason for anything but length
- **Where:** `OwnAddScreen.kt:186-190, 245`: `valid` is false for any refusal from `OwnScripts.judge`, but only `too_long` is said.
- **Fix:** show the refusal's words for every code.
- **Confidence:** suspect (depends on which codes `judge` returns for short or part-less text).

### A40 [minor] Publish checkboxes are not labeled for TalkBack and only the 20 dp box toggles
- **Where:** `ReaderRoom.kt:563-570, 596-599`: `Checkbox` and `Text` as siblings. `PrivacyUi.kt:71-77` does it right (`selectable` row, `onCheckedChange = null`).
- **Fix:** use the same row pattern.
- **Confidence:** certain.

### A41 [minor] Words for one thing differ across screens
- **Where:** a nameless person is "Member" (`SharedPlaysScreens.kt:551`), "No name" (`:346`), "A reader" (`ReaderRoom.kt:463`), "A seat" (`ReadScreens.kt:736`). Students are "Seats" in headings and "names" on buttons ("Add names", "Show names"). The account row inside the cast sheet's "Sharing needs an account." reads "Sign in to sync" (`ui/AccountRow.kt:70`). PLAYS-DESIGN §2 item 1 still says the page offers "Start an ear drama"; the button is "Record this".
- **Fix:** one word each ("Names" for the roster; "Someone" for a nameless person); the embedded row reads "Sign in"; fix the doc line.
- **Confidence:** certain.

### A42 [minor] Library's "Marks" row is drawn like a link and opens nothing
- **Where:** `LibrarySides.kt:227-233`: a `ListItem` with no click among rows that all open something.
- **Fix:** open a list of marked scripts (each opens its reader's notebook), or drop the row.
- **Confidence:** certain.

### A43 [minor] Part cards on a phone: long verbs and voice names in a 136 dp column
- **Where:** `ui/PlayParts.kt:421-433` (two columns under 840 dp), buttons "Done with this part", "Leave silent", the voice chip with "  Default".
- **What happens:** at 360 dp each card's content is about 136 dp wide; "Done with this part" and the chip wrap or ellipsize, more so at font scale 1.3.
- **Fix:** one column under 400 dp or at font scale above 1.15.
- **Confidence:** suspect.

### A44 [minor] The old recorder is still compiled and routed
- **Where:** `ui/screens/Recorder.kt` (943 lines), `RecordingScreen.kt` (400), `Route.Recording` (`navigation/Routes.kt:73-74`: "no door opens it any more"), `AppRoot.kt:466-468`.
- **Fix:** delete the route and both files, or the two recorders will drift (this audit found fixes needed in the live one only).
- **Confidence:** certain.

## Redesign proposals

1. **One "Join" door, three answers.** Record gets a permanent "Join" row: a code field that accepts a reading code, a class code, or a pasted link, and routes to the room, the roster ("pick your name"), or the invitation. It replaces: link-only rooms (A01), the two-code class join (A11), link-only "Your parts" (A21), and the hidden class doors (A10). It needs no account to draw.
2. **A room knows how to invite.** Every read room shows its code and a Share link to its leader (A02), carries its modes as a visible segmented row (A26), and for a class leader offers Casting in place (A03). The class page's production rows become the home of "Start reading / Rejoin" so a room can be left and re-entered.
3. **Parts can be put down.** Rewrite PLAYS-DESIGN §2 item 3 as "one microphone open at a time" and add Put down / Release locally (A06); the studio's dock announces "All lines recorded" and offers "Done with this part" itself (A14); shared takes upload on their own (A12). Together these make "pass the phone" and "record across towns" survive an interruption.
4. **A recording session that owns the device.** One small class around `DeviceLiveAudio`: keep-screen-on, exclusive transient audio focus, silenced-client and lifecycle callbacks, and a permission state re-read on resume (A04, A05, A08). Each recorder (studio, room, sound) uses it, so the three stop diverging.
5. **A finish line.** The cast sheet gets a visible state machine in its head board: "N of M lines", "Ready to listen", "Finished 18 Dec", "Published", with the next verb as the one ink button each time (Record, Listen through, Export / Publish) (A24, A13, A27).

## Not covered

- **Not read in full:** `ui/screens/ReaderMarks.kt` (marks notebook, mark menu, selection toolbar), `ui/screens/Recorder.kt` and `RecordingScreen.kt` (unreachable, A44), `ui/screens/ClassReviewRow.kt`, `ui/screens/SettingsScreen.kt` (voices section), `ui/Components.kt` and `ui/Grammar.kt` beyond the play tile, buttons and empty state, `ui/theme/Color.kt` beyond the brand values.
- **Core read only where a screen's behavior depended on it:** `plays/PlaysShare.kt`, `SharedPlays.kt`, `RelayAcrossTime.kt`, `ReadSession.kt` (leave/pause only), `ReadRecord.kt`, `ReadCore.kt` (sceneRanges only), `OwnScript.kt`, `OwnScripts.kt` (judge only), `VoiceCast.kt`, `FindCore.kt`, `SoundCore.kt` (labels only), `ScriptReading.kt`, `Production.kt` (account and finish rules), `kokoro/*`, `account/*` beyond `AccountRow.kt`. Findings that rest on these say so.
- **Not verified on a device (per the brief):** screen-timeout and call behavior (A04, A08), layout at 360 dp and font scale 1.3 (A29, A43, A37), the dialog's opening time (A07), whether the Worker reuses a class production (A03).
- **Docs:** PLAYS-DESIGN §2, §12.1 to §12.7 and ANDROID-DESIGN §4.19, §6.1a, §12 were read; the rest of both documents was searched, not read through.
- **Process death mid-take:** each take is written and saved as it lands (`RecordingSession.listenAndKeep`), the back stack is saved (`rememberNavBackStack`), the reader's place is `rememberSaveable`; the take in progress and an un-reviewed run's review screen are lost (the run's takes stay as chosen takes). Rotation does not recreate the activity (`configChanges` in the manifest); a font-scale or density change does, and would end an open session. Not reported as findings.
