# The craft bible loop (owner, 2026-12-25)

Owner: research radio drama, plays, voice acting, foley, and the neighboring crafts, their language
and history; write a research "bible"; then run an autonomous loop through every surface.

## Models (owner's standing rules)
Sonnet runs the session, research, and builds. Opus designs, one task at a time. A small model
reads logs. At most two agents at once.

## Phase 1: research (docs/bible/)
| Chapter | File | Model | State |
|---|---|---|---|
| History | 01-history.md | Sonnet | done |
| Voice and performance | 02-voice.md | Sonnet | done |
| Sound, foley, and music | 03-sound.md | Sonnet | done |
| Writing, directing, and production | 04-writing-directing.md | Sonnet | done |
| The bible: words, rules, and a plan per surface | BIBLE.md | Opus | done |

## Phase 2: surfaces

Designed 2026-12-25 (Opus) from [BIBLE.md](../bible/BIBLE.md); C1 to C16 are its craft rules. Skills
followed: `learning-orientation-design`, with each batch naming the binding section it rests on or changes. The app was not run
for this plan: defects marked **confirmed** were seen in the code, and B2 by running `js/own-core.js`.

### How a batch runs
- One Sonnet builder per batch, in its own worktree, on every platform named. Read
  `docs/AGENT-BRIEF.md`, the batch, and the BIBLE rules it cites. At most two builders at once.
- "Platforms: all that record" means web, iPhone, iPad, Mac, and Android. TVs, the car, and the watch
  do not record.
- Write the design rule first, in the doc named, in the same change. Update `PARITY.md` and the version.
- Break each new test once and see it fail. Run `python3 tools/preflight.py`, then push.
- Android paths below start at `android/app/src/main/java/com/example/appname/`.
- Nothing in this loop submits to a store.

### The binding rules these rest on, quoted
- "On screen, words are a refusal, a warning, or a fact the person cannot find by looking." and "No
  AI-written lists or copy in the product: use data or a human editor." (AGENT-RULES, Design): B4, B7, B8, B15.
- "red only for recording; ink for the primary action" (AGENT-BRIEF, Decision 064): B4's warning is ink.
- "The recorder never shows a state that is not true of the microphone." (PLAYS-DESIGN §4.7): B4.
- "The app never writes, completes, or corrects a word." (PLAYS-DESIGN §13 rule 2): B2, B13.
- "The app never suggests who should read what" (PLAYS-DESIGN §12.4): B9 states a fact and stops.
- "A play with no sound keeps its timeline byte for byte." (PLAYS-DESIGN §4.2): B1, B10.
- "Defaults are UNVERIFIED: to set on a listening pass" (B32 §4.2): question 2.
- "the agent drafts store and asset words; the owner approves" (Decision 060, as LISTING-DRAFT states it): B16.

### Every surface

| Surface | What changes | Batch |
|---|---|---|
| Home | No change. Home has no doors (Decision 089), and its cards already carry the date and show | none |
| Search | No screen change now; sponsor search is under Later. Newly opened plays reach it by data | B17 |
| Series | Broadcast history | B11, B12 |
| Episode | Weekday, hour, Sustaining, Audition, Rehearsal | B3, B11, B12 |
| Player | Now Playing's episode facts match the episode page; the controls do not change | B12 |
| Radio | No change. It already plays a dated evening and shows its gaps | none |
| Record | A January shelf of plays newly in the public domain | B17 |
| Script reader | Distance cues drawn as cues; meanings for the words in this script | B5, B8 |
| Add a script | British and radio cues read as cues; two facts for the writer | B2, B13 |
| Casting | A fact when one person's two parts share a scene; device voices kept apart | B9 |
| Recording studio | Too loud and too quiet; the act for a distance cue | B4, B5 |
| Sound board | Music plays once; how to make a sound; Establish; Hide names | B1, B7, B10, B14 |
| Finished drama | Credits in order with Sound named; the file carries them | B6 |
| Library | No change. It lists what a person has; nothing in the craft asks for more | none |
| Classes and read together | One-tap notes, table-read time, Hide names | B13, B14 |
| TV | The episode and series facts in the TV's own layout; a finished drama's credits | B6, B12 |
| Car and watch | No change. A driver needs the show and title, which are there | none |
| Website | A page on the craft for teachers; the support page corrected | B3, B15 |
| Store listing | New draft words, not submitted | B16 |

### The batches, in order

**B1. A music cue plays once. Confirmed defect. S.** *State: built, 1.3.19*
- **A person notices:** adding a short piano cue plays it once, from its first note. Today every music
  cue becomes a bed: it loops, with a 1.5 second fade-in that hides its attack. All ten music cues in
  the pack are marked `loop: false`.
- **Craft:** C9, [sound §1.8](../bible/03-sound.md#18-music).
- **Build:** pass the cue's own `loop` flag from the board into `addSound`. `ambience`, or `music` with
  `loop: true`: a bed, as now. `music` with `loop: false`: the slot's default placement, no loop, no
  fades. Its lane stays music, so the music duck applies. Picking Bed by hand still
  works as it does today, loop included. Sounds already placed do not change.
- **Files:** `js/sound-core.js` (`addSound`), `js/sound-studio.js` (`add`, near line 566);
  `apple/Core/Plays/SoundBoard.swift`, `apple/Shared/SoundStudioViews.swift`; `plays/SoundCore.kt`,
  `ui/screens/SoundBoard.kt`.
- **Rule:** "A cue that is made to play once is placed to play once; only a sound its source marks as a
  loop starts as a bed." WEB-DESIGN §4.16 item 14a, PLAYS-DESIGN §4.2, B32 §3.3.
- **Test:** in `js/sound.test.js`, `SoundBoardTests.swift`, and `SoundCoreTest.kt`: a `loop: false`
  music cue on a cue line gives `at: after`, `loop: false`, `fadeInMs: 0`; an ambience still gives a
  looping bed. The Android `calm-prelude` case pins today's behavior and changes. The mix golden does not.
- **Platforms:** all that record. **Owner ruling:** no.

**B2. Add a script reads the cues people write. Confirmed defect. S.** *State: built, 1.3.19*
- **A person notices:** pasting a radio script with `FX: DOOR OPENS` or `GRAMS: THEME UP` gives sound
  cues. Today it gives two characters named FX and GRAMS.
- **Craft:** C12, [writing §1.2](../bible/04-writing-directing.md#12-radio-script-layout-then-and-now).
- **Build:** sound: `FX`, `F/X`, `F.X.`, `SPOT FX`, `ATMOS`. Music: `GRAMS`. Music only when the cue's
  text is all capitals: `BRIDGE`, `STING`, `SEGUE`, so a character named Sting keeps his lines. Change
  the empty field's three-line example to show the notation: `ANNA: Who is there.` /
  `SOUND: A KNOCK.` / `BEN: (OFF) Only me.` The person can still change any line on the parts page.
- **Files:** `js/own-core.js` (near line 375), `js/own-ui.js`; `apple/Core/Plays/OwnScript.swift` (near
  597), `apple/Shared/OwnScreens.swift`; `plays/OwnScript.kt` (near 442), `ui/screens/OwnAddScreen.kt`.
- **Rule:** PLAYS-DESIGN §13 rule 2: the list of cue words, the capitals rule, and the new example.
- **Test:** new cases in `catalog/tests/golden/own_script_parse.json`, which all three suites run: each
  word above, `STING: Hello there, I am a wasp.` staying a part, and the example itself giving two parts
  and one cue.
- **Platforms:** all that record. **Owner ruling:** no.

**B3. Two wrong facts. Confirmed defects. S.** *State: built, 1.3.19*
- **A person notices:** on Android the episode's date reads "Tuesday, May 25, 1943," as it does on the web
  and Apple. The support page stops telling Android users something out of date.
- **Craft:** C16. A weekday turns a date into a night.
- **Build:** `formatAirDateLong` uses `FormatStyle.LONG`, which has no weekday; use `FULL`. A month or a
  year alone stays as it is. `support/index.html` says Android "is not yet on Google Play": open the
  public Play listing first, and change the line only to what it shows that day.
- **Files:** `ui/Components.kt` (near line 285); `support/index.html`.
- **Rule:** ANDROID-DESIGN §4.4: "A full date on the episode page carries its weekday." Check that
  WEB-DESIGN, iOS-DESIGN, macOS-DESIGN, and tvOS-DESIGN say the same; add it where they do not.
- **Test:** a unit test that 1943-05-25 in US English gives "Tuesday, May 25, 1943," 1943-05 gives "May
  1943," and 1943 gives "1943."
- **Platforms:** Android phone and TV, website. **Owner ruling:** no.

**B4. A take that is too loud or too quiet says so. M.** *State: built, 1.3.19*
- **A person notices:** after a clipped take, "Too loud. Move back." After a faint one, "Too quiet. Move
  closer." The take is kept, and Again stands where it always does.
- **Craft:** C3, [voice §1.6](../bible/02-voice.md#16-takes-today). Asked for in
  `docs/research/11-recording-app-patterns.md` E27 and never built.
- **Build:** one pure function per language, `takeFault(loudness, clippedRuns)`. Too quiet: loudness
  under -40 LUFS, the point where `gain()`'s 24 dB limit can no longer bring a take to the -16 LUFS
  target. Too loud: two or more runs of three samples at 0.999 of full scale or higher, counted when the
  take is written. Too loud wins if both are true, and a take with no measured
  loudness is not judged. Nothing is stored that names a person. A performed
  sound cue is not judged: a soft cue may be right. Record six lines each on the bench iPhone, Pixel, and
  Mac (near, normal, far) and report the numbers before keeping -40.
- **Files:** `js/plays-core.js` (`micRefusal`), `js/plays-session.js`, `js/studio.js`;
  `apple/Core/Plays/PlayAudioMath.swift`, `RecordingSession.swift`, `apple/Shared/StudioViews.swift`;
  `plays/PlayAudioMath.kt`, `plays/RecordingSession.kt`, `ui/screens/StudioUi.kt`.
- **Rule:** new rule 8 in PLAYS-DESIGN §4.7, with both sentences and "never a number, never a block." Ink
  text, not red: red means recording.
- **Test:** made-up samples through all three suites: a square-topped sine gives too loud, a -45 LUFS
  take gives too quiet, a normal one and a quiet sound cue give nothing.
- **Platforms:** all that record, and the class seat. **Owner ruling:** no.

**B5. Distance is something you do. M. After B2.** *State: built, 1.3.20*
- **A person notices:** "(off)" and "(within)" in a speech look like a performance cue, not a stray word.
  On my own line the studio adds what to do: "Step back."
- **Craft:** C1, [voice §1.1](../bible/02-voice.md#11-one-microphone-many-actors).
- **Build:** a display-time function `micAct(piece)`, with no change to scripts or their revisions. It
  answers for a `mic` piece, and for a `direction` piece inside a speech whose whole text, folded, is on
  the list. `off`, `off mike`, `off mic`, `off stage`, `within`: "Step back." `coming in`, `fading on`,
  `approaching`: "Come in as you speak." `going off`, `fading`, `fading off`: "Move off as you speak."
  `filter`, `on phone`, `telephone`: drawn as a cue, with no act. Anything else: as today. "Without" is
  left out, because it usually means something else. The page draws the script's words with the
  platform's own icon beside them; the act shows only in the studio's status row, on my current line.
- **Files:** `js/plays-core.js`, `js/reader.js`, `js/studio.js`, `style.css`;
  `apple/Core/Plays/ScriptReading.swift`, `apple/Shared/PlaysScreens.swift`, `StudioViews.swift`;
  `plays/ScriptReading.kt`, `ui/screens/ReaderScreen.kt`, `StudioUi.kt`.
- **Rule:** PLAYS-DESIGN §2.7 (how a cue is drawn) and §2.9 (where the act shows), then the reader section
  of each platform's doc.
- **Test:** a new shared golden, `catalog/tests/golden/mic_acts.json`, run by all three: every word
  above, "(Without looking up.)" giving nothing, and "off" inside a longer direction giving nothing.
- **Platforms:** all that record. **Owner ruling:** no. The mix effect is question 1.

**B6. Credits, on the page and in the file. M.** *State: built, 1.3.20*
- **A person notices:** a finished ear drama lists its author, its parts in the order they first speak,
  and who made the sound. A copy sent to a friend shows the title and names in any music player.
- **Craft:** C15, [writing §1.5](../bible/04-writing-directing.md#15-roles-and-credits).
- **Build:** one `creditsOf(production, script)` per language, from data: title, author (or "Attributed
  to"), parts by first appearance, then Sound. A part read by a device voice is not credited. The web
  writes a title for Ogg only and nothing for M4A; no tag code was found on Apple or Android. Add
  `tagMp4(bytes, {title, artist, comment})`: `ilst` atoms inside `moov/udta/meta`, moving the `stco` and
  `co64` offsets when `moov` comes before `mdat`. Names in a file are the names shown in that ear drama.
  A class's file carries the title and author only (PLAYS-DESIGN §12.12, student privacy). For a
  published drama, first read whether the Worker's cast can hold Sound; if not, add it there under the
  consent already given for that person's takes. Director waits for question 3.
- **Files:** `js/plays-core.js`, `js/plays-encode.js`, `js/plays-ui.js` (`renderDrama`, `billRows`);
  `apple/Core/Plays/MixFile.swift`, `FinishedDramas.swift`, `apple/Shared/FinishedViews.swift`,
  `RecordedBlock.swift`; `plays/MixEncoder.kt`, `ui/screens/OpenPlaysScreens.kt`;
  `worker/src/plays-open.js`, `plays-archive.js`, `docs/WORKER.md`.
- **Rule:** PLAYS-DESIGN §2.14 (the file carries its credits) and §11.5 (their order).
- **Test:** tag a small file in each language and read the title, names, and first audio frame back; a
  class production's file must hold no seat name. `worker/test/plays-open.test.js`: a Sound performer is
  listed only with consent.
- **Platforms:** all that record. TVs show the longer credits. **Owner ruling:** no.

**B7. Make it yourself. M.** *State: built, not yet released*
- **A person notices:** searching the sound board for "horse" finds no hoofbeats, and shows how a 1939
  sound man made them with coconut shells, with the book and year, beside the Record button.
- **Craft:** C6, [sound §1.3](../bible/03-sound.md#13-how-each-classic-effect-was-made). It teaches the
  making, not the fetching.
- **Build:** one file for B7, B8, and B15: `catalog/plays/craft-words.json`, shipped the way
  `castable-scripts.json` is. `books`: key, author, title, year, evidence (from BIBLE §5). `passages`:
  id, book, page, page-image URL, exact text, and `matches`, the search words it answers. Start with
  footsteps, hooves, snow, fire, and attics and cellars. On the board, a search or category that matches
  shows at most one passage, under the results or in the empty state, above Record it. No match, nothing.
  Open each page image and compare the words before adding a row.
- **Files:** `js/sound-core.js`, `js/sound-studio.js` (empty state near line 753);
  `apple/Core/Plays/SoundBoard.swift`, `apple/Shared/SoundStudioViews.swift`; `plays/SoundCore.kt`,
  `ui/screens/SoundBoard.kt`; `docs/CATALOG-CONTRACT.md`.
- **Rule:** WEB-DESIGN §4.16 item 14a and each platform's sound board section: "At most one quoted
  passage, only where the search or category asks for it, always with author, book, and year."
- **Test:** `catalog/tests/test_craft_words.py`: every passage names a book that was published in 1930 or
  earlier or carries a registration and a dated renewal search, and has a page-image URL; a fixture
  quoting a renewed book fails. Each client: "horse" returns the hooves passage, "zebra" returns none.
- **Platforms:** all that record. **Owner ruling:** no.

**B8. The words in this script. M. After B7.** *State: building*
- **A person notices:** Contents gains **Words**, listing only the stage and radio words this script uses,
  each with a meaning from 1913 or 1946. Selecting "exeunt" offers **Meaning**.
- **Craft:** C13, [writing §1.3](../bible/04-writing-directing.md#13-stage-script-words-a-play-reader-meets).
  In the library's 1,186 plays, *aside* appears in 696 and *exeunt* in 351.
- **Build:** add `words` to `craft-words.json`: term, forms (`exeunt`, `exeunt omnes`), book, exact
  definition. `wordsIn(script)` looks only in directions, cues, and speaker lines, never in what a
  character says. A script with none shows no entry. Nothing is underlined on the page. A word with no
  sourced definition (R., L.C., omnes, manet, upstage) is left out, not written by us.
- **Files:** `js/reader-core.js`, `js/reader.js`, `js/marks.js`; `apple/Core/Plays/ScriptReading.swift`,
  `apple/Shared/ScriptReader.swift`, `ReaderMarks.swift`; `plays/ScriptReading.kt`,
  `ui/screens/ReaderScreen.kt`, `ReaderMarks.kt`.
- **Rule:** PLAYS-DESIGN §2.7, a new rule: where Words lives, that it is absent when empty, and that a
  meaning is always quoted with its source.
- **Test:** a shared golden, `catalog/tests/golden/script_words.json`: a direction "Exeunt." lists it, a
  character saying "exit" does not, and a script with none gives an empty list.
- **Platforms:** all with the reader (web, iPhone, iPad, Mac, Android). **Owner ruling:** no.

**B9. Two parts, two voices. M.** *State: built, not yet released*
- **A person notices:** holding a second part that speaks in a scene with the first shows "Both speak in
  Act II, Scene 1." Device voices stop doubling up inside a scene when another choice exists.
- **Craft:** C2, [voice §1.7](../bible/02-voice.md#17-character-voices-doubling-narrating-accents).
- **Build:** `sharedScenes(script, a, b)` over `sectionsOf`. Show the first shared scene, and "and 2 more"
  if there are others. Stay quiet when the script has one scene, or when one person holds every speaking
  part. It never blocks or suggests. Auto-cast: once each voice has been used, give a part the voice whose
  parts share the fewest scenes with it, ties by today's order.
- **Files:** `js/plays-core.js`, `js/voice-cast.js` (near line 206), `js/plays-ui.js`, `js/class-ui.js`;
  `apple/Core/Plays/VoiceCast.swift`, `ReadClass.swift`, `apple/Shared/VoiceCastViews.swift`;
  `plays/ReadClass.kt`, `plays/VoiceCast.kt`, `ui/CastUi.kt`.
- **Rule:** PLAYS-DESIGN §2.8 (reuse order) and §12.4 (the fact on the casting board).
- **Test:** new cases in `catalog/tests/golden/voice_register_cast.json`: three voices and five parts in
  two scenes give no shared voice inside a scene where that is possible. Existing cases stay the same.
- **Platforms:** all that record. **Owner ruling:** no.

**B10. Establish the place. M.** *State: building*
- **A person notices:** a bed can play alone for two, three, or four seconds before the first line, so
  the storm is heard before anyone speaks.
- **Craft:** C7, [sound §1.5](../bible/03-sound.md#15-ambience-walla-spot-effects-and-layering).
- **Build:** a bed gains `establishMs`: 0, 2000, 3000, or 4000, default 0. The timeline starts the bed
  where it would have started, and its line that much later; everything after moves with it. When the
  slot is a cue row with no take, the next spoken line is the one that waits. The computed
  duck needs no change, since no voice sounds yet. On the board, **Establish** (Off, 2 s, 3 s, 4 s) sits
  with Start and shows for a bed only. Live listening waits the same time. `sound.json` carries the field.
- **Files:** `js/plays-core.js` (`buildTimeline`, near line 870), `js/sound-core.js`, `js/sound-studio.js`;
  `apple/Core/Plays/MixTimeline.swift`, `MixSound.swift`, `SoundBoard.swift`,
  `apple/Shared/SoundStudioViews.swift`; `plays/MixTimeline.kt`, `MixSound.kt`, `SoundCore.kt`,
  `ui/screens/SoundBoard.kt`; `worker/src/plays-archive.js`.
- **Rule:** B32 §3.3 and §4.1, PLAYS-DESIGN §4.2.
- **Test:** a new case in `catalog/tests/golden/mix_sound.json`: with 3000, the line starts 144,000 frames
  later at 48 kHz and the bed does not move. Every existing case stays byte for byte.
- **Platforms:** all that record. **Owner ruling:** not for Establish. The duck's depth is question 2; do
  not change it here.

**B11. Broadcast facts, in the data. M. Pipeline only.** *State: built, not yet released*
- **A person notices:** nothing until B12.
- **Craft:** C16, [history §3.1](../bible/01-history.md#31-derived-from-data-no-writing-needed).
- **Build:** for each episode, `air_time` ("20:00", Eastern), `air_minutes`, and `sustaining`, only when
  exactly one US run covers a full date and its weekday agrees. For each series, `runs`: start, end,
  weekday, time, network, and sponsor or sustaining, US rows with a day and time only. `recording_kind`:
  `audition` or `rehearsal`, only from a label in the source's title ("Audition," "(rehearsal)"), never
  from a plot. Re-count on the current catalog and report beside BIBLE §4.1. Run
  `bash tools/catalog_dryrun.sh` and every client suite that reads these files before merging.
- **Files:** `catalog/tools/sponsors.py`, `build_projection.py` (near line 957), `build_web_projection.py`,
  `docs/CATALOG-CONTRACT.md`.
- **Rule:** CATALOG-CONTRACT §3.1: the three conditions, and "no fact is better than a likely one."
- **Test:** fixtures in `catalog/tests/test_projection.py` and `test_web_projection.py`: a matching run
  gives the time; a wrong weekday, two runs, a UK run, or a month-only date gives nothing; a "Sustained"
  run gives `sustaining` and no sponsor; an episode titled "The Audition" gets no kind.
- **Platforms:** data for all. **Owner ruling:** no.

**B12. A broadcast was a night. M. After B11 publishes.** *State: open*
- **A person notices:** "Tuesday, May 25, 1943 · 8:00 PM ET · CBS · Sustaining." A show's page has
  **Broadcast history**, one row per run.
- **Craft:** C16, [history §1.4](../bible/01-history.md#14-who-paid-sponsored-and-sustaining).
- **Build:** the facts join today's facts line in this order: date, time, network, sponsor or Sustaining,
  length; absent facts leave no gap. Audition and Rehearsal join the labels that already say "Armed Forces
  Radio rebroadcast." Broadcast history follows About, closed by default where the platform has a native
  disclosure, and is absent when empty. A row: "1943 to 1947 · CBS · Thursdays, 8:00 PM ET · Roma Wines."
- **Files:** `js/api.js` (near line 420), `js/app.js` (`renderShow`, episode), `tv.js`;
  `apple/Core/Catalog/GrammarRules.swift`, `CatalogDatabase.swift`, `apple/Shared/ListScreens.swift`,
  `apple/tvOS/ContentView_tvOS.swift`; `data/GrammarRules.kt`, `data/CatalogDatabase.kt`,
  `ui/screens/EpisodeScreen.kt`, `SeriesScreen.kt`.
- **Rule:** the episode and series sections of WEB, iOS, macOS, tvOS, and ANDROID-DESIGN: the order above,
  and that the hour always says ET.
- **Test:** each client's facts function from one fixture: all facts in order; no time gives no gap; an
  older catalog without the columns still opens.
- **Platforms:** web, iPhone, iPad, Mac, Apple TV, Android phone and TV, web TVs. Roku only if its episode
  page already draws a facts line. **Owner ruling:** no.

**B13. The director's desk. M.** *State: open*
- **A person notices:** asking for a take again offers one-tap notes: Slower, Faster, Louder, Softer,
  Closer, Farther, Once more. A table read shows "12:40 of about 30 min." A writer sees "Scene 2 has 9
  speaking parts" and "No one says Ben's name."
- **Craft:** C4 and C14, [voice §2](../bible/02-voice.md#2-their-words),
  [writing §1.1](../bible/04-writing-directing.md#11-writing-for-the-ear).
- **Build:** a chip puts its word in the note field, where the teacher can add to it; the note is sent as
  today, with no Worker change. The table-read time is the room's own elapsed time against
  `minutesOf(script)`; no color and no "over." The writer's facts sit at the foot of the parts page: a
  scene with more than six speaking parts (Crews 1946, p. 367), and a part whose name no other part speaks
  in any scene they share. Skip parts named Announcer, Narrator, or Voice, and any with a number.
- **Files:** `js/class-ui.js` (near line 579), `js/read-ui.js`, `js/own-core.js`, `js/own-ui.js`;
  `apple/Shared/ClassReviewViews.swift`, `ReadViews.swift`, `OwnPartsScreen.swift`,
  `apple/Core/Plays/OwnScript.swift`; `ui/screens/ClassReviewRow.kt`, `ReadScreens.kt`,
  `OwnPartsScreen.kt`, `plays/OwnScript.kt`.
- **Rule:** PLAYS-DESIGN §12.4 (note words), §12.3 (the time), and §13 rule 3 (facts, never advice).
- **Test:** shared cases in `own_script_ops.json` for both facts and for the skipped names; a class test
  that a chip followed by typing sends both.
- **Platforms:** all that record. **Owner ruling:** no.

<<<<<<< HEAD
**B14. Hide names. S.** *State: built, not yet released*
=======
**B14. Hide names. S.** *State: built*
>>>>>>> 41ab6660 (Hide names on the sound board (bible B14))
- **A person notices:** a **Hide names** switch on the sound board. Rows read "Sound 1," "Sound 2"; play
  one, say what it is, then show its name. A class can do it from one screen.
- **Craft:** C11, [sound §1.7](../bible/03-sound.md#17-how-a-listener-reads-a-sound).
- **Build:** a view state, off each time the board opens, never stored or scored. With names hidden, the
  search field and category names step aside, and screen readers hear the number too.
- **Files:** `js/sound-studio.js`; `apple/Shared/SoundStudioViews.swift`; `ui/screens/SoundBoard.kt`.
- **Rule:** WEB-DESIGN §4.16 item 14a and each platform's sound board section.
- **Test:** with the switch on, no row's text or accessible name holds a cue title; showing one name
  leaves the rest hidden.
- **Platforms:** all that record. **Owner ruling:** no.

**B15. A page on the craft, for teachers. M. After B7.** *State: open*
- **A person notices:** eardrama.org has a page to teach from: how radio people acted, made sound, wrote,
  and directed, in their own words; a script layout to print; a dated timeline with links to hear it.
- **Craft:** C6, C11, and C14; BIBLE §4.2 and §5. `/schools` today holds only the student data addendum.
- **Build:** `craft/index.html`, static, four sections of quotations from `craft-words.json`, each with
  author, book, year, and page link. The print layout is a blank numbered form plus a few lines from a
  cleared radio play in the library (*Caesar Rodney's Ride*, `gut-28051`), not lines we wrote. A timeline
  entry is a date, a name, and a source someone opened, plus **Hear it** only where the catalog serves
  that broadcast. Link it from `/schools` and the site footer. The apps do not link to it.
- **Files:** `craft/index.html`, `schools/index.html`, `js/site.js`, the sitemap if there is one (PR #60
  touches search and previews; merge after it or on top of it).
- **Rule:** WEB-DESIGN §4: a site page may teach; every sentence over a heading's length is quoted.
- **Test:** `tools/test_craft_page.py`: each quotation matches its row in `craft-words.json` exactly, each
  timeline entry has a source link, and any other paragraph over 20 words fails.
- **Platforms:** website. **Owner ruling:** no.

**B16. Store words, drafted. S.** *State: open*
- **A person notices:** nothing until the owner approves (Decision 060). The draft then says a person can
  perform the sound effects, not only pick them, and names "old-time radio," "radio drama," and "audio
  drama."
- **Craft:** C6 and C15, BIBLE §3 and §4.3.
- **Build:** rewrite the App Store and Play drafts. Correct stale words ("On the Air" as a place) and
  numbers: the live manifest of December 24, 2026 lists 68,787 episodes and 3,925 series. No "first," no
  "died," no "public domain" for recordings.
- **Files:** `docs/store/LISTING-DRAFT.md`, `docs/store/` drafts for Play. Nothing is submitted.
- **Rule:** the draft's own "Rules the words keep," plus BIBLE §4.3.
- **Test:** a check that each field is within its store's length and holds none of the banned claims; it
  fails on today's "On the Air."
- **Platforms:** store listings. **Owner ruling:** the owner approves the words, as always.

**B17. New to the public domain. M. On or after January 1, 2027.** *State: waiting on the date*
- **A person notices:** each January, Record has a shelf of plays that entered the public domain that year.
- **Craft:** BIBLE §5: the rights line "moves every 1 January."
- **Build:** harvest 1931 stage and radio plays through the existing gate (`script_rights.py`). The shelf
  is a rule over publication year (this year less 96), titled by year ("Published in 1931"), shown in
  January to March, and absent when empty. Then add Dixon, *Radio Writing*, to `craft-words.json`.
- **Files:** `catalog/tools/script_rights.py` and the harvest, `js/find-core.js`,
  `apple/Core/Plays/FindCore.swift`, Android's `plays/FindCore.kt`, and each Record screen.
- **Rule:** PLAYS-DESIGN §3 and each platform's Record section.
- **Test:** a 1931 play is refused with the clock at December 31, 2026 and accepted on January 1, 2027;
  the shelf is absent in April.
- **Platforms:** all that record. **Owner ruling:** no.

### Later, with the reason
- **Search by sponsor:** needs the web index and both native searches changed; do it once B12 shows the
  names are clean.
- **Heard on the radio** (a play linked to its broadcast): title alone matches the wrong play, and how
  often an episode credits its author is not measured.
- **Music sorted by job:** the pack has ten piano cuts and no true stings. Find cleared music first.
- **Closing credits read aloud:** after B6 proves the list.
- **More reader marks** (rising, falling, throw away): six marks exist; wait for someone to ask.
- **A second full performance, First and Repeat:** large, and Record again already keeps both takes.

## Ticks

- 2026-12-25 8:40 AM: B1 to B4 built by three Sonnet builders, integrating as 1.3.19. Found on the way and fixed: live listen ducked music less than the export; a compiler warning. Found and queued as F2 (before B5): Android live listen never stops a looping Under sound; Apple exports unbedded ambience in the music lane; Apple and Android live listen skip loudness normalization.

- 2026-12-25 10:40 AM: 1.3.19 (B1 to B4) in pull request #75; its layout gate caught a stale expected example and a date the calendar lacks (1939-02-29), both fixed. 1.3.20 (live-listen fixes, B5, B6) assembled. Seen while building B6, not fixed: published credits keep cast-sheet order, not speaking order; sound-board performances are not uploaded, so published credits omit those performers; no bundled castable script has a sound cue.

- 2026-12-25 11:35 AM: B7, B9, and B11 on bible/batch-3; local checks pass for B7 and B9. Before B12 shows an hour: confirm `program_runs` times are Eastern (B11 took that from BIBLE and did not verify it). Seen by B11: sponsors carry into later runs in `program_runs`; "C. I. A." as a sponsor on Hello Americans; a Big Town title shows raw upload notes.

## Questions for the owner
Every batch above can be built without these answers.

1. **Should the mix be able to make a voice sound far away or on a telephone?** The sound board design
   left effects out.
   - (a) Not yet: ship "Step back" (B5) and see whether people ask. *Recommended: acting it is the craft.*
   - (b) Telephone only, since a body cannot do it.
   - (c) Near, Far, and Telephone, off by default, on each line.
2. **Should music and beds sit lower under voices?** Today they are about 16 dB under; the accessibility
   mark is 20. The builder will render the same scene both ways for you to hear.
   - (a) Lower them for every ear drama, unless someone set the level by hand. *Recommended: speech leads.*
   - (b) Lower them for new ear dramas only.
   - (c) Leave them.
3. **Should a published ear drama name its director?** Today only performers are named, and the consent
   words cover their takes.
   - (a) Yes, when the director ticks it while publishing, under the name they choose. *Recommended:
     everyone who made it is named if they agree.*
   - (b) Yes, always, as part of publishing.
   - (c) No.
