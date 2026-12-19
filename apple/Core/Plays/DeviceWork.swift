#if os(iOS) || os(macOS)
import Foundation

/// What a person leaves on a device they share (PLAYS-DESIGN §12.12, Decision 099; audit G8): the script being added,
/// Your Scripts, the sounds they made, marks, notes and ink, and the voices they chose. Clearing removes those so the
/// next person starts clean. Ear dramas and their takes keep their own delete; listening is Sign Out's.
@MainActor
enum DeviceWork {
    struct Counts: Equatable {
        var scripts = 0
        var sounds = 0
        var markedPlays = 0
        var draft = false
        var isEmpty: Bool { scripts == 0 && sounds == 0 && markedPlays == 0 && !draft }

        /// What the confirmation names, as counts.
        var sentence: String {
            var parts: [String] = []
            if scripts > 0 { parts.append(scripts == 1 ? "1 script" : "\(scripts) scripts") }
            if draft { parts.append("the script being added") }
            if sounds > 0 { parts.append(sounds == 1 ? "1 sound" : "\(sounds) sounds") }
            if markedPlays > 0 { parts.append(markedPlays == 1 ? "marks on 1 play" : "marks on \(markedPlays) plays") }
            return parts.joined(separator: ", ") + " leave this device."
        }
    }

    static func counts(plays: PlaysLibrary, marks: MarkStore = MarkStore()) -> Counts {
        Counts(scripts: plays.own.rows.count, sounds: plays.ownSounds.sounds.count, markedPlays: markedFiles(marks).count,
               draft: plays.own.draft() != nil)
    }

    static func clear(plays: PlaysLibrary, marks: MarkStore = MarkStore(), defaults: UserDefaults = .standard) async {
        for row in plays.own.rows { try? await plays.own.remove(row.id) }
        try? plays.own.setDraft(nil)
        for sound in plays.ownSounds.sounds { plays.ownSounds.delete(sound.id) }
        for url in markedFiles(marks) { try? FileManager.default.removeItem(at: url) }
        defaults.removeObject(forKey: VoiceDefaultsStore.key)
        defaults.removeObject(forKey: CastStorage.defaultsKey)
    }

    private static func markedFiles(_ marks: MarkStore) -> [URL] {
        (try? FileManager.default.contentsOfDirectory(at: marks.root, includingPropertiesForKeys: nil)) ?? []
    }
}
#endif
