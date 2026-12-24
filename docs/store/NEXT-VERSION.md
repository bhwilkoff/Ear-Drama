# Next store version: the 1.3.0 submission of iOS, iPadOS, macOS and tvOS

**Status: DRAFT, written 2026-12-19 from main at 27a2895b and refreshed 2026-12-20 (evening) against main at 260ad3fb (1.2.88), which becomes 1.3.0.** The evening refresh read the git log from 1.2.76 to 1.2.88 and added what shipped there to section 1 (four lines for the iOS, iPadOS and macOS text, two for tvOS) and the device facts in sections 0 and 10; the Play release notes needed no change. The earlier refresh changed section 0 items 2 and 4, section 1, sections 6, 8 and 10; the proofs for the 2026-12-19 lines still cite 27a2895b line numbers, so re-grep before pasting (the Apple files have moved in 26 merges). Unseen items are named in this document only, never in the store words.
It replaces the draft written for 1.2.4 on 2026-11-29 (kept in git: `git show 27a2895b:docs/store/NEXT-VERSION.md`).
Live today: iOS and macOS 1.2.9, tvOS 1.2.8 (owner's statement and `SCRATCHPAD.md:36`; *not re-read from App Store
Connect: this pass read no secret and made no network call*). Nothing here was set in App Store Connect, built,
dispatched or submitted. The words are drafts: the owner approves store words (Decision 060) and the privacy and
policy wording is the owner's (Decisions 084, 088). Proof is `file:line` in this tree, or **NOT VERIFIED**.

Companions: `docs/store/whats-new-1.3.txt` (iOS, iPadOS, macOS), `docs/store/whats-new-1.3-tvos.txt` (tvOS).
The Play listing in `docs/store/play/en-US/` is already in the owner's voice; the two stores' words are kept
consistent in section 9.

## 0. Five things to know before anything else

1. **CarPlay is not in this release, whatever the request said.** The code builds and is dormant: the entitlements file
   holds only associated domains, Sign in with Apple and group session (`apple/Resources/EarDrama.entitlements:5-15`),
   no `com.apple.developer.carplay-audio`; PARITY says "dormant until ... is granted" (`PARITY.md:297`). The What's New
   therefore says nothing about CarPlay or a car. The notes say so in one line (item 9) because
   `UIApplicationSupportsMultipleScenes` is now YES on iPhone (`project.yml:137-139`) and a reviewer reading the
   manifest may ask.
2. **Siri, Shortcuts, Spotlight and Handoff are built on iPhone, iPad and Mac (1.2.62, `apple/App/ListenIntents.swift`
   and `SpotlightIndex.swift`; DESIGN-AUDIT tick 60) and have never been driven by Siri or Spotlight**: the agent cannot ask
   Siri, and the cloud only compiles the intents' tests. The What's New claims them because they are in the build; the
   owner should ask Siri once on a real iPhone before submitting. tvOS has none of them and its text says nothing about them.
   Not built: a widget, `MediaIntents` (needs iOS 27 and an owner decision), any Siri path on Apple TV.
3. **`tools/asc_listing.py` already carries the changes the old draft asked for**: `messagingAndChat` is `True`
   (`tools/asc_listing.py:73`), guns and profanity are `INFREQUENT_OR_MILD` (`:64-72`), `CONTACT` and `SUPPORT_URL` are
   `support@eardrama.org` and `https://eardrama.org/support/` (`:24-28`, Decision 096). So the age-rating work is to
   run the tool and read what Connect computes, not to edit it. What Connect holds today is NOT VERIFIED.
4. **`MakeFlowUITests` now exists** (`apple/UITests/MakeFlowUITests.swift`) and ran 5 of 5 on the iPad (tick 68); the iPhone
   12 make flow ran by hand (tick 57). It does not cover seat cards, the Recorded block's share sheet or the class page, and
   `record_tour.sh` is still not in git. The screen recording for 1.3 still needs those tours written (section 6).
5. **A teacher on the web or a 1.3 app makes a class that students on 1.2.x apps cannot join** until they update
   (DESIGN-AUDIT tick 43: "students on 1.2.x apps cannot join a class a teacher makes on the web until Apple and
   Android ship the PIN step"). Apple has the PIN step now (`apple/Shared/SeatPinStep.swift:7`, tick 46); a 1.2.9 iPad
   in a classroom is the case that breaks. The What's New and notes say seat cards plainly; the support page should
   carry one sentence (owner's words).

## 1. What's New for 1.3 (limit 4,000; Apple takes it per platform)

Written in the owner's voice (`BEN.md` sections 3, 4, 6, 10): the wish first, short sentences, no em dashes, no hype,
no anecdote invented. Every line is a thing that is on main (260ad3fb) and builds in the cloud. What has been seen on a real device is the make flow on the iPhone 12, the Duo and the iPad (ticks 57, 68, 78) and, in tick 82, the Mac's one studio window, Run-Up from the menu, Search listing shows then single recordings and the Stations download ask, plus the Apple TV's Resume first focus, show and episode pages, Search and offline Home. Join, seat cards, Siri, Spotlight, the radio download on a phone, Home kept on disk, Add a Sound Here and Better Voices at the first read have not been seen on an Apple device, and the store text does not say so (that belongs here). Lengths measured with Python `len` on 2026-12-20 after the evening refresh: iOS/iPadOS/macOS 2,079 characters
of the 4,000 allowed, tvOS 478; the Play release notes (`docs/store/play/en-US/release_notes_first.txt`) 336 of 500, unchanged.

**iOS, iPadOS, macOS** (`docs/store/whats-new-1.3.txt`):

> 1.3 is about making one together. I want a class, or three friends in three towns, to end up with one finished ear drama.
>
> Join by code. Record has one field for a reading's code, a class's code or an eardrama.org link. You do not need an account.
>
> Parts record at once. Take any open part, put it down when you need to, and pick it up again. A part is done when its last line has a take.
>
> A microphone check, once a session. You see the input's name and a level before your first take.
>
> Classes have seat cards. A teacher prints one PIN per student, so a class code alone opens nothing. The class page shows how far each seat has come.
>
> A finished ear drama says Recorded. Play it, Share it as an M4A named for the play, or Save a Copy.
>
> On the Mac, recording is one window: the cast on the left, the script on the right. Run-Up lets you hear the lines before yours.
>
> Bring your own script. Add a Script opens Word, OpenDocument, RTF and web page files, and reads PDFs.
>
> Add a Sound Here puts a sound where your play has none. 120 sounds for your play: doors, footsteps, weather, bells, a telephone. Each is free to use.
>
> On iPhone, iPad and Mac, ask Siri to resume, play a show, start the radio or record a play. They are Shortcuts too. Your shows and your own ear dramas show up in Spotlight, and Handoff carries an episode or a series to another device.
>
> Tonight's radio, or a station's evening, can be downloaded first. It asks how much, Wi-Fi only, and the files clear themselves 12 hours after the evening. Home opens at once, even offline, with the episode you were halfway through at the top.
>
> Search lists shows first, then single recordings, and has one Filters control with a count on every choice.
>
> On this device, in Library, lists every ear drama, take and reading kept here. Clear This Device erases them.
>
> Downloads are a place now: one run with a count, Pause and Resume, Wi-Fi only, your free space, and Undo when you remove one.
>
> Better Voices is offered once, when you first read, cast or record, and never when the app opens.
>
> A link can resume an episode.

| Line | Proof (main at 27a2895b) |
|---|---|
| Join by code | one field "Code or link", signed out too: `apple/Shared/JoinField.swift:5-31`, placed on Record `apple/Shared/RecordScreen.swift:21`; a reading's code, a class's code or an eardrama.org link `apple/Core/Plays/JoinCore.swift:37-70` |
| Parts record at once; put down and pick up; done by itself | Decision 098 (`DECISIONS.md:250`); Apple buttons Take Part and Put Down `apple/Shared/PlaysScreens.swift:575,661,696`; Worker relaxed (`docs/audit/2026-12/BUILD-LEDGER.md`, deployed per tick 19); golden `catalog/tests/golden/part_states.json` |
| A microphone check, once a session; input name and level | Decision 097 (`DECISIONS.md:233`); `apple/Core/Plays/MicCheck.swift:23-30`, `apple/Shared/MicCheckView.swift:21,41,47`. Not seen on a device |
| Seat cards: a PIN per student; a code alone opens nothing | Worker `worker/src/plays-seats.js:25-26,43-47,466-487` (salted hash, wrong-PIN limits, `seat_pin_required`); Apple `apple/Shared/SeatPinStep.swift:7`, `apple/Shared/ReadViews.swift:191,405-412` (New PIN, Print Seat Cards), `apple/Shared/RelayViews.swift:85`, `apple/Shared/SeatCardsViews.swift:15-30`; deployed per tick 43 (migration 0015, Worker 341fcae9); Apple per tick 46 (1.2.50). **Not seen on a device; "PDF page count at the UI tier" not tested** (tick 46) |
| The class page shows how far each seat has come | tick 25 ("progress by seat; '{n} seats have no lines.'"); not re-read in code for this paper: **NOT VERIFIED beyond the tick** |
| Recorded; Play, Share as an M4A named for the play, Save a Copy | Decision 100 (`DECISIONS.md:288`); `apple/Shared/RecordedBlock.swift:5,111,132,143-149`; `apple/Core/Plays/ProductionProgress.swift:8`; golden `mix_file_name.json`. Not seen on a device |
| Downloads are a place: a run with a count, Pause and Resume, Wi-Fi only, free space, Undo | `apple/Shared/Downloads.swift:121` (`DownloadsScreen`), `:134` (Find episodes), `:139` (Wi-Fi only), `:176-180` (Remove all), `:234-237` (Cancel Downloads); `docs/audit/2026-12/H5-APPLE-NOTES.md`; tick 46. **The ongoing notification is not built** (tick 46), so the line does not mention one |
| A link can resume an episode | `apple/Core/Store/DeepLink.swift:7,19-21` (`eardrama://play/{id}` and `/episode/{id}?play=1`); `tools/test_deep_links.mjs` (tick 38) |
| Handoff carries an episode or a series | `apple/Shared/ListScreens.swift:797,940` (`.userActivity(NSUserActivityTypeBrowsingWeb)`), `apple/App/EarDramaApp.swift:131` (continue). Not tried between two devices |
| Bring your own script: Word, OpenDocument, RTF, web page, PDF | `apple/Core/Plays/ScriptImport.swift` (docx and odt by ZIP, rtf and html through the web's tokenizers, PDF through PDFKit); c4883176, 8a40f0f5 (1.2.53); tick 51. A scan with no text gets its own sentence. Share-sheet and Open In still offer text only. Not opened on a device |
| 120 sounds, each free to use | manifest live at `https://archive.org/download/eardrama-sounds-1/sounds.json` (038aa29c, 1.2.63; `apple/Core/Plays/SoundStore.swift`); 120 cues, CC0 or public domain with each license read from its source (`docs/audit/2026-12/H12-NOTES.md`, `tools/test_sound_pack.py`). **A hand listen of all 120 is still owed.** The text says "free to use" and avoids "public domain" for a recording |
| Siri: resume, play a show, radio, record a play; Shortcuts; Spotlight; Handoff (iPhone, iPad, Mac) | 6dccc82a (1.2.62), tick 60; `apple/App/ListenIntents.swift`, `apple/Core/Listen/SpotlightIndex.swift`; the playing episode is the current `NSUserActivity`. Never driven by Siri or Spotlight |
| Tonight's radio or a station's evening downloadable; the files clear 12 hours after; Wi-Fi only; asks how much | 0aaa2d58, e4f72c49 (1.2.74), tick 70; `DownloadStore.swift:33-35` (`radioUntil`); only `rights == clean` slots, the rest stream. iPhone, iPad, Mac only (the TV has no downloads). Not seen on a device |
| Home opens at once, even offline, with the half-heard episode first | `apple/Core/Radio/HomeSnapshot.swift` (tick 70; a snapshot over 3 days old is not drawn), `ResumeCard` (2208ea5b, 1.2.57). Not seen on a device; the 2-second budget unmeasured |
| Search lists shows first, then single recordings; one Filters control with a count on every choice | `FilterPanel`, `FiltersControl.swift` (3c50058f, 1.2.57, tick 55). Shows first: `ShowLine.partition`, e474ec37 and ace57176 (1.2.77, tick 73); seen on the Mac and the Apple TV in tick 82 (`DEVICE-PASS-APPLE.md`, Mac and Apple TV 2026-12-20) |
| On the Mac, one recording window; Run-Up | 821b09fc, eec7b628 (1.2.79, tick 76): the production window is the studio, cast sheet left, reader and inspector right; Recording > Run-Up (Shift-Command-R); opened on a Mac in tick 82 after a crash fix (b7b55c2d, 1.2.84). What Run-Up reads (the lines before yours): `docs/audit/2026-12/gap-apple-make.md`; pressed on a device from the Mac menu only |
| Add a Sound Here | eec7b628 (tick 76): a button on the Sound dock when a Sound part has no cue. Not seen on a device |
| Better Voices once, at the first read, cast or record, never at launch | rule 13 of PLAYS-DESIGN changed first; Apple eec7b628 (1.2.79), web and Android 7d17583d (1.2.81). Not seen on a device |
| On this device lists everything kept here; Clear This Device erases it | `DeviceInventory`, 37272620 (1.2.61), tick 59; Clear removes ear dramas, readings and held class seats with their Keychain keys. Not seen on a device |

Left out on purpose: CarPlay (section 0, item 1), a widget (not built), the wording change "Shows", "Up next" and "Search" (Decision 101, tick 85; a rename, not a feature), fixes to builds that never shipped (tvOS quitting at launch since 1.2.53, the Mac studio abort, both fixed in 1.2.84), the period radios and Search-as-one-page (they
shipped in 1.2.x and are in 1.2.9's text), and anything about Android (the Play text is its own).

**tvOS** (`docs/store/whats-new-1.3-tvos.txt`):

> Play on the Top Shelf picks up where you stopped.
>
> Home opens on Resume, the episode you were halfway through. With no connection it opens on All Stations.
>
> A play's tile opens its facts and Show a Reading.
>
> Genre in Search shows how many shows each holds, and a decade you set stays on screen.
>
> This day in radio has a Year menu, and the night follows the year you pick.
>
> Search lists shows first, then single recordings.
>
> A page that cannot load says so and offers Try Again.

| Line | Proof |
|---|---|
| Top Shelf Play resumes | `apple/TopShelf/ContentProvider.swift:17`, `apple/Core/TopShelf/TopShelfSnapshot.swift:38-42` (`eardrama://play/{id}`); commit 5372ce2c; not seen on a TV |
| A play's tile opens its facts and Show a Reading | `apple/tvOS/PlaysBrowse_tvOS.swift:101`, `apple/tvOS/ContentView_tvOS.swift:1164`; tick 38 (I067) |
| Genre in Search shows counts; a set decade stays visible | the counted chip is `apple/Shared/ListScreens.swift:644` (shared file); that the TV draws it: **NOT VERIFIED beyond tick 38 F9** |
| Home opens on Resume; offline it opens on All Stations | tick 70 (1.2.74): Resume is first in the hero's row, else Listen Live; offline lands on All Stations; `HomeSnapshot` lives in Caches on tvOS. Not seen on a TV; a first launch with nothing kept still spins |
| This day in radio has a Year menu; the night follows the pick | 4095db34, 89c10755 (1.2.83, tick 81): `Day.shown(picked:)`. Not seen on the TV |
| Search lists shows first, then single recordings | tick 73 (a shelf on the TV); seen on the Apple TV in tick 82 |
| A page that cannot load says so and offers Try Again | `apple/tvOS/PlaysBrowse_tvOS.swift:39`, `apple/tvOS/RadioScreen_tvOS.swift:45`; `apple/Shared/EarScreen.swift:54` |

tvOS has no downloads (`apple/Core/Downloads/DownloadStore.swift:1` is `#if os(iOS) || os(macOS)`), no recorder, no
class page. The tvOS What's New names none of them.

## 2. App Review Notes for 1.3 (limit 4,000 in Connect; kept under 3,900)

**How it is used.** On approval, the fenced text replaces the whole of `docs/store/APP-REVIEW-NOTES.md`, which
`tools/asc_listing.py:57` writes verbatim into App Review Information for iOS and macOS (`:123`) and asserts at most
4,000 characters (`:61`). The tvOS text replaces `docs/store/APP-REVIEW-NOTES-TVOS.md` (read at `:58-59`). Then run
`asc_listing.py` (section 7, step 4). Nothing was written to either file in this pass.

**iOS, iPadOS, macOS: 3859 characters** (3892 if each line break counts as two; ASCII only).
Re-count: `python3 -c "import re,sys; t=open(sys.argv[1]).read(); print(len(re.search(r'```\n(.*?)\n```', t, re.S).group(1).strip()))" docs/store/NEXT-VERSION.md`
(the first fence after this heading is the iOS text).

```
WHAT CHANGED since 1.2.9: a Join field on Record (a reading's code, a class's code or an eardrama.org link); parts that several people record at once; a microphone check; classes with seat cards (a PIN per student) and a class page; a finished ear drama you can play, share as an M4A and save; Downloads as a place; CarPlay code that stays dormant (see 9).

SCREEN RECORDING (2.1): attached, physical iPhone: launch, Search, Record, a microphone check and a take, a read room, a class with seat cards and a student joining by PIN, Report and Block, Sign in with Apple, Delete Account.

1. PURPOSE AND AUDIENCE
Ear Drama is a free, ad-free place to listen to old-time radio and radio drama from the Internet Archive, and to read, record and publish radio plays. General audience; not in the Kids category.

2. HOW TO REACH EVERYTHING
Signed out, no account: Home, Search, Library, Downloads, Record (a play, Read, your part, the microphone check, takes on this device), the Join field, and Read Together (Record, any play, Read Together: you lead a room, others join at eardrama.org/read/CODE).
Signed in: Library, Account. Sign in with Apple is offered first, with Google beneath it (4.8). Use your own Apple ID. There is no demo account and none is needed.
Class and seat cards (teacher, signed in): Record, Make a Class (top of the screen), then in Library (Making) open it, paste first names under Seats, Add Names, Print Seat Cards (one PIN per name). A student, signed out, types the class code and PIN in the Join field, or opens eardrama.org/parts on any browser: no account.
Recorded: when every line has a take, the play shows Recorded with Play, Share and Save a Copy. Publish asks for CC0 consent first.

3. EXTERNAL SERVICES
archive.org (audio, metadata, published plays); Project Gutenberg texts; eardrama.org on GitHub Pages; GitHub (optional voice files); our Cloudflare Worker and database; Sign in with Apple and Google. No AI service, analytics, ads or payments.

4. REGIONS: the same everywhere.

5. THIRD-PARTY MATERIAL (5.2.3)
We host no broadcasts; each episode streams from its archive.org record. Since 1.2.9 Download is offered only for recordings with documented rights (LibriVox, US government works, corroborated Creative Commons) and ear dramas people record (CC0); all else streams only. Take-down: eardrama.org/takedown; DMCA agent DMCA-1083942.

6. USER CONTENT (1.2)
Every member of a shared production has Report (with reasons) and Block; a take or a shared script can be reported. A room's leader can Remove a reader and lock joining. Names pass a server-side filter. A report emails the developer, who removes the content or member; a reported take cannot be published.

7. CHILDREN (1.3, 5.1.1, 5.1.4)
A child under 13 takes part only as a seat in a teacher's class marked Under 13: no account, email, birth date or photo, a name the teacher types. That class always uses seat cards: a PIN is stored only as a salted hash, shown once, and 12 wrong PINs in 10 minutes close the door. It sends no student recording until the school's approval is recorded, and it never publishes. Outside a class a birth-year question comes before sharing, inviting or publishing; only "under 13 or not" is kept, on the device, per account.

8. RECORDINGS, MICROPHONE, ACCOUNT
The microphone is asked at the first recording, with a check showing the input and level. A take stays on the device; sent to a director, teacher or room it passes through our server and is not stored. Publishing is 13 and over, CC0, credited by chosen names. Delete Account: Library, Account, Delete Account, confirm; it deletes the account's data on our server.

9. CARPLAY
The app contains CarPlay screens but the CarPlay entitlement is not enabled, so nothing appears in a car.

BACKGROUND AUDIO (2.5.4): Ear Drama is an audio player; listening continues outside the app.
```

**tvOS: 2375 characters.**

```
WHAT CHANGED since 1.2.8: a Top Shelf Play now resumes the episode; a play's tile opens its facts and Show a Reading; Search shows how many shows each genre holds; a page that cannot load offers Try Again.

BACKGROUND AUDIO (Guideline 2.5.4): Ear Drama is an audio player. It plays old-time radio episodes and live radio "stations" (a real broadcast evening played on its own clock), and ear dramas people record in the app. Listening continues outside the app: press the TV button during an episode and the audio keeps playing, with Ear Drama in Now Playing in Control Center, where it can be paused, resumed or skipped. This is why the app declares the "audio" background mode. HOW TO SEE IT: open Ear Drama, choose Listen Live on Home (or any show, an episode, Play), then press the TV button and open Control Center.

1. PURPOSE AND AUDIENCE
Ear Drama is a free, ad-free place to hear drama made for the ear: old-time radio and radio drama from the Internet Archive, and ear dramas people record from play scripts on iPhone, iPad and Mac. On Apple TV it is for listening: series and episodes with dates and casts, live stations, and a read-along panel that shows the script as a recorded ear drama plays. Apple TV records nothing and has no class page or downloads.

2. HOW TO USE IT (no login needed)
- Home: "On the air" plays a station (Listen Live).
- Search: find a show or episode; select an episode and Play.
- Library: what you played and queued.
- Show a Reading (on a play's page) shows a code; a leader on iPhone, iPad or Mac types it and the script appears on the TV.
Signing in (Sign in with Apple, optional) only syncs listening between devices.

3. EXTERNAL SERVICES
archive.org (audio and public metadata); eardrama.org on GitHub Pages (catalog); our Cloudflare Worker (optional accounts and sync); Sign in with Apple. No analytics, ads, payments or AI service.

4. REGIONS: the same everywhere.

5. THIRD-PARTY MATERIAL
We host no audio; each episode streams from its archive.org record. Recordings are removed on request at eardrama.org/takedown; Learning is Change, Inc. has a registered DMCA agent (DMCA-1083942).

6. USER CONTENT AND CHILDREN
Apple TV shows what others made but lets no one post, record or message. Reports and blocking are on iPhone, iPad and Mac. A child under 13 can take part only as a seat in a teacher's class, with no account.
```

### Proof for each claim in the iOS text

| Claim | Proof |
|---|---|
| What changed list | section 1's proofs |
| A recording is attached and shows these flows | **it does not exist yet**: section 6. Do not submit with this sentence until the clip is attached (`tools/asc_review_attachment.py:30` needs an editable version) |
| Signed out: Home, Search, Library, Downloads, Record, Join, Read Together | Record has no sign-in gate `apple/Shared/RecordScreen.swift:18-49`; Join signed out `apple/Shared/JoinField.swift:5-8`; Read Together `apple/Shared/PlaysScreens.swift:267`, `apple/Shared/ReadViews.swift:222-246`; PARITY "Account deletion", Decision 057 |
| Others join a room at eardrama.org/read/CODE | `apple/Core/Store/DeepLink.swift:29-32`; `.well-known/apple-app-site-association:11` |
| Sign in with Apple first, Google beneath it | `apple/Shared/AccountScreen.swift:66` (`SignInWithAppleButton`), `:176-186` (Google only `if account.isGoogleAvailable`, 44 pt, below); Apple's button also keeps `requestedScopes = []`, no name or email (`:67-69`) |
| No demo account, none needed | `tools/asc_listing.py:123` (`demoAccountRequired=False`). A reviewer uses their own Apple ID, as 1.2 said (`APP-REVIEW-NOTES-1.2.md`, item 2). The owner gives no password |
| Class path: Record, Make a Class (toolbar); Library (Making); Seats; Add Names; Print Seat Cards | `apple/Shared/RecordScreen.swift:47-48,105-111`; `apple/Shared/SharedPlaysViews.swift:556-653`; `apple/Shared/ListScreens.swift:1592`; `apple/Shared/ReadViews.swift:327-343,405-412` (line numbers shift with every Apple merge; re-grep before pasting) |
| A student, signed out, types code and PIN in Join, or opens eardrama.org/parts | `apple/Shared/SeatPinStep.swift:7`; `apple/Core/Store/DeepLink.swift:32` (`parts#class=`); Worker `worker/src/plays-seats.js:466` (`POST /v1/plays/seat/join`, no account). **Not run on a device with two clients** |
| Recorded, Play, Share, Save a Copy; Publish asks CC0 first | section 1; consent `apple/Shared/SharedPlaysViews.swift:637-681` (as read 2026-11-29; **re-grep**) |
| 5.2.3: Download only for documented rights | `apple/Core/Downloads/DownloadStore.swift:98-104` (`rights == "clean"`); committed e7cd5e40 on 2026-12-01 and 1.2.9 was resubmitted that day (BACKLOG-LOOP 7a953329); reply text `docs/store/APP-REVIEW-5.2.3-REPLY.md`, evidence `APP-REVIEW-5.2.3-EVIDENCE.html` |
| Reports with reasons, Block, report a take or script | `apple/Shared/SharedPlaysViews.swift:472-517`; `apple/Shared/OwnShareViews.swift:68`; reasons `worker/src/plays.js:86-90` (offensive, harassment, personal_information, not_a_performance, other; script adds copyright); route `plays.js:822-823` |
| Leader can Remove a reader and lock joining | `apple/Shared/ReadRoomReader.swift:340-351`; `worker/src/read-protocol.js:471-481,544` |
| Names pass a server-side filter | `worker/src/plays-names.js:37-49`; seats `plays-seats.js:133`; rooms `read-rooms.js:138,213`; credits `plays.js:730-734` |
| A report emails the developer; a reported take cannot be published | `.github/workflows/reports.yml:4-12,34-35`; `docs/WORKER.md:891-912`; `worker/src/plays.js:760-771`; reports ran about every 8 hours, not hourly (NEXT-VERSION of 2026-11-29; not re-read) |
| Under 13: seat only, no account, email, birth date or photo | `worker/src/plays-seats.js:120-140`; Decision 084 |
| Under-13 class always uses seat cards; salted hash; 12 wrong PINs in 10 minutes | `plays-seats.js:25-26,43-45,60`; `PATCH ... access` refuses name access for under 13 with `422 seat_cards_required` (`H7-PORT-NOTES.md` section 1) |
| No student recording until the school's approval; never publishes | `plays-seats.js:367`; `read-rooms.js:864-871,892`; `plays.js:724`; approval route `plays.js:951-964`. **`SCHOOL_CONSENT_POLICY` is still not in `worker/wrangler.toml` `[vars]`**: the route answers `503 pending_owner_policy` (`plays.js:951`). The sentence is true either way; see section 3, item 1 |
| Birth-year question; only "under 13 or not", on the device, per account | `apple/Shared/ClassPrivacyViews.swift:170-192`; `apple/Core/Plays/AgeGate.swift:7`; Decision 099 (`DECISIONS.md:267`). `ed.over13` the old key is deleted unread |
| Microphone asked at first recording, with a check | purpose string `project.yml:161` ("Ear Drama records your part in a play. The recording stays on this device until you share it with a director, a teacher or a room, or publish it."); Mac `ENABLE_RESOURCE_ACCESS_AUDIO_INPUT` `project.yml:160`; check `MicCheck.swift:23-30` |
| A take passes through the server and is not stored | `worker/src/take-relay.js:1-19` |
| Publishing 13 and over, CC0, chosen names | `apple/Shared/SharedPlaysViews.swift:111,127`; `plays.js:714-739`; `plays-archive.js:89-95` |
| Delete Account path | `apple/Shared/AccountScreen.swift:103-110,153` (the confirmation, then Apple's fresh code); `worker/src/account.js:77-101` (every table with a person's rows) |
| CarPlay screens present, entitlement not enabled | section 0, item 1 |
| Background audio | `apple/Resources/EarDrama-Info.plist:41-44` |

## 3. The five riskiest review items, and what each needs

1. **Guideline 1.2 with a new, harder surface: a classroom of children behind a code and a PIN.** Seat cards stop a code
   alone from opening a seat, but a PIN is four digits (`plays-seats.js:47`), a reviewer will try the under-13 class,
   and the school-approval route cannot be exercised because `SCHOOL_CONSENT_POLICY` is unset (`plays.js:951`). If a
   reviewer taps School approval and meets "Not open yet." (`apple/Core/Plays/ReadCore.swift:377`) it reads as a
   half-built safeguard. **Owner: set the policy string, or accept the sentence as written.**
2. **The attached recording does not exist for 1.3** and no tour covers the new flows (section 0, item 4, and section 6). The 2.1
   rejection of November 2026 was a missing recording; send 1.3 without one and the same message returns.
3. **5.1.1(v) account deletion revokes Sign in with Apple tokens only if `APPLE_PRIVATE_KEY` is set.** `wrangler.toml`
   now has `APPLE_TEAM_ID` and `APPLE_KEY_ID` set (`worker/wrangler.toml:21-24`, a change since 2026-11-29), and the
   secret's presence is **NOT VERIFIED** (this pass read no secret list). `revokeApple` returns null without all three
   (`worker/src/account.js:110`). The test is one deletion that answers `apple_token_revoked: true`.
4. **5.2.3 again on a larger catalog surface.** Downloads is now a first-class place and a bulk run (Remove all,
   Download series). The clean-only rule is the only gate (`DownloadStore.swift:98-104`). The tvOS listing says
   "downloads for the car or a flight" (`docs/store/LISTING-DRAFT.md`, Description, tvOS) and tvOS has none
   (`DownloadStore.swift:1`): a reviewer comparing text to app finds a false claim. **Change the tvOS description
   before this submission** (owner's words).
5. **Privacy label and age rating out of step with the app** (sections 4 and 5): the recorded intent in
   `LISTING-DRAFT.md` still says "audio stays on the device; nothing is uploaded", which is false of 1.2 and 1.3, and
   the label cannot be read or written by the API. A mismatch between the label and `PrivacyInfo.xcprivacy` is a 5.1.1 rejection.
   Also 2.1 completeness: seat-card printing on a Mac and iPad was **not seen** on any device, and
   Apple's TestFlight build 1.2.46 predates it (SCRATCHPAD H9): the first run of 1.3's own new screens may be
   App Review's.

## 4. App Privacy label: what the app collects now

The owner sets this by hand on the App Privacy page; the API cannot read or write it (`tools/asc_listing.py:2-3`).
One label covers iOS, iPadOS, macOS and tvOS. **Tracking: No** (`apple/Resources/PrivacyInfo.xcprivacy:25-28`: no
tracking domains; no ads, analytics or crash SDK). Every row below is Linked to the user, purpose App Functionality.

| Apple data type | Collected? | What it is, in 1.3 | Proof |
|---|---|---|---|
| Contact Info > Name | **Yes** | a production's display name, an adult reader's name in a room, a publish credit, and the first names a teacher types for seats | `plays.js:107,173,730-734`; `plays-seats.js:133`; `read-rooms.js:138,276`; manifest `PrivacyInfo.xcprivacy:33` |
| Contact Info > Email, Phone, Address | No | the email in an Apple or Google token is written nowhere; Apple's button asks for no scopes | `worker/src/auth.js:11-12`; `AccountScreen.swift:67-69` |
| Identifiers > User ID | **Yes** | our account id and the provider's opaque number | `auth.js:148`; `account.js:25-45`; manifest `:45` |
| Identifiers > Device ID | No | a device name orders sync; it is not an identifier | `worker/src/sync.js:6,49` |
| User Content > Audio Data | **Yes** | a published recording on archive.org; a shared or class take passes through the Worker, in memory, not kept | `take-relay.js:1-19`; `plays-archive.js:89-95`; manifest `:57` |
| User Content > Emails or Text Messages | **Owner's call** (conservative: Yes) | a teacher's note of up to 500 characters shown to one student | `plays-seats.js:34,206`. The manifest folds it into Other User Content; choosing Yes means adding `NSPrivacyCollectedDataTypeEmailsOrTextMessages` to `PrivacyInfo.xcprivacy` in this build |
| User Content > Other User Content | **Yes** | cast sheets and part holds, class names, Approve or Again marks, report notes, shared own-script text | `0013_own_scripts.sql`; `plays-seats.js:206-223`; `plays.js:795-824`; manifest `:69` |
| Usage Data > Product Interaction | **Yes, signed in only** | where you stopped, the queue, followed shows; new: sign-out asks Keep or Clear, and Kept rows merge only into the account they last synced to (Decision 099) | `sync.js:93,103,131`; manifest `:81` |
| Search History, Browsing History | No | search reads static files from eardrama.org and keeps nothing server-side | `apple/Core/Plays/PlaySearch.swift` |
| Diagnostics, Advertising, Location, Contacts, Health, Financial, Purchases | No | no such SDK or API; no StoreKit import in `apple/` | `PrivacyInfo.xcprivacy`; `project.yml` |

**New in 1.3, and why the rows do not change:**
- **Seat PINs.** A PIN is four digits, kept as SHA-256 of a per-seat salt and the digits, returned once and never
  stored on a device (`plays-seats.js:25-26,60`; `H7-PORT-NOTES.md` section 1). It is a credential for a seat, not
  data about a person; the seat's label is already Name. Wrong-PIN counts are per class (`plays-seats.js:93-107`).
  *Judgment call for the owner:* none of Apple's types fits a credential held as a hash; leave it unlisted.
- **The seat key** a student's device holds in the Keychain (cited as `apple/Core/Plays/RelayAcrossTime.swift:194-207` on 2026-11-29; **not re-read**: that file's lines now hold the receiver call): an opaque key, stored on the Worker only as SHA-256 (`plays-seats.js:10`).
- **The microphone check** keeps one number in memory and writes no room tone (`MicCheck.swift:23-30`); nothing
  leaves the device.
- **Downloads** send requests to archive.org like streaming does; no new data.
- **The age answer** is kept on the device per account and never sent (Decision 099).
- **Class export** hands the teacher a file (names, casting, progress, take fields, notes; no audio) (`ClassPrivacyViews.swift:77`).
- **Kokoro voices**: a request to GitHub Releases on a tap (`KokoroModelStore.swift:26`); the privacy page names GitHub
  only as "requests for the website and catalog files" (`privacy/index.html:120`): owner's wording to make exact.

The summary on the label is **Name, User ID, Audio Data, Other User Content, Product Interaction** (plus Emails or Text
Messages if chosen). The manifest already lists those five (`PrivacyInfo.xcprivacy:33,45,57,69,81`). Google Play's
Data safety must say the same things (`docs/store/PLAY-FIRST-RELEASE.md`; compare before submitting). What Connect
shows today: **NOT VERIFIED**.

## 5. Age rating answers to re-check

`AGE` in `tools/asc_listing.py:63-75` is what the tool writes (`:106`). As the file stands today:

| Question | In `AGE` | Re-check |
|---|---|---|
| Messaging and chat | **true** (`:73`) | correct: takes and typed text move between users. Read the computed rating after the write: this can raise it (NOT VERIFIED) |
| User-generated content | true | correct |
| Social media | false | correct: no feeds, no public profiles |
| Age assurance | false | a birth-year question that keeps only "under 13 or not" is a gate, not verification; read Connect's help text for this field when answering (NOT VERIFIED) |
| Unrestricted web access | false | correct: archive.org and source pages open in the system browser (`apple/Shared/SourcePages.swift`) |
| Guns or other weapons | INFREQUENT_OR_MILD (`:73`) | westerns and crime drama; keep |
| Realistic violence, horror, mature themes, alcohol | INFREQUENT_OR_MILD | keep |
| Profanity or crude humor | INFREQUENT_OR_MILD (`:68`) | conservative for third-party uploads; keep (Decision 055) |
| Advertising, parental controls, loot boxes, gambling, contests, health | false or NONE | unchanged |
| Kids category | not in it | primary category ENTERTAINMENT (`asc_listing.py:104`) |

The 2026-11-24 read found the submitted version used the newer scale (`INFREQUENT`) while `AGE` says
`INFREQUENT_OR_MILD`; whether Connect accepts both on save is **NOT VERIFIED**. The first save after this
release's version opens is the test: the tool prints Apple's error body verbatim.

## 6. Screenshots and demo video

**Screen recording, 2026-12-20 evening:** the git log from 1.2.76 to 1.2.88 shows no change made for the screen recording, so nothing here is claimed as recording-safe. The tours below are still not written (`MakeFlowUITests` ran 5 of 5 on the iPhone 12 and the iPad and 6 of 6 on the Duo, but none of it covers Join to a real room, seat cards, the Recorded share sheet or the class page). Two things in the log touch what a recording would show: the iPhone landscape dock's review row now keeps its words (1.2.80), and the Duo's Line by line studio page shows the title page, not the line being recorded (an open owner call, tick 78); re-shoot after that call.

### What exists
- The captions and the seven iPhone frames were drafted 2026-11-16 for 1.0.133 (`docs/store/LISTING-DRAFT.md`,
  "Screenshot captions"). They show Home, Now Playing, a series page, the reader, device voices, Stations and the
  sleep timer. **None shows Join, a held part, the microphone check, seat cards, Recorded or Downloads**: all of
  1.3's headline. `docs/store/STORE-SCREENSHOTS.md` is a Tidbits page kept as a worked example; its screens are not ours.
- The compositor is `tools/store_art.py` (raw captures in `build/store-shots/raw/<device>/<screen>.png`; `build/` is not
  in git, so whether raws exist on this Mac is **NOT VERIFIED**). Upload and staging: `tools/asc_asset_library.py`,
  `tools/asc_stage_assets.py` (run after `ship` without `--submit`, before submitting).
- The review recordings: `docs/store/APP-REVIEW-RECORDING.md` (November's) and `APP-REVIEW-RECORDING-1.2.md`. The
  1.2 shot list's changes 1 to 12 were never made (the tour still resets productions, `AppReviewTourUITests.swift:40`).

### Re-shoot from the 1.3 build, on real devices, muted, headless
Owner rules: real devices only (memory "Real devices only"); automate demos fully, never ask the owner to record
(memory "Automate store demos fully"); no Device Hub, QuickTime or any Mac window to watch a device (memory "No Mac
apps for device capture"); no reset door on an owner device without a snapshot (memory "Tap tier erases owner lists");
read every frame before attaching (memory "Read audit frames myself").

| Device | Capture path |
|---|---|
| iPhone (12, lease `iphone`; Duo, lease `duo`) and iPad | XCUITest through `tools/ios_uitest.py`; frames from `display_evidence` (`tools/ios_uitest.py:238-262`) with `devicectl device capture screenshot`, taken only while Ear Drama runs, a blind frame flagged; launch doors set the state (`apple/Core/Store/LaunchDoors.swift:141-180`: `APP_START_TAB`, `APP_START_PLAY`, `APP_PRODUCTION`, `APP_LIBRARY_SIDE`, `APP_START_SEAT`, `APP_START_READ_ROOM`, `APP_MUTE`); a Debug build (doors are DEBUG only) |
| Apple TV (lease `atv`, "Ben Bedroom") | `tools/atv_shot.sh atv <png>` (refuses a stale frame; asks the TV if it is on first, wake freely per memory "Wake any device") ; doors via `tools/tv_screenshots.sh` |
| Mac | `tools/mac-shotset.sh` with `tools/mac_window_shot.swift`: window-id only, never full screen |

### The new tours

**2026-12-23:** joining a reading, the class with seat cards and a finished recording are written and run from
`tools/review_tour.py` (`APP-REVIEW-RECORDING.md`, "The 1.3 tours"). The list below is the fuller plan.

One XCUITest per flow, each printing `TOUR-MARK` lines the cutter uses (the pattern is `AppReviewTourUITests.swift:6-10`):
1. **Join and the microphone check** (Record, Join field with a reading code, a take; the check sheet with a moving level).
2. **Parts at once** (two clients: the agent's web client on the Pixel's Chrome or the iPad; Take Part, Put Down).
3. **Class and seat cards** (sign-in is Apple's own sheet: the owner touches it, as in November; Make a Class, Add Names,
   Print Seat Cards, then a student on a second client with code and PIN). Needs a separate lease for the second device.
4. **Recorded** (a short range to its last take, Play, Share sheet, Save a Copy panel, cancelled).
5. **Downloads** (existing `apple/UITests/DownloadsPlaceUITests.swift` covers the place; add Wi-Fi only and Undo).
6. The existing tour's Report and Block (`AppReviewModerationUITests.testModeration`), Sign in with Apple and Delete
   Account (`AppReviewTourUITests`), after the 1.2 recording's change list is done.
Only three touches need the owner, all Apple's own sheets: "Enable UI Automation" at the start of a run, Apple's sign-in
sheet, and Apple's re-authorization in Delete Account (`APP-REVIEW-RECORDING-1.2.md` shot 0, 8, 17).
tvOS needs a short recording too: background audio (the November clip exists; re-shoot on tvOS 27.3 or newer).

### Frames for the listing (what must be re-shot)
iPhone and iPad: Join on Record; a play with a held part and Put Down; the class page with seat progress; seat cards;
Recorded with Play, Share, Save a Copy; Downloads. Mac: the same plus the Print Seat Cards panel. Apple TV: Top Shelf
resume is outside the app (not capturable); a play's tile with Show a Reading; Search with counts. Captions must be
the owner's words: no new caption is drafted here.

## 7. The submit sequence (written only: none of this was run)

All of it is CLI; nobody opens Connect to press Submit (`docs/APPLE-SUBMISSION-CLI.md:15`). **Dispatch needs the
owner's go-ahead on intent** (the standing auto-mode rule on `appstore-build.yml`). Steps 1 to 3 touch no store.

1. **Bump to 1.3.0.** On main, after the last merge: edit `AppVersion.xcconfig` (`MARKETING_VERSION = 1.3.0`, build
   +1), commit with `git commit -F` and push once after `tools/prepush.sh` says "clear to push".
2. **Read the state** (read-only):
   ```
   tools/with_asc.sh python3 tools/asc_release.py status
   ```
   Expect iOS and macOS 1.2.9 and tvOS 1.2.8 live, no version in flight. If one is waiting or in review, `ship` skips it
   (`docs/APPLE-SUBMISSION-CLI.md:69-82`): stop and read why first.
3. **Build and upload, no submit.** `submit` defaults to true in the build workflow, so say false:
   ```
   gh workflow run appstore-build-x27.yml -f platform=all -f submit=false
   ```
   then watch `gh run list --workflow appstore-build-x27.yml` until success. A build is VALID after Apple's processing
   (10 to 30 minutes, `APPLE-SUBMISSION-CLI.md:71-76`). Dispatch is the only way a build reaches Apple
   (memory "App Store build is dispatch-only").
4. **Open each version and attach the build, no submit**, one platform at a time because the notes differ:
   ```
   gh workflow run appstore-submit.yml -f mode=ship -f platform=ios -f submit=false -f release_notes="$(cat docs/store/whats-new-1.3.txt)"
   gh workflow run appstore-submit.yml -f mode=ship -f platform=mac -f submit=false -f release_notes="$(cat docs/store/whats-new-1.3.txt)"
   gh workflow run appstore-submit.yml -f mode=ship -f platform=tvos -f submit=false -f release_notes="$(cat docs/store/whats-new-1.3-tvos.txt)"
   ```
5. **Write the listing fields, age rating and review notes onto the now-editable versions.** First paste the approved
   text of sections 2 into `docs/store/APP-REVIEW-NOTES.md` and `docs/store/APP-REVIEW-NOTES-TVOS.md`, and fix the tvOS
   description in `docs/store/LISTING-DRAFT.md` (section 3, item 4). Then:
   ```
   tools/with_asc.sh python3 tools/asc_listing.py --dry-run
   tools/with_asc.sh python3 tools/asc_listing.py
   ```
   The tool needs an editable version (`asc_listing.py:111-114` prints "no editable version" and skips), asserts the
   length limits, and sets contact, support URL, age rating (`:106`) and notes per platform (`:123`). Read the age
   rating Connect computes.
6. **Attach the recordings** (after section 6):
   ```
   tools/with_asc.sh python3 tools/asc_review_attachment.py --platform IOS --file build/store-video/ear-drama-1.3-ios.mp4 --replace
   tools/with_asc.sh python3 tools/asc_review_attachment.py --platform MAC_OS --file build/store-video/ear-drama-1.3-mac.mp4 --replace
   tools/with_asc.sh python3 tools/asc_review_attachment.py --platform TV_OS --file build/store-video/ear-drama-1.3-tvos.mp4 --replace
   ```
7. **Screenshots**, if re-shot: `tools/store_art.py`, then `tools/asc_asset_library.py upload`, then
   `tools/asc_stage_assets.py --version 1.3.0 --batch 2026-12 --uploads uploads.jsonl` (dry-run first).
8. **Audit, then submit.**
   ```
   gh workflow run appstore-submit.yml -f mode=audit -f platform=ios
   gh workflow run appstore-submit.yml -f mode=ship -f platform=ios -f submit=true -f release_type=AFTER_APPROVAL -f release_notes="$(cat docs/store/whats-new-1.3.txt)"
   ```
   and the same for `mac` and `tvos` (audit must end "no blockers found"). Do not submit with a recording of 1.2.
9. **Read it back**: `tools/with_asc.sh python3 tools/asc_release.py status` shows each platform `WAITING_FOR_REVIEW` with
   the build it carries. The tool's success message is not evidence (`APPLE-SUBMISSION-CLI.md:36`).

Alternative, one dispatch each for what 3 to 8 do: `gh workflow run appstore-build-x27.yml -f platform=ios -f submit=true
-f notes="$(cat docs/store/whats-new-1.3.txt)"` submits as soon as the build is VALID (`appstore-build-x27.yml:196-211`),
but it runs before `asc_listing.py` has set the notes, rating and attachment, so use it only for a version that already
carries them.

## 8. What only the owner can do

- **OWNER: approve the words** (sections 1 and 2) and the privacy and policy wording (Decisions 060, 084, 088).
- **OWNER: set the App Privacy label by hand** in Connect to section 4, and choose Emails or Text Messages (yes or no).
- **OWNER: touch Apple's three sheets** during the recording (UI Automation, Sign in with Apple, Delete Account's
  re-authorization).
- **OWNER: set `SCHOOL_CONSENT_POLICY`** (a policy version string) or accept that School approval answers "Not open yet."
- **OWNER: confirm `APPLE_PRIVATE_KEY` is set** (a Sign in with Apple key from the developer portal;
  `docs/WORKER.md:1177`), then one test deletion must answer `apple_token_revoked: true`.
- **OWNER: the tvOS description**: remove "downloads" from it (owner's words) and approve the privacy page's
  GitHub phrase (`privacy/index.html:120`).
- **OWNER: the go-ahead to dispatch** `appstore-build-x27.yml` and the submit workflow. Nobody presses Submit in Connect.
- **OWNER (or the agent after approval): the support page sentence** that a class made on 1.3 needs students on 1.3.
- **OWNER: ask Siri once** on a real iPhone ("Resume Ear Drama") and find a show in Spotlight, because the What's New claims both and nothing has driven them.
- **OWNER: the 120 sounds** need one hand listen before the line "each is free to use" is final.
- **OWNER, decisions that touch these words or the review:** the red "Delete Ear Drama" row (the system's destructive role against red = recording only), the Apple "Streams only" line against Decision 071, a Mac Settings command, the Apple Watch stub. They are listed with the rest in `docs/audit/2026-12/FIX-LIST-1.3.0.md`.
- Not the owner's, and not done: a widget, and the CarPlay entitlement request status (Apple's answer pending).

## 9. Keeping the stores' words consistent

The Play listing (`docs/store/play/en-US/full_description.txt`) says "More than 60,000 old radio dramas" and "More than
1,100 stage plays"; the App Store description says 73,000 episodes and 800 plays (`LISTING-DRAFT.md`, 2026-11-16).
The catalog today is 73,630 episodes in 4,841 series (manifest 2026-11-29, as read then; **NOT VERIFIED today**), and the
play library 1,194 (2026-11-25, not re-read). One set of numbers should reach both stores; the owner chooses which
(a smaller true number is safer than a larger drifting one). Neither listing mentions a car (DECISIONS 103). Both say free, no ads, signing in optional, and the take-down link.
Play's Data safety and Apple's label must list the same data (section 4).

Play's words were refreshed 2026-12-20 (`full_description.txt` 2,192 of 4,000 characters, `release_notes_first.txt` 335 of 500, `short_description.txt` 60 of 80, `title.txt` 9). They now say what the App Store text says where both platforms have it (seat cards, a script from Word, ODT, RTF or a web page, 120 sounds, On this device, the radio download, Home that opens at once) and differ where the platforms do: Android lists shows before single recordings in Search (Apple has it since 1.2.77), has launcher shortcuts and Assistant instead of Siri and Spotlight, and reads a PDF by paste, where Apple reads it. Assistant's Open app feature XML is from the docs and unobserved. Neither store's text says CarPlay.

## 10. Not verified in this pass

- Every Apple flow was read in code on main at 27a2895b; the lines added 2026-12-20 were read in the tick log and commit
  messages, not re-read in code. On a device: the iPhone 12 make flow (tick 57, 1.2.48 debug), the iPad (tick 68), the iPhone and Duo re-pass (tick 78, 1.2.80), and the Mac and Apple TV pass (tick 82, 1.2.84; tick 86 on a tvOS Release build). Not on a device: Siri and Spotlight, the radio download on a phone, Home kept
  on disk, seat cards, Downloads, Add a Sound Here, and the Duo's fold and unfold. Apple TV first focus was measured at about 8.7 s on a Release build against a 2 s contract (tick 86), so no store line may promise a quick launch on the TV.
- What App Store Connect holds: live versions, the App Privacy label, the age rating, the review details, the listing.
- Whether any build after 1.2.46 is on TestFlight (the last known upload; build 1.2.88 is main today).
- Whether `APPLE_PRIVATE_KEY`, `IA_S3_*` and `SESSION_SECRET` are set on the Worker (no secret list was read). *Read 2026-12-23: all four are set (section 12).*
- The class page's seat progress sentence beyond tick 25; the TV's counted Genre chip beyond tick 38.
- That the seat-card flow works with both clients on one network; PDF page counts; printing from a Mac.
- Whether the `UIApplicationSupportsMultipleScenes` change (`project.yml:139`) affects the iPad or the Mac.
- The playlist and catalog counts in section 9.
- That `docs/store/APP-REVIEW-RECORDING-1.2.md`'s other changes (the 12 tour changes) are still the right list.

## 11. Drift found in other documents (fix when the words are approved)

- `docs/store/LISTING-DRAFT.md`, "Privacy answers" (about lines 140-148): says nothing is uploaded and audio stays on the
  device. False since 1.2. Rewrite to section 4.
- `docs/store/LISTING-DRAFT.md`, Description, tvOS: "downloads for the car or a flight". tvOS has none.
- `docs/store/APP-REVIEW-NOTES.md` (what the live 1.2.9 carries): the 1.0.137 text, "Recordings stay on the device" and
  "signing in only syncs listening", both false.
- `docs/store/APP-REVIEW-NOTES-1.2.md`: superseded by section 2 once approved; keep as history, do not paste both.
- `docs/store/STORE-SCREENSHOTS.md`: Tidbits' page; Ear Drama's real set is `LISTING-DRAFT.md` and `tools/store_art.py`.

## 12. The guideline walk of 2026-12-23 (main at cecf8d9f, 1.3.13)

Each store rule that applies (user content, children and classes, account deletion, recording consent, sign-in,
privacy labels) was read against the code and the live service. Nothing was built, submitted or deployed. This
section replaces what sections 3, 8 and 10 say about the two Worker settings.

**Seen, and true today**

- **Sign in with Apple is revoked on deletion.** `tools/cf.sh wrangler secret list` names `APPLE_PRIVATE_KEY`,
  `IA_S3_ACCESS_KEY`, `IA_S3_SECRET_KEY` and `SESSION_SECRET` (names only, no value read). With `APPLE_TEAM_ID` and
  `APPLE_KEY_ID` in `worker/wrangler.toml`, `revokeApple` has all three (`worker/src/account.js`). Not run: one real
  deletion that answers `apple_token_revoked: true`.
- **School approval is on.** `SCHOOL_CONSENT_POLICY` is set (0227ff4b), so a reviewer no longer meets "Not open yet."
  It named an older policy version than the page prints: pull request 29.
- **Delete Account is on every client that signs in:** iPhone, iPad and Mac (`apple/Shared/AccountScreen.swift`), Apple
  TV (`apple/tvOS/AccountScreen_tvOS.swift`), Android (`ui/AccountRow.kt`), the web, and `eardrama.org/delete-account/`.
- **Recording starts from a press on the person's own device**, with "Recording" on screen while the microphone is
  open (`apple/Shared/ReadRoomReader.swift`, `ui/screens/ReaderRoom.kt`, `js/read-ui.js`); a device records only its
  own microphone (`js/read-record.js` and its Apple mirror).
- **An under-13 class takes no student and no recording before the school's approval** on the class join, seat and
  room routes (`plays.js`, `plays-seats.js`, `read-rooms.js`: `school_consent_required`), and the PIN lock is 12 wrong
  in 10 minutes (`plays-seats.js`).
- **The age question stands before invite, share, agree and publish** on the web, Apple and Android.
- **The live pages answer:** privacy (version privacy-2026-12-17), delete-account, support, takedown, schools, and
  both `.well-known` files.
- **The privacy manifest** named one of the two uses of disk space: pull request 30.

**Open, and the owner's to decide**

1. **A published ear drama has no Report.** Its page is open to everyone, signed in or not, and offers Listen, Share,
   View on archive.org and Read Along (`apple/Shared/FinishedViews.swift`, `ui/screens/OpenPlaysScreens.kt`,
   `js/plays-ui.js` `renderDrama`). The Worker's report route answers only a member of the production
   (`worker/src/plays.js`, `report`). Apple 1.2 and Play's user-content policy both ask for a way to report content
   from where it is shown. No ear drama is published yet (`GET /v1/plays/finished` lists none), so no one has met this.
   It needs a route a listener can call and a control on five clients.
2. **Nobody agrees to rules before sharing.** The only agreement is the CC0 consent at publishing. Play's user-content
   policy asks that people accept terms or a user policy that names what is not allowed before they create or upload,
   and App Review often asks the same under 1.2. The words are the owner's (Decisions 084, 088).
3. **Play's target audience is 13 and over while the app has an Under 13 class.** `PLAY-FIRST-RELEASE.md` section 2
   records the choice and its reason. It is the one answer a Play reviewer can question.
4. **`support/index.html` says Android "is not yet on Google Play."** Release 41 is in review with managed publishing
   off, so the sentence turns false the hour Play approves it.

