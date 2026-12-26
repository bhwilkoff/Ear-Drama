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

**B1. A music cue plays once. Confirmed defect. S.** *State: merged, 1.3.19*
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

**B2. Add a script reads the cues people write. Confirmed defect. S.** *State: merged, 1.3.19*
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

**B3. Two wrong facts. Confirmed defects. S.** *State: merged, 1.3.19*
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

**B4. A take that is too loud or too quiet says so. M.** *State: merged, 1.3.19*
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

**B5. Distance is something you do. M. After B2.** *State: merged, 1.3.20*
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

**B6. Credits, on the page and in the file. M.** *State: merged, 1.3.20*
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

**B7. Make it yourself. M.** *State: merged, 1.3.20*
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

**B8. The words in this script. M. After B7.** *State: merged, 1.3.21*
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

**B9. Two parts, two voices. M.** *State: merged, 1.3.20*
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

**B10. Establish the place. M.** *State: merged, 1.3.21*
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

**B11. Broadcast facts, in the data. M. Pipeline only.** *State: merged, 1.3.20*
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

**B12. A broadcast was a night. M. After B11 publishes.** *State: merged, 1.3.22*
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

**B13. The director's desk. M.** *State: merged, 1.3.21*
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

**B14. Hide names. S.** *State: merged, 1.3.20*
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

**B15. A page on the craft, for teachers. M. After B7.** *State: merged, 1.3.21*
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

**B16. Store words, drafted. S.** *State: drafted, waiting on the owner*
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

**B17. New to the public domain. M. On or after January 1, 2027.** *State: built, 1.3.23; not seen on a device*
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

## Round 2

Designed 2026-12-25 (Opus). The owner said the bible holds much more documented work than round one built.
Every unbuilt proposal in the four chapters was checked against the code, so nothing here is built already.
The app was not run: **confirmed** means read in the code, and a count marked *October copy* was measured on
the local October 2026 catalog and must be counted again by the builder. "How a batch runs" and the rules
quoted above hold here too. Batches are ranked by what a person would notice.

### More binding rules these rest on, quoted
- "No client re-derives, re-audits, re-matches, re-ranks, or re-hosts anything in this catalog"
  (CATALOG-CONTRACT): B20 and B25 to B28 add a field first, then draw it.
- "Only the leader moves the cursor" and "nothing listens to the room to guess where people are"
  (PLAYS-DESIGN §12.1): B22, B23.
- "Several phones playing aloud: Prevented: in a room only the screen speaks" (§12.6): B22 and question 4.
- "The app never writes, completes, or corrects a word." (§13 rule 2): B24, B29.
- One file a line on archive.org, because one mixed file "would hold every voice in one file nobody could
  take back alone" (§11): B18, B21.
- Timing "comes from the source, never from a guess" (R3e): B19 lights a line, never a word.
- Home has no doors (Decision 089). Library is the settings home. The TVs, the car, and the watch do not record.

### Every surface, round 2

| Surface | What changes | Batch |
|---|---|---|
| Home | No change. No doors, and the bible asks for nothing there | none |
| Onboarding | No change. One offer of voices (Decision 090); tips and walkthroughs were refused | none |
| Search | Sponsors are found; writers, directors, sound, and music people join Voices | B26, B27 |
| Series | A run opens its episodes; its sponsor opens a page | B25, B26 |
| Episode | That night's schedule; the play it was made from; what Sustaining means | B20, B28, B32 |
| Player | The words follow the voice; that night in order | B19, B20 |
| Radio | No change. It is already a schedule. B20 borrows its form | none |
| Record | Tiles show the play's first lines | B36 |
| Play page | Hear it on the air; print | B24, B28 |
| Script reader | Line numbers; print my part | B24 |
| Studio and microphone check | Crowd takes; credits read aloud; where to hold the phone | B21, B29, B33 |
| Sound board and mix | Scene changes; hoofbeats, gavel, true stings | B30, B35 |
| Finished drama | Its sound is heard; the closing credits are spoken | B18, B29 |
| Reading together, classes | Everyone parts; live sound; the director's hand signs | B21, B22, B23 |
| Apple TV, Android TV, web TV | Captions; that night's schedule; a play heard from the couch; sound in finished dramas | B18, B19, B20, B31 |
| Mac | Print with Command-P; number keys for live sound and signs | B22, B23, B24 |
| Roku | A channel that plays | B37 |
| CarPlay, Android Auto, watch | No change. A driver needs the show and title. CarPlay waits on Apple | none |
| Library, empty states | No change found in the bible. B26 and B27 bring their own empty states | none |
| Website | Hand signs, voice care, cue sheet, safe materials; a shared link names the night | B20, B34 |

### The batches, in order

**B18. A finished ear drama keeps its sound. Confirmed defect. L.** *State: built, 1.3.23; not seen on a device*
- **A person notices:** a published ear drama plays with the storm, the door, and the music its maker
  placed. Today it is voices only, one line file after another, on every platform. The publish sheet says
  "Your own sounds stay on this device. The published play leaves them out," as if the others go. None do.
- **Craft:** C6 and C7, [sound §1.5](../bible/03-sound.md#15-ambience-walla-spot-effects-and-layering).
- **Build:** batch P of B32 (§4.4), designed and never built: `plays-archive.js` and `plays-open.js` hold no
  sound at all. (1) Publishing sends the production's `sound` block with own sounds removed and each used
  cue's manifest row (source, license, evidence). The Worker checks its shape, size, and that every cue is a
  pack cue, then writes `sound.json` to the item. (2) Performed cues (the Sound part's takes) go up as line
  files like any take, under the same consent; the credits then name Sound. (3) The finished listing carries
  each line's length and the block. (4) Every player builds the timeline with its own `buildTimeline`, so
  gaps, Before, After, beds, Establish, and the duck match the maker's mix. A cue that cannot be fetched is
  named on the page and the voices play on. An item with no `sound.json` plays as today.
- **Files:** `worker/src/plays-archive.js`, `plays-open.js`, a new migration, `docs/WORKER.md`;
  `js/plays-share.js`, `js/plays-ui.js` (`takePlayer`, `renderDrama`); `apple/Core/Plays/PlaysShare.swift`,
  `FinishedDramas.swift`, `apple/Shared/SharedPlaysViews.swift`, `FinishedViews.swift`,
  `apple/tvOS/SharedPlaysScreen_tvOS.swift`; `plays/PlaysShare.kt`, `OpenPlays.kt`,
  `ui/screens/OpenPlaysScreens.kt`, `SharedPlaysScreens.kt`.
- **Rule:** PLAYS-DESIGN §11 (Publishing, The uploader): what `sound.json` holds and what never leaves the device.
- **Test:** `worker/test/archive.test.js`: a planted own sound is refused and never sent; a performed cue
  waits for its performer's consent. Each client: a fixture item with one Before cue and one bed gives the
  same frames as `mix_sound.json`. Then publish one drama with a cue and play it on the web, a phone, and a TV
  (ask the owner before a run with sound).
- **Platforms:** publishing on all that record; playing on those and every TV but Roku. **Owner ruling:** no.

**B19. The words follow the voice. L.** *State: built, 1.3.25; not seen on a device*
- **A person notices:** while an episode plays, its transcript keeps the line being said lit and in view. Tap
  a line to hear it from there. A TV shows two lines under the picture.
- **Craft:** C8, speech leads: what is said must be understood. R3e
  (`docs/research/design/R3e-read-along.md`) says how to follow. It opens old, noisy recordings to people who are deaf or learning English.
- **Build:** the times exist: archive.org's `.vtt` beside each shown `.txt`, already read by
  `transcriptCues` on web, Apple, and Android for Cast by Ear. Light the line, never a word. Follow only when
  the copy playing is the copy the transcript was made from; on another version the text stays still. A
  touch to scroll stops following, and **Back to the line** returns, as Read along. No times: the plain
  transcript as today. It stays named "Automatic transcript" and stays behind its gate (R16). On a TV,
  **Captions** joins the options row, off by default and remembered; the full reader follows by paragraph.
  Before building, sample 300 shown transcripts: count how many have times, and compare ten by ear.
- **Files:** new `js/transcript.js`, hooks in `js/app.js` (`transcriptBlock`, the player), `tv.js`, `tv.css`;
  `apple/Shared/TranscriptViews.swift` (holds the TV reader too), a new
  `apple/Core/Catalog/TranscriptFollow.swift`, `apple/tvOS/ContentView_tvOS.swift` (options row only);
  `ui/screens/TranscriptScreen.kt`, `Player.kt`, a new `data/TranscriptFollow.kt`.
- **Rule:** the transcript section of each platform's doc (WEB §4.5, iOS §4.7, tvOS §4.7 and §11.5,
  ANDROID §4.7, macOS's own): what is lit, when it stops, and that a missing time is never guessed.
- **Test:** a shared golden, `catalog/tests/golden/transcript_follow.json`: cues and a clock give the line;
  a gap keeps the last line; a seek back moves it; a second version gives none.
- **Platforms:** web, iPhone, iPad, Mac, Android phone, Apple TV, Android TV, web TV. **Owner ruling:** no.

**B20. The night, in order. M.** *State: built, 1.3.23; not seen on a device*
- **A person notices:** an episode shows its evening as a schedule: "7:00 PM Newly Discovered Casebook of
  Sherlock Holmes," "8:30 PM Fred Allen," this episode marked in its place. A shared link reads "Sunday,
  November 7, 1948, 8:30 PM ET, NBC."
- **Craft:** C16, [history §3.1](../bible/01-history.md#31-derived-from-data-no-writing-needed).
- **Build:** "That night on the radio" shows only in Now Playing today, with no hours, sorted by series on the
  web and by network elsewhere (confirmed). Sort by `air_time`, then network, then name on every platform;
  those with no hour follow, under no invented time. Put it on the episode page too. Keep the cap of 12, then
  **All of that night**. On a TV it is one shelf of cards, the hour first, as Stations. Share cards gain
  weekday, hour, network, and sponsor or Sustaining. *October copy:* 4,112 dates have two or more hours,
  2,355 have three, and 565 have five.
- **Files:** `catalog/tools/build_web_projection.py`, `build_share_pages.py`, `docs/CATALOG-CONTRACT.md` §3.3b;
  `js/api.js` (`sameDay`), `js/app.js`, `tv.css`; `apple/Core/Catalog/CatalogDatabase.swift`,
  `apple/Shared/NowPlayingPeople.swift`, `ListScreens.swift`, `apple/tvOS/ContentView_tvOS.swift`;
  `data/CatalogDatabase.kt`, `ui/NowPlayingPeople.kt`, `ui/screens/EpisodeScreen.kt`. Build on top of PR #60.
- **Rule:** CATALOG-CONTRACT §3.3b (one order for all) and each doc's episode section.
- **Test:** one fixture night in `test_web_projection.py` and both native suites: same order everywhere, the
  episode itself marked once, a night of one drawn nowhere. `test_share_pages.py`: the description's facts.
- **Platforms:** all but Roku, car, and watch. **Owner ruling:** no.

**B21. A crowd is several voices. L.** *State: planned*
- **A person notices:** on a part named ALL, CROWD, or SOLDIERS, **Add a voice** records the line again on
  top, up to six times, and it sounds like a crowd. In a reading, an Everyone part lights for everybody.
- **Craft:** [sound §1.5](../bible/03-sound.md#15-ambience-walla-spot-effects-and-layering), walla: a crowd is
  performed. *October copy:* 514 of 1,186 plays have a group part; 276 have one named ALL.
- **Build:** `groupPart(name)`, one word list in one golden. Studio: after a kept take on a group part,
  **Add a voice**. The layers are summed, held under the peak ceiling, and written as one take; each layer
  stays on the device with **Remove last voice**. The mix, sharing, consent, and one file a line do not
  change. Reading: the leader marks a group part **Everyone** (R3c §4.3, designed and never built); each
  reader's own page treats its lines as theirs. Table read and Rehearse only. In Record the leader's device
  records it. The app never marks a part by itself.
- **Files:** `js/plays-core.js`, `js/plays-session.js`, `js/studio.js`, `js/read-core.js`, `js/read-ui.js`,
  `js/class-ui.js`; `apple/Core/Plays/RecordingSession.swift`, `ReadCore.swift`,
  `apple/Shared/StudioViews.swift`, `ReadViews.swift`; `plays/RecordingSession.kt`, `ReadCore.kt`,
  `ui/screens/StudioUi.kt`, `ReadScreens.kt`; `worker/src/read-protocol.js`, `read-rooms.js`.
- **Rule:** PLAYS-DESIGN §2.9 (layers), §12.2 and §12.3 (Everyone).
- **Test:** golden `group_parts.json` ("ALL" yes, "ALLAN" no, "BOTH" yes). Three summed layers stay under the
  ceiling and give one take id. `read-golden.json`: an Everyone line is next for each reader, held by none.
- **Platforms:** all that record. **Owner ruling:** no.

**B22. Work the sound in a reading. L.** *State: built, 1.3.25; not seen on a device*
- **A person notices:** someone in a table read takes **Sound** and gets big pads for this scene: thunder,
  door, bell. They press one when they hear the line, and the room hears it.
- **Craft:** C6, [sound §1.2](../bible/03-sound.md#12-live-effects-and-recorded-discs): the sound man worked live, on cue.
- **Build:** a Sound seat holds pads from the pack: first the cues the production places in this scene, in
  script order, then any the holder adds (12 a scene at most, own sounds excluded). A press sends the cue id,
  and the shared screen plays it at once. **Stop** fades what is sounding. With no screen in the room, the
  pads are off and say "Add a screen to hear them," until question 4 is answered. Table read and Rehearse
  only: pads during a take stay out (B32 §3.5). Nothing is recorded or stored. The screen fetches the
  scene's pads when the scene starts.
- **Files:** `worker/src/read-protocol.js`, `read-rooms.js`, `docs/WORKER.md`; `js/read-core.js`,
  `read-session.js`, `read-ui.js`; `apple/Core/Plays/ReadCore.swift`, `ReadSession.swift`,
  `ReadScreenView.swift`, `apple/Shared/ReadViews.swift`; `plays/ReadCore.kt`, `ReadSession.kt`,
  `ui/screens/ReadScreens.kt`, `ReaderRoom.kt`.
- **Rule:** PLAYS-DESIGN §12.2 (a new role) and §12.3 modes 1 and 2. §12.6's "only the screen speaks" stays.
- **Test:** `read-golden.json`: only the Sound seat's press is accepted; a press in Record is refused; a
  thirteenth pad is refused. On devices: press to sound on a TV under 300 ms, ten presses, reported.
- **Platforms:** pads on all that record (number keys on web and Mac); heard on Apple TV, Android TV, and any
  `?screen` browser. **Owner ruling:** no. Question 4 only widens it.

**B23. The director's hand signs. M. After B22.** *State: planned*
- **A person notices:** the leader presses **Louder**, and the reader now speaking sees a hand sign at the
  edge of the page. Nobody else sees it, and nothing makes a noise.
- **Craft:** C4, [voice §2](../bible/02-voice.md#2-their-words): the signs directors used in 1944, because no one could talk on the air.
- **Build:** eight signs from the chapter's table: Slower, On time, Closer, Back, Louder, Softer, Good, Stop.
  Each is a drawn hand and its one word. It goes to the holder of the current line, or a reader the leader
  picks. It fades in 4 seconds, the next replaces it, and it is never kept or counted. Sent at most once a
  second. A screen reader says the word once. Not offered in Record, where a take is live.
- **Files:** B22's, and eight drawings in each platform's icon set. Draw them from Crews's words, and trace nothing.
- **Rule:** PLAYS-DESIGN §12.3: who sends, who sees, how long; "never a score, a rating, or a remark on an accent."
- **Test:** `read-golden.json`: a sign from a reader is refused; it reaches one device; a late joiner's
  snapshot holds none. Look at all eight at 375 px, light and dark.
- **Platforms:** all that record. **Owner ruling:** no.

**B24. Print the script, or just my part. L.** *State: built; not seen on a device or on paper*
- **A person notices:** **Print** on a play or on my own script gives a radio script: numbered lines, names in
  capitals, sound cues at the margin. **My part** gives only my lines, each with the line before it. "Take it
  from line 214" works, because the reader and the room show the same numbers.
- **Craft:** [writing §1.2](../bible/04-writing-directing.md#12-radio-script-layout-then-and-now) and "sides" in
  [§2](../bible/04-writing-directing.md#2-their-words). Paper is right where phones are not allowed.
- **Build:** one `printPages(script, {part, cast})` per language gives rows: number, speaker, text, cue. A
  number is the line's place in the whole script, so mine match everyone's. A speech never splits across pages
  unless it is longer than one. The foot has title and page. Cast names appear beside parts only when this
  device holds them. Words are the script's own, unchanged. The reader's **Aa** panel gains **Line numbers**,
  off by default; a reading shows them always, and the leader can jump to one.
- **Files:** new `js/print-core.js` and `js/print-ui.js`, `js/reader.js`, `style.css`; new
  `apple/Core/Plays/PrintPages.swift` and `apple/Shared/ScriptPrintViews.swift`,
  `apple/Shared/ScriptReader.swift`, the Mac's File menu; new `plays/PrintPages.kt` and `ui/ScriptPrint.kt`,
  `ui/screens/ReaderScreen.kt`.
- **Rule:** PLAYS-DESIGN §2.7 (numbers) and a new §2.17 (print), then each platform's reader section.
- **Test:** golden `print_pages.json`: page breaks, a sides page with its cue line, a play with no cues. Then
  print a real play to PDF on each platform and read it.
- **Platforms:** all that record. **Owner ruling:** no.

**B25. A show's history opens. M.** *State: planned*
- **A person notices:** "1943 to 1947 · CBS · Thursdays, 8:00 PM ET · Roma Wines" is a row you can press, and
  it opens the broadcasts that survive from that run, with their count.
- **Craft:** C16, [history §1.4](../bible/01-history.md#14-who-paid-sponsored-and-sustaining).
- **Build:** today each row is plain text (confirmed). The pipeline adds `count` and the first episode to each
  run. A row with episodes narrows the show's own list to those dates and heads it with the row's words;
  **All episodes** clears it. A row with none stays plain. On a TV the rows take focus.
- **Files:** `catalog/tools/broadcast.py` (`series_runs`), `docs/CATALOG-CONTRACT.md`; `js/app.js`
  (`historyBlock`), `apple/Shared/SourcePages.swift`, `ListScreens.swift`,
  `apple/tvOS/ContentView_tvOS.swift`; `ui/screens/SeriesScreen.kt`.
- **Rule:** the series section of each platform's doc.
- **Test:** a fixture show with two runs: each count equals the rows shown; an undated episode is in neither.
- **Platforms:** all but Roku, car, and watch. **Owner ruling:** no.

**B26. Who paid. L. After B25.** *State: planned. Was under Later.*
- **A person notices:** searching "Camel" finds the sponsor, and its page lists the shows it paid for, by year.
  A sponsor's name on an episode or in a show's history opens the same page.
- **Craft:** C16, [history §1.4](../bible/01-history.md#14-who-paid-sponsored-and-sustaining).
- **Build:** a `sponsors` table: key, name, shows, first and last year. Join two spellings only by a reviewed
  table that names its source; never by likeness. *October copy:* 283 confirmed names, 104 with two or more
  shows, and some name a company while others name a brand, so start with that review. Search gets a Sponsors
  group under Shows. The page is a heading, a years line, and show rows; no logo and no slogan.
- **Files:** `catalog/tools/sponsors.py`, `build_projection.py`, `build_web_projection.py`,
  `docs/CATALOG-CONTRACT.md`, `DEEP_LINKS.md`; `js/api.js`, `js/app.js`, `js/route-core.js`;
  `CatalogDatabase.swift`, `apple/Shared/SourcePages.swift`, `apple/tvOS/ContentView_tvOS.swift`;
  `data/CatalogDatabase.kt`, `ui/screens/SearchScreen.kt`, a new `SponsorScreen.kt`.
- **Rule:** each platform's Search section, and CATALOG-CONTRACT: "a sponsor is joined by evidence only."
- **Test:** "camel" returns one sponsor; two unreviewed spellings stay two; a sustaining run makes none.
- **Platforms:** all but Roku, car, and watch. **Owner ruling:** no.

**B27. Behind the microphone. L.** *State: planned*
- **A person notices:** Voices, in Search, can show **Writers**, **Directors**, **Sound**, or **Music**. The
  people who made the footsteps have a place, not only the stars.
- **Craft:** C15, [writing §1.5](../bible/04-writing-directing.md#15-roles-and-credits).
- **Build:** the published `voices` list ranks on-air roles only. Add a `craft` list per role, ranked by
  the same rule and gates. *October copy:* 1,671 writers, 460 directors, 99 people credited with sound
  effects, 206 conductors. A person's page already exists; it opens on the role that led there. One filter on
  the scope, On the air by default. Those without a portrait wear the monogram, as today.
- **Files:** `catalog/tools/art_policy.py` (beside `VOICE_ROLES`), `build_projection.py`,
  `build_web_projection.py`, `docs/CATALOG-CONTRACT.md`; `js/voices.js`, `apple/Shared/VoicesViews.swift`,
  `apple/Core/Catalog/CatalogDatabase.swift`; `ui/Voices.kt`, `data/CatalogDatabase.kt`.
- **Rule:** each platform's Voices rule: the roles, their order, and one measure for all.
- **Test:** a fixture sound man is under Sound and not under On the air; a person with both roles is in both
  once; a hidden show's credits do not count.
- **Platforms:** all but Roku, car, and watch. **Owner ruling:** no.

**B28. Hear it on the air, then make it. M.** *State: planned. Was under Later.*
- **A person notices:** *Anna Christie*'s page has **On the radio**: Ford Theater, January 21, 1949. That
  episode's page has the play, ready to read and record.
- **Craft:** [history §1.16](../bible/01-history.md#116-the-stage-lineage-of-reading-plays-aloud). Hear how others did it, then do yours.
- **Build:** a pipeline table of play and episode, made only when the title **and** the author's credit agree.
  A person reviews every row before it ships. *October copy:* 165 plays share a title with an episode, but
  only 33 (59 episodes) share an author too. Leave out readings of the book, and a comedy that only borrows
  the title: a Richard Diamond Christmas episode passes the rule and is wrong. Both pages draw it with rows
  they already have; nothing shows where there is none.
- **Files:** new `catalog/tools/play_broadcasts.py` and `catalog/editorial/play_broadcasts.json`,
  `build_projection.py`, `build_web_projection.py`, `docs/CATALOG-CONTRACT.md`; `js/plays-ui.js`,
  `js/app.js`; `apple/Shared/PlaysScreens.swift`, `ListScreens.swift`; `ui/screens/PlaysScreens.kt`,
  `EpisodeScreen.kt`.
- **Rule:** CATALOG-CONTRACT (two facts and a review), PLAYS-DESIGN's play page, each episode section.
- **Test:** same title and another author gives nothing; the Richard Diamond row is refused; a taken-down
  episode leaves the play page.
- **Platforms:** all but Roku, car, and watch; TVs show the row to hear. **Owner ruling:** no.

**B29. The closing credits, spoken. M.** *State: planned. Was under Later.*
- **A person notices:** when every line is in, the studio offers **Read the credits**: the title, the author, and
  who played whom, on the page to read aloud. The ear drama ends the way radio ended, with a child's own name.
- **Craft:** C15, [writing §1.5](../bible/04-writing-directing.md#15-roles-and-credits), and voice proposal P9.
- **Build:** the page is `creditsOf` (B6) laid out as lines, nothing added. One take, optional, any performer,
  placed after the last line and its sounds. If a name changes, the take is marked out of date and left out
  until read again. A device voice never reads it. A class's page has title, author, and part names only
  (§12.12). First build: played and saved on the device, never published, since it holds other people's names.
- **Files:** `js/plays-core.js`, `js/studio.js`, `js/plays-ui.js`; `apple/Core/Plays/MixTimeline.swift`,
  `apple/Shared/StudioViews.swift`, `RecordedBlock.swift`; `plays/Credits.kt`, `MixTimeline.kt`,
  `ui/screens/StudioUi.kt`.
- **Rule:** PLAYS-DESIGN §2.14 and §12.12.
- **Test:** `credits.json`: the lines to read; a class's lines hold no seat name. The mix golden is unchanged
  without the take, and publishing refuses its file.
- **Platforms:** all that record. **Owner ruling:** no.

**B30. A new scene sounds like one. M. After B29.** *State: planned*
- **A person notices:** between scenes there is a breath, a silence, or a musical bridge. Today every gap is
  the same 0.4 second, even from Act I to Act II (confirmed).
- **Craft:** C9, a bridge joins two scenes; [writing §1.1](../bible/04-writing-directing.md#11-writing-for-the-ear) and [sound §1.9](../bible/03-sound.md#19-silence-and-fades).
- **Build:** the sound board shows a row at each scene heading: **Straight on** (the default), **Pause** (1, 2,
  or 3 seconds), or **Bridge** (a music cue that plays once, then the next line). Beds end at a Pause, with a
  short fade, unless their Until runs past it. Stored in the `sound` block as `scenes: {lineId: ms}`. Live
  listening does the same. Nothing changes until someone chooses. No "smart" choice is made for them.
- **Files:** `js/plays-core.js` (`buildTimeline`), `js/sound-core.js`, `js/sound-studio.js`; `MixTimeline.swift`,
  `SoundBoard.swift`, `SoundStudioViews.swift`; `plays/MixTimeline.kt`, `SoundCore.kt`, `LiveCues.kt`,
  `ui/screens/SoundBoard.kt`; B18's Worker check.
- **Rule:** B32 §3.3 and §4.1, PLAYS-DESIGN §4.2.
- **Test:** `mix_sound.json`: a 2,000 ms pause moves the next scene 96,000 frames at 48 kHz; every existing
  case stays byte for byte.
- **Platforms:** all that record; finished dramas play it everywhere. **Owner ruling:** no.

**B31. A play from the couch. M.** *State: planned*
- **A person notices:** on a TV, a play's page has **Hear it**: the script fills the screen, large, and the
  device voices read it with the line lit. Today the page says to go and get a phone.
- **Craft:** [history §1.16](../bible/01-history.md#116-the-stage-lineage-of-reading-plays-aloud), plays read aloud in company.
- **Build:** Today's scene already reads on Apple TV, and the read-along panel is built. Join them: Hear it, then
  the current line, one before, and two after, names in their part's hue, as the shared screen draws them.
  Play, back a line, forward a line, speed, scenes. A voice stand-in is live and never stored. **Add a
  Screen** stays. Check Android TV and web TV for the same gap before building, and say what was found.
- **Files:** `apple/tvOS/PlaysBrowse_tvOS.swift` (`PlayAbout_tvOS`), `TodaysScene_tvOS.swift`,
  `apple/Core/Plays/ReadScreenView.swift`; `ui/Television.kt`, `ui/screens/PlaysScreens.kt`; `tv.js`, `tv.css`.
- **Rule:** tvOS-DESIGN §4 (the play page) and ANDROID-DESIGN's TV panel rule.
- **Test:** focus opens on Hear it; Menu stops the voice; a play with no text shows no Hear it. Then one play
  on the Apple TV and one on the Google TV. Ask the owner before any run with sound.
- **Platforms:** Apple TV, Android TV, Fire TV, web TV. **Owner ruling:** no.

**B32. What Sustaining means. S.** *State: planned*
- **A person notices:** pressing "Sustaining" on an episode opens its meaning from CBS's *Radio Alphabet*, 1946.
- **Craft:** C13, [history §4.2](../bible/01-history.md#42-cbs-radio-alphabet-new-york-hastings-house-1946).
- **Build:** the definition already ships in `craft-words.json` and only scripts use it. Use the reader's own
  Meaning sheet. Add Audition only after its page image is opened and compared. Rehearsal has no sourced
  meaning, so it stays plain. On a TV, one focus stop.
- **Files:** `catalog/plays/craft-words.json`; `js/app.js`; `apple/Shared/ListScreens.swift`,
  `apple/tvOS/ContentView_tvOS.swift`; `ui/screens/EpisodeScreen.kt`.
- **Rule:** each episode section: a meaning is quoted with its book and year, or not offered.
- **Test:** Sustaining opens the exact shipped words; Rehearsal opens nothing.
- **Platforms:** all but Roku, car, and watch. **Owner ruling:** no.

**B33. Where to hold the phone. S.** *State: planned*
- **A person notices:** the microphone check shows a small drawing: the phone a hand's width away, a little to one side.
- **Craft:** C3, [voice §1.2](../bible/02-voice.md#12-the-same-facts-on-a-phone).
- **Build:** one line drawing in ink, no words, phone or computer to match the device, beside the meter, absent when headphones
  bring their own microphone. Its accessible label is "Hold it a hand's width away, to one side." First record six lines at three distances
  on the iPhone, Pixel, and Mac with B4's numbers, and draw what won. PLAYS-DESIGN §4.3 rule 3 says "What it
  shows, and nothing else," so change that rule first.
- **Files:** `js/mic-check.js`, `apple/Shared/MicCheckView.swift`, `ui/screens/MicCheckView.kt`.
- **Rule:** PLAYS-DESIGN §4.3 rule 3.
- **Test:** the drawing is absent for headphones with their own microphone; the label is read once. Look at 375 px.
- **Platforms:** all that record. **Owner ruling:** no.

**B34. The craft page, part two. M.** *State: planned*
- **A person notices:** a teacher finds the eight hand signs drawn, a page on caring for the voice, a cue sheet to
  print, and which old sound tricks are safe for children.
- **Craft:** C4, C5, C6; [voice §1.9](../bible/02-voice.md#19-warm-ups-and-vocal-health), [sound §1.3](../bible/03-sound.md#13-how-each-classic-effect-was-made).
- **Build:** four sections on `craft/index.html`, by B15's rule: quoted words with author, year, and page. Voice
  care quotes NIDCD, a US government source; open it and confirm it carries no outside copyright. The cue
  sheet is a blank form: number, line, sound, who. The safe list is a two-column table of materials, taken
  from the chapter's sources. `/schools` leads with this page, then the addendum.
- **Files:** `craft/index.html`, `schools/index.html`, `catalog/plays/craft-words.json`. On top of PR #60. Share B23's drawings.
- **Rule:** WEB-DESIGN §4, as written for B15.
- **Test:** `tools/test_craft_page.py`, extended: every sign has its row in Crews's table, and any unquoted
  paragraph over 20 words fails. Print the cue sheet to PDF and read it.
- **Platforms:** website. **Owner ruling:** no.

**B35. Hoofbeats, a gavel, and a real sting. L. After B30.** *State: planned. Was partly under Later.*
- **A person notices:** the board has the sounds plays ask for and it lacks, and music sorted by its job:
  **Theme**, **Bridge**, **Sting**, **Under**.
- **Craft:** C6 and C9, [sound §1.8](../bible/03-sound.md#18-music).
- **Build:** sounds first by need: count the library's sound words against the pack, and add the ten most asked
  for. Each needs a cleared source and a listen from start to end; perform our own if none is found. Music
  gains `job`, set by the person who listened. **Sneak in** joins Start for a bed: a 5 second fade. Then
  measure true peak on ten finished files, and lower the ceiling only if one passes 0 dBTP.
- **Files:** `catalog/editorial/sound_sources.json` and the pack build; `js/sound-core.js`,
  `js/sound-studio.js`; `SoundBoard.swift`, `SoundStudioViews.swift`; `plays/SoundCore.kt`, `SoundBoard.kt`.
- **Rule:** B32's source rules and WEB-DESIGN §4.16 item 14a.
- **Test:** each new row has a license, evidence, and a named listener; "horse" returns a hoofbeat and still the
  1939 passage; a music row with no job fails.
- **Platforms:** all that record. **Owner ruling:** no. The new pack is uploaded as the first one was.

**B36. A play tile shows its first lines. S.** *State: planned*
- **A person notices:** plays on Record and in Search look like pages with words on them, as they do on Android.
- **Craft:** [writing §1.1](../bible/04-writing-directing.md#11-writing-for-the-ear): a play for the ear is its words, so the tile shows them.
- **Build:** the index already carries `opening`; Android draws it, and web and Apple still draw the cast (PARITY).
  Port Android's tile. A play with no opening keeps the cast. The TV keeps the cast: the words are too small.
- **Files:** `js/app.js` (`playTile`), `js/label.js`; `apple/Shared/PlayFind.swift`, `ArtViews.swift`.
- **Rule:** WEB-DESIGN and iOS-DESIGN, the play tile. Correct stale PARITY rows here too: the TV Plays scope row
  ("opens nothing") and the Broadcast facts row (⏳, though B12 built it).
- **Test:** the tile's words equal the index's; at 375 px no line is cut in half.
- **Platforms:** web, iPhone, iPad, Mac. **Owner ruling:** no.

**B37. Roku plays the radio. L.** *State: waits for question 5*
- **A person notices:** on a Roku, a show opens, an episode plays, and it resumes where they stopped. Today a tile
  does nothing.
- **Craft:** C16. A listener with a Roku cannot hear one broadcast from us.
- **Build:** the order in `docs/audit/2026-12/gap-roku.md`: series and episode screens with B12's facts, audio with
  resume, the launch signal, deep links, search, then art. No recording. Write `docs/ROKU-DESIGN.md` first.
  Roku cannot seek some old files; measure ten before promising Forward.
- **Files:** `roku/` only, and the new doc.
- **Rule:** the new design doc, from `docs/templates/`.
- **Test:** `tools/test_roku_includes.py`, and a real Roku: open, play, leave, resume, for three shows.
- **Platforms:** Roku. **Owner ruling:** yes, question 5.

### What can build at the same time

Two builders at most. Take one batch from each of two lanes. Inside a lane, build in the order given.

| Lane | Batches | It owns |
|---|---|---|
| Listening | B20, B25, B26, B27, B28, B32 | `catalog/tools/`, `js/app.js`, `js/api.js`, `CatalogDatabase`, series and episode screens |
| Mix and studio | B18, B21, B29, B30, B35 | `plays-core.js`, `MixTimeline`, studio, sound board, `plays-archive.js` |
| Reading room | B22, B23 | `read-*.js`, `ReadCore`, `ReadSession`, `read-protocol.js` |
| Paper and page | B24, B33, B36 | new print files, the reader, microphone check, play tiles |
| TV play page | B31 | `PlaysBrowse_tvOS`, `Television.kt`, `tv.js` |
| Website | B34 | `craft/`, `schools/` |
| Roku | B37 | `roku/` |

These overlap across lanes, so do not pair them:
- B21 with the Reading room lane. B18 or B21 with B28.
- B19 stands outside the lanes: not with the Listening lane or B31.
- B36 with the Listening lane (`js/app.js`). B34 with B32 (`craft-words.json`), and only after B23's drawings.
- `PARITY.md`, the version, and the docs are touched by all. The session merges those by hand.

A good first six: B18 with B20, then B19 with B22, then B21 with B24.

### Not planned, with the reason
- **Rising, falling, and "throw away" marks:** six marks exist; still waiting for someone to ask.
- **First and Repeat, a second full performance:** Record again keeps both takes.
- **"118 of 940 broadcasts survive":** no complete log to count from.
- **East and West versions named:** the data does not say which is which.
- **Running time against a broadcast half hour:** B13 shows the time; a target would be a length limit.
- **A period quotation as decoration on a screen:** words must be a refusal, a warning, or a needed fact.
- **A Mac control room or free timeline:** refused with B32. B22's pads are the live version of it.
- **Commercials marked inside an episode:** no data says where they are.

## Ticks

- 2026-12-25 8:40 AM: B1 to B4 built by three Sonnet builders, integrating as 1.3.19. Found on the way and fixed: live listen ducked music less than the export; a compiler warning. Found and queued as F2 (before B5): Android live listen never stops a looping Under sound; Apple exports unbedded ambience in the music lane; Apple and Android live listen skip loudness normalization.

- 2026-12-25 10:40 AM: 1.3.19 (B1 to B4) in pull request #75; its layout gate caught a stale expected example and a date the calendar lacks (1939-02-29), both fixed. 1.3.20 (live-listen fixes, B5, B6) assembled. Seen while building B6, not fixed: published credits keep cast-sheet order, not speaking order; sound-board performances are not uploaded, so published credits omit those performers; no bundled castable script has a sound cue.

- 2026-12-25 11:35 AM: B7, B9, and B11 on bible/batch-3; local checks pass for B7 and B9. Before B12 shows an hour: confirm `program_runs` times are Eastern (B11 took that from BIBLE and did not verify it). Seen by B11: sponsors carry into later runs in `program_runs`; "C. I. A." as a sponsor on Hello Americans; a Big Town title shows raw upload notes.

## Questions for the owner
Every batch above can be built without these answers, except B37, which waits for question 5.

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
4. **In a reading, may the person on Sound play cues from their own phone or computer?** Today only the shared
   screen makes noise, so phones never talk over each other.
   - (a) Yes, that one device, only when no shared screen is in the room. *Recommended: most tables have no TV.*
   - (b) No. Sound needs a shared screen.
5. **Should we build a real Roku channel now?** Today's plays nothing, and the December audit said to leave it out.
   - (a) Later, after B18 to B31. *Recommended: it is a full rewrite for one platform.*
   - (b) Now, as one long batch beside the others.
   - (c) Never. Remove the code.
6. **May a director leave lines out of a library play to make it shorter?** Radio directors cut for time. The
   play's words would stay the same; the lines left out would not be cast or recorded. Not planned until answered.
   - (a) Yes, whole lines only, and the finished drama says "Shortened." *Recommended: a class has 40 minutes.*
   - (b) Only by scene, as today.
7. **Should an invitation to record be able to carry a date?** "By Friday" is the first courtesy between
   people who make audio dramas. Not planned until answered.
   - (a) Yes, an optional date shown on the invitation, with no reminders. *Recommended.*
   - (b) No. People say it in their own message.

## Design review, 1.3.24 (2026-12-25)

Every screen B1 to B14, B12, B17, B18, and B20 changed was reviewed with the design skills.
Fixed in 1.3.24. Still open: the reader shows Gutenberg's raw `--`; Android casting edges are
16 against 32 dp; the drama page's "View on archive.org" is muted beside blue links.
Not seen: any of these screens on iPhone, iPad, Mac, Apple TV, Android, or Android TV.

## Device pass, 2026-12-25 (1.3.25 found, 1.3.26 fixed)

Seen on a Pixel 8a, an iPhone 12, the bedroom Apple TV, and the Google TV, all muted.

Fixed in 1.3.26 and seen fixed on the Pixel: Home's buttons stand above the tab bar; a portrait with no
recorded face is centered; repeat recordings show their times; the reader's Print menu opens under its
button; a part's printed sides render with cues and page numbers.

Not yet seen on a device:
- iPhone 12: 1.3.26 (a Screen Time limit has covered the app since 10:46 PM, still there after midnight).
  Seen instead on a cloud simulator of its size (`apple-frames.yml`): Home with Resume keeps Listen Live
  above the tab bar, the series portrait, Record, and the studio open on a crowd part.
- B21 **Add a voice** (needs a saved take; the Pixel's guest limit blocks a new recording); **Everyone** needs the Worker deployed.
- B25 opening a history row (needs a catalog published with run counts).

Open:
- Google TV, debug build: a cold open of Suspense draws at about 10 s and fills at about 30 s. Time a release
  build against the TV's 2-second rule before changing anything.
- "Anne Morrison" and "Ann Morrison" stay two people: no alias evidence meets the rule.

## After the 1.3.26 merge (2026-12-26)

- Worker deployed and catalog published. On the Pixel, a history row opens its broadcasts (Suspense 1943,
  two episodes). The phone held the old catalog until its daily check was due.
- 1.3.27: the opened run's heading stands apart from the history above it (Android).
- 1.3.28: on a TV the series page opened scrolled past its head onto the first episode. It now opens on the
  head with Play focused, the buttons inside the board (seen on the Google TV; Down and Up work).
- TV timing, optimized build, cold process: app drawn about 2.5 s after launch, the series page about 2.5 s
  later, with a spinner. Over the 2 s rule by a little on a cold start. Open.
