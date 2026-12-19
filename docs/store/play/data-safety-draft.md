# Play Data safety: draft answers (owner reviews, then enters them in the Console)

**Status: DRAFT, 2026-12-19.** Written from `privacy/index.html` (the owner-approved policy, version
privacy-2026-12-17), `docs/WORKER.md`, and the Android code. The owner answers the form; nothing here was entered.
Play's category names are quoted as the form shows them; where the mapping is a judgment, the line says so.
The form must match the live privacy page word for word in substance: change one, change the other.

## Section 1: does the app collect or share user data

Yes, but only when a person chooses to sign in, to make a play with others, or to use a class. Listening needs
nothing. (Privacy page: "You can listen without signing in.")

## Section 2: security practices

| Question | Answer | Source |
|---|---|---|
| Data encrypted in transit | Yes | Privacy: "Connections are encrypted"; every client URL is https (no cleartext config in the manifest; the target SDK's default refuses it) |
| Way to request that data be deleted | Yes: in-app (Library > account row, `AccountRow.kt`) and `https://eardrama.org/delete-account/` | `DELETE /v1/account` (`docs/WORKER.md:82`) |
| Committed to Play Families policy | No (see PLAY-FIRST-RELEASE.md section 2, target audience) | owner decision |
| Independent security review | No | none exists; do not claim one |

## Section 3: data types

For each: collected (leaves the device) / shared (goes to a third party) / ephemeral / required or optional / purposes.

| Play type | Collected | Shared | Required | Purpose | Why |
|---|---|---|---|---|---|
| Personal info > User IDs | Yes | No | Optional (sign-in) | App functionality, Account management | Apple or Google account number; no name or email kept (Decision 063; privacy "Signing in") |
| Personal info > Name | Yes | No | Optional | App functionality | The name shown in a shared production (can be a nickname), and first names a teacher types for students; privacy "Making plays with other people", "Classes" |
| App activity > App interactions | Yes | No | Optional (sign-in) | App functionality | Listening history, queue, follows, and positions, copied to the server only while signed in; privacy "Signing in" |
| Audio files > Voice or sound recordings | Yes | Yes, by the person's choice | Optional | App functionality | A take passes through the server to the director's or teacher's device and is not stored there (ephemeral); a play the person publishes goes to the Internet Archive, public under CC0. The form's sharing exception for user-initiated publishing may apply: the owner confirms with Play's help text |
| App activity > Other user-generated content | Yes | No | Optional | App functionality, Fraud prevention, security, and compliance | Reports and blocks, and a script's own words when someone adds them |

## Section 4: not collected (answer No to all)

Location, email address, phone number, address, race, political or religious views, financial info, health and
fitness, messages, photos and videos, contacts, calendar, files and docs, web browsing history, search history
(searches stay on the device), device or other IDs, crash logs and diagnostics (the apps carry no crash or
analytics SDK: privacy "The apps have no crash reporting and no analytics of their own"), and the advertising ID.

## Things only the Console or a build can confirm

- **Advertising ID declaration: No.** True only if the merged manifest has no `com.google.android.gms.permission.AD_ID`.
  Check the AAB's merged manifest after the next cloud build (command in PLAY-FIRST-RELEASE.md section 1); a library can add it.
- **Age.** The app asks a birth year outside a class, keeps only an under-13 flag on the device, and never sends it:
  not collected.
- **Internet address.** The Worker counts requests per address for one minute and stores nothing (privacy): not collected.
  Cloudflare, GitHub, and the Internet Archive see requests as any host does; Play's form counts a service provider
  that only processes for the app as not "sharing", so none is declared as a recipient. The owner confirms.
