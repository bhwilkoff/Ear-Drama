# Apple TV parity plan, January 2027

I want someone who knows Ear Drama from their phone to sit down in front of the television and already know where everything
is: the same four sections, the same names, and the same buttons in the same order, with a remote in hand instead of a thumb.

The listening half of the Apple TV app is broad. The other half is nearly absent: **a play on the TV opens a small sheet
that says "Read and record on iPhone, iPad or Mac."** That is the whole play library, and it is what the owner saw
(2027-01-01: *"can you also add parity for Ear Drama on the Apple TV? It seems like there is VERY LITTLE functionality for
that version of the app, while all of the other apps have made large strides in functionality in the last few weeks."*).

**This is the second version.** The first invented a place for plays and names for their buttons. The owner, the same day:
*"I don't really understand why we wouldn't use a design skill to make sure we got this right and I further don't understand
why we would deviate from the design patterns that users would already be aware of from our other platforms. Can we use actual
skills for working on functionality and design rather than just guessing at what might work?"* So every screen here starts from
the iPad, Mac, or web screen people already know, keeps its names, order, grouping, and verbs, and lists each difference with
the reason the television needs it (§5). §6 is the critique of these designs and what it changed.

**Recording is open.** Asked whether the TV may record, with a person's own iPhone as its microphone, for their parts in a
shared ear drama or a reading, the owner chose *"Yes, with iPhone mic"* (2027-01-01, Decision 107).

Made from `origin/main` at 9d2205d3, from source and from the pictures named in §5. Nothing was built or run for it.

**Order of work:** TV0 pictures, plain defects, and a microphone proof; TV1 the Record section and a play's page; TV2 the script
reader; TV3 the cast sheet and Library's Making side; **TV4 recording with an iPhone**; TV5 readings; TV6 finding a play; TV7 the
listening gaps; TV8 voices.

**Skills used for this design:** `KUI:screen` (each screen's purpose, layout, hierarchy, states, and accessibility),
`KUI:review` (§6), `app-tv:ten-foot-detail-design`, `app-tv:tvos-platform-patterns`, `app-method:learner-experience-design`,
`app-method:mobile-first-density-design`, `app-method:native-platform-first`, and
`app-platforms:cross-platform-parity-discipline`.

---

## 1. What the TV app is for

- **Who:** one or more people on a sofa, one remote, often a phone each. In the evening, for half an hour or more.
- **What they came to do, most often first:** put on a show; hear a play read; read a play together; finish the show they
  were partway through; record their part in something a friend started.
- **What does not belong:** anything that needs exact pointing, much typing, a file, a printer, a pencil, or a student's name.
  A phone does those, and the TV hands over with a QR code to the exact place (§5.9).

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

## 3. The map of the app, and the rules this plan changes

**Four sections, in this order: Home, Search, Record, Library**, with the symbols `AppTab` already holds. iOS-DESIGN §3.1: "Each
section owns one verb ... Record making an ear drama (your productions, then the plays, with its own play finder), Library yours.
**Record this** sits beside Play on any page with a castable script." The TV had three only because it recorded nothing.

| Section | On iPhone, iPad, Mac, Android, and the web | On the TV after this plan |
| --- | --- | --- |
| Home | On the air, Resume, the dial, Start a show, Today's Scene, Made here | The same. Today's Scene gains **Read** |
| Search | Shows, Voices, Ear dramas; typed words also find plays, characters, and lines | The same. **The Plays scope goes**; its shelves move to Record |
| Record | Join With a Code; Yours; Classes; Today's Scene; Your Scripts; Plays; Made here | The same order. Classes and Your Scripts stay on a phone (§5.1) |
| Library | Listening and Making, over one foot | The same. Making lists the shared ear dramas |

`docs/tvOS-DESIGN.md` says: "Bring the next change back to a rule here, or bring a new rule first." The rules below are amended in
the same change as this plan, each marked with the batch that builds it. Until that batch lands, the code still follows the old
words, and `PARITY.md` keeps its cells.

| Rule | Old words | New rule | Batch |
| --- | --- | --- | --- |
| tvOS §2.1 | "Three sidebar entries, hard set ... Record is n/a on the TV" | Four: Home, Search, Record, Library | TV1 |
| tvOS §3.5b | a play tile opens "the one line 'Read and record on iPhone, iPad or Mac.'" | A play tile opens the play's page | TV1 |
| tvOS §4.2, §4.2a | Plays is a fourth scope in Search, with "no facets, no scenes, no line search, no record door" | Search has three scopes. Plays are in Record, with the finder every platform has | TV1, TV6 |
| tvOS §4.10, D3-8 | Surprise's play "takes no focus (the TV records nothing)" | It opens the play's page | TV1 |
| tvOS §4.13 | "A read-along panel only ... No Read door" | The script reader, in its Scroll layout | TV2 |
| tvOS §4.6 | Library is "Listening only" | Listening and Making | TV3 |
| tvOS §4.12, PLAYS §11.7 rule 12 | "Nothing is claimed, recorded, uploaded, invited, or published there" | Take Part, Put Down, and Record work. Inviting and publishing stay on the director's phone or computer | TV3, TV4 |
| tvOS §4.12a item 3 | "No microphone check ... and no age question ever show" | Both show, in the phone's words | TV3, TV4 |
| PLAYS §2.9, §2.16, §6, platform table | "tvOS records nothing" | The TV records through a person's own iPhone, and sends each take on | TV4 |
| PLAYS §12.2, tvOS §4.13 | the TV "never leads, holds no part, records nothing" | True of the **Screen** role, unchanged. A TV may also join as a reader, and start a reading | TV5 |
| tvOS §3.5 | "Full-screen cover: Now Playing and the transcript reader only" | and the script reader, which is also the studio and the reading | TV2 |
| tvOS §5.3, §11.6, §12 E1, §3.6, §4.9 | no moving the progress bar; Add to Queue in the player; no Share on a show; Google sign-in "does not exist on tvOS" | §5.10 | TV7 |

**Unchanged and binding on every new screen:** §1.4 at most two levels from a tab (a cover is not a level); §1.5 Back is never
intercepted outside a cover; §1.7 "Only essential words on screen"; §3.0 one 80 pt margin, no `List`; §6.1 never
`.buttonStyle(.plain)`; §7.1 no text under 29 pt; R13 no list or blurb written by the app; PLAYS §2.16 rule 1, one lead at a time.

## 4. The feature ledger

Enumerated from `apple/Shared`, `apple/iOS`, `apple/macOS`, `apple/App`, and `android/.../ui` against `apple/tvOS` and the
shared code compiled for it. **M** missing. **T** there but thin. **U** there but wired to nothing. **A** correctly absent.
**=** at parity.

### 4.1 Plays: finding and reading

| What the phone, tablet, and Mac do | Source | TV today | State | Batch |
| --- | --- | --- | --- | --- |
| A Record section | `RecordScreen.swift` | no entry; its shelves hide in Search | **M** | TV1 |
| Open a play's page | `PlaysScreens.swift`, `PageParts.swift` | `PlayAbout_tvOS`, a sheet with one sentence | **U** | TV1 |
| Open the play Surprise drew | `SurpriseScreen.swift` | a card that takes no focus | **U** | TV1 |
| Read from Today's Scene, and from a card | `TodaysScene.swift`, `PlayFind.swift` | Hear It only | **T** | TV1, TV2 |
| Scenes for two voices, Same voices and length, More by the author | `PlayNeighbors` | nothing | **M** | TV1 |
| Read the script: contents, search, text, place kept | `ScriptReader.swift` | nothing | **M** | TV2 |
| Hear the Cast, with previous line, next line, and speed | `AlongModel.swift` | a panel for a drama only | **M** | TV2 |
| I'm Playing, Next Line, Hide My Lines | `ScriptReader.swift` | nothing | **M** | TV2 |
| Read the Script from an episode | `SourcePages.swift`, `ListScreens.swift:1059` | nothing | **M** | TV2 |
| Voices, Length, Form, Era, Sort, Filters; All of a shelf | `PlayFind.swift`, `FindCore.facets` | 12 tiles, then a dead end | **M** | TV6 |
| Scenes as cards; characters and lines for typed words | `PlayFind.swift`, `PlaySearch.swift` | title and author only | **T** | TV6 |
| Choose a voice for each part; default speed; better voices | `VoiceCastViews.swift`, `VoiceSettingsViews.swift` | automatic cast only | **M** | TV8 |
| Turn pages, two facing pages | `ScriptReader.swift` | | **A** the reader's own Scroll layout is the TV's: focus moves by line | |
| Marks and ink | `ReaderMarks.swift`, `ReaderInk.swift` | | **A** they need a text selection or a pencil | |
| Print | `ScriptPrintViews.swift` | | **A** printing is not supported in tvOS | |

### 4.2 Plays: performing and sharing

| What the phone, tablet, and Mac do | Source | TV today | State | Batch |
| --- | --- | --- | --- | --- |
| The cast sheet of a shared ear drama | `ProductionScreen`, `SharedPlaysViews.swift` | two `List`s, text only | **T** breaks §3.0 | TV3 |
| Take Part, Put Down | `RelayViews.swift`, `SharedPlays` | nothing | **M** | TV3 |
| Listen Through and Read Along with pause, line step, speed | `AlongModel.swift` | Listen and Stop | **T** | TV3 |
| An invitation link | `InviteScreen.swift` | `Route.invitation` draws `EmptyView()` | **U** | TV3 |
| Library's Making side | `ListScreens.swift:1649` | one shelf | **T** | TV3 |
| Made here | `HomeRows.swift:213` | nothing | **M** | TV3 |
| **Record my part: microphone check, studio, Again, Keep, takes** | `StudioViews.swift`, `RecordingSession.swift` | nothing | **M** | TV4 |
| Join With a Code, as a reader; take parts | `JoinSheet.swift`, `ReadRoomReader.swift` | only a screen | **M** | TV5 |
| Read Together: start, lead, end | `ReadViews.swift:285`, `ReadRoomReader.swift:188` | nothing | **M** | TV5 |
| Record in a reading someone else leads | `ReadRecord.swift` | nothing | **M** | TV5 |
| Be the reading's screen, with sound pads | `ReadScreenView.swift` | built | **=** | |
| A new ear drama of my own; Try a Line | `RecordScreen.swift`, `TodaysScene.swift:411` | | **A** it would live only on a device that may not keep a file; Record This opens it on the phone (§5.9) | |
| Mix it, share the file, save a copy, publish | `ExportViews.swift` | | **A** the takes are on the director's device | |
| The sound board | `SoundStudioViews.swift` | | **A** its work is a tenth of a second on a timeline | |
| Add, edit, or cast a script by ear | `OwnScreens.swift`, `EarScreen.swift` | | **A** files and long typing; Decision 088.3 | |
| Classes, and a class seat's Your Parts | `ReadViews.swift`, `RelayViews.swift` | `.classPage`, `.classCasting`, `.parts` draw `EmptyView()` | **A** as a screen, **U** as a link: a student's name shows "on their own device" only (PLAYS §12.12 item 11). The link opens §5.9 | TV1 |

### 4.3 Listening

| What the phone, tablet, and Mac do | Source | TV today | State | Batch |
| --- | --- | --- | --- | --- |
| Move to any point in an episode | `PlayerControls.swift` | skip buttons; **the bar looks draggable and is not** (picture seen) | **T** | TV7 |
| See and change what is next, in the player | `QueueViews.swift` | "Add to Queue" for the episode already playing | **T** | TV7 |
| Remove from History or the queue, asking first | `LibraryPlaces.swift` | removes at once; focus is left to the engine (§12) | **T** | TV7 |
| Share a show | `ListScreens.swift` | episode only | **M** | TV7 |
| A show's pictures, and Order | `ListScreens.swift` | nothing | **M** | TV7 |
| Sign in with Google | `AccountScreen.swift:323` | Apple only | **M** | TV7 |
| Single recordings and By Decade | `ListScreens.swift:538`, `HomeBrowse.swift` | two buttons above the tiles; rarely used (picture seen) | **T** | TV7 |
| The facts line | `EventLine` | wraps and leaves " ·" at the end of a line (picture seen) | **T** | TV0 |
| "Play {show}" with Siri | `ListenIntents.swift` | nothing | **M**, prove first | TV8 |
| Home, stations, dial, series, episode, person, transcript, captions, queue, sleep, speed, level, AirPlay, radio, SharePlay in a call, history, account, Top Shelf | | built | **=** | |
| Listen Together outside a call | `ListenTogetherViews.swift` | | **A** tvOS cannot place a FaceTime call (tvOS-DESIGN §5.5) | |
| Downloads; radio as a download | `DownloadStore.swift` | | **A** nothing may be kept for good (owner, 2026-10-28: "No need for downloads on tv") | |
| Export my data; save a copy | `AccountScreen.swift` | | **A** no files and no share sheet; the phone has the same data | |
| Shortcuts, Spotlight, Handoff, widgets, CarPlay, keyboard commands, menus, windows | | | **A** not on tvOS | |
| Scripts on other sites | `SourcePages.swift` | | **A** no browser; TV2 shows the page's QR code instead | |

Android adds nothing the Apple apps lack for a TV: its screens were read for control names and match the rows above. Android
TV is a stub that is not shipped, so it is no model to copy.

## 5. The screens

Each screen below names the screen it mirrors and the picture of it that was read at full size. Pictures are in
`~/.humanshaped/shots/ear-drama/p/`. The sketches show order and weight, not exact sizes; the TV's canvas is 1920 by 1080 points
with an 80 pt margin. New files sit in `apple/tvOS/` behind `#if os(tvOS)` and draw with `TenFoot_tvOS.swift` (`TVHero`, `TVShelf`,
`TVWideCard`, `TVFace`, `TVFocusRing`, `TVBareButtonStyle`) and `TypeRamp`. Loading, empty, error, and offline use the existing
`ProgressView`, `EmptyState`, and `OfflineLine` with the words the other platforms use.

**Four differences hold on every screen**, so they are said once:

1. **Nothing is filled but the focused thing.** Elsewhere the lead button is filled in ink (PLAYS §2.16 rule 1). On a television
   the filled thing is where the remote is, so the lead is instead **where focus starts**. The order of buttons never changes.
2. **A card is one stop.** A small button in a card's corner cannot be aimed at. Its act moves to the card's page, and to a held
   Select.
3. **A grid of a few things is a shelf, and All is its last tile**, so each section is one press of Down.
4. **Back replaces Close, Done on a page, and Cancel.** Print, Marks, Ink, and the page count are not drawn (§4.1).

### 5.1 Record (`RecordScreen_tvOS`)

**Mirrors** `RecordScreen` on iPad and Mac (`RecordScreen-e49fdf/ipad-sideways.webp`, `mac.webp`) and the web
(`view-record-b940c0/web-1440-wide.webp`).

```
 iPad, sideways                              Apple TV
+------+-------------------------------+    +------+---------------------------------------------+
| Home | Join With a Code  Make  Add   |    | Home | [Titles, authors...] [Join With a Code]     |
| Srch | Record                        |    | Srch |                      [Add a Screen]         |
|>Rec  | [Titles, authors, characters] |    |>Rec  | Yours                                       |
| Lib  | Yours                         |    | Lib  | [(Trifles  )] [ Riders  ] [ All ]           |
|      | Classes                       |    |      | Today's Scene                               |
|      | TODAY'S SCENE  | script page  |    |      | A Maker of Men        | ALFRED: Is she...   |
|      | [Try a Line]   |              |    |      | Alfred Sutro · 2      | EDITH: Not yet...   |
|      | [Hear It][Read]|              |    |      | voices · About 20 min |                     |
|      | Plays [Voices][Length][Form]  |    |      | [Hear It] [Read]      |                     |
|      | Scenes for two voices 221 All |    |      | Plays  [Voices][Length][Form][Era][Sort]... |
|      | [card][card][card]            |    |      | Scenes for two voices  221                  |
+------+-------------------------------+    +------+---------------------------------------------+
```

- **Order:** the field, Join With a Code, Yours, Today's Scene, Plays (chips, then shelves, then the grid under its sort title and
  count), Made here last. Each is absent when empty, as in `RecordScreen.swift`.
- **Where focus starts:** the first card in Yours; with none, **Hear It**. Both are on the first screen.
- **Yours** shows the shared ear dramas this account is in (`SharedPlays.remote`, `ProductionProgress.shown`): the play's title, the
  state line, and my part. Select opens §5.5. Newest first, two, then All, to the Yours page, with the phone's title and empty words.
- **Shelves** are `FindCore.rails` with scenes, headed and counted as on the phone; each ends in an **All** tile. TV1 draws the
  shelves that are on the TV today plus the scenes shelf; TV6 adds the chips, the grid, and typed words.
- **The field** is a button worn like a field, with the same words; Select opens a page whose `.searchable` is the system keyboard.
- **States:** "This did not load." with Try Again; "You are offline."; "No plays yet." Yours signed out is absent.

| Difference | Why |
| --- | --- |
| No title "Record" | No tab on tvOS draws one; the sidebar names it (§4.2) |
| The field opens a page | `.searchable` in a tab pins the keyboard over the top third of the screen |
| **Add a Screen** is here, beside Join With a Code, and leaves Library | Both are how a reading reaches this TV, and every other platform keeps readings in Record |
| No Make a Class, Add a Script, Classes, or Your Scripts | Student names, files, and long typing (§1). Three buttons that only point at a phone would sit above everything people came for |
| No **Try a Line** | It makes a new recording on the device, which a TV may not keep |
| A scene card opens the reader at that scene | On a phone it opens that scene's own new ear drama (§2.12), which a TV cannot hold |

### 5.2 A play's page (`PlayScreen_tvOS`)

**Mirrors** `PlayPageBody` (`PlayScriptScreen-e86bf9/ipad-sideways.webp`, `mac.webp`).

```
 iPad, sideways                              Apple TV
+--------------------------------------+    +------------------------------------------------------+
| [label]  STAGE PLAY · COMEDY         |    |  [        ]  STAGE PLAY · COMEDY                     |
|          Trifles                     |    |  [ label  ]  Trifles                                 |
|          Susan Glaspell, 1876-1948   |    |  [        ]  Susan Glaspell, 1876-1948               |
|          5 voices · About 26 min ||| |    |  [        ]  5 voices · About 26 min   ||||| bars    |
| [Record This][Read][Read Together][P]|    |  [Record This] [(Read)] [Read Together]              |
| Parts                                |    |  Parts                                               |
| [o Mrs. Hale 98][o Peters 62][...]   |    |  [o Mrs. Hale] [o Mrs. Peters] [o Attorney] [o Sher..|
| [o Sound   ][o Stage directions]     |    |  [ 98 lines  ] [ 62 lines    ] [ 41 lines ] [ 30 li..|
| Scenes for two voices                |    |  Scenes for two voices                               |
| Same voices and length               |    |  Same voices and length                              |
| More by Glaspell                     |    |  More by Glaspell                                    |
+--------------------------------------+    +------------------------------------------------------+
```

- **Record This** keeps its place and its meaning: "Record this opens the cast sheet" (§2.16 rule 10). When this account is in a
  shared ear drama of this play, it opens that cast sheet (§5.5; with several, a `Menu` naming each director and date). Otherwise it
  opens **Record This** on your phone (§5.9).
- **Where focus starts:** **Read**, except when a shared ear drama of this play holds a part of mine with open lines: then **Record
  This**, which is §2.16 rule 1's "the next thing that moves this person's play forward".
- **Parts**, in the phone's order, Sound and Stage directions last: the dashed ring, the name, its lines, its bars. Select opens the
  reader with that part as I'm Playing. Sound and Stage directions take no focus.
- **Read Together** arrives with TV5 and is absent until then. Rights line and picture credit last, one quiet stop.
- **States:** the board draws from `PlayRow` at once; the buttons wait for `LibraryScripts.script(id:)`; "Play not found" with Try Again.
- **Doors:** every play tile (delete `PlayAbout_tvOS`), Today's Scene's title, and Surprise's play, which becomes a real `Button`.
- **Route:** `enum PlayRoute_tvOS: Hashable { case play(String), collection(String), scenes(Int) }`, registered beside
  `SharedPlayRoute` in `RouteDestinations_tvOS`. The shared `PlayRoute` is compiled out of tvOS; do not move it.

### 5.3 The script reader (`ScriptReader_tvOS`)

**Mirrors** `ScriptReaderView` in its **Scroll** layout (`ScriptReaderView-e109c6/ipad-sideways.webp`;
`ReaderWindow-macOS-469725/mac.webp`), with the pane the studio already puts at the script's right
(`StudioPanel-b57bf8/ipad-sideways.webp`; PLAYS §2.9 rule 7).

```
 iPad, sideways                              Apple TV
+--------------------------------------+    +-----------------------------------+------------------+
| Close  Contents Search Text Voices P |    |  MRS. HALE   I'd hate to have men |  Trifles         |
|                                      |    |              coming into my       |  [I'm Playing   ]|
|  MRS. HALE   I'd hate to have men    |    |              kitchen.             |  [Next Line     ]|
|              coming into my kitchen. |    |                                   |  [Hide My Lines ]|
|  MRS. PETERS Of course it's no more  |    | |MRS. PETERS Of course it's no    | [(Hear the Cast)]|
|              than their duty.        |    | |            more than their duty.|  [Record        ]|
|                                      |    |                                   |                  |
| [I'm Playing][Next Line][Hide My     |    |  MRS. HALE   Duty's all right,    |  [Contents      ]|
|  Lines][Hear the Cast][Record] 1 of 9|    |              but I guess that...  |  [Search]        |
+--------------------------------------+    |                                   |  [Text] [Voices] |
                                            +-----------------------------------+------------------+
```

- **The pane** holds the bottom bar's controls in their order, then the toolbar's in theirs. While it reads, the top group becomes
  `AlongTransport`'s, in its order: who is speaking (not a stop), **Previous Line**, **Play / Pause**, **Next Line**, **Speed**, **Stop**.
- **The script:** the speaker column at the left and the words at its right, as on every platform; 38 pt to start, 31 and 48 through
  Text's Smaller and Larger. My part's lines carry its hue as a bar, my cue is underlined, directions are muted. Layout is
  `PlayPage.layoutOf`. A speech over eight lines is cut at sentence ends into stops of at most eight.
- **Where focus starts:** **Hear the Cast** when opened by Read; the chosen line when opened at a part, a scene, a character, or a line.
- **The focus contract.** (1) Each column is one `.focusSection()`. Right from any line goes to the pane; Left from the pane goes to the
  line being spoken, or the kept place. (2) While it reads and focus is in the pane, the spoken line stays in the upper third. Moving
  focus into the script stops the following, and **Back to the Line** then leads the pane, as on the phone. (3) Two marks, two states
  (§4.7a): the spoken line has the ink bar, the focused line has the focus plate. (4) Select on a line while it reads plays from there;
  on a hidden line of mine, shows it until focus leaves. (5) Play/Pause on the remote is Play / Pause, and starts Hear the Cast when
  nothing plays. (6) Back closes the cover, stops the voice, and keeps the place.
- **Record** follows Record This (§5.2). In a shared ear drama where I hold a part, it turns the pane into the studio (§5.6).
- **From an episode:** **Read the Script**, where the phone shows it, opens this reader when the library holds the play; for a page on
  another site it opens the §3.6 QR sheet.

| Difference | Why |
| --- | --- |
| The two bars are one pane at the right | From the middle of a thousand lines a bar above or below is hundreds of presses away. The pane is one press from any line, and it is where iPad and Mac put the studio |
| Scroll layout only | Focus moves by line; a page that turns under the focus ring loses it |
| No word mark while it reads | PLAYS §2.11 rule 10, unchanged |

### 5.4 Finding a play: Filters, All, Scenes, and typed words

**Mirrors** `PlayFacetMenus` and `PlayFiltersSheet` (`PlayFiltersSheet-3359e8/ipad-sideways.webp`), `PlayCollectionScreen`
(`PlayCollectionScreen-59ae07/ipad-sideways.webp`), `PlayScenesScreen` (`PlayScenesScreen-6ec2cd/mac.webp`), and
`PlaySearchSections`.

```
 iPad: Filters                               Apple TV: Filters
+--------------------------------------+    +------------------------------------------------------+
| Clear Filters   Filters              |    | Filters                     [(Show 1,186 plays)]     |
|                 Show 1,186 plays     |    |                             [Clear Filters]          |
| Voices   2 (141)  3-4 (402) ...      |    | Voices   [2  141] [3-4  402] [5-6  301] [7-10  ...]  |
| Length   Up to 10 min (69) ...       |    | Length   [Up to 10 min  69] [10-20  212] ...         |
+--------------------------------------+    +------------------------------------------------------+
```

- The chips on Record keep their names and order: **Voices, Length, Form, Era, Sort, Filters**, with a leading **Clear** when one is
  set. Each is a system `Menu` with its counts; **Filters** opens the full-screen page above. Every choice updates the count in
  "Show 1,186 plays"; a choice that would leave nothing is not offered (`FindCore.counts`).
- With a chip set, the shelves give way to the grid, as on the phone, five tiles across.
- **All** opens `PlayCollectionScreen_tvOS`: title, "27 plays", the grid. **Scenes for two voices** opens three scene cards across.
- **Typed words** give the phone's sections as shelves: Plays, Characters, Lines. A character opens the reader with that part chosen; a
  line opens it at that line. "No plays match “hale”." and "Nothing matches these filters." with **Clear Filters** are the phone's words.
- **Differences:** tiles carry no corner Read button (a held Select offers Read); Filters is a page, not a sheet, because a sheet's list
  scrolls under the overscan line.

### 5.5 The cast sheet and an invitation (`SharedPlayScreen_tvOS`, rebuilt)

**Mirrors** `ProductionScreen` (`ProductionScreen-20659f/ipad-sideways.webp`) and `InviteScreen` (`InviteScreen-5f0860/mac.webp`).

```
 iPad, sideways                              Apple TV
+--------------------------------------+    +------------------------------------------------------+
| [label] EAR DRAMA                    |    |  [        ]  EAR DRAMA                               |
|         Trifles                      |    |  [ label  ]  Trifles                                 |
|         5 parts · 231 lines          |    |  [        ]  5 parts · 231 lines                     |
| [Listen Through][Read Along][Invite] |    |  [Listen Through] [Read Along]                       |
| 62 lines still need a voice.         |    |  62 lines still need a voice.                        |
| [o Mrs. Hale    ][o Mrs. Peters   ]  |    |  Parts                                               |
| [  Sam · recorded][ You · 12 of 62 ] |    |  [o Mrs. Hale    ] [o Mrs. Peters ] [o Attorney ]    |
| [o Attorney     ][               ]   |    |  [ Sam · recorded] [ You · 12 of 62] [ 41 lines ]    |
| [ Take Part     ]                    |    |                    [( Record )    ] [ Take Part ]    |
+--------------------------------------+    |  People   (o) Dana, Director   (o) Sam   (o) You     |
                                            +------------------------------------------------------+
```

- **A part's card is one stop, and its act is written on it**: **Record** (my part, lines open), **Record Again** (my part, done),
  **Take Part** (open). Someone else's part has a state and no act, and takes no focus (§3.5b). Held Select on mine: **Put Down**, which
  asks. State words are §4.12a's, unchanged: "Pat · 12 of 44", "Pat · recorded", "Left silent".
- **Where focus starts** is §2.16 rule 2's order: Recorded, **Listen Through**; my part with open lines, its **Record**; an open part, the
  largest **Take Part**; else **Listen Through**.
- **Order of parts:** the phone's, unchanged. A shelf shows only four, so it opens scrolled to the card that focus starts on: a part that
  can be acted on is in sight, and the order is still the one people know.
- **Listen Through** and **Read Along** open the reader (§5.3) in production mode. An open line is read by the device and says "Device
  voice", as now. No route serves another person's take to a member (Decision 082), and that does not change.
- **Take Part** asks what the phone asks, in its order: the account, then once per account "What year were you born?" (§12.12 item 8), as a
  full-screen list of years with no year chosen and focus on **Cancel**.
- **People:** faces with names; held Select offers **Report** and **Block**, with Cancel focused. **Invite** is absent: the director shares
  a link from the device that holds the play.
- **An invitation link** opens this same page with the phone's words "Ear drama · in progress", **Take Part**, and **Not Now**.

### 5.6 Recording: the microphone check and the studio (`Studio_tvOS`)

**Mirrors** `StudioPanel` (`StudioPanel-b57bf8/ipad-sideways.webp`, `StudioWindow-macOS-13f96e/mac.webp`) and `MicCheckPanel`
(`MicCheckPanel-c64496/android-tablet.webp`). The studio is the reader with its pane changed (PLAYS §2.9 rule 1), so the script, the
focus contract, and Back are §5.3's.

```
 iPad, sideways                              Apple TV
+---------------------------+----------+    +-----------------------------------+------------------+
| MRS. HALE   I'd hate to.. | MRS.     |    |  MRS. HALE   I'd hate to have     |  MRS. PETERS     |
|   Sam                     | PETERS   |    |    Sam       men coming into...   | 12 of 62 recorded|
| +-----------------------+ | 0 of 62  |    | +-------------------------------+ |  [Run through|   |
| | MRS. PETERS Of course | | [Start   |    | | MRS. PETERS  Of course it's   | |   Line by line|  |
| |             it's no.. | | Record.] |    | |              no more than     | |   Step]          |
| +-----------------------+ | Cast     |    | |  (o)         their duty.      | |  Line 13 of 62   |
| MRS. HALE   Duty's all    | Microph. |    | +-------------------------------+ |  [<] [( O )] [>] |
|   Sam                     | Hear My  |    |  MRS. HALE   Duty's all right...  |  ||||||.... level|
|                           |  Line    |    |    Sam                            | [Cast][Micropho.]|
+---------------------------+----------+    +-----------------------------------+------------------+
```

**The steps, which are the phone's with one added:**

1. **Record** on the part, then **Start Recording** in the pane, in the record red, with focus on it.
2. *The one added step:* with no iPhone connected, the system's own `continuityDevicePicker` opens. Dismissed, focus is back on **Start
   Recording**, and nothing is said. On an Apple TV where `isSupported` is false, **Record** opens §5.9 for that part instead.
3. Microphone permission, then the **microphone check once a session** (§4.3 rule 3): the input's name ("Maya's iPhone"), the level meter,
   **Headphones** or **No Headphones** as the route reports it, and **Start Recording**, which has the focus. "Cues are shown, not
   played." stands only without headphones. A television's own speakers are never headphones, so without them rule 7 holds: nothing
   sounds while the microphone is open. The iPhone's microphone is not a Bluetooth one, so rule 9's refusal does not touch it.
4. The studio opens in **Step**, as a first studio session does everywhere (§2.16 rule 5). Select on the round button starts; one second
   of silence, or Select, ends the take.
5. **Again**, **With Cue**, **Keep**, in that order, with focus on **Keep**. Then the next line of mine.

- **While a take records**, only three things are bright: the line, the red button, and the level. Nothing moves focus.
- **Keys:** Select is the focused button. **Play/Pause stops a take or a playback and never starts a recording**, so a press in the dark
  cannot open a microphone. Back during a take ends it and keeps it for review; Back again closes the studio.
- **Where a take goes.** Written first to `Caches/Takes/{production}/`, then sent through the Worker to the director's device, with the
  phone's own state words: "On this device · sends when Dana is in Ear Drama", "Sending", "Sent" (§12.11 rule 2), and its back-off. The
  file is deleted at `201`. **The Worker's row, not the file, says a line is recorded**, since tvOS may empty Caches while the app is
  closed: a line whose file is gone and whose row never came is open again.
- **Leaving with takes unsent** asks: "3 takes are only on this Apple TV." **Stay** (focused), **Leave**. They go on sending while the app
  is open.
- **My own ear drama, when I am its director,** needs one Worker change. Today a director's take is "recorded only", never passed on
  (`plays.js:688`, `plays-audio.js:126`), because the phone that made it keeps it. A TV cannot. So a take may say `"elsewhere": true`:
  `direct: (director && !meta.elsewhere) || !!replacing`. It is then relayed like any other, to the director's own phone or computer while
  the cast sheet is open there. That device imports it as its own take. Words: "On this device · sends when Trifles is open on your phone
  or Mac".
- **A microphone that leaves** (the phone is taken, locked, or called): the take ends and is kept for review, the phone's one fault sentence
  stands in the row (§4.7), and **Start Recording** opens the picker again. Put `.playback` back at once, or every show on the TV falls
  silent (measured in Archive Watch, §2).
- **Cast, Hear My Line, Run-Up, Device Voice Speed, and the take list** (Play, With Cue, Choose, Delete) keep their names. A held Select on a
  line of mine opens its takes.

| Difference | Why |
| --- | --- |
| The iPhone picker before the first take | The television has no microphone. It is the system's own screen |
| Only parts in a shared ear drama or a reading, never a new one | The owner's answer, and a TV may not keep a file |
| Focus on Keep, where the phone fills it | The same lead, in this platform's form |
| The alert on leaving | Elsewhere a waiting take is safe on the device. Here the system may delete it |

### 5.7 Reading together (`ReadRoom_tvOS`)

**Mirrors** the reader's room bar (`ReadRoomReader.swift`), `RoomPartsSheet`, `RoomPeopleSheet`
(`RoomPartsSheet-1db663/mac.webp`, `RoomPeopleSheet-74acdc/mac.webp`), and `ReadScreenView` (`ReadScreenView-f36536/ipad-sideways.webp`).

```
 iPad: the room bar, in the reader           Apple TV, leading
+--------------------------------------+    +-----------------------------------+------------------+
|  MRS. HALE   I'd hate to have men... |    |  MRS. HALE   I'd hate to have...  |  Dana is reading |
| |MRS. PETERS Of course it's no more  |    | |MRS. PETERS Of course it's no    |  [3 here]        |
|  MRS. HALE   Duty's all right...     |    | |            more than their duty.|  [Parts]         |
|                                      |    |  MRS. HALE   Duty's all right...  |  [Back]          |
| Dana is reading      Sound   3 here  |    |                                   |  [Again]         |
| Parts          Back Again [Next]  ...|    |  +----+ eardrama.org/read         |  [( Next )]      |
+--------------------------------------+    |  | QR | 7K3 M9Q                   |  [Reading ...]   |
                                            +-----------------------------------+------------------+
```

- **Starting:** Read Together on a play's page, as everywhere. Alone in the room, the TV first shows the **Here** sheet, as the phone does
  once: the QR code at 420 pt, `eardrama.org/read`, the code at 112 pt, the names as they arrive, and **Done**.
- **The pane** holds the bar's controls in the bar's order. Focus starts and rests on **Next**, so a scene is read with one thumb, and
  nothing that arrives from the room moves it. When someone else leads, the pane holds **Hide My Lines** (Rehearse), **Parts**, and
  **Reading**, as the phone's bar does, and focus starts on **Parts** until this TV holds one.
- **Reading** opens the phone's menu with its words and order: **Table Read**, **Rehearse**, **Record**; **Lock Joining**; **Read Open Parts**;
  **Go to Line**; **Add a Screen**; **End the Reading**, which asks; the code; **Leave the Reading**.
- **The TV speaks open parts itself** while it leads, when Read Open Parts is on: `ScreenSpeaker.follow` takes the leader's snapshot as
  it takes a screen's. One membership, so "3 here" is right on every device. Sound pads still need a paired screen.
- **Parts**: Take, Release, Taken, and Everyone, as the phone. **Here**: a held Select on a name offers **Remove**, which asks.
- **Record, when the TV leads,** is not offered: takes go to the leader's device, and a TV may not keep them. To record,
  a phone starts the reading and the TV joins it. This is the one menu item missing.
- **Record, when a phone leads and the TV reads:** exactly the phone's row: **Start Recording**, the check without the headphones question
  (§4.3 rule 10), then "Recording" with **Stop**, or "Quiet while others record", and "2 takes on this device" while any wait.
- **Go to Line** is a system number pad on the phone; on the TV it opens **Contents** with the scenes first, then a number field.

### 5.8 Join With a Code (`JoinSheet_tvOS`)

**Mirrors** `JoinSheet` (`JoinSheet-6813ca/mac.webp`) and `ReadRoomScreen` (`ReadRoomScreen-a232b7/ipad-sideways.webp`).

```
 Mac                                         Apple TV
+--------------------------------------+    +------------------------------------------------------+
| Join                                 |    |  Join                                                |
| A reading                            |    |  A reading                                           |
| Read a play aloud with others. The   |    |  Read a play aloud with others. The code is six      |
| code is six letters and numbers...   |    |  letters and numbers, from whoever started it.       |
| A class                              |    |  A class                                             |
| Open the parts you were given...     |    |  Open the parts you were given. The code is eight... |
| Code [         ]   [Join] [Cancel]   |    |  Code [(            )]   [Join]                      |
+--------------------------------------+    +------------------------------------------------------+
```

Decision 106 decides this page: "A place that asks for a code first says what it opens and who gives it." Focus starts on the field, whose
Select opens the system keyboard (a phone nearby offers its own). Six characters join the reading: your name, then **Your Parts**. Eight
characters are a class, which opens §5.9 with that class's address: a student's name belongs on their own device. Refusals are the phone's.

### 5.9 On your phone (`HandToPhone_tvOS`)

One page for the few things a television cannot do, in the form §3.6 already gives Share: a QR code on a white plate, the title, the
address in words, and **Done**. Its title is the button that was pressed.

```
+------------------------------------------------------+
|  Record This                                         |
|  +--------+   Trifles                                |
|  |   QR   |   eardrama.org/?play=trifles             |
|  +--------+                                          |
|               [(Done)]   [Sign In]                   |
+------------------------------------------------------+
```

- **Used by:** Record This for a new ear drama (`https://eardrama.org/?play={id}`, a page with Record this, which records in any browser);
  Record on an Apple TV that cannot use an iPhone; an eight-character class code; and the class links that draw nothing today.
- **Sign In** shows only when signed out, because a shared ear drama of this play may already be waiting. It opens Account.
- When the app comes back to the front, Yours and the cast sheet are read again, so what the phone just started is there.
- Add `SiteLinks.stagePlay(_:)`. `SiteLinks.play(_:)` is an episode's resume link. No app opens `?play=` today, so the phone opens its
  browser; an app link for plays is a change for every platform and is not in this plan.

### 5.10 Library, Search, Home, and the listening gaps

**Library mirrors** `LibraryScreen-627571/ipad-sideways.webp`: a **Listening | Making** picker at the top, Listening first, the side
remembered. Making holds what the phone's does and the TV can have: the ear dramas grouped by play, each opening §5.5; empty, it says
"Nothing recorded yet" with **Record a Play**, which opens Record. The foot is unchanged but for **Add a Screen**, which moves to Record.
The picker is not drawn while there is nobody signed in, since Making would always be empty.

**Search** loses the Plays scope and keeps **Shows, Voices, Ear dramas** (`SearchScreen-e05248/ipad-sideways.webp`). Typed words still find
plays, characters, and lines after the shows, as `ListScreens.swift:1444` does on the phone. `APP_BROWSE_SCOPE=plays` and any kept
scope open Record, so nothing old lands on a blank page. **Home**: Today's Scene gains Read; Made here comes after Resume, absent when empty.

- **Scrubbing.** The progress bar becomes a stop above the transport, with a visible thumb only when focused. Left and Right move 15 s; held, 60 s a step. The time under the thumb updates at once; the seek is sent 0.4 s after the last move (`AudioPlayer.seek(to:)`). Select or Down returns to Pause. Disabled while live and for a SharePlay guest, as the skips are. Default focus stays on Pause.
- **Up Next** replaces **Add to Queue** in the player (you cannot queue what is playing). It opens a full-screen list: the next story, then the queue, held Select for Move Up, Move Down, Remove. Episode pages keep Add to Queue.
- **Search**: By Decade and the singles switch move inside Filters, as its last two rows ("Single recordings", with its count). The scope picker moves up by the empty band under the keyboard. Together the first row of tiles gains about 200 pt and its names are whole.
- **Episode**: the show's card and the cast's faces share one row, card first, so "who was that" is on the first screen and the empty half of the page is used.
- **Up next's removal** asks first with Cancel focused; afterward focus goes to the neighbor, or to the next shelf when it was the last.
- **Series**: Share (§3.6) last in the hero's row; Order beside All episodes; a Pictures shelf when `series` has more than one, each opening full screen with its credit.
- **Google sign-in**: one column, Apple then Google, one size (iOS §3.6d), through the same `webAuthenticationSession` code the phone uses, moved to a shared file (SwiftUI's `authenticate(using:callback:)` lists tvOS 17.4). `presentationContextProvider` and `prefersEphemeralWebBrowserSession` do not exist on tvOS.

## 6. The critique, and what it changed

The method is `KUI:review` (Nielsen's ten heuristics, hierarchy, typography, color, usability) with the ten-foot rules of
`app-tv:ten-foot-detail-design`. It judged the first draft of §5, before anyone builds it. I scored my own work, so the numbers say
where the weak places were and do not say the design is good; only the television can (§11).

| Heuristic | First draft | After | What moved it |
| --- | --- | --- | --- |
| 1 Status is visible | 3 | 4 | Take states, and the alert about takes only on this TV |
| 2 Speaks the person's language | 4 | 4 | |
| 3 Control and freedom | 2 | 4 | Back during a take keeps it; Play/Pause never starts a recording |
| 4 Consistency | 2 | 5 | The first version's Plays entry and its invented names are gone |
| 5 Prevents errors | 2 | 4 | Focus on Keep, Stay, and Cancel, never on the destructive one |
| 6 Recognition over recall | 3 | 4 | The act is written on the part's card, not hidden in a held Select |
| 7 Efficiency | 2 | 4 | The pane is one press from any line; Next rests under the thumb |
| 8 Only what is needed | 3 | 4 | Three buttons atop Record, not five |
| 9 Recovery | 3 | 4 | A lost iPhone ends the take for review and offers the picker |
| 10 Help | 3 | 3 | Join explains its two codes; nothing else should need to |
| **Total of 50** | **27** | **40** | |

**Critical, fixed in §5**

1. **The first press led off the television.** Record This leads the phone's row, so the draft started focus there, and for most people
   it opened a QR code. The button keeps its place; focus starts on Read unless a part of mine is waiting (§5.2).
2. **Bars above and below a thousand-line script cannot be reached with a remote.** They became one pane, in the same order (§5.3).
3. **A take could vanish without a word.** tvOS may empty Caches. The Worker's row now decides what is recorded, and leaving with
   unsent takes asks (§5.6).
4. **The most likely person could not record at all.** Someone who directs on their phone and sits down at their own TV is the
   production's director, whose takes the Worker records and does not deliver. One field in the Worker fixes it (§5.6).
5. **Silence after recording.** Archive Watch measured that the recording category stops the TV's playback. Putting it back is a step in
   the design, and a check in §11.

**Important, fixed in §5**

6. Record's top row had five buttons, three of which only pointed at a phone. They are gone; Join With a Code and Add a Screen stay.
7. Class rows and Your Parts put students' names on a shared screen, against PLAYS §12.12 item 11. Removed; the link opens §5.9.
8. Take Part lived only in a held Select. Nobody would find it. It is written on the card and Select does it.
9. The cast sheet's order hid my part behind the fourth card. The draft then sorted mine first, which broke the order people know. The
    shelf now opens scrolled to the card focus starts on, and the order stands.
10. Making for someone signed out was a side that could never fill. The picker is not drawn for them.
11. The draft had the leading TV join its own room twice, so every phone counted one person too many. It joins once (§5.7).

**Polish, for the builder**

12. Hue alone never names a part: the name stands with it. On the white focus plate the hue text turns to the plate's own ink, since
    several part hues fall under 4.5 to 1 on white. Check each hue on the dark page too.
13. The words column is at most 62 characters at 38 pt; the draft's full width gave about 90.
14. The level meter is the only thing that moves during a take, and with Reduce Motion it steps instead of sliding.
15. VoiceOver reads a line as "Mrs. Peters, your line, 13 of 62, not recorded", and a part's card as name, state, and act in one phrase.

**Left open on purpose:** "Add a Screen" is a strange name on the screen itself. The leader's menu, the web, and Android say it, so it
stays until someone fails to find it.

## 7. Sections for docs/SCREENS.md

That file's screen check reads `Files:` and `Views:` from real code, so each batch adds its part when its file exists. **Where a section
is already there, the TV file joins its `Files:` line and the table stands as it is**, because the people and what they came for are the
same. A row the TV does not draw gets "(not on a TV)" after the element's name.

| Section there | TV file to add | Rows not on a TV |
| --- | --- | --- |
| Record | `RecordScreen_tvOS.swift` | Classes, Your Scripts and Add a Script, Make a Class |
| Join | `JoinSheet_tvOS.swift` | none |
| Reader | `ScriptReader_tvOS.swift` | marks, print |
| Studio; Mic check and read along panels | `Studio_tvOS.swift` | none |
| A play's page (arrives with pull request 115) | `PlayScreen_tvOS.swift` | Print |
| Here sheet; Takes; Shared reading screen (115) | `ReadRoom_tvOS.swift` | Takes: the TV never receives any |
| Invitation (115) | `SharedPlaysScreen_tvOS.swift` | none |

Two are new:

```
## Ear drama on the Apple TV

Files: apple/tvOS/SharedPlaysScreen_tvOS.swift
Views: SharedPlayScreen_tvOS
From: Record > Yours > an item
For: see how a shared ear drama is coming along, and do the next part of it

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| My part's card | someone with lines still to do | finish what they promised a friend | most visits | |
| Listen Through | anyone in it | hear how it sounds so far | most visits | |
| Open parts | someone just invited | choose who they will play | many visits | |
| Read Along | someone who wants the words too | follow while it plays | some visits | |
| The other parts and their states | the person who started it | know who is still missing | some visits | |
| The people, with Report and Block | someone treated badly | stop hearing from a person | rarely | |

## On your phone, on the Apple TV

Files: apple/tvOS/HandToPhone_tvOS.swift
Views: HandToPhone_tvOS
From: Record > an item > Record This
For: carry on with something the television cannot do

| Element | Who | Came to | How often | Owner |
| --- | --- | --- | --- | --- |
| The QR code and address | someone with a phone in reach | start their own version of this play | most visits | |
| Done | someone who changed their mind | go back to the play | many visits | |
| Sign In | someone a friend already invited | find the one they are in | rarely | |
```

## 8. Shared code to reuse, and what must move

Already compiled for tvOS, use as they are: `LibraryScripts`, `PlayRow`, `PlayCollections`, `FindCore`, `PlayPage`,
`ScriptReading`, `ReaderPrefs`, `ReaderPosition`, `ReadAlong`, `VoiceCast`, `DeviceVoices`, `VoicePreview`, `LiveListenThrough`,
`SystemListenSpeaker`, `FinishedListen`, `SharedListen`, `ReadSession`, `ReadCore`, `ReadScreenBody`, `ScreenSpeaker`,
`ReadSound`, `ShareCard`, `ShareCode`, `ScenePage`, `SceneReading`, `EmptyState`.

| Move | Why it will not compile today | How | Batch |
| --- | --- | --- | --- |
| `AlongModel` (lines 1 to 219 of `Shared/AlongModel.swift`) to `Core/Plays/AlongModel.swift` | it stores a `ProductionStore` and takes a `PlaysLibrary`, both absent on tvOS | two closures: `entries: (LiveListenThrough) -> [ListenEntry]` and `takeURL: (Take) -> URL`. The `PlaysLibrary` initializer becomes an extension for iOS and macOS. `AlongTransport` stays where it is | TV2 |
| `ReaderStore` to `Core/Plays/ReaderStore.swift` | it sits in `ScriptReader.swift` | as is: `UserDefaults`, same keys | TV2 |
| `SharedPlays`' claiming half (Take Part, Put Down, the age answer) | guarded for iOS and macOS | widen the guard for the routes; leave local stores behind it | TV3 |
| `LiveAudio`, `RecordingSession`, `MicCheck`, `StudioCore` | guarded; category and ports differ | widen the guards. A tvOS route source, `ContinuityMicrophone_tvOS.swift`, behind the `LiveAudio` protocol. **Never a second recorder** | TV4 |
| The take outbox (§12.11 rule 3's back-off) | writes beside a `ProductionStore` | a folder URL goes in: Application Support on a phone, `Caches/Takes` on a TV | TV4 |
| `ReadOpening`, `ReadName`, `ReadHandover` to `Core/Plays/ReadOpening.swift`; `RoomReaderModel`; `ReadRecord` | they sit in `Shared/ReadViews.swift` and `ReadRoomReader.swift` | the models move; the views stay | TV5 |
| `PlaySearchModel`, guard widened | `run` takes a `PlaysLibrary` | pass the rows, the names, and a shard-reading closure | TV6 |
| Google sign-in (`AccountScreen.swift:286-340`) to `Shared/GoogleSignIn.swift` | the file is iOS and macOS | one view modifier, three platforms | TV7 |

Every move ships with the iPhone and Mac building and their tests green, and changes no behavior there. Two copies of the reader's or the
studio's rules is the failure to watch for: the TV's files draw, and the shared models decide.

## 9. The batches

One builder each, one pull request each. **Recording is fourth, not last.** It cannot come sooner: the studio is the reader (TV2) opened
from the cast sheet (TV3). Its one real unknown, the microphone on this app's own audio session, is proved on the first day, in TV0.
TV6 and TV7 may run beside TV2 to TV5, since they share only `RouteDestinations_tvOS`. New screens go in new files:
`ContentView_tvOS.swift` (1,895 lines) gains a tab, route lines, and nothing else. Builder: Sonnet.

**Every builder loads** `app-tv:tvos-platform-patterns`, `app-method:native-platform-first`, and `KUI:screen` first, and `KUI:review` on its
own picture before the pull request. The last column adds to those. Read pull requests 115 and 112 before TV0: they change
`ReadScreenView.swift`, `ScriptReading.swift`, `docs/SCREENS.md`, and `docs/tvOS-DESIGN.md`.

| Batch | Size | Builds | Files | Also load |
| --- | --- | --- | --- | --- |
| **TV0** Pictures, and the microphone proof | M | `Gallery_tvOS` and routes for the ten owed screens; the facts line's loose dot. A DEBUG door that records ten seconds from a paired iPhone through `LiveAudio` and plays it back | new `apple/Shots/Gallery_tvOS.swift`; `EventLine` in `apple/Shared/Grammar.swift:515`; `tools/shots.json` | `app-shipping:device-observation-harness`, `app-platforms:live-capture-and-broadcast` |
| **TV1** Record, and a play's page | L | §5.1 without chips and without Join With a Code (TV5), §5.2, §5.9; Search loses Plays; Surprise and every tile open a play. Read arrives with TV2, so **no store build goes out between TV1 and TV2**; until then focus starts on Record This and the parts are facts | new `RecordScreen_tvOS.swift`, `PlayScreen_tvOS.swift`, `HandToPhone_tvOS.swift`; `PlaysBrowse_`, `SurpriseScreen_`, `TodaysScene_tvOS.swift`; `ContentView_tvOS.swift`; `LaunchDoors.swift` | `app-tv:ten-foot-detail-design`, `app-method:learner-experience-design` |
| **TV2** The script reader | L | §5.3, the two moves, Read everywhere, Read the Script on an episode | new `ScriptReader_tvOS.swift`, `Core/Plays/AlongModel.swift`, `Core/Plays/ReaderStore.swift` | `app-method:universal-feature-states` |
| **TV3** The cast sheet, and Making | M | §5.5, Library's two sides, Made here, the invitation link | `SharedPlaysScreen_tvOS.swift`, `FinishedViews.swift`, `ContentView_tvOS.swift` (Library) | `app-tv:ten-foot-detail-design`, `app-method:learner-experience-design` |
| **TV4** Record with an iPhone | L | §5.6, and the Worker's `elsewhere` | new `Studio_tvOS.swift`, `ContinuityMicrophone_tvOS.swift`; `LiveAudio.swift`, `RecordingSession.swift`; `worker/src/plays.js` and its test; the importing side in `SharedPlays` | `app-platforms:live-capture-and-broadcast`, `app-method:universal-feature-states` |
| **TV5** Readings | L | §5.7, §5.8 | new `ReadRoom_tvOS.swift`, `JoinSheet_tvOS.swift`, `Core/Plays/ReadOpening.swift` | `app-learning:in-room-presenting` |
| **TV6** Finding a play | M | §5.4 | new `PlayFilters_tvOS.swift`, `PlayCollectionScreen_tvOS.swift`; `PlaySearch.swift` | `app-data:catalog-experience-design` |
| **TV7** The listening gaps | M | §5.10 from Scrubbing on | `ContentView_tvOS.swift`, `FiltersControl.swift`, `AccountScreen_tvOS.swift`, new `Shared/GoogleSignIn.swift` | `app-platforms:installed-app-oauth` |
| **TV8** Voices, and two measurements | M | Voices in the reader's pane and Library's foot, mirroring `VoiceCastViews`. Then measure before building: Kokoro's time for a line and its size in Caches; "play {show}" through `INPlayMediaIntent` | new `Voices_tvOS.swift` | `app-method:universal-feature-states` |

With each batch, in the same change set: the rule's "not built yet" mark comes off, the `PARITY.md` cells move (to 🚧, and ✅ only after the
television showed it), and its §7 part, its `tools/shots.json` routes, and copy that passes `tools/test_us_english.py` land. Build all
three Apple platforms after any Core move. TV0 adds the microphone's usage words to the TV app (`project.yml:168` has the phone's; "stays on this device" is not true of
a TV, so they say where the take goes) and the tvOS row of `tools/test_built_info_plist.py`. Before TV4 ships, the store's privacy answers are read again.

## 10. Pictures: the routes each screen needs

`apple/Shots/Gallery.swift` is compiled for iOS and macOS only. TV0 adds `Gallery_tvOS`, keyed by the same `APP_SHOW`, answering an
unknown name with "NO SUCH SCREEN". A route: `{"tvos": {"door": {"APP_SHOW": "PlayScreen_tvOS"}, "expect": "Read Together"}}`.

| View | `expect` | Batch |
| --- | --- | --- |
| The ten owed today: `AccountScreen_tvOS`, `HistoryScreen_tvOS`, `PersonScreen_tvOS`, `ReadAlongPanel_tvOS`, `RadioScreen_tvOS`, `SeriesAboutReader_tvOS`, `ShareCodeSheet_tvOS`, `SharedPlayScreen_tvOS`, `TVAboutScreen`, `TranscriptScreen_tvOS` | a word only that screen draws | TV0 |
| `RecordScreen_tvOS` by `APP_START_TAB=record`; `PlayScreen_tvOS`; `HandToPhone_tvOS` | `Add a Screen`; `Parts`; `eardrama.org` | TV1 |
| `ScriptReader_tvOS`; again with a part chosen and lines hidden | `Hear the Cast`; `Hide My Lines` | TV2 |
| `SharedPlayScreen_tvOS` rebuilt, with a part in each state; `InviteScreen_tvOS`; Library's Making | `Take Part`; `Not Now`; `Making` | TV3 |
| `MicCheck_tvOS`; `Studio_tvOS` before a take, recording, and after one (`APP_STUDIO_STUB=1`, `APP_STUDIO_PHASE`) | `Start Recording`; `0 of \d+ recorded`; `Recording`; `Keep` | TV4 |
| `JoinSheet_tvOS`; `ReadRoom_tvOS` waiting, leading, and as a reader in Record | `A reading`; `eardrama.org/read`; `Next`; `Quiet while others record` | TV5 |
| `PlayFilters_tvOS`, `PlayCollectionScreen_tvOS`, `PlayScenesScreen_tvOS` | `Show \d+ plays`; `\d+ plays`; `Scenes for two voices` | TV6 |
| `UpNextList_tvOS`, `AccountScreen_tvOS` signed out | `Up Next`; `Sign in with Google` | TV7 |
| `Voices_tvOS` | `Voices` | TV8 |

Delete `cannot["tvos:ScenePage"]` ("The TV has no Record tab: it records nothing.") in TV1. Remove each name from `owed` as its route
lands. Invented data comes from `ShotsServer.swift`; TV3 and TV5 add a shared drama with a part in each state and a room with two readers.

## 11. How each batch is proved

On the real Apple TV, Ben Bedroom (`atv` in the device bench), under one lease for the whole run (`tools/devlease.py`). Never a
simulator on this Mac. Muted (`APP_MUTE=1`) except for the checks that need sound. Afterward `tools/atv_teardown.sh`, and confirm on the
device that the app stopped. Each picture is read at full size beside its reference from §5.

| Batch | Do this on the television | It is wrong if |
| --- | --- | --- |
| TV0 | Capture all ten. Then pair the iPhone test phone, record ten seconds, play them, and start a show | any shows "NO SUCH SCREEN" or Home; the facts line's first row ends in "·"; the ten seconds are silent or the television's own sound; **the show makes no sound afterward** |
| TV1 | Count the sidebar. Record, third tile, Select. Surprise's play. Record This, signed out, then scan it | not Home, Search, Record, Library; any door fails to show that play's parts; the phone opens another page; **any screen still says "Read and record on iPhone, iPad or Mac."** |
| TV1 to TV8 | Lay the new picture beside its reference and read both top to bottom | a name or an order differs and §5 does not list it with a reason |
| TV2 | Hear the Cast on a two-voice play; wait three lines; Pause; Next Line twice; Play; Left, Down three, **Back to the Line**; Back; open again | the lit line is not the one heard; focus cannot reach the pane in one press; the place was lost. Unit: `AlongModelTests` runs pause, step, and resume on all three platforms |
| TV2 | The longest part in the library, chosen, lines hidden | a hidden line can be read; the page jumps when one is shown; scrolling drops frames |
| TV3 | A shared drama with one open, one held, one recorded, and one of mine: take the open part, put it down; open an invitation link | a state is wrong on the TV or on the director's phone; the link draws nothing. Source check, with a control: no `List {` in `SharedPlaysScreen_tvOS.swift`, which fails on today's tree |
| TV4 | Record three lines of a held part with the director's phone open. Then close the director's phone, record one more, force-quit the TV app, open both again. Pull the microphone away during a fifth | the director lacks any of the first three; the fourth is neither sent nor shown as open again; the fifth is lost without a word; **a show is silent afterward** |
| TV4 | The same account directs on the phone and records on the TV | the take is not on the phone. Worker test: a director's take with `elsewhere` reaches the relay, and one without it does not |
| TV5 | Read Together on the TV; join from the phone by QR; take a part; Next eight times; Read Open Parts; End. Then lead from the phone in Record and read one line on the TV | the lines differ; "here" is not 2; an unheld line is silent or a held one is spoken; the TV's take is not in the phone's Takes |
| TV6 | Voices 3-4, Length 10-20. Count by hand against `library/index.json`. Type a known line | the count differs; a choice leads to nothing; the line opens another place |
| TV7 | Scrub from 2:00 to 20:00 and listen; Up Next, Move Up; Google sign-in with the test account; remove one from Up next | playback resumes elsewhere; focus falls to the sidebar after Remove; the session is gone after a relaunch |
| TV8 | Change one part's voice; leave; return; listen | the old voice speaks |

Settle on TV2's first day: **how many voices a television has** (log `DeviceVoices.castable().count`; with one or two, a cast of six is hard to
follow, and TV8's Kokoro measurement moves up), and **focus over a thousand lines** (a `LazyVStack` of stops; if `scrollTo` and focus
fight, as §4.2's letters found, move the focus and let the scroll follow).

## 12. Questions for the owner

None. Both were answered on January 1, 2027 (`DECISIONS.md` 107): the TV records with a person's own iPhone, for their
parts in a shared ear drama or a reading; and the TV keeps the sections and patterns people already know.

Decided by existing rules, so not asked: a new ear drama of one's own starts on a phone or the web (the answer names shared parts and
readings, and a TV may not keep a file); classes and their students' names stay off the television (PLAYS §12.12 item 11).

## 13. The screens today

Pictures of December 31, 2026, 3840 by 2160, read at full size and through the fleet's `purpose.py`. Three exist.

| Screen | Files | Picture | Verdict |
| --- | --- | --- | --- |
| Search, Apple TV | apple/tvOS/ContentView_tvOS.swift | SearchScreen-tvOS-922711/apple-tv.webp | Finding: an empty band under the keyboard, and two rarely used buttons above the tiles, push the first row's names off the screen; nobody would guess what "2,659 single recordings" does (TV7). Plays is a fourth scope no other platform has (TV1) |
| Episode, Apple TV | apple/tvOS/ContentView_tvOS.swift | EpisodeScreen-tvOS-1530c7/apple-tv.webp | Finding: the facts line leaves a loose "·" at the end of its first row (TV0); the cast is below the fold beside an empty half page (TV7) |
| Now Playing, Apple TV | apple/tvOS/ContentView_tvOS.swift | NowPlaying-tvOS-c36370/apple-tv.webp | Finding: newcomers tried to drag the progress bar, which does nothing; Add to Queue is offered for the episode already playing (TV7) |
| Record, Apple TV | none | not seen | Finding, from the code: the section does not exist (TV1) |
| Plays, and a play's sheet, Apple TV | apple/tvOS/PlaysBrowse_tvOS.swift | not seen | Finding, from the code: every play ends in one sentence naming other devices (TV1). No picture: no route |
| Shared ear drama, Apple TV | apple/tvOS/SharedPlaysScreen_tvOS.swift | not seen | Finding, from the code: two `List`s, against §3.0 (TV3). No picture: no route |
| Surprise, Apple TV | apple/tvOS/SurpriseScreen_tvOS.swift | not seen | Finding, from the code: the play takes no focus (TV1). It has a route and no picture yet |
| Home, Library, Show, Apple TV | apple/tvOS/ContentView_tvOS.swift | not seen | Later: each has a route and no picture yet |
| Account, History, Person, Stations, Transcript, About, Share, Apple TV | apple/tvOS/ | not seen | Later: no route until TV0 |
| Reading screen, pairing, finished drama, Apple TV | apple/Core/Plays/ReadScreenView.swift, apple/Shared/FinishedViews.swift | not seen | Later: no picture; TV3 and TV5 |

None has passed.

## Open, and not proven

- Nothing here was run on a television. The designs in §5 are drawn from pictures of other devices.
- **Whether Ear Drama can stay open on an iPhone while that phone is the TV's microphone** is not known. If it cannot, the director's own
  takes wait until the phone is put down, which the state words already say. TV0 finds out.
- Whether AirPods paired to the television keep playing while an iPhone is the microphone is not known. If not, the check says "No
  Headphones" and cues are shown.
- The Kokoro, Personal Voice, and Siri rows are possibilities read from Apple's pages, not results. Google sign-in on tvOS has not been
  tried with this app's client; TV7 proves it before the button ships.
