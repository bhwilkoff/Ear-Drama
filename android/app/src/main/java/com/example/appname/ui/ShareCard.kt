package com.example.appname.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.appname.plays.JoinCore
import com.example.appname.plays.QrCore
import com.example.appname.ui.theme.Spacing
import kotlin.math.floor

/** How a share card is set: stacked in a sheet, beside the code in a screen's corner, or large for a room to read. */
enum class ShareCardStyle { Sheet, Corner, Room }

/**
 * The share card (PLAYS-DESIGN §12.1 rule 2a, ANDROID-DESIGN §4.19): how anyone else gets in. The address to type, the
 * code set large in groups, a QR code of the link, and Share link through the system share sheet. One component for a
 * reading (the room's Here sheet, the shared screen's corner) and a class (Show code, the casting board). [qr] is the
 * QR code's side. A corner has no button, and a TV has no share sheet.
 */
@Composable
fun ShareCard(
    address: String,
    code: String,
    url: String,
    title: String,
    modifier: Modifier = Modifier,
    style: ShareCardStyle = ShareCardStyle.Sheet,
    qr: Dp = 208.dp,
    wide: Boolean = false,
) {
    val context = LocalContext.current
    val room = style == ShareCardStyle.Room
    val corner = style == ShareCardStyle.Corner
    val words: @Composable () -> Unit = {
        Text(address, style = if (room && wide) MaterialTheme.typography.displaySmall else if (room) MaterialTheme.typography.headlineSmall else MaterialTheme.typography.titleMedium, textAlign = if (corner || wide) TextAlign.Start else TextAlign.Center)
        Text(
            JoinCore.grouped(code),
            style = MaterialTheme.typography.displaySmall.let {
                it.copy(fontSize = if (room) it.fontSize * (if (wide) 2.5f else 1.5f) else it.fontSize, lineHeight = TextUnit.Unspecified, letterSpacing = 3.sp, fontFeatureSettings = "tnum")
            },
            maxLines = 1,
            softWrap = false,
            modifier = Modifier.semantics { contentDescription = JoinCore.spoken(code) },
        )
        if (!corner && !LocalIsTelevision.current) OutlinedButton(onClick = { context.shareLink(title, url) }) { Text("Share link") }
    }
    if (corner || wide) {
        Row(modifier, horizontalArrangement = Arrangement.spacedBy(if (wide) Spacing.S8.dp else Spacing.S3.dp), verticalAlignment = Alignment.CenterVertically) {
            QrImage(url, "QR code for $address", Modifier.size(qr))
            Column(verticalArrangement = Arrangement.spacedBy(if (corner) 0.dp else Spacing.S2.dp)) { words() }
        }
    } else {
        Column(modifier, verticalArrangement = Arrangement.spacedBy(Spacing.S2.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            QrImage(url, "QR code for $address", Modifier.size(qr))
            words()
        }
    }
}

/** A link as a QR code: black on white in both themes, with its quiet zone, because a camera reads nothing else. Whole pixels a module, so no seam shows. */
@Composable
fun QrImage(url: String, description: String, modifier: Modifier = Modifier) {
    val code = remember(url) { QrCore.encode(url) } ?: return
    val runs = remember(code) { QrCore.runs(code) }
    Canvas(modifier.semantics { contentDescription = description; role = Role.Image }) {
        drawRect(Color.White)
        val box = code.size + 2 * QrCore.QUIET
        val unit = floor(minOf(size.width, size.height) / box).coerceAtLeast(1f)
        val left = floor((size.width - unit * box) / 2) + QrCore.QUIET * unit
        val top = floor((size.height - unit * box) / 2) + QrCore.QUIET * unit
        for ((x, y, w) in runs) drawRect(Color.Black, Offset(left + x * unit, top + y * unit), Size(w * unit, unit))
    }
}
