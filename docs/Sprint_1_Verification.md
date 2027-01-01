# Sprint 1 · Guest exports and account regression checks

Implemented locally after [Sprint 0](Sprint_0_Findings.md) and [ADR 001](ADR_001_Guest_Exports.md). No deployment, database migration, public write endpoint or Sprint 2 routes.

## What changed

| Files | Result |
| --- | --- |
| `client/src/App.tsx`, `components/Header.tsx`, `LoginGate.tsx`, `ConfirmDialog.tsx`, `lib/api.ts`, `lib/firebase.ts` | Reused editor stays mounted through optional sign-in. Save requires a separate click and an account token. Logout or account replacement resets the workspace. The optional ad component stays unmounted. |
| `client/src/components/GeneratorView.tsx`, `lib/qrGenerator.ts`, `lib/logo.ts` | Guest Quick PNG/SVG, current-preview checks, bounded input, contrast warning, accessible controls and explicit Wi-Fi confirmation. Consistent SVG geometry drives both formats. Square finder patterns, tighter rounded modules and a logo ratio measured against the QR data area improved decoding. Image headers checked before decoding, static PNG crop up to 512² embedded. |
| `client/src/components/SavedCodesView.tsx`, `HistoryView.tsx`, `server/src/routes/history.ts`, `routes/qrcodes.ts` | Existing gallery, re-download and delete paths retained. Wi-Fi details masked in the gallery and history. New Wi-Fi history records omit payload and custom title. Owner lock serializes slot changes, and save reads the inserted row before commit. |
| `server/src/app.ts`, `index.ts`, `config.ts`, `middleware/auth.ts`, `services/storage.ts`, `client/vite.config.ts` | Separated Express setup from startup for testing. Development bypass restricted, credentialed CORS narrowed, raw request errors removed from logs. Conflicting UID case variants refused under the existing schema. SVG allowlist and PNG checks protect new writes. |
| Three manifests and lockfiles, both env examples, README, `tests/{build,browser.test,server.test}.mjs` | Added image-size and saxes, plus development-only jsQR and Playwright Core. Test client builds use a temporary output directory. |

## Results

- `npm run build` passed with the local configuration, including both TypeScript checks. Vite emitted 490.56 kB JS (134.84 kB gzip) and 57.71 kB CSS (9.10 kB gzip). No lint script. `git diff --check` passed.
- `QR_TEST_MYSQL_SOCKET=<temporary socket> npm test` passed **14/14**, zero skips. Chrome 159, Node 24.3, MySQL 8.0.39. All 18 actual downloads decoded with jsQR at 1024², including SVG rasterized in Chrome. Fixtures cover all five presets, Wi-Fi escapes, square and dotted modules, default gradient, and logo sizes 22% and 28%. Oversized content, malformed and oversized logos, SVG rasterization and contrast feedback exercised.
- No HTTP requests during guest edits or downloads after initial load in the isolated suite. Local/session storage remained empty. Separate configured-build smoke test intercepted one initial external request and observed zero API or additional HTTP requests during Wi-Fi editing, logo selection and both downloads. External connections were blocked. This does not establish behavior with live third parties.
- Browser checks covered sign-in cancellation, draft preservation, separate save, Wi-Fi consent and logout using the dev identity with mocked API responses. API tests used a stub Firebase verifier and real temporary MySQL and file storage. Missing and invalid tokens were refused. A second user could not list, read, download or delete the first user's records. Concurrent attempts at 49 slots produced 201 and 403. Deletion freed the slot, removed files and left inactive history. Both bypass guards rejected production use.
- Light and dark checks at 360, 390, 768 and 1440 CSS px. Signed-in navigation also fit at 360. [Guest phone](media/sprint-1/phone.png) · [Guest desktop](media/sprint-1/desktop.png).

## Remaining release checks

Verify real Google popup and token exchange, physical phone scans, assistive technology and staging. Review retention of older Wi-Fi rows, optional ads and consent, mutation throttling, file cleanup after crashes and database grants. No existing records were rewritten. Saved Wi-Fi data and images still contain credentials. Deploy matching client and API builds together when authorized because new logo saves expect a PNG snapshot. The locked Firebase dependency reported an npm engine warning on Node 24.3 and requests 24.12 or newer. Confirm the intended domain before publishing canonical URLs. Sprint 2 and deployment require separate approval.
