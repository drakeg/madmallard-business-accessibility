# White-label deployment and branding

## Scope: one brand per installation (Sprint 4)

An agency can run a dedicated Docker Compose installation or a dedicated Vercel + Turso/Postgres deployment. Every user of that installation sees the same agency brand. **This is not yet a multi-tenant SaaS** with separate agency identities, billing, custom domains, or delegated agency administrators. Do not promise those capabilities to pilots.

1. Deploy a dedicated agency instance using the [agency installation guide](AGENCY_INSTALL.md) and complete the one-time administrator bootstrap.
2. Sign in as the administrator and choose **Profile & settings → Branding & white-label settings**.
3. Set the agency/business name, customer-facing product name, two accessible colors and an optional support email. Upload a PNG, JPEG or WebP logo. It is resized in-browser and stored as a bounded data URI in the installation's existing database; no external image host is used.
4. Save branding. The login screen, dashboard navigation, customer portal, browser titles, support contact in the footer and newly downloaded detailed HTML reports use the saved identity. Generic navigation/footer links inherit the primary color; semantic error/success status colors remain separate. **Existing audit findings and evidence remain unchanged.** Reports are rendered using the current saved brand when downloaded.
5. Test the login, customer view, and report download. Confirm legibility of colors, logo scaling, third-party legal notices and customer isolation.

Settings are stored in the `brand_settings` singleton table created non-destructively in the existing persistent SQLite, Turso or PostgreSQL database. The branding API is `GET /api/branding` (readable before login for the login screen) and `PUT /api/branding` (administrator-only, CSRF/session or authorized bearer protection). The public read endpoint intentionally exposes only the installation's nonsecret display identity; no audit or customer data is included.

## Security, accessibility, and legal notices

The server rejects unreadable colors (less than 4.5:1 contrast with white), invalid names, malformed email addresses, remote logo URLs, embedded SVG and files not matching the PNG/JPEG/WebP signatures. Logos have a 16 KB upper bound and are rendered through `data:` URLs so there is no external request or image tracking. Generated reports escape the brand identity as HTML text. The report continues to include accurate tool/developer credits, and the application's legal/third-party notices remain available.

**Branding does not replace operational policies:** scans still require authorization, customer ownership remains isolated, and releases require real scanner/report persistence tests. An opt-in Caddy HTTPS reverse-proxy template is available for a separately authorized domain, but live DNS/TLS/customer verification remains outstanding. Branded emails, PDF covers, client-specific brands within one shared installation, billing and wholesale licensing UX are **future backlog items**. The app's MIT source license and third-party license obligations remain in effect. A white-label implementation is not certification of legal accessibility compliance.

## Pilot acceptance checklist

- [ ] Deploy a clean customer installation and create its first administrator.
- [ ] Configure distinct agency name, product, high-contrast colors, support email and logo in the UI.
- [ ] Verify login, dashboard, customer account and HTML report consistently show the agency identity.
- [ ] Restart/redeploy and confirm settings persist without removing the scan database (automated local SQLite server-restart regression is included; validate real Docker and Vercel installations separately).
- [ ] Confirm customers cannot change branding or access another customer's report.
- [ ] Download a report and verify third-party notices remain accessible separately.
- [ ] Complete an authorized live scan on the hosted target and verify its report survives reload.

Pricing hypotheses and buyer conversations belong in Sprint/pilot work and are not validated revenue or demand.
