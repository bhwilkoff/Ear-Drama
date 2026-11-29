package com.example.appname.data

import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.hypot

/**
 * The period radios' rules (Decision 093, RADIOS-DESIGN §3, §6), pure: no clock, chance or device query; the caller
 * passes everything. The Kotlin twin of js/radio-core.js and apple/Core/Radios/RadioSpec.swift, held to
 * catalog/tests/golden/radio_spec.json by RadioSpecTest. RadioArt draws what it decides.
 */
object RadioSpec {
    const val KEY_ON = "ed.radio.on"
    const val KEY_PIN = "ed.radio.pin"
    const val KEY_LAST = "ed.radio.last"

    // Pairing (§3.2)

    /** [held] is a live session's set, held across its slots (§3.3). */
    data class Item(val year: Int? = null, val date: String? = null, val held: Held? = null) {
        data class Held(val radio: String, val year: Int?)
    }

    data class Prefs(val on: Boolean = false, val pin: String = "", val last: String = "")

    data class Pairing(val radio: String, val year: Int?)

    fun yearOf(item: Item): Int? {
        item.year?.let { return it }
        val date = item.date ?: return null
        if (date.length < 4) return null
        val head = date.take(4)
        return if (head.all { it in '0'..'9' }) head.toInt() else null
    }

    /**
     * The pin, else a live session's held set, else the air year's row, else the last radio shown, else the fallback; the
     * year is null unless the table chose, so no era is claimed.
     */
    fun pairRadio(data: RadioData, item: Item, prefs: Prefs): Pairing {
        if (prefs.pin.isNotEmpty() && prefs.pin in data.set) return Pairing(prefs.pin, null)
        item.held?.let { if (it.radio in data.set) return Pairing(it.radio, it.year) }
        val y = yearOf(item)
        if (y != null) {
            val row = data.rows.firstOrNull { it.to == null || y <= it.to }
            if (row != null && row.radio in data.set) return Pairing(row.radio, y)
        }
        if (prefs.last.isNotEmpty() && prefs.last in data.set) return Pairing(prefs.last, null)
        return Pairing(data.fallback, null)
    }

    // The menu (§8.1) and the stored keys' reading (§8.3)

    fun menu(data: RadioData): List<Pair<String, String>> =
        listOf("off" to "Off", "match" to "Match the air date") + data.set.map { it to (data.radios[it]?.name ?: it) }

    fun choice(prefs: Prefs, data: RadioData?): String {
        if (!prefs.on) return "off"
        if (prefs.pin.isNotEmpty() && (data == null || prefs.pin in data.set)) return prefs.pin
        return "match"
    }

    // State in (§6.1)

    enum class Phase { Idle, Loading, Playing, Buffering, Paused, Error }

    data class Caps(val volumeSettable: Boolean = false, val levelAvailable: Boolean = false, val remote: Boolean = false, val guest: Boolean = false)

    /** The sleep timer's choice: "off", "end", or its minutes as text. */
    data class Sleep(val choice: String = "off", val remaining: Double? = null, val fade: Double = 1.0)

    data class State(
        val phase: Phase = Phase.Idle,
        val online: Boolean = true,
        val position: Double = 0.0,
        val duration: Double? = null,
        val ahead: Double? = null,
        val band: String = "episode",
        val live: Boolean = false,
        val stations: List<String>? = null,
        val station: Int? = null,
        val volume: Double? = null,
        val caps: Caps = Caps(),
        val level: Boolean? = null,
        val sleep: Sleep = Sleep(),
        val clockH: Int = 0,
        val clockM: Int = 0,
        val year: Int? = null,
    )

    // Spec out (§6.1); the golden pins every field

    sealed interface Value {
        data class Number(val n: Double) : Value
        data class Bool(val b: Boolean) : Value
        data class Text(val s: String) : Value
    }

    enum class Role { Control, Readout, Trim }

    data class Lamp(val level: Double, val fadeMs: Double)
    data class Eye(val on: Boolean, val wedgeDeg: Double)
    data class Mark(val at: Double, val text: String?)
    data class Scale(val band: String, val marks: List<Mark>)
    data class ControlOut(
        val deg: Double? = 0.0,
        val detent: String? = null,
        val role: Role = Role.Control,
        val value: Value? = null,
        val valueText: String? = null,
        val label: String? = null,
    ) {
        val number: Double? get() = (value as? Value.Number)?.n
    }
    data class Button(val text: String?, val down: Boolean, val role: Role)
    data class Hands(val hourDeg: Double, val minuteDeg: Double)

    data class Out(
        val radio: String,
        val label: String,
        val lamp: Lamp,
        val eye: Eye?,
        val scale: Scale,
        val needle: Double,
        val controls: Map<String, ControlOut>,
        val buttons: Map<String, Button>,
        val clockHands: Hands,
    )

    private fun clamp01(v: Double) = v.coerceIn(0.0, 1.0)
    /** JavaScript's Math.round (halves toward +infinity), so the stacks agree at the hundredth. */
    private fun jsRound(v: Double) = floor(v + 0.5)
    private fun r2(v: Double) = jsRound(v * 100) / 100
    private fun minutes(n: Int) = "$n ${if (n == 1) "minute" else "minutes"}"

    /** Units along a scale between two points. */
    fun span(sc: RadioData.Layer, a: Double, b: Double): Double {
        if (sc.shape == "line") return hypot(sc.to[0] - sc.from[0], sc.to[1] - sc.from[1]) * abs(b - a)
        val sweep = abs(sc.toDeg - sc.fromDeg) * Math.PI / 180
        return sc.r * abs(b - a) * sweep
    }

    /** Drops the text of a middle mark that would crowd its kept neighbors at the drawn size (§2.6). */
    fun fitMarks(sc: RadioData.Layer, marks: List<Mark>, n: RadioData.Numbers): List<Mark> {
        fun half(t: String?) = t?.let { it.length * sc.size * n.charEm / 2 } ?: 0.0
        val pad = sc.size * n.labelGapEm
        val out = marks.map { Mark(r2(it.at), it.text) }.toMutableList()
        if (out.size < 3) return out
        val last = out.last()
        var prev = out[0]
        for (i in 1 until out.size - 1) {
            val m = out[i]
            val fitsPrev = span(sc, prev.at, m.at) >= half(prev.text) + half(m.text) + pad
            val fitsLast = span(sc, m.at, last.at) >= half(m.text) + half(last.text) + pad
            if (fitsPrev && fitsLast) prev = m else out[i] = m.copy(text = null)
        }
        return out
    }

    fun episodeMarks(sc: RadioData.Layer, duration: Double?, n: RadioData.Numbers): List<Mark> {
        if (duration == null || duration <= 0) return emptyList()
        val total = duration / 60
        val step = n.minuteSteps.firstOrNull { floor(total / it) <= sc.maxMarks - 1 } ?: n.minuteSteps.lastOrNull() ?: 60
        val marks = ArrayList<Mark>()
        var k = 0
        while (k * step <= total + 1e-9) {
            marks += Mark((k * step * 60).toDouble() / duration, (k * step).toString())
            k++
        }
        return marks
    }

    fun stationMarks(stations: List<String>): List<Mark> {
        val n = stations.size
        return stations.mapIndexed { i, s -> Mark(if (n > 1) i.toDouble() / (n - 1) else 0.0, s) }
    }

    fun radioSpec(data: RadioData, radioId: String, s: State): Out? {
        if (radioId !in data.set) return null
        val radio = data.radios[radioId] ?: return null
        val sc = radio.scale ?: return null
        val n = data.numbers
        val caps = s.caps
        val dead = s.phase == Phase.Idle || s.phase == Phase.Paused || s.phase == Phase.Error
        val hasBand = radio.controls.any { it.verb == "band" }
        val stations = s.stations.orEmpty()
        val stationsOK = stations.isNotEmpty()

        // Live shows Stations (§4.3) unless a set with a switch is on Episode.
        var band = "episode"
        if (stationsOK && (if (s.live) !(hasBand && s.band == "episode") else (hasBand && s.band == "stations"))) band = "stations"
        val marks = if (band == "stations") stationMarks(stations) else episodeMarks(sc, s.duration, n)
        val fitted = fitMarks(sc, marks, n)
        val liveStation = if (s.live) s.station else null
        var needle = 0.0
        if (band == "stations") {
            if (liveStation != null && liveStation in fitted.indices) needle = fitted[liveStation].at
        } else if (s.duration != null && s.duration > 0) {
            needle = r2(clamp01(s.position / s.duration))
        }

        // The lamp follows the real load and the sleep fade (§6.2).
        var lamp = 0.0
        var fadeMs = n.lampFadeOffMs
        if (s.phase == Phase.Loading) {
            lamp = 0.15 + 0.85 * minOf(1.0, (s.ahead ?: 0.0) / n.lampReadyS); fadeMs = n.lampFadeOnMs
        } else if (s.phase == Phase.Playing || s.phase == Phase.Buffering) {
            lamp = 1.0; fadeMs = n.lampFadeOnMs
        }
        if (!dead) lamp *= s.sleep.fade

        var eye: Eye? = null
        var signal = "None"
        radio.controls.firstOrNull { it.kind == "eye" }?.let { eyeC ->
            if (dead) {
                eye = Eye(false, eyeC.maxDeg)
            } else {
                val q = when {
                    caps.remote -> 1.0
                    s.ahead == null || (s.phase == Phase.Buffering && s.ahead == 0.0) -> 0.0
                    else -> jsRound(minOf(1.0, s.ahead / n.eyeFullS) * (n.eyeSteps - 1)) / (n.eyeSteps - 1)
                }
                eye = Eye(true, r2(eyeC.minDeg + (eyeC.maxDeg - eyeC.minDeg) * (1 - q)))
                signal = if (q >= 0.6) "Strong" else if (q > 0) "Weak" else "None"
            }
        }

        val controls = LinkedHashMap<String, ControlOut>()
        val buttons = LinkedHashMap<String, Button>()
        for (c in radio.controls) {
            var out = ControlOut(deg = 0.0)
            when {
                c.verb == "power-volume" || c.verb == "power" -> {
                    val settable = c.verb == "power-volume" && caps.volumeSettable && !caps.remote
                    out = out.copy(label = if (settable) "Power and volume" else "Power")
                    out = if (dead) {
                        out.copy(deg = c.detentDeg("off"), detent = "off", value = Value.Number(0.0), valueText = "Off")
                    } else if (s.volume != null && c.range != null) {
                        val v = clamp01(s.volume)
                        out.copy(
                            detent = "on", deg = r2(c.range.first + v * (c.range.second - c.range.first)), value = Value.Number(r2(v)),
                            valueText = "On, volume ${jsRound(v * 100).toInt()} percent",
                        )
                    } else {
                        out.copy(detent = "on", deg = c.detentDeg("on"), valueText = "On")
                    }
                    if (caps.guest) out = out.copy(role = Role.Readout)
                }
                c.verb == "tune" -> {
                    val turn = 360 * (c.turns ?: 1.0)
                    out = out.copy(deg = r2(needle * turn))
                    if (band == "stations") {
                        out = out.copy(
                            label = "Station",
                            value = liveStation?.let { Value.Number(it.toDouble()) },
                            valueText = liveStation?.let { stations.getOrNull(it) } ?: "No station",
                        )
                        if (caps.guest) out = out.copy(role = Role.Readout)
                    } else {
                        out = out.copy(label = "Position")
                        val d = s.duration
                        out = if (s.live) {
                            out.copy(role = Role.Readout, valueText = "Live: follows the clock", value = Value.Number(r2(s.position)))
                        } else if (d != null && d > 0) {
                            out.copy(
                                value = Value.Number(r2(s.position)),
                                valueText = "${minutes(floor(s.position / 60).toInt())} of ${jsRound(d / 60).toInt()}",
                                role = if (caps.guest) Role.Readout else Role.Control,
                            )
                        } else {
                            out.copy(role = Role.Trim)
                        }
                    }
                }
                c.verb == "band" -> {
                    out = out.copy(
                        label = "Band", detent = band, deg = c.detentDeg(band), value = Value.Text(band),
                        valueText = if (band == "stations") "Stations" else "Episode",
                        role = if (stationsOK) Role.Control else Role.Trim,
                    )
                }
                c.verb == "tone" -> {
                    out = out.copy(label = "Level volume")
                    val level = s.level
                    out = if (level != null) {
                        val dt = if (level) "on" else "off"
                        out.copy(detent = dt, deg = c.detentDeg(dt), value = Value.Bool(level), valueText = if (level) "On" else "Off")
                    } else {
                        out.copy(role = Role.Trim, deg = c.detentDeg("off"), detent = "off")
                    }
                }
                c.verb == "sleep" -> {
                    val off = c.detentDeg("off") ?: 0.0
                    val detent = if (c.detentDeg(s.sleep.choice) == null) "off" else s.sleep.choice
                    out = out.copy(label = "Sleep timer", detent = detent, value = Value.Text(detent), deg = c.detentDeg(detent))
                    out = when (detent) {
                        "off" -> out.copy(valueText = "Off")
                        "end" -> out.copy(valueText = "End of this episode")
                        else -> {
                            val total = (detent.toDoubleOrNull() ?: 0.0) * 60
                            val left = s.sleep.remaining?.coerceIn(0.0, total) ?: total
                            out.copy(
                                deg = r2(off + ((out.deg ?: off) - off) * (if (total > 0) left / total else 0.0)),
                                valueText = "${minutes(ceil(left / 60).toInt())} left",
                            )
                        }
                    }
                    if (caps.guest) out = out.copy(role = Role.Readout)
                }
                c.kind == "eye" -> out = out.copy(label = "Signal", role = Role.Readout, deg = eye?.wedgeDeg, value = Value.Text(signal), valueText = signal)
                c.kind == "clock" -> out = out.copy(label = "Clock", role = Role.Readout)
                c.kind == "button" -> {
                    val name = if (c.index == 0) "Dial" else if (stationsOK) stations.getOrNull(c.index - 1) else null
                    val down = if (c.index == 0) !s.live else (s.live && s.station == c.index - 1)
                    buttons[c.id] = Button(name, down, if (name == null) Role.Trim else if (caps.guest) Role.Readout else Role.Control)
                    continue
                }
            }
            controls[c.id] = out
        }

        val name = radio.name
        val base = if (name.lowercase().endsWith(" radio")) name else "$name radio"
        return Out(
            radio = radioId,
            label = s.year?.let { "$base, a set like those of $it" } ?: base,
            lamp = Lamp(r2(lamp), fadeMs),
            eye = eye,
            scale = Scale(band, fitted),
            needle = needle,
            controls = controls,
            buttons = buttons,
            clockHands = Hands(r2((s.clockH % 12) * 30.0 + s.clockM * 0.5), r2(s.clockM * 6.0)),
        )
    }
}
