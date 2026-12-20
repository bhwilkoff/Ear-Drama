# Made together: the walk's notes for the native clients (December 2026)

`tools/walk_together.py` ran the core promise on the web against a local Worker (`wrangler dev --local`, the fixture
library of `tools/local_site.py`, no network): a director and friends each on their own browser profile (S1), a
class through the seat door (S2), Put down and a reload in the middle of a take (S3). The defects below were found
and fixed on the web and the Worker. Each names the Worker calls in order, so an Apple or Android client can be
checked against the same sequence.

## WT-01 A part lost to a press at the same moment left a stale invitation

The person who lost saw "This part is taken." under an invitation still reading "0 of 4 parts taken", with Take part
beside the part just lost; reloading within 30 seconds showed the same. Two causes: the web did not redraw after
the refusal, and `GET /v1/plays/open/invite` was `Cache-Control: private, max-age=30` with the token in a header and
no `Vary: x-invite`, so a browser (and `URLSession`'s default policy) answered from its cache: the old state, or within
30 seconds even another invitation's play. Fixed: the Worker sends `no-store`; the web redraws on `not_open`.

Sequence to check on a native client (Apple: `apple/Core/Plays/OpenPlays.swift` reads through
`APIClient.openWorkerResponse`, default cache policy; Android: `plays/OpenPlays.kt`, Ktor with no cache):

1. A, B, C: `GET /v1/plays/open/invite` (`x-invite`), then `POST /v1/plays/invites/view` `{ token }`.
2. A and C at once: `POST /v1/plays/invites/claim` `{ token, part: "role:EMILY", display_name }`. One gets `200` and
   the record; the other `409 not_open`.
3. The loser: `GET /v1/plays/open/invite` again, at once. It must show EMILY `recording` with the winner's name, and
   the screen must offer Take part only beside open parts. Before the fix a cached copy showed EMILY open.

## WT-02 A take that passed through could be lost on the director's device

The friend's take read "Sent"; the director's sheet reached "32 of 32 lines recorded" and every part "recorded", but
never became Recorded, so Play, Share and Save a copy were never offered, and the take existed nowhere (nothing keeps
audio but the devices). Cause: `receiveTake` (`worker/src/plays.js`) hands the bytes to the director's inbox before
it inserts the take's row and makes it the line's chosen one; the web pickup then read the record once, at once, and
`bringHome` keeps only takes the record chooses, so the bytes were dropped when the read won the race. Fixed on the
web: `PlaysShare.receivedTake` reads the record until it chooses the take (10 reads, 300 ms apart), then keeps the
take as the Worker is about to write it (`js/plays-share.js`; the director's sheet and the class page use it).

Native: Android's `RelayAcrossTime.accept` (`plays/RelayAcrossTime.kt`) and Apple's (`Core/Plays/RelayAcrossTime.swift`)
build the take from the `x-take` header, so the bytes are kept. Check that the line's chosen take on the director's
device becomes the new take after the LAST take of a play arrives (the record read after an arrival can still lack
the choice):

1. Director: `GET /v1/plays/productions/:pid/takes/inbox` (long poll) answers `200` with the bytes and `x-take`.
2. At once: `GET /v1/plays/productions/:pid`. In the race, `takes` lacks the id or `chosen[lineID]` is still the old take.
3. Expected: the production on the device is Recorded once every line's take is there, without a reload.

## WT-02b Two record reads per arriving take put the director over the per-person limit

With two friends recording at once, the director's sheet read `GET /v1/plays/productions/:pid` once in the pickup
and again in the redraw after every take, beside the inbox polls and sync: 186 record reads in one walk, and
`USER_LIMITER` (120 a minute, `worker/wrangler.toml`) answered `429` on the record and the inbox. The sheet was replaced
by "This did not load." and the pickup stopped. Fixed: the redraw after a take draws the record just read
(`js/plays-ui.js` `renderShared(..., given)`). Native: count the record reads per arriving take; one is enough.

## WT-03 The director's name typed under Recording as never reached the friends

The cast sheet before sharing has two name fields: Recording as (top) and the Invite form's "Your name, optional".
A director who typed only the first was a nameless director: friends saw no "Directed by" and "The recording is on
the director's device." Fixed: Invite sends the Recording as name when its own field is empty (`js/plays-ui.js`
`shareBox`). Native: `POST /v1/plays/productions` carries `display_name`; check which field fills it.

## WT-04 One who took a part over recorded its kept lines again

A friend put PETER down after two lines; another took it, saw "2 of 17", pressed Record and Run through, and the
studio started at PETER's first line. Their take landed on a line that already had the first friend's chosen take,
so the Worker kept the first take chosen, the take counted for nothing, and the person did not know. Cause: the
cast sheet's Record opened the studio at the part's first line. Fixed: Record opens at the first line with no take
on this device or on the Worker (`js/plays-ui.js` `partHref`, the shared sheet and the one on this device alike).

Sequence to check on a native client: `POST /v1/plays/productions/:pid/parts/role:PETER/release` (Put down) by the
first holder; the second claims (`POST /v1/plays/invites/claim`); `GET /v1/plays/productions/:pid` shows
`chosen` for PETER's first two lines; the studio the second person opens must start at PETER's third line.

## Apple result (iPhone, iPad, Mac; compiled and tested in the cloud, not seen on a device)

- WT-01 fixed. `APIClient.openWorkerResponse(fresh:)` sets `.reloadIgnoringLocalCacheData` and `WorkerOpenPlays.openInvite` asks for it
  (`apple/Core/Plays/OpenPlays.swift`). A lost claim (`PlaysShare.redrawsOn`, code `not_open`) sets `SharedPlays.invitationLost`; `InviteScreen.join`
  shows "This part is taken." and reads the invitation again; the typed name stays (the two `name = ""` resets are gone). Take Part was already only
  beside open or silent parts (`InviteRules.canTake`). `SharedPlays.act` reads the record again after a lost claim on the cast sheet.
- WT-02 fixed. `PlaysShare.mergedChosen` keeps a take chosen here that the record does not show; `bringHome` adds only takes not already on the
  device and chooses a picked take for a line the record leaves unchosen. The Apple director's device picks takes up inside `refresh`
  (`bringHome` through `nextTake`); `RelayAcrossTime.accept` (the class page) already read the production again after the import.
- WT-02b already fine: `SharedPlays.refresh` reads the record once and `bringHome` reads none (held by a test that counts `get`).
- WT-03 fixed. Apple has no "Recording as" field; the equivalent is the name typed in Take this part. `PlaysShare.share` sends the Invite
  form's name, else that one (`PlaysShare.directorName`).
- WT-04 fixed. `StudioCore.startLine` already skipped lines with a take on this device; the Worker's chosen lines were not skipped. `Relay.firstOpenLine`
  adds them, and `StudioOpen.firstOpen` feeds the studio from the cast sheet and the part panel.

## Not product defects, for the record

- A reload "signed out" a friend: the harness's `?worker=` door is read once per load and the app's own navigation
  drops it, so the reload went to the deployed Worker with a local session, which refused the refresh. The walk now
  pins every load to the local Worker (`PIN_WORKER`) and fails on any call to the deployed one.
- A one-off failed send heals: a take the Worker lacks is sent again, so the drop control has to drop every try.
