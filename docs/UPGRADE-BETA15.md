# Upgrade an existing Lab to Beta 15

This is the 1.0 release candidate for fictional home-Lab testing, not
production promotion. No reset, new account provisioning or uninstall is
necessary for the normal same-signer Lab update.

1. **On every tablet and browser**, Sync now and confirm no outstanding
   queued/conflicted edits. Export local review copies for any unresolved
   edits before changing the Hub. Never abandon unsent work to speed up an update.
2. Stop the existing Hub container. Make a complete, verified backup of its
   dedicated appdata path, including SQLite, sidecars and attachment directory.
   Follow [local security and recovery](LOCAL-SECURITY.md) using the currently
   installed matching image. Do not operate on a live database.
3. In Unraid edit the existing Docker container's **Repository** to
   `ghcr.io/team6344/jiggaplan:0.0.1-beta.15` once the exact prerelease image
   is published and verified. Keep the existing host port, `/data` binding,
   environment settings and appdata directory. Never point two running Hubs
   at one database.
4. Apply/start the Hub. Visit `/health` and check matching version/status,
   sign in using your existing account, verify workspaces, planning records,
   alert state, attachment quota and access to known test files.
5. Update the signed Lab APK in place on Android. Use the existing signing
   identity and the matching Beta 15 artifact. Browser users reload the Hub
   app after the upgrade; use the same origin (scheme/host/port). Verify cached
   views and sync. Do not clear browser or tablet data if a queue exists.
6. Run the [candidate acceptance checklist](RELEASE-READINESS.md) using fictional
   practice data. Report exact client/Hub versions, role and issue behavior;
   do not upload real appdata, credentials or student information.

If a rollback is necessary, stop Hub and preserve the current volume and backup.
Use the matching previous source/image and compatible backup; if clients
interacted with a newer dataset, use the staged restore procedure to rotate
the epoch and require explicit reconciliation. Never silently replace a running
SQLite DB or repoint active clients to an old epoch.

### Production transition is a separate decision

Beta 15 keeps the existing JiggaPlan Lab package and orange LAB identity for
in-place testing. The future 1.0 production APK will be distinct from the Lab
package/name/icon, not a disguised Lab update. Before switching apps, sync
all Lab queues, confirm Hub data and backup, and use the production app's
new login/address with a fresh client cache. There is no automatic transfer of
pending Lab edits or tokens to the other package. Publicly promoting 1.0.0
requires maintainer acceptance of the tested build and deployment readiness.
