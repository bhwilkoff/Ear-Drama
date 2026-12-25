package com.example.appname.plays

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** One of the item's files: a line's chosen take, or a performed cue. */
@Serializable
data class DramaTakeFile(
    @SerialName("line_id") val lineId: String? = null,
    val take: String? = null,
    val file: String,
    val frames: Int,
    @SerialName("sample_rate") val sampleRate: Double,
    val loudness: Double? = null,
    val peak: Double? = null,
)

/** A pack cue's row as published: where it came from goes with it. */
@Serializable
data class DramaCue(val id: String, val title: String)

/**
 * A finished ear drama keeps its sound (PLAYS-DESIGN §11.5a): what Publish sends, and the production a listener builds
 * the maker's mix from.
 */
object PublishedSound {
    private fun row(c: SoundCore.PackCue): JsonObject = buildJsonObject {
        put("id", c.id)
        put("title", c.title)
        put("source", buildJsonObject { put("name", c.source.name); put("page", c.source.page) })
        put("license", buildJsonObject { put("id", c.license.id); put("evidence", c.license.evidence); c.license.url?.let { put("url", it) } })
    }

    /**
     * The publish body: the block's slots on [lines], without silent ones, own sounds, a cue the pack does not list, or a
     * performed take [sent] does not hold. Null when nothing is left.
     */
    fun body(block: SoundBlock, lines: Set<String>, pack: Map<String, SoundCore.PackCue>, sent: Set<String>): JsonObject? {
        val used = LinkedHashMap<String, SoundCore.PackCue>()
        val slots = block.slots.filter { !it.silent && it.line in lines }.mapNotNull { slot ->
            val kept = slot.sounds.filter { x ->
                when {
                    x.src.own != null -> false
                    x.src.take != null -> x.src.take in sent
                    else -> pack[x.src.cue]?.also { used[it.id] = it } != null
                }
            }
            if (kept.isEmpty()) null else slot.copy(sounds = kept)
        }
        if (slots.isEmpty()) return null
        return buildJsonObject {
            put("sound", ShareJson.encodeToJsonElement(SoundBlock.serializer(), block.copy(slots = slots)))
            // The version and the lanes are defaults the compact encoder leaves out; the Worker reads the version.
            put("cues", buildJsonArray { used.values.sortedBy { it.id }.forEach { add(row(it)) } })
        }.withVersion()
    }

    private fun JsonObject.withVersion(): JsonObject {
        val sound = this["sound"] as JsonObject
        return JsonObject(this + ("sound" to JsonObject(sound + ("v" to kotlinx.serialization.json.JsonPrimitive(MixSound.VERSION)))))
    }

    /**
     * The item's line files as the chosen takes, its performed cues the Sound part's, and the published block the sound.
     * A line taken back off the item is read as a direction, so the rest still plays in place.
     */
    fun production(script: PlayScript, drama: FinishedPlay): Pair<PlayScript, Production>? {
        val sound = drama.sound ?: return null
        if (drama.scriptRevision != script.revision || drama.lines.isEmpty()) return null
        val byLine = drama.lines.filter { it.lineId != null }.associateBy { it.lineId!! }
        val cut = script.copy(lines = script.lines.map {
            if (it.kind == ScriptLine.Kind.Speech && it.id !in byLine) ScriptLine(it.id, ScriptLine.Kind.Direction, source = it.source) else it
        })
        fun take(id: String, line: String, part: PartID, f: DramaTakeFile) = Take(
            id = id, lineID = line, part = part, file = f.file, created = 0.0, frames = f.frames, sampleRate = f.sampleRate,
            capture = Take.Capture.Direct, heard = emptyMap(), loudness = f.loudness, peak = (f.peak ?: 0.0).toFloat(), bleed = false,
        )
        val takes = ArrayList<Take>()
        val chosen = HashMap<String, String>()
        cut.lines.forEach { l ->
            val f = byLine[l.id] ?: return@forEach
            takes += take("l-${l.id}", l.id, l.part, f)
            chosen[l.id] = "l-${l.id}"
        }
        drama.performed.forEach { f ->
            val id = f.take ?: return@forEach
            val line = sound.slots.firstOrNull { s -> s.sounds.any { it.src.take == id } }?.line.orEmpty()
            takes += take(id, line, PartID.SOUND, f)
        }
        return cut to Production(
            id = "drama-${drama.id}", scriptID = cut.id, scriptRevision = cut.revision, title = cut.title, created = 0.0,
            takes = takes, chosen = chosen, sound = sound,
        )
    }

    /** The names of the sounds a mix left out, for the page to say. */
    fun missingNames(left: List<String>, drama: FinishedPlay): List<String> {
        val titles = drama.cues.associate { it.id to it.title }
        return drama.sound?.slots.orEmpty().flatMap { it.sounds }.filter { it.id in left }
            .map { x -> if (x.src.take != null) "a performed sound" else titles[x.src.cue] ?: "a sound" }
    }
}
