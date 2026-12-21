import Foundation
import Testing

/// The signed-out Account page's frame door (iOS-DESIGN §3.6d): only "signedOut" and "error" open it, so a typo never
/// draws an owner's device as signed out by accident.
struct AccountDrawDoorTests {
    @Test func onlyTheTwoStatesOpenIt() {
        #expect(LaunchDoors.from(environment: ["APP_ACCOUNT_DRAW": "signedOut"], arguments: []).accountDraw == "signedOut")
        #expect(LaunchDoors.from(environment: ["APP_ACCOUNT_DRAW": "error"], arguments: []).accountDraw == "error")
        #expect(LaunchDoors.from(environment: ["APP_ACCOUNT_DRAW": "1"], arguments: []).accountDraw == nil)
        #expect(LaunchDoors.from(environment: [:], arguments: []).accountDraw == nil)
    }
}
