package com.example.appname.ui

import android.content.Context
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import com.example.appname.plays.PartID
import com.example.appname.plays.PlayScript
import com.example.appname.plays.PrintPage
import com.example.appname.plays.PrintPages
import com.example.appname.plays.SeatCardLayout
import java.io.FileOutputStream
import java.util.Locale

/** Print (PLAYS-DESIGN §2.17): [PrintPages] lays the pages out; this draws them as a PDF for the system print dialog. */
object ScriptPrint {
    /** Courier's advance is 0.6 em: 72 columns at 11 points are 475 points, inside A4 and Letter. */
    private const val SIZE = 11f
    private const val LEADING = 14f

    fun render(pages: List<PrintPage>, paper: SeatCardLayout.Paper): PdfDocument {
        val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.BLACK
            textSize = SIZE
            typeface = Typeface.MONOSPACE
        }
        // Android's monospaced face is not Courier: set it to the same 0.6 em.
        ink.textScaleX = SIZE * 0.6f / ink.measureText("M")
        val left = (paper.width - PrintPages.WIDTH * SIZE * 0.6f) / 2
        val top = (paper.height - (PrintPages.HEIGHT + 2) * LEADING) / 2
        val doc = PdfDocument()
        pages.forEachIndexed { n, page ->
            val p = doc.startPage(PdfDocument.PageInfo.Builder(paper.width.toInt(), paper.height.toInt(), n + 1).create())
            page.lines.forEachIndexed { i, line -> if (line.isNotEmpty()) p.canvas.drawText(line, left, top + i * LEADING + SIZE, ink) }
            p.canvas.drawText(page.foot, left, top + (PrintPages.HEIGHT + 1) * LEADING + SIZE, ink)
            doc.finishPage(p)
        }
        return doc
    }

    /** The names this device holds beside this script's parts: the latest ear drama of it that names anyone. */
    fun cast(store: com.example.appname.plays.ProductionStore, scriptId: String): Map<PartID, String> {
        for (production in store.productionsOf(scriptId).sortedByDescending { it.created }) {
            val named = production.parts.mapNotNull { (id, state) -> state.performer?.let { id to it } }.toMap()
            if (named.isNotEmpty()) return named
        }
        return emptyMap()
    }

    /** False where the device has no print service: a TV, or a build without one. */
    fun print(context: Context, script: PlayScript, part: PartID?, cast: Map<PartID, String>): Boolean {
        val manager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return false
        val whole = script.wholeScript
        val pages = PrintPages.pages(whole, part, cast)
        var paper = SeatCardLayout.paper(Locale.getDefault().country)
        val name = "${whole.title.replace(Regex("""[\\/:*?"<>|]+"""), "").trim().ifEmpty { "Script" }}.pdf"
        manager.print(
            name.removeSuffix(".pdf"),
            object : PrintDocumentAdapter() {
                override fun onLayout(oldAttributes: PrintAttributes?, newAttributes: PrintAttributes, cancellationSignal: CancellationSignal?, callback: LayoutResultCallback, extras: Bundle?) {
                    if (cancellationSignal?.isCanceled == true) { callback.onLayoutCancelled(); return }
                    newAttributes.mediaSize?.let { paper = SeatCardLayout.paper(it.widthMils, it.heightMils) }
                    callback.onLayoutFinished(
                        PrintDocumentInfo.Builder(name).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).setPageCount(pages.size).build(),
                        true,
                    )
                }

                override fun onWrite(ranges: Array<out PageRange>?, destination: ParcelFileDescriptor, cancellationSignal: CancellationSignal?, callback: WriteResultCallback) {
                    if (cancellationSignal?.isCanceled == true) { callback.onWriteCancelled(); return }
                    val doc = render(pages, paper)
                    try {
                        FileOutputStream(destination.fileDescriptor).use { doc.writeTo(it) }
                        callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                    } catch (e: java.io.IOException) {
                        callback.onWriteFailed(null)
                    } finally {
                        doc.close()
                    }
                }
            },
            null,
        )
        return true
    }
}

/** The Print menu: the whole script, or a part's sides, the chosen part first. */
@Composable
fun ScriptPrintMenu(script: PlayScript, part: PartID?, expanded: Boolean, onDismiss: () -> Unit) {
    val context = LocalContext.current
    val store = LocalAppContainer.current.plays.store
    fun run(who: PartID?) {
        onDismiss()
        if (!ScriptPrint.print(context, script, who, ScriptPrint.cast(store, script.id))) {
            android.widget.Toast.makeText(context, "This device can’t print.", android.widget.Toast.LENGTH_LONG).show()
        }
    }
    DropdownMenu(expanded, onDismiss) {
        DropdownMenuItem(text = { Text("Whole script") }, onClick = { run(null) })
        if (part != null && part.isSpeaking) DropdownMenuItem(text = { Text("My part") }, onClick = { run(part) })
        script.wholeScript.castParts.filter { it.id.isSpeaking }.forEach { entry ->
            DropdownMenuItem(text = { Text(entry.title) }, onClick = { run(entry.id) })
        }
    }
}
