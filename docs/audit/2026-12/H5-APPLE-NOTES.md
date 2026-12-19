# H5 Downloads as a managed place: Apple port notes

Android built it first (branch `worktree-agent-a57ce28ef941da569`; spec in `docs/ANDROID-DESIGN.md` section 4.6, "The Downloads place"). Apple's `DownloadStore` already has the clean-episodes rule (Decision 071), retry, failure causes and a free-space refusal. What Apple lacks, exactly:

| Piece | Apple today | To build |
|---|---|---|
| The place | Downloads is a list inside Library | A first-class Downloads screen (Library > Downloads), one per platform shell (iOS/iPadOS, macOS window section, tvOS rail) |
| Storage bar | none | Ear Drama's downloads, other used, free, from `URLResourceValues` (`volumeAvailableCapacityForImportantUsageKey`, `volumeTotalCapacityKey`) over "N used by Ear Drama · N free" |
| Wi-Fi only | none (the session allows cellular) | A switch, default on, in the place (not Library's foot): `URLSessionConfiguration.allowsCellularAccess = false` / `allowsConstrainedNetworkAccess`; flipping it recreates the background session and re-queues waiting tasks |
| Run | per-episode rows | One run: "3 of 12", "3 of 12 · 2 failed", "Paused · 3 of 12", bytes when every size is known, one progress bar. A run is everything asked for since nothing was in flight, plus anything unfinished or failed |
| Pause / resume | none | Pause suspends every task (`URLSessionDownloadTask.cancel(byProducingResumeData:)`, keeping the resume data); Resume restarts from it; a download asked while paused resumes the run |
| Undo | Remove asks first, one at a time | Single Remove acts at once and offers Undo (a toast/banner "Removed" with Undo, file deletion deferred until it passes); Remove all (N) still asks |
| Empty | check | "No downloads." and one button, "Find episodes", to Search |
| Notification | none | One ongoing local notification for a run only if authorization was granted, with a Cancel action; downloads work without it. Not on tvOS |
| VoiceOver | check | State and size per row: "Downloaded, 41 MB", "Downloading, 40 percent", "Waiting", "Paused", "Failed, Connection lost" |

Already on Apple, keep: the clean-only rule, retry, the failure causes, the free-space refusal ("Not enough space: N free.").

Words on screen (same on every platform): Downloads, Wi-Fi only, Pause, Resume, Try again, Cancel, Downloaded, Removed, Undo, Remove all (N), "Remove N downloads?", "Cancel the remaining downloads?", "No downloads.", Find episodes, Waiting, Waiting for Wi-Fi, Paused.

tvOS: read-only rail; no Wi-Fi switch, no Remove, no Pause. Parity guard: add the words above to the shared words list and PARITY.md row "Downloads place" (Android built, Apple/web pending; web has no downloads).
