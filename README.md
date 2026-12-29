# ⚡ JiggaPlan — Lab Beta 3 (web only)

**Yale Jiggawattz · FIRST Robotics Competition Team 6344**

A local-first planning experiment. Beta 3 deliberately simplifies everyday work
to two views: **Board** and **Timeline**. It is a home test with fictional data,
not a school or competition production system.

## Start here

- Open **Board** to see Waiting, Ready, In progress, Review and Done. The
  **Next up** card suggests actionable work in the current workspace/project.
- Open a task, Start task, tap the checklist, then Complete. Formal mentor
  signoff remains available and required on formal work. No green on an
  unconfirmed offline action.
- **Timeline** shows when work happens, parallel work, dependency names and
  warnings for overlapping dates/shared resources. Filter by workspace or project.
- Admin can preview a student's workspace from the selector beside Sync now;
  this is read-only. Actual lead accounts remain permission-scoped.
- Admin Settings contains accounts, configuration, backup/reset. Previously
  created specialized records are accessible in Advanced / older records.

## Existing Unraid installation

**[Upgrade and reset guide](docs/UPGRADE-BETA3.md)**

The image is `ghcr.io/team6344/jiggaplan:0.0.1-beta.3` (after verified
publication). Sync clients, export and back up the old data before updating
the existing container. Keep its `/data` mapping, credentials and ports.
Startup never resets old records. After upgrading, Settings → Export current
data before reset, save the backup, then explicitly reset to the smaller
Beta 3 sample if you want to replace old fictional records. Accounts retain
their workspace assignments whenever possible.

For new installs, see [Unraid installation](docs/UNRAID.md). Set a unique
12–128 character fictional-test password and keep HTTP on a private trusted LAN.

## Web-only iteration

**There is no Beta 3 APK.** The Beta 2 Android APK is unchanged. Use the tablet
browser, phone browser, or desktop browser for Beta 3. Do not use the old APK
to edit the new sample while testing; it has the older interface. Trusted HTTPS
is needed for browser offline shell caching on your LAN (see
[network/offline guidance](docs/NETWORK-AND-OFFLINE.md)). The Android directory
is retained only as historical Beta 2 source and is not a Beta 3 build target.

The Hub uses local SQLite, durable revision-checked operations, local offline
queues and explicit conflicts. The app has no telemetry, account service, CDN,
or runtime cloud dependency; the public OCI registry is only an installation
source. No real student, sponsor, or confidential records.

## Tests

`npm run check` and `npm test` (Node 22.13+ with SQLite).
For migration, unpack the exact previous source to another folder and run
`BETA2_SOURCE=/absolute/path/beta2 npm test`; see [developer guide](docs/DEVELOPMENT.md).
See [limitations](docs/LIMITATIONS.md) and [GPL-3.0-only license](LICENSE).
