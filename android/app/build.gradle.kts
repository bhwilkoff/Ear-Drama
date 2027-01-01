import java.net.URI
import java.util.Properties
import java.util.zip.Inflater
import java.util.zip.InflaterInputStream

// :app — composition root. Manifest, R8 config, all features.
// Modular split (core/* + feature/*) is the next step as the app grows.

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
    alias(libs.plugins.hilt)
}

// The bundled catalog seed (docs/CATALOG-CONTRACT.md §2, `ear-drama-seed.sqlite`).
// The database is never committed: it is copied into a generated assets
// directory under build/ at build time, from the first of
//   -PearDramaSeed=<path>, `ear.drama.seed=<path>` in local.properties,
//   $EAR_DRAMA_SEED, then ../catalog/out/publish-clean/ear-drama.sqlite.
// With none present the app builds without a seed and runs download-only.
abstract class CopyCatalogSeed : DefaultTask() {
    @get:InputFiles
    abstract val seed: ConfigurableFileCollection

    @get:OutputDirectory
    abstract val outDir: DirectoryProperty

    @TaskAction
    fun run() {
        val dir = outDir.get().asFile
        dir.deleteRecursively()
        dir.mkdirs()
        seed.files.firstOrNull { it.isFile }?.copyTo(File(dir, "ear-drama-seed.sqlite"), overwrite = true)
    }
}

val localProps = Properties().apply {
    rootProject.file("local.properties").takeIf { it.isFile }?.inputStream()?.use { load(it) }
}
val catalogSeedPath: String = providers.gradleProperty("earDramaSeed").orNull
    ?: localProps.getProperty("ear.drama.seed")
    ?: providers.environmentVariable("EAR_DRAMA_SEED").orNull
    ?: rootProject.file("../catalog/out/publish-clean/ear-drama.sqlite").path

val copyCatalogSeed = tasks.register<CopyCatalogSeed>("copyCatalogSeed") {
    seed.from(listOf(file(catalogSeedPath)).filter { it.isFile })
}

// The castable scripts (docs/PLAYS-DESIGN.md §3), `catalog/plays/castable-scripts.json`,
// bundled as an asset the same way: copied at build time, never committed twice.
abstract class CopyCastableScripts : DefaultTask() {
    @get:InputFiles
    abstract val scripts: ConfigurableFileCollection

    @get:OutputDirectory
    abstract val outDir: DirectoryProperty

    @TaskAction
    fun run() {
        val dir = outDir.get().asFile
        dir.deleteRecursively()
        dir.mkdirs()
        scripts.files.filter { it.isFile }.forEach { it.copyTo(File(dir, it.name), overwrite = true) }
    }
}

val copyCastableScripts = tasks.register<CopyCastableScripts>("copyCastableScripts") {
    scripts.from(listOf("castable-scripts.json", "craft-words.json").map { rootProject.file("../catalog/plays/$it") }.filter { it.isFile })
}

// The period radios (docs/RADIOS-DESIGN.md §2.8): `design-radios.json` and the tiles in `art/radios/`, bundled as
// assets the same way, read as shipped. With them the rendered sprites (§2.9, R7e): `art/radios/render/index.json` and
// the 2160 px WebP files it lists, taken from the Apple bundle's copy (`apple/Resources/RadioArt`, held byte for byte to
// the index by tools/test_radio_art.py), so one set of bytes is in git and both apps ship it.
abstract class CopyRadios : DefaultTask() {
    @get:InputFiles
    abstract val spec: ConfigurableFileCollection

    @get:InputFiles
    abstract val tiles: ConfigurableFileCollection

    @get:InputFiles
    abstract val renderIndex: ConfigurableFileCollection

    @get:InputFiles
    abstract val sprites: ConfigurableFileCollection

    @get:Internal
    abstract val spriteRoot: DirectoryProperty

    @get:OutputDirectory
    abstract val outDir: DirectoryProperty

    @TaskAction
    fun run() {
        val dir = outDir.get().asFile
        dir.deleteRecursively()
        File(dir, "radios").mkdirs()
        spec.files.firstOrNull { it.isFile }?.copyTo(File(dir, "design-radios.json"), overwrite = true)
        tiles.files.filter { it.isFile && it.extension == "png" }.forEach { it.copyTo(File(dir, "radios/${it.name}"), overwrite = true) }
        renderIndex.files.firstOrNull { it.isFile }?.copyTo(File(dir, "radios/render/index.json"), overwrite = true)
        val root = spriteRoot.get().asFile
        sprites.files.filter { it.isFile && it.extension == "webp" }.forEach {
            it.copyTo(File(dir, "radios/render/${it.relativeTo(root).invariantSeparatorsPath}"), overwrite = true)
        }
    }
}

val copyRadios = tasks.register<CopyRadios>("copyRadios") {
    spec.from(listOf(rootProject.file("../design-radios.json")).filter { it.isFile })
    tiles.from(rootProject.fileTree("../art/radios") { include("*.png") })
    renderIndex.from(listOf(rootProject.file("../art/radios/render/index.json")).filter { it.isFile })
    sprites.from(rootProject.fileTree("../apple/Resources/RadioArt") { include("*/2160/*.webp") })
    spriteRoot.set(rootProject.file("../apple/Resources/RadioArt"))
}

androidComponents {
    onVariants { variant ->
        if (variant.buildType == "shots") {
            variant.sources.assets?.addGeneratedSourceDirectory(fetchShotsSeed, FetchShotsSeed::outDir)
        } else {
            variant.sources.assets?.addGeneratedSourceDirectory(copyCatalogSeed, CopyCatalogSeed::outDir)
        }
        variant.sources.assets?.addGeneratedSourceDirectory(copyCastableScripts, CopyCastableScripts::outDir)
        variant.sources.assets?.addGeneratedSourceDirectory(copyRadios, CopyRadios::outDir)
    }
}

// The screen capture build's catalog: the published one, bundled while it is built, because that build cannot reach a server
// at all (src/shots). The same as apple's tools/shots_prepare.sh. A local seed, when there is one, is used instead.
abstract class FetchShotsSeed : DefaultTask() {
    @get:Input
    abstract val local: Property<String>

    @get:OutputDirectory
    abstract val outDir: DirectoryProperty

    @TaskAction
    fun run() {
        val dir = outDir.get().asFile
        dir.deleteRecursively()
        dir.mkdirs()
        val seed = File(dir, "ear-drama-seed.sqlite")
        val here = File(local.get())
        if (here.isFile) {
            here.copyTo(seed)
            return
        }
        val from = URI("https://github.com/bhwilkoff/Ear-Drama/releases/download/catalog-latest/ear-drama.sqlite.zz").toURL()
        val connection = from.openConnection().apply {
            connectTimeout = 30_000
            readTimeout = 60_000
        }
        connection.getInputStream().use { raw ->
            InflaterInputStream(raw, Inflater(true)).use { input -> seed.outputStream().use { input.copyTo(it) } }
        }
    }
}

val fetchShotsSeed = tasks.register<FetchShotsSeed>("fetchShotsSeed") {
    local.set(file(catalogSeedPath).path)
}

/** The one marketing version, shared with the Apple targets. Fails loudly rather
 *  than guessing: a silent fallback would put the drift straight back. */
val marketingVersion: String = rootProject.file("../AppVersion.xcconfig")
    .readLines()
    .firstOrNull { it.trimStart().startsWith("MARKETING_VERSION") }
    ?.substringAfter("=")?.trim()
    ?: error("MARKETING_VERSION not found in AppVersion.xcconfig")

android {
    namespace = "com.example.appname"  // FILL IN: your reverse-DNS package
    compileSdk = 37                    // the 2026.05 Compose BOM requires compiling against API 37

    defaultConfig {
        applicationId = "app.eardrama"  // FILL IN
        minSdk = 29                            // Android 10 — >95% device coverage in 2026
        targetSdk = 36                         // bump to 37 when Android 17 ships + Play forces
        // Play rejects ANY previously-uploaded versionCode — bump +1 before
        // every Play upload, even if that upload was never released.
        versionCode = 43
        // READ from AppVersion.xcconfig rather than copied, because copying is
        // what goes wrong: a literal here drifted 88 patch versions behind the
        // Apple apps in a shipped app, so an Android user reporting a problem
        // named a version family that had not existed for weeks.
        // tools/test_version_contract.py holds this.
        versionName = marketingVersion

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables { useSupportLibrary = true }

        // The Worker (docs/WORKER.md) and the sign-in client ids. None is a
        // secret, but each is the owner's to create (WORKER.md, Needs Ben), so
        // each comes from a gradle property (~/.gradle/gradle.properties or -P)
        // and stays a REPLACE_WITH placeholder in git. While one is a
        // placeholder, that sign-in shows as not set up (WorkerConfig).
        fun account(name: String, placeholder: String) = buildConfigField(
            "String",
            name,
            "\"${providers.gradleProperty("EARDRAMA_$name").orNull ?: placeholder}\"",
        )
        account("WORKER_BASE_URL", "REPLACE_WITH_WORKER_BASE_URL")
        // The Web OAuth client id: Credential Manager asks for a token addressed to it.
        account("GOOGLE_WEB_CLIENT_ID", "REPLACE_WITH_GOOGLE_WEB_CLIENT_ID")
        // The Sign in with Apple Services ID, and the https return URL registered for it.
        account("APPLE_SERVICES_ID", "REPLACE_WITH_APPLE_SERVICES_ID")
        account("APPLE_RETURN_URL", "https://eardrama.org/auth/apple/")
    }

    lint {
        abortOnError = true
        warningsAsErrors = true
        checkReleaseBuilds = true
        lintConfig = file("lint.xml")
    }

    signingConfigs {
        // Upload signing config — keystore + creds live in gradle.properties
        // (git-excluded). Play App Signing handles the production key.
        create("release") {
            val keystorePath = providers.gradleProperty("UPLOAD_KEYSTORE_PATH").orNull
            if (keystorePath != null) {
                storeFile = file(keystorePath)
                storePassword = providers.gradleProperty("UPLOAD_KEYSTORE_PASSWORD").orNull
                keyAlias = providers.gradleProperty("UPLOAD_KEY_ALIAS").orNull
                keyPassword = providers.gradleProperty("UPLOAD_KEY_PASSWORD").orNull
            }
        }
    }

    // Kokoro voices' engine (ONNX Runtime + the renderer): the on-demand module :kokoro, fetched with the voices when
    // the person taps Download voices (owner 2026-11-15), so the base install carries none of it.
    dynamicFeatures += setOf(":kokoro")

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
            // Kokoro voices (Decision 078); the engine itself is the on-demand :kokoro module.
            buildConfigField("boolean", "KOKORO_VOICES", "true")
            isDebuggable = true
        }
        // Screen pictures (tools/shots.json): another app (.shots), with no INTERNET permission and no real server's
        // address. src/shots answers every request. Debuggable, so the launch doors work.
        create("shots") {
            initWith(getByName("debug"))
            applicationIdSuffix = ".shots"
            versionNameSuffix = "-shots"
            buildConfigField("String", "WORKER_BASE_URL", "\"https://shots.invalid\"")
            buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"shots.apps.googleusercontent.com\"")
            buildConfigField("String", "APPLE_SERVICES_ID", "\"shots.signin\"")
            buildConfigField("String", "APPLE_RETURN_URL", "\"https://shots.invalid/auth/apple/\"")
        }
        release {
            // R8 always on for release — single highest-impact perf knob.
            isMinifyEnabled = true
            isShrinkResources = true
            buildConfigField("boolean", "KOKORO_VOICES", "true")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += setOf(
                "/META-INF/{AL2.0,LGPL2.1}",
                "/META-INF/LICENSE*",
            )
        }
    }

    androidResources {
        noCompress += "sqlite"
    }

    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all {
            it.systemProperty("earDramaSeed", catalogSeedPath)
            // Gradle's default test heap is 512 MB; 950 Robolectric tests in one worker ran out of it (R7e,
            // SettingsRenderTest OutOfMemoryError on the runner, 2026-11-29).
            it.maxHeapSize = "2g"
            it.dependsOn(stageRobolectricJars)
            it.systemProperty("robolectric.offline", "true")
            it.systemProperty("robolectric.dependency.dir", robolectricJarDir.get().asFile.absolutePath)
            // The *Render*Test classes are picture tools, not tests (docs/TESTING.md rule 5): they draw screens for a
            // person to read and run only when GRAMMAR_RENDER_DIR says where. The suite leaves them out, not skipped.
            if (System.getenv("GRAMMAR_RENDER_DIR").isNullOrBlank()) it.filter.excludeTestsMatching("*Render*Test")
        }
    }
}

// Robolectric never downloads at test time (its own fetcher failed in CI with
// no retry): Gradle resolves the instrumented Android jars, with its cache,
// and the tests run offline from a copy. Every test pins sdk 35.
val robolectricJars = configurations.create("robolectricJars") {
    isCanBeConsumed = false
    isCanBeResolved = true
}
val robolectricJarDir = layout.buildDirectory.dir("robolectric-jars")
val stageRobolectricJars = tasks.register<Sync>("stageRobolectricJars") {
    from(robolectricJars)
    into(robolectricJarDir)
}

// JVM unit tests run the real query code on the desktop build of the same
// bundled SQLite (FTS5 included); the Android build of it loads a .so that a
// JVM cannot.
configurations.configureEach {
    if (name.endsWith("UnitTestRuntimeClasspath")) {
        exclude(group = "androidx.sqlite", module = "sqlite-bundled-android")
    }
}

kotlin {
    compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 }
}

dependencies {
    // Compose BOM — pins ui / foundation / material together
    implementation(platform(libs.compose.bom))
    androidTestImplementation(platform(libs.compose.bom))
    implementation(libs.bundles.compose.core)
    debugImplementation(libs.compose.ui.tooling)
    debugImplementation(libs.compose.ui.test.manifest)

    // Adaptive layouts (tablet + Chromebook from day one per ANDROID-DESIGN §6.6)
    implementation(libs.bundles.adaptive)

    // Activity + lifecycle (edge-to-edge + predictive back)
    implementation(libs.activity.compose)
    implementation(libs.lifecycle.runtime.compose)
    implementation(libs.lifecycle.viewmodel.compose)

    // Navigation 3
    implementation(libs.bundles.nav3)
    implementation(libs.hilt.navigation.compose)

    // Hilt
    implementation(libs.hilt.android)
    ksp(libs.hilt.compiler)

    // Coroutines + serialization
    implementation(libs.coroutines.core)
    implementation(libs.coroutines.android)
    implementation(libs.kotlinx.serialization.json)

    // Persistence: Room + DataStore + Tink (encrypted secrets)
    implementation(libs.room.runtime)
    implementation(libs.room.ktx)
    ksp(libs.room.compiler)
    implementation(libs.datastore.preferences)
    implementation(libs.tink.android)

    // Catalog: the published SQLite file, read through the bundled driver
    implementation(libs.sqlite)
    implementation(libs.sqlite.bundled)

    // Downloadable voices (Kokoro-82M, Decision 078): installs the on-demand :kokoro module (ONNX Runtime lives there)
    implementation(libs.play.feature.delivery)

    // Playback: Media3 session service + ExoPlayer
    implementation(libs.bundles.media3)

    // Episode downloads: a persisted job per download, across process death and reboot
    implementation(libs.work.runtime)

    // Image loading
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)

    // Networking — OkHttp shared with Coil; Ktor on top
    implementation(libs.okhttp)
    implementation(libs.ktor.client.core)
    implementation(libs.ktor.client.okhttp)
    implementation(libs.ktor.client.content.negotiation)
    implementation(libs.ktor.serialization.json)

    // Auth — Credential Manager + Google one-tap. Wire Supabase or your
    // own backend on top.
    implementation(libs.credentials)
    implementation(libs.credentials.play.services)
    implementation(libs.googleid)
    implementation(libs.browser)

    // Supabase (uncomment if your project uses it)
    // implementation(platform(libs.supabase.bom))
    // implementation(libs.supabase.auth)
    // implementation(libs.supabase.postgrest)
    // implementation(libs.supabase.compose.auth)

    // Biometric (sensitive Profile actions)
    implementation(libs.biometric.compose)

    // Splash screen API
    implementation(libs.splashscreen)

    // Tests
    testImplementation(libs.junit)
    testImplementation(libs.coroutines.test)
    testImplementation(libs.turbine)
    testImplementation(libs.mockk)
    testImplementation(libs.ktor.client.mock)
    testImplementation(libs.sqlite.bundled.jvm)
    // Grammar renders (GrammarRenderTest, opt-in): Compose on the JVM through Robolectric native graphics.
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.core)
    testImplementation(libs.robolectric)
    // The build Robolectric 4.16 asks for by name (its DefaultSdkProvider, sdk 35): a newer one is not a better one.
    //noinspection NewerVersionAvailable,UseTomlInstead
    robolectricJars("org.robolectric:android-all-instrumented:15-robolectric-13954326-i7")
    testImplementation(libs.roborazzi)
    testImplementation(libs.roborazzi.compose)
    testImplementation(libs.test.core)

    androidTestImplementation(libs.junit.ext)
    androidTestImplementation(libs.espresso.core)
    androidTestImplementation(libs.compose.ui.test.junit4)
}
