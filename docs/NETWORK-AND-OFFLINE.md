# Home-LAN network and offline behavior

## Scope and safe defaults

JiggaPlan 1.0.0 is for non-sensitive planning on an authorized private LAN. Start
with fictional practice records; the stable release is **not audited or certified
for school use**. The container listens on port 8787 and is published to
127.0.0.1 by default. Change JIGGAPLAN_BIND to a private host LAN interface for
testing with another device. Never port-forward it or publish it directly.
HTTP is unencrypted; don't send actual student data, passwords used elsewhere,
sponsor contacts or confidential engineering material. Restrict access to your
authorized home network.

The Hub accepts local/private IPv4 and localhost Host headers by default;
set comma-separated JIGGAPLAN_ALLOWED_HOSTS for your own trusted reverse-proxy
hostnames. The browser uses same-origin API. Native APK uses an app-local origin,
with CORS allowed only for that app origin and same-host web requests. Every API
operation still requires a valid local bearer session. CORS is not authentication.

For durable browser offline shell access from iPhone Safari on the LAN, use
**trusted HTTPS**, not an untrusted certificate warning or certificate-validation
bypass. Place an existing authorized TLS reverse proxy on the home LAN in front
of the Hub, add the TLS hostname to JIGGAPLAN_ALLOWED_HOSTS, keep the direct
HTTP port private, forward the original Host header, and install/trust your
local CA on each authorized device if using a private CA. A home-only hostname
such as jiggaplan.home.arpa is an example, not an automatic DNS configuration.
Do not disable TLS verification. HTTPS on a personally managed test hostname
requires your own certificate/trust configuration; Compose does not silently
install certificates or create a proxy.

## Browser and Android

- Browser sign in to the same Hub origin. On a secure context the service
  worker caches only the public bundled app shell (no API data or tokens).
  Wait for one successful load/sync before going offline. Safari can evict
  storage; do not rely on its cache as a backup. On HTTP LAN a currently loaded
  page may continue offline, but offline reload/installation is not guaranteed.
  Actual iPhone/Safari testing remains outstanding.
- Android APK bundles web assets; after initial Hub sign-in/sync it can reopen
  cached data without a network connection. Private HTTP LAN addresses are
  accepted for this home-only test; HTTPS uses normal Android certificate
  validation. No notification/background transport, Bluetooth or Google Apps.
- Foreground sync attempts on saved edits, reconnect, every 15 seconds in planning views (not Settings/Planning) and
  manual Sync now. Connection failures retain edits locally. Ordinary operations permit one unresolved pending action per record; ordered checklist edits may queue together. Sync or review before making a dependent action. Other records remain independently editable.
- Each operation has an immutable ID, current Hub epoch and base revision.
  Hub serializes changes in SQLite with full synchronous durability, records
  the result for duplicate IDs, and returns authoritative revision. Local cache,
  queue and acknowledgment update together in one localStorage value. If a
  response is lost, unchanged operation ID retries safely. Pull gets revisions
  since cursor; first load/new epoch gets full snapshot. Local queued changes
  are not green; an approved record whose dependency changes is stale.
- Restore replaces test data on Hub and creates a new epoch. Each device must
  pull anew; old queued operations become explicit conflicts. Portable test-data restores return prior approvals to submitted for fresh review, while full staged appdata recovery preserves the snapshot's approval history but revokes sessions and changes the epoch. A local review-copy export
  is for human recovery, not automatic import or trusted evidence.
- Actual attachments, bulk edits and template creation require connection. Alerts/read status synchronize per account; offline read acknowledgements queue for reconnect. File contents are never automatically cached; if a transfer fails, inspect the current task before retrying.
- Use one active JiggaPlan tab/window per account per browser profile. Multiple simultaneous same-account tabs share browser storage and are not coordinated; independent physical clients are supported.
- Sign out on shared test devices. Cached records/queue are retained for that
  account's later login; browser/Android local storage is **not encrypted by
  JiggaPlan**. Offline cached access is not fresh authentication. A browser
  with local/physical access can inspect its data. Do not use sensitive data.
- If a session expires or is disabled, reconnect/sign in again; unsent edits
  are retained under the original account. No silent merge. The application
  does not authenticate people, provide audit-grade signatures or protect
  against a person with device/admin access; those are future deployment concerns.
