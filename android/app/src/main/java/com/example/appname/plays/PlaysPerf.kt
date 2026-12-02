package com.example.appname.plays

import com.example.appname.BuildConfig

/** Timestamps for the library's cold load (grep logcat for EDPERF), in a debug or `benchmark` build; a release build runs the block and says nothing. */
internal object PlaysPerf {
    private val start = System.nanoTime()
    val on: Boolean get() = BuildConfig.DEBUG || BuildConfig.PERF

    /** Milliseconds since this process began, for a mark such as "the shelves drew": the whole cold start, not only our code. */
    fun sinceProcessStart(label: String) {
        if (!on) return
        println("EDPERF process+${android.os.SystemClock.elapsedRealtime() - android.os.Process.getStartElapsedRealtime()}ms $label")
    }

    inline fun <T> time(label: String, detail: () -> String = { "" }, block: () -> T): T {
        if (!on) return block()
        val t0 = System.nanoTime()
        val out = block()
        say(label, t0, detail())
        return out
    }

    fun say(label: String, since: Long, detail: String = "") {
        if (!on) return
        val now = System.nanoTime()
        println("EDPERF +${(now - start) / 1_000_000}ms $label took ${(now - since) / 1_000_000}ms on ${Thread.currentThread().name} $detail")
    }
}
