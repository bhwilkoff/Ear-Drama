package com.example.appname.plays

/** What leads on a play's page and cast sheet (PLAYS-DESIGN §2.16 rule 2): one ink button, the first that applies. */
sealed interface PlayLead {
    data object Play : PlayLead
    data class Record(val part: PartID) : PlayLead
    data class Take(val part: PartID) : PlayLead
    data object Listen : PlayLead

    companion object {
        /** [held] is the parts this person holds with a line missing on this device, in cast order; [take] the suggested open part, offered only while none is held. */
        fun of(recorded: Boolean, held: List<PartID>, take: PartID?): PlayLead = when {
            recorded -> Play
            held.isNotEmpty() -> Record(held.first())
            take != null -> Take(take)
            else -> Listen
        }
    }
}
