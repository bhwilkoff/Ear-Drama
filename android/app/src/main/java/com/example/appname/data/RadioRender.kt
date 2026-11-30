package com.example.appname.data

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull

/**
 * The rendered radios' record (RADIOS-DESIGN §2.9): `art/radios/render/index.json`, each rendered radio's layers in
 * stacking order with its box in the radio's viewBox units. A radio the index names is stacked from sprites; any other
 * stays on the drawn path. The sprites ship as assets, `radios/render/<radio>/<width>/<file>.webp` (Gradle's
 * `copyRadios`, from the same bytes the Apple bundle holds), as RadioRender.swift reads them on Apple.
 */
data class RadioRender(val release: String, val radios: Map<String, Layout>) {
    data class Layer(
        val id: String,
        val role: String,
        val file: String,
        /** x, y, w, h in viewBox units. */
        val box: List<Double>,
        val blend: String?,
        val control: String?,
    )

    data class Layout(val radio: String, val view: List<Double>, val widths: List<Int>, val layers: List<Layer>) {
        /** A set with no glow has no pilot lamp (the battery set, the transistor): nothing on it is lit (§2.9). */
        val lampless: Boolean get() = layers.none { it.id == "glow" }
    }

    companion object {
        /** The one width the apps bundle (§2.9 as built in R7d). */
        const val WIDTH = 2160

        /** The power-of-two width a sprite drawn [pixels] wide is decoded for (RadioSprites.swift's buckets). */
        fun step(pixels: Float): Int = Integer.highestOneBit(maxOf(64, kotlin.math.round(pixels).toInt()) - 1) shl 1

        private fun str(e: Any?) = (e as? JsonPrimitive)?.takeIf { it.isString }?.content

        fun parse(text: String): RadioRender? {
            val o = runCatching { Json.parseToJsonElement(text) as? JsonObject }.getOrNull() ?: return null
            val rs = o["radios"] as? JsonObject ?: return null
            val out = mutableMapOf<String, Layout>()
            for ((id, any) in rs) {
                val r = any as? JsonObject ?: continue
                val ls = r["layers"] as? JsonArray ?: continue
                val layers = ls.mapNotNull { e ->
                    val l = e as? JsonObject ?: return@mapNotNull null
                    val lid = str(l["id"]) ?: return@mapNotNull null
                    val file = str(l["file"]) ?: return@mapNotNull null
                    val box = (l["box"] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.doubleOrNull }?.takeIf { it.size == 4 }
                        ?: return@mapNotNull null
                    Layer(lid, str(l["role"]) ?: lid, file, box, str(l["blend"]), str(l["control"]))
                }
                val view = (r["view"] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.doubleOrNull }.orEmpty()
                val widths = (r["widths"] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.intOrNull }.orEmpty()
                if (view.size != 2 || layers.isEmpty()) continue
                out[id] = Layout(id, view, widths, layers)
            }
            return RadioRender(str(o["release"]) ?: "", out)
        }
    }
}
