import Foundation

// The app side only: the extension has no catalog types.
nonisolated extension TopShelfSnapshot {
    /// `episodes` arrive in Home's Continue order (most recent first) and keep it.
    /// `pageFaces` is each episode's Detail heading face (`EpisodeDetail.starFace`).
    /// The shelf cannot draw a caption, but an item's select opens that Detail,
    /// which shows this face with its credit one select away (tvOS-DESIGN §9.3),
    /// so a credited portrait rides the shelf only as the face Detail credits.
    /// The series' face, which Detail may not show, rides only when it owes none.
    static func make(from episodes: [EpisodeRow], pageFaces: [String: Face] = [:],
                     left: [String: String] = [:], limit: Int = limit) -> TopShelfSnapshot {
        TopShelfSnapshot(items: episodes.prefix(limit).map { episode in
            let art = pageFaces[episode.id]?.art ?? (episode.seriesFace?.art).flatMap { $0.credit == nil ? $0 : nil }
            return Item(id: episode.id, title: episode.displayTitle, series: episode.seriesName,
                        artURL: art?.url(pixels: 500),
                        link: link(forEpisode: episode.id), left: left[episode.id])
        })
    }
}

nonisolated extension TopShelfSnapshot {
    /// The file an item's drawn label is kept in, beside the snapshot: stable, and safe in a file name whatever the id holds.
    static func labelFileName(for id: String) -> String {
        let safe = id.unicodeScalars.map { CharacterSet.alphanumerics.contains($0) ? String($0) : "_\(String($0.value, radix: 16))_" }
        return "label-\(safe.joined()).png"
    }
}

#if os(tvOS)
import TVServices
import ImageIO
import UniformTypeIdentifiers

extension TopShelfSnapshot {
    /// Writes the Continue items into the App Group and tells tvOS to reload
    /// the shelf. Silent where the group is not provisioned (a plain Simulator
    /// run), so the app never fails over its Top Shelf.
    @MainActor static func publish(_ episodes: [EpisodeRow], pageFaces: [String: Face] = [:], left: [String: String] = [:]) {
        guard let directory = groupContainer() else { return }
        let snapshot = withLabels(make(from: episodes, pageFaces: pageFaces, left: left), episodes: episodes, in: directory)
        if read(from: directory) == snapshot { return }
        do { try snapshot.write(to: directory) } catch { print("Top Shelf snapshot not written: \(error)"); return }
        TVTopShelfContentProvider.topShelfContentDidChange()
    }

    /// An item whose picture may not ride the shelf wears the show's label, drawn here and written beside the snapshot, so
    /// no tile is blank (ga:G15; tvOS-DESIGN §9.3).
    @MainActor private static func withLabels(_ snapshot: TopShelfSnapshot, episodes: [EpisodeRow], in directory: URL) -> TopShelfSnapshot {
        let byID = Dictionary(episodes.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        return TopShelfSnapshot(items: snapshot.items.map { item in
            guard item.artURL == nil, let episode = byID[item.id],
                  let url = labelFile(for: episode, in: directory) else { return item }
            return Item(id: item.id, title: item.title, series: item.series, artURL: url, link: item.link, left: item.left)
        })
    }

    @MainActor private static func labelFile(for episode: EpisodeRow, in directory: URL) -> URL? {
        let url = directory.appendingPathComponent(labelFileName(for: episode.id))
        if FileManager.default.fileExists(atPath: url.path) { return url }
        guard let image = LabelView.image(episode.labelItem(), px: 500),
              let out = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(out, image, nil)
        return CGImageDestinationFinalize(out) ? url : nil
    }
}
#endif
