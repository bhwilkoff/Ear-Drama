package com.example.appname.plays

import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Where a studio's takes, runs and playbacks run. A composable's own scope ends when the layout that drew it leaves the
 * composition, and a rotation or a fold swaps the phone's dock for the wide pane: a run launched from the old dock was
 * cancelled mid-listen, the phase stayed Listening, and Stop never reached it (Pixel 8a, 2026-12-20). The studio's work
 * lives until the studio closes.
 */
class TakeWork(dispatcher: CoroutineDispatcher = Dispatchers.Main.immediate) {
    private val job = SupervisorJob()
    private val scope = CoroutineScope(job + dispatcher)

    fun launch(block: suspend () -> Unit) { scope.launch { block() } }

    fun cancel() = job.cancel()
}
