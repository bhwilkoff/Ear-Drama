import Foundation

/// The rendered radios' record (RADIOS-DESIGN §2.9): `art/radios/render/index.json`, each rendered radio's layers in
/// stacking order with its box in the radio's viewBox units. A radio the index names is stacked from sprites; any
/// other stays on the drawn path. The sprite files ship in the bundle's `RadioArt/<radio>/<width>/<file>.webp`.
nonisolated struct RadioRender: Sendable, Equatable {
    struct Layer: Sendable, Equatable {
        let id: String
        let role: String
        let file: String
        /// x, y, w, h in viewBox units.
        let box: [Double]
        let blend: String?
        let control: String?
    }

    struct Layout: Sendable, Equatable {
        let radio: String
        let view: [Double]
        let widths: [Int]
        let layers: [Layer]

        /// A set with no glow has no pilot lamp (the battery set, the transistor): nothing on it is lit (§2.9).
        var lampless: Bool { !layers.contains { $0.id == "glow" } }
    }

    let release: String
    let radios: [String: Layout]

    static func parse(_ data: Data) -> RadioRender? {
        guard let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let rs = o["radios"] as? [String: Any] else { return nil }
        var out: [String: Layout] = [:]
        for (id, any) in rs {
            guard let r = any as? [String: Any], let ls = r["layers"] as? [[String: Any]] else { continue }
            let layers: [Layer] = ls.compactMap { l in
                guard let lid = l["id"] as? String, let file = l["file"] as? String,
                      let box = (l["box"] as? [Any])?.compactMap({ ($0 as? NSNumber)?.doubleValue }), box.count == 4 else { return nil }
                return Layer(id: lid, role: l["role"] as? String ?? lid, file: file, box: box,
                             blend: l["blend"] as? String, control: l["control"] as? String)
            }
            let view = (r["view"] as? [Any])?.compactMap { ($0 as? NSNumber)?.doubleValue } ?? []
            let widths = (r["widths"] as? [Any])?.compactMap { ($0 as? NSNumber)?.intValue } ?? []
            guard view.count == 2, !layers.isEmpty else { continue }
            out[id] = Layout(radio: id, view: view, widths: widths, layers: layers)
        }
        return RadioRender(release: o["release"] as? String ?? "", radios: out)
    }

    /// The bundle's index, read once (the `art/radios` folder ships as `radios`).
    static let bundled: RadioRender? = {
        guard let url = Bundle.main.resourceURL?.appendingPathComponent("radios/render/index.json"),
              let data = try? Data(contentsOf: url) else { return nil }
        return parse(data)
    }()
}
