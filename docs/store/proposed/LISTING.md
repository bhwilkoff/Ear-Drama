# Store listing words: draft for the owner

**Status: DRAFT, not approved, nothing submitted.** Decision 060: the agent
drafts store and asset words; the owner approves; nothing reaches a listing
unapproved. `tools/asc_listing.py` sends these words as they stand, so it runs
only after that approval. Words redrafted 2026-12-25 (bible B16); counts read
that day from the live catalog, library, and sound pack. Lengths are checked by
`tools/test_store_listing.py`.

Rules the words keep: never "public domain" for an unclaimed recording
(Decision 055), or anywhere in a field; no "first" about radio drama, and never
that it "died" (BIBLE §4.3); "Stations" is the place, "on the air" is not; no
superlatives the app cannot show; no feature a platform lacks (PARITY.md); US
English.

---

## Shared facts (the source for every line)

| Fact | Value | Source |
|---|---|---|
| Episodes and series served | 68,787 and 3,925 (*check*: they move with each publish) | eardrama.org/data/manifest.json, 2026-12-25 |
| Plays | 1,186: 1,182 stage, 4 radio | eardrama.org/data/plays/library/index.json, 2026-12-25 |
| Sounds | 120, in 15 categories | archive.org `eardrama-sounds-1/sounds.json`, 2026-12-25 |
| Performing a sound | record a sound effect yourself at its line (web, iPhone, iPad, Mac, Android; built, *check* on devices before submitting) | PARITY "A performed cue" |
| Price, ads, account | Free, no ads, signing in optional | Decisions 057, AGENTS.md |
| Stations | a past evening rebuilt on its own clock; gaps shown as gaps | Decision 058, PARITY "Radio" |
| Recording | record a play part by part on one device | Decision 059, PARITY §3 |
| Sleep timer | ends the episode or fades over 10 seconds | Decision 062 |
| Transcripts | archive.org's automatic transcripts, labeled as such, where they pass the gate | Decision 058 |

---

## App Store (iOS, iPadOS, macOS, tvOS)

On the owner's positioning (memory "dual purpose"): the app is for exploring
old-time radio AND making new ear dramas from scripts, with equal weight.

**Name** (30 max): `Ear Drama`

**Subtitle** (30 max): `Hear old radio. Make new drama`

Subtitle options for the owner: "Hear old radio. Make new drama" (30); "Classic radio. New audio drama" (30); "Listen to and make audio drama" (30); "Radio drama to hear and make" (28).

**Promotional text** (170 max):
> Ear Dramas, past and present: More than 60,000 old-time radio episodes to hear, and more than 1,100 plays to read and record with friends. Free, with no ads.

**Description:**
> Ear Drama is a home for radio drama and audio drama: stories made to be heard. Listen to old-time radio, then make new ear dramas yourself from real scripts.
>
> LISTEN
> • More than 60,000 old-time radio episodes from the Internet Archive's collections, in thousands of series with air dates, networks, and casts where the records carry them.
> • Stations plays a real broadcast evening at the hour it aired, rebuilt from the day's listings. Where a program does not survive, Ear Drama says so instead of filling the gap.
> • Search titles, people, and air dates, and filter by genre, decade, and network.
> • A sleep timer that ends with the episode or fades out, your place saved as you listen, and downloads for the car or a flight.
>
> MAKE
> • More than 1,100 plays, for the stage and for radio, in a script reader built for performers: turn pages, follow your part, highlight, underline, and write notes.
> • Record your part line by line in the script. Retake any line, and hear it in the scene.
> • Do the sound effects too: choose from 120 sounds, or perform one yourself and record it at its line.
> • Until someone records a part, a device voice reads it, so you can rehearse alone. That voice is never saved.
> • Invite friends to a shared production: each person records their own part on their own device, and the play comes together as one ear drama.
> • Read along: the script follows the voices as an ear drama plays.
>
> Free, with no ads. No account is needed; signing in is optional and syncs your listening and your shared productions.
>
> Recordings with no known rights claim are removed on request: eardrama.org/takedown

**Description, tvOS** (Apple TV has no script reader or studio; it plays and reads along):
> Ear Drama is a home for radio drama and audio drama: stories made to be heard. Listen to old-time radio, then make new ear dramas yourself from real scripts.
>
> LISTEN
> • More than 60,000 old-time radio episodes from the Internet Archive's collections, in thousands of series with air dates, networks, and casts where the records carry them.
> • Stations plays a real broadcast evening at the hour it aired, rebuilt from the day's listings. Where a program does not survive, Ear Drama says so instead of filling the gap.
> • Search titles, people, and air dates, and filter by genre, decade, and network.
> • A sleep timer that ends with the episode or fades out, your place saved as you listen.
>
>
> EAR DRAMAS YOU MAKE
> • Plays recorded with Ear Drama on iPhone, iPad, and Mac play here too, with the script alongside as the voices speak.
>
> Free, with no ads. No account is needed; signing in is optional and syncs your listening.
>
> Recordings with no known rights claim are removed on request: eardrama.org/takedown

**Keywords** (100 max, comma-separated, no spaces after commas):
`old time radio,OTR,radio drama,audio drama,radio plays,scripts,foley,record,acting,theater`

**Category**: Entertainment (secondary: Education). *Owner's call.*

---

## Screenshot captions

**1.3.12 set, 2026-12-22:** the live 1.0.133 compositions frame for frame (seven touch frames with Stations at 5,
Mac five with the LISTEN/MAKE pairs, Apple TV five, header and search), recaptured on Debug 1.3.12: iPhone 12 and
iPad Pro 12.9 light, this Mac (window only) and Ben Bedroom dark, muted, make-flow doors in APP_SCRATCH; composed by
`tools/store_art.py` into `docs/store/app-store/<slot>/`. Gunsmoke and Dragnet are gone (hidden 2026-12-19): Now
Playing is Suspense, "Sorry, Wrong Number", and the series page is Yours Truly Johnny Dollar. The Mac's first LISTEN
pane is Search (Mac Home leads with this Mac's own Resume rows). The Duo slot was not reshot (the owner was using the
Duo). Play: `docs/store/play/en-US/graphics/phone-1,2`.

Drafted 2026-11-16 for 1.0.133, for the owner to review. The words on the
store images: each frame is a real capture from a real device (DEBUG launch
doors, signed out, history reset), set on the On Air dark page with one
caption. `tools/store_art.py` holds these strings and builds every slot from
`build/store-shots/raw/`; change a caption there and re-run it. Slots 1 to 3
pair a listening screen (LISTEN) with a making screen (MAKE), so both halves
are in the three thumbnails most shoppers see.

**iPhone, iPad, iPhone Duo** (seven frames; iPad and Duo use the same set):

| # | Caption | Screens | Fact behind it |
|---|---|---|---|
| 1 | Hear Old Radio. Make New Drama. | Home (on the air) · Record (Today's Scene) | the subtitle |
| 2 | Press Play. Then Press Record. | Now Playing (Gunsmoke, "Billy the Kid") · the studio (The Philanderer, Charteris's part, a device voice on Grace) | player and studio as built |
| 3 | 60,000+ Episodes. 1,100+ Plays. | Gunsmoke's series page · the reader (Hamlet, "To be, or not to be", Hamlet's part) | 73,642 episodes (manifest 2026-11-15); 803 plays |
| 4 | Rehearse With Device Voices | Hear the Cast in the reader ("Device voice · THE VOICE") | device voices read unrecorded parts, never saved |
| 5 | A Real Evening of Radio, Rebuilt | Stations ("Tonight in 1947") | Decision 058 |
| 6 | Follow Your Part, Line by Line | the reader with Charteris's lines marked | reader as built |
| 7 | A Sleep Timer for Bedtime | Now Playing with the sleep timer's choices | Decision 062 |

**Mac** (five frames): 1 to 3 as above; 4 "A Real Evening of Radio, Rebuilt"
(Stations); 5 "Follow Your Part, Line by Line" (the reader).

**Apple TV** (five frames; the TV has no reader or studio): 1 "Old-Time Radio,
On the Air Tonight" (Home); 2 "60,000+ Episodes to Hear" (a series); 3 "Lean Back
and Listen" (Now Playing); 4 "A Real Evening of Radio, Rebuilt" (Stations); 5
"Find a Show by Genre and Decade" (Browse). A read-along frame ("Ear Dramas,
With the Script Alongside") waits for the first published ear drama: today only
a DEBUG stand-in can draw that panel.

**Product page header and search results asset** (iOS 27): "Hear Old Radio.
Make New Drama." in the art safe area, between Now Playing and the studio
(header), or beside them (search).

## Google Play

The words are the files in `docs/store/play/en-US/`: `title.txt`,
`short_description.txt`, `full_description.txt`, and `release_notes_first.txt`.
They are kept there only, so the two cannot drift.

---

## Privacy answers (both stores) *check before submission*

- Without signing in: no data collected by Ear Drama (listening history stays
  on the device). *Check:* no analytics or crash SDK in any client.
- Signed in: an account identifier from Apple or Google (no email, no name
  stored, Decision 063) and listening history, queue, and follows, linked to the
  account, used only for sync; deletable in the app and at the web deletion page.
- Sharing a play or a class (optional): the name shown, and recordings. A take
  passes through the server to the director's or teacher's device and is not
  stored there; a play the person publishes goes to the Internet Archive,
  public under CC0. Reports, blocks, and a script's own words are also sent.

---

## Open for the owner

1. The redrafted descriptions, keywords ("foley" in place of "stage plays"),
   and Play short description.
2. Category: Entertainment or Education first.
3. Whether the take-down address belongs in the description.
