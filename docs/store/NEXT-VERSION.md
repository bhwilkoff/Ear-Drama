# Next store version: the paperwork, matched to the app (B23, refreshed for 1.2.x)

**Status: DRAFT for the next App Store submission of iOS, iPadOS and macOS, refreshed 2026-11-29 from main at
e2206390 (`AppVersion.xcconfig`: 1.2.4, build 186).** It replaces the draft of 2026-11-24 (main at 1eb78578,
1.0.170). Nothing here was set in App Store Connect or Play Console, nothing was submitted, and no build was made.
The words are drafts: the owner approves store words (Decision 060) and the privacy and policy wording is the
owner's (Decisions 084, 088). A line marked *not verified* is a thing this pass could not read or measure; it is
named so it is not mistaken for a finding. Proof is `file:line` in this tree unless it says otherwise.

The two companions written the same day:

- `docs/store/APP-REVIEW-NOTES-1.2.md`: the Notes-field text (3,915 characters), with a proof for every claim.
- `docs/store/APP-REVIEW-RECORDING-1.2.md`: the shot list for the new screen recording, and the tour's changes.

**What was read live (2026-11-29, read-only, no contact details or secret values copied):**

| Item | State |
|---|---|
| `tools/with_asc.sh python3 tools/asc_release.py status` | repo 1.2.4 (186). tvOS live 1.0.137, build 186 VALID. **iOS 1.0.137 is IN_REVIEW** (it had waited since 2026-11-16); macOS 1.0.137 is still WAITING_FOR_REVIEW. Both were submitted with build 138. The status does not print whether build 186 is VALID for iOS and macOS; the App Store build runs of 2026-11-29 succeeded (`gh run list --workflow appstore-build-x27.yml`), *per platform not verified*. |
| Apple code in build 186 | build 186 was cut at 5bac6178 ("Version 1.2.4 (186)"); `git diff --stat 5bac6178..HEAD -- apple project.yml` is empty, so main's Apple code is build 186's. Radio mode (Decision 094, R7) has reached only the web so far. |
| Worker secrets (`npx wrangler secret list`, names only) | `IA_S3_ACCESS_KEY`, `IA_S3_SECRET_KEY`, `SESSION_SECRET`. So Publish is open (`worker/src/plays-archive.js:58`, `worker/src/plays.js:988`). **No `APPLE_PRIVATE_KEY`**, and `APPLE_TEAM_ID` and `APPLE_KEY_ID` are empty (`worker/wrangler.toml:21-24`): see section 8 item 1. `SCHOOL_CONSENT_POLICY` is neither a secret nor in `[vars]` (`worker/wrangler.toml:9-24`). |
| Reports workflow | `reports.yml` ran green on its schedule at 2026-11-28 07:29, 14:52 and 20:13, and 2026-11-29 05:31 and 13:51 Mountain: about every 8 hours, not the hourly cron (`.github/workflows/reports.yml:12`). GitHub runs schedules late; the email still comes. |
| Catalog | `https://eardrama.org/data/manifest.json` (generated 2026-11-29 18:28 UTC): 73,630 episodes, 4,841 series. Play library: 1,194 plays (BACKLOG-LOOP, 2026-11-25 00:15; *not re-read live*). |
| App Privacy label | **not readable by API** (`tools/asc_listing.py:2-3`); the 2026-11-24 pass found `appDataUsages` answers 404, *not re-tried*. The owner sets it in the Connect web page. |
| Age rating, review details, listing | *not re-read*. The 2026-11-24 reads are kept in section 3. |

---

## 0. When and how 1.2.4 is submitted (what the tools allow)

The plan (owner): if iOS and macOS 1.0.137 are approved, or nothing moves by 2026-12-02, submit the current build.
iOS has moved to IN_REVIEW today, so case A may come first.

| Case | What the tools do | What it needs |
|---|---|---|
| **A. 1.0.137 approved** | It goes live by itself (`AFTER_APPROVAL`, `docs/APPLE-SUBMISSION-CLI.md:140-145`). Then `asc_release.py ship` creates a new version, attaches the build, sets What's New and submits (`tools/asc_release.py:254-290,416-449`). A second version is not a first version, so What's New is set (`:310-316`; drafts in section 7). | the approved notes in `APP-REVIEW-NOTES.md`, the age rating and the App Privacy label (sections 2, 3), the recording attached |
| **B. Still waiting on 2026-12-02** | `ship` skips a version in flight and warns "cancel it first" (`tools/asc_release.py:100,274-278,451-457`); no tool in `tools/` cancels a review submission. **Someone must remove 1.0.137 from review in Connect** (an App Store Connect change: the owner's go-ahead). It then reads `DEVELOPER_REJECTED`, which is editable (`:96-97`); `ship` renames it 1.0.137 to 1.2.4 (`:261-270`), attaches build 186 and submits. It is still the app's first iOS and macOS version, so Connect takes no What's New (`:312`). | the same, plus the cancel |
| **C. 1.0.137 rejected** | `REJECTED` is editable (`:96-97`): as B without the cancel. Read the rejection first. | the same |

In every case, before `ship --submit`: (1) the owner approves `APP-REVIEW-NOTES-1.2.md`, and its fenced text
replaces `APP-REVIEW-NOTES.md`, which `tools/asc_listing.py:57,123` writes into App Review Information;
(2) `asc_listing.py` also writes the age rating (`:63-75,106`), so change `AGE` first (section 3);
(3) the owner sets the App Privacy label by hand (section 2); (4) the recording is attached with
`tools/asc_review_attachment.py --platform IOS` (and `MAC_OS`), which needs an editable version
(`tools/asc_review_attachment.py:30`). The build itself is dispatch-only (`appstore-build-x27.yml`; memory
"App Store build is dispatch-only").

---

## 1. What leaves the device, by feature

Who: **A** = a signed-in adult or teen, **T** = a teacher (signed in), **S** = a student seat (no account),
**R** = a reader in a room (no account).

| Feature (who) | What leaves the device | Where it goes | How long it stays | Proof |
|---|---|---|---|---|
| **Sign in and sync** (A, T; Decision 057) | the provider's opaque account number, never the email, name or tokens; a device name; history, queue and follows while signed in | Cloudflare Worker, D1 | until the account is deleted, or 3 idle years after a notice; a refresh session lasts 60 days | `worker/src/auth.js:11-12,32,148`; `worker/src/sync.js:49,93,103,131`; `worker/src/account.js:25-45`; `worker/src/plays-retention.js:33` |
| **Classes and seats** (T, S; Decisions 082, 084) | the class name, its code, the Under 13 flag, an end date; **names the teacher types** (40 characters, filtered); casting; Approve or Again and **an optional note of up to 500 characters shown to that student alone**; for an under-13 class the school's authorization reference. Never a birth date, email or photo | Worker, D1 | Delete class; the day after the end date (at most 400 days ahead); 12 months idle after a notice; a school's request. A submitted production stays, without seats, notes or casting | `worker/src/plays.js:869-873` (class made), `:908-921` (reference); `worker/src/plays-seats.js:34,120-140,206,320,367`; `worker/src/plays-retention.js:17,32,36,93-119` |
| **Read rooms** (anyone; Decision 082) | the place in a script, the cast sheet, a random member id and a hashed key, a role and the part held; an adult reader's **typed name** (filtered); a TV's pairing | a Durable Object per room, D1 polling as fallback | deleted when the room ends or 6 idle hours pass; 40 members at most | `worker/src/read-rooms.js:138,213,490,655,684,1041`; `worker/src/read-protocol.js:33,43` |
| **Removing a reader** (room leader; PLAYS-DESIGN §12.13) | a remove message; joining locks in the same message | the room | with the room | `worker/src/read-protocol.js:471-481,544`; `apple/Shared/ReadRoomReader.swift:301-335` |
| **Relay of takes** (S, R, A, T) | **the audio of a take**, from the recording device to the director's or teacher's device; the take's fields (line, part, length, rate; no audio) | through the Worker's memory; the fields in D1 | the audio is never written (no R2, D1, KV or Durable Object storage); the fields follow the production or class. A seat key is kept in the Keychain only when a student records at home; in a room, in memory for the app run | `worker/src/take-relay.js:1-19`; `worker/src/plays.js:486-552`; `apple/Core/Plays/ReadSession.swift:8`; `apple/Core/Plays/RelayAcrossTime.swift:194-207` |
| **Shared productions and Publish** (A, T; Decisions 059, 072, 073, 082, 084) | a hash of an invite token, a display name (may be empty, filtered), parts, the CC0 consent record. **Publish** sends the chosen takes to archive.org as one public item under CC0, credited by the names people chose (a class: its teacher's name) | D1; archive.org (`opensource_audio`) | the item stays on archive.org; a line can be removed one by one. **13 and over only; never an under-13 class; a class needs the teacher's two confirmations; a reported take holds the publish** | `worker/src/plays.js:107,173,386,724-739,748,760-771`; `worker/src/plays-archive.js:42,89-95` |
| **Shared own scripts** (A, T; Decision 088.4) **new since the last draft** | **the text of a script a person added**, sent once when they share the production (at most 400,000 bytes; 20 per account) | D1 (`play_scripts.body`) | with its production or class, or the account that brought it; the owner can remove it; a report hides it from the reporter. Never published | `worker/migrations/0013_own_scripts.sql:1-15`; `worker/src/plays-own.js:1-41,81`; `worker/src/account.js:34` |
| **Add a Script, unshared** (Apple since 1.1.0, web, Android) | nothing; the text stays on the device | device | until deleted | `apple/Shared/RecordScreen.swift:70-73`; PARITY row "Add a script" |
| **Reports and blocks** | the report (target, reason, an optional note of 500 characters) and blocks | D1; the count alone reaches a GitHub issue | until the account that made them goes | `worker/src/plays.js:795-837`; `.github/workflows/reports.yml:4-6`; `privacy/index.html:143` |
| **The age question** (Decision 084) | nothing: a birth year is asked and only "under 13 or not" is kept, on the device | `UserDefaults` | until cleared | `apple/Core/Plays/AgeGate.swift:3-19`; `apple/Shared/ClassPrivacyViews.swift:167-198` |
| **Class export** (T) | a file the Worker hands the teacher (labels, casting, progress, take fields, notes; no audio) | the teacher's device | the teacher's file | `apple/Shared/ClassPrivacyViews.swift:77`; Decision 084 "How to apply" |
| **Kokoro voices** (Decisions 078, 086, 090) | a request for model files, on a person's tap | GitHub Releases | on the device until Delete | `apple/Core/Plays/KokoroModelStore.swift:26` |
| **Period radios** (Decision 093) **new** | nothing; the choice is on the device, never synced; nothing added to the audio | `UserDefaults` | until changed | `apple/Core/Radios/RadioPrefs.swift:5`; `apple/Shared/RadioView.swift:69-86` |
| **Sound board** (Decision 091) | nothing of the person's own sounds: they never sync or publish | device | until deleted | Decision 091 "How to apply" |
| **CarPlay** | nothing: no `carplay-audio` entitlement, so no car scene connects | none | none | `apple/Resources/EarDrama.entitlements` (keys: associated domains, Sign in with Apple, group session); `apple/iOS/CarPlay_iOS.swift:21` |

What the Worker sees and does not keep: the requester's address, counted for a minute by Cloudflare's rate limits
(`worker/wrangler.toml:39-43`). The apps' other contacts are archive.org, GitHub, eardrama.org, and Wikimedia,
the Library of Congress and the Smithsonian for pictures (`privacy/index.html:117-122`). Whether Cloudflare keeps
Worker logs is a dashboard setting, *not verified* (`wrangler.toml` has no `[observability]` block).

---

## 2. Apple App Privacy label: what is on record against what 1.2.x needs

**The owner sets these by hand** on the App Privacy page in Connect; no API reads or writes them
(`tools/asc_listing.py:2-3`). One label covers iOS, iPadOS, macOS and tvOS, so each row takes the widest
platform. "Current recorded intent" is the last written answer, `docs/store/LISTING-DRAFT.md:140-148`
("Privacy answers", 2026-10-23); what the Connect page says today is *not verified* and must be read there first.

Apple's rule used here: data is "collected" when it leaves the device and is kept longer than needed to serve the
request in real time. **Tracking: No** for every row: no ads, no analytics or crash SDK, no data broker
(`apple/Resources/PrivacyInfo.xcprivacy:25-28`, `NSPrivacyTracking` false, no tracking domains). Every collected
row below is **Linked to the user: Yes**, **Purpose: App Functionality** only.

| Apple data type | Current recorded intent | What 1.2.x needs | Proof |
|---|---|---|---|
| Contact Info > **Name** | not collected | **Collected.** Display names for a production, an adult reader's name in a room, a publish credit name, and **the first names or labels a teacher types for students** | `worker/src/plays.js:107,173,730-734`; `worker/src/plays-seats.js:133`; `worker/src/read-rooms.js:138,276` |
| Contact Info > Email, Phone, Physical Address, Other | not collected | **Not collected.** The email in an Apple or Google token is written nowhere | `worker/src/auth.js:11-12` |
| Identifiers > **User ID** | collected, linked, for sync | **Collected** (unchanged): our account id and the provider's opaque number | `worker/src/auth.js:148`; `worker/src/account.js:25-45` |
| Identifiers > Device ID | not collected | **Not collected.** A device name for ordering sync, never an identifier | `worker/src/sync.js:6,49` |
| User Content > **Audio Data** | "audio stays on the device in phase 1; nothing is uploaded" | **Collected.** A published recording is kept on archive.org with credits; a shared or class take passes through the Worker (in memory, not kept), and its fields stay | `worker/src/take-relay.js:1-19`; `worker/src/plays-archive.js:89-95`; `worker/src/plays.js:486-552` |
| User Content > **Emails or Text Messages** | not collected | **Owner's call; conservative answer Collected.** A teacher's note (500 characters) is text from one user to one other; Apple's description of this row includes "the contents of the email or message". The privacy manifest folds it into Other User Content today; choosing Collected here means adding `NSPrivacyCollectedDataTypeEmailsOrTextMessages` to `PrivacyInfo.xcprivacy` in the next build | `worker/src/plays-seats.js:34,206` |
| User Content > **Other User Content** | not collected | **Collected.** Cast sheets and part claims, class names, Approve or Again marks, report notes, and **the text of a shared own script** | `worker/migrations/0013_own_scripts.sql:7-15`; `worker/src/plays-seats.js:206-223`; `worker/src/plays.js:795-824` |
| User Content > Photos or Videos, Gameplay Content, Customer Support | not collected | **Not collected** | no route takes them (`worker/src/`) |
| Usage Data > **Product Interaction** | collected, linked, for sync | **Collected, signed in only** (unchanged): where you stopped, the queue, followed shows | `worker/src/sync.js:93,103,131` |
| Usage Data > Advertising Data, Other Usage Data | not collected | **Not collected** | no analytics in the app (`PrivacyInfo.xcprivacy:25-28`) |
| Diagnostics (crash, performance, other) | not collected | **Not collected.** No crash or analytics SDK | same |
| Search History, Browsing History | not collected | **Not collected.** Search reads static files from eardrama.org and keeps nothing on a server | `apple/Core/Plays/PlaySearch.swift`; manifest `search` block |
| Location, Contacts, Health and Fitness, Financial Info, Purchases, Sensitive Info, Body | not collected | **Not collected.** The birth year never leaves the device; no location string in `project.yml` | `apple/Core/Plays/AgeGate.swift:3`; no StoreKit import in `apple/` |
| Tracking | No | **No** | `PrivacyInfo.xcprivacy:25-28` |

So the label's summary changes from "Data Linked to You: User ID, Product Interaction" (the recorded intent) to
**Name, User ID, Audio Data, Other User Content, Product Interaction**, plus Emails or Text Messages if the
owner chooses it. No row is "Data Used to Track You".

The privacy manifest already matches the five (`apple/Resources/PrivacyInfo.xcprivacy:29-88`: Name, User ID,
Audio Data, Other User Content, Product Interaction, each linked, not tracking, App Functionality), and
`tools/test_built_info_plist.py` holds it. `LISTING-DRAFT.md:140-148` should be rewritten to this table once the
owner has set the page, so the two do not disagree.

Judgement calls the owner should see: (a) request addresses reach archive.org, GitHub and Cloudflare as they
reach any host; the label does not list them, and the privacy page names each company
(`privacy/index.html:117-122`); (b) the Kokoro download is a request to GitHub, which the page describes only as
"requests for the website and catalog files" (`privacy/index.html:120`); one phrase makes it exact (owner's
wording); (c) children: the label has no field for them. The under-13 route is a school-authorized class
(Decision 084; FTC COPPA FAQ N.3), with no account, email or birth date for the child.

---

## 3. Apple age rating declaration

`tools/asc_listing.py:63-75` (`AGE`) is the source `asc_listing.py` writes (`:106`). Still as 2026-11-24 found
it, with one change still not made:

| Question (field) | In `AGE` today | 1.2.x | Proof |
|---|---|---|---|
| **Messaging and chat** (`messagingAndChat`) | **false** (`asc_listing.py:73`) | **true.** Users send voice takes and typed text through the app: a teacher's note to a student, takes to a director or teacher, names in a room. Not open chat, but a no is hard to defend | `worker/src/plays-seats.js:206`; `worker/src/take-relay.js:1-6`; `worker/src/read-rooms.js:138` |
| User-generated content | true | **true** (keep): takes, names, notes, published recordings, shared scripts | `worker/src/plays-own.js:1-23` |
| Social media | false | **false**: no feeds, follows of people or public profiles | n/a |
| Age assurance | false | **false**: a neutral birth-year question, nothing verified. Read Connect's help text for this field when answering (*not verified*) | `apple/Core/Plays/AgeGate.swift:3` |
| Unrestricted web access | false | **false** | `apple/Shared/SourcePages.swift` |
| Advertising, parental controls, shared location, loot boxes, gambling, contests | false / NONE | **unchanged** | n/a |
| Guns or other weapons | NONE | **arguable INFREQUENT** (westerns and crime drama; realistic violence is already infrequent). Owner's call | `manifest.json` genres `western`, `mystery` |
| Realistic violence, horror, mature themes, alcohol | `INFREQUENT_OR_MILD` | **keep** | `asc_listing.py:64-70` |
| Profanity or crude humor | NONE | NONE is true of what was read; INFREQUENT is the conservative answer for third-party uploads. Owner's call | Decision 055 |
| Sexual content, medical, gambling | NONE / false | **unchanged** | n/a |
| Kids age band | not set | **not set**: the app is not in the Kids category (primary ENTERTAINMENT, `asc_listing.py:104`) | n/a |

The 2026-11-24 read found the submitted version used the newer scale (`INFREQUENT`) while `AGE` says
`INFREQUENT_OR_MILD`; whether Connect accepts both on save was *not verified*. After saving, read the rating
Connect computes: messaging may raise it (*not verified*).

---

## 4. Google Play (unchanged from 2026-11-24 except the proofs)

*Not re-read in the Console, and Play's Families text was not re-read.* The Android facts still hold:
permissions `INTERNET`, `ACCESS_NETWORK_STATE`, `WAKE_LOCK`, `FOREGROUND_SERVICE`,
`FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `RECORD_AUDIO` (`android/app/src/main/AndroidManifest.xml:5-11`);
`allowBackup` false (`:24`); a media browser service and `automotive_app_desc` (`:113,131`); no Firebase,
Crashlytics, analytics or ad SDK in `android/app/build.gradle.kts`; `versionCode` 30 (`:123`).

- **Data safety:** the same rows as section 2: Name, User IDs, Voice or sound recordings, Other in-app messages
  (the teacher's note), App interactions (signed in), Other user-generated content (now including shared script
  text). Encrypted in transit: yes. Deletion: in the app and at `https://eardrama.org/delete-account/`.
  Not sold. No independent security review.
- **Target audience: 13 and over.** The conflict stands: Android has the class's Under 13 switch too (PARITY
  "Teacher classes"). If the Console's wording makes under-13 use count as a child-directed audience, the
  Families policy applies. Decide before the next Play production release; *whether Play accepts the
  school-authorization route is not verified*.
- **Content rating (IARC):** users interact and share audio and text; no location, purchases or ads.
- **Android Auto:** a car-capable release waits on Google's car review (PARITY row "Android Auto").
- Memory "Android: no new Play version until the one in review is approved" still governs any Play upload.

---

## 5. Review notes

- **iOS, iPadOS, macOS:** `docs/store/APP-REVIEW-NOTES-1.2.md` (3,915 characters, limit 4,000), replacing
  the draft that stood here on 2026-11-24. It answers the six 2.1 items (recording, purpose and audience, how to
  use, external services, regions, third-party material), says how a reviewer reaches classes, seats, read rooms
  and publishing, and covers user content (1.2) and children (1.3, 5.1.1, 5.1.4). The 2026-11-24 draft's held
  sentence about reports is now true (088.6 built and seen to email the owner, BACKLOG-LOOP 2026-11-24 18:20)
  and is in the new text.
- **tvOS:** not part of this submission (tvOS 1.0.137 is live). When tvOS ships 1.2.x, the 2026-11-24 tvOS text
  still describes the TV (the shared screen of a read room, Library, Show a Reading, background audio); add the
  period radio (Decision 093: on a TV it is not the default and draws at ten-foot size) and Search as one page.
  The text is in git history (`git show 1eb78578:docs/store/NEXT-VERSION.md`, section 5.1). *Not re-run on the
  Apple TV.*

## 6. The recording

`docs/store/APP-REVIEW-RECORDING-1.2.md`. Three touches need the owner: "Enable UI Automation" at the start of
the run, Apple's sign-in sheet, and Apple's re-authorization in Delete Account. Everything else is XCUITest and a
second client the agent drives. The tour needs twelve changes first, listed there (the capture still uses Device
Hub, a reset door erases productions, and `todays-play` no longer exists).

---

## 7. What's New drafts

Only for case A (section 0): on the app's first iOS or macOS version Connect takes none
(`tools/asc_release.py:312`). Plain, concrete, nothing a platform lacks (`LISTING-DRAFT.md` rules).

**iOS, iPadOS, macOS** (limit 4,000):

> Search and Browse are one Search tab: type to find a show, or use the filters with the field empty.
>
> Classes. A teacher makes a class, types students' first names, chooses who reads which part, and starts a reading. Students pick their name with the class code. They need no account and no email.
>
> Read a play together. Everyone in a room sees the same line, on iPhone, iPad, Mac, Android and the web. Do a table read, rehearse with your lines hidden, or record, each person on their own device.
>
> Record your part at home and send it to your teacher or director when both apps are open. A take passes through our server and is not stored there.
>
> Add your own script: paste it or open a text file, and Ear Drama proposes the parts. Share it with the people in your production.
>
> Publish a finished play to the Internet Archive, with everyone's agreement, under the names they chose.
>
> Period radios on Now Playing: turn one on, and the radio matches the year the show aired. Off by default.
>
> For teachers: delete a class, change its end date, and export it. A class marked under 13 never publishes.

Each line's proof: Search `apple/iOS/ContentView_iOS.swift:20`; classes `apple/Shared/SharedPlaysViews.swift:556-597`,
`apple/Shared/ReadViews.swift:327-343`; rooms `apple/Shared/ReadViews.swift:222-246`, modes
`apple/Shared/ReadRoomReader.swift:178-181`; relay `apple/Core/Plays/RelayAcrossTime.swift`,
`worker/src/take-relay.js:1-6`; own scripts `apple/Shared/RecordScreen.swift:70-73`,
`apple/Shared/OwnShareViews.swift:59`; publish `apple/Shared/SharedPlaysViews.swift:119-135`; radios
`apple/Shared/RadioView.swift:69-86`; class controls `apple/Shared/ClassPrivacyViews.swift:66-85`,
`worker/src/plays.js:724`.

**tvOS** (when it ships): the 2026-11-24 line, plus "Search is one page, with the filters under the field. A
period radio can stand in for Now Playing's picture; off by default."

---

## 8. What must change before submitting, ranked

1. **Sign in with Apple tokens are never revoked when an account is deleted.** The app sends a fresh
   authorization code (`apple/Shared/AccountScreen.swift:100-109`) and the Worker would trade it and revoke
   (`worker/src/account.js:12-16,84-86`), but `revokeApple` returns null unless `APPLE_TEAM_ID`, `APPLE_KEY_ID`
   and the secret `APPLE_PRIVATE_KEY` are all set (`worker/src/account.js:111`), and none is
   (`worker/wrangler.toml:21-24`; `wrangler secret list`). Apple asks apps with Sign in with Apple to revoke
   tokens on account deletion (5.1.1(v)). The rows are deleted either way. **Owner step, no build:** make a Sign
   in with Apple key in the developer portal, set the two vars and the secret, redeploy, and see
   `apple_token_revoked: true` on a test deletion. Until then the notes say nothing about revocation.
2. **The App Privacy label** to section 2, by hand. The recorded intent says audio stays on the device.
3. **Age rating:** `messagingAndChat` to true in `tools/asc_listing.py:73`, run `asc_listing.py` once the
   version is editable, then read the computed rating; decide guns and profanity.
4. **Notes and recording:** approve `APP-REVIEW-NOTES-1.2.md` and copy its text into `APP-REVIEW-NOTES.md`;
   make the tour changes and record (`APP-REVIEW-RECORDING-1.2.md`). The 1.0.137 notes say "Recordings stay on
   the device" and that signing in "only syncs listening"; both are false of 1.2.4.
5. **Remove 1.0.137 from review** if case B applies (section 0). An App Store Connect change: the owner's
   go-ahead.
6. **`SCHOOL_CONSENT_POLICY` is unset** (BACKLOG-LOOP "Waiting on the owner"; not a secret, not in `[vars]`): no
   school approval can be recorded, so an under-13 class takes no student voice and shows "Not open yet."
   (`apple/Core/Plays/ReadCore.swift:373`). The notes are true either way; set it if the recording should show an
   approval recorded.
7. **Delete Account's confirmation understates what goes**: "Your synced history, queue, and follows are deleted
   from the server" (`apple/Shared/AccountScreen.swift:98`), while classes, productions, reports and shared
   scripts go too (`worker/src/account.js:25-45`). The privacy page says it fully (`privacy/index.html:61`).
   Owner's words; needs a build, so it is not a blocker for build 186.
8. **Privacy page:** the Kokoro phrase (`privacy/index.html:120`), owner's words. Still open from 2026-11-24.
9. **`LISTING-DRAFT.md` "Privacy answers"** (`:140-148`) still says nothing is uploaded; rewrite to section 2.

Done since 2026-11-24, kept so it is not re-done: reports reach the owner (088.6; `.github/workflows/reports.yml`;
a planted report emailed the owner, BACKLOG-LOOP 2026-11-24 18:20); the microphone string
(`project.yml:151`: "... until you share it with a director, a teacher or a room, or publish it."); the privacy
manifest (`apple/Resources/PrivacyInfo.xcprivacy:1-12,29-88`); Remove and leave in read rooms on Apple
(`apple/Shared/ReadRoomReader.swift:301-335`; BACKLOG-LOOP 2026-11-24 23:15). A room still has no Report, by
design (`docs/PLAYS-DESIGN.md` §12.13, line 2012).

---

## 9. Measured lengths (2026-11-29)

Counted with Python `len` over the stripped text: the iOS and macOS review notes in `APP-REVIEW-NOTES-1.2.md`
3,915 characters (3,950 counting each line break as two; limit 4,000); the iOS, iPadOS and macOS What's New in
section 7, 1,095 characters (limit 4,000). `python3 tools/test_us_english.py` passes with all three files in the
tree.

## 10. Not verified in this pass

- No flow was run on a device for this paper; every Apple claim is from reading build 186's code. PARITY marks
  the Apple class privacy controls "not seen on a device".
- What App Store Connect shows today for the App Privacy label, the age rating and review details (not re-read).
- Whether build 186 is VALID for iOS and macOS (the status printed it for tvOS only).
- Whether Cloudflare keeps Worker logs (a dashboard setting).
- The play library count today (1,194 is the 2026-11-25 figure).
- Play Console's forms and Play's acceptance of the school-authorization route.
- The rating Connect computes after `messagingAndChat` changes.
