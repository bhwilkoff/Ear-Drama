# Web walk: four first-time people, driven (2026-12-19)

Tool: `tools/walk_web.py` (headless Chrome over `tools/webdrive.py`, muted, the repo's microphone stub, a local
`wrangler dev --local` Worker with a test sign-in; nothing reaches the deployed Worker; the catalog is read-only).
Each persona starts cold at the site root with an empty profile. Frames read for the verdicts (375 first): L-01, L-02, L-06, L-07, L-08, L-09, T-01, T-09, T-13, T-14, T-16 (375 and 1440), S pick-name, S-04, S-08, S-10 (dark), S-11, S-13, F-04, F-05, F-07, plus the exploration runs. Frames: `/private/tmp/claude-501/s/237043312790/scratchpad/walk/final/`
(`walk-<persona>-<nn>-<what>-<375|1440>-<light|dark>.png`; K and S ran against their own fresh class).

Stand-ins, said plainly: the Apple and Google sheets cannot be pressed headless, so the Worker's test token signs the
teacher and the friend in (steps marked "stand-in"). The student's name-pick, the code, the microphone and every press
are real. Audio was muted; "time to first sound" is the audio element's clock advancing.

Persona outcomes
- T teacher: goal met (class, 30 names, cast, reading started, code on screen); 25 of 30 students are left with no part, silently (WK-01).
- S student: partly met: joined signed out, saw the part, recorded takes; a re-take and a send were not found on screen (WK-08).
- K student by keyboard: not met: Start recording was not reached in 70 Tab presses (WK-03); focus fell to the page after the code (WK-04).
- F friend: partly met: invitation opened and a part taken only after sign-in (WK-06); no link after the first Invite press (WK-05); "what is left" not shown (WK-14); the finish and share were not reached (needs all 150 lines recorded; not walked).
- L listener: goal met: sound 1.0 to 3.6 s after Play, sleep timer set; "tomorrow" resumes only from Library (WK-10).

Times: L cold to first sound about 28 s (Search, type, open a show, Play); S cold to first take about 50 s (code, name, Record,
Start recording, microphone check, red button, speak); T cold to the class code on screen about 70 s.

## (T) Teacher: a play for 4 to 6 speakers, a class of 30, a reading tomorrow
| Step | Saw | Verdict |
|---|---|---|
| Home cold | On-the-air station card, Listen live | No hint a teacher belongs here; Record tab is the way |
| Record tab | Join field, Add a script, Classes / Make a class, Today's scene | Next action clear; "Join" and "Classes" are both here |
| Voices filter "5-6" | 109 plays, authors, minutes | Works; no age or content signal (WK-15) |
| A Good Bargain | "5 voices, About 10 min", Record this / Read / Read together, parts with line counts | Clear |
| Read | Script with parts list | Clear |
| Make a class (signed out) | "Classes need an account", Apple / Google | Honest and quick |
| Class made, class page | Name, QR, address, code, Show code, Plays, Seats, end date | Clear; code visible at once |
| 30 names pasted | 30 seats | Works; one box, one per line |
| Pick the play, Make | Opens the casting board | Works |
| Fill evenly | 30 tiles; five students get 7 to 40 lines, 25 get "0 lines" | Dead end for a class of 30 (WK-01) |
| Save, Show code | White card: QR, address, class code | Clear at 375; small for a projector (WK-09) |
| Start a reading | "Here" sheet: QR, `/read`, room code, Share link | Clear; 480 px modal at 1440 (WK-09) |

## (S) Student: "join at the class code on the board"
| Step | Saw | Verdict |
|---|---|---|
| The link (`/parts`) | "Your parts", Class code field, Next | Obvious; the field already has focus |
| Code typed | The class name and 30 names as buttons | Clear |
| A name already taken | Names unchanged; "Someone is already in on another device." far below the list (not framed; seen in an exploration run) | Looks like nothing happened (WK-02) |
| My name | "Ada · Room 7 Period 3", Not you, the play, "GREGORIUS PEDRO · 37 lines", Record, lines clipped with an ellipsis | Clear; lines cut off before the student has read them |
| Record | The reader with a red "Start recording" slab | Clear but the slab is 178 px wide, left-aligned (WK-17) |
| Start recording | Input name "MediaStreamAudioDestinationNode" (the stub's), disabled "Headphones on / No headphones" | Dead until the student makes a sound; no word says so (WK-07) |
| After a sound, answer | Run through / Line by line / Step; line counter; round record button | "Step" and "Run through" are unexplained |
| Red button, speak | "Recording 0:01", level meter; the line gets a take mark; auto-advances | Good; take marks small |
| Take opened / Studio | Cast voices, pitch, "Recast all", Record greyed, "No take" | Director controls shown to a student; no re-take, no Send, no "sent" (WK-08) |

## (K) The same student, Tab and Enter only
| Step | Saw | Verdict |
|---|---|---|
| Link opened | Focus lands in Class code | Good |
| Code, Enter | Names appear; focus on the page body | Focus lost (WK-04) |
| Tab to name | Reached in 1 press | Good |
| Tab to Record | 2 presses | Good |
| Tab to Start recording | Not reached in 70 presses, focus never lost | Dead end (WK-03) |
| Microphone check, red button | Not reached | Same cause |

## (F) Friend: an invitation, then the person who made it
| Step | Saw | Verdict |
|---|---|---|
| Director: Record this | Cast sheet "0 of 150 lines recorded", parts with voice pickers, Take part | Clear |
| Invite, age question | "What year were you born?" a bare sheet, years from 2026 down | Adult scrolls ~40 years (WK-18) |
| After Continue | The sheet unchanged, no link, no message | Silent (WK-05) |
| Library, Making, the production, Invite again | Link field, Share link, "Works for 7 days." | Works the second time |
| Friend opens the link, cold | "In progress, 0 of 6 parts taken", each part with Take part | Clear; line counts read twice in the text (WK-19) |
| Take part | Sign-in sheet: "What this device has played is kept and added to your account." | Blocks; words talk about playing, not recording (WK-06) |
| Signed in (stand-in), Take part, Record | The part with "0 of 40, Record, Put down", then the reader | Works |
| One line spoken, leaving | Browser's "Leave site?" because the microphone was open | Right behavior |
| Friend's Library, Making | "A Good Bargain, Shared" only | No parts or what is left (WK-14) |
| Director's production | "1 of 150 lines recorded", "1 of 40, Put down" | Progress visible |

## (L) Listener: an old drama, sleep timer, tomorrow
| Step | Saw | Verdict |
|---|---|---|
| Home cold | On the air (Listen live), station dials, genre rails | Obvious; first sound one press away |
| Search tab | Field, Shows / Voices / Ear dramas, four selects, decade-by-genre chart | Browse works; chart header crowded at 375 (WK-12) |
| Type "Suspense" | Series results with counts | Clear |
| Series, Play | Playing in 1.0 s (3.6 s first time); the page's own button stays "Play" | WK-13 |
| Open player | Art, scrubber, 15/30 s skips, Add to queue, Share, then an icon row (1×, moon, levels, people) | Icons unlabeled (WK-11) |
| Sleep | Menu: End of episode, 15, 30, 45, 60 minutes | Easy once the moon is found; no remaining time seen at 375 |
| Tomorrow, Home | Same On the air card; nothing about the episode left half-heard | Dead end (WK-10) |
| Library | "Up next: The Lodger (audition)", History | Resume is here only |

## Ranked findings

**WK-01 (T) 30 students, 5 speaking parts: Fill evenly leaves 25 with nothing.** Frame `walk-T-13-filled-evenly-375-light`. Surface: casting board. The five parts go to five names (7 to 40 lines each); 25 tiles say "0 lines · 0 words". No line says so, no chorus, no second reader per part. Cause: `js/class-ui.js:614`, `js/read-core.js:370` (one seat per unheld part; its header names "Split by scene" but the board offers none). Fix: when names outnumber speaking parts say once "25 names have no part" on the board, and offer Split by scene (several readers across scenes) or two names to a part; plays list could sort by "voices at least N".

**WK-02 (S) A taken name looks like a dead button.** Surface: Your parts, name list. Pressing a name another device holds leaves the list unchanged; the refusal sits below 30 names (off screen at 375). Cause: `js/parts-ui.js:150-165` ignores any taken flag, `:187` puts `line` after the list. Fix: mark taken names and place the sentence under the pressed name; give the student a way back in (the teacher frees the name, said on screen).

**WK-03 (K) Start recording is out of keyboard reach.** Frame `walk-K-05-tab-to-start-recording-enter-375-light`. Not reached in 70 Tab presses; no focus loss: the reader puts a device-voice button on every line (`js/cast-ui.js:48`, `js/reader.js`). Fix: one tab stop for the line list (roving tabindex), or a "Skip to recording" first link in the reader; test with a negative control.

**WK-04 (K) Focus falls to the page after the class code.** Frame `walk-K-02-code-typed-enter-375-light`. `js/parts-ui.js:150` hides the form (`form.hidden = true`) and fills the names; nothing takes focus. Fix: focus the "Names" heading or the first name.

**WK-05 (F) Invite shows no link the first time.** Frames `walk-F-04`, `walk-F-05`. After the age question the sheet returns unchanged; the link is made (the Worker log shows the invite POST) and only copied or shared. In a browser without the Share sheet (desktop Chrome, headless) it is copied silently. It appears only on a second press, from Library, Making, the production. Cause: `js/plays-ui.js:780-800` (`shareBox` calls `rerender()` but `inviteLink` is only drawn by `ownBox`, `:1263`). Fix: after a first Invite, draw the link field and "Works for 7 days." in place, and say "Link copied" in view, not only to a screen reader.

**WK-06 (F) A friend cannot record without an account, and the sheet does not say why.** Frame `walk-F2-02-take-part-pressed-375-light`. The sheet reads "What this device has played is kept and added to your account." Signing in is optional elsewhere (Decision 057). Fix: if an account is required to take a part, say so in a refusal ("Taking a part needs an account.") before the sheet; or allow the take signed out (takes pass through, Decision 082).

**WK-07 (S) The microphone check is inert until the student makes a sound, and says nothing.** Frame `walk-S-06-microphone-check-as-the-stud-375-light`. Two grey buttons under the raw input name; "No sound from this microphone." appears only after a silent wait. Cause: `js/mic-check.js:139-144`. Fix: one line under the meter while the buttons are off ("Say a few words."); a warning, so inside the words rule.

**WK-08 (S) A student sees the director's studio, no re-take, no Send, no "sent".** Frame `walk-S-13-studio-where-does-my-work-go-375-light`. The Studio lists every cast voice, pitch, "Recast all" and a pale Record with no reason; "No take" and "1 take" are the only state words. No sign the take reached the teacher. Fix: for a class seat hide Cast and Recast all; show Re-take beside a take, and "Sent" per line once uploaded.

**WK-09 (T) The projector card is a small modal.** Frame `walk-T-16-start-a-reading-1440-light`. At 1440 the Here sheet is 480 px wide, a 170 px QR and a 30 px code over the reader. The shared screen mode exists (`/read/CODE?screen`, 404.html) but nothing on the sheet offers it. Fix: a "Show on screen" action on the Here sheet that opens the big view; scale the QR and code to the window there.

**WK-10 (L) Tomorrow, Home does not offer the half-heard episode.** Frame `walk-L-09-tomorrow-back-at-the-site-ro-375-light`. Resume lives in Library, Up next and History. Fix: a Continue row first on Home when History holds an unfinished episode (data from the device, not written copy).

**WK-11 (L) The player's icon row has no words.** Frames `walk-L-06-player-opened-375-light`, `walk-L-08-sleep-set-375-light`. 1×, a moon, a levels bar, two people: labels exist only for screen readers (`index.html:310-320`); after Sleep is set only the moon turns blue and no time left is visible at 375 (`js/app.js:3169-3170` writes it). Fix: show the minutes left beside the moon; keep the icons, name them on long press or in the menu title.

**WK-12 (L) Decade headers run together at 375.** Frame `walk-L-02-browse-by-pressing-search-375-light`. The chart header reads `'20s'30s40s50s...` with no gaps (`js/app.js:2023`). Fix: drop the apostrophes and show every other decade, or rotate; check at 375 and 320.

**WK-13 (L) The show page's Play does not change when playing.** The series page button stays "Play" while the player bar plays (frame `walk-L-05-pressed-play-375-light`). Fix: "Pause" state, as the player has.

**WK-14 (F) The friend's Library does not say what is left.** Frame `walk-F2-06-friend-s-library-making-375-light`. "Productions · A Good Bargain · Shared" only. Fix: a line per production from the data: "1 of 6 parts, 39 lines left".

**WK-15 (T) No signal of who a play suits.** Frame `walk-T-04-a-play-for-five-375-light`. Voices, length and author; a teacher choosing for a class cannot tell a farce from a play about Satan. Fix: show the catalog's form and a data-derived note if one exists; do not write copy.

**WK-16 (S) Names are clipped before the student can read them.** Frame `walk-S-03-pick-my-name-375-light`. Each line is cut with an ellipsis in the part view, so the student reads the whole line only after Start recording. Fix: full text, two lines, or a Read it first door.

**WK-17 (S) The record slab is not full width at 375.** Exploration frame (Dee's reader, 375): red 178 by 160 px block, left-aligned, blank to its right; the final-run frame `walk-S-04-record-opens-the-reader-375-light` shows the same screen. Fix: full-width button in the reader's bar at 375.

**WK-18 (F) The age question is a bare sheet with a 2026 to 1900s list.** Frame `walk-F-04-age-question-answered-375-light`. An adult scrolls about 40 years (`js/age-gate.js:33-34`). Fix: a numeric field for the year, or the select opened to 2000.

**WK-19 (F) The invitation's text counts lines twice.** `walk-F2-01-invitation-opened-cold-375-light`: "40 lines | 40 lines" in page text; verify it is screen-reader-only; if visible, remove one.

**WK-20 (all) Footer links sit inside working screens.** Frames `walk-S-10-spoke-a-line-then-quiet-375-dark`, `walk-S-11-spoke-the-next-line-375-light`: Acknowledgments, Support and four more links show under the recording bar in the studio, two rows. Fix: hide the site footer in the reader and studio.

**WK-21 (S) Mode names "Run through / Line by line / Step" are unexplained.** Frame `walk-S-08-headphones-answered-recordin-375-light`. A student presses the first they see. Fix: one pre-selected mode for a class seat and the other two behind a menu.

**WK-22 (T) Classes with the same name cannot be told apart in the list.** The walk's first runs made several "Room 7 Period 3" rows; the list has no date or code. Low; show the code in the row (it is already data).

Not found, said honestly: a visible re-take, any Send, any "finished" state for the student; nothing was framed for the finished-drama share (not reached).
