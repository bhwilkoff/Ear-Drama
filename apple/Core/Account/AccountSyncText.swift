import Foundation

/// "Synced 4:04 PM" is only the time, so it names the day when it was not today (the system formatter, never a made-up form).
enum AccountSyncText {
    /// The Delete Account confirmation: what the server loses (the worker's `account.js` deletes recordings and parts
    /// too) and what stays (owner, 2026-11-21: who recorded what goes, the ear dramas stay).
    static let deleteMessage = "Your synced history, queue, follows, recordings, and parts are deleted from the server. Ear dramas made with others stay. Listening on this device stays."

    /// Signed out, above the sign-in buttons: the merge, a fact nobody can see by looking (the web sheet's words,
    /// WEB-DESIGN §4.11).
    static let mergeLine = "What this device has played is kept and added to your account."

    static func line(_ last: Date, now: Date = .now, calendar: Calendar = .current, locale: Locale = .current) -> String {
        var style = Date.FormatStyle(locale: locale, calendar: calendar, timeZone: calendar.timeZone)
        if calendar.isDate(last, inSameDayAs: now) {
            style = style.hour().minute()
        } else if calendar.isDate(last, equalTo: now, toGranularity: .year) {
            style = style.month(.abbreviated).day().hour().minute()
        } else {
            style = style.year().month(.abbreviated).day().hour().minute()
        }
        return "Synced " + last.formatted(style)
    }
}
