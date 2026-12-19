# H7 port notes: seat cards on Apple and Android

The web is the model (`js/read-ui.js` `classWay` and `pinStep`, `js/parts-ui.js` `classStep`,
`js/class-ui.js` `seatsBox`, `cardsPage` and `classBox`). The rule is PLAYS-DESIGN §12.4 ("Two ways
in") and §12.12 item 11; the Worker's side is docs/WORKER.md ("Seats", "Two ways in"). This file is
what Apple (iOS, iPadOS, macOS) and Android (phone) need to match it. A TV has no class page and
records nothing: nothing to port there.

## 1. The wire (add to `ReadClass.swift` / `ReadClass.kt` and `PlaysWorker.swift` / the Kotlin plays client)

| Call | Body | Answer the client reads |
|---|---|---|
| `POST /v1/plays/seat/join` (no account) | `{ code, pin }`; `pin: ""` to ask the way in | `201 { seat_key, seat: { id, label }, class: { id, name, under13 } }` (the same shape as `/seat/claim`); errors by `error`: `seat_pin_required` (400; with `pin: ""` it means **Seat cards**), `seat_required` (409; **Code and name**: list, then claim, as today), `class_not_found` (404), `school_consent_required` (403), `seat_pin_wrong` (403), `seat_in_use` (409), `seat_pin_locked` (429, `detail` = seconds), `rate_limited` (429) |
| `POST /v1/plays/classes` | add `access: "card"` (always; the Worker forces `"card"` for under 13) | the class now carries `access` |
| `GET /v1/plays/classes/:id`, `GET /v1/plays/classes` | | each class: `access` (`"card"` or `"name"`); each seat: `pin` (bool: it has one) |
| `POST /v1/plays/classes/:id/seats` | as today | adds `pins: { seatId: "0427" }` for the new seats (ignore it: printing reissues) |
| `POST /v1/plays/classes/:id/cards` | `{}` | `{ class: { id, name, code }, cards: [{ id, label, pin }] }`: a fresh PIN for each seat on no device |
| `POST /v1/plays/classes/:id/seats/:seat/pin` | `{}` | `{ seat: { id, label }, pin }`; the device holding the seat is let go |
| `PATCH /v1/plays/classes/:id` | `{ access: "card" or "name" }` | `{ id, access }`; `422 seat_cards_required` for an under-13 class |
| `POST /v1/plays/classes/:id/rotate-code` | `{}` | `{ id, code }` (exists; no client calls it yet) |

A PIN is never stored on the device (not in `UserDefaults`, preferences, a file or a log). It lives
in memory only while the card page is open.

## 2. The words (add to `ReadCore.refusals` in `apple/Core/Plays/ReadCore.swift` and `REFUSALS` in `android/.../plays/ReadCore.kt`, exactly)

- `seat_pin_required`: "Type the PIN on your card."
- `seat_pin_wrong`: "No card has that PIN."
- `seat_pin_locked`: "Too many wrong PINs. Ask your teacher."
- `seat_cards_required`: "An under-13 class joins by seat card."
- `seat_in_use` on the PIN door: the existing line plus " Your teacher can free it."
- Labels: the field **PIN** (placeholder and accessibility label), **Join**; teacher: **Print seat
  cards**, **Print**, **Done**, **New PIN**, **New code**, **Way in** with **Seat cards** / **Code and
  name**; New code's confirmation "Give the class a new code? The old code stops working." (Cancel,
  **New code**); no seat on a card page: "Every seat is on a device."

Add the four codes to `js/join.test.js`'s list's equivalents: `apple/Tests/ReadCoreTests.swift`
and `android/app/src/test/.../plays/ReadCoreTest.kt` (assert each line).

## 3. The student (the PIN door)

Where a class code is taken today: Apple `apple/Shared/RelayViews.swift` (Your Parts, `loadSeats`
at about line 182), `apple/Shared/ReadViews.swift` (a class room's seat picker, `loadSeats` at about
line 211), `apple/Shared/JoinField.swift` (Record's Join field, line 70, which calls `seatList` to
check the code); Android `ui/screens/PartsScreen.kt` (lines 93-171), `ui/screens/ReadScreens.kt`
`SeatPicker` (line 400), `ui/screens/JoinScreens.kt` (line 95).

1. Replace each first `seatList(code)` with **classWay**: `seatJoin(code, pin: "")`. `seat_pin_required`
   → the PIN step; `seat_required` → today's names list (unchanged); anything else → its refusal.
   The Join field accepts a class code when the answer is either of the two.
2. **The PIN step**: one text field, the number pad (`.keyboardType(.numberPad)` with
   `.textContentType(.oneTimeCode)` off, i.e. none; Android `KeyboardType.NumberPassword` is wrong
   (it hides the digits): use `KeyboardType.Number`), four digits at most, spaces dropped, **Join**
   (the primary button; Return submits). No class name and no list is drawn before the PIN is right.
   A class link (`/parts#class=CODE`, already held by `JoinHold`) opens this step directly with no
   class code field.
3. **States**, each one line under the field, the field kept and focused: fewer than four digits
   → `seat_pin_required` (no request); offline (the platform's path monitor) → "You are offline."
   (no request); while the request runs → Join disabled and a `ProgressView` / indeterminate
   progress in the button; `seat_pin_wrong` → its line and the field emptied; `seat_pin_locked`,
   `seat_in_use` (+ "Your teacher can free it."), `class_not_found`, `rate_limited` → their lines.
   Haptic `error` with each refusal line (AGENTS.md taxonomy), `success` on the seat.
4. **On 201**: keep the seat as today (`SeatLink` / `home-seats.json` with `class_id`, `seat`,
   `seat_key`, `label`) and also the normalized class `code`, so a second open of the same class link
   on that device skips the door (web: `keys.some(k => k.code === held)`); then show the seat
   headed "{label} · {class}" with **Not you** (unchanged). In a class room, join the room with the
   seat key as today.

## 4. The teacher

Apple: the class page in `apple/Shared/ReadViews.swift` (the Seats section about line 375);
Android: `ui/screens/ReadScreens.kt` (the Seats section about line 835). Make a class: Apple
`SharedPlays.swift:270` / `PlaysWorker.swift:563`, Android `SharedPlays.kt:312`: send `access: "card"`.

1. **Seats**, a Seat cards class: each row gains **New PIN** (beside Release and Remove); under the
   rows **Print seat cards** when there is a name. A Code and name class shows neither.
2. **Class** section: **Way in** (Apple a `Picker` in the menu style, Android an
   `ExposedDropdownMenuBox`), absent for an under-13 class; **New code** with the confirmation
   above (Apple `.confirmationDialog`, Android `AlertDialog`), then reload the class.
3. **Printing** (the card is one per seat: the class, the seat's name, the PIN large, the QR code of
   `https://eardrama.org/parts#class=CODE`, the address `eardrama.org/parts`, the code 4 + 4; black
   on white whatever the theme; 8 to a page, two across, four down, 62 mm tall on 12 mm margins, so
   A4 and Letter both hold 8):
   - **Apple**: draw the pages with `UIGraphicsPDFRenderer` (iOS/iPadOS) and `NSPrintOperation`
     over a PDF view or `CGContext` PDF (macOS) at the system paper size from
     `UIPrintPaper`/`NSPrintInfo.shared.paperSize`; the QR code from the app's own
     `ShareCode.image(_:scale:)` (`apple/Core/Store/ShareCode.swift`, Core Image's QR generator), never a package. Present
     `UIPrintInteractionController` (`printingItem` = the PDF data) on iPhone and iPad, and a
     `ShareLink` of the same PDF named "{class} seat cards.pdf" beside it (AirDrop to the school
     printer's Mac, Files). macOS: **Print** runs `NSPrintOperation`, and Save as PDF comes from the
     print panel. The card page itself is a sheet listing the cards (a `List` of rows: name, PIN in
     `.monospacedDigit()`), **Print** and **Done**; Done drops the PINs from memory.
   - **Android**: render with `android.graphics.pdf.PdfDocument` at the default paper of
     `PrintAttributes.MediaSize` (ISO A4 or NA Letter by locale), the QR code from the app's own
     encoder (`android/app/src/main/java/com/example/appname/plays/QrCore.kt`), then `PrintManager.print("{class} seat cards", adapter, null)`
     with a `PrintDocumentAdapter` that writes those pages; **Share** sends the same PDF through
     `ACTION_SEND` with a `FileProvider` URI from `cacheDir` (deleted on Done). The card page is a
     `ModalBottomSheet` listing the cards with **Print**, **Share** and **Done**.
   - Both: the card page opens after `POST .../cards` (Print seat cards) or `POST .../pin` (New
     PIN, one card). Nothing about the cards is logged or kept.
4. **Old Apple and Android builds** (1.2.x) are unchanged on Code and name classes. On a Seat cards
   class their seat picker and Your Parts show "Joining is locked." (the Worker's `joining_locked`,
   already in both `ReadCore` tables); their teacher's Make a class makes a Code and name class
   (they send no `access`), except under 13, which is Seat cards, and that teacher prints the cards
   from the web until the port ships.

## 5. Checks that prove the port

- `ReadCoreTests` / `ReadCoreTest`: the four lines; a `cleanPin` equivalent (`"0427"`, `" 04 27 "`
  pass; `"427"`, `"04271"`, `"o427"` refused).
- The UI test tier (`tools/ios_uitest.py`, Android's instrumented tests) against a stubbed Worker as
  the web gate does (`tools/web_fit_join.py` "seat cards" and `tools/web_fit_class.py` "seat cards"):
  typed card code → PIN field and no name; a wrong PIN; a closed door; offline; the right PIN heads
  the seat; the link asks no code; the teacher's Print seat cards produces a 2-page PDF for 10 seats
  on A4 and on Letter (count the PDF's pages); New PIN produces one card.
- PARITY.md gets a row "Seat cards (H7)": web ✅, iOS/iPadOS/macOS ⏳, Android ⏳, tvOS n/a (no
  class page), with this file in Notes.
