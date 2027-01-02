# Offline and Recovery
Runtime 1.0.0 · 2027.1.0 documentation edition · [Manual](https://github.com/Team6344/JiggaPlan/blob/main/docs/training/OPERATIONS-MANUAL.md)
## Work offline without losing your edit

Connectivity border: orange = Hub unreachable; red = sync error/conflict/access issue. The status text and queued count matter, not just color.

Before leaving Wi-Fi/local network, sync and confirm the current plan. Android bundles the app shell. Browser needs trusted HTTPS and one successful load/sync for durable offline shell; LAN HTTP reload is not guaranteed. Safari may evict cache.

Offline ordinary edits save in the local queue. Work on independent tasks; one pending operation per record except ordered checklist edits, which can queue. Do not try to complete dependent work while prerequisite updates are unconfirmed.

Tap Sync now when back on the private network. Foreground sync attempts also occur on edits, reconnect and every 15 seconds in planning views (not Settings/Planning). No background sync guarantee.

Never clear app data, reinstall, discard cached work or switch Hub origin to fix sync. Export review copy with mentor if needed.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/17-offline-queued-edit.png)
## Reconnect and resolve a conflict

If two offline tablets edit the same record before reconnecting, the first valid revision accepted by the Hub becomes current. A stale operation becomes a conflict rather than silently overwriting the Hub.

1. Rejoin the correct network, tap Sync now. Red border and conflict count mean review is required.

2. Tap Review conflict. Compare Saved operation and Current Hub record with Coach: what was changed, what is already saved, and which work is still needed?

3. Only abandon the stale saved operation when you intentionally choose to do so: tap Discard stale operation. This opens the current Hub task. Do not discard if you have not captured useful details from the old edit.

4. If a change is still needed, manually edit the current task and resubmit against its current revision. If approvals were affected, inspect work and prerequisites again.

5. Sync and confirm 0 queued and 0 conflicts. Do not reset the dataset or make blind duplicate edits.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/40-conflict-compare-fields.png)
## Operator: how the Hub connects

One Hub on trusted private LAN contains SQLite and attachment files. All clients use the same address and their own account session. There is no Bluetooth, no cloud service and no tablet-to-tablet sync.

First start requires an online Hub. Each device stores local records, queued operations and a session; local storage is not encrypted by JiggaPlan. Browser storage is tied to origin, and Safari may evict it. Never rely on a tablet cache as a backup.

On secure browser contexts, the service worker caches only bundled public shell assets, not credentials or API data. Android bundles the shell. Use trusted HTTPS before school use. Direct HTTP is only fictional local testing.

Data and account roles must be reviewed with school IT. Do not expose the Hub directly to the internet; keep the direct HTTP port private.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/topology.png)
## Operator: backups and upgrades

Settings > Backup and restore > Export Hub JSON produces portable planning data only; no credentials, full configuration or file bytes. A season template is planning structure only. Export local queued edits (review copy) is human review material, not automatic import.

Full backup: sync all clients; stop actual Hub, verify stopped and no second process uses volume. Back up entire dedicated appdata with SQLite sidecars and attachments to separate restricted encrypted storage. Use exact version maintenance helper: backup SOURCE NEW_DESTINATION --stopped (source read-only). Validate integrity and stored attachment checks.

Restore only into a new staging directory using prepare-restore BACKUP NEW_STAGE --stopped, preserve current appdata and backup. Helper rotates epoch, revokes sessions and rebinds verified attachments; stale queues conflict. Point stopped container at staged data only after success, test logins, scopes, records and files.

Full commands and trusted HTTPS example in docs/LOCAL-SECURITY.md (included in the documentation bundle). Never use Restore test dataset or Reset sample for ordinary upgrades; portable restore intentionally replaces fictional data and rechecks approvals. Keep same port, appdata, credentials and known signing identity.

## Operator: help when sync or login fails

Orange: verify intended Wi-Fi/private network, Hub URL, /health from authorized device and server running. No external internet needed for local Hub. Sync after reconnect.

Red: read status and conflict panel; compare saved operation with Hub record. If session expired/revoked, reconnect and sign in as original group; preserve local review copies. If access is denied after changed scope, Admin checks role and workspace selection, not another group's password.

Blank APK screen: verify stable app and current matching Hub version, then restart app/device; never clear cached work or uninstall without confirmed backup. Browser working does not prove Android hardware.

If no file appears after upload, inspect Task attachments and connection/quota; do not upload repeatedly. If files disappear after portable restore, it excludes file mapping and content.

If a task remains Waiting after a group finishes, sync both groups, check prerequisite’s current revision and whether review is needed. If uncertain, mentor handles conflict instead of resetting.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/35-conflict-discard.png)
## Acceptance checklist: prove a student can use it

Admin/Coach prepares a fresh fictional Hub; verify approved network, trusted HTTPS, persistent data, matching client version, group accounts and role permissions.

Hand the student this document and a workgroup device without verbal directions. Student must log in, filter Board, explain lanes, find task, start/check/complete and explain which task is now ready. Coach must review/return and approve real sample evidence; student resubmits.

Test another Student device, Coach device, Android tablet portrait and landscape, iPhone Safari and trusted HTTPS offline reload. Perform a disconnection and concurrent conflict, explicit file transfer, cold restart, full backup and staged recovery drill. Verify nobody enters personal data.

Record Pass/Fail/Blocked and evidence; do not call physical hardware or school deployment verified because a browser test passed. Keep the published 1.0.0 release unchanged while reviewing these documentation drafts.
