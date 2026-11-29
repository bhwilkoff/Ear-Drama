# App Review notes for iOS, iPadOS and macOS 1.2.x

**DRAFT, not approved.** Written 2026-11-29 from main at e2206390 (`AppVersion.xcconfig`: 1.2.4, build 186).
Store words and privacy wording are the owner's to approve (Decisions 060, 084, 088); nothing here was set in
App Store Connect, submitted, or built.

**How it is used.** When the owner approves it, the text inside the fence below (and nothing else) replaces
the whole of `docs/store/APP-REVIEW-NOTES.md`: `tools/asc_listing.py:57` reads that file verbatim into App
Review Information and asserts it is at most 4,000 characters (`:61`). Until then `APP-REVIEW-NOTES.md` stays
the text submitted with 1.0.137, which is still in review.

**Length: 3,915 characters** (Python `len` of the stripped text; 3,950 if each line break counts as two
characters, as a browser form may count CRLF). All ASCII. Limit 4,000. Re-count after any edit:
`python3 -c "import re,sys; t=open(sys.argv[1]).read(); print(len(re.search(r'\`\`\`\n(.*?)\n\`\`\`', t, re.S).group(1).strip()))" docs/store/APP-REVIEW-NOTES-1.2.md`

**What it answers.** App Review's Guideline 2.1 message of November (`APP-REVIEW-RECORDING.md`, first
paragraph) asked for a screen recording; the 1.0.137 answer (`APP-REVIEW-NOTES.md`) set out the other five
items it was answered with: purpose and audience, how to use the main features, external services, regions,
and third-party material. Those six keep their names and order here (SCREEN RECORDING, then 1 to 5). Sections
6 to 8 are added for user-generated content (1.2) and children and privacy (1.3, 5.1.1, 5.1.4). Background
audio (2.5.4) is kept, because tvOS was asked about it in November (`APP-REVIEW-NOTES-TVOS.md`).

```
This version adds classes for teachers, read rooms, sending a recorded part to a teacher or director, publishing to archive.org, and an optional period radio on Now Playing. Browse and Search are now one Search tab.

SCREEN RECORDING (2.1): attached (physical iPhone, latest iOS): launch, the four tabs, a class and a student seat, a read room, Report and Block, Sign in with Apple, Delete Account.

1. PURPOSE AND AUDIENCE
Ear Drama is a free, ad-free place to listen to old-time radio and radio drama from the Internet Archive, and to read, record and publish radio plays. It is for listeners, families, amateur actors, teachers and students. It is a general-audience app, not in the Kids category.

2. HOW TO USE IT
- No sign-in: Home, Search, Record (find a play, Read, record your part on this device), Library, and Read Together.
- Sign in: Library, Account, Sign in with Apple (or Google). Use your own Apple ID; no demo account is needed.
- Delete Account: Library, Account, Delete Account, confirm. This deletes the account's data on our server.
- Read room: Record, any play, Read Together. You lead the room it opens: Next moves the line on every device; the Reading menu has the mode, Lock Joining and End. Others join at eardrama.org/read/CODE. A room is deleted 6 hours after last use.
- Class: signed in, Record, Classes, Make a Class. Open it in Library (Making), paste first names under Seats, Add Names, Start a Reading. On a second device or a browser, a student opens the room link, enters the class code and picks a name; no account.
- Publish: a finished shared production's Publish shows the CC0 consent first.
- Radio: Now Playing, Radio (off by default).
- Mac: the same.

3. EXTERNAL SERVICES
archive.org (audio, metadata, published plays); Project Gutenberg (play texts, pre-processed); eardrama.org on GitHub Pages (catalog); GitHub (optional voice files); our Cloudflare Worker and database (accounts, sync, productions, classes, rooms); Sign in with Apple and Google. Voices run on the device. No AI service, analytics, ads or payments.

4. REGIONS
The app works the same in every region.

5. THIRD-PARTY MATERIAL
Ear Drama does not host the broadcasts; it streams recordings the Internet Archive publishes, each linked to its source. Recordings are removed on request at eardrama.org/takedown; Learning is Change, Inc. has a registered DMCA agent (DMCA-1083942). Library plays are US public-domain Project Gutenberg texts, each with its evidence; only those can be published.

6. USER CONTENT (1.2)
Record, a shared production, People: every other member has Report (with reasons) and Block. A take or a shared script can be reported too. A room's leader can Remove a reader, which locks joining. Names pass a server-side filter. A new report emails the developer, who removes the content or the member; a reported take cannot be published.

7. CHILDREN (1.3, 5.1.1, 5.1.4)
A child under 13 takes part only as a seat in a teacher's class marked Under 13: no account, email, birth date or photo, just a name the teacher types. That class sends no student recording until the teacher records the school's or district's approval, and it can never publish. Outside a class, a birth-year question comes before sharing, inviting or publishing; only "under 13 or not" is kept, on the device, and under 13 keeps sharing off. A teacher's note is seen only by its student. Teachers can export or delete a class, and it is deleted after its end date.

8. WHERE RECORDINGS GO
A take stays on the device that made it. Sent to a director, teacher or room, it passes through our server and is not stored there. Publishing is 13 and over (a class also needs the teacher's two confirmations) and uploads to archive.org under CC0, credited by chosen names; a class is credited to its teacher.

BACKGROUND AUDIO (2.5.4): Ear Drama is an audio player; listening continues outside the app, in Now Playing.
```

## Proof for every claim in the text

Every line is from main at e2206390. Build 186 was cut at 5bac6178; `git diff --stat 5bac6178..HEAD -- apple
project.yml` is empty, so the Apple code read here is the code in build 186.

| Claim in the notes | Proof |
|---|---|
| Classes, read rooms, relay to a teacher or director, publishing, period radio are in this build | `apple/Shared/SharedPlaysViews.swift:556-583` (Make a Class), `apple/Shared/ReadViews.swift:222-246` (Read Together), `apple/Shared/RelayViews.swift`, `apple/Shared/SharedPlaysViews.swift:119-129` (Publish), `apple/Shared/RadioView.swift:69-86` (Radio) |
| One Search tab; four tabs | `apple/iOS/ContentView_iOS.swift:17-26` (Home, Search with `role: .search`, Record, Library); `apple/Core/Store/AppStore.swift:8-17`; Mac sidebar `apple/macOS/ContentView_macOS.swift:24-33`; Decision 092 |
| Not in the Kids category | `tools/asc_listing.py:104` (primary category ENTERTAINMENT) |
| Reading and recording on this device need no sign-in | `apple/Shared/RecordScreen.swift:18-49` (Record has no sign-in gate; only the class door is signed-in, `:105-111`); PARITY "Account deletion" and Decision 057 |
| Sign in with Apple, or Google | `apple/Shared/AccountScreen.swift:150-171` (Apple's button first, Google under it when configured); `Accounts.xcconfig:14` (an iOS Google client id is set) |
| Account is in Library; Delete Account confirms, then asks Apple for a fresh code | `apple/Shared/ListScreens.swift:1599-1602` (Library foot: Account first); `apple/Shared/AccountScreen.swift:94-108,136` |
| Delete Account deletes the account's data on our server | `worker/src/account.js:25-45` (every table with a person's rows, `play_scripts` and classes included), `:78-92`. A production already submitted to archive.org stays there, detached from the account (Decision 084; `playsBeforeDeletion`, `account.js:94`). **Not done:** revoking the Apple token, see NEXT-VERSION section 8 item 1 |
| No demo account | review details `demoAccountRequired=False`, `tools/asc_listing.py:123` |
| Read Together on a play's page opens a room you lead | `apple/Shared/PlaysScreens.swift:267`; `apple/Shared/ReadViews.swift:222-246` (opens as leader, lands in the room) |
| Next moves the line; Reading menu has mode, Lock Joining, End | `apple/Shared/ReadRoomReader.swift:154-158` (Back, Next), `:175-200` (Mode, Lock Joining, End the Reading) |
| Others join at eardrama.org/read/CODE | `apple/Core/Store/DeepLink.swift:29-32`; `.well-known/apple-app-site-association:11`; web `404.html:26`, `js/read-ui.js:120-147` |
| A room is deleted 6 hours after last use | `worker/src/read-protocol.js:43` (`ROOM_IDLE_MS`), `worker/src/read-rooms.js:490,655,684` (`deleteAll()`), `:1041` (D1 fallback rows) |
| Class: Record, Classes, Make a Class (signed in) | `apple/Shared/RecordScreen.swift:47-48,105-111`; `apple/Shared/SharedPlaysViews.swift:556-597` (Name, Under 13) |
| Open the class in Library (Making) | `apple/Shared/ListScreens.swift:1592` (Classes on the Making side, signed in); `apple/Shared/SharedPlaysViews.swift:533-550` |
| Paste names under Seats, Add Names, Start a Reading | `apple/Shared/ReadViews.swift:327-343` |
| A student opens the link, enters the class code and picks a name; no account | Apple `apple/Shared/ReadViews.swift:149-164,175-198` (Class code, Show Names, claim); web `js/read-ui.js:142,155-160`; `worker/src/plays-seats.js:320` (the seat key is returned once, no account) |
| Publish shows the CC0 consent first | `apple/Shared/SharedPlaysViews.swift:119-135` (Publish behind the age question, then the consent sheet), `:637-681` (`ConsentSheet`) |
| Radio, off by default | `apple/Shared/RadioView.swift:69-86`; `apple/Core/Radios/RadioPrefs.swift:5` (UserDefaults, never synced, off by default); Decision 093 |
| Mac: the same | PARITY rows "Teacher classes", "Table read", "Period radios" (macOS cells); `project.yml:150` (sandboxed microphone) |
| External services | archive.org `worker/src/plays-archive.js:39-42`; GitHub voice files `apple/Core/Plays/KokoroModelStore.swift:26`; Worker `Accounts.xcconfig:13`; on-device speech `apple/Core/Plays/StandIn.swift:29-34`; no StoreKit import in `apple/` (grep finds none); no analytics or tracking `apple/Resources/PrivacyInfo.xcprivacy:25-28` |
| Third-party material, take-down, DMCA agent | the 1.0.137 notes (`APP-REVIEW-NOTES.md`, item 5), unchanged facts; `takedown/` page; memory "DMCA agent registered" (DMCA-1083942) |
| Library plays are US public-domain Gutenberg texts; only those publish | Decision 088 (rights decide publishing, not recording); `worker/src/plays.js:748` (`script_not_publishable`); own scripts never publish, `worker/src/plays-own.js:21-23` |
| Report (reasons) and Block in People | `apple/Shared/SharedPlaysViews.swift:376-440`; reasons `worker/src/plays.js:84` |
| A take or a shared script can be reported | `apple/Shared/SharedPlaysViews.swift:496` (Report Take); `apple/Shared/OwnShareViews.swift:68` (Report Script); `worker/src/plays.js:84-86,795-824` |
| A room's leader can Remove a reader, which locks joining | `apple/Shared/ReadRoomReader.swift:301-335` ("Remove X and lock joining?"); `worker/src/read-protocol.js:471-481,544` |
| Names pass a server-side filter | `worker/src/plays-names.js:37-49`; seats `worker/src/plays-seats.js:133`; rooms `worker/src/read-rooms.js:138,213`; credits `worker/src/plays.js:730-734` |
| A new report emails the developer, who removes the content or the member | `.github/workflows/reports.yml:4-12,34-35` (one issue assigned to the owner; a comment when the count rises); `docs/WORKER.md:891-912` (`remove-take`, `remove-member`, `remove-script`, `unshare`); BACKLOG-LOOP 2026-11-24 18:20 (a planted report emailed the owner). Scheduled runs on 2026-11-28/29 came about every 8 hours, not hourly (`gh run list --workflow reports.yml`) |
| A reported take cannot be published | `worker/src/plays.js:760-771` |
| Under 13 only as a seat in a class marked Under 13; no account, email, birth date or photo; a typed name | `worker/src/plays-seats.js:120-140` (labels, 40 characters, filtered), `:320`; Decision 084 |
| No student recording until the school's approval is recorded | `worker/src/plays-seats.js:367`; `worker/src/read-rooms.js:864-871,892`; approval route `worker/src/plays.js:908-921` (needs a `reference`) |
| An under-13 class never publishes | `worker/src/plays.js:724`; `apple/Shared/ReadRoomReader.swift:529` |
| Birth-year question before sharing, inviting or publishing; only "under 13 or not", on the device; under 13 keeps sharing off | `apple/Shared/ClassPrivacyViews.swift:167-198,246-248`; `apple/Core/Plays/AgeGate.swift:3-19`; callers `apple/Shared/InviteScreen.swift:68`, `apple/Shared/SharedPlaysViews.swift:55,111,127` |
| A teacher's note is seen only by its student | `worker/src/plays-seats.js:206` |
| Teachers export or delete a class; deleted after its end date | `apple/Shared/ClassPrivacyViews.swift:66-85`; `worker/src/plays-retention.js:17,36,56,93` |
| A take passes through and is not stored | `worker/src/take-relay.js:1-19` |
| Publishing is 13 and over; a class needs two confirmations; CC0; chosen names; a class credited to its teacher | `apple/Shared/SharedPlaysViews.swift:111,127` (age question first); `worker/src/plays.js:714-739` (class), `:68` (CC0 text); `worker/src/plays-archive.js:89-95` |
| Background audio | `apple/Resources/EarDrama-Info.plist:39-42` (`UIBackgroundModes` audio) |

## Not verified in this pass

- Every flow above was read in code, not run on a device for this paper. PARITY marks the Apple class
  privacy controls "not seen on a device" (row "Student privacy").
- Whether the Worker's `SCHOOL_CONSENT_POLICY` is set: it is not in `worker/wrangler.toml` `[vars]` and not a
  secret (`wrangler secret list` names only `IA_S3_ACCESS_KEY`, `IA_S3_SECRET_KEY`, `SESSION_SECRET`), and
  BACKLOG-LOOP "Waiting on the owner" still lists it. If unset, School approval answers "Not open yet."
  (`apple/Core/Plays/ReadCore.swift:373`) and an under-13 class can never send a voice. The notes' sentence is
  true either way.
- Publishing is open: both archive.org keys are set (secret names above), so `publishes` is true
  (`worker/src/plays.js:988`). The consent route needs a signed-in token, so it was not read live.
- How fast reports are answered: `docs/runbooks/reports.md:18` sets "within a day" as the target. The notes
  promise no time; adding one is the owner's call.
