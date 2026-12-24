#if os(iOS) || os(macOS)
import SwiftUI
import PDFKit
#if os(iOS)
import UIKit
#endif

/// What the card page holds: the PINs the Worker returned once, kept in memory while the sheet is open and never
/// written to the device's storage beyond the temporary PDF a share needs, which Done deletes.
struct SeatCardsPage: Identifiable {
    let id = UUID()
    var className: String
    var code: String
    var cards: [SeatCard]
}

/// The card page (PLAYS-DESIGN §12.4; iOS-DESIGN §4.19b item 9, macOS-DESIGN §4.9): the cards as rows, Print and Done;
/// on iPhone and iPad a Share of the same PDF beside it, on a Mac Save as PDF comes from the print panel.
struct SeatCardsSheet: View {
    let page: SeatCardsPage
    let done: () -> Void
    @State private var pdf: Data?
    @State private var file: URL?

    var body: some View {
        NavigationStack {
            List {
                if page.cards.isEmpty {
                    Text(SeatDoor.noCards).font(TypeRamp.caption).foregroundStyle(Color.brandTextMuted)
                }
                ForEach(page.cards) { card in
                    HStack {
                        Text(verbatim: card.label).font(TypeRamp.body)
                        Spacer(minLength: Spacing.s3)
                        Text(verbatim: card.pin).font(TypeRamp.tabular).monospacedDigit()
                            .accessibilityLabel("PIN \(card.pin.map(String.init).joined(separator: " "))")
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .navigationTitle(page.className)
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Done") { finish() }.accessibilityIdentifier("cards-done") }
                ToolbarItemGroup(placement: .primaryAction) {
                    if let file {
                        ShareLink(item: file) { Label("Share", systemImage: "square.and.arrow.up") }
                            .accessibilityIdentifier("cards-share")
                    }
                    if pdf != nil { Button("Print") { printCards() }.accessibilityIdentifier("cards-print") }
                }
            }
        }
        #if os(macOS)
        .frame(minWidth: 420, minHeight: 420)
        #endif
        .onAppear(perform: make)
        .onDisappear(perform: forget)
    }

    private func make() {
        #if os(macOS)
        let paper = NSPrintInfo.shared.paperSize
        let size = SeatCardsLayout.fits(paper) ? paper : SeatCardsLayout.paper(metric: Locale.current.measurementSystem != .us)
        #else
        let size = SeatCardsLayout.paper(metric: Locale.current.measurementSystem != .us)
        #endif
        guard let data = SeatCardsPDF.render(className: page.className, code: page.code, cards: page.cards, paper: size) else { return }
        pdf = data
        #if os(iOS)
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(SeatCardsPDF.fileName(page.className))
        if (try? data.write(to: url, options: .atomic)) != nil { file = url }
        #endif
    }

    private func forget() {
        if let file { try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
        file = nil
        pdf = nil
    }

    private func finish() { forget(); done() }

    private func printCards() {
        guard let pdf else { return }
        #if os(iOS)
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .general
        info.jobName = "\(page.className) seat cards"
        let controller = UIPrintInteractionController.shared
        controller.printInfo = info
        controller.printingItem = pdf
        controller.present(animated: true)
        #else
        guard let document = PDFDocument(data: pdf),
              let operation = document.printOperation(for: NSPrintInfo.shared, scalingMode: .pageScaleNone, autoRotate: false)
        else { return }
        operation.jobTitle = "\(page.className) seat cards"
        operation.run()
        #endif
    }
}
#endif
