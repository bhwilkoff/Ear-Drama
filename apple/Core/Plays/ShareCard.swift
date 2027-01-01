import SwiftUI

/// The share card (PLAYS-DESIGN §12.1 rule 2a): how anyone else gets in. A QR code of the link, the address to type,
/// the code set large in its groups, and Share Link. One view for a reading (the room's Here sheet, the shared
/// screen) and a class (Show Code, the casting board). The QR code is black on a white plate in both appearances,
/// the plate its quiet zone, because a camera reads nothing else.
struct ShareCard: View {
    enum Layout {
        /// One centered column with Share Link: a sheet.
        case column
        /// The same column at a room's size: Show Code on a projector.
        case big
        /// The QR code beside the words, no button: a shared screen's corner, which nobody touches.
        case row
    }

    let address: String
    let code: String
    let link: String
    var title = ""
    var layout: Layout = .column
    #if os(iOS)
    @Environment(\.verticalSizeClass) private var height
    #endif

    /// A short window (a phone on its side): the code to type stands beside the QR code, so both are on the screen
    /// without a scroll (iOS-DESIGN §4.19b).
    private var short: Bool {
        #if os(iOS)
        height == .compact && layout != .row
        #else
        false
        #endif
    }

    /// Each link's code is drawn once a run: a shared screen redraws on every move of the room.
    private static var drawn: [String: CGImage] = [:]

    private var image: CGImage? {
        if let have = Self.drawn[link] { return have }
        let made = ShareCode.image(link)
        Self.drawn[link] = made
        return made
    }

    #if os(tvOS)
    private static let rowSide: CGFloat = 168
    #else
    private static let rowSide: CGFloat = 112
    #endif

    private var side: CGFloat {
        if short { return 160 }
        switch layout {
        case .column: return 208
        case .big: return 320
        case .row: return Self.rowSide
        }
    }

    var body: some View {
        Group {
            if layout == .row {
                HStack(alignment: .center, spacing: Spacing.s4) {
                    plate
                    VStack(alignment: .leading, spacing: Spacing.s1) { words }
                }
            } else if short {
                HStack(alignment: .center, spacing: Spacing.s6) {
                    plate
                    VStack(spacing: Spacing.s3) {
                        VStack(spacing: Spacing.s1) { words }
                        share
                    }
                }
                .frame(maxWidth: .infinity)
            } else {
                VStack(spacing: Spacing.s4) {
                    plate
                    VStack(spacing: Spacing.s1) { words }
                    share
                }
                .frame(maxWidth: .infinity)
            }
        }
        .accessibilityIdentifier("share-card")
    }

    @ViewBuilder private var share: some View {
        #if !os(tvOS)
        if let url = URL(string: link) {
            ShareLink(item: url, subject: Text(verbatim: title)) { Text("Share Link") }
                .buttonStyle(.bordered)
                .accessibilityIdentifier("share-card-link")
        }
        #endif
    }

    private var plate: some View {
        Group {
            if let image {
                Image(decorative: image, scale: 1).interpolation(.none).resizable().scaledToFit()
            } else {
                Color.clear
            }
        }
        .frame(width: side * 0.8, height: side * 0.8)
        .frame(width: side, height: side)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 8))
        .accessibilityElement()
        .accessibilityLabel("QR code for \(address)")
    }

    @ViewBuilder private var words: some View {
        Text(verbatim: address).font(TypeRamp.bodyStrong).foregroundStyle(Color.brandText)
        Text(verbatim: JoinCore.grouped(code))
            .font(TypeRamp.pageTitle)
            .monospacedDigit()
            .foregroundStyle(Color.brandText)
            .fixedSize()
            .accessibilityLabel(JoinCore.spoken(code))
            .accessibilityIdentifier("share-card-code")
    }
}

extension ShareCard {
    /// A reading's card; `klass` is its class's code where this device may know it.
    init(room code: String, klass: String? = nil, layout: Layout = .column) {
        self.init(address: JoinCore.address(JoinCore.site, "read"), code: code, link: JoinCore.roomLink(code: code, klass: klass),
                  title: "Read Together", layout: layout)
    }

    /// A class's card: Your Parts, with the class code.
    init(klass code: String, name: String, layout: Layout = .big) {
        self.init(address: JoinCore.address(JoinCore.site, "parts"), code: code, link: JoinCore.partsLink(klass: code),
                  title: name, layout: layout)
    }
}

enum RoomShare {
    /// The class code of a class room, for its teacher's device only (the Worker gives it to no one else); nil otherwise.
    static func classCode(_ snap: ReadSnapshot?) async -> String? {
        guard let snap, snap.kind == "class", let id = snap.classID, let you = snap.you, you.owner || you.role == "screen" else { return nil }
        return try? await WorkerReadClass(api: .shared).detail(id).code
    }
}
