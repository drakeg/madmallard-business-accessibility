# Sprints — Mad Mallard Business Accessibility

See [BACKLOG.md](BACKLOG.md) for ordered work and [RELEASES.md](RELEASES.md) for release gates. Sprint outcomes describe verified development activity, not customer demand.

## Sprint 0 — Local authorized auditing (completed)
**Delivered:** single-site axe-core accessibility scan, manual review, authenticated operator, SQLite persistence, local Docker Compose and owner-authorized target restrictions.
**Acceptance evidence:** repo browser and API tests, local Docker testing documented in `docs/VALIDATION.md`.

## Sprint 1 — SMB agency review MVP (completed)
**Delivered:** admin/customer accounts, profile/token rotation, owner-isolated reports, HTML printout, on-page SEO and HTML-Validate, remediation guidance and dashboard; see merged PRs #4–#8.
**Acceptance evidence:** existing API/browser tests; no real paid pilot validated.

## Sprint 2 — Vercel portability (completed implementation, verification outstanding)
**Delivered:** PR #9 merged, Vercel frontend/backend, managed Turso storage, password sessions, one-time administrator bootstrap, optional API credentials and serverless browser support.
**Outstanding acceptance:** live authorized cloud scan completes, printable report downloads and persists after refresh, customer isolation proven in preview. Deployment READY alone does not meet acceptance.

## Sprint 3 — Reliable hosted audits and repository standards (active)
- [ ] **P0:** Scan recovery and terminal writes merged in PRs #10/#17; atomically recheck leases during recovery (PR #23); **live** failed/retry validation outstanding
- [ ] **P0:** Prove a hosted browser audit end-to-end, including failing cases; fix Chromium/runtime defects
- [x] **P0:** Add persisted cloud job success/failure integration coverage using a temporary libSQL database, including authenticated report download, history and lease release (merged)
- [x] **P1:** Surface scan completed/failed transitions through an accessible dashboard status message, including errors and retry guidance (merged)
- [x] **P0:** Packaged serverless Chromium axe+SEO fixture validated on Linux CI (PR #18)
- [x] **P0:** Guard terminal scan writes with atomic lease+state conditions (PR #17)
- [x] **P0:** Add cloud customer-isolation regression coverage for detail/export/compare and read-only customer access (PR #16); live account verification remains outstanding
- [x] **P1:** Hosted smoke monitoring and first-administrator setup warnings merged in PRs #12/#21
- [x] **P1:** Standards docs, README badges, CI, security workflow and PR template merged in PR #11
- [ ] **P1:** Establish documented LAN-accessible Docker test with volume preservation; confirm on a host

**Acceptance:** both target deployments tested, hosted job terminal states correct, authorization/report regressions passing, badge drift checked in CI.

- [x] **P0:** Require active, unexpired lease for scan-progress updates (PR #24)
- [x] **P0:** Guard destructive hosted history clearing against a newly acquired scan lease (PR under review)

## Sprint 4 — First customer pilot (planned)
**Goal:** demonstrate three approved-page reports and an agency-ready remediation summary to five owner-authorized prospects (no outreach without permission).
**Acceptance:** one complete demonstration, documented setup and report guide, measured delivery effort; pilot price only a hypothesis until buyer feedback.

## Sprint 5 — Safe multi-page expansion (planned, not approved for arbitrary crawling)
**Goal:** scoped authorized site discovery, bounded request quotas and redirect/DNS revalidation after security review.
**Acceptance:** policy tests prohibit SSRF and cross-customer access; costs and scan duration stay bounded.

## Community enablement — conditional public release preparation (active)

**Scope:** Improve contributor support and future public documentation without publishing the private codebase or advertising unverified financial support.

- [x] Verify Discussions categories and publish welcome topic
- [x] Prepare reviewed Wiki source documentation and community launch checklist
- [ ] Wiki feature and pages go live **only after** approved repository-publication decision
- [ ] Account owner completes GitHub Sponsors verification; then enable the Sponsor button with a reviewed funding file

**Acceptance:** existing private status preserved, no broken funding links, Wiki source pages versioned and discussions available, no new customer data exposure.

## Sprint 4A — Per-installation agency white-label (active)

**Goal:** make the existing SMB agency installation look like the agency's own product rather than a bundle of open-source tools.

- [x] Add administrator-only persistent branding profile to SQLite, Turso and Postgres, without destroying current data (PR #27 merged).
- [x] Apply agency/product names, colors and uploaded small logo to login, dashboard and customer-facing HTML reports (PR #27 merged).
- [x] Preserve independent component licenses and developer credit in the application footer/report, separated from the primary brand (PR #27 merged).
- [x] Validate branded logo and customer-restricted branding in automated local browser/API tests (PR #27; Vercel preview built)
- [x] Automated restart regression confirms the agency brand persists in a disposable SQLite database across separate server processes (PR under review).
- [ ] Verify actual hosted branding persistence after administrator setup, including custom support contact and theme; hosted scanner release gate remains outstanding.
- [ ] Extend with hosted custom domains, optional branded email and PDF export as later work only after customer validation.

**Acceptance:** nontechnical admin saves identity in GUI; changes survive restart, appear across pages/reports for every user of that installation; read-only customers cannot alter settings; test suites pass on both runtimes.

## Sprint 4B — Repeatable agency deployment (active)

- [x] Implement an additive, non-overwriting, private-config installer for separate Docker agency installations, including generated bootstrap secret, chosen port and scoped permitted origins (PR in review).
- [x] Add automated validation for configuration safety, secret non-disclosure, LAN opt-in, origin injection and refusal to overwrite existing configuration (PR in review).
- [x] Build and boot an isolated Docker Compose project on 127.0.0.1:18096 with its own named SQLite volume; health, setup-status and branding endpoints pass before and after restart (first-admin/customer flow still a separate gate).
- [ ] Validate a real custom-domain HTTPS proxy separately; no automatic DNS/certificate provisioning is promised.

**Acceptance:** a new customer receives a reproducible install, self-managed brand, database isolation and upgrade/backup instructions; no unapproved networking, costs or customer-data changes.

## Sprint 4C — Opt-in customer domain ingress (active)

- [x] Add an optional Compose overlay with pinned Caddy 2.10.2 Alpine, HTTPS reverse proxy, preserved project-specific ACME storage, and forced secure cookies (PR in review).
- [x] Add strict hostname/email preflight tests and verify the Caddy configuration in a throwaway container without exposing ports (PR #31).
- [x] Enforce overlay validation automatically in GitHub CI, without deploying or issuing certificates (PR under review).
- [ ] Configure a real customer-owned public DNS domain and verify HTTPS certificate/redirects, safe cookie sessions, customer branding and report access (requires domain/network authorization).

**Acceptance:** the default install remains loopback-only; public ingress requires explicit overlay invocation. No live certificate or public endpoint is claimed until proven.

## Sprint 4D — Token-free first-run onboarding (active)

- [x] Remove bootstrap token requirements from both SQLite and Vercel database-backed setup routes; first account becomes administrator and registration closes (PR in review).
- [x] Remove mandatory Compose `.env` and installer-generated login secrets. Keep optional networking overrides separate from application setup (PR in review).
- [ ] Verify actual Docker first-account creation without configuration and hosted first-account setup behind access restrictions.
- [ ] Move additional safe origin/network configuration into the administrator GUI rather than environment variables.

## Sprint 4E — GUI scan-origin policy (active)

- [x] Add admin-only database-backed allowed-site settings, visible in Profile without console or environment-variable changes (PR in review).
- [x] Enforce policy on both local Docker and hosted scan routes; preserve existing host restrictions as an upgrade fallback until saved (PR in review).
- [x] Test invalid URL rejection, CSRF, cross-role access and persisted hosted policy (PR in review).
- [ ] Complete live hosted setup and authorized scan after protecting initial administrator signup.

## Sprint 4F — Resilient administrator settings (active)

- [x] Keep the authenticated profile usable if a separate administrator configuration endpoint fails.
- [x] Display a specific retry message and cover recovery in the real-browser account workflow.
- [ ] Verify hosted administrator setup and a real authorized scan; retain Vercel Authentication until the owner account is claimed.

## Sprint 4G — Hosted release guidance (active)

- [x] Update hosted smoke-warning instructions for the token-free first administrator flow and protect against outdated token guidance with a regression assertion.
- [ ] Complete first-owner account claim behind Vercel Authentication and verify a real permissioned scan, retained results and downloadable report.
