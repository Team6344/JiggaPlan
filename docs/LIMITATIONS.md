# Data model and deployment boundaries — 1.0.0

This is the stable 1.0.0 software release, not a school-approved production
deployment or security certification. Start with fictional practice records; use
only approved non-sensitive planning information after deployment review. No actual student names, attendance,
qualification, disciplinary records, sponsor contacts, sensitive personal data
or confidential engineering material. No paid/cloud runtime dependency,
telemetry or AI.

- **Team-shared planning metadata:** the Hub synchronizes the team planning
  graph to authenticated devices, including cross-workspace prerequisite
  context. Workspace scopes restrict edits and attachment contents; filters and
  role presentation are not confidentiality partitions for record metadata.
  A device with local access can inspect its cache. Do not use this as a
  private student/HR information system.
- Single SQLite Hub; one process per appdata volume. Foreground periodic/manual
  sync, no mesh, background push or guaranteed delivery. Alerts/read status are
  Hub-managed per account (group accounts share read status). Date-only alerts
  are evaluated at sync or authoritative changes, not by background cloud
  push. New scopes/epochs establish a baseline rather than alerting on old work.
- One active JiggaPlan tab/window per account/browser profile is supported.
  Same-account tabs in one browser profile share local storage and are not
  coordinated. Separate physical devices have independent client queues.
- The Hub validates role/edit/prerequisite revision and attachment scope.
  Formal approval is a local account action, not an audit-grade signature or
  a school safety/qualification record. Confirm physical work and evidence.
  Shared group accounts identify the group, not the particular student.
- Task attachments are explicit online transfers under configured quotas. They
  are not automatically cached, replicated or viewed inline. Typed evidence
  references remain metadata; no automatic URL fetch or navigation. Format
  checks are not malware scanning. Physical document picker/save behavior still
  needs on-device acceptance.
- Credentials use salted scrypt and local bearer sessions; browsers/tablets
  retain local records/queues/session data. No audited encryption at rest,
  MFA, SSO, individual-tracking workflow or certified retention controls.
  Admin can reset non-Admin passwords; host-only recovery handles an existing
  active Admin. Protect every device, host, Docker access and backup.
- Use trusted HTTPS on a private authorized LAN, never expose the Hub over the
  Internet. Direct HTTP is fictional home testing only. Physical Android/iPhone
  trust, browser storage eviction, endurance and school IT approval are pending
  release/operational checks; do not bypass certificate validation.
- Portable JSON restores return approvals to submitted and re-check personal
  aliases. They do not include actual attachment files or full account
  credentials/configuration. Full stopped-volume restore preserves the snapshot's
  accounts, records and audit, validates attachments and rotates the epoch with
  sessions revoked. Never swap live databases. Keep full backups restricted
  and encrypted; the helper does not encrypt them automatically.
- 2,000 planning records, 50,000 audit events, 30 checklist items per record,
  100 linked records, 12 typed evidence references and 12 files per task.
  Admin attachment limits are 10 MiB/file and 1 GiB total by default;
  browser cache uses device storage quotas. Export before capacity. Ordinary
  pending operations wait for acknowledgment, ordered checklist edits may queue
  together. No automatic conflict resolution.
- No inventory/budget/attendance/ranking, sponsor contact management, CAD editor,
  purchasing/requisition workflow, calendar integration, automatic resource
  scheduling or multi-Hub federation. Existing team calendar and school REQ
  processes remain authoritative.
- Team branding is not a grant of trademark rights. Lab app identity, data
  cache and release history are separate from the stable production app.

See [release readiness](RELEASE-READINESS.md), [security/recovery](LOCAL-SECURITY.md)
and [attachment storage](ATTACHMENT-STORAGE.md).
