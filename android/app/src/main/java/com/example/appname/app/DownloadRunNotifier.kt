package com.example.appname.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.example.appname.data.DownloadRunState
import com.example.appname.data.DownloadStore
import com.example.appname.data.runHeadline
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch

/**
 * One ongoing notification while a run is on its way, with a Cancel action. It shows only with the
 * notification permission; downloads run the same without it.
 */
class DownloadRunNotifier(
    private val context: Context,
    private val store: DownloadStore,
    scope: CoroutineScope,
) {
    companion object {
        const val CHANNEL = "downloads"
        const val ACTION_CANCEL = "app.eardrama.DOWNLOADS_CANCEL"
        private const val ID = 7301
    }

    init {
        context.getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CHANNEL, "Downloads", NotificationManager.IMPORTANCE_LOW))
        scope.launch {
            combine(store.records, store.runStartMs, store.paused) { records, start, paused ->
                DownloadRunState.of(records.values, start, paused)
            }.collect { show(it) }
        }
    }

    @SuppressLint("MissingPermission")
    private fun show(run: DownloadRunState?) {
        val manager = NotificationManagerCompat.from(context)
        if (run == null || run.active == 0 || run.paused) {
            manager.cancel(ID)
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        val cancel = PendingIntent.getBroadcast(
            context, 0,
            Intent(context, DownloadCancelReceiver::class.java).setAction(ACTION_CANCEL),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("Downloads")
            .setContentText(runHeadline(run))
            .setProgress(100, (run.fraction * 100).toInt(), false)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .addAction(0, "Cancel", cancel)
            .build()
        manager.notify(ID, notification)
    }
}

class DownloadCancelReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != DownloadRunNotifier.ACTION_CANCEL) return
        (context.applicationContext as AppNameApplication).container.downloads.cancelRun()
    }
}
