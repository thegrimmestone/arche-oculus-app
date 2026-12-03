# Arche Oculus

A standalone Android app (APK) version of the TFD Buildwatch webapp, for
watching a The First Descendant player's current equipped build. Separate
from Muse. Read-only — it never writes to the game.

- **App name:** Arche Oculus
- **Package:** `com.archeoculus.app`
- **APK:** `arche-oculus-debug.apk` (debug build, for sideloading — no Play Store). File handed to Matt is named `ArcheOculusX_X_X.apk` (version with underscores, e.g. `ArcheOculus1_0_3.apk`) per his request 2026-12-02.
- **Version:** 1.0.6 (versionCode 7) — targets Android 17 (API 37). **Gradle-built.** The launch crash is fixed: the manual aapt2/javac/d8 build was producing APKs that crash on launch on Android 17, proven by a bare minimal test app that crashed identically when manual-built and launched fine when Gradle-built. The v1.0.4 SplashScreen-theme fix did NOT fix the crash (v1.0.4 still crashed identically); the build system was the cause. The v1.0.4 changes (plain launch theme, `appComponentFactory`, `ArcheOculusApp` crash handler, diagnostic MainActivity) are all kept. v1.0.6 redesigns External Components: dropdowns with nested bullets and a Set bonuses section (the set bonus is shown once per set, never repeated under each piece). SHA-256 `ae19b0675a62e2eacc662eb322f44e88678f1a9763457851acbea96e0d1a4c2a`, 6,715,075 bytes.
- **Targets:** Android 17 (API 37, `targetSdkVersion 37`). Compiled against API 35 — the app calls no API 36/37-only APIs, and the Android 17 platform (`android-37`) is not published as a downloadable platform zip, so the API 35 platform is used for compilation. API 35 is the framework's native target; targeting 37 was already proven to build and install (v1.0.1), so the target itself was not the crash cause.

## Install

Sideload `arche-oculus-debug.apk` on an Android phone (allow "Install unknown
apps" for the browser/file manager when prompted). No account or sign-in.

## First launch — the Nexon tag is blank by default

On first launch the app shows a prompt to enter a Nexon tag (`Name#0000`).
No tag is pre-filled for anyone. Enter your tag once and it is saved
on-device; the live viewer then watches that tag's current build.
Change it any time in **Settings** — saving re-fetches the live build for
the new tag. The tag, the latest snapshot and the loadouts are all stored
on the phone only (private internal storage); nothing is shared between
two phones running the app.

## What it does

- **Live build:** fetches the watched tag's current build from TFD Hub
  (Nexon Open API data) when the app opens, and whenever **Check now** is
  tapped. No background checks. Only the most recent snapshot is kept —
  each fetch replaces it. Shows the equipped Descendant, all slotted
  modules, weapons, reactor, external components and Arche Tuning
  (`X / 40` progress, Mutant Cell, and a collapsed "Total applied effects"
  dropdown computed from Nexon's node data). **External components
  (v1.0.6):** a "Set bonuses" section at the top of the card — one
  collapsible dropdown per set, so the set bonus is shown exactly once
  per set, never repeated under each piece — and each piece is its own
  collapsible dropdown (slot · set · level) whose stats appear as nested
  sub-bullets when expanded.
- **Transcendent weapons:** Quality (out of 400), total Points (out of 150)
  and the point split as a stacked bar. Trait colours: 1st `#f8c938` (gold),
  2nd `#dd61ff` (purple), 3rd `#6ae196` (green). When a snapshot lacks
  these numbers the app says "not recorded" instead of inventing them.
  (The Nexon API does not expose Quality / Points / Split or the Mutant
  Cell — only manual entry records them.)
- **Trigger Module:** a small box with the equipped Trigger Module's name
  and its category as a chip (e.g. Power Beyond, Training).
- **Loadouts:** "Save as loadout" keeps a named, read-only copy on the
  phone (Descendant, modules, reactor and externals come along; tick the
  weapons to include). Each ticked Transcendent weapon gets optional
  Quality / Points / Split inputs (split is separate number boxes with
  "/" between them; a split with no total is added up). Loadouts are
  grouped by Descendant. Saving never writes or equips anything in game.
- **Add a snapshot:** type a build in by hand (including Transcendent
  weapon Quality/Points/Split and Arche Tuning node ids + Mutant Cell).

## Permissions

**INTERNET only.** No location, contacts, camera, microphone, phone
state or external storage. Verified on the built APK:
`aapt2 dump permissions` shows only `android.permission.INTERNET`.
Snapshots and loadouts live in the app's private internal storage.

## Over-the-air (OTA) updates

The web content (HTML/CSS/JS) updates itself on launch from a hosted
bundle — no reinstall needed. A friend's copy of the same APK gets the
same updates automatically, because the update check is built into the
app and is not tied to any account or Nexon tag.

- **Update manifest URL:** `https://thegrimmestone.github.io/arche-oculus-updates/latest.json`
- **Hosting:** GitHub Pages, repo `arche-oculus-updates` (see
  `updates/README.md` for the one-time Pages setup).
- **How it works:** on launch the app fetches the manifest; if the
  `bundleId` is newer than the running web version it downloads the zip,
  the Live Update plugin verifies its SHA-256 `checksum` (a mismatch is
  rejected), sets it as the next bundle and reloads onto it. If the new
  bundle fails to start, the plugin rolls back to the built-in bundle.
- **Publish a new web version:** `./updates/publish.sh 1.0.1 "note"`,
  then commit + push the `arche-oculus-updates` repo. (Builds the web
  app, zips `dist/`, computes the SHA-256 and rewrites `latest.json`.)
- **Limit, stated plainly:** only web-content changes come over the air.
  Native-shell changes (a new Capacitor plugin, a permission change, a
  version bump) still require a new APK.

**Status of the hosting:** the manifest, the initial bundle (`1.0.0`, the
same web content as the APK) and the publish script are ready in
`updates/`, but the GitHub repo has **not** been created yet — GitHub is
not connected on this machine, so creating the repo and enabling Pages
needs Matt to connect GitHub (OAuth) and push `updates/` to a repo named
`arche-oculus-updates`. Until that is done, the in-app update check finds
no manifest and the app simply runs its built-in web content. The
manifest URL above assumes the GitHub username `thegrimmestone`; if the
repo lives under a different username, update `OTA_MANIFEST_URL` in
`src/ota.js` (and the URL in `updates/publish.sh`), rebuild and
republish the APK.

## How the APK is built (Gradle — the manual build is retired)

The APK is built with **Gradle**: `./gradle-build.sh` from the project root
(reproducible content — a full clean rebuild produces byte-identical dex
and web assets; the APK hash itself differs between builds because the
signature block embeds the build time).
**Before building, sync the web bundle:** `npx cap sync android` copies
`dist/` into `android/app/src/main/assets/public/`. The Gradle build does
NOT do this itself — building without syncing ships the previous
bundle (this bit v1.0.6's first build, which packaged the v1.0.5 web
content and had to be rebuilt after a sync). Always run `npx vite build`
then `npx cap sync android` before `./gradle-build.sh`.
It uses the installed Gradle at `/home/hatch/gradle/gradle-8.11.1/bin/gradle`
(not the `gradlew` wrapper, which cannot download a distribution over HTTPS
through this VM's egress proxy), with `--no-daemon --offline`, and the
environment `GRADLE_USER_HOME=/home/hatch/.gradle`,
`JAVA_TOOL_OPTIONS="-Djava.net.preferIPv6Addresses=true"`,
`JAVA_HOME=/home/hatch/.jdks/temurin-21`.

Why those settings: Gradle runs as root in this VM, so the JVM's user.home
is `/root` — but the init script, proxy config and caches live in
`/home/hatch/.gradle`, so `GRADLE_USER_HOME` must point there or the
local-repo init script (`~/.gradle/init.d/local-repo.gradle`, which
prepends the pre-downloaded Maven repo `~/maven-repo`) is never read.
And the VM's sandbox intercepts IPv4 loopback TCP inside JVM processes,
which breaks Gradle's daemon/worker IPC ("Could not receive a message
from the daemon", "Broken pipe", `IllegalArgumentException` in
`InterHubMessageSerializer$MessageReader`); forcing IPv6 loopback
(`-Djava.net.preferIPv6Addresses=true`) makes Gradle's IPC use `::1`,
which is not intercepted. All dependencies resolve offline from
`~/maven-repo`. The app module also declares the androidx deps itself
(appcompat, core, activity, fragment, coordinatorlayout, webkit) and
excludes duplicate Kotlin metadata (`commonMain/**`,
`META-INF/kotlin-project-structure-metadata.json`) — see
`android/app/build.gradle`. The web app itself is a plain Vite build;
`dist/` is copied into the APK's assets (`android/app/src/main/assets/public/`).

The manual build (`manual-build/build-apk.sh`, aapt2/javac/d8 by hand) is
**retired — do not use it.** Its APKs crash on launch on Android 17 even
for a bare "Hello" app, while the same app built with Gradle launches
fine. The manual script is kept in the repo only as a record.

## Project layout

- `src/` — the web app (Vite + Capacitor). `src/ota.js` is the OTA
  update check; `src/store.js` holds the blank-by-default tag setting.
- `dist/` — the built web app (what ships in the APK's assets).
- `android/` — the Capacitor Android project (app id
  `com.archeoculus.app`, Live Update plugin configured).
- `updates/` — the GitHub Pages OTA hosting (manifest, bundles,
  publish script).
- `gradle-build.sh` — the reproducible Gradle build (run from the project
  root; produces `ArcheOculus1_0_6.apk`). This is how the APK is built now.
- `manual-build/` — the RETIRED manual APK build script and its logs.
  Do not use it; its APKs crash on launch on Android 17.
- `assets/` — the app icon and splash screens.

## iOS version (sideloaded .ipa)

There is an iOS version of the same app, built for a friend to sideload.
It is the **same web code and the same OTA manifest URL** as the Android
app, so it receives the same over-the-air updates at the same time.

- **Source repo:** `thegrimmestone/arche-oculus-app` (public,
  https://github.com/thegrimmestone/arche-oculus-app) — the Capacitor
  project source, including the `ios/` Xcode project.
- **Bundle ID:** `com.archeoculus.app` (same as Android). Display name:
  "Arche Oculus".
- **How it is built:** there is no Mac here, so the .ipa is built by
  GitHub Actions on a macOS runner — see
  `.github/workflows/build-ios.yml` in the app repo. The workflow installs
  dependencies, builds the web app, runs `npx cap sync ios` (which runs
  `pod install` for the Live Update plugin), builds the app with
  `xcodebuild` **unsigned** (`CODE_SIGNING_ALLOWED=NO`), packages the
  resulting `.app` into `Payload/` and zips it as `ArcheOculus.ipa`,
  then uploads it as a workflow artifact named `ArcheOculus-ios`.
- **Re-building for a new version:** push to `main` in the app repo
  (triggers a build automatically) or run the workflow manually from
  GitHub (Actions → Build iOS IPA → Run workflow). Download the
  `ArcheOculus-ios` artifact and hand the `.ipa` to the friend.
- **Installing (the friend's side):** sideload the .ipa with AltStore
  or Sideloadly using their own Apple ID — the sideloading tool re-signs
  the unsigned .ipa with that Apple ID. No Apple Developer certificate
  is used or needed. Note: on a **free** Apple ID the sideloaded app
  expires after **7 days** and must be re-signed (AltStore can do this
  automatically over Wi-Fi; Sideloadly needs the phone plugged in). A
  paid Apple Developer account gives a 1-year signature instead.
- **OTA updates on iOS:** identical to Android — on launch the app
  fetches `https://thegrimmestone.github.io/arche-oculus-updates/latest.json`
  and pulls the same bundles. The .ipa only needs rebuilding when the
  native shell changes (new plugin, permission, version bump).

## Launch crash on Android 17 (Dec 2026) — fixed in v1.0.5 by switching to Gradle

The app crashed on launch on Android 17 with only Android's generic
"closed due to a bug" dialog, and it survived a targetSdk change
(37 and 35 both crashed), clearing the cache, and a clean reinstall.
A diagnostic MainActivity that caught `Throwable` around
`super.onCreate()` never showed its error screen, which meant the
crash happened *before* `onCreate()` — before any Java code could run
or catch it — or was native.

The v1.0.4 fix (replacing the SplashScreen launch theme, adding the
missing `appComponentFactory`, adding an early crash handler) did NOT
fix it — v1.0.4 still crashed identically. The real cause was the
**manual build itself**: a bare minimal Capacitor "Hello" app built
with the manual aapt2/javac/d8 script crashed identically, while the
same minimal app built with Gradle launched fine on the same phone.
So v1.0.5 rebuilds Arche Oculus with Gradle (`./gradle-build.sh`),
keeping all the v1.0.4 changes (plain launch theme, `appComponentFactory`,
`ArcheOculusApp` crash handler, diagnostic MainActivity) as harmless
extras. Target is Android 17 (API 37); compile SDK stays 35 (the
`android-37` platform is not published as a downloadable platform zip).
