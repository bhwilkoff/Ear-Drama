# Design, interface and function audit, December 2026

Owner, 2026-12-18: *"a full Fable 5.2 design, interface, and functionality audit for every surface
of the app across all platforms ... In particular, I think we need to do a full test of the
casting, recording, compiling, and reading of plays/audio dramas from the perspective of users who
are new to the app. We need everything to work easily and for it to be as intuitive as possible for
teachers, students, and any individual who would like to cast and record a play with others. Please
conduct audio and recording app research ... I expect you to find significant issues ... so don't
shy away from redesign or fixing large things that you find as we polish the app for wide launch in
January."*

This is the loop's working file: what was found, the rules proposed, the units of work and the tick
log. A rule moves into the binding design docs when the owner has answered it.

**How it was found.** Seven readers on Fable 5.2, each reading every file in its scope in full, with
three first-time people in mind: a teacher with 30 students and a 45-minute period, a student of 10
to 17 joining by code, and an adult recording with friends elsewhere. Their full lists, with file and
line for every claim, are in `docs/audit/2026-12/`. The research the owner asked for is
`docs/research/11-recording-app-patterns.md` (ten stages, fifty checkable expectations E1 to E50).
"Seen" below means on a real screen or a rendered frame read by the main session; "code" means
certain from the source and still to be seen.

## What the make flow gets wrong, on every platform

The studio itself (the dock, takes, cue lines) reads well in frames. The trouble is around it: how
people get in, what a part is, and how the work comes out.

| | The fault | Web | Android | Apple |
|---|---|---|---|---|
| M1 | A reading's code can be typed nowhere | W01 | A01 | A2 |
| M2 | The person who opens a reading never sees its code or a way to share it | W02 | A02 |  |
| M3 | A class has no visible door: signed out it is absent, signed in it is under the whole catalog; a student needs two codes | W05 W06 | A10 A11 A21 | A4 A12 A14 |
| M4 | Taking one part locks every other part, with no way to put it down; Record on a second part makes a second production | W07 W08 | A06 | A3 (the account refusal) |
| M5 | Takes sent to a teacher's class page are kept in memory only; the sender never sends again | W03 | | A17 |
| M6 | An invitation with a part being recorded offers nothing and says nothing | W04 | | A8 A15 |
| M7 | A silent or dead microphone saves takes that count as recorded; a busy microphone reads "Recording did not start." | W12 W13 | A05 A08 |  |
| M8 | The headphones question and five seconds of room sound repeat at every entry; a room without headphones has no stated way on | W14 | A16 |  |
| M9 | Nothing keeps the screen awake, and a call or another app is not handled | W26 | A04 A08 | A5 A6 |
| M10 | Nothing says the play is finished or where it is; the only way out is a large WAV (web) | W16 W17 | A24 | A16 |
| M11 | Shared takes leave the device only by a button nobody finds; two "Done with this part" | W11 | A12 A14 | A7 |
| M12 | The teacher's page: a play picked from a 1,100-row dialog, casting only after leaving the reading, no way to hear or export the class's play | W21 W22 W25 | A03 A07 | A13 |
| M13 | A screen reader is never told "Your line" (web); unlabeled icon controls on the recording surface | W15 W30 | A28 A40 |  |
| M14 | Android's recording and sharing paths are written down as never run on a device | | A09 |  |

| M15 | On Apple, a student's Your Parts > Record opens a list of lines with no recorder: a seat cannot record | | | A1 |
| M16 | The age answer is kept per device for good: one under-13 answer locks sharing for everyone on that iPad or family computer | W28 | | A11 |
| M17 | The old recorder (1,065 lines on Apple) is dead and still drives the Mac's Recording menu; Android still routes its old one | | A44 | A24 A25 |

Apple ids here are `docs/audit/2026-12/apple-make.md`'s; Android's are `android-make.md`'s.

## The listening surfaces (first lists; Android's is still being read)

- **Web** (`web-listen.md`, 39): every redraw resets scroll and throws focus to the heading, so a
  filter or a queue move loses your place (WL-01, 02, 11, 12); Stations' "Listening live" pill is blank
  from an undefined color (WL-03); a failed recording tries another copy only from the episode page
  (WL-04); errors and "Link copied" reach only screen readers (WL-05, 06); a phone's Browse stacks
  about 800 px of filters above the first show (WL-07); on a smart TV Back on a person page leaves the
  app and four disclosures cannot take focus (WL-08 to 10); a show's page has no Play (WL-13); no
  favicon or app icons (WL-15); signing out keeps local listening and the next sign-in uploads it into
  that account (WL-16, owner's call).
- **Apple** (`apple-listen.md`, 34, no blockers): a failed stream shows nothing on iPhone unless the
  full player is open (F1); a row's Play can do nothing (F2); Apple TV in Light appearance draws white
  on white (F3, suspect); Apple TV Search does nothing on Plays and says "No matches" at the first
  letter (F4, F5); chips 24 pt tall and row Play 36 pt (F8); filters offer zero-result choices (F9);
  three forms of the primary button and five or six filter forms per platform.

## Rules to change (owner's answer needed; the doc is fixed first, then the feature)

- **R-A Headphones.** PLAYS-DESIGN §4.3 asks for headphones before every recording session. Research
  (11, stage 5; E31): Riverside and Descript record on phones without them. Proposed: one microphone
  check per session (a moving meter, the room sound taken then), and a stated way to record with no
  cue played aloud when there are no headphones.
- **R-B One part at a time.** PLAYS-DESIGN §2 item 3 was written about the one microphone and is built
  as a lock on the whole production. Proposed: one microphone open at a time; any part may be put down
  unfinished and picked up again; friends in different places record different parts at once.
- **R-C The second production.** Decision 079 asks for an account at the second production. On a
  shared tablet the limit is met by one try. Proposed: a class seat's work never counts, and the
  refusal names both ways on (sign in, or delete the first).
- **R-D The finished file.** Proposed: a share-sized file (M4A or MP3) with a human name through the
  system share sheet on every platform, and a page state that says Recorded.

## Units of work

1. **Join** (M1, M2, M3): one Join field on Record that takes a reading code, a class code or a link;
   one share card (address, code, QR, Share link) used by the room, the shared screen and the class.
2. **An honest microphone** (M7, M9, M13): no silent takes, causes named, the screen kept awake,
   interruptions end a take cleanly and say so.
3. **The class page** (M5, M12): takes kept, the play picked with the real finder, casting before the
   reading, Open and Listen on each play.
4. **Parts** (M4, M6, M11; needs R-B): put down, pick up, record in parallel, one Done.
5. **Finished** (M10; needs R-D): the Recorded state, a share-sized file.
6. **The microphone check** (M8; needs R-A).
7. Listening surfaces, per platform, as their lists arrive.
8. Device passes: the whole chain on the Pixel 8a, a Chromebook-width browser, the iPhone 12, the open
   Duo, the iPad, the Mac, both TVs.

## Tick log

### Tick 0, 2026-12-18: the audit
State found: main at e7be51eb (local was 8 commits behind), CI green, iOS and Mac 1.2.9 and tvOS 1.2.8
live, repo 1.2.13 (195) not uploaded. Seven readers launched; the research and the web and Android
make-flow lists are in. Frames of the web flow at 375 px read: the studio reads well; a play's page
opens on a large blank square where its label should be (to trace). No app code changed yet.
