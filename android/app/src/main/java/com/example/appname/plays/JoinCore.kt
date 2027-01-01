package com.example.appname.plays

/**
 * The one Join field's rule (PLAYS-DESIGN §12.1 rule 2), the Kotlin twin of js/join-core.js: what a typed code or a
 * pasted link opens, and the links a share card carries. A reading's code is six characters and a class's eight, both
 * in the Worker's alphabet; case, spaces and dashes are forgiven, O reads as 0 and I or L as 1. A class code rides a
 * link's fragment, so no server log holds it. JoinCoreTest holds this to js/join.test.js case for case.
 */
object JoinCore {
    const val ROOM_LENGTH = 6
    const val CLASS_LENGTH = 8
    const val SITE = "eardrama.org"
    const val ORIGIN = "https://$SITE"
    const val NOT_A_CODE = "That is not a code. Check it and try again."
    private const val ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
    private val SCHEME = Regex("^[a-z][a-z0-9+.-]*://", RegexOption.IGNORE_CASE)

    sealed interface Target {
        data class Room(val code: String, val classCode: String? = null) : Target
        data class Class(val code: String) : Target
        /** Another page of the site, as its path with its query and fragment. */
        data class Link(val href: String) : Target
    }

    /** The code as the Worker keeps it, or null when a character is none of the alphabet's. */
    fun clean(typed: String): String? {
        val out = StringBuilder()
        for (ch in typed.uppercase()) {
            when {
                ch == ' ' || ch == '-' || ch == '_' -> continue
                ch == 'I' || ch == 'L' -> out.append('1')
                ch == 'O' -> out.append('0')
                ch in ALPHABET -> out.append(ch)
                else -> return null
            }
        }
        return out.toString()
    }

    fun roomCode(typed: String): String? = clean(typed)?.takeIf { it.length == ROOM_LENGTH }

    fun classCode(typed: String): String? = clean(typed)?.takeIf { it.length == CLASS_LENGTH }

    /** The class code a link's fragment carries (`#class=CODE`), or null. */
    fun classOfHash(hash: String): String? = classCode(param(hash.removePrefix("#"), "class").orEmpty())

    /** What the field opens, or null for anything else. [host] is a second host read as the site's (a local page's own). */
    fun target(typed: String, host: String = SITE): Target? {
        val text = typed.trim()
        if (text.isEmpty()) return null
        if (text.none { it in "/.?#:" }) {
            val c = clean(text) ?: return null
            return when (c.length) {
                ROOM_LENGTH -> Target.Room(c)
                CLASS_LENGTH -> Target.Class(c)
                else -> null
            }
        }
        val full = if (SCHEME.containsMatchIn(text)) text else "https://$text"
        val scheme = full.substringBefore("://").lowercase()
        if (scheme != "http" && scheme != "https") return null
        val rest = full.substringAfter("://")
        val authorityEnd = rest.indexOfFirst { it == '/' || it == '?' || it == '#' || it == '\\' }.let { if (it < 0) rest.length else it }
        val at = rest.substring(0, authorityEnd).substringAfterLast('@').lowercase().removeSuffix(if (scheme == "https") ":443" else ":80")
        if (at.isEmpty() || at !in setOf(SITE, "www.$SITE", host)) return null
        val tail = rest.substring(authorityEnd)
        val hash = tail.substringAfter('#', "").let { if (it.isEmpty()) "" else "#$it" }
        val beforeHash = tail.substringBefore('#')
        val query = beforeHash.substringAfter('?', "")
        val path = beforeHash.substringBefore('?').ifEmpty { "/" }
        val segs = path.split('/').filter { it.isNotEmpty() }
        val inRoom = if (segs.firstOrNull() == "read") segs.getOrNull(1).orEmpty() else param(query, "read-room")
        if (segs.firstOrNull() == "parts" || inRoom == "parts") {
            return classOfHash(hash)?.let { Target.Class(it) } ?: Target.Link("/parts")
        }
        val room = roomCode(inRoom.orEmpty())
        if (room != null && param(query, "screen") == null) return Target.Room(room, classOfHash(hash))
        return Target.Link(path + (if (query.isEmpty()) "" else "?$query") + hash)
    }

    /** A code in groups a person can read aloud: 3 + 3 for a reading, 4 + 4 for a class. */
    fun grouped(code: String): String {
        val half = (code.length + 1) / 2
        return code.take(half) + " " + code.drop(half)
    }

    fun spoken(code: String): String = "Code " + code.toList().joinToString(" ")

    /** A reading's link; a class's reading carries its class code, so a device with no seat goes straight to the names. */
    fun roomLink(origin: String, code: String, klass: String? = null): String = "$origin/read/$code" + (klass?.let { "#class=$it" } ?: "")

    /** A class's link to Your parts. */
    fun partsLink(origin: String, klass: String): String = "$origin/parts#class=$klass"

    /** The address a person types, with no scheme: `eardrama.org/read`. */
    fun address(host: String, path: String): String = "$host/$path"

    /** A query's or a fragment's parameter as URLSearchParams reads it (`+` a space, `%XX` UTF-8), or null when absent. */
    private fun param(query: String, name: String): String? =
        query.split('&').firstOrNull { decode(it.substringBefore('=')) == name }?.let { decode(it.substringAfter('=', "")) }

    private fun decode(s: String): String {
        val plain = s.replace('+', ' ')
        if ('%' !in plain) return plain
        val out = java.io.ByteArrayOutputStream()
        var i = 0
        while (i < plain.length) {
            val hex = if (plain[i] == '%' && i + 2 <= plain.lastIndex) plain.substring(i + 1, i + 3).toIntOrNull(16) else null
            if (hex != null) { out.write(hex); i += 3 } else { out.write(plain[i].toString().toByteArray(Charsets.UTF_8)); i += 1 }
        }
        return String(out.toByteArray(), Charsets.UTF_8)
    }
}

/**
 * A class code that came in a link or the Join field, held for this run of the app and never written down (the web
 * holds it for the tab): [room] is the reading it came with, so only that reading goes on without a second code. Also
 * which rooms have shown their share card by themselves, so each does once.
 */
object JoinHold {
    data class Held(val code: String, val room: String?)

    private var held: Held? = null
    private val shown = HashSet<String>()

    @Synchronized fun hold(code: String?, room: String? = null) { held = code?.let { Held(it, room) } }

    @Synchronized fun held(): Held? = held

    @Synchronized fun classCode(): String? = held?.code

    /** True the first time this run sees [room]. */
    @Synchronized fun firstSight(room: String): Boolean = shown.add(room)

    @Synchronized fun forget() { held = null; shown.clear() }
}

/**
 * What the Join field does with what was typed (js/read-ui.js `joinForm`): a refusal in one sentence, or where to go.
 * [roomAnswer] is a keyless poll's refusal code for a room (null when it answered), [seatList] asks for a class's names
 * and throws when no class has the code.
 */
object JoinDoor {
    sealed interface Outcome {
        data class Refused(val words: String) : Outcome
        data class Room(val code: String) : Outcome
        data object Parts : Outcome
        data class Link(val href: String) : Outcome
    }

    private val GONE = setOf("no_such_room", "room_ended", "rate_limited")

    suspend fun open(typed: String, online: Boolean, roomAnswer: suspend (String) -> String?, seatList: suspend (String) -> Unit): Outcome {
        val t = JoinCore.target(typed) ?: return Outcome.Refused(JoinCore.NOT_A_CODE)
        if (t is JoinCore.Target.Link) return Outcome.Link(t.href)
        if (!online) return Outcome.Refused(ReadCore.refusal("offline"))
        return when (t) {
            is JoinCore.Target.Class -> try {
                seatList(t.code)
                JoinHold.hold(t.code)
                Outcome.Parts
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: ReadFailure) {
                Outcome.Refused(ReadCore.refusal(e.code))
            } catch (_: Exception) {
                Outcome.Refused(ReadCore.refusal("error"))
            }
            is JoinCore.Target.Room -> {
                val gone = try { roomAnswer(t.code) } catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (_: Exception) { null }
                if (gone != null && gone in GONE) return Outcome.Refused(ReadCore.refusal(gone))
                if (t.classCode != null) JoinHold.hold(t.classCode, t.code)
                Outcome.Room(t.code)
            }
            is JoinCore.Target.Link -> Outcome.Link(t.href)
        }
    }
}
