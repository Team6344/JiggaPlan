# ⚡ JiggaPlan — Lab Beta 9

**Yale Jiggawattz · FIRST Robotics Competition Team 6344**

A local-first planning experiment. Beta 9 keeps the simpler everyday workflow
to three views: **Board**, **Timeline** and **Flow**. It is a home test with fictional data,
not a school or competition production system.

## Start here

- Integrated suite-style header keeps logo, account/sync status and actions together where space permits. Flow supports real two-finger pinch zoom centered at the gesture midpoint, drag pan and both-axis Fit for focused or full graphs; fullscreen keeps a single compact control strip.

- Search task names across Board, Timeline and Flow, within your assigned view and current filters. Clear to restore all matches.
- The compact header and filters free tablet screen space. Flow defaults to readable 100% zoom, with optional Fit, focus and fullscreen. From task detail use Show on Board or Show in Flow to locate its card.

Beta 9 retains your last fully rendered scoped view while synchronization runs, keeps explicit filters even when an intermediate delta has no matches, and only redraws when displayed data or authority changes. A revoked scope is removed promptly; offline or queued work is not shown as freshly confirmed.

- Open **Board** to see Waiting, Ready, In progress, Review and Done. The
  **Next up** card suggests actionable work in the current workspace/project.
- Open a task, Start task, tap the checklist, then Complete. Formal mentor
  signoff remains available and required on formal work. No green on an
  unconfirmed offline action.
- **Timeline** shows when work happens, parallel work, dependency names and
  warnings for overlapping dates/shared resources. Swipe continuously, use Start/End dates and Today; filter by workspace or project.
- **Flow** shows directional prerequisite links and parallel branches. Focus a card to inspect its direct dependencies; zoom/fit and scroll the map.
- Amber indicates unfinished work due within three local calendar days; red means overdue. Done tasks do not receive overdue shading.
- Checklist taps are saved immediately on the device, sent in revision order, and show pending status until the Hub accepts them. Conflicts stop subsequent linked edits.
- Open any task to see **Waiting on** and **Holding up**: completed prerequisites, outstanding direct downstream work and other blockers across workspaces. Select a dependency to inspect it. The badge counts only direct verified blockers; related trace links are not dependencies.
- Student accounts can manage one or more assigned workspaces; reusable Technical and Business presets or direct checkbox selection. Mentor accounts review/approve, with Admin permission only for designated mentors.
- Admin User Audit shows recent task actions and permission/config changes, filtered by fictional user.
- Admin can preview a student's workspace from the selector beside Sync now;
  this is read-only. Actual lead accounts remain permission-scoped.
- Admin Settings contains accounts, configuration, backup/reset. Previously
  created specialized records are accessible in Advanced / older records.

## Existing Unraid installation

**[Beta 9 upgrade guide](docs/UPGRADE-BETA9.md)**

The image is `ghcr.io/team6344/jiggaplan:0.0.1-beta.9` (after verified
publication). Sync clients, export and back up the old data before updating
the existing container. Keep its `/data` mapping, credentials and ports.
Startup never resets old records. Do not reset: the existing sample and all edits stay exactly as they were. Accounts retain
their workspace assignments whenever possible.

For new installs, see [Unraid installation](docs/UNRAID.md). Set a unique
12–128 character fictional-test password and keep HTTP on a private trusted LAN.

## Sync display update

Beta 9 retains the sync-time view flicker fix in the web interface and bundled Android UI. For Android use the separately built matching Beta 9 APK when available; update in place using the same signing identity. The web source preserves the previous Android shell metadata; the Android packaging variant sets the new manifest version. Trusted HTTPS
is needed for browser offline shell caching on your LAN (see
[network/offline guidance](docs/NETWORK-AND-OFFLINE.md)). The Android directory
is retained only as historical Beta 2 source and is not a Beta 9 Android build target without a packaging version update.

The Hub uses local SQLite, durable revision-checked operations, local offline
queues and explicit conflicts. The app has no telemetry, account service, CDN,
or runtime cloud dependency; the public OCI registry is only an installation
source. No real student, sponsor, or confidential records.

## Tests

`npm run check` and `npm test` (Node 22.13+ with SQLite).
For migration, unpack the exact previous source to another folder and run
`BETA2_SOURCE=/absolute/path/beta2 npm test`; see [developer guide](docs/DEVELOPMENT.md).
See [limitations](docs/LIMITATIONS.md) and [GPL-3.0-only license](LICENSE).
