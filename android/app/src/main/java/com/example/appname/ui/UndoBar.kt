package com.example.appname.ui

import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.runtime.staticCompositionLocalOf
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/** One bar at the foot of the screens for a quiet act the person can take back (Continue's Remove and Mark as played). */
class UndoBar(val host: SnackbarHostState, private val scope: CoroutineScope) {
    fun offer(message: String, undo: suspend () -> Unit) {
        scope.launch {
            host.currentSnackbarData?.dismiss()
            if (host.showSnackbar(message, actionLabel = "Undo", duration = SnackbarDuration.Short) == SnackbarResult.ActionPerformed) undo()
        }
    }
}

val LocalUndoBar = staticCompositionLocalOf<UndoBar?> { null }
