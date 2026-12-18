# Apple apps: the "make an ear drama" flow, audited as three first-time users

Scope: iPhone, iPad, Mac, Apple TV (one SwiftUI codebase under `apple/`). Read-only, from source. No build, no device.
Personas: **T** teacher, 30 students, shared iPads, 45 minutes. **S** student 10 to 17 with a code or a link. **I** adult
casting friends who are not in the same room.

"certain" = follows from the code as written. "suspect" = needs a device to confirm.

Paths are relative to `/Users/bhwilkoff/Documents/GitHub/Ear-Drama/`.

## Flow map

Names are exactly as drawn. iPhone/iPad unless marked.

1. **Cold start** (`apple/iOS/ContentView_iOS.swift`): tab bar `Home`, `Search`, `Record`, `Library`; lands on Home.
   One second later a sheet: header `Better Voices`, caption "Downloaded voices read the parts nobody has cast.",
   download control, `Not Now` / `Done` (`apple/Shared/VoicesStep.swift`). Mac: sidebar with the same four
   (`apple/macOS/ContentView_macOS.swift`). Apple TV: no Record tab; plays are shelves under Browse
   (`apple/tvOS/PlaysBrowse_tvOS.swift`).
2. **Record** (title `Record`; `apple/Shared/RecordScreen.swift`): search field "Titles, authors, characters, lines";
   toolbar `Add a Script` (plus icon). Sections in order: `Yours` (only once a production holds a take),
   `Your Scripts` (only with own scripts), the `Today's Scene` card with `Try a Line`, `Hear It` / `Stop`, `Read`
   (`apple/Shared/TodaysScene.swift`); `Plays` with chips `Clear`, voices, length, form, era, `Sort: …`, `Filters`
   (Mac: toolbar menus); rails headed by their rule with a count and `All`; the grid; `Made here` with `All`;
   `Classes` with `Make a Class`, `Join a Class` (signed in only). States: spinner; "This did not load." +
   `Try Again`; "No plays yet."; "Nothing matches these filters." + `Clear Filters`.
3. **Filters** sheet (title `Filters`): `Clear Filters`, `Show N plays` (`apple/Shared/PlayFind.swift`).
4. **Search results in Record**: `Plays`, `Characters`, `Lines`, `More lines (N plays)`; none: "No plays match “x”." +
   `Add a Script`.
5. **Collection** (title = collection) and **Scenes for two/three/four voices**: tiles and scene cards. A scene card
   tap makes a production and opens its cast sheet; its corner book button reads.
6. **A play's page** (title = play; `PlayScriptScreen` in `apple/Shared/PlaysScreens.swift`): `Record This`, `Read`,
   `Read Together`; `Parts`; `Scenes for two voices`; `Same voices and length`; `More by <Surname>`; rights links.
   Failure: "Play not found" + `Try Again`.
7. **Cast sheet / production** (title = play; `ProductionScreen`, `CastSheet`): head board kicker "Ear drama";
   `Listen through` (becomes `Play` when finished), `Export`, `Read Along`; toggle `Use my Personal Voice`;
   "N lines still need a voice." / "N lines need a re-take with headphones."; sharing rows (below); part cards with
   a voice chip and `Take part`, `Leave silent`, `Record`, `Open part`; `Delete Production`, `Discard Unused Takes`,
   `Recast All`, Better Voices link. Alert `Take this part`: field `Your name`, `Take Part`, `Cancel`. Mac: its own
   window titled `Production` (`ProductionWindow_macOS`).
8. **Sharing rows on the cast sheet** (`apple/Shared/SharedPlaysViews.swift`): signed out "Sharing needs an account."
   + sign-in buttons; signed in `Share` (alert `Share`: `Your name`, `Share`, `Cancel`); then `Invite` (envelope),
   then `Invite` (share icon) with "Works for N days."; `Upload N Takes`; "Uploads are off."; `People`;
   `Delete for everyone`; `I agree to publish my recording under CC0.` / `Not Now`; `Publish`; `Publish Again`;
   "Queued for archive.org"; `On archive.org`. Published: section `Lines` / `Your Lines` with `Replace`, `Remove`.
9. **Age question** sheet (title "What year were you born?"): picker `Year`, `Cancel`, `Continue`; refusal alert
   "Sharing is for 13 and over. Your teacher can add you to a class." (`apple/Shared/ClassPrivacyViews.swift`).
10. **Voice picker** (title = part; `apple/Shared/VoiceCastViews.swift`): `Default`, `Not Read`, `Downloaded`,
    `On This Device`, `Voice Settings…`, `Open Settings`. Reader's `Voices` sheet: `Recast All`, `Done`.
11. **Reader** (title = play, subtitle act and scene; `apple/Shared/ScriptReader.swift`): toolbar `Close`, `Contents`,
    `Search`, `Text`, `Voices`, `Marks`, `Ink` (iPad). Bottom bar: `I'm Playing` menu (`Nobody`, each part with its
    line count), `Next Line`, `Hide My Lines`, `Hear the Cast`, `Record` (mic, only after a part is chosen), page
    label. `Back to the Line`. Failure: "This play could not be opened" + `Try Again`. Mac: window `Script`, sidebar
    contents and marks, menus `Reader` and `Marks`.
12. **Studio in the reader** (`apple/Shared/StudioViews.swift`). Gate: `Start Recording` + "Headphones on";
    "Ear Drama needs the microphone to record your part." + `Open Settings`; "Plug in headphones." + `Check Again`,
    `Record Without Headphones`; "AirPlay delays sound too much to record. Choose headphones." + `Check Again`;
    "A second production needs an account." + sign-in; "Quiet, please. Recording the room." + countdown.
    Started: segmented `Run through` | `Line by line` | `Step`; status "Line 3 of 44", `Again`, takes button
    (`No take` / `Take 2 of 3` / `Re-take`), "Recording 0:03"; transport `Previous Line`, round `Record` /
    `From Here` / `Stop` / `Cancel` / `Pause`, `Next Line`, `Listen From Here` / `Stop`; review `Again`, `With Cue`,
    `Keep`; run review `Discard the Run`, `Keep N Takes`. Bottom bar: `Hide My Lines`, `Studio`, page label.
    Sheet/pane/inspector (title `Studio`): part name and "k of n"; `Takes · Line n` rows (`Choose take n`, `Play`,
    `With Cue`, `Delete`), `Record` / `Record Again`; `Cast`; `Listen Through From Here` / `Stop Listening`;
    `Delete Unused Takes`; `Done With This Part`, "N lines to go" / "The rest silent"; `Keys`; `Done`.
    Mac: window `Studio`, menu `Recording`.
13. **Part page** (title = part; `PartScreen` / `PartDetail`): `Open the Studio` (only while that part is being
    recorded), then the part's lines.
14. **Invitation** (title `Invitation`; `apple/Shared/InviteScreen.swift`): `Not Now`; kicker "Ear drama · In
    progress"; `Listen through` / `Stop`, `Open`; `Parts` with `Play` / `Stop`, `Take Part`. Sheet `Take part`:
    "Taking a part needs an account." + sign-in, `Cancel`. Alert `Take this part`.
15. **Reading room door** (title `Reading`; `ReadRoomScreen` in `apple/Shared/ReadViews.swift`): the code, field
    `Your name`, `Join`, `Your Parts`. Seat picker: field `Class code`, `Show Names`, names, `Move Here`.
16. **Room in the reader** (`apple/Shared/ReadRoomReader.swift`): fact line, `N here`, page label; `Start Recording`,
    "Recording" + `Stop`, "Quiet for N s", "Quiet while others record", "N takes on this device", `Takes`;
    `Hide My Lines`, `Parts`, `Back`, `Again`, `Next`; menu `Reading`: `Table Read` / `Rehearse` / `Record`,
    `Record Every Line Here`, `Lock Joining`, `Read Open Parts`, `Add a Screen`, `Open the Screen`,
    `End the Reading`, the code, `Leave the Reading`. Sheets `Parts` (`Take`, `Release`, "Taken"), `Here`
    (`Remove`), `Add a Screen` (field `Code on the TV`), `Takes` (`Play`, `Approve`, `Again`, `Send`,
    `Listen through`, publish form).
17. **Class page** (title = class name; `ClassPageScreen`): `Keep receiving takes`; `School approval`;
    `Show Code` / `Hide Code`; `Seats` (swipe `Remove`, `Release`), field "Paste names, one a line", `Add Names`;
    `Start a Reading` (sheet of the same title, searchable list, `Your Scripts`, `Cancel`); `Review`; one section per
    play with "k of n" per seat and `Casting`; `Class` (ends date, `Change date`, `Export class`, delete).
18. **Casting** (title `Casting`): `Seats`, `Parts`, per-part seat picker (`None`), `Split by Scene`, `Fill` menu
    (`Fill Evenly`, `Clear`), `Save`.
19. **Your Parts** (title `Your Parts`; `apple/Shared/RelayViews.swift`): field `Class code`, `Show Names`; then
    "<Name> · <Class>", play title, "<Part> · N lines" + `Record`, each line with "On this device · sends when … is
    in Ear Drama" / `Sending` / `Sent` / `Approved` / "Again · note"; "No parts yet."
20. **Add a Script** (title `Add a Script`; `apple/Shared/OwnScreens.swift`): `Title`, `Script`, `Paste`,
    `Open a File`, `Next`; footer "N parts · M lines · kept"; dialog "Replace the text?".
21. **Library** (title `Library`; `apple/Shared/ListScreens.swift`): switch Listening | Making. Making: `Your Parts`
    (only once a seat exists), productions grouped by play, `Classes`; empty "Nothing recorded yet" +
    `Record a Play`.
22. **Apple TV**: play shelves that open nothing; shared productions with `Listen Through`; the pairing screen with
    the code and "On the leader's device: Reading, then Add a Screen." (`apple/Core/Plays/ReadScreenView.swift`).

## Findings

### A1 [blocker] Your Parts > Record opens a list of lines with no recorder
- Surface: iPhone, iPad, Mac. Persona S (and T's whole "record on your own device" plan).
- Where: `apple/Shared/RelayViews.swift:170-177`; `apple/Shared/PlaysScreens.swift:787-799`;
  `apple/Shared/StudioViews.swift:249-259`.
- What a new user experiences: a student picks their name, sees "Juliet · 12 lines" and presses `Record`. The next
  screen is titled Juliet and lists her lines. There is no record button anywhere on it. Back and `Record` again
  gives the same page.
- Why it is wrong: `record()` makes a local production (every part `open`), links the seat, and pushes
  `PlayRoute.recording`, which is `PartScreen` > `PartDetail`. `PartDetail` shows `Open the Studio` only when
  `StudioOpen.target` is non-nil, and that requires `production.state(of: part).status == .recording`. Nothing on
  this path calls `Relay.take`, so the status is `open` and the target is nil. Even if it were `recording`, the
  production now has a share link, and `target` then requires `shared.record(for:)` and `PlaysShare.isMine(rec,
  part, shared.userID)`; a seat has no account, no fetched record and no user id, so it returns nil again.
  iOS-DESIGN §4.20 binds the opposite: "**Record** (the studio opens on a production kept on this device, linked
  to the seat)".
- Proposed fix: in `PartsScreen.record`, take the part in the local production (`Relay.take(part, performer:
  seat.label, …)`, or resume when it already records), then open the studio directly with `StudioOpen.open(
  StudioTarget(production:part:), …)` as `TodaysSceneCard.tryLine` does, never through `PartScreen`. Give
  `StudioOpen.target` a seat branch (`store.share(id)?.seat != nil` and the part is in `link.assignments`). Limit
  the studio's lines to `RelayCore.assignedLines` when the seat holds a scene range. Add a UI test that presses
  `Record` on Your Parts and expects `studio-start`.
- Confidence: certain.

### A2 [blocker] A reading code cannot be typed anywhere in the app
- Surface: iPhone, iPad, Mac. Personas S and T (and I).
- Where: `apple/Core/Store/AppStore.swift:285-286` (the only routes to `Route.readRoom` are a deep link, a DEBUG
  door, and opening a room yourself); `apple/Shared/ReadViews.swift:103-116` (the join form shows a code it was
  already given); `apple/Core/Plays/ReadScreenView.swift:96-103` (the shared screen shows the code to the room).
- What a new user experiences: the projector or Apple TV shows "ABC 123 · 4 here". The student opens Ear Drama and
  looks for where to type it. Record has no such field. Search does not take it. Signed in, Record > Classes >
  `Join a Class` takes a code, but that is the class code and it refuses a reading code.
- Why it is wrong: iOS-DESIGN §4.19 binds "join a room by code (`eardrama://read/CODE`, its https twin, **or the
  code typed**)". PLAYS-DESIGN §12.1 item 2: "Joining: a six-character code … No account to read." A code shown
  on a screen with nowhere to enter it is a dead end for every student who did not get a link.
- Proposed fix: one always-visible `Join` row at the top of Record (signed out too), a single field that accepts a
  six-character reading code, an eight-character class code, or a pasted link, and routes to `Route.readRoom`,
  the seat picker, or the invitation (see Redesign 1). Same row on the Mac's Record page.
- Confidence: certain.

### A3 [blocker] On a shared, signed-out iPad the second student is told "A second production needs an account."
- Surface: iPhone, iPad, Mac. Persona T.
- Where: `apple/Core/Plays/StudioCore.swift:58-60`; `apple/Shared/StudioViews.swift:184-188` and `401-408`;
  `apple/Shared/PlaysScreens.swift:92-95`; `apple/Shared/PlayFind.swift:320-323`;
  `apple/Shared/TodaysScene.swift:306-309`.
- What a new user experiences: period 1 records a scene on iPad 7. Period 2 picks another play on the same iPad,
  presses `Record This` (or `Try a Line`, or a scene card) and gets a sheet: "A second production needs an
  account." with Sign in with Apple. A 12-year-old cannot have that account (the age question refuses), and a
  teacher will not sign 30 iPads into a personal Apple Account. The same gate replaces `Start Recording` inside the
  studio for a class or seat production, because `needsAccount` counts every production with a take and does not
  look at whether the new one belongs to a class.
- Why it is wrong: the rule (PLAYS-DESIGN §2.3 rule 3, Decision 079) was written for one person's phone. On a
  shared device it turns "a first take needs no account" into "the first student's take needs no account". The
  rule itself is the problem for classes.
- Proposed fix: keep the rule for personal productions; exempt any production that is seat-linked, room-linked
  (`production.room != nil`) or class-linked, and do not count those when deciding whether another exists. Offer
  the teacher a device-level "class device" state set by joining with a class code (Redesign 3), under which the
  gate never shows. Update §2.3 rule 3 first, then the code.
- Confidence: certain (logic); the rule change needs the owner.

### A4 [blocker] A student who joins a class with an account reaches an inert line of text
- Surface: iPhone, iPad, Mac. Persona S (13 to 17).
- Where: `apple/Shared/SharedPlaysViews.swift:546-548` (`ForEach(classes.memberOf) { c in Text(verbatim: c.name) }`);
  `apple/Shared/SharedPlaysViews.swift:601-605`; `apple/Shared/RecordScreen.swift:105-113`.
- What a new user experiences: signs in, Record > Classes > `Join a Class`, types the code, `Join`. The alert
  closes and Record looks exactly as before. In Library > Making > Classes the class name appears as plain text
  that does nothing when tapped. There is no reading to join, no parts, no next step.
- Why it is wrong: an action that saves something that leads nowhere. The class's working doors (the seat picker,
  Your Parts) are a different mechanism reached from somewhere else, so the app has two "join a class" paths and
  the visible one is the dead one.
- Proposed fix: make `Join a Class` the seat path for everyone: class code, `Show Names`, pick a name, land on Your
  Parts for that class with "Your class is reading" + `Join` when a room is open (PLAYS-DESIGN §12.1 item 2
  already names that door). Make a member's class row a link to the same page. Retire the account-only
  `joinClass` door or fold it in.
- Confidence: certain.

### A5 [major] The screen locks during a run through, a read-along and a reading room
- Surface: iPhone, iPad.
- Where: no `isIdleTimerDisabled` outside `apple/Core/Plays/KokoroBench.swift:61` and
  `apple/iOS/RadioMode_iOS.swift:47-57`; nothing in `apple/Shared/ScriptReader.swift`,
  `apple/Shared/StudioViews.swift`, `apple/Shared/ReadRoomReader.swift`, `apple/Core/Plays/RecordingSession.swift`.
- What a new user experiences: Run through plays the other parts and opens the microphone on each of my lines
  with no touch needed. After the Auto-Lock interval the display dims and locks while the performer is reading
  from it. In a reading room a reader's page follows the leader and is never touched, so 30 iPads go dark a couple
  of minutes into the table read. Hear the Cast and Read Along do the same.
- Why it is wrong: every script, teleprompter and recording app holds the screen awake while its page is the thing
  being read. The app already does this for Radio mode.
- Proposed fix: set `UIApplication.shared.isIdleTimerDisabled = true` while a studio is started, a room is joined,
  or a read-along is active; clear it on `StudioModel.end`, `RoomReaderModel.end` and `stopAlong`, and on
  `scenePhase != .active`.
- Confidence: certain that nothing prevents it; the lock itself is standard system behavior.

### A6 [major] A phone call, Siri or an alarm during a take leaves "Recording" counting with nothing being recorded
- Surface: iPhone, iPad.
- Where: `apple/Core/Plays/LiveAudio.swift:74-84` (only `.ended` is handled), `89-107`;
  `apple/Core/Plays/RecordingSession.swift:162-186`; `apple/Shared/StudioViews.swift:477-492`.
- What a new user experiences: mid-line a call comes in. The system stops the engine. The dock still shows the red
  dot and "Recording 0:07, 0:08, …" because the timer is drawn from a start date, the level meter freezes, and
  the line-end detector gets no samples so the take never closes. If the call is declined the engine restarts and
  the same take continues, with the gap spliced out and no word about it. If the `.ended` notification never
  arrives (Apple documents that it may not), or `setActive(true)` fails because the app is in the background, the
  take stays "Recording" until the person presses Stop, and what is kept is the half line before the call. In Run
  through the run then carries on from that broken take.
- Why it is wrong: a control that lies about its state. `shouldResume` is not read. There is no handling of
  `.began`, of `AVAudioSession.routeChangeNotification` (headphones pulled out mid-take puts the device voice on
  the speaker with no echo cancelling, caught only afterwards as a "Re-take" flag), or of
  `mediaServicesWereResetNotification`.
- Proposed fix: on `.began`, end the open capture, discard that take (or keep it flagged), stop a run, and put the
  session in a new `interrupted` phase that the dock shows as one line ("Interrupted. Record this line again.")
  with `Record`. On `.ended` reactivate but do not resume a take. On a route change away from headphones while
  `echoCancelled == false`, do the same and return to the headphones gate. Recreate the engine on a media services
  reset.
- Confidence: suspect for the exact on-device sequence; certain that `.began` and route changes are unhandled.

### A7 [major] Nothing tells a performer their part is finished, and "Done With This Part" is three steps away
- Surface: iPhone, closed Duo, narrow windows. Personas T, S, I.
- Where: `apple/Shared/ScriptReader.swift:1028-1054` (the `Studio` button), `apple/Shared/StudioViews.swift:744-753`
  (the button, at the foot of the sheet under Takes and Cast), `apple/Core/Plays/StudioCore.swift:197-206` (Keep on
  the last line changes nothing).
- What a new user experiences: after the last line's Keep the dock looks the same as before: "Line 44 of 44",
  `Record`. To finish they must notice a button named `Studio` with a sliders icon in the bottom bar, open it,
  scroll past the takes and the cast list, and find `Done With This Part`. Most will press Close (the X). The part
  then stays "recording", and the next person's `Take part` is refused (A8).
- Why it is wrong: the step that hands the device to the next performer is the least visible control in the flow.
  PLAYS-DESIGN §2.9 rule 6 puts "the rest in a sheet", which is the problem at exactly this moment: the rule should
  make the finish an exception.
- Proposed fix: when `model.missing == 0` (or a non-speaking part holds a take), the dock's transport row is
  replaced by one primary button `Done With This Part` (ink) beside a smaller `Record Again`, and the status row
  reads "44 of 44". Also offer it when Close is pressed with every line kept ("Done With This Part" / "Not Yet").
  Keep the sheet's copy.
- Confidence: certain.

### A8 [major] "Take part" asks for a name and then refuses, with the refusal below the fold
- Surface: iPhone, iPad, Mac cast sheet.
- Where: `apple/Shared/PlaysScreens.swift:630-636` (`Take part` is enabled whatever else records), `564-568`,
  `587-591`, `524-526` (the refusal is the parts section's footer), `Relay.take` in
  `apple/Core/Plays/Relay.swift:42-44`.
- What a new user experiences: student 2 taps `Take part` on Nurse, types her name, taps `Take Part`. The alert
  closes and nothing happens. The words "Romeo is still recording." are under the last part card, off screen on a
  phone for any play with more than about four parts.
- Why it is wrong: an action that appears to do nothing; the page already disables `Open part` in the same
  situation (`:640`) but not `Take part`.
- Proposed fix: while `Relay.current` is non-nil, replace `Take part` on every open card with the fact on the
  recording part's own card ("Romeo · 3 of 44" plus `Record` and `Done With This Part`, enabled when no line is
  missing, so it can be finished from the cast sheet too). If a refusal can still occur, show it on the card that
  was tapped.
- Confidence: certain for the logic; suspect for exactly how far off screen.

### A9 [major] A first recording starts in Run through, the hardest of the three modes
- Surface: iPhone, iPad, Mac.
- Where: `apple/Core/Plays/RecordingSession.swift:39-42` (`remembered` falls back to `.run`);
  `apple/Shared/StudioViews.swift:649-654` (the control is titled `From Here`).
- What a new user experiences: `Try a Line` promises one line. After room tone the dock shows three unexplained
  words (`Run through`, `Line by line`, `Step`) with the first selected and a red button captioned "From Here".
  Pressing it plays the play in device voices, opens the microphone by itself on each of their lines, closes it by
  itself after a second of silence, and keeps going through the whole part until they find `Pause`. A hesitation
  mid-line ends the take; a noisy classroom may never end it.
- Why it is wrong: the mode with a review (`Step`: `Again`, `With Cue`, `Keep`) is the one that teaches what a
  take is. Voice Memos, GarageBand, Anchor and Soundtrap all start with press, speak, stop, hear it back.
- Proposed fix: default to `.step` until the person has kept a first take (then remember their choice). Title the
  control `Record` in every mode and let Run through's caption be the fact ("From line 3"). For `Try a Line`, force
  Step for that session and stop after the one line.
- Confidence: certain for the default; the owner ruled the three modes, not which is first, so this is a proposal
  inside the rule.

### A10 [major] In Line by line, a finished take changes almost nothing on screen and the next press records over the same line
- Surface: iPhone, iPad, Mac.
- Where: `apple/Core/Plays/RecordingSession.swift:239-243` (phase returns to idle), `StudioCore.swift:182-186`
  (`primary` records `current` again); `apple/Shared/StudioViews.swift:503-531`.
- What a new user experiences: speaks the line, the microphone closes, the only change is a small chip going from
  "No take" to "Take 1 of 1". They press `Record` for the next line and record line 1 again. Nothing plays the
  take back unless they open the sheet.
- Why it is wrong: it follows PLAYS-DESIGN §2.9 rule 5 ("after the take the line stays current, ready to record
  again"), so the rule is the problem: the mode's name promises progress through the lines.
- Proposed fix: after a Line by line take, move to my next line (as Keep does in Step) and leave `Again` in the
  status row for the line just taken, which the row already supports in Run through (`:509-516`). Change the rule
  first.
- Confidence: certain.

### A11 [major] The age answer is kept per device, for good
- Surface: iPhone, iPad, Mac. Persona T on shared iPads.
- Where: `apple/Core/Plays/AgeGate.swift:5-19`; `apple/Shared/ClassPrivacyViews.swift:175-192`, `247-249`.
- What a new user experiences: one 12-year-old answers the year question on iPad 7. From then on everyone who uses
  that iPad, the teacher included, gets "Sharing is for 13 and over. Your teacher can add you to a class." on
  `Share`, `Invite`, `Publish` and `Take Part`, with no way to answer again. The reverse also holds: one 15-year-old
  answers and every younger student after them passes without being asked.
- Why it is wrong: the answer belongs to a person; the storage is the device (`ed.over13` in `UserDefaults`), and
  nothing clears it on sign-out.
- Proposed fix: key the stored answer to the signed-in account id (asked once per account on that device) and
  clear it at sign-out; signed out, ask each time the gated act is attempted, keeping nothing. On a class device
  (Redesign 3) the gated acts are absent and the question never shows.
- Confidence: certain.

### A12 [major] Making a class shows nothing; the class door is absent when signed out
- Surface: iPhone, iPad, Mac. Persona T.
- Where: `apple/Shared/RecordScreen.swift:105-113` (section only when `account.isSignedIn`);
  `apple/Shared/SharedPlaysViews.swift:556-607` (`Make` closes the sheet; `ClassDoors` lists no class);
  `apple/Shared/ListScreens.swift` Library `making` (the only list of classes).
- What a new user experiences: a teacher opens Record on first launch and sees nothing about classes at all, and no
  sentence that says an account is needed. After signing in (from Library) they find `Make a Class` at the very
  bottom of Record under roughly 650 play tiles, fill in the name, tap `Make`, and the sheet closes onto the same
  page. The class exists only in Library > Making > Classes.
- Why it is wrong: `universal-feature-states`: a capability behind sign-in is shown unavailable with its reason,
  "never a silently missing button". And an action that saves something that appears nowhere in view.
- Proposed fix: show `Classes` on Record signed out, with `Make a Class` leading to the sign-in ask at that moment
  ("A class needs an account.") as Share does. After `Make`, push the new class's page. List the teacher's
  classes in Record's `Classes` section above the doors, and move the section above `Plays` when a class exists.
- Confidence: certain.

### A13 [major] A play cannot be cast for a class until a reading has been started
- Surface: iPhone, iPad, Mac. Persona T.
- Where: `apple/Shared/ReadViews.swift:342-344`, `355-369` (the `Casting` link exists only under a production in
  `progress.productions`), `528-548` (the production is made only inside `start`, which also opens a room and
  pushes into it).
- What a new user experiences: the class page offers `Seats` and `Start a Reading`. There is no way to choose the
  play and hand out parts before class. Pressing `Start a Reading` opens a flat A to Z list of every play (no
  voices, length or form facets, though Record has them), and choosing one drops the teacher into a live room with
  nobody cast. To cast they must leave the room, go back to the class page, find the new section and open
  `Casting`.
- Why it is wrong: the order a teacher works in is names, play, casting, then reading. The page only allows names,
  reading, then casting.
- Proposed fix: replace `Start a Reading` with `Choose a Play` (the Record finder with its facets, in pick mode),
  which makes the class production and opens `Casting`. Each play's section then carries `Casting`,
  `Start a Reading` and `Record` (a room opened in Record mode) as its three actions.
- Confidence: certain.

### A14 [major] Joining a class reading asks for a name it throws away, then for a second code
- Surface: iPhone, iPad, Mac. Persona S.
- Where: `apple/Shared/ReadViews.swift:103-144` (the join form always shows `Your name`; a class room answers
  `seat_required` and the form is replaced by the seat picker), `146-173`, `318-325` (the class code is hidden
  behind `Show Code` on the teacher's page).
- What a new user experiences: opens the room link, types their name, presses `Join`, and the form is replaced by
  `Class code` and `Show Names`. The name they typed is gone. They now need a different, eight-character code that
  is not on the projector. After `Show Names` they pick from a list; the name typed earlier was never used.
- Why it is wrong: PLAYS-DESIGN §12.10 item 3 accepts that a room code does not say which class it is, but the app
  already knows the room is a class room after one request; asking for a name first is a wasted step that reads as
  a failure. A name already taken shows a second nested button (`Move Here`) inside the row's own button
  (`:159-166`), so one tap may fire both (suspect).
- Proposed fix: ask the Worker for the room's kind before drawing the form (`gone(code:)` is already called there
  and could return it); for a class room show the class code field and names at once and never the name field.
  Put the class code on the shared screen's foot beside the reading code when the room is a class room, or let the
  teacher's `Start a Reading` produce one link that carries both. Make a taken name a row with a single
  `Move Here` action.
- Confidence: certain for the two-step form; suspect for the nested button.

### A15 [major] The Invitation's "Play" on a part does nothing, and its "Listen through" is all device voice
- Surface: iPhone, iPad, Mac. Persona I's friends.
- Where: `apple/Shared/InviteScreen.swift:163-176` (the `Play` button is offered when the invitation lists take
  ids), `216-250` (`cached()` reads a folder nothing writes to; the fetch was removed, per the comment at
  `:235-236`; the per-part plan keeps only `.take` entries, so it is empty).
- What a new user experiences: a friend opens the link and sees "Mercutio · Dana · Recorded" with `Play`. Tapping
  it does nothing. `Listen through` plays the whole play in synthetic voices, including the parts marked Recorded.
- Why it is wrong: a control that lies. The owner's ruling quoted at the top of the file ("they should be able to
  see everything") and PLAYS-DESIGN line 30 ("playable takes") describe what this page no longer does since
  Decision 082 stopped the Worker serving takes.
- Proposed fix: remove `Play` from parts on the Invitation; rename the page's listen to what it is (`Hear the Cast`,
  the reader's name for a device-voice reading) and drop the "Recorded" parts' implication of audio; or, if the
  owner wants playable takes for invitees, that needs a decision about pass-through to a signed-out reader. Update
  the doc line either way.
- Confidence: certain.

### A16 [major] Completion is silent: nothing marks the moment the play can be mixed, and "Finished" needs an uninterrupted full listen
- Surface: iPhone, iPad, Mac.
- Where: `apple/Shared/PlaysScreens.swift:839-896` (complete: the caption disappears and `Export` appears beside
  `Listen through`); `apple/Core/Plays/Production.swift` `isFinished` (`listenedThrough && mixedFrom ==
  chosenFingerprint`); `apple/Shared/PlaysScreens.swift:884-887` and `apple/Core/Plays/MixPlayback.swift:96`
  (a seek forward of more than a second sets `skipped`, and a skipped listen never counts).
- What a new user experiences: the last line is recorded. The cast sheet looks almost the same: the muted caption
  "1 line still needs a voice." is gone and a second button appeared. Pressing `Listen through` now shows a bare
  spinner with no words while the mix renders. The row in Yours still reads "44 of 44 lines recorded", not
  Finished, until someone plays the whole mix to its last second without leaving the page (`onDisappear` stops it)
  and without scrubbing (there is no scrubber until it is finished). A teacher with 5 minutes left in the period
  cannot get a 20-minute play to "Finished".
- Why it is wrong: "how a person knows the drama is finished and where it is" has no answer on screen. Requiring a
  full listen before the word Finished is a reasonable craft rule (hear it before you call it done), but it is
  invisible, so it reads as a bug.
- Proposed fix: when `Relay.isComplete` becomes true, change the cast sheet's head: kicker "Ear drama · Ready to
  mix", primary `Listen to the Mix`, with `Export` and `Share`. Show mixing as a determinate bar with the word
  "Mixing". State the rule once as a fact where it applies ("Finished after one full listen"). Keep the mix
  playing when the page is left (hand it to the mini player) so a listen can complete. In Yours, show "Ready" for
  a complete, unheard production.
- Confidence: certain.

### A17 [major] Takes reach the teacher only while the class page itself is open in front, but the student is told "in Ear Drama"
- Surface: iPhone, iPad, Mac. Personas T and S.
- Where: `apple/Shared/ReadViews.swift:383-384`, `444-457` (`ClassInbox` lives in `ClassPageScreen` state; released
  on disappear; paused when not active); `apple/Core/Plays/RelayAcrossTime.swift:470` (gives up after 30 idle
  minutes), `22-29` ("On this device · sends when Ms. Ortiz is in Ear Drama").
- What a new user experiences: the teacher is in Ear Drama, on Record or inside the casting board or a reading.
  Students' rows say "sends when Ms. Ortiz is in Ear Drama" and never change. Nothing on the teacher's side says
  that this one page must stay open, that it is receiving now, or how many takes are waiting on students' devices.
  After 30 quiet minutes the page shows a lone `Keep receiving takes` button with no reason.
- Why it is wrong: the fact on the student's screen is not true as written, and the teacher has no instrument for
  the one job the persona needs: seeing who has recorded and gathering it.
- Proposed fix: hold the pickups for the teacher's classes at app level while the app is in front (one `ClassInbox`
  owned by `PlaysLibrary`, as `RelayHub` is), not per page. On the class page show one status row at the top:
  "Receiving" / "Not receiving" with the `Keep receiving takes` button inside it, and per seat "k of n · m on
  their device" (the Worker already answers the seat's probe). If the pickup must stay page-scoped for quota
  reasons, change the student's words to the truth ("sends when Ms. Ortiz opens the class").
- Confidence: certain for the scoping; the quota trade-off is the owner's.

### A18 [major] Apple TV: play tiles take focus and open nothing, and no screen says where plays are made
- Surface: Apple TV.
- Where: `apple/tvOS/PlaysBrowse_tvOS.swift:60-78` ("It lifts under focus and opens nothing yet");
  `apple/Core/Store/AppStore.swift` (a `record` door is sent to Home on tvOS).
- What a new user experiences: a shelf of plays that lift like every other tile; pressing select does nothing.
  Nowhere does the TV say that a play is read or recorded on an iPhone, iPad or Mac, or offer `Show a Reading`
  from the play.
- Why it is wrong: AGENTS.md, Cross-platform feature parity: "a capability a device can never have is `n/a` with
  the reason, and one it lacks for now gets a sentence on screen." A focusable control with no action is a control
  that lies.
- Proposed fix: until the reader reaches the TV, select opens a small Detail: the head board, the parts, and one
  line "Read and record on iPhone, iPad or Mac." with `Show a Reading` (the pairing screen) as its action.
- Confidence: certain.

### A19 [major] The microphone gate cannot be retried, and a restricted microphone is told to open Settings
- Surface: iPhone, iPad, Mac.
- Where: `apple/Shared/StudioViews.swift:92-98`, `421-423` (denied state has only `Open Settings`; nothing sets
  `gate` back to `.ready` except another `begin`, which this state has no button for);
  `apple/Shared/ReadRoomReader.swift:241-244` ("Allow the microphone." with no button at all).
- What a new user experiences: on a Mac, after allowing the microphone in System Settings and returning, the dock
  still says "Ear Drama needs the microphone to record your part." with `Open Settings`; the only way on is to
  close the Studio window and open it again. On a school iPad where the microphone is restricted by management or
  Screen Time, `Open Settings` leads to a page with no switch to flip. In a reading room the denial is five words
  and no way to act on them.
- Why it is wrong: `requestRecordPermission()` returning false is treated as one state; `AVAudioApplication.shared
  .recordPermission` distinguishes denied from undetermined, and a restricted device needs a different sentence.
- Proposed fix: on `scenePhase == .active`, re-read the permission and return the gate to `.ready` when granted;
  add `Check Again` beside `Open Settings`. When Settings cannot help (denied and the app's Settings page has no
  microphone row, or the Mac reports restricted), say "The microphone is turned off for this device." Use the same
  gate view in the room's record row.
- Confidence: certain for the missing retry; suspect for how a managed iPad reports.

### A20 [major] "Plug in headphones." is drawn as an error, and its two buttons do not fit a phone
- Surface: iPhone (375 pt and narrower), large type everywhere.
- Where: `apple/Shared/StudioViews.swift:424-433`; `apple/Shared/PlaysGrammar.swift:29-34` (every `.play` button is
  one line, 16 pt side padding, no scale factor).
- What a new user experiences: the first thing after allowing the microphone is a sentence in the error color,
  though nothing went wrong, with `Check Again` and `Record Without Headphones` side by side. At body size those
  two labels need about 380 pt with padding against 343 available, so the second truncates ("Record Without
  Headph…"); at larger text sizes both do. In a classroom nobody has headphones, so every student meets this.
  The earlier "Headphones on" caption under `Start Recording` did not say they were required.
- Why it is wrong: red and the error color are reserved for errors and recording; this is a choice. Text clips at
  375 pt.
- Proposed fix: one screen, not two: under `Start Recording` put the route as a fact ("Speaker" / "Headphones")
  and, on the speaker, a second button of equal weight `Record Without Headphones`; stack the buttons vertically
  at compact width; draw the sentence in the muted color. In a class or room production skip the gate and use
  echo cancelling directly.
- Confidence: suspect for the exact truncation; certain for the color and the layout being one horizontal row.

### A21 [major] One swipe removes a student's seat, with no confirmation and no way to do it on a Mac without a trackpad swipe
- Surface: iPhone, iPad, Mac class page. Persona T.
- Where: `apple/Shared/ReadViews.swift:334-337`.
- What a new user experiences: swiping a name shows `Remove` (red) and `Release`. `Remove` deletes the seat at once.
  A full swipe triggers it without a second tap. `Release`, the fix for "I picked the wrong name", exists only as a
  swipe action, so a teacher who does not think to swipe never finds it; a Mac with a mouse has no path to either.
- Why it is wrong: destructive action without confirm or undo; an undiscoverable only-path for a routine fix.
- Proposed fix: `.swipeActions(allowsFullSwipe: false)`, a confirmation on `Remove` ("Remove Ann from the class?"),
  and the same two verbs in a context menu and as a trailing `Menu` on each row.
- Confidence: certain.

### A22 [major] Takes are deleted without confirmation in three places
- Surface: iPhone, iPad, Mac.
- Where: `apple/Shared/PlaysScreens.swift:533-539` (`Discard Unused Takes` on the cast sheet deletes every unchosen
  take of the whole production at once); `apple/Shared/StudioViews.swift:889-905` (the trash button, the context
  menu and the swipe each delete a take immediately); `apple/Shared/StudioViews.swift:595` (`Discard the Run`
  deletes every take the run made).
- What a new user experiences: a child presses `Discard the Run` after a ten-minute run to see what it does, and the
  run is gone. The studio's own `Delete Unused Takes` does ask (`:734-742`), so the app is inconsistent with
  itself.
- Why it is wrong: destructive actions without confirm or undo; two visual and behavioral forms of the same verb.
- Proposed fix: a confirmation on `Discard the Run` naming the count ("Discard 12 takes?") and on the cast sheet's
  button; for a single take, an Undo bar like the reader's `MarkUndoBar` (the file can be held until the bar
  times out).
- Confidence: certain.

### A23 [major] Closing the reader during a take throws the take away without a word
- Surface: iPhone, iPad (Close), Mac (closing the Studio window).
- Where: `apple/Shared/ScriptReader.swift:692`, `962-964`; `apple/Core/Plays/RecordingSession.swift:464-471`, `186`
  (`guard !ended … else { return nil }`).
- What a new user experiences: the X is in the top corner the whole time the microphone is open. Tapping it ends
  the session; the line being spoken is dropped; a run in progress stops with its earlier takes kept but never
  reviewed. Because the production's part stays "recording", coming back requires knowing to press `Record` on
  the cast sheet rather than `Take part`.
- Why it is wrong: a close that loses work silently.
- Proposed fix: while `session.isBusy` or a run is on, Close first stops the take (keeping it, as `Pause` does) and
  shows the review; `interactiveDismissDisabled` is not needed for a cover, but the Mac window should do the same
  in `onDisappear` by finishing the capture before `ended` is set.
- Confidence: certain.

### A24 [major] The studio lost the recorder's rehearsal aids and the device voice's speed
- Surface: iPhone, iPad, Mac.
- Where: `apple/Shared/RecordingScreen.swift:859-899` (`Run-up`, `Hear it read`, `Device voice speed` exist only in
  the old recorder); `apple/Core/Plays/RecordingSession.swift:69-70`, `428-436` (`standInRate`, `hearItRead` have no
  caller in `apple/Shared/StudioViews.swift`).
- What a new user experiences: a younger or slower reader cannot slow the cue voice or hear their own line read
  first. PLAYS-DESIGN §7 promises "The stand-in's speed, adjustable".
- Why it is wrong: an accessibility aid that was shipped and is now unreachable; the engine still carries it.
- Proposed fix: add `Hear My Line` and the speed menu to the studio sheet/pane's current-line section, and the
  speed to the reader's Voices sheet so Hear the Cast uses it too.
- Confidence: certain.

### A25 [major] `RecordingScreen` and `RecorderView` are dead, and the Mac's Recording menu still carries their commands
- Surface: all (code), Mac (menu).
- Where: `apple/Shared/RecordingScreen.swift` (1,065 lines; `RecordingScreen` has no caller, `RecorderView` only
  `apple/Tests/Render/PlaysRenderTests.swift:147`); `apple/macOS/ContentView_macOS.swift:369-408` (`legacy` items
  bound to `\.recordingControls`, which only the dead screen sets); `apple/macOS/ContentView_macOS.swift:326-329`
  (comment describes the old layout).
- What a new user experiences: on a Mac with no studio window focused, the `Recording` menu lists `Record`, `Keep`,
  `Again`, `Previous Line` (Up), `Next Line` (Down), `Run-Up` (Shift-Command-R), all permanently disabled, and
  different from the commands and keys that appear once a studio is focused (`J`, `K`, no Run-Up). The render
  tests still photograph a recorder nobody can reach.
- Why it is wrong: two definitions of the recording commands; tests that verify an unreachable surface give false
  assurance about the recording UI.
- Proposed fix: delete `RecordingScreen`, `RecorderView`, `RecordingControls` and the `legacy` menu branch; show
  the studio's items disabled when no studio is focused; move the render tests to `StudioDock`/`StudioPanel`.
- Confidence: certain.

### A26 [major] One thing has several names across the flow
- Surface: all.
- Where and what:
  - Hearing the play: `Listen through` (`PlaysScreens.swift:855`, `InviteScreen.swift:111`), `Listen Through`
    (tvOS), `Listen Through From Here` (`StudioViews.swift:728`), `Listen From Here` (`:621`), `Hear the Cast`
    (`ScriptReader.swift:1087`), `Hear It` (`TodaysScene.swift:251`), `Read Along` (`AlongModel.swift:312`), `Play`
    (finished).
  - Starting to record: `Record This`, `Try a Line`, `Record` (cast card, reader mic, Your Parts), `Start
    Recording`, `From Here`, `Open the Studio`.
  - The thing being made: "Ear drama" (head board), "production" (`Delete Production`, "Production not found",
    "A second production needs an account.", the Mac window title), "play".
  - Casing: `Take part` (`PlaysScreens.swift:635`, `SharedPlaysViews.swift:322`) vs `Take Part` (alerts,
    Invitation); `Leave silent` vs "Left silent"; `Open part`; `Done with This Part`
    (`SharedPlaysViews.swift:308`) vs `Done With This Part`; `With cue` vs `With Cue`.
  - Deleting spare takes: `Discard Unused Takes` (cast sheet) vs `Delete Unused Takes` (studio).
  - The synthetic voice: "Device voice", `Voices`, `Better Voices`.
  - Class membership: `Seats` (teacher) vs `Show Names` (student); `Join a Class` (account) vs the seat picker.
  - `Open part` does not open anything: it sets a finished part back to "recording" (`Relay.reopen`).
- Why it is wrong: a first-timer cannot tell whether two labels are two features. "Production" appears first in a
  refusal, never having been introduced.
- Proposed fix: one table in PLAYS-DESIGN, then a sweep: "ear drama" for the thing made (never "production" on
  screen); `Listen` for stored takes, `Hear the Cast` for device voices; `Record` as the one recording verb;
  title case everywhere on Apple; `Record Again` in place of `Open part`; `Delete Unused Takes` in both places.
  A lint over string literals in `apple/Shared` for the retired forms, as `tools/test_us_english.py` does for
  spelling.
- Confidence: certain.

### A27 [major] A scene card looks like a tile but makes a production and opens its cast sheet
- Surface: iPhone, iPad, Mac: Record's "Scenes for N voices" rails, the scenes pages, a play's page.
- Where: `apple/Shared/PlayFind.swift:314-330`, `352-377` (the only statement of what a tap does is the VoiceOver
  hint "Records this scene").
- What a new user experiences: in a rail of things to browse, tapping a play tile opens its page; tapping a scene
  card beside it lands on a cast sheet for a production they did not ask to start. Signed out with one earlier
  recording, the same tap raises "A second production needs an account." A failure replaces the cast names inside
  the card with error text in the same style.
- Why it is wrong: two tap behaviors for one visual form; an action that creates something without a verb on
  screen.
- Proposed fix: a scene card opens the play's page scrolled to that scene (or a small scene page) carrying
  `Record This Scene` and `Read`; or give the card a visible `Record` button as the tile has its book button, and
  make the card body read the scene.
- Confidence: certain.

### A28 [major] The Better Voices sheet interrupts first launch and again at first read or record
- Surface: iPhone, iPad, Mac. Persona T most of all.
- Where: `apple/Shared/VoicesStep.swift:86-121`; `apple/iOS/ContentView_iOS.swift:55`;
  `apple/Shared/ScriptReader.swift:688`; `apple/Shared/PlaysScreens.swift:551`.
- What a new user experiences: one second into the first launch, before Home has been read, a sheet offers a
  download with the caption "Downloaded voices read the parts nobody has cast.", which uses a term (cast) the
  person has not met. Skipped, it returns the first time a reader or cast sheet opens: on 30 class iPads, that is
  30 sheets and potentially 30 large downloads on school Wi-Fi at the start of the period.
- Why it is wrong: this is the owner's ruling (Decision 090, round 3), so the rule stands for a personal device;
  for a class device the rule is the problem.
- Proposed fix: keep the launch offer as ruled; suppress the first-use repeat inside a room, a seat production or
  on a class device, and when the device is on a constrained or expensive network
  (`NWPath.isConstrained`/`isExpensive`). Caption as a fact a newcomer can parse: "Voices that read the other
  parts aloud."
- Confidence: certain for when it shows; the change needs the owner.

### A29 [minor] Inviting takes two different buttons both named "Invite", after an age question and a name alert
- Surface: iPhone, iPad, Mac. Persona I.
- Where: `apple/Shared/SharedPlaysViews.swift:256-281`, `36-43`, `56-60`.
- What a new user experiences: `Share` asks the birth year, then a name, then the page gains `Invite` (envelope).
  Tapping it appears to do nothing except change the icon to a share arrow and add "Works for 7 days."; a second
  tap opens the share sheet.
- Proposed fix: one `Invite` button that makes the link and presents the share sheet in the same press (prepare
  the link when the shared rows first draw, or use `ShareLink` with a `Transferable` that asks the Worker).
- Confidence: certain.

### A30 [minor] After taking a part from an invitation the person lands in the Library tab
- Surface: iPhone, iPad.
- Where: `apple/Shared/InviteScreen.swift:264-272` (`app.selectedTab = .library`), against
  `apple/iOS/ContentView_iOS.swift:37-45` (every other door to a production selects Record).
- What a new user experiences: the invitation was on Home; the cast sheet appears under Library; later they look
  for it under Record > Yours (where it also is). Back from the cast sheet lands on Library's Listening side.
- Proposed fix: select `.record` and push there, as `playDoor` and `productionDoor` do.
- Confidence: certain.

### A31 [minor] A read room has no way to hand its code or link to anyone from the app
- Surface: iPhone, iPad, Mac. Persona I, and T without a projector.
- Where: `apple/Shared/ReadRoomReader.swift:192` (the code is an inert `Text` inside the `Reading` menu); no
  `ShareLink` for a room anywhere in `apple/Shared`.
- What a new user experiences: `Read Together` opens a room. To bring anyone in, the leader must open the ellipsis
  menu, read six characters off a disabled menu row and say or type them elsewhere, and the receiver then has
  nowhere to type them (A2).
- Why it is wrong: the owner ruled Read Together for the same room plus SharePlay; even in one room a share sheet
  (AirDrop, Messages) is the native way to pass a link. No SharePlay activity for reading was found in
  `apple/Shared` (suspect: `apple/Core/ListenTogether` was not read).
- Proposed fix: a `ShareLink(item: https://eardrama.org/read/CODE)` titled `Invite` as the first item of the
  Reading menu and on the waiting state; show the code on the room bar while fewer than two people are here.
- Confidence: certain that no share exists; suspect about SharePlay.

### A32 [minor] The reader's Record door is an unlabeled-looking microphone that appears only after "I'm Playing" is set
- Surface: iPhone, iPad, Mac reader.
- Where: `apple/Shared/ScriptReader.swift:1063-1109` (icon-only `Record`, shown only when `model.part != nil`),
  `1056-1061` (`record` returns silently when `StudioOpen.resolve` fails).
- What a new user experiences: from `Read`, there is no visible way to record until they discover that the
  `I'm Playing` menu both highlights lines and unlocks a new icon. On a phone the bar is then five icon buttons and
  a page number. If the production cannot be made, the button does nothing.
- Proposed fix: always show `Record` (labelled, from regular width; icon with the label on a phone when it is the
  only action that fits), and when no part is chosen have it open the `I'm Playing` menu's choices as "Record
  which part?". Show a refusal line when `resolve` fails.
- Confidence: certain for the gating; suspect for crowding at 375 pt.

### A33 [minor] The reader's toolbar holds Close plus five or six icon buttons on a phone
- Surface: iPhone, 375 pt.
- Where: `apple/Shared/ScriptReader.swift:960-986`.
- What a new user experiences: Contents, Search, Text, Voices, Marks (and Ink on iPad) share the bar with the title
  and Close; the system either truncates the title to nothing or folds items into an overflow menu the app did not
  design. In the studio the same bar shows though Marks, Search and Contents are not what the performer needs.
- Proposed fix: at compact width keep Contents and one `More` menu (Search, Text, Voices, Marks); in a studio keep
  only Text and Voices.
- Confidence: suspect.

### A34 [minor] Record buttons come in four visual forms
- Surface: iPhone, iPad, Mac.
- Where: `apple/Shared/StudioViews.swift:412-418` (`.play(.record)` rectangle), `644-671` (52 pt red circle);
  `apple/Shared/ReadRoomReader.swift:234-239` (`.borderedProminent` tinted red);
  `apple/Shared/RelayViews.swift:112` (`.borderedProminent` in the accent, not red);
  `apple/Shared/PlaysScreens.swift:629` (`Record` in ink on the cast card).
- Why it is wrong: more than one visual form for the primary action; red means recording, and two of the five
  record doors are not red while one that only opens a page (`Start Recording` before room tone) is.
- Proposed fix: ink for "go to where you record" (cast card, Your Parts, Record This); red only for the control
  that opens the microphone (the round control and the room's `Start Recording`, drawn with the same style).
- Confidence: certain.

### A35 [minor] Literal font sizes and one-line buttons in the recording controls ignore Dynamic Type
- Surface: iPhone, iPad.
- Where: `apple/Shared/StudioViews.swift:658` (`.font(.system(size: 22, weight: .semibold))`);
  `apple/Shared/RecordingScreen.swift:841` (30, dead code); `apple/Shared/PlaysGrammar.swift:30-34` (`lineLimit(1)`,
  no `minimumScaleFactor`, fixed 16 pt padding) used by the three-across review row
  (`apple/Shared/StudioViews.swift:574-591`) and the gate.
- What a new user experiences: at the larger accessibility sizes `Again`, `With Cue`, `Keep` each get about 109 pt
  on a phone and truncate; the record glyph does not grow with the text around it.
- Proposed fix: `ViewThatFits` from a row to a stack for the review and gate rows; drop the icon before truncating
  the word; size the glyph with `@ScaledMetric`.
- Confidence: suspect for the exact breakpoints; certain for the literals.

### A36 [minor] VoiceOver: the takes chip is a disabled button on wide layouts, and "Recording" updates are not marked
- Surface: iPad, open Duo, Mac.
- Where: `apple/Shared/StudioViews.swift:517-529` (`.disabled(!compact)` turns the chip into a dimmed button that
  VoiceOver announces as unavailable, though it is being used as a label), `477-492` (the combined "Recording
  0:03" element changes every second without `.updatesFrequently`, which the room's row has at
  `apple/Shared/ReadRoomReader.swift:229`).
- Proposed fix: at wide widths draw the chip as text with `accessibilityLabel(StudioCore.spoken(state))`, not a
  disabled button; add `.accessibilityAddTraits(.updatesFrequently)` to the recording status and hide the seconds
  from the label.
- Confidence: certain.

### A37 [minor] "Recast All" sits with the destructive buttons and reshuffles every voice with one tap
- Surface: iPhone, iPad, Mac cast sheet.
- Where: `apple/Shared/PlaysScreens.swift:531-545`.
- What a new user experiences: under the parts, a group of `Delete Production`, `Discard Unused Takes`,
  `Recast All`. To a teacher "recast" reads as reassigning the students. It silently changes each part's device
  voice, including ones picked by hand, with no undo.
- Proposed fix: rename `Shuffle Voices`, move it to the Voices sheet only (where it already is,
  `apple/Shared/VoiceCastViews.swift:314`), and keep hand-picked voices.
- Confidence: certain for placement and name; suspect on whether hand picks are overwritten (`VoiceCast.recast`
  was not read).

### A38 [minor] A production started and left without a take loses the name typed for its part
- Surface: iPhone, iPad, Mac.
- Where: `apple/Shared/StudioViews.swift:193-201`; `apple/Core/Plays/StudioCore.swift:67-73`.
- What a new user experiences: `Record This`, `Take part`, types "Maya", looks at the studio, closes it to go find
  headphones. The production is not listed anywhere (rule 3a) and is removed; returning via `Record This` shows the
  parts open again.
- Why it is wrong: the rule (no empty rows in Yours) is right; its effect on a typed name is a small loss.
- Proposed fix: keep an empty production that has a taken part for the rest of the app run (or 24 hours), still
  unlisted, and reuse it from `Record This` with the part and name intact.
- Confidence: suspect (depends on when the store's load clears it).

### A39 [minor] Room tone is recorded for five seconds every time the studio opens
- Surface: iPhone, iPad, Mac.
- Where: `apple/Core/Plays/RecordingSession.swift:115-138` (each `begin` appends another file to `roomTone`).
- What a new user experiences: a student retaking one line waits through "Quiet, please. Recording the room. 5 4 3
  2 1" again. In a 45-minute period with a pass-the-iPad rhythm that is repeated dozens of times; files accumulate.
- Proposed fix: reuse a room tone captured in the last few minutes on the same route for the same production;
  offer `Skip` after the first.
- Confidence: certain.

### A40 [minor] Mac: recording spreads across three windows
- Surface: Mac.
- Where: `apple/Shared/PlaysScreens.swift:108-114`; `apple/macOS/ContentView_macOS.swift:330-365`;
  `apple/Shared/StudioViews.swift:919-936`.
- What a new user experiences: `Record This` opens a `Production` window; `Take part` opens a third window,
  `Studio`. The Production window's detail pane meanwhile shows the same part's lines with an `Open the Studio`
  button. `Done With This Part` closes the Studio window and returns to the Production window, which may be
  behind the main one.
- Proposed fix: make the Production window the studio: cast sheet in the sidebar, the reader with its inspector in
  the detail (the layout the comment at `ContentView_macOS.swift:326-329` already describes).
- Confidence: certain for the window count; the merged layout is a design proposal against macOS-DESIGN §4.7, to be
  settled in the doc first.

## Redesign proposals

### R1. One door in: "Join" on Record, for everyone, signed out
Fixes A2, A4, A12, A14, A31. Record's first row (above Yours) is a single field, "Code or link", with `Join`. It
accepts a reading code, a class code, an invitation link or a reading link and resolves them itself: a reading
code opens the room; a class code opens the names, then that class's page for a student (Your Parts, plus "Your
class is reading" + `Join` when a room is open); an invitation opens the Invitation. No account is asked for any of
these. The teacher's `Make a Class` sits beside it and asks for the account at that moment. The class code and the
reading code appear together on the shared screen for a class room. Library keeps its lists; the doors live in one
place.

### R2. The first take, taught by the controls themselves
Fixes A7, A8, A9, A10, A16, A23. No copy is added. A first-ever studio opens in Step, so the loop is press, speak,
stop, hear it, `Keep`. Line by line advances. When the last line is kept, the dock becomes `Done With This Part`.
The cast sheet then shows the next suggested part as its one primary action and the finished part as "Maya ·
recorded" with `Record Again`. When every line has a voice, the head board changes to "Ready to mix" with
`Listen to the Mix`, and Yours says "Ready", then "Finished". Each state has exactly one ink button.

### R3. A class device
Fixes A1, A3, A11, A17, A28, A39 for persona T. Entering a class code and picking a name puts the app in a class
state for that seat on that device (the seat key already lives in the Keychain or in memory). In it: no account
gate, no age question, no Better Voices repeat, echo cancelling without the headphones gate, the screen held
awake, and Record leads with "Ann · Period 3" and that seat's parts with `Record`. `Not Ann?` hands the device to
the next name. The teacher's class page becomes a hub with its sections in working order (Names, Play, Casting,
Read, Record, Review, Finished) and one receiving status. PLAYS-DESIGN §2.3 rule 3 and §12.12 item 8 are amended
first.

### R4. A recording engine that says what happened
Fixes A5, A6, A19, A20. `LiveAudio` gains explicit events (interrupted, route changed, services reset, permission
changed) and `RecordingSession` a phase for each; the dock draws one fact and one button per phase. The gate
becomes a single view shared by the studio and the room row: route as a fact, `Start Recording`,
`Record Without Headphones`, `Check Again`, `Open Settings`, stacked at compact width. A UI test with the stub
engine drives each phase.

### R5. One vocabulary, checked
Fixes A26, A34, A37. A two-column table in PLAYS-DESIGN (the word on screen, what it means), a sweep of
`apple/Shared`, and a string lint that fails on the retired forms. Red is the open microphone only; ink is every
"go record" door.

## Not covered

Read in full: `apple/iOS/ContentView_iOS.swift`, `apple/Shared/RecordScreen.swift`, `PlayFind.swift`,
`PlaysScreens.swift`, `RecordingScreen.swift`, `StudioViews.swift`, `ScriptReader.swift`, `SharedPlaysViews.swift`,
`InviteScreen.swift`, `RelayViews.swift`, `ReadViews.swift`, `ReadRoomReader.swift`, `VoicesStep.swift`;
`apple/Core/Plays/StudioCore.swift`, `RecordingSession.swift`, `LiveAudio.swift`, `Relay.swift`, `Production.swift`,
`RelayAcrossTime.swift`, `ReadScreenView.swift`, `SharedListen.swift`, `AgeGate.swift`;
`apple/tvOS/PlaysBrowse_tvOS.swift`.

Read in part only (targeted sections or greps): `apple/Shared/TodaysScene.swift` (lines 150 to 374),
`OwnScreens.swift` (lines 1 to 330), `ListScreens.swift` (route registry and Library's Making side),
`ClassPrivacyViews.swift` (the age question), `AccountScreen.swift` (`SignInButtons`), `HomeRows.swift`
(`MadeHereSection`), `AlongModel.swift` (`ReadAlongButton`), `PlaysGrammar.swift` (`PlayButtonStyle`),
`apple/macOS/ContentView_macOS.swift` (production window and Recording menu), `apple/App/EarDramaApp.swift`
(window list), `apple/Core/Store/AppStore.swift` (routes and the inbox), `SharedPlays.swift`, `PlayFiles.swift`,
`VoiceCastModel.swift`, `MixPlayback.swift`, `project.yml`, the Info.plist and entitlements.
`docs/PLAYS-DESIGN.md` and `docs/iOS-DESIGN.md` were searched for the rules quoted, not read end to end.

Not read: `apple/Shared/EarScreen.swift` (cast by ear), `OwnPartsScreen.swift`, `SoundStudioViews.swift`,
`SoundPass.swift`, `ReaderMarks.swift`, `ReaderInk.swift`, `VoiceCastViews.swift`, `VoicesViews.swift`,
`VoiceSettingsViews.swift`, `FinishedViews.swift`, `OwnShareViews.swift`, `ExportViews.swift`,
`ClassReviewViews.swift`, `LibraryPlaces.swift`, `PageParts.swift` (the part card's layout), `Grammar.swift`;
most of `apple/Core/Plays` (`ScriptPagination`, `OwnScript`, `OwnStore`, `SoundBoard`, `Mix*`, `Kokoro*`,
`VoiceCast`, `ReadSession`, `ReadRecord`, `ReadCore`, `PlaysShare`, `PlaysWorker`, `FindCore`, `EarCore`,
`EarModel`, `MarksCore`, `InkCore`, `ClassReview`); `apple/Core/ListenTogether` (so whether SharePlay carries a
reading is unknown); `apple/tvOS/ContentView_tvOS.swift`, `SharedPlaysScreen_tvOS.swift` beyond its labels,
`TenFoot_tvOS.swift`; `docs/macOS-DESIGN.md`, `docs/tvOS-DESIGN.md`.

So the following stages are not audited here and need their own pass: adding and correcting your own script past
the first screen, casting by ear, the sound board and the Sound part, marks and ink, the voice picker and Kokoro
download states, the mix renderer and export file, publishing to archive.org and the finished drama's page, the
adult (account) relay's receiving end, and everything on Apple TV beyond the play shelves and the pairing screen.

Nothing here was run. Layout claims at 375 pt and at large text sizes, the interruption sequence, the screen lock
and the nested seat button are marked suspect and need a device.
