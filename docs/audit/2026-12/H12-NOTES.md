# H12 notes: the sound pack

The board, the Sound part, performed cues and the mix exist on every platform; the pack they read did not.
This is the pack: what the clients expect, where it comes from, how it is built, checked and published, and the
one line each client needs once it is up. The code is the spec (js/sound-core.js `readManifest`,
apple/Core/Plays/SoundBoard.swift `readManifest`, android .../plays/SoundCore.kt `readManifest`); where
docs/research/design/B32-sound-board.md §5.2 disagreed it was corrected in the same commit.

## 1. What the clients expect (read from the code)

- `sounds.json`, `format: 1`, `pack`, `built`, `categories[{id, title, bytes}]`, `cues[]` with `id, title, category,
  tags, kind (effect|ambience|music), ms, loop, file, bytes, sha256, lufs, peak, source{name, page, file, maker},
  license{id, url, evidence, checked}`. A cue is refused unless its license is CC0-1.0, PDM-1.0 or US-pre-1926, it has
  an http evidence URL and a `YYYY-MM-DD` checked date, a source name and page, no URL on freesound.org, sonniss.com
  or bbcrewind, a relative `file`, a 64-hex sha256 and `ms > 0`. Categories with no listed cue are dropped.
- Files sit beside the manifest (`new URL(cue.file, manifestURL)`), are checked against `sha256` after download and
  again before use, stored as `audio/mp4` (web Cache Storage `ed-sounds-1`; Apple `Application Support/Sounds/<pack>/`;
  Android `noBackupFilesDir/sounds/`). The mix lifts each cue by `gain(lufs, peak, target)` to -19 LUFS (effects)
  or -20 (music), held at -1 dBFS (js/plays-core.js `SOUND_DEFAULTS`).
- "Mine" is the person's own sounds, never in the pack. No client sets a size budget; B32's acceptance is 15 MB.

## 2. The pack as built (2026-12-19)

`python3 tools/build_sound_pack.py` (stdlib + ffmpeg) from `catalog/editorial/sound_sources.json` into
`build/sound-pack/` (gitignored; the cache is `build/sound-pack-cache/`).

- **120 cues, 10.3 MB**, 15 categories: Doors 11, Footsteps 7, Weather 8 (rain, wind, thunder), Fire and shots 7,
  Telephones 5, Bells 7, Clocks 4, Crowds 8 (applause, murmur, laughter), Animals 12 (horse whinny, dog, wolf, sheep,
  rooster, cat, gull, dove, loon, birdsong, crickets), Vehicles 10 (car, moped, motorbike, steam engine, train, plane,
  siren), Water and glass 9, Around the house 9, Machines 7, Places 6 (room tones, street, market, fountain), Music 10.
  83 effects, 27 loops, 10 music openings.
- **Sources**: 70 PDSounds.org recordings as filed on Wikimedia Commons (PD-author, license read from the Commons
  API; one US Fish and Wildlife Service recording, PD-USGov); 37 OpenGameArt CC0 (page license field read); 13
  archive.org CC0 (`licenseurl` read): the Auldhame telephone set and Musopen's Chopin (Aaron Dunn).
- **Files**: AAC-LC mono 48 kHz 64 kbps `.m4a`, 0.1 to 20 s, an effect's edge silence trimmed, a bed looped by a 0.5 s
  crossfade, set to the lane's loudness through at most 10 dB of limiting (80 of 120 within 1.5 dB of target; the
  peakiest stay quieter and their `lufs` says so), decoded peak at or below -1 dBFS. Chrome decodes all 120 with
  lengths within 0.5 ms of `ms` (headless, muted).
- **Titles** come from the source's own file names (`Door close 1`, `Closing an old door`, `Chopin, Prelude Op. 28
  no. 24`); 22 rows clean a truncated or run-together name (`title` in the row). Tags are an editor's search words
  plus the title's words.
- **Refused or left out**: Freesound (its API terms; the clients refuse the host) and Commons files credited to it or
  to Soundsnap; archive.org uploads re-posted from Pixabay, Mixkit or BigSoundBank (`cl0udn0te`, `peacefl0wer`:
  "copyright free" is not CC0); the "Crank" movie ringtone (a film's sound); OpenGameArt's "rain-and-thunders"
  (the uploader no longer has the source); the USC Sunset Editorial item (owner question 3 of B32 still open); BBC.
- **Gaps**: horse hooves (the only good set is CC-BY; the Sound part performs them, coconut shells as in radio), a
  gavel, a crackling hearth bed with a real flame roar (two crackle sounds only), purpose-made orchestral stings
  (piano openings stand in). Owed before publishing: a hand listen of all 120 (no audible test here; voices may be
  audible in the crowd and street beds, which is their point; no file was heard).

## 3. Checks

`python3 tools/test_sound_pack.py` (run by tools/test_web.sh): every source row passes the gate; the manifest (the
built pack, else the fixture with its planted rows) goes through the web parser in Node with nothing refused; 0.1 to
20 s, 15 MB, category bytes, decoded peak, each file's bytes and sha256; every key the builder writes is read by name in
SoundBoard.swift and SoundCore.kt; mutants (no license, no evidence, refused host, CC-BY, over budget, a source row
without evidence, a CC-BY row, a freesound URL) all fail. Seen to fail: a source row stripped of evidence, a cue
stripped of license, a wrong sha256, a renamed Kotlin/Swift key, the decoded-peak check on the earlier build (4 cues
over full scale).

## 4. Hosting and publishing

Owner 2026-11-19: "We are using archive.org for storage, not cloudflare." GitHub Release assets send no CORS, so the
web could not read them; archive.org does (measured 2026-12-19: `Access-Control-Allow-Origin: *` on the `/download`
302 and on the storage node). So: one archive.org item, **`eardrama-sounds-1`** (free as of 2026-12-19), CC0 at item
level with each file's own license in `LICENSES.md` and `sounds.json`; a changed pack is a new item (`-2`), never an
overwrite.

    python3 tools/build_sound_pack.py
    python3 tools/publish_sound_pack.py                 # dry run (default): what goes up
    python3 tools/publish_sound_pack.py --upload        # S3 API, files first, manifest last, then read back

The S3 keys are read from the login Keychain as `eardrama:IA_S3_ACCESS_KEY` / `eardrama:IA_S3_SECRET_KEY`. Today they
exist only as Worker secrets (tools/secrets.sh `put-file`), which cannot be read back, so the main session first puts
them in the Keychain (from https://archive.org/account/s3.php, signed in as the project's account) with the same
`security -i` pattern `kc_put` uses. **Manifest URL: `https://archive.org/download/eardrama-sounds-1/sounds.json`.**

## 5. The one line each client needs (NOT made: set only after the upload reads back)

- Web: `js/config.js` line 26, `sounds: { manifest: null },` becomes
  `sounds: { manifest: 'https://archive.org/download/eardrama-sounds-1/sounds.json' },` (the web already reads it
  from config; `?sounds=` stays a local-only override).
- Apple: `apple/Core/Plays/SoundStore.swift` line 197, `static let manifestURL: URL? = nil` becomes
  `static let manifestURL: URL? = URL(string: "https://archive.org/download/eardrama-sounds-1/sounds.json")`.
- Android: `android/app/src/main/java/com/example/appname/plays/SoundStore.kt` line 188,
  `val MANIFEST_URL: String? = null` becomes `val MANIFEST_URL: String? = "https://archive.org/download/eardrama-sounds-1/sounds.json"`.
- Then: the comments beside each ("Null until the owner rules"), WEB-DESIGN §4.16 item 14a "The pack is a source
  that may be absent", and the platform docs' matching lines say the pack is configured; PARITY "The sound board"
  notes the library on all three.
