# Apple make flow, gap pass: the surfaces `apple-make.md` did not read

Scope: iPhone, iPad, Mac, Apple TV (`apple/`). Read-only, from source at main 1.2.27+. No build, no device.
Personas: **T** teacher with 30 students on shared iPads in 45 minutes; **S** student 10 to 17 joining by code;
**I** adult recording with friends elsewhere; plus VoiceOver and the largest Dynamic Type.
"certain" = follows from the code. "suspect" = needs a device. Paths are relative to `apple/` unless they start with `docs/`.
Findings already in `docs/audit/2026-12/apple-make.md` (A1 to A40, R1 to R5) are not repeated; where a new finding
touches one it says so.

## Flow map

| Screen (on-screen title) | Buttons as shown | File |
|---|---|---|
| Episode page door | "Record This" (mic) | `Shared/EarScreen.swift:11-29` |
| Record This (cast by ear) | nav subtitle "N of M lines cast"; toolbar "Undo", "Done"; dock chips (part names), "Part" (+), "Leave Out"; transcript lines; "Back to the Line"; transport: Back 5 seconds, Play/Pause, Speed | `Shared/EarScreen.swift:111-299, 484-676`, model `Core/Plays/EarModel.swift` |
| New Part / Rename Part (small sheets) | field "Name", "Add" / "Rename", "Close" | `EarScreen.swift:163, 537`, `Shared/OwnScreens.swift:100-124` |
| Line (panel: sheet, rail or Mac popover) | part chips, "Direction", "Sound"; "Hear It", "Edit Words", "Split Here", "Join to Line Above", "Leave Out", "Play From Here"; "Save", "Cancel", "Close" | `EarScreen.swift:680-772` |
| Add a Script | "Title", "Script", "Paste", "Open a File"; foot "N parts, M lines"; toolbar "Next"; dialog "Replace the text?" "Replace" | `Shared/OwnScreens.swift:172-384` |
| Parts (own script) | subtitle "N parts, M lines"; strip "N lines have no part" "Next"; chips + "Part"; toolbar "Rename", "Undo", "Done"; dashed "No part" rows with "Give to" chips, "Direction", "More" | `Shared/OwnPartsScreen.swift:79-345` |
| Title sheet / part sheet / Line panel | "Title" "Save", "Delete" (+ dialog "Delete {title}?"); "Name" "Rename", "Join to", "Not a Part", "Leave Out"; "Split Here", "Join to Line Above", "Edit Words", "Leave Out", "More", "Leave Out Everything Above/Below" | `OwnPartsScreen.swift:355-395, 629-817` |
| Your Scripts (Record) / script foot | row; swipe "Delete" (+ "Delete {title}?" "Its productions keep their copy."); foot "Cast by Ear", "Edit" / "Edit a Copy", "Save as Text", "Save as Text..." (Mac), "Delete" | `OwnScreens.swift:389-567` |
| Sounds (the board) | "Search sounds"; "Leave Silent"; In This Cue rows (Play, name, Remove); category chips "All"...; pack rows (Play, name, Add / "In Cue"); "Download"; Mine: "Record a Sound", "Bring a File", "Record It", "Delete" (swipe); "Listen From Here"; "Done" | `Shared/SoundStudioViews.swift:511-980` |
| Sound dock | "Cue N of M", status words; Sounds, Previous Cue, Record / Stop / Cancel, Next Cue, Listen From Here | `SoundStudioViews.swift:394-488` |
| Sound settings | Placement (Before/Under/After/Bed), "Until", "Start", "Level and Fades", "Hear It in Place" | `SoundStudioViews.swift:753-832` |
| Marks (reader) | popover: hues, "Edit", "Delete"; sheet "Beat" / "Note" "Cancel" "Save"; notebook "Marks": "Show Marks", Ink, "Not Placed", "Done"; bar "Deleted" "Undo" | `Shared/ReaderMarks.swift:499-829` |
| Voices (Library section) | "Voices": "Download Voices (N MB)", "Cancel", "Try Again", "Delete Downloaded Voices (N MB)"; "Speed"; "Downloaded", "On This Device" rows (Hear, Use switch); "Open Settings" | `Shared/VoiceSettingsViews.swift` |
| Better Voices (sheet) | same controls, "Not Now" / "Done", "Open Settings" (Mac) | `Shared/VoicesStep.swift` |
| Voices (reader) / voice picker | part chips; "Recast All"; picker: "Speed", "Pitch", "Default", "Not Read", "Downloaded", "On This Device", "Open Settings", "Better Voices" | `Shared/VoiceCastViews.swift` |
| Ear drama (finished page) | head board; "Listen" / "Stop", "View on archive.org", "Read Along"; "Credits" | `Shared/FinishedViews.swift:150-352` |
| Search > Ear dramas | count, "Newest first", tiles, "Show more" | `FinishedViews.swift:96-145` |
| Publish (consent sheet) / cast-sheet rows | "Invite", "People", "Delete for everyone", "Publish", "Publish Again", "I agree to publish my recording under CC0.", "Not Now", "Report Script" | `Shared/SharedPlaysViews.swift:12-175, 677-721`, `OwnShareViews.swift` |
| Apple TV Library > Ear dramas / shared play | "Ear dramas" list; "Listen Through", Parts, People ("Report", "Block") | `tvOS/SharedPlaysScreen_tvOS.swift` |
| Apple TV Library foot | "Show a Reading" (code at ten feet), "About Ear Drama" | `tvOS/ContentView_tvOS.swift:1148-1157`, `Core/Plays/ReadScreenView.swift:276-345` |
| Listen Together (player) | "SharePlay" / "Leave SharePlay" | `Shared/ListenTogetherViews.swift` |

## Findings

### G1 [major] A finished ear drama plays through a private player that has no lock screen, no seek, no memory, and stops when the page is left
- Surface: iPhone, iPad, Mac, Apple TV; persona I (and anyone who plays a friend's drama in the car or at bedtime).
- Where: `Shared/FinishedViews.swift:358-481` (`FinishedListen`: a bare `AVQueuePlayer`), `:205` (`.onDisappear { listen.stop() }`), `:239-246` (the button).
- What a new user experiences: Listen on a finished drama plays, but there is no scrubber, no time, no Pause (the one button becomes "Stop" and loses the place), nothing on the lock screen or in Control Center, no remote or AirPods commands (only `AudioPlayer` registers Now Playing, checked by grep), and going Back or switching tab stops the sound. A phone call or Siri pauses the queue but the state stays `.playing`, so the button still says "Stop" over silence. It is not in History or Up next. The product is "a player built for bedtime and the car".
- Why wrong: the one thing a made drama is for is being heard; the play-through of the finished mix on the cast sheet has the same hole (G2). Also `metadata()` calls `URLSession.shared` directly (`:381`), against the hard rule "all API calls through one shared client", and with no timeout.
- Proposed fix: play a finished drama through `AudioPlayer` as a queue of the line files (or concatenate to one item), so Now Playing, seek, speed, sleep, interruptions and History come free; keep the line plan only for Read Along's `lineID`. Do not stop on disappear. Route the metadata read through `APIClient`.
- Confidence: certain.

### G2 [major] The Recorded play's own player shows "Pause" over silence after a call, and has no lock screen controls
- Surface: iPhone, iPad, Mac (cast sheet's finished block, `PlaysScreens.swift:~960-1010`, model `Core/Plays/MixPlayback.swift`).
- Where: `MixPlayback.swift:59, 76-91, 119-124`: `isPlaying` is a stored flag set only by `toggle()` and the finish delegate; no interruption observer; `.onDisappear { mix.stop() }` in the block.
- What a user experiences: a call, Siri, an alarm or AirPods removal pauses the `AVAudioPlayer`, but the button still reads "Pause"; one tap seems to do nothing, the next works. Leaving the cast sheet stops the play. No Now Playing, so a locked phone shows nothing to pause. Same class as A6 for recording.
- Why wrong: stale control state; no system transport for a long-form listen.
- Proposed fix: read `player.isPlaying` live (or observe `AVAudioSession.interruptionNotification` and route-change), publish Now Playing and remote commands while a mix plays, and keep it playing across navigation (move it to the shared `AudioPlayer`, as G1).
- Confidence: certain for the stale flag and the missing Now Playing; suspect for the exact interruption path on a device.

### G3 [major] A finished or published ear drama cannot be shared from the Apple apps
- Surface: iPhone, iPad, Mac; persona I and T (the reason to publish).
- Where: `Shared/FinishedViews.swift:238-260` (actions: Listen, View on archive.org, Read Along only); `Shared/SharedPlaysViews.swift:153-154` (after Publish the row is only a link "On archive.org"). The deep link exists (`Core/Store/DeepLink.swift:20` `drama/{pid}`), the web shares it (`js/plays-ui.js:1696`), but `Core/Store/SiteLinks.swift` has no drama link and no `ShareLink` is drawn.
- What a user experiences: a person publishes their ear drama, then has nothing to send a friend except the archive.org page; a listener who loves one cannot pass it on.
- Why wrong: parity with the web (PARITY.md share rows); `cross-platform-parity-discipline`; web already carries the verb.
- Proposed fix: add `SiteLinks.drama(id)` and a `ShareLink` ("Share") in the finished page's action row and on the cast sheet after On archive.org; same verb on the TV is none (no share sheet), say so in PARITY.
- Confidence: certain.

### G4 [major] Apple TV: "View on archive.org" on a finished drama is a focus stop that does nothing
- Surface: Apple TV.
- Where: `Shared/FinishedViews.swift:247-252` (not behind `#if`, so tvOS draws it); `tvOS/ContentView_tvOS.swift:1181` already knows "a TV has no browser".
- What a user experiences: the second button in the action row takes focus and the select press opens nothing.
- Why wrong: a dead control on a surface with a rule against them; the TV elsewhere shows the address as text.
- Proposed fix: on tvOS draw the address as plain text (or omit it); keep the button on iOS and Mac.
- Confidence: certain (tvOS has no browser; `openURL` on https returns false there).

### G5 [major] The Sound part opens on "Cue 1 of 0" for a play with no sound cues, and says nothing about how to add one
- Surface: iPhone, iPad, Mac; persona S, I.
- Where: `Shared/SoundStudioViews.swift:93-94` (`place` returns `(0+1, 0)` when there are no cue rows), `:426-428` (dock status), `Core/Plays/SoundBoard.swift:62-83` (slots come only from `script.cueRows`); `SoundStudioViews.swift:577-579` (the only hint, in the board sheet).
- What a user experiences: most plays have no marked cues, so the dock reads "Cue 1 of 0", with Record disabled (`:465`), Previous and Next disabled, and a blank status. The way in ("Add a Sound Here", a long press or right-click on a line) is not on the dock; the board's one hint says "Right-click or hold a line to add a sound." even on an iPhone.
- Why wrong: a count wrong at its edge (the brief's class); the first screen of the Sound part is a dead dock.
- Proposed fix: when there are no slots, draw "No sound yet" (not a count) and one button "Add a Sound Here" that adds at the current line (`addHere`); in the board hint say "Hold a line" on touch and "Right-click a line" on the Mac (`#if os(macOS)`).
- Confidence: certain.

### G6 [major] Deleting a sound of your own has no confirm, no undo, and no check that a cue uses it
- Surface: iPhone, iPad, Mac; persona S, I.
- Where: `Shared/SoundStudioViews.swift:937-939` (swipe and context menu), `Core/Plays/SoundStore.swift:98-103` (`delete` removes the file at once), `SoundStudioViews.swift:217` (a missing own sound is then "On another device").
- What a user experiences: a stray swipe in Mine deletes a recording they made (a door, a footstep, 30 seconds of work). Every cue that used it now reads "On another device", and the mix refuses with the missing-sounds line naming a sound that is gone for good, not on another device.
- Why wrong: destructive action without confirm or undo; the wording lies after a delete.
- Proposed fix: `confirmationDialog` ("Delete {name}?", with "Used in N cues" when it is placed); on delete, remove its cue entries or say "Deleted" in the missing-sounds line. Add Rename (the store has `rename`, `SoundStore.swift:90`, and nothing calls it, so "My sound 3" stays "My sound 3").
- Confidence: certain.

### G7 [major] The sound board's icon buttons are about 22 to 28 pt wide, three of them are named only "Remove" or "Add", and Remove is one tap from Select
- Surface: iPhone, iPad; VoiceOver; Dynamic Type.
- Where: `SoundStudioViews.swift:721-741` (In This Cue: play, select, remove in one row), `:845-861` (pack row), `:918-931` (own row). Each uses `.labelStyle(.iconOnly)` under `.buttonStyle(.borderless)` with no frame; only the whole row has `minHeight: 44` in two of three.
- What a user experiences: on a phone the Play and Remove glyphs are small targets beside a wide select button; a miss removes the sound (no confirm; it can be re-added, the placement and level it had are lost). VoiceOver reads "Remove", "Remove", "Add", "Add" with no sound name; Play's label includes the name but Remove's does not.
- Why wrong: touch target under 44 pt; unlabeled-by-name actions; adjacent destructive control.
- Proposed fix: `.frame(minWidth: 44, minHeight: 44)` on the glyph buttons; `.accessibilityLabel("Remove \(d.title)")` and "Add \(cue.title)"; Remove behind the swipe and the context menu only (it already has both).
- Confidence: certain for labels; suspect for the rendered size.

### G8 [major] On a shared iPad every student sees the last student's drafts, scripts, sounds, marks and voices
- Surface: iPad, iPhone; persona T (extends R3; R3 covers seats and takes only).
- Where: one draft slot, `Core/Plays/OwnStore.swift:521-525` and `Shared/OwnScreens.swift:296-301` (Add a Script reopens the previous person's title and text); Your Scripts lists every script (`OwnScreens.swift:389-400`) with Delete on swipe; own sounds `Core/Plays/SoundStore.swift` (Mine); marks and ink `MarkStore`/`InkStore` by script id (`ReaderMarks.swift:60-66`), notes included; Voices defaults `VoiceSettingsViews.swift`.
- What a user experiences: student 2 taps Add a Script and finds student 1's half-written scene; opens a class play and sees student 1's highlighted words and private Notes; can delete student 1's scripts and sounds. A teacher has no "clear this iPad" to run between periods.
- Why wrong: privacy for under-13 and 13 to 17 students on a shared device (Learning is Change's rulings 2026-11-21); no per-person boundary.
- Proposed fix: a Library "Clear my work from this device" (confirm, counts: "3 scripts, 12 sounds, 40 marks") that wipes the own, marks, ink, sounds, voices and draft stores in one act, and a class-device mode that runs it when a seat leaves. Until then, say in the Add a Script draft: nothing; the fix is the clear action, not copy.
- Confidence: certain for the single draft and shared lists; suspect that a class iPad is used signed-out.

### G9 [major] "Record This" opens a screen where nothing is recorded, and the same tool is named "Cast by Ear" elsewhere
- Surface: iPhone, iPad, Mac; persona I.
- Where: `Shared/EarScreen.swift:17, 48, 50, 56` (door label and every nav title "Record This"), `Shared/OwnScreens.swift:530` (the same screen reached as "Cast by Ear"), file header `EarScreen.swift:5` ("Casting an episode by ear").
- What a user experiences: tap Record This on an episode and meet a transcript, a player and part chips; no microphone, no Record button. They tap Play and tap names. The words "Record This" promise a recorder (and A26 already says Record is the one recording verb).
- Why wrong: two names for one thing; the verb promises what the screen does not do; the screen has no first-line cue for what a tap on a part does (the subtitle shows only "0 of 312 lines cast").
- Proposed fix: one name. Suggest the door "Cast This Episode" and title "Cast by Ear" everywhere (matches the code, the doc and the foot button); the empty dock gets one fact where parts are empty, "Name the first voice you hear." (a fact the person cannot discover by looking, per the caption rule).
- Confidence: certain for the names; suspect for the first-time confusion.

### G10 [major] Delete Downloaded Voices removes about 330 MB with one tap and no confirm
- Surface: iPhone, iPad, Mac (Library Voices and the Better Voices sheet); persona T (30 iPads on school Wi-Fi).
- Where: `Shared/VoiceSettingsViews.swift:62-63` (`KokoroControls .ready`), `:158-164` (delete runs at once), `Shared/VoicesStep.swift:30` (the same control, no confirm).
- What a user experiences: a stray tap on the destructive row, in the same list as the Use switches, discards the download. The next listen or read falls back to device voices until 300 MB come down again; in a class that is 30 devices.
- Why wrong: destructive action without confirm.
- Proposed fix: `confirmationDialog("Delete downloaded voices?")` with the size, in `KokoroControls`'s `.ready` case so both places get it.
- Confidence: certain.

### G11 [minor] Turning off every voice in Library Voices changes nothing, and the switches say otherwise
- Surface: iPhone, iPad, Mac.
- Where: `Shared/VoiceSettingsViews.swift:196-206` (`Use` binds `VoiceCasting.uses`), `Core/Plays/VoiceCast.swift:121-125` (`pool` returns all voices when none is used).
- What a user experiences: the last switch off still casts every part in every voice.
- Why wrong: a control that lies.
- Proposed fix: disable the last remaining Use switch (it cannot be turned off), or say "At least one voice stays on." at the point of the refusal.
- Confidence: certain.

### G12 [minor] Hear is dimmed on every voice row with no reason when today's scene is not loaded
- Surface: iPhone, iPad, Mac; offline first launch.
- Where: `VoiceSettingsViews.swift:201` (`canHear: sample != nil`), `:130` (the sample comes from the loaded play rows).
- What a user experiences: every Hear button is grey; no state says why.
- Why wrong: missing offline/empty state.
- Proposed fix: fall back to a fixed one-line sample string when no scene is loaded; or say "Offline" in the section.
- Confidence: certain.

### G13 [major] Marks and Ink deleted in the notebook cannot be undone, and "Not Placed" ones are permanent
- Surface: iPhone, iPad, Mac; persona S.
- Where: `ReaderMarks.swift:706-707, 717-718, 771-772` (swipe/context Delete), `:249-252` `deleteLost` (no undo registered), `deleteInk`, `:784-811` (the Undo bar belongs to the reader behind the sheet).
- What a user experiences: a swipe in the notebook deletes a note or a whole line of hand-drawn ink; the 6-second "Deleted / Undo" capsule is drawn in the reader under the notebook sheet where it cannot be seen or tapped. A Not Placed mark or ink has no undo at all.
- Why wrong: destructive action without confirm or undo; undo UI hidden behind the sheet that caused it.
- Proposed fix: draw the same Undo bar inside the notebook (bottom safe-area inset) and register `deleteLost`/`deleteInk` with the undo manager too.
- Confidence: certain for `deleteLost` and the position; suspect that the phone sheet fully covers the bar.

### G14 [minor] Cast by Ear's Done refusal is 2.5 seconds of grey subtitle
- Surface: iPhone, iPad, Mac.
- Where: `Shared/EarScreen.swift:144, 282-287`, `Core/Plays/EarModel.swift:364-373, 492-495`.
- What a user experiences: Done with nothing cast does nothing visible: the refusal ("Name a part first." or its kind) replaces the nav subtitle for 2.5 s (iOS 26 `navigationSubtitle`, caption size) and then goes. The next press repeats it. VoiceOver hears it; sighted users get a haptic and no words.
- Why wrong: a refusal must be on screen until read.
- Proposed fix: show it in the page's `OwnProblemBar`-style strip under the title (kept until the next change), not in the subtitle.
- Confidence: certain.

### G15 [minor] "Try Again" under "Leave SharePlay to play this." creates a kept script
- Surface: iPhone, iPad, Mac.
- Where: `EarModel.swift:204-208, 253` (problem with `audio: false`), `:476-483` (`tryAgain` calls `write()` for `audio == false`), `:452-459` (`record` begins a record when `rec == nil`).
- What a user experiences: a SharePlay guest presses Play on Record This, gets the bar, presses Try Again; the bar clears and an empty own script now appears in Your Scripts ("begun at the first change, never by looking" is broken). The remedy offered is not the remedy (leave SharePlay).
- Why wrong: wrong remedy; a saved thing that appears with no work behind it.
- Proposed fix: make that refusal a plain `refusal` (no button), or give it a "Leave SharePlay" button wired to `SharePlayRoom.leave()`; `tryAgain` must not write when `rec == nil`.
- Confidence: certain.

### G16 [minor] Own-script Cut places the cut by a hard-coded 4.5 pt per character
- Surface: iPhone, iPad, Mac; largest Dynamic Type; motor.
- Where: `Shared/OwnPartsScreen.swift:575-577` (`point.x < word.text.count * 4.5`), word touch area is one text line plus 6 pt (`:572`).
- What a user experiences: at default size the half-word test is roughly right; at accessibility sizes every tap falls past the threshold so the cut goes after the tapped word, not before it; short words ("a", "I") are tiny targets.
- Why wrong: layout math that ignores type size; target under 44 pt (VoiceOver and keyboard already have adjustable stepping).
- Proposed fix: measure the word (`onGeometryChange` width) and split at half of it; give each word `.frame(minHeight: 44)` in the cut flow; keep the adjustable path.
- Confidence: suspect.

### G17 [minor] Open a File accepts plain text only, so a PDF, Word or Pages script is refused after being chosen
- Surface: iPhone, iPad, Mac; persona T and S (scripts arrive as PDF or Docs).
- Where: `Shared/OwnScreens.swift:232` (`.plainText, .text`), `Core/Plays/OwnStore.swift:189, 202` (PDF, RTF, zip, binary refused as `not_text`), words "That is not a text file." (`:172`).
- What a user experiences: the picker offers files that then fail with a refusal that gives no way on; the only way is paste.
- Why wrong: a refusal without a way on (the Paste button is next to it).
- Proposed fix: the refusal reads "That is not a text file. Copy the words and paste them." (a refusal with the one way on); for RTF, read it with `NSAttributedString` rather than refuse it.
- Confidence: certain for the refusal; suspect on how common non-text scripts are.

### G18 [minor] Report Script closes on failure and sends twice on a double tap
- Surface: iPhone, iPad, Mac.
- Where: `Shared/OwnShareRows` `ReportScriptSheet`, `OwnShareViews.swift:129-137` (`done(await ...)` runs whichever way it went, no busy state), failure shown by `shared.refusal` in a sheet that has just been dismissed.
- What a user experiences: tap Report offline; the sheet closes; the refusal sits on the cast sheet row far from where they acted, or not at all.
- Why wrong: failure hidden; no busy guard.
- Proposed fix: keep the sheet open on failure (`done` only when sent), disable Report while sending.
- Confidence: certain.

### G19 [minor] Search > Ear dramas hides a failed "Show more" and a stale cache
- Surface: iPhone, iPad, Mac, Apple TV.
- Where: `Shared/FinishedViews.swift:110-114` (the failed state draws only when the list is empty), `:135-139` ("Show more" has no loading or failed state).
- What a user experiences: tap Show more offline; nothing happens, again nothing, no line.
- Why wrong: missing error/offline state on a list.
- Proposed fix: below the grid, `Label(Connectivity.offlineLine or line)` with "Try Again" whenever `phase == .failed` and plays are non-empty; disable "Show more" while loading.
- Confidence: certain.

### G20 [minor] Voice chips and the Sound dock status truncate at large Dynamic Type
- Surface: iPhone; largest Dynamic Type; VoiceOver users reading by eye.
- Where: `VoiceCastViews.swift:32-47` (voice name, "Default", tuning, each `lineLimit(1)` in one HStack beside a two-line title in `ReaderVoices`, `:231-236`), `SoundStudioViews.swift:430` (`statusWords` `lineLimit(1)` after "Cue N of M"), literal `.font(.caption2...)` on the chevron (`VoiceCastViews.swift:46`).
- What a user experiences: the voice's name is cut to "A..." and the sound's name in the dock is cut away at the first word.
- Why wrong: text clipped at large type; a literal font outside the type ramp.
- Proposed fix: let the chip wrap to a second line below `.accessibility1`; stack the dock status in a VStack at large sizes; chevron from `TypeRamp.caption`.
- Confidence: suspect.

### G21 [minor] Better Voices sheet has one detent, so at large type "Not Now" can be off screen
- Surface: iPhone; largest Dynamic Type.
- Where: `Shared/VoicesStep.swift:51-53` (`.presentationDetents([.medium])` only).
- What a user experiences: the heading, a fact line, a control and a footer of attribution fill the half sheet; the dismiss button is below the fold in a form that scrolls inside a sheet that cannot be pulled larger.
- Why wrong: a sheet that can trap; an AX size.
- Proposed fix: `.presentationDetents([.medium, .large])`; keep the drag indicator.
- Confidence: suspect.

### G22 [minor] Words from the retired list remain in places A26 did not list
- Surface: all Apple.
- Where: `Core/Plays/PlaysShare.swift:430, 442, 443, 469` ("This production is not shared with you.", "This production is full.", "You have too many shared productions.", "Delete a production of one first."), `Shared/OwnScreens.swift:461` ("Its productions keep their copy."), `Shared/LibraryPlaces.swift:260, 279` (section "Productions", "N productions"), `Shared/ExportViews.swift:68` ("Export my data" is fine as a data verb; `PlaysScreens.swift:944, 989` "Export Without Them", "Export" are in the ledger).
- What a user experiences: a refusal naming "production", which they were never told is a thing.
- Why wrong: PLAYS-DESIGN §2.15 table, the sentences are listed there verbatim ("This ear drama is not shared with you.", "This ear drama is full.", "You have too many shared ear dramas.").
- Proposed fix: replace each; add these files to the words guard's roots (`PlaysShare.swift` is in `Core/Plays`, already named by the ledger's guard roots; confirm it reads the `lines` dictionary).
- Confidence: certain.

### G23 [minor] Apple TV pairing asks the server every 2 seconds whatever the answer
- Surface: Apple TV.
- Where: `Core/Plays/ReadScreenView.swift:297-302` (`run()` sleeps 2 s after every `step()` including a `rate_limited` or offline failure).
- What a user experiences: a TV left on "Show a Reading" in a classroom hits the Worker every 2 s forever; after a rate limit the loop keeps tripping it, and the screen's one status line flickers.
- Why wrong: a retry that makes the refusal worse; unbounded polling.
- Proposed fix: back off (2, 4, 8, up to 30 s) on any `ReadFailure` other than expiry; stop and show "Try Again" after N minutes.
- Confidence: certain.

### G24 [minor] Apple TV Library says "Nothing played yet" above a list of ear dramas
- Surface: Apple TV; signed-in persona I or T with no listening history.
- Where: `tvOS/ContentView_tvOS.swift:1116-1122` (empty state when no Up next and no follows) draws above `SharedEarDramasSection_tvOS()` (`:1146`, `tvOS/SharedPlaysScreen_tvOS.swift:25-45`).
- What a user experiences: an empty-state with its own focus and a Search button, and under it "Ear dramas" they are in.
- Why wrong: contradictory states; the empty state takes the default focus (`:1160`), so the shared ear dramas are one press away from where focus sits.
- Proposed fix: compute the empty state only when the shared list is also empty (lift `rows` into the Library), and make the first ear drama row the default focus when there is no history.
- Confidence: certain for the layout; suspect for focus.

### G25 [minor] Apple TV: each Part row in a shared drama is a focus stop that does nothing
- Surface: Apple TV.
- Where: `tvOS/SharedPlaysScreen_tvOS.swift:~140-147` (`.focusable()` on a plain `VStack`), inside a `List`.
- What a user experiences: Down from Listen walks through every part with the focus ring and no action; with 12 parts that is 12 presses to reach People.
- Why wrong: focus stops with nothing to select (compare A18); `.focusSection()` on the section does not skip them.
- Proposed fix: drop `.focusable()` (the status is read by VoiceOver through `accessibilityElement(children: .combine)`), or make the row a Button that starts Listen From Here at that part.
- Confidence: certain.

### G26 [minor] "Show a Reading" on the TV and "Add a Screen" on the leader's device are two names for one handshake, and the TV has no way back to Library but Menu
- Surface: Apple TV and iPhone.
- Where: `tvOS/ContentView_tvOS.swift:1151-1152` ("Show a Reading"), `Core/Plays/ReadScreenView.swift:322` ("On the leader's device: Reading, then Add a Screen."), `Shared/ReadRoomReader.swift:194`.
- What a user experiences: the TV page is titled by a verb the leader never sees; the instruction names a menu path ("Reading") that the iPhone's reader calls differently.
- Why wrong: two names for one thing.
- Proposed fix: name the TV row "Add a Screen" to match, or the leader's "Show on a TV" to match the TV; check the leader's menu label in `ReadRoomReader`.
- Confidence: suspect (the leader menu label was not read in full).

### G27 [minor] Mac: "Save as Text" and "Save as Text..." sit side by side on an own script
- Surface: Mac.
- Where: `Shared/OwnScreens.swift:538-546`.
- What a user experiences: two buttons that look like one act (a share sheet and a save panel).
- Why wrong: two names, one thing (§2.14 table already settles it for the mix: Share and Save a Copy).
- Proposed fix: "Share" (the `ShareLink`) and "Save a Copy" (the `fileExporter`), as the table says.
- Confidence: certain.

### G28 [minor] Export my data spins forever when the catalog never loads
- Surface: iPhone, iPad, Mac (Account, Library foot).
- Where: `Shared/ExportViews.swift:56-86, 93-96` (`await catalog.whenReady()` before anything is offered; the row is a `ProgressView` until then).
- What a user experiences: offline on a first launch, or with an unreadable catalog, the row never turns into the menu; the person's own marks, scripts and takes cannot be exported though they are all on the device.
- Why wrong: a right (export) blocked by a network wait; no failed state.
- Proposed fix: gather the local parts first and fill episode titles when the catalog is ready; show the menu at once.
- Confidence: suspect.

### G29 [minor] Pitch and Speed in the voice picker stay enabled looking while "Not Read" greys them, and the preview dims with no reason on a direction part
- Surface: iPhone, iPad, Mac.
- Where: `VoiceCastViews.swift:176-186, 232-236` (`line.isEmpty` disables Preview).
- What a user experiences: for Sound or Directions parts the preview play button is grey with no line to read.
- Why wrong: a disabled control with no reason.
- Proposed fix: use the part's first line of any kind, or hide the preview where there is none.
- Confidence: suspect.

### G30 [minor] A part's "Leave Out" and "Not a Part" in Parts have no confirm and are undoable only by the toolbar Undo
- Surface: iPhone, iPad, Mac.
- Where: `OwnPartsScreen.swift:786-790, 809` (`dropPart`, `.notPart`), Undo at `:329-334`.
- What a user experiences: "Not a Part" turns every line of a part into directions; the only way back is the toolbar Undo, which a VoiceOver or Mac keyboard user may not know (Mac has ⌘Z through the undo manager).
- Why wrong: destructive for many lines at once, fine for one; the same row offers it as an ordinary pill.
- Proposed fix: say the count on the button ("Not a Part, 14 lines") and show a transient "Undo" capsule as the marks do; or confirm when the count is more than 5.
- Confidence: suspect.

## Redesign proposals

### R6. One player for everything a person can hear
G1 and G2 are one defect: three players (`AudioPlayer`, `FinishedListen`, `MixPlayback`) and a fourth live-read, each with its own idea of Pause, place and the lock screen. Make the finished drama and the Recorded mix items of `AudioPlayer` (a queue of files or one rendered file) so Now Playing, seek, speed, sleep, interruptions, History and Up next apply to what people made, as they do to broadcasts. The reading screens keep their own live paths.

### R7. A "my work on this device" place
G8, G6, G13 and G10 all concern things kept only on this device (scripts, sounds, marks, ink, voices, downloads, the draft). Give Library's foot one row, "My work on this device", that lists each store with its count and size, with Delete (confirm) for each and "Clear all" for a class iPad. It also answers "where did my sound go?" and "how much does this take?" with one design instead of six.

## Not covered

Read in full: `Shared/EarScreen.swift`, `Core/Plays/EarModel.swift`, `Shared/OwnPartsScreen.swift`, `Shared/OwnScreens.swift`,
`Shared/SoundStudioViews.swift`, `Shared/ReaderMarks.swift`, `Shared/VoiceCastViews.swift`, `Shared/VoicesViews.swift`,
`Shared/VoicesStep.swift`, `Shared/VoiceSettingsViews.swift`, `Shared/FinishedViews.swift`, `Shared/OwnShareViews.swift`,
`Shared/ExportViews.swift`, `tvOS/SharedPlaysScreen_tvOS.swift`, the SharePlay views `Shared/ListenTogetherViews.swift`.

Read in part (targeted ranges or greps): `Shared/SharedPlaysViews.swift` (lines 1 to 260 and 600 to 722; the invite row, People sheet
and classes were read by the first audit), `Core/Plays/PlaysShare.swift` (lines 395 to 485), `Core/Plays/OwnStore.swift` (the refusals,
the file decoder, function list), `Core/Plays/SoundStore.swift` (lines 20 to 140), `Core/Plays/SoundBoard.swift` (`slots`),
`Core/Plays/VoiceCast.swift` (the pool, lines 100 to 190 and 480 to 500), `Core/Plays/MixPlayback.swift`, `Core/Plays/ReadScreenView.swift`
(lines 230 to 345, the TV pairing), `Core/Plays/KokoroModelStore.swift` (resume and checksum by grep), `Core/ListenTogether/SharePlayRoom.swift`
(lines 1 to 250), `tvOS/ContentView_tvOS.swift` (the Library, lines 1105 to 1180, plus greps), `Shared/PlaysScreens.swift` (lines 925 to 1010, the
finished block's Export), `docs/PLAYS-DESIGN.md` (§2.13 to §2.15 in full).

Not read: `Core/Plays/OwnScript.swift` (1,705 lines: the parser, splitter and settle logic; only its refusals and signatures by grep),
`Core/Plays/MarksCore.swift`, `Core/Plays/SoundBoard.swift` beyond `slots`, `Core/Plays/Kokoro{Bench,Core,Engine,Live}.swift` (so speech
quality, memory, and the live-read path are unaudited), the rest of `VoiceCast.swift` (auto-cast), `Shared/ReaderInk.swift` and
`Core/Plays/InkCore.swift` (ink drawing, Apple Pencil, palm rejection), `Core/ListenTogether/RoomProtocol.swift` and the second half of
`SharePlayRoom.swift` (sync, handoff and clock correction; SharePlay is episode-only and carries no reading by design, PLAYS-DESIGN
lines 2051 and 2229), `tvOS/TenFoot_tvOS.swift`, `tvOS/PlaysBrowse_tvOS.swift` beyond the first audit, `macOS-DESIGN.md`, `tvOS-DESIGN.md`
and `iOS-DESIGN.md` as wholes (searched, not read). `PlaysScreens.swift`'s mix render (`MixExport`), the archive.org publish job on the
Worker, and the real Worker responses behind `PlaysShare.line` were not exercised. Nothing was run: every "certain" is from the source,
every "suspect" needs the iPhone 12, the Duo, an iPad, the Mac and the Apple TV.
