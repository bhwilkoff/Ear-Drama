package com.example.appname.data

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull

/**
 * design-radios.json, read as shipped (Decision 093, RADIOS-DESIGN §2). Every client reads the one file; nothing here
 * edits or derives it. A `v` above [VERSION] reads as null: the picture stays (§2.1). The Kotlin twin of
 * apple/Core/Radios/RadioSpecData.swift.
 */
data class RadioData(
    val v: Int,
    val set: List<String>,
    val rows: List<Row>,
    val fallback: String,
    val numbers: Numbers,
    val textures: Map<String, Texture>,
    val materials: Map<String, Material>,
    val parts: Map<String, List<Layer>>,
    val radios: Map<String, Radio>,
) {
    data class Row(val to: Int?, val radio: String)

    data class Numbers(
        val lampReadyS: Double = 4.0,
        val eyeFullS: Double = 20.0,
        val eyeSteps: Double = 6.0,
        val minuteSteps: List<Int> = listOf(1, 2, 5, 10, 15, 30, 60),
        val lampFadeOffMs: Double = 1000.0,
        val lampFadeOnMs: Double = 300.0,
        val swapMs: Double = 250.0,
        val needleHz: Double = 1.0,
        val darkGlow: Double = 1.4,
        val slowDragPtS: Double = 40.0,
        val charEm: Double = 0.56,
        val labelGapEm: Double = 0.6,
        val volumeStep: Double = 0.05,
        val sleepMinutes: List<Int> = listOf(15, 30, 45, 60),
        /** Radio mode's chrome fades after this many seconds without input (RADIOS-DESIGN §4.2 rule 2); 4 until the data has it. */
        val chromeIdleS: Double = 4.0,
    )

    data class Texture(val w: Double, val h: Double)

    data class Gradient(val linear: Boolean, val angleDeg: Double, val center: List<Double>, val r: Double, val stops: List<Pair<Double, String>>)

    data class TextureUse(val tile: String, val opacity: Double, val scale: Double, val blend: String)

    data class Sheen(
        val kind: String,
        val angleDeg: Double = 0.0,
        val at: Double = 0.0,
        val width: Double = 0.0,
        val opacity: Double = 0.0,
        val center: List<Double> = listOf(0.5, 0.5),
        val r: Double = 0.5,
        val offset: List<Double> = listOf(0.0, 0.0),
        val soft: Double = 0.0,
    )

    data class Material(
        val base: String,
        val gradient: Gradient?,
        val textures: List<TextureUse>,
        val sheens: List<Sheen>,
        val agingTint: String?,
        val agingAmount: Double,
    )

    data class Bevel(val w: Double, val hi: Double, val lo: Double, val inset: Boolean, val spec: Double)
    data class Wear(val kind: String, val width: Double, val strength: Double, val around: String?, val from: Double)
    data class Grain(val angleDeg: Double, val mirror: Boolean, val shift: List<Double>)
    data class Needle(val pivot: List<Double>, val len: Double, val width: Double, val hub: Double?, val material: String?, val y: Double)

    /** One layer of any kind (§2.4); a field a kind does not use is left at its default. */
    data class Layer(
        val id: String,
        val kind: String,
        val d: String? = null,
        val x: Double = 0.0, val y: Double = 0.0, val w: Double = 0.0, val h: Double = 0.0, val rx: Double? = null,
        val cx: Double? = null, val cy: Double = 0.0, val ry: Double = 0.0,
        val layers: List<Layer> = emptyList(),
        val cloth: String? = null,
        val blur: Double = 0.0,
        val opacity: Double? = null,
        val offset: List<Double> = listOf(0.0, 0.0),
        val highlight: List<Sheen> = emptyList(),
        val material: String? = null,
        val grain: Grain? = null,
        val clip: String? = null,
        val wear: List<Wear> = emptyList(),
        val darkAmbient: Double? = null,
        val darkTint: String? = null,
        val bevel: Bevel? = null,
        val fixed: Boolean = false,
        val at: List<Double> = listOf(0.0, 0.0),
        val r: Double = 0.0,
        val haloR: Double = 0.0, val haloClip: String? = null, val spill: String? = null,
        // part (trim, §2.4): a shared part placed at `at`, scaled r/100, its turning layers set once at `deg`
        val part: String? = null, val deg: Double = 0.0,
        val shape: String = "arc",
        val c: List<Double> = listOf(0.0, 0.0),
        val fromDeg: Double = 0.0, val toDeg: Double = 0.0,
        val from: List<Double> = listOf(0.0, 0.0), val to: List<Double> = listOf(0.0, 0.0),
        val tick: Double = 0.0, val textR: Double = 0.0, val textDy: Double = 0.0,
        val ink: String = "dial-ink", val font: String = "text",
        /** The material the scale is printed on (§2.6), which picks the high-contrast ink. */
        val face: String = "dial-face",
        val size: Double = 20.0,
        val maxMarks: Int = 7,
        val needle: Needle? = null,
    ) {
        val isEllipse: Boolean get() = cx != null && rx != null
    }

    data class Detent(val value: String, val deg: Double)
    data class Hand(val len: Double, val w: Double)

    data class Control(
        val id: String,
        val kind: String,
        val verb: String?,
        val part: String?,
        val at: List<Double>,
        val r: Double = 0.0, val hitR: Double? = null,
        val w: Double = 0.0, val h: Double = 0.0,
        val detents: List<Detent> = emptyList(),
        val range: Pair<Double, Double>? = null,
        val turns: Double? = null,
        val index: Int = 0,
        val minDeg: Double = 0.0, val maxDeg: Double = 0.0,
        val hour: Hand? = null, val minute: Hand? = null, val handMaterial: String? = null,
    ) {
        fun detentDeg(value: String): Double? = detents.firstOrNull { it.value == value }?.deg
    }

    data class Radio(val id: String, val name: String, val viewBox: List<Double>, val layers: List<Layer>, val controls: List<Control>) {
        val aspect: Double get() = viewBox[0] / viewBox[1]
        val scale: Layer? get() = layers.firstOrNull { it.kind == "scale" }
    }

    /**
     * The ten-foot reading (RADIOS-DESIGN §10.3): at most five marks, and words no smaller than [floor] when the radio is
     * drawn [height] tall (both in dp), so the crowding rule drops what will not fit at that size.
     */
    fun tenFoot(height: Double, floor: Double): RadioData = copy(
        radios = radios.mapValues { (_, radio) ->
            val k = height / radio.viewBox[1]
            radio.copy(layers = radio.layers.map { l -> if (l.kind != "scale") l else l.copy(maxMarks = minOf(l.maxMarks, 5), size = maxOf(l.size, floor / k)) })
        },
    )

    companion object {
        const val VERSION = 1

        fun parse(text: String): RadioData? {
            val o = runCatching { Json.parseToJsonElement(text) as? JsonObject }.getOrNull() ?: return null
            val v = int(o["v"]) ?: 0
            if (v > VERSION) return null
            val pairing = o["pairing"] as? JsonObject ?: JsonObject(emptyMap())
            val rows = objects(pairing["rows"]).map { Row(int(it["to"]), str(it["radio"]) ?: "") }
            val n = o["numbers"] as? JsonObject ?: JsonObject(emptyMap())
            val d = Numbers()
            val numbers = Numbers(
                lampReadyS = num(n["lampReadyS"]) ?: d.lampReadyS,
                eyeFullS = num(n["eyeFullS"]) ?: d.eyeFullS,
                eyeSteps = num(n["eyeSteps"]) ?: d.eyeSteps,
                minuteSteps = (n["minuteSteps"] as? JsonArray)?.mapNotNull { int(it) } ?: d.minuteSteps,
                lampFadeOffMs = num(n["lampFadeOffMs"]) ?: d.lampFadeOffMs,
                lampFadeOnMs = num(n["lampFadeOnMs"]) ?: d.lampFadeOnMs,
                swapMs = num(n["swapMs"]) ?: d.swapMs,
                needleHz = num(n["needleHz"]) ?: d.needleHz,
                darkGlow = num(n["darkGlow"]) ?: d.darkGlow,
                slowDragPtS = num(n["slowDragPtS"]) ?: d.slowDragPtS,
                charEm = num(n["charEm"]) ?: d.charEm,
                labelGapEm = num(n["labelGapEm"]) ?: d.labelGapEm,
                volumeStep = num(n["volumeStep"]) ?: d.volumeStep,
                sleepMinutes = (n["sleepMinutes"] as? JsonArray)?.mapNotNull { int(it) } ?: d.sleepMinutes,
                chromeIdleS = num(n["chromeIdleS"]) ?: d.chromeIdleS,
            )
            val textures = (o["textures"] as? JsonObject).orEmpty().mapValues { (_, t) ->
                val t2 = t as? JsonObject
                Texture(num(t2?.get("w")) ?: 1.0, num(t2?.get("h")) ?: 1.0)
            }
            val materials = (o["materials"] as? JsonObject).orEmpty().mapValues { (_, m) -> material(m as? JsonObject ?: JsonObject(emptyMap())) }
            val parts = (o["parts"] as? JsonObject).orEmpty().mapValues { (_, p) -> objects((p as? JsonObject)?.get("layers")).map(::layer) }
            val radios = (o["radios"] as? JsonObject).orEmpty().mapValues { (id, r0) ->
                val r = r0 as? JsonObject ?: JsonObject(emptyMap())
                Radio(
                    id, str(r["name"]) ?: id, nums(r["viewBox"]) ?: listOf(1000.0, 1000.0),
                    objects(r["layers"]).map(::layer), objects(r["controls"]).map(::control),
                )
            }
            val set = (o["set"] as? JsonArray)?.mapNotNull { str(it) }.orEmpty()
            return RadioData(v, set, rows, str(pairing["fallback"]) ?: "", numbers, textures, materials, parts, radios)
        }

        private fun prim(e: JsonElement?): JsonPrimitive? = e as? JsonPrimitive
        private fun num(e: JsonElement?): Double? = prim(e)?.takeIf { !it.isString }?.doubleOrNull
        private fun int(e: JsonElement?): Int? = num(e)?.toInt()
        private fun str(e: JsonElement?): String? = prim(e)?.takeIf { it.isString }?.content
        private fun bool(e: JsonElement?): Boolean? = prim(e)?.takeIf { !it.isString }?.booleanOrNull
        private fun nums(e: JsonElement?): List<Double>? = (e as? JsonArray)?.mapNotNull { num(it) }
        private fun objects(e: JsonElement?): List<JsonObject> = when (e) {
            is JsonArray -> e.mapNotNull { it as? JsonObject }
            is JsonObject -> listOf(e)
            else -> emptyList()
        }

        private fun sheen(s: JsonObject) = Sheen(
            kind = str(s["kind"]) ?: "band", angleDeg = num(s["angleDeg"]) ?: 0.0, at = num(s["at"]) ?: 0.0,
            width = num(s["width"]) ?: 0.0, opacity = num(s["opacity"]) ?: 0.0, center = nums(s["center"]) ?: listOf(0.5, 0.5),
            r = num(s["r"]) ?: 0.5, offset = nums(s["offset"]) ?: listOf(0.0, 0.0), soft = num(s["soft"]) ?: 0.0,
        )

        private fun material(m: JsonObject): Material {
            val g = m["gradient"] as? JsonObject
            val gradient = g?.let {
                val stops = (it["stops"] as? JsonArray).orEmpty().mapNotNull { s -> s as? JsonArray }.map { s ->
                    (num(s.getOrNull(0)) ?: 0.0) to (str(s.getOrNull(1)) ?: "#000000")
                }
                Gradient(str(it["kind"]) != "radial", num(it["angleDeg"]) ?: 180.0, nums(it["center"]) ?: listOf(0.5, 0.5), num(it["r"]) ?: 0.5, stops)
            }
            val textures = objects(m["texture"]).map {
                TextureUse(str(it["tile"]) ?: "", num(it["opacity"]) ?: 1.0, num(it["scale"]) ?: 1.0, str(it["blend"]) ?: "normal")
            }
            val aging = m["aging"] as? JsonObject
            return Material(str(m["base"]) ?: "#000000", gradient, textures, objects(m["sheen"]).map(::sheen), str(aging?.get("tint")), num(aging?.get("amount")) ?: 0.0)
        }

        private fun layer(l: JsonObject): Layer {
            val g = l["grain"] as? JsonObject
            val dk = l["dark"] as? JsonObject
            val b = l["bevel"] as? JsonObject
            val halo = l["halo"] as? JsonObject
            val nd = l["needle"] as? JsonObject
            return Layer(
                id = str(l["id"]) ?: "", kind = str(l["kind"]) ?: "path", d = str(l["d"]),
                x = num(l["x"]) ?: 0.0, y = num(l["y"]) ?: 0.0, w = num(l["w"]) ?: 0.0, h = num(l["h"]) ?: 0.0, rx = num(l["rx"]),
                cx = num(l["cx"]), cy = num(l["cy"]) ?: 0.0, ry = num(l["ry"]) ?: 0.0,
                layers = objects(l["layers"]).map(::layer).takeIf { l["layers"] is JsonArray }.orEmpty(),
                cloth = str(l["cloth"]), blur = num(l["blur"]) ?: 0.0, opacity = num(l["opacity"]),
                offset = nums(l["offset"]) ?: listOf(0.0, 0.0), highlight = objects(l["highlight"]).map(::sheen),
                material = str(l["material"]),
                grain = g?.let { Grain(num(it["angleDeg"]) ?: 0.0, bool(it["mirror"]) ?: false, nums(it["shift"]) ?: listOf(0.0, 0.0)) },
                clip = str(l["clip"]),
                wear = objects(l["wear"]).map { Wear(str(it["kind"]) ?: "", num(it["width"]) ?: 0.0, num(it["strength"]) ?: 0.0, str(it["around"]), num(it["from"]) ?: 0.0) },
                darkAmbient = num(dk?.get("ambient")), darkTint = str(dk?.get("tint")),
                bevel = b?.let { Bevel(num(it["w"]) ?: 0.0, num(it["hi"]) ?: 0.0, num(it["lo"]) ?: 0.0, bool(it["inset"]) ?: false, num(it["spec"]) ?: 0.0) },
                fixed = bool(l["fixed"]) ?: false,
                at = nums(l["at"]) ?: listOf(0.0, 0.0), r = num(l["r"]) ?: 0.0,
                haloR = num(halo?.get("r")) ?: 0.0, haloClip = str(halo?.get("clip")), spill = str(l["spill"]),
                part = str(l["part"]), deg = num(l["deg"]) ?: 0.0,
                shape = str(l["shape"]) ?: "arc", c = nums(l["c"]) ?: listOf(0.0, 0.0),
                fromDeg = num(l["fromDeg"]) ?: 0.0, toDeg = num(l["toDeg"]) ?: 0.0,
                from = nums(l["from"]) ?: listOf(0.0, 0.0), to = nums(l["to"]) ?: listOf(0.0, 0.0),
                tick = num(l["tick"]) ?: 0.0, textR = num(l["textR"]) ?: 0.0, textDy = num(l["textDy"]) ?: 0.0,
                ink = str(l["ink"]) ?: "dial-ink", font = str(l["font"]) ?: "text", face = str(l["face"]) ?: "dial-face", size = num(l["size"]) ?: 20.0, maxMarks = int(l["maxMarks"]) ?: 7,
                needle = nd?.let {
                    Needle(nums(it["pivot"]) ?: listOf(0.0, 0.0), num(it["len"]) ?: 0.0, num(it["width"]) ?: 3.0, num(it["hub"]), str(it["material"]), num(it["y"]) ?: 0.0)
                },
            )
        }

        private fun control(c: JsonObject): Control {
            val range = c["range"] as? JsonObject
            val hands = c["hands"] as? JsonObject
            fun hand(e: JsonElement?): Hand? = (e as? JsonObject)?.let { Hand(num(it["len"]) ?: 0.0, num(it["w"]) ?: 0.0) }
            return Control(
                id = str(c["id"]) ?: "", kind = str(c["kind"]) ?: "knob", verb = str(c["verb"]), part = str(c["part"]),
                at = nums(c["at"]) ?: listOf(0.0, 0.0), r = num(c["r"]) ?: 0.0, hitR = num(c["hitR"]),
                w = num(c["w"]) ?: 0.0, h = num(c["h"]) ?: 0.0,
                // A detent's value may be a number in the file (the sleep knob's minutes); it is read as its text.
                detents = objects(c["detents"]).map { Detent(prim(it["value"])?.content ?: "", num(it["deg"]) ?: 0.0) },
                range = range?.let { (num(it["fromDeg"]) ?: 0.0) to (num(it["toDeg"]) ?: 0.0) },
                turns = num(c["turns"]), index = int(c["index"]) ?: 0,
                minDeg = num(c["minDeg"]) ?: 0.0, maxDeg = num(c["maxDeg"]) ?: 0.0,
                hour = hand(hands?.get("hour")), minute = hand(hands?.get("minute")), handMaterial = str(hands?.get("material")),
            )
        }
    }
}

/** The path grammar (§2.2): absolute M L C Q Z only. */
sealed interface RadioPathCommand {
    data class Move(val x: Double, val y: Double) : RadioPathCommand
    data class Line(val x: Double, val y: Double) : RadioPathCommand
    data class Cubic(val x1: Double, val y1: Double, val x2: Double, val y2: Double, val x: Double, val y: Double) : RadioPathCommand
    data class Quad(val x1: Double, val y1: Double, val x: Double, val y: Double) : RadioPathCommand
    data object Close : RadioPathCommand
}

object RadioPathGrammar {
    /** The commands of a path, or null when it holds anything outside the grammar (a relative command, an arc). */
    fun parse(d: String): List<RadioPathCommand>? {
        val tokens = ArrayList<String>()
        var i = 0
        while (i < d.length) {
            val ch = d[i]
            if (ch.isLetter()) {
                tokens += ch.toString(); i++
            } else if (ch == '-' || ch == '.' || ch.isDigit()) {
                var j = i + 1
                while (j < d.length && (d[j].isDigit() || d[j] == '.' || d[j] == 'e')) j++
                tokens += d.substring(i, j); i = j
            } else {
                i++
            }
        }
        val out = ArrayList<RadioPathCommand>()
        var k = 0
        fun take(n: Int): List<Double>? {
            if (k + n > tokens.size) return null
            val vals = tokens.subList(k, k + n).mapNotNull { it.toDoubleOrNull() }
            if (vals.size != n) return null
            k += n
            return vals
        }
        var cmd = ' '
        while (k < tokens.size) {
            val t = tokens[k]
            if (t.length == 1 && t[0].isLetter()) {
                cmd = t[0]; k++
                if (cmd == 'Z') { out += RadioPathCommand.Close; continue }
            } else if (cmd == ' ' || cmd == 'Z') {
                return null
            }
            when (cmd) {
                'M' -> { val v = take(2) ?: return null; out += RadioPathCommand.Move(v[0], v[1]); cmd = 'L' }
                'L' -> { val v = take(2) ?: return null; out += RadioPathCommand.Line(v[0], v[1]) }
                'C' -> { val v = take(6) ?: return null; out += RadioPathCommand.Cubic(v[0], v[1], v[2], v[3], v[4], v[5]) }
                'Q' -> { val v = take(4) ?: return null; out += RadioPathCommand.Quad(v[0], v[1], v[2], v[3]) }
                else -> return null
            }
        }
        return out
    }

    /** The box of every number in the path, control points included: the web's `bbox` (js/radio.js). [x, y, w, h]. */
    fun numberBox(d: String): DoubleArray {
        val cmds = parse(d) ?: return DoubleArray(4)
        val xs = ArrayList<Double>()
        val ys = ArrayList<Double>()
        for (c in cmds) when (c) {
            is RadioPathCommand.Move -> { xs += c.x; ys += c.y }
            is RadioPathCommand.Line -> { xs += c.x; ys += c.y }
            is RadioPathCommand.Cubic -> { xs += listOf(c.x1, c.x2, c.x); ys += listOf(c.y1, c.y2, c.y) }
            is RadioPathCommand.Quad -> { xs += listOf(c.x1, c.x); ys += listOf(c.y1, c.y) }
            RadioPathCommand.Close -> Unit
        }
        if (xs.isEmpty()) return DoubleArray(4)
        return doubleArrayOf(xs.min(), ys.min(), xs.max() - xs.min(), ys.max() - ys.min())
    }
}
