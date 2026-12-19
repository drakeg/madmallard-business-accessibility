# Prioritized backlog

Project scope: this repository only. Align changes with [SPRINTS.md](SPRINTS.md). Existing historical backlog remains in [docs/BACKLOG.md](docs/BACKLOG.md) until reconciled.

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Recover interrupted Vercel scans | PRs #10/#17/#23/#24 merged; live validation pending | Stale running scans become failed; completed records and notes untouched; cloud preview checked |
| P0 | Run authenticated real hosted scan | Production first-admin setup still pending; history-clear fix merged in PR #25 | Approved website scanned, results survive reload, printable report downloads, errors are visible |
| P0 | Test report authorization | Integration coverage merged in PR #16; live proof pending | Automated customer-isolation tests reject unrelated report/detail/export/compare and all customer writes |
| P1 | Repository standards and verified README badges | Merged PR #11 | All standards docs, scripts, read-only CI, security audit, valid badge check |
| P1 | LAN Docker smoke and preservation | Pending accessible Docker host | Bind address configurable with `BIND_ADDRESS=0.0.0.0`, healthy container and retained named volume; no public exposure |
| P1 | Automated read-only production smoke | Merged PRs #12/#21; production setup warning verified | Health, DB status, and authentication guard checked without changing data; GitHub workflow scheduled |
| P1 | Verify packaged serverless Chromium on Linux | Linux CI test merged in PR #18 | Actual @sparticuz/chromium launches and completes axe/SEO on an authorized loopback fixture; Vercel live scan still separate |
| P1 | Fix Vercel browser launch on heavy sites | Conditional | Reproduced runtime failure repaired and tested, not assumed working |
| P2 | SMB demo and pilot handoff | Planned | Three authorized pages, concise findings and time-to-delivery measurement |
| P2 | Safe site-wide crawl evaluation | Blocked on security review | Fixed scope/quotas, redirect and network guard tests; no unapproved crawling |

Commercial hypothesis: agencies managing small-business websites pay for time-saving prioritized audit reports. The existing $249 pilot estimate is **not** validated revenue, a sales offer, or proof of demand. Prioritize successful scans and useful reporting over feature breadth.

## Community readiness (2026-11-19)

- [x] Configure Discussions welcome topic and confirm standard question/idea/announcement categories ([#14](https://github.com/drakeg/madmallard-business-accessibility/discussions/14))
- [x] Prepare six versioned Wiki source pages and publication checklist without changing repository visibility
- [ ] Enable live GitHub Wiki after explicit public visibility approval (currently unavailable on private GitHub plan)
- [ ] Complete account-level GitHub Sponsors enrollment and validate destination before adding `.github/FUNDING.yml`
- [ ] Perform secrets, history, customer-data and third-party MIT/license-compliance review before any public release (source MIT license in PR #22; documentation consistency covered by CI)

## White-label commercialization backlog

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Installation-wide agency branding | Merged PRs #27/#28/#29; installer in progress | Database-backed admin GUI; login/dashboard/customer portal/HTML reports branded, safe logo and colors, full tests |
| P0 | Live branded customer demonstration | Pending first-admin hosted setup | Deploy, brand, scan approved site, download and reload report as customer |
| P1 | Custom domain per installation | Optional reverse-proxy template; customer domain and TLS acceptance pending | Trusted HTTPS ingress/domain mapping documented and tested on selected host; no embedded vendor URL in UI |
| P1 | Branded email invitations and notifications | Planned, no email service selected | Admin-managed templates, opt-in delivery adapter, no paid provider by default |
| P2 | PDF export and branded cover | Planned | Reproducible print/PDF output with accessibility evidence and required legal notices |
| P2 | Multi-agency SaaS / tenant branding | Deferred | Isolated agency tenants, authorization, quota, billing and migrations verified |

## Agency distribution

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P1 | Self-hosted agency installer | In progress | Independent private config, safe bootstrap secret, explicit LAN opt-in and repeatable Compose project setup |
| P1 | Deployment validation | Isolated Docker image built, healthy and restarted; authenticated first-admin pilot pending | Fresh project starts with own volume; owner bootstrap, brand and restart persistence tested without modifying operator data |
| P1 | Custom HTTPS domain integration | Opt-in Caddy overlay merged in PR #31; CI verification in progress, real customer domain still unverified | Verified reverse proxy config and secure cookies with public TLS; no automatic paid resources |

## First-run administration

| Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- |
| P0 | Web-only administrator bootstrap | Merged PR #33; production deployed | No tokens or `.env` needed, first user admin, subsequent setup blocked, cloud atomic insert tested |
| P0 | Production first-account claim | Blocked on authenticated owner action | Complete setup with access protection, no unauthorized prior user, audit/report verification |
| P1 | GUI operational preferences | Planned | Site-origin controls and other safe settings editable in admin GUI, with no routine shell/env maintenance |

## GUI-managed scan policy

- [x] Admin-only allowed-origin list stored persistently in SQLite and hosted database; customer access forbidden; validation and live-use tests added (PR under review).
- [ ] Extend configuration GUI to other safe operational settings after authenticated release validation. Infrastructure secrets and public-network controls are not exposed through unauthenticated browser setup.

- [x] Prevent a failed customer/branding/scan-settings read from hiding authenticated administrator profile; browser regression merged in PR #35.

- [x] Correct hosted smoke first-admin warning to describe protected token-free registration (PR pending); no changes to production access or stored data.
