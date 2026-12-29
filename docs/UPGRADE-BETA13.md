# Lab Beta 13 upgrade

Sync all devices and resolve or export queued/conflicted edits. Stop the old
Hub and make a full appdata backup as documented in [local recovery](LOCAL-SECURITY.md).
Update only the container repository tag to
`ghcr.io/team6344/jiggaplan:0.0.1-beta.13`. Preserve the existing /data mount,
port and credentials. Do not reset sample data. Existing records and accounts
are retained. Start Hub first, then install the same-signer Android Beta 13
APK over the existing Lab APK. Do not uninstall or clear data.

The Hub is the notification source of truth, keeping same-account browser
and Android notifications aligned after sync. Initial upgrade establishes a
baseline (no flood of past events); new alerts and read status are shared.
Offline UI is last-confirmed and resynchronizes on return. The Android asset
regression test also carries forward the Beta 12.1 startup correction.

For storage, keep the existing /data bind mount (on Unraid,
`/mnt/user/appdata/jiggaplan`). A dedicated local data directory, not the
container writable layer, is essential for attachments and backups. Review
quotas in Admin Settings → Attachment storage. Binary uploads are still disabled;
existing typed references remain text. See [Attachment storage](ATTACHMENT-STORAGE.md).
For consistent deadline dates set the optional `JIGGAPLAN_TIME_ZONE` environment
variable to your local IANA zone (e.g. America/Detroit); see [Hub alerts](HUB-ALERTS.md). No changes to other containers or their files.
