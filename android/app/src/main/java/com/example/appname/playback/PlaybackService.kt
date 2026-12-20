package com.example.appname.playback

import com.example.appname.data.DownloadRecord
import android.app.PendingIntent
import android.content.Intent
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.session.CommandButton
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaLibraryService.MediaLibrarySession
import androidx.media3.session.MediaSession
import androidx.media3.session.SessionError
import com.example.appname.MainActivity
import com.example.appname.app.AppNameApplication
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.SettableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi

/**
 * The Media3 library service (foregroundServiceType mediaPlayback). It wraps
 * the engine's one player, so the notification and lock screen carry play and
 * pause, skip back 15 and forward 30, and the system's seek bar; it serves
 * [CarLibrary]'s browse tree to Android Auto.
 *
 * The session stays on on Android TV and Fire TV: TV-NP asks an audio app that
 * keeps playing behind the home screen for a Now Playing card, which this
 * session is. Archive Watch turns its session off on TV because it is a video
 * app; this inverts that by rule (research 04 §3.7).
 *
 * Nothing plays at start (Auto MA-1): the only path to the player is a play
 * request from the listener.
 */
class PlaybackService : MediaLibraryService() {

    private var session: MediaLibrarySession? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    @OptIn(UnstableApi::class)
    override fun onCreate() {
        super.onCreate()
        val container = (application as AppNameApplication).container
        val engine = container.playback
        val carStations = CarStations(
            tonight = { container.api.tonight() },
            stations = { container.api.stations() },
            db = { container.catalog.awaitDb() },
            live = container.live,
        )
        val library = CarLibrary(
            inProgressIds = { container.user.inProgress().map { it.episodeId } },
            rows = { ids -> container.catalog.awaitDb()?.episodes(ids) ?: emptyList() },
            downloadedIds = {
                container.downloads.sortedRecords.filter { it.state == DownloadRecord.State.Downloaded }.map { it.episodeId }
            },
            db = { container.catalog.awaitDb() },
            followed = { container.user.followed() },
            stations = { carStations.list() },
            queuedIds = { container.user.queue() },
        )
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(com.example.appname.navigation.EXTRA_OPEN_PLAYER, true),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val back = CommandButton.Builder(CommandButton.ICON_SKIP_BACK_15)
            .setPlayerCommand(Player.COMMAND_SEEK_BACK)
            .setDisplayName("Back 15 seconds")
            .setSlots(CommandButton.SLOT_BACK)
            .build()
        val forward = CommandButton.Builder(CommandButton.ICON_SKIP_FORWARD_30)
            .setPlayerCommand(Player.COMMAND_SEEK_FORWARD)
            .setDisplayName("Forward 30 seconds")
            .setSlots(CommandButton.SLOT_FORWARD)
            .build()
        val next = CommandButton.Builder(CommandButton.ICON_NEXT)
            .setPlayerCommand(Player.COMMAND_SEEK_TO_NEXT)
            .setDisplayName("Next episode")
            .setSlots(CommandButton.SLOT_OVERFLOW)
            .build()
        session = MediaLibrarySession.Builder(this, engine.player, LibraryCallback(library, engine, carStations, "$packageName.carart"))
            .setSessionActivity(open)
            .setMediaButtonPreferences(listOf(back, forward, next))
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession? = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        val player = session?.player
        if (player == null || !player.playWhenReady || player.mediaItemCount == 0) stopSelf()
    }

    override fun onDestroy() {
        scope.cancel()
        session?.release()
        session = null
        super.onDestroy()
    }

    private fun <T : Any> future(block: suspend () -> T): ListenableFuture<T> {
        val out = SettableFuture.create<T>()
        scope.launch {
            try {
                out.set(block())
            } catch (e: Exception) {
                out.setException(e)
            }
        }
        return out
    }

    private inner class LibraryCallback(
        private val library: CarLibrary,
        private val engine: PlaybackEngine,
        private val carStations: CarStations,
        private val art: String,
    ) : MediaLibrarySession.Callback {

        override fun onGetLibraryRoot(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<MediaItem>> =
            Futures.immediateFuture(LibraryResult.ofItem(library.root.toMediaItem(art), params))

        override fun onGetChildren(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            parentId: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> = future {
            val children = library.children(parentId, page, pageSize)
            if (children == null) {
                LibraryResult.ofError(SessionError.ERROR_BAD_VALUE)
            } else {
                LibraryResult.ofItemList(children.map { it.toMediaItem(art) }, params)
            }
        }

        override fun onGetItem(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            mediaId: String,
        ): ListenableFuture<LibraryResult<MediaItem>> = future {
            library.item(mediaId)?.let { LibraryResult.ofItem(it.toMediaItem(art), null) }
                ?: LibraryResult.ofError(SessionError.ERROR_BAD_VALUE)
        }

        /** A media button or a car's resume with nothing loaded: where the listener left off. */
        @OptIn(UnstableApi::class)
        override fun onPlaybackResumption(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            isForPlayback: Boolean,
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> = future {
            val id = library.resumeTarget() ?: throw UnsupportedOperationException("Nothing in progress")
            val queue = engine.takeQueue(id) ?: throw UnsupportedOperationException("Not in the catalog: $id")
            MediaSession.MediaItemsWithStartPosition(queue.items, 0, queue.startPositionMs)
        }

        override fun onSearch(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<Void>> = future {
            val count = library.search(query).count { it.playable || it.browsable }
            session.notifySearchResultChanged(browser, query, count, params)
            LibraryResult.ofVoid()
        }

        override fun onGetSearchResult(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            query: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?,
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> = future {
            LibraryResult.ofItemList(library.search(query, page, pageSize).map { it.toMediaItem(art) }, params)
        }

        /**
         * The car's play request: a station tunes in at the clock's position (the app's live listening); an
         * episode builds the same queue the phone's Play button builds (R3), resumed where it stopped; a
         * spoken request (no id, a search query) plays what [CarLibrary.voiceTarget] finds.
         */
        @OptIn(UnstableApi::class)
        override fun onSetMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: List<MediaItem>,
            startIndex: Int,
            startPositionMs: Long,
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> = future {
            val asked = mediaItems.getOrNull(startIndex.coerceAtLeast(0))
            var id = asked?.mediaId.orEmpty()
            if (id.isBlank()) {
                id = library.voiceTarget(asked?.requestMetadata?.searchQuery)
                    ?: throw UnsupportedOperationException("Nothing to play")
            }
            val queue = if (CarLibrary.isStation(id)) {
                val tuned = carStations.tune(id) ?: throw UnsupportedOperationException("Nothing is on that station now")
                engine.takeQueue(tuned.episodeId, startMs = tuned.startMs, queue = false)
            } else {
                engine.takeQueue(id)
            } ?: throw UnsupportedOperationException("Not in the catalog: $id")
            MediaSession.MediaItemsWithStartPosition(queue.items, 0, queue.startPositionMs)
        }
    }
}
