package com.example.appname.app

import android.app.Application
import androidx.work.Configuration
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.disk.DiskCache
import coil3.memory.MemoryCache
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import com.example.appname.data.ApiClient
import com.example.appname.data.standIn
import coil3.request.crossfade
import com.example.appname.playback.CastRoute
import dagger.hilt.android.HiltAndroidApp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import okio.Path.Companion.toOkioPath
import okhttp3.OkHttpClient

/**
 * Application — composition root. Initializes:
 *
 *  - Hilt graph (via @HiltAndroidApp)
 *  - Coil 3 ImageLoader with 60 MB memory / 500 MB disk caches
 *    (parity with iOS URLCache config)
 *  - Shared OkHttpClient — Coil + Ktor + Supabase all use the same
 *    instance so the connection pool / DNS / TLS sessions are shared
 *
 * Notification channels (post-API 26 requirement) get created here
 * when push ships — they MUST exist before the first FCM message.
 */
@HiltAndroidApp
class AppNameApplication : Application(), SingletonImageLoader.Factory, Configuration.Provider {

    /**
     * Shared OkHttp instance — inject into Ktor + Supabase + Coil so
     * one connection pool serves the entire app. ~30% cold-start
     * memory win vs each library spinning up its own pool.
     */
    val sharedOkHttp: OkHttpClient by lazy {
        OkHttpClient.Builder()
            // .addInterceptor(SupabaseAuthInterceptor(supabase)) — wire
            //   when Supabase is added; refreshes JWT before every call
            //   that hits a Worker / Storage / Edge Function. See the
            //   shared "refresh-before-call" pattern in AGENTS.md.
            .standIn()
            .build()
    }

    lateinit var container: AppContainer
        private set

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    /**
     * WorkManager starts on demand (its startup initializer is removed in the
     * manifest), so a download job the system wakes the process for never runs
     * before [container] exists.
     */
    /** An installed on-demand module (Kokoro's engine) is loadable from the first class this process reads. */
    override fun attachBaseContext(base: android.content.Context) {
        super.attachBaseContext(base)
        com.google.android.play.core.splitcompat.SplitCompat.install(this)
    }

    override val workManagerConfiguration: Configuration
        get() = Configuration.Builder().build()

    override fun onCreate() {
        super.onCreate()
        // Before the engine builds its player, which wraps itself in Cast when Cast is offered.
        CastRoute.initialize(this)
        container = AppContainer(this, appScope)
        appScope.launch {
            container.downloads.reconnect()
            container.downloads.expireRadio()
        }
        if (!container.isTelevision) DownloadRunNotifier(this, container.downloads, appScope)
        appScope.launch {
            container.catalog.initialize()
            container.catalog.refreshIfStale()
        }
        // Each catalog swap (seed or download) may move ids the listener kept (contract §3.5).
        appScope.launch { container.catalog.dbVersion.collect { if (it > 0) container.forwardStored() } }
    }

    override fun newImageLoader(context: PlatformContext): ImageLoader =
        ImageLoader.Builder(context)
            .memoryCache {
                MemoryCache.Builder()
                    .maxSizeBytes(60L * 1024 * 1024)   // 60 MB
                    .build()
            }
            .diskCache {
                DiskCache.Builder()
                    .directory(cacheDir.resolve("image_cache").toOkioPath())
                    .maxSizeBytes(500L * 1024 * 1024)  // 500 MB
                    .build()
            }
            // Wikimedia answers a bare okhttp User-Agent with 403, so every portrait on Commons failed on a phone.
            .components {
                add(OkHttpNetworkFetcherFactory(sharedOkHttp.newBuilder()
                    .addInterceptor { c -> c.proceed(c.request().newBuilder().header("User-Agent", ApiClient.USER_AGENT).build()) }
                    .build()))
            }
            .crossfade(true)
            .build()
}
