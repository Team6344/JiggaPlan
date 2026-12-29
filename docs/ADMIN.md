# Admin guide — manage the Hub and group accounts

Admin can configure accounts, scopes, all planning, attachment limits, audit
and data recovery. Give Admin authority only to authorized operators. Coaches
should use their own Coach accounts, and workgroups should use Student accounts.

## Roles and permissions

| Feature | Admin | Coach | Student |
| --- | --- | --- | --- |
| Board, My Work, Timeline, Flow | All planning | All planning | Assigned workspaces |
| Create/edit tasks | All work | All work | Assigned workspaces |
| Formal review / approve / return | Yes | Yes | No |
| Season, workspace, project administration | Yes | Yes | No |
| Season templates, bulk edits | Yes | Yes | No |
| Task attachment upload/download | Authorized tasks | Authorized tasks | Tasks in assigned scope |
| Account creation, workspace scopes, preview, audit | Yes | No | No |
| Storage quota and test data backup/restore | Yes | No | No |

The synchronized planning record graph is intentionally **team-shared**, including
cross-workspace prerequisite context. Student view filters are not encryption,
privacy isolation or confidentiality partitions; server enforces edit authority
and scoped attachment access. Do not use the Hub for confidential or individual
student data. A Coach's formal review is a revision-checked action, not a certified
signature or school safety credential.

## Provision a team

1. In **Settings → Configure season, subteams and projects**, define the active
   season, workspaces and projects.
2. Open **Local accounts → + New account**. Choose **Standard account template**
   or custom. Use a fictional/local alias that is not a student's real name.
3. Choose **Account type**: Admin, Coach, or Student. For Student, check all
   permitted workspaces or choose an optional reusable preset. Use separate
   group aliases (e.g. mechanical-student, electrical-student, cad-student).
4. Give each account a unique password. Coach/Student use 8–128 characters;
   Admin uses 12–128 characters. **Generate unique password** is available.
   Store credentials in an approved private password manager; do not write
   credentials in task descriptions, screenshots, repository or issue reports.
5. Create **Custom views → + New view** when multiple students need a combined
   workspace scope (e.g. Technical lead or Business lead). Name it and check its
   workspaces. Changing a view changes all assigned accounts: check the impact.
6. Use **Preview student view** beside the sync controls to inspect a workspace,
   named view or multi-workspace account. It is read-only; **Return to Admin**
   restores the Admin view. Test real scope with a separate Student login.
7. Sign into each authorized group tablet. One account can be used by a
   workgroup across devices; audit and read status are common to the group.

Hub initialization only creates the designated first Admin, not group accounts.
The `coach` alias on older installations may have Admin authority; it is the
role, not the alias, which determines privileges. Existing passwords are
preserved on upgrade. Promotion to Admin requires a new Admin-length password
and revokes that account's old sessions. See [password policy](PASSWORD-POLICY.md).

### Account administration

- **Edit account:** change role/workspace scope when appropriate. Recheck tasks
  assigned to disabled/changed accounts; invalid assignments need review.
- **Reset password:** a separate workflow for a non-Admin account, which revokes
  its sessions. The operator can recover an existing active Admin offline using
  the [host-only procedure](LOCAL-SECURITY.md).
- **Disable:** prevent access and revoke sessions for an inactive account.
  No account is silently promoted and no live task data is deleted.
- **User Audit:** filter by account alias, refresh, use **Load more** for older
  events. Audit identifies the acting local account or shared group, not each
  student. It is not an attendance or qualification system.

## Files and storage

Open **Settings → Attachment storage** to see used bytes, remaining capacity,
file count, quota and free-space reserve. Default limits are 10 MiB per file
and 1 GiB total; configurable by Admin (1–100 MiB/file, at most 16 GiB total).
Actual files live in the persistent `/data/attachments` directory on the Hub,
not Docker's writable layer. Supported test formats are PDF, JPEG/PNG and UTF-8
TXT, up to 12 files per task. Attachments are online-only, downloaded on demand
and checked for scope, revision, epoch and size. Do not store real personal or
confidential files. Format checks are not malware scanning. See
[attachment storage](ATTACHMENT-STORAGE.md).

## Backup and recovery

**Settings → Backup and restore → Export Hub JSON** is a portable planning
exchange/review copy. It does not contain account credentials, all configuration,
or actual files. A season template is a different planning-only export.
For disaster recovery use the [full stopped appdata procedure](LOCAL-SECURITY.md):
copy to separate restricted storage, verify checksum/integrity results and
practice staged restore with fictional data. Preserve queued local edits.

Never use **Replace demo with Beta 3 sample** or **Restore test dataset** as an
upgrade step. Both intentionally replace the planning dataset and change its
epoch, so stale queued work becomes conflict material. They are for explicit
fictional test reset/restore only. A restored dataset is not a proof of the
physical work; check approval status against actual evidence. No reset is
needed for ordinary upgrades, including the move from Lab to stable.

Before any school deployment, review the [release checklist](RELEASE-READINESS.md)
and [data limitations](LIMITATIONS.md) with school IT. Keep the Hub on an
authorized private network, apply trusted HTTPS, safeguard host/backups and
devices, and confirm the local data retention/access rules.
