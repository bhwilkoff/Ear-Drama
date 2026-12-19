package com.example.appname.plays

private const val MIX_NAME_LIMIT = 80
private const val MIX_NAME_FALLBACK = "Ear Drama"
private val MIX_NAME_FORBIDDEN = "\\/:*?\"<>|".toSet()

/**
 * The name a recorded ear drama's file leaves with (Decision 100, PLAYS-DESIGN §2.14 item 6): the title without the characters a
 * file name cannot hold and without control characters, cut to 80, "Ear Drama" when nothing is left, then a dot and [ext].
 * One function per platform; the cases are catalog/tests/golden/mix_file_name.json.
 */
fun mixFileName(title: String, ext: String): String {
    val kept = title.filter { it.code >= 0x20 && it !in MIX_NAME_FORBIDDEN }.take(MIX_NAME_LIMIT)
    return "${kept.ifEmpty { MIX_NAME_FALLBACK }}.$ext"
}
