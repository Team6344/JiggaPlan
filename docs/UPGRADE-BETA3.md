# Beta 3: web-only home testing

## Upgrade the existing Hub without losing anything
1. Sync all clients and resolve pending operations/conflicts. Export Hub JSON
   from Settings; this does not include accounts. Stop the old Unraid
   container and back up its full private appdata directory, including
   SQLite/WAL/SHM. Keep a separate stopped snapshot.
2. Edit the existing Unraid container. Change only the Repository tag to
   `ghcr.io/team6344/jiggaplan:0.0.1-beta.3`, keep its port, password and
   /data path, and apply/start. Open the same private IP and port in the browser.
   Refresh browser tabs to load the new interface. The update itself never
   deletes existing data.
3. Use **browser only** for Beta 3, including the Fire tablet. The unchanged
   Beta 2 APK still has the older interface; do not use it for Beta 3 sample edits.

## Replace fictional old records with simpler demo
1. Sign in as Admin. Open **Settings** → **Replace demo with Beta 3 sample**.
2. Click **Export current data before reset**, save the JSON and confirm
   you have saved it. This captures the current records and history.
3. Enter `RESET SAMPLE DATA` and click **Reset to Beta 3 sample data**.
   This is an intentional, irreversible replacement of all prior live work,
   record history and acknowledged operation IDs; do this only to your
   fictional home-test dataset. The server refuses a changed dataset since
   the exported revision, so export again if required.
4. The new demo contains 15 task records, eight workspaces, two projects,
   and one season, with dates relative to the server's current date. Done and
   in-progress seed examples are fictional, not actual work or mentor
   approvals. Existing local accounts and standard workspace IDs remain;
   custom workspace IDs/names are retained for assigned leads. Old queued
   operations from other devices must be reviewed because the dataset epoch
   changes. Do not reapply stale edits from the previous fictional demo.

New empty databases with `JIGGAPLAN_DEMO=1` get only the new demo automatically.

## Undo/rollback
Stop the container, preserve a copy of current data, restore the **full stopped
old database snapshot** to the same original appdata path, and then switch
the container tag back to Beta 2. JSON restore is an alternative for records
only and requires fresh approvals; it is not a full account/session backup.

Keep HTTP local to a trusted home LAN, unique lab credentials, and use no
student/sponsor PII. Physical Unraid and phone/tablet devices are validated
by their owner, not assumed from browser viewport tests.
