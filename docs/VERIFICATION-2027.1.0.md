# Documentation evidence — private staging

## Passed
- Exact 1.0.0 release source and signed APK from the existing authorized artifacts. Source ZIP SHA-256 c1420ccb10bea8941df6e3dfdd0cf78995942b2e25e9fab27774928492babac6; unchanged APK SHA-256 298ff987bbcab0a4f1e92c359ee2a039fca3748cf8e0139b761d4a03be0a2b8c. 12 matched web assets in the original APK; no differences. No runtime code, signing identity, version manifests or image tags changed.
- Original production test suite: 50 total, 45 pass, 0 fail, 5 skipped because exact legacy migration fixtures were not supplied (Beta 1/2/4/13/14).
- Actual production 1.0.0 Node SQLite Hub on loopback with fictional demo only; Chromium UI walkthrough: Admin creates an Electrical Student account, CAD completes drawing, Mechanical receives unlocked task and completes bracket, submits fit check, Coach returns with reason, Mechanical starts/resubmits, Coach approves, same-record offline edit vs newer Hub edit produces red conflict and explicit compare/discard. 1440×1000 desktop, 1280×800 landscape, 800×1280 portrait and 390×844 phone-width browser. Browser automation output recorded in tests/training-browser.log; screenshot script in docs/training/training-captures.py (requires separate isolated source copy and browser).
- 21 new actual screenshots, 17 existing release screenshots, 3 labeled composite crops and one topology diagram. No live credentials, student data, or actual parts. PDFs: 33-page indexed manual, 8-page quick reference, 15-page setup guide, 1-page checklist. Manual page rendering visually checked; final closeup controls checked. The guide references exact UI labels and explicitly distinguishes the physical tests still needed.

## Pending (do not claim passed)
- Real Fire Android portrait/landscape, picker/download, Safari and approved private trusted HTTPS behavior; actual Unraid template import, persistent appdata mount and backup/restore drill.
- An unfamiliar high-school student completes the practice workflow without verbal coaching; a mentor independently follows operator onboarding.
- School IT data/privacy deployment review and approval. Workspace filters are not confidentiality barriers.
- No runtime code change, issue edits, live Hub interaction or real student data. No new APK/container version. 2027.1.0 is documentation-only.

## Reproduce
Use the original 1.0.0 source directory in an isolated disposable workspace. Run `npm test`. For new captures install Python Playwright and a supported local Chromium binary; specify `JIGGAPLAN_DOCS_WORKDIR` (parent containing the disposable source copy named src) and `CHROMIUM_PATH`; run docs/training/training-captures.py from the package. The script uses in-memory local SQLite, fictional test accounts, and exits the temporary server. No production connections.
