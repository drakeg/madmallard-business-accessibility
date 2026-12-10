# Agency edition: repeatable self-hosted installation

This is a **single-agency, single-installation** distribution of the accessibility and SEO workbench. The agency gets its own installation, login, branding and allowed scan website settings, private audit database and customer accounts. It is not a shared multi-agency SaaS or a zero-trust Internet-facing scanning service. No paid services are required for the Docker configuration.

## Requirements

- A trusted Docker Engine / Docker Desktop with the Docker Compose plugin, supported CPU/RAM for Playwright Chromium, and disk for the named database volume.
- Python 3.10+ only if using the optional networking helper. Node is not required on the host when using Docker.
- An approved website to scan. Every scan requires website-owner permission. Do not expose the local-mode scanner or port 8080/8086 publicly.

## 1. Prepare a separate agency installation

Clone the repository into a dedicated directory and run from its root. **Do not copy or share another agency's database, named Docker volumes or optional configuration.** For the default loopback installation, no `.env` file, installer or login token is necessary. Start Docker Compose as shown below, open `/login`, and create the first administrator.

```sh
# Optional for custom ports, LAN testing or origin restrictions only:
python3 scripts/agency-setup.py --allowed-origin https://your-client.example
```

To choose a local test port, add `--port 8095`. Repeat `--allowed-origin` for additional sites. An empty allowed-origin list permits other public target domains after administrator permission confirmation; consider restricting it for agency installations. The optional helper writes a private local settings file (without any setup token) and does not start containers, create accounts, change networks or alter existing data.

For a trusted LAN test only, add `--bind 0.0.0.0 --allow-trusted-lan`; restrict inbound access with your host firewall and do **not** use this plain-HTTP deployment for real customer credentials or Internet access. For production, use a separately configured HTTPS reverse proxy, keep Docker bound to `127.0.0.1`, and generate the config with `--behind-https-proxy` so secure cookies are enforced. The proxy must preserve the original Host and HTTPS origin; configure its TLS, domain DNS, firewall and authentication protections separately. The helper does **not** provision a custom domain or certificates.

## Optional: dedicated HTTPS domain (requires operator approval)

An optional `compose.https.yaml` overlay and `infra/caddy/Caddyfile` configure Caddy as a TLS reverse proxy. The base Compose file does not load this overlay and will never start a public listener by itself. **Do not run this overlay until you own/control a public DNS hostname, have approved public access, and have firewall/network controls in place.** Caddy can contact a public ACME certificate authority when actually started; validating the configuration does not request a certificate.

1. Verify that your domain points to the intended host and that TCP 80/443 (and optionally UDP 443) are reachable, with authorization for public exposure. Do not configure a test hostname such as `.local` or `.example`.
2. Set `AGENCY_DOMAIN=audit.your-real-domain.com` and `ACME_EMAIL=admin@your-real-domain.com` in your **private** installation `.env`, after confirming the DNS and ACME email. Do not insert spaces, wildcard domains or protocols.
3. Run `python3 scripts/validate-agency-domain.py --domain audit.your-real-domain.com --email admin@your-real-domain.com`. This verifies formatting only, **not** ownership, DNS or reachability.
4. Before exposing anything, run `docker compose -f compose.yaml -f compose.https.yaml config --quiet`. To explicitly start the public proxy once approved, run `docker compose -f compose.yaml -f compose.https.yaml up --build -d`. The override forces `COOKIE_SECURE=true`, uses project-scoped certificate-storage volumes, and proxies to the existing internal workbench port.
5. Browse `https://audit.your-real-domain.com/login`, verify a valid certificate, secure sessions, branded portal/report download, and an authorized scan. Monitor Caddy logs and confirm no backend plain-HTTP port is accessible from the Internet. The base workbench port remains bound to loopback.

Each agency needs its **own** HTTPS hostname, installation, project-scoped audit volume and ACME storage. Disabling or changing a proxy must not delete the audit database. Do not use `down -v` during routine upgrades. No automatic DNS provider, domain purchase, email delivery, or commercial certificate service is provisioned.

## 2. Validate and deploy

```sh
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

Open `http://127.0.0.1:8086/login` (or the selected port). Create the first administrator directly from the website with a username and password. **No token, environment file or command-line account creation is required.** Registration then closes. If you enable public HTTPS access before the first account exists, a stranger could claim ownership: complete setup on a trusted or access-restricted installation first. Optional `.env` networking settings should still be treated as private; use `docker compose config --quiet` when sharing command output.

## 3. Apply the agency's identity

Open **Profile & settings → Branding & white-label settings**, set the business and product names, accessible colors, support email, and upload a logo. Verify the new identity on the login page, dashboard, customer portal and a newly downloaded HTML report. See [white-label guide](WHITE_LABEL.md) and [license notices](../THIRD_PARTY_NOTICES.txt). Required third-party notices and developer attribution remain present even if the agency changes the product name and logo.

## 4. Preserve data on upgrades

Docker Compose uses the persistent named `audits` volume scoped to that installation's Compose project. Back up the SQLite database (including any WAL files) with the app stopped, test a restore separately, then deploy updated code with `docker compose up --build -d`. **Never use `docker compose down -v` or `docker volume rm` for routine upgrades**; those operations delete the stored audits, customers and branding. Back up any optional `.env` networking settings separately if used. Each installation must have an independent volume and credentials.

## 5. Acceptance before customer use

Verify login and account roles, one authorized real-site scan, HTML export/report persistence, branded customer account, update/restart persistence, and restricted network access. The existing hosted Vercel proof remains separate and has not yet passed authenticated live-scan acceptance. Do not claim WCAG certification, a completed security assessment, public-host readiness, or validated pricing from this installer.

**Troubleshooting:** `docker compose config --quiet` validates values without revealing them. If the configured port is occupied, choose another with a fresh installation or edit the private `.env` after preserving a backup. If an existing optional `.env` is present, the helper refuses to touch it. For a second agency, use another directory and a different host port so Compose creates a distinct project and named volume.

## Verified validation environment

A disposable Compose project named `mm-agency-package-validation` was built and launched on the connected Mac using its own `audits` volume and loopback port 18096. The health endpoint returned 200, `/api/auth/status` reported first-admin setup required and `/api/branding` returned default settings. After a container restart and the health transition to ready, those endpoints were verified again. Dependency installation reported zero vulnerabilities. **No real administrator, authorized scan or customer login was exercised in this isolated Docker check**, and this test is not evidence of a complete hosted Vercel scan. Application-level authenticated branding and customer isolation are covered in the existing browser/API regression tests. The operator's existing Docker projects were not modified.

## Continuous validation

The repository CI standards job validates both the optional Compose overlay and the pinned Caddyfile with synthetic domain/contact variables in a throwaway container. This check never starts a public listener, obtains a certificate or proves real public DNS/TLS behavior; it guards against packaging regressions while keeping live domain authorization separate.

## Web-based scan origin policy

The administrator can change the approved scan websites from **Profile & settings → Allowed scan websites**. Enter one exact public HTTP(S) origin per line or leave blank for any public site after confirming the owner authorizes the audit. Settings persist in the same database as branding and customers and take effect on new scans; no restart or environment-variable editing is required. Existing installations with an older `ALLOWED_ORIGINS` value use that policy until the administrator saves a new one. The feature does not change private-network scan protection or create an external firewall.
