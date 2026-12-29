# ⚡ JiggaPlan — Lab Beta 2

**Yale Jiggawattz · FIRST Robotics Competition Team 6344**

JiggaPlan is a local-first planning and engineering coordination experiment for a
season-long robotics team. It is independent of JiggaGrid and JiggaScout.
**0.0.1-beta.2 is a home LAN test, not school or competition production.** Use
fictional practice data only; no real student information, qualification or
attendance records, sponsor contacts, or confidential engineering documents.

## What Beta 2 includes

- Configurable seasons, projects and subteam workspaces; task board with due dates,
  acceptance criteria, tap-to-check checklists, blockers and explicit prerequisites. Must/Should/Could applies to strategic requirements only; committed tasks are all work to be completed.
- Requirement/test evidence traceability, concept decision rationale, drawing
  revision handoffs, inspection corrections and mentor-reviewed engineering
  gates. A gate cannot approve without approved prerequisite records.
- Waiting → Ready → In progress → Review → Done Kanban with workspace/project/season filters, sort, optional ideas backlog, and student-first ordinary task lifecycle. Mentor/Admin timeline shows dates, dependencies, milestones and warns of overlapping single-capacity resource assignments.
- Admin-only read-only Student View preview by workspace; sign in as an actual fictional student lead to exercise permissions.
- Student lead, mentor and Admin roles enforced on the Hub. A lead edits only
  their assigned workspace; ordinary tasks start/complete with acceptance and readiness checks. Formal tasks, handoffs and engineering gates retain mentor/Admin review, return or approve. The
  approval basis includes the exact reviewed prerequisite revisions; changed
  prerequisites invalidate downstream readiness.
- Before/during/after meeting dashboard, review queue, handoffs and gate status.
- Fictional practice season: CAD drawing → release to fabrication → build →
  independently inspect → correction/mentor gate; mock sponsorship and
  competition readiness. Workspaces include Strategy/Scouting, CAD,
  Mechanical, Electrical, Programming, Business, Fundraising and
  Marketing/Awards/Outreach; Admin can configure more.
- One trusted local Hub (Docker Compose + SQLite), responsive browser Admin
  on desktop/phone/tablet, and separate Android 9+ Lab APK.
- Persistent local cache and queued edits; delta-first Hub sync, record
  revisions, durable operation IDs/acknowledgments, explicit conflicts, no
  silent overwrite. Backup/export and explicit replace-test-data restore.

No cloud account, telemetry, Google services, third-party JavaScript, AI or CDN.
The app uses local system fonts and bundled team artwork. See [LICENSE](LICENSE)
and [NOTICE.md](NOTICE.md).

## Upgrade from Beta 1 / Unraid

See [Beta 2 upgrade instructions](docs/UPGRADE-BETA2.md) before upgrading a running home server. Do not create a new dataset or change the existing data path. The versioned container is `ghcr.io/team6344/jiggaplan:0.0.1-beta.2` after verified publication.

## Quick home Docker test

Install Docker with Compose on an authorized home machine. Download/unpack
the matching source archive or clone this repository, then:

1. Copy `.env.example` to `.env`. Set a unique **12–128 character** test
   password in `JIGGAPLAN_ADMIN_PASSWORD`; don't reuse another password or
   commit `.env`. Demo fixtures seed **only on first initialization**.
2. From the repository directory:

   ```sh
   docker compose up --build -d
   docker compose logs -f jiggaplan
   ```

3. Open http://127.0.0.1:8787 on that machine, sign in as `coach` with your
   configured password. No default password is supplied by the app.
4. Admin → Local accounts: create fictional aliases such as `cad-lead` or
   `mentor-practice` with unique test passwords. Leads need a workspace.
5. Configure the desired season/project/subteams, then run
   [the practice workflow](docs/PRACTICE.md).

The Compose port binds to localhost by default. For a **trusted home LAN
only**, replace `JIGGAPLAN_BIND` with the host's actual private LAN IP and
open `http://that-ip:8787` on your other test device. Do not expose the HTTP
port to the internet. HTTP sends credentials and records without transport
encryption; use only fictional data and unique lab credentials. See
[network and offline guidance](docs/NETWORK-AND-OFFLINE.md) for trusted
HTTPS, iPhone Safari and Android.

A named `plan-data` volume stores SQLite under `/data`; container rebuilds
do not intentionally reset it. **Do not run docker compose down -v** unless
you intend to delete the dataset and have verified a backup.

## Android Lab APK

Install the signed release APK on an Android 9+ test device:

```sh
adb devices
adb install -r ~/Downloads/JiggaPlan-Lab-0.0.1-beta.2.apk
```

Package `org.team6344.jiggaplan.lab`, version code 2. This is separate from
JiggaGrid, JiggaScout, and any future production JiggaPlan. The initial
signing certificate is dedicated to JiggaPlan; later in-place APK updates
must carry the same certificate. No Google Apps required.

On Android, enter the local Hub origin (for example
`http://192.168.1.10:8787` **if that is your own Hub address**), sign in once,
and sync. The bundled UI and local cached records remain usable offline
after that initial connection. Foreground or manual sync sends queued
operations when the Hub is available. No background sync guarantee;
never assume a queued edit or offline cached approval is current.

## Test and build

```sh
npm run check
npm test
npm start
```

Node 22.13+ required for built-in SQLite (tested with Node 24). There are no
runtime npm dependencies; the Docker image needs an initial base-image
download or local cached image. Browser tests use separately installed
Playwright 1.56.1; see [developer/testing guide](docs/DEVELOPMENT.md).
Android build requires SDK 36, build tools 36.0.0 and private JiggaPlan
signing key; see the same guide.

See [Beta limitations](docs/LIMITATIONS.md) before deciding on any
real use. This beta is deliberately not a school deployment or a substitute
for FRC safety procedures, inspections, official match plans or mentor review.
