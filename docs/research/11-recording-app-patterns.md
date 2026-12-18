# 11. Recording app patterns: what people already expect (research, 2026-12-18)

Owner, 2026-12-18: *"Please conduct audio and recording app research in order to
ensure that design patterns and features function as users would expect."*

This file is the outside view. It does not describe Ear Drama; it describes what
a teacher, a student, or a family brings with them from every other app that has
a microphone button, so that an auditor can hold the app against it. The app's
own rules are in `docs/PLAYS-DESIGN.md`. Earlier research already covers the
licenses and engineering of voices and mixing (`08a`), the scripts (`08b`), and
LibriVox, archive.org, the relay, identity, and COPPA's text (`08c`); nothing
from those files is repeated here except where a precedent sets a user
expectation.

## How to read the evidence

Every claim carries one of four marks.

- **READ**: the page was fetched and read in this session.
- **SEARCH**: the claim comes from a web-search summary of the linked page; the
  page itself was not opened.
- **KNOWN**: general knowledge of the product, not confirmed by any page in this
  session. Treat as unverified until someone looks.
- **INFERENCE**: my reading of what the sourced facts imply for a play-recording
  app. Not a fact about any product.

Things I tried and could not confirm are listed in "Not verified" at the end.
Two of the products the brief named no longer exist in the form people remember,
and that is itself a finding (§0).

---

## 0. Two precedents that were withdrawn

**Spotify for Creators "Record with Friends" is gone.** Spotify's support page
lists, as discontinued on July 9 (2024): Record with Friends, Music + Talk,
Voice Messages, and the whole episode builder, "including recording and editing
tools, ad segments, background music, library, sounds". Recording and editing
were replaced by a Riverside integration on the web; background music and sounds
got no replacement, and Spotify recommended people download their recordings.
(READ: [Spotify, Evolving how you create](https://support.spotify.com/us/creators/article/evolving-creation-tools/);
SEARCH: [TechCrunch, 2024-02-12](https://techcrunch.com/2024/02/12/spotify-for-podcasters-adds-new-integration-with-riverside-sunsets-some-legacy-podcasting-tools/).)

**Flip (Flipgrid) is gone as an app.** It went view-only on July 1, 2024, the
standalone site and apps were retired in September 2024, and content not
downloaded by the deadline cannot be restored. What remains is a Flip feature
inside Teams for Education assignments.
(SEARCH: [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5864289/old-flipgrid-videos),
[Wikipedia, Flip (software)](https://en.wikipedia.org/wiki/Flip_(software)),
[Boise State notice](https://boisestate.edu/oit/2024/06/20/flip-unavailable-beginning-july-1).)

INFERENCE: the two free tools a teacher was most likely to have used for "record
with your classmates on a phone" both disappeared in 2024, and in both cases the
user's question was "where did my recordings go?". Teachers who lived through
that will ask an unfamiliar free app two things before they trust it with a
class project: can I get the file out, and what happens to our work if you stop.
That is expectations E41 and E49 below.

---

## 1. First run and microphone permission

### (a) The conventions

**Apple.** The Human Interface Guidelines say: "Request permission only when
your app clearly needs access to the data or resource... Ideally, wait to
request permission until people actually use an app feature that requires
access", and "Avoid requesting permission at launch unless the data or resource
is required for your app to function." The purpose string should be "a brief,
complete sentence that's straightforward, specific, and easy to understand";
Apple's own good example is a microphone string ("The app records during the
night to detect snoring sounds.") and its bad examples are "Microphone access is
needed for a better experience." and "Turn on microphone access." If a custom
screen comes before the system alert, it must "Include only one button and make
it clear that it opens the system alert", titled "Continue" or "Next", never
"Allow", with no close or cancel.
(READ: [HIG, Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy).)

While the microphone is open, iOS shows an orange dot, and Voice Memos shows the
recording in the Dynamic Island on the Home Screen and in other apps.
(READ: [iPhone User Guide, Make a recording in Voice Memos](https://support.apple.com/guide/iphone/make-a-recording-iph4d2a39a3b/ios).)

**Android.** "Ask for a permission in context, when the user starts to interact
with the feature that requires it." "Don't block the user. Always provide the
option to cancel an educational UI flow." On denial: "Be specific. Don't display
a generic message"; "Don't block the user interface"; do not nag. Two denials
are permanent: "if the user taps Deny for a specific permission more than once
during your app's lifetime of installation on a device, the user will no longer
see the system permissions dialog". Since Android 11 the dialog offers "Only
this time", so the grant can vanish between sessions and the app must check
every time.
(READ: [Android, Request runtime permissions](https://developer.android.com/training/permissions/requesting).)

Android 12 and later show a status-bar indicator whenever the microphone is in
use, and offer a device-wide microphone toggle in Quick Settings. When that
toggle is off, "your app receives silent audio": no error, just silence.
(READ: [Android, Explain access to more sensitive information](https://developer.android.com/training/permissions/explaining-access).)

Note the two platforms disagree on the priming screen. Apple forbids a cancel
button on a pre-alert screen; Android requires one on a rationale screen. A
shared design that picks one will be wrong on the other.

**Web.** "Ask for permission after a user interaction", never on page load.
Chrome telemetry in the article: about 77% of desktop prompts appear with no
signal of intent and only 12% of those are allowed; after an interaction the
allow rate is 30%. For a blocked permission, read the state with
`navigator.permissions.query()` and show browser-specific recovery steps; users
"might have to reload the page".
(READ: [web.dev, Permissions best practices](https://web.dev/articles/permissions-best-practices).)

**Chromebooks add layers.** A blocked microphone on a school Chromebook can be a
hardware switch, the ChromeOS-level microphone setting, the site permission, or
the wrong input device, and they must be checked in that order: "When the
physical switch is off, changing a website's permission will not make the
microphone available."
(SEARCH: [Help Desk Geek](https://helpdeskgeek.com/chromebook-microphone-blocked-permission-layers/),
[Chrome Help, Use your camera and microphone](https://support.google.com/chrome/answer/2693767),
[Soundtrap, Enable Microphone Access](https://support.soundtrap.com/hc/en-us/articles/360011425140-Enable-Microphone-Access).)
KNOWN: a school administrator can also block microphone access for a site or
for all sites by policy, which no in-page instruction can fix.

**Do a test first.** StoryCorps tells every new user: "Doing a test recording
helps you make sure you understand how everything works before you record the
real thing", about a minute, start to finish.
(READ: [StoryCorps, Before you record](https://support.storycorps.org/help-center/before-you-record-tips-for-a-trouble-free-recording-experience).)
Riverside and Zencastr put a device check (pick the microphone, see it move)
before the guest enters the studio.
(SEARCH: [Riverside, Guest experience on desktop](https://riverside.fm/university-videos/guest-experience-on-desktop).)

### (b) Expectations this creates

- The microphone prompt appears the first time I press something that records,
  and not before.
- The system prompt's sentence says what is recorded and why, in the app's own
  words about plays.
- After I allow, I see proof the microphone hears me (a moving meter) before
  anything counts.
- If I said no, the record control is still there, says in one sentence that the
  microphone is off, and has a way to fix it; reading and listening still work.
- If the microphone is delivering silence (Android toggle off, Chromebook
  switch, muted input), the app says so instead of recording a silent take.

### (c) Common failures

- Asking at launch or on the first screen of the app (HIG and web.dev both name
  it).
- A purpose string of the "needs access to the microphone" kind, which is also
  an App Review rejection class (5.1.1).
- A dead record button after denial, or a full-screen wall.
- Treating "permission granted" as "audio is arriving". Silent takes are the
  result; the user finds out at playback, or the teacher finds out at the mix.
- Web: calling `getUserMedia` on page load; not handling Safari and Chrome
  differently; no recovery copy for a permanently blocked site.

---

## 2. Choosing what to record

### (a) The conventions

There is no dominant app for "pick a script to perform", so expectations come
from adjacent places.

- **Reader's theater practice.** Teachers choose scripts by number of parts,
  reading level, and running time, because a script must fit a group and a
  period. KNOWN, from classroom practice; the published scripts teachers buy
  list "parts" and a grade band on the cover. The research case for the
  activity itself is fluency: a year of reader's theater is reported to have
  raised prosody about 20% (Young and Rasinski 2009, cited secondhand;
  SEARCH: [Young, Valadez and Gandara 2016](https://www.shsu.edu/academics/education/graduate-programs/documents/journal-articles/00220671.2015.1016599.pdf)).
- **StoryCorps** frames length before recording: "It is impossible to cover a
  whole lifetime in one 40-minute conversation", so pick a few topics
  (READ: [StoryCorps](https://support.storycorps.org/help-center/before-you-record-tips-for-a-trouble-free-recording-experience)).
- **Script-reading apps** (tableread, Scene Study, Rehearsal Pro) open with a
  cast list and let you hear the script read before committing; tableread reads
  a screenplay aloud with a voice per character
  (SEARCH: [tableread](https://apps.apple.com/app/tableread/id1009176110),
  [Scene Study](https://apps.apple.com/us/app/scene-study/id406805077)).
- **Karaoke and Smule** show a song's length and whether it is a solo, duet, or
  group before you start. KNOWN.

### (b) Expectations this creates

- Every script card answers three questions without opening it: how many
  speaking parts, about how long it runs, and whether it is suitable for the
  group (age or reading level, where the data has it).
- The number of parts can be filtered ("we are four people").
- I can read or hear the script before I commit to it, with no account.
- The size of each part is visible before casting (lines or minutes per
  character), so nobody is surprised by having three lines or three hundred.
- It is clear what can be done with the result (keep it, share it, publish it)
  before a class spends a period on it.

### (c) Common failures

- A catalog that browses like a library (author, date) when the user's question
  is logistical (parts, minutes).
- Length given in pages or words, which a teacher has to convert to minutes.
- Cast counts that include non-speaking or one-line parts without saying so, so
  "8 parts" turns out to need three readers. INFERENCE.
- Discovering a restriction after the work is done. Apple's privacy HIG makes
  the same point about data ("asking... before a person shows interest... can
  make it hard for people to trust your app"); the equivalent here is telling a
  class at the publish step that this script cannot be published. INFERENCE.

---

## 3. Casting and inviting

### (a) The conventions

**Join codes are the classroom norm, and they are short-lived.**

- Google Classroom: a class code "is 6 to 8 characters long, and uses letters
  and numbers. Codes can't have spaces or use special characters." There is
  also an invite link; the teacher can reset or disable both. "You only use the
  class code once."
  (SEARCH: [Google Classroom Help](https://support.google.com/edu/classroom/answer/15605102).)
- Kahoot: a game PIN plus a nickname, no account; QR code and direct link as
  alternatives; an optional nickname generator so children do not type names;
  the host can remove a player with an inappropriate nickname.
  (SEARCH: [Kahoot Help, How to join](https://support.kahoot.com/hc/articles/360039890713).)
- Seesaw: for shared devices and young classes, students scan a class QR code
  or type a text code, then "tap their name" from the class list. The text code
  expires after one hour. Seesaw warns the class code "is meant only for use in
  the physical classroom, and should not be sent home"; home access uses a
  separate individual code.
  (SEARCH: [Seesaw, Student sign-in methods](https://help.seesaw.me/hc/en-us/articles/203495019),
  [Seesaw Codes](https://help.seesaw.me/hc/en-us/articles/4424230271501-Seesaw-Codes).)
- Soundtrap for Education: the teacher generates a group code whose activation
  lasts "either 30 days or 60 minutes"; the student sees a preview of the group
  and confirms. Soundtrap warns that a publicly shared code "can jeopardize
  students' safety if strangers receive access".
  (SEARCH: [Soundtrap, invitation code](https://support.soundtrap.com/hc/en-us/articles/4405345652754-Why-can-t-I-share-my-Soundtrap-invitation-code-publicly),
  [Getting started for students](https://support.soundtrap.com/hc/en-us/articles/7268715175186-Getting-started-in-Soundtrap-for-students).)
- Flip (historical): join code or QR, then one of school email, a
  teacher-made username list for students without email, or a guest password.
  (SEARCH: [Microsoft Learn, Guest access](https://learn.microsoft.com/en-us/training/modules/beyond-the-basics-with-flipgrid/3-guest-access),
  [Tennessee Tech guide](https://tntech.edu/citl/tech-services/flip/joining-group.php).)

**Podcast tools: a link, a name, no account.** A Riverside guest opens the
studio link, types a name, sees a guest tag, says whether they are wearing
headphones, and joins. A Zencastr guest joins "through a link without creating
an account or downloading software" on desktop Chrome, Edge, or Brave; on an
iPhone or iPad the guest needs the app. Riverside documents a failure where an
email or calendar client rewrites the invite link and the guest lands in the
wrong role.
(SEARCH: [Riverside, Guest experience on desktop](https://riverside.fm/university-videos/guest-experience-on-desktop),
[Riverside, Guests can't enter with the invite link](https://support.riverside.com/hc/en-us/articles/10190820974621-Guests-can-t-enter-the-studio-with-the-studio-invite-link),
[Zencastr via OBSBOT guide](https://www.obsbot.com/blog/podcast/how-to-record-a-podcast-remotely-with-guests).)

**Roles.** Riverside has host, guest, producer, and audience, each with its own
link. BandLab shows a project's collaborators on the project page and invites
by project link. LibriVox and Off Book LineSync have one responsible person per
production (covered in `08c` §1).
(SEARCH: [Riverside, invites for audience, guest and producer](https://riverside.com/university-videos/how-to-send-invites-for-audience-guest-and-producer-modes),
[BandLab, Navigating the Project Page](https://help.bandlab.com/hc/en-us/articles/4402292152857-Navigating-the-Project-Page).)

### (b) Expectations this creates

- I can join by typing a short code read off a board, by scanning a QR code, or
  by tapping a link, and all three land in the same place.
- Joining asks for the code and a name, and nothing else; no email, no password.
- Before I confirm, I see what I am joining (the play's title and who runs it).
- The code is readable aloud: no look-alike characters, not case-sensitive.
- The person who made the production can see who has joined, remove someone,
  and close or reset the code.
- On a shared device, the next student can take a different part without
  signing anyone out.
- Everyone can see the cast: which parts are taken, by whom, and which are open.
- A part can be reassigned when someone is absent, without losing the takes
  already recorded for it.

### (c) Common failures

- A link that works on a laptop and dead-ends on a phone ("get the app"), or
  the reverse. Zencastr's iOS guests hit this.
- Links mangled by email clients, school link scanners, or chat apps.
- Codes that never expire, posted on a class website (Soundtrap's and Seesaw's
  warnings exist because this happens).
- Codes that expire mid-lesson with no visible way for the teacher to make a
  new one. INFERENCE from Seesaw's one-hour expiry.
- Students typing real full names into a free-text name box that later appears
  on something public. INFERENCE; Kahoot's nickname generator is the
  established answer.
- A cast list that cannot represent "two people share this part" or "one person
  plays three small parts", which is the normal case in a class of 28 with a
  cast of 9. INFERENCE.

---

## 4. Rehearsal and read-through

### (a) The conventions

**Line-learning apps for actors** agree on a small set of features.

- Highlight my lines: "highlight your lines with color markers and instantly
  identify all your lines"
  (SEARCH: [Line Learner & Teleprompter](https://apps.apple.com/app/id6754565517)).
- Hide my lines, in steps: Rehearsal Pro's blackout mode; MyLine's "visible,
  hidden, first word of each line, first letter of each word"
  (SEARCH: [Rehearsal Pro](https://apps.apple.com/app/rehearsal-pro/id1116896197),
  [MyLine](https://apps.apple.com/md/app/myline-app/id6463235632)).
- The other parts are spoken and a gap is left for mine: LineLearner reviews
  describe adding a gap after the partner's line; Learn My Lines has a "Gap
  Mode"; Scene Study mutes one character
  (SEARCH: [LineLearner](https://apps.apple.com/app/linelearner/id368070258),
  [Scene Study](https://apps.apple.com/us/app/scene-study/id406805077)).
- The app listens for the end of my line and goes on: coldRead "listens for the
  final word of your line and starts the next one automatically", on the
  device; reviews say the recognition is uneven
  (SEARCH: [coldRead](https://apps.apple.com/app/coldread/id1264354117)).
- Record different takes on a line, and pause both recording and playback
  (SEARCH: [Rehearsal Pro](https://apps.apple.com/app/rehearsal-pro/id1116896197)).

**Teleprompters.** Three scroll modes are standard: follow my voice
(PromptSmart's VoiceTrack "follows your words... and automatically scrolls the
text at your natural pace", stopping when you pause), a fixed
words-per-minute speed, and manual. Text size, line spacing, and speed are
always adjustable. One app shows a microphone level beside the voice threshold
"so you stop guessing whether voice scroll will trigger".
(SEARCH: [PromptSmart Pro](https://apps.apple.com/us/app/id894811756) and
related App Store listings.)

**Karaoke.** Apple Music Sing animates lyrics "with each syllable"; in duet
view the lines sit on opposite sides of the screen by singer; background vocals
are smaller.
(SEARCH: [Apple, Sing along with Apple Music](https://support.apple.com/en-us/guide/iphone/iphe16e0f316/ios),
[TechCrunch](https://techcrunch.com/2022/12/06/apple-music-is-getting-a-new-karaoke-like-feature-apple-sing).)
KNOWN: karaoke screens show a short lead-in (dots or a bar) before the first
line and after long gaps so the singer knows when to come in.

**Reading accessibility.** Dyslexia Scotland: at least 12 point, larger for
many readers; 1.5 line spacing preferred; "it's letter, word and line spacing
combined, not style, that makes text easier to read"; no single
"dyslexia-friendly font". Ulster University's guide following the British
Dyslexia Association: 12 to 14 point, avoid italics, underline only links.
WCAG 1.4.12 requires that content survive user spacing of 1.5 line height, 2x
paragraph spacing, 0.12 letter spacing, and 0.16 word spacing; WCAG 1.4.4
requires text to resize "up to 200 percent... without loss of content or
functionality".
(SEARCH: [Dyslexia Scotland](https://dyslexiascotland.org.uk/dyslexia-friendly-typed-formats),
[Ulster University](https://www.ulster.ac.uk/accessibility-standards/creating-and-improving-accessible-content),
[W3C, Text Spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing);
READ: [W3C, Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text).)

### (b) Expectations this creates

- My lines look different from everyone else's at a glance, by more than color.
- I can always see the cue: the last line before mine, and who says it.
- I know my line is coming before it arrives (the next speaker is marked, or a
  lead-in is shown).
- The text never moves faster than I read; I can stop it and go back.
- Text size is mine to change, and at the largest size no word is cut off and
  no control is pushed off screen.
- Stage directions are visibly not speech.
- Rehearsing is separate from recording: I can run the scene as many times as I
  like and nothing is kept.
- I can jump to my next line, or to a scene, without scrolling the whole play.

### (c) Common failures

- Auto-scroll on a timer. Every teleprompter that people praise follows the
  voice or the hand; a timer makes a slow reader chase the text.
- Speech-following that stalls on a child's voice, an accent, an archaic word,
  or a noisy room, with no manual way forward. coldRead's mixed reviews are
  this. INFERENCE: 1930s radio vocabulary and Shakespeare will be worse than
  the audition sides those apps are tuned on.
- Lines distinguished only by a hue, which fails for color-blind readers and on
  a projector.
- Italic stage directions in long blocks (the dyslexia guides advise against
  italics).
- Long speeches shrunk to fit a "current line" box instead of wrapped.
- No way to tell a child "you are next" other than the child reading everyone
  else's lines to find out.

---

## 5. Recording a line or take

### (a) The conventions

**The control.** Voice Memos: "Tap the Record button to begin recording", a
Stop button to finish, Pause and "Resume" to continue, "Done" to save.
(READ: [Apple](https://support.apple.com/guide/iphone/make-a-recording-iph4d2a39a3b/ios).)
KNOWN: the Voice Memos button is a red circle that becomes a red rounded square
while recording; Audacity, GarageBand, and Google Recorder also use a red
circle for record; red on a recording screen means "live" in every one of them.
The waveform itself turns red while replacing audio in Voice Memos
(SEARCH: [Apple, Edit or delete a recording](https://support.apple.com/guide/iphone/edit-or-delete-a-recording-iphc9bdaee83/ios)).

**Elapsed time and a moving picture of the sound.** Voice Memos and Google
Recorder draw a live waveform and a running clock for the whole take. KNOWN.

**A level meter that works before recording.** GarageBand: "The In level slider
on the left shows the input level from the microphone", and "If the level turns
red, drag the slider down (or record the part again more softly) to prevent
distortion."
(READ: [GarageBand for iPhone, Audio Recorder](https://support.apple.com/guide/garageband-iphone/chs39283a21/ios).)
Audacity's meter is green to -12 dB, yellow toward -6 dB, red above; "-6 dB" is
"a good maximum signal level to aim for"; a clipping indicator latches after
four consecutive over-range samples and stays lit, as evidence that clipping
happened, not that it is happening now.
(READ: [Audacity manual, Meter Toolbar](https://manual.audacityteam.org/man/meter_toolbar.html).)
Voice Memos has no gain control; its instruction is physical: "move the
microphone closer to or farther from the source to adjust the level".

**Count-in.** Music apps count in by beats: GarageBand's count-in "plays before
recording starts" and is a song setting
(SEARCH: [GarageBand, metronome and count-in](https://support.apple.com/guide/garageband-iphone/chs2a762fad/ios)).
Speech and screen tools count down by seconds: Screencastify shows "a visual
and audible countdown from three" which can be changed or turned off; Camtasia
defaults to 3 seconds; Descript's SquadCast can show all participants a
countdown of up to 10 seconds
(SEARCH: [Screencastify](https://learn.screencastify.com/hc/en-us/articles/360050332833-Edit-the-countdown),
[Descript, SquadCast countdown](https://help.descript.com/squadcast/countdown)).
Three seconds, visible, skippable, is the common default.

**Headphones and echo.** Riverside asks every guest whether they are wearing
headphones. Without them, echo cancellation "stops your mic from picking up
other participants' audio"; without that, "other participants hear an echo, and
the echo is also recorded on their tracks". Headphones are "the most reliable
way". On Riverside's mobile app echo cancellation is always on and cannot be
changed. Descript's rooms are the same: on phones and tablets echo
cancellation "stays on and cannot be disabled".
(SEARCH: [Riverside, echo cancellation](https://support.riverside.com/hc/en-us/articles/5286971557917),
[Riverside, mobile](https://support.riverside.com/hc/en-us/articles/10813778121373-Can-I-change-the-Echo-Cancellation-setting-on-a-mobile-device-or-in-the-Mac-OS-app);
READ: [Descript, Room settings](https://help.descript.com/record/room-settings.md).)
BandLab: wired headphones are about 5 to 10 ms, Bluetooth "about 34 to 300 ms";
it runs a latency test and offers a manual offset.
(SEARCH: [BandLab, Fixing Latency](https://help.bandlab.com/hc/en-us/articles/115002959414-Fixing-Latency),
[BandLab, Bluetooth](https://help.bandlab.com/hc/en-us/articles/360025805834-Fixing-Bluetooth-Distortion-and-Latency).)
INFERENCE: the industry default on a phone is "works without headphones, with
echo cancellation, and sounds better with them". An app that refuses to record
without headphones is stricter than anything a teacher has used, and a class
set of Chromebooks with no headphones is the common case (§11).

**Input choice.** Soundtrap and Riverside let the user pick the input device in
the studio, and Soundtrap's first troubleshooting step is that the wrong input
is selected
(SEARCH: [Soundtrap, audio interface](https://support.soundtrap.com/hc/en-us/articles/205660371-My-audio-interface-is-not-working)).
On phones, apps follow the system route. KNOWN.

**Interruptions.** Apple's design guidance: "if your app supports recording or
other audio-related tasks that people don't want interrupted, you can tell the
system to avoid interrupting the currently playing audio for an incoming call
unless people choose to accept it." An interruption is resumable (a call) or
nonresumable; and an app must not silently reopen a microphone the system
muted, because it "risks invading people's privacy by unmuting the microphone
without their knowledge".
(READ: [HIG, Playing audio](https://developer.apple.com/design/human-interface-guidelines/playing-audio).)
Voice Memos stops when another app plays audio: "If the other app starts
playing audio, Voice Memos stops recording"; users report the same for calls
and work around it with Airplane Mode
(READ: [Apple](https://support.apple.com/guide/iphone/make-a-recording-iph4d2a39a3b/ios);
SEARCH: [Apple Community](https://discussions.apple.com/thread/2719048)).
StoryCorps's tip sheet recommends airplane mode because "a phone call
interrupting your interview can ruin the experience"
(SEARCH: [StoryCorps](https://support.storycorps.org/help-center/how-do-i-prepare-to-record-an-interview-in-the-storycorps-app)).

**Background and lock.** iOS: the Record and Play-and-record audio categories
"can record in the background"; Voice Memos keeps recording in other apps and
shows it in the Dynamic Island
(READ: [HIG, Playing audio](https://developer.apple.com/design/human-interface-guidelines/playing-audio)).
Android: recording that continues off screen needs a foreground service of type
`microphone` with a visible notification, and that service cannot be started
while the app is already in the background
(SEARCH: [Android, foreground service types](https://developer.android.com/develop/background-work/services/fgs/service-types),
[background start restrictions](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)).
Web: capture is tied to a visible page. A WebKit bug records that Safari
capture "only works while the Safari window is visible"; installed web apps
lose the microphone when backgrounded or locked
(SEARCH: [WebKit 204681](https://bugs.webkit.org/show_bug.cgi?id=204681),
[WebKit 226620](https://bugs.webkit.org/show_bug.cgi?id=226620)).
INFERENCE: for a line-by-line recorder the right behavior is not to keep
recording in the background, it is to keep the screen awake while the
microphone is open and to end the take cleanly, and say so, if the app loses
the foreground.

**Retake and undo.** Voice Memos "Replace" records over a chosen stretch.
Trimming is destructive: only a whole deleted recording goes to Recently
Deleted (30 days by default); a trimmed-off part is gone
(SEARCH: [Apple, Edit or delete](https://support.apple.com/guide/iphone/edit-or-delete-a-recording-iphc9bdaee83/ios),
[Apple Community](https://discussions.apple.com/thread/252693790)).
Rehearsal Pro keeps "different takes on lines". KNOWN: GarageBand on iPhone
keeps multiple takes of a section when cycling and lets you pick one.

**Cleanup is non-destructive.** Voice Memos' Enhance Recording "doesn't change
the recording itself, only how it sounds when you play it"
(SEARCH: [MacRumors](https://www.macrumors.com/how-to/enhance-voice-memo-recordings-ios/)).
Descript's edits keep the original files; Studio Sound is one switch
(SEARCH: [Descript, Studio Sound](https://www.descript.com/studio-sound)).
KNOWN: Voice Memos also has Skip Silence as a playback option, again leaving
the file alone.

### (b) Expectations this creates

- Record is a red circle; while recording it is a stop shape, a clock counts
  up, and something on screen moves with my voice.
- Red means recording and nothing else on that screen.
- One control starts and the same control stops; I am never unsure whether it
  is recording.
- I see the meter move before the take starts, so I know the microphone works
  and how loud I am.
- If I am too loud or too quiet, the app tells me in words, with what to do
  (move closer, speak up, back off), because there is no gain knob on a phone.
- There is a short visible lead-in between pressing record and the take
  starting, and I can turn it off.
- Stopping a take immediately offers three things: hear it, do it again, keep
  it.
- Doing it again never destroys the previous take until I say so.
- If a call, an alarm, Siri, or a pulled headphone cable interrupts, the take
  ends cleanly, everything already recorded is kept, and the screen says what
  happened.
- Unplugging headphones mid-scene does not start playing the scene out of the
  speaker into the open microphone.
- The screen does not dim or lock while the microphone is open.
- If I leave the app mid-take, I come back to a truthful state: either still
  recording with a system indicator, or stopped with the partial take kept.

### (c) Common failures

- Recording that looks active but captures nothing: reviewers describe recorder
  apps that "closed and never saved the audio" while an indicator still showed;
  Pixel owners reported Google Recorder "failing to save recordings"
  (SEARCH: [Android Authority](https://www.androidauthority.com/p-3684852/)).
- The first half-second of the line clipped because capture starts after the
  button animation, or the tail cut because silence detection fired on a
  dramatic pause. INFERENCE; this is the usual complaint about
  voice-activated recorders and applies directly to automatic end-of-line
  detection on acted speech.
- Automatic gain and noise suppression pumping the room noise up between
  words; or, with processing off, classroom noise in every take.
- Bluetooth headsets switching the phone into call-quality audio when the
  microphone opens. BandLab documents distortion and latency on Bluetooth.
- A clip indicator that flashes once and is missed. Audacity latches it for
  that reason.
- An interruption that discards the take, or resumes recording without asking.
- Screen lock at 30 seconds on a school iPad during a long pause while the
  group argues about who reads next. INFERENCE.

---

## 6. Reviewing and choosing takes

### (a) The conventions

- Playback is one tap from the take, with a scrubber, and the recording screen
  and the review screen are the same place (Voice Memos, Google Recorder).
  KNOWN.
- Google Recorder shows a transcript beside the audio, searchable, with
  speaker labels on newer Pixels; edits apply to the text, not the audio
  (SEARCH: [Pixel Help, Recorder](https://support.google.com/pixelphone?p=recorder),
  [HearingTracker](https://www.hearingtracker.com/apps/google-recorder)).
- Descript makes the transcript the editing surface: delete a word and the
  audio goes with it
  (SEARCH: [Descript](https://descript.com/tools/audio-editor)).
- Takes are a list under the thing they are takes of, newest first, one marked
  as the chosen one (Rehearsal Pro; GarageBand takes; Logic's take folders).
  KNOWN.
- BandLab and Soundtrap keep revision history of the whole project, so a bad
  choice can be walked back
  (SEARCH: [BandLab, Project Page](https://help.bandlab.com/hc/en-us/articles/4402292152857-Navigating-the-Project-Page),
  [Soundtrap, Restoring project versions](https://support.soundtrap.com/hc/en-us/articles/115002725805-Restoring-project-versions)).
- Deleted recordings go to Recently Deleted for 30 days (Voice Memos).
- In a classroom the teacher reviews before others hear: Seesaw's "New Items
  Require Approval" hides student work until approved, while the student still
  sees their own unapproved post and the teacher's feedback and can resubmit;
  approval can be one at a time or "Approve All"
  (SEARCH: [Seesaw, manage posts](https://help.seesaw.me/hc/en-us/articles/207719593-How-do-I-manage-posts-and-comments),
  [Seesaw, approve in bulk](https://help.seesaw.me/hc/en-us/articles/27160258738957-How-to-approve-posts-individually-and-in-bulk)).

### (b) Expectations this creates

- I can hear my take in the scene, with the line before and the line after, not
  only on its own.
- Each line shows how many takes it has and which one is in.
- Choosing a different take is one tap and reversible.
- Deleting a take asks first or can be undone.
- The whole play has a visible state: which lines are recorded, which are
  missing, which parts are finished.
- A director or teacher can listen through and send one line back for another
  try, to the person who recorded it, with a reason.
- I can hear the play so far at any point, without "exporting" it.

### (c) Common failures

- Takes stored but not discoverable: the newest silently wins and the earlier
  good one cannot be found.
- Review that plays the take alone, so the mismatch in volume or energy against
  the neighboring lines is only heard in the final mix.
- No overview. In a 300-line play nobody can answer "what is left?" without
  scrolling. INFERENCE; LibriVox coordinators keep a spreadsheet for exactly
  this (`08c` §1.1).
- Delete with no undo next to Retake on a small screen.
- Students able to delete or replace each other's takes on a shared device.
  INFERENCE.

---

## 7. Sound effects and music

### (a) The conventions

- **A soundboard is a grid of labeled pads; tap to play.** Riverside's Media
  Board is "a media library that enables you to include sound effects, music,
  and more in your podcast as you record", played "live as you record", with a
  built-in royalty-free library, custom uploads, and a producer who can run it
  for the host
  (SEARCH: [Riverside, podcast soundboard](https://riverside.com/tools/podcast-soundboard)).
- **Music goes under speech automatically.** Audacity's Auto Duck reduces a
  track by a default of -12 dB while a control track is above threshold, with a
  one-second maximum pause before it comes back up
  (SEARCH: [Audacity manual, Auto Duck](https://manual.audacityteam.org/man/auto_duck.html)).
  KNOWN: iMovie, GarageBand for Mac, Descript, and Premiere all offer ducking
  as one switch, on the understanding that the user should not have to draw a
  volume curve.
- **Fade, do not cut.** A school podcasting guide tells students to "use the
  fade out handle or lower track volume so music doesn't overpower voices"
  (SEARCH: [Mason City Schools](https://sites.google.com/masonohioschools.com/dreamcenters/ideas-how-to/tips-advanced-podcasting)).
- **The library is licensed.** Spotify's withdrawn Music + Talk and background
  music features are the cautionary case: the sounds went away with the
  feature (§0).

### (b) Expectations this creates

- I can hear a sound before I place it.
- A placed sound shows where it sits in the script, in words ("door slam,
  after line 14"), not only as a block on a timeline.
- Music is quieter under voices without my doing anything, and I can change how
  much.
- Sounds start and stop with a fade unless they are meant to be abrupt.
- I can record my own sound effect with the same record control as a line.
- Removing or moving a sound never disturbs the voice takes.
- Every stock sound says where it came from.

### (c) Common failures

- Effects far louder than speech. Children pick the loudest sound and use it
  often. INFERENCE; a per-sound level target is the fix and the design already
  names one.
- Music with lyrics or a strong melody under dialogue, left at full level.
- A timeline editor as the only way to place sound, which is the point where
  Audacity and GarageBand lose a novice.
- Previewing a sound on the speaker while a microphone is open in the same
  room.
- Sounds that play in the editor but are missing or mistimed in the export.

---

## 8. Compiling, mixing, and exporting

### (a) The conventions

- **Save is not export, and this is the best-known trap in audio.** An Audacity
  project is "an .aup3 file that only Audacity can open"; the standing forum
  answer is "make sure you are clicking File → Export Audio, NOT File → Save"
  (SEARCH: [Audacity, Saving and exporting](https://support.audacityteam.org/basics/saving-and-exporting-projects),
  [Audacity forum](https://forum.audacityteam.org/t/export-aup3-files-to-mp3-or-wav/123559)).
  Phone recorders avoid it by having no project: Voice Memos saves the moment
  you stop, and "Export a recording to Files" and "Share a recording" are the
  ways out.
- **Loudness has a number.** Apple Podcasts asks for about -16 LKFS, within
  1 dB, true peak no higher than -1 dBFS, measured by ITU-R BS.1770, and
  accepts WAV, FLAC, or MP3. Spotify normalizes to -14 LUFS
  (SEARCH: [Apple Podcasts, Audio requirements](https://podcasters.apple.com/support/audio-requirements),
  [Spotify, Loudness normalization](https://artists.spotify.com/help/article/loudness-normalization)).
- **Uploads show progress and say when it is safe to leave.** Riverside: "leave
  your browser tab open until you see the Successfully uploaded confirmation",
  and if a guest leaves early there is a separate upload page to finish from.
  Zencastr uploads progressively during the session; a guest who left early
  reopens "the same studio on the same device to resume the upload"; the host
  sees each participant's files turn solid when done
  (SEARCH: [Riverside, prepare guests](https://marketing.riverside.com/university-videos/how-to-prepare-guests-to-attend-a-riverside-recording),
  [Zencastr, How Zencastr records](https://support.zencastr.com/en/articles/5452702-how-zencastr-records),
  [OBSBOT guide](https://www.obsbot.com/blog/podcast/how-to-record-a-podcast-remotely-with-guests)).
- **A failed save says what not to do.** BandLab's saving checklist tells users
  not to delete the app or close the browser if a save fails, because the
  unsaved work is only on the device
  (SEARCH: [BandLab, Saving Issues](https://help.bandlab.com/hc/en-us/articles/115002945193-Saving-Issues)).
- **Web formats differ by browser.** Chrome records WebM/Opus by default;
  Safari before 18.4 records MP4/AAC only; Firefox does not accept `audio/mp4`.
  A file recorded in one browser may not play in another unless the app
  converts it
  (SEARCH: [MDN, MediaRecorder.isTypeSupported](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)
  and a third-party guide for the Safari versions).

### (b) Expectations this creates

- There is one obvious action that turns the takes into a finished play, and it
  says what it will make (one audio file, about N minutes).
- Before it runs, it tells me what is missing (unrecorded lines, open parts)
  and lets me go ahead anyway or go fix them.
- While it runs I see progress that moves, and whether I can leave the screen.
- When it finishes I can play the result right there.
- It says where the file is, in the platform's words (Files, Downloads, the
  share sheet), and the file has a human name.
- The file is a format that plays everywhere: M4A or MP3. A teacher should be
  able to attach it to an email or drop it in Google Classroom.
- The finished play sounds even: one voice is not twice as loud as the next,
  and it is as loud as other things on the phone.
- If it fails (storage full, network gone, app closed), the takes are intact,
  the message says what happened, and trying again does not start from zero.
- Changing one take afterward does not require re-recording anything else, and
  the old export is clearly older than the current state.

### (c) Common failures

- An export that only exists inside the app, with no file the user can hold.
- A progress spinner with no percentage on a mix that takes minutes on an old
  iPad or a Chromebook, read as a hang and force-quit.
- The mix runs in a browser tab that the student closes, or on a phone that
  locks.
- A raw extension the school computer cannot play (WebM, FLAC, CAF).
- Uneven loudness between a child recorded on a Chromebook microphone at arm's
  length and one recorded on an iPhone held close.
- Storage: uncompressed takes for a 30-minute play on a 32 GB school iPad.
  INFERENCE; at 48 kHz 24-bit mono, 30 minutes of kept audio is about 260 MB
  before retakes.
- A stale export shared after the play has changed, with nothing marking it
  stale.

---

## 9. Sharing and publishing

### (a) The conventions

- **Private by default, public by choice, and the choice is explained at the
  moment of choosing.** StoryCorps: after recording you may publish to the
  archive, "share it publicly or keep it private", and can test-publish and
  delete
  (SEARCH: [StoryCorps app](https://storycorps.org/participate/storycorps-app/);
  READ: [StoryCorps, Before you record](https://support.storycorps.org/help-center/before-you-record-tips-for-a-trouble-free-recording-experience)).
- **In a class, nothing a student makes is seen by others until the teacher
  approves.** Seesaw recommends leaving approval on; family comments need
  approval too. Flip's moderation held every video and reply "in a holding
  pattern" until the educator switched it from Hidden to Active
  (SEARCH: [Seesaw](https://help.seesaw.me/hc/en-us/articles/207719593-How-do-I-manage-posts-and-comments),
  [Blake School, Flipgrid moderation](https://support.blakeschool.org/hc/en-us/articles/360041191372-Video-Moderation-in-FlipGrid-Hide-Review-and-Activate-Approve-Student-Videos)).
- **The classroom is a walled garden.** Soundtrap for Education is "a protected
  space where only guests invited by teachers can join the project", and states
  that it is designed to comply with COPPA, FERPA, and GDPR
  (SEARCH: [Soundtrap for Education](https://edu.soundtrap.com/what-is-soundtrap-for-education/)).
- **The law.** A child's voice in an audio file is personal information under
  COPPA (`08c` §6.2). The 2025 amendments were published April 22, 2025; the
  FTC did not finalize its proposed school-authorization text and said it will
  keep enforcing under existing guidance, which practitioners read as: a school
  may still consent in place of a parent when the data is used solely for an
  educational purpose
  (SEARCH: [Federal Register 2025-05904](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule),
  [K-12 Dive](https://www.k12dive.com/news/new-coppa-rule-effective-date-2025-ftc/746406/)).
  The app's ruling (neutral age question, publishing confirmations at 13 and
  over, Decision 084) sits inside this; nothing found here contradicts it.
- **Accessibility of the published thing.** WCAG 1.2.1 (Level A) requires an
  alternative for prerecorded audio-only content, in practice a transcript; a
  failure is "the audio does not have a text transcript"
  (SEARCH: [W3C, Understanding 1.2.1](https://www.w3.org/WAI/WCAG22/Understanding/audio-only-and-video-only-prerecorded)).
  INFERENCE: a play made from a script already has its transcript. A published
  ear drama that does not link its script fails a Level A criterion for no
  reason.
- **Links are how sharing happens.** BandLab, Soundtrap, Riverside, and
  StoryCorps all end in a link to a web page with a player, plus a download.
  KNOWN.

### (b) Expectations this creates

- Finishing a play does not publish it. Sharing is a separate, later act.
- Keeping the file (to the device, to Files or Drive) needs no account and no
  internet.
- The publish screen says, before I confirm, who will be able to hear it, where
  it will live, whether it can be taken down, and whose names appear.
- In a class, only the teacher can publish, and students can see that their
  work is waiting for the teacher, not lost.
- No student's full name is attached to a public recording by default.
- A shared link opens in a browser and plays, with no app and no sign-in.
- The shared page shows the script, so the play can be followed by someone who
  cannot hear it.
- Taking it down is findable from the same place I shared it.
- The person recording is told, before they record, if the recording may be
  shared beyond the room.

### (c) Common failures

- A share button that leads straight to a public page.
- Age gates that hint at the right answer, or that ask after the recording is
  made and then strand it.
- Publish controls visible to students that fail with a permission error
  instead of being absent or explained.
- Credits built from the names typed at join, so "Maddie R, Room 12" is on a
  public page. INFERENCE.
- A link that requires the app, or that previews in a chat as a generic card
  with no title.
- No takedown path, or one that is an email address.

---

## 10. Finding your work again

### (a) The conventions

- **It saved itself.** Voice Memos: the recording exists the moment you stop,
  named "New Recording" or with the place name, in a list, newest first, and
  syncs through iCloud if that is on
  (READ: [Apple](https://support.apple.com/guide/iphone/make-a-recording-iph4d2a39a3b/ios)).
- **Recovery after a crash is offered at next launch.** Audacity shows an
  Automatic Crash Recovery dialog with "Recover Selected"; it restores the
  audio to the moment of the crash but not the undo history
  (SEARCH: [Audacity manual, Automatic Crash Recovery](https://manual.audacityteam.org/man/recovery.html)).
- **History you can walk back.** Soundtrap's Time Restore and BandLab's
  revision history
  (SEARCH: [Soundtrap](https://support.soundtrap.com/hc/en-us/articles/115002725805-Restoring-project-versions),
  [BandLab](https://help.bandlab.com/hc/en-us/articles/4402292152857-Navigating-the-Project-Page)).
- **Local by default, backup by choice, and said plainly.** Google Recorder:
  recordings "are only available on your Pixel... and not synced to your Google
  Account unless you choose to turn on backup"
  (SEARCH: [Pixel Help](https://support.google.com/pixelphone/answer/16267698)).
- **Deleted is not gone for 30 days** (Voice Memos Recently Deleted).
- **Deleting the app deletes the work**, and people do it by accident: a
  reviewer "deleted the app when I meant to simply remove it from my Home
  Screen and lost weeks of recordings"
  (SEARCH: App Store review via search summary).

**Shared school devices break "it's on the device".**

- Chromebook managed guest sessions: at sign-out "all local user data is wiped
  from the device". Ephemeral mode erases local user data at every sign-out.
  Guest browsing deletes "files, cookies, website data"
  (SEARCH: [Google, Managed guest session devices](https://support.google.com/chrome/a/answer/3017014),
  [Chromebook Help, guest](https://support.google.com/chromebook/answer/1057090)).
- Shared iPad: a temporary session's volume is deleted immediately at sign-out;
  a signed-in student's data is expected to live in iCloud, and apps declare
  whether their local data may be purged
  (SEARCH: [Apple Platform Deployment, Shared iPad](https://support.apple.com/guide/deployment/dep9a34c2ba2),
  [Apple, Optimizing apps for Shared iPad](https://developer.apple.com/education/shared-ipad)).
- KNOWN: Safari may evict a site's local storage after seven days without a
  visit when the site is not installed to the Home Screen.

INFERENCE: on a school Chromebook in a managed guest or ephemeral session, a
web app that keeps takes only in browser storage loses the whole class's
recording when the bell rings and the lid closes. This is the single most
likely way a class loses work, and nothing on screen will have warned them.

### (b) Expectations this creates

- I never press Save. Every take is safe the moment I stop.
- When I open the app again, the play I was working on is the first thing I
  see, and it opens where I left off.
- After a crash, a dead battery, or a force-quit, every kept take is still
  there; at worst I lose the take in progress.
- I can tell where my work lives: on this device only, or also somewhere else.
- If it is on this device only, the app says so before I rely on it, and gives
  me a way to move or back up the work.
- A production has a name, a date, and a progress state in a list; two plays
  with the same title are distinguishable.
- Deleting a production asks first and can be undone for a while.
- I can pick up on another device what I started on this one, or the app says
  plainly that I cannot.
- A teacher can get back into a class production on Monday from a different
  computer.

### (c) Common failures

- Work kept in memory until an explicit finish step, lost to a crash or a tab
  reload.
- Drafts that exist but are three levels down in a tab the user never opens.
- Silent dependence on browser storage on a device that wipes it.
- A returning user landing on the catalog with no trace of the half-made play.
- An autosaved take that is on disk but orphaned: the index that said which
  line it belonged to was not saved with it. INFERENCE; this is the usual
  shape of "my recordings are gone" after a crash in multi-file recorders.
- No answer to "what happens to our play if this app shuts down?" (§0).

---

## 11. The classroom, stated as constraints

These cut across the stages. Sources as marked; the rest is INFERENCE from the
sourced facts above and from how school periods run.

1. **A period is 45 minutes and about 30 are usable.** Join, permission, and
   casting together have to fit in five minutes or the class never reaches
   recording. Seesaw's design answer is scan, tap your name, go. A play that
   cannot be finished in one sitting must be resumable next period with no
   setup.
2. **Devices are shared and may be wiped.** See §10.
3. **Rooms are loud and there are no headphones.** Teachers are told "you could
   have all students recording in your classroom and accept the fact that there
   will be background noise"; the standard advice is soft surroundings (NPR:
   "a LOT of pillows"), a closet, a hallway, a folding booth, and "don't use
   the built-in microphone" where there is a choice
   (SEARCH: [AVID Open Access](https://avidopenaccess.org/?p=9576),
   [NPR, The surprising secret to great sound](https://www.npr.org/2020/01/31/801729780/the-surprising-secret-to-great-sound),
   [Tech & Learning](https://www.techlearning.com/news/how-to-avoid-background-noise-in-our-podcasts-by-conn-quinn)).
   A recording flow that requires headphones, or that plays cue audio aloud
   from 14 devices at once, does not survive this room.
4. **Chromebooks are the web app.** Whatever the web client cannot do, most
   US classrooms cannot do. Permission troubleshooting has four layers (§1).
5. **Students under 13 cannot be asked for an email**, and teachers expect not
   to be asked to collect one. Code plus pick-your-name is the norm.
6. **The teacher is the moderator and expects to be.** Nothing leaves the room
   without the teacher (§9).
7. **Reading levels vary within one cast.** Text size, spacing, and pace are
   per reader, not per production (§4).
8. **Networks filter.** School filters block unfamiliar domains, websockets,
   and large uploads. An app that needs the network to record a line fails
   where one that needs it only to share does not.
9. **Someone is always absent.** Parts get reassigned mid-production (§3).

---

## 12. The checklist

Each expectation is one sentence an auditor can test on a device. "Universal"
applies to any user; "classroom" matters mainly when a teacher runs a group.

### Stage 1: first run and microphone permission

- **E1** (universal): The system microphone prompt appears only after the user
  presses a control that records, never at launch or on entering a tab.
- **E2** (universal): The permission sentence names what is recorded and why in
  specific words, and on Apple any pre-alert screen has exactly one button that
  is not titled "Allow".
- **E3** (universal): After permission is denied, the record control remains
  visible, states in one sentence that the microphone is off, offers the route
  to turn it on, and reading and listening still work.
- **E4** (universal): A live input meter is visible and moving before the first
  take counts, so the user has seen the microphone work.
- **E5** (universal): When the input is silent for the whole of a take (system
  microphone toggle off, hardware switch, muted input), the app says so instead
  of saving a silent take.
- **E6** (classroom): On a Chromebook with the microphone blocked, the app's
  message distinguishes "this site is blocked" from "this device's microphone
  is off" and says who can fix each.

### Stage 2: choosing what to record

- **E7** (universal): Every script shows its number of speaking parts and an
  approximate running time in minutes before it is opened.
- **E8** (classroom): Scripts can be narrowed by number of parts and by length.
- **E9** (universal): A script can be read in full, with no account, before a
  production is started.
- **E10** (universal): The size of each part (lines or minutes) is visible at
  the moment of casting.
### Stage 3: casting and inviting

- **E11** (universal): A production can be joined by a typed code, a QR code,
  and a link, and all three reach the same screen on a phone, a tablet, and a
  laptop browser.
- **E12** (classroom): Joining requires only the code and choosing or typing a
  name; no email, password, or install is demanded of a student.
- **E13** (universal): The join code has no look-alike characters, is not
  case-sensitive, and is shown large enough to read from the back of a room.
- **E14** (universal): The join screen shows the play's title and who runs it
  before the person confirms.
- **E15** (classroom): The organizer can see who has joined, remove a
  participant, and close or renew the code from one place.
- **E16** (universal): The cast list shows every part as open, taken (by whom),
  or finished, and updates for everyone without a manual refresh.
- **E17** (classroom): A part can be handed to a different person
  mid-production with its existing takes kept.
- **E18** (classroom): On one shared device, a second reader can take over
  without signing out, restarting, or seeing the first reader's account.

### Stage 4: rehearsal and read-through

- **E19** (universal): The reader's own lines are distinguished from all others
  by more than color alone.
- **E20** (universal): The cue line and its speaker are visible whenever one of
  the reader's lines is current, and the reader is shown that their line is
  next before it arrives.
- **E21** (universal): The script never advances on a timer the reader did not
  choose; it can always be stopped, stepped back, and stepped forward by hand.
- **E22** (universal): At the largest system text size, and at 200% in a
  browser, no line is truncated and the record control is still reachable.
- **E23** (universal): A scene can be rehearsed any number of times with
  nothing recorded or kept.
### Stage 5: recording a line or take

- **E24** (universal): The record control is a red circle that becomes a stop
  shape while recording, and red is used for nothing else on the screen.
- **E25** (universal): While the microphone is open, an elapsed-time counter
  and a moving level display are both visible.
- **E26** (universal): A visible lead-in of about three seconds, or an
  equivalent "your line" signal, precedes capture, and the first syllable of
  the line is not cut off in the saved take.
- **E27** (universal): A take that is too loud or too quiet produces a plain
  instruction (move back, come closer, speak up) that stays on screen after the
  take ends.
- **E28** (universal): Stopping a take leaves hear it, record again, and keep
  it one tap away, and recording again does not delete the earlier take.
- **E29** (universal): An incoming call, alarm, voice assistant, or headphone
  disconnect ends the take cleanly, keeps what was recorded, says what
  happened, and never resumes recording without the user's action.
- **E30** (universal): The screen does not dim or lock while the microphone is
  open or a scene is waiting for the reader.
- **E31** (classroom): Recording works without headphones, with the app's own
  cue audio kept out of the take, or the refusal names a workable alternative
  for a room with none.
- **E32** (universal): Leaving the app mid-take and returning shows a truthful
  state, with any partial audio kept or its loss stated.

### Stage 6: reviewing and choosing takes

- **E33** (universal): A take can be played back in context, with the line
  before and after it.
- **E34** (universal): Each line shows how many takes it has and which is
  chosen, and choosing another is a single reversible action.
- **E35** (universal): Deleting a take or a production asks for confirmation or
  can be undone.
- **E36** (universal): One screen shows how much of the play is recorded and
  exactly which lines or parts are still missing.
- **E37** (classroom): The organizer can listen through and return a single
  line to its reader for another try.

### Stage 7: sound effects and music

- **E38** (universal): Any sound can be auditioned before it is placed, and a
  placed sound is described by where it falls in the script.
- **E39** (universal): Music and long sounds are automatically lowered under
  speech in the finished play with no manual volume work, and effects are not
  louder than the voices.
### Stage 8: compiling, mixing, and exporting

- **E40** (universal): One clearly named action makes the finished play, and
  before running it lists what is missing and lets the user proceed or go back.
- **E41** (universal): The result is a standard audio file (M4A or MP3) with a
  human-readable name that the user can save outside the app, and the app says
  where it went.
- **E42** (universal): Compiling shows progress that advances, states whether
  the screen may be left, and finishes with the play ready to hear in place.
- **E43** (universal): The compiled play has consistent loudness between
  readers recorded on different devices.
- **E44** (universal): A failed or interrupted compile leaves every take
  intact, explains the cause, and can be retried.

### Stage 9: sharing and publishing

- **E45** (universal): Completing a play does not share it; saving a file needs
  no account and no network, and publishing is a separate confirmed step that
  says who can hear it, where it lives, and how to take it down.
- **E46** (classroom): In a class production only the teacher can publish or
  share outward, and a student sees that state explained, not an error.
### Stage 10: finding your work again

- **E47** (universal): There is no save step; force-quitting the app
  immediately after stopping a take loses nothing.
- **E48** (universal): On the next launch, the unfinished production is
  offered on the first screen the user sees and reopens at the line they left.
- **E49** (universal): The app states whether a production lives only on this
  device, and where that is true it says so before the user has invested work.
- **E50** (classroom): A production started on a shared or managed device
  survives sign-out and can be reopened next period, by the teacher, from a
  different device.

---

## Not verified

- **Apple's "Handling audio interruptions" developer article** would not load
  as text; the interruption guidance here is from the HIG page, which was read.
- **Smule**: nothing on its headphone prompt, its sync adjustment, or the
  expiry of open calls was found. The only Smule fact here is its move to Oboe
  for latency
  (SEARCH: [Android Developers Blog](https://android-developers.googleblog.com/2022/02/smule-adopts-googles-oboe-to-improve.html)).
- **Scene Partner** as an app by that name was not found; the nearest match is
  a feature inside Cue Line.
- **LineLearner, Rehearsal Pro, coldRead, tableread**: App Store listings and
  reviews through search only. Developer marketing copy, not tested.
- **Zencastr**: its own support article returned 404 on direct fetch; claims
  are from search summaries and a third-party guide.
- **Riverside**: its help center refused direct fetches; claims are from search
  summaries of its own pages.
- **BandLab**: autosave behavior, restore steps, and export formats not found.
  BandLab for Education not researched.
- **Soundtrap**: Time Restore's details (how far back) not read; the article
  titles confirm the feature exists. Autosave and export formats not found.
- **StoryCorps**: the app's recording length limit not confirmed; "40-minute
  conversation" is its own phrase for an interview.
- **Seesaw**: the length limit of its audio tool not found.
- **Google Recorder**: behavior during a phone call and with the screen off not
  found.
- **Material Design**: no dedicated recording pattern was found in Material 3
  guidance; the Android claims here are from developer.android.com platform
  documentation, which is where the binding rules are.
- **COPPA dates**: the June 23, 2025 effective date and April 22, 2026
  compliance date recorded in `08c` §6.2 were not confirmed or contradicted.
- **Karaoke lead-in dots, red-circle-to-square, GarageBand multi-take, Safari
  seven-day storage eviction, admin microphone policy on ChromeOS**: marked
  KNOWN above; none was confirmed by a page in this session.
- **Review mining**: no systematic read of App Store or Play reviews for
  BandLab, Soundtrap, or Anchor was done; the "lost recording" examples are
  individual reviews surfaced by search and show that the complaint exists,
  not how common it is.
