# Web: the "make an ear drama" flow, first-time teacher (T), student (S), adult with remote friends (I)

Read-only source audit, 2026-12-18. Nothing was run. "certain" follows from the code; "suspect" needs a browser or the Worker to confirm.
Paths are under `/Users/bhwilkoff/Documents/GitHub/Ear-Drama/`.

## Flow map

| # | Screen / sheet | On-screen title | Buttons and controls, as shown | Drawn by |
|---|---|---|---|---|
| 1 | Tab bar / sidebar | (none) | Home, Search, Record, Library | `index.html:39-53, 246-259` |
| 2 | Home, record block | "Record a play" > kicker "Today's scene" | Try a line, Hear it / Stop, Read; "Open parts" list rows | `js/app.js:924-1016`, `js/plays-ui.js:254-284` |
| 3 | Record | "Record" | Add a script (head); sections "Yours", "Your scripts", Today's scene card (Try a line, Hear it, Read), "Plays" (search "Titles, authors, characters, lines"; facet selects Voices, Length, Form, Era; Sort: Fewest voices / Shortest / A to Z; Filters), rails with "All", play tiles with a Read corner icon, scene cards (Record ...), "Classes" (Class name, Under 13, Make a class; Class code, Your name, Join a class), "Made here" (All) | `js/app.js:1216-1357`, `js/plays-ui.js:153-202, 1234-1275` |
| 4 | Filters sheet | "Filters" | chips per facet, Show N plays, Clear filters, Close | `js/app.js:1303-1328` |
| 5 | A play's page | play title (head board; kicker "Stage play" / "Radio play" / "Your script") | Record this, Read, Read together; "Parts" cards; rails "Scenes for two voices", "Same voices and length", "More by ..." | `js/plays-ui.js:468-532` |
| 6 | Better voices sheet (first script opened) | "Better voices" | (Kokoro download control), Not now / Done | `js/voices-step.js:99-124` |
| 7 | Cast sheet, local production | production title (kicker "Ear drama") | Listen through / Stop, Read along, Export (when complete), "Recording as" field, per part: Take part, Leave silent, Record, Open part, voice chip; Share (+ "Your name" field); Recast all, Discard unused takes, Delete production | `js/plays-ui.js:551-675, 715-745, 1282-1400` |
| 8 | Cast sheet, shared production | h1 = title only, no head board | per part: Record, Release, Take part, Leave silent, Open part; Upload N takes, Done with this part; list "Your takes"; Listen through; Publish / "I agree to publish my recording under CC0." / Not now / Publish again; "Lines" (Replace, Remove); "People" (Invite, Share link, Report, Block); Keep receiving takes; Delete production, Delete for everyone | `js/plays-ui.js:844-1230` |
| 9 | Invitation | play title (kicker "Ear drama · in progress") | "Recording as" (signed in only), Take part, Open | `js/plays-ui.js:1699-1799` |
| 10 | Age question | "What year were you born?" | Year select, Continue, Cancel; refusal: OK | `js/age-gate.js:26-66` |
| 11 | Sign in sheet | "Sign in" | Sign in with Apple, Google button, Close | `js/account.js:195-208` |
| 12 | Reader | script title + act/scene | Close, Contents, Search, Text, Voices, Marks; "I'm playing..." select, Hear the cast / Read along, Record, Next line, Hide my lines; transport: Previous line, Play/Pause, Next line, Speed, Stop; Back to the line | `js/reader.js:855-945` |
| 13 | Studio in the reader | (dock) | gate: "Headphones on", "My headphones are on", Start recording; "Quiet, please. Recording the room." 5..1; mode Run through / Line by line / Step; Record / From here / Stop / Cancel / Pause (round, icon only), Previous line, Next line, Listen from here; Again, With cue, Keep, Discard the run, Keep N takes; Studio (icon) | `js/studio.js:204-356` |
| 14 | Studio panel / sheet | "Studio" | Take N radio, Play take, With cue, Delete take, Record again / Record, Cast list, Listen through from here, Delete unused takes, Done with this part | `js/studio.js:373-476` |
| 15 | Sound studio | panel "Sound"; sheet "Sounds" | Record this cue (round), Previous cue, Next cue, Listen from here, Sounds (icon); Done, Leave silent / Left silent, Remove, placement radios, Until, Start -/+, "Level and fades", Hear it in place, Search sounds, category chips + "Mine", Download / Try again, Add / In cue, Record a sound, Bring a file, Record it, Done with this part; context menu "Add a sound here" | `js/sound-studio.js:240-767` |
| 16 | Read together, join page | "Read together" | code (3+3), "Your name" field, Join; class: Class code, Next, name buttons, Move here; Your parts | `js/read-ui.js:116-222` |
| 17 | Read room bar on the reader | (region "Reading together") | Skip, Parts, "N here", Back, Again, Next, "Reading" disclosure: Mode Table read / Rehearse / Record, Record every line here, Lock joining, Read open parts, Open the screen, Code on the TV + Add a screen, End the reading; Start recording, Stop, Takes; Close | `js/read-ui.js:257-443` |
| 18 | Takes sheet (room receiver) | "Takes" | Done, Play, Again, Approve, Send, Listen through / Stop, Export, Publish under my name (+ 3 checkboxes) | `js/read-ui.js:467-589` |
| 19 | Shared screen | (none) | Full screen; pairing page "Show a reading" | `js/read-ui.js:671-767` |
| 20 | Your parts (seat) | "Your parts" | Class code, Next, name buttons; per part: Record; Try again | `js/parts-ui.js:38-193` |
| 21 | Class page (teacher) | class name | Show code (sheet: Done); "School approval" (Record); "Now": Play select, Mode Table read / Rehearse, Start a reading; "N takes to review"; "Seats": Release, Remove, Names textarea, Add; "Plays": Cast, Pick a play, Make, Try again; Keep receiving takes; "Review": Play, Approve, Again, note; "Class": Change date, Export class, Delete class | `js/class-ui.js:83-409` |
| 22 | Casting board | play title | seat chips (drag), Fill evenly, Clear, Save, per part seat select, Split by scene (sheet: Done, Cancel) | `js/class-ui.js:413-515` |
| 23 | Add a script | "Add a script" | Close, Next, Title, Script, Paste, Open a file | `js/own-ui.js:105-218` |
| 24 | Parts page (own script) | script title (button) | Back, Undo, Done, Next ("N lines have no part"), part chips, "+ Part", per line: Direction, More; line sheet: Split here, Join to line above, Edit words, Leave out, More, All parts / New part, Give; part sheet: Rename, Join to, Not a part, Leave out; title sheet: Save, Delete | `js/own-ui.js:291-740` |
| 25 | Own script's play page foot | (section) | Cast by ear, Edit / Edit a copy, Save as text, Delete | `js/own-ui.js:789-828` |
| 26 | Finished drama | title (kicker "Ear drama · Stage play") | Play / Stop, Read along, Share, "Cast", View on archive.org | `js/plays-ui.js:1632-1696` |
| 27 | Library > Making | "Library" | Listening / Making; "Waiting on you" > Your parts; "Productions"; Marks; "Classes"; empty: Record a play | `js/app.js:2806-2850` |

Names for one thing that differ across these screens: "production" (Delete production, "A second production needs an account.") vs "ear drama" (Yours empty state "No ear dramas yet.", headings) vs "play" (Record a play, "Plays" on the class page); "reading" (Start a reading, End the reading) vs "Read together" vs "room" (code errors); "Listen through" vs "Play" (same button once finished) vs "Hear the cast" vs "Hear it" vs "Listen from here"; "Device voice" vs "Voices" vs "Kokoro voices"; "Discard unused takes" (cast sheet) vs "Delete unused takes" (studio); "Leave silent"/"Left silent" vs "Leave out"; "director" vs "leader" vs "teacher"; "seat" (teacher: "Seats") vs "name" (student: "Names").

## Findings

### W01 [blocker] A reading's code can be typed nowhere, and the screen that shows it does not say where to go
- Surface: Record; Read together join page; shared screen.
- Where: `js/app.js:1330-1357` (Record draws no code field); `js/read-ui.js:91-110` (the join page is reached only by `?read-room=CODE` / `/read/CODE`); `js/read-ui.js:681-707` (the screen draws the code and "N here", no address).
- Experience: T projects the screen; it shows "ABC 123". S opens eardrama.org and finds no place for it: Record has no join field, Home has none, Library has none. The only path is hand-typing `eardrama.org/read/ABC123`, which nothing on screen states.
- Why wrong: PLAYS-DESIGN §12.1 rule 2: "Joining: a six-character code ... or, for a seat, the class's own 'Your class is reading' with Join." The code exists; no screen accepts it and "Your class is reading" is not built on the web (no occurrence in `js/`). Listen Together has exactly this field (`js/together-ui.js:110`).
- Fix: one "Join" entry on Record's head beside "Add a script" (a code field that accepts a 6-character reading code or an 8-character class code and routes by length); the shared screen and the pairing page print `eardrama.org/read` above the code and a QR of the room link.
- Confidence: certain.

### W02 [blocker] The person who opens a reading never sees its code or a way to share it
- Surface: Read together, leader.
- Where: `js/read-ui.js:55-65` (`start` navigates to `?read-room=CODE`), `:105-108` (a resumed session goes straight to `follow`, skipping `joinPage`, the only place `codeBlock` is drawn, `:152`), `:257-275` (the room bar holds no code), `:327-337` (the Reading menu has "Open the screen" and "Add a screen", no code, no link).
- Experience: I presses Read together to read with three friends elsewhere. The reader opens with "1 here". There is no code, no Copy link, no Share. The only ways out are noticing the address bar or opening "Open the screen" in a new tab and reading the corner.
- Why wrong: the flow's whole purpose is other people joining; `shareTarget` and the invite's "Share link" pattern already exist (`js/plays-ui.js:1219-1222`).
- Fix: the room bar's "N here" opens a People sheet for everyone, headed by the code (3+3, large), a QR, and "Share link" (`shareTarget` with `/read/CODE`); show that sheet once automatically when the leader opens a room alone.
- Confidence: certain.

### W03 [blocker] Takes that reach the class page live only in that tab; the sender marks them Sent and never sends again
- Surface: Class page "Review"; student's "Your parts".
- Where: `js/class-ui.js:17-18, 55-62` (`heard` is a Map in memory; `onTake` stores bytes there and nowhere else), `:390-397` (after a reload the row says "On another device"); `js/relay-watch.js:62, 69` (`share.sent` excludes the take from every later send); compare `js/plays-ui.js:1080-1086` (the cast sheet's pickup writes arrivals into the local production with `bringHome`).
- Experience: T leaves the class page open, as the page invites, while students record at home. Each student sees "Sent". T closes the laptop. Next day Review lists every take as "On another device" with Approve and Again still live; none can be played, and none is in any production on T's device, so Listen through reads those lines in the device voice and Export is refused.
- Why wrong: an action that saves something that then appears nowhere; the two pickups for the same production behave differently and only one keeps what it receives.
- Fix: the class page's pickup imports each arrival into the teacher's local production for that class play (`PlaysShare.localFor` + `bringHome`), exactly as the cast sheet does, and plays from the store; Approve/Again are disabled for a take this device does not hold.
- Confidence: certain for the client (in-memory only, never re-sent); suspect on whether the Worker can redeliver (the comments say nothing is kept at rest).

### W04 [blocker] An invitation with one part being recorded offers nothing and says nothing
- Surface: Invitation; shared cast sheet.
- Where: `js/plays-ui.js:1737` (`busy`), `:1759` (Take part only when `!busy`), `:1792-1793` (the name field hidden too); shared sheet `:892` with `js/plays-share.js:40` (`canClaim` false while any part records).
- Experience: I invites three friends. The first to open the link takes a part and has not finished. Each other friend opens the link, signs in, and sees a board of parts with "Open" under them and no button and no sentence. They cannot join, cannot be told when to return, and are not members, so the production is not in their Library either.
- Why wrong: a missing capability must say so (universal-feature-states: Unavailable, never a silently missing button). And the rule behind it (one part at a time, C7) makes friends in different places strictly serial with no end in sight, since nothing releases a held part but its holder.
- Fix: minimum: where Take part would be, the refusal the code already has, `another_part_is_recording` ("HAMLET is still recording.", `js/plays-share.js:587`), and let the visitor join as a member without a part so the production appears under Library > Making and Home's "Open parts". Better: see Redesign R2 (parts recordable in parallel, as the class production already allows, PLAYS-DESIGN §12.4 "Parts the teacher assigns may record at once").
- Confidence: certain.

### W05 [blocker] "Make a class" sits under the whole play catalog, and is absent signed out
- Surface: Record.
- Where: `js/app.js:1342` (order: Yours, Your scripts, today, Plays, **Classes**, Made here); `js/app.js:1069-1086` (the Plays grid appends 60 more tiles each time its end nears); `js/plays-ui.js:244-249` (`classDoor` draws nothing unless signed in); Library shows Classes only when one exists (`js/app.js:2839-2844`).
- Experience: T opens Record to set up a class. Signed out, the word "class" is nowhere. Signed in, the Classes section is below a grid that keeps growing as it is scrolled, so it is reached only after every play has been drawn.
- Why wrong: the teacher's first act has no reachable door; a section placed after an endless list is not on the page.
- Fix: move Classes above "Plays" (after Yours / Your scripts); signed out, draw the section with "Make a class" opening the sign-in sheet with the reason "Classes need an account." (the words exist, `js/class-ui.js:33`). "Made here" likewise belongs above the grid or only on Home/Search.
- Confidence: certain for structure; how long the scroll is depends on the library's size.

### W06 [blocker] A student with a class code has no visible way in, and a live class reading asks for two codes
- Surface: Record; Your parts; join page.
- Where: `js/parts-ui.js:73-109` (the seat door, reached only at `?read-room=parts`); links to it: `js/read-ui.js:153` and Library only when a seat is already held (`js/app.js:2819-2822`); Record's "Join a class" (`js/plays-ui.js:1257-1272`) is account-only and is a different mechanism (`joinClass`, a member account) from the seat a teacher's "Seats" list creates; `js/read-ui.js:143, 157-175` (a class room answers `seat_required`, then asks for the class code, then the name).
- Experience: S is told "our class code is 4821 9930". Signed out, no field takes it. If S signs in and uses "Join a class", S becomes a member by account, not the seat T cast, so S's assigned parts never appear. In a live reading S types the room link, presses Join, is then asked for the class code (a second code T must also put up), then picks a name.
- Why wrong: PLAYS-DESIGN §12.4: "a student joins with the class code and picks their name; a printable seat card carries a QR code" (no seat card or QR exists in `js/`). Two unlike things share the label "Join a class".
- Fix: the single Join field of W01 takes the class code and opens the name list; a class room's link carries the class id so a seatless device goes straight to the names (the teacher's page can build `/read/CODE?class=...`); print the seat cards the design names from the class page; retire or rename the account-based "Join a class".
- Confidence: certain.

### W07 [major] Taking one part locks every other part, with no way to let go
- Surface: Cast sheet (local).
- Where: `js/plays-ui.js:596` (Take part drawn only when no part is recording), `:608-611`; `js/plays-core.js:451-470` (`take` refuses while another records; `finish` needs every line); there is no local release.
- Experience: S taps Take part on the wrong character, or I takes a 300-line lead to try it. Every other part's button disappears. The only exits are recording every line of that part or Delete production.
- Why wrong: a destructive commitment without undo; the cast sheet looks broken (buttons vanish, no reason shown).
- Fix: on the recording part's card, beside Record, a "Release" that returns it to open and keeps its takes (the shared sheet already has Release, `js/plays-ui.js:889`); better, drop the one-at-a-time rule for a production on one device, where it protects nothing.
- Confidence: certain.

### W08 [major] Record in the reader on a second part makes a second production, or asks for an account
- Surface: Reader > "I'm playing..." > Record.
- Where: `js/studio-core.js:35-43` (`productionFor`: a production where another part records is skipped, so `make: true`); `js/studio.js:74` ("A second production needs an account.").
- Experience: a signed-out person records Part A, opens the script, picks Part B, presses Record: the sign-in sheet says "A second production needs an account." Signed in, a second production of the same play is silently created and the takes are split between two rows in Yours.
- Why wrong: a control that lies about what it does; follows from W07's rule.
- Fix: with W07's rule gone, Record continues the same production; until then, navigate to that production's cast sheet with the refusal "A is still recording."
- Confidence: certain.

### W09 [major] Sharing a play already recorded resets every part to open
- Surface: Cast sheet > Share.
- Where: `js/plays-share.js:54-62` (`mirror` replaces the local parts with the Worker's, all open at creation), applied at `js/plays-ui.js:865`; `js/plays-share.js:71-81` (`pending` counts only parts this person holds on the Worker).
- Experience: I records a whole short play alone, then presses Share to publish it. Every card returns to "N lines" with Take part. To publish, each part must be taken again (one at a time), Upload pressed, Done pressed, for every part.
- Why wrong: work appears lost (the takes are kept but nothing says so); the path from "finished" to "published" is the longest in the app.
- Fix: `share` claims, uploads and marks done every part this device has finished, in one pass with progress ("Uploading 12 of 40"), and leaves only genuinely open parts open.
- Confidence: certain for the reset; suspect on what the Worker permits for bulk claims.

### W10 [major] The shared cast sheet is a different page from the local one
- Surface: Cast sheet, shared.
- Where: `js/plays-ui.js:934-940` (no `playBoard`, list rows `cast-list`) vs `:655-663` (head board, `pl-grid` cards); Record is `btn btn-accent` (`:888`) vs `btn btn-primary` (`:595`); Take part `btn-accent`/`btn` vs `btn-primary`/`btn-way`; no voice chips, no faces, no presence strips, no progress line.
- Experience: pressing Share swaps the designed sheet for a plain list with different button colors; the same production looks like another feature.
- Why wrong: more than one visual form for the primary button; two layouts for one screen.
- Fix: draw shared productions with `playBoard` + `partCard`, passing the Worker's status/performer and the action set; one primary style.
- Confidence: certain.

### W11 [major] Two "Done with this part" buttons, a manual Upload between them, and a second story about sending
- Surface: Studio panel; shared cast sheet.
- Where: `js/studio.js:484-495` (shared: Done only navigates); `js/plays-ui.js:914-927` (Upload N takes, then a second "Done with this part", disabled until uploaded); `:963-990` (the same box lists each take as "On this device · sends when Dee is in Ear Drama" / "Sending" / "Sent").
- Experience: a friend finishes their lines and presses Done with this part. They land on the sheet where the part still says recording, with "Upload 14 takes", a disabled "Done with this part", and a list saying the takes send by themselves when the director is in the app. It is not clear whether to press Upload, wait, or both, and the part stays held (blocking everyone, W04) until the second Done.
- Why wrong: two names for one act; a step that should be automatic is a button.
- Fix: the studio's Done on a shared part runs upload then the Worker's `done`, showing one status line; the sheet keeps only a retry when that failed.
- Confidence: certain for the two steps; suspect on which transport actually moves the audio.

### W12 [major] A silent or dead microphone produces takes that count as recorded
- Surface: Studio.
- Where: `js/plays-core.js:1214-1216` (`lineWindow`: no onset keeps the whole capture); `js/plays-session.js:137-156` (any non-empty capture becomes the chosen take); `js/plays-audio.js:45-64` (no `ended`/`mute` listener on the track, no `devicechange`).
- Experience: a Chromebook's input is muted or the headset mic is unplugged mid-part. The line never ends by itself; S presses Stop; a take of silence is saved with a filled dot. S "finishes" the part. Nobody learns until Listen through.
- Why wrong: a state that lies; the classroom failure most likely to cost a period.
- Fix: when a capture ends with `detector.onset === null`, keep nothing and show the refusal "The microphone heard nothing." in the status row; listen for the track's `ended`/`mute` and fail the phase with "The microphone stopped."; show the level meter during room tone so a dead input is visible before the first line.
- Confidence: certain.

### W13 [major] A microphone in use elsewhere, or blocked by policy, reads "Recording did not start."
- Surface: Studio gate; room Record; own sound.
- Where: `js/studio.js:193-200` (only NotAllowed/Security, NotFound/Overconstrained, save); `js/read-ui.js:360`; `js/sound-studio.js:653` (everything but NotAllowedError becomes "No microphone found.").
- Experience: another tab or a video-call app holds the mic (`NotReadableError`/`AbortError`), or a school policy blocks capture: the person gets a line that names no cause and no remedy. In the Sound board a busy mic is reported as missing.
- Fix: map `NotReadableError`/`AbortError` to "Another app or tab is using the microphone."; keep "No microphone found." for NotFound only; offer "Try again" beside the line.
- Confidence: certain.

### W14 [major] The headphones gate and the 5-second room recording repeat at every entry, and a room without headphones has no stated way on
- Surface: Studio gate.
- Where: `js/studio.js:99` (`headphones: false` per attach), `:204-219`; `js/plays-session.js:83-97` (room tone every `begin`, appended to `roomTone` each time); `js/sound-studio.js:274-294`.
- Experience: every time S opens a part (and after every page change away and back) S must tick "My headphones are on" and wait through "Quiet, please. Recording the room. 5 4 3 2 1". A class with no headphones can only tick a box that is untrue; nothing points to Record in a reading, the mode built for one room.
- Why wrong: PLAYS-DESIGN §4.3 binds this ("Headphones are asked for before every recording session"); for a 45-minute period with 30 devices the rule is the problem. When every cue for the part is a human take, or in Line by line with the cue cancelled, no device voice plays and the reason for the gate is absent.
- Fix (doc first): ask once per tab session per production; skip room tone when this production already holds one from this device today; when the box is unticked offer the refusal's alternative in the same place: a "Record without cues" start that records lines with no cue played (the room engine, `recordInRoom`, already does this).
- Confidence: certain.

### W15 [major] "Your line" is never announced: the studio writes to an element that does not exist
- Surface: Studio.
- Where: `js/studio.js:94` (`document.getElementById('live')`); the page's live region is `#announcer` (`index.html:350`), which the room recorder uses correctly (`js/read-ui.js:287`).
- Experience: a screen-reader user hears the cue end and nothing tells them the microphone is open.
- Fix: use `announcer` (or the `announce` helper).
- Confidence: certain.

### W16 [major] The only export is an uncompressed WAV download
- Surface: Cast sheet > Export; Takes sheet > Export.
- Where: `js/plays-store.js:389-401` (`mix.wav`, 24-bit 48 kHz takes); no share of the file, no compressed form.
- Experience: T's 20-minute class play exports as a file of well over 100 MB that cannot be emailed, posted to a class page, or played from most phones' share sheets. For an own script or an under-13 class (which never publish) this file is the only way the work leaves the device.
- Why wrong: recording apps offer a share-sized file by default (Voice Memos m4a, Anchor/Spotify mp3, GarageBand "Share song"); the finished object is the point of the whole flow.
- Fix: encode AAC/Opus with WebCodecs `AudioEncoder` where present (native, no package), fall back to 16-bit WAV; offer `navigator.share({ files })` beside the download; name the button's two outcomes "Share" and "Save a copy".
- Confidence: certain that only WAV is produced; suspect on exact sizes.

### W17 [major] Nothing marks the play as complete, and "Finished" needs an unbroken listen
- Surface: Cast sheet.
- Where: `js/plays-ui.js:114-120` (`progressLine`: "40 of 40 lines recorded" until `isFinished`), `:1297-1315` (Finished only when the mix plays to its end with no forward seek); the last part's Done returns to the same sheet with no change of state except the button label.
- Experience: I records the last line, presses Done with this part, and is back on the cast sheet. The head board still reads as progress; a native audio bar appears only after pressing Listen through; a 25-minute play becomes "Finished" only if it is heard without skipping. Library > Making keeps saying "40 of 40 lines recorded".
- Fix: when `isComplete` first becomes true, the head board's fact becomes "Recorded" and the listen block leads the page with Play, Share, Save a copy and (shared) Publish; treat "heard to the end" as a private note, not the state; Library groups completed plays under their own heading.
- Confidence: certain.

### W18 [major] A shared production cannot have sound unless the script prints a sound line
- Surface: Shared cast sheet.
- Where: `js/plays-ui.js:883-884` (the Sound row is filtered out unless the Worker lists it); `:1430` (a part not held on the Worker opens read-only).
- Experience: T or I shares a stage play (most print no sound cues) and looks for the sound board they used on their solo play: the Sound part is gone and nothing says why.
- Fix: keep the local Sound card on the director's shared sheet (it is local by design, B32) with its normal Record door; if it must stay hidden for members, say "Sound is added on the director's device."
- Confidence: certain.

### W19 [major] Adding a sound where none is printed depends on a right-click or long press that the page mentions only when the script has no cue at all
- Surface: Sound studio.
- Where: `js/sound-studio.js:334` and `:746` (the caption appears only with zero slots / no current slot), `:789-804` (context menu, 550 ms press).
- Experience: on a script with two printed cues, S wants rain under scene 2: no button adds a cue; the gesture is undiscoverable on a Chromebook trackpad and collides with text selection and Marks on touch.
- Fix: an "Add a sound" button in the board's head that enters the existing pick mode ("Tap the line it starts on.", the mirror of the bed's "Tap the last line it sits under."); keep the context menu as the shortcut.
- Confidence: certain for discoverability; suspect on the touch collision.

### W20 [major] A shared device shows the last student's seat and lets the next one record as them
- Surface: Your parts; Library > Making "Waiting on you".
- Where: `js/parts-ui.js:62-70` (`seatKeys` reads seats from stored productions' `share.json`, which outlive the tab), `js/parts-ui.js:25-36`; nothing calls `dropSeat` except a refused key (`js/read-ui.js:29-31, 133`).
- Experience: on a cart iPad, period 2's student opens Your parts and finds period 1's name, parts and takes, with Record live. There is no "Not you?" and no way to leave a seat; a student who tapped the wrong name must ask T to Release it.
- Why wrong: WEB-DESIGN §4.17 item 2 keeps seat keys in the tab "(the shared-cart rule)"; the persisted link breaks the rule it was written for.
- Fix: head each seat block with the name and a "Not you" button that forgets the seat on this device (and, after takes are Sent, removes the local production); on a device whose tab holds no seat, ask the name again before showing a stored seat.
- Confidence: certain for the persistence; suspect on how often carts share one browser profile.

### W21 [major] The class page cannot play, compile or export a class's play
- Surface: Class page "Plays".
- Where: `js/class-ui.js:299-303` (a play row: title, Cast, per-seat counts; no link to its cast sheet); the cast sheet is reachable only as an unlabeled "Shared" row under Record > Yours (`js/plays-ui.js:187-191`).
- Experience: T sees "12 of 14 lines recorded" for each seat and looks for the play itself: Listen through, Export, Publish are on another screen that the class page never names.
- Fix: each play row gets "Open" (the cast sheet via `openShared`), and once every line is in, the row leads with Listen through.
- Confidence: certain.

### W22 [major] The teacher's seat list shows no way to hand a student their part outside a live reading
- Surface: Class page "Seats", casting board.
- Where: `js/class-ui.js:247-288`, `:500-513` (Save announces "Saved" and nothing follows).
- Experience: T casts 30 seats and presses Save. Nothing says what students do next: there is no link, card or code beside the cast for "record at home" (`/parts`), and "Show code" shows the class code without an address.
- Fix: after Save, and on the class head, "Share with the class": the address `eardrama.org/parts`, the class code, a QR, and Print (the seat cards of PLAYS-DESIGN §12.4).
- Confidence: certain.

### W23 [major] "Add a script" accepts only plain text and never shows what a script it can read looks like
- Surface: Add a script.
- Where: `js/own-ui.js:113` (`accept: '.txt,.fountain,.md,text/plain'`), `:109` (an empty textarea, no placeholder), `:125-133` (the only feedback is the tally or "No line has a part.").
- Experience: T has the class's script as a Google Doc, Word file or PDF. Open a file greys them out; a PDF dropped in reads "That is not a text file." Pasting works but nothing shows the form a speaker's name must take, so a first paste often yields "No line has a part." with no next step.
- Why wrong: the accepted shape is a fact the person cannot discover by looking, which the copy rule allows; here it should be an example, not prose.
- Fix: a placeholder in the script field that is itself a three-line sample in the grammar (`ANNA: Who is there?` / `(A knock.)` / `BEN: Only me.`); accept `.docx` by reading its `word/document.xml` text and `.rtf`/`.html` by stripping (native DOMParser), and for PDF the refusal "Copy the text from the PDF and paste it."; when no part is found, let Next continue to the parts page where every line is "No part" and can be given.
- Confidence: certain.

### W24 [major] A second production needs an account, and the refusal arrives after the person has chosen a play
- Surface: A play's page > Record this; scene cards; Try a line.
- Where: `js/plays-ui.js:425-429`, `js/studio.js:74`, `js/plays-core.js:343`.
- Experience: S tries "Try a line" on Home on Monday (one take). On Tuesday T says "record scene 2 of our play": Record this opens the sign-in sheet with "A second production needs an account." A student under 13, or one without a Google/Apple account the school allows, stops here; deleting Monday's try is the unstated way through.
- Why wrong: Decision 079 binds the rule, but for a student device the limit is met by a toy take; the refusal offers one remedy (sign in) when a second exists.
- Fix: the sheet names both ways: "Sign in" and "Delete <title> first"; and a class seat's productions never count toward the limit (they are the teacher's).
- Confidence: certain.

### W25 [major] Read together from a play's page starts a table read; recording together is three levels down
- Surface: Play page > Read together > room bar > Reading > Mode.
- Where: `js/read-ui.js:79-85` (always `'read'`), `:327-337` (Mode radios inside a `details` labelled "Reading"), `js/class-ui.js:229-230` (the class start offers only Table read and Rehearse).
- Experience: T wants the class to record together in the room. Start a reading offers Table read / Rehearse; Record is found only after starting, opening "Reading", and switching Mode, after which each reader must also press Start recording. Nothing on the class page says recording in the room exists.
- Fix: the class page's Mode gets the third radio "Record"; in the room bar the mode is a visible segmented control for the leader, not a disclosure.
- Confidence: certain.

### W26 [major] Reloading or closing the tab mid-take drops the take silently; nothing warns
- Surface: Studio.
- Where: `js/plays-session.js:133-156` (a take exists only after the capture ends and is encoded and written); no `beforeunload`/`pagehide` handling in `js/studio.js` or `js/plays-session.js`.
- Experience: a long speech in progress; the trackpad swipes back or the Chromebook lid closes: the speech is gone. Kept takes survive (IndexedDB), so the loss is one line, but the studio also returns to the headphones gate and room tone (W14).
- Fix: on `pagehide`/`visibilitychange: hidden` while listening, call `stopListening()` so the capture so far is written; a `beforeunload` prompt only while the microphone is open.
- Confidence: certain that no handler exists; suspect on whether the write completes during `pagehide`.

### W27 [major] Going offline mid-session: recording continues, but every shared screen shows a generic failure and the class page's buttons freeze at their first state
- Surface: Shared cast sheet, class page.
- Where: `js/class-ui.js:99` (`offline` read once at draw and baked into every `disabled`), `js/plays-ui.js:855-862` (a failed `get` replaces the whole sheet with the error box, including the local Listen through and the Record doors).
- Experience: wifi drops in the classroom. A student on a shared production reloads the cast sheet: the whole page becomes "Ear Drama could not be reached. Try again", though their part and takes are on the device and could be recorded offline. T's class page keeps disabled buttons after the network returns until a manual reload.
- Fix: when the Worker read fails, draw the sheet from the local mirror with one line "You are offline." and the Record door live; the class page re-reads `API.isOffline()` on the `online` event.
- Confidence: certain for both code paths.

### W28 [major] The invitation hides its name field and its reason until after sign-in, and an under-13 answer ends in a dead end
- Surface: Invitation; age question.
- Where: `js/plays-ui.js:1763` ("Taking a part needs an account." only after a press), `:1792-1793`; `js/age-gate.js:58-66` ("Sharing is for 13 and over. Your teacher can add you to a class." then OK, and the answer is stored for the device, `:20`).
- Experience: a 12-year-old with a family invite link signs in, answers the year, and is refused; the device then refuses every later share, invite and publish for anyone who uses it (a family computer), with no way to answer again.
- Fix: say the account need on the page before the press (the caption beside the first Take part); keep the under-13 answer for the tab session only, or key it to the signed-in account.
- Confidence: certain.

### W29 [minor] Line-end detection depends on a quiet room; in a classroom the microphone will not close by itself
- Surface: Studio, room Record.
- Where: `js/plays-core.js:1171-1211` (end = 1.0 s under a threshold set from 5 s of room tone); no maximum length.
- Experience: with 29 other voices in the room the trailing second of quiet never comes; the line records until Stop, and the status row never suggests Stop.
- Fix: after the onset, if no end is found within twice the line's expected length (words / 2.5 per second + 3 s), pulse the Stop control and announce "Press Stop when you finish."; cap a take at 3 minutes.
- Confidence: suspect (needs a noisy room).

### W30 [minor] Round transport buttons are icon-only, and the record control changes its name by mode
- Surface: Studio transport.
- Where: `js/studio.js:306-342` ("From here" in Run through, "Record" otherwise, "Stop"/"Cancel"/"Pause" all drawn with the same square).
- Experience: a first-timer in the default mode (Run through, `js/store.js:147`) sees a red disc whose tooltip is "From here"; pressing it starts the whole play running with the device voices. Stop, Cancel and Pause share one glyph.
- Fix: default a first session to Line by line (one line, one press); label the round control under it in caption type ("Record", "Stop"); give Pause the pause glyph in its ink state too (it has it only when not listening).
- Confidence: certain.

### W31 [minor] Touch targets under 44 px on the recording surface
- Surface: Reader, studio, sound board, finder.
- Where: `css/styles.css:1819-1820` `.rd-take` (the per-line take badge, about 20 px high) and `:1830-1831` `.rd-vc` (cast a voice); `:1850` `.st-mode label` 34 px; `:1853` `.st-takes-btn` 32 px; `:1856` `.st-again-line` 32 px; `:1904` `.st-take .pl-play-dot` 36 px; `:1091` `.pl-play-dot` 40 px; `:1589` `.rd-tool` 40 px; `:1587` `.rd-part-sel` 40 px; `:1703` `.rd-speed` 40 px; `:2021` `.g-tile-read` 40 px; `:2330` `.pl-facet select` 36 px; `:2034` `.check` 36 px; `:2423` `.sb-pm` 40 x 36 px.
- Why wrong: `--tap: 44px` is the system's own floor (`css/styles.css:250`).
- Fix: set `min-height: var(--tap)` (and min-width for the round ones); give `.rd-take`/`.rd-vc` a 44 px hit area with padding and negative margin so the line does not move.
- Confidence: certain.

### W32 [minor] Literal font sizes outside the type tokens in the plays and reader styles
- Where: `css/styles.css:1068, 1070, 1077, 1082, 1103, 1117, 1146, 1184, 1188-1189` (17, 15, 25, 12, 14, 12, 16, 14, 32, 19 px) and `:1598-1601` (14, 12 px on the reader's phone bar).
- Fix: map to the six type levels (the reader's own `em` scale is deliberate and can stay).
- Confidence: certain.

### W33 [minor] "Recording as" appears twice with different reach, and the name asked at Share is a third
- Surface: Cast sheet.
- Where: `js/plays-ui.js:584-586, 659` (kept "for this visit" only, lost on reload), `:726-728` (Share's own "Your name"), `:1748` (invite), `js/read-ui.js:122` (reading name, kept in localStorage).
- Experience: the same person types their name up to four times and it is remembered in only one place.
- Fix: one stored performer name (`ed.readName` already exists) prefilled everywhere.
- Confidence: certain.

### W34 [minor] Destructive acts without confirm or undo
- Where: `js/plays-ui.js:646-651` "Discard unused takes" (immediate, while the studio's twin asks, `js/studio.js:467`); `js/studio.js:395-396` Delete take (immediate); `js/studio.js:325` "Discard the run" (immediate, deletes every take of the run); `js/class-ui.js:506` "Clear" on the casting board (unsaved, but one tap from Save).
- Fix: confirm the first and third as the studio already does for its own; Delete take can stay immediate if an "Undo" shows for a few seconds.
- Confidence: certain.

### W35 [minor] A production row that is shared loses its progress
- Surface: Record > Yours; Library > Productions.
- Where: `js/plays-ui.js:185` and `:226` (`r.pid ? 'Shared' : progressLine(...)`).
- Experience: the row I most needs to scan ("how far is our play?") says only "Shared".
- Fix: "Shared · 31 of 40 lines recorded" from the local mirror.
- Confidence: certain.

### W36 [minor] Leaving a reading always lands on Record; the back logic is a no-op
- Where: `js/read-ui.js:253` (both arms of the ternary are `'?view=record'`).
- Experience: T starts a reading from the class page and closes it: lands on Record, not the class.
- Fix: `history.back()` when in-app, else Record; a class room returns to `?class=ID`.
- Confidence: certain.

### W37 [minor] Own-sound timer and error edges
- Where: `js/sound-studio.js:679` ("Recording 0:SS" is correct only because the cap is 30 s; fine) and `:630` (`ss.mineErr` is set but `ss.err` cleared, harmless); `:653` see W13. The real edge: `:660-661` a recording that hits 30 s stops with no word that it was cut.
- Fix: show "0:30 limit" in the row as it stops.
- Confidence: certain.

### W38 [minor] The class page's school-approval button is labelled "Record"
- Where: `js/class-ui.js:157`.
- Experience: in an app where Record means the microphone, a primary "Record" under a consent checkbox reads as starting a recording.
- Fix: "Confirm".
- Confidence: certain.

### W39 [minor] "Your parts" does not show a just-recorded take's state until the page is redrawn
- Where: `js/parts-ui.js:147` (`local` captured once; `ensureLocal` creates it later, `:174`), `:190` (the subscription ignores updates while `local` is null).
- Experience: after the first Record on a new device the rows stay blank until reload.
- Fix: read `store.findShared(prod.id)` inside `paint` and the subscription.
- Confidence: certain.

### W40 [minor] The Takes sheet in a reading repaints every 2 seconds
- Where: `js/read-ui.js:553` (`setInterval(paint, 2000)` rebuilds every row).
- Experience: a note being typed in "Again" (`:508`) and an open `details` are destroyed every two seconds.
- Fix: repaint on `rr`'s change callback; never rebuild a row that holds focus.
- Confidence: certain.

## Redesign proposals

### R1. One "Join" door, and every code shown with its address
Patching W01, W02, W06, W22 separately leaves four half-doors. One component: a Join field on Record's head (and on Home only as part of an existing block, never a tab-opening button) that accepts a reading code, a class code or a pasted link; and one "share card" (address + code + QR + Share link + Print) reused by the room bar, the shared screen, the class head, the casting board's Save, and a production's Invite. Research basis: every classroom join pattern that works at 30 devices (Kahoot, Nearpod, Pear Deck, Zoom) pairs a short code with a fixed short address on the projected screen.

### R2. Parts record in parallel; "held" stops being a lock
W04, W07, W08, W09, W11 all come from one rule (one part records at a time, C7). The class production already drops it (§12.4). Proposal for the doc: any open part may be taken at any time on any production; a cue is the best take present when the line is recorded, else the device voice (already the fallback); Release exists everywhere; Done is automatic when the last line of a part has a take, with Reopen as the undo. This is how remote-collaboration recorders work (Riverside, Zencastr, Soundtrap: every participant records their own track at once, assembled after).

### R3. A production has three visible stages
W10, W17, W16, W21, W35: today one sheet serves casting, recording and the finished work. Give the head board a stage fact (Casting · Recording 31 of 40 · Recorded) and let the page lead with what that stage needs: cast actions first; then the parts with Record; then, when complete, a finished block (Play, Share, Save a copy, Publish) above the parts. Local and shared draw the same cards.

### R4. A microphone check the first time, not a gate every time
W12, W13, W14, W26, W29: replace the per-entry gate with one first-use check per device session: a live level meter ("Say your name"), the input's name with the browser's device picker when more than one exists, the headphones question, and the room tone taken during that check. After it, Record is one press. This is the pattern of Voice Memos-class and classroom recorders (Flip, Seesaw, Soundtrap all show a moving meter before the first take).

### R5. The teacher's page is ordered by the period
W03, W05, W21, W22, W25: Class page order: 1) Share with the class (address, code, QR, Print cards); 2) Now (play, mode including Record, Start); 3) each play as a card with Cast, Open, progress by seat, and Listen through when whole; 4) Review, playing from takes kept on this device; 5) Seats; 6) Class. Reached from a Classes section that sits at the top of Record.

## Not covered

- Read in full: `index.html`, `js/plays-ui.js`, `js/studio.js`, `js/studio-core.js`, `js/plays-session.js`, `js/plays-audio.js`, `js/plays-worklet.js`, `js/plays-share.js`, `js/plays-store.js`, `js/reader.js`, `js/read-ui.js`, `js/read-record.js`, `js/relay-core.js`, `js/parts-ui.js`, `js/class-ui.js`, `js/own-ui.js`, `js/sound-studio.js`, `js/account.js`, `js/age-gate.js`, `js/voices-step.js`; `js/app.js` for the router, Home's record block, Record, the finder, the reader door and Library.
- Read only in part (searched, not read through): `js/plays-core.js` (part states, detector, refusals), `js/relay-watch.js` (first 70 lines), `js/read-session.js` (`resume` only), `js/sound-core.js`, `js/find-core.js`, `js/own-core.js`, `js/store.js`, `js/api.js`.
- Not read: `js/ear-ui.js` and `js/ear-core.js` (cast by ear; only its button labels were listed), `js/cast-ui.js`, `js/voice-cast.js`, `js/plays-voice.js`, `js/kokoro-voice.js`, `js/voices.js`, `js/voice-settings.js` (the stand-in voice picker and its casting), `js/marks.js`, `js/marks-core.js`, `js/reader-core.js`, `js/along.js`, `js/read-core.js`, `js/sound-store.js`, `js/own-store.js`, `js/together*.js`, `js/export.js`, the Worker. Casting the device voices and Marks are therefore unaudited here.
- `css/styles.css`: searched for target sizes and literal font sizes on the plays, reader, studio and sound selectors; not read through, so clipping and wrapping at 375 px were not assessed.
- `docs/PLAYS-DESIGN.md`: read §4.3, §12.1, §12.4, §12.9 and the outline; `docs/WEB-DESIGN.md` §4.17 items 1-2 only. Other binding sections were not checked against the code.
- Nothing was run: every "experience" is derived from the code, and the Worker's behavior (what it stores, what it allows in bulk) was not read.
