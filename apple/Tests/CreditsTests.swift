import AVFoundation
import Foundation
import Testing

// Credits (PLAYS-DESIGN §2.14 rule 11, §11.5): catalog/tests/golden/credits.json, the file js/plays.test.js and Android
// run, and the tags read back from a real AAC file by AVFoundation. Nothing plays aloud.

nonisolated private enum CreditsGolden {
    nonisolated(unsafe) static let cases: [[String: Any]] = {
        var dir = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath().deletingLastPathComponent()
        for _ in 0..<8 {
            let url = dir.appendingPathComponent("catalog/tests/golden/credits.json")
            if let data = try? Data(contentsOf: url),
               let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
                return json["cases"] as? [[String: Any]] ?? []
            }
            dir = dir.deletingLastPathComponent()
        }
        return []
    }()
}

private func take(_ id: String, line: String, part: PartID, bleed: Bool = false, cue: String? = nil) -> Take {
    Take(id: id, lineID: line, part: part, file: "\(id).wav", created: Date(timeIntervalSinceReferenceDate: 0), frames: 48_000,
         sampleRate: 48_000, capture: .direct, heard: [:], loudness: nil, peak: 0.5, bleed: bleed, cue: cue)
}

private func golden(_ c: [String: Any]) throws -> (Production, PlayScript) {
    let script = try JSONDecoder().decode(PlayScript.self, from: JSONSerialization.data(withJSONObject: c["script"] ?? [:]))
    var p = Production(id: "golden", script: script)
    for (id, name) in c["performers"] as? [String: String] ?? [:] {
        p.parts[PartID(rawValue: id)] = PartState(status: .done, performer: name)
    }
    var slots: [SoundSlot] = []
    for t in c["takes"] as? [[String: Any]] ?? [] {
        let id = t["id"] as? String ?? "", line = t["line"] as? String ?? "", cue = t["cue"] as? String
        let part = cue != nil ? .sound : script.lines.first { $0.id == line }?.part ?? .directions
        p.takes.append(take(id, line: line, part: part, bleed: t["bleed"] as? Bool ?? false, cue: cue))
        if let cue { slots.append(SoundSlot(id: cue, line: line, sounds: [SoundCue(id: "c-\(id)", src: .take(id), at: "after")])) }
    }
    p.chosen = c["chosen"] as? [String: String] ?? [:]
    if !slots.isEmpty { p.sound = SoundBlock(slots: slots) }
    return (p, script)
}

struct CreditsTests {
    @Test func theGoldenCredits() throws {
        #expect(CreditsGolden.cases.count >= 7, "the golden was found and read")
        for c in CreditsGolden.cases {
            let (p, script) = try golden(c)
            let got = Credits.of(p, script: script, classOnly: c["class"] as? Bool ?? false)
            let want = c["want"] as? [String: Any] ?? [:]
            let name = c["name"] as? String ?? "?"
            #expect(got.title == want["title"] as? String, "\(name)")
            #expect(got.parts.map { [$0.part.rawValue, $0.name] } == want["parts"] as? [[String]] ?? [], "\(name)")
            #expect(got.sound == want["sound"] as? [String] ?? [], "\(name)")
            #expect(got.artist == want["artist"] as? String, "\(name)")
            #expect(got.comment == want["comment"] as? String, "\(name)")
        }
    }

    @Test func aClassProductionNamesNoSeat() throws {
        var (p, _) = try golden(try #require(CreditsGolden.cases.first))
        #expect(!Credits.isClass(p, share: nil))
        #expect(Credits.isClass(p, share: ProductionShare(pid: "x", seat: SeatLink(classID: "k", label: "Sam"))))
        #expect(Credits.isClass(p, share: nil, classID: "k"))
        p.room = "ABCD"
        #expect(Credits.isClass(p, share: nil), "a room of unknown kind is a class's")
        p.roomKind = "class"
        #expect(Credits.isClass(p, share: nil))
        p.roomKind = "adult"
        #expect(!Credits.isClass(p, share: nil))
    }

    @Test func aPublishedDramaListsSoundLast() {
        let credits = ["directions", "sound", "role:DEMEA"].map { FinishedPlay.Credit(part: $0, name: "x") }
        #expect(FinishedDramas.pageCredits(credits).map(\.part) == ["directions", "role:DEMEA", "sound"])
    }

    /// The real mix writer's AAC, copied under the play's name: AVFoundation reads the names back, the audio is the
    /// mix's sample for sample (the tag box also holds the encoder's gapless count), and a class's copy names no one.
    @Test @MainActor func theNamedCopyIsTagged() async throws {
        let store = ProductionStore(root: FileManager.default.temporaryDirectory.appending(path: "credits-\(UUID().uuidString)",
                                                                                          directoryHint: .isDirectory))
        defer { try? FileManager.default.removeItem(at: store.root) }
        let (_, script) = try golden(try #require(CreditsGolden.cases.first))
        var p = try store.create(script)
        let tone = (0..<14_400).map { 0.3 * Float(sin(Double($0) / 35)) }
        for line in script.lines where line.kind == .speech {
            let file = try store.writeTake(MicrophoneCapture(samples: tone, sampleRate: 48_000), production: p, lineID: line.id)
            p.add(Take(id: "t-\(line.id)", lineID: line.id, part: line.part, file: file, created: .now, frames: tone.count,
                       sampleRate: 48_000, capture: .direct, heard: [:], loudness: nil, peak: 0.3, bleed: false))
        }
        p.parts[.role("DEMEA")] = PartState(status: .done, performer: "Ada")
        try store.save(p)
        let url = try await store.exportMix(p.id)
        func samples(_ url: URL) throws -> [Float] {
            let file = try AVAudioFile(forReading: url)
            let buffer = try #require(AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)))
            try file.read(into: buffer)
            return Array(UnsafeBufferPointer(start: buffer.floatChannelData?[0], count: Int(buffer.frameLength)))
        }
        func tags(_ url: URL) async throws -> [String?] {
            let items = try await AVURLAsset(url: url).load(.metadata)
            var out: [String?] = []
            for id in [AVMetadataIdentifier.iTunesMetadataSongName, .iTunesMetadataArtist, .iTunesMetadataUserComment] {
                out.append(try await AVMetadataItem.metadataItems(from: items, filteredByIdentifier: id).first?.load(.stringValue))
            }
            return out
        }
        let copy = try store.namedMixCopy(p.id, of: url)
        #expect(try await tags(copy) == ["Adelphi", "Ada", "By George Melville Baker; DEMEA: Ada"])
        #expect(try samples(copy) == samples(url), "the audio is untouched")
        #expect(try await tags(store.namedMixCopy(p.id, of: url, classID: "k")) ==
                ["Adelphi", "George Melville Baker", "By George Melville Baker"])
    }
}
