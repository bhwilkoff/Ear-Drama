package com.example.appname.ui.screens

/**
 * Where a recorder stands before its first take (PLAYS-DESIGN §4.3, research 11 E3): the microphone permission and the
 * headphones check. The studio, the Sound part and a reading room's Record share it. No view code here.
 */
enum class StudioGate {
    Ready,

    /** Denied once: Android will show its prompt again, so Start recording stays beside Open settings. */
    MicrophoneDenied,

    /** Android will not show its prompt again: only the app's settings page can allow the microphone. */
    MicrophoneBlocked,
    NeedsHeadphones,
    ;

    val microphoneOff: Boolean get() = this == MicrophoneDenied || this == MicrophoneBlocked

    /** Back in the app: a microphone allowed in Settings returns the gate to ready, and nothing else moves it. */
    fun resumed(granted: Boolean): StudioGate = if (granted && microphoneOff) Ready else this

    companion object {
        /** The system prompt was answered no; [mayAskAgain] is `shouldShowRequestPermissionRationale`, read after the answer. */
        fun denied(mayAskAgain: Boolean): StudioGate = if (mayAskAgain) MicrophoneDenied else MicrophoneBlocked
    }
}
