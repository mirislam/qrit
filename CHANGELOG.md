# Changelog

All notable changes to **QR it** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- Opened the existing editor and local downloads to guests. Account saves remain explicit, with an additional Wi-Fi confirmation.
- Added static tool, guide and information pages, canonical metadata, sitemap, real 404 responses and account deep links.
- Added vCard, SMS and WhatsApp, design templates, PNG sizes, print and supported browser copy/share controls.
- Hardened logo processing, saved SVG validation, quota locking, account isolation and production configuration. Added browser, decoding, HTTP and MySQL regression tests.
- Moved fonts to local assets, paused ads and added optional consent-based usage reporting.

## [1.0.0] - 2026-12-29

### Added
- **Frontend (`client/`)**: React 19, Vite, TypeScript, and Tailwind CSS v4 web application with vibrant styling and responsive layout.
- **Google Authentication**: Firebase Auth Google Sign-In gate (`LoginGate`) to prevent abuse on the free service, with optional `VITE_DEV_AUTH_BYPASS` for local development.
- **Light & Dark Mode**: System-aware color scheme using `<meta name="color-scheme">` with FOUC prevention, persistent two-state toggle, and cross-tab sync.
- **QR Code Generator**: Support for `URL`, `Text`, `Wi-Fi`, `Email`, and `Phone` presets with custom colors, diagonal gradients, color swatches, module shapes (`Square`, `Rounded`, `Dots`), and live preview.
- **Embedded Logo Support**: Optional drag-and-drop or file-picker logo upload (PNG, JPG, WebP, GIF, SVG up to 2 MB) with adjustable size slider and automatic High (`H`) error correction.
- **PNG & SVG Exports**: Client-side 1024×1024 PNG and vector SVG rendering, plus server-backed re-downloads.
- **Saved QR Codes & 50-Code Quota**: Searchable and filterable gallery of up to 50 active saved QR codes per user using authenticated blob image previews, inspect/zoom modal, and delete confirmation dialog that immediately frees a slot.
- **Generation History**: Chronological activity log recording `created`, `downloaded`, and `deleted` events with quick re-download links for active codes.
- **Google AdSense Top Banner**: Responsive top advertisement banner configured via `VITE_ADSENSE_CLIENT` and `VITE_ADSENSE_SLOT`, with a clean development placeholder when unconfigured.
- **Backend (`server/`)**: Node.js, Express 5, and TypeScript API with `helmet`, `cors`, `GET /api/health`, and Firebase Admin JWT verification (`DEV_AUTH_BYPASS` opt-in).
- **MySQL Database**: Automatic creation of the `qr_it` database and tables (`users`, `qr_codes`, `generation_history`), plus reference `server/schema.sql`. Transactional quota enforcement for the 50-code active limit.
- **Local Filesystem Storage**: Per-user hashed directory storage under `server/storage/` for generated PNGs, SVGs, and logos, featuring path-traversal protection, PNG magic-byte verification, SVG sanitization, and orphan-file cleanup on database rollback.
- **Tooling & Docs**: Root workspace scripts (`install:all`, `dev`, `build`, `start`), `.env.example` templates for server and client, `.gitignore`, and `README.md`.
