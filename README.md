# Palette — Command Palette for Android Laptops & Googlebook OS

![Palette — Keyboard-first Command Palette for Android Laptops](docs/images/hero-banner.jpg)

**Palette** is an open-source, keyboard-first Command Palette built for Android laptops and desktop-mode devices (like Googlebook OS). It features a frosted translucent floating window with real-time hardware blur, smooth spring-animated expansion, unified instant search, **63 built-in offline-first extensions**, and a live TypeScript plugin runtime.

---

## Visual Tour

### 63 Built-In Extensions, Quick Keys & `Ctrl + K` Controls
Browse all extensions with arrow keys, launch ★ favorites in one keypress (`Alt + 1–9`), bind custom `Alt + A–Z` Quick Keys & short aliases, and manage any extension with `Ctrl + K`.

![63 Built-In Extensions & Quick Keys](docs/images/extensions-quickkeys.jpg)

### 20 Offline Designer Tools & Zero-Prompt Screen Eyedropper
Interactive visual previews for WCAG contrast, gradients, color wheels, elevation, easing curves, grids, and SVG icons — paired with a native active-display screen eyedropper (`color`) and pixel ruler (`ruler`).

![20 Offline Designer Tools & Screen Eyedropper](docs/images/designer-studio.jpg)

### Custom Themes & 7-Color Icon Palette Studio
Subtle semantic icon coloring across 7 result types with 6 curated presets, 1-tap palette generation/shuffle, custom Hex & Hue/Saturation pickers, and saved custom palettes.

![Make It Yours — Custom 7-Color Icon Palette Studio](docs/images/themes-icon-palettes.jpg)

---

## Highlights

- **Unified Instant Search**
  - **Apps:** Fuzzy-search installed apps with real app icons, split-screen launch, and App Info actions.
  - **Local Files & Folders:** Fast incremental indexing across shared storage with live **Image, PDF, Video & Folder previews** right in the split pane.
  - **Instant Calculator, Units & Colors:** Type `(185 * 1.6) / 2`, `10 miles to km`, `72 f to c`, or `#3B82F6` directly in the search bar and hit `Enter` to copy.
  - **Web Bangs & System Controls:** `g `, `yt `, `gh `, `wiki `, `mdn `, plus instant deep links to Wi-Fi, Bluetooth, Display, Sound, Battery, Storage, and Keyboard Settings.
- **63 Built-In Extensions (Powered by QuickJS)**
  - **20 Designer Studio Extensions** (100% offline) with **11 interactive Compose visual widgets**: live WCAG Contrast checker, Color Wheel & Shade Ramp generator, Linear/Radial Gradient Studio, Color Blindness simulator, Tonal color scheme builder, Frosted surface & Concentric Radius playground, Shadow/Elevation stage, Cubic Bezier & Spring motion animator, Figma-style Grid & 4pt/8pt Spacing calculator, Device Frames & Aspect Ratio blueprint, Typography Scale & Font Pairings, SVG Icon viewer, and Image Inspector.
  - **Native Active-Display Screen Tools:** Zero-prompt **11×11 Pixel-Zoom Color Eyedropper** (`color`) and drag-to-measure **Pixel Ruler** (`ruler`) that automatically open on whichever monitor you're using.
  - **Everyday Productivity & Dev Tools:** Quick Notes, Tasks, Habit Tracker, Pomodoro Timers, Focus Soundscapes, Clipboard History (auto-skipping passwords & API keys), Text Snippets, Bookmarks, App Workspaces, Expense Splitter, Unit/Currency Converter, Regex Tester, Dev Toolbox, GitHub Search, Package Search, Wikipedia, Dictionary, Translator, Weather Glance, AI Quick Ask, and more.
- **Quick Keys, Favorites & `Ctrl + K` Controls**
  - Press **`↓` / `↑`** on an empty search bar to browse all installed extensions (★ Favorites pinned at top) with unique vector hero graphics.
  - Press **`Alt + 1–9`** to launch your top 9 ★ favorite extensions in a single keypress.
  - Assign custom **`Alt + A–Z`** Quick Keys and short **`<alias> `** triggers to any extension right from **`Ctrl + K`** (or **`Ctrl + H`**) — automatically built in for every built-in and custom extension.
- **Customizable Themes & 7-Color Semantic Icons**
  - Choose from 6 curated theme presets (**Frosted**, **Pixel Pure**, **Midnight OLED**, **Aurora Frost**, **Solar Paper**, **Terminal Noir**) and tune surface opacity, hardware blur radius, backdrop dim, corner style, density, and animation speed in real time.
  - Result icons are subtly color-coded across **7 logical types** (Documents, Spreadsheets/CSV, Video & Audio, Images & Design, Code & Extensions, Folders & Archives, System & Utilities) — and in **Settings** (`settings`) or **Theme Editor** (`theme`) you can pick from 6 curated presets (Default, Pastel, Nord, Earth, Neon, Mono), **generate harmonious 7-color palettes** from any seed color or shuffle button, fine-tune individual types with custom **Hex / Hue / Saturation** sliders, and **save your own reusable custom palettes**.
  - Export and restore your theme, privacy preferences, favorites, shortcuts, and extension data via portable `.palette.json` backups.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| **`Action + Caps Lock`** *(configurable)* | Summon **Palette** from anywhere |
| **`↑` / `↓`** | Navigate results — or browse all extensions on an empty search bar |
| **`Enter`** | Run primary action / launch selected app, file, or extension |
| **`Tab`** | Autocomplete trigger or jump straight into Plugin Mode |
| **`Ctrl + K`** or **`Alt + Enter`** | Open the Action Sheet (pin favorite, assign Quick Key/Alias, copy trigger, configure, secondary actions) |
| **`Ctrl + F`** | Pin or unpin the highlighted / active extension as a ★ Favorite |
| **`Ctrl + H`** | Open the inline Quick Key (`Alt+A–Z`) & Short Alias editor |
| **`Ctrl + ,`** | Jump straight to the selected extension in **Palette Settings** |
| **`Ctrl + R`** | Hot-reload all extensions (`<50ms`) |
| **`Alt + 1–9`** | Instantly launch your top 9 ★ Favorite extensions |
| **`Alt + A–Z`** | Launch any extension bound to a custom Quick Key |
| **`Esc`** | Close dialog/Action Sheet → exit extension/Settings → dismiss Palette |

### Useful Built-in Commands
- `settings` / `extensions` — Open **Palette Settings** (favorites, quick keys, icon colors, privacy guardrails, backups, custom extensions folder)
- `theme` — Open **Theme & Appearance** editor
- `shortcuts` — Open searchable Googlebook OS keyboard shortcut reference
- `reload` — Hot-reload all extensions from disk

---

## Privacy & Security

Palette is designed to be **local-first, transparent, and safe to inspect**:

- **Zero Telemetry & Zero Analytics:** Palette never phones home, tracks searches, or sends analytics.
- **55 of 63 Built-in Extensions Are 100% Offline:** Only 8 extensions request network access, and each is strictly locked to an explicit `allowedDomains` allowlist in its `manifest.json`:
  - `ai-quick-ask` → `generativelanguage.googleapis.com` *(optional user API key)*
  - `currency-converter` → `open.er-api.com`
  - `dictionary` → `api.dictionaryapi.dev`
  - `github-search` → `api.github.com`, `raw.githubusercontent.com` *(optional user PAT)*
  - `package-search` → `registry.npmjs.org`, `pypi.org`, `search.maven.org`, `crates.io`
  - `quick-translator` → `api.mymemory.translated.net`
  - `weather-glance` → `geocoding-api.open-meteo.com`, `api.open-meteo.com`
  - `wikipedia-reader` → `en.wikipedia.org`
- **Hardware-Backed Encryption:** API tokens and private extension data (clipboard history, notes, contacts, expenses, snippets) are encrypted at rest with **Android Keystore AES-256-GCM** (`android:allowBackup="false"`).
- **Extension Sandbox Guardrails:** Outbound network calls enforce **HTTPS-only** (`usesCleartextTraffic="false"`), block local/private LAN SSRF targets (including across HTTP redirects), cap response sizes at 2 MiB, and can be disabled globally with one toggle (**Offline Privacy Mode** in Settings). Extensions are also restricted to safe URL schemes and allowlisted Android intents.
- **Sensitive Data Protection:** Settings and Clipboard History automatically enable `FLAG_SECURE` (preventing screen capture), sensitive files (`.env`, `.pem`, `.key`, `.jks`, `id_rsa`) skip inline preview by default, Android 13+ sensitive clipboard items are ignored, and `.palette.json` backups never export API keys or clipboard history.

### Permissions Explained

| Permission | Why It's Requested | Optional? |
| --- | --- | --- |
| `INTERNET` / `ACCESS_NETWORK_STATE` | Only used by the 8 online extensions above (all domain-allowlisted; can be blocked via Offline Privacy Mode) | Yes (Offline Mode) |
| `QUERY_ALL_PACKAGES` | Lets you search and launch your installed apps | Core launcher feature |
| `MANAGE_EXTERNAL_STORAGE` / Media read | Optional local file & folder search and previews across Documents/Downloads | Yes — opt-in in Settings |
| `SET_ALARM` | Lets `pomodoro-timers` & `focus-soundscapes` start native timers immediately | Used only on timer action |
| `FOREGROUND_SERVICE_MEDIA_PROJECTION` | Fallback single-frame capture for Screen Eyedropper & Pixel Ruler | Used only while picking/measuring |
| `BIND_ACCESSIBILITY_SERVICE` | **Optional** zero-prompt screen capture for Eyedropper & Pixel Ruler. Configured with `canRetrieveWindowContent="false"`, `canPerformGestures="false"`, `canTakeScreenshot="true"`, and zero background event subscriptions — it never reads screen text, keystrokes, or taps | Yes — completely optional |

---

## Installation & Setup

### 1. Install Palette
Download the latest APK from **[GitHub Releases](https://github.com/AdamLukas17/palette-launcher/releases)** (or build from source below) and tap to install.

### 2. Bind to `Action + Caps Lock` (Recommended)
1. Open **Settings → System → Keyboard → Physical keyboard → Keyboard shortcuts** (or type `keyboard` inside Palette).
2. Bind **`Action + Caps Lock`** (or your preferred shortcut) to **Palette**.
3. *(Optional)* You can also set **Palette** as your **Default digital assistant app** in **Settings → Apps → Default apps** to summon it with the Assist key.

### 3. Optional Setup
- **Local File Search:** Type `settings` → tap **Enable Files** to grant All Files Access for local document/folder search.
- **Instant Zero-Prompt Eyedropper & Ruler:** Run `color` or `ruler` → follow the optional one-time Accessibility prompt (or use the standard MediaProjection capture mode with no Accessibility service enabled).

---

## Writing Custom Extensions

Anyone can write and hot-reload custom TypeScript extensions in seconds — and Palette automatically gives every extension Favorites, Quick Keys (`Alt+A–Z`), custom aliases, and `Ctrl + K` controls out of the box.

```bash
# Install the TypeScript SDK & esbuild bundler
npm --prefix packages/api install --no-bin-links
```

Create `extensions/my-ext/manifest.json` and `extensions/my-ext/src/index.ts`:

```json
{
  "id": "my-ext",
  "name": "My Extension",
  "keyword": "hi",
  "description": "Custom QuickJS extension",
  "permissions": ["clipboard"]
}
```

```ts
import type { PluginContext, ViewResult } from "@gbook-launcher/api";

export async function search(ctx: PluginContext): Promise<ViewResult> {
  const q = ctx.query.trim() || "World";
  return {
    type: "list",
    items: [
      {
        id: "hello",
        title: `Hello, ${q}!`,
        subtitle: "Press Enter to copy",
        actions: [{ title: "Copy", shortcut: "↵", onAction: { type: "copy", text: `Hello, ${q}!` } }]
      }
    ]
  };
}
```

Bundle it and load via **Palette Settings → Select Folder**:

```bash
node packages/api/bin/build-ext.mjs extensions/my-ext
```

After edits, type **`reload`** inside Palette to hot-reload in under 50ms!

---

## Building from Source

**Requirements:** JDK 17+, Android SDK (compileSdk 36), Node.js 20+.

```bash
# 1. Install SDK bundler dependencies & build all 63 extensions
npm --prefix packages/api install --no-bin-links
npm run build:extensions

# 2. Run unit tests & build Debug APK (uses default Android debug signing automatically)
cd android-app
./gradlew testDebugUnitTest assembleDebug
```

For signed release builds, copy `android-app/keystore.properties.example` to `android-app/keystore.properties` (gitignored) and point it to your own `.jks` keystore, or pass `KEYSTORE_FILE`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD` as environment variables.

For deep technical architecture, module maps, and contributor guidelines, see **[ARCHITECTURE.md](./ARCHITECTURE.md)** and **[SECURITY.md](./SECURITY.md)**.

---

## License

Released under the **[MIT License](./LICENSE)**.

