# Attachment storage safeguards — Lab Beta 13

**No binary attachment upload/download is enabled in this beta.** Evidence remains lightweight drawing/document/photo reference metadata. The Hub does not open, copy or fetch references, and tablets do not cache or synchronize file contents. This release lays down storage policy before adding a scoped binary workflow.

## Where files would live

The standard Unraid template already maps `/mnt/user/appdata/jiggaplan` to the container's `/data`. The Hub measures and prepares the dedicated `attachments/` directory next to its SQLite database (standard location: `/data/attachments`, corresponding to `/mnt/user/appdata/jiggaplan/attachments` on the host). The directory must be private mode 700 and writable by the Hub's existing non-root UID/GID 1000:1000. The application does **not** put attachment files in Docker's writable container layer, nor keep them under `/app`. Compose's existing persistent `/data` mapping also covers this directory. No separate mount or change to the current Hub volume is required.

Double-check the existing `/data` binding in the Unraid Docker editor and confirm the share is on storage with sufficient free space; a virtual disk that contains the appdata itself is not made bigger by these limits. The application can't detect a host's entire storage topology, so verify the host mount. Avoid exposing private appdata via network file sharing.

## Admin settings

Open **Settings → Attachment storage**. Only active Admin accounts may read usage or change the limits, and every change is recorded in the local configuration audit.

- **Maximum file size:** default 10 MiB; adjustable 1–100 MiB.
- **Total attachment quota:** default 1024 MiB (1 GiB); adjustable up to 16384 MiB, never smaller than the file limit.
- Actual bytes already stored and reserved, file count, remaining capacity, and available underlying filesystem space are shown. The admission guard leaves a 64 MiB filesystem reserve and rejects a declared size over the file quota, any reservation exceeding the total, or insufficient free disk space.
- Quota calculations include all regular files in the dedicated directory, even abandoned staging files. If directory access is unsafe or unavailable, the guard refuses new admissions. Lowering a quota never automatically deletes files; the Hub rejects a total below the stored/reserved bytes and a per-file limit smaller than a pending reservation.

The admission and staged-write primitive is internal and not connected to an upload endpoint. It checks exact length as it reads, uses private staging files and opaque generated names, releases reservations after success/failure, and never publishes incomplete files. Reserved size is checked before streaming, with a conservative calculation that includes partially written bytes. The single-Hub-volume ownership assumption remains mandatory. Do not manually put real student data in the attachment directory.

Quotas cover local **attachment bytes**, not the rest of appdata (SQLite, logs, history, backups, etc.), and cannot protect the Docker virtual disk from other containers or failing host storage. Keep normal host free-space monitoring, backup, and retention policies. The configuration and usage panel is available even though file transfer is disabled.

## Backup and restore

The existing stopped-volume recovery procedure in [Local security and recovery](LOCAL-SECURITY.md) copies the entire dedicated appdata directory, including `attachments/` and the quota settings in SQLite. The portable JSON export carries planning records, not file contents or host configuration; it is not a full backup. Do not delete existing files or merge directories during recovery. Keep stopped-volume backups on separate, private and encrypted host storage and verify free space independently. A stopped-volume restore preserves attachment bytes and limits, rechecks database integrity, and revokes stale sessions/epochs as before. It does not turn on any upload or file serving endpoint.

No live Unraid device or physical tablet filesystem was touched by automated tests. All test file content was synthetic.
