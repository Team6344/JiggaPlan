# Admin and Setup
Runtime 1.0.0 · 2027.1.0 documentation edition · [Manual](https://github.com/Team6344/JiggaPlan/blob/main/docs/training/OPERATIONS-MANUAL.md)
## Admin: decide which accounts are needed

One separate Admin for authorized operators; separate Coach account for formal planning and review; one Student group account per workgroup tablet (or group sharing several devices).

Example group aliases: cad-student, mechanical-student, electrical-student, programming-student, strategy-student, business-student, fundraising-student, marketing-student. Technical Lead and Business Lead are Student accounts with several workspaces; not a fourth role.

Coach/Student unique password 8–128 characters; Admin 12–128. No character-class requirement. Never reuse other service passwords or publish them.

Audit identifies local group alias, not a particular student. Group accounts are for shared planning, not attendance or tracking.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/14-admin-accounts.png)
## Admin: add a group account

1. Settings > Local accounts > + New account. Choose Standard account template, or Custom account. Templates prefill alias/role/workspace checkboxes; no account exists until creation.

2. Set Local account alias, Account type Student, check only authorized workspaces. Optional view preset can apply a saved named view. Choose a unique password; Generate unique password available. Record privately.

3. Tap Create local account. Confirm in account list. Repeat for each group; separate Coach role for mentor. Choose a new Admin password if promoting an existing account.

4. Test another browser/device with the group login. Keep actual student accounts fictional until school-approved deployment. Admin preview alone is insufficient.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/20-new-student-account.png)
## Admin: reusable views and permission checks

Settings > Custom views > + New view; choose a descriptive name and check intended workspaces, then save. Apply the named view in a Student account's Optional view preset. Editing a view changes every assigned account: check impact first.

Preview student view near sync controls helps inspect workspace or account. Return to Admin restores full view. Actual Student login is required to test edit permission. Cross-workspace dependency context is read-only, not confidential.

Edit account or disable when a group changes. Non-Admin Reset password revokes sessions; old saved work remains. Do not delete data to fix access. After new accounts/scopes sync, verify workgroup can see and edit only intended tasks.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/15-admin-role-scope.png)
## Admin: audit and quota

Settings > User Audit; expand, select Filter by user and Refresh audit. Load more older events. The log shows account actions and permission/config changes; it does not identify the individual using a shared login.

Settings > Attachment storage: inspect used/remaining space, file count and disk reserve. Default 10 MiB per file, 1024 MiB total; configurable 1–100 MiB/file, up to 16,384 MiB total. Minimum free reserve is 64 MiB. 12 files/task, 20,000 metadata entries per installation. Lowering quota never deletes files.

The attachment directory lives under /data/attachments. The quota excludes database, logs, backups and other containers. Monitor host free space; keep files in persistent appdata rather than Docker vdisk.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/16-admin-attachment-storage.png)
## Operator: how the Hub connects

One Hub on trusted private LAN contains SQLite and attachment files. All clients use the same address and their own account session. There is no Bluetooth, no cloud service and no tablet-to-tablet sync.

First start requires an online Hub. Each device stores local records, queued operations and a session; local storage is not encrypted by JiggaPlan. Browser storage is tied to origin, and Safari may evict it. Never rely on a tablet cache as a backup.

On secure browser contexts, the service worker caches only bundled public shell assets, not credentials or API data. Android bundles the shell. Use trusted HTTPS before school use. Direct HTTP is only fictional local testing.

Data and account roles must be reviewed with school IT. Do not expose the Hub directly to the internet; keep the direct HTTP port private.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/topology.png)
## Operator: fresh Unraid install

For a NEW EMPTY installation only. Existing Hub: first sync every client and verify full stopped appdata backup; do not recreate empty data.

1. Unraid terminal: mkdir -p /mnt/user/appdata/jiggaplan ; chown 1000:1000 /mnt/user/appdata/jiggaplan ; chmod 700 /mnt/user/appdata/jiggaplan. Only this dedicated directory, not the appdata share.

2. Docker > Add Container: Name JiggaPlan; Repository ghcr.io/team6344/jiggaplan:1.0.0; Bridge; Privileged off. Port TCP container 8787; host 8787 or unused port. RW path /data -> /mnt/user/appdata/jiggaplan.

3. Variable JIGGAPLAN_ADMIN_PASSWORD unique 12–128 characters; JIGGAPLAN_DEMO=1 for fictional practice (0 empty); optional JIGGAPLAN_TIME_ZONE=America/Detroit and JIGGAPLAN_ALLOWED_HOSTS trusted hostnames without scheme/port.

4. Apply, check logs and /health; for fictional test open http://YOUR-PRIVATE-IP:8787/. Sign in admin with initial password. Existing upgraded alias may be coach with Admin role; preserve credentials.

5. If database cannot open, confirm correct persistent folder, owner UID/GID 1000:1000, mode and mount; do not grant broad permissions. Exact XML in original source unraid/JiggaPlan-1.0.0.xml.

## Operator: Docker Compose and trusted browser

From exact stable tag v1.0.0 source, copy .env.example to private .env, set initial unique Admin password. Set JIGGAPLAN_DEMO=1 only on fresh fictional setup. docker compose up -d --build ; docker compose ps.

Default bind is 127.0.0.1:8787, volume plan-data:/data. Check http://127.0.0.1:8787/health. To test on another device use only authorized private LAN access. Use approved trusted HTTPS reverse proxy before school deployment; preserve Host header and set JIGGAPLAN_ALLOWED_HOSTS. Do not bypass certificate validation.

For iPhone, open actual trusted Hub URL in Safari; successful sign in and sync. HTTP LAN can support currently loaded page, not guaranteed offline reload. Physical Safari remains a gate. Android also requires normal certificate trust.

Stable APK: verify exact official file/checksum; if using authorized developer tools, adb install -r JiggaPlan-1.0.0.apk. Stable package org.team6344.jiggaplan is separate from Lab package. Do not uninstall or clear queued edits to fix signing.

## Operator: backups and upgrades

Settings > Backup and restore > Export Hub JSON produces portable planning data only; no credentials, full configuration or file bytes. A season template is planning structure only. Export local queued edits (review copy) is human review material, not automatic import.

Full backup: sync all clients; stop actual Hub, verify stopped and no second process uses volume. Back up entire dedicated appdata with SQLite sidecars and attachments to separate restricted encrypted storage. Use exact version maintenance helper: backup SOURCE NEW_DESTINATION --stopped (source read-only). Validate integrity and stored attachment checks.

Restore only into a new staging directory using prepare-restore BACKUP NEW_STAGE --stopped, preserve current appdata and backup. Helper rotates epoch, revokes sessions and rebinds verified attachments; stale queues conflict. Point stopped container at staged data only after success, test logins, scopes, records and files.

Full commands and trusted HTTPS example in docs/LOCAL-SECURITY.md (included in the documentation bundle). Never use Restore test dataset or Reset sample for ordinary upgrades; portable restore intentionally replaces fictional data and rechecks approvals. Keep same port, appdata, credentials and known signing identity.
