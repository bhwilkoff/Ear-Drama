package com.example.appname.playback

import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import java.lang.reflect.Proxy
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

// MEASURES (feature): A load that fails while paused stays paused when it is retried (2026-11-14: it started playing).
// IF RED (2): hold the merge; audio would start on its own after a network error.
// SEEN RED: android/app/src/main/java/com/example/appname/playback/PlaybackEngine.kt: `p.playWhenReady = play` -> `p.playWhenReady = true`
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class RecoveryReloadTest {
    private fun calls(play: Boolean): List<String> {
        val seen = mutableListOf<String>()
        val player = Proxy.newProxyInstance(Player::class.java.classLoader, arrayOf(Player::class.java)) { _, method, args ->
            seen += if (method.name == "setPlayWhenReady") "setPlayWhenReady ${args!![0]}" else method.name
            null
        } as Player
        reloadAfterFailure(player, 0, MediaItem.Builder().setMediaId("e|1").build(), 5_000L, play)
        return seen
    }

    @Test fun `a paused load is retried paused`() {
        assertEquals(listOf("replaceMediaItem", "seekTo", "prepare", "setPlayWhenReady false"), calls(play = false))
    }

    @Test fun `a playing load is retried playing`() {
        assertEquals("setPlayWhenReady true", calls(play = true).last())
    }
}
