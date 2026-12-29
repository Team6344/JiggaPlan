# Local security, offline Admin recovery and full appdata recovery — 1.0.0

**Trusted private LAN.** Stable release is not school deployment approval. JiggaPlan is not security-audited for school or public Internet deployment. Do not port-forward the Hub. Use fictional data until deployment policy and storage protection are reviewed. A local operator with access to appdata has full authority over the Hub; protect host, Docker access, backups, reverse proxy, DNS, and client devices. Do not use credentials shared with other services. Follow the team/school's approved retention and access policy.

## 1. Recover an existing Admin without recreating the database

This host-only procedure requires an authorized operator on the Unraid/Docker host. There is no password recovery HTTP endpoint. It changes the password hash only for a named **existing active Admin**, preserves that alias/identity, invalidates that Admin's bearer sessions, and adds a local configuration audit entry. It will not create or promote an account. A previously upgraded Hub may use the alias `coach` with **Admin** privileges, rather than the new default `admin`. Changing a bootstrap environment variable will not reset an initialized Hub.

**Stop the Hub and keep it stopped during maintenance.** Confirm no second container or process uses that appdata directory. The CLI `--stopped` flag is an explicit operator declaration; a SQL transaction alone cannot detect every live container. Back up the stopped appdata directory before resetting a password. Never run against an unfamiliar path or a live database.

Example for the normal dedicated Unraid appdata path and stable container name. Existing installations may still be named JiggaPlan-Lab. Adapt these to your configured mount/container; use the verified matching release image or immutable image digest:

```sh
CONTAINER=JiggaPlan
IMAGE=ghcr.io/team6344/jiggaplan:1.0.0
DATA=/mnt/user/appdata/jiggaplan

docker stop "$CONTAINER"
docker inspect --format '{{.State.Running}}' "$CONTAINER"
# Must show false. Check other containers/processes using the same path too.
# Make the full backup in section 2 before continuing.

# Bash: no plaintext password in command arguments, environment or history.
# Do not enable shell tracing. Type a unique 12–128-character password at prompt.
set +x
read -r -s -p 'New Admin password: ' NEWPW; printf '\n'
printf '%s\n' "$NEWPW" | docker run --rm -i --network none \
  --user 1000:1000 --cap-drop=ALL --security-opt=no-new-privileges \
  --mount "type=bind,source=$DATA,target=/data" \
  --entrypoint node "$IMAGE" --experimental-sqlite server/maintenance.js \
  reset-admin /data/jiggaplan.sqlite admin --stopped
status=$?
unset NEWPW
printf 'Maintenance exit: %s\n' "$status"
```

Use the actual existing active Admin alias instead of `admin`. Do not continue if the command fails. Confirm the intended data mount is unchanged, then restart the existing Hub and sign in with the newly typed password. Old Admin sessions will require sign-in. Other accounts and current task/epoch data are not changed. An incorrect alias, Student/Coach alias, missing database or invalid password is rejected.

An operator running from the exact source rather than the Docker image can use `node --experimental-sqlite server/maintenance.js reset-admin /absolute/path/jiggaplan.sqlite EXISTING_ALIAS --stopped` with the same stdin-only password technique while the Hub remains stopped. Do not put the password after the command, in a script, or into `docker inspect`-visible environment variables.

## 2. Full stopped-volume backup and safe restoration

The normal Admin JSON export is a **data-exchange/review backup**, not a complete disaster recovery copy. It does not include account/password hashes, all account/view configuration, sessions or separate evidence files. A full appdata backup contains sensitive records and password hashes. Store it in a restricted, encrypted backup location on different storage; verify a recovery drill. Do not upload it to GitHub or public cloud storage. Preserve authorized offline edits separately before replacing any dataset.

The offline helper copies the **entire dedicated appdata directory** including SQLite sidecars and evidence files. It requires a new destination outside the source, rejects symlinks and special files, validates the copied initialized SQLite database via integrity check, and never writes to the original source. The helper verifies the length and SHA-256 of each current-epoch attachment in stopped-volume backup and staged restore. The expected database filename is `jiggaplan.sqlite` (standard Docker template). Do not merge directories or overwrite current appdata.

**Backup:** stop the actual Hub as above, confirm stopped and exclusive access, prepare a private backup root on authorized storage writable by UID/GID 1000, then use the matching verified image. Example only; substitute your own storage path, running as an authorized host operator:

```sh
VAULT=/mnt/user/private-backups/jiggaplan
# Create this dedicated backup root with private owner and mode 700 first.
# Do not chmod or chown a shared root or the entire appdata share.
BACKUP_NAME=2027-01-09-before-update

docker run --rm --network none --user 1000:1000 \
  --cap-drop=ALL --security-opt=no-new-privileges \
  --mount "type=bind,source=$DATA,target=/source,readonly" \
  --mount "type=bind,source=$VAULT,target=/vault" \
  --entrypoint node "$IMAGE" --experimental-sqlite server/maintenance.js \
  backup /source "/vault/$BACKUP_NAME" --stopped
```

The destination must not exist. A failed helper removes its own incomplete destination. Maintain an independent backup policy, check that all backup files are on the intended separate storage, and keep the backup confidential. Restart the original Hub only after checking a successful exit, then re-enable planned activity.

**Restore drill or actual recovery:** stop all Hubs using the volume. Preserve current appdata untouched and make a separate stopped backup of it first. Prepare a **new** restore directory. Use a dedicated staging parent under appdata (private and writable by UID/GID 1000), not the live directory.

```sh
STAGING=/mnt/user/appdata/jiggaplan-recovery
RESTORE_NAME=restore-2027-01-09
# Create the dedicated private staging parent; the child must not exist.

docker run --rm --network none --user 1000:1000 \
  --cap-drop=ALL --security-opt=no-new-privileges \
  --mount "type=bind,source=$VAULT/$BACKUP_NAME,target=/backup,readonly" \
  --mount "type=bind,source=$STAGING,target=/stage" \
  --entrypoint node "$IMAGE" --experimental-sqlite server/maintenance.js \
  prepare-restore /backup "/stage/$RESTORE_NAME" --stopped
```

This copies the backup into staging, validates SQLite, rotates the restored Hub epoch, **revokes all sessions**, clears old operation replay records, and logs the maintenance event. It rebinds verified attachment metadata to the restored epoch; portable JSON restore does not rebind or include attachment files. The original backup and current appdata remain unchanged. This is deliberate: any client queue belonging to a pre-restore epoch must conflict, even if record versions happen to match. It does not mark approvals anew or synthesize historical work.

Only after the helper succeeds, use Unraid's stopped container configuration to change the existing container's `/data` path to the new prepared directory. Keep the original volume untouched. Ensure the image is compatible with the backup schema. Start the Hub, sign in again, check account/view scopes, records, evidence, health, and sync; export unresolved queue entries for review before re-entering work. If checks fail, stop and use the prior preserved appdata with a safe recovery procedure (prepare it as a fresh restore too if clients could have interacted with another epoch). Never silently repoint back to an old epoch after active clients have connected to another volume.

The same helpers can run from source with absolute host directory paths. Always use explicit `--stopped`; test first on disposable data. The helper does not stop/restart containers, move live mounts, generate snapshots of a running database, or encrypt backups. Docker/Unraid commands here were not executed against physical Unraid.

## 3. Trusted HTTPS for private LAN (recommended)

Direct HTTP does not protect credentials or bearer tokens. Put an authorized existing TLS reverse proxy in front of the Hub and keep port 8787 inaccessible from untrusted clients. Prefer a LAN-resolvable hostname with a certificate that clients already trust, such as a properly managed certificate obtained through DNS validation without exposing the Hub's HTTP port. A private CA requires securely installing it in each browser/device trust store. On Android, app trust behavior may differ from the browser: modern apps do not automatically trust every user-installed CA. For the APK use a certificate chain trusted by Android's app system trust configuration; do not bypass certificate validation, root the device, disable HTTPS checks, or claim a browser-trusted private CA will necessarily work for the APK.

Example **Nginx** reverse proxy stanza on the same host if the Hub HTTP port is bound to loopback. Substitute the actual DNS name, private listening IP, and absolute certificate/key paths; keep the private key permissions restricted and use a trusted CA. If Nginx runs in its own container, use the authorized private bridge/backend address and firewall it instead of assuming its loopback reaches the Hub.

```nginx
server {
    listen 443 ssl;
    server_name jiggaplan.home.arpa;
    ssl_certificate     /path/to/fullchain.pem;
    ssl_certificate_key /path/to/private-key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    location / {
        # For large permitted attachments, set proxy limits intentionally according
        # to the Hub quota; retain the stricter Hub validation. Example max 100 MiB:
        client_max_body_size 100m;
        proxy_pass http://127.0.0.1:8787;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

The example hostname is LAN-only; it needs working private DNS and a matching trusted cert. Limit the proxy listener/firewall to the authorized network. In JiggaPlan set `JIGGAPLAN_ALLOWED_HOSTS=jiggaplan.home.arpa` (without scheme or port), preserve the browser's original Host header, and never forward the backend port to the internet. Keep the proxy upstream between trusted processes. Do not serve caching proxies for API responses; the Hub marks API responses no-store. Reverse proxies can cause many clients to share the same upstream source address; avoid repeated failed logins.

Verify on a client using `https://YOUR-TRUSTED-HOST/health`, then load the app at exactly that origin, sign in and sync. Verify certificate chain and hostname **without** `-k`, `--insecure`, or WebView certificate-bypass settings. Test the public service worker shell, API auth and session behavior, and reconnect after an offline edit. Secure-context browser offline behavior is enabled only when the client actually trusts the TLS origin. Direct LAN HTTP remains a test-only option; switching origin creates separate browser storage. Export/sync outstanding edits before switching addresses.

An automated local HTTPS integration test uses a short-lived test-only CA, validates actual TLS and hostname with explicit client trust, preserves the original Host/Origin, checks shell and authenticated API, rejects untrusted/mismatched certificates and cross-origin requests. It does not assert live Unraid, Nginx, external DNS, iPhone Safari or Android private-CA behavior.

The app uses local account authorization but the team planning metadata is shared across authenticated devices; workspace filtering is not a privacy barrier. Use trusted client devices and approved non-sensitive planning data only. One active tab per account/browser profile is supported; separate physical clients keep independent queues. See also [NETWORK-AND-OFFLINE.md](NETWORK-AND-OFFLINE.md) and [limitations](LIMITATIONS.md). A backup and restore drill is not itself a production security audit.
