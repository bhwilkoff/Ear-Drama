package com.example.appname.data

import okhttp3.Interceptor
import okhttp3.OkHttpClient

/**
 * Every OkHttp client the app makes passes here. [standIn] is null in the debug and release builds; only the screen capture
 * build sets it (src/shots), before the app starts, so it can answer every request from invented data.
 */
object NetworkSeam {
    @Volatile var standIn: Interceptor? = null
}

/** Add last: the capture build's answer ends the chain. */
fun OkHttpClient.Builder.standIn(): OkHttpClient.Builder = apply { NetworkSeam.standIn?.let { addInterceptor(it) } }
