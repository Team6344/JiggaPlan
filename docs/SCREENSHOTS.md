# JiggaPlan visual workflow guide

[Back to README](../README.md)

These are **actual JiggaPlan 1.0.0 production web-interface browser captures**, from a throwaway local Hub, not UI mockups or physical tablet photographs. The 96-task practice dataset uses fictional progress, sanitized example season/event names and fictional accounts. The stable app shows its release number; separate Lab builds retain the orange **LAB** launcher ribbon and Lab identity. No real student, sponsor, credentials or confidential team records appear.

Click any screenshot to open its full-resolution image. Layouts adapt to the tablet or browser size; the examples show desktop, 1280×800 landscape, 800×1280 portrait and 390×844 phone-width browser viewports.

## 1. Find and track the work

**Coach / all assigned areas:** Choose a project or workspace, sort tasks and see the five lanes. The next useful task, checklist progress, due dates and dependency blockers are visible on the Board.

[![Coach Board showing waiting, ready, in-progress, review and done lanes](screenshots/01-coach-board.png)](screenshots/01-coach-board.png)

**Student / CAD workspace:** A student workgroup's Board is automatically scoped. Students do not get Coach planning or Admin settings controls.

[![Scoped CAD student Board](screenshots/02-cad-student-board.png)](screenshots/02-cad-student-board.png)

**Dependency Flow:** Focus a task, then use Fullscreen and Fit to inspect upstream and downstream relationships. Dashed cards are other-workspace context, not editable work. Arrows point toward dependent tasks.

[![Fullscreen dependency Flow focused on a CAD task](screenshots/03-student-dependency-flow.png)](screenshots/03-student-dependency-flow.png)

**Timeline:** Filter by project or workspace and change the date range to inspect work planned in parallel. Task names stay visible when scrolling horizontally.

[![CAD timeline with planned work and milestones](screenshots/04-cad-timeline.png)](screenshots/04-cad-timeline.png)

## 2. Workgroup tablet workflow

**Open a task:** Read the acceptance criteria, owner, checklist and prerequisites. Tick steps as work is completed; the Hub confirms the revision after synchronization.

[<img src="screenshots/05-student-checklist.png" alt="Student task detail and checklist" width="560">](screenshots/05-student-checklist.png)

**My Work:** See assignments to the signed-in account, its shared Workspace Team tasks, work that is waiting or due, and progress in the current filtered view.

[<img src="screenshots/06-student-my-work.png" alt="Student My Work and confirmed progress" width="560">](screenshots/06-student-my-work.png)

**Alerts:** Account-level notifications are saved by the local Hub. Read status is shared when the same account signs in on another device.

[<img src="screenshots/07-shared-alerts.png" alt="Shared local account alerts" width="560">](screenshots/07-shared-alerts.png)

**Attachments:** Select and upload a permitted file while connected. Explicit download and removal controls appear on eligible files. Files remain on the Hub until someone downloads them; they are not automatically queued offline or cached with tasks.

[<img src="screenshots/08-task-attachments.png" alt="Task attachment list, download and upload controls" width="560">](screenshots/08-task-attachments.png)

## 3. Multiple workspaces and smaller screens

**Technical student lead:** A workgroup may cover several workspaces. Technical lead sees the assigned robot-related work, retains workspace and project filters, and has normal student permissions.

[![Technical student lead Board with multiple assigned workspaces](screenshots/09-technical-student-view.png)](screenshots/09-technical-student-view.png)

**Business student lead / phone-width browser:** A separate workgroup sees Business, Fundraising and Marketing / Outreach. My Work uses the same responsive local Hub interface.

[<img src="screenshots/10-business-student-phone.png" alt="Business workgroup My Work on a phone-width browser" width="390">](screenshots/10-business-student-phone.png)

## 4. Coach review and planning

**Review:** A Coach inspects submitted work, checklist progress, evidence, blocked downstream tasks and revision history before approving or returning the task with a correction reason. Other role permissions are unaffected.

[<img src="screenshots/11-coach-review.png" alt="Coach approval and return-for-correction controls" width="560">](screenshots/11-coach-review.png)

**Bulk edits:** Select unfinished tasks, adjust due dates, assignments or project, then review the proposed changes before Apply. The Hub checks all task revisions and commits the batch together.

[![Coach review of a bulk date shift](screenshots/12-coach-bulk-preview.png)](screenshots/12-coach-bulk-preview.png)

**Season templates:** Export a reusable planning-only template using an anchor date; preview the next season and shifted dates. A distinct new season is created only after explicit confirmation. Existing seasons and account scopes are unchanged.

[<img src="screenshots/13-coach-season-template.png" alt="Coach season template export and new-season preview" width="560">](screenshots/13-coach-season-template.png)

## 5. Admin-only setup and operation

**Local accounts:** Separate Admin and Coach identities manage the Hub and season; shared Student group accounts receive explicitly assigned workspaces.

[![Admin settings list local accounts and their roles and scopes](screenshots/14-admin-accounts.png)](screenshots/14-admin-accounts.png)

**Edit account:** Choose role and one or more authorized workspaces, using a preset or direct selection. Changing scope requires the Hub to verify the new access; workgroup ownership does not grant additional permissions.

[![Admin editing a technical student workgroup's assigned workspaces](screenshots/15-admin-role-scope.png)](screenshots/15-admin-role-scope.png)

**Storage policy and data export:** Admin controls the attachment quota and sees usage. Portable JSON export is not a full system backup: protect the entire stopped appdata volume, including attachment files, as described in the local security guide.

[![Admin attachment storage quota and portable backup interface](screenshots/16-admin-attachment-storage.png)](screenshots/16-admin-attachment-storage.png)

## 6. Offline and reconnecting

A disconnected tablet displays the last confirmed tasks, retains edits locally, and identifies queued changes. Reconnect and Sync now before treating the work as Hub-confirmed. An unresolved conflict requires explicit review rather than silently overwriting another user's accepted work.

[![Disconnected student workspace with a local queued checklist edit](screenshots/17-offline-queued-edit.png)](screenshots/17-offline-queued-edit.png)

## Reproduce the screenshots

The capture script is [tests/release-screenshots.mjs](../tests/release-screenshots.mjs). It starts a temporary isolated SQLite Hub, signs in with synthetic aliases and captures the actual responsive app using Chromium. It loads a supplied practice-plan JSON, fictionalizes example season/event text and never contacts an external Hub. For the 96-task walkthrough shown here, supply the matching 96-task practice-plan export on a local machine; the JSON is not embedded in the screenshots or public source.

```bash
CHROMIUM_PATH=/path/to/chromium \
PLAN_TEST_BACKUP=/path/to/fictional-96-task-plan.json \
node --experimental-sqlite tests/release-screenshots.mjs
```

Requires Node.js (22.13+) with SQLite, Playwright and its supported Chromium. Set `SCREENSHOT_DIR` to keep new captures separate from the checked-in ones. Screenshots validate visual layout and workflow, not physical Fire-tablet or phone hardware, school IT or school deployment approval, or Android document-picker and file-saving behavior. Use only authorized non-sensitive planning information on your own private, approved Hub.

## Student-first documentation edition (2027.1.0)

The app remains 1.0.0. These new local-Hub Chromium captures show the built-in fictional practice sample, and the existing images above show a larger 96-task plan. Full images may be opened at their original size. No actual physical device or student records.

- [Admin board](screenshots/18-admin-board.png)
- [Admin accounts](screenshots/19-admin-accounts.png)
- [Create Electrical Student, before password entry](screenshots/20-new-student-account.png)
- [Custom view editor](screenshots/21-new-view.png)
- [CAD workgroup portrait](screenshots/22-cad-board-portrait.png)
- [Practice drawing before completion](screenshots/23-drawing-in-progress.png)
- [Drawing checks completed](screenshots/24-complete-drawing.png)
- [Drawing confirmation](screenshots/25-drawing-confirmed.png)
- [Newly unblocked Mechanical practice bracket](screenshots/26-mechanical-ready.png)
- [Mechanical task started](screenshots/27-start-bracket.png)
- [Fit check ready for formal review](screenshots/28-submit-fit.png)
- [Coach review controls](screenshots/29-coach-review.png)
- [Coach enters correction reason](screenshots/30-return-for-correction.png)
- [Returned task](screenshots/31-returned.png)
- [Queued offline edit](screenshots/32-offline-queued.png)
- [Red sync error with one conflict](screenshots/33-conflict.png)
- [Saved operation in explicit conflict review](screenshots/34-conflict-comparison.png)
- [Current Hub record and discard control](screenshots/35-conflict-discard.png)
- [Technical student lead landscape](screenshots/36-technical-landscape.png)
- [Phone-width My Work](screenshots/37-phone-my-work.png)
- [Sign in with fictional local alias; password empty](screenshots/38-sign-in.png)
- [Labeled crops of the actual checklist and complete control](screenshots/39-complete-checklist-controls.png)
- [Labeled crops of saved and current record fields](screenshots/40-conflict-compare-fields.png)
- [Labeled crops of dependency and review controls](screenshots/41-submit-for-review-control.png)
- [Illustrative topology diagram (not screenshot)](screenshots/topology.png)
