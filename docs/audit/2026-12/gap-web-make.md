# Web make: gap pass (cast by ear, voices, marks, storage, Together, export, Library Making, CSS)

Scope: what `web-make.md` listed under "Not covered", read at 1.2.27+ on main. Finding IDs here are G01 to G30 so they do not collide with W01 to W40. Nothing was run; "certain" follows from the code, "suspect" needs a device.

## Flow map

| Screen (on-screen title) | Buttons as shown | File |
|---|---|---|
| Record this (cast an episode by ear; door "Record this" on an episode) | Close, Undo, Done, title button (opens Title sheet: Delete), Part, Leave out, one button per part (name), Hear {part} (>= 860 px only), Back N seconds, Play/Pause, Speed, Back to the line | js/ear-ui.js, css 2332-2400 |
| Line sheet (in Record this) | Hear it, Play from here, Edit words (Save, Cancel), Split here, Join to line above, Leave out, one chip per part, Direction, Sound | js/ear-ui.js:537-598 |
| New part / Rename sheets | Name field, Add / Rename, Close | js/ear-ui.js:501-535 |
| Voice picker (dialog titled with the part) | Close, Speed - / +, Pitch - / +, Default, Not read, Hear {voice}, Downloaded, On this device | js/cast-ui.js:99-195 |
| Voice chip (reader's Voices list; cast sheet) | chip "{voice name} {speed, pitch}", Recast all, Better voices | js/cast-ui.js:61-236 |
| Library > Voices (foot row, disclosed in place) | Download (N MB) / Try again / Cancel / Delete, Speed - / +, Use (checkbox), Move up, Move down, Hear | js/voice-settings.js |
| Better voices (first launch, once) | Not now / Done, Download | js/voices-step.js:75-100 |
| Mark bar (over the reader page) | Highlight (H), Underline (U), Breath (/), Pause (P), Beat (B), Note (N); on a mark: colors, Edit, Delete; Undo | js/marks.js:236-271 |
| Marks notebook (reader sheet "Marks") | Show marks (switch), a row per mark, Not placed + Delete | js/marks.js:370-424 |
| Beat / Note sheet | Beat label or Note field, Delete, Save | js/marks.js:328-366 |
| Listen together (sheet from Now Playing and Library) | Start a room, Room code + Join, Share link, Leave, End room, Play, Close | js/together-ui.js |
| Library > Making | Listening / Making switch, Waiting on you > Your parts, Productions, Marks, Classes, Record a play (empty) | js/app.js:2938-3012 |
| Library foot | Account, Voices, Listen together, Export my data, History (CSV), About | js/app.js:2850-2870, index.html:193 |
| Home "Record a play" | Try a line, Hear it, Read, scene cards, Open parts | js/app.js:1041-1260 |

## Findings

### G01 [major] The "Better voices" download sheet opens over a student's join link on every fresh device
- Surface: first launch on any browser; persona S and T (shared, wiped or guest Chromebooks).
- Where: `js/app.js:3695` (`VoicesStep.shared().launch()` after the first route draws), `js/voices-step.js:36-41,56-62,75-100`. The only skips are `tv` and `?onboard=0`.
- What a new user experiences: a student taps the teacher's code link, the page opens, and a modal "Better voices / Downloaded voices read the parts nobody has cast. / Download (N MB)" sits on top of the join. On a profile that does not keep local storage between periods, it returns every class. A 30-student room gets 30 interruptions offering a large download on the school network.
- Why it is wrong: the modal is shown before any person has chosen to cast, read or record; PLAYS-DESIGN §2.8 rule 13 already has a second moment ("first time a script is opened") that fits.
- Fix: never show the `launch` moment when the first route is a join/read-room/class/invite/seat door (any of `?join`, `?read-room`, `?class`, `?invite`, `?code`), and on any session where `navigator.connection.saveData` is on; otherwise keep to the `use` moment only.
- Confidence: certain (no route test exists in `decide`/`create`).

### G02 [major] Marks cannot be made or heard without a pointer: lines are not focusable, and the mark bar is silent
- Surface: reader; keyboard-only and screen-reader users.
- Where: `js/reader.js:414` (only a hidden line gets `tabindex`), `js/marks.js:225-232,466-467` (marks start from a text selection and nothing else), `:246-270` (bar appears with no focus move, no announcement), `:275-285` (a made mark hides the bar and announces nothing).
- What a new user experiences: a keyboard user cannot place a highlight, breath or note at all (no focusable text, no key that starts a selection short of caret browsing); a screen-reader user who does select text hears nothing when the bar shows, and nothing when a mark is made.
- Why it is wrong: WCAG 2.1.1 and 4.1.3; the same verbs exist for pointer users only.
- Fix: give the current reader line a roving tab stop; `Enter` on it selects the whole speech and moves focus into `.mk-bar` (role toolbar); Shift+Arrow extends by word; call `h.announce('Highlighted')`, `'Breath added'`, and so on in `commit()`; announce "Mark bar" when it opens.
- Confidence: certain.

### G03 [major] Listen Together's sheet drops keyboard focus every time the member count changes
- Surface: Listen together sheet.
- Where: `js/together-ui.js:145-158` (repaint on any change of `members`, `generation`-driven signature; focus restored only `if (focused)` by element id), buttons without ids at `:99-101,112`.
- What a new user experiences: a person tabbed to Leave, Share link or Join is thrown back to the top of the document when someone joins or leaves; a screen reader restarts from the dialog title.
- Why it is wrong: focus loss on a live region repaint (WCAG 2.4.3); the comment says "so focus and a screen reader are left alone" but only the code input has an id.
- Fix: give the four buttons stable ids (or `data-focus` keys) and restore by that; update the member line in place through its own `aria-live` node instead of rebuilding the sheet.
- Confidence: certain.

### G04 [major] "History (CSV)" and "Export my data" both read, base64 and pretty-print every own sound before writing anything
- Surface: Library foot.
- Where: `js/app.js:2850-2870` (`gather()` is shared by both buttons), `js/sound-store.js:215-230` (each WAV read and `btoa`'d), `js/app.js:2865` (`JSON.stringify(..., null, 2)`).
- What a new user experiences: pressing the CSV button waits on a gather that includes every recorded sound; on a Chromebook with a few minutes of sounds the tab can hang or run out of memory, with no "Preparing" state and no error line (the click handler has no catch). The JSON also carries only take metadata, never the person's recorded takes.
- Why it is wrong: universal-feature-states (loading, error); a CSV needs none of it.
- Fix: build the CSV from `Store.history()` alone; for the JSON, set the button to a working state, build blob parts without `null, 2`, and show a failure line; say in a caption that audio of takes is saved through Save a copy (§2.14) if that stays out.
- Confidence: certain for the cost and silent failure; suspect for the out-of-memory case.

### G05 [major] The words sweep is not done: retired §2.15 words are on the default screens (full list below)
- Surface: Library, play page, reader, Home, shared sheets.
- Where: see "Retired words on screen". Worst: `js/plays-ui.js:115,1340` ("Finished"), `:1352,1385` ("Export", "Export without them"), `:711` ("Delete production"), `js/app.js:2965,3036` (Library "Productions"), `js/read-ui.js:783` ("Release" for a part), `js/reader.js:693-694` ("Hear the cast"), `js/studio.js:470` ("Listen through from here").
- What a new user experiences: three names for one thing (production, ear drama, play) and two verbs for handing the file over.
- Fix: the list below is the work list; no "Save a copy" and no Recorded-state "Play"-led page exist yet in the web code.
- Confidence: certain.

### G06 [major] A refusal in the cast-by-ear bar is written into a one-line, ellipsized slot
- Surface: Record this, phone.
- Where: `js/ear-ui.js:447-454` (`where.textContent = words`), `css/styles.css:1594` (`.rd-title, .rd-where { white-space: nowrap; overflow: hidden; text-overflow: ellipsis }`).
- What a new user experiences: "A line of this part has a take." or "No line is lit." replaces "3 parts · 40 lines" for 2.5 s in a slot about 150 px wide between Close, Undo and Done; the reason is cut with "...". The same text is announced, but a sighted person cannot read it.
- Why it is wrong: a refusal is one of the few things that belongs on screen, and it is unreadable.
- Fix: show the refusal in the existing `.os-problem` role=alert strip (it already exists as `problem`), keep the bar's second line for the count.
- Confidence: certain at 375 px; the longer refusals clip at 430 px too.

### G07 [major] Library > Classes hides "Waits for the school's consent" behind an ellipsis
- Surface: Library > Making, teacher.
- Where: `js/app.js:2975`, `css/styles.css:1406-1407` (`.lib-label` and `.lib-value` both `nowrap`, value capped at 60%).
- What a new user experiences: at 320 to 375 px or at large text the row reads "Period 3 Engl..." and "Waits for the scho..." : the one fact that says why students cannot join is cut.
- Fix: let a row whose value is a warning wrap under its label (`flex-wrap: wrap`, value `max-width: none; white-space: normal`); never ellipsize a warning.
- Confidence: certain.

### G08 [major] Nothing clears a shared device: marks, notes, own scripts, own sounds and voice choices survive sign-out
- Surface: shared Chromebooks; persona T and S.
- Where: `js/account.js:225,285` (sign-out clears the account only), `js/marks-core.js:28-29` (`ed.marks.*` in localStorage), `js/voice-cast.js:22-23`, `js/sound-store.js:18,160-200` (own sounds in the plays database), `js/app.js:3045-3050` (the only wipe is "Clear history").
- What a new user experiences: the next student on the same Chromebook opens a play and sees the last student's highlights and private notes, their ear dramas under Making, and their own recorded sounds in the sound board.
- Why it is wrong: notes are private writing by a 10 to 17 year old; "Export my data" also exports the previous person's.
- Fix: one Library foot row "Clear this device" (confirm with counts: N ear dramas, N sounds, N marks) and offer it as the second step of Sign out for a class seat; leave the account data alone.
- Confidence: suspect (no clearing path was found in the files searched; a device with managed profile wipes is not affected).

### G09 [major] A deleted mark's Undo appears in a bar the open notebook hides
- Surface: Marks notebook.
- Where: `js/marks.js:302-312` (`del()` sets `st.undo` and calls `paintBar()`), `:416-420` (Delete on a "Not placed" row), the notebook is a modal `dialog` (`:372-374`).
- What a new user experiences: Delete in the notebook removes the mark; the Undo button is drawn in `.mk-bar` on the page behind a modal (inert), so there is no way to take it back and no confirmation.
- Fix: draw "Deleted · Undo" inside the notebook (a status row at its top) and keep it until the sheet closes.
- Confidence: certain.

### G10 [major] Cast by ear on a phone in landscape leaves almost no page: the dock has no height rules
- Surface: Record this, phone landscape (667 x 375).
- Where: `css/styles.css:2352-2364` (`.ec-dock-parts` wraps part pills of 44 px; `.ec-transport` 56 px play), no `max-height` or `orientation` media query anywhere in the file (grep found none outside dialogs).
- What a new user experiences: four parts wrap to two rows of pills, plus Part / Leave out, plus the transport row: about 220 px of 375 px, so about one line of transcript shows. On 860 px and wider the dock moves to a side column, which is the only fix today.
- Fix: below 860 px and under 500 px height, make the dock one scrolling row of parts and move the transport into the bar.
- Confidence: suspect (needs a device).

### G11 [minor] The voice chip is a 32 px target with a negative margin
- Surface: reader's Voices list, cast sheet.
- Where: `css/styles.css:1982` (`.vc-chip { min-height: 32px; margin: -6px 0 0 -6px }`), `:2016` resets the margin only in `.vc-cast-row`.
- Fix: `min-height: var(--tap)`; the row already has `min-height: var(--tap)`.
- Confidence: certain. (Not in W31.)

### G12 [minor] More targets under 44 px that W31 did not list
- Where: `.lib-sides button` 40 px (`css/styles.css:1400`, the Listening / Making switch); `.ec-line` 32 px (`:2340`, a button that opens the line sheet); `.vs-device > summary` about 34 px (`:2039`); `.pl-take-n` 28 px (`:1088`); `.station-go` 36 px (`:857`); `.st-transport` uses 52 px / 44 px icons but its `Done` button shrinks (see G20).
- Fix: `min-height: var(--tap)` on each; for `.ec-line` use padding so a one-word line still has 44 px.
- Confidence: certain.

### G13 [minor] "History (CSV)" is named "Export history as CSV": visible label not in the accessible name
- Where: `js/app.js:2867` (`aria-label` differs from the visible "History (CSV)").
- Why: WCAG 2.5.3; voice-control users say what they see.
- Fix: drop the `aria-label`, or make it start with the visible words ("History (CSV)").
- Confidence: certain.

### G14 [minor] Explanatory captions the owner's rule forbids
- Where: `js/cast-ui.js:107` and `js/voice-settings.js:187` ("Your system's speech settings add voices."), `js/voice-settings.js:211` ("Parts you haven't cast take the ticked voices in this order, the largest part first."), `js/voices-step.js:79` ("Downloaded voices read the parts nobody has cast.").
- Why: only essential words on screen; none of these is a refusal, a warning or an undiscoverable fact (the order is visible; the system settings sentence is the same on every voice list).
- Fix: delete the first three; keep the fourth only as the sheet's one fact if the sheet stays.
- Confidence: certain.

### G15 [minor] A made mark cannot be undone, and keys act on any selection
- Where: `js/marks.js:275-285` (`commit()` clears and hides the bar, `st.undo` only follows a delete), `:448-465` (a bare key h, u, p, b, n or "/" with a selection makes a mark and stops the event).
- What a new user experiences: a student copies a phrase, presses "n" or "p", and gets a mark or a note sheet; the only way back is to find the mark and Delete it.
- Fix: after a make, show "Added · Undo" for the same time the delete does; require the bar to have been shown (or focus inside the reader) before keys act.
- Confidence: certain.

### G16 [minor] The voice settings' Kokoro control can paint a stale state
- Where: `js/voice-settings.js:61-102` (`paintKokoro` awaits `h.size()`/`h.free()` before `node.replaceChildren`), called without awaiting at `:129,202` and `js/voices-step.js:92`.
- What a new user experiences: a paint that started in "absent" finishes after the download began and puts a Download button back over the progress bar; a second press starts a second download.
- Fix: a per-node token; a finished older paint does nothing.
- Confidence: suspect.

### G17 [minor] Keyboard in Record this: Space on a focused line plays instead of pressing it; digits stop at 9
- Where: `js/ear-ui.js:637-646` (Space is skipped only when the target is a real `button`/`a`; a `.ec-line` is `role="button"` on a div), `js/ear-core.js:163` (parts 10 and above have no key), `js/ear-ui.js:243-244` (`aria-label` is the name only, so "3 lines" is not read).
- Fix: treat `[role="button"]` like a button for Space; give the aria-label the line count.
- Confidence: certain.

### G18 [minor] The "Hear {part}" button and line counts exist only at 860 px and wider
- Where: `css/styles.css:2364` (`.ec-num, .ec-who .pl-face, .ec-n, .ec-hear { display: none }` below 860).
- What a new user experiences: on a phone the only way to hear a part is to open each line's sheet.
- Fix: show `Hear` as a 44 px icon beside each part pill below 860, or say it is in the line sheet.
- Confidence: certain.

### G19 [minor] Two voice sheets can say "No voice" with no way forward on a managed Chromebook
- Where: `js/voice-cast.js:174-178` (only local English voices; network voices are dropped), `js/cast-ui.js:106-107` ("This browser has no voice on this device." then "Your system's speech settings add voices.").
- What a student experiences: every part reads "No voice" and the dock plays no cue; the hint tells a student to change settings they cannot reach.
- Fix: when the list is empty, say once that the cast is silent and recording still works; point a teacher, not the student, at the fix; do not show the settings hint.
- Confidence: suspect.

### G20 [minor] The studio footer at 320 px: Done plus four icon buttons plus the record button
- Where: `css/styles.css:1898-1900` (`.st-transport > .btn { white-space: nowrap; min-width: 0 }`), `js/studio.js:360-370`.
- What a new user experiences: when the last line has its take, Done + Previous + Record + Next + Listen from here is about 310 px of a 320 px bar; Done shrinks and clips.
- Fix: stack Done above the row below 360 px, or move it to the bar.
- Confidence: suspect.

### G21 [minor] Three names for one code across the shared screens
- Where: `js/together-ui.js:110` ("Room code", "That is not a room code."), `js/read-core.js:302` ("That is not a reading code."), `js/read-core.js:318` ("No class has that code."), `js/together-ui.js:94` aria "Room code".
- Fix: one word per surface and one name for the thing the student types (see W01/R1); Listen together keeps "room", reading and class keep their own, but the field label and refusal must match the screen that asked.
- Confidence: certain.

### G22 [minor] "Record this" opens a page that records nothing
- Where: `js/ear-ui.js:70,79,84` (door, bar and heading "Record this"), `:146` (Done).
- What a first-timer experiences: the verb Record means the microphone everywhere else; here it opens a transcript where parts are given to lines. The page title does not say "Cast".
- Fix: if §4.5 allows, name the door and title with the thing done ("Cast this" / "Make a script"); otherwise add nothing and accept the ledger entry. This is a naming decision for the owner.
- Confidence: suspect (design call).

### G23 [minor] End room has no confirm; Join while busy does nothing and says nothing
- Where: `js/together-ui.js:101` (End room), `js/together.js:281-283` (`guarded` returns silently while `busy`), `:306-309`.
- Fix: confirm End room with the member count; show "Joining" on the Join button while busy (the button is disabled, but the code field is not and a second Enter is dropped).
- Confidence: certain.

### G24 [minor] Own-script refusals name nothing
- Where: `js/own-ui.js:59-63` ("A line there has a take.", "That did not work."), `:70` (generic save failure).
- Fix: "A line in that range has a take." / "Close Ear Drama's other tabs." is already specific; make the fallback say what was being done ("Could not join those lines.").
- Confidence: certain.

### G25 [minor] A sound pack download that fails for space reads "Try again" forever
- Where: `js/sound-store.js:130-133` (any error becomes `failedCats`), `js/sound-studio.js:581`.
- Fix: carry `QuotaExceededError` through as "This browser is out of space." as own-ui's `notKept` already does.
- Confidence: suspect.

### G26 [minor] Decoded sounds are cached for the life of the page
- Where: `js/sound-store.js:59,141-156,204-212` (`samples` Map has no eviction; every cue and own sound a mix touches stays decoded in memory).
- What a student sees: a long mix on a 4 GB Chromebook slows or reloads the tab.
- Fix: clear `samples` after a render/export completes.
- Confidence: suspect.

### G27 [minor] The class page's "Export class" writes names and takes to Downloads with no notice
- Where: `js/class-ui.js:254-262`.
- Fix: one confirm line before the file is written ("This file lists students. Keep it private.") or the teacher's own browser only; owner call.
- Confidence: suspect.

### G28 [minor] `Together` sheet: member line is replaced whole, so a screen reader re-reads it each poll
- Where: `js/together-ui.js:95` (`aria-live="polite"` on a node rebuilt by `fill()` at `:78`), repaint `:145-158`.
- Fix: update `textContent` of a persistent node.
- Confidence: suspect.

### G29 [minor] Home's "Try a line" starts an ear drama on first press, and the retry text says "production"
- Where: `js/app.js:1066-1100` (button), `:1098` (error text).
- Fix: see the words list; the behavior (a real ear drama made on a first tap) is the owner's design, but it joins Library > Making and the "second ear drama needs an account" limit (W24) without saying so.
- Confidence: certain for the words, suspect for the surprise.

### G30 [minor] Dark-mode and undefined-variable checks found nothing to fix (recorded so nobody re-checks)
- Every `var(--x)` without a fallback resolves: `--n`, `--a`, `--ar`, `--mine`, `--p` are set inline by `js/app.js:279,287,446,2021,2127`, `js/radio.js:402`, `js/reader.js:380,1066` and `js/sound-studio.js:577`; `--x --y --w --h` are `.rx-ctl` inline. Mark highlights have dark values (`css/styles.css:155-158,220-223`); body text on all four is above 7:1. `outline: none` appears only on programmatic focus targets (`:303,517,1613`).
- Confidence: certain.

## Retired words on screen (the words sweep's work list)

Checked against PLAYS-DESIGN §2.15. Clean (nothing found): "Done with this part", "Open part" (as the retired label), "Discard unused takes", "Listen to the mix", "Ready to mix", "Ready". Absent but required: "Save a copy" and a Recorded page that leads with Play (no match anywhere under `js/`).

production / productions (retired in any sentence, heading, button):
- `js/app.js:1098`, `:1249`, `:2714` "This browser could not save a production." (to "This browser could not save the ear drama.")
- `js/app.js:2965` Library section "Productions"; `:3036` Library page title "Productions" (to "Ear dramas")
- `js/plays-ui.js:229` "{n} productions · newest ..." in a Library row
- `js/plays-ui.js:457`, `:480` "A second production needs an account." (to "A second ear drama needs an account.")
- `js/plays-ui.js:487` "This browser could not save a production."
- `js/plays-ui.js:601` "This production is not in this browser."
- `js/plays-ui.js:711` button "Delete production" (to "Delete ear drama")
- `js/plays-ui.js:853` "Reported. This production is hidden from you."
- `js/plays-ui.js:915` "Sign in to see this production."
- `js/plays-share.js:532` "This production is not shared with you."; `:553` "This production is full."; `:554` "You have too many shared productions."; `:578` "Delete a production of one first."
- `js/own-ui.js:796` "Its productions keep their copy."

Release (for a part; only a teacher's seat may be "Release"d):
- `js/read-ui.js:783` button "Release" on an adult room's part (to "Put down"). `js/class-ui.js:328` "Release" is the teacher's seat verb and stays.

Finished / Ready (state of a play or part):
- `js/plays-ui.js:115` progress line "Finished" (to "Recorded"); `:1340` `h.announce('Finished')` (to "Recorded"); the predicate `C.isFinished` (`js/plays-core.js:415`) still keys the "Play" vs "Listen through" switch at `js/plays-ui.js:1326` on a full listen, not on the part states.

Export (for the recording) and Download:
- `js/plays-ui.js:1385` button "Export" (to "Share" and "Save a copy"); `:1352` "Export without them"; `:1372,1382` "The mix did not export."
- `js/read-ui.js:659` button "Export" on the class review; `:659` "The mix did not export."
- Allowed, not retired: "Export my data" (`js/app.js:2866`), "Export class" (`js/class-ui.js:254`), the sound pack "Download" (`js/sound-studio.js:581`) and Kokoro "Download" (`js/voice-settings.js:75`).

Hearing:
- `js/reader.js:693-694` label and aria-label "Hear the cast" (to "Listen through"; the along state keeps "Read along")
- `js/studio.js:470` "Listen through from here" (to "Listen from here"; `:361` aria-label is already right)

Giving a link / Invite:
- `js/plays-ui.js:761` "Share link" for the invite link, `js/share-card.js:45,47` "Share link", `js/together-ui.js:99` "Share link": the table gives "Invite" to putting an ear drama on the Worker and "Share" to handing a file over; check each against §2.15 (Together's room link is a different thing and may keep it).

Headphones (check against §4.3; the retired phrases are "Headphones gate", "My headphones are on", "Record without headphones"):
- `js/mic-check.js:139` ways "Headphones on" / "No headphones"; `js/studio.js:305` "Cues are shown, not played."; `js/studio.js:495` "Headphones" / "No headphones" in the dock.

## Redesign proposals

### R1. One "Clear this device" place, and one rule that nothing private survives a class
Marks and notes, own scripts, own sounds, voice casts, ear dramas and history are all local and all outlive sign-out (G08, G15, G04). A single Library foot row with counts and a confirm, offered again at the end of a class seat's Sign out, closes the shared-Chromebook gap without a new page.

### R2. Marks and casting by ear share one keyboard model
Both pages put the work in a pointer gesture (select text; tap a line). A roving tab stop over lines, `Enter` to open the line's tools, one live-region announcer for outcomes, and refusals in the alert strip (G02, G06, G17) would make both usable by keyboard and screen reader without new chrome.

## Not covered

- Read in full: `js/ear-ui.js`, `js/cast-ui.js`, `js/voice-cast.js`, `js/plays-voice.js`, `js/voice-settings.js`, `js/voices-step.js`, `js/marks.js`, `js/along.js`, `js/together.js`, `js/together-ui.js`, `js/export.js`; `js/sound-store.js` lines 1-230.
- Read in part or by search only: `js/ear-core.js` (only `keyOf`), `js/marks-core.js` (keys and storage names), `js/reader-core.js` (speeds and exports), `js/read-core.js` (the refusal table), `js/own-core.js` (limits and refusal codes), `js/own-store.js`, `js/sound-core.js`, `js/kokoro-voice.js`, `js/voices.js` (only `offered`), `js/together-core.js`; the Library Making and foot code and Home's record block in `js/app.js`.
- CSS: not read top to bottom (2,536 lines). I read the marks (1740-1830), ear-cast (2332-2400), voice and Voices (1982-2040), Library (1399-1432), dock and studio footer, and swept the whole file by grep for literal font sizes, undefined `var()`s, `nowrap`/ellipsis/clamp, fixed heights and `outline: none`. Clipping at 320/375/430 and at large text is derived from rules, not seen; no render was made.
- Contrast: only the mark highlight pairs and the record red were checked against the tokens, by value; the rest of dark mode was not measured.
- Not read: `js/kokoro-worker.js`, `kokoro-model.js`, `kokoro-diag.js`, `js/radio*.js`, the Worker, and `docs/WEB-DESIGN.md` beyond the section numbers cited in the code; `docs/PLAYS-DESIGN.md` §2.15 was read, §2.13, §2.14, §4.3 and §4.7 only through the ledger text and the code comments.
- Nothing was run on a device; every "experience" above is derived from the source.
