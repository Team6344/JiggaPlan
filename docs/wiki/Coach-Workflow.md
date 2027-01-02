# Coach Workflow
Runtime 1.0.0 · 2027.1.0 documentation edition · [Manual](https://github.com/Team6344/JiggaPlan/blob/main/docs/training/OPERATIONS-MANUAL.md)
## Coach: build the planning structure

Sign in as Coach, then Planning > Configure season, subteams and projects. Admin uses Settings instead. Select + Add Season, then + Add Workspace for workgroups, and + Add Project in the season. Use plain names students recognize.

Recommended example workspaces: Strategy/Scouting, CAD, Mechanical, Electrical, Programming, Business, Fundraising, Marketing/Outreach. Projects are meaningful deliverables inside your season, e.g., Practice robot or Pit & outreach. Define only what your team actually uses.

The committed task list is work that needs completion. Keep optional ideas as ideas (advanced option), not a false ready task. Keep the team's calendar and school REQ separate.

Admin must assign student scope to new workspaces. Student receives tasks in checked workspaces, not all project data as an edit right.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/09-technical-student-view.png)
## Coach: create a task that a student understands

1. On Board choose season, workspace, project and + New Task.

2. Give a short clear task title, due date, What done looks like, and checklist. Each step describes something that can actually be checked.

3. Select appropriate prerequisite tasks. No cycle: if A needs B, do not also make B need A. Use the advanced scheduling options for start/duration, resource availability, milestones and blockers.

4. Choose workspace-team, eligible account or Unassigned. Assignment does not grant workspace permission. Use formal review when Coach needs to verify the completed work.

5. Save and sync; inspect the student view and dependency arrows. If students cannot explain what Done means, improve the criterion rather than adding more steps.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/05-student-checklist.png)
## Coach: approve or return work

1. Open Review and select a submitted task. Check the real acceptance criteria, checklist and exact current prerequisite revisions. Evidence file presence alone does not make work correct.

2. Select Approve when verified; or Return for correction with a specific reason. Use a separate Coach account rather than impersonating the workgroup.

3. Sync, confirm lane change, verify downstream tasks. Changing a prerequisite can invalidate a dependent approval. Check again instead of relying on an old green indicator.

4. Open Details & history for revision history (latest 100); use Load history when connected. Formal approval records the local account action; it is not a school qualification or certified signature.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/11-coach-review.png)
## Coach: change dates or owners for many tasks

Use Board filters, then Bulk edit tasks. Select unfinished, committed visible tasks (up to 200). Choose due date set/clear/day shift, eligible owner, or same-season project. Select Review selected changes, inspect old/new values, and Apply bulk changes.

The Hub checks every selected revision and commits the whole batch or none. Completed/reviewed/optional ideas and related protected tasks cannot be changed this way. It does not change prerequisites, evidence, checklist, completion, start dates or seasons.

Requires connection; no offline queue. If a connection drops after Apply, sync and inspect or retry the exact same review before starting another batch. Do not assume the write failed.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/12-coach-bulk-preview.png)
## Coach: reuse a season without overwriting the old one

Planning > Season templates (Admin: Settings). Pick source active season, Kickoff or Competition anchor and original date. Export season template JSON. Pick the file, unique new season title and new date for the same anchor. Preview new season and inspect counts/date shift; confirm creation separately.

Dates move by the same offset. New season has fresh IDs, unassigned tasks, unchecked checklist and no past approval/evidence/attachment/credential data. Old season and history stay intact.

Admin must explicitly update account workspace scopes or named custom views for the new IDs. Do not restore a test dataset for routine season rollover.

[Full-resolution screenshot](https://github.com/Team6344/JiggaPlan/blob/main/docs/screenshots/13-coach-season-template.png)