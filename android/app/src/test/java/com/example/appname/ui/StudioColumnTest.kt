package com.example.appname.ui

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.test.junit4.v2.createComposeRule
import com.example.appname.ui.screens.StudioColumn
import com.example.appname.ui.theme.AppTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The studio's pane beside the script is the page's other column, not a second screen. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h400dp-xhdpi")
class StudioColumnTest {
    @get:Rule val compose = createComposeRule()

    // MEASURES (design): the pane stands on the page's own ground, in light and in dark
    // IF RED (2): hold the merge; the script and the studio read as two unrelated screens
    // EXPECTS: docs/PLAYS-DESIGN.md "the page's own ground"
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/screens/StudioUi.kt: `colorScheme.background, modifier = Modifier.fillMaxSize()` -> `colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxSize()`
    @Test fun `the pane stands on the page's ground`() {
        lateinit var view: View
        var dark by mutableStateOf(false)
        compose.setContent {
            view = LocalView.current
            AppTheme(darkTheme = dark) {
                Scaffold { edges ->
                    Row(Modifier.padding(edges).fillMaxSize()) {
                        Box(Modifier.weight(1f))
                        Box(Modifier.weight(1f)) { StudioColumn(divided = true) {} }
                    }
                }
            }
        }
        val grounds = listOf(false, true).map {
            dark = it
            compose.waitForIdle()
            val drawn = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
            compose.runOnUiThread { view.draw(Canvas(drawn)) }
            val page = drawn.getPixel(view.width / 4, view.height / 2)
            assertEquals(if (it) "dark" else "light", page, drawn.getPixel(view.width * 3 / 4, view.height / 2))
            page
        }
        assertNotEquals("both themes were drawn", grounds[0], grounds[1])
    }
}
