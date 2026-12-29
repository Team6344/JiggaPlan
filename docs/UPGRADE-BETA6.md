# Beta 6: stable sync display

1. Sync clients and resolve conflicts. Export Hub JSON, stop the existing
   Unraid container and back up its full private appdata folder. Change only
   Repository to `ghcr.io/team6344/jiggaplan:0.0.1-beta.6`, preserve port,
   password and /data path. Start and refresh browsers.
2. On Android install the independently packaged matching Beta 6 APK in
   place (same signing certificate and package). Do not uninstall or reset.
   The web source variant intentionally retains the old Android manifest;
   the Android build changes manifest version only and bundles these same
   verified web assets.
3. **No reset.** Records, accounts, groups, audit and prior history stay.
   The change is focused on UI synchronization.

## Verify the flicker fix
Select a student or read-only preview scope, choose a workspace and project,
and repeatedly sync. The board remains on the last complete confirmed
snapshot; the small Sync status changes without rebuilding an unchanged
board. Slow/partial delta pages and ACKs remain durable but publish as one
display update. An explicit filter never silently falls back to All; if the
selection is no longer available, the board stays empty until you choose
another. A newly revoked account scope immediately hides unauthorized cards.
Offline and queued states remain visibly uncertain, not falsely green.

The previous Beta 5 bug is reproduced in an actual browser by a controlled
two-page delta where selected project tasks briefly move elsewhere. The
regression checks DOM mutations and animation frames, no-op board identity,
role/preview scoping, revocation and network failure/recovery. Physical
Android and Unraid acceptance still require owner testing.

Home-lab fictional data only; no deployment to the user's server was done.
