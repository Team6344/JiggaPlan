# Reusable season templates

Use **Settings → Season templates** as Admin, or **Planning → Season templates**
as Coach. Students do not manage templates. Templates require a reachable compatible
Hub (1.0.0 for stable clients); importing an offline JSON file never modifies or queues changes by itself.

1. Choose an existing active season and choose **Kickoff** or **Competition**
   as the date anchor. Enter the date of that event in the old season. Export
   the template JSON; each planned date is stored as a signed day offset relative
   to that anchor (blank dates remain blank).
2. Choose a template JSON, a unique new season title, and the date of the same
   anchor in the new season. Preview the record counts, anchor shift, and date
   range. A single anchor preserves spacing between tasks exactly; if a calendar
   changes relative to the anchor, revise those dates after creating the season.
3. Confirm creation of a separate new season. New record IDs and linked
   prerequisites, projects, workspaces and other planning relationships are
   generated atomically by the Hub. All prior seasons/history/records remain.
   Repeating the same confirmed preview after a lost response does not create
   duplicates. A changed template, anchor or dataset requires a new preview.
4. The new season opens in the board. An Admin must explicitly update account
   workspace selections or create new custom views for the new workspace IDs;
   existing scopes and group accounts stay unchanged. Coaches cannot modify
   user permissions.

Templates are versioned portable JSON with template-local aliases and a 5 MiB
limit. They contain the active planning structure (including planned titles,
descriptions, acceptance criteria, checklist step text, milestones, resource
labels, and linked legacy work if present). Review planned text before sharing
the JSON. Archived records are not copied. Tasks start as fresh drafts, with
checklists unchecked and owners unassigned. Actual completion, blockers, resource
availability state, approvals, prior revision labels, evidence text/references,
attachments, account credentials, assignment aliases and historical audit
events are not included. A new creation is recorded in Hub audit history.

Templates do not replace full Hub backups or portable dataset exports. They
cannot reset, restore, or overwrite an existing season. An invalid alias, date,
reference, dependency cycle, title collision or record/history limit rejects
the entire creation before any record is committed.
