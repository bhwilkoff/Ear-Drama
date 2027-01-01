# Apple TV parity plan, January 2027

I want someone who sits down in front of the television to find the whole of Ear Drama there: not only the old shows, but
the plays, read aloud, found by who is in the room, and performed together.

The listening half of the Apple TV app is broad. The other half is nearly absent: **a play on the TV opens a small sheet
that says "Read and record on iPhone, iPad or Mac."** That is the whole play library, and it is what the owner saw
(2027-01-01: *"can you also add parity for Ear Drama on the Apple TV? It seems like there is VERY LITTLE functionality for
that version of the app, while all of the other apps have made large strides in functionality in the last few weeks."*).

The cause is not hardware. Three documents fixed the TV as a listener in November (`docs/tvOS-DESIGN.md` §2.1, §4.2a, §4.13;
Decisions 076, 082, 087), and about 80 rows of `PARITY.md` then read "n/a: the TV records nothing". Most of those rows need
no microphone at all. Two of the recorded reasons are wrong today (§2).

Made from `origin/main` at 927bdbc9, from source, on January 1, 2027. Nothing was built or run for it. Every ledger row
was read in the code, not seen working, unless it says a picture was seen.

**Order of work:** TV0 pictures and plain defects, TV1 a play opens, TV2 the script reader, TV3 find a play, TV4 lead a reading,
TV5 shared and finished ear dramas, TV6 the listening gaps, TV7 voices, TV8 record with an iPhone (waits for question 1).

---

## 1. What the TV app is for

- **Who:** one or more people on a sofa, one remote, often a phone each. In the evening, for half an hour or more.
- **What they came to do, most often first:** put on a show; hear a play read; read a play together; finish the show they
  were partway through; find something for the people in the room.
- **What does not belong:** anything that needs exact pointing, much typing, a file, a printer, or a pencil. A phone does
  those, and the TV hands over with a QR code.

## 2. What Apple TV can really do

Read in the tvOS 27 SDK headers on this Mac and in Apple's documentation, January 1, 2027. The app's floor is tvOS 26.

| Capability | Answer | Source | What our documents say |
| --- | --- | --- | --- |
| Microphone | **Possible with an iPhone or iPad.** The TV itself has none. `continuityDevicePicker` (tvOS 17) pairs the phone; the port is `.continuityMicrophone`. Needs an Apple TV 4K (2nd generation) or later | [Supporting Continuity Camera in your tvOS app](https://developer.apple.com/documentation/avkit/supporting-continuity-camera-in-your-tvos-app), [continuityMicrophone](https://developer.apple.com/documentation/avfaudio/avaudiosession/port/continuitymicrophone), [AVAudioRecorder, tvOS 17](https://developer.apple.com/documentation/avfaudio/avaudiorecorder) | **Wrong reason.** §2.1: "it has no microphone and records nothing" |
| Sign in with Google | **Possible.** `ASWebAuthenticationSession` is in the SDK from tvOS 16 | [ASWebAuthenticationSession](https://developer.apple.com/documentation/authenticationservices/aswebauthenticationsession) | **Wrong.** §4.9 and `AccountScreen_tvOS.swift:6`: "does not exist on tvOS" |
| Device voices, with per-voice choice | Yes | [AVSpeechSynthesizer](https://developer.apple.com/documentation/avfaudio/avspeechsynthesizer) | The TV already uses them, with no picker |
| Core ML (Kokoro voices) | The framework is there. Speed and storage are not measured | `CoreML.framework` in the SDK | "the TV runs no Kokoro" is a choice, not a limit |
| Personal Voice | The request API lists tvOS 17; whether any voice reaches a TV is not known | [requestPersonalVoiceAuthorization](https://developer.apple.com/documentation/avfaudio/avspeechsynthesizer/requestpersonalvoiceauthorization(completionhandler:)) | "no Personal Voice on tvOS": unproven |
| App Shortcuts with Siri | **No.** "Not supported in tvOS." | [Human Interface Guidelines, App Shortcuts](https://developer.apple.com/design/human-interface-guidelines/app-shortcuts) | Right outcome; §12 H6 gives a build-tool reason instead |
| "Play {show}" with Siri | `INPlayMediaIntent` lists tvOS 14, Siri for audio only. Not proven in this fleet | [INPlayMediaIntent](https://developer.apple.com/documentation/intents/inplaymediaintent) | Not mentioned |
| Start SharePlay from the TV | Only in a live FaceTime call: `activate()` lists tvOS 15 | [activate()](https://developer.apple.com/documentation/groupactivities/groupactivity/activate()) | §5.5 agrees |
| Keep files for good | **No.** Caches, tmp, and the App Group's Library/Caches only | `TopShelfSnapshot.swift:62`, measured on a device | §10.1 agrees |
| Printing | **No.** "Not supported in tvOS or watchOS." | [Human Interface Guidelines, Printing](https://developer.apple.com/design/human-interface-guidelines/printing) | agrees |
| Pencil, web pages, file picker, Spotlight index | **No.** No tvOS in any of them | [PencilKit](https://developer.apple.com/documentation/pencilkit), [WKWebView](https://developer.apple.com/documentation/webkit/wkwebview), [UIDocumentPickerViewController](https://developer.apple.com/documentation/uikit/uidocumentpickerviewcontroller), [CSSearchableIndex](https://developer.apple.com/documentation/corespotlight/cssearchableindex) | agrees |

**The microphone has been measured in this fleet.** Archive Watch's `StudioContinuity.swift` reads a paired iPhone on the
same test Apple TV (2026-09-19). Three facts a builder would otherwise pay for again: raise `.playAndRecord` only after a
phone is connected, since with nothing attached the category fails and stops playback; the microphone arrives about half a
second **after** the category goes up; and ask for microphone permission, or the phone offers none.

## 3. Rules this plan changes

`docs/tvOS-DESIGN.md` says: "Bring the next change back to a rule here, or bring a new rule first." Each batch makes its rows
here first, then `PARITY.md`, then the code, in one change set. Nothing is deleted: the old words move to a *Replaced* line.

| Rule today | Words today | New rule | Batch |
| --- | --- | --- | --- |
| tvOS §3.5b | a play tile "opens the small page naming the play, the one line 'Read and record on iPhone, iPad or Mac.' and Add a Screen" | A play tile opens the play's page (§4.14) | TV1 |
| tvOS §4.3g | "a play's page [is] not drawn on the TV (no Read door on a TV)" | **§4.14 A play's page** is drawn, as §5.1 below | TV1 |
| tvOS §2.1 and `TodaysScene_tvOS` | "Hear It alone. No Try a Line ... and no Read" | Hear It, and The Whole Play. Try a Line waits for question 1 | TV1 |
| tvOS §4.10 (D3-8) | Surprise's play "takes no focus (the TV records nothing)" | It opens the play's page | TV1 |
| tvOS §4.13, PLAYS §2.11 rule 10 | "A read-along panel only ... No Read door, no pages, no contents, no search" | **§4.15 The script reader**, as §5.2 below. Still no pages, no marks, no word mark. Speed is offered | TV2 |
| tvOS §3.5 | "Full-screen cover: Now Playing and the transcript reader only" | and the script reader, and a reading the TV leads | TV2, TV4 |
| tvOS §4.2a | "No facets, no scenes, no line search, no record door" | Filters, scenes, characters, and lines; a shelf ends in All | TV3 |
| tvOS §4.13, PLAYS §12.2 | a screen "never leads, holds no part, records nothing" | True of the **Screen** role, unchanged. A TV may also **open** a reading, which makes it the leader | TV4 |
| tvOS §4.12, §4.12a | `SharedPlayScreen_tvOS`, "a `List`" | A hero and shelves, as §3.0 already orders: "No `List`, no chevron, no full-width bar" | TV5 |
| tvOS §4.9 | "`ASWebAuthenticationSession` does not exist on tvOS" | Both sign-in buttons | TV6 |
| tvOS §5.3, §11.6 | "Seeking is by skip ... tvOS has no `Slider`" | The progress bar takes focus; Left and Right move it | TV6 |
| tvOS §12 E1 | "The player row carries Add to queue" | The player row carries Up Next | TV6 |
| tvOS §3.6 | "The series page has no Share on the TV until the PARITY row ... asks for one" | It asks now | TV6 |
| tvOS §2.1, Decisions 076, 082, 087, 092 | "TVs record nothing" | Only if question 1 is answered Yes | TV8 |

**Unchanged and binding on every new screen:** §1.4 at most two levels from a tab (a full-screen cover is not a level);
§1.5 Back is never intercepted outside a cover; §1.7 "Only essential words on screen"; §3.0 one 80 pt margin, two cards,
button labels with no `foregroundStyle`; §6.1 never `.buttonStyle(.plain)`; §7.1 no text under 29 pt; R13 no list or blurb
written by the app. Decision 076's answer about the TV followed a recommendation, and the owner's later request for parity
replaces it for reading; it does not settle recording, which is question 1.

## 4. The feature ledger

Enumerated from `apple/Shared`, `apple/iOS`, `apple/macOS`, `apple/App`, and `android/.../ui` against `apple/tvOS` and the
shared code compiled for it. **M** missing. **T** there but thin. **U** there but wired to nothing. **A** correctly absent.
**=** at parity (listed so nobody builds it twice).

### 4.1 Plays: finding and reading

| What the phone, tablet, and Mac do | Source | TV today | State | Batch |
| --- | --- | --- | --- | --- |
| Open a play's page: opening, parts, facts, source, neighbors | `PlaysScreens.swift`, `PageParts.swift` | `PlayAbout_tvOS`, a sheet with one sentence | **U** | TV1 |
| Open the play Surprise drew | `SurpriseScreen.swift` | a card that takes no focus | **U** | TV1 |
| Read and open from Today's Scene | `TodaysScene.swift` | Hear It only | **T** | TV1 |
| A play's own address (the web only: `?play={id}`; no Apple app shares a play) | `js/app.js:675` | nothing | **M** | TV1 |
| Title page or playwright's portrait, with its credit | `PageParts.swift` | nothing | **M** | TV1 |
| Read the script | `ScriptReader.swift` | nothing | **M** | TV2 |
| Hear the Cast, line by line, from any line | `ScriptReader.swift:646`, `AlongModel.swift` | nothing for a play; a panel for a drama | **M** | TV2 |
| Previous Line, Play, Next Line, Speed | `AlongModel.swift` `AlongTransport` | Listen Through and Stop only | **T** | TV2 |
| Contents; search in the script; the place kept | `ScriptReader.swift` | nothing | **M** | TV2 |
| I'm Playing, Hide My Lines, my next line | `ScriptReader.swift` | nothing | **M** | TV2 |
| Text size | `ReaderPrefs` | nothing | **M** | TV2 |
| Read the Script from an episode | `SourcePages.swift`, `ListScreens.swift:1059` | nothing | **M** | TV2 |
| Voices, Length, Form, Era, Sort, more filters | `PlayFind.swift`, `FindCore.facets` | shelves only | **M** | TV3 |
| All of a collection, with its count | `PlayFind.swift` | 12 tiles, then a dead end | **T** | TV3 |
| Scenes for two, three, or four voices | `PlayFind.swift`, `FindCore.sceneRows` | nothing | **M** | TV3 |
| Search by character and by spoken line | `PlaySearch.swift` | title and author only | **T** | TV3 |
| New to the public domain this year (January to March) | `FindCore.newlyFreeYear` | the same `FindCore.rails` can draw it; not checked on a TV | **T** | TV3 |
| Choose and preview a voice for each part; default speed | `VoiceCastViews.swift`, `VoiceSettingsViews.swift` | automatic cast only | **M** | TV7 |
| Better voices (Kokoro) | `KokoroModelStore.swift` | compiled out | **M**, measure first | TV7 |
| Turn pages, two facing pages | `ScriptReader.swift` | | **A** a remote moves by line, not by page; the script scrolls | |
| Highlight, underline, note, ink | `ReaderMarks.swift`, `ReaderInk.swift` | | **A** marks need a text selection or a pencil; PencilKit has no tvOS | |
| Print the script or a part | `ScriptPrintViews.swift` | | **A** printing is not supported in tvOS | |

### 4.2 Plays: performing and sharing

| What the phone, tablet, and Mac do | Source | TV today | State | Batch |
| --- | --- | --- | --- | --- |
| Start a reading (Read Together) | `ReadViews.swift:285` | nothing; a phone must start it | **M** | TV4 |
| Lead it: Back, Next, Again, Go to Scene, Read and Rehearse, Read Open Parts, Lock Joining, End | `ReadRoomReader.swift:188-242` | nothing | **M** | TV4 |
| See who is here and who holds which part; remove someone; hand over the lead | `ReadRoomReader.swift:351-412` | the count | **M** | TV4 |
| Be the reading's screen, with sound pads | `ReadScreenView.swift` | built | **=** | |
| Leave the reading | `ReadRoomReader.swift:228` | Menu leaves | **=** Menu is the platform's own way | |
| Shared ear dramas: state, parts, people, report, block | `SharedPlaysViews.swift` | built as two `List`s, text only | **T** breaks §3.0 | TV5 |
| Listen Through with pause, line step, speed, reader | `AlongModel.swift` | Listen and Stop | **T** | TV5 |
| Waiting on you: my parts | `RelayViews.swift`, `LibraryPlaces.swift` | nothing; `Route.parts` draws `EmptyView()` | **U** | TV5 |
| An invitation link | `InviteScreen.swift` | `Route.invitation` draws `EmptyView()` | **U** | TV5 |
| A class link | `ReadViews.swift` | `.classPage`, `.classCasting` draw `EmptyView()` | **U** | TV5 |
| Read along with a finished ear drama in the script | `ScriptReader.swift:741` | three-line panel | **T** | TV5 |
| Made here on Home | `HomeRows.swift` | nothing | **M** | TV5 |
| Record a part, retake, choose a take | `RecordScreen.swift`, `StudioViews.swift` | nothing | **M**, possible | TV8 |
| Keep a recording on the device, mix it, export it | `PlayFiles.swift`, `ExportViews.swift` | | **A** the TV may not keep a file for good | |
| The sound board | `SoundStudioViews.swift` | | **A** its work is a tenth of a second on a timeline, over files the TV cannot keep; the remote cannot aim at it | |
| Add, edit, or cast a script by ear | `OwnScreens.swift`, `EarScreen.swift` | | **A** files and long typing; `UIDocumentPickerViewController` has no tvOS | |
| Publish under CC0 | `SharedPlaysViews.swift` | | **A** the finished file is on the director's device | |
| Classes: roster, PINs, seat cards, casting, review, export, school approval | `ReadViews.swift`, `ClassReviewViews.swift` | | **A** student records do not belong on the room's screen, and seat cards are printed | |
| Join With a Code, as a reader | `JoinSheet.swift` | | **A** without a microphone a TV reader is a phone's job; the TV shows the code. Look again with TV8 | |

### 4.3 Listening

| What the phone, tablet, and Mac do | Source | TV today | State | Batch |
| --- | --- | --- | --- | --- |
| Move to any point in an episode | `PlayerControls.swift` | skip buttons; **the bar looks draggable and is not** (picture seen) | **T** | TV6 |
| See and change what is next, in the player | `QueueViews.swift` | "Add to Queue" for the episode already playing | **T** | TV6 |
| Remove from History or the queue, asking first | `LibraryPlaces.swift` | removes at once; focus is left to the engine (§12) | **T** | TV6 |
| Share a show | `ListScreens.swift` | episode only | **M** | TV6 |
| A show's pictures, and Order | `ListScreens.swift` | nothing | **M** | TV6 |
| Sign in with Google | `AccountScreen.swift:323` | Apple only | **M** | TV6 |
| Single recordings and By Decade | `BrowseShows`, `PlayFind` | two buttons above the tiles; rarely used (picture seen) | **T** | TV6 |
| The facts line | `EventLine` | wraps and leaves " ·" at the end of a line (picture seen) | **T** | TV0 |
| "Play {show}" with Siri | `ListenIntents.swift` | nothing | **M**, prove first | TV7 |
| Home, stations, dial, series, episode, person, transcript, captions, queue, sleep, speed, level, AirPlay, radio, SharePlay in a call, history, account, Top Shelf | | built | **=** | |
| Listen Together outside a call | `ListenTogetherViews.swift` | | **A** tvOS cannot place a FaceTime call (§5.5) | |
| Downloads; radio as a download | `DownloadStore.swift` | | **A** nothing may be kept for good (owner, 2026-10-28: "No need for downloads on tv") | |
| Export my data; save a copy | `AccountScreen.swift` | | **A** no files and no share sheet; the phone has the same data | |
| Shortcuts, Spotlight, Handoff, widgets, CarPlay, keyboard commands, menus, windows | | | **A** not on tvOS | |
| Scripts on other sites | `SourcePages.swift` | | **A** no browser; TV2 shows the page's QR code instead | |

Android adds nothing the Apple apps lack for a TV: its screens were read for control names and match the rows above. Android
TV is a stub that is not shipped, so it is no model to copy.

## 5. The screens

Sizes are points on the 1920 by 1080 canvas. All new files sit in `apple/tvOS/` behind `#if os(tvOS)`, draw with
`TenFoot_tvOS.swift` (`TVHero`, `TVShelf`, `TVWideCard`, `TVFace`, `TVFocusRing`, `TVBareButtonStyle`), and use `TypeRamp`.
Every list answers loading, empty, error, and offline with the existing `ProgressView`, `EmptyState`, and `OfflineLine`.
Each section for `docs/SCREENS.md` below is copied there by the batch that builds the screen (`Views:` must name code that
exists, so it cannot go there today).

### 5.1 A play's page (`PlayScreen_tvOS`)

```
## A play on the Apple TV

Files: apple/tvOS/PlayScreen_tvOS.swift, apple/tvOS/PlaysBrowse_tvOS.swift
Views: PlayScreen_tvOS
From: Search > Plays > an item
For: decide on a play, then hear it or read it

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Hear the Cast | someone who wants a story tonight | sit back while the whole thing is performed | most visits | |
| Read | someone who knows the play, or is about to act it | see the words themselves | many visits | |
| Read Together | a family or a class in one room | each take a role, right now | many visits | |
| The parts, largest first | someone choosing who plays whom | know if there is enough for everyone | many visits | |
| The opening | someone who does not know it | find out if it is any good | some visits | |
| The scenes | someone with ten minutes | do only a piece of it | some visits | |
| Plays like it | someone who decided against this one | look at another | some visits | |
| Share | someone who wants it on their phone | take it with them | rarely | |
```

| Region, top to bottom | What it draws | Focus |
| --- | --- | --- |
| Hero, `TVHero` | Kicker `FindCore.kicker`; title; facts: author and life years, "N voices", "About M min"; picture from `PlayRow.pageLead`, else the label | One section. **Default focus: Hear the Cast.** Then Read, Read Together (TV4), Share |
| The opening | `ScenePage`, four speeches, at most 1,400 pt wide, text 31 pt | One stop, wearing `TVFocusRing`. Select opens the reader at the first line |
| Parts | `TVShelf` of `TVPartCard` (420 by 160, `.card`, one height): the part's name in its hue, "84 lines", the scenes it is in. Largest first. Directions and sound are not parts here | One section. Select opens the reader with that part as **I'm Playing** |
| Scenes | `TVShelf` of wide cards from `ScriptReading.contentsOf`: the scene's name, its voices, its minutes. Absent when there is one | One section. Select opens the reader there |
| More by {author}, then Plays of the same shape | `FindCore.byAuthor`, `FindCore.sameShape`, with `PlayTile_tvOS` | One section each |
| Source | the text's source and rights line, and the picture's credit | One quiet stop, so the page scrolls to its end |

- **Hear the Cast** opens the reader already playing from the kept place. If `SceneReading.hasVoice` is false it is absent, and Read takes the default focus.
- **Share** is the §3.6 sheet with `https://eardrama.org/?play={id}`, the web page where the play can be recorded. Add `SiteLinks.stagePlay(_:)`; `SiteLinks.play(_:)` is an episode's resume link. No app opens that address today, so the phone opens its browser; giving plays an app link is a change for every platform and is not in this plan.
- The page takes a `PlayRow` and loads its script with `LibraryScripts.script(id:)`. Until it arrives the hero draws and its buttons are disabled; a failure keeps the hero and puts Try Again under it, with the focus.
- **Doors:** `PlayTile_tvOS` (delete `PlayAbout_tvOS`), Surprise's play card (a real `Button`), and Today's Scene (**The Whole Play**, second after Hear It).
- **Route:** `enum PlayRoute_tvOS: Hashable { case play(String), collection(String), scenes(Int), filters([String: String]) }`, registered beside `SharedPlayRoute` in `RouteDestinations_tvOS`. The shared `PlayRoute` is in a file compiled out of tvOS; do not move it.

### 5.2 The script reader (`ScriptReader_tvOS`)

A full-screen cover. The main job must be plain at once: the line being spoken is the one thing that is bright.

```
## Script reader on the Apple TV

Files: apple/tvOS/ScriptReader_tvOS.swift, apple/Core/Plays/AlongModel.swift
Views: ScriptReader_tvOS
From: Search > Plays > an item > Hear the Cast
For: follow a play on the television while it is performed, or read it aloud

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The script, with the line being spoken | everyone in the room | follow the words | most visits | |
| Play, and Pause | whoever holds the remote | stop for a moment | most visits | |
| Previous Line, and Next Line | someone who missed it | hear that again | many visits | |
| Speed | someone who finds the voices slow | get through it faster | some visits | |
| Contents | someone who read half yesterday | get to the second act | some visits | |
| I'm Playing, and Hide My Lines | someone learning a role | practice without looking | some visits | |
| Text Size | someone far from the screen | see it without glasses | rarely | |
| Find in Script | someone who remembers a phrase | get to that moment | rarely | |
```

- **Layout.** Two columns inside the 80 pt margins. Left, 1,240 wide: the script, one column, never two. Right, 420 wide: the rail. Dark page, no cards behind lines.
- **A line.** The speaker's name in the part's hue (`script.partHue`) at `caption`, then the words at 38 pt by default (31 and 48 are the other sizes). Directions in `brandTextMuted`, indented. Layout comes from `PlayPage.layoutOf`, so verse stays verse. A speech of more than eight lines is cut at sentence or verse-row ends into stops of at most eight lines.
- **The rail**, one focus section, a column of system buttons at one width, in this order: who is speaking (text, not a stop), **Play / Pause**, **Previous Line**, **Next Line**, **Speed** (a `Menu` of `ReadAlong`'s seven steps), then **Contents**, **I'm Playing**, **Hide My Lines** (only with a part chosen), **Find in Script**, **Text Size**, **Voices** (TV7).
- **The focus contract.**
  1. Opened by Hear the Cast: default focus is Play / Pause. Opened by Read, a part, or a scene: default focus is the line at that place.
  2. Left from the rail goes to the line being spoken, or the kept place. Right from any line goes to Play / Pause. Neither column can trap focus: each is one `.focusSection()`.
  3. While it plays and focus is on the rail, the script scrolls to keep the spoken line in the upper third. A move of focus into the script stops the following; **Back to the Line** then leads the rail, and returns. This is §4.7a's rule, unchanged.
  4. **Two marks, two states** (§4.7a): the spoken line has an ink bar and full brightness; the focused line has the focus plate. Nothing else is bright.
  5. Select on a line plays from that line. Select on a hidden line shows it until focus leaves.
  6. Play/Pause on the remote works everywhere (`onPlayPauseCommand`). Menu closes the cover, stops the voice, and keeps the place.
- **I'm Playing** is a full-screen list of parts, largest first, with Nobody first. Chosen, my lines carry my hue as a bar and the rail says "You, in 6 lines" from `ScriptReading.nextLine`.
- **Hidden lines** keep the speaker's name and draw a plate the height of the words, so the page does not jump.
- **No word mark** (PLAYS §2.11 rule 10), no Now Playing entry (rule 8), screen kept awake while playing (`keepsScreenAwake`).
- **From an episode** (§4.4's "Read the script is not on the TV" is replaced): when `ScriptAccess.scriptID` names a play the library holds, **Read the Script** opens this reader. When only a page on another site exists, it opens the §3.6 QR sheet with that address.

### 5.3 Finding a play

The Plays scope keeps its place and its shelves. It gains what the phone has, in `FiltersControl`'s own form.

```
## Plays on the Apple TV

Files: apple/tvOS/PlaysBrowse_tvOS.swift, apple/tvOS/PlayFilters_tvOS.swift
Views: PlaysBrowse_tvOS, PlayCollectionScreen_tvOS
From: Search > Plays
For: find something the people in this room could hear or act

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| Shelves of plays | someone with no title in mind | look around | most visits | |
| Filters | three people with half an hour | see only what suits them | many visits | |
| All of a shelf | someone who liked that kind | see the rest | some visits | |
| Scenes for two, three, or four | a pair who want to act something short | begin without a whole play | some visits | |
| Characters, and Lines, for typed words | someone who remembers a name or a phrase | find where it comes from | some visits | |
```

- One line above the shelves: the count, **Filters** (or "Filters · 2"), then each set value as a button that removes itself. Filters opens the full-screen list with the sections and counts of `FindCore.facets` and `FindCore.counts`, only choices that leave results, and a live "Show 42 Plays" at its head. Done or Menu closes.
- With a filter set, shelves give way to one grid of `PlayTile_tvOS`, five across, lazy, in `FindCore.sorted` order.
- Each shelf ends with an **All {count}** tile, the size of the others, to `PlayCollectionScreen_tvOS`: title, count, grid.
- **Scenes for N Voices** is one shelf (`FindCore.sceneRows`) of wide cards: the scene, the play, "2 voices · 6 min". Select opens the reader at that scene.
- **Typed words** draw three shelves: Plays, Characters, Lines. A character opens the play with that part chosen; a line opens the reader at that line. Lines are asked for 0.5 s after the last letter, 1.6 MB a batch (`PlaySearchModel.lineBudget`), with **More Lines** as the last card.

### 5.4 Leading a reading (`ReadLead_tvOS`)

This is what a television is best at here: the script on the big screen, a phone in each hand, one person with the remote.

```
## Reading together from the Apple TV

Files: apple/tvOS/ReadLead_tvOS.swift, apple/Core/Plays/ReadScreenView.swift, apple/Core/Plays/ReadOpening.swift
Views: ReadLead_tvOS
From: Search > Plays > an item > Read Together
For: read a play aloud with the people in the room, each with a phone

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The code, and its QR code | everyone with a phone | take a role | most visits | |
| Next | whoever holds the remote | keep the play moving | most visits | |
| The line, and who reads it | the whole room | know whose turn it is | most visits | |
| Back | someone who pressed too far | return to the last speech | many visits | |
| Read Open Parts | a group smaller than the cast | not leave anyone out of the story | many visits | |
| Parts | whoever is organizing | see who has what | some visits | |
| Go to Scene | a group short of time | skip ahead | rarely | |
| End the Reading | whoever started it | finish for everyone | rarely | |
```

- **How it works, with no change to the Worker.** `ReadSession.open(ReadOpening.body(script), teacher: false)` makes the creator the leader (`read-protocol.js` `createRoom`). The TV then joins its own room a second time with `{"role": "screen"}`. The screen session draws and speaks (`ReadScreenBody`, `ScreenSpeaker`, the pads, all built); the leader session sends. Two memberships are needed because pads and Read Open Parts belong to a `screen`, and the server refuses a screen the lead (`screens_do_not_lead`). `owner_name` is "Apple TV", so a waiting phone reads "Waiting for Apple TV".
- **The count.** The server counts both of the TV's members. The TV shows `present - 2`. A phone's count includes them: change `present` in `ReadCore` to readers who are not the opening screen only if the owner asks; say so in PLAYS §12.5 meanwhile.
- **Layout.** Left, 1,240: until someone joins, the share card large (QR 420 pt, the address, the code at 112 pt) and the play's name; afterward `ReadScreenView`, with its small card in the corner. Right, 420: the rail: **Next**, **Back**, **Again** (Rehearse only), **Read Open Parts** (toggle), **Parts**, **Go to Scene**, **Read / Rehearse**, **Lock Joining**, **Hand Over the Lead**, **End the Reading** (asks; Cancel focused).
- **Focus.** Default and resting focus is **Next**, so reading a scene is one thumb. Nothing that arrives from the room moves it.
- **Parts** is a full-screen list: each part, who holds it or "Open", and on a person, a held Select offers **Remove** (asks first). Leaving a TV unable to remove someone would put it below App Store guideline 1.2, as §12.13 notes for the phone.
- **No Record mode on a TV that leads**: takes go to the leader's device, which is the TV, which may not keep them. To record, hand the lead to a phone. The mode menu has Read and Rehearse only.
- **Menu** asks "End the reading for everyone?" with Cancel focused, when anyone has joined; otherwise it closes.

### 5.5 Shared and finished ear dramas

- `SharedPlayScreen_tvOS` is rebuilt with no `List`: `TVHero` (the drama's label; facts "Recorded" or "31 of 44 lines", the director), **Listen Through** first, then **Read Along**; a Parts shelf of `TVPartCard`s with the state from `SharedListen.status` (fact cards: no focus unless they open the reader, and they do, at that part's first line); a People shelf of `TVFace`, held Select for Report and Block, with Cancel focused.
- **Listen Through opens the reader** in production mode, so pause, line step, speed, and contents come free. `ReadAlongPanel_tvOS` stays for Now Playing-style playback of a recording with no line files, and goes if nothing uses it.
- The voices: no route serves another person's take (Decision 082), so an unfinished drama is read mostly by the device. Keep that, and keep "Device voice" beside each such line.
- **Waiting on You**, first in Library when signed in and there is some: a shelf of my parts from `RelayAcrossTime`. Select opens a sheet: the play, the part, "12 of 44 lines", a QR code to the part's page, Done. After TV8 its first button is Record.
- **Links that draw nothing today** (`.invitation`, `.classPage`, `.classCasting`, `.parts`) open `HandToPhone_tvOS`: what it is, and the QR code of the same address. Never a blank page.
- **Made here** on Home: a shelf of finished ear dramas by this account, after Resume, absent when empty (iOS's rule in `HomeRows.swift`).

`docs/SCREENS.md` section for the rebuilt page: From `Library > an item`; For "hear what a group has made so far"; rows, most
used first: Listen Through (a performer, "hear how it is coming along", most visits); the parts (a director, "see what is still
missing", many visits); Read Along (someone with the script in mind, "follow the words", some visits); the people (a member, "see
who else is in it", some visits); Report and Block (someone who was treated badly, "stop hearing from a person", rarely).

### 5.6 The listening gaps

- **Scrubbing.** The progress bar becomes a stop above the transport, with a visible thumb only when focused. Left and Right move 15 s; held, 60 s a step. The time under the thumb updates at once; the seek is sent 0.4 s after the last move (`AudioPlayer.seek(to:)`). Select or Down returns to Pause. Disabled while live and for a SharePlay guest, as the skips are. Default focus stays on Pause.
- **Up Next** replaces **Add to Queue** in the player (you cannot queue what is playing). It opens a full-screen list: the next story, then the queue, held Select for Move Up, Move Down, Remove. Episode pages keep Add to Queue.
- **Search**: By Decade and the singles switch move inside Filters, as its last two rows ("Single recordings", with its count). The scope picker moves up by the empty band under the keyboard. Together the first row of tiles gains about 200 pt and its names are whole.
- **Episode**: the show's card and the cast's faces share one row, card first, so "who was that" is on the first screen and the empty half of the page is used.
- **Up next's removal** asks first with Cancel focused; afterward focus goes to the neighbor, or to the next shelf when it was the last.
- **Series**: Share (§3.6) last in the hero's row; Order beside All episodes; a Pictures shelf when `series` has more than one, each opening full screen with its credit.
- **Google sign-in**: one column, Apple then Google, one size (iOS §3.6d), through the same `webAuthenticationSession` code the phone uses, moved to a shared file (SwiftUI's `authenticate(using:callback:)` lists tvOS 17.4). `presentationContextProvider` and `prefersEphemeralWebBrowserSession` do not exist on tvOS.

### 5.7 Recording with an iPhone (only after question 1)

- **Scope:** a part I hold in a shared ear drama or a class, and Record in a reading led by a phone. **Not** a new solo recording: the TV cannot keep it. Each take goes to the director's device as it does from a phone, and waits in Caches only until the Worker accepts it. The screen says **"Keep the Apple TV on until your takes are sent."** while any wait.
- **Flow:** Record on my part → the system's `continuityDevicePicker` if no phone is connected → microphone permission → the microphone check once (Decision 097) → the reader with the cue line, then my line lit, with the level at its side; **Keep** is the default focus after a take, then **Again**, then **Play**.
- **Sound:** the television's speakers would be recorded by the phone. Without headphones on the TV's output, cues are shown and not played, which is already Decision 097's rule ("without them no cue is played aloud").
- **Hardware:** `AVContinuityDevicePickerViewController.isSupported` false means Record is absent, not explained.
- **Consent, age, and account rules** are the phone's, unchanged (PLAYS §2.3, §12.12 item 8).

## 6. Shared code to reuse, and what must move

Already compiled for tvOS, use as they are: `LibraryScripts`, `PlayRow`, `PlayCollections`, `FindCore`, `PlayPage`,
`ScriptReading`, `ReaderPrefs`, `ReaderPosition`, `ReadAlong`, `VoiceCast`, `DeviceVoices`, `VoicePreview`, `LiveListenThrough`,
`SystemListenSpeaker`, `FinishedListen`, `SharedListen`, `ReadSession`, `ReadCore`, `ReadScreenBody`, `ScreenSpeaker`,
`ReadSound`, `ShareCard`, `ShareCode`, `ScenePage`, `SceneReading`, `EmptyState`.

| Move | Why it will not compile today | How | Batch |
| --- | --- | --- | --- |
| `AlongModel` (lines 1 to 219 of `Shared/AlongModel.swift`) to `Core/Plays/AlongModel.swift`, guard `os(iOS) \|\| os(macOS) \|\| os(tvOS)` | it stores a `ProductionStore` and takes a `PlaysLibrary`, both absent on tvOS | Replace `store` and `production` with two closures: `entries: (LiveListenThrough) -> [ListenEntry]` and `takeURL: (Take) -> URL`. The `PlaysLibrary` initializer becomes an extension in `Shared/` for iOS and macOS. `AlongTransport` stays where it is | TV2 |
| `ReaderStore` to `Core/Plays/ReaderStore.swift`, no guard | it sits in `ScriptReader.swift` | as is: `UserDefaults`, same keys | TV2 |
| `PlaySearchModel`, guard widened | `run` takes a `PlaysLibrary` | pass the rows, the names, and a shard-reading closure | TV3 |
| `ReadOpening`, `ReadName`, `ReadHandover` to `Core/Plays/ReadOpening.swift` | they sit in `Shared/ReadViews.swift` | as is | TV4 |
| Google sign-in (`AccountScreen.swift:286-340`) to `Shared/GoogleSignIn.swift` | the file is iOS and macOS | one view modifier, three platforms | TV6 |
| `VoiceCastViews`' model half | the sheet is iOS and macOS | `VoiceCastModel` already compiles; write the TV's list new | TV7 |
| `LiveAudio`, `RecordingSession`, `MicCheck`, `ReadRecord` | guarded; category and ports differ | add a tvOS route source (`ContinuityMicrophone_tvOS.swift`) behind the `LiveAudio` protocol, never a second recorder | TV8 |

Every move ships with the iPhone and Mac building and their tests green, and changes no behavior there.

## 7. The batches

One builder each, one pull request each, in order. TV3 and TV6 may run beside TV2, since they share only
`RouteDestinations_tvOS`. New screens go in new files: `ContentView_tvOS.swift` (1,895 lines) gains route lines and nothing
else. Builder: Sonnet. All load `app-tv:tvos-platform-patterns` and `app-method:native-platform-first` first; the last column
adds to those. Look at pull requests 115 and 112 before TV0 and TV1: they change `ReadScreenView.swift`,
`ScriptReading.swift`, `docs/SCREENS.md`, and `docs/tvOS-DESIGN.md`.

| Batch | Size | Builds | Files | Also load |
| --- | --- | --- | --- | --- |
| **TV0** Every TV screen can be pictured | S | `Gallery_tvOS`, routes for the ten owed screens, the facts line's loose dot, corrected reasons in §2's two wrong rows | new `apple/Shots/Gallery_tvOS.swift`; `EventLine` in `apple/Shared/Grammar.swift:515`; `tools/shots.json` | `app-shipping:device-observation-harness` |
| **TV1** A play opens | M | §5.1 and its three doors. Until TV2, the first button is **Hear the Opening** (`SceneReading`), and the parts and scenes are facts | new `PlayScreen_tvOS.swift`; `PlaysBrowse_`, `SurpriseScreen_`, `TodaysScene_tvOS.swift`; routes | `app-tv:ten-foot-detail-design`, `app-data:artwork-presentation-design` |
| **TV2** The script reader | L | §5.2, the two moves, Hear the Cast, Read, parts, and scenes wired on §5.1, Read the Script on an episode | new `ScriptReader_tvOS.swift`, `Core/Plays/AlongModel.swift`, `Core/Plays/ReaderStore.swift`; `Shared/AlongModel.swift`, `Shared/ScriptReader.swift` | `app-method:universal-feature-states` |
| **TV3** Find a play | M | §5.3 | `PlaysBrowse_tvOS.swift`; new `PlayFilters_tvOS.swift`; `PlaySearch.swift` | `app-data:catalog-experience-design` |
| **TV4** Lead a reading | M | §5.4 | new `ReadLead_tvOS.swift`, `Core/Plays/ReadOpening.swift`; `ReadViews.swift` | `app-learning:in-room-presenting` |
| **TV5** Shared and finished ear dramas | M | §5.5 | `SharedPlaysScreen_tvOS.swift`; `FinishedViews.swift`; new `HandToPhone_tvOS.swift` | `app-tv:ten-foot-detail-design` |
| **TV6** The listening gaps | M | §5.6 | `ContentView_tvOS.swift` (player, Search, Episode, Library), `FiltersControl.swift`, `AccountScreen_tvOS.swift`, new `Shared/GoogleSignIn.swift` | `app-platforms:installed-app-oauth` |
| **TV7** Voices, and two measurements | M | A Voices list from the reader's rail (part, voice, preview; `VoicePreview`), default speed in Library. Then measure, and record the numbers in `DECISIONS.md` before building: Kokoro's render time for a line and its size in Caches; "play {show}" through `INPlayMediaIntent` | new `Voices_tvOS.swift` | `app-method:universal-feature-states` |
| **TV8** Record with an iPhone | L | §5.7. First day is a proof on the real TV: ten seconds from a paired phone, heard back | `LiveAudio.swift`, `RecordingSession.swift`, new `ContinuityMicrophone_tvOS.swift`, `Studio_tvOS.swift` | `app-platforms:live-capture-and-broadcast` |

With each batch, in the same change set: the §3 rule, the `PARITY.md` cells it moves (to 🚧, and ✅ only after the television
showed it), its `docs/SCREENS.md` section, its `tools/shots.json` routes, and US English copy that passes
`tools/test_us_english.py`. Build all three Apple platforms after any Core move.

## 8. Pictures: the routes each screen needs

`apple/Shots/Gallery.swift` is compiled for iOS and macOS only, so no TV screen without a launch door can be pictured. TV0 adds
`Gallery_tvOS`, keyed by the same `APP_SHOW`, answering an unknown name with "NO SUCH SCREEN" as the other does. The shape of a
route: `{"tvos": {"door": {"APP_SHOW": "PlayScreen_tvOS"}, "expect": "Hear the Cast"}}`.

| View | `expect` | Batch |
| --- | --- | --- |
| The ten owed today: `AccountScreen_tvOS`, `HistoryScreen_tvOS`, `PersonScreen_tvOS`, `ReadAlongPanel_tvOS`, `RadioScreen_tvOS`, `SeriesAboutReader_tvOS`, `ShareCodeSheet_tvOS`, `SharedPlayScreen_tvOS`, `TVAboutScreen`, `TranscriptScreen_tvOS` | a word only that screen draws | TV0 |
| `PlayScreen_tvOS` | `Hear the Cast` (TV1: `Hear the Opening`) | TV1 |
| `ScriptReader_tvOS`; again as `ScriptReader_tvOS, a part` with a part chosen and lines hidden | `Next Line`; `Hide My Lines` | TV2 |
| `PlayFilters_tvOS`, `PlayCollectionScreen_tvOS`; `PlaysBrowse_tvOS` by `APP_START_TAB=search`, `APP_BROWSE_SCOPE=plays` | `Show \d+ Plays`; `plays` | TV3 |
| `ReadLead_tvOS` waiting; again with two readers | `eardrama.org/read`; `Read Open Parts` | TV4 |
| `SharedPlayScreen_tvOS` rebuilt, `HandToPhone_tvOS` | `Listen Through`; `eardrama.org` | TV5 |
| `UpNextList_tvOS`, `AccountScreen_tvOS` signed out | `Up Next`; `Sign in with Google` | TV6 |
| `Voices_tvOS` | `Voices` | TV7 |
| `Studio_tvOS` (with `APP_STUDIO_STUB=1`) | `Keep` | TV8 |

Delete `cannot["tvos:ScenePage"]` ("The TV has no Record tab: it records nothing.") in TV1: the play page draws it. Remove each
name from `owed` as its route lands. Invented data comes from `ShotsServer.swift`; TV4 and TV5 add a room with two readers and a
shared drama with parts in each state.

## 9. How each batch is proved

On the real Apple TV, Ben Bedroom (`atv` in the device bench), under one lease for the whole run (`tools/devlease.py`). Never a
simulator on this Mac. Muted (`APP_MUTE=1`) except for the one check that needs sound. Afterward `tools/atv_teardown.sh`, and
confirm on the device that the app stopped. A picture is read at full size, and says what is wrong before what is right.

| Batch | Do this on the television | It is wrong if |
| --- | --- | --- |
| TV0 | Capture all ten; open `EpisodeScreen_tvOS` | any shows "NO SUCH SCREEN" or Home; the facts line's first row ends in "·" |
| TV1 | Plays, third tile, Select. Then Surprise's play. Then Today's Scene, The Whole Play | any of the three fails to show that play's title and parts; focus is not on the first button; **any screen still says "Read and record on iPhone, iPad or Mac."** |
| TV2 | Hear the Cast on a two-voice play; wait three lines; Pause; Next Line twice; Play; Left, Down three, **Back to the Line**; Menu; open again | the lit line is not the one heard; Play restarts the play; focus cannot return to the rail in one press; the place was lost. Unit: `AlongModelTests` runs pause, step, and resume with a stub speaker on all three platforms |
| TV2 | The longest part in the library (Hamlet), chosen, lines hidden | a hidden line can be read; the page jumps when a line is shown; scrolling drops frames |
| TV3 | Filters: three voices, 15 minutes or less. Count by hand against `library/index.json`. Type a known line | the count differs; a choice leads to nothing; the line opens another place |
| TV4 | Read Together on the TV; join from the iPhone test phone by QR; take a part; Next eight times; Read Open Parts; End | the phone's line differs from the TV's; an unheld line is silent; a held line is spoken; the phone is not told it ended |
| TV5 | A shared drama with one open, one held, one recorded part; then open an invitation link | a part shows the wrong state; the link draws nothing. Source check, with a control: no `List {` in `SharedPlaysScreen_tvOS.swift`, which fails on today's tree |
| TV6 | Scrub from 2:00 to 20:00 and listen; Up Next, Move Up; Google sign-in with the test account; remove one from Up next | playback resumes elsewhere; focus falls to the sidebar after Remove; the session is not there after a relaunch |
| TV7 | Change one part's voice; leave; return; listen | the old voice speaks |
| TV8 | A paired iPhone; three lines of a held part; pull the phone away during the third | the director's device lacks the first two takes; the third is lost without a word; radio playback fails afterward |

Two risks to settle in TV2, on the first day: **how many voices a television has** (log `DeviceVoices.castable().count` and their
quality; with one or two, a cast of six is hard to follow, and TV7's Kokoro measurement moves up), and **focus over a script of a
thousand lines** (a `LazyVStack` of stops; if `scrollTo` and focus fight, as §4.2's letters found, move the focus and let the scroll
follow).

## 10. Questions for the owner

None holds up TV0 to TV7.

1. **May the Apple TV record, with a person's own iPhone as its microphone?** (Decisions 076, 082, 087, and 092 say a TV records
   nothing.)
   - **Yes, for parts in a shared ear drama or a reading (Recommended).** Takes go to the director as they do from a phone. Built last.
   - No. The TV reads, plays, and leads; phones record.
2. **Where do plays live on the TV?** (Decision 092 gives the TV three entries: Home, Search, and Library. Plays are the fourth choice inside Search.)
   - **Add a fourth entry, Plays, once TV3 ships (Recommended).** The phone gives plays a whole section, and the reason for hiding it on the TV ends with this plan.
   - Keep them in Search.

Decided by existing rules, so not asked: the TV may open and lead a reading (the owner asked for parity, and the server already
allows it); the TV shows no class roster or student names beyond a reading's own.

## 11. The screens today

Pictures of December 31, 2026, 3840 by 2160, read at full size and through the fleet's `purpose.py`. Three exist; the fleet's list
counts every other TV screen as not pictured.

| Screen | Files | Picture | Verdict |
| --- | --- | --- | --- |
| Search, Apple TV | apple/tvOS/ContentView_tvOS.swift | SearchScreen-tvOS-922711/apple-tv.webp | Finding: an empty band under the keyboard, and two rarely used buttons above the tiles, push the first row's names off the screen; nobody would guess what "2,659 single recordings" does (TV6) |
| Episode, Apple TV | apple/tvOS/ContentView_tvOS.swift | EpisodeScreen-tvOS-1530c7/apple-tv.webp | Finding: the facts line leaves a loose "·" at the end of its first row (TV0); the cast is below the fold beside an empty half page, and newcomers looking for who spoke went to the show instead (TV6) |
| Now Playing, Apple TV | apple/tvOS/ContentView_tvOS.swift | NowPlaying-tvOS-c36370/apple-tv.webp | Finding: newcomers tried to drag the progress bar, which does nothing; Add to Queue is offered for the episode already playing, and nothing shows what is next (TV6) |
| Plays, and a play's sheet, Apple TV | apple/tvOS/PlaysBrowse_tvOS.swift | not seen | Finding, from the code: every play ends in one sentence naming other devices (TV1). No picture: no route |
| Shared ear drama, Apple TV | apple/tvOS/SharedPlaysScreen_tvOS.swift | not seen | Finding, from the code: two `List`s, against §3.0 (TV5). No picture: no route |
| Surprise, Apple TV | apple/tvOS/SurpriseScreen_tvOS.swift | not seen | Finding, from the code: the play takes no focus (TV1). It has a route and no picture yet |
| Home, Library, Show, Apple TV | apple/tvOS/ContentView_tvOS.swift | not seen | Later: each has a route and no picture yet |
| Account, History, Person, Stations, Transcript, About, Share, Apple TV | apple/tvOS/ | not seen | Later: no route until TV0 |
| Reading screen, pairing, finished drama, Apple TV | apple/Core/Plays/ReadScreenView.swift, apple/Shared/FinishedViews.swift | not seen | Later: no picture; TV4 and TV5 |

None has passed.

## Open, and not proven

- Nothing here was run on a television. The ledger was read in the code; the three pictures are the only things seen.
- The Kokoro, Personal Voice, and Siri rows are possibilities read from Apple's pages, not results.
- Google sign-in on tvOS has not been tried with this app's client; TV6 proves it before the button ships.
- The December count of "n/a" rows in `PARITY.md` is a reading of the file, about 80; each batch corrects its own.
