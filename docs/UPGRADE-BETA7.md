# Lab Beta 7 upgrade

Sync and resolve pending operations first. Export a backup, stop the old container, and back up the existing /data directory. Change only the image tag to ghcr.io/team6344/jiggaplan:0.0.1-beta.7. Keep ports, credentials and volume mapping unchanged. No reset or import required. Use matching web interface and separately tested Android APK. If rollback is needed, stop the container and restore the pre-upgrade backup while using the previous image.

The server schema and operation API are unchanged; checklist operations retain the original per-operation revision checks.
