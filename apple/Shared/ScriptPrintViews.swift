#if os(iOS) || os(macOS)
import PDFKit
import SwiftUI
#if os(iOS)
import UIKit
#else
import AppKit
#endif

/// Print (PLAYS-DESIGN §2.17): Core/Plays/PrintPages lays the pages out; this hands them to the system's print panel.
@MainActor
enum ScriptPrinter {
    static var available: Bool {
        #if os(iOS)
        UIPrintInteractionController.isPrintingAvailable
        #else
        true
        #endif
    }

    /// The names this device holds beside this script's parts: the latest ear drama of it that names anyone.
    static func cast(for script: PlayScript, plays: PlaysLibrary) -> [PartID: String] {
        for production in plays.store.productions(of: script.id).sorted(by: { $0.created > $1.created }) {
            let named = production.parts.compactMapValues(\.performer)
            if !named.isEmpty { return named }
        }
        return [:]
    }

    static func print(_ script: PlayScript, part: PartID?, cast: [PartID: String]) {
        let whole = script.whole
        let pages = PrintPages.pages(whole, part: part, cast: cast)
        #if os(macOS)
        let shared = NSPrintInfo.shared.paperSize
        let paper = shared.width >= 500 && shared.height >= 700 ? shared : SeatCardsLayout.paper(metric: Locale.current.measurementSystem != .us)
        #else
        let paper = SeatCardsLayout.paper(metric: Locale.current.measurementSystem != .us)
        #endif
        guard let data = PrintPages.pdf(pages, paper: paper) else { return }
        #if os(iOS)
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .grayscale
        info.jobName = whole.title
        let controller = UIPrintInteractionController.shared
        controller.printInfo = info
        controller.printingItem = data
        controller.present(animated: true)
        #else
        guard let document = PDFDocument(data: data),
              let operation = document.printOperation(for: NSPrintInfo.shared, scalingMode: .pageScaleNone, autoRotate: false)
        else { return }
        operation.jobTitle = whole.title
        if let window = NSApp.keyWindow {
            operation.runModal(for: window, delegate: nil, didRun: nil, contextInfo: nil)
        } else {
            operation.run()
        }
        #endif
    }
}

/// The Print menu: the whole script, or a part's sides, the chosen part first.
struct ScriptPrintMenu: View {
    let script: PlayScript
    var part: PartID?
    @Environment(PlaysLibrary.self) private var plays

    var body: some View {
        Menu {
            if ScriptPrinter.available {
                Button("Whole Script") { run(nil) }
                if let part, part.isSpeaking { Button("My Part") { run(part) } }
                Menu("One Part") {
                    ForEach(script.whole.castParts.filter(\.id.isSpeaking)) { entry in
                        Button(entry.title) { run(entry.id) }
                    }
                }
            } else {
                Text("This device can’t print.")
            }
        } label: {
            Label("Print", systemImage: "printer")
        }
        .accessibilityIdentifier("print-menu")
    }

    private func run(_ part: PartID?) {
        ScriptPrinter.print(script, part: part, cast: ScriptPrinter.cast(for: script.whole, plays: plays))
    }
}
#endif
