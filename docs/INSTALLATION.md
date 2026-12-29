# Installation and first connection

**JiggaPlan Lab Beta 15 is a 1.0 release candidate.** Use fictional records on
an authorized home LAN. Never expose the Hub directly to the Internet.

## 1. Install a local Hub

One Hub owns the SQLite database and attachment directory. Every workgroup
tablet connects to the same Hub over the shop/home network; clients can keep
their last synchronized planning snapshot and ordinary queued edits offline.
Do not run two Hub containers against one appdata volume.

### Unraid

Follow the [Add Container guide](UNRAID.md). It includes the image tag, port,
persistent appdata path, UID/GID and first login. This is the recommended path
for Team 6344's existing Unraid installation. For an update, use the
[upgrade checklist](UPGRADE-BETA15.md) instead of creating another empty Hub.

### Docker Compose (source)

From the exact candidate source checkout, copy `.env.example` to `.env` and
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

**Android Lab:** Install the matching signed JiggaPlan Lab APK from a verified
distribution. Enable installation permission for the particular installer only
if needed. Verify checksums first. If using Android developer tools on your
own authorized test device:

```sh
adb install -r JiggaPlan-Lab-0.0.1-beta.15.apk
```

The exact artifact filename may depend on distribution. The current Lab package
is `org.team6344.jiggaplan.lab`; the orange LAB launcher, name and in-app
badge distinguish it from future production. Use the same signing identity for
updates. Never uninstall to work around a signer mismatch while edits are
queued. Coordinate with the operator to preserve pending work first.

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

The current Lab and eventual production app must remain distinct. No production
1.0.0 APK is claimed available yet. When a separately packaged production app is
approved, it will have separate local device storage; sync/resolve pending Lab
edits and retain backups before transitioning. Never assume that one package's
offline queue migrates to another.
