# Security Policy

## Reporting a Vulnerability

If you discover a security issue in **Palette** (`palette-launcher`), please **do not** open a public issue with exploit details. Instead, report it privately via GitHub Security Advisories (**Security → Advisories → Report a vulnerability**) on this repository.

Please include:
- A clear description of the vulnerability and potential impact
- Steps to reproduce (or a minimal proof of concept)
- The app version and Android / Googlebook OS version affected

## Built-In Security & Privacy Guardrails

Palette is designed to be local-first and safe to run with community extensions:

- **Zero Telemetry:** No analytics, tracking, or background network calls.
- **Strict Extension Network Sandbox:** 55 of 63 bundled extensions are 100% offline. Online extensions are locked to explicit `allowedDomains` in `manifest.json`, enforce HTTPS-only (`android:usesCleartextTraffic="false"`), block private/loopback LAN SSRF targets (including across HTTP redirects), cap response sizes at 2 MiB, and can be disabled globally via **Offline Privacy Mode** in Settings.
- **URL & Intent Guardrails:** External URLs block `file://`, `content://`, `intent://`, and `javascript:` schemes, and extension intents are restricted to an explicit safe allowlist.
- **Hardware-Backed Encryption:** API tokens and private extension data (clipboard history, notes, contacts, expenses, snippets) are encrypted at rest using Android Keystore **AES-256-GCM** (`android:allowBackup="false"`).
- **Screen & Clipboard Protection:** Settings and Clipboard History automatically set `FLAG_SECURE`, sensitive files (`.env`, `.pem`, `.key`, `.jks`, `id_rsa`) skip inline preview by default, Android 13+ sensitive clipboard entries are ignored, and `.palette.json` backups exclude API keys and clipboard history.
- **Minimal Optional Accessibility Service:** Used exclusively for optional zero-prompt Eyedropper/Ruler single-frame screenshots with `canRetrieveWindowContent="false"`, `canPerformGestures="false"`, `canTakeScreenshot="true"`, and zero background event listeners.
