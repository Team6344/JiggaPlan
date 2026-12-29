# Move from JiggaPlan Lab to stable 1.0.0

JiggaPlan 1.0.0 promotes the accepted Beta 15 function set, with a separate
production package/name/icon and matching Hub/image version. The stable software
release is not school deployment or security approval. Use approved non-sensitive
planning information on an authorized private LAN; practice with fictional data.

## 1. Preserve the existing Lab data

1. On every Lab tablet and browser, **Sync now**. Confirm no unresolved queued
   edits or conflicts. If a device is unavailable or holds unsent work, retain
   its Lab app/cache and export review copies if possible. Do not abandon edits.
2. Stop the existing Hub. Make a verified backup of the complete dedicated
   appdata directory, including SQLite and attachments. Follow the
   [local security and recovery](LOCAL-SECURITY.md) procedure with the currently
   installed matching image. Keep that backup on separate, restricted storage.
3. Edit the existing Unraid container's **Repository** to
   `ghcr.io/team6344/jiggaplan:1.0.0`. Keep its port, `/data` mapping,
   unique credentials and environment variables. The existing container may
   remain named JiggaPlan-Lab; this is not the Android package identity.
   Do not run two Hubs against the same appdata directory. No reset, restore
   or fresh database is needed for a normal upgrade.
4. Start Hub, check `/health` for version 1.0.0 and successful status, verify
   previous account scopes, task records, alerts, and test attachment access
   and limits from a browser. The prior database and files remain on the same
   persistent volume.

## 2. Install and connect the stable clients

- Browser: reload at the same trusted Hub origin (scheme/host/port). Use one
  active tab for an account in a browser profile. Avoid clearing cached data
  while a queue exists.
- Android: install the matching signed **JiggaPlan 1.0.0** APK and verify the
  release checksum. Stable package `org.team6344.jiggaplan` has the clean
  JiggaPlan icon and name. Lab package `org.team6344.jiggaplan.lab` keeps its
  orange LAB identity and can remain installed alongside stable.
- Open stable, enter the existing Hub address, sign in with the existing
  workgroup or Coach/Admin credentials, and Sync now. This is a fresh local
  device cache; Lab's offline queue, cached credentials and token **do not**
  automatically migrate. The Hub remains authoritative. Do not remove Lab
  until every device's prior pending work is confirmed, the stable client
  is verified and backups are retained.
- Future stable updates use in-place installation with the same stable signing
  identity. Do not uninstall to work around any signature mismatch.

## 3. Deployment-specific verification

Follow the [release and deployment checklist](RELEASE-READINESS.md) and test
actual Android document picker/save, iPhone/browser HTTPS, multi-device sync,
scope and prior-volume recovery in the deployment environment. No school
permission is implied by release acceptance.

If rollback is necessary, stop Hub, retain the current appdata and prior verified
backup, and use the matching prior image/compatible backup. If clients have
interacted with the newer data, prepare a staged restore with a new epoch and
explicit reconciliation. Never swap a running SQLite database or silently
repoint active clients to an old epoch.
