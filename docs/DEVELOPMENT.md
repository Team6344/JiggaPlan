# Build and verification

JiggaPlan is GPL-3.0-only, with original JavaScript and Node built-in SQLite.
The same static UI assets are served by Hub and bundled in a native WebView.
No npm runtime dependency, package account or external CDN. Node 22.13+;
Node 24 is the Compose image and local test runtime.

## Hub

```sh
npm run check
npm test
JIGGAPLAN_ADMIN_PASSWORD='choose-a-unique-fictional-test-password' JIGGAPLAN_DEMO=1 npm start
```

Use a private environment variable or .env; do not copy the example password
into actual setup. Native test fixtures use fictional passwords only.
The SQLite database is created under data/ by default; ignored in Git.
Server auth uses scrypt salt/hash and time-limited random bearer sessions,
with simple login throttling. Account setup is admin-only; workspace lead
authorization and revision/gate checks are verified for each operation.
Portable planning exports omit passwords, tokens, account configuration and uploaded attachment bytes; portable restore returns approvals for review. Full stopped-volume backup preserves account hashes/configuration and validates files; staged recovery rotates epoch and revokes sessions.

## Actual browser integration

Install Playwright separately for tests (not part of the deployed Hub):
```sh
npm install --no-save --package-lock=false playwright@1.56.1
npx playwright install chromium
node --experimental-sqlite tests/browser.mjs
```

This starts an isolated loopback Hub with fictional records, exercises desktop,
mobile Admin, tablet offline session/reload, conflicting revisions, role
authorization and engineering approval constraints. Chromium mobile viewport
does not prove iPhone Safari or real Android hardware behavior.

## Android

SDK 36 and build tools 36.0.0, JDK 17+ or ECJ Java compiler are needed.
Keep signing key/password outside the repo. No private key in the APK or
source. Build with privately configured environment:

```sh
export ANDROID_JAR=/path/to/android-36/android.jar
export BUILD_TOOLS=/path/to/build-tools/36.0.0
export PLAN_KEYSTORE=/private/path/to/JiggaPlan-signing-backup.p12
# Set PLAN_KEYSTORE_PASS privately; never commit or print it.
bash android/build.sh
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs android/output/JiggaPlan-1.0.0.apk
```

The build enforces matching version/package metadata. Stable package
`org.team6344.jiggaplan`, minSdk28 (Android 9), is separate from Lab
`org.team6344.jiggaplan.lab`. Confirm version code and version name from the manifest and packaged APK before publishing. The same signing
certificate is needed for in-place updates. Preserve encrypted key backup
and password separately, test restoration; do not include them in source ZIP,
GitHub or public release. Native export and explicit file save use Android's system document
picker; no broad storage permission. Actual picker/save hardware behavior must be verified. SSL certificate errors are not bypassed.

## Release regression coverage

Run the current Node test suite and actual browser checks for scoped tasks, alerts,
attachments, season templates, bulk tasks, password policy and startup. Historical
fixture tests require their matching source archives. Chromium native-origin
modeling verifies bundled assets and bridge interactions, not actual device
picker behavior or Android TLS trust. See package scripts and tests for exact
fixtures; document skips and limitations along with the specific CI run.

## Release discipline

Run checks, tests, browser integration, Android package/signature and
checksum verification; keep matching source/archive. Validate real hardware,
Docker persistence, HTTPS and actual competition/school requirements before
any deployment decision. No remote installation into school systems. The [release checklist](RELEASE-READINESS.md) records the distinction between software release acceptance and physical device/school deployment verification. Keep Lab and stable source, package and release history separate.

## Beta 1 disk upgrade regression

For exact migration test, unpack the v0.0.1-beta.1 source archive into a separate directory, then use `BETA1_SOURCE=/absolute/path/to/beta1 npm test`. This instantiates and populates the actual old Store, reopens the same disk with Beta 2 and checks account, revision, audit, approval, retry and pending-operation preservation.

For Beta 3 run `BETA2_SOURCE=/absolute/path/beta2 npm test` to validate actual
Beta 2 storage, accounts, prior revisions, explicit reset and stale operations.
Browser test exercises the reset backup download, role previews, timeline,
student checklist and offline conflict. Android source is intentionally
unchanged from Beta 2, so the Android build guard refuses Beta 3.
