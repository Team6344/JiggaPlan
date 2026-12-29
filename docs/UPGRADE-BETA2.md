# Upgrade the home Lab from Beta 1 to Beta 2 on Unraid

Use fictional home test data only. Existing SQLite database, local accounts, audit events and approved revisions stay in the same volume. New optional JSON scheduling fields do not reset older records; legacy task priority is retained in data/history but not displayed as priority for committed tasks. Missing resource availability defaults to available; use the explicit field to mark constraints. Prior approvals retain their existing dependency basis. New ordinary task completions are recorded as an authoritative completed/approved state with operation action `complete`, not a mentor sign-off.

1. On each client, **Sync now** and resolve queues/conflicts before the upgrade. Export local review copies for any unresolved work; don't abandon it. On Admin, export the Hub JSON. This export does not include accounts or sessions.
2. Stop the Beta 1 container. Back up your dedicated appdata directory (including SQLite and any WAL/SHM files) before changing the image. With the server stopped, copy the directory to a private, separate backup location; don't copy over the live database or include it in a public archive. Keep label/date with backup.
3. In Unraid Docker tab, Edit existing JiggaPlan container; replace only the Repository tag `0.0.1-beta.1` with `0.0.1-beta.2` (after verified image publication). Keep the existing bridge port, `/data` path, password and other variables unchanged; Apply and start. Open the same private IP and port. Verify Login, Task board and previously approved records. Do **not** use a new volume or reset test data.
4. Upgrade the signed Android APK **in place** (same package and certificate, version code 2); don't uninstall the previous APK. Refresh browser tabs on the upgraded Hub (trusted HTTPS required for previously cached service worker). For mixed version operation, Beta 1 old queued operations are still revision-checked, but old clients cannot show new in-progress state or scheduling accurately. Do not use old clients for new work.
5. Verify after syncing that prior records, accounts, operation history and pending work still exist. Native WebView physical and actual Unraid UI not tested here; real AMD64 Docker and migration are separately tested.

## Rollback

Stop Beta 2. Preserve a separate private copy of its data first (and export JSON if possible). Restore the **stopped Beta 1 database folder snapshot** to the original location and original permissions; switch image tag back to Beta 1 and start. Do not merely downgrade while reusing the modified Beta 2 database (new states/fields aren't understood). For APK rollback Android usually refuses lower-version installation; first export queued review copies and ensure all records synced before replacing/uninstalling, which clears native local cache. Never uninstall just to perform an ordinary upgrade.

## What changed

- Student Kanban with Waiting, Ready, In progress, Review and Done. Committed tasks are all expected to finish, optional ideas are separate. Requirement priorities remain strategic.
- Ordinary tasks: Start, check items directly, Complete. A task with formal mentor review enabled instead submits for review. Handoffs/gates/evidence retain formal review. Checklist actions are synced operations; a single pending operation per record is allowed; queued tasks never acquire an authoritative green state.
- Mentor/Admin Timeline: start, duration, due, milestone, single shared resource name and availability. Dependency overlap, planned deadline and resource overlap warn; availability is a manual indication, not a live inventory or capacity optimizer.
- Admin Preview Student View is read-only; switch back without signing out. Sign in as actual lead to test authorizations.
- Canonical Scout/Grid team launcher icon and matching browser install icons.

Security: keep the Hub on a trusted home LAN. HTTP is plaintext, and real student/sponsor records remain out of scope.
