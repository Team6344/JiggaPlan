# Unraid home lab installation (x86-64)

**Beta 6:** [stable sync upgrade guide](UPGRADE-BETA6.md); no reset. Fresh-install [XML](../unraid/JiggaPlan-Lab-Beta6.xml).

**Beta 5 web-only:** [upgrade and student views/audit guide](UPGRADE-BETA5.md); no reset. Fresh-install [XML](../unraid/JiggaPlan-Lab-Beta5.xml).

**Beta 4 web-only:** [upgrade instructions](UPGRADE-BETA4.md); no reset required. Fresh-install [XML](../unraid/JiggaPlan-Lab-Beta4.xml).

**Beta 3 web-only:** for an existing installation use [upgrade/reset guide](UPGRADE-BETA3.md). For a new installation use the same mappings below with image `ghcr.io/team6344/jiggaplan:0.0.1-beta.3` after verification; [Beta 3 XML template](../unraid/JiggaPlan-Lab-Beta3.xml). Beta 2 and Beta 1 templates are retained.

**Existing Beta 1 installations:** [upgrade to Beta 2 using the existing data path](UPGRADE-BETA2.md). This page retains tested Beta 1 instructions and its digest; the separate Beta 2 [template](../unraid/JiggaPlan-Lab-Beta2.xml) is available for fresh installs.

Beta 1 uses the unchanged release source, version `v0.0.1-beta.1`. It is **not** a school deployment. Use fictional data and a unique password only. Do not forward this HTTP port or expose it to the internet. HTTP credentials and data are not encrypted in transit.

## Docker tab, Add Container (no Compose or source download)

1. Prepare a **new empty** dedicated appdata folder via the Unraid terminal:
   ```sh
   mkdir -p /mnt/user/appdata/jiggaplan
   chown 1000:1000 /mnt/user/appdata/jiggaplan
   chmod 700 /mnt/user/appdata/jiggaplan
   ```
   Only apply these permissions to this dedicated folder, not your whole appdata share. If you already have a JiggaPlan database, stop the old container and back it up before reusing its folder; do not overwrite it. The image runs as the non-root Node user (UID/GID 1000).
2. In **Docker → Add Container**, enter the name `JiggaPlan-Lab`, Repository `ghcr.io/team6344/jiggaplan:0.0.1-beta.1`, Network Type `Bridge` and leave Privileged off.
3. Add these port/path/variable mappings using **Add another Path, Port, Variable…**:

   | Type | Name / container target | Value |
   | --- | --- | --- |
   | Port TCP | 8787 | Host port 8787 (or another unused port) |
   | Path RW | /data | /mnt/user/appdata/jiggaplan |
   | Variable | JIGGAPLAN_ADMIN_PASSWORD | Unique 12–128 character home-lab password |
   | Variable | JIGGAPLAN_DEMO | 1 |
   | Variable (optional) | JIGGAPLAN_ALLOWED_HOSTS | Your trusted hostname(s), comma-separated, without scheme or port |

   Private IPv4 addresses work without the optional hostname variable. Optional extra parameters: `--cap-drop=ALL --security-opt=no-new-privileges --read-only --tmpfs /tmp`. In Advanced View, set WebUI to `http://[IP]:[PORT:8787]/`.
4. Apply. When the container starts, go to `http://YOUR_UNRAID_PRIVATE_IP:8787/` from your trusted home LAN (substitute the host port you chose). For a new Beta 11.1 installation log in as **admin** with the password above. An upgraded installation keeps its original alias and password (often legacy **coach**, with Admin role). Open Settings > Local accounts to provision group accounts with unique passwords. If it will not start, check logs and `/data` permission ownership. The password initializes only on an empty database.

## Optional template

The provided [JiggaPlan-Lab.xml](../unraid/JiggaPlan-Lab.xml) defines the same settings. Unraid stores user templates under `/boot/config/plugins/dockerMan/templates-user`. An advanced user may save the XML there under `my-JiggaPlan-Lab.xml` and look for it in Docker → Add Container → Template. Template recognition/import was not tested on an actual Unraid machine. If unavailable, use the GUI instructions above; do not install a third-party plugin just for this file.

The template's password field is blank; set it before installing. Treat the saved template as sensitive because Unraid may store environment variables in its template XML.

## Data, connectivity and troubleshooting

- Keep `/data` mounted. Export backups via Admin and back up your dedicated appdata folder when the container is stopped. Update/recreate the container only with the same persistent folder.
- Use the private LAN address of the Unraid server, not an arbitrary hostname. A trusted hostname must be listed in the optional variable.
- On Android enter the same private Hub URL with the selected port. Browser offline cache on a LAN client requires trusted HTTPS; see the [network guidance](NETWORK-AND-OFFLINE.md).
- Image status/build: [GitHub Actions](https://github.com/Team6344/JiggaPlan/actions). Release: [Lab Beta 1](https://github.com/Team6344/JiggaPlan/releases/tag/v0.0.1-beta.1).
- Official Unraid guide: [Managing & customizing containers](https://docs.unraid.net/unraid-os/using-unraid-to/run-docker-containers/managing-and-customizing-containers/).

The image is built from the exact release commit by an AMD64 GitHub Actions runner. No runtime network service is required beyond your local Hub. The published image was independently pulled anonymously by a clean AMD64 runner, and the release revision, non-root user, HTTP health and browser shell all passed verification. The build also tested initial Admin login and persistent bind mount across recreate. [Publish job](https://github.com/Team6344/JiggaPlan/actions/runs/52428223290) · [Anonymous pull job](https://github.com/Team6344/JiggaPlan/actions/runs/52429068617).

Verified image digest: `sha256:a4b4fc3710f3ecccb59c83ff087188771a6bf0a64e46d11794dfa730e2a271b8`. For an immutable reference use `ghcr.io/team6344/jiggaplan@sha256:a4b4fc3710f3ecccb59c83ff087188771a6bf0a64e46d11794dfa730e2a271b8`.
