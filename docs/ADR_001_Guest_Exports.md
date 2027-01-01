# ADR 001 · Separate local QR exports from account storage

**Status**  Selected for local Sprint 1 implementation after the [Sprint 0 baseline](Sprint_0_Findings.md). No release approval implied.

**Context**  The React editor already produces both files locally. Only cloud persistence, the saved library and account history need Express, Firebase and MySQL. The current gate unnecessarily couples rendering to sign-in.

## Decision

1. Keep React/Vite, Tailwind, TypeScript, qrcode, Express, Firebase, MySQL and local file storage. Preserve the existing responsive design, themes, styles and authenticated workflows. No guest API, new service, redirect or billing system.
2. Mount one editor. Make PNG and SVG available without sign-in. Keep drafts in component memory through the Google popup. Require a separate Save action after sign-in. Never replay guest events. Clear private state on logout or account replacement. Bind export and save to the latest successful render.
3. Keep authenticated Wi-Fi saving with explicit disclosure and confirmation. Both the stored payload and images reveal credentials. Suppress Wi-Fi history previews. Avoid draft persistence, telemetry, sensitive logs and ad scripts in the editor. Keep optional ad configuration for later review. Verify actual browser traffic before privacy claims.
4. Retain protected routes, exact owner checks and default 50 active slots. Serialize saves per account. Refuse production bypass. Test both direct downloads and protected operations with synthetic data.
5. Retain the visible **QR it** brand pending owner confirmation of the canonical HTTPS origin. For Sprint 2 prefer manifest-driven static HTML plus this editor over runtime SSR. The public copy is stable, and SSR adds server rendering and hydration work for browser-only features. Require real 404s and private account indexing controls. No domain, crawler policy or production ad configuration inferred.

**Consequences and release criteria**  Refresh discards unsaved work. Saving transmits data to the account backend. Existing files and historical data need a separate retention decision. Require independent decoding of all presets and representative styles, network and mobile checks, owner isolation and quota races, production guards and passing builds. Verify real Firebase, phone scanning and staging separately before release. Roll back by restoring the previous matching client and API builds with bypass disabled. Do not erase user records or storage. No push or deployment without approval.
