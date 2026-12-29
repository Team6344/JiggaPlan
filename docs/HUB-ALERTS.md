# Shared local Hub alerts (JiggaPlan 1.0.0)

Alerts and their read status belong to the **local account**, not the browser
or tablet. A shared workgroup account shares notifications and acknowledgements;
read status does not identify the individual student who tapped it.

- During upgrade each existing account gets a baseline of the already-present
  tasks, without sending a burst of historical alerts or changing task history.
  The Hub detects subsequent assignments, newly unblocked tasks, and due-soon
  or overdue transitions even if no device for that account is connected.
- Deadline evaluation uses the Hub's calendar day, not each tablet's clock.
  Set the optional JIGGAPLAN_TIME_ZONE Hub environment variable to an IANA
  time zone (for example America/Detroit) if the container's time zone
  differs from the shop. Otherwise the server's local time zone is used.
  Date-only transitions are evaluated when an account syncs or the Hub processes
  an authoritative change; there is no internet, push service, or background
  notification delivery.
- Read acknowledgements are locally durable, monotonic and idempotent. Offline
  devices show the last confirmed feed; reading while offline queues the event
  IDs for the next connection. A new assignment or deadline transition has a
  new event ID; stale acknowledgements cannot mark it read.
- The Hub only returns the authenticated account's currently relevant scoped
  alerts. Scope or dataset changes establish a new baseline, revoke old feed
  entries, and discard stale queued acknowledgements. Older Hub versions do not
  advertise the shared-alert capability, so upgrade the Hub before the APK.
- The SQLite alert state is included in a stopped-volume backup. A portable
  dataset restore or prepared full-volume restore rotates the dataset epoch;
  alert history/read state resets to the new baseline.
- The former Beta 12 per-device alert cache is no longer authoritative and
  is neither uploaded nor imported.
