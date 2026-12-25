# History of radio drama, and what it gives Ear Drama

Researched 2026-12-25 (Mountain Time). Each source is marked:

- **[read]**: I opened the page or file and the claim is in it.
- **[snippet]**: from a search result summary only. Unverified until opened.
- **[memory]**: not checked. Do not put it on screen.
- **[repo]**: from this repository or its local catalog copy.

Wikipedia is used for dates. Before a date goes into the product, take it from the catalog's data or a primary source.

The app never shows AI-written prose. The summaries below are for builders. Text for people comes from data, a short label, or a quoted human passage (§4).

---

## 1. The history

### 1.1 Before radio: listening to the stage

- Clément Ader's telephone relay from the Paris stage was first shown at the 1881 International Exposition of Electricity. The Compagnie du Théâtrophone sold the service from 1890 to 1932. Home subscribers paid a yearly fee and a charge per evening. Marcel Proust subscribed in 1911. [snippet] <https://en.wikipedia.org/wiki/Th%C3%A9%C3%A2trophone>
- Why it matters: people paid to hear theater at home decades before broadcast drama.

### 1.2 First broadcast plays, 1921–1929

| Date | Event | Source |
|---|---|---|
| 1921 | KDKA (Pittsburgh) airs *A Rural Line on Education*, sometimes called the first radio drama. | [read] <https://en.wikipedia.org/wiki/Radio_drama> |
| Aug 3, 1922 | WGY (Schenectady) tries a full stage play on air (Eugene Walter's *The Wolf*). Weekly plays by the WGY Players follow from September. | [read] date and troupe, same page; [snippet] title: <https://gremsdoolittlelibrary.blogspot.com/2024/08/the-wgy-players.html> |
| Early 1923 | Original radio plays air in Cincinnati, Philadelphia, and Los Angeles. | [read] <https://en.wikipedia.org/wiki/Radio_drama> |
| Jul 25, 1923 | *A Midsummer Night's Dream* on the BBC's London station, 2LO. | [read] same |
| Jan 15, 1924 | BBC airs Richard Hughes's *A Comedy of Danger*, set in a dark Welsh coal mine. "First play written for radio" is disputed. Do not claim "first." | [read] date; [snippet] dispute: <https://eprints.goldsmiths.ac.uk/34648/> |
| Oct 1924 | France's *Marémoto*, a shipwreck play, is kept off the air because its distress calls might be believed. | [read] <https://en.wikipedia.org/wiki/Radio_drama> |
| 1925 | Radio drama begins in Japan and Poland. | [read] same |
| 1926 | Gordon Lea publishes *Radio Drama and How to Write It* (London). | [read] <https://archive.org/details/dli.ministry.19530> |
| 1927–28 | Gosden and Correll distribute *Amos 'n' Andy* on discs to other stations, an early form of syndication. Two white actors voiced Black characters. The app already has a no-recommend flag for racist caricature. | [read] <https://en.wikipedia.org/wiki/Amos_%27n%27_Andy> |

### 1.3 Networks

A network was a set of stations joined by telephone lines. It sent one program to all of them at once.

| Network | Began | Note |
|---|---|---|
| NBC Red | Nov 15, 1926 | |
| NBC Blue | Jan 10, 1927 | Sold in the 1940s; became ABC in 1945 |
| CBS | Sep 18, 1927 | |
| Mutual | Sep 29, 1934 | Run by its member stations together |

[read] <https://en.wikipedia.org/wiki/Old-time_radio>. The Blue Network and ABC dates are also in `docs/research/evenings.md` §2 [repo].

The catalog already folds these names by air date (`catalog/tools/networks.py`; contract `series.network`) [repo].

### 1.4 Who paid: sponsored and sustaining

- A **sponsor** bought the time and often the whole program. An advertising agency frequently produced it.
- A **sustaining** program had no sponsor. CBS's 1946 glossary: one "supported wholly by the network or station and offered gratuitously in the public service". [read] CBS, *Radio Alphabet*, <https://archive.org/details/radioalphabet00colurich>
- Sustaining time was where experiments lived. Examples: the Columbia Workshop (CBS, 1936–43 and 1946–47) and *The Mercury Theatre on the Air*, which began July 11, 1938 as a sustaining program. [read] <https://en.wikipedia.org/wiki/The_Mercury_Theatre_on_the_Air>
- *Suspense* shows the whole cycle: sustained by CBS for two years, then Roma Wines (1944–47), a short sustained stretch in 1948, then Auto-Lite. [read] <https://en.wikipedia.org/wiki/Suspense_(radio_drama)>
- Sponsors often named the show: *Lux Radio Theatre*, *The A&P Gypsies*. [read] <https://en.wikipedia.org/wiki/Old-time_radio>
- "Soap opera" comes from the soap makers who sponsored daytime serials. [read] *Radio Alphabet*

### 1.5 Live, twice

- Network prime-time shows were performed live, often twice: once for the East and again for the West, because of time zones. [read] <https://en.wikipedia.org/wiki/Old-time_radio>
- The trade word was **repeat**: "The second presentation of a regular studio program for those stations not served by the original broadcast, usually due to time differences." [read] *Radio Alphabet*
- So one air date can have two real, different performances. The collector's "East Coast" and "West Coast" versions are not duplicates. [memory] for those two collector labels.
- The networks banned recorded programs until the late 1940s. Bing Crosby pushed them to tape after 1947. [read] <https://en.wikipedia.org/wiki/Old-time_radio>
- Sound effects were made live, on cue. What is now called Foley began in radio drama. [read] <https://en.wikipedia.org/wiki/Foley_(filmmaking)> (the sound chapter covers this).

### 1.6 The golden age, about 1935–1950

The "golden age" is a later name. The dates below are run dates, all [read] from the program's or person's English Wikipedia article (`en.wikipedia.org/wiki/<title>`).

| Program | Run | Why it matters |
|---|---|---|
| *One Man's Family* (Carlton E. Morse) | 1932–59 | Long family serial |
| *Vic and Sade* (Paul Rhymer) | 1932–44, later intermittently | Quiet two- and three-voice comedy; good model for small casts |
| *The Jack Benny Program* | 1932–55 | Comedy |
| *Lights Out* (Wyllis Cooper, then Arch Oboler) | 1934–47 | Horror built on sound |
| *Lux Radio Theatre* | 1934–55 | Hour-long adaptations: Broadway plays first, then films. Moved to Hollywood in 1936, with Cecil B. DeMille as host until 1945 |
| *Fibber McGee and Molly* | 1935–59 | Sitcom |
| *Columbia Workshop* | 1936–43, 1946–47 | CBS's laboratory |
| *The Fall of the City* (Archibald MacLeish) | Apr 11, 1937 | First American verse play written for radio; Welles and Burgess Meredith |
| *The War of the Worlds* (Mercury Theatre) | Oct 30, 1938, 8 PM ET | The story of mass panic is greatly exaggerated; newspapers inflated it |
| *I Love a Mystery* (Morse) | 1939–44, 1949–52 | Adventure serial |
| *Suspense* | 1940–62 | Thriller anthology. "The Hitch-Hiker" (Lucille Fletcher; Welles) aired Sep 2, 1942. "Sorry, Wrong Number" (Fletcher; Agnes Moorehead) aired May 25, 1943 |
| *Inner Sanctum* (Himan Brown) | 1941–52 | Horror, 526 episodes |
| *Theatre Guild on the Air* | from 1945 | Broadway plays on radio |
| *Quiet, Please* (Cooper) | 1947–49 | Intimate fantasy, narrator-led |
| *Escape* | 1947–54 | High adventure |
| *Our Miss Brooks* | 1948–57 | Sitcom |
| *X Minus One* | 1955–58 | Science fiction |

People to know: Orson Welles, Norman Corwin (*We Hold These Truths*, Dec 15, 1941; *On a Note of Triumph*, May 8, 1945), Arch Oboler, Lucille Fletcher, William N. Robson, William Spier, Himan Brown, Carlton E. Morse, and, for daytime serials, Irna Phillips and Anne Hummert. [read]

**Catalog note:** the owner has hidden some series on rights grounds (Gunsmoke, Dragnet, Superman, Dr. Who, The Twilight Zone; ruling 2026-12-19). This chapter does not propose featuring them. [repo]

**The evening.** Families gathered around the set in the evening. The schedule was built from quarter hours and half hours, with station identification between programs. [read] <https://en.wikipedia.org/wiki/Old-time_radio>; *Radio Alphabet*, "station break". Daytime belonged to serials; late afternoon to children's adventure serials with sponsor premiums [read]. Ear Drama's Stations evenings already rebuild real nights from a Washington newspaper grid (`docs/research/evenings.md`) [repo].

### 1.7 War and Armed Forces Radio

- *Command Performance* was first produced March 1, 1942. The Armed Forces Radio Service was set up May 26, 1942. At its 1945 peak it made about 20 hours of original programming a week. [read] <https://en.wikipedia.org/wiki/Old-time_radio>
- It sent programs overseas on discs. Commercials were often cut out first. [read] <https://en.wikipedia.org/wiki/Transcription_disc>
- Many shows survive only, or first surfaced, as AFRS copies. They often have new titles and their own disc numbers. A *Suspense* collector note says recent finds of missing episodes have been AFRS versions. [snippet] <https://sites.google.com/view/missingsuspense>
- The local research catalog marks about 5,150 recordings `AFRS` or `AFRTS`. [repo] `catalog/out/next/radio-catalog.sqlite`, copy dated Oct 22, 2026.

### 1.8 Transcription discs and tape: why anything survives

- An **electrical transcription** (ET) was a disc made for broadcast and never sold. Most were about 16 inches across and ran at 33⅓ rpm. Stations usually leased them. [read] <https://en.wikipedia.org/wiki/Transcription_disc>
- From late 1934, lacquer discs could be played back at once. Broadcasters called them "acetates," though they were not acetate. Glass replaced aluminum cores in World War II. Some discs played from the inside out. [read] same
- Many broadcasts were recorded as **reference copies** for sponsors and networks, even while recorded programs were banned from air. [read] <https://en.wikipedia.org/wiki/Old-time_radio>
- Discs that collectors saved are a main reason 1940s broadcasts survive. The Library of Congress holds more than 300,000 AFRTS discs. [read] <https://en.wikipedia.org/wiki/Transcription_disc>
- By early 1949 network shows had largely moved to tape. [read] <https://en.wikipedia.org/wiki/Old-time_radio>
- Survival is uneven. Some long prime-time series are nearly complete; many shorter shows and serials have only a handful of episodes. [read] same
- Later, hobbyists copied and traded shows on reel tape, then cassette, then MP3. That chain explains wrong dates, duplicate copies, speed errors, and upload-style file names. [snippet] <https://radiogoldin.library.umkc.edu/Home/History>; the last clause is [memory].

### 1.9 Decline, 1950–1962

- Television passed radio in the 1950s, and music formats took over stations. [read] <https://en.wikipedia.org/wiki/Old-time_radio>
- The last four daytime network dramas ended Nov 25, 1960. [read] same
- *Suspense* and *Yours Truly, Johnny Dollar* ended Sep 30, 1962. This is the usual closing date. It is the end of an era, not of radio drama. [read] <https://en.wikipedia.org/wiki/Radio_drama>

### 1.10 Revivals in the United States

| Years | Program or company | Source |
|---|---|---|
| 1964–65 | *Theater Five* (ABC), short daily plays | [read] <https://en.wikipedia.org/wiki/Theatre-Five> |
| 1970– | ZBS Foundation (Thomas Lopez), full-cast audio | [read] <https://en.wikipedia.org/wiki/ZBS_Foundation> |
| 1972–1990s | *Earplay* (NPR; produced at WHA), playwrights including Albee and Mamet, in stereo | [read] <https://en.wikipedia.org/wiki/Earplay> |
| 1974–82 | *CBS Radio Mystery Theater* (Himan Brown) | [read] <https://en.wikipedia.org/wiki/CBS_Radio_Mystery_Theater> |
| 1981 | *Star Wars* on NPR Playhouse | [read] <https://en.wikipedia.org/wiki/Radio_drama> |
| 1984– | L.A. Theatre Works records stage plays | [read] <https://en.wikipedia.org/wiki/L.A._Theatre_Works> |

### 1.11 United Kingdom

- The BBC, a public broadcaster, had no sponsors. [memory]
- It formed a Drama Repertory Company in 1939–40. It opened the Light Programme (1945) and Third Programme (1946). [read] <https://en.wikipedia.org/wiki/Radio_drama>
- *The Archers* began in 1951 (first national run) and is the world's longest-running drama. [read] <https://en.wikipedia.org/wiki/The_Archers>
- *Journey into Space* (Charles Chilton) began Sep 21, 1953. [snippet]
- Dylan Thomas's *Under Milk Wood* first aired Jan 25, 1954, with Richard Burton as First Voice. [snippet] <https://www.wikipedia.com/wiki/1954_in_radio>
- *The Hitchhiker's Guide to the Galaxy* began Mar 8, 1978, in stereo, with heavy studio effects work. [snippet]
- British words differ: "programme," "producer" often meaning director, "effects" or "spot effects," "signature tune." [memory]

### 1.12 Canada

- Andrew Allan became CBC's national drama supervisor in 1943. His anthology *Stage* began in January 1944 and ran until 1955. An estimated 6,000 plays were produced in over 100 CBC series from 1944 to 1961, more than half original. [snippet] <https://thecanadianencyclopedia.ca/en/article/english-language-radio-drama>
- *Nightfall*, CBC horror, July 1980 to June 1983. [read] <https://en.wikipedia.org/wiki/Nightfall_(radio_series)>
- CBC stopped producing radio drama in 2012. [read] <https://en.wikipedia.org/wiki/Radio_drama>

### 1.13 Australia and New Zealand

- Grace Gibson came from Texas to Sydney in 1934 to sell American serials on disc. She set up Grace Gibson Radio Productions in 1944. By 1978 it had made tens of thousands of quarter hours (NFSA says about 40,000). [snippet] <https://www.nfsa.gov.au/stories/articles/grace-gibson>
- *Blue Hills* ran 1949–76, 5,795 episodes. ABC ended radio drama production in late 2012. [read] <https://en.wikipedia.org/wiki/Radio_drama>
- Radio New Zealand still broadcasts drama. [read] same

### 1.14 Other traditions

- **Germany: Hörspiel** ("hearing play"). A large living form, with more than 500 new plays a year from 1945 to 1960. [read] <https://en.wikipedia.org/wiki/Radio_drama>
- **Latin America: radionovela**, melodrama in chapters, later displaced by the telenovela. [read] <https://en.wikipedia.org/wiki/Radionovela>
- **Japan:** radio drama from 1925; "drama CDs" today. **India:** *Hawa Mahal* on All India Radio's Vividh Bharati. **Norway:** Radioteatret from 1926. [read] <https://en.wikipedia.org/wiki/Radio_drama>

### 1.15 Audio fiction today

- Podcasts let independent makers publish without a network, a fixed length, or a time slot. [read] <https://en.wikipedia.org/wiki/Radio_drama>
- *Welcome to Night Vale* began in 2012, presented as a town's community radio show. [read] <https://en.wikipedia.org/wiki/Welcome_to_Night_Vale>
- Big Finish (UK) sells full-cast audio plays. [read] <https://en.wikipedia.org/wiki/Big_Finish_Productions>
- Today's names: **audio drama** and **audio fiction** (both common), **audiobook** (usually one narrator reading; not the same thing), **full cast**, **actual play** (improvised game recordings), **chat show** (not fiction). [memory] for the last three distinctions.

### 1.16 The stage lineage of reading plays aloud

- A **read-through** or **table read** is the cast reading the script together, usually seated, early in a production. [read] <https://en.wikipedia.org/wiki/Read-through>
- **Readers theater** performs with scripts in hand and no costumes or sets; the voice carries the story. It is also called "theater of the mind" and "play readings." [read] <https://en.wikipedia.org/wiki/Readers_theater>
- Early radio drama was mostly stage plays at the microphone (WGY, *Lux*, *Theatre Guild on the Air*). The handbooks of the time argued that a stage play needs changes to work by ear. Lea's book is one (§4).
- Ear Drama's Record section sits exactly here: stage text, read aloud, made to work by ear.

---

## 2. Their words

*Radio Alphabet* (CBS, 1946) is the main source, marked **RA**. [read] <https://archive.org/details/radioalphabet00colurich>

| Term | Plain meaning | Who says it | Today, and will a beginner know it? | Source |
|---|---|---|---|---|
| sustaining (sustainer) | A show with no sponsor, paid for by the network | 1930s–50s networks | Unknown to beginners | RA |
| sponsor | The advertiser who paid | Period and today | Known | RA |
| cooperative program | One network show, sold to a different local sponsor in each area | 1940s trade | Unknown | RA |
| hitch-hike | A short extra ad for the sponsor's other product, after the show | Agencies | Unknown (and you may hear one on a recording) | RA |
| station break | The gap between programs where the station names itself | Period and today | Mostly known | RA |
| repeat | A second live performance for another time zone | 1930s–40s | Today "repeat" means a rerun. Misleading | RA |
| hiatus | A summer break, usually eight weeks, when a sponsor dropped out | Trade | Known word, narrower meaning | RA |
| one shot | A single program, not part of a series | Trade | "One-off" today | RA |
| signature, theme | The music or sound that identifies a show | Trade | "Theme" known; "signature" not | RA |
| bridge | Music or effect linking two scenes | Directors, sound | Unknown in this sense | RA |
| cliff hanger | A serial episode that stops at high suspense | Trade and public | Known | RA |
| soap opera | Daytime serial drama (from soap sponsors) | Then patronizing | Known | RA |
| cold dramatics | A sketch with no music | Trade | Unknown | RA |
| electrical transcription, e.t., platter | A broadcast recording on disc | Stations | Unknown | RA; Transcription disc article |
| audition | A tryout of performers **or a whole program** under broadcast conditions | Trade, collectors | Beginners think only of actors. An "audition" recording is a pilot that may never have aired | RA; [snippet] collector lists |
| rehearsal (recording) | A recording of a run before air | Collectors | Word known; that one can be listened to is not | [snippet] |
| air check | A recording made off the broadcast | Stations, collectors | Unknown | [memory] |
| AFRS copy, AFRTS copy | Armed Forces rebroadcast, usually without the ads | Collectors | Unknown | §1.7 |
| network version | The copy as it went out on the home network | Collectors | Unknown | [snippet] <https://sites.google.com/view/missingsuspense> |
| encode, upgrade | A particular MP3 made from a source; a better-sounding copy | Collectors | Unknown | [memory] |
| log | The record of what aired; collectors' list of a series' broadcasts | Stations, then collectors | Unknown in this sense | RA ("LOG") |
| certified set | An OTRR collection checked against its log | OTRR | Unknown | [repo] `docs/research/01-content-sources.md` §1.2 |
| run | The span a series was on the air | Today | Known | |
| anthology | A new story and characters each week | Trade and today | Some beginners need it | |
| serial / series | Continuing story / complete story each time | RA: serial is "any series of radio programs telling a continued story" | Often confused | RA |
| on the nose | Ended exactly on the planned second | Studio | Known idiom, studio origin not known | RA |
| stretch | Slow down to fill time | Studio | Unknown in this sense | RA |
| dead air | Silence, on purpose or by accident | Both | Known | RA |
| live | Performed now, not a recording | Both | Known | RA |
| transcribed | "This program is transcribed": recorded earlier | Announcers | Today's "transcribed" means written out. A real trap near the app's transcripts | RA; [memory] for the announcement |
| Hörspiel, radionovela | German radio play; Latin American radio serial | Those countries | Unknown to many | §1.14 |

Mark for UI: never use **transcription** alone to mean a disc. Ear Drama already uses "transcript" for text.

---

## 3. What history helps a listener, and where it comes from

A series or episode page should answer four questions: When did this air? Who paid? What kind of copy is this? What else survives?

### 3.1 Derived from data (no writing needed)

| Fact | From | State |
|---|---|---|
| Weekday of an air date | `episodes.air_date` | Derivable today for every full date |
| Network | `series.network`, `episodes.network` | Shown |
| Sponsor on that date | OTRRpedia dated sponsor runs | Shown when covered |
| **Sustaining** on that date | The same runs say "Sustained"; `sponsors.py` drops it on purpose | Not published |
| **Time slot** (day, time, length, network, over dated ranges) | `program_runs` in the pipeline database | Not published. Local copy (Oct 22, 2026): 4,821 runs for 1,030 series; 745 series have both day and time [repo] |
| Years that survive | `year_counts` | Shown (run strip) |
| Broadcasts that aired versus survive | Contract lists `series.canonical_episodes` | I found no code that fills it. Check before using |
| AFRS rebroadcast, incomplete copy | `recordings.variant`, `partial` | Labeled in Versions |
| Audition, rehearsal | Titles; `variant` has only 2 "rehearsal" rows locally | Partly: titles keep "(audition)" |
| Same night on the radio | Air date | Shipped ("That night on the radio") |
| AFRS alternate titles | `episodes.aka` | Published |

Cautions:

- A time slot is **Eastern time** as a source logged it. Confirm the source's zone before showing a time. A run's "day" can be a list ("M,W,F").
- Some local rows look dirty (a one-day run coded "M,Su"). Dry-run the field across all series before publishing.
- "Sustaining" may be shown only when a dated run says so. No sponsor row does not mean sustaining.
- "X of Y survive" needs a log with every broadcast. Where the log lists only surviving shows, the count is false. `docs/research/evenings.md` warns that OTRR's run data is survivor-biased [repo].

### 3.2 Not derivable

Why a show mattered, how it was made, anecdotes. Use the existing sourced About text (`series.about_text`, from Wikipedia with a credit), or a quoted passage from §4. Do not write it.

---

## 4. Passages the app could quote

US rule: works published in 1930 are public domain in the US as of Jan 1, 2026. [read] <https://cspd.law.duke.edu//publicdomainday/2026/>. 1931 works follow on Jan 1, 2027.

Check every quotation against page images before shipping. The text below is from scanned-text (OCR) files.

### 4.1 Gordon Lea, *Radio Drama and How to Write It* (London: George Allen and Unwin, 1926)

Scan: <https://archive.org/details/dli.ministry.19530> [read]. Status: public domain in the US (published 1926). UK and other status: **unknown** (depends on the author's death date, which I did not find).

> "Anything that is conceivable in his imagination is capable of complete expression and interpretation to the imagination of his world. If he wishes to set his play in the heart of a buttercup, the imagination of his hearer will provide the setting." (pp. 39–41)

> "Let each listener endue the voices of the radio-players with the ideal appearance the character suggests to his mind, and let him in his mind clothe the character accordingly."

> "In the radio-play, the listener has merely the suggestion that the setting is a forest, and at once his imagination supplies the ideal setting. He visualizes any forest he knows, or his favourite wood…" (chapter "The Listener's Part," about p. 68)

> "Everything that is necessary for the listener to know for the full appreciation of the play is in the dialogue, and sound-effects are only brought into service to help atmosphere."

Note: the language is of its time ("his"). Quote exactly and credit with the year.

### 4.2 CBS, *Radio Alphabet* (New York: Hastings House, 1946)

Scan: <https://archive.org/details/radioalphabet00colurich> [read]. Status: **likely public domain, not confirmed.** It carries a 1946 copyright notice for CBS. The Internet Archive marks it `NOT_IN_COPYRIGHT` without showing a renewal search. My search of the Stanford renewals database found no renewal. Before shipping quotes, check the 1973–74 Catalog of Copyright Entries renewals.

Short definitions, if cleared:

> REPEAT: "The second presentation of a regular studio program for those stations not served by the original broadcast, usually due to time differences."

> SUSTAINING PROGRAM: "one supported wholly by the network or station and offered gratuitously in the public service by the station or network."

> SIGNATURE: "The musical number or sound effect which regularly identifies a program."

> BRIDGE: "A definite music or sound effect cue linking two dramatic scenes."

### 4.3 Not yet usable

- Dixon, *Radio Writing* (Century, 1931): in copyright until Jan 1, 2027, unless it lapsed earlier; I did not check renewal. <https://worldradiohistory.com/Bookshelf/Education/Radio-Writing-Dixon-1931.pdf> [read title and copyright page]
- Max Wylie, *Radio Writing* (1939): **renewed** (R380249, 1966). Do not quote at length. The file name on worldradiohistory says 1930; the book says 1939. [read]
- Abbot, *Handbook of Broadcasting* (2nd ed.): a renewal is on record (R443718). Do not use. [read search result]
- US government radio scripts (Department of Agriculture, Office of Education) are generally public domain as federal works. Check each for outside authors. Example on archive.org: *The Neglected Crop* (USDA radio drama, 1928), `neglectedcroporf1928unit`. [read listing only]

---

## 5. What this means for Ear Drama

Checked against `PARITY.md` and the catalog contract. Already shipped, so not proposed: network and sponsor on Detail, About text, run strip, "That night on the radio," Voices, Stations evenings, period radios, "Armed Forces Radio rebroadcast" and "Incomplete copy" labels.

| # | Surface | Change | Kind | Why | Size |
|---|---|---|---|---|---|
| 1 | Series page | **Broadcast history**: rows from `program_runs`, such as "1943–1947 · CBS · Thursdays, 8:00 PM · Roma Wines." Collapsed under the head. Hidden when empty. Needs a pipeline publish and a data dry run first | Data, function, design | This is the schedule as listeners lived it (§1.4–1.6) | L |
| 2 | Episode page, Now Playing | Add the weekday to the date ("Tuesday, May 25, 1943"). Add the time only when a dated run covers it | Copy | A date becomes a night | S (weekday), M (time) |
| 3 | Episode and series facts line | Show "Sustaining" where a dated run says so, with the meaning one tap away ("No sponsor. The network paid.") | Data, copy | The missing sponsor is a real fact about experimental radio (§1.4) | S |
| 4 | Versions list, episode page | One **copy kind** label per recording: Network broadcast (only with evidence), Armed Forces rebroadcast, Audition, Rehearsal, Incomplete. Each label opens a one-line meaning. Keep East and West performances as separate versions when a source says which | Data, copy | A listener needs to know which performance they hear (§1.5, §1.7, §2) | M |
| 5 | All apps and website | **Radio words**: a small glossary, opened by tapping a term where it appears (not a new tab). Definitions quoted from §4.2 once cleared, otherwise short plain labels a person writes and signs off | Function, copy | Beginners lack these words; no prose pages needed | M |
| 6 | Series page | "Surviving" line: "118 of about 940 broadcasts survive" **only** where a complete log exists, naming the log. First find out why `canonical_episodes` is not filled | Data, copy | Survival is uneven (§1.8) and it changes how people value an episode | M |
| 7 | Script reader, Record, classes | An epigraph slot for a period quotation with author, book, and year, on the writing or sound screen it speaks to (Lea on sound and setting). Never decorative, never on Home | Copy | Human teaching text from the time (§4.1) | S |
| 8 | Recording studio, finished drama | Show the running time against a broadcast half hour ("27:40 of 29:30"), as an option. Use "Ran long" or "On the nose" only as quiet labels | Function, copy | Live radio was timed to the second (§1.6, §2) | S |
| 9 | Finished drama | Optional "repeat": record a second full take set of the same production and keep both, labeled First and Repeat | Function | Period casts performed twice; it invites practice and comparison | L |
| 10 | Play page (Record) | Link "Heard on the radio" when the catalog has an episode adapting the same play, matched by title **and** author credit, never title alone | Data, function | *Lux* and the *Theatre Guild* put stage plays on air (§1.16); hear one, then make one | L |
| 11 | Website, classes | A dated timeline, 1881 to today, each entry a date, a name, and a source link, plus "Hear it" where the catalog serves that broadcast | Design, data | Context for teachers without written essays. Entries come from §1 after primary checks | M |
| 12 | Browse, search | Treat "sponsor" as a filter or searchable fact once runs are published (search by sponsor is already noted in PARITY) | Function | "Roma Wines" and "Auto-Lite" are how collectors and period listeners knew shows | S |
| 13 | Store listing, website copy | Use both "radio drama" and "audio drama." Say "old-time radio" for the archive. Do not say radio drama "died" in 1962 or claim any "first" | Copy | Names differ by era and country (§1.9, §1.15) | S |

Order by value for effort: 2 (weekday), 3, 4, 1, 5.

---

## 6. Not verified, or open

- Which time zone `program_runs.time` uses, and how clean those rows are. Counts come from the local catalog copy of Oct 22, 2026, not the current published build.
- Why `canonical_episodes` is in the contract but not, as far as I found, in the builder.
- Renewal status of *Radio Alphabet* in the printed Catalog of Copyright Entries. UK status of Lea.
- Collector terms marked [memory] or [snippet]: air check, encode, upgrade, network version, East and West versions. A check against OTRR's own definitions page would settle them.
- WGY, Théâtrophone, Canada, Grace Gibson, *Under Milk Wood*, and *Journey into Space* details marked [snippet].
- No primary source opened for BBC, CBC, or Australian history. The Old-time radio article was read in part (first 100,000 characters).
- Latin America, India, and Japan are covered thinly.
