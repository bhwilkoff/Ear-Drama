package com.example.appname.ui

import android.content.Context
import android.content.Intent
import android.graphics.Canvas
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
import androidx.core.content.FileProvider
import com.example.appname.plays.JoinCore
import com.example.appname.plays.QrCore
import com.example.appname.plays.ReadSeatCard
import com.example.appname.plays.SeatCardLayout
import java.io.File
import java.io.FileOutputStream
import java.util.Locale

/**
 * Seat cards as a PDF (PLAYS-DESIGN §12.4): one card a seat, black on white whatever the theme, the QR code of the class link
 * from the app's own encoder. Nothing is logged and nothing is kept: the print job holds it while it runs, and a shared copy
 * lives in the cache until Done.
 */
object SeatCardsPrint {
    class Cards(val className: String, val code: String, val cards: List<ReadSeatCard>)

    private fun paint(size: Float, bold: Boolean = false, mono: Boolean = false) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.BLACK
        textSize = size
        typeface = Typeface.create(if (mono) Typeface.MONOSPACE else Typeface.SANS_SERIF, if (bold) Typeface.BOLD else Typeface.NORMAL)
    }

    private fun fitted(text: String, p: Paint, width: Float): String {
        var t = text
        while (t.length > 1 && p.measureText(t) > width) t = t.dropLast(1)
        return if (t == text) t else t.trimEnd() + "…"
    }

    private fun drawCard(canvas: Canvas, set: Cards, card: ReadSeatCard, box: SeatCardLayout.Box) {
        val line = Paint().apply { color = android.graphics.Color.BLACK; style = Paint.Style.STROKE; strokeWidth = 0.5f }
        canvas.drawRect(box.left, box.top, box.right, box.bottom, line)
        val pad = 12f
        val qr = 84f
        val textWidth = box.width - 3 * pad - qr
        var y = box.top + pad + 9f
        val klass = paint(9f)
        canvas.drawText(fitted(set.className, klass, textWidth), box.left + pad, y, klass)
        y += 20f
        val name = paint(14f, bold = true)
        canvas.drawText(fitted(card.label, name, textWidth), box.left + pad, y, name)
        y += 40f
        val pin = paint(32f, bold = true, mono = true).apply { letterSpacing = 0.15f }
        canvas.drawText(card.pin, box.left + pad, y, pin)
        y += 26f
        val small = paint(9f)
        canvas.drawText(JoinCore.address(JoinCore.SITE, "parts"), box.left + pad, y, small)
        y += 13f
        canvas.drawText(JoinCore.grouped(set.code), box.left + pad, y, paint(9f, mono = true))
        val code = QrCore.encode(JoinCore.partsLink(JoinCore.ORIGIN, set.code)) ?: return
        val quiet = 4
        val cell = qr / (code.size + 2 * quiet)
        val ox = box.right - pad - qr
        val oy = box.top + (box.height - qr) / 2
        val dark = Paint().apply { color = android.graphics.Color.BLACK; style = Paint.Style.FILL }
        QrCore.runs(code).forEach { (x, yy, w) ->
            canvas.drawRect(ox + (x + quiet) * cell, oy + (yy + quiet) * cell, ox + (x + quiet + w) * cell, oy + (yy + quiet + 1) * cell, dark)
        }
    }

    /** The cards drawn eight to a page on [paper]; the caller closes the document. */
    fun render(set: Cards, paper: SeatCardLayout.Paper): PdfDocument {
        val doc = PdfDocument()
        SeatCardLayout.pages(set.cards).forEachIndexed { n, page ->
            val info = PdfDocument.PageInfo.Builder(paper.width.toInt(), paper.height.toInt(), n + 1).create()
            val p = doc.startPage(info)
            p.canvas.drawColor(android.graphics.Color.WHITE)
            page.forEachIndexed { i, card -> drawCard(p.canvas, set, card, SeatCardLayout.box(i, paper)) }
            doc.finishPage(p)
        }
        return doc
    }

    private fun fileName(set: Cards) = "${set.className.replace(Regex("""[\\/:*?"<>|]+"""), "").trim().ifEmpty { "Class" }} seat cards.pdf"

    /** The system print dialog over the cards, at the paper the job asks for. */
    fun print(context: Context, set: Cards) {
        val manager = context.getSystemService(Context.PRINT_SERVICE) as PrintManager
        var paper = SeatCardLayout.paper(Locale.getDefault().country)
        manager.print(
            fileName(set).removeSuffix(".pdf"),
            object : PrintDocumentAdapter() {
                override fun onLayout(oldAttributes: PrintAttributes?, newAttributes: PrintAttributes, cancellationSignal: CancellationSignal?, callback: LayoutResultCallback, extras: Bundle?) {
                    if (cancellationSignal?.isCanceled == true) { callback.onLayoutCancelled(); return }
                    newAttributes.mediaSize?.let { paper = SeatCardLayout.paper(it.widthMils, it.heightMils) }
                    callback.onLayoutFinished(
                        PrintDocumentInfo.Builder(fileName(set)).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                            .setPageCount(SeatCardLayout.pages(set.cards).size).build(),
                        true,
                    )
                }

                override fun onWrite(pages: Array<out PageRange>?, destination: ParcelFileDescriptor, cancellationSignal: CancellationSignal?, callback: WriteResultCallback) {
                    if (cancellationSignal?.isCanceled == true) { callback.onWriteCancelled(); return }
                    val doc = render(set, paper)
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
    }

    /** The same PDF through the share sheet, from the cache's share folder; [forget] deletes it. */
    fun share(context: Context, set: Cards): File? {
        val dir = File(context.cacheDir, "share").apply { mkdirs() }
        val file = File(dir, fileName(set))
        val doc = render(set, SeatCardLayout.paper(Locale.getDefault().country))
        try {
            FileOutputStream(file).use { doc.writeTo(it) }
        } catch (e: java.io.IOException) {
            file.delete()
            return null
        } finally {
            doc.close()
        }
        val uri = FileProvider.getUriForFile(context, context.packageName + ".plays", file)
        val send = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        context.startActivity(Intent.createChooser(send, null))
        return file
    }
}
