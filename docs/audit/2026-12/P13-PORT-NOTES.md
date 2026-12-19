# P13 port notes: what Apple and Android change, per screen

The rules are PLAYS-DESIGN §2.16 ("What leads, at each stage", binding on every platform that records). The web
built them first (WEB-DESIGN §4.10e; the web commit names each finding). This file is the brief for the Sonnet
ports in P04 (iOS/iPad/Mac), P06 and P07 (Android): port the rule, the words and the states exactly; do not
redesign. Apple sets buttons in title case ("Take Part", "Record Again"), Android and the web in sentence case
(§2.15). Anything that needs the Worker is out of scope (none of this does).

Paths: Apple `apple/Shared/…`, `apple/Core/Plays/…`; Android `android/app/src/main/java/com/example/appname/…`
(written `ui/…`, `plays/…` below).

## 0. One filled form (I020: am:A34, dm:A27, wl:WL-33)

- **One ink lead per screen**, everything else outlined or a link. Red only for the control that opens the
  microphone (the studio's round control, Start recording at the dock, a room's Start recording).
- **Apple**: ink is `.buttonStyle(.borderedProminent).tint(Color.brandPrimary)`; outlined is `.bordered`. Remove
  every `.borderedProminent` without the ink tint in the make flow: `RelayViews.swift:122` (Your parts' Record:
  ink only on the first part with a line not sent, rule 3 below), `SharedPlaysViews.swift:713`. The room's Start
  recording (`ReadRoomReader.swift:234-239`) and the studio's record control use the same red style; the cast
  card's Record (`PlaysScreens.swift:629`) is ink only when it leads.
- **Android**: one `PrimaryButton` (ink, `playButtonColors()`) and one `RecordButton` (red) composable in
  `ui/PlayParts.kt` or beside it; replace every bare M3 `Button {}` in the flow (`SharedPlaysScreens.kt:297, 355`,
  `OpenPlaysScreens.kt:428`, `ReadScreens.kt:339`, `ReaderRoom.kt:249` → RecordButton, `StudioUi.kt:493`,
  `PartsScreen.kt:173`) with PrimaryButton when it leads, `OutlinedButton` otherwise.
- **Destructive** acts (Delete account, Delete ear drama, Delete for everyone) are outlined in the error color.

## 1. A play's page (Apple `PlaysScreens.swift`; Android `ui/screens/PlaysScreens.kt`)

- Lead: **Record This** / **Record this** (ink). Read is a link (Apple `.borderless`, Android `TextButton`),
  Read Together outlined. Already so on the web; check the native pages draw nothing else filled.
- **Never an empty window** (rule 9). The hero picture is `playLead` (title page, production, author). While it
  loads and when it fails, the play's label (`LabelView` on Apple, the label composable on Android) fills the
  window at the picture's aspect ratio; the picture replaces it on load.
  - Apple: in the hero, `AsyncImage { phase in }`: `.empty` and `.failure` draw the label, `.success` the image,
    inside a frame with `.aspectRatio(picture.width / picture.height, contentMode: .fit)`. No `ProgressView`.
  - Android: Coil `SubcomposeAsyncImage` (or the existing image loader) with `loading` and `error` slots drawing
    the label, in `Modifier.aspectRatio(width / height)`.
- **A scene card** (I070, am:A27; Apple `PlayFind.swift:314-330, 352-377`; Android's scene card in Record's rails):
  its tap opens the scene's cast sheet, so the card shows it before the tap: the microphone glyph (`mic` /
  `Icons.Filled.Mic`) leads its kicker ("Scene I · 2 min") and its accessibility label begins "Record" ("Record
  The Rivals, Scene I, 2 min, Lydia and Jack"). The corner book button stays Read. A play tile's tap still opens
  the play's page.
- **Record This keeps its name** (gw:G22, ga:G9 are an owner naming call). Its cast sheet leads with Take part,
  which opens the studio.

## 2. The cast sheet, local and shared (Apple `PlaysScreens.swift` cast sheet, `SharedPlaysViews.swift`; Android `PlaysScreens.kt`, `SharedPlaysScreens.kt`, `ui/PlayParts.kt`)

- **The lead** is computed once per draw, first that applies (rule 2):
  1. Recorded (`isComplete`; shared: every speaking line has a chosen take in the merged record) → **Play** in the
     finished block;
  2. a part I hold with a line missing on this device → **Record** on that card (the first such, in cast order);
  3. a part I may take is open → **Take Part** on the suggested part (`next`; shared: `rec.next`, and only while
     I hold no part);
  4. else **Listen Through**.
  Port as one pure function next to the part moves: Apple `PlaysCore.leadOf(recorded:record:take:) -> Lead`
  (`.play, .record, .take, .listen`), Android `PlaysCore.leadOf(...)`; the card gets `lead: Bool`, Listen Through
  gets `lead: Bool`. A unit test per stack: casting → take, a part held → record, held part complete and others
  open → take, nothing open → listen, complete → play.
- Every other Take Part, Record Again, Listen Through, Read Along is outlined (or a link); **Invite is always
  outlined**.
- Old web code had three ink buttons on one sheet (Listen through, Record, Take part). The web gate
  `tools/web_fit_cast.py` now fails on more than one; mirror it in the render tests
  (Apple `apple/Tests/Render/…`, Android Roborazzi): count ink buttons on the sheet at casting, part held, shared.
- **Status line** in the head board: "{n} of {m} lines recorded" → **Recorded** → **On archive.org** (unchanged).
- **Part cards** (I087, dm:A43; `ui/PlayParts.kt:421-433`): one column under 400 dp or at font scale above 1.15;
  the voice chip's name on one line with an ellipsis; the verbs are only Take part, Record, Put down, Record
  again, Leave silent (the retired "Done with this part" is gone, §2.15).

## 3. A student's seat (Apple `RelayViews.swift` Your Parts; Android `ui/screens/PartsScreen.kt`)

- Lead: **Record** (ink) on the **first part with a line not yet sent**; the seat's other parts' Record outlined; a
  part whose lines are all sent has no Record.
- Under each part's name: **"{n} of {m} sent"** (caption, tabular), from the Worker's chosen takes for those lines.
  Each line keeps its own state as built ("Sent", "Sending", "On this device · sends when {name} is in Ear Drama").
- Hidden from a seat everywhere it records: Take Part, Put Down, Leave Silent, the Cast list and voice pickers,
  **Recast All** (Apple `PlaysScreens.swift:548`, `VoiceCastViews.swift:314`; Android `PlaysScreens.kt:623`,
  `CastUi.kt:585`), the ring that casts another part's line (show the voice name, not a button), the recording
  mode control, Invite, Delete ear drama.

## 4. The studio and the first take (Apple `StudioViews.swift`, `MicCheckView.swift`, `Core/Plays/RecordingSession.swift`; Android `ui/screens/StudioUi.kt`, `plays/RecordingSession.kt`)

The first take is one path (rule 5):

1. **Start Recording** (red) spans the dock's width at phone widths, one tap target high (the web's was a 160 px
   tall block; check the native gate the same way).
2. **The microphone check**: name, meter, and the way on (Apple and Android: the headphones fact and **Start
   Recording**). While the way on waits for sound, the caption **"Say a few words."** sits under the meter
   (muted color); when 3 s of silence raise "No sound from this microphone." the caption hides; once the meter
   has moved it hides. Apple `MicCheckView.swift`, Android the check in `StudioUi.kt`. Add the string to the
   words guard list if it reads the check (`tools/test_make_words.py`).
3. **Step is where a first session starts** (I024, am:A9, dm:A15): Apple
   `RecordingSession.Mode.remembered` falls back to `.step`, not `.run` (`RecordingSession.swift:39-40`); Android
   `RecordingSession.kt:41` default `Mode.Step`. A mode the person picks is remembered as before.
4. **Step's review**: **Again** (outlined), **With Cue** (outlined), **Keep** (ink), then my next line.
5. **A seat** always records in Step and draws **no mode control** (WK-21), and the studio's panel or sheet shows
   no Cast section and no Recast All. For a seat or a member, the take list of a line with a kept take shows its
   send state in §12.11's words under the takes (`RelayCore.wording(state, name, "your teacher")` for a seat,
   "the director" for a member), and **Record Again** beside it.
6. Labels: the round control is named Record in every mode (accessibility label "Record from here" in Run
   through); never a visible "From Here" (dm:A15).
7. (Apple, am:A10, inside §2.9 rule 5, owner call pending) Line by line moving to the next line after a take is
   NOT part of this package; leave Line by line as ruled.

## 5. The invitation (Apple: the invitation view in `SharedPlaysViews.swift`; Android `ui/screens/OpenPlaysScreens.kt`)

- Lead: **Take Part** on `inv.next` (ink); the other open parts' Take Part outlined. Check the id form: `next` is
  the full part id (`role:TIM`), compare like for like.
- **A part card states its line count once** (WK-19): an open part shows "40 lines" in its length row and no
  status line repeating it.
- **Signed out**, Take Part opens the sign-in sheet with the reason **"Taking a part needs an account."** in place
  of the sheet's listening sentence (WK-06). Apple: the sign-in sheet's `reason:` parameter, as "A second ear drama
  needs an account." uses it; Android: the same reason argument on the account sheet.

## 6. Invite (Apple `SharedPlaysViews.swift` People section; Android `SharedPlaysScreens.kt`)

- After the first Invite (name, age question, share, link made) the sheet **draws the link row first**: the link,
  **Share Link**, "Works for {n} days." Then the system share sheet opens (`ShareLink` / `ACTION_SEND` chooser).
  Dismissing the share sheet leaves the link on screen (WK-05). Where the platform copies instead, show "Link
  copied" beside the link (Android: a snackbar is acceptable as the platform idiom).

## 7. The age question (Apple `ClassPrivacyViews.swift:175-249`; Android `ui/screens/PrivacyUi.kt:198-`)

- A **year field with the number pad**, four digits, empty (no default year, Decision 084), Continue enabled for a
  year from this year back 120 (WK-18). Apple: `TextField("Year", text:)` with `.keyboardType(.numberPad)` (iOS; the Mac takes digits from the keyboard);
  validate with
  `AgeGate.year(from:now:) -> Int?` (port of the web's `AgeGate.yearOf`: `^[0-9]{4}$`, `y <= now && y > now -
  120`). Android: `OutlinedTextField` with `KeyboardOptions(keyboardType = KeyboardType.Number)`, the same pure
  function in `plays/AgeGate.kt`, tests in `AgeGateTest.kt` (the web's cases: "1985" → 1985, " 2013 " → 2013,
  "" → null, "85" → null, next year → null, 121 years back → null, "19a5" → null). The Apple `Picker("Year")`
  list and Android's year picker go.

## 8. Library's Making row of a shared ear drama (Apple Library Making; Android Library Making)

- From the local mirror of the parts this person holds (`recording` in the mirror): **"Shared · {n} lines to go"**
  while lines are missing on this device, **"Shared · {Part} · recorded"** when the one held part has every line,
  else **"Shared"** (WK-14). No Worker change; the list carries no parts.

## Words added (all platforms, §2.15 table untouched)

| Where | Words |
|---|---|
| Microphone check, waiting | Say a few words. |
| Invitation, Take part signed out | Taking a part needs an account. |
| Your parts, per part | {n} of {m} sent |
| Library Making, shared | Shared · {n} lines to go / Shared · {Part} · recorded |
| Invite, copied | Link copied |

## What PARITY.md and the ledger should say (for the main session)

- A new row "What leads (PLAYS-DESIGN §2.16)": web ✅ (this package), iOS/iPad/Mac ⏳ P04, Android ⏳ P06/P07.
- The age-question row: web year field; Apple and Android ⏳.
