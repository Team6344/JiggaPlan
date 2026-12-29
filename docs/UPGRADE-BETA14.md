# Lab Beta 14 upgrade

Beta 14 is the final feature iteration before the Beta 15 release candidate.
Sync all devices and resolve or export pending/conflicted edits. Stop the old
Hub and make a full stopped-appdata backup using the [local recovery guide](LOCAL-SECURITY.md).
Update only the image tag to `ghcr.io/team6344/jiggaplan:0.0.1-beta.14`, keeping
the existing `/data` mount, port, time zone and credentials. Start Hub first;
then install the matching same-signature Lab APK over Beta 13. There is no
reason to clear data, reset records, or uninstall the tablet app.

New file workflow uses the existing Admin per-file/total quotas and dedicated
persistent `/data/attachments` within your appdata mapping. No cloud storage or
automatic file sync to tablets; access attachment bytes only on explicit user
request and retain the full stopped appdata backup. Portable JSON is not a
backup of actual files.

Season templates and bulk edits are Coach/Admin planning tools; students retain
the same straightforward scoped board. Existing seasons stay intact.
Coach and Student credentials can be 8–128 characters, Admin remains 12–128.
Existing passwords are unchanged; promoting an account to Admin requires a fresh
Admin-strength password. See [password policy](PASSWORD-POLICY.md).
Google Calendar and the school's purchasing/requisition systems remain separate.

Do not use real student data until the school approves deployment and the team
verifies physical tablet behavior, trusted local TLS, backups and permissions.
