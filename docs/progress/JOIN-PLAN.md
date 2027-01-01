# Enter code on Record: the design and the build plan (2026-12-26)

Owner, 2026-12-26, on PR 95: *"I still don't understand how this revision has used the design skills at all. There is
no context for what a code or link is and it seems like a field that is already an afterthought even though it is the
first thing on the screen."*

The button reads **Enter Code** (web and Android "Enter code"), not "Join", because "Join" alone does not say what.
Built on PR 95's branch. Apple, web, and Android; TVs stay as they are.

## 1. The purpose

**What joining is.** Two things share one act. A **reading** is a play read aloud by several people at once, on their
own devices. A **class** is where a teacher has given a student parts to record.

**Who does it, and how they arrive.**

| How | What opens | Types a code? |
|---|---|---|
| Taps a link, or points the camera at a QR code | The reading, or the class's names | No |
| Types the address printed on a share card or seat card (`eardrama.org/read`, `eardrama.org/parts`) | The web's Join page, or Your parts | Yes, there |
| Has the app open in a room where a code is on the wall | Record, then Join | Yes |
| Comes back to a class | Your Parts: the device holds the seat | No |

Nobody has counted these; the app keeps no such numbers. By how it is built, a class code is needed once per device,
and a reading's code only by someone who cannot scan or tap. So typing a code is **rare, but urgent**: a room is
waiting, so Join must be in sight as Record opens, and must not take the page from everyone else.

**So:** Enter Code is a button in Record's bar. It opens a place that says what a code is before it asks for one.

**Four questions** (`learning-orientation-design`). It invites participation: joining is how a person reads with
others. It gives understanding: the two sentences say what each code leads to. Nothing is automated. It is the simplest
form that works: one button, one field.

## 2. The rules

**Quoted, and kept**
- The owner on Make a Class, December 2026: *"A toolbar button"* (iOS-DESIGN §4.19b item 5), because a row on the page
  "sat below more than a thousand plays and was not reached". The same reason puts Join in the bar.
- Decision 089: never on Home. Decision 102 (owner 2026-12-21): a typed reading code in a class still asks for the
  class code. Decision 079: the empty state is a real play, never a sentence about recording.
- AGENT-RULES: "words are a refusal, a warning, or a fact the person cannot find by looking". What a code opens, how
  long it is, and who gives it are facts of that kind.

**Changed.** The field-first rule is in PLAYS-DESIGN §12.1 rule 2 and the platform docs. It came from the December 2026
audit (W01, W06), not from the owner: no owner ruling for it was found in DECISIONS, the docs, the audit, or memory.
W01 asked only for "one 'Join' entry on Record's head". Its need, that a code can be typed somewhere visible, is kept.

## 3. The design

### 3.1 Record

The bar holds three actions and the page leads with the person's own work.

| | Enter Code | Make a Class | Add a Script |
|---|---|---|---|
| iPhone | word, **leading** side | word, trailing | plus icon, trailing |
| iPad, open Duo | word, leading | word, trailing | words, trailing |
| Mac | word, first in the toolbar group; also **Go > Enter Code…** | word | words |
| Web from 720 | ghost button | ghost button | ghost button, plus icon and words |
| Web under 720 | ghost button | ghost button | plus icon, `aria-label` "Add a script" |
| Android under 600 dp | `TextButton` | `TextButton` | plus `IconButton`, "Add a script" |
| Android from 600 dp | `TextButton` | `TextButton` | as today |

The label is **Enter Code** at every width, so a teacher can say the same words to a room of mixed devices. Its
accessibility label is "Enter code for a reading or a class". The sheet's title and its primary button stay **Join**.

**What leads the page**, the same on all three, each absent when empty:
1. **Yours.** Its first row is **Your Parts** when this device holds a class seat, then the productions.
2. Your scripts.
3. **Classes**, only the ones this person teaches. No heading with nothing under it.
4. **Today's Scene.** For a new person this is the first thing on the page: a real play to try a line of.
5. The rest, in the order each platform has now.

**The Your Parts row:** title "Your Parts" (web and Android "Your parts"), second line "From your class", an ordinary
row that pushes the existing page. It shows no student's name: a shared device must not show the last person's (W20).
It replaces Android's "Your parts" button under the field, and it is why a class code is typed once.

### 3.2 Join

A sheet on Apple (`.medium` and `.large`, title "Join", Cancel) and Android (`ModalBottomSheet`). On the web, the page
that `eardrama.org/read` already opens, so a printed address and the button lead to one place.

Words, in order (body strong for the names, muted body for the sentences):

> **A reading**
> Read a play aloud with others. The code is six letters and numbers, from whoever started it.
>
> **A class**
> Open the parts you were given. The code is eight letters and numbers, from your teacher.
>
> **Code**
> [ field ]
> [ Join ]

- **Code** is a visible label tied to the field. No placeholder.
- The field has focus on opening. Capitals keyboard, no autocorrect. Return joins.
- **Join** is the primary (ink) button. Under the field and full width on a phone app; beside the field on the web and
  on a Mac. Disabled while the field is blank or a request runs.
- A pasted eardrama.org link still works; `JoinCore.target` does not change. The words do not mention it: a person
  with a link taps it.
- In iPhone landscape (compact height) the two descriptions come after the button, so field and Join clear the keyboard.
- No QR scanner: the system camera opens these links, and a scanner would ask for the camera. No new type level.

### 3.3 States

| State | What a person sees |
|---|---|
| Blank | Join disabled |
| Checking | A progress ring in Join; the field keeps its text |
| Not a code, or another site's link | "That is not a code. Check it and try again." |
| Unknown reading, ended reading, unknown class, too many tries | The words `ReadCore.refusal` has now |
| Offline, with a code | "You are offline." |
| A link to `/read` with a bad code (web) | "That is not a reading code." above the two descriptions, as now |
| Reading found | The sheet closes, then the reading's own join screen |
| Class found | The sheet closes, then Your Parts at the PIN or the names |
| Cancel, or swiped away | Record as it was; the text is not kept |

A refusal is one line under the field, announced to assistive tech, with the text and the focus kept. It clears on the
next edit.

## 4. The build

One builder, in this order. Sonnet is enough. Skills for every step: `app-method:mobile-first-density-design`,
`app-method:binding-design-doc-discipline`, `app-method:universal-feature-states`.

### Step 1. The docs

Add `app-method:architectural-decision-log`.

- **DECISIONS.md**, next free number: "Enter code is a button on Record, and the place it opens says what a code is (from the
  owner's 2026-12-26 correction)". Quote the owner above. Why: section 1. How to apply: never a bare code field on a page; a
  place that asks for a code first says what it opens and who gives it.
- **PLAYS-DESIGN §12.1 rule 2**: replace "**One Join field** takes every code ... It sits on Record, never on Home
  (Decision 089), and at the address a share card names" with: "**Enter code** is a button in Record's bar, never on Home
  (Decision 089). It opens one place, also at the address a share card names, that says what a reading and a class are,
  how long each code is, and who gives it, then takes either code in one field; a pasted eardrama.org link works too."
  Keep the sentences on forgiven typing and refusals, and note what was replaced and when.
- **iOS-DESIGN** §4.14 (bar and page order) and §4.19b item 1; item 3 (`read` with no code opens the sheet).
  **macOS-DESIGN** §4.9: the field, and "No menu-bar command for Join yet". **WEB-DESIGN** lines 65, 487, and 842,
  §4.15 items 0, 1, and 4 and "The order is therefore", §4.17 item 1. **ANDROID-DESIGN** line 526, §4.19, §4.21a, and
  its Record section. Each gets sections 3.1 to 3.3 in its own idiom.
- **PARITY.md** lines 236 and 251: "field" becomes the button and its place.
- **support/index.html** line 61: "opens Record, then Make a class"; "Students open Record, then Enter code, type the
  class code, and tap their name." **schools/index.html** line 31 stays true.

### Step 2. Web

Add `app-platforms:web-platform-patterns`.

- `index.html` `#view-record`: replace `#record-join` and `#record-add` with one `.record-acts` holding
  `<a id="record-join" href="?read-room=">Enter code</a>`, `<button id="record-class">Make a class</button>`, and
  `#record-add` with its words in a `<span>`.
- `css/styles.css`: drop the `.record-join` rules. `.record-acts` is a flex row, each control at least 44 by 44, 8 px
  side padding, the words of Add a script hidden under 720. (Rendered in a scratch copy: fits at 320, 375, and 1440.)
- `js/read-ui.js` `joinForm`: visible `<label for>`, no placeholder, a primary Join, disabled while blank, `NOT_A_CODE`
  changed. `render` with no code: the `h1` and the title are "Join", then a `<dl class="join-kinds">` with the two
  descriptions, then the form, with the field focused after the router has focused the heading. Drop the "Your parts"
  link unless the device holds a seat.
- `js/app.js` `renderRecord`: stop drawing `joinForm`; wire `#record-class`; the row for a seat goes first in Yours
  (`PartsUI.seatKeys(store)`, as Library does), and Yours stays when that row is its only one.
- `js/plays-ui.js`: split `classesBox`. The form (name, Under 13, its error line) moves to a `<dialog>` that
  `#record-class` opens; signed out it opens the sign-in sheet with "Classes need an account.", as now. After Make, open
  `?class={id}` when the answer carries an id, else redraw the list. `classDoor` draws "Classes" only with a class or a
  failed load, and still redraws after signing in. Check the other caller of `classesBox` (line 216) keeps a way to make
  a class.
- On a TV (`html.tv`) none of the three is drawn, as now.

### Step 3. Apple

Add `app-platforms:ios-production-gotchas`, `app-platforms:macos-platform-patterns`, `swiftui-skills:swiftui-navigation`.

- `apple/Shared/JoinField.swift` becomes `JoinSheet.swift` (`JoinSheet`): a `NavigationStack` over a `ScrollView` with
  section 3.2, keeping `go()`'s cases. On success set `app.wantsJoin = false` and push from the sheet's `onDismiss`,
  never while it is up. Keep the ids `join-field`, `join-go`, and `join-refusal`; add `join-cancel`. Use
  `.pageField(focused:)` and `.pageAction(primary: true, ...)`. Autocapitalization is `.characters`. A Mac sheet is
  about 420 wide.
- `apple/Shared/RecordScreen.swift`: remove the field's section. Add Join (id `join-open`): `.topBarLeading` on iOS,
  first in `.primaryAction` on the Mac. Present the sheet from `app.wantsJoin`, so the `read` link, the button, and the
  menu share one flag. Move `ClassDoorsSection` to after `YourScriptsSection`. `YoursSection` leads with Your Parts
  when `HomeSeats.load()` is not empty, read on appear, and shows for that row alone.
- `apple/macOS/ContentView_macOS.swift` `GoCommands_macOS`: "Enter Code…" under Search, setting the Record tab and
  `wantsJoin`. No shortcut.
- `apple/Core/Store/AppStore.swift` lines 140 and 185: the comments.
- Run `xcodegen` after the rename.

### Step 4. Android

Add `app-platforms:android-production-gotchas`.

- `JoinScreens.kt`: `JoinField` becomes `JoinSheet(onDismiss)` around a stateless `JoinContent(typed, busy, refusal,
  ...)` that a render test can draw. Same `JoinDoor.open` and `nav` calls, after the sheet hides. Label "Code" above the
  field; `imePadding` and scrolling so Join clears the keyboard. Drop the "Your parts" button.
- `plays/JoinCore.kt`: `NOT_A_CODE`, word for word the web's (`JoinCoreTest` reads it from `js/read-ui.js`).
- `RecordScreen.kt`: the `TopAppBar` actions of section 3.1; remove `wide("join")`; `ClassDoors` becomes the list of
  taught classes (`ClassItem`), absent when empty; `ClassDialogs` is hosted by the screen; the Your parts row leads
  Yours. None of this in `pick` mode or on a TV.
- `AppRoot.kt` `InboxRequest.Join`: select Record and open the sheet. Today it only selects Record.

### Step 5. Finish

Add `app-method:feature-shipping-discipline`. The version is already 1.3.30 on this branch; bump the build as the branch
does. Run `python3 tools/preflight.py`, then push once. Update PR 95's text: its "Join" rows describe a field that is
gone.

## 5. The checks

Prove each red with the break named, then restore it.

| Check | What a person would notice | The break that must turn it red |
|---|---|---|
| `tools/web_fit_join.py`, Record: no text field stands above Today's scene; Enter code is on the first screen, at least 44 by 44, and opens `?read-room=` | A bare code box leads the page again, or a room cannot find Join | Put `joinForm` back in the heading; then remove `#record-join` |
| Same file, Join page: both descriptions come before the field, the field's accessible name is "Code", and it has focus | A code is asked for with nothing saying what it is | Remove the `<dl>` |
| Same file: every refusal, typed-code, and class case that exists today, run from the Join page | A code stops opening its room | Change `t.kind === 'class'` |
| Same file: with a stored seat, "Your parts" is Yours' first row and carries no student name; without one it is absent | A student types the class code again, or sees another's name | Drop the row; then print `s.label` |
| `tools/web_fit_class.py`: signed out, `#record-class` opens the sheet with its reason and no "Classes" heading is drawn; signed in, the dialog makes a class; a taught class is above Today's scene | A teacher cannot make or find a class | Remove the handler |
| `tools/test_apple_design_rules.py`: beside "Make a Class is at the top", Enter Code is a toolbar item and `RecordScreen` holds no `TextField`. Point the `fields_through_one_view` control at `JoinSheet.swift` | As the first row | Move the button out of `.toolbar` |
| `RecordLayoutUITests`: search and Today's Scene share both edges; `join-open` is hittable; no `join-field` until it is tapped. In the sheet, `join-go` is hittable with the keyboard up, upright and in landscape | Join hides under the keyboard | Remove the compact-height order |
| `AppReviewNewFlowsUITests`: tap `join-open` first in `testJoinReading` and `testClassSeatCards`; `testMakeClassAtTop` waits for `make-class`, not the field | The review recording stops | It fails as written today |
| `DeepLinkTests` (`theEnterCodeLinkAndAClassLinkDrain`): `.join` still sets `wantsJoin` on Record's root; rename it | The printed address opens nothing | Drop `wantsJoin = true` |
| `JoinCoreTest`: the refusal matches the web's; the `JoinDoor` case at line 83 has the new words | Two platforms refuse differently | Change one word |
| `JoinRenderTest`: `join-sheet` in light and dark at 360 dp and at font scale 2, asserting the text of both descriptions and that Join is shown | Words cut off at large text | Fix the content's height at 200 dp |

**To look at, not only to run.** Read every frame beside
`/private/tmp/claude-501/s/852872811300/scratchpad/review/join.png` (now and proposed):
- Web at 320, 375, 768, and 1440, light and dark.
- iPhone 12 upright, scrolled so the small title shows (Enter Code, Record, and Make a Class must not collide), in landscape,
  and with the sheet and keyboard up. The open Duo and the iPad: nothing falls into an overflow menu.
- Mac at its smallest window, 920 wide: Enter Code is in the toolbar or its overflow, and in the Go menu either way.
- A phone Android render at 360 dp: the bar's title is not cut.

If "Record" is cut on a 375 pt iPhone when scrolled, Make a Class takes an icon (`person.3`) at compact width; Enter Code
keeps its words.

## 6. Left out

A QR scanner; "Your class is reading" (needs the Worker); any change to share cards, codes, or `JoinCore.target`; where
Apple and Android put Made Here.
