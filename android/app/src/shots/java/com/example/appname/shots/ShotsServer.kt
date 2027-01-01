package com.example.appname.shots

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import java.io.ByteArrayOutputStream
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import org.json.JSONArray
import org.json.JSONObject

/**
 * The capture build's whole network (docs/SCREEN-CAPTURE.md in the template), as apple/Shots/ShotsServer.swift is for the
 * Apple build: it never calls `proceed`, so no request leaves the app. The person is signed out. Radio schedules are made
 * up around the device's clock from episodes the bundled catalog has, art is a plain drawn picture, and anything not named
 * here (the catalog refresh, audio, the Worker's other routes) is not found, which leaves the bundled catalog in place.
 */
class ShotsServer : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val url = request.url
        val path = url.encodedPath
        val (code, type, body) = when {
            url.host == "github.com" && path.endsWith("/stations.json") -> json(stations())
            url.host == "github.com" && path.endsWith("/tonight.json") -> json(tonight())
            url.host == "shots.invalid" -> worker(request, path)
            url.host == "eardrama.org" && path == "/data/plays/library/collections.json" -> json(collections())
            published && url.host == "eardrama.org" && path == "/data/plays/library/index.json" -> json(index())
            url.host == "archive.org" && path.startsWith("/metadata/") -> json(JSONObject().put("files", JSONArray()))
            url.host == "archive.org" && path.endsWith(".mp3") -> Triple(200, "audio/wav", SILENCE)
            url.host == "archive.org" && path.endsWith(".vtt") -> answer("text/vtt", VTT)
            url.host == "archive.org" && path.endsWith(".txt") -> answer("text/plain", WORDS.joinToString("\n"))
            isPicture(url.host, path) -> Triple(200, "image/png", picture(url.toString()))
            else -> Triple(404, "application/json", "{\"error\":\"not_found\"}".toByteArray())
        }
        return Response.Builder()
            .request(request)
            .protocol(Protocol.HTTP_1_1)
            .code(code)
            .message(if (code < 300) "OK" else "Not Found")
            .header("Content-Type", type)
            .body(body.toResponseBody(type.toMediaType()))
            .build()
    }

    private fun answer(type: String, text: String) = Triple(200, type, text.toByteArray())
    private fun json(value: JSONObject) = answer("application/json", value.toString())

    private fun isPicture(host: String, path: String) =
        path.startsWith("/services/img/") || "Special:FilePath" in path || host.endsWith("wikimedia.org") ||
            PICTURE.containsMatchIn(path)

    /** A plain picture, its tone taken from the address, so a page with art is laid out as one. */
    private fun picture(address: String): ByteArray {
        val hue = Math.floorMod(address.hashCode(), 360).toFloat()
        val bitmap = Bitmap.createBitmap(SIDE, SIDE, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(Color.HSVToColor(floatArrayOf(hue, 0.35f, 0.45f)))
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.HSVToColor(floatArrayOf(hue, 0.25f, 0.75f)) }
        canvas.drawCircle(SIDE / 2f, SIDE / 2f, SIDE / 4f, paint)
        return ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
    }

    private val start: Instant get() = Instant.now().truncatedTo(ChronoUnit.HOURS)

    private fun stations(): JSONObject {
        val list = JSONArray()
        listOf("drama" to "Drama", "comedy" to "Comedy", "mystery" to "Mystery").forEachIndexed { n, (genre, name) ->
            val slots = JSONArray()
            repeat(SLOTS) { i ->
                val from = start.plusSeconds(i * HOUR)
                slots.put(
                    JSONObject().put("utc_start", from.toString()).put("utc_end", from.plusSeconds(HOUR).toString())
                        .put("length_s", HOUR).put("episode", episode(n + i)),
                )
            }
            list.put(JSONObject().put("genre", genre).put("name", name).put("slots", slots))
        }
        return JSONObject().put("schemaVersion", 1).put("stations", list)
    }

    /** One evening under yesterday, today, and tomorrow, so the device's own date is always among them. */
    private fun tonight(): JSONObject {
        val slots = JSONArray()
        repeat(SLOTS) { i ->
            val from = start.plusSeconds(i * HOUR)
            slots.put(
                JSONObject().put("et_start", "19:00").put("et_end", "20:00").put("length_min", 60)
                    .put("utc_start", from.toString()).put("utc_end", from.plusSeconds(HOUR).toString())
                    .put("episode", episode(i + 1)),
            )
        }
        val evening = JSONObject().put("evening", "1949-06-09").put("network", "CBS").put("station", "WTOP").put("slots", slots)
        val days = JSONObject()
        (-1L..1L).forEach { days.put(LocalDate.now().plusDays(it).toString(), evening) }
        return JSONObject().put("schemaVersion", 1).put("zone", "America/New_York").put("days", days)
    }

    private fun episode(i: Int): JSONObject {
        val (id, series, title) = EPISODES[i % EPISODES.size]
        return JSONObject().put("id", id).put("series", series).put("title", title)
    }

    /** The Worker, as apple/Shots/ShotsServer.swift answers it: invented people only. */
    private fun worker(request: okhttp3.Request, path: String): Triple<Int, String, ByteArray> {
        val method = request.method
        val now = System.currentTimeMillis()
        // A long poll is held, so the app never asks in a tight loop.
        if (method == "GET" && path.endsWith("/takes/inbox")) {
            Thread.sleep(LONG_POLL)
            return Triple(204, "application/json", ByteArray(0))
        }
        if (method == "GET" && path == "/v1/read/$ROOM_CODE" && request.url.queryParameter("gen") != null) Thread.sleep(LONG_POLL)
        return when {
            path == "/v1/account" -> json(
                JSONObject().put("user_id", "u-sam").put("created_at", now - 90 * DAY).put("providers", JSONArray().put("google")).put("last_sync_at", now),
            )
            path == "/v1/sync" && method == "GET" -> json(JSONObject().put("server_time", now).put("history", JSONArray()).put("follows", JSONArray()))
            path == "/v1/sync" || path == "/v1/sync/merge" -> json(JSONObject().put("server_time", now))
            path == "/v1/plays/consent" -> json(
                JSONObject().put("version", "shots").put("text", "Your recording is shared with the people in this ear drama.").put("uploads", true).put("publishes", true),
            )
            path == "/v1/plays/classes" -> json(JSONObject().put("teaching", JSONArray().put(klass("C1")).put(klass("C2"))).put("member_of", JSONArray()))
            path == "/v1/plays/classes/C1" || path == "/v1/plays/classes/C2" -> {
                val seats = JSONArray()
                NAMES.forEachIndexed { i, name -> seats.put(JSONObject().put("id", "S${i + 1}").put("label", name).put("claimed", i < 2)) }
                json(klass(path.takeLast(2)).put("access", "name").put("seats", seats))
            }
            path == "/v1/plays/classes/C1/progress" -> {
                val seats = JSONArray()
                listOf("POLLY", "BIJAH").forEachIndexed { i, role ->
                    seats.put(
                        JSONObject().put("seat", "S${i + 1}").put("label", NAMES[i]).put(
                            "parts", JSONArray().put(JSONObject().put("part", "role:$role").put("lines", 24 - i * 6).put("recorded", 9).put("approved", 4).put("again", 0)),
                        ),
                    )
                }
                json(JSONObject().put("class_id", "C1").put("productions", JSONArray().put(JSONObject().put("id", "P1").put("title", "After Taps").put("seats", seats))))
            }
            path == "/v1/plays/classes/C2/progress" -> json(JSONObject().put("class_id", "C2").put("productions", JSONArray()))
            path == "/v1/plays/productions/P1" -> json(
                JSONObject().put("id", "P1").put("scriptID", "gut-49295").put("scriptRevision", "7977c17c8c34").put(
                    "assignments",
                    JSONArray().put(JSONObject().put("part", "role:POLLY").put("seat", "S1")).put(JSONObject().put("part", "role:BIJAH").put("seat", "S2")),
                ),
            )
            path == "/v1/plays/productions" -> json(JSONObject().put("productions", JSONArray()))
            path == "/v1/plays/finished" -> json(finished())
            path == "/v1/plays/finished/d0" -> json(finished().getJSONArray("productions").getJSONObject(0))
            path == "/v1/plays/open/invite" -> json(invite())
            path == "/v1/plays/invites/view" -> json(invite().put("member", false))
            path == "/v1/read" && method == "POST" -> json(room().put("member_key", "k0").put("transport", "poll"))
            path == "/v1/read/pair" && method == "POST" ->
                json(JSONObject().put("pair_code", "4T7M2K").put("pair_key", "shots").put("expires_at", now + 600_000))
            path == "/v1/read/pair/4T7M2K" -> json(JSONObject().put("paired", false))
            path == "/v1/read/$ROOM_CODE/join" -> json(room().put("member_key", "k0").put("transport", "poll"))
            path == "/v1/read/$ROOM_CODE" || path == "/v1/read/$ROOM_CODE/send" -> json(room())
            else -> Triple(404, "application/json", "{\"error\":\"not_found\"}".toByteArray())
        }
    }

    private fun klass(id: String): JSONObject {
        val young = id == "C2"
        return JSONObject().put("id", id).put("name", if (young) "Room 4 Players" else "Room 7 Radio")
            .put("code", if (young) "WXYZ6789" else "ABCD2345").put("under13", young).put("school_consent", false).put("ends_on", "2027-06-15")
    }

    private fun invite(): JSONObject {
        val held = mapOf("EBEN" to "Maya Chen", "CLAP" to "Sam Rivera", "HOR" to "Noah Brooks")
        val parts = JSONArray()
        listOf("CLAP", "EBEN", "HOR", "TIM", "PIC", "OAK", "LOOP").forEach { role ->
            val part = JSONObject().put("id", "role:$role").put("lineCount", if (role == "EBEN") 41 else 17)
                .put("status", if (role == "HOR") "recording" else if (role in held) "done" else "open")
            held[role]?.let { part.put("performer", it) }
            parts.put(part)
        }
        val members = JSONArray().put(JSONObject().put("name", "Ana Whitfield").put("director", true))
            .put(JSONObject().put("name", "Sam Rivera").put("director", false))
        return JSONObject().put("id", "p1").put("scriptID", "gut-47826").put("scriptRevision", "e59dc8559b3a").put("title", "A Tender Attachment")
            .put("parts", parts).put("members", members).put("takes", JSONArray()).put("chosen", JSONObject()).put("next", "role:TIM")
    }

    private fun room(): JSONObject {
        val members = JSONArray()
        listOf("Sam Rivera", "Maya Chen", "Noah Brooks").forEachIndexed { i, name ->
            members.put(JSONObject().put("id", "m$i").put("role", "reader").put("name", name).put("live", true))
        }
        val now = System.currentTimeMillis()
        return JSONObject().put("code", ROOM_CODE).put("kind", "adult").put("mode", roomMode).put("script_id", "gut-47826")
            .put("script_revision", "e59dc8559b3a").put("cursor", "L0003").put("cursor_gen", 1).put("generation", 1).put("locked", false)
            .put("ended", false).put("leader", "m0").put("read_open", false).put("waiting_for_leader", false)
            .put("you", JSONObject().put("id", "m0").put("role", "reader").put("name", "Sam Rivera").put("leads", true).put("owner", true).put("receives", true))
            .put("reads_now", JSONObject().put("part", "role:CLAP").put("members", JSONArray())).put("members", members)
            .put("present", 3).put("claims", JSONObject().put("role:EBEN", "m1")).put("seats", JSONArray()).put("assignments", JSONArray())
            .put("done", JSONArray()).put("server_time", now).put("read_at", now - 760_000)
    }

    /** A published index of the collection's two bundled plays: a collection's page reads only a published library. */
    private fun index(): JSONObject = JSONObject().put("format", 1).put("count", 2).put(
        "plays", JSONArray()
            .put(JSONObject().put("id", "gut-47826").put("title", "A Tender Attachment").put("voices", 7).put("minutes", 26))
            .put(JSONObject().put("id", "gut-49295").put("title", "After Taps").put("voices", 6).put("minutes", 20)),
    )

    /** One editor's shelf of bundled plays, so a collection's page has one to show. */
    private fun collections(): JSONObject = JSONObject().put(
        "data", JSONArray().put(
            JSONObject().put("id", "ten-minutes").put("title", "Ten minutes").put("kind", "data")
                .put("plays", JSONArray().put("gut-47826").put("gut-49295")),
        ),
    ).put("editor", JSONArray())

    private fun finished(): JSONObject {
        val dramas = JSONArray()
        listOf("gut-47826" to "A Tender Attachment", "gut-49295" to "After Taps").forEachIndexed { i, (script, title) ->
            dramas.put(
                JSONObject().put("id", "d$i").put("script_id", script).put("title", title)
                    .put("archive_url", "https://archive.org/details/eardrama-d$i")
                    .put("published_at", Instant.now().toEpochMilli() - i * 9L * 24 * HOUR * 1000)
                    .put("credits", JSONArray().put(JSONObject().put("part", "role:EBEN").put("name", "Sam Rivera"))),
            )
        }
        return JSONObject().put("productions", dramas)
    }

    companion object {
        /** A reading room's mode: the gallery asks for `record` where the takes are. */
        @Volatile var published = false
        @Volatile var roomMode = "read"
        const val ROOM_CODE = "7K3M9Q"
        private const val DAY = 86_400_000L
        private const val LONG_POLL = 8_000L
        private val NAMES = listOf("Sam Rivera", "Maya Chen", "Noah Brooks", "Ivy Osei", "Leo Marin", "Zoe Patel")

        /** Two minutes of silence (8 kHz mono WAV), so a player has something to load. */
        private val SILENCE: ByteArray by lazy {
            val data = 8000 * 2 * 120
            val b = java.nio.ByteBuffer.allocate(44 + data).order(java.nio.ByteOrder.LITTLE_ENDIAN)
            b.put("RIFF".toByteArray()).putInt(36 + data).put("WAVEfmt ".toByteArray()).putInt(16)
            b.putShort(1).putShort(1).putInt(8000).putInt(16000).putShort(2).putShort(16).put("data".toByteArray()).putInt(data)
            b.array()
        }

        const val HOUR = 3600L
        const val SLOTS = 12
        const val SIDE = 512
        val PICTURE = Regex("\\.(png|jpe?g|webp|gif)$", RegexOption.IGNORE_CASE)
        val EPISODES = listOf(
            Triple("suspense|1949-06-09", "Suspense", "The Lunch Kit"),
            Triple("jackbennyprogram|1949-12-18", "Jack Benny Program", "Mary Buys Jack a Pencil Sharpener for Christmas"),
            Triple("studioone|1947-09-23", "Studio One", "Gentle Julia"),
            Triple("heartsinharmony|1947-09-22", "Hearts in Harmony", "True Love Triumphs"),
        )
        val WORDS = listOf("This is the story of a lunch kit.", "I left it on the seat of the bus.", "Somebody is going to open it.")
        val VTT = "WEBVTT\n\n" + WORDS.mapIndexed { i, line -> "00:00:0${2 * i + 1}.000 --> 00:00:0${2 * i + 2}.500\n$line\n" }.joinToString("\n")
    }
}
