package com.example.appname.plays

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** A take that a layout change must not end: the rotation swaps the dock for the pane and cancels the dock's own scope. */
class TakeWorkTest {
    @Test fun `a run started through the studio survives the scope of the layout that pressed the button`() = runBlocking {
        val layout = CoroutineScope(Job() + Dispatchers.Unconfined)
        val work = TakeWork(Dispatchers.Unconfined)
        val release = CompletableDeferred<Unit>()
        var finished = false
        work.launch { release.await(); finished = true }
        layout.cancel()
        assertFalse("still listening after the layout left", finished)
        release.complete(Unit)
        assertTrue("the run finished when Stop came", finished)
    }

    @Test fun `the layout's own scope would have ended the same run`() = runBlocking {
        val layout = CoroutineScope(Job() + Dispatchers.Unconfined)
        val release = CompletableDeferred<Unit>()
        var finished = false
        val job = layout.launch { release.await(); finished = true }
        layout.cancel()
        release.complete(Unit)
        assertTrue(job.isCancelled)
        assertFalse(finished)
    }

    @Test fun `closing the studio ends its work`() = runBlocking {
        val work = TakeWork(Dispatchers.Unconfined)
        val release = CompletableDeferred<Unit>()
        var finished = false
        work.launch { release.await(); finished = true }
        work.cancel()
        release.complete(Unit)
        assertFalse(finished)
    }
}
