# Palette — Project Architecture & Developer Guide

This document is the living technical handbook for **Palette** (`com.droid.gbooklauncher`), an open-source Command Palette for Android laptops / Googlebook OS. Use this guide to onboard quickly, understand core invariants, add features or extensions, and ship updates safely.

> **Current V1 Baseline:** `v2.0.7` (`versionCode = 40`) · **63 built-in TypeScript extensions** · **20 offline-first Designer extensions + 11 interactive Compose Studio widgets** · **Full JVM/Robolectric unit test suite**.

---

## 1. Monorepo Layout

```text
palette-launcher/
├── README.md                          # User-facing GitHub documentation
├── ARCHITECTURE.md                    # This living engineering handbook
├── SECURITY.md                        # Vulnerability disclosure & security architecture
├── LICENSE                            # MIT License
├── .gitignore                         # Protects keystores, local.properties, APKs, build artifacts
├── docs/images/                       # README & social showcase graphics (16:9)
├── package.json                       # Root npm scripts (`build:extensions`)
├── packages/
│   └── api/                           # @gbook-launcher/api TypeScript SDK & esbuild bundler
│       ├── src/index.ts               # PluginContext, ViewResult, Action, host bridge types
│       └── bin/
│           ├── build-ext.mjs          # Compiles a single extension -> dist/index.js + manifest.json
│           └── build-all.mjs          # Compiles all 63 extensions & syncs into Android assets/
├── extensions/                        # 63 built-in TypeScript extensions (each: manifest.json + src/index.ts)
└── android-app/
    ├── build.gradle.kts               # Root Gradle config
    ├── settings.gradle.kts
    ├── keystore.properties.example    # Safe signing template (copy to gitignored keystore.properties)
    └── app/
        ├── build.gradle.kts           # App build, env/file-driven signing, dependencies
        └── src/
            ├── main/
            │   ├── AndroidManifest.xml
            │   ├── assets/extensions/ # Synced compiled JS bundles packaged inside the APK
            │   ├── res/               # Adaptive Prism Pill icon, slide-down/up animations, XML configs
            │   └── java/com/droid/gbooklauncher/
            │       ├── LauncherActivity.kt         # Translucent blurred floating window Activity
            │       ├── PaletteRuntimeContainer.kt  # Process-scoped warm caches & shared OkHttpClient
            │       ├── action/                     # AndroidActionExecutor (active-display launches, guardrails)
            │       ├── backup/                     # PaletteBackupManager (.palette.json export/import)
            │       ├── colorpicker/                # Zero-prompt Eyedropper, Pixel Ruler & AccessibilityService
            │       ├── evaluator/                  # InlineEvaluator (math, units, hex colors)
            │       ├── model/                      # PaletteModels (PaletteItem, ActionTarget, PaletteAction)
            │       ├── plugin/                     # PluginRepository, QuickJsPluginHost, PluginModels
            │       ├── search/                     # SearchEngine, FuzzyMatcher, App/File/Web/System providers
            │       ├── security/                   # PrivacySettings, SecurityGuardrails, SecureCrypto (AES-256-GCM)
            │       └── ui/                         # PaletteViewModel, CommandPaletteScreen, components/, theme/
            └── test/java/com/droid/gbooklauncher/  # Unit & Robolectric tests
```

---

## 2. Core Runtime Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ LauncherActivity (singleInstance, translucent, hardware cross-window blur) │
│   ├─ Owns window lifecycle (onStart/onStop file watchers, onTrimMemory)    │
│   ├─ Applies FLAG_SECURE when Settings/Clipboard or global toggle active   │
│   └─ Hosts LiquidGlassTheme -> CommandPaletteScreen (Jetpack Compose)      │
└──────────────────────────────┬─────────────────────────────────────────────┘
                               │ StateFlow<PaletteUiState>
                               ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ PaletteViewModel (pure JVM-testable state machine)                         │
│   ├─ Modes: Root | PluginMode | PluginManager | ThemeEditor | Shortcuts    │
│   ├─ Automatic host-level Ctrl+K actions via buildDefaultExtensionActions  │
│   ├─ Quick Keys: Alt+1–9 (favorites), Alt+A–Z (custom), <alias> + Space    │
│   ├─ Direct shortcuts: Ctrl+F, Ctrl+H, Ctrl+,, Ctrl+R, Tab, Esc            │
│   └─ Debounced search (45ms root / 60ms local plugin / 200ms network)      │
└───────┬──────────────────────────┬───────────────────────────┬─────────────┘
        │                          │                           │
        ▼                          ▼                           ▼
┌───────────────────┐  ┌─────────────────────────┐  ┌────────────────────────┐
│ SearchEngine      │  │ QuickJsPluginHost       │  │ AndroidActionExecutor  │
│ • InlineEvaluator │  │ • Isolated QuickJS VM   │  │ • Active-display ID    │
│ • InstalledApps   │  │ • 5s execution timeout  │  │ • URL scheme guardrail │
│ • LocalFiles      │  │ • Redirect-checked HTTP │  │ • Intent allowlist     │
│ • WebBangs        │  │ • 2 MiB response cap    │  │ • FileProvider scoped  │
│ • SystemActions   │  │ • AES-256-GCM storage   │  │   to external storage  │
│ • PluginRegistry  │  │ • Sensitive clip guard  │  │ • Eyedropper & Ruler   │
└───────────────────┘  └─────────────────────────┘  └────────────────────────┘
```

### Process-Scoped Warm Container (`PaletteRuntimeContainer.kt`)
Because `LauncherActivity` opens and closes frequently, heavy singletons live in `PaletteRuntimeContainer` (keyed to `applicationContext`):
- Shared `OkHttpClient` (`ConnectionPool(5, 30s)`, 4s connect/read/write timeouts).
- `InstalledAppProvider` (5-minute cache TTL) and `LocalFileProvider` (`IncrementalFileIndex` with `30s` stale sync threshold).
- `AndroidPluginRepository` (O(1) lookup maps for ID, keyword/alias, and Quick Key; `CURRENT_BUNDLED_VERSION` controls asset re-extraction).
- `AndroidThemeRepository` and `AndroidPrivacyRepository`.

### Battery & Lifecycle Invariants
- **0% idle background work:** `ContentObserver` and `FileObserver` start in `onStart()` and stop immediately in `onStop()`.
- **No background polling or services:** `ColorPickerAccessibilityService` declares `canRetrieveWindowContent="false"`, `canPerformGestures="false"`, `canTakeScreenshot="true"` with zero event subscriptions — it stays completely dormant until explicitly invoked by the user for a single screenshot.
- **Memory hygiene:** `LauncherActivity.onTrimMemory()` evicts `VisualPreviewCache` and `AppIconCache` under background pressure.
- **Window relayout efficiency:** `LauncherActivity` caches applied corner radius and blur radii so duplicate `WindowManager` updates are skipped; background blur pauses during expand/collapse spring motion for smooth 120fps frames.

---

## 3. UI & Visual Subsystems

| Subsystem | Key Files | Notes |
| --- | --- | --- |
| **Main Palette Shell** | `ui/CommandPaletteScreen.kt` | Search bar, 45%/55% split pane, keyboard preview interception, footer hints, toast pill |
| **Action Sheet & Quick Key Modal** | `ui/components/ActionSheetOverlay.kt` | Scrollable `Ctrl+K` sheet + inline `QuickKeyEditorDialog` with live conflict detection |
| **7-Color Semantic Icons & Palette Studio** | `ui/components/ResultIconStyle.kt`, `CategoryIconColorsCard.kt` | 7 semantic result types (`DOCUMENTS`, `SPREADSHEETS`, `MEDIA`, `IMAGES`, `CODE`, `FOLDERS`, `SYSTEM`), 6 built-in presets, seed/harmony palette generator, per-type custom Hex/HSL picker, and named `savedIconPalettes` persisted in `PaletteThemeConfig` |
| **Extension Hero Graphics** | `ui/components/ExtensionCardPreview.kt`, `ExtensionHeroGraphics.kt` | 63 unique zero-bitmap Compose `Canvas` hero graphics (verified 63/63 unique in `ExtensionCardPreviewTest`) |
| **Designer Studio Widgets** | `ui/components/DesignerVisualStudio.kt`, `DesignerVisualParser.kt` | 11 interactive Compose GUI previews (WCAG, Color Wheel, Gradient, CVD, M3 Tonal, Glass, Shadow, Bezier, Grid/Spacing, Blueprint Frame, SVG Vector) |
| **Markdown & File Previews** | `ui/components/MarkdownPreview.kt` | Renders Markdown, decoded image/PDF/video thumbnails (`VisualPreviewCache`), and live color swatches |
| **Settings & Theme Editor** | `ui/components/PluginManagerView.kt`, `ThemeEditorView.kt` | Favorites, Quick Keys/Aliases, Icon Colors by Type, Privacy toggles, Backup/Restore, SAF extensions folder |
| **Native Screen Tools** | `colorpicker/ColorPickerOverlayActivity.kt`, `ScreenRulerOverlayActivity.kt`, `ColorPickerAccessibilityService.kt`, `ScreenCaptureService.kt` | Zero-prompt active-display 11×11 pixel loupe and drag-to-measure px/dp ruler (with MediaProjection fallback) |

---

## 4. Security & Privacy Model

1. **No Telemetry & No Cloud Sync:** Palette makes zero background requests. Only **8 of 63** extensions declare `"network"` permission, and every one is locked to an explicit `allowedDomains` allowlist in `manifest.json`.
2. **Encryption at Rest (`SecureCrypto.kt`):** Hardware-backed Android Keystore `AES-256-GCM` encrypts all `password`-type extension preferences (API keys/tokens) and sensitive extension storage (`clipboard-history`, `quick-notes`, `quick-contacts`, `expense-splitter`, `quick-replies`, `text-snippets`, `reading-list`).
3. **Manifest & Window Hardening:**
   - `android:allowBackup="false"` and `android:usesCleartextTraffic="false"`.
   - `FLAG_SECURE` automatically enabled on Settings and Clipboard History (and optionally globally).
   - `FileProvider` restricted to `<external-path>` only; `ActionExecutor` verifies canonical path stays inside shared external storage.
4. **Untrusted Extension Guardrails (`SecurityGuardrails` in `PrivacySettings.kt`):**
   - **Outbound HTTP (`QuickJsPluginHost.fetchRaw`):** Enforces Offline Privacy Mode, HTTPS-only, RFC1918/loopback/IPv6-ULA SSRF blocking, per-plugin `allowedDomains`, **per-hop redirect validation** (up to 3 hops), and a **2 MiB response body cap**.
   - **External URLs (`isSafeExternalUrl`):** Blocks `file://`, `content://`, `intent://`, and `javascript:` schemes.
   - **Intent Allowlist (`isSafeIntent`):** Restricts plugin intents to `android.settings.*`, `com.droid.gbooklauncher.*`, and safe actions (`SEND`, `INSERT`, `SET_TIMER`, `SET_ALARM`, `POWER_USAGE_SUMMARY`, `DIAL`, `VIEW`, `RECORD_SOUND`), blocking destructive actions (`DELETE`, `UNINSTALL_PACKAGE`, `INSTALL_PACKAGE`, `CALL`).
   - **Clipboard Protection:** Android 13+ `EXTRA_IS_SENSITIVE` entries are skipped automatically; `clipboard-history` also filters API key/PEM patterns and expires unpinned entries after 24 hours.
   - **Portable Backups (`PaletteBackupManager.kt`):** Explicitly excludes `clipboard-history` and password/API token preferences so `.palette.json` files stay safe to move between devices.

---

## 5. Development Workflows

### Adding or Modifying an Extension

1. Create `extensions/<my-ext>/manifest.json` and `extensions/<my-ext>/src/index.ts`.
   - You do **not** need to add Favorite or Quick Key actions — Palette's host automatically injects `Ctrl + K` Favorite, Quick Key/Alias, Clear, and Settings controls for every extension.
2. Bundle and sync into Android assets:
   ```bash
   # Single extension
   node packages/api/bin/build-ext.mjs extensions/<my-ext>

   # Or rebuild ALL extensions & sync into android-app/app/src/main/assets/extensions/
   npm run build:extensions
   ```
3. If you added or updated bundled extensions inside the APK, increment `CURRENT_BUNDLED_VERSION` in `android-app/app/src/main/java/com/droid/gbooklauncher/plugin/PluginRepository.kt` so existing installs automatically refresh their extracted bundles on next launch.
4. If adding a brand-new built-in extension, add a unique hero entry in `ExtensionHeroGraphics.kt` (verified automatically by `ExtensionCardPreviewTest`).

### Running Tests & Building the APK

```bash
# 1. Install SDK deps (once) & bundle extensions
npm --prefix packages/api install --no-bin-links
npm run build:extensions

# 2. Run all JVM & Robolectric unit tests + build APK
cd android-app
./gradlew testDebugUnitTest assembleDebug
```

> **Note for Android Laptop / Linux VM development:** When building inside `/storage/emulated/...`, redirect Gradle's project cache to local `ext4` storage for fast I/O:
> ```bash
> ./gradlew testDebugUnitTest assembleDebug --project-cache-dir=$HOME/.cache/gbook-launcher/gradle
> ```

### Release Signing Configuration (Never Commit Secrets!)

Signing credentials are **never** hardcoded in `build.gradle.kts`. Configure signing via either:
- **Local file (gitignored):** Copy `android-app/keystore.properties.example` to `android-app/keystore.properties` and set `storeFile`, `storePassword`, `keyAlias`, and `keyPassword`.
- **CI / Environment variables:** Set `KEYSTORE_FILE`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD`.
- **Contributors without a release keystore:** `./gradlew assembleDebug` automatically falls back to standard Android debug signing with zero setup.

### Pre-Release Checklist for Future Versions

1. Run `npm run build:extensions` (if any extension `.ts` or `manifest.json` changed) and bump `CURRENT_BUNDLED_VERSION` in `PluginRepository.kt`.
2. Increment `versionCode` (strictly monotonic) and `versionName` in `android-app/app/build.gradle.kts` (and keep `applicationId = "com.droid.gbooklauncher"` immutable).
3. Run `./gradlew testDebugUnitTest assembleDebug` (or `assembleRelease`) and confirm all unit tests pass (`PaletteViewModelTest`, `SecurityAndBackupTest`, `ResultIconStyleTest`, `DesignerVisualParserTest`, `ExtensionCardPreviewTest`, `ColorFormatUtilsTest`, `RulerMathUtilsTest`, etc.).
4. Verify APK signature with `apksigner verify <apk-path>`.
5. Double-check `git status` to ensure `.gitignore` is keeping `keystore.properties`, `*.jks`, `local.properties`, and `*.apk` out of Git.
6. Update `ARCHITECTURE.md` and `README.md` if major features or permissions change.
