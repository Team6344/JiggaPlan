# Installation and first connection

**JiggaPlan 1.0.0.** Use only approved non-sensitive planning information on
an authorized private LAN. Start with fictional practice records and use trusted
HTTPS before school deployment. Never expose the Hub directly to the Internet.

## 1. Install a local Hub

One Hub owns the SQLite database and attachment directory. Every workgroup
tablet connects to the same Hub over the shop/home network; clients can keep
their last synchronized planning snapshot and ordinary queued edits offline.
Do not run two Hub containers against one appdata volume.

### Unraid

Follow the [Add Container guide](UNRAID.md). It includes the image tag, port,
persistent appdata path, UID/GID and first login. This is the recommended path
for Team 6344's existing Unraid installation. For an update, use the
[upgrade checklist](UPGRADE-1.0.0.md) instead of creating another empty Hub.

### Docker Compose (source)

From the exact stable source checkout (tag `v1.0.0`), copy `.env.example` to `.env` and
set a unique 12–128-character initial Admin password. Store this file privately
and never commit it. The included Compose file builds the Hub from that source.
Defaults publish port 8787 to localhost only, retain data in the `plan-data`
volume mounted at `/data`, and seed fictional practice records only on the
first initialization. Set `JIGGAPLAN_DEMO=0` before first startup for an empty
practice installation.

```sh
docker compose up -d --build
docker compose ps
```

Check `http://127.0.0.1:8787/health` for a successful health response and the
matching app version. For a home-only network test from another device, bind
`JIGGAPLAN_BIND` to the intended private LAN interface and limit network access;
for trusted HTTPS configure an authorized proxy. See [network guidance](NETWORK-AND-OFFLINE.md).
A source build is not a substitute for using the exact tested released image
and keeping a verified backup.

## 2. Open the client

**Browser:** Visit the same Hub address from a desktop, tablet or iPhone
browser. No extension or hosted service is required. Use trusted HTTPS for
the browser's durable offline app shell. HTTP is fictional home testing only.

**Android:** Install the matching signed JiggaPlan 1.0.0 APK from a verified
distribution. Enable installation permission for the particular installer only
if needed. Verify checksums first. If using Android developer tools on your
own authorized test device:

```sh
adb install -r JiggaPlan-1.0.0.apk
```

The stable package is `org.team6344.jiggaplan`, displayed as JiggaPlan with the
clean production launcher. The separate Lab package (`org.team6344.jiggaplan.lab`)
has the orange LAB band and name. On a device that already has Lab installed,
stable installs alongside it rather than overwriting its cache. Verify the
actual release filename/checksum and use the same stable signing identity for
future in-place updates. Never uninstall to work around a signer mismatch or
when edits are queued.

Enter the Hub address (including port, for example
`http://192.168.1.10:8787` on the operator's existing fictional LAN if that
is actually the private Hub IP). For HTTPS enter the exact trusted origin.
Initial sign-in needs a reachable Hub; each device then needs a successful
sync to use its cached plan offline.

## 3. First login and setup

A freshly initialized Hub has an Admin alias `admin` and the private initial
password supplied at setup. No built-in default password or preset student
passwords. An upgraded Hub can retain a legacy alias `coach` with Admin role.
Do not reset its data or credentials just to rename an account.

Open **Settings** → **Configure season, subteams and projects** to set up
fictional work, then **Local accounts** → **+ New account** to provision
Coach/Student logins. Use **Standard account template** or select the
workspaces directly. See [Admin guide](ADMIN.md) for access setup and
[Student guide](STUDENT.md) for the first training session.

If transitioning from Lab, [follow the upgrade guide](UPGRADE-1.0.0.md). The
production package has separate local device storage; sign in to the existing
Hub with the correct account, sync and confirm the same approved planning
records. There is no automatic migration of the Lab app's offline queue or token.
Sync and resolve pending Lab edits before transitioning, and retain backups.
The stable release is not a school-security certification; obtain deployment
approval and verify real devices before school use.
