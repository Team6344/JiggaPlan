# JiggaPlan — Operations & Student Training
**2027.1.0 documentation edition · unchanged application/Hub 1.0.0 · Team 6344 · GPL-3.0-only**
[Printable manual](../print/JiggaPlan-2027.1.0-Operations-and-Training-Manual.pdf) | [Setup checklist](../print/JiggaPlan-2027.1.0-Setup-Checklist.pdf) | [Student quick reference](../print/JiggaPlan-2027.1.0-Student-Quick-Reference.pdf)

## 1. Start here: one planning board for your whole season

JiggaPlan 1.0.0 | Yale Jiggawattz, FIRST Robotics Competition Team 6344.

JiggaPlan tells a group what needs doing, what is waiting, and how the group knows work is finished. It does not replace physically doing or inspecting the work. The season is the project; the robot is one deliverable.

Students use Board and My Work first. Coaches plan dates and dependencies and review actual work. Admin runs the Hub and manages accounts. A "lead" is a Student group with several checked workspaces, not another permission level.

All shown activities and accounts are fictional. The screenshots are actual responsive production web UI captures (not photos of physical hardware). Physical Fire tablet and iPhone tests remain to be done.

Use only authorized, non-sensitive planning data. Workspace filters are not confidentiality barriers. No personal student records, contact information, attendance, qualification records, sponsor records or passwords in tasks. No public internet exposure.

[![A student's scoped Board at landscape tablet width](../screenshots/02-cad-student-board.png)](../screenshots/02-cad-student-board.png)

A student's scoped Board at landscape tablet width

## 2. Pick your role and device

Student: one tablet per workgroup is fine. Sign in to the assigned group account, not Coach or Admin. A Technical Lead or Business Lead can have several workspace checkboxes chosen by Admin.

Coach: use a separate account with all planning and review rights. Formal approval records a local account action; it is not a certified signature or safety credential.

Admin: manages accounts, custom views, audit, storage and backups. Preview student view helps check visibility but is read-only. Test a real Student login to verify editing.

Android: stable JiggaPlan uses the clean icon; Lab has orange LAB band. Browser: visit the private Hub URL supplied by the mentor. On an iPhone use Safari; trusted HTTPS is required for durable browser offline shell caching. All clients need an initial online sign-in and completed sync.

Do not improvise the URL, create another Hub, or share group password outside the workgroup.

[![Phone-width browser: Business Lead My Work](../screenshots/10-business-student-phone.png)](../screenshots/10-business-student-phone.png)

Phone-width browser: Business Lead My Work

## 3. Sign in and confirm connection

1. Open JiggaPlan or the team Hub address in the browser. Android asks for Hub address; enter the exact address and port given by the mentor. Browser uses the address already opened.

2. Enter the Local account alias and Password given to your group. Tap Sign in.

3. Wait for status to say Hub confirmed and 0 queued. If sign-in fails, confirm the account and approved network with the mentor. Initial sign-in requires the Hub.

4. Confirm the group name, correct season and workspace. Do not continue on an Admin account. Sign out before switching on a shared tablet. Use one active tab per account per browser profile.

5. The Android and browser versions share the same local Hub; no Bluetooth pairing or cloud account is needed.

[![Actual browser login panel with password unfilled (fictional practice)](../screenshots/38-sign-in.png)](../screenshots/38-sign-in.png)

Actual browser login panel with password unfilled (fictional practice)

## 4. Learn the five Board lanes

Waiting: prerequisite, blocked resource, or other dependency still needs to be addressed. Open the task to see why. Ready: prerequisites are satisfied; start the task. In progress: work started; complete its checklist. Review: Coach must inspect the evidence and approve or return. Done: confirmed valid completion or approval for the current revisions.

The Board is not a competition against other students. If all a student has is waiting work, ask the workgroup lead or Coach what to do next.

A warning or changed prerequisite can make a previously confirmed task need another review. Do not treat archived, unconfirmed or stale work as done.

Choose Next up to open suggested work, or tap a card. All views use the same task records; the same task is not a second task on Timeline.

[![Wide Coach board showing the five lanes](../screenshots/01-coach-board.png)](../screenshots/01-coach-board.png)

Wide Coach board showing the five lanes

## 5. Find your own work

1. Select the season, Workspace and Project at the top. A selection filters what you see; it does not move the actual task.

2. Tap Search task names; type a few words. Tap Clear to reset the search. If the board looks empty, check season, workspace, project and search first.

3. Tap My Work for assignments, shared workspace tasks, unassigned eligible work and progress. A task may be owned by the Workspace Team, an eligible account or Unassigned.

4. Use Board for movement of work; use My Work for your group’s priorities. If a task is outside your assigned workspace, you can view dependency context but not edit it.

[![My Work (portrait)](../screenshots/06-student-my-work.png)](../screenshots/06-student-my-work.png)

My Work (portrait)

## 6. Read a task before you start

1. Tap a card. Read its title, owner, dates and What done looks like. This is the acceptance criterion, not optional advice.

2. Read Waiting on. A prerequisite marked Done · not blocking is confirmed. If a prerequisite is missing, not done or pending sync, don't bypass it.

3. Read Holding up or Next tasks. This tells you whose work becomes possible after you finish.

4. Do not simply tick checkboxes or supply fake evidence for real work. Ask the mentor if a check is unclear. In a practice Hub, use explicitly fictional results.

[![Actual practice drawing record before completion](../screenshots/23-drawing-in-progress.png)](../screenshots/23-drawing-in-progress.png)

Actual practice drawing record before completion

## 7. Start, check, complete

1. Open a Ready task, tap Start task. The lane becomes In progress after synchronization.

2. Perform the actual work. Tick a checklist item only after doing it; sync each item as needed. The completion button stays disabled until checklist and prerequisites are ready.

3. When the last step is checked, select Complete task (ordinary task) or Submit for review (review-required task).

4. Wait for Hub confirmed and 0 queued; verify the card moved to Done or Review. Opening a task or its checklist does not automatically make it Done.

5. A queued action is saved locally, not confirmed by the Hub; dependent tasks must wait for confirmation.

[![Actual cropped controls: both checks done, dependency impact, then Complete task. Full capture 24 is in screenshot gallery.](../screenshots/39-complete-checklist-controls.png)](../screenshots/39-complete-checklist-controls.png)

Actual cropped controls: both checks done, dependency impact, then Complete task. Full capture 24 is in screenshot gallery.

## 8. When work needs Coach review

1. Open an In progress review-required task. Complete the checklist and add the agreed non-sensitive evidence.

2. Tap Submit for review. The card moves to Review after Hub confirmation.

3. Coach checks real work against acceptance criteria and prerequisite revisions. A formal review is separate from ordinary task completion.

4. If Coach chooses Return for correction, read the reason in the task history. Tap Start task when the corrected work is ready to resume, correct actual work, recheck and submit again.

5. Do not approve your own task as a Student. Do not mark it complete a second time because Coach is waiting to inspect it.

[![Actual cropped review controls; the entire dialog is screenshot 28.](../screenshots/41-submit-for-review-control.png)](../screenshots/41-submit-for-review-control.png)

Actual cropped review controls; the entire dialog is screenshot 28.

## 9. See which task is holding up another

Open a task and inspect Waiting on and Holding up. Cross-workspace context is intentionally read-only; a CAD drawing can unlock a Mechanical bracket task without giving CAD authority to edit Mechanical.

Choose Board or Flow from task navigation as available to locate the same task. In Flow, tap Focus on a task to isolate its connected work. Tap Fullscreen, then Fit; zoom/pinch or pan to read the graph. Exit fullscreen to return.

Arrows point toward dependent tasks. Dashed cards are out-of-scope context. If a card is blocked, trace arrows backward before trying to start it. A card in another group is not permission to change its checklist.

[![Focused dependency Flow in landscape](../screenshots/03-student-dependency-flow.png)](../screenshots/03-student-dependency-flow.png)

Focused dependency Flow in landscape

## 10. Read the Timeline

Tap Timeline. Select the same season/workspace/project, use date start and end fields and Apply dates (or Today), scroll horizontally to see later dates. The task name is linked to task detail.

Look for tasks running in parallel: wiring and software, for example. A due date or dependency/resource warning is a planning signal, not an automatic scheduler or assignment.

Ask Coach about overdue or approaching due date indicators. Do not change a date to hide late work; resolve real blockers and agree revisions first.

This is a planning tool, not your team calendar. Meetings stay in the existing calendar, procurement in the school's REQ process.

[![Landscape timeline with dates and relationships](../screenshots/04-cad-timeline.png)](../screenshots/04-cad-timeline.png)

Landscape timeline with dates and relationships

## 11. Alerts and handoff between groups

Open Alerts near the top. Read newly assigned work, unblocked tasks and approaching deadlines. Mark read after finding the work if controls are available. Alerts are shared by account, so another tablet signed into the same group may change read status.

Alerts synchronize from the Hub. They are neither push notifications nor proof someone physically inspected work. If alert count differs across devices, confirm same account and successful sync.

To hand off a finished task, complete/submit it and wait until confirmed. Tell the next group the exact task title and inspect the downstream Ready state.

[![Shared account alert list (portrait)](../screenshots/07-shared-alerts.png)](../screenshots/07-shared-alerts.png)

Shared account alert list (portrait)

## 12. Files: attach useful evidence, not private information

1. Open a synced, unreviewed task in your workspace. Tap Task attachments. Select Choose attachment file and choose one allowed file: PDF, JPEG/PNG or UTF-8 TXT.

2. Tap Upload selected file. Wait for confirmation, reopen Task attachments and verify filename appears.

3. Select the explicit download control to save a copy. Android uses system document picker/save; browser uses downloads. Do not assume file bytes exist on the tablet offline.

4. Files cannot queue offline. If the transfer failed, inspect the latest file list before retrying; do not create duplicates. Return reviewed work before changing attachments. Ask mentor if a file is not trusted.

Default maximum 10 MiB/file, 1 GiB total, 12 files per task; Admin may change configured limits. Format checks are not malware scanning. Never upload personal or confidential files.

[![Actual uploaded TXT practice evidence](../screenshots/08-task-attachments.png)](../screenshots/08-task-attachments.png)

Actual uploaded TXT practice evidence

## 13. Work offline without losing your edit

Connectivity border: orange = Hub unreachable; red = sync error/conflict/access issue. The status text and queued count matter, not just color.

Before leaving Wi-Fi/local network, sync and confirm the current plan. Android bundles the app shell. Browser needs trusted HTTPS and one successful load/sync for durable offline shell; LAN HTTP reload is not guaranteed. Safari may evict cache.

Offline ordinary edits save in the local queue. Work on independent tasks; one pending operation per record except ordered checklist edits, which can queue. Do not try to complete dependent work while prerequisite updates are unconfirmed.

Tap Sync now when back on the private network. Foreground sync attempts also occur on edits, reconnect and every 15 seconds in planning views (not Settings/Planning). No background sync guarantee.

Never clear app data, reinstall, discard cached work or switch Hub origin to fix sync. Export review copy with mentor if needed.

[![Orange border and queued edit: not yet confirmed](../screenshots/17-offline-queued-edit.png)](../screenshots/17-offline-queued-edit.png)

Orange border and queued edit: not yet confirmed

## 14. Reconnect and resolve a conflict

If two offline tablets edit the same record before reconnecting, the first valid revision accepted by the Hub becomes current. A stale operation becomes a conflict rather than silently overwriting the Hub.

1. Rejoin the correct network, tap Sync now. Red border and conflict count mean review is required.

2. Tap Review conflict. Compare Saved operation and Current Hub record with Coach: what was changed, what is already saved, and which work is still needed?

3. Only abandon the stale saved operation when you intentionally choose to do so: tap Discard stale operation. This opens the current Hub task. Do not discard if you have not captured useful details from the old edit.

4. If a change is still needed, manually edit the current task and resubmit against its current revision. If approvals were affected, inspect work and prerequisites again.

5. Sync and confirm 0 queued and 0 conflicts. Do not reset the dataset or make blind duplicate edits.

[![Actual cropped comparison: saved offline change vs confirmed Hub change, followed by discard control. Entire dialogs: captures 34 and 35.](../screenshots/40-conflict-compare-fields.png)](../screenshots/40-conflict-compare-fields.png)

Actual cropped comparison: saved offline change vs confirmed Hub change, followed by discard control. Entire dialogs: captures 34 and 35.

## 15. Practice session: start with the bracket

Mentor: use a fresh fictional practice Hub with demo enabled, not production. This sample is built in. Create CAD Student, Mechanical Student and Coach accounts; assign the correct workspaces. Never reset live data for training.

CAD: sign in, select Practice season and CAD. Open Finish bracket drawing. Sketch practice bracket is Done; Add dimensions already checked in the sample. Check revision after reading the practice criteria. Complete task and sync.

Mechanical: sign in on a separate device, select Mechanical. Sync and verify Make practice bracket changes from Waiting to Ready. Start, check Find practice material and Check drawing, then Complete task.

Coach: inspect the same confirmed progress on the Coach Board. A separate CAD task must not change Mechanical permissions.

No real material processing or robot operation is required in this software exercise.

[![Mechanical receives the newly unlocked practice bracket](../screenshots/26-mechanical-ready.png)](../screenshots/26-mechanical-ready.png)

Mechanical receives the newly unlocked practice bracket

## 16. Practice session: review, correct, reconnect

Mechanical: open Check bracket fit after bracket completion; Start task, check Check fit and Write result (fictional observations only), then Submit for review. Coach sees it in Review, inspects sample evidence, and chooses Return for correction with a training reason.

Mechanical: sync; reopen returned task, correct fictional observation, start/resubmit. Coach approves only after verified revisions. Programming task Review practice test results also depends on the mock bench and software plan.

Disconnect one tablet and make a fictional ordinary edit. On another device use a different task first, then try a same-record conflict with Coach supervising. Reconnect; compare, discard intentionally if appropriate and re-enter reviewed work.

Pass: each group can find, complete and hand off work, review actual status and explain that queued does not mean Done, without an adult pointing at every button.

[![Coach correction reason with fictional practice text](../screenshots/30-return-for-correction.png)](../screenshots/30-return-for-correction.png)

Coach correction reason with fictional practice text

## 17. Coach: build the planning structure

Sign in as Coach, then Planning > Configure season, subteams and projects. Admin uses Settings instead. Select + Add Season, then + Add Workspace for workgroups, and + Add Project in the season. Use plain names students recognize.

Recommended example workspaces: Strategy/Scouting, CAD, Mechanical, Electrical, Programming, Business, Fundraising, Marketing/Outreach. Projects are meaningful deliverables inside your season, e.g., Practice robot or Pit & outreach. Define only what your team actually uses.

The committed task list is work that needs completion. Keep optional ideas as ideas (advanced option), not a false ready task. Keep the team's calendar and school REQ separate.

Admin must assign student scope to new workspaces. Student receives tasks in checked workspaces, not all project data as an edit right.

[![Technical Lead sees several assigned robot-related workspaces](../screenshots/09-technical-student-view.png)](../screenshots/09-technical-student-view.png)

Technical Lead sees several assigned robot-related workspaces

## 18. Coach: create a task that a student understands

1. On Board choose season, workspace, project and + New Task.

2. Give a short clear task title, due date, What done looks like, and checklist. Each step describes something that can actually be checked.

3. Select appropriate prerequisite tasks. No cycle: if A needs B, do not also make B need A. Use the advanced scheduling options for start/duration, resource availability, milestones and blockers.

4. Choose workspace-team, eligible account or Unassigned. Assignment does not grant workspace permission. Use formal review when Coach needs to verify the completed work.

5. Save and sync; inspect the student view and dependency arrows. If students cannot explain what Done means, improve the criterion rather than adding more steps.

[![Example of checklist, ownership and acceptance criteria](../screenshots/05-student-checklist.png)](../screenshots/05-student-checklist.png)

Example of checklist, ownership and acceptance criteria

## 19. Coach: approve or return work

1. Open Review and select a submitted task. Check the real acceptance criteria, checklist and exact current prerequisite revisions. Evidence file presence alone does not make work correct.

2. Select Approve when verified; or Return for correction with a specific reason. Use a separate Coach account rather than impersonating the workgroup.

3. Sync, confirm lane change, verify downstream tasks. Changing a prerequisite can invalidate a dependent approval. Check again instead of relying on an old green indicator.

4. Open Details & history for revision history (latest 100); use Load history when connected. Formal approval records the local account action; it is not a school qualification or certified signature.

[![Review controls and task history](../screenshots/11-coach-review.png)](../screenshots/11-coach-review.png)

Review controls and task history

## 20. Coach: change dates or owners for many tasks

Use Board filters, then Bulk edit tasks. Select unfinished, committed visible tasks (up to 200). Choose due date set/clear/day shift, eligible owner, or same-season project. Select Review selected changes, inspect old/new values, and Apply bulk changes.

The Hub checks every selected revision and commits the whole batch or none. Completed/reviewed/optional ideas and related protected tasks cannot be changed this way. It does not change prerequisites, evidence, checklist, completion, start dates or seasons.

Requires connection; no offline queue. If a connection drops after Apply, sync and inspect or retry the exact same review before starting another batch. Do not assume the write failed.

[![Coach preview before applying bulk changes](../screenshots/12-coach-bulk-preview.png)](../screenshots/12-coach-bulk-preview.png)

Coach preview before applying bulk changes

## 21. Coach: reuse a season without overwriting the old one

Planning > Season templates (Admin: Settings). Pick source active season, Kickoff or Competition anchor and original date. Export season template JSON. Pick the file, unique new season title and new date for the same anchor. Preview new season and inspect counts/date shift; confirm creation separately.

Dates move by the same offset. New season has fresh IDs, unassigned tasks, unchecked checklist and no past approval/evidence/attachment/credential data. Old season and history stay intact.

Admin must explicitly update account workspace scopes or named custom views for the new IDs. Do not restore a test dataset for routine season rollover.

[![Preview of template anchored to a new season](../screenshots/13-coach-season-template.png)](../screenshots/13-coach-season-template.png)

Preview of template anchored to a new season

## 22. Admin: decide which accounts are needed

One separate Admin for authorized operators; separate Coach account for formal planning and review; one Student group account per workgroup tablet (or group sharing several devices).

Example group aliases: cad-student, mechanical-student, electrical-student, programming-student, strategy-student, business-student, fundraising-student, marketing-student. Technical Lead and Business Lead are Student accounts with several workspaces; not a fourth role.

Coach/Student unique password 8–128 characters; Admin 12–128. No character-class requirement. Never reuse other service passwords or publish them.

Audit identifies local group alias, not a particular student. Group accounts are for shared planning, not attendance or tracking.

[![Local accounts list, roles and scopes](../screenshots/14-admin-accounts.png)](../screenshots/14-admin-accounts.png)

Local accounts list, roles and scopes

## 23. Admin: add a group account

1. Settings > Local accounts > + New account. Choose Standard account template, or Custom account. Templates prefill alias/role/workspace checkboxes; no account exists until creation.

2. Set Local account alias, Account type Student, check only authorized workspaces. Optional view preset can apply a saved named view. Choose a unique password; Generate unique password available. Record privately.

3. Tap Create local account. Confirm in account list. Repeat for each group; separate Coach role for mentor. Choose a new Admin password if promoting an existing account.

4. Test another browser/device with the group login. Keep actual student accounts fictional until school-approved deployment. Admin preview alone is insufficient.

[![Account editor, workspace checkboxes; password box intentionally blank](../screenshots/20-new-student-account.png)](../screenshots/20-new-student-account.png)

Account editor, workspace checkboxes; password box intentionally blank

## 24. Admin: reusable views and permission checks

Settings > Custom views > + New view; choose a descriptive name and check intended workspaces, then save. Apply the named view in a Student account's Optional view preset. Editing a view changes every assigned account: check impact first.

Preview student view near sync controls helps inspect workspace or account. Return to Admin restores full view. Actual Student login is required to test edit permission. Cross-workspace dependency context is read-only, not confidential.

Edit account or disable when a group changes. Non-Admin Reset password revokes sessions; old saved work remains. Do not delete data to fix access. After new accounts/scopes sync, verify workgroup can see and edit only intended tasks.

[![Technical student group editing scope](../screenshots/15-admin-role-scope.png)](../screenshots/15-admin-role-scope.png)

Technical student group editing scope

## 25. Admin: audit and quota

Settings > User Audit; expand, select Filter by user and Refresh audit. Load more older events. The log shows account actions and permission/config changes; it does not identify the individual using a shared login.

Settings > Attachment storage: inspect used/remaining space, file count and disk reserve. Default 10 MiB per file, 1024 MiB total; configurable 1–100 MiB/file, up to 16,384 MiB total. Minimum free reserve is 64 MiB. 12 files/task, 20,000 metadata entries per installation. Lowering quota never deletes files.

The attachment directory lives under /data/attachments. The quota excludes database, logs, backups and other containers. Monitor host free space; keep files in persistent appdata rather than Docker vdisk.

[![Quota and storage policy panel](../screenshots/16-admin-attachment-storage.png)](../screenshots/16-admin-attachment-storage.png)

Quota and storage policy panel

## 26. Operator: how the Hub connects

One Hub on trusted private LAN contains SQLite and attachment files. All clients use the same address and their own account session. There is no Bluetooth, no cloud service and no tablet-to-tablet sync.

First start requires an online Hub. Each device stores local records, queued operations and a session; local storage is not encrypted by JiggaPlan. Browser storage is tied to origin, and Safari may evict it. Never rely on a tablet cache as a backup.

On secure browser contexts, the service worker caches only bundled public shell assets, not credentials or API data. Android bundles the shell. Use trusted HTTPS before school use. Direct HTTP is only fictional local testing.

Data and account roles must be reviewed with school IT. Do not expose the Hub directly to the internet; keep the direct HTTP port private.

[![Diagram: local Hub owns persistent state; clients operate on cached snapshots](../screenshots/topology.png)](../screenshots/topology.png)

Diagram: local Hub owns persistent state; clients operate on cached snapshots

## 27. Operator: fresh Unraid install

For a NEW EMPTY installation only. Existing Hub: first sync every client and verify full stopped appdata backup; do not recreate empty data.

1. Unraid terminal: mkdir -p /mnt/user/appdata/jiggaplan ; chown 1000:1000 /mnt/user/appdata/jiggaplan ; chmod 700 /mnt/user/appdata/jiggaplan. Only this dedicated directory, not the appdata share.

2. Docker > Add Container: Name JiggaPlan; Repository ghcr.io/team6344/jiggaplan:1.0.0; Bridge; Privileged off. Port TCP container 8787; host 8787 or unused port. RW path /data -> /mnt/user/appdata/jiggaplan.

3. Variable JIGGAPLAN_ADMIN_PASSWORD unique 12–128 characters; JIGGAPLAN_DEMO=1 for fictional practice (0 empty); optional JIGGAPLAN_TIME_ZONE=America/Detroit and JIGGAPLAN_ALLOWED_HOSTS trusted hostnames without scheme/port.

4. Apply, check logs and /health; for fictional test open http://YOUR-PRIVATE-IP:8787/. Sign in admin with initial password. Existing upgraded alias may be coach with Admin role; preserve credentials.

5. If database cannot open, confirm correct persistent folder, owner UID/GID 1000:1000, mode and mount; do not grant broad permissions. Exact XML in original source unraid/JiggaPlan-1.0.0.xml.

## 28. Operator: Docker Compose and trusted browser

From exact stable tag v1.0.0 source, copy .env.example to private .env, set initial unique Admin password. Set JIGGAPLAN_DEMO=1 only on fresh fictional setup. docker compose up -d --build ; docker compose ps.

Default bind is 127.0.0.1:8787, volume plan-data:/data. Check http://127.0.0.1:8787/health. To test on another device use only authorized private LAN access. Use approved trusted HTTPS reverse proxy before school deployment; preserve Host header and set JIGGAPLAN_ALLOWED_HOSTS. Do not bypass certificate validation.

For iPhone, open actual trusted Hub URL in Safari; successful sign in and sync. HTTP LAN can support currently loaded page, not guaranteed offline reload. Physical Safari remains a gate. Android also requires normal certificate trust.

Stable APK: verify exact official file/checksum; if using authorized developer tools, adb install -r JiggaPlan-1.0.0.apk. Stable package org.team6344.jiggaplan is separate from Lab package. Do not uninstall or clear queued edits to fix signing.

## 29. Operator: backups and upgrades

Settings > Backup and restore > Export Hub JSON produces portable planning data only; no credentials, full configuration or file bytes. A season template is planning structure only. Export local queued edits (review copy) is human review material, not automatic import.

Full backup: sync all clients; stop actual Hub, verify stopped and no second process uses volume. Back up entire dedicated appdata with SQLite sidecars and attachments to separate restricted encrypted storage. Use exact version maintenance helper: backup SOURCE NEW_DESTINATION --stopped (source read-only). Validate integrity and stored attachment checks.

Restore only into a new staging directory using prepare-restore BACKUP NEW_STAGE --stopped, preserve current appdata and backup. Helper rotates epoch, revokes sessions and rebinds verified attachments; stale queues conflict. Point stopped container at staged data only after success, test logins, scopes, records and files.

Full commands and trusted HTTPS example in docs/LOCAL-SECURITY.md (included in the documentation bundle). Never use Restore test dataset or Reset sample for ordinary upgrades; portable restore intentionally replaces fictional data and rechecks approvals. Keep same port, appdata, credentials and known signing identity.

## 30. Operator: help when sync or login fails

Orange: verify intended Wi-Fi/private network, Hub URL, /health from authorized device and server running. No external internet needed for local Hub. Sync after reconnect.

Red: read status and conflict panel; compare saved operation with Hub record. If session expired/revoked, reconnect and sign in as original group; preserve local review copies. If access is denied after changed scope, Admin checks role and workspace selection, not another group's password.

Blank APK screen: verify stable app and current matching Hub version, then restart app/device; never clear cached work or uninstall without confirmed backup. Browser working does not prove Android hardware.

If no file appears after upload, inspect Task attachments and connection/quota; do not upload repeatedly. If files disappear after portable restore, it excludes file mapping and content.

If a task remains Waiting after a group finishes, sync both groups, check prerequisite’s current revision and whether review is needed. If uncertain, mentor handles conflict instead of resetting.

[![Review before abandoning stale edit](../screenshots/35-conflict-discard.png)](../screenshots/35-conflict-discard.png)

Review before abandoning stale edit

## 31. Acceptance checklist: prove a student can use it

Admin/Coach prepares a fresh fictional Hub; verify approved network, trusted HTTPS, persistent data, matching client version, group accounts and role permissions.

Hand the student this document and a workgroup device without verbal directions. Student must log in, filter Board, explain lanes, find task, start/check/complete and explain which task is now ready. Coach must review/return and approve real sample evidence; student resubmits.

Test another Student device, Coach device, Android tablet portrait and landscape, iPhone Safari and trusted HTTPS offline reload. Perform a disconnection and concurrent conflict, explicit file transfer, cold restart, full backup and staged recovery drill. Verify nobody enters personal data.

Record Pass/Fail/Blocked and evidence; do not call physical hardware or school deployment verified because a browser test passed. Keep the published 1.0.0 release unchanged while reviewing these documentation drafts.
