package com.example.appname.plays

/**
 * Reading together, the client side of worker/src/read-protocol.js (PLAYS-DESIGN §12, Decision 082).
 *
 * PURE, like js/read-core.js and the Swift ReadCore it matches: no network, no clock. A PORT of the Worker's
 * rules, not a re-derivation; ReadCoreTest holds it to worker/test/read-golden.json, the file every client
 * reads. Also the casting board's arithmetic (§12.4): a deterministic proposal the teacher accepts or edits.
 * The app never suggests who should read what.
 */
object ReadCore {
    const val CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
    const val CODE_LENGTH = 6
    const val MAX_MEMBERS = 40
    const val MEMBER_GONE_MS = 2 * 60 * 1000L
    const val LEADER_GONE_MS = 2 * 60 * 1000L
    /** The least time between two polls' starts; each is a long poll the room holds until a change or 20 s. */
    const val POLL_MS = 1000L
    val MODES = listOf("read", "rehearse", "record")

    /** §12.6: a polled cursor slower than this shows "Slow connection". */
    const val SLOW_MS = 2000L

    data class Member(val id: String, val role: String, val seat: String?, val joinedAt: Double, val seenAt: Double, val name: String? = null)
    data class Seat(val id: String, val label: String)
    data class Assignment(val part: String, val seat: String, val from: String? = null, val to: String? = null)
    data class Room(
        val kind: String,
        val mode: String = "read",
        val cursor: String = "",
        val cursorGen: Int = 0,
        val generation: Int = 0,
        val leader: String = "",
        val claims: Map<String, String> = emptyMap(),
        val seats: List<Seat> = emptyList(),
        val assignments: List<Assignment> = emptyList(),
        val done: List<String> = emptyList(),
        val locked: Boolean = false,
        val ended: Boolean = false,
        val owner: String? = null,
        val ownerName: String? = null,
        /** The room has left Record: a take may still be waiting on a reader's device. */
        val recorded: Boolean = false,
        /** The Sound seat (§12.2): who holds it, and the scene's pads. */
        val soundBy: String? = null,
        val pads: List<String> = emptyList(),
        /** Parts the leader marked Everyone (§12.3): every reader's lines, held by none. */
        val everyone: List<String> = emptyList(),
    )
    @kotlinx.serialization.Serializable data class Heard(val n: Int, val cue: String? = null, val at: Double = 0.0)
    data class PartRange(val part: String, val from: String?, val to: String?)
    data class Next(val line: String, val inLines: Int)
    data class Reads(val part: String, val seat: String?, val holder: String?, val members: List<String>, val everyone: Boolean = false)
    data class Lead(val leader: String, val waiting: Boolean)
    data class ClockSample(val t0: Double, val serverTime: Double, val t1: Double)

    // ---- Codes and the clock ----

    fun normalizeCode(typed: String): String? {
        val out = StringBuilder()
        for (ch in typed.uppercase()) {
            when {
                ch == ' ' || ch == '-' || ch == '_' -> continue
                ch == 'I' || ch == 'L' -> out.append('1')
                ch == 'O' -> out.append('0')
                ch in CODE_ALPHABET -> out.append(ch)
                else -> return null
            }
        }
        return out.toString().takeIf { it.length == CODE_LENGTH }
    }

    fun codeFromBytes(bytes: List<Int>): String = (0 until CODE_LENGTH).map { CODE_ALPHABET[bytes[it] % CODE_ALPHABET.length] }.joinToString("")

    /** Cristian's algorithm: the sample with the smallest round trip wins, never an average. */
    fun clockOffset(samples: List<ClockSample>): Double? {
        var bestRtt = Double.NaN
        var best: Double? = null
        for (s in samples) {
            val rtt = s.t1 - s.t0
            if (rtt < 0 || rtt.isNaN()) continue
            if (best == null || rtt < bestRtt) {
                bestRtt = rtt
                best = s.serverTime - (s.t0 + s.t1) / 2
            }
        }
        return best
    }

    // ---- Who holds a line ----

    fun indexOf(cast: List<Pair<String, String>>, lineId: String): Int = cast.indexOfFirst { it.first == lineId }

    fun liveMembers(members: List<Member>, now: Double): List<Member> = members.filter { now - it.seenAt <= MEMBER_GONE_MS }

    private fun isLive(m: Member?, now: Double) = m != null && now - m.seenAt <= MEMBER_GONE_MS

    // ---- The Sound seat (PLAYS-DESIGN §12.2) ----

    private val CUE_ID = Regex("[a-z0-9][a-z0-9-]{0,63}")

    /** A scene's pads: the placed cues, then the added, pack ids only, one each, twelve at most. */
    fun scenePads(placed: List<String?>, added: List<String?>): List<String> =
        (placed + added).filterNotNull().filter { CUE_ID.matches(it) }.distinct().take(MAX_PADS)

    fun screenHere(members: List<Member>, now: Double): Boolean = liveMembers(members, now).any { it.role == "screen" }

    /** Whether a member may take Sound now: the refusal's code, or null. */
    fun soundRefusal(room: Room, members: List<Member>, memberId: String?, now: Double): String? {
        if (room.ended) return "room_ended"
        if (room.mode == "record") return "not_while_recording"
        if (members.firstOrNull { it.id == memberId }?.role != "reader") return "readers_only"
        val by = room.soundBy
        if (by != null && by != memberId && isLive(members.firstOrNull { it.id == by }, now)) return "sound_taken"
        return null
    }

    /** Whether a press ([cue] null is Stop) goes through: the refusal's code, or null. */
    fun pressRefusal(room: Room, members: List<Member>, memberId: String?, cue: String?, now: Double): String? {
        if (room.ended) return "room_ended"
        if (room.mode == "record") return "not_while_recording"
        if (memberId == null || room.soundBy != memberId) return "sound_holder_only"
        if (!screenHere(members, now)) return "no_screen"
        if (cue != null && cue !in room.pads) return "bad_pads"
        return null
    }

    fun soundsAfter(heard: List<Heard>, seen: Int): List<Heard> = heard.filter { it.n > seen }

    data class SoundState(val mine: Boolean, val screen: Boolean)

    /** What this device draws for Sound: null (nothing), or whether it holds the seat and whether a screen is there. */
    fun soundState(snap: ReadSnapshot): SoundState? {
        val you = snap.you ?: return null
        if (snap.ended || you.role != "reader") return null
        val members = snap.members.map { Member(it.id, it.role, it.seat, 0.0, if (it.live) 0.0 else Double.NEGATIVE_INFINITY, it.name) }
        val mine = snap.soundBy == you.id
        if (if (mine) snap.mode == "record" else soundRefusal(snap.room, members, you.id, 0.0) != null) return null
        return SoundState(mine, screenHere(members, 0.0))
    }

    fun canLead(room: Room, memberId: String?): Boolean = !memberId.isNullOrEmpty() && room.leader == memberId

    fun partsOf(room: Room, member: Member?): List<PartRange> {
        if (member == null) return emptyList()
        if (room.kind == "class") {
            val seat = member.seat ?: return emptyList()
            return room.assignments.filter { it.seat == seat }.map { PartRange(it.part, it.from, it.to) }
        }
        return room.claims.filter { it.value == member.id }.keys.sorted().map { PartRange(it, null, null) }
    }

    /** The line ids of the part an assignment covers: all of them, or the run from `from` to `to`. */
    fun covered(cast: List<Pair<String, String>>, a: Assignment): List<String> {
        val lo = if (a.from == null) 0 else indexOf(cast, a.from)
        val hi = if (a.to == null) cast.size - 1 else indexOf(cast, a.to)
        return cast.indices.filter { it in lo..hi && cast[it].second == a.part }.map { cast[it].first }
    }

    fun assignmentFor(room: Room, cast: List<Pair<String, String>>, i: Int): Assignment? {
        val part = cast[i].second
        for (a in room.assignments) {
            if (a.part != part) continue
            val lo = if (a.from == null) 0 else indexOf(cast, a.from)
            val hi = if (a.to == null) cast.size - 1 else indexOf(cast, a.to)
            if (i in lo..hi) return a
        }
        return null
    }

    fun whoReads(room: Room, cast: List<Pair<String, String>>, members: List<Member>, lineId: String, now: Double): Reads? {
        val i = indexOf(cast, lineId)
        if (i < 0) return null
        val part = cast[i].second
        if (isEveryone(room, part)) {
            val receiver = receiverOf(room)
            val live = liveMembers(members, now).filter { if (room.mode == "record") it.id == receiver else it.role == "reader" }
            return Reads(part, null, if (room.mode == "record") receiver else null, live.map { it.id }, everyone = true)
        }
        if (room.kind == "class") {
            val seat = assignmentFor(room, cast, i)?.seat
            val ids = if (seat != null) liveMembers(members, now).filter { it.seat == seat }.map { it.id } else emptyList()
            return Reads(part, seat, null, ids)
        }
        val holder = room.claims[part]
        val ids = if (holder != null && isLive(members.firstOrNull { it.id == holder }, now)) listOf(holder) else emptyList()
        return Reads(part, null, holder, ids)
    }

    fun isEveryone(room: Room, part: String): Boolean = part in room.everyone

    fun holds(room: Room, cast: List<Pair<String, String>>, member: Member?, i: Int): Boolean {
        if (member == null) return false
        // An Everyone line is each reader's; in Record the receiving device records it.
        if (isEveryone(room, cast[i].second)) return if (room.mode == "record") member.id == receiverOf(room) else member.role == "reader"
        if (room.kind == "class") {
            val a = assignmentFor(room, cast, i) ?: return false
            return member.seat != null && a.seat == member.seat
        }
        return room.claims[cast[i].second] == member.id
    }

    fun nextMine(room: Room, cast: List<Pair<String, String>>, member: Member?, cursor: String): Next? {
        val start = maxOf(0, indexOf(cast, cursor))
        for (i in start until cast.size) if (holds(room, cast, member, i)) return Next(cast[i].first, i - start)
        return null
    }

    fun leaderGone(room: Room, members: List<Member>, now: Double): Lead {
        val leader = members.firstOrNull { it.id == room.leader }
        if (leader != null && now - leader.seenAt <= LEADER_GONE_MS) return Lead(room.leader, false)
        if (room.kind == "class") return Lead(room.leader, true)
        val next = liveMembers(members, now).filter { it.id != room.leader && it.role == "reader" }
            .sortedWith(compareBy<Member> { it.joinedAt }.thenBy { it.id })
        return next.firstOrNull()?.let { Lead(it.id, false) } ?: Lead(room.leader, true)
    }

    // ---- Names, the receiver, Record in the room (PLAYS-DESIGN §12.10; golden-checked) ----

    const val NAME_MAX = 40
    const val MAX_PADS = 12
    const val HEARD_MS = 10 * 1000L
    const val MAX_HEARD = 8

    /** [cleanName]'s answer for a name the room refuses (the golden `false`). */
    const val NAME_REFUSED = "\u0000refused"

    /** An adult's name on join: trimmed, at most 40, no control characters; null for none, [NAME_REFUSED] when not allowed. */
    fun cleanName(room: Room, raw: String?): String? {
        if (raw == null || raw.isBlank()) return null
        if (room.kind == "class") return null
        if (raw.any { it.code < 0x20 || it.code == 0x7f }) return NAME_REFUSED
        val name = raw.trim()
        return if (name.length > NAME_MAX) NAME_REFUSED else name
    }

    /** Whose device receives the room's takes: a class's teacher whoever leads, an adult room's leader. */
    fun receiverOf(room: Room): String? = if (room.kind == "class") room.owner else room.leader

    /** Whether a member may send a take of a line: a refusal code or null (any held line, in Record mode). */
    fun recordRefusal(room: Room, cast: List<Pair<String, String>>, member: Member?, lineId: String): String? {
        if (room.ended) return "room_ended"
        if (room.mode != "record" && !room.recorded) return "not_recording"
        if (member == null || member.role != "reader") return "readers_only"
        val i = indexOf(cast, lineId)
        if (i < 0) return "no_such_line"
        if (member.id == receiverOf(room)) return "receiver_records_here"
        if (!holds(room, cast, member, i)) return "not_your_line"
        return null
    }

    /** Who may remove a member: an adult room's leader or opener; in a class only its teacher, never a student who leads (PLAYS-DESIGN §12.13). */
    fun canRemove(room: Room, memberId: String?): Boolean =
        !memberId.isNullOrEmpty() && (memberId == room.owner || (room.kind == "adult" && memberId == room.leader))

    data class Removable(val id: String, val label: String, val live: Boolean)

    /** The members this device may remove, named as the room names them: a seat, a given name, a screen. */
    fun removable(snap: ReadSnapshot?): List<Removable> {
        val you = snap?.you ?: return emptyList()
        if (!(you.owner || (snap.kind == "adult" && you.leads))) return emptyList()
        return snap.members.filter { it.id != you.id }.map { m ->
            val seat = m.seat?.let { id -> snap.seats.firstOrNull { it.id == id }?.label }
            Removable(m.id, seat ?: m.name?.takeIf { it.isNotEmpty() } ?: if (m.role == "screen") "A screen" else "Someone", m.live)
        }
    }

    fun leaderName(room: Room, members: List<Member>): String? {
        val lead = members.firstOrNull { it.id == room.leader }
        val seat = lead?.seat?.let { id -> room.seats.firstOrNull { it.id == id } }
        if (seat != null) return seat.label
        if (room.leader == room.owner && room.ownerName != null) return room.ownerName
        return lead?.name
    }

    /** Who reads a line, by name: a seat's label, or the name an adult gave; null when nobody named holds it. */
    fun readerName(snap: ReadSnapshot, reads: Reads?): String? {
        if (reads == null) return null
        if (reads.seat != null) return snap.seats.firstOrNull { it.id == reads.seat }?.label
        val id = reads.holder ?: reads.members.firstOrNull() ?: return null
        return snap.members.firstOrNull { it.id == id }?.name
    }

    /**
     * Whether this device opens its microphone now: Record mode only, a line this member holds at the cursor and not done,
     * never on the receiving device (it records only in One microphone), and not twice for the same arming.
     */
    fun shouldRecord(snap: ReadSnapshot?, cast: List<Pair<String, String>>, justDid: String?): Boolean {
        val you = snap?.you ?: return false
        if (snap.ended || snap.mode != "record" || you.role != "reader") return false
        val i = indexOf(cast, snap.cursor)
        if (you.receives && !(i >= 0 && isEveryone(snap.room, cast[i].second))) return false
        if (i < 0 || !holds(snap.room, cast, snap.meMember, i)) return false
        if (snap.cursor in snap.done) return false
        return justDid != snap.cursor
    }

    /** `justDid` after a snapshot: kept while the line stays at the cursor and undone, else cleared. */
    fun settleJustDid(snap: ReadSnapshot?, justDid: String?): String? {
        if (justDid == null || snap == null) return justDid
        return if (snap.cursor != justDid || justDid in snap.done) null else justDid
    }

    enum class TakeState { Recorded, Away, Waiting, Open }
    data class TakeRow(val line: String, val part: String, val state: TakeState, val seat: String?, val holder: String?)
    data class TakeCount(val key: String, val seat: String?, val holder: String?, var lines: Int, var recorded: Int)

    /** The receiver's Takes sheet: each speaking line in script order with its state, and counts per reader (never a ranking). */
    fun takeRows(snap: ReadSnapshot, cast: List<Pair<String, String>>, arrived: Set<String>, speaking: (String) -> Boolean): Pair<List<TakeRow>, List<TakeCount>> {
        val room = snap.room
        val done = snap.done.toSet()
        val members = snap.members.map { Member(it.id, it.role, it.seat, 0.0, if (it.live) 0.0 else Double.NEGATIVE_INFINITY, it.name) }
        val rows = mutableListOf<TakeRow>()
        val counts = LinkedHashMap<String, TakeCount>()
        for ((line, part) in cast) {
            if (!speaking(part)) continue
            val who = whoReads(room, cast, members, line, 0.0) ?: continue
            val key = if (who.everyone) null else if (room.kind == "class") who.seat?.let { "seat:$it" } else who.holder?.let { "member:$it" }
            val state = when {
                line in arrived -> TakeState.Recorded
                // An Everyone line is recorded here, so it is never away on someone's device.
                who.everyone -> TakeState.Waiting
                line in done -> TakeState.Away
                key != null -> TakeState.Waiting
                else -> TakeState.Open
            }
            rows += TakeRow(line, part, state, who.seat, if (who.everyone) null else who.holder)
            if (key != null) {
                val c = counts.getOrPut(key) { TakeCount(key, who.seat, who.holder, 0, 0) }
                c.lines += 1
                if (state == TakeState.Recorded) c.recorded += 1
            }
        }
        return rows to counts.values.toList()
    }

    // ---- The client's own rules ----

    /** The leader's Next and Back: the line after or before the cursor, or null at either end. */
    fun step(cast: List<Pair<String, String>>, cursor: String, delta: Int): String? {
        val i = indexOf(cast, cursor)
        val j = i + delta
        return if (i < 0 || j < 0 || j >= cast.size) null else cast[j].first
    }

    /** Rehearse's Again: the start of the scene the cursor is in (`starts` are scene heading indexes). */
    fun sceneStart(cast: List<Pair<String, String>>, cursor: String, starts: List<Int>): String? {
        val i = maxOf(0, indexOf(cast, cursor))
        var at = 0
        for (s in starts) if (s <= i && s >= at) at = s
        return cast.getOrNull(at)?.first
    }

    /** A table read's time against the play's (§12.3): "12:40 of about 30 min"; null before the first line has turned. */
    fun tableTime(readAt: Double?, serverNow: Double, minutes: Int): String? {
        if (readAt == null) return null
        val s = maxOf(0L, ((serverNow - readAt) / 1000).toLong())
        return "${s / 60}:${(s % 60).toString().padStart(2, '0')} of about $minutes min"
    }

    /** The one-tap notes beside a typed note (§12.4; BIBLE C4). */
    val NOTE_WORDS = listOf("Slower", "Faster", "Louder", "Softer", "Closer", "Farther", "Once more")
    const val NOTE_MAX = 500

    /** A chip's word put at the end of the note; a note with no room for it is left as it is. */
    fun addNote(note: String, word: String): String {
        val had = note.trimEnd()
        val out = when {
            had.isEmpty() -> word
            had.last() in ".!?,;:" -> "$had $word"
            else -> "$had. $word"
        }
        return if (out.length > NOTE_MAX) note else out
    }

    /** "Next: you, in 3 lines" (a fact); null when nothing of theirs is left. */
    fun nextLine(next: Next?): String? = when {
        next == null -> null
        next.inLines == 0 -> "Your line"
        next.inLines == 1 -> "Next: you, in 1 line"
        else -> "Next: you, in ${next.inLines} lines"
    }

    /** Whoever a room waits for: the leader's name when the snapshot carries one, else a seat's label, else null ("the teacher"). */
    fun waitingFor(snap: ReadSnapshot): String? {
        snap.leaderName?.takeIf { it.isNotEmpty() }?.let { return it }
        val seat = snap.members.firstOrNull { it.id == snap.leader }?.seat ?: return null
        return snap.seats.firstOrNull { it.id == seat }?.label
    }

    private val REFUSALS = mapOf(
        "bad_code" to "That is not a reading code.",
        "no_such_room" to "No reading with that code.",
        "room_ended" to "This reading has ended.",
        "not_a_member" to "You are no longer in this reading.",
        "no_such_member" to "They already left.",
        "room_full" to "This reading is full.",
        "joining_locked" to "Joining is locked.",
        "seat_in_use" to "Someone is already in on another device.",
        "seat_key_required" to "Pick your name again.",
        "seat_required" to "Pick your name.",
        "seat_pin_required" to "Type the PIN on your card.",
        "seat_pin_wrong" to "No card has that PIN.",
        "seat_pin_locked" to "Too many wrong PINs. Ask your teacher.",
        "seat_cards_required" to "An under-13 class joins by seat card.",
        "part_taken" to "Someone holds that part.",
        "leader_only" to "Only the leader moves the reading.",
        "stale" to "The reading moved on.",
        "rate_limited" to "Too many tries. Try again in a minute.",
        "offline" to "You are offline.",
        "not_configured" to "Not available yet.",
        "class_not_found" to "No class has that code.",
        "revision_mismatch" to "This play has changed since it was cast.",
        "not_castable" to "This play cannot be read together.",
        "bad_name" to "That name is not allowed.",
        "no_such_pair" to "No screen shows that code.",
        "pair_expired" to "That code has expired.",
        "not_recording" to "The reading is not recording.",
        "not_a_group_part" to "That part is one person.",
        "sound_taken" to "Someone has Sound.",
        "sound_holder_only" to "Take Sound first.",
        "no_screen" to "Add a screen to hear them.",
        "not_while_recording" to "Not while recording.",
        "not_your_line" to "That line is someone else's.",
        "school_consent_required" to "Waits for the school's consent.",
        "confirmations_required" to "Check both boxes first.",
        "reference_required" to "Name the school or district.",
        "pending_owner_policy" to "Not open yet.",
        "bad_end_date" to "That is not a date.",
        "end_date_past" to "Pick a later date.",
        "end_date_too_far" to "Pick an earlier date.",
        "submitted" to "A published play stays.",
    )

    fun refusal(code: String): String = REFUSALS[code] ?: "Ear Drama could not be reached."

    /** A seat card's PIN as typed: four digits, spaces forgiven (PLAYS-DESIGN §12.4); null for anything else. */
    fun cleanPin(typed: String?): String? = typed.orEmpty().filterNot { it.isWhitespace() }.takeIf { p -> p.length == 4 && p.all { it in '0'..'9' } }

    /** What the PIN door says for a Worker code: a seat in use on a card is the teacher's to free. */
    fun pinLine(code: String): String = if (code == "seat_in_use") refusal(code) + " Your teacher can free it." else refusal(code)

    // ---- The casting board (PLAYS-DESIGN §12.4) ----

    data class PartFacts(val part: String, val lines: Int, val words: Int, val scenes: Int, val longest: Int, val first: Int)

    fun partFacts(cast: List<Pair<String, String>>, words: List<Int>, starts: List<Int>): List<PartFacts> {
        fun sceneOf(i: Int) = starts.lastOrNull { it <= i } ?: -1
        class Acc(var lines: Int = 0, var words: Int = 0, val scenes: MutableSet<Int> = mutableSetOf(), var longest: Int = 0, val first: Int)
        val by = LinkedHashMap<String, Acc>()
        cast.forEachIndexed { i, c ->
            val w = words.getOrElse(i) { 0 }
            val f = by.getOrPut(c.second) { Acc(first = i) }
            f.lines += 1; f.words += w; f.longest = maxOf(f.longest, w); f.scenes += sceneOf(i)
        }
        return by.map { (p, f) -> PartFacts(p, f.lines, f.words, f.scenes.size, f.longest, f.first) }
    }

    data class SeatTotal(val seat: String, var lines: Int, var words: Int)

    fun seatTotals(cast: List<Pair<String, String>>, words: List<Int>, assignments: List<Assignment>, seats: List<Seat>): List<SeatTotal> {
        val room = Room(kind = "class", assignments = assignments)
        val out = seats.map { SeatTotal(it.id, 0, 0) }
        for (i in cast.indices) {
            val a = assignmentFor(room, cast, i) ?: continue
            val t = out.firstOrNull { it.seat == a.seat } ?: continue
            t.lines += 1
            t.words += words.getOrElse(i) { 0 }
        }
        return out
    }

    /** Fill evenly: every part nobody holds goes, largest by words first, to the seat with the fewest words so far. */
    fun fillEvenly(parts: List<PartFacts>, seats: List<Seat>, assignments: List<Assignment>, cast: List<Pair<String, String>>, words: List<Int>): List<Assignment> {
        if (seats.isEmpty()) return assignments
        val held = assignments.map { it.part }.toSet()
        val totals = seatTotals(cast, words, assignments, seats).toMutableList()
        val out = assignments.toMutableList()
        val open = parts.filter { it.part !in held }
            .sortedWith(compareByDescending<PartFacts> { it.words }.thenByDescending { it.lines }.thenBy { it.first })
        for (p in open) {
            val k = totals.indices.minWithOrNull(compareBy<Int> { totals[it].words }.thenBy { totals[it].lines }.thenBy { it })!!
            out += Assignment(p.part, totals[k].seat)
            totals[k].words += p.words
            totals[k].lines += p.lines
        }
        return out
    }

    data class SceneRange(val from: String, var to: String, var lines: Int, val scene: Int)

    /** Split by scene: a part's lines grouped at scene boundaries, in script order. */
    fun sceneRanges(cast: List<Pair<String, String>>, part: String, starts: List<Int>): List<SceneRange> {
        val out = mutableListOf<SceneRange>()
        var scene: Int? = null
        for (i in cast.indices) {
            if (cast[i].second != part) continue
            val s = starts.lastOrNull { it <= i }
            if (out.isEmpty() || s != scene) { out += SceneRange(cast[i].first, cast[i].first, 0, s ?: -1); scene = s }
            out.last().to = cast[i].first
            out.last().lines += 1
        }
        return out
    }
}
