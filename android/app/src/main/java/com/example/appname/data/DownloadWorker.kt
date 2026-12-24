package com.example.appname.data

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.example.appname.app.AppNameApplication
import java.io.File
import java.io.IOException
import java.time.Duration
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/** Wi-Fi only waits for an unmetered network; turned off, any network will do. */
fun networkTypeFor(wifiOnly: Boolean): NetworkType = if (wifiOnly) NetworkType.UNMETERED else NetworkType.CONNECTED

/**
 * The store's transport on WorkManager: a persisted job per download, run on an unmetered network
 * (any network once Wi-Fi only is off), carried across process death and reboot by WorkManager itself.
 */
class WorkManagerDownloadTransport(private val context: Context) : DownloadTransport {
    companion object {
        const val TAG = "episode-download"
        const val KEY_TOKEN = "token"
        const val KEY_URL = "url"
        private const val TOKEN_TAG = "download-token:"
    }

    private val work get() = WorkManager.getInstance(context)

    override fun begin(token: String, url: String, wifiOnly: Boolean) {
        val request = OneTimeWorkRequestBuilder<DownloadWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(networkTypeFor(wifiOnly)).build())
            .setInputData(workDataOf(KEY_TOKEN to token, KEY_URL to url))
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, Duration.ofSeconds(10))
            .addTag(TAG)
            .addTag(TOKEN_TAG + token)
            .build()
        work.enqueueUniqueWork(TOKEN_TAG + token, ExistingWorkPolicy.REPLACE, request)
    }

    override fun cancel(token: String) {
        work.cancelUniqueWork(TOKEN_TAG + token)
    }

    override fun cancelAll() {
        work.cancelAllWorkByTag(TAG)
    }

    override suspend fun liveTokens(): Set<String> =
        work.getWorkInfosByTagFlow(TAG).first()
            .filter { !it.state.isFinished }
            .flatMap { info -> info.tags.filter { it.startsWith(TOKEN_TAG) }.map { it.removePrefix(TOKEN_TAG) } }
            .toSet()
}

/**
 * Moves one recording's bytes into the store's transfer file, then hands the
 * file to the store, which names it or deletes it. The transfer file is deleted
 * here once its record is no longer active, so a partial never outlives its record. A pause, a system stop or a change of network rule leaves the
 * record active and its partial in place: the job runs again and resumes it with `Range`.
 */
class DownloadWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    companion object {
        /** A whole run is hundreds of jobs; archive.org gets four at a time (Decision 071). */
        private val slots = Semaphore(4)

        /** One writer a partial file: a replaced job can still be finishing its last read when the new one starts. */
        private val writers = java.util.concurrent.ConcurrentHashMap<String, Mutex>()

        /** A dropped connection is tried again this many times, each resuming the partial file. */
        const val MAX_ATTEMPTS = 3

        /** A first miss is tried again at once, so a blip does not leave the row at Waiting for WorkManager's backoff. */
        private const val QUICK_TRIES = 2
        private const val QUICK_PAUSE_MS = 2_000L

        fun isOutOfSpace(e: IOException): Boolean =
            e.message?.let { it.contains("ENOSPC") || it.contains("No space left", ignoreCase = true) } == true
    }

    override suspend fun doWork(): Result {
        val container = (applicationContext as AppNameApplication).container
        val store = container.downloads
        val token = inputData.getString(WorkManagerDownloadTransport.KEY_TOKEN) ?: return Result.failure()
        val url = inputData.getString(WorkManagerDownloadTransport.KEY_URL) ?: return Result.failure()
        if (!store.isActive(token)) return Result.success()
        return slots.withPermit { transfer(store, container, token, url) }
    }

    private suspend fun transfer(
        store: DownloadStore,
        container: com.example.appname.app.AppContainer,
        token: String,
        url: String,
    ): Result {
        // Cancelled or removed while it waited for a slot.
        if (!store.isActive(token)) return Result.success()
        val temp = store.transferFile(token)
        var retrying = false
        try {
            var status = 0
            for (go in 1..QUICK_TRIES) {
                try {
                    status = fetch(container.api.okHttp, url, temp) { received, expected ->
                        store.transferProgressed(token, received, expected)
                    }
                    break
                } catch (e: IOException) {
                    if (go == QUICK_TRIES || isOutOfSpace(e)) throw e
                    delay(QUICK_PAUSE_MS)
                }
            }
            store.transferFinished(token, temp, status)
        } catch (e: IOException) {
            when {
                isOutOfSpace(e) -> store.transferFailed(token, e.message, DownloadRecord.Failure.Space)
                runAttemptCount + 1 < MAX_ATTEMPTS -> retrying = true
                else -> store.transferFailed(token, e.message)
            }
        } finally {
            if (!retrying && !store.isActive(token)) temp.delete()
        }
        return if (retrying) Result.retry() else Result.success()
    }

    /** Writes the body to [into] when the status is 2xx; returns the status either way. */
    private suspend fun fetch(
        client: OkHttpClient,
        url: String,
        into: File,
        progress: (Long, Long) -> Unit,
    ): Int = withContext(Dispatchers.IO) { writers.getOrPut(into.path) { Mutex() }.withLock {
        val have = if (into.isFile) into.length() else 0L
        val request = Request.Builder().url(url).apply { if (have > 0) header("Range", "bytes=$have-") }.build()
        client.newCall(request).execute().use { response ->
            if (response.code >= 500 || response.code == 416) {
                into.delete()
                throw IOException("status ${response.code}")
            }
            if (!response.isSuccessful) return@use response.code
            val body = response.body
            val resumed = response.code == 206 && have > 0
            val start = if (resumed) have else 0L
            val expected = body.contentLength().let { if (it > 0) start + it else it }
            var received = start
            body.byteStream().use { input ->
                java.io.FileOutputStream(into, resumed).use { output ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        currentCoroutineContext().ensureActive()
                        val n = input.read(buffer)
                        if (n < 0) break
                        currentCoroutineContext().ensureActive()
                        output.write(buffer, 0, n)
                        received += n
                        progress(received, expected)
                    }
                }
            }
            if (expected > 0 && into.length() != expected) {
                val got = into.length()
                into.delete()
                throw IOException("$got bytes of $expected")
            }
            response.code
        }
    } }
}
