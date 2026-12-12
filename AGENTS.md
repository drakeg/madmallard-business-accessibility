# Working agreement
Build only this accessibility audit/review offering. Keep scans authenticated and permission-confirmed; never expose an anonymous arbitrary-URL scanner. Greg authorized optional domain restrictions and explicit local-container mode on November 14, 2026. Keep local testing off by default and preserve metadata blocking. Do not activate paid APIs, cloud deployment, outreach or purchases from build instructions. Keep all findings and customer content out of Git.

Run `npm test` and the real-browser tests with `CHROMIUM_PATH` set before marking a release ready. Record environmental failures honestly. Docker/Compose and cloud API/schema validation are distinct checks. Keep a single runtime replica until SQLite and in-process jobs are replaced. Keep dependency lockfile and notices. Update README and deployment requirements with behavior changes. Demand evidence must stay separate from engineering status. Link this repo in the portfolio hub and apply `madmallard-business` topic.

Greg authorized administrator/customer accounts, per-account profile/API-token rotation and customer-owned scan access on November 14, 2026. Customer scan access is read-only and must be enforced in every API route, including export/compare. Do not publish or invite customers from a local build instruction. Preserve the database and test cross-account access before shipping authorization changes.


## Mad Mallard Development Standards (repository-specific adoption)

Follow the [centralized repository standards](https://github.com/drakeg/madmallard-repository-standards) when compatible with this product; its toolkit is an adoption guide, not permission to modify or inspect other applications. Preserve the security and user consent requirements above.

Operate in short loops: build, test, deploy to disposable preview, test real authenticated workflows, repair, redeploy, continue with the next ready backlog item. Keep [SPRINTS.md](SPRINTS.md), [BACKLOG.md](BACKLOG.md), [CONTRIBUTING.md](CONTRIBUTING.md), [RELEASES.md](RELEASES.md), and [SECURITY.md](SECURITY.md) current in each relevant PR. Prioritize validated SMB value, not invented revenue or outreach. Include PR link, exact tests, deployment status, outstanding blockers and next backlog item in handoffs. Never claim an unverified live scan passed.

The README badges immediately below the title are maintained using `scripts/badges.py` (adapted from the centralized toolkit). Inspect manifests, workflows, deployment config, licensing and release state before editing. Run `python3 scripts/badges.py --repo . --mode check` and the Python regression tests, including in CI. Do not hardcode green build/security status or fabricate an open-source license, released version or provider support. Keep the dynamic CI/security, issue and PR badges linked to the corresponding GitHub pages. Make normal README badge updates part of the same PR as technology changes.

Use repository branches and reviewable PRs; honor branch protections, required reviewers and authorized production release decisions. Keep local Docker volume data and Turso histories separate and preserved. Docker Compose supports LAN binding via `BIND_ADDRESS=0.0.0.0`, but network users should only reach a trusted LAN; do not expose insecure local-only mode publicly. Paid cloud changes and customer outreach require separate approval.


## Public community publishing

Read [`docs/PUBLIC_COMMUNITY_SETUP.md`](docs/PUBLIC_COMMUNITY_SETUP.md) before any GitHub Wiki, Discussion, or funding change. Preserve repository privacy until the owner expressly approves a public transition. Keep `docs/wiki/*.md` as reviewed Wiki source pages; publish them only after the GitHub Wiki becomes available. Maintain Discussions categories and never publish customer content. Do not create `.github/FUNDING.yml` with a nonfunctional GitHub Sponsors destination; verify enrollment first. GitHub Sponsors requires account-level payout/tax enrollment and cannot be enabled by a repository source change alone.


## White-label commercialization requirement

Do not hardcode the vendor's name into primary customer UI, login pages, page titles or report headers. Use the persistent `brand_settings` installation profile from `src/branding.js` and preserve administrator-only updates, strict logo MIME/signature/size checks, readable color contrast and correct HTML escaping. Treat the source MIT license and distinct third-party notices as non-removable legal obligations, but keep credit in secondary legal/footer areas. A per-installation brand is not equivalent to multi-tenant branding. Validate Docker and hosted persistence, cross-account access controls, and actual report outputs before claiming readiness. See `docs/WHITE_LABEL.md`.


## Agency packaging

Use `scripts/agency-setup.py` and `docs/AGENCY_INSTALL.md` for repeatable new Docker installations. The installer must never overwrite `.env`, print credentials, loosen private-network scanning controls, delete volumes, or configure public exposure by default. Keep each agency installation independent with its own Compose project and SQLite volume. Actual HTTPS domains and certs require separate verified proxy configuration. Include security and installer regression tests in normal CI, preserve the MIT license and third-party notices, and do not claim customer readiness without a real authenticated scan.


## HTTPS agency ingress

Do not enable `compose.https.yaml` automatically or in default/local tests. Verify `AGENCY_DOMAIN` and `ACME_EMAIL` using `scripts/validate-agency-domain.py`; no wildcard/private/test domain, protocol, path, or port. Keep the backend port loopback-bound, require HTTPS secure cookies and project-isolated Caddy ACME volumes. Validate config without starting a public listener; live certificate issuance, firewall/DNS and Internet exposure require explicit operator approval. Preserve data during proxy changes.

Agency custom-domain config validation is a read-only GitHub CI check: it may parse Compose and use `caddy validate` in an ephemeral container, but must never invoke `docker compose up`, expose ports, request certificates or write production secrets in CI.


## First-run onboarding (token-free)

Normal Docker installation requires no `.env`: run Compose, visit `/login`, and create the first administrator. The first account wins once, registration closes, and later users are created by an admin. The hosted first-account insert must remain atomic under concurrent requests. Do not reintroduce `API_TOKEN`/`ADMIN_SETUP_TOKEN` as setup requirements. Warn operators that an Internet-reachable unclaimed installation can be seized; provision database infrastructure through the host integration and claim the admin while access restricted. Retain optional per-user API keys for programmatic integrations.

## Admin-managed scan configuration

The `scan_settings` singleton is the source of truth for allowed scan origins after the admin saves it in Profile. Absent settings preserve legacy host-supplied restrictions for upgrades. Do not silently ignore saved policies or let customers change them. Validate exact HTTP(S) origins, maintain scan permission confirmations, deny private-network targets in shared/cloud deployments, and preserve CSRF and tenant access checks. Prefer this GUI over future environment-variable setup requirements.
