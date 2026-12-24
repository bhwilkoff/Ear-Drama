package com.example.appname.ui

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.unit.dp
import com.example.appname.ui.theme.AppTheme
import com.example.appname.ui.theme.boardColor
import com.example.appname.ui.theme.onBoardColor
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A button on a genre board is readable on it: what is drawn is measured against the board's color. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w700dp-h900dp-xhdpi")
class BoardInkTest {
    @get:Rule val compose = createComposeRule()

    private fun contrast(a: Color, b: Color): Float {
        val (hi, lo) = listOf(a.luminance(), b.luminance()).sortedDescending()
        return (hi + 0.05f) / (lo + 0.05f)
    }

    /** The strongest contrast any drawn pixel of the button has with the board. */
    private fun drawn(folded: Boolean): Float {
        val board = boardColor("drama", false)
        lateinit var view: View
        compose.setContent {
            view = LocalView.current
            AppTheme(darkTheme = false) {
                CompositionLocalProvider(LocalBoardInk provides onBoardColor("drama", false)) {
                    Box(Modifier.background(board).padding(16.dp)) { FoldButton(Icons.Filled.Add, "Add to queue", folded, {}) }
                }
            }
        }
        // Drawn into a bitmap by hand: captureToImage waits for a window redraw that Robolectric never sends.
        val bounds = compose.onNodeWithContentDescription("Add to queue").fetchSemanticsNode().boundsInRoot
        val bitmap = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        compose.runOnUiThread { view.draw(Canvas(bitmap)) }
        var best = 1f
        for (x in bounds.left.toInt() until bounds.right.toInt()) for (y in bounds.top.toInt() until bounds.bottom.toInt()) {
            best = maxOf(best, contrast(Color(bitmap.getPixel(x, y)), board))
        }
        return best
    }

    // MEASURES (design): Add to queue's label can be read on an episode's genre board in light mode
    // EXPECTS: design-tokens.json "The one color everything ON a board takes"
    // IF RED (2): fix before merging; the button is all but invisible
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/PageParts.kt: `contentColor.takeOrElse { LocalBoardInk.current }` -> `contentColor`
    @Test fun `an unfolded button's label stands out from the board`() {
        assertTrue(drawn(folded = false) >= 4.5f)
    }

    // MEASURES (design): the Add to queue icon can be seen on the same board on a phone
    // EXPECTS: design-tokens.json "The one color everything ON a board takes"
    // IF RED (2): fix before merging
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/PageParts.kt: `contentColor.takeOrElse { LocalBoardInk.current }` -> `contentColor`
    @Test fun `a folded button's icon stands out from the board`() {
        assertTrue(drawn(folded = true) >= 3f)
    }
}
