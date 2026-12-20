# H11 port notes: a script from a Word, OpenDocument, RTF, HTML or PDF file

The web is the model: `js/script-import.js` (the readers), `js/own-ui.js` (`readFile`, the door), tests
`js/script-import.test.js`, gate `tools/web_fit_own.py`. The rule is PLAYS-DESIGN §13 item 2.

## The contract (every platform)

- Output is plain text as if pasted: **a paragraph or line break is a newline; a tab is a tab; a table row is one line, its cells (trimmed, a cell's paragraphs joined by a space) joined by a tab; nested tables stay inside their cell.** Bold, italic, comments, headers, footers, footnotes, tracked deletions and pictures are left out. Never correct a word. Trailing spaces per line go; no-break spaces become spaces; four or more newlines in a row become three.
- The text lands in the Script field exactly as pasted (title from the file name if the Title is empty; "Replace the text?" if there is text), then the existing proposal runs. No part found: Next still continues to the parts page (all lines No part).
- Refusals, one sentence each: over 5 MB "That file is over 5 MB." (checked on the size before reading); a ZIP that is not a Word/OpenDocument file, a cut-short or corrupt one, or an entry that inflates past 32 MB "That file could not be read."; no words after reading "There are no words."; a plain text file as today ("That file is too long.", "That is not a text file.").
- Kind is found by bytes first (`%PDF`, `{\rtf`, `PK` then the entry `word/document.xml` or `content.xml`), the name after (.html, .htm; a doctype in the first 512 bytes).
- Door: Open a file takes .txt .fountain .md .docx .odt .rtf .html .htm; a drop and a paste of a file do the same.

## Apple (iOS, iPadOS, macOS; `apple/Core/Plays/OwnStore.swift`, the Add a script view)

- **PDF**: PDFKit reads it natively: `PDFDocument(url:)`, then `pdf.string` (or page by page, `page.string`, joined by a newline). If `pdf.isLocked` or the string is empty (a scan): "Copy the text from the PDF and paste it." Document picker types add `.pdf`.
- **.docx / .odt**: no package (ZIPFoundation is one). Read the ZIP in Core with Foundation: find the end record (`0x06054b50`) from the end, the central directory (`0x02014b50`; name length at +28, extra at +30, comment at +32, method at +10, packed size at +20, size at +24, local offset at +42), the local header (`0x04034b50`; name length +26, extra +28; data after 30 + both). Method 0: the bytes; method 8: raw deflate, which `Compression` reads as `COMPRESSION_ZLIB` over `NSData.decompressed(using: .zlib)` only with a zlib wrapper, so for the raw stream call the C `compression_decode_buffer` with `COMPRESSION_ZLIB` (that algorithm is raw deflate; it takes no header). Bound the output at 32 MB. Then read `word/document.xml` or `content.xml` with `XMLParser` (a delegate with the same rules as `fromWordXml` / `fromOdfXml`: `w:p` close = newline, `w:t` text only, `w:tab`, `w:br`/`w:cr`, `w:tc` cells with a tab, `w:tr` newline; skip `w:instrText`, `mc:Fallback`, `w:rPr`, `w:pPr`; ODF `text:p`/`text:h`, `text:line-break`, `text:tab`, `text:s text:c`, `table:table-cell`, skip `office:annotation`, `text:note`, `text:tracked-changes`; collapse ODF whitespace runs).
- **.rtf**: `NSAttributedString(data:options:[.documentType: .rtf], documentAttributes: nil).string` (on macOS and iOS; main thread not required for RTF, required for HTML), then the same cleanup (`\u{2028}`/`\u{2029}` to newline, no-break space to space). Words are the attributed string's; table cells arrive as tab-separated paragraphs.
- **.html**: `NSAttributedString` with `.documentType: .html` and `.characterEncoding: String.Encoding.utf8.rawValue` runs WebKit's importer and must be on the main actor; it is slow for large pages. Acceptable under the 5 MB cap; run it in a `Task { @MainActor in }` with the same refusals. Alternatively port `fromHtml` (50 lines) for identical output across platforms, which is preferred: the golden fixtures in `js/script-import.test.js` then apply to Swift as written.
- Port the tokenizer readers rather than using `NSAttributedString` if byte-for-byte parity with the web is wanted: the fixtures (`DOCX_BODY`, `ODT`, `RTF`, `HTML` in the test with their `*_WANT`) are the golden cases. Add a parity guard that reads those strings out of the JS test (as the own-core goldens are shared).
- Words: the three sentences above, in the same place as the other `OwnUI` refusals.

## Android (`android/.../plays/OwnScripts.kt`, the Add a script screen)

- **Picker**: `ActivityResultContracts.OpenDocument` with MIME types `text/plain`, `text/markdown`, `text/html`, `application/rtf`, `text/rtf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.oasis.opendocument.text`, `application/pdf` (so a PDF can say why), plus `*/*` fallback checked by extension and bytes.
- **.docx / .odt**: `java.util.zip.ZipInputStream` over `contentResolver.openInputStream(uri)`; walk entries to `word/document.xml` or `content.xml`; read up to 32 MB (count while copying; refuse past it). Parse with `android.util.Xml.newPullParser()` (`XmlPullParser`, namespaces off so names are `w:p`) applying the rules above; never `DocumentBuilder` (memory).
- **.rtf**: small tokenizer as `fromRtf` (groups, control words with optional number and one space, `\'hh` bytes decoded with the `\ansicpg` charset, `\uN` with `\uc` skip, skip destinations listed in `RTF_SKIP`). No Android RTF reader exists.
- **.html**: `XmlPullParser` is not an HTML parser; port `fromHtml` (or `Jsoup`: a package, so no). Do not use `Html.fromHtml` (it keeps spans, drops structure).
- **PDF**: cannot be read: `PdfRenderer` only draws pages. A PDF file chosen says "Copy the text from the PDF and paste it." and the Script field takes the paste.
- Size: check `OpenableColumns.SIZE` (or the bytes read) against 5 MB before reading.

## Parity row (for PARITY.md, owner to add)

"A script from a Word, OpenDocument, RTF or web-page file": web yes (H11); Apple and Android later (this file); PDF: Apple reads (PDFKit), web and Android say "Copy the text from the PDF and paste it."
