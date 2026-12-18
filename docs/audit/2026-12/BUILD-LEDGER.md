# Build ledger: the four rulings of 2026-12-18

What each platform changes to build Decisions 097 to 100. The rules are in `docs/PLAYS-DESIGN.md` (§2 rule 3b,
§2.13, §2.14, §2.15, §4.3, §11.2, §11.7, §12.4, §12.12 item 8) and each platform's design doc (web §4.10d and
§4.11, iOS §4.12d and §4.10, Mac §4.5d, Android §4.16a, tvOS §4.12a). This file is the work: files and
functions, stored state, tests with the break each must fail on, the parity guards, and the order.

Read from the code on 2026-12-18 at `81951552`. A line number is where the thing stood that day; those inside
UI files are the audit lists' (`web-make.md`, `apple-make.md`, `android-make.md`) and are checked again by whoever
builds the row.

## Verdict on the Worker and the versions in the stores

| Ruling | Worker change | D1 migration | Old versions (iOS and Mac 1.2.9, tvOS 1.2.8, Play internal) against the changed Worker |
|---|---|---|---|
| 097 microphone check | none (`capture: "room"` is already one of the three values `parseTakeMeta` accepts, `worker/src/plays.js:474`) | none | unaffected |
| 098 parts | yes: `worker/src/plays-relay.js`, `plays.js`, `plays-open.js` | **none**: `play_parts.status` already allows `recording`, `done`, `silent` and nothing limits how many rows are `recording` (`worker/migrations/0003_plays.sql:54-61`) | keep working; table below |
| 099 shared devices | none (which rows a sign-in merges is the client's choice) | none | unaffected |
| 100 Recorded and the file | none of its own; 098's `incomplete` change is what lets Publish follow Recorded | none | unaffected |

**The Worker ships first, the clients after, in any order.** The Worker's change only relaxes refusals and adds
one write (`done`) that every shipped client already reads. A new client against the old Worker would be
refused (`another_part_is_recording` on a parallel claim, `not_your_claim` on a take sent from a `done` part,
`not_your_claim` on a director's put down), so no client change for 098 is released before the Worker is
deployed and its tests are green.

What an old client meets, route by route:

| Route | Before | After | An old client |
|---|---|---|---|
| `GET /productions/:pid` | at most one part `recording` | several may be | Draws each held part with its name. Its own rule still hides Take part while any part records (`PlaysShare.canClaim`, `recordingPart`), so it takes a part only when none is held: slower than a new client, never wrong |
| `POST /productions/:pid/claim`, `POST /invites/claim` | `409 another_part_is_recording` while any part records | refused only by `no_such_part` or `not_open`; an open or `silent` part is claimed | Never sends it in that case; when it does send, it succeeds |
| `PUT /productions/:pid/takes/:id` | the claimant of a `recording` part | the holder of a `recording` or `done` part; the take that fills the part's last line also sets `done` | Its "Upload N takes" works as before. After the last take its card reads done and its own Done button is gone, since it draws that button only for a `recording` part of mine |
| `POST /productions/:pid/choose` | the claimant of a `recording` part | the holder, `recording` or `done` | Its after-upload "my choice wins" call no longer risks `403` once the part is done |
| `POST .../parts/:part/done` | claimant, every line in | the same; **and `200` with the record when the part is already `done` and mine** | A Done pressed in a race with the auto-done succeeds |
| `POST .../parts/:part/reopen` | `409 another_part_is_recording` while any records | never that refusal; otherwise as before | "Open part" works more often. The part is `done` again with its next take |
| `POST .../parts/:part/release` | the claimant | the claimant, or the director | unchanged for the claimant |
| `POST .../parts/:part/silent` | refused while another part records | never that refusal | works more often |
| `POST /productions/:pid/publish` | `409 incomplete` unless every part is `done` or `silent` and every speaking line has a take | `409 incomplete` only for speaking lines without a take | Still applies its own stricter `complete` before offering Publish; no change it can see |
| `GET /open/invite` | `next` is null while a part records | `next` is the largest open part | Shows the suggestion more often |
| `another_part_is_recording` | sent | never sent | Its sentence is simply never shown |

tvOS 1.2.8 only reads the record and draws each part's state, so several held parts are several lines.

One mixed-version cost, stated: in a production with an old client and a new one, the old one cannot take a
part while the new one holds one. It is the old client's own rule and ends when that device updates.

## Stored state, and what migrates

Nothing changes shape. Existing productions, with a part in `recording` included, are read as they are.

| Where | Today | After | Migration |
|---|---|---|---|
| `production.json` `parts[part].status` | `open`, `recording`, `done`, `silent`; one `recording` at most | the same four; any number `recording` | none. A `recording` part is a held part: it shows "{name} · 12 of 44", Record and Put down. `settle` runs when the store loads, so a `recording` part whose lines are all in becomes `done` without anyone pressing Done |
| `production.json` `format` | 2 | 2 | **do not bump it**: a higher format tells a reader to hide the production (§2.12) |
| `production.json` `roomTone` | a file name appended at every `begin` | kept in the record, never appended | none; old files stay until the production is deleted |
| `production.json` `listenedThrough` | set by an unbroken listen, read by `isFinished` | kept, never set, never read | none |
| take `capture` | `direct`, `aec`, `room` | the same three; the studio without headphones writes `room` | none |
| `share.json` | `{ pid, consented, seat?, assignments? }` | the same | none |
| the age answer | one device-wide `ed.over13` | `ed.over13.{account id}` | delete `ed.over13` unread at launch; every account is asked once more |
| the sync state | every row unsent after sign-out | plus `ed.lastAccount` (the account id that signed out with Keep) and `ed.signedOutAt` | none; with neither key a sign-in merges everything, as today |
| the web's mix | `{id}/mix.wav` | plus `{id}/mix.m4a` or `{id}/mix.ogg` in the same `files` store | none (keys are paths; no IndexedDB version change). Check `PlayStore.delete` removes by the `{id}/` prefix |
| D1 | | | none |

## Shared fixtures, written before any port

Each is one JSON file in `catalog/tests/golden/` that every stack runs, as `production_range.json` is.

1. `part_states.json` (098): a six-line script (two speaking parts, one sound line). Cases: each move from each
   state with its result or refusal; two parts held at once; `settle` to `done` on the last take and back to
   `recording` when a chosen take is flagged; taking a part whose lines are all in; put down keeps takes and
   chosen; `next` while a part is held; an old record with one `recording` part read unchanged. It also lists
   the four state strings and the refusal codes, which guard 1 reads.
2. `room_floor.json` (097): frame RMS sequences with the expected floor: speech over a quiet room, a steady loud
   room, digital silence, under one second, more than five seconds (only the last five count).
3. `mix_file_name.json` (100): titles with their file names: plain, a scene ("Adelphi, Scene II"), every
   forbidden character, control characters, 200 characters, empty, only forbidden characters.
4. `make_words.json` (the words, §2.15): `sentences` (code to sentence, with `{part}`, `{title}`, `{name}`,
   `{n}` slots), `buttons` (the sentence-case form of each), and `retired` (the forms no string literal may
   hold). Guard 2 reads it.

## 098 Parts

### Worker (first)

- `worker/src/plays-relay.js`
  - `claimRefusal`: drop the `current` test; accept `open` and `silent`.
  - `silentRefusal`, `reopenRefusal`: drop the `current` test.
  - `next`: drop the `current` test.
  - new `isHolder(rows, part, userId, now)`: the row is mine and its status is a live `recording` or `done`.
  - new `releaseRefusal(rows, part, userId, directorId, now)`: a live `recording` part, by its holder or the
    director; else `not_your_claim`.
  - new `settled(cast, rows, part, chosenLines, now)`: `"done"` when the part is a live `recording` and every
    one of its lines is in `chosenLines`, else null. The Worker never moves `done` back by itself.
  - `finishRefusal`: null when the part is already `done` and mine.
  - `incomplete`: speaking lines without a chosen take only.
  - The header comment's C7 paragraph, rewritten.
- `worker/src/plays.js`
  - `claim` (`:332`): after the claim, when `settled` says so, write `done` in the same batch (a part taken
    with every line already in).
  - `partAction` (`:349`): `release` uses `releaseRefusal`; `done` on an already-done part of mine returns the
    record.
  - `uploadTake` (`:592`) and `chooseTake` (`:683`): `isHolder` in place of `isClaimant`.
  - `receiveTake` (`:496`): in the batch that writes the take's row, the `setPart(..., "done", holder, ...)`
    statement when the take fills the part's last line. Keep `claimed_at` and `user_id` as they were.
  - `publish`'s use of `incomplete`: unchanged call, new meaning.
- `worker/src/plays-open.js`: `next` no longer null while a part records (`:28`, `:120`).
- `docs/WORKER.md`: the route table (`:502-507`), the C7 paragraph (`:725`), the module table (`:49`), the test
  list (`:1067`), in the same change as the code.
- Not touched: `plays-seats.js` (assigned lines already record at once), `read-rooms.js` (a room's own holds),
  the hourly sweep of lapsed claims (`plays.js:1086`).
- To check while there: `take-relay.js:85` refuses a second take from the same sender while one is in flight.
  Parallel members are different senders; confirm two members sending at once both arrive.

Tests, in `worker/test/plays.test.js`, each with its break in `worker/test/mutations.mjs` (prefix `098:`):

| Test | The break it must fail on |
|---|---|
| a second member claims while the first holds a part | restore the `current` test in `claimRefusal` |
| the take that fills a part's last line returns a record with that part `done` | remove the `setPart` from `receiveTake`'s batch |
| the holder of a `done` part sends another take and chooses an older one | `isHolder` accepts only `recording` |
| the director releases a member's held part; a third member cannot | `releaseRefusal` ignores the director; then, accepts anyone |
| `done` twice is `200` both times | remove the already-done branch |
| publish succeeds with Sound never taken and every speech in | restore the parts filter in `incomplete` |
| `part_states.json` through `plays-relay.js` | each mutant above |
| **the 1.2.9 replay**: the exact call order the shipped clients make (claim, upload each take, choose, done; then reopen, upload, done) against the new Worker, every answer `2xx` and the final record what 1.2.9 expects | make `done` on a done part `409` |

### Web

- `js/plays-core.js`: `take` (`:451`) without the `current` refusal and accepting `silent`; new `putDown`; new
  `settle`; `leaveSilent` (`:471`) without the `current` test; remove `finish` (`:462`), `reopen` (`:481`),
  `current` (`:440`); `next` (`:442`) without the `current` gate; `addTake`, `choose`, `deleteTake`,
  `discardUnused` return a settled production; export list (`:1329`).
- `js/plays-store.js`: `settle` every production when the store opens.
- `js/studio-core.js`: `productionFor` (`:35`) per §2.13 rule 4; a `whole()` fact (no line missing) for the dock.
- `js/plays-session.js`: one session a tab, and `navigator.locks.request('ed-microphone', { ifAvailable: true })`
  held while a cue, a take or a run is on; the refusal carries the part.
- `js/studio.js`: the dock's **Done** when whole (in `transport`, `:312`); `announce` through `#announcer` (also
  fixes W15, `:94`); remove the panel's Done with this part (`:484-495`); add the **Microphone** row.
- `js/plays-share.js`: `canClaim` (`:40`) is "the part is open or silent"; `isMine` and `ownParts` (`:24-36`)
  count a `done` part of mine; `mirror` (`:54`) keeps my `done`; `complete` (`:46`) is lines only; remove
  `recordingPart`'s uses as a lock; `upload` stays as the sender's transport; `LINES` (`:520`) per
  `make_words.json`.
- `js/relay-watch.js`, `js/relay-core.js`: the member source starts on every saved take of a part I hold in a
  shared production (today it starts with the cast sheet).
- `js/plays-ui.js`: one `partCard` for local and shared (`:596-611`, `:883-940`), with §4.10d item 1's buttons;
  remove Upload N takes and Done with this part (`:914-927`); "{n} takes on this device"; the Invitation
  offers Take part on every open part (`:1737-1793`); **Invite** replaces Share (`:702-728`).
- `js/parts-ui.js` (`:178`): a seat takes its part with `take` and no `current` test.

Tests (`js/plays.test.js`, `js/studio.test.js`, `js/plays-share.test.js`, `js/relay.test.js`), each run once
against the old file to see it fail:

| Test | The break it must fail on |
|---|---|
| `part_states.json` | `take` refuses while another part is `recording` |
| the reader's Record on a second part continues the same production | `productionFor` skips a production where another part is held |
| the last take of a part makes it `done`; flagging it makes it `recording` | `settle` not called from `addTake` |
| a second session cannot begin while the first holds the microphone | drop the lock |
| a shared take is sent when saved, with no button pressed | start the sender only from the cast sheet |
| `tools/web_fit_cast.py`, `web_fit_studio.py`, `web_fit_invite.py` at 375 and 1440, light and dark: a held part beside an open part that still shows Take part; the dock's Done; an invitation with one part held | the old `plays-ui.js` |

### Apple (iPhone, iPad, Mac; tvOS draws states only)

- `apple/Core/Plays/Relay.swift`: `take` (`:42`), `leaveSilent`, `next` without `current`; new `putDown`,
  `settle`; remove `finish` (`:59`), `reopen` (`:85`), `current` (`:27`), `Refusal.anotherPartIsRecording` as
  a relay refusal (the session's refusal takes its place).
- `apple/Core/Plays/Production.swift` and `PlayFiles.swift` (the store): take mutations return a settled
  production; `settle` on load.
- `apple/Core/Plays/StudioCore.swift`: `productionFor` (`:40-54`).
- `apple/Core/Plays/RecordingSession.swift`: one live session a process.
- `apple/Core/Plays/PlaysShare.swift`: `canClaim` (`:149`), `complete` (`:154`), `mirror` (`:165`), `pending`
  (`:186`); `SharedPlays.swift` `upload` (`:129`) becomes the sender's transport only.
- `apple/Core/Plays/RelayAcrossTime.swift`: the member source starts on a saved take.
- `apple/Shared/PlaysScreens.swift` (the card, `:524-640`), `SharedPlaysViews.swift` (`:308-322`),
  `InviteScreen.swift`, `StudioViews.swift` (the dock's Done; remove Done With This Part, `:744-753`),
  `ScriptReader.swift` (`:1028-1054`).
- `apple/macOS`: the row's menu and the Recording menu (macOS-DESIGN §4.5d items 1 and 2); remove the dead
  recorder's commands with it (audit A25) or leave them for that unit, but do not add to them.
- `apple/tvOS`: the part line's words only.

Tests in `apple/Tests`: `RelayTests.swift` (the golden, with the mutant in `OwnShareMutants.py`'s manner),
`PlaysShareTests.swift` (`canClaim`, `complete`, `pending` for a `done` part), a `StudioCoreTests` case for
`productionFor`, `RelayAcrossTime` sender start. Each break is the web's, in Swift. Run `xcodegen` first and
compare the test count; compile through `apple-build.yml` on push.

### Android

- `plays/Relay.kt`: `take` (`:44`), `leaveSilent` (`:74`), `next` (`:39`); new `putDown`, `settle`; remove
  `finish` (`:60`), `reopen` (`:83`), `current` (`:35`), `Refusal.AnotherPartIsRecording` as a relay refusal.
- `plays/Production.kt`, `plays/PlayFiles.kt`: settled mutations; `settle` on load.
- `plays/StudioCore.kt` (`productionFor`, `:55-61`), `plays/StudioOpen.kt`.
- `plays/RecordingSession.kt`: one live session a process.
- `plays/PlaysShare.kt`: `canClaim` (`:322`), `complete` (`:328`), `mirror` (`:360`), `pending` (`:394`);
  `plays/SharedPlays.kt` `upload` (`:148`); `plays/RelayAcrossTime.kt` (`MemberRelaySource` starts on a save).
- `ui/screens/PlaysScreens.kt` (`CastRow`, `:581`, `:711-725`), `SharedPlaysScreens.kt` (`:296-313`, `:527-528`),
  `StudioUi.kt` (`:877-884`), `ReaderScreen.kt` (`:2134`), `OpenPlaysScreens.kt`.

Tests: `RelayTest.kt` (the golden and its mutant), `PlaysShareTest.kt`, `StudioTest.kt`,
`RelayAcrossTimeTest.kt`. `lintRelease` before the commit. ANDROID-DESIGN says the recording and sharing paths
have not run on a device (audit A09): this ruling's device pass on the Pixel 8a is part of done.

## 097 The microphone check

No Worker work.

### Web

- new `js/mic-check.js` (`MicCheck`): the session's state (`checked`, `headphones`, `floor`, `inputId`),
  `needed()`, `run(audio)`, `reset()`; listens for `devicechange` and the track's `ended`.
- `js/plays-core.js`: new `roomFloor(frames)`; `ROOM_TONE_SECONDS` (`:20`) goes.
- `js/plays-session.js`: `begin` (`:70-98`) opens the microphone and returns, with no room tone loop and no
  `writeRoomTone`; `roomToneRMS` comes from `MicCheck.floor`; `playCues` (`:101`) lights and returns when
  `MicCheck.headphones` is false; takes get `capture: 'room'`, `heard: {}`; the run loop goes from one of my
  lines to the next without waiting on audio.
- `js/plays-audio.js`: the input's label, the device list, choosing an input (`deviceId` in `getUserMedia`).
- `js/studio.js`: `gate()` (`:204-219`) becomes the check's view; `ss.headphones` (`:99`) goes; the
  **Microphone** row; the caption "Cues are shown, not played."
- `js/read-record.js`, `js/read-ui.js` (the room recorder) and `js/sound-studio.js` (`:274-294`): the same
  check without the headphones buttons.
- `js/plays-store.js`: `writeRoomTone` (`:337`) is no longer called; keep reading old files.

| Test | The break it must fail on |
|---|---|
| `room_floor.json` | take the mean of every frame |
| a second studio opened in the same page load does not show the check | key `MicCheck` to the production |
| without headphones, a Step take, a Line by line take and a three-line run play nothing (the stub audio records zero `playTake` and zero `speak` calls) and write `capture: 'room'` | `playCues` ignores `MicCheck.headphones` |
| the way-on buttons stay disabled on silent input and "No sound from this microphone." appears at 3 s | enable on permission alone |
| nothing is written to `localStorage`, `sessionStorage` or IndexedDB by the check | persist the answer |
| `tools/web_fit_studio.py` frames: the check at 375 px (two buttons fit, the meter in ink), and the dock after "No headphones" | the old gate |

### Apple

- new `apple/Core/Plays/MicCheck.swift` (`@Observable`, one a process): route from
  `AVAudioSession.currentRoute` (iOS, iPadOS) or the default output device (macOS), re-read on
  `routeChangeNotification`; the input's name; `floor`.
- `apple/Core/Plays/RecordingSession.swift`: `begin(echoCancelled:)` (`:115-138`) loses its parameter and its
  room tone loop; `roomToneRMS` (`:81`) from `MicCheck`; no cue and `capture: .room` without headphones
  (`:192`); `.oldDeviceUnavailable` stops a cue.
- `apple/Core/Plays/LiveAudio.swift`: `start(echoCancelled:)` loses voice processing; a meter tap for the
  check.
- `apple/Shared/StudioViews.swift`: the gate (`:386-433`) becomes the check's view;
  `apple/Shared/ReadRoomReader.swift` (`:241-244`) and `SoundStudioViews.swift` use it.
- a Swift `roomFloor` beside `LineEndDetector`.

Tests: a `RoomFloorTests` over the golden; `RecordingModesTests` cases with the stub engine for "no cue
without headphones" in the three modes; a `MicCheckTests` for "once a process" and "returns on a new input".
Breaks: the web's.

### Android

- new `plays/MicCheck.kt`: `AudioManager.getDevices(GET_DEVICES_OUTPUTS)` with an `AudioDeviceCallback`;
  `AudioRecord.getRoutedDevice()` for the name; `floor`.
- `plays/RecordingSession.kt`: `begin(echoCancelled)` (`:113-132`), `capture` (`:188`); `plays/LiveAudio.kt`: the
  `VOICE_COMMUNICATION` and `AcousticEchoCanceler` path goes, `VOICE_PERFORMANCE` stays.
- `ui/screens/StudioUi.kt` (`:177-185`, `:490-496`), `SoundScreen.kt` (`:314-322`, `:755-761`), `ReaderRoom.kt`.
- a Kotlin `roomFloor` in `plays/PlayAudioMath.kt`.

Tests: `RecordingModesTest.kt`, a `RoomFloorTest`, a `MicCheckTest`. Breaks: the web's.

## 100 Recorded, and the file

No Worker work.

### Web

- `js/plays-core.js`: remove `isFinished` (`:416`); new `mixFileName(title, ext)`; `listenedThrough` no longer
  cleared or set (`:309`, `:361`, `:369`, `:556`) beyond keeping the field.
- new `js/plays-encode.js`: `pick()` (asks `AudioEncoder.isConfigSupported` for `mp4a.40.2` at 96 kbps mono
  48 kHz, then `opus` at 64 kbps), `encodeM4A(samples)` (frames from `AudioEncoder`, the track's
  `decoderConfig.description` into `esds`, sample sizes into `stsz`, one chunk; `ftyp` `M4A `), `encodeOgg(samples)`
  (`OpusHead`, `OpusTags`, pages with their CRC). Both pure over an injected encoder, so Node tests them with a
  stub that returns fixed frames.
- `js/plays-store.js`: `exportMix` (`:385-401`) becomes `mixFile(id, kind)` returning a `File` named by
  `mixFileName`, cached at `{id}/mix.m4a` or `mix.ogg` under the fingerprint; `markListenedThrough` (`:378`)
  goes.
- `js/plays-ui.js`: `progressLine` (`:114-120`); the finished block in place of the listen block when complete
  (`:1283-1377`), with Play, Share (`navigator.share`), Save a copy, WAV, "Mixing" and `<progress>`; the three
  "without them" labels (`:1317-1321`); Yours and the Invitation's state words.
- `js/app.js`: Library's Making rows and heading (`:2832`), Home's rows that read a production's state.
- `js/read-ui.js` and `js/class-ui.js`: the receiver's Takes sheet and the class's play rows offer the same
  block (this is also audit W21).

| Test | The break it must fail on |
|---|---|
| `mix_file_name.json` | keep the old replace-only rule |
| `encodeM4A` over stub frames: the bytes parse back (box sizes sum to the file, `stsz` count equals the frames, `esds` holds the description) | write `stco` before `mdat`'s offset is known |
| `encodeOgg`: every page's CRC verifies and the granule position of the last page is the sample count | a wrong CRC polynomial |
| `pick()` returns `m4a`, `ogg`, `wav` for the three support answers | sniff `navigator.userAgent` |
| a production is Recorded the moment its last speaking line has a take, with no listen | require `listenedThrough` |
| `tools/web_fit_cast.py` frames at 375 and 1440, light and dark: the finished block above the parts; Share absent when `canShare` is false | the old listen block |
| in real Chrome through `tools/webdrive.py`: a three-take fixture play saved as M4A decodes in an `<audio>` element to its rendered length within 50 ms | truncate the last frame |

**To measure before the Ogg rung is scheduled**: `AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', ... })`
on the bench Chromebook-width browser's real ChromeOS, on Firefox, and on Safari on the iPhone 12. If ChromeOS
says yes, the Ogg rung serves only Firefox and desktop Linux and may follow the January launch; if it says no,
the Ogg rung is part of this unit, and the saved `.ogg` must be seen to play from the Chromebook's Files app
and in Google Classroom.

### Apple

- `apple/Core/Plays/Production.swift`: remove `isFinished`; `MixPlayback.swift` (`:96`): remove `skipped`.
- `apple/Core/Plays/PlayFiles.swift`: `exportMix` returns a copy named by `mixFileName` in a temporary folder.
- `apple/Shared/PlaysScreens.swift`: the head board's fact; the finished block (`:839-918`) with `ShareLink` on
  `MixExport` (`:1037`) and `.fileExporter`; "Mixing" over `ProgressView(value:)`, which needs a progress
  callback from `MixRenderer.swift`.
- Yours, Library's Making, `InviteScreen.swift`, `ReadViews.swift` (the receiver's sheet), tvOS's
  `SharedPlayScreen_tvOS` (the word only).
- macOS: File > Save a Copy… and Share… for a Recorded production's window.

Tests: `mix_file_name.json`; "Recorded without a listen"; the exported file's name. Breaks: the web's first and
fifth.

### Android

- `plays/Production.kt`: remove the finished state; `plays/PlayFiles.kt` (`:374`): the named copy in
  `cacheDir/share/`; `plays/MixEncoder.kt`: a progress callback.
- `ui/screens/PlaysScreens.kt` (`:812-817`, `:832-836`, `:889-954`, `shareMix` `:1040`): the finished block,
  `ACTION_SEND`, `CreateDocument("audio/mp4")`, the snackbar; the three "without them" labels (also audit A33).
- `res/xml` file provider paths: add `cache-path` `share/`.

Tests: the golden; "Recorded without a listen"; the provider serves `{title}.m4a`. `lintRelease`.

## 099 Shared devices

No Worker work.

### All three clients

| What | Web | Apple | Android |
|---|---|---|---|
| the limit | `PlaysCore.secondNeedsAccount(productions, signedIn, isLinked)` replaces `secondProductionNeedsAccount` (`js/plays-core.js:343`); callers `js/studio.js:52-74`, `js/plays-ui.js:403-427` | `StudioCore.needsAccount` (`StudioCore.swift:58`); callers `StudioViews.swift:184-188`, `:401-408`, `PlaysScreens.swift:92`, `PlayFind.swift:320`, `TodaysScene.swift:317-349` | `Production.secondNeedsAccount` (`Production.kt:274`); `StudioCore.kt:65`, `StudioOpen.kt:41-60` |
| the refusal's sheet | `AccountUI.openSheet` (`js/account.js`) gains `remove: { title, run }` | the sheet in `TodaysScene.swift:340` (one view for the four callers) | the sign-in sheet in `ui/AccountRow.kt` |
| the age answer | `js/age-gate.js` `stored`, `keep` take the account id (`:17-20`); callers pass `API.account.state()` | `AgeGate.swift` `stored`, `keep`; `ClassPrivacyViews.swift:175-249` | `plays/AgeGate.kt`; `PrivacyUi.kt` |
| sign-out | `js/account.js:225`, `:285` open the dialog; `js/sync.js` `signOut(keep)` (`:117`); `Store.clearListening()`, `Store.forgetSync()`; `doRun`'s merge (`:37-41`) sends everything only when the account is `ed.lastAccount`, else rows changed after `ed.signedOutAt` | `AccountStore.signOut(keep:)` (`AccountStore.swift:177`), `forgetAccountState`; `AccountScreen.swift`; the merge in the sync store; `AccountScreen_tvOS` | `account/Accounts.kt` `signOut(keep)` (`:71`), `account/WorkerApi.kt:82`, `ui/AccountRow.kt:70`; the merge in the sync engine |

| Test | The break it must fail on |
|---|---|
| a device holding a seat's production with takes, signed out: Record this on another play opens the studio | count every production with a take |
| the same with a reading's `room` production | ignore `room` |
| one personal production with a take: the refusal carries Delete {title}; two: sign-in only | always offer Delete |
| account A answers under 13; sign out; account B is asked and passes; A signs in again and is asked again | one device-wide key |
| the old `ed.over13` is gone after launch and was never read | read it as a default |
| sign out with Clear: history, queue and follows are empty, productions and takes are not | clear the plays store too |
| sign out with Keep as A, play one episode, sign in as B: the merge carries only that episode; sign in as A instead: it carries everything | merge everything for any account |

Existing suites to extend: `js/account.test.js`, `apple/Tests/AccountSyncTests.swift` and `AgeGateTests.swift`,
`android` `SyncEngineTest.kt` and `AgeGateTest.kt`.

## The words (§2.15), swept last on each platform

The sweep touches the strings the four units above also touch, so it lands after them, one commit a platform.
String literals to change are found by guard 2's own list; the known ones:

- Web: `js/studio.js:52`; `js/plays-ui.js:404`, `:427`, `:434`, `:537`, `:548`, `:646-651`, `:669-674`, `:946`;
  `js/app.js:980`, `:1131`, `:2581`, `:2832`; `js/plays-share.js:520-560` (`not_found`, `production_full`,
  `too_many_productions`, `incomplete`, `needs_account` at Invite); `js/read-ui.js` (a reading's part:
  Release becomes Put down; a seat's Release stays).
- Apple: `PlaysScreens.swift:130`, `:722`, `:743`; `StudioViews.swift:402`; `TodaysScene.swift:349`;
  `SharedPlaysViews.swift`; the Mac window's title; casing per audit A26.
- Android: `StudioOpen.kt:60`; `PlaysScreens.kt:607-611`; `SharedPlaysScreens.kt:346`, `:528`, `:551`.
- Worker: no string changes; codes are the contract.

## The parity guards

Both follow `tools/test_radio_parity.py`: exit 1 on drift, and `--control` plants a break in a temporary copy
and must catch it. Both join `tools/test_web.sh` and CI.

1. **`tools/test_part_states_parity.py`**. Reads the four state strings and the refusal codes from
   `catalog/tests/golden/part_states.json`, then extracts the same from `js/plays-core.js` (the status
   literals and `Refusal` kinds), `apple/Core/Plays/Production.swift` and `Relay.swift` (the `Status` cases and
   their raw values, the `Refusal` cases), `android/.../plays/Production.kt` and `Relay.kt` (`@SerialName`
   values, the `Refusal` classes) and `worker/src/plays-relay.js` and the `CHECK` in
   `worker/migrations/0003_plays.sql`, and diffs the five sets. It also fails when any of the four still
   defines `finish`, `reopen` or `current` in the relay, or still contains the phrase "while no other part".
   Controls: a fifth state on one platform; a renamed refusal on one; a restored `current`.
2. **`tools/test_make_words.py`** (the words guard). Reads `catalog/tests/golden/make_words.json`. For each
   platform's source roots (`js/`; `apple/Shared`, `apple/Core/Plays`, `apple/macOS`, `apple/tvOS`;
   `android/app/src/main/java`), over string literals only: every sentence is present verbatim (slots matched
   as the platform's interpolation); every button word is present, compared without case on Apple; no retired
   form is present. Controls: "Done with this part" planted in one file; one refusal sentence reworded on one
   platform; "production" planted in a button label.

## Order of work

1. **This commit**: the binding docs, Decisions 097 to 100, this ledger.
2. **Fixtures**: the four golden files and the two guards, with the guards failing on today's code (that is
   their first seen failure) and listed as expected-red until step 6.
3. **Worker, 098**: code, tests, mutations, `docs/WORKER.md`; deploy with `tools/cf.sh`; run the 1.2.9 replay
   against the deployed Worker; check with a real 1.2.9 iPhone that an existing shared production still opens,
   records, uploads and finishes.
4. **Web**, one change set a ruling: 098, 097, 100, 099. The web is the Chromebook, has the frame gates, and
   deploys by itself.
5. **Apple**, the same four, one release for iPhone, iPad, Mac and Apple TV. **Android**, the same four;
   commit freely, build for Play only when the version in review is approved.
6. **The words sweep** on each platform, after which both guards are green and stay required.
7. **Device passes** (audit unit 8): two devices recording two parts of one shared production at once; a part
   put down on one and picked up on the other; a class cart iPad through two periods signed out; the check
   with and without headphones on the iPhone 12, the Duo, the iPad, the Mac and the Pixel 8a; a saved M4A
   opened in Files, in Mail and in Google Classroom; an old 1.2.9 beside a new build in one production.

No step ships a state another cannot read: there is no new state, no new field and no new `capture` value.
The only ordering that matters is step 3 before steps 4 and 5.

## Not in these four rulings, met on the way

- **Inviting a play that is already recorded** (audit W09) still opens every part on the Worker and leaves the
  takes on the device, so a Recorded local play stops reading Recorded the moment it is invited. Decision 098
  makes the fix possible (parts claimed at once, takes sent from a `done` part). Proposed, not yet bound: on
  the first Invite the director's device takes every part that holds a take and sends the chosen takes; a part
  recorded under a typed name sends that name as `credit`, so Publish waits for that person's own consent
  (§12.11 item 7). `uploadTake` does not pass a director's `credit` through today (`plays.js:592-622`), so it
  needs one Worker line.
- **A claim that lapses with takes still on the device** (7 days, receiver never present): the sender then
  meets `not_your_claim`. Proposed: when the part is still open, the client takes it again and retries once.
- **A shared device's seat** (audit W20, "Not you?") is not covered by ruling 3 and is still open.
- `PLAYS-DESIGN` §11.7 rule 12 says the TV fetches chosen takes into Caches, while Decision 082 removed the
  route that serves them. One of the two is stale.
- `DECISIONS.md`'s index named 069 with 070's title; rebuilt from the headings in this commit.
- The Android sources are still under the package `com.example.appname` (AGENTS.md: "never leave
  `com.example.appname` in a copy").
