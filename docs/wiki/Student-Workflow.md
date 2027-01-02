# Student Workflow
Runtime 1.0.0 · 2027.1.0 documentation edition · [Manual](https://github.com/Team6344/JiggaPlan/blob/main/docs/training/OPERATIONS-MANUAL.md)
## Pick your role and device

Student: one tablet per workgroup is fine. Sign in to the assigned group account, not Coach or Admin. A Technical Lead or Business Lead can have several workspace checkboxes chosen by Admin.

Coach: use a separate account with all planning and review rights. Formal approval records a local account action; it is not a certified signature or safety credential.

Admin: manages accounts, custom views, audit, storage and backups. Preview student view helps check visibility but is read-only. Test a real Student login to verify editing.

Android: stable JiggaPlan uses the clean icon; Lab has orange LAB band. Browser: visit the private Hub URL supplied by the mentor. On an iPhone use Safari; trusted HTTPS is required for durable browser offline shell caching. All clients need an initial online sign-in and completed sync.

Do not improvise the URL, create another Hub, or share group password outside the workgroup.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/10-business-student-phone.png)
## Sign in and confirm connection

1. Open JiggaPlan or the team Hub address in the browser. Android asks for Hub address; enter the exact address and port given by the mentor. Browser uses the address already opened.

2. Enter the Local account alias and Password given to your group. Tap Sign in.

3. Wait for status to say Hub confirmed and 0 queued. If sign-in fails, confirm the account and approved network with the mentor. Initial sign-in requires the Hub.

4. Confirm the group name, correct season and workspace. Do not continue on an Admin account. Sign out before switching on a shared tablet. Use one active tab per account per browser profile.

5. The Android and browser versions share the same local Hub; no Bluetooth pairing or cloud account is needed.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/38-sign-in.png)
## Learn the five Board lanes

Waiting: prerequisite, blocked resource, or other dependency still needs to be addressed. Open the task to see why. Ready: prerequisites are satisfied; start the task. In progress: work started; complete its checklist. Review: Coach must inspect the evidence and approve or return. Done: confirmed valid completion or approval for the current revisions.

The Board is not a competition against other students. If all a student has is waiting work, ask the workgroup lead or Coach what to do next.

A warning or changed prerequisite can make a previously confirmed task need another review. Do not treat archived, unconfirmed or stale work as done.

Choose Next up to open suggested work, or tap a card. All views use the same task records; the same task is not a second task on Timeline.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/01-coach-board.png)
## Find your own work

1. Select the season, Workspace and Project at the top. A selection filters what you see; it does not move the actual task.

2. Tap Search task names; type a few words. Tap Clear to reset the search. If the board looks empty, check season, workspace, project and search first.

3. Tap My Work for assignments, shared workspace tasks, unassigned eligible work and progress. A task may be owned by the Workspace Team, an eligible account or Unassigned.

4. Use Board for movement of work; use My Work for your group’s priorities. If a task is outside your assigned workspace, you can view dependency context but not edit it.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/06-student-my-work.png)
## Read a task before you start

1. Tap a card. Read its title, owner, dates and What done looks like. This is the acceptance criterion, not optional advice.

2. Read Waiting on. A prerequisite marked Done · not blocking is confirmed. If a prerequisite is missing, not done or pending sync, don't bypass it.

3. Read Holding up or Next tasks. This tells you whose work becomes possible after you finish.

4. Do not simply tick checkboxes or supply fake evidence for real work. Ask the mentor if a check is unclear. In a practice Hub, use explicitly fictional results.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/23-drawing-in-progress.png)
## Start, check, complete

1. Open a Ready task, tap Start task. The lane becomes In progress after synchronization.

2. Perform the actual work. Tick a checklist item only after doing it; sync each item as needed. The completion button stays disabled until checklist and prerequisites are ready.

3. When the last step is checked, select Complete task (ordinary task) or Submit for review (review-required task).

4. Wait for Hub confirmed and 0 queued; verify the card moved to Done or Review. Opening a task or its checklist does not automatically make it Done.

5. A queued action is saved locally, not confirmed by the Hub; dependent tasks must wait for confirmation.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/39-complete-checklist-controls.png)
## When work needs Coach review

1. Open an In progress review-required task. Complete the checklist and add the agreed non-sensitive evidence.

2. Tap Submit for review. The card moves to Review after Hub confirmation.

3. Coach checks real work against acceptance criteria and prerequisite revisions. A formal review is separate from ordinary task completion.

4. If Coach chooses Return for correction, read the reason in the task history. Tap Start task when the corrected work is ready to resume, correct actual work, recheck and submit again.

5. Do not approve your own task as a Student. Do not mark it complete a second time because Coach is waiting to inspect it.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/41-submit-for-review-control.png)
## See which task is holding up another

Open a task and inspect Waiting on and Holding up. Cross-workspace context is intentionally read-only; a CAD drawing can unlock a Mechanical bracket task without giving CAD authority to edit Mechanical.

Choose Board or Flow from task navigation as available to locate the same task. In Flow, tap Focus on a task to isolate its connected work. Tap Fullscreen, then Fit; zoom/pinch or pan to read the graph. Exit fullscreen to return.

Arrows point toward dependent tasks. Dashed cards are out-of-scope context. If a card is blocked, trace arrows backward before trying to start it. A card in another group is not permission to change its checklist.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/03-student-dependency-flow.png)
## Read the Timeline

Tap Timeline. Select the same season/workspace/project, use date start and end fields and Apply dates (or Today), scroll horizontally to see later dates. The task name is linked to task detail.

Look for tasks running in parallel: wiring and software, for example. A due date or dependency/resource warning is a planning signal, not an automatic scheduler or assignment.

Ask Coach about overdue or approaching due date indicators. Do not change a date to hide late work; resolve real blockers and agree revisions first.

This is a planning tool, not your team calendar. Meetings stay in the existing calendar, procurement in the school's REQ process.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/04-cad-timeline.png)
## Alerts and handoff between groups

Open Alerts near the top. Read newly assigned work, unblocked tasks and approaching deadlines. Mark read after finding the work if controls are available. Alerts are shared by account, so another tablet signed into the same group may change read status.

Alerts synchronize from the Hub. They are neither push notifications nor proof someone physically inspected work. If alert count differs across devices, confirm same account and successful sync.

To hand off a finished task, complete/submit it and wait until confirmed. Tell the next group the exact task title and inspect the downstream Ready state.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/07-shared-alerts.png)
## Files: attach useful evidence, not private information

1. Open a synced, unreviewed task in your workspace. Tap Task attachments. Select Choose attachment file and choose one allowed file: PDF, JPEG/PNG or UTF-8 TXT.

2. Tap Upload selected file. Wait for confirmation, reopen Task attachments and verify filename appears.

3. Select the explicit download control to save a copy. Android uses system document picker/save; browser uses downloads. Do not assume file bytes exist on the tablet offline.

4. Files cannot queue offline. If the transfer failed, inspect the latest file list before retrying; do not create duplicates. Return reviewed work before changing attachments. Ask mentor if a file is not trusted.

Default maximum 10 MiB/file, 1 GiB total, 12 files per task; Admin may change configured limits. Format checks are not malware scanning. Never upload personal or confidential files.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/08-task-attachments.png)
## Work offline without losing your edit

Connectivity border: orange = Hub unreachable; red = sync error/conflict/access issue. The status text and queued count matter, not just color.

Before leaving Wi-Fi/local network, sync and confirm the current plan. Android bundles the app shell. Browser needs trusted HTTPS and one successful load/sync for durable offline shell; LAN HTTP reload is not guaranteed. Safari may evict cache.

Offline ordinary edits save in the local queue. Work on independent tasks; one pending operation per record except ordered checklist edits, which can queue. Do not try to complete dependent work while prerequisite updates are unconfirmed.

Tap Sync now when back on the private network. Foreground sync attempts also occur on edits, reconnect and every 15 seconds in planning views (not Settings/Planning). No background sync guarantee.

Never clear app data, reinstall, discard cached work or switch Hub origin to fix sync. Export review copy with mentor if needed.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/17-offline-queued-edit.png)
## Reconnect and resolve a conflict

If two offline tablets edit the same record before reconnecting, the first valid revision accepted by the Hub becomes current. A stale operation becomes a conflict rather than silently overwriting the Hub.

1. Rejoin the correct network, tap Sync now. Red border and conflict count mean review is required.

2. Tap Review conflict. Compare Saved operation and Current Hub record with Coach: what was changed, what is already saved, and which work is still needed?

3. Only abandon the stale saved operation when you intentionally choose to do so: tap Discard stale operation. This opens the current Hub task. Do not discard if you have not captured useful details from the old edit.

4. If a change is still needed, manually edit the current task and resubmit against its current revision. If approvals were affected, inspect work and prerequisites again.

5. Sync and confirm 0 queued and 0 conflicts. Do not reset the dataset or make blind duplicate edits.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/40-conflict-compare-fields.png)
## Practice session: start with the bracket

Mentor: use a fresh fictional practice Hub with demo enabled, not production. This sample is built in. Create CAD Student, Mechanical Student and Coach accounts; assign the correct workspaces. Never reset live data for training.

CAD: sign in, select Practice season and CAD. Open Finish bracket drawing. Sketch practice bracket is Done; Add dimensions already checked in the sample. Check revision after reading the practice criteria. Complete task and sync.

Mechanical: sign in on a separate device, select Mechanical. Sync and verify Make practice bracket changes from Waiting to Ready. Start, check Find practice material and Check drawing, then Complete task.

Coach: inspect the same confirmed progress on the Coach Board. A separate CAD task must not change Mechanical permissions.

No real material processing or robot operation is required in this software exercise.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/26-mechanical-ready.png)
## Practice session: review, correct, reconnect

Mechanical: open Check bracket fit after bracket completion; Start task, check Check fit and Write result (fictional observations only), then Submit for review. Coach sees it in Review, inspects sample evidence, and chooses Return for correction with a training reason.

Mechanical: sync; reopen returned task, correct fictional observation, start/resubmit. Coach approves only after verified revisions. Programming task Review practice test results also depends on the mock bench and software plan.

Disconnect one tablet and make a fictional ordinary edit. On another device use a different task first, then try a same-record conflict with Coach supervising. Reconnect; compare, discard intentionally if appropriate and re-enter reviewed work.

Pass: each group can find, complete and hand off work, review actual status and explain that queued does not mean Done, without an adult pointing at every button.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/30-return-for-correction.png)