# JiggaPlan 1.0 release-candidate acceptance

Beta 15 is the candidate. This checklist is for the release owner and school
operator, using synthetic records and files. No checked-off physical or school
test is implied by repository screenshots or automated tests.

## Release engineering

- [ ] Confirm matching source commit, signed APK, artifact checksums and
  non-root Hub image digest for this candidate; CI passes.
- [ ] Confirm the package name, label and orange LAB icon remain distinct
  from future production; same signer for existing Lab updates. Preserve
  encrypted signing backup and password separately.
- [ ] Verify real prior-volume upgrade, records, active accounts/roles,
  shared alert state and persisted test attachments without reset.
- [ ] Review exact documentation and genuine screenshots; verify instructions
  describe the actual UI and don't claim untested behavior.
- [ ] No real data, credentials, runtime database, private keys or files in
  the published source or artifacts.

See the specific [GitHub release](https://github.com/Team6344/JiggaPlan/releases)
and [Actions](https://github.com/Team6344/JiggaPlan/actions) for actual automated
results and test limitations. Browser-modeled Android origin/viewport is not
the same as physical Android hardware.

## Physical practice session

- [ ] Upgrade the existing Unraid Hub with the same data mapping; sign in on
  desktop and at least two actual workgroup tablets. Test iPhone/Safari browser
  access and trusted certificate validation.
- [ ] Confirm in-place same-signer Lab APK upgrade and clean startup in both
  tablet orientations; confirm launcher branding.
- [ ] Admin preview is read-only, Coach Planning works, Student edits are limited
  to assigned workspaces. Check own work, cross-team dependency context and
  forbidden actions on an actual non-Admin device.
- [ ] Board/Next up → Start task → checklist → Complete task; Submit for review,
  Coach Approve or Return for correction. Check valid downstream prerequisite
  state, due warnings, Timeline date ranges and Flow focus/fit/pinch/fullscreen.
- [ ] Same-account alert appears on both devices after sync; reading it on
  one synchronizes to the other. Confirm unrelated scope doesn't get the alert.
- [ ] On actual Android: select, upload, download and save a small fictional
  PDF/image/TXT using system document pickers, check bytes after saving, try
  an over-quota file, test offline refusal and access after role changes.
- [ ] Disconnect/reconnect tablets while making ordinary independent edits;
  verify local queue, no false green, offline orange + red real sync error,
  conflict review on competing revisions, no unauthorized stale edits. Use independent devices, not simultaneous same-account tabs sharing one browser profile.
- [ ] Exercise a Coach/Admin bulk edit, a season template preview/create and
  explicit new workspace assignment. Verify existing seasons/tasks remain.
- [ ] Create/reset one Student and Coach credential (8+ chars) and verify Admin
  remains 12+; promotion requests a new Admin-strength password, revokes sessions.
- [ ] Leave actual tablets running for a sustained shop-length session; use
  them intermittently and inspect missed syncs, queue durability, app resume,
  and network recovery. Close/reopen and test offline cache behavior.

## Operator readiness

- [ ] Authorized private LAN only, trusted HTTPS configured and tested for
  Android app trust and iPhone/browser; no exposed HTTP/API, no TLS bypass.
- [ ] Review data access and metadata sharing with school IT. Do not use this as
  a private student-record system; agree on acceptable non-sensitive planning
  information, credentials, device custody, retention and backup access.
- [ ] Stopped-volume backup includes account hashes, audit state, attachment
  bytes; drill staged restore to a new directory, verify integrity and file
  checksums, re-login and reject stale-epoch edits. Original safe backup retained.
- [ ] Test full real-workgroup workflow with fictional data and obtain explicit
  operator/maintainer approval before production deployment.

## Stable promotion (later, explicit approval)

Publish 1.0.0 only after acceptance of the exact candidate's function and
source, with a production package/name/icon separate from Lab. Keep signing
identity stable for each package; verify package and certificate before release.
A packaging/branding/version-only promotion must be documented and checked
again; do not sneak extra feature changes into a stable build. Retain the Lab
release, tag, source and history. Stable deployment requires fresh production
sign-in/cache: sync and back up existing work first. No public production APK
or stable promotion is implied by completion of the candidate.
