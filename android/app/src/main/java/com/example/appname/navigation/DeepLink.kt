package com.example.appname.navigation

import com.example.appname.data.SearchFilters
import com.example.appname.plays.JoinCore
import com.example.appname.plays.PlaysShare
import com.example.appname.plays.ReadCore

/**
 * DEEP_LINKS.md's URL shapes, parsed into inbox requests. Every
 * `eardrama://` link has its `https://eardrama.org` twin with the same path:
 * `series/{key}`, `episode/{percent-encoded id}` (`?play=1` resumes it), `play/{id}` (Top Shelf's Play), `person/{id}`, `search?q=&genre=&decade=&network=&script=1&sort=` (`browse` and a bare `series` are the same page),
 * `resume`, `radio`, `record`, `listen?show=` (`eardrama://` only: the launcher shortcuts and Assistant, ListenEntry), `library`, `parts` (`#class={CODE}`), `read` (the Join field), `read/{CODE}` (`#class={CODE}`), `drama/{id}`, `invite#{token}`. Anything else (the OAuth callback, an unknown
 * path) yields nothing, so the app opens where it was. Pure Kotlin, tested
 * without a device.
 */
object DeepLink {
    const val SCHEME = "eardrama"
    private val HOSTS = setOf("eardrama.org", "www.eardrama.org")

    fun parse(url: String): InboxRequest? {
        val schemeEnd = url.indexOf("://").takeIf { it > 0 } ?: return null
        val scheme = url.substring(0, schemeEnd).lowercase()
        val rest = url.substring(schemeEnd + 3).substringBefore('#')
        val fragment = url.substringAfter('#', "")
        val query = rest.substringAfter('?', "")
        val parts = rest.substringBefore('?').split('/')
        val segments = when (scheme) {
            SCHEME -> parts
            "https" -> parts.takeIf { it.first().lowercase() in HOSTS }?.drop(1) ?: return null
            else -> return null
        }.filter { it.isNotEmpty() }.map(::percentDecode)
        // `/?room=CODE`, the web's room link (DEEP_LINKS.md); the sheet normalizes the code.
        // `/?view=library&tab=dramas#invite=TOKEN`, what the web's 404 forwarder leaves.
        if (segments.isEmpty()) {
            PlaysShare.inviteToken("", fragment)?.let { return InboxRequest.Invite(it) }
            return queryParam(query, "room")?.trim()?.takeIf { it.isNotEmpty() && it.length <= 32 }?.let(InboxRequest::Room)
        }
        return when (segments.firstOrNull()) {
            "series" -> segments.getOrNull(1)?.let(InboxRequest::Series) ?: searchOf(query, "")
            "browse" -> searchOf(query, "")
            "episode" -> segments.getOrNull(1)?.let { InboxRequest.Item(it, autoplay = queryParam(query, "play") == "1") }
            "play" -> segments.getOrNull(1)?.let { InboxRequest.Item(it, autoplay = true) }
            "person" -> segments.getOrNull(1)?.let(InboxRequest::Person)
            "search" -> searchOf(query, queryParam(query, "q").orEmpty())
            "drama" -> segments.getOrNull(1)?.let(InboxRequest::Drama)
            // The launcher shortcuts and Assistant (ListenEntry): `eardrama://` only, not claimed as App Links.
            "resume" -> if (scheme == SCHEME) InboxRequest.Resume else null
            "radio" -> if (scheme == SCHEME) InboxRequest.Tab("radio") else null
            "record" -> if (scheme == SCHEME) InboxRequest.Tab(Tab.Record.name) else null
            "listen" -> if (scheme == SCHEME) queryParam(query, "show")?.trim()?.takeIf { it.isNotEmpty() }?.let(InboxRequest::PlayShow) else null
            "library" -> InboxRequest.Tab(Tab.Library.name)
            // `/parts#class=CODE`: the class's names, the code riding the fragment as an invite's token does.
            "parts" -> JoinCore.classOfHash(fragment)?.let(InboxRequest::ClassParts) ?: InboxRequest.Parts
            // `/read` is the Join field, the address a share card names. `/read/CODE` (`?screen` for the shared screen;
            // `#class=CODE` on a class reading's link): a malformed code opens nothing.
            "read" -> when (val second = segments.getOrNull(1)) {
                null -> InboxRequest.Join
                "pair" -> InboxRequest.ReadPair
                else -> ReadCore.normalizeCode(second)?.let {
                    InboxRequest.ReadRoom(it, queryParam(query, "screen") != null || "screen" in query.split('&'), classCode = JoinCore.classOfHash(fragment))
                }
            }
            // `/invite#TOKEN` (DEEP_LINKS.md): the token rides the fragment; a malformed one opens nothing.
            "invite" -> PlaysShare.inviteToken("/" + segments.joinToString("/"), fragment)?.let(InboxRequest::Invite)
            else -> null
        }
    }

    /** Search's address: `q` and Browse's filters (`genre`, `decade`, `network`, `script=1`, `sort`; Decision 092). */
    private fun searchOf(query: String, q: String) =
        InboxRequest.Search(q, SearchFilters.fromParams { queryParam(query, it) })

    private fun queryParam(query: String, name: String): String? =
        query.split('&').firstOrNull { it.substringBefore('=') == name }
            ?.substringAfter('=', "")?.replace('+', ' ')?.let(::percentDecode)

    /** `%XX` escapes as UTF-8; a malformed escape is kept as typed. */
    private fun percentDecode(s: String): String {
        if ('%' !in s) return s
        val out = java.io.ByteArrayOutputStream()
        var i = 0
        while (i < s.length) {
            val c = s[i]
            val hex = if (c == '%' && i + 2 <= s.lastIndex) s.substring(i + 1, i + 3).toIntOrNull(16) else null
            if (hex != null) {
                out.write(hex)
                i += 3
            } else {
                out.write(c.toString().toByteArray(Charsets.UTF_8))
                i += 1
            }
        }
        return String(out.toByteArray(), Charsets.UTF_8)
    }
}
