package com.example.appname.ui

import com.example.appname.ui.theme.BrandRecordDark
import com.example.appname.ui.theme.BrandRecordLight
import com.example.appname.ui.theme.genreColor
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.test.junit4.v2.createComposeRule
import com.example.appname.ui.theme.AppTheme
import com.example.appname.ui.theme.BrandSecondaryDark
import com.example.appname.ui.theme.BrandSecondaryLight
import com.example.appname.ui.theme.BrandBackgroundDark
import com.example.appname.ui.theme.BrandBackgroundLight
import com.example.appname.ui.theme.BrandSurfaceAltDark
import com.example.appname.ui.theme.BrandSurfaceAltLight
import com.example.appname.ui.theme.BrandSurfaceDark
import com.example.appname.ui.theme.BrandSurfaceLight
import com.example.appname.ui.theme.BrandTextDark
import com.example.appname.ui.theme.BrandTextLight
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** DECISIONS 064 and ANDROID-DESIGN §6.1a: red means recording, ink is the primary action, blue for the rest, genre marks from the tokens. */
class ColorRolesTest {
    private val sources = File("src/main/java").walkTopDown().filter { it.extension == "kt" }.toList()

    /** A screen that reaches the red any way but `OnAir.colors.record` (or M3's red `tertiary`) decorates with it. */
    private fun redOutsideTheRoles(source: String): Set<String> =
        Regex("""\bBrandRecord\w*|\bBrandOnRecord\w*|colorScheme\.(tertiary|onTertiary)\b""").findAll(source).map { it.value }.toSet()

    /** The red's own role, reached by name. */
    private fun recordRole(source: String): Set<String> =
        Regex("""OnAir\.colors\.(record|onRecord)\b|\brecordButtonColors\(\)""").findAll(source).map { it.value }.toSet()

    @Test fun `the record red is reached only through OnAir`() {
        assertTrue(sources.size > 10)
        val found = sources.filter { it.parentFile?.name != "theme" }
            .associate { it.name to redOutsideTheRoles(it.readText()) }
            .filterValues { it.isNotEmpty() }
        assertEquals(emptyMap<String, Set<String>>(), found)
        assertEquals(setOf("colorScheme.tertiary"), redOutsideTheRoles("tint = MaterialTheme.colorScheme.tertiary"))
    }

    /** Owner, 2026-10-29: "Red means recording." Only the places recording happens use it: and since the studio moved into the reader (Decision 076 S3) StudioUi.kt (the record control, the meter, Start recording) ReaderScreen.kt (the current line's outline while a cue plays or the microphone is open) and, since a room records on each reader's own device (PLAYS-DESIGN §12.10), ReaderRoom.kt (the Recording dot beside Stop), and since the Sound part records a performed cue and the person's own sounds (B32) SoundScreen.kt and SoundBoard.kt; the microphone check's Start recording (MicCheckView.kt, Decision 097), and the helper that defines the button. */
    @Test fun `the record red appears only where recording happens`() {
        val found = sources.filter { it.name !in setOf("StudioUi.kt", "ReaderScreen.kt", "ReaderRoom.kt", "SoundScreen.kt", "SoundBoard.kt", "MicCheckView.kt") && it.parentFile?.name != "theme" }
            .associate { it.name to recordRole(it.readText()).minus(if (it.name == "Components.kt") setOf("OnAir.colors.record", "OnAir.colors.onRecord", "recordButtonColors()") else emptySet()) }
            .filterValues { it.isNotEmpty() }
        assertEquals(emptyMap<String, Set<String>>(), found)
        assertTrue(recordRole(File("src/main/java/com/example/appname/ui/screens/StudioUi.kt").readText()).isNotEmpty())
        assertEquals(setOf("OnAir.colors.record"), recordRole("Icon(Icons.Filled.PlayArrow, tint = OnAir.colors.record)"))
    }

    @Test fun `every genre the tokens name has its mark, in both modes`() {
        val json = File("../../design-tokens.json").readText()
        val group = json.substringAfter("\"genre\"").substringBefore("\n    }")
        val keys = Regex("""\n\s{6}"([a-z]+)"\s*:""").findAll(group).map { it.groupValues[1] }.toList()
        assertTrue("genre keys from design-tokens.json: $keys", keys.size >= 8)
        keys.forEach { key ->
            assertNotNull(key, genreColor(key, dark = false))
            assertNotNull(key, genreColor(key, dark = true))
            assertTrue(key, genreColor(key, false) != BrandRecordLight && genreColor(key, true) != BrandRecordDark)
        }
        assertNull(genreColor("opera", dark = false))
        assertNull(genreColor(null, dark = true))
    }
}

/** The colors Material components draw with, read from the composed theme. The SEEN RED breaks below have not been run: CI compiles Kotlin. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ThemeSlotsTest {
    @get:Rule val compose = createComposeRule()

    private fun schemes(): Pair<ColorScheme, ColorScheme> {
        lateinit var light: ColorScheme
        lateinit var dark: ColorScheme
        compose.setContent {
            AppTheme(darkTheme = false) { light = MaterialTheme.colorScheme }
            AppTheme(darkTheme = true) { dark = MaterialTheme.colorScheme }
        }
        compose.waitForIdle()
        return light to dark
    }

    private fun containers(s: ColorScheme) = mapOf(
        "surfaceContainerLowest" to s.surfaceContainerLowest, "surfaceContainerLow" to s.surfaceContainerLow,
        "surfaceContainer" to s.surfaceContainer, "surfaceContainerHigh" to s.surfaceContainerHigh,
        "surfaceContainerHighest" to s.surfaceContainerHighest, "surfaceBright" to s.surfaceBright,
        "surfaceDim" to s.surfaceDim, "inverseSurface" to s.inverseSurface,
    )

    // MEASURES (design): sheets, cards, switch tracks and snackbars wear the app's colors, never Material's lavender-grey (audit F9)
    // IF RED (2): fix before merging; those surfaces would turn lavender-grey
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/theme/Theme.kt: `surfaceContainerLow = BrandSurfaceLight,` -> ``
    // EXPECTS: docs/ANDROID-DESIGN.md "Light and dark come from the generated tokens."
    @Test fun `every surface container slot is one of the tokens in both schemes`() {
        val (light, dark) = schemes()
        val lightTokens = setOf(BrandBackgroundLight, BrandSurfaceLight, BrandSurfaceAltLight, BrandTextLight)
        val darkTokens = setOf(BrandBackgroundDark, BrandSurfaceDark, BrandSurfaceAltDark, BrandTextDark)
        assertEquals(emptyList<String>(), containers(light).filterValues { it !in lightTokens }.keys.toList())
        assertEquals(emptyList<String>(), containers(dark).filterValues { it !in darkTokens }.keys.toList())
    }

    // MEASURES (design): tabs, chips, filled buttons and spinners are the blue, never the ink or the recording red
    // IF RED (2): fix before merging; controls across the app would change color
    // SEEN RED: android/app/src/main/java/com/example/appname/ui/theme/Theme.kt: `    primary = BrandSecondaryLight,` -> `    primary = BrandRecordLight,`
    // EXPECTS: docs/ANDROID-DESIGN.md "puts the brand's blue `secondary` in M3's `primary` and `secondary` slots"
    @Test fun `the Material primary slot is the blue`() {
        val (light, dark) = schemes()
        assertEquals(BrandSecondaryLight to BrandSecondaryDark, light.primary to dark.primary)
    }
}
