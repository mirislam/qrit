# QR it launch checks

The intended public origin is `https://qrit.snjent.com`. Local verification does not establish that the domain is live.

## Routing and build

Express listens on `127.0.0.1:4000` by default. Proxy the entire site from Apache on the same host. Preserve the public Host header, discard incoming client-supplied forwarding headers and have Apache supply the client IP, original host and HTTPS scheme. Express trusts forwarding headers only from loopback. The server accepts `HOST` and `PORT` overrides. Development auth bypass always binds to loopback.

- `client/site/pages.ts` defines the generator, eight preset tools, logo and SVG tools, two guides, four information pages and two account shells. The Vite plugin produces HTML per route, Open Graph metadata, JSON-LD, a 17-URL sitemap, robots.txt and a routing manifest. The interactive bundle loads only where needed.
- `server/src/site.ts` serves the build beside the API. It redirects the generic generator alias, the www host alias and known trailing-slash or index.html URLs. Unrecognized paths return 404. The account shells have noindex headers and metadata. Firebase authorization protects account data independently.
- Use Node 24.12 or newer for the locked runtime dependencies. Install with `npm ci`, `npm --prefix client ci` and `npm --prefix server ci`. Configure the environment from the examples. Keep both bypass flags off and set `NODE_ENV=production` on the server. Configure `CLIENT_ORIGIN=https://qrit.snjent.com` and authorize the domain for Firebase sign-in.
- Run `npm run build` and keep the matching `server/dist` and `client/dist` together. `npm start` starts Express. If packaging separately, set `CLIENT_DIST_DIR` to the absolute path of the generated client directory. Use persistent, private storage and retain the MySQL database. Terminate HTTPS and redirect HTTP at the host. Forward the original Host header. Never rewrite missing routes to the homepage.
- Existing data needs no schema migration. UID case collisions are denied. Review old Wi-Fi history records separately before promising deletion. The mutation cap is 90 saves, deletes and account downloads combined per user per minute per server process. Use a shared limiter for multiple instances. Unlink failures and interrupted writes still require operational reconciliation.

## Local verification

`npm run build` includes client and server TypeScript checks. `QR_TEST_MYSQL_SOCKET=<disposable socket> npm test` ran with Chrome, a stub Firebase verifier, temporary MySQL and temporary file storage. All tests passed, covering eight presets, independent PNG and rasterized SVG decoding, logo sizes, QR-only print styling, a 512 px download, opt-in reporting, account navigation, quota races, history, file cleanup, rate limits, raw HTML, browser entry and indexing rules. The suite budgets 550 kB for all uncompressed script chunks combined and 80 kB for CSS. There is no lint script.

A separate local curl pass checked all 19 HTML routes, robots, sitemap and a missing path. The configured build used a 1.91 kB entry script, a 498.90 kB editor and 61.25 kB CSS before compression. The fonts are served locally. These are lab checks. They do not measure field Web Vitals or search traffic.

`npm audit --omit=dev` reported zero runtime advisories across the three manifests after scoped dependency overrides. The Firebase versions remain unchanged. Review the gRPC and UUID overrides when upgrading Firebase. The message formats follow [vCard 4.0](https://www.rfc-editor.org/rfc/rfc6350.html), [SMS URIs](https://www.rfc-editor.org/rfc/rfc5724.html) and [WhatsApp click to chat](https://faq.whatsapp.com/5913398998672934). Decoding an image does not verify the behavior of every receiving app.

## Permissioned measurement

Usage reporting is disabled by default. If a reviewed same-origin collector is provisioned separately at `/metrics/qr-it`, enable `VITE_USAGE_METRICS=true` at build time. The QR API does not accept guest writes. The footer offers an opt-in checkbox. Do Not Track and Global Privacy Control disable the option. The client omits cookies, referrers and account IDs and does not submit inputs, logos, page URLs or error text. Dedicated Wi-Fi pages and Wi-Fi preset events are excluded. Configure the collector and proxy to avoid retaining request metadata.

Reports use a fixed event name, optional preset and optional export format. Views and render outcomes count once per preset per page. Export initiated means the browser was asked to download. File completion, scan counts, returning-user identity and organic attribution are not measured. Treat export initiations per opted-in tool view as a proxy only. Do not present this as completed downloads per organic visit.

## Approval and external checks

1. Before release, review privacy, terms, issue tracker availability, retention, storage permissions, credentials and backups. Test staging with two real Google identities, account switching and logout, real phones, assistive technology, contact import, messaging drafts, copy/share and printed samples. Check `/api/health`, HTTPS, redirects, crawl accessibility and page performance. Verify both ad and analytics settings. The ad component is unmounted.
2. Push or deploy only after approval. Keep a previous matching build pair available. Roll back both artifacts together, retain storage and database records, and recheck health, login, saves and downloads.
3. After the site is live, verify domain ownership in Google Search Console and Bing Webmaster Tools. Optional build settings `SITE_GOOGLE_VERIFICATION` and `SITE_BING_VERIFICATION` accept public verification values. Submit `https://qrit.snjent.com/sitemap.xml`, inspect representative URLs and confirm private paths stay excluded. Check crawler policies separately at the CDN. The generated robots policy allows public crawling without a bot-specific override.
4. At 30 days, check indexed pages, queries, errors and mobile usability. At 60 days, compare impressions, clicks and tool usage by intent. At 90 days, prioritize verified demand and check p75 LCP, INP and CLS against 2.5 s, 200 ms and 0.1. No external dashboards, submissions, promotions or scheduled jobs were created by this local change.
