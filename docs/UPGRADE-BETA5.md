# Beta 5: Student workspace views and User Audit (web only)

## Upgrade
Sync devices, export Hub JSON and stop the old Unraid container; privately
back up its full appdata directory. Change only the Repository tag to
`ghcr.io/team6344/jiggaplan:0.0.1-beta.5`; keep port, password and /data
mapping. Start and refresh the browser. **No reset.** Beta 5 adds local
configuration tables without changing old records, account passwords,
single-workspace permissions, history, epoch or operation IDs. Existing
Beta 2 APK remains unchanged; use the browser.

## Two account types
In Settings → Local accounts → + New account, choose **Student** or
**Mentor**. For a Student, tick one or more assigned workspaces. A Mentor
can review and approve formal work; grant Admin permission only when
needed for configuration and audit. Students cannot formally approve
or manage accounts/views. Use fictional aliases and passwords only.

Optional reusable presets (when existing standard workspaces are present):
- Technical Student Lead: Strategy/Scouting, CAD, Mechanical, Electrical,
  Programming.
- Business Student Lead: Business, Fundraising, Marketing/Outreach.

Select a preset to prefill the checkboxes. Keeping all preset boxes unchanged
links the account to that reusable view (future view edits affect assigned
accounts). Change any checkbox to save an independent exact scope: the preset
selector clears. You can also choose boxes directly with no preset. Existing
single-workspace accounts keep exactly that scope. Settings → Custom views
can create or edit named groups; a view cannot be deleted while any account
uses it. Edit an account to reassign its scope. Board/Timeline and filters
default to assigned scope; cross-workspace dependencies remain inspectable
but not editable outside a student's scope. Admin Preview supports named
views, independent multi-workspace students and single workspaces; preview
is read-only. Server rechecks scope at every mutation so old queued edits
outside a newly revoked scope are conflicts, not silently accepted.

## User Audit
Admin only: Settings → User Audit; choose a fictional account or All users.
See current role/scope, recent task changes (actor, timestamp, task title,
action), and account/view permission configuration changes. Pages of up to
50 are loaded in reverse time order; use Load more or Refresh.
Existing task history is available; prior account permission changes before
Beta 5 cannot be reconstructed. New configuration actions are audited from
this release onward. No passwords, session tokens, individual attendance or
personal tracking. Full private stopped appdata backup is required to retain
local accounts, custom views and configuration audit; Hub JSON is for task
records/history only, not account configuration. A deliberate demo reset
clears task history as documented in Beta 3; the config audit records reset.

Physical owner testing remains required. Roll back by stopping container and
restoring the full stopped Beta 4 snapshot before changing its tag back.
Home test only; trusted LAN, fictional data, no production use.
