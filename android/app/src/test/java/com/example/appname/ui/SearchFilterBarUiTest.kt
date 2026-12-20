package com.example.appname.ui

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.example.appname.data.SearchFilterBar
import com.example.appname.ui.screens.SearchFilterRow
import com.example.appname.ui.screens.SearchFilterState
import com.example.appname.ui.theme.AppTheme
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * H4: Search's one filter bar, drawn. Clear leads while a filter is set, a set value is a chip that removes itself, and a
 * menu opens to its choices with their counts. Every chip on it wears the TV focus ring, which is what a D-pad walks.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w412dp-h900dp-xhdpi")
class SearchFilterBarUiTest {
    @get:Rule val compose = createComposeRule()

    private val genres = SearchFilterBar.choices(mapOf("mystery" to 7, "drama" to 1204), null, { it.replaceFirstChar(Char::uppercase) })

    private fun show(state: SearchFilterState) = compose.setContent {
        AppTheme(darkTheme = false) {
            SearchFilterRow(state, scriptAvailable = true, genres = genres, decades = emptyList(), networks = emptyList())
        }
    }

    @Test fun nothingSetShowsNoClearAndNoChips() {
        show(SearchFilterState())
        compose.onAllNodesWithText("Clear").assertCountEquals(0)
        compose.onNodeWithText("Genre").assertExists()
        compose.onNodeWithText("Sort").assertExists()
    }

    @Test fun aSetValueIsARemovableChipAndClearLeads() {
        val state = SearchFilterState(genre = "mystery")
        show(state)
        compose.onNodeWithText("Clear").assertExists()
        compose.onNodeWithContentDescription("Remove Mystery").performClick()
        assertNull(state.genre)
        compose.onAllNodesWithText("Clear").assertCountEquals(0)
    }

    @Test fun aMenuListsItsChoicesWithCounts() {
        val state = SearchFilterState()
        show(state)
        compose.onNodeWithText("Genre").performClick()
        compose.onNodeWithText("Drama (1,204)").assertExists()
        compose.onNodeWithText("Mystery (7)").performClick()
        assertEquals("mystery", state.genre)
    }

    @Test fun clearLeavesTheSort() {
        val state = SearchFilterState(genre = "drama", sort = com.example.appname.data.SeriesSort.Name)
        show(state)
        compose.onNodeWithText("Clear").performClick()
        assertNull(state.genre)
        assertEquals(com.example.appname.data.SeriesSort.Name, state.sort)
    }

    @Test fun everyChipOnTheBarWearsTheFocusRing() {
        val source = File("src/main/java/com/example/appname/ui/screens/SearchFilterUi.kt").readText()
        val bar = source.substring(source.indexOf("fun SearchFilterRow("))
        val chips = Regex("""\b(AssistChip|InputChip|FilterChip|MenuChip)\(""").findAll(bar).count()
        val marks = Regex("""tvFocusMark\(\)""").findAll(bar).count()
        assertTrue("$chips chips, $marks rings", chips > 0)
        // MenuChip draws its own ring inside, so only the three direct chip forms carry one at the call.
        val direct = Regex("""\b(AssistChip|InputChip|FilterChip)\(""").findAll(bar).count()
        assertEquals(direct, marks)
    }
}
