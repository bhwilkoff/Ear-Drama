import Foundation
import XCTest

// Student privacy (PLAYS-DESIGN §12.12): the class's end day and the export's file name.

nonisolated final class PrivacyRenderTests: XCTestCase {
    func testDaysDoNotShiftWithTheTimeZone() throws {
        var tokyo = Calendar(identifier: .gregorian)
        tokyo.timeZone = try XCTUnwrap(TimeZone(identifier: "Asia/Tokyo"))
        var la = tokyo
        la.timeZone = try XCTUnwrap(TimeZone(identifier: "America/Los_Angeles"))
        for cal in [tokyo, la] {
            let d = try XCTUnwrap(ClassDay.date("2027-06-04", calendar: cal))
            XCTAssertEqual(ClassDay.string(d, calendar: cal), "2027-06-04")
        }
        XCTAssertNil(ClassDay.date("soon"))
        XCTAssertEqual(ClassExportFile.filename("Period 3: English/Drama"), "Period 3 EnglishDrama export")
        XCTAssertEqual(ClassExportFile.filename("  "), "Class export")
    }
}
