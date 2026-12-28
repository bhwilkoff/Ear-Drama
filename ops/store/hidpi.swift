import CoreGraphics
let id = CGMainDisplayID()
let all = CGDisplayCopyAllDisplayModes(id, [kCGDisplayShowDuplicateLowResolutionModes: true] as CFDictionary) as! [CGDisplayMode]
for m in all { print(m.width, m.height, m.pixelWidth, m.pixelHeight) }
if let best = all.filter({ $0.pixelWidth == 2 * $0.width && $0.width >= 1440 && $0.height >= 950 }).min(by: { $0.width < $1.width }) {
    var c: CGDisplayConfigRef?
    CGBeginDisplayConfiguration(&c)
    CGConfigureDisplayWithDisplayMode(c, id, best, nil)
    print("set", best.width, best.height, CGCompleteDisplayConfiguration(c, .forSession).rawValue)
} else { print("no retina mode") }
