# The Worker: accounts, sync, Listen Together rooms, and shared plays

`worker/` is Ear Drama's one backend: a Cloudflare Worker with a D1 database
that verifies Sign in with Apple and Sign in with Google, issues its own
session, and syncs listening history, the queue, and followed series
(Decision 057, LOOP-PLAN M5). Signing in is optional; nothing but Listen
Together runs for a listener who never signs in. It also holds the Listen
Together rooms for the web and Android (M6), which need no account, and the
invite-only shared plays (M8), which need one for every call.

It is ported from Archive Watch's `worker/`: one free Worker, routes as
sibling modules called from one `fetch()`, Cloudflare rate-limit bindings
that store nothing, and a cron sweep that makes a deletion promise true.
Archive Watch's sign-in never reached its Worker (its sync rides each
person's own cloud), so the sign-in verification here is new code, written
to the same rules.

The Worker is deployed at `https://eardrama-api.benwilkoff.workers.dev`
(`GET /v1/health` answered `{"ok":true}` on 2026-10-30). That proves the code
is live, not that sign-in works: which of the steps under
[Needs Ben](#needs-ben) are done (the D1 schema, the Apple and Google ids, the
secrets) is not recorded in this repository. Every step that touches
Cloudflare, Apple, or Google is the owner's.

## Files

| Path | What it holds |
|---|---|
| `worker/src/index.js` | the router, CORS gate, per-address limit, cron entry |
| `worker/src/auth.js` | sign-in, refresh, sign-out, `authenticate()`, the session sweep |
| `worker/src/jwt.js` | RS256 identity tokens against a JWKS, the Worker's HS256 tokens, ES256 for Apple revocation |
| `worker/src/sync.js` | upload (last write wins), the anonymous merge, read since |
| `worker/src/account.js` | the status row, deletion, Apple token revocation |
| `worker/src/http.js` | JSON responses, CORS, `limited()`, body parsing |
| `worker/src/room-protocol.js` | Listen Together's protocol and arbiter, pure: state, handoff, expiry, codes, clock, drift |
| `worker/src/rooms.js` | the rooms' HTTP and D1 adapter, and the room sweep |
| `worker/src/read-protocol.js` | read rooms' protocol and arbiter, pure: cursor, leading, parts, seats, late join, leader gone, codes, clock |
| `worker/src/read-rooms.js` | read rooms' transports: the `ReadRoom` Durable Object (sockets and polls) and the D1 polling fallback |
| `worker/tools/read-golden.mjs`, `worker/test/read-golden.json` | the read protocol's golden cases, shared by every client port |
| `worker/migrations/0006_read_rooms.sql` | the D1 schema for polled read rooms |
| `worker/migrations/0011_read_room_objects.sql` | the codes of the rooms held in objects, for the sweep |
| `worker/src/plays.js` | shared plays' HTTP and D1 adapter, the take intake (`receiveTake`), publishing; deletion's plays step; the plays sweep |
| `worker/src/plays-seats.js` | classes that own productions (Decision 082): seats, the no-account seat routes, assignments, review, progress |
| `worker/src/plays-retention.js` | retention (Decision 084): Delete class, Delete production, the class end date, the class export, the operator's school-request route, and the retention sweep |
| `worker/migrations/0010_retention.sql` | a class's `ends_on`, `touched_at`, `notice_at`; an account's `seen_at`, `idle_notice_at`; a class publish's two confirmations |
| `worker/src/take-relay.js` | the `TakeRelay` Durable Object: a take piped from the recording device to the director's device, in memory only |
| `worker/migrations/0007_seats_and_pass_through.sql` | seats, class productions, assignments, reviews; `play_takes` without its object key |
| `worker/src/plays-open.js` | the reads that need no account: an open invite, the finished-drama listing and one finished drama |
| `worker/src/plays-relay.js` | the cast sheet and the relay (C7 as amended by Decision 098), pure: part order, claims and their lapse, who holds a part, putting one down, `settled` (a held part with every line in is done), silent, completeness, and `done` and `reopen` for versions that still send them |
| `worker/src/plays-names.js` | the display-name deny list (the server's layer of the two-layer gate) |
| `worker/src/plays-audio.js` | a take's length and format, read from its own WAV or FLAC header, and `takeStream` (checked from its head, streamed, never held whole) |
| `worker/src/plays-archive.js` | the archive.org uploader (Decision 073): the cron lays items out, removes lines, rewrites credits; `sendFile` streams each line's file from a device |
| `worker/src/plays-castable.js` | which script a production, class production or read room is made from (the bundle's rows, then the published library's), and which may be published |
| `worker/src/plays-own.js` | own scripts (Decision 088.4): made, sent once, read by the production's people, held, removed |
| `worker/migrations/0014_production_range.sql` | `play_productions.scene_range`: the scene a production records, as JSON `{from, to}`; null for the whole play |
| `worker/migrations/0013_own_scripts.sql` | `play_scripts`, the one-row total its triggers keep, what the owner removed, and `play_reports.script` |
| `worker/src/plays-manifest.js` | a manifest row: how it is built and how it is checked when read back; shared with the site build |
| `worker/src/castable-manifest.json` | the bundle's rows: each play's revisions, newest first |
| `worker/tools/castable-manifest.mjs` | rebuilds the bundle's rows; `--library DIR` writes the published library's, `--check DIR` fails naming the plays when they lag it |
| `worker/migrations/0001_accounts.sql` | the D1 schema for accounts and sync |
| `worker/migrations/0002_rooms.sql` | the D1 schema for rooms |
| `worker/migrations/0003_plays.sql` | the D1 schema for shared plays and classes |
| `worker/migrations/0012_script_rows.sql` | `play_productions.script_row`: the manifest row a production was made from |
| `worker/migrations/0004_archive_uploader.sql` | the uploader's job columns and `play_archive_files` |
| `worker/migrations/0015_seat_cards.sql` | a class's way in (`access`), its wrong-PIN counts, and each seat's salted PIN hash (H7) |
| `worker/migrations/0016_session_spent.sql` | `sessions.spent_at`: when a refresh token was rotated, for the 30-second retry grace (WK-09) |
| `worker/migrations/0017_join_guesses_and_seen_at.sql` | `join_guesses` (WK-12's miss counts) and a backfill of a NULL `users.seen_at` (WK-14) |
| `worker/migrations/0018_published_sound.sql` | `play_takes.cue` (a performed cue's slot) and `play_archive_jobs.sound`, `sound_sent` (PLAYS-DESIGN §11.5a) |
| `worker/src/plays-sound.js` | reads and rebuilds a publish's sound block; refuses own sounds and non-pack cues |
| `worker/src/sound-pack.json` | the pack's cue ids, held equal to `catalog/editorial/sound_sources.json` by `tools/test_sound_pack.py` |
| `worker/src/join-guard.js` | the code-guess lockout: misses counted per address and kind of code, `429 join_locked` at 30 in ten minutes |
| `worker/test/*.test.js` | the suite (vitest inside workerd, a throwaway local D1) |

## Endpoints

All JSON. A browser may call only from an allowed origin; native apps send no
`Origin` and are served. Signed-in routes take `Authorization: Bearer
<access_token>`. Errors are `{ "error": "<code>", "detail"?: "..." }` on every route (a wrong
method is `405 method_not_allowed`, a body past a route's cap `413 too_large`, a body that is not a JSON object
`400 bad_request`); the take-down form's `missing` also repeats its field name as `field` for the page that ships today.

| Method and path | Auth | Body | Answer |
|---|---|---|---|
| `GET /v1/health` | none | | `{ ok: true }` |
| `POST /v1/auth/apple` | none | `{ id_token, nonce, device? }` | session (below); no `nonce` is `400 bad_request` |
| `POST /v1/auth/google` | none | `{ id_token, nonce, device? }` | session |
| `POST /v1/auth/refresh` | none | `{ refresh_token }` | a new session; the old refresh token is spent (and honored once more for 30 s, below) |
| `POST /v1/auth/signout` | bearer | | `204`; this sign-in's tokens stop working |
| `GET /v1/account` | bearer | | `{ user_id, created_at, providers, counts: { history, follows }, last_sync_at }` |
| `DELETE /v1/account` | bearer | `{ apple_authorization_code?, apple_client_id?, apple_redirect_uri? }` | `{ deleted: true, apple_token_revoked: true \| false \| null }` |
| `GET /v1/sync?since=<server_time>` | bearer | | `{ server_time, history: [...], follows: [...], queue }` |
| `PUT /v1/sync` | bearer | upload (below) | `{ server_time, applied: { history, follows, queue } }` |
| `POST /v1/sync/merge` | bearer | upload | the same; see [the anonymous merge](#the-anonymous-merge) |
| `/v1/rooms/*` | room key | | Listen Together; see [rooms](#listen-together-rooms) |
| `/v1/plays/*` | bearer | | shared plays and classes; see [shared plays](#shared-plays) |

**Session**: `{ access_token, access_expires_at, refresh_token,
refresh_expires_at, user_id, provider?, created? }`. Times are milliseconds.
The access token lasts one hour, the refresh token sixty days and is replaced
on every refresh. `created: true` means this sign-in made the account.

**Upload**:

```json
{
  "device": "iphone",
  "history": [{ "episode_id": "suspense|1948-03-11", "position": 612.5,
                "duration": 1795, "finished": false, "deleted": false,
                "updated_at": 1761200000000 }],
  "follows": [{ "series_id": "suspense", "following": true, "updated_at": 1761200000000 }],
  "queue": { "items": ["suspense|1948-03-11"], "updated_at": 1761200000000 }
}
```

Every part is optional. At most 500 history rows, 500 follows, and 500 queue
items per upload; anything malformed refuses the whole upload with `400`.

### Rules the clients rely on

- **Refresh before every call.** The one API client on each platform checks
  `access_expires_at` before each Worker call and refreshes when under five
  minutes remain (AGENTS.md hard rule). Refreshes go one at a time. A token
  sent again within 30 seconds of its rotation (`sessions.spent_at`, migration
  0016) is a lost response being retried: it gets another new pair of the same
  sign-in, and both pairs work. A spent token that returns after 30 seconds is
  treated as stolen, and every session of that sign-in ends (refresh-token
  rotation, OAuth 2.0 Security BCP). A sign-out gives no grace.
- **Last write wins, per row,** by the client's `updated_at`. An
  `updated_at` later than the server's clock is clamped to it, so a phone
  with a wrong clock cannot win forever. Equal stamps settle by device name,
  so the result does not depend on which upload lands first.
- **Removals are tombstones**: `deleted: true` for history,
  `following: false` for follows. A row is never removed by leaving it out.
- **The queue wins or loses whole**, by its own `updated_at`.
- **Read with `since` = the last answer's `server_time`.** `since` compares
  the server's write time, not `updated_at`, so a late upload carrying an old
  stamp still reaches every device. That `server_time` is 10 s behind the
  read, so a write in flight during it comes with the next one. A row may
  come twice; applying it twice changes nothing.
- **The nonce**: send the raw nonce. Apple's native flow puts its SHA-256 in
  the token; the web flow puts it raw; both are accepted. Clients should
  always send one: a sign-in without a nonce is refused (all five clients
  send it; audit WK-08).

### The anonymous merge

A listener who never signs in keeps history on the device. On sign-in the
client sends everything it kept to `POST /v1/sync/merge` once, then reads
`GET /v1/sync?since=0`. History and follows merge row by row exactly as a
`PUT` does, so the newer position of each episode wins whichever side it came
from. The queue is the one difference: the device's items are added after the
account's, never replacing them, so signing in never empties a queue someone
built on another device.

### Account deletion

`DELETE /v1/account` removes every row that names the person, in one batch,
from every table, and the schema's `ON DELETE CASCADE` is the second lock. The
account's tokens stop working at once (each call reads the session row), so
nothing can write rows back. The test counts rows in every table D1 holds,
not a list we keep, so a new table left out of deletion fails it. It finds a
person's columns from D1's own foreign keys (`user_id`, and any other column
that references `users`), so `OTHER_PERSON_COLUMNS` in `account.js` must name
each column that is not `user_id`.

For shared plays, a **submitted production** (it has an archive job) survives
any member's deletion (owner, 2026-10-29: "Account deletion should definitely
not remove their recordings from already submitted works"). The person's takes,
parts, directorship and job move to one `deleted-account` row (`DELETED_PERSON`
in `plays.js`) that has no identity or session, so no one can sign in as it and
no remaining member gains director rights; their member row goes, so their part
reads uncredited in the listing, and a published item's credits are cleared so
the uploader rewrites them without the name. The listing, takes and
archive.org item stay. Any other production with anyone else in it goes to the
member who joined first (their takes stay); one nobody else is in goes with them.
No take audio is on Cloudflare to delete (Decision 082). A teacher's classes go
with their account, and with them the classes' seats, productions, casting and
reviews (a submitted class production is detached first and stays). The
idle-account sweep ("Retention and deletion") deletes an account by this same
path (`deleteAccount`). A report about the deleted person keeps its trail with
`target_user_id` cleared.

Sign in with Apple also asks that the app revoke the person's Apple tokens.
The Worker never keeps an Apple token, so the Apple client asks Apple for a
fresh authorization code just before deleting and sends it as
`apple_authorization_code` (with `apple_client_id` when it is the Services ID
rather than the bundle id, and with `apple_redirect_uri`, the one the web
or Android authorization used). The Worker trades the code for a token and
revokes it. The rows are deleted whether or not Apple answers;
`apple_token_revoked` says what happened (`null` when the Apple key is not
configured, or for a Google account).

## Listen Together rooms

Rooms (LOOP-PLAN M6, Decision 058) let the web and Android listen together;
Apple devices use SharePlay and are meant to carry the same state shape. The
rooms are ported from Archive Watch's Watch Together (`worker/src/together.js`,
`docs/SHAREPLAY.md` §11, Decision 143 there): a host publishes the state, not
the playhead; the server is the clock; members poll and extrapolate; the room
carries the host's exact copy and every guest plays that file.

**No account.** Decision 057 requires an account "to record, cast, or publish
a shared play". Listening together is none of those, and SharePlay asks for no
account, so a room asks for none. Rooms take no bearer token.

**Polling on D1, not a socket.** Listen Together keeps no Durable Object (read rooms and
the take relay do, as SQLite-backed objects, which the free plan allows); Workers KV can take a minute to show a pause; D1 is strongly consistent and
already bound. The host writes when the state changes; members read every
2 seconds, slowing to 10 when nothing has changed for a minute, and
extrapolate between reads.

**The protocol is pure.** `worker/src/room-protocol.js` imports nothing and
touches no network, store, or clock: the arbiter (`applyHostState`), host
handoff (`nextHost`), expiry, the code rules, the clock estimate, and drift
correction all take `now` and return values. `worker/src/rooms.js` is the HTTP
and D1 adapter and holds no rule. A test fails if the protocol file gains an
import, `fetch`, `WebSocket`, `env.`, `Date.now`, or `crypto.`. Each client
ports the protocol's rules beside its own transport.

### Endpoints

Every call but create and join sends the member key as `x-room-key`. The key
is returned once, by create or join, and stored only as its SHA-256.

| Method and path | Who | Body | Answer |
|---|---|---|---|
| `POST /v1/rooms` | anyone | `{ state: { episode_id, archive_id, file, position?, playing?, rate? } }` | the room, with `member_key`; the creator is host |
| `POST /v1/rooms/{code}/join` | anyone with the code | | the room, with `member_key`; `404 no_such_room`, `409 room_full`, `410 room_ended` |
| `GET /v1/rooms/{code}` | a member | | the room |
| `PUT /v1/rooms/{code}/state` | the host | any of `episode_id, archive_id, file, position, playing, rate` | the room; `403 host_only` for a guest |
| `POST /v1/rooms/{code}/leave` | a member | | `{ left: true, room_ended }` |
| `DELETE /v1/rooms/{code}` | the host | | `{ ended: true }` |

A key that is not a member of this room is `403 not_a_member`, including a
member who went quiet and was dropped: they join again with the code.

### The room message

What every read answers, and the shape SharePlay is meant to carry:

```json
{
  "v": 1,
  "code": "7KQ2MX",
  "role": "guest",
  "members": 3,
  "generation": 14,
  "state": {
    "episode_id": "suspense|1948-03-11",
    "archive_id": "OTRR_Suspense_Singles",
    "file": "Suspense 48-03-11 The Lodger.mp3",
    "position": 612.5,
    "playing": true,
    "rate": 1,
    "updated_at": 1761200000000
  },
  "server_time": 1761200004000
}
```

| Field | Meaning |
|---|---|
| `v` | protocol version; a client ignores fields it does not know |
| `code` | six Crockford Base32 characters, the only thing a person says aloud |
| `role` | `host` or `guest` for the key that asked; it changes to `host` on handoff, and the client then gives that person the controls |
| `members` | members present now, the host included |
| `generation` | bumped by the server on every state write; a client uses it only to notice change |
| `state.episode_id` | the catalog's episode id |
| `state.archive_id`, `state.file` | the host's copy. Every guest plays `https://archive.org/download/<archive_id>/<file>`, built by the client, over its own saved choice or a download of another copy |
| `state.position` | seconds, true at `updated_at` |
| `state.playing` | `true` playing, `false` paused |
| `state.rate` | the host's speed, one of 0.75, 1, 1.25, 1.5, 2 (Decision 062) |
| `state.updated_at` | the server's clock (ms) when `position` was true, set by the server |
| `server_time` | the server's clock (ms) when it answered: every read is a clock sample |

### Rules the clients rely on

- **The code is public; control is not.** Knowing the code lets you join and
  listen. Every state write needs the key of the current host; a guest's
  write is refused and the room is unchanged.
- **The host's copy, always.** A new `episode_id` must come with its
  `archive_id` and `file`, or the write is refused. A write that leaves out the
  copy keeps it. The copy is an archive.org identifier and a file name, never a
  URL; `..`, `.`, empty segments, a leading `/`, a backslash, and control
  characters are refused.
- **Where the host is now**: `position + (server_now - updated_at) / 1000 * rate`
  while `playing`, else `position`. A write that leaves out `position` keeps the
  playhead where that formula puts it.
- **The clock**: around each read, `offset = server_time - (t0 + t1) / 2`;
  keep the sample with the smallest round trip, never an average
  (`clockOffset`). `server_now` is the local clock plus that offset.
- **Drift correction** (`correction`), applied silently; nobody is asked to
  do anything:

  | Guest vs host | The player |
  |---|---|
  | host paused or playing | follows at once, never nudged |
  | under 150 ms | plays at the host's rate |
  | 150 ms to 2 s | host's rate x 0.97 if ahead, x 1.03 if behind, until inside 150 ms |
  | over 2 s | seeks |

- **The host is authoritative; a stalled guest catches up.** The room never
  waits for a straggler.
- **Presence.** A member's read counts as presence; the server writes it at
  most every 20 seconds. A member not heard from for 2 minutes has left. So
  every member, the host too, reads at least every 30 seconds.
- **Host handoff.** When the host leaves, or goes quiet for 2 minutes, the
  member present longest becomes host. When nobody is left, the room ends.
- **Size and expiry.** At most 20 members. A room whose state has not changed
  and that nobody has joined for 6 hours is ended on the next read (`410`) and
  deleted by the hourly sweep, with its members.
- **Codes.** `normalizeCode` drops spaces, `-` and `_`, uppercases, reads I and
  L as 1 and O as 0, and refuses U and anything outside the alphabet; every
  client must normalize the same way. 32^6 is 1,073,741,824 codes, drawn from a
  CSPRNG and checked against live rooms when issued. With 1,000 live rooms a
  guess lands 1 time in 1,073,741; at 20 joins a minute from one address that
  is more than two years of guessing.
- **What is stored.** A room row says what an episode is doing. A member row is
  a random id, the hash of a random key, and two times. No account, name, or
  address. Both go when the member leaves or the room ends.

## Read rooms (Decision 082)

A read room is a place in a script that a group reads together (PLAYS-DESIGN
§12): one cursor the leader moves, who holds which part, and the mode. Its
rules are `worker/src/read-protocol.js`, pure and golden-checked
(`worker/test/read-golden.json`, written by `node tools/read-golden.mjs`, one
file every client port reads). Two transports carry the same messages
(`worker/src/read-rooms.js`):

- **A Durable Object per room** (`ReadRoom`, SQLite-backed, binding
  `READ_ROOMS`): sockets through the hibernation API, presence in memory, the
  room's state in the object's own storage, ended by its alarm after 6 idle
  hours. It also answers HTTP polls, so a client without a socket joins the
  same room. The code goes in `read_room_objects` (migration 0011), and the
  hourly sweep visits a room 7 hours after it opened and then every 7 hours
  until it holds nothing, because Cloudflare drops an alarm that fails its
  retries. When storage refuses writes (the account's daily rows), a reading
  goes on from memory and a new room opens on D1 polling.
- **D1 polling** (`read_rooms`, migration 0006): used when the Worker has no
  `READ_ROOMS` binding, or the object cannot store a new room. Writes are guarded by a version column, so the first
  claim still wins. The hourly sweep deletes idle rows.

No audio ever passes through or rests in either (owner 2026-11-19: storage is
archive.org). No account to read. A class room is opened by the account that
owns the class; its seats are the class's roster and, with `production_id`
(that class's production of the same script), its casting is that
production's assignments, both read from D1 when the room opens: `seats` and
`assignments` in the request are ignored. A seat joins, or takes a seat with
the `seat` message, only with that seat's key (`seat_key`, from
`/v1/plays/seat/claim`); otherwise `403 seat_key_required`. Seats added after
the room opened join the next room.

A room may be of one scene. The create body's `range: { from, to }` is checked over the full `cast` after the cast hash
(`400 bad_range` for a malformed range, an id outside the cast, `from` after `to`, or an own script), and the room's
cast becomes the slice from `from` through `to`. When `production_id` names a production with a range, the room takes
that range: a request range that differs is `409 range_mismatch`, and a request with none gets the production's. The
snapshot carries `range: { from, to }` when the room has one (absent otherwise), kept in the room object on both the
Durable Object and the D1 fallback, so joining clients cut their script to it and the cursor starts at `from`. No
column is needed.

| Method and path | Who | Body | Answer |
|---|---|---|---|
| `POST /v1/read` | anyone; a class room needs its teacher's bearer token, and an own script its production and director's | `{ script_id, script_revision, cast, mode?, kind?, class_id?, seats?, assignments?, production_id?, range? }` | the snapshot with `member_key` and `transport` (`socket` or `poll`); the creator leads; `400 bad_range`; `409 range_mismatch` |
| `POST /v1/read/{code}/join` | anyone with the code; a class seat with its key | `{ role?: "reader" or "screen", seat?, seat_key?, move?, name? }` | the snapshot with `member_key`; `409 room_full`, `joining_locked`, `seat_in_use`; `400 seat_required`; `403 seat_key_required`; `422 bad_name`; `404 no_such_room`; `410 room_ended` |
| `GET /v1/read/{code}?gen=N` | a member (`x-read-key`) | | the snapshot; a long poll: with `gen` at the room's generation the object holds the request until a change or 20 s (`LONG_POLL_MS`) and adds `held_ms`; behind, or with no `gen`, at once. A held poll is presence in memory, so it writes nothing |
| `POST /v1/read/{code}/send` | a member | a message | the snapshot (and `reply` for a ping), or the refusal |
| `GET /v1/read/{code}/socket` | a member, by upgrade | first message `{ type: "hello", key }` | snapshots on every change; a `poll_only` room answers `409` |
| `PUT /v1/read/{code}/takes/{takeId}` | a reader, in Record mode or after it (`recorded`: a take still waiting when the leader left), for a line they hold (T5) | the audio with its `Content-Length`; `x-take: { lineID, frames, sampleRate, ... }` | `201` with `delivered: true` once the receiving device has it; `403 not_your_line`, `readers_only`, `school_consent_required` (an under-13 class); `409 not_recording`, `receiver_records_here`, `nobody_receiving`, `one_take_at_a_time`; the take checks of `PUT .../takes/:takeId` |
| `GET /v1/read/{code}/takes/inbox` | the receiving device (`you.receives`) | | the next take: its bytes, `x-take` its fields (`id`, `lineID`, `part`, `file`, `frames`, `sampleRate`, `capture: "room"`, `seat`, `member`); `204` after 25 s; `403 receivers_only` |
| `POST /v1/read/pair` | a TV (no account) | | `201 { pair_code, pair_key, expires_at }`; the key once, stored as its hash; READ_CREATE_LIMITER per address |
| `GET /v1/read/pair/{pair_code}` | the TV (`x-pair-key`) | | `{ paired: false, expires_at }` until a leader attaches it, then the room's snapshot with `member_key` (the TV joined as its screen, past a lock) and the pairing is gone; `404 no_such_pair`, `410 pair_expired` |
| `POST /v1/read/{code}/pair` | the leader or the owner | `{ code }`: the TV's pairing code, normalized as a room code | `{ paired: true }`; `403 leader_only`, `404 no_such_pair` (none, or used), `410 pair_expired`; READ_JOIN_LIMITER per address |

Messages: `cursor { line, base }`, `line-done { line, base }` (the holder's take ended; a line that is no longer the
cursor is marked done and the cursor stays, T7c), `again { line,
base }`, `mode { mode }`, `claim { part }`, `release { part }`, `lead { to }`,
`lock { locked }`, `remove { member }` (an adult room's leader or opener, a class's teacher: that member's key
stops working, their parts open, joining locks; never the opener), `leave` (the sender's own; a class's teacher keeps
their place; the last reader's ends the room), `read-open { open }` (the leader's "Read open parts", carried in the snapshot as `read_open`; the screen obeys it), `seat { seat, seat_key, move? }`, `ping { t0 }` (answered `pong {
t0, server_time }`), `end`. Refusals: `leader_only`, `stale` (with the current
cursor generation), `part_taken` (with the holder), `not_your_line`,
`no_such_member`, `class_assignments_only`, `readers_only`, `screens_do_not_lead`,
`not_a_member`, `seat_key_required`, `rate_limited`. The key never travels in a URL. The snapshot carries `leader_name` (the leader's seat label, or the room owner's own `owner_name` given when the room opens; else null) so readers see "Waiting for <name>", and `read_open`. `owner_name` passes the name filter as a joiner's name does (`422 bad_name`). A removed
member's socket gets `not_a_member` and closes (4003), and a poll of theirs answers it; a leaver's `send` over HTTP
answers `{ left: true }`.

**Everyone** (PLAYS-DESIGN §12.3 mode 0). `everyone { part, on }` (the leader marks a part that is several people, by
`groupPart` of its name, `catalog/tests/golden/group_parts.json`): `403 leader_only`, `409 not_while_recording` in
Record, `403 no_such_part`, `409 not_a_group_part`. Its lines are each reader's (`next_mine`), held by none
(`reads_now.everyone`); in Record the receiving device records them and sends `line-done`. The snapshot carries
`everyone: [part]` while any part is marked. Deploy the Worker before the clients that send it.

**The Sound seat** (PLAYS-DESIGN §12.2). `sound { take }` (a reader takes or gives up Sound; `409 sound_taken` while a
present member holds it), `pads { cues }` (the holder: up to 12 pack cue ids for the scene at the cursor; `400
bad_pads` for more, a repeat, or anything that is not a pack id), and `pad { cue }` (the holder presses one of them;
`null` is Stop). A press needs a screen in the room (`409 no_screen`) and is refused in Record (`409
not_while_recording`, as is taking Sound); `403 sound_holder_only` from anyone else. The snapshot carries `sound_by`
and `pads` while someone holds Sound, and `heard: [{ n, cue, at }]`, the presses of the last 10 seconds (8 at most),
which the screen plays by number; entering Record empties it. No audio and no own sound ever travels: ids only, in the
room's state, gone with the room. A Worker without these messages answers `bad_message`, so deploy the Worker before
the clients that send them.

**Record in the room** (T5, PLAYS-DESIGN §12.10). A take crosses the Worker only from a reader who
holds the line (`recordRefusal`: Record mode or a room that has left it, a reader, an adult's claimed part or a seat's
assignment with its range, any held line rather than only the cursor's) to the room's **receiver**
(`receiverOf`: a class's teacher, whoever leads; an adult room's leader), and nothing keeps it. A
room with a production pipes it through that production's `TakeRelay` and writes the take's row
(the teacher's account, credited to the seat; `capture: "room"`), so review, progress and Publish
see it; a room without one pipes it through its own relay (`read:{code}`) and writes nothing. An
under-13 class sends no seat's voice until the school's consent (Decision 059). Joins take an
optional adult `name` (40 characters, `plays-names.js`; `422 bad_name`), carried in
`members[].name`, in `you.name`, and as `leader_name` when the leader gave one; the snapshot also
carries `receiver` and `you.receives`. **A room that ended** answers `410 room_ended` for 6 hours
(the object keeps only the time it ended; the D1 row stays until the sweep); a code that never was
answers `404 no_such_room`. **Pairing a TV**: `read_pairs` (migration 0008), one row a code for 10
minutes, used once, swept hourly; a `paired` flag in a join body is dropped, so only a pairing lets
a screen past a lock.

## Shared plays

Phase 2 of the plays (LOOP-PLAN M8, Decisions 057 and 059,
`docs/PLAYS-DESIGN.md` §11): a production made on one device is recorded
across several, by people who came in with an invite link, or by a class's
seats (Decision 082). Every route but the open reads and the seat routes takes
a bearer token (Decision 057) and counts against `USER_LIMITER`. Only
`archive/files` calls archive.org, streaming one line's file.

**A script from the manifest, or the production's own** ([Own scripts](#own-scripts-decision-0883-0884)).
A production of a catalog play is made from a script id, its revision, and
its cast sheet (`[{ id, part }]`, every line in script order, `part` being
`role:NAME`, `sound`, or `directions` exactly as `js/plays-core.js`
`linePart` gives it). The Worker checks all three against a **manifest row**
`{ format: 1, id, revision, title, cast, lines, source, rights, publishable }`,
where `cast` is the SHA-256 of the script's cast sheet; the title, source and
rights come from the row, never from the client. A row comes from one of two
places (R4-0, `plays-castable.js`):

1. **The bundle's**, in `src/castable-manifest.json`, deployed with the Worker.
   Each play keeps its last 6 revisions, so an app in a store with an older bundle
   is still answered, each revision with its own cast hash. No request is made.
2. **The published library's**: `GET <PLAY_LIBRARY_URL>/castable/<id>.json?r=<revision>`
   on our own site, over HTTPS. The site build writes one row a play from the very
   scripts it is deploying and checks them (`tools/assemble_site.sh`), so a library
   refresh needs **no Worker deploy** and nothing to remember: a refresh whose rows
   do not build is refused before its upload (`tools/refresh_play_library.sh`), and a
   site whose rows lag its library does not deploy.

Nothing a client sends chooses what is read: the host is configuration, the id must
match `SCRIPT_ID` (never `own-`) and the revision 12 hex digits before either reaches
the URL, redirects are not followed, the answer is capped at 64 KiB and 5 seconds and
must be a whole row for that id. A row found at the revision asked for is kept an hour
in the edge cache under id and revision (a revision's cast sheet never changes), so a
class opening the same play again costs no request; a failure is never kept. The read
happens only when something is made: never on a poll, in the cron, or in a room.

| Answer | When |
|---|---|
| `422 not_castable` | no such play in the bundle or the library, or an id the Worker does not ask about |
| `409 revision_mismatch` | the play is there at another revision (`detail` is that revision) |
| `422 cast_mismatch` | the cast sheet is not that revision's |
| `503 library_unavailable` | the site could not be read, or its row is not whole; nothing is made, try again |

**The row goes with the production** (`play_productions.script_row`): its invite,
its archive.org item and its own read rooms use that row, so a play that leaves the
library or changes there breaks no production made from it. A room with a
`production_id` opens at that production's revision for its director or its class's
teacher. A production made before migration 0012 was made from the bundle, so its
play's bundled row stands in. A recording on a device of a revision that the library
has replaced, and that was never shared, is `409 revision_mismatch` when shared.

**Publishable.** A row is `publishable` only for a castable rights bucket
(`CASTABLE_BUCKETS`, held equal to `script_rights.py` by
`tools/test_castable_manifest.mjs`), and the Worker checks the bucket as well as the
flag. `publish`, `archive/files` and the cron refuse a production with no publishable
row: `422 script_not_publishable`, no job written, nothing uploaded; there is no
title-only item. A job that was already queued is marked `failed` with that reason on
its next run (asking again is refused, and the cron never picks a failed job); one
part-way through a first upload is marked `failed` after its removals are done, or
when a device next sends a line. A published item keeps its removals and its credits
rewrite, and takes no new file. Nothing is deleted from archive.org by this.

**Takes pass through; nothing is kept** (Decision 082; owner 2026-11-19: *"We
are using archive.org for storage, not cloudflare."*). No R2, no audio in D1,
KV, or a Durable Object's storage, and no route serves take audio. A take's
D1 row holds its fields only, written once the take reached the director's
device. How a take moves:

1. The director's device (the teacher's, for a class) holds a **pickup** open:
   `GET /productions/:pid/takes/inbox`, a long poll answered with the next
   take (its bytes, its fields in the `x-take` header) or `204` after 25
   seconds. Up to 4 pickups at once.
2. A member's or seat's `PUT .../takes/:takeId` is refused with `409
   nobody_receiving` unless a pickup is waiting or the director's device was
   there in the last 10 seconds (the gap between two polls); the take stays
   on the recording device, which sends it again when both are present.
3. The Worker reads the take's head (64 KiB) against its `Content-Length`
   (required: `411 length_required`), judges the header (format, length,
   size), then pipes the rest to the pickup one chunk at a time, pulled by the
   director's reads. A body shorter or longer than declared errors the
   director's stream and answers the sender `502 not_delivered`; nothing is
   written.
4. Delivered: `201` with the take and `delivered: true`, and the row is
   written. The Worker kept nothing.

**Memory.** One `TakeRelay` Durable Object per production, all in memory and
never its storage. Each transfer holds the 64 KiB head and the chunk in the
pipe; at most 4 transfers at once per production and one in flight per sender
(`409 one_take_at_a_time`), so an object holds well under 1 MB of audio, never
a whole take, against the isolate's 128 MB. A waiting sender's body is not
read. An evicted object forgets its pickups, which only means the next take
is refused until the director's device polls again.

The **director's own take** is checked the same way and recorded, never
relayed (`delivered: false`); so is a performer's replacement of a published
line (P12), which then goes to archive.org from the performer's device.

### Endpoints

All under `/v1/plays`, all bearer except the open reads below. `:pid` is a production, `:part` a part id
(URL-encoded, so `role%3AHAMLET`).

| Method and path | Who | Body | Answer |
|---|---|---|---|
| `GET /consent` | anyone | | `{ version, text, uploads, publishes }`: the CC0 consent's version id, the owner's words, whether takes can pass through (the `TAKE_RELAY` binding), and whether Publish is (both archive.org keys set) |
| `POST /productions` | anyone | `{ script_id, script_revision, cast, display_name?, range?, heading? }` | `201` the record; the caller directs. `range` and `heading` make a production of one scene (below); `400 bad_range`; `422 bad_name` (`detail` is `heading`) |
| `GET /productions` | anyone | | `{ productions: [{ id, title, script_id, director, updated_at }] }`, the caller's |
| `GET /productions/:pid` | a member | | the record (below) |
| `POST /productions/:pid/invites` | the director | `{ expires_in_days? }` 1 to 30, default 7 | `201 { id, token, expires_at }`; the token is shown once |
| `DELETE /productions/:pid/invites/:id` | the director | | `204` |
| `POST /invites/view` | anyone with a token | `{ token }` | the cast sheet: `{ id, title, parts: [{ id, lineCount, status }], next, member }` |
| `POST /invites/claim` | anyone with a token | `{ token, part, display_name? }` | joins and claims `part`; the record; `409 no_such_part`, `409 not_open` (held or done, or taken by someone a moment before: the claim is one conditional write, and the loser of two at once is told `not_open`), nothing else about the parts |
| `POST /productions/:pid/claim` | a member | `{ part }` | claims `part`, open or silent, whatever else is held (a member may hold several); the record, the part `done` at once when every one of its lines already has a chosen take; `409 no_such_part`, `409 not_open` (one conditional write decides two claims made at once) |
| `POST /productions/:pid/parts/:part/done` | the holder | | the record; `200` and nothing written when the part is already `done` and theirs; `409 lines_missing`, `409 not_your_claim`. Kept for versions that still send it: a part is done by its last take |
| `POST /productions/:pid/parts/:part/silent` | the holder, or anyone when it is open | | sound and directions only; the record |
| `POST /productions/:pid/parts/:part/reopen` | a done or silent part's performer, or the director | | the part is `recording` again, and `done` again with its next take; the record. Kept for versions that still send it |
| `POST /productions/:pid/parts/:part/release` | the holder of a `recording` part, or the director | | put down: the part is open again and its takes and chosen takes stay; the record; `409 not_your_claim` |
| `POST /productions/:pid/consent` | a member | `{ version }` | `204`; `409 consent_version_mismatch` with the current version |
| `PUT /productions/:pid/takes/:takeId` | the part's holder, while it is `recording` or `done`; on a published item, the line's performer (a replacement); in a class production, the teacher (any line, `seat` in `x-take` to credit a seat); in any other production the director may add `credit` (a name that passes the name gate, `422` otherwise) to credit a part recorded for someone with no account, and Publish then waits for that person's own consent (§12.11) | the audio with its `Content-Length`; `x-take: <the take's fields as JSON>` | `201` the take with `delivered`; `409 nobody_receiving`, `409 one_take_at_a_time`, `502 not_delivered`, `411 length_required`; a replacement also `403 not_your_take`, `409 consent_missing`, `409 removed_by_director` |
| `GET /productions/:pid/takes/inbox` | the director | | the next take: its bytes, `x-take` its fields (`id`, `lineID`, `part`, `file`, `frames`, `sampleRate`, `capture`, `seat`); `204` after 25 s with none; `409 too_many_pickups` past 4; `503 pass_through_unavailable` without `TAKE_RELAY` |
| `GET /productions/:pid/receiver` | a member | | `{ receiving, name }`: whether the director's app holds a pickup (or did in the last 10 s) and the director's chosen name; read from the relay's memory, nothing is written |
| `PUT /productions/:pid/assignments` | the director of a class production | `{ assignments: [{ part, from?, to?, seat }] }`: the whole casting; `from`/`to` are lines of that part (a split by scene); no line twice | `{ assignments }`; `422 not_a_class_production`, `422 bad_assignments` |
| `POST /productions/:pid/takes/:takeId/review` | the director of a class production | `{ state: "approved" or "again", note? }` (typed, up to 500 characters) | `{ take_id, state, note, reviewed_at }`; the latest review stands; the note is shown to that take's seat alone |
| `PUT /productions/:pid/archive/files/:lineId` | the director, or the line's take's performer | the line's chosen take, with its `Content-Length` | `200 { line_id, state: "sent", name, archive }`; `409 not_ready` (the cron has not laid the item out), `409 already_sent`, `409 reported_take`, `422 not_the_take`, `422 script_not_publishable`, `503 archive_busy` (check_limit), `503 archive_unavailable` / `502 archive_refused` (archive.org's answer, redacted) |
| `POST /productions/:pid/chosen` | the part's holder, `recording` or `done` | `{ take_id }` | the record |
| `POST /productions/:pid/publish` | the director | a class production: `{ credit_name?, performers_agreed: true, media_release: true }` | `201 { status: "queued", take_ids, created_at }`; again, `200` and the same job; after `failed`, `200` and queued again; `409 incomplete` with `{ parts: [], lines }` while a speaking line has no chosen take (no part's state stands in the way; `parts` is always empty); `422 script_not_publishable`; `503 publishing_unavailable` without both keys; a class production also `403 under_13_never_published`, `422 confirmations_required` (either confirmation missing or not `true`; Decision 084), `422 credit_name_required` |
| `DELETE /productions/:pid` | the director | | `204`: the production and every row of it (takes' fields, parts, members, invites, consents, casting, reviews); `409 submitted` once it has an archive job (a submitted production stays; its lines are removed one by one) |
| `POST /productions/:pid/archive/lines/:lineId/remove` | the line's performer, or the director | `{ reason? }`: `withdrawn` (default) or a report reason | `202 { line_id, state }`; `404 not_published` before the item is |
| `POST /reports` | a member | `{ production_id, take_id }`, `{ production_id, user_id }`, or `{ production_id, script: true }` (an own script; reason `copyright` too), `reason`, `note?` | `201 { id }`; the same open report again is `200` with the first one's id; the twenty-first of a day is `429 report_limit` |
| `POST /blocks`, `GET /blocks`, `DELETE /blocks/:userId` | anyone | `{ user_id }` | `204`; `{ blocked: [...] }`; `204` |
| `POST /classes` | anyone (the teacher) | `{ name, under13?, access? }`: `access` is `"card"` (Seat cards; 1.3 clients send it) or `"name"` (Code and name), and is `"name"` when absent (a 1.2 client) except under 13 | `201 { id, name, code, under13, access, school_consent, ends_on, deletes_on }`; an under-13 class is always `"card"` (`422 seat_cards_required` for `"name"`); `ends_on` is the July 31 that closes the school year (August to July) it was made in |
| `GET /classes` | anyone | | `{ teaching, member_of }`; each taught class carries `code`, `access`, `school_consent`, `ends_on`, and `deletes_on` (the date a 12-month idle notice runs out, or the day after `ends_on` once it is under 30 days off, else null) |
| `POST /classes/join` | anyone with the code | `{ code, display_name? }` | `{ id, name, under13 }` |
| `GET /classes/:id` | the teacher or a member | | the teacher sees the code, `access`, `ends_on`, `deletes_on`, the account members, and `seats: [{ id, label, claimed, claimed_at, pin }]` (`pin`: the seat has one; never the PIN or its hash); a student, the name. The teacher's read restarts the idle clock and ends a notice |
| `PATCH /classes/:id` | the teacher | `{ ends_on: "YYYY-MM-DD" }` (the class's last day), or `{ access: "card" or "name" }` (the way in) | `{ id, ends_on, deletes_on: null }`; `422 bad_end_date`, `end_date_past` (before yesterday), `end_date_too_far` (more than 400 days ahead); for `access`, `{ id, access }`, `422 seat_cards_required` (an under-13 class) |
| `DELETE /classes/:id` | the teacher | | `204`: see "Retention and deletion" |
| `GET /classes/:id/export` | the teacher | | `{ format: "eardrama-class-export", version: 1, exported_at, audio, class: { id, name, under13, created_at, ends_on, school_authorization }, seats: [{ id, label }], productions: [{ id, title, script_id, script_revision, created_at, archive, assignments: [{ part, from, to, seat, seat_label }], progress, script? (an own script: `{ title, revision, source, episode_id, state }`; the teacher's app adds its lines from `GET /productions/:pid/script`), takes: [{ id, line_id, part, seat, seat_label, chosen, created, received_at, seconds, review }] }] }`; no audio (none is stored) |
| `POST /classes/:id/seats` | the teacher | `{ labels: [...] }` or `{ text: "a pasted list" }` (one a line, or tab or semicolon apart) | `201 { seats, refused: [{ label, error }], pins: { seatId: "0427" } }`: each new seat's PIN, this once; a name already there is skipped; `409 too_many_seats` past 64 |
| `POST /classes/:id/seats/:seat/pin` | the teacher | | `200 { seat: { id, label }, pin }` (New PIN): a new PIN, this once, and the device holding the seat is let go; `404 no_such_seat` |
| `POST /classes/:id/cards` | the teacher | | `200 { class: { id, name, code }, cards: [{ id, label, pin }] }` (Print seat cards): a new PIN for every seat on no device, this once; earlier cards for those seats stop working; a seat on a device keeps its PIN and key and has no card |
| `DELETE /classes/:id/seats/:seat` | the teacher | | `204`; the seat's casting goes, its takes stay the teacher's |
| `POST /classes/:id/unlock` | the teacher | | `204`; a card door closed by wrong PINs opens: both counts start again; code, PINs and held seats stay; `403 teacher_only`. The teacher's `GET /classes/:id` says `pin_locked` |
| `POST /classes/:id/rotate-code` | the teacher | | `200 { id, code }`; the old code opens nothing, held seats keep their keys, the wrong-PIN counts start again (the card door opens); `403 teacher_only` |
| `POST /classes/:id/seats/:seat/release` | the teacher | | `204`; the device holding it is let go and the next may take it |
| `POST /classes/:id/productions` | the teacher | as `POST /productions` | `201` the record with `class_id`; every seat of the class is in it without an invite |
| `GET /classes/:id/progress` | the teacher | | `{ class_id, productions: [{ id, title, seats: [{ seat, label, parts: [{ part, lines, recorded, approved, again }] }] }] }`: counts only, never a ranking |
| `POST /classes/:id/school-consent` | the teacher | `{ reference }`: which school or district authorization (up to 120 characters) | `201`; `503 pending_owner_policy` until `SCHOOL_CONSENT_POLICY` is set; `422 reference_required` (the school or district decides, FTC COPPA FAQ N.3; Decision 084) |
| `DELETE /classes/:id/members/:userId` | the teacher, or that student | | `204` |

### Own scripts (Decision 088.3, 088.4)

Owner, 2026-11-24: *"Yes, a shared script can be kept on our server."* A production (or class production) made with
`own: true` holds its own text (`src/plays-own.js`, migration 0013). The Worker compares the SHA-256 of the body with
`script_revision` and **never parses it**; the client checks that the lines match the cast sheet.

| Method and path | Who | Body | Answer |
|---|---|---|---|
| `POST /productions`, `POST /classes/:id/productions` | as today | `{ own: true, title, script_id: "own-<uuid>", script_revision, cast, episode_id?, display_name? }` | `201` the record with `publishable: false` and `own_script: { state, by, episode_id }`; `422 bad_script_id`; `422 bad_name` (`detail` is `title` or the part's id); `413 script_too_long` (over 6,000 lines); `400 bad_request` (line ids are `L0001`, `L0001a`); `422 bad_request` (1 to 200 parts); `409 too_many_scripts` (20 an account); `410 script_removed` (this text, or this episode's transcript, was removed) |
| `PUT /productions/:pid/script` | the director, once | the lines as canonical JSON (`js/own-core.js` `canonicalLines`), UTF-8; `Content-Length` | `204`; `411 length_required`, `413 script_too_long` (400,000 bytes, before a byte is read), `422 revision_mismatch` (`detail` is the production's), `409 already_there` (a repeat after a lost answer: it is the same text), `409 too_many_scripts` (2 MB kept by one account), `503 scripts_full` (250 MB kept in all), `400 bad_request` (not its length, not UTF-8, a raw control), `403 director_only`, `410 script_removed` |
| `GET /productions/:pid/script` | a member | | the lines |
| `GET /seat/productions/:pid/script` | a seat of its class | | the lines; any other method `403 teacher_only` |
| `GET /open/invite/script` (`x-invite`) | whoever holds a live invite | | the lines; `410 invite_gone`, `409 script_reported` |
| `GET /v1/read/:code/script` (`x-read-key`) | a member of a room that carries the production, a screen too | | the lines; `403 not_a_member`, `409 script_reported` |
| `DELETE /v1/operator/scripts/:pid`, `DELETE /v1/operator/scripts?episode=ID` | the owner (Decision 085, `operator.yml`) | | `204`, `404 no_script`; `{ removed }` |

**A read** answers the bytes as they were sent, `application/json`, with `ETag: "<revision>"` (`If-None-Match` answers
`304`), `Cache-Control: private, no-store`, and `x-script: {"id","revision","title","episode_id"}` (ASCII JSON), so a
device rebuilds the script from one answer. `404 no_script`: a catalog play, or the text is owed. `410 script_removed`:
"This script was removed." Both headers and `x-take` are named in `Access-Control-Expose-Headers`; without that a page
reads them as absent.

- **`own_script.state`**: `owed` until the director sends it, `kept`, or `removed`. In the record, `by` is the user id of
  who brought it; a seat's home and the open invite carry `{ state, episode_id }`. `publishable` is on every record.
- **Nobody else reads one.** No route lists, searches, or finds a script by its id: the production decides, so a second
  person who claims the same id has a production of their own and no text.
- **Filter.** The title (300) and each part (40) pass `wordsRefusal` (`plays-names.js`): the name gate's links, unseen
  characters and words, judged as whole words, so "The Grapes of Wrath" and a part named STAFF pass. The text is not
  filtered (R4 §3.4).
- **New people wait for it.** No invite is made, and no room opens, until the text is there (`409 no_script`).
- **A read room** on an own script needs its `production_id`, opened by the director or the class's teacher, at the
  production's own revision and cast sheet. Without one: `422 not_castable`. So nobody posts text here with no account.
- **A report** takes `{ production_id, script: true }` and one more reason, `copyright`. The production is hidden from
  its reporter while the text is here, and until the owner answers no invite is made, opened or claimed, no room opens,
  and no invite or room reads the text (`409 script_reported`). Members and seats go on. `404 no_script` when there is
  none, or it is the reporter's own.
- **The owner's removal** drops the text and **holds** the production: reads, invites, claims, takes and rooms answer
  `410 script_removed`; its reports are closed; members keep the record and their copies. The text's revision is
  remembered (`play_removed_scripts`, no person) and refused at its next share and at a put already owed. The `episode`
  form does this for every transcript of an episode a **take-down** names, and refuses that episode after.
- **It goes** with its production or class on every path below, and with the account of the person who **brought** it:
  the production passes on, its members go on with the copies they have, and nobody new comes in.
- **It never publishes**: there is no row for an `own-` id, and `isPublishable` refuses one even if a row said so.
- **Under 13**: a class's script is its teacher's to bring. A seat has no route that takes text.
- **Cost.** A share writes 12 rows (a catalog production's 7, plus 3 to make the script's row and 2 to send the text),
  a read writes none and reads 5. The global cap reads one row: triggers keep `play_script_total`.
- **CPU** (2026-11-24, workerd 1.20261019, process CPU time over 60 to 400 repeats on an Apple M-series core, best of 3):

| Work | CPU each |
|---|---|
| SHA-256 of 400,000 bytes, alone | 0.15 ms |
| the whole `PUT` at 400,000 bytes: receive in 4 KB chunks, digest, decode, control check, the D1 request's JSON | 1.7 ms |
| the whole read at 400,000 bytes: D1's answer parsed, the response encoded | 1.1 ms |
| the production's cast sheet, parsed on every member route, at 6,000 lines | 0.4 ms |
| making one at 6,000 lines and 200 parts, filter included (a catalog play of that size: 1.8) | 2.5 ms |
| the same text stored as a D1 blob instead (a JSON array of numbers) | 6.8 ms more |

  At three times that for Cloudflare's cores and a cold isolate, a share is about 6 ms and a read about 5 of the free
  plan's 10, so one digest over the whole body fits: no streaming digest, no chunks. The largest bundled play is 275 KB
  and 1,720 lines. Not measured on Cloudflare: look at the first real shares' CPU in the dashboard.

### Seats (no account; Decision 082)

`/v1/plays/seat/...`, handled by `src/plays-seats.js` before the sign-in gate.
A seat is a name the teacher typed; the student picks it with the class code
and gets a **seat key** once (24 random bytes, stored as SHA-256), sent after
that as `x-seat-key`. Listing, claiming and joining count per address against
`SEAT_JOIN_LIMITER` (a class's size a minute, against code guessing); every
call with a key counts against `SEAT_LIMITER` by its seat, and a seat's takes
against `PLAY_UPLOAD_LIMITER` by its seat, never by address.

**Two ways in** (PLAYS-DESIGN §12.4, H7 of 1.3; `play_classes.access`, migration 0015). A
**Code and name** class (`"name"`) lists its names to its code and a seat is claimed by name. A
**Seat cards** class (`"card"`) answers its code alone with nothing (`/seat/list` and `/seat/claim`
answer `403 joining_locked`, the words every older client already shows: "Joining is locked."),
and opens a seat with `/seat/join { code, pin }`. A PIN is four digits drawn uniformly
(`drawPin`), different from every other PIN in the class and from its seat's last one, kept as
`pin_hash` = SHA-256 of `pin_salt` (12 random bytes per seat) and the digits, and returned only by
the three teacher routes that make one. The hash keeps a PIN out of a backup or an export read at
a glance; it cannot protect four digits from someone holding the database, which would try all
10,000, so the protection that matters is the door's: **wrong PINs** count on the class's row
(`pin_window_at`/`pin_window_fails`, `pin_day`/`pin_day_fails`), one UPDATE each, and 12 in 10
minutes or 30 in a UTC day close the card door (`429 seat_pin_locked`, `detail` the seconds until
it opens); Unlock (`unlock`) and New code (`rotate-code`) reset both. Writes per join: a wrong PIN 1, a right PIN 1 (the
seat's key), a missing PIN, a closed door or a PIN for a seat already on a device 0. CPU: one
SHA-256 per seat with a PIN (at most 64) per join; making PINs compares each new one with the
hashes of the seats keeping theirs (at most 64 x 64 digests for a full reprint, usually none).

| Method and path | Body | Answer |
|---|---|---|
| `POST /seat/list` | `{ code }` | `{ class: { id, name }, seats: [{ id, label, taken }] }`; `403 school_consent_required` for an under-13 class with no school consent (no name is returned to a code holder); `403 joining_locked` for a Seat cards class |
| `POST /seat/claim` | `{ code, seat, move? }` | `201 { seat_key, seat, class: { id, name, under13 } }`; `403 school_consent_required` (under 13, no consent); `403 joining_locked` (a Seat cards class); `409 seat_in_use` whenever a device holds it: `move` is ignored, and only the teacher's Release frees the seat (1.3.0; before, `move: true` took it) |
| `POST /seat/join` | `{ code, pin }` | `201 { seat_key, seat, class: { id, name, under13 } }` for the right PIN of a seat on no device; `404 class_not_found`; `403 school_consent_required`; `409 seat_required` (a Code and name class: list, then claim); `400 seat_pin_required` (no PIN, or not four digits; nothing written, and a client sends this first to learn the way in); `403 seat_pin_wrong` (one write); `409 seat_in_use` (the right PIN, but a device holds the seat; no name is returned); `429 seat_pin_locked` |
| `GET /seat` | | `{ seat, class, productions: [{ id, title, scriptID, scriptRevision, assignments (this seat's), takes: [{ ...the take, chosen, review: { state, note, reviewed_at } or null }] }] }`; a released or moved key is `401 seat_key_required` |
| `PUT /seat/productions/:pid/takes/:takeId` | the audio with its `Content-Length`; `x-take` | passes through to the teacher's device as above; `403 not_assigned` for a line outside the seat's assignments (or in a production with none), `403 school_consent_required` in an under-13 class until the school's consent is recorded (Decision 059) |
| `GET /seat/productions/:pid/receiver` | | `{ receiving, name }` as above, for the teacher's app: a seat asks before it sends, and shows "sends when {name} is in Ear Drama" until it is `true`; another class's production is `404` |
| `POST /seat/productions/:pid/chosen` | `{ take_id }` (one of this seat's) | the seat's view; the student chooses which take is offered |

**Credit and consent (T6, PLAYS-DESIGN §12.11).** A take recorded in an adult room by a reader with no
account is written as a row of the room's production (the director's account owns it) with `credit`,
the name the reader gave on joining ("A reader" when none), and the same `credit` rides in the
take's `x-take` to the receiving device and in the record's `takes`. The record carries `credits:
[{ name, lines, consented: false }]` for the chosen takes that have one, and those takes never make
the director a `performer`. `POST /productions/:pid/publish` answers `409 { error: "consent_missing",
detail: [user ids], credits?: [names] }` while a performer has not agreed or a credited maker stands;
it queues only when both lists are empty. `POST /v1/read` with `production_id` and no `class_id`
needs the production's director's bearer token (`404 no_such_production` otherwise). Migration
`0009_take_credit.sql` adds the column.

A production the caller is not in, an unknown one, an invite that is unknown
or blocked, and a hidden take all answer `404`, so none can be told apart. (A
revoked or expired invite is a plain `410` on the open read below; the signed-in
`invites/view` and `invites/claim` still answer `404` for it.)

### Open reads (no account; owner, 2026-10-29)

*"On an invite link, they should be able to see everything. They just can't
contribute until they sign in."* and *"Finished ear dramas should definitely be
listed and credited. Why else would we record them?"* Four GET routes, handled
by `src/plays-open.js` before the sign-in gate (three: the take audio route
went with the R2 store, Decision 082); each counts against a per-address
limiter, not `USER_LIMITER`, and answers `429` past it. Every other method on
these paths is `401` like the rest of `/v1/plays`: claiming, recording,
uploading, reporting and blocking need an account.

| Method and path | Answer |
|---|---|
| `GET /open/invite` with header `x-invite: <token>` | the play: `{ id, scriptID, scriptRevision, title, source, parts: [{ id, lineCount, status, performer? }], members: [{ name, director }], takes: [{ id, lineID, part, frames, sampleRate }], chosen, next, archive, expires_at, server_time }`; `Cache-Control: no-store` (the parts change with every claim, and one address serves every invite, its token a header) |
| `GET /finished?limit=&cursor=` | `{ productions: [{ id, script_id, script_revision, title, source, credits: [{ part, name }], archive_url, published_at }], next_cursor }`; `limit` 1 to 50 (default 20); `Cache-Control: public, max-age=300, s-maxage=300` |
| `GET /finished/:pid` | one of the above, `404` if it is not (or no longer) finished; when the drama has sound also `sound: { v, lanes, slots }`, `cues: [row]`, `lines: [{ line_id, file, frames, sample_rate, loudness, peak }]`, `performed: [{ take, file, frames, sample_rate, loudness, peak }]`, each `file` at `archive.org/download/<identifier>/<file>` |

### Published sound (PLAYS-DESIGN §11.5a)

- `POST /productions/:pid/publish` also takes `{ sound, cues }` (at most 256 KiB, 1000 slots,
  12 sounds a slot). Refusals, nothing written: `422 own_sound`, `422 not_a_pack_cue`,
  `422 sound_take_missing`, `422 bad_sound`, plus the consent and report refusals over the
  performed cues' takes. No body publishes voices only, as before.
- `PUT /productions/:pid/takes/:takeId` with `part: "sound"` and `cue: <slot id>` in `x-take` is a
  performed cue: the director only (`403 director_only`), never relayed to a pickup, never
  choosable. `PUT /productions/:pid/archive/files/cue:<takeId>` sends its file.
- The cron writes `sound.json` to the item once it is published (`sound_sent`).
- **Order:** apply migration 0018 (`npx wrangler d1 migrations apply eardrama --remote`) before
  deploying this Worker. The columns are additive, so the Worker in service keeps working.
  Clients may ship before or after: a client on the old Worker gets its cue upload refused
  (`line_is_another_part`, `no_such_line`, or `director_only`), leaves that cue out, and plays
  dramas as before; an old client on the new Worker publishes voices only.

- **The token rides a header**, never the path or query, so no access log holds
  it (the link carries it in the fragment for the same reason). Unknown or
  malformed: `404 invite_not_found`. Revoked or expired: `410 invite_gone`. An
  expired invite is kept 30 days after it lapses (the sweep waits) so it can say
  so; then it is forgotten (`404`).
- **No account ids leave.** Members are chosen names; a part's `performer` is the
  chosen name. Reading does not make the viewer a member or claim anything.
- **Only each line's chosen take**, never an older one.
- **Withheld from every anonymous viewer** (a viewer has no personal hidden
  set, so the rule is the strict one): a take anyone reported (even once the
  report is closed), every take by a person an open report names, and every take
  by anyone the inviter blocked or who blocked the inviter. Those takes are not
  listed.
- **Finished means** the archive job is `published` and at least one line is
  still on the item. The order is a stated rule: newest `published_at` first, ties
  by id descending, never engagement. The cursor is `published_at:id`.
- **The item's files and the read-along** (PLAYS-DESIGN §2.11 rule 11): the published item
  holds one file per line, `NNNN-PART.wav|flac` (archive.org adds an MP3 of each), where
  `NNNN` is the line's 1-based place in the script (`fileName(seq, ...)`, `seq` the line's
  index in the cast sheet plus one; a test pins it). That number plus `script_revision` is
  all a client needs to say which line a file speaks, so a finished drama's read-along
  follows file boundaries with no per-line timing stored. A line with no file (silent or
  removed) is a gap in the numbers, never a renumbering. `script_revision` is the revision
  the production was recorded against; the numbers mean nothing for another revision.
- **Credits** run part by part in script order, one `{ part, name }` for each
  performer chosen on a line still on the item. A removed line (P12) drops its
  credit, and a part whose every line is removed drops out. A deleted account's
  lines stay on the item, uncredited: their part reads `name: ""`, never a name.
- **Why the Worker and not a published file:** the listing is the one gatekeeper
  (`shared-data-plane-contract`). A static copy would be a second published copy that
  goes stale between publishes and could keep crediting a line after its removal.
  The site reads these routes directly; the edge cache (`s-maxage=300`) carries the
  load. A build-time copy for search engines is later work, written from these
  same routes.

**The record** is production.json, merged line by line from every member's
takes, with the field names Apple's `Production` and `js/plays-core.js`
already use: `id`, `scriptID`, `scriptRevision`, `title`, `created`
(Foundation seconds since 2001), `parts` (`{ status, performer? }` per part,
`performer` being the member's display name), `takes`, `chosen`, `roomTone`
(always empty: room tone stays on the device), and `listenedThrough` (always
false: listening through is the device's). A take carries `id`, `lineID`,
`part`, `file`, `created`, `frames`, `sampleRate`, `capture`, `heard`,
`loudness`, `peak`, and `bleed`. The Worker adds fields a phase 1 decoder
ignores: `director`, `members`, `next`, `hidden_takes`, `archive`,
`uploads` (whether takes can pass through, so a client can say so before anyone records), `class_id`, `assignments` (a class production's), `reviews` (the director's view of a class production: take id to `{ state, note, reviewed_at }`), `server_time`, `invites` (the director's view), and per take `user_id` and
`seat`, per part `user_id` and `claim_expires_at`. No take has an audio path: the audio is on the devices.

### One scene of a catalog play (PLAYS-DESIGN section 2.12)

`POST /productions` and `POST /classes/:id/productions` take an optional `range: { from, to }`, two line ids of the
script, and an optional `heading`, the scene's heading as printed (for example `Scene II`). The client still sends the
whole script's `cast` sheet, and the cast hash is checked over all of it (`422 cast_mismatch`), unchanged.

- **The Worker keeps the slice.** `cast_sheet` is the cast from `from` through `to`, so every rule that reads the cast
  (parts, claim, finish, silent, incomplete, `next`, the invite views, take routing) covers only the range. A part is
  done when each of its lines in the range has a chosen take. The range itself is kept in `play_productions.scene_range`.
- **`400 bad_range`** when `range` is not an object of two strings, when either id is not a line of the cast, when `from`
  comes after `to`, or when the request is `own: true` (a range is for catalog scripts only). `null` is no range.
- **The title** is `<play's title>, <heading>`. A heading is 1 to 80 characters after trimming and passes the filter an
  own script's title passes (`wordsRefusal`); otherwise `422 bad_name` with `detail: "heading"`. A heading with no
  range is ignored.
- **The record, the signed-in invite view and the open invite view carry `range: { from, to }`** when the production
  has one, so a client cuts its script to the same lines. Without a range the key is absent, and an older production's
  responses are unchanged.

### Rules the clients rely on

- **The relay (C7, owner 2026-10-23, as amended by Decision 098, owner
  2026-12-18; `docs/PLAYS-DESIGN.md` §2.13).** A part is held, never locked.
  Any open or silent part may be claimed, in any order, whatever else is held
  (`not_open` otherwise), so any number of parts are `recording` at once, on
  as many devices; `next` is the suggestion, the first open part in the order
  of `castParts` (speaking parts largest first, then sound, then directions),
  and it is never null while a part is open. Its holder, or the director,
  puts a held part down (`release`); the part is open again and its takes
  stay. A claim on a `recording` part lapses seven days after it is made and
  the part is open again; its takes stay; a `done` part never lapses. The
  hourly sweep deletes lapsed claims. `another_part_is_recording` is never
  sent.
- **Done and silent (C6).** A part is `done` in the same write as the take
  that fills its last line (and at the claim, when every line was already
  in); the holder and the claim's time stay as they were. The Worker never
  moves `done` back by itself. A speaking part is done only when every one of
  its lines has a chosen take. Only sound and directions may be left silent.
  `done` and `reopen` stay as routes for the versions that send them (iOS and
  Mac 1.2.9 and the Play build): `done` on a part already done for its holder
  answers `200` with the record and writes nothing; a done or silent part
  reopens for its performer or the director, whatever else is held.
- **Complete** means every speaking line has a chosen take. A sound or
  directions part nobody took, and a part still held, do not stand in the way
  of Publish.
- **Invites.** 32 random bytes, base64url (43 characters), returned once and
  stored as SHA-256. Revocable; expire after 1 to 30 days (7 by default).
  Clients should carry the token in a link's fragment so it never reaches a
  server log. A production holds at most 64 members.
- **Takes.** Only the part's holder uploads, while the part is `recording` or
  `done`, and chooses among its takes; only on a line of that part
  (in a class production, a seat on its assigned lines, and the teacher on
  any). A take passes through to the director's device (above). A take is mono WAV or FLAC
  and is read from its own header: at most 300 seconds (the longest castable
  speech, 644 words, is about 258 seconds at 150 words a minute) and 45 MB. A
  declared `frames` more than 50 ms from the audio, a `sampleRate` that
  differs, or a header that claims more audio than was sent is refused. A
  take whose bleed check fired (`bleed: true`) is refused, because it holds
  the device voice (PLAYS-DESIGN §5). A take id is used once: takes are
  immutable. A new take becomes its line's chosen take and the older ones
  stay; at most 10 takes a line. `PLAY_UPLOAD_LIMITER` counts uploads per
  person, and per seat.
- **Blocks.** A person who blocks someone stops seeing that person's takes
  (the record drops them and counts them in `hidden_takes`). An invite made by either of two people with a block between them
  does not work for the other. Blocking answers `204` whether or not the
  account exists.
- **Reports.** A member reports a take, another member, or the production's own script, with a reason
  (`offensive`, `harassment`, `personal_information`, `not_a_performance`,
  `other`) and an optional note of up to 500 characters. A reported take is
  hidden from its reporter at once. Reports wait in `play_reports`; an hourly
  workflow tells the owner how many ("Reports reach a person").
- **Names.** Display names (on a production, an invite claim, or a class
  join) and class names pass `plays-names.js`: at most 40 characters, no
  links, nothing that reads as the service, and no denied word after folding
  accents, case, and look-alike characters. The list is a seed.
- **Consent.** One row per person per production per version. Publishing
  needs every performer's consent at the current version, so new words mean
  consenting again.
- **Publishing.** Only a complete production (every part done or silent,
  every speaking line chosen), with no open report on a chosen take, queues a
  job, and only while both archive.org keys are set. The record's `archive`
  is `{ status, created_at, url, reason }`: `queued`, `uploading`,
  `published` (`url` is the item), or `failed` (`reason` says why).
- **The uploader** (`plays-archive.js`, Decision 073, Decision 082). The
  Worker holds no audio, so the work is split. The cron takes jobs whose
  backoff has passed and that no other run holds (a ten-minute lease), at most
  20 archive.org requests a run: it lays a queued job out (one file row a
  chosen take, `uploading`), carries out removals, and rewrites credits. The
  director's device then sends each pending line's file to `archive/files`
  (one at a time; `USER_LIMITER` paces a device at 120 calls a minute, so a
  150-line play takes a little over a minute), which checks it is the chosen
  take and streams it to archive.org; the last file sets the job `published`.
  A production is one item,
  `eardrama-<pid, lowercased>`, in `opensource_audio`, with `mediatype`
  audio, the script's `title`, `source`, and rights evidence (`rights`),
  `creator` and `credits` from the performers' chosen names, `licenseurl` CC0
  1.0, and `date`. Each line's chosen take is one file, `NNNN-PART.ext` in
  script order; only the last file of a first upload asks archive.org to
  derive. A file archive.org confirmed is `sent` and never sent again
  (`409 already_sent`); a retry lands on the same name. check_limit comes
  before a first upload's first file. A file archive.org refuses is answered
  to the device (`502`, or `503` to try later) and fails nothing. For the
  cron's removals and credits, 429, 5xx, and network errors back off (5
  minutes, doubling, at most 12 hours) and give up after 10; any other 4xx
  fails that line at once with archive.org's code.
  The keys go only in the `authorization: LOW` header and the metadata
  form, are never logged, and are redacted from any stored reason.
- **Replace and remove (P12).** On a published item, the performer of a
  line's take may upload a new take for that line (at the current consent),
  then send its file from their device, which overwrites the line's file (a
  different format deletes the old name first); the performer or the director may remove a line, and the
  uploader deletes the file (`x-archive-cascade-delete`, a `404` counts as
  gone) and keeps `removed_by` (`performer`, `director`, or `owner` after a
  report) and `reason`. A line the director removed is
  not put back. A reported replacement is held until its report is closed (`409 reported_take`).
  When a performer has no line left, the item's credits are rewritten
  through the metadata write API. A refused change marks that line `failed`
  and leaves the item published.
- **Classes.** A class code is eight Crockford Base32 characters, normalized
  like room codes. A class marked `under13` (fixed when it is made) takes no
  student until its teacher records the school's consent, and that record can
  be made only once the owner sets `SCHOOL_CONSENT_POLICY` to the privacy
  policy's version. `PLAY_JOIN_LIMITER` counts invite views, invite claims,
  and class joins per person.
- **Class productions** (Decision 082). A class owns its productions: every
  seat of the class sees them without an invite, and nobody outside the class
  but its teacher. A production with assignments lets every assigned part
  record at once (claims do not apply); one without keeps the one-part relay
  (C7) for accounts and has nothing for a seat to record. A seat's take
  belongs to the teacher's account (`user_id`) and names its seat (`seat_id`).
  An under-13 class passes no seat's voice through until the school's consent
  is recorded, which waits on the owner's policy (P5): until then it uses one
  microphone, the teacher's device. **Publishing a class production**: only a
  class marked 13 and over (`403 under_13_never_published` otherwise; the
  teacher exports a file), every speaking line chosen, the teacher's own CC0
  consent at the current version, and a name to credit (`credit_name`, which
  passes the name filter and becomes the teacher's name in that production).
  Every line on the item is credited to that name; no seat's label reaches
  archive.org.

## Retention and deletion (Decision 084)

Owner, 2026-11-21: *"I don't mind deleting the info about who recorded what, but
we need to be able to keep the recorded Ear Dramas in our database."* Who
recorded what goes on a schedule; the ear drama stays.

**Deleting a class** (`deleteClass` in `plays-retention.js`) deletes its seats
and their names, class membership, the school's authorization record, and every
production of the class that was never submitted, with all their rows. A
**submitted** production (it has an archive job) is detached first: its takes'
`seat_id` is cleared, its reviews and casting are deleted, and `class_id` is
cleared; the production, its takes' fields, its job and its archive.org files
stay, and its credits carry only the teacher's chosen name. The same runs for
all four ways a class goes:

1. **Delete class**: `DELETE /classes/:id`, the teacher.
2. **The end date**: the hourly sweep deletes a class from noon UTC the day
   after `ends_on` (after that day has ended in every US time zone). The
   default is the July 31 that closes the school year it was made in; the
   teacher changes it with `PATCH /classes/:id`, up to 400 days ahead.
3. **Idle 12 months**: activity is the latest of the teacher's read of the
   class, its productions' `updated_at`, and its seats' `claimed_at`. At 11
   months the sweep sets `notice_at` (the teacher's list shows `deletes_on`);
   activity after it clears it; the class goes once the notice is 30 days old
   and activity is 12 months old. A class with an `ends_on` lists `deletes_on`
   (the day after it ends) for the 30 days before.
4. **A school asks** (below).

**Delete production**: `DELETE /productions/:pid`, the director, only before it
is submitted.

**Idle accounts**: every sign-in and refresh writes `users.seen_at` and clears
`idle_notice_at`. At 3 years less 30 days the sweep sets the notice; at 3 years,
with the notice 30 days old, it deletes the account exactly as
`DELETE /v1/account` does. The `deleted-account` row is never swept. We hold no
email, so the only notice we can give is the published policy; any sign-in
cancels it.

The sweep handles 25 classes and 25 accounts an hour at most.

### A school asks

A school or district writes to support@eardrama.org to delete a class's
data. The owner confirms the request comes from the school, then the owner or an
agent dispatches `.github/workflows/operator.yml`. There is no key to keep: the
run asks GitHub for a short-lived OIDC token whose audience is the Worker's
origin, and the Worker (`src/github-oidc.js`) lets in only a token from this
repository (by name and id), on `refs/heads/main`, from exactly that workflow
file (`job_workflow_ref`), on `workflow_dispatch`. Only people with write access
can dispatch it.

```sh
gh workflow run operator.yml -f action=list -f code=K7QF2M9X
gh workflow run operator.yml -f action=list -f reference="Lakeview District NDPA"
gh workflow run operator.yml -f action=delete-class -f class_id=<class id>
gh run list --workflow operator.yml --limit 1   # then: gh run view <id> --log
```

The run's log is public, and GitHub prints a step's `env:` before any mask takes effect, so the workflow reads its
inputs from the event file and puts none in `env`. (Before 2026-11-24 the code and reference were in that block.)

`list` finds the matching classes by the class code the teacher gives or by the
school's authorization reference (exact, any case); the route answers id, name,
code, under13, created_at, ends_on and reference (never a seat's name), and the
log, which is public, prints only each class's id, under13, created and ends_on,
with the code and reference masked. `delete-class` deletes one class as Delete
class does and prints its id and the time; the Worker's own log records the
dispatching `actor` and `run_id`. The owner answers the school in writing with
the date, within 30 days of the request (the policy's promise). Any other caller
gets `403`.

### Reports reach a person (Decision 088.6)

`GET /v1/operator/reports/count` answers `{ open }`, the number of open reports
and nothing else. Only `.github/workflows/reports.yml` on `refs/heads/main`, on
its schedule or dispatched, is let in (`OWNER_WORKFLOWS.reports`); its token
opens no other owner route. It asks once an hour: 24 requests and 24 one-row
reads a day, no write, no Durable Object. `tools/reports_issue.py` keeps one
GitHub issue, opened by the Actions bot and assigned to the owner while any
report waits, saying only how many; a comment (which is the email) only when the
number rises; closed at zero. GitHub may run a scheduled workflow late.

The owner reads and answers with `tools/reports.py` (docs/runbooks/reports.md),
through their own wrangler login. Its statements are `worker/ops/reports.json`,
which `test/reports.test.js` and `archive.test.js` run on the Worker's database
and judge by the Worker's routes: `dismiss`; `remove-take` and `remove-member`
(a class seat's or a room reader's takes when the report names one of those)
delete the rows and mark a published file `remove` with `removed_by: "owner"`,
which the cron takes off the item; `remove-script` does what the operator's `DELETE` does (the suite runs both), and `read-script` prints a reported script for judging; `unshare` revokes the invites and removes
every line, failing a publish that had sent nothing. A report is then `dismissed`
or `acted` and holds nothing. A line the owner removed is not put back by its
performer (`409 removed_by_director`), and its take is not published again
(`409 reported_take`).

## Schema

`worker/migrations/0001_accounts.sql`, `0002_rooms.sql`, and `0003_plays.sql`.
Times are milliseconds.

| Table | Key | Columns |
|---|---|---|
| `users` | `id` | `created_at`, `seen_at` (the last sign-in or refresh; the sweep reads a null as `created_at`), `idle_notice_at` |
| `identities` | `(provider, subject)` | `user_id`, `created_at` |
| `sessions` | `id` | `user_id`, `family`, `token_hash` (SHA-256 of the refresh token), `device`, `created_at`, `expires_at`, `revoked`, `spent_at` (when rotation spent it) |
| `history` | `(user_id, episode_id)` | `position`, `duration`, `finished`, `deleted`, `updated_at`, `device`, `changed_at` |
| `follows` | `(user_id, series_id)` | `following`, `updated_at`, `device`, `changed_at` |
| `queue_meta` | `user_id` | `updated_at`, `device`, `changed_at` |
| `queue` | `(user_id, ord)` | `episode_id` |
| `rooms` | `code` | `episode_id`, `archive_id`, `file`, `position`, `playing`, `rate`, `updated_at`, `generation`, `host_member`, `created_at`, `touched_at` |
| `room_members` | `id` | `code`, `key_hash` (SHA-256 of the member key), `joined_at`, `seen_at` |
| `play_productions` | `id` | `user_id` (the director), `script_id`, `script_revision`, `title`, `cast_sheet` (JSON `[[line id, part]]`), `created_at`, `updated_at`, `class_id` (a class production; deleted with the class), `script_row` (the manifest row it was made from, JSON; null before migration 0012), `scene_range` (JSON `{from, to}` of the one scene it records, whose slice is `cast_sheet`; null for the whole play; migration 0014) |
| `play_members` | `(production_id, user_id)` | `display_name`, `joined_at` |
| `play_invites` | `id` | `production_id`, `user_id` (its maker), `token_hash` (SHA-256), `created_at`, `expires_at`, `revoked` |
| `play_parts` | `(production_id, part)` | `status` (`recording`, `done`, `silent`; no row is open), `user_id`, `claimed_at` |
| `play_scripts` | `production_id` | `user_id` (who brought it), `bytes` (0 while owed or removed), `episode_id` (a cast transcript's), `created_at`, `held_at` (the owner removed it), `body` (the lines as sent) |
| `play_script_total` | one row | `bytes`: all the text kept, by triggers |
| `play_removed_scripts` | `key` (`revision:<12 hex>` or `episode:<id>`) | `removed_at`; no person column |
| `play_takes` | `(production_id, id)` | `user_id` (a seat's take: the teacher), `seat_id`, `line_id`, `part`, `file`, `content_type`, `bytes`, `frames`, `sample_rate`, `capture` (`direct`, `aec`, `room`), `heard`, `loudness`, `peak`, `created`, `uploaded_at`, `chosen` (one per line); no audio, no object key |
| `play_consents` | `(user_id, production_id, version)` | `consented_at` |
| `play_reports` | `id` | `user_id` (the reporter), `production_id`, `target_user_id` (cleared when that account goes), `take_id`, `reason`, `note`, `created_at`, `status` (`open`, `dismissed`, `acted`), `script` (1: the report is of the production's own script) |
| `play_blocks` | `(user_id, blocked_id)` | `created_at` |
| `play_archive_jobs` | `production_id` | `user_id`, `status` (`queued`, `uploading`, `published`, `failed`), `take_ids`, `identifier`, `item_url`, `reason`, `attempts`, `next_attempt_at`, `lease_until`, `credits`, `published_at`, `created_at`, `updated_at`, `performers_agreed_at` and `media_release_at` (a class publish's two confirmations) |
| `play_archive_files` | `(production_id, line_id)` | `seq`, `part`, `take_id`, `name`, `state` (`pending`, `sent`, `remove`, `removed`, `failed`), `stale_name`, `removed_by`, `reason`, `updated_at`; no person column |
| `play_classes` | `id` | `user_id` (the teacher), `name`, `code`, `under13`, `created_at`, `ends_on` (the last day, `YYYY-MM-DD`), `touched_at` (the teacher's last read), `notice_at` (an idle notice began) |
| `play_class_members` | `(class_id, user_id)` | `display_name`, `joined_at` |
| `play_school_consents` | `class_id` | `user_id` (the teacher who recorded it), `policy_version`, `reference`, `recorded_at` |
| `play_class_seats` | `(class_id, id)` | `label` (unique in the class, any case), `key_hash` (SHA-256 of the seat key; null while free), `claimed_at`, `created_at`; no person column |
| `play_assignments` | `(production_id, seq)` | `part`, `from_line`, `to_line`, `seat_id`; no person column |
| `play_reviews` | `(production_id, take_id)` | `state` (`approved`, `again`), `note`, `reviewed_at`; no person column |

No email, name, or address is stored, and no provider token. A person is a
provider and that provider's opaque `sub`. The two room tables, `read_rooms`,
`play_archive_files`, the two script ledgers (`play_script_total`, `play_removed_scripts`), and the seat, assignment and review tables hold no person at all: no `user_id` and no column that
references `users`. `ANONYMOUS_TABLES` in `rooms.js`, `READ_ANONYMOUS_TABLES` in `read-rooms.js`, and
`PLAYS_ANONYMOUS_TABLES` in `plays.js` name them, and the deletion test fails
on a table that is in neither list nor `USER_TABLES`, or that gains a person
column. The display names on plays are the one name a person chooses to show,
and they are deleted with the account. The same person signing in with
Apple and then Google gets two accounts; linking them is a later decision.

A new migration is a new numbered file; never edit one that has been applied.

## Configuration

`worker/wrangler.toml` `[vars]` (not secret; placeholders until the owner
fills them):

| Name | Meaning |
|---|---|
| `APPLE_AUDIENCES` | comma-separated `aud` values: the bundle id (`app.eardrama`) and the Services ID for web and Android |
| `PLAY_LIBRARY_URL` | the published play library, where a play's manifest row is read: `https://eardrama.org/data/plays/library` |
| `GOOGLE_AUDIENCES` | comma-separated Google OAuth client ids: web, iOS, and the web id Android requests |
| `ALLOWED_ORIGINS` | browser origins; `http://localhost` and `http://127.0.0.1` on any port are always allowed |
| `APPLE_TEAM_ID`, `APPLE_KEY_ID` | only for Apple token revocation |
| `SCHOOL_CONSENT_POLICY` | `privacy-2026-12-17` (set in `wrangler.toml`, owner 2026-12-21): the version printed at the top of `privacy/`, which a school's approval for students under 13 is recorded against. `tools/test_consent_policy.py` fails when the two differ; change both together, then deploy. |

Bindings: `DB` (D1); `READ_ROOMS` (the `ReadRoom` Durable Object, migration tag
`v1-read-rooms`, `new_sqlite_classes`; without it read rooms run on D1 polling);
and `TAKE_RELAY` (the `TakeRelay` Durable Object, migration tag `v2-take-relay`,
`new_sqlite_classes`, in memory only; without it no take passes through:
`uploads` is false and the inbox answers `503`). There is no R2 bucket: Decision
082 removed the take store (storage is archive.org).

A value starting `REPLACE_WITH` is never accepted as an audience, and a
provider with no real audience answers `503 not_configured` rather than
trusting anything.

Secrets, with `tools/secrets.sh` (`gen SESSION_SECRET`, `put-file NAME FILE`), which pipes each value into
`wrangler secret put` without printing it (never in git, never in `wrangler.toml`, never in a file). The
owner's routes, `/v1/operator/*` and the take-down case routes, need no secret: they take a GitHub Actions
OIDC token from one named workflow each (`src/github-oidc.js`, "A school asks", "Reports reach a person"):

| Name | Meaning |
|---|---|
| `SESSION_SECRET` | signs access tokens; at least 32 characters (`openssl rand -base64 48`). Without it, sign-in answers `503` |
| `APPLE_PRIVATE_KEY` | the Sign in with Apple key (`.p8` contents), only for token revocation |
| `IA_S3_ACCESS_KEY`, `IA_S3_SECRET_KEY` | the Ear Drama archive.org account's S3 keys (archive.org/account/s3.php). Publish and the uploader stay closed until both are set |

Rate limits (`[[ratelimits]]`, Archive Watch's `limited()`; counts are kept
for the window only):

| Binding | Key | Limit |
|---|---|---|
| `EVERY_IP_LIMITER` | client address | 600 a minute, every route |
| `AUTH_LIMITER` | client address | 30 a minute, sign-in and refresh |
| `USER_LIMITER` | user id | 120 a minute, signed-in routes; per person so a classroom behind one school address is not one person |
| `ROOM_LIMITER` | client address | 300 a minute, every room route; a member polls about 30 times a minute, so this is a household |
| `ROOM_CREATE_LIMITER` | client address | 10 a minute, opening a room |
| `ROOM_JOIN_LIMITER` | client address | 20 a minute, joining; the floor under code guessing |
| `ROOM_MEMBER_LIMITER` | member id | 60 a minute, each member's own calls, so one device cannot use up a household's share |
| `PLAY_UPLOAD_LIMITER` | user id, or `seat:<class>:<seat>` | 30 a minute, take uploads |
| `PLAY_JOIN_LIMITER` | user id | 20 a minute, invite views and claims and class joins |
| `OPEN_READ_LIMITER` | client address | 60 a minute, an open invite's read and the finished listing, no account |
| `READ_IP_LIMITER` | client address | 3,000 a minute, every read room route, in place of `EVERY_IP_LIMITER` (a class of 40 polling once a second behind one school address) |
| `READ_JOIN_LIMITER` | client address | 60 a minute, joining a read room; a class's size, and the floor under code guessing |
| `READ_MEMBER_LIMITER` | member id | 120 a minute, each member's polls and messages, socket or HTTP |
| `READ_CREATE_LIMITER` | client address | 10 a minute, opening a read room |
| `SEAT_JOIN_LIMITER` | client address | 60 a minute, listing and claiming seats by class code; the floor under code guessing |
| `SEAT_LIMITER` | class and seat | 120 a minute, every call with a seat key |

Every five minutes (`*/5 * * * *`) the cron runs only the archive.org
uploader. The hourly one (`23 * * * *`) also deletes expired sessions, idle rooms, quiet
room members, rooms left with no member, idle polled read rooms, lapsed play claims, and expired
invites, and runs the retention sweep (classes past their end date or a year idle after notice,
accounts three years idle after notice). A revoked session is
kept until it would have expired, because it is what recognizes a replayed
refresh token.

CORS: a request whose `Origin` is not allowed is refused with `403`, not just
denied the header. `Origin: null` (a smart-TV web package, a sandboxed page) is
served on `GET /v1/health` and `GET /v1/plays/finished[/:id]` only: public,
read-only, nothing signed in. Every other route, and every preflight, refuses it.

### The free plan's budget (audit WK-03, WK-04): estimated, not measured

Cloudflare's free plan allows 100,000 Worker requests a day and, for Durable
Objects, 13,000 GB-s of duration a day. Numbers below are arithmetic from those
limits and the code's constants, not a reading from the dashboard.

| Cost | Where | Estimate |
|---|---|---|
| A held long poll keeps its object awake for the whole wait | `read-rooms.js` `LONG_POLL_MS` 20 s, `take-relay.js` `PICKUP_WAIT_MS` 25 s | about 0.125 GB x 3,600 s = 450 GB-s per object-hour, so roughly 29 object-hours a day across all rooms before duration errors |
| Listen Together polls D1 through the Worker | `js/together-core.js`: every 2 s, every 10 s after a quiet minute | 360 to 1,800 requests an hour per listener, against 100,000 a day for everything (sign-in, sync, plays, 288 cron runs) |
| A class period | one `ReadRoom` plus one `TakeRelay` | counted twice in the first row |
| CPU, free plan | 10 ms per request; `createProduction` parses up to 6,000 lines, `recordFor` re-reads the cast sheet, `exportClass` loops productions | measured offline for the script store and the cast sheet (the CPU table under Own scripts: 0.4 to 2.5 ms on one core, about 6 ms at three times that); not measured for `exportClass` or the D1 side of a record read: workerd in the test pool has no CPU cap |

The number that moves the owner to the paid plan ($5 a month): a school day with
more than about 25 classes reading at once, or any day the dashboard shows
Worker requests past 60,000. What to measure first: the dashboard's request and
Durable Object duration counters for one real class day, then this table is
replaced by the reading. Read rooms use sockets with hibernation by default;
long polls are the fallback.

**The readings that settle WK-03 and WK-04** (one dashboard visit, owner or main session; nothing here can be
measured from the code): after the first real class day, in Cloudflare > Workers & Pages > `eardrama-api` >
Metrics, set the range to that day and write down (1) requests that day, and the peak hour's requests; (2) the
status-code split, with the count of `1102` (CPU limit) and `1015`/`429` answers; (3) CPU time per request, p50 and
p99, then the same filtered to the routes `/v1/plays/classes/:id/export`, `/v1/plays/productions` (POST) and
`/v1/plays/productions/:id` (GET); (4) under Durable Objects > `ReadRoom` and `TakeRelay`, duration in GB-s for the
day, requests, and the largest number of objects live at once; (5) D1 > `eardrama` rows read and written that day.
Replace the first and last rows of the table with those numbers, and move to the paid plan when (1) passes 60,000, (3)'s
p99 passes 8 ms, or (4)'s duration passes 8,000 GB-s.

### Guessing a code (audit WK-12)

A room code, a Listen Together code and a class code are 6 characters of 32 (30 bits), so the join limiters (20 to 60 a
minute per address) are not enough on their own: 86,400 guesses a day from one address. `src/join-guard.js` counts each
address's **misses** (a join that names no room or class) per kind of code (`read`, `room`, `class`) in a fixed
ten-minute window, in D1 (`join_guesses`, migration 0017; the key is a SHA-256 of kind and address, never the address).
At 30 misses the address's every join of that kind answers `429 join_locked` with the seconds left as `detail`, a hit
included, so a locked address learns nothing; the window ends and it is forgiven. A hit is never a miss, so a class of
30 behind one school address does not lock itself out unless 30 codes are mistyped inside ten minutes. The hourly sweep
deletes finished windows. The class code's three no-account doors (`seat/list`, `seat/claim`, `seat/join`) and the
account door (`classes/join`) share one count. A class's PIN door keeps its own per-class lockout (`pin_window_fails`).
Clients treat `429` as "try again soon"; none shows `join_locked` by name.

### What deletes what (audit WK-16)

| Act | Route | What goes | What stays |
|---|---|---|---|
| Delete account | `DELETE /v1/account` | every row of the person, in one batch (a failure moves nothing); blocks naming them; reports about them become anonymous | a production with an archive job survives: its takes, parts and directorship move to `deleted-account` and credits are rewritten; a production with other members passes to the earliest joiner; one with no one else goes |
| Delete for everyone | `DELETE /v1/plays/productions/:id` (director only) | the production and all its rows, for every member; refused `409 submitted` once a job exists (then lines are withdrawn one at a time, P12) | nothing of it |
| Leave | `POST /v1/plays/productions/:id/leave` (any member) | the member's takes, parts, invites, consent and place in the cast; the play and everyone else's work stay; the director leaving hands the production to the member who joined first | the play; refused `409 only_member` for a director with no one else (delete it instead), `409 submitted` once a job exists (withdraw lines, P12), `409 class_production` (a class's play is its teacher's) |

| Neither | | | a published archive.org file already copied: the consent text says so |

### Age and publishing (audit WK-13)

The 13-and-over answer for an individual's publishing is the client's alone: the
consent route takes a version string and no age, by design (no age data is
stored, Decision 099). Class productions are enforced here (`under_13_never_published`).
The privacy page's "they say their birth year" is a promise the client keeps.

## Tests

```sh
cd worker
npm ci
npm test                 # in workerd with a local D1, local Durable Objects, and a fake archive.org
node tools/castable-manifest.mjs             # after every rebuild of the BUNDLED scripts; the library's rows build with the site
node tools/castable-manifest.mjs --check DIR # a published library's rows against its scripts
```

The suite mints its own RSA keys and serves them in place of Apple's and
Google's key sets, so it needs no network and no real client id. It covers
forged, altered, expired, wrong-audience, wrong-issuer, `alg: none`, HS256
confusion, unknown-key, and wrong-nonce tokens; refresh rotation and replay;
last write wins, tombstones, clock clamping, `since`; the merge; deletion
leaving no row in any table; CORS; rate limits; and the sweep. For rooms:
create and join, a guest refused a state write, guests receiving the host's
copy, handoff when the host leaves or goes quiet, the last one out ending the
room, the size limit, idle expiry, the sweep, code randomness and
normalization, every room rate limit, the drift and clock rules, and that the
protocol file stays pure. What may be made and published (`test/castable.test.js`, R4-0,
over a fixture library, never the live one): a production, class production and read room
of a library play; the bundle's revision and the library's, each with its own cast only;
every way the library can fail, with nothing made; ids and revisions that never reach the
URL; one request a revision and none after creation; a play that leaves the library; and
each refusal of a script that is not publishable, with a job queued, part sent, or
published. For shared plays: the manifest matching the
catalog's castable file, and a production refused for an unknown script, an
old revision, or a cast sheet that is not the script's; the record's
production.json fields and its merge of every member's takes; members-only
reads; invites hashed, revoked, expiring, director-only, and blocked either
way; the relay order, a second member claiming while the first holds a part,
a part taken with every line in, the seven-day lapse and its sweep, done
(twice), silent, reopen, and put down by the holder, the director and nobody
else; the take that fills a part's last line marking it done, its holder
sending and choosing afterwards; the golden cases of
`catalog/tests/golden/part_states.json` through `plays-relay.js` (Decision
098; the web, Swift and Kotlin run the same file); the 1.2.9 replay (the
shipped clients' calls in their order, every answer 2xx); two members' takes
passing through at once; takes refused for a
non-holder, another part's line, missing or stale consent, bleed, length,
size, a lying header, stereo, an unknown format, a reused id, and the eleventh
take of a line; the chosen take; reports and blocks hiding takes; the name
filter and its controls; publishing queued, the request making no network call; under-13
classes refused until a school consent exists, and that refused until the
policy is set; the rate limits; deletion's director handoff. Takes passing
through: a member's take reaching the waiting director byte for byte, refused
at once with nobody receiving, a cut body never delivered, a reused id refused
before any audio is read, the director's own take recorded and not relayed.
Seats and classes (`test/seats.test.js`): a pasted roster, the seat limit, a
seat key once and hashed, Move here, Release, class productions seen only by
their class, assignments and scene ranges, seats' takes passing through with
claims bypassed, one take in flight per seat, the under-13 refusal, review
notes shown to their seat alone, progress counts, the teacher's 13-and-over
publish under their own name with no seat's label on the item, limits by seat,
seat keys in class read rooms on both transports, and that no route, table, or
binding stores take audio. The uploader (`test/archive.test.js`) runs against
a fake archive.org that keeps every request: both keys or nothing; the cron
laying the item out with no request; one item with its metadata from data; one
file per line from the device, streamed whole, in script order, derived once;
check_limit before the first file; only the chosen take, from its director or
performer; a 503 SlowDown answered to the device with no line sent twice; a
refusal failing nothing; the cron's request budget, backoff, and giving up on
removals; the keys absent from every log, stored reason, and response; and
P12's replace, replace in another format, who may replace or remove, held
reports, the credits rewrite, a 404 on delete, and the job passing with the
production when the director's account goes. Retention (`test/retention.test.js`, Decision 084): Delete class and
Delete production by their owner only, a submitted production kept whole but for who recorded
what, the end date's default, limits and day-after rule, the idle notice and its clearing, idle
accounts and the `deleted-account` row, the cron, the class export's contents, the operator
route's token and finds, the 13+ confirmations, and the required school reference. Own scripts
(`test/own-scripts.test.js`, R4-4): made, sent once and whole, each reader and each refusal on both room transports,
the caps, reports, the owner's removal by both tools, every deletion path with the total checked after each, and that
none publishes even with a forged row. The scripts come from the castable file by their data,
never by name.
`.github/workflows/worker-test.yml` runs `npm test` on any change under
`worker/` or to the bundled scripts. It has no Cloudflare credential and no deploy step.

Scenes (`test/scene-range.test.js`): the slice kept, the cast hash over the whole cast, a part done on its range lines
only, each `bad_range` case, own scripts refused, the composed title and the heading filter, an older production's
responses without `range`, and a room's range from the request or the production, `range_mismatch`, and the snapshot
on both transports.

## Needs Ben

Each of these is the owner's, in this order. The repository cannot show which are done.

1. **Cloudflare account**: use the account Archive Watch's Worker runs on, or
   a new one. `cd worker && npx wrangler login`.
2. **Create the database**: `npx wrangler d1 create eardrama`, then put the
   printed `database_id` in `worker/wrangler.toml` (an id is not a secret).
3. **Apply the schema**: `npx wrangler d1 migrations apply eardrama --remote`
   (the migrations: accounts, rooms, plays, the archive.org uploader,
   take-downs, read rooms, seats with pass-through takes, and retention:
   `0010_retention.sql`, which gives every existing class the end date of the
   school year it was made in and every existing account `seen_at` of the day
   it is applied).
4. **Sign in with Apple**: in the Apple Developer account, enable Sign in with
   Apple on `app.eardrama`; create a Services ID for the web and Android, with
   `eardrama.org` as its domain and return URL. Put the Services ID in
   `APPLE_AUDIENCES` beside `app.eardrama`. Then remake the provisioning
   profiles and uncomment `CODE_SIGN_ENTITLEMENTS` in `project.yml` (the
   entitlement stays off until then: a signed build naming it fails).
5. **Apple revocation key** (for deletion): create a Sign in with Apple key;
   put the Team ID and Key ID in `APPLE_TEAM_ID` / `APPLE_KEY_ID`, then
   `npx wrangler secret put APPLE_PRIVATE_KEY` and paste the `.p8` contents.
   Keep the `.p8` out of the repository.
6. **Google**: in Google Cloud, create OAuth client ids (Web for eardrama.org
   with `localhost` for development; iOS for `app.eardrama`; Android with the
   Play signing SHA-1). Put the web and iOS ids in `GOOGLE_AUDIENCES`. Android
   asks Credential Manager for a token addressed to the web id, so the Android
   id itself does not go in the list. Archive Watch's
   `docs/google-oauth-setup.md` walks the console.
7. **Session secret**: `openssl rand -base64 48 | npx wrangler secret put SESSION_SECRET`.
8. **Deploy**: `npx wrangler deploy`, then attach a route or custom domain
   (for example `api.eardrama.org`) and smoke-test `GET /v1/health` against
   that host, not a test base URL (zero-cost-hosted-backend: know which host
   the Worker answers on).
9. **Privacy policy** (published 2026-11-21 on approval, `privacy/` and
   `schools/`; its words follow this list): the page must say what is stored: a provider and its
   opaque id, listening positions, the queue, follows, the device name the app
   sends, and nothing else; deleted at once on request. Listen Together rooms
   store what an episode is doing and an anonymous member key's hash, no
   account or address, deleted when the room ends or after six idle hours.
   Shared plays store each take's fields (never its audio, which passes
   through to the director's device), the display name a person chooses,
   their consent, reports and blocks they make, class membership, and a
   class's seat names, casting and the teacher's review notes; all deleted
   with the account (a class's with its teacher's).
10. **Shared plays (M8)**, each listed with its default in
    `docs/PLAYS-DESIGN.md` §11.6 (R2 is no longer a question: Decision 082);
    approve the CC0 consent words and give them a new `CONSENT_VERSION`; replace
    the seed deny list in `plays-names.js` with a vetted one; decide how
    reports reach you and how fast they are answered (guideline 1.2); set
    `SCHOOL_CONSENT_POLICY` to the published policy's version (`privacy-2026-12-17`,
    printed at the top of `privacy/`) in `wrangler.toml` `[vars]`; (the school-request
    route needs no key: `operator.yml`, "A school asks"); and
    put the Ear Drama archive.org keys in with
    `npx wrangler secret put IA_S3_ACCESS_KEY` and `... IA_S3_SECRET_KEY`,
    apply `0004_archive_uploader.sql`, and deploy; the first publish then
    makes the item.
