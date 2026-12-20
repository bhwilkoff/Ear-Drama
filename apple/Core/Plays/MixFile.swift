import Foundation
import UniformTypeIdentifiers

/// The name a person receives a Recorded play under (PLAYS-DESIGN §2.14 rule 6, Decision 100): the play's title with
/// `\ / : * ? " < > |` and control characters removed, cut to 80 characters, `Ear Drama` when nothing is left.
/// Cases: `catalog/tests/golden/mix_file_name.json`.
nonisolated enum MixFile {
    static let limit = 80
    static let fallback = "Ear Drama"
    /// The type the save panel and the share sheet are told: `.mpeg4Audio` names its files `.mp4`, so a saved play
    /// arrived as video with a camera glyph (iPhone 12, 2026-12-19); M4A is its own type.
    static let contentType = UTType("com.apple.m4a-audio") ?? .mpeg4Audio
    private static let forbidden = Set("\\/:*?\"<>|".unicodeScalars)

    static func base(_ title: String) -> String {
        var kept = String.UnicodeScalarView()
        for scalar in title.unicodeScalars where !forbidden.contains(scalar) && !CharacterSet.controlCharacters.contains(scalar) {
            kept.append(scalar)
        }
        let cut = String(String(kept).prefix(limit))
        return cut.isEmpty ? fallback : cut
    }
}

nonisolated func mixFileName(_ title: String, _ ext: String) -> String { MixFile.base(title) + "." + ext }
