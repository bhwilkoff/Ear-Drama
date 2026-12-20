#if os(iOS) || os(macOS)
import CoreSpotlight
import Foundation

/// Where the index lives, so a test can stand in for Spotlight.
protocol SpotlightSink {
    func index(_ rows: [SpotlightRow], images: (URL) -> Data?)
    func delete(domain: String)
    func delete(identifiers: [String])
}

/// Series and the ear dramas a person made, in Spotlight (H6). Rows are the records' own data; a tap comes back through
/// the inbox (`SpotlightRow.request`).
struct SystemSpotlight: SpotlightSink {
    func index(_ rows: [SpotlightRow], images: (URL) -> Data?) {
        let items = rows.map { row -> CSSearchableItem in
            let attributes = CSSearchableItemAttributeSet(contentType: .audio)
            attributes.title = row.title
            attributes.contentDescription = row.description
            attributes.thumbnailData = row.pictureURL.flatMap(images)
            return CSSearchableItem(uniqueIdentifier: row.id, domainIdentifier: row.domain, attributeSet: attributes)
        }
        CSSearchableIndex.default().indexSearchableItems(items) { error in
            if let error { print("[Spotlight] index failed: \(error.localizedDescription)") }
        }
    }

    func delete(domain: String) {
        CSSearchableIndex.default().deleteSearchableItems(withDomainIdentifiers: [domain]) { _ in }
    }

    func delete(identifiers: [String]) {
        CSSearchableIndex.default().deleteSearchableItems(withIdentifiers: identifiers) { _ in }
    }
}

enum SpotlightIndex {
    private static let signatureKey = "spotlight.series.signature"

    /// The shows, once per catalog (a swap or a new count re-indexes; a re-open does not).
    static func syncSeries(_ series: [SeriesRow], sink: any SpotlightSink = SystemSpotlight(), defaults: UserDefaults = .standard) {
        let signature = SpotlightRow.signature(series)
        guard defaults.string(forKey: signatureKey) != signature else { return }
        sink.delete(domain: SpotlightRow.seriesDomain)
        sink.index(SpotlightRow.series(series), images: cachedImage)
        defaults.set(signature, forKey: signatureKey)
    }

    /// The ear dramas on this device: everything in the domain goes, then those still here come back.
    static func syncDramas(_ productions: [Production], sink: any SpotlightSink = SystemSpotlight()) {
        sink.delete(domain: SpotlightRow.dramaDomain)
        sink.index(SpotlightRow.dramas(productions), images: { _ in nil })
    }

    /// One drama deleted, or the whole device cleared.
    static func removeDrama(_ productionID: String, sink: any SpotlightSink = SystemSpotlight()) {
        sink.delete(identifiers: ["ear-drama:" + productionID])
    }

    static func removeAllDramas(sink: any SpotlightSink = SystemSpotlight()) {
        sink.delete(domain: SpotlightRow.dramaDomain)
    }

    /// A picture only when it is already in the image cache: indexing never fetches.
    private static func cachedImage(_ url: URL) -> Data? {
        URLCache.shared.cachedResponse(for: URLRequest(url: url))?.data
    }
}
#endif
