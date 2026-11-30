package com.example.appname.data

import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * Radio mode's chrome (RADIOS-DESIGN §4.2, Decision 094), the rules js/radio-mode.js keeps on the web and
 * apple/Core/Radios/RadioChrome.swift on Apple, as plain values so every Android screen and the tests read the same
 * ones. Nothing here draws or touches audio. `tools/test_radio_chrome_parity.py` holds the three to one rule.
 */
object RadioChrome {
    /** What can hold the chrome up (rule 3). */
    data class Facts(
        val talkBack: Boolean = false,
        val switchAccess: Boolean = false,
        val guest: Boolean = false,
        val phase: RadioSpec.Phase = RadioSpec.Phase.Playing,
        val online: Boolean = true,
        val focusInChrome: Boolean = false,
        val menuOpen: Boolean = false,
        val sheetOpen: Boolean = false,
    )

    /** Whether the chrome must stay shown. [forGood] asks only for what holds it for the whole session. */
    fun holds(f: Facts, forGood: Boolean = false): Boolean {
        if (f.talkBack || f.switchAccess || f.guest) return true
        if (forGood) return false
        return f.phase == RadioSpec.Phase.Loading || f.phase == RadioSpec.Phase.Buffering || f.phase == RadioSpec.Phase.Error || !f.online ||
            f.focusInChrome || f.menuOpen || f.sheetOpen
    }

    /** What woke the screen. A radio control's own input turns the radio and never reveals the chrome (rule 2). */
    enum class Input { Tap, Pointer, Key, Remote, RadioControl }

    /**
     * The fade: shown on start, hidden after [idleMs] without a wake unless held, when it waits another [idleMs] and asks
     * again. Times are passed in (milliseconds), so a screen drives it from its clock and a test from numbers. Each
     * change returns a new value, so Compose state holds it as is.
     */
    data class Fader(
        val idleMs: Long,
        val on: Boolean = false,
        val hidden: Boolean = false,
        /** When the next fade check is due; null while off. */
        val deadline: Long? = null,
    ) {
        fun start(now: Long) = copy(on = true, hidden = false, deadline = now + idleMs)
        fun stop() = copy(on = false, hidden = false, deadline = null)

        /** An input: anything but a radio control's own reveals the chrome and re-arms the timer. */
        fun wake(input: Input, now: Long): Fader {
            if (!on || input == Input.RadioControl) return this
            return copy(hidden = false, deadline = now + idleMs)
        }

        /** A TV's Back with the chrome shown hides it at once (§10.3: Back hides them first, a second leaves). */
        fun forceHide(): Fader = if (!on) this else copy(hidden = true, deadline = null)

        /**
         * Called at or after [deadline]: hides unless held, else waits another idle. A hold that arrives while hidden
         * (TalkBack starts, a load begins) reveals at once.
         */
        fun tick(now: Long, held: Boolean): Fader {
            if (!on) return this
            if (held) return copy(hidden = false, deadline = now + idleMs)
            val d = deadline ?: return this
            if (now < d) return this
            return copy(hidden = true, deadline = null)
        }
    }

    /** A frame in dp, top-left origin. */
    data class Frame(val x: Float, val y: Float, val w: Float, val h: Float) {
        val right get() = x + w
        val bottom get() = y + h
    }

    /** Where the set stands, faded and shown (rules 1 and 4). */
    data class Placement(
        /** The set's frame with the chrome faded: centered in the room less the gutter. */
        val faded: Frame,
        /** The set's frame with the chrome shown; null when it would be under the floor (the set steps out, rule 4). */
        val shown: Frame?,
        /** The panel is a band at the right (side) rather than a block at the bottom (stacked). */
        val side: Boolean,
        /** The band's or block's frame. */
        val panel: Frame,
    )

    const val FLOOR = 240f
    /** A TV's floor: tvOS's 240 pt on its 1080 pt screen is 120 dp on Android TV's 540 dp one (R7e). */
    const val TV_FLOOR = 120f
    const val BAND_MAX = 400f
    /** The narrowest band the transport and the five 48 dp slots fit across; narrower never counts as fitting (R7d). */
    const val BAND_MIN = 320f

    /** The gutter: 8 dp in phone portrait, 16 elsewhere. */
    fun gutter(w: Float, h: Float): Float = if (w < 600f && h > w) 8f else 16f

    /**
     * Stacked or side, whichever draws the set larger; stacked on a tie or when the band's contents do not fit.
     * [w] x [h] is the safe area, [aspect] the set's width over its height, [maxHeight] the largest the sprites allow,
     * [top] the top strip's height, [stackHeight] the bottom block's height at the room's width, [bandFits] whether the
     * panel fits a band of min(400, 40%) at the room's height.
     */
    fun place(
        w: Float, h: Float, aspect: Float, maxHeight: Float = Float.POSITIVE_INFINITY, top: Float, stackHeight: Float,
        bandFits: Boolean = true,
        floor: Float = FLOOR,
    ): Placement {
        val g = gutter(w, h)
        fun tall(ww: Float, hh: Float) = max(0f, floor(min(min(hh, ww / aspect), maxHeight)))
        val fullH = tall(w - 2 * g, h - 2 * g)
        val faded = Frame((w - fullH * aspect) / 2, (h - fullH) / 2, fullH * aspect, fullH)
        val band = min(BAND_MAX, w * 0.4f)
        val stackedH = tall(w - 2 * g, h - top - stackHeight - g)
        val sideH = if (bandFits && band >= BAND_MIN) tall(w - band - 2 * g, h - top - 2 * g) else 0f
        if (sideH > stackedH) {
            val rest = w - band
            val y = top + g + (h - top - 2 * g - sideH) / 2
            val shown = Frame((rest - sideH * aspect) / 2, y, sideH * aspect, sideH)
            return Placement(faded, if (sideH >= floor) shown else null, true, Frame(rest, top, band, h - top))
        }
        val shown = Frame((w - stackedH * aspect) / 2, top, stackedH * aspect, stackedH)
        return Placement(faded, if (stackedH >= floor) shown else null, false, Frame(0f, h - stackHeight, w, stackHeight))
    }

    /** The screen is kept on only while radio mode shows and audio plays (rule 5). */
    fun keepAwake(showing: Boolean, playing: Boolean): Boolean = showing && playing
}
