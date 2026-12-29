# ⚡ JiggaPlan

**Season planning for FIRST Robotics Competition teams.**  
Built by Yale Jiggawattz · FRC Team 6344 · GPL-3.0-only

JiggaPlan gives students a simple place to see what's ready, do the work and
record progress, while coaches can plan a season, manage dependencies and review
work. It runs on your team's own local Hub, with an Android tablet app and a
responsive browser interface. No hosted account service, ads, AI or required
cloud subscription.

> **Current release: Lab v0.0.1 Beta 15 (1.0 release candidate).** Use fictional
> practice data on a trusted local network. Production 1.0.0 will be considered
> after physical tablet acceptance and deployment/security review. The Lab APK
> has a distinct orange LAB icon, name and package; do not install a Lab build
> as if it were a released production app.

## See it in action

[**Screenshots and visual workflow**](docs/SCREENSHOTS.md) — role views,
task lifecycle, Timeline, Flow, planning, and settings. The examples use
fictional tasks, accounts and attachments.

[![Coach board overview — fictional practice plan](docs/screenshots/01-coach-board.png)](docs/SCREENSHOTS.md)

| View | What it does |
| --- | --- |
| Board | Waiting → Ready → In progress → Review → Done; pick **Next up** or open a task. |
| My Work | Your tasks, eligible group work and unassigned work for your scope. |
| Timeline | Planned dates, parallel work, prerequisites and schedule/resource warnings. |
| Flow | Interactive dependency graph; focus, fit, pan, pinch and fullscreen. |

All four views use the same task records and filters. Search by task name,
choose the season, workspace and project, and open task details to see
**Waiting on**, **Holding up**, acceptance criteria and checklist.

## Start here

1. Install the matching Hub image on your own server. See [Unraid](docs/UNRAID.md)
   or [Docker and browser installation](docs/INSTALLATION.md).
2. Open the app in a browser or install the matching signed Lab APK. Browser on
   iPhone, desktop or tablet; Android bundles its app shell.
3. Sign in as Admin; create your fictional practice season, Coach and Student
   group accounts. A shared tablet normally signs into its workgroup account.
4. Students start a Ready task, check off steps, then Complete or Submit for
   review. Coaches review and approve where required. Sync edits before ending
   a session.

Already running the Lab? Follow [Beta 15 upgrade](docs/UPGRADE-BETA15.md).
Back up the stopped appdata directory, keep the existing volume and account
credentials, and upgrade Hub before the clients. Do not reset data.

### Pick your guide

| Role | Guide |
| --- | --- |
| Student / shared workgroup tablet | [One-page quick start](docs/STUDENT.md) · [Print PDF](docs/print/JiggaPlan-Student-Quick-Start.pdf) |
| Coach / mentor | [Season planning and task review](docs/COACH.md) |
| Admin / system operator | [Accounts, configuration and recovery](docs/ADMIN.md) |
| Mentor training | [Coach/Admin onboarding](docs/ONBOARDING.md) · [Print PDF](docs/print/JiggaPlan-Coach-Admin-Onboarding.pdf) |
| Everyone | [Practice workflow](docs/PRACTICE.md), [offline and sync](docs/NETWORK-AND-OFFLINE.md) |

## Key features

- **Workgroup accounts:** Admin handles local users, workspace scopes, custom
  views and backups; Coach manages all planning and formal reviews; Student
  manages work in checked workspaces. Group accounts audit the group, not
  individual students. Admin preview is read-only.
- **Reliable task lifecycle:** direct prerequisites, checklist progress,
  explicit blocking reasons, revision-checked completion and Coach approval.
  Changes to a prerequisite can invalidate a prior approval. No green for
  unconfirmed offline work.
- **Scoped ownership and alerts:** workspace team, eligible local account, or
  unassigned. New assignment, unblocked and deadline alerts synchronize from
  the Hub; read status is shared by the account across devices.
- **Season templates:** export planning structure and choose kickoff or event
  anchor to shift dates for a new season without overwriting the old one.
- **Bulk task edits:** coaches can preview changes to due dates, assignments
  and project, then commit a revision-checked batch atomically.
- **Task evidence:** typed document/drawing/photo references and explicit
  PDF, JPEG/PNG or TXT file transfers. Actual attachments are quota-controlled
  on Hub storage, downloaded on demand and not automatically cached offline.
- **Private local data:** SQLite Hub, local durable client queues and explicit
  conflict review, stopped-volume backup and staged recovery.

JiggaPlan is your work planning board, not a replacement for the team's
Google Calendar, school purchasing/requisition system, Pumble, or scouting
and pit tools. Companion apps [JiggaScout](https://github.com/Team6344/JiggaScout)
and [JiggaGrid](https://github.com/Team6344/Jiggawattz-Pit-Command) are separate.

## Technical and operator references

- [Hub alerts](docs/HUB-ALERTS.md) · [attachments & limits](docs/ATTACHMENT-STORAGE.md)
- [Season templates](docs/SEASON-TEMPLATES.md) · [bulk editing](docs/BULK-TASKS.md)
- [Password policy](docs/PASSWORD-POLICY.md) · [security and recovery](docs/LOCAL-SECURITY.md)
- [Data handling and deployment limits](docs/LIMITATIONS.md)
- [Developer build and verification](docs/DEVELOPMENT.md)
- [1.0 release acceptance checklist](docs/RELEASE-READINESS.md)

The Hub is a single local server; use trusted HTTPS on approved private LAN.
HTTP is only for fictional home testing. Use one active tab per account per browser profile; different physical devices synchronize independently. Clients retain planning records and
session data locally; **workspace filters are not confidentiality boundaries**.
Do not store actual student information, sponsor contact details or other
confidential material in this candidate. School approval, real device testing
and a backup/recovery drill are necessary before deployment.

## Source and license

Original local planning implementation by Team 6344. Same static UI assets
serve the browser and bundle in an Android WebView. Node built-in SQLite; no
third-party JavaScript runtime packages. See [LICENSE](LICENSE) (GPL-3.0-only)
and [NOTICE](NOTICE.md) for attribution and branding. No warranty or FIRST
endorsement implied. File a reproducible issue in [GitHub Issues](https://github.com/Team6344/JiggaPlan/issues)
using fictional data only; never post credentials, complete appdata backups,
tokens, or real student records.
