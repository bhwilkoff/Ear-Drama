package com.example.appname.ui

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.withStyle
import com.example.appname.plays.ScriptReading

/** A script line's runs as text, the italic ones italic; [style] adds what a screen sets apart, such as a muted direction. */
fun printed(runs: List<ScriptReading.Drawn>, style: (ScriptReading.Drawn) -> SpanStyle = { SpanStyle() }): AnnotatedString = buildAnnotatedString {
    runs.forEach { run ->
        val base = style(run)
        withStyle(if (run.italic) base.merge(SpanStyle(fontStyle = FontStyle.Italic)) else base) { append(run.text) }
    }
}
