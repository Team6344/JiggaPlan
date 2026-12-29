# Bulk task editing — JiggaPlan 1.0.0

Bulk edits are an opt-in Coach/Admin workflow. Student boards are unchanged.

1. Open **Board**, then choose your season, workspace/project filters and task search.
2. Select **Bulk edit tasks**.
3. Check individual visible tasks or **Select all visible** (up to 200). Only saved, committed, unfinished tasks without local pending/conflicted edits are offered.
4. Choose one or more changes: set/clear due dates or shift existing due dates by whole days; assign to each task's own workspace team, unassign, or assign an eligible account common to the selected workspaces; set a same-season project or clear it.
5. Select **Review selected changes**, inspect each task's old/new values, then **Apply bulk changes**. Nothing is sent until Apply.

The Hub validates the signed-in Coach/Admin role, current dataset epoch and all selected task revisions, owner scope, project season and date validity before committing. The complete batch succeeds together or none of the task changes takes effect. If another device already changed a task, sync and review a fresh batch. Review/submitted and completed tasks, prerequisites of reviewed work, archived tasks, and optional ideas are protected from this operation. Return reviewed work individually if it really needs to change. The workflow never bulk-completes, approves, deletes, moves tasks between seasons, or changes dependencies, evidence, existing checklist progress or start dates. Setting due dates earlier than planned completion may show the existing timeline warning.

Bulk changes require an online Hub. They are not queued for offline execution. If the connection drops after Apply, the result is uncertain; reconnect and retry the **same** review before starting another batch or sync and inspect the board. A retained operation ID makes repeat submissions of that exact batch idempotent. Each changed task gets an ordinary revision and a bulk-edit audit event; normal synchronization and Hub-managed alerts distribute the committed change. A no-change task is not revised.

Tests cover a generated 96-task fixture, API authentication and atomic conflicts. The separate optional browser test uses the private synthetic planning fixture:

    CHROMIUM_PATH=/path/to/chrome-headless-shell PLAN_TEST_BACKUP=/path/to/synthetic-plan.json node --experimental-sqlite tests/bulk-tasks-browser.mjs
