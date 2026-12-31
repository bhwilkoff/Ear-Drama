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
            url.host == "shots.invalid" && path == "/v1/plays/finished" -> json(finished())
            url.host == "archive.org" && path.startsWith("/metadata/") -> json(JSONObject().put("files", JSONArray()))
            url.host == "archive.org" && path.endsWith(".vtt") -> answer("text/vtt", VTT)
            url.host == "archive.org" && path.endsWith(".txt") -> answer("text/plain", WORDS.joinToString("\n"))
            isPicture(url.host, path) -> Triple(200, "image/png", picture(url.toString()))
            else -> Triple(404, "application/json", "{\"error\":\"not_found\"}".toByteArray())
        }
        return Response.Builder()
            .request(request)
            .protocol(Protocol.HTTP_1_1)
            .code(code)
            .message(if (code == 200) "OK" else "Not Found")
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

    private companion object {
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
