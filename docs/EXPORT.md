# Export

Human-Shaped principle 11: a person can take their own data with them. Ear
Drama builds the files on the device and hands them to the platform's own
share or save sheet. Nothing is uploaded, and no account is needed.

| Platform | Where | How |
|---|---|---|
| Web | Library, the "Export my data" and "Export history (CSV)" buttons | `js/export.js`; the browser's download |
| iOS, iPadOS, macOS | Library, Account, "Export my data" and "Export history (CSV)" | `apple/Core/Account/DataExport.swift`, `apple/Shared/ExportViews.swift`; `ShareLink` of a temporary file |
| Android | Library, "Export my data" | `android/.../data/DataExport.kt`, `ui/ExportRow.kt`; the system's save sheet (`CreateDocument`) |
| Apple TV | n/a | the TV has no share or save sheet; the same data is one tap away on a phone |

## The JSON file

`ear-drama-YYYY-MM-DD.json`, the same keys on every platform (`format` 1):

- `app`, `format`, `exportedAt` (ISO 8601)
- `history[]`: `episode`, `title`, `seriesName`, `airDate`, `listenedAt`, `positionSeconds`, `durationSeconds`
- `following[]`: `series`, `name`
- `queue[]`: `position`, `episode`, `title`, `seriesName`, `airDate`
- `takes[]`: `production`, `title`, `created`, and `takes[]` with `id`, `lineID`, `created`, `chosen` (plus `part` and `seconds` on the apps), and `sound`, the production's sound cues exactly as `production.json` keeps them (B32, Decision 091), when it has any, and `range` (`{from, to}`, two line ids) when the production is one scene (PLAYS-DESIGN §2.12, 2026-11-26). The recordings' audio is not in the file; it stays in the app.
- `marks[]` (PLAYS-DESIGN §2.10, Decision 076 S5): every script mark on the device, one row a mark: `script`, `title`, `revision`, `line`, `start`, `end` (offsets into the line's printed words), `kind` (`highlight`, `underline`, `breath`, `pause`, `beat`, `note`), `text` (the marked words; empty for a point mark), `hue` (a highlight's), `label` (a beat's), `note` (a note's), `created`, `updated`. Web, iOS, iPadOS, macOS (`MarkStore.exportRows`, `DataExport.marks`) and Android since 2026-11-15. A mark a revision could not place is exported as stored.

- `ink[]` (PLAYS-DESIGN §2.10 rule 1, iPad Pencil ink): one row a line that has ink: `script`, `title`, `revision`, `line`, `strokes` (the count), `width` (the text column's width in points the strokes' units are measured in) and `drawing` (the line's `PKDrawing` data, base64: the whole ink, so nothing is lost and it can be read back). Chosen over a bare count so an export is a complete copy of the person's own work; the data is in the line block's coordinates, so it does not depend on a page. iOS, iPadOS and macOS (`InkStore.exportRows`, `DataExport.ink`); the web and Android hold no ink and omit the key. Ink a revision could not place is exported as stored.

- `scripts[]` (PLAYS-DESIGN §13, Decision 088.3): the scripts the person added, the last one changed first: `id`, `title`, `source` (`Added by you`), `created`, `done`, and `lines[]` in the castable shape (`id`, `kind`, `role` and `parts` for a speech, `source` for the rest); a script not yet Done has no line ids, and a line with no part has `kind` `open`. The web, Apple and Android since 2026-11-24 (`OwnScripts.exportRows` on each). One cast by ear has `source` `Automatic transcript` and its `episode`. One its person shared has `shared`, the time (the web since R4-5, 2026-11-24). A script someone else brought is in the production they shared, not here. The class export (docs/WORKER.md) gains each own script's `lines` from the teacher's app the same day, on the web.

- `ownSounds[]` (B32 §3.4 item 4, WEB-DESIGN §4.16 item 14a): the sounds the person recorded or brought for the Sound part, which live only on that device and are never synced, uploaded or published: `id` (what a production's `sound` block names in `src.own`), `name`, `created` (ISO 8601), `from` (`recorded` or `file`), `seconds`, `bytes`, and `wav`, the sound itself as a base64 16-bit 48 kHz mono WAV, so the export is a whole copy of the person's own work (the ink precedent above). The web and Apple (`OwnSoundStore.exportRows`, iOS-DESIGN §4.15) since 2026-11-26; Android since its board (B32 batch D, 2026-11-26), the WAV as stored there, 24-bit 48 kHz mono. Apple stores own sounds as FLAC (the take format) and writes the WAV only into the export.
- `radio` (Decision 093, RADIOS-DESIGN §8.3): the three radio keys as the device stores them, `{ on, pin, last }` (`ed.radio.on`, `.pin`, `.last`; `on` a boolean, the others a radio id or empty). Always present, Off by default; the DEBUG/`?radio=` doors are never exported. The web, Apple and Android since 2026-11-29.

A field the device does not know is `null`, never invented. An empty library
exports empty lists, not an error.

## The CSV file

`ear-drama-history-YYYY-MM-DD.csv`, one row a listened episode, newest first:
`episode,title,seriesName,airDate,listenedAt,positionSeconds,durationSeconds`.
Cells with a comma, quote or line break are quoted, quotes doubled; lines end
`\r\n`.

## Checks

`js/export.test.js`, `apple/Tests/DataExportTests.swift`, `apple/Tests/InkTests.swift`,
`android/.../data/DataExportTest.kt`, `android/.../plays/MarksCoreTest.kt`.
