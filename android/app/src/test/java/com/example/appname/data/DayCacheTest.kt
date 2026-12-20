package com.example.appname.data

import java.time.LocalDate
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DayCacheTest {
    @Test
    fun `loads once a day, again the next day`() = runTest {
        var day = LocalDate.of(2026, 11, 14)
        var loads = 0
        val cache = DayCache<String> { day }
        assertEquals("a1", cache.get { loads += 1; "a$loads" })
        assertEquals("a1", cache.get { loads += 1; "a$loads" })
        assertEquals(1, loads)
        day = day.plusDays(1)
        assertEquals("a2", cache.get { loads += 1; "a$loads" })
    }

    @Test
    fun `a failed or empty load is not kept`() = runTest {
        val cache = DayCache<String> { LocalDate.of(2026, 11, 14) }
        assertNull(cache.get { null })
        try { cache.get { error("offline") } } catch (_: IllegalStateException) {}
        assertEquals("ok", cache.get { "ok" })
    }

    @Test
    fun `a kept value that is spent is loaded again the same day`() = runTest {
        var loads = 0
        val cache = DayCache<Int> { LocalDate.of(2026, 11, 14) }
        assertEquals(1, cache.get({ it > 1 }) { ++loads })
        assertEquals("the spent value is read again", 2, cache.get({ it > 1 }) { ++loads })
        assertEquals("a usable value is kept", 2, cache.get({ it > 1 }) { ++loads })
        assertEquals(2, loads)
    }
}
