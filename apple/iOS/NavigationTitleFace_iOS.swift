#if os(iOS)
import UIKit

/// Page titles in the app's own face (iOS-DESIGN §6.2). Only the words are set, so the bar keeps the system's glass.
enum NavigationTitleFace {
    static func install() {
        let bar = UINavigationBar.appearance()
        bar.largeTitleTextAttributes = [.font: font(.largeTitle)]
        bar.titleTextAttributes = [.font: font(.headline)]
    }

    /// The bundled face at the style's default size, scaled with Dynamic Type.
    private static func font(_ style: UIFont.TextStyle) -> UIFont {
        let size = UIFont.preferredFont(forTextStyle: style, compatibleWith: UITraitCollection(preferredContentSizeCategory: .large)).pointSize
        let face = UIFont(name: TypeRamp.displayFontName, size: size) ?? .preferredFont(forTextStyle: style)
        return UIFontMetrics(forTextStyle: style).scaledFont(for: face)
    }
}
#endif
