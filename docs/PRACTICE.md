# Coach-led fictional practice

JiggaPlan Lab Beta 2 has no real student or sponsor records. All examples are
fictional. A local account alias is a test role, not an individual identity or
attendance log.

1. Admin sets season, project and subteams, adds fictional lead and mentor
   accounts, then verifies the local Hub connection from two devices.
2. CAD lead opens Concept decisions. Document alternative bracket concepts,
   criteria and rationale; Submit for review. Mentor opens submitted record,
   reviews and approves or Return for correction with a reason.
3. CAD's drawing task includes rev A, dimension/tolerance acceptance criteria
   and checklist. Link the decision as a prerequisite. The drawing requirement
   records the criteria; inspection records can link it as prerequisite or
   traceability. Start the drawing task when ready, tick its checklist, then submit formal review. Mentor approves the drawing and requirement.
4. CAD submits the drawing-revision handoff to Mechanical, linked to approved
   prerequisites. Mentor approves; Mechanical sees incoming handoff and
   creates/updates fabrication work independently. A new drawing revision or
   correction resets the edited record to draft and can invalidate downstream
   approval.
5. Mechanical opens Ready fabrication, taps Start task, checks each item directly, and taps Complete task. No separate mentor approval for ordinary tasks; handoffs, inspection and release still require formal review. Inspector prepares the Test record with observed practice
   evidence; if it fails, Return for correction and use the correction handoff
   to CAD. No fictitious measurements are permitted in actual team records.
6. Mentor approves the independent inspection evidence when genuinely complete.
   Practice release gate can approve only after its linked drawing, fabrication
   and inspection prerequisite revisions are approved. A later change/review
   return invalidates dependent green status.
7. Test a disconnect: on device A edit a record offline; on device B edit the
   same record and sync. When A reconnects, review its conflict and manually
   re-enter the desired change on the latest revision. Never simply overwrite
   the current record. For independent records, both should converge.
8. Before a meeting use dashboard/meeting Before items to prepare; During
   update work and decision records; After record reviewed handoffs and
   blockers. Repeat the exercise in the fictional fundraising campaign and
   readiness project. These are generic workspaces, not student evaluation.
9. Export Hub JSON and verify restore on an isolated test instance. Restore
   returns prior approvals to submitted status for fresh mentor review and
   puts old-epoch device operations into conflict.

**Board:** Waiting, Ready, In progress, Review, Done. Ideas are outside committed work. **Audit states:** Draft, In progress, Submitted (mentor review), Returned (correction),
Approved (authoritative exact revision), Needs-review (old approval invalid),
Queued (pending Hub acknowledgment), Cached-approved (last known offline,
not a current release decision). Lead cannot formally approve mentor-reviewed work, but can complete an ordinary task in its own workspace.
Admin/Mentor formal approval and ordinary task readiness are enforced server-side. A queued action cannot turn
the role green. Gate readiness is a planning aid, not inspection or safety authorization.

For task/requirement traceability use Related records (non-gating) and Required
prerequisites (gating). If a review depends on evidence, link it as a
required prerequisite. Cycles are rejected. All prerequisite checklist items
and blockers must be resolved; acceptance criteria must be recorded.
