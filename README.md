# ⚡ JiggaPlan — Lab Beta 14

**Yale Jiggawattz · FIRST Robotics Competition Team 6344**

A local-first planning experiment. Beta 14 keeps the simpler everyday workflow
to four views: **Board**, **My Work**, **Timeline** and **Flow**. It is a home test with fictional data,
not a school or competition production system.

## Start here

- **Shared alerts:** the local Hub records assignments, newly cleared prerequisites, approaching deadlines and overdue tasks. The same account receives the same notifications and read status on every synchronized device. An upgrade or scope/epoch change establishes a baseline; offline acknowledgements are queued. See [Hub alerts](docs/HUB-ALERTS.md).
- **Task attachments:** explicit scoped PDF drawings, JPEG/PNG photos and TXT files; configurable 10 MiB/file and 1 GiB total defaults and usage/free-space checks. Actual bytes stay under private persistent `/data/attachments` and download on demand. Full stopped-volume backup is required for files. See [attachment storage](docs/ATTACHMENT-STORAGE.md).
- **Season templates:** export a reusable planning-only season with date offsets, preview a new kickoff or first competition date, create a separate season with fresh IDs and no copied approvals/evidence. [Guide](docs/SEASON-TEMPLATES.md).
- **Bulk task edits:** Coach/Admin can multi-select visible unfinished tasks, preview changes to dates, project or assignment, and commit atomically with revision validation. [Guide](docs/BULK-TASKS.md).
- **LAB icon:** the Android test build has an orange LAB band on the launcher and a distinct JiggaPlan Lab label; no change to the package or signing identity.
- **Evidence references:** add drawing/document/photo/other labels, references and revision to active work. References are text metadata; copy/select to open in your authorized document tool. No automatic retrieval of references, claims of physical proof, or automatic navigation. Actual uploaded files are a separate task attachment workflow. Existing text evidence remains; review is revision checked.
- **Operational readiness:** Admin can reset active non-admin account passwords (all sessions revoked); host-only offline Admin recovery and full stopped-volume backups including account credentials (hashed), audit and permissions are documented in [local security & recovery](docs/LOCAL-SECURITY.md). This is still a home Lab candidate; secure school deployment requires physical testing and IT approval. Use trusted HTTPS on a private LAN; never expose the Hub publicly.


- **Local account passwords:** minimum 8 characters for Coach/Student, 12 for Admin; no mandatory character classes. Existing credentials unchanged; promotion to Admin requires a new Admin-strength password and revokes sessions. [Policy](docs/PASSWORD-POLICY.md).

- Three account types: Admin (accounts/permissions/system and emergency all work), Coach (all planning and formal review), Student (checked workspaces). Admin Settings supports standard group templates and individual credentials; no accounts provisioned automatically. New installations initialize **admin** with your configured password; existing aliases (including legacy coach-as-Admin) and credentials unchanged. Shared student group accounts identify the group in audit, not individual participation. New tasks default Workspace Team; select Unassigned explicitly if needed. Existing records and owners are untouched. Upgrade Hub first.

- Optional task ownership: assign an eligible local account or the workspace student team, or leave unassigned. Ownership does not grant access. My Work shows your own and eligible team tasks, unassigned work and scoped committed-task progress. A generic student preview never impersonates an individual. Assignment edits are revision-checked and audited; disabled or reassigned accounts require review. Existing tasks and assignments are unchanged. Upgrade the Hub first; older Hubs do not support assignments and queued assignments remain saved. Portable restores require personal assignment re-selection.

- Compact Flow cards measure their actual wrapped content at the existing readable font sizes. Workspace accents stay consistent across Board, Timeline and Flow; labels and separate due/status warnings remain. An orange perimeter means offline/Hub unreachable; red means rejected edit/conflict, authentication, HTTP or protocol error (red takes precedence if both). A routine connecting/syncing poll does not cause a new error border. Reconnect and resolve conflicts to clear it.

- Integrated suite-style header keeps logo, account/sync status and actions together where space permits. Flow supports real two-finger pinch zoom centered at the gesture midpoint, drag pan and both-axis Fit for focused or full graphs; fullscreen keeps a single compact control strip.

- Search task names across Board, Timeline and Flow, within your assigned view and current filters. Clear to restore all matches.
- The compact header and filters free tablet screen space. Flow defaults to readable 100% zoom, with optional Fit, focus and fullscreen. From task detail use Show on Board or Show in Flow to locate its card.

Beta 14 retains your last fully rendered scoped view while synchronization runs, keeps explicit filters even when an intermediate delta has no matches, and only redraws when displayed data or authority changes. A revoked scope is removed promptly; offline or queued work is not shown as freshly confirmed.

- Open **Board** to see Waiting, Ready, In progress, Review and Done. The
  **Next up** card suggests actionable work in the current workspace/project.
- Open a task, Start task, tap the checklist, then Complete. Formal Coach
  signoff remains available and required on formal work. No green on an
  unconfirmed offline action.
- **Timeline** shows when work happens, parallel work, dependency names and
  warnings for overlapping dates/shared resources. Swipe continuously, use Start/End dates and Today; filter by workspace or project.
- **Flow** shows directional prerequisite links and parallel branches. Focus a card to inspect its direct dependencies; zoom/fit and scroll the map.
- Amber indicates unfinished work due within three local calendar days; red means overdue. Done tasks do not receive overdue shading.
- Checklist taps are saved immediately on the device, sent in revision order, and show pending status until the Hub accepts them. Conflicts stop subsequent linked edits.
- Open any task to see **Waiting on** and **Holding up**: completed prerequisites, outstanding direct downstream work and other blockers across workspaces. Select a dependency to inspect it. The badge counts only direct verified blockers; related trace links are not dependencies.
- Student accounts can manage one or more assigned workspaces; reusable Technical and Business presets or direct checkbox selection. Coach accounts manage planning and review/approve; only Admin handles accounts and system administration.
- Admin User Audit shows recent task actions and permission/config changes, filtered by fictional user.
- Admin can preview a student's workspace from the selector beside Sync now;
  this is read-only. Actual lead accounts remain permission-scoped.
- Admin Settings contains accounts, configuration, backup/reset. Previously
  created specialized records are accessible in Advanced / older records.

## Existing Unraid installation

**[Beta 14 upgrade guide](docs/UPGRADE-BETA14.md)**

The image is `ghcr.io/team6344/jiggaplan:0.0.1-beta.14` (after verified
publication). Sync clients, export and back up the old data before updating
the existing container. Keep its `/data` mapping, credentials and ports.
Startup never resets old records. Do not reset: the existing sample and all edits stay exactly as they were. Accounts retain
their workspace assignments whenever possible.

For new installs, see [Unraid installation](docs/UNRAID.md). Set a unique
12–128 character fictional-test password and keep HTTP on a private trusted LAN.

## Sync display update

Beta 14 retains the sync-time view flicker fix in the web interface and bundled Android UI. For Android use the matching Beta 14 APK; update in place using the same signing identity. The Android asset allowlist matches packaged assets and a regression test protects startup. Trusted HTTPS
is needed for browser offline shell caching on your LAN (see
[network/offline guidance](docs/NETWORK-AND-OFFLINE.md)).

The Hub uses local SQLite, durable revision-checked operations, local offline
queues and explicit conflicts. The app has no telemetry, account service, CDN,
or runtime cloud dependency; the public OCI registry is only an installation
source. No real student, sponsor, or confidential records.

## Tests

`npm run check` and `npm test` (Node 22.13+ with SQLite).
For migration, unpack the exact previous source to another folder and run
`BETA2_SOURCE=/absolute/path/beta2 npm test`; see [developer guide](docs/DEVELOPMENT.md).
See [limitations](docs/LIMITATIONS.md) and [GPL-3.0-only license](LICENSE).
