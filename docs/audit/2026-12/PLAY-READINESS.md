# Play readiness: Google Play services honesty and the Play policy checks (gd:G2, gd:G21)

Written 2026-12-20 from the repo text only. No build was run, no Console was opened, no secret was read.
VERIFIED carries a file:line or a URL. NOT VERIFIED means the repo cannot say; the line gives the check and where its
output appears (the cloud `android-build.yml` / `play-release.yml` bundle, read as text).

## 1. The TV banner (gd:G21)

- VERIFIED, made: `docs/store/play/en-US/graphics/tv-banner-1280x720.png`, 1280x720 RGB, drawn natively (not upscaled)
  by `tv_banner()` in `tools/play_art.py` in the family of `feature-graphic-b.png`: On Air dark halves
  (`design-tokens.json` dark surface and background), LISTEN "Old radio drama to hear", MAKE "New ones to record", the
  record-red icon (geometry of `branding/icon-master.svg`) on the seam, "Ear Drama" above, "Free, no ads." below.
  Read as an image: nothing clipped, nothing touches the icon (a first pass at a larger size did, and was fixed), all
  text inside the 5 percent safe margin. Regenerating leaves both feature graphics byte-identical.
  Not uploaded. `tools/make_tv_banner.py` was read and not used: it draws a different layout (icon crop plus a
  two-line wordmark) from `branding/icon-1024.png`, which is not in the repo, so it would not match the other two graphics.
- VERIFIED, the in-app leanback requirement is met: `android:banner="@drawable/tv_banner"` on `<application>`
  (`AndroidManifest.xml:33`), `LEANBACK_LAUNCHER` on the MAIN activity (`:52`), `android.software.leanback` and
  `touchscreen` both `required="false"` (`:19-20`). `drawable-xhdpi/tv_banner.png` is 320x180 and carries the name.
- Finding, not fixed (art is the owner's call): that file is a flat blue slab with "Ear Drama" in white Arial. It meets the
  requirement and is off-brand next to the store banner. If wanted, render the new banner at 320x180 into that path.

## 2. Google-dependent features, and a device without Google services

Dependencies read from `android/gradle/libs.versions.toml` and `android/app/build.gradle.kts`.

| Feature | Dependency | Without Google services | Gated | Honest sentence |
|---|---|---|---|---|
| Cast (phone and tablet sender) | `media3-cast` (play-services-cast-framework) in the media3 bundle; `OPTIONS_PROVIDER_CLASS_NAME` meta-data (`AndroidManifest.xml:131`) | The `CastContext` is never created; no Cast button | Yes: `CastRoute.offers(playServices, television)` and a `runCatching` around the availability check (`CastRoute.kt:37-39,63-67`); a TV is never a sender; JVM test `CastRouteTest` | None, on purpose. The button is also absent whenever no receiver is on the network, so an absent button is the normal state and a sentence would be chrome (AGENTS: only essential words). The system output switcher still comes from the media session. Verdict: gated, no sentence needed. |
| Sign in with Google | `credentials`, `credentials-play-services-auth`, `googleid` | `getCredential` throws a provider-configuration exception | The button shows when the client id is real (`WorkerModels.kt:26`, `AccountRow.kt:110`), not when Play services exist | Before this change: "Google sign-in did not finish." (not honest). Now: "Google sign-in needs Google Play services, which this device does not have." (`SignIn.kt`, test `GoogleSignInMessageTest`). Sign in with Apple (Custom Tab, `AppleWebSignIn`) needs no Google service and works. Signing in is optional (Decision 057). |
| Voice engine download (Kokoro) | `play-feature-delivery`, on-demand `:kokoro` module (`build.gradle.kts:194,321`, `KokoroModule.kt`) | Split install needs the Play Store; it fails with an error code | Failure is caught (`KokoroModule.kt:80,106`) | "The download failed." (`CastUi.kt:487-495`). True but not specific. Needs a code change (section 6, item 2). Device voices (system TTS) and listening are unaffected. |
| Android Auto | `com.google.android.gms.car.application` meta-data (`AndroidManifest.xml:143`) | Inert; Auto is a Google product | n/a | n/a. Every car release waits on Google's manual car review (manifest comment `:140`). |
| ML Kit | none: `mlkit-text-recognition`, `camerax-*` are catalog entries only; no `implementation` line uses them (`build.gradle.kts`) | n/a | n/a | n/a. VERIFIED absent. |
| Play Integrity | none: no integrity library, no call | n/a | n/a | n/a. VERIFIED absent. |
| Firebase / push / Billing / ads / Analytics | catalog entries only; the manifest service is commented out (`AndroidManifest.xml`, "Firebase Messaging service goes here when push ships") | n/a | n/a | n/a. VERIFIED absent. |
| Playback, downloads, recording, catalog, Tink secrets, WorkManager | Media3, OkHttp, Room, androidx.sqlite, Tink (pure Java) | Work | n/a | n/a |

Device verdicts. Fire OS 7/8 Fire TV (no GMS, no Play Store): installs from the Amazon store as the same APK, listens,
records where a microphone exists, no Cast (a TV never sends), no Google sign-in button on a TV at all
(`AccountRow.kt:107`, `!television`), no voice-pack download. minSdk 29 excludes Fire OS 5 and 6 (owner call gd:G3,
unchanged). Huawei and de-Googled phones: same, plus the Google sign-in sentence above. NOT VERIFIED on hardware:
the Fire TV pass in the device log (ticks 44, 72) was the app on a Fire TV, which covers listening only.

## 3. Permissions against the Console declarations

Manifest text, `AndroidManifest.xml:5-13`, against `docs/store/play/data-safety-draft.md` and `PLAY-FIRST-RELEASE.md` section 2.

| Declared in the manifest | Console declaration | Status |
|---|---|---|
| INTERNET, ACCESS_NETWORK_STATE, WAKE_LOCK | normal permissions, no form | VERIFIED |
| FOREGROUND_SERVICE + FOREGROUND_SERVICE_MEDIA_PLAYBACK; service type `mediaPlayback` only (`:119`) | Foreground service form: "Playing an episode or a play in the background with lock-screen and car controls." | VERIFIED match; the screen recording Play may ask for is owner/device work |
| POST_NOTIFICATIONS | asked once at first playback on 13+ (`NotificationAsk`), playback works if denied | VERIFIED text in PLAY-FIRST-RELEASE.md; behavior is code-read, not device-seen here |
| RECORD_AUDIO | asked at Start recording, never at launch; optional (`uses-feature microphone required=false`, `:22`) | VERIFIED |
| Data safety "voice recordings: shared" | in the draft, owner answers | OWNER |
| AD_ID | Advertising ID answer is "No" | Before: relied on no library adding it. Now: the manifest carries `tools:node="remove"` on `com.google.android.gms.permission.AD_ID` (`:16`), so a transitive library cannot add it back. NOT VERIFIED in a built bundle: the cloud output should show nothing for `bundletool dump manifest --bundle app-release.aab | grep AD_ID`, and the merged manifest (`app/build/intermediates/merged_manifests/release/.../AndroidManifest.xml`) should not contain the permission. Neither play-services-auth nor play-services-cast-framework declares it (not read from the artifacts; the check settles it). |

No location, contacts, SMS, call log, `QUERY_ALL_PACKAGES`, exact alarm, or full-screen intent permission is declared (manifest read in full).
Library-merged permissions (VIBRATE from Media3, `USE_BIOMETRIC` / `USE_FINGERPRINT` from biometric, the Cast and
Play services ones, `ACCESS_WIFI_STATE` from Cast, `RECEIVE_BOOT_COMPLETED` from WorkManager) are NOT VERIFIED until the
merged manifest is read; none needs a Console form, but the list on the Console's App content page should be compared with it.

## 4. Play policy checks

- Target API: VERIFIED `targetSdk = 36`, `compileSdk = 37` (`build.gradle.kts:139,134`). Play's page, read via web search on
  2026-12-20 (https://support.google.com/googleplay/android-developer/answer/11926878), says new apps and updates must
  target Android 16 (API 36) or higher, with Android TV at 34; the August 31, 2026 date has passed. Met. Next step
  (API 37) follows the same yearly cadence; no action now. The secondary sites searched disagree on one "November 2026
  extension"; the live Console banner is the authority (owner reads it once at upload).
- 64-bit: no `abiFilters` or `ndk` block anywhere in `android/**/*.kts`, so the bundle carries every ABI each library ships.
  NOT VERIFIED that every native library has arm64-v8a: androidx.sqlite bundled (all four ABIs reported in the project
  reports found by search) and onnxruntime-android (arm64-v8a and armeabi-v7a, x86, x86_64) are expected; the cloud
  bundle listing (`tools/bundle_report.py`, or unzip the AAB `base/lib/` and `kokoro/lib/`) settles it.
- 16 KB page size (required for apps targeting Android 15+, so for this target): no `.so` is committed
  (`find android -name '*.so'` is empty); native code arrives only through two libraries.
  - androidx.sqlite `sqlite-bundled` 2.7.1 (`libs.versions.toml`): NOT VERIFIED. Search found conflicting reports: one
    project measured `libsqliteJni.so` 2.7.0 arm64 at LOAD alignment 0x4000; another thread says 2.7.0 used an older NDK
    and that 2.8.0 moves to NDK 27 (a forum comment, not in the release notes at
    https://developer.android.com/jetpack/androidx/releases/sqlite). Do not assume. The check on the cloud bundle:
    `unzip -p app-release.aab base/lib/arm64-v8a/libsqliteJni.so | readelf -lW /dev/stdin | grep LOAD` and every `Align`
    must be `0x4000` (16384) or larger. If not, bump to 2.8.x stable once released, or the latest 2.7 that passes.
  - onnxruntime-android 1.31.1 (`:kokoro`, dynamic feature, `libs.versions.toml`): expected compliant; 16 KB support is
    reported from 1.22.0 (https://github.com/microsoft/onnxruntime/issues/26228 and linked pull requests); 1.31.1 is
    later. NOT VERIFIED in the built `kokoro` split; same readelf check over `kokoro/lib/arm64-v8a/*.so`.
  - AGP 9.4.1 zip-aligns uncompressed `.so` files to 16 KB by default (not read from AGP's notes here: NOT VERIFIED; the
    Play Console's pre-launch report and the readelf check settle it).
  - PLAY-FIRST-RELEASE.md section 1 already lists this as a REPO-TODO needing an AAB; it still is.
- Edge-to-edge and Android 15+ behavior: VERIFIED `enableEdgeToEdge()` (`MainActivity.kt:56`, comment `:54`), transparent
  system bars (`res/values/themes.xml:25-26`), insets consumed with `safeDrawing` in the screens that fill the window
  (`RadioModeStage.kt:115`, `JoinScreens.kt:189`) and `navigationBarsPadding` on sheets (`AccountRow.kt:102`).
  NOT VERIFIED on an Android 16 device for every screen: the Pixel 8a pass covered the phone paths (device-pass-android).
  `windowSoftInputMode="adjustResize"` stays; predictive back is on (`enableOnBackInvokedCallback`, `:29`).
- Large screens: `configChanges` covers screenSize and the app is adaptive (material3-adaptive); no `screenOrientation`
  or `resizeableActivity=false` lock exists (manifest read). Android 16 ignores such locks on large screens anyway.
- Release hygiene already in the repo: R8 and resource shrinking (`build.gradle.kts:206-207`), upload signing from gradle
  properties, `allowBackup="false"` (owner call gd:G9 stands).

## 5. Teacher Approved

The only mentions are `docs/store/PLAY-FIRST-RELEASE.md:7` and `docs/DESIGN-AUDIT-2026-12.md:586` (both: the Console lists a
"Teacher Approved" program under Policy and programs; read what it asks before launch). The repo holds no requirements text.
NOT VERIFIED: what it needs. From general knowledge of Google's program, which must be checked against the Console page
before relying on it: it is for apps aimed at children and families, it presupposes opting into Play's Families policy,
and the Console draft declares the target audience as 13 and over, with "Committed to Play Families policy: No"
(`data-safety-draft.md`, Section 2). Likely consequence: Teacher Approved does not apply to a 13+ listing as drafted;
entering it would mean choosing under-13 audiences, which brings Families policy (no sign-in-gated features for
children, SDK restrictions, a stricter Data safety form) and conflicts with the owner's recorded decision. This is an
owner decision; nothing in the code changes either way. Ask for it later, after a first release, if at all.

## 6. Code changes

Made in this branch (small and safe):
1. `SignIn.kt`: a device with no Google provider gets "Google sign-in needs Google Play services, which this device does
   not have." instead of "did not finish"; `GoogleSignInMessageTest` (JVM).
2. `AndroidManifest.xml:16`: strip `AD_ID` from the merged manifest, so the Data safety "No" cannot be broken by a library.
3. `tools/play_art.py`: `tv_banner()` and the 1280x720 asset.

Needed, not done:
1. Read the built bundle once: merged manifest permission list, `bundletool dump manifest | grep AD_ID`, readelf alignment
   of `libsqliteJni.so` and the `:kokoro` libraries, ABI folders. Then correct the NOT VERIFIED lines above.
2. Voice download on a device with no Play Store: map `SplitInstallErrorCode.PLAY_STORE_NOT_FOUND` and
   `API_NOT_AVAILABLE` to "Voice downloads need Google Play, which this device does not have." in `CastUi.kt:487` and
   hide the Download voices button on a device where `GoogleApiAvailability` is not SUCCESS. Held: it touches the voices
   UI the Fire TV pass has not seen; do it with that pass.
3. Optional: replace the 320x180 in-app banner with a render of the new art.
4. Owner: the Console items already in PLAY-FIRST-RELEASE.md (Data safety, content rating, App access, FGS video,
   target audience), the Teacher Approved decision, minSdk (gd:G3).
