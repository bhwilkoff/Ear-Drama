#if os(iOS) || os(macOS)
import Foundation

/// What a person leaves on a device they share (PLAYS-DESIGN §12.12, Decision 099; audit G8): their ear dramas, takes and
/// readings, the script being added, Your Scripts, the sounds they made, marks, notes and ink, the voices they chose and
/// the class seats they hold. Clearing removes all of it so the next person starts clean. One ear drama has its own
/// Delete, which touches nothing else; listening is Sign Out's.
@MainActor
enum DeviceWork {
    struct Counts: Equatable {
        var earDramas = 0
        var readings = 0
        var takes = 0
        var scripts = 0
        var sounds = 0
        var markedPlays = 0
        var draft = false
        var isEmpty: Bool { earDramas == 0 && readings == 0 && scripts == 0 && sounds == 0 && markedPlays == 0 && !draft }

        /// What the confirmation names, as counts.
        var sentence: String {
            var parts: [String] = []
            if earDramas > 0 { parts.append(earDramas == 1 ? "1 ear drama" : "\(earDramas) ear dramas") }
            if readings > 0 { parts.append(readings == 1 ? "1 reading" : "\(readings) readings") }
            if takes > 0 { parts.append(takes == 1 ? "1 take" : "\(takes) takes") }
            if scripts > 0 { parts.append(scripts == 1 ? "1 script" : "\(scripts) scripts") }
            if draft { parts.append("the script being added") }
            if sounds > 0 { parts.append(sounds == 1 ? "1 sound" : "\(sounds) sounds") }
            if markedPlays > 0 { parts.append(markedPlays == 1 ? "marks on 1 play" : "marks on \(markedPlays) plays") }
            return parts.joined(separator: ", ") + " leave this device."
        }
    }

    static func counts(plays: PlaysLibrary, marks: MarkStore = MarkStore()) -> Counts {
        let kept = DeviceInventory.items(plays.store.productions, shares: plays.store.shares) { _ in 0 }
        return Counts(earDramas: kept.filter { $0.kind == .earDrama }.count, readings: kept.filter { $0.kind == .reading }.count,
               takes: kept.reduce(0) { $0 + $1.takes }, scripts: plays.own.rows.count, sounds: plays.ownSounds.sounds.count, markedPlays: markedFiles(marks).count,
               draft: plays.own.draft() != nil)
    }

    /// One ear drama or reading and its folder: takes, room tone, mix. Nothing else on the device is touched.
    @discardableResult
    static func delete(_ id: String, plays: PlaysLibrary, spotlight: any SpotlightSink = SystemSpotlight()) -> Bool {
        guard !plays.store.hasPendingTake(id), (try? plays.store.delete(id)) != nil else { return false }
        VoiceCast.forget(production: id)
        SpotlightIndex.removeDrama(id, sink: spotlight)
        return true
    }

    static func clear(plays: PlaysLibrary, marks: MarkStore = MarkStore(), defaults: UserDefaults = .standard,
                      vault: any SeatKeyVault = KeychainSeatVault(), spotlight: any SpotlightSink = SystemSpotlight()) async {
        for item in DeviceInventory.items(plays.store) { delete(item.id, plays: plays, spotlight: spotlight) }
        SpotlightIndex.removeAllDramas(sink: spotlight)
        for seat in HomeSeats.load(defaults) { vault.forget(classID: seat.classID) }
        defaults.removeObject(forKey: HomeSeats.key)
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
