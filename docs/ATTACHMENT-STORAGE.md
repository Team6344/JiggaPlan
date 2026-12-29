# Task attachments and storage — JiggaPlan 1.0.0

Task attachments now support explicit PDF drawings, JPEG/PNG photos and UTF-8 TXT documents. Typed evidence references remain lightweight text metadata; neither the Hub nor tablets open, copy or fetch external reference URLs. **Binary files are not automatically synchronized, previewed inline, or cached offline.** Use fictional test content only; do not upload sensitive or personal information.

## Task workflow

Open a synchronized task in Board/My Work, then **Task attachments**. Select one supported file (simple filename, up to 120 characters), press **Upload selected file**, and wait for the Hub to confirm and refresh the task. Reopen attachments to see the list. Download explicitly to the browser's chosen downloads destination or Android's system document save picker. The APK uses the existing Android document-open picker for upload and a separate, bounded document-write bridge for downloads; it never transfers the Hub token to the bridge. Physical Fire tablet document selection and saving still need confirmation.

Students may see or upload files only on tasks inside their assigned workspace; Coach and Admin may access all editable tasks. Other-workspace dependency context and Admin previews are excluded. Each upload/remove changes the task revision and audit trail, invalidating stale edits or dependent approvals. Return submitted/approved work before changing attachments. Downloads are permitted on approved work. An uploading account, Coach or Admin may remove a file on unreviewed work, with explicit confirmation. No deletion from archived tasks. A workspace move changes who can access task attachments. The separate scoped file list contains filenames and upload account/date; regular record sync and history contain no file bytes, paths, or filenames.

If offline, reconnect and sync before opening attachments. Failed/aborted transfers are not queued: reopen the task and check the file list before retrying, particularly after a lost acknowledgement. Uploaded files have opaque IDs; the Hub rejects stale epochs/revisions, wrong scope, revoked sessions, unsupported names/extensions, mismatched declared lengths, inappropriate file signatures or invalid UTF-8, and over-quota transfers. File signatures are basic format checks, not malware scanning. Only open trusted files with an approved document viewer. Downloads use binary attachments, not browser inline rendering.

## Where files live

The standard Unraid template already maps `/mnt/user/appdata/jiggaplan` to the container's `/data`. The Hub uses the dedicated `attachments/` directory next to SQLite (standard location: `/data/attachments`, corresponding to `/mnt/user/appdata/jiggaplan/attachments` on the host). The directory must be private mode 700 and writable by the existing non-root Hub UID/GID 1000:1000. No container writable-layer files and no additional mount required. Check sufficient storage space and avoid exposing private appdata via network file sharing.

## Admin settings

Open **Settings → Attachment storage**. Only active Admins may read usage or change limits; changes are audited.

- Maximum file size defaults to 10 MiB, adjustable 1–100 MiB.
- Total attachment quota defaults to 1024 MiB (1 GiB), adjustable to 16384 MiB; the Hub leaves a 64 MiB filesystem reserve.
- Actual bytes in the dedicated folder, reserved bytes, file count, remaining quota and available disk space are measured. All regular files count, including interrupted/orphan staging files. Lowering the quota does not delete files.
- Maximum 12 attached files per task, and 20,000 metadata entries per appdata installation. Incomplete transfers are never linked to a task and normal failures release reservations. One Hub process per appdata volume is required.

Quota covers attachment bytes, not SQLite, logs, backups or other containers. Keep normal host free-space monitoring and retention policies.

## Backup, restore and retention

The stopped-volume recovery procedure in [Local security and recovery](LOCAL-SECURITY.md) copies all appdata, including `attachments/` and SQLite attachment metadata. Full backup and staged restore verify each current-epoch file's length and SHA-256. Staged restore rotates the epoch, rebinds current attachments to the new epoch and revokes old sessions, so stale devices cannot write. The **portable JSON export excludes file metadata and bytes** and does not reattach existing files after a dataset reset/portable restore; old-epoch files remain inaccessible and continue counting toward quota. Season templates omit attachments and evidence.

Never merge attachment directories. Removing a file through the task UI unlinks its metadata first, then removes the corresponding binary. If deletion fails (or after a crash, archived task, or portable restore), Admin usage still includes retained private bytes. Do not manually delete files while Hub is running. For cleanup, stop the Hub, make a verified full backup on separate private storage and ask the host operator to inspect SQLite attachment metadata (table `task_attachments`, current epoch from `meta`) and the dedicated directory. Preserve every current-epoch referenced `.bin`; retain the backup and only remove confirmed abandoned `.part` or inaccessible old-epoch/orphan files with explicit operator review. There is no automatic garbage collection.

No real student or customer data, physical tablet filesystem or live Unraid device was used for tests. Synthetic browser and modeled Android-origin transfers passed; the real Android picker and document provider must be checked on-device before production use.
