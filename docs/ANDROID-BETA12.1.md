# Android Beta 12.1 startup correction

Use the existing **Beta 12 Hub** without any changes. Install the signed
0.0.1-beta.12.1 APK (versionCode 14) over Beta 12 (versionCode 13). Do not
uninstall or clear application data. The package and signing identity are
unchanged, as are the Hub API, local storage origin, and records.

Beta 12 introduced alerts.js, but the Android shell's explicit asset
allowlist did not include it, so the JavaScript module dependency failed
to load. Beta 12.1 allows the new module and all existing bundled icons,
displays initialization text if the module cannot start, and adds a
regression test requiring the native allowlist to match bundled files.

The APK-only hotfix does not add attachment uploads or quotas, and does
not require a Hub image update.
