import SwiftUI

/// Search's one filter control (iOS-DESIGN §4.2, macOS-DESIGN §4.2, tvOS-DESIGN §4.2): a Clear that leads once anything is
/// set, a Filters button that opens every facet with a count on each choice (a sheet on the iPhone and iPad, a popover
/// on the Mac, a full-screen list on the TV), and the set values as chips that each remove themselves. Drawn into the
/// caller's row of controls. The rules are `FilterPanel`'s.
struct FiltersControl: View {
    @Binding var filters: SearchFilters
    let genres: [String]
    let decades: [Int]
    let networks: [String]
    let counts: SearchFacetCounts?
    var scriptOffered = true
    @State private var open = false

    var body: some View {
        if filters.isSet {
            Button { filters = FilterPanel.cleared(filters) } label: { label(FilterPanel.clearTitle, on: false) }
                .modifier(ControlStyle())
        }
        Button { open = true } label: {
            label(FilterPanel.buttonTitle(filters), on: FilterPanel.activeCount(filters) > 0,
                  icon: "line.3.horizontal.decrease")
        }
        .modifier(ControlStyle())
        .accessibilityIdentifier("search-filters")
        #if DEBUG && SHOTS && (os(iOS) || os(macOS))
        .shotsHook("PanelPresentation") { open = true }
        #endif
        .modifier(PanelPresentation(open: $open) {
            FilterList(filters: $filters, genres: genres, decades: decades, networks: networks, counts: counts,
                       scriptOffered: scriptOffered)
        })
        ForEach(FilterPanel.chips(filters)) { chip in
            Button { filters = FilterPanel.removing(chip.facet, filters) } label: {
                label(chip.name, on: true, icon: "xmark")
            }
            .modifier(ControlStyle())
            .accessibilityLabel("Remove \(chip.facet.title) \(chip.name)")
        }
    }

    @ViewBuilder private func label(_ title: String, on: Bool, icon: String? = nil) -> some View {
        #if os(tvOS)
        if let icon { Label(title, systemImage: icon) } else { Text(verbatim: title) }
        #else
        HStack(spacing: Spacing.s1) {
            if let icon { Image(systemName: icon).imageScale(.small) }
            Text(verbatim: title)
        }
        .font(TypeRamp.caption)
        .padding(.horizontal, Spacing.s3)
        .padding(.vertical, Spacing.s1)
        .foregroundStyle(on ? Color.brandOnSecondary : Color.brandText)
        .background(on ? Color.brandSecondary : Color.brandSurfaceAlt, in: Capsule())
        .frame(minHeight: Hit.minimum)
        .contentShape(Rectangle())
        #endif
    }
}

/// A chip on the phone and the Mac; the system's own button on the TV, where `.plain` would take the focus mark away
/// (tvOS-DESIGN §6.1).
private struct ControlStyle: ViewModifier {
    func body(content: Content) -> some View {
        #if os(tvOS)
        content
        #else
        content.buttonStyle(.plain).fixedSize()
        #endif
    }
}

private struct PanelPresentation<Panel: View>: ViewModifier {
    @Binding var open: Bool
    @ViewBuilder let panel: () -> Panel

    func body(content: Content) -> some View {
        #if os(iOS)
        content.sheet(isPresented: $open) { panel().presentationDetents([.medium, .large]).modifier(SheetGround()) }
        #elseif os(macOS)
        content.popover(isPresented: $open, arrowEdge: .bottom) { panel().frame(width: 340, height: 460) }
        #else
        content.fullScreenCover(isPresented: $open) { panel() }
        #endif
    }
}

/// Every facet, each choice with its count; a press sets it and the counts redraw against the new set.
private struct FilterList: View {
    @Binding var filters: SearchFilters
    let genres: [String]
    let decades: [Int]
    let networks: [String]
    let counts: SearchFacetCounts?
    let scriptOffered: Bool
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let sections = FilterPanel.sections(filters, genres: genres, decades: decades, networks: networks,
                                            counts: counts, scriptOffered: scriptOffered)
        VStack(spacing: 0) {
            HStack(spacing: Spacing.s3) {
                Text("Filters").font(TypeRamp.sectionHeader).accessibilityAddTraits(.isHeader)
                Spacer()
                if filters.isSet {
                    Button(FilterPanel.clearTitle) { filters = FilterPanel.cleared(filters) }
                        .frame(minHeight: Hit.minimum)
                }
                Button("Done") { dismiss() }
                    .frame(minHeight: Hit.minimum)
                    .accessibilityIdentifier("filters-done")
            }
            .padding(.horizontal, Spacing.s4)
            .padding(.top, Spacing.s2)
            List {
                ForEach(sections) { section in
                    Section {
                        ForEach(section.choices) { choice in
                            Button { filters = FilterPanel.choose(choice.id, in: section.facet, filters) } label: {
                                row(choice)
                            }
                            #if !os(tvOS)
                            .buttonStyle(.plain)
                            #endif
                            .accessibilityLabel(choice.label)
                            .accessibilityAddTraits(choice.selected ? .isSelected : [])
                        }
                    } header: {
                        if section.facet != .script { Text(section.facet.title) }
                    }
                }
            }
        }
    }

    private func row(_ choice: FilterChoice) -> some View {
        HStack {
            Text(verbatim: choice.name)
            Spacer()
            if let n = choice.count { Text(verbatim: n.formatted()).monospacedDigit().opacity(0.7) }
            Image(systemName: "checkmark").opacity(choice.selected ? 1 : 0).accessibilityHidden(true)
        }
        .frame(minHeight: Hit.minimum)
        .contentShape(Rectangle())
    }
}
