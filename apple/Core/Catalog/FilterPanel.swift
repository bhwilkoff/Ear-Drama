import Foundation

/// The one Filters control on Search (December 2026 audit, apple-listen redesign 3): every facet in one panel, a count
/// on every choice, only choices that leave results, the set values as removable chips. The words are the web's
/// (WEB-DESIGN §4.7a): Filters, Filters · N, Clear filters, Nothing matches these filters.
nonisolated enum FilterFacet: String, CaseIterable, Hashable, Sendable {
    case genre, decade, network, script, sort

    var title: String {
        switch self {
        case .genre: "Genre"
        case .decade: "Decade"
        case .network: "Network"
        case .script: "Has a script"
        case .sort: "Sort"
        }
    }
}

nonisolated struct FilterChoice: Hashable, Sendable, Identifiable {
    let id: String
    let name: String
    let count: Int?
    let selected: Bool

    /// "Comedy (42)": the count rides the name, as the web's selects.
    var label: String { count.map { "\(name) (\($0.formatted()))" } ?? name }
}

nonisolated struct FilterSection: Hashable, Sendable, Identifiable {
    let facet: FilterFacet
    let choices: [FilterChoice]
    var id: FilterFacet { facet }
}

nonisolated struct FilterChip: Hashable, Sendable, Identifiable {
    let facet: FilterFacet
    let name: String
    var id: FilterFacet { facet }
}

nonisolated enum FilterPanel {
    static func sections(_ f: SearchFilters, genres: [String], decades: [Int], networks: [String],
                         counts: SearchFacetCounts?, scriptOffered: Bool = true) -> [FilterSection] {
        func kept<T: Hashable>(_ all: [T], _ count: [T: Int]?, chosen: T?, name: (T) -> String,
                               id: (T) -> String) -> [FilterChoice] {
            all.compactMap { v in
                let n = count.map { $0[v] ?? 0 }
                guard n.map({ $0 > 0 }) ?? true || v == chosen else { return nil }
                return FilterChoice(id: id(v), name: name(v), count: n, selected: v == chosen)
            }
        }
        var out: [FilterSection] = []
        let g = kept(genres, counts?.genres, chosen: f.genre, name: GenreDisplay.name, id: { $0 })
        if !g.isEmpty { out.append(FilterSection(facet: .genre, choices: g)) }
        let d = kept(decades, counts?.decades, chosen: f.decade, name: { "\($0)s" }, id: { String($0) })
        if !d.isEmpty { out.append(FilterSection(facet: .decade, choices: d)) }
        let n = kept(networks, counts?.networks, chosen: f.network, name: { $0 }, id: { $0 })
        if !n.isEmpty { out.append(FilterSection(facet: .network, choices: n)) }
        if scriptOffered, f.hasScript || (counts?.script ?? 1) > 0 {
            out.append(FilterSection(facet: .script, choices: [
                FilterChoice(id: "script", name: FilterFacet.script.title, count: counts?.script, selected: f.hasScript),
            ]))
        }
        out.append(FilterSection(facet: .sort, choices: SeriesSort.allCases.map {
            FilterChoice(id: $0.rawValue, name: $0.title, count: nil, selected: $0 == f.sort)
        }))
        return out
    }

    /// A press on a choice: a filter's own choice again clears it, a sort replaces the sort.
    static func choose(_ id: String, in facet: FilterFacet, _ f: SearchFilters) -> SearchFilters {
        var f = f
        switch facet {
        case .genre: f.genre = f.genre == id ? nil : id
        case .network: f.network = f.network == id ? nil : id
        case .decade:
            let d = Int(id)
            f.decade = f.decade == d ? nil : d
        case .script: f.hasScript.toggle()
        case .sort: f.sort = SeriesSort(rawValue: id) ?? f.sort
        }
        return f
    }

    /// The set filters, each removable. Sort is an order, so it is never a chip.
    static func chips(_ f: SearchFilters) -> [FilterChip] {
        var out: [FilterChip] = []
        if let genre = f.genre { out.append(FilterChip(facet: .genre, name: GenreDisplay.name(genre))) }
        if let decade = f.decade { out.append(FilterChip(facet: .decade, name: "\(decade)s")) }
        if let network = f.network { out.append(FilterChip(facet: .network, name: network)) }
        if f.hasScript { out.append(FilterChip(facet: .script, name: FilterFacet.script.title)) }
        return out
    }

    static func removing(_ facet: FilterFacet, _ f: SearchFilters) -> SearchFilters {
        switch facet {
        case .genre: f.clearing(.genre)
        case .decade: f.clearing(.decade)
        case .network: f.clearing(.network)
        case .script: f.clearing(.script)
        case .sort: SearchFilters(genre: f.genre, network: f.network, decade: f.decade, hasScript: f.hasScript)
        }
    }

    /// Clear leaves the order alone (it was never a filter).
    static func cleared(_ f: SearchFilters) -> SearchFilters { SearchFilters(sort: f.sort) }

    /// What the control counts: the filters in use and a sort that is not Popular, as the web's.
    static func activeCount(_ f: SearchFilters) -> Int {
        chips(f).count + (f.sort == .popular ? 0 : 1)
    }

    static func buttonTitle(_ f: SearchFilters) -> String {
        let n = activeCount(f)
        return n > 0 ? "Filters \u{00B7} \(n)" : "Filters"
    }

    /// The empty result says why (the web's words); an empty query is Browse's.
    static func emptyText(query: String) -> String {
        let q = query.trimmingCharacters(in: .whitespaces)
        return q.isEmpty ? "Nothing matches these filters." : "No matches for \u{201C}\(q)\u{201D} with these filters."
    }

    static let clearTitle = "Clear filters"
}
